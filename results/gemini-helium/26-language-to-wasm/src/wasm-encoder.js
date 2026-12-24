'use strict';

// Hand-written WebAssembly binary encoder + synchronized WAT text emitter.
// Zero external dependencies (no LLVM, Binaryen, or wabt).

const VALTYPE = {
  i32: 0x7f,
  i64: 0x7e,
  f32: 0x7d,
  f64: 0x7c,
  funcref: 0x70,
  void: 0x40,
};

const VALTYPE_NAME = {
  0x7f: 'i32',
  0x7e: 'i64',
  0x7d: 'f32',
  0x7c: 'f64',
  0x40: 'void',
};

const SEC = {
  custom: 0,
  type: 1,
  import: 2,
  function: 3,
  table: 4,
  memory: 5,
  global: 6,
  export: 7,
  start: 8,
  element: 9,
  code: 10,
  data: 11,
};

const OP = {
  unreachable: 0x00,
  nop: 0x01,
  block: 0x02,
  loop: 0x03,
  if: 0x04,
  else: 0x05,
  end: 0x0b,
  br: 0x0c,
  br_if: 0x0d,
  return: 0x0f,
  call: 0x10,
  call_indirect: 0x11,
  drop: 0x1a,
  select: 0x1b,
  local_get: 0x20,
  local_set: 0x21,
  local_tee: 0x22,
  global_get: 0x23,
  global_set: 0x24,
  i32_load: 0x28,
  f64_load: 0x2b,
  i32_load8_u: 0x2d,
  i32_store: 0x36,
  f64_store: 0x39,
  i32_store8: 0x3a,
  memory_size: 0x3f,
  memory_grow: 0x40,
  i32_const: 0x41,
  f64_const: 0x44,
  i32_eqz: 0x45,
  i32_eq: 0x46,
  i32_ne: 0x47,
  i32_lt_s: 0x48,
  i32_lt_u: 0x49,
  i32_gt_s: 0x4a,
  i32_gt_u: 0x4b,
  i32_le_s: 0x4c,
  i32_le_u: 0x4d,
  i32_ge_s: 0x4e,
  i32_ge_u: 0x4f,
  f64_eq: 0x61,
  f64_ne: 0x62,
  f64_lt: 0x63,
  f64_gt: 0x64,
  f64_le: 0x65,
  f64_ge: 0x66,
  i32_add: 0x6a,
  i32_sub: 0x6b,
  i32_mul: 0x6c,
  i32_div_s: 0x6d,
  i32_rem_s: 0x6f,
  i32_and: 0x71,
  i32_or: 0x72,
  i32_xor: 0x73,
  i32_shl: 0x74,
  i32_shr_s: 0x75,
  i32_shr_u: 0x76,
  f64_abs: 0x99,
  f64_neg: 0x9a,
  f64_ceil: 0x9b,
  f64_floor: 0x9c,
  f64_trunc: 0x9d,
  f64_sqrt: 0x9f,
  f64_add: 0xa0,
  f64_sub: 0xa1,
  f64_mul: 0xa2,
  f64_div: 0xa3,
  f64_min: 0xa4,
  f64_max: 0xa5,
  f64_convert_i32_s: 0xb7,
};

function encodeU32(val) {
  let n = val >>> 0;
  const out = [];
  do {
    let byte = n & 0x7f;
    n >>>= 7;
    if (n !== 0) byte |= 0x80;
    out.push(byte);
  } while (n !== 0);
  return out;
}

function encodeI32(val) {
  let n = val | 0;
  const out = [];
  let more = true;
  while (more) {
    let byte = n & 0x7f;
    n >>= 7;
    if ((n === 0 && (byte & 0x40) === 0) || (n === -1 && (byte & 0x40) !== 0)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
  return out;
}

const _f64Buf = new ArrayBuffer(8);
const _f64View = new DataView(_f64Buf);

function encodeF64(val) {
  _f64View.setFloat64(0, val, true);
  return [
    _f64View.getUint8(0),
    _f64View.getUint8(1),
    _f64View.getUint8(2),
    _f64View.getUint8(3),
    _f64View.getUint8(4),
    _f64View.getUint8(5),
    _f64View.getUint8(6),
    _f64View.getUint8(7),
  ];
}

function encodeUtf8(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(str));
  }
  // Fallback UTF-8 encoder
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i);
      const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return out;
}

