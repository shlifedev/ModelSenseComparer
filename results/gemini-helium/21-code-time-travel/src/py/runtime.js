// Python 3 object model, C3 MRO, equality/hashing, builtins, methods, and mini-stdlib

import { pyFloatStr, pyRoundNumber, pyFormatStr, pyFormatInt, pyFormatFloat } from './float_fmt.js';
import {
  pyErr, pyFloorDivBig, pyModBig, pyDivmodBig, pyDivmodFloat,
  pyFloorDivFloat, pyModFloat, bigIntToFloat, pyTrueDivBig,
  pyPowBig, pyPowBigMod, floatToExactBigInt, pyCompareBigFloat, parsePyInt,
} from './bigint_ops.js';

export const UNBOUND = Symbol('UNBOUND');
export const STOP_ITER = Symbol('STOP_ITER');
export const ELLIPSIS = { __ellipsis: true };

// --- Type checks ---
export const isObj = (v) => v !== null && typeof v === 'object' && !v.__ellipsis;
export const isPyInt = (v) => typeof v === 'bigint';
export const isPyBool = (v) => typeof v === 'boolean';
export const isPyFloat = (v) => typeof v === 'number';
export const isPyStr = (v) => typeof v === 'string';
export const isPyNone = (v) => v === null;
export const isIntLike = (v) => typeof v === 'bigint' || typeof v === 'boolean';
export const isNumLike = (v) => typeof v === 'bigint' || typeof v === 'boolean' || typeof v === 'number';
export const asBigInt = (v) => (typeof v === 'boolean' ? (v ? 1n : 0n) : v);
export const asFloat = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1.0 : 0.0;
  return bigIntToFloat(v);
};

// --- C3 Linearization for multiple inheritance ---
export function computeMRO(cls, bases) {
  if (bases.length === 0) return [cls];
  const seqs = bases.map((b) => [...b.mro]);
  seqs.push([...bases]);
  const res = [cls];
  while (seqs.length > 0) {
    // Filter empty
    for (let i = seqs.length - 1; i >= 0; i--) {
      if (seqs[i].length === 0) seqs.splice(i, 1);
    }
    if (seqs.length === 0) break;
    let candidate = null;
    for (const seq of seqs) {
      const head = seq[0];
      const inTail = seqs.some((s) => s.indexOf(head) > 0);
      if (!inTail) { candidate = head; break; }
    }
    if (!candidate) {
      throw pyErr('TypeError', `Cannot create a consistent method resolution order (MRO) for bases ${bases.map((b) => b.name).join(', ')}`);
    }
    res.push(candidate);
    for (const seq of seqs) {
      if (seq[0] === candidate) seq.shift();
    }
  }
  return res;
}

