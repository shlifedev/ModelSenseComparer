// Exact 2-lane TransportLine belt engine:
// - Ring-buffer fixed-point lanes (zero overlap, zero item loss)
// - Straight, curved (L/R), side-loading, underground tunnels, splitters, closed loops
// - 100% item-preserving topology rebuild on player edits

import {
  TILE_LEN, HALF_TILE, CURVE_INNER_LEN, CURVE_OUTER_LEN,
  ITEM_SPACING, SIDE_POS_NEAR, SIDE_POS_FAR,
  DX, DY, BUILDINGS, getSplitterTiles,
  CURVE_STRAIGHT, CURVE_LEFT, CURVE_RIGHT,
  ENT_UG_IN, ENT_UG_OUT, ENT_FAST_UG_IN, ENT_FAST_UG_OUT,
} from './constants.js';

export const SEG_STRAIGHT = 0;
export const SEG_CURVE_L = 1;
export const SEG_CURVE_R = 2;
export const SEG_HALF_IN = 3;   // Splitter input half or UG entrance visible half
export const SEG_HALF_OUT = 4;  // Splitter output half or UG exit visible half
export const SEG_TUNNEL = 5;    // Underground hidden tunnel segment

export class TransportLine {
  constructor(id, speed) {
    this.id = id;
    this.speed = speed;
    this.len = 0;

    // Ring buffer storing items sorted FRONT-to-BACK (logical idx 0 has largest pos <= len)
    this.cap = 32;
    this.mask = 31;
    this.head = 0;
    this.count = 0;
    this.pos = new Int32Array(32);
    this.type = new Uint8Array(32);

    // Segments in back-to-front order (ascending startPos)
    this.segs = [];

    // End transfer target:
    // -1 = dead end (or splitter handles it directly)
    // loopSelf = true if closed belt loop wrapping back to pos 0
    this.loopSelf = false;
    // Speed-mismatch handoff target (e.g. T1 belt directly feeding T2 belt rear)
    this.nextLineId = -1;

    // Diagnostics: whether frontmost item moved this tick (for bottleneck overlay)
    this.stalled = false;
  }

  _grow() {
    const oldCap = this.cap;
    const newCap = oldCap * 2;
    const newPos = new Int32Array(newCap);
    const newType = new Uint8Array(newCap);
    for (let i = 0; i < this.count; i++) {
      const pi = (this.head + i) & this.mask;
      newPos[i] = this.pos[pi];
      newType[i] = this.type[pi];
    }
    this.pos = newPos;
    this.type = newType;
    this.head = 0;
    this.cap = newCap;
    this.mask = newCap - 1;
  }

  getPos(i) {
    return this.pos[(this.head + i) & this.mask];
  }

  getType(i) {
    return this.type[(this.head + i) & this.mask];
  }

  // O(1) pop frontmost item (idx 0)
  popFront() {
    const pi = this.head;
    const t = this.type[pi];
    this.head = (this.head + 1) & this.mask;
    this.count--;
    return t;
  }

  // O(1) push at rear (idx = count)
  pushBack(p, t) {
    if (this.count === this.cap) this._grow();
    const pi = (this.head + this.count) & this.mask;
    this.pos[pi] = p;
    this.type[pi] = t;
    this.count++;
  }

  // Insert at logical index idx (0..count)
  insertAt(idx, p, t) {
    if (this.count === this.cap) this._grow();
    const mask = this.mask;
    if (idx === 0) {
      this.head = (this.head - 1) & mask;
      this.pos[this.head] = p;
      this.type[this.head] = t;
      this.count++;
      return;
    }
    if (idx === this.count) {
      this.pushBack(p, t);
      return;
    }
    // Shift smaller side
    if (idx <= (this.count >> 1)) {
      this.head = (this.head - 1) & mask;
      for (let i = 0; i < idx; i++) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i + 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
      const pi = (this.head + idx) & mask;
      this.pos[pi] = p;
      this.type[pi] = t;
    } else {
      for (let i = this.count; i > idx; i--) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i - 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
      const pi = (this.head + idx) & mask;
      this.pos[pi] = p;
      this.type[pi] = t;
    }
    this.count++;
  }

  // Remove at logical index idx (0..count-1) and return item type
  removeAt(idx) {
    const mask = this.mask;
    const removedType = this.type[(this.head + idx) & mask];
    if (idx === 0) {
      this.head = (this.head + 1) & mask;
      this.count--;
      return removedType;
    }
    if (idx === this.count - 1) {
      this.count--;
      return removedType;
    }
    if (idx <= (this.count >> 1)) {
      for (let i = idx; i > 0; i--) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i - 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
      this.head = (this.head + 1) & mask;
    } else {
      for (let i = idx; i < this.count - 1; i++) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i + 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
    }
    this.count--;
    return removedType;
  }

