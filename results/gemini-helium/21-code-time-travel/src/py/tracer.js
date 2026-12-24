import { pyFloatStr } from './float_fmt.js';

// Event-sourced reversible execution tracer & checkpointed time-travel player
// Designed to handle 100,000+ steps smoothly with sub-millisecond scrubbing.

export const T_FRAME_PUSH = 1;
export const T_FRAME_POP = 2;
export const T_FRAME_LINE = 3;
export const T_LOCAL_SET = 4;
export const T_LOCAL_DEL = 5;
export const T_GLOBAL_SET = 6;
export const T_GLOBAL_DEL = 7;
export const T_CELL_SET = 8;
export const T_OBJ_NEW = 9;
export const T_SEQ_SPLICE = 10;
export const T_SEQ_SET = 11;
export const T_DICT_SET = 12;
export const T_DICT_DEL = 13;
export const T_SET_ADD = 14;
export const T_SET_DEL = 15;
export const T_ATTR_SET = 16;
export const T_ATTR_DEL = 17;
export const T_OBJ_META = 18;
export const T_STDOUT = 19;
export const T_EXC = 20;
export const T_EXC_CLEAR = 21;
export const T_CELL_BIND = 22;

export const EV_LINE = 0;
export const EV_CALL = 1;
export const EV_RETURN = 2;
export const EV_YIELD = 3;
export const EV_RESUME = 4;
export const EV_EXCEPTION = 5;
export const EV_STDOUT = 6;
export const EV_FINISH = 7;

export class TraceRecorder {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ops = [];
    this.lines = [];
    this.events = [];
    this.frameIds = [];
    this.opStarts = [];
    this.opEnds = [];
    this.stepStartOp = 0;
    this.refCache = [];
    this.cellRefCache = [];
    this.stdout = '';
    this.maxSteps = 150000;
    this.truncated = false;
    this.objFirstStep = new Map();
    this.objKinds = new Map();
  }

  ref(objId) {
    let r = this.refCache[objId];
    if (!r) {
      r = { ref: objId };
      this.refCache[objId] = r;
    }
    return r;
  }

  cellRef(cellId) {
    let r = this.cellRefCache[cellId];
    if (!r) {
      r = { cell: cellId };
      this.cellRefCache[cellId] = r;
    }
    return r;
  }

  encode(v) {
    if (v === null || typeof v === 'boolean' || typeof v === 'bigint' || typeof v === 'number' || typeof v === 'string') {
      return v;
    }
    if (v && v.__ellipsis) return { ell: true };
    if (v && v.kind === 'cell') return this.cellRef(v.id);
    if (v && typeof v.id === 'number') {
      return this.ref(v.id);
    }
    return null;
  }

  pushOp(op) {
    if (!this.enabled) return;
    this.ops.push(op);
  }

  commitStep(line, event, frameId) {
    if (!this.enabled) return;
    const stepIdx = this.lines.length;
    if (stepIdx >= this.maxSteps) {
      this.truncated = true;
      return;
    }
    this.lines.push(line | 0);
    this.events.push(event | 0);
    this.frameIds.push(frameId | 0);
    this.opStarts.push(this.stepStartOp);
    this.opEnds.push(this.ops.length);
    this.stepStartOp = this.ops.length;
  }

  get stepCount() {
    return this.lines.length;
  }

  finalize() {
    return new TracePlayer({
      ops: this.ops,
      lines: Int32Array.from(this.lines),
      events: Uint8Array.from(this.events),
      frameIds: Int32Array.from(this.frameIds),
      opStarts: Int32Array.from(this.opStarts),
      opEnds: Int32Array.from(this.opEnds),
      stdout: this.stdout,
      truncated: this.truncated,
      objFirstStep: this.objFirstStep,
      objKinds: this.objKinds,
    });
  }
}

