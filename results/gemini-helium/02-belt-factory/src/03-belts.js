/* 03-belts.js — Exact integer fixed-point TransportLine belt simulation */
'use strict';

function createTransportLine(id, lane, len, speed, cap = 32) {
  return {
    id,
    lane,
    len,
    speed,
    frontGap: len,
    tailGap: len,
    compressedCount: 0, // items [0..compressedCount-1] have gap == 0 (for indices 1..compressedCount-1)
    nextLineId: -1,     // straight continuation line id (from MAX_LINE_TILES split or cycle break)
    lastMoveBudget: 0,
    count: 0,
    head: 0,
    cap,
    items: new Uint8Array(cap),
    gaps: new Int32Array(cap),
    segs: [],           // [{ idx, x, y, dir, kind (0=st,1=cL,2=cR,3=merge), start, len, ug, ugEndIdx }]
    // Render bounding box in tile coordinates (computed once at rebuild for fast viewport culling!)
    minX: 0, minY: 0, maxX: 0, maxY: 0,
    // Diagnostics
    stalled: false,
  };
}

function growLine(L) {
  const newCap = L.cap * 2;
  const nItems = new Uint8Array(newCap);
  const nGaps = new Int32Array(newCap);
  for (let i = 0; i < L.count; i++) {
    const p = (L.head + i) % L.cap;
    nItems[i] = L.items[p];
    nGaps[i] = L.gaps[p];
  }
  L.items = nItems;
  L.gaps = nGaps;
  L.head = 0;
  L.cap = newCap;
}

// Advances all items in line L forward by `step` units, compressing cleanly from the front.
// O(1) amortized in both free-flowing and fully backed-up belts!
function advanceLine(L, step) {
  if (L.count === 0) {
    L.lastMoveBudget = 0;
    L.stalled = false;
    return;
  }
  let budget = step;
  if (L.frontGap > 0) {
    const d = budget < L.frontGap ? budget : L.frontGap;
    L.frontGap -= d;
    L.tailGap += d;
    budget -= d;
  }
  // If front item hit the end (frontGap == 0), absorb remaining budget into the earliest non-zero gap(s)
  if (budget > 0 && L.compressedCount < L.count) {
    let i = L.compressedCount < 1 ? 1 : L.compressedCount;
    const cap = L.cap;
    const head = L.head;
    const gaps = L.gaps;
    while (budget > 0 && i < L.count) {
      const p = (head + i) % cap;
      const g = gaps[p];
      if (g > 0) {
        const d = budget < g ? budget : g;
        gaps[p] = g - d;
        L.tailGap += d;
        budget -= d;
        if (g - d === 0) i++;
        else break;
      } else {
        i++;
      }
    }
    L.compressedCount = i;
  }
  L.lastMoveBudget = budget;
  L.stalled = (L.frontGap === 0 && budget > 0);
}

// Pops the frontmost item (ONLY valid when count > 0 && frontGap === 0)
function popLineFront(L) {
  const item = L.items[L.head];
  L.head = (L.head + 1) % L.cap;
  L.count--;
  if (L.count === 0) {
    L.frontGap = L.len;
    L.tailGap = L.len;
    L.compressedCount = 0;
  } else {
    const g = L.gaps[L.head];
    L.gaps[L.head] = 0;
    L.frontGap += ITEM_LEN + g;
    L.compressedCount = L.compressedCount > 1 ? L.compressedCount - 1 : 1;
  }
  return item;
}

// Pushes an item onto the back of line L (requires tailGap >= ITEM_LEN) with carry offset
function pushLineBack(L, itemId, carry = 0) {
  if (L.count >= L.cap) growLine(L);
  const avail = L.tailGap - ITEM_LEN;
  if (avail < 0) return false;
  const off = carry > 0 ? (carry < avail ? carry : avail) : 0;
  const idx = (L.head + L.count) % L.cap;
  if (L.count === 0) {
    L.items[idx] = itemId;
    L.gaps[idx] = 0;
    L.tailGap = off;
    L.frontGap = L.len - ITEM_LEN - off;
    L.count = 1;
    L.compressedCount = 1;
  } else {
    const g = avail - off;
    L.items[idx] = itemId;
    L.gaps[idx] = g;
    if (g === 0 && L.compressedCount === L.count) L.compressedCount = L.count + 1;
    L.tailGap = off;
    L.count++;
  }
  return off;
}

// Exact transfer from src front to dst back with speed-preserving carry
function transferLineToLine(src, dst) {
  if (src.count === 0 || src.frontGap !== 0) return false;
  if (dst.tailGap < ITEM_LEN) return false;
  const carry = src.lastMoveBudget;
  const item = popLineFront(src);
  const usedOff = pushLineBack(dst, item, carry);
  if (usedOff > 0) {
    // Slide remaining items on src forward by the same carry to stay seamlessly tight behind transferred item
    advanceLine(src, usedOff);
    src.lastMoveBudget = carry - usedOff;
  } else {
    src.lastMoveBudget = 0;
  }
  return true;
}

// Check if line L can accept an item at the back (used by drills/sources/splitters)
function canPushLineBack(L) {
  return L.tailGap >= ITEM_LEN;
}

