// 부품을 하나로 묶는 본체: 버스, DMA, 조이패드, 상태 저장, 실행 루프
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});
  const FRAME = 70224; // 한 프레임의 T-cycle

  class Machine {
    constructor(rom, opt = {}) {
      this.cart = new GB.Cart(rom);
      this.wram = new Uint8Array(0x2000);
      this.hram = new Uint8Array(0x7f);
      this.ie = 0; this.iflag = 0x01; // 읽을 때 상위 3비트는 1
      this.p1 = 0x00; this.buttons = 0;
      this.dmaReg = 0xff; this.dmaSrc = 0; this.dmaPos = 160; this.dmaDelay = 0; this.dmaNext = 0;
      this.dmaByte = 0; this.dmaOn = 0;
      this.cycles = 0; this.target = 0; this.frame = 0;
      this.apu = new GB.APU(this);
      this.timer = new GB.Timer(this);
      this.ppu = new GB.PPU(this);
      this.cpu = new GB.CPU(this);
      this.breakpoints = new Set();   // PC (0-65535). ROMX는 bank<<16 | 주소도 가능
      this.watch = new Set();         // 쓰기 감시 주소
      this.watchHit = -1;
      this.softBreak = false;         // LD B,B에서 멈출지(테스트 ROM용)
      this.hitSoft = false;
      if (opt.sampleRate) this.apu.setRate(opt.sampleRate);
    }

    // ---- 시간: M-cycle 하나
    tick() {
      this.cycles += 4;
      this.timer.step();
      if (this.dmaOn || this.dmaDelay) this.dmaStep();
      this.ppu.step();
      this.apu.step();
    }
    idleTick() { this.cycles += 4; } // STOP: 시계가 멈춘 상태
    stop() { this.timer.write(0x04, 0); }

    dmaStep() {
      if (this.dmaOn) {
        if (this.dmaPos === 160) this.dmaOn = 0;
        else {
          this.dmaByte = this.dmaRead((this.dmaSrc + this.dmaPos) & 0xffff);
          this.ppu.oam[this.dmaPos++] = this.dmaByte;
        }
      }
      if (this.dmaDelay && --this.dmaDelay === 0) {
        this.dmaSrc = this.dmaNext; this.dmaPos = 0; this.dmaOn = 1;
        this.dmaByte = this.dmaRead(this.dmaSrc);
        this.ppu.oam[this.dmaPos++] = this.dmaByte;
      }
    }
    dmaRead(a) {
      if (a >= 0xe000) a -= 0x2000; // DMG의 DMA는 $E000 이상을 WRAM 에코로 읽는다
      if (a < 0x8000) return this.cart.readRom(a);
      if (a < 0xa000) return this.ppu.vramBlocked ? 0xff : this.ppu.vram[a & 0x1fff];
      if (a < 0xc000) return this.cart.readRam(a);
      return this.wram[a & 0x1fff];
    }
    get dmaBlocksOam() { return this.dmaOn; }
    // DMA가 쓰는 버스(외부 버스 또는 VRAM 버스)와 겹치는 접근인지
    dmaConflict(a) {
      if (a >= 0xfe00) return false;
      const vramBus = a >= 0x8000 && a < 0xa000;
      const srcVram = this.dmaSrc >= 0x8000 && this.dmaSrc < 0xa000;
      return vramBus === srcVram;
    }

    // ---- 버스
    read(a) {
      if (this.dmaOn && this.dmaConflict(a)) return this.dmaByte;
      if (a < 0x8000) return this.cart.readRom(a);
      if (a < 0xa000) return this.ppu.vramBlocked ? 0xff : this.ppu.vram[a & 0x1fff];
      if (a < 0xc000) return this.cart.readRam(a);
      if (a < 0xfe00) return this.wram[a & 0x1fff];
      if (a < 0xfea0) return this.ppu.oamBlocked || this.dmaOn ? 0xff : this.ppu.oam[a & 0xff];
      if (a < 0xff00) return this.ppu.oamBlocked || this.dmaOn ? 0xff : 0x00;
      if (a < 0xff80) return this.readIo(a & 0x7f);
      return a === 0xffff ? this.ie : this.hram[a & 0x7f];
    }
    write(a, v) {
      if (this.watch.size && this.watch.has(a)) this.watchHit = a;
      if (this.dmaOn && this.dmaConflict(a)) return;
      if (a < 0x8000) this.cart.writeRom(a, v);
      else if (a < 0xa000) { if (!this.ppu.vramBlocked) this.ppu.vram[a & 0x1fff] = v; }
      else if (a < 0xc000) this.cart.writeRam(a, v);
      else if (a < 0xfe00) this.wram[a & 0x1fff] = v;
      else if (a < 0xfea0) { if (!this.ppu.oamBlocked && !this.dmaOn) this.ppu.oam[a & 0xff] = v; }
      else if (a < 0xff00) return;
      else if (a < 0xff80) this.writeIo(a & 0x7f, v);
      else if (a === 0xffff) this.ie = v;
      else this.hram[a & 0x7f] = v;
    }
    readIo(a) {
      if (a === 0x00) return 0xc0 | this.p1 | this.joypadLines();
      if (a < 0x08) return this.timer.read(a);
      if (a === 0x0f) return 0xe0 | this.iflag;
      if (a >= 0x10 && a < 0x40) return this.apu.read(a);
      if (a === 0x46) return this.dmaReg;
      if (a >= 0x40 && a < 0x4c) return this.ppu.read(a);
      return 0xff;
    }
    writeIo(a, v) {
      if (a === 0x00) { const b = this.joypadLines(); this.p1 = v & 0x30; this.joypadEdge(b); }
      else if (a < 0x08) this.timer.write(a, v);
      else if (a === 0x0f) this.iflag = v & 0x1f;
      else if (a >= 0x10 && a < 0x40) this.apu.write(a, v);
      else if (a === 0x46) { this.dmaReg = v; this.dmaNext = v << 8; this.dmaDelay = 2; }
      else if (a >= 0x40 && a < 0x4c) this.ppu.write(a, v);
    }
    // 디버거용: 차단 규칙과 부작용 없이 읽는다
    peek(a) {
      if (a < 0x8000) return this.cart.readRom(a);
      if (a < 0xa000) return this.ppu.vram[a & 0x1fff];
      if (a < 0xc000) return this.cart.readRam(a);
      if (a < 0xfe00) return this.wram[a & 0x1fff];
      if (a < 0xfea0) return this.ppu.oam[a & 0xff];
      if (a < 0xff00) return 0;
      if (a < 0xff80) return this.readIo(a & 0x7f);
      return a === 0xffff ? this.ie : this.hram[a & 0x7f];
    }

    // ---- 조이패드. buttons 비트: 0 오른쪽 1 왼쪽 2 위 3 아래 4 A 5 B 6 SELECT 7 START
    joypadLines() {
      let r = 0x0f;
      if (!(this.p1 & 0x10)) r &= ~(this.buttons & 15);
      if (!(this.p1 & 0x20)) r &= ~(this.buttons >> 4);
      return r & 15;
    }
    joypadEdge(before) { if (before & ~this.joypadLines()) this.iflag |= 0x10; }
    setButtons(mask) {
      // 실제 십자키는 반대 방향을 동시에 누를 수 없다
      if ((mask & 3) === 3) mask &= ~3;
      if ((mask & 12) === 12) mask &= ~12;
      const b = this.joypadLines();
      this.buttons = mask;
      this.joypadEdge(b);
    }

    // ---- 실행
    bpHit() {
      const pc = this.cpu.pc;
      if (this.breakpoints.has(pc)) return true;
      return pc >= 0x4000 && pc < 0x8000 && this.breakpoints.has((this.cart.romBank << 16) | pc);
    }
    // 한 프레임(70224 T-cycle)만큼 실행한다. 중단점에 걸리면 'break'를 돌려주고, 다시 부르면 이어서 돈다
    runFrame(ignoreFirst) {
      if (this.cycles >= this.target) this.target += FRAME;
      const cpu = this.cpu;
      if (!this.breakpoints.size && !this.watch.size && !this.softBreak) {
        while (this.cycles < this.target) cpu.step();
      } else {
        let first = ignoreFirst;
        while (this.cycles < this.target) {
          if (!first && this.breakpoints.size && !cpu.halted && this.bpHit()) return 'break';
          first = false;
          const op = this.softBreak && !cpu.halted ? this.peek(cpu.pc) : 0;
          cpu.step();
          if (this.watchHit >= 0) return 'watch';
          if (op === 0x40) { this.hitSoft = true; return 'soft'; }
        }
      }
      this.frame++;
      return 'frame';
    }
    stepInstruction() {
      const cpu = this.cpu;
      cpu.step();
      let guard = 0;
      while (cpu.halted && guard++ < 200000) cpu.step(); // HALT는 깨어날 때까지를 한 단계로 본다
      while (this.cycles >= this.target) { this.target += FRAME; this.frame++; }
    }

    // ---- 상태 저장: 모든 스칼라는 Float64, 배열은 그대로 이어 붙인다
    layout() {
      if (this._layout) return this._layout;
      const scalars = [], arrays = [];
      const add = (o, fields) => { for (const f of fields) scalars.push([o, f]); };
      add(this, Machine.FIELDS); add(this.cpu, GB.CPU.FIELDS); add(this.timer, GB.Timer.FIELDS);
      add(this.cart, GB.Cart.FIELDS); add(this.ppu, GB.PPU.FIELDS); add(this.apu, GB.APU.FIELDS);
      for (const c of this.apu.ch) add(c, GB.APU.CH_FIELDS);
      arrays.push([this, 'wram'], [this, 'hram'], [this.cart, 'ram']);
      for (const f of GB.PPU.ARRAYS) arrays.push([this.ppu, f]);
      for (const f of GB.APU.ARRAYS) arrays.push([this.apu, f]);
      let size = scalars.length * 8;
      for (const [o, f] of arrays) size += o[f].length;
      return (this._layout = { scalars, arrays, size });
    }
    get stateSize() { return this.layout().size; }
    saveState(into) {
      const { scalars, arrays, size } = this.layout();
      const buf = into || new Uint8Array(size);
      const dv = new Float64Array(buf.buffer, buf.byteOffset, scalars.length);
      for (let i = 0; i < scalars.length; i++) dv[i] = scalars[i][0][scalars[i][1]];
      let p = scalars.length * 8;
      for (const [o, f] of arrays) { buf.set(o[f], p); p += o[f].length; }
      return buf;
    }
    loadState(buf) {
      const { scalars, arrays, size } = this.layout();
      if (buf.length !== size) throw new Error('상태 파일의 크기가 이 ROM과 맞지 않아요.');
      const dv = new Float64Array(buf.buffer, buf.byteOffset, scalars.length);
      for (let i = 0; i < scalars.length; i++) scalars[i][0][scalars[i][1]] = dv[i];
      let p = scalars.length * 8;
      for (const [o, f] of arrays) { o[f].set(buf.subarray(p, p + o[f].length)); p += o[f].length; }
      this.cart.remap();
      this.apu.dirty = 1;
      this.watchHit = -1; this.hitSoft = false;
    }
  }
  Machine.FIELDS = ['ie', 'iflag', 'p1', 'buttons', 'dmaReg', 'dmaSrc', 'dmaPos', 'dmaDelay', 'dmaNext', 'dmaByte', 'dmaOn', 'cycles', 'target', 'frame'];
  Machine.FRAME = FRAME;
  Machine.CLOCK = 4194304;
  GB.Machine = Machine;
})(globalThis);