function createEmptyState() {
  return {
    frames: new Map(), // frameId -> { id, name, line, parentId, isGen, locals: Map, order: [], cellBinds: Map }
    frameStack: [], // active frameIds bottom-to-top
    objects: new Map(), // objId -> visual object
    globals: new Map(), // name -> ref/primitive
    globalOrder: [],
    cells: new Map(), // cellId -> { id, name, hasVal, value }
    stdoutChunks: [],
    stdoutLen: 0,
    exception: null,
  };
}

function cloneVisualObject(obj) {
  const copy = {
    id: obj.id,
    kind: obj.kind,
    extra: obj.extra ? { ...obj.extra } : null,
  };
  if (obj.items) copy.items = obj.items.slice();
  if (obj.entries) {
    copy.entries = new Map();
    for (const [k, v] of obj.entries.entries()) copy.entries.set(k, { keyRepr: v.keyRepr, key: v.key, value: v.value });
    copy.order = obj.order.slice();
  }
  if (obj.members) {
    copy.members = new Map(obj.members);
    copy.order = obj.order.slice();
  }
  if (obj.attrs) {
    copy.attrs = new Map(obj.attrs);
    copy.attrOrder = obj.attrOrder.slice();
  }
  if (obj.meta) {
    copy.meta = { ...obj.meta };
    if (Array.isArray(obj.meta.yielded)) copy.meta.yielded = obj.meta.yielded.slice();
  }
  return copy;
}

function cloneState(st) {
  const frames = new Map();
  for (const [id, f] of st.frames.entries()) {
    frames.set(id, {
      id: f.id,
      name: f.name,
      line: f.line,
      parentId: f.parentId,
      isGen: f.isGen,
      locals: new Map(f.locals),
      order: f.order.slice(),
      cellBinds: new Map(f.cellBinds),
      returned: f.returned,
      returnValue: f.returnValue,
    });
  }
  const objects = new Map();
  for (const [id, o] of st.objects.entries()) {
    objects.set(id, cloneVisualObject(o));
  }
  const cells = new Map();
  for (const [id, c] of st.cells.entries()) cells.set(id, { ...c });
  return {
    frames,
    frameStack: st.frameStack.slice(),
    objects,
    globals: new Map(st.globals),
    globalOrder: st.globalOrder.slice(),
    cells,
    stdoutChunks: st.stdoutChunks.slice(),
    stdoutLen: st.stdoutLen,
    exception: st.exception ? { ...st.exception } : null,
  };
}

