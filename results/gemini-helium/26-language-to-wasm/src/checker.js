'use strict';

const { Diagnostic } = require('./diagnostics');
const {
  T_INT,
  T_FLOAT,
  T_BOOL,
  T_STR,
  T_UNIT,
  T_ERROR,
  T_NEVER,
  tArray,
  tStruct,
  tEnum,
  tFn,
  tParam,
  typeKey,
  typeToString,
  mangleType,
  isRefType,
  typesEqual,
  substType,
  containsTParam,
} = require('./types');

const ARRAY_METHODS = new Set(['len', 'push', 'pop', 'swap_remove', 'clear', 'reserve']);
const STR_METHODS = new Set(['len', 'byte_at', 'slice', 'contains', 'starts_with']);

// Built-in function signatures (polymorphic ones handled specially).
const SIMPLE_BUILTINS = {
  int_to_str: { params: [T_INT], ret: T_STR },
  float_to_str: { params: [T_FLOAT], ret: T_STR },
  bool_to_str: { params: [T_BOOL], ret: T_STR },
  str_len: { params: [T_STR], ret: T_INT },
  str_byte_at: { params: [T_STR, T_INT], ret: T_INT },
  str_slice: { params: [T_STR, T_INT, T_INT], ret: T_STR },
  str_contains: { params: [T_STR, T_STR], ret: T_BOOL },
  str_starts_with: { params: [T_STR, T_STR], ret: T_BOOL },
  str_from_byte: { params: [T_INT], ret: T_STR },
  str_concat: { params: [T_STR, T_STR], ret: T_STR },
  str_eq: { params: [T_STR, T_STR], ret: T_BOOL },
  str_cmp: { params: [T_STR, T_STR], ret: T_INT },
  print_int: { params: [T_INT], ret: T_UNIT },
  print_float: { params: [T_FLOAT], ret: T_UNIT },
  print_bool: { params: [T_BOOL], ret: T_UNIT },
  print_str: { params: [T_STR], ret: T_UNIT },
  assert: { params: [T_BOOL, T_STR], ret: T_UNIT },
  panic: { params: [T_STR], ret: T_NEVER },
  sqrt: { params: [T_FLOAT], ret: T_FLOAT },
  abs_f: { params: [T_FLOAT], ret: T_FLOAT },
  abs: { params: [T_INT], ret: T_INT },
  floor: { params: [T_FLOAT], ret: T_FLOAT },
  ceil: { params: [T_FLOAT], ret: T_FLOAT },
  trunc: { params: [T_FLOAT], ret: T_FLOAT },
  min_f: { params: [T_FLOAT, T_FLOAT], ret: T_FLOAT },
  max_f: { params: [T_FLOAT, T_FLOAT], ret: T_FLOAT },
  min: { params: [T_INT, T_INT], ret: T_INT },
  max: { params: [T_INT, T_INT], ret: T_INT },
  sin: { params: [T_FLOAT], ret: T_FLOAT },
  cos: { params: [T_FLOAT], ret: T_FLOAT },
  atan2: { params: [T_FLOAT, T_FLOAT], ret: T_FLOAT },
  pow: { params: [T_FLOAT, T_FLOAT], ret: T_FLOAT },
  to_float: { params: [T_INT], ret: T_FLOAT },
  to_int: { params: [T_FLOAT], ret: T_INT },
  gc_collect: { params: [], ret: T_UNIT },
  gc_live_objects: { params: [], ret: T_INT },
  gc_alloc_count: { params: [], ret: T_INT },
  gc_free_count: { params: [], ret: T_INT },
  gc_collection_count: { params: [], ret: T_INT },
  gc_heap_used: { params: [], ret: T_INT },
  gc_heap_size: { params: [], ret: T_INT },
};

const POLY_BUILTINS = new Set(['print', 'len', 'push', 'pop', 'swap_remove', 'clear', 'reserve']);

