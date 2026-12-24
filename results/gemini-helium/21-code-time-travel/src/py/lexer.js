// Indentation-aware Python 3 lexer with Unicode identifiers & full f-string tokenization

import { pyErr } from './bigint_ops.js';

export const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const THREE_CHAR_OPS = new Set(['//=', '**=', '>>=', '<<=', '...']);
const TWO_CHAR_OPS = new Set([
  '==', '!=', '<=', '>=', '//', '**', '<<', '>>', '->', ':=',
  '+=', '-=', '*=', '/=', '%=', '@=', '&=', '|=', '^=',
]);

function isIdentStart(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  if (code < 128) {
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
  }
  // Support Unicode letters (including Hangul, Greek, etc.)
  return /[\p{L}\p{Nl}_]/u.test(ch);
}

function isIdentCont(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  if (code < 128) {
    return (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 95
    );
  }
  return /[\p{L}\p{Nl}\p{Nd}\p{Mn}\p{Mc}_]/u.test(ch);
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isHex(ch) {
  return (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
}

function isOct(ch) {
  return ch >= '0' && ch <= '7';
}

function unescapeString(raw, isRaw, line) {
  if (isRaw) return raw;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    i++;
    if (i >= raw.length) {
      out += '\\';
      break;
    }
    const esc = raw[i];
    switch (esc) {
      case '\n': break; // line continuation
      case '\\': out += '\\'; break;
      case "'": out += "'"; break;
      case '"': out += '"'; break;
      case 'a': out += '\x07'; break;
      case 'b': out += '\b'; break;
      case 'f': out += '\f'; break;
      case 'n': out += '\n'; break;
      case 'r': out += '\r'; break;
      case 't': out += '\t'; break;
      case 'v': out += '\v'; break;
      case 'x': {
        const hex = raw.slice(i + 1, i + 3);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
          const e = pyErr('SyntaxError', 'truncated \\xXX escape');
          e.line = line;
          throw e;
        }
        out += String.fromCharCode(parseInt(hex, 16));
        i += 2;
        break;
      }
      case 'u': {
        const hex = raw.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          const e = pyErr('SyntaxError', 'truncated \\uXXXX escape');
          e.line = line;
          throw e;
        }
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
        break;
      }
      case 'U': {
        const hex = raw.slice(i + 1, i + 9);
        if (!/^[0-9a-fA-F]{8}$/.test(hex)) {
          const e = pyErr('SyntaxError', 'truncated \\UXXXXXXXX escape');
          e.line = line;
          throw e;
        }
        const cp = parseInt(hex, 16);
        if (cp > 0x10ffff) {
          const e = pyErr('SyntaxError', 'invalid unicode escape');
          e.line = line;
          throw e;
        }
        out += String.fromCodePoint(cp);
        i += 8;
        break;
      }
      default:
        if (isOct(esc)) {
          let oct = esc;
          if (i + 1 < raw.length && isOct(raw[i + 1])) { oct += raw[i + 1]; i++; }
          if (i + 1 < raw.length && isOct(raw[i + 1])) { oct += raw[i + 1]; i++; }
          out += String.fromCharCode(parseInt(oct, 8) & 0xff);
        } else {
          // Unknown escape sequence preserves backslash (Python behavior)
          out += '\\' + esc;
        }
        break;
    }
  }
  return out;
}