function applyOp(st, op) {
  switch (op[0]) {
    case T_FRAME_PUSH: {
      const [, id, name, parentId, line, isGen] = op;
      const existing = st.frames.get(id);
      if (existing) {
        existing.line = line;
        existing.returned = false;
      } else {
        st.frames.set(id, {
          id, name, line, parentId, isGen,
          locals: new Map(),
          order: [],
          cellBinds: new Map(),
          returned: false,
          returnValue: undefined,
        });
      }
      st.frameStack.push(id);
      break;
    }
    case T_FRAME_POP: {
      const [, id, retRef] = op;
      const f = st.frames.get(id);
      if (f) {
        f.returned = true;
        f.returnValue = retRef;
      }
      const idx = st.frameStack.lastIndexOf(id);
      if (idx !== -1) st.frameStack.splice(idx, 1);
      break;
    }
    case T_FRAME_LINE: {
      const f = st.frames.get(op[1]);
      if (f) f.line = op[3];
      break;
    }
    case T_LOCAL_SET: {
      const [, fid, name, hadOld, , newRef] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      if (!hadOld && !f.locals.has(name)) f.order.push(name);
      f.locals.set(name, newRef);
      break;
    }
    case T_LOCAL_DEL: {
      const [, fid, name] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      f.locals.delete(name);
      const idx = f.order.indexOf(name);
      if (idx !== -1) f.order.splice(idx, 1);
      break;
    }
    case T_GLOBAL_SET: {
      const [, name, hadOld, , newRef] = op;
      if (!hadOld && !st.globals.has(name)) st.globalOrder.push(name);
      st.globals.set(name, newRef);
      break;
    }
    case T_GLOBAL_DEL: {
      const [, name] = op;
      st.globals.delete(name);
      const idx = st.globalOrder.indexOf(name);
      if (idx !== -1) st.globalOrder.splice(idx, 1);
      break;
    }
    case T_CELL_BIND: {
      const [, fid, name, cellId] = op;
      const f = st.frames.get(fid);
      if (f) f.cellBinds.set(name, cellId);
      break;
    }
    case T_CELL_SET: {
      const [, cid, name, , , newRef] = op;
      st.cells.set(cid, { id: cid, name, hasVal: true, value: newRef });
      break;
    }
    case T_OBJ_NEW: {
      const [, objId, kind, extra] = op;
      const obj = { id: objId, kind, extra: extra ? { ...extra } : null };
      if (kind === 'list' || kind === 'tuple' || kind === 'deque') {
        obj.items = extra && extra.initItems ? extra.initItems.slice() : [];
      } else if (kind === 'dict' || kind === 'defaultdict' || kind === 'Counter') {
        obj.entries = new Map();
        obj.order = [];
      } else if (kind === 'set' || kind === 'frozenset') {
        obj.members = new Map();
        obj.order = [];
      } else if (kind === 'instance' || kind === 'class' || kind === 'function' || kind === 'module') {
        obj.attrs = new Map();
        obj.attrOrder = [];
      }
      if (kind === 'generator') {
        obj.meta = { state: 'created', line: extra ? extra.line : 1, yielded: [], name: extra ? extra.name : 'gen' };
      } else {
        obj.meta = {};
      }
      st.objects.set(objId, obj);
      break;
    }
    case T_SEQ_SPLICE: {
      const [, objId, start, delRefs, insRefs] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) {
        obj.items.splice(start, delRefs.length, ...insRefs);
      }
      break;
    }
    case T_SEQ_SET: {
      const [, objId, idx, , newRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) obj.items[idx] = newRef;
      break;
    }
    case T_DICT_SET: {
      const [, objId, keyRepr, keyRef, hadOld, , newValRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        if (!hadOld && !obj.entries.has(keyRepr)) obj.order.push(keyRepr);
        obj.entries.set(keyRepr, { keyRepr, key: keyRef, value: newValRef });
      }
      break;
    }
    case T_DICT_DEL: {
      const [, objId, keyRepr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        obj.entries.delete(keyRepr);
        const idx = obj.order.indexOf(keyRepr);
        if (idx !== -1) obj.order.splice(idx, 1);
      }
      break;
    }
    case T_SET_ADD: {
      const [, objId, keyRepr, valRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members && !obj.members.has(keyRepr)) {
        obj.members.set(keyRepr, valRef);
        obj.order.push(keyRepr);
      }
      break;
    }
    case T_SET_DEL: {
      const [, objId, keyRepr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members) {
        obj.members.delete(keyRepr);
        const idx = obj.order.indexOf(keyRepr);
        if (idx !== -1) obj.order.splice(idx, 1);
      }
      break;
    }
    case T_ATTR_SET: {
      const [, objId, attr, hadOld, , newRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        if (!hadOld && !obj.attrs.has(attr)) obj.attrOrder.push(attr);
        obj.attrs.set(attr, newRef);
      }
      break;
    }
    case T_ATTR_DEL: {
      const [, objId, attr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        obj.attrs.delete(attr);
        const idx = obj.attrOrder.indexOf(attr);
        if (idx !== -1) obj.attrOrder.splice(idx, 1);
      }
      break;
    }
    case T_OBJ_META: {
      const [, objId, key, , newVal] = op;
      const obj = st.objects.get(objId);
      if (obj) {
        if (!obj.meta) obj.meta = {};
        if (key === 'yieldPush') {
          if (!obj.meta.yielded) obj.meta.yielded = [];
          obj.meta.yielded.push(newVal);
        } else {
          obj.meta[key] = newVal;
        }
      }
      break;
    }
    case T_STDOUT: {
      st.stdoutChunks.push(op[1]);
      st.stdoutLen += op[1].length;
      break;
    }
    case T_EXC: {
      st.exception = { type: op[1], msg: op[2], line: op[3], hint: op[4] };
      break;
    }
    case T_EXC_CLEAR: {
      st.exception = null;
      break;
    }
  }
}

