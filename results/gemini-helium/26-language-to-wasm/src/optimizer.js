'use strict';

const { wasmTypeOf, isRefType } = require('./types');

// Four independently toggleable optimization passes over structured IR:
// 1. constFold: constant folding + safe local copy/constant propagation + branch folding
// 2. inline:    small non-recursive direct-call inlining
// 3. dce:       unreachable code elimination + dead pure def elimination + unused function pruning
// 4. licm:      loop-invariant code motion (hoisting pure invariants into loop pre-header)

function cloneVal(v) {
  return v ? { ...v } : v;
}

function cloneInstr(ins, renameLocal, renameLabel) {
  const out = { ...ins };
  if (out.dst) out.dst = renameLocal(out.dst);
  if (out.src) out.src = mapVal(out.src, renameLocal);
  if (out.left) out.left = mapVal(out.left, renameLocal);
  if (out.right) out.right = mapVal(out.right, renameLocal);
  if (out.cond) out.cond = mapVal(out.cond, renameLocal);
  if (out.val) out.val = mapVal(out.val, renameLocal);
  if (out.obj) out.obj = mapVal(out.obj, renameLocal);
  if (out.cell) out.cell = mapVal(out.cell, renameLocal);
  if (out.arr) out.arr = mapVal(out.arr, renameLocal);
  if (out.idx) out.idx = mapVal(out.idx, renameLocal);
  if (out.cap) out.cap = mapVal(out.cap, renameLocal);
  if (out.env) out.env = mapVal(out.env, renameLocal);
  if (out.callee && typeof out.callee === 'object') out.callee = mapVal(out.callee, renameLocal);
  if (out.args) out.args = out.args.map((a) => mapVal(a, renameLocal));
  if (out.label) out.label = renameLabel(out.label);
  if (out.thenBody) out.thenBody = out.thenBody.map((s) => cloneInstr(s, renameLocal, renameLabel));
  if (out.elseBody) out.elseBody = out.elseBody.map((s) => cloneInstr(s, renameLocal, renameLabel));
  if (out.body) out.body = out.body.map((s) => cloneInstr(s, renameLocal, renameLabel));
  return out;
}

function mapVal(v, fn) {
  if (v && v.kind === 'var') return { kind: 'var', name: fn(v.name) };
  return cloneVal(v);
}

function collectUsedVars(val, set) {
  if (val && val.kind === 'var') set.add(val.name);
}

function collectReadVarsInInstr(ins, set) {
  collectUsedVars(ins.src, set);
  collectUsedVars(ins.left, set);
  collectUsedVars(ins.right, set);
  collectUsedVars(ins.cond, set);
  collectUsedVars(ins.val, set);
  collectUsedVars(ins.obj, set);
  collectUsedVars(ins.cell, set);
  collectUsedVars(ins.arr, set);
  collectUsedVars(ins.idx, set);
  collectUsedVars(ins.cap, set);
  collectUsedVars(ins.env, set);
  if (ins.callee && typeof ins.callee === 'object') collectUsedVars(ins.callee, set);
  if (ins.args) ins.args.forEach((a) => collectUsedVars(a, set));
}

function collectAllReadVars(list, set = new Set()) {
  for (const ins of list) {
    if (!ins || ins.op === 'nop') continue;
    collectReadVarsInInstr(ins, set);
    if (ins.op === 'if') {
      collectAllReadVars(ins.thenBody, set);
      if (ins.elseBody) collectAllReadVars(ins.elseBody, set);
    } else if (ins.op === 'loop' || ins.op === 'block') {
      collectAllReadVars(ins.body, set);
    }
  }
  return set;
}

function collectAssignedVars(list, set = new Set()) {
  for (const ins of list) {
    if (!ins || ins.op === 'nop') continue;
    if (ins.dst) set.add(ins.dst);
    if (ins.op === 'if') {
      collectAssignedVars(ins.thenBody, set);
      if (ins.elseBody) collectAssignedVars(ins.elseBody, set);
    } else if (ins.op === 'loop' || ins.op === 'block') {
      collectAssignedVars(ins.body, set);
    }
  }
  return set;
}

function hasHeapWriteOrCall(list) {
  for (const ins of list) {
    if (!ins || ins.op === 'nop') continue;
    if (
      ins.op === 'call' || ins.op === 'call_indirect' || ins.op === 'call_import' ||
      ins.op === 'field_set' || ins.op === 'enum_field_set' || ins.op === 'cell_set' ||
      ins.op === 'arr_set' || ins.op === 'arr_push' || ins.op === 'arr_pop' ||
      ins.op === 'arr_swap_remove' || ins.op === 'arr_clear' || ins.op === 'arr_reserve' ||
      ins.op === 'global_set' || ins.op === 'builtin'
    ) {
      return true;
    }
    if (ins.op === 'if') {
      if (hasHeapWriteOrCall(ins.thenBody) || (ins.elseBody && hasHeapWriteOrCall(ins.elseBody))) return true;
    } else if (ins.op === 'loop' || ins.op === 'block') {
      if (hasHeapWriteOrCall(ins.body)) return true;
    }
  }
  return false;
}

