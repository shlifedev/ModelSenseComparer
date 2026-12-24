// Graph document state, validation, cycle detection, 300-step undo/redo,
// clipboard, comment boxes, subgraphs, and layered auto-layout.

import { canConnectTypes, defaultForType, resolveGenType } from './types.js';
import { NODE_DEF_MAP, getNodePorts, getDefaultParams } from './nodes.js';

export const MAX_HISTORY = 300;

export function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(deepClone);
  const out = {};
  for (const k of Object.keys(obj)) {
    out[k] = deepClone(obj[k]);
  }
  return out;
}

export function createEmptyDoc(name = 'Untitled Shader', includeOutput = true) {
  const doc = {
    version: 1,
    name,
    nextId: 1,
    nodes: [],
    edges: [],
    comments: [],
    subgraphs: {},
  };
  if (includeOutput) {
    doc.nodes.push({
      id: 'n1',
      type: 'Output',
      x: 520,
      y: 120,
      params: getDefaultParams('Output'),
      inputs: {},
    });
    doc.nextId = 2;
  }
  return doc;
}

export function allocId(doc, prefix = 'n') {
  const id = `${prefix}${doc.nextId++}`;
  return id;
}

export function getScope(doc, scopeId = null) {
  if (!scopeId) return doc;
  return doc.subgraphs?.[scopeId] || doc;
}

export function findNode(scope, id) {
  return scope.nodes.find(n => n.id === id) || null;
}

export function findEdgeToInput(scope, nodeId, portId) {
  return scope.edges.find(e => e.toNode === nodeId && e.toPort === portId) || null;
}

/**
 * Compute resolved concrete port types for all nodes in a scope via topological propagation.
 */
export function resolveScopeTypes(doc, scopeId = null) {
  const scope = getScope(doc, scopeId);
  const nodeMap = new Map(scope.nodes.map(n => [n.id, n]));
  const inEdges = new Map();
  for (const e of scope.edges) {
    let m = inEdges.get(e.toNode);
    if (!m) { m = new Map(); inEdges.set(e.toNode, m); }
    m.set(e.toPort, e);
  }

  // Kahn's topological order (safe even if graph has disconnected islands)
  const indeg = new Map(scope.nodes.map(n => [n.id, 0]));
  const adj = new Map(scope.nodes.map(n => [n.id, []]));
  for (const e of scope.edges) {
    if (nodeMap.has(e.fromNode) && nodeMap.has(e.toNode)) {
      adj.get(e.fromNode).push(e.toNode);
      indeg.set(e.toNode, (indeg.get(e.toNode) || 0) + 1);
    }
  }
  const queue = [];
  for (const [id, d] of indeg) if (d === 0) queue.push(id);
  const order = [];
  while (queue.length) {
    const u = queue.shift();
    order.push(u);
    for (const v of adj.get(u) || []) {
      const nd = indeg.get(v) - 1;
      indeg.set(v, nd);
      if (nd === 0) queue.push(v);
    }
  }
  for (const n of scope.nodes) {
    if (!order.includes(n.id)) order.push(n.id);
  }

  const resolved = new Map();
  for (const id of order) {
    const node = nodeMap.get(id);
    if (!node) continue;
    const def = NODE_DEF_MAP[node.type];
    const ports = getNodePorts(node, doc);
    const connInTypes = {};
    const incoming = inEdges.get(id);
    for (const inp of ports.inputs) {
      const edge = incoming?.get(inp.id);
      if (edge) {
        const srcRes = resolved.get(edge.fromNode);
        const srcT = srcRes?.outputs?.[edge.fromPort];
        if (srcT && srcT !== 'gen') {
          connInTypes[inp.id] = srcT;
        }
      }
    }
    if (def?.resolveTypes) {
      const r = def.resolveTypes(connInTypes, node.params);
      resolved.set(id, r);
    } else {
      const inputs = {};
      const outputs = {};
      for (const p of ports.inputs) inputs[p.id] = connInTypes[p.id] || (p.type === 'gen' ? 'float' : p.type);
      for (const p of ports.outputs) outputs[p.id] = p.type === 'gen' ? 'float' : p.type;
      resolved.set(id, { inputs, outputs });
    }
  }
  return resolved;
}

/**
 * Check if adding an edge from `fromNode` -> `toNode` would introduce a directed cycle.
 * Returns the node-title path of the cycle if one would be formed, else null.
 */
export function detectCyclePath(scope, fromNode, toNode) {
  if (fromNode === toNode) return [fromNode];
  const adj = new Map();
  for (const e of scope.edges) {
    let list = adj.get(e.fromNode);
    if (!list) { list = []; adj.set(e.fromNode, list); }
    list.push(e.toNode);
  }
  // Check if `fromNode` is reachable starting from `toNode`.
  const visited = new Set([toNode]);
  const parent = new Map();
  const queue = [toNode];
  while (queue.length) {
    const cur = queue.shift();
    for (const nxt of adj.get(cur) || []) {
      if (nxt === fromNode) {
        const path = [fromNode];
        let p = cur;
        while (p !== undefined) {
          path.push(p);
          p = parent.get(p);
        }
        path.reverse();
        return path;
      }
      if (!visited.has(nxt)) {
        visited.add(nxt);
        parent.set(nxt, cur);
        queue.push(nxt);
      }
    }
  }
  return null;
}

