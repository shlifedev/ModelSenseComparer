'use strict';

const {
  T_INT,
  T_FLOAT,
  T_BOOL,
  T_STR,
  T_UNIT,
  tArray,
  tStruct,
  tEnum,
  tFn,
  typeKey,
  isRefType,
  wasmTypeOf,
  byteSizeOf,
} = require('./types');

// Fixed descriptor IDs shared with codegen.js
const DESC = {
  SCALAR_LEAF: 0,
  ARR_HEADER: 1,
  ARR_BUF_REF: 2,
  CLOSURE: 3,
  CELL_REF: 4,
};

function alignTo(off, align) {
  return (off + align - 1) & ~(align - 1);
}

function computeFieldLayout(fields, startOffset = 0) {
  let off = startOffset;
  const layout = [];
  const ptrOffsets = [];
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const sz = byteSizeOf(f.type);
    const al = sz >= 8 ? 8 : 4;
    if (sz > 0) {
      off = alignTo(off, al);
      layout.push({
        name: f.name != null ? f.name : `_${i}`,
        type: f.type,
        offset: off,
        size: sz,
        isRef: isRefType(f.type),
      });
      if (isRefType(f.type)) ptrOffsets.push(off);
      off += sz;
    } else {
      layout.push({
        name: f.name != null ? f.name : `_${i}`,
        type: f.type,
        offset: 0,
        size: 0,
        isRef: false,
      });
    }
  }
  const totalSize = Math.max(8, alignTo(off, 8));
  return { fields: layout, ptrOffsets, size: totalSize };
}