// Inserts an item at an arbitrary position [start..end] along line L (measured from line entrance 0).
// Used by inserters & mining drills! Guarantees zero overlap strictly.
function tryInsertItemInRange(L, itemId, rangeStart, rangeEnd) {
  if (L.len < ITEM_LEN) return false;
  const minCenter = Math.max(ITEM_LEN / 2, rangeStart);
  const maxCenter = Math.min(L.len - ITEM_LEN / 2, rangeEnd);
  if (minCenter > maxCenter) return false;

  // Desired trailing edge positions (lead = tail + ITEM_LEN)
  const targetLead = Math.floor((minCenter + maxCenter) / 2 + ITEM_LEN / 2);
  const minLead = Math.floor(Math.max(ITEM_LEN, rangeStart));
  const maxLead = Math.floor(Math.min(L.len, rangeEnd + ITEM_LEN / 2));

  if (L.count === 0) {
    const lead = Math.max(ITEM_LEN, Math.min(L.len, targetLead));
    if (L.count >= L.cap) growLine(L);
    L.items[0] = itemId;
    L.gaps[0] = 0;
    L.head = 0;
    L.count = 1;
    L.compressedCount = 1;
    L.frontGap = L.len - lead;
    L.tailGap = lead - ITEM_LEN;
    return true;
  }

  // Fast path: back space
  if (L.tailGap >= ITEM_LEN && minLead <= L.tailGap) {
    const lead = Math.max(ITEM_LEN, Math.min(L.tailGap, targetLead));
    if (L.count >= L.cap) growLine(L);
    const tailIdx = (L.head + L.count) % L.cap;
    const g = L.tailGap - lead;
    L.items[tailIdx] = itemId;
    L.gaps[tailIdx] = g;
    L.tailGap = lead - ITEM_LEN;
    if (g === 0 && L.compressedCount === L.count) L.compressedCount = L.count + 1;
    L.count++;
    return true;
  }

  // Fast path: front space
  if (L.frontGap >= ITEM_LEN && maxLead >= L.len - L.frontGap + ITEM_LEN) {
    const earliestLead = L.len - L.frontGap + ITEM_LEN;
    const lead = Math.min(L.len, Math.max(earliestLead, targetLead));
    if (L.count >= L.cap) growLine(L);
    const oldHead = L.head;
    const newHead = (oldHead - 1 + L.cap) % L.cap;
    L.gaps[oldHead] = lead - earliestLead; // gap between new item0 and old item0
    L.items[newHead] = itemId;
    L.gaps[newHead] = 0;
    L.head = newHead;
    L.frontGap = L.len - lead;
    L.count++;
    L.compressedCount = 1;
    return true;
  }

  // Search internal gaps from front to back (lines are capped at 16 tiles, super fast!)
  let prevTail = L.len - L.frontGap - ITEM_LEN; // trailing edge of item 0
  for (let i = 1; i < L.count; i++) {
    const p = (L.head + i) % L.cap;
    const g = L.gaps[p];
    const curLead = prevTail - g; // leading edge of item i
    if (g >= ITEM_LEN) {
      // Valid lead range for new item strictly inside [curLead + ITEM_LEN, prevTail]
      const lo = Math.max(minLead, curLead + ITEM_LEN);
      const hi = Math.min(maxLead, prevTail);
      if (lo <= hi) {
        const lead = Math.max(lo, Math.min(hi, targetLead));
        const gapFront = prevTail - lead;
        const gapBack = (lead - ITEM_LEN) - curLead;
        // Grow if needed, then shift tail items right by 1 slot
        if (L.count >= L.cap) growLine(L);
        const cap = L.cap;
        const head = L.head;
        for (let j = L.count; j > i; j--) {
          const dstP = (head + j) % cap;
          const srcP = (head + j - 1) % cap;
          L.items[dstP] = L.items[srcP];
          L.gaps[dstP] = L.gaps[srcP];
        }
        const insP = (head + i) % cap;
        const nextP = (head + i + 1) % cap;
        L.items[insP] = itemId;
        L.gaps[insP] = gapFront;
        L.gaps[nextP] = gapBack;
        L.count++;
        if (i <= L.compressedCount) L.compressedCount = gapFront === 0 ? i + 1 : i;
        return true;
      }
    }
    if (curLead < minLead - ITEM_LEN) break; // early exit
    prevTail = curLead - ITEM_LEN;
  }
  return false;
}