function encodeName(str) {
  const bytes = encodeUtf8(str);
  return encodeU32(bytes.length).concat(bytes);
}

function encodeVec(items) {
  const out = encodeU32(items.length);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (Array.isArray(it)) {
      for (let j = 0; j < it.length; j++) out.push(it[j]);
    } else {
      out.push(it);
    }
  }
  return out;
}

function encodeSection(id, content) {
  return [id].concat(encodeU32(content.length), content);
}

function bytesFrom(arr) {
  return new Uint8Array(arr);
}

class FuncBuilder {
  constructor(moduleBuilder, name, params, results, sourceLine) {
    this.mod = moduleBuilder;
    this.name = name;
    this.params = params;   // array of VALTYPE bytes
    this.results = results; // array of VALTYPE bytes
    this.locals = [];       // non-param local VALTYPE bytes
    this.localNames = [];
    this.code = [];
    this.wat = [];          // array of { text, sourceLine, irLine, offset }
    this.depth = 1;
    this.curSourceLine = sourceLine || 0;
    this.curIrLine = -1;
    this.isRuntime = false;
  }

  setLoc(sourceLine, irLine) {
    if (sourceLine != null) this.curSourceLine = sourceLine;
    if (irLine != null) this.curIrLine = irLine;
  }

  addLocal(valtype, name) {
    const idx = this.params.length + this.locals.length;
    this.locals.push(valtype);
    this.localNames.push(name || `l${idx}`);
    return idx;
  }

  _wat(text, indentDeltaBefore = 0, indentDeltaAfter = 0) {
    if (this.mod.skipWat) return;
    const d = Math.max(0, this.depth + indentDeltaBefore);
    this.wat.push({
      text: '  '.repeat(d) + text,
      sourceLine: this.curSourceLine,
      irLine: this.curIrLine,
      offset: this.code.length,
    });
    this.depth = Math.max(0, this.depth + indentDeltaBefore + indentDeltaAfter);
  }

  _push(bytes) {
    for (let i = 0; i < bytes.length; i++) this.code.push(bytes[i]);
  }

  _bt(bt) {
    return bt === VALTYPE.void ? '' : ` (result ${VALTYPE_NAME[bt] || 'i32'})`;
  }

  block(bt = VALTYPE.void) {
    this._wat(`block${this._bt(bt)}`, 0, 1);
    this.code.push(OP.block, bt);
  }

  loop(bt = VALTYPE.void) {
    this._wat(`loop${this._bt(bt)}`, 0, 1);
    this.code.push(OP.loop, bt);
  }

  if_(bt = VALTYPE.void) {
    this._wat(`if${this._bt(bt)}`, 0, 1);
    this.code.push(OP.if, bt);
  }

  else_() {
    this._wat('else', -1, 1);
    this.code.push(OP.else);
  }

  end() {
    this._wat('end', -1, 0);
    this.code.push(OP.end);
  }

  br(depth) {
    this._wat(`br ${depth}`);
    this.code.push(OP.br);
    this._push(encodeU32(depth));
  }

  br_if(depth) {
    this._wat(`br_if ${depth}`);
    this.code.push(OP.br_if);
    this._push(encodeU32(depth));
  }

  return_() {
    this._wat('return');
    this.code.push(OP.return);
  }

  unreachable() {
    this._wat('unreachable');
    this.code.push(OP.unreachable);
  }

  nop() {
    this._wat('nop');
    this.code.push(OP.nop);
  }

  drop() {
    this._wat('drop');
    this.code.push(OP.drop);
  }

  select() {
    this._wat('select');
    this.code.push(OP.select);
  }

  call(funcIdx) {
    const fnName = this.mod.getFuncName(funcIdx);
    this._wat(`call $${fnName}`);
    this.code.push(OP.call);
    this._push(encodeU32(funcIdx));
  }

  call_indirect(typeIdx) {
    this._wat(`call_indirect (type ${typeIdx})`);
    this.code.push(OP.call_indirect);
    this._push(encodeU32(typeIdx));
    this.code.push(0x00); // table 0
  }

  local_get(idx) {
    this._wat(`local.get ${idx}`);
    this.code.push(OP.local_get);
    this._push(encodeU32(idx));
  }

