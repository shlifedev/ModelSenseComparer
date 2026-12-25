// PPU: 도트(T-cycle) 단위 픽셀 FIFO.
//
// 한 줄은 456도트. t=0이 LY가 바뀌는 순간이다.
//   t=0    LY 증가, 모드 2 STAT 인터럽트(0번 줄만 t=1)
//   t=1    LY=LYC 비교값 갱신, STAT에서 모드 2가 읽힌다
//   t=80   모드 3 시작   → t=252+지연에서 모드 0
// STAT 레지스터의 모드 비트는 내부 모드보다 1도트 늦게 보인다(statMode).
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});
  const W = 160, H = 144;

  const REV = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let r = 0;
    for (let b = 0; b < 8; b++) if (i & (1 << b)) r |= 0x80 >> b;
    REV[i] = r;
  }

  class PPU {
    constructor(m) {
      this.m = m;
      this.vram = new Uint8Array(0x2000);
      this.oam = new Uint8Array(0xa0);
      this.fb = new Uint8Array(W * H);     // 그리는 중
      this.front = new Uint8Array(W * H);  // 마지막으로 완성된 화면
      // 부트 직후의 레지스터
      this.lcdc = 0x91; this.statEn = 0; this.scy = 0; this.scx = 0; this.lyc = 0;
      this.bgp = 0xfc; this.obp0 = 0xff; this.obp1 = 0xff; this.wy = 0; this.wx = 0;
      this.line = 153; this.dot = 400; this.ly = 0; this.lyCmp = 0;
      this.mode = 1; this.statMode = 1; this.pulse2 = 0; this.statLine = 0;
      this.firstLine = 0;   // LCD를 켠 직후의 짧은 0번 줄. 1: 모드 3 전, 2: 모드 3부터
      this.skipFrame = 0;   // LCD를 켠 뒤 첫 프레임은 화면에 나오지 않는다
      this.frames = 0;
      // 스프라이트 탐색 결과(한 줄 최대 10개)
      this.objN = 0;
      this.objX = new Uint8Array(10); this.objI = new Uint8Array(10); this.objRow = new Uint8Array(10);
      this.objAt = 0;
      // FIFO와 페처
      this.lx = 0; this.startup = 0; this.fine = 0; this.fineDone = 0; this.stall = 0;
      this.fs = 0; this.fetchX = 0; this.tile = 0; this.tLo = 0; this.tHi = 0;
      this.bgN = 0; this.bgLo = 0; this.bgHi = 0;
      this.spLo = 0; this.spHi = 0; this.spPal = 0; this.spPri = 0;
      this.winTrig = 0; this.winOn = 0; this.winLine = 0;
      this.mode3Len = 0; // 디버거 표시용
      this.log = new Uint8Array(144 * 4); // 줄마다 실제로 쓰인 SCX, SCY, BGP, LCDC(래스터 보기용)
    }

    // ---- STAT 인터럽트 선: 조건들의 OR. 0→1이 될 때만 인터럽트가 걸린다(STAT blocking)
    updateStat(en) {
      if (en === undefined) en = this.statEn;
      const level =
        (en & 0x40 && this.lyCmp === this.lyc) ||
        (en & 0x20 && this.pulse2) ||
        (en & 0x10 && this.mode === 1) ||
        (en & 0x08 && this.mode === 0 && this.firstLine !== 1) ? 1 : 0;
      if (level && !this.statLine) this.m.iflag |= 2;
      this.statLine = level;
    }

    step() { // M-cycle 하나 = 4도트
      if (!(this.lcdc & 0x80)) return;
      const d = this.dot;
      if (d < 452 && d > 12 && (this.mode === 0 || this.mode === 1) && this.statMode === this.mode && !this.firstLine) {
        this.dot = d + 4; // 아무 일도 없는 구간
        return;
      }
      this.stepDot(); this.stepDot(); this.stepDot(); this.stepDot();
    }

    stepDot() {
      this.statMode = this.mode;
      if (++this.dot === 456) {
        this.dot = 0;
        this.line = this.line === 153 ? 0 : this.line + 1;
        this.startLine();
        return;
      }
      const t = this.dot;
      if (this.line < H) {
        if (this.mode === 3) this.renderDot();
        else if (t <= 80) {
          if (this.mode === 2) {
            if (t === 1) {
              this.lyCmp = this.line;
              if (this.line === 0) { this.pulse2 = 1; this.updateStat(); }
              else { this.updateStat(); this.pulse2 = 0; this.updateStat(); }
            } else if (t === 2 && this.pulse2) { this.pulse2 = 0; this.updateStat(); }
            if (!(t & 1)) this.scanObj((t >> 1) - 1);
          }
          if (t === 80 && (this.mode === 2 || this.firstLine)) this.startMode3();
        }
      } else if (t === 1) {
        this.pulse2 = 0;
        if (this.line !== 153) this.lyCmp = this.line;
        if (this.line === H) {
          this.mode = 1;
          this.m.iflag |= 1;
          this.finishFrame();
        }
        this.updateStat();
      } else if (this.line === 153 && t <= 12) {
        // DMG: 153번 줄은 4도트만 LY=153으로 읽히고 바로 0이 된다
        if (t === 4) { this.ly = 0; this.lyCmp = 153; this.updateStat(); }
        else if (t === 8) { this.lyCmp = -1; this.updateStat(); }
        else if (t === 12) { this.lyCmp = 0; this.updateStat(); }
      }
    }

    startLine() {
      const line = this.line;
      this.ly = line;
      this.firstLine = 0;
      if (line < H) {
        this.mode = 2;
        this.objN = 0;
        if (line === 0) {
          this.lyCmp = 0; this.winLine = 0; this.winTrig = 0; this.statMode = 0;
        } else { this.lyCmp = -1; this.pulse2 = 1; }
        if (this.wy === line) this.winTrig = 1;
      } else {
        this.lyCmp = -1;
        if (line === H) this.pulse2 = 1; // 144번 줄에서도 모드 2 인터럽트가 걸린다
      }
      this.updateStat();
    }

    finishFrame() {
      const f = this.front;
      if (this.skipFrame) { this.skipFrame = 0; f.fill(0); }
      else { this.front = this.fb; this.fb = f; }
      this.frames++;
    }

    scanObj(i) {
      if (this.objN === 10 || this.m.dmaBlocksOam) return;
      const y = this.oam[i * 4], h = this.lcdc & 4 ? 16 : 8;
      const row = this.line + 16 - y;
      if (row < 0 || row >= h) return;
      // X 오름차순, 같으면 OAM 순서로 끼워 넣는다. X가 화면 밖이어도 10개에 포함된다
      const x = this.oam[i * 4 + 1];
      let p = this.objN++;
      while (p > 0 && this.objX[p - 1] > x) {
        this.objX[p] = this.objX[p - 1]; this.objI[p] = this.objI[p - 1]; this.objRow[p] = this.objRow[p - 1]; p--;
      }
      this.objX[p] = x; this.objI[p] = i; this.objRow[p] = row;
    }

    startMode3() {
      this.mode = 3;
      if (this.firstLine) { this.objN = 0; this.firstLine = 2; }
      this.updateStat();
      this.lx = -8; this.startup = 4; this.fine = 0; this.fineDone = 0; this.stall = 0;
      this.fs = 0; this.fetchX = 0; this.objAt = 0;
      this.bgN = 8; this.bgLo = 0; this.bgHi = 0; // 버려지는 첫 타일
      this.spLo = this.spHi = this.spPal = this.spPri = 0;
      this.winOn = 0;
    }

    tileRow(tile, row) { // BG/윈도 타일의 VRAM 주소
      return this.lcdc & 0x10 ? tile * 16 + row * 2 : 0x1000 + ((tile << 24) >> 24) * 16 + row * 2;
    }

    fetch() { // 타일 번호 → 하위 → 상위, 각 2도트. SCX/SCY/LCDC는 읽는 그 순간의 값을 쓴다
      const s = this.fs;
      if (s >= 6) return;
      this.fs = s + 1;
      if (!(s & 1)) return;
      const win = this.winOn && this.lcdc & 0x20;
      const y = win ? this.winLine : (this.line + this.scy) & 0xff;
      if (s === 1) {
        const map = this.lcdc & (win ? 0x40 : 0x08) ? 0x1c00 : 0x1800;
        const x = win ? this.fetchX & 31 : ((this.scx >> 3) + this.fetchX) & 31;
        this.tile = this.vram[map + ((y >> 3) << 5) + x];
      } else {
        const v = this.vram[this.tileRow(this.tile, y & 7) + (s === 5 ? 1 : 0)];
        if (s === 3) this.tLo = v; else this.tHi = v;
      }
    }

    loadObj() {
      const k = this.objAt++, o = this.objI[k] * 4;
      const attr = this.oam[o + 3];
      const tall = this.lcdc & 4;
      let row = this.objRow[k];
      if (attr & 0x40) row = (tall ? 15 : 7) - row;
      const tile = tall ? this.oam[o + 2] & 0xfe : this.oam[o + 2];
      const a = tile * 16 + (row & 15) * 2;
      let lo = this.vram[a], hi = this.vram[a + 1];
      if (attr & 0x20) { lo = REV[lo]; hi = REV[hi]; }
      const free = ~(this.spLo | this.spHi) & (lo | hi); // 먼저 들어온 불투명 픽셀이 이긴다
      this.spLo |= lo & free; this.spHi |= hi & free;
      if (attr & 0x10) this.spPal |= free; else this.spPal &= ~free;
      if (attr & 0x80) this.spPri |= free; else this.spPri &= ~free;
    }

    renderDot() {
      if (this.startup) { this.startup--; return; }
      if (this.stall) {
        this.fetch();
        if (--this.stall === 0) this.loadObj();
        return;
      }
      // 윈도 시작: FIFO를 비우고 페처를 처음부터 돌린다(6도트 지연)
      if (this.lcdc & 0x20 && this.winTrig && !this.winOn && this.lx + 7 === this.wx) {
        this.winOn = 1; this.fs = 0; this.fetchX = 0; this.bgN = 0;
      }
      if (this.bgN === 0) {
        if (this.fs < 6) { this.fetch(); return; }
        this.bgLo = this.tLo; this.bgHi = this.tHi; this.bgN = 8;
        this.fetchX++; this.fs = 0;
      }
      if (this.lcdc & 2 && this.objAt < this.objN && this.objX[this.objAt] <= this.lx + 8) {
        if (this.objX[this.objAt] === this.lx + 8) {
          this.stall = Math.max(0, 5 - this.fs) + 5; // 이번 도트까지 합쳐 6~11도트
          this.fetch();
          return;
        }
        this.objAt++; // OBJ가 꺼져 있던 동안 지나간 스프라이트
      }
      if (!this.fineDone) { // SCX 하위 3비트만큼 버린다
        if (this.fine === (this.scx & 7) || this.fine === 7) this.fineDone = 1;
        else { this.fine++; this.popBg(); this.fetch(); return; }
      }
      const bgc = this.popBg();
      const lx = this.lx;
      const oc = ((this.spHi >> 6) & 2) | (this.spLo >> 7);
      if (lx >= 0) {
        const bg = this.lcdc & 1 ? bgc : 0;
        let shade;
        if (oc && this.lcdc & 2 && !(this.spPri & 0x80 && bg)) {
          shade = ((this.spPal & 0x80 ? this.obp1 : this.obp0) >> (oc * 2)) & 3;
        } else shade = this.lcdc & 1 ? (this.bgp >> (bg * 2)) & 3 : 0;
        this.fb[this.line * W + lx] = shade;
      }
      if (this.spLo | this.spHi) {
        this.spLo = (this.spLo << 1) & 0xff; this.spHi = (this.spHi << 1) & 0xff;
        this.spPal = (this.spPal << 1) & 0xff; this.spPri = (this.spPri << 1) & 0xff;
      }
      this.fetch();
      this.lx = lx + 1;
      if (this.lx === W) {
        this.mode = 0;
        this.mode3Len = this.dot - 80;
        const g = this.log, n = this.line; g[n] = this.scx; g[n + 144] = this.scy; g[n + 288] = this.bgp; g[n + 432] = this.lcdc;
        if (this.winOn) this.winLine++;
        this.updateStat();
      }
    }
    popBg() {
      const c = ((this.bgHi >> 6) & 2) | (this.bgLo >> 7);
      this.bgLo = (this.bgLo << 1) & 0xff; this.bgHi = (this.bgHi << 1) & 0xff;
      this.bgN--;
      return c;
    }

    // ---- CPU 쪽 접근
    get vramBlocked() { return this.statMode === 3 || (this.mode === 3 && !this.firstLine); }
    get oamBlocked() { return this.statMode === 3 || (this.mode >= 2 && !this.firstLine); }

    read(a) {
      switch (a) {
        case 0x40: return this.lcdc;
        case 0x41: return 0x80 | this.statEn | (this.lyCmp === this.lyc ? 4 : 0) | this.statMode;
        case 0x42: return this.scy;
        case 0x43: return this.scx;
        case 0x44: return this.ly;
        case 0x45: return this.lyc;
        case 0x47: return this.bgp;
        case 0x48: return this.obp0;
        case 0x49: return this.obp1;
        case 0x4a: return this.wy;
        case 0x4b: return this.wx;
      }
      return 0xff;
    }
    write(a, v) {
      switch (a) {
        case 0x40: this.writeLcdc(v); break;
        case 0x41:
          // DMG 버그: 한 순간 $FF를 쓴 것처럼 동작한다
          if (this.lcdc & 0x80) this.updateStat(0x78);
          this.statEn = v & 0x78;
          if (this.lcdc & 0x80) this.updateStat();
          break;
        case 0x42: this.scy = v; break;
        case 0x43: this.scx = v; break;
        case 0x45: this.lyc = v; if (this.lcdc & 0x80) this.updateStat(); break;
        case 0x47: this.bgp = v; break;
        case 0x48: this.obp0 = v; break;
        case 0x49: this.obp1 = v; break;
        case 0x4a: this.wy = v; break;
        case 0x4b: this.wx = v; break;
      }
    }
    writeLcdc(v) {
      const was = this.lcdc & 0x80;
      this.lcdc = v;
      if (was && !(v & 0x80)) {
        this.line = 0; this.dot = 0; this.ly = 0; this.mode = 0; this.statMode = 0;
        this.pulse2 = 0; this.statLine = 0; this.firstLine = 0; this.winTrig = 0; this.winLine = 0;
        this.front.fill(0);
      } else if (!was && v & 0x80) {
        // 켠 직후의 0번 줄은 4도트 짧고, 모드 2 대신 모드 0으로 보이며 스프라이트를 찾지 않는다
        this.line = 0; this.dot = 4; this.ly = 0; this.lyCmp = 0; this.mode = 0; this.statMode = 0;
        this.firstLine = 1; this.skipFrame = 1; this.objN = 0;
        this.winLine = 0; this.winTrig = this.wy === 0 ? 1 : 0;
        this.updateStat();
      }
    }
  }
  PPU.FIELDS = ['lcdc', 'statEn', 'scy', 'scx', 'lyc', 'bgp', 'obp0', 'obp1', 'wy', 'wx', 'line', 'dot', 'ly', 'lyCmp',
    'mode', 'statMode', 'pulse2', 'statLine', 'firstLine', 'skipFrame', 'frames', 'objN', 'objAt', 'lx', 'startup', 'fine', 'fineDone',
    'stall', 'fs', 'fetchX', 'tile', 'tLo', 'tHi', 'bgN', 'bgLo', 'bgHi', 'spLo', 'spHi', 'spPal', 'spPri', 'winTrig', 'winOn', 'winLine'];
  PPU.ARRAYS = ['vram', 'oam', 'fb', 'front', 'objX', 'objI', 'objRow'];
  PPU.W = W; PPU.H = H;
  GB.PPU = PPU;
})(globalThis);
