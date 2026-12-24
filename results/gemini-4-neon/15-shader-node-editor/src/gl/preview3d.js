// WebGL2 3D Shader Preview Renderer with:
//  - 4 Procedural Meshes (Sphere, Plane, Torus, Sculpted Knot)
//  - Smooth Orbit / Zoom / Pan Camera + Auto-Rotate
//  - Studio Backdrop + Optional Wireframe Overlay
//  - HDR Bloom + ACES Filmic Tonemap Post-Process (with safe RGBA8 fallback)
//  - Compile Error Resilience (keeps last good shader alive & pinpoints failing node)

import { createAllMeshes } from './meshes.js';

export const LIGHTING_PRESETS = {
  studio: {
    label: '스튜디오',
    lightDir: [0.58, 0.78, 0.62],
    lightColor: [1.18, 1.14, 1.08],
    skyColor: [0.38, 0.52, 0.72],
    groundColor: [0.12, 0.13, 0.18],
    bgTop: [0.06, 0.08, 0.12],
    bgBottom: [0.03, 0.04, 0.06],
  },
  sunset: {
    label: '일몰',
    lightDir: [0.78, 0.36, 0.52],
    lightColor: [1.4, 0.82, 0.52],
    skyColor: [0.55, 0.34, 0.52],
    groundColor: [0.15, 0.09, 0.12],
    bgTop: [0.11, 0.06, 0.1],
    bgBottom: [0.04, 0.03, 0.05],
  },
  cyber: {
    label: '사이버',
    lightDir: [-0.55, 0.65, 0.52],
    lightColor: [0.65, 1.15, 1.45],
    skyColor: [0.42, 0.2, 0.62],
    groundColor: [0.06, 0.12, 0.18],
    bgTop: [0.04, 0.05, 0.11],
    bgBottom: [0.02, 0.03, 0.06],
  },
  night: {
    label: '밤하늘',
    lightDir: [0.35, 0.85, 0.4],
    lightColor: [0.72, 0.84, 1.15],
    skyColor: [0.12, 0.22, 0.42],
    groundColor: [0.04, 0.05, 0.09],
    bgTop: [0.02, 0.04, 0.08],
    bgBottom: [0.01, 0.015, 0.03],
  },
};

// Minimal mat4 / mat3 helpers (column-major Float32Array)
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  let xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function mat4RotateY(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1,
  ]);
}

function mat3FromMat4(m) {
  return new Float32Array([
    m[0], m[1], m[2],
    m[4], m[5], m[6],
    m[8], m[9], m[10],
  ]);
}

const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;

const BACKDROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uBgTop;
uniform vec3 uBgBottom;
uniform vec2 uResolution;
out vec4 fragColor;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  p.x *= uResolution.x / max(uResolution.y, 1.0);
  float vig = 1.0 - smoothstep(0.35, 1.75, length(p));
  vec3 col = mix(uBgBottom, uBgTop, clamp(vUv.y * 0.85 + 0.15 * vig, 0.0, 1.0));
  // Subtle studio radial floor glow & dot grid
  float glow = exp(-dot(p - vec2(0.0, -0.15), p - vec2(0.0, -0.15)) * 1.4) * 0.055;
  vec2 g = abs(fract(gl_FragCoord.xy / 28.0 - 0.5) - 0.5) / (1.0 / 28.0);
  float dotMask = smoothstep(1.3, 0.4, length(g));
  col += vec3(0.18, 0.24, 0.36) * (glow + dotMask * 0.035 * vig);
  fragColor = vec4(col, 1.0);
}`;

const WIREFRAME_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uViewProj;
void main() {
  vec4 wp = uModel * vec4(aPosition * 1.0025, 1.0);
  gl_Position = uViewProj * wp;
}`;

