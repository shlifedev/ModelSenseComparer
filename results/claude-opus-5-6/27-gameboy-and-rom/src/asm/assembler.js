// RGBDS 문법을 따르는 2단계 어셈블러: 조립(섹션 + 패치) → 링크(배치, 패치 해결, 헤더 체크섬)
(function (root) {
  'use strict';
  const ASM = (root.GBASM = root.GBASM || {});
  const { lex, parseTokens, binop } = ASM;

  const REGIONS = {
    ROM0: [0x0000, 0x4000, 0, 0], ROMX: [0x4000, 0x8000, 1, 127], VRAM: [0x8000, 0xa000, 0, 0], SRAM: [0xa000, 0xc000, 0, 3],
    WRAM0: [0xc000, 0xd000, 0, 0], WRAMX: [0xd000, 0xe000, 1, 1], OAM: [0xfe00, 0xfea0, 0, 0], HRAM: [0xff80, 0xffff, 0, 0],
  };
  const MAX_ERRORS = 50, MAX_DEPTH = 64;

  class AsmError extends Error {}
  class Unresolved extends Error { constructor(name) { super(name); this.sym = name; } }
  class Break extends Error {}
  const fail = (msg) => { throw new AsmError(msg); };
  const hex = (v, n = 4) => '$' + (v >>> 0).toString(16).toUpperCase().padStart(n, '0');

  // 문자열과 괄호를 존중하며 쉼표로 나눈다
  function splitArgs(s) {
    const out = []; let depth = 0, q = false, cur = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '\\' && i + 1 < s.length) { cur += s[i + 1] === ',' && !q ? ',' : c + s[i + 1]; i++; continue; }
      if (c === '"') q = !q;
      if (!q) {
        if (c === '(' || c === '[') depth++;
        else if (c === ')' || c === ']') depth--;
        else if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
      }
      cur += c;
    }
    if (cur.trim() || out.length) out.push(cur.trim());
    if (out.length && out[out.length - 1] === '') out.pop();
    return out;
  }
  function stripComment(s) {
    let q = false;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\') { i++; continue; }
      if (s[i] === '"') q = !q;
      else if (s[i] === ';' && !q) return s.slice(0, i);
    }
    return s;
  }
  function toLines(text, file) {
    const blank = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    const raw = blank.split(/\r?\n/), out = [];
    for (let i = 0; i < raw.length; i++) {
      let s = stripComment(raw[i]); const no = i + 1;
      while (/\\\s*$/.test(s) && i + 1 < raw.length) s = s.replace(/\\\s*$/, ' ') + stripComment(raw[++i]);
      out.push({ s, no, file });
    }
    return out;
  }
  const firstWord = (s) => { const m = /^\s*([A-Za-z_]\w*)/.exec(s); return m ? m[1].toUpperCase() : ''; };

  class Assembler {
    constructor(opt) {
      this.files = opt.files;
      this.syms = new Map(); this.macros = new Map(); this.sections = new Map();
      this.errors = []; this.warnings = []; this.prints = [];
      this.sec = null; this.load = null; this.secStack = [];
      this.scope = ''; this.uid = 0; this.rs = 0; this.depth = 0;
      this.anonAt = 0; this.anons = [];
      this.charmaps = { main: new Map() }; this.charmap = this.charmaps.main; this.mapStack = [];
      this.asserts = []; this.lineMap = []; this.union = [];
      this.frame = null; this.line = null;
      for (const [k, v] of Object.entries(opt.defines || {})) this.syms.set(k, { t: 'equ', v });
      this.stats = { lines: 0 };
    }

    // ---- 오류 위치
    loc() {
      const trace = [];
      for (let f = this.frame; f; f = f.parent) if (f.kind === 'macro') trace.push(`${f.name} (${f.callFile}:${f.callLine})`);
      return { file: this.line ? this.line.file : '?', line: this.line ? this.line.no : 0, trace };
    }
    report(msg, loc = this.loc()) {
      if (this.errors.length < MAX_ERRORS) this.errors.push({ ...loc, message: msg });
    }

    // ---- 식 계산
    resolveName(n) { return n[0] === '.' ? this.scope + n : n; }
    parse(text) {
      const toks = lex(text, fail);
      if (!toks.length) fail('식이 비어 있어요');
      const { e, rest } = parseTokens(toks, fail);
      if (rest.length) fail(`식 뒤에 남은 내용이 있어요: ${text.trim()}`);
      return this.bind(e);
    }
    bind(e) { // 지역 라벨, @, 익명 라벨을 지금 위치 기준으로 고정한다
      switch (e.t) {
        case 'sym': {
          // 변수(=, FOR)는 나중에 값이 바뀌므로 지금 값을 식에 박아 둔다
          const name = this.resolveName(e.name), s = this.syms.get(name);
          return s && s.t === 'var' ? { t: 'num', v: s.v } : { t: 'sym', name };
        }
        case 'pc': { const s = this.symSec(); return { t: 'at', sec: s, off: s.size }; }
        case 'anon': return { t: 'sym', name: '!' + (e.back ? this.anonAt - e.n : this.anonAt + e.n - 1) };
        case 'un': return { ...e, a: this.bind(e.a) };
        case 'bin': return { ...e, a: this.bind(e.a), b: this.bind(e.b) };
        case 'call': return this.bindCall(e);
      }
      return e;
    }
    bindCall(e) {
      if (e.f === 'DEF' || e.f === 'ISCONST') {
        const a = e.args[0];
        if (!a || a.t !== 'sym') fail('DEF()에는 이름이 들어가야 해요');
        return { t: 'num', v: this.syms.has(this.resolveName(a.name)) ? 1 : 0 };
      }
      return { ...e, args: e.args.map((a) => this.bind(a)) };
    }
    str(e) {
      if (e.t === 'str') return e.v;
      if (e.t === 'sym') { const s = this.syms.get(e.name); if (s && s.t === 'equs') return s.v; }
      if (e.t === 'call') {
        const a = e.args;
        switch (e.f) {
          case 'STRCAT': return a.map((x) => this.str(x)).join('');
          case 'STRUPR': return this.str(a[0]).toUpperCase();
          case 'STRLWR': return this.str(a[0]).toLowerCase();
          case 'STRSUB': { const s = [...this.str(a[0])], p = this.num(a[1]) - 1; return s.slice(p, a[2] ? p + this.num(a[2]) : undefined).join(''); }
          case 'STRSLICE': { const s = [...this.str(a[0])]; return s.slice(this.num(a[1]), a[2] ? this.num(a[2]) : undefined).join(''); }
        }
      }
      return fail('문자열이 필요해요');
    }
    num(e) {
      const v = this.ev(e);
      if (typeof v !== 'number') throw new Unresolved('@');
      return v;
    }
    addrOf(sec, off) { return sec.addr === null ? { sec, off } : sec.addr + off; }
    // 값: 숫자, 또는 아직 배치되지 않은 섹션 안의 위치 { sec, off }
    ev(e) {
      switch (e.t) {
        case 'num': return e.v;
        case 'str': {
          const b = this.encodeStr(e.v);
          if (b.length !== 1) fail('숫자 자리에는 한 글자 문자열만 쓸 수 있어요');
          return b[0];
        }
        case 'at': return this.addrOf(e.sec, e.off);
        case 'sym': {
          const s = this.syms.get(e.name);
          if (!s) throw new Unresolved(e.name);
          if (s.t === 'equs') fail(`${e.name}는 문자열이라 숫자로 쓸 수 없어요`);
          return s.t === 'label' ? this.addrOf(s.sec, s.off) : s.v;
        }
        case 'un': {
          const v = this.num(e.a);
          return e.op === '-' ? -v | 0 : e.op === '~' ? ~v : e.op === '!' ? +!v : v;
        }
        case 'bin': {
          if (e.op === '&&' && this.num(e.a) === 0) return 0;
          if (e.op === '||' && this.num(e.a) !== 0) return 1;
          const a = this.ev(e.a), b = this.ev(e.b);
          const na = typeof a === 'number', nb = typeof b === 'number';
          if (na && nb) return binop(e.op, a, b, fail);
          if (!na && !nb && a.sec === b.sec && e.op !== '+') return binop(e.op, a.off, b.off, fail); // 같은 섹션이면 차이는 상수
          if (!na && nb && (e.op === '+' || e.op === '-')) return { sec: a.sec, off: a.off + (e.op === '+' ? b : -b) };
          if (na && !nb && e.op === '+') return { sec: b.sec, off: b.off + a };
          throw new Unresolved('@');
        }
        case 'call': return this.call(e.f, e.args);
      }
      return fail('계산할 수 없는 식이에요');
    }
    call(f, a) {
      const need = (n) => { if (a.length !== n) fail(`${f}()의 인자는 ${n}개여야 해요`); };
      const fx = (i) => this.num(a[i]) / 65536, toFx = (v) => Math.round(v * 65536) | 0;
      switch (f) {
        case 'HIGH': need(1); return (this.num(a[0]) >> 8) & 255;
        case 'LOW': need(1); return this.num(a[0]) & 255;
        case 'BANK': {
          need(1);
          const x = a[0];
          let sec;
          if (x.t === 'str') sec = this.sections.get(x.v); else if (x.t === 'at') sec = x.sec;
          else if (x.t === 'sym') { const s = this.syms.get(x.name); if (!s) throw new Unresolved(x.name); sec = s.sec; }
          if (x.t === 'str' && !sec) throw new Unresolved(x.v);
          if (!sec) fail('BANK()에는 라벨이나 섹션 이름이 들어가야 해요');
          if (sec.bank === null) throw new Unresolved('BANK');
          return sec.bank;
        }
        case 'SIZEOF': case 'STARTOF': {
          need(1);
          const sec = this.sections.get(this.str(a[0]));
          if (!sec) throw new Unresolved(this.str(a[0]));
          if (f === 'STARTOF') return this.addrOf(sec, 0);
          if (!this.linking) throw new Unresolved('SIZEOF');
          return sec.size;
        }
        case 'STRLEN': need(1); return [...this.str(a[0])].length;
        case 'STRCMP': { need(2); const x = this.str(a[0]), y = this.str(a[1]); return x < y ? -1 : x > y ? 1 : 0; }
        case 'STRIN': case 'STRFIND': { need(2); const p = this.str(a[0]).indexOf(this.str(a[1])); return f === 'STRIN' ? p + 1 : p; }
        case 'CHARLEN': need(1); return this.encodeStr(this.str(a[0])).length;
        case 'SIN': need(1); return toFx(Math.sin(fx(0) * 2 * Math.PI)); // 각도 단위는 바퀴(1.0 = 360도)
        case 'COS': need(1); return toFx(Math.cos(fx(0) * 2 * Math.PI));
        case 'MUL': need(2); return toFx(fx(0) * fx(1));
        case 'DIV': need(2); return toFx(fx(0) / fx(1));
        case 'POW': need(2); return toFx(Math.pow(fx(0), fx(1)));
        case 'ROUND': need(1); return Math.round(fx(0)) * 65536;
        case 'FLOOR': need(1); return Math.floor(fx(0)) * 65536;
        case 'CEIL': need(1); return Math.ceil(fx(0)) * 65536;
      }
      return fail(`모르는 함수예요: ${f}()`);
    }
    constant(text) {
      const e = typeof text === 'string' ? this.parse(text) : text;
      try { return this.num(e); } catch (x) {
        if (x instanceof Unresolved) fail(x.sym === '@' ? '여기에는 조립 시점에 정해지는 상수가 필요해요' : `정의되지 않은 심볼이거나 아직 값을 알 수 없어요: ${x.sym}`);
        throw x;
      }
    }
    encodeStr(s) {
      const map = this.charmap, out = [];
      if (!map.size) return [...new TextEncoder().encode(s)];
      const longest = this.charmapLongest || 1;
      for (let i = 0; i < s.length;) {
        let n = Math.min(longest, s.length - i);
        while (n > 0 && !map.has(s.substr(i, n))) n--;
        if (n) { out.push(...map.get(s.substr(i, n))); i += n; }
        else { const cp = String.fromCodePoint(s.codePointAt(i)); out.push(...new TextEncoder().encode(cp)); i += cp.length; }
      }
      return out;
    }

    // ---- 섹션과 출력
    symSec() { const s = this.load || this.sec; if (!s) fail('SECTION을 먼저 선언해야 해요'); return s; }
    isRom(s) { return s.type === 'ROM0' || s.type === 'ROMX'; }
    byte(v) {
      const s = this.sec || this.symSec();
      if (!this.isRom(s)) fail(`${s.type} 섹션에는 데이터를 넣을 수 없어요`);
      s.data.push(v & 255); s.size++;
      if (this.load) this.load.size++;
    }
    reserve(n) {
      if (n < 0) fail(`크기가 음수예요: ${n}`);
      const s = this.symSec();
      if (this.isRom(s) || this.load) { for (let i = 0; i < n; i++) this.byte(0); } else s.size += n;
    }
    emitExpr(kind, e) {
      const s = this.sec; const size = kind === 'u16' ? 2 : kind === 'u32' ? 4 : 1;
      const patch = { sec: s, off: s ? s.data.length : 0, kind, e, pc: { t: 'at', sec: this.symSec(), off: this.symSec().size } };
      let v = null;
      try { v = this.patchValue(patch); } catch (x) { if (!(x instanceof Unresolved)) throw x; }
      if (v === null) { patch.loc = this.loc(); this.patches.push(patch); v = 0; }
      for (let i = 0; i < size; i++) this.byte(v >> (8 * i));
    }
    patchValue(p) {
      const v = this.num(p.e);
      switch (p.kind) {
        case 'u8': if (v < -128 || v > 255) fail(`8비트에 들어가지 않는 값이에요: ${v}`); return v;
        case 's8': if (v < -128 || v > 127) fail(`-128~127을 벗어났어요: ${v}`); return v;
        case 'u16': if (v < -32768 || v > 65535) fail(`16비트에 들어가지 않는 값이에요: ${v}`); return v;
        case 'u32': return v;
        case 'high': if (v < 0xff00 || v > 0xffff) fail(`ldh 주소는 $FF00~$FFFF여야 해요: ${hex(v)}`); return v & 255;
        case 'rel': {
          let d;
          const t = this.ev(p.e), here = this.ev(p.pc);
          if (typeof t === 'number' && typeof here === 'number') d = t - here - 1;
          else if (typeof t !== 'number' && typeof here !== 'number' && t.sec === here.sec) d = t.off - here.off - 1;
          else throw new Unresolved('@');
          if (d < -128 || d > 127) fail(`jr 대상이 너무 멀어요: ${d}바이트 (jp를 쓰세요)`);
          return d;
        }
      }
      return v;
    }
    section(rest) {
      if (this.load) fail('LOAD 블록 안에서는 SECTION을 바꿀 수 없어요');
      if (this.union.length) fail('UNION 안에서는 SECTION을 바꿀 수 없어요');
      this.sec = this.declare(rest); this.scope = '';
    }
    declare(rest) {
      const frag = /^\s*FRAGMENT\s+/i.exec(rest);
      const a = splitArgs(frag ? rest.slice(frag[0].length) : rest);
      const name = this.str(this.parse(a[0] || ''));
      const m = /^([A-Za-z0-9]+)\s*(?:\[(.+)\])?$/.exec(a[1] || '');
      const type = m && m[1].toUpperCase();
      if (!REGIONS[type]) fail(`모르는 섹션 종류예요: ${a[1] || '(없음)'}`);
      const [lo, hi, bmin, bmax] = REGIONS[type];
      const s = { name, type, addr: m[2] ? this.constant(m[2]) : null, bank: bmin === bmax ? bmin : null, align: 0, alignOff: 0, data: [], size: 0, loc: this.loc() };
      if (type === 'ROM0' || type === 'VRAM' || type === 'WRAM0') s.bank = 0;
      for (const opt of a.slice(2)) {
        const o = /^(BANK|ALIGN)\s*\[(.+)\]$/i.exec(opt);
        if (!o) fail(`모르는 섹션 옵션이에요: ${opt}`);
        const args = splitArgs(o[2]).map((x) => this.constant(x));
        if (o[1].toUpperCase() === 'BANK') {
          if (args[0] < bmin || args[0] > bmax) fail(`${type}의 뱅크는 ${bmin}~${bmax}예요: ${args[0]}`);
          s.bank = args[0];
        } else { s.align = args[0]; s.alignOff = args[1] || 0; }
      }
      if (s.addr !== null && (s.addr < lo || s.addr >= hi)) fail(`${type} 주소는 ${hex(lo)}~${hex(hi - 1)}예요: ${hex(s.addr)}`);
      const old = this.sections.get(name);
      if (old) {
        if (!frag || old.type !== type) fail(`같은 이름의 섹션이 이미 있어요: "${name}" (${old.loc.file}:${old.loc.line})`);
        return old;
      }
      this.sections.set(name, s);
      return s;
    }

    // ---- 심볼
    define(name, sym, redef) {
      const old = this.syms.get(name);
      if (old && !redef) fail(`이미 정의된 심볼이에요: ${name}` + (old.line ? ` (${old.file}:${old.line})` : ''));
      if (old && redef && old.t !== sym.t && old.t === 'label') fail(`라벨은 다시 정의할 수 없어요: ${name}`);
      sym.file = this.line.file; sym.line = this.line.no;
      this.syms.set(name, sym);
    }
    label(name) {
      const s = this.symSec();
      if (name === ':') { this.syms.set('!' + this.anonAt++, { t: 'label', sec: s, off: s.size, anon: true }); return; }
      if (name[0] !== '.') {
        if (ASM.REGS.has(name.toLowerCase())) fail(`레지스터 이름은 라벨로 쓸 수 없어요: ${name}`);
        const dot = name.indexOf('.');
        this.scope = dot > 0 ? name.slice(0, dot) : name;
      } else if (!this.scope) fail(`지역 라벨 앞에 전역 라벨이 없어요: ${name}`);
      this.define(this.resolveName(name), { t: 'label', sec: s, off: s.size });
    }

    // ---- 텍스트 치환: \1 \@ _NARG, {심볼}, EQUS
    expand(s) {
      const f = this.macroFrame();
      if (f && s.includes('\\')) {
        s = s.replace(/\\(?:([1-9])|<([^>]+)>|(@)|(#))/g, (m, d, ex, at, all) => {
          if (at) return '_u' + this.frame.uid;
          if (all) return f.args.slice(f.shift).join(', ');
          const n = d ? Number(d) : this.constant(this.expand(ex));
          const v = f.args[f.shift + n - 1];
          if (v === undefined) fail(`매크로 인자 \\${n}이 없어요 (${f.name}에 ${f.args.length - f.shift}개 전달)`);
          return v;
        });
      }
      if (f) s = s.replace(/\b_NARG\b/g, () => String(f.args.length - f.shift));
      else if (s.includes('\\@')) s = s.replace(/\\@/g, () => '_u' + (this.frame ? this.frame.uid : 0));
      for (let guard = 0; s.includes('{'); guard++) {
        if (guard > MAX_DEPTH) fail('{ } 치환이 끝나지 않아요');
        let changed = false;
        s = s.replace(/(^|[^\\])\{(?:([^{}:]*):)?([^{}]+)\}/g, (m, pre, fmt, name) => { changed = true; return pre + this.interpolate(fmt, name.trim()); });
        if (!changed) break;
      }
      return this.expandEqus(s);
    }
    interpolate(fmt, name) {
      const s = this.syms.get(this.resolveName(name));
      if (!s) fail(`{${name}}: 정의되지 않은 심볼이에요`);
      if (s.t === 'equs') return s.v;
      let v = s.t === 'label' ? this.addrOf(s.sec, s.off) : s.v;
      if (typeof v !== 'number') fail(`{${name}}: 아직 주소가 정해지지 않은 라벨이에요`);
      const m = /^(#?)(0?)(\d*)([duxXbo]?)$/.exec(fmt === undefined ? '#x' : fmt);
      if (!m) fail(`모르는 서식이에요: ${fmt}`);
      if (fmt === undefined) return '$' + (v >>> 0).toString(16).toUpperCase();
      const ty = m[4] || 'd';
      let t = ty === 'd' ? String(v) : (v >>> 0).toString({ u: 10, x: 16, X: 16, b: 2, o: 8 }[ty]);
      if (ty === 'X') t = t.toUpperCase();
      t = t.padStart(Number(m[3] || 0), m[2] ? '0' : ' ');
      return (m[1] ? { x: '$', X: '$', b: '%', o: '&' }[ty] || '' : '') + t;
    }
    expandEqus(s) {
      if (!this.hasEqus || /^\s*(DEF|REDEF|PURGE|EXPORT)\b/i.test(s) || /^\s*\w+\s+EQUS\b/i.test(s)) return s;
      for (let guard = 0; guard < MAX_DEPTH; guard++) {
        let changed = false;
        s = s.replace(/"(?:[^"\\]|\\.)*"|\bDEF\s*\([^)]*\)|[A-Za-z_][\w#@]*/gi, (m) => {
          if (m[0] === '"') return m;
          const y = this.syms.get(m);
          if (y && y.t === 'equs') { changed = true; return y.v; }
          return m;
        });
        if (!changed) return s;
      }
      return fail('EQUS 치환이 끝나지 않아요');
    }
    macroFrame() { for (let f = this.frame; f; f = f.parent) if (f.kind === 'macro') return f; else if (f.kind === 'file') return null; return null; }

    // ---- 줄 실행
    capture(lines, i, open, close, what) { // 짝이 맞는 닫는 줄의 위치
      let depth = 1;
      for (let j = i + 1; j < lines.length; j++) {
        const w = firstWord(lines[j].s.replace(/^\s*[\w.]+::?\s*/, ''));
        if (open.includes(w)) depth++;
        else if (w === close && --depth === 0) return j;
      }
      return fail(`${what}를 닫는 ${close}가 없어요`);
    }
    run(lines, frame) {
      if (++this.depth > MAX_DEPTH) { this.depth--; fail('매크로나 INCLUDE가 너무 깊게 겹쳤어요'); }
      const prev = this.frame, prevLine = this.line;
      this.frame = frame; frame.parent = prev;
      const conds = []; // { live, taken, line }
      try {
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          this.line = ln;
          if (this.errors.length >= MAX_ERRORS) return;
          const w = firstWord(ln.s);
          const live = conds.every((c) => c.live);
          try {
            if (w === 'IF') {
              if (!live) conds.push({ live: false, taken: true, line: ln });
              else {
                conds.push({ live: false, taken: true, line: ln }); // 식이 틀려도 짝은 유지한다
                const v = this.constant(this.expand(ln.s).replace(/^\s*IF\b/i, ''));
                Object.assign(conds[conds.length - 1], { live: v !== 0, taken: v !== 0 });
              }
              continue;
            }
            if (w === 'ELIF' || w === 'ELSE' || w === 'ENDC') {
              const c = conds[conds.length - 1];
              if (!c) fail(`${w}에 맞는 IF가 없어요`);
              if (w === 'ENDC') { conds.pop(); continue; }
              if (c.els) fail('ELSE 뒤에 다시 ELSE/ELIF가 나왔어요');
              const outer = conds.slice(0, -1).every((x) => x.live);
              if (w === 'ELSE') { c.live = !c.taken; c.taken = true; c.els = true; }
              else if (c.taken || !outer) c.live = false;
              else { const v = this.constant(this.expand(ln.s).replace(/^\s*ELIF\b/i, '')); c.live = v !== 0; c.taken = v !== 0; }
              continue;
            }
            if (!live) continue;
            this.stats.lines++;
            const mac = /^\s*(?:MACRO\s+([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*::?\s*MACRO)\s*$/i.exec(ln.s);
            if (mac) {
              const j = this.capture(lines, i, ['MACRO'], 'ENDM', 'MACRO');
              const name = mac[1] || mac[2], at = i;
              i = j;
              if (this.macros.has(name)) fail(`이미 정의된 매크로예요: ${name}`);
              if (ASM.MNEMONICS.has(name.toLowerCase())) fail(`명령 이름은 매크로로 쓸 수 없어요: ${name}`);
              this.macros.set(name, { name, body: lines.slice(at + 1, j) });
              continue;
            }
            if (w === 'REPT' || w === 'FOR') {
              const j = this.capture(lines, i, ['REPT', 'FOR'], 'ENDR', w);
              const body = lines.slice(i + 1, j);
              i = j;
              this.loop(w, this.expand(ln.s).replace(/^\s*\w+/, ''), body);
              continue;
            }
            this.statement(this.expand(ln.s));
          } catch (x) {
            if (x instanceof AsmError) this.report(x.message);
            else if (x instanceof Unresolved) this.report(`정의되지 않은 심볼이에요: ${x.sym}`);
            else throw x;
          }
        }
        if (conds.length) this.report('IF를 닫는 ENDC가 없어요', { file: conds[0].line.file, line: conds[0].line.no, trace: [] });
      } finally { this.depth--; this.frame = prev; this.line = prevLine; }
    }
    loop(w, rest, body) {
      const once = () => this.run(body, { kind: 'rept', uid: ++this.uid });
      try {
        if (w === 'REPT') { const n = this.constant(rest); for (let k = 0; k < n; k++) once(); return; }
        const a = splitArgs(rest), name = a[0];
        if (!/^[A-Za-z_]\w*$/.test(name || '') || a.length < 2) fail('FOR 문법: FOR 변수, [시작,] 끝 [, 증가]');
        const v = a.slice(1).map((x) => this.constant(x));
        const [start, stop, step] = v.length === 1 ? [0, v[0], 1] : [v[0], v[1], v.length > 2 ? v[2] : 1];
        if (!step) fail('FOR의 증가값이 0이에요');
        for (let k = start; step > 0 ? k < stop : k > stop; k += step) {
          this.define(name, { t: 'var', v: k }, true); once();
        }
      } catch (x) { if (!(x instanceof Break)) throw x; }
    }

    statement(s) {
      for (;;) { // 줄 앞의 라벨
        const m = /^\s*(?:((?:[A-Za-z_][\w#@]*)?\.[A-Za-z_][\w#@]*|[A-Za-z_][\w#@]*)(::?)(?![+-])|(\.[A-Za-z_][\w#@]*)(?=\s|$)|(:)(?=\s|$))/.exec(s);
        if (!m) break;
        this.label(m[1] || m[3] || m[4]);
        s = s.slice(m[0].length);
      }
      const m = /^\s*([A-Za-z_][\w#@]*)\s*([\s\S]*)$/.exec(s);
      if (!m) { if (s.trim()) fail(`해석할 수 없는 줄이에요: ${s.trim()}`); return; }
      const word = m[1], rest = m[2].trim(), low = word.toLowerCase(), up = word.toUpperCase();
      if (ASM.MNEMONICS.has(low)) { this.instruction(low, rest); return; }
      if (this.directive(up, rest, word)) return;
      const mac = this.macros.get(word);
      if (mac) {
        this.run(mac.body, { kind: 'macro', name: word, args: splitArgs(rest), shift: 0, uid: ++this.uid, callFile: this.line.file, callLine: this.line.no });
        return;
      }
      if (this.assign(s.trim(), false)) return;
      fail(`모르는 명령이나 매크로예요: ${word}`);
    }

    instruction(mn, rest) {
      const s = this.symSec();
      if (this.sec && this.isRom(this.sec)) this.lineMap.push({ sec: s, off: s.size, file: this.line.file, line: this.line.no });
      const start = this.sec ? this.sec.data.length : 0;
      const at = s.size;
      try {
        ASM.encode(mn, splitArgs(rest), {
          byte: (v) => this.byte(v), u8: (e) => this.emitExpr('u8', e), u16: (e) => this.emitExpr('u16', e), s8: (e) => this.emitExpr('s8', e),
          rel: (e) => this.emitExpr('rel', e), high: (e) => this.emitExpr('high', e), const: (e) => this.constant(e),
        }, (t) => this.parse(t), fail);
      } catch (x) {
        // 오류가 난 명령도 자리는 남겨 뒤쪽 줄 번호와 주소가 밀리지 않게 한다
        if (this.sec && this.sec.data.length === start && s.size === at && this.isRom(this.sec)) this.byte(0);
        throw x;
      }
    }

    // NAME EQU / = / EQUS / RB / RW
    assign(text, redef) {
      const m = /^([A-Za-z_.][\w#@.]*)\s*(EQUS|EQU|SET|RB|RW|RL|[-+*/%&|^]=|<<=|>>=|=)(?![\w=])\s*([\s\S]*)$/i.exec(text);
      if (!m) return false;
      const name = this.resolveName(m[1]), op = m[2].toUpperCase(), rest = m[3].trim();
      if (op === 'EQUS') { this.define(name, { t: 'equs', v: this.str(this.parse(rest)) }, redef); this.hasEqus = true; }
      else if (op === 'EQU') this.define(name, { t: 'equ', v: this.constant(rest) }, redef);
      else if (op[0] === 'R') {
        const n = rest ? this.constant(rest) : 1;
        this.define(name, { t: 'equ', v: this.rs }, redef);
        this.rs += n * { RB: 1, RW: 2, RL: 4 }[op];
      } else {
        const old = this.syms.get(name);
        if (old && old.t !== 'var') fail(`변수가 아닌 심볼에는 =를 쓸 수 없어요: ${name}`);
        let v = this.constant(rest);
        if (op.length > 1 && op !== 'SET') { if (!old) fail(`정의되지 않은 변수예요: ${name}`); v = binop(op.slice(0, -1), old.v, v, fail); }
        this.define(name, { t: 'var', v }, true);
      }
      return true;
    }

    directive(d, rest, word) {
      switch (d) {
        case 'SECTION': this.section(rest); return true;
        case 'PUSHS': this.secStack.push([this.sec, this.scope, this.load]); this.load = null; if (rest) this.section(rest); return true;
        case 'POPS': { const t = this.secStack.pop(); if (!t) fail('POPS에 맞는 PUSHS가 없어요'); [this.sec, this.scope, this.load] = t; return true; }
        case 'LOAD': {
          if (this.load) fail('LOAD는 겹칠 수 없어요');
          if (!this.sec || !this.isRom(this.sec)) fail('LOAD는 ROM 섹션 안에서만 쓸 수 있어요');
          const s = this.declare(rest);
          if (this.isRom(s)) fail('LOAD 대상은 RAM이어야 해요');
          this.load = s; return true;
        }
        case 'ENDL': if (!this.load) fail('ENDL에 맞는 LOAD가 없어요'); this.load = null; return true;
        case 'DB': this.data(rest, 'u8'); return true;
        case 'DW': this.data(rest, 'u16'); return true;
        case 'DL': this.data(rest, 'u32'); return true;
        case 'DS': this.space(rest); return true;
        case 'ALIGN': this.alignTo(rest); return true;
        case 'UNION': { const s = this.symSec(); if (this.isRom(s)) fail('UNION은 RAM 섹션에서만 쓸 수 있어요'); this.union.push({ start: s.size, end: s.size }); return true; }
        case 'NEXTU': case 'ENDU': {
          const u = this.union[this.union.length - 1]; if (!u) fail(`${d}에 맞는 UNION이 없어요`);
          const s = this.symSec(); u.end = Math.max(u.end, s.size);
          s.size = d === 'NEXTU' ? u.start : u.end; if (d === 'ENDU') this.union.pop(); return true;
        }
        case 'DEF': case 'REDEF': if (!this.assign(rest, d === 'REDEF')) fail(`${d} 문법: DEF 이름 EQU 값`); return true;
        case 'PURGE': for (const n of splitArgs(rest)) if (!this.syms.delete(this.resolveName(n)) && !this.macros.delete(n)) fail(`정의되지 않은 심볼이에요: ${n}`); return true;
        case 'EXPORT': case 'GLOBAL': return true;
        case 'OPT': { // g만 지원: OPT g.123
          const g = /^g(\S{4})$/.exec(rest); if (!g) fail(`지원하지 않는 옵션이에요: ${rest}`);
          ASM.gfxChars = g[1]; return true;
        }
        case 'RSRESET': this.rs = 0; return true;
        case 'RSSET': this.rs = this.constant(rest); return true;
        case 'NEWCHARMAP': {
          const [n, base] = splitArgs(rest);
          if (this.charmaps[n]) fail(`이미 있는 문자표예요: ${n}`);
          this.charmaps[n] = new Map(base ? this.charmaps[base] : []); this.useCharmap(n); return true;
        }
        case 'SETCHARMAP': if (!this.charmaps[rest]) fail(`없는 문자표예요: ${rest}`); this.useCharmap(rest); return true;
        case 'PUSHC': this.mapStack.push(this.charmap); if (rest) this.directive('SETCHARMAP', rest); return true;
        case 'POPC': { const c = this.mapStack.pop(); if (!c) fail('POPC에 맞는 PUSHC가 없어요'); this.charmap = c; this.measureCharmap(); return true; }
        case 'CHARMAP': {
          const a = splitArgs(rest); if (a.length < 2) fail('CHARMAP 문법: CHARMAP "문자", 값');
          this.charmap.set(this.str(this.parse(a[0])), a.slice(1).map((x) => this.constant(x) & 255)); this.measureCharmap(); return true;
        }
        case 'INCLUDE': {
          const n = this.path(this.str(this.parse(rest))), t = this.files(n);
          if (t === undefined) fail(`파일을 찾을 수 없어요: ${n}`);
          this.run(toLines(typeof t === 'string' ? t : new TextDecoder().decode(t), n), { kind: 'file', name: n, uid: ++this.uid }); return true;
        }
        case 'INCBIN': {
          const a = splitArgs(rest), n = this.path(this.str(this.parse(a[0]))); let b = this.files(n);
          if (b === undefined) fail(`파일을 찾을 수 없어요: ${n}`);
          if (typeof b === 'string') b = new TextEncoder().encode(b);
          const from = a[1] ? this.constant(a[1]) : 0, len = a[2] ? this.constant(a[2]) : b.length - from;
          if (from < 0 || len < 0 || from + len > b.length) fail(`INCBIN 범위가 파일(${b.length}바이트)을 벗어났어요`);
          for (let i = 0; i < len; i++) this.byte(b[from + i]);
          return true;
        }
        case 'SHIFT': { const f = this.macroFrame(); if (!f) fail('SHIFT는 매크로 안에서만 쓸 수 있어요'); f.shift += rest ? this.constant(rest) : 1; return true; }
        case 'BREAK': { let f = this.frame; while (f && f.kind === 'macro') f = f.parent; if (!f || f.kind !== 'rept') fail('BREAK는 REPT/FOR 안에서만 쓸 수 있어요'); throw new Break(); }
        case 'ASSERT': case 'STATIC_ASSERT': {
          const a = splitArgs(rest).filter((x, i) => !(i === 0 && /^(WARN|FAIL|FATAL)$/i.test(x)));
          const e = this.parse(a[0]), msg = a[1] ? this.str(this.parse(a[1])) : `ASSERT 실패: ${a[0]}`;
          try { if (!this.num(e)) fail(msg); } catch (x) { if (!(x instanceof Unresolved)) throw x; this.asserts.push({ e, msg, loc: this.loc() }); }
          return true;
        }
        case 'FAIL': case 'FATAL': fail(rest ? this.str(this.parse(rest)) : 'FAIL'); return true;
        case 'WARN': this.warnings.push({ ...this.loc(), message: rest ? this.str(this.parse(rest)) : 'WARN' }); return true;
        case 'PRINT': case 'PRINTLN':
          this.prints.push(splitArgs(rest).map((x) => { const e = this.parse(x); try { return this.str(e); } catch { return hex(this.constant(e), 1); } }).join('') + (d === 'PRINTLN' ? '\n' : ''));
          return true;
        case 'ENDM': case 'ENDR': fail(`${d}에 맞는 시작이 없어요`); return true;
      }
      return false;
    }
    useCharmap(n) { this.charmap = this.charmaps[n]; this.measureCharmap(); }
    measureCharmap() { this.charmapLongest = Math.max(1, ...[...this.charmap.keys()].map((k) => k.length)); }
    path(n) { // INCLUDE하는 파일의 폴더 기준, 없으면 최상위 기준
      const dir = this.line.file.includes('/') ? this.line.file.replace(/\/[^/]*$/, '/') : '';
      const norm = (p) => { const o = []; for (const q of p.split('/')) if (q === '..' && o.length && o[o.length - 1] !== '..') o.pop(); else if (q && q !== '.') o.push(q); return o.join('/'); };
      return this.files(norm(dir + n)) !== undefined ? norm(dir + n) : norm(n);
    }
    data(rest, kind) {
      const a = splitArgs(rest), size = { u8: 1, u16: 2, u32: 4 }[kind];
      if (!a.length) { this.reserve(size); return; }
      if (!this.isRom(this.sec || this.symSec())) fail(`${this.symSec().type} 섹션에는 값을 넣을 수 없어요. ds나 인자 없는 db를 쓰세요`);
      for (const x of a) {
        const e = this.parse(x);
        let s = null;
        if (e.t === 'str' || e.t === 'call' || e.t === 'sym') { try { s = this.str(e); } catch (err) { if (!(err instanceof AsmError)) throw err; } }
        if (s !== null) for (const b of this.encodeStr(s)) { this.byte(b); for (let k = 1; k < size; k++) this.byte(0); }
        else this.emitExpr(kind, e);
      }
    }
    space(rest) {
      const a = splitArgs(rest); if (!a.length) fail('ds에는 크기가 필요해요');
      const al = /^ALIGN\s*\[(.+)\]$/i.exec(a[0]);
      const n = al ? this.padding(al[1]) : this.constant(a[0]);
      if (a.length === 1) { this.reserve(n); return; }
      if (n < 0) fail(`크기가 음수예요: ${n}`);
      const fill = a.slice(1).map((x) => this.parse(x));
      for (let i = 0; i < n; i++) this.emitExpr('u8', fill[i % fill.length]);
    }
    padding(args) {
      const [bits, off = 0] = splitArgs(args).map((x) => this.constant(x)), s = this.symSec(), size = 1 << bits;
      if (s.addr === null && s.align < bits) { if (s.size) fail(`섹션을 먼저 ALIGN[${bits}] 이상으로 선언해야 해요`); s.align = bits; s.alignOff = off; }
      return (((off - ((s.addr === null ? s.alignOff : s.addr) + s.size)) % size) + size) % size;
    }
    alignTo(rest) { const n = this.padding(rest); if (n) fail(`정렬이 맞지 않아요: ${n}바이트 모자라요 (ds ALIGN[..]로 채우세요)`); }

    // ---- 링크
    link() {
      this.linking = true;
      const used = new Map(); // "종류:뱅크" → [시작, 끝, 섹션][]
      const spans = (s, b) => { const k = s.type + ':' + b; if (!used.has(k)) used.set(k, []); return used.get(k); };
      const fits = (s, b, at) => {
        const hi = REGIONS[s.type][1];
        return at + s.size <= hi && spans(s, b).every(([x, y]) => at + s.size <= x || at >= y || !s.size);
      };
      const place = (s, b, at) => { s.bank = b; s.addr = at; if (s.size) spans(s, b).push([at, at + s.size, s]); };
      const all = [...this.sections.values()];
      const banks = (s) => { const [, , lo, hi] = REGIONS[s.type]; return s.bank !== null ? [s.bank] : Array.from({ length: hi - lo + 1 }, (_, i) => lo + i); };
      const rank = (s) => (s.addr !== null ? 0 : s.align ? 1 : 2);
      all.sort((x, y) => rank(x) - rank(y) || y.size - x.size);
      for (const s of all) {
        const [lo, hi] = REGIONS[s.type];
        let done = false;
        for (const b of banks(s)) {
          if (s.addr !== null) { if (fits(s, b, s.addr)) { place(s, b, s.addr); done = true; } }
          else {
            const size = 1 << s.align;
            const cands = [lo, ...spans(s, b).map(([, y]) => y)].map((x) => { const r = (((s.alignOff - x) % size) + size) % size; return x + r; }).sort((x, y) => x - y);
            const at = cands.find((x) => fits(s, b, x));
            if (at !== undefined) { place(s, b, at); done = true; }
          }
          if (done) break;
        }
        if (!done) this.report(`섹션 "${s.name}"(${s.size}바이트)을 ${s.type}에 배치할 수 없어요: ` + (s.addr !== null ? `${hex(s.addr)}에서 다른 섹션과 겹치거나 영역(${hex(hi - 1)}까지)을 넘어요` : '남은 자리가 모자라요'), s.loc);
      }
      if (this.errors.length) return null;
      const late = (loc, fn) => { try { fn(); } catch (x) { if (x instanceof Unresolved) this.report(`정의되지 않은 심볼이에요: ${x.sym}`, loc); else if (x instanceof AsmError) this.report(x.message, loc); else throw x; } };
      for (const p of this.patches) late(p.loc, () => {
        const v = this.patchValue(p), n = p.kind === 'u16' ? 2 : p.kind === 'u32' ? 4 : 1;
        for (let i = 0; i < n; i++) p.sec.data[p.off + i] = (v >> (8 * i)) & 255;
      });
      for (const a of this.asserts) late(a.loc, () => { if (!this.num(a.e)) fail(a.msg); });
      if (this.errors.length) return null;

      let top = 1;
      for (const s of all) if (s.type === 'ROMX') top = Math.max(top, s.bank);
      let nb = 2; while (nb <= top) nb *= 2;
      const rom = new Uint8Array(nb * 0x4000);
      for (const s of all) if (this.isRom(s)) rom.set(s.data, s.type === 'ROM0' ? s.addr : (s.bank - 1) * 0x4000 + s.addr);
      fixHeader(rom);
      return rom;
    }

    symbolList() {
      const out = [];
      for (const [name, s] of this.syms) if (s.t === 'label' && !s.anon && s.sec.addr !== null) out.push({ name, bank: s.sec.bank, addr: s.sec.addr + s.off });
      return out.sort((a, b) => a.bank - b.bank || a.addr - b.addr || (a.name < b.name ? -1 : 1));
    }
  }

  // ROM 크기, 헤더 체크섬($014D), 전체 체크섬($014E-$014F)
  function fixHeader(rom) {
    rom[0x148] = Math.log2(rom.length / 0x8000);
    let h = 0;
    for (let i = 0x134; i <= 0x14c; i++) h = (h - rom[i] - 1) & 255;
    rom[0x14d] = h;
    let g = 0;
    for (let i = 0; i < rom.length; i++) if (i !== 0x14e && i !== 0x14f) g = (g + rom[i]) & 0xffff;
    rom[0x14e] = g >> 8; rom[0x14f] = g & 255;
  }

  // files: 이름 → 문자열/Uint8Array 객체, 또는 (이름) => 내용 함수
  function assemble({ files, main, defines }) {
    const get = typeof files === 'function' ? files : (n) => (Object.prototype.hasOwnProperty.call(files, n) ? files[n] : undefined);
    const a = new Assembler({ files: get, defines });
    a.patches = [];
    ASM.gfxChars = '0123';
    const src = get(main);
    let rom = null;
    if (src === undefined) a.errors.push({ file: main, line: 0, trace: [], message: '파일을 찾을 수 없어요' });
    else {
      a.run(toLines(src, main), { kind: 'file', name: main, uid: 0 });
      if (a.load) a.report('LOAD를 닫는 ENDL이 없어요', a.load.loc);
      if (!a.errors.length && !a.sections.size) a.errors.push({ file: main, line: 1, trace: [], message: 'SECTION이 하나도 없어요' });
      if (!a.errors.length) rom = a.link();
    }
    const symbols = rom ? a.symbolList() : [];
    return {
      ok: !!rom, rom, errors: a.errors, warnings: a.warnings, prints: a.prints.join(''), symbols,
      sym: symbols.map((s) => `${s.bank.toString(16).padStart(2, '0')}:${s.addr.toString(16).padStart(4, '0')} ${s.name}`).join('\n') + '\n',
      sections: [...a.sections.values()].map((s) => ({ name: s.name, type: s.type, bank: s.bank, addr: s.addr, size: s.size })),
      lines: rom ? a.lineMap.map((l) => ({ bank: l.sec.bank, addr: l.sec.addr + l.off, file: l.file, line: l.line })) : [],
      stats: a.stats,
    };
  }
  ASM.formatError = (e) => `${e.file}:${e.line}: 오류: ${e.message}` + e.trace.map((t) => `\n    매크로 ${t} 안에서`).join('');
  ASM.assemble = assemble;
  ASM.fixHeader = fixHeader;
})(globalThis);