// --- Built-in Class Hierarchy ---
export function createBuiltinClasses(allocId) {
  const mk = (name, bases = [], extra = {}) => {
    const cls = {
      id: allocId(false),
      kind: 'class',
      name,
      bases,
      mro: [],
      attrs: new Map(),
      isBuiltin: true,
      ...extra,
    };
    cls.mro = computeMRO(cls, bases);
    return cls;
  };

  const object = mk('object', []);
  const typeCls = mk('type', [object]);
  const intCls = mk('int', [object]);
  const boolCls = mk('bool', [intCls]);
  const floatCls = mk('float', [object]);
  const strCls = mk('str', [object]);
  const noneType = mk('NoneType', [object]);
  const listCls = mk('list', [object]);
  const tupleCls = mk('tuple', [object]);
  const dictCls = mk('dict', [object]);
  const setCls = mk('set', [object]);
  const frozensetCls = mk('frozenset', [object]);
  const rangeCls = mk('range', [object]);
  const sliceCls = mk('slice', [object]);
  const functionCls = mk('function', [object]);
  const generatorCls = mk('generator', [object]);
  const dequeCls = mk('deque', [object]);
  const defaultdictCls = mk('defaultdict', [dictCls]);
  const CounterCls = mk('Counter', [dictCls]);
  const moduleCls = mk('module', [object]);

  // Exception hierarchy
  const BaseException = mk('BaseException', [object]);
  const Exception = mk('Exception', [BaseException]);
  const ArithmeticError = mk('ArithmeticError', [Exception]);
  const ZeroDivisionError = mk('ZeroDivisionError', [ArithmeticError]);
  const OverflowError = mk('OverflowError', [ArithmeticError]);
  const LookupError = mk('LookupError', [Exception]);
  const IndexError = mk('IndexError', [LookupError]);
  const KeyError = mk('KeyError', [LookupError]);
  const ValueError = mk('ValueError', [Exception]);
  const TypeError = mk('TypeError', [Exception]);
  const AttributeError = mk('AttributeError', [Exception]);
  const NameError = mk('NameError', [Exception]);
  const UnboundLocalError = mk('UnboundLocalError', [NameError]);
  const RuntimeError = mk('RuntimeError', [Exception]);
  const RecursionError = mk('RecursionError', [RuntimeError]);
  const NotImplementedError = mk('NotImplementedError', [RuntimeError]);
  const AssertionError = mk('AssertionError', [Exception]);
  const StopIteration = mk('StopIteration', [Exception]);
  const ImportError = mk('ImportError', [Exception]);
  const ModuleNotFoundError = mk('ModuleNotFoundError', [ImportError]);
  const SyntaxError = mk('SyntaxError', [Exception]);
  const IndentationError = mk('IndentationError', [SyntaxError]);
  const TabError = mk('TabError', [IndentationError]);

  return {
    object, type: typeCls, int: intCls, bool: boolCls, float: floatCls, str: strCls,
    NoneType: noneType, list: listCls, tuple: tupleCls, dict: dictCls,
    set: setCls, frozenset: frozensetCls, range: rangeCls, slice: sliceCls,
    function: functionCls, generator: generatorCls,
    deque: dequeCls, defaultdict: defaultdictCls, Counter: CounterCls,
    module: moduleCls,
    BaseException, Exception, ArithmeticError, ZeroDivisionError, OverflowError,
    LookupError, IndexError, KeyError, ValueError, TypeError, AttributeError,
    NameError, UnboundLocalError, RuntimeError, RecursionError, NotImplementedError,
    AssertionError, StopIteration, ImportError, ModuleNotFoundError,
    SyntaxError, IndentationError, TabError,
  };
}

export function pyGetClass(v, classes) {
  if (v === null) return classes.NoneType;
  if (typeof v === 'boolean') return classes.bool;
  if (typeof v === 'bigint') return classes.int;
  if (typeof v === 'number') return classes.float;
  if (typeof v === 'string') return classes.str;
  if (v && v.__ellipsis) return classes.object;
  switch (v.kind) {
    case 'list': return classes.list;
    case 'tuple': return classes.tuple;
    case 'dict': return v.subClass === 'defaultdict' ? classes.defaultdict : (v.subClass === 'Counter' ? classes.Counter : classes.dict);
    case 'set': return classes.set;
    case 'frozenset': return classes.frozenset;
    case 'range': return classes.range;
    case 'slice': return classes.slice;
    case 'function':
    case 'bound_method':
    case 'builtin_fn': return classes.function;
    case 'generator': return classes.generator;
    case 'deque': return classes.deque;
    case 'module': return classes.module;
    case 'class': return classes.type;
    case 'instance': return v.cls;
    default: return classes.object;
  }
}

export function pyTypeName(v, classes) {
  if (v === null) return 'NoneType';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'bigint') return 'int';
  if (typeof v === 'number') return 'float';
  if (typeof v === 'string') return 'str';
  if (v && v.__ellipsis) return 'ellipsis';
  if (v.kind === 'instance') return v.cls.name;
  if (v.kind === 'dict' && v.subClass) return v.subClass;
  if (v.kind === 'class') return 'type';
  if (v.kind === 'bound_method') return 'method';
  if (v.kind === 'builtin_fn') return 'builtin_function_or_method';
  return v.kind || 'object';
}

