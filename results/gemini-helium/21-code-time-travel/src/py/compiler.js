// Python AST -> Flat Bytecode Compiler with exact Python 3 lexical scoping, cells, generators, classes & try/finally

import { pyErr } from './bigint_ops.js';

export const OP = {
  LOAD_CONST: 'LOAD_CONST',
  POP_TOP: 'POP_TOP',
  DUP_TOP: 'DUP_TOP',
  DUP_TOP_TWO: 'DUP_TOP_TWO',
  ROT_TWO: 'ROT_TWO',
  ROT_THREE: 'ROT_THREE',

  LOAD_FAST: 'LOAD_FAST',
  STORE_FAST: 'STORE_FAST',
  DELETE_FAST: 'DELETE_FAST',
  LOAD_DEREF: 'LOAD_DEREF',
  STORE_DEREF: 'STORE_DEREF',
  DELETE_DEREF: 'DELETE_DEREF',
  LOAD_GLOBAL: 'LOAD_GLOBAL',
  STORE_GLOBAL: 'STORE_GLOBAL',
  DELETE_GLOBAL: 'DELETE_GLOBAL',
  LOAD_NAME: 'LOAD_NAME',
  STORE_NAME: 'STORE_NAME',
  DELETE_NAME: 'DELETE_NAME',
  LOAD_CLOSURE: 'LOAD_CLOSURE',

  LOAD_ATTR: 'LOAD_ATTR',
  STORE_ATTR: 'STORE_ATTR',
  DELETE_ATTR: 'DELETE_ATTR',
  LOAD_SUBSCR: 'LOAD_SUBSCR',
  STORE_SUBSCR: 'STORE_SUBSCR',
  DELETE_SUBSCR: 'DELETE_SUBSCR',
  BUILD_SLICE: 'BUILD_SLICE',

  UNARY_OP: 'UNARY_OP',
  BINARY_OP: 'BINARY_OP',
  INPLACE_OP: 'INPLACE_OP',
  COMPARE_OP: 'COMPARE_OP',

  BUILD_LIST: 'BUILD_LIST',
  BUILD_TUPLE: 'BUILD_TUPLE',
  BUILD_SET: 'BUILD_SET',
  BUILD_MAP: 'BUILD_MAP',
  LIST_APPEND: 'LIST_APPEND',
  LIST_EXTEND: 'LIST_EXTEND',
  SET_ADD: 'SET_ADD',
  SET_UPDATE: 'SET_UPDATE',
  MAP_ADD: 'MAP_ADD',
  DICT_UPDATE: 'DICT_UPDATE',
  UNPACK_SEQUENCE: 'UNPACK_SEQUENCE',
  UNPACK_EX: 'UNPACK_EX',
  FORMAT_VALUE: 'FORMAT_VALUE',
  BUILD_STRING: 'BUILD_STRING',

  JUMP: 'JUMP',
  POP_JUMP_IF_FALSE: 'POP_JUMP_IF_FALSE',
  POP_JUMP_IF_TRUE: 'POP_JUMP_IF_TRUE',
  JUMP_IF_FALSE_OR_POP: 'JUMP_IF_FALSE_OR_POP',
  JUMP_IF_TRUE_OR_POP: 'JUMP_IF_TRUE_OR_POP',

  GET_ITER: 'GET_ITER',
  FOR_ITER: 'FOR_ITER',
  YIELD_VALUE: 'YIELD_VALUE',
  YIELD_FROM: 'YIELD_FROM',

  MAKE_FUNCTION: 'MAKE_FUNCTION',
  CALL_FUNCTION: 'CALL_FUNCTION',
  CALL_FUNCTION_EX: 'CALL_FUNCTION_EX',
  RETURN_VALUE: 'RETURN_VALUE',
  LOAD_BUILD_CLASS: 'LOAD_BUILD_CLASS',

  SETUP_EXCEPT: 'SETUP_EXCEPT',
  SETUP_FINALLY: 'SETUP_FINALLY',
  POP_BLOCK: 'POP_BLOCK',
  BEGIN_FINALLY: 'BEGIN_FINALLY',
  END_FINALLY: 'END_FINALLY',
  CHECK_EXC_MATCH: 'CHECK_EXC_MATCH',
  POP_EXCEPT: 'POP_EXCEPT',
  RAISE_VARARGS: 'RAISE_VARARGS',
  SETUP_WITH: 'SETUP_WITH',
  EXIT_WITH: 'EXIT_WITH',

  IMPORT_NAME: 'IMPORT_NAME',
  IMPORT_FROM: 'IMPORT_FROM',
  IMPORT_STAR: 'IMPORT_STAR',

  SETUP_LOOP: 'SETUP_LOOP',
  BREAK_LOOP: 'BREAK_LOOP',
  CONTINUE_LOOP: 'CONTINUE_LOOP',
};

// --- Two-pass Python 3 Symbol Table Analysis ---

function collectTargetNames(target, set) {
  if (!target) return;
  if (target.type === 'Name') set.add(target.id);
  else if (target.type === 'Tuple' || target.type === 'List') {
    for (const e of target.elts) collectTargetNames(e, set);
  } else if (target.type === 'Starred') {
    collectTargetNames(target.value, set);
  }
}

function createScope(kind, name, parent, astNode) {
  return {
    kind, // 'module' | 'function' | 'class' | 'comp'
    name,
    parent,
    children: new Map(), // astNode -> scope
    assigned: new Set(),
    referenced: new Set(),
    globals: new Set(),
    nonlocals: new Set(),
    params: new Set(),
    cellvars: new Set(),
    freevars: new Set(),
    isGenerator: false,
    needsClassCell: false,
    astNode,
  };
}