function parseFStringParts(raw, isRaw, startLine) {
  // Returns array of { kind: 'lit', value } | { kind: 'expr', exprSrc, debugText, conversion, specParts, line }
  const parts = [];
  let litBuf = '';
  let i = 0;
  let line = startLine;

  const flushLit = () => {
    if (litBuf.length > 0) {
      parts.push({ kind: 'lit', value: unescapeString(litBuf, isRaw, line) });
      litBuf = '';
    }
  };

  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '\n') { line++; litBuf += ch; i++; continue; }
    if (ch === '\\' && !isRaw) {
      litBuf += ch;
      if (i + 1 < raw.length) {
        if (raw[i + 1] === '\n') line++;
        litBuf += raw[i + 1];
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '{') {
      if (raw[i + 1] === '{') {
        litBuf += '{';
        i += 2;
        continue;
      }
      flushLit();
      const exprStartLine = line;
      i++; // skip '{'
      // Scan expression respecting nested (), [], {}, strings, comments
      let depth = 0;
      let exprStart = i;
      let debugEnd = -1;
      let hasDebug = false;
      let conversion = null;
      let specStart = -1;
      let specEnd = -1;

      while (i < raw.length) {
        const c = raw[i];
        if (c === '\n') { line++; i++; continue; }
        if (c === '"' || c === "'") {
          const quote = c;
          const isTriple = raw.slice(i, i + 3) === quote.repeat(3);
          i += isTriple ? 3 : 1;
          while (i < raw.length) {
            if (raw[i] === '\n') line++;
            if (raw[i] === '\\' && i + 1 < raw.length) {
              if (raw[i + 1] === '\n') line++;
              i += 2;
              continue;
            }
            if (isTriple) {
              if (raw.slice(i, i + 3) === quote.repeat(3)) { i += 3; break; }
            } else if (raw[i] === quote) {
              i++;
              break;
            }
            i++;
          }
          continue;
        }
        if (c === '#') {
          while (i < raw.length && raw[i] !== '\n') i++;
          continue;
        }
        if (c === '(' || c === '[' || c === '{') {
          depth++;
          i++;
          continue;
        }
        if (c === ')' || c === ']') {
          depth--;
          i++;
          continue;
        }
        if (depth === 0) {
          if (c === '=' && raw[i + 1] !== '=' && raw[i - 1] !== '!' && raw[i - 1] !== '<' && raw[i - 1] !== '>' && raw[i - 1] !== '=') {
            hasDebug = true;
            debugEnd = i + 1;
            const afterEq = raw.slice(i + 1);
            // Check trailing whitespace before ! : }
            let j = i + 1;
            while (j < raw.length && (raw[j] === ' ' || raw[j] === '\t' || raw[j] === '\n')) {
              if (raw[j] === '\n') line++;
              j++;
            }
            if (raw[j] === '!' || raw[j] === ':' || raw[j] === '}') {
              debugEnd = j;
              const exprRaw = raw.slice(exprStart, i);
              i = j;
              // Now parse optional !conv and :spec
              const res = parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null);
              parts.push(res);
              break;
            }
            i++;
            continue;
          }
          if (c === '!' && raw[i + 1] !== '=') {
            const exprRaw = raw.slice(exprStart, hasDebug ? debugEnd - 1 : i);
            parts.push(parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null));
            break;
          }
          if (c === ':') {
            const exprRaw = raw.slice(exprStart, hasDebug ? debugEnd - 1 : i);
            parts.push(parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null));
            break;
          }
          if (c === '}') {
            const exprRaw = raw.slice(exprStart, hasDebug ? debugEnd - 1 : i);
            parts.push(parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null));
            break;
          }
        } else if (c === '}') {
          depth--;
          i++;
          continue;
        }
        i++;
      }

      function parseTail(exprSrc, dbg) {
        let conv = null;
        let specParts = null;
        if (i < raw.length && raw[i] === '!') {
          i++;
          conv = raw[i];
          if (conv !== 'r' && conv !== 's' && conv !== 'a') {
            const e = pyErr('SyntaxError', `f-string: invalid conversion character '${conv}'`);
            e.line = line;
            throw e;
          }
          i++;
        }
        if (i < raw.length && raw[i] === ':') {
          i++;
          const sStart = i;
          let sd = 0;
          while (i < raw.length) {
            if (raw[i] === '\n') line++;
            if (raw[i] === '{') sd++;
            else if (raw[i] === '}') {
              if (sd === 0) break;
              sd--;
            }
            i++;
          }
          const specRaw = raw.slice(sStart, i);
          specParts = parseFStringParts(specRaw, isRaw, line);
        }
        if (raw[i] !== '}') {
          const e = pyErr('SyntaxError', "f-string: expecting '}'");
          e.line = startLine;
          throw e;
        }
        i++; // skip closing '}'
        // When debug `=` is used without explicit conversion or format spec, Python uses !r
        const trimmedExpr = exprSrc.trim();
        if (!trimmedExpr) {
          const e = pyErr('SyntaxError', 'f-string: empty expression not allowed');
          e.line = exprStartLine;
          throw e;
        }
        return {
          kind: 'expr',
          exprSrc: trimmedExpr,
          debugText: dbg,
          conversion: conv !== null ? conv : (dbg !== null && specParts === null ? 'r' : null),
          specParts,
          line: exprStartLine,
        };
      }
      continue;
    }
    if (ch === '}') {
      if (raw[i + 1] === '}') {
        litBuf += '}';
        i += 2;
        continue;
      }
      const e = pyErr('SyntaxError', "f-string: single '}' is not allowed");
      e.line = line;
      throw e;
    }
    litBuf += ch;
    i++;
  }
  flushLit();
  return parts;
}