  // Check if an item can be placed at pos=0 (rear start of line)
  canAcceptAtStart() {
    if (this.count === 0) return true;
    const rearPos = this.pos[(this.head + this.count - 1) & this.mask];
    return rearPos >= ITEM_SPACING;
  }

  // Try inserting an item near targetPos (within +/- window) without violating ITEM_SPACING
  // Returns true if inserted.
  tryInsertNear(targetPos, itemType, window = 16) {
    const n = this.count;
    if (n === 0) {
      const p = targetPos < 0 ? 0 : (targetPos > this.len ? this.len : targetPos);
      this.pushBack(p, itemType);
      return true;
    }

    // Binary search for first logical index i where pos[i] < targetPos
    // Remember pos is strictly descending: pos[0] > pos[1] > ... > pos[n-1]
    const mask = this.mask;
    const head = this.head;
    const pos = this.pos;
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (pos[(head + mid) & mask] >= targetPos) lo = mid + 1;
      else hi = mid;
    }
    // Insert index will be `lo`:
    // Ahead neighbor (if lo > 0): pos[lo - 1] >= targetPos
    // Behind neighbor (if lo < n): pos[lo] < targetPos
    const minAllowed = lo < n ? pos[(head + lo) & mask] + ITEM_SPACING : 0;
    const maxAllowed = lo > 0 ? pos[(head + lo - 1) & mask] - ITEM_SPACING : this.len;
    if (minAllowed > maxAllowed) return false;

    const wMin = targetPos - window < 0 ? 0 : targetPos - window;
    const wMax = targetPos + window > this.len ? this.len : targetPos + window;
    const clampedLo = minAllowed > wMin ? minAllowed : wMin;
    const clampedHi = maxAllowed < wMax ? maxAllowed : wMax;
    if (clampedLo > clampedHi) return false;

    // Pick closest point in [clampedLo, clampedHi] to targetPos
    let placePos = targetPos;
    if (placePos < clampedLo) placePos = clampedLo;
    else if (placePos > clampedHi) placePos = clampedHi;

    this.insertAt(lo, placePos, itemType);
    return true;
  }

  // Find and remove an item in [minPos, maxPos] (preferring frontmost) matching optional filterFn
  takeInRange(minPos, maxPos, filterFn = null) {
    const n = this.count;
    if (n === 0) return 0;
    const mask = this.mask;
    const head = this.head;
    const pos = this.pos;
    const type = this.type;

    // Binary search for first index i where pos[i] <= maxPos
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (pos[(head + mid) & mask] > maxPos) lo = mid + 1;
      else hi = mid;
    }

    for (let i = lo; i < n; i++) {
      const pi = (head + i) & mask;
      if (pos[pi] < minPos) break;
      const t = type[pi];
      if (!filterFn || filterFn(t)) {
        this.removeAt(i);
        return t;
      }
    }
    return 0;
  }

  // Advance every item forward by this.speed without ever overlapping
  step() {
    const n = this.count;
    if (n === 0) {
      this.stalled = false;
      return;
    }
    const step = this.speed;
    const mask = this.mask;
    const head = this.head;
    const pos = this.pos;

    let maxPos = this.len;
    const firstIdx = head;
    const firstOld = pos[firstIdx];
    let firstNew = firstOld + step;
    if (firstNew > maxPos) firstNew = maxPos;
    pos[firstIdx] = firstNew;
    this.stalled = (firstNew === firstOld && firstOld === this.len);
    maxPos = firstNew - ITEM_SPACING;

    for (let i = 1; i < n; i++) {
      const pi = (head + i) & mask;
      let p = pos[pi] + step;
      if (p > maxPos) p = maxPos;
      pos[pi] = p;
      maxPos = p - ITEM_SPACING;
    }
  }
}