const WIREFRAME_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  fragColor = vec4(0.35, 0.85, 1.0, 0.28);
}`;

const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
out vec4 fragColor;
void main() {
  vec3 c = texture(uScene, vUv).rgb;
  float br = max(c.r, max(c.g, c.b));
  // Only true HDR emission (> 1.05) triggers bloom so normal surfaces stay rich & crisp
  float soft = smoothstep(1.05, 1.95, br);
  fragColor = vec4(max(c - vec3(0.85), vec3(0.0)) * soft, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexelStep;
out vec4 fragColor;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uTexelStep * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uTexelStep * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uTexelStep * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uTexelStep * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
out vec4 fragColor;
// Perceptual highlight roll-off: preserves deep sRGB shadows & saturated colors while smoothly compressing HDR peaks
vec3 filmicRoll(vec3 x) {
  vec3 peak = max(x - vec3(0.82), vec3(0.0));
  vec3 base = min(x, vec3(0.82));
  return base + (peak / (1.0 + peak * 0.85)) * 0.34;
}
void main() {
  vec3 col = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * uBloomStrength;
  col = clamp(filmicRoll(col), 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}`;

/**
 * Parse WebGL shader compile log for line numbers & error messages.
 */
export function parseShaderLog(log, stage, lineToNodes) {
  const errors = [];
  const lines = String(log || '').split('\n').map(s => s.trim()).filter(Boolean);
  for (const raw of lines) {
    const m = raw.match(/ERROR:\s*\d+:(\d+):\s*(.*)/i);
    if (m) {
      const lineNo = parseInt(m[1], 10);
      const nodes = lineToNodes?.[lineNo] || [];
      errors.push({
        stage,
        line: lineNo,
        nodeId: nodes[0] || null,
        nodeIds: nodes,
        message: m[2] || raw,
      });
    } else if (/error/i.test(raw)) {
      errors.push({ stage, line: null, nodeId: null, nodeIds: [], message: raw });
    }
  }
  return errors;
}

