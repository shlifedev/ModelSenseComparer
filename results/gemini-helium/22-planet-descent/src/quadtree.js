// 6-face Cube-Sphere CDLOD Quadtree with Float64 vertex generation,
// Floating-Origin Relative-To-Eye (RTE) VBOs, continuous morph deltas,
// crack-proof skirts, and a WebGL2 TEXTURE_2D_ARRAY LRU cache.

import {
  v3Dist, v3Len, v3Normalize, cubeUVToDir, clamp
} from './math64.js';
import {
  R_PLANET, MAX_TERRAIN_HEIGHT, MIN_TERRAIN_HEIGHT,
  evaluateTerrain, computeSurfaceNormal, computeBiomeAlbedo
} from './terrain.js';

export const GRID_SEG = 16;                // 16x16 quads per patch (17x17 interior verts)
export const GRID_VERTS = GRID_SEG + 1;    // 17
export const TEX_STRIDE = 2;               // 33x33 data texture per patch (fast + crisp)
export const TEX_SIZE = GRID_SEG * TEX_STRIDE + 1; // 33
export const MAX_LOD = 20;                 // L=20 -> ~9m patch (~0.56m vertex step, ~0.28m texel step)
export const MAX_LAYERS = 1536;            // Max cached terrain patches in GPU arrays (~13.4 MB VRAM)
export const SPLIT_FACTOR = 2.15;          // Patch splits when dist < patchWidth * SPLIT_FACTOR

// Vertex format (14 floats = 56 bytes per vertex):
//   0..2: aPosRel      (vec3) pos64 - patchOrigin64
//   3..5: aMorphDelta  (vec3) parentPos64 - pos64
//   6..8: aNormal      (vec3) unit surface normal
//   9..10: aUV         (vec2) patch UV in [0, 1]
//   11: aElev          (float) elevation relative to sea level (meters)
//   12: aSand          (float) sand mask
//   13: aRock          (float) rock mask
//   14: aSnow          (float) snow mask
//   15: aCanyon        (float) canyon strata mask
// Total = 16 floats = 64 bytes (nicely aligned!)
export const VERT_FLOATS = 16;

