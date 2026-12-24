// Core WebGL2 Planetary Descent Renderer.
// Supports:
//  - EXT_clip_control Reversed-Z infinite 32-bit Float depth (fallback: Logarithmic depth)
//  - HDR RGBA16F scene target + Depth 32F target
//  - Half-res volumetric clouds + depth-aware bilateral upsample
//  - Exact cancellation-free ray-sphere ocean pass
//  - Instanced 3D procedural coastal boulders around camera when near ground
//  - EXT_disjoint_timer_query_webgl2 GPU timing

import {
  v3Len, v3Normalize, v3Dot,
  mat4FromBasis, mat4Transpose3, mat4PerspectiveReversedZInfinite, mat4PerspectiveStandard,
  mat4Mul, extractFrustumPlanes, computeSphereParams, clamp
} from './math64.js';
import {
  R_PLANET, R_ATMO, CLOUD_BOTTOM, CLOUD_TOP, BEACH_FRAME,
  beachLocalToDir, sampleGroundHeightAtDir
} from './terrain.js';
import { TerrainQuadtree } from './quadtree.js';
import { generateProceduralTextures } from './textures.js';
import { createAtmosphereLUTs } from './atmosphere.js';
import { TERRAIN_VS, TERRAIN_FS } from './shaders/terrain.glsl.js';
import { BOULDER_VS, BOULDER_FS } from './shaders/boulder.glsl.js';
import { OCEAN_FS } from './shaders/ocean.glsl.js';
import { CLOUD_FS, COMPOSITE_FS } from './shaders/clouds.glsl.js';
import { hash3i, gradNoise3 } from './noise.js';

const FULLSCREEN_VS = `#version 300 es
out vec2 vUV;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUV = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

function compileShader(gl, type, src, label) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`[${label}] Shader compile error:\n${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc, label) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc, label + ' VS'));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, label + ' FS'));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`[${label}] Program link error:\n${gl.getProgramInfoLog(prog)}`);
  }
  // Cache uniform locations lazily via Proxy-like map
  const locs = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (info) locs[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, u: locs };
}

// Generate a procedural displaced icosphere mesh for instanced beach boulders/rocks
function createBoulderMesh(gl) {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => {
    const l = Math.hypot(p[0], p[1], p[2]);
    return [p[0] / l, p[1] / l, p[2] / l];
  });
  let tris = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  // 2 subdivisions -> 320 tris per boulder (crisp natural rock silhouette)
  for (let s = 0; s < 2; s++) {
    const cache = new Map();
    const mid = (a, b) => {
      const k = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (cache.has(k)) return cache.get(k);
      const va = verts[a], vb = verts[b];
      const mx = (va[0] + vb[0]) * 0.5, my = (va[1] + vb[1]) * 0.5, mz = (va[2] + vb[2]) * 0.5;
      const l = Math.hypot(mx, my, mz);
      const idx = verts.length;
      verts.push([mx / l, my / l, mz / l]);
      cache.set(k, idx);
      return idx;
    };
    const next = [];
    for (const [a, b, c] of tris) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    tris = next;
  }
  // Angular weathered rock displacement
  verts = verts.map(([x, y, z]) => {
    const n = gradNoise3(x * 1.9 + 1.1, y * 1.9 - 0.7, z * 1.9 + 2.3) * 0.24
      + gradNoise3(x * 4.2 - 3.1, y * 4.2 + 2.1, z * 4.2 - 1.5) * 0.09;
    const flatBottom = y < -0.25 ? 0.68 : 1.0;
    const r = Math.max(0.55, (1.0 + n)) * flatBottom;
    return [x * r, y * r * 0.74, z * r];
  });
  // Unshared triangles for sharp faceted granite normals blended slightly smooth
  const data = new Float32Array(tris.length * 3 * 6);
  let off = 0;
  for (const [ia, ib, ic] of tris) {
    const a = verts[ia], b = verts[ib], c = verts[ic];
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
    const fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
    let fnx = ey * fz - ez * fy, fny = ez * fx - ex * fz, fnz = ex * fy - ey * fx;
    const fl = 1 / (Math.hypot(fnx, fny, fnz) || 1);
    fnx *= fl; fny *= fl; fnz *= fl;
    for (const v of [a, b, c]) {
      const vl = 1 / (Math.hypot(v[0], v[1], v[2]) || 1);
      // 55% smooth radial + 45% faceted edge catches grazing sunset beautifully
      let nx = v[0] * vl * 0.55 + fnx * 0.45;
      let ny = v[1] * vl * 0.55 + fny * 0.45;
      let nz = v[2] * vl * 0.55 + fnz * 0.45;
      const nl = 1 / (Math.hypot(nx, ny, nz) || 1);
      data[off++] = v[0]; data[off++] = v[1]; data[off++] = v[2];
      data[off++] = nx * nl; data[off++] = ny * nl; data[off++] = nz * nl;
    }
  }
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

  // Per-instance buffer (max 220 boulders around camera near ground)
  const instStride = 14; // 3 posRelCam + 4 scaleYaw + 3 posRelAnchor + 4 colorFade
  const instBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, 220 * instStride * 4, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, instStride * 4, 0); gl.vertexAttribDivisor(2, 1);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, instStride * 4, 12); gl.vertexAttribDivisor(3, 1);
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, instStride * 4, 28); gl.vertexAttribDivisor(4, 1);
  gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, instStride * 4, 40); gl.vertexAttribDivisor(5, 1);
  gl.bindVertexArray(null);

  return { vao, instBuf, vertCount: tris.length * 3, instStride, maxInstances: 220 };
}

