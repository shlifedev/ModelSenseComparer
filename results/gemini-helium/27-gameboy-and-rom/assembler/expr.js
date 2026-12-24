'use strict';

// Expression lexer + recursive-descent parser for the RGBDS-like assembler.

function tokenizeExpr(input, error) {
  const tokens = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }

    // Hex: $FF or 0xFF
    if (ch === '$') {
      let j = i + 1;
      while (j < n && /[0-9A-Fa-f_]/.test(input[j])) j++;
      if (j === i + 1) error(`Invalid hex literal near "${input.slice(i)}"`);
      const val = parseInt(input.slice(i + 1, j).replace(/_/g, ''), 16);
      tokens.push({ type: 'num', value: val });
      i = j;
      continue;
    }
    if (ch === '0' && (input[i + 1] === 'x' || input[i + 1] === 'X')) {
      let j = i + 2;
      while (j < n && /[0-9A-Fa-f_]/.test(input[j])) j++;
      if (j === i + 2) error(`Invalid hex literal near "${input.slice(i)}"`);
      tokens.push({ type: 'num', value: parseInt(input.slice(i + 2, j).replace(/_/g, ''), 16) });
      i = j;
      continue;
    }

    // Binary: %1010 or 0b1010
    if (ch === '%' && i + 1 < n && /[01_]/.test(input[i + 1])) {
      let j = i + 1;
      while (j < n && /[01_]/.test(input[j])) j++;
      tokens.push({ type: 'num', value: parseInt(input.slice(i + 1, j).replace(/_/g, ''), 2) });
      i = j;
      continue;
    }
    if (ch === '0' && (input[i + 1] === 'b' || input[i + 1] === 'B')) {
      let j = i + 2;
      while (j < n && /[01_]/.test(input[j])) j++;
      if (j === i + 2) error(`Invalid binary literal near "${input.slice(i)}"`);
      tokens.push({ type: 'num', value: parseInt(input.slice(i + 2, j).replace(/_/g, ''), 2) });
      i = j;
      continue;
    }

    // Decimal
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < n && /[0-9_]/.test(input[j])) j++;
      tokens.push({ type: 'num', value: parseInt(input.slice(i, j).replace(/_/g, ''), 10) });
      i = j;
      continue;
    }

    // Char literal 'A'
    if (ch === "'") {
      let c;
      if (input[i + 1] === '\\') {
        const esc = input[i + 2];
        const map = { n: 10, r: 13, t: 9, '0': 0, '\\': 92, "'": 39, '"': 34 };
        c = map[esc] !== undefined ? map[esc] : esc.charCodeAt(0);
        if (input[i + 3] !== "'") error(`Unterminated character literal near "${input.slice(i)}"`);
        i += 4;
      } else {
        c = input.charCodeAt(i + 1);
        if (input[i + 2] !== "'") error(`Unterminated character literal near "${input.slice(i)}"`);
        i += 3;
      }
      tokens.push({ type: 'num', value: c });
      continue;
    }

    // String literal (for STRLEN("...") or string comparisons)
    if (ch === '"') {
      let j = i + 1;
      let s = '';
      while (j < n && input[j] !== '"') {
        if (input[j] === '\\' && j + 1 < n) {
          const esc = input[++j];
          const map = { n: '\n', r: '\r', t: '\t', '0': '\0', '\\': '\\', '"': '"' };
          s += map[esc] !== undefined ? map[esc] : esc;
        } else {
          s += input[j];
        }
        j++;
      }
      if (j >= n) error('Unterminated string literal in expression');
      tokens.push({ type: 'str', value: s });
      i = j + 1;
      continue;
    }

    // Two-character operators
    const two = input.slice(i, i + 2);
    if (['<<', '>>', '<=', '>=', '==', '!=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    // Single-character operators and parens
    if ('+-*/%&|^~!<>=(),'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    // Identifier (including local labels starting with '.' or dotted Global.local)
    if (/[A-Za-z_.]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_.]/.test(input[j])) j++;
      tokens.push({ type: 'id', value: input.slice(i, j) });
      i = j;
      continue;
    }

    error(`Unexpected character '${ch}' in expression "${input}"`);
  }

  tokens.push({ type: 'eof', value: null });
  return tokens;
}