  local_set(idx) {
    this._wat(`local.set ${idx}`);
    this.code.push(OP.local_set);
    this._push(encodeU32(idx));
  }

  local_tee(idx) {
    this._wat(`local.tee ${idx}`);
    this.code.push(OP.local_tee);
    this._push(encodeU32(idx));
  }

  global_get(idx) {
    const g = this.mod.globals[idx];
    this._wat(`global.get $${g ? g.name : idx}`);
    this.code.push(OP.global_get);
    this._push(encodeU32(idx));
  }

  global_set(idx) {
    const g = this.mod.globals[idx];
    this._wat(`global.set $${g ? g.name : idx}`);
    this.code.push(OP.global_set);
    this._push(encodeU32(idx));
  }

  i32_const(v) {
    const iv = v | 0;
    this._wat(`i32.const ${iv}`);
    this.code.push(OP.i32_const);
    this._push(encodeI32(iv));
  }

  f64_const(v) {
    this._wat(`f64.const ${Object.is(v, -0) ? '-0' : v}`);
    this.code.push(OP.f64_const);
    this._push(encodeF64(v));
  }

  i32_load(offset = 0, align = 2) {
    this._wat(offset ? `i32.load offset=${offset}` : 'i32.load');
    this.code.push(OP.i32_load);
    this._push(encodeU32(align));
    this._push(encodeU32(offset));
  }

  i32_load8_u(offset = 0) {
    this._wat(offset ? `i32.load8_u offset=${offset}` : 'i32.load8_u');
    this.code.push(OP.i32_load8_u, 0x00);
    this._push(encodeU32(offset));
  }

  f64_load(offset = 0, align = 3) {
    this._wat(offset ? `f64.load offset=${offset}` : 'f64.load');
    this.code.push(OP.f64_load);
    this._push(encodeU32(align));
    this._push(encodeU32(offset));
  }

  i32_store(offset = 0, align = 2) {
    this._wat(offset ? `i32.store offset=${offset}` : 'i32.store');
    this.code.push(OP.i32_store);
    this._push(encodeU32(align));
    this._push(encodeU32(offset));
  }

  i32_store8(offset = 0) {
    this._wat(offset ? `i32.store8 offset=${offset}` : 'i32.store8');
    this.code.push(OP.i32_store8, 0x00);
    this._push(encodeU32(offset));
  }

  f64_store(offset = 0, align = 3) {
    this._wat(offset ? `f64.store offset=${offset}` : 'f64.store');
    this.code.push(OP.f64_store);
    this._push(encodeU32(align));
    this._push(encodeU32(offset));
  }

  memory_size() {
    this._wat('memory.size');
    this.code.push(OP.memory_size, 0x00);
  }

  memory_grow() {
    this._wat('memory.grow');
    this.code.push(OP.memory_grow, 0x00);
  }

  memory_fill() {
    this._wat('memory.fill');
    this.code.push(0xfc);
    this._push(encodeU32(11));
    this.code.push(0x00);
  }

  memory_copy() {
    this._wat('memory.copy');
    this.code.push(0xfc);
    this._push(encodeU32(10));
    this.code.push(0x00, 0x00);
  }

  i32_trunc_sat_f64_s() {
    this._wat('i32.trunc_sat_f64_s');
    this.code.push(0xfc);
    this._push(encodeU32(2));
  }

  op(name, opcode) {
    this._wat(name);
    this.code.push(opcode);
  }

  encodeBody() {
    // Run-length encode locals
    const localRuns = [];
    for (let i = 0; i < this.locals.length; i++) {
      const vt = this.locals[i];
      if (localRuns.length > 0 && localRuns[localRuns.length - 1].type === vt) {
        localRuns[localRuns.length - 1].count++;
      } else {
        localRuns.push({ count: 1, type: vt });
      }
    }
    const localsBytes = encodeVec(localRuns.map((r) => encodeU32(r.count).concat([r.type])));
    const body = localsBytes.concat(this.code, [OP.end]);
    return encodeU32(body.length).concat(body);
  }
}

class ModuleBuilder {
  constructor(opts = {}) {
    this.types = [];
    this.typeMap = new Map();
    this.imports = [];
    this.funcs = [];
    this.globals = [];
    this.exports = [];
    this.tableFuncs = [];
    this.dataSegs = [];
    this.initialPages = opts.initialPages || 4;
    this.skipWat = !!opts.skipWat;
  }