// Removes and returns the frontmost item inside [rangeStart..rangeEnd] (measured from line entrance 0).
// If filterFn is provided, only takes items where filterFn(itemId) is true (used by assemblers/labs/generators!).
function tryTakeItemInRange(L, rangeStart, rangeEnd, filterFn) {
  if (L.count === 0) return 0;
  let lead = L.len - L.frontGap;
  const cap = L.cap;
  const head = L.head;
  for (let i = 0; i < L.count; i++) {
    const p = (head + i) % cap;
    const center = lead - (ITEM_LEN >> 1);
    if (center >= rangeStart && center <= rangeEnd) {
      const itemId = L.items[p];
      if (!filterFn || filterFn(itemId)) {
        // Remove index i cleanly, preserving exact total length invariant!
        if (i === 0) {
          return popLineFront(L);
        }
        const gapBefore = L.gaps[p];
        if (i === L.count - 1) {
          L.tailGap += ITEM_LEN + gapBefore;
          L.count--;
          if (L.compressedCount > L.count) L.compressedCount = L.count;
        } else {
          const nextP = (head + i + 1) % cap;
          L.gaps[nextP] += ITEM_LEN + gapBefore;
          for (let j = i; j < L.count - 1; j++) {
            const dstP = (head + j) % cap;
            const srcP = (head + j + 1) % cap;
            L.items[dstP] = L.items[srcP];
            L.gaps[dstP] = L.gaps[srcP];
          }
          L.count--;
          if (L.compressedCount > i) L.compressedCount = i;
        }
        return itemId;
      }
    }
    if (lead < rangeStart) break; // early exit
    if (i < L.count - 1) {
      const nextP = (head + i + 1) % cap;
      lead = lead - ITEM_LEN - L.gaps[nextP];
    }
  }
  return 0;
}

// Extracts all items currently sitting inside a specific tile index (used when player deletes a belt!)
function extractItemsOnTile(world, idx) {
  const out = [];
  const laneLines = [
    [world.tileLine0[idx], world.tileSegOff0[idx]],
    [world.tileLine1[idx], world.tileSegOff1[idx]],
  ];
  for (let lane = 0; lane < 2; lane++) {
    const lid = laneLines[lane][0];
    if (lid === -1) continue;
    const L = world.lines[lid];
    if (!L || L.count === 0) continue;
    let seg = null;
    for (let s = 0; s < L.segs.length; s++) {
      if (L.segs[s].idx === idx && !L.segs[s].ug) { seg = L.segs[s]; break; }
    }
    if (!seg) continue;
    const s0 = seg.start;
    const s1 = seg.start + seg.len;
    let got;
    while ((got = tryTakeItemInRange(L, s0, s1, null)) !== 0) out.push(got);
  }
  return out;
}

// Helper: does tile idx output onto the surface toward its `dir`?
function isSurfaceOutBelt(world, idx) {
  const k = world.tileKind[idx];
  return k === ENT_BELT || k === ENT_BELT2 || k === ENT_UG_OUT || k === ENT_UG2_OUT;
}

// Helper: can tile idx accept belt input from behind on the surface?
function isSurfaceInBelt(world, idx) {
  const k = world.tileKind[idx];
  return k === ENT_BELT || k === ENT_BELT2 || k === ENT_UG_IN || k === ENT_UG2_IN;
}

