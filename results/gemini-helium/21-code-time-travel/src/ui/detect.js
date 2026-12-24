// Automatic data structure recognizer for heap objects & node graphs

const NEXT_ATTRS = ['next', 'nxt', 'link', '_next'];
const LEFT_ATTRS = ['left', 'l', '_left'];
const RIGHT_ATTRS = ['right', 'r', '_right'];
const VAL_ATTRS = ['val', 'value', 'data', 'key', 'item', 'name'];

function isNumericVal(v) {
  return (typeof v === 'bigint') || (typeof v === 'number' && Number.isFinite(v));
}

function isPrimitive(v) {
  return v === null || typeof v === 'boolean' || typeof v === 'bigint' || typeof v === 'number' || typeof v === 'string';
}

export function getNodeValueAttr(obj) {
  if (!obj || !obj.attrs) return null;
  for (const k of VAL_ATTRS) {
    if (obj.attrs.has(k)) return { key: k, value: obj.attrs.get(k) };
  }
  for (const k of obj.attrOrder || []) {
    const v = obj.attrs.get(k);
    if (isPrimitive(v)) return { key: k, value: v };
  }
  return null;
}

export function detectObjectView(obj, state) {
  if (!obj) return 'card';
  if (obj.kind === 'deque') return 'queue';
  if (obj.kind === 'generator') return 'generator';
  if (obj.kind === 'function') return 'function';
  if (obj.kind === 'class') return 'class';
  if (obj.kind === 'set' || obj.kind === 'frozenset') return 'set';
  if (obj.kind === 'range') return 'range';

  if (obj.kind === 'list') {
    const items = obj.items || [];
    if (items.length >= 2 && items.length <= 64) {
      // Check 2D list (matrix/grid)
      const allLists = items.every((x) => {
        if (!x || x.ref === undefined) return false;
        const inner = state.objects.get(x.ref);
        return inner && inner.kind === 'list' && inner.items.length <= 24;
      });
      if (allLists) {
        const innerPrim = items.every((x) => {
          const inner = state.objects.get(x.ref);
          return inner.items.every((c) => isPrimitive(c));
        });
        if (innerPrim && items.length <= 20) return 'grid';
      }
      // Check 1D numeric list (bars)
      if (items.every((x) => isNumericVal(x))) {
        return 'bars';
      }
    }
    return 'array';
  }

  if (obj.kind === 'tuple') return 'array';

  if (obj.kind === 'dict' || obj.kind === 'defaultdict' || obj.kind === 'Counter') {
    // Detect adjacency-list graph dict: >= 2 keys, all values are list/set/tuple of keys (or empty)
    const size = obj.entries ? obj.entries.size : 0;
    if (size >= 2 && size <= 16) {
      const nodeKeySet = new Set();
      let allKeysPrim = true;
      for (const kr of obj.order) {
        const e = obj.entries.get(kr);
        if (!isPrimitive(e.key) || e.key === null) { allKeysPrim = false; break; }
        nodeKeySet.add(String(e.key));
      }
      if (allKeysPrim) {
        let validEdges = 0;
        let allAdjLists = true;
        for (const kr of obj.order) {
          const e = obj.entries.get(kr);
          if (!e.value || e.value.ref === undefined) { allAdjLists = false; break; }
          const target = state.objects.get(e.value.ref);
          if (!target || (target.kind !== 'list' && target.kind !== 'set' && target.kind !== 'tuple')) {
            allAdjLists = false; break;
          }
          const elems = target.kind === 'set'
            ? target.order.map((k) => target.members.get(k))
            : target.items;
          for (const el of elems) {
            if (!isPrimitive(el) || !nodeKeySet.has(String(el))) {
              allAdjLists = false; break;
            }
            validEdges++;
          }
          if (!allAdjLists) break;
        }
        if (allAdjLists && validEdges >= 1) return 'graph';
      }
    }
    return 'dict';
  }

  return 'card';
}

export function getViewOptions(obj, detected) {
  if (!obj) return [];
  if (obj.kind === 'list') {
    const opts = [{ id: 'array', label: '배열' }];
    const items = obj.items || [];
    if (items.length >= 2 && items.every((x) => isNumericVal(x))) {
      opts.unshift({ id: 'bars', label: '막대' });
    }
    if (items.length >= 2 && items.every((x) => x && x.ref !== undefined)) {
      opts.unshift({ id: 'grid', label: '격자' });
    }
    opts.push({ id: 'stack', label: '스택' });
    return opts;
  }
  if (obj.kind === 'dict' || obj.kind === 'defaultdict' || obj.kind === 'Counter') {
    if (detected === 'graph') return [{ id: 'graph', label: '그래프' }, { id: 'dict', label: '딕셔너리' }];
    return [{ id: 'dict', label: '딕셔너리' }];
  }
  if (obj.kind === 'deque') {
    return [{ id: 'queue', label: '큐' }, { id: 'array', label: '배열' }];
  }
  return [];
}

/**
 * Inspect all instance objects in state and group pointer-linked instances
 * into Tree or Linked List clusters!
 */