/**
 * Validate connecting `(fromNode, fromPort)` [output] -> `(toNode, toPort)` [input].
 * Returns `{ ok: boolean, cast?: string, reason?: string }`.
 */
export function validateConnection(doc, scopeId, fromNodeId, fromPortId, toNodeId, toPortId, opts = {}) {
  const scope = getScope(doc, scopeId);
  const srcNode = findNode(scope, fromNodeId);
  const dstNode = findNode(scope, toNodeId);
  if (!srcNode || !dstNode) {
    return { ok: false, reason: '연결 대상 노드를 찾을 수 없어요.' };
  }
  if (fromNodeId === toNodeId) {
    return { ok: false, reason: '같은 노드의 출력과 입력은 직접 연결할 수 없어요 (자기 순환).' };
  }

  const srcPorts = getNodePorts(srcNode, doc);
  const dstPorts = getNodePorts(dstNode, doc);
  const outPort = srcPorts.outputs.find(p => p.id === fromPortId);
  const inPort = dstPorts.inputs.find(p => p.id === toPortId);
  if (!outPort) {
    return { ok: false, reason: '출력 포트가 아니거나 존재하지 않는 포트예요.' };
  }
  if (!inPort) {
    return { ok: false, reason: '입력 포트가 아니거나 존재하지 않는 포트예요.' };
  }

  // Check duplicate exact edge
  const dup = scope.edges.find(
    e => e.fromNode === fromNodeId && e.fromPort === fromPortId && e.toNode === toNodeId && e.toPort === toPortId
  );
  if (dup && !opts.allowDuplicate) {
    return { ok: false, reason: '이미 연결된 포트예요.' };
  }

  // Cycle check (ignoring any edge currently attached to `(toNodeId, toPortId)` since it would be replaced)
  const checkScope = {
    edges: scope.edges.filter(e => !(e.toNode === toNodeId && e.toPort === toPortId)),
  };
  const cycle = detectCyclePath(checkScope, fromNodeId, toNodeId);
  if (cycle) {
    const names = cycle.map(id => {
      const n = findNode(scope, id);
      return n ? (NODE_DEF_MAP[n.type]?.title || n.type) : id;
    });
    return {
      ok: false,
      reason: `순환 연결(사이클)은 허용되지 않아요: ${names.join(' → ')} → ${NODE_DEF_MAP[dstNode.type]?.title || dstNode.type}`,
    };
  }

  // Type check using resolved source output type (so dynamic nodes carry their actual concrete type)
  const resolved = opts.resolved || resolveScopeTypes(doc, scopeId);
  const resolvedOut = resolved.get(fromNodeId)?.outputs?.[fromPortId] || outPort.type;
  const typeCheck = canConnectTypes(resolvedOut, inPort);
  if (!typeCheck.ok) {
    return { ok: false, reason: typeCheck.reason };
  }

  return { ok: true, cast: typeCheck.cast, fromType: resolvedOut, toType: inPort.type };
}

/**
 * Find the best compatible input & output port on `node` to splice it into `edge`.
 * Returns `{ inPortId, outPortId }` or `null` if node cannot cleanly splice into `edge`.
 */
export function findSplicePorts(doc, scopeId, nodeId, edge) {
  const scope = getScope(doc, scopeId);
  const node = findNode(scope, nodeId);
  if (!node || !edge) return null;
  if (edge.fromNode === nodeId || edge.toNode === nodeId) return null;

  const ports = getNodePorts(node, doc);
  if (!ports.inputs.length || !ports.outputs.length) return null;

  // Test with edge temporarily removed so cycle detection accurately reflects post-splice state
  const tempScope = {
    nodes: scope.nodes,
    edges: scope.edges.filter(e => e.id !== edge.id),
  };
  const tempDoc = scopeId ? { ...doc, subgraphs: { ...doc.subgraphs, [scopeId]: tempScope } } : { ...doc, edges: tempScope.edges };
  const resolved = resolveScopeTypes(tempDoc, scopeId);

  for (const inp of ports.inputs) {
    const c1 = validateConnection(tempDoc, scopeId, edge.fromNode, edge.fromPort, nodeId, inp.id, { resolved });
    if (!c1.ok) continue;

    // Determine output type of `node` once `inp` receives `edge.fromNode`'s type
    const def = NODE_DEF_MAP[node.type];
    let nodeOutTypes = {};
    if (def?.resolveTypes) {
      const r = def.resolveTypes({ [inp.id]: c1.fromType }, node.params);
      nodeOutTypes = r.outputs;
    } else {
      for (const o of ports.outputs) nodeOutTypes[o.id] = o.type;
    }

    for (const outp of ports.outputs) {
      const dstNode = findNode(scope, edge.toNode);
      const dstIn = getNodePorts(dstNode, doc).inputs.find(p => p.id === edge.toPort);
      if (!dstIn) continue;
      const outT = nodeOutTypes[outp.id] || outp.type;
      const tc = canConnectTypes(outT, dstIn);
      if (!tc.ok) continue;
      const cycle = detectCyclePath(tempScope, nodeId, edge.toNode);
      if (cycle) continue;
      const cycle2 = detectCyclePath(tempScope, edge.fromNode, nodeId);
      if (cycle2) continue;
      return { inPortId: inp.id, outPortId: outp.id };
    }
  }
  return null;
}