export function isSubclass(sub, cls) {
  if (!sub || sub.kind !== 'class') throw pyErr('TypeError', 'issubclass() arg 1 must be a class');
  if (cls && cls.kind === 'tuple') return cls.items.some((c) => isSubclass(sub, c));
  if (!cls || cls.kind !== 'class') throw pyErr('TypeError', 'issubclass() arg 2 must be a class or tuple of classes');
  return sub.mro.includes(cls);
}

export function isInstance(obj, cls, classes) {
  if (cls && cls.kind === 'tuple') return cls.items.some((c) => isInstance(obj, c, classes));
  if (!cls || cls.kind !== 'class') throw pyErr('TypeError', 'isinstance() arg 2 must be a type or tuple of types');
  const objCls = pyGetClass(obj, classes);
  return objCls.mro.includes(cls);
}

// --- Lookup attribute in class MRO ---
export function lookupClassAttr(cls, name) {
  for (const c of cls.mro) {
    if (c.attrs && c.attrs.has(name)) return { value: c.attrs.get(name), owner: c };
  }
  return null;
}

// --- Dict / Set Hashable Keys ---
export function makeDictKey(k) {
  if (k === null) return 'N';
  if (typeof k === 'boolean') return 'I:' + (k ? '1' : '0');
  if (typeof k === 'bigint') return 'I:' + k.toString();
  if (typeof k === 'number') {
    if (Number.isNaN(k)) return 'NAN';
    if (!Number.isFinite(k)) return k > 0 ? 'INF' : '-INF';
    const exact = floatToExactBigInt(k);
    if (exact !== null) return 'I:' + exact.toString();
    return 'F:' + (Object.is(k, -0) ? '0' : k.toString());
  }
  if (typeof k === 'string') return 'S:' + k;
  if (k && k.__ellipsis) return 'ELL';
  if (k.kind === 'tuple') {
    const parts = [];
    for (const item of k.items) parts.push(makeDictKey(item));
    return 'T:[' + parts.map((p) => p.length + ':' + p).join(',') + ']';
  }
  if (k.kind === 'frozenset') {
    const parts = [];
    for (const bucket of k.buckets.values()) {
      for (const e of bucket) parts.push(makeDictKey(e.key));
    }
    parts.sort();
    return 'FS:[' + parts.map((p) => p.length + ':' + p).join(',') + ']';
  }
  if (k.kind === 'range') {
    return `R:${k.start}:${k.stop}:${k.step}`;
  }
  if (k.kind === 'list' || k.kind === 'dict' || k.kind === 'set' || k.kind === 'deque') {
    throw pyErr('TypeError', `unhashable type: '${k.kind}'`);
  }
  if (k.kind === 'instance') {
    const customHash = lookupClassAttr(k.cls, '__hash__');
    const customEq = lookupClassAttr(k.cls, '__eq__');
    if (customEq && !customHash) {
      throw pyErr('TypeError', `unhashable type: '${k.cls.name}'`);
    }
    if (customHash && customHash.value === null) {
      throw pyErr('TypeError', `unhashable type: '${k.cls.name}'`);
    }
    return 'O:' + k.id;
  }
  return 'O:' + k.id;
}

