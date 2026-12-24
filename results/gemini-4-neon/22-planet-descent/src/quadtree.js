// Cube-Sphere CDLOD Quadtree with Float64 RTE patch origins, exact parent-bandwidth geomorphing,
// downward crack-proof skirts, horizon + frustum culling, and VBO caching.

import {
  PLANET_RADIUS,
  PATCH_SEGMENTS,
  PATCH_GRID,
  MAX_LOD_LEVEL,
  LOD_SPLIT_FACTOR,
  MAX_TERRAIN_ELEV_M,
} from './constants.js';
import {
  cubeUVToSphereDir,
  dot3,
  cross3,
  normalize3,
  dist3,
  len3,
} from './math.js';
import { sampleTerrain } from './terrain.js';

// Vertex layout (interleaved Float32):
// 0..2   a_posLocal       (vec3) fine vertex position relative to patch Float64 origin
// 3..5   a_posCoarseLocal (vec3) exact parent-LOD vertex position relative to patch Float64 origin
// 6..8   a_normal         (vec3) fine surface normal
// 9..11  a_normalCoarse   (vec3) exact parent-LOD surface normal
// 12..15 a_biome          (vec4) [elev_m, moisture, sand, rock]
// 16..19 a_extra          (vec4) [snow, canyon, gridU, gridV]
export const VERTEX_FLOATS = 20;
export const VERTEX_STRIDE = VERTEX_FLOATS * 4;

// Spatial Nyquist frequency limit (cycles per planet radius) for each LOD level
function maxFreqForLevel(level) {
  // Cube face width ~ pi/2 * R; each patch has PATCH_SEGMENTS cells
  // Sample spacing in radians ~ (pi/2) / (2^level * PATCH_SEGMENTS)
  // Nyquist cycles per radian ~ 0.42 / spacing
  const spacingRad = (Math.PI * 0.5) / (Math.pow(2, level) * PATCH_SEGMENTS);
  return 0.38 / spacingRad;
}

// Compute approximate world width of a patch at level L
function patchNominalWidth(level) {
  return (PLANET_RADIUS * Math.PI * 0.5) / Math.pow(2, level);
}

// Split distance threshold for level L: patch splits when camera distance < splitDist(L)
function splitDistForLevel(level) {
  return patchNominalWidth(level) * LOD_SPLIT_FACTOR;
}

// Build shared index buffer for PATCH_GRID x PATCH_GRID + 4 edge skirts
export function buildSharedPatchIndices() {
  const N = PATCH_SEGMENTS;
  const G = PATCH_GRID;
  const mainQuads = N * N;
  const skirtQuads = N * 4;
  const indices = new Uint16Array((mainQuads + skirtQuads) * 6);
  let ptr = 0;

  // Main surface grid (CCW outward, consistent i00 -> i11 diagonal for CDLOD geomorphing!)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i00 = y * G + x;
      const i10 = i00 + 1;
      const i01 = i00 + G;
      const i11 = i01 + 1;
      indices[ptr++] = i00;
      indices[ptr++] = i10;
      indices[ptr++] = i11;
      indices[ptr++] = i00;
      indices[ptr++] = i11;
      indices[ptr++] = i01;
    }
  }

  // Skirt vertices start immediately after G*G main vertices:
  // Bottom edge (y=0, x=0..N): offset G*G
  // Top edge    (y=N, x=0..N): offset G*G + G
  // Left edge   (x=0, y=0..N): offset G*G + 2*G
  // Right edge  (x=N, y=0..N): offset G*G + 3*G
  const sBottom = G * G;
  const sTop = sBottom + G;
  const sLeft = sTop + G;
  const sRight = sLeft + G;

  // Bottom skirt (outward -v)
  for (let x = 0; x < N; x++) {
    const v0 = x;
    const v1 = x + 1;
    const s0 = sBottom + x;
    const s1 = sBottom + x + 1;
    indices[ptr++] = v0; indices[ptr++] = s0; indices[ptr++] = s1;
    indices[ptr++] = v0; indices[ptr++] = s1; indices[ptr++] = v1;
  }
  // Top skirt (outward +v)
  for (let x = 0; x < N; x++) {
    const v0 = N * G + x;
    const v1 = v0 + 1;
    const s0 = sTop + x;
    const s1 = sTop + x + 1;
    indices[ptr++] = v0; indices[ptr++] = v1; indices[ptr++] = s1;
    indices[ptr++] = v0; indices[ptr++] = s1; indices[ptr++] = s0;
  }
  // Left skirt (outward -u)
  for (let y = 0; y < N; y++) {
    const v0 = y * G;
    const v1 = (y + 1) * G;
    const s0 = sLeft + y;
    const s1 = sLeft + y + 1;
    indices[ptr++] = v0; indices[ptr++] = v1; indices[ptr++] = s1;
    indices[ptr++] = v0; indices[ptr++] = s1; indices[ptr++] = s0;
  }
  // Right skirt (outward +u)
  for (let y = 0; y < N; y++) {
    const v0 = y * G + N;
    const v1 = (y + 1) * G + N;
    const s0 = sRight + y;
    const s1 = sRight + y + 1;
    indices[ptr++] = v0; indices[ptr++] = s0; indices[ptr++] = s1;
    indices[ptr++] = v0; indices[ptr++] = s1; indices[ptr++] = v1;
  }

  return indices;
}

