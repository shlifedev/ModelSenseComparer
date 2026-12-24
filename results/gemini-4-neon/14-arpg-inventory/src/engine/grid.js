// 2D Grid Inventory Engine: Occupancy, Placement Preview, 1-to-1 Swap,
// Gem Socketing, Multi-Item Bundle Placement, and MaxRects Auto-Sort Packing.

import { RARITIES } from '../data/world.js';

export function getItemDims(item, rotatedOverride = null) {
  const rot = rotatedOverride !== null ? rotatedOverride : Boolean(item.rotated);
  return {
    w: rot ? item.h : item.w,
    h: rot ? item.w : item.h,
  };
}

export function buildOccupancy(items, cols, rows, ignoreIds = new Set()) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (const item of items) {
    if (ignoreIds.has(item.id)) continue;
    const { w, h } = getItemDims(item);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cx = item.x + dx;
        const cy = item.y + dy;
        if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
          grid[cy][cx] = item;
        }
      }
    }
  }
  return grid;
}

export function canSocketGemInto(gemItem, targetItem) {
  if (!gemItem || gemItem.kind !== 'gem') return false;
  if (!targetItem || targetItem.kind !== 'equipment') return false;
  return (targetItem.sockets || 0) > (targetItem.gems?.length || 0);
}

// Evaluate placing a single item at (x, y) in a grid
export function evaluateSinglePlacement(items, cols, rows, item, x, y, ignoreIds = new Set()) {
  const { w, h } = getItemDims(item);

  // Clamp check
  if (x < 0 || y < 0 || x + w > cols || y + h > rows) {
    return { status: 'invalid', x, y, w, h, overlapped: [], reason: '격자 범위를 벗어났어요' };
  }

  const grid = buildOccupancy(items, cols, rows, ignoreIds);
  const overlappedMap = new Map();
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const occupant = grid[y + dy][x + dx];
      if (occupant) overlappedMap.set(occupant.id, occupant);
    }
  }
  const overlapped = Array.from(overlappedMap.values());

  if (overlapped.length === 0) {
    return { status: 'place', x, y, w, h, overlapped: [] };
  }

  if (overlapped.length === 1) {
    const target = overlapped[0];
    // Gem onto socketed equipment -> socket action!
    if (canSocketGemInto(item, target)) {
      return { status: 'socket', x, y, w, h, overlapped, targetItem: target };
    }
    return { status: 'swap', x, y, w, h, overlapped, targetItem: target };
  }

  return { status: 'invalid', x, y, w, h, overlapped, reason: '두 개 이상 겹쳐 놓을 수 없어요' };
}

// Find first available slot in grid (tries natural orientation, then rotated if allowed)
export function findFirstFit(items, cols, rows, item, allowRotate = true, ignoreIds = new Set()) {
  const grid = buildOccupancy(items, cols, rows, ignoreIds);
  const orientations = allowRotate && item.w !== item.h
    ? [Boolean(item.rotated), !Boolean(item.rotated)]
    : [Boolean(item.rotated)];

  for (const rot of orientations) {
    const { w, h } = getItemDims(item, rot);
    for (let y = 0; y <= rows - h; y++) {
      for (let x = 0; x <= cols - w; x++) {
        let free = true;
        for (let dy = 0; dy < h && free; dy++) {
          for (let dx = 0; dx < w; dx++) {
            if (grid[y + dy][x + dx]) {
              free = false;
              break;
            }
          }
        }
        if (free) return { x, y, rotated: rot, w, h };
      }
    }
  }
  return null;
}

