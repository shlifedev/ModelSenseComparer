'use strict';

// SM83 (Game Boy LR35902) instruction encoder and operand helpers.

const REG8 = { B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, '[HL]': 6, A: 7 };
const REG16_SP = { BC: 0, DE: 1, HL: 2, SP: 3 };
const REG16_AF = { BC: 0, DE: 1, HL: 2, AF: 3 };
const COND = { NZ: 0, Z: 1, NC: 2, C: 3 };

function normReg(tok) {
  return tok.trim().toUpperCase().replace(/\s+/g, '');
}

function isMemExpr(str) {
  const s = str.trim();
  if (s.length < 2) return false;
  const open = s[0];
  const close = s[s.length - 1];
  if (!((open === '[' && close === ']') || (open === '(' && close === ')'))) return false;
  // Make sure the opening bracket matches the closing bracket at the end (not "[a]+[b]")
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === open) depth++;
    else if (s[i] === close) {
      depth--;
      if (depth === 0 && i < s.length - 1) return false;
    }
  }
  return depth === 0;
}

function stripMem(str) {
  return str.trim().slice(1, -1).trim();
}

function splitTopLevelCommas(str) {
  const out = [];
  let cur = '';
  let depth = 0;
  let inStr = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inStr) {
      cur += ch;
      if (ch === '\\' && inStr === '"' && i + 1 < str.length) {
        cur += str[++i];
      } else if (ch === inStr) {
        inStr = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      cur += ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0 || out.length > 0) out.push(cur.trim());
  return out;
}

function parseReg8OrMemHL(op) {
  const u = normReg(op);
  if (u === '(HL)' || u === '[HL]') return 6;
  if (Object.prototype.hasOwnProperty.call(REG8, u)) return REG8[u];
  return -1;
}

function parseMemSpecial(op) {
  const u = normReg(op);
  if (u === '[HL+]' || u === '[HLI]' || u === '(HL+)' || u === '(HLI)') return 'HLI';
  if (u === '[HL-]' || u === '[HLD]' || u === '(HL-)' || u === '(HLD)') return 'HLD';
  if (u === '[BC]' || u === '(BC)') return 'BC';
  if (u === '[DE]' || u === '(DE)') return 'DE';
  if (u === '[HL]' || u === '(HL)') return 'HL';
  if (u === '[C]' || u === '(C)' || u === '[$FF00+C]' || u === '($FF00+C)') return 'C';
  return null;
}

function parseSpOffsetExpr(op) {
  const s = op.trim();
  const m = s.match(/^SP\s*([+-]\s*.+)$/i);
  if (m) return m[1];
  if (/^SP$/i.test(s)) return '0';
  return null;
}

function checkByte(val, ctx, label) {
  if (val < -128 || val > 255) {
    ctx.error(`${label} out of 8-bit range: ${val} ($${(val >>> 0).toString(16)})`);
  }
  return val & 0xFF;
}

function checkSigned8(val, ctx, label) {
  if (val < -128 || val > 127) {
    ctx.error(`${label} out of signed 8-bit range: ${val}`);
  }
  return val & 0xFF;
}

function checkWord(val, ctx, label) {
  if (val < -32768 || val > 65535) {
    ctx.error(`${label} out of 16-bit range: ${val}`);
  }
  return val & 0xFFFF;
}

function checkHighAddr(val, ctx) {
  if (val >= 0xFF00 && val <= 0xFFFF) return val - 0xFF00;
  if (val >= 0 && val <= 0xFF) return val;
  ctx.error(`LDH address out of $FF00-$FFFF (or $00-$FF) range: $${(val >>> 0).toString(16)}`);
  return 0;
}