class QuadNode {
  constructor(faceId, level, u0, v0, size, parent = null) {
    this.faceId = faceId;
    this.level = level;
    this.u0 = u0;
    this.v0 = v0;
    this.size = size;
    this.parent = parent;
    this.children = null;

    // Exact Float64 center direction & origin on surface
    const uc = u0 + size * 0.5;
    const vc = v0 + size * 0.5;
    this.centerDir = cubeUVToSphereDir(faceId, uc, vc);
    const centerSample = sampleTerrain(this.centerDir[0], this.centerDir[1], this.centerDir[2], maxFreqForLevel(level));
    const centerR = PLANET_RADIUS + centerSample.elev;
    this.origin = [
      this.centerDir[0] * centerR,
      this.centerDir[1] * centerR,
      this.centerDir[2] * centerR,
    ];

    // Conservative bounding radius & actual corner span (updated precisely when mesh builds)
    this.nominalWidth = patchNominalWidth(level);
    this.boundRadius = this.nominalWidth * 0.85 + Math.min(4500.0, this.nominalWidth * 0.25 + 60.0);
    this.minElev = centerSample.elev - 1200;
    this.maxElev = centerSample.elev + 1200;

    // GPU mesh resources
    this.vbo = null;
    this.vao = null;
    this.meshBuilt = false;
    this.lastUsedFrame = 0;

    // Morph distance range for CDLOD (matches parent split distance cleanly!)
    const splitD = splitDistForLevel(level);
    this.splitDist = splitD;
    // When patch is rendered as a leaf at level L, its own parent split at splitDist(L-1) = 2 * splitD.
    // Morph this patch's vertices from fine (0) -> coarse (1) as distance approaches parent's split distance!
    const parentSplit = level > 0 ? splitDistForLevel(level - 1) : 1e12;
    this.morphStart = parentSplit * 0.62;
    this.morphEnd = parentSplit * 0.96;
  }
}

// Reusable scratch buffers to avoid GC spikes during patch mesh builds
const G = PATCH_GRID;
const TOTAL_VERTS = G * G + 4 * G;
const SCRATCH_DATA = new Float32Array(TOTAL_VERTS * VERTEX_FLOATS);
const SCRATCH_POS = new Float64Array(G * G * 3);
const SCRATCH_POS_COARSE = new Float64Array(G * G * 3);
const SCRATCH_DIR = new Float64Array(G * G * 3);
const SCRATCH_ELEV = new Float64Array(G * G);
const SCRATCH_NORM = new Float64Array(G * G * 3);
const SCRATCH_NORM_COARSE = new Float64Array(G * G * 3);
const SCRATCH_BIOME = new Float32Array(G * G * 6);
const TMP_DIR = [0, 0, 0];
const TMP_SAMPLE = { elev: 0, moisture: 0.5, rock: 0, sand: 0, snow: 0, canyon: 0 };