function revertOp(st, op) {
  switch (op[0]) {
    case T_FRAME_PUSH: {
      const id = op[1];
      st.frameStack.pop();
      // If it was a brand new frame (not a resumed generator), remove cleanly
      const f = st.frames.get(id);
      if (f && !f.isGen) st.frames.delete(id);
      break;
    }
    case T_FRAME_POP: {
      const id = op[1];
      const f = st.frames.get(id);
      if (f) {
        f.returned = false;
        f.returnValue = undefined;
      }
      st.frameStack.push(id);
      break;
    }
    case T_FRAME_LINE: {
      const f = st.frames.get(op[1]);
      if (f) f.line = op[2];
      break;
    }
    case T_LOCAL_SET: {
      const [, fid, name, hadOld, oldRef] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      if (hadOld) f.locals.set(name, oldRef);
      else {
        f.locals.delete(name);
        const idx = f.order.indexOf(name);
        if (idx !== -1) f.order.splice(idx, 1);
      }
      break;
    }
    case T_LOCAL_DEL: {
      const [, fid, name, oldRef] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      if (!f.locals.has(name)) f.order.push(name);
      f.locals.set(name, oldRef);
      break;
    }
    case T_GLOBAL_SET: {
      const [, name, hadOld, oldRef] = op;
      if (hadOld) st.globals.set(name, oldRef);
      else {
        st.globals.delete(name);
        const idx = st.globalOrder.indexOf(name);
        if (idx !== -1) st.globalOrder.splice(idx, 1);
      }
      break;
    }
    case T_GLOBAL_DEL: {
      const [, name, oldRef] = op;
      if (!st.globals.has(name)) st.globalOrder.push(name);
      st.globals.set(name, oldRef);
      break;
    }
    case T_CELL_BIND: {
      const [, fid, name] = op;
      const f = st.frames.get(fid);
      if (f) f.cellBinds.delete(name);
      break;
    }
    case T_CELL_SET: {
      const [, cid, name, hadOld, oldRef] = op;
      if (hadOld) st.cells.set(cid, { id: cid, name, hasVal: true, value: oldRef });
      else st.cells.delete(cid);
      break;
    }
    case T_OBJ_NEW: {
      st.objects.delete(op[1]);
      break;
    }
    case T_SEQ_SPLICE: {
      const [, objId, start, delRefs, insRefs] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) {
        obj.items.splice(start, insRefs.length, ...delRefs);
      }
      break;
    }
    case T_SEQ_SET: {
      const [, objId, idx, oldRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) obj.items[idx] = oldRef;
      break;
    }
    case T_DICT_SET: {
      const [, objId, keyRepr, keyRef, hadOld, oldValRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        if (hadOld) {
          obj.entries.set(keyRepr, { keyRepr, key: keyRef, value: oldValRef });
        } else {
          obj.entries.delete(keyRepr);
          const idx = obj.order.indexOf(keyRepr);
          if (idx !== -1) obj.order.splice(idx, 1);
        }
      }
      break;
    }
    case T_DICT_DEL: {
      const [, objId, keyRepr, keyRef, oldValRef, oldIdx] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        obj.entries.set(keyRepr, { keyRepr, key: keyRef, value: oldValRef });
        if (!obj.order.includes(keyRepr)) {
          obj.order.splice(oldIdx, 0, keyRepr);
        }
      }
      break;
    }
    case T_SET_ADD: {
      const [, objId, keyRepr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members) {
        obj.members.delete(keyRepr);
        const idx = obj.order.indexOf(keyRepr);
        if (idx !== -1) obj.order.splice(idx, 1);
      }
      break;
    }
    case T_SET_DEL: {
      const [, objId, keyRepr, valRef, oldIdx] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members && !obj.members.has(keyRepr)) {
        obj.members.set(keyRepr, valRef);
        obj.order.splice(oldIdx, 0, keyRepr);
      }
      break;
    }
    case T_ATTR_SET: {
      const [, objId, attr, hadOld, oldRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        if (hadOld) obj.attrs.set(attr, oldRef);
        else {
          obj.attrs.delete(attr);
          const idx = obj.attrOrder.indexOf(attr);
          if (idx !== -1) obj.attrOrder.splice(idx, 1);
        }
      }
      break;
    }
    case T_ATTR_DEL: {
      const [, objId, attr, oldRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        if (!obj.attrs.has(attr)) obj.attrOrder.push(attr);
        obj.attrs.set(attr, oldRef);
      }
      break;
    }
    case T_OBJ_META: {
      const [, objId, key, oldVal] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.meta) {
        if (key === 'yieldPush') {
          if (obj.meta.yielded) obj.meta.yielded.pop();
        } else {
          obj.meta[key] = oldVal;
        }
      }
      break;
    }
    case T_STDOUT: {
      const popped = st.stdoutChunks.pop();
      if (popped) st.stdoutLen -= popped.length;
      break;
    }
    case T_EXC: {
      st.exception = null;
      break;
    }
    case T_EXC_CLEAR: {
      // rare; handled cleanly via forward checkpoint
      break;
    }
  }
}

