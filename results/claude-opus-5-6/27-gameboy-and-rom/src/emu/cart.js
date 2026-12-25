// 카트리지: ROM만 있는 형식과 MBC1(+RAM +배터리)
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});

  const RAM_SIZES = [0, 0x800, 0x2000, 0x8000, 0x20000, 0x10000];
  // 헤더 $0147 값 → [MBC1 여부, RAM 여부, 배터리 여부]
  const TYPES = {
    0x00: [0, 0, 0], 0x08: [0, 1, 0], 0x09: [0, 1, 1],
    0x01: [1, 0, 0], 0x02: [1, 1, 0], 0x03: [1, 1, 1],
  };

  class Cart {
    constructor(rom) {
      if (rom.length < 0x8000) throw new Error('ROM이 32KB보다 작아요.');
      const kind = TYPES[rom[0x147]];
      if (!kind) {
        throw new Error('지원하지 않는 카트리지 형식이에요: $' + rom[0x147].toString(16).padStart(2, '0') + ' (ROM 전용과 MBC1만 지원)');
      }
      this.rom = rom;
      this.mbc1 = !!kind[0];
      this.battery = !!kind[2];
      this.romMask = (rom.length >> 14) - 1;
      this.ram = new Uint8Array(kind[1] ? RAM_SIZES[rom[0x149]] || 0x2000 : 0);
      this.ramEnabled = this.mbc1 ? 0 : 1;
      this.bank1 = 1; // $2000-3FFF, 5비트. 0을 쓰면 1로 바뀐다
      this.bank2 = 0; // $4000-5FFF, 2비트
      this.mode = 0;  // $6000-7FFF
      this.dirty = false;
      this.remap();
    }
    remap() {
      if (!this.mbc1) { this.lo = 0; this.hi = 0x4000; this.ramBase = 0; return; }
      this.lo = ((this.mode ? this.bank2 << 5 : 0) & this.romMask) << 14;
      this.hi = (((this.bank2 << 5) | this.bank1) & this.romMask) << 14;
      this.ramBase = this.ram.length > 0x2000 && this.mode ? this.bank2 << 13 : 0;
    }
    get romBank() { return this.hi >> 14; }
    readRom(a) { return a < 0x4000 ? this.rom[this.lo + a] : this.rom[this.hi + a - 0x4000]; }
    writeRom(a, v) {
      if (!this.mbc1) return;
      switch (a >> 13) {
        case 0: this.ramEnabled = (v & 0x0f) === 0x0a ? 1 : 0; break;
        case 1: this.bank1 = v & 0x1f || 1; break;
        case 2: this.bank2 = v & 3; break;
        case 3: this.mode = v & 1; break;
      }
      this.remap();
    }
    readRam(a) {
      if (!this.ramEnabled || !this.ram.length) return 0xff;
      return this.ram[(this.ramBase + (a & 0x1fff)) & (this.ram.length - 1)];
    }
    writeRam(a, v) {
      if (!this.ramEnabled || !this.ram.length) return;
      this.ram[(this.ramBase + (a & 0x1fff)) & (this.ram.length - 1)] = v;
      this.dirty = true;
    }
    get title() {
      let s = '';
      for (let i = 0x134; i < 0x143 && this.rom[i]; i++) s += String.fromCharCode(this.rom[i]);
      return s;
    }
  }
  Cart.FIELDS = ['ramEnabled', 'bank1', 'bank2', 'mode'];
  GB.Cart = Cart;
})(globalThis);
