// Recursive-descent Python 3 parser -> AST

import { tokenize } from './lexer.js';
import { pyErr } from './bigint_ops.js';

export function parse(source) {
  const tokens = tokenize(source);
  let pos = 0;

  const peek = (off = 0) => tokens[pos + off] || tokens[tokens.length - 1];
  const at = (type, value = undefined) => {
    const t = peek();
    if (t.type !== type) return false;
    return value === undefined ? true : t.value === value;
  };
  const eat = (type, value = undefined) => {
    const t = peek();
    if (!at(type, value)) {
      const expected = value !== undefined ? `'${value}'` : type;
      const got = t.type === 'EOF' ? '파일 끝(EOF)' : `'${t.value}'`;
      const e = pyErr('SyntaxError', `expected ${expected}, got ${got}`);
      e.line = t.line;
      throw e;
    }
    pos++;
    return t;
  };
  const match = (type, value = undefined) => {
    if (at(type, value)) { pos++; return tokens[pos - 1]; }
    return null;
  };
  const synErr = (msg, tok = peek()) => {
    const e = pyErr('SyntaxError', msg);
    e.line = tok.line;
    throw e;
  };

  function parseModule() {
    const body = [];
    while (!at('EOF')) {
      if (match('NEWLINE')) continue;
      body.push(...parseStmt());
    }
    return { type: 'Module', body, line: 1 };
  }

  function parseSuite() {
    if (match('NEWLINE')) {
      if (!at('INDENT')) {
        const e = pyErr('IndentationError', 'expected an indented block');
        e.line = peek().line;
        throw e;
      }
      eat('INDENT');
      const body = [];
      while (!at('DEDENT') && !at('EOF')) {
        if (match('NEWLINE')) continue;
        body.push(...parseStmt());
      }
      eat('DEDENT');
      return body;
    }
    return parseSimpleStmts();
  }

  function parseStmt() {
    const t = peek();
    if (t.type === 'OP' && t.value === '@') return [parseDecorated()];
    if (t.type === 'KW') {
      switch (t.value) {
        case 'if': return [parseIf()];
        case 'while': return [parseWhile()];
        case 'for': return [parseFor()];
        case 'def': return [parseFuncDef([])];
        case 'class': return [parseClassDef([])];
        case 'try': return [parseTry()];
        case 'with': return [parseWith()];
        case 'async':
          synErr('async/await 문법은 이 학습 실행기에서 지원하지 않아요', t);
      }
    }
    return parseSimpleStmts();
  }

  function parseSimpleStmts() {
    const stmts = [];
    stmts.push(parseSimpleStmt());
    while (match('OP', ';')) {
      if (at('NEWLINE') || at('EOF')) break;
      stmts.push(parseSimpleStmt());
    }
    if (!at('EOF') && !at('DEDENT')) eat('NEWLINE');
    return stmts;
  }

  function parseSimpleStmt() {
    const t = peek();
    if (t.type === 'KW') {
      switch (t.value) {
        case 'pass': eat('KW', 'pass'); return { type: 'Pass', line: t.line };
        case 'break': eat('KW', 'break'); return { type: 'Break', line: t.line };
        case 'continue': eat('KW', 'continue'); return { type: 'Continue', line: t.line };
        case 'return': {
          eat('KW', 'return');
          if (at('NEWLINE') || at('OP', ';') || at('EOF')) {
            return { type: 'Return', value: null, line: t.line };
          }
          return { type: 'Return', value: parseStarExpressions(), line: t.line };
        }
        case 'raise': {
          eat('KW', 'raise');
          if (at('NEWLINE') || at('OP', ';') || at('EOF')) {
            return { type: 'Raise', exc: null, cause: null, line: t.line };
          }
          const exc = parseExpr();
          let cause = null;
          if (match('KW', 'from')) cause = parseExpr();
          return { type: 'Raise', exc, cause, line: t.line };
        }
        case 'assert': {
          eat('KW', 'assert');
          const test = parseExpr();
          let msg = null;
          if (match('OP', ',')) msg = parseExpr();
          return { type: 'Assert', test, msg, line: t.line };
        }
        case 'del': {
          eat('KW', 'del');
          const targets = parseDelTargets();
          return { type: 'Delete', targets, line: t.line };
        }
        case 'global': {
          eat('KW', 'global');
          const names = [eat('NAME').value];
          while (match('OP', ',')) names.push(eat('NAME').value);
          return { type: 'Global', names, line: t.line };
        }
        case 'nonlocal': {
          eat('KW', 'nonlocal');
          const names = [eat('NAME').value];
          while (match('OP', ',')) names.push(eat('NAME').value);
          return { type: 'Nonlocal', names, line: t.line };
        }
        case 'import': return parseImport();
        case 'from': return parseFromImport();
        case 'yield': {
          const expr = parseYieldExpr();
          return { type: 'ExprStmt', value: expr, line: t.line };
        }
      }
    }

    const lhs = parseStarExpressions();
    // Augmented assignment
    const augOps = ['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>=', '@='];
    if (at('OP') && augOps.includes(peek().value)) {
      const op = eat('OP').value.slice(0, -1);
      let rhs;
      if (at('KW', 'yield')) rhs = parseYieldExpr();
      else rhs = parseStarExpressions();
      return { type: 'AugAssign', target: lhs, op, value: rhs, line: t.line };
    }
    // Type annotation `x: int = 3` or `x: int`
    if (match('OP', ':')) {
      const ann = parseExpr();
      let value = null;
      if (match('OP', '=')) {
        value = at('KW', 'yield') ? parseYieldExpr() : parseStarExpressions();
      }
      return { type: 'AnnAssign', target: lhs, annotation: ann, value, line: t.line };
    }
    // Assignment `a = b = c`
    if (at('OP', '=')) {
      const targets = [lhs];
      while (match('OP', '=')) {
        if (at('KW', 'yield')) {
          const val = parseYieldExpr();
          return { type: 'Assign', targets, value: val, line: t.line };
        }
        targets.push(parseStarExpressions());
      }
      const value = targets.pop();
      return { type: 'Assign', targets, value, line: t.line };
    }
    return { type: 'ExprStmt', value: lhs, line: t.line };
  }

  function parseDelTargets() {
    const targets = [parseExpr()];
    while (match('OP', ',')) {
      if (at('NEWLINE') || at('OP', ';') || at('EOF')) break;
      targets.push(parseExpr());
    }
    return targets;
  }

  function parseDottedName() {
    const parts = [eat('NAME').value];
    while (match('OP', '.')) parts.push(eat('NAME').value);
    return parts.join('.');
  }

  function parseImport() {
    const tok = eat('KW', 'import');
    const names = [];
    do {
      const name = parseDottedName();
      let asname = null;
      if (match('KW', 'as')) asname = eat('NAME').value;
      names.push({ name, asname });
    } while (match('OP', ','));
    return { type: 'Import', names, line: tok.line };
  }

  function parseFromImport() {
    const tok = eat('KW', 'from');
    let level = 0;
    while (match('OP', '.')) level++;
    while (match('OP', '...')) level += 3;
    let mod = '';
    if (at('NAME')) mod = parseDottedName();
    eat('KW', 'import');
    const names = [];
    if (match('OP', '*')) {
      names.push({ name: '*', asname: null });
    } else if (match('OP', '(')) {
      while (!at('OP', ')')) {
        const name = eat('NAME').value;
        let asname = null;
        if (match('KW', 'as')) asname = eat('NAME').value;
        names.push({ name, asname });
        if (!match('OP', ',')) break;
      }
      eat('OP', ')');
    } else {
      do {
        const name = eat('NAME').value;
        let asname = null;
        if (match('KW', 'as')) asname = eat('NAME').value;
        names.push({ name, asname });
      } while (match('OP', ','));
    }
    return { type: 'ImportFrom', module: mod, level, names, line: tok.line };
  }

  function parseDecorated() {
    const decorators = [];
    while (match('OP', '@')) {
      decorators.push(parseExpr());
      eat('NEWLINE');
    }
    if (at('KW', 'def')) return parseFuncDef(decorators);
    if (at('KW', 'class')) return parseClassDef(decorators);
    synErr('데코레이터(@)는 def 또는 class 위에만 붙일 수 있어요');
  }

  function parseParams(endTokType, endTokVal) {
    const params = [];
    let seenStar = false;
    let seenKwOnly = false;
    let posOnlyCount = 0;
    let vararg = null;
    let kwarg = null;

    while (!at(endTokType, endTokVal)) {
      if (match('OP', '/')) {
        posOnlyCount = params.length;
        if (!match('OP', ',')) break;
        continue;
      }
      if (match('OP', '**')) {
        const name = eat('NAME').value;
        if (match('OP', ':')) parseExpr(); // skip annotation
        kwarg = name;
        match('OP', ',');
        break;
      }
      if (match('OP', '*')) {
        seenStar = true;
        if (at('NAME')) {
          vararg = eat('NAME').value;
          if (match('OP', ':')) parseExpr();
        } else {
          seenKwOnly = true;
        }
        if (!match('OP', ',')) break;
        seenKwOnly = true;
        continue;
      }
      const nameTok = eat('NAME');
      let annotation = null;
      if (endTokVal !== ':' && match('OP', ':')) {
        annotation = parseExpr();
      }
      let defVal = null;
      if (match('OP', '=')) {
        defVal = parseExpr();
      }
      params.push({ name: nameTok.value, default: defVal, kwonly: seenKwOnly || (seenStar && !vararg) || seenStar });
      if (!match('OP', ',')) break;
    }
    // Wait: mark kwonly strictly for params appearing after `*` or `*args`
    let afterStar = false;
    for (const p of params) {
      if (p.kwonly) afterStar = true;
      p.kwonly = afterStar;
    }
    return { params, vararg, kwarg, posOnlyCount };
  }

  function parseFuncDef(decorators) {
    const tok = eat('KW', 'def');
    const name = eat('NAME').value;
    eat('OP', '(');
    const sig = parseParams('OP', ')');
    eat('OP', ')');
    if (match('OP', '->')) parseExpr(); // skip return annotation
    eat('OP', ':');
    const body = parseSuite();
    return { type: 'FunctionDef', name, ...sig, body, decorators, line: tok.line };
  }

  function parseClassDef(decorators) {
    const tok = eat('KW', 'class');
    const name = eat('NAME').value;
    const bases = [];
    const keywords = [];
    if (match('OP', '(')) {
      while (!at('OP', ')')) {
        if (at('NAME') && peek(1).type === 'OP' && peek(1).value === '=') {
          const kw = eat('NAME').value;
          eat('OP', '=');
          keywords.push({ arg: kw, value: parseExpr() });
        } else {
          bases.push(parseExpr());
        }
        if (!match('OP', ',')) break;
      }
      eat('OP', ')');
    }
    eat('OP', ':');
    const body = parseSuite();
    return { type: 'ClassDef', name, bases, keywords, body, decorators, line: tok.line };
  }

  function parseIf() {
    const tok = eat('KW', 'if');
    const test = parseExpr();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (at('KW', 'elif')) {
      orelse = [parseElif()];
    } else if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'If', test, body, orelse, line: tok.line };
  }

  function parseElif() {
    const tok = eat('KW', 'elif');
    const test = parseExpr();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (at('KW', 'elif')) {
      orelse = [parseElif()];
    } else if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'If', test, body, orelse, line: tok.line };
  }

  function parseWhile() {
    const tok = eat('KW', 'while');
    const test = parseExpr();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'While', test, body, orelse, line: tok.line };
  }

  function parseFor() {
    const tok = eat('KW', 'for');
    const target = parseForTarget();
    eat('KW', 'in');
    const iter = parseStarExpressions();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'For', target, iter, body, orelse, line: tok.line };
  }

  function parseForTarget() {
    const elts = [parseStarTargetAtom()];
    let isTuple = false;
    while (match('OP', ',')) {
      isTuple = true;
      if (at('KW', 'in')) break;
      elts.push(parseStarTargetAtom());
    }
    if (!isTuple) return elts[0];
    return { type: 'Tuple', elts, line: elts[0].line };
  }

  function parseStarTargetAtom() {
    if (match('OP', '*')) {
      const value = parsePrimary();
      return { type: 'Starred', value, line: value.line };
    }
    return parsePrimary();
  }

  function parseWith() {
    const tok = eat('KW', 'with');
    const items = [];
    do {
      const contextExpr = parseExpr();
      let optionalVar = null;
      if (match('KW', 'as')) optionalVar = parseExpr();
      items.push({ contextExpr, optionalVar });
    } while (match('OP', ','));
    eat('OP', ':');
    const body = parseSuite();
    return { type: 'With', items, body, line: tok.line };
  }

  function parseTry() {
    const tok = eat('KW', 'try');
    eat('OP', ':');
    const body = parseSuite();
    const handlers = [];
    let orelse = [];
    let finalbody = [];
    while (at('KW', 'except')) {
      const etok = eat('KW', 'except');
      let excType = null;
      let excName = null;
      if (!at('OP', ':')) {
        excType = parseExpr();
        if (match('KW', 'as')) excName = eat('NAME').value;
      }
      eat('OP', ':');
      const hbody = parseSuite();
      handlers.push({ type: excType, name: excName, body: hbody, line: etok.line });
    }
    if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    if (match('KW', 'finally')) {
      eat('OP', ':');
      finalbody = parseSuite();
    }
    if (handlers.length === 0 && finalbody.length === 0) {
      synErr('try 블록 뒤에는 except 또는 finally가 있어야 해요', tok);
    }
    return { type: 'Try', body, handlers, orelse, finalbody, line: tok.line };
  }

  function parseYieldExpr() {
    const tok = eat('KW', 'yield');
    if (match('KW', 'from')) {
      const value = parseExpr();
      return { type: 'YieldFrom', value, line: tok.line };
    }
    if (at('NEWLINE') || at('OP', ';') || at('OP', ')') || at('OP', ']') || at('OP', '}') || at('EOF')) {
      return { type: 'Yield', value: null, line: tok.line };
    }
    return { type: 'Yield', value: parseStarExpressions(), line: tok.line };
  }

  function parseStarExpressions() {
    const first = parseStarExpr();
    if (!at('OP', ',')) return first;
    const elts = [first];
    while (match('OP', ',')) {
      if (at('NEWLINE') || at('OP', ';') || at('OP', '=') || at('OP', ':') || at('EOF') ||
          (at('OP') && ['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>='].includes(peek().value))) {
        break;
      }
      elts.push(parseStarExpr());
    }
    return { type: 'Tuple', elts, line: first.line };
  }

  function parseStarExpr() {
    if (at('OP', '*')) {
      const tok = eat('OP', '*');
      return { type: 'Starred', value: parseOr(), line: tok.line };
    }
    return parseExpr();
  }

  function parseExpr() {
    // Named expression (walrus `:=`) when NAME := expr
    if (at('NAME') && peek(1).type === 'OP' && peek(1).value === ':=') {
      const nameTok = eat('NAME');
      eat('OP', ':=');
      const value = parseExpr();
      return { type: 'NamedExpr', target: { type: 'Name', id: nameTok.value, line: nameTok.line }, value, line: nameTok.line };
    }
    return parseConditional();
  }

  function parseConditional() {
    if (at('KW', 'lambda')) return parseLambda();
    const expr = parseOr();
    if (match('KW', 'if')) {
      const test = parseOr();
      eat('KW', 'else');
      const orelse = parseConditional();
      return { type: 'IfExp', test, body: expr, orelse, line: expr.line };
    }
    return expr;
  }

  function parseLambda() {
    const tok = eat('KW', 'lambda');
    const sig = parseParams('OP', ':');
    eat('OP', ':');
    const body = parseConditional();
    return { type: 'Lambda', ...sig, body, line: tok.line };
  }

  function parseOr() {
    let left = parseAnd();
    if (!at('KW', 'or')) return left;
    const values = [left];
    while (match('KW', 'or')) values.push(parseAnd());
    return { type: 'BoolOp', op: 'or', values, line: left.line };
  }

  function parseAnd() {
    let left = parseNot();
    if (!at('KW', 'and')) return left;
    const values = [left];
    while (match('KW', 'and')) values.push(parseNot());
    return { type: 'BoolOp', op: 'and', values, line: left.line };
  }

  function parseNot() {
    if (at('KW', 'not')) {
      const tok = eat('KW', 'not');
      return { type: 'UnaryOp', op: 'not', operand: parseNot(), line: tok.line };
    }
    return parseCompare();
  }

  function parseCompare() {
    const left = parseBitOr();
    const ops = [];
    const comparators = [];
    while (true) {
      const t = peek();
      let op = null;
      if (t.type === 'OP' && (t.value === '==' || t.value === '!=' || t.value === '<' || t.value === '<=' || t.value === '>' || t.value === '>=')) {
        op = t.value;
        pos++;
      } else if (t.type === 'KW' && t.value === 'in') {
        op = 'in';
        pos++;
      } else if (t.type === 'KW' && t.value === 'not' && peek(1).type === 'KW' && peek(1).value === 'in') {
        op = 'not in';
        pos += 2;
      } else if (t.type === 'KW' && t.value === 'is') {
        pos++;
        if (match('KW', 'not')) op = 'is not';
        else op = 'is';
      } else {
        break;
      }
      ops.push(op);
      comparators.push(parseBitOr());
    }
    if (ops.length === 0) return left;
    return { type: 'Compare', left, ops, comparators, line: left.line };
  }

  function parseBitOr() {
    let left = parseBitXor();
    while (match('OP', '|')) left = { type: 'BinOp', op: '|', left, right: parseBitXor(), line: left.line };
    return left;
  }

  function parseBitXor() {
    let left = parseBitAnd();
    while (match('OP', '^')) left = { type: 'BinOp', op: '^', left, right: parseBitAnd(), line: left.line };
    return left;
  }

  function parseBitAnd() {
    let left = parseShift();
    while (match('OP', '&')) left = { type: 'BinOp', op: '&', left, right: parseShift(), line: left.line };
    return left;
  }

  function parseShift() {
    let left = parseAdd();
    while (at('OP', '<<') || at('OP', '>>')) {
      const op = eat('OP').value;
      left = { type: 'BinOp', op, left, right: parseAdd(), line: left.line };
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (at('OP', '+') || at('OP', '-')) {
      const op = eat('OP').value;
      left = { type: 'BinOp', op, left, right: parseMul(), line: left.line };
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (at('OP', '*') || at('OP', '/') || at('OP', '//') || at('OP', '%') || at('OP', '@')) {
      const op = eat('OP').value;
      left = { type: 'BinOp', op, left, right: parseUnary(), line: left.line };
    }
    return left;
  }

  function parseUnary() {
    if (at('OP', '+') || at('OP', '-') || at('OP', '~')) {
      const tok = eat('OP');
      return { type: 'UnaryOp', op: tok.value, operand: parseUnary(), line: tok.line };
    }
    return parsePow();
  }

  function parsePow() {
    const base = parsePrimary();
    if (match('OP', '**')) {
      const exp = parseUnary(); // right-associative, binds looser than unary on RHS
      return { type: 'BinOp', op: '**', left: base, right: exp, line: base.line };
    }
    return base;
  }

  function parsePrimary() {
    let node = parseAtom();
    while (true) {
      if (match('OP', '.')) {
        const attr = eat('NAME').value;
        node = { type: 'Attribute', value: node, attr, line: node.line };
      } else if (match('OP', '(')) {
        const args = [];
        const keywords = [];
        let isGenArg = false;
        while (!at('OP', ')')) {
          if (match('OP', '**')) {
            keywords.push({ arg: null, value: parseExpr() });
          } else if (match('OP', '*')) {
            args.push({ type: 'Starred', value: parseExpr(), line: peek().line });
          } else if (at('NAME') && peek(1).type === 'OP' && peek(1).value === '=') {
            const kw = eat('NAME').value;
            eat('OP', '=');
            keywords.push({ arg: kw, value: parseExpr() });
          } else {
            const e = parseExpr();
            if (at('KW', 'for')) {
              const gens = parseCompClauses();
              args.push({ type: 'GenExp', elt: e, generators: gens, line: e.line });
              isGenArg = true;
            } else {
              args.push(e);
            }
          }
          if (!match('OP', ',')) break;
        }
        eat('OP', ')');
        if (isGenArg && args.length > 1 && keywords.length > 0) {
          // valid in Python only if genexp is parenthesized, ignore strict check for simplicity
        }
        node = { type: 'Call', func: node, args, keywords, line: node.line };
      } else if (match('OP', '[')) {
        const slice = parseSubscriptSlice();
        eat('OP', ']');
        node = { type: 'Subscript', value: node, slice, line: node.line };
      } else {
        break;
      }
    }
    return node;
  }

  function parseSubscriptSlice() {
    const first = parseSingleSlice();
    if (!at('OP', ',')) return first;
    const elts = [first];
    while (match('OP', ',')) {
      if (at('OP', ']')) break;
      elts.push(parseSingleSlice());
    }
    return { type: 'Tuple', elts, line: first.line };
  }

  function parseSingleSlice() {
    let lower = null;
    let upper = null;
    let step = null;
    const line = peek().line;
    if (!at('OP', ':')) {
      lower = parseExpr();
      if (!at('OP', ':')) return lower;
    }
    eat('OP', ':');
    if (!at('OP', ':') && !at('OP', ',') && !at('OP', ']')) {
      upper = parseExpr();
    }
    if (match('OP', ':')) {
      if (!at('OP', ',') && !at('OP', ']')) {
        step = parseExpr();
      }
    }
    return { type: 'Slice', lower, upper, step, line };
  }

  function parseCompClauses() {
    const clauses = [];
    while (match('KW', 'for')) {
      const target = parseForTarget();
      eat('KW', 'in');
      const iter = parseOr();
      const ifs = [];
      while (match('KW', 'if')) {
        ifs.push(parseOr());
      }
      clauses.push({ target, iter, ifs });
    }
    return clauses;
  }

  function buildFStringNode(tok) {
    const values = [];
    for (const part of tok.parts) {
      if (part.kind === 'lit') {
        values.push({ type: 'Constant', value: part.value, line: tok.line });
      } else {
        if (part.debugText !== null) {
          values.push({ type: 'Constant', value: part.debugText, line: part.line });
        }
        let exprAst;
        try {
          const innerMod = parse(part.exprSrc);
          if (innerMod.body.length === 1 && innerMod.body[0].type === 'ExprStmt') {
            exprAst = innerMod.body[0].value;
          } else {
            synErr('f-string 안의 식이 올바르지 않아요', { line: part.line });
          }
        } catch (err) {
          if (!err.line) err.line = part.line;
          throw err;
        }
        let formatSpec = null;
        if (part.specParts && part.specParts.length > 0) {
          formatSpec = buildFStringNode({ parts: part.specParts, line: part.line });
        }
        values.push({
          type: 'FormattedValue',
          value: exprAst,
          conversion: part.conversion,
          formatSpec,
          line: part.line,
        });
      }
    }
    return { type: 'JoinedStr', values, line: tok.line };
  }

  function parseAtom() {
    const t = peek();
    if (t.type === 'INT') { pos++; return { type: 'Constant', value: t.value, line: t.line }; }
    if (t.type === 'FLOAT') { pos++; return { type: 'Constant', value: t.value, line: t.line }; }
    if (t.type === 'KW') {
      if (t.value === 'True') { pos++; return { type: 'Constant', value: true, line: t.line }; }
      if (t.value === 'False') { pos++; return { type: 'Constant', value: false, line: t.line }; }
      if (t.value === 'None') { pos++; return { type: 'Constant', value: null, line: t.line }; }
      if (t.value === 'yield') return parseYieldExpr();
    }
    if (t.type === 'OP' && t.value === '...') {
      pos++;
      return { type: 'Constant', value: { __ellipsis: true }, line: t.line };
    }
    if (t.type === 'NAME') {
      pos++;
      return { type: 'Name', id: t.value, line: t.line };
    }
    // String & adjacent implicit concatenation (including f-strings)
    if (t.type === 'STRING' || t.type === 'FSTRING') {
      const pieces = [];
      let hasF = false;
      while (at('STRING') || at('FSTRING')) {
        const s = tokens[pos++];
        if (s.type === 'FSTRING') { hasF = true; pieces.push(buildFStringNode(s)); }
        else pieces.push({ type: 'Constant', value: s.value, line: s.line });
      }
      if (!hasF) {
        return { type: 'Constant', value: pieces.map((p) => p.value).join(''), line: t.line };
      }
      const flat = [];
      for (const p of pieces) {
        if (p.type === 'JoinedStr') flat.push(...p.values);
        else flat.push(p);
      }
      return { type: 'JoinedStr', values: flat, line: t.line };
    }
    // Parenthesized expression / Tuple / GenExp
    if (match('OP', '(')) {
      if (match('OP', ')')) return { type: 'Tuple', elts: [], line: t.line };
      if (at('KW', 'yield')) {
        const y = parseYieldExpr();
        eat('OP', ')');
        return y;
      }
      const first = parseStarExpr();
      if (at('KW', 'for')) {
        const gens = parseCompClauses();
        eat('OP', ')');
        return { type: 'GenExp', elt: first, generators: gens, line: t.line };
      }
      if (match('OP', ',')) {
        const elts = [first];
        while (!at('OP', ')')) {
          elts.push(parseStarExpr());
          if (!match('OP', ',')) break;
        }
        eat('OP', ')');
        return { type: 'Tuple', elts, line: t.line };
      }
      eat('OP', ')');
      return first;
    }
    // List / ListComp
    if (match('OP', '[')) {
      if (match('OP', ']')) return { type: 'List', elts: [], line: t.line };
      const first = parseStarExpr();
      if (at('KW', 'for')) {
        const gens = parseCompClauses();
        eat('OP', ']');
        return { type: 'ListComp', elt: first, generators: gens, line: t.line };
      }
      const elts = [first];
      while (match('OP', ',')) {
        if (at('OP', ']')) break;
        elts.push(parseStarExpr());
      }
      eat('OP', ']');
      return { type: 'List', elts, line: t.line };
    }
    // Dict / DictComp / Set / SetComp
    if (match('OP', '{')) {
      if (match('OP', '}')) return { type: 'Dict', keys: [], values: [], line: t.line };
      if (match('OP', '**')) {
        const val = parseExpr();
        const keys = [null];
        const values = [val];
        while (match('OP', ',')) {
          if (at('OP', '}')) break;
          if (match('OP', '**')) {
            keys.push(null);
            values.push(parseExpr());
          } else {
            const k = parseExpr();
            eat('OP', ':');
            keys.push(k);
            values.push(parseExpr());
          }
        }
        eat('OP', '}');
        return { type: 'Dict', keys, values, line: t.line };
      }
      const first = parseStarExpr();
      if (match('OP', ':')) {
        const val = parseExpr();
        if (at('KW', 'for')) {
          const gens = parseCompClauses();
          eat('OP', '}');
          return { type: 'DictComp', key: first, value: val, generators: gens, line: t.line };
        }
        const keys = [first];
        const values = [val];
        while (match('OP', ',')) {
          if (at('OP', '}')) break;
          if (match('OP', '**')) {
            keys.push(null);
            values.push(parseExpr());
          } else {
            const k = parseExpr();
            eat('OP', ':');
            keys.push(k);
            values.push(parseExpr());
          }
        }
        eat('OP', '}');
        return { type: 'Dict', keys, values, line: t.line };
      }
      if (at('KW', 'for')) {
        const gens = parseCompClauses();
        eat('OP', '}');
        return { type: 'SetComp', elt: first, generators: gens, line: t.line };
      }
      const elts = [first];
      while (match('OP', ',')) {
        if (at('OP', '}')) break;
        elts.push(parseStarExpr());
      }
      eat('OP', '}');
      return { type: 'Set', elts, line: t.line };
    }
    synErr(`예상하지 못한 토큰이에요: '${t.value}'`, t);
  }

  return parseModule();
}
