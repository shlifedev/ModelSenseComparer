(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.CPU = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FLAG_Z = 0x80;
  const FLAG_N = 0x40;
  const FLAG_H = 0x20;
  const FLAG_C = 0x10;

  class CPU {
    constructor(bus) {
      this.bus = bus;
      this.reset();
    }

    reset() {
      // Standard post-boot DMG-01 CPU registers (boot ROM skipped)
      this.a = 0x01;
      this.f = 0xB0; // Z=1, N=0, H=1, C=1
      this.b = 0x00;
      this.c = 0x13;
      this.d = 0x00;
      this.e = 0xD8;
      this.h = 0x01;
      this.l = 0x4D;
      this.sp = 0xFFFE;
      this.pc = 0x0100;

      this.ime = false;
      this.imeScheduled = false;
      this.halted = false;
      this.haltBug = false;
      this.stopped = false;
      this.locked = false;
      this.haltBugEiPushHalt = false;
      this.tCycles = 0;
    }

    // M-cycle accurate bus access helpers
    _idleM() {
      this.bus.tick(4);
      this.tCycles += 4;
    }

    _readM(addr) {
      const v = this.bus.read(addr & 0xFFFF);
      this.bus.tick(4);
      this.tCycles += 4;
      return v;
    }

    _writeM(addr, val) {
      this.bus.write(addr & 0xFFFF, val & 0xFF);
      this.bus.tick(4);
      this.tCycles += 4;
    }

    _fetch8() {
      const addr = this.pc;
      const v = this._readM(addr);
      if (this.haltBug) {
        this.haltBug = false;
      } else {
        this.pc = (this.pc + 1) & 0xFFFF;
      }
      return v;
    }

    _fetch16() {
      const lo = this._fetch8();
      const hi = this._fetch8();
      return lo | (hi << 8);
    }

    _push16(val) {
      this._idleM();
      this.sp = (this.sp - 1) & 0xFFFF;
      this._writeM(this.sp, (val >> 8) & 0xFF);
      this.sp = (this.sp - 1) & 0xFFFF;
      this._writeM(this.sp, val & 0xFF);
    }

    _pop16() {
      const lo = this._readM(this.sp);
      this.sp = (this.sp + 1) & 0xFFFF;
      const hi = this._readM(this.sp);
      this.sp = (this.sp + 1) & 0xFFFF;
      return lo | (hi << 8);
    }

    _getReg8(idx) {
      switch (idx) {
        case 0: return this.b;
        case 1: return this.c;
        case 2: return this.d;
        case 3: return this.e;
        case 4: return this.h;
        case 5: return this.l;
        case 6: return this._readM((this.h << 8) | this.l);
        case 7: return this.a;
      }
    }

    _setReg8(idx, val) {
      val &= 0xFF;
      switch (idx) {
        case 0: this.b = val; break;
        case 1: this.c = val; break;
        case 2: this.d = val; break;
        case 3: this.e = val; break;
        case 4: this.h = val; break;
        case 5: this.l = val; break;
        case 6: this._writeM((this.h << 8) | this.l, val); break;
        case 7: this.a = val; break;
      }
    }

    _getHL() { return (this.h << 8) | this.l; }
    _setHL(v) { this.h = (v >> 8) & 0xFF; this.l = v & 0xFF; }
    _getBC() { return (this.b << 8) | this.c; }
    _setBC(v) { this.b = (v >> 8) & 0xFF; this.c = v & 0xFF; }
    _getDE() { return (this.d << 8) | this.e; }
    _setDE(v) { this.d = (v >> 8) & 0xFF; this.e = v & 0xFF; }

    _checkCond(idx) {
      switch (idx) {
        case 0: return (this.f & FLAG_Z) === 0; // NZ
        case 1: return (this.f & FLAG_Z) !== 0; // Z
        case 2: return (this.f & FLAG_C) === 0; // NC
        case 3: return (this.f & FLAG_C) !== 0; // C
      }
    }

    _alu(op, val) {
      val &= 0xFF;
      const a = this.a;
      const c = (this.f & FLAG_C) ? 1 : 0;
      let res, f;
      switch (op) {
        case 0: // ADD
          res = a + val;
          f = (((res & 0xFF) === 0) ? FLAG_Z : 0) |
              (((a & 0xF) + (val & 0xF) > 0xF) ? FLAG_H : 0) |
              ((res > 0xFF) ? FLAG_C : 0);
          this.a = res & 0xFF;
          this.f = f;
          break;
        case 1: // ADC
          res = a + val + c;
          f = (((res & 0xFF) === 0) ? FLAG_Z : 0) |
              (((a & 0xF) + (val & 0xF) + c > 0xF) ? FLAG_H : 0) |
              ((res > 0xFF) ? FLAG_C : 0);
          this.a = res & 0xFF;
          this.f = f;
          break;
        case 2: // SUB
          res = a - val;
          f = FLAG_N |
              (((res & 0xFF) === 0) ? FLAG_Z : 0) |
              (((a & 0xF) < (val & 0xF)) ? FLAG_H : 0) |
              ((res < 0) ? FLAG_C : 0);
          this.a = res & 0xFF;
          this.f = f;
          break;
        case 3: // SBC
          res = a - val - c;
          f = FLAG_N |
              (((res & 0xFF) === 0) ? FLAG_Z : 0) |
              (((a & 0xF) < (val & 0xF) + c) ? FLAG_H : 0) |
              ((res < 0) ? FLAG_C : 0);
          this.a = res & 0xFF;
          this.f = f;
          break;
        case 4: // AND
          this.a = a & val;
          this.f = FLAG_H | (this.a === 0 ? FLAG_Z : 0);
          break;
        case 5: // XOR
          this.a = a ^ val;
          this.f = this.a === 0 ? FLAG_Z : 0;
          break;
        case 6: // OR
          this.a = a | val;
          this.f = this.a === 0 ? FLAG_Z : 0;
          break;
        case 7: // CP
          res = a - val;
          this.f = FLAG_N |
              (((res & 0xFF) === 0) ? FLAG_Z : 0) |
              (((a & 0xF) < (val & 0xF)) ? FLAG_H : 0) |
              ((res < 0) ? FLAG_C : 0);
          break;
      }
    }

    _inc8(val) {
      const res = (val + 1) & 0xFF;
      this.f = (this.f & FLAG_C) |
               (res === 0 ? FLAG_Z : 0) |
               ((val & 0x0F) === 0x0F ? FLAG_H : 0);
      return res;
    }

    _dec8(val) {
      const res = (val - 1) & 0xFF;
      this.f = (this.f & FLAG_C) | FLAG_N |
               (res === 0 ? FLAG_Z : 0) |
               ((val & 0x0F) === 0x00 ? FLAG_H : 0);
      return res;
    }

    _addHL(val) {
      const hl = this._getHL();
      const res = hl + val;
      this.f = (this.f & FLAG_Z) |
               (((hl & 0x0FFF) + (val & 0x0FFF) > 0x0FFF) ? FLAG_H : 0) |
               ((res > 0xFFFF) ? FLAG_C : 0);
      this._setHL(res & 0xFFFF);
      this._idleM();
    }

    _addSpSigned(u8) {
      const e8 = (u8 << 24) >> 24;
      const sp = this.sp;
      const h = ((sp & 0x0F) + (u8 & 0x0F)) > 0x0F;
      const c = ((sp & 0xFF) + u8) > 0xFF;
      this.f = (h ? FLAG_H : 0) | (c ? FLAG_C : 0);
      return (sp + e8) & 0xFFFF;
    }

    _daa() {
      let a = this.a;
      let f = this.f;
      let carry = (f & FLAG_C) !== 0;
      if ((f & FLAG_N) === 0) {
        if (carry || a > 0x99) {
          a += 0x60;
          carry = true;
        }
        if ((f & FLAG_H) !== 0 || (a & 0x0F) > 0x09) {
          a += 0x06;
        }
      } else {
        if (carry) a -= 0x60;
        if ((f & FLAG_H) !== 0) a -= 0x06;
      }
      a &= 0xFF;
      this.a = a;
      this.f = (f & FLAG_N) | (a === 0 ? FLAG_Z : 0) | (carry ? FLAG_C : 0);
    }

    _pickInterruptBit(pending) {
      for (let bit = 0; bit < 5; bit++) {
        if (pending & (1 << bit)) return bit;
      }
      return -1;
    }

    // Authentic 5 M-cycle DMG interrupt dispatch (including IE push quirk at $FFFF)
    _serviceInterrupt() {
      this.ime = false;
      this.imeScheduled = false;
      this.halted = false;

      let retAddr = this.pc;
      if (this.haltBugEiPushHalt) {
        retAddr = (retAddr - 1) & 0xFFFF;
        this.haltBugEiPushHalt = false;
      }

      // M1 & M2: internal idle
      this._idleM();
      this._idleM();

      // M3: push PCH (may overwrite IE at $FFFF!)
      this.sp = (this.sp - 1) & 0xFFFF;
      this._writeM(this.sp, (retAddr >> 8) & 0xFF);

      // Re-evaluate pending interrupts AFTER upper byte push (handles IE=$FFFF edge case)
      const pending = this.bus.ie & this.bus.iflag & 0x1F;
      const bit = this._pickInterruptBit(pending);

      // M4: push PCL
      this.sp = (this.sp - 1) & 0xFFFF;
      this._writeM(this.sp, retAddr & 0xFF);

      // M5: clear IF bit and jump to vector (or $0000 if cancelled by $FFFF write)
      this._idleM();
      if (bit === -1) {
        this.pc = 0x0000;
      } else {
        this.bus.iflag &= ~(1 << bit);
        this.pc = 0x0040 + bit * 8;
      }
    }

    step() {
      this.tCycles = 0;
      if (this.locked) {
        this._idleM();
        return this.tCycles;
      }

      const pending = this.bus.ie & this.bus.iflag & 0x1F;

      if (this.stopped) {
        if (pending & 0x10) {
          this.stopped = false;
        } else {
          this._idleM();
          return this.tCycles;
        }
      }

      if (this.halted) {
        if (pending !== 0) {
          this.halted = false;
          if (this.ime) {
            this._serviceInterrupt();
            return this.tCycles;
          }
        } else {
          this._idleM();
          return this.tCycles;
        }
      } else if (this.ime && pending !== 0) {
        this._serviceInterrupt();
        return this.tCycles;
      }

      // Latch EI delay before executing opcode
      const enableImeAfter = this.imeScheduled;
      this.imeScheduled = false;

      const op = this._fetch8();
      let cancelIme = false;

      // Fast grouped decode for 0x40-0x7F (LD r, r' and HALT) and 0x80-0xBF (ALU)
      if (op >= 0x40 && op <= 0x7F) {
        if (op === 0x76) {
          // HALT
          if (this.ime) {
            this.halted = true;
          } else {
            const pNow = this.bus.ie & this.bus.iflag & 0x1F;
            if (pNow === 0) {
              this.halted = true;
            } else if (enableImeAfter) {
              // EI followed by HALT with pending IRQ: dispatch IRQ and push HALT address
              this.haltBugEiPushHalt = true;
            } else {
              // Classic DMG HALT bug: next opcode fetch fails to increment PC
              this.haltBug = true;
            }
          }
        } else {
          const dst = (op >> 3) & 7;
          const src = op & 7;
          this._setReg8(dst, this._getReg8(src));
        }
      } else if (op >= 0x80 && op <= 0xBF) {
        this._alu((op >> 3) & 7, this._getReg8(op & 7));
      } else {
        switch (op) {
          case 0x00: break; // NOP
          case 0x01: this._setBC(this._fetch16()); break;
          case 0x02: this._writeM(this._getBC(), this.a); break;
          case 0x03: this._setBC((this._getBC() + 1) & 0xFFFF); this._idleM(); break;
          case 0x04: this.b = this._inc8(this.b); break;
          case 0x05: this.b = this._dec8(this.b); break;
          case 0x06: this.b = this._fetch8(); break;
          case 0x07: { // RLCA
            const c = (this.a >> 7) & 1;
            this.a = ((this.a << 1) | c) & 0xFF;
            this.f = c ? FLAG_C : 0;
            break;
          }
          case 0x08: { // LD [a16], SP
            const addr = this._fetch16();
            this._writeM(addr, this.sp & 0xFF);
            this._writeM((addr + 1) & 0xFFFF, (this.sp >> 8) & 0xFF);
            break;
          }
          case 0x09: this._addHL(this._getBC()); break;
          case 0x0A: this.a = this._readM(this._getBC()); break;
          case 0x0B: this._setBC((this._getBC() - 1) & 0xFFFF); this._idleM(); break;
          case 0x0C: this.c = this._inc8(this.c); break;
          case 0x0D: this.c = this._dec8(this.c); break;
          case 0x0E: this.c = this._fetch8(); break;
          case 0x0F: { // RRCA
            const c = this.a & 1;
            this.a = (this.a >> 1) | (c << 7);
            this.f = c ? FLAG_C : 0;
            break;
          }

          case 0x10: // STOP
            this._fetch8();
            this.bus.timer.resetDiv();
            break;
          case 0x11: this._setDE(this._fetch16()); break;
          case 0x12: this._writeM(this._getDE(), this.a); break;
          case 0x13: this._setDE((this._getDE() + 1) & 0xFFFF); this._idleM(); break;
          case 0x14: this.d = this._inc8(this.d); break;
          case 0x15: this.d = this._dec8(this.d); break;
          case 0x16: this.d = this._fetch8(); break;
          case 0x17: { // RLA
            const oldC = (this.f & FLAG_C) ? 1 : 0;
            const newC = (this.a >> 7) & 1;
            this.a = ((this.a << 1) | oldC) & 0xFF;
            this.f = newC ? FLAG_C : 0;
            break;
          }
          case 0x18: { // JR e8
            const e = (this._fetch8() << 24) >> 24;
            this.pc = (this.pc + e) & 0xFFFF;
            this._idleM();
            break;
          }
          case 0x19: this._addHL(this._getDE()); break;
          case 0x1A: this.a = this._readM(this._getDE()); break;
          case 0x1B: this._setDE((this._getDE() - 1) & 0xFFFF); this._idleM(); break;
          case 0x1C: this.e = this._inc8(this.e); break;
          case 0x1D: this.e = this._dec8(this.e); break;
          case 0x1E: this.e = this._fetch8(); break;
          case 0x1F: { // RRA
            const oldC = (this.f & FLAG_C) ? 1 : 0;
            const newC = this.a & 1;
            this.a = (this.a >> 1) | (oldC << 7);
            this.f = newC ? FLAG_C : 0;
            break;
          }

          case 0x20: case 0x28: case 0x30: case 0x38: { // JR cc, e8
            const e = (this._fetch8() << 24) >> 24;
            if (this._checkCond((op >> 3) & 3)) {
              this.pc = (this.pc + e) & 0xFFFF;
              this._idleM();
            }
            break;
          }
          case 0x21: this._setHL(this._fetch16()); break;
          case 0x22: { const hl = this._getHL(); this._writeM(hl, this.a); this._setHL((hl + 1) & 0xFFFF); break; }
          case 0x23: this._setHL((this._getHL() + 1) & 0xFFFF); this._idleM(); break;
          case 0x24: this.h = this._inc8(this.h); break;
          case 0x25: this.h = this._dec8(this.h); break;
          case 0x26: this.h = this._fetch8(); break;
          case 0x27: this._daa(); break;
          case 0x29: this._addHL(this._getHL()); break;
          case 0x2A: { const hl = this._getHL(); this.a = this._readM(hl); this._setHL((hl + 1) & 0xFFFF); break; }
          case 0x2B: this._setHL((this._getHL() - 1) & 0xFFFF); this._idleM(); break;
          case 0x2C: this.l = this._inc8(this.l); break;
          case 0x2D: this.l = this._dec8(this.l); break;
          case 0x2E: this.l = this._fetch8(); break;
          case 0x2F: this.a ^= 0xFF; this.f = (this.f & (FLAG_Z | FLAG_C)) | FLAG_N | FLAG_H; break;

          case 0x31: this.sp = this._fetch16(); break;
          case 0x32: { const hl = this._getHL(); this._writeM(hl, this.a); this._setHL((hl - 1) & 0xFFFF); break; }
          case 0x33: this.sp = (this.sp + 1) & 0xFFFF; this._idleM(); break;
          case 0x34: { const hl = this._getHL(); this._writeM(hl, this._inc8(this._readM(hl))); break; }
          case 0x35: { const hl = this._getHL(); this._writeM(hl, this._dec8(this._readM(hl))); break; }
          case 0x36: this._writeM(this._getHL(), this._fetch8()); break;
          case 0x37: this.f = (this.f & FLAG_Z) | FLAG_C; break; // SCF
          case 0x39: this._addHL(this.sp); break;
          case 0x3A: { const hl = this._getHL(); this.a = this._readM(hl); this._setHL((hl - 1) & 0xFFFF); break; }
          case 0x3B: this.sp = (this.sp - 1) & 0xFFFF; this._idleM(); break;
          case 0x3C: this.a = this._inc8(this.a); break;
          case 0x3D: this.a = this._dec8(this.a); break;
          case 0x3E: this.a = this._fetch8(); break;
          case 0x3F: this.f = (this.f & FLAG_Z) | ((this.f & FLAG_C) ? 0 : FLAG_C); break; // CCF

          case 0xC0: case 0xC8: case 0xD0: case 0xD8: // RET cc
            this._idleM();
            if (this._checkCond((op >> 3) & 3)) {
              this.pc = this._pop16();
              this._idleM();
            }
            break;
          case 0xC1: this._setBC(this._pop16()); break;
          case 0xC2: case 0xCA: case 0xD2: case 0xDA: { // JP cc, a16
            const addr = this._fetch16();
            if (this._checkCond((op >> 3) & 3)) {
              this.pc = addr;
              this._idleM();
            }
            break;
          }
          case 0xC3: this.pc = this._fetch16(); this._idleM(); break;
          case 0xC4: case 0xCC: case 0xD4: case 0xDC: { // CALL cc, a16
            const addr = this._fetch16();
            if (this._checkCond((op >> 3) & 3)) {
              this._push16(this.pc);
              this.pc = addr;
            }
            break;
          }
          case 0xC5: this._push16(this._getBC()); break;
          case 0xC6: case 0xCE: case 0xD6: case 0xDE:
          case 0xE6: case 0xEE: case 0xF6: case 0xFE:
            this._alu((op >> 3) & 7, this._fetch8());
            break;
          case 0xC7: case 0xCF: case 0xD7: case 0xDF:
          case 0xE7: case 0xEF: case 0xF7: case 0xFF: // RST
            this._push16(this.pc);
            this.pc = op & 0x38;
            break;
          case 0xC9: this.pc = this._pop16(); this._idleM(); break; // RET
          case 0xCB: this._execCB(); break;
          case 0xCD: { const addr = this._fetch16(); this._push16(this.pc); this.pc = addr; break; }
          case 0xD1: this._setDE(this._pop16()); break;
          case 0xD5: this._push16(this._getDE()); break;
          case 0xD9: this.pc = this._pop16(); this._idleM(); this.ime = true; this.imeScheduled = false; break; // RETI
          case 0xE0: this._writeM(0xFF00 | this._fetch8(), this.a); break;
          case 0xE1: this._setHL(this._pop16()); break;
          case 0xE2: this._writeM(0xFF00 | this.c, this.a); break;
          case 0xE5: this._push16(this._getHL()); break;
          case 0xE8: { // ADD SP, e8
            const u8 = this._fetch8();
            this._idleM();
            this._idleM();
            this.sp = this._addSpSigned(u8);
            break;
          }
          case 0xE9: this.pc = this._getHL(); break; // JP HL
          case 0xEA: this._writeM(this._fetch16(), this.a); break;
          case 0xF0: this.a = this._readM(0xFF00 | this._fetch8()); break;
          case 0xF1: { // POP AF (lower 4 bits of F always 0!)
            const v = this._pop16();
            this.a = (v >> 8) & 0xFF;
            this.f = v & 0xF0;
            break;
          }
          case 0xF2: this.a = this._readM(0xFF00 | this.c); break;
          case 0xF3: // DI
            this.ime = false;
            this.imeScheduled = false;
            cancelIme = true;
            break;
          case 0xF5: this._push16((this.a << 8) | (this.f & 0xF0)); break;
          case 0xF8: { // LD HL, SP+e8
            const u8 = this._fetch8();
            this._idleM();
            this._setHL(this._addSpSigned(u8));
            break;
          }
          case 0xF9: this.sp = this._getHL(); this._idleM(); break;
          case 0xFA: this.a = this._readM(this._fetch16()); break;
          case 0xFB: // EI (delayed by 1 instruction)
            this.imeScheduled = true;
            break;
          default:
            // Undefined DMG opcodes ($D3, $DB, $DD, $E3, $E4, $EB, $EC, $ED, $F4, $FC, $FD) lock the CPU
            this.locked = true;
            break;
        }
      }

      if (enableImeAfter && !cancelIme) {
        this.ime = true;
      }

      return this.tCycles;
    }

    _execCB() {
      const op = this._fetch8();
      const group = op >> 6;
      const mid = (op >> 3) & 7;
      const reg = op & 7;

      if (group === 0) {
        let v = this._getReg8(reg);
        let c = 0;
        switch (mid) {
          case 0: // RLC
            c = (v >> 7) & 1;
            v = ((v << 1) | c) & 0xFF;
            break;
          case 1: // RRC
            c = v & 1;
            v = (v >> 1) | (c << 7);
            break;
          case 2: // RL
            c = (v >> 7) & 1;
            v = ((v << 1) | ((this.f & FLAG_C) ? 1 : 0)) & 0xFF;
            break;
          case 3: // RR
            c = v & 1;
            v = (v >> 1) | (((this.f & FLAG_C) ? 1 : 0) << 7);
            break;
          case 4: // SLA
            c = (v >> 7) & 1;
            v = (v << 1) & 0xFF;
            break;
          case 5: // SRA
            c = v & 1;
            v = (v >> 1) | (v & 0x80);
            break;
          case 6: // SWAP
            c = 0;
            v = ((v & 0x0F) << 4) | ((v >> 4) & 0x0F);
            break;
          case 7: // SRL
            c = v & 1;
            v = v >> 1;
            break;
        }
        this.f = (v === 0 ? FLAG_Z : 0) | (c ? FLAG_C : 0);
        this._setReg8(reg, v);
      } else if (group === 1) {
        // BIT b, r (note: does NOT write back!)
        const v = this._getReg8(reg);
        this.f = (this.f & FLAG_C) | FLAG_H | (((v & (1 << mid)) === 0) ? FLAG_Z : 0);
      } else if (group === 2) {
        // RES b, r
        const v = this._getReg8(reg) & ~(1 << mid);
        this._setReg8(reg, v);
      } else {
        // SET b, r
        const v = this._getReg8(reg) | (1 << mid);
        this._setReg8(reg, v);
      }
    }

    saveState() {
      return {
        a: this.a, f: this.f, b: this.b, c: this.c,
        d: this.d, e: this.e, h: this.h, l: this.l,
        sp: this.sp, pc: this.pc,
        ime: this.ime ? 1 : 0, imeScheduled: this.imeScheduled ? 1 : 0,
        halted: this.halted ? 1 : 0, haltBug: this.haltBug ? 1 : 0,
        stopped: this.stopped ? 1 : 0, locked: this.locked ? 1 : 0,
        haltBugEiPushHalt: this.haltBugEiPushHalt ? 1 : 0,
      };
    }

    loadState(s) {
      this.a = s.a; this.f = s.f; this.b = s.b; this.c = s.c;
      this.d = s.d; this.e = s.e; this.h = s.h; this.l = s.l;
      this.sp = s.sp; this.pc = s.pc;
      this.ime = !!s.ime; this.imeScheduled = !!s.imeScheduled;
      this.halted = !!s.halted; this.haltBug = !!s.haltBug;
      this.stopped = !!s.stopped; this.locked = !!s.locked;
      this.haltBugEiPushHalt = !!s.haltBugEiPushHalt;
    }
  }

  return CPU;
});
