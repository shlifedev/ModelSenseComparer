// SM83 명령 인코더. 피연산자 문자열을 분류한 뒤 바이트로 바꾼다.
(function (root) {
  'use strict';
  const ASM = (root.GBASM = root.GBASM || {});
  const R8 = { b: 0, c: 1, d: 2, e: 3, h: 4, l: 5, '[hl]': 6, a: 7 };
  const RR = { bc: 0, de: 1, hl: 2, sp: 3 };
  const RP = { bc: 0, de: 1, hl: 2, af: 3 };
  const CC = { nz: 0, z: 1, nc: 2, c: 3 };
  const MEM = {
    bc: '[bc]', de: '[de]', hl: '[hl]', 'hl+': '[hl+]', hli: '[hl+]', 'hl-': '[hl-]', hld: '[hl-]',
    c: '[c]', '$ff00+c': '[c]', '0xff00+c': '[c]',
  };
  const REGS = new Set(['a', 'b', 'c', 'd', 'e', 'h', 'l', 'af', 'bc', 'de', 'hl', 'sp', 'nz', 'z', 'nc']);

  const NONE = {
    nop: [0x00], halt: [0x76], di: [0xf3], ei: [0xfb], daa: [0x27], cpl: [0x2f], scf: [0x37], ccf: [0x3f],
    rlca: [0x07], rrca: [0x0f], rla: [0x17], rra: [0x1f], reti: [0xd9],
  };
  const ALU = { add: 0, adc: 1, sub: 2, sbc: 3, and: 4, xor: 5, or: 6, cp: 7 };
  const SHIFT = { rlc: 0, rrc: 1, rl: 2, rr: 3, sla: 4, sra: 5, swap: 6, srl: 7 };
  const BIT = { bit: 0x40, res: 0x80, set: 0xc0 };
  const MNEMONICS = new Set([
    ...Object.keys(NONE), ...Object.keys(ALU), ...Object.keys(SHIFT), ...Object.keys(BIT),
    'ld', 'ldh', 'ldi', 'ldd', 'inc', 'dec', 'push', 'pop', 'jp', 'jr', 'call', 'ret', 'rst', 'stop',
  ]);

  // 피연산자 → { k: 'reg'|'mem'|'imm'|'sprel', ... }
  function classify(text, parse, fail) {
    const s = text.trim(), low = s.toLowerCase().replace(/\s+/g, '');
    if (REGS.has(low)) return { k: 'reg', r: low };
    if (s[0] === '[') {
      if (s[s.length - 1] !== ']') fail(`닫는 ]가 없어요: ${s}`);
      const inner = s.slice(1, -1).trim(), il = low.slice(1, -1);
      if (MEM[il]) return MEM[il] === '[hl]' ? { k: 'reg', r: '[hl]' } : { k: 'reg', r: MEM[il] };
      return { k: 'mem', e: parse(inner) };
    }
    const sp = /^sp\s*([+-])(.+)$/i.exec(s);
    if (sp) return { k: 'sprel', e: parse(sp[1] === '-' ? `-(${sp[2]})` : sp[2]) };
    return { k: 'imm', e: parse(s) };
  }

  // out: { byte(n), u8(ast), u16(ast), rel(ast), s8(ast), high(ast), const(ast) }
  function encode(mn, texts, out, parse, fail) {
    const ops = texts.map((t) => classify(t, parse, fail));
    const n = ops.length;
    const bad = () => fail(`${mn} ${texts.map((t) => t.trim()).join(', ')}: 없는 명령 조합이에요`);
    const reg = (o, table) => (o && o.k === 'reg' && table[o.r] !== undefined ? table[o.r] : -1);
    const imm = (o) => o && o.k === 'imm';
    const byte = out.byte;

    if (NONE[mn]) { if (n) bad(); NONE[mn].forEach(byte); return; }
    if (ALU[mn] !== undefined) {
      const a0 = ops[0], r0 = a0 && a0.k === 'reg' ? a0.r : '';
      if (mn === 'add' && r0 === 'hl') { const p = reg(ops[1], RR); if (p < 0 || n !== 2) bad(); byte(0x09 | (p << 4)); return; }
      if (mn === 'add' && r0 === 'sp') { if (n !== 2 || !imm(ops[1])) bad(); byte(0xe8); out.s8(ops[1].e); return; }
      if (n === 2 && r0 !== 'a') bad();
      if (n < 1 || n > 2) bad();
      const o = ops[n - 1], r = reg(o, R8);
      if (r >= 0) byte(0x80 | (ALU[mn] << 3) | r);
      else if (imm(o)) { byte(0xc6 | (ALU[mn] << 3)); out.u8(o.e); } else bad();
      return;
    }
    if (SHIFT[mn] !== undefined) { const r = reg(ops[0], R8); if (r < 0 || n !== 1) bad(); byte(0xcb); byte((SHIFT[mn] << 3) | r); return; }
    if (BIT[mn] !== undefined) {
      const r = reg(ops[1], R8);
      if (n !== 2 || r < 0 || !imm(ops[0])) bad();
      const b = out.const(ops[0].e);
      if (b < 0 || b > 7) fail(`비트 번호는 0~7이어야 해요: ${b}`);
      byte(0xcb); byte(BIT[mn] | (b << 3) | r); return;
    }
    switch (mn) {
      case 'inc': case 'dec': {
        const d = mn === 'dec' ? 1 : 0;
        if (n !== 1) bad();
        const p = reg(ops[0], RR); if (p >= 0) { byte(0x03 | (d << 3) | (p << 4)); return; }
        const r = reg(ops[0], R8); if (r < 0) bad();
        byte(0x04 | d | (r << 3)); return;
      }
      case 'push': case 'pop': { const p = reg(ops[0], RP); if (p < 0 || n !== 1) bad(); byte((mn === 'push' ? 0xc5 : 0xc1) | (p << 4)); return; }
      case 'ret': {
        if (!n) { byte(0xc9); return; }
        const c = reg(ops[0], CC); if (c < 0 || n !== 1) bad(); byte(0xc0 | (c << 3)); return;
      }
      case 'jp': case 'call': {
        if (mn === 'jp' && n === 1 && ops[0].k === 'reg' && (ops[0].r === 'hl' || ops[0].r === '[hl]')) { byte(0xe9); return; }
        const j = mn === 'jp';
        if (n === 1 && imm(ops[0])) { byte(j ? 0xc3 : 0xcd); out.u16(ops[0].e); return; }
        const c = reg(ops[0], CC);
        if (n !== 2 || c < 0 || !imm(ops[1])) bad();
        byte((j ? 0xc2 : 0xc4) | (c << 3)); out.u16(ops[1].e); return;
      }
      case 'jr': {
        if (n === 1 && imm(ops[0])) { byte(0x18); out.rel(ops[0].e); return; }
        const c = reg(ops[0], CC);
        if (n !== 2 || c < 0 || !imm(ops[1])) bad();
        byte(0x20 | (c << 3)); out.rel(ops[1].e); return;
      }
      case 'rst': {
        if (n !== 1 || !imm(ops[0])) bad();
        const v = out.const(ops[0].e);
        if (v & ~0x38) fail(`rst 주소는 $00, $08 … $38만 쓸 수 있어요: ${v}`);
        byte(0xc7 | v); return;
      }
      case 'stop': byte(0x10); if (n === 1 && imm(ops[0])) out.u8(ops[0].e); else byte(0); return;
      case 'ldi': case 'ldd': {
        const m = mn === 'ldi' ? 0x22 : 0x32;
        if (n === 2 && ops[0].r === '[hl]' && ops[1].r === 'a') { byte(m); return; }
        if (n === 2 && ops[0].r === 'a' && ops[1].r === '[hl]') { byte(m | 8); return; }
        return bad();
      }
      case 'ldh': {
        if (n !== 2) bad();
        const [d, s] = ops;
        if (d.r === 'a' && s.r === '[c]') { byte(0xf2); return; }
        if (d.r === '[c]' && s.r === 'a') { byte(0xe2); return; }
        if (d.r === 'a' && s.k === 'mem') { byte(0xf0); out.high(s.e); return; }
        if (d.k === 'mem' && s.r === 'a') { byte(0xe0); out.high(d.e); return; }
        return bad();
      }
      case 'ld': {
        if (n !== 2) bad();
        const [d, s] = ops;
        const ind = { '[bc]': 0x02, '[de]': 0x12, '[hl+]': 0x22, '[hl-]': 0x32 };
        if (d.r === 'a' && ind[s.r]) { byte(ind[s.r] | 8); return; }
        if (s.r === 'a' && ind[d.r]) { byte(ind[d.r]); return; }
        if (d.r === 'a' && s.r === '[c]') { byte(0xf2); return; }
        if (d.r === '[c]' && s.r === 'a') { byte(0xe2); return; }
        if (d.r === 'a' && s.k === 'mem') { byte(0xfa); out.u16(s.e); return; }
        if (d.k === 'mem' && s.r === 'a') { byte(0xea); out.u16(d.e); return; }
        if (d.k === 'mem' && s.r === 'sp') { byte(0x08); out.u16(d.e); return; }
        if (d.r === 'sp' && s.r === 'hl') { byte(0xf9); return; }
        if (d.r === 'hl' && s.k === 'sprel') { byte(0xf8); out.s8(s.e); return; }
        const p = reg(d, RR); if (p >= 0 && imm(s)) { byte(0x01 | (p << 4)); out.u16(s.e); return; }
        const rd = reg(d, R8), rs = reg(s, R8);
        if (rd >= 0 && rs >= 0) { if (rd === 6 && rs === 6) bad(); byte(0x40 | (rd << 3) | rs); return; }
        if (rd >= 0 && imm(s)) { byte(0x06 | (rd << 3)); out.u8(s.e); return; }
        return bad();
      }
    }
    fail(`모르는 명령이에요: ${mn}`);
  }
  ASM.encode = encode;
  ASM.MNEMONICS = MNEMONICS;
  ASM.REGS = REGS;
})(globalThis);