  internType(params, results) {
    const key = `${params.join(',')}->${results.join(',')}`;
    if (this.typeMap.has(key)) return this.typeMap.get(key);
    const idx = this.types.length;
    this.types.push({ params, results });
    this.typeMap.set(key, idx);
    return idx;
  }

  addImport(moduleName, fieldName, params, results) {
    const typeIdx = this.internType(params, results);
    const funcIdx = this.imports.length;
    this.imports.push({ moduleName, fieldName, typeIdx, params, results, name: `${moduleName}.${fieldName}` });
    return funcIdx;
  }

  addFunc(name, params, results, sourceLine) {
    const typeIdx = this.internType(params, results);
    const funcIdx = this.imports.length + this.funcs.length;
    const fb = new FuncBuilder(this, name, params, results, sourceLine);
    this.funcs.push({ idx: funcIdx, name, typeIdx, builder: fb });
    return { idx: funcIdx, builder: fb };
  }

  getFuncName(idx) {
    if (idx < this.imports.length) return this.imports[idx].name;
    const f = this.funcs[idx - this.imports.length];
    return f ? f.name : `f${idx}`;
  }

  addGlobal(name, valtype, mutable, initVal) {
    const idx = this.globals.length;
    this.globals.push({ name, valtype, mutable, initVal });
    return idx;
  }

  addExport(name, kind, index) {
    // kind: 0=func, 1=table, 2=memory, 3=global
    this.exports.push({ name, kind, index });
  }

  addTableFunc(funcIdx) {
    const slot = this.tableFuncs.length;
    this.tableFuncs.push(funcIdx);
    return slot;
  }

  addData(offset, bytes) {
    this.dataSegs.push({ offset, bytes });
  }

  emit() {
    const out = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];

    // Section 1: Type
    if (this.types.length > 0) {
      const items = this.types.map((t) =>
        [0x60].concat(encodeVec(t.params), encodeVec(t.results)),
      );
      out.push(...encodeSection(SEC.type, encodeVec(items)));
    }

    // Section 2: Import
    if (this.imports.length > 0) {
      const items = this.imports.map((im) =>
        encodeName(im.moduleName).concat(encodeName(im.fieldName), [0x00], encodeU32(im.typeIdx)),
      );
      out.push(...encodeSection(SEC.import, encodeVec(items)));
    }

    // Section 3: Function
    if (this.funcs.length > 0) {
      const items = this.funcs.map((f) => encodeU32(f.typeIdx));
      out.push(...encodeSection(SEC.function, encodeVec(items)));
    }

    // Section 4: Table
    if (this.tableFuncs.length > 0) {
      const tableEntry = [VALTYPE.funcref, 0x00].concat(encodeU32(this.tableFuncs.length));
      out.push(...encodeSection(SEC.table, encodeVec([tableEntry])));
    }

    // Section 5: Memory
    const memEntry = [0x00].concat(encodeU32(this.initialPages));
    out.push(...encodeSection(SEC.memory, encodeVec([memEntry])));

    // Section 6: Global
    if (this.globals.length > 0) {
      const items = this.globals.map((g) => {
        const init = g.valtype === VALTYPE.f64
          ? [OP.f64_const].concat(encodeF64(g.initVal || 0), [OP.end])
          : [OP.i32_const].concat(encodeI32(g.initVal || 0), [OP.end]);
        return [g.valtype, g.mutable ? 0x01 : 0x00].concat(init);
      });
      out.push(...encodeSection(SEC.global, encodeVec(items)));
    }

    // Section 7: Export
    if (this.exports.length > 0) {
      const items = this.exports.map((ex) =>
        encodeName(ex.name).concat([ex.kind], encodeU32(ex.index)),
      );
      out.push(...encodeSection(SEC.export, encodeVec(items)));
    }

    // Section 9: Element
    if (this.tableFuncs.length > 0) {
      const seg = [0x00, OP.i32_const]
        .concat(encodeI32(0), [OP.end], encodeVec(this.tableFuncs.map((fi) => encodeU32(fi))));
      out.push(...encodeSection(SEC.element, encodeVec([seg])));
    }