function cloneAst(node) {
  if (node == null || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(cloneAst);
  const out = {};
  for (const k of Object.keys(node)) {
    if (k.startsWith('_')) continue; // strip cached semantic annotations
    out[k] = cloneAst(node[k]);
  }
  return out;
}

function checkProgram(program, file = '<input>', diagnostics = []) {
  const structDecls = new Map();
  const enumDecls = new Map();
  const fnDecls = new Map();
  const importDecls = new Map();
  const globalDecls = new Map();
  const globalOrder = [];

  function diag(severity, code, message, span, hint) {
    diagnostics.push(new Diagnostic({
      severity,
      code,
      message,
      file,
      line: span ? span.line : 1,
      col: span ? span.col : 1,
      endLine: span ? span.endLine : (span ? span.line : 1),
      endCol: span ? span.endCol : 2,
      hint: hint || null,
    }));
  }

  function err(code, message, span, hint) {
    diag('error', code, message, span, hint);
  }

  function warn(code, message, span, hint) {
    diag('warning', code, message, span, hint);
  }

  // Pass 1: collect top-level declarations
  for (const d of program.decls) {
    if (d.kind === 'StructDecl') {
      if (d.name === '<error>') continue;
      if (structDecls.has(d.name) || enumDecls.has(d.name)) {
        err('T001', `duplicate type name '${d.name}'`, d.span, `rename '${d.name}' to a unique type name`);
      } else {
        structDecls.set(d.name, d);
      }
    } else if (d.kind === 'EnumDecl') {
      if (d.name === '<error>') continue;
      if (enumDecls.has(d.name) || structDecls.has(d.name)) {
        err('T001', `duplicate type name '${d.name}'`, d.span, `rename '${d.name}' to a unique type name`);
      } else {
        enumDecls.set(d.name, d);
      }
    } else if (d.kind === 'FnDecl') {
      if (d.name === '<error>') continue;
      if (fnDecls.has(d.name) || importDecls.has(d.name) || SIMPLE_BUILTINS[d.name] || POLY_BUILTINS.has(d.name)) {
        err('T002', `duplicate or reserved function name '${d.name}'`, d.span, `choose a different name for function '${d.name}'`);
      } else {
        fnDecls.set(d.name, d);
      }
    } else if (d.kind === 'ImportFnDecl') {
      if (d.name === '<error>') continue;
      if (fnDecls.has(d.name) || importDecls.has(d.name)) {
        err('T002', `duplicate function name '${d.name}'`, d.span, `choose a different name for imported function '${d.name}'`);
      } else {
        importDecls.set(d.name, d);
      }
    } else if (d.kind === 'GlobalDecl') {
      if (d.name === '<error>') continue;
      if (globalDecls.has(d.name)) {
        err('T003', `duplicate global variable '${d.name}'`, d.span, `rename global '${d.name}'`);
      } else {
        globalDecls.set(d.name, d);
        globalOrder.push(d);
      }
    }
  }

  function resolveTypeNode(node, typeParamSet, allowUnknown = false) {
    if (!node) return T_UNIT;
    switch (node.kind) {
      case 'UnitType':
        return T_UNIT;
      case 'ArrayType':
        return tArray(resolveTypeNode(node.elem, typeParamSet, allowUnknown));
      case 'FnType':
        return tFn(
          node.params.map((p) => resolveTypeNode(p, typeParamSet, allowUnknown)),
          resolveTypeNode(node.ret, typeParamSet, allowUnknown),
        );
      case 'NamedType': {
        const n = node.name;
        if (n === '<error>') return T_ERROR;
        if (n === 'int') {
          if (node.typeArgs.length > 0) err('T004', `type 'int' does not take type arguments`, node.span);
          return T_INT;
        }
        if (n === 'float') {
          if (node.typeArgs.length > 0) err('T004', `type 'float' does not take type arguments`, node.span);
          return T_FLOAT;
        }
        if (n === 'bool') {
          if (node.typeArgs.length > 0) err('T004', `type 'bool' does not take type arguments`, node.span);
          return T_BOOL;
        }
        if (n === 'str') {
          if (node.typeArgs.length > 0) err('T004', `type 'str' does not take type arguments`, node.span);
          return T_STR;
        }
        if (n === 'unit') return T_UNIT;
        if (typeParamSet && typeParamSet.has(n)) {
          if (node.typeArgs.length > 0) err('T004', `type parameter '${n}' does not take type arguments`, node.span);
          return tParam(n);
        }
        if (structDecls.has(n)) {
          const sd = structDecls.get(n);
          const args = node.typeArgs.map((a) => resolveTypeNode(a, typeParamSet, allowUnknown));
          if (args.length !== sd.typeParams.length) {
            err(
              'T005',
              `struct '${n}' expects ${sd.typeParams.length} type argument(s), found ${args.length}`,
              node.span,
              sd.typeParams.length > 0
                ? `write \`${n}<${sd.typeParams.join(', ')}>\``
                : `remove the type arguments from '${n}'`,
            );
            return T_ERROR;
          }
          return tStruct(n, args);
        }
        if (enumDecls.has(n)) {
          const ed = enumDecls.get(n);
          const args = node.typeArgs.map((a) => resolveTypeNode(a, typeParamSet, allowUnknown));
          if (args.length !== ed.typeParams.length) {
            err(
              'T005',
              `enum '${n}' expects ${ed.typeParams.length} type argument(s), found ${args.length}`,
              node.span,
              ed.typeParams.length > 0
                ? `write \`${n}<${ed.typeParams.join(', ')}>\``
                : `remove the type arguments from '${n}'`,
            );
            return T_ERROR;
          }
          return tEnum(n, args);
        }
        if (!allowUnknown) {
          err(
            'T006',
            `unknown type '${n}'`,
            node.span,
            n === 'string'
              ? `did you mean 'str'?`
              : n === 'i32' || n === 'number'
                ? `use 'int' or 'float'`
                : n === 'boolean'
                  ? `did you mean 'bool'?`
                  : n === 'void'
                    ? `use '()' for unit/void`
                    : `check the spelling or declare struct/enum '${n}'`,
          );
        }
        return T_ERROR;
      }
      default:
        return T_ERROR;
    }
  }

  // Pass 2a: resolve struct fields, enum variants, function signatures, import signatures
  const structSchemas = new Map();
  for (const [name, sd] of structDecls) {
    const tp = new Set(sd.typeParams);
    const seen = new Set();
    const fields = [];
    for (const f of sd.fields) {
      if (seen.has(f.name)) {
        err('T007', `duplicate field '${f.name}' in struct '${name}'`, f.span);
      } else {
        seen.add(f.name);
        fields.push({ name: f.name, type: resolveTypeNode(f.type, tp) });
      }
    }
    structSchemas.set(name, { name, typeParams: sd.typeParams, fields, decl: sd });
  }

  const enumSchemas = new Map();
  for (const [name, ed] of enumDecls) {
    const tp = new Set(ed.typeParams);
    const seen = new Set();
    const variants = [];
    for (let i = 0; i < ed.variants.length; i++) {
      const v = ed.variants[i];
      if (seen.has(v.name)) {
        err('T008', `duplicate variant '${v.name}' in enum '${name}'`, v.span);
      } else {
        seen.add(v.name);
        variants.push({
          name: v.name,
          tag: i,
          fields: v.fields.map((ft) => resolveTypeNode(ft, tp)),
        });
      }
    }
    enumSchemas.set(name, { name, typeParams: ed.typeParams, variants, decl: ed });
  }

  const fnSchemas = new Map();
  for (const [name, fd] of fnDecls) {
    const tp = new Set(fd.typeParams);
    const params = fd.params.map((p) => ({ name: p.name, mutable: p.mutable, type: resolveTypeNode(p.type, tp) }));
    const ret = fd.retType ? resolveTypeNode(fd.retType, tp) : T_UNIT;
    fnSchemas.set(name, { name, typeParams: fd.typeParams, params, ret, exported: fd.exported, decl: fd });
  }

  const importSchemas = new Map();
  for (const [name, im] of importDecls) {
    const params = im.params.map((p) => ({ name: p.name, type: resolveTypeNode(p.type, null) }));
    const ret = im.retType ? resolveTypeNode(im.retType, null) : T_UNIT;
    importSchemas.set(name, { name, params, ret, decl: im });
  }

  function structFieldsFor(type) {
    const schema = structSchemas.get(type.name);
    if (!schema) return [];
    const map = new Map();
    for (let i = 0; i < schema.typeParams.length; i++) {
      map.set(schema.typeParams[i], type.typeArgs[i]);
    }
    return schema.fields.map((f) => ({ name: f.name, type: substType(f.type, map) }));
  }

  function enumVariantsFor(type) {
    const schema = enumSchemas.get(type.name);
    if (!schema) return [];
    const map = new Map();
    for (let i = 0; i < schema.typeParams.length; i++) {
      map.set(schema.typeParams[i], type.typeArgs[i]);
    }
    return schema.variants.map((v) => ({
      name: v.name,
      tag: v.tag,
      fields: v.fields.map((ft) => substType(ft, map)),
    }));
  }

  function assignable(expected, actual) {
    if (!expected || !actual) return true;
    if (expected.tag === 'error' || actual.tag === 'error') return true;
    if (actual.tag === 'never') return true;
    return typesEqual(expected, actual);
  }

  // Unifies patternType (containing tParam names from `tparamSet`) against concreteType,
  // recording bindings in `bindings` Map.
  function unifyTypeParams(pat, conc, tparamSet, bindings) {
    if (!pat || !conc || conc.tag === 'error' || conc.tag === 'never') return;
    if (pat.tag === 'tparam' && tparamSet.has(pat.name)) {
      if (!bindings.has(pat.name)) {
        bindings.set(pat.name, conc);
      }
      return;
    }
    if (pat.tag === 'array' && conc.tag === 'array') {
      unifyTypeParams(pat.elem, conc.elem, tparamSet, bindings);
      return;
    }
    if ((pat.tag === 'struct' || pat.tag === 'enum') && pat.tag === conc.tag && pat.name === conc.name) {
      for (let i = 0; i < Math.min(pat.typeArgs.length, conc.typeArgs.length); i++) {
        unifyTypeParams(pat.typeArgs[i], conc.typeArgs[i], tparamSet, bindings);
      }
      return;
    }
    if (pat.tag === 'fn' && conc.tag === 'fn' && pat.params.length === conc.params.length) {
      for (let i = 0; i < pat.params.length; i++) {
        unifyTypeParams(pat.params[i], conc.params[i], tparamSet, bindings);
      }
      unifyTypeParams(pat.ret, conc.ret, tparamSet, bindings);
    }
  }

  // --- Monomorphization registries ---
  const monoStructs = new Map(); // typeKey -> { key, mangledName, type, fields }
  const monoEnums = new Map();   // typeKey -> { key, mangledName, type, variants }
  const monoFns = new Map();     // key -> { key, mangledName, origName, typeArgs, params, ret, body, exported, captures, closures }
  const fnWorklist = [];
  let nextVarId = 1;
  let nextClosureId = 1;
  const globalInfos = new Map(); // name -> { id, name, type, mutable, isConst, initExpr }

  function registerConcreteType(t) {
    if (!t || containsTParam(t) || t.tag === 'error' || t.tag === 'never') return;
    if (t.tag === 'array') {
      registerConcreteType(t.elem);
      return;
    }
    if (t.tag === 'fn') {
      t.params.forEach(registerConcreteType);
      registerConcreteType(t.ret);
      return;
    }
    if (t.tag === 'struct') {
      const k = typeKey(t);
      if (monoStructs.has(k)) return;
      const fields = structFieldsFor(t);
      const info = {
        key: k,
        mangledName: t.typeArgs.length ? `${t.name}_${mangleType(t)}` : t.name,
        type: t,
        fields,
      };
      monoStructs.set(k, info);
      for (const f of fields) registerConcreteType(f.type);
      return;
    }
    if (t.tag === 'enum') {
      const k = typeKey(t);
      if (monoEnums.has(k)) return;
      const variants = enumVariantsFor(t);
      const info = {
        key: k,
        mangledName: t.typeArgs.length ? `${t.name}_${mangleType(t)}` : t.name,
        type: t,
        variants,
      };
      monoEnums.set(k, info);
      for (const v of variants) v.fields.forEach(registerConcreteType);
    }
  }

  function requestMonoFn(name, typeArgs, span, callDepth = 0) {
    const schema = fnSchemas.get(name);
    if (!schema) return null;
    if (typeArgs.some(containsTParam)) return null;
    if (callDepth > 32) {
      err('T099', `monomorphization depth exceeded for generic function '${name}'`, span, 'check for infinite generic recursion');
      return null;
    }
    const key = typeArgs.length > 0 ? `${name}<${typeArgs.map(typeKey).join(',')}>` : name;
    const mangledName = typeArgs.length > 0
      ? `${name}__${typeArgs.map(mangleType).join('__')}`
      : name;
    if (monoFns.has(key)) return monoFns.get(key);

    const mapping = new Map();
    for (let i = 0; i < schema.typeParams.length; i++) {
      mapping.set(schema.typeParams[i], typeArgs[i]);
    }
    const params = schema.params.map((p) => ({
      name: p.name,
      mutable: p.mutable,
      type: substType(p.type, mapping),
    }));
    const ret = substType(schema.ret, mapping);
    const entry = {
      key,
      mangledName,
      origName: name,
      typeArgs,
      typeParamMap: mapping,
      params,
      ret,
      exported: schema.exported && typeArgs.length === 0,
      decl: schema.decl,
      body: cloneAst(schema.decl.body),
      closures: [],
      callDepth,
      checked: false,
    };
    monoFns.set(key, entry);
    fnWorklist.push(entry);
    params.forEach((p) => registerConcreteType(p.type));
    registerConcreteType(ret);
    return entry;
  }

  // --- Exhaustiveness & Reachability (Maranget-style matrix) ---
  function normalizePat(pat, type, enumInfo) {
    if (!pat) return [{ kind: 'wild' }];
    switch (pat.kind) {
      case 'WildcardPat':
        return [{ kind: 'wild' }];
      case 'OrPat': {
        const out = [];
        for (const sub of pat.patterns) out.push(...normalizePat(sub, type, enumInfo));
        return out;
      }
      case 'LitPat':
        if (pat.litKind === 'bool') return [{ kind: 'ctor', key: pat.value ? 'true' : 'false', label: String(pat.value), args: [] }];
        if (pat.litKind === 'int') return [{ kind: 'ctor', key: `i:${pat.value}`, label: String(pat.value), args: [] }];
        if (pat.litKind === 'str') return [{ kind: 'ctor', key: `s:${pat.value}`, label: JSON.stringify(pat.value), args: [] }];
        return [{ kind: 'wild' }];
      case 'BindPat':
        // If bare name matches a unit variant of the enum, treat as variant pattern.
        if (enumInfo && enumInfo.variants.some((v) => v.name === pat.name && v.fields.length === 0)) {
          return [{ kind: 'ctor', key: pat.name, label: `${enumInfo.name}::${pat.name}`, args: [] }];
        }
        return [{ kind: 'wild' }];
      case 'VariantPat': {
        if (!enumInfo) return [{ kind: 'wild' }];
        const v = enumInfo.variants.find((vt) => vt.name === pat.variant);
        if (!v) return [{ kind: 'wild' }];
        const subArgs = [];
        for (let i = 0; i < v.fields.length; i++) {
          const ft = v.fields[i];
          const subEnum = ft.tag === 'enum' ? { name: ft.name, variants: enumVariantsFor(ft) } : null;
          const norm = normalizePat(pat.args[i], ft, subEnum);
          subArgs.push(norm[0] || { kind: 'wild' });
        }
        return [{
          kind: 'ctor',
          key: v.name,
          label: `${enumInfo.name}::${v.name}`,
          args: subArgs,
        }];
      }
      default:
        return [{ kind: 'wild' }];
    }
  }

  function fullSignature(type) {
    if (!type) return null;
    if (type.tag === 'bool') {
      return [
        { key: 'true', label: 'true', fieldTypes: [] },
        { key: 'false', label: 'false', fieldTypes: [] },
      ];
    }
    if (type.tag === 'enum') {
      const vs = enumVariantsFor(type);
      return vs.map((v) => ({
        key: v.name,
        label: `${type.name}::${v.name}`,
        fieldTypes: v.fields,
      }));
    }
    return null; // infinite domain (int, float, str, struct, array, fn)
  }

  function specializeMatrix(matrix, ctorKey, arity) {
    const out = [];
    for (const row of matrix) {
      const head = row[0];
      const tail = row.slice(1);
      if (head.kind === 'ctor') {
        if (head.key === ctorKey) out.push(head.args.concat(tail));
      } else {
        out.push(Array(arity).fill({ kind: 'wild' }).concat(tail));
      }
    }
    return out;
  }

  function defaultMatrix(matrix) {
    const out = [];
    for (const row of matrix) {
      if (row[0].kind === 'wild') out.push(row.slice(1));
    }
    return out;
  }

  function presentCtors(matrix) {
    const set = new Set();
    for (const row of matrix) {
      if (row[0].kind === 'ctor') set.add(row[0].key);
    }
    return set;
  }

  function isUseful(matrix, vec, types) {
    if (matrix.length === 0) return true;
    if (types.length === 0) return false;
    const head = vec[0];
    const tail = vec.slice(1);
    const t0 = types[0];
    const tRest = types.slice(1);

    if (head.kind === 'ctor') {
      const sig = fullSignature(t0);
      const spec = sig ? sig.find((s) => s.key === head.key) : null;
      const fieldTypes = spec ? spec.fieldTypes : [];
      return isUseful(
        specializeMatrix(matrix, head.key, fieldTypes.length),
        head.args.concat(tail),
        fieldTypes.concat(tRest),
      );
    }

    // Wildcard head
    const sig = fullSignature(t0);
    const seen = presentCtors(matrix);
    if (sig && sig.every((s) => seen.has(s.key))) {
      for (const s of sig) {
        const subWilds = Array(s.fieldTypes.length).fill({ kind: 'wild' });
        if (isUseful(specializeMatrix(matrix, s.key, s.fieldTypes.length), subWilds.concat(tail), s.fieldTypes.concat(tRest))) {
          return true;
        }
      }
      return false;
    }
    return isUseful(defaultMatrix(matrix), tail, tRest);
  }

  function findMissingWitness(matrix, types) {
    if (types.length === 0) return matrix.length === 0 ? [] : null;
    const t0 = types[0];
    const tRest = types.slice(1);
    if (matrix.length === 0) {
      const restW = findMissingWitness([], tRest);
      return ['_'].concat(restW || []);
    }

    const sig = fullSignature(t0);
    const seen = presentCtors(matrix);

    if (sig && sig.every((s) => seen.has(s.key))) {
      for (const s of sig) {
        const subW = findMissingWitness(specializeMatrix(matrix, s.key, s.fieldTypes.length), s.fieldTypes.concat(tRest));
        if (subW) {
          const argStrs = subW.slice(0, s.fieldTypes.length);
          const tailStrs = subW.slice(s.fieldTypes.length);
          const patStr = argStrs.length > 0 ? `${s.label}(${argStrs.join(', ')})` : s.label;
          return [patStr].concat(tailStrs);
        }
      }
      return null;
    }

    // Incomplete signature or infinite domain
    const defW = findMissingWitness(defaultMatrix(matrix), tRest);
    if (!defW) return null;
    if (sig) {
      const missing = sig.find((s) => !seen.has(s.key));
      if (missing) {
        const patStr = missing.fieldTypes.length > 0
          ? `${missing.label}(${missing.fieldTypes.map(() => '_').join(', ')})`
          : missing.label;
        return [patStr].concat(defW);
      }
    }
    return ['_'].concat(defW);
  }

  // Expand or-patterns in a pattern cleanly into normalized arrays for exhaustiveness checking
  function expandPatRows(pat, type) {
    const enumInfo = type && type.tag === 'enum' ? { name: type.name, variants: enumVariantsFor(type) } : null;
    if (!pat) return [{ kind: 'wild' }];
    if (pat.kind === 'OrPat') {
      const res = [];
      for (const p of pat.patterns) res.push(...expandPatRows(p, type));
      return res;
    }
    if (pat.kind === 'VariantPat' && enumInfo) {
      const v = enumInfo.variants.find((vt) => vt.name === pat.variant);
      if (!v) return [{ kind: 'wild' }];
      // Cartesian product of sub-or-patterns
      let combos = [[]];
      for (let i = 0; i < v.fields.length; i++) {
        const subRows = expandPatRows(pat.args[i], v.fields[i]);
        const next = [];
        for (const c of combos) {
          for (const sr of subRows) next.push(c.concat([sr]));
        }
        combos = next;
      }
      return combos.map((args) => ({
        kind: 'ctor',
        key: v.name,
        label: `${enumInfo.name}::${v.name}`,
        args,
      }));
    }
    return normalizePat(pat, type, enumInfo);
  }

  // --- Checker core for a single function/closure/global context ---
  function createChecker(opts) {
    const {
      isMonomorph = false,
      typeParamMap = new Map(),
      typeParamSet = new Set(),
      callDepth = 0,
      emitDiagnostics = true,
      ownerEntry = null,
    } = opts;

    const myErr = (code, msg, span, hint) => {
      if (emitDiagnostics) err(code, msg, span, hint);
    };
    const myWarn = (code, msg, span, hint) => {
      if (emitDiagnostics) warn(code, msg, span, hint);
    };

    const fnStack = [];

    function pushFnCtx(retType, name, isClosure) {
      const ctx = {
        id: nextClosureId++,
        name: name || '<anon>',
        retType,
        isClosure,
        scopes: [new Map()],
        locals: [],
        captures: [],       // array of varInfo captured from enclosing functions
        captureIds: new Set(),
        loopDepth: 0,
        parent: fnStack.length > 0 ? fnStack[fnStack.length - 1] : null,
      };
      fnStack.push(ctx);
      return ctx;
    }

    function curFn() {
      return fnStack[fnStack.length - 1];
    }

    function popFnCtx() {
      return fnStack.pop();
    }

    function pushScope() {
      curFn().scopes.push(new Map());
    }

    function popScope() {
      curFn().scopes.pop();
    }

    function declareVar(name, type, mutable, span, isParam = false) {
      const fn = curFn();
      const info = {
        id: nextVarId++,
        name,
        type,
        mutable,
        isParam,
        isGlobal: false,
        ownerFnId: fn.id,
        captured: false,
        boxed: false,
        span,
      };
      fn.scopes[fn.scopes.length - 1].set(name, info);
      fn.locals.push(info);
      if (isMonomorph) registerConcreteType(type);
      return info;
    }

    function lookupVar(name) {
      const cur = curFn();
      for (let fi = fnStack.length - 1; fi >= 0; fi--) {
        const fc = fnStack[fi];
        for (let si = fc.scopes.length - 1; si >= 0; si--) {
          if (fc.scopes[si].has(name)) {
            const info = fc.scopes[si].get(name);
            if (fc.id !== cur.id) {
              // Capture transitively through every intermediate closure frame!
              info.captured = true;
              if (info.mutable) info.boxed = true;
              for (let j = fi + 1; j < fnStack.length; j++) {
                const ic = fnStack[j];
                if (!ic.captureIds.has(info.id)) {
                  ic.captureIds.add(info.id);
                  ic.captures.push(info);
                }
              }
            }
            return info;
          }
        }
      }
      if (globalInfos.has(name)) {
        return globalInfos.get(name);
      }
      return null;
    }

    function resolveType(node) {
      const raw = resolveTypeNode(node, typeParamSet);
      return typeParamMap.size > 0 ? substType(raw, typeParamMap) : raw;
    }

    function checkMatchPat(pat, scrutType, armSpan) {
      const enumInfo = scrutType && scrutType.tag === 'enum'
        ? { name: scrutType.name, variants: enumVariantsFor(scrutType) }
        : null;

      function bind(p, ty, allowBindings) {
        if (!p) return;
        switch (p.kind) {
          case 'WildcardPat':
            return;
          case 'BindPat': {
            if (enumInfo && enumInfo.variants.some((v) => v.name === p.name && v.fields.length === 0)) {
              p._isVariant = true;
              p._enumType = scrutType;
              p._variant = enumInfo.variants.find((v) => v.name === p.name);
              return;
            }
            if (enumInfo && enumInfo.variants.some((v) => v.name === p.name && v.fields.length > 0)) {
              const v = enumInfo.variants.find((vt) => vt.name === p.name);
              myErr('T041', `variant '${enumInfo.name}::${p.name}' expects ${v.fields.length} field pattern(s)`, p.span, `write \`${p.name}(${v.fields.map(() => '_').join(', ')})\``);
              return;
            }
            if (!allowBindings) {
              myErr('T042', `variable binding '${p.name}' is not allowed inside an or-pattern (\`|\`)`, p.span, 'use `_` or split into separate match arms');
              return;
            }
            p._var = declareVar(p.name, ty, false, p.span);
            return;
          }
          case 'LitPat': {
            const litType = p.litKind === 'int' ? T_INT : p.litKind === 'bool' ? T_BOOL : T_STR;
            if (!assignable(ty, litType)) {
              myErr('T043', `pattern literal of type '${typeToString(litType)}' does not match '${typeToString(ty)}'`, p.span);
            }
            return;
          }
          case 'OrPat':
            for (const sub of p.patterns) bind(sub, ty, false);
            return;
          case 'VariantPat': {
            if (ty.tag === 'error') return;
            if (ty.tag !== 'enum') {
              myErr('T044', `cannot match enum variant '${p.variant}' against non-enum type '${typeToString(ty)}'`, p.span);
              return;
            }
            if (p.enumName && p.enumName !== ty.name) {
              myErr('T045', `pattern belongs to enum '${p.enumName}', expected '${ty.name}'`, p.span, `use \`${ty.name}::${p.variant}\``);
              return;
            }
            const variants = enumVariantsFor(ty);
            const v = variants.find((vt) => vt.name === p.variant);
            if (!v) {
              myErr('T046', `enum '${ty.name}' has no variant '${p.variant}'`, p.span, `available variants: ${variants.map((vt) => vt.name).join(', ')}`);
              return;
            }
            if (p.args.length !== v.fields.length) {
              myErr('T047', `variant '${ty.name}::${p.variant}' expects ${v.fields.length} field(s), found ${p.args.length}`, p.span);
              return;
            }
            p._enumType = ty;
            p._variant = v;
            for (let i = 0; i < v.fields.length; i++) {
              bind(p.args[i], v.fields[i], allowBindings);
            }
            return;
          }
        }
      }
      bind(pat, scrutType, true);
    }

    function checkBlock(block, expectedType) {
      pushScope();
      let diverged = false;
      for (const stmt of block.stmts) {
        const sType = checkStmt(stmt);
        if (sType && sType.tag === 'never') diverged = true;
      }
      let result = T_UNIT;
      if (block.tail) {
        result = checkExpr(block.tail, expectedType);
      } else if (diverged) {
        result = T_NEVER;
      }
      popScope();
      block._type = result;
      return result;
    }

    function checkStmt(stmt) {
      switch (stmt.kind) {
        case 'Let': {
          let annotated = stmt.type ? resolveType(stmt.type) : null;
          let initType = checkExpr(stmt.init, annotated);
          if (annotated) {
            if (!assignable(annotated, initType)) {
              myErr(
                'T010',
                `type mismatch in 'let ${stmt.name}': expected '${typeToString(annotated)}', found '${typeToString(initType)}'`,
                stmt.init.span,
                hintForMismatch(annotated, initType),
              );
            }
            initType = annotated;
          }
          if (initType.tag === 'unit' && stmt.init.kind !== 'UnitLit' && stmt.init.kind !== 'ErrorExpr' && !annotated) {
            // Allow unit bindings silently (e.g. let _ = foo())
          }
          stmt._var = declareVar(stmt.name, initType, stmt.mutable, stmt.span);
          return T_UNIT;
        }
        case 'ExprStmt': {
          const t = checkExpr(stmt.expr, null);
          return t && t.tag === 'never' ? T_NEVER : T_UNIT;
        }
        case 'Return': {
          const fn = curFn();
          if (stmt.value) {
            const valType = checkExpr(stmt.value, fn.retType);
            if (!assignable(fn.retType, valType)) {
              myErr(
                'T011',
                `return type mismatch: expected '${typeToString(fn.retType)}', found '${typeToString(valType)}'`,
                stmt.value.span,
                hintForMismatch(fn.retType, valType),
              );
            }
          } else if (fn.retType.tag !== 'unit' && fn.retType.tag !== 'error') {
            myErr(
              'T012',
              `missing return value: function expects '${typeToString(fn.retType)}'`,
              stmt.span,
              `return a value of type '${typeToString(fn.retType)}'`,
            );
          }
          return T_NEVER;
        }
        case 'Break':
          if (curFn().loopDepth === 0) {
            myErr('T013', '`break` can only be used inside a loop', stmt.span, 'remove `break` or move it inside a `while` / `for` loop');
          }
          return T_NEVER;
        case 'Continue':
          if (curFn().loopDepth === 0) {
            myErr('T014', '`continue` can only be used inside a loop', stmt.span, 'remove `continue` or move it inside a `while` / `for` loop');
          }
          return T_NEVER;
        case 'While': {
          const condT = checkExpr(stmt.cond, T_BOOL);
          if (!assignable(T_BOOL, condT)) {
            myErr('T015', `'while' condition must be 'bool', found '${typeToString(condT)}'`, stmt.cond.span, 'use a comparison like `x > 0` or `flag == true`');
          }
          curFn().loopDepth++;
          checkBlock(stmt.body, T_UNIT);
          curFn().loopDepth--;
          return T_UNIT;
        }
        case 'ForRange': {
          const sT = checkExpr(stmt.start, T_INT);
          const eT = checkExpr(stmt.end, T_INT);
          if (!assignable(T_INT, sT)) myErr('T016', `range start must be 'int', found '${typeToString(sT)}'`, stmt.start.span);
          if (!assignable(T_INT, eT)) myErr('T016', `range end must be 'int', found '${typeToString(eT)}'`, stmt.end.span);
          pushScope();
          stmt._var = declareVar(stmt.name, T_INT, false, stmt.span);
          curFn().loopDepth++;
          checkBlock(stmt.body, T_UNIT);
          curFn().loopDepth--;
          popScope();
          return T_UNIT;
        }
        case 'ForIn': {
          const iterT = checkExpr(stmt.iter, null);
          let elemT = T_ERROR;
          if (iterT.tag === 'array') {
            elemT = iterT.elem;
          } else if (iterT.tag !== 'error') {
            myErr('T017', `cannot iterate over type '${typeToString(iterT)}'`, stmt.iter.span, 'iterate over an array `[T]` or a range `0..n`');
          }
          pushScope();
          stmt._var = declareVar(stmt.name, elemT, false, stmt.span);
          curFn().loopDepth++;
          checkBlock(stmt.body, T_UNIT);
          curFn().loopDepth--;
          popScope();
          return T_UNIT;
        }
      }
      return T_UNIT;
    }

    function hintForMismatch(expected, actual) {
      if (expected.tag === 'float' && actual.tag === 'int') {
        return `convert explicitly with \`as float\` (e.g. \`value as float\`)`;
      }
      if (expected.tag === 'int' && actual.tag === 'float') {
        return `convert explicitly with \`as int\` (e.g. \`value as int\`)`;
      }
      if (expected.tag === 'str' && actual.tag === 'int') {
        return `convert using \`int_to_str(value)\``;
      }
      if (expected.tag === 'str' && actual.tag === 'float') {
        return `convert using \`float_to_str(value)\``;
      }
      if (expected.tag === 'str' && actual.tag === 'bool') {
        return `convert using \`bool_to_str(value)\``;
      }
      return null;
    }

    function checkExpr(expr, expected) {
      const ty = checkExprInner(expr, expected);
      expr._type = ty;
      if (isMonomorph) registerConcreteType(ty);
      return ty;
    }

    function checkExprInner(expr, expected) {
      if (!expr) return T_UNIT;
      switch (expr.kind) {
        case 'ErrorExpr': return T_ERROR;
        case 'IntLit': return T_INT;
        case 'FloatLit': return T_FLOAT;
        case 'BoolLit': return T_BOOL;
        case 'StrLit': return T_STR;
        case 'UnitLit': return T_UNIT;

        case 'Ident': {
          // Bare enum unit variant when expected type is an enum!
          if (expected && expected.tag === 'enum') {
            const vs = enumVariantsFor(expected);
            const v = vs.find((vt) => vt.name === expr.name);
            if (v && v.fields.length === 0 && !lookupVar(expr.name)) {
              expr._kind = 'enum_unit';
              expr._enumType = expected;
              expr._variant = v;
              return expected;
            }
          }
          const v = lookupVar(expr.name);
          if (v) {
            expr._kind = v.isGlobal ? 'global' : 'local';
            expr._var = v;
            return v.type;
          }
          // Named function used as first-class value!
          if (fnSchemas.has(expr.name)) {
            const fs = fnSchemas.get(expr.name);
            if (fs.typeParams.length > 0) {
              myErr('T018', `generic function '${expr.name}' cannot be used as a value without type arguments`, expr.span, `wrap it in a closure like \`fn(x) => ${expr.name}(x)\``);
              return T_ERROR;
            }
            const fType = tFn(fs.params.map((p) => p.type), fs.ret);
            expr._kind = 'fn_val';
            expr._fnName = expr.name;
            if (isMonomorph) {
              expr._monoFn = requestMonoFn(expr.name, [], expr.span, callDepth + 1);
            }
            return fType;
          }
          if (importSchemas.has(expr.name)) {
            const im = importSchemas.get(expr.name);
            myErr('T018', `imported function '${expr.name}' cannot be passed as a value directly`, expr.span, `wrap it in a closure`);
            return T_ERROR;
          }
          myErr('T019', `undefined identifier '${expr.name}'`, expr.span, `check spelling or declare '${expr.name}' with \`let ${expr.name} = ...\``);
          return T_ERROR;
        }

        case 'Unary': {
          const opT = checkExpr(expr.operand, expr.op === '!' ? T_BOOL : null);
          if (opT.tag === 'error') return T_ERROR;
          if (expr.op === '-') {
            if (opT.tag === 'int' || opT.tag === 'float') return opT;
            myErr('T020', `unary '-' cannot be applied to '${typeToString(opT)}'`, expr.span);
            return T_ERROR;
          }
          if (expr.op === '!') {
            if (opT.tag === 'bool') return T_BOOL;
            myErr('T020', `unary '!' expects 'bool', found '${typeToString(opT)}'`, expr.span);
            return T_ERROR;
          }
          if (expr.op === '~') {
            if (opT.tag === 'int') return T_INT;
            myErr('T020', `bitwise '~' expects 'int', found '${typeToString(opT)}'`, expr.span);
            return T_ERROR;
          }
          return T_ERROR;
        }

        case 'Binary': {
          const lt = checkExpr(expr.left, (expr.op === '&&' || expr.op === '||') ? T_BOOL : null);
          const rt = checkExpr(expr.right, (expr.op === '&&' || expr.op === '||') ? T_BOOL : lt);
          if (lt.tag === 'error' || rt.tag === 'error') return T_ERROR;
          const op = expr.op;

          if (op === '&&' || op === '||') {
            if (lt.tag !== 'bool' || rt.tag !== 'bool') {
              myErr('T021', `logical '${op}' expects 'bool' operands, found '${typeToString(lt)}' and '${typeToString(rt)}'`, expr.span);
              return T_ERROR;
            }
            return T_BOOL;
          }
          if (op === '+' && lt.tag === 'str' && rt.tag === 'str') {
            return T_STR;
          }
          if (op === '+' || op === '-' || op === '*' || op === '/' || op === '%') {
            if (lt.tag === 'int' && rt.tag === 'int') return T_INT;
            if (lt.tag === 'float' && rt.tag === 'float') return T_FLOAT;
            myErr(
              'T022',
              `operator '${op}' cannot be applied to '${typeToString(lt)}' and '${typeToString(rt)}'`,
              expr.span,
              (lt.tag === 'int' && rt.tag === 'float') || (lt.tag === 'float' && rt.tag === 'int')
                ? `cast explicitly using \`as float\` or \`as int\``
                : op === '+' && (lt.tag === 'str' || rt.tag === 'str')
                  ? `convert non-string operand with \`int_to_str\` / \`float_to_str\` / \`bool_to_str\``
                  : null,
            );
            return T_ERROR;
          }
          if (op === '&' || op === '|' || op === '^' || op === '<<' || op === '>>') {
            if (lt.tag === 'int' && rt.tag === 'int') return T_INT;
            myErr('T022', `bitwise '${op}' expects 'int' operands, found '${typeToString(lt)}' and '${typeToString(rt)}'`, expr.span);
            return T_ERROR;
          }
          if (op === '<' || op === '<=' || op === '>' || op === '>=') {
            if ((lt.tag === 'int' && rt.tag === 'int') || (lt.tag === 'float' && rt.tag === 'float') || (lt.tag === 'str' && rt.tag === 'str')) {
              return T_BOOL;
            }
            myErr('T022', `comparison '${op}' cannot compare '${typeToString(lt)}' and '${typeToString(rt)}'`, expr.span, hintForMismatch(lt, rt));
            return T_ERROR;
          }
          if (op === '==' || op === '!=') {
            if (!typesEqual(lt, rt)) {
              myErr('T022', `cannot compare '${typeToString(lt)}' and '${typeToString(rt)}' with '${op}'`, expr.span, hintForMismatch(lt, rt));
              return T_ERROR;
            }
            return T_BOOL;
          }
          return T_ERROR;
        }

        case 'Cast': {
          const srcT = checkExpr(expr.expr, null);
          const dstT = resolveType(expr.targetType);
          if (srcT.tag === 'error' || dstT.tag === 'error') return dstT;
          if ((srcT.tag === 'int' && dstT.tag === 'float') ||
              (srcT.tag === 'float' && dstT.tag === 'int') ||
              (srcT.tag === 'bool' && dstT.tag === 'int') ||
              typesEqual(srcT, dstT)) {
            return dstT;
          }
          myErr('T023', `invalid cast from '${typeToString(srcT)}' to '${typeToString(dstT)}'`, expr.span, `supported casts are int <-> float and bool -> int`);
          return T_ERROR;
        }

        case 'Assign': {
          const tgt = expr.target;
          let targetT = T_ERROR;
          if (tgt.kind === 'Ident') {
            const v = lookupVar(tgt.name);
            if (!v) {
              myErr('T019', `undefined variable '${tgt.name}'`, tgt.span);
            } else {
              tgt._kind = v.isGlobal ? 'global' : 'local';
              tgt._var = v;
              if (!v.mutable) {
                myErr('T024', `cannot reassign immutable variable '${tgt.name}'`, expr.span, `declare it mutable with \`let mut ${tgt.name} = ...\``);
              }
              targetT = v.type;
            }
          } else if (tgt.kind === 'Field' || tgt.kind === 'Index') {
            targetT = checkExpr(tgt, null);
          } else {
            myErr('T025', `invalid assignment target`, tgt.span, 'assign to a variable, struct field, or array element');
          }

          const valT = checkExpr(expr.value, targetT);
          if (targetT.tag !== 'error' && valT.tag !== 'error') {
            if (expr.op === '=') {
              if (!assignable(targetT, valT)) {
                myErr('T026', `cannot assign '${typeToString(valT)}' to '${typeToString(targetT)}'`, expr.value.span, hintForMismatch(targetT, valT));
              }
            } else {
              const baseOp = expr.op.slice(0, -1);
              if (baseOp === '+' && targetT.tag === 'str' && valT.tag === 'str') {
                // ok
              } else if (!((targetT.tag === 'int' && valT.tag === 'int') || (targetT.tag === 'float' && valT.tag === 'float'))) {
                myErr('T026', `compound assignment '${expr.op}' cannot apply to '${typeToString(targetT)}' and '${typeToString(valT)}'`, expr.span);
              }
            }
          }
          return T_UNIT;
        }

        case 'Field': {
          const objT = checkExpr(expr.object, null);
          if (objT.tag === 'error') return T_ERROR;
          if (objT.tag !== 'struct') {
            myErr('T027', `type '${typeToString(objT)}' has no field '${expr.field}'`, expr.span);
            return T_ERROR;
          }
          const fields = structFieldsFor(objT);
          const idx = fields.findIndex((f) => f.name === expr.field);
          if (idx === -1) {
            myErr('T028', `struct '${objT.name}' has no field '${expr.field}'`, expr.span, `available fields: ${fields.map((f) => f.name).join(', ') || '(none)'}`);
            return T_ERROR;
          }
          expr._structType = objT;
          expr._fieldIndex = idx;
          return fields[idx].type;
        }

        case 'Index': {
          const objT = checkExpr(expr.object, null);
          const idxT = checkExpr(expr.index, T_INT);
          if (idxT.tag !== 'error' && idxT.tag !== 'int') {
            myErr('T029', `array index must be 'int', found '${typeToString(idxT)}'`, expr.index.span);
          }
          if (objT.tag === 'error') return T_ERROR;
          if (objT.tag !== 'array') {
            myErr('T030', `cannot index into non-array type '${typeToString(objT)}'`, expr.object.span);
            return T_ERROR;
          }
          return objT.elem;
        }

        case 'ArrayLit': {
          let elemT = expected && expected.tag === 'array' ? expected.elem : null;
          if (expr.elements.length === 0) {
            if (!elemT) {
              myErr('T031', `cannot infer element type of empty array literal '[]'`, expr.span, `add a type annotation like \`let xs: [int] = []\``);
              return T_ERROR;
            }
            return tArray(elemT);
          }
          const firstT = checkExpr(expr.elements[0], elemT);
          elemT = elemT || firstT;
          for (let i = 1; i < expr.elements.length; i++) {
            const et = checkExpr(expr.elements[i], elemT);
            if (!assignable(elemT, et)) {
              myErr('T032', `array element type mismatch: expected '${typeToString(elemT)}', found '${typeToString(et)}'`, expr.elements[i].span, hintForMismatch(elemT, et));
            }
          }
          return elemT.tag === 'error' ? T_ERROR : tArray(elemT);
        }

        case 'StructLit': {
          const schema = structSchemas.get(expr.name);
          if (!schema) {
            myErr('T033', `unknown struct '${expr.name}'`, expr.span, enumSchemas.has(expr.name) ? `'${expr.name}' is an enum; construct variants with \`${expr.name}::Variant\`` : null);
            for (const f of expr.fields) checkExpr(f.value, null);
            return T_ERROR;
          }
          const tpSet = new Set(schema.typeParams);
          const bindings = new Map();
          let explicitArgs = null;
          if (expr.typeArgs && expr.typeArgs.length > 0) {
            explicitArgs = expr.typeArgs.map(resolveType);
            if (explicitArgs.length !== schema.typeParams.length) {
              myErr('T005', `struct '${expr.name}' expects ${schema.typeParams.length} type argument(s), found ${explicitArgs.length}`, expr.span);
              return T_ERROR;
            }
            for (let i = 0; i < schema.typeParams.length; i++) bindings.set(schema.typeParams[i], explicitArgs[i]);
          } else if (expected && expected.tag === 'struct' && expected.name === expr.name) {
            for (let i = 0; i < schema.typeParams.length; i++) bindings.set(schema.typeParams[i], expected.typeArgs[i]);
          }

          const fieldMap = new Map(schema.fields.map((f) => [f.name, f]));
          const provided = new Set();
          for (const f of expr.fields) {
            const def = fieldMap.get(f.name);
            if (!def) {
              myErr('T028', `struct '${expr.name}' has no field '${f.name}'`, f.span);
              checkExpr(f.value, null);
              continue;
            }
            if (provided.has(f.name)) {
              myErr('T034', `duplicate field '${f.name}' in struct literal`, f.span);
            }
            provided.add(f.name);
            const expF = containsTParam(def.type) ? (bindings.size ? substType(def.type, bindings) : null) : def.type;
            const valT = checkExpr(f.value, expF && !containsTParam(expF) ? expF : null);
            if (!explicitArgs) {
              unifyTypeParams(def.type, valT, tpSet, bindings);
            }
            const resolvedF = substType(def.type, bindings);
            if (!containsTParam(resolvedF) && !assignable(resolvedF, valT)) {
              myErr('T035', `field '${f.name}' expects '${typeToString(resolvedF)}', found '${typeToString(valT)}'`, f.value.span, hintForMismatch(resolvedF, valT));
            }
          }
          for (const def of schema.fields) {
            if (!provided.has(def.name)) {
              myErr('T036', `missing field '${def.name}' in struct literal '${expr.name}'`, expr.span, `add \`${def.name}: value\``);
            }
          }
          const finalArgs = [];
          for (const tp of schema.typeParams) {
            if (!bindings.has(tp)) {
              myErr('T037', `cannot infer type parameter '${tp}' for struct '${expr.name}'`, expr.span, `specify type arguments like \`${expr.name}<int> { ... }\``);
              return T_ERROR;
            }
            finalArgs.push(bindings.get(tp));
          }
          const st = tStruct(expr.name, finalArgs);
          expr._structType = st;
          return st;
        }

        case 'EnumCtor': {
          const schema = enumSchemas.get(expr.enumName);
          if (!schema) {
            myErr('T038', `unknown enum '${expr.enumName}'`, expr.span);
            for (const a of expr.args) checkExpr(a, null);
            return T_ERROR;
          }
          const variant = schema.variants.find((v) => v.name === expr.variant);
          if (!variant) {
            myErr('T046', `enum '${expr.enumName}' has no variant '${expr.variant}'`, expr.span, `available variants: ${schema.variants.map((v) => v.name).join(', ')}`);
            for (const a of expr.args) checkExpr(a, null);
            return T_ERROR;
          }
          if (expr.args.length !== variant.fields.length) {
            myErr('T047', `variant '${expr.enumName}::${expr.variant}' expects ${variant.fields.length} argument(s), found ${expr.args.length}`, expr.span);
          }
          const tpSet = new Set(schema.typeParams);
          const bindings = new Map();
          let explicitArgs = null;
          if (expr.typeArgs && expr.typeArgs.length > 0) {
            explicitArgs = expr.typeArgs.map(resolveType);
            if (explicitArgs.length !== schema.typeParams.length) {
              myErr('T005', `enum '${expr.enumName}' expects ${schema.typeParams.length} type argument(s), found ${explicitArgs.length}`, expr.span);
              return T_ERROR;
            }
            for (let i = 0; i < schema.typeParams.length; i++) bindings.set(schema.typeParams[i], explicitArgs[i]);
          } else if (expected && expected.tag === 'enum' && expected.name === expr.enumName) {
            for (let i = 0; i < schema.typeParams.length; i++) bindings.set(schema.typeParams[i], expected.typeArgs[i]);
          }

          for (let i = 0; i < Math.min(expr.args.length, variant.fields.length); i++) {
            const ft = variant.fields[i];
            const expA = substType(ft, bindings);
            const at = checkExpr(expr.args[i], !containsTParam(expA) ? expA : null);
            if (!explicitArgs) unifyTypeParams(ft, at, tpSet, bindings);
            const resolvedA = substType(ft, bindings);
            if (!containsTParam(resolvedA) && !assignable(resolvedA, at)) {
              myErr('T035', `variant argument ${i + 1} expects '${typeToString(resolvedA)}', found '${typeToString(at)}'`, expr.args[i].span, hintForMismatch(resolvedA, at));
            }
          }
          const finalArgs = [];
          for (const tp of schema.typeParams) {
            if (!bindings.has(tp)) {
              myErr('T037', `cannot infer type parameter '${tp}' for enum '${expr.enumName}::${expr.variant}'`, expr.span, `add a type annotation or use turbofish \`${expr.enumName}::<int>::${expr.variant}\``);
              return T_ERROR;
            }
            finalArgs.push(bindings.get(tp));
          }
          const et = tEnum(expr.enumName, finalArgs);
          expr._enumType = et;
          expr._variant = { name: variant.name, tag: variant.tag, fields: variant.fields.map((f) => substType(f, bindings)) };
          return et;
        }

        case 'MethodCall': {
          const objT = checkExpr(expr.object, null);
          if (objT.tag === 'error') {
            expr.args.forEach((a) => checkExpr(a, null));
            return T_ERROR;
          }
          const m = expr.method;
          if (objT.tag === 'array') {
            if (!ARRAY_METHODS.has(m)) {
              myErr('T050', `array type '${typeToString(objT)}' has no method '${m}'`, expr.span, `available array methods: len, push, pop, swap_remove, clear, reserve`);
              expr.args.forEach((a) => checkExpr(a, null));
              return T_ERROR;
            }
            expr._builtinMethod = `arr_${m}`;
            if (m === 'len' || m === 'clear') {
              if (expr.args.length !== 0) myErr('T051', `method '${m}' takes 0 arguments, found ${expr.args.length}`, expr.span);
              return m === 'len' ? T_INT : T_UNIT;
            }
            if (m === 'pop') {
              if (expr.args.length !== 0) myErr('T051', `method 'pop' takes 0 arguments, found ${expr.args.length}`, expr.span);
              return objT.elem;
            }
            if (m === 'push') {
              if (expr.args.length !== 1) myErr('T051', `method 'push' takes 1 argument, found ${expr.args.length}`, expr.span);
              else {
                const at = checkExpr(expr.args[0], objT.elem);
                if (!assignable(objT.elem, at)) {
                  myErr('T052', `cannot push '${typeToString(at)}' into '${typeToString(objT)}'`, expr.args[0].span, hintForMismatch(objT.elem, at));
                }
              }
              return T_UNIT;
            }
            if (m === 'swap_remove') {
              if (expr.args.length !== 1) myErr('T051', `method 'swap_remove' takes 1 argument, found ${expr.args.length}`, expr.span);
              else {
                const at = checkExpr(expr.args[0], T_INT);
                if (!assignable(T_INT, at)) myErr('T052', `swap_remove index must be 'int', found '${typeToString(at)}'`, expr.args[0].span);
              }
              return objT.elem;
            }
            if (m === 'reserve') {
              if (expr.args.length !== 1) myErr('T051', `method 'reserve' takes 1 argument, found ${expr.args.length}`, expr.span);
              else {
                const at = checkExpr(expr.args[0], T_INT);
                if (!assignable(T_INT, at)) myErr('T052', `reserve capacity must be 'int', found '${typeToString(at)}'`, expr.args[0].span);
              }
              return T_UNIT;
            }
          }
          if (objT.tag === 'str') {
            if (!STR_METHODS.has(m)) {
              myErr('T050', `type 'str' has no method '${m}'`, expr.span, `available str methods: len, byte_at, slice, contains, starts_with`);
              expr.args.forEach((a) => checkExpr(a, null));
              return T_ERROR;
            }
            expr._builtinMethod = `str_${m}`;
            if (m === 'len') {
              if (expr.args.length !== 0) myErr('T051', `method 'len' takes 0 arguments`, expr.span);
              return T_INT;
            }
            if (m === 'byte_at') {
              if (expr.args.length !== 1) myErr('T051', `method 'byte_at' takes 1 argument`, expr.span);
              else {
                const at = checkExpr(expr.args[0], T_INT);
                if (!assignable(T_INT, at)) myErr('T052', `byte_at index must be 'int'`, expr.args[0].span);
              }
              return T_INT;
            }
            if (m === 'slice') {
              if (expr.args.length !== 2) myErr('T051', `method 'slice' takes 2 arguments (start, end)`, expr.span);
              else {
                const a0 = checkExpr(expr.args[0], T_INT);
                const a1 = checkExpr(expr.args[1], T_INT);
                if (!assignable(T_INT, a0) || !assignable(T_INT, a1)) myErr('T052', `slice indices must be 'int'`, expr.span);
              }
              return T_STR;
            }
            if (m === 'contains' || m === 'starts_with') {
              if (expr.args.length !== 1) myErr('T051', `method '${m}' takes 1 argument`, expr.span);
              else {
                const at = checkExpr(expr.args[0], T_STR);
                if (!assignable(T_STR, at)) myErr('T052', `method '${m}' expects 'str'`, expr.args[0].span);
              }
              return T_BOOL;
            }
          }
          if (objT.tag === 'struct') {
            const fields = structFieldsFor(objT);
            const fIdx = fields.findIndex((f) => f.name === m);
            if (fIdx !== -1 && fields[fIdx].type.tag === 'fn') {
              expr._structFnField = { structType: objT, fieldIndex: fIdx, fnType: fields[fIdx].type };
              return checkIndirectCall(fields[fIdx].type, expr.args, expr.span);
            }
          }
          myErr('T050', `type '${typeToString(objT)}' has no method '${m}'`, expr.span, fnSchemas.has(m) ? `did you mean free function \`${m}(...)\`?` : null);
          expr.args.forEach((a) => checkExpr(a, null));
          return T_ERROR;
        }

        case 'Call': {
          // Direct call to named function / builtin / import / bare enum constructor
          if (expr.callee.kind === 'Ident') {
            const name = expr.callee.name;

            // Bare enum payload constructor when expectedType is an enum!
            if (expected && expected.tag === 'enum' && !fnSchemas.has(name) && !lookupVar(name) && !SIMPLE_BUILTINS[name] && !POLY_BUILTINS.has(name)) {
              const vs = enumVariantsFor(expected);
              const v = vs.find((vt) => vt.name === name);
              if (v) {
                expr._callKind = 'enum_ctor';
                expr._enumType = expected;
                expr._variant = v;
                if (expr.args.length !== v.fields.length) {
                  myErr('T047', `variant '${expected.name}::${name}' expects ${v.fields.length} argument(s), found ${expr.args.length}`, expr.span);
                }
                for (let i = 0; i < Math.min(expr.args.length, v.fields.length); i++) {
                  const at = checkExpr(expr.args[i], v.fields[i]);
                  if (!assignable(v.fields[i], at)) {
                    myErr('T035', `variant argument ${i + 1} expects '${typeToString(v.fields[i])}', found '${typeToString(at)}'`, expr.args[i].span);
                  }
                }
                return expected;
              }
            }

            // Local variable or global holding a closure!
            const localVar = lookupVar(name);
            if (localVar) {
              expr._callKind = 'indirect';
              expr.callee._kind = localVar.isGlobal ? 'global' : 'local';
              expr.callee._var = localVar;
              expr.callee._type = localVar.type;
              return checkIndirectCall(localVar.type, expr.args, expr.span);
            }

            // Polymorphic builtins
            if (POLY_BUILTINS.has(name)) {
              return checkPolyBuiltin(name, expr);
            }

            // Simple builtins
            if (SIMPLE_BUILTINS[name]) {
              const sig = SIMPLE_BUILTINS[name];
              expr._callKind = 'builtin';
              expr._builtinName = name;
              if (expr.args.length !== sig.params.length) {
                myErr('T053', `builtin '${name}' expects ${sig.params.length} argument(s), found ${expr.args.length}`, expr.span);
              }
              for (let i = 0; i < Math.min(expr.args.length, sig.params.length); i++) {
                const at = checkExpr(expr.args[i], sig.params[i]);
                if (!assignable(sig.params[i], at)) {
                  myErr('T054', `argument ${i + 1} of '${name}' expects '${typeToString(sig.params[i])}', found '${typeToString(at)}'`, expr.args[i].span, hintForMismatch(sig.params[i], at));
                }
              }
              return sig.ret;
            }

            // Imported host functions
            if (importSchemas.has(name)) {
              const im = importSchemas.get(name);
              expr._callKind = 'import';
              expr._importName = name;
              if (expr.args.length !== im.params.length) {
                myErr('T053', `function '${name}' expects ${im.params.length} argument(s), found ${expr.args.length}`, expr.span);
              }
              for (let i = 0; i < Math.min(expr.args.length, im.params.length); i++) {
                const at = checkExpr(expr.args[i], im.params[i].type);
                if (!assignable(im.params[i].type, at)) {
                  myErr('T054', `argument ${i + 1} of '${name}' expects '${typeToString(im.params[i].type)}', found '${typeToString(at)}'`, expr.args[i].span, hintForMismatch(im.params[i].type, at));
                }
              }
              return im.ret;
            }

            // User-defined functions (including generic functions!)
            if (fnSchemas.has(name)) {
              const fs = fnSchemas.get(name);
              const tpSet = new Set(fs.typeParams);
              const bindings = new Map();
              let explicitArgs = null;
              if (expr.typeArgs && expr.typeArgs.length > 0) {
                explicitArgs = expr.typeArgs.map(resolveType);
                if (explicitArgs.length !== fs.typeParams.length) {
                  myErr('T005', `function '${name}' expects ${fs.typeParams.length} type argument(s), found ${explicitArgs.length}`, expr.span);
                  expr.args.forEach((a) => checkExpr(a, null));
                  return T_ERROR;
                }
                for (let i = 0; i < fs.typeParams.length; i++) bindings.set(fs.typeParams[i], explicitArgs[i]);
              }
              if (expr.args.length !== fs.params.length) {
                myErr('T053', `function '${name}' expects ${fs.params.length} argument(s), found ${expr.args.length}`, expr.span);
              }
              if (expected && fs.typeParams.length > 0 && !explicitArgs) {
                unifyTypeParams(fs.ret, expected, tpSet, bindings);
              }
              for (let i = 0; i < Math.min(expr.args.length, fs.params.length); i++) {
                const pt = fs.params[i].type;
                const partialExp = substType(pt, bindings);
                const canPassExp = !containsTParam(partialExp)
                  || (partialExp.tag === 'fn' && partialExp.params.every((p) => !containsTParam(p)));
                const argExp = canPassExp ? partialExp : null;
                const at = checkExpr(expr.args[i], argExp);
                if (!explicitArgs) unifyTypeParams(pt, at, tpSet, bindings);
                const resolvedP = substType(pt, bindings);
                if (!containsTParam(resolvedP) && !assignable(resolvedP, at)) {
                  myErr('T054', `argument ${i + 1} of '${name}' expects '${typeToString(resolvedP)}', found '${typeToString(at)}'`, expr.args[i].span, hintForMismatch(resolvedP, at));
                }
              }
              const finalArgs = [];
              for (const tp of fs.typeParams) {
                if (!bindings.has(tp)) {
                  myErr('T037', `cannot infer type parameter '${tp}' for call to '${name}'`, expr.span, `specify type arguments like \`${name}::<int>(...)\``);
                  return T_ERROR;
                }
                finalArgs.push(bindings.get(tp));
              }
              expr._callKind = 'direct';
              expr._fnName = name;
              expr._typeArgs = finalArgs;
              if (isMonomorph && !finalArgs.some(containsTParam)) {
                const mono = requestMonoFn(name, finalArgs, expr.span, callDepth + 1);
                expr._monoFn = mono;
              }
              return substType(fs.ret, bindings);
            }

            myErr('T055', `undefined function '${name}'`, expr.callee.span, `check the function name or declare \`fn ${name}(...) { ... }\``);
            expr.args.forEach((a) => checkExpr(a, null));
            return T_ERROR;
          }

          // General indirect call (e.g. `(fn(x) => x + 1)(5)`, `get_cb()(1)`, `cbs[0](2)`)
          const calleeT = checkExpr(expr.callee, null);
          expr._callKind = 'indirect';
          return checkIndirectCall(calleeT, expr.args, expr.span);
        }

        case 'Closure': {
          const expFn = expected && expected.tag === 'fn' ? expected : null;
          const paramTypes = [];
          for (let i = 0; i < expr.params.length; i++) {
            const p = expr.params[i];
            if (p.type) {
              paramTypes.push(resolveType(p.type));
            } else if (expFn && i < expFn.params.length && !containsTParam(expFn.params[i])) {
              paramTypes.push(expFn.params[i]);
            } else {
              myErr('T056', `cannot infer type of closure parameter '${p.name}'`, p.span, `add a type annotation like \`${p.name}: int\``);
              paramTypes.push(T_ERROR);
            }
          }
          let expRet = expr.retType ? resolveType(expr.retType) : null;
          if (!expRet && expFn && !containsTParam(expFn.ret)) {
            expRet = expFn.ret;
          }
          // Provisional return type; refined if unannotated
          const ctx = pushFnCtx(expRet || T_ERROR, `<closure_${nextClosureId}>`, true);
          const paramVars = [];
          for (let i = 0; i < expr.params.length; i++) {
            const p = expr.params[i];
            paramVars.push(declareVar(p.name, paramTypes[i], p.mutable, p.span, true));
          }
          let bodyT;
          if (expr.body.kind === 'Block') {
            bodyT = checkBlock(expr.body, expRet);
          } else {
            bodyT = checkExpr(expr.body, expRet);
          }
          const finalRet = expRet || (bodyT.tag === 'never' ? T_UNIT : bodyT);
          if (expRet && !assignable(expRet, bodyT)) {
            myErr('T057', `closure body type mismatch: expected '${typeToString(expRet)}', found '${typeToString(bodyT)}'`, expr.body.span, hintForMismatch(expRet, bodyT));
          }
          popFnCtx();

          expr._closureInfo = {
            id: ctx.id,
            params: paramVars,
            ret: finalRet,
            captures: ctx.captures,
          };
          if (isMonomorph && ownerEntry) {
            ownerEntry.closures.push(expr._closureInfo);
          }
          return tFn(paramTypes, finalRet);
        }

        case 'If': {
          const condT = checkExpr(expr.cond, T_BOOL);
          if (!assignable(T_BOOL, condT)) {
            myErr('T015', `'if' condition must be 'bool', found '${typeToString(condT)}'`, expr.cond.span);
          }
          const thenT = checkBlock(expr.thenBlock, expected);
          if (!expr.elseBranch) {
            return T_UNIT;
          }
          const elseT = expr.elseBranch.kind === 'Block'
            ? checkBlock(expr.elseBranch, expected || (thenT.tag !== 'never' ? thenT : null))
            : checkExpr(expr.elseBranch, expected || (thenT.tag !== 'never' ? thenT : null));
          if (thenT.tag === 'never') return elseT;
          if (elseT.tag === 'never') return thenT;
          if (thenT.tag === 'error' || elseT.tag === 'error') return T_ERROR;
          if (!typesEqual(thenT, elseT)) {
            myErr(
              'T058',
              `'if' and 'else' branches have incompatible types: '${typeToString(thenT)}' vs '${typeToString(elseT)}'`,
              expr.elseBranch.span,
              hintForMismatch(thenT, elseT) || 'make both branches return the same type, or add `;` to discard values',
            );
            return T_ERROR;
          }
          return thenT;
        }

        case 'Match': {
          const scrutT = checkExpr(expr.scrutinee, null);
          if (expr.arms.length === 0) {
            myErr('T059', `'match' expression must have at least one arm`, expr.span);
            return T_ERROR;
          }
          let resultT = expected || null;
          const matrix = [];
          for (const arm of expr.arms) {
            if (scrutT.tag !== 'error') {
              const normRows = expandPatRows(arm.pattern, scrutT);
              let anyUseful = false;
              for (const nr of normRows) {
                if (isUseful(matrix, [nr], [scrutT])) {
                  anyUseful = true;
                  matrix.push([nr]);
                }
              }
              if (!anyUseful) {
                warn('W001', `unreachable match arm`, arm.span, 'earlier patterns already cover this case');
              }
            }

            pushScope();
            checkMatchPat(arm.pattern, scrutT, arm.span);
            const armT = arm.body.kind === 'Block'
              ? checkBlock(arm.body, resultT)
              : checkExpr(arm.body, resultT);
            popScope();

            if (armT.tag !== 'never' && armT.tag !== 'error') {
              if (!resultT) {
                resultT = armT;
              } else if (!assignable(resultT, armT)) {
                myErr(
                  'T060',
                  `match arm has incompatible type: expected '${typeToString(resultT)}', found '${typeToString(armT)}'`,
                  arm.body.span,
                  hintForMismatch(resultT, armT),
                );
              }
            }
          }

          // Exhaustiveness check!
          if (scrutT.tag !== 'error' && !containsTParam(scrutT)) {
            const missing = findMissingWitness(matrix, [scrutT]);
            if (missing) {
              myErr(
                'T061',
                `non-exhaustive 'match' on type '${typeToString(scrutT)}': missing pattern \`${missing[0]}\``,
                expr.span,
                `add an arm for \`${missing[0]}\` or a catch-all \`_ => ...\``,
              );
            }
          }
          return resultT || T_UNIT;
        }

        case 'Block':
          return checkBlock(expr, expected);
      }
      return T_ERROR;
    }

    function checkIndirectCall(calleeT, args, span) {
      if (calleeT.tag === 'error') {
        args.forEach((a) => checkExpr(a, null));
        return T_ERROR;
      }
      if (calleeT.tag !== 'fn') {
        myErr('T062', `cannot call value of non-function type '${typeToString(calleeT)}'`, span);
        args.forEach((a) => checkExpr(a, null));
        return T_ERROR;
      }
      if (args.length !== calleeT.params.length) {
        myErr('T053', `function value expects ${calleeT.params.length} argument(s), found ${args.length}`, span);
      }
      for (let i = 0; i < Math.min(args.length, calleeT.params.length); i++) {
        const at = checkExpr(args[i], calleeT.params[i]);
        if (!assignable(calleeT.params[i], at)) {
          myErr('T054', `argument ${i + 1} expects '${typeToString(calleeT.params[i])}', found '${typeToString(at)}'`, args[i].span, hintForMismatch(calleeT.params[i], at));
        }
      }
      return calleeT.ret;
    }

    function checkPolyBuiltin(name, expr) {
      expr._callKind = 'builtin';
      expr._builtinName = name;
      if (name === 'print') {
        if (expr.args.length !== 1) {
          myErr('T053', `'print' expects 1 argument, found ${expr.args.length}`, expr.span);
          return T_UNIT;
        }
        const at = checkExpr(expr.args[0], null);
        if (at.tag !== 'error' && at.tag !== 'str' && at.tag !== 'int' && at.tag !== 'float' && at.tag !== 'bool') {
          myErr('T054', `'print' supports str, int, float, or bool; found '${typeToString(at)}'`, expr.args[0].span, 'convert the value to a string first');
        }
        return T_UNIT;
      }
      if (name === 'len') {
        if (expr.args.length !== 1) {
          myErr('T053', `'len' expects 1 argument, found ${expr.args.length}`, expr.span);
          return T_INT;
        }
        const at = checkExpr(expr.args[0], null);
        if (at.tag !== 'error' && at.tag !== 'array' && at.tag !== 'str') {
          myErr('T054', `'len' expects an array or 'str', found '${typeToString(at)}'`, expr.args[0].span);
        }
        return T_INT;
      }
      if (name === 'push') {
        if (expr.args.length !== 2) {
          myErr('T053', `'push' expects 2 arguments (array, value), found ${expr.args.length}`, expr.span);
          return T_UNIT;
        }
        const arrT = checkExpr(expr.args[0], null);
        if (arrT.tag === 'array') {
          const valT = checkExpr(expr.args[1], arrT.elem);
          if (!assignable(arrT.elem, valT)) {
            myErr('T052', `cannot push '${typeToString(valT)}' into '${typeToString(arrT)}'`, expr.args[1].span, hintForMismatch(arrT.elem, valT));
          }
        } else if (arrT.tag !== 'error') {
          myErr('T054', `first argument of 'push' must be an array, found '${typeToString(arrT)}'`, expr.args[0].span);
          checkExpr(expr.args[1], null);
        }
        return T_UNIT;
      }
      if (name === 'pop') {
        if (expr.args.length !== 1) {
          myErr('T053', `'pop' expects 1 argument, found ${expr.args.length}`, expr.span);
          return T_ERROR;
        }
        const arrT = checkExpr(expr.args[0], null);
        if (arrT.tag === 'array') return arrT.elem;
        if (arrT.tag !== 'error') myErr('T054', `'pop' expects an array, found '${typeToString(arrT)}'`, expr.args[0].span);
        return T_ERROR;
      }
      if (name === 'swap_remove') {
        if (expr.args.length !== 2) {
          myErr('T053', `'swap_remove' expects 2 arguments (array, index), found ${expr.args.length}`, expr.span);
          return T_ERROR;
        }
        const arrT = checkExpr(expr.args[0], null);
        const idxT = checkExpr(expr.args[1], T_INT);
        if (!assignable(T_INT, idxT)) myErr('T054', `swap_remove index must be 'int'`, expr.args[1].span);
        if (arrT.tag === 'array') return arrT.elem;
        if (arrT.tag !== 'error') myErr('T054', `'swap_remove' expects an array, found '${typeToString(arrT)}'`, expr.args[0].span);
        return T_ERROR;
      }
      if (name === 'clear') {
        if (expr.args.length !== 1) {
          myErr('T053', `'clear' expects 1 argument, found ${expr.args.length}`, expr.span);
          return T_UNIT;
        }
        const arrT = checkExpr(expr.args[0], null);
        if (arrT.tag !== 'error' && arrT.tag !== 'array') myErr('T054', `'clear' expects an array, found '${typeToString(arrT)}'`, expr.args[0].span);
        return T_UNIT;
      }
      if (name === 'reserve') {
        if (expr.args.length !== 2) {
          myErr('T053', `'reserve' expects 2 arguments (array, cap), found ${expr.args.length}`, expr.span);
          return T_UNIT;
        }
        const arrT = checkExpr(expr.args[0], null);
        const capT = checkExpr(expr.args[1], T_INT);
        if (arrT.tag !== 'error' && arrT.tag !== 'array') myErr('T054', `'reserve' expects an array, found '${typeToString(arrT)}'`, expr.args[0].span);
        if (!assignable(T_INT, capT)) myErr('T054', `reserve capacity must be 'int'`, expr.args[1].span);
        return T_UNIT;
      }
      return T_ERROR;
    }

    return {
      pushFnCtx,
      popFnCtx,
      declareVar,
      checkBlock,
      checkExpr,
      resolveType,
    };
  }

  // Pass 2b: check global declarations in order
  const globalInitNodes = [];
  for (const gd of globalOrder) {
    const ch = createChecker({ isMonomorph: true, emitDiagnostics: true });
    ch.pushFnCtx(T_UNIT, '__init', false);
    const ann = gd.type ? resolveTypeNode(gd.type, null) : null;
    const initT = ch.checkExpr(gd.init, ann);
    if (ann && !assignable(ann, initT)) {
      err('T010', `global '${gd.name}' expects '${typeToString(ann)}', found '${typeToString(initT)}'`, gd.init.span);
    }
    const finalT = ann || initT;
    ch.popFnCtx();
    const gInfo = {
      id: nextVarId++,
      name: gd.name,
      type: finalT,
      mutable: gd.mutable && !gd.isConst,
      isConst: gd.isConst,
      isGlobal: true,
      captured: false,
      boxed: false,
      init: gd.init,
      span: gd.span,
    };
    globalDecls.set(gd.name, gd);
    globalInfos.set(gd.name, gInfo);
    globalInitNodes.push(gInfo);
    registerConcreteType(finalT);
  }

  // Pass 2c: check every generic function template ONCE with abstract type parameters
  for (const [, fs] of fnSchemas) {
    if (fs.typeParams.length === 0) continue;
    const tpSet = new Set(fs.typeParams);
    const ch = createChecker({ isMonomorph: false, typeParamSet: tpSet, emitDiagnostics: true });
    ch.pushFnCtx(fs.ret, fs.name, false);
    for (const p of fs.params) ch.declareVar(p.name, p.type, p.mutable, fs.decl.span, true);
    const bodyT = ch.checkBlock(cloneAst(fs.decl.body), fs.ret);
    if (!assignable(fs.ret, bodyT)) {
      err('T011', `function '${fs.name}' expects return type '${typeToString(fs.ret)}', found '${typeToString(bodyT)}'`, fs.decl.body.span);
    }
    ch.popFnCtx();
  }

  // Pass 3: monomorphize starting from all non-generic functions!
  for (const [name, fs] of fnSchemas) {
    if (fs.typeParams.length === 0) {
      requestMonoFn(name, [], fs.decl.span, 0);
    }
  }

  while (fnWorklist.length > 0) {
    const entry = fnWorklist.shift();
    if (entry.checked) continue;
    entry.checked = true;
    const isGenericInst = entry.typeArgs.length > 0;
    const ch = createChecker({
      isMonomorph: true,
      typeParamMap: entry.typeParamMap,
      typeParamSet: new Set(entry.typeParamMap.keys()),
      emitDiagnostics: !isGenericInst, // generic template errors were already reported once!
      callDepth: entry.callDepth,
      ownerEntry: entry,
    });
    ch.pushFnCtx(entry.ret, entry.mangledName, false);
    const paramVars = [];
    for (const p of entry.params) {
      paramVars.push(ch.declareVar(p.name, p.type, p.mutable, entry.decl.span, true));
    }
    entry.paramVars = paramVars;
    const bodyT = ch.checkBlock(entry.body, entry.ret);
    if (!isGenericInst && !assignable(entry.ret, bodyT)) {
      err('T011', `function '${entry.origName}' expects return type '${typeToString(entry.ret)}', found '${typeToString(bodyT)}'`, entry.body.span);
    }
    ch.popFnCtx();
  }

  return {
    structSchemas,
    enumSchemas,
    fnSchemas,
    importSchemas,
    globalInfos: globalInitNodes,
    monoStructs,
    monoEnums,
    monoFns,
    diagnostics,
  };
}

module.exports = { checkProgram };