function analyzeScopes(moduleAst) {
  const scopes = new Map();
  const root = createScope('module', '<module>', null, moduleAst);
  scopes.set(moduleAst, root);

  function nearestNonComp(scope) {
    let s = scope;
    while (s && s.kind === 'comp') s = s.parent;
    return s;
  }

  function visitStmts(stmts, scope) {
    for (const st of stmts) visitStmt(st, scope);
  }

  function visitStmt(st, scope) {
    switch (st.type) {
      case 'Assign':
        visitExpr(st.value, scope);
        for (const t of st.targets) visitTarget(t, scope);
        break;
      case 'AugAssign':
        visitTarget(st.target, scope);
        visitExpr(st.value, scope);
        break;
      case 'AnnAssign':
        if (st.target.type === 'Name' && st.value !== null) visitTarget(st.target, scope);
        else if (st.value !== null) visitExpr(st.target, scope);
        if (st.value !== null) visitExpr(st.value, scope);
        break;
      case 'ExprStmt':
        visitExpr(st.value, scope);
        break;
      case 'Return':
        if (st.value) visitExpr(st.value, scope);
        break;
      case 'Raise':
        if (st.exc) visitExpr(st.exc, scope);
        if (st.cause) visitExpr(st.cause, scope);
        break;
      case 'Assert':
        visitExpr(st.test, scope);
        if (st.msg) visitExpr(st.msg, scope);
        break;
      case 'Delete':
        for (const t of st.targets) {
          if (t.type === 'Name') scope.assigned.add(t.id);
          else visitExpr(t, scope);
        }
        break;
      case 'Global':
        for (const n of st.names) scope.globals.add(n);
        break;
      case 'Nonlocal':
        for (const n of st.names) scope.nonlocals.add(n);
        break;
      case 'Import':
        for (const n of st.names) {
          scope.assigned.add(n.asname || n.name.split('.')[0]);
        }
        break;
      case 'ImportFrom':
        for (const n of st.names) {
          if (n.name !== '*') scope.assigned.add(n.asname || n.name);
        }
        break;
      case 'If':
        visitExpr(st.test, scope);
        visitStmts(st.body, scope);
        visitStmts(st.orelse, scope);
        break;
      case 'While':
        visitExpr(st.test, scope);
        visitStmts(st.body, scope);
        visitStmts(st.orelse, scope);
        break;
      case 'For':
        visitExpr(st.iter, scope);
        visitTarget(st.target, scope);
        visitStmts(st.body, scope);
        visitStmts(st.orelse, scope);
        break;
      case 'With':
        for (const it of st.items) {
          visitExpr(it.contextExpr, scope);
          if (it.optionalVar) visitTarget(it.optionalVar, scope);
        }
        visitStmts(st.body, scope);
        break;
      case 'Try':
        visitStmts(st.body, scope);
        for (const h of st.handlers) {
          if (h.type) visitExpr(h.type, scope);
          if (h.name) scope.assigned.add(h.name);
          visitStmts(h.body, scope);
        }
        visitStmts(st.orelse, scope);
        visitStmts(st.finalbody, scope);
        break;
      case 'FunctionDef': {
        scope.assigned.add(st.name);
        for (const d of st.decorators) visitExpr(d, scope);
        for (const p of st.params) {
          if (p.default) visitExpr(p.default, scope);
        }
        const fscope = createScope('function', st.name, scope, st);
        scopes.set(st, fscope);
        scope.children.set(st, fscope);
        for (const p of st.params) { fscope.params.add(p.name); fscope.assigned.add(p.name); }
        if (st.vararg) { fscope.params.add(st.vararg); fscope.assigned.add(st.vararg); }
        if (st.kwarg) { fscope.params.add(st.kwarg); fscope.assigned.add(st.kwarg); }
        visitStmts(st.body, fscope);
        break;
      }
      case 'ClassDef': {
        scope.assigned.add(st.name);
        for (const d of st.decorators) visitExpr(d, scope);
        for (const b of st.bases) visitExpr(b, scope);
        for (const kw of st.keywords) visitExpr(kw.value, scope);
        const cscope = createScope('class', st.name, scope, st);
        scopes.set(st, cscope);
        scope.children.set(st, cscope);
        visitStmts(st.body, cscope);
        break;
      }
    }
  }

  function visitTarget(t, scope) {
    if (t.type === 'Name') {
      scope.assigned.add(t.id);
    } else if (t.type === 'Tuple' || t.type === 'List') {
      for (const e of t.elts) visitTarget(e, scope);
    } else if (t.type === 'Starred') {
      visitTarget(t.value, scope);
    } else {
      visitExpr(t, scope);
    }
  }

  function visitExpr(ex, scope) {
    if (!ex) return;
    switch (ex.type) {
      case 'Name':
        scope.referenced.add(ex.id);
        if (ex.id === 'super' && scope.kind === 'function' && scope.parent && scope.parent.kind === 'class') {
          scope.referenced.add('__class__');
          scope.parent.needsClassCell = true;
        }
        break;
      case 'Attribute':
        visitExpr(ex.value, scope);
        break;
      case 'Subscript':
        visitExpr(ex.value, scope);
        visitExpr(ex.slice, scope);
        break;
      case 'Slice':
        if (ex.lower) visitExpr(ex.lower, scope);
        if (ex.upper) visitExpr(ex.upper, scope);
        if (ex.step) visitExpr(ex.step, scope);
        break;
      case 'Call':
        visitExpr(ex.func, scope);
        for (const a of ex.args) visitExpr(a, scope);
        for (const kw of ex.keywords) visitExpr(kw.value, scope);
        if (ex.func.type === 'Name' && ex.func.id === 'super' && scope.kind === 'function') {
          // Walk up to check if inside a class method
          let p = scope.parent;
          if (p && p.kind === 'class') {
            scope.referenced.add('__class__');
            p.needsClassCell = true;
          }
        }
        break;
      case 'List':
      case 'Tuple':
      case 'Set':
        for (const e of ex.elts) visitExpr(e, scope);
        break;
      case 'Dict':
        for (let i = 0; i < ex.keys.length; i++) {
          if (ex.keys[i]) visitExpr(ex.keys[i], scope);
          visitExpr(ex.values[i], scope);
        }
        break;
      case 'Starred':
      case 'UnaryOp':
        visitExpr(ex.value || ex.operand, scope);
        break;
      case 'BinOp':
        visitExpr(ex.left, scope);
        visitExpr(ex.right, scope);
        break;
      case 'BoolOp':
        for (const v of ex.values) visitExpr(v, scope);
        break;
      case 'Compare':
        visitExpr(ex.left, scope);
        for (const c of ex.comparators) visitExpr(c, scope);
        break;
      case 'IfExp':
        visitExpr(ex.test, scope);
        visitExpr(ex.body, scope);
        visitExpr(ex.orelse, scope);
        break;
      case 'NamedExpr': {
        visitExpr(ex.value, scope);
        const owner = nearestNonComp(scope);
        owner.assigned.add(ex.target.id);
        if (owner !== scope) scope.referenced.add(ex.target.id);
        break;
      }
      case 'Lambda': {
        for (const p of ex.params) {
          if (p.default) visitExpr(p.default, scope);
        }
        const lscope = createScope('function', '<lambda>', scope, ex);
        scopes.set(ex, lscope);
        scope.children.set(ex, lscope);
        for (const p of ex.params) { lscope.params.add(p.name); lscope.assigned.add(p.name); }
        if (ex.vararg) { lscope.params.add(ex.vararg); lscope.assigned.add(ex.vararg); }
        if (ex.kwarg) { lscope.params.add(ex.kwarg); lscope.assigned.add(ex.kwarg); }
        visitExpr(ex.body, lscope);
        break;
      }
      case 'ListComp':
      case 'SetComp':
      case 'DictComp':
      case 'GenExp': {
        // Outermost iterable evaluated in enclosing scope!
        visitExpr(ex.generators[0].iter, scope);
        const cname = ex.type === 'ListComp' ? '<listcomp>' :
                      ex.type === 'SetComp' ? '<setcomp>' :
                      ex.type === 'DictComp' ? '<dictcomp>' : '<genexpr>';
        const cscope = createScope('comp', cname, scope, ex);
        if (ex.type === 'GenExp') cscope.isGenerator = true;
        scopes.set(ex, cscope);
        scope.children.set(ex, cscope);
        cscope.params.add('.0');
        cscope.assigned.add('.0');
        for (let i = 0; i < ex.generators.length; i++) {
          const g = ex.generators[i];
          if (i > 0) visitExpr(g.iter, cscope);
          visitTarget(g.target, cscope);
          for (const cond of g.ifs) visitExpr(cond, cscope);
        }
        if (ex.type === 'DictComp') {
          visitExpr(ex.key, cscope);
          visitExpr(ex.value, cscope);
        } else {
          visitExpr(ex.elt, cscope);
        }
        break;
      }
      case 'Yield':
      case 'YieldFrom':
        scope.isGenerator = true;
        if (ex.value) visitExpr(ex.value, scope);
        break;
      case 'JoinedStr':
        for (const v of ex.values) visitExpr(v, scope);
        break;
      case 'FormattedValue':
        visitExpr(ex.value, scope);
        if (ex.formatSpec) visitExpr(ex.formatSpec, scope);
        break;
    }
  }

  visitStmts(moduleAst.body, root);

  // Second pass: resolve freevars and cellvars bottom-up!
  function resolveScope(scope) {
    for (const child of scope.children.values()) {
      resolveScope(child);
    }
    if (scope.needsClassCell) {
      scope.cellvars.add('__class__');
    }
    // Check each referenced name & nonlocal declaration
    const needed = new Set(scope.referenced);
    for (const nl of scope.nonlocals) needed.add(nl);

    // Wait: if this scope is a child of a class body and needs __class__, add it
    for (const name of needed) {
      if (scope.kind === 'module') continue;
      if (scope.globals.has(name)) continue;
      const isLocal = scope.assigned.has(name) && !scope.nonlocals.has(name);
      if (isLocal) continue;
      // Search enclosing scopes (skipping class scopes per Python 3 rule, except __class__ cell!)
      let p = scope.parent;
      const between = [];
      while (p && p.kind !== 'module') {
        if (name === '__class__' && p.kind === 'class' && p.needsClassCell) {
          scope.freevars.add('__class__');
          for (const mid of between) if (mid.kind !== 'class') mid.freevars.add('__class__');
          break;
        }
        if (p.kind !== 'class') {
          if ((p.assigned.has(name) && !p.globals.has(name)) || p.cellvars.has(name) || p.freevars.has(name)) {
            if (!p.globals.has(name)) {
              scope.freevars.add(name);
              for (const mid of between) if (mid.kind !== 'class') mid.freevars.add(name);
              if (p.assigned.has(name) && !p.nonlocals.has(name)) {
                p.cellvars.add(name);
              } else {
                p.freevars.add(name);
              }
              break;
            }
          }
        }
        between.push(p);
        p = p.parent;
      }
      if (scope.nonlocals.has(name) && !scope.freevars.has(name)) {
        const e = pyErr('SyntaxError', `no binding for nonlocal '${name}' found`);
        e.line = scope.astNode.line;
        throw e;
      }
    }
  }

  // Because propagating freevars up multi-level closures can reveal new cells,
  // run resolveScope twice (or until fixpoint)!
  for (let pass = 0; pass < 4; pass++) {
    resolveScope(root);
  }
  return scopes;
}

