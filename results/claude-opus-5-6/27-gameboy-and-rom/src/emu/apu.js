// APU: 사각파 2개(1번은 스윕), 파형, 노이즈. 프레임 시퀀서는 DIV가 돌린다.
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});
  const DUTY = [0x01, 0x81, 0x87, 0x7e]; // 비트 7부터 재생: 12.5% 25% 50% 75%
  const DIVISOR = [8, 16, 32, 48, 64, 80, 96, 112];
  const READ_MASK = [
    0x80, 0x3f, 0x00, 0xff, 0xbf, 0xff, 0x3f, 0x00, 0xff, 0xbf,
    0x7f, 0xff, 0x9f, 0xff, 0xbf, 0xff, 0xff, 0x00, 0x00, 0xbf, 0x00, 0x00, 0x70,
  ];
  const CLOCK = 4194304;

  const CH_FIELDS = ['on', 'dac', 'len', 'lenEn', 'freq', 'timer', 'pos', 'vol', 'envInit', 'envUp', 'envPeriod', 'envTimer', 'duty', 'out', 'sample', 'fetched'];
  const channel = () => { const c = {}; for (const f of CH_FIELDS) c[f] = 0; return c; };

  class APU {
    constructor(m) {
      this.m = m;
      this.regs = new Uint8Array(0x17); // NR10..NR52의 마지막 쓰기 값
      this.wave = new Uint8Array(16);
      this.ch = [channel(), channel(), channel(), channel()];
      this.power = 1; this.seq = 0;
      this.swTimer = 0; this.swShadow = 0; this.swOn = 0; this.swNeg = 0;
      this.lfsr = 0x7fff;
      this.muted = [false, false, false, false];
      this.dirty = 1; this.mixL = 0; this.mixR = 0;
      // 부트 직후 레지스터
      const init = [0x80, 0xbf, 0xf3, 0xff, 0xbf, 0xff, 0x3f, 0x00, 0xff, 0xbf, 0x7f, 0xff, 0x9f, 0xff, 0xbf, 0xff, 0xff, 0x00, 0x00, 0xbf, 0x77, 0xf3, 0xf1];
      this.regs.set(init);
      const c = this.ch[0];
      c.on = 1; c.dac = 1; c.duty = 2; c.freq = 0x7ff; c.envInit = 15; c.envPeriod = 3; c.timer = 4;
      this.setRate(0);
    }

    setRate(rate) {
      this.rate = rate;
      this.phase = 0; this.accL = 0; this.accR = 0; this.accN = 0;
      this.capL = 0; this.capR = 0;
      this.hp = rate ? Math.pow(0.999958, CLOCK / rate) : 0;
      if (!this.bufL) { this.bufL = new Float32Array(8192); this.bufR = new Float32Array(8192); }
      this.bufN = 0;
    }

    step() { // 4 T-cycle
      if (this.power) {
        const ch = this.ch, a = ch[0], b = ch[1], w = ch[2], n = ch[3];
        if (a.on && (a.timer -= 4) <= 0) { a.timer += (2048 - a.freq) * 4; a.pos = (a.pos + 1) & 7; this.square(a); }
        if (b.on && (b.timer -= 4) <= 0) { b.timer += (2048 - b.freq) * 4; b.pos = (b.pos + 1) & 7; this.square(b); }
        if (w.on) {
          w.fetched = 0;
          w.timer -= 4;
          while (w.timer <= 0) {
            w.fetched = w.timer > -2 ? 1 : 0; // CPU 접근과 겹치는 2 T-cycle 창
            w.timer += (2048 - w.freq) * 2;
            w.pos = (w.pos + 1) & 31;
            w.sample = this.wave[w.pos >> 1];
            this.waveOut();
          }
        }
        if (n.on && (n.timer -= 4) <= 0) this.noise(n);
      }
      if (this.rate) this.mix();
    }

    square(c) {
      const o = c.on && (DUTY[c.duty] >> (7 - c.pos)) & 1 ? c.vol : 0;
      if (o !== c.out) { c.out = o; this.dirty = 1; }
    }
    waveOut() {
      const c = this.ch[2];
      const s = c.pos & 1 ? c.sample & 15 : c.sample >> 4;
      const o = c.on && c.vol ? s >> (c.vol - 1) : 0; // vol: 0 음소거, 1 100%, 2 50%, 3 25%
      if (o !== c.out) { c.out = o; this.dirty = 1; }
    }
    noise(c) {
      const nr43 = this.regs[0x12], shift = nr43 >> 4;
      do {
        c.timer += DIVISOR[nr43 & 7] << shift;
        if (shift >= 14) continue; // 이 구간에서는 LFSR에 클록이 들어가지 않는다
        const x = (this.lfsr ^ (this.lfsr >> 1)) & 1;
        this.lfsr = (this.lfsr >> 1) | (x << 14);
        if (nr43 & 8) this.lfsr = (this.lfsr & ~0x40) | (x << 6);
      } while (c.timer <= 0);
      this.noiseOut();
    }
    noiseOut() {
      const c = this.ch[3];
      const o = c.on && !(this.lfsr & 1) ? c.vol : 0;
      if (o !== c.out) { c.out = o; this.dirty = 1; }
    }

    mix() {
      if (this.dirty) {
        this.dirty = 0;
        const pan = this.regs[0x15], vol = this.regs[0x14];
        let l = 0, r = 0;
        for (let i = 0; i < 4; i++) {
          const c = this.ch[i];
          if (!c.dac || this.muted[i]) continue;
          const v = c.on ? c.out / 7.5 - 1 : -1;
          if (pan & (0x10 << i)) l += v;
          if (pan & (1 << i)) r += v;
        }
        this.mixL = this.power ? l * (((vol >> 4) & 7) + 1) / 32 : 0;
        this.mixR = this.power ? r * ((vol & 7) + 1) / 32 : 0;
      }
      this.accL += this.mixL; this.accR += this.mixR; this.accN++;
      this.phase += this.rate * 4;
      if (this.phase >= CLOCK) {
        this.phase -= CLOCK;
        const l = this.accL / this.accN, r = this.accR / this.accN;
        this.accL = this.accR = this.accN = 0;
        // 출력단의 커패시터(고역 통과)
        const ol = l - this.capL, or = r - this.capR;
        this.capL = l - ol * this.hp; this.capR = r - or * this.hp;
        if (this.bufN < 8192) { this.bufL[this.bufN] = ol; this.bufR[this.bufN++] = or; }
      }
    }

    // ---- 프레임 시퀀서(512Hz)
    sequencer() {
      if (!this.power) return;
      const s = this.seq;
      this.seq = (s + 1) & 7;
      if (!(s & 1)) for (let i = 0; i < 4; i++) this.clockLength(i);
      if (s === 2 || s === 6) this.clockSweep();
      if (s === 7) { this.clockEnv(0); this.clockEnv(1); this.clockEnv(3); }
    }
    clockLength(i) {
      const c = this.ch[i];
      if (c.lenEn && c.len && --c.len === 0) this.stop(i);
    }
    stop(i) { const c = this.ch[i]; c.on = 0; c.out = 0; this.dirty = 1; }
    clockEnv(i) {
      const c = this.ch[i];
      if (!c.envPeriod || !c.on) return;
      if (--c.envTimer > 0) return;
      c.envTimer = c.envPeriod;
      if (c.envUp ? c.vol < 15 : c.vol > 0) {
        c.vol += c.envUp ? 1 : -1;
        if (i === 3) this.noiseOut(); else this.square(c);
      }
    }
    sweepNext() {
      const nr10 = this.regs[0], d = this.swShadow >> (nr10 & 7);
      let n;
      if (nr10 & 8) { this.swNeg = 1; n = this.swShadow - d; } else n = this.swShadow + d;
      if (n > 2047) this.stop(0);
      return n;
    }
    clockSweep() {
      if (--this.swTimer > 0) return;
      const nr10 = this.regs[0], period = (nr10 >> 4) & 7;
      this.swTimer = period || 8;
      if (!this.swOn || !period) return;
      const n = this.sweepNext();
      if (n <= 2047 && nr10 & 7) {
        this.swShadow = n; this.ch[0].freq = n;
        this.sweepNext();
      }
    }

    trigger(i) {
      const c = this.ch[i];
      c.on = c.dac;
      if (!c.len) {
        c.len = i === 2 ? 256 : 64;
        if (c.lenEn && this.seq & 1) c.len--; // 다음 단계가 길이를 세지 않는 단계면 하나 먼저 줄어든다
      }
      if (i === 2) { c.timer = (2048 - c.freq) * 2 + 6; c.pos = 0; }
      else {
        c.vol = c.envInit; c.envTimer = c.envPeriod || 8;
        if (i === 3) { this.lfsr = 0x7fff; c.timer = DIVISOR[this.regs[0x12] & 7] << (this.regs[0x12] >> 4); }
        else c.timer = (2048 - c.freq) * 4 + (c.timer & 3);
      }
      if (i === 0) {
        const nr10 = this.regs[0], period = (nr10 >> 4) & 7;
        this.swShadow = c.freq; this.swTimer = period || 8; this.swNeg = 0;
        this.swOn = period || nr10 & 7 ? 1 : 0;
        if (nr10 & 7) this.sweepNext();
      }
      this.refresh(i);
    }
    refresh(i) { if (i < 2) this.square(this.ch[i]); else if (i === 2) this.waveOut(); else this.noiseOut(); this.dirty = 1; }

    read(a) {
      if (a >= 0x30) {
        const w = this.ch[2];
        if (!w.on) return this.wave[a - 0x30];
        return w.fetched ? this.wave[w.pos >> 1] : 0xff; // DMG: 재생 중에는 채널이 읽는 순간에만 보인다
      }
      if (a === 0x26) {
        let v = this.power ? 0xf0 : 0x70;
        for (let i = 0; i < 4; i++) if (this.ch[i].on) v |= 1 << i;
        return v;
      }
      if (a > 0x26) return 0xff;
      return this.regs[a - 0x10] | READ_MASK[a - 0x10];
    }

    write(a, v) {
      if (a >= 0x30) {
        const w = this.ch[2];
        if (!w.on) this.wave[a - 0x30] = v;
        else if (w.fetched) this.wave[w.pos >> 1] = v;
        return;
      }
      if (a > 0x26) return;
      if (a === 0x26) { this.setPower(v & 0x80); return; }
      const r = a - 0x10, i = (r / 5) | 0, k = r % 5;
      if (!this.power) {
        // 전원이 꺼져 있어도 DMG는 길이 카운터만 받아들인다
        if (r < 0x14 && k === 1) this.ch[i].len = i === 2 ? 256 - v : 64 - (v & 63);
        return;
      }
      if (r === 0) {
        const wasNeg = this.regs[0] & 8;
        this.regs[0] = v;
        if (wasNeg && !(v & 8) && this.swNeg) this.stop(0); // 빼기로 계산한 뒤 더하기로 바꾸면 꺼진다
        return;
      }
      this.regs[r] = v;
      if (r >= 0x14) { this.dirty = 1; return; }
      const c = this.ch[i];
      switch (k) {
        case 0: if (i === 2) { c.dac = v >> 7; if (!c.dac) this.stop(2); this.dirty = 1; } break;
        case 1:
          if (i < 2) c.duty = v >> 6;
          c.len = i === 2 ? 256 - v : 64 - (v & 63);
          break;
        case 2:
          if (i === 2) { c.vol = (v >> 5) & 3; this.waveOut(); break; }
          c.envInit = v >> 4; c.envUp = (v >> 3) & 1; c.envPeriod = v & 7;
          c.dac = v & 0xf8 ? 1 : 0;
          if (!c.dac) this.stop(i);
          this.dirty = 1;
          break;
        case 3: if (i < 3) c.freq = (c.freq & 0x700) | v; break;
        case 4: {
          if (i < 3) c.freq = (c.freq & 0xff) | ((v & 7) << 8);
          const wasEn = c.lenEn;
          c.lenEn = (v >> 6) & 1;
          if (!wasEn && c.lenEn && this.seq & 1 && c.len && --c.len === 0 && !(v & 0x80)) this.stop(i);
          if (v & 0x80) this.trigger(i);
          break;
        }
      }
    }

    setPower(on) {
      if (on && !this.power) { this.power = 1; this.seq = 0; for (const c of this.ch) c.pos = 0; this.ch[2].sample = 0; }
      else if (!on && this.power) {
        for (let i = 0; i < 4; i++) {
          const len = this.ch[i].len; // DMG는 길이 카운터를 유지한다
          for (const f of CH_FIELDS) this.ch[i][f] = 0;
          this.ch[i].len = len;
        }
        this.regs.fill(0); this.swOn = 0; this.swNeg = 0;
        this.power = 0;
      }
      this.dirty = 1;
    }
  }
  APU.FIELDS = ['power', 'seq', 'swTimer', 'swShadow', 'swOn', 'swNeg', 'lfsr'];
  APU.ARRAYS = ['regs', 'wave'];
  APU.CH_FIELDS = CH_FIELDS;
  GB.APU = APU;
})(globalThis);
