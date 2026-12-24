// Memory & Data Structure Visualizer: Call Stack + Stable Zero-Jitter Heap + Smart Views + SVG Arrows

import { formatTraceRef } from '../py/tracer.js';
import {
  detectObjectView, getViewOptions, detectNodeStructures,
  findSharedSubRows, getNodeValueAttr,
} from './detect.js';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function isHeapRef(v) {
  return v && typeof v === 'object' && v.ref !== undefined;
}
function isCellRef(v) {
  return v && typeof v === 'object' && v.cell !== undefined;
}

function fmtInline(val, state) {
  if (val === null) return { text: 'None', cls: 'v-none' };
  if (val === true) return { text: 'True', cls: 'v-bool' };
  if (val === false) return { text: 'False', cls: 'v-bool' };
  if (typeof val === 'bigint') {
    const s = val.toString();
    return { text: s.length > 26 ? `${s.slice(0, 12)}…${s.slice(-10)} (${s.length}자리)` : s, cls: 'v-int' };
  }
  if (typeof val === 'number') return { text: formatTraceRef(val, state), cls: 'v-float' };
  if (typeof val === 'string') {
    const shown = val.length > 24 ? `'${val.slice(0, 21)}…'` : formatTraceRef(val, state);
    return { text: shown, cls: 'v-str' };
  }
  if (val && val.ell) return { text: '...', cls: 'v-none' };
  return { text: formatTraceRef(val, state), cls: 'v-ref' };
}

function countReferences(state) {
  const counts = new Map();
  const inc = (id) => counts.set(id, (counts.get(id) || 0) + 1);
  const scanVal = (v) => {
    if (isHeapRef(v)) inc(v.ref);
    else if (isCellRef(v)) {
      const c = state.cells.get(v.cell);
      if (c && c.hasVal && isHeapRef(c.value)) inc(c.value.ref);
    }
  };
  for (const v of state.globals.values()) scanVal(v);
  for (const fid of state.frameStack) {
    const f = state.frames.get(fid);
    if (!f) continue;
    for (const v of f.locals.values()) scanVal(v);
  }
  for (const o of state.objects.values()) {
    if (o.items) for (const v of o.items) scanVal(v);
    if (o.entries) for (const e of o.entries.values()) { scanVal(e.key); scanVal(e.value); }
    if (o.members) for (const v of o.members.values()) scanVal(v);
    if (o.attrs) for (const v of o.attrs.values()) scanVal(v);
    if (o.kind === 'function' && o.extra && Array.isArray(o.extra.defaults)) {
      for (const v of o.extra.defaults) scanVal(v);
    }
  }
  return counts;
}

/**
 * Find sets/queues inside globals or active top frame to highlight BFS/DFS nodes automatically!
 */
function findTraversalHighlights(state) {
  const visitedSet = new Set();
  const queueSet = new Set();
  const inspectBinding = (name, val) => {
    if (!isHeapRef(val)) return;
    const o = state.objects.get(val.ref);
    if (!o) return;
    const low = name.toLowerCase();
    if ((low.includes('visit') || low.includes('seen')) && (o.kind === 'set' || o.kind === 'frozenset')) {
      for (const m of o.members.values()) visitedSet.add(String(m));
    } else if ((low.includes('visit') || low.includes('seen')) && (o.kind === 'list' || o.kind === 'tuple')) {
      for (const m of o.items) visitedSet.add(String(m));
    } else if ((low === 'q' || low.includes('queue') || low.includes('deque')) && (o.kind === 'deque' || o.kind === 'list')) {
      for (const m of o.items) queueSet.add(String(m));
    }
  };
  for (const [k, v] of state.globals.entries()) inspectBinding(k, v);
  if (state.frameStack.length > 0) {
    const top = state.frames.get(state.frameStack[state.frameStack.length - 1]);
    if (top) for (const [k, v] of top.locals.entries()) inspectBinding(k, v);
  }
  return { visitedSet, queueSet };
}

