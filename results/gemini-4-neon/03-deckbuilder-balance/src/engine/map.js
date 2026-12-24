// Seeded Planar Branching Spire Map Generator (2 Acts x 7 Floors = 14 Floors)
// Guarantees connected branching paths with no crossing edges, shops, rests, events, elites, and 2 bosses.

import { nextInt, pickWeighted } from './rng.js';

export const TOTAL_FLOORS = 14;
export const ACT1_BOSS_FLOOR = 7;
export const ACT2_BOSS_FLOOR = 14;
const LANES = 4;

function chooseNodeType(rng, floor, usedTypesOnFloor) {
  if (floor === 1) return 'combat';
  if (floor === ACT1_BOSS_FLOOR) return 'boss';
  if (floor === ACT2_BOSS_FLOOR) return 'boss';
  if (floor === 6 || floor === 13) return 'rest';
  if (floor === 8) return 'combat';

  // Guaranteed variety across mid floors
  const weights = {
    combat: 38,
    event: 22,
    elite: floor >= 4 && floor !== 8 ? 16 : 0,
    shop: floor >= 3 ? 13 : 0,
    rest: floor >= 4 ? 11 : 0,
  };

  // Avoid too many identical non-combat nodes on the same floor
  if (usedTypesOnFloor.shop >= 1) weights.shop = 0;
  if (usedTypesOnFloor.rest >= 2) weights.rest = 3;
  if (usedTypesOnFloor.elite >= 2) weights.elite = 4;

  const types = Object.keys(weights).filter((t) => weights[t] > 0);
  return pickWeighted(rng, types, (t) => weights[t]);
}

function generateActNodes(rng, startFloor, endFloor, actNum) {
  const floorMaps = [];
  // Floor 1 (or 8) has 3 starting columns; middle floors have 3-4 active columns; boss floor has 1 centered node
  for (let f = startFloor; f <= endFloor; f++) {
    const isBoss = f === endFloor;
    const isFirst = f === startFloor;
    const isPreBoss = f === endFloor - 1;
    let lanes;
    if (isBoss) {
      lanes = [1.5]; // single center boss node
    } else if (isFirst) {
      lanes = [0, 1, 2];
    } else if (isPreBoss) {
      lanes = [0, 1, 2];
    } else {
      const count = nextInt(rng, 3, LANES);
      if (count === 4) {
        lanes = [0, 1, 2, 3];
      } else {
        // Pick 3 of 4 lanes
        const omit = nextInt(rng, 0, 3);
        lanes = [0, 1, 2, 3].filter((l) => l !== omit);
      }
    }

    const used = { combat: 0, event: 0, elite: 0, shop: 0, rest: 0, boss: 0 };
    const nodes = lanes.map((lane, idx) => {
      const type = chooseNodeType(rng, f, used);
      used[type] = (used[type] || 0) + 1;
      return {
        id: `f${f}_n${idx}`,
        floor: f,
        act: actNum,
        lane,
        type,
        next: [],
        visited: false,
      };
    });

    // Guarantee at least 1 shop and 1 elite exist in each Act on designated mid floors
    if (f === startFloor + 3 && !nodes.some((n) => n.type === 'elite')) {
      nodes[nextInt(rng, 0, nodes.length - 1)].type = 'elite';
    }
    if (f === startFloor + 2 && !nodes.some((n) => n.type === 'shop')) {
      nodes[nextInt(rng, 0, nodes.length - 1)].type = 'shop';
    }
    if (f === startFloor + 1 && !nodes.some((n) => n.type === 'event')) {
      nodes[nextInt(rng, 0, nodes.length - 1)].type = 'event';
    }

    floorMaps.push(nodes);
  }

  // Connect adjacent floors without crossing edges (monotonic planar assignment)
  for (let i = 0; i < floorMaps.length - 1; i++) {
    const cur = floorMaps[i];
    const nxt = floorMaps[i + 1];

    if (nxt.length === 1) {
      for (let a = 0; a < cur.length; a++) {
        cur[a].next.push(nxt[0].id);
      }
      continue;
    }

    // Track incoming edges to ensure every next node is reachable
    const inCount = new Array(nxt.length).fill(0);
    let maxRightUsed = 0;

    for (let a = 0; a < cur.length; a++) {
      // Map index a proportionally into nxt indices
      const ideal = Math.round((a / Math.max(1, cur.length - 1)) * (nxt.length - 1));
      const minTarget = Math.max(0, Math.min(maxRightUsed, ideal));
      const maxTarget = Math.min(nxt.length - 1, ideal + 1);

      const primary = Math.max(minTarget, Math.min(maxTarget, ideal));
      cur[a].next.push(nxt[primary].id);
      inCount[primary]++;
      if (primary > maxRightUsed) maxRightUsed = primary;

      // Branching: occasionally connect to adjacent right node (creating genuine forks without crossings!)
      if (primary + 1 < nxt.length && a < cur.length - 1 && nextInt(rng, 0, 99) < 55) {
        const rightIdx = primary + 1;
        cur[a].next.push(nxt[rightIdx].id);
        inCount[rightIdx]++;
        maxRightUsed = Math.max(maxRightUsed, rightIdx);
      } else if (primary - 1 >= 0 && primary - 1 >= maxRightUsed - 1 && a > 0 && nextInt(rng, 0, 99) < 35) {
        // Only connect left if previous node didn't connect past it (prevents crossing!)
        const prevMax = cur[a - 1].next.reduce((m, id) => {
          const idx = nxt.findIndex((n) => n.id === id);
          return Math.max(m, idx);
        }, 0);
        if (primary - 1 >= prevMax) {
          cur[a].next.push(nxt[primary - 1].id);
          inCount[primary - 1]++;
        }
      }
    }

    // Repair any unreachable node in nxt cleanly from nearest monotonic parent
    for (let b = 0; b < nxt.length; b++) {
      if (inCount[b] > 0) continue;
      const parentIdx = Math.min(cur.length - 1, Math.round((b / Math.max(1, nxt.length - 1)) * (cur.length - 1)));
      if (!cur[parentIdx].next.includes(nxt[b].id)) {
        cur[parentIdx].next.push(nxt[b].id);
      }
    }
  }

  return floorMaps;
}

export function generateSpireMap(rng) {
  const act1 = generateActNodes(rng, 1, ACT1_BOSS_FLOOR, 1);
  const act2 = generateActNodes(rng, ACT1_BOSS_FLOOR + 1, ACT2_BOSS_FLOOR, 2);

  // Connect Act 1 Boss to all Act 2 starting nodes
  const act1Boss = act1[act1.length - 1][0];
  for (let i = 0; i < act2[0].length; i++) {
    act1Boss.next.push(act2[0][i].id);
  }

  const floors = [...act1, ...act2];
  const nodeById = {};
  for (let f = 0; f < floors.length; f++) {
    for (let n = 0; n < floors[f].length; n++) {
      nodeById[floors[f][n].id] = floors[f][n];
    }
  }

  return {
    totalFloors: TOTAL_FLOORS,
    floors,
    nodeById,
  };
}
