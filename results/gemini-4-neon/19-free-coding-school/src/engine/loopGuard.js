// out/src/engine/loopGuard.js
// Line-preserving JavaScript loop instrumentation to prevent infinite loops
// without shifting line numbers in error reports.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  const REGEX_PREV_KEYWORDS = new Set([
    'return', 'throw', 'case', 'in', 'of', 'typeof', 'void', 'delete', 'new', 'yield', 'await', 'else', 'do'
  ]);

  const REGEX_PREV_PUNCT = new Set([
    '(', '[', '{', ',', ';', ':', '?', '!', '~', '=', '+', '-', '*', '/', '%', '&', '|', '^', '<', '>'
  ]);

  function isIdentStart(ch) {
    return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$' || ch.charCodeAt(0) > 127;
  }

  function isIdentPart(ch) {
    return isIdentStart(ch) || (ch >= '0' && ch <= '9');
  }

  /**
   * Tokenize JS source cleanly enough to locate while/for/do constructs while
   * skipping comments, strings, template literals, and regex literals.
   */
  function tokenize(code) {
    const tokens = [];
    const len = code.length;
    let i = 0;
    let line = 1;
    let prevSig = null;

    function push(type, value, start, end, tokLine) {
      const tok = { type, value, start, end, line: tokLine };
      tokens.push(tok);
      if (type !== 'ws' && type !== 'comment') {
        prevSig = tok;
      }
    }

    function canStartRegex() {
      if (!prevSig) return true;
      if (prevSig.type === 'ident') return REGEX_PREV_KEYWORDS.has(prevSig.value);
      if (prevSig.type === 'punct') {
        if (prevSig.value === ')' || prevSig.value === ']' || prevSig.value === '++' || prevSig.value === '--') {
          return false;
        }
        return REGEX_PREV_PUNCT.has(prevSig.value[prevSig.value.length - 1]);
      }
      return false;
    }

    while (i < len) {
      const ch = code[i];
      const start = i;
      const startLine = line;

      // Whitespace
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        while (i < len && (code[i] === ' ' || code[i] === '\t' || code[i] === '\r' || code[i] === '\n')) {
          if (code[i] === '\n') line++;
          i++;
        }
        push('ws', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Single-line comment
      if (ch === '/' && code[i + 1] === '/') {
        i += 2;
        while (i < len && code[i] !== '\n') i++;
        push('comment', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Multi-line comment
      if (ch === '/' && code[i + 1] === '*') {
        i += 2;
        while (i < len && !(code[i] === '*' && code[i + 1] === '/')) {
          if (code[i] === '\n') line++;
          i++;
        }
        if (i < len) i += 2;
        push('comment', code.slice(start, i), start, i, startLine);
        continue;
      }

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        i++;
        while (i < len) {
          if (code[i] === '\\') {
            if (code[i + 1] === '\n') line++;
            i += 2;
            continue;
          }
          if (code[i] === '\n') {
            line++;
            i++;
            break;
          }
          if (code[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        push('string', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Template literal (simple scan handling ${...} nesting)
      if (ch === '`') {
        i++;
        let braceDepth = 0;
        while (i < len) {
          if (code[i] === '\\') {
            if (code[i + 1] === '\n') line++;
            i += 2;
            continue;
          }
          if (code[i] === '\n') {
            line++;
            i++;
            continue;
          }
          if (braceDepth === 0 && code[i] === '`') {
            i++;
            break;
          }
          if (code[i] === '$' && code[i + 1] === '{') {
            braceDepth++;
            i += 2;
            continue;
          }
          if (braceDepth > 0 && code[i] === '{') {
            braceDepth++;
            i++;
            continue;
          }
          if (braceDepth > 0 && code[i] === '}') {
            braceDepth--;
            i++;
            continue;
          }
          i++;
        }
        push('template', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Regex literal
      if (ch === '/' && canStartRegex()) {
        i++;
        let inClass = false;
        while (i < len) {
          if (code[i] === '\\') {
            i += 2;
            continue;
          }
          if (code[i] === '\n') break;
          if (code[i] === '[') {
            inClass = true;
            i++;
            continue;
          }
          if (code[i] === ']') {
            inClass = false;
            i++;
            continue;
          }
          if (!inClass && code[i] === '/') {
            i++;
            while (i < len && isIdentPart(code[i])) i++;
            break;
          }
          i++;
        }
        push('regex', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Number
      if ((ch >= '0' && ch <= '9') || (ch === '.' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
        while (i < len && (isIdentPart(code[i]) || code[i] === '.')) i++;
        push('number', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Identifier or keyword
      if (isIdentStart(ch)) {
        i++;
        while (i < len && isIdentPart(code[i])) i++;
        push('ident', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Multi-char operators
      const two = code.slice(i, i + 2);
      if (two === '++' || two === '--' || two === '=>' || two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '&&' || two === '||' || two === '??') {
        i += 2;
        if ((two === '==' || two === '!=') && code[i] === '=') i++;
        push('punct', code.slice(start, i), start, i, startLine);
        continue;
      }

      // Single char punctuation
      i++;
      push('punct', ch, start, i, startLine);
    }

    return tokens;
  }

  /**
   * Checks for obvious unclosed quotes or brackets and returns the exact line
   * where the unclosed delimiter opened.
   */
  function findUnclosedSyntax(code) {
    const stack = [];
    const len = code.length;
    let i = 0;
    let line = 1;
    let prevSig = null;

    while (i < len) {
      const ch = code[i];
      if (ch === '\n') { line++; i++; continue; }
      if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }

      if (ch === '/' && code[i + 1] === '/') {
        while (i < len && code[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && code[i + 1] === '*') {
        const openLine = line;
        i += 2;
        let closed = false;
        while (i < len) {
          if (code[i] === '*' && code[i + 1] === '/') { i += 2; closed = true; break; }
          if (code[i] === '\n') line++;
          i++;
        }
        if (!closed) {
          return { kind: 'unclosed_comment', line: openLine, ch: '/*' };
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        const quote = ch;
        const openLine = line;
        i++;
        let closed = false;
        while (i < len) {
          if (code[i] === '\\') { i += 2; continue; }
          if (code[i] === '\n') break;
          if (code[i] === quote) { i++; closed = true; break; }
          i++;
        }
        if (!closed) {
          return { kind: 'unclosed_string', line: openLine, ch: quote };
        }
        prevSig = 'str';
        continue;
      }
      if (ch === '`') {
        const openLine = line;
        i++;
        let closed = false;
        let depth = 0;
        while (i < len) {
          if (code[i] === '\\') { i += 2; continue; }
          if (code[i] === '\n') { line++; i++; continue; }
          if (depth === 0 && code[i] === '`') { i++; closed = true; break; }
          if (code[i] === '$' && code[i + 1] === '{') { depth++; i += 2; continue; }
          if (depth > 0 && code[i] === '{') { depth++; i++; continue; }
          if (depth > 0 && code[i] === '}') { depth--; i++; continue; }
          i++;
        }
        if (!closed) {
          return { kind: 'unclosed_string', line: openLine, ch: '`' };
        }
        prevSig = 'str';
        continue;
      }
      if (ch === '(' || ch === '{' || ch === '[') {
        stack.push({ ch, line });
        prevSig = ch;
        i++;
        continue;
      }
      if (ch === ')' || ch === '}' || ch === ']') {
        const expected = ch === ')' ? '(' : ch === '}' ? '{' : '[';
        if (stack.length === 0) {
          return { kind: 'extra_closing', line, ch };
        }
        const top = stack[stack.length - 1];
        if (top.ch !== expected) {
          return { kind: 'mismatched_bracket', line, ch, expectedOpen: top.ch, openLine: top.line };
        }
        stack.pop();
        prevSig = ch;
        i++;
        continue;
      }
      prevSig = ch;
      i++;
    }

    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      return { kind: 'unclosed_bracket', line: unclosed.line, ch: unclosed.ch };
    }
    return null;
  }

  /**
   * Inject inline `__tick(line)` checks into all while / do-while / for loops
   * without adding any newline characters so line numbers remain 100% identical.
   */
  function instrumentLoops(code) {
    const tokens = tokenize(code);
    const sig = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'ws' && tokens[i].type !== 'comment') {
        sig.push(tokens[i]);
      }
    }

    // Collect edits: { start, end, text } applied from end to start
    const edits = [];

    for (let idx = 0; idx < sig.length; idx++) {
      const tok = sig[idx];
      if (tok.type !== 'ident') continue;
      if (tok.value !== 'while' && tok.value !== 'for') continue;
      // Skip property access like obj.for or obj.while
      if (idx > 0 && sig[idx - 1].type === 'punct' && sig[idx - 1].value === '.') continue;

      const openParen = sig[idx + 1];
      if (!openParen || openParen.type !== 'punct' || openParen.value !== '(') continue;

      // Find matching ')'
      let depth = 0;
      let closeIdx = -1;
      const topSemicolons = [];
      for (let j = idx + 1; j < sig.length; j++) {
        const t = sig[j];
        if (t.type === 'punct' && t.value === '(') depth++;
        else if (t.type === 'punct' && t.value === ')') {
          depth--;
          if (depth === 0) {
            closeIdx = j;
            break;
          }
        } else if (depth === 1 && t.type === 'punct' && t.value === ';') {
          topSemicolons.push(t);
        }
      }
      if (closeIdx === -1) continue;

      const closeParen = sig[closeIdx];
      const loopLine = tok.line;

      if (tok.value === 'while') {
        // Transform `while (COND)` -> `while ((__tick(L), (COND)))`
        // Works for both `while (cond) { ... }`, `while (cond);`, and `do { ... } while (cond)`!
        const innerStart = openParen.end;
        const innerEnd = closeParen.start;
        edits.push({ start: innerStart, end: innerStart, text: '(__tick(' + loopLine + '),(' });
        edits.push({ start: innerEnd, end: innerEnd, text: '))' });
      } else if (tok.value === 'for') {
        if (topSemicolons.length >= 2) {
          // Standard C-style `for (init; cond; step)`
          const semi1 = topSemicolons[0];
          const semi2 = topSemicolons[1];
          const condText = code.slice(semi1.end, semi2.start).trim();
          if (condText.length === 0) {
            edits.push({ start: semi1.end, end: semi2.start, text: '(__tick(' + loopLine + '),true)' });
          } else {
            edits.push({ start: semi1.end, end: semi1.end, text: '(__tick(' + loopLine + '),(' });
            edits.push({ start: semi2.start, end: semi2.start, text: '))' });
          }
        } else {
          // `for (let x of arr)` or `for (let k in obj)` -> inject right after `{` if present
          const bodyTok = sig[closeIdx + 1];
          if (bodyTok && bodyTok.type === 'punct' && bodyTok.value === '{') {
            edits.push({ start: bodyTok.end, end: bodyTok.end, text: '__tick(' + loopLine + ');' });
          }
        }
      }
    }

    if (edits.length === 0) return code;

    // Sort descending by position (if equal position, preserve insertion order cleanly)
    edits.sort((a, b) => b.start - a.start || b.end - a.end);
    let out = code;
    for (let i = 0; i < edits.length; i++) {
      const e = edits[i];
      out = out.slice(0, e.start) + e.text + out.slice(e.end);
    }
    return out;
  }

  School.loopGuard = {
    tokenize,
    findUnclosedSyntax,
    instrumentLoops
  };
})(typeof self !== 'undefined' ? self : window);