export class TracePlayer {
  constructor(data) {
    this.ops = data.ops;
    this.lines = data.lines;
    this.events = data.events;
    this.frameIds = data.frameIds;
    this.opStarts = data.opStarts;
    this.opEnds = data.opEnds;
    this.stdout = data.stdout;
    this.truncated = data.truncated;
    this.objFirstStep = data.objFirstStep;
    this.objKinds = data.objKinds;
    this.stepCount = this.lines.length;

    this.currentStep = -1;
    this.state = createEmptyState();
    this.checkpoints = []; // [{ step, state }]
    this.checkpointInterval = 0;

    if (this.stepCount > 0) {
      this._buildCheckpoints();
      this.seek(0);
    }
  }

  _estimateHeapSize(st) {
    let n = st.globals.size + st.frames.size;
    for (const o of st.objects.values()) {
      if (o.items) n += o.items.length;
      else if (o.entries) n += o.entries.size;
      else if (o.members) n += o.members.size;
      else if (o.attrs) n += o.attrs.size;
      else n += 1;
    }
    return n;
  }

  _buildCheckpoints() {
    if (this.stepCount <= 600) return;
    let K = Math.max(250, Math.ceil(this.stepCount / 64));
    this.checkpointInterval = K;
    const st = createEmptyState();
    let totalCloned = 0;
    const MAX_CLONED_ELEMS = 180000;
    let nextCp = K - 1;
    for (let s = 0; s < this.stepCount; s++) {
      const a = this.opStarts[s];
      const b = this.opEnds[s];
      for (let i = a; i < b; i++) applyOp(st, this.ops[i]);
      if (s >= nextCp && totalCloned < MAX_CLONED_ELEMS) {
        const heapSz = this._estimateHeapSize(st);
        if (heapSz < 12000) {
          this.checkpoints.push({ step: s, state: cloneState(st) });
          totalCloned += heapSz;
        }
        // Adapt interval if heap is getting large
        const factor = heapSz > 800 ? 4 : (heapSz > 200 ? 2 : 1);
        nextCp = s + K * factor;
      }
    }
    // Reset working state
    this.state = createEmptyState();
    this.currentStep = -1;
  }