// --- Bytecode Emitter ---

class CodeBuilder {
  constructor(scope, filename = '<user>') {
    this.scope = scope;
    this.name = scope.name;
    this.filename = filename;
    this.ops = [];
    this.args = [];
    this.lines = [];
    this.consts = [];
    this.constMap = new Map();
    this.varnames = [];
    this.cellvars = Array.from(scope.cellvars);
    this.freevars = Array.from(scope.freevars);
    this.loopStack = [];
    this.currentLine = scope.astNode.line || 1;
    this.argcount = 0;
    this.kwonlyargcount = 0;
    this.posonlyargcount = 0;
    this.vararg = null;
    this.kwarg = null;
    this.paramNames = [];
    this.flags = {
      isGenerator: scope.isGenerator,
      isModule: scope.kind === 'module',
      isClass: scope.kind === 'class',
      isComp: scope.kind === 'comp',
    };

    // Populate varnames (locals that are NOT globals/nonlocals/freevars)
    if (scope.kind === 'function' || scope.kind === 'comp') {
      for (const n of scope.assigned) {
        if (!scope.globals.has(n) && !scope.nonlocals.has(n) && !this.varnames.includes(n)) {
          this.varnames.push(n);
        }
      }
    }
  }

  emit(op, arg = null, line = this.currentLine) {
    const idx = this.ops.length;
    this.ops.push(op);
    this.args.push(arg);
    this.lines.push(line);
    return idx;
  }

  patchJump(idx, target = this.ops.length) {
    this.args[idx] = target;
  }

  get pc() { return this.ops.length; }

  addConst(val) {
    let key;
    if (val === null) key = 'none';
    else if (typeof val === 'boolean') key = 'b:' + val;
    else if (typeof val === 'bigint') key = 'i:' + val.toString();
    else if (typeof val === 'number') key = Object.is(val, -0) ? 'f:-0' : 'f:' + val;
    else if (typeof val === 'string') key = 's:' + val;
    else if (val && val.__ellipsis) key = 'ellipsis';
    else {
      this.consts.push(val);
      return this.consts.length - 1;
    }
    if (this.constMap.has(key)) return this.constMap.get(key);
    const idx = this.consts.length;
    this.consts.push(val);
    this.constMap.set(key, idx);
    return idx;
  }

  loadConst(val, line = this.currentLine) {
    return this.emit(OP.LOAD_CONST, this.addConst(val), line);
  }

  resolveVarKind(name) {
    const sc = this.scope;
    if (sc.kind === 'module') return 'global';
    if (sc.globals.has(name)) return 'global';
    if (sc.cellvars.has(name)) return 'cell';
    if (sc.freevars.has(name)) return 'free';
    if (sc.kind === 'class') return 'name';
    if (sc.assigned.has(name) && !sc.nonlocals.has(name)) return 'fast';
    return 'global';
  }

  emitLoad(name, line = this.currentLine) {
    const k = this.resolveVarKind(name);
    if (k === 'fast') return this.emit(OP.LOAD_FAST, name, line);
    if (k === 'cell' || k === 'free') return this.emit(OP.LOAD_DEREF, name, line);
    if (k === 'name') return this.emit(OP.LOAD_NAME, name, line);
    return this.emit(OP.LOAD_GLOBAL, name, line);
  }

