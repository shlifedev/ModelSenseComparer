// Custom Binned-SAH BVH builder producing GPU-ready flat DFS pre-order textures
// (plus exact JS traversal helper for verification cross-checks).

const NUM_BINS = 16;
const MAX_LEAF_SIZE = 4;
const SAH_TRAVERSAL_COST = 1.0;
const SAH_INTERSECT_COST = 1.5;

function aabbSurfaceArea(minX, minY, minZ, maxX, maxY, maxZ) {
  const dx = maxX - minX;
  const dy = maxY - minY;
  const dz = maxZ - minZ;
  if (dx < 0 || dy < 0 || dz < 0) return 0;
  return 2.0 * (dx * dy + dy * dz + dz * dx);
}

/**
 * Build a flat SAH BVH from indexed triangle mesh.
 * @param {Float32Array} positions - xyz per vertex
 * @param {Uint32Array} indices - 3 vertex indices per triangle
 * @returns {{
 *   triOrder: Uint32Array,
 *   nodeTexA: Float32Array, // RGBA32F: (minX, minY, minZ, maxX)
 *   nodeTexB: Float32Array, // RGBA32F: (maxY, maxZ, meta0, meta1)
 *   nodeCount: number,
 *   maxDepth: number,
 *   triCount: number,
 *   bounds: { min: number[], max: number[] },
 * }}
 */