function isPureInstr(ins) {
  if (!ins) return false;
  switch (ins.op) {
    case 'assign':
    case 'unop':
    case 'cast':
    case 'enum_tag':
      return true;
    case 'binop':
      // int_div and int_rem can trap on 0 or INT_MIN / -1
      if (ins.binop === 'int_div' || ins.binop === 'int_rem') {
        return ins.right && ins.right.kind === 'int' && ins.right.val !== 0 && ins.right.val !== -1;
      }
      return true;
    case 'builtin':
      return (
        ins.name === 'sqrt' || ins.name === 'abs_f' || ins.name === 'abs' ||
        ins.name === 'floor' || ins.name === 'ceil' || ins.name === 'trunc' ||
        ins.name === 'min_f' || ins.name === 'max_f' || ins.name === 'min' || ins.name === 'max' ||
        ins.name === 'to_float' || ins.name === 'to_int'
      );
    default:
      return false;
  }
}

function isHoistableOp(ins) {
  if (!ins || !ins.dst) return false;
  if (ins.op === 'assign' || ins.op === 'enum_tag') return false;
  return isPureInstr(ins);
}

function isConst(v) {
  return v && (v.kind === 'int' || v.kind === 'float' || v.kind === 'bool' || v.kind === 'str');
}

function evalBinop(op, l, r) {
  if (l.kind === 'int' && r.kind === 'int') {
    const a = l.val | 0;
    const b = r.val | 0;
    switch (op) {
      case 'int_add': return { kind: 'int', val: (a + b) | 0 };
      case 'int_sub': return { kind: 'int', val: (a - b) | 0 };
      case 'int_mul': return { kind: 'int', val: Math.imul(a, b) };
      case 'int_div':
        if (b === 0 || (a === -2147483648 && b === -1)) return null; // preserve WASM trap
        return { kind: 'int', val: (a / b) | 0 };
      case 'int_rem':
        if (b === 0) return null;
        if (a === -2147483648 && b === -1) return { kind: 'int', val: 0 };
        return { kind: 'int', val: (a % b) | 0 };
      case 'int_and': return { kind: 'int', val: a & b };
      case 'int_or': return { kind: 'int', val: a | b };
      case 'int_xor': return { kind: 'int', val: a ^ b };
      case 'int_shl': return { kind: 'int', val: a << (b & 31) };
      case 'int_shr': return { kind: 'int', val: a >> (b & 31) };
      case 'int_eq': return { kind: 'bool', val: a === b };
      case 'int_ne': return { kind: 'bool', val: a !== b };
      case 'int_lt': return { kind: 'bool', val: a < b };
      case 'int_le': return { kind: 'bool', val: a <= b };
      case 'int_gt': return { kind: 'bool', val: a > b };
      case 'int_ge': return { kind: 'bool', val: a >= b };
    }
  }
  if (l.kind === 'bool' && r.kind === 'bool') {
    if (op === 'int_eq') return { kind: 'bool', val: l.val === r.val };
    if (op === 'int_ne') return { kind: 'bool', val: l.val !== r.val };
  }
  if (l.kind === 'float' && r.kind === 'float') {
    const a = l.val;
    const b = r.val;
    switch (op) {
      case 'float_add': return { kind: 'float', val: a + b };
      case 'float_sub': return { kind: 'float', val: a - b };
      case 'float_mul': return { kind: 'float', val: a * b };
      case 'float_div': return { kind: 'float', val: a / b };
      case 'float_eq': return { kind: 'bool', val: a === b };
      case 'float_ne': return { kind: 'bool', val: a !== b };
      case 'float_lt': return { kind: 'bool', val: a < b };
      case 'float_le': return { kind: 'bool', val: a <= b };
      case 'float_gt': return { kind: 'bool', val: a > b };
      case 'float_ge': return { kind: 'bool', val: a >= b };
    }
  }
  return null;
}

function evalUnop(op, s) {
  if (op === '!' && s.kind === 'bool') return { kind: 'bool', val: !s.val };
  if (op === 'float_neg' && s.kind === 'float') return { kind: 'float', val: -s.val };
  return null;
}

