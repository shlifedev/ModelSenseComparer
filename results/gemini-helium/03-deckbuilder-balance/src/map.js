// Seeded 14-floor branching DAG map across 2 Acts.
// Act 1: floors 1-7 (floor 7 = Act 1 Boss)
// Act 2: floors 8-14 (floor 14 = Act 2 Boss)

export const TOTAL_FLOORS = 14;
export const ACT1_BOSS_FLOOR = 7;
export const ACT2_BOSS_FLOOR = 14;

export const NODE_LABELS = {
  combat: '전투',
  elite: '정예',
  shop: '상점',
  rest: '휴식',
  event: '이벤트',
  boss: '보스',
};

function buildAct(rng, startFloor, act, cols = 4) {
  const rows = [];
  const rowCount = 7; // relative 0..6

  for (let r = 0; r < rowCount; r++) {
    const floor = startFloor + r;
    if (r === 0) {
      // 3 starting nodes feeding into the act
      rows.push([
        { id: `f${floor}_0`, floor, col: 0, act, type: 'combat', next: [], x: 0.2 },
        { id: `f${floor}_1`, floor, col: 1, act, type: 'combat', next: [], x: 0.5 },
        { id: `f${floor}_2`, floor, col: 2, act, type: 'combat', next: [], x: 0.8 },
      ]);
      continue;
    }
    if (r === rowCount - 1) {
      rows.push([
        { id: `f${floor}_0`, floor, col: 0, act, type: 'boss', next: [], x: 0.5 },
      ]);
      continue;
    }
    if (r === rowCount - 2) {
      // Guaranteed rest site row with 2-3 lanes before Boss
      rows.push([
        { id: `f${floor}_0`, floor, col: 0, act, type: 'rest', next: [], x: 0.24 },
        { id: `f${floor}_1`, floor, col: 1, act, type: 'rest', next: [], x: 0.5 },
        { id: `f${floor}_2`, floor, col: 2, act, type: 'rest', next: [], x: 0.76 },
      ]);
      continue;
    }

    const nodeCount = r % 2 === 1 ? cols : 3;
    const row = [];
    for (let c = 0; c < nodeCount; c++) {
      const xBase = nodeCount === 1 ? 0.5 : 0.14 + (c / (nodeCount - 1)) * 0.72;
      const jitter = (rng.next() - 0.5) * 0.05;
      const type = pickNodeType(rng, r, act, row);
      row.push({
        id: `f${floor}_${c}`,
        floor,
        col: c,
        act,
        type,
        next: [],
        x: Number(Math.max(0.1, Math.min(0.9, xBase + jitter)).toFixed(3)),
      });
    }
    // Ensure middle rows have at least one shop on floor 3 or 4 (relative r === 3) and one elite on r === 2 or 3 or 4
    if (r === 2 && !row.some((n) => n.type === 'event')) {
      row[rng.int(0, row.length - 1)].type = 'event';
    }
    if (r === 3 && !row.some((n) => n.type === 'shop')) {
      row[rng.int(0, row.length - 1)].type = 'shop';
    }
    if (r === 4 && !row.some((n) => n.type === 'elite')) {
      row[rng.int(0, row.length - 1)].type = 'elite';
    }
    rows.push(row);
  }

  // Connect adjacent rows cleanly with no orphan nodes and guaranteed branching
  for (let r = 0; r < rows.length - 1; r++) {
    const cur = rows[r];
    const nxt = rows[r + 1];
    if (nxt.length === 1) {
      for (const n of cur) n.next.push(nxt[0].id);
      continue;
    }

    const incoming = new Set();
    for (let i = 0; i < cur.length; i++) {
      const mapped = Math.round((i / Math.max(1, cur.length - 1)) * (nxt.length - 1));
      const targets = new Set([mapped]);
      // Add a branching neighbor where within bounds
      if (rng.chance(0.65)) {
        const dir = rng.chance(0.5) ? 1 : -1;
        const alt = mapped + dir;
        if (alt >= 0 && alt < nxt.length) targets.add(alt);
      } else if (mapped + 1 < nxt.length && i === 0) {
        targets.add(mapped + 1);
      } else if (mapped - 1 >= 0 && i === cur.length - 1) {
        targets.add(mapped - 1);
      }
      for (const t of targets) {
        cur[i].next.push(nxt[t].id);
        incoming.add(t);
      }
    }
    // Guarantee every node on next row has at least one incoming edge
    for (let j = 0; j < nxt.length; j++) {
      if (!incoming.has(j)) {
        const bestI = Math.round((j / Math.max(1, nxt.length - 1)) * (cur.length - 1));
        if (!cur[bestI].next.includes(nxt[j].id)) {
          cur[bestI].next.push(nxt[j].id);
        }
      }
    }
    for (const n of cur) {
      n.next.sort();
    }
  }

  return rows;
}

function pickNodeType(rng, relRow, act, currentRow) {
  const counts = {};
  for (const n of currentRow) counts[n.type] = (counts[n.type] || 0) + 1;

  // relRow: 1, 2, 3, 4
  const pool =
    relRow === 1
      ? [
          { type: 'combat', w: 45 },
          { type: 'event', w: 35 },
          { type: 'shop', w: 20 },
        ]
      : [
          { type: 'combat', w: 34 },
          { type: 'event', w: 24 },
          { type: 'elite', w: (counts.elite || 0) >= 2 ? 0 : act === 1 ? 18 : 22 },
          { type: 'rest', w: (counts.rest || 0) >= 1 ? 6 : 14 },
          { type: 'shop', w: (counts.shop || 0) >= 1 ? 4 : 12 },
        ];

  return rng.weightedPick(pool, (p) => p.w).type;
}

export function generateMap(rng) {
  const act1 = buildAct(rng, 1, 1, 4);
  const act2 = buildAct(rng, 8, 2, 4);

  // Connect Act 1 Boss to all Act 2 starting nodes
  const act1Boss = act1[act1.length - 1][0];
  act1Boss.next = act2[0].map((n) => n.id);

  const rows = [...act1, ...act2];
  const nodes = {};
  for (const row of rows) {
    for (const n of row) nodes[n.id] = n;
  }

  return { rows, nodes };
}

export function getAvailableNodes(state) {
  if (!state.map) return [];
  if (!state.currentNodeId) {
    return state.map.rows[0].map((n) => n.id);
  }
  const cur = state.map.nodes[state.currentNodeId];
  return cur ? cur.next.slice() : [];
}
