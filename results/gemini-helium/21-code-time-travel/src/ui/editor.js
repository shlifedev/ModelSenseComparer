// Lightweight Python Code Editor with syntax highlighting, gutter markers, and Tab support

const PY_KW = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const PY_BUILTINS = new Set([
  'print', 'len', 'range', 'int', 'float', 'str', 'bool', 'list', 'tuple',
  'dict', 'set', 'frozenset', 'type', 'isinstance', 'issubclass', 'id', 'repr',
  'abs', 'round', 'min', 'max', 'sum', 'sorted', 'reversed', 'enumerate', 'zip',
  'map', 'filter', 'any', 'all', 'chr', 'ord', 'bin', 'oct', 'hex', 'divmod',
  'pow', 'hash', 'callable', 'getattr', 'setattr', 'hasattr', 'delattr',
  'iter', 'next', 'format', 'object', 'super', 'staticmethod', 'classmethod',
  'property', 'slice', 'deque', 'Counter', 'defaultdict',
]);

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function highlightPythonLine(line) {
  let out = '';
  let i = 0;
  const n = line.length;
  while (i < n) {
    const ch = line[i];
    // Comment
    if (ch === '#') {
      out += `<span class="tok-cmt">${escHtml(line.slice(i))}</span>`;
      break;
    }
    // String literal (with optional f/r/u prefix)
    if (ch === '"' || ch === "'" ||
        ((ch === 'f' || ch === 'r' || ch === 'u' || ch === 'F' || ch === 'R') && (line[i + 1] === '"' || line[i + 1] === "'")) ||
        ('frFR'.includes(ch) && 'frFR'.includes(line[i + 1]) && (line[i + 2] === '"' || line[i + 2] === "'"))) {
      let start = i;
      if (ch !== '"' && ch !== "'") {
        i += ('frFR'.includes(line[i + 1]) && line[i + 1] !== '"' && line[i + 1] !== "'") ? 2 : 1;
      }
      const q = line[i];
      const tri = line.slice(i, i + 3) === q.repeat(3);
      i += tri ? 3 : 1;
      while (i < n) {
        if (line[i] === '\\' && i + 1 < n) { i += 2; continue; }
        if (tri && line.slice(i, i + 3) === q.repeat(3)) { i += 3; break; }
        if (!tri && line[i] === q) { i++; break; }
        i++;
      }
      out += `<span class="tok-str">${escHtml(line.slice(start, i))}</span>`;
      continue;
    }
    // Number
    if (ch >= '0' && ch <= '9') {
      let start = i;
      while (i < n && /[0-9a-fA-FxXoObB._]/.test(line[i])) i++;
      out += `<span class="tok-num">${escHtml(line.slice(start, i))}</span>`;
      continue;
    }
    // Identifier / Keyword / Builtin
    if (/[A-Za-z_]/.test(ch) || ch.charCodeAt(0) >= 128) {
      let start = i;
      while (i < n && (/[A-Za-z0-9_]/.test(line[i]) || line.charCodeAt(i) >= 128)) i++;
      const w = line.slice(start, i);
      if (PY_KW.has(w)) {
        out += `<span class="tok-kw">${escHtml(w)}</span>`;
      } else if (PY_BUILTINS.has(w)) {
        out += `<span class="tok-bi">${escHtml(w)}</span>`;
      } else if (line[i] === '(') {
        out += `<span class="tok-fn">${escHtml(w)}</span>`;
      } else {
        out += escHtml(w);
      }
      continue;
    }
    // Decorator
    if (ch === '@') {
      let start = i++;
      while (i < n && /[A-Za-z0-9_.]/.test(line[i])) i++;
      out += `<span class="tok-dec">${escHtml(line.slice(start, i))}</span>`;
      continue;
    }
    out += escHtml(ch);
    i++;
  }
  return out || ' ';
}