function evalCast(from, to, s) {
  if (from === 'int' && to === 'float' && s.kind === 'int') return { kind: 'float', val: s.val };
  if (from === 'float' && to === 'int' && s.kind === 'float') {
    if (Number.isNaN(s.val)) return { kind: 'int', val: 0 };
    if (s.val >= 2147483647) return { kind: 'int', val: 2147483647 };
    if (s.val <= -2147483648) return { kind: 'int', val: -2147483648 };
    return { kind: 'int', val: Math.trunc(s.val) | 0 };
  }
  return null;
}

function evalPureBuiltin(name, args) {
  if (name === 'str_concat' && args.length === 2 && args[0].kind === 'str' && args[1].kind === 'str') {
    return { kind: 'str', val: args[0].val + args[1].val };
  }
  if (name === 'str_len' && args.length === 1 && args[0].kind === 'str') {
    // UTF-8 byte length
    const s = args[0].val;
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { n += 4; i++; }
      else n += 3;
    }
    return { kind: 'int', val: n };
  }
  if (name === 'abs' && args.length === 1 && args[0].kind === 'int') {
    const a = args[0].val | 0;
    return { kind: 'int', val: a < 0 ? (-a) | 0 : a };
  }
  if (name === 'abs_f' && args.length === 1 && args[0].kind === 'float') {
    return { kind: 'float', val: Math.abs(args[0].val) };
  }
  if (name === 'min' && args.length === 2 && args[0].kind === 'int' && args[1].kind === 'int') {
    return { kind: 'int', val: args[0].val < args[1].val ? args[0].val : args[1].val };
  }
  if (name === 'max' && args.length === 2 && args[0].kind === 'int' && args[1].kind === 'int') {
    return { kind: 'int', val: args[0].val > args[1].val ? args[0].val : args[1].val };
  }
  if (name === 'sqrt' && args.length === 1 && args[0].kind === 'float' && args[0].val >= 0) {
    return { kind: 'float', val: Math.sqrt(args[0].val) };
  }
  if (name === 'floor' && args.length === 1 && args[0].kind === 'float') {
    return { kind: 'float', val: Math.floor(args[0].val) };
  }
  if (name === 'ceil' && args.length === 1 && args[0].kind === 'float') {
    return { kind: 'float', val: Math.ceil(args[0].val) };
  }
  return null;
}