export class Preview3DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!this.gl) {
      this.available = false;
      return;
    }
    this.available = true;
    const gl = this.gl;

    this.hasFloatFbo = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.meshName = 'sphere';
    this.lightingKey = 'studio';
    this.autoRotate = true;
    this.bloomEnabled = true;
    this.wireframe = false;
    this.paused = false;
    this.doubleSided = false;

    this.time = 0;
    this.modelYaw = 0;
    this.camYaw = 0.52;
    this.camPitch = 0.32;
    this.camDist = 3.35;
    this.camTarget = [0, 0, 0];
    this._targetYaw = this.camYaw;
    this._targetPitch = this.camPitch;
    this._targetDist = this.camDist;

    this.activeProgram = null;
    this.activeUniforms = {};
    this.lastGoodCompile = null;
    this._lastShaderKey = '';
    this.lastErrors = [];
    this.compileCount = 0;

    this._initResources();
    this._bindCameraEvents();
  }

  _compileStage(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    const log = gl.getShaderInfoLog(shader) || '';
    return { shader, ok, log };
  }

  _createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const vs = this._compileStage(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileStage(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs.ok || !fs.ok) {
      gl.deleteShader(vs.shader);
      gl.deleteShader(fs.shader);
      return { ok: false, vsLog: vs.ok ? '' : vs.log, fsLog: fs.ok ? '' : fs.log, linkLog: '' };
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs.shader);
    gl.attachShader(prog, fs.shader);
    gl.linkProgram(prog);
    gl.deleteShader(vs.shader);
    gl.deleteShader(fs.shader);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const linkLog = gl.getProgramInfoLog(prog) || 'Program link failed';
      gl.deleteProgram(prog);
      return { ok: false, vsLog: '', fsLog: '', linkLog };
    }
    return { ok: true, program: prog };
  }

  /**
   * Test-compile a shader pair against the REAL WebGL2 driver without disturbing
   * the currently active preview shader. Used by ?verify=1.
   */
  testCompile(vertexSource, fragmentSource) {
    if (!this.available) return { ok: false, error: 'WebGL2 unavailable' };
    const res = this._createProgram(vertexSource, fragmentSource);
    if (res.ok) {
      this.gl.deleteProgram(res.program);
      return { ok: true };
    }
    return { ok: false, error: res.fsLog || res.vsLog || res.linkLog || 'Unknown GLSL compile error' };
  }

  _initResources() {
    const gl = this.gl;
    this.emptyVao = gl.createVertexArray();

    // Upload all 4 procedural meshes
    const rawMeshes = createAllMeshes();
    this.meshes = {};
    for (const [key, m] of Object.entries(rawMeshes)) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, m.positions, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      const nrmBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
      gl.bufferData(gl.ARRAY_BUFFER, m.normals, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, m.uvs, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);

      gl.bindVertexArray(null);

      // Separate wireframe VAO
      const wireVao = gl.createVertexArray();
      gl.bindVertexArray(wireVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const wireIdxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireIdxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.wireIndices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);

      this.meshes[key] = {
        vao,
        wireVao,
        indexCount: m.indices.length,
        wireCount: m.wireIndices.length,
        label: m.label,
      };
    }

    // Helper post-process programs
    this.backdropProg = this._createProgram(FULLSCREEN_VS, BACKDROP_FS).program;
    this.wireProg = this._createProgram(WIREFRAME_VS, WIREFRAME_FS).program;
    this.extractProg = this._createProgram(FULLSCREEN_VS, BLOOM_EXTRACT_FS).program;
    this.blurProg = this._createProgram(FULLSCREEN_VS, BLUR_FS).program;
    this.compProg = this._createProgram(FULLSCREEN_VS, COMPOSITE_FS).program;

    this.fboWidth = 0;
    this.fboHeight = 0;
    this.fbosReady = false;
  }

  _ensureFbos(w, h) {
    if (this.fboWidth === w && this.fboHeight === h && this.fbosReady) return;
    const gl = this.gl;
    this._destroyFbos();
    this.fboWidth = w;
    this.fboHeight = h;

    const internalFormat = this.hasFloatFbo ? gl.RGBA16F : gl.RGBA8;
    const type = this.hasFloatFbo ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    const makeTarget = (tw, th, withDepth) => {
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, tw, th, 0, gl.RGBA, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      let depth = null;
      if (withDepth) {
        depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, tw, th);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      }
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex, depth, w: tw, h: th, ok: status === gl.FRAMEBUFFER_COMPLETE };
    };

    const bw = Math.max(2, Math.floor(w / 2));
    const bh = Math.max(2, Math.floor(h / 2));
    this.sceneFbo = makeTarget(w, h, true);
    this.bloomFboA = makeTarget(bw, bh, false);
    this.bloomFboB = makeTarget(bw, bh, false);
    this.fbosReady = this.sceneFbo.ok && this.bloomFboA.ok && this.bloomFboB.ok;
  }

  _destroyFbos() {
    const gl = this.gl;
    for (const t of [this.sceneFbo, this.bloomFboA, this.bloomFboB]) {
      if (!t) continue;
      if (t.fbo) gl.deleteFramebuffer(t.fbo);
      if (t.tex) gl.deleteTexture(t.tex);
      if (t.depth) gl.deleteRenderbuffer(t.depth);
    }
    this.sceneFbo = this.bloomFboA = this.bloomFboB = null;
    this.fbosReady = false;
  }

  /**
   * Apply a new compiled graph result. If compilation fails, preserves the last
   * good WebGLProgram and returns structured node-mapped diagnostics.
   */
  updateShader(compileResult) {
    if (!this.available) return { ok: false, errors: [{ message: 'WebGL2 unavailable' }] };
    this.compileCount++;

    // Pre-compile compiler-level diagnostics (e.g. fragmentOnly node in VertexOffset)
    if (compileResult.errors?.length) {
      this.lastErrors = compileResult.errors;
      return { ok: false, errors: compileResult.errors, keptLastGood: !!this.activeProgram };
    }

    // Skip redundant WebGL recompile when generated GLSL is identical (e.g. adding dead nodes)
    const shaderKey = `${compileResult.vertexSource}\0${compileResult.fragmentSource}\0${!!compileResult.stats?.doubleSided}`;
    if (this.activeProgram && shaderKey === this._lastShaderKey) {
      this.lastErrors = [];
      return { ok: true, errors: [], cached: true };
    }

    const res = this._createProgram(compileResult.vertexSource, compileResult.fragmentSource);
    if (!res.ok) {
      const parsed = [
        ...parseShaderLog(res.vsLog, 'vertex', compileResult.vtxLineToNodes),
        ...parseShaderLog(res.fsLog, 'fragment', compileResult.fragLineToNodes),
      ];
      if (!parsed.length && res.linkLog) {
        parsed.push({ stage: 'link', line: null, nodeId: null, nodeIds: [], message: res.linkLog });
      }
      this.lastErrors = parsed;
      // Keep activeProgram untouched so the viewport NEVER freezes or turns black!
      return { ok: false, errors: parsed, rawLog: res.fsLog || res.vsLog || res.linkLog, keptLastGood: !!this.activeProgram };
    }

    const gl = this.gl;
    if (this.activeProgram) gl.deleteProgram(this.activeProgram);
    this.activeProgram = res.program;
    this._lastShaderKey = shaderKey;
    this.doubleSided = !!compileResult.stats?.doubleSided;
    this.lastGoodCompile = compileResult;
    this.lastErrors = [];

    const names = ['uModel', 'uViewProj', 'uNormalMat', 'uTime', 'uCameraPos', 'uLightDir', 'uLightColor', 'uSkyColor', 'uGroundColor', 'uResolution'];
    this.activeUniforms = {};
    for (const n of names) {
      this.activeUniforms[n] = gl.getUniformLocation(this.activeProgram, n);
    }
    return { ok: true, errors: [] };
  }

  setMesh(name) {
    if (this.meshes[name]) this.meshName = name;
  }

  resetCamera() {
    this._targetYaw = 0.52;
    this._targetPitch = 0.32;
    this._targetDist = 3.35;
    this.camTarget = [0, 0, 0];
    this.modelYaw = 0;
  }

  _bindCameraEvents() {
    let dragging = false;
    let panMode = false;
    let lx = 0, ly = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      panMode = e.button === 2 || e.shiftKey;
      lx = e.clientX;
      ly = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      if (panMode) {
        const s = this.camDist * 0.002;
        this.camTarget[0] -= Math.cos(this.camYaw) * dx * s;
        this.camTarget[2] += Math.sin(this.camYaw) * dx * s;
        this.camTarget[1] += dy * s;
      } else {
        this._targetYaw -= dx * 0.008;
        this._targetPitch = Math.max(-1.42, Math.min(1.42, this._targetPitch + dy * 0.008));
      }
    });
    const endDrag = () => { dragging = false; };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('dblclick', () => this.resetCamera());
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this._targetDist = Math.max(1.75, Math.min(7.5, this._targetDist * (1 + Math.sign(e.deltaY) * 0.09)));
    }, { passive: false });
  }

  render(dt) {
    if (!this.available) return;
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    if (!this.paused) {
      this.time += dt;
      if (this.autoRotate) {
        if (this.meshName === 'plane') {
          // Gently sway plane facing camera instead of spinning edge-on
          this.modelYaw = Math.sin(this.time * 0.55) * 0.34;
        } else {
          this.modelYaw += dt * 0.36;
        }
      }
    }

    // Smooth camera damping
    const damp = Math.min(1, dt * 14);
    this.camYaw += (this._targetYaw - this.camYaw) * damp;
    this.camPitch += (this._targetPitch - this.camPitch) * damp;
    this.camDist += (this._targetDist - this.camDist) * damp;

    const cp = Math.cos(this.camPitch);
    const eye = [
      this.camTarget[0] + Math.sin(this.camYaw) * cp * this.camDist,
      this.camTarget[1] + Math.sin(this.camPitch) * this.camDist,
      this.camTarget[2] + Math.cos(this.camYaw) * cp * this.camDist,
    ];
    const proj = mat4Perspective(Math.PI / 4, w / h, 0.1, 40.0);
    const view = mat4LookAt(eye, this.camTarget, [0, 1, 0]);
    const viewProj = mat4Mul(proj, view);
    const model = mat4RotateY(this.modelYaw);
    const normalMat = mat3FromMat4(model);

    const light = LIGHTING_PRESETS[this.lightingKey] || LIGHTING_PRESETS.studio;
    const lLen = Math.hypot(...light.lightDir) || 1;
    const lDir = [light.lightDir[0] / lLen, light.lightDir[1] / lLen, light.lightDir[2] / lLen];

    this._ensureFbos(w, h);
    const usePost = this.fbosReady;

    // 1) Bind Scene FBO (or default framebuffer if FBO unsupported)
    gl.bindFramebuffer(gl.FRAMEBUFFER, usePost ? this.sceneFbo.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(light.bgBottom[0], light.bgBottom[1], light.bgBottom[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 2) Draw Studio Backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.backdropProg);
    gl.uniform3fv(gl.getUniformLocation(this.backdropProg, 'uBgTop'), light.bgTop);
    gl.uniform3fv(gl.getUniformLocation(this.backdropProg, 'uBgBottom'), light.bgBottom);
    gl.uniform2f(gl.getUniformLocation(this.backdropProg, 'uResolution'), w, h);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3) Draw Active 3D Mesh with User Shader
    const mesh = this.meshes[this.meshName] || this.meshes.sphere;
    if (this.activeProgram && mesh) {
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(this.activeProgram);
      const u = this.activeUniforms;
      if (u.uModel) gl.uniformMatrix4fv(u.uModel, false, model);
      if (u.uViewProj) gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      if (u.uNormalMat) gl.uniformMatrix3fv(u.uNormalMat, false, normalMat);
      if (u.uTime) gl.uniform1f(u.uTime, this.time);
      if (u.uCameraPos) gl.uniform3fv(u.uCameraPos, eye);
      if (u.uLightDir) gl.uniform3fv(u.uLightDir, lDir);
      if (u.uLightColor) gl.uniform3fv(u.uLightColor, light.lightColor);
      if (u.uSkyColor) gl.uniform3fv(u.uSkyColor, light.skyColor);
      if (u.uGroundColor) gl.uniform3fv(u.uGroundColor, light.groundColor);
      if (u.uResolution) gl.uniform2f(u.uResolution, w, h);

      gl.bindVertexArray(mesh.vao);
      const isTranslucentTwoPass = this.doubleSided && this.meshName !== 'plane' && this.lastGoodCompile?.stats?.surfaceMode === 'unlit';
      if (isTranslucentTwoPass) {
        // Order-correct 2-pass transparency: back faces first, then front faces (eliminates Torus/Sphere seam artifacts)
        gl.enable(gl.CULL_FACE);
        gl.depthMask(false);
        gl.cullFace(gl.FRONT);
        gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
        gl.cullFace(gl.BACK);
        gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
        gl.depthMask(true);
      } else {
        if (this.doubleSided || this.meshName === 'plane') {
          gl.disable(gl.CULL_FACE);
        } else {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
        }
        gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
      }

      if (this.wireframe) {
        gl.useProgram(this.wireProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.wireProg, 'uModel'), false, model);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.wireProg, 'uViewProj'), false, viewProj);
        gl.bindVertexArray(mesh.wireVao);
        gl.drawElements(gl.LINES, mesh.wireCount, gl.UNSIGNED_INT, 0);
      }
      gl.bindVertexArray(null);
    }

    // 4) HDR Bloom + ACES Filmic Tonemap Composite
    if (usePost) {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.emptyVao);

      if (this.bloomEnabled) {
        // Extract bright HDR pixels
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA.fbo);
        gl.viewport(0, 0, this.bloomFboA.w, this.bloomFboA.h);
        gl.useProgram(this.extractProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
        gl.uniform1i(gl.getUniformLocation(this.extractProg, 'uScene'), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Two separable blur ping-pong passes for lush glow
        gl.useProgram(this.blurProg);
        const stepLoc = gl.getUniformLocation(this.blurProg, 'uTexelStep');
        const texLoc = gl.getUniformLocation(this.blurProg, 'uTex');
        gl.uniform1i(texLoc, 0);
        for (let pass = 0; pass < 2; pass++) {
          const radius = pass === 0 ? 1.0 : 2.2;
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB.fbo);
          gl.bindTexture(gl.TEXTURE_2D, this.bloomFboA.tex);
          gl.uniform2f(stepLoc, radius / this.bloomFboA.w, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);

          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA.fbo);
          gl.bindTexture(gl.TEXTURE_2D, this.bloomFboB.tex);
          gl.uniform2f(stepLoc, 0, radius / this.bloomFboA.h);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }

      // Composite scene + bloom -> screen with ACES filmic tonemapping
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.compProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
      gl.uniform1i(gl.getUniformLocation(this.compProg, 'uScene'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomFboA.tex);
      gl.uniform1i(gl.getUniformLocation(this.compProg, 'uBloom'), 1);
      gl.uniform1f(gl.getUniformLocation(this.compProg, 'uBloomStrength'), this.bloomEnabled ? 0.72 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }
  }
}
