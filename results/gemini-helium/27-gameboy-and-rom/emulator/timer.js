(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.Timer = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // TAC bits 1..0 select which bit of the 16-bit internal divider drives TIMA's falling edge.
  // 00: 4096 Hz (1024 T-cycles) -> bit 9
  // 01: 262144 Hz (16 T-cycles) -> bit 3
  // 10: 65536 Hz (64 T-cycles)  -> bit 5
  // 11: 16384 Hz (256 T-cycles) -> bit 7
  const TAC_BITS = [9, 3, 5, 7];

  class Timer {
    constructor(requestInterrupt) {
      this.requestInterrupt = requestInterrupt;
      this.onDivBit12Fall = null; // APU 512 Hz frame sequencer hook
      this.reset();
    }

    reset() {
      // Standard post-boot DMG divider state (DIV reads $AB)
      this.div = 0xABCC;
      this.tima = 0x00;
      this.tma = 0x00;
      this.tac = 0x00; // upper 5 bits read as 1 ($F8)
      this.prevTimerSignal = this._timerSignal();
      // Exact DMG 1 M-cycle (4 T-cycle) overflow delay state:
      // overflowDelay > 0: cycle A (TIMA is $00, write cancels reload & IRQ)
      // reloadWindow > 0:  cycle B (TIMA just reloaded from TMA, write to TIMA ignored, write to TMA copies to TIMA)
      this.overflowDelay = 0;
      this.reloadWindow = 0;
    }

    _timerSignal() {
      if ((this.tac & 0x04) === 0) return 0;
      const bit = TAC_BITS[this.tac & 0x03];
      return (this.div >> bit) & 1;
    }

    _incrementTima() {
      this.tima = (this.tima + 1) & 0xFF;
      if (this.tima === 0x00) {
        // Reload and interrupt occur 1 M-cycle (4 T-cycles) later
        this.overflowDelay = 4;
      }
    }

    _updateEdge() {
      const next = this._timerSignal();
      if (this.prevTimerSignal === 1 && next === 0) {
        this._incrementTima();
      }
      this.prevTimerSignal = next;
    }

    tick(tCycles) {
      // Step 1 T-cycle at a time when overflow/reload is pending, otherwise 4-T-cycle safe steps
      for (let i = 0; i < tCycles; i++) {
        if (this.overflowDelay > 0) {
          this.overflowDelay--;
          if (this.overflowDelay === 0) {
            this.tima = this.tma;
            this.reloadWindow = 4;
            this.requestInterrupt(0x04); // Timer interrupt (bit 2)
          }
        } else if (this.reloadWindow > 0) {
          this.reloadWindow--;
        }

        const oldBit12 = (this.div >> 12) & 1;
        this.div = (this.div + 1) & 0xFFFF;
        const newBit12 = (this.div >> 12) & 1;
        if (oldBit12 === 1 && newBit12 === 0 && this.onDivBit12Fall) {
          this.onDivBit12Fall();
        }
        this._updateEdge();
      }
    }

    resetDiv() {
      const oldBit12 = (this.div >> 12) & 1;
      this.div = 0;
      if (oldBit12 === 1 && this.onDivBit12Fall) {
        this.onDivBit12Fall();
      }
      this._updateEdge();
    }

    read(addr) {
      switch (addr) {
        case 0xFF04: return (this.div >> 8) & 0xFF;
        case 0xFF05: return this.tima;
        case 0xFF06: return this.tma;
        case 0xFF07: return this.tac | 0xF8;
        default: return 0xFF;
      }
    }

    write(addr, val) {
      val &= 0xFF;
      switch (addr) {
        case 0xFF04:
          this.resetDiv();
          break;
        case 0xFF05:
          // Cycle B: writes to TIMA are ignored while TMA is being latched
          if (this.reloadWindow > 0) return;
          this.tima = val;
          // Cycle A: writing TIMA cancels the pending TMA reload and Timer IRQ
          if (this.overflowDelay > 0) {
            this.overflowDelay = 0;
          }
          break;
        case 0xFF06:
          this.tma = val;
          // Cycle B: writing TMA also updates TIMA immediately
          if (this.reloadWindow > 0) {
            this.tima = val;
          }
          break;
        case 0xFF07:
          this.tac = val & 0x07;
          // Changing TAC can create a falling edge glitch!
          this._updateEdge();
          break;
      }
    }

    saveState() {
      return {
        div: this.div,
        tima: this.tima,
        tma: this.tma,
        tac: this.tac,
        prevTimerSignal: this.prevTimerSignal,
        overflowDelay: this.overflowDelay,
        reloadWindow: this.reloadWindow,
      };
    }

    loadState(s) {
      this.div = s.div;
      this.tima = s.tima;
      this.tma = s.tma;
      this.tac = s.tac;
      this.prevTimerSignal = s.prevTimerSignal;
      this.overflowDelay = s.overflowDelay;
      this.reloadWindow = s.reloadWindow;
    }
  }

  return Timer;
});