// Fast exact equality (without invoking Python VM for pure built-in types)
export function pyBasicEq(a, b) {
  if (a === b) {
    if (typeof a === 'number' && Number.isNaN(a)) return false;
    return true;
  }
  if (a === null || b === null) return false;
  if (isNumLike(a) && isNumLike(b)) {
    if (typeof a === 'number' && typeof b === 'number') return a === b;
    if (isIntLike(a) && isIntLike(b)) return asBigInt(a) === asBigInt(b);
    if (isIntLike(a) && typeof b === 'number') return pyCompareBigFloat(asBigInt(a), b) === 0;
    return pyCompareBigFloat(asBigInt(b), a) === 0;
  }
  if (typeof a === 'string' || typeof b === 'string') return false;
  if (a.__ellipsis || b.__ellipsis) return false;
  if (a.kind !== b.kind) {
    if ((a.kind === 'set' && b.kind === 'frozenset') || (a.kind === 'frozenset' && b.kind === 'set')) {
      return setEquals(a, b);
    }
    return false;
  }
  if (a.kind === 'list' || a.kind === 'tuple' || a.kind === 'deque') {
    if (a.items.length !== b.items.length) return false;
    for (let i = 0; i < a.items.length; i++) {
      if (!pyBasicEq(a.items[i], b.items[i])) return false;
    }
    return true;
  }
  if (a.kind === 'dict') {
    if (a.size !== b.size) return false;
    for (const [hk, bucket] of a.buckets.entries()) {
      const ob = b.buckets.get(hk);
      if (!ob) return false;
      for (const entry of bucket) {
        const found = ob.find((x) => pyBasicEq(x.key, entry.key));
        if (!found || !pyBasicEq(found.value, entry.value)) return false;
      }
    }
    return true;
  }
  if (a.kind === 'set' || a.kind === 'frozenset') return setEquals(a, b);
  if (a.kind === 'range') {
    const la = rangeLen(a);
    const lb = rangeLen(b);
    if (la !== lb) return false;
    if (la === 0n) return true;
    if (a.start !== b.start) return false;
    if (la === 1n) return true;
    return a.step === b.step;
  }
  if (a.kind === 'slice') return pyBasicEq(a.start, b.start) && pyBasicEq(a.stop, b.stop) && pyBasicEq(a.step, b.step);
  return a === b;
}

function setEquals(a, b) {
  if (a.size !== b.size) return false;
  for (const [hk, bucket] of a.buckets.entries()) {
    const ob = b.buckets.get(hk);
    if (!ob) return false;
    for (const entry of bucket) {
      if (!ob.some((x) => pyBasicEq(x.key, entry.key))) return false;
    }
  }
  return true;
}

// --- Range helpers ---
export function rangeLen(r) {
  if (r.step > 0n) {
    if (r.start >= r.stop) return 0n;
    return (r.stop - r.start - 1n) / r.step + 1n;
  }
  if (r.start <= r.stop) return 0n;
  return (r.start - r.stop - 1n) / (-r.step) + 1n;
}

export function rangeAt(r, idx) {
  const len = rangeLen(r);
  let i = idx < 0n ? idx + len : idx;
  if (i < 0n || i >= len) throw pyErr('IndexError', 'range object index out of range');
  return r.start + i * r.step;
}

export function rangeContains(r, val) {
  if (!isIntLike(val)) {
    if (typeof val === 'number') {
      const bi = floatToExactBigInt(val);
      if (bi === null) return false;
      val = bi;
    } else return false;
  }
  const v = asBigInt(val);
  if (r.step > 0n) {
    if (v < r.start || v >= r.stop) return false;
    return (v - r.start) % r.step === 0n;
  }
  if (v > r.start || v <= r.stop) return false;
  return (r.start - v) % (-r.step) === 0n;
}

// --- String repr quoting (exact Python 3 style) ---
export function pyStrRepr(s) {
  const hasSingle = s.includes("'");
  const hasDouble = s.includes('"');
  const quote = hasSingle && !hasDouble ? '"' : "'";
  let out = quote;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const code = s.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === quote) out += '\\' + quote;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (code < 0x20 || code === 0x7f) {
      out += '\\x' + code.toString(16).padStart(2, '0');
    } else {
      out += ch;
    }
  }
  return out + quote;
}