// Precomputed shared index buffer for 17x17 grid + 4-edge skirts
function buildSharedIndices() {
  const indices = [];
  const W = GRID_VERTS;

  // Interior quads (16x16 = 512 tris), consistent winding outward
  for (let j = 0; j < GRID_SEG; j++) {
    for (let i = 0; i < GRID_SEG; i++) {
      const a = j * W + i;
      const b = a + 1;
      const c = a + W;
      const d = c + 1;
      // Alternating diagonal improves visual isotropy and aligns with CDLOD parent morph
      if (((i + j) & 1) === 0) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  // Skirt quads along 4 borders (indices appended after interior 289 verts)
  const skirtBase = W * W;
  // Bottom edge (j = 0): skirt verts [skirtBase + 0 .. skirtBase + 16]
  for (let i = 0; i < GRID_SEG; i++) {
    const t0 = i;
    const t1 = i + 1;
    const s0 = skirtBase + i;
    const s1 = skirtBase + i + 1;
    indices.push(t0, s0, s1, t0, s1, t1);
  }
  // Top edge (j = GRID_SEG): skirt verts [skirtBase + 17 .. skirtBase + 33]
  const topOff = skirtBase + W;
  for (let i = 0; i < GRID_SEG; i++) {
    const t0 = GRID_SEG * W + i;
    const t1 = t0 + 1;
    const s0 = topOff + i;
    const s1 = topOff + i + 1;
    indices.push(t0, t1, s1, t0, s1, s0);
  }
  // Left edge (i = 0): skirt verts [skirtBase + 34 .. skirtBase + 50]
  const leftOff = skirtBase + W * 2;
  for (let j = 0; j < GRID_SEG; j++) {
    const t0 = j * W;
    const t1 = (j + 1) * W;
    const s0 = leftOff + j;
    const s1 = leftOff + j + 1;
    indices.push(t0, t1, s1, t0, s1, s0);
  }
  // Right edge (i = GRID_SEG): skirt verts [skirtBase + 51 .. skirtBase + 67]
  const rightOff = skirtBase + W * 3;
  for (let j = 0; j < GRID_SEG; j++) {
    const t0 = j * W + GRID_SEG;
    const t1 = (j + 1) * W + GRID_SEG;
    const s0 = rightOff + j;
    const s1 = rightOff + j + 1;
    indices.push(t0, s0, s1, t0, s1, t1);
  }

  return new Uint16Array(indices);
}

// Reusable scratch buffers for zero-GC patch building
const _eval = new Float64Array(8);
const _nrm = [0, 0, 0];
const _alb = [0, 0, 0];
const _dir = [0, 0, 0];
const _posArr = new Float64Array(GRID_VERTS * GRID_VERTS * 3);
const _elevArr = new Float64Array(GRID_VERTS * GRID_VERTS);
const _nrmArr = new Float64Array(GRID_VERTS * GRID_VERTS * 3);
const _biomeArr = new Float64Array(GRID_VERTS * GRID_VERTS * 4);
const _vertBuf = new Float32Array((GRID_VERTS * GRID_VERTS + GRID_VERTS * 4) * VERT_FLOATS);
const _albedoPixels = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
const _normalPixels = new Uint8Array(TEX_SIZE * TEX_SIZE * 4);
const _texElev = new Float64Array(TEX_SIZE * TEX_SIZE);
const _texDir = new Float64Array(TEX_SIZE * TEX_SIZE * 3);

function patchArcWidth(level) {
  // Approximate arc width of a cube face patch at equator
  return (Math.PI * 0.5 * R_PLANET) / (1 << level);
}

export class TerrainQuadtree {
  constructor(gl) {
    this.gl = gl;
    this.indices = buildSharedIndices();
    this.indexCount = this.indices.length;

    // Shared EBO for all patches
    this.ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STATIC_DRAW);

    // Pooled TEXTURE_2D_ARRAY for patch albedo (RGB) + river/wetness (A)
    this.albedoArray = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoArray);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, TEX_SIZE, TEX_SIZE, MAX_LAYERS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Pooled TEXTURE_2D_ARRAY for patch world normal (RGB packed) + slope (A)
    this.normalArray = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.normalArray);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, TEX_SIZE, TEX_SIZE, MAX_LAYERS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Free texture layer indices
    this.freeLayers = [];
    for (let i = MAX_LAYERS - 1; i >= 0; i--) this.freeLayers.push(i);

    // Patch cache keyed by "face:level:ix:iy"
    this.cache = new Map();
    this.frameId = 0;

    // 6 root cube faces
    this.roots = [];
    for (let f = 0; f < 6; f++) {
      this.roots.push(this._makeNode(f, 0, 0, 0));
    }

    // Current frame render list & stats
    this.renderList = [];
    this.stats = {
      activePatches: 0,
      cachedPatches: 0,
      maxLod: 0,
      builtThisFrame: 0,
      triangles: 0,
    };
  }

  _makeNode(face, level, ix, iy) {
    const key = `${face}:${level}:${ix}:${iy}`;
    const span = 2.0 / (1 << level);
    const u0 = -1.0 + ix * span;
    const v0 = -1.0 + iy * span;
    const u1 = u0 + span;
    const v1 = v0 + span;
    const uc = (u0 + u1) * 0.5;
    const vc = (v0 + v1) * 0.5;
    const centerDir = cubeUVToDir(face, uc, vc, [0, 0, 0]);
    const approxWidth = patchArcWidth(level);

    // Rough bounding radius on sphere around center (generous to include mountains)
    const c00 = cubeUVToDir(face, u0, v0, [0, 0, 0]);
    const c10 = cubeUVToDir(face, u1, v0, [0, 0, 0]);
    const c01 = cubeUVToDir(face, u0, v1, [0, 0, 0]);
    const c11 = cubeUVToDir(face, u1, v1, [0, 0, 0]);
    const r = R_PLANET;
    const maxChord = Math.max(
      Math.hypot((c00[0] - centerDir[0]) * r, (c00[1] - centerDir[1]) * r, (c00[2] - centerDir[2]) * r),
      Math.hypot((c10[0] - centerDir[0]) * r, (c10[1] - centerDir[1]) * r, (c10[2] - centerDir[2]) * r),
      Math.hypot((c01[0] - centerDir[0]) * r, (c01[1] - centerDir[1]) * r, (c01[2] - centerDir[2]) * r),
      Math.hypot((c11[0] - centerDir[0]) * r, (c11[1] - centerDir[1]) * r, (c11[2] - centerDir[2]) * r)
    );

    const centerElev = evaluateTerrain(centerDir[0], centerDir[1], centerDir[2], approxWidth / GRID_SEG, null);
    const originR = R_PLANET + centerElev;

    return {
      key, face, level, ix, iy,
      u0, v0, u1, v1, uc, vc,
      centerDir,
      origin: [centerDir[0] * originR, centerDir[1] * originR, centerDir[2] * originR],
      sphereCenter: [centerDir[0] * R_PLANET, centerDir[1] * R_PLANET, centerDir[2] * R_PLANET],
      boundRadius: maxChord + MAX_TERRAIN_HEIGHT,
      actualBoundRadius: maxChord + 600,
      minElev: MIN_TERRAIN_HEIGHT,
      maxElev: MAX_TERRAIN_HEIGHT,
      width: approxWidth,
      centerElev,
      hasOcean: false,
      gpuReady: false,
      vao: null,
      vbo: null,
      layer: -1,
      children: null,
      lastUsedFrame: 0,
    };
  }

  _buildPatchGPU(node) {
    if (node.gpuReady) return true;
    const gl = this.gl;

    // Ensure free texture layer (evict LRU inactive patch ONLY from older frames!)
    if (this.freeLayers.length === 0) {
      if (!this._evictLRU()) return false;
    }
    const layer = this.freeLayers.pop();

    const { face, u0, v0, u1, v1, width, origin } = node;
    const stepM = width / (TEX_SIZE - 1);
    const maxFreq = Math.max(0.2, stepM);

    let minE = Infinity;
    let maxE = -Infinity;
    let hasOcean = false;

    // 1. Sample exact Float64 height & biomes across 33x33 patch grid
    for (let j = 0; j < TEX_SIZE; j++) {
      const vt = j / (TEX_SIZE - 1);
      const v = v0 + (v1 - v0) * vt;
      for (let i = 0; i < TEX_SIZE; i++) {
        const ut = i / (TEX_SIZE - 1);
        const u = u0 + (u1 - u0) * ut;
        cubeUVToDir(face, u, v, _dir);
        const idx = j * TEX_SIZE + i;
        _texDir[idx * 3] = _dir[0];
        _texDir[idx * 3 + 1] = _dir[1];
        _texDir[idx * 3 + 2] = _dir[2];

        const elev = evaluateTerrain(_dir[0], _dir[1], _dir[2], maxFreq, _eval);
        _texElev[idx] = elev;
        if (elev < minE) minE = elev;
        if (elev > maxE) maxE = elev;
        if (elev < 1.0) hasOcean = true;

        // Temporary biome values saved into _normalPixels before normal pass
        const px = idx * 4;
        _albedoPixels[px] = Math.round(clamp(_eval[1], 0, 1) * 255);     // moisture
        _albedoPixels[px + 1] = Math.round(clamp(_eval[2], 0, 1) * 255); // temp
        _albedoPixels[px + 2] = Math.round(clamp(_eval[3], 0, 1) * 255); // rockness
        _albedoPixels[px + 3] = Math.round(clamp(_eval[7], 0, 1) * 255); // riverMask
        _normalPixels[px] = Math.round(clamp(_eval[4], 0, 1) * 255);     // snowMask
        _normalPixels[px + 1] = Math.round(clamp(_eval[5], 0, 1) * 255); // sandMask
        _normalPixels[px + 2] = Math.round(clamp(_eval[6], 0, 1) * 255); // canyonStrata
      }
    }

    // Refine patch bounding sphere using actual sampled elevation range
    const midE = 0.5 * (minE + maxE);
    const halfSpanE = Math.max(1.0, 0.5 * (maxE - minE));
    node.minElev = minE;
    node.maxElev = maxE;
    node.hasOcean = hasOcean;
    const midR = R_PLANET + midE;
    node.origin[0] = node.centerDir[0] * midR;
    node.origin[1] = node.centerDir[1] * midR;
    node.origin[2] = node.centerDir[2] * midR;
    node.actualBoundRadius = node.boundRadius - MAX_TERRAIN_HEIGHT + halfSpanE + width * 0.15 + 20.0;

    // 2. Compute smooth normals (exact Float64 finite difference on border + interior central diff)
    // Using exact Float64 normal evaluation on texel boundaries guarantees ZERO seam between patches!
    for (let j = 0; j < TEX_SIZE; j++) {
      for (let i = 0; i < TEX_SIZE; i++) {
        const idx = j * TEX_SIZE + i;
        const dx = _texDir[idx * 3];
        const dy = _texDir[idx * 3 + 1];
        const dz = _texDir[idx * 3 + 2];

        let nx, ny, nz;
        if (i > 0 && i < TEX_SIZE - 1 && j > 0 && j < TEX_SIZE - 1) {
          // Fast interior tangent gradient from neighbors
          const idxL = idx - 1, idxR = idx + 1;
          const idxD = idx - TEX_SIZE, idxU = idx + TEX_SIZE;
          const hL = _texElev[idxL], hR = _texElev[idxR];
          const hD = _texElev[idxD], hU = _texElev[idxU];
          // Build exact tangent vectors from neighbor dirs on sphere
          let ex = _texDir[idxR * 3] - _texDir[idxL * 3];
          let ey = _texDir[idxR * 3 + 1] - _texDir[idxL * 3 + 1];
          let ez = _texDir[idxR * 3 + 2] - _texDir[idxL * 3 + 2];
          const elen = Math.hypot(ex, ey, ez) * R_PLANET;
          const invE = elen > 0 ? 1 / elen : 0;
          const ux = _texDir[idxU * 3] - _texDir[idxD * 3];
          const uy = _texDir[idxU * 3 + 1] - _texDir[idxD * 3 + 1];
          const uz = _texDir[idxU * 3 + 2] - _texDir[idxD * 3 + 2];
          const ulen = Math.hypot(ux, uy, uz) * R_PLANET;
          const invU = ulen > 0 ? 1 / ulen : 0;

          const dhE = (hR - hL) * invE;
          const dhU = (hU - hD) * invU;
          const eNorm = 1 / (Math.hypot(ex, ey, ez) || 1);
          const uNorm = 1 / (Math.hypot(ux, uy, uz) || 1);
          nx = dx - (ex * eNorm) * dhE - (ux * uNorm) * dhU;
          ny = dy - (ey * eNorm) * dhE - (uy * uNorm) * dhU;
          nz = dz - (ez * eNorm) * dhE - (uz * uNorm) * dhU;
          const nl = 1 / (Math.hypot(nx, ny, nz) || 1);
          nx *= nl; ny *= nl; nz *= nl;
        } else {
          // Exact border normal so adjacent patches agree seamlessly
          computeSurfaceNormal(dx, dy, dz, stepM, _nrm);
          nx = _nrm[0]; ny = _nrm[1]; nz = _nrm[2];
        }

        const slope = clamp(1.0 - (nx * dx + ny * dy + nz * dz), 0, 1);
        const px = idx * 4;
        const moisture = _albedoPixels[px] / 255;
        const temp = _albedoPixels[px + 1] / 255;
        const rockness = _albedoPixels[px + 2] / 255;
        const riverMask = _albedoPixels[px + 3] / 255;
        const snowMask = _normalPixels[px] / 255;
        const sandMask = _normalPixels[px + 1] / 255;
        const canyonStrata = _normalPixels[px + 2] / 255;

        computeBiomeAlbedo(_texElev[idx], slope, moisture, temp, rockness, snowMask, sandMask, canyonStrata, riverMask, _alb);
        _albedoPixels[px] = Math.round(clamp(_alb[0], 0, 1) * 255);
        _albedoPixels[px + 1] = Math.round(clamp(_alb[1], 0, 1) * 255);
        _albedoPixels[px + 2] = Math.round(clamp(_alb[2], 0, 1) * 255);
        _albedoPixels[px + 3] = Math.round(clamp(riverMask, 0, 1) * 255);

        _normalPixels[px] = Math.round(clamp(nx * 0.5 + 0.5, 0, 1) * 255);
        _normalPixels[px + 1] = Math.round(clamp(ny * 0.5 + 0.5, 0, 1) * 255);
        _normalPixels[px + 2] = Math.round(clamp(nz * 0.5 + 0.5, 0, 1) * 255);
        _normalPixels[px + 3] = Math.round(clamp(slope * 2.5, 0, 1) * 255);

        // Save exact sub-sampled vertex attributes at stride TEX_STRIDE
        if ((i % TEX_STRIDE) === 0 && (j % TEX_STRIDE) === 0) {
          const vi = (j / TEX_STRIDE) * GRID_VERTS + (i / TEX_STRIDE);
          const rr = R_PLANET + _texElev[idx];
          _posArr[vi * 3] = dx * rr - origin[0];
          _posArr[vi * 3 + 1] = dy * rr - origin[1];
          _posArr[vi * 3 + 2] = dz * rr - origin[2];
          _elevArr[vi] = _texElev[idx];
          _nrmArr[vi * 3] = nx;
          _nrmArr[vi * 3 + 1] = ny;
          _nrmArr[vi * 3 + 2] = nz;
          _biomeArr[vi * 4] = sandMask;
          _biomeArr[vi * 4 + 1] = rockness;
          _biomeArr[vi * 4 + 2] = snowMask;
          _biomeArr[vi * 4 + 3] = canyonStrata;
        }
      }
    }

    // 3. Build interleaved vertex buffer with CDLOD morph deltas
    let off = 0;
    const W = GRID_VERTS;
    const writeVert = (vi, u, v, px, py, pz, mdx, mdy, mdz, elevOffset) => {
      _vertBuf[off++] = px;
      _vertBuf[off++] = py;
      _vertBuf[off++] = pz;
      _vertBuf[off++] = mdx;
      _vertBuf[off++] = mdy;
      _vertBuf[off++] = mdz;
      _vertBuf[off++] = _nrmArr[vi * 3];
      _vertBuf[off++] = _nrmArr[vi * 3 + 1];
      _vertBuf[off++] = _nrmArr[vi * 3 + 2];
      _vertBuf[off++] = u;
      _vertBuf[off++] = v;
      _vertBuf[off++] = _elevArr[vi] + elevOffset;
      _vertBuf[off++] = _biomeArr[vi * 4];
      _vertBuf[off++] = _biomeArr[vi * 4 + 1];
      _vertBuf[off++] = _biomeArr[vi * 4 + 2];
      _vertBuf[off++] = _biomeArr[vi * 4 + 3];
    };

    for (let j = 0; j < W; j++) {
      const vt = j / GRID_SEG;
      for (let i = 0; i < W; i++) {
        const ut = i / GRID_SEG;
        const vi = j * W + i;
        const px = _posArr[vi * 3];
        const py = _posArr[vi * 3 + 1];
        const pz = _posArr[vi * 3 + 2];

        // Compute parent-grid morph target (exact matching for even/odd indices)
        let tx = px, ty = py, tz = pz;
        const io = (i & 1) !== 0;
        const jo = (j & 1) !== 0;
        if (io && !jo) {
          const a = vi - 1, b = vi + 1;
          tx = 0.5 * (_posArr[a * 3] + _posArr[b * 3]);
          ty = 0.5 * (_posArr[a * 3 + 1] + _posArr[b * 3 + 1]);
          tz = 0.5 * (_posArr[a * 3 + 2] + _posArr[b * 3 + 2]);
        } else if (!io && jo) {
          const a = vi - W, b = vi + W;
          tx = 0.5 * (_posArr[a * 3] + _posArr[b * 3]);
          ty = 0.5 * (_posArr[a * 3 + 1] + _posArr[b * 3 + 1]);
          tz = 0.5 * (_posArr[a * 3 + 2] + _posArr[b * 3 + 2]);
        } else if (io && jo) {
          // Diagonal midpoint
          const a = vi - W - 1, b = vi + W + 1;
          tx = 0.5 * (_posArr[a * 3] + _posArr[b * 3]);
          ty = 0.5 * (_posArr[a * 3 + 1] + _posArr[b * 3 + 1]);
          tz = 0.5 * (_posArr[a * 3 + 2] + _posArr[b * 3 + 2]);
        }

        writeVert(vi, ut, vt, px, py, pz, tx - px, ty - py, tz - pz, 0);
      }
    }

    // 4. Downward skirts along 4 borders (eliminates any LOD cracks permanently)
    const skirtDepth = clamp(width * 0.045, 0.25, 2_800.0);
    const cd = node.centerDir;
    const writeSkirt = (i, j) => {
      const vi = j * W + i;
      const ut = i / GRID_SEG;
      const vt = j / GRID_SEG;
      const px = _posArr[vi * 3] - cd[0] * skirtDepth;
      const py = _posArr[vi * 3 + 1] - cd[1] * skirtDepth;
      const pz = _posArr[vi * 3 + 2] - cd[2] * skirtDepth;
      writeVert(vi, ut, vt, px, py, pz, 0, 0, 0, 0);
    };
    for (let i = 0; i < W; i++) writeSkirt(i, 0);
    for (let i = 0; i < W; i++) writeSkirt(i, GRID_SEG);
    for (let j = 0; j < W; j++) writeSkirt(0, j);
    for (let j = 0; j < W; j++) writeSkirt(GRID_SEG, j);

    // 5. Upload VAO/VBO & TEXTURE_2D_ARRAY layers
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, _vertBuf, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ebo);

    const stride = VERT_FLOATS * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);   // aPosRel
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);  // aMorphDelta
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);  // aNormal
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 36);  // aUV
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 44);  // aElev
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, stride, 48);  // aBiomes
    gl.bindVertexArray(null);

    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoArray);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, TEX_SIZE, TEX_SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, _albedoPixels);

    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.normalArray);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, TEX_SIZE, TEX_SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, _normalPixels);

    node.vao = vao;
    node.vbo = vbo;
    node.layer = layer;
    node.gpuReady = true;
    this.cache.set(node.key, node);
    return true;
  }

  _evictLRU() {
    let oldest = null;
    let oldestFrame = Infinity;
    for (const node of this.cache.values()) {
      if (node.level > 0 && node.lastUsedFrame < this.frameId - 2 && node.lastUsedFrame < oldestFrame) {
        oldestFrame = node.lastUsedFrame;
        oldest = node;
      }
    }
    if (!oldest) {
      for (const node of this.cache.values()) {
        if (node.level > 0 && node.lastUsedFrame < this.frameId && node.lastUsedFrame < oldestFrame) {
          oldestFrame = node.lastUsedFrame;
          oldest = node;
        }
      }
    }
    if (!oldest) return false;
    const gl = this.gl;
    if (oldest.vao) gl.deleteVertexArray(oldest.vao);
    if (oldest.vbo) gl.deleteBuffer(oldest.vbo);
    oldest.vao = null;
    oldest.vbo = null;
    if (oldest.layer >= 0) this.freeLayers.push(oldest.layer);
    oldest.layer = -1;
    oldest.gpuReady = false;
    this.cache.delete(oldest.key);
    return true;
  }

  _sphereInFrustum(cx, cy, cz, radius, planes) {
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      if (p[0] * cx + p[1] * cy + p[2] * cz + p[3] < -radius) return false;
    }
    return true;
  }

  // Horizon occlusion test: culls patches cleanly behind the 6,000km sphere curvature.
  // Note: tangent dot product dot(camUp, horizonDir) = R / camR (cosine of horizon angle!).
  _isBehindHorizon(node, camPos, camR) {
    if (node.level < 3) return false;
    const pr = R_PLANET - 5000;
    const horizonCos = clamp(pr / camR, -1, 1);
    const nx = camPos[0] / camR, ny = camPos[1] / camR, nz = camPos[2] / camR;
    const dot = node.centerDir[0] * nx + node.centerDir[1] * ny + node.centerDir[2] * nz;
    const patchAng = (node.width * 0.85) / R_PLANET + 0.08;
    const maxAngle = Math.acos(horizonCos) + patchAng + 0.14;
    if (maxAngle >= Math.PI) return false;
    return dot < Math.cos(maxAngle);
  }

  // Update visible patch list and build missing patches within a millisecond budget.
  // Pass instant=true on camera teleports (?shot=1..6) so frame 1 is 100% full detail!
  update(camPos, frustumPlanes, budgetMs = 8.0, instant = false) {
    this.frameId++;
    this.renderList.length = 0;

    const camR = v3Len(camPos);
    const tStart = performance.now();
    let built = 0;
    let maxLod = 0;

    const visit = (node) => {
      node.lastUsedFrame = this.frameId;

      // Ensure root/current node is built if needed (allow instant fallback for parents)
      if (!node.gpuReady) {
        if (instant || built === 0 || (performance.now() - tStart) < budgetMs) {
          if (!this._buildPatchGPU(node)) return false;
          built++;
        } else {
          return false;
        }
      }

      // Frustum culling in RTE space
      const rx = node.origin[0] - camPos[0];
      const ry = node.origin[1] - camPos[1];
      const rz = node.origin[2] - camPos[2];
      const rad = node.gpuReady ? node.actualBoundRadius : node.boundRadius;
      if (!this._sphereInFrustum(rx, ry, rz, rad, frustumPlanes)) {
        return true;
      }

      // Horizon culling on far side of planet
      if (this._isBehindHorizon(node, camPos, camR)) {
        return true;
      }

      // Distance from camera to nearest horizontal edge of patch (do NOT subtract MAX_TERRAIN_HEIGHT 7500m!)
      const centerDist = Math.hypot(rx, ry, rz);
      const splitRad = node.width * 0.72;
      const dist = Math.max(0, centerDist - splitRad);
      const splitDist = node.width * SPLIT_FACTOR;
      const forceOrbitSplit = camR > R_PLANET + 2_000_000 && node.level < 3;

      if (node.level < MAX_LOD && (forceOrbitSplit || dist < splitDist)) {
        if (!node.children) {
          const nl = node.level + 1;
          const bx = node.ix * 2;
          const by = node.iy * 2;
          node.children = [
            this._makeNode(node.face, nl, bx, by),
            this._makeNode(node.face, nl, bx + 1, by),
            this._makeNode(node.face, nl, bx, by + 1),
            this._makeNode(node.face, nl, bx + 1, by + 1),
          ];
        }

        // Check if all 4 children can be built within budget (never leave a hole!)
        let allReady = true;
        for (let c = 0; c < 4; c++) {
          const child = node.children[c];
          child.lastUsedFrame = this.frameId;
          if (!child.gpuReady) {
            if (instant || (performance.now() - tStart) < budgetMs) {
              if (!this._buildPatchGPU(child)) {
                allReady = false;
                break;
              }
              built++;
            } else {
              allReady = false;
            }
          }
        }

        if (allReady) {
          for (let c = 0; c < 4; c++) {
            visit(node.children[c]);
          }
          return true;
        }
      }

      // Render this leaf patch (keep orbit patches un-morphed on true curved sphere!)
      if (node.gpuReady) {
        if (node.level <= 4) {
          node.morphStart = 1e12;
          node.morphEnd = 2e12;
        } else {
          node.morphStart = node.width * SPLIT_FACTOR * 0.72;
          node.morphEnd = node.width * SPLIT_FACTOR * 0.99;
        }
        this.renderList.push(node);
        if (node.level > maxLod) maxLod = node.level;
      }
      return true;
    };

    for (let f = 0; f < 6; f++) {
      visit(this.roots[f]);
    }

    // Sort front-to-back to maximize hardware early-Z efficiency
    this.renderList.sort((a, b) => {
      const da = Math.hypot(a.origin[0] - camPos[0], a.origin[1] - camPos[1], a.origin[2] - camPos[2]);
      const db = Math.hypot(b.origin[0] - camPos[0], b.origin[1] - camPos[1], b.origin[2] - camPos[2]);
      return da - db;
    });

    this.stats.activePatches = this.renderList.length;
    this.stats.cachedPatches = this.cache.size;
    this.stats.maxLod = maxLod;
    this.stats.builtThisFrame = built;
    this.stats.triangles = this.renderList.length * (this.indexCount / 3);
  }
}
