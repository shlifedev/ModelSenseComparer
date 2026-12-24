'use strict';

const { Diagnostic, makeSpan } = require('./diagnostics');
const { tokenize } = require('./lexer');

function spanFrom(a, b) {
  return makeSpan(a.line, a.col, b.endLine, b.endCol, a.offset, b.endOffset);
}

const BINARY_PREC = {
  '||': 1,
  '&&': 2,
  '|': 3,
  '^': 4,
  '&': 5,
  '==': 6,
  '!=': 6,
  '<': 7,
  '<=': 7,
  '>': 7,
  '>=': 7,
  '<<': 8,
  '>>': 8,
  '+': 9,
  '-': 9,
  '*': 10,
  '/': 10,
  '%': 10,
};

const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=']);

function parse(source, file = '<input>', diagnostics = []) {
  const tokens = tokenize(source, file, diagnostics);
  let pos = 0;

  function peek(offset = 0) {
    const idx = pos + offset;
    return idx < tokens.length ? tokens[idx] : tokens[tokens.length - 1];
  }

  function prev() {
    return pos > 0 ? tokens[pos - 1] : tokens[0];
  }

  function at(kind) {
    return peek().kind === kind;
  }

  function advance() {
    const tok = peek();
    if (pos < tokens.length - 1) pos++;
    return tok;
  }

  function error(code, message, tok, hint) {
    const t = tok || peek();
    diagnostics.push(new Diagnostic({
      code,
      message,
      file,
      line: t.span.line,
      col: t.span.col,
      endLine: t.span.endLine,
      endCol: t.span.endCol,
      hint: hint || null,
    }));
  }

  function expect(kind, message, hint) {
    if (at(kind)) return advance();
    const t = peek();
    error(
      'P001',
      message || `expected '${kind}', found '${t.value || t.kind}'`,
      t,
      hint || `insert '${kind}' here`,
    );
    return null;
  }

  function synchronizeDecl() {
    while (!at('eof')) {
      const k = peek().kind;
      if (k === 'fn' || k === 'struct' || k === 'enum' || k === 'export' || k === 'import' || k === 'let' || k === 'const') {
        return;
      }
      advance();
    }
  }

  function synchronizeStmt() {
    while (!at('eof')) {
      if (prev().kind === ';') return;
      const k = peek().kind;
      if (k === '}' || k === 'let' || k === 'return' || k === 'break' || k === 'continue' ||
          k === 'if' || k === 'while' || k === 'for' || k === 'match' ||
          k === 'fn' || k === 'struct' || k === 'enum' || k === 'export' || k === 'import') {
        return;
      }
      advance();
    }
  }

  // Lookahead to distinguish `foo<int>(x)` from `foo < int`.
  function looksLikeTypeArgsAt(startOffset, allowedFollowKinds) {
    let i = startOffset;
    if (peek(i).kind !== '<') return false;
    let depth = 1;
    i++;
    if (peek(i).kind === '>') return false; // empty <>
    while (depth > 0) {
      const k = peek(i).kind;
      if (k === 'eof') return false;
      if (k === '<') {
        depth++;
      } else if (k === '>') {
        depth--;
        if (depth === 0) {
          const after = peek(i + 1).kind;
          return allowedFollowKinds.includes(after);
        }
      } else if (k === '>>') {
        depth -= 2;
        if (depth === 0) {
          const after = peek(i + 1).kind;
          return allowedFollowKinds.includes(after);
        }
        if (depth < 0) return false;
      } else if (
        k === 'ident' || k === ',' || k === '[' || k === ']' ||
        k === '(' || k === ')' || k === '->' || k === 'fn'
      ) {
        // valid inside type arg list
      } else {
        return false;
      }
      i++;
    }
    return false;
  }

  // Allows consuming `>` out of a `>>` token when closing nested generic types like `Box<Box<int>>`.
  let pendingGt = false;
  function matchGt() {
    if (pendingGt) {
      pendingGt = false;
      return true;
    }
    if (at('>')) {
      advance();
      return true;
    }
    if (at('>>')) {
      advance();
      pendingGt = true;
      return true;
    }
    return false;
  }

  function parseTypeParams() {
    const params = [];
    if (!at('<')) return params;
    advance();
    while (!at('eof') && !at('>')) {
      const id = expect('ident', 'expected type parameter name', 'use an identifier like `T` or `K`');
      if (id) params.push(id.value);
      if (at(',')) advance();
      else break;
    }
    expect('>', 'expected `>` to close type parameter list');
    return params;
  }

  function parseType() {
    const start = peek().span;
    if (at('[')) {
      advance();
      const elem = parseType();
      const end = expect(']', 'expected `]` to close array type', 'array types are written `[T]`');
      return { kind: 'ArrayType', elem, span: spanFrom(start, end ? end.span : prev().span) };
    }
    if (at('(')) {
      advance();
      if (at(')')) {
        const end = advance();
        return { kind: 'UnitType', span: spanFrom(start, end.span) };
      }
      const inner = parseType();
      expect(')', 'expected `)` after type');
      return inner;
    }
    if (at('fn')) {
      advance();
      expect('(', 'expected `(` in function type', 'function types are written `fn(int, int) -> int`');
      const params = [];
      if (!at(')')) {
        while (!at('eof')) {
          params.push(parseType());
          if (at(',')) {
            advance();
            if (at(')')) break;
          } else {
            break;
          }
        }
      }
      expect(')', 'expected `)` in function type');
      let ret = { kind: 'UnitType', span: prev().span };
      if (at('->')) {
        advance();
        ret = parseType();
      }
      return { kind: 'FnType', params, ret, span: spanFrom(start, prev().span) };
    }
    if (at('ident')) {
      const id = advance();
      const typeArgs = [];
      if (at('<')) {
        advance();
        while (!at('eof')) {
          typeArgs.push(parseType());
          if (at(',')) {
            advance();
            if (pendingGt || at('>') || at('>>')) break;
          } else {
            break;
          }
        }
        if (!matchGt()) {
          error('P002', 'expected `>` to close type argument list', peek(), 'add `>` after type arguments');
        }
      }
      return { kind: 'NamedType', name: id.value, typeArgs, span: spanFrom(start, prev().span) };
    }
    error('P003', `expected type, found '${peek().value || peek().kind}'`, peek(), 'use a type such as `int`, `float`, `bool`, `str`, `[T]`, or a struct/enum name');
    return { kind: 'NamedType', name: '<error>', typeArgs: [], span: start };
  }

  function parseTypeArgs() {
    const args = [];
    if (!at('<')) return args;
    advance();
    while (!at('eof')) {
      args.push(parseType());
      if (at(',')) {
        advance();
        if (pendingGt || at('>') || at('>>')) break;
      } else {
        break;
      }
    }
    if (!matchGt()) {
      error('P002', 'expected `>` to close type arguments', peek(), 'add `>` after type arguments');
    }
    return args;
  }

  function parseProgram() {
    const start = peek().span;
    const decls = [];
    while (!at('eof')) {
      while (at(';')) advance();
      if (at('eof')) break;
      const d = parseDecl();
      if (d) decls.push(d);
    }
    return { kind: 'Program', decls, span: spanFrom(start, prev().span) };
  }

  function parseDecl() {
    const start = peek().span;
    if (at('struct')) return parseStructDecl();
    if (at('enum')) return parseEnumDecl();
    if (at('import')) return parseImportDecl();
    if (at('export')) {
      advance();
      if (at('fn')) return parseFnDecl(true, start);
      error('P004', 'only functions can be exported with `export`', peek(), 'write `export fn name(...) { ... }`');
      synchronizeDecl();
      return null;
    }
    if (at('fn')) return parseFnDecl(false, start);
    if (at('let') || at('const')) return parseGlobalDecl();
    error(
      'P005',
      `unexpected token '${peek().value || peek().kind}' at top level`,
      peek(),
      'expected `fn`, `struct`, `enum`, `let`, `const`, `export fn`, or `import fn`',
    );
    advance();
    synchronizeDecl();
    return null;
  }

  function parseStructDecl() {
    const start = advance().span; // 'struct'
    const nameTok = expect('ident', 'expected struct name');
    const name = nameTok ? nameTok.value : '<error>';
    const typeParams = parseTypeParams();
    expect('{', 'expected `{` to start struct body');
    const fields = [];
    while (!at('eof') && !at('}')) {
      const fStart = peek().span;
      const fName = expect('ident', 'expected field name in struct');
      if (!fName) {
        while (!at('eof') && !at(',') && !at('}')) advance();
        if (at(',')) advance();
        continue;
      }
      expect(':', 'expected `:` after struct field name', `write \`${fName.value}: Type\``);
      const fType = parseType();
      fields.push({ name: fName.value, type: fType, span: spanFrom(fStart, prev().span) });
      if (at(',') || at(';')) advance();
      else if (!at('}') && peek().span.line === prev().span.line) {
        error('P006', 'expected `,` between struct fields', peek(), 'separate struct fields with commas');
      }
    }
    const end = expect('}', 'expected `}` to close struct declaration');
    return {
      kind: 'StructDecl',
      name,
      typeParams,
      fields,
      span: spanFrom(start, end ? end.span : prev().span),
    };
  }

  function parseEnumDecl() {
    const start = advance().span; // 'enum'
    const nameTok = expect('ident', 'expected enum name');
    const name = nameTok ? nameTok.value : '<error>';
    const typeParams = parseTypeParams();
    expect('{', 'expected `{` to start enum body');
    const variants = [];
    while (!at('eof') && !at('}')) {
      const vStart = peek().span;
      const vName = expect('ident', 'expected variant name in enum');
      if (!vName) {
        while (!at('eof') && !at(',') && !at('}')) advance();
        if (at(',')) advance();
        continue;
      }
      const fields = [];
      if (at('(')) {
        advance();
        if (!at(')')) {
          while (!at('eof')) {
            fields.push(parseType());
            if (at(',')) {
              advance();
              if (at(')')) break;
            } else {
              break;
            }
          }
        }
        expect(')', 'expected `)` to close enum variant payload');
      }
      variants.push({ name: vName.value, fields, span: spanFrom(vStart, prev().span) });
      if (at(',') || at(';')) advance();
      else if (!at('}') && peek().span.line === prev().span.line) {
        error('P007', 'expected `,` between enum variants', peek(), 'separate enum variants with commas');
      }
    }
    const end = expect('}', 'expected `}` to close enum declaration');
    return {
      kind: 'EnumDecl',
      name,
      typeParams,
      variants,
      span: spanFrom(start, end ? end.span : prev().span),
    };
  }

  function parseImportDecl() {
    const start = advance().span; // 'import'
    expect('fn', 'expected `fn` after `import`', 'write `import fn host_func(x: int) -> int`');
    const nameTok = expect('ident', 'expected imported function name');
    const name = nameTok ? nameTok.value : '<error>';
    const params = parseFnParams(true);
    let retType = null;
    if (at('->')) {
      advance();
      retType = parseType();
    }
    if (at(';')) advance();
    return {
      kind: 'ImportFnDecl',
      name,
      params,
      retType,
      span: spanFrom(start, prev().span),
    };
  }

  function parseFnParams(requireTypes) {
    expect('(', 'expected `(` before parameter list');
    const params = [];
    if (!at(')')) {
      while (!at('eof')) {
        const pStart = peek().span;
        let mutable = false;
        if (at('mut')) {
          mutable = true;
          advance();
        }
        const pName = expect('ident', 'expected parameter name');
        if (!pName) {
          while (!at('eof') && !at(',') && !at(')')) advance();
          if (at(',')) advance();
          else break;
          continue;
        }
        let pType = null;
        if (at(':')) {
          advance();
          pType = parseType();
        } else if (requireTypes) {
          error(
            'P008',
            `missing type annotation for parameter '${pName.value}'`,
            pName,
            `add a type annotation like \`${pName.value}: int\``,
          );
          pType = { kind: 'NamedType', name: '<error>', typeArgs: [], span: pName.span };
        }
        params.push({ name: pName.value, mutable, type: pType, span: spanFrom(pStart, prev().span) });
        if (at(',')) {
          advance();
          if (at(')')) break;
        } else {
          break;
        }
      }
    }
    expect(')', 'expected `)` after parameter list');
    return params;
  }

  function parseFnDecl(exported, startSpan) {
    const fnTok = advance(); // 'fn'
    const start = startSpan || fnTok.span;
    const nameTok = expect('ident', 'expected function name');
    const name = nameTok ? nameTok.value : '<error>';
    const typeParams = parseTypeParams();
    const params = parseFnParams(true);
    let retType = null;
    if (at('->')) {
      advance();
      retType = parseType();
    }
    let body;
    if (at('{')) {
      body = parseBlock();
    } else {
      error('P009', `expected \`{\` to start body of function '${name}'`, peek(), 'add `{ ... }` after the function signature');
      body = { kind: 'Block', stmts: [], tail: null, span: peek().span };
      synchronizeDecl();
    }
    return {
      kind: 'FnDecl',
      name,
      exported,
      typeParams,
      params,
      retType,
      body,
      span: spanFrom(start, body.span),
    };
  }

  function parseGlobalDecl() {
    const kw = advance(); // 'let' or 'const'
    const isConst = kw.kind === 'const';
    let mutable = false;
    if (!isConst && at('mut')) {
      mutable = true;
      advance();
    }
    const nameTok = expect('ident', `expected variable name after \`${kw.kind}\``);
    const name = nameTok ? nameTok.value : '<error>';
    let type = null;
    if (at(':')) {
      advance();
      type = parseType();
    }
    expect('=', `expected \`=\` in ${kw.kind} declaration`, `write \`${kw.kind} ${name} = value\``);
    const init = parseExpr(0, true);
    if (at(';')) advance();
    return {
      kind: 'GlobalDecl',
      name,
      mutable,
      isConst,
      type,
      init,
      span: spanFrom(kw.span, prev().span),
    };
  }

  function parseBlock() {
    const start = expect('{', 'expected `{`');
    const sSpan = start ? start.span : peek().span;
    const stmts = [];
    let tail = null;

    while (!at('eof') && !at('}')) {
      while (at(';')) advance();
      if (at('}') || at('eof')) break;

      const k = peek().kind;
      if (k === 'let') {
        stmts.push(parseLetStmt());
        continue;
      }
      if (k === 'return') {
        stmts.push(parseReturnStmt());
        continue;
      }
      if (k === 'break') {
        const tok = advance();
        if (at(';')) advance();
        stmts.push({ kind: 'Break', span: tok.span });
        continue;
      }
      if (k === 'continue') {
        const tok = advance();
        if (at(';')) advance();
        stmts.push({ kind: 'Continue', span: tok.span });
        continue;
      }
      if (k === 'while') {
        stmts.push(parseWhileStmt());
        continue;
      }
      if (k === 'for') {
        stmts.push(parseForStmt());
        continue;
      }

      const expr = parseExpr(0, true);
      if (at(';')) {
        advance();
        stmts.push({ kind: 'ExprStmt', expr, span: expr.span });
      } else if (at('}')) {
        tail = expr;
      } else {
        // Recover cleanly if missing semicolon on same line
        if (peek().span.line === prev().span.line && expr.kind !== 'If' && expr.kind !== 'Match' && expr.kind !== 'Block' && expr.kind !== 'ErrorExpr') {
          error(
            'P010',
            `unexpected token '${peek().value || peek().kind}' after expression`,
            peek(),
            'separate statements with a newline or `;`',
          );
          synchronizeStmt();
        }
        stmts.push({ kind: 'ExprStmt', expr, span: expr.span });
      }
    }

    const end = expect('}', 'expected `}` to close block', 'add a matching `}`');
    return {
      kind: 'Block',
      stmts,
      tail,
      span: spanFrom(sSpan, end ? end.span : prev().span),
    };
  }

  function parseLetStmt() {
    const start = advance().span; // 'let'
    let mutable = false;
    if (at('mut')) {
      mutable = true;
      advance();
    }
    const nameTok = expect('ident', 'expected variable name after `let`', 'write `let x = expr` or `let mut x = expr`');
    const name = nameTok ? nameTok.value : '<error>';
    let type = null;
    if (at(':')) {
      advance();
      type = parseType();
    }
    let init;
    if (at('=')) {
      advance();
      init = parseExpr(0, true);
    } else {
      error('P011', `expected \`=\` to initialize variable '${name}'`, peek(), `write \`let ${name} = value\``);
      init = { kind: 'ErrorExpr', span: peek().span };
      synchronizeStmt();
    }
    if (at(';')) advance();
    return {
      kind: 'Let',
      name,
      mutable,
      type,
      init,
      span: spanFrom(start, prev().span),
    };
  }

  function parseReturnStmt() {
    const start = advance().span; // 'return'
    let value = null;
    if (!at(';') && !at('}') && !at('eof') && peek().span.line === start.line) {
      value = parseExpr(0, true);
    }
    if (at(';')) advance();
    return {
      kind: 'Return',
      value,
      span: spanFrom(start, prev().span),
    };
  }

  function parseWhileStmt() {
    const start = advance().span; // 'while'
    const cond = parseExpr(0, false);
    const body = parseBlock();
    return {
      kind: 'While',
      cond,
      body,
      span: spanFrom(start, body.span),
    };
  }

  function parseForStmt() {
    const start = advance().span; // 'for'
    const nameTok = expect('ident', 'expected loop variable name after `for`', 'write `for i in 0..n { ... }` or `for x in arr { ... }`');
    const name = nameTok ? nameTok.value : '_';
    expect('in', 'expected `in` in `for` loop', 'write `for item in collection { ... }`');
    const first = parseExpr(0, false);
    if (at('..') || at('..=')) {
      const inclusive = advance().kind === '..=';
      const end = parseExpr(0, false);
      const body = parseBlock();
      return {
        kind: 'ForRange',
        name,
        start: first,
        end,
        inclusive,
        body,
        span: spanFrom(start, body.span),
      };
    }
    const body = parseBlock();
    return {
      kind: 'ForIn',
      name,
      iter: first,
      body,
      span: spanFrom(start, body.span),
    };
  }

  function parseExpr(minPrec, allowStructLit) {
    let left = parseUnary(allowStructLit);

    while (!at('eof')) {
      const tok = peek();

      // Assignment (lowest precedence, right-associative)
      if (minPrec === 0 && ASSIGN_OPS.has(tok.kind)) {
        advance();
        const right = parseExpr(0, allowStructLit);
        left = {
          kind: 'Assign',
          op: tok.kind,
          target: left,
          value: right,
          span: spanFrom(left.span, right.span),
        };
        continue;
      }

      // Cast `expr as Type`
      if (tok.kind === 'as' && minPrec <= 11) {
        advance();
        const targetType = parseType();
        left = {
          kind: 'Cast',
          expr: left,
          targetType,
          span: spanFrom(left.span, targetType.span),
        };
        continue;
      }

      const prec = BINARY_PREC[tok.kind];
      if (prec == null || prec < minPrec) break;

      // Avoid treating a leading `-` on a brand new line after a complete expr as subtraction
      // when the previous expr ended cleanly with `}` (e.g. `if c { ... }\n-1`).
      if (tok.span.line > prev().span.line && (tok.kind === '-' || tok.kind === '(' || tok.kind === '[')) {
        break;
      }

      advance();
      const right = parseExpr(prec + 1, allowStructLit);
      left = {
        kind: 'Binary',
        op: tok.kind,
        left,
        right,
        span: spanFrom(left.span, right.span),
      };
    }

    return left;
  }

  function parseUnary(allowStructLit) {
    const tok = peek();
    if (tok.kind === '-' || tok.kind === '!' || tok.kind === '~') {
      advance();
      const operand = parseUnary(allowStructLit);
      return {
        kind: 'Unary',
        op: tok.kind,
        operand,
        span: spanFrom(tok.span, operand.span),
      };
    }
    return parsePostfix(allowStructLit);
  }

  function parsePostfix(allowStructLit) {
    let expr = parsePrimary(allowStructLit);

    while (!at('eof')) {
      const tok = peek();
      const sameLine = tok.span.line === prev().span.line;

      if (tok.kind === '(' && sameLine) {
        advance();
        const args = [];
        if (!at(')')) {
          while (!at('eof')) {
            args.push(parseExpr(0, true));
            if (at(',')) {
              advance();
              if (at(')')) break;
            } else {
              break;
            }
          }
        }
        const end = expect(')', 'expected `)` after call arguments');
        expr = {
          kind: 'Call',
          callee: expr,
          typeArgs: [],
          args,
          span: spanFrom(expr.span, end ? end.span : prev().span),
        };
        continue;
      }

      if (tok.kind === '[' && sameLine) {
        advance();
        const index = parseExpr(0, true);
        const end = expect(']', 'expected `]` after array index');
        expr = {
          kind: 'Index',
          object: expr,
          index,
          span: spanFrom(expr.span, end ? end.span : prev().span),
        };
        continue;
      }

      if (tok.kind === '.') {
        advance();
        const fieldTok = expect('ident', 'expected field or method name after `.`');
        const field = fieldTok ? fieldTok.value : '<error>';
        if (at('(') && peek().span.line === prev().span.line) {
          advance();
          const args = [];
          if (!at(')')) {
            while (!at('eof')) {
              args.push(parseExpr(0, true));
              if (at(',')) {
                advance();
                if (at(')')) break;
              } else {
                break;
              }
            }
          }
          const end = expect(')', 'expected `)` after method arguments');
          expr = {
            kind: 'MethodCall',
            object: expr,
            method: field,
            args,
            span: spanFrom(expr.span, end ? end.span : prev().span),
          };
        } else {
          expr = {
            kind: 'Field',
            object: expr,
            field,
            span: spanFrom(expr.span, prev().span),
          };
        }
        continue;
      }

      break;
    }

    return expr;
  }

  function parseStructLit(name, typeArgs, startSpan) {
    expect('{', 'expected `{` to start struct literal');
    const fields = [];
    while (!at('eof') && !at('}')) {
      const fStart = peek().span;
      const fName = expect('ident', 'expected field name in struct literal');
      if (!fName) {
        while (!at('eof') && !at(',') && !at('}')) advance();
        if (at(',')) advance();
        continue;
      }
      let value;
      if (at(':')) {
        advance();
        value = parseExpr(0, true);
      } else {
        // Shorthand `Vec2 { x, y }`
        value = { kind: 'Ident', name: fName.value, span: fName.span };
      }
      fields.push({ name: fName.value, value, span: spanFrom(fStart, value.span) });
      if (at(',')) advance();
      else if (!at('}')) {
        error('P012', 'expected `,` between struct literal fields', peek(), 'separate fields with commas');
        break;
      }
    }
    const end = expect('}', 'expected `}` to close struct literal');
    return {
      kind: 'StructLit',
      name,
      typeArgs,
      fields,
      span: spanFrom(startSpan, end ? end.span : prev().span),
    };
  }

  function looksLikeStructBody() {
    if (!at('{')) return false;
    const k1 = peek(1).kind;
    if (k1 === '}') return true;
    if (k1 === 'ident' && (peek(2).kind === ':' || peek(2).kind === ',' || peek(2).kind === '}')) {
      return true;
    }
    return false;
  }

  function parsePrimary(allowStructLit) {
    const tok = peek();

    if (tok.kind === 'int') {
      advance();
      return { kind: 'IntLit', value: tok.value, span: tok.span };
    }
    if (tok.kind === 'float') {
      advance();
      return { kind: 'FloatLit', value: tok.value, span: tok.span };
    }
    if (tok.kind === 'true' || tok.kind === 'false') {
      advance();
      return { kind: 'BoolLit', value: tok.kind === 'true', span: tok.span };
    }
    if (tok.kind === 'str') {
      advance();
      return { kind: 'StrLit', value: tok.value, span: tok.span };
    }

    if (tok.kind === '(') {
      advance();
      if (at(')')) {
        const end = advance();
        return { kind: 'UnitLit', span: spanFrom(tok.span, end.span) };
      }
      const inner = parseExpr(0, true);
      expect(')', 'expected `)` to close parenthesized expression');
      return inner;
    }

    if (tok.kind === '[') {
      advance();
      const elements = [];
      if (!at(']')) {
        while (!at('eof')) {
          elements.push(parseExpr(0, true));
          if (at(',')) {
            advance();
            if (at(']')) break;
          } else {
            break;
          }
        }
      }
      const end = expect(']', 'expected `]` to close array literal');
      return { kind: 'ArrayLit', elements, span: spanFrom(tok.span, end ? end.span : prev().span) };
    }

    if (tok.kind === 'if') return parseIfExpr();
    if (tok.kind === 'match') return parseMatchExpr();
    if (tok.kind === '{') return parseBlock();

    if (tok.kind === 'fn') {
      advance();
      const params = parseFnParams(false);
      let retType = null;
      if (at('->')) {
        advance();
        retType = parseType();
      }
      let body;
      if (at('=>')) {
        advance();
        body = parseExpr(0, allowStructLit);
      } else if (at('{')) {
        body = parseBlock();
      } else {
        error('P013', 'expected `=> expr` or `{ ... }` for closure body', peek(), 'write `fn(x) => x + 1` or `fn(x) { x + 1 }`');
        body = { kind: 'ErrorExpr', span: peek().span };
      }
      return {
        kind: 'Closure',
        params,
        retType,
        body,
        span: spanFrom(tok.span, body.span),
      };
    }

    if (tok.kind === 'ident') {
      advance();
      const name = tok.value;

      // Turbofish `name::<T, U>(...)`, `name::<T>::Variant(...)`, `name::<T> { ... }`
      if (at('::') && peek(1).kind === '<') {
        advance(); // '::'
        const typeArgs = parseTypeArgs();
        if (at('::')) {
          advance();
          const varTok = expect('ident', 'expected enum variant name after `::`');
          const variant = varTok ? varTok.value : '<error>';
          const args = [];
          if (at('(') && peek().span.line === prev().span.line) {
            advance();
            if (!at(')')) {
              while (!at('eof')) {
                args.push(parseExpr(0, true));
                if (at(',')) {
                  advance();
                  if (at(')')) break;
                } else break;
              }
            }
            expect(')', 'expected `)` after enum variant arguments');
          }
          return {
            kind: 'EnumCtor',
            enumName: name,
            typeArgs,
            variant,
            args,
            span: spanFrom(tok.span, prev().span),
          };
        }
        if (at('{') && allowStructLit) {
          return parseStructLit(name, typeArgs, tok.span);
        }
        if (at('(')) {
          advance();
          const args = [];
          if (!at(')')) {
            while (!at('eof')) {
              args.push(parseExpr(0, true));
              if (at(',')) {
                advance();
                if (at(')')) break;
              } else break;
            }
          }
          const end = expect(')', 'expected `)` after call arguments');
          return {
            kind: 'Call',
            callee: { kind: 'Ident', name, span: tok.span },
            typeArgs,
            args,
            span: spanFrom(tok.span, end ? end.span : prev().span),
          };
        }
        error('P014', 'expected `(`, `{`, or `::Variant` after turbofish type arguments', peek());
        return { kind: 'ErrorExpr', span: spanFrom(tok.span, prev().span) };
      }

      // Enum constructor `Enum::Variant` or `Enum::Variant(args)`
      if (at('::')) {
        advance();
        const varTok = expect('ident', 'expected enum variant name after `::`');
        const variant = varTok ? varTok.value : '<error>';
        const args = [];
        if (at('(') && peek().span.line === prev().span.line) {
          advance();
          if (!at(')')) {
            while (!at('eof')) {
              args.push(parseExpr(0, true));
              if (at(',')) {
                advance();
                if (at(')')) break;
              } else break;
            }
          }
          expect(')', 'expected `)` after enum variant arguments');
        }
        return {
          kind: 'EnumCtor',
          enumName: name,
          typeArgs: [],
          variant,
          args,
          span: spanFrom(tok.span, prev().span),
        };
      }

      // Explicit generic call / struct lit without turbofish: `id<int>(x)`, `Box<int> { val: 1 }`
      if (at('<') && looksLikeTypeArgsAt(0, allowStructLit ? ['(', '{'] : ['('])) {
        const typeArgs = parseTypeArgs();
        if (at('{') && allowStructLit) {
          return parseStructLit(name, typeArgs, tok.span);
        }
        if (at('(')) {
          advance();
          const args = [];
          if (!at(')')) {
            while (!at('eof')) {
              args.push(parseExpr(0, true));
              if (at(',')) {
                advance();
                if (at(')')) break;
              } else break;
            }
          }
          const end = expect(')', 'expected `)` after call arguments');
          return {
            kind: 'Call',
            callee: { kind: 'Ident', name, span: tok.span },
            typeArgs,
            args,
            span: spanFrom(tok.span, end ? end.span : prev().span),
          };
        }
      }

      // Struct literal `Vec2 { x: 1.0, y: 2.0 }`
      if (allowStructLit && looksLikeStructBody()) {
        return parseStructLit(name, [], tok.span);
      }

      return { kind: 'Ident', name, span: tok.span };
    }

    error(
      'P015',
      `expected expression, found '${tok.value || tok.kind}'`,
      tok,
      'check for a missing operand, extra operator, or misplaced token',
    );
    if (!at('eof') && !at('}') && !at(';') && !at(')')) advance();
    return { kind: 'ErrorExpr', span: tok.span };
  }

  function parseIfExpr() {
    const start = advance().span; // 'if'
    const cond = parseExpr(0, false);
    const thenBlock = parseBlock();
    let elseBranch = null;
    if (at('else')) {
      advance();
      if (at('if')) {
        elseBranch = parseIfExpr();
      } else {
        elseBranch = parseBlock();
      }
    }
    return {
      kind: 'If',
      cond,
      thenBlock,
      elseBranch,
      span: spanFrom(start, elseBranch ? elseBranch.span : thenBlock.span),
    };
  }

  function parseMatchExpr() {
    const start = advance().span; // 'match'
    const scrutinee = parseExpr(0, false);
    expect('{', 'expected `{` to start `match` arms');
    const arms = [];
    while (!at('eof') && !at('}')) {
      const aStart = peek().span;
      const pattern = parsePattern();
      expect('=>', 'expected `=>` after match pattern', 'match arms use `pattern => result`');
      let body;
      if (at('{')) {
        body = parseBlock();
      } else {
        body = parseExpr(0, true);
      }
      arms.push({ pattern, body, span: spanFrom(aStart, body.span) });
      if (at(',')) advance();
      else if (at(';')) advance();
      else if (!at('}') && body.kind !== 'Block' && peek().span.line === prev().span.line) {
        error('P016', 'expected `,` between match arms', peek(), 'separate match arms with commas');
      }
    }
    const end = expect('}', 'expected `}` to close `match` expression');
    return {
      kind: 'Match',
      scrutinee,
      arms,
      span: spanFrom(start, end ? end.span : prev().span),
    };
  }

  function parsePattern() {
    const first = parseSinglePattern();
    if (!at('|')) return first;
    const patterns = [first];
    while (at('|')) {
      advance();
      patterns.push(parseSinglePattern());
    }
    return { kind: 'OrPat', patterns, span: spanFrom(first.span, prev().span) };
  }

  function parseSinglePattern() {
    const tok = peek();
    if (tok.kind === '-') {
      advance();
      const num = expect('int', 'expected integer literal after `-` in pattern');
      const v = num ? -num.value : 0;
      return { kind: 'LitPat', litKind: 'int', value: v | 0, span: spanFrom(tok.span, prev().span) };
    }
    if (tok.kind === 'int') {
      advance();
      return { kind: 'LitPat', litKind: 'int', value: tok.value | 0, span: tok.span };
    }
    if (tok.kind === 'true' || tok.kind === 'false') {
      advance();
      return { kind: 'LitPat', litKind: 'bool', value: tok.kind === 'true', span: tok.span };
    }
    if (tok.kind === 'str') {
      advance();
      return { kind: 'LitPat', litKind: 'str', value: tok.value, span: tok.span };
    }
    if (tok.kind === 'ident') {
      advance();
      if (tok.value === '_') {
        return { kind: 'WildcardPat', span: tok.span };
      }
      if (at('::')) {
        advance();
        const vTok = expect('ident', 'expected enum variant name after `::` in pattern');
        const variant = vTok ? vTok.value : '<error>';
        const args = [];
        if (at('(')) {
          advance();
          if (!at(')')) {
            while (!at('eof')) {
              args.push(parsePattern());
              if (at(',')) {
                advance();
                if (at(')')) break;
              } else break;
            }
          }
          expect(')', 'expected `)` after variant pattern fields');
        }
        return {
          kind: 'VariantPat',
          enumName: tok.value,
          variant,
          args,
          span: spanFrom(tok.span, prev().span),
        };
      }
      if (at('(')) {
        advance();
        const args = [];
        if (!at(')')) {
          while (!at('eof')) {
            args.push(parsePattern());
            if (at(',')) {
              advance();
              if (at(')')) break;
            } else break;
          }
        }
        expect(')', 'expected `)` after variant pattern fields');
        return {
          kind: 'VariantPat',
          enumName: null,
          variant: tok.value,
          args,
          span: spanFrom(tok.span, prev().span),
        };
      }
      return { kind: 'BindPat', name: tok.value, span: tok.span };
    }
    error('P017', `expected pattern, found '${tok.value || tok.kind}'`, tok, 'use `_`, a variable name, a literal, or an enum variant');
    if (!at('eof') && !at('=>') && !at('}')) advance();
    return { kind: 'WildcardPat', span: tok.span };
  }

  const program = parseProgram();
  return { program, diagnostics };
}

module.exports = { parse };
