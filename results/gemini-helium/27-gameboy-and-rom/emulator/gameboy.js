(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(
      require('./cartridge'),
      require('./timer'),
      require('./apu'),
      require('./ppu'),
      require('./cpu'),
      require('./disasm')
    );
  } else {
    root.GB = root.GB || {};
    root.GB.GameBoy = factory(
      root.GB.Cartridge,
      root.GB.Timer,
      root.GB.APU,
      root.GB.PPU,
      root.GB.CPU,
      root.GB.disasm
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Cartridge, Timer, APU, PPU, CPU, disasm) {
  'use strict';

  // Joypad bitmask constants (active-high in host API, inverted on $FF00 read)
  const BTN_RIGHT  = 1 << 0;
  const BTN_LEFT   = 1 << 1;
  const BTN_UP     = 1 << 2;
  const BTN_DOWN   = 1 << 3;
  const BTN_A      = 1 << 4;
  const BTN_B      = 1 << 5;
  const BTN_SELECT = 1 << 6;
  const BTN_START  = 1 << 7;

  class GameBoy {
    constructor(options = {}) {
      this.cart = null;
      this.wram = new Uint8Array(0x2000); // $C000-$DFFF
      this.hram = new Uint8Array(0x7F);   // $FF80-$FFFE

      const reqInt = (bit) => this.requestInterrupt(bit);
      this.timer = new Timer(reqInt);
      this.apu = new APU(options.sampleRate || 44100);
      this.timer.onDivBit12Fall = () => this.apu.clockFrameSequencer();
      this.ppu = new PPU(reqInt);
      this.cpu = new CPU(this);

      this.ie = 0x00;
      this.iflag = 0xE1; // Post-boot IF (upper 3 bits read as 1, VBlank bit set)
      this.joySelect = 0x30;
      this.buttons = 0; // active-high mask using BTN_*
      this.sb = 0x00;
      this.sc = 0x7E;
      this.serialTimer = 0;
      this.serialLog = [];

      // OAM DMA state
      this.dmaActive = false;
      this.dmaPending = false;
      this.dmaStartDelay = 0;
      this.dmaSource = 0;
      this.dmaIndex = 0;

      this.breakpoints = new Set();
      this.hitBreakpoint = false;
      this.frameCount = 0;
      this.totalTCycles = 0;
      this.disasm = disasm;
    }

    loadROM(bytes, sramBytes = null) {
      this.cart = new Cartridge(bytes);
      if (sramBytes) this.cart.loadSRAM(sramBytes);
      this.reset();
    }

    reset() {
      this.wram.fill(0);
      this.hram.fill(0);
      this.timer.reset();
      this.apu.reset();
      this.ppu.reset();
      this.cpu.reset();
      if (this.cart) this.cart.resetMBC();

      this.ie = 0x00;
      this.iflag = 0xE1;
      this.joySelect = 0x30;
      this.sb = 0x00;
      this.sc = 0x7E;
      this.serialTimer = 0;
      this.serialLog.length = 0;
      this.dmaActive = false;
      this.dmaPending = false;
      this.dmaStartDelay = 0;
      this.dmaSource = 0;
      this.dmaIndex = 0;
      this.hitBreakpoint = false;
      this.frameCount = 0;
      this.totalTCycles = 0;
    }

    requestInterrupt(bitMask) {
      this.iflag = (this.iflag | bitMask) & 0xFF;
    }

    setButtons(mask) {
      const prevLow = this._readJoypad() & 0x0F;
      this.buttons = mask & 0xFF;
      const nextLow = this._readJoypad() & 0x0F;
      // Trigger joypad interrupt on any high->low transition on selected lines
      if (((prevLow & ~nextLow) & 0x0F) !== 0) {
        this.requestInterrupt(0x10);
      }
    }

    _readJoypad() {
      let low = 0x0F;
      if ((this.joySelect & 0x10) === 0) {
        // D-pad selected
        if (this.buttons & BTN_RIGHT) low &= ~0x01;
        if (this.buttons & BTN_LEFT)  low &= ~0x02;
        if (this.buttons & BTN_UP)    low &= ~0x04;
        if (this.buttons & BTN_DOWN)  low &= ~0x08;
      }
      if ((this.joySelect & 0x20) === 0) {
        // Action buttons selected
        if (this.buttons & BTN_A)      low &= ~0x01;
        if (this.buttons & BTN_B)      low &= ~0x02;
        if (this.buttons & BTN_SELECT) low &= ~0x04;
        if (this.buttons & BTN_START)  low &= ~0x08;
      }
      return 0xC0 | (this.joySelect & 0x30) | low;
    }

    // Direct bus read bypassing PPU/DMA locking (for DMA source, debugger, tests)
    peek(addr) {
      addr &= 0xFFFF;
      if (addr < 0x8000) return this.cart ? this.cart.readROM(addr) : 0xFF;
      if (addr < 0xA000) return this.ppu.vram[addr - 0x8000];
      if (addr < 0xC000) return this.cart ? this.cart.readRAM(addr) : 0xFF;
      if (addr < 0xE000) return this.wram[addr - 0xC000];
      if (addr < 0xFE00) return this.wram[addr - 0xE000];
      if (addr < 0xFEA0) return this.ppu.oam[addr - 0xFE00];
      if (addr < 0xFF00) return 0x00;
      if (addr >= 0xFF80 && addr < 0xFFFF) return this.hram[addr - 0xFF80];
      if (addr === 0xFFFF) return this.ie;
      return this._readIO(addr);
    }

    read(addr) {
      addr &= 0xFFFF;
      // During active OAM DMA, only HRAM ($FF80-$FFFE) and IO ($FF00-$FFFF) are reliably accessible
      if (this.dmaActive && addr < 0xFF00) {
        return 0xFF;
      }
      if (addr < 0x8000) return this.cart ? this.cart.readROM(addr) : 0xFF;
      if (addr < 0xA000) return this.ppu.canReadVRAM() ? this.ppu.vram[addr - 0x8000] : 0xFF;
      if (addr < 0xC000) return this.cart ? this.cart.readRAM(addr) : 0xFF;
      if (addr < 0xE000) return this.wram[addr - 0xC000];
      if (addr < 0xFE00) return this.wram[addr - 0xE000];
      if (addr < 0xFEA0) return this.ppu.canReadOAM() ? this.ppu.oam[addr - 0xFE00] : 0xFF;
      if (addr < 0xFF00) return 0x00;
      if (addr >= 0xFF80 && addr < 0xFFFF) return this.hram[addr - 0xFF80];
      if (addr === 0xFFFF) return this.ie;
      return this._readIO(addr);
    }

    write(addr, val) {
      addr &= 0xFFFF;
      val &= 0xFF;
      if (this.dmaActive && addr < 0xFF00) {
        return;
      }
      if (addr < 0x8000) { if (this.cart) this.cart.writeROM(addr, val); return; }
      if (addr < 0xA000) { if (this.ppu.canWriteVRAM()) this.ppu.vram[addr - 0x8000] = val; return; }
      if (addr < 0xC000) { if (this.cart) this.cart.writeRAM(addr, val); return; }
      if (addr < 0xE000) { this.wram[addr - 0xC000] = val; return; }
      if (addr < 0xFE00) { this.wram[addr - 0xE000] = val; return; }
      if (addr < 0xFEA0) { if (this.ppu.canWriteOAM()) this.ppu.oam[addr - 0xFE00] = val; return; }
      if (addr < 0xFF00) return;
      if (addr >= 0xFF80 && addr < 0xFFFF) { this.hram[addr - 0xFF80] = val; return; }
      if (addr === 0xFFFF) { this.ie = val; return; }
      this._writeIO(addr, val);
    }

    _readIO(addr) {
      if (addr === 0xFF00) return this._readJoypad();
      if (addr === 0xFF01) return this.sb;
      if (addr === 0xFF02) return this.sc | 0x7E;
      if (addr >= 0xFF04 && addr <= 0xFF07) return this.timer.read(addr);
      if (addr === 0xFF0F) return this.iflag | 0xE0;
      if (addr >= 0xFF10 && addr <= 0xFF3F) return this.apu.read(addr);
      if (addr === 0xFF46) return (this.dmaSource >> 8) & 0xFF;
      if (addr >= 0xFF40 && addr <= 0xFF4B) return this.ppu.readReg(addr);
      return 0xFF;
    }

    _writeIO(addr, val) {
      if (addr === 0xFF00) { this.joySelect = val & 0x30; return; }
      if (addr === 0xFF01) { this.sb = val; return; }
      if (addr === 0xFF02) {
        this.sc = val & 0x81;
        if ((val & 0x81) === 0x81) {
          this.serialLog.push(this.sb);
          if (this.serialLog.length > 4096) this.serialLog.shift();
          this.serialTimer = 4096; // 8 bits at 8192 Hz
        }
        return;
      }
      if (addr >= 0xFF04 && addr <= 0xFF07) { this.timer.write(addr, val); return; }
      if (addr === 0xFF0F) { this.iflag = val & 0x1F; return; }
      if (addr >= 0xFF10 && addr <= 0xFF3F) { this.apu.write(addr, val); return; }
      if (addr === 0xFF46) {
        // Trigger OAM DMA ($XX00-$XX9F -> $FE00-$FE9F), 1 M-cycle startup delay
        this.dmaSource = (val <= 0xDF ? val : val) << 8;
        this.dmaStartDelay = 4;
        this.dmaIndex = 0;
        this.dmaActive = false; // becomes active after 1 M-cycle delay
        this.dmaPending = true;
        return;
      }
      if (addr >= 0xFF40 && addr <= 0xFF4B) { this.ppu.writeReg(addr, val); return; }
    }

    _tickDMA(tCycles) {
      // Called once per M-cycle (4 T-cycles)
      if (this.dmaPending) {
        this.dmaStartDelay -= tCycles;
        if (this.dmaStartDelay <= 0) {
          this.dmaPending = false;
          this.dmaActive = true;
          this.dmaIndex = 0;
        }
        return;
      }
      if (!this.dmaActive) return;
      const srcAddr = (this.dmaSource + this.dmaIndex) & 0xFFFF;
      let byte = 0xFF;
      if (srcAddr < 0x8000) byte = this.cart ? this.cart.readROM(srcAddr) : 0xFF;
      else if (srcAddr < 0xA000) byte = this.ppu.vram[srcAddr - 0x8000];
      else if (srcAddr < 0xC000) byte = this.cart ? this.cart.readRAM(srcAddr) : 0xFF;
      else if (srcAddr < 0xE000) byte = this.wram[srcAddr - 0xC000];
      else if (srcAddr < 0xFE00) byte = this.wram[srcAddr - 0xE000];
      this.ppu.oam[this.dmaIndex] = byte;
      this.dmaIndex++;
      if (this.dmaIndex >= 0xA0) {
        this.dmaActive = false;
      }
    }

    tick(tCycles) {
      this.totalTCycles += tCycles;
      this.timer.tick(tCycles);
      this._tickDMA(tCycles);
      this.ppu.tick(tCycles);
      this.apu.tick(tCycles);
      if (this.serialTimer > 0) {
        this.serialTimer -= tCycles;
        if (this.serialTimer <= 0) {
          this.serialTimer = 0;
          this.sb = 0xFF;
          this.sc &= ~0x80;
          this.requestInterrupt(0x08);
        }
      }
    }

    stepInstruction() {
      this.hitBreakpoint = false;
      const t = this.cpu.step();
      if (this.ppu.frameReady) {
        this.ppu.frameReady = false;
        this.frameCount++;
      }
      return t;
    }

    runFrame(checkBreakpoints = true) {
      this.hitBreakpoint = false;
      const targetTCycles = 70224;
      let spent = 0;
      const startFrame = this.frameCount;
      while (spent < targetTCycles) {
        if (checkBreakpoints && this.breakpoints.size > 0 && this.breakpoints.has(this.cpu.pc)) {
          this.hitBreakpoint = true;
          return false;
        }
        const t = this.cpu.step();
        spent += t;
        if (this.ppu.frameReady) {
          this.ppu.frameReady = false;
          this.frameCount++;
          if (this.frameCount > startFrame) return true;
        }
      }
      this.frameCount++;
      return true;
    }

    saveState() {
      return {
        v: 1,
        wram: new Uint8Array(this.wram),
        hram: new Uint8Array(this.hram),
        ie: this.ie,
        iflag: this.iflag,
        joySelect: this.joySelect,
        buttons: this.buttons,
        sb: this.sb,
        sc: this.sc,
        serialTimer: this.serialTimer,
        dmaActive: this.dmaActive ? 1 : 0,
        dmaPending: this.dmaPending ? 1 : 0,
        dmaStartDelay: this.dmaStartDelay,
        dmaSource: this.dmaSource,
        dmaIndex: this.dmaIndex,
        frameCount: this.frameCount,
        totalTCycles: this.totalTCycles,
        cpu: this.cpu.saveState(),
        ppu: this.ppu.saveState(),
        timer: this.timer.saveState(),
        apu: this.apu.saveState(),
        cart: this.cart ? this.cart.saveState() : null,
      };
    }

    loadState(s) {
      if (!s || s.v !== 1) return false;
      this.wram.set(s.wram);
      this.hram.set(s.hram);
      this.ie = s.ie;
      this.iflag = s.iflag;
      this.joySelect = s.joySelect;
      this.buttons = s.buttons;
      this.sb = s.sb;
      this.sc = s.sc;
      this.serialTimer = s.serialTimer;
      this.dmaActive = !!s.dmaActive;
      this.dmaPending = !!s.dmaPending;
      this.dmaStartDelay = s.dmaStartDelay;
      this.dmaSource = s.dmaSource;
      this.dmaIndex = s.dmaIndex;
      this.frameCount = s.frameCount;
      this.totalTCycles = s.totalTCycles;
      this.cpu.loadState(s.cpu);
      this.ppu.loadState(s.ppu);
      this.timer.loadState(s.timer);
      this.apu.loadState(s.apu);
      if (this.cart && s.cart) this.cart.loadState(s.cart);
      this.apu.clearBuffer();
      return true;
    }

    // Compact JSON-safe string for localStorage save states
    serializeStateToBase64() {
      const st = this.saveState();
      const replacer = (_, v) => {
        if (v instanceof Uint8Array) {
          let bin = '';
          for (let i = 0; i < v.length; i++) bin += String.fromCharCode(v[i]);
          return { __u8: typeof btoa === 'function' ? btoa(bin) : Buffer.from(v).toString('base64') };
        }
        return v;
      };
      return JSON.stringify(st, replacer);
    }

    deserializeStateFromBase64(str) {
      const reviver = (_, v) => {
        if (v && typeof v === 'object' && typeof v.__u8 === 'string') {
          if (typeof atob === 'function') {
            const bin = atob(v.__u8);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            return arr;
          }
          return new Uint8Array(Buffer.from(v.__u8, 'base64'));
        }
        return v;
      };
      return this.loadState(JSON.parse(str, reviver));
    }
  }

  GameBoy.BTN_RIGHT  = BTN_RIGHT;
  GameBoy.BTN_LEFT   = BTN_LEFT;
  GameBoy.BTN_UP     = BTN_UP;
  GameBoy.BTN_DOWN   = BTN_DOWN;
  GameBoy.BTN_A      = BTN_A;
  GameBoy.BTN_B      = BTN_B;
  GameBoy.BTN_SELECT = BTN_SELECT;
  GameBoy.BTN_START  = BTN_START;

  return GameBoy;
});