// ---------- Pass 1: Constant Folding + Safe Local Constant/Copy Propagation ----------
function passConstFold(ir, stats) {
  let changed = false;

  function propagate(list, env) {
    const out = [];
    const sub = (v) => {
      if (v && v.kind === 'var' && env.has(v.name)) {
        const mapped = env.get(v.name);
        if (isConst(mapped) || mapped.kind === 'var') {
          changed = true;
          return cloneVal(mapped);
        }
      }
      return v;
    };

    const kill = (varName) => {
      if (!varName) return;
      env.delete(varName);
      for (const [k, mv] of env) {
        if (mv.kind === 'var' && mv.name === varName) env.delete(k);
      }
    };

    for (const raw of list) {
      if (!raw || raw.op === 'nop') continue;
      const ins = { ...raw };

      if (ins.op === 'if') {
        ins.cond = sub(ins.cond);
        if (ins.cond.kind === 'bool') {
          changed = true;
          stats.constFold++;
          const branch = ins.cond.val ? ins.thenBody : (ins.elseBody || []);
          const res = propagate(branch, env);
          out.push(...res);
          continue;
        }
        const thenEnv = new Map(env);
        const elseEnv = new Map(env);
        ins.thenBody = propagate(ins.thenBody, thenEnv);
        ins.elseBody = propagate(ins.elseBody || [], elseEnv);
        // Kill anything modified inside either branch
        const assigned = collectAssignedVars(ins.thenBody);
        collectAssignedVars(ins.elseBody, assigned);
        for (const v of assigned) kill(v);
        out.push(ins);
        continue;
      }

      if (ins.op === 'loop' || ins.op === 'block') {
        const assigned = collectAssignedVars(ins.body);
        if (ins.op === 'loop') {
          for (const v of assigned) kill(v);
          const loopEnv = new Map(env);
          ins.body = propagate(ins.body, loopEnv);
          for (const v of assigned) kill(v);
        } else {
          // For block, only propagate inside if no internal br_block jumps from unknown point —
          // conservative copy env works cleanly as long as we kill modified vars afterwards.
          const blkEnv = new Map(env);
          ins.body = propagate(ins.body, blkEnv);
          for (const v of assigned) kill(v);
        }
        out.push(ins);
        continue;
      }

      if (ins.src) ins.src = sub(ins.src);
      if (ins.left) ins.left = sub(ins.left);
      if (ins.right) ins.right = sub(ins.right);
      if (ins.val) ins.val = sub(ins.val);
      if (ins.obj) ins.obj = sub(ins.obj);
      if (ins.cell) ins.cell = sub(ins.cell);
      if (ins.arr) ins.arr = sub(ins.arr);
      if (ins.idx) ins.idx = sub(ins.idx);
      if (ins.cap) ins.cap = sub(ins.cap);
      if (ins.env) ins.env = sub(ins.env);
      if (ins.callee && typeof ins.callee === 'object') ins.callee = sub(ins.callee);
      if (ins.args) ins.args = ins.args.map(sub);

      if (ins.op === 'assign') {
        kill(ins.dst);
        if (ins.src.kind === 'var' && ins.src.name === ins.dst) {
          changed = true;
          stats.constFold++;
          continue;
        }
        if (isConst(ins.src) || ins.src.kind === 'var') {
          env.set(ins.dst, cloneVal(ins.src));
        }
        out.push(ins);
        continue;
      }

      if (ins.op === 'binop') {
        kill(ins.dst);
        const folded = isConst(ins.left) && isConst(ins.right) ? evalBinop(ins.binop, ins.left, ins.right) : null;
        if (folded) {
          changed = true;
          stats.constFold++;
          if (folded.kind === 'str') ir.stringLiterals.push(folded.val);
          env.set(ins.dst, folded);
          out.push({ op: 'assign', dst: ins.dst, src: folded, line: ins.line });
          continue;
        }
        // Safe exact algebraic identities (integers only — floats have NaN / -0 subtleties!)
        const l = ins.left;
        const r = ins.right;
        if (ins.binop === 'int_add' && r.kind === 'int' && r.val === 0) {
          changed = true; stats.constFold++;
          env.set(ins.dst, l);
          out.push({ op: 'assign', dst: ins.dst, src: l, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_add' && l.kind === 'int' && l.val === 0) {
          changed = true; stats.constFold++;
          env.set(ins.dst, r);
          out.push({ op: 'assign', dst: ins.dst, src: r, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_sub' && r.kind === 'int' && r.val === 0) {
          changed = true; stats.constFold++;
          env.set(ins.dst, l);
          out.push({ op: 'assign', dst: ins.dst, src: l, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_mul' && r.kind === 'int' && r.val === 1) {
          changed = true; stats.constFold++;
          env.set(ins.dst, l);
          out.push({ op: 'assign', dst: ins.dst, src: l, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_mul' && l.kind === 'int' && l.val === 1) {
          changed = true; stats.constFold++;
          env.set(ins.dst, r);
          out.push({ op: 'assign', dst: ins.dst, src: r, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_mul' && ((r.kind === 'int' && r.val === 0) || (l.kind === 'int' && l.val === 0))) {
          changed = true; stats.constFold++;
          const z = { kind: 'int', val: 0 };
          env.set(ins.dst, z);
          out.push({ op: 'assign', dst: ins.dst, src: z, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_div' && r.kind === 'int' && r.val === 1) {
          changed = true; stats.constFold++;
          env.set(ins.dst, l);
          out.push({ op: 'assign', dst: ins.dst, src: l, line: ins.line });
          continue;
        }
        if ((ins.binop === 'int_or' || ins.binop === 'int_xor') && r.kind === 'int' && r.val === 0) {
          changed = true; stats.constFold++;
          env.set(ins.dst, l);
          out.push({ op: 'assign', dst: ins.dst, src: l, line: ins.line });
          continue;
        }
        if (ins.binop === 'int_and' && r.kind === 'int' && r.val === 0) {
          changed = true; stats.constFold++;
          const z = { kind: 'int', val: 0 };
          env.set(ins.dst, z);
          out.push({ op: 'assign', dst: ins.dst, src: z, line: ins.line });
          continue;
        }
        out.push(ins);
        continue;
      }

      if (ins.op === 'unop') {
        kill(ins.dst);
        const folded = isConst(ins.src) ? evalUnop(ins.unop, ins.src) : null;
        if (folded) {
          changed = true; stats.constFold++;
          env.set(ins.dst, folded);
          out.push({ op: 'assign', dst: ins.dst, src: folded, line: ins.line });
          continue;
        }
        out.push(ins);
        continue;
      }

      if (ins.op === 'cast') {
        kill(ins.dst);
        const folded = isConst(ins.src) ? evalCast(ins.from, ins.to, ins.src) : null;
        if (folded) {
          changed = true; stats.constFold++;
          env.set(ins.dst, folded);
          out.push({ op: 'assign', dst: ins.dst, src: folded, line: ins.line });
          continue;
        }
        out.push(ins);
        continue;
      }

      if (ins.op === 'builtin') {
        kill(ins.dst);
        const folded = ins.args.every(isConst) ? evalPureBuiltin(ins.name, ins.args) : null;
        if (folded && ins.dst) {
          changed = true; stats.constFold++;
          if (folded.kind === 'str') {
            if (!ir.stringLiterals.includes(folded.val)) ir.stringLiterals.push(folded.val);
          }
          env.set(ins.dst, folded);
          out.push({ op: 'assign', dst: ins.dst, src: folded, line: ins.line });
          continue;
        }
        out.push(ins);
        continue;
      }

      if (ins.dst) kill(ins.dst);
      out.push(ins);
    }
    return out;
  }

  for (const fn of ir.funcs) {
    fn.body = propagate(fn.body, new Map());
  }
  ir.initFn.body = propagate(ir.initFn.body, new Map());
  return changed;
}

// ---------- Pass 2: Function Inlining ----------
function passInline(ir, stats) {
  let changed = false;
  const MAX_INLINE_SIZE = 42;
  const MAX_CALLS_INLINED_PER_FN = 12;
  let inlineSeq = 1;

  const fnMap = new Map();
  for (const fn of ir.funcs) fnMap.set(fn.name, fn);

  function countSize(list) {
    let n = 0;
    for (const ins of list) {
      if (!ins || ins.op === 'nop') continue;
      n++;
      if (ins.op === 'if') n += countSize(ins.thenBody) + countSize(ins.elseBody || []);
      else if (ins.op === 'loop' || ins.op === 'block') n += countSize(ins.body);
    }
    return n;
  }

  function isSelfRecursive(fn) {
    let rec = false;
    function walk(list) {
      for (const ins of list) {
        if (ins.op === 'call' && ins.callee === fn.name) rec = true;
        if (ins.op === 'if') { walk(ins.thenBody); walk(ins.elseBody || []); }
        else if (ins.op === 'loop' || ins.op === 'block') walk(ins.body);
      }
    }
    walk(fn.body);
    return rec;
  }

  const canInline = new Set();
  for (const fn of ir.funcs) {
    if (fn.isClosure || fn.isTrampoline) continue;
    if (fn.exported && fn.name === 'main') continue;
    if (countSize(fn.body) <= MAX_INLINE_SIZE && !isSelfRecursive(fn)) {
      canInline.add(fn.name);
    }
  }

  function inlineInList(caller, list, budget) {
    const out = [];
    for (const ins of list) {
      if (!ins || ins.op === 'nop') continue;
      if (ins.op === 'if') {
        out.push({
          ...ins,
          thenBody: inlineInList(caller, ins.thenBody, budget),
          elseBody: inlineInList(caller, ins.elseBody || [], budget),
        });
        continue;
      }
      if (ins.op === 'loop' || ins.op === 'block') {
        out.push({ ...ins, body: inlineInList(caller, ins.body, budget) });
        continue;
      }
      if (
        ins.op === 'call' &&
        budget.left > 0 &&
        ins.callee !== caller.name &&
        canInline.has(ins.callee)
      ) {
        const callee = fnMap.get(ins.callee);
        if (callee) {
          budget.left--;
          changed = true;
          stats.inlined++;
          const tag = `$inl${inlineSeq++}_`;
          const exitLabel = `inl_exit_${inlineSeq}`;
          const localRename = new Map();

          const renameLocal = (name) => {
            if (!localRename.has(name)) {
              const fresh = `${tag}${name.replace(/^\$/, '')}`;
              localRename.set(name, fresh);
              const srcLoc = callee.localMap.get(name);
              if (srcLoc) {
                const entry = {
                  name: fresh,
                  type: srcLoc.type,
                  isRef: srcLoc.isRef,
                  wasmType: srcLoc.wasmType,
                  isParam: false,
                };
                caller.locals.push(entry);
                caller.localMap.set(fresh, entry);
              }
            }
            return localRename.get(name);
          };
          const renameLabel = (lbl) => `${lbl}_i${inlineSeq}`;

          // Track all ref locals copied from callee (params + locals) so we clear them on exit
          // and prevent false GC retention of the last inlined call's objects in the caller frame!
          const inlinedRefLocals = [];
          const blkBody = [];
          for (let i = 0; i < callee.params.length; i++) {
            const p = callee.params[i];
            const pFresh = renameLocal(p.name);
            blkBody.push({ op: 'assign', dst: pFresh, src: cloneVal(ins.args[i]), line: ins.line });
            const srcLoc = callee.localMap.get(p.name);
            if (srcLoc && srcLoc.isRef) inlinedRefLocals.push(pFresh);
          }

          // Re-initialize non-param ref locals in callee body to avoid stale values across loop iterations
          for (const loc of callee.locals) {
            if (loc.isParam) continue;
            const fresh = renameLocal(loc.name);
            if (loc.isRef) {
              blkBody.push({ op: 'assign', dst: fresh, src: { kind: 'int', val: 0 }, line: ins.line });
              inlinedRefLocals.push(fresh);
            }
          }

          function rewriteReturns(stmts) {
            const res = [];
            for (const s of stmts) {
              if (s.op === 'return') {
                if (ins.dst && s.val) {
                  res.push({ op: 'assign', dst: ins.dst, src: mapVal(s.val, renameLocal), line: s.line });
                }
                res.push({ op: 'br_block', label: exitLabel, line: s.line });
              } else if (s.op === 'if') {
                res.push({
                  ...s,
                  cond: mapVal(s.cond, renameLocal),
                  thenBody: rewriteReturns(s.thenBody),
                  elseBody: rewriteReturns(s.elseBody || []),
                });
              } else if (s.op === 'loop' || s.op === 'block') {
                res.push({
                  ...s,
                  label: s.label ? renameLabel(s.label) : s.label,
                  body: rewriteReturns(s.body),
                });
              } else {
                res.push(cloneInstr(s, renameLocal, renameLabel));
              }
            }
            return res;
          }

          blkBody.push(...rewriteReturns(callee.body));
          out.push({ op: 'block', label: exitLabel, body: blkBody, line: ins.line });
          for (const refLoc of inlinedRefLocals) {
            out.push({ op: 'assign', dst: refLoc, src: { kind: 'int', val: 0 }, line: ins.line });
          }
          continue;
        }
      }
      out.push(ins);
    }
    return out;
  }

  for (const fn of ir.funcs) {
    if (fn.isTrampoline) continue;
    fn.body = inlineInList(fn, fn.body, { left: MAX_CALLS_INLINED_PER_FN });
  }
  return changed;
}

// ---------- Pass 3: Dead Code Elimination ----------
function passDce(ir, stats) {
  let changed = false;

  function hasBrTo(list, target) {
    for (const ins of list) {
      if (!ins) continue;
      if (ins.op === 'br_block' && ins.label === target) return true;
      if (ins.op === 'if') {
        if (hasBrTo(ins.thenBody, target) || hasBrTo(ins.elseBody || [], target)) return true;
      } else if (ins.op === 'loop' || ins.op === 'block') {
        if (hasBrTo(ins.body, target)) return true;
      }
    }
    return false;
  }

  // 3a: Eliminate unreachable code after return / br_block inside every block,
  // strip redundant trailing br_block to the immediately enclosing block, and unwrap unused blocks.
  function stripUnreachable(list) {
    const out = [];
    for (const ins of list) {
      if (!ins || ins.op === 'nop') continue;
      if (ins.op === 'if') {
        ins.thenBody = stripUnreachable(ins.thenBody);
        ins.elseBody = stripUnreachable(ins.elseBody || []);
        // Remove empty `if` if condition is pure (actually `cond` is a val, always pure!)
        if (ins.thenBody.length === 0 && ins.elseBody.length === 0) {
          changed = true;
          stats.dce++;
          continue;
        }
        out.push(ins);
      } else if (ins.op === 'loop' || ins.op === 'block') {
        ins.body = stripUnreachable(ins.body);
        if (ins.op === 'block') {
          while (ins.body.length > 0 && ins.body[ins.body.length - 1].op === 'br_block' && ins.body[ins.body.length - 1].label === ins.label) {
            ins.body.pop();
            changed = true;
            stats.dce++;
          }
          if (ins.body.length === 0) {
            changed = true;
            stats.dce++;
            continue;
          }
          if (!hasBrTo(ins.body, ins.label)) {
            changed = true;
            stats.dce++;
            out.push(...ins.body);
            continue;
          }
        }
        out.push(ins);
      } else {
        out.push(ins);
      }
      if (ins.op === 'return' || ins.op === 'br_block') {
        if (out.length < list.length) {
          changed = true;
          stats.dce++;
        }
        break;
      }
    }
    return out;
  }

  // 3b: Eliminate dead pure assignments to locals never read anywhere in the function
  function removeDeadDefs(list, used) {
    const out = [];
    for (const ins of list) {
      if (!ins || ins.op === 'nop') continue;
      if (ins.op === 'if') {
        ins.thenBody = removeDeadDefs(ins.thenBody, used);
        ins.elseBody = removeDeadDefs(ins.elseBody || [], used);
        if (ins.thenBody.length === 0 && ins.elseBody.length === 0) {
          changed = true;
          stats.dce++;
          continue;
        }
        out.push(ins);
        continue;
      }
      if (ins.op === 'loop' || ins.op === 'block') {
        ins.body = removeDeadDefs(ins.body, used);
        if (ins.op === 'block' && ins.body.length === 0) {
          changed = true;
          stats.dce++;
          continue;
        }
        out.push(ins);
        continue;
      }
      if (ins.dst && !used.has(ins.dst) && isPureInstr(ins)) {
        changed = true;
        stats.dce++;
        continue;
      }
      out.push(ins);
    }
    return out;
  }

  for (const fn of ir.funcs) {
    fn.body = stripUnreachable(fn.body);
    // Iterate backwards liveness-style removal to catch chains of dead temps
    for (let iter = 0; iter < 6; iter++) {
      const used = collectAllReadVars(fn.body);
      const before = stats.dce;
      fn.body = removeDeadDefs(fn.body, used);
      if (stats.dce === before) break;
    }
    // Remove now-unused locals from `fn.locals` so WASM frame shrinks & fewer shadow slots!
    const usedFinal = collectAllReadVars(fn.body);
    const assignedFinal = collectAssignedVars(fn.body);
    const kept = [];
    const newMap = new Map();
    for (const loc of fn.locals) {
      if (loc.isParam || usedFinal.has(loc.name) || assignedFinal.has(loc.name)) {
        kept.push(loc);
        newMap.set(loc.name, loc);
      }
    }
    fn.locals = kept;
    fn.localMap = newMap;
  }

  ir.initFn.body = stripUnreachable(ir.initFn.body);
  const usedInit = collectAllReadVars(ir.initFn.body);
  ir.initFn.body = removeDeadDefs(ir.initFn.body, usedInit);

  // 3c: Prune unreachable user functions (preserving exports, main, and funcref-referenced closures!)
  const reachable = new Set();
  const queue = [];
  const fnMap = new Map(ir.funcs.map((f) => [f.name, f]));

  for (const fn of ir.funcs) {
    if (fn.exported || fn.name === 'main') {
      if (!reachable.has(fn.name)) {
        reachable.add(fn.name);
        queue.push(fn);
      }
    }
  }
  // Functions called from __init are also roots
  const scanCallees = (list) => {
    for (const ins of list) {
      if (!ins) continue;
      if (ins.op === 'call' || ins.op === 'closure_new') {
        const name = ins.op === 'call' ? ins.callee : ins.fnName;
        if (fnMap.has(name) && !reachable.has(name)) {
          reachable.add(name);
          queue.push(fnMap.get(name));
        }
      }
      if (ins.op === 'if') { scanCallees(ins.thenBody); scanCallees(ins.elseBody || []); }
      else if (ins.op === 'loop' || ins.op === 'block') scanCallees(ins.body);
    }
  };
  scanCallees(ir.initFn.body);
  while (queue.length > 0) {
    const f = queue.shift();
    scanCallees(f.body);
  }
  const beforeCount = ir.funcs.length;
  ir.funcs = ir.funcs.filter((f) => reachable.has(f.name));
  if (ir.funcs.length < beforeCount) {
    changed = true;
    stats.deadFuncs += beforeCount - ir.funcs.length;
  }

  return changed;
}

// ---------- Pass 4: Loop-Invariant Code Motion (LICM) ----------
function passLicm(ir, stats) {
  let changed = false;

  // Count how many times each local is assigned across the entire loop body
  function countDefsInList(list, map = new Map()) {
    for (const ins of list) {
      if (!ins || ins.op === 'nop') continue;
      if (ins.dst) map.set(ins.dst, (map.get(ins.dst) || 0) + 1);
      if (ins.op === 'if') {
        countDefsInList(ins.thenBody, map);
        countDefsInList(ins.elseBody || [], map);
      } else if (ins.op === 'loop' || ins.op === 'block') {
        countDefsInList(ins.body, map);
      }
    }
    return map;
  }

  function operandInvariant(v, variantSet) {
    if (!v) return true;
    if (v.kind !== 'var') return true;
    return !variantSet.has(v.name);
  }

  function isHoistable(ins, defCounts, variantSet, seenDefsBefore, outsideVars) {
    if (!isHoistableOp(ins)) return false;
    // Must not overwrite a variable defined more than once in the loop (prevents clobbering across branches/iterations!)
    if ((defCounts.get(ins.dst) || 0) !== 1) return false;
    // Never hoist a variable that is assigned or read outside this loop (safe even when the loop runs 0 times!)
    if (outsideVars.has(ins.dst)) return false;
    // Must not depend on any variable modified anywhere inside the loop!
    const reads = new Set();
    collectReadVarsInInstr(ins, reads);
    for (const r of reads) {
      if (variantSet.has(r)) return false;
    }
    // Never hoist if dst is used before this def (loop-carried!)
    if (seenDefsBefore.has(ins.dst)) return false;
    return true;
  }

  function hoistInList(list, outsideVars) {
    const out = [];
    for (let idx = 0; idx < list.length; idx++) {
      const ins = list[idx];
      if (!ins || ins.op === 'nop') continue;
      if (ins.op === 'if') {
        const innerOut = new Set(outsideVars);
        collectAssignedVars(out, innerOut);
        collectAllReadVars(out, innerOut);
        collectAssignedVars(list.slice(idx + 1), innerOut);
        collectAllReadVars(list.slice(idx + 1), innerOut);
        ins.thenBody = hoistInList(ins.thenBody, innerOut);
        ins.elseBody = hoistInList(ins.elseBody || [], innerOut);
        out.push(ins);
        continue;
      }
      if (ins.op === 'block') {
        const innerOut = new Set(outsideVars);
        collectAssignedVars(out, innerOut);
        collectAllReadVars(out, innerOut);
        collectAssignedVars(list.slice(idx + 1), innerOut);
        collectAllReadVars(list.slice(idx + 1), innerOut);
        ins.body = hoistInList(ins.body, innerOut);
        out.push(ins);
        continue;
      }
      if (ins.op === 'loop') {
        const loopOutside = new Set(outsideVars);
        collectAssignedVars(out, loopOutside);
        collectAllReadVars(out, loopOutside);
        collectAssignedVars(list.slice(idx + 1), loopOutside);
        collectAllReadVars(list.slice(idx + 1), loopOutside);

        // Recurse into nested loops first!
        ins.body = hoistInList(ins.body, loopOutside);

        const preHeader = [];
        const defCounts = countDefsInList(ins.body);
        const variantSet = collectAssignedVars(ins.body);
        const usedBefore = new Set();

        function extractFrom(stmts) {
          const kept = [];
          for (const s of stmts) {
            if (!s) continue;
            if (s.op === 'block') {
              s.body = extractFrom(s.body);
              kept.push(s);
              continue;
            }
            if (s.op === 'if') {
              const readsCond = new Set();
              collectReadVarsInInstr(s, readsCond);
              for (const r of readsCond) usedBefore.add(r);
              s.thenBody = extractFrom(s.thenBody);
              s.elseBody = extractFrom(s.elseBody || []);
              kept.push(s);
              continue;
            }
            if (s.op === 'loop') {
              collectAllReadVars(s.body, usedBefore);
              kept.push(s);
              continue;
            }

            if (isHoistable(s, defCounts, variantSet, usedBefore, loopOutside)) {
              preHeader.push(s);
              variantSet.delete(s.dst); // downstream instructions can now hoist in the same pass!
              changed = true;
              stats.licm++;
              continue;
            }
            const reads = new Set();
            collectReadVarsInInstr(s, reads);
            for (const r of reads) usedBefore.add(r);
            kept.push(s);
          }
          return kept;
        }

        for (let iter = 0; iter < 5; iter++) {
          const before = preHeader.length;
          usedBefore.clear();
          ins.body = extractFrom(ins.body);
          if (preHeader.length === before) break;
        }

        if (preHeader.length > 0) {
          out.push(...preHeader);
        }
        out.push(ins);
        continue;
      }
      out.push(ins);
    }
    return out;
  }

  for (const fn of ir.funcs) {
    const paramVars = new Set(fn.params.map((p) => p.name));
    fn.body = hoistInList(fn.body, paramVars);
  }
  return changed;
}

function optimizeIr(ir, options = {}) {
  const passes = {
    constFold: options.constFold !== false,
    inline: options.inline !== false,
    dce: options.dce !== false,
    licm: options.licm !== false,
  };
  const stats = {
    constFold: 0,
    inlined: 0,
    dce: 0,
    deadFuncs: 0,
    licm: 0,
    rounds: 0,
  };

  if (!passes.constFold && !passes.inline && !passes.dce && !passes.licm) {
    return stats;
  }

  for (let round = 0; round < 5; round++) {
    stats.rounds++;
    let changed = false;
    if (passes.inline && round < 3) {
      if (passInline(ir, stats)) changed = true;
    }
    if (passes.constFold) {
      if (passConstFold(ir, stats)) changed = true;
    }
    if (passes.licm) {
      if (passLicm(ir, stats)) changed = true;
    }
    if (passes.dce) {
      if (passDce(ir, stats)) changed = true;
    }
    if (!changed) break;
  }

  return stats;
}

module.exports = { optimizeIr };
