// Left Dock: Categorized Node Palette Library + Rich Contextual Node/Comment Inspector
// Includes interactive Gradient Ramp editor, live CustomGLSL code input,
// Subgraph editor controls, and scrubbable numeric/color widgets.

import { CATEGORY_META, TYPE_COLORS, PORT_TYPES, hexToRgb, rgbToHex, defaultForType } from '../core/types.js';
import { NODE_DEF_MAP, CREATABLE_NODE_DEFS, getNodePorts } from '../core/nodes.js';
import { findNode } from '../core/graph.js';

const COMMENT_SWATCHES = ['#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

export class InspectorPanel {
  constructor(container, store, callbacks = {}) {
    this.container = container;
    this.store = store;
    this.cb = callbacks;
    this.mode = 'library'; // 'library' | 'inspector'
    this.libQuery = '';
    this.errorMap = new Map(); // nodeId -> message[]

    this.container.innerHTML = `
      <div class="dock-tabs">
        <button type="button" class="dock-tab active" data-mode="library">노드 팔레트</button>
        <button type="button" class="dock-tab" data-mode="inspector">인스펙터</button>
      </div>
      <div class="dock-body"></div>
    `;
    this.bodyEl = this.container.querySelector('.dock-body');
    this.tabEls = [...this.container.querySelectorAll('.dock-tab')];
    for (const btn of this.tabEls) {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    }
    this.render();
  }

  setMode(mode) {
    this.mode = mode;
    for (const btn of this.tabEls) btn.classList.toggle('active', btn.dataset.mode === mode);
    this.render();
  }

  setErrors(errors) {
    this.errorMap.clear();
    for (const err of errors || []) {
      if (err.nodeId) {
        if (!this.errorMap.has(err.nodeId)) this.errorMap.set(err.nodeId, []);
        this.errorMap.get(err.nodeId).push(err.message);
      }
    }
    if (this.mode === 'inspector') this.render();
  }

  onSelectionChanged() {
    const hasSelection = this.store.selectedNodeIds.size > 0 || !!this.store.selectedCommentId;
    if (hasSelection) {
      this.setMode('inspector');
    } else if (this.mode === 'inspector') {
      this.render();
    }
  }

  render() {
    if (this.mode === 'library') {
      this._renderLibrary();
    } else {
      this._renderInspector();
    }
  }

  _renderLibrary() {
    this.bodyEl.innerHTML = '';
    const searchWrap = document.createElement('div');
    searchWrap.className = 'lib-search-wrap';
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'lib-search';
    inp.placeholder = `노드 ${CREATABLE_NODE_DEFS.length}종 검색...`;
    inp.value = this.libQuery;
    inp.addEventListener('input', () => {
      this.libQuery = inp.value;
      renderGroups();
    });
    searchWrap.appendChild(inp);
    this.bodyEl.appendChild(searchWrap);

    const listEl = document.createElement('div');
    listEl.className = 'lib-groups';
    this.bodyEl.appendChild(listEl);

    const renderGroups = () => {
      listEl.innerHTML = '';
      const q = this.libQuery.trim().toLowerCase();
      const catOrder = ['math', 'vector', 'noise', 'uv', 'time', 'color', 'lighting', 'special'];
      for (const catKey of catOrder) {
        const meta = CATEGORY_META[catKey];
        const nodes = CREATABLE_NODE_DEFS.filter(d => {
          if (d.category !== catKey) return false;
          if (!q) return true;
          return d.title.toLowerCase().includes(q)
            || (d.titleKo || '').toLowerCase().includes(q)
            || (d.keywords || []).some(k => k.toLowerCase().includes(q));
        });
        if (!nodes.length) continue;

        const details = document.createElement('details');
        details.className = 'lib-cat';
        details.open = !!q || catKey === 'noise' || catKey === 'color' || catKey === 'lighting' || catKey === 'uv';

        const summary = document.createElement('summary');
        summary.innerHTML = `<span class="cat-dot" style="background:${meta.color}"></span><span>${meta.label}</span><span class="lib-count">${nodes.length}</span>`;
        details.appendChild(summary);

        const grid = document.createElement('div');
        grid.className = 'lib-grid';
        for (const d of nodes) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lib-node-btn';
          btn.title = `${d.titleKo || d.title} — 클릭하여 캔버스에 추가`;
          btn.innerHTML = `<span class="lib-node-name">${d.title}</span><span class="lib-node-ko">${(d.titleKo || '').replace(/\s*\(.*?\)/, '')}</span>`;
          btn.addEventListener('click', () => this.cb.onAddNodeFromLibrary?.(d.type));
          grid.appendChild(btn);
        }
        details.appendChild(grid);
        listEl.appendChild(details);
      }
    };
    renderGroups();
  }

  _renderInspector() {
    this.bodyEl.innerHTML = '';
    const scope = this.store.scope;

    // Comment inspector
    if (this.store.selectedCommentId) {
      const com = scope.comments.find(c => c.id === this.store.selectedCommentId);
      if (com) {
        this._renderCommentInspector(com);
        return;
      }
    }

    const selIds = [...this.store.selectedNodeIds];
    if (!selIds.length) {
      this.bodyEl.innerHTML = `
        <div class="insp-empty">
          <div class="insp-empty-title">선택된 노드가 없어요</div>
          <p>캔버스에서 노드를 클릭하면 파라미터, 색상 그라데이션, 서브그래프 속성을 편집할 수 있어요.</p>
          <p class="insp-hint">Space: 빠른 검색 · C: 코멘트 · ⌘G: 서브그래프</p>
        </div>`;
      return;
    }

    if (selIds.length > 1) {
      const wrap = document.createElement('div');
      wrap.className = 'insp-multi';
      wrap.innerHTML = `
        <div class="insp-header-card">
          <div class="insp-title">${selIds.length}개 노드 선택됨</div>
          <div class="insp-sub">일괄 작업을 실행할 수 있어요</div>
        </div>
        <div class="insp-actions-col">
          <button type="button" class="btn primary" id="insp-group-sg">서브그래프로 묶기 (⌘G)</button>
          <button type="button" class="btn" id="insp-wrap-comment">코멘트 상자로 감싸기 (C)</button>
          <button type="button" class="btn" id="insp-dup-sel">선택 복제 (⌘D)</button>
          <button type="button" class="btn danger" id="insp-del-sel">선택 삭제 (Del)</button>
        </div>`;
      this.bodyEl.appendChild(wrap);
      wrap.querySelector('#insp-group-sg').onclick = () => this.cb.onGroupSubgraph?.();
      wrap.querySelector('#insp-wrap-comment').onclick = () => this.cb.onWrapComment?.();
      wrap.querySelector('#insp-dup-sel').onclick = () => this.cb.onDuplicate?.();
      wrap.querySelector('#insp-del-sel').onclick = () => this.cb.onDeleteSelection?.();
      return;
    }

    const node = findNode(scope, selIds[0]);
    if (!node) return;
    const def = NODE_DEF_MAP[node.type];
    const cat = CATEGORY_META[def?.category] || CATEGORY_META.special;
    const ports = getNodePorts(node, this.store.doc);

    const wrap = document.createElement('div');
    wrap.className = 'insp-content';

    // Header
    const header = document.createElement('div');
    header.className = 'insp-header-card';
    header.style.borderLeftColor = cat.color;
    header.innerHTML = `
      <div class="insp-title-row">
        <span class="insp-title">${def?.title || node.type}</span>
        <span class="insp-id-pill">${node.id}</span>
      </div>
      <div class="insp-sub">${def?.titleKo || cat.label}</div>
    `;
    wrap.appendChild(header);

    // Error alert if node caused shader compile failure
    const errs = this.errorMap.get(node.id);
    if (errs?.length) {
      const alert = document.createElement('div');
      alert.className = 'insp-error-box';
      alert.innerHTML = `<strong>컴파일 오류</strong><div>${errs.map(e => this._esc(e)).join('<br>')}</div>`;
      wrap.appendChild(alert);
    }

    // Label rename field
    const labelGroup = document.createElement('div');
    labelGroup.className = 'insp-field';
    labelGroup.innerHTML = `<label>표시 이름</label>`;
    const labelInp = document.createElement('input');
    labelInp.type = 'text';
    labelInp.className = 'insp-input';
    labelInp.placeholder = def?.title || node.type;
    labelInp.value = node.label || '';
    labelInp.addEventListener('change', () => this.store.setNodeLabel(node.id, labelInp.value.trim()));
    labelGroup.appendChild(labelInp);
    wrap.appendChild(labelGroup);

    // Subgraph controls
    if (node.type === 'Subgraph') {
      this._appendSubgraphControls(wrap, node);
    }

    // Node Params
    if (def?.params?.length) {
      const sec = document.createElement('div');
      sec.className = 'insp-section';
      sec.innerHTML = `<div class="insp-sec-title">파라미터</div>`;
      for (const p of def.params) {
        sec.appendChild(this._buildParamControl(node, p));
      }
      wrap.appendChild(sec);
    }

    // Unconnected Input Default Values
    const connectedInputs = new Set(scope.edges.filter(e => e.toNode === node.id).map(e => e.toPort));
    const editableInputs = ports.inputs.filter(inp => !connectedInputs.has(inp.id) && inp.default !== null && inp.default !== undefined);
    if (editableInputs.length) {
      const sec = document.createElement('div');
      sec.className = 'insp-section';
      sec.innerHTML = `<div class="insp-sec-title">미연결 입력 기본값</div>`;
      for (const inp of editableInputs) {
        sec.appendChild(this._buildInputDefaultControl(node, inp));
      }
      wrap.appendChild(sec);
    }

    // Quick node actions
    if (!def?.singleton) {
      const act = document.createElement('div');
      act.className = 'insp-footer-actions';
      act.innerHTML = `<button type="button" class="btn small" id="insp-dup-one">복제</button><button type="button" class="btn small danger" id="insp-del-one">삭제</button>`;
      act.querySelector('#insp-dup-one').onclick = () => this.cb.onDuplicate?.();
      act.querySelector('#insp-del-one').onclick = () => this.cb.onDeleteSelection?.();
      wrap.appendChild(act);
    }

    this.bodyEl.appendChild(wrap);
  }

  _appendSubgraphControls(wrap, node) {
    const sg = this.store.doc.subgraphs?.[node.params?.subgraphId];
    if (!sg) return;
    const sec = document.createElement('div');
    sec.className = 'insp-section';
    sec.innerHTML = `<div class="insp-sec-title">서브그래프 (${sg.nodes.length - 2}개 내부 노드)</div>`;

    const row = document.createElement('div');
    row.className = 'insp-btn-row';
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn primary small';
    editBtn.textContent = '안으로 들어가기 ↗';
    editBtn.onclick = () => this.cb.onEnterSubgraph?.(sg.id);

    const ungroupBtn = document.createElement('button');
    ungroupBtn.type = 'button';
    ungroupBtn.className = 'btn small';
    ungroupBtn.textContent = '그룹 풀기';
    ungroupBtn.onclick = () => this.store.ungroupSubgraph(node.id);
    row.append(editBtn, ungroupBtn);
    sec.appendChild(row);

    // Add input / output ports dynamically
    const portRow = document.createElement('div');
    portRow.className = 'insp-btn-row';
    portRow.style.marginTop = '8px';
    const typeSel = document.createElement('select');
    typeSel.className = 'insp-select';
    for (const t of PORT_TYPES) {
      const o = document.createElement('option');
      o.value = t; o.textContent = t;
      typeSel.appendChild(o);
    }
    const addIn = document.createElement('button');
    addIn.type = 'button';
    addIn.className = 'btn small';
    addIn.textContent = '+ 입력';
    addIn.onclick = () => { this.store.addSubgraphPort(sg.id, 'in', null, typeSel.value); this.render(); };
    const addOut = document.createElement('button');
    addOut.type = 'button';
    addOut.className = 'btn small';
    addOut.textContent = '+ 출력';
    addOut.onclick = () => { this.store.addSubgraphPort(sg.id, 'out', null, typeSel.value); this.render(); };
    portRow.append(typeSel, addIn, addOut);
    sec.appendChild(portRow);

    wrap.appendChild(sec);
  }

  _buildParamControl(node, p) {
    const field = document.createElement('div');
    field.className = 'insp-field';
    const val = node.params?.[p.id] !== undefined ? node.params[p.id] : p.default;

    if (p.kind === 'float' || p.kind === 'int') {
      const head = document.createElement('div');
      head.className = 'insp-field-head';
      head.innerHTML = `<label>${p.label}</label><span class="insp-val">${Number(val).toFixed(p.kind === 'int' ? 0 : 2)}</span>`;
      const valSpan = head.querySelector('.insp-val');

      const row = document.createElement('div');
      row.className = 'insp-slider-row';
      const range = document.createElement('input');
      range.type = 'range';
      range.min = p.min ?? 0;
      range.max = p.max ?? 1;
      range.step = p.step ?? (p.kind === 'int' ? 1 : 0.01);
      range.value = val;

      const num = document.createElement('input');
      num.type = 'number';
      num.className = 'insp-num';
      num.step = range.step;
      num.value = val;

      let dragSnap = null;
      range.addEventListener('pointerdown', () => { dragSnap = this.store.snapshot(); });
      range.addEventListener('input', () => {
        const v = p.kind === 'int' ? parseInt(range.value, 10) : parseFloat(range.value);
        num.value = v;
        valSpan.textContent = Number(v).toFixed(p.kind === 'int' ? 0 : 2);
        this.store.setParam(node.id, p.id, v, false);
      });
      range.addEventListener('change', () => {
        if (dragSnap) {
          this.store.pushHistory(dragSnap);
          dragSnap = null;
        }
      });
      num.addEventListener('change', () => {
        const v = p.kind === 'int' ? parseInt(num.value, 10) : parseFloat(num.value);
        if (Number.isFinite(v)) {
          range.value = v;
          valSpan.textContent = Number(v).toFixed(p.kind === 'int' ? 0 : 2);
          this.store.setParam(node.id, p.id, v, true);
        }
      });

      row.append(range, num);
      field.append(head, row);
    } else if (p.kind === 'bool') {
      const lbl = document.createElement('label');
      lbl.className = 'insp-checkbox';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!val;
      cb.addEventListener('change', () => this.store.setParam(node.id, p.id, cb.checked, true));
      lbl.append(cb, document.createTextNode(` ${p.label}`));
      field.appendChild(lbl);
    } else if (p.kind === 'select') {
      field.innerHTML = `<label>${p.label}</label>`;
      const sel = document.createElement('select');
      sel.className = 'insp-select';
      for (const opt of p.options || []) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if (opt.value === val) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => {
        this.store.setParam(node.id, p.id, sel.value, true);
        this.render();
      });
      field.appendChild(sel);
    } else if (p.kind === 'color') {
      field.innerHTML = `<label>${p.label}</label>`;
      const row = document.createElement('div');
      row.className = 'insp-color-row';
      const pick = document.createElement('input');
      pick.type = 'color';
      pick.className = 'insp-color-pick';
      pick.value = typeof val === 'string' ? val : rgbToHex(val);
      const txt = document.createElement('input');
      txt.type = 'text';
      txt.className = 'insp-input mono';
      txt.value = pick.value;

      let snap = null;
      pick.addEventListener('pointerdown', () => { snap = this.store.snapshot(); });
      pick.addEventListener('input', () => {
        txt.value = pick.value;
        this.store.setParam(node.id, p.id, pick.value, false);
      });
      pick.addEventListener('change', () => {
        if (snap) { this.store.pushHistory(snap); snap = null; }
      });
      txt.addEventListener('change', () => {
        if (/^#[0-9a-fA-F]{6}$/.test(txt.value.trim())) {
          pick.value = txt.value.trim();
          this.store.setParam(node.id, p.id, pick.value, true);
        }
      });
      row.append(pick, txt);
      field.appendChild(row);
    } else if (p.kind === 'gradient') {
      field.appendChild(this._buildGradientEditor(node, p.id, val));
    } else if (p.kind === 'code') {
      field.innerHTML = `<label>${p.label}</label>`;
      const ta = document.createElement('textarea');
      ta.className = 'insp-code';
      ta.rows = 3;
      ta.spellcheck = false;
      ta.value = String(val ?? '');
      ta.addEventListener('change', () => this.store.setParam(node.id, p.id, ta.value, true));
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn small';
      applyBtn.style.marginTop = '5px';
      applyBtn.textContent = 'GLSL 식 적용';
      applyBtn.onclick = () => this.store.setParam(node.id, p.id, ta.value, true);
      field.append(ta, applyBtn);
    } else {
      field.innerHTML = `<label>${p.label}</label>`;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'insp-input mono';
      inp.value = String(val ?? '');
      inp.addEventListener('change', () => this.store.setParam(node.id, p.id, inp.value, true));
      field.appendChild(inp);
    }
    return field;
  }

  _buildGradientEditor(node, paramKey, rawStops) {
    const stops = (Array.isArray(rawStops) ? rawStops : []).map(s => ({ pos: Number(s.pos) || 0, color: s.color || '#ffffff' }));
    const box = document.createElement('div');
    box.className = 'grad-editor';

    const sorted = [...stops].sort((a, b) => a.pos - b.pos);
    const cssGrad = sorted.map(s => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(', ');
    const bar = document.createElement('div');
    bar.className = 'grad-bar';
    bar.style.background = `linear-gradient(90deg, ${cssGrad})`;
    box.appendChild(bar);

    const list = document.createElement('div');
    list.className = 'grad-stops';
    stops.forEach((st, idx) => {
      const row = document.createElement('div');
      row.className = 'grad-stop-row';
      const col = document.createElement('input');
      col.type = 'color';
      col.className = 'insp-color-pick tiny';
      col.value = st.color;
      col.addEventListener('input', () => {
        const next = stops.map((s, i) => i === idx ? { ...s, color: col.value } : s);
        this.store.setParam(node.id, paramKey, next, false);
        const s2 = [...next].sort((a, b) => a.pos - b.pos);
        bar.style.background = `linear-gradient(90deg, ${s2.map(s => `${s.color} ${(s.pos * 100).toFixed(1)}%`).join(', ')})`;
      });
      col.addEventListener('change', () => {
        const next = stops.map((s, i) => i === idx ? { ...s, color: col.value } : s);
        this.store.setParam(node.id, paramKey, next, true);
        this.render();
      });

      const pos = document.createElement('input');
      pos.type = 'range';
      pos.min = '0'; pos.max = '1'; pos.step = '0.01';
      pos.value = st.pos;
      pos.addEventListener('change', () => {
        const next = stops.map((s, i) => i === idx ? { ...s, pos: parseFloat(pos.value) } : s);
        this.store.setParam(node.id, paramKey, next, true);
        this.render();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-icon';
      del.textContent = '×';
      del.disabled = stops.length <= 2;
      del.onclick = () => {
        const next = stops.filter((_, i) => i !== idx);
        this.store.setParam(node.id, paramKey, next, true);
        this.render();
      };
      row.append(col, pos, del);
      list.appendChild(row);
    });
    box.appendChild(list);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn small';
    addBtn.textContent = '+ 정지점 추가';
    addBtn.onclick = () => {
      const next = [...stops, { pos: 0.5, color: '#38bdf8' }].sort((a, b) => a.pos - b.pos);
      this.store.setParam(node.id, paramKey, next, true);
      this.render();
    };
    box.appendChild(addBtn);
    return box;
  }

  _buildInputDefaultControl(node, inp) {
    const field = document.createElement('div');
    field.className = 'insp-field';
    const cur = node.inputs?.[inp.id] !== undefined ? node.inputs[inp.id] : inp.default;
    const t = inp.type === 'gen' ? (Array.isArray(cur) ? `vec${cur.length}` : 'float') : inp.type;
    const badgeColor = TYPE_COLORS[t] || '#a78bfa';

    field.innerHTML = `<div class="insp-field-head"><label>${inp.name}</label><span class="type-pill" style="color:${badgeColor}">${t}</span></div>`;

    if (t === 'float') {
      const num = document.createElement('input');
      num.type = 'number';
      num.className = 'insp-num full';
      num.step = '0.05';
      num.value = Number(Array.isArray(cur) ? cur[0] : cur ?? 0);
      num.addEventListener('change', () => {
        const v = parseFloat(num.value);
        if (Number.isFinite(v)) this.store.setInputDefault(node.id, inp.id, v, true);
      });
      field.appendChild(num);
    } else {
      const dim = t === 'vec2' ? 2 : t === 'vec3' ? 3 : 4;
      const arr = Array.isArray(cur) ? [...cur] : defaultForType(t);
      const grid = document.createElement('div');
      grid.className = `insp-vec-grid cols-${dim}`;
      const labels = ['X', 'Y', 'Z', 'W'];
      for (let i = 0; i < dim; i++) {
        const nInp = document.createElement('input');
        nInp.type = 'number';
        nInp.className = 'insp-num';
        nInp.step = '0.05';
        nInp.title = labels[i];
        nInp.value = Number(arr[i] ?? (i === 3 ? 1 : 0));
        nInp.addEventListener('change', () => {
          const v = parseFloat(nInp.value);
          if (Number.isFinite(v)) {
            const next = [...arr];
            next[i] = v;
            this.store.setInputDefault(node.id, inp.id, next, true);
          }
        });
        grid.appendChild(nInp);
      }
      field.appendChild(grid);
    }
    return field;
  }

  _renderCommentInspector(com) {
    const wrap = document.createElement('div');
    wrap.className = 'insp-content';
    wrap.innerHTML = `
      <div class="insp-header-card" style="border-left-color:${com.color}">
        <div class="insp-title">코멘트 상자</div>
        <div class="insp-sub">헤더를 드래그하면 내부 노드도 함께 이동해요 (Alt: 상자만 이동)</div>
      </div>
    `;
    const titleField = document.createElement('div');
    titleField.className = 'insp-field';
    titleField.innerHTML = `<label>제목</label>`;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'insp-input';
    inp.value = com.title || '';
    inp.addEventListener('change', () => this.store.updateComment(com.id, { title: inp.value }));
    titleField.appendChild(inp);
    wrap.appendChild(titleField);

    const colField = document.createElement('div');
    colField.className = 'insp-field';
    colField.innerHTML = `<label>강조 색상</label>`;
    const swatches = document.createElement('div');
    swatches.className = 'swatch-row';
    for (const c of COMMENT_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch-btn${com.color === c ? ' active' : ''}`;
      btn.style.background = c;
      btn.onclick = () => { this.store.updateComment(com.id, { color: c }); this.render(); };
      swatches.appendChild(btn);
    }
    colField.appendChild(swatches);
    wrap.appendChild(colField);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn danger small';
    delBtn.textContent = '코멘트 상자 삭제';
    delBtn.onclick = () => { this.store.removeComment(com.id); this.render(); };
    wrap.appendChild(delBtn);

    this.bodyEl.appendChild(wrap);
  }

  _esc(s) {
    return String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  }
}