function lowerProgram(checked) {
  const descriptors = [
    { id: DESC.SCALAR_LEAF, kind: 0, ptrOffsets: [], label: 'scalar_leaf' },
    { id: DESC.ARR_HEADER, kind: 4, ptrOffsets: [8], label: 'arr_header' },
    { id: DESC.ARR_BUF_REF, kind: 3, ptrOffsets: [], label: 'arr_buf_ref' },
    { id: DESC.CLOSURE, kind: 4, ptrOffsets: [4], label: 'closure' },
    { id: DESC.CELL_REF, kind: 4, ptrOffsets: [0], label: 'cell_ref' },
  ];

  function addDescriptor(kind, ptrOffsets, label) {
    const id = descriptors.length;
    descriptors.push({ id, kind, ptrOffsets, label });
    return id;
  }

  // Compute layouts for all monomorphized structs & enums
  const structLayouts = new Map(); // typeKey -> { size, fields, descId }
  for (const [k, info] of checked.monoStructs) {
    const lay = computeFieldLayout(info.fields, 0);
    const descId = lay.ptrOffsets.length === 0
      ? DESC.SCALAR_LEAF
      : addDescriptor(4, lay.ptrOffsets, `struct:${info.mangledName}`);
    structLayouts.set(k, { ...lay, descId, mangledName: info.mangledName });
  }

  const enumLayouts = new Map(); // typeKey -> { variants: [{ name, tag, size, fields, descId }] }
  for (const [k, info] of checked.monoEnums) {
    const variants = info.variants.map((v) => {
      // Enum header: [tag: i32 @0][pad: i32 @4][payload...]
      const lay = computeFieldLayout(v.fields.map((t, idx) => ({ name: `_${idx}`, type: t })), 8);
      const descId = lay.ptrOffsets.length === 0
        ? DESC.SCALAR_LEAF
        : addDescriptor(4, lay.ptrOffsets, `enum:${info.mangledName}::${v.name}`);
      return { name: v.name, tag: v.tag, ...lay, descId };
    });
    enumLayouts.set(k, { variants, mangledName: info.mangledName });
  }

  const irFuncs = [];
  const irGlobals = [];
  const globalMap = new Map(); // name -> global info
  const trampolines = new Map(); // fnName -> trampoline fnName
  const closureEnvLayouts = new Map();
  const stringLiterals = new Set();

  let nextTmpId = 1;
  let nextLabelId = 1;
  let nextClosureFnId = 1;

  function internStr(s) {
    stringLiterals.add(s);
    return { kind: 'str', val: s };
  }

  // Register globals
  for (let i = 0; i < checked.globalInfos.length; i++) {
    const g = checked.globalInfos[i];
    const info = {
      id: i,
      name: g.name,
      type: g.type,
      isRef: isRefType(g.type),
      wasmType: wasmTypeOf(g.type),
      line: g.span ? g.span.line : 1,
      mutable: g.mutable,
    };
    irGlobals.push(info);
    globalMap.set(g.name, info);
  }

  function makeFnBuilder(name, params, ret, line, opts = {}) {
    const locals = []; // { name, type, isRef, wasmType, isParam }
    const localMap = new Map(); // name -> local entry
    const varBindings = new Map(); // checker var.id -> { localName, boxed, type, isCapture, envOffset }

    function addLocal(lname, type, isParam = false) {
      if (wasmTypeOf(type) === null) return null;
      if (localMap.has(lname)) return lname;
      const entry = {
        name: lname,
        type,
        isRef: isRefType(type),
        wasmType: wasmTypeOf(type),
        isParam,
      };
      locals.push(entry);
      localMap.set(lname, entry);
      return lname;
    }

    function newTemp(type, prefix = 't') {
      if (wasmTypeOf(type) === null) return null;
      const lname = `$${prefix}${nextTmpId++}`;
      addLocal(lname, type, false);
      return lname;
    }

    function newLabel(prefix = 'L') {
      return `${prefix}_${nextLabelId++}`;
    }

    for (const p of params) {
      addLocal(p.name, p.type, true);
    }

    const fn = {
      name,
      params,
      ret,
      line: line || 1,
      exported: !!opts.exported,
      isClosure: !!opts.isClosure,
      isTrampoline: !!opts.isTrampoline,
      inTable: !!opts.inTable,
      locals,
      localMap,
      body: [],
      addLocal,
      newTemp,
      newLabel,
      varBindings,
      loopStack: [], // { brkLabel, contLabel }
      envLocal: opts.envLocal || null,
    };
    return fn;
  }

  function valOf(name) {
    return name ? { kind: 'var', name } : { kind: 'unit' };
  }

  function getTrampoline(origMonoFn) {
    const key = origMonoFn.mangledName;
    if (trampolines.has(key)) return trampolines.get(key);
    const trampName = `__tramp_${key}`;
    trampolines.set(key, trampName);
    const envParam = { name: '$__env', type: T_INT };
    const userParams = origMonoFn.params.map((p, idx) => ({ name: `$tp${idx}`, type: p.type }));
    const fb = makeFnBuilder(trampName, [envParam, ...userParams], origMonoFn.ret, origMonoFn.decl.span.line, {
      isClosure: true,
      isTrampoline: true,
      inTable: true,
      envLocal: '$__env',
    });
    const callArgs = userParams.filter((p) => wasmTypeOf(p.type) !== null).map((p) => valOf(p.name));
    if (wasmTypeOf(origMonoFn.ret) !== null) {
      const dst = fb.newTemp(origMonoFn.ret, 'tr');
      fb.body.push({ op: 'call', dst, callee: key, args: callArgs, retType: origMonoFn.ret, line: fb.line });
      fb.body.push({ op: 'return', val: valOf(dst), line: fb.line });
    } else {
      fb.body.push({ op: 'call', dst: null, callee: key, args: callArgs, retType: T_UNIT, line: fb.line });
      fb.body.push({ op: 'return', val: null, line: fb.line });
    }
    irFuncs.push(fb);
    return trampName;
  }

  function lowerVarRead(fb, out, varInfo, line) {
    const binding = fb.varBindings.get(varInfo.id);
    if (!binding) {
      return { kind: 'int', val: 0 };
    }
    if (binding.isCapture) {
      // Load from env struct
      const rawT = binding.boxed ? T_INT : varInfo.type;
      const tmp = fb.newTemp(rawT, 'cap');
      out.push({
        op: 'field_get',
        dst: tmp,
        obj: valOf(fb.envLocal),
        offset: binding.envOffset,
        fieldName: varInfo.name,
        valType: rawT,
        isRef: binding.boxed ? true : isRefType(varInfo.type),
        line,
      });
      if (binding.boxed) {
        const valT = varInfo.type;
        if (wasmTypeOf(valT) === null) return { kind: 'unit' };
        const unboxed = fb.newTemp(valT, 'unbox');
        out.push({
          op: 'cell_get',
          dst: unboxed,
          cell: valOf(tmp),
          valType: valT,
          isRef: isRefType(valT),
          line,
        });
        return valOf(unboxed);
      }
      return valOf(tmp);
    }
    if (binding.boxed) {
      if (wasmTypeOf(varInfo.type) === null) return { kind: 'unit' };
      const unboxed = fb.newTemp(varInfo.type, 'unbox');
      out.push({
        op: 'cell_get',
        dst: unboxed,
        cell: valOf(binding.localName),
        valType: varInfo.type,
        isRef: isRefType(varInfo.type),
        line,
      });
      return valOf(unboxed);
    }
    return valOf(binding.localName);
  }

  function lowerVarWrite(fb, out, varInfo, val, line) {
    const binding = fb.varBindings.get(varInfo.id);
    if (!binding) return;
    if (binding.isCapture) {
      // Captured mutable variable is always boxed
      const cellTmp = fb.newTemp(T_INT, 'capcell');
      out.push({
        op: 'field_get',
        dst: cellTmp,
        obj: valOf(fb.envLocal),
        offset: binding.envOffset,
        fieldName: varInfo.name,
        valType: T_INT,
        isRef: true,
        line,
      });
      out.push({
        op: 'cell_set',
        cell: valOf(cellTmp),
        val,
        valType: varInfo.type,
        isRef: isRefType(varInfo.type),
        line,
      });
      return;
    }
    if (binding.boxed) {
      out.push({
        op: 'cell_set',
        cell: valOf(binding.localName),
        val,
        valType: varInfo.type,
        isRef: isRefType(varInfo.type),
        line,
      });
      return;
    }
    if (binding.localName) {
      out.push({ op: 'assign', dst: binding.localName, src: val, line });
    }
  }

  function bindLocalVar(fb, out, varInfo, initVal, line) {
    if (varInfo.boxed) {
      // Allocate GC cell (scalar or ref)
      const cellLocal = fb.newTemp(T_INT, `cell_${varInfo.name}_`);
      // Mark the cell local as a GC reference so it stays shadow-stack rooted!
      const localEntry = fb.localMap.get(cellLocal);
      if (localEntry) localEntry.isRef = true;
      const isRef = isRefType(varInfo.type);
      const cellDesc = isRef ? DESC.CELL_REF : DESC.SCALAR_LEAF;
      out.push({
        op: 'cell_new',
        dst: cellLocal,
        val: initVal,
        valType: varInfo.type,
        isRef,
        descId: cellDesc,
        line,
      });
      fb.varBindings.set(varInfo.id, { localName: cellLocal, boxed: true, type: varInfo.type, isCapture: false });
      return cellLocal;
    }
    if (wasmTypeOf(varInfo.type) === null) {
      fb.varBindings.set(varInfo.id, { localName: null, boxed: false, type: varInfo.type, isCapture: false });
      return null;
    }
    const lname = `$v_${varInfo.name}_${varInfo.id}`;
    fb.addLocal(lname, varInfo.type, false);
    if (initVal) {
      out.push({ op: 'assign', dst: lname, src: initVal, line });
    }
    fb.varBindings.set(varInfo.id, { localName: lname, boxed: false, type: varInfo.type, isCapture: false });
    return lname;
  }

  function lowerBlock(fb, out, block, wantValue) {
    for (const s of block.stmts) {
      lowerStmt(fb, out, s);
    }
    if (block.tail) {
      return lowerExpr(fb, out, block.tail, wantValue);
    }
    return { kind: 'unit' };
  }

  function lowerStmt(fb, out, stmt) {
    const line = stmt.span ? stmt.span.line : fb.line;
    switch (stmt.kind) {
      case 'Let': {
        const init = lowerExpr(fb, out, stmt.init, wasmTypeOf(stmt._var.type) !== null);
        bindLocalVar(fb, out, stmt._var, init, line);
        break;
      }
      case 'ExprStmt':
        lowerExpr(fb, out, stmt.expr, false);
        break;
      case 'Return': {
        if (stmt.value && wasmTypeOf(fb.ret) !== null) {
          const rv = lowerExpr(fb, out, stmt.value, true);
          out.push({ op: 'return', val: rv, line });
        } else {
          if (stmt.value) lowerExpr(fb, out, stmt.value, false);
          out.push({ op: 'return', val: null, line });
        }
        break;
      }
      case 'Break': {
        const lp = fb.loopStack[fb.loopStack.length - 1];
        if (lp) out.push({ op: 'br_block', label: lp.brkLabel, line });
        break;
      }
      case 'Continue': {
        const lp = fb.loopStack[fb.loopStack.length - 1];
        if (lp) out.push({ op: 'br_block', label: lp.contLabel, line });
        break;
      }
      case 'While': {
        const brkLabel = fb.newLabel('wbrk');
        const contLabel = fb.newLabel('wcont');
        const loopBody = [];
        const cond = lowerExpr(fb, loopBody, stmt.cond, true);
        const notCond = fb.newTemp(T_BOOL, 'nc');
        loopBody.push({ op: 'unop', dst: notCond, unop: '!', src: cond, valType: T_BOOL, line });
        loopBody.push({
          op: 'if',
          cond: valOf(notCond),
          thenBody: [{ op: 'br_block', label: brkLabel, line }],
          elseBody: [],
          line,
        });
        fb.loopStack.push({ brkLabel, contLabel });
        const inner = [];
        lowerBlock(fb, inner, stmt.body, false);
        fb.loopStack.pop();
        loopBody.push({ op: 'block', label: contLabel, body: inner, line });
        out.push({ op: 'block', label: brkLabel, body: [{ op: 'loop', label: fb.newLabel('loop'), body: loopBody, line }], line });
        break;
      }
      case 'ForRange': {
        const startVal = lowerExpr(fb, out, stmt.start, true);
        const endVal = lowerExpr(fb, out, stmt.end, true);
        const idxLocal = bindLocalVar(fb, out, stmt._var, startVal, line);
        const endLocal = fb.newTemp(T_INT, 'end');
        out.push({ op: 'assign', dst: endLocal, src: endVal, line });

        const brkLabel = fb.newLabel('fbrk');
        const contLabel = fb.newLabel('fcont');
        const loopBody = [];
        const curIdx = lowerVarRead(fb, loopBody, stmt._var, line);
        const cmpOp = stmt.inclusive ? 'int_le' : 'int_lt';
        const keep = fb.newTemp(T_BOOL, 'keep');
        loopBody.push({ op: 'binop', dst: keep, binop: cmpOp, left: curIdx, right: valOf(endLocal), valType: T_BOOL, line });
        const stop = fb.newTemp(T_BOOL, 'stop');
        loopBody.push({ op: 'unop', dst: stop, unop: '!', src: valOf(keep), valType: T_BOOL, line });
        loopBody.push({
          op: 'if',
          cond: valOf(stop),
          thenBody: [{ op: 'br_block', label: brkLabel, line }],
          elseBody: [],
          line,
        });

        fb.loopStack.push({ brkLabel, contLabel });
        const inner = [];
        lowerBlock(fb, inner, stmt.body, false);
        fb.loopStack.pop();
        loopBody.push({ op: 'block', label: contLabel, body: inner, line });

        // Safe step even when `continue` executes, and avoids overflow when `cur == INT_MAX` for `..=`
        const stepIdx = lowerVarRead(fb, loopBody, stmt._var, line);
        if (stmt.inclusive) {
          const atEnd = fb.newTemp(T_BOOL, 'ate');
          loopBody.push({ op: 'binop', dst: atEnd, binop: 'int_eq', left: stepIdx, right: valOf(endLocal), valType: T_BOOL, line });
          loopBody.push({
            op: 'if',
            cond: valOf(atEnd),
            thenBody: [{ op: 'br_block', label: brkLabel, line }],
            elseBody: [],
            line,
          });
        }
        const nextIdx = fb.newTemp(T_INT, 'ni');
        loopBody.push({ op: 'binop', dst: nextIdx, binop: 'int_add', left: stepIdx, right: { kind: 'int', val: 1 }, valType: T_INT, line });
        lowerVarWrite(fb, loopBody, stmt._var, valOf(nextIdx), line);

        out.push({ op: 'block', label: brkLabel, body: [{ op: 'loop', label: fb.newLabel('loop'), body: loopBody, line }], line });
        break;
      }
      case 'ForIn': {
        const arrVal = lowerExpr(fb, out, stmt.iter, true);
        const arrLocal = fb.newTemp(stmt.iter._type, 'arr');
        out.push({ op: 'assign', dst: arrLocal, src: arrVal, line });
        const iLocal = fb.newTemp(T_INT, 'fi');
        out.push({ op: 'assign', dst: iLocal, src: { kind: 'int', val: 0 }, line });

        const brkLabel = fb.newLabel('ibrk');
        const contLabel = fb.newLabel('icont');
        const loopBody = [];
        const lenTmp = fb.newTemp(T_INT, 'flen');
        loopBody.push({ op: 'arr_len', dst: lenTmp, arr: valOf(arrLocal), line });
        const done = fb.newTemp(T_BOOL, 'fdone');
        loopBody.push({ op: 'binop', dst: done, binop: 'int_ge', left: valOf(iLocal), right: valOf(lenTmp), valType: T_BOOL, line });
        loopBody.push({
          op: 'if',
          cond: valOf(done),
          thenBody: [{ op: 'br_block', label: brkLabel, line }],
          elseBody: [],
          line,
        });

        const elemT = stmt._var.type;
        const elemTmp = wasmTypeOf(elemT) !== null ? fb.newTemp(elemT, 'felem') : null;
        loopBody.push({
          op: 'arr_get',
          dst: elemTmp,
          arr: valOf(arrLocal),
          idx: valOf(iLocal),
          elemType: elemT,
          line,
        });
        bindLocalVar(fb, loopBody, stmt._var, elemTmp ? valOf(elemTmp) : { kind: 'unit' }, line);

        fb.loopStack.push({ brkLabel, contLabel });
        const inner = [];
        lowerBlock(fb, inner, stmt.body, false);
        fb.loopStack.pop();
        loopBody.push({ op: 'block', label: contLabel, body: inner, line });

        const nextI = fb.newTemp(T_INT, 'fni');
        loopBody.push({ op: 'binop', dst: nextI, binop: 'int_add', left: valOf(iLocal), right: { kind: 'int', val: 1 }, valType: T_INT, line });
        loopBody.push({ op: 'assign', dst: iLocal, src: valOf(nextI), line });

        out.push({ op: 'block', label: brkLabel, body: [{ op: 'loop', label: fb.newLabel('loop'), body: loopBody, line }], line });
        break;
      }
    }
  }

  function binopCode(op, ty) {
    if (op === '&&' || op === '||') return op;
    if (ty.tag === 'float') {
      const m = {
        '+': 'float_add', '-': 'float_sub', '*': 'float_mul', '/': 'float_div',
        '==': 'float_eq', '!=': 'float_ne', '<': 'float_lt', '<=': 'float_le', '>': 'float_gt', '>=': 'float_ge',
      };
      return m[op] || op;
    }
    if (ty.tag === 'str') {
      return op;
    }
    const m = {
      '+': 'int_add', '-': 'int_sub', '*': 'int_mul', '/': 'int_div', '%': 'int_rem',
      '&': 'int_and', '|': 'int_or', '^': 'int_xor', '<<': 'int_shl', '>>': 'int_shr',
      '==': 'int_eq', '!=': 'int_ne', '<': 'int_lt', '<=': 'int_le', '>': 'int_gt', '>=': 'int_ge',
    };
    return m[op] || op;
  }

  function lowerExpr(fb, out, expr, wantValue) {
    const line = expr.span ? expr.span.line : fb.line;
    const ty = expr._type || T_UNIT;

    switch (expr.kind) {
      case 'IntLit': return { kind: 'int', val: expr.value | 0 };
      case 'FloatLit': return { kind: 'float', val: expr.value };
      case 'BoolLit': return { kind: 'bool', val: expr.value };
      case 'StrLit': return internStr(expr.value);
      case 'UnitLit': return { kind: 'unit' };

      case 'Ident': {
        if (expr._kind === 'enum_unit') {
          const lay = enumLayouts.get(typeKey(expr._enumType));
          const vl = lay.variants[expr._variant.tag];
          const dst = fb.newTemp(expr._enumType, 'en');
          out.push({
            op: 'enum_new',
            dst,
            typeKey: typeKey(expr._enumType),
            variantName: vl.name,
            tag: vl.tag,
            size: vl.size,
            descId: vl.descId,
            line,
          });
          return valOf(dst);
        }
        if (expr._kind === 'global') {
          const g = globalMap.get(expr._var.name);
          if (!g || g.wasmType === null) return { kind: 'unit' };
          const dst = fb.newTemp(g.type, 'gl');
          out.push({ op: 'global_get', dst, name: g.name, valType: g.type, isRef: g.isRef, line });
          return valOf(dst);
        }
        if (expr._kind === 'fn_val') {
          const trampName = getTrampoline(expr._monoFn);
          const dst = fb.newTemp(ty, 'fnv');
          out.push({ op: 'closure_new', dst, fnName: trampName, env: { kind: 'int', val: 0 }, line });
          return valOf(dst);
        }
        return lowerVarRead(fb, out, expr._var, line);
      }

      case 'Unary': {
        const src = lowerExpr(fb, out, expr.operand, true);
        if (expr.op === '-' && ty.tag === 'float') {
          const dst = fb.newTemp(T_FLOAT, 'neg');
          out.push({ op: 'unop', dst, unop: 'float_neg', src, valType: T_FLOAT, line });
          return valOf(dst);
        }
        if (expr.op === '-') {
          const dst = fb.newTemp(T_INT, 'neg');
          out.push({ op: 'binop', dst, binop: 'int_sub', left: { kind: 'int', val: 0 }, right: src, valType: T_INT, line });
          return valOf(dst);
        }
        if (expr.op === '!') {
          const dst = fb.newTemp(T_BOOL, 'not');
          out.push({ op: 'unop', dst, unop: '!', src, valType: T_BOOL, line });
          return valOf(dst);
        }
        if (expr.op === '~') {
          const dst = fb.newTemp(T_INT, 'bnot');
          out.push({ op: 'binop', dst, binop: 'int_xor', left: src, right: { kind: 'int', val: -1 }, valType: T_INT, line });
          return valOf(dst);
        }
        return src;
      }

      case 'Binary': {
        const op = expr.op;
        // Short-circuit logical operators!
        if (op === '&&') {
          const lhs = lowerExpr(fb, out, expr.left, true);
          const res = fb.newTemp(T_BOOL, 'and');
          const thenB = [];
          const rhs = lowerExpr(fb, thenB, expr.right, true);
          thenB.push({ op: 'assign', dst: res, src: rhs, line });
          out.push({
            op: 'if',
            cond: lhs,
            thenBody: thenB,
            elseBody: [{ op: 'assign', dst: res, src: { kind: 'bool', val: false }, line }],
            line,
          });
          return valOf(res);
        }
        if (op === '||') {
          const lhs = lowerExpr(fb, out, expr.left, true);
          const res = fb.newTemp(T_BOOL, 'or');
          const elseB = [];
          const rhs = lowerExpr(fb, elseB, expr.right, true);
          elseB.push({ op: 'assign', dst: res, src: rhs, line });
          out.push({
            op: 'if',
            cond: lhs,
            thenBody: [{ op: 'assign', dst: res, src: { kind: 'bool', val: true }, line }],
            elseBody: elseB,
            line,
          });
          return valOf(res);
        }

        const lt = expr.left._type;
        const left = lowerExpr(fb, out, expr.left, true);
        const right = lowerExpr(fb, out, expr.right, true);

        if (lt.tag === 'str') {
          if (op === '+') {
            const dst = fb.newTemp(T_STR, 'scat');
            out.push({ op: 'builtin', dst, name: 'str_concat', args: [left, right], retType: T_STR, line });
            return valOf(dst);
          }
          if (op === '==' || op === '!=') {
            const eq = fb.newTemp(T_BOOL, 'seq');
            out.push({ op: 'builtin', dst: eq, name: 'str_eq', args: [left, right], retType: T_BOOL, line });
            if (op === '==') return valOf(eq);
            const neq = fb.newTemp(T_BOOL, 'sneq');
            out.push({ op: 'unop', dst: neq, unop: '!', src: valOf(eq), valType: T_BOOL, line });
            return valOf(neq);
          }
          if (op === '<' || op === '<=' || op === '>' || op === '>=') {
            const cmp = fb.newTemp(T_INT, 'scmp');
            out.push({ op: 'builtin', dst: cmp, name: 'str_cmp', args: [left, right], retType: T_INT, line });
            const dst = fb.newTemp(T_BOOL, 'scb');
            out.push({ op: 'binop', dst, binop: binopCode(op, T_INT), left: valOf(cmp), right: { kind: 'int', val: 0 }, valType: T_BOOL, line });
            return valOf(dst);
          }
        }

        // Float modulo fallback (not common, use a - trunc(a/b)*b? We disallow float % in checker!)
        const dst = fb.newTemp(ty, 'b');
        out.push({
          op: 'binop',
          dst,
          binop: binopCode(op, lt),
          left,
          right,
          valType: ty,
          line,
        });
        return valOf(dst);
      }

      case 'Cast': {
        const src = lowerExpr(fb, out, expr.expr, true);
        const fromT = expr.expr._type;
        if (fromT.tag === ty.tag) return src;
        if (fromT.tag === 'bool' && ty.tag === 'int') return src;
        const dst = fb.newTemp(ty, 'cst');
        out.push({ op: 'cast', dst, from: fromT.tag, to: ty.tag, src, line });
        return valOf(dst);
      }

      case 'Assign': {
        const tgt = expr.target;
        const isCompound = expr.op !== '=';
        const baseOp = isCompound ? expr.op.slice(0, -1) : null;

        if (tgt.kind === 'Ident') {
          const rhs = lowerExpr(fb, out, expr.value, true);
          let finalVal = rhs;
          if (isCompound) {
            let curVal;
            if (tgt._kind === 'global') {
              const g = globalMap.get(tgt._var.name);
              const tmp = fb.newTemp(g.type, 'gcur');
              out.push({ op: 'global_get', dst: tmp, name: g.name, valType: g.type, isRef: g.isRef, line });
              curVal = valOf(tmp);
            } else {
              curVal = lowerVarRead(fb, out, tgt._var, line);
            }
            if (tgt._var.type.tag === 'str' && baseOp === '+') {
              const d = fb.newTemp(T_STR, 'scat');
              out.push({ op: 'builtin', dst: d, name: 'str_concat', args: [curVal, rhs], retType: T_STR, line });
              finalVal = valOf(d);
            } else {
              const d = fb.newTemp(tgt._var.type, 'ca');
              out.push({ op: 'binop', dst: d, binop: binopCode(baseOp, tgt._var.type), left: curVal, right: rhs, valType: tgt._var.type, line });
              finalVal = valOf(d);
            }
          }
          if (tgt._kind === 'global') {
            out.push({ op: 'global_set', name: tgt._var.name, src: finalVal, line });
          } else {
            lowerVarWrite(fb, out, tgt._var, finalVal, line);
          }
          return { kind: 'unit' };
        }

        if (tgt.kind === 'Field') {
          const obj = lowerExpr(fb, out, tgt.object, true);
          const sl = structLayouts.get(typeKey(tgt._structType));
          const fl = sl.fields[tgt._fieldIndex];
          const rhs = lowerExpr(fb, out, expr.value, true);
          let finalVal = rhs;
          if (isCompound) {
            const cur = fb.newTemp(fl.type, 'fcur');
            out.push({ op: 'field_get', dst: cur, obj, offset: fl.offset, fieldName: fl.name, valType: fl.type, isRef: fl.isRef, line });
            if (fl.type.tag === 'str' && baseOp === '+') {
              const d = fb.newTemp(T_STR, 'scat');
              out.push({ op: 'builtin', dst: d, name: 'str_concat', args: [valOf(cur), rhs], retType: T_STR, line });
              finalVal = valOf(d);
            } else {
              const d = fb.newTemp(fl.type, 'fa');
              out.push({ op: 'binop', dst: d, binop: binopCode(baseOp, fl.type), left: valOf(cur), right: rhs, valType: fl.type, line });
              finalVal = valOf(d);
            }
          }
          if (fl.size > 0) {
            out.push({ op: 'field_set', obj, offset: fl.offset, fieldName: fl.name, val: finalVal, valType: fl.type, isRef: fl.isRef, line });
          }
          return { kind: 'unit' };
        }

        if (tgt.kind === 'Index') {
          const arr = lowerExpr(fb, out, tgt.object, true);
          const idx = lowerExpr(fb, out, tgt.index, true);
          const rhs = lowerExpr(fb, out, expr.value, true);
          const elemT = tgt.object._type.elem;
          let finalVal = rhs;
          if (isCompound) {
            const cur = fb.newTemp(elemT, 'acur');
            out.push({ op: 'arr_get', dst: cur, arr, idx, elemType: elemT, line });
            if (elemT.tag === 'str' && baseOp === '+') {
              const d = fb.newTemp(T_STR, 'scat');
              out.push({ op: 'builtin', dst: d, name: 'str_concat', args: [valOf(cur), rhs], retType: T_STR, line });
              finalVal = valOf(d);
            } else {
              const d = fb.newTemp(elemT, 'aa');
              out.push({ op: 'binop', dst: d, binop: binopCode(baseOp, elemT), left: valOf(cur), right: rhs, valType: elemT, line });
              finalVal = valOf(d);
            }
          }
          out.push({ op: 'arr_set', arr, idx, val: finalVal, elemType: elemT, line });
          return { kind: 'unit' };
        }
        return { kind: 'unit' };
      }

      case 'Field': {
        const obj = lowerExpr(fb, out, expr.object, true);
        const sl = structLayouts.get(typeKey(expr._structType));
        const fl = sl.fields[expr._fieldIndex];
        if (fl.size === 0) return { kind: 'unit' };
        const dst = fb.newTemp(fl.type, 'fld');
        out.push({ op: 'field_get', dst, obj, offset: fl.offset, fieldName: fl.name, valType: fl.type, isRef: fl.isRef, line });
        return valOf(dst);
      }

      case 'Index': {
        const arr = lowerExpr(fb, out, expr.object, true);
        const idx = lowerExpr(fb, out, expr.index, true);
        const elemT = expr.object._type.elem;
        const dst = wasmTypeOf(elemT) !== null ? fb.newTemp(elemT, 'elm') : null;
        out.push({ op: 'arr_get', dst, arr, idx, elemType: elemT, line });
        return dst ? valOf(dst) : { kind: 'unit' };
      }

      case 'ArrayLit': {
        const elemT = ty.elem;
        const cap = Math.max(4, expr.elements.length);
        const arr = fb.newTemp(ty, 'arr');
        out.push({ op: 'arr_new', dst: arr, elemType: elemT, cap: { kind: 'int', val: cap }, line });
        for (const el of expr.elements) {
          const ev = lowerExpr(fb, out, el, true);
          out.push({ op: 'arr_push', arr: valOf(arr), val: ev, elemType: elemT, line });
        }
        return valOf(arr);
      }

      case 'StructLit': {
        const sl = structLayouts.get(typeKey(expr._structType));
        const obj = fb.newTemp(expr._structType, 'st');
        out.push({
          op: 'struct_new',
          dst: obj,
          typeKey: typeKey(expr._structType),
          size: sl.size,
          descId: sl.descId,
          line,
        });
        for (const f of expr.fields) {
          const fl = sl.fields.find((x) => x.name === f.name);
          const v = lowerExpr(fb, out, f.value, true);
          if (fl && fl.size > 0) {
            out.push({
              op: 'field_set',
              obj: valOf(obj),
              offset: fl.offset,
              fieldName: fl.name,
              val: v,
              valType: fl.type,
              isRef: fl.isRef,
              line,
            });
          }
        }
        return valOf(obj);
      }

      case 'EnumCtor': {
        const el = enumLayouts.get(typeKey(expr._enumType));
        const vl = el.variants[expr._variant.tag];
        const obj = fb.newTemp(expr._enumType, 'en');
        out.push({
          op: 'enum_new',
          dst: obj,
          typeKey: typeKey(expr._enumType),
          variantName: vl.name,
          tag: vl.tag,
          size: vl.size,
          descId: vl.descId,
          line,
        });
        for (let i = 0; i < expr.args.length; i++) {
          const fl = vl.fields[i];
          const v = lowerExpr(fb, out, expr.args[i], true);
          if (fl && fl.size > 0) {
            out.push({
              op: 'enum_field_set',
              obj: valOf(obj),
              offset: fl.offset,
              val: v,
              valType: fl.type,
              isRef: fl.isRef,
              line,
            });
          }
        }
        return valOf(obj);
      }

      case 'MethodCall': {
        if (expr._structFnField) {
          const sf = expr._structFnField;
          const obj = lowerExpr(fb, out, expr.object, true);
          const sl = structLayouts.get(typeKey(sf.structType));
          const fl = sl.fields[sf.fieldIndex];
          const calleeTmp = fb.newTemp(fl.type, 'sfn');
          out.push({ op: 'field_get', dst: calleeTmp, obj, offset: fl.offset, fieldName: fl.name, valType: fl.type, isRef: true, line });
          const args = [];
          const paramTypes = [];
          for (const a of expr.args) {
            const av = lowerExpr(fb, out, a, true);
            if (wasmTypeOf(a._type) !== null) {
              args.push(av);
              paramTypes.push(a._type);
            }
          }
          const dst = wasmTypeOf(ty) !== null ? fb.newTemp(ty, 'sic') : null;
          out.push({ op: 'call_indirect', dst, callee: valOf(calleeTmp), args, paramTypes, retType: ty, line });
          return dst ? valOf(dst) : { kind: 'unit' };
        }
        const bm = expr._builtinMethod;
        const obj = lowerExpr(fb, out, expr.object, true);
        const args = expr.args.map((a) => lowerExpr(fb, out, a, true));
        const elemT = expr.object._type.tag === 'array' ? expr.object._type.elem : null;
        if (bm === 'arr_len') {
          const dst = fb.newTemp(T_INT, 'len');
          out.push({ op: 'arr_len', dst, arr: obj, line });
          return valOf(dst);
        }
        if (bm === 'arr_push') {
          out.push({ op: 'arr_push', arr: obj, val: args[0], elemType: elemT, line });
          return { kind: 'unit' };
        }
        if (bm === 'arr_pop') {
          const dst = wasmTypeOf(elemT) !== null ? fb.newTemp(elemT, 'pop') : null;
          out.push({ op: 'arr_pop', dst, arr: obj, elemType: elemT, line });
          return dst ? valOf(dst) : { kind: 'unit' };
        }
        if (bm === 'arr_swap_remove') {
          const dst = wasmTypeOf(elemT) !== null ? fb.newTemp(elemT, 'sr') : null;
          out.push({ op: 'arr_swap_remove', dst, arr: obj, idx: args[0], elemType: elemT, line });
          return dst ? valOf(dst) : { kind: 'unit' };
        }
        if (bm === 'arr_clear') {
          out.push({ op: 'arr_clear', arr: obj, elemType: elemT, line });
          return { kind: 'unit' };
        }
        if (bm === 'arr_reserve') {
          out.push({ op: 'arr_reserve', arr: obj, cap: args[0], elemType: elemT, line });
          return { kind: 'unit' };
        }
        // String methods
        const dst = wasmTypeOf(ty) !== null ? fb.newTemp(ty, 'sm') : null;
        out.push({ op: 'builtin', dst, name: bm, args: [obj, ...args], retType: ty, line });
        return dst ? valOf(dst) : { kind: 'unit' };
      }

      case 'Call': {
        if (expr._callKind === 'enum_ctor') {
          const el = enumLayouts.get(typeKey(expr._enumType));
          const vl = el.variants[expr._variant.tag];
          const obj = fb.newTemp(expr._enumType, 'en');
          out.push({
            op: 'enum_new',
            dst: obj,
            typeKey: typeKey(expr._enumType),
            variantName: vl.name,
            tag: vl.tag,
            size: vl.size,
            descId: vl.descId,
            line,
          });
          for (let i = 0; i < expr.args.length; i++) {
            const fl = vl.fields[i];
            const v = lowerExpr(fb, out, expr.args[i], true);
            if (fl && fl.size > 0) {
              out.push({ op: 'enum_field_set', obj: valOf(obj), offset: fl.offset, val: v, valType: fl.type, isRef: fl.isRef, line });
            }
          }
          return valOf(obj);
        }

        if (expr._callKind === 'builtin') {
          const bn = expr._builtinName;
          if (bn === 'print') {
            const at = expr.args[0]._type;
            const av = lowerExpr(fb, out, expr.args[0], true);
            const helper = at.tag === 'int' ? 'print_int'
              : at.tag === 'float' ? 'print_float'
              : at.tag === 'bool' ? 'print_bool'
              : 'print_str';
            out.push({ op: 'builtin', dst: null, name: helper, args: [av], retType: T_UNIT, line });
            return { kind: 'unit' };
          }
          if (bn === 'len') {
            const at = expr.args[0]._type;
            const av = lowerExpr(fb, out, expr.args[0], true);
            const dst = fb.newTemp(T_INT, 'len');
            if (at.tag === 'array') out.push({ op: 'arr_len', dst, arr: av, line });
            else out.push({ op: 'builtin', dst, name: 'str_len', args: [av], retType: T_INT, line });
            return valOf(dst);
          }
          if (bn === 'push') {
            const elemT = expr.args[0]._type.elem;
            const av = lowerExpr(fb, out, expr.args[0], true);
            const vv = lowerExpr(fb, out, expr.args[1], true);
            out.push({ op: 'arr_push', arr: av, val: vv, elemType: elemT, line });
            return { kind: 'unit' };
          }
          if (bn === 'pop') {
            const elemT = expr.args[0]._type.elem;
            const av = lowerExpr(fb, out, expr.args[0], true);
            const dst = wasmTypeOf(elemT) !== null ? fb.newTemp(elemT, 'pop') : null;
            out.push({ op: 'arr_pop', dst, arr: av, elemType: elemT, line });
            return dst ? valOf(dst) : { kind: 'unit' };
          }
          if (bn === 'swap_remove') {
            const elemT = expr.args[0]._type.elem;
            const av = lowerExpr(fb, out, expr.args[0], true);
            const iv = lowerExpr(fb, out, expr.args[1], true);
            const dst = wasmTypeOf(elemT) !== null ? fb.newTemp(elemT, 'sr') : null;
            out.push({ op: 'arr_swap_remove', dst, arr: av, idx: iv, elemType: elemT, line });
            return dst ? valOf(dst) : { kind: 'unit' };
          }
          if (bn === 'clear') {
            const elemT = expr.args[0]._type.elem;
            const av = lowerExpr(fb, out, expr.args[0], true);
            out.push({ op: 'arr_clear', arr: av, elemType: elemT, line });
            return { kind: 'unit' };
          }
          if (bn === 'reserve') {
            const elemT = expr.args[0]._type.elem;
            const av = lowerExpr(fb, out, expr.args[0], true);
            const cv = lowerExpr(fb, out, expr.args[1], true);
            out.push({ op: 'arr_reserve', arr: av, cap: cv, elemType: elemT, line });
            return { kind: 'unit' };
          }

          const args = expr.args.map((a) => lowerExpr(fb, out, a, true));
          const dst = wasmTypeOf(ty) !== null ? fb.newTemp(ty, 'bi') : null;
          out.push({ op: 'builtin', dst, name: bn, args, retType: ty, line });
          return dst ? valOf(dst) : { kind: 'unit' };
        }

        if (expr._callKind === 'import') {
          const args = [];
          for (const a of expr.args) {
            const av = lowerExpr(fb, out, a, true);
            if (wasmTypeOf(a._type) !== null) args.push(av);
          }
          const dst = wasmTypeOf(ty) !== null ? fb.newTemp(ty, 'imp') : null;
          out.push({ op: 'call_import', dst, callee: expr._importName, args, retType: ty, line });
          return dst ? valOf(dst) : { kind: 'unit' };
        }

        if (expr._callKind === 'direct') {
          const callee = expr._monoFn.mangledName;
          const args = [];
          for (const a of expr.args) {
            const av = lowerExpr(fb, out, a, true);
            if (wasmTypeOf(a._type) !== null) args.push(av);
          }
          const dst = wasmTypeOf(ty) !== null ? fb.newTemp(ty, 'c') : null;
          out.push({ op: 'call', dst, callee, args, retType: ty, line });
          return dst ? valOf(dst) : { kind: 'unit' };
        }

        // Indirect call (closure!)
        const calleeVal = lowerExpr(fb, out, expr.callee, true);
        const args = [];
        const paramTypes = [];
        for (const a of expr.args) {
          const av = lowerExpr(fb, out, a, true);
          if (wasmTypeOf(a._type) !== null) {
            args.push(av);
            paramTypes.push(a._type);
          }
        }
        const dst = wasmTypeOf(ty) !== null ? fb.newTemp(ty, 'ic') : null;
        out.push({ op: 'call_indirect', dst, callee: calleeVal, args, paramTypes, retType: ty, line });
        return dst ? valOf(dst) : { kind: 'unit' };
      }

      case 'Closure': {
        const ci = expr._closureInfo;
        const cloFnName = `__closure_${nextClosureFnId++}`;
        const captures = ci.captures;

        // Build env struct layout if there are captures
        let envLocal = { kind: 'int', val: 0 };
        let envLayout = null;
        if (captures.length > 0) {
          const envFields = captures.map((v) => ({
            name: v.name,
            type: v.boxed ? T_INT : v.type,
            forceRef: v.boxed ? true : isRefType(v.type),
          }));
          // Compute layout honoring forceRef for boxed cell pointers!
          let off = 0;
          const fields = [];
          const ptrOffsets = [];
          for (const ef of envFields) {
            const sz = byteSizeOf(ef.type);
            const al = sz >= 8 ? 8 : 4;
            if (sz > 0) {
              off = alignTo(off, al);
              fields.push({ name: ef.name, type: ef.type, offset: off, size: sz, isRef: ef.forceRef });
              if (ef.forceRef) ptrOffsets.push(off);
              off += sz;
            } else {
              fields.push({ name: ef.name, type: ef.type, offset: 0, size: 0, isRef: false });
            }
          }
          const size = Math.max(8, alignTo(off, 8));
          const descId = ptrOffsets.length === 0 ? DESC.SCALAR_LEAF : addDescriptor(4, ptrOffsets, `env:${cloFnName}`);
          envLayout = { fields, ptrOffsets, size, descId };
          closureEnvLayouts.set(cloFnName, envLayout);

          const envTmp = fb.newTemp(T_INT, 'env');
          const envEntry = fb.localMap.get(envTmp);
          if (envEntry) envEntry.isRef = true;
          out.push({ op: 'struct_new', dst: envTmp, typeKey: `env:${cloFnName}`, size, descId, line });

          for (let i = 0; i < captures.length; i++) {
            const cv = captures[i];
            const fl = envLayout.fields[i];
            if (fl.size === 0) continue;
            const parentBind = fb.varBindings.get(cv.id);
            if (!parentBind) continue;
            let srcVal;
            if (cv.boxed) {
              if (parentBind.isCapture) {
                const cellTmp = fb.newTemp(T_INT, 'cp');
                const ce = fb.localMap.get(cellTmp);
                if (ce) ce.isRef = true;
                out.push({ op: 'field_get', dst: cellTmp, obj: valOf(fb.envLocal), offset: parentBind.envOffset, fieldName: cv.name, valType: T_INT, isRef: true, line });
                srcVal = valOf(cellTmp);
              } else {
                srcVal = valOf(parentBind.localName);
              }
            } else {
              srcVal = lowerVarRead(fb, out, cv, line);
            }
            out.push({
              op: 'field_set',
              obj: valOf(envTmp),
              offset: fl.offset,
              fieldName: fl.name,
              val: srcVal,
              valType: fl.type,
              isRef: fl.isRef,
              line,
            });
          }
          envLocal = valOf(envTmp);
        }

        // Build the closure function body!
        const envParam = { name: '$__env', type: T_INT };
        const userParams = ci.params.map((p) => ({ name: `$cp_${p.name}_${p.id}`, type: p.type, varInfo: p }));
        const cfb = makeFnBuilder(
          cloFnName,
          [envParam, ...userParams.filter((p) => wasmTypeOf(p.type) !== null).map((p) => ({ name: p.name, type: p.type }))],
          ci.ret,
          line,
          { isClosure: true, inTable: true, envLocal: '$__env' },
        );
        // Bind captures in closure body
        if (envLayout) {
          for (let i = 0; i < captures.length; i++) {
            const cv = captures[i];
            const fl = envLayout.fields[i];
            cfb.varBindings.set(cv.id, {
              isCapture: true,
              envOffset: fl.offset,
              boxed: cv.boxed,
              type: cv.type,
            });
          }
        }
        // Bind parameters (box if mutated & captured by a nested closure!)
        for (const p of userParams) {
          const pv = p.varInfo;
          if (pv.boxed) {
            bindLocalVar(cfb, cfb.body, pv, valOf(p.name), line);
          } else {
            cfb.varBindings.set(pv.id, {
              localName: wasmTypeOf(pv.type) !== null ? p.name : null,
              boxed: false,
              type: pv.type,
              isCapture: false,
            });
          }
        }
        const bodyRes = expr.body.kind === 'Block'
          ? lowerBlock(cfb, cfb.body, expr.body, wasmTypeOf(ci.ret) !== null)
          : lowerExpr(cfb, cfb.body, expr.body, wasmTypeOf(ci.ret) !== null);
        if (wasmTypeOf(ci.ret) !== null) {
          cfb.body.push({ op: 'return', val: bodyRes, line });
        } else {
          cfb.body.push({ op: 'return', val: null, line });
        }
        irFuncs.push(cfb);

        const cloDst = fb.newTemp(ty, 'clo');
        out.push({ op: 'closure_new', dst: cloDst, fnName: cloFnName, env: envLocal, line });
        return valOf(cloDst);
      }

      case 'If': {
        const cond = lowerExpr(fb, out, expr.cond, true);
        const hasVal = wantValue && wasmTypeOf(ty) !== null;
        const res = hasVal ? fb.newTemp(ty, 'ifv') : null;
        const thenB = [];
        const tv = lowerBlock(fb, thenB, expr.thenBlock, hasVal);
        if (res && expr.thenBlock._type.tag !== 'never') {
          thenB.push({ op: 'assign', dst: res, src: tv, line });
        }
        const elseB = [];
        if (expr.elseBranch) {
          const ev = expr.elseBranch.kind === 'Block'
            ? lowerBlock(fb, elseB, expr.elseBranch, hasVal)
            : lowerExpr(fb, elseB, expr.elseBranch, hasVal);
          if (res && expr.elseBranch._type.tag !== 'never') {
            elseB.push({ op: 'assign', dst: res, src: ev, line });
          }
        }
        out.push({ op: 'if', cond, thenBody: thenB, elseBody: elseB, line });
        return res ? valOf(res) : { kind: 'unit' };
      }

      case 'Match': {
        const scrutVal = lowerExpr(fb, out, expr.scrutinee, true);
        const scrutT = expr.scrutinee._type;
        const scrutLocal = wasmTypeOf(scrutT) !== null ? fb.newTemp(scrutT, 'scr') : null;
        if (scrutLocal) out.push({ op: 'assign', dst: scrutLocal, src: scrutVal, line });

        const hasVal = wantValue && wasmTypeOf(ty) !== null;
        const res = hasVal ? fb.newTemp(ty, 'mv') : null;
        const endLabel = fb.newLabel('mend');
        const matchBody = [];

        for (const arm of expr.arms) {
          const aLine = arm.span ? arm.span.line : line;
          const armBody = [];
          const cond = lowerPatMatch(fb, matchBody, arm.pattern, scrutLocal ? valOf(scrutLocal) : { kind: 'unit' }, scrutT, aLine);
          lowerPatBind(fb, armBody, arm.pattern, scrutLocal ? valOf(scrutLocal) : { kind: 'unit' }, scrutT, aLine);
          const av = arm.body.kind === 'Block'
            ? lowerBlock(fb, armBody, arm.body, hasVal)
            : lowerExpr(fb, armBody, arm.body, hasVal);
          if (res && arm.body._type.tag !== 'never') {
            armBody.push({ op: 'assign', dst: res, src: av, line: aLine });
          }
          armBody.push({ op: 'br_block', label: endLabel, line: aLine });
          if (cond.kind === 'bool' && cond.val === true) {
            matchBody.push(...armBody);
            break; // unconditional arm finishes match
          } else {
            matchBody.push({ op: 'if', cond, thenBody: armBody, elseBody: [], line: aLine });
          }
        }
        out.push({ op: 'block', label: endLabel, body: matchBody, line });
        return res ? valOf(res) : { kind: 'unit' };
      }

      case 'Block':
        return lowerBlock(fb, out, expr, wantValue);

      default:
        return { kind: 'unit' };
    }
  }

  function lowerPatMatch(fb, out, pat, val, ty, line) {
    if (!pat || pat.kind === 'WildcardPat') return { kind: 'bool', val: true };
    if (pat.kind === 'BindPat') {
      if (pat._isVariant) {
        const tag = fb.newTemp(T_INT, 'tag');
        out.push({ op: 'enum_tag', dst: tag, obj: val, line });
        const eq = fb.newTemp(T_BOOL, 'teq');
        out.push({ op: 'binop', dst: eq, binop: 'int_eq', left: valOf(tag), right: { kind: 'int', val: pat._variant.tag }, valType: T_BOOL, line });
        return valOf(eq);
      }
      return { kind: 'bool', val: true };
    }
    if (pat.kind === 'LitPat') {
      if (pat.litKind === 'str') {
        const eq = fb.newTemp(T_BOOL, 'peq');
        out.push({ op: 'builtin', dst: eq, name: 'str_eq', args: [val, internStr(pat.value)], retType: T_BOOL, line });
        return valOf(eq);
      }
      const eq = fb.newTemp(T_BOOL, 'peq');
      const rhs = pat.litKind === 'bool' ? { kind: 'bool', val: pat.value } : { kind: 'int', val: pat.value | 0 };
      out.push({ op: 'binop', dst: eq, binop: 'int_eq', left: val, right: rhs, valType: T_BOOL, line });
      return valOf(eq);
    }
    if (pat.kind === 'OrPat') {
      let acc = { kind: 'bool', val: false };
      for (let i = 0; i < pat.patterns.length; i++) {
        if (i === 0) {
          acc = lowerPatMatch(fb, out, pat.patterns[i], val, ty, line);
        } else {
          const res = fb.newTemp(T_BOOL, 'por');
          const elseB = [];
          const sub = lowerPatMatch(fb, elseB, pat.patterns[i], val, ty, line);
          elseB.push({ op: 'assign', dst: res, src: sub, line });
          out.push({
            op: 'if',
            cond: acc,
            thenBody: [{ op: 'assign', dst: res, src: { kind: 'bool', val: true }, line }],
            elseBody: elseB,
            line,
          });
          acc = valOf(res);
        }
      }
      return acc;
    }
    if (pat.kind === 'VariantPat') {
      const el = enumLayouts.get(typeKey(pat._enumType));
      const vl = el.variants[pat._variant.tag];
      const tag = fb.newTemp(T_INT, 'tag');
      out.push({ op: 'enum_tag', dst: tag, obj: val, line });
      let acc = fb.newTemp(T_BOOL, 'teq');
      out.push({ op: 'binop', dst: acc, binop: 'int_eq', left: valOf(tag), right: { kind: 'int', val: vl.tag }, valType: T_BOOL, line });
      let accVal = valOf(acc);
      for (let i = 0; i < pat.args.length; i++) {
        const subPat = pat.args[i];
        if (subPat.kind === 'WildcardPat' || (subPat.kind === 'BindPat' && !subPat._isVariant)) continue;
        const fl = vl.fields[i];
        if (!fl || fl.size === 0) continue;
        const res = fb.newTemp(T_BOOL, 'pand');
        const thenB = [];
        const fv = fb.newTemp(fl.type, 'ef');
        thenB.push({ op: 'enum_field_get', dst: fv, obj: val, offset: fl.offset, valType: fl.type, isRef: fl.isRef, line });
        const subCond = lowerPatMatch(fb, thenB, subPat, valOf(fv), fl.type, line);
        thenB.push({ op: 'assign', dst: res, src: subCond, line });
        out.push({
          op: 'if',
          cond: accVal,
          thenBody: thenB,
          elseBody: [{ op: 'assign', dst: res, src: { kind: 'bool', val: false }, line }],
          line,
        });
        accVal = valOf(res);
      }
      return accVal;
    }
    return { kind: 'bool', val: true };
  }

  function lowerPatBind(fb, out, pat, val, ty, line) {
    if (!pat) return;
    if (pat.kind === 'BindPat' && !pat._isVariant && pat._var) {
      bindLocalVar(fb, out, pat._var, val, line);
      return;
    }
    if (pat.kind === 'VariantPat' && pat._variant) {
      const el = enumLayouts.get(typeKey(pat._enumType));
      const vl = el.variants[pat._variant.tag];
      for (let i = 0; i < pat.args.length; i++) {
        const subPat = pat.args[i];
        if (subPat.kind === 'WildcardPat') continue;
        const fl = vl.fields[i];
        if (!fl || fl.size === 0) continue;
        const fv = fb.newTemp(fl.type, 'eb');
        out.push({ op: 'enum_field_get', dst: fv, obj: val, offset: fl.offset, valType: fl.type, isRef: fl.isRef, line });
        lowerPatBind(fb, out, subPat, valOf(fv), fl.type, line);
      }
    }
  }

  // Lower all monomorphized user functions
  for (const [, mf] of checked.monoFns) {
    const params = mf.params.filter((p) => wasmTypeOf(p.type) !== null).map((p, idx) => ({
      name: `$p_${p.name}_${mf.paramVars[idx] ? mf.paramVars[idx].id : idx}`,
      type: p.type,
    }));
    const fb = makeFnBuilder(mf.mangledName, params, mf.ret, mf.decl.span.line, {
      exported: mf.exported || mf.mangledName === 'main',
    });
    let pi = 0;
    for (const pv of mf.paramVars) {
      if (wasmTypeOf(pv.type) === null) {
        fb.varBindings.set(pv.id, { localName: null, boxed: false, type: pv.type, isCapture: false });
      } else {
        const pName = params[pi++].name;
        if (pv.boxed) {
          bindLocalVar(fb, fb.body, pv, valOf(pName), mf.decl.span.line);
        } else {
          fb.varBindings.set(pv.id, { localName: pName, boxed: false, type: pv.type, isCapture: false });
        }
      }
    }
    const tailVal = lowerBlock(fb, fb.body, mf.body, wasmTypeOf(mf.ret) !== null);
    if (wasmTypeOf(mf.ret) !== null && mf.body._type.tag !== 'never') {
      fb.body.push({ op: 'return', val: tailVal, line: mf.body.span.endLine || fb.line });
    }
    irFuncs.push(fb);
  }

  // Lower global initializer function `__init`
  const initFn = makeFnBuilder('__init', [], T_UNIT, 1, { exported: true });
  for (const g of checked.globalInfos) {
    const gInfo = globalMap.get(g.name);
    const v = lowerExpr(initFn, initFn.body, g.init, gInfo.wasmType !== null);
    if (gInfo.wasmType !== null) {
      initFn.body.push({ op: 'global_set', name: g.name, src: v, line: gInfo.line });
    }
  }

  const imports = [];
  for (const [name, im] of checked.importSchemas) {
    imports.push({
      name,
      params: im.params.filter((p) => wasmTypeOf(p.type) !== null).map((p) => ({ name: p.name, type: p.type })),
      ret: im.ret,
    });
  }

  return {
    funcs: irFuncs,
    initFn,
    globals: irGlobals,
    imports,
    descriptors,
    structLayouts,
    enumLayouts,
    stringLiterals: Array.from(stringLiterals),
    hasMain: checked.monoFns.has('main'),
  };
}

module.exports = { lowerProgram, DESC };