export class PlanetRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      depth: false,
      stencil: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // allows clean screenshot reads
    });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }
    this.gl = gl;

    // Detect depth precision extensions
    this.clipControlExt = gl.getExtension('EXT_clip_control');
    this.colorFloatExt = gl.getExtension('EXT_color_buffer_float');
    this.floatLinearExt = gl.getExtension('OES_texture_float_linear');
    this.timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2');

    this.useRevZ = !!this.clipControlExt && !!this.colorFloatExt;
    if (this.useRevZ) {
      this.clipControlExt.clipControlEXT(
        this.clipControlExt.LOWER_LEFT_EXT,
        this.clipControlExt.ZERO_TO_ONE_EXT
      );
    }

    this.depthModeName = this.useRevZ ? 'Rev-Z 32F' : 'LogDepth 32F';
    this.debugMode = 0; // 0:Final 1:PatchSize 2:Depth 3:AtmoOnly 4:CloudsOnly
    this.exposure = 0.16;

    this.quadVAO = gl.createVertexArray();

    // Generate procedural textures & atmosphere LUTs on startup
    this.textures = generateProceduralTextures(gl, this.quadVAO);
    this.atmoLUTs = createAtmosphereLUTs(gl, this.quadVAO);

    // Compile shader programs (inject USE_LOG_DEPTH macro so Rev-Z 32F NEVER touches gl_FragDepth -> preserves Early-Z and Metal correctness!)
    const logDef = `#define USE_LOG_DEPTH ${this.useRevZ ? 0 : 1}\n`;
    const injectDefine = (src) => src.replace('#version 300 es\n', `#version 300 es\n${logDef}`);
    this.terrainProg = createProgram(gl, injectDefine(TERRAIN_VS), injectDefine(TERRAIN_FS), 'Terrain');
    this.boulderProg = createProgram(gl, injectDefine(BOULDER_VS), injectDefine(BOULDER_FS), 'Boulder');
    this.oceanProg = createProgram(gl, FULLSCREEN_VS, OCEAN_FS, 'Ocean');
    this.cloudProg = createProgram(gl, FULLSCREEN_VS, CLOUD_FS, 'Cloud');
    this.compProg = createProgram(gl, FULLSCREEN_VS, COMPOSITE_FS, 'Composite');

    // Terrain CDLOD quadtree + instanced boulders
    this.quadtree = new TerrainQuadtree(gl);
    this.boulderMesh = createBoulderMesh(gl);
    this.boulderData = new Float32Array(this.boulderMesh.maxInstances * this.boulderMesh.instStride);
    this.lastBoulderCell = '';
    this.boulderCache = [];
    this.boulderCount = 0;

    // GPU timer query ring (non-blocking async queries)
    this.gpuQueries = [];
    this.gpuTimeMs = null;

    // Render targets (allocated on first resize)
    this.width = 0;
    this.height = 0;
    this.halfW = 0;
    this.halfH = 0;
    this.rt = null;

    // Reusable matrices
    this._view = new Float32Array(16);
    this._invView = new Float32Array(16);
    this._proj = new Float32Array(16);
    this._vp = new Float32Array(16);

    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(240, Math.floor(this.canvas.clientHeight * dpr));
    if (w === this.width && h === this.height) return;

    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.halfW = Math.max(160, Math.ceil(w * 0.5));
    this.halfH = Math.max(120, Math.ceil(h * 0.5));

    const gl = this.gl;
    if (this.rt) {
      gl.deleteFramebuffer(this.rt.sceneFBO);
      gl.deleteFramebuffer(this.rt.oceanFBO);
      gl.deleteFramebuffer(this.rt.cloudFBO);
      gl.deleteTexture(this.rt.sceneCol);
      gl.deleteTexture(this.rt.oceanCol);
      gl.deleteTexture(this.rt.sceneDepth);
      gl.deleteTexture(this.rt.cloudCol);
    }

    const colFmt = this.colorFloatExt ? gl.RGBA16F : gl.RGBA8;
    const colType = this.colorFloatExt ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const makeTex = (tw, th, internalFmt, fmt, type, filter) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, tw, th, 0, fmt, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    const sceneCol = makeTex(w, h, colFmt, gl.RGBA, colType, gl.LINEAR);
    const oceanCol = makeTex(w, h, colFmt, gl.RGBA, colType, gl.LINEAR);
    const sceneDepth = makeTex(w, h, gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT, gl.NEAREST);
    const cloudCol = makeTex(this.halfW, this.halfH, colFmt, gl.RGBA, colType, gl.LINEAR);

    const sceneFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneCol, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepth, 0);

    const oceanFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, oceanFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, oceanCol, 0);

    const cloudFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cloudFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cloudCol, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.rt = { sceneFBO, oceanFBO, cloudFBO, sceneCol, oceanCol, sceneDepth, cloudCol };
  }

  // Deterministic Float64 boulder scatter around the camera on land near sea level / dunes / canyon floor
  _updateBoulders(camPos, camUp, agl, anchorPos) {
    if (agl > 180.0) {
      this.boulderCount = 0;
      return;
    }

    // Only rebuild spatial candidate set when camera moves > 8m
    const cellKey = `${Math.floor(camPos[0] / 8)}:${Math.floor(camPos[1] / 8)}:${Math.floor(camPos[2] / 8)}`;
    if (cellKey !== this.lastBoulderCell) {
      this.lastBoulderCell = cellKey;
      this.boulderCache.length = 0;

      // Local beach-aligned deterministic grid so boulders NEVER move or pop across frames!
      const ref = Math.abs(camUp[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
      const e = v3Normalize([0, 0, 0], [
        ref[1] * camUp[2] - ref[2] * camUp[1],
        ref[2] * camUp[0] - ref[0] * camUp[2],
        ref[0] * camUp[1] - ref[1] * camUp[0],
      ]);
      // Actually anchor boulder grid directly on BEACH_FRAME coords for absolute rock stability!
      const rCam = v3Len(camPos);
      const u = camPos[0] / rCam, v = camPos[1] / rCam, w = camPos[2] / rCam;
      // Only populate curated boulders around our local showcase area (< 45 km of beach)
      const beachCenter = beachLocalToDir(0, 0);
      const dotB = u * beachCenter[0] + v * beachCenter[1] + w * beachCenter[2];
      if (dotB > 0.9999) {
        const bRef = Math.abs(beachCenter[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
        const bE = v3Normalize([0, 0, 0], [
          bRef[1] * beachCenter[2] - bRef[2] * beachCenter[1],
          bRef[2] * beachCenter[0] - bRef[0] * beachCenter[2],
          bRef[0] * beachCenter[1] - bRef[1] * beachCenter[0],
        ]);
        const bN = v3Normalize([0, 0, 0], [
          beachCenter[1] * bE[2] - beachCenter[2] * bE[1],
          beachCenter[2] * bE[0] - beachCenter[0] * bE[2],
          beachCenter[0] * bE[1] - beachCenter[1] * bE[0],
        ]);
        const camEast = ((u - beachCenter[0]) * bE[0] + (v - beachCenter[1]) * bE[1] + (w - beachCenter[2]) * bE[2]) * R_PLANET;
        const camNorth = ((u - beachCenter[0]) * bN[0] + (v - beachCenter[1]) * bN[1] + (w - beachCenter[2]) * bN[2]) * R_PLANET;

        const CELL = 7.5;
        const ix0 = Math.floor(camEast / CELL);
        const iz0 = Math.floor(camNorth / CELL);
        const RAD = 12;

        // Place handcrafted hero foreground rocks right along the ?shot=6 sand ripples view!
        const heroRocks = [
          [16.2, -17.5, 0.82, 0.56, 0.66, 0.8],
          [10.2, -14.8, 1.12, 0.70, 0.86, 2.1],
          [19.5, -23.6, 0.58, 0.40, 0.50, 1.4],
          [6.5, -21.5, 1.32, 0.82, 0.96, 0.3],
          [21.8, -16.4, 0.44, 0.30, 0.38, 2.7],
          [13.4, -20.2, 0.52, 0.34, 0.46, 1.9],
        ];
        for (const [he, hn, sx, sy, sz, yaw] of heroRocks) {
          if (Math.hypot(he - camEast, hn - camNorth) < 110) {
            const d = beachLocalToDir(he, hn);
            const gh = sampleGroundHeightAtDir(d[0], d[1], d[2], 0.25);
            if (gh > -0.2) {
              const rr = R_PLANET + gh + sy * 0.10;
              this.boulderCache.push({
                pos: [d[0] * rr, d[1] * rr, d[2] * rr],
                sx, sy, sz, yaw,
                tint: [0.24, 0.21, 0.19],
              });
            }
          }
        }

        for (let dz = -RAD; dz <= RAD && this.boulderCache.length < this.boulderMesh.maxInstances; dz++) {
          for (let dx = -RAD; dx <= RAD && this.boulderCache.length < this.boulderMesh.maxInstances; dx++) {
            const ix = ix0 + dx;
            const iz = iz0 + dz;
            const h = hash3i(ix, iz, 42);
            if (h > 0.34) continue; // ~34% cells hold a rock
            const re = (ix + hash3i(ix, iz, 1)) * CELL;
            const rn = (iz + hash3i(ix, iz, 2)) * CELL;
            const d = beachLocalToDir(re, rn);
            const gh = sampleGroundHeightAtDir(d[0], d[1], d[2], 0.25);
            if (gh < -0.15) continue; // skip underwater
            const sBase = 0.14 + Math.pow(hash3i(ix, iz, 3), 2.2) * 0.95;
            const sx = sBase * (0.8 + 0.55 * hash3i(ix, iz, 4));
            const sy = sBase * (0.48 + 0.42 * hash3i(ix, iz, 5));
            const sz = sBase * (0.8 + 0.55 * hash3i(ix, iz, 6));
            const yaw = hash3i(ix, iz, 7) * Math.PI * 2;
            const shade = 0.72 + 0.48 * hash3i(ix, iz, 8);
            const rr = R_PLANET + gh + sy * 0.06; // sit firmly planted into the sand ripples
            this.boulderCache.push({
              pos: [d[0] * rr, d[1] * rr, d[2] * rr],
              sx, sy, sz, yaw,
              tint: [0.28 * shade, 0.24 * shade, 0.20 * shade],
            });
          }
        }
      }
    }

    // Upload camera-relative RTE floats (sub-millimeter precision!)
    let off = 0;
    const stride = this.boulderMesh.instStride;
    for (let i = 0; i < this.boulderCache.length; i++) {
      const b = this.boulderCache[i];
      const rx = b.pos[0] - camPos[0];
      const ry = b.pos[1] - camPos[1];
      const rz = b.pos[2] - camPos[2];
      const dist = Math.hypot(rx, ry, rz);
      if (dist > 110) continue;
      this.boulderData[off] = rx;
      this.boulderData[off + 1] = ry;
      this.boulderData[off + 2] = rz;
      this.boulderData[off + 3] = b.sx;
      this.boulderData[off + 4] = b.sy;
      this.boulderData[off + 5] = b.sz;
      this.boulderData[off + 6] = b.yaw;
      this.boulderData[off + 7] = b.pos[0] - anchorPos[0];
      this.boulderData[off + 8] = b.pos[1] - anchorPos[1];
      this.boulderData[off + 9] = b.pos[2] - anchorPos[2];
      this.boulderData[off + 10] = b.tint[0];
      this.boulderData[off + 11] = b.tint[1];
      this.boulderData[off + 12] = b.tint[2];
      this.boulderData[off + 13] = 1.0 - Math.min(1, Math.max(0, (dist - 80) / 30));
      off += stride;
    }
    this.boulderCount = off / stride;
    if (this.boulderCount > 0) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.boulderMesh.instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.boulderData.subarray(0, off));
    }
  }

  _pollGpuQueries() {
    if (!this.timerExt) return;
    const gl = this.gl;
    while (this.gpuQueries.length > 0) {
      const q = this.gpuQueries[0];
      const avail = gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
      const disjoint = gl.getParameter(this.timerExt.GPU_DISJOINT_EXT);
      if (!avail) break;
      this.gpuQueries.shift();
      if (!disjoint) {
        const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
        this.gpuTimeMs = ns / 1e6;
      }
      gl.deleteQuery(q);
    }
  }

  render(camera, timeSec, instantLoad = false) {
    this.resize();
    const gl = this.gl;
    this._pollGpuQueries();

    // Start non-blocking GPU timer query
    let activeQuery = null;
    if (this.timerExt && this.gpuQueries.length < 4) {
      activeQuery = gl.createQuery();
      gl.beginQuery(this.timerExt.TIME_ELAPSED_EXT, activeQuery);
    }

    const camPos = camera.pos;
    const camR = v3Len(camPos);
    const camUp = [camPos[0] / camR, camPos[1] / camR, camPos[2] / camR];
    const camAltM = Math.max(0.25, camR - R_PLANET);
    const camAltKm = camAltM * 0.001;
    const agl = camera.agl;

    // 4096 m snapped Float64 floating anchor for sub-millimeter fragment detail coordinates
    const ANCHOR_GRID = 4096.0;
    const anchorPos = [
      Math.floor(camPos[0] / ANCHOR_GRID) * ANCHOR_GRID,
      Math.floor(camPos[1] / ANCHOR_GRID) * ANCHOR_GRID,
      Math.floor(camPos[2] / ANCHOR_GRID) * ANCHOR_GRID,
    ];
    const camRelAnchor = [
      camPos[0] - anchorPos[0],
      camPos[1] - anchorPos[1],
      camPos[2] - anchorPos[2],
    ];

    // Dynamic near/far planes in meters
    const nearM = clamp(agl * 0.12, 0.25, 2_500.0);
    const farM = Math.max(30_000_000.0, camR * 3.0);
    const fovRad = camera.fovDeg * (Math.PI / 180);
    const aspect = this.width / this.height;
    const tanHalfFov = Math.tan(fovRad * 0.5);

    mat4FromBasis(camera.right, camera.up, camera.forward, this._view);
    mat4Transpose3(this._view, this._invView);
    if (this.useRevZ) {
      mat4PerspectiveReversedZInfinite(fovRad, aspect, nearM, this._proj);
    } else {
      mat4PerspectiveStandard(fovRad, aspect, nearM, farM, this._proj);
    }
    mat4Mul(this._vp, this._proj, this._view);

    // Update CDLOD terrain quadtree
    const planes = extractFrustumPlanes(this._vp, this.useRevZ);
    this.quadtree.update(camPos, planes, instantLoad ? 2000 : 7.5, instantLoad);

    // Exact Float64-computed cancellation-free sphere intersection parameters
    const oceanP = computeSphereParams(camR, R_PLANET);
    const groundKmP = computeSphereParams(camR * 0.001, R_PLANET * 0.001);
    const atmoKmP = computeSphereParams(camR * 0.001, R_ATMO * 0.001);
    const cloudBotKmP = computeSphereParams(camR * 0.001, (R_PLANET + CLOUD_BOTTOM) * 0.001);
    const cloudTopKmP = computeSphereParams(camR * 0.001, (R_PLANET + CLOUD_TOP) * 0.001);

    // Update instanced 3D boulders near ground
    this._updateBoulders(camPos, camUp, agl, anchorPos);

    // Compute in-cloud soft atmospheric fog factor when flying inside dense cloud deck
    let inCloudFog = 0.0;
    if (camAltM > CLOUD_BOTTOM && camAltM < CLOUD_TOP) {
      const hN = (camAltM - CLOUD_BOTTOM) / (CLOUD_TOP - CLOUD_BOTTOM);
      const env = Math.sin(clamp(hN, 0, 1) * Math.PI);
      inCloudFog = clamp(env * 0.48, 0, 0.48);
    }

    // Bind common texture units
    const bindCommonTextures = (progObj) => {
      const u = progObj.u;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.quadtree.albedoArray);
      if (u.uAlbedoArray) gl.uniform1i(u.uAlbedoArray, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.quadtree.normalArray);
      if (u.uNormalArray) gl.uniform1i(u.uNormalArray, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.textures.sandRipple);
      if (u.uSandTex) gl.uniform1i(u.uSandTex, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.textures.rockDetail);
      if (u.uRockTex) gl.uniform1i(u.uRockTex, 3);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.textures.pebble);
      if (u.uPebbleTex) gl.uniform1i(u.uPebbleTex, 4);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.textures.weatherMap);
      if (u.uWeatherMap) gl.uniform1i(u.uWeatherMap, 5);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_3D, this.textures.cloudBase3D);
      if (u.uCloudBase3D) gl.uniform1i(u.uCloudBase3D, 6);
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, this.textures.cloudDetail3D);
      if (u.uCloudDetail3D) gl.uniform1i(u.uCloudDetail3D, 7);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, this.atmoLUTs.transTex);
      if (u.uTransLUT) gl.uniform1i(u.uTransLUT, 8);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.atmoLUTs.msTex);
      if (u.uMsLUT) gl.uniform1i(u.uMsLUT, 9);
    };

    // ===================== PASS 1: TERRAIN + 3D BOULDERS =====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.sceneFBO);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clearDepth(this.useRevZ ? 0.0 : 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(this.useRevZ ? gl.GREATER : gl.LESS);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    const tp = this.terrainProg;
    gl.useProgram(tp.prog);
    bindCommonTextures(tp);
    gl.uniformMatrix4fv(tp.u.uViewProj, false, this._vp);
    gl.uniform3f(tp.u.uCamUp, camUp[0], camUp[1], camUp[2]);
    gl.uniform1f(tp.u.uCamAltKm, camAltKm);
    gl.uniform3f(tp.u.uSunDir, camera.sunDir[0], camera.sunDir[1], camera.sunDir[2]);
    gl.uniform1f(tp.u.uTime, timeSec);
    gl.uniform1f(tp.u.uNearPlane, nearM);
    gl.uniform1f(tp.u.uFarPlane, farM);
    gl.uniform1i(tp.u.uUseRevZ, this.useRevZ ? 1 : 0);
    gl.uniform1i(tp.u.uDebugMode, this.debugMode);
    gl.uniform1f(tp.u.uGroundC0, groundKmP.c0);
    gl.uniform1f(tp.u.uGroundNum, groundKmP.num);
    gl.uniform1i(tp.u.uInsideGround, groundKmP.inside ? 1 : 0);
    gl.uniform1f(tp.u.uAtmoC0, atmoKmP.c0);
    gl.uniform1f(tp.u.uAtmoNum, atmoKmP.num);
    gl.uniform1i(tp.u.uInsideAtmo, atmoKmP.inside ? 1 : 0);

    const list = this.quadtree.renderList;
    const idxCount = this.quadtree.indexCount;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      gl.uniform3f(tp.u.uPatchToCam, p.origin[0] - camPos[0], p.origin[1] - camPos[1], p.origin[2] - camPos[2]);
      gl.uniform3f(tp.u.uPatchToAnchor, p.origin[0] - anchorPos[0], p.origin[1] - anchorPos[1], p.origin[2] - anchorPos[2]);
      gl.uniform3f(tp.u.uCamRelPatch, camPos[0] - p.origin[0], camPos[1] - p.origin[1], camPos[2] - p.origin[2]);
      gl.uniform1f(tp.u.uMorphStart, p.morphStart);
      gl.uniform1f(tp.u.uMorphEnd, p.morphEnd);
      gl.uniform1f(tp.u.uLayer, p.layer);
      gl.uniform1f(tp.u.uPatchLevel, p.level);
      gl.uniform3f(tp.u.uPatchDir, p.centerDir[0], p.centerDir[1], p.centerDir[2]);
      gl.bindVertexArray(p.vao);
      gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
    }

    // Draw instanced weathered 3D boulders oriented cleanly in local ENU tangent space!
    if (this.boulderCount > 0) {
      const bp = this.boulderProg;
      gl.useProgram(bp.prog);
      bindCommonTextures(bp);
      gl.uniformMatrix4fv(bp.u.uViewProj, false, this._vp);
      gl.uniform3f(bp.u.uLocalEast, BEACH_FRAME.east[0], BEACH_FRAME.east[1], BEACH_FRAME.east[2]);
      gl.uniform3f(bp.u.uLocalUp, BEACH_FRAME.up[0], BEACH_FRAME.up[1], BEACH_FRAME.up[2]);
      gl.uniform3f(bp.u.uLocalNorth, BEACH_FRAME.north[0], BEACH_FRAME.north[1], BEACH_FRAME.north[2]);
      gl.uniform3f(bp.u.uCamUp, camUp[0], camUp[1], camUp[2]);
      gl.uniform1f(bp.u.uCamAltKm, camAltKm);
      gl.uniform3f(bp.u.uSunDir, camera.sunDir[0], camera.sunDir[1], camera.sunDir[2]);
      gl.uniform1f(bp.u.uTime, timeSec);
      gl.uniform1f(bp.u.uFarPlane, farM);
      gl.uniform1i(bp.u.uUseRevZ, this.useRevZ ? 1 : 0);
      gl.uniform1i(bp.u.uDebugMode, this.debugMode);
      gl.bindVertexArray(this.boulderMesh.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.boulderMesh.vertCount, this.boulderCount);
    }

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    // ===================== PASS 2: RAY-SPHERE OCEAN =====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.oceanFBO);
    gl.viewport(0, 0, this.width, this.height);
    const op = this.oceanProg;
    gl.useProgram(op.prog);
    bindCommonTextures(op);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.rt.sceneCol);
    gl.uniform1i(op.u.uSceneColor, 10);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.rt.sceneDepth);
    gl.uniform1i(op.u.uSceneDepth, 11);
    gl.uniformMatrix4fv(op.u.uInvView, false, this._invView);
    gl.uniform1f(op.u.uTanHalfFov, tanHalfFov);
    gl.uniform1f(op.u.uAspect, aspect);
    gl.uniform3f(op.u.uCamUp, camUp[0], camUp[1], camUp[2]);
    gl.uniform1f(op.u.uCamAltKm, camAltKm);
    gl.uniform1f(op.u.uCamAltM, camAltM);
    gl.uniform3f(op.u.uCamRelAnchor, camRelAnchor[0], camRelAnchor[1], camRelAnchor[2]);
    gl.uniform3f(op.u.uSunDir, camera.sunDir[0], camera.sunDir[1], camera.sunDir[2]);
    gl.uniform1f(op.u.uTime, timeSec);
    gl.uniform1f(op.u.uNearPlane, nearM);
    gl.uniform1f(op.u.uFarPlane, farM);
    gl.uniform1i(op.u.uUseRevZ, this.useRevZ ? 1 : 0);
    gl.uniform1i(op.u.uDebugMode, this.debugMode);
    gl.uniform1f(op.u.uOceanC0, oceanP.c0);
    gl.uniform1f(op.u.uOceanNum, oceanP.num);
    gl.uniform1i(op.u.uInsideOcean, oceanP.inside ? 1 : 0);
    gl.uniform1f(op.u.uGroundC0, groundKmP.c0);
    gl.uniform1f(op.u.uGroundNum, groundKmP.num);
    gl.uniform1i(op.u.uInsideGround, groundKmP.inside ? 1 : 0);
    gl.uniform1f(op.u.uAtmoC0, atmoKmP.c0);
    gl.uniform1f(op.u.uAtmoNum, atmoKmP.num);
    gl.uniform1i(op.u.uInsideAtmo, atmoKmP.inside ? 1 : 0);
    gl.bindVertexArray(this.quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ===================== PASS 3: HALF-RES VOLUMETRIC CLOUDS =====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.cloudFBO);
    gl.viewport(0, 0, this.halfW, this.halfH);
    const cp = this.cloudProg;
    gl.useProgram(cp.prog);
    bindCommonTextures(cp);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.rt.sceneDepth);
    gl.uniform1i(cp.u.uSceneDepth, 11);
    gl.uniformMatrix4fv(cp.u.uInvView, false, this._invView);
    gl.uniform1f(cp.u.uTanHalfFov, tanHalfFov);
    gl.uniform1f(cp.u.uAspect, aspect);
    gl.uniform3f(cp.u.uCamUp, camUp[0], camUp[1], camUp[2]);
    gl.uniform1f(cp.u.uCamAltKm, camAltKm);
    gl.uniform1f(cp.u.uCamAltM, camAltM);
    gl.uniform3f(cp.u.uCamRelAnchor, camRelAnchor[0], camRelAnchor[1], camRelAnchor[2]);
    gl.uniform3f(cp.u.uSunDir, camera.sunDir[0], camera.sunDir[1], camera.sunDir[2]);
    gl.uniform1f(cp.u.uTime, timeSec);
    gl.uniform1f(cp.u.uNearPlane, nearM);
    gl.uniform1f(cp.u.uFarPlane, farM);
    gl.uniform1i(cp.u.uUseRevZ, this.useRevZ ? 1 : 0);
    gl.uniform1i(cp.u.uDebugMode, this.debugMode);
    gl.uniform1f(cp.u.uGroundC0, groundKmP.c0);
    gl.uniform1f(cp.u.uGroundNum, groundKmP.num);
    gl.uniform1i(cp.u.uInsideGround, groundKmP.inside ? 1 : 0);
    gl.uniform1f(cp.u.uAtmoC0, atmoKmP.c0);
    gl.uniform1f(cp.u.uAtmoNum, atmoKmP.num);
    gl.uniform1i(cp.u.uInsideAtmo, atmoKmP.inside ? 1 : 0);
    gl.uniform1f(cp.u.uCloudBotC0, cloudBotKmP.c0);
    gl.uniform1f(cp.u.uCloudBotNum, cloudBotKmP.num);
    gl.uniform1i(cp.u.uInsideCloudBot, cloudBotKmP.inside ? 1 : 0);
    gl.uniform1f(cp.u.uCloudTopC0, cloudTopKmP.c0);
    gl.uniform1f(cp.u.uCloudTopNum, cloudTopKmP.num);
    gl.uniform1i(cp.u.uInsideCloudTop, cloudTopKmP.inside ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ===================== PASS 4: COMPOSITE + SKY + TONE MAP =====================
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    const cmp = this.compProg;
    gl.useProgram(cmp.prog);
    bindCommonTextures(cmp);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.rt.oceanCol);
    gl.uniform1i(cmp.u.uSceneColor, 10);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.rt.sceneDepth);
    gl.uniform1i(cmp.u.uSceneDepth, 11);
    gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, this.rt.cloudCol);
    gl.uniform1i(cmp.u.uCloudHalf, 12);
    gl.uniformMatrix4fv(cmp.u.uInvView, false, this._invView);
    gl.uniform1f(cmp.u.uTanHalfFov, tanHalfFov);
    gl.uniform1f(cmp.u.uAspect, aspect);
    gl.uniform2f(cmp.u.uTexelSize, 1.0 / this.halfW, 1.0 / this.halfH);
    gl.uniform3f(cmp.u.uCamUp, camUp[0], camUp[1], camUp[2]);
    gl.uniform1f(cmp.u.uCamAltKm, camAltKm);
    gl.uniform3f(cmp.u.uSunDir, camera.sunDir[0], camera.sunDir[1], camera.sunDir[2]);
    gl.uniform1f(cmp.u.uTime, timeSec);
    gl.uniform1f(cmp.u.uNearPlane, nearM);
    gl.uniform1f(cmp.u.uFarPlane, farM);
    gl.uniform1i(cmp.u.uUseRevZ, this.useRevZ ? 1 : 0);
    // Physical camera exposure adaptation based purely on sun zenith angle (no sky color blending!)
    // Keeps sunlit snow crisp at noon (~0.20) while letting Earth's shadow & Belt of Venus shine vividly in twilight (~1.85).
    const muSunCam = v3Dot(camUp, camera.sunDir);
    const orbitBias = camAltKm > 80.0 ? 0.23 : 0.20;
    let adaptedExposure = orbitBias;
    if (camAltKm < 80.0) {
      const tSunset = clamp((0.14 - muSunCam) / 0.22, 0, 1);
      const tTwilight = clamp((0.01 - muSunCam) / 0.08, 0, 1);
      adaptedExposure = orbitBias + tSunset * tSunset * 0.26 + tTwilight * 1.55;
    }

    gl.uniform1i(cmp.u.uDebugMode, this.debugMode);
    gl.uniform1f(cmp.u.uExposure, adaptedExposure);
    gl.uniform1f(cmp.u.uInCloudFog, inCloudFog);
    gl.uniform1f(cmp.u.uGroundC0, groundKmP.c0);
    gl.uniform1f(cmp.u.uGroundNum, groundKmP.num);
    gl.uniform1i(cmp.u.uInsideGround, groundKmP.inside ? 1 : 0);
    gl.uniform1f(cmp.u.uAtmoC0, atmoKmP.c0);
    gl.uniform1f(cmp.u.uAtmoNum, atmoKmP.num);
    gl.uniform1i(cmp.u.uInsideAtmo, atmoKmP.inside ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (activeQuery) {
      gl.endQuery(this.timerExt.TIME_ELAPSED_EXT);
      this.gpuQueries.push(activeQuery);
    }
  }
}