function evalExpression(input, env) {
  const { resolveSymbol, resolveBank, isDefined, error, allowUndefined } = env;
  const tokens = tokenizeExpr(input, error);
  let pos = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const matchOp = (op) => {
    if (peek().type === 'op' && peek().value === op) {
      pos++;
      return true;
    }
    return false;
  };

  function parseOr() {
    let left = parseAnd();
    while (matchOp('||')) {
      const right = parseAnd();
      left = (left || right) ? 1 : 0;
    }
    return left;
  }

  function parseAnd() {
    let left = parseBitOr();
    while (matchOp('&&')) {
      const right = parseBitOr();
      left = (left && right) ? 1 : 0;
    }
    return left;
  }

  function parseBitOr() {
    let left = parseBitXor();
    while (matchOp('|')) left = (left | parseBitXor());
    return left;
  }

  function parseBitXor() {
    let left = parseBitAnd();
    while (matchOp('^')) left = (left ^ parseBitAnd());
    return left;
  }

  function parseBitAnd() {
    let left = parseEq();
    while (matchOp('&')) left = (left & parseEq());
    return left;
  }

  function parseEq() {
    let left = parseCmp();
    while (true) {
      if (matchOp('==') || matchOp('=')) left = left === parseCmp() ? 1 : 0;
      else if (matchOp('!=')) left = left !== parseCmp() ? 1 : 0;
      else break;
    }
    return left;
  }

  function parseCmp() {
    let left = parseShift();
    while (true) {
      if (matchOp('<')) left = left < parseShift() ? 1 : 0;
      else if (matchOp('<=')) left = left <= parseShift() ? 1 : 0;
      else if (matchOp('>')) left = left > parseShift() ? 1 : 0;
      else if (matchOp('>=')) left = left >= parseShift() ? 1 : 0;
      else break;
    }
    return left;
  }

  function parseShift() {
    let left = parseAdd();
    while (true) {
      if (matchOp('<<')) left = left << parseAdd();
      else if (matchOp('>>')) left = left >> parseAdd();
      else break;
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (true) {
      if (matchOp('+')) left = left + parseMul();
      else if (matchOp('-')) left = left - parseMul();
      else break;
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (true) {
      if (matchOp('*')) left = Math.imul(left, parseUnary());
      else if (matchOp('/')) {
        const d = parseUnary();
        if (d === 0) error('Division by zero');
        left = Math.trunc(left / d);
      } else if (matchOp('%')) {
        const d = parseUnary();
        if (d === 0) error('Modulo by zero');
        left = left % d;
      } else break;
    }
    return left;
  }

  function parseUnary() {
    if (matchOp('+')) return +parseUnary();
    if (matchOp('-')) return -parseUnary();
    if (matchOp('~')) return ~parseUnary();
    if (matchOp('!')) return parseUnary() ? 0 : 1;
    return parsePrimary();
  }

  function expectCloseParen() {
    if (!matchOp(')')) error(`Expected ')' in expression "${input}"`);
  }

  function parsePrimary() {
    const t = peek();
    if (t.type === 'num') {
      next();
      return t.value;
    }
    if (t.type === 'str') {
      next();
      return t.value;
    }
    if (matchOp('(')) {
      const v = parseOr();
      expectCloseParen();
      return v;
    }
    if (t.type === 'id') {
      next();
      const upper = t.value.toUpperCase();
      if (peek().type === 'op' && peek().value === '(') {
        if (upper === 'DEF') {
          next(); // '('
          const symTok = next();
          if (symTok.type !== 'id') error('DEF() expects a symbol name');
          expectCloseParen();
          return isDefined(symTok.value) ? 1 : 0;
        }
        if (upper === 'BANK') {
          next();
          const symTok = next();
          if (symTok.type !== 'id') error('BANK() expects a label name');
          expectCloseParen();
          return resolveBank(symTok.value);
        }
        if (upper === 'LOW') {
          next();
          const v = parseOr();
          expectCloseParen();
          return v & 0xFF;
        }
        if (upper === 'HIGH') {
          next();
          const v = parseOr();
          expectCloseParen();
          return (v >> 8) & 0xFF;
        }
        if (upper === 'STRLEN') {
          next();
          const v = parseOr();
          expectCloseParen();
          if (typeof v !== 'string') error('STRLEN() expects a string');
          return v.length;
        }
        if (upper === 'DIV') {
          next();
          const a = parseOr();
          if (!matchOp(',')) error('DIV() expects 2 arguments');
          const b = parseOr();
          expectCloseParen();
          if (b === 0) error('Division by zero in DIV()');
          return Math.floor(a / b);
        }
        error(`Unknown built-in function: ${t.value}`);
      }
      const val = resolveSymbol(t.value);
      if (val === undefined) {
        if (allowUndefined) return 0;
        error(`Undefined symbol: ${t.value}`);
      }
      return val;
    }
    error(`Unexpected token in expression "${input}"`);
  }

  const result = parseOr();
  if (peek().type !== 'eof') {
    error(`Trailing tokens in expression "${input}"`);
  }
  return result;
}

module.exports = { evalExpression };
