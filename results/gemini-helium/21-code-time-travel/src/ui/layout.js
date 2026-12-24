// Zero-jitter stable heap object layout planner.
// Objects receive persistent slot indices upon first discovery in the trace
// so stepping forward/backward never makes boxes jump around!

export class StableLayoutPlanner {
  constructor() {
    this.heapOrder = []; // stable ordered list of heap objIds
    this.heapSet = new Set();
    this.nodePos = new Map(); // objId -> { gx, gy } grid coordinates for linked-list / tree nodes
    this.cellOrder = []; // stable ordered cellIds
    this.cellSet = new Set();
    this.graphCoords = new Map(); // "objId" -> Map<keyStr, {x, y}>
  }

  reset() {
    this.heapOrder = [];
    this.heapSet.clear();
    this.nodePos.clear();
    this.cellOrder = [];
    this.cellSet.clear();
    this.graphCoords.clear();
  }

  /**
   * Register objects from the trace upfront so even backwards/random seeks
   * preserve identical, rock-solid coordinates!
   */
  preplanFromTrace(trace, nodeHints) {
    this.reset();
    if (!trace) return;

    // Limit scan for massive 100k-step traces that might create thousands of objects
    const limit = Math.min(trace.ops.length, 40000);
    for (let i = 0; i < limit; i++) {
      const op = trace.ops[i];
      if (op[0] === 9 /* T_OBJ_NEW */) {
        const objId = op[1];
        const kind = op[2];
        // Skip internal/unrendered exception instances if unnecessary, keep all visible kinds
        if (!this.heapSet.has(objId)) {
          this.heapSet.add(objId);
          this.heapOrder.push(objId);
        }
        void kind;
      } else if (op[0] === 8 /* T_CELL_SET */ || op[0] === 22 /* T_CELL_BIND */) {
        const cid = op[0] === 8 ? op[1] : op[3];
        if (!this.cellSet.has(cid)) {
          this.cellSet.add(cid);
          this.cellOrder.push(cid);
        }
      }
    }

    // Precompute deterministic tree/list node coordinates from union of edges!
    if (nodeHints && nodeHints.nodeCreatedOrder.length > 0) {
      const { nodeParent, nodeCreatedOrder } = nodeHints;
      const childrenMap = new Map();
      for (const id of nodeCreatedOrder) childrenMap.set(id, { L: null, R: null, N: null });
      for (const [child, info] of nodeParent.entries()) {
        const slot = childrenMap.get(info.parentId);
        if (slot) slot[info.side] = child;
      }

      // Compute clean non-overlapping positions per root
      const roots = nodeCreatedOrder.filter((id) => !nodeParent.has(id));
      let nextX = 0;
      const visited = new Set();

      const layoutTree = (id, depth) => {
        if (id === null || visited.has(id)) return nextX;
        visited.add(id);
        const ch = childrenMap.get(id) || {};
        if (ch.L !== null || ch.R !== null) {
          let lx = null;
          let rx = null;
          if (ch.L !== null) lx = layoutTree(ch.L, depth + 1);
          const myX = lx !== null ? nextX++ : nextX++;
          if (ch.R !== null) rx = layoutTree(ch.R, depth + 1);
          const finalX = (lx !== null && rx !== null) ? (lx + rx) / 2 : myX;
          this.nodePos.set(id, { x: finalX, y: depth });
          return finalX;
        }
        const x = nextX++;
        this.nodePos.set(id, { x, y: depth });
        if (ch.N !== null) layoutTree(ch.N, depth);
        return x;
      };

      for (const r of roots) {
        layoutTree(r, 0);
        nextX += 1;
      }
      for (const id of nodeCreatedOrder) {
        if (!visited.has(id)) layoutTree(id, 0);
      }
    }
  }

  ensureObj(objId) {
    if (!this.heapSet.has(objId)) {
      this.heapSet.add(objId);
      this.heapOrder.push(objId);
    }
    return this.heapOrder.indexOf(objId);
  }

  ensureCell(cellId) {
    if (!this.cellSet.has(cellId)) {
      this.cellSet.add(cellId);
      this.cellOrder.push(cellId);
    }
    return this.cellOrder.indexOf(cellId);
  }

  getGraphNodeCoords(objId, keys, width = 260, height = 210) {
    let map = this.graphCoords.get(objId);
    if (!map) {
      map = new Map();
      this.graphCoords.set(objId, map);
    }
    const sorted = keys.slice();
    const cx = width / 2;
    const cy = height / 2;
    const rx = Math.max(58, width / 2 - 42);
    const ry = Math.max(52, height / 2 - 36);
    const n = sorted.length;
    for (let i = 0; i < n; i++) {
      const k = sorted[i];
      if (!map.has(k)) {
        // Place start node near top-left/top for natural BFS flow
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n);
        map.set(k, {
          x: cx + rx * Math.cos(angle),
          y: cy + ry * Math.sin(angle),
        });
      }
    }
    return map;
  }
}