export class PlanetQuadtree {
  constructor(gl) {
    this.gl = gl;
    this.roots = [];
    for (let f = 0; f < 6; f++) {
      this.roots.push(new QuadNode(f, 0, -1.0, -1.0, 2.0, null));
    }

    // Shared EBO for all patches
    this.indices = buildSharedPatchIndices();
    this.indexCount = this.indices.length;
    this.ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

    this.visibleNodes = [];
    this.allMeshNodes = new Set();
    this.frameCounter = 0;
    this.maxActiveLevel = 0;
    this.minPatchWidth = patchNominalWidth(0);
    this.builtThisFrame = 0;
  }

  // Build exact Float64 vertex buffer for a node (fine + exact parent-bandwidth coarse + skirts)
  buildNodeMesh(node) {
    if (node.meshBuilt) return;
    const gl = this.gl;
    const N = PATCH_SEGMENTS;
    const step = node.size / N;
    const fineFreq = maxFreqForLevel(node.level);
    const coarseFreq = node.level > 0 ? maxFreqForLevel(node.level - 1) : fineFreq;

    const ox = node.origin[0];
    const oy = node.origin[1];
    const oz = node.origin[2];

    let minElev = 1e9;
    let maxElev = -1e9;
    let maxDistSq = 0;

    // 1. Sample interior grid positions in Float64 (both fine AND parent-bandwidth coarse at even vertices!)
    for (let iy = 0; iy < G; iy++) {
      const v = node.v0 + iy * step;
      for (let ix = 0; ix < G; ix++) {
        const u = node.u0 + ix * step;
        const idx = iy * G + ix;
        const idx3 = idx * 3;

        cubeUVToSphereDir(node.faceId, u, v, TMP_DIR);
        const dx = TMP_DIR[0], dy = TMP_DIR[1], dz = TMP_DIR[2];
        SCRATCH_DIR[idx3] = dx;
        SCRATCH_DIR[idx3 + 1] = dy;
        SCRATCH_DIR[idx3 + 2] = dz;

        sampleTerrain(dx, dy, dz, fineFreq, TMP_SAMPLE);
        const elev = TMP_SAMPLE.elev;
        SCRATCH_ELEV[idx] = elev;
        if (elev < minElev) minElev = elev;
        if (elev > maxElev) maxElev = elev;

        const r = PLANET_RADIUS + elev;
        const px = dx * r;
        const py = dy * r;
        const pz = dz * r;
        SCRATCH_POS[idx3] = px;
        SCRATCH_POS[idx3 + 1] = py;
        SCRATCH_POS[idx3 + 2] = pz;

        const rx = px - ox, ry = py - oy, rz = pz - oz;
        const d2 = rx * rx + ry * ry + rz * rz;
        if (d2 > maxDistSq) maxDistSq = d2;

        const b6 = idx * 6;
        SCRATCH_BIOME[b6] = elev;
        SCRATCH_BIOME[b6 + 1] = TMP_SAMPLE.moisture;
        SCRATCH_BIOME[b6 + 2] = TMP_SAMPLE.sand;
        SCRATCH_BIOME[b6 + 3] = TMP_SAMPLE.rock;
        SCRATCH_BIOME[b6 + 4] = TMP_SAMPLE.snow;
        SCRATCH_BIOME[b6 + 5] = TMP_SAMPLE.canyon;

        // Even vertices evaluate parent's exact coarse frequency so geomorphing is 100% seamless
        if ((ix & 1) === 0 && (iy & 1) === 0) {
          if (node.level > 0) {
            const cElev = sampleTerrain(dx, dy, dz, coarseFreq, TMP_SAMPLE).elev;
            const cr = PLANET_RADIUS + cElev;
            SCRATCH_POS_COARSE[idx3] = dx * cr;
            SCRATCH_POS_COARSE[idx3 + 1] = dy * cr;
            SCRATCH_POS_COARSE[idx3 + 2] = dz * cr;
          } else {
            SCRATCH_POS_COARSE[idx3] = px;
            SCRATCH_POS_COARSE[idx3 + 1] = py;
            SCRATCH_POS_COARSE[idx3 + 2] = pz;
          }
        }
      }
    }

    // 2. Fill odd vertices' coarse positions by exact parent triangulation interpolation!
    // Matches i00 -> i11 diagonal so odd vertices collapse bit-for-bit onto parent mesh edges/diagonals!
    for (let iy = 0; iy < G; iy++) {
      for (let ix = 0; ix < G; ix++) {
        const oddX = ix & 1;
        const oddY = iy & 1;
        if (!oddX && !oddY) continue;
        const idx3 = (iy * G + ix) * 3;
        let a3, b3;
        if (oddX && !oddY) {
          a3 = (iy * G + (ix - 1)) * 3;
          b3 = (iy * G + (ix + 1)) * 3;
        } else if (!oddX && oddY) {
          a3 = ((iy - 1) * G + ix) * 3;
          b3 = ((iy + 1) * G + ix) * 3;
        } else {
          // Both odd: lies on parent diagonal (ix-1, iy-1) <-> (ix+1, iy+1)
          a3 = ((iy - 1) * G + (ix - 1)) * 3;
          b3 = ((iy + 1) * G + (ix + 1)) * 3;
        }
        SCRATCH_POS_COARSE[idx3]     = 0.5 * (SCRATCH_POS_COARSE[a3]     + SCRATCH_POS_COARSE[b3]);
        SCRATCH_POS_COARSE[idx3 + 1] = 0.5 * (SCRATCH_POS_COARSE[a3 + 1] + SCRATCH_POS_COARSE[b3 + 1]);
        SCRATCH_POS_COARSE[idx3 + 2] = 0.5 * (SCRATCH_POS_COARSE[a3 + 2] + SCRATCH_POS_COARSE[b3 + 2]);
      }
    }

    // 3. Compute smooth vertex normals via central differences in Float64!
    // At borders, sample 1 step outside the patch so adjacent patches get IDENTICAL boundary normals (zero lighting seams!)
    const evalPos = (u, v, freq) => {
      cubeUVToSphereDir(node.faceId, u, v, TMP_DIR);
      const e = sampleTerrain(TMP_DIR[0], TMP_DIR[1], TMP_DIR[2], freq, TMP_SAMPLE).elev;
      const r = PLANET_RADIUS + e;
      return [TMP_DIR[0] * r, TMP_DIR[1] * r, TMP_DIR[2] * r];
    };

    for (let iy = 0; iy < G; iy++) {
      const v = node.v0 + iy * step;
      for (let ix = 0; ix < G; ix++) {
        const u = node.u0 + ix * step;
        const idx = iy * G + ix;
        const idx3 = idx * 3;

        let pL, pR, pD, pU;
        if (ix > 0) {
          const iL = (idx - 1) * 3;
          pL = [SCRATCH_POS[iL], SCRATCH_POS[iL + 1], SCRATCH_POS[iL + 2]];
        } else {
          pL = evalPos(u - step, v, fineFreq);
        }
        if (ix < N) {
          const iR = (idx + 1) * 3;
          pR = [SCRATCH_POS[iR], SCRATCH_POS[iR + 1], SCRATCH_POS[iR + 2]];
        } else {
          pR = evalPos(u + step, v, fineFreq);
        }
        if (iy > 0) {
          const iD = (idx - G) * 3;
          pD = [SCRATCH_POS[iD], SCRATCH_POS[iD + 1], SCRATCH_POS[iD + 2]];
        } else {
          pD = evalPos(u, v - step, fineFreq);
        }
        if (iy < N) {
          const iU = (idx + G) * 3;
          pU = [SCRATCH_POS[iU], SCRATCH_POS[iU + 1], SCRATCH_POS[iU + 2]];
        } else {
          pU = evalPos(u, v + step, fineFreq);
        }

        const tux = pR[0] - pL[0], tuy = pR[1] - pL[1], tuz = pR[2] - pL[2];
        const tvx = pU[0] - pD[0], tvy = pU[1] - pD[1], tvz = pU[2] - pD[2];
        // cross(tu, tv) points outward!
        let nx = tuy * tvz - tuz * tvy;
        let ny = tuz * tvx - tux * tvz;
        let nz = tux * tvy - tuy * tvx;
        const nl = Math.hypot(nx, ny, nz) || 1.0;
        SCRATCH_NORM[idx3] = nx / nl;
        SCRATCH_NORM[idx3 + 1] = ny / nl;
        SCRATCH_NORM[idx3 + 2] = nz / nl;

        // Coarse normal at even vertices (evaluated at 2*step with coarseFreq for seamless normal morph!)
        if ((ix & 1) === 0 && (iy & 1) === 0) {
          if (node.level > 0) {
            const cStep = step * 2.0;
            const cL = ix >= 2
              ? [SCRATCH_POS_COARSE[(idx - 2) * 3], SCRATCH_POS_COARSE[(idx - 2) * 3 + 1], SCRATCH_POS_COARSE[(idx - 2) * 3 + 2]]
              : evalPos(u - cStep, v, coarseFreq);
            const cR = ix <= N - 2
              ? [SCRATCH_POS_COARSE[(idx + 2) * 3], SCRATCH_POS_COARSE[(idx + 2) * 3 + 1], SCRATCH_POS_COARSE[(idx + 2) * 3 + 2]]
              : evalPos(u + cStep, v, coarseFreq);
            const cD = iy >= 2
              ? [SCRATCH_POS_COARSE[(idx - 2 * G) * 3], SCRATCH_POS_COARSE[(idx - 2 * G) * 3 + 1], SCRATCH_POS_COARSE[(idx - 2 * G) * 3 + 2]]
              : evalPos(u, v - cStep, coarseFreq);
            const cU = iy <= N - 2
              ? [SCRATCH_POS_COARSE[(idx + 2 * G) * 3], SCRATCH_POS_COARSE[(idx + 2 * G) * 3 + 1], SCRATCH_POS_COARSE[(idx + 2 * G) * 3 + 2]]
              : evalPos(u, v + cStep, coarseFreq);

            const cux = cR[0] - cL[0], cuy = cR[1] - cL[1], cuz = cR[2] - cL[2];
            const cvx = cU[0] - cD[0], cvy = cU[1] - cD[1], cvz = cU[2] - cD[2];
            let cnx = cuy * cvz - cuz * cvy;
            let cny = cuz * cvx - cux * cvz;
            let cnz = cux * cvy - cuy * cvx;
            const cnl = Math.hypot(cnx, cny, cnz) || 1.0;
            SCRATCH_NORM_COARSE[idx3] = cnx / cnl;
            SCRATCH_NORM_COARSE[idx3 + 1] = cny / cnl;
            SCRATCH_NORM_COARSE[idx3 + 2] = cnz / cnl;
          } else {
            SCRATCH_NORM_COARSE[idx3] = SCRATCH_NORM[idx3];
            SCRATCH_NORM_COARSE[idx3 + 1] = SCRATCH_NORM[idx3 + 1];
            SCRATCH_NORM_COARSE[idx3 + 2] = SCRATCH_NORM[idx3 + 2];
          }
        }
      }
    }

    // Interpolate coarse normals at odd vertices (matching coarse geometry interpolation!)
    for (let iy = 0; iy < G; iy++) {
      for (let ix = 0; ix < G; ix++) {
        const oddX = ix & 1;
        const oddY = iy & 1;
        if (!oddX && !oddY) continue;
        const idx3 = (iy * G + ix) * 3;
        let a3, b3;
        if (oddX && !oddY) {
          a3 = (iy * G + (ix - 1)) * 3;
          b3 = (iy * G + (ix + 1)) * 3;
        } else if (!oddX && oddY) {
          a3 = ((iy - 1) * G + ix) * 3;
          b3 = ((iy + 1) * G + ix) * 3;
        } else {
          a3 = ((iy - 1) * G + (ix - 1)) * 3;
          b3 = ((iy + 1) * G + (ix + 1)) * 3;
        }
        const nx = SCRATCH_NORM_COARSE[a3] + SCRATCH_NORM_COARSE[b3];
        const ny = SCRATCH_NORM_COARSE[a3 + 1] + SCRATCH_NORM_COARSE[b3 + 1];
        const nz = SCRATCH_NORM_COARSE[a3 + 2] + SCRATCH_NORM_COARSE[b3 + 2];
        const nl = Math.hypot(nx, ny, nz) || 1.0;
        SCRATCH_NORM_COARSE[idx3] = nx / nl;
        SCRATCH_NORM_COARSE[idx3 + 1] = ny / nl;
        SCRATCH_NORM_COARSE[idx3 + 2] = nz / nl;
      }
    }

    // 4. Pack main grid vertices (Float32 relative to Float64 patch origin!)
    const invN = 1.0 / N;
    for (let iy = 0; iy < G; iy++) {
      for (let ix = 0; ix < G; ix++) {
        const idx = iy * G + ix;
        const idx3 = idx * 3;
        const b6 = idx * 6;
        const o = idx * VERTEX_FLOATS;

        SCRATCH_DATA[o]     = SCRATCH_POS[idx3] - ox;
        SCRATCH_DATA[o + 1] = SCRATCH_POS[idx3 + 1] - oy;
        SCRATCH_DATA[o + 2] = SCRATCH_POS[idx3 + 2] - oz;

        SCRATCH_DATA[o + 3] = SCRATCH_POS_COARSE[idx3] - ox;
        SCRATCH_DATA[o + 4] = SCRATCH_POS_COARSE[idx3 + 1] - oy;
        SCRATCH_DATA[o + 5] = SCRATCH_POS_COARSE[idx3 + 2] - oz;

        SCRATCH_DATA[o + 6] = SCRATCH_NORM[idx3];
        SCRATCH_DATA[o + 7] = SCRATCH_NORM[idx3 + 1];
        SCRATCH_DATA[o + 8] = SCRATCH_NORM[idx3 + 2];

        SCRATCH_DATA[o + 9]  = SCRATCH_NORM_COARSE[idx3];
        SCRATCH_DATA[o + 10] = SCRATCH_NORM_COARSE[idx3 + 1];
        SCRATCH_DATA[o + 11] = SCRATCH_NORM_COARSE[idx3 + 2];

        SCRATCH_DATA[o + 12] = SCRATCH_BIOME[b6];
        SCRATCH_DATA[o + 13] = SCRATCH_BIOME[b6 + 1];
        SCRATCH_DATA[o + 14] = SCRATCH_BIOME[b6 + 2];
        SCRATCH_DATA[o + 15] = SCRATCH_BIOME[b6 + 3];

        SCRATCH_DATA[o + 16] = SCRATCH_BIOME[b6 + 4];
        SCRATCH_DATA[o + 17] = SCRATCH_BIOME[b6 + 5];
        SCRATCH_DATA[o + 18] = ix * invN;
        SCRATCH_DATA[o + 19] = iy * invN;
      }
    }

    // 5. Pack crack-proof radial skirt vertices around all 4 edges
    // Skirt depth covers both horizontal patch span AND vertical relief span so steep cliffs NEVER show a 1px seam!
    const reliefSpan = Math.max(0.0, maxElev - minElev);
    const skirtDrop = Math.max(0.5, Math.min(node.nominalWidth * 0.14 + reliefSpan * 0.16, 38000.0));
    const copySkirtVert = (srcIdx, dstIdx) => {
      const s = srcIdx * VERTEX_FLOATS;
      const d = dstIdx * VERTEX_FLOATS;
      const d3 = srcIdx * 3;
      const rx = SCRATCH_DIR[d3] * skirtDrop;
      const ry = SCRATCH_DIR[d3 + 1] * skirtDrop;
      const rz = SCRATCH_DIR[d3 + 2] * skirtDrop;

      SCRATCH_DATA[d]     = SCRATCH_DATA[s]     - rx;
      SCRATCH_DATA[d + 1] = SCRATCH_DATA[s + 1] - ry;
      SCRATCH_DATA[d + 2] = SCRATCH_DATA[s + 2] - rz;

      SCRATCH_DATA[d + 3] = SCRATCH_DATA[s + 3] - rx;
      SCRATCH_DATA[d + 4] = SCRATCH_DATA[s + 4] - ry;
      SCRATCH_DATA[d + 5] = SCRATCH_DATA[s + 5] - rz;

      for (let k = 6; k < VERTEX_FLOATS; k++) {
        SCRATCH_DATA[d + k] = SCRATCH_DATA[s + k];
      }
    };

    const sBottom = G * G;
    const sTop = sBottom + G;
    const sLeft = sTop + G;
    const sRight = sLeft + G;
    for (let i = 0; i < G; i++) {
      copySkirtVert(i, sBottom + i);
      copySkirtVert(N * G + i, sTop + i);
      copySkirtVert(i * G, sLeft + i);
      copySkirtVert(i * G + N, sRight + i);
    }

    // Update exact tight bounding sphere radius
    node.minElev = minElev;
    node.maxElev = maxElev;
    node.boundRadius = Math.sqrt(maxDistSq) + skirtDrop * 0.25 + 1.0;

    // Upload VBO & create VAO
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, SCRATCH_DATA, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ebo);