export function pyReprBasic(v, seen = new Set()) {
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number') return pyFloatStr(v);
  if (typeof v === 'string') return pyStrRepr(v);
  if (v && v.__ellipsis) return 'Ellipsis';
  if (seen.has(v.id)) {
    if (v.kind === 'list') return '[...]';
    if (v.kind === 'tuple') return '(...)';
    if (v.kind === 'dict') return '{...}';
    if (v.kind === 'set') return 'set(...)';
    if (v.kind === 'deque') return 'deque([...])';
  }
  switch (v.kind) {
    case 'list':
      seen.add(v.id);
      const ls = '[' + v.items.map((x) => pyReprBasic(x, seen)).join(', ') + ']';
      seen.delete(v.id);
      return ls;
    case 'tuple':
      seen.add(v.id);
      const ts = v.items.length === 1
        ? '(' + pyReprBasic(v.items[0], seen) + ',)'
        : '(' + v.items.map((x) => pyReprBasic(x, seen)).join(', ') + ')';
      seen.delete(v.id);
      return ts;
    case 'dict': {
      seen.add(v.id);
      const pairs = v.order.map((e) => `${pyReprBasic(e.key, seen)}: ${pyReprBasic(e.value, seen)}`);
      seen.delete(v.id);
      const inner = '{' + pairs.join(', ') + '}';
      if (v.subClass === 'Counter') {
        const sorted = [...v.order].sort((a, b) => (a.value < b.value ? 1 : a.value > b.value ? -1 : 0));
        return 'Counter({' + sorted.map((e) => `${pyReprBasic(e.key, seen)}: ${pyReprBasic(e.value, seen)}`).join(', ') + '})';
      }
      if (v.subClass === 'defaultdict') {
        const fRepr = v.defaultFactory === null ? 'None' : pyReprBasic(v.defaultFactory, seen);
        return `defaultdict(${fRepr}, ${inner})`;
      }
      return inner;
    }
    case 'set': {
      if (v.size === 0) return 'set()';
      seen.add(v.id);
      const items = v.order.map((e) => pyReprBasic(e.key, seen));
      seen.delete(v.id);
      return '{' + items.join(', ') + '}';
    }
    case 'frozenset': {
      if (v.size === 0) return 'frozenset()';
      seen.add(v.id);
      const items = v.order.map((e) => pyReprBasic(e.key, seen));
      seen.delete(v.id);
      return 'frozenset({' + items.join(', ') + '})';
    }
    case 'range':
      return v.step === 1n
        ? `range(${v.start}, ${v.stop})`
        : `range(${v.start}, ${v.stop}, ${v.step})`;
    case 'slice':
      return `slice(${pyReprBasic(v.start)}, ${pyReprBasic(v.stop)}, ${pyReprBasic(v.step)})`;
    case 'deque': {
      seen.add(v.id);
      const s = 'deque([' + v.items.map((x) => pyReprBasic(x, seen)).join(', ') + ']' +
        (v.maxlen !== null ? `, maxlen=${v.maxlen}` : '') + ')';
      seen.delete(v.id);
      return s;
    }
    case 'function': return `<function ${v.name}>`;
    case 'bound_method': return `<bound method ${v.func.name} of ${pyReprBasic(v.self, seen)}>`;
    case 'builtin_fn': return `<built-in function ${v.name}>`;
    case 'class': return `<class '${v.name}'>`;
    case 'generator': return `<generator object ${v.name}>`;
    case 'module': return `<module '${v.name}'>`;
    case 'instance':
      if (v.excArgs !== undefined) {
        return `${v.cls.name}(${v.excArgs.map((x) => pyReprBasic(x)).join(', ')})`;
      }
      return `<${v.cls.name} object>`;
    default: return `<object>`;
  }
}

export function pyStrBasic(v) {
  if (typeof v === 'string') return v;
  if (v && v.kind === 'instance' && v.excArgs !== undefined) {
    if (v.excArgs.length === 0) return '';
    if (v.excArgs.length === 1) return pyStrBasic(v.excArgs[0]);
    return '(' + v.excArgs.map((x) => pyReprBasic(x)).join(', ') + ')';
  }
  return pyReprBasic(v);
}

export function pyBoolBasic(v) {
  if (v === null || v === false) return false;
  if (v === true) return true;
  if (typeof v === 'bigint') return v !== 0n;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (v && v.__ellipsis) return true;
  switch (v.kind) {
    case 'list':
    case 'tuple':
    case 'deque': return v.items.length > 0;
    case 'dict':
    case 'set':
    case 'frozenset': return v.size > 0;
    case 'range': return rangeLen(v) > 0n;
    default: return true;
  }
}

