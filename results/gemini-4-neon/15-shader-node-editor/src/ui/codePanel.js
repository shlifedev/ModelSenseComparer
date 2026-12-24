// GLSL ES 3.00 Code Panel with Syntax Highlighting & Bidirectional Line <-> Node Sync.

const GLSL_KW = /\b(void|in|out|uniform|layout|location|const|if|else|for|break|return|discard|precision|highp|mediump|lowp)\b/g;
const GLSL_TYPES = /\b(float|int|bool|vec2|vec3|vec4|mat2|mat3|mat4|sampler2D)\b/g;
const GLSL_BUILTINS = /\b(sin|cos|pow|sqrt|abs|floor|fract|mod|min|max|clamp|step|smoothstep|mix|dot|cross|normalize|length|distance|reflect|sign|atan|dFdx|dFdy|gl_Position|gl_FragCoord|gl_FrontFacing)\b/g;

function highlightGlslLine(raw) {
  const esc = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (esc.trim().startsWith('#')) {
    return `<span class="tok-pre">${esc}</span>`;
  }
  const commentIdx = esc.indexOf('//');
  const codePart = commentIdx >= 0 ? esc.slice(0, commentIdx) : esc;
  const commentPart = commentIdx >= 0 ? `<span class="tok-com">${esc.slice(commentIdx)}</span>` : '';
  const colored = codePart
    .replace(/\b(\d+\.\d+|\d+)\b/g, '<span class="tok-num">$1</span>')
    .replace(GLSL_KW, '<span class="tok-kw">$1</span>')
    .replace(GLSL_TYPES, '<span class="tok-type">$1</span>')
    .replace(GLSL_BUILTINS, '<span class="tok-fn">$1</span>');
  return colored + commentPart;
}

export class CodePanel {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.cb = callbacks;
    this.stage = 'fragment'; // 'fragment' | 'vertex'
    this.compileResult = null;
    this.errorLines = new Map(); // lineNo -> message
    this.highlightedLines = new Set();
    this.lineEls = new Map();

    this.container.innerHTML = `
      <div class="code-toolbar">
        <div class="code-tabs">
          <button type="button" class="code-tab active" data-stage="fragment">Fragment (GLSL ES 3.00)</button>
          <button type="button" class="code-tab" data-stage="vertex">Vertex</button>
        </div>
        <div class="code-meta">
          <span class="code-stats"></span>
          <button type="button" class="btn tiny" id="btn-copy-glsl">복사</button>
        </div>
      </div>
      <div class="code-scroll">
        <div class="code-lines"></div>
      </div>
    `;

    this.statsEl = this.container.querySelector('.code-stats');
    this.scrollEl = this.container.querySelector('.code-scroll');
    this.linesEl = this.container.querySelector('.code-lines');
    this.tabEls = [...this.container.querySelectorAll('.code-tab')];

    for (const btn of this.tabEls) {
      btn.addEventListener('click', () => {
        this.stage = btn.dataset.stage;
        for (const b of this.tabEls) b.classList.toggle('active', b.dataset.stage === this.stage);
        this.renderCode();
      });
    }

    this.container.querySelector('#btn-copy-glsl').addEventListener('click', async () => {
      const src = this.getActiveSource();
      try {
        await navigator.clipboard.writeText(src);
        this.cb.onToast?.('GLSL ES 3.00 코드를 클립보드에 복사했어요.');
      } catch {
        this.cb.onToast?.('복사에 실패했어요. 직접 선택해 복사해 주세요.');
      }
    });
  }

  getActiveSource() {
    if (!this.compileResult) return '';
    return this.stage === 'vertex' ? this.compileResult.vertexSource : this.compileResult.fragmentSource;
  }

  getActiveLineMap() {
    if (!this.compileResult) return {};
    return this.stage === 'vertex' ? this.compileResult.vtxLineToNodes : this.compileResult.fragLineToNodes;
  }

  getActiveNodeMap() {
    if (!this.compileResult) return {};
    return this.stage === 'vertex' ? this.compileResult.vtxNodeToLines : this.compileResult.fragNodeToLines;
  }

  update(compileResult, errors = []) {
    this.compileResult = compileResult;
    this.errorLines.clear();
    for (const e of errors || []) {
      if (e.line && (!e.stage || e.stage === this.stage || e.stage === 'fragment')) {
        this.errorLines.set(`${e.stage || 'fragment'}:${e.line}`, e.message);
      }
    }
    const st = compileResult?.stats;
    if (st) {
      this.statsEl.textContent = `활성 ${st.activeNodes} · 미사용 제외 ${st.deadEliminated} · CSE ${st.cseMerged}`;
    }
    this.renderCode();
  }

  renderCode() {
    const src = this.getActiveSource();
    const lineToNodes = this.getActiveLineMap();
    const lines = src.split('\n');
    this.linesEl.innerHTML = '';
    this.lineEls.clear();

    const frag = document.createDocumentFragment();
    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const owners = lineToNodes[lineNo];
      const errMsg = this.errorLines.get(`${this.stage}:${lineNo}`);

      const row = document.createElement('div');
      row.className = 'code-line';
      if (owners?.length) row.classList.add('mapped');
      if (this.highlightedLines.has(lineNo)) row.classList.add('hi');
      if (errMsg) {
        row.classList.add('err');
        row.title = errMsg;
      }

      row.innerHTML = `<span class="ln">${lineNo}</span><span class="lc">${highlightGlslLine(lines[i] || ' ')}</span>`;
      if (owners?.length) {
        row.addEventListener('click', () => {
          this.highlightLines([lineNo], false);
          this.cb.onLineClick?.(owners, lineNo, this.stage);
        });
      }
      this.lineEls.set(lineNo, row);
      frag.appendChild(row);
    }
    this.linesEl.appendChild(frag);
  }

  /**
   * Highlight all GLSL lines generated by the given selected node IDs (Node -> Code sync).
   */
  highlightNodes(nodeIds) {
    if (!this.compileResult) return;
    const fragMap = this.compileResult.fragNodeToLines || {};
    const vtxMap = this.compileResult.vtxNodeToLines || {};

    let lines = [];
    const curMap = this.getActiveNodeMap();
    for (const id of nodeIds || []) {
      if (curMap[id]) lines.push(...curMap[id]);
    }

    // If selected node only exists in the other stage (e.g. VertexOffset-only node), switch tab smoothly
    if (!lines.length && nodeIds?.length) {
      const otherStage = this.stage === 'fragment' ? 'vertex' : 'fragment';
      const otherMap = otherStage === 'vertex' ? vtxMap : fragMap;
      const otherLines = [];
      for (const id of nodeIds) {
        if (otherMap[id]) otherLines.push(...otherMap[id]);
      }
      if (otherLines.length) {
        this.stage = otherStage;
        for (const b of this.tabEls) b.classList.toggle('active', b.dataset.stage === this.stage);
        this.renderCode();
        lines = otherLines;
      }
    }

    this.highlightLines(lines, true);
  }

  highlightLines(lineNos, scrollIntoView = false) {
    for (const old of this.highlightedLines) {
      this.lineEls.get(old)?.classList.remove('hi');
    }
    this.highlightedLines = new Set(lineNos || []);
    let firstEl = null;
    for (const ln of this.highlightedLines) {
      const el = this.lineEls.get(ln);
      if (el) {
        el.classList.add('hi');
        if (!firstEl) firstEl = el;
      }
    }
    if (scrollIntoView && firstEl) {
      firstEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }
}