    // Attribute locations (match terrain.glsl.js layout locations 0..5!)
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_STRIDE, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, VERTEX_STRIDE, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, VERTEX_STRIDE, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, VERTEX_STRIDE, 36);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, VERTEX_STRIDE, 48);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 4, gl.FLOAT, false, VERTEX_STRIDE, 64);

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    node.vao = vao;
    node.vbo = vbo;
    node.meshBuilt = true;
    node.lastUsedFrame = this.frameCounter;
    this.allMeshNodes.add(node);
    this.builtThisFrame++;
  }

  freeNodeMesh(node) {
    if (!node.meshBuilt) return;
    const gl = this.gl;
    if (node.vao) gl.deleteVertexArray(node.vao);
    if (node.vbo) gl.deleteBuffer(node.vbo);
    node.vao = null;
    node.vbo = null;
    node.meshBuilt = false;
    this.allMeshNodes.delete(node);
  }

  freeSubtree(node) {
    if (node.children) {
      for (let i = 0; i < 4; i++) {
        this.freeSubtree(node.children[i]);
      }
      node.children = null;
    }
    this.freeNodeMesh(node);
  }

  // Update visible leaf list for current Float64 camera & frustum planes.
  // maxBuilds: cap per-frame patch generation (Infinity on initial load / teleport for instant crispness!)
  update(camPosF64, frustumPlanes, maxBuilds = 10) {
    this.frameCounter++;
    this.visibleNodes.length = 0;
    this.builtThisFrame = 0;
    this.maxActiveLevel = 0;
    this.minPatchWidth = patchNominalWidth(0);

    const camR = len3(camPosF64);
    // Conservative planetary horizon distance from camera to highest peak on sphere:
    // Any patch farther than horizonDist + boundRadius is behind the planet's curvature!
    const rMin = PLANET_RADIUS - 4500.0;
    const rMax = PLANET_RADIUS + MAX_TERRAIN_ELEV_M + 500.0;
    const camHorizon = Math.sqrt(Math.max(0.0, camR * camR - rMin * rMin))
      + Math.sqrt(Math.max(0.0, rMax * rMax - rMin * rMin));

    const traverse = (node) => {
      node.lastUsedFrame = this.frameCounter;

      // RTE patch center relative to camera (Float64!)
      const rx = node.origin[0] - camPosF64[0];
      const ry = node.origin[1] - camPosF64[1];
      const rz = node.origin[2] - camPosF64[2];
      const centerDist = Math.hypot(rx, ry, rz);

      // Distance from camera to nearest point on node's bounding sphere
      const nearDist = Math.max(0.0, centerDist - node.boundRadius);

      // 1. Planetary horizon culling (skip back side of planet cleanly!)
      if (node.level >= 1 && nearDist > camHorizon + node.boundRadius * 0.5) {
        return;
      }

      // 2. Frustum sphere culling (skip off-screen subtrees!)
      // Use generous margin so morphing neighbor patches and shadow-horizon stay ready
      const cullR = node.boundRadius * 1.15;
      for (let i = 0; i < 5; i++) { // Check left, right, bottom, top, near (skip far since log depth handles huge far)
        const p = frustumPlanes[i];
        if (p[0] * rx + p[1] * ry + p[2] * rz + p[3] < -cullR) {
          return;
        }
      }

      // 3. Should this node split into 4 children?
      const wantSplit = node.level < MAX_LOD_LEVEL && nearDist < node.splitDist;

      if (wantSplit) {
        if (!node.children) {
          const hs = node.size * 0.5;
          node.children = [
            new QuadNode(node.faceId, node.level + 1, node.u0,      node.v0,      hs, node),
            new QuadNode(node.faceId, node.level + 1, node.u0 + hs, node.v0,      hs, node),
            new QuadNode(node.faceId, node.level + 1, node.u0,      node.v0 + hs, hs, node),
            new QuadNode(node.faceId, node.level + 1, node.u0 + hs, node.v0 + hs, hs, node),
          ];
        }

        // Only descend to children if ALL 4 children can have meshes ready (or are subdividing further),
        // otherwise render this parent cleanly until children finish building (zero holes ever!)
        let canDescend = true;
        for (let i = 0; i < 4; i++) {
          const c = node.children[i];
          if (!c.meshBuilt) {
            if (this.builtThisFrame < maxBuilds) {
              this.buildNodeMesh(c);
            } else {
              canDescend = false;
            }
          }
        }

        if (canDescend) {
          for (let i = 0; i < 4; i++) {
            traverse(node.children[i]);
          }
          return;
        }
      }

      // Render this node as a leaf
      if (!node.meshBuilt) {
        this.buildNodeMesh(node);
      }
      node._sortDist = nearDist;
      this.visibleNodes.push(node);
      if (node.level > this.maxActiveLevel) {
        this.maxActiveLevel = node.level;
        this.minPatchWidth = node.nominalWidth;
      }
    };

    // Make sure all 6 root meshes exist immediately
    for (let f = 0; f < 6; f++) {
      if (!this.roots[f].meshBuilt) {
        this.buildNodeMesh(this.roots[f]);
      }
      traverse(this.roots[f]);
    }

    // Sort front-to-back to minimize fragment overdraw
    this.visibleNodes.sort((a, b) => a._sortDist - b._sortDist);

    // Prune stale deep caches to keep GPU memory bounded (< ~600 patches cached)
    if (this.allMeshNodes.size > 680) {
      const pruneAge = 180;
      const prune = (node) => {
        if (!node.children) return;
        let allOld = true;
        for (let i = 0; i < 4; i++) {
          const c = node.children[i];
          if (this.frameCounter - c.lastUsedFrame < pruneAge) {
            allOld = false;
          }
        }
        if (allOld) {
          for (let i = 0; i < 4; i++) this.freeSubtree(node.children[i]);
          node.children = null;
        } else {
          for (let i = 0; i < 4; i++) prune(node.children[i]);
        }
      };
      for (let f = 0; f < 6; f++) prune(this.roots[f]);
    }
  }
}