// Plan placements for a multi-item carried bundle anchored near (anchorX, anchorY)
export function planBundlePlacement(items, cols, rows, bundleItems, anchorX, anchorY) {
  const grid = buildOccupancy(items, cols, rows);
  const placements = [];
  let allFit = true;

  // Candidate cells ordered by Manhattan distance from anchor (slightly favoring reading order)
  const candidates = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dist = Math.abs(x - anchorX) + Math.abs(y - anchorY) * 1.15;
      candidates.push({ x, y, dist });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x);

  // Place larger items in the bundle first so they pack reliably
  const orderedBundle = [...bundleItems].sort((a, b) => (b.w * b.h) - (a.w * a.h));

  for (const item of orderedBundle) {
    let placed = null;
    const rots = item.w !== item.h ? [Boolean(item.rotated), !Boolean(item.rotated)] : [Boolean(item.rotated)];

    for (const cand of candidates) {
      for (const rot of rots) {
        const { w, h } = getItemDims(item, rot);
        if (cand.x + w > cols || cand.y + h > rows) continue;
        let ok = true;
        for (let dy = 0; dy < h && ok; dy++) {
          for (let dx = 0; dx < w; dx++) {
            if (grid[cand.y + dy][cand.x + dx]) {
              ok = false;
              break;
            }
          }
        }
        if (ok) {
          placed = { item, x: cand.x, y: cand.y, rotated: rot, w, h };
          for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
              grid[cand.y + dy][cand.x + dx] = item;
            }
          }
          break;
        }
      }
      if (placed) break;
    }

    if (placed) {
      placements.push(placed);
    } else {
      allFit = false;
    }
  }

  return {
    status: allFit ? 'place-bundle' : 'invalid',
    allFit,
    placements,
    missingCount: bundleItems.length - placements.length,
  };
}

// Compute largest contiguous empty rectangular area (for Auto-Sort quality reporting)
export function measureFreeSpaceQuality(items, cols, rows) {
  const grid = buildOccupancy(items, cols, rows);
  let emptyCells = 0;
  const heights = Array(cols).fill(0);
  let maxRectArea = 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!grid[y][x]) {
        emptyCells++;
        heights[x] += 1;
      } else {
        heights[x] = 0;
      }
    }
    // Largest rectangle in histogram
    for (let x = 0; x < cols; x++) {
      let minH = heights[x];
      for (let x2 = x; x2 < cols && heights[x2] > 0; x2++) {
        minH = Math.min(minH, heights[x2]);
        maxRectArea = Math.max(maxRectArea, minH * (x2 - x + 1));
      }
    }
  }

  // Count completely empty trailing columns on the right
  let freeRightCols = 0;
  for (let x = cols - 1; x >= 0; x--) {
    let colEmpty = true;
    for (let y = 0; y < rows; y++) {
      if (grid[y][x]) { colEmpty = false; break; }
    }
    if (colEmpty) freeRightCols++;
    else break;
  }

  return { emptyCells, maxRectArea, freeRightCols };
}