/**
 * Filter creatable node definitions compatible with a dragged wire.
 * `dragKind === 'output'`: dragging from an output port of `portType` -> match nodes with a compatible INPUT port.
 * `dragKind === 'input'`: dragging from an input port `portDef` -> match nodes with a compatible OUTPUT port.
 */
export function filterNodesForWire(nodeDefs, dragKind, portType, portDef = null) {
  const results = [];
  for (const def of nodeDefs) {
    if (dragKind === 'output') {
      const match = (def.inputs || []).find(inp => canConnectTypes(portType, inp).ok);
      if (match) results.push({ def, targetPortId: match.id });
    } else {
      const targetPort = portDef || { type: portType };
      const match = (def.outputs || []).find(outp => {
        const concrete = outp.type === 'gen' ? 'float' : outp.type;
        return canConnectTypes(concrete, targetPort).ok;
      });
      if (match) results.push({ def, targetPortId: match.id });
    }
  }
  return results;
}

/**
 * Layered topological auto-layout (Sugiyama-style longest-path + barycenter sorting).
 */
export function computeAutoLayout(doc, scopeId = null) {
  const scope = getScope(doc, scopeId);
  if (!scope.nodes.length) return new Map();

  const nodeMap = new Map(scope.nodes.map(n => [n.id, n]));
  const outs = new Map(scope.nodes.map(n => [n.id, []]));
  const ins = new Map(scope.nodes.map(n => [n.id, []]));
  for (const e of scope.edges) {
    if (nodeMap.has(e.fromNode) && nodeMap.has(e.toNode)) {
      outs.get(e.fromNode).push(e.toNode);
      ins.get(e.toNode).push(e.fromNode);
    }
  }

  // Assign layers from sinks (Output / SubgraphOutput) backward so Output is rightmost
  const layer = new Map();
  const memo = new Map();
  function distToSink(id, visiting = new Set()) {
    if (memo.has(id)) return memo.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const nexts = outs.get(id) || [];
    let best = 0;
    for (const nx of nexts) {
      best = Math.max(best, 1 + distToSink(nx, visiting));
    }
    visiting.delete(id);
    memo.set(id, best);
    return best;
  }

  let maxDist = 0;
  for (const n of scope.nodes) {
    const d = distToSink(n.id);
    maxDist = Math.max(maxDist, d);
  }
  for (const n of scope.nodes) {
    let col = maxDist - memo.get(n.id);
    if (n.type === 'Output' || n.type === 'SubgraphOutput') col = maxDist;
    if (n.type === 'SubgraphInput') col = 0;
    layer.set(n.id, col);
  }

  const columns = new Map();
  for (const n of scope.nodes) {
    const c = layer.get(n.id);
    if (!columns.has(c)) columns.set(c, []);
    columns.get(c).push(n);
  }

  const sortedCols = [...columns.keys()].sort((a, b) => a - b);
  // Initial sort by current y
  for (const c of sortedCols) {
    columns.get(c).sort((a, b) => a.y - b.y);
  }

  // 3 sweeps of barycenter ordering to minimize wire crossings
  const yIndex = new Map();
  const refreshIndex = () => {
    for (const c of sortedCols) {
      columns.get(c).forEach((n, i) => yIndex.set(n.id, i));
    }
  };
  refreshIndex();
  for (let pass = 0; pass < 3; pass++) {
    for (const c of sortedCols) {
      const list = columns.get(c);
      list.sort((a, b) => {
        const score = (n) => {
          const parents = ins.get(n.id) || [];
          if (!parents.length) return yIndex.get(n.id) ?? 0;
          return parents.reduce((s, p) => s + (yIndex.get(p) ?? 0), 0) / parents.length;
        };
        return score(a) - score(b);
      });
      refreshIndex();
    }
    for (let i = sortedCols.length - 1; i >= 0; i--) {
      const list = columns.get(sortedCols[i]);
      list.sort((a, b) => {
        const score = (n) => {
          const kids = outs.get(n.id) || [];
          if (!kids.length) return yIndex.get(n.id) ?? 0;
          return kids.reduce((s, k) => s + (yIndex.get(k) ?? 0), 0) / kids.length;
        };
        return score(a) - score(b);
      });
      refreshIndex();
    }
  }

  const estimateHeight = (n) => {
    const ports = getNodePorts(n, doc);
    const rows = Math.max(ports.inputs.length, ports.outputs.length, 1);
    const def = NODE_DEF_MAP[n.type];
    if (def?.compact) return 44;
    return 36 + rows * 22 + 78;
  };

  const COL_GAP = 260;
  const ROW_GAP = 28;
  const positions = new Map();
  for (let ci = 0; ci < sortedCols.length; ci++) {
    const list = columns.get(sortedCols[ci]);
    const heights = list.map(estimateHeight);
    const totalH = heights.reduce((a, b) => a + b, 0) + Math.max(0, list.length - 1) * ROW_GAP;
    let cy = -totalH / 2;
    for (let i = 0; i < list.length; i++) {
      positions.set(list[i].id, {
        x: Math.round(ci * COL_GAP),
        y: Math.round(cy),
      });
      cy += heights[i] + ROW_GAP;
    }
  }
  return positions;
}

