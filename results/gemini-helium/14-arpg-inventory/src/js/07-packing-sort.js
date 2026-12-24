(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});
  const { RARITIES } = KILN.const;

  function computeGridMetrics(cols, rows, placements, items) {
    const matrix = Array.from({ length: rows }, () => Array(cols).fill(null));
    let used = 0;
    for (const p of placements) {
      const it = items[p.itemId];
      if (!it) continue;
      const w = it.rotated ? it.h : it.w;
      const h = it.rotated ? it.w : it.h;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          if (p.y + dy < rows && p.x + dx < cols) {
            matrix[p.y + dy][p.x + dx] = it.id;
            used++;
          }
        }
      }
    }

    // Measure largest connected empty pocket (4-neighbor BFS)
    const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
    let largestPocket = 0;
    let pocketCount = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (matrix[y][x] || seen[y][x]) continue;
        pocketCount++;
        const queue = [[x, y]];
        seen[y][x] = true;
        let size = 0;
        while (queue.length) {
          const [cx, cy] = queue.shift();
          size++;
          for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
            if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !matrix[ny][nx] && !seen[ny][nx]) {
              seen[ny][nx] = true;
              queue.push([nx, ny]);
            }
          }
        }
        if (size > largestPocket) largestPocket = size;
      }
    }

    // Count isolated 1x1 holes (surrounded or unusable)
    let isolatedGaps = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (matrix[y][x]) continue;
        const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(
          ([nx, ny]) => nx >= 0 && ny >= 0 && nx < cols && ny < rows && !matrix[ny][nx]
        );
        if (neighbors.length === 0) isolatedGaps++;
      }
    }

    // Compute largest free rectangular area (histogram)
    let maxRect = 0;
    const heights = Array(cols).fill(0);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        heights[x] = matrix[y][x] ? 0 : heights[x] + 1;
      }
      for (let x = 0; x < cols; x++) {
        let minH = heights[x];
        for (let k = x; k < cols && minH > 0; k++) {
          minH = Math.min(minH, heights[k]);
          maxRect = Math.max(maxRect, minH * (k - x + 1));
        }
      }
    }

    const total = cols * rows;
    const empty = total - used;
    const cohesion = empty > 0 ? Math.round((largestPocket / empty) * 100) : 100;
    return { total, used, empty, largestPocket, pocketCount, isolatedGaps, maxRect, cohesion };
  }

  function packMaxRects(cols, rows, orderedItems, allowRotate) {
    let freeRects = [{ x: 0, y: 0, w: cols, h: rows }];
    const placements = [];

    function findBestNode(item) {
      let best = null;
      const orients = allowRotate && item.w !== item.h
        ? [{ w: item.w, h: item.h, rotated: false }, { w: item.h, h: item.w, rotated: true }]
        : [{ w: item.w, h: item.h, rotated: Boolean(item.rotated && !allowRotate) }];

      for (const r of freeRects) {
        for (const o of orients) {
          if (o.w <= r.w && o.h <= r.h) {
            // Bias slightly toward left-packing (lower x), then top (lower y), then tightest fit!
            const shortSide = Math.min(r.w - o.w, r.h - o.h);
            const longSide = Math.max(r.w - o.w, r.h - o.h);
            const score = shortSide * 4 + longSide * 1 + r.x * 12 + r.y * 2;
            if (!best || score < best.score) {
              best = { x: r.x, y: r.y, w: o.w, h: o.h, rotated: o.rotated, score };
            }
          }
        }
      }
      return best;
    }

    function splitFree(placed) {
      const next = [];
      for (const r of freeRects) {
        if (placed.x >= r.x + r.w || placed.x + placed.w <= r.x || placed.y >= r.y + r.h || placed.y + placed.h <= r.y) {
          next.push(r);
          continue;
        }
        if (placed.x > r.x) next.push({ x: r.x, y: r.y, w: placed.x - r.x, h: r.h });
        if (placed.x + placed.w < r.x + r.w) next.push({ x: placed.x + placed.w, y: r.y, w: r.x + r.w - (placed.x + placed.w), h: r.h });
        if (placed.y > r.y) next.push({ x: r.x, y: r.y, w: r.w, h: placed.y - r.y });
        if (placed.y + placed.h < r.y + r.h) next.push({ x: r.x, y: placed.y + placed.h, w: r.w, h: r.y + r.h - (placed.y + placed.h) });
      }
      // Prune contained rects
      const pruned = [];
      for (let i = 0; i < next.length; i++) {
        let contained = false;
        const a = next[i];
        for (let j = 0; j < next.length; j++) {
          if (i === j) continue;
          const b = next[j];
          if (a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h) {
            contained = true;
            break;
          }
        }
        if (!contained) pruned.push(a);
      }
      freeRects = pruned;
    }

    for (const item of orderedItems) {
      const node = findBestNode(item);
      if (!node) return null;
      placements.push({ itemId: item.id, x: node.x, y: node.y, rotated: node.rotated });
      splitFree(node);
    }
    return placements;
  }

  function categoryRank(it) {
    if (it.isGem) return 5;
    if (it.category === 'weapon') return 0;
    if (it.category === 'offhand') return 1;
    if (it.category === 'armor') return 2;
    if (it.category === 'jewelry') return 3;
    return 4;
  }

  function computeOptimalPack(cols, rows, currentPlacements, items, mode = 'compact') {
    const list = currentPlacements.map((p) => items[p.itemId]).filter(Boolean);
    const before = computeGridMetrics(cols, rows, currentPlacements, items);

    const strategies = [
      (a, b) => (b.w * b.h - a.w * a.h) || (Math.max(b.w, b.h) - Math.max(a.w, a.h)) || (RARITIES[b.rarity].rank - RARITIES[a.rarity].rank),
      (a, b) => (Math.max(b.w, b.h) - Math.max(a.w, a.h)) || (b.w * b.h - a.w * a.h) || (categoryRank(a) - categoryRank(b)),
      (a, b) => (categoryRank(a) - categoryRank(b)) || (b.w * b.h - a.w * a.h) || (RARITIES[b.rarity].rank - RARITIES[a.rarity].rank),
      (a, b) => (RARITIES[b.rarity].rank - RARITIES[a.rarity].rank) || (b.w * b.h - a.w * a.h),
    ];

    const chosenStrategies =
      mode === 'rarity' ? [strategies[3], strategies[0]]
        : mode === 'type' ? [strategies[2], strategies[0]]
          : strategies;

    let bestResult = null;
    for (const cmp of chosenStrategies) {
      const sorted = [...list].sort(cmp);
      for (const allowRot of [true, false]) {
        const res = packMaxRects(cols, rows, sorted, allowRot);
        if (!res) continue;
        // Temp item view to score cohesion & maxRect without mutating originals
        const tempItems = {};
        for (const p of res) tempItems[p.itemId] = { ...items[p.itemId], rotated: p.rotated };
        const metrics = computeGridMetrics(cols, rows, res, tempItems);
        const packScore = metrics.maxRect * 5 + metrics.largestPocket * 4 - metrics.pocketCount * 18 - metrics.isolatedGaps * 30;
        if (!bestResult || packScore > bestResult.score) {
          bestResult = { placements: res, metrics, score: packScore };
        }
        if (mode !== 'compact') break;
      }
      if (mode !== 'compact' && bestResult) break;
    }

    if (!bestResult) {
      return { ok: false, before, after: before, placements: currentPlacements, movedIds: [] };
    }

    const oldMap = new Map(currentPlacements.map((p) => [p.itemId, { x: p.x, y: p.y, rotated: Boolean(items[p.itemId]?.rotated) }]));
    const movedIds = [];
    for (const p of bestResult.placements) {
      const prev = oldMap.get(p.itemId);
      if (!prev || prev.x !== p.x || prev.y !== p.y || prev.rotated !== p.rotated) {
        movedIds.push(p.itemId);
      }
    }

    return {
      ok: true,
      before,
      after: bestResult.metrics,
      placements: bestResult.placements,
      movedIds,
    };
  }

  KILN.pack = {
    computeGridMetrics,
    computeOptimalPack,
  };
})(window);
