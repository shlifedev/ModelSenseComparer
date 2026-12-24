(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.Cartridge = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RAM_SIZE_MAP = {
    0x00: 0,
    0x01: 2048,
    0x02: 8192,
    0x03: 32768,
    0x04: 131072,
    0x05: 65536,
  };

  class Cartridge {
    constructor(romBytes) {
      this.rom = romBytes instanceof Uint8Array ? romBytes : new Uint8Array(romBytes);
      if (this.rom.length < 0x8000) {
        const padded = new Uint8Array(0x8000);
        padded.set(this.rom);
        this.rom = padded;
      }

      // Header metadata
      let title = '';
      for (let i = 0x0134; i <= 0x0143; i++) {
        const c = this.rom[i];
        if (c === 0) break;
        if (c >= 32 && c < 127) title += String.fromCharCode(c);
      }
      this.title = title.trim() || 'UNTITLED';
      this.cartType = this.rom[0x0147];
      this.romSizeCode = this.rom[0x0148];
      this.ramSizeCode = this.rom[0x0149];
      this.headerChecksum = this.rom[0x014D];
      this.globalChecksum = (this.rom[0x014E] << 8) | this.rom[0x014F];

      this.isMBC1 = this.cartType === 0x01 || this.cartType === 0x02 || this.cartType === 0x03;
      this.hasBattery = this.cartType === 0x03;
      this.hasRam = this.cartType === 0x02 || this.cartType === 0x03;

      this.romBankCount = Math.max(2, this.rom.length >> 14);
      const declaredRam = RAM_SIZE_MAP[this.ramSizeCode] || 0;
      const ramSize = this.hasRam ? Math.max(8192, declaredRam) : declaredRam;
      this.ram = new Uint8Array(ramSize);
      this.ramBankCount = Math.max(1, ramSize >> 13);

      // MBC1 registers
      this.ramEnabled = false;
      this.romBankLow5 = 1; // $2000-$3FFF (0 maps to 1)
      this.bankHigh2 = 0;   // $4000-$5FFF
      this.bankMode = 0;    // $6000-$7FFF (0: simple, 1: advanced)
      this.ramDirty = false;
    }

    getSaveKey() {
      const h = this.headerChecksum.toString(16).padStart(2, '0');
      const g = this.globalChecksum.toString(16).padStart(4, '0');
      return `gb_sram_${this.title}_${h}_${g}`;
    }

    verifyHeaderChecksum() {
      let x = 0;
      for (let i = 0x0134; i <= 0x014C; i++) {
        x = (x - this.rom[i] - 1) & 0xFF;
      }
      return x === this.headerChecksum;
    }

    resetMBC() {
      this.ramEnabled = false;
      this.romBankLow5 = 1;
      this.bankHigh2 = 0;
      this.bankMode = 0;
    }

    getRomBank0() {
      if (!this.isMBC1 || this.bankMode === 0) return 0;
      return ((this.bankHigh2 << 5) % this.romBankCount);
    }

    getRomBank1() {
      if (!this.isMBC1) return 1 % this.romBankCount;
      const bank = (this.bankHigh2 << 5) | this.romBankLow5;
      return bank % this.romBankCount;
    }

    getRamBank() {
      if (!this.isMBC1 || this.bankMode === 0) return 0;
      return this.bankHigh2 % this.ramBankCount;
    }

    readROM(addr) {
      if (addr < 0x4000) {
        const bank = this.getRomBank0();
        const off = (bank << 14) + addr;
        return this.rom[off % this.rom.length];
      }
      const bank = this.getRomBank1();
      const off = (bank << 14) + (addr - 0x4000);
      return this.rom[off % this.rom.length];
    }

    writeROM(addr, val) {
      if (!this.isMBC1) return;
      if (addr < 0x2000) {
        this.ramEnabled = (val & 0x0F) === 0x0A;
      } else if (addr < 0x4000) {
        let low5 = val & 0x1F;
        if (low5 === 0) low5 = 1;
        this.romBankLow5 = low5;
      } else if (addr < 0x6000) {
        this.bankHigh2 = val & 0x03;
      } else if (addr < 0x8000) {
        this.bankMode = val & 0x01;
      }
    }

    readRAM(addr) {
      if (!this.ram.length || !this.ramEnabled) return 0xFF;
      const bank = this.getRamBank();
      const off = (bank << 13) + (addr - 0xA000);
      if (off < 0 || off >= this.ram.length) return 0xFF;
      return this.ram[off];
    }

    writeRAM(addr, val) {
      if (!this.ram.length || !this.ramEnabled) return;
      const bank = this.getRamBank();
      const off = (bank << 13) + (addr - 0xA000);
      if (off < 0 || off >= this.ram.length) return;
      this.ram[off] = val & 0xFF;
      if (this.hasBattery) this.ramDirty = true;
    }

    loadSRAM(bytes) {
      if (!bytes || !this.ram.length) return;
      const len = Math.min(this.ram.length, bytes.length);
      for (let i = 0; i < len; i++) this.ram[i] = bytes[i];
      this.ramDirty = false;
    }

    getSRAMCopy() {
      return new Uint8Array(this.ram);
    }

    saveState() {
      return {
        ramEnabled: this.ramEnabled ? 1 : 0,
        romBankLow5: this.romBankLow5,
        bankHigh2: this.bankHigh2,
        bankMode: this.bankMode,
        ram: new Uint8Array(this.ram),
      };
    }

    loadState(s) {
      this.ramEnabled = !!s.ramEnabled;
      this.romBankLow5 = s.romBankLow5;
      this.bankHigh2 = s.bankHigh2;
      this.bankMode = s.bankMode;
      if (s.ram && this.ram.length) {
        this.ram.set(s.ram.subarray(0, this.ram.length));
      }
    }
  }

  return Cartridge;
});