/**
 * Interactive GraphStore with 300-step Undo/Redo, Selection, Clipboard, Subgraphs, and Events.
 */
export class GraphStore {
  constructor(initialDoc = null) {
    this.doc = initialDoc ? deepClone(initialDoc) : createEmptyDoc();
    this.scopeStack = []; // [] = root, ['sg1'] = inside subgraph sg1
    this.selectedNodeIds = new Set();
    this.selectedCommentId = null;
    this.selectedEdgeId = null;
    this.focusedPort = null; // { nodeId, side: 'in'|'out', portId }
    this.clipboard = null;

    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
    this._resolvedCache = null;
    this._dirtyCompile = true;
  }

  get scopeId() {
    return this.scopeStack.length ? this.scopeStack[this.scopeStack.length - 1] : null;
  }

  get scope() {
    return getScope(this.doc, this.scopeId);
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(detail = { structural: true }) {
    this._resolvedCache = null;
    if (detail.structural !== false) this._dirtyCompile = true;
    for (const fn of this.listeners) fn(detail);
  }

  getResolvedTypes() {
    if (!this._resolvedCache) {
      this._resolvedCache = resolveScopeTypes(this.doc, this.scopeId);
    }
    return this._resolvedCache;
  }

  snapshot() {
    return deepClone(this.doc);
  }

  pushHistory(prevSnapshot = null) {
    const snap = prevSnapshot || this.snapshot();
    this.undoStack.push(snap);
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    if (this.redoStack.length > MAX_HISTORY) this.redoStack.shift();
    this.doc = this.undoStack.pop();
    // Ensure scope stack still references existing subgraphs
    this.scopeStack = this.scopeStack.filter(id => !!this.doc.subgraphs?.[id]);
    this._pruneSelection();
    this.emit({ structural: true, reason: 'undo' });
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.doc = this.redoStack.pop();
    this.scopeStack = this.scopeStack.filter(id => !!this.doc.subgraphs?.[id]);
    this._pruneSelection();
    this.emit({ structural: true, reason: 'redo' });
    return true;
  }

  loadDoc(newDoc, clearHistory = true) {
    this.doc = deepClone(newDoc);
    this.scopeStack = [];
    this.selectedNodeIds.clear();
    this.selectedCommentId = null;
    this.selectedEdgeId = null;
    this.focusedPort = null;
    if (clearHistory) {
      this.undoStack.length = 0;
      this.redoStack.length = 0;
    }
    this.emit({ structural: true, reason: 'load' });
  }

  _pruneSelection() {
    const scope = this.scope;
    const nodeIds = new Set(scope.nodes.map(n => n.id));
    for (const id of [...this.selectedNodeIds]) {
      if (!nodeIds.has(id)) this.selectedNodeIds.delete(id);
    }
    if (this.selectedCommentId && !scope.comments.some(c => c.id === this.selectedCommentId)) {
      this.selectedCommentId = null;
    }
    if (this.selectedEdgeId && !scope.edges.some(e => e.id === this.selectedEdgeId)) {
      this.selectedEdgeId = null;
    }
    if (this.focusedPort && !nodeIds.has(this.focusedPort.nodeId)) {
      this.focusedPort = null;
    }
  }

  enterSubgraph(subgraphId) {
    if (!this.doc.subgraphs?.[subgraphId]) return false;
    this.scopeStack.push(subgraphId);
    this.selectedNodeIds.clear();
    this.selectedCommentId = null;
    this.selectedEdgeId = null;
    this.focusedPort = null;
    this.emit({ structural: false, reason: 'scope' });
    return true;
  }

  exitSubgraph(toDepth = null) {
    if (!this.scopeStack.length) return false;
    if (toDepth === null) this.scopeStack.pop();
    else this.scopeStack = this.scopeStack.slice(0, Math.max(0, toDepth));
    this.selectedNodeIds.clear();
    this.selectedCommentId = null;
    this.selectedEdgeId = null;
    this.focusedPort = null;
    this.emit({ structural: false, reason: 'scope' });
    return true;
  }

  addNode(type, x, y, extra = {}, recordHistory = true) {
    const def = NODE_DEF_MAP[type];
    if (!def) return null;
    if (def.singleton && this.scope.nodes.some(n => n.type === type)) {
      return null;
    }
    if (recordHistory) this.pushHistory();
    const node = {
      id: allocId(this.doc, 'n'),
      type,
      x: Math.round(x),
      y: Math.round(y),
      params: { ...getDefaultParams(type), ...(extra.params || {}) },
      inputs: deepClone(extra.inputs || {}),
    };
    if (extra.label) node.label = extra.label;
    this.scope.nodes.push(node);
    this.emit({ structural: true, reason: 'addNode', nodeId: node.id });
    return node;
  }

  removeNodes(ids, recordHistory = true) {
    const scope = this.scope;
    const delSet = new Set(
      [...ids].filter(id => {
        const n = findNode(scope, id);
        if (!n) return false;
        const def = NODE_DEF_MAP[n.type];
        return !def?.singleton; // Protect master Output and SubgraphInput/Output
      })
    );
    if (!delSet.size) return false;
    if (recordHistory) this.pushHistory();
    scope.nodes = scope.nodes.filter(n => !delSet.has(n.id));
    scope.edges = scope.edges.filter(e => !delSet.has(e.fromNode) && !delSet.has(e.toNode));
    for (const id of delSet) this.selectedNodeIds.delete(id);
    if (this.focusedPort && delSet.has(this.focusedPort.nodeId)) this.focusedPort = null;
    this.emit({ structural: true, reason: 'removeNodes' });
    return true;
  }

  moveNodes(deltas, recordHistory = true, prevSnapshot = null) {
    const scope = this.scope;
    let moved = false;
    const snap = recordHistory ? (prevSnapshot || this.snapshot()) : null;
    for (const [id, pos] of deltas) {
      const n = findNode(scope, id);
      if (n && (n.x !== Math.round(pos.x) || n.y !== Math.round(pos.y))) {
        n.x = Math.round(pos.x);
        n.y = Math.round(pos.y);
        moved = true;
      }
    }
    if (moved) {
      if (recordHistory) this.pushHistory(snap);
      this.emit({ structural: false, reason: 'moveNodes' });
    }
    return moved;
  }

  connect(fromNode, fromPort, toNode, toPort, recordHistory = true) {
    const check = validateConnection(this.doc, this.scopeId, fromNode, fromPort, toNode, toPort);
    if (!check.ok) return { ok: false, reason: check.reason };

    if (recordHistory) this.pushHistory();
    const scope = this.scope;
    // Replace existing wire into target input port
    scope.edges = scope.edges.filter(e => !(e.toNode === toNode && e.toPort === toPort));
    const edge = {
      id: allocId(this.doc, 'e'),
      fromNode,
      fromPort,
      toNode,
      toPort,
    };
    scope.edges.push(edge);
    this.emit({ structural: true, reason: 'connect', edgeId: edge.id });
    return { ok: true, edge, cast: check.cast };
  }

  disconnectEdge(edgeId, recordHistory = true) {
    const scope = this.scope;
    const idx = scope.edges.findIndex(e => e.id === edgeId);
    if (idx === -1) return false;
    if (recordHistory) this.pushHistory();
    scope.edges.splice(idx, 1);
    if (this.selectedEdgeId === edgeId) this.selectedEdgeId = null;
    this.emit({ structural: true, reason: 'disconnect' });
    return true;
  }

  disconnectPort(nodeId, side, portId, recordHistory = true) {
    const scope = this.scope;
    const matching = scope.edges.filter(e =>
      side === 'in'
        ? (e.toNode === nodeId && e.toPort === portId)
        : (e.fromNode === nodeId && e.fromPort === portId)
    );
    if (!matching.length) return false;
    if (recordHistory) this.pushHistory();
    const removeIds = new Set(matching.map(e => e.id));
    scope.edges = scope.edges.filter(e => !removeIds.has(e.id));
    this.emit({ structural: true, reason: 'disconnect' });
    return true;
  }

  insertNodeOnEdge(nodeId, edgeId, recordHistory = true) {
    const scope = this.scope;
    const edge = scope.edges.find(e => e.id === edgeId);
    if (!edge) return false;
    const ports = findSplicePorts(this.doc, this.scopeId, nodeId, edge);
    if (!ports) return false;
    if (recordHistory) this.pushHistory();
    scope.edges = scope.edges.filter(e =>
      e.id !== edgeId && !(e.toNode === nodeId && e.toPort === ports.inPortId)
    );
    scope.edges.push({
      id: allocId(this.doc, 'e'),
      fromNode: edge.fromNode,
      fromPort: edge.fromPort,
      toNode: nodeId,
      toPort: ports.inPortId,
    });
    scope.edges.push({
      id: allocId(this.doc, 'e'),
      fromNode: nodeId,
      fromPort: ports.outPortId,
      toNode: edge.toNode,
      toPort: edge.toPort,
    });
    this.emit({ structural: true, reason: 'splice' });
    return true;
  }

  setParam(nodeId, key, value, recordHistory = true, prevSnapshot = null) {
    const node = findNode(this.scope, nodeId);
    if (!node) return false;
    if (JSON.stringify(node.params?.[key]) === JSON.stringify(value)) return false;
    if (recordHistory) this.pushHistory(prevSnapshot);
    if (!node.params) node.params = {};
    node.params[key] = deepClone(value);
    // Sync subgraph name if editing Subgraph node
    if (node.type === 'Subgraph' && key === 'name' && this.doc.subgraphs?.[node.params.subgraphId]) {
      this.doc.subgraphs[node.params.subgraphId].name = String(value || 'Subgraph');
    }
    this.emit({ structural: true, reason: 'setParam', nodeId });
    return true;
  }

  setInputDefault(nodeId, portId, value, recordHistory = true, prevSnapshot = null) {
    const node = findNode(this.scope, nodeId);
    if (!node) return false;
    if (!node.inputs) node.inputs = {};
    if (JSON.stringify(node.inputs[portId]) === JSON.stringify(value)) return false;
    if (recordHistory) this.pushHistory(prevSnapshot);
    node.inputs[portId] = deepClone(value);
    this.emit({ structural: true, reason: 'setInputDefault', nodeId });
    return true;
  }

  setNodeLabel(nodeId, label, recordHistory = true) {
    const node = findNode(this.scope, nodeId);
    if (!node) return false;
    if (recordHistory) this.pushHistory();
    node.label = label;
    this.emit({ structural: false, reason: 'label', nodeId });
    return true;
  }

  addComment(x, y, w = 320, h = 220, title = '코멘트 그룹', color = '#3b82f6', recordHistory = true) {
    if (recordHistory) this.pushHistory();
    const comment = {
      id: allocId(this.doc, 'c'),
      x: Math.round(x),
      y: Math.round(y),
      w: Math.max(160, Math.round(w)),
      h: Math.max(100, Math.round(h)),
      title,
      color,
    };
    this.scope.comments.push(comment);
    this.selectedCommentId = comment.id;
    this.emit({ structural: false, reason: 'addComment' });
    return comment;
  }

  updateComment(id, patch, recordHistory = true, prevSnapshot = null) {
    const c = this.scope.comments.find(x => x.id === id);
    if (!c) return false;
    if (recordHistory) this.pushHistory(prevSnapshot);
    Object.assign(c, patch);
    c.x = Math.round(c.x);
    c.y = Math.round(c.y);
    c.w = Math.max(140, Math.round(c.w));
    c.h = Math.max(90, Math.round(c.h));
    this.emit({ structural: false, reason: 'updateComment' });
    return true;
  }

  removeComment(id, recordHistory = true) {
    const idx = this.scope.comments.findIndex(x => x.id === id);
    if (idx === -1) return false;
    if (recordHistory) this.pushHistory();
    this.scope.comments.splice(idx, 1);
    if (this.selectedCommentId === id) this.selectedCommentId = null;
    this.emit({ structural: false, reason: 'removeComment' });
    return true;
  }

  copySelection() {
    const scope = this.scope;
    const nodes = scope.nodes.filter(n => this.selectedNodeIds.has(n.id) && !NODE_DEF_MAP[n.type]?.singleton);
    if (!nodes.length) return false;
    const ids = new Set(nodes.map(n => n.id));
    const edges = scope.edges.filter(e => ids.has(e.fromNode) && ids.has(e.toNode));
    this.clipboard = deepClone({ nodes, edges });
    return true;
  }

  pasteClipboard(offsetX = 48, offsetY = 48, recordHistory = true) {
    if (!this.clipboard?.nodes?.length) return [];
    if (recordHistory) this.pushHistory();
    const idMap = new Map();
    const created = [];
    for (const src of this.clipboard.nodes) {
      const nid = allocId(this.doc, 'n');
      idMap.set(src.id, nid);
      const clone = deepClone(src);
      clone.id = nid;
      clone.x = Math.round(clone.x + offsetX);
      clone.y = Math.round(clone.y + offsetY);
      this.scope.nodes.push(clone);
      created.push(clone);
    }
    for (const e of this.clipboard.edges) {
      const fn = idMap.get(e.fromNode);
      const tn = idMap.get(e.toNode);
      if (fn && tn) {
        this.scope.edges.push({
          id: allocId(this.doc, 'e'),
          fromNode: fn,
          fromPort: e.fromPort,
          toNode: tn,
          toPort: e.toPort,
        });
      }
    }
    this.selectedNodeIds = new Set(created.map(n => n.id));
    // Shift clipboard slightly so repeated paste cascades nicely
    for (const n of this.clipboard.nodes) {
      n.x += 24;
      n.y += 24;
    }
    this.emit({ structural: true, reason: 'paste' });
    return created;
  }

  /**
   * Collapse currently selected nodes into a reusable Subgraph node and rewire outer boundaries.
   */
  groupIntoSubgraph(nodeIds = null, name = null, recordHistory = true) {
    const scope = this.scope;
    const ids = new Set(
      [...(nodeIds || this.selectedNodeIds)].filter(id => {
        const n = findNode(scope, id);
        return n && !NODE_DEF_MAP[n.type]?.singleton;
      })
    );
    if (ids.size < 1) return null;

    if (recordHistory) this.pushHistory();
    const resolved = resolveScopeTypes(this.doc, this.scopeId);
    const sgId = allocId(this.doc, 'sg');
    const sgName = name || `Subgraph ${Object.keys(this.doc.subgraphs).length + 1}`;

    const selectedNodes = scope.nodes.filter(n => ids.has(n.id));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of selectedNodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x);
      maxY = Math.max(maxY, n.y);
    }
    const centerX = Math.round((minX + maxX) / 2);
    const centerY = Math.round((minY + maxY) / 2);