export class MemoryDiagram {
  constructor(container, { planner, onVarClick, onObjClick, onViewChange } = {}) {
    this.container = container;
    this.planner = planner;
    this.onVarClick = onVarClick;
    this.onObjClick = onObjClick;
    this.onViewChange = onViewChange;
    this.viewOverrides = new Map();
    this.zoom = 1;
    this.lastState = null;
    this.lastDiff = null;
    this.objSlotMap = new Map(); // objId -> { x, y } stable pinned coords!
    this.objMaxH = new Map(); // objId -> max observed height
    this.clusterAnchor = new Map(); // clusterKey -> { x, y }

    container.innerHTML = `
      <div class="stage-viewport">
        <div class="stage-canvas">
          <svg class="arrow-layer" aria-hidden="true">
            <defs>
              <marker id="arr-normal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#526B84" />
              </marker>
              <marker id="arr-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#D97706" />
              </marker>
              <marker id="arr-shared" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#C8432F" />
              </marker>
              <marker id="arr-cell" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#5B4B9E" />
              </marker>
            </defs>
          </svg>
          <div class="stack-col">
            <div class="col-heading">호출 스택 <span class="col-sub">Frames</span></div>
            <div class="stack-list"></div>
          </div>
          <div class="heap-col">
            <div class="col-heading">힙 메모리 <span class="col-sub">Objects</span></div>
            <div class="heap-stage"></div>
          </div>
        </div>
      </div>
    `;

    this.viewport = container.querySelector('.stage-viewport');
    this.canvas = container.querySelector('.stage-canvas');
    this.svg = container.querySelector('.arrow-layer');
    this.stackList = container.querySelector('.stack-list');
    this.heapStage = container.querySelector('.heap-stage');

    // Event delegation for variable blame clicks & view switches
    this.canvas.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-view-toggle]');
      if (toggleBtn) {
        e.stopPropagation();
        const key = toggleBtn.dataset.viewKey;
        const nextView = toggleBtn.dataset.viewToggle;
        this.viewOverrides.set(key, nextView);
        if (this.onViewChange) this.onViewChange(key, nextView);
        if (this.lastState) this.render(this.lastState, this.lastDiff);
        return;
      }
      const varRow = e.target.closest('[data-var-scope]');
      if (varRow && this.onVarClick) {
        const objIdAttr = varRow.dataset.objId;
        const cellIdAttr = varRow.dataset.cellId;
        this.onVarClick({
          scope: varRow.dataset.varScope,
          frameId: parseInt(varRow.dataset.frameId || '0', 10),
          name: varRow.dataset.varName,
          objId: objIdAttr ? parseInt(objIdAttr, 10) : null,
          cellId: cellIdAttr ? parseInt(cellIdAttr, 10) : null,
        });
        return;
      }
      const objCard = e.target.closest('.heap-card-head');
      if (objCard && this.onObjClick) {
        const oid = parseInt(objCard.dataset.cardObjId, 10);
        if (!Number.isNaN(oid)) this.onObjClick(oid);
      }
    });

    this._resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
        if (this.lastState) this._drawArrows();
      })
      : null;
    if (this._resizeObserver) this._resizeObserver.observe(this.viewport);
  }

  resetLayout() {
    this.viewOverrides.clear();
    this.objSlotMap.clear();
    this.objMaxH.clear();
    this.clusterAnchor.clear();
  }

  setZoom(z) {
    this.zoom = Math.max(0.55, Math.min(1.6, z));
    this.canvas.style.transform = `scale(${this.zoom})`;
    this.canvas.style.transformOrigin = 'top left';
    this._updateViewportScrollSize();
  }

  _updateViewportScrollSize() {
    if (!this.canvas) return;
    // Let viewport size cleanly around zoomed canvas
    this.viewport.style.setProperty('--zoom', String(this.zoom));
  }

  render(state, diff) {
    this.lastState = state;
    this.lastDiff = diff;

    if (!state) {
      this.stackList.innerHTML = `<div class="empty-stage">코드를 실행하면 이곳에 스택과 힙 그림이 나타나요.</div>`;
      this.heapStage.innerHTML = '';
      this._clearArrows();
      return;
    }

    const refCounts = countReferences(state);
    const { clusters, claimedIds } = detectNodeStructures(state, this.viewOverrides);
    const { visitedSet, queueSet } = findTraversalHighlights(state);
    const arrows = []; // { fromSel, toSel, kind, label }

    // --- 1. Render Call Stack ---
    const stackHtml = [];
    // Global frame
    const globalOrder = state.globalOrder || [];
    const globalActive = state.frameStack.length <= 1;
    stackHtml.push(this._renderFrame({
      id: 0,
      name: '<전역>',
      isGlobal: true,
      isActive: globalActive,
      line: state.frameStack.length > 0 ? (state.frames.get(state.frameStack[0])?.line || 1) : 1,
      entries: globalOrder.map((k) => ({ name: k, val: state.globals.get(k), cellId: null })),
      changedMap: diff ? diff.changedGlobals : new Map(),
      state,
      arrows,
      refCounts,
    }));

    // Active function frames (skip module frame at index 0)
    const activeIds = state.frameStack.filter((fid) => {
      const f = state.frames.get(fid);
      return f && f.name !== '<전역>';
    });

    // Limit visible stack depth visually if deeply recursive (> 18 frames)
    const visibleActive = activeIds.length > 18
      ? [...activeIds.slice(0, 6), null, ...activeIds.slice(-11)]
      : activeIds;

    visibleActive.forEach((fid, idx) => {
      if (fid === null) {
        stackHtml.push(`<div class="frame-ellipsis">… 중간 프레임 ${activeIds.length - 17}개 생략 …</div>`);
        return;
      }
      const f = state.frames.get(fid);
      if (!f) return;
      const isTop = fid === activeIds[activeIds.length - 1];
      const entries = f.order.map((k) => ({
        name: k,
        val: f.locals.get(k),
        cellId: f.cellBinds ? f.cellBinds.get(k) : null,
      }));
      // Also show cell-bound variables that haven't been added to locals yet
      if (f.cellBinds) {
        for (const [cname, cid] of f.cellBinds.entries()) {
          if (!f.locals.has(cname)) {
            const cobj = state.cells.get(cid);
            if (cobj && cobj.hasVal) {
              entries.push({ name: cname, val: { cell: cid }, cellId: cid });
            }
          }
        }
      }
      stackHtml.push(this._renderFrame({
        id: f.id,
        name: f.name + (f.isGen ? ' (gen)' : ''),
        isGlobal: false,
        isActive: isTop,
        line: f.line,
        entries,
        changedMap: diff ? diff.changedLocals : new Map(),
        state,
        arrows,
        refCounts,
        depth: idx + 1,
      }));
    });

    if (diff && diff.returnedFrame && diff.returnedFrame.id > 1) {
      const rf = state.frames.get(diff.returnedFrame.id);
      if (rf) {
        const rv = fmtInline(diff.returnedFrame.returnValue, state);
        stackHtml.push(`<div class="return-pill">↩ <strong>${esc(rf.name)}</strong> 반환값: <span class="${rv.cls}">${esc(rv.text)}</span></div>`);
      }
    }
    this.stackList.innerHTML = stackHtml.join('');

    // --- 2. Render Heap (Clusters + Cells + Objects) ---
    const heapCards = [];
    const aliveObjs = [];

    // Pre-scan which heap objects are inner rows of a 2D grid list, or adjacency lists of a graph dict
    const graphOwnedIds = new Set();
    const gridRowIds = new Set();
    for (const o of state.objects.values()) {
      const det = detectObjectView(o, state);
      const eff = this.viewOverrides.get(`obj:${o.id}`) || det;
      if (eff === 'graph' && o.entries) {
        for (const e of o.entries.values()) {
          if (isHeapRef(e.value)) graphOwnedIds.add(e.value.ref);
        }
      }
      if (eff === 'grid' && o.items) {
        for (const it of o.items) {
          if (isHeapRef(it)) gridRowIds.add(it.ref);
        }
      }
    }
    this._gridRowIds = gridRowIds;

    // Count external refs from frames/globals (used to know if graph-owned list is independently referenced)
    const directVarRefs = new Set();
    for (const v of state.globals.values()) if (isHeapRef(v)) directVarRefs.add(v.ref);
    for (const fid of state.frameStack) {
      const f = state.frames.get(fid);
      if (f) for (const v of f.locals.values()) if (isHeapRef(v)) directVarRefs.add(v.ref);
    }

    // Order heap objects strictly by stable planner order!
    const allIds = Array.from(state.objects.keys());
    for (const id of allIds) this.planner.ensureObj(id);
    const orderedIds = this.planner.heapOrder.filter((id) => state.objects.has(id) && !claimedIds.has(id));

    // Filter out noisy transient internals (ranges, unreferenced swap tuples, comp helpers, graph-owned lists)
    const filteredIds = orderedIds.filter((id) => {
      const o = state.objects.get(id);
      if (!o) return false;
      const rc = refCounts.get(id) || 0;
      const isNew = diff && diff.newObjects.has(id);
      const isMut = diff && diff.mutatedObjects.has(id);
      if (graphOwnedIds.has(id) && !directVarRefs.has(id)) return false;
      if (o.kind === 'range' && !directVarRefs.has(id)) return false;
      if (o.kind === 'tuple' && rc === 0) return false;
      if (o.kind === 'function' && rc === 0) {
        const fn = o.extra?.name || '';
        if (fn.startsWith('<') || /^[A-Z]/.test(fn)) return false;
      }
      if (o.kind === 'list' && rc === 0 && !isNew && !isMut && !directVarRefs.has(id)) return false;
      if (orderedIds.length > 24 && rc === 0 && !isNew && !isMut) return false;
      return true;
    }).slice(-40);

    // Build cluster HTML (Linked List / Tree)
    for (const cluster of clusters) {
      const html = this._renderNodeCluster(cluster, state, diff, refCounts, arrows);
      heapCards.push({ key: cluster.key, isCluster: true, html, estW: cluster.mode === 'tree' ? 420 : Math.min(540, Math.max(260, cluster.nodeIds.length * 118)) });
    }

    // Build closure cell HTML (only cells referenced by any live function or frame!)
    const liveCells = new Set();
    for (const id of filteredIds) {
      const o = state.objects.get(id);
      if (o && o.kind === 'function' && o.extra && Array.isArray(o.extra.closures)) {
        for (const cl of o.extra.closures) liveCells.add(cl.cellId);
      }
    }
    for (const fid of state.frameStack) {
      const f = state.frames.get(fid);
      if (f && f.cellBinds) {
        for (const cid of f.cellBinds.values()) {
          if (state.cells.has(cid)) liveCells.add(cid);
        }
      }
    }
    for (const cid of this.planner.cellOrder) {
      if (!liveCells.has(cid)) continue;
      const c = state.cells.get(cid);
      if (!c) continue;
      const isChg = diff && diff.changedCells.has(cid);
      const valInfo = c.hasVal ? fmtInline(c.value, state) : { text: '비어 있음', cls: 'v-none' };
      const html = `
        <div class="heap-card kind-cell ${isChg ? 'is-changed' : ''}" data-cell-id="${cid}">
          <div class="heap-card-head">
            <span class="obj-kind-badge badge-cell">closure cell</span>
            <span class="obj-id">c${cid}</span>
          </div>
          <div class="cell-body ${isChg ? 'slot-changed' : ''}">
            <span class="var-name">${esc(c.name)}</span>
            <span class="eq-sep">=</span>
            <span class="var-val ${valInfo.cls}">${esc(valInfo.text)}</span>
          </div>
        </div>
      `;
      heapCards.push({ key: `cell:${cid}`, isCell: true, html });
      if (c.hasVal && isHeapRef(c.value)) {
        arrows.push({ from: `.heap-card[data-cell-id="${cid}"]`, to: `.heap-card[data-obj-id="${c.value.ref}"], .nl-node[data-obj-id="${c.value.ref}"]`, kind: isChg ? 'active' : 'cell' });
      }
    }

    // Build regular heap object cards
    for (const id of filteredIds) {
      const o = state.objects.get(id);
      if (!o) continue;
      aliveObjs.push(id);
      const html = this._renderHeapObject(o, state, diff, refCounts, arrows, visitedSet, queueSet);
      heapCards.push({ key: `obj:${id}`, objId: id, html });
    }

    if (heapCards.length === 0) {
      this.heapStage.innerHTML = `<div class="heap-empty">아직 힙에 만들어진 객체가 없어요.</div>`;
    } else {
      // Stable deterministic rendering inside a CSS grid/flow that preserves exact order
      // Plus: cache and reserve minimum heights per card so resizing content doesn't jiggle neighbors!
      this.heapStage.innerHTML = heapCards.map((c) => {
        const minH = this.objMaxH.get(c.key) || 0;
        const style = minH > 0 ? `style="min-height:${Math.round(minH)}px"` : '';
        return `<div class="heap-slot ${c.isCluster ? 'slot-wide' : ''}" data-slot-key="${esc(c.key)}" ${style}>${c.html}</div>`;
      }).join('');

      // Record max height monotonically per trace run to eliminate vertical jitter
      this.heapStage.querySelectorAll('.heap-slot').forEach((slot) => {
        const key = slot.dataset.slotKey;
        const h = slot.firstElementChild ? slot.firstElementChild.offsetHeight : 0;
        const prev = this.objMaxH.get(key) || 0;
        if (h > prev && h < 360) this.objMaxH.set(key, h);
      });
    }

    this._pendingArrows = arrows;
    // Draw arrows after layout settles
    requestAnimationFrame(() => this._drawArrows());
  }

  _renderFrame({ id, name, isGlobal, isActive, line, entries, changedMap, state, arrows, refCounts }) {
    const rows = entries.map(({ name: vName, val, cellId }) => {
      const chgKey = isGlobal ? vName : `${id}:${vName}`;
      const chg = changedMap.get(chgKey);
      const isChanged = !!chg;
      const isRef = isHeapRef(val);
      const isCell = isCellRef(val);
      const portId = `f${id}:${vName}`;
      let valHtml = '';
      let targetObjId = '';
      let targetCellId = '';

      if (isRef) {
        const obj = state.objects.get(val.ref);
        if (!obj) {
          // Built-in function or module imported from stdlib — display cleanly inline without dangling arrow!
          valHtml = `<span class="ref-chip ref-builtin">${esc(vName)} (내장)</span>`;
        } else {
          const typeLabel = obj.kind === 'instance' ? (obj.extra?.className || 'obj') : obj.kind;
          valHtml = `<span class="ref-chip">${esc(typeLabel)} <span class="ref-num">#${val.ref}</span></span><span class="port-dot" data-port-from="${esc(portId)}"></span>`;
          targetObjId = String(val.ref);
          const rc = refCounts.get(val.ref) || 0;
          arrows.push({
            from: `[data-port-from="${CSS.escape(portId)}"]`,
            to: `.heap-card[data-obj-id="${val.ref}"], .nl-node[data-obj-id="${val.ref}"]`,
            kind: isChanged ? 'active' : (rc >= 2 ? 'shared' : 'normal'),
          });
        }
      } else if (isCell) {
        const cobj = state.cells.get(val.cell);
        const info = cobj && cobj.hasVal ? fmtInline(cobj.value, state) : { text: '<empty>', cls: 'v-none' };
        valHtml = `<span class="var-val ${info.cls}">${esc(info.text)}</span><span class="cell-mini-badge">cell</span><span class="port-dot port-cell" data-port-from="${esc(portId)}"></span>`;
        targetCellId = String(val.cell);
        arrows.push({
          from: `[data-port-from="${CSS.escape(portId)}"]`,
          to: `.heap-card[data-cell-id="${val.cell}"]`,
          kind: 'cell',
        });
      } else {
        const info = fmtInline(val, state);
        valHtml = `<span class="var-val ${info.cls}">${esc(info.text)}</span>`;
        if (cellId && state.cells.has(cellId)) {
          valHtml += `<span class="cell-mini-badge" title="클로저 셀 공유">cell</span>`;
          targetCellId = String(cellId);
        }
      }

      let deltaHtml = '';
      if (isChanged && chg.hadOld && !isHeapRef(val) && !isCellRef(val)) {
        const oldT = fmtInline(chg.oldRef, state).text;
        const newT = fmtInline(val, state).text;
        if (oldT !== newT) {
          deltaHtml = `<span class="delta-pill" title="방금 바뀐 값">${esc(oldT)} → ${esc(newT)}</span>`;
        }
      } else if (isChanged && !chg.hadOld) {
        deltaHtml = `<span class="delta-pill delta-new">NEW</span>`;
      }

      return `
        <button type="button" class="var-row ${isChanged ? 'is-changed' : ''}"
          data-var-scope="${isGlobal ? 'global' : 'local'}"
          data-frame-id="${id}"
          data-var-name="${esc(vName)}"
          data-obj-id="${targetObjId}"
          data-cell-id="${targetCellId}"
          title="누르면 '${esc(vName)}'이(가) 언제 바뀌었는지 확인하고 그 순간으로 이동해요">
          <span class="var-name">${esc(vName)}</span>
          <span class="var-val-wrap">${deltaHtml}${valHtml}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="frame-card ${isGlobal ? 'is-global' : ''} ${isActive ? 'is-active' : ''}" data-frame-card="${id}">
        <div class="frame-head">
          <span class="frame-name">${esc(name)}</span>
          ${isActive ? `<span class="frame-badge">실행 중 · ${line}줄</span>` : `<span class="frame-line-tag">${line}줄 대기</span>`}
        </div>
        <div class="frame-body">
          ${rows || `<div class="frame-empty">변수 없음</div>`}
        </div>
      </div>
    `;
  }

  _renderHeapObject(o, state, diff, refCounts, arrows, visitedSet, queueSet) {
    const isNew = diff && diff.newObjects.has(o.id);
    const mut = diff && diff.mutatedObjects.get(o.id);
    const rc = refCounts.get(o.id) || 0;
    const isDead = rc === 0 && !isNew && !mut && o.kind !== 'class';
    const detected = detectObjectView(o, state);
    const defaultView = (this._gridRowIds && this._gridRowIds.has(o.id) && detected === 'bars') ? 'array' : detected;
    const view = this.viewOverrides.get(`obj:${o.id}`) || defaultView;
    const options = getViewOptions(o, detected);

    const toggleHtml = options.length > 1
      ? `<div class="view-pills">${options.map((opt) =>
        `<button type="button" class="view-pill ${view === opt.id ? 'is-on' : ''}" data-view-key="obj:${o.id}" data-view-toggle="${opt.id}">${esc(opt.label)}</button>`
      ).join('')}</div>`
      : '';

    const badges = [];
    if (isNew) badges.push(`<span class="obj-badge b-new">새 객체</span>`);
    if (rc >= 2) badges.push(`<span class="obj-badge b-shared" title="${rc}곳에서 같은 객체를 가리키고 있어요">공유 ×${rc}</span>`);
    if (isDead) badges.push(`<span class="obj-badge b-dead">참조 없음</span>`);

    const kindLabel = o.kind === 'instance' ? (o.extra?.className || 'instance') : o.kind;
    let body = '';

    switch (view) {
      case 'bars': body = this._renderBars(o, state, mut); break;
      case 'grid': body = this._renderGrid(o, state, mut, arrows); break;
      case 'graph': body = this._renderGraph(o, state, visitedSet, queueSet); break;
      case 'queue': body = this._renderQueue(o, state, mut, arrows); break;
      case 'stack': body = this._renderStackList(o, state, mut, arrows); break;
      case 'array': body = this._renderArray(o, state, mut, arrows); break;
      case 'dict': body = this._renderDict(o, state, mut, arrows); break;
      case 'set': body = this._renderSet(o, state, mut); break;
      case 'generator': body = this._renderGenerator(o, state, mut); break;
      case 'function': body = this._renderFunction(o, state, arrows); break;
      case 'class': body = this._renderClass(o, state); break;
      case 'range':
        body = `<div class="simple-obj">${esc(o.extra?.repr || 'range')}</div>`;
        break;
      default:
        body = this._renderInstanceCard(o, state, mut, arrows);
        break;
    }

    return `
      <div class="heap-card kind-${esc(o.kind)} view-${esc(view)} ${isNew ? 'is-new' : ''} ${mut ? 'is-mutated' : ''} ${isDead ? 'is-dead' : ''} ${rc >= 2 ? 'is-shared' : ''}"
           data-obj-id="${o.id}">
        <div class="heap-card-head" data-card-obj-id="${o.id}" title="누르면 이 객체가 언제 바뀌었는지 볼 수 있어요">
          <div class="head-left">
            <span class="obj-kind-badge">${esc(kindLabel)}</span>
            <span class="obj-id">#${o.id}</span>
            ${badges.join('')}
          </div>
          ${toggleHtml}
        </div>
        <div class="heap-card-body">${body}</div>
      </div>
    `;
  }

  _renderBars(o, state, mut) {
    const items = o.items || [];
    const shown = items.length > 40 ? items.slice(0, 40) : items;
    const nums = shown.map((v) => (typeof v === 'bigint' ? Number(v) : (typeof v === 'number' ? v : 0)));
    const maxAbs = Math.max(1, ...nums.map((x) => Math.abs(x)));
    const bars = shown.map((v, i) => {
      const n = nums[i];
      const pct = Math.max(6, Math.round((Math.abs(n) / maxAbs) * 100));
      const isChg = mut && mut.indices.has(i);
      const valTxt = formatTraceRef(v, state);
      return `
        <div class="bar-col ${isChg ? 'is-changed' : ''}">
          <span class="bar-val">${esc(valTxt)}</span>
          <div class="bar-track">
            <div class="bar-fill ${n < 0 ? 'is-neg' : ''}" style="height:${pct}%"></div>
          </div>
          <span class="bar-idx">${i}</span>
        </div>
      `;
    }).join('');
    const tailNote = items.length > 40 ? `<div class="trunc-note">… 외 ${items.length - 40}개 생략</div>` : '';
    return `<div class="bars-wrap">${bars}</div>${tailNote}`;
  }

  _renderGrid(o, state, mut, arrows) {
    const rows = o.items || [];
    const sharedRows = findSharedSubRows(o, state);
    const hasShared = sharedRows.size > 0;
    const maxCols = Math.max(1, ...rows.map((r) => {
      const ro = isHeapRef(r) ? state.objects.get(r.ref) : null;
      return ro && ro.items ? ro.items.length : 0;
    }));

    const warn = hasShared
      ? `<div class="shallow-warn">⚠️ 같은 행 객체 공유! (${Array.from(sharedRows.keys()).map((id) => `#${id}`).join(', ')}) 한 칸을 고치면 공유된 행이 함께 바뀌어요.</div>`
      : '';

    const colHeader = `<tr><th class="g-corner"></th>${Array.from({ length: maxCols }, (_, c) => `<th>${c}</th>`).join('')}</tr>`;
    const bodyRows = rows.map((r, ri) => {
      const ro = isHeapRef(r) ? state.objects.get(r.ref) : null;
      const shIdx = ro ? (sharedRows.get(ro.id) || 0) : 0;
      const rowMut = ro && mut && mut.indices.has(ri);
      const rowSubMut = ro && diffHasObj(this.lastDiff, ro.id);
      const cells = (ro && ro.items ? ro.items : []).map((cv, ci) => {
        const cm = this.lastDiff && ro && this.lastDiff.mutatedObjects.get(ro.id);
        const cChg = cm && cm.indices.has(ci);
        return `<td class="${cChg ? 'cell-changed' : ''}">${esc(fmtInline(cv, state).text)}</td>`;
      }).join('');
      return `
        <tr class="${shIdx ? `shared-row-${shIdx}` : ''} ${rowMut || rowSubMut ? 'row-touched' : ''}">
          <th class="g-rh">${ri} ${ro ? `<span class="g-rid">#${ro.id}</span>` : ''}</th>
          ${cells}
        </tr>
      `;
    }).join('');
    void arrows;
    return `${warn}<div class="grid-scroll"><table class="matrix-grid"><thead>${colHeader}</thead><tbody>${bodyRows}</tbody></table></div>`;
  }

  _renderGraph(o, state, visitedSet, queueSet) {
    const keys = o.order.map((kr) => String(o.entries.get(kr).key));
    const W = 280;
    const H = 210;
    const coords = this.planner.getGraphNodeCoords(o.id, keys, W, H);
    const edges = [];
    for (const kr of o.order) {
      const e = o.entries.get(kr);
      const u = String(e.key);
      const target = isHeapRef(e.value) ? state.objects.get(e.value.ref) : null;
      if (!target) continue;
      const nbrs = target.kind === 'set'
        ? target.order.map((mk) => String(target.members.get(mk)))
        : (target.items || []).map((x) => String(x));
      for (const v of nbrs) {
        if (!coords.has(v)) continue;
        edges.push([u, v]);
      }
    }

    const edgeSvg = edges.map(([u, v]) => {
      const p1 = coords.get(u);
      const p2 = coords.get(v);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const r = 17;
      const x1 = p1.x + (dx / len) * r;
      const y1 = p1.y + (dy / len) * r;
      const x2 = p2.x - (dx / len) * (r + 4);
      const y2 = p2.y - (dy / len) * (r + 4);
      const active = visitedSet.has(u) && (visitedSet.has(v) || queueSet.has(v));
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="g-edge ${active ? 'is-active' : ''}" marker-end="url(#g-arr-${o.id})" />`;
    }).join('');

    const nodeSvg = keys.map((k) => {
      const p = coords.get(k);
      const isQ = queueSet.has(k);
      const isV = visitedSet.has(k);
      const stCls = isQ ? 'is-queued' : (isV ? 'is-visited' : '');
      return `
        <g class="g-node ${stCls}" transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
          <circle r="17" />
          <text dy="4.5" text-anchor="middle">${esc(k.length > 3 ? k.slice(0, 3) : k)}</text>
        </g>
      `;
    }).join('');

    const legend = (visitedSet.size > 0 || queueSet.size > 0)
      ? `<div class="graph-legend"><span class="gl-dot gl-v"></span>방문함 <span class="gl-dot gl-q"></span>큐 대기</div>`
      : '';

    return `
      <svg class="graph-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <defs>
          <marker id="g-arr-${o.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#7B8794" />
          </marker>
        </defs>
        ${edgeSvg}
        ${nodeSvg}
      </svg>
      ${legend}
    `;
  }

  _renderQueue(o, state, mut, arrows) {
    const items = o.items || [];
    const cells = items.map((v, i) => {
      const isChg = mut && mut.indices.has(i);
      const info = fmtInline(v, state);
      return `<div class="q-cell ${isChg ? 'cell-changed' : ''}"><span class="q-val ${info.cls}">${esc(info.text)}</span></div>`;
    }).join('');
    void arrows;
    return `
      <div class="queue-wrap">
        <span class="q-end">← 앞</span>
        <div class="q-tube">${cells || '<span class="q-empty">비어 있음</span>'}</div>
        <span class="q-end">뒤 →</span>
      </div>
    `;
  }

  _renderStackList(o, state, mut, arrows) {
    const items = o.items || [];
    const rows = items.slice().reverse().map((v, ri) => {
      const i = items.length - 1 - ri;
      const isChg = mut && mut.indices.has(i);
      const info = fmtInline(v, state);
      return `<div class="st-cell ${isChg ? 'cell-changed' : ''}"><span class="st-idx">[${i}]</span><span class="${info.cls}">${esc(info.text)}</span>${ri === 0 ? '<span class="st-top">TOP</span>' : ''}</div>`;
    }).join('');
    void arrows;
    return `<div class="stack-view">${rows || '<div class="q-empty">비어 있음</div>'}</div>`;
  }

  _renderArray(o, state, mut, arrows) {
    const items = o.items || [];
    if (items.length === 0) return `<div class="q-empty">비어 있음</div>`;
    // Summarize massive arrays cleanly
    let idxs = [];
    if (items.length <= 28) {
      for (let i = 0; i < items.length; i++) idxs.push(i);
    } else {
      for (let i = 0; i < 16; i++) idxs.push(i);
      idxs.push(-1);
      if (mut) {
        for (const mi of mut.indices) {
          if (mi >= 16 && mi < items.length - 6 && !idxs.includes(mi)) idxs.push(mi);
        }
      }
      for (let i = items.length - 6; i < items.length; i++) idxs.push(i);
    }

    const cells = idxs.map((i) => {
      if (i === -1) return `<div class="arr-gap">… ${items.length - 22}개 생략 …</div>`;
      const v = items[i];
      const isChg = mut && mut.indices.has(i);
      if (isHeapRef(v)) {
        const pid = `o${o.id}:${i}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${v.ref}"], .nl-node[data-obj-id="${v.ref}"]`, kind: isChg ? 'active' : 'normal' });
        return `<div class="arr-cell ${isChg ? 'cell-changed' : ''}"><span class="arr-idx">${i}</span><span class="arr-ref">#${v.ref}</span><span class="port-dot" data-port-from="${esc(pid)}"></span></div>`;
      }
      const info = fmtInline(v, state);
      return `<div class="arr-cell ${isChg ? 'cell-changed' : ''}"><span class="arr-idx">${i}</span><span class="arr-val ${info.cls}">${esc(info.text)}</span></div>`;
    }).join('');
    return `<div class="arr-wrap">${cells}</div>`;
  }

  _renderDict(o, state, mut, arrows) {
    if (!o.entries || o.entries.size === 0) return `<div class="q-empty">비어 있음</div>`;
    const order = o.order.slice(0, 28);
    const rows = order.map((kr) => {
      const e = o.entries.get(kr);
      const isChg = mut && mut.keys.has(kr);
      const kt = fmtInline(e.key, state);
      let vh = '';
      if (isHeapRef(e.value)) {
        const pid = `d${o.id}:${kr}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${e.value.ref}"], .nl-node[data-obj-id="${e.value.ref}"]`, kind: isChg ? 'active' : 'normal' });
        vh = `<span class="ref-chip">#${e.value.ref}</span><span class="port-dot" data-port-from="${esc(pid)}"></span>`;
      } else {
        const vt = fmtInline(e.value, state);
        vh = `<span class="${vt.cls}">${esc(vt.text)}</span>`;
      }
      return `<div class="dict-row ${isChg ? 'cell-changed' : ''}"><span class="d-key ${kt.cls}">${esc(kt.text)}</span><span class="d-sep">→</span><span class="d-val">${vh}</span></div>`;
    }).join('');
    const more = o.order.length > 28 ? `<div class="trunc-note">… 외 ${o.order.length - 28}개 키</div>` : '';
    return `<div class="dict-wrap">${rows}</div>${more}`;
  }

  _renderSet(o, state, mut) {
    if (!o.members || o.members.size === 0) return `<div class="q-empty">비어 있음</div>`;
    const pills = o.order.slice(0, 32).map((kr) => {
      const v = o.members.get(kr);
      const isChg = mut && mut.keys.has(kr);
      return `<span class="set-pill ${isChg ? 'cell-changed' : ''}">${esc(fmtInline(v, state).text)}</span>`;
    }).join('');
    const more = o.order.length > 32 ? `<span class="trunc-note">+${o.order.length - 32}</span>` : '';
    return `<div class="set-wrap">${pills}${more}</div>`;
  }

  _renderGenerator(o, state) {
    const st = o.meta?.state || 'created';
    const labels = {
      created: { text: '시작 대기', cls: 'gs-created' },
      running: { text: '실행 중', cls: 'gs-running' },
      suspended: { text: '일시정지 (yield)', cls: 'gs-paused' },
      exhausted: { text: '종료됨', cls: 'gs-done' },
    };
    const info = labels[st] || labels.created;
    const yielded = (o.meta?.yielded || []).slice(-12);
    const chips = yielded.map((y) => `<span class="gen-y">${esc(fmtInline(y, state).text)}</span>`).join('');
    return `
      <div class="gen-wrap">
        <div class="gen-status-row">
          <span class="gen-name">${esc(o.meta?.name || 'generator')}()</span>
          <span class="gen-state ${info.cls}">${info.text}</span>
        </div>
        ${o.meta?.line ? `<div class="gen-line">멈춘 위치: ${o.meta.line}번째 줄</div>` : ''}
        <div class="gen-yields">내보낸 값: ${chips || '<span class="q-empty">아직 없음</span>'}</div>
      </div>
    `;
  }

  _renderFunction(o, state, arrows) {
    const params = (o.extra?.params || []).join(', ');
    const defs = o.extra?.defaults || [];
    const closures = o.extra?.closures || [];
    let defHtml = '';
    if (defs.length > 0) {
      const dRows = defs.map((d, i) => {
        if (isHeapRef(d)) {
          const pid = `fn${o.id}:d${i}`;
          arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${d.ref}"], .nl-node[data-obj-id="${d.ref}"]`, kind: 'shared' });
          return `<span class="fn-def-chip">기본값 #${d.ref}<span class="port-dot" data-port-from="${esc(pid)}"></span></span>`;
        }
        return `<span class="fn-def-chip">${esc(fmtInline(d, state).text)}</span>`;
      }).join('');
      defHtml = `<div class="fn-meta"><span class="fn-lbl">기본값:</span> ${dRows}</div>`;
    }
    let clHtml = '';
    if (closures.length > 0) {
      const cRows = closures.map((cl, i) => {
        const pid = `fn${o.id}:c${i}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-cell-id="${cl.cellId}"]`, kind: 'cell' });
        return `<span class="fn-cell-chip">${esc(cl.name)} → c${cl.cellId}<span class="port-dot port-cell" data-port-from="${esc(pid)}"></span></span>`;
      }).join('');
      clHtml = `<div class="fn-meta"><span class="fn-lbl">클로저:</span> ${cRows}</div>`;
    }
    return `
      <div class="fn-wrap">
        <div class="fn-sig">def <strong>${esc(o.extra?.name || 'fn')}</strong>(${esc(params)})</div>
        ${defHtml}
        ${clHtml}
      </div>
    `;
  }

  _renderClass(o) {
    const bases = (o.extra?.bases || []).filter((b) => b !== 'object');
    return `<div class="simple-obj">class <strong>${esc(o.extra?.name || '')}</strong>${bases.length ? `(${esc(bases.join(', '))})` : ''}</div>`;
  }

  _renderInstanceCard(o, state, mut, arrows) {
    if (!o.attrs || o.attrs.size === 0) return `<div class="q-empty">속성 없음</div>`;
    const rows = o.attrOrder.map((k) => {
      const v = o.attrs.get(k);
      const isChg = mut && mut.attrs.has(k);
      let vh = '';
      if (isHeapRef(v)) {
        const pid = `inst${o.id}:${k}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${v.ref}"], .nl-node[data-obj-id="${v.ref}"]`, kind: isChg ? 'active' : 'normal' });
        vh = `<span class="ref-chip">#${v.ref}</span><span class="port-dot" data-port-from="${esc(pid)}"></span>`;
      } else {
        const vt = fmtInline(v, state);
        vh = `<span class="${vt.cls}">${esc(vt.text)}</span>`;
      }
      return `<div class="dict-row ${isChg ? 'cell-changed' : ''}"><span class="d-key">.${esc(k)}</span><span class="d-sep">=</span><span class="d-val">${vh}</span></div>`;
    }).join('');
    return `<div class="dict-wrap">${rows}</div>`;
  }

  _renderNodeCluster(cluster, state, diff, refCounts, arrows) {
    const { key, detectedKind, mode, nodeIds, infoMap } = cluster;
    void arrows;
    // Collect active variable pointers to these nodes!
    const ptrLabels = new Map(); // nodeId -> string[]
    const addPtr = (name, val) => {
      if (isHeapRef(val) && infoMap.has(val.ref)) {
        let arr = ptrLabels.get(val.ref);
        if (!arr) { arr = []; ptrLabels.set(val.ref, arr); }
        arr.push(name);
      }
    };
    for (const [k, v] of state.globals.entries()) addPtr(k, v);
    if (state.frameStack.length > 0) {
      const top = state.frames.get(state.frameStack[state.frameStack.length - 1]);
      if (top) for (const [k, v] of top.locals.entries()) addPtr(k, v);
    }

    // Use stable precomputed coordinates!
    const isTree = mode === 'tree';
    const rawCoords = nodeIds.map((id, i) => {
      const p = this.planner.nodePos.get(id);
      if (p) return { id, rx: p.x, ry: p.y };
      return { id, rx: i, ry: 0 };
    });

    const minX = Math.min(...rawCoords.map((p) => p.rx));
    const maxX = Math.max(...rawCoords.map((p) => p.rx));
    const minY = Math.min(...rawCoords.map((p) => p.ry));
    const maxY = Math.max(...rawCoords.map((p) => p.ry));

    const nodeW = isTree ? 52 : 76;
    const nodeH = isTree ? 40 : 40;
    const stepX = isTree ? 64 : 112;
    const stepY = isTree ? 72 : 56;
    const padX = 48;
    const padTop = 44;
    const padBot = 30;

    const pos = new Map();
    if (isTree) {
      for (const p of rawCoords) {
        pos.set(p.id, {
          x: padX + (p.rx - minX) * stepX + nodeW / 2,
          y: padTop + (p.ry - minY) * stepY + nodeH / 2,
        });
      }
    } else {
      // Linked list horizontal stable slots (by node creation order!)
      rawCoords.forEach((p, i) => {
        pos.set(p.id, {
          x: padX + i * stepX + nodeW / 2,
          y: padTop + nodeH / 2 + 6,
        });
      });
    }

    const svgW = Math.max(260, padX * 2 + (isTree ? (maxX - minX) * stepX + nodeW : (rawCoords.length - 1) * stepX + nodeW + 30));
    const svgH = Math.max(115, padTop + padBot + (isTree ? (maxY - minY) * stepY + nodeH : nodeH + 14));

    const edgesSvg = [];
    for (const id of nodeIds) {
      const info = infoMap.get(id);
      const from = pos.get(id);
      const mut = diff && diff.mutatedObjects.get(id);
      for (const e of info.edges) {
        if (e.targetId === null || !pos.has(e.targetId)) continue;
        const to = pos.get(e.targetId);
        const isChg = mut && mut.attrs.has(e.label);
        if (isTree) {
          edgesSvg.push(`<line x1="${from.x}" y1="${from.y + nodeH / 2 - 4}" x2="${to.x}" y2="${to.y - nodeH / 2}" class="nl-edge ${isChg ? 'is-changed' : ''}" marker-end="url(#nl-arr-${key})" />`);
        } else {
          // Curved arrow if jumping over nodes or pointing backward (linked list reversal!)
          const backward = to.x < from.x;
          const dist = Math.abs(to.x - from.x);
          if (backward || dist > stepX + 10) {
            const arc = backward ? 36 : -32;
            const mx = (from.x + to.x) / 2;
            const sy = backward ? from.y + nodeH / 2 : from.y - nodeH / 2;
            const ey = backward ? to.y + nodeH / 2 + 2 : to.y - nodeH / 2 - 2;
            edgesSvg.push(`<path d="M ${from.x} ${sy} Q ${mx} ${sy + arc} ${to.x} ${ey}" class="nl-edge ${backward ? 'is-back' : ''} ${isChg ? 'is-changed' : ''}" fill="none" marker-end="url(#nl-arr-${key})" />`);
          } else {
            edgesSvg.push(`<line x1="${from.x + nodeW / 2 - 2}" y1="${from.y}" x2="${to.x - nodeW / 2 - 3}" y2="${to.y}" class="nl-edge ${isChg ? 'is-changed' : ''}" marker-end="url(#nl-arr-${key})" />`);
          }
        }
      }
    }

    const nodesSvg = nodeIds.map((id) => {
      const info = infoMap.get(id);
      const p = pos.get(id);
      const valText = info.valAttr ? formatTraceRef(info.valAttr.value, state) : `#${id}`;
      const isNew = diff && diff.newObjects.has(id);
      const mut = diff && diff.mutatedObjects.has(id);
      const ptrs = ptrLabels.get(id) || [];
      const ptrSvg = ptrs.length
        ? `<g transform="translate(${p.x}, ${p.y - nodeH / 2 - 12})">
             <text class="nl-ptr-text" text-anchor="middle">${esc(ptrs.slice(0, 3).join(', '))}</text>
             <line x1="0" y1="3" x2="0" y2="10" class="nl-ptr-line" />
           </g>`
        : '';
      const cls = `nl-node ${isNew ? 'is-new' : ''} ${mut ? 'is-changed' : ''}`;
      if (isTree) {
        return `${ptrSvg}
          <g class="${cls}" transform="translate(${p.x}, ${p.y})" data-obj-id="${id}">
            <circle r="20" />
            <text class="nl-val" dy="4.5" text-anchor="middle">${esc(valText)}</text>
            <text class="nl-id" dy="30" text-anchor="middle">#${id}</text>
          </g>`;
      }
      return `${ptrSvg}
        <g class="${cls}" transform="translate(${p.x - nodeW / 2}, ${p.y - nodeH / 2})" data-obj-id="${id}">
          <rect width="${nodeW}" height="${nodeH}" rx="8" />
          <line x1="${nodeW - 22}" y1="0" x2="${nodeW - 22}" y2="${nodeH}" class="nl-div" />
          <text class="nl-val" x="${(nodeW - 22) / 2}" y="${nodeH / 2 + 4.5}" text-anchor="middle">${esc(valText)}</text>
          <circle cx="${nodeW - 11}" cy="${nodeH / 2}" r="3.5" class="nl-dot" />
          <text class="nl-id" x="${nodeW / 2}" y="${nodeH + 12}" text-anchor="middle">#${id}</text>
        </g>`;
    }).join('');

    const title = isTree ? '트리 (자동 인식)' : '연결 리스트 (자동 인식)';
    const opts = [
      { id: detectedKind, label: detectedKind === 'tree' ? '트리' : '연결 리스트' },
      { id: 'card', label: '객체 카드' },
    ];
    const pills = opts.map((opt) =>
      `<button type="button" class="view-pill ${mode === opt.id ? 'is-on' : ''}" data-view-key="${esc(key)}" data-view-toggle="${opt.id}">${opt.label}</button>`
    ).join('');

    void refCounts;
    return `
      <div class="heap-card kind-cluster">
        <div class="heap-card-head">
          <div class="head-left">
            <span class="obj-kind-badge badge-struct">${title}</span>
            <span class="obj-id">노드 ${nodeIds.length}개</span>
          </div>
          <div class="view-pills">${pills}</div>
        </div>
        <div class="cluster-scroll">
          <svg class="cluster-svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}">
            <defs>
              <marker id="nl-arr-${key}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#475569" />
              </marker>
            </defs>
            ${edgesSvg.join('')}
            ${nodesSvg}
          </svg>
        </div>
      </div>
    `;
  }

  _clearArrows() {
    this.svg.querySelectorAll('path.ptr-arrow').forEach((p) => p.remove());
  }

  _drawArrows() {
    this._clearArrows();
    const arrows = this._pendingArrows || [];
    if (arrows.length === 0) return;

    const base = this.canvas.getBoundingClientRect();
    const inv = this.zoom > 0 ? 1 / this.zoom : 1;
    const w = this.canvas.scrollWidth;
    const h = this.canvas.scrollHeight;
    this.svg.setAttribute('width', String(w));
    this.svg.setAttribute('height', String(h));
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const frag = document.createDocumentFragment();
    for (const a of arrows) {
      let fromEl, toEl;
      try {
        fromEl = this.canvas.querySelector(a.from);
        toEl = this.canvas.querySelector(a.to);
      } catch {
        continue;
      }
      if (!fromEl || !toEl) continue;
      const fr = fromEl.getBoundingClientRect();
      const tr = toEl.getBoundingClientRect();
      // Skip cross-column arrows when stacked vertically on narrow mobile viewports
      const stacked = this.viewport.clientWidth <= 560;
      if (stacked) continue;
      const x1 = (fr.left + fr.width / 2 - base.left) * inv;
      const y1 = (fr.top + fr.height / 2 - base.top) * inv;
      const x2 = (tr.left - base.left) * inv;
      const y2 = (tr.top + Math.min(20, tr.height / 2) - base.top) * inv;
      if (Math.hypot(x2 - x1, y2 - y1) < 8) continue;

      const dx = x2 - x1;
      let d;
      if (dx >= 18) {
        const cp = Math.max(36, Math.min(130, dx * 0.45));
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + cp).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - cp).toFixed(1)} ${y2.toFixed(1)}, ${(x2 - 3).toFixed(1)} ${y2.toFixed(1)}`;
      } else {
        // Target is to the left or almost directly above/below — route gracefully via outer arch
        const tx = (tr.left + tr.width / 2 - base.left) * inv;
        const ty = (tr.top - base.top) * inv;
        const my = (y1 + ty) / 2;
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + 26).toFixed(1)} ${my.toFixed(1)}, ${tx.toFixed(1)} ${my.toFixed(1)}, ${tx.toFixed(1)} ${(ty - 3).toFixed(1)}`;
      }

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', `ptr-arrow kind-${a.kind}`);
      path.setAttribute('marker-end', `url(#arr-${a.kind})`);
      frag.appendChild(path);
    }
    this.svg.appendChild(frag);
  }
}

function diffHasObj(diff, id) {
  return !!(diff && diff.mutatedObjects && diff.mutatedObjects.has(id));
}