export class CodeEditor {
  constructor(container, { onChange, onRun } = {}) {
    this.container = container;
    this.onChange = onChange;
    this.onRun = onRun;
    this.activeLine = -1;
    this.errorLine = -1;
    this.quizLines = new Set();
    this.code = '';

    container.innerHTML = `
      <div class="editor-shell">
        <div class="editor-gutter" aria-hidden="true"></div>
        <div class="editor-main">
          <div class="editor-line-bg" aria-hidden="true"></div>
          <pre class="editor-highlight" aria-hidden="true"><code></code></pre>
          <textarea class="editor-input" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="파이썬 코드 편집기"></textarea>
        </div>
      </div>
    `;

    this.shell = container.querySelector('.editor-shell');
    this.gutter = container.querySelector('.editor-gutter');
    this.lineBg = container.querySelector('.editor-line-bg');
    this.pre = container.querySelector('.editor-highlight');
    this.codeEl = this.pre.querySelector('code');
    this.textarea = container.querySelector('.editor-input');

    this.textarea.addEventListener('input', () => {
      this.code = this.textarea.value;
      this.renderHighlight();
      if (this.onChange) this.onChange(this.code);
    });
    this.textarea.addEventListener('scroll', () => {
      this.pre.scrollTop = this.textarea.scrollTop;
      this.pre.scrollLeft = this.textarea.scrollLeft;
      this.gutter.scrollTop = this.textarea.scrollTop;
      this.lineBg.scrollTop = this.textarea.scrollTop;
    });
    this.textarea.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (this.onRun) this.onRun(this.code);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = this.textarea.selectionStart;
        const end = this.textarea.selectionEnd;
        const val = this.textarea.value;
        this.textarea.value = val.slice(0, start) + '    ' + val.slice(end);
        this.textarea.selectionStart = this.textarea.selectionEnd = start + 4;
        this.code = this.textarea.value;
        this.renderHighlight();
        if (this.onChange) this.onChange(this.code);
      }
    });
  }

  setValue(code) {
    this.code = code;
    this.textarea.value = code;
    this.renderHighlight();
  }

  getValue() {
    return this.textarea.value;
  }

  setMarkers({ activeLine = -1, errorLine = -1, quizLines = null } = {}) {
    this.activeLine = activeLine;
    this.errorLine = errorLine;
    if (quizLines) this.quizLines = new Set(quizLines);
    this.renderGutterAndBg();
    // Scroll active line comfortably into view
    if (activeLine > 0) {
      const lineH = 22.4;
      const targetTop = (activeLine - 1) * lineH;
      const vh = this.textarea.clientHeight;
      if (targetTop < this.textarea.scrollTop + 24 || targetTop > this.textarea.scrollTop + vh - 48) {
        this.textarea.scrollTop = Math.max(0, targetTop - vh * 0.35);
      }
    }
  }

  renderHighlight() {
    const lines = this.code.split('\n');
    this.codeEl.innerHTML = lines.map((l) => highlightPythonLine(l)).join('\n') + '\n';
    this.renderGutterAndBg();
  }

  renderGutterAndBg() {
    const count = Math.max(1, this.code.split('\n').length);
    let gHtml = '';
    let bHtml = '';
    for (let i = 1; i <= count; i++) {
      const isAct = i === this.activeLine;
      const isErr = i === this.errorLine;
      const isQuiz = this.quizLines.has(i);
      const cls = isErr ? 'is-err' : (isAct ? 'is-active' : '');
      const mark = isErr ? '!' : (isAct ? '→' : (isQuiz ? '•' : ''));
      const mCls = isErr ? 'mark-err' : (isAct ? 'mark-act' : (isQuiz ? 'mark-quiz' : ''));
      gHtml += `<div class="g-line ${cls}"><span class="g-mark ${mCls}">${mark}</span><span class="g-num">${i}</span></div>`;
      bHtml += `<div class="bg-line ${cls}"></div>`;
    }
    this.gutter.innerHTML = gHtml;
    this.lineBg.innerHTML = bHtml;
  }
}