    const internalEdges = [];
    const incomingEdges = [];
    const outgoingEdges = [];
    const keptOuterEdges = [];

    for (const e of scope.edges) {
      const fIn = ids.has(e.fromNode);
      const tIn = ids.has(e.toNode);
      if (fIn && tIn) internalEdges.push(e);
      else if (!fIn && tIn) incomingEdges.push(e);
      else if (fIn && !tIn) outgoingEdges.push(e);
      else keptOuterEdges.push(e);
    }

    const sgInNodeId = allocId(this.doc, 'n');
    const sgOutNodeId = allocId(this.doc, 'n');
    const sgInputs = [];
    const sgOutputs = [];

    // Deduplicate identical external sources feeding multiple internal inputs
    const inKeyToPort = new Map();
    const outerIncomingRewire = [];
    for (const e of incomingEdges) {
      const key = `${e.fromNode}:${e.fromPort}`;
      let portId = inKeyToPort.get(key);
      if (!portId) {
        const srcT = resolved.get(e.fromNode)?.outputs?.[e.fromPort] || 'float';
        const dstNode = findNode(scope, e.toNode);
        const dstPortDef = getNodePorts(dstNode, this.doc).inputs.find(p => p.id === e.toPort);
        portId = `in_${sgInputs.length + 1}`;
        sgInputs.push({
          id: portId,
          name: dstPortDef?.name || `In ${sgInputs.length + 1}`,
          type: srcT === 'gen' ? 'float' : srcT,
          default: defaultForType(srcT),
        });
        inKeyToPort.set(key, portId);
        outerIncomingRewire.push({ fromNode: e.fromNode, fromPort: e.fromPort, toPort: portId });
      }
      internalEdges.push({
        id: allocId(this.doc, 'e'),
        fromNode: sgInNodeId,
        fromPort: portId,
        toNode: e.toNode,
        toPort: e.toPort,
      });
    }

