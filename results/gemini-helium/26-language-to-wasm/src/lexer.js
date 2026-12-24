'use strict';

const { Diagnostic, makeSpan } = require('./diagnostics');

const KEYWORDS = new Set([
  'fn',
  'let',
  'mut',
  'struct',
  'enum',
  'match',
  'if',
  'else',
  'while',
  'for',
  'in',
  'return',
  'break',
  'continue',
  'true',
  'false',
  'export',
  'import',
  'const',
  'as',
]);

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isHexDigit(ch) {
  return isDigit(ch) || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
}

function tokenize(source, file = '<input>', diagnostics = []) {
  const tokens = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const len = source.length;

  function peek(offset = 0) {
    return i + offset < len ? source[i + offset] : '\0';
  }

  function advance() {
    const ch = source[i++];
    if (ch === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
    return ch;
  }

  function push(kind, value, startLine, startCol, startOffset) {
    tokens.push({
      kind,
      value,
      span: makeSpan(startLine, startCol, line, col, startOffset, i),
    });
  }

  while (i < len) {
    const ch = peek();

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance();
      continue;
    }

    // Line comment
    if (ch === '/' && peek(1) === '/') {
      while (i < len && peek() !== '\n') advance();
      continue;
    }

    // Block comment (supports nesting)
    if (ch === '/' && peek(1) === '*') {
      const sLine = line;
      const sCol = col;
      advance();
      advance();
      let depth = 1;
      while (i < len && depth > 0) {
        if (peek() === '/' && peek(1) === '*') {
          advance();
          advance();
          depth++;
        } else if (peek() === '*' && peek(1) === '/') {
          advance();
          advance();
          depth--;
        } else {
          advance();
        }
      }
      if (depth > 0) {
        diagnostics.push(new Diagnostic({
          code: 'L001',
          message: 'unterminated block comment',
          file,
          line: sLine,
          col: sCol,
          endLine: sLine,
          endCol: sCol + 2,
          hint: 'add a matching `*/` to close the block comment',
        }));
      }
      continue;
    }

    const sLine = line;
    const sCol = col;
    const sOff = i;

    // String literal
    if (ch === '"') {
      advance();
      let str = '';
      let closed = false;
      while (i < len) {
        const c = peek();
        if (c === '"') {
          advance();
          closed = true;
          break;
        }
        if (c === '\n') {
          break;
        }
        if (c === '\\') {
          advance();
          if (i >= len) break;
          const esc = advance();
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else if (esc === 'r') str += '\r';
          else if (esc === '\\') str += '\\';
          else if (esc === '"') str += '"';
          else if (esc === '0') str += '\0';
          else if (esc === 'x') {
            const h1 = peek();
            const h2 = peek(1);
            if (isHexDigit(h1) && isHexDigit(h2)) {
              advance();
              advance();
              str += String.fromCharCode(parseInt(h1 + h2, 16));
            } else {
              diagnostics.push(new Diagnostic({
                code: 'L003',
                message: 'invalid hex escape sequence in string literal',
                file,
                line,
                col: Math.max(1, col - 1),
                hint: 'use two hexadecimal digits after \\x, e.g. \\x41',
              }));
            }
          } else {
            diagnostics.push(new Diagnostic({
              code: 'L002',
              message: `unknown escape sequence '\\${esc}'`,
              file,
              line,
              col: Math.max(1, col - 1),
              hint: 'valid escapes are \\n, \\t, \\r, \\\\, \\", \\0, and \\xNN',
            }));
            str += esc;
          }
        } else {
          str += advance();
        }
      }
      if (!closed) {
        diagnostics.push(new Diagnostic({
          code: 'L004',
          message: 'unterminated string literal',
          file,
          line: sLine,
          col: sCol,
          endLine: line,
          endCol: col,
          hint: 'close the string literal with `"` before the end of the line',
        }));
      }
      push('str', str, sLine, sCol, sOff);
      continue;
    }

    // Number literal (int / hex / float)
    if (isDigit(ch)) {
      if (ch === '0' && (peek(1) === 'x' || peek(1) === 'X')) {
        advance();
        advance();
        let hex = '';
        while (isHexDigit(peek()) || peek() === '_') {
          const c = advance();
          if (c !== '_') hex += c;
        }
        if (hex.length === 0) {
          diagnostics.push(new Diagnostic({
            code: 'L005',
            message: 'expected hexadecimal digits after `0x`',
            file,
            line: sLine,
            col: sCol,
            endLine: line,
            endCol: col,
            hint: 'write a hex literal such as `0xFF` or `0x10`',
          }));
          push('int', 0, sLine, sCol, sOff);
        } else {
          push('int', parseInt(hex, 16) | 0, sLine, sCol, sOff);
        }
        continue;
      }

      let raw = '';
      while (isDigit(peek()) || peek() === '_') {
        const c = advance();
        if (c !== '_') raw += c;
      }
      let isFloat = false;
      if (peek() === '.' && isDigit(peek(1))) {
        isFloat = true;
        raw += advance(); // '.'
        while (isDigit(peek()) || peek() === '_') {
          const c = advance();
          if (c !== '_') raw += c;
        }
      }
      if (peek() === 'e' || peek() === 'E') {
        isFloat = true;
        raw += advance();
        if (peek() === '+' || peek() === '-') raw += advance();
        let expDigits = 0;
        while (isDigit(peek())) {
          raw += advance();
          expDigits++;
        }
        if (expDigits === 0) {
          diagnostics.push(new Diagnostic({
            code: 'L006',
            message: 'invalid floating-point exponent',
            file,
            line: sLine,
            col: sCol,
            endLine: line,
            endCol: col,
            hint: 'add digits after `e`, e.g. `1e-3` or `2.5e4`',
          }));
        }
      }
      if (isFloat) {
        push('float', parseFloat(raw), sLine, sCol, sOff);
      } else {
        push('int', Number(raw) | 0, sLine, sCol, sOff);
      }
      continue;
    }

    // Identifier / keyword
    if (isIdentStart(ch)) {
      let id = '';
      while (isIdentPart(peek())) {
        id += advance();
      }
      if (KEYWORDS.has(id)) {
        push(id, id, sLine, sCol, sOff);
      } else {
        push('ident', id, sLine, sCol, sOff);
      }
      continue;
    }

    // Multi-char operators & punctuation
    const two = ch + peek(1);
    const three = two + peek(2);
    if (three === '..=') {
      advance(); advance(); advance();
      push('..=', '..=', sLine, sCol, sOff);
      continue;
    }
    const twoCharOps = [
      '==', '!=', '<=', '>=', '&&', '||',
      '->', '=>', '::', '..', '<<', '>>',
      '+=', '-=', '*=', '/=', '%=',
    ];
    if (twoCharOps.includes(two)) {
      advance(); advance();
      push(two, two, sLine, sCol, sOff);
      continue;
    }

    const oneCharOps = '+-*/%<>!=&|^~(){}[],.:;'.split('');
    if (oneCharOps.includes(ch)) {
      advance();
      push(ch, ch, sLine, sCol, sOff);
      continue;
    }

    // Unexpected character
    advance();
    diagnostics.push(new Diagnostic({
      code: 'L007',
      message: `unexpected character '${ch}'`,
      file,
      line: sLine,
      col: sCol,
      endLine: line,
      endCol: col,
      hint: ch === '\''
        ? 'strings use double quotes, e.g. "hello"'
        : ch === '@' || ch === '$' || ch === '#'
          ? 'remove this character; it is not part of Lumen syntax'
          : 'check for a typo or unsupported symbol',
    }));
  }

  push('eof', '', line, col, i);
  return tokens;
}

module.exports = { tokenize, KEYWORDS };