export function detectNodeStructures(state, overrideMap = new Map()) {
  const instances = [];
  for (const obj of state.objects.values()) {
    if (obj.kind === 'instance' && obj.attrs && obj.attrs.size > 0) {
      instances.push(obj);
    }
  }
  if (instances.length === 0) return { clusters: [], claimedIds: new Set() };

  // Classify each instance's pointer fields
  const infoMap = new Map();
  for (const obj of instances) {
    const leftKey = LEFT_ATTRS.find((k) => obj.attrs.has(k));
    const rightKey = RIGHT_ATTRS.find((k) => obj.attrs.has(k));
    const nextKey = NEXT_ATTRS.find((k) => obj.attrs.has(k));
    const childrenKey = obj.attrs.has('children') ? 'children' : null;
    const isTreeNode = !!(leftKey || rightKey || childrenKey);
    const isListNode = !isTreeNode && !!nextKey;
    if (isTreeNode || isListNode) {
      infoMap.set(obj.id, {
        obj,
        kind: isTreeNode ? 'tree' : 'linked-list',
        leftKey, rightKey, nextKey, childrenKey,
        valAttr: getNodeValueAttr(obj),
        edges: [], // [{ label, targetId }]
      });
    }
  }

  if (infoMap.size === 0) return { clusters: [], claimedIds: new Set() };

  const refObjId = (v) => (v && v.ref !== undefined && infoMap.has(v.ref) ? v.ref : null);

  for (const info of infoMap.values()) {
    const o = info.obj;
    if (info.kind === 'tree') {
      if (info.leftKey) {
        const t = refObjId(o.attrs.get(info.leftKey));
        info.edges.push({ label: info.leftKey, targetId: t, side: 'L' });
      }
      if (info.rightKey) {
        const t = refObjId(o.attrs.get(info.rightKey));
        info.edges.push({ label: info.rightKey, targetId: t, side: 'R' });
      }
      if (info.childrenKey) {
        const cv = o.attrs.get(info.childrenKey);
        if (cv && cv.ref !== undefined) {
          const listObj = state.objects.get(cv.ref);
          if (listObj && listObj.kind === 'list') {
            listObj.items.forEach((it, idx) => {
              const t = refObjId(it);
              if (t !== null) info.edges.push({ label: `[${idx}]`, targetId: t, side: 'C' });
            });
          }
        }
      }
    } else {
      const t = refObjId(o.attrs.get(info.nextKey));
      info.edges.push({ label: info.nextKey, targetId: t, side: 'N' });
    }
  }

  // Group into connected components (by undirected adjacency among node objects)
  const adj = new Map();
  for (const id of infoMap.keys()) adj.set(id, new Set());
  const inDegree = new Map();
  for (const id of infoMap.keys()) inDegree.set(id, 0);

  for (const info of infoMap.values()) {
    for (const e of info.edges) {
      if (e.targetId !== null) {
        adj.get(info.obj.id).add(e.targetId);
        adj.get(e.targetId).add(info.obj.id);
        inDegree.set(e.targetId, (inDegree.get(e.targetId) || 0) + 1);
      }
    }
  }

  const visited = new Set();
  const clusters = [];
  const claimedIds = new Set();

  for (const info of infoMap.values()) {
    const startId = info.obj.id;
    if (visited.has(startId)) continue;
    const compIds = [];
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const cur = queue.shift();
      compIds.push(cur);
      for (const nxt of adj.get(cur)) {
        if (!visited.has(nxt)) { visited.add(nxt); queue.push(nxt); }
      }
    }
    compIds.sort((a, b) => a - b);
    const detectedKind = compIds.some((id) => infoMap.get(id).kind === 'tree') ? 'tree' : 'linked-list';
    const override = overrideMap.get(`cluster:${compIds[0]}`) || null;
    const mode = override || detectedKind;
    if (mode === 'card') continue;

    // Pick roots (in-degree 0, else smallest id)
    let roots = compIds.filter((id) => (inDegree.get(id) || 0) === 0);
    if (roots.length === 0) roots = [compIds[0]];

    clusters.push({
      key: `cluster:${compIds[0]}`,
      detectedKind,
      mode,
      nodeIds: compIds,
      roots,
      infoMap,
    });
    for (const id of compIds) claimedIds.add(id);
  }

  return { clusters, claimedIds };
}

/**
 * Scan the entire trace once to compute the union of all edges for pointer-linked nodes
 * so trees and linked lists stay pinned to ZERO-JITTER coordinates across time travel!
 */
export function collectTraceNodeHints(trace) {
  const nodeParent = new Map(); // childId -> { parentId, side }
  const nodeCreatedOrder = [];
  const seen = new Set();

  for (let i = 0; i < trace.ops.length; i++) {
    const op = trace.ops[i];
    if (op[0] === 9 /* T_OBJ_NEW */ && op[2] === 'instance') {
      if (!seen.has(op[1])) { seen.add(op[1]); nodeCreatedOrder.push(op[1]); }
    } else if (op[0] === 16 /* T_ATTR_SET */) {
      const [, objId, attr, , , newRef] = op;
      if (newRef && newRef.ref !== undefined && seen.has(objId)) {
        if (LEFT_ATTRS.includes(attr) || RIGHT_ATTRS.includes(attr) || NEXT_ATTRS.includes(attr)) {
          if (!nodeParent.has(newRef.ref)) {
            nodeParent.set(newRef.ref, {
              parentId: objId,
              side: LEFT_ATTRS.includes(attr) ? 'L' : (RIGHT_ATTRS.includes(attr) ? 'R' : 'N'),
            });
          }
        }
      }
    }
  }
  return { nodeParent, nodeCreatedOrder };
}

/**
 * Collect shared row references for a 2D list to flag shallow-copy traps (`[[0]*3]*3`)!
 */
export function findSharedSubRows(listObj, state) {
  const counts = new Map();
  for (const x of listObj.items) {
    if (x && x.ref !== undefined) {
      counts.set(x.ref, (counts.get(x.ref) || 0) + 1);
    }
  }
  const shared = new Map(); // refId -> colorIdx (1..4)
  let c = 1;
  for (const [refId, cnt] of counts.entries()) {
    if (cnt >= 2) {
      shared.set(refId, ((c - 1) % 4) + 1);
      c++;
    }
  }
  void state;
  return shared;
}