  emitStore(name, line = this.currentLine) {
    const k = this.resolveVarKind(name);
    if (k === 'fast') return this.emit(OP.STORE_FAST, name, line);
    if (k === 'cell' || k === 'free') return this.emit(OP.STORE_DEREF, name, line);
    if (k === 'name') return this.emit(OP.STORE_NAME, name, line);
    return this.emit(OP.STORE_GLOBAL, name, line);
  }

  emitDelete(name, line = this.currentLine) {
    const k = this.resolveVarKind(name);
    if (k === 'fast') return this.emit(OP.DELETE_FAST, name, line);
    if (k === 'cell' || k === 'free') return this.emit(OP.DELETE_DEREF, name, line);
    if (k === 'name') return this.emit(OP.DELETE_NAME, name, line);
    return this.emit(OP.DELETE_GLOBAL, name, line);
  }

  build() {
    return {
      name: this.name,
      filename: this.filename,
      ops: this.ops,
      args: this.args,
      lines: this.lines,
      consts: this.consts,
      varnames: this.varnames,
      cellvars: this.cellvars,
      freevars: this.freevars,
      paramNames: this.paramNames,
      argcount: this.argcount,
      kwonlyargcount: this.kwonlyargcount,
      posonlyargcount: this.posonlyargcount,
      vararg: this.vararg,
      kwarg: this.kwarg,
      flags: this.flags,
    };
  }
}

