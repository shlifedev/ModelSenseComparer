/* =====================================================================
 * 11_graph_canvas.js — High-Performance Single-Canvas Node Graph Editor
 *   60fps even with 500 nodes via viewport culling, LOD, and atlas blits.
 *   Pan/zoom, box select, drag-insert on wire, drop-wire-to-search,
 *   comment move+resize, cycle/type inline hints, minimap, keyboard wire.
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const NODE_W = 192;
  const HEADER_H = 26;
  const PORT_ROW_H = 20;
  const PORT_R = 5.5;
  const PREVIEW_H = 68;

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function cubicPt(x0, y0, x1, y1, x2, y2, x3, y3, t) {
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    return [
      mt2 * mt * x0 + 3 * mt2 * t * x1 + 3 * mt * t2 * x2 + t2 * t * x3,
      mt2 * mt * y0 + 3 * mt2 * t * y1 + 3 * mt * t2 * y2 + t2 * t * y3,
    ];
  }

  function distToCubic(px, py, x0, y0, x1, y1, x2, y2, x3, y3) {
    let minD = Infinity;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const [bx, by] = cubicPt(x0, y0, x1, y1, x2, y2, x3, y3, i / steps);
      const d = Math.hypot(px - bx, py - by);
      if (d < minD) minD = d;
    }
    return minD;
  }

  function edgeCtrlPts(ax, ay, bx, by) {
    const dx = Math.abs(bx - ax);
    const off = Math.max(46, Math.min(180, dx * 0.5 + (bx < ax ? 60 : 0)));
    return [ax + off, ay, bx - off, by];
  }

  function formatInlineSummary(node) {
    const p = node.params || {};
    if (node.type === 'Float') return Number(p.value ?? 0).toFixed(2);
    if (node.type === 'Vec2') return `${(+p.value?.[0] || 0).toFixed(1)}, ${(+p.value?.[1] || 0).toFixed(1)}`;
    if (node.type === 'Vec3') return `${(+p.value?.[0] || 0).toFixed(1)}, ${(+p.value?.[1] || 0).toFixed(1)}, ${(+p.value?.[2] || 0).toFixed(1)}`;
    if (node.type === 'Time') return `×${(+p.speed ?? 1).toFixed(2)}`;
    if (node.type === 'SineTime') return `${(+p.min ?? 0).toFixed(2)}~${(+p.max ?? 1).toFixed(2)}`;
    if (node.type === 'FBM') return `oct ${p.octaves | 0}`;
    if (node.type === 'Blend') {
      const modes = ['Normal', 'Mul', 'Screen', 'Overlay', 'Add', 'Dark', 'Light', 'Diff'];
      return modes[parseInt(p.mode, 10) || 0];
    }
    if (node.type === 'Swizzle') return `.${p.mask || 'xyz'}`;
    if (node.type === 'Output') return p.blendMode || 'opaque';
    return '';
  }

  class GraphCanvas {
    constructor(canvas, minimapCanvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.minimapCanvas = minimapCanvas;
      this.mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
      this.cb = callbacks || {};

      // Camera
      this.camX = 0;
      this.camY = 0;
      this.zoom = 1.0;

      // Selection & highlights
      this.selectedNodes = new Set();
      this.selectedComments = new Set();
      this.selectedEdgeId = null;
      this.highlightedNodes = new Set(); // from GLSL code line click
      this.highlightPulse = 0;
      this.errorNodeIds = new Set();
      this.unusedNodeIds = new Set();

      // Hover & interaction state
      this.hoverNodeId = null;
      this.hoverPort = null; // { nodeId, portId, direction, type, x, y }
      this.hoverEdgeId = null;
      this.hoverEdgeTip = null;
      this.pointerWorld = { x: 0, y: 0 };
      this.pointerScreen = { x: 0, y: 0 };
      this.spaceDown = false;

      this.drag = null; // { mode: 'pan'|'nodes'|'wire'|'box'|'comment'|'commentResize'|'minimap', ... }
      this.insertCandidate = null; // { edgeId, nodeId, inPort, outPort, midX, midY }
      this.inlineTip = null; // { x, y, text, kind: 'error'|'warn'|'ok'|'info', until }
      this.kbConnect = null; // keyboard wiring overlay
      this.demoPopNodes = new Map(); // nodeId -> birthTimeMs

      // Frame stats (for ?stress=1)
      this.isDragging = false;
      this.lastDrawnNodes = 0;
      this.lastDrawnEdges = 0;
      this.layoutCache = new Map();
      this.layoutVersion = -1;

      this._bindEvents();
      this._bindMinimap();
    }

    getScope() {
      return this.cb.getScope ? this.cb.getScope() : { nodes: [], edges: [], comments: [] };
    }

    getRoot() {
      return this.cb.getRoot ? this.cb.getRoot() : this.getScope();
    }

    invalidateLayout() {
      this.layoutCache.clear();
      this.layoutVersion++;
    }

    getNodeLayout(node) {
      const cached = this.layoutCache.get(node.id);
      if (cached && cached._x === node.x && cached._y === node.y && cached._col === !!node.collapsed && cached._prv === node.showPreview) {
        return cached;
      }
      const root = this.getRoot();
      const ports = SGE.getNodePorts(node, root);
      const hasPreview =
        !node.collapsed &&
        node.showPreview !== false &&
        node.type !== 'Output' &&
        node.type !== 'SubgraphOutput';

      const w = node.type === 'Output' ? 204 : NODE_W;
      const rows = node.collapsed ? 0 : Math.max(ports.inputs.length, ports.outputs.length, 1);
      const portsH = node.collapsed ? 0 : rows * PORT_ROW_H + 10;
      const previewH = hasPreview ? PREVIEW_H + 8 : 0;
      const h = HEADER_H + (node.collapsed ? 6 : portsH + previewH);

      const portsIn = ports.inputs.map((p, i) => ({
        ...p,
        direction: 'in',
        rx: 0,
        ry: HEADER_H + 14 + i * PORT_ROW_H,
      }));
      const portsOut = ports.outputs.map((p, i) => ({
        ...p,
        direction: 'out',
        rx: w,
        ry: HEADER_H + 14 + i * PORT_ROW_H,
      }));

      const layout = {
        _x: node.x,
        _y: node.y,
        _col: !!node.collapsed,
        _prv: node.showPreview,
        x: node.x,
        y: node.y,
        w,
        h,
        portsIn,
        portsOut,
        hasPreview,
        previewRect: hasPreview ? { x: 8, y: HEADER_H + portsH, w: w - 16, h: PREVIEW_H } : null,
      };
      this.layoutCache.set(node.id, layout);
      return layout;
    }

    getPortWorldPos(nodeId, direction, portId) {
      const scope = this.getScope();
      const nd = scope.nodes.find((n) => n.id === nodeId);
      if (!nd) return null;
      const lay = this.getNodeLayout(nd);
      const list = direction === 'in' ? lay.portsIn : lay.portsOut;
      const p = list.find((pp) => pp.id === portId);
      if (!p) return null;
      return { x: nd.x + p.rx, y: nd.y + p.ry, type: p.type, port: p };
    }

    screenToWorld(sx, sy) {
      const cw = this.canvas.clientWidth;
      const ch = this.canvas.clientHeight;
      return {
        x: (sx - cw * 0.5) / this.zoom + this.camX,
        y: (sy - ch * 0.5) / this.zoom + this.camY,
      };
    }

    worldToScreen(wx, wy) {
      const cw = this.canvas.clientWidth;
      const ch = this.canvas.clientHeight;
      return {
        x: (wx - this.camX) * this.zoom + cw * 0.5,
        y: (wy - this.camY) * this.zoom + ch * 0.5,
      };
    }

    fitAll(padding = 64) {
      const scope = this.getScope();
      if (!scope.nodes.length) {
        this.camX = 0; this.camY = 0; this.zoom = 1;
        return;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of scope.nodes) {
        const lay = this.getNodeLayout(n);
        if (n.x < minX) minX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.x + lay.w > maxX) maxX = n.x + lay.w;
        if (n.y + lay.h > maxY) maxY = n.y + lay.h;
      }
      for (const c of scope.comments || []) {
        if (c.x < minX) minX = c.x;
        if (c.y < minY) minY = c.y;
        if (c.x + c.w > maxX) maxX = c.x + c.w;
        if (c.y + c.h > maxY) maxY = c.y + c.h;
      }
      const cw = Math.max(100, this.canvas.clientWidth);
      const ch = Math.max(100, this.canvas.clientHeight);
      const bw = Math.max(120, maxX - minX + padding * 2);
      const bh = Math.max(120, maxY - minY + padding * 2 + 28);
      this.zoom = SGE.clamp(Math.min(cw / bw, ch / bh), 0.14, 1.35);
      this.camX = (minX + maxX) * 0.5;
      this.camY = (minY + maxY) * 0.5 + 8 / this.zoom;
    }

    focusNodes(nodeIds) {
      const scope = this.getScope();
      const targets = scope.nodes.filter((n) => nodeIds.includes(n.id));
      if (!targets.length) return;
      let cx = 0, cy = 0;
      for (const n of targets) {
        const lay = this.getNodeLayout(n);
        cx += n.x + lay.w * 0.5;
        cy += n.y + lay.h * 0.5;
      }
      this.camX = cx / targets.length;
      this.camY = cy / targets.length;
      if (this.zoom < 0.65) this.zoom = 0.85;
    }

    showTip(text, kind = 'error', screenX, screenY, duration = 2600) {
      this.inlineTip = {
        text,
        kind,
        x: screenX !== undefined ? screenX : this.pointerScreen.x,
        y: screenY !== undefined ? screenY : this.pointerScreen.y,
        until: performance.now() + duration,
      };
    }

    /* ---------------------- HIT TESTING ---------------------- */
    _hitTestPort(wx, wy) {
      const scope = this.getScope();
      const hitR = Math.max(10, 11 / this.zoom);
      for (let i = scope.nodes.length - 1; i >= 0; i--) {
        const nd = scope.nodes[i];
        const lay = this.getNodeLayout(nd);
        if (nd.collapsed) continue;
        // Quick bbox cull
        if (wx < nd.x - hitR - 4 || wx > nd.x + lay.w + hitR + 4 || wy < nd.y || wy > nd.y + lay.h) continue;
        for (const p of lay.portsOut) {
          const px = nd.x + p.rx, py = nd.y + p.ry;
          if (Math.hypot(wx - px, wy - py) <= hitR) {
            return { nodeId: nd.id, portId: p.id, direction: 'out', type: p.type, x: px, y: py };
          }
        }
        for (const p of lay.portsIn) {
          const px = nd.x + p.rx, py = nd.y + p.ry;
          if (Math.hypot(wx - px, wy - py) <= hitR) {
            return { nodeId: nd.id, portId: p.id, direction: 'in', type: p.type, x: px, y: py };
          }
        }
      }
      return null;
    }

    _hitTestNode(wx, wy) {
      const scope = this.getScope();
      for (let i = scope.nodes.length - 1; i >= 0; i--) {
        const nd = scope.nodes[i];
        const lay = this.getNodeLayout(nd);
        if (wx >= nd.x && wx <= nd.x + lay.w && wy >= nd.y && wy <= nd.y + lay.h) {
          const inHeader = wy <= nd.y + HEADER_H;
          const inCollapseBtn = inHeader && wx >= nd.x + lay.w - 22 && wx <= nd.x + lay.w - 4;
          const inPreviewBtn = inHeader && wx >= nd.x + lay.w - 40 && wx < nd.x + lay.w - 22;
          return { node: nd, lay, inHeader, inCollapseBtn, inPreviewBtn };
        }
      }
      return null;
    }

    _hitTestComment(wx, wy) {
      const scope = this.getScope();
      const comments = scope.comments || [];
      for (let i = comments.length - 1; i >= 0; i--) {
        const c = comments[i];
        if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + c.h) {
          const inResize = wx >= c.x + c.w - 18 && wy >= c.y + c.h - 18;
          const inHeader = wy <= c.y + 28;
          return { comment: c, inResize, inHeader };
        }
      }
      return null;
    }

    _hitTestEdge(wx, wy, skipNodeId, maxDist = 11) {
      const scope = this.getScope();
      const nodeMap = new Map(scope.nodes.map((n) => [n.id, n]));
      let best = null;
      let bestD = maxDist / Math.max(this.zoom, 0.45);
      for (const e of scope.edges) {
        if (skipNodeId && (e.fromNode === skipNodeId || e.toNode === skipNodeId)) continue;
        const fn = nodeMap.get(e.fromNode);
        const tn = nodeMap.get(e.toNode);
        if (!fn || !tn) continue;
        const fl = this.getNodeLayout(fn);
        const tl = this.getNodeLayout(tn);
        const fp = fl.portsOut.find((p) => p.id === e.fromPort);
        const tp = tl.portsIn.find((p) => p.id === e.toPort);
        const ax = fn.x + (fp ? fp.rx : fl.w);
        const ay = fn.y + (fp ? fp.ry : HEADER_H * 0.5);
        const bx = tn.x + (tp ? tp.rx : 0);
        const by = tn.y + (tp ? tp.ry : HEADER_H * 0.5);
        // Fast AABB reject
        const minX = Math.min(ax, bx) - 60, maxX = Math.max(ax, bx) + 60;
        const minY = Math.min(ay, by) - 60, maxY = Math.max(ay, by) + 60;
        if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;
        const [c1x, c1y, c2x, c2y] = edgeCtrlPts(ax, ay, bx, by);
        const d = distToCubic(wx, wy, ax, ay, c1x, c1y, c2x, c2y, bx, by);
        if (d < bestD) {
          bestD = d;
          const [mx, my] = cubicPt(ax, ay, c1x, c1y, c2x, c2y, bx, by, 0.5);
          best = { edge: e, dist: d, midX: mx, midY: my, fromType: fp ? fp.type : 'float', toType: tp ? tp.type : 'float' };
        }
      }
      return best;
    }

    _computeInsertCandidate(node) {
      const scope = this.getScope();
      const root = this.getRoot();
      const ports = SGE.getNodePorts(node, root);
      if (!ports.inputs.length || !ports.outputs.length) return null;
      const lay = this.getNodeLayout(node);
      const cx = node.x + lay.w * 0.5;
      const cy = node.y + lay.h * 0.5;
      const hit = this._hitTestEdge(cx, cy, node.id, 30);
      if (!hit) return null;
      const e = hit.edge;
      // Pick best matching input port & output port
      const inPort = ports.inputs.find((p) => p.type === hit.fromType) || ports.inputs[0];
      const outPort = ports.outputs.find((p) => p.type === hit.toType) || ports.outputs[0];
      // Cycle guard
      if (SGE.wouldCreateCycle(scope, e.fromNode, node.id) || SGE.wouldCreateCycle(scope, node.id, e.toNode)) return null;
      return { edgeId: e.id, nodeId: node.id, inPort: inPort.id, outPort: outPort.id, midX: hit.midX, midY: hit.midY };
    }

    /* ---------------------- EVENTS ---------------------- */
    _bindEvents() {
      const c = this.canvas;

      c.addEventListener('pointerdown', (e) => {
        c.focus();
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const w = this.screenToWorld(sx, sy);
        this.pointerScreen = { x: sx, y: sy };
        this.pointerWorld = w;

        // Middle button or Space+left or Alt+left -> Pan
        if (e.button === 1 || (e.button === 0 && (this.spaceDown || e.altKey))) {
          e.preventDefault();
          c.setPointerCapture(e.pointerId);
          this.drag = { mode: 'pan', startSX: sx, startSY: sy, origCX: this.camX, origCY: this.camY };
          this.isDragging = true;
          return;
        }
        if (e.button === 2) return; // context menu handled separately

        // 1. Port drag (wire)
        if (this.zoom >= 0.26) {
          const port = this._hitTestPort(w.x, w.y);
          if (port) {
            c.setPointerCapture(e.pointerId);
            this.drag = { mode: 'wire', from: port, hoverCheck: null };
            this.isDragging = true;
            return;
          }
        }

        // 2. Node hit
        const nh = this._hitTestNode(w.x, w.y);
        if (nh) {
          if (nh.inCollapseBtn) {
            if (this.cb.onToggleCollapse) this.cb.onToggleCollapse(nh.node.id);
            return;
          }
          if (nh.inPreviewBtn && nh.node.type !== 'Output' && nh.node.type !== 'SubgraphOutput') {
            if (this.cb.onTogglePreview) this.cb.onTogglePreview(nh.node.id);
            return;
          }
          this.selectedEdgeId = null;
          if (e.shiftKey) {
            if (this.selectedNodes.has(nh.node.id)) this.selectedNodes.delete(nh.node.id);
            else this.selectedNodes.add(nh.node.id);
          } else if (!this.selectedNodes.has(nh.node.id)) {
            this.selectedNodes.clear();
            this.selectedComments.clear();
            this.selectedNodes.add(nh.node.id);
          }
          if (this.cb.onSelectionChange) this.cb.onSelectionChange([...this.selectedNodes]);

          const scope = this.getScope();
          const startPos = [];
          for (const id of this.selectedNodes) {
            const nd = scope.nodes.find((x) => x.id === id);
            if (nd) startPos.push({ node: nd, ox: nd.x, oy: nd.y });
          }
          if (this.cb.onBeginGesture) this.cb.onBeginGesture('노드 이동');
          c.setPointerCapture(e.pointerId);
          this.drag = { mode: 'nodes', startWX: w.x, startWY: w.y, items: startPos, moved: false };
          this.isDragging = true;
          this.insertCandidate = null;
          return;
        }

        // 3. Comment box header / resize handle
        const ch = this._hitTestComment(w.x, w.y);
        if (ch) {
          if (ch.inResize) {
            if (this.cb.onBeginGesture) this.cb.onBeginGesture('코멘트 크기 조절');
            c.setPointerCapture(e.pointerId);
            this.drag = { mode: 'commentResize', comment: ch.comment, startWX: w.x, startWY: w.y, ow: ch.comment.w, oh: ch.comment.h };
            this.isDragging = true;
            return;
          }
          if (ch.inHeader) {
            this.selectedNodes.clear();
            this.selectedComments.clear();
            this.selectedComments.add(ch.comment.id);
            if (this.cb.onSelectionChange) this.cb.onSelectionChange([]);
            if (this.cb.onCommentSelect) this.cb.onCommentSelect(ch.comment.id);
            // Enclosed nodes move with the comment box!
            const scope = this.getScope();
            const cm = ch.comment;
            const enclosed = scope.nodes
              .filter((n) => n.x >= cm.x && n.y >= cm.y && n.x + 40 <= cm.x + cm.w && n.y + 20 <= cm.y + cm.h)
              .map((n) => ({ node: n, ox: n.x, oy: n.y }));
            if (this.cb.onBeginGesture) this.cb.onBeginGesture('코멘트 이동');
            c.setPointerCapture(e.pointerId);
            this.drag = { mode: 'comment', comment: cm, startWX: w.x, startWY: w.y, ox: cm.x, oy: cm.y, enclosed };
            this.isDragging = true;
            return;
          }
        }

        // 4. Edge click to select
        const eh = this._hitTestEdge(w.x, w.y, null, 9);
        if (eh) {
          this.selectedNodes.clear();
          this.selectedComments.clear();
          this.selectedEdgeId = eh.edge.id;
          if (this.cb.onSelectionChange) this.cb.onSelectionChange([]);
          return;
        }

        // 5. Box / marquee selection
        if (!e.shiftKey) {
          this.selectedNodes.clear();
          this.selectedComments.clear();
          this.selectedEdgeId = null;
          if (this.cb.onSelectionChange) this.cb.onSelectionChange([]);
        }
        c.setPointerCapture(e.pointerId);
        this.drag = { mode: 'box', startWX: w.x, startWY: w.y, curWX: w.x, curWY: w.y, additive: e.shiftKey };
      });

      c.addEventListener('pointermove', (e) => {
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const w = this.screenToWorld(sx, sy);
        this.pointerScreen = { x: sx, y: sy };
        this.pointerWorld = w;

        if (!this.drag) {
          this.hoverPort = this.zoom >= 0.26 ? this._hitTestPort(w.x, w.y) : null;
          const nh = !this.hoverPort ? this._hitTestNode(w.x, w.y) : null;
          this.hoverNodeId = nh ? nh.node.id : null;
          const eh = !this.hoverPort && !nh && this.zoom >= 0.45 ? this._hitTestEdge(w.x, w.y, null, 9) : null;
          this.hoverEdgeId = eh ? eh.edge.id : null;
          this.hoverEdgeTip = eh ? SGE.getConversionInfo(eh.fromType, eh.toType) : null;
          c.style.cursor = this.spaceDown ? 'grab' : this.hoverPort ? 'crosshair' : nh ? 'grab' : eh ? 'pointer' : 'default';
          return;
        }

        if (this.drag.mode === 'pan') {
          this.camX = this.drag.origCX - (sx - this.drag.startSX) / this.zoom;
          this.camY = this.drag.origCY - (sy - this.drag.startSY) / this.zoom;
          c.style.cursor = 'grabbing';
          return;
        }

        if (this.drag.mode === 'nodes') {
          const dx = w.x - this.drag.startWX;
          const dy = w.y - this.drag.startWY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.drag.moved = true;
          for (const it of this.drag.items) {
            it.node.x = it.ox + dx;
            it.node.y = it.oy + dy;
          }
          // Check drop-on-edge insert when dragging a single node!
          if (this.drag.items.length === 1 && this.drag.moved) {
            this.insertCandidate = this._computeInsertCandidate(this.drag.items[0].node);
          } else {
            this.insertCandidate = null;
          }
          return;
        }

        if (this.drag.mode === 'comment') {
          const dx = w.x - this.drag.startWX;
          const dy = w.y - this.drag.startWY;
          this.drag.comment.x = this.drag.ox + dx;
          this.drag.comment.y = this.drag.oy + dy;
          for (const it of this.drag.enclosed) {
            it.node.x = it.ox + dx;
            it.node.y = it.oy + dy;
          }
          return;
        }

        if (this.drag.mode === 'commentResize') {
          this.drag.comment.w = Math.max(160, this.drag.ow + (w.x - this.drag.startWX));
          this.drag.comment.h = Math.max(100, this.drag.oh + (w.y - this.drag.startWY));
          return;
        }

        if (this.drag.mode === 'box') {
          this.drag.curWX = w.x;
          this.drag.curWY = w.y;
          return;
        }

        if (this.drag.mode === 'wire') {
          const target = this._hitTestPort(w.x, w.y);
          this.hoverPort = target;
          if (target) {
            const check = SGE.validateConnection(this.getScope(), this.getRoot(), this.drag.from, target);
            this.drag.hoverCheck = check;
          } else {
            this.drag.hoverCheck = null;
          }
        }
      });

      const endDrag = (e) => {
        if (!this.drag) return;
        const d = this.drag;
        this.drag = null;
        this.isDragging = false;
        c.style.cursor = 'default';

        if (d.mode === 'nodes') {
          if (this.insertCandidate && this.cb.onInsertNodeOnEdge) {
            const cand = this.insertCandidate;
            this.insertCandidate = null;
            this.cb.onInsertNodeOnEdge(cand);
          } else if (this.cb.onEndGesture) {
            this.cb.onEndGesture();
          }
          return;
        }

        if (d.mode === 'comment' || d.mode === 'commentResize') {
          if (this.cb.onEndGesture) this.cb.onEndGesture();
          return;
        }

        if (d.mode === 'box') {
          const x0 = Math.min(d.startWX, d.curWX);
          const x1 = Math.max(d.startWX, d.curWX);
          const y0 = Math.min(d.startWY, d.curWY);
          const y1 = Math.max(d.startWY, d.curWY);
          if (x1 - x0 > 4 || y1 - y0 > 4) {
            const scope = this.getScope();
            for (const nd of scope.nodes) {
              const lay = this.getNodeLayout(nd);
              if (nd.x + lay.w >= x0 && nd.x <= x1 && nd.y + lay.h >= y0 && nd.y <= y1) {
                this.selectedNodes.add(nd.id);
              }
            }
            for (const cm of scope.comments || []) {
              if (cm.x + cm.w >= x0 && cm.x <= x1 && cm.y + cm.h >= y0 && cm.y <= y1) {
                this.selectedComments.add(cm.id);
              }
            }
            if (this.cb.onSelectionChange) this.cb.onSelectionChange([...this.selectedNodes]);
          }
          return;
        }

        if (d.mode === 'wire') {
          const rect = c.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const w = this.screenToWorld(sx, sy);
          const target = this._hitTestPort(w.x, w.y);
          if (target) {
            const check = SGE.validateConnection(this.getScope(), this.getRoot(), d.from, target);
            if (check.ok) {
              if (this.cb.onConnect) this.cb.onConnect(check);
            } else {
              // Show crisp inline failure reason right at cursor!
              this.showTip(check.reason, 'error', sx, sy - 16, 3000);
            }
          } else {
            // Check if dropped onto a node body or empty space -> type-filtered node picker!
            const nh = this._hitTestNode(w.x, w.y);
            if (nh && nh.node.id === d.from.nodeId) {
              this.showTip('같은 노드의 포트는 연결할 수 없어요', 'error', sx, sy - 16, 2200);
            } else if (!nh && this.cb.onDropWireEmpty) {
              this.cb.onDropWireEmpty({
                from: d.from,
                screenX: e.clientX,
                screenY: e.clientY,
                worldX: w.x,
                worldY: w.y,
              });
            }
          }
        }
      };

      c.addEventListener('pointerup', endDrag);
      c.addEventListener('pointercancel', endDrag);

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const before = this.screenToWorld(sx, sy);
        const factor = Math.exp(-e.deltaY * 0.0014);
        this.zoom = SGE.clamp(this.zoom * factor, 0.14, 2.4);
        const after = this.screenToWorld(sx, sy);
        this.camX += before.x - after.x;
        this.camY += before.y - after.y;
      }, { passive: false });

      c.addEventListener('dblclick', (e) => {
        const rect = c.getBoundingClientRect();
        const w = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        const nh = this._hitTestNode(w.x, w.y);
        if (nh) {
          if (nh.node.type === 'Subgraph' && this.cb.onEnterSubgraph) {
            this.cb.onEnterSubgraph(nh.node.params.subgraphId);
          } else if (this.cb.onNodeDoubleClick) {
            this.cb.onNodeDoubleClick(nh.node, e.clientX, e.clientY);
          }
          return;
        }
        const ch = this._hitTestComment(w.x, w.y);
        if (ch && ch.inHeader && this.cb.onCommentRename) {
          this.cb.onCommentRename(ch.comment);
          return;
        }
        if (this.cb.onOpenPicker) {
          this.cb.onOpenPicker({ screenX: e.clientX, screenY: e.clientY, worldX: w.x, worldY: w.y });
        }
      });

      c.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const rect = c.getBoundingClientRect();
        const w = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        const nh = this._hitTestNode(w.x, w.y);
        const eh = !nh ? this._hitTestEdge(w.x, w.y, null, 10) : null;
        if (this.cb.onContextMenu) {
          this.cb.onContextMenu({
            clientX: e.clientX,
            clientY: e.clientY,
            worldX: w.x,
            worldY: w.y,
            node: nh ? nh.node : null,
            edge: eh ? eh.edge : null,
          });
        }
      });
    }

    _bindMinimap() {
      const m = this.minimapCanvas;
      if (!m) return;
      let dragging = false;
      const panFromEvent = (e) => {
        if (!this._mmBounds) return;
        const rect = m.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const { minX, minY, scale, ox, oy } = this._mmBounds;
        this.camX = (mx - ox) / scale + minX;
        this.camY = (my - oy) / scale + minY;
      };
      m.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        dragging = true;
        m.setPointerCapture(e.pointerId);
        panFromEvent(e);
      });
      m.addEventListener('pointermove', (e) => {
        if (dragging) panFromEvent(e);
      });
      m.addEventListener('pointerup', () => { dragging = false; });
      m.addEventListener('pointercancel', () => { dragging = false; });
    }

    /* ---------------------- RENDER ---------------------- */
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, this.canvas.clientWidth);
      const ch = Math.max(1, this.canvas.clientHeight);
      const pw = Math.floor(cw * dpr);
      const ph = Math.floor(ch * dpr);
      if (this.canvas.width !== pw || this.canvas.height !== ph) {
        this.canvas.width = pw;
        this.canvas.height = ph;
      }
      return { cw, ch, dpr };
    }

    render(thumbAtlas, timeSec) {
      const { cw, ch, dpr } = this.resize();
      const ctx = this.ctx;
      const scope = this.getScope();
      const root = this.getRoot();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Background
      ctx.fillStyle = '#0f1218';
      ctx.fillRect(0, 0, cw, ch);

      // Adaptive dot/grid lines
      const gridStep = this.zoom < 0.35 ? 160 : 32;
      const majorStep = gridStep * 5;
      const halfW = cw * 0.5 / this.zoom;
      const halfH = ch * 0.5 / this.zoom;
      const viewL = this.camX - halfW;
      const viewR = this.camX + halfW;
      const viewT = this.camY - halfH;
      const viewB = this.camY + halfH;

      ctx.save();
      ctx.translate(cw * 0.5, ch * 0.5);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.camX, -this.camY);

      // Grid lines
      const startX = Math.floor(viewL / gridStep) * gridStep;
      const startY = Math.floor(viewT / gridStep) * gridStep;
      if (this.zoom >= 0.25) {
        ctx.strokeStyle = 'rgba(255,255,255,0.028)';
        ctx.lineWidth = 1 / this.zoom;
        ctx.beginPath();
        for (let x = startX; x <= viewR; x += gridStep) { ctx.moveTo(x, viewT); ctx.lineTo(x, viewB); }
        for (let y = startY; y <= viewB; y += gridStep) { ctx.moveTo(viewL, y); ctx.lineTo(viewR, y); }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1.2 / this.zoom;
      ctx.beginPath();
      const msx = Math.floor(viewL / majorStep) * majorStep;
      const msy = Math.floor(viewT / majorStep) * majorStep;
      for (let x = msx; x <= viewR; x += majorStep) { ctx.moveTo(x, viewT); ctx.lineTo(x, viewB); }
      for (let y = msy; y <= viewB; y += majorStep) { ctx.moveTo(viewL, y); ctx.lineTo(viewR, y); }
      ctx.stroke();

      // 1. Comment Boxes
      for (const cm of scope.comments || []) {
        if (cm.x + cm.w < viewL || cm.x > viewR || cm.y + cm.h < viewT || cm.y > viewB) continue;
        const sel = this.selectedComments.has(cm.id);
        ctx.save();
        roundRectPath(ctx, cm.x, cm.y, cm.w, cm.h, 10);
        ctx.fillStyle = (cm.color || '#3b82f6') + '16';
        ctx.fill();
        ctx.lineWidth = sel ? 2 : 1;
        ctx.strokeStyle = sel ? '#fff' : (cm.color || '#3b82f6') + '66';
        ctx.stroke();
        // Header tint
        roundRectPath(ctx, cm.x, cm.y, cm.w, 26, 8);
        ctx.fillStyle = (cm.color || '#3b82f6') + '2c';
        ctx.fill();
        if (this.zoom >= 0.28) {
          ctx.fillStyle = '#e5e9f0';
          ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
          ctx.textBaseline = 'middle';
          ctx.fillText(cm.title || '그룹', cm.x + 12, cm.y + 13);
        }
        // Resize corner
        ctx.fillStyle = (cm.color || '#3b82f6') + '88';
        ctx.beginPath();
        ctx.moveTo(cm.x + cm.w - 14, cm.y + cm.h - 2);
        ctx.lineTo(cm.x + cm.w - 2, cm.y + cm.h - 14);
        ctx.lineTo(cm.x + cm.w - 2, cm.y + cm.h - 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Build node lookup for fast edge drawing
      const nodeMap = new Map();
      const visibleNodes = [];
      for (const nd of scope.nodes) {
        nodeMap.set(nd.id, nd);
        const lay = this.getNodeLayout(nd);
        if (nd.x + lay.w >= viewL - 40 && nd.x <= viewR + 40 && nd.y + lay.h >= viewT - 40 && nd.y <= viewB + 40) {
          visibleNodes.push(nd);
        }
      }

      const lodLow = this.zoom < 0.26;

      // Update visible live thumbnails within ms budget (only when not zoomed way out)
      if (thumbAtlas && !lodLow) {
        thumbAtlas.updateVisible(visibleNodes, scope, root, timeSec, this.isDragging, 3.5);
      }

      // 2. Edges (Wires)
      let drawnEdges = 0;
      const pulsePhase = (performance.now() * 0.004) % 1;
      for (const e of scope.edges) {
        const fn = nodeMap.get(e.fromNode);
        const tn = nodeMap.get(e.toNode);
        if (!fn || !tn) continue;
        const fl = this.getNodeLayout(fn);
        const tl = this.getNodeLayout(tn);
        const fp = fl.portsOut.find((p) => p.id === e.fromPort);
        const tp = tl.portsIn.find((p) => p.id === e.toPort);
        const ax = fn.x + (fp ? fp.rx : fl.w);
        const ay = fn.y + (fp ? fp.ry : HEADER_H * 0.5);
        const bx = tn.x + (tp ? tp.rx : 0);
        const by = tn.y + (tp ? tp.ry : HEADER_H * 0.5);

        const minX = Math.min(ax, bx) - 80, maxX = Math.max(ax, bx) + 80;
        const minY = Math.min(ay, by) - 60, maxY = Math.max(ay, by) + 60;
        if (maxX < viewL || minX > viewR || maxY < viewT || minY > viewB) continue;
        drawnEdges++;

        const ft = fp ? fp.type : 'float';
        const tt = tp ? tp.type : 'float';
        const c1 = SGE.PORT_COLORS[ft] || '#8aa0c0';
        const c2 = SGE.PORT_COLORS[tt] || '#8aa0c0';

        const isSel = e.id === this.selectedEdgeId;
        const isHov = e.id === this.hoverEdgeId;
        const isIns = this.insertCandidate && this.insertCandidate.edgeId === e.id;
        const isCodeEdge = this.highlightedNodes.has(e.fromNode) && this.highlightedNodes.has(e.toNode);

        if (lodLow) {
          ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(130, 155, 190, 0.42)';
          ctx.lineWidth = isSel ? 2.5 / this.zoom : 1 / this.zoom;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          continue;
        }

        const [cx1, cy1, cx2, cy2] = edgeCtrlPts(ax, ay, bx, by);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.bezierCurveTo(cx1, cy1, cx2, cy2, bx, by);

        if (isIns) {
          ctx.save();
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 4.2;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -pulsePhase * 28;
          ctx.stroke();
          ctx.restore();
        } else if (isSel || isHov || isCodeEdge) {
          ctx.strokeStyle = isSel ? '#ffffff' : isCodeEdge ? '#38bdf8' : '#e2e8f0';
          ctx.lineWidth = isSel ? 3.5 : 3.0;
          ctx.stroke();
        } else {
          if (c1 === c2) {
            ctx.strokeStyle = c1 + 'cc';
          } else {
            const grad = ctx.createLinearGradient(ax, ay, bx, by);
            grad.addColorStop(0, c1 + 'dd');
            grad.addColorStop(1, c2 + 'dd');
            ctx.strokeStyle = grad;
          }
          ctx.lineWidth = 2.1;
          const conv = SGE.getConversionInfo(ft, tt);
          if (conv.kind === 'narrow') {
            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.stroke();
          }
        }
      }
      this.lastDrawnEdges = drawnEdges;

      // Active wire drag preview
      if (this.drag && this.drag.mode === 'wire') {
        const f = this.drag.from;
        const tx = this.hoverPort ? this.hoverPort.x : this.pointerWorld.x;
        const ty = this.hoverPort ? this.hoverPort.y : this.pointerWorld.y;
        const ax = f.direction === 'out' ? f.x : tx;
        const ay = f.direction === 'out' ? f.y : ty;
        const bx = f.direction === 'out' ? tx : f.x;
        const by = f.direction === 'out' ? ty : f.y;
        const [cx1, cy1, cx2, cy2] = edgeCtrlPts(ax, ay, bx, by);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.bezierCurveTo(cx1, cy1, cx2, cy2, bx, by);
        const hc = this.drag.hoverCheck;
        ctx.strokeStyle = hc ? (hc.ok ? (hc.kind === 'narrow' ? '#f59e0b' : '#22c55e') : '#ef4444') : (SGE.PORT_COLORS[f.type] || '#fff');
        ctx.lineWidth = 2.8;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.restore();
      }

      // Keyboard connect mode preview wire
      if (this.kbConnect && this.kbConnect.fromNodeId && this.kbConnect.fromPortId) {
        const sp = this.getPortWorldPos(this.kbConnect.fromNodeId, 'out', this.kbConnect.fromPortId);
        let tp = null;
        if (this.kbConnect.toNodeId && this.kbConnect.toPortId) {
          tp = this.getPortWorldPos(this.kbConnect.toNodeId, 'in', this.kbConnect.toPortId);
        } else if (this.kbConnect.toNodeId) {
          const tn = nodeMap.get(this.kbConnect.toNodeId);
          if (tn) tp = { x: tn.x, y: tn.y + 38 };
        }
        if (sp && tp) {
          const [cx1, cy1, cx2, cy2] = edgeCtrlPts(sp.x, sp.y, tp.x, tp.y);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.bezierCurveTo(cx1, cy1, cx2, cy2, tp.x, tp.y);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3.0;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -pulsePhase * 28;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3. Nodes
      const nowMs = performance.now();
      const useShadow = !lodLow && visibleNodes.length < 90;
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.009);
      this.lastDrawnNodes = visibleNodes.length;

      for (const nd of visibleNodes) {
        const lay = this.getNodeLayout(nd);
        const def = SGE.getNodeDef(nd.type);
        const catMeta = SGE.CATEGORY_META[def ? def.category : 'math'] || SGE.CATEGORY_META.math;
        const sel = this.selectedNodes.has(nd.id);
        const isHov = this.hoverNodeId === nd.id;
        const isErr = this.errorNodeIds.has(nd.id);
        const isHL = this.highlightedNodes.has(nd.id);
        const isUnused = !scope.isSubgraph && this.unusedNodeIds.has(nd.id) && nd.type !== 'Output';

        // Demo pop-in animation
        let popScale = 1;
        const birth = this.demoPopNodes.get(nd.id);
        if (birth !== undefined) {
          const age = (nowMs - birth) / 280;
          if (age < 1) {
            popScale = 0.65 + 0.35 * (1 - Math.pow(1 - age, 3));
          } else {
            this.demoPopNodes.delete(nd.id);
          }
        }

        ctx.save();
        if (popScale !== 1) {
          const cx = nd.x + lay.w * 0.5;
          const cy = nd.y + lay.h * 0.5;
          ctx.translate(cx, cy);
          ctx.scale(popScale, popScale);
          ctx.translate(-cx, -cy);
        }
        if (isUnused && !sel && !isHL) ctx.globalAlpha = 0.62;

        if (lodLow) {
          // Ultra-fast LOD card for 500+ node zoomed-out dragging
          ctx.fillStyle = '#1b1f29';
          ctx.fillRect(nd.x, nd.y, lay.w, lay.h);
          ctx.fillStyle = catMeta.color;
          ctx.fillRect(nd.x, nd.y, lay.w, HEADER_H);
          if (sel || isErr || isHL) {
            ctx.strokeStyle = isErr ? '#ef4444' : isHL ? '#38bdf8' : '#ffffff';
            ctx.lineWidth = 2 / this.zoom;
            ctx.strokeRect(nd.x, nd.y, lay.w, lay.h);
          }
          ctx.restore();
          continue;
        }

        // Glow/highlight border
        if (isHL) {
          ctx.save();
          roundRectPath(ctx, nd.x - 4, nd.y - 4, lay.w + 8, lay.h + 8, 12);
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + 0.45 * pulse})`;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();
        }
        if (isErr) {
          ctx.save();
          roundRectPath(ctx, nd.x - 3, nd.y - 3, lay.w + 6, lay.h + 6, 11);
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 + 0.45 * pulse})`;
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.restore();
        }

        // Card body
        if (useShadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.42)';
          ctx.shadowBlur = sel ? 18 : 10;
          ctx.shadowOffsetY = 4;
        }
        roundRectPath(ctx, nd.x, nd.y, lay.w, lay.h, 8);
        ctx.fillStyle = sel ? '#1f2533' : '#181c25';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Category header strip
        ctx.save();
        roundRectPath(ctx, nd.x, nd.y, lay.w, HEADER_H, 8);
        ctx.clip();
        ctx.fillStyle = catMeta.color + (sel ? 'e8' : 'cc');
        ctx.fillRect(nd.x, nd.y, lay.w, HEADER_H);
        const hg = ctx.createLinearGradient(0, nd.y, 0, nd.y + HEADER_H);
        hg.addColorStop(0, 'rgba(255,255,255,0.16)');
        hg.addColorStop(1, 'rgba(0,0,0,0.22)');
        ctx.fillStyle = hg;
        ctx.fillRect(nd.x, nd.y, lay.w, HEADER_H);
        ctx.restore();

        // Card outline
        roundRectPath(ctx, nd.x, nd.y, lay.w, lay.h, 8);
        ctx.lineWidth = sel ? 1.8 : 1.0;
        ctx.strokeStyle = isErr ? '#ef4444' : isHL ? '#38bdf8' : sel ? '#f8fafc' : isHov ? '#475569' : '#2a3142';
        ctx.stroke();

        // Title text
        const title = SGE.getNodeDisplayTitle(nd, root);
        ctx.fillStyle = '#0c1017';
        ctx.font = '700 11.5px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(title, nd.x + 9, nd.y + HEADER_H * 0.5 + 0.5, lay.w - 50);

        // Header tiny toggles: preview eye & collapse chevron
        if (nd.type !== 'Output' && nd.type !== 'SubgraphOutput') {
          ctx.fillStyle = nd.showPreview !== false ? 'rgba(10,14,22,0.75)' : 'rgba(10,14,22,0.32)';
          ctx.font = '700 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(nd.showPreview !== false ? '◉' : '○', nd.x + lay.w - 30, nd.y + HEADER_H * 0.5 + 0.5);
        }
        ctx.fillStyle = 'rgba(10,14,22,0.75)';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(nd.collapsed ? '▸' : '▾', nd.x + lay.w - 13, nd.y + HEADER_H * 0.5 + 0.5);

        // Error pill badge
        if (isErr) {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(nd.x + lay.w - 2, nd.y + 2, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '800 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('!', nd.x + lay.w - 2, nd.y + 2.5);
        }

        if (!nd.collapsed) {
          // Summary value badge inside header/top body if applicable
          const sum = formatInlineSummary(nd);
          if (sum && !lay.portsIn.length && nd.type !== 'Color') {
            ctx.fillStyle = '#9aa6bf';
            ctx.font = '500 10.5px ui-monospace, "SF Mono", Menlo, monospace';
            ctx.textAlign = 'left';
            ctx.fillText(sum, nd.x + 10, nd.y + HEADER_H + 14);
          }

          // Color swatch for Color node
          if (nd.type === 'Color' && nd.params && nd.params.color) {
            ctx.fillStyle = SGE.rgb01ToHex(nd.params.color);
            roundRectPath(ctx, nd.x + 10, nd.y + HEADER_H + 7, 34, 14, 3);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          // Ports: inputs
          ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
          ctx.textBaseline = 'middle';
          for (const p of lay.portsIn) {
            const px = nd.x + p.rx, py = nd.y + p.ry;
            const col = SGE.PORT_COLORS[p.type] || '#cbd5e1';
            const isPHov = this.hoverPort && this.hoverPort.nodeId === nd.id && this.hoverPort.portId === p.id && this.hoverPort.direction === 'in';
            ctx.beginPath();
            ctx.arc(px, py, isPHov ? PORT_R + 2 : PORT_R, 0, Math.PI * 2);
            ctx.fillStyle = isPHov ? '#fff' : '#0f1218';
            ctx.fill();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = col;
            ctx.stroke();
            ctx.fillStyle = '#cbd5e1';
            ctx.textAlign = 'left';
            ctx.fillText(p.name, px + 10, py + 0.5);
          }

          // Ports: outputs
          for (const p of lay.portsOut) {
            const px = nd.x + p.rx, py = nd.y + p.ry;
            const col = SGE.PORT_COLORS[p.type] || '#cbd5e1';
            const isPHov = this.hoverPort && this.hoverPort.nodeId === nd.id && this.hoverPort.portId === p.id && this.hoverPort.direction === 'out';
            ctx.beginPath();
            ctx.arc(px, py, isPHov ? PORT_R + 2 : PORT_R, 0, Math.PI * 2);
            ctx.fillStyle = col;
            ctx.fill();
            ctx.lineWidth = isPHov ? 2 : 1.2;
            ctx.strokeStyle = isPHov ? '#fff' : '#0b0e14';
            ctx.stroke();
            ctx.fillStyle = '#e2e8f0';
            ctx.textAlign = 'right';
            ctx.fillText(p.name, px - 10, py + 0.5);
          }

          // Live WebGL2 mini-preview thumbnail!
          if (lay.hasPreview) {
            const pr = lay.previewRect;
            const dx = nd.x + pr.x;
            const dy = nd.y + pr.y;
            roundRectPath(ctx, dx, dy, pr.w, pr.h, 5);
            ctx.save();
            ctx.clip();
            const drew = thumbAtlas && thumbAtlas.drawNodeTile(ctx, scope, nd, dx, dy, pr.w, pr.h);
            if (!drew) {
              ctx.fillStyle = '#11141b';
              ctx.fillRect(dx, dy, pr.w, pr.h);
              if (thumbAtlas && thumbAtlas.isNodeFailed(scope, nd)) {
                ctx.fillStyle = '#ef444488';
                ctx.font = '600 10px ui-monospace, monospace';
                ctx.textAlign = 'center';
                ctx.fillText('미리보기 오류', dx + pr.w * 0.5, dy + pr.h * 0.5);
              }
            }
            ctx.restore();
            roundRectPath(ctx, dx, dy, pr.w, pr.h, 5);
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          // Subgraph badge
          if (nd.type === 'Subgraph') {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
            ctx.font = '600 9px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('더블클릭하여 편집', nd.x + lay.w * 0.5, nd.y + lay.h - 6);
          }
        }

        ctx.restore();
      }

      // Insert-on-edge pill indicator
      if (this.insertCandidate) {
        const { midX, midY } = this.insertCandidate;
        ctx.save();
        roundRectPath(ctx, midX - 42, midY - 12, 84, 24, 12);
        ctx.fillStyle = '#15803d';
        ctx.fill();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('끼워 넣기', midX, midY + 0.5);
        ctx.restore();
      }

      // Box selection marquee
      if (this.drag && this.drag.mode === 'box') {
        const x0 = Math.min(this.drag.startWX, this.drag.curWX);
        const y0 = Math.min(this.drag.startWY, this.drag.curWY);
        const bw = Math.abs(this.drag.curWX - this.drag.startWX);
        const bh = Math.abs(this.drag.curWY - this.drag.startWY);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(x0, y0, bw, bh);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2 / this.zoom;
        ctx.strokeRect(x0, y0, bw, bh);
      }

      ctx.restore();

      // Screen-space inline tooltips (wire hover / invalid connection reason / edge conversion)
      let tipText = null;
      let tipKind = 'info';
      let tipX = this.pointerScreen.x;
      let tipY = this.pointerScreen.y - 22;

      if (this.drag && this.drag.mode === 'wire' && this.drag.hoverCheck) {
        const hc = this.drag.hoverCheck;
        if (!hc.ok) {
          tipText = '⚠ ' + hc.reason;
          tipKind = 'error';
        } else if (hc.kind !== 'exact') {
          tipText = '⇄ ' + hc.label;
          tipKind = hc.kind === 'narrow' ? 'warn' : 'ok';
        } else {
          tipText = '✓ 연결 가능 (' + hc.fromType + ')';
          tipKind = 'ok';
        }
      } else if (this.inlineTip && performance.now() < this.inlineTip.until) {
        tipText = this.inlineTip.text;
        tipKind = this.inlineTip.kind;
        tipX = this.inlineTip.x;
        tipY = this.inlineTip.y;
      } else if (this.hoverEdgeTip && this.hoverEdgeTip.kind !== 'exact') {
        tipText = '⇄ ' + this.hoverEdgeTip.label;
        tipKind = this.hoverEdgeTip.kind === 'narrow' ? 'warn' : 'info';
      }

      if (tipText) {
        ctx.save();
        ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
        const tw = ctx.measureText(tipText).width + 20;
        const bx = SGE.clamp(tipX - tw * 0.5, 8, cw - tw - 8);
        const by = SGE.clamp(tipY - 14, 8, ch - 34);
        roundRectPath(ctx, bx, by, tw, 26, 13);
        ctx.fillStyle = tipKind === 'error' ? '#7f1d1d' : tipKind === 'warn' ? '#78350f' : tipKind === 'ok' ? '#14532d' : '#1e293b';
        ctx.fill();
        ctx.strokeStyle = tipKind === 'error' ? '#f87171' : tipKind === 'warn' ? '#fbbf24' : tipKind === 'ok' ? '#4ade80' : '#64748b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tipText, bx + tw * 0.5, by + 13.5);
        ctx.restore();
      }

      // 4. Minimap
      this._renderMinimap(scope, viewL, viewT, viewR, viewB);
    }

    _renderMinimap(scope, viewL, viewT, viewR, viewB) {
      const m = this.minimapCanvas;
      const mctx = this.mctx;
      if (!m || !mctx) return;
      const w = m.width;
      const h = m.height;
      mctx.clearRect(0, 0, w, h);
      mctx.fillStyle = 'rgba(13, 16, 23, 0.92)';
      mctx.fillRect(0, 0, w, h);

      let minX = viewL, minY = viewT, maxX = viewR, maxY = viewB;
      for (const n of scope.nodes) {
        if (n.x < minX) minX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.x + NODE_W > maxX) maxX = n.x + NODE_W;
        if (n.y + 120 > maxY) maxY = n.y + 120;
      }
      const pad = 120;
      minX -= pad; minY -= pad; maxX += pad; maxY += pad;
      const bw = Math.max(1, maxX - minX);
      const bh = Math.max(1, maxY - minY);
      const scale = Math.min(w / bw, h / bh);
      const ox = (w - bw * scale) * 0.5;
      const oy = (h - bh * scale) * 0.5;
      this._mmBounds = { minX, minY, scale, ox, oy };

      // Comments
      for (const c of scope.comments || []) {
        mctx.fillStyle = (c.color || '#3b82f6') + '22';
        mctx.fillRect(ox + (c.x - minX) * scale, oy + (c.y - minY) * scale, Math.max(2, c.w * scale), Math.max(2, c.h * scale));
      }

      // Edges
      const nMap = new Map(scope.nodes.map((n) => [n.id, n]));
      mctx.strokeStyle = 'rgba(148,163,184,0.28)';
      mctx.lineWidth = 1;
      mctx.beginPath();
      for (const e of scope.edges) {
        const fn = nMap.get(e.fromNode);
        const tn = nMap.get(e.toNode);
        if (!fn || !tn) continue;
        mctx.moveTo(ox + (fn.x + NODE_W - minX) * scale, oy + (fn.y + 20 - minY) * scale);
        mctx.lineTo(ox + (tn.x - minX) * scale, oy + (tn.y + 20 - minY) * scale);
      }
      mctx.stroke();

      // Nodes
      for (const n of scope.nodes) {
        const def = SGE.getNodeDef(n.type);
        const col = (def && SGE.CATEGORY_META[def.category]?.color) || '#64748b';
        mctx.fillStyle = this.selectedNodes.has(n.id) ? '#ffffff' : col;
        const nx = ox + (n.x - minX) * scale;
        const ny = oy + (n.y - minY) * scale;
        mctx.fillRect(nx, ny, Math.max(2.5, NODE_W * scale), Math.max(2, 90 * scale));
      }

      // Viewport rect
      const vx = ox + (viewL - minX) * scale;
      const vy = oy + (viewT - minY) * scale;
      const vw = (viewR - viewL) * scale;
      const vh = (viewB - viewT) * scale;
      mctx.strokeStyle = '#38bdf8';
      mctx.lineWidth = 1.3;
      mctx.fillStyle = 'rgba(56,189,248,0.12)';
      mctx.fillRect(vx, vy, vw, vh);
      mctx.strokeRect(vx, vy, vw, vh);
    }
  }

  SGE.GraphCanvas = GraphCanvas;
})((window.SGE = window.SGE || {}));