// MaxRects-inspired Compact Auto-Sort Packer
// Minimizes fragmented gaps by trying multiple packing orders & optional rotations,
// selecting the layout with the largest contiguous free rectangle + fewest holes!
export function computeAutoSortLayout(items, cols, rows, sortMode = 'compact') {
  if (items.length === 0) {
    return { positions: [], beforeQuality: measureFreeSpaceQuality(items, cols, rows), afterQuality: measureFreeSpaceQuality(items, cols, rows), movedCount: 0 };
  }

  const beforeQuality = measureFreeSpaceQuality(items, cols, rows);

  const categoryRank = (it) => {
    if (it.kind === 'gem') return 4;
    if (it.category === 'weapon') return 0;
    if (it.category === 'armor') return 1;
    if (it.category === 'jewelry') return 2;
    return 3;
  };

  // Generate candidate item orders and pick the tightest packing
  const baseOrderers = [
    // Strategy 1: Area desc -> Height desc -> Category -> Rarity desc
    (a, b) => (b.w * b.h) - (a.w * a.h) || Math.max(b.w, b.h) - Math.max(a.w, a.h) || categoryRank(a) - categoryRank(b) || RARITIES[b.rarity].rank - RARITIES[a.rarity].rank || a.name.localeCompare(b.name),
    // Strategy 2: Max side desc -> Area desc -> Rarity desc
    (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || (b.w * b.h) - (a.w * a.h) || RARITIES[b.rarity].rank - RARITIES[a.rarity].rank,
    // Strategy 3: Rarity & Category grouped (still area-first within height classes)
    (a, b) => (b.w * b.h) - (a.w * a.h) || RARITIES[b.rarity].rank - RARITIES[a.rarity].rank || categoryRank(a) - categoryRank(b),
  ];

  const runPack = (ordered, preferColMajor) => {
    const grid = Array.from({ length: rows }, () => Array(cols).fill(false));
    const placed = [];

    for (const item of ordered) {
      let best = null;
      // Prefer natural upright orientation first, allow rotation to eliminate gaps
      const rots = item.w !== item.h ? [false, true] : [false];

      for (const rot of rots) {
        const w = rot ? item.h : item.w;
        const h = rot ? item.w : item.h;

        for (let y = 0; y <= rows - h; y++) {
          for (let x = 0; x <= cols - w; x++) {
            let fits = true;
            for (let dy = 0; dy < h && fits; dy++) {
              for (let dx = 0; dx < w; dx++) {
                if (grid[y + dy][x + dx]) { fits = false; break; }
              }
            }
            if (!fits) continue;

            // Compute perimeter contact score (touching walls or already-placed items reduces holes!)
            let contacts = 0;
            for (let dx = 0; dx < w; dx++) {
              if (y === 0 || grid[y - 1][x + dx]) contacts++;
              if (y + h === rows || grid[y + h][x + dx]) contacts++;
            }
            for (let dy = 0; dy < h; dy++) {
              if (x === 0 || grid[y + dy][x - 1]) contacts++;
              if (x + w === cols || grid[y + dy][x + w]) contacts++;
            }

            // Score: pack tightly toward left (column-major) to leave a big open right-side staging block!
            const rightEdge = x + w;
            const bottomEdge = y + h;
            const score = preferColMajor
              ? rightEdge * 100 + x * 24 + y * 5 - contacts * 9 + (rot ? 4 : 0)
              : bottomEdge * 90 + y * 22 + x * 6 - contacts * 9 + (rot ? 4 : 0);

            if (!best || score < best.score) {
              best = { id: item.id, item, x, y, rotated: rot, w, h, score };
            }
          }
        }
      }

      if (!best) return null; // failed to fit all
      for (let dy = 0; dy < best.h; dy++) {
        for (let dx = 0; dx < best.w; dx++) {
          grid[best.y + dy][best.x + dx] = true;
        }
      }
      placed.push(best);
    }

    // Score resulting layout quality
    const simulated = placed.map(p => ({ ...p.item, x: p.x, y: p.y, rotated: p.rotated }));
    const quality = measureFreeSpaceQuality(simulated, cols, rows);
    const rotPenalty = placed.reduce((acc, p) => acc + (p.rotated ? 1 : 0), 0);
    const overall = quality.maxRectArea * 10 + quality.freeRightCols * 18 - rotPenalty * 2;
    return { placed, quality, overall };
  };

  let winner = null;
  const orderers = sortMode === 'rarity' ? [baseOrderers[2], baseOrderers[0]] : baseOrderers;
  for (const cmp of orderers) {
    const ordered = [...items].sort(cmp);
    for (const colMajor of [true, false]) {
      const res = runPack(ordered, colMajor);
      if (res && (!winner || res.overall > winner.overall)) {
        winner = res;
      }
    }
  }

  if (!winner) {
    return { positions: [], beforeQuality, afterQuality: beforeQuality, movedCount: 0 };
  }

  let movedCount = 0;
  const positions = winner.placed.map(p => {
    const changed = p.x !== p.item.x || p.y !== p.item.y || p.rotated !== Boolean(p.item.rotated);
    if (changed) movedCount++;
    return { id: p.id, x: p.x, y: p.y, rotated: p.rotated, fromX: p.item.x, fromY: p.item.y };
  });

  return {
    positions,
    beforeQuality,
    afterQuality: winner.quality,
    movedCount,
  };
}