// --- Ordered Hash Container Helpers (dict / set / frozenset) ---
export function dictGetEntry(dict, key) {
  const hk = makeDictKey(key);
  const bucket = dict.buckets.get(hk);
  if (!bucket) return null;
  for (const e of bucket) {
    if (pyBasicEq(e.key, key)) return e;
  }
  return null;
}

export function dictSetRaw(dict, key, value) {
  const hk = makeDictKey(key);
  let bucket = dict.buckets.get(hk);
  if (bucket) {
    for (const e of bucket) {
      if (pyBasicEq(e.key, key)) {
        const old = e.value;
        e.value = value;
        return { existed: true, oldValue: old, entry: e, hk, idx: dict.order.indexOf(e) };
      }
    }
  } else {
    bucket = [];
    dict.buckets.set(hk, bucket);
  }
  const entry = { key, value, hk };
  bucket.push(entry);
  dict.order.push(entry);
  dict.size++;
  return { existed: false, oldValue: undefined, entry, hk, idx: dict.order.length - 1 };
}

export function dictDeleteRaw(dict, key) {
  const hk = makeDictKey(key);
  const bucket = dict.buckets.get(hk);
  if (!bucket) return null;
  for (let i = 0; i < bucket.length; i++) {
    if (pyBasicEq(bucket[i].key, key)) {
      const entry = bucket[i];
      bucket.splice(i, 1);
      if (bucket.length === 0) dict.buckets.delete(hk);
      const idx = dict.order.indexOf(entry);
      if (idx !== -1) dict.order.splice(idx, 1);
      dict.size--;
      return { entry, hk, idx };
    }
  }
  return null;
}

export function setAddRaw(setObj, key) {
  const hk = makeDictKey(key);
  let bucket = setObj.buckets.get(hk);
  if (bucket) {
    for (const e of bucket) {
      if (pyBasicEq(e.key, key)) return { added: false, hk };
    }
  } else {
    bucket = [];
    setObj.buckets.set(hk, bucket);
  }
  const entry = { key, hk };
  bucket.push(entry);
  setObj.order.push(entry);
  setObj.size++;
  return { added: true, hk, entry };
}

export function setDeleteRaw(setObj, key) {
  const hk = makeDictKey(key);
  const bucket = setObj.buckets.get(hk);
  if (!bucket) return null;
  for (let i = 0; i < bucket.length; i++) {
    if (pyBasicEq(bucket[i].key, key)) {
      const entry = bucket[i];
      bucket.splice(i, 1);
      if (bucket.length === 0) setObj.buckets.delete(hk);
      const idx = setObj.order.indexOf(entry);
      if (idx !== -1) setObj.order.splice(idx, 1);
      setObj.size--;
      return { entry, hk, idx };
    }
  }
  return null;
}

export function setHasRaw(setObj, key) {
  const hk = makeDictKey(key);
  const bucket = setObj.buckets.get(hk);
  if (!bucket) return false;
  return bucket.some((e) => pyBasicEq(e.key, key));
}

// --- Slice index normalization (matches CPython PySlice_AdjustIndices) ---
export function adjustSlice(len, start, stop, step) {
  let s = step === null ? 1 : Number(asBigInt(step));
  if (s === 0) throw pyErr('ValueError', 'slice step cannot be zero');
  let lo, hi;
  if (start === null) lo = s < 0 ? len - 1 : 0;
  else {
    lo = Number(asBigInt(start));
    if (lo < 0) { lo += len; if (lo < 0) lo = s < 0 ? -1 : 0; }
    else if (lo >= len) lo = s < 0 ? len - 1 : len;
  }
  if (stop === null) hi = s < 0 ? -1 : len;
  else {
    hi = Number(asBigInt(stop));
    if (hi < 0) { hi += len; if (hi < 0) hi = s < 0 ? -1 : 0; }
    else if (hi >= len) hi = s < 0 ? len - 1 : len;
  }
  const indices = [];
  if (s > 0) {
    for (let i = lo; i < hi; i += s) indices.push(i);
  } else {
    for (let i = lo; i > hi; i += s) indices.push(i);
  }
  return { indices, lo, hi, step: s };
}