// Exact rebuild of belt topology (curves, side-loads, splitters, undergrounds, TransportLines)
// Preserves all existing items accurately by tile/localOffset!
function rebuildBeltNetwork(world) {
  if (world.entityListDirty) rebuildEntityLists(world);

  // 1. Snapshot existing items per (tileIdx, lane) and per (ugInIdx, lane) so NO item ever disappears!
  const savedTileItems = new Map(); // key = (idx * 2 + lane) or (-1000000 - ugInIdx*2 - lane) -> [{ off, itemId }]
  for (let i = 0; i < world.lines.length; i++) {
    const L = world.lines[i];
    if (!L || L.count === 0 || L.segs.length === 0) continue;
    let lead = L.len - L.frontGap;
    let segIdx = L.segs.length - 1;
    for (let k = 0; k < L.count; k++) {
      const p = (L.head + k) % L.cap;
      const itemId = L.items[p];
      const center = lead - (ITEM_LEN >> 1);
      while (segIdx > 0 && center < L.segs[segIdx].start) segIdx--;
      const seg = L.segs[segIdx];
      const key = seg.ug ? -(seg.idx * 2 + L.lane + 1) : (seg.idx * 2 + L.lane);
      let arr = savedTileItems.get(key);
      if (!arr) { arr = []; savedTileItems.set(key, arr); }
      arr.push({ off: Math.max(0, center - seg.start), itemId });
      if (k < L.count - 1) {
        const np = (L.head + k + 1) % L.cap;
        lead = lead - ITEM_LEN - L.gaps[np];
      }
    }
  }

  // Clear belt topology grids
  for (let i = 0; i < world.beltIds.length; i++) {
    const e = world.entities[world.beltIds[i]];
    if (!e) continue;
    const idx = tileIdx(e.x, e.y);
    world.tileCurve[idx] = 0;
    world.tileLine0[idx] = -1;
    world.tileLine1[idx] = -1;
    world.tileSegOff0[idx] = 0;
    world.tileSegOff1[idx] = 0;
    world.tileUgPair[idx] = -1;
  }

  // 2. Pair underground belts (nearest unmatched same-tier same-dir ug_out within MAX_UG_GAP+1 tiles)
  for (let i = 0; i < world.beltIds.length; i++) {
    const e = world.entities[world.beltIds[i]];
    if (!e || !isUgInKind(e.kind)) continue;
    const inIdx = tileIdx(e.x, e.y);
    const dir = e.dir;
    const outKind = ugPairOutKind(e.kind);
    for (let dist = 1; dist <= MAX_UG_GAP + 1; dist++) {
      const nx = e.x + DX[dir] * dist;
      const ny = e.y + DY[dir] * dist;
      if (!inBounds(nx, ny)) break;
      const nIdx = tileIdx(nx, ny);
      const nk = world.tileKind[nIdx];
      const nd = world.tileDir[nIdx];
      if (nd === dir && nk === e.kind) break; // blocked by another same-dir entrance
      if (nd === dir && nk === outKind && world.tileUgPair[nIdx] === -1) {
        world.tileUgPair[inIdx] = nIdx;
        world.tileUgPair[nIdx] = inIdx;
        break;
      }
    }
  }

  // 3. Determine curve/merge shape for every belt tile
  // Arrays storing incoming side belt tile indices for each belt tile
  const sideLeft = new Map();  // idx -> [fromIdx]
  const sideRight = new Map(); // idx -> [fromIdx]
  const hasBackMap = new Uint8Array(GRID_SIZE);

  for (let i = 0; i < world.beltIds.length; i++) {
    const e = world.entities[world.beltIds[i]];
    if (!e) continue;
    const idx = tileIdx(e.x, e.y);
    const dir = e.dir;
    const speed = beltSpeedOfKind(e.kind);

    // Back neighbor (feeding directly from behind)
    let hasBack = false;
    if (!isUgOutKind(e.kind)) {
      const bx = e.x - DX[dir], by = e.y - DY[dir];
      if (inBounds(bx, by)) {
        const bIdx = tileIdx(bx, by);
        const bk = world.tileKind[bIdx];
        const bd = world.tileDir[bIdx];
        if (bd === dir && (isSurfaceOutBelt(world, bIdx) || isSplitterKind(bk) || bk === ENT_SRC)) {
          hasBack = true;
        }
      }
    } else {
      hasBack = (world.tileUgPair[idx] !== -1);
    }
    hasBackMap[idx] = hasBack ? 1 : 0;

    // Check left and right side neighbors pointing into this tile
    const ld = DIR_LEFT[dir];
    const rd = DIR_RIGHT[dir];
    let leftIn = -1, rightIn = -1;
    const lx = e.x + DX[ld], ly = e.y + DY[ld];
    if (inBounds(lx, ly)) {
      const lIdx = tileIdx(lx, ly);
      const lk = world.tileKind[lIdx];
      if (world.tileDir[lIdx] === rd && (isSurfaceOutBelt(world, lIdx) || lk === ENT_SRC) && beltSpeedOfKind(lk) === speed) {
        leftIn = lIdx;
      }
    }
    const rx = e.x + DX[rd], ry = e.y + DY[rd];
    if (inBounds(rx, ry)) {
      const rIdx = tileIdx(rx, ry);
      const rk = world.tileKind[rIdx];
      if (world.tileDir[rIdx] === ld && (isSurfaceOutBelt(world, rIdx) || rk === ENT_SRC) && beltSpeedOfKind(rk) === speed) {
        rightIn = rIdx;
      }
    }

    if (isPlainBeltKind(e.kind)) {
      if (!hasBack && leftIn !== -1 && rightIn === -1) {
        world.tileCurve[idx] = 1; // curveL
      } else if (!hasBack && rightIn !== -1 && leftIn === -1) {
        world.tileCurve[idx] = 2; // curveR
      } else if (leftIn !== -1 || rightIn !== -1) {
        world.tileCurve[idx] = 3; // merge / side-load
        if (leftIn !== -1) sideLeft.set(idx, leftIn);
        if (rightIn !== -1) sideRight.set(idx, rightIn);
      }
    } else if (isUgKind(e.kind)) {
      // Allow side-loading onto underground hoods if desired (stays straight visually)
      if (leftIn !== -1 || rightIn !== -1) {
        if (leftIn !== -1) sideLeft.set(idx, leftIn);
        if (rightIn !== -1) sideRight.set(idx, rightIn);
      }
    }
  }

  // Helper: compute segment length for a belt tile & lane
  function segLen(idx, lane) {
    const c = world.tileCurve[idx];
    if (c === 1) return lane === 0 ? CURVE_INNER_LEN : CURVE_OUTER_LEN;
    if (c === 2) return lane === 0 ? CURVE_OUTER_LEN : CURVE_INNER_LEN;
    return TILE_LEN;
  }

  // Helper: find primary straight continuation tile from `idx` (surface -> surface, or ug_in -> ug_out)
  function getNextPrimaryTile(idx) {
    const k = world.tileKind[idx];
    const dir = world.tileDir[idx];
    if (isUgInKind(k)) {
      const p = world.tileUgPair[idx];
      return p !== -1 ? p : -1;
    }
    const x = idx % GRID_W, y = (idx / GRID_W) | 0;
    const nx = x + DX[dir], ny = y + DY[dir];
    if (!inBounds(nx, ny)) return -1;
    const nIdx = tileIdx(nx, ny);
    if (!isSurfaceInBelt(world, nIdx)) return -1;
    if (beltSpeedOfKind(world.tileKind[nIdx]) !== beltSpeedOfKind(k)) return -1;
    const nd = world.tileDir[nIdx];
    const nc = world.tileCurve[nIdx];
    if (nd === dir) return nIdx;
    // Curve continuation: belt turning left accepts from its left side, turning right accepts from its right side
    if (nc === 1 && dir === DIR_RIGHT[nd]) return nIdx;
    if (nc === 2 && dir === DIR_LEFT[nd]) return nIdx;
    return -1;
  }

  // Does tile `nIdx` have a side-load targeting `lane`?
  function hasSideLoad(nIdx, lane) {
    return lane === 0 ? sideLeft.has(nIdx) : sideRight.has(nIdx);
  }

  // 4. Build TransportLines per lane (0 and 1)
  const lines = [];
  const lineGrid0 = new Int32Array(GRID_SIZE).fill(-1);
  const lineGrid1 = new Int32Array(GRID_SIZE).fill(-1);
  const lineOff0 = new Int32Array(GRID_SIZE);
  const lineOff1 = new Int32Array(GRID_SIZE);

  // Track which tile->lane links break across line boundaries (straight continuation or side-load)
  const straightBreaks = []; // [srcIdx, lane, dstIdx]

  function buildLineFrom(startIdx, lane, visited) {
    const speed = beltSpeedOfKind(world.tileKind[startIdx]);
    const lid = lines.length;
    const L = createTransportLine(lid, lane, 0, speed, 16);
    lines.push(L);

    let cur = startIdx;
    let pos = 0;
    let tileCount = 0;
    while (cur !== -1 && !visited[cur]) {
      visited[cur] = 1;
      const cx = cur % GRID_W, cy = (cur / GRID_W) | 0;
      const ck = world.tileKind[cur];
      const cd = world.tileDir[cur];
      const cc = world.tileCurve[cur];
      const sl = segLen(cur, lane);

      L.segs.push({ idx: cur, x: cx, y: cy, dir: cd, kind: cc, start: pos, len: sl, ug: false, ugEndIdx: -1 });
      if (lane === 0) { lineGrid0[cur] = lid; lineOff0[cur] = pos; }
      else { lineGrid1[cur] = lid; lineOff1[cur] = pos; }
      pos += sl;
      tileCount++;

      // If current tile is a paired ug_in, append virtual underground segment straight to ug_out!
      if (isUgInKind(ck)) {
        const outIdx = world.tileUgPair[cur];
        if (outIdx !== -1 && !visited[outIdx]) {
          const ox = outIdx % GRID_W, oy = (outIdx / GRID_W) | 0;
          const dist = Math.abs(ox - cx) + Math.abs(oy - cy);
          const tunnelLen = (dist - 1) * TILE_LEN;
          if (tunnelLen > 0) {
            L.segs.push({ idx: cur, x: cx, y: cy, dir: cd, kind: 0, start: pos, len: tunnelLen, ug: true, ugEndIdx: outIdx });
            pos += tunnelLen;
          }
          // Continue directly onto ug_out ONLY if ug_out has no side-load on this lane
          if (!hasSideLoad(outIdx, lane) && tileCount < MAX_LINE_TILES) {
            cur = outIdx;
            continue;
          } else {
            straightBreaks.push([cur, lane, outIdx]);
            cur = -1;
            break;
          }
        }
        cur = -1;
        break;
      }

      const next = getNextPrimaryTile(cur);
      if (next === -1) break;
      // Break if next tile has a side-load targeting this lane, or exceeds MAX_LINE_TILES, or closes a loop
      if (hasSideLoad(next, lane) || tileCount >= MAX_LINE_TILES || visited[next]) {
        straightBreaks.push([cur, lane, next]);
        break;
      }
      cur = next;
    }
    L.len = pos;
    L.frontGap = pos;
    L.tailGap = pos;

    // Precompute bounding box for fast viewport culling
    let minX = GRID_W, minY = GRID_H, maxX = -1, maxY = -1;
    for (let s = 0; s < L.segs.length; s++) {
      const sg = L.segs[s];
      if (sg.x < minX) minX = sg.x;
      if (sg.y < minY) minY = sg.y;
      if (sg.x > maxX) maxX = sg.x;
      if (sg.y > maxY) maxY = sg.y;
      if (sg.ug && sg.ugEndIdx !== -1) {
        const ex = sg.ugEndIdx % GRID_W, ey = (sg.ugEndIdx / GRID_W) | 0;
        if (ex < minX) minX = ex;
        if (ey < minY) minY = ey;
        if (ex > maxX) maxX = ex;
        if (ey > maxY) maxY = ey;
      }
    }
    L.minX = minX; L.minY = minY; L.maxX = maxX; L.maxY = maxY;
  }

  for (let lane = 0; lane < 2; lane++) {
    const visited = new Uint8Array(GRID_SIZE);
    const hasPrimaryIn = new Uint8Array(GRID_SIZE);

    for (let i = 0; i < world.beltIds.length; i++) {
      const e = world.entities[world.beltIds[i]];
      if (!e) continue;
      const idx = tileIdx(e.x, e.y);
      const next = getNextPrimaryTile(idx);
      if (next !== -1 && !hasSideLoad(next, lane)) {
        hasPrimaryIn[next] = 1;
      }
    }

    // Pass A: start at true heads (no primary predecessor in same line)
    for (let i = 0; i < world.beltIds.length; i++) {
      const e = world.entities[world.beltIds[i]];
      if (!e) continue;
      const idx = tileIdx(e.x, e.y);
      if (!hasPrimaryIn[idx] && !visited[idx]) {
        buildLineFrom(idx, lane, visited);
      }
    }
    // Pass B: pure belt loops (no head)
    for (let i = 0; i < world.beltIds.length; i++) {
      const e = world.entities[world.beltIds[i]];
      if (!e) continue;
      const idx = tileIdx(e.x, e.y);
      if (!visited[idx]) {
        buildLineFrom(idx, lane, visited);
      }
    }
  }

  world.lines = lines;
  world.tileLine0.set(lineGrid0);
  world.tileLine1.set(lineGrid1);
  world.tileSegOff0.set(lineOff0);
  world.tileSegOff1.set(lineOff1);

  // 5. Wire straight continuation links & build mergeNodes for side-loads
  const mergeByOutLine = new Map(); // outLineId -> { outLineId, toggle, straightLineId, sideLineIds }
  for (const [srcIdx, lane, dstIdx] of straightBreaks) {
    const srcLid = lane === 0 ? lineGrid0[srcIdx] : lineGrid1[srcIdx];
    const dstLid = lane === 0 ? lineGrid0[dstIdx] : lineGrid1[dstIdx];
    if (srcLid === -1 || dstLid === -1 || srcLid === dstLid) continue;
    if (hasSideLoad(dstIdx, lane)) {
      let m = mergeByOutLine.get(dstLid);
      if (!m) {
        m = { outLineId: dstLid, toggle: 0, straightLineId: srcLid, sideLineIds: [] };
        mergeByOutLine.set(dstLid, m);
      } else {
        m.straightLineId = srcLid;
      }
    } else {
      lines[srcLid].nextLineId = dstLid;
    }
  }

  // Side-load entries (both lanes of incoming side belt merge into target's near lane!)
  function registerSideLoad(targetIdx, lane, fromIdx) {
    const dstLid = lane === 0 ? lineGrid0[targetIdx] : lineGrid1[targetIdx];
    if (dstLid === -1) return;
    let m = mergeByOutLine.get(dstLid);
    if (!m) {
      m = { outLineId: dstLid, toggle: 0, straightLineId: -1, sideLineIds: [] };
      mergeByOutLine.set(dstLid, m);
    }
    const f0 = lineGrid0[fromIdx];
    const f1 = lineGrid1[fromIdx];
    if (f0 !== -1 && f0 !== dstLid) m.sideLineIds.push(f0);
    if (f1 !== -1 && f1 !== dstLid) m.sideLineIds.push(f1);
  }
  for (const [targetIdx, fromIdx] of sideLeft) registerSideLoad(targetIdx, 0, fromIdx);
  for (const [targetIdx, fromIdx] of sideRight) registerSideLoad(targetIdx, 1, fromIdx);
  world.mergeNodes = Array.from(mergeByOutLine.values());

  // 6. Wire splitterNodes (2x1 tiles: primary left, secondary right relative to dir)
  const splitterNodes = [];
  for (let i = 0; i < world.splitterIds.length; i++) {
    const e = world.entities[world.splitterIds[i]];
    if (!e) continue;
    const dir = e.dir;
    const rd = DIR_RIGHT[dir];
    const xL = e.x, yL = e.y;
    const xR = e.x + DX[rd], yR = e.y + DY[rd];

    const getInLine = (x, y, lane) => {
      const ix = x - DX[dir], iy = y - DY[dir];
      if (!inBounds(ix, iy)) return -1;
      const idx = tileIdx(ix, iy);
      if (world.tileDir[idx] !== dir || !isSurfaceOutBelt(world, idx)) return -1;
      return lane === 0 ? lineGrid0[idx] : lineGrid1[idx];
    };
    const getOutLine = (x, y, lane) => {
      const ox = x + DX[dir], oy = y + DY[dir];
      if (!inBounds(ox, oy)) return -1;
      const idx = tileIdx(ox, oy);
      if (!isSurfaceInBelt(world, idx)) return -1;
      const nd = world.tileDir[idx];
      if (nd !== dir) return -1;
      return lane === 0 ? lineGrid0[idx] : lineGrid1[idx];
    };
    splitterNodes.push({
      eid: e.id,
      inL0: getInLine(xL, yL, 0), inL1: getInLine(xL, yL, 1),
      inR0: getInLine(xR, yR, 0), inR1: getInLine(xR, yR, 1),
      outL0: getOutLine(xL, yL, 0), outL1: getOutLine(xL, yL, 1),
      outR0: getOutLine(xR, yR, 0), outR1: getOutLine(xR, yR, 1),
    });
  }
  world.splitterNodes = splitterNodes;

  // 7. Compute downstream-first topological execution order across ALL lines (cycles handled cleanly)
  const n = lines.length;
  const order = [];
  const state = new Uint8Array(n); // 0=unvisited, 1=visiting, 2=done
  const adj = new Array(n);
  for (let i = 0; i < n; i++) adj[i] = [];
  for (let i = 0; i < n; i++) {
    if (lines[i].nextLineId !== -1) adj[i].push(lines[i].nextLineId);
  }
  for (const m of world.mergeNodes) {
    if (m.straightLineId !== -1) adj[m.straightLineId].push(m.outLineId);
    for (const sId of m.sideLineIds) adj[sId].push(m.outLineId);
  }
  for (const s of splitterNodes) {
    const ins = [s.inL0, s.inL1, s.inR0, s.inR1];
    const outs = [s.outL0, s.outL1, s.outR0, s.outR1];
    for (const il of ins) {
      if (il === -1) continue;
      for (const ol of outs) if (ol !== -1) adj[il].push(ol);
    }
  }
  // Iterative post-order DFS -> pushes downstream lines FIRST!
  for (let i = 0; i < n; i++) {
    if (state[i] !== 0) continue;
    const stack = [[i, 0]];
    state[i] = 1;
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const u = top[0];
      const kids = adj[u];
      if (top[1] < kids.length) {
        const v = kids[top[1]++];
        if (state[v] === 0) {
          state[v] = 1;
          stack.push([v, 0]);
        }
      } else {
        stack.pop();
        state[u] = 2;
        order.push(u);
      }
    }
  }
  world.lineOrder = order;

  // 8. Re-place all saved items onto their new lines preserving order (no overlap, salvage if tile gone!)
  if (savedTileItems.size > 0) {
    // Re-insert from front to back so closer items settle neatly
    for (const [key, arr] of savedTileItems) {
      const isUg = key < 0;
      const decoded = isUg ? (-key - 1) : key;
      const idx = (decoded / 2) | 0;
      const lane = decoded & 1;
      const lid = lane === 0 ? lineGrid0[idx] : lineGrid1[idx];
      const L = lid !== -1 ? lines[lid] : null;
      let targetSeg = null;
      if (L) {
        for (let s = 0; s < L.segs.length; s++) {
          if (L.segs[s].idx === idx && L.segs[s].ug === isUg) { targetSeg = L.segs[s]; break; }
        }
      }
      // Sort descending by offset (frontmost first)
      arr.sort((a, b) => b.off - a.off);
      for (const rec of arr) {
        let placed = false;
        if (L && targetSeg) {
          const desired = targetSeg.start + Math.min(targetSeg.len - (ITEM_LEN >> 1), Math.max(ITEM_LEN >> 1, rec.off));
          placed = tryInsertItemInRange(L, rec.itemId, Math.max(targetSeg.start, desired - 4), Math.min(targetSeg.start + targetSeg.len, desired + 4));
          if (!placed) placed = tryInsertItemInRange(L, rec.itemId, targetSeg.start, targetSeg.start + targetSeg.len);
        }
        if (!placed) {
          // Salvage safely to player inventory so ZERO items ever vanish!
          world.playerInv[rec.itemId] = (world.playerInv[rec.itemId] || 0) + 1;
          world.salvageCount += 1;
        }
      }
    }
  }

  world.beltDirty = false;
}