export function compileModule(moduleAst) {
  const scopes = analyzeScopes(moduleAst);

  function compileCode(scope, bodyStmts, paramInfo = null) {
    const b = new CodeBuilder(scope);
    if (paramInfo) {
      b.paramNames = paramInfo.params.map((p) => p.name);
      b.argcount = paramInfo.params.filter((p) => !p.kwonly).length;
      b.kwonlyargcount = paramInfo.params.filter((p) => p.kwonly).length;
      b.posonlyargcount = paramInfo.posOnlyCount || 0;
      b.vararg = paramInfo.vararg || null;
      b.kwarg = paramInfo.kwarg || null;
    }

    const compileTarget = (target, line) => {
      if (target.type === 'Name') {
        b.emitStore(target.id, line);
      } else if (target.type === 'Attribute') {
        compileExpr(target.value);
        b.emit(OP.STORE_ATTR, target.attr, line);
      } else if (target.type === 'Subscript') {
        compileExpr(target.value);
        compileExpr(target.slice);
        b.emit(OP.STORE_SUBSCR, null, line);
      } else if (target.type === 'Tuple' || target.type === 'List') {
        const starIdx = target.elts.findIndex((e) => e.type === 'Starred');
        if (starIdx === -1) {
          b.emit(OP.UNPACK_SEQUENCE, target.elts.length, line);
          for (const e of target.elts) compileTarget(e, line);
        } else {
          const before = starIdx;
          const after = target.elts.length - starIdx - 1;
          b.emit(OP.UNPACK_EX, [before, after], line);
          for (const e of target.elts) {
            if (e.type === 'Starred') compileTarget(e.value, line);
            else compileTarget(e, line);
          }
        }
      } else {
        const e = pyErr('SyntaxError', 'cannot assign to expression');
        e.line = line;
        throw e;
      }
    };

    const compileDelete = (target, line) => {
      if (target.type === 'Name') b.emitDelete(target.id, line);
      else if (target.type === 'Attribute') {
        compileExpr(target.value);
        b.emit(OP.DELETE_ATTR, target.attr, line);
      } else if (target.type === 'Subscript') {
        compileExpr(target.value);
        compileExpr(target.slice);
        b.emit(OP.DELETE_SUBSCR, null, line);
      } else if (target.type === 'Tuple' || target.type === 'List') {
        for (const e of target.elts) compileDelete(e, line);
      } else {
        const e = pyErr('SyntaxError', 'cannot delete expression');
        e.line = line;
        throw e;
      }
    };

    const compileStmts = (stmts) => {
      for (const st of stmts) compileStmt(st);
    };

    const compileStmt = (st) => {
      b.currentLine = st.line || b.currentLine;
      switch (st.type) {
        case 'Pass':
          break;
        case 'ExprStmt':
          compileExpr(st.value);
          b.emit(OP.POP_TOP, null, st.line);
          break;
        case 'Assign':
          compileExpr(st.value);
          for (let i = 0; i < st.targets.length; i++) {
            if (i < st.targets.length - 1) b.emit(OP.DUP_TOP, null, st.line);
            compileTarget(st.targets[i], st.line);
          }
          break;
        case 'AnnAssign':
          if (st.value !== null) {
            compileExpr(st.value);
            compileTarget(st.target, st.line);
          }
          break;
        case 'AugAssign': {
          const t = st.target;
          if (t.type === 'Name') {
            b.emitLoad(t.id, st.line);
            compileExpr(st.value);
            b.emit(OP.INPLACE_OP, st.op, st.line);
            b.emitStore(t.id, st.line);
          } else if (t.type === 'Attribute') {
            compileExpr(t.value);
            b.emit(OP.DUP_TOP, null, st.line);
            b.emit(OP.LOAD_ATTR, t.attr, st.line);
            compileExpr(st.value);
            b.emit(OP.INPLACE_OP, st.op, st.line);
            b.emit(OP.ROT_TWO, null, st.line);
            b.emit(OP.STORE_ATTR, t.attr, st.line);
          } else if (t.type === 'Subscript') {
            compileExpr(t.value);
            compileExpr(t.slice);
            b.emit(OP.DUP_TOP_TWO, null, st.line);
            b.emit(OP.LOAD_SUBSCR, null, st.line);
            compileExpr(st.value);
            b.emit(OP.INPLACE_OP, st.op, st.line);
            b.emit(OP.ROT_THREE, null, st.line);
            b.emit(OP.STORE_SUBSCR, null, st.line);
          } else {
            const e = pyErr('SyntaxError', 'illegal target for augmented assignment');
            e.line = st.line;
            throw e;
          }
          break;
        }
        case 'Return':
          if (st.value) compileExpr(st.value);
          else b.loadConst(null, st.line);
          b.emit(OP.RETURN_VALUE, null, st.line);
          break;
        case 'Raise':
          if (!st.exc) b.emit(OP.RAISE_VARARGS, 0, st.line);
          else if (!st.cause) {
            compileExpr(st.exc);
            b.emit(OP.RAISE_VARARGS, 1, st.line);
          } else {
            compileExpr(st.exc);
            compileExpr(st.cause);
            b.emit(OP.RAISE_VARARGS, 2, st.line);
          }
          break;
        case 'Assert': {
          compileExpr(st.test);
          const okJmp = b.emit(OP.POP_JUMP_IF_TRUE, 0, st.line);
          b.emitLoad('AssertionError', st.line);
          if (st.msg) {
            compileExpr(st.msg);
            b.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, st.line);
          } else {
            b.emit(OP.CALL_FUNCTION, { pos: 0, kw: [] }, st.line);
          }
          b.emit(OP.RAISE_VARARGS, 1, st.line);
          b.patchJump(okJmp);
          break;
        }
        case 'Delete':
          for (const t of st.targets) compileDelete(t, st.line);
          break;
        case 'Global':
        case 'Nonlocal':
          break;
        case 'Import':
          for (const n of st.names) {
            b.loadConst(0n, st.line);
            b.loadConst(null, st.line);
            b.emit(OP.IMPORT_NAME, n.name, st.line);
            if (n.asname) {
              const parts = n.name.split('.');
              for (let i = 1; i < parts.length; i++) {
                b.emit(OP.LOAD_ATTR, parts[i], st.line);
              }
              b.emitStore(n.asname, st.line);
            } else {
              b.emitStore(n.name.split('.')[0], st.line);
            }
          }
          break;
        case 'ImportFrom': {
          b.loadConst(BigInt(st.level || 0), st.line);
          b.loadConst(st.names.map((x) => x.name), st.line);
          b.emit(OP.IMPORT_NAME, st.module, st.line);
          for (const n of st.names) {
            if (n.name === '*') {
              b.emit(OP.IMPORT_STAR, null, st.line);
            } else {
              b.emit(OP.IMPORT_FROM, n.name, st.line);
              b.emitStore(n.asname || n.name, st.line);
            }
          }
          b.emit(OP.POP_TOP, null, st.line);
          break;
        }
        case 'If': {
          compileExpr(st.test);
          const elseJmp = b.emit(OP.POP_JUMP_IF_FALSE, 0, st.line);
          compileStmts(st.body);
          if (st.orelse.length > 0) {
            const endJmp = b.emit(OP.JUMP, 0, st.line);
            b.patchJump(elseJmp);
            compileStmts(st.orelse);
            b.patchJump(endJmp);
          } else {
            b.patchJump(elseJmp);
          }
          break;
        }
        case 'While': {
          const loopStart = b.pc;
          const breakJumps = [];
          b.loopStack.push({ start: loopStart, breakJumps, isFor: false });
          b.emit(OP.SETUP_LOOP, 0, st.line);
          const setupIdx = b.pc - 1;
          const testStart = b.pc;
          b.loopStack[b.loopStack.length - 1].start = testStart;
          compileExpr(st.test);
          const exitJmp = b.emit(OP.POP_JUMP_IF_FALSE, 0, st.line);
          compileStmts(st.body);
          b.emit(OP.JUMP, testStart, st.line);
          b.patchJump(exitJmp);
          b.emit(OP.POP_BLOCK, null, st.line);
          b.loopStack.pop();
          compileStmts(st.orelse);
          const afterElse = b.pc;
          b.patchJump(setupIdx, afterElse);
          for (const bj of breakJumps) b.args[bj] = afterElse;
          void loopStart;
          break;
        }
        case 'For': {
          compileExpr(st.iter);
          b.emit(OP.GET_ITER, null, st.line);
          const setupIdx = b.emit(OP.SETUP_LOOP, 0, st.line);
          const loopStart = b.pc;
          const breakJumps = [];
          b.loopStack.push({ start: loopStart, breakJumps, isFor: true });
          const exitJmp = b.emit(OP.FOR_ITER, 0, st.line);
          compileTarget(st.target, st.line);
          compileStmts(st.body);
          b.emit(OP.JUMP, loopStart, st.line);
          b.patchJump(exitJmp);
          b.emit(OP.POP_BLOCK, null, st.line);
          b.loopStack.pop();
          compileStmts(st.orelse);
          const afterElse = b.pc;
          b.patchJump(setupIdx, afterElse);
          for (const bj of breakJumps) b.args[bj] = afterElse;
          break;
        }
        case 'Break': {
          const loop = b.loopStack[b.loopStack.length - 1];
          if (!loop) {
            const e = pyErr('SyntaxError', "'break' outside loop");
            e.line = st.line;
            throw e;
          }
          b.emit(OP.BREAK_LOOP, 0, st.line);
          loop.breakJumps.push(b.pc - 1);
          break;
        }
        case 'Continue': {
          const loop = b.loopStack[b.loopStack.length - 1];
          if (!loop) {
            const e = pyErr('SyntaxError', "'continue' not properly in loop");
            e.line = st.line;
            throw e;
          }
          b.emit(OP.CONTINUE_LOOP, loop.start, st.line);
          break;
        }
        case 'With': {
          // Desugar multiple with items recursively
          const compileWithItem = (idx) => {
            if (idx >= st.items.length) {
              compileStmts(st.body);
              return;
            }
            const item = st.items[idx];
            compileExpr(item.contextExpr);
            const finJmp = b.emit(OP.SETUP_WITH, 0, st.line);
            if (item.optionalVar) compileTarget(item.optionalVar, st.line);
            else b.emit(OP.POP_TOP, null, st.line);
            compileWithItem(idx + 1);
            b.emit(OP.POP_BLOCK, null, st.line);
            b.emit(OP.BEGIN_FINALLY, null, st.line);
            b.patchJump(finJmp);
            b.emit(OP.EXIT_WITH, null, st.line);
            b.emit(OP.END_FINALLY, null, st.line);
          };
          compileWithItem(0);
          break;
        }
        case 'Try': {
          let finSetup = -1;
          if (st.finalbody.length > 0) {
            finSetup = b.emit(OP.SETUP_FINALLY, 0, st.line);
          }
          if (st.handlers.length > 0) {
            const excSetup = b.emit(OP.SETUP_EXCEPT, 0, st.line);
            compileStmts(st.body);
            b.emit(OP.POP_BLOCK, null, st.line);
            // Normal completion -> run orelse, jump past handlers
            compileStmts(st.orelse);
            const afterHandlers = b.emit(OP.JUMP, 0, st.line);

            // Exception handler dispatch (VM pushes exc instance on stack)
            b.patchJump(excSetup);
            const endJumps = [];
            for (let i = 0; i < st.handlers.length; i++) {
              const h = st.handlers[i];
              let nextHandler = -1;
              if (h.type) {
                b.emit(OP.DUP_TOP, null, h.line);
                compileExpr(h.type);
                b.emit(OP.CHECK_EXC_MATCH, null, h.line);
                nextHandler = b.emit(OP.POP_JUMP_IF_FALSE, 0, h.line);
              }
              if (h.name) {
                b.emitStore(h.name, h.line);
              } else {
                b.emit(OP.POP_TOP, null, h.line);
              }
              // Wrap handler body so active exception is popped even if return/raise/break happens
              const popExcFin = b.emit(OP.SETUP_FINALLY, 0, h.line);
              compileStmts(h.body);
              b.emit(OP.POP_BLOCK, null, h.line);
              b.emit(OP.BEGIN_FINALLY, null, h.line);
              b.patchJump(popExcFin);
              b.emit(OP.POP_EXCEPT, null, h.line);
              b.emit(OP.END_FINALLY, null, h.line);
              endJumps.push(b.emit(OP.JUMP, 0, h.line));
              if (nextHandler !== -1) b.patchJump(nextHandler);
            }
            // No handler matched -> reraise
            b.emit(OP.RAISE_VARARGS, 0, st.line);
            for (const ej of endJumps) b.patchJump(ej);
            b.patchJump(afterHandlers);
          } else {
            compileStmts(st.body);
          }
          if (st.finalbody.length > 0) {
            b.emit(OP.POP_BLOCK, null, st.line);
            b.emit(OP.BEGIN_FINALLY, null, st.line);
            b.patchJump(finSetup);
            compileStmts(st.finalbody);
            b.emit(OP.END_FINALLY, null, st.line);
          }
          break;
        }
        case 'FunctionDef': {
          // Decorators evaluated before building function (and applied in reverse order)
          for (const d of st.decorators) compileExpr(d);
          const fscope = scopes.get(st);
          const fcode = compileCode(fscope, st.body, st);
          const posDefaults = st.params.filter((p) => !p.kwonly && p.default !== null).map((p) => p.default);
          const kwDefaults = st.params.filter((p) => p.kwonly && p.default !== null);
          let flags = 0;
          if (posDefaults.length > 0) {
            flags |= 1;
            for (const d of posDefaults) compileExpr(d);
            b.emit(OP.BUILD_TUPLE, posDefaults.length, st.line);
          }
          if (kwDefaults.length > 0) {
            flags |= 2;
            for (const p of kwDefaults) {
              b.loadConst(p.name, st.line);
              compileExpr(p.default);
            }
            b.emit(OP.BUILD_MAP, kwDefaults.length, st.line);
          }
          if (fcode.freevars.length > 0) {
            flags |= 8;
            for (const fv of fcode.freevars) {
              b.emit(OP.LOAD_CLOSURE, fv, st.line);
            }
            b.emit(OP.BUILD_TUPLE, fcode.freevars.length, st.line);
          }
          b.loadConst(fcode, st.line);
          b.loadConst(st.name, st.line);
          b.emit(OP.MAKE_FUNCTION, flags, st.line);
          for (let i = st.decorators.length - 1; i >= 0; i--) {
            b.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, st.line);
          }
          b.emitStore(st.name, st.line);
          break;
        }
        case 'ClassDef': {
          for (const d of st.decorators) compileExpr(d);
          const cscope = scopes.get(st);
          const ccode = compileCode(cscope, st.body, null);
          b.emit(OP.LOAD_BUILD_CLASS, null, st.line);
          let flags = 0;
          if (ccode.freevars.length > 0) {
            flags |= 8;
            for (const fv of ccode.freevars) b.emit(OP.LOAD_CLOSURE, fv, st.line);
            b.emit(OP.BUILD_TUPLE, ccode.freevars.length, st.line);
          }
          b.loadConst(ccode, st.line);
          b.loadConst(st.name, st.line);
          b.emit(OP.MAKE_FUNCTION, flags, st.line);
          b.loadConst(st.name, st.line);
          for (const base of st.bases) compileExpr(base);
          const kwNames = [];
          for (const kw of st.keywords) {
            kwNames.push(kw.arg);
            compileExpr(kw.value);
          }
          b.emit(OP.CALL_FUNCTION, { pos: 2 + st.bases.length, kw: kwNames }, st.line);
          for (let i = st.decorators.length - 1; i >= 0; i--) {
            b.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, st.line);
          }
          b.emitStore(st.name, st.line);
          break;
        }
      }
    };

    const compileCompBody = (compType, ex, generators, idx, emitElem) => {
      if (idx >= generators.length) {
        emitElem();
        return;
      }
      const g = generators[idx];
      if (idx === 0) {
        b.emitLoad('.0', ex.line);
      } else {
        compileExpr(g.iter);
        b.emit(OP.GET_ITER, null, ex.line);
      }
      const loopStart = b.pc;
      const exitJmp = b.emit(OP.FOR_ITER, 0, ex.line);
      compileTarget(g.target, ex.line);
      const skipJumps = [];
      for (const cond of g.ifs) {
        compileExpr(cond);
        skipJumps.push(b.emit(OP.POP_JUMP_IF_FALSE, 0, ex.line));
      }
      compileCompBody(compType, ex, generators, idx + 1, emitElem);
      for (const sj of skipJumps) b.patchJump(sj);
      b.emit(OP.JUMP, loopStart, ex.line);
      b.patchJump(exitJmp);
    };

    const compileCompScope = (ex) => {
      const cscope = scopes.get(ex);
      const cb = new CodeBuilder(cscope);
      cb.paramNames = ['.0'];
      cb.argcount = 1;
      const origB = b;

      // Temporarily compile comprehension using child builder
      const ccode = (() => {
        const subEmit = (fn) => fn();
        return compileSubComp(cscope, ex);
      })();

      // Evaluate outermost iterable in enclosing scope and pass as `.0`
      let flags = 0;
      if (ccode.freevars.length > 0) {
        flags |= 8;
        for (const fv of ccode.freevars) origB.emit(OP.LOAD_CLOSURE, fv, ex.line);
        origB.emit(OP.BUILD_TUPLE, ccode.freevars.length, ex.line);
      }
      origB.loadConst(ccode, ex.line);
      origB.loadConst(ccode.name, ex.line);
      origB.emit(OP.MAKE_FUNCTION, flags, ex.line);
      compileExpr(ex.generators[0].iter);
      origB.emit(OP.GET_ITER, null, ex.line);
      origB.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, ex.line);
      void subEmit;
    };

    const compileSubComp = (cscope, ex) => {
      const cb = new CodeBuilder(cscope);
      cb.paramNames = ['.0'];
      cb.argcount = 1;

      const compTarget = (target, line) => {
        if (target.type === 'Name') cb.emitStore(target.id, line);
        else if (target.type === 'Tuple' || target.type === 'List') {
          const starIdx = target.elts.findIndex((e) => e.type === 'Starred');
          if (starIdx === -1) {
            cb.emit(OP.UNPACK_SEQUENCE, target.elts.length, line);
            for (const e of target.elts) compTarget(e, line);
          } else {
            cb.emit(OP.UNPACK_EX, [starIdx, target.elts.length - starIdx - 1], line);
            for (const e of target.elts) compTarget(e.type === 'Starred' ? e.value : e, line);
          }
        }
      };

      // Use a temporary helper that delegates expression compilation to `cb`
      const runWithBuilder = (expr, targetBuilder) => {
        const saved = activeB;
        activeB = targetBuilder;
        compileExprActive(expr);
        activeB = saved;
      };

      if (ex.type === 'ListComp') cb.emit(OP.BUILD_LIST, 0, ex.line);
      else if (ex.type === 'SetComp') cb.emit(OP.BUILD_SET, 0, ex.line);
      else if (ex.type === 'DictComp') cb.emit(OP.BUILD_MAP, 0, ex.line);

      const rec = (idx) => {
        if (idx >= ex.generators.length) {
          if (ex.type === 'ListComp') {
            runWithBuilder(ex.elt, cb);
            cb.emit(OP.LIST_APPEND, idx, ex.line);
          } else if (ex.type === 'SetComp') {
            runWithBuilder(ex.elt, cb);
            cb.emit(OP.SET_ADD, idx, ex.line);
          } else if (ex.type === 'DictComp') {
            runWithBuilder(ex.key, cb);
            runWithBuilder(ex.value, cb);
            cb.emit(OP.MAP_ADD, idx, ex.line);
          } else {
            runWithBuilder(ex.elt, cb);
            cb.emit(OP.YIELD_VALUE, null, ex.line);
            cb.emit(OP.POP_TOP, null, ex.line);
          }
          return;
        }
        const g = ex.generators[idx];
        if (idx === 0) cb.emitLoad('.0', ex.line);
        else {
          runWithBuilder(g.iter, cb);
          cb.emit(OP.GET_ITER, null, ex.line);
        }
        const loopStart = cb.pc;
        const exitJmp = cb.emit(OP.FOR_ITER, 0, ex.line);
        compTarget(g.target, ex.line);
        const skips = [];
        for (const c of g.ifs) {
          runWithBuilder(c, cb);
          skips.push(cb.emit(OP.POP_JUMP_IF_FALSE, 0, ex.line));
        }
        rec(idx + 1);
        for (const sj of skips) cb.patchJump(sj);
        cb.emit(OP.JUMP, loopStart, ex.line);
        cb.patchJump(exitJmp);
      };
      rec(0);
      if (ex.type === 'GenExp') cb.loadConst(null, ex.line);
      cb.emit(OP.RETURN_VALUE, null, ex.line);
      return cb.build();
    };

    let activeB = b;
    const compileExpr = (ex) => compileExprActive(ex);

    const compileExprActive = (ex) => {
      const cb = activeB;
      cb.currentLine = ex.line || cb.currentLine;
      switch (ex.type) {
        case 'Constant':
          cb.loadConst(ex.value, ex.line);
          break;
        case 'Name':
          cb.emitLoad(ex.id, ex.line);
          break;
        case 'Attribute':
          compileExprActive(ex.value);
          cb.emit(OP.LOAD_ATTR, ex.attr, ex.line);
          break;
        case 'Subscript':
          compileExprActive(ex.value);
          compileExprActive(ex.slice);
          cb.emit(OP.LOAD_SUBSCR, null, ex.line);
          break;
        case 'Slice':
          if (ex.lower) compileExprActive(ex.lower); else cb.loadConst(null, ex.line);
          if (ex.upper) compileExprActive(ex.upper); else cb.loadConst(null, ex.line);
          if (ex.step) compileExprActive(ex.step); else cb.loadConst(null, ex.line);
          cb.emit(OP.BUILD_SLICE, 3, ex.line);
          break;
        case 'UnaryOp':
          compileExprActive(ex.operand);
          cb.emit(OP.UNARY_OP, ex.op, ex.line);
          break;
        case 'BinOp':
          compileExprActive(ex.left);
          compileExprActive(ex.right);
          cb.emit(OP.BINARY_OP, ex.op, ex.line);
          break;
        case 'BoolOp': {
          const endJumps = [];
          for (let i = 0; i < ex.values.length - 1; i++) {
            compileExprActive(ex.values[i]);
            endJumps.push(cb.emit(ex.op === 'and' ? OP.JUMP_IF_FALSE_OR_POP : OP.JUMP_IF_TRUE_OR_POP, 0, ex.line));
          }
          compileExprActive(ex.values[ex.values.length - 1]);
          for (const j of endJumps) cb.patchJump(j);
          break;
        }
        case 'Compare': {
          if (ex.ops.length === 1) {
            compileExprActive(ex.left);
            compileExprActive(ex.comparators[0]);
            cb.emit(OP.COMPARE_OP, ex.ops[0], ex.line);
          } else {
            compileExprActive(ex.left);
            const failJumps = [];
            for (let i = 0; i < ex.ops.length; i++) {
              compileExprActive(ex.comparators[i]);
              if (i < ex.ops.length - 1) {
                cb.emit(OP.DUP_TOP, null, ex.line);
                cb.emit(OP.ROT_THREE, null, ex.line);
                cb.emit(OP.COMPARE_OP, ex.ops[i], ex.line);
                failJumps.push(cb.emit(OP.JUMP_IF_FALSE_OR_POP, 0, ex.line));
              } else {
                cb.emit(OP.COMPARE_OP, ex.ops[i], ex.line);
              }
            }
            const okJmp = cb.emit(OP.JUMP, 0, ex.line);
            for (const fj of failJumps) cb.patchJump(fj);
            cb.emit(OP.ROT_TWO, null, ex.line);
            cb.emit(OP.POP_TOP, null, ex.line);
            cb.patchJump(okJmp);
          }
          break;
        }
        case 'IfExp': {
          compileExprActive(ex.test);
          const elseJmp = cb.emit(OP.POP_JUMP_IF_FALSE, 0, ex.line);
          compileExprActive(ex.body);
          const endJmp = cb.emit(OP.JUMP, 0, ex.line);
          cb.patchJump(elseJmp);
          compileExprActive(ex.orelse);
          cb.patchJump(endJmp);
          break;
        }
        case 'NamedExpr':
          compileExprActive(ex.value);
          cb.emit(OP.DUP_TOP, null, ex.line);
          cb.emitStore(ex.target.id, ex.line);
          break;
        case 'List': {
          const hasStar = ex.elts.some((e) => e.type === 'Starred');
          if (!hasStar) {
            for (const e of ex.elts) compileExprActive(e);
            cb.emit(OP.BUILD_LIST, ex.elts.length, ex.line);
          } else {
            cb.emit(OP.BUILD_LIST, 0, ex.line);
            for (const e of ex.elts) {
              if (e.type === 'Starred') {
                compileExprActive(e.value);
                cb.emit(OP.LIST_EXTEND, 0, ex.line);
              } else {
                compileExprActive(e);
                cb.emit(OP.LIST_APPEND, 0, ex.line);
              }
            }
          }
          break;
        }
        case 'Tuple': {
          const hasStar = ex.elts.some((e) => e.type === 'Starred');
          if (!hasStar) {
            for (const e of ex.elts) compileExprActive(e);
            cb.emit(OP.BUILD_TUPLE, ex.elts.length, ex.line);
          } else {
            cb.emit(OP.BUILD_LIST, 0, ex.line);
            for (const e of ex.elts) {
              if (e.type === 'Starred') {
                compileExprActive(e.value);
                cb.emit(OP.LIST_EXTEND, 0, ex.line);
              } else {
                compileExprActive(e);
                cb.emit(OP.LIST_APPEND, 0, ex.line);
              }
            }
            cb.emitLoad('tuple', ex.line);
            cb.emit(OP.ROT_TWO, null, ex.line);
            cb.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, ex.line);
          }
          break;
        }
        case 'Set': {
          const hasStar = ex.elts.some((e) => e.type === 'Starred');
          if (!hasStar) {
            for (const e of ex.elts) compileExprActive(e);
            cb.emit(OP.BUILD_SET, ex.elts.length, ex.line);
          } else {
            cb.emit(OP.BUILD_SET, 0, ex.line);
            for (const e of ex.elts) {
              if (e.type === 'Starred') {
                compileExprActive(e.value);
                cb.emit(OP.SET_UPDATE, 0, ex.line);
              } else {
                compileExprActive(e);
                cb.emit(OP.SET_ADD, 0, ex.line);
              }
            }
          }
          break;
        }
        case 'Dict': {
          const hasUnpack = ex.keys.some((k) => k === null);
          if (!hasUnpack) {
            for (let i = 0; i < ex.keys.length; i++) {
              compileExprActive(ex.keys[i]);
              compileExprActive(ex.values[i]);
            }
            cb.emit(OP.BUILD_MAP, ex.keys.length, ex.line);
          } else {
            cb.emit(OP.BUILD_MAP, 0, ex.line);
            for (let i = 0; i < ex.keys.length; i++) {
              if (ex.keys[i] === null) {
                compileExprActive(ex.values[i]);
                cb.emit(OP.DICT_UPDATE, 0, ex.line);
              } else {
                compileExprActive(ex.keys[i]);
                compileExprActive(ex.values[i]);
                cb.emit(OP.MAP_ADD, 0, ex.line);
              }
            }
          }
          break;
        }
        case 'Call': {
          const hasStar = ex.args.some((a) => a.type === 'Starred');
          const hasDStar = ex.keywords.some((k) => k.arg === null);
          compileExprActive(ex.func);
          if (!hasStar && !hasDStar) {
            for (const a of ex.args) compileExprActive(a);
            const kwNames = [];
            for (const k of ex.keywords) {
              kwNames.push(k.arg);
              compileExprActive(k.value);
            }
            cb.emit(OP.CALL_FUNCTION, { pos: ex.args.length, kw: kwNames }, ex.line);
          } else {
            // Build positional list
            cb.emit(OP.BUILD_LIST, 0, ex.line);
            for (const a of ex.args) {
              if (a.type === 'Starred') {
                compileExprActive(a.value);
                cb.emit(OP.LIST_EXTEND, 0, ex.line);
              } else {
                compileExprActive(a);
                cb.emit(OP.LIST_APPEND, 0, ex.line);
              }
            }
            // Build kwargs dict
            cb.emit(OP.BUILD_MAP, 0, ex.line);
            for (const k of ex.keywords) {
              if (k.arg === null) {
                compileExprActive(k.value);
                cb.emit(OP.DICT_UPDATE, 0, ex.line);
              } else {
                cb.loadConst(k.arg, ex.line);
                compileExprActive(k.value);
                cb.emit(OP.MAP_ADD, 0, ex.line);
              }
            }
            cb.emit(OP.CALL_FUNCTION_EX, null, ex.line);
          }
          break;
        }
        case 'Lambda': {
          const lscope = scopes.get(ex);
          const lcode = compileCode(lscope, [{ type: 'Return', value: ex.body, line: ex.line }], ex);
          const posDefaults = ex.params.filter((p) => !p.kwonly && p.default !== null).map((p) => p.default);
          const kwDefaults = ex.params.filter((p) => p.kwonly && p.default !== null);
          let flags = 0;
          if (posDefaults.length > 0) {
            flags |= 1;
            for (const d of posDefaults) compileExprActive(d);
            cb.emit(OP.BUILD_TUPLE, posDefaults.length, ex.line);
          }
          if (kwDefaults.length > 0) {
            flags |= 2;
            for (const p of kwDefaults) {
              cb.loadConst(p.name, ex.line);
              compileExprActive(p.default);
            }
            cb.emit(OP.BUILD_MAP, kwDefaults.length, ex.line);
          }
          if (lcode.freevars.length > 0) {
            flags |= 8;
            for (const fv of lcode.freevars) cb.emit(OP.LOAD_CLOSURE, fv, ex.line);
            cb.emit(OP.BUILD_TUPLE, lcode.freevars.length, ex.line);
          }
          cb.loadConst(lcode, ex.line);
          cb.loadConst('<lambda>', ex.line);
          cb.emit(OP.MAKE_FUNCTION, flags, ex.line);
          break;
        }
        case 'ListComp':
        case 'SetComp':
        case 'DictComp':
        case 'GenExp': {
          const cscope = scopes.get(ex);
          const ccode = compileSubComp(cscope, ex);
          let flags = 0;
          if (ccode.freevars.length > 0) {
            flags |= 8;
            for (const fv of ccode.freevars) cb.emit(OP.LOAD_CLOSURE, fv, ex.line);
            cb.emit(OP.BUILD_TUPLE, ccode.freevars.length, ex.line);
          }
          cb.loadConst(ccode, ex.line);
          cb.loadConst(ccode.name, ex.line);
          cb.emit(OP.MAKE_FUNCTION, flags, ex.line);
          compileExprActive(ex.generators[0].iter);
          cb.emit(OP.GET_ITER, null, ex.line);
          cb.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, ex.line);
          break;
        }
        case 'Yield':
          if (ex.value) compileExprActive(ex.value);
          else cb.loadConst(null, ex.line);
          cb.emit(OP.YIELD_VALUE, null, ex.line);
          break;
        case 'YieldFrom':
          compileExprActive(ex.value);
          cb.emit(OP.GET_ITER, null, ex.line);
          cb.emit(OP.YIELD_FROM, null, ex.line);
          break;
        case 'JoinedStr':
          for (const v of ex.values) compileExprActive(v);
          cb.emit(OP.BUILD_STRING, ex.values.length, ex.line);
          break;
        case 'FormattedValue': {
          compileExprActive(ex.value);
          const hasSpec = ex.formatSpec !== null;
          if (hasSpec) compileExprActive(ex.formatSpec);
          cb.emit(OP.FORMAT_VALUE, { conv: ex.conversion, hasSpec }, ex.line);
          break;
        }
      }
    };

    void compileCompBody;
    void compileCompScope;

    compileStmts(bodyStmts);
    if (scope.kind === 'class' && scope.needsClassCell) {
      b.emit(OP.LOAD_CLOSURE, '__class__', b.currentLine);
      b.emit(OP.RETURN_VALUE, null, b.currentLine);
    } else {
      b.loadConst(null, b.currentLine);
      b.emit(OP.RETURN_VALUE, null, b.currentLine);
    }
    return b.build();
  }

  return compileCode(scopes.get(moduleAst), moduleAst.body, null);
}
