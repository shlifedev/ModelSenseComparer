// Custom Flat 12-Bin SAH BVH Builder + GPU RGBA32F Texture Packer
// Zero external dependencies; uses TypedArrays for fast construction (~40-60ms for 131k+ triangles).

(function (global) {
  'use strict';

  const SAH_BINS = 12;
  const MAX_LEAF_SIZE = 4;
  const TEX_WIDTH = 2048;

  function buildBVH(mesh) {
    const t0 = performance.now();
    const numTris = mesh.triCount;
    if (numTris === 0) {
      return packEmptyBVH();
    }

    // Compute triangle bounds and centroids into flat typed arrays
    const triMinX = new Float32Array(numTris);
    const triMinY = new Float32Array(numTris);
    const triMinZ = new Float32Array(numTris);
    const triMaxX = new Float32Array(numTris);
    const triMaxY = new Float32Array(numTris);
    const triMaxZ = new Float32Array(numTris);
    const centX = new Float32Array(numTris);
    const centY = new Float32Array(numTris);
    const centZ = new Float32Array(numTris);
    const triIdx = new Int32Array(numTris);

    const v0 = mesh.v0, v1 = mesh.v1, v2 = mesh.v2;
    for (let i = 0; i < numTris; i++) {
      const k = i * 3;
      const ax = v0[k], ay = v0[k + 1], az = v0[k + 2];
      const bx = v1[k], by = v1[k + 1], bz = v1[k + 2];
      const cx = v2[k], cy = v2[k + 1], cz = v2[k + 2];

      const minX = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx);
      const minY = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy);
      const minZ = az < bz ? (az < cz ? az : cz) : (bz < cz ? bz : cz);
      const maxX = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx);
      const maxY = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);
      const maxZ = az > bz ? (az > cz ? az : cz) : (bz > cz ? bz : cz);

      // Slight pad to avoid zero-thickness AABB precision misses on axis-aligned walls
      const pad = 1e-5;
      triMinX[i] = minX - pad;
      triMinY[i] = minY - pad;
      triMinZ[i] = minZ - pad;
      triMaxX[i] = maxX + pad;
      triMaxY[i] = maxY + pad;
      triMaxZ[i] = maxZ + pad;

      centX[i] = (minX + maxX) * 0.5;
      centY[i] = (minY + maxY) * 0.5;
      centZ[i] = (minZ + maxZ) * 0.5;
      triIdx[i] = i;
    }

    // Maximum possible nodes is 2 * numTris - 1
    const maxNodes = Math.max(2, numTris * 2);
    const nodeMinX = new Float32Array(maxNodes);
    const nodeMinY = new Float32Array(maxNodes);
    const nodeMinZ = new Float32Array(maxNodes);
    const nodeMaxX = new Float32Array(maxNodes);
    const nodeMaxY = new Float32Array(maxNodes);
    const nodeMaxZ = new Float32Array(maxNodes);
    // Internal: leftFirst = leftChild, rightCount = rightChild (>0)
    // Leaf:     leftFirst = firstTri,  rightCount = -triCount (<0)
    const nodeLeftFirst = new Int32Array(maxNodes);
    const nodeRightCount = new Int32Array(maxNodes);

    // Reusable SAH bin buffers (zero GC pressure!)
    const binCount = new Int32Array(SAH_BINS);
    const binMinX = new Float32Array(SAH_BINS);
    const binMinY = new Float32Array(SAH_BINS);
    const binMinZ = new Float32Array(SAH_BINS);
    const binMaxX = new Float32Array(SAH_BINS);
    const binMaxY = new Float32Array(SAH_BINS);
    const binMaxZ = new Float32Array(SAH_BINS);

    const leftArea = new Float32Array(SAH_BINS - 1);
    const leftCount = new Int32Array(SAH_BINS - 1);
    const rightArea = new Float32Array(SAH_BINS - 1);
    const rightCount = new Int32Array(SAH_BINS - 1);

    let nodesUsed = 1;
    let maxDepth = 1;

    function surfaceArea(minX, minY, minZ, maxX, maxY, maxZ) {
      const dx = maxX - minX;
      const dy = maxY - minY;
      const dz = maxZ - minZ;
      if (dx < 0 || dy < 0 || dz < 0) return 0;
      return dx * dy + dy * dz + dz * dx;
    }

    // Iterative stack-based build (avoids call stack issues on degenerate meshes)
    const stackNode = new Int32Array(128);
    const stackStart = new Int32Array(128);
    const stackCount = new Int32Array(128);
    const stackDepth = new Int32Array(128);
    let sp = 0;

    stackNode[sp] = 0;
    stackStart[sp] = 0;
    stackCount[sp] = numTris;
    stackDepth[sp] = 1;
    sp++;

    while (sp > 0) {
      sp--;
      const nIdx = stackNode[sp];
      const start = stackStart[sp];
      const count = stackCount[sp];
      const depth = stackDepth[sp];
      if (depth > maxDepth) maxDepth = depth;

      // Compute node AABB and centroid AABB
      let bMinX = Infinity, bMinY = Infinity, bMinZ = Infinity;
      let bMaxX = -Infinity, bMaxY = -Infinity, bMaxZ = -Infinity;
      let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity;
      let cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity;

      const end = start + count;
      for (let i = start; i < end; i++) {
        const t = triIdx[i];
        if (triMinX[t] < bMinX) bMinX = triMinX[t];
        if (triMinY[t] < bMinY) bMinY = triMinY[t];
        if (triMinZ[t] < bMinZ) bMinZ = triMinZ[t];
        if (triMaxX[t] > bMaxX) bMaxX = triMaxX[t];
        if (triMaxY[t] > bMaxY) bMaxY = triMaxY[t];
        if (triMaxZ[t] > bMaxZ) bMaxZ = triMaxZ[t];

        const cx = centX[t], cy = centY[t], cz = centZ[t];
        if (cx < cMinX) cMinX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cz < cMinZ) cMinZ = cz;
        if (cx > cMaxX) cMaxX = cx;
        if (cy > cMaxY) cMaxY = cy;
        if (cz > cMaxZ) cMaxZ = cz;
      }

      nodeMinX[nIdx] = bMinX;
      nodeMinY[nIdx] = bMinY;
      nodeMinZ[nIdx] = bMinZ;
      nodeMaxX[nIdx] = bMaxX;
      nodeMaxY[nIdx] = bMaxY;
      nodeMaxZ[nIdx] = bMaxZ;

      if (count <= MAX_LEAF_SIZE || depth >= 36) {
        nodeLeftFirst[nIdx] = start;
        nodeRightCount[nIdx] = -count;
        continue;
      }

      const parentArea = surfaceArea(bMinX, bMinY, bMinZ, bMaxX, bMaxY, bMaxZ);
      let bestAxis = -1;
      let bestSplitPos = 0;
      let bestCost = count * parentArea; // leaf cost (traversal cost ~ 0.5 * parentArea)

      for (let axis = 0; axis < 3; axis++) {
        const cMin = axis === 0 ? cMinX : axis === 1 ? cMinY : cMinZ;
        const cMax = axis === 0 ? cMaxX : axis === 1 ? cMaxY : cMaxZ;
        const extent = cMax - cMin;
        if (extent < 1e-7) continue;

        const centArr = axis === 0 ? centX : axis === 1 ? centY : centZ;
        const scale = SAH_BINS / extent;

        for (let b = 0; b < SAH_BINS; b++) {
          binCount[b] = 0;
          binMinX[b] = Infinity; binMinY[b] = Infinity; binMinZ[b] = Infinity;
          binMaxX[b] = -Infinity; binMaxY[b] = -Infinity; binMaxZ[b] = -Infinity;
        }

        for (let i = start; i < end; i++) {
          const t = triIdx[i];
          let b = ((centArr[t] - cMin) * scale) | 0;
          if (b >= SAH_BINS) b = SAH_BINS - 1;
          if (b < 0) b = 0;
          binCount[b]++;
          if (triMinX[t] < binMinX[b]) binMinX[b] = triMinX[t];
          if (triMinY[t] < binMinY[b]) binMinY[b] = triMinY[t];
          if (triMinZ[t] < binMinZ[b]) binMinZ[b] = triMinZ[t];
          if (triMaxX[t] > binMaxX[b]) binMaxX[b] = triMaxX[t];
          if (triMaxY[t] > binMaxY[b]) binMaxY[b] = triMaxY[t];
          if (triMaxZ[t] > binMaxZ[b]) binMaxZ[b] = triMaxZ[t];
        }

        // Left-to-right prefix sweep
        let lMinX = Infinity, lMinY = Infinity, lMinZ = Infinity;
        let lMaxX = -Infinity, lMaxY = -Infinity, lMaxZ = -Infinity;
        let lCnt = 0;
        for (let b = 0; b < SAH_BINS - 1; b++) {
          lCnt += binCount[b];
          if (binCount[b] > 0) {
            if (binMinX[b] < lMinX) lMinX = binMinX[b];
            if (binMinY[b] < lMinY) lMinY = binMinY[b];
            if (binMinZ[b] < lMinZ) lMinZ = binMinZ[b];
            if (binMaxX[b] > lMaxX) lMaxX = binMaxX[b];
            if (binMaxY[b] > lMaxY) lMaxY = binMaxY[b];
            if (binMaxZ[b] > lMaxZ) lMaxZ = binMaxZ[b];
          }
          leftCount[b] = lCnt;
          leftArea[b] = lCnt > 0 ? surfaceArea(lMinX, lMinY, lMinZ, lMaxX, lMaxY, lMaxZ) : 0;
        }

        // Right-to-left suffix sweep
        let rMinX = Infinity, rMinY = Infinity, rMinZ = Infinity;
        let rMaxX = -Infinity, rMaxY = -Infinity, rMaxZ = -Infinity;
        let rCnt = 0;
        for (let b = SAH_BINS - 1; b > 0; b--) {
          rCnt += binCount[b];
          if (binCount[b] > 0) {
            if (binMinX[b] < rMinX) rMinX = binMinX[b];
            if (binMinY[b] < rMinY) rMinY = binMinY[b];
            if (binMinZ[b] < rMinZ) rMinZ = binMinZ[b];
            if (binMaxX[b] > rMaxX) rMaxX = binMaxX[b];
            if (binMaxY[b] > rMaxY) rMaxY = binMaxY[b];
            if (binMaxZ[b] > rMaxZ) rMaxZ = binMaxZ[b];
          }
          rightCount[b - 1] = rCnt;
          rightArea[b - 1] = rCnt > 0 ? surfaceArea(rMinX, rMinY, rMinZ, rMaxX, rMaxY, rMaxZ) : 0;
        }

        const binWidth = extent / SAH_BINS;
        for (let b = 0; b < SAH_BINS - 1; b++) {
          if (leftCount[b] === 0 || rightCount[b] === 0) continue;
          const cost = 0.5 * parentArea + leftCount[b] * leftArea[b] + rightCount[b] * rightArea[b];
          if (cost < bestCost) {
            bestCost = cost;
            bestAxis = axis;
            bestSplitPos = cMin + (b + 1) * binWidth;
          }
        }
      }

      // Fallback midpoint split if SAH couldn't improve on large leaf
      let mid = start;
      if (bestAxis === -1) {
        if (count <= MAX_LEAF_SIZE * 2) {
          nodeLeftFirst[nIdx] = start;
          nodeRightCount[nIdx] = -count;
          continue;
        }
        const ex = cMaxX - cMinX, ey = cMaxY - cMinY, ez = cMaxZ - cMinZ;
        bestAxis = ex >= ey && ex >= ez ? 0 : (ey >= ez ? 1 : 2);
        const cMin = bestAxis === 0 ? cMinX : bestAxis === 1 ? cMinY : cMinZ;
        const cMax = bestAxis === 0 ? cMaxX : bestAxis === 1 ? cMaxY : cMaxZ;
        bestSplitPos = 0.5 * (cMin + cMax);
      }

      // In-place Hoare partition of triIdx[start .. end-1]
      const centArr = bestAxis === 0 ? centX : bestAxis === 1 ? centY : centZ;
      let i = start;
      let j = end - 1;
      while (i <= j) {
        if (centArr[triIdx[i]] < bestSplitPos) {
          i++;
        } else {
          const tmp = triIdx[i];
          triIdx[i] = triIdx[j];
          triIdx[j] = tmp;
          j--;
        }
      }
      mid = i;

      // Guard against degenerate partition (all centroids identical)
      if (mid === start || mid === end) {
        mid = start + (count >> 1);
      }

      const leftIdx = nodesUsed++;
      const rightIdx = nodesUsed++;
      nodeLeftFirst[nIdx] = leftIdx;
      nodeRightCount[nIdx] = rightIdx;

      // Push right then left (left processed first)
      stackNode[sp] = rightIdx;
      stackStart[sp] = mid;
      stackCount[sp] = end - mid;
      stackDepth[sp] = depth + 1;
      sp++;

      stackNode[sp] = leftIdx;
      stackStart[sp] = start;
      stackCount[sp] = mid - start;
      stackDepth[sp] = depth + 1;
      sp++;
    }

    // Pack BVH nodes into RGBA32F texture (2 texels per node)
    const bvhTexels = nodesUsed * 2;
    const bvhTexH = Math.max(1, Math.ceil(bvhTexels / TEX_WIDTH));
    const bvhData = new Float32Array(TEX_WIDTH * bvhTexH * 4);
    for (let i = 0; i < nodesUsed; i++) {
      const o = i * 8;
      bvhData[o] = nodeMinX[i];
      bvhData[o + 1] = nodeMinY[i];
      bvhData[o + 2] = nodeMinZ[i];
      bvhData[o + 3] = nodeLeftFirst[i]; // exact float integer (<= 16M)
      bvhData[o + 4] = nodeMaxX[i];
      bvhData[o + 5] = nodeMaxY[i];
      bvhData[o + 6] = nodeMaxZ[i];
      bvhData[o + 7] = nodeRightCount[i]; // >0: rightChild, <0: -triCount
    }

    // Pack reordered triangles into two RGBA32F textures (3 texels per tri each)
    const triTexels = numTris * 3;
    const triTexH = Math.max(1, Math.ceil(triTexels / TEX_WIDTH));
    const triGeoData = new Float32Array(TEX_WIDTH * triTexH * 4);
    const triNormData = new Float32Array(TEX_WIDTH * triTexH * 4);

    const n0 = mesh.n0, n1 = mesh.n1, n2 = mesh.n2;
    const matIds = mesh.matIds;
    const flags = mesh.flags;

    for (let i = 0; i < numTris; i++) {
      const orig = triIdx[i];
      const k = orig * 3;
      const ax = v0[k], ay = v0[k + 1], az = v0[k + 2];
      const bx = v1[k], by = v1[k + 1], bz = v1[k + 2];
      const cx = v2[k], cy = v2[k + 1], cz = v2[k + 2];

      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;

      // Cross product for geometric normal & area
      const gx = e1y * e2z - e1z * e2y;
      const gy = e1z * e2x - e1x * e2z;
      const gz = e1x * e2y - e1y * e2x;
      const area = 0.5 * Math.sqrt(gx * gx + gy * gy + gz * gz);

      const o = i * 12;
      // Geo texel 0: v0.xyz, origTriIdx
      triGeoData[o] = ax;
      triGeoData[o + 1] = ay;
      triGeoData[o + 2] = az;
      triGeoData[o + 3] = orig;
      // Geo texel 1: e1.xyz, matId
      triGeoData[o + 4] = e1x;
      triGeoData[o + 5] = e1y;
      triGeoData[o + 6] = e1z;
      triGeoData[o + 7] = matIds[orig];
      // Geo texel 2: e2.xyz, flags (bit 0 = flat shading)
      triGeoData[o + 8] = e2x;
      triGeoData[o + 9] = e2y;
      triGeoData[o + 10] = e2z;
      triGeoData[o + 11] = flags[orig];

      // Norm texel 0..2: n0, n1, n2 (+ area in n2.w)
      triNormData[o] = n0[k];
      triNormData[o + 1] = n0[k + 1];
      triNormData[o + 2] = n0[k + 2];
      triNormData[o + 3] = 0;

      triNormData[o + 4] = n1[k];
      triNormData[o + 5] = n1[k + 1];
      triNormData[o + 6] = n1[k + 2];
      triNormData[o + 7] = 0;

      triNormData[o + 8] = n2[k];
      triNormData[o + 9] = n2[k + 1];
      triNormData[o + 10] = n2[k + 2];
      triNormData[o + 11] = area;
    }

    const buildTimeMs = performance.now() - t0;

    return {
      triCount: numTris,
      nodeCount: nodesUsed,
      maxDepth,
      buildTimeMs,
      texWidth: TEX_WIDTH,
      bvhTexH,
      triTexH,
      bvhData,
      triGeoData,
      triNormData,
    };
  }

  function packEmptyBVH() {
    const bvhData = new Float32Array(TEX_WIDTH * 4);
    bvhData[0] = 1e9; bvhData[1] = 1e9; bvhData[2] = 1e9; bvhData[3] = 0;
    bvhData[4] = -1e9; bvhData[5] = -1e9; bvhData[6] = -1e9; bvhData[7] = 0;
    return {
      triCount: 0,
      nodeCount: 1,
      maxDepth: 1,
      buildTimeMs: 0,
      texWidth: TEX_WIDTH,
      bvhTexH: 1,
      triTexH: 1,
      bvhData,
      triGeoData: new Float32Array(TEX_WIDTH * 4),
      triNormData: new Float32Array(TEX_WIDTH * 4),
    };
  }

  global.BVHBuilder = {
    buildBVH,
    TEX_WIDTH,
  };
})(window);
