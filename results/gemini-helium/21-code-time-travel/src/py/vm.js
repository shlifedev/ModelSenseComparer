// Explicit stack-frame Python 3 Bytecode VM with generators, closures, classes, exceptions & tracing

import { OP } from './compiler.js';
import { pyErr } from './bigint_ops.js';
import { explainPythonError } from './errors_ko.js';
import {
  UNBOUND, STOP_ITER, ELLIPSIS,
  isObj, isPyInt, isPyBool, isPyFloat, isPyStr, isPyNone, isIntLike, isNumLike, asBigInt, asFloat,
  computeMRO, createBuiltinClasses, pyGetClass, pyTypeName, isSubclass, isInstance, lookupClassAttr,
  makeDictKey, pyBasicEq, rangeLen, rangeAt, rangeContains,
  pyReprBasic, pyStrBasic, pyBoolBasic,
  dictGetEntry, dictSetRaw, dictDeleteRaw, setAddRaw, setDeleteRaw, setHasRaw,
  adjustSlice, pyCompareBasic, compareOrder, pyFormatBasic, stableSortIndices,
  pyFloorDivBig, pyModBig, pyDivmodBig, pyDivmodFloat,
  pyFloorDivFloat, pyModFloat, pyTrueDivBig, pyPowBig,
  pyPowBigMod, parsePyInt, pyRoundNumber, pyFloatStr,
} from './runtime.js';
import {
  TraceRecorder,
  T_FRAME_PUSH, T_FRAME_POP, T_FRAME_LINE,
  T_LOCAL_SET, T_LOCAL_DEL, T_GLOBAL_SET, T_GLOBAL_DEL,
  T_CELL_SET, T_CELL_BIND, T_OBJ_NEW, T_SEQ_SPLICE, T_SEQ_SET,
  T_DICT_SET, T_DICT_DEL, T_SET_ADD, T_SET_DEL,
  T_ATTR_SET, T_ATTR_DEL, T_OBJ_META, T_STDOUT, T_EXC, T_EXC_CLEAR,
  EV_LINE, EV_CALL, EV_RETURN, EV_YIELD, EV_RESUME, EV_EXCEPTION, EV_FINISH,
} from './tracer.js';

class PyExceptionSignal {
  constructor(excObj) {
    this.excObj = excObj;
  }
}

export class PythonVM {
  constructor(options = {}) {
    this.traceEnabled = options.trace !== false;
    this.maxSteps = options.maxSteps || 150000;
    this.maxRecursion = options.maxRecursion || 200;
    this.nextObjId = 1;
    this.nextFrameId = 1;
    this.nextCellId = 1;
    this.tracer = new TraceRecorder(this.traceEnabled);
    this.tracer.maxSteps = this.maxSteps;
    this.callStack = [];
    this.activeExcStack = [];
    this.stdout = '';
    this.stepCounter = 0;
    this.instrLimit = Math.max(2000000, this.maxSteps * 40);
    this.instrCount = 0;
    this.lastTracedLine = -1;
    this.lastTracedFrame = -1;
    this.pendingResumeGen = null;

    this.classes = createBuiltinClasses(() => this.allocId(false));
    this.globals = new Map();
    this.builtins = new Map();
    this.classCtors = new Map();
    this.modules = new Map();
    this.lastExcLine = 1;
    this._initBuiltins();
    this._initModules();
  }

  allocId(tracked = true) {
    const id = this.nextObjId++;
    void tracked;
    return id;
  }