// Compute segment geometry for O(1) rendering
function makeSegGeometry(tileIdx, tx, ty, kind, dir, lane, startPos, segLen, ugInEntId = -1) {
  const seg = {
    tileIdx,
    tx,
    ty,
    kind,
    dir,
    lane,
    startPos,
    len: segLen,
    ugInEntId,
    hidden: kind === SEG_TUNNEL,
    x0: 0, y0: 0, dx: 0, dy: 0,
    cx: 0, cy: 0, r: 0, a0: 0, da: 0,
    isCurve: false,
  };

  if (kind === SEG_TUNNEL) return seg;

  const fx = DX[dir];
  const fy = DY[dir];
  const rx = DX[(dir + 1) & 3];
  const ry = DY[(dir + 1) & 3];
  const laneOff = lane === 0 ? -0.25 : 0.25;

  if (kind === SEG_STRAIGHT) {
    seg.x0 = tx + 0.5 - 0.5 * fx + laneOff * rx;
    seg.y0 = ty + 0.5 - 0.5 * fy + laneOff * ry;
    seg.dx = fx;
    seg.dy = fy;
  } else if (kind === SEG_HALF_IN) {
    seg.x0 = tx + 0.5 - 0.5 * fx + laneOff * rx;
    seg.y0 = ty + 0.5 - 0.5 * fy + laneOff * ry;
    seg.dx = 0.5 * fx;
    seg.dy = 0.5 * fy;
  } else if (kind === SEG_HALF_OUT) {
    seg.x0 = tx + 0.5 + laneOff * rx;
    seg.y0 = ty + 0.5 + laneOff * ry;
    seg.dx = 0.5 * fx;
    seg.dy = 0.5 * fy;
  } else if (kind === SEG_CURVE_L || kind === SEG_CURVE_R) {
    seg.isCurve = true;
    const isLeft = kind === SEG_CURVE_L;
    const inDir = isLeft ? ((dir + 1) & 3) : ((dir + 3) & 3);
    const inRx = DX[(inDir + 1) & 3];
    const inRy = DY[(inDir + 1) & 3];
    const cx = tx + 0.5 + 0.5 * fx - 0.5 * DX[inDir];
    const cy = ty + 0.5 + 0.5 * fy - 0.5 * DY[inDir];
    const sx = tx + 0.5 - 0.5 * DX[inDir] + laneOff * inRx;
    const sy = ty + 0.5 - 0.5 * DY[inDir] + laneOff * inRy;
    seg.cx = cx;
    seg.cy = cy;
    seg.r = Math.hypot(sx - cx, sy - cy);
    seg.a0 = Math.atan2(sy - cy, sx - cx);
    seg.da = isLeft ? (-Math.PI / 2) : (Math.PI / 2);
  }

  return seg;
}

// Helper: does entity at (x, y) output belts forward in direction `expectedDir`?
function tileOutputsInDir(world, x, y, expectedDir) {
  const ent = world.getEntityAt(x, y);
  if (!ent) return false;
  const def = BUILDINGS[ent.type];
  if (ent.dir !== expectedDir) return false;
  if (def.isSplitter) return true;
  if (def.isBelt) {
    // Underground IN does NOT output forward on surface!
    if (def.ugDir === 'in') return false;
    return true;
  }
  return false;
}

function matchingUgOutType(inType) {
  return inType === ENT_UG_IN ? ENT_UG_OUT : (inType === ENT_FAST_UG_IN ? ENT_FAST_UG_OUT : null);
}

// Stash all existing belt items by physical location before rebuilding lines so NOTHING is ever lost!
function stashExistingItems(world) {
  // tileBuckets: key = `${tileIdx}:${half}:${lane}` -> [{ localPos, type }]
  // tunnelBuckets: key = `${ugInEntId}:${lane}` -> [{ localPos, type }]
  const tileBuckets = new Map();
  const tunnelBuckets = new Map();

  for (const line of world.lines) {
    const segs = line.segs;
    let sIdx = segs.length - 1;
    for (let i = 0; i < line.count; i++) {
      const p = line.getPos(i);
      const t = line.getType(i);
      while (sIdx > 0 && p < segs[sIdx].startPos) sIdx--;
      const seg = segs[sIdx];
      if (!seg) {
        world.consumed[t]++;
        continue;
      }
      const localPos = p - seg.startPos;
      if (seg.kind === SEG_TUNNEL) {
        const key = `${seg.ugInEntId}:${seg.lane}`;
        let arr = tunnelBuckets.get(key);
        if (!arr) { arr = []; tunnelBuckets.set(key, arr); }
        arr.push({ localPos, type: t });
      } else {
        const half = seg.kind === SEG_HALF_OUT ? 1 : 0;
        const key = `${seg.tileIdx}:${half}:${seg.lane}`;
        let arr = tileBuckets.get(key);
        if (!arr) { arr = []; tileBuckets.set(key, arr); }
        arr.push({ localPos, type: t });
      }
    }
  }
  return { tileBuckets, tunnelBuckets };
}