    // Deduplicate identical internal outputs feeding multiple external consumers
    const outKeyToPort = new Map();
    const outerOutgoingRewire = [];
    for (const e of outgoingEdges) {
      const key = `${e.fromNode}:${e.fromPort}`;
      let portId = outKeyToPort.get(key);
      if (!portId) {
        const srcT = resolved.get(e.fromNode)?.outputs?.[e.fromPort] || 'float';
        const srcNode = findNode(scope, e.fromNode);
        const srcPortDef = getNodePorts(srcNode, this.doc).outputs.find(p => p.id === e.fromPort);
        portId = `out_${sgOutputs.length + 1}`;
        sgOutputs.push({
          id: portId,
          name: srcPortDef?.name || `Out ${sgOutputs.length + 1}`,
          type: srcT === 'gen' ? 'float' : srcT,
          default: defaultForType(srcT),
        });
        outKeyToPort.set(key, portId);
        internalEdges.push({
          id: allocId(this.doc, 'e'),
          fromNode: e.fromNode,
          fromPort: e.fromPort,
          toNode: sgOutNodeId,
          toPort: portId,
        });
      }
      outerOutgoingRewire.push({ fromPort: portId, toNode: e.toNode, toPort: e.toPort });
    }

    // Ensure subgraph has at least one output port if selection had no outgoing wire
    if (!sgOutputs.length) {
      const last = selectedNodes[selectedNodes.length - 1];
      const lastOut = getNodePorts(last, this.doc).outputs[0];
      const outT = (lastOut && resolved.get(last.id)?.outputs?.[lastOut.id]) || 'float';
      sgOutputs.push({ id: 'out_1', name: 'Out', type: outT === 'gen' ? 'float' : outT, default: defaultForType(outT) });
      if (lastOut) {
        internalEdges.push({
          id: allocId(this.doc, 'e'),
          fromNode: last.id,
          fromPort: lastOut.id,
          toNode: sgOutNodeId,
          toPort: 'out_1',
        });
      }
    }