export function tokenize(source) {
  // Normalize CRLF/CR to LF
  const src = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const tokens = [];
  const indentStack = [0];
  let bracketDepth = 0;
  let i = 0;
  let line = 1;
  let col = 1;
  let atLineStart = true;

  const push = (type, value, l = line, c = col, extra = null) => {
    const tok = extra ? { type, value, line: l, col: c, ...extra } : { type, value, line: l, col: c };
    tokens.push(tok);
  };

  const makeSyntaxErr = (msg, l = line) => {
    const e = pyErr('SyntaxError', msg);
    e.line = l;
    return e;
  };
  const makeIndentErr = (msg, l = line) => {
    const e = pyErr('IndentationError', msg);
    e.line = l;
    return e;
  };

  while (i < src.length) {
    // Handle indentation at logical line start
    if (atLineStart && bracketDepth === 0) {
      let indent = 0;
      let startI = i;
      while (i < src.length && (src[i] === ' ' || src[i] === '\t' || src[i] === '\f')) {
        if (src[i] === ' ') indent += 1;
        else if (src[i] === '\t') indent += 8 - (indent % 8);
        i++;
      }
      col = i - startI + 1;
      // Blank line or comment-only line
      if (i >= src.length || src[i] === '\n') {
        if (i < src.length && src[i] === '\n') { i++; line++; col = 1; }
        continue;
      }
      if (src[i] === '#') {
        while (i < src.length && src[i] !== '\n') i++;
        if (i < src.length && src[i] === '\n') { i++; line++; col = 1; }
        continue;
      }
      atLineStart = false;
      const top = indentStack[indentStack.length - 1];
      if (indent > top) {
        indentStack.push(indent);
        push('INDENT', indent, line, 1);
      } else if (indent < top) {
        while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          push('DEDENT', indent, line, 1);
        }
        if (indent !== indentStack[indentStack.length - 1]) {
          throw makeIndentErr('unindent does not match any outer indentation level', line);
        }
      }
    }

    const ch = src[i];

    // Whitespace inside line
    if (ch === ' ' || ch === '\t' || ch === '\f') {
      i++;
      col++;
      continue;
    }

    // Explicit line continuation
    if (ch === '\\') {
      if (src[i + 1] === '\n') {
        i += 2;
        line++;
        col = 1;
        continue;
      }
      throw makeSyntaxErr('unexpected character after line continuation character', line);
    }

    // Comment
    if (ch === '#') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }

    // Newline
    if (ch === '\n') {
      i++;
      if (bracketDepth === 0 && !atLineStart) {
        push('NEWLINE', '\n', line, col);
        atLineStart = true;
      }
      line++;
      col = 1;
      continue;
    }

    // String prefix check: r, u, f, b (combinations up to 2 chars)
    let isStrStart = false;
    let prefix = '';
    if (ch === '"' || ch === "'") {
      isStrStart = true;
    } else if ('rRuUfFbB'.includes(ch)) {
      if (src[i + 1] === '"' || src[i + 1] === "'") {
        prefix = ch.toLowerCase();
        isStrStart = true;
      } else if ('rRuUfFbB'.includes(src[i + 1]) && (src[i + 2] === '"' || src[i + 2] === "'")) {
        prefix = (ch + src[i + 1]).toLowerCase();
        isStrStart = true;
      }
    }

    if (isStrStart) {
      const startLine = line;
      const startCol = col;
      i += prefix.length;
      col += prefix.length;
      const quote = src[i];
      const isTriple = src.slice(i, i + 3) === quote.repeat(3);
      i += isTriple ? 3 : 1;
      col += isTriple ? 3 : 1;
      const contentStart = i;
      let closed = false;
      while (i < src.length) {
        const c = src[i];
        if (c === '\\') {
          if (i + 1 < src.length) {
            if (src[i + 1] === '\n') { line++; col = 1; } else { col += 2; }
            i += 2;
            continue;
          }
          i++;
          continue;
        }
        if (c === '\n') {
          if (!isTriple) {
            throw makeSyntaxErr('unterminated string literal', startLine);
          }
          line++;
          col = 1;
          i++;
          continue;
        }
        if (isTriple) {
          if (src.slice(i, i + 3) === quote.repeat(3)) {
            const raw = src.slice(contentStart, i);
            i += 3;
            col += 3;
            closed = true;
            emitString(raw, prefix, startLine, startCol);
            break;
          }
        } else if (c === quote) {
          const raw = src.slice(contentStart, i);
          i++;
          col++;
          closed = true;
          emitString(raw, prefix, startLine, startCol);
          break;
        }
        i++;
        col++;
      }
      if (!closed) {
        throw makeSyntaxErr('unterminated string literal', startLine);
      }
      continue;
    }

    function emitString(raw, pfx, sLine, sCol) {
      const isRaw = pfx.includes('r');
      const isF = pfx.includes('f');
      if (isF) {
        const parts = parseFStringParts(raw, isRaw, sLine);
        push('FSTRING', raw, sLine, sCol, { parts });
      } else {
        push('STRING', unescapeString(raw, isRaw, sLine), sLine, sCol);
      }
    }

    // Number literal
    if (isDigit(ch) || (ch === '.' && isDigit(src[i + 1]))) {
      const startI = i;
      const startCol = col;
      if (ch === '0' && i + 1 < src.length && 'xXoObB'.includes(src[i + 1])) {
        const kind = src[i + 1].toLowerCase();
        i += 2;
        col += 2;
        const checker = kind === 'x' ? isHex : kind === 'o' ? isOct : (c) => c === '0' || c === '1';
        while (i < src.length && (checker(src[i]) || src[i] === '_')) { i++; col++; }
        const text = src.slice(startI, i).replaceAll('_', '');
        push('INT', BigInt(text), line, startCol);
        continue;
      }
      let isFloat = false;
      while (i < src.length && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
      if (i < src.length && src[i] === '.') {
        isFloat = true;
        i++; col++;
        while (i < src.length && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
      }
      if (i < src.length && (src[i] === 'e' || src[i] === 'E')) {
        isFloat = true;
        i++; col++;
        if (i < src.length && (src[i] === '+' || src[i] === '-')) { i++; col++; }
        if (i >= src.length || !isDigit(src[i])) {
          throw makeSyntaxErr('invalid decimal literal', line);
        }
        while (i < src.length && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
      }
      const text = src.slice(startI, i).replaceAll('_', '');
      if (isFloat) {
        push('FLOAT', parseFloat(text), line, startCol);
      } else {
        push('INT', BigInt(text), line, startCol);
      }
      continue;
    }

    // Identifier / Keyword
    if (isIdentStart(ch)) {
      const startCol = col;
      let word = '';
      while (i < src.length) {
        const cp = src.codePointAt(i);
        const char = String.fromCodePoint(cp);
        if (!isIdentCont(char)) break;
        word += char;
        i += char.length;
        col += 1;
      }
      if (KEYWORDS.has(word)) {
        push('KW', word, line, startCol);
      } else {
        push('NAME', word, line, startCol);
      }
      continue;
    }

    // Operators & Delimiters
    const startCol = col;
    const three = src.slice(i, i + 3);
    if (THREE_CHAR_OPS.has(three)) {
      push('OP', three, line, startCol);
      i += 3;
      col += 3;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      push('OP', two, line, startCol);
      i += 2;
      col += 2;
      continue;
    }
    if ('+-*/%@&|^~<>=()[]{},:.;'.includes(ch)) {
      if (ch === '(' || ch === '[' || ch === '{') bracketDepth++;
      else if (ch === ')' || ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
      push('OP', ch, line, startCol);
      i++;
      col++;
      continue;
    }

    throw makeSyntaxErr(`invalid character '${ch}'`, line);
  }

  // Terminate last logical line cleanly
  if (!atLineStart) {
    push('NEWLINE', '\n', line, col);
  }
  while (indentStack.length > 1) {
    indentStack.pop();
    push('DEDENT', indentStack[indentStack.length - 1], line, 1);
  }
  push('EOF', '', line, col);
  return tokens;
}