export function buildBVH(positions, indices) {
  const triCount = (indices.length / 3) | 0;
  if (triCount === 0) {
    return {
      triOrder: new Uint32Array(0),
      nodeTexA: new Float32Array(4),
      nodeTexB: new Float32Array(4),
      nodeCount: 0,
      maxDepth: 0,
      triCount: 0,
      bounds: { min: [0, 0, 0], max: [0, 0, 0] },
    };
  }

  // Per-triangle bounding boxes & centroids
  const triMinX = new Float32Array(triCount);
  const triMinY = new Float32Array(triCount);
  const triMinZ = new Float32Array(triCount);
  const triMaxX = new Float32Array(triCount);
  const triMaxY = new Float32Array(triCount);
  const triMaxZ = new Float32Array(triCount);
  const triCenX = new Float32Array(triCount);
  const triCenY = new Float32Array(triCount);
  const triCenZ = new Float32Array(triCount);
  const triOrder = new Uint32Array(triCount);

  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3] * 3;
    const i1 = indices[t * 3 + 1] * 3;
    const i2 = indices[t * 3 + 2] * 3;
    const x0 = positions[i0], y0 = positions[i0 + 1], z0 = positions[i0 + 2];
    const x1 = positions[i1], y1 = positions[i1 + 1], z1 = positions[i1 + 2];
    const x2 = positions[i2], y2 = positions[i2 + 1], z2 = positions[i2 + 2];

    const mnx = Math.min(x0, x1, x2);
    const mny = Math.min(y0, y1, y2);
    const mnz = Math.min(z0, z1, z2);
    const mxx = Math.max(x0, x1, x2);
    const mxy = Math.max(y0, y1, y2);
    const mxz = Math.max(z0, z1, z2);

    triMinX[t] = mnx; triMinY[t] = mny; triMinZ[t] = mnz;
    triMaxX[t] = mxx; triMaxY[t] = mxy; triMaxZ[t] = mxz;
    triCenX[t] = 0.5 * (mnx + mxx);
    triCenY[t] = 0.5 * (mny + mxy);
    triCenZ[t] = 0.5 * (mnz + mxz);
    triOrder[t] = t;
  }

  // Max nodes <= 2 * triCount
  const maxNodes = Math.max(16, triCount * 2);
  let nodeMinX = new Float32Array(maxNodes);
  let nodeMinY = new Float32Array(maxNodes);
  let nodeMinZ = new Float32Array(maxNodes);
  let nodeMaxX = new Float32Array(maxNodes);
  let nodeMaxY = new Float32Array(maxNodes);
  let nodeMaxZ = new Float32Array(maxNodes);
  let nodeMeta0 = new Int32Array(maxNodes); // leaf: firstTri, internal: rightChildIdx
  let nodeMeta1 = new Int32Array(maxNodes); // leaf: triCount (>0), internal: 0
  let nodeCount = 0;
  let maxDepth = 0;

  // Reusable bin scratch buffers
  const binCount = new Int32Array(NUM_BINS);
  const binMinX = new Float32Array(NUM_BINS);
  const binMinY = new Float32Array(NUM_BINS);
  const binMinZ = new Float32Array(NUM_BINS);
  const binMaxX = new Float32Array(NUM_BINS);
  const binMaxY = new Float32Array(NUM_BINS);
  const binMaxZ = new Float32Array(NUM_BINS);

  const leftArea = new Float32Array(NUM_BINS - 1);
  const leftCount = new Int32Array(NUM_BINS - 1);
  const rightArea = new Float32Array(NUM_BINS - 1);
  const rightCount = new Int32Array(NUM_BINS - 1);

  // Explicit iterative stack to guarantee zero call-stack overflow on deep meshes
  const stackStart = new Int32Array(128);
  const stackCount = new Int32Array(128);
  const stackDepth = new Int32Array(128);
  const stackParent = new Int32Array(128);
  const stackIsRight = new Uint8Array(128);
  let sp = 0;

  // Root task
  stackStart[sp] = 0;
  stackCount[sp] = triCount;
  stackDepth[sp] = 0;
  stackParent[sp] = -1;
  stackIsRight[sp] = 0;
  sp++;

  while (sp > 0) {
    sp--;
    const start = stackStart[sp];
    const count = stackCount[sp];
    const depth = stackDepth[sp];
    const parent = stackParent[sp];
    const isRight = stackIsRight[sp];

    const idx = nodeCount++;
    if (depth > maxDepth) maxDepth = depth;
    if (parent >= 0 && isRight) {
      nodeMeta0[parent] = idx;
    }

    // Compute node bounds & centroid bounds
    let bMinX = Infinity, bMinY = Infinity, bMinZ = Infinity;
    let bMaxX = -Infinity, bMaxY = -Infinity, bMaxZ = -Infinity;
    let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity;
    let cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity;

    const end = start + count;
    for (let i = start; i < end; i++) {
      const t = triOrder[i];
      if (triMinX[t] < bMinX) bMinX = triMinX[t];
      if (triMinY[t] < bMinY) bMinY = triMinY[t];
      if (triMinZ[t] < bMinZ) bMinZ = triMinZ[t];
      if (triMaxX[t] > bMaxX) bMaxX = triMaxX[t];
      if (triMaxY[t] > bMaxY) bMaxY = triMaxY[t];
      if (triMaxZ[t] > bMaxZ) bMaxZ = triMaxZ[t];

      const cx = triCenX[t], cy = triCenY[t], cz = triCenZ[t];
      if (cx < cMinX) cMinX = cx;
      if (cy < cMinY) cMinY = cy;
      if (cz < cMinZ) cMinZ = cz;
      if (cx > cMaxX) cMaxX = cx;
      if (cy > cMaxY) cMaxY = cy;
      if (cz > cMaxZ) cMaxZ = cz;
    }

    // Tiny epsilon expansion avoids degenerate zero-thickness slab misses in float32
    const eps = 1e-6;
    nodeMinX[idx] = bMinX - eps;
    nodeMinY[idx] = bMinY - eps;
    nodeMinZ[idx] = bMinZ - eps;
    nodeMaxX[idx] = bMaxX + eps;
    nodeMaxY[idx] = bMaxY + eps;
    nodeMaxZ[idx] = bMaxZ + eps;

    if (count <= MAX_LEAF_SIZE || depth >= 30) {
      nodeMeta0[idx] = start;
      nodeMeta1[idx] = count;
      continue;
    }

    const parentArea = aabbSurfaceArea(bMinX, bMinY, bMinZ, bMaxX, bMaxY, bMaxZ);
    const leafCost = SAH_INTERSECT_COST * count;

    let bestCost = leafCost;
    let bestAxis = -1;
    let bestSplitBin = -1;
    let bestScale = 0;
    let bestCMin = 0;

    // Evaluate all 3 axes with binned SAH
    for (let axis = 0; axis < 3; axis++) {
      const cMin = axis === 0 ? cMinX : axis === 1 ? cMinY : cMinZ;
      const cMax = axis === 0 ? cMaxX : axis === 1 ? cMaxY : cMaxZ;
      const extent = cMax - cMin;
      if (extent <= 1e-7) continue;

      const scale = NUM_BINS / extent;
      for (let b = 0; b < NUM_BINS; b++) {
        binCount[b] = 0;
        binMinX[b] = Infinity; binMinY[b] = Infinity; binMinZ[b] = Infinity;
        binMaxX[b] = -Infinity; binMaxY[b] = -Infinity; binMaxZ[b] = -Infinity;
      }

      const cenArr = axis === 0 ? triCenX : axis === 1 ? triCenY : triCenZ;
      for (let i = start; i < end; i++) {
        const t = triOrder[i];
        let b = ((cenArr[t] - cMin) * scale) | 0;
        if (b < 0) b = 0;
        else if (b >= NUM_BINS) b = NUM_BINS - 1;
        binCount[b]++;
        if (triMinX[t] < binMinX[b]) binMinX[b] = triMinX[t];
        if (triMinY[t] < binMinY[b]) binMinY[b] = triMinY[t];
        if (triMinZ[t] < binMinZ[b]) binMinZ[b] = triMinZ[t];
        if (triMaxX[t] > binMaxX[b]) binMaxX[b] = triMaxX[t];
        if (triMaxY[t] > binMaxY[b]) binMaxY[b] = triMaxY[t];
        if (triMaxZ[t] > binMaxZ[b]) binMaxZ[b] = triMaxZ[t];
      }

      // Prefix sweep (left -> right)
      let lMinX = Infinity, lMinY = Infinity, lMinZ = Infinity;
      let lMaxX = -Infinity, lMaxY = -Infinity, lMaxZ = -Infinity;
      let lSum = 0;
      for (let b = 0; b < NUM_BINS - 1; b++) {
        if (binCount[b] > 0) {
          lSum += binCount[b];
          if (binMinX[b] < lMinX) lMinX = binMinX[b];
          if (binMinY[b] < lMinY) lMinY = binMinY[b];
          if (binMinZ[b] < lMinZ) lMinZ = binMinZ[b];
          if (binMaxX[b] > lMaxX) lMaxX = binMaxX[b];
          if (binMaxY[b] > lMaxY) lMaxY = binMaxY[b];
          if (binMaxZ[b] > lMaxZ) lMaxZ = binMaxZ[b];
        }
        leftCount[b] = lSum;
        leftArea[b] = lSum > 0 ? aabbSurfaceArea(lMinX, lMinY, lMinZ, lMaxX, lMaxY, lMaxZ) : 0;
      }

      // Suffix sweep (right -> left)
      let rMinX = Infinity, rMinY = Infinity, rMinZ = Infinity;
      let rMaxX = -Infinity, rMaxY = -Infinity, rMaxZ = -Infinity;
      let rSum = 0;
      for (let b = NUM_BINS - 1; b >= 1; b--) {
        if (binCount[b] > 0) {
          rSum += binCount[b];
          if (binMinX[b] < rMinX) rMinX = binMinX[b];
          if (binMinY[b] < rMinY) rMinY = binMinY[b];
          if (binMinZ[b] < rMinZ) rMinZ = binMinZ[b];
          if (binMaxX[b] > rMaxX) rMaxX = binMaxX[b];
          if (binMaxY[b] > rMaxY) rMaxY = binMaxY[b];
          if (binMaxZ[b] > rMaxZ) rMaxZ = binMaxZ[b];
        }
        rightCount[b - 1] = rSum;
        rightArea[b - 1] = rSum > 0 ? aabbSurfaceArea(rMinX, rMinY, rMinZ, rMaxX, rMaxY, rMaxZ) : 0;
      }

      if (parentArea > 1e-12) {
        const invPA = 1.0 / parentArea;
        for (let b = 0; b < NUM_BINS - 1; b++) {
          const lc = leftCount[b], rc = rightCount[b];
          if (lc === 0 || rc === 0) continue;
          const cost =
            SAH_TRAVERSAL_COST +
            SAH_INTERSECT_COST * (lc * leftArea[b] + rc * rightArea[b]) * invPA;
          if (cost < bestCost) {
            bestCost = cost;
            bestAxis = axis;
            bestSplitBin = b;
            bestScale = scale;
            bestCMin = cMin;
          }
        }
      }
    }

    let splitIdx = -1;
    if (bestAxis >= 0) {
      const cenArr = bestAxis === 0 ? triCenX : bestAxis === 1 ? triCenY : triCenZ;
      let l = start;
      let r = end - 1;
      while (l <= r) {
        const t = triOrder[l];
        let b = ((cenArr[t] - bestCMin) * bestScale) | 0;
        if (b < 0) b = 0;
        else if (b >= NUM_BINS) b = NUM_BINS - 1;
        if (b <= bestSplitBin) {
          l++;
        } else {
          triOrder[l] = triOrder[r];
          triOrder[r] = t;
          r--;
        }
      }
      splitIdx = l;
    }

    // Fallback: median split along longest centroid axis if SAH didn't split and leaf is too large
    if (splitIdx <= start || splitIdx >= end) {
      if (count <= MAX_LEAF_SIZE * 2) {
        nodeMeta0[idx] = start;
        nodeMeta1[idx] = count;
        continue;
      }
      const ex = cMaxX - cMinX, ey = cMaxY - cMinY, ez = cMaxZ - cMinZ;
      const axis = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2;
      const cMid =
        0.5 *
        (axis === 0 ? cMinX + cMaxX : axis === 1 ? cMinY + cMaxY : cMinZ + cMaxZ);
      const cenArr = axis === 0 ? triCenX : axis === 1 ? triCenY : triCenZ;
      let l = start;
      let r = end - 1;
      while (l <= r) {
        if (cenArr[triOrder[l]] < cMid) {
          l++;
        } else {
          const tmp = triOrder[l];
          triOrder[l] = triOrder[r];
          triOrder[r] = tmp;
          r--;
        }
      }
      splitIdx = l > start && l < end ? l : start + (count >> 1);
    }

    // Internal node: left child is ALWAYS idx + 1 (pushed LAST so popped FIRST!)
    nodeMeta1[idx] = 0;
    const leftCountVal = splitIdx - start;
    const rightCountVal = end - splitIdx;

    // Push right child first
    stackStart[sp] = splitIdx;
    stackCount[sp] = rightCountVal;
    stackDepth[sp] = depth + 1;
    stackParent[sp] = idx;
    stackIsRight[sp] = 1;
    sp++;

    // Push left child second (processed immediately next -> DFS pre-order!)
    stackStart[sp] = start;
    stackCount[sp] = leftCountVal;
    stackDepth[sp] = depth + 1;
    stackParent[sp] = idx;
    stackIsRight[sp] = 0;
    sp++;
  }

  // Pack nodes into compact RGBA32F arrays
  const nodeTexA = new Float32Array(nodeCount * 4);
  const nodeTexB = new Float32Array(nodeCount * 4);
  for (let i = 0; i < nodeCount; i++) {
    const o = i * 4;
    nodeTexA[o] = nodeMinX[i];
    nodeTexA[o + 1] = nodeMinY[i];
    nodeTexA[o + 2] = nodeMinZ[i];
    nodeTexA[o + 3] = nodeMaxX[i];

    nodeTexB[o] = nodeMaxY[i];
    nodeTexB[o + 1] = nodeMaxZ[i];
    nodeTexB[o + 2] = nodeMeta0[i];
    nodeTexB[o + 3] = nodeMeta1[i];
  }

  return {
    triOrder,
    nodeTexA,
    nodeTexB,
    nodeCount,
    maxDepth,
    triCount,
    bounds: {
      min: [nodeMinX[0], nodeMinY[0], nodeMinZ[0]],
      max: [nodeMaxX[0], nodeMaxY[0], nodeMaxZ[0]],
    },
  };
}