// Single deterministic belt tick (O(numLines + numMerges + numSplitters))
function tickBelts(world) {
  const lines = world.lines;
  const order = world.lineOrder;
  const n = order.length;

  // Pass 1: advance every line (downstream-first)
  for (let i = 0; i < n; i++) {
    const L = lines[order[i]];
    if (L.count > 0) advanceLine(L, L.speed);
    else { L.lastMoveBudget = 0; L.stalled = false; }
  }

  // Pass 2: straight line-to-line continuations (downstream-first)
  for (let i = 0; i < n; i++) {
    const L = lines[order[i]];
    if (L.nextLineId !== -1 && L.count > 0 && L.frontGap === 0) {
      transferLineToLine(L, lines[L.nextLineId]);
    }
  }

  // Pass 3: side-load / merge nodes (straight-through priority, then alternating side lanes)
  const merges = world.mergeNodes;
  for (let i = 0; i < merges.length; i++) {
    const m = merges[i];
    const out = lines[m.outLineId];
    if (out.tailGap < ITEM_LEN) continue;
    // Straight-through always gets first crack!
    if (m.straightLineId !== -1) {
      if (transferLineToLine(lines[m.straightLineId], out)) continue;
    }
    const sides = m.sideLineIds;
    const sc = sides.length;
    if (sc === 0) continue;
    for (let k = 0; k < sc; k++) {
      const idx = (m.toggle + k) % sc;
      if (transferLineToLine(lines[sides[idx]], out)) {
        m.toggle = (idx + 1) % sc;
        break;
      }
    }
  }

  // Pass 4: splitter nodes (independent per-lane round-robin 50/50 + overflow fallback + priority!)
  const splitters = world.splitterNodes;
  for (let i = 0; i < splitters.length; i++) {
    const s = splitters[i];
    const ent = world.entities[s.eid];
    if (!ent) continue;
    const pri = ent.splitPriority; // 0=balanced, 1=left priority, 2=right priority

    // Lane 0
    _tickSplitterLane(lines, ent, s.inL0, s.inR0, s.outL0, s.outR0, pri, 0);
    // Lane 1
    _tickSplitterLane(lines, ent, s.inL1, s.inR1, s.outL1, s.outR1, pri, 1);
  }
}

