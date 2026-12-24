/* =====================================================================
 * 07_layout.js — Sugiyama-inspired Automatic DAG Layout
 * ===================================================================== */
(function (SGE) {
  'use strict';

  function autoLayoutScope(scope, rootGraph) {
    const nodes = scope.nodes || [];
    if (!nodes.length) return;
    const edges = scope.edges || [];
    const nodeById = new Map(nodes.map((n) => [n.id, n]));

    // Build incoming/outgoing adjacency
    const outAdj = new Map();
    const inAdj = new Map();
    for (const n of nodes) {
      outAdj.set(n.id, []);
      inAdj.set(n.id, []);
    }
    for (const e of edges) {
      if (nodeById.has(e.fromNode) && nodeById.has(e.toNode)) {
        outAdj.get(e.fromNode).push(e.toNode);
        inAdj.get(e.toNode).push(e.fromNode);
      }
    }

    // Assign longest distance from sinks (Output / SubgraphOutput -> layer 0 on the right!)
    const distFromSink = new Map();
    const sinks = nodes.filter((n) => n.type === 'Output' || n.type === 'SubgraphOutput' || outAdj.get(n.id).length === 0);
    const memo = new Map();
    const visiting = new Set();

    const getDepth = (id) => {
      if (memo.has(id)) return memo.get(id);
      if (visiting.has(id)) return 0;
      visiting.add(id);
      let d = 0;
      for (const nxt of outAdj.get(id)) {
        d = Math.max(d, getDepth(nxt) + 1);
      }
      visiting.delete(id);
      memo.set(id, d);
      return d;
    };

    let maxD = 0;
    for (const n of nodes) {
      const d = getDepth(n.id);
      distFromSink.set(n.id, d);
      if (d > maxD) maxD = d;
    }

    // Keep Output/SubgraphOutput strictly on the rightmost column
    for (const s of sinks) {
      if (s.type === 'Output' || s.type === 'SubgraphOutput') {
        distFromSink.set(s.id, 0);
      }
    }

    // Convert to left-to-right column index
    const layers = new Array(maxD + 1).fill(0).map(() => []);
    for (const n of nodes) {
      const col = maxD - distFromSink.get(n.id);
      layers[col].push(n);
    }

    // Order each layer initially by existing Y position
    for (const col of layers) {
      col.sort((a, b) => a.y - b.y);
    }

    // Barycenter heuristic (3 forward/backward sweeps) to reduce wire crossings
    const orderIdx = new Map();
    const refreshOrder = () => {
      for (const col of layers) {
        col.forEach((n, i) => orderIdx.set(n.id, i));
      }
    };
    refreshOrder();

    for (let pass = 0; pass < 3; pass++) {
      // Forward sweep (left -> right)
      for (let c = 1; c < layers.length; c++) {
        layers[c].sort((a, b) => {
          const avg = (nd) => {
            const ins = inAdj.get(nd.id);
            if (!ins.length) return orderIdx.get(nd.id) || 0;
            return ins.reduce((acc, pid) => acc + (orderIdx.get(pid) || 0), 0) / ins.length;
          };
          return avg(a) - avg(b);
        });
        refreshOrder();
      }
      // Backward sweep (right -> left)
      for (let c = layers.length - 2; c >= 0; c--) {
        layers[c].sort((a, b) => {
          const avg = (nd) => {
            const outs = outAdj.get(nd.id);
            if (!outs.length) return orderIdx.get(nd.id) || 0;
            return outs.reduce((acc, pid) => acc + (orderIdx.get(pid) || 0), 0) / outs.length;
          };
          return avg(a) - avg(b);
        });
        refreshOrder();
      }
    }

    // Estimate node height cleanly for zero overlaps (matches GraphCanvas geometry!)
    const estHeight = (n) => {
      if (n.collapsed) return 32;
      const ports = SGE.getNodePorts(n, rootGraph);
      const rows = Math.max(ports.inputs.length, ports.outputs.length, 1);
      const previewH = n.showPreview !== false && n.type !== 'Output' && n.type !== 'SubgraphOutput' ? 76 : 0;
      return 26 + rows * 20 + 10 + previewH;
    };

    const colGapX = 248;
    const gapY = 24;
    const colHeights = layers.map((col) =>
      col.reduce((sum, n) => sum + estHeight(n), 0) + Math.max(0, col.length - 1) * gapY
    );
    const maxColH = Math.max(...colHeights, 200);

    for (let c = 0; c < layers.length; c++) {
      const col = layers[c];
      let y = (maxColH - colHeights[c]) * 0.5;
      const x = c * colGapX;
      for (const n of col) {
        n.x = Math.round(x);
        n.y = Math.round(y);
        y += estHeight(n) + gapY;
      }
    }
  }

  SGE.autoLayoutScope = autoLayoutScope;
})((window.SGE = window.SGE || {}));