    const sgNodes = [
      { id: sgInNodeId, type: 'SubgraphInput', x: minX - 240, y: centerY, params: { subgraphId: sgId }, inputs: {} },
      ...selectedNodes.map(n => deepClone(n)),
      { id: sgOutNodeId, type: 'SubgraphOutput', x: maxX + 260, y: centerY, params: { subgraphId: sgId }, inputs: {} },
    ];

    this.doc.subgraphs[sgId] = {
      id: sgId,
      name: sgName,
      inputs: sgInputs,
      outputs: sgOutputs,
      nodes: sgNodes,
      edges: internalEdges.map(e => deepClone(e)),
      comments: [],
    };

    // Replace selected nodes in current scope with the Subgraph instance node
    const sgNode = {
      id: allocId(this.doc, 'n'),
      type: 'Subgraph',
      x: centerX,
      y: centerY,
      params: { subgraphId: sgId, name: sgName },
      inputs: {},
    };
    scope.nodes = scope.nodes.filter(n => !ids.has(n.id));
    scope.nodes.push(sgNode);
    scope.edges = keptOuterEdges;
    for (const r of outerIncomingRewire) {
      scope.edges.push({ id: allocId(this.doc, 'e'), fromNode: r.fromNode, fromPort: r.fromPort, toNode: sgNode.id, toPort: r.toPort });
    }
    for (const r of outerOutgoingRewire) {
      scope.edges.push({ id: allocId(this.doc, 'e'), fromNode: sgNode.id, fromPort: r.fromPort, toNode: r.toNode, toPort: r.toPort });
    }

