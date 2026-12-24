// High-performance Canvas2D Node Graph Editor
// Designed for rock-solid 60fps with 500+ nodes:
//  - Zero DOM elements per node
//  - Frustum culling + adaptive LOD
//  - Live WebGL2 per-node preview blitting from shared atlas
//  - Pan/zoom, marquee box select, comment boxes, minimap
//  - Wire-drop type-filtered search, node-on-wire splice insertion
//  - Inline connection rejection tooltips explaining why a connection failed
//  - Full keyboard-only node navigation & wiring workflow

import { CATEGORY_META, TYPE_COLORS } from '../core/types.js';
import { NODE_DEF_MAP, getNodePorts } from '../core/nodes.js';
import { validateConnection, findSplicePorts, findNode } from '../core/graph.js';

const NODE_W = 192;
const HEADER_H = 26;
const PORT_ROW_H = 21;
const PREVIEW_H = 68;
const PREVIEW_PAD = 8;
const PORT_R = 5.5;
const MINIMAP_W = 180;
const MINIMAP_H = 118;
const MINIMAP_PAD = 14;

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function distToCubicBezier(px, py, x0, y0, cx0, cy0, cx1, cy1, x1, y1) {
  let minD2 = Infinity;
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const bx = mt2 * mt * x0 + 3 * mt2 * t * cx0 + 3 * mt * t2 * cx1 + t2 * t * x1;
    const by = mt2 * mt * y0 + 3 * mt2 * t * cy0 + 3 * mt * t2 * cy1 + t2 * t * y1;
    const dx = px - bx;
    const dy = py - by;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

export class GraphCanvasView {
  constructor(canvas, store, thumbAtlas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.store = store;
    this.thumbAtlas = thumbAtlas;
    this.cb = callbacks;

    // Camera (world -> screen: sx = wx * zoom + panX)
    this.panX = 120;
    this.panY = 260;
    this.zoom = 0.88;
    this.showMinimap = true;
    this.showNodePreviews = true;

    // Highlight & error state
    this.codeHighlightNodeIds = new Set();
    this.codeHighlightPulse = 0;
    this.errorNodeIds = new Set();
    this.activeNodeIds = new Set(); // non-dead nodes from compiler

    // Interaction state
    this.spaceDown = false;
    this.pointerWorld = { x: 0, y: 0 };
    this.pointerScreen = { x: 0, y: 0 };
    this.hoverPort = null; // { nodeId, side, portId, x, y }
    this.hoverNodeId = null;
    this.hoverEdgeId = null;

    this.dragState = null; // 'pan' | 'nodes' | 'wire' | 'marquee' | 'commentMove' | 'commentResize' | 'minimap'
    this.wireDrag = null;  // { fromSide: 'out'|'in', nodeId, portId, portType, portDef, startX, startY, curX, curY, hoverCheck }
    this.spliceTargetEdgeId = null;
    this.marquee = null;

    // Inline floating rejection/hint tooltip rendered right at the port/cursor
    this.inlineToast = null; // { x, y, text, kind: 'error'|'info', until }

    // Keyboard connect mode
    this.kbConnect = null; // { source: { nodeId, side, portId, portType, portDef }, candidates: [...], idx: 0 }

    // Demo visual overlays
    this.demoOverlay = null; // { cursor: {x,y,label}, wire: {x0,y0,x1,y1,color} }

    // Per-frame layout cache (reused Map)
    this.layoutMap = new Map();
    this.visibleNodeIds = [];
    this._minimapBounds = null;
    this._animPan = null;

    this._bindEvents();
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.panX) / this.zoom,
      y: (sy - this.panY) / this.zoom,
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: wx * this.zoom + this.panX,
      y: wy * this.zoom + this.panY,
    };
  }

  showInlineToast(screenX, screenY, text, kind = 'error', durationMs = 2600) {
    this.inlineToast = {
      x: screenX,
      y: screenY,
      text,
      kind,
      until: performance.now() + durationMs,
    };
  }

  setCodeHighlights(nodeIds) {
    this.codeHighlightNodeIds = new Set(nodeIds || []);
    this.codeHighlightPulse = 1.0;
  }

  setErrorNodes(nodeIds) {
    this.errorNodeIds = new Set(nodeIds || []);
  }

  setActiveNodes(nodeIds) {
    this.activeNodeIds = new Set(nodeIds || []);
  }

  computeNodeRect(node) {
    const def = NODE_DEF_MAP[node.type];
    const ports = getNodePorts(node, this.store.doc);
    if (def?.compact) {
      return {
        x: node.x,
        y: node.y,
        w: 36,
        h: 36,
        compact: true,
        ports,
        inPositions: new Map([[ports.inputs[0]?.id, { x: node.x, y: node.y + 18, port: ports.inputs[0] }]]),
        outPositions: new Map([[ports.outputs[0]?.id, { x: node.x + 36, y: node.y + 18, port: ports.outputs[0] }]]),
      };
    }

    const rows = Math.max(ports.inputs.length, ports.outputs.length, 1);
    const hasPreview = this.showNodePreviews && !def?.noPreview && node.type !== 'SubgraphInput' && node.type !== 'SubgraphOutput';
    const w = node.type === 'Output' ? 204 : NODE_W;
    const h = HEADER_H + 8 + rows * PORT_ROW_H + (hasPreview ? PREVIEW_H + PREVIEW_PAD + 6 : 8);

    const inPositions = new Map();
    const outPositions = new Map();
    ports.inputs.forEach((p, i) => {
      inPositions.set(p.id, { x: node.x, y: node.y + HEADER_H + 14 + i * PORT_ROW_H, port: p });
    });
    ports.outputs.forEach((p, i) => {
      outPositions.set(p.id, { x: node.x + w, y: node.y + HEADER_H + 14 + i * PORT_ROW_H, port: p });
    });

    return {
      x: node.x,
      y: node.y,
      w,
      h,
      compact: false,
      hasPreview,
      previewRect: hasPreview ? { x: node.x + (w - PREVIEW_H) / 2, y: node.y + h - PREVIEW_H - PREVIEW_PAD, w: PREVIEW_H, h: PREVIEW_H } : null,
      ports,
      inPositions,
      outPositions,
    };
  }

  rebuildLayouts() {
    this.layoutMap.clear();
    for (const n of this.store.scope.nodes) {
      this.layoutMap.set(n.id, this.computeNodeRect(n));
    }
  }

  fitToView(padding = 72) {
    const scope = this.store.scope;
    const w = this.canvas.clientWidth || 800;
    const h = this.canvas.clientHeight || 600;
    if (!scope.nodes.length) {
      this.panX = w * 0.5;
      this.panY = h * 0.5;
      this.zoom = 0.9;
      return;
    }
    this.rebuildLayouts();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of scope.nodes) {
      const r = this.layoutMap.get(n.id);
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.w);
      maxY = Math.max(maxY, r.y + r.h);
    }
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(150, maxY - minY);
    const z = Math.min(1.05, Math.max(0.14, Math.min((w - padding * 2) / bw, (h - padding * 2) / bh)));
    this.zoom = z;
    this.panX = (w - bw * z) / 2 - minX * z;
    this.panY = (h - bh * z) / 2 - minY * z;
  }

  focusNode(nodeId) {
    const node = findNode(this.store.scope, nodeId);
    if (!node) return;
    const r = this.computeNodeRect(node);
    const w = this.canvas.clientWidth || 800;
    const h = this.canvas.clientHeight || 600;
    const targetZoom = Math.max(this.zoom, 0.72);
    const tx = w * 0.5 - (r.x + r.w * 0.5) * targetZoom;
    const ty = h * 0.5 - (r.y + r.h * 0.5) * targetZoom;
    this._animPan = { tx, ty, tz: targetZoom };
  }

  // --- Hit testing ---
  _hitPort(wx, wy, extraRadius = 11) {
    const rLimit = extraRadius / Math.max(this.zoom, 0.35);
    const r2 = rLimit * rLimit;
    const nodes = this.store.scope.nodes;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const rect = this.layoutMap.get(n.id);
      if (!rect) continue;
      if (wx < rect.x - rLimit - 6 || wx > rect.x + rect.w + rLimit + 6 || wy < rect.y - rLimit || wy > rect.y + rect.h + rLimit) continue;
      for (const [portId, p] of rect.outPositions.entries()) {
        const dx = wx - p.x, dy = wy - p.y;
        if (dx * dx + dy * dy <= r2) return { nodeId: n.id, side: 'out', portId, x: p.x, y: p.y, port: p.port };
      }
      for (const [portId, p] of rect.inPositions.entries()) {
        const dx = wx - p.x, dy = wy - p.y;
        if (dx * dx + dy * dy <= r2) return { nodeId: n.id, side: 'in', portId, x: p.x, y: p.y, port: p.port };
      }
    }
    return null;
  }

  _hitNode(wx, wy) {
    const nodes = this.store.scope.nodes;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const r = this.layoutMap.get(n.id);
      if (r && wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) {
        return n;
      }
    }
    return null;
  }

  _hitComment(wx, wy) {
    const comments = this.store.scope.comments;
    for (let i = comments.length - 1; i >= 0; i--) {
      const c = comments[i];
      // Resize handle bottom-right corner
      if (wx >= c.x + c.w - 18 && wx <= c.x + c.w + 6 && wy >= c.y + c.h - 18 && wy <= c.y + c.h + 6) {
        return { comment: c, part: 'resize' };
      }
      // Header drag area
      if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + 30) {
        return { comment: c, part: 'header' };
      }
    }
    return null;
  }

  _edgeControlPoints(edge) {
    const rA = this.layoutMap.get(edge.fromNode);
    const rB = this.layoutMap.get(edge.toNode);
    const pA = rA?.outPositions.get(edge.fromPort);
    const pB = rB?.inPositions.get(edge.toPort);
    if (!pA || !pB) return null;
    const dx = Math.max(44, Math.min(180, Math.abs(pB.x - pA.x) * 0.55));
    return [pA.x, pA.y, pA.x + dx, pA.y, pB.x - dx, pB.y, pB.x, pB.y];
  }

  _hitEdge(wx, wy, threshold = 10) {
    const lim = threshold / Math.max(this.zoom, 0.35);
    let best = null;
    let bestD = lim;
    for (const e of this.store.scope.edges) {
      const pts = this._edgeControlPoints(e);
      if (!pts) continue;
      const minX = Math.min(pts[0], pts[6]) - 60;
      const maxX = Math.max(pts[0], pts[6]) + 60;
      const minY = Math.min(pts[1], pts[7]) - 40;
      const maxY = Math.max(pts[1], pts[7]) + 40;
      if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;
      const d = distToCubicBezier(wx, wy, ...pts);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  _findSpliceEdgeForNode(nodeId) {
    const r = this.layoutMap.get(nodeId);
    if (!r) return null;
    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.5;
    let bestEdge = null;
    let bestDist = 42;
    for (const e of this.store.scope.edges) {
      if (e.fromNode === nodeId || e.toNode === nodeId) continue;
      const pts = this._edgeControlPoints(e);
      if (!pts) continue;
      const minX = Math.min(pts[0], pts[6]) - r.w;
      const maxX = Math.max(pts[0], pts[6]) + r.w;
      const minY = Math.min(pts[1], pts[7]) - r.h;
      const maxY = Math.max(pts[1], pts[7]) + r.h;
      if (cx < minX || cx > maxX || cy < minY || cy > maxY) continue;
      const d = distToCubicBezier(cx, cy, ...pts);
      if (d < bestDist && findSplicePorts(this.store.doc, this.store.scopeId, nodeId, e)) {
        bestDist = d;
        bestEdge = e;
      }
    }
    return bestEdge;
  }

  _hitMinimap(sx, sy) {
    if (!this.showMinimap) return false;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const mx = w - MINIMAP_W - MINIMAP_PAD;
    const my = h - MINIMAP_H - MINIMAP_PAD;
    return sx >= mx && sx <= mx + MINIMAP_W && sy >= my && sy <= my + MINIMAP_H;
  }

  _panFromMinimap(sx, sy) {
    if (!this._minimapBounds) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const mx = w - MINIMAP_W - MINIMAP_PAD;
    const my = h - MINIMAP_H - MINIMAP_PAD;
    const { minX, minY, scale, offX, offY } = this._minimapBounds;
    const wx = minX + (sx - mx - offX) / scale;
    const wy = minY + (sy - my - offY) / scale;
    this.panX = w * 0.5 - wx * this.zoom;
    this.panY = h * 0.5 - wy * this.zoom;
  }

  // --- Keyboard-only Navigation & Connection Workflow ---
  focusNextPort(side) {
    const scope = this.store.scope;
    let selId = [...this.store.selectedNodeIds][0];
    if (!selId && scope.nodes.length) {
      selId = scope.nodes[0].id;
      this.store.selectedNodeIds = new Set([selId]);
      this.cb.onSelectionChange?.();
    }
    const node = findNode(scope, selId);
    if (!node) return null;
    const ports = getNodePorts(node, this.store.doc);
    const list = side === 'in' ? ports.inputs : ports.outputs;
    if (!list.length) return null;

    let idx = 0;
    if (this.store.focusedPort && this.store.focusedPort.nodeId === selId && this.store.focusedPort.side === side) {
      const cur = list.findIndex(p => p.id === this.store.focusedPort.portId);
      idx = (cur + 1) % list.length;
    }
    this.store.focusedPort = { nodeId: selId, side, portId: list[idx].id };
    this.cb.onStatus?.(`포트 포커스: ${NODE_DEF_MAP[node.type]?.title || node.type}.${list[idx].name} (${side === 'out' ? '출력' : '입력'}) — [K] 또는 [Enter]로 키보드 연결`);
    return this.store.focusedPort;
  }

  navigateSpatial(dx, dy) {
    const scope = this.store.scope;
    if (!scope.nodes.length) return;
    const curId = [...this.store.selectedNodeIds][0];
    if (!curId) {
      this.store.selectedNodeIds = new Set([scope.nodes[0].id]);
      this.store.focusedPort = null;
      this.cb.onSelectionChange?.();
      this.focusNode(scope.nodes[0].id);
      return;
    }
    const cur = findNode(scope, curId);
    if (!cur) return;
    let best = null;
    let bestScore = Infinity;
    for (const n of scope.nodes) {
      if (n.id === cur.id) continue;
      const vx = n.x - cur.x;
      const vy = n.y - cur.y;
      const proj = vx * dx + vy * dy;
      if (proj <= 10) continue;
      const perp = Math.abs(vx * dy - vy * dx);
      const score = proj + perp * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = n;
      }
    }
    if (best) {
      this.store.selectedNodeIds = new Set([best.id]);
      this.store.focusedPort = null;
      this.cb.onSelectionChange?.();
      this.focusNode(best.id);
    }
  }

  cycleSelectedNode(dir = 1) {
    const nodes = this.store.scope.nodes;
    if (!nodes.length) return;
    const curId = [...this.store.selectedNodeIds][0];
    const idx = curId ? nodes.findIndex(n => n.id === curId) : -1;
    const next = nodes[(idx + dir + nodes.length) % nodes.length];
    this.store.selectedNodeIds = new Set([next.id]);
    this.store.focusedPort = null;
    this.cb.onSelectionChange?.();
    this.focusNode(next.id);
  }

  startKeyboardConnect() {
    const scope = this.store.scope;
    let fp = this.store.focusedPort;
    if (!fp) {
      const selId = [...this.store.selectedNodeIds][0] || scope.nodes[0]?.id;
      const node = findNode(scope, selId);
      if (!node) return false;
      const ports = getNodePorts(node, this.store.doc);
      if (ports.outputs.length) fp = { nodeId: node.id, side: 'out', portId: ports.outputs[0].id };
      else if (ports.inputs.length) fp = { nodeId: node.id, side: 'in', portId: ports.inputs[0].id };
      else return false;
      this.store.focusedPort = fp;
    }

    const srcNode = findNode(scope, fp.nodeId);
    if (!srcNode) return false;
    const srcPorts = getNodePorts(srcNode, this.store.doc);
    const portDef = (fp.side === 'out' ? srcPorts.outputs : srcPorts.inputs).find(p => p.id === fp.portId);
    if (!portDef) return false;
    const resolved = this.store.getResolvedTypes();
    const concreteType = fp.side === 'out'
      ? (resolved.get(srcNode.id)?.outputs?.[fp.portId] || portDef.type)
      : portDef.type;

    // Gather all compatible ports on other nodes sorted by proximity
    const candidates = [];
    for (const n of scope.nodes) {
      if (n.id === srcNode.id) continue;
      const p = getNodePorts(n, this.store.doc);
      const list = fp.side === 'out' ? p.inputs : p.outputs;
      for (const targetPort of list) {
        const chk = fp.side === 'out'
          ? validateConnection(this.store.doc, this.store.scopeId, srcNode.id, fp.portId, n.id, targetPort.id, { resolved })
          : validateConnection(this.store.doc, this.store.scopeId, n.id, targetPort.id, srcNode.id, fp.portId, { resolved });
        if (chk.ok) {
          const dist = Math.hypot(n.x - srcNode.x, n.y - srcNode.y);
          candidates.push({
            nodeId: n.id,
            side: fp.side === 'out' ? 'in' : 'out',
            portId: targetPort.id,
            portName: targetPort.name,
            nodeTitle: NODE_DEF_MAP[n.type]?.title || n.type,
            dist,
          });
        }
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);

    this.kbConnect = {
      source: { nodeId: srcNode.id, side: fp.side, portId: fp.portId, portType: concreteType, portDef },
      candidates,
      idx: 0,
    };
    this.cb.onKbConnectChange?.(this.kbConnect);
    return true;
  }

  stepKeyboardConnect(delta) {
    if (!this.kbConnect || !this.kbConnect.candidates.length) return;
    const len = this.kbConnect.candidates.length;
    this.kbConnect.idx = (this.kbConnect.idx + delta + len) % len;
    const cand = this.kbConnect.candidates[this.kbConnect.idx];
    this.focusNode(cand.nodeId);
    this.cb.onKbConnectChange?.(this.kbConnect);
  }

  commitKeyboardConnect() {
    if (!this.kbConnect) return false;
    const { source, candidates, idx } = this.kbConnect;
    const cand = candidates[idx];
    if (!cand) {
      this.cancelKeyboardConnect();
      return false;
    }
    const res = source.side === 'out'
      ? this.store.connect(source.nodeId, source.portId, cand.nodeId, cand.portId)
      : this.store.connect(cand.nodeId, cand.portId, source.nodeId, source.portId);
    this.kbConnect = null;
    this.cb.onKbConnectChange?.(null);
    if (res.ok) {
      this.store.selectedNodeIds = new Set([cand.nodeId]);
      this.store.focusedPort = null;
      this.cb.onSelectionChange?.();
      this.cb.onStatus?.(`키보드 연결 완료 → ${cand.nodeTitle}.${cand.portName}`);
      return true;
    }
    return false;
  }

  cancelKeyboardConnect() {
    if (!this.kbConnect) return;
    this.kbConnect = null;
    this.cb.onKbConnectChange?.(null);
  }

  // --- Pointer & Wheel Events ---
  _bindEvents() {
    const canvas = this.canvas;
    const getLocal = (e) => {
      const rect = canvas.getBoundingClientRect();
      return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
    };

    canvas.addEventListener('pointerdown', (e) => {
      const { sx, sy } = getLocal(e);
      const { x: wx, y: wy } = this.screenToWorld(sx, sy);
      this.pointerScreen = { x: sx, y: sy };
      this.pointerWorld = { x: wx, y: wy };
      this._animPan = null;
      this.rebuildLayouts();

      // Dismiss keyboard connect on click
      if (this.kbConnect) this.cancelKeyboardConnect();

      // Minimap pan
      if (e.button === 0 && this._hitMinimap(sx, sy)) {
        this.dragState = { type: 'minimap' };
        this._panFromMinimap(sx, sy);
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Panning: middle click, right click, or Space+left click
      if (e.button === 1 || e.button === 2 || (e.button === 0 && this.spaceDown)) {
        this.dragState = { type: 'pan', startSX: sx, startSY: sy, origPanX: this.panX, origPanY: this.panY };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      if (e.button !== 0) return;

      // 1) Port hit -> start wire drag (or Alt-click to disconnect!)
      const portHit = this._hitPort(wx, wy, 12);
      if (portHit) {
        if (e.altKey) {
          this.store.disconnectPort(portHit.nodeId, portHit.side, portHit.portId);
          return;
        }
        const resolved = this.store.getResolvedTypes();
        // If pulling from an already-connected input port, detach its wire and drag from its source output!
        if (portHit.side === 'in') {
          const existing = this.store.scope.edges.find(ed => ed.toNode === portHit.nodeId && ed.toPort === portHit.portId);
          if (existing) {
            const srcRect = this.layoutMap.get(existing.fromNode);
            const srcPos = srcRect?.outPositions.get(existing.fromPort);
            this.store.disconnectEdge(existing.id);
            const srcType = resolved.get(existing.fromNode)?.outputs?.[existing.fromPort] || srcPos?.port?.type || 'float';
            this.dragState = { type: 'wire' };
            this.wireDrag = {
              fromSide: 'out',
              nodeId: existing.fromNode,
              portId: existing.fromPort,
              portType: srcType,
              portDef: srcPos?.port,
              startX: srcPos?.x ?? portHit.x,
              startY: srcPos?.y ?? portHit.y,
              curX: wx,
              curY: wy,
              hoverCheck: null,
            };
            canvas.setPointerCapture(e.pointerId);
            return;
          }
        }
        const pType = portHit.side === 'out'
          ? (resolved.get(portHit.nodeId)?.outputs?.[portHit.portId] || portHit.port.type)
          : portHit.port.type;
        this.dragState = { type: 'wire' };
        this.wireDrag = {
          fromSide: portHit.side,
          nodeId: portHit.nodeId,
          portId: portHit.portId,
          portType: pType,
          portDef: portHit.port,
          startX: portHit.x,
          startY: portHit.y,
          curX: wx,
          curY: wy,
          hoverCheck: null,
        };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // 2) Node hit -> select & drag node(s)
      const hitNode = this._hitNode(wx, wy);
      if (hitNode) {
        this.store.selectedCommentId = null;
        this.store.selectedEdgeId = null;
        this.store.focusedPort = null;
        if (e.shiftKey) {
          if (this.store.selectedNodeIds.has(hitNode.id)) this.store.selectedNodeIds.delete(hitNode.id);
          else this.store.selectedNodeIds.add(hitNode.id);
        } else if (!this.store.selectedNodeIds.has(hitNode.id)) {
          this.store.selectedNodeIds = new Set([hitNode.id]);
        }
        this.cb.onSelectionChange?.();

        const snapshot = this.store.snapshot();
        const origPos = new Map();
        for (const id of this.store.selectedNodeIds) {
          const n = findNode(this.store.scope, id);
          if (n) origPos.set(id, { x: n.x, y: n.y });
        }
        this.dragState = {
          type: 'nodes',
          startWX: wx,
          startWY: wy,
          origPos,
          snapshot,
          moved: false,
          singleId: this.store.selectedNodeIds.size === 1 ? hitNode.id : null,
        };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // 3) Comment box hit (header drag moves box + child nodes; corner resizes)
      const hitCom = this._hitComment(wx, wy);
      if (hitCom) {
        this.store.selectedNodeIds.clear();
        this.store.selectedEdgeId = null;
        this.store.selectedCommentId = hitCom.comment.id;
        this.cb.onSelectionChange?.();
        const c = hitCom.comment;
        const snapshot = this.store.snapshot();
        if (hitCom.part === 'resize') {
          this.dragState = { type: 'commentResize', id: c.id, startWX: wx, startWY: wy, origW: c.w, origH: c.h, snapshot, moved: false };
        } else {
          // Capture child nodes inside comment box unless Alt is held
          const childOrig = new Map();
          if (!e.altKey) {
            for (const n of this.store.scope.nodes) {
              const r = this.layoutMap.get(n.id);
              const cx = r.x + r.w * 0.5;
              const cy = r.y + r.h * 0.5;
              if (cx >= c.x && cx <= c.x + c.w && cy >= c.y && cy <= c.y + c.h) {
                childOrig.set(n.id, { x: n.x, y: n.y });
              }
            }
          }
          this.dragState = { type: 'commentMove', id: c.id, startWX: wx, startWY: wy, origX: c.x, origY: c.y, childOrig, snapshot, moved: false };
        }
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // 4) Edge hit -> select edge
      const hitEdge = this._hitEdge(wx, wy, 10);
      if (hitEdge) {
        this.store.selectedNodeIds.clear();
        this.store.selectedCommentId = null;
        this.store.selectedEdgeId = hitEdge.id;
        this.cb.onSelectionChange?.();
        return;
      }

      // 5) Empty canvas -> start marquee selection box
      if (!e.shiftKey) {
        this.store.selectedNodeIds.clear();
        this.store.selectedCommentId = null;
        this.store.selectedEdgeId = null;
        this.store.focusedPort = null;
        this.cb.onSelectionChange?.();
      }
      this.dragState = {
        type: 'marquee',
        startWX: wx,
        startWY: wy,
        additive: e.shiftKey,
        baseSel: new Set(this.store.selectedNodeIds),
      };
      this.marquee = { x0: wx, y0: wy, x1: wx, y1: wy };
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      const { sx, sy } = getLocal(e);
      const { x: wx, y: wy } = this.screenToWorld(sx, sy);
      this.pointerScreen = { x: sx, y: sy };
      this.pointerWorld = { x: wx, y: wy };

      if (!this.dragState) {
        this.hoverPort = this._hitPort(wx, wy, 11);
        this.hoverNodeId = this.hoverPort ? null : this._hitNode(wx, wy)?.id || null;
        this.hoverEdgeId = (!this.hoverPort && !this.hoverNodeId) ? this._hitEdge(wx, wy, 9)?.id || null : null;
        canvas.style.cursor = this.spaceDown
          ? 'grab'
          : this.hoverPort ? 'crosshair' : this.hoverNodeId ? 'move' : 'default';
        return;
      }

      const d = this.dragState;
      if (d.type === 'minimap') {
        this._panFromMinimap(sx, sy);
      } else if (d.type === 'pan') {
        this.panX = d.origPanX + (sx - d.startSX);
        this.panY = d.origPanY + (sy - d.startSY);
      } else if (d.type === 'nodes') {
        const dx = wx - d.startWX;
        const dy = wy - d.startWY;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
        for (const [id, orig] of d.origPos.entries()) {
          const n = findNode(this.store.scope, id);
          if (n) {
            n.x = Math.round(orig.x + dx);
            n.y = Math.round(orig.y + dy);
          }
        }
        // Check splice target wire if dragging a single node
        if (d.singleId && d.moved) {
          this.rebuildLayouts();
          const edge = this._findSpliceEdgeForNode(d.singleId);
          this.spliceTargetEdgeId = edge ? edge.id : null;
        } else {
          this.spliceTargetEdgeId = null;
        }
      } else if (d.type === 'commentMove') {
        const dx = wx - d.startWX;
        const dy = wy - d.startWY;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
        const c = this.store.scope.comments.find(x => x.id === d.id);
        if (c) {
          c.x = Math.round(d.origX + dx);
          c.y = Math.round(d.origY + dy);
        }
        for (const [nid, orig] of d.childOrig.entries()) {
          const n = findNode(this.store.scope, nid);
          if (n) {
            n.x = Math.round(orig.x + dx);
            n.y = Math.round(orig.y + dy);
          }
        }
      } else if (d.type === 'commentResize') {
        const dx = wx - d.startWX;
        const dy = wy - d.startWY;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
        const c = this.store.scope.comments.find(x => x.id === d.id);
        if (c) {
          c.w = Math.max(160, Math.round(d.origW + dx));
          c.h = Math.max(100, Math.round(d.origH + dy));
        }
      } else if (d.type === 'marquee') {
        this.marquee.x1 = wx;
        this.marquee.y1 = wy;
        const minX = Math.min(this.marquee.x0, wx);
        const maxX = Math.max(this.marquee.x0, wx);
        const minY = Math.min(this.marquee.y0, wy);
        const maxY = Math.max(this.marquee.y0, wy);
        const sel = d.additive ? new Set(d.baseSel) : new Set();
        for (const n of this.store.scope.nodes) {
          const r = this.layoutMap.get(n.id);
          if (r && r.x + r.w >= minX && r.x <= maxX && r.y + r.h >= minY && r.y <= maxY) {
            sel.add(n.id);
          }
        }
        this.store.selectedNodeIds = sel;
      } else if (d.type === 'wire' && this.wireDrag) {
        this.wireDrag.curX = wx;
        this.wireDrag.curY = wy;
        const target = this._hitPort(wx, wy, 14);
        this.hoverPort = target;
        if (target) {
          if (target.side === this.wireDrag.fromSide) {
            this.wireDrag.hoverCheck = {
              ok: false,
              reason: target.side === 'out' ? '출력 포트끼리는 연결할 수 없어요.' : '입력 포트끼리는 연결할 수 없어요.',
            };
          } else {
            this.wireDrag.hoverCheck = this.wireDrag.fromSide === 'out'
              ? validateConnection(this.store.doc, this.store.scopeId, this.wireDrag.nodeId, this.wireDrag.portId, target.nodeId, target.portId)
              : validateConnection(this.store.doc, this.store.scopeId, target.nodeId, target.portId, this.wireDrag.nodeId, this.wireDrag.portId);
          }
        } else {
          this.wireDrag.hoverCheck = null;
        }
      }
    });

    const finishDrag = (e) => {
      if (!this.dragState) return;
      const d = this.dragState;
      const { sx, sy } = getLocal(e);
      const { x: wx, y: wy } = this.screenToWorld(sx, sy);

      if (d.type === 'nodes') {
        if (d.moved) {
          this.store.pushHistory(d.snapshot);
          if (this.spliceTargetEdgeId && d.singleId) {
            this.store.insertNodeOnEdge(d.singleId, this.spliceTargetEdgeId, false);
            this.cb.onStatus?.('노드를 연결선 사이에 끼워 넣었어요.');
          } else {
            this.store.emit({ structural: false, reason: 'moveNodes' });
          }
        }
        this.spliceTargetEdgeId = null;
      } else if (d.type === 'commentMove' || d.type === 'commentResize') {
        if (d.moved) {
          this.store.pushHistory(d.snapshot);
          this.store.emit({ structural: false, reason: d.type });
        }
      } else if (d.type === 'marquee') {
        this.marquee = null;
        this.cb.onSelectionChange?.();
      } else if (d.type === 'wire' && this.wireDrag) {
        const wd = this.wireDrag;
        const target = this._hitPort(wx, wy, 15);
        if (target) {
          if (target.side === wd.fromSide) {
            const msg = target.side === 'out' ? '출력 포트끼리는 연결할 수 없어요.' : '입력 포트끼리는 연결할 수 없어요.';
            this.showInlineToast(sx, sy, msg, 'error');
          } else {
            const res = wd.fromSide === 'out'
              ? this.store.connect(wd.nodeId, wd.portId, target.nodeId, target.portId)
              : this.store.connect(target.nodeId, target.portId, wd.nodeId, wd.portId);
            if (!res.ok) {
              this.showInlineToast(sx, sy, res.reason, 'error', 3200);
            } else if (res.cast && res.cast !== 'exact' && res.cast !== 'dynamic') {
              this.showInlineToast(sx, sy, `자동 변환 적용 (${wd.portType} → ${target.port.type})`, 'info', 1400);
            }
          }
        } else {
          // Dropped wire on empty space -> open type-filtered node search!
          const dist = Math.hypot(wx - wd.startX, wy - wd.startY);
          if (dist > 14) {
            this.cb.onWireDropEmpty?.({
              worldX: wx,
              worldY: wy,
              clientX: e.clientX,
              clientY: e.clientY,
              dragKind: wd.fromSide === 'out' ? 'output' : 'input',
              nodeId: wd.nodeId,
              portId: wd.portId,
              portType: wd.portType,
              portDef: wd.portDef,
            });
          }
        }
        this.wireDrag = null;
      }

      this.dragState = null;
    };

    canvas.addEventListener('pointerup', finishDrag);
    canvas.addEventListener('pointercancel', finishDrag);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('dblclick', (e) => {
      const { sx, sy } = getLocal(e);
      const { x: wx, y: wy } = this.screenToWorld(sx, sy);
      this.rebuildLayouts();
      const node = this._hitNode(wx, wy);
      if (node && node.type === 'Subgraph') {
        this.store.enterSubgraph(node.params?.subgraphId);
        this.fitToView();
        return;
      }
      if (!node && !this._hitComment(wx, wy)) {
        this.cb.onOpenSearch?.({ worldX: wx, worldY: wy, clientX: e.clientX, clientY: e.clientY });
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this._animPan = null;
      const { sx, sy } = getLocal(e);
      if (e.shiftKey) {
        this.panX -= e.deltaY;
        this.panY -= e.deltaX;
        return;
      }
      const factor = Math.exp(-e.deltaY * 0.0014);
      const nextZoom = Math.max(0.12, Math.min(2.4, this.zoom * factor));
      const wx = (sx - this.panX) / this.zoom;
      const wy = (sy - this.panY) / this.zoom;
      this.zoom = nextZoom;
      this.panX = sx - wx * nextZoom;
      this.panY = sy - wy * nextZoom;
    }, { passive: false });
  }

  // --- Main Render Loop (fast < 2ms even with 500 nodes) ---
  render(time, dt) {
    const canvas = this.canvas;
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(10, canvas.clientWidth);
    const cssH = Math.max(10, canvas.clientHeight);
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    // Smooth animated focus pan
    if (this._animPan) {
      const k = Math.min(1, dt * 11);
      this.panX += (this._animPan.tx - this.panX) * k;
      this.panY += (this._animPan.ty - this.panY) * k;
      this.zoom += (this._animPan.tz - this.zoom) * k;
      if (Math.abs(this._animPan.tx - this.panX) < 0.8 && Math.abs(this._animPan.ty - this.panY) < 0.8) {
        this.panX = this._animPan.tx;
        this.panY = this._animPan.ty;
        this.zoom = this._animPan.tz;
        this._animPan = null;
      }
    }
    if (this.codeHighlightPulse > 0) {
      this.codeHighlightPulse = Math.max(0, this.codeHighlightPulse - dt * 0.7);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1) Background & adaptive dual-scale studio dot/grid
    ctx.fillStyle = '#0d1017';
    ctx.fillRect(0, 0, cssW, cssH);
    this._drawGrid(ctx, cssW, cssH);

    // 2) Compute visible viewport in world space (frustum culling)
    const viewMinX = -this.panX / this.zoom - 60;
    const viewMinY = -this.panY / this.zoom - 60;
    const viewMaxX = (cssW - this.panX) / this.zoom + 60;
    const viewMaxY = (cssH - this.panY) / this.zoom + 60;

    this.rebuildLayouts();
    const scope = this.store.scope;
    const resolved = this.store.getResolvedTypes();
    const isLowLOD = this.zoom < 0.20;

    // Collect visible nodes for thumbnail updates & rendering
    this.visibleNodeIds.length = 0;
    const visibleNodes = [];
    for (let i = 0; i < scope.nodes.length; i++) {
      const n = scope.nodes[i];
      const r = this.layoutMap.get(n.id);
      if (r.x + r.w < viewMinX || r.x > viewMaxX || r.y + r.h < viewMinY || r.y > viewMaxY) continue;
      visibleNodes.push(n);
      if (!isLowLOD && r.hasPreview) this.visibleNodeIds.push(n.id);
    }

    // Update live WebGL2 node thumbnails within strict 2ms/frame budget
    if (this.thumbAtlas && this.visibleNodeIds.length && this.showNodePreviews && !isLowLOD) {
      this.thumbAtlas.updateVisible(this.store.doc, this.store.scopeId, this.visibleNodeIds, time, 1.8);
    }

    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoom, this.zoom);

    // 3) Comment Boxes (frustum culled)
    for (const c of scope.comments) {
      if (c.x + c.w < viewMinX || c.x > viewMaxX || c.y + c.h < viewMinY || c.y > viewMaxY) continue;
      this._drawComment(ctx, c, isLowLOD);
    }

    // 4) Wires (frustum culled)
    for (const e of scope.edges) {
      const pts = this._edgeControlPoints(e);
      if (!pts) continue;
      const minX = Math.min(pts[0], pts[6]) - 120;
      const maxX = Math.max(pts[0], pts[6]) + 120;
      const minY = Math.min(pts[1], pts[7]) - 50;
      const maxY = Math.max(pts[1], pts[7]) + 50;
      if (maxX < viewMinX || minX > viewMaxX || maxY < viewMinY || minY > viewMaxY) continue;

      const srcT = resolved.get(e.fromNode)?.outputs?.[e.fromPort] || 'float';
      const dstT = resolved.get(e.toNode)?.inputs?.[e.toPort] || srcT;
      const isSelected = this.store.selectedEdgeId === e.id;
      const isSplice = this.spliceTargetEdgeId === e.id;
      const isHovered = this.hoverEdgeId === e.id;
      this._drawWire(ctx, pts, TYPE_COLORS[srcT] || '#38bdf8', TYPE_COLORS[dstT] || '#38bdf8', isSelected, isSplice, isHovered, isLowLOD);
    }

    // 5) Nodes (visible only)
    for (let i = 0; i < visibleNodes.length; i++) {
      const n = visibleNodes[i];
      const r = this.layoutMap.get(n.id);
      this._drawNode(ctx, n, r, resolved.get(n.id), isLowLOD, time);
    }

    // 6) Active Dragged Wire Preview
    if (this.wireDrag) {
      const wd = this.wireDrag;
      const x0 = wd.fromSide === 'out' ? wd.startX : wd.curX;
      const y0 = wd.fromSide === 'out' ? wd.startY : wd.curY;
      const x1 = wd.fromSide === 'out' ? wd.curX : wd.startX;
      const y1 = wd.fromSide === 'out' ? wd.curY : wd.startY;
      const dx = Math.max(50, Math.min(180, Math.abs(x1 - x0) * 0.55));
      const col = wd.hoverCheck
        ? (wd.hoverCheck.ok ? '#34d399' : '#ef4444')
        : (TYPE_COLORS[wd.portType] || '#38bdf8');
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = col;
      ctx.setLineDash(wd.hoverCheck?.ok === false ? [6, 5] : []);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + dx, y0, x1 - dx, y1, x1, y1);
      ctx.stroke();
      ctx.restore();
    }

    // 7) Keyboard Connect Beam
    if (this.kbConnect) {
      this._drawKeyboardConnectBeam(ctx, time);
    }

    // 8) Marquee Selection Box
    if (this.marquee) {
      const mx = Math.min(this.marquee.x0, this.marquee.x1);
      const my = Math.min(this.marquee.y0, this.marquee.y1);
      const mw = Math.abs(this.marquee.x1 - this.marquee.x0);
      const mh = Math.abs(this.marquee.y1 - this.marquee.y0);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.2 / this.zoom;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
    }

    // 9) Demo Mode Animated Cursor / Wire Overlay
    if (this.demoOverlay) {
      this._drawDemoOverlay(ctx, this.demoOverlay, time);
    }

    ctx.restore();

    // 10) Minimap (screen space)
    if (this.showMinimap) {
      this._drawMinimap(ctx, cssW, cssH);
    }

    // 11) Live Wire Rejection / Cast Tooltip (screen space)
    if (this.wireDrag?.hoverCheck && !this.wireDrag.hoverCheck.ok) {
      this._drawTooltip(ctx, this.pointerScreen.x + 14, this.pointerScreen.y - 12, this.wireDrag.hoverCheck.reason, 'error', cssW);
    } else if (this.wireDrag?.hoverCheck?.ok && this.wireDrag.hoverCheck.cast && this.wireDrag.hoverCheck.cast !== 'exact' && this.wireDrag.hoverCheck.cast !== 'dynamic') {
      this._drawTooltip(ctx, this.pointerScreen.x + 14, this.pointerScreen.y - 12, `자연스러운 자동 변환: ${this.wireDrag.hoverCheck.fromType} → ${this.wireDrag.hoverCheck.toType}`, 'info', cssW);
    } else if (this.inlineToast && performance.now() < this.inlineToast.until) {
      this._drawTooltip(ctx, this.inlineToast.x + 14, this.inlineToast.y - 14, this.inlineToast.text, this.inlineToast.kind, cssW);
    }
  }

  _drawGrid(ctx, w, h) {
    let step = 28 * this.zoom;
    while (step < 18) step *= 4;
    while (step > 96) step /= 2;
    const major = step * 4;
    const ox = ((this.panX % step) + step) % step;
    const oy = ((this.panY % step) + step) % step;
    const mox = ((this.panX % major) + major) % major;
    const moy = ((this.panY % major) + major) % major;

    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    for (let x = ox; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = oy; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    for (let x = mox; x < w; x += major) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = moy; y < h; y += major) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  _drawComment(ctx, c, isLowLOD) {
    const selected = this.store.selectedCommentId === c.id;
    const col = c.color || '#3b82f6';
    roundRectPath(ctx, c.x, c.y, c.w, c.h, 10);
    ctx.fillStyle = `${col}14`;
    ctx.fill();
    ctx.lineWidth = selected ? 2 : 1.2;
    ctx.strokeStyle = selected ? col : `${col}66`;
    ctx.stroke();

    // Header band
    ctx.save();
    roundRectPath(ctx, c.x, c.y, c.w, 28, 10);
    ctx.fillStyle = `${col}2e`;
    ctx.fill();
    ctx.restore();

    if (!isLowLOD) {
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(c.title || '코멘트', c.x + 12, c.y + 14, c.w - 24);

      // Resize corner handle
      ctx.strokeStyle = `${col}aa`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(c.x + c.w - 11, c.y + c.h - 4);
      ctx.lineTo(c.x + c.w - 4, c.y + c.h - 11);
      ctx.moveTo(c.x + c.w - 6, c.y + c.h - 4);
      ctx.lineTo(c.x + c.w - 4, c.y + c.h - 6);
      ctx.stroke();
    }
  }

  _drawWire(ctx, pts, colA, colB, isSelected, isSplice, isHovered, isLowLOD) {
    const [x0, y0, cx0, cy0, cx1, cy1, x1, y1] = pts;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(cx0, cy0, cx1, cy1, x1, y1);

    if (isSplice) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Splice insertion badge at curve midpoint
      const mx = 0.125 * x0 + 0.375 * cx0 + 0.375 * cx1 + 0.125 * x1;
      const my = 0.125 * y0 + 0.375 * cy0 + 0.375 * cy1 + 0.125 * y1;
      roundRectPath(ctx, mx - 46, my - 12, 92, 24, 12);
      ctx.fillStyle = '#065f46';
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.font = '600 10.5px -apple-system, sans-serif';
      ctx.fillStyle = '#ecfdf5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('여기에 끼워넣기', mx, my);
      return;
    }

    if (isLowLOD) {
      ctx.strokeStyle = isSelected ? '#ffffff' : colA;
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.stroke();
      return;
    }

    // Dark casing for crisp overlap readability
    ctx.strokeStyle = 'rgba(7, 10, 16, 0.72)';
    ctx.lineWidth = isSelected || isHovered ? 6 : 4.4;
    ctx.stroke();

    if (colA === colB) {
      ctx.strokeStyle = isSelected ? '#ffffff' : colA;
    } else {
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, colA);
      grad.addColorStop(1, colB);
      ctx.strokeStyle = grad;
    }
    ctx.lineWidth = isSelected ? 3.4 : isHovered ? 2.9 : 2.2;
    ctx.stroke();
  }

  _drawNode(ctx, node, rect, resTypes, isLowLOD, time) {
    const def = NODE_DEF_MAP[node.type];
    const cat = CATEGORY_META[def?.category] || CATEGORY_META.special;
    const selected = this.store.selectedNodeIds.has(node.id);
    const isCodeHi = this.codeHighlightNodeIds.has(node.id);
    const isErr = this.errorNodeIds.has(node.id);
    const isUnused = !this.store.scopeId && this.activeNodeIds.size > 0 && !this.activeNodeIds.has(node.id);

    // Compact Reroute dot node
    if (rect.compact) {
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const t = resTypes?.outputs?.out || 'gen';
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#1a202d';
      ctx.fill();
      ctx.lineWidth = selected ? 2.8 : 2;
      ctx.strokeStyle = selected ? '#38bdf8' : (TYPE_COLORS[t] || '#a78bfa');
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = TYPE_COLORS[t] || '#a78bfa';
      ctx.fill();
      return;
    }

    // Low-LOD super-fast block mode for 500-node overview at 60fps
    if (isLowLOD) {
      ctx.fillStyle = isUnused ? '#141923' : '#1b2230';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = isErr ? '#ef4444' : cat.color;
      ctx.fillRect(rect.x, rect.y, rect.w, HEADER_H);
      if (selected || isCodeHi || isErr) {
        ctx.strokeStyle = isErr ? '#ef4444' : isCodeHi ? '#fbbf24' : '#38bdf8';
        ctx.lineWidth = 4;
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      }
      return;
    }

    // Full quality node card
    ctx.save();
    if (isUnused && !selected) ctx.globalAlpha = 0.72;

    // Glow rings for Error / Code Highlight / Selection
    if (isErr || isCodeHi || selected) {
      roundRectPath(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 11);
      if (isErr) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
      } else if (isCodeHi) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 7);
        ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
        ctx.lineWidth = 3.2;
      } else {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
      }
      ctx.stroke();
    }

    // Card body
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fillStyle = node.type === 'Output' ? '#1e202c' : '#171c27';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = node.type === 'Subgraph' ? '#8b5cf6' : 'rgba(255,255,255,0.10)';
    ctx.stroke();

    // Header bar
    ctx.save();
    roundRectPath(ctx, rect.x, rect.y, rect.w, HEADER_H, 8);
    ctx.clip();
    ctx.fillStyle = isErr ? '#991b1b' : node.type === 'Subgraph' ? '#5b21b6' : `${cat.color}36`;
    ctx.fillRect(rect.x, rect.y, rect.w, HEADER_H);
    ctx.fillStyle = isErr ? '#ef4444' : node.type === 'Subgraph' ? '#a855f7' : cat.color;
    ctx.fillRect(rect.x, rect.y, 4, HEADER_H);
    ctx.restore();

    // Title
    ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const titleText = node.label || (node.type === 'Subgraph' ? (node.params?.name || 'Subgraph') : (def?.title || node.type));
    ctx.fillText(titleText, rect.x + 11, rect.y + HEADER_H / 2 + 0.5, rect.w - 36);

    // Header right badge (Error !, Subgraph icon, or Unused dot)
    if (isErr) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(rect.x + rect.w - 13, rect.y + HEADER_H / 2, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', rect.x + rect.w - 13, rect.y + HEADER_H / 2 + 0.5);
    } else if (node.type === 'Subgraph') {
      ctx.fillStyle = '#ddd6fe';
      ctx.font = '600 9.5px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('SUB ↗', rect.x + rect.w - 8, rect.y + HEADER_H / 2 + 0.5);
    } else if (isUnused) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.font = '500 9px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('미사용', rect.x + rect.w - 8, rect.y + HEADER_H / 2 + 0.5);
    }

    // Ports
    const connInSet = new Set();
    const connOutSet = new Set();
    for (const e of this.store.scope.edges) {
      if (e.toNode === node.id) connInSet.add(e.toPort);
      if (e.fromNode === node.id) connOutSet.add(e.fromPort);
    }

    ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    for (const [portId, p] of rect.inPositions.entries()) {
      const t = resTypes?.inputs?.[portId] || p.port.type;
      const col = TYPE_COLORS[t] || '#a78bfa';
      const isHover = this.hoverPort?.nodeId === node.id && this.hoverPort?.side === 'in' && this.hoverPort?.portId === portId;
      const isKbFocus = this.store.focusedPort?.nodeId === node.id && this.store.focusedPort?.side === 'in' && this.store.focusedPort?.portId === portId;
      this._drawPortDot(ctx, p.x, p.y, col, connInSet.has(portId), isHover, isKbFocus);
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'left';
      ctx.fillText(p.port.name, rect.x + 11, p.y + 0.5, rect.w * 0.52);
    }

    for (const [portId, p] of rect.outPositions.entries()) {
      const t = resTypes?.outputs?.[portId] || p.port.type;
      const col = TYPE_COLORS[t] || '#a78bfa';
      const isHover = this.hoverPort?.nodeId === node.id && this.hoverPort?.side === 'out' && this.hoverPort?.portId === portId;
      const isKbFocus = this.store.focusedPort?.nodeId === node.id && this.store.focusedPort?.side === 'out' && this.store.focusedPort?.portId === portId;
      this._drawPortDot(ctx, p.x, p.y, col, connOutSet.has(portId), isHover, isKbFocus);
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'right';
      ctx.fillText(p.port.name, rect.x + rect.w - 11, p.y + 0.5, rect.w * 0.52);
    }

    // Live per-node WebGL2 preview thumbnail
    if (rect.previewRect) {
      const pr = rect.previewRect;
      const tile = this.thumbAtlas?.getTileRect(this.store.scopeId, node.id);
      ctx.fillStyle = '#0a0d13';
      ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      if (tile && !tile.error && this.thumbAtlas?.canvas) {
        ctx.drawImage(this.thumbAtlas.canvas, tile.sx, tile.sy, tile.sw, tile.sh, pr.x, pr.y, pr.w, pr.h);
      } else if (tile?.error || isErr) {
        ctx.fillStyle = '#450a0a';
        ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
        ctx.fillStyle = '#fca5a5';
        ctx.font = '700 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ERR', pr.x + pr.w / 2, pr.y + pr.h / 2);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
    }

    ctx.restore();
  }

  _drawPortDot(ctx, x, y, color, connected, hovered, kbFocused) {
    if (kbFocused) {
      ctx.beginPath();
      ctx.arc(x, y, PORT_R + 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const r = hovered ? PORT_R + 2 : PORT_R;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = connected ? color : '#0f131c';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  _drawKeyboardConnectBeam(ctx, time) {
    const { source, candidates, idx } = this.kbConnect;
    const srcRect = this.layoutMap.get(source.nodeId);
    const srcPos = source.side === 'out' ? srcRect?.outPositions.get(source.portId) : srcRect?.inPositions.get(source.portId);
    if (!srcPos) return;
    const cand = candidates[idx];
    if (!cand) return;
    const dstRect = this.layoutMap.get(cand.nodeId);
    const dstPos = cand.side === 'in' ? dstRect?.inPositions.get(cand.portId) : dstRect?.outPositions.get(cand.portId);
    if (!dstPos) return;

    const x0 = source.side === 'out' ? srcPos.x : dstPos.x;
    const y0 = source.side === 'out' ? srcPos.y : dstPos.y;
    const x1 = source.side === 'out' ? dstPos.x : srcPos.x;
    const y1 = source.side === 'out' ? dstPos.y : srcPos.y;
    const dx = Math.max(50, Math.min(180, Math.abs(x1 - x0) * 0.55));

    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 36;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + dx, y0, x1 - dx, y1, x1, y1);
    ctx.stroke();

    // Target beacon ring
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(dstPos.x, dstPos.y, 11 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  _drawDemoOverlay(ctx, demo, time) {
    if (demo.wire) {
      const { x0, y0, x1, y1, color } = demo.wire;
      const dx = Math.max(40, Math.abs(x1 - x0) * 0.5);
      ctx.save();
      ctx.strokeStyle = color || '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 40;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + dx, y0, x1 - dx, y1, x1, y1);
      ctx.stroke();
      ctx.restore();
    }
    if (demo.cursor) {
      const { x, y, label } = demo.cursor;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 12 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (label) {
        ctx.font = '600 12px -apple-system, sans-serif';
        const tw = ctx.measureText(label).width + 18;
        roundRectPath(ctx, x + 16, y - 14, tw, 26, 6);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 25, y - 1);
      }
      ctx.restore();
    }
  }

  _drawMinimap(ctx, cssW, cssH) {
    const scope = this.store.scope;
    const mx = cssW - MINIMAP_W - MINIMAP_PAD;
    const my = cssH - MINIMAP_H - MINIMAP_PAD;

    ctx.save();
    roundRectPath(ctx, mx, my, MINIMAP_W, MINIMAP_H, 8);
    ctx.fillStyle = 'rgba(13, 17, 25, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();

    if (scope.nodes.length) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of scope.nodes) {
        const r = this.layoutMap.get(n.id);
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.w);
        maxY = Math.max(maxY, r.y + r.h);
      }
      const pad = 120;
      minX -= pad; minY -= pad; maxX += pad; maxY += pad;
      const bw = Math.max(400, maxX - minX);
      const bh = Math.max(300, maxY - minY);
      const scale = Math.min((MINIMAP_W - 12) / bw, (MINIMAP_H - 12) / bh);
      const offX = (MINIMAP_W - bw * scale) / 2;
      const offY = (MINIMAP_H - bh * scale) / 2;
      this._minimapBounds = { minX, minY, scale, offX, offY };

      // Comments
      for (const c of scope.comments) {
        ctx.fillStyle = `${c.color || '#3b82f6'}26`;
        ctx.fillRect(mx + offX + (c.x - minX) * scale, my + offY + (c.y - minY) * scale, c.w * scale, c.h * scale);
      }
      // Simplified wires (skip when very large to keep < 0.2ms)
      if (scope.edges.length <= 160) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (const e of scope.edges) {
          const rA = this.layoutMap.get(e.fromNode);
          const rB = this.layoutMap.get(e.toNode);
          if (!rA || !rB) continue;
          ctx.moveTo(mx + offX + (rA.x + rA.w - minX) * scale, my + offY + (rA.y + rA.h * 0.5 - minY) * scale);
          ctx.lineTo(mx + offX + (rB.x - minX) * scale, my + offY + (rB.y + rB.h * 0.5 - minY) * scale);
        }
        ctx.stroke();
      }
      // Nodes
      for (const n of scope.nodes) {
        const r = this.layoutMap.get(n.id);
        const def = NODE_DEF_MAP[n.type];
        const cat = CATEGORY_META[def?.category] || CATEGORY_META.special;
        ctx.fillStyle = this.errorNodeIds.has(n.id)
          ? '#ef4444'
          : this.store.selectedNodeIds.has(n.id) ? '#ffffff' : cat.color;
        ctx.fillRect(
          mx + offX + (r.x - minX) * scale,
          my + offY + (r.y - minY) * scale,
          Math.max(2.5, r.w * scale),
          Math.max(2.2, r.h * scale)
        );
      }
      // Current Viewport Rect
      const vx = (-this.panX / this.zoom - minX) * scale + mx + offX;
      const vy = (-this.panY / this.zoom - minY) * scale + my + offY;
      const vw = (cssW / this.zoom) * scale;
      const vh = (cssH / this.zoom) * scale;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(vx, vy, vw, vh);
      ctx.strokeRect(vx, vy, vw, vh);
    }
    ctx.restore();
  }

  _drawTooltip(ctx, sx, sy, text, kind, cssW) {
    ctx.save();
    ctx.font = '500 11.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const padX = 10;
    const tw = ctx.measureText(text).width + padX * 2;
    const th = 26;
    const x = Math.min(Math.max(8, sx), cssW - tw - 8);
    const y = Math.max(8, sy - th);
    roundRectPath(ctx, x, y, tw, th, 6);
    ctx.fillStyle = kind === 'error' ? 'rgba(127, 29, 29, 0.96)' : 'rgba(15, 23, 42, 0.95)';
    ctx.fill();
    ctx.strokeStyle = kind === 'error' ? '#f87171' : '#38bdf8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = kind === 'error' ? '#fee2e2' : '#e0f2fe';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + padX, y + th / 2 + 0.5);
    ctx.restore();
  }
}