    // Section 10: Code
    if (this.funcs.length > 0) {
      const items = this.funcs.map((f) => f.builder.encodeBody());
      out.push(...encodeSection(SEC.code, encodeVec(items)));
    }

    // Section 11: Data
    if (this.dataSegs.length > 0) {
      const items = this.dataSegs.map((d) =>
        [0x00, OP.i32_const]
          .concat(encodeI32(d.offset), [OP.end], encodeU32(d.bytes.length), d.bytes),
      );
      out.push(...encodeSection(SEC.data, encodeVec(items)));
    }

    // Custom section: name (function names for clear DevTools/V8 stack traces)
    if (!this.skipWat && this.funcs.length + this.imports.length > 0) {
      const namePairs = [];
      for (let i = 0; i < this.imports.length; i++) {
        namePairs.push(encodeU32(i).concat(encodeName(this.imports[i].name)));
      }
      for (let i = 0; i < this.funcs.length; i++) {
        namePairs.push(encodeU32(this.funcs[i].idx).concat(encodeName(this.funcs[i].name)));
      }
      const subPayload = encodeVec(namePairs);
      const nameSection = encodeName('name').concat([0x01], encodeU32(subPayload.length), subPayload);
      out.push(...encodeSection(SEC.custom, nameSection));
    }

    return bytesFrom(out);
  }

  buildWat() {
    if (this.skipWat) return [];
    const lines = [];
    const push = (text, sourceLine = 0, irLine = -1) => {
      lines.push({ text, sourceLine, irLine });
    };

    push('(module');
    for (const im of this.imports) {
      const ps = im.params.map((t) => `(param ${VALTYPE_NAME[t]})`).join(' ');
      const rs = im.results.map((t) => `(result ${VALTYPE_NAME[t]})`).join(' ');
      const sig = [ps, rs].filter(Boolean).join(' ');
      push(`  (import "${im.moduleName}" "${im.fieldName}" (func $${im.name}${sig ? ' ' + sig : ''}))`);
    }
    push(`  (memory (export "memory") ${this.initialPages})`);
    if (this.tableFuncs.length > 0) {
      push(`  (table ${this.tableFuncs.length} funcref)`);
    }
    for (const g of this.globals) {
      const vt = VALTYPE_NAME[g.valtype];
      const ty = g.mutable ? `(mut ${vt})` : vt;
      const init = vt === 'f64' ? `(f64.const ${g.initVal || 0})` : `(i32.const ${g.initVal || 0})`;
      push(`  (global $${g.name} ${ty} ${init})`);
    }
    for (const f of this.funcs) {
      const fb = f.builder;
      if (fb.isRuntime) {
        const ps = fb.params.map((t) => `(param ${VALTYPE_NAME[t]})`).join(' ');
        const rs = fb.results.map((t) => `(result ${VALTYPE_NAME[t]})`).join(' ');
        const sig = [ps, rs].filter(Boolean).join(' ');
        push(`  (func $${f.name}${sig ? ' ' + sig : ''} ;; runtime (${fb.code.length} B)`);
        continue;
      }
      const ps = fb.params.map((t, idx) => `(param $p${idx} ${VALTYPE_NAME[t]})`).join(' ');
      const rs = fb.results.map((t) => `(result ${VALTYPE_NAME[t]})`).join(' ');
      const sig = [ps, rs].filter(Boolean).join(' ');
      const exp = this.exports.find((e) => e.kind === 0 && e.index === f.idx);
      const expStr = exp ? ` (export "${exp.name}")` : '';
      push(`  (func $${f.name}${expStr}${sig ? ' ' + sig : ''}`, fb.curSourceLine || 0, -1);
      if (fb.locals.length > 0) {
        const ls = fb.locals.map((t, idx) => `(local $${fb.localNames[idx]} ${VALTYPE_NAME[t]})`).join(' ');
        push(`    ${ls}`, fb.curSourceLine || 0, -1);
      }
      for (const w of fb.wat) {
        push(`  ${w.text}`, w.sourceLine, w.irLine);
      }
      push('  )', fb.curSourceLine || 0, -1);
    }
    push(')');
    return lines;
  }
}

module.exports = {
  VALTYPE,
  VALTYPE_NAME,
  OP,
  ModuleBuilder,
  FuncBuilder,
  encodeU32,
  encodeI32,
  encodeF64,
  encodeUtf8,
};