function _tickSplitterLane(lines, ent, inLId, inRId, outLId, outRId, pri, lane) {
  const in0 = inLId !== -1 ? lines[inLId] : null;
  const in1 = inRId !== -1 ? lines[inRId] : null;
  const out0 = outLId !== -1 ? lines[outLId] : null;
  const out1 = outRId !== -1 ? lines[outRId] : null;
  const ins = [in0, in1];
  const outs = [out0, out1];

  // Attempt up to 2 transfers per lane per tick (so 2 full inputs -> 2 open outputs = 30/s!)
  for (let attempt = 0; attempt < 2; attempt++) {
    const nextIn = lane === 0 ? ent.splitNextIn0 : ent.splitNextIn1;
    const nextOut = lane === 0 ? ent.splitNextOut0 : ent.splitNextOut1;

    // Pick ready input (alternating)
    let chosenIn = -1;
    if (ins[nextIn] && ins[nextIn].count > 0 && ins[nextIn].frontGap === 0) chosenIn = nextIn;
    else if (ins[1 - nextIn] && ins[1 - nextIn].count > 0 && ins[1 - nextIn].frontGap === 0) chosenIn = 1 - nextIn;
    if (chosenIn === -1) break;

    // Pick open output (priority or alternating)
    let chosenOut = -1;
    if (pri === 1) {
      if (outs[0] && outs[0].tailGap >= ITEM_LEN) chosenOut = 0;
      else if (outs[1] && outs[1].tailGap >= ITEM_LEN) chosenOut = 1;
    } else if (pri === 2) {
      if (outs[1] && outs[1].tailGap >= ITEM_LEN) chosenOut = 1;
      else if (outs[0] && outs[0].tailGap >= ITEM_LEN) chosenOut = 0;
    } else {
      if (outs[nextOut] && outs[nextOut].tailGap >= ITEM_LEN) chosenOut = nextOut;
      else if (outs[1 - nextOut] && outs[1 - nextOut].tailGap >= ITEM_LEN) chosenOut = 1 - nextOut;
    }
    if (chosenOut === -1) break;

    transferLineToLine(ins[chosenIn], outs[chosenOut]);
    if (lane === 0) {
      ent.splitNextIn0 = 1 - chosenIn;
      ent.splitNextOut0 = 1 - chosenOut;
    } else {
      ent.splitNextIn1 = 1 - chosenIn;
      ent.splitNextOut1 = 1 - chosenOut;
    }
  }
}

