(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.GB = root.GB || {};
    root.GB.disasm = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const R8 = ['B', 'C', 'D', 'E', 'H', 'L', '[HL]', 'A'];
  const ALU = ['ADD A,', 'ADC A,', 'SUB', 'SBC A,', 'AND', 'XOR', 'OR', 'CP'];
  const CB_OPS = ['RLC', 'RRC', 'RL', 'RR', 'SLA', 'SRA', 'SWAP', 'SRL'];
  const COND = ['NZ', 'Z', 'NC', 'C'];

  const h2 = (v) => '$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
  const h4 = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
  const hexByte = (v) => (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');

  function disasmAt(readByte, addr, symMap) {
    addr &= 0xFFFF;
    const op = readByte(addr);
    const b1 = readByte((addr + 1) & 0xFFFF);
    const b2 = readByte((addr + 2) & 0xFFFF);
    const w16 = b1 | (b2 << 8);
    const s8 = (b1 << 24) >> 24;
    const relTarget = (addr + 2 + s8) & 0xFFFF;

    const sym = (a) => (symMap && symMap[a] ? `${h4(a)} <${symMap[a]}>` : h4(a));

    let len = 1;
    let mn = '';

    if (op >= 0x40 && op <= 0x7F) {
      mn = op === 0x76 ? 'HALT' : `LD ${R8[(op >> 3) & 7]}, ${R8[op & 7]}`;
    } else if (op >= 0x80 && op <= 0xBF) {
      mn = `${ALU[(op >> 3) & 7]} ${R8[op & 7]}`;
    } else {
      switch (op) {
        case 0x00: mn = 'NOP'; break;
        case 0x01: mn = `LD BC, ${h4(w16)}`; len = 3; break;
        case 0x02: mn = 'LD [BC], A'; break;
        case 0x03: mn = 'INC BC'; break;
        case 0x04: mn = 'INC B'; break;
        case 0x05: mn = 'DEC B'; break;
        case 0x06: mn = `LD B, ${h2(b1)}`; len = 2; break;
        case 0x07: mn = 'RLCA'; break;
        case 0x08: mn = `LD [${h4(w16)}], SP`; len = 3; break;
        case 0x09: mn = 'ADD HL, BC'; break;
        case 0x0A: mn = 'LD A, [BC]'; break;
        case 0x0B: mn = 'DEC BC'; break;
        case 0x0C: mn = 'INC C'; break;
        case 0x0D: mn = 'DEC C'; break;
        case 0x0E: mn = `LD C, ${h2(b1)}`; len = 2; break;
        case 0x0F: mn = 'RRCA'; break;

        case 0x10: mn = `STOP ${h2(b1)}`; len = 2; break;
        case 0x11: mn = `LD DE, ${h4(w16)}`; len = 3; break;
        case 0x12: mn = 'LD [DE], A'; break;
        case 0x13: mn = 'INC DE'; break;
        case 0x14: mn = 'INC D'; break;
        case 0x15: mn = 'DEC D'; break;
        case 0x16: mn = `LD D, ${h2(b1)}`; len = 2; break;
        case 0x17: mn = 'RLA'; break;
        case 0x18: mn = `JR ${sym(relTarget)}`; len = 2; break;
        case 0x19: mn = 'ADD HL, DE'; break;
        case 0x1A: mn = 'LD A, [DE]'; break;
        case 0x1B: mn = 'DEC DE'; break;
        case 0x1C: mn = 'INC E'; break;
        case 0x1D: mn = 'DEC E'; break;
        case 0x1E: mn = `LD E, ${h2(b1)}`; len = 2; break;
        case 0x1F: mn = 'RRA'; break;

        case 0x20: case 0x28: case 0x30: case 0x38:
          mn = `JR ${COND[(op >> 3) & 3]}, ${sym(relTarget)}`; len = 2; break;
        case 0x21: mn = `LD HL, ${h4(w16)}`; len = 3; break;
        case 0x22: mn = 'LD [HL+], A'; break;
        case 0x23: mn = 'INC HL'; break;
        case 0x24: mn = 'INC H'; break;
        case 0x25: mn = 'DEC H'; break;
        case 0x26: mn = `LD H, ${h2(b1)}`; len = 2; break;
        case 0x27: mn = 'DAA'; break;
        case 0x29: mn = 'ADD HL, HL'; break;
        case 0x2A: mn = 'LD A, [HL+]'; break;
        case 0x2B: mn = 'DEC HL'; break;
        case 0x2C: mn = 'INC L'; break;
        case 0x2D: mn = 'DEC L'; break;
        case 0x2E: mn = `LD L, ${h2(b1)}`; len = 2; break;
        case 0x2F: mn = 'CPL'; break;

        case 0x31: mn = `LD SP, ${h4(w16)}`; len = 3; break;
        case 0x32: mn = 'LD [HL-], A'; break;
        case 0x33: mn = 'INC SP'; break;
        case 0x34: mn = 'INC [HL]'; break;
        case 0x35: mn = 'DEC [HL]'; break;
        case 0x36: mn = `LD [HL], ${h2(b1)}`; len = 2; break;
        case 0x37: mn = 'SCF'; break;
        case 0x39: mn = 'ADD HL, SP'; break;
        case 0x3A: mn = 'LD A, [HL-]'; break;
        case 0x3B: mn = 'DEC SP'; break;
        case 0x3C: mn = 'INC A'; break;
        case 0x3D: mn = 'DEC A'; break;
        case 0x3E: mn = `LD A, ${h2(b1)}`; len = 2; break;
        case 0x3F: mn = 'CCF'; break;

        case 0xC0: case 0xC8: case 0xD0: case 0xD8:
          mn = `RET ${COND[(op >> 3) & 3]}`; break;
        case 0xC1: mn = 'POP BC'; break;
        case 0xC2: case 0xCA: case 0xD2: case 0xDA:
          mn = `JP ${COND[(op >> 3) & 3]}, ${sym(w16)}`; len = 3; break;
        case 0xC3: mn = `JP ${sym(w16)}`; len = 3; break;
        case 0xC4: case 0xCC: case 0xD4: case 0xDC:
          mn = `CALL ${COND[(op >> 3) & 3]}, ${sym(w16)}`; len = 3; break;
        case 0xC5: mn = 'PUSH BC'; break;
        case 0xC6: case 0xCE: case 0xD6: case 0xDE:
        case 0xE6: case 0xEE: case 0xF6: case 0xFE:
          mn = `${ALU[(op >> 3) & 7]} ${h2(b1)}`; len = 2; break;
        case 0xC7: case 0xCF: case 0xD7: case 0xDF:
        case 0xE7: case 0xEF: case 0xF7: case 0xFF:
          mn = `RST ${h2(op & 0x38)}`; break;
        case 0xC9: mn = 'RET'; break;
        case 0xCB: {
          len = 2;
          const g = b1 >> 6;
          const m = (b1 >> 3) & 7;
          const r = R8[b1 & 7];
          if (g === 0) mn = `${CB_OPS[m]} ${r}`;
          else if (g === 1) mn = `BIT ${m}, ${r}`;
          else if (g === 2) mn = `RES ${m}, ${r}`;
          else mn = `SET ${m}, ${r}`;
          break;
        }
        case 0xCD: mn = `CALL ${sym(w16)}`; len = 3; break;
        case 0xD1: mn = 'POP DE'; break;
        case 0xD5: mn = 'PUSH DE'; break;
        case 0xD9: mn = 'RETI'; break;
        case 0xE0: mn = `LDH [${h4(0xFF00 | b1)}], A`; len = 2; break;
        case 0xE1: mn = 'POP HL'; break;
        case 0xE2: mn = 'LDH [C], A'; break;
        case 0xE5: mn = 'PUSH HL'; break;
        case 0xE8: mn = `ADD SP, ${s8}`; len = 2; break;
        case 0xE9: mn = 'JP HL'; break;
        case 0xEA: mn = `LD [${sym(w16)}], A`; len = 3; break;
        case 0xF0: mn = `LDH A, [${h4(0xFF00 | b1)}]`; len = 2; break;
        case 0xF1: mn = 'POP AF'; break;
        case 0xF2: mn = 'LDH A, [C]'; break;
        case 0xF3: mn = 'DI'; break;
        case 0xF5: mn = 'PUSH AF'; break;
        case 0xF8: mn = `LD HL, SP${s8 >= 0 ? '+' + s8 : s8}`; len = 2; break;
        case 0xF9: mn = 'LD SP, HL'; break;
        case 0xFA: mn = `LD A, [${sym(w16)}]`; len = 3; break;
        case 0xFB: mn = 'EI'; break;
        default: mn = `DB ${h2(op)} ; undef`; break;
      }
    }

    const bytes = [];
    for (let i = 0; i < len; i++) bytes.push(hexByte(readByte((addr + i) & 0xFFFF)));
    return { addr, length: len, bytes: bytes.join(' '), mnemonic: mn };
  }

  function disasmRange(readByte, startAddr, count, symMap) {
    const out = [];
    let addr = startAddr & 0xFFFF;
    for (let i = 0; i < count; i++) {
      const ins = disasmAt(readByte, addr, symMap);
      out.push(ins);
      addr = (addr + ins.length) & 0xFFFF;
    }
    return out;
  }

  return { disasmAt, disasmRange };
});