// Rebuild entire belt transport network deterministically from current tile grid
export function rebuildTransportLines(world, preserveItems = true) {
  const stashed = preserveItems ? stashExistingItems(world) : null;

  world.lines = [];
  world.sideLoaders = [];
  world.tileCurve.fill(CURVE_STRAIGHT);
  world.tileLine0.fill(-1);
  world.tileLine1.fill(-1);
  world.tileSegStart0.fill(0);
  world.tileSegLen0.fill(0);
  world.tileSegStart1.fill(0);
  world.tileSegLen1.fill(0);
  world.ugPair.clear();

  // 1. Pair Underground Belts deterministically
  // Sort entities by tileIdx for strict determinism across save/load
  const beltEnts = [];
  for (const ent of world.entityList) {
    const def = BUILDINGS[ent.type];
    if (def.isBelt || def.isSplitter) {
      beltEnts.push(ent);
    }
  }
  beltEnts.sort((a, b) => (a.y * world.w + a.x) - (b.y * world.w + b.x));

  for (const ent of beltEnts) {
    const def = BUILDINGS[ent.type];
    if (def.isUG && def.ugDir === 'in') {
      const wantOut = matchingUgOutType(ent.type);
      const dx = DX[ent.dir];
      const dy = DY[ent.dir];
      const maxDist = def.maxGap + 1;
      for (let d = 1; d <= maxDist; d++) {
        const nx = ent.x + dx * d;
        const ny = ent.y + dy * d;
        if (!world.inBounds(nx, ny)) break;
        const other = world.getEntityAt(nx, ny);
        if (!other) continue;
        const oDef = BUILDINGS[other.type];
        if (oDef.isUG && other.dir === ent.dir && oDef.speed === def.speed) {
          if (other.type === wantOut) {
            world.ugPair.set(ent.id, other.id);
            world.ugPair.set(other.id, ent.id);
          }
          // Same-tier same-dir underground entrance blocks pairing past it
          break;
        }
      }
    }
  }

  // 2. Determine Curves for standard straight/fast belts (NOT undergrounds, NOT splitters)
  for (const ent of beltEnts) {
    const def = BUILDINGS[ent.type];
    if (!def.isBelt || def.isUG) continue;
    const d = ent.dir;
    const backX = ent.x - DX[d];
    const backY = ent.y - DY[d];
    if (tileOutputsInDir(world, backX, backY, d)) {
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_STRAIGHT;
      continue;
    }
    const leftSideDir = (d + 3) & 3;
    const rightSideDir = (d + 1) & 3;
    // Belt on left side feeds into us if it points (leftSideDir + 2) & 3 = (d + 1) & 3
    const fromLeft = tileOutputsInDir(world, ent.x + DX[leftSideDir], ent.y + DY[leftSideDir], (d + 1) & 3);
    const fromRight = tileOutputsInDir(world, ent.x + DX[rightSideDir], ent.y + DY[rightSideDir], (d + 3) & 3);

    if (fromLeft && !fromRight) {
      // Coming from left (going rightSideDir) turning to d -> LEFT turn!
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_LEFT;
    } else if (fromRight && !fromLeft) {
      // Coming from right (going leftSideDir) turning to d -> RIGHT turn!
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_RIGHT;
    } else {
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_STRAIGHT;
    }
  }

  // 3. Build atomic lane-segment nodes graph
  // A "node" represents one half-or-full belt tile (for both lanes together, since lane parity never flips).
  // Node key: for normal belt / ug_in / ug_out: `tileIdx * 2 + 0`.
  // For splitter tile: input half = `tileIdx * 2 + 0`, output half = `tileIdx * 2 + 1`.
  const nodes = new Map(); // nodeKey -> { key, tileIdx, tx, ty, ent, half, dir, speed, kindBase, nextKey, prevKey, ugTunnelDist, ugInEntId }

  for (const ent of beltEnts) {
    const def = BUILDINGS[ent.type];
    if (def.isSplitter) {
      const tiles = getSplitterTiles(ent);
      for (let side = 0; side < 2; side++) {
        const { x, y } = tiles[side];
        const tileIdx = world.idx(x, y);
        const kIn = tileIdx * 2;
        const kOut = tileIdx * 2 + 1;
        nodes.set(kIn, {
          key: kIn, tileIdx, tx: x, ty: y, ent, side, half: 0,
          dir: ent.dir, speed: def.speed, kindBase: SEG_HALF_IN,
          nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: -1,
        });
        nodes.set(kOut, {
          key: kOut, tileIdx, tx: x, ty: y, ent, side, half: 1,
          dir: ent.dir, speed: def.speed, kindBase: SEG_HALF_OUT,
          nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: -1,
        });
      }
    } else if (def.isUG) {
      const tileIdx = world.idx(ent.x, ent.y);
      const isIn = def.ugDir === 'in';
      const key = tileIdx * 2 + (isIn ? 0 : 1);
      nodes.set(key, {
        key, tileIdx, tx: ent.x, ty: ent.y, ent, side: 0, half: isIn ? 0 : 1,
        dir: ent.dir, speed: def.speed, kindBase: isIn ? SEG_HALF_IN : SEG_HALF_OUT,
        nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: isIn ? ent.id : -1,
      });
    } else {
      const tileIdx = world.idx(ent.x, ent.y);
      const curve = world.tileCurve[tileIdx];
      const kindBase = curve === CURVE_LEFT ? SEG_CURVE_L : (curve === CURVE_RIGHT ? SEG_CURVE_R : SEG_STRAIGHT);
      const key = tileIdx * 2;
      nodes.set(key, {
        key, tileIdx, tx: ent.x, ty: ent.y, ent, side: 0, half: 0,
        dir: ent.dir, speed: def.speed, kindBase,
        nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: -1,
      });
    }
  }

  // Link direct chain edges (same-line connections) and record side-loaders & speed-change handoffs
  const pendingSideLoads = []; // { fromNodeKey, targetTileIdx, targetSide }
  const speedHandoffs = [];    // { fromNodeKey, toNodeKey }

  for (const node of nodes.values()) {
    const def = BUILDINGS[node.ent.type];

    // Splitter input half terminates at the splitter mechanism
    if (def.isSplitter && node.half === 0) continue;

    // Underground IN connects through hidden tunnel to paired Underground OUT!
    if (def.isUG && def.ugDir === 'in') {
      const outId = world.ugPair.get(node.ent.id);
      if (outId != null) {
        const outEnt = world.entities.get(outId);
        if (outEnt) {
          const outKey = world.idx(outEnt.x, outEnt.y) * 2 + 1;
          const outNode = nodes.get(outKey);
          if (outNode) {
            node.nextKey = outKey;
            node.ugTunnelDist = Math.abs(outEnt.x - node.tx) + Math.abs(outEnt.y - node.ty);
            outNode.prevKey = node.key;
          }
        }
      }
      continue;
    }

    // Otherwise, this node outputs forward onto the tile in front of it!
    const fx = node.tx + DX[node.dir];
    const fy = node.ty + DY[node.dir];
    if (!world.inBounds(fx, fy)) continue;
    const frontEnt = world.getEntityAt(fx, fy);
    if (!frontEnt) continue;
    const fDef = BUILDINGS[frontEnt.type];
    if (!fDef.isBelt && !fDef.isSplitter) continue;

    const frontTileIdx = world.idx(fx, fy);

    // Case A: Front entity is Underground OUT -> cannot enter rear of an underground exit
    if (fDef.isUG && fDef.ugDir === 'out') continue;

    // Case B: Front entity is Splitter -> can ONLY enter from rear (matching dir)
    if (fDef.isSplitter) {
      if (frontEnt.dir === node.dir) {
        const toKey = frontTileIdx * 2; // splitter input half
        const toNode = nodes.get(toKey);
        if (toNode && toNode.prevKey === -1) {
          if (toNode.speed === node.speed) {
            node.nextKey = toKey;
            toNode.prevKey = node.key;
          } else {
            speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
          }
        }
      }
      continue;
    }

    // Case C: Front entity is Underground IN
    if (fDef.isUG && fDef.ugDir === 'in') {
      const toKey = frontTileIdx * 2;
      const toNode = nodes.get(toKey);
      if (!toNode) continue;
      if (frontEnt.dir === node.dir) {
        if (toNode.prevKey === -1) {
          if (toNode.speed === node.speed) {
            node.nextKey = toKey;
            toNode.prevKey = node.key;
          } else {
            speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
          }
        }
      } else if (((frontEnt.dir + 2) & 3) !== node.dir) {
        // Side-loading onto open rear half of underground entrance
        const isFromLeft = node.dir === ((frontEnt.dir + 1) & 3);
        pendingSideLoads.push({
          fromNodeKey: node.key,
          targetTileIdx: frontTileIdx,
          targetLane: isFromLeft ? 0 : 1,
          isFromLeft,
          isHalfIn: true,
        });
      }
      continue;
    }

    // Case D: Front entity is normal/fast belt
    const toKey = frontTileIdx * 2;
    const toNode = nodes.get(toKey);
    if (!toNode) continue;
    const frontCurve = world.tileCurve[frontTileIdx];
    const oppDir = (frontEnt.dir + 2) & 3;
    if (node.dir === oppDir) continue; // head-on collision: do not merge

    if (frontCurve === CURVE_STRAIGHT) {
      if (frontEnt.dir === node.dir) {
        if (toNode.prevKey === -1) {
          if (toNode.speed === node.speed) {
            node.nextKey = toKey;
            toNode.prevKey = node.key;
          } else {
            speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
          }
        }
      } else {
        // Perpendicular side-load into straight belt!
        const isFromLeft = node.dir === ((frontEnt.dir + 1) & 3);
        pendingSideLoads.push({
          fromNodeKey: node.key,
          targetTileIdx: frontTileIdx,
          targetLane: isFromLeft ? 0 : 1,
          isFromLeft,
          isHalfIn: false,
        });
      }
    } else {
      // Front belt is curved! Its single expected input direction is:
      const expectedInDir = frontCurve === CURVE_LEFT
        ? ((frontEnt.dir + 1) & 3)
        : ((frontEnt.dir + 3) & 3);
      if (node.dir === expectedInDir && toNode.prevKey === -1) {
        if (toNode.speed === node.speed) {
          node.nextKey = toKey;
          toNode.prevKey = node.key;
        } else {
          speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
        }
      }
    }
  }

  // 4. Trace connected chains into pairs of TransportLines (lane 0 and lane 1)
  const visited = new Set();
  const nodeLineId = new Map(); // nodeKey -> [line0Id, line1Id]

  const buildChain = (startNode, isLoop) => {
    const chain = [];
    let cur = startNode;
    while (cur && !visited.has(cur.key)) {
      visited.add(cur.key);
      chain.push(cur);
      if (cur.nextKey === -1) break;
      cur = nodes.get(cur.nextKey);
      if (isLoop && cur === startNode) break;
    }

    const line0 = new TransportLine(world.lines.length, startNode.speed);
    const line1 = new TransportLine(world.lines.length + 1, startNode.speed);
    line0.loopSelf = isLoop;
    line1.loopSelf = isLoop;
    world.lines.push(line0, line1);

    for (let i = 0; i < chain.length; i++) {
      const n = chain[i];
      nodeLineId.set(n.key, [line0.id, line1.id]);

      for (let lane = 0; lane < 2; lane++) {
        const line = lane === 0 ? line0 : line1;
        let segLen = TILE_LEN;
        if (n.kindBase === SEG_HALF_IN || n.kindBase === SEG_HALF_OUT) {
          segLen = HALF_TILE;
        } else if (n.kindBase === SEG_CURVE_L) {
          segLen = lane === 0 ? CURVE_INNER_LEN : CURVE_OUTER_LEN;
        } else if (n.kindBase === SEG_CURVE_R) {
          segLen = lane === 0 ? CURVE_OUTER_LEN : CURVE_INNER_LEN;
        }

        const startPos = line.len;
        const seg = makeSegGeometry(n.tileIdx, n.tx, n.ty, n.kindBase, n.dir, lane, startPos, segLen, n.ugInEntId);
        line.segs.push(seg);
        line.len += segLen;

        // Record per-tile lookup (note: for splitters, tile has BOTH half=0 and half=1;
        // inserters interact with the tile via helper that checks splitter halves or normal tileLine)
        if (n.half === 0 || BUILDINGS[n.ent.type].isUG) {
          if (lane === 0) {
            world.tileLine0[n.tileIdx] = line.id;
            world.tileSegStart0[n.tileIdx] = startPos;
            world.tileSegLen0[n.tileIdx] = segLen;
          } else {
            world.tileLine1[n.tileIdx] = line.id;
            world.tileSegStart1[n.tileIdx] = startPos;
            world.tileSegLen1[n.tileIdx] = segLen;
          }
        }

        // If this node is an underground entrance linked to an exit, append the hidden tunnel segment!
        if (n.ugTunnelDist > 0) {
          const tunnelLen = n.ugTunnelDist * TILE_LEN;
          const tSeg = makeSegGeometry(n.tileIdx, n.tx, n.ty, SEG_TUNNEL, n.dir, lane, line.len, tunnelLen, n.ugInEntId);
          line.segs.push(tSeg);
          line.len += tunnelLen;
        }
      }
    }
  };

  // Deterministic order: sorted keys
  const sortedKeys = Array.from(nodes.keys()).sort((a, b) => a - b);

  // First pass: chains with a clear start (prevKey === -1)
  for (const k of sortedKeys) {
    if (visited.has(k)) continue;
    const n = nodes.get(k);
    if (n.prevKey === -1) {
      buildChain(n, false);
    }
  }

  // Second pass: closed loops (every remaining unvisited node is in a cycle)
  for (const k of sortedKeys) {
    if (visited.has(k)) continue;
    const n = nodes.get(k);
    buildChain(n, true);
  }

  // 5. Wire Splitter line references
  for (const sp of world.splitters) {
    const tiles = getSplitterTiles(sp);
    for (let side = 0; side < 2; side++) {
      const tileIdx = world.idx(tiles[side].x, tiles[side].y);
      const inLines = nodeLineId.get(tileIdx * 2);
      const outLines = nodeLineId.get(tileIdx * 2 + 1);
      for (let lane = 0; lane < 2; lane++) {
        sp.inLine[lane][side] = inLines ? inLines[lane] : -1;
        sp.outLine[lane][side] = outLines ? outLines[lane] : -1;
      }
    }
  }

  // 6. Wire Speed-change direct handoffs
  for (const h of speedHandoffs) {
    const fromL = nodeLineId.get(h.fromNodeKey);
    const toL = nodeLineId.get(h.toNodeKey);
    if (fromL && toL) {
      world.lines[fromL[0]].nextLineId = toL[0];
      world.lines[fromL[1]].nextLineId = toL[1];
    }
  }

  // 7. Wire Side-Loaders
  for (const sl of pendingSideLoads) {
    const fromLines = nodeLineId.get(sl.fromNodeKey);
    if (!fromLines) continue;
    const tgtLineId = sl.targetLane === 0 ? world.tileLine0[sl.targetTileIdx] : world.tileLine1[sl.targetTileIdx];
    const tgtStart = sl.targetLane === 0 ? world.tileSegStart0[sl.targetTileIdx] : world.tileSegStart1[sl.targetTileIdx];
    if (tgtLineId === -1) continue;

    // For a left side-load: feeder lane 0 hits downstream (192), feeder lane 1 hits upstream (64).
    // For a right side-load: feeder lane 1 hits downstream (192), feeder lane 0 hits upstream (64).
    // For side-loading into underground entrance (length 128), map onto 96 and 32.
    const posFar = sl.isHalfIn ? 96 : SIDE_POS_FAR;
    const posNear = sl.isHalfIn ? 32 : SIDE_POS_NEAR;

    const lane0Pos = tgtStart + (sl.isFromLeft ? posFar : posNear);
    const lane1Pos = tgtStart + (sl.isFromLeft ? posNear : posFar);

    world.sideLoaders.push({
      fromLineId: fromLines[0],
      toLineId: tgtLineId,
      targetPos: lane0Pos,
    });
    world.sideLoaders.push({
      fromLineId: fromLines[1],
      toLineId: tgtLineId,
      targetPos: lane1Pos,
    });
  }

  // 8. Restore stashed items onto rebuilt lines (exact zero-loss conservation!)
  if (stashed) {
    const { tileBuckets, tunnelBuckets } = stashed;
    const restoredTileKeys = new Set();
    const restoredTunnelKeys = new Set();

    for (const line of world.lines) {
      for (const seg of line.segs) {
        if (seg.kind === SEG_TUNNEL) {
          const key = `${seg.ugInEntId}:${seg.lane}`;
          const items = tunnelBuckets.get(key);
          if (items) {
            restoredTunnelKeys.add(key);
            for (const it of items) {
              const clamped = it.localPos > seg.len ? seg.len : (it.localPos < 0 ? 0 : it.localPos);
              if (!line.tryInsertNear(seg.startPos + clamped, it.type, seg.len)) {
                world.consumed[it.type]++;
              }
            }
          }
        } else {
          const half = seg.kind === SEG_HALF_OUT ? 1 : 0;
          const key = `${seg.tileIdx}:${half}:${seg.lane}`;
          const items = tileBuckets.get(key);
          if (items) {
            restoredTileKeys.add(key);
            for (const it of items) {
              const scaled = Math.min(seg.len, Math.max(0, it.localPos));
              if (!line.tryInsertNear(seg.startPos + scaled, it.type, seg.len)) {
                // If belt shrunk (e.g. straight became tight inner curve), try anywhere nearby on line before reclaiming
                if (!line.tryInsertNear(seg.startPos + scaled, it.type, TILE_LEN)) {
                  world.consumed[it.type]++;
                }
              }
            }
          }
        }
      }
    }

    // Any items from deleted belt tiles or broken underground tunnels are cleanly reclaimed into consumed[]
    for (const [k, items] of tileBuckets) {
      if (!restoredTileKeys.has(k)) {
        for (const it of items) world.consumed[it.type]++;
      }
    }
    for (const [k, items] of tunnelBuckets) {
      if (!restoredTunnelKeys.has(k)) {
        for (const it of items) world.consumed[it.type]++;
      }
    }
  }
}