// --- Python Basic Ordering Comparison ---
export function pyCompareBasic(a, b, op) {
  if (op === 'is') return a === b;
  if (op === 'is not') return a !== b;
  if (op === '==') return pyBasicEq(a, b);
  if (op === '!=') return !pyBasicEq(a, b);

  const cmpVal = compareOrder(a, b);
  if (cmpVal === null) return false; // NaN unordered
  if (op === '<') return cmpVal < 0;
  if (op === '<=') return cmpVal <= 0;
  if (op === '>') return cmpVal > 0;
  if (op === '>=') return cmpVal >= 0;
  return false;
}

export function compareOrder(a, b) {
  if (isNumLike(a) && isNumLike(b)) {
    if (isIntLike(a) && isIntLike(b)) {
      const ba = asBigInt(a);
      const bb = asBigInt(b);
      return ba < bb ? -1 : ba > bb ? 1 : 0;
    }
    if (typeof a === 'number' && typeof b === 'number') {
      if (Number.isNaN(a) || Number.isNaN(b)) return null;
      return a < b ? -1 : a > b ? 1 : 0;
    }
    if (isIntLike(a) && typeof b === 'number') return pyCompareBigFloat(asBigInt(a), b);
    const rev = pyCompareBigFloat(asBigInt(b), a);
    return rev === null ? null : -rev;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    const cpsA = Array.from(a);
    const cpsB = Array.from(b);
    const n = Math.min(cpsA.length, cpsB.length);
    for (let i = 0; i < n; i++) {
      const ca = cpsA[i].codePointAt(0);
      const cb = cpsB[i].codePointAt(0);
      if (ca !== cb) return ca < cb ? -1 : 1;
    }
    return cpsA.length < cpsB.length ? -1 : cpsA.length > cpsB.length ? 1 : 0;
  }
  if ((a && a.kind === 'list' && b && b.kind === 'list') ||
      (a && a.kind === 'tuple' && b && b.kind === 'tuple')) {
    const n = Math.min(a.items.length, b.items.length);
    for (let i = 0; i < n; i++) {
      if (!pyBasicEq(a.items[i], b.items[i])) {
        return compareOrder(a.items[i], b.items[i]);
      }
    }
    return a.items.length < b.items.length ? -1 : a.items.length > b.items.length ? 1 : 0;
  }
  if (a && b && (a.kind === 'set' || a.kind === 'frozenset') && (b.kind === 'set' || b.kind === 'frozenset')) {
    // Sets use subset semantics handled separately in VM
    throw pyErr('TypeError', 'set ordering handled separately');
  }
  throw pyErr('TypeError', `ordering not supported between instances of '${typeof a}' and '${typeof b}'`);
}

// --- Format helper ---
export function pyFormatBasic(val, spec) {
  if (typeof val === 'string') return pyFormatStr(val, spec);
  if (typeof val === 'boolean') {
    if (!spec) return val ? 'True' : 'False';
    return pyFormatInt(val ? 1n : 0n, spec);
  }
  if (typeof val === 'bigint') return pyFormatInt(val, spec);
  if (typeof val === 'number') return pyFormatFloat(val, spec);
  return pyFormatStr(pyStrBasic(val), spec);
}

// --- Stable Merge Sort (Timsort-like stability guarantee) ---
export function stableSortIndices(arr, cmpFn) {
  const indices = arr.map((_, i) => i);
  indices.sort((i, j) => {
    const c = cmpFn(arr[i], arr[j]);
    if (c === 0) return i - j;
    return c;
  });
  return indices;
}

export {
  pyFloorDivBig, pyModBig, pyDivmodBig, pyDivmodFloat,
  pyFloorDivFloat, pyModFloat, pyTrueDivBig, pyPowBig,
  pyPowBigMod, parsePyInt, pyRoundNumber, pyFloatStr,
};
