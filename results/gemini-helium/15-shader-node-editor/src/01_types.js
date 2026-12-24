/* =====================================================================
 * 01_types.js — Port types, conversions, graph utilities, validation
 * ===================================================================== */
(function (SGE) {
  'use strict';

  const PORT_TYPES = ['float', 'vec2', 'vec3', 'vec4'];

  const PORT_COLORS = {
    float: '#7ec8e3',
    vec2: '#6ee7b7',
    vec3: '#fcd34d',
    vec4: '#f472b6',
  };

  const TYPE_DIM = { float: 1, vec2: 2, vec3: 3, vec4: 4 };

  const CATEGORY_META = {
    input: { label: '입력 / 공간', color: '#e6a23c', order: 1 },
    time: { label: '시간', color: '#f0c419', order: 2 },
    math: { label: '수학', color: '#5b9bd5', order: 3 },
    vector: { label: '벡터', color: '#52c4a0', order: 4 },
    noise: { label: '노이즈', color: '#9b72f2', order: 5 },
    color: { label: '색', color: '#ec6fa6', order: 6 },
    lighting: { label: '조명', color: '#ff8a4c', order: 7 },
    subgraph: { label: '서브그래프', color: '#38bdf8', order: 8 },
    custom: { label: '커스텀', color: '#a78bfa', order: 9 },
    output: { label: '출력', color: '#e05252', order: 10 },
  };

  let _idCounter = 1;
  function uid(prefix) {
    return (prefix || 'n') + '_' + (_idCounter++);
  }

  function resetIdCounterFromGraph(graph) {
    let maxNum = 1;
    const bump = (id) => {
      if (typeof id !== 'string') return;
      const m = /_(\d+)$/.exec(id);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n >= maxNum) maxNum = n + 1;
      }
    };
    if (graph) {
      (graph.nodes || []).forEach((n) => bump(n.id));
      (graph.edges || []).forEach((e) => bump(e.id));
      (graph.comments || []).forEach((c) => bump(c.id));
      Object.values(graph.subgraphs || {}).forEach((sg) => {
        bump(sg.id);
        (sg.nodes || []).forEach((n) => bump(n.id));
        (sg.edges || []).forEach((e) => bump(e.id));
        (sg.comments || []).forEach((c) => bump(c.id));
      });
    }
    _idCounter = Math.max(_idCounter, maxNum);
  }

  function setIdCounter(val) {
    _idCounter = Math.max(1, val | 0);
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
      const out = new Array(obj.length);
      for (let i = 0; i < obj.length; i++) out[i] = deepClone(obj[i]);
      return out;
    }
    const out = {};
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = deepClone(obj[k]);
    }
    return out;
  }

  /**
   * Format float literal cleanly for GLSL ES 3.00 (always has decimal point).
   */
  function fmtFloat(v) {
    let n = Number(v);
    if (!Number.isFinite(n)) n = 0;
    if (Object.is(n, -0)) n = 0;
    let s = n.toFixed(4);
    s = s.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '.0');
    if (s.indexOf('.') === -1) s += '.0';
    return s;
  }

  function fmtDefault(type, val) {
    if (type === 'float') return fmtFloat(typeof val === 'number' ? val : 0);
    const arr = Array.isArray(val) ? val : [0, 0, 0, 1];
    if (type === 'vec2') return `vec2(${fmtFloat(arr[0] ?? 0)}, ${fmtFloat(arr[1] ?? 0)})`;
    if (type === 'vec3') return `vec3(${fmtFloat(arr[0] ?? 0)}, ${fmtFloat(arr[1] ?? 0)}, ${fmtFloat(arr[2] ?? 0)})`;
    return `vec4(${fmtFloat(arr[0] ?? 0)}, ${fmtFloat(arr[1] ?? 0)}, ${fmtFloat(arr[2] ?? 0)}, ${fmtFloat(arr[3] ?? 1)})`;
  }

  /**
   * Conversion quality between port types.
   * Returns { ok, kind: 'exact'|'widen'|'narrow', label }.
   */
  function getConversionInfo(fromType, toType) {
    if (!TYPE_DIM[fromType] || !TYPE_DIM[toType]) {
      return { ok: false, kind: 'invalid', label: '알 수 없는 타입' };
    }
    if (fromType === toType) {
      return { ok: true, kind: 'exact', label: `${fromType}` };
    }
    const a = TYPE_DIM[fromType];
    const b = TYPE_DIM[toType];
    if (a < b) {
      let note = '';
      if (fromType === 'float') note = `확장 (${fromType} → ${toType})`;
      else if (toType === 'vec4') note = `확장 (${fromType} → vec4, a=1)`;
      else note = `확장 (${fromType} → ${toType}, z=0)`;
      return { ok: true, kind: 'widen', label: note };
    }
    const swz = b === 1 ? '.x' : b === 2 ? '.xy' : '.xyz';
    return { ok: true, kind: 'narrow', label: `축소 (${fromType} → ${toType} ${swz})` };
  }

  /**
   * Emit GLSL conversion expression from `fromType` to `toType`.
   */
  function convertExpr(expr, fromType, toType) {
    if (fromType === toType) return expr;
    const e = expr;
    if (fromType === 'float') {
      if (toType === 'vec2') return `vec2(${e})`;
      if (toType === 'vec3') return `vec3(${e})`;
      if (toType === 'vec4') return `vec4(vec3(${e}), 1.0)`;
    }
    if (fromType === 'vec2') {
      if (toType === 'float') return `(${e}).x`;
      if (toType === 'vec3') return `vec3(${e}, 0.0)`;
      if (toType === 'vec4') return `vec4(${e}, 0.0, 1.0)`;
    }
    if (fromType === 'vec3') {
      if (toType === 'float') return `(${e}).x`;
      if (toType === 'vec2') return `(${e}).xy`;
      if (toType === 'vec4') return `vec4(${e}, 1.0)`;
    }
    if (fromType === 'vec4') {
      if (toType === 'float') return `(${e}).x`;
      if (toType === 'vec2') return `(${e}).xy`;
      if (toType === 'vec3') return `(${e}).xyz`;
    }
    return expr;
  }

  /**
   * Check whether adding an edge fromNodeId -> toNodeId would introduce a cycle.
   * Uses BFS/DFS starting at toNodeId following existing outgoing edges.
   */
  function wouldCreateCycle(graph, fromNodeId, toNodeId) {
    if (fromNodeId === toNodeId) return true;
    const adj = new Map();
    const edges = graph.edges || [];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      let list = adj.get(e.fromNode);
      if (!list) {
        list = [];
        adj.set(e.fromNode, list);
      }
      list.push(e.toNode);
    }
    const visited = new Set();
    const stack = [toNodeId];
    while (stack.length) {
      const cur = stack.pop();
      if (cur === fromNodeId) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      const nexts = adj.get(cur);
      if (nexts) {
        for (let i = 0; i < nexts.length; i++) stack.push(nexts[i]);
      }
    }
    return false;
  }

  /**
   * Find the cycle path for a clear Korean error hint if connecting fromNodeId -> toNodeId cycles.
   */
  function findCyclePath(graph, fromNodeId, toNodeId) {
    const adj = new Map();
    for (const e of graph.edges || []) {
      if (!adj.has(e.fromNode)) adj.set(e.fromNode, []);
      adj.get(e.fromNode).push(e.toNode);
    }
    const prev = new Map();
    const queue = [toNodeId];
    const seen = new Set([toNodeId]);
    while (queue.length) {
      const cur = queue.shift();
      if (cur === fromNodeId) break;
      for (const nxt of adj.get(cur) || []) {
        if (!seen.has(nxt)) {
          seen.add(nxt);
          prev.set(nxt, cur);
          queue.push(nxt);
        }
      }
    }
    if (!seen.has(fromNodeId)) return [fromNodeId, toNodeId];
    const path = [fromNodeId];
    let cur = fromNodeId;
    while (cur !== toNodeId && prev.has(cur)) {
      cur = prev.get(cur);
      path.push(cur);
    }
    path.reverse();
    path.push(toNodeId);
    return path;
  }

  /**
   * Validate a proposed connection between two ports.
   * Returns { ok, reason, kind, label, replaceEdgeId }.
   */
  function validateConnection(graph, rootGraph, fromInfo, toInfo) {
    if (!fromInfo || !toInfo) {
      return { ok: false, reason: '유효하지 않은 포트예요' };
    }
    if (fromInfo.direction === toInfo.direction) {
      return {
        ok: false,
        reason: fromInfo.direction === 'out'
          ? '출력 포트끼리는 연결할 수 없어요 (출력 → 입력)'
          : '입력 포트끼리는 연결할 수 없어요 (출력 → 입력)',
      };
    }
    const outP = fromInfo.direction === 'out' ? fromInfo : toInfo;
    const inP = fromInfo.direction === 'in' ? fromInfo : toInfo;

    if (outP.nodeId === inP.nodeId) {
      return { ok: false, reason: '같은 노드의 포트는 서로 연결할 수 없어요' };
    }

    const fromNode = graph.nodes.find((n) => n.id === outP.nodeId);
    const toNode = graph.nodes.find((n) => n.id === inP.nodeId);
    if (!fromNode || !toNode) {
      return { ok: false, reason: '연결할 노드를 찾을 수 없어요' };
    }

    // Check cycle
    if (wouldCreateCycle(graph, outP.nodeId, inP.nodeId)) {
      const path = findCyclePath(graph, outP.nodeId, inP.nodeId);
      const names = path.slice(0, 4).map((nid) => {
        const nd = graph.nodes.find((n) => n.id === nid);
        if (!nd) return nid;
        const def = SGE.getNodeDef(nd.type, rootGraph, nd);
        return def ? def.shortTitle || def.title : nd.type;
      });
      const suffix = path.length > 4 ? ' → …' : '';
      return {
        ok: false,
        reason: `순환 연결은 허용되지 않아요 (${names.join(' → ')}${suffix})`,
        code: 'CYCLE',
      };
    }

    // Check output/input port definitions
    const outDef = SGE.getNodePorts(fromNode, rootGraph).outputs.find((p) => p.id === outP.portId);
    const inDef = SGE.getNodePorts(toNode, rootGraph).inputs.find((p) => p.id === inP.portId);
    if (!outDef || !inDef) {
      return { ok: false, reason: '포트 정의를 찾을 수 없어요' };
    }

    // Prevent connecting Subgraph recursively into itself
    if (rootGraph && graph.isSubgraph && fromNode.type === 'Subgraph' && fromNode.params.subgraphId === graph.id) {
      return { ok: false, reason: '서브그래프가 자기 자신을 포함할 수 없어요' };
    }

    const conv = getConversionInfo(outDef.type, inDef.type);
    if (!conv.ok) {
      return { ok: false, reason: `타입 변환 불가 (${outDef.type} → ${inDef.type})` };
    }

    // Check if an identical edge already exists
    const exactDup = (graph.edges || []).find(
      (e) =>
        e.fromNode === outP.nodeId &&
        e.fromPort === outP.portId &&
        e.toNode === inP.nodeId &&
        e.toPort === inP.portId
    );
    if (exactDup) {
      return { ok: false, reason: '이미 같은 연결이 있어요', code: 'DUP' };
    }

    const existing = (graph.edges || []).find(
      (e) => e.toNode === inP.nodeId && e.toPort === inP.portId
    );

    return {
      ok: true,
      fromNode: outP.nodeId,
      fromPort: outP.portId,
      fromType: outDef.type,
      toNode: inP.nodeId,
      toPort: inP.portId,
      toType: inDef.type,
      kind: conv.kind,
      label: conv.label,
      replaceEdgeId: existing ? existing.id : null,
    };
  }

  /**
   * Deterministic canonical hash string for a graph (used by ?verify=1 undo test & save/load tests).
   */
  function canonicalGraphSnapshot(graph) {
    const sortById = (arr) =>
      arr
        .map((x) => x)
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    const normNum = (v) => {
      if (typeof v !== 'number') return v;
      if (!Number.isFinite(v)) return 0;
      return Math.round(v * 1e5) / 1e5;
    };

    const normVal = (v) => {
      if (typeof v === 'number') return normNum(v);
      if (Array.isArray(v)) return v.map(normVal);
      if (v && typeof v === 'object') {
        const out = {};
        for (const k of Object.keys(v).sort()) {
          out[k] = normVal(v[k]);
        }
        return out;
      }
      return v;
    };

    const normScope = (g) => ({
      nodes: sortById(g.nodes || []).map((n) => ({
        id: n.id,
        type: n.type,
        x: normNum(n.x),
        y: normNum(n.y),
        label: n.label || '',
        collapsed: !!n.collapsed,
        showPreview: n.showPreview !== false,
        params: normVal(n.params || {}),
      })),
      edges: sortById(g.edges || []).map((e) => ({
        id: e.id,
        fromNode: e.fromNode,
        fromPort: e.fromPort,
        toNode: e.toNode,
        toPort: e.toPort,
      })),
      comments: sortById(g.comments || []).map((c) => ({
        id: c.id,
        title: c.title || '',
        x: normNum(c.x),
        y: normNum(c.y),
        w: normNum(c.w),
        h: normNum(c.h),
        color: c.color || '#3b82f6',
      })),
    });

    const subKeys = Object.keys(graph.subgraphs || {}).sort();
    const subs = {};
    for (const k of subKeys) {
      const sg = graph.subgraphs[k];
      subs[k] = {
        id: sg.id,
        name: sg.name,
        inputs: (sg.inputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type })),
        outputs: (sg.outputs || []).map((p) => ({ id: p.id, name: p.name, type: p.type })),
        ...normScope(sg),
      };
    }

    return JSON.stringify({
      version: 1,
      name: graph.name || 'Untitled',
      blendMode: graph.blendMode || 'opaque',
      ...normScope(graph),
      subgraphs: subs,
    });
  }

  /**
   * Create a minimal empty root graph containing only the Output node.
   */
  function createEmptyGraph(name) {
    return {
      version: 1,
      name: name || '새 셰이더',
      blendMode: 'opaque',
      nodes: [
        {
          id: 'out_1',
          type: 'Output',
          x: 680,
          y: 180,
          showPreview: false,
          params: {
            blendMode: 'opaque',
            twoSided: false,
          },
        },
      ],
      edges: [],
      comments: [],
      subgraphs: {},
    };
  }

  /**
   * Color hex helpers.
   */
  function hexToRgb01(hex) {
    const h = String(hex || '#ffffff').replace('#', '');
    const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
    const n = parseInt(full.slice(0, 6), 16);
    if (!Number.isFinite(n)) return [1, 1, 1];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function rgb01ToHex(rgb) {
    const c = (x) =>
      Math.max(0, Math.min(255, Math.round((Number.isFinite(x) ? x : 0) * 255)))
        .toString(16)
        .padStart(2, '0');
    return '#' + c(rgb[0]) + c(rgb[1]) + c(rgb[2]);
  }

  /**
   * Fuzzy match query against node metadata (supports Korean & English & abbreviations).
   */
  function fuzzyScore(query, text) {
    if (!query) return 1;
    const q = query.toLowerCase().trim();
    const t = text.toLowerCase();
    if (!q) return 1;
    const idx = t.indexOf(q);
    if (idx !== -1) return 100 - idx + (idx === 0 ? 30 : 0);
    // Subsequence match
    let qi = 0;
    let score = 0;
    let consec = 0;
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        qi++;
        consec++;
        score += 4 + consec * 2;
      } else {
        consec = 0;
      }
    }
    return qi === q.length ? score : 0;
  }

  function showToast(msg, kind) {
    if (SGE._onToast) SGE._onToast(msg, kind || 'info');
  }

  SGE.PORT_TYPES = PORT_TYPES;
  SGE.PORT_COLORS = PORT_COLORS;
  SGE.TYPE_DIM = TYPE_DIM;
  SGE.CATEGORY_META = CATEGORY_META;
  SGE.uid = uid;
  SGE.setIdCounter = setIdCounter;
  SGE.resetIdCounterFromGraph = resetIdCounterFromGraph;
  SGE.clamp = clamp;
  SGE.deepClone = deepClone;
  SGE.fmtFloat = fmtFloat;
  SGE.fmtDefault = fmtDefault;
  SGE.getConversionInfo = getConversionInfo;
  SGE.convertExpr = convertExpr;
  SGE.wouldCreateCycle = wouldCreateCycle;
  SGE.findCyclePath = findCyclePath;
  SGE.validateConnection = validateConnection;
  SGE.canonicalGraphSnapshot = canonicalGraphSnapshot;
  SGE.createEmptyGraph = createEmptyGraph;
  SGE.hexToRgb01 = hexToRgb01;
  SGE.rgb01ToHex = rgb01ToHex;
  SGE.fuzzyScore = fuzzyScore;
  SGE.showToast = showToast;
})((window.SGE = window.SGE || {}));