// Step all transport lines, splitters, loops, speed handoffs, and side-loaders
export function stepTransport(world) {
  const lines = world.lines;
  const lineCount = lines.length;

  // 1. Advance every TransportLine forward
  for (let i = 0; i < lineCount; i++) {
    lines[i].step();
  }

  // 2. Process closed loops & speed-mismatch handoffs
  for (let i = 0; i < lineCount; i++) {
    const line = lines[i];
    if (line.count === 0) continue;
    if (line.getPos(0) < line.len) continue;

    if (line.loopSelf) {
      // Check if rear has space >= ITEM_SPACING (remember front item will be popped first!)
      if (line.count === 1 || line.getPos(line.count - 1) >= ITEM_SPACING) {
        const t = line.popFront();
        line.pushBack(0, t);
      }
    } else if (line.nextLineId !== -1) {
      const dst = lines[line.nextLineId];
      if (dst.canAcceptAtStart()) {
        const t = line.popFront();
        dst.pushBack(0, t);
      }
    }
  }

  // 3. Process Splitters (exact per-lane alternating 50/50 split & merge, overflow fallback)
  const splitters = world.splitters;
  for (let s = 0; s < splitters.length; s++) {
    const sp = splitters[s];
    for (let lane = 0; lane < 2; lane++) {
      const in0Id = sp.inLine[lane][0];
      const in1Id = sp.inLine[lane][1];
      const out0Id = sp.outLine[lane][0];
      const out1Id = sp.outLine[lane][1];

      // Up to 2 transfers per lane per tick (so 2-in-2-out sustains full 2x throughput!)
      for (let attempt = 0; attempt < 2; attempt++) {
        const prefIn = sp.inToggle[lane];
        let chosenInLine = null;
        let usedInSide = -1;

        for (let k = 0; k < 2; k++) {
          const side = (prefIn + k) & 1;
          const lid = side === 0 ? in0Id : in1Id;
          if (lid === -1) continue;
          const inLine = lines[lid];
          if (inLine.count > 0 && inLine.getPos(0) === inLine.len) {
            chosenInLine = inLine;
            usedInSide = side;
            break;
          }
        }
        if (!chosenInLine) break;

        const prefOut = sp.outToggle[lane];
        let chosenOutLine = null;
        let usedOutSide = -1;

        for (let k = 0; k < 2; k++) {
          const side = (prefOut + k) & 1;
          const lid = side === 0 ? out0Id : out1Id;
          if (lid === -1) continue;
          const outLine = lines[lid];
          if (outLine.canAcceptAtStart()) {
            chosenOutLine = outLine;
            usedOutSide = side;
            break;
          }
        }
        if (!chosenOutLine) break;

        const item = chosenInLine.popFront();
        chosenOutLine.pushBack(0, item);
        sp.inToggle[lane] = (usedInSide ^ 1);
        sp.outToggle[lane] = (usedOutSide ^ 1);
      }
    }
  }

  // 4. Process Side-Loaders
  const sideLoaders = world.sideLoaders;
  for (let i = 0; i < sideLoaders.length; i++) {
    const sl = sideLoaders[i];
    const src = lines[sl.fromLineId];
    if (src.count === 0) continue;
    if (src.getPos(0) < src.len) continue;
    const dst = lines[sl.toLineId];
    const itemType = src.getType(0);
    if (dst.tryInsertNear(sl.targetPos, itemType, 16)) {
      src.popFront();
    }
  }
}