// Compute instruction length in pass 1 (exact!) or emit bytes in pass 2.
// ctx: { pass: 1|2, pc, evalExpr(str), error(msg) }
function encodeInstruction(mnemonicRaw, argsRaw, ctx) {
  const mn = mnemonicRaw.toUpperCase();
  const ops = argsRaw.trim() ? splitTopLevelCommas(argsRaw) : [];
  const emit = ctx.pass === 2;
  const ev = (s) => (emit ? ctx.evalExpr(s) : 0);

  // Zero-operand instructions
  const zeroOps = {
    NOP: [0x00],
    RLCA: [0x07],
    RRCA: [0x0F],
    RLA: [0x17],
    RRA: [0x1F],
    DAA: [0x27],
    CPL: [0x2F],
    SCF: [0x37],
    CCF: [0x3F],
    HALT: [0x76],
    RETI: [0xD9],
    DI: [0xF3],
    EI: [0xFB],
  };

  if (Object.prototype.hasOwnProperty.call(zeroOps, mn)) {
    if (ops.length !== 0) ctx.error(`${mn} takes no operands`);
    return zeroOps[mn];
  }

  if (mn === 'STOP') {
    if (ops.length > 1) ctx.error('STOP takes 0 or 1 immediate byte');
    const imm = ops.length === 1 && emit ? checkByte(ev(ops[0]), ctx, 'STOP operand') : 0x00;
    return [0x10, imm];
  }

  if (mn === 'RET') {
    if (ops.length === 0) return [0xC9];
    if (ops.length === 1) {
      const c = COND[normReg(ops[0])];
      if (c === undefined) ctx.error(`Invalid RET condition: ${ops[0]}`);
      return [0xC0 | (c << 3)];
    }
    ctx.error('RET takes 0 or 1 operand');
  }

  if (mn === 'PUSH' || mn === 'POP') {
    if (ops.length !== 1) ctx.error(`${mn} takes 1 register pair`);
    const r = REG16_AF[normReg(ops[0])];
    if (r === undefined) ctx.error(`Invalid ${mn} operand: ${ops[0]}`);
    return [(mn === 'PUSH' ? 0xC5 : 0xC1) | (r << 4)];
  }

  if (mn === 'RST') {
    if (ops.length !== 1) ctx.error('RST takes 1 vector operand');
    if (!emit) return [0xC7];
    const v = ev(ops[0]);
    if (v < 0 || v > 0x38 || (v & 0x07) !== 0) {
      ctx.error(`Invalid RST vector: $${(v >>> 0).toString(16)} (must be $00,$08,...,$38)`);
    }
    return [0xC7 | v];
  }

  if (mn === 'LDI' || mn === 'LDD') {
    if (ops.length !== 2) ctx.error(`${mn} takes 2 operands`);
    const a = normReg(ops[0]);
    const b = normReg(ops[1]);
    const inc = mn === 'LDI';
    if (a === 'A' && (b === '[HL]' || b === '(HL)')) return [inc ? 0x2A : 0x3A];
    if ((a === '[HL]' || a === '(HL)') && b === 'A') return [inc ? 0x22 : 0x32];
    ctx.error(`Invalid ${mn} operands: ${argsRaw}`);
  }

  if (mn === 'LDH') {
    if (ops.length !== 2) ctx.error('LDH takes 2 operands');
    const a = normReg(ops[0]);
    const b = normReg(ops[1]);
    if (a === 'A' && (b === '[C]' || b === '(C)')) return [0xF2];
    if ((a === '[C]' || a === '(C)') && b === 'A') return [0xE2];
    if (a === 'A' && isMemExpr(ops[1])) {
      const off = emit ? checkHighAddr(ev(stripMem(ops[1])), ctx) : 0;
      return [0xF0, off];
    }
    if (isMemExpr(ops[0]) && b === 'A') {
      const off = emit ? checkHighAddr(ev(stripMem(ops[0])), ctx) : 0;
      return [0xE0, off];
    }
    ctx.error(`Invalid LDH operands: ${argsRaw}`);
  }

  if (mn === 'LD') {
    if (ops.length !== 2) ctx.error('LD takes 2 operands');
    const dst = ops[0].trim();
    const src = ops[1].trim();
    const uDst = normReg(dst);
    const uSrc = normReg(src);

    // LD r8, r8 / [HL]
    const d8 = parseReg8OrMemHL(dst);
    const s8 = parseReg8OrMemHL(src);
    if (d8 !== -1 && s8 !== -1) {
      if (d8 === 6 && s8 === 6) ctx.error('LD [HL], [HL] is invalid (encodes HALT)');
      return [0x40 | (d8 << 3) | s8];
    }

    // LD A, [BC/DE/HL+/HL-/C/a16]
    if (uDst === 'A') {
      const ms = parseMemSpecial(src);
      if (ms === 'BC') return [0x0A];
      if (ms === 'DE') return [0x1A];
      if (ms === 'HLI') return [0x2A];
      if (ms === 'HLD') return [0x3A];
      if (ms === 'C') return [0xF2];
      if (isMemExpr(src)) {
        const w = emit ? checkWord(ev(stripMem(src)), ctx, 'Address') : 0;
        return [0xFA, w & 0xFF, (w >> 8) & 0xFF];
      }
    }

    // LD [BC/DE/HL+/HL-/C/a16], A
    if (uSrc === 'A') {
      const md = parseMemSpecial(dst);
      if (md === 'BC') return [0x02];
      if (md === 'DE') return [0x12];
      if (md === 'HLI') return [0x22];
      if (md === 'HLD') return [0x32];
      if (md === 'C') return [0xE2];
      if (isMemExpr(dst)) {
        const w = emit ? checkWord(ev(stripMem(dst)), ctx, 'Address') : 0;
        return [0xEA, w & 0xFF, (w >> 8) & 0xFF];
      }
    }

    // LD [a16], SP
    if (uSrc === 'SP' && isMemExpr(dst)) {
      const w = emit ? checkWord(ev(stripMem(dst)), ctx, 'Address') : 0;
      return [0x08, w & 0xFF, (w >> 8) & 0xFF];
    }

    // LD SP, HL
    if (uDst === 'SP' && uSrc === 'HL') return [0xF9];

    // LD HL, SP+e8
    if (uDst === 'HL') {
      const spOff = parseSpOffsetExpr(src);
      if (spOff !== null) {
        const e = emit ? checkSigned8(ev(spOff), ctx, 'SP offset') : 0;
        return [0xF8, e];
      }
    }

    // LD r16, d16
    const d16 = REG16_SP[uDst];
    if (d16 !== undefined) {
      const w = emit ? checkWord(ev(src), ctx, 'Immediate16') : 0;
      return [0x01 | (d16 << 4), w & 0xFF, (w >> 8) & 0xFF];
    }

    // LD r8, d8
    if (d8 !== -1) {
      const b = emit ? checkByte(ev(src), ctx, 'Immediate8') : 0;
      return [0x06 | (d8 << 3), b];
    }

    ctx.error(`Invalid LD operands: ${argsRaw}`);
  }

  // INC / DEC
  if (mn === 'INC' || mn === 'DEC') {
    if (ops.length !== 1) ctx.error(`${mn} takes 1 operand`);
    const u = normReg(ops[0]);
    const r16 = REG16_SP[u];
    if (r16 !== undefined) {
      return [(mn === 'INC' ? 0x03 : 0x0B) | (r16 << 4)];
    }
    const r8 = parseReg8OrMemHL(ops[0]);
    if (r8 !== -1) {
      return [(mn === 'INC' ? 0x04 : 0x05) | (r8 << 3)];
    }
    ctx.error(`Invalid ${mn} operand: ${ops[0]}`);
  }

  // ALU ops: ADD, ADC, SUB, SBC, AND, XOR, OR, CP
  const aluMap = { ADD: 0, ADC: 1, SUB: 2, SBC: 3, AND: 4, XOR: 5, OR: 6, CP: 7 };
  if (Object.prototype.hasOwnProperty.call(aluMap, mn)) {
    const aluIdx = aluMap[mn];
    let rhs = null;
    if (ops.length === 1) {
      rhs = ops[0];
    } else if (ops.length === 2) {
      const u0 = normReg(ops[0]);
      if (mn === 'ADD' && u0 === 'HL') {
        const r16 = REG16_SP[normReg(ops[1])];
        if (r16 === undefined) ctx.error(`Invalid ADD HL operand: ${ops[1]}`);
        return [0x09 | (r16 << 4)];
      }
      if (mn === 'ADD' && u0 === 'SP') {
        const e = emit ? checkSigned8(ev(ops[1]), ctx, 'ADD SP offset') : 0;
        return [0xE8, e];
      }
      if (u0 !== 'A') ctx.error(`Invalid first operand for ${mn}: ${ops[0]}`);
      rhs = ops[1];
    } else {
      ctx.error(`${mn} takes 1 or 2 operands`);
    }
    const r8 = parseReg8OrMemHL(rhs);
    if (r8 !== -1) return [0x80 | (aluIdx << 3) | r8];
    const b = emit ? checkByte(ev(rhs), ctx, `${mn} immediate`) : 0;
    return [0xC6 | (aluIdx << 3), b];
  }

  // JP
  if (mn === 'JP') {
    if (ops.length === 1) {
      const u = normReg(ops[0]);
      if (u === 'HL' || u === '[HL]' || u === '(HL)') return [0xE9];
      const w = emit ? checkWord(ev(ops[0]), ctx, 'JP target') : 0;
      return [0xC3, w & 0xFF, (w >> 8) & 0xFF];
    }
    if (ops.length === 2) {
      const c = COND[normReg(ops[0])];
      if (c === undefined) ctx.error(`Invalid JP condition: ${ops[0]}`);
      const w = emit ? checkWord(ev(ops[1]), ctx, 'JP target') : 0;
      return [0xC2 | (c << 3), w & 0xFF, (w >> 8) & 0xFF];
    }
    ctx.error('JP takes 1 or 2 operands');
  }

  // JR
  if (mn === 'JR') {
    let opcode = 0x18;
    let targetExpr = null;
    if (ops.length === 1) {
      targetExpr = ops[0];
    } else if (ops.length === 2) {
      const c = COND[normReg(ops[0])];
      if (c === undefined) ctx.error(`Invalid JR condition: ${ops[0]}`);
      opcode = 0x20 | (c << 3);
      targetExpr = ops[1];
    } else {
      ctx.error('JR takes 1 or 2 operands');
    }
    if (!emit) return [opcode, 0];
    const target = ev(targetExpr);
    const rel = target - (ctx.pc + 2);
    if (rel < -128 || rel > 127) {
      ctx.error(`JR target out of range (${rel}; target=$${(target >>> 0).toString(16)}, pc=$${ctx.pc.toString(16)})`);
    }
    return [opcode, rel & 0xFF];
  }

  // CALL
  if (mn === 'CALL') {
    if (ops.length === 1) {
      const w = emit ? checkWord(ev(ops[0]), ctx, 'CALL target') : 0;
      return [0xCD, w & 0xFF, (w >> 8) & 0xFF];
    }
    if (ops.length === 2) {
      const c = COND[normReg(ops[0])];
      if (c === undefined) ctx.error(`Invalid CALL condition: ${ops[0]}`);
      const w = emit ? checkWord(ev(ops[1]), ctx, 'CALL target') : 0;
      return [0xC4 | (c << 3), w & 0xFF, (w >> 8) & 0xFF];
    }
    ctx.error('CALL takes 1 or 2 operands');
  }

  // CB shifts/rotates
  const cbRot = { RLC: 0, RRC: 1, RL: 2, RR: 3, SLA: 4, SRA: 5, SWAP: 6, SRL: 7 };
  if (Object.prototype.hasOwnProperty.call(cbRot, mn)) {
    if (ops.length !== 1) ctx.error(`${mn} takes 1 operand`);
    const r8 = parseReg8OrMemHL(ops[0]);
    if (r8 === -1) ctx.error(`Invalid ${mn} operand: ${ops[0]}`);
    return [0xCB, (cbRot[mn] << 3) | r8];
  }

  // BIT / RES / SET
  const cbBit = { BIT: 0x40, RES: 0x80, SET: 0xC0 };
  if (Object.prototype.hasOwnProperty.call(cbBit, mn)) {
    if (ops.length !== 2) ctx.error(`${mn} takes 2 operands`);
    const r8 = parseReg8OrMemHL(ops[1]);
    if (r8 === -1) ctx.error(`Invalid ${mn} register operand: ${ops[1]}`);
    const b = emit ? ev(ops[0]) : 0;
    if (emit && (b < 0 || b > 7)) ctx.error(`${mn} bit index must be 0..7, got ${b}`);
    return [0xCB, cbBit[mn] | (b << 3) | r8];
  }

  ctx.error(`Unknown instruction: ${mnemonicRaw}`);
}

const MNEMONICS = new Set([
  'NOP', 'LD', 'LDI', 'LDD', 'LDH', 'INC', 'DEC', 'ADD', 'ADC', 'SUB', 'SBC',
  'AND', 'XOR', 'OR', 'CP', 'RLCA', 'RRCA', 'RLA', 'RRA', 'DAA', 'CPL', 'SCF', 'CCF',
  'HALT', 'STOP', 'JP', 'JR', 'CALL', 'RET', 'RETI', 'RST', 'PUSH', 'POP', 'DI', 'EI',
  'RLC', 'RRC', 'RL', 'RR', 'SLA', 'SRA', 'SWAP', 'SRL', 'BIT', 'RES', 'SET',
]);

module.exports = {
  MNEMONICS,
  splitTopLevelCommas,
  encodeInstruction,
};