    this.selectedNodeIds = new Set([sgNode.id]);
    this.emit({ structural: true, reason: 'groupSubgraph', nodeId: sgNode.id });
    return sgNode;
  }

  /**
   * Expand a Subgraph instance node back into the current scope.
   */
  ungroupSubgraph(sgNodeId, recordHistory = true) {
    const scope = this.scope;
    const sgNode = findNode(scope, sgNodeId);
    if (!sgNode || sgNode.type !== 'Subgraph') return false;
    const sg = this.doc.subgraphs?.[sgNode.params?.subgraphId];
    if (!sg) return false;

    if (recordHistory) this.pushHistory();
    const innerNodes = sg.nodes.filter(n => n.type !== 'SubgraphInput' && n.type !== 'SubgraphOutput');
    if (!innerNodes.length) return false;

    const sgInNode = sg.nodes.find(n => n.type === 'SubgraphInput');
    const sgOutNode = sg.nodes.find(n => n.type === 'SubgraphOutput');

    let cx = 0, cy = 0;
    for (const n of innerNodes) { cx += n.x; cy += n.y; }
    cx /= innerNodes.length;
    cy /= innerNodes.length;

    const idMap = new Map();
    const spawned = [];
    for (const n of innerNodes) {
      const nid = allocId(this.doc, 'n');
      idMap.set(n.id, nid);
      const clone = deepClone(n);
      clone.id = nid;
      clone.x = Math.round(sgNode.x + (n.x - cx));
      clone.y = Math.round(sgNode.y + (n.y - cy));
      scope.nodes.push(clone);
      spawned.push(clone);
    }

    // Map external incoming wires to sgNode inputs
    const extIn = new Map();
    for (const e of scope.edges) {
      if (e.toNode === sgNodeId) extIn.set(e.toPort, e);
    }
    const extOut = scope.edges.filter(e => e.fromNode === sgNodeId);

    // Keep unrelated edges
    scope.edges = scope.edges.filter(e => e.fromNode !== sgNodeId && e.toNode !== sgNodeId);
    scope.nodes = scope.nodes.filter(n => n.id !== sgNodeId);

    // Map internal outputs to SubgraphOutput
    const innerOutMap = new Map();
    for (const e of sg.edges) {
      if (sgInNode && e.fromNode === sgInNode.id) {
        const outer = extIn.get(e.fromPort);
        const tn = idMap.get(e.toNode);
        if (outer && tn) {
          scope.edges.push({ id: allocId(this.doc, 'e'), fromNode: outer.fromNode, fromPort: outer.fromPort, toNode: tn, toPort: e.toPort });
        }
      } else if (sgOutNode && e.toNode === sgOutNode.id) {
        const fn = idMap.get(e.fromNode);
        if (fn) innerOutMap.set(e.toPort, { fromNode: fn, fromPort: e.fromPort });
      } else {
        const fn = idMap.get(e.fromNode);
        const tn = idMap.get(e.toNode);
        if (fn && tn) {
          scope.edges.push({ id: allocId(this.doc, 'e'), fromNode: fn, fromPort: e.fromPort, toNode: tn, toPort: e.toPort });
        }
      }
    }

    for (const oe of extOut) {
      const src = innerOutMap.get(oe.fromPort);
      if (src) {
        scope.edges.push({ id: allocId(this.doc, 'e'), fromNode: src.fromNode, fromPort: src.fromPort, toNode: oe.toNode, toPort: oe.toPort });
      }
    }

    this.selectedNodeIds = new Set(spawned.map(n => n.id));
    this.emit({ structural: true, reason: 'ungroupSubgraph' });
    return true;
  }

  addSubgraphPort(subgraphId, side, name, type = 'float', recordHistory = true) {
    const sg = this.doc.subgraphs?.[subgraphId];
    if (!sg) return null;
    if (recordHistory) this.pushHistory();
    const list = side === 'in' ? sg.inputs : sg.outputs;
    const id = `${side}_${list.length + 1}_${this.doc.nextId++}`;
    const port = { id, name: name || `${side === 'in' ? 'In' : 'Out'} ${list.length + 1}`, type, default: defaultForType(type) };
    list.push(port);
    this.emit({ structural: true, reason: 'subgraphPort' });
    return port;
  }

  autoLayout(recordHistory = true) {
    const posMap = computeAutoLayout(this.doc, this.scopeId);
    if (!posMap.size) return false;
    if (recordHistory) this.pushHistory();
    for (const n of this.scope.nodes) {
      const p = posMap.get(n.id);
      if (p) { n.x = p.x; n.y = p.y; }
    }
    this.emit({ structural: false, reason: 'autoLayout' });
    return true;
  }
}