// Compute exact world (x, y) coordinates of an item on a belt segment (zero allocation output via out array)
function computeItemWorldPos(seg, localOff, lane, outXY) {
  const f = seg.len > 0 ? Math.max(0, Math.min(1, localOff / seg.len)) : 0.5;
  const dir = seg.dir;
  const fx = DX[dir], fy = DY[dir];
  const rd = DIR_RIGHT[dir];
  const rx = DX[rd], ry = DY[rd];

  let lx, ly;
  if (seg.kind === 1) {
    // curveL: corner at (-0.5, +0.5)
    const r = lane === 0 ? 0.25 : 0.75;
    const a = -Math.PI * 0.5 + f * (Math.PI * 0.5);
    lx = -0.5 + r * Math.cos(a);
    ly = 0.5 + r * Math.sin(a);
  } else if (seg.kind === 2) {
    // curveR: corner at (+0.5, +0.5)
    const r = lane === 0 ? 0.75 : 0.25;
    const a = -Math.PI * 0.5 - f * (Math.PI * 0.5);
    lx = 0.5 + r * Math.cos(a);
    ly = 0.5 + r * Math.sin(a);
  } else {
    // straight or merge
    lx = lane === 0 ? -0.25 : 0.25;
    ly = -0.5 + f;
  }

  outXY[0] = seg.x + 0.5 + ly * fx + lx * rx;
  outXY[1] = seg.y + 0.5 + ly * fy + lx * ry;
}

// Count total items sitting on all TransportLines (exact!)
function countItemsOnBelts(world) {
  let s = 0;
  const lines = world.lines;
  for (let i = 0; i < lines.length; i++) s += lines[i].count;
  return s;
}

// Full integrity check of every TransportLine (used by ?verify=1)
function auditBeltIntegrity(world) {
  let overlaps = 0;
  let lengthErrors = 0;
  let totalItems = 0;
  for (let i = 0; i < world.lines.length; i++) {
    const L = world.lines[i];
    if (L.frontGap < 0 || L.tailGap < 0) overlaps++;
    if (L.count === 0) {
      if (L.frontGap !== L.len || L.tailGap !== L.len) lengthErrors++;
      continue;
    }
    let gapSum = 0;
    for (let k = 1; k < L.count; k++) {
      const p = (L.head + k) % L.cap;
      if (L.gaps[p] < 0) overlaps++;
      gapSum += L.gaps[p];
    }
    const total = L.frontGap + L.count * ITEM_LEN + gapSum + L.tailGap;
    if (total !== L.len) lengthErrors++;
    totalItems += L.count;
  }
  return { overlaps, lengthErrors, totalItems };
}