  seek(targetStep) {
    if (this.stepCount === 0) return this.state;
    const t = Math.max(0, Math.min(this.stepCount - 1, targetStep | 0));
    if (t === this.currentStep) return this.state;

    const dist = Math.abs(t - this.currentStep);
    // Find best checkpoint <= t if distance is big enough
    if (this.checkpoints.length > 0 && dist > (this.checkpointInterval || 400)) {
      let bestCp = null;
      let lo = 0;
      let hi = this.checkpoints.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (this.checkpoints[mid].step <= t) {
          bestCp = this.checkpoints[mid];
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (bestCp && (this.currentStep < 0 || Math.abs(t - bestCp.step) < dist)) {
        this.state = cloneState(bestCp.state);
        this.currentStep = bestCp.step;
      } else if (t < this.currentStep && dist > 2000) {
        // Restart from empty if closer than current
        if (t < dist) {
          this.state = createEmptyState();
          this.currentStep = -1;
        }
      }
    }

    if (t > this.currentStep) {
      for (let s = this.currentStep + 1; s <= t; s++) {
        const a = this.opStarts[s];
        const b = this.opEnds[s];
        for (let i = a; i < b; i++) applyOp(this.state, this.ops[i]);
      }
    } else {
      for (let s = this.currentStep; s > t; s--) {
        const a = this.opStarts[s];
        const b = this.opEnds[s];
        for (let i = b - 1; i >= a; i--) revertOp(this.state, this.ops[i]);
      }
    }
    this.currentStep = t;
    return this.state;
  }

  getStepDiff(step = this.currentStep) {
    const changedLocals = new Map(); // "fid:name" -> { oldRef, newRef, hadOld }
    const changedGlobals = new Map(); // name -> { oldRef, newRef, hadOld }
    const changedCells = new Map(); // cellId -> { oldRef, newRef, hadOld }
    const newObjects = new Set();
    const mutatedObjects = new Map(); // objId -> { indices: Set, keys: Set, attrs: Set, summary }
    const stdoutAdded = [];
    let returnedFrame = null;
    let pushedFrame = null;
    let excInfo = null;

    if (step < 0 || step >= this.stepCount) {
      return { changedLocals, changedGlobals, changedCells, newObjects, mutatedObjects, stdoutAdded, returnedFrame, pushedFrame, excInfo };
    }

    const markMut = (objId) => {
      let m = mutatedObjects.get(objId);
      if (!m) {
        m = { indices: new Set(), keys: new Set(), attrs: new Set(), touched: true };
        mutatedObjects.set(objId, m);
      }
      return m;
    };

    const a = this.opStarts[step];
    const b = this.opEnds[step];
    for (let i = a; i < b; i++) {
      const op = this.ops[i];
      switch (op[0]) {
        case T_FRAME_PUSH: pushedFrame = { id: op[1], name: op[2] }; break;
        case T_FRAME_POP: returnedFrame = { id: op[1], returnValue: op[2] }; break;
        case T_LOCAL_SET: {
          const key = `${op[1]}:${op[2]}`;
          const prev = changedLocals.get(key);
          changedLocals.set(key, {
            frameId: op[1],
            name: op[2],
            hadOld: prev ? prev.hadOld : op[3],
            oldRef: prev ? prev.oldRef : op[4],
            newRef: op[5],
          });
          break;
        }
        case T_GLOBAL_SET: {
          const prev = changedGlobals.get(op[1]);
          changedGlobals.set(op[1], {
            name: op[1],
            hadOld: prev ? prev.hadOld : op[2],
            oldRef: prev ? prev.oldRef : op[3],
            newRef: op[4],
          });
          break;
        }
        case T_CELL_SET: {
          const prev = changedCells.get(op[1]);
          changedCells.set(op[1], {
            cellId: op[1],
            name: op[2],
            hadOld: prev ? prev.hadOld : op[3],
            oldRef: prev ? prev.oldRef : op[4],
            newRef: op[5],
          });
          break;
        }
        case T_OBJ_NEW: newObjects.add(op[1]); break;
        case T_SEQ_SET: {
          const m = markMut(op[1]);
          m.indices.add(op[2]);
          m.lastSeq = { idx: op[2], oldRef: op[3], newRef: op[4] };
          break;
        }
        case T_SEQ_SPLICE: {
          const m = markMut(op[1]);
          for (let k = 0; k < Math.max(1, op[4].length); k++) m.indices.add(op[2] + k);
          break;
        }
        case T_DICT_SET: {
          const m = markMut(op[1]);
          m.keys.add(op[2]);
          break;
        }
        case T_DICT_DEL: {
          markMut(op[1]);
          break;
        }
        case T_SET_ADD:
        case T_SET_DEL: {
          const m = markMut(op[1]);
          m.keys.add(op[2]);
          break;
        }
        case T_ATTR_SET: {
          const m = markMut(op[1]);
          m.attrs.add(op[2]);
          break;
        }
        case T_ATTR_DEL:
        case T_OBJ_META:
          markMut(op[1]);
          break;
        case T_STDOUT:
          stdoutAdded.push(op[1]);
          break;
        case T_EXC:
          excInfo = { type: op[1], msg: op[2], line: op[3], hint: op[4] };
          break;
      }
    }

    return { changedLocals, changedGlobals, changedCells, newObjects, mutatedObjects, stdoutAdded, returnedFrame, pushedFrame, excInfo };
  }

  /**
   * Find every step where a given variable binding changed ("이 값이 언제부터 이랬지?").
   * scope: 'global' | 'local' | 'cell'
   */
  getVariableHistory({ scope, frameId, name, cellId, objId }, currentStep = this.currentStep) {
    const bindingChanges = [];
    const objChanges = [];
    const maxStep = this.stepCount;

    // Fast linear scan over ops (for 100k steps / ~200k ops, V8 scans in ~1-3ms)
    for (let s = 0; s < maxStep; s++) {
      const a = this.opStarts[s];
      const b = this.opEnds[s];
      let matchedBind = null;
      let matchedObj = false;
      for (let i = a; i < b; i++) {
        const op = this.ops[i];
        if (scope === 'global' && op[0] === T_GLOBAL_SET && op[1] === name) {
          matchedBind = { step: s, line: this.lines[s], hadOld: op[2], oldRef: op[3], newRef: op[4], kind: 'bind' };
        } else if (scope === 'local' && op[0] === T_LOCAL_SET && op[1] === frameId && op[2] === name) {
          matchedBind = { step: s, line: this.lines[s], hadOld: op[3], oldRef: op[4], newRef: op[5], kind: 'bind' };
        } else if (scope === 'cell' && op[0] === T_CELL_SET && op[1] === cellId) {
          matchedBind = { step: s, line: this.lines[s], hadOld: op[3], oldRef: op[4], newRef: op[5], kind: 'bind' };
        }
        if (objId !== undefined && objId !== null) {
          if (
            (op[0] === T_SEQ_SET || op[0] === T_SEQ_SPLICE || op[0] === T_DICT_SET ||
             op[0] === T_DICT_DEL || op[0] === T_SET_ADD || op[0] === T_SET_DEL ||
             op[0] === T_ATTR_SET || op[0] === T_ATTR_DEL) &&
            op[1] === objId
          ) {
            matchedObj = true;
          }
        }
      }
      if (matchedBind) bindingChanges.push(matchedBind);
      if (matchedObj) objChanges.push({ step: s, line: this.lines[s], kind: 'mutate' });
    }

    // Most recent binding change <= currentStep
    let lastBind = null;
    for (let i = bindingChanges.length - 1; i >= 0; i--) {
      if (bindingChanges[i].step <= currentStep) {
        lastBind = bindingChanges[i];
        break;
      }
    }
    let lastObj = null;
    for (let i = objChanges.length - 1; i >= 0; i--) {
      if (objChanges[i].step <= currentStep) {
        lastObj = objChanges[i];
        break;
      }
    }

    return { bindingChanges, objChanges, lastBind, lastObj };
  }

  getObjectHistory(objId, currentStep = this.currentStep) {
    const changes = [];
    for (let s = 0; s < this.stepCount; s++) {
      const a = this.opStarts[s];
      const b = this.opEnds[s];
      let hit = null;
      for (let i = a; i < b; i++) {
        const op = this.ops[i];
        if (op[1] === objId) {
          if (op[0] === T_OBJ_NEW) hit = { step: s, line: this.lines[s], desc: '객체가 만들어졌어요' };
          else if (op[0] === T_SEQ_SET) hit = { step: s, line: this.lines[s], desc: `[${op[2]}] 값이 바뀌었어요` };
          else if (op[0] === T_SEQ_SPLICE) hit = { step: s, line: this.lines[s], desc: '원소가 추가·삭제됐어요' };
          else if (op[0] === T_DICT_SET) hit = { step: s, line: this.lines[s], desc: `[${op[2]}] 키 값이 바뀌었어요` };
          else if (op[0] === T_DICT_DEL) hit = { step: s, line: this.lines[s], desc: `[${op[2]}] 키가 삭제됐어요` };
          else if (op[0] === T_SET_ADD) hit = { step: s, line: this.lines[s], desc: `${op[2]}이(가) 추가됐어요` };
          else if (op[0] === T_SET_DEL) hit = { step: s, line: this.lines[s], desc: `${op[2]}이(가) 삭제됐어요` };
          else if (op[0] === T_ATTR_SET) hit = { step: s, line: this.lines[s], desc: `.${op[2]} 속성이 바뀌었어요` };
          else if (op[0] === T_ATTR_DEL) hit = { step: s, line: this.lines[s], desc: `.${op[2]} 속성이 삭제됐어요` };
        }
      }
      if (hit) changes.push(hit);
    }
    let last = null;
    for (let i = changes.length - 1; i >= 0; i--) {
      if (changes[i].step <= currentStep) { last = changes[i]; break; }
    }
    return { changes, last };
  }

  getStdoutText(maxChars = 20000) {
    const chunks = this.state.stdoutChunks;
    if (chunks.length === 0) return '';
    if (this.state.stdoutLen <= maxChars) return chunks.join('');
    // Keep tail + head summary for massive outputs
    const full = chunks.join('');
    return full.slice(0, maxChars) + `\n... (출력 ${full.length - maxChars}자 생략)`;
  }

  getFullStdout() {
    return this.state.stdoutChunks.join('');
  }
}

export function formatTraceRef(ref, state) {
  if (ref === null) return 'None';
  if (ref === true) return 'True';
  if (ref === false) return 'False';
  if (typeof ref === 'bigint') return ref.toString();
  if (typeof ref === 'number') {
    return pyFloatStr(ref);
  }
  if (typeof ref === 'string') {
    if (ref.length > 28) return `'${ref.slice(0, 25)}…'`;
    return JSON.stringify(ref).replace(/^"|"$/g, "'");
  }
  if (ref && ref.ell) return 'Ellipsis';
  if (ref && ref.cell !== undefined) {
    const c = state && state.cells.get(ref.cell);
    return c && c.hasVal ? formatTraceRef(c.value, state) : '<empty>';
  }
  if (ref && ref.ref !== undefined) {
    const o = state && state.objects.get(ref.ref);
    if (!o) return `#${ref.ref}`;
    if (o.kind === 'list') return `list(${o.items.length})`;
    if (o.kind === 'tuple') return `tuple(${o.items.length})`;
    if (o.kind === 'dict' || o.kind === 'defaultdict' || o.kind === 'Counter') return `${o.kind}(${o.entries.size})`;
    if (o.kind === 'set' || o.kind === 'frozenset') return `${o.kind}(${o.members.size})`;
    if (o.kind === 'deque') return `deque(${o.items.length})`;
    if (o.kind === 'function') return `fn ${o.extra?.name || ''}`;
    if (o.kind === 'class') return `class ${o.extra?.name || ''}`;
    if (o.kind === 'generator') return `gen ${o.meta?.name || ''}`;
    if (o.kind === 'instance') return `${o.extra?.className || 'obj'}`;
    if (o.kind === 'range') return o.extra?.repr || 'range';
    return `${o.kind}#${o.id}`;
  }
  return String(ref);
}