// Helper for inserters/miners: try dropping item onto tile (tx, ty) on specified lane (0 or 1, or -1 for either)
export function tryDropOnBeltTile(world, tx, ty, itemType, preferredLane = 1, preferLocalPos = 128) {
  if (!world.inBounds(tx, ty)) return false;
  const tileIdx = world.idx(tx, ty);
  const entId = world.tileEnt[tileIdx];
  if (entId === -1) return false;
  const ent = world.entities.get(entId);
  if (!ent) return false;
  const def = BUILDINGS[ent.type];
  if (!def.isBelt) return false;

  const tryLane = (lane) => {
    const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
    if (lid === -1) return false;
    const start = lane === 0 ? world.tileSegStart0[tileIdx] : world.tileSegStart1[tileIdx];
    const len = lane === 0 ? world.tileSegLen0[tileIdx] : world.tileSegLen1[tileIdx];
    const target = start + Math.min(len, Math.max(0, Math.round(preferLocalPos * len / TILE_LEN)));
    return world.lines[lid].tryInsertNear(target, itemType, Math.min(48, len >> 1));
  };

  if (preferredLane === 0 || preferredLane === 1) {
    return tryLane(preferredLane);
  }
  return tryLane(1) || tryLane(0);
}

// Helper for inserters: pick up an item from belt tile (tx, ty) matching optional filterFn
export function takeFromBeltTile(world, tx, ty, filterFn = null) {
  if (!world.inBounds(tx, ty)) return 0;
  const tileIdx = world.idx(tx, ty);
  const entId = world.tileEnt[tileIdx];
  if (entId === -1) return 0;
  const ent = world.entities.get(entId);
  if (!ent) return 0;
  const def = BUILDINGS[ent.type];
  if (!def.isBelt) return 0;

  for (let lane = 0; lane < 2; lane++) {
    const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
    if (lid === -1) continue;
    const start = lane === 0 ? world.tileSegStart0[tileIdx] : world.tileSegStart1[tileIdx];
    const len = lane === 0 ? world.tileSegLen0[tileIdx] : world.tileSegLen1[tileIdx];
    const item = world.lines[lid].takeInRange(start, start + len, filterFn);
    if (item !== 0) return item;
  }
  return 0;
}

// Determine which lane (0 or 1) an inserter facing `insDir` drops onto on a belt facing `beltDir`
// Factorio rule: perpendicular -> FAR lane; parallel -> RIGHT lane (lane 1)
export function getInserterDropLane(insDir, beltDir) {
  if (insDir === beltDir) return 1;              // same dir -> right lane
  if (insDir === ((beltDir + 2) & 3)) return 0;  // opposite dir -> left lane
  if (insDir === ((beltDir + 1) & 3)) return 1;  // pointing right across belt -> far side is right lane (1)
  return 0;                                      // pointing left across belt -> far side is left lane (0)
}
