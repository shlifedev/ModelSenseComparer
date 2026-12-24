/* FourthDeskEngine — Offline JS tokenizer, loop guard, X-ray tracer, Korean error translator & line explainer */
(function (globalScope) {
  'use strict';

  const KEYWORDS = new Set([
    'const', 'let', 'var', 'function', 'return', 'if', 'else',
    'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue',
    'new', 'typeof', 'of', 'in', 'try', 'catch', 'finally', 'throw',
    'class', 'this', 'async', 'await', 'void', 'delete', 'instanceof'
  ]);

  const LITERAL_KEYWORDS = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);

  const REGEX_PREV_KEYWORDS = new Set([
    'return', 'case', 'throw', 'typeof', 'void', 'in', 'of', 'new', 'delete', 'else', 'do'
  ]);

  const REGEX_PREV_PUNCS = new Set([
    '(', '[', '{', ',', ';', ':', '?', '=', '==', '===', '!=', '!==',
    '!', '&&', '||', '??', '+', '-', '*', '/', '%', '<', '>', '<=', '>=',
    '+=', '-=', '*=', '/=', '%=', '=>', '...'
  ]);

  const KOREAN_TYPO_MAP = {
    'ㅣㄷㅅ': 'let',
    'ㅊㅐㅜㄴㅅ': 'const',
    'ㅍㅁㄱ': 'var',
    'ㅑㄹ': 'if',
    'ㄷㅣㄴㄷ': 'else',
    'ㄹㅐㄱ': 'for',
    'ㅈㅗㅑㅣㄷ': 'while',
    'ㄱㄷ셔구': 'return',
    'ㄹㅕㅜㅊ샤ㅐㅜ': 'function',
    'ㅅㄱㅕㄷ': 'true',
    'ㄹㅁㅣㄴㄷ': 'false'
  };

  const SMART_CHAR_MAP = {
    '\u201C': '"',
    '\u201D': '"',
    '\u2018': "'",
    '\u2019': "'",
    '\uFF1B': ';',
    '\uFF08': '(',
    '\uFF09': ')',
    '\uFF1D': '=',
    '\uFF0C': ','
  };

  // Detect exact wrapper line offset for `new Function` in the current JS engine
  const FUNC_LINE_OFFSET = (function detectOffset() {
    try {
      const fn = new Function('__probe', 'throw new Error("__PROBE__");');
      fn();
    } catch (e) {
      const stack = String(e && e.stack ? e.stack : '');
      const m = stack.match(/<anonymous>:(\d+):\d+/) || stack.match(/Function:(\d+):\d+/) || stack.match(/:(\d+):\d+/);
      if (m) {
        const lineNum = parseInt(m[1], 10);
        if (lineNum >= 1 && lineNum <= 5) return lineNum - 1;
      }
    }
    return 2;
  })();

  class LoopGuardError extends Error {
    constructor(line, maxIterations) {
      super('반복문이 멈추지 않아 안전하게 중단했어요 (' + line + '번째 줄)');
      this.name = 'LoopGuardError';
      this.line = line;
      this.maxIterations = maxIterations;
    }
  }

  function isIdentStart(ch) {
    if (!ch) return false;
    const code = ch.charCodeAt(0);
    return (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      ch === '_' || ch === '$' ||
      code >= 0xAC00 && code <= 0xD7A3 ||
      code >= 0x3131 && code <= 0x318E
    );
  }

  function isIdentPart(ch) {
    if (!ch) return false;
    const code = ch.charCodeAt(0);
    return isIdentStart(ch) || (code >= 48 && code <= 57);
  }

  function tokenize(code) {
    const tokens = [];
    const issues = [];
    const len = code.length;
    let i = 0;
    let line = 1;
    let col = 1;
    let lastSig = null;

    function pushToken(type, value, start, startLine, startCol) {
      const tok = { type, value, start, end: i, line: startLine, col: startCol };
      tokens.push(tok);
      if (type !== 'ws' && type !== 'newline' && type !== 'comment') {
        lastSig = tok;
      }
      return tok;
    }

    function canStartRegex() {
      if (!lastSig) return true;
      if (lastSig.type === 'keyword' && REGEX_PREV_KEYWORDS.has(lastSig.value)) return true;
      if (lastSig.type === 'punc' && REGEX_PREV_PUNCS.has(lastSig.value)) return true;
      return false;
    }

    while (i < len) {
      const start = i;
      const startLine = line;
      const startCol = col;
      const ch = code[i];

      // Newline
      if (ch === '\n') {
        i++;
        pushToken('newline', '\n', start, startLine, startCol);
        line++;
        col = 1;
        continue;
      }

      if (ch === '\r') {
        if (code[i + 1] === '\n') {
          i += 2;
          pushToken('newline', '\r\n', start, startLine, startCol);
        } else {
          i++;
          pushToken('newline', '\r', start, startLine, startCol);
        }
        line++;
        col = 1;
        continue;
      }

      // Whitespace
      if (ch === ' ' || ch === '\t') {
        while (i < len && (code[i] === ' ' || code[i] === '\t')) {
          i++;
          col++;
        }
        pushToken('ws', code.slice(start, i), start, startLine, startCol);
        continue;
      }

      // Line comment
      if (ch === '/' && code[i + 1] === '/') {
        i += 2;
        col += 2;
        while (i < len && code[i] !== '\n' && code[i] !== '\r') {
          i++;
          col++;
        }
        pushToken('comment', code.slice(start, i), start, startLine, startCol);
        continue;
      }

      // Block comment
      if (ch === '/' && code[i + 1] === '*') {
        i += 2;
        col += 2;
        let closed = false;
        while (i < len) {
          if (code[i] === '*' && code[i + 1] === '/') {
            i += 2;
            col += 2;
            closed = true;
            break;
          }
          if (code[i] === '\n') {
            line++;
            col = 1;
          } else {
            col++;
          }
          i++;
        }
        if (!closed) {
          issues.push({ kind: 'unclosed_comment', line: startLine, col: startCol });
        }
        pushToken('comment', code.slice(start, i), start, startLine, startCol);
        continue;
      }

      // Strings: ' or "
      if (ch === '"' || ch === "'") {
        const quote = ch;
        i++;
        col++;
        let closed = false;
        while (i < len) {
          const c = code[i];
          if (c === '\\' && i + 1 < len) {
            if (code[i + 1] === '\n') {
              line++;
              col = 1;
            } else {
              col += 2;
            }
            i += 2;
            continue;
          }
          if (c === '\n' || c === '\r') {
            break;
          }
          if (c === quote) {
            i++;
            col++;
            closed = true;
            break;
          }
          i++;
          col++;
        }
        if (!closed) {
          issues.push({ kind: 'unclosed_string', quote, line: startLine, col: startCol });
        }
        pushToken('string', code.slice(start, i), start, startLine, startCol);
        continue;
      }

      // Template literal `...`
      if (ch === '`') {
        i++;
        col++;
        let closed = false;
        let exprBraceDepth = 0;
        while (i < len) {
          const c = code[i];
          if (c === '\\' && i + 1 < len) {
            if (code[i + 1] === '\n') {
              line++;
              col = 1;
            } else {
              col += 2;
            }
            i += 2;
            continue;
          }
          if (c === '$' && code[i + 1] === '{') {
            exprBraceDepth++;
            i += 2;
            col += 2;
            continue;
          }
          if (exprBraceDepth > 0) {
            if (c === '{') exprBraceDepth++;
            else if (c === '}') exprBraceDepth--;
            if (c === '\n') { line++; col = 1; } else { col++; }
            i++;
            continue;
          }
          if (c === '`') {
            i++;
            col++;
            closed = true;
            break;
          }
          if (c === '\n') { line++; col = 1; } else { col++; }
          i++;
        }
        if (!closed) {
          issues.push({ kind: 'unclosed_string', quote: '`', line: startLine, col: startCol });
        }
        pushToken('string', code.slice(start, i), start, startLine, startCol);
        continue;
      }

      // Regex literal
      if (ch === '/' && canStartRegex()) {
        let j = i + 1;
        let inClass = false;
        let valid = false;
        while (j < len) {
          const c = code[j];
          if (c === '\n' || c === '\r') break;
          if (c === '\\') { j += 2; continue; }
          if (c === '[') inClass = true;
          else if (c === ']') inClass = false;
          else if (c === '/' && !inClass) { valid = true; j++; break; }
          j++;
        }
        if (valid) {
          while (j < len && /[a-z]/i.test(code[j])) j++;
          col += (j - i);
          i = j;
          pushToken('regex', code.slice(start, i), start, startLine, startCol);
          continue;
        }
      }

      // Numbers
      if ((ch >= '0' && ch <= '9') || (ch === '.' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
        if (ch === '0' && (code[i + 1] === 'x' || code[i + 1] === 'X')) {
          i += 2;
          col += 2;
          while (i < len && /[0-9a-fA-F_]/.test(code[i])) { i++; col++; }
        } else {
          while (i < len && /[0-9_]/.test(code[i])) { i++; col++; }
          if (code[i] === '.' && /[0-9]/.test(code[i + 1] || '')) {
            i++; col++;
            while (i < len && /[0-9_]/.test(code[i])) { i++; col++; }
          }
          if ((code[i] === 'e' || code[i] === 'E') && /[0-9+-]/.test(code[i + 1] || '')) {
            i++; col++;
            if (code[i] === '+' || code[i] === '-') { i++; col++; }
            while (i < len && /[0-9]/.test(code[i])) { i++; col++; }
          }
        }
        pushToken('number', code.slice(start, i), start, startLine, startCol);
        continue;
      }

      // Identifiers & Keywords
      if (isIdentStart(ch)) {
        while (i < len && isIdentPart(code[i])) {
          i++;
          col++;
        }
        const word = code.slice(start, i);
        if (KEYWORDS.has(word)) {
          pushToken('keyword', word, start, startLine, startCol);
        } else if (LITERAL_KEYWORDS.has(word)) {
          pushToken('literal', word, start, startLine, startCol);
        } else {
          if (KOREAN_TYPO_MAP[word]) {
            issues.push({ kind: 'korean_typo', word, suggestion: KOREAN_TYPO_MAP[word], line: startLine, col: startCol });
          }
          pushToken('ident', word, start, startLine, startCol);
        }
        continue;
      }

      // Smart quotes / full-width punctuation check
      if (SMART_CHAR_MAP[ch]) {
        issues.push({ kind: 'smart_char', char: ch, suggestion: SMART_CHAR_MAP[ch], line: startLine, col: startCol });
        i++;
        col++;
        pushToken('unknown', ch, start, startLine, startCol);
        continue;
      }

      // Multi-char operators
      const three = code.slice(i, i + 3);
      if (three === '===' || three === '!==' || three === '...' || three === '**=') {
        i += 3;
        col += 3;
        pushToken('punc', three, start, startLine, startCol);
        continue;
      }

      const two = code.slice(i, i + 2);
      if (
        two === '==' || two === '!=' || two === '<=' || two === '>=' ||
        two === '&&' || two === '||' || two === '??' || two === '=>' ||
        two === '++' || two === '--' || two === '+=' || two === '-=' ||
        two === '*=' || two === '/=' || two === '%=' || two === '**' ||
        two === '?.'
      ) {
        i += 2;
        col += 2;
        pushToken('punc', two, start, startLine, startCol);
        continue;
      }

      // Single-char punctuation
      i++;
      col++;
      pushToken('punc', ch, start, startLine, startCol);
    }

    return { tokens, issues };
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatValue(val, maxLen) {
    const limit = maxLen || 28;
    if (val === undefined) return '비어 있음 (undefined)';
    if (val === null) return '없음 (null)';
    if (typeof val === 'boolean') return val ? '참 (true)' : '거짓 (false)';
    if (typeof val === 'number') {
      if (Number.isNaN(val)) return '숫자 아님 (NaN)';
      if (!Number.isFinite(val)) return val > 0 ? '무한대' : '-무한대';
      return Number.isInteger(val) ? String(val) : String(Math.round(val * 100) / 100);
    }
    if (typeof val === 'string') {
      const clean = val.replace(/\s+/g, ' ');
      const clipped = clean.length > limit ? clean.slice(0, limit - 1) + '…' : clean;
      return '"' + clipped + '"';
    }
    if (typeof val === 'function') {
      return (val.name ? val.name : '익명') + '()';
    }
    if (Array.isArray(val)) {
      if (val.length === 0) return '[] (빈 목록)';
      const preview = val.slice(0, 3).map(function (item) {
        if (item && typeof item === 'object' && 'name' in item && 'price' in item) {
          return item.name + ' ' + item.price;
        }
        return formatValue(item, 10);
      }).join(', ');
      const suffix = val.length > 3 ? ', …' : '';
      return '[' + preview + suffix + '] (' + val.length + '개)';
    }
    if (typeof val === 'object') {
      // Friendly formatting for DOM elements, NodeLists, and Dates
      if (val instanceof Date) {
        return Number.isNaN(val.getTime()) ? '날짜 아님' : val.toISOString().slice(0, 10);
      }
      if (typeof val.nodeType === 'number' && val.nodeType === 1 && typeof val.tagName === 'string') {
        const tag = val.tagName.toLowerCase();
        const idPart = val.id ? ('#' + val.id) : '';
        const clsPart = (!idPart && typeof val.className === 'string' && val.className.trim())
          ? ('.' + val.className.trim().split(/\s+/)[0])
          : '';
        return '<' + tag + idPart + clsPart + '>';
      }
      if (typeof val.length === 'number' && typeof val.item === 'function') {
        const first = val[0] ? formatValue(val[0], 14) : '';
        return first ? ('[' + first + ' 등 ' + val.length + '개 요소]') : ('[요소 ' + val.length + '개]');
      }
      const keys = Object.keys(val);
      if (keys.length === 0) return '{}';
      const pairs = keys.slice(0, 2).map(function (k) {
        return k + ': ' + formatValue(val[k], 10);
      }).join(', ');
      return '{ ' + pairs + (keys.length > 2 ? ', …' : '') + ' }';
    }
    return String(val);
  }

  function highlightCode(code, xrayByLine, showXray) {
    const { tokens } = tokenize(code);
    const lines = [[]];
    let currentLine = 0;

    for (let idx = 0; idx < tokens.length; idx++) {
      const tok = tokens[idx];
      if (tok.type === 'newline') {
        currentLine++;
        lines.push([]);
        continue;
      }
      const nextSig = findNextSig(tokens, idx);
      let cls = '';
      if (tok.type === 'keyword') cls = 'tok-kw';
      else if (tok.type === 'literal') cls = 'tok-lit';
      else if (tok.type === 'string') cls = 'tok-str';
      else if (tok.type === 'number') cls = 'tok-num';
      else if (tok.type === 'comment') cls = 'tok-com';
      else if (tok.type === 'regex') cls = 'tok-str';
      else if (tok.type === 'ident' && nextSig && nextSig.value === '(') cls = 'tok-fn';
      else if (tok.type === 'punc' && /[=+\-*/<>!&|?:]/.test(tok.value)) cls = 'tok-op';

      // Multi-line comment or template literal: split across lines safely
      if (tok.value.indexOf('\n') !== -1) {
        const parts = tok.value.split('\n');
        for (let p = 0; p < parts.length; p++) {
          if (p > 0) {
            currentLine++;
            lines.push([]);
          }
          const partHtml = escapeHtml(parts[p]);
          lines[currentLine].push(cls ? '<span class="' + cls + '">' + partHtml + '</span>' : partHtml);
        }
      } else {
        const html = escapeHtml(tok.value);
        lines[currentLine].push(cls ? '<span class="' + cls + '">' + html + '</span>' : html);
      }
    }

    const outLines = lines.map(function (parts, idx) {
      const lineNum = idx + 1;
      let lineHtml = parts.join('');
      if (showXray && xrayByLine && xrayByLine[lineNum]) {
        const info = xrayByLine[lineNum];
        const kindClass = info.kind === 'cond-true' ? 'xray-true'
          : info.kind === 'cond-false' ? 'xray-false'
          : info.kind === 'loop' ? 'xray-loop'
          : info.kind === 'ret' ? 'xray-ret'
          : 'xray-val';
        lineHtml += '<span class="xray-pill ' + kindClass + '" aria-hidden="true">' + escapeHtml(info.text) + '</span>';
      }
      return lineHtml;
    });

    // Ensure trailing empty line renders same height as textarea
    if (outLines.length > 0 && outLines[outLines.length - 1] === '') {
      outLines[outLines.length - 1] = ' ';
    }
    return outLines.join('\n');
  }

  function findNextSig(tokens, idx) {
    for (let j = idx + 1; j < tokens.length; j++) {
      const t = tokens[j];
      if (t.type !== 'ws' && t.type !== 'newline' && t.type !== 'comment') return t;
    }
    return null;
  }

  function findPrevSig(tokens, idx) {
    for (let j = idx - 1; j >= 0; j--) {
      const t = tokens[j];
      if (t.type !== 'ws' && t.type !== 'newline' && t.type !== 'comment') return t;
    }
    return null;
  }

  function findMatchingClose(tokens, openIdx, openChar, closeChar) {
    let depth = 0;
    for (let j = openIdx; j < tokens.length; j++) {
      const t = tokens[j];
      if (t.type === 'punc') {
        if (t.value === openChar) depth++;
        else if (t.value === closeChar) {
          depth--;
          if (depth === 0) return j;
        }
      }
    }
    return -1;
  }

  function findStatementEnd(tokens, startIdx) {
    let paren = 0;
    let brace = 0;
    let bracket = 0;
    for (let j = startIdx; j < tokens.length; j++) {
      const t = tokens[j];
      if (t.type === 'punc') {
        if (t.value === '(') paren++;
        else if (t.value === ')') paren = Math.max(0, paren - 1);
        else if (t.value === '{') brace++;
        else if (t.value === '}') {
          if (brace === 0 && paren === 0 && bracket === 0) return j - 1;
          brace--;
        }
        else if (t.value === '[') bracket++;
        else if (t.value === ']') bracket = Math.max(0, bracket - 1);
        else if (t.value === ';' && paren === 0 && brace === 0 && bracket === 0) {
          return j;
        }
      } else if (t.type === 'newline' && paren === 0 && brace === 0 && bracket === 0) {
        // Check if previous non-ws token ends an incomplete expression (e.g. operator)
        const prev = findPrevSig(tokens, j);
        const next = findNextSig(tokens, j);
        const endsWithOp = prev && prev.type === 'punc' && /[=+\-*/<>!&|?:,.]/.test(prev.value) && prev.value !== '++' && prev.value !== '--';
        const startsWithChain = next && next.type === 'punc' && (next.value === '.' || next.value === '?.' || next.value === '?');
        if (!endsWithOp && !startsWithChain) {
          return j - 1;
        }
      }
    }
    return tokens.length - 1;
  }

  // Build loop-guard-only edits or full X-ray + loop-guard instrumented JS
  function instrumentCode(code, mode) {
    const { tokens } = tokenize(code);
    const edits = []; // { start, end, text }
    const fullMode = mode !== 'loop-only';

    // Track paren/brace context at each token
    const parenDepth = new Array(tokens.length).fill(0);
    const bracketDepth = new Array(tokens.length).fill(0);
    let pD = 0;
    let bD = 0;
    for (let i = 0; i < tokens.length; i++) {
      parenDepth[i] = pD;
      bracketDepth[i] = bD;
      if (tokens[i].type === 'punc') {
        if (tokens[i].value === '(') pD++;
        else if (tokens[i].value === ')') pD = Math.max(0, pD - 1);
        else if (tokens[i].value === '[') bD++;
        else if (tokens[i].value === ']') bD = Math.max(0, bD - 1);
      }
    }

    // Track indices that start a braceless control body (don't append trailing statements there)
    const bracelessBodyStarts = new Set();

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];

      // 1. Loop guards: while / for / do
      if (tok.type === 'keyword' && (tok.value === 'while' || tok.value === 'for')) {
        const nextIdx = findNextSigIdx(tokens, i);
        if (nextIdx !== -1 && tokens[nextIdx].value === '(') {
          const closeIdx = findMatchingClose(tokens, nextIdx, '(', ')');
          if (closeIdx !== -1) {
            const afterIdx = findNextSigIdx(tokens, closeIdx);
            if (afterIdx !== -1 && tokens[afterIdx].value === '{') {
              edits.push({
                start: tokens[afterIdx].end,
                end: tokens[afterIdx].end,
                text: ' __t.loop(' + tok.line + '); '
              });
            } else if (afterIdx !== -1) {
              // Braceless single-statement loop: wrap body in { __t.loop(line); ... }
              bracelessBodyStarts.add(afterIdx);
              const stmtEnd = findStatementEnd(tokens, afterIdx);
              if (stmtEnd >= afterIdx) {
                edits.push({
                  start: tokens[afterIdx].start,
                  end: tokens[afterIdx].start,
                  text: '{ __t.loop(' + tok.line + '); '
                });
                edits.push({
                  start: tokens[stmtEnd].end,
                  end: tokens[stmtEnd].end,
                  text: ' }'
                });
              }
            }
          }
        }
        continue;
      }

      if (tok.type === 'keyword' && tok.value === 'do') {
        const nextIdx = findNextSigIdx(tokens, i);
        if (nextIdx !== -1 && tokens[nextIdx].value === '{') {
          edits.push({
            start: tokens[nextIdx].end,
            end: tokens[nextIdx].end,
            text: ' __t.loop(' + tok.line + '); '
          });
        }
        continue;
      }

      // Mark braceless if/else bodies
      if (tok.type === 'keyword' && tok.value === 'if') {
        const nextIdx = findNextSigIdx(tokens, i);
        if (nextIdx !== -1 && tokens[nextIdx].value === '(') {
          const closeIdx = findMatchingClose(tokens, nextIdx, '(', ')');
          if (closeIdx !== -1) {
            const afterIdx = findNextSigIdx(tokens, closeIdx);
            if (afterIdx !== -1 && tokens[afterIdx].value !== '{') {
              bracelessBodyStarts.add(afterIdx);
            }
            if (fullMode) {
              const condText = code.slice(tokens[nextIdx].end, tokens[closeIdx].start).trim();
              const shortLabel = condText.replace(/\s+/g, ' ').slice(0, 24);
              edits.push({
                start: tokens[nextIdx].end,
                end: tokens[nextIdx].end,
                text: '__t.cond(' + tok.line + ', ('
              });
              edits.push({
                start: tokens[closeIdx].start,
                end: tokens[closeIdx].start,
                text: '), ' + JSON.stringify(shortLabel) + ')'
              });
            }
          }
        }
        continue;
      }

      if (tok.type === 'keyword' && tok.value === 'else') {
        const afterIdx = findNextSigIdx(tokens, i);
        if (afterIdx !== -1 && tokens[afterIdx].value !== '{' && tokens[afterIdx].value !== 'if') {
          bracelessBodyStarts.add(afterIdx);
        }
        continue;
      }

      if (!fullMode) continue;

      // 2. return expr;
      if (tok.type === 'keyword' && tok.value === 'return') {
        // Check if anything is on the same line before newline / ; / }
        let k = i + 1;
        while (k < tokens.length && (tokens[k].type === 'ws' || tokens[k].type === 'comment')) k++;
        if (k < tokens.length && tokens[k].type !== 'newline' && tokens[k].value !== ';' && tokens[k].value !== '}') {
          const stmtEnd = findStatementEnd(tokens, k);
          if (stmtEnd >= k) {
            const hasSemi = tokens[stmtEnd].value === ';';
            const exprEndPos = hasSemi ? tokens[stmtEnd].start : tokens[stmtEnd].end;
            edits.push({
              start: tokens[k].start,
              end: tokens[k].start,
              text: '__t.ret(' + tok.line + ', ('
            });
            edits.push({
              start: exprEndPos,
              end: exprEndPos,
              text: '))'
            });
          }
        }
        continue;
      }

      // 3. Variable declarations: const/let/var name = expr; (not inside parens like for(...))
      if (
        tok.type === 'keyword' &&
        (tok.value === 'const' || tok.value === 'let' || tok.value === 'var') &&
        parenDepth[i] === 0 && bracketDepth[i] === 0 &&
        !bracelessBodyStarts.has(i)
      ) {
        const nameIdx = findNextSigIdx(tokens, i);
        const eqIdx = nameIdx !== -1 ? findNextSigIdx(tokens, nameIdx) : -1;
        if (
          nameIdx !== -1 && tokens[nameIdx].type === 'ident' &&
          eqIdx !== -1 && tokens[eqIdx].value === '='
        ) {
          const stmtEnd = findStatementEnd(tokens, eqIdx + 1);
          if (stmtEnd >= eqIdx + 1) {
            // Skip multi-declaration statements containing top-level comma
            let hasTopComma = false;
            let pd = 0, bd = 0, brd = 0;
            for (let m = eqIdx + 1; m <= stmtEnd; m++) {
              const mv = tokens[m].value;
              if (mv === '(') pd++; else if (mv === ')') pd--;
              else if (mv === '[') bd++; else if (mv === ']') bd--;
              else if (mv === '{') brd++; else if (mv === '}') brd--;
              else if (mv === ',' && pd === 0 && bd === 0 && brd === 0) { hasTopComma = true; break; }
            }
            if (!hasTopComma) {
              const varName = tokens[nameIdx].value;
              const hasSemi = tokens[stmtEnd].value === ';';
              const insertPos = tokens[stmtEnd].end;
              const prefix = hasSemi ? ' ' : '; ';
              edits.push({
                start: insertPos,
                end: insertPos,
                text: prefix + '__t.decl(' + tok.line + ', ' + JSON.stringify(varName) + ', ' + varName + ');'
              });
            }
          }
        }
        continue;
      }

      // 4. Statement-level assignments (x = ..., x += ..., x++, x--) and arr.push(...)
      if (
        tok.type === 'ident' &&
        parenDepth[i] === 0 && bracketDepth[i] === 0 &&
        !bracelessBodyStarts.has(i)
      ) {
        const prev = findPrevSig(tokens, i);
        const isStmtStart = !prev || prev.value === ';' || prev.value === '{' || prev.value === '}' || prev.line < tok.line;
        if (!isStmtStart) continue;

        const nextIdx = findNextSigIdx(tokens, i);
        if (nextIdx === -1) continue;
        const nextTok = tokens[nextIdx];

        // x = ..., x += ..., x -= ..., x *= ..., x /= ..., x++, x--
        const isAssignOp = nextTok.type === 'punc' && (
          nextTok.value === '=' || nextTok.value === '+=' || nextTok.value === '-=' ||
          nextTok.value === '*=' || nextTok.value === '/=' || nextTok.value === '%=' ||
          nextTok.value === '++' || nextTok.value === '--'
        );

        if (isAssignOp) {
          const stmtEnd = findStatementEnd(tokens, nextIdx);
          if (stmtEnd >= nextIdx) {
            const hasSemi = tokens[stmtEnd].value === ';';
            const prefix = hasSemi ? ' ' : '; ';
            edits.push({
              start: tokens[stmtEnd].end,
              end: tokens[stmtEnd].end,
              text: prefix + '__t.assign(' + tok.line + ', ' + JSON.stringify(tok.value) + ', ' + tok.value + ');'
            });
          }
          continue;
        }

        // arr.push(...) / arr.pop() / arr.splice(...)
        if (nextTok.type === 'punc' && nextTok.value === '.') {
          const methodIdx = findNextSigIdx(tokens, nextIdx);
          const callIdx = methodIdx !== -1 ? findNextSigIdx(tokens, methodIdx) : -1;
          if (
            methodIdx !== -1 &&
            (tokens[methodIdx].value === 'push' || tokens[methodIdx].value === 'pop' || tokens[methodIdx].value === 'unshift' || tokens[methodIdx].value === 'shift' || tokens[methodIdx].value === 'splice') &&
            callIdx !== -1 && tokens[callIdx].value === '('
          ) {
            const stmtEnd = findStatementEnd(tokens, callIdx);
            if (stmtEnd >= callIdx) {
              const hasSemi = tokens[stmtEnd].value === ';';
              const prefix = hasSemi ? ' ' : '; ';
              edits.push({
                start: tokens[stmtEnd].end,
                end: tokens[stmtEnd].end,
                text: prefix + '__t.assign(' + tok.line + ', ' + JSON.stringify(tok.value) + ', ' + tok.value + ');'
              });
            }
          }
        }
      }
    }

    // Apply edits from back to front (preserving order for identical start positions!)
    // Sort by start desc; for ties, preserve insertion order reversed? No: if two edits are at same position,
    // wait: wrap-end vs wrap-start never share the exact same index except empty expressions.
    // To keep same-position edits deterministic, assign original index.
    const indexed = edits.map(function (e, idx) { return { start: e.start, end: e.end, text: e.text, idx }; });
    indexed.sort(function (a, b) {
      if (b.start !== a.start) return b.start - a.start;
      return b.idx - a.idx;
    });

    let result = code;
    for (let k = 0; k < indexed.length; k++) {
      const e = indexed[k];
      result = result.slice(0, e.start) + e.text + result.slice(e.end);
    }
    return result;
  }

  function findNextSigIdx(tokens, idx) {
    for (let j = idx + 1; j < tokens.length; j++) {
      const t = tokens[j];
      if (t.type !== 'ws' && t.type !== 'newline' && t.type !== 'comment') return j;
    }
    return -1;
  }

  // Create a tracer object for an execution session
  function createTracer(maxLoopIterations) {
    const maxIter = maxLoopIterations || 2500;
    const prevValues = Object.create(null);
    let currentBatch = [];
    let loopHits = Object.create(null);
    let totalLoopsInTurn = 0;

    function cloneSummary(val) {
      if (val && typeof val === 'object' && (val instanceof Date || typeof val.nodeType === 'number' || typeof val.item === 'function')) {
        return formatValue(val);
      }
      if (Array.isArray(val)) return val.slice(0, 6);
      if (val && typeof val === 'object') {
        const copy = {};
        const keys = Object.keys(val).slice(0, 6);
        for (let i = 0; i < keys.length; i++) copy[keys[i]] = val[keys[i]];
        return copy;
      }
      return val;
    }

    function beginTurn() {
      currentBatch = [];
      loopHits = Object.create(null);
      totalLoopsInTurn = 0;
    }

    function recordStep(step) {
      if (currentBatch.length < 120) {
        currentBatch.push(step);
      }
    }

    const hooks = {
      loop: function (line) {
        totalLoopsInTurn++;
        if (totalLoopsInTurn > maxIter) {
          throw new LoopGuardError(line, maxIter);
        }
        loopHits[line] = (loopHits[line] || 0) + 1;
        if (loopHits[line] <= 8) {
          recordStep({
            kind: 'loop',
            line,
            text: loopHits[line] + '번째 반복',
            detail: line + '번 줄 반복문 (' + loopHits[line] + '번째 실행)'
          });
        }
        return true;
      },
      cond: function (line, value, label) {
        const passed = Boolean(value);
        recordStep({
          kind: passed ? 'cond-true' : 'cond-false',
          line,
          passed,
          text: passed ? '참 (통과)' : '거짓 (건너뜀)',
          detail: label + ' → ' + (passed ? '참이라 안쪽을 실행해요' : '거짓이라 건너뛰어요')
        });
        return value;
      },
      decl: function (line, name, value) {
        const formatted = formatValue(value);
        prevValues[name] = formatted;
        recordStep({
          kind: 'val',
          line,
          name,
          value: cloneSummary(value),
          text: name + ' = ' + formatted,
          detail: name + '에 ' + formatted + ' 저장'
        });
      },
      assign: function (line, name, value) {
        const formatted = formatValue(value);
        const before = prevValues[name];
        prevValues[name] = formatted;
        const changed = before !== undefined && before !== formatted && before.length < 18 && formatted.length < 18;
        const text = changed ? (name + ': ' + before + ' → ' + formatted) : (name + ' = ' + formatted);
        recordStep({
          kind: 'val',
          line,
          name,
          value: cloneSummary(value),
          text,
          detail: changed ? (name + '이(가) ' + before + '에서 ' + formatted + '(으)로 바뀜') : (name + ' = ' + formatted)
        });
      },
      ret: function (line, value) {
        const formatted = formatValue(value);
        recordStep({
          kind: 'ret',
          line,
          value: cloneSummary(value),
          text: '돌려줌 → ' + formatted,
          detail: '결과로 ' + formatted + ' 돌려줌'
        });
        return value;
      }
    };

    function getSummary() {
      const byLine = {};
      for (let i = 0; i < currentBatch.length; i++) {
        const step = currentBatch[i];
        byLine[step.line] = { kind: step.kind, text: step.text };
      }
      // Show total loop count clearly on loop header lines
      const loopLines = Object.keys(loopHits);
      for (let i = 0; i < loopLines.length; i++) {
        const ln = Number(loopLines[i]);
        byLine[ln] = { kind: 'loop', text: loopHits[ln] + '번 반복됨' };
      }
      return {
        steps: currentBatch.slice(),
        byLine,
        loopHits: Object.assign({}, loopHits)
      };
    }

    return { hooks, beginTurn, getSummary };
  }

  // Safely compile user code with syntax check + fallback instrumentation
  function compileSafe(code, paramNames, extraFooter) {
    const footer = extraFooter || '';
    const params = ['__t'].concat(paramNames || []);

    // Step 1: Validate raw user code syntax first (never blame instrumentation!)
    try {
      new Function(...(paramNames || []), code + '\n' + footer);
    } catch (syntaxErr) {
      return { ok: false, error: syntaxErr };
    }

    // Step 2: Try full X-ray + loop-guard instrumentation
    try {
      const fullSrc = instrumentCode(code, 'full') + '\n' + footer;
      const fn = new Function(...params, fullSrc);
      return { ok: true, fn, instrumented: 'full' };
    } catch (_) {
      // Fall back to loop-guard only
      try {
        const guardedSrc = instrumentCode(code, 'loop-only') + '\n' + footer;
        const fn = new Function(...params, guardedSrc);
        return { ok: true, fn, instrumented: 'loop-only' };
      } catch (__) {
        // Final fallback: raw code (already syntax-checked)
        const fn = new Function(...params, code + '\n' + footer);
        return { ok: true, fn, instrumented: 'raw' };
      }
    }
  }

  function levenshtein(a, b) {
    const al = a.length;
    const bl = b.length;
    if (al === 0) return bl;
    if (bl === 0) return al;
    const prev = new Array(bl + 1);
    const curr = new Array(bl + 1);
    for (let j = 0; j <= bl; j++) prev[j] = j;
    for (let i = 1; i <= al; i++) {
      curr[0] = i;
      for (let j = 1; j <= bl; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= bl; j++) prev[j] = curr[j];
    }
    return prev[bl];
  }

  function findBracketMismatch(tokens) {
    const stack = [];
    const match = { ')': '(', '}': '{', ']': '[' };
    const closeOf = { '(': ')', '{': '}', '[': ']' };
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type !== 'punc') continue;
      if (t.value === '(' || t.value === '{' || t.value === '[') {
        stack.push(t);
      } else if (t.value === ')' || t.value === '}' || t.value === ']') {
        if (stack.length === 0) {
          return { kind: 'extra_close', char: t.value, expected: match[t.value], line: t.line };
        }
        const top = stack[stack.length - 1];
        if (top.value !== match[t.value]) {
          return {
            kind: 'wrong_close',
            found: t.value,
            expected: closeOf[top.value],
            openChar: top.value,
            openLine: top.line,
            line: t.line
          };
        }
        stack.pop();
      }
    }
    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      return {
        kind: 'unclosed',
        char: unclosed.value,
        expected: closeOf[unclosed.value],
        line: unclosed.line
      };
    }
    return null;
  }

  function extractErrorLine(err, totalLines) {
    if (err && typeof err.line === 'number' && err.line >= 1 && err.line <= totalLines) {
      return err.line;
    }
    const stack = String(err && err.stack ? err.stack : '');
    const patterns = [
      /<anonymous>:(\d+):\d+/,
      /Function:(\d+):\d+/,
      /eval:(\d+):\d+/
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = stack.match(patterns[i]);
      if (m) {
        const rawLine = parseInt(m[1], 10);
        const adjusted = rawLine - FUNC_LINE_OFFSET;
        if (adjusted >= 1 && adjusted <= totalLines) return adjusted;
      }
    }
    return null;
  }

  function findIdentLine(tokens, ident) {
    for (let i = 0; i < tokens.length; i++) {
      if ((tokens[i].type === 'ident' || tokens[i].type === 'unknown') && tokens[i].value === ident) {
        return tokens[i].line;
      }
    }
    return null;
  }

  function collectDeclaredNames(tokens) {
    const names = new Set();
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'keyword' && (t.value === 'const' || t.value === 'let' || t.value === 'var' || t.value === 'function')) {
        const next = findNextSig(tokens, i);
        if (next && next.type === 'ident') names.add(next.value);
      }
    }
    return Array.from(names);
  }

  function findConstNames(tokens) {
    const names = new Set();
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'keyword' && t.value === 'const') {
        const next = findNextSig(tokens, i);
        if (next && next.type === 'ident') names.add(next.value);
      }
    }
    return names;
  }

  function diagnoseError(code, err, knownNames) {
    const lines = code.split('\n');
    const totalLines = lines.length;
    const msg = String(err && err.message ? err.message : err || '알 수 없는 오류');
    const name = String(err && err.name ? err.name : 'Error');

    // 1. Loop Guard Error
    if (name === 'LoopGuardError' || err instanceof LoopGuardError) {
      const ln = err.line || 1;
      return {
        line: ln,
        kind: 'loop',
        title: '반복문이 멈추지 않아 안전하게 멈췄어요',
        explanation: ln + '번째 줄의 반복문이 2,500번 넘게 계속 돌아서 화면이 멈추기 전에 미리 중단했어요.',
        tip: '반복이 끝나는 조건이 맞는지, 안에서 숫자가 제대로 바뀌고 있는지 확인해 보세요.',
        rawMessage: msg
      };
    }

    const { tokens, issues } = tokenize(code);

    // 2. Tokenizer-detected concrete issues (most pinpoint!)
    for (let i = 0; i < issues.length; i++) {
      const issue = issues[i];
      if (issue.kind === 'unclosed_string') {
        return {
          line: issue.line,
          kind: 'syntax',
          title: '따옴표가 닫히지 않았어요',
          explanation: issue.line + '번째 줄에서 열어 둔 따옴표(' + issue.quote + ')가 끝까지 닫히지 않았어요.',
          tip: '글자가 끝나는 곳에 같은 따옴표(' + issue.quote + ')를 하나 붙여 주세요.',
          rawMessage: msg
        };
      }
      if (issue.kind === 'unclosed_comment') {
        return {
          line: issue.line,
          kind: 'syntax',
          title: '여러 줄 메모(/*)가 닫히지 않았어요',
          explanation: issue.line + '번째 줄에서 시작한 /* 주석이 닫히지 않아 그 아래 코드가 전부 메모로 처리됐어요.',
          tip: '메모가 끝나는 위치에 */ 를 적어 닫아 주세요.',
          rawMessage: msg
        };
      }
      if (issue.kind === 'smart_char') {
        return {
          line: issue.line,
          kind: 'syntax',
          title: '둥근 기호나 한글 기호가 들어갔어요',
          explanation: issue.line + '번째 줄에 코드에서 못 알아보는 기호(' + issue.char + ')가 섞여 있어요.',
          tip: '영문 키보드에서 치는 반듯한 기호(' + issue.suggestion + ')로 바꿔 주세요.',
          rawMessage: msg
        };
      }
      if (issue.kind === 'korean_typo') {
        return {
          line: issue.line,
          kind: 'syntax',
          title: '한글 자판 상태로 명령어를 치신 것 같아요',
          explanation: issue.line + '번째 줄의 "' + issue.word + '"는 한글 자판으로 "' + issue.suggestion + '"를 입력한 모양이에요.',
          tip: '한/영 키를 눌러 "' + issue.suggestion + '"로 바꿔 보세요.',
          rawMessage: msg
        };
      }
    }

    // 3. SyntaxError bracket checks
    if (name === 'SyntaxError') {
      const bracketIssue = findBracketMismatch(tokens);
      if (bracketIssue) {
        if (bracketIssue.kind === 'unclosed') {
          return {
            line: bracketIssue.line,
            kind: 'syntax',
            title: '열어 둔 괄호 ' + bracketIssue.char + ' 가 닫히지 않았어요',
            explanation: bracketIssue.line + '번째 줄에서 연 "' + bracketIssue.char + '"의 짝("' + bracketIssue.expected + '")을 끝까지 찾지 못했어요.',
            tip: '묶음이 끝나는 곳에 "' + bracketIssue.expected + '"를 하나 추가해 보세요.',
            rawMessage: msg
          };
        }
        if (bracketIssue.kind === 'extra_close') {
          return {
            line: bracketIssue.line,
            kind: 'syntax',
            title: '닫는 괄호 ' + bracketIssue.char + ' 가 하나 더 있어요',
            explanation: bracketIssue.line + '번째 줄의 "' + bracketIssue.char + '"와 짝이 맞는 여는 괄호("' + bracketIssue.expected + '")가 없어요.',
            tip: '불필요한 "' + bracketIssue.char + '"를 지우거나, 위쪽에 "' + bracketIssue.expected + '"가 빠졌는지 확인해 보세요.',
            rawMessage: msg
          };
        }
        if (bracketIssue.kind === 'wrong_close') {
          return {
            line: bracketIssue.line,
            kind: 'syntax',
            title: '괄호 짝이 서로 달라요',
            explanation: bracketIssue.openLine + '번째 줄에서 "' + bracketIssue.openChar + '"로 열었는데, ' + bracketIssue.line + '번째 줄에서 "' + bracketIssue.found + '"로 닫았어요.',
            tip: '같은 종류의 괄호("' + bracketIssue.expected + '")로 짝을 맞춰 주세요.',
            rawMessage: msg
          };
        }
      }

      // Check for common syntax mistakes like `const a = ;` or missing operator
      let errLine = extractErrorLine(err, totalLines);
      if (!errLine) {
        // Look for line with dangling operator or `= ;`
        for (let l = 0; l < lines.length; l++) {
          if (/=\s*;/.test(lines[l]) || /const\s+\w+\s*$/.test(lines[l].trim())) {
            errLine = l + 1;
            break;
          }
        }
      }
      if (/Identifier '([^']+)' has already been declared/.test(msg)) {
        const dup = RegExp.$1;
        const ln = findLastIdentLine(tokens, dup) || errLine || 1;
        return {
          line: ln,
          kind: 'syntax',
          title: '"' + dup + '" 이름을 두 번 만들었어요',
          explanation: '이미 위에서 만든 "' + dup + '"라는 이름을 ' + ln + '번째 줄에서 const/let으로 또 선언했어요.',
          tip: '기존 값을 바꾸려는 거라면 앞의 let/const를 빼고 "' + dup + ' = 새값"처럼 적어 보세요.',
          rawMessage: msg
        };
      }
      if (/Missing initializer in const declaration/.test(msg)) {
        return {
          line: errLine || 1,
          kind: 'syntax',
          title: 'const 뒤에 값이 비어 있어요',
          explanation: 'const로 변수를 만들 때는 처음부터 값을 함께(= 값) 넣어 줘야 해요.',
          tip: '예: const price = 4500; 처럼 "=" 뒤에 값을 적어 주세요.',
          rawMessage: msg
        };
      }
      return {
        line: errLine || totalLines,
        kind: 'syntax',
        title: '코드 문장에 컴퓨터가 못 알아본 부분이 있어요',
        explanation: (errLine ? errLine + '번째 줄 근처에서 ' : '') + '기호나 단어 순서가 자바스크립트 규칙과 살짝 달라요.',
        tip: '쉼표(,), 괄호, 연산자(+, -, =)가 빠지거나 겹치지 않았는지 바로 위아래 줄을 함께 봐 주세요.',
        rawMessage: msg
      };
    }

    // 4. ReferenceError: X is not defined
    if (name === 'ReferenceError') {
      const m = msg.match(/^(\S+) is not defined/) || msg.match(/Can't find variable: (\S+)/);
      const missing = m ? m[1] : null;
      const ln = extractErrorLine(err, totalLines) || (missing ? findIdentLine(tokens, missing) : null) || 1;

      if (missing) {
        const candidates = collectDeclaredNames(tokens)
          .concat(knownNames || [])
          .concat(['Math', 'String', 'Number', 'Array', 'Date', 'document', 'console']);
        let best = null;
        let bestDist = 99;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          if (c === missing) continue;
          if (c.toLowerCase() === missing.toLowerCase()) {
            best = c;
            bestDist = 0;
            break;
          }
          const d = levenshtein(missing.toLowerCase(), c.toLowerCase());
          if (d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
        if (best && bestDist <= 2) {
          return {
            line: ln,
            kind: 'reference',
            title: '"' + missing + '"는 오타인 것 같아요',
            explanation: ln + '번째 줄의 "' + missing + '"라는 이름은 만든 적이 없어요. 혹시 "' + best + '"를 쓰려던 걸까요?',
            tip: '자바스크립트는 철자와 대소문자까지 똑같아야 같은 이름으로 알아봐요. "' + best + '"로 고쳐 보세요.',
            rawMessage: msg
          };
        }
        if (/[가-힣]/.test(missing)) {
          return {
            line: ln,
            kind: 'reference',
            title: '글자에 따옴표가 빠진 것 같아요',
            explanation: ln + '번째 줄의 "' + missing + '"을 컴퓨터가 글자가 아니라 변수 이름으로 찾다가 못 찾았어요.',
            tip: '단어나 문장을 값으로 넣을 때는 "' + missing + '"처럼 따옴표로 감싸 주세요.',
            rawMessage: msg
          };
        }
        return {
          line: ln,
          kind: 'reference',
          title: '"' + missing + '"라는 이름을 찾을 수 없어요',
          explanation: ln + '번째 줄에서 "' + missing + '"을 쓰려고 했지만, 위에서 만든 적이 없는 이름이에요.',
          tip: '철자가 맞는지 확인하거나, 위쪽에서 let ' + missing + ' = ... 로 먼저 만들어 주세요.',
          rawMessage: msg
        };
      }
    }

    // 5. TypeError
    if (name === 'TypeError') {
      const ln = extractErrorLine(err, totalLines) || 1;
      if (/Assignment to constant variable/i.test(msg) || /readonly property/i.test(msg)) {
        const consts = findConstNames(tokens);
        let culprit = null;
        for (let i = 0; i < tokens.length; i++) {
          if (tokens[i].line === ln && tokens[i].type === 'ident' && consts.has(tokens[i].value)) {
            culprit = tokens[i].value;
            break;
          }
        }
        return {
          line: ln,
          kind: 'type',
          title: 'const로 만든 값은 바꿀 수 없어요',
          explanation: ln + '번째 줄에서 ' + (culprit ? '"' + culprit + '"' : '변수') + '의 값을 바꾸려 했는데, 위에서 고정 값(const)으로 선언되어 있어요.',
          tip: '값이 바뀌어야 하는 변수라면 선언할 때 const 대신 let을 써 주세요.',
          rawMessage: msg
        };
      }
      if (/is not a function/i.test(msg)) {
        return {
          line: ln,
          kind: 'type',
          title: '함수가 아닌 것을 실행하려고 했어요',
          explanation: ln + '번째 줄에서 괄호 ()를 붙여 실행한 이름이 함수가 아니에요. 메서드 이름 오타일 때 자주 나와요.',
          tip: '점(.) 뒤에 붙인 이름(예: push, floor, querySelector)의 철자와 대소문자를 확인해 보세요.',
          rawMessage: msg
        };
      }
      if (/Cannot read propert|undefined is not an object|null is not an object/i.test(msg)) {
        return {
          line: ln,
          kind: 'type',
          title: '비어 있는 값에서 속성을 꺼내려 했어요',
          explanation: ln + '번째 줄에서 점(.) 앞의 값이 비어 있어서(undefined 또는 null) 그 안을 읽지 못했어요.',
          tip: '목록 번호(index)가 범위를 벗어나지 않았는지, 또는 querySelector로 찾은 요소 이름이 HTML과 같은지 확인해 보세요.',
          rawMessage: msg
        };
      }
    }

    // 6. Fallback runtime error
    const fallbackLine = extractErrorLine(err, totalLines) || 1;
    return {
      line: fallbackLine,
      kind: 'runtime',
      title: '코드를 실행하다가 잠깐 막혔어요',
      explanation: fallbackLine + '번째 줄을 실행하는 중에 예상치 못한 문제가 생겼어요.',
      tip: '방금 바꾼 줄을 한 번 살펴보거나, "직전 정상 코드" 버튼으로 안전하게 되돌릴 수 있어요.',
      rawMessage: msg
    };
  }

  function findLastIdentLine(tokens, ident) {
    let found = null;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === 'ident' && tokens[i].value === ident) found = tokens[i].line;
    }
    return found;
  }

  // Plain-Korean 1-sentence explainer for whichever line the user's cursor is on
  function explainLine(code, lineNumber) {
    const lines = code.split('\n');
    const raw = lines[lineNumber - 1];
    if (raw === undefined) return '';
    const trimmed = raw.trim();

    if (!trimmed) {
      return '코드를 읽기 편하게 비워 둔 줄이에요. 컴퓨터는 그냥 지나가요.';
    }
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
      return '사람이 읽기 위해 적어 둔 메모(주석)예요. 컴퓨터는 이 줄을 실행하지 않아요.';
    }
    if (trimmed === '}' || trimmed === '};' || trimmed === ']);' || trimmed === '];') {
      return '위에서 열었던 묶음(함수, 조건문, 목록 등)이 여기서 끝나요.';
    }
    if (/^function\s+([a-zA-Z0-9_$가-힣]+)/.test(trimmed)) {
      const fnName = RegExp.$1;
      return '"' + fnName + '"라는 이름의 동작 묶음(함수)이에요. 버튼이나 코드가 이걸 부를 때 안쪽이 실행돼요.';
    }
    if (/^else\s+if\s*\(/.test(trimmed)) {
      return '위의 if 조건이 아닐 때, 이 괄호 안의 조건이 맞는지 한 번 더 확인하는 갈림길이에요.';
    }
    if (/^if\s*\(/.test(trimmed)) {
      return '괄호 안의 조건이 참(맞음)일 때만 바로 아래 { ... } 안의 코드를 실행해요.';
    }
    if (/^else\b/.test(trimmed)) {
      return '위의 조건들이 모두 맞지 않았을 때 대신 실행되는 갈림길이에요.';
    }
    if (/^for\s*\(\s*(?:const|let|var)\s+(\S+)\s+of\s+(\S+)\s*\)/.test(trimmed)) {
      return '"' + RegExp.$2 + '" 목록에 들어 있는 항목을 처음부터 하나씩 꺼내 "' + RegExp.$1 + '"에 담으며 반복해요.';
    }
    if (/^for\s*\(/.test(trimmed) || /^while\s*\(/.test(trimmed)) {
      return '조건이 맞는 동안 중괄호 { ... } 안의 코드를 여러 번 되풀이하는 반복문이에요.';
    }
    if (/^return\b/.test(trimmed)) {
      return '이 함수가 계산한 결과를 바깥(이 함수를 부른 곳)으로 돌려줘요.';
    }
    if (/\.push\s*\(/.test(trimmed)) {
      return '목록(배열)의 맨 뒤에 새 항목을 하나 추가하는 명령이에요.';
    }
    if (/document\.querySelector/.test(trimmed)) {
      return '화면(HTML)에서 특정 이름(#id, .class)을 가진 요소를 찾아 코드로 데려와요.';
    }
    if (/addEventListener\s*\(/.test(trimmed)) {
      return '클릭이나 입력 같은 일이 일어났을 때 어떤 함수를 실행할지 연결해 둬요.';
    }
    if (/Math\.random\s*\(/.test(trimmed)) {
      return '0 이상 1 미만의 무작위 소수를 뽑아 목록 길이와 곱하면 랜덤 번호를 만들 수 있어요.';
    }
    if (/Math\.floor\s*\(/.test(trimmed)) {
      return '소수점 아래를 깔끔하게 버려서 정수로 만들어 줘요 (예: 3.8 → 3).';
    }
    if (/\.padStart\s*\(/.test(trimmed)) {
      return '글자 길이가 모자랄 때 앞쪽에 "0" 같은 문자를 채워 자릿수를 맞춰 줘요.';
    }
    if (/^const\s+([a-zA-Z0-9_$가-힣]+)\s*=\s*\[/.test(trimmed)) {
      return '"' + RegExp.$1 + '"라는 목록(배열)을 만들어요. 여러 값을 대괄호 [ ] 안에 순서대로 담아요.';
    }
    if (/^const\s+([a-zA-Z0-9_$가-힣]+)\s*=/.test(trimmed)) {
      return '"' + RegExp.$1 + '"라는 이름표에 값을 담아 둬요. const는 나중에 바뀌지 않는 값에 써요.';
    }
    if (/^let\s+([a-zA-Z0-9_$가-힣]+)\s*=/.test(trimmed)) {
      return '"' + RegExp.$1 + '"라는 변수를 만들어요. let은 버튼 클릭 등으로 값이 바뀔 때 써요.';
    }
    if (/^([a-zA-Z0-9_$가-힣]+)\s*(=|\+=|-=|\+\+|--)/.test(trimmed)) {
      return '"' + RegExp.$1 + '" 변수에 들어 있던 값을 새로 바꾸는 줄이에요.';
    }
    if (/^\{.*name.*price/.test(trimmed)) {
      return '이름과 가격처럼 관련 있는 값들을 중괄호 { } 하나로 묶은 항목(객체)이에요.';
    }
    if (/^["'`].*["'`],?$/.test(trimmed)) {
      return '목록 안에 들어 있는 글자(문자열) 항목 하나예요. 따옴표로 감싸서 표현해요.';
    }
    return '이 줄의 값을 바꾸면 오른쪽 살아 있는 화면에 바로 반영돼요.';
  }

  const Engine = {
    tokenize,
    highlightCode,
    instrumentCode,
    createTracer,
    compileSafe,
    diagnoseError,
    explainLine,
    formatValue,
    LoopGuardError
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Engine;
  }
  if (globalScope) {
    globalScope.FourthDeskEngine = Engine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