  // --- Object Creators (with trace ops) ---
  mkList(items = []) {
    const obj = { id: this.allocId(), kind: 'list', items: items.slice() };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'list', { initItems: items.map((x) => this.tracer.encode(x)) }]);
    }
    return obj;
  }

  mkTuple(items = []) {
    const obj = { id: this.allocId(), kind: 'tuple', items: items.slice() };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'tuple', { initItems: items.map((x) => this.tracer.encode(x)) }]);
    }
    return obj;
  }

  mkDict(entries = null, subClass = null, defaultFactory = null) {
    const obj = {
      id: this.allocId(),
      kind: 'dict',
      buckets: new Map(),
      order: [],
      size: 0,
      subClass,
      defaultFactory,
    };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, subClass || 'dict', subClass ? { subClass } : null]);
    }
    if (entries) {
      for (const [k, v] of entries) this.dictSet(obj, k, v);
    }
    return obj;
  }

  mkSet(items = null, frozen = false) {
    const kind = frozen ? 'frozenset' : 'set';
    const obj = { id: this.allocId(), kind, buckets: new Map(), order: [], size: 0 };
    if (this.traceEnabled) this.tracer.pushOp([T_OBJ_NEW, obj.id, kind, null]);
    if (items) {
      for (const x of items) this.setAdd(obj, x);
    }
    return obj;
  }

  mkDeque(items = [], maxlen = null) {
    const obj = { id: this.allocId(), kind: 'deque', items: [], maxlen };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'deque', { maxlen }]);
    }
    for (const x of items) this.dequeAppend(obj, x);
    return obj;
  }

  mkRange(start, stop, step = 1n) {
    if (step === 0n) throw this.mkExc('ValueError', 'range() arg 3 must not be zero');
    const obj = { id: this.allocId(), kind: 'range', start, stop, step };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'range', { repr: pyReprBasic(obj), start: start.toString(), stop: stop.toString(), step: step.toString() }]);
    }
    return obj;
  }

  mkSlice(start, stop, step) {
    return { id: this.allocId(false), kind: 'slice', start, stop, step };
  }

  mkCell(name, value = UNBOUND) {
    const id = this.nextCellId++;
    const cell = { id, kind: 'cell', name, value };
    if (this.traceEnabled && value !== UNBOUND) {
      this.tracer.pushOp([T_CELL_SET, id, name, false, null, this.tracer.encode(value)]);
    }
    return cell;
  }

  mkFunction(name, code, defaults = null, kwdefaults = null, closureCells = null, globals = this.globals) {
    const fn = {
      id: this.allocId(),
      kind: 'function',
      name,
      code,
      defaults, // array of values or null
      kwdefaults, // Map of name -> value or null
      closureCells, // Map of freevarName -> cell or null
      globals,
      attrs: new Map(),
    };
    if (this.traceEnabled) {
      const defRefs = defaults ? defaults.map((x) => this.tracer.encode(x)) : [];
      const closureList = closureCells
        ? Array.from(closureCells.entries()).map(([k, c]) => ({ name: k, cellId: c.id }))
        : [];
      const paramList = code.paramNames.slice();
      this.tracer.pushOp([T_OBJ_NEW, fn.id, 'function', { name, params: paramList, defaults: defRefs, closures: closureList, line: code.lines[0] || 1 }]);
    }
    return fn;
  }

  mkGenerator(name, frame) {
    const gen = { id: this.allocId(), kind: 'generator', name, frame, state: 'created', yielded: [] };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, gen.id, 'generator', { name, line: frame.line, frameId: frame.id }]);
    }
    return gen;
  }

  mkInstance(cls, excArgs = undefined) {
    const inst = { id: this.allocId(), kind: 'instance', cls, attrs: new Map() };
    if (excArgs !== undefined) inst.excArgs = excArgs;
    if (this.traceEnabled && !cls.mro.includes(this.classes.BaseException)) {
      this.tracer.pushOp([T_OBJ_NEW, inst.id, 'instance', { className: cls.name }]);
    } else if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, inst.id, 'instance', { className: cls.name }]);
    }
    return inst;
  }

  mkBuiltin(name, fn) {
    return { id: this.allocId(false), kind: 'builtin_fn', name, fn };
  }

  mkBoundMethod(self, func, ownerCls = null) {
    return { id: this.allocId(false), kind: 'bound_method', self, func, ownerCls };
  }

  mkModule(name, exportsObj) {
    const dict = new Map(Object.entries(exportsObj));
    const mod = { id: this.allocId(false), kind: 'module', name, attrs: dict };
    this.modules.set(name, mod);
    return mod;
  }

  mkExc(pyType, msg = '') {
    const cls = this.classes[pyType] || this.classes.Exception;
    const args = msg === '' ? [] : [msg];
    const inst = { id: this.allocId(), kind: 'instance', cls, attrs: new Map(), excArgs: args };
    return new PyExceptionSignal(inst);
  }

  toExcSignal(err) {
    if (err instanceof PyExceptionSignal) return err;
    const pyType = err && err.pyType ? err.pyType : 'RuntimeError';
    const msg = err && err.message ? err.message : String(err);
    return this.mkExc(pyType, msg);
  }

  // --- Mutating Helpers with Trace Ops ---
  seqSet(obj, idx, val) {
    const old = obj.items[idx];
    obj.items[idx] = val;
    if (this.traceEnabled) {
      this.tracer.pushOp([T_SEQ_SET, obj.id, idx, this.tracer.encode(old), this.tracer.encode(val)]);
    }
  }

  seqSplice(obj, start, deleteCount, inserted = []) {
    const deleted = obj.items.splice(start, deleteCount, ...inserted);
    if (this.traceEnabled && (deleted.length > 0 || inserted.length > 0)) {
      this.tracer.pushOp([
        T_SEQ_SPLICE,
        obj.id,
        start,
        deleted.map((x) => this.tracer.encode(x)),
        inserted.map((x) => this.tracer.encode(x)),
      ]);
    }
    return deleted;
  }

  dequeAppend(dq, val) {
    if (dq.maxlen !== null && dq.maxlen === 0) return;
    if (dq.maxlen !== null && dq.items.length >= dq.maxlen) {
      this.seqSplice(dq, 0, 1, []);
    }
    this.seqSplice(dq, dq.items.length, 0, [val]);
  }

  dequeAppendLeft(dq, val) {
    if (dq.maxlen !== null && dq.maxlen === 0) return;
    if (dq.maxlen !== null && dq.items.length >= dq.maxlen) {
      this.seqSplice(dq, dq.items.length - 1, 1, []);
    }
    this.seqSplice(dq, 0, 0, [val]);
  }

  dictSet(dict, key, value) {
    const res = dictSetRaw(dict, key, value);
    if (this.traceEnabled) {
      this.tracer.pushOp([
        T_DICT_SET,
        dict.id,
        res.hk,
        this.tracer.encode(res.entry.key),
        res.existed,
        res.existed ? this.tracer.encode(res.oldValue) : null,
        this.tracer.encode(value),
      ]);
    }
  }

  dictDelete(dict, key) {
    const res = dictDeleteRaw(dict, key);
    if (!res) throw this.mkExc('KeyError', pyReprBasic(key));
    if (this.traceEnabled) {
      this.tracer.pushOp([
        T_DICT_DEL,
        dict.id,
        res.hk,
        this.tracer.encode(res.entry.key),
        this.tracer.encode(res.entry.value),
        res.idx,
      ]);
    }
    return res.entry.value;
  }

  setAdd(setObj, key) {
    const res = setAddRaw(setObj, key);
    if (res.added && this.traceEnabled) {
      this.tracer.pushOp([T_SET_ADD, setObj.id, res.hk, this.tracer.encode(key)]);
    }
    return res.added;
  }

  setDelete(setObj, key) {
    const res = setDeleteRaw(setObj, key);
    if (!res) throw this.mkExc('KeyError', pyReprBasic(key));
    if (this.traceEnabled) {
      this.tracer.pushOp([T_SET_DEL, setObj.id, res.hk, this.tracer.encode(res.entry.key), res.idx]);
    }
  }

  setAttrRaw(obj, attr, val) {
    if (!obj.attrs) obj.attrs = new Map();
    const hadOld = obj.attrs.has(attr);
    const oldVal = hadOld ? obj.attrs.get(attr) : null;
    obj.attrs.set(attr, val);
    if (this.traceEnabled) {
      this.tracer.pushOp([T_ATTR_SET, obj.id, attr, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
    }
  }

  delAttrRaw(obj, attr) {
    if (!obj.attrs || !obj.attrs.has(attr)) {
      throw this.mkExc('AttributeError', `'${pyTypeName(obj, this.classes)}' object has no attribute '${attr}'`);
    }
    const oldVal = obj.attrs.get(attr);
    obj.attrs.delete(attr);
    if (this.traceEnabled) {
      this.tracer.pushOp([T_ATTR_DEL, obj.id, attr, this.tracer.encode(oldVal)]);
    }
  }

  setLocal(frame, name, val) {
    const hadOld = frame.locals.has(name);
    const oldVal = hadOld ? frame.locals.get(name) : null;
    frame.locals.set(name, val);
    if (this.traceEnabled && name !== '.0') {
      if (frame.isModule) {
        this.tracer.pushOp([T_GLOBAL_SET, name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
      } else {
        this.tracer.pushOp([T_LOCAL_SET, frame.id, name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
      }
    }
  }

  delLocal(frame, name) {
    if (!frame.locals.has(name)) {
      throw this.mkExc(frame.isModule ? 'NameError' : 'UnboundLocalError',
        frame.isModule ? `name '${name}' is not defined` : `local variable '${name}' referenced before assignment`);
    }
    const oldVal = frame.locals.get(name);
    frame.locals.delete(name);
    if (this.traceEnabled && name !== '.0') {
      if (frame.isModule) this.tracer.pushOp([T_GLOBAL_DEL, name, this.tracer.encode(oldVal)]);
      else this.tracer.pushOp([T_LOCAL_DEL, frame.id, name, this.tracer.encode(oldVal)]);
    }
  }

  setGlobal(name, val) {
    const hadOld = this.globals.has(name);
    const oldVal = hadOld ? this.globals.get(name) : null;
    this.globals.set(name, val);
    if (this.traceEnabled) {
      this.tracer.pushOp([T_GLOBAL_SET, name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
    }
  }

  setCell(cell, val) {
    const hadOld = cell.value !== UNBOUND;
    const oldVal = hadOld ? cell.value : null;
    cell.value = val;
    if (this.traceEnabled) {
      this.tracer.pushOp([T_CELL_SET, cell.id, cell.name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
    }
  }

  emitStdout(text) {
    if (!text) return;
    this.stdout += text;
    if (this.traceEnabled) {
      this.tracer.stdout = this.stdout;
      this.tracer.pushOp([T_STDOUT, text]);
    }
  }

  // --- Rich Python Operations (support dunders!) ---
  pyStr(v) {
    if (typeof v === 'string') return v;
    if (v && v.kind === 'instance') {
      const m = lookupClassAttr(v.cls, '__str__') || lookupClassAttr(v.cls, '__repr__');
      if (m) return String(this.callMethodVal(v, m.value, [], []));
    }
    return pyStrBasic(v);
  }

  pyRepr(v) {
    if (v && v.kind === 'instance') {
      const m = lookupClassAttr(v.cls, '__repr__');
      if (m) return String(this.callMethodVal(v, m.value, [], []));
    }
    return pyReprBasic(v);
  }

  pyBool(v) {
    if (v && v.kind === 'instance') {
      const mb = lookupClassAttr(v.cls, '__bool__');
      if (mb) {
        const res = this.callMethodVal(v, mb.value, [], []);
        if (typeof res !== 'boolean') throw this.mkExc('TypeError', `__bool__ should return bool, returned ${pyTypeName(res, this.classes)}`);
        return res;
      }
      const ml = lookupClassAttr(v.cls, '__len__');
      if (ml) {
        const res = this.callMethodVal(v, ml.value, [], []);
        return asBigInt(res) !== 0n;
      }
    }
    return pyBoolBasic(v);
  }

  pyLen(v) {
    if (typeof v === 'string') return BigInt(Array.from(v).length);
    if (v && (v.kind === 'list' || v.kind === 'tuple' || v.kind === 'deque')) return BigInt(v.items.length);
    if (v && (v.kind === 'dict' || v.kind === 'set' || v.kind === 'frozenset')) return BigInt(v.size);
    if (v && v.kind === 'range') return rangeLen(v);
    if (v && v.kind === 'instance') {
      const m = lookupClassAttr(v.cls, '__len__');
      if (m) {
        const r = this.callMethodVal(v, m.value, [], []);
        if (!isIntLike(r)) throw this.mkExc('TypeError', `'${pyTypeName(r, this.classes)}' object cannot be interpreted as an integer`);
        const bi = asBigInt(r);
        if (bi < 0n) throw this.mkExc('ValueError', '__len__() should return >= 0');
        return bi;
      }
    }
    throw this.mkExc('TypeError', `object of type '${pyTypeName(v, this.classes)}' has no len()`);
  }

  pyEq(a, b) {
    if (a && a.kind === 'instance') {
      const m = lookupClassAttr(a.cls, '__eq__');
      if (m) {
        const r = this.callMethodVal(a, m.value, [b], []);
        if (r && r.kind === 'instance' && r.cls === this.classes.object) return a === b;
        return this.pyBool(r);
      }
    }
    if (b && b.kind === 'instance') {
      const m = lookupClassAttr(b.cls, '__eq__');
      if (m) {
        const r = this.callMethodVal(b, m.value, [a], []);
        return this.pyBool(r);
      }
    }
    return pyBasicEq(a, b);
  }

  pyCompare(a, b, op) {
    if (op === 'is') return a === b;
    if (op === 'is not') return a !== b;
    if (op === 'in') return this.pyContains(b, a);
    if (op === 'not in') return !this.pyContains(b, a);
    if (op === '==') return this.pyEq(a, b);
    if (op === '!=') {
      if (a && a.kind === 'instance') {
        const m = lookupClassAttr(a.cls, '__ne__');
        if (m) return this.pyBool(this.callMethodVal(a, m.value, [b], []));
      }
      return !this.pyEq(a, b);
    }

    // Custom dunder comparisons
    const dunderMap = { '<': '__lt__', '<=': '__le__', '>': '__gt__', '>=': '__ge__' };
    if (a && a.kind === 'instance') {
      const m = lookupClassAttr(a.cls, dunderMap[op]);
      if (m) return this.pyBool(this.callMethodVal(a, m.value, [b], []));
    }
    // Set subset/superset operators
    if (a && b && (a.kind === 'set' || a.kind === 'frozenset') && (b.kind === 'set' || b.kind === 'frozenset')) {
      const isSub = a.order.every((e) => setHasRaw(b, e.key));
      const isSup = b.order.every((e) => setHasRaw(a, e.key));
      if (op === '<=') return isSub;
      if (op === '<') return isSub && a.size < b.size;
      if (op === '>=') return isSup;
      if (op === '>') return isSup && a.size > b.size;
    }
    try {
      return pyCompareBasic(a, b, op);
    } catch (e) {
      throw this.mkExc('TypeError', `'${op}' not supported between instances of '${pyTypeName(a, this.classes)}' and '${pyTypeName(b, this.classes)}'`);
    }
  }

  pyContains(container, item) {
    if (typeof container === 'string') {
      if (typeof item !== 'string') throw this.mkExc('TypeError', `'in <string>' requires string as left operand, not ${pyTypeName(item, this.classes)}`);
      return container.includes(item);
    }
    if (container && (container.kind === 'list' || container.kind === 'tuple' || container.kind === 'deque')) {
      return container.items.some((x) => x === item || this.pyEq(x, item));
    }
    if (container && container.kind === 'dict') return dictGetEntry(container, item) !== null;
    if (container && (container.kind === 'set' || container.kind === 'frozenset')) return setHasRaw(container, item);
    if (container && container.kind === 'range') return rangeContains(container, item);
    if (container && container.kind === 'instance') {
      const mc = lookupClassAttr(container.cls, '__contains__');
      if (mc) return this.pyBool(this.callMethodVal(container, mc.value, [item], []));
    }
    // Fallback: iterate
    const it = this.getIter(container);
    while (true) {
      const next = this.iterNext(it);
      if (next === STOP_ITER) return false;
      if (next === item || this.pyEq(next, item)) return true;
    }
  }

  getIter(obj) {
    if (obj && obj.kind === 'iter') return obj;
    if (obj && obj.kind === 'generator') return obj;
    if (typeof obj === 'string') {
      return { kind: 'iter', items: Array.from(obj), idx: 0 };
    }
    if (obj && (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque')) {
      return { kind: 'iter', seq: obj, idx: 0 };
    }
    if (obj && obj.kind === 'dict') {
      return { kind: 'iter', items: obj.order.map((e) => e.key), idx: 0 };
    }
    if (obj && (obj.kind === 'set' || obj.kind === 'frozenset')) {
      return { kind: 'iter', items: obj.order.map((e) => e.key), idx: 0 };
    }
    if (obj && obj.kind === 'range') {
      return { kind: 'iter', range: obj, cur: obj.start };
    }
    if (obj && obj.kind === 'instance') {
      const mi = lookupClassAttr(obj.cls, '__iter__');
      if (mi) return this.callMethodVal(obj, mi.value, [], []);
      const mg = lookupClassAttr(obj.cls, '__getitem__');
      if (mg) return { kind: 'iter_getitem', target: obj, idx: 0n };
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object is not iterable`);
  }

  iterNext(it) {
    if (it && it.kind === 'generator') {
      return this.stepGenerator(it, null, null);
    }
    if (it && it.kind === 'iter') {
      if (it.seq) {
        if (it.idx >= it.seq.items.length) return STOP_ITER;
        return it.seq.items[it.idx++];
      }
      if (it.range) {
        const r = it.range;
        if (r.step > 0n ? it.cur >= r.stop : it.cur <= r.stop) return STOP_ITER;
        const val = it.cur;
        it.cur += r.step;
        return val;
      }
      if (it.fn) return it.fn();
      if (it.idx >= it.items.length) return STOP_ITER;
      return it.items[it.idx++];
    }
    if (it && it.kind === 'iter_getitem') {
      try {
        const val = this.getItem(it.target, it.idx);
        it.idx += 1n;
        return val;
      } catch (e) {
        if (e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(this.classes.IndexError)) {
          return STOP_ITER;
        }
        throw e;
      }
    }
    if (it && it.kind === 'instance') {
      const mn = lookupClassAttr(it.cls, '__next__');
      if (mn) {
        try {
          return this.callMethodVal(it, mn.value, [], []);
        } catch (e) {
          if (e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(this.classes.StopIteration)) {
            return STOP_ITER;
          }
          throw e;
        }
      }
    }
    throw this.mkExc('TypeError', `'${pyTypeName(it, this.classes)}' object is not an iterator`);
  }

  iterToArray(obj) {
    if (obj && (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque')) {
      return obj.items.slice();
    }
    const it = this.getIter(obj);
    const out = [];
    let guard = 0;
    while (true) {
      if (++guard > 200000) throw this.mkExc('RuntimeError', 'Iteration limit exceeded');
      const v = this.iterNext(it);
      if (v === STOP_ITER) break;
      out.push(v);
    }
    return out;
  }

  // --- Subscript get/set/del ---
  getItem(obj, key) {
    if (typeof obj === 'string') {
      const cps = Array.from(obj);
      if (key && key.kind === 'slice') {
        const { indices } = adjustSlice(cps.length, key.start, key.stop, key.step);
        return indices.map((i) => cps[i]).join('');
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `string indices must be integers, not '${pyTypeName(key, this.classes)}'`);
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += cps.length;
      if (idx < 0 || idx >= cps.length) throw this.mkExc('IndexError', 'string index out of range');
      return cps[idx];
    }
    if (obj && (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque')) {
      if (key && key.kind === 'slice') {
        if (obj.kind === 'deque') throw this.mkExc('TypeError', "sequence index must be integer, not 'slice'");
        const { indices } = adjustSlice(obj.items.length, key.start, key.stop, key.step);
        const sliced = indices.map((i) => obj.items[i]);
        return obj.kind === 'list' ? this.mkList(sliced) : this.mkTuple(sliced);
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `${obj.kind} indices must be integers or slices, not ${pyTypeName(key, this.classes)}`);
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += obj.items.length;
      if (idx < 0 || idx >= obj.items.length) throw this.mkExc('IndexError', `${obj.kind} index out of range`);
      return obj.items[idx];
    }
    if (obj && obj.kind === 'dict') {
      const entry = dictGetEntry(obj, key);
      if (entry) return entry.value;
      if (obj.subClass === 'Counter') return 0n;
      if (obj.subClass === 'defaultdict' && obj.defaultFactory !== null) {
        const val = this.callValue(obj.defaultFactory, [], []);
        this.dictSet(obj, key, val);
        return val;
      }
      throw this.mkExc('KeyError', pyReprBasic(key));
    }
    if (obj && obj.kind === 'range') {
      if (key && key.kind === 'slice') {
        const len = rangeLen(obj);
        const { indices } = adjustSlice(Number(len), key.start, key.stop, key.step);
        if (indices.length === 0) return this.mkRange(0n, 0n, 1n);
        const newStart = obj.start + BigInt(indices[0]) * obj.step;
        const newStep = obj.step * (key.step === null ? 1n : asBigInt(key.step));
        const newStop = newStart + BigInt(indices.length) * newStep;
        return this.mkRange(newStart, newStop, newStep);
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `range indices must be integers or slices, not ${pyTypeName(key, this.classes)}`);
      return rangeAt(obj, asBigInt(key));
    }
    if (obj && obj.kind === 'instance') {
      const m = lookupClassAttr(obj.cls, '__getitem__');
      if (m) return this.callMethodVal(obj, m.value, [key], []);
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object is not subscriptable`);
  }

  setItem(obj, key, val) {
    if (obj && (obj.kind === 'list' || obj.kind === 'deque')) {
      if (key && key.kind === 'slice') {
        if (obj.kind === 'deque') throw this.mkExc('TypeError', "sequence index must be integer, not 'slice'");
        const vals = this.iterToArray(val);
        const { indices, lo, hi, step } = adjustSlice(obj.items.length, key.start, key.stop, key.step);
        if (step === 1) {
          const start = Math.max(0, lo);
          const end = Math.max(start, hi);
          this.seqSplice(obj, start, end - start, vals);
        } else {
          if (vals.length !== indices.length) {
            throw this.mkExc('ValueError', `attempt to assign sequence of size ${vals.length} to extended slice of size ${indices.length}`);
          }
          for (let i = 0; i < indices.length; i++) this.seqSet(obj, indices[i], vals[i]);
        }
        return;
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `${obj.kind} indices must be integers or slices`);
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += obj.items.length;
      if (idx < 0 || idx >= obj.items.length) throw this.mkExc('IndexError', `${obj.kind} assignment index out of range`);
      this.seqSet(obj, idx, val);
      return;
    }
    if (obj && obj.kind === 'dict') {
      this.dictSet(obj, key, val);
      return;
    }
    if (obj && obj.kind === 'instance') {
      const m = lookupClassAttr(obj.cls, '__setitem__');
      if (m) { this.callMethodVal(obj, m.value, [key, val], []); return; }
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object does not support item assignment`);
  }

  delItem(obj, key) {
    if (obj && (obj.kind === 'list' || obj.kind === 'deque')) {
      if (key && key.kind === 'slice') {
        const { indices, lo, hi, step } = adjustSlice(obj.items.length, key.start, key.stop, key.step);
        if (step === 1) this.seqSplice(obj, Math.max(0, lo), Math.max(0, hi - lo), []);
        else {
          const desc = [...indices].sort((a, b) => b - a);
          for (const i of desc) this.seqSplice(obj, i, 1, []);
        }
        return;
      }
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += obj.items.length;
      if (idx < 0 || idx >= obj.items.length) throw this.mkExc('IndexError', 'list assignment index out of range');
      this.seqSplice(obj, idx, 1, []);
      return;
    }
    if (obj && obj.kind === 'dict') {
      this.dictDelete(obj, key);
      return;
    }
    if (obj && obj.kind === 'instance') {
      const m = lookupClassAttr(obj.cls, '__delitem__');
      if (m) { this.callMethodVal(obj, m.value, [key], []); return; }
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object does not support item deletion`);
  }

  // --- Unary / Binary / Inplace Operations ---
  unaryOp(op, x) {
    if (op === 'not') return !this.pyBool(x);
    if (x && x.kind === 'instance') {
      const d = op === '-' ? '__neg__' : op === '+' ? '__pos__' : '__invert__';
      const m = lookupClassAttr(x.cls, d);
      if (m) return this.callMethodVal(x, m.value, [], []);
    }
    if (op === '-') {
      if (isIntLike(x)) return -asBigInt(x);
      if (typeof x === 'number') return -x;
    } else if (op === '+') {
      if (isIntLike(x)) return asBigInt(x);
      if (typeof x === 'number') return x;
    } else if (op === '~') {
      if (isIntLike(x)) return ~asBigInt(x);
    }
    throw this.mkExc('TypeError', `bad operand type for unary ${op}: '${pyTypeName(x, this.classes)}'`);
  }

  binaryOp(op, a, b, inplace = false) {
    // In-place list/set/dict special semantics!
    if (inplace && a && a.kind === 'list') {
      if (op === '+') {
        const extra = this.iterToArray(b);
        this.seqSplice(a, a.items.length, 0, extra);
        return a;
      }
      if (op === '*' && isIntLike(b)) {
        const n = Number(asBigInt(b));
        if (n <= 0) this.seqSplice(a, 0, a.items.length, []);
        else if (n > 1) {
          const orig = a.items.slice();
          const add = [];
          for (let i = 1; i < n; i++) add.push(...orig);
          this.seqSplice(a, a.items.length, 0, add);
        }
        return a;
      }
    }
    if (inplace && a && a.kind === 'set' && (b && (b.kind === 'set' || b.kind === 'frozenset'))) {
      if (op === '|') { for (const e of b.order) this.setAdd(a, e.key); return a; }
      if (op === '&') {
        for (const e of a.order.slice()) if (!setHasRaw(b, e.key)) this.setDelete(a, e.key);
        return a;
      }
      if (op === '-') {
        for (const e of b.order) if (setHasRaw(a, e.key)) this.setDelete(a, e.key);
        return a;
      }
      if (op === '^') {
        for (const e of b.order) {
          if (setHasRaw(a, e.key)) this.setDelete(a, e.key);
          else this.setAdd(a, e.key);
        }
        return a;
      }
    }
    if (inplace && a && a.kind === 'dict' && op === '|' && b && b.kind === 'dict') {
      for (const e of b.order) this.dictSet(a, e.key, e.value);
      return a;
    }

    // Dunder dispatch for user instances
    if (a && a.kind === 'instance') {
      const dm = { '+': '__add__', '-': '__sub__', '*': '__mul__', '/': '__truediv__', '//': '__floordiv__', '%': '__mod__', '**': '__pow__', '&': '__and__', '|': '__or__', '^': '__xor__', '<<': '__lshift__', '>>': '__rshift__' }[op];
      if (inplace) {
        const im = lookupClassAttr(a.cls, '__i' + dm.slice(2));
        if (im) return this.callMethodVal(a, im.value, [b], []);
      }
      const m = lookupClassAttr(a.cls, dm);
      if (m) return this.callMethodVal(a, m.value, [b], []);
    }
    if (b && b.kind === 'instance') {
      const rm = { '+': '__radd__', '-': '__rsub__', '*': '__rmul__', '/': '__rtruediv__', '//': '__rfloordiv__', '%': '__rmod__', '**': '__rpow__' }[op];
      if (rm) {
        const m = lookupClassAttr(b.cls, rm);
        if (m) return this.callMethodVal(b, m.value, [a], []);
      }
    }

    // Strings
    if (typeof a === 'string' && typeof b === 'string') {
      if (op === '+') return a + b;
      if (op === '%') return this.strPercentFormat(a, b);
    }
    if (typeof a === 'string' && op === '%') return this.strPercentFormat(a, b);
    if ((typeof a === 'string' && isIntLike(b)) && op === '*') {
      const n = Number(asBigInt(b));
      return n <= 0 ? '' : a.repeat(n);
    }
    if ((isIntLike(a) && typeof b === 'string') && op === '*') {
      const n = Number(asBigInt(a));
      return n <= 0 ? '' : b.repeat(n);
    }

    // Sequences (+ and *)
    if (a && b && a.kind === 'list' && b.kind === 'list' && op === '+') {
      return this.mkList([...a.items, ...b.items]);
    }
    if (a && b && a.kind === 'tuple' && b.kind === 'tuple' && op === '+') {
      return this.mkTuple([...a.items, ...b.items]);
    }
    if (a && (a.kind === 'list' || a.kind === 'tuple') && isIntLike(b) && op === '*') {
      const n = Number(asBigInt(b));
      const out = [];
      for (let i = 0; i < Math.max(0, n); i++) out.push(...a.items);
      return a.kind === 'list' ? this.mkList(out) : this.mkTuple(out);
    }
    if (isIntLike(a) && b && (b.kind === 'list' || b.kind === 'tuple') && op === '*') {
      const n = Number(asBigInt(a));
      const out = [];
      for (let i = 0; i < Math.max(0, n); i++) out.push(...b.items);
      return b.kind === 'list' ? this.mkList(out) : this.mkTuple(out);
    }

    // Dict merge `|`
    if (a && b && a.kind === 'dict' && b.kind === 'dict' && op === '|') {
      const d = this.mkDict();
      for (const e of a.order) this.dictSet(d, e.key, e.value);
      for (const e of b.order) this.dictSet(d, e.key, e.value);
      return d;
    }

    // Set operations
    if (a && b && (a.kind === 'set' || a.kind === 'frozenset') && (b.kind === 'set' || b.kind === 'frozenset')) {
      const frozen = a.kind === 'frozenset';
      if (op === '|') return this.mkSet([...a.order.map((e) => e.key), ...b.order.map((e) => e.key)], frozen);
      if (op === '&') return this.mkSet(a.order.filter((e) => setHasRaw(b, e.key)).map((e) => e.key), frozen);
      if (op === '-') return this.mkSet(a.order.filter((e) => !setHasRaw(b, e.key)).map((e) => e.key), frozen);
      if (op === '^') {
        const res = [];
        for (const e of a.order) if (!setHasRaw(b, e.key)) res.push(e.key);
        for (const e of b.order) if (!setHasRaw(a, e.key)) res.push(e.key);
        return this.mkSet(res, frozen);
      }
    }

    // Numbers
    if (isNumLike(a) && isNumLike(b)) {
      const bothInt = isIntLike(a) && isIntLike(b);
      if (bothInt) {
        const x = asBigInt(a);
        const y = asBigInt(b);
        switch (op) {
          case '+': return x + y;
          case '-': return x - y;
          case '*': return x * y;
          case '/': return pyTrueDivBig(x, y);
          case '//': return pyFloorDivBig(x, y);
          case '%': return pyModBig(x, y);
          case '**': return pyPowBig(x, y);
          case '&': return x & y;
          case '|': return x | y;
          case '^': return x ^ y;
          case '<<':
            if (y < 0n) throw this.mkExc('ValueError', 'negative shift count');
            return x << y;
          case '>>':
            if (y < 0n) throw this.mkExc('ValueError', 'negative shift count');
            return x >> y;
        }
      } else {
        const x = asFloat(a);
        const y = asFloat(b);
        switch (op) {
          case '+': return x + y;
          case '-': return x - y;
          case '*': return x * y;
          case '/':
            if (y === 0) throw this.mkExc('ZeroDivisionError', 'float division by zero');
            return x / y;
          case '//': return pyFloorDivFloat(x, y);
          case '%': return pyModFloat(x, y);
          case '**':
            if (x === 0 && y < 0) throw this.mkExc('ZeroDivisionError', '0.0 cannot be raised to a negative power');
            return Math.pow(x, y);
        }
      }
    }

    throw this.mkExc('TypeError', `unsupported operand type(s) for ${op}: '${pyTypeName(a, this.classes)}' and '${pyTypeName(b, this.classes)}'`);
  }

  strPercentFormat(fmt, arg) {
    const args = (arg && arg.kind === 'tuple') ? arg.items : [arg];
    let idx = 0;
    return fmt.replace(/%([+\- #0]*)(\d*)?(?:\.(\d+))?([sdfeExXo%r])/g, (full, flags, width, prec, code) => {
      if (code === '%') return '%';
      const val = args[idx++];
      if (code === 's') return this.pyStr(val);
      if (code === 'r') return this.pyRepr(val);
      const spec = `${flags}${width || ''}${prec !== undefined ? '.' + prec : ''}${code}`;
      return pyFormatBasic(val, spec);
    });
  }

  // --- Attribute Get / Set / Del ---
  getAttr(obj, name) {
    if (obj === null) {
      throw this.mkExc('AttributeError', `'NoneType' object has no attribute '${name}'`);
    }
    if (obj.kind === 'module') {
      if (obj.attrs.has(name)) return obj.attrs.get(name);
      throw this.mkExc('AttributeError', `module '${obj.name}' has no attribute '${name}'`);
    }
    if (obj.kind === 'class') {
      if (name === '__name__') return obj.name;
      if (name === '__bases__') return this.mkTuple(obj.bases || []);
      if (name === '__mro__') return this.mkTuple(obj.mro || []);
      const found = lookupClassAttr(obj, name);
      if (found) {
        const val = found.value;
        if (val && val.kind === 'staticmethod_obj') return val.fn;
        if (val && val.kind === 'classmethod_obj') return this.mkBoundMethod(obj, val.fn, obj);
        return val;
      }
      throw this.mkExc('AttributeError', `type object '${obj.name}' has no attribute '${name}'`);
    }
    if (obj.kind === 'property_obj' && obj.attrs && obj.attrs.has(name)) {
      return obj.attrs.get(name);
    }
    if (obj.kind === 'super_obj') {
      const mro = obj.selfCls.mro;
      const startIdx = mro.indexOf(obj.startCls) + 1;
      for (let i = startIdx; i < mro.length; i++) {
        const c = mro[i];
        if (c.attrs.has(name)) {
          const val = c.attrs.get(name);
          if (val && val.kind === 'staticmethod_obj') return val.fn;
          if (val && val.kind === 'classmethod_obj') return this.mkBoundMethod(obj.selfCls, val.fn, c);
          if (val && val.kind === 'function') return this.mkBoundMethod(obj.self, val, c);
          return val;
        }
      }
      throw this.mkExc('AttributeError', `'super' object has no attribute '${name}'`);
    }
    if (obj.kind === 'instance') {
      // Check data descriptor (property with setter) first
      const clsAttr = lookupClassAttr(obj.cls, name);
      if (clsAttr && clsAttr.value && clsAttr.value.kind === 'property_obj') {
        if (clsAttr.value.fget) return this.callValue(clsAttr.value.fget, [obj], []);
      }
      if (obj.attrs.has(name)) return obj.attrs.get(name);
      if (clsAttr) {
        const val = clsAttr.value;
        if (val && val.kind === 'staticmethod_obj') return val.fn;
        if (val && val.kind === 'classmethod_obj') return this.mkBoundMethod(obj.cls, val.fn, clsAttr.owner);
        if (val && (val.kind === 'function' || val.kind === 'builtin_fn')) return this.mkBoundMethod(obj, val, clsAttr.owner);
        return val;
      }
      const ga = lookupClassAttr(obj.cls, '__getattr__');
      if (ga) return this.callMethodVal(obj, ga.value, [name], []);
      throw this.mkExc('AttributeError', `'${obj.cls.name}' object has no attribute '${name}'`);
    }
    if (obj.kind === 'function' && obj.attrs && obj.attrs.has(name)) {
      return obj.attrs.get(name);
    }
    if (obj.kind === 'function' && name === '__name__') return obj.name;
    if (obj.kind === 'function' && name === '__defaults__') {
      return obj.defaults ? this.mkTuple(obj.defaults) : null;
    }
    if (obj.kind === 'class' && name === '__name__') return obj.name;
    // Built-in type methods
    const method = this._lookupBuiltinMethod(obj, name);
    if (method) return method;
    throw this.mkExc('AttributeError', `'${pyTypeName(obj, this.classes)}' object has no attribute '${name}'`);
  }

  setAttr(obj, name, val) {
    if (obj && obj.kind === 'instance') {
      const clsAttr = lookupClassAttr(obj.cls, name);
      if (clsAttr && clsAttr.value && clsAttr.value.kind === 'property_obj') {
        if (!clsAttr.value.fset) throw this.mkExc('AttributeError', `property '${name}' has no setter`);
        this.callValue(clsAttr.value.fset, [obj, val], []);
        return;
      }
      this.setAttrRaw(obj, name, val);
      return;
    }
    if (obj && (obj.kind === 'class' || obj.kind === 'function' || obj.kind === 'module')) {
      this.setAttrRaw(obj, name, val);
      return;
    }
    throw this.mkExc('AttributeError', `'${pyTypeName(obj, this.classes)}' object has no attribute '${name}'`);
  }

  // --- Built-in Methods for str, list, dict, set, tuple, deque, generator ---
  _lookupBuiltinMethod(obj, name) {
    const vm = this;
    if (typeof obj === 'string') {
      const strMethods = {
        lower: () => obj.toLowerCase(),
        upper: () => obj.toUpperCase(),
        casefold: () => obj.toLowerCase(),
        capitalize: () => obj ? obj[0].toUpperCase() + obj.slice(1).toLowerCase() : '',
        title: () => obj.replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()),
        swapcase: () => Array.from(obj).map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
        strip: (chars = null) => pyStrip(obj, chars, true, true),
        lstrip: (chars = null) => pyStrip(obj, chars, true, false),
        rstrip: (chars = null) => pyStrip(obj, chars, false, true),
        split: (sep = null, maxsplit = -1n) => {
          const ms = Number(asBigInt(maxsplit));
          if (sep === null) {
            const trimmed = obj.trim();
            if (!trimmed) return vm.mkList([]);
            if (ms < 0) return vm.mkList(trimmed.split(/\s+/));
            const out = [];
            let rest = trimmed;
            for (let i = 0; i < ms; i++) {
              const m = rest.match(/\s+/);
              if (!m) break;
              out.push(rest.slice(0, m.index));
              rest = rest.slice(m.index + m[0].length);
            }
            out.push(rest);
            return vm.mkList(out);
          }
          if (sep === '') throw vm.mkExc('ValueError', 'empty separator');
          if (ms < 0) return vm.mkList(obj.split(sep));
          const out = [];
          let start = 0;
          for (let i = 0; i < ms; i++) {
            const idx = obj.indexOf(sep, start);
            if (idx === -1) break;
            out.push(obj.slice(start, idx));
            start = idx + sep.length;
          }
          out.push(obj.slice(start));
          return vm.mkList(out);
        },
        rsplit: (sep = null, maxsplit = -1n) => {
          const ms = Number(asBigInt(maxsplit));
          if (sep === null) {
            const all = obj.trim() ? obj.trim().split(/\s+/) : [];
            if (ms < 0 || ms >= all.length) return vm.mkList(all);
            const cut = all.length - ms;
            return vm.mkList([all.slice(0, cut).join(' '), ...all.slice(cut)]);
          }
          const parts = obj.split(sep);
          if (ms < 0 || ms >= parts.length) return vm.mkList(parts);
          const cut = parts.length - ms;
          return vm.mkList([parts.slice(0, cut).join(sep), ...parts.slice(cut)]);
        },
        splitlines: (keepends = false) => {
          if (!obj) return vm.mkList([]);
          const parts = obj.split(/(\r\n|\r|\n)/);
          const out = [];
          for (let i = 0; i < parts.length; i += 2) {
            const line = parts[i];
            const end = parts[i + 1] || '';
            if (i === parts.length - 1 && line === '') break;
            out.push(vm.pyBool(keepends) ? line + end : line);
          }
          return vm.mkList(out);
        },
        join: (iterable) => {
          const items = vm.iterToArray(iterable);
          for (const x of items) {
            if (typeof x !== 'string') throw vm.mkExc('TypeError', `sequence item: expected str instance, ${pyTypeName(x, vm.classes)} found`);
          }
          return items.join(obj);
        },
        replace: (oldS, newS, count = -1n) => {
          const c = Number(asBigInt(count));
          if (c < 0) return obj.split(oldS).join(newS);
          let res = obj;
          let idx = 0;
          let n = 0;
          let out = '';
          while (n < c) {
            const hit = res.indexOf(oldS, idx);
            if (hit === -1) break;
            out += res.slice(idx, hit) + newS;
            idx = hit + (oldS.length || 1);
            if (oldS === '') {
              if (hit < res.length) out += res[hit];
            }
            n++;
          }
          return out + res.slice(idx);
        },
        find: (sub, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const idx = obj.slice(s, e).indexOf(sub);
          return BigInt(idx === -1 ? -1 : idx + s);
        },
        rfind: (sub, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const idx = obj.slice(s, e).lastIndexOf(sub);
          return BigInt(idx === -1 ? -1 : idx + s);
        },
        index: (sub, start = 0n, end = null) => {
          const r = strMethods.find(sub, start, end);
          if (r === -1n) throw vm.mkExc('ValueError', 'substring not found');
          return r;
        },
        rindex: (sub, start = 0n, end = null) => {
          const r = strMethods.rfind(sub, start, end);
          if (r === -1n) throw vm.mkExc('ValueError', 'substring not found');
          return r;
        },
        count: (sub, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const slice = obj.slice(s, e);
          if (sub === '') return BigInt(Array.from(slice).length + 1);
          let c = 0; let pos = 0;
          while ((pos = slice.indexOf(sub, pos)) !== -1) { c++; pos += sub.length; }
          return BigInt(c);
        },
        startswith: (prefix, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const sub = obj.slice(s, e);
          if (prefix && prefix.kind === 'tuple') return prefix.items.some((p) => sub.startsWith(p));
          return sub.startsWith(prefix);
        },
        endswith: (suffix, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const sub = obj.slice(s, e);
          if (suffix && suffix.kind === 'tuple') return suffix.items.some((p) => sub.endsWith(p));
          return sub.endsWith(suffix);
        },
        isdigit: () => obj.length > 0 && /^\d+$/.test(obj),
        isalpha: () => obj.length > 0 && /^\p{L}+$/u.test(obj),
        isalnum: () => obj.length > 0 && /^[\p{L}\d]+$/u.test(obj),
        isspace: () => obj.length > 0 && /^\s+$/.test(obj),
        isupper: () => /\p{L}/u.test(obj) && obj === obj.toUpperCase() && obj !== obj.toLowerCase(),
        islower: () => /\p{L}/u.test(obj) && obj === obj.toLowerCase() && obj !== obj.toUpperCase(),
        zfill: (w) => {
          const width = Number(asBigInt(w));
          if (obj.length >= width) return obj;
          if (obj[0] === '+' || obj[0] === '-') return obj[0] + '0'.repeat(width - obj.length) + obj.slice(1);
          return '0'.repeat(width - obj.length) + obj;
        },
        center: (w, fill = ' ') => {
          const width = Number(asBigInt(w));
          const pad = width - Array.from(obj).length;
          if (pad <= 0) return obj;
          const left = Math.floor(pad / 2) + (pad % 2 === 1 && width % 2 === 0 ? 1 : 0);
          const right = pad - left;
          return fill.repeat(left) + obj + fill.repeat(right);
        },
        ljust: (w, fill = ' ') => {
          const pad = Number(asBigInt(w)) - Array.from(obj).length;
          return pad <= 0 ? obj : obj + fill.repeat(pad);
        },
        rjust: (w, fill = ' ') => {
          const pad = Number(asBigInt(w)) - Array.from(obj).length;
          return pad <= 0 ? obj : fill.repeat(pad) + obj;
        },
        removeprefix: (p) => obj.startsWith(p) ? obj.slice(p.length) : obj,
        removesuffix: (s) => (s && obj.endsWith(s)) ? obj.slice(0, -s.length) : obj,
        partition: (sep) => {
          const i = obj.indexOf(sep);
          if (i === -1) return vm.mkTuple([obj, '', '']);
          return vm.mkTuple([obj.slice(0, i), sep, obj.slice(i + sep.length)]);
        },
        rpartition: (sep) => {
          const i = obj.lastIndexOf(sep);
          if (i === -1) return vm.mkTuple(['', '', obj]);
          return vm.mkTuple([obj.slice(0, i), sep, obj.slice(i + sep.length)]);
        },
        format: (...args) => {
          // Positional & keyword handled via special wrapper below
          return vm._strDotFormat(obj, args, new Map());
        },
      };
      if (Object.prototype.hasOwnProperty.call(strMethods, name)) {
        if (name === 'format') {
          return vm.mkBuiltin('str.format', (args, kwargs) => vm._strDotFormat(obj, args, kwargs));
        }
        return vm.mkBuiltin(`str.${name}`, (args) => strMethods[name](...args));
      }
      return null;
    }

    if (obj.kind === 'list') {
      switch (name) {
        case 'append': return vm.mkBuiltin('list.append', ([x]) => { vm.seqSplice(obj, obj.items.length, 0, [x]); return null; });
        case 'extend': return vm.mkBuiltin('list.extend', ([it]) => { vm.seqSplice(obj, obj.items.length, 0, vm.iterToArray(it)); return null; });
        case 'insert': return vm.mkBuiltin('list.insert', ([idx, x]) => {
          let i = Number(asBigInt(idx));
          if (i < 0) i = Math.max(0, obj.items.length + i);
          if (i > obj.items.length) i = obj.items.length;
          vm.seqSplice(obj, i, 0, [x]);
          return null;
        });
        case 'pop': return vm.mkBuiltin('list.pop', (args) => {
          if (obj.items.length === 0) throw vm.mkExc('IndexError', 'pop from empty list');
          let i = args.length ? Number(asBigInt(args[0])) : obj.items.length - 1;
          if (i < 0) i += obj.items.length;
          if (i < 0 || i >= obj.items.length) throw vm.mkExc('IndexError', 'pop index out of range');
          return vm.seqSplice(obj, i, 1, [])[0];
        });
        case 'remove': return vm.mkBuiltin('list.remove', ([val]) => {
          const i = obj.items.findIndex((x) => x === val || vm.pyEq(x, val));
          if (i === -1) throw vm.mkExc('ValueError', 'list.remove(x): x not in list');
          vm.seqSplice(obj, i, 1, []);
          return null;
        });
        case 'clear': return vm.mkBuiltin('list.clear', () => { vm.seqSplice(obj, 0, obj.items.length, []); return null; });
        case 'copy': return vm.mkBuiltin('list.copy', () => vm.mkList(obj.items.slice()));
        case 'reverse': return vm.mkBuiltin('list.reverse', () => {
          vm.seqSplice(obj, 0, obj.items.length, obj.items.slice().reverse());
          return null;
        });
        case 'index': return vm.mkBuiltin('list.index', ([val, s = 0n, e = null]) => {
          const start = normIdx(Number(asBigInt(s)), obj.items.length);
          const end = e === null ? obj.items.length : normIdx(Number(asBigInt(e)), obj.items.length);
          for (let i = start; i < end; i++) if (obj.items[i] === val || vm.pyEq(obj.items[i], val)) return BigInt(i);
          throw vm.mkExc('ValueError', `${pyReprBasic(val)} is not in list`);
        });
        case 'count': return vm.mkBuiltin('list.count', ([val]) => {
          let c = 0n;
          for (const x of obj.items) if (x === val || vm.pyEq(x, val)) c++;
          return c;
        });
        case 'sort': return vm.mkBuiltin('list.sort', (args, kwargs) => {
          const keyFn = kwargs.get('key') ?? null;
          const rev = vm.pyBool(kwargs.get('reverse') ?? false);
          const keys = keyFn ? obj.items.map((x) => vm.callValue(keyFn, [x], [])) : obj.items.slice();
          const idxs = stableSortIndices(keys, (a, b) => {
            if (vm.pyEq(a, b)) return 0;
            return vm.pyCompare(a, b, '<') ? -1 : 1;
          });
          if (rev) idxs.reverse();
          const sorted = idxs.map((i) => obj.items[i]);
          vm.seqSplice(obj, 0, obj.items.length, sorted);
          return null;
        });
      }
    }

    if (obj.kind === 'tuple') {
      switch (name) {
        case 'count': return vm.mkBuiltin('tuple.count', ([val]) => {
          let c = 0n;
          for (const x of obj.items) if (x === val || vm.pyEq(x, val)) c++;
          return c;
        });
        case 'index': return vm.mkBuiltin('tuple.index', ([val, s = 0n, e = null]) => {
          const start = normIdx(Number(asBigInt(s)), obj.items.length);
          const end = e === null ? obj.items.length : normIdx(Number(asBigInt(e)), obj.items.length);
          for (let i = start; i < end; i++) if (obj.items[i] === val || vm.pyEq(obj.items[i], val)) return BigInt(i);
          throw vm.mkExc('ValueError', 'tuple.index(x): x not in tuple');
        });
      }
    }

    if (obj.kind === 'dict') {
      switch (name) {
        case 'get': return vm.mkBuiltin('dict.get', ([k, def = null]) => {
          const e = dictGetEntry(obj, k);
          return e ? e.value : def;
        });
        case 'keys': return vm.mkBuiltin('dict.keys', () => vm.mkList(obj.order.map((e) => e.key)));
        case 'values': return vm.mkBuiltin('dict.values', () => vm.mkList(obj.order.map((e) => e.value)));
        case 'items': return vm.mkBuiltin('dict.items', () => vm.mkList(obj.order.map((e) => vm.mkTuple([e.key, e.value]))));
        case 'pop': return vm.mkBuiltin('dict.pop', (args) => {
          const k = args[0];
          const e = dictGetEntry(obj, k);
          if (!e) {
            if (args.length > 1) return args[1];
            throw vm.mkExc('KeyError', pyReprBasic(k));
          }
          return vm.dictDelete(obj, k);
        });
        case 'popitem': return vm.mkBuiltin('dict.popitem', () => {
          if (obj.order.length === 0) throw vm.mkExc('KeyError', 'popitem(): dictionary is empty');
          const last = obj.order[obj.order.length - 1];
          vm.dictDelete(obj, last.key);
          return vm.mkTuple([last.key, last.value]);
        });
        case 'setdefault': return vm.mkBuiltin('dict.setdefault', ([k, def = null]) => {
          const e = dictGetEntry(obj, k);
          if (e) return e.value;
          vm.dictSet(obj, k, def);
          return def;
        });
        case 'update': return vm.mkBuiltin('dict.update', (args, kwargs) => {
          if (args.length > 0) {
            const src = args[0];
            if (src && src.kind === 'dict') {
              for (const e of src.order) vm.dictSet(obj, e.key, e.value);
            } else {
              for (const pair of vm.iterToArray(src)) {
                const [k, v] = vm.iterToArray(pair);
                vm.dictSet(obj, k, v);
              }
            }
          }
          for (const [k, v] of kwargs.entries()) vm.dictSet(obj, k, v);
          return null;
        });
        case 'clear': return vm.mkBuiltin('dict.clear', () => {
          for (const e of obj.order.slice()) vm.dictDelete(obj, e.key);
          return null;
        });
        case 'copy': return vm.mkBuiltin('dict.copy', () => {
          const d = vm.mkDict(null, obj.subClass, obj.defaultFactory);
          for (const e of obj.order) vm.dictSet(d, e.key, e.value);
          return d;
        });
        case 'most_common':
          if (obj.subClass === 'Counter') {
            return vm.mkBuiltin('Counter.most_common', (args) => {
              const sorted = obj.order.slice().sort((a, b) => (a.value < b.value ? 1 : a.value > b.value ? -1 : 0));
              const lim = args.length && args[0] !== null ? Number(asBigInt(args[0])) : sorted.length;
              return vm.mkList(sorted.slice(0, Math.max(0, lim)).map((e) => vm.mkTuple([e.key, e.value])));
            });
          }
          break;
      }
    }

    if (obj.kind === 'set' || obj.kind === 'frozenset') {
      const mut = obj.kind === 'set';
      if (mut) {
        switch (name) {
          case 'add': return vm.mkBuiltin('set.add', ([x]) => { vm.setAdd(obj, x); return null; });
          case 'remove': return vm.mkBuiltin('set.remove', ([x]) => { vm.setDelete(obj, x); return null; });
          case 'discard': return vm.mkBuiltin('set.discard', ([x]) => { if (setHasRaw(obj, x)) vm.setDelete(obj, x); return null; });
          case 'pop': return vm.mkBuiltin('set.pop', () => {
            if (obj.order.length === 0) throw vm.mkExc('KeyError', 'pop from an empty set');
            const first = obj.order[0].key;
            vm.setDelete(obj, first);
            return first;
          });
          case 'clear': return vm.mkBuiltin('set.clear', () => {
            for (const e of obj.order.slice()) vm.setDelete(obj, e.key);
            return null;
          });
          case 'update': return vm.mkBuiltin('set.update', (args) => {
            for (const it of args) for (const x of vm.iterToArray(it)) vm.setAdd(obj, x);
            return null;
          });
        }
      }
      switch (name) {
        case 'copy': return vm.mkBuiltin(`${obj.kind}.copy`, () => vm.mkSet(obj.order.map((e) => e.key), !mut));
        case 'union': return vm.mkBuiltin(`${obj.kind}.union`, (args) => {
          const all = obj.order.map((e) => e.key);
          for (const it of args) all.push(...vm.iterToArray(it));
          return vm.mkSet(all, !mut);
        });
        case 'intersection': return vm.mkBuiltin(`${obj.kind}.intersection`, (args) => {
          const others = args.map((it) => vm.mkSet(vm.iterToArray(it)));
          return vm.mkSet(obj.order.filter((e) => others.every((o) => setHasRaw(o, e.key))).map((e) => e.key), !mut);
        });
        case 'difference': return vm.mkBuiltin(`${obj.kind}.difference`, (args) => {
          const others = args.map((it) => vm.mkSet(vm.iterToArray(it)));
          return vm.mkSet(obj.order.filter((e) => others.every((o) => !setHasRaw(o, e.key))).map((e) => e.key), !mut);
        });
        case 'symmetric_difference': return vm.mkBuiltin(`${obj.kind}.symmetric_difference`, ([it]) => {
          const o = vm.mkSet(vm.iterToArray(it));
          const res = [];
          for (const e of obj.order) if (!setHasRaw(o, e.key)) res.push(e.key);
          for (const e of o.order) if (!setHasRaw(obj, e.key)) res.push(e.key);
          return vm.mkSet(res, !mut);
        });
        case 'issubset': return vm.mkBuiltin(`${obj.kind}.issubset`, ([it]) => {
          const o = vm.mkSet(vm.iterToArray(it));
          return obj.order.every((e) => setHasRaw(o, e.key));
        });
        case 'issuperset': return vm.mkBuiltin(`${obj.kind}.issuperset`, ([it]) => {
          return vm.iterToArray(it).every((x) => setHasRaw(obj, x));
        });
        case 'isdisjoint': return vm.mkBuiltin(`${obj.kind}.isdisjoint`, ([it]) => {
          return vm.iterToArray(it).every((x) => !setHasRaw(obj, x));
        });
      }
    }

    if (obj.kind === 'deque') {
      switch (name) {
        case 'append': return vm.mkBuiltin('deque.append', ([x]) => { vm.dequeAppend(obj, x); return null; });
        case 'appendleft': return vm.mkBuiltin('deque.appendleft', ([x]) => { vm.dequeAppendLeft(obj, x); return null; });
        case 'pop': return vm.mkBuiltin('deque.pop', () => {
          if (obj.items.length === 0) throw vm.mkExc('IndexError', 'pop from an empty deque');
          return vm.seqSplice(obj, obj.items.length - 1, 1, [])[0];
        });
        case 'popleft': return vm.mkBuiltin('deque.popleft', () => {
          if (obj.items.length === 0) throw vm.mkExc('IndexError', 'pop from an empty deque');
          return vm.seqSplice(obj, 0, 1, [])[0];
        });
        case 'extend': return vm.mkBuiltin('deque.extend', ([it]) => {
          for (const x of vm.iterToArray(it)) vm.dequeAppend(obj, x);
          return null;
        });
        case 'extendleft': return vm.mkBuiltin('deque.extendleft', ([it]) => {
          for (const x of vm.iterToArray(it)) vm.dequeAppendLeft(obj, x);
          return null;
        });
        case 'clear': return vm.mkBuiltin('deque.clear', () => { vm.seqSplice(obj, 0, obj.items.length, []); return null; });
        case 'copy': return vm.mkBuiltin('deque.copy', () => vm.mkDeque(obj.items.slice(), obj.maxlen));
        case 'rotate': return vm.mkBuiltin('deque.rotate', (args) => {
          if (obj.items.length === 0) return null;
          const n = args.length ? Number(asBigInt(args[0])) : 1;
          const len = obj.items.length;
          const k = ((n % len) + len) % len;
          if (k === 0) return null;
          const rotated = [...obj.items.slice(len - k), ...obj.items.slice(0, len - k)];
          vm.seqSplice(obj, 0, len, rotated);
          return null;
        });
      }
    }

    if (obj.kind === 'generator') {
      switch (name) {
        case 'send': return vm.mkBuiltin('generator.send', ([val]) => {
          if (obj.state === 'created' && val !== null) {
            throw vm.mkExc('TypeError', "can't send non-None value to a just-started generator");
          }
          const r = vm.stepGenerator(obj, val, null);
          if (r === STOP_ITER) throw vm.mkExc('StopIteration', '');
          return r;
        });
        case 'close': return vm.mkBuiltin('generator.close', () => { obj.state = 'exhausted'; return null; });
      }
    }

    return null;
  }

  _strDotFormat(tmpl, args, kwargs) {
    let autoIdx = 0;
    let out = '';
    for (let i = 0; i < tmpl.length; i++) {
      if (tmpl[i] === '{') {
        if (tmpl[i + 1] === '{') { out += '{'; i++; continue; }
        const close = tmpl.indexOf('}', i + 1);
        if (close === -1) throw this.mkExc('ValueError', "Single '{' encountered in format string");
        const field = tmpl.slice(i + 1, close);
        i = close;
        const colonIdx = field.indexOf(':');
        let target = colonIdx === -1 ? field : field.slice(0, colonIdx);
        const spec = colonIdx === -1 ? '' : field.slice(colonIdx + 1);
        let conv = null;
        const bangIdx = target.indexOf('!');
        if (bangIdx !== -1) { conv = target.slice(bangIdx + 1); target = target.slice(0, bangIdx); }
        let val;
        if (target === '') val = args[autoIdx++];
        else if (/^\d+$/.test(target)) val = args[parseInt(target, 10)];
        else val = kwargs.get(target);
        if (conv === 'r') val = this.pyRepr(val);
        else if (conv === 's') val = this.pyStr(val);
        out += pyFormatBasic(val, spec);
      } else if (tmpl[i] === '}') {
        if (tmpl[i + 1] === '}') { out += '}'; i++; continue; }
        throw this.mkExc('ValueError', "Single '}' encountered in format string");
      } else {
        out += tmpl[i];
      }
    }
    return out;
  }

  // --- Built-in Functions ---
  _initBuiltins() {
    const vm = this;
    const def = (name, fn) => {
      const b = this.mkBuiltin(name, fn);
      if (this.classes[name]) {
        this.classCtors.set(name, b);
      } else {
        this.builtins.set(name, b);
      }
    };
    // Expose built-in classes in builtins (so isinstance, issubclass, type(x) is int all work!)
    for (const [k, cls] of Object.entries(this.classes)) {
      this.builtins.set(k, cls);
    }
    this.classes.dict.attrs.set('fromkeys', this.mkBuiltin('dict.fromkeys', ([iterable, value = null]) => {
      const d = vm.mkDict();
      for (const k of vm.iterToArray(iterable)) vm.dictSet(d, k, value);
      return d;
    }));

    def('print', (args, kwargs) => {
      const sep = kwargs.has('sep') && kwargs.get('sep') !== null ? String(kwargs.get('sep')) : ' ';
      const end = kwargs.has('end') && kwargs.get('end') !== null ? String(kwargs.get('end')) : '\n';
      const line = args.map((a) => vm.pyStr(a)).join(sep) + end;
      vm.emitStdout(line);
      return null;
    });
    def('len', ([x]) => vm.pyLen(x));
    def('range', (args) => {
      if (args.length === 1) return vm.mkRange(0n, asBigInt(args[0]), 1n);
      if (args.length === 2) return vm.mkRange(asBigInt(args[0]), asBigInt(args[1]), 1n);
      if (args.length === 3) return vm.mkRange(asBigInt(args[0]), asBigInt(args[1]), asBigInt(args[2]));
      throw vm.mkExc('TypeError', `range expected at most 3 arguments, got ${args.length}`);
    });
    def('int', (args) => {
      if (args.length === 0) return 0n;
      const x = args[0];
      if (args.length >= 2) return parsePyInt(String(x), Number(asBigInt(args[1])));
      if (typeof x === 'bigint') return x;
      if (typeof x === 'boolean') return x ? 1n : 0n;
      if (typeof x === 'number') {
        if (!Number.isFinite(x)) throw vm.mkExc(Number.isNaN(x) ? 'ValueError' : 'OverflowError', 'cannot convert float NaN or infinity to integer');
        return BigInt(Math.trunc(x));
      }
      if (typeof x === 'string') return parsePyInt(x, 10);
      throw vm.mkExc('TypeError', `int() argument must be a string, a bytes-like object or a real number, not '${pyTypeName(x, vm.classes)}'`);
    });
    def('float', (args) => {
      if (args.length === 0) return 0.0;
      const x = args[0];
      if (typeof x === 'number') return x;
      if (typeof x === 'boolean') return x ? 1.0 : 0.0;
      if (typeof x === 'bigint') return asFloat(x);
      if (typeof x === 'string') {
        const s = x.trim().toLowerCase().replaceAll('_', '');
        if (s === 'inf' || s === '+inf' || s === 'infinity' || s === '+infinity') return Infinity;
        if (s === '-inf' || s === '-infinity') return -Infinity;
        if (s === 'nan' || s === '+nan' || s === '-nan') return NaN;
        if (!/^[+-]?(\d+\.?\d*|\.\d+)([e][+-]?\d+)?$/.test(s)) {
          throw vm.mkExc('ValueError', `could not convert string to float: '${x}'`);
        }
        return parseFloat(s);
      }
      throw vm.mkExc('TypeError', `float() argument must be a string or a real number`);
    });
    def('bool', (args) => args.length === 0 ? false : vm.pyBool(args[0]));
    def('str', (args) => args.length === 0 ? '' : vm.pyStr(args[0]));
    def('repr', ([x]) => vm.pyRepr(x));
    def('list', (args) => args.length === 0 ? vm.mkList([]) : vm.mkList(vm.iterToArray(args[0])));
    def('tuple', (args) => args.length === 0 ? vm.mkTuple([]) : vm.mkTuple(vm.iterToArray(args[0])));
    def('set', (args) => args.length === 0 ? vm.mkSet([]) : vm.mkSet(vm.iterToArray(args[0])));
    def('frozenset', (args) => args.length === 0 ? vm.mkSet([], true) : vm.mkSet(vm.iterToArray(args[0]), true));
    def('dict', (args, kwargs) => {
      const d = vm.mkDict();
      if (args.length > 0) {
        const src = args[0];
        if (src && src.kind === 'dict') {
          for (const e of src.order) vm.dictSet(d, e.key, e.value);
        } else {
          for (const item of vm.iterToArray(src)) {
            const [k, v] = vm.iterToArray(item);
            vm.dictSet(d, k, v);
          }
        }
      }
      for (const [k, v] of kwargs.entries()) vm.dictSet(d, k, v);
      return d;
    });
    def('abs', ([x]) => {
      if (isIntLike(x)) { const b = asBigInt(x); return b < 0n ? -b : b; }
      if (typeof x === 'number') return Math.abs(x);
      if (x && x.kind === 'instance') {
        const m = lookupClassAttr(x.cls, '__abs__');
        if (m) return vm.callMethodVal(x, m.value, [], []);
      }
      throw vm.mkExc('TypeError', `bad operand type for abs(): '${pyTypeName(x, vm.classes)}'`);
    });
    def('round', ([x, nd = null]) => {
      const num = typeof x === 'boolean' ? (x ? 1n : 0n) : x;
      const n = nd === null ? null : asBigInt(nd);
      return pyRoundNumber(num, n);
    });
    def('divmod', ([a, b]) => {
      if (isIntLike(a) && isIntLike(b)) {
        const [q, r] = pyDivmodBig(asBigInt(a), asBigInt(b));
        return vm.mkTuple([q, r]);
      }
      const [q, r] = pyDivmodFloat(asFloat(a), asFloat(b));
      return vm.mkTuple([q, r]);
    });
    def('pow', (args) => {
      if (args.length === 3) return pyPowBigMod(asBigInt(args[0]), asBigInt(args[1]), asBigInt(args[2]));
      return vm.binaryOp('**', args[0], args[1]);
    });
    def('sum', ([it, start = 0n]) => {
      let acc = start;
      for (const x of vm.iterToArray(it)) acc = vm.binaryOp('+', acc, x);
      return acc;
    });
    def('min', (args, kwargs) => vm._minMax(args, kwargs, false));
    def('max', (args, kwargs) => vm._minMax(args, kwargs, true));
    def('sorted', ([it], kwargs) => {
      const arr = vm.iterToArray(it);
      const keyFn = kwargs.get('key') ?? null;
      const rev = vm.pyBool(kwargs.get('reverse') ?? false);
      const keys = keyFn ? arr.map((x) => vm.callValue(keyFn, [x], [])) : arr.slice();
      const idxs = stableSortIndices(keys, (a, b) => {
        if (vm.pyEq(a, b)) return 0;
        return vm.pyCompare(a, b, '<') ? -1 : 1;
      });
      if (rev) idxs.reverse();
      return vm.mkList(idxs.map((i) => arr[i]));
    });
    def('reversed', ([seq]) => {
      const arr = vm.iterToArray(seq).reverse();
      return { kind: 'iter', items: arr, idx: 0 };
    });
    def('enumerate', (args, kwargs) => {
      const it = args[0];
      let idx = asBigInt(kwargs.has('start') ? kwargs.get('start') : (args.length >= 2 ? args[1] : 0n));
      const inner = vm.getIter(it);
      return {
        kind: 'iter',
        fn: () => {
          const v = vm.iterNext(inner);
          if (v === STOP_ITER) return STOP_ITER;
          return vm.mkTuple([idx++, v]);
        },
      };
    });
    def('zip', (args, kwargs) => {
      const strict = vm.pyBool(kwargs.get('strict') ?? false);
      const iters = args.map((a) => vm.getIter(a));
      if (iters.length === 0) return { kind: 'iter', items: [], idx: 0 };
      return {
        kind: 'iter',
        fn: () => {
          const vals = iters.map((it) => vm.iterNext(it));
          const doneCount = vals.filter((v) => v === STOP_ITER).length;
          if (doneCount === iters.length) return STOP_ITER;
          if (doneCount > 0) {
            if (strict) throw vm.mkExc('ValueError', 'zip() argument length mismatch');
            return STOP_ITER;
          }
          return vm.mkTuple(vals);
        },
      };
    });
    def('map', ([fn, ...iters]) => {
      const its = iters.map((x) => vm.getIter(x));
      return {
        kind: 'iter',
        fn: () => {
          const vals = its.map((it) => vm.iterNext(it));
          if (vals.some((v) => v === STOP_ITER)) return STOP_ITER;
          return vm.callValue(fn, vals, []);
        },
      };
    });
    def('filter', ([fn, it]) => {
      const inner = vm.getIter(it);
      return {
        kind: 'iter',
        fn: () => {
          while (true) {
            const v = vm.iterNext(inner);
            if (v === STOP_ITER) return STOP_ITER;
            const keep = fn === null ? vm.pyBool(v) : vm.pyBool(vm.callValue(fn, [v], []));
            if (keep) return v;
          }
        },
      };
    });
    def('any', ([it]) => {
      const inner = vm.getIter(it);
      while (true) {
        const v = vm.iterNext(inner);
        if (v === STOP_ITER) return false;
        if (vm.pyBool(v)) return true;
      }
    });
    def('all', ([it]) => {
      const inner = vm.getIter(it);
      while (true) {
        const v = vm.iterNext(inner);
        if (v === STOP_ITER) return true;
        if (!vm.pyBool(v)) return false;
      }
    });
    def('chr', ([n]) => {
      const cp = Number(asBigInt(n));
      if (cp < 0 || cp > 0x10ffff) throw vm.mkExc('ValueError', 'chr() arg not in range(0x110000)');
      return String.fromCodePoint(cp);
    });
    def('ord', ([s]) => {
      const cps = Array.from(String(s));
      if (cps.length !== 1) throw vm.mkExc('TypeError', `ord() expected a character, but string of length ${cps.length} found`);
      return BigInt(cps[0].codePointAt(0));
    });
    def('bin', ([x]) => {
      const n = asBigInt(x);
      return n < 0n ? '-0b' + (-n).toString(2) : '0b' + n.toString(2);
    });
    def('oct', ([x]) => {
      const n = asBigInt(x);
      return n < 0n ? '-0o' + (-n).toString(8) : '0o' + n.toString(8);
    });
    def('hex', ([x]) => {
      const n = asBigInt(x);
      return n < 0n ? '-0x' + (-n).toString(16) : '0x' + n.toString(16);
    });
    def('id', ([x]) => {
      if (x && typeof x.id === 'number') return BigInt(x.id * 16 + 0x100000);
      return BigInt(Math.abs(hashString(typeof x + ':' + String(x))));
    });
    def('hash', ([x]) => BigInt(hashString(makeDictKey(x))));
    def('type', ([x]) => pyGetClass(x, vm.classes));
    def('isinstance', ([x, cls]) => isInstance(x, cls, vm.classes));
    def('issubclass', ([sub, cls]) => isSubclass(sub, cls));
    def('callable', ([x]) => !!(x && (x.kind === 'function' || x.kind === 'bound_method' || x.kind === 'builtin_fn' || x.kind === 'class' || (x.kind === 'instance' && lookupClassAttr(x.cls, '__call__')))));
    def('getattr', (args) => {
      try { return vm.getAttr(args[0], args[1]); }
      catch (e) {
        if (args.length >= 3 && e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(vm.classes.AttributeError)) return args[2];
        throw e;
      }
    });
    def('setattr', ([o, n, v]) => { vm.setAttr(o, n, v); return null; });
    def('hasattr', ([o, n]) => {
      try { vm.getAttr(o, n); return true; }
      catch (e) {
        if (e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(vm.classes.AttributeError)) return false;
        throw e;
      }
    });
    def('delattr', ([o, n]) => { vm.delAttrRaw(o, n); return null; });
    def('iter', ([x]) => vm.getIter(x));
    def('next', (args) => {
      const r = vm.iterNext(args[0]);
      if (r === STOP_ITER) {
        if (args.length >= 2) return args[1];
        throw vm.mkExc('StopIteration', '');
      }
      return r;
    });
    def('format', ([v, spec = '']) => pyFormatBasic(v, String(spec)));
    def('slice', (args) => {
      if (args.length === 1) return vm.mkSlice(null, args[0], null);
      if (args.length === 2) return vm.mkSlice(args[0], args[1], null);
      return vm.mkSlice(args[0], args[1], args[2]);
    });
    def('staticmethod', ([fn]) => ({ id: vm.allocId(false), kind: 'staticmethod_obj', fn }));
    def('classmethod', ([fn]) => ({ id: vm.allocId(false), kind: 'classmethod_obj', fn }));
    def('property', (args) => ({ id: vm.allocId(false), kind: 'property_obj', fget: args[0] || null, fset: args[1] || null,
      attrs: new Map([['setter', vm.mkBuiltin('property.setter', ([s]) => ({ id: vm.allocId(false), kind: 'property_obj', fget: args[0] || null, fset: s }))]]) }));
    def('super', (args) => {
      let startCls, self;
      if (args.length === 0) {
        const frame = vm.callStack[vm.callStack.length - 1];
        const cell = frame && frame.closureCells && frame.closureCells.get('__class__');
        if (!cell || cell.value === UNBOUND) throw vm.mkExc('RuntimeError', 'super(): __class__ cell not found');
        startCls = cell.value;
        const firstParam = frame.code.paramNames[0];
        self = frame.locals.get(firstParam);
      } else {
        startCls = args[0];
        self = args[1];
      }
      const selfCls = self && self.kind === 'class' ? self : pyGetClass(self, vm.classes);
      return { id: vm.allocId(false), kind: 'super_obj', startCls, self, selfCls };
    });
    def('__build_class__', (args) => {
      const [bodyFn, name, ...bases] = args;
      const baseClasses = bases.length > 0 ? bases : [vm.classes.object];
      const cls = {
        id: vm.allocId(),
        kind: 'class',
        name,
        bases: baseClasses,
        mro: [],
        attrs: new Map(),
      };
      cls.mro = computeMRO(cls, baseClasses);
      if (vm.traceEnabled) {
        vm.tracer.pushOp([T_OBJ_NEW, cls.id, 'class', { name, bases: baseClasses.map((b) => b.name) }]);
      }
      // Run class body frame
      const ret = vm._runClassBody(bodyFn, cls);
      if (ret && ret.kind === 'cell') vm.setCell(ret, cls);
      return cls;
    });
    def('dir', ([x]) => {
      const names = new Set();
      if (x && x.attrs) for (const k of x.attrs.keys()) names.add(k);
      if (x && x.kind === 'instance') for (const c of x.cls.mro) for (const k of c.attrs.keys()) names.add(k);
      return vm.mkList(Array.from(names).sort());
    });
    def('vars', ([x]) => {
      const d = vm.mkDict();
      if (x && x.attrs) for (const [k, v] of x.attrs.entries()) vm.dictSet(d, k, v);
      return d;
    });
    // Also map class constructors cleanly via _callClass below!
  }

  _minMax(args, kwargs, isMax) {
    const keyFn = kwargs.get('key') ?? null;
    const hasDef = kwargs.has('default');
    const items = args.length === 1 ? this.iterToArray(args[0]) : args;
    if (items.length === 0) {
      if (hasDef) return kwargs.get('default');
      throw this.mkExc('ValueError', `${isMax ? 'max' : 'min'}() arg is an empty sequence`);
    }
    let best = items[0];
    let bestKey = keyFn ? this.callValue(keyFn, [best], []) : best;
    for (let i = 1; i < items.length; i++) {
      const cand = items[i];
      const ck = keyFn ? this.callValue(keyFn, [cand], []) : cand;
      if (this.pyCompare(ck, bestKey, isMax ? '>' : '<')) {
        best = cand;
        bestKey = ck;
      }
    }
    return best;
  }

  // --- Built-in Mini Standard Library ---
  _initModules() {
    const vm = this;
    const gcd2 = (a, b) => {
      let x = a < 0n ? -a : a;
      let y = b < 0n ? -b : b;
      while (y !== 0n) [x, y] = [y, x % y];
      return x;
    };
    this.mkModule('math', {
      pi: Math.PI,
      e: Math.E,
      inf: Infinity,
      nan: NaN,
      sqrt: this.mkBuiltin('math.sqrt', ([x]) => {
        const f = asFloat(x);
        if (f < 0) throw vm.mkExc('ValueError', 'math domain error');
        return Math.sqrt(f);
      }),
      floor: this.mkBuiltin('math.floor', ([x]) => isIntLike(x) ? asBigInt(x) : BigInt(Math.floor(asFloat(x)))),
      ceil: this.mkBuiltin('math.ceil', ([x]) => isIntLike(x) ? asBigInt(x) : BigInt(Math.ceil(asFloat(x)))),
      fabs: this.mkBuiltin('math.fabs', ([x]) => Math.abs(asFloat(x))),
      factorial: this.mkBuiltin('math.factorial', ([x]) => {
        const n = asBigInt(x);
        if (n < 0n) throw vm.mkExc('ValueError', 'factorial() not defined for negative values');
        let r = 1n;
        for (let i = 2n; i <= n; i++) r *= i;
        return r;
      }),
      gcd: this.mkBuiltin('math.gcd', (args) => args.reduce((acc, v) => gcd2(acc, asBigInt(v)), 0n)),
      lcm: this.mkBuiltin('math.lcm', (args) => args.reduce((acc, v) => {
        const b = asBigInt(v);
        if (acc === 0n || b === 0n) return 0n;
        const g = gcd2(acc, b);
        const res = (acc / g) * b;
        return res < 0n ? -res : res;
      }, 1n)),
      sin: this.mkBuiltin('math.sin', ([x]) => Math.sin(asFloat(x))),
      cos: this.mkBuiltin('math.cos', ([x]) => Math.cos(asFloat(x))),
      tan: this.mkBuiltin('math.tan', ([x]) => Math.tan(asFloat(x))),
      log: this.mkBuiltin('math.log', ([x, base = null]) => base === null ? Math.log(asFloat(x)) : Math.log(asFloat(x)) / Math.log(asFloat(base))),
      log2: this.mkBuiltin('math.log2', ([x]) => Math.log2(asFloat(x))),
      log10: this.mkBuiltin('math.log10', ([x]) => Math.log10(asFloat(x))),
      exp: this.mkBuiltin('math.exp', ([x]) => Math.exp(asFloat(x))),
      isinf: this.mkBuiltin('math.isinf', ([x]) => !Number.isFinite(asFloat(x)) && !Number.isNaN(asFloat(x))),
      isnan: this.mkBuiltin('math.isnan', ([x]) => Number.isNaN(asFloat(x))),
      isfinite: this.mkBuiltin('math.isfinite', ([x]) => Number.isFinite(asFloat(x))),
      isclose: this.mkBuiltin('math.isclose', ([a, b], kw) => {
        const rt = kw.has('rel_tol') ? asFloat(kw.get('rel_tol')) : 1e-9;
        const at = kw.has('abs_tol') ? asFloat(kw.get('abs_tol')) : 0.0;
        const fa = asFloat(a); const fb = asFloat(b);
        if (fa === fb) return true;
        if (!Number.isFinite(fa) || !Number.isFinite(fb)) return false;
        return Math.abs(fa - fb) <= Math.max(rt * Math.max(Math.abs(fa), Math.abs(fb)), at);
      }),
    });

    this.mkModule('collections', {
      deque: this.mkBuiltin('deque', (args, kwargs) => {
        const items = args.length > 0 ? vm.iterToArray(args[0]) : [];
        const ml = kwargs.has('maxlen') && kwargs.get('maxlen') !== null ? Number(asBigInt(kwargs.get('maxlen'))) : null;
        return vm.mkDeque(items, ml);
      }),
      defaultdict: this.mkBuiltin('defaultdict', (args) => {
        const factory = args.length > 0 ? args[0] : null;
        const d = vm.mkDict(null, 'defaultdict', factory);
        if (args.length > 1) {
          const src = args[1];
          if (src && src.kind === 'dict') for (const e of src.order) vm.dictSet(d, e.key, e.value);
        }
        return d;
      }),
      Counter: this.mkBuiltin('Counter', (args) => {
        const c = vm.mkDict(null, 'Counter');
        if (args.length > 0) {
          const src = args[0];
          if (src && src.kind === 'dict') {
            for (const e of src.order) vm.dictSet(c, e.key, e.value);
          } else {
            for (const x of vm.iterToArray(src)) {
              const cur = dictGetEntry(c, x);
              vm.dictSet(c, x, cur ? cur.value + 1n : 1n);
            }
          }
        }
        return c;
      }),
    });

    const deepCopy = (v, memo = new Map()) => {
      if (!isObj(v) || v.__ellipsis) return v;
      if (memo.has(v.id)) return memo.get(v.id);
      if (v.kind === 'list') {
        const out = vm.mkList([]);
        memo.set(v.id, out);
        for (const x of v.items) vm.seqSplice(out, out.items.length, 0, [deepCopy(x, memo)]);
        return out;
      }
      if (v.kind === 'tuple') {
        const out = vm.mkTuple(v.items.map((x) => deepCopy(x, memo)));
        memo.set(v.id, out);
        return out;
      }
      if (v.kind === 'dict') {
        const out = vm.mkDict(null, v.subClass, v.defaultFactory);
        memo.set(v.id, out);
        for (const e of v.order) vm.dictSet(out, deepCopy(e.key, memo), deepCopy(e.value, memo));
        return out;
      }
      if (v.kind === 'set') {
        const out = vm.mkSet([], false);
        memo.set(v.id, out);
        for (const e of v.order) vm.setAdd(out, deepCopy(e.key, memo));
        return out;
      }
      return v;
    };
    this.mkModule('copy', {
      copy: this.mkBuiltin('copy.copy', ([v]) => {
        if (v && v.kind === 'list') return vm.mkList(v.items.slice());
        if (v && v.kind === 'dict') {
          const d = vm.mkDict(null, v.subClass, v.defaultFactory);
          for (const e of v.order) vm.dictSet(d, e.key, e.value);
          return d;
        }
        if (v && v.kind === 'set') return vm.mkSet(v.order.map((e) => e.key));
        if (v && v.kind === 'deque') return vm.mkDeque(v.items.slice(), v.maxlen);
        return v;
      }),
      deepcopy: this.mkBuiltin('copy.deepcopy', ([v]) => deepCopy(v)),
    });

    this.mkModule('heapq', {
      heappush: this.mkBuiltin('heapq.heappush', ([heap, item]) => {
        vm.seqSplice(heap, heap.items.length, 0, [item]);
        let i = heap.items.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (vm.pyCompare(heap.items[i], heap.items[p], '<')) {
            const tmp = heap.items[p];
            vm.seqSet(heap, p, heap.items[i]);
            vm.seqSet(heap, i, tmp);
            i = p;
          } else break;
        }
        return null;
      }),
      heappop: this.mkBuiltin('heapq.heappop', ([heap]) => {
        if (heap.items.length === 0) throw vm.mkExc('IndexError', 'index out of range');
        const last = vm.seqSplice(heap, heap.items.length - 1, 1, [])[0];
        if (heap.items.length === 0) return last;
        const ret = heap.items[0];
        vm.seqSet(heap, 0, last);
        let i = 0;
        const n = heap.items.length;
        while (true) {
          let sm = i;
          const l = 2 * i + 1; const r = 2 * i + 2;
          if (l < n && vm.pyCompare(heap.items[l], heap.items[sm], '<')) sm = l;
          if (r < n && vm.pyCompare(heap.items[r], heap.items[sm], '<')) sm = r;
          if (sm === i) break;
          const tmp = heap.items[i];
          vm.seqSet(heap, i, heap.items[sm]);
          vm.seqSet(heap, sm, tmp);
          i = sm;
        }
        return ret;
      }),
    });
  }

  // --- Frame Creation & Execution ---
  _createFrame(code, globals, localsInit = null, closureCells = null, parentId = 0, isGen = false) {
    const locals = new Map();
    const cells = new Map();
    if (closureCells) {
      for (const [k, c] of closureCells.entries()) cells.set(k, c);
    }
    const id = this.nextFrameId++;
    const frame = {
      id,
      name: code.name,
      code,
      ip: 0,
      stack: [],
      locals,
      globals,
      closureCells: cells,
      blocks: [],
      pendingUnwind: null,
      line: code.lines[0] || 1,
      parentId,
      isModule: !!code.flags.isModule,
      isClass: !!code.flags.isClass,
      isGen,
      classObj: null,
      yieldedGen: null,
    };
    // Create fresh cellvars for this frame!
    for (const cv of code.cellvars) {
      const cell = this.mkCell(cv, UNBOUND);
      cells.set(cv, cell);
    }
    if (localsInit) {
      for (const [k, v] of localsInit.entries()) {
        if (cells.has(k) && code.cellvars.includes(k)) {
          this.setCell(cells.get(k), v);
        } else {
          locals.set(k, v);
        }
      }
    }
    return frame;
  }

  _bindArgs(fn, posArgs, kwArgs) {
    const code = fn.code;
    const locals = new Map();
    const totalNamed = code.argcount + code.kwonlyargcount;
    const posParamCount = code.argcount;
    const kwMap = new Map(kwArgs);
    const varargs = [];

    // Map positional arguments
    for (let i = 0; i < posArgs.length; i++) {
      if (i < posParamCount) {
        locals.set(code.paramNames[i], posArgs[i]);
      } else if (code.vararg) {
        varargs.push(posArgs[i]);
      } else {
        throw this.mkExc('TypeError', `${fn.name}() takes ${posParamCount} positional arguments but ${posArgs.length} were given`);
      }
    }

    // Map keyword arguments
    const extraKw = [];
    for (const [k, v] of kwMap.entries()) {
      const pIdx = code.paramNames.indexOf(k);
      if (pIdx !== -1) {
        if (locals.has(k)) throw this.mkExc('TypeError', `${fn.name}() got multiple values for argument '${k}'`);
        locals.set(k, v);
      } else if (code.kwarg) {
        extraKw.push([k, v]);
      } else {
        throw this.mkExc('TypeError', `${fn.name}() got an unexpected keyword argument '${k}'`);
      }
    }

    // Fill positional defaults (aligned to the right of posParamCount!)
    if (fn.defaults && fn.defaults.length > 0) {
      const firstDef = posParamCount - fn.defaults.length;
      for (let i = 0; i < fn.defaults.length; i++) {
        const name = code.paramNames[firstDef + i];
        if (!locals.has(name)) locals.set(name, fn.defaults[i]);
      }
    }
    // Fill kwonly defaults
    if (fn.kwdefaults) {
      for (const [k, v] of fn.kwdefaults.entries()) {
        if (!locals.has(k)) locals.set(k, v);
      }
    }

    // Check missing required args
    for (let i = 0; i < totalNamed; i++) {
      const name = code.paramNames[i];
      if (!locals.has(name)) {
        throw this.mkExc('TypeError', `${fn.name}() missing 1 required argument: '${name}'`);
      }
    }

    if (code.vararg) locals.set(code.vararg, this.mkTuple(varargs));
    if (code.kwarg) {
      const kd = this.mkDict();
      for (const [k, v] of extraKw) this.dictSet(kd, k, v);
      locals.set(code.kwarg, kd);
    }
    return locals;
  }

  callValue(callee, posArgs, kwEntries) {
    if (callee && callee.kind === 'builtin_fn') {
      const kwMap = new Map(kwEntries);
      return callee.fn(posArgs, kwMap);
    }
    if (callee && callee.kind === 'bound_method') {
      return this.callValue(callee.func, [callee.self, ...posArgs], kwEntries);
    }
    if (callee && callee.kind === 'function') {
      if (this.callStack.length >= this.maxRecursion) {
        throw this.mkExc('RecursionError', 'maximum recursion depth exceeded');
      }
      const localsInit = this._bindArgs(callee, posArgs, kwEntries);
      const parentId = this.callStack.length ? this.callStack[this.callStack.length - 1].id : 0;
      const frame = this._createFrame(callee.code, callee.globals, localsInit, callee.closureCells, parentId, !!callee.code.flags.isGenerator);
      if (callee.code.flags.isGenerator) {
        return this.mkGenerator(callee.name, frame);
      }
      return this._runFrame(frame, EV_CALL);
    }
    if (callee && callee.kind === 'class') {
      // Built-in class constructors delegate to classCtors
      if (callee.isBuiltin) {
        if (callee.mro.includes(this.classes.BaseException)) {
          return this.mkInstance(callee, posArgs);
        }
        const ctor = this.classCtors.get(callee.name);
        if (ctor && ctor.kind === 'builtin_fn') return ctor.fn(posArgs, new Map(kwEntries));
        if (callee === this.classes.object) return this.mkInstance(callee);
      }
      const isExc = callee.mro.includes(this.classes.BaseException);
      const inst = this.mkInstance(callee, isExc ? posArgs : undefined);
      const init = lookupClassAttr(callee, '__init__');
      if (init) {
        this.callValue(init.value, [inst, ...posArgs], kwEntries);
      }
      return inst;
    }
    if (callee && callee.kind === 'instance') {
      const mc = lookupClassAttr(callee.cls, '__call__');
      if (mc) return this.callMethodVal(callee, mc.value, posArgs, kwEntries);
    }
    throw this.mkExc('TypeError', `'${pyTypeName(callee, this.classes)}' object is not callable`);
  }

  callMethodVal(self, methodVal, posArgs, kwEntries) {
    if (methodVal && methodVal.kind === 'function') {
      return this.callValue(methodVal, [self, ...posArgs], kwEntries);
    }
    return this.callValue(methodVal, posArgs, kwEntries);
  }

  _runClassBody(bodyFn, cls) {
    const parentId = this.callStack.length ? this.callStack[this.callStack.length - 1].id : 0;
    const frame = this._createFrame(bodyFn.code, bodyFn.globals, null, bodyFn.closureCells, parentId, false);
    frame.classObj = cls;
    return this._runFrame(frame, EV_CALL);
  }

  stepGenerator(gen, sendVal = null, throwExc = null) {
    if (gen.state === 'exhausted') return STOP_ITER;
    if (gen.state === 'running') throw this.mkExc('ValueError', 'generator already executing');
    const frame = gen.frame;
    if (gen.state === 'suspended') {
      if (frame._yfResume) {
        frame._yfResume = false;
      } else {
        frame.stack.push(sendVal);
      }
    }
    gen.state = 'running';
    frame.yieldedGen = gen;
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'suspended', 'running']);
    }
    let yielded = false;
    let yieldValue = null;
    try {
      const res = this._runFrame(frame, EV_RESUME, () => {
        yielded = true;
      });
      if (res && res.__yielded) {
        yieldValue = res.value;
        gen.state = 'suspended';
        gen.yielded.push(yieldValue);
        if (this.traceEnabled) {
          this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'running', 'suspended']);
          this.tracer.pushOp([T_OBJ_META, gen.id, 'line', gen.frame.line, frame.line]);
          this.tracer.pushOp([T_OBJ_META, gen.id, 'yieldPush', null, this.tracer.encode(yieldValue)]);
        }
        return yieldValue;
      }
      gen.state = 'exhausted';
      if (this.traceEnabled) {
        this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'running', 'exhausted']);
      }
      return STOP_ITER;
    } catch (e) {
      gen.state = 'exhausted';
      if (this.traceEnabled) {
        this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'running', 'exhausted']);
      }
      throw e;
    }
    void throwExc;
    void yielded;
  }

  _pushFrameTrace(frame, eventType) {
    if (!this.traceEnabled || frame.code.flags.isComp) return;
    this.tracer.pushOp([T_FRAME_PUSH, frame.id, frame.name, frame.parentId, frame.line, frame.isGen]);
    // Record initial locals & cell bindings
    if (!frame.isModule) {
      for (const [k, v] of frame.locals.entries()) {
        if (k === '.0') continue;
        this.tracer.pushOp([T_LOCAL_SET, frame.id, k, false, null, this.tracer.encode(v)]);
      }
      for (const [k, cell] of frame.closureCells.entries()) {
        if (k === '__class__') continue;
        this.tracer.pushOp([T_CELL_BIND, frame.id, k, cell.id]);
        if (cell.value !== UNBOUND && frame.code.cellvars.includes(k)) {
          this.tracer.pushOp([T_LOCAL_SET, frame.id, k, false, null, this.tracer.encode(cell)]);
        }
      }
    }
    this.tracer.commitStep(frame.line, eventType, frame.id);
    this.lastTracedLine = frame.line;
    this.lastTracedFrame = frame.id;
  }

  _popFrameTrace(frame, retVal, eventType = EV_RETURN) {
    if (!this.traceEnabled || frame.code.flags.isComp) return;
    this.tracer.pushOp([T_FRAME_POP, frame.id, this.tracer.encode(retVal)]);
    this.tracer.commitStep(frame.line, eventType, frame.id);
  }

  _maybeStepTrace(frame, line, force = false) {
    if (!this.traceEnabled || frame.code.flags.isComp) return;
    if (!force && line === this.lastTracedLine && frame.id === this.lastTracedFrame) return;
    if (line !== frame.line) {
      this.tracer.pushOp([T_FRAME_LINE, frame.id, frame.line, line]);
      frame.line = line;
    }
    this.tracer.commitStep(line, EV_LINE, frame.id);
    this.lastTracedLine = line;
    this.lastTracedFrame = frame.id;
    this.stepCounter++;
  }

  _runFrame(frame, enterEvent = EV_CALL) {
    const code = frame.code;
    const ops = code.ops;
    const args = code.args;
    const lines = code.lines;
    const consts = code.consts;
    const stack = frame.stack;

    this.callStack.push(frame);
    if (!frame.isModule) {
      this._pushFrameTrace(frame, enterEvent);
    } else if (this.traceEnabled) {
      this.tracer.pushOp([T_FRAME_PUSH, frame.id, '<전역>', 0, frame.line, false]);
      this.lastTracedFrame = frame.id;
      this.lastTracedLine = -1;
    }

    const doUnwind = (unwind) => {
      while (frame.blocks.length > 0) {
        const blk = frame.blocks[frame.blocks.length - 1];
        if (blk.kind === 'loop') {
          if (unwind.kind === 'break') {
            frame.blocks.pop();
            stack.length = blk.isFor ? Math.max(0, blk.stackLen - 1) : blk.stackLen;
            frame.ip = blk.target;
            frame.pendingUnwind = null;
            return true;
          }
          if (unwind.kind === 'continue') {
            stack.length = blk.stackLen;
            frame.ip = unwind.target;
            frame.pendingUnwind = null;
            return true;
          }
          frame.blocks.pop();
          continue;
        }
        if (blk.kind === 'except') {
          frame.blocks.pop();
          if (unwind.kind === 'exception') {
            stack.length = blk.stackLen;
            stack.push(unwind.value);
            this.activeExcStack.push(unwind.value);
            frame.ip = blk.handlerIp;
            frame.pendingUnwind = null;
            if (this.traceEnabled) this.tracer.pushOp([T_EXC_CLEAR]);
            return true;
          }
          continue;
        }
        if (blk.kind === 'finally' || blk.kind === 'with') {
          frame.blocks.pop();
          stack.length = blk.stackLen;
          if (blk.kind === 'with') {
            if (!frame.withStack) frame.withStack = [];
            frame.withStack.push(blk);
          }
          frame.pendingUnwind = unwind;
          frame.ip = blk.handlerIp;
          return true;
        }
      }
      return false;
    };

    try {
      while (frame.ip < ops.length) {
        if (++this.instrCount > this.instrLimit) {
          throw this.mkExc('RuntimeError', '실행 단계 한도를 초과했어요 (무한 루프일 수 있어요)');
        }
        const ip = frame.ip++;
        const op = ops[ip];
        const arg = args[ip];
        const line = lines[ip];

        if (this.traceEnabled && !code.flags.isComp) {
          const prevLine = frame.line;
          if (line !== prevLine) {
            this._maybeStepTrace(frame, line, false);
          } else if (op === OP.FOR_ITER) {
            // Also step on loop iteration even if single-line loop
            if (this.tracer.stepCount < this.maxSteps) {
              this._maybeStepTrace(frame, line, true);
            }
          }
        } else {
          frame.line = line;
        }

        try {
          switch (op) {
            case OP.LOAD_CONST: {
              const c = consts[arg];
              stack.push(c && c.__ellipsis ? ELLIPSIS : c);
              break;
            }
            case OP.POP_TOP: stack.pop(); break;
            case OP.DUP_TOP: stack.push(stack[stack.length - 1]); break;
            case OP.DUP_TOP_TWO: {
              const a = stack[stack.length - 2];
              const b = stack[stack.length - 1];
              stack.push(a, b);
              break;
            }
            case OP.ROT_TWO: {
              const a = stack.pop();
              const b = stack.pop();
              stack.push(a, b);
              break;
            }
            case OP.ROT_THREE: {
              const a = stack.pop();
              const b = stack.pop();
              const c = stack.pop();
              stack.push(a, c, b);
              break;
            }

            case OP.LOAD_FAST: {
              if (!frame.locals.has(arg)) {
                throw this.mkExc('UnboundLocalError', `local variable '${arg}' referenced before assignment`);
              }
              stack.push(frame.locals.get(arg));
              break;
            }
            case OP.STORE_FAST:
              this.setLocal(frame, arg, stack.pop());
              break;
            case OP.DELETE_FAST:
              this.delLocal(frame, arg);
              break;

            case OP.LOAD_DEREF: {
              const cell = frame.closureCells.get(arg);
              if (!cell || cell.value === UNBOUND) {
                throw this.mkExc('UnboundLocalError', `free variable '${arg}' referenced before assignment in enclosing scope`);
              }
              stack.push(cell.value);
              break;
            }
            case OP.STORE_DEREF: {
              let cell = frame.closureCells.get(arg);
              if (!cell) {
                cell = this.mkCell(arg, UNBOUND);
                frame.closureCells.set(arg, cell);
              }
              this.setCell(cell, stack.pop());
              break;
            }
            case OP.DELETE_DEREF: {
              const cell = frame.closureCells.get(arg);
              if (!cell || cell.value === UNBOUND) throw this.mkExc('UnboundLocalError', `free variable '${arg}' referenced before assignment`);
              cell.value = UNBOUND;
              break;
            }
            case OP.LOAD_CLOSURE: {
              let cell = frame.closureCells.get(arg);
              if (!cell) {
                cell = this.mkCell(arg, UNBOUND);
                frame.closureCells.set(arg, cell);
              }
              stack.push(cell);
              break;
            }

            case OP.LOAD_GLOBAL: {
              if (frame.globals.has(arg)) stack.push(frame.globals.get(arg));
              else if (this.builtins.has(arg)) stack.push(this.builtins.get(arg));
              else throw this.mkExc('NameError', `name '${arg}' is not defined`);
              break;
            }
            case OP.STORE_GLOBAL:
              this.setGlobal(arg, stack.pop());
              break;
            case OP.DELETE_GLOBAL:
              if (!frame.globals.has(arg)) throw this.mkExc('NameError', `name '${arg}' is not defined`);
              frame.globals.delete(arg);
              if (this.traceEnabled) this.tracer.pushOp([T_GLOBAL_DEL, arg, null]);
              break;

            case OP.LOAD_NAME: {
              if (frame.classObj && frame.classObj.attrs.has(arg)) stack.push(frame.classObj.attrs.get(arg));
              else if (frame.locals.has(arg)) stack.push(frame.locals.get(arg));
              else if (frame.globals.has(arg)) stack.push(frame.globals.get(arg));
              else if (this.builtins.has(arg)) stack.push(this.builtins.get(arg));
              else throw this.mkExc('NameError', `name '${arg}' is not defined`);
              break;
            }
            case OP.STORE_NAME: {
              const v = stack.pop();
              if (frame.classObj) this.setAttrRaw(frame.classObj, arg, v);
              else this.setLocal(frame, arg, v);
              break;
            }
            case OP.DELETE_NAME: {
              if (frame.classObj) this.delAttrRaw(frame.classObj, arg);
              else this.delLocal(frame, arg);
              break;
            }

            case OP.LOAD_ATTR:
              stack.push(this.getAttr(stack.pop(), arg));
              break;
            case OP.STORE_ATTR: {
              const obj = stack.pop();
              const val = stack.pop();
              this.setAttr(obj, arg, val);
              break;
            }
            case OP.DELETE_ATTR:
              this.delAttrRaw(stack.pop(), arg);
              break;

            case OP.LOAD_SUBSCR: {
              const key = stack.pop();
              const obj = stack.pop();
              stack.push(this.getItem(obj, key));
              break;
            }
            case OP.STORE_SUBSCR: {
              const key = stack.pop();
              const obj = stack.pop();
              const val = stack.pop();
              this.setItem(obj, key, val);
              break;
            }
            case OP.DELETE_SUBSCR: {
              const key = stack.pop();
              const obj = stack.pop();
              this.delItem(obj, key);
              break;
            }
            case OP.BUILD_SLICE: {
              const step = stack.pop();
              const stop = stack.pop();
              const start = stack.pop();
              stack.push(this.mkSlice(start, stop, step));
              break;
            }

            case OP.UNARY_OP:
              stack.push(this.unaryOp(arg, stack.pop()));
              break;
            case OP.BINARY_OP: {
              const b = stack.pop();
              const a = stack.pop();
              stack.push(this.binaryOp(arg, a, b, false));
              break;
            }
            case OP.INPLACE_OP: {
              const b = stack.pop();
              const a = stack.pop();
              stack.push(this.binaryOp(arg, a, b, true));
              break;
            }
            case OP.COMPARE_OP: {
              const b = stack.pop();
              const a = stack.pop();
              stack.push(this.pyCompare(a, b, arg));
              break;
            }

            case OP.BUILD_LIST: {
              const items = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(this.mkList(items));
              break;
            }
            case OP.BUILD_TUPLE: {
              const items = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(this.mkTuple(items));
              break;
            }
            case OP.BUILD_SET: {
              const items = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(this.mkSet(items));
              break;
            }
            case OP.BUILD_MAP: {
              const d = this.mkDict();
              if (arg > 0) {
                const raw = stack.splice(stack.length - arg * 2, arg * 2);
                for (let i = 0; i < raw.length; i += 2) this.dictSet(d, raw[i], raw[i + 1]);
              }
              stack.push(d);
              break;
            }
            case OP.LIST_APPEND: {
              const val = stack.pop();
              const list = stack[stack.length - 1 - arg];
              this.seqSplice(list, list.items.length, 0, [val]);
              break;
            }
            case OP.LIST_EXTEND: {
              const it = stack.pop();
              const list = stack[stack.length - 1 - arg];
              this.seqSplice(list, list.items.length, 0, this.iterToArray(it));
              break;
            }
            case OP.SET_ADD: {
              const val = stack.pop();
              const setObj = stack[stack.length - 1 - arg];
              this.setAdd(setObj, val);
              break;
            }
            case OP.SET_UPDATE: {
              const it = stack.pop();
              const setObj = stack[stack.length - 1 - arg];
              for (const x of this.iterToArray(it)) this.setAdd(setObj, x);
              break;
            }
            case OP.MAP_ADD: {
              const val = stack.pop();
              const key = stack.pop();
              const dict = stack[stack.length - 1 - arg];
              this.dictSet(dict, key, val);
              break;
            }
            case OP.DICT_UPDATE: {
              const other = stack.pop();
              const dict = stack[stack.length - 1 - arg];
              if (other && other.kind === 'dict') {
                for (const e of other.order) this.dictSet(dict, e.key, e.value);
              } else {
                throw this.mkExc('TypeError', `'${pyTypeName(other, this.classes)}' object is not a mapping`);
              }
              break;
            }

            case OP.UNPACK_SEQUENCE: {
              const seq = this.iterToArray(stack.pop());
              if (seq.length !== arg) {
                throw this.mkExc('ValueError', seq.length < arg
                  ? `not enough values to unpack (expected ${arg}, got ${seq.length})`
                  : `too many values to unpack (expected ${arg})`);
              }
              for (let i = seq.length - 1; i >= 0; i--) stack.push(seq[i]);
              break;
            }
            case OP.UNPACK_EX: {
              const [before, after] = arg;
              const seq = this.iterToArray(stack.pop());
              if (seq.length < before + after) {
                throw this.mkExc('ValueError', `not enough values to unpack (expected at least ${before + after}, got ${seq.length})`);
              }
              for (let i = seq.length - 1; i >= seq.length - after; i--) stack.push(seq[i]);
              stack.push(this.mkList(seq.slice(before, seq.length - after)));
              for (let i = before - 1; i >= 0; i--) stack.push(seq[i]);
              break;
            }

            case OP.FORMAT_VALUE: {
              const spec = arg.hasSpec ? String(stack.pop()) : '';
              let val = stack.pop();
              if (arg.conv === 'r') val = this.pyRepr(val);
              else if (arg.conv === 's') val = this.pyStr(val);
              else if (arg.conv === 'a') val = this.pyRepr(val);
              stack.push(pyFormatBasic(val, spec));
              break;
            }
            case OP.BUILD_STRING: {
              const parts = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(parts.join(''));
              break;
            }

            case OP.JUMP: frame.ip = arg; break;
            case OP.POP_JUMP_IF_FALSE:
              if (!this.pyBool(stack.pop())) frame.ip = arg;
              break;
            case OP.POP_JUMP_IF_TRUE:
              if (this.pyBool(stack.pop())) frame.ip = arg;
              break;
            case OP.JUMP_IF_FALSE_OR_POP: {
              const top = stack[stack.length - 1];
              if (!this.pyBool(top)) frame.ip = arg;
              else stack.pop();
              break;
            }
            case OP.JUMP_IF_TRUE_OR_POP: {
              const top = stack[stack.length - 1];
              if (this.pyBool(top)) frame.ip = arg;
              else stack.pop();
              break;
            }

            case OP.GET_ITER:
              stack.push(this.getIter(stack.pop()));
              break;
            case OP.FOR_ITER: {
              const it = stack[stack.length - 1];
              const next = this.iterNext(it);
              if (next === STOP_ITER) {
                stack.pop();
                frame.ip = arg;
              } else {
                stack.push(next);
              }
              break;
            }

            case OP.YIELD_VALUE: {
              const val = stack.pop();
              if (this.traceEnabled && frame.yieldedGen) {
                this.tracer.commitStep(frame.line, EV_YIELD, frame.id);
              }
              this.callStack.pop();
              return { __yielded: true, value: val };
            }
            case OP.YIELD_FROM: {
              const subIt = stack.pop();
              while (true) {
                const next = this.iterNext(subIt);
                if (next === STOP_ITER) break;
                // Re-execute loop after yielding!
                stack.push(subIt);
                frame.ip = ip; // stay on YIELD_FROM? Wait: subIt was popped before, push again
                // Easier: save subIt directly on frame? Even simpler: decrement ip & push subIt!
                // Wait: next time generator resumes, `sendVal` is pushed on top of stack!
                // Pop sendVal at resume by using a tiny helper state:
                frame._yfSub = subIt;
                frame.ip = ip + 1;
                // Swap to YIELD_FROM_CONT logic:
                const saveIp = ip;
                frame.ip = saveIp;
                this.callStack.pop();
                // Wait: push back subIt before returning? We already pushed subIt above.
                // Mark special flag so resume drops sent value before re-entering YIELD_FROM.
                frame._yfResume = true;
                return { __yielded: true, value: next };
              }
              stack.push(null); // yield from expression value
              break;
            }

            case OP.MAKE_FUNCTION: {
              const name = stack.pop();
              const fcode = stack.pop();
              let closureCells = null;
              let kwdefaults = null;
              let defaults = null;
              if (arg & 8) {
                const ct = stack.pop();
                closureCells = new Map();
                for (let i = 0; i < fcode.freevars.length; i++) {
                  closureCells.set(fcode.freevars[i], ct.items[i]);
                }
              }
              if (arg & 2) {
                const kd = stack.pop();
                kwdefaults = new Map();
                for (const e of kd.order) kwdefaults.set(e.key, e.value);
              }
              if (arg & 1) {
                const dt = stack.pop();
                defaults = dt.items.slice();
              }
              stack.push(this.mkFunction(name, fcode, defaults, kwdefaults, closureCells, frame.globals));
              break;
            }
            case OP.CALL_FUNCTION: {
              const total = arg.pos + arg.kw.length;
              const raw = total > 0 ? stack.splice(stack.length - total, total) : [];
              const callee = stack.pop();
              const posArgs = raw.slice(0, arg.pos);
              const kwEntries = [];
              for (let i = 0; i < arg.kw.length; i++) kwEntries.push([arg.kw[i], raw[arg.pos + i]]);
              stack.push(this.callValue(callee, posArgs, kwEntries));
              break;
            }
            case OP.CALL_FUNCTION_EX: {
              const kwDict = stack.pop();
              const posList = stack.pop();
              const callee = stack.pop();
              const kwEntries = kwDict.order.map((e) => [String(e.key), e.value]);
              stack.push(this.callValue(callee, posList.items.slice(), kwEntries));
              break;
            }
            case OP.LOAD_BUILD_CLASS:
              stack.push(this.builtins.get('__build_class__'));
              break;

            case OP.RETURN_VALUE: {
              const retVal = stack.pop();
              if (frame.blocks.some((b) => b.kind === 'finally' || b.kind === 'with')) {
                doUnwind({ kind: 'return', value: retVal });
                break;
              }
              this.callStack.pop();
              if (!frame.isModule) this._popFrameTrace(frame, retVal, EV_RETURN);
              return retVal;
            }

            case OP.SETUP_LOOP:
              frame.blocks.push({ kind: 'loop', target: arg, stackLen: stack.length, isFor: ops[ip + 1] === OP.FOR_ITER });
              break;
            case OP.BREAK_LOOP:
              doUnwind({ kind: 'break', target: arg });
              break;
            case OP.CONTINUE_LOOP:
              doUnwind({ kind: 'continue', target: arg });
              break;

            case OP.SETUP_EXCEPT:
              frame.blocks.push({ kind: 'except', handlerIp: arg, stackLen: stack.length });
              break;
            case OP.SETUP_FINALLY:
              frame.blocks.push({ kind: 'finally', handlerIp: arg, stackLen: stack.length });
              break;
            case OP.SETUP_WITH: {
              const ctx = stack.pop();
              const exitFn = this.getAttr(ctx, '__exit__');
              const enterFn = this.getAttr(ctx, '__enter__');
              const entered = this.callValue(enterFn, [], []);
              frame.blocks.push({ kind: 'with', handlerIp: arg, exitFn, stackLen: stack.length });
              stack.push(entered);
              break;
            }
            case OP.EXIT_WITH: {
              const blk = frame.withStack && frame.withStack.length > 0 ? frame.withStack.pop() : null;
              const u = frame.pendingUnwind;
              if (blk) {
                if (u && u.kind === 'exception') {
                  const suppress = this.pyBool(this.callValue(blk.exitFn, [u.value.cls, u.value, null], []));
                  if (suppress) frame.pendingUnwind = null;
                } else {
                  this.callValue(blk.exitFn, [null, null, null], []);
                }
              }
              break;
            }
            case OP.POP_BLOCK: {
              const b = frame.blocks.pop();
              if (b && b.kind === 'with') {
                if (!frame.withStack) frame.withStack = [];
                frame.withStack.push(b);
              }
              break;
            }
            case OP.BEGIN_FINALLY:
              frame.pendingUnwind = null;
              break;
            case OP.END_FINALLY: {
              const u = frame.pendingUnwind;
              frame.pendingUnwind = null;
              if (u) {
                if (u.kind === 'return') {
                  if (!doUnwind(u)) {
                    this.callStack.pop();
                    if (!frame.isModule) this._popFrameTrace(frame, u.value, EV_RETURN);
                    return u.value;
                  }
                } else if (u.kind === 'exception') {
                  if (!doUnwind(u)) throw new PyExceptionSignal(u.value);
                } else {
                  doUnwind(u);
                }
              }
              break;
            }
            case OP.CHECK_EXC_MATCH: {
              const excTypes = stack.pop();
              const excObj = stack.pop();
              stack.push(isInstance(excObj, excTypes, this.classes));
              break;
            }
            case OP.POP_EXCEPT:
              this.activeExcStack.pop();
              break;
            case OP.RAISE_VARARGS: {
              if (arg === 0) {
                const top = this.activeExcStack[this.activeExcStack.length - 1];
                if (!top) throw this.mkExc('RuntimeError', 'No active exception to reraise');
                throw new PyExceptionSignal(top);
              }
              if (arg === 2) stack.pop(); // ignore cause for simplicity
              const val = stack.pop();
              if (val && val.kind === 'class' && val.mro.includes(this.classes.BaseException)) {
                throw new PyExceptionSignal(this.mkInstance(val, []));
              }
              if (val && val.kind === 'instance' && val.cls.mro.includes(this.classes.BaseException)) {
                throw new PyExceptionSignal(val);
              }
              throw this.mkExc('TypeError', 'exceptions must derive from BaseException');
            }

            case OP.IMPORT_NAME: {
              stack.pop(); // names
              stack.pop(); // level
              const mod = this.modules.get(arg);
              if (!mod) throw this.mkExc('ModuleNotFoundError', `No module named '${arg}'`);
              stack.push(mod);
              break;
            }
            case OP.IMPORT_FROM: {
              const mod = stack[stack.length - 1];
              if (!mod.attrs.has(arg)) throw this.mkExc('ImportError', `cannot import name '${arg}' from '${mod.name}'`);
              stack.push(mod.attrs.get(arg));
              break;
            }
            case OP.IMPORT_STAR: {
              const mod = stack.pop();
              for (const [k, v] of mod.attrs.entries()) {
                if (!k.startsWith('_')) this.setGlobal(k, v);
              }
              break;
            }

            default:
              throw this.mkExc('RuntimeError', `Unknown opcode: ${op}`);
          }

          // Handle YIELD_FROM cleanly without duplicate pop
        } catch (err) {
          const sig = this.toExcSignal(err);
          const excObj = sig.excObj;
          const excName = excObj.cls.name;
          const excMsg = pyStrBasic(excObj);
          this.lastExcLine = frame.line || 1;
          if (this.traceEnabled && !code.flags.isComp) {
            this.tracer.pushOp([T_EXC, excName, excMsg, frame.line, explainPythonError(excName, excMsg, frame.line)]);
            this.tracer.commitStep(frame.line, EV_EXCEPTION, frame.id);
          }
          if (!doUnwind({ kind: 'exception', value: excObj })) {
            this.callStack.pop();
            throw sig;
          }
        }
      }
      this.callStack.pop();
      return null;
    } finally {
      // Wait: callStack is explicitly popped on return/yield/throw paths above.
    }
  }

  run(moduleCode) {
    const moduleFrame = this._createFrame(moduleCode, this.globals, null, null, 0, false);
    try {
      this._runFrame(moduleFrame, EV_CALL);
      if (this.traceEnabled) {
        this.tracer.pushOp([T_EXC_CLEAR]);
        this.tracer.commitStep(moduleFrame.line, EV_FINISH, moduleFrame.id);
      }
      return {
        ok: true,
        stdout: this.stdout,
        error: null,
        trace: this.traceEnabled ? this.tracer.finalize() : null,
      };
    } catch (err) {
      const sig = this.toExcSignal(err);
      const excObj = sig.excObj;
      const pyType = excObj.cls.name;
      const msg = pyStrBasic(excObj);
      const line = this.lastExcLine || moduleFrame.line || 1;
      const hint = explainPythonError(pyType, msg, line);
      if (this.traceEnabled) {
        this.tracer.pushOp([T_EXC, pyType, msg, line, hint]);
        this.tracer.commitStep(line, EV_EXCEPTION, moduleFrame.id);
      }
      return {
        ok: false,
        stdout: this.stdout,
        error: { type: pyType, message: msg, line, hint },
        trace: this.traceEnabled ? this.tracer.finalize() : null,
      };
    }
  }
}

function pyStrip(str, chars, left, right) {
  if (chars === null) {
    if (left && right) return str.trim();
    if (left) return str.trimStart();
    if (right) return str.trimEnd();
    return str;
  }
  const set = new Set(Array.from(chars));
  const cps = Array.from(str);
  let s = 0; let e = cps.length;
  if (left) while (s < e && set.has(cps[s])) s++;
  if (right) while (e > s && set.has(cps[e - 1])) e--;
  return cps.slice(s, e).join('');
}

function normIdx(i, len) {
  if (i < 0) return Math.max(0, len + i);
  return Math.min(len, i);
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}
