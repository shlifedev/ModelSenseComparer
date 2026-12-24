/* =====================================================================
 * 09_preview3d.js — WebGL2 3D Preview Renderer
 *   Meshes: Sphere, Plane, Torus, Sculpted Knot (high-detail torus knot)
 *   Orbit camera, backdrop modes, wireframe toggle, last-good program retention.
 * ===================================================================== */
(function (SGE) {
  'use strict';

  /* Minimal mat4 / mat3 helpers (column-major Float32Array) */
  function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad * 0.5);
    const nf = 1.0 / (near - far);
    const out = new Float32Array(16);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const out = new Float32Array(16);
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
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

  function mat3NormalFromMat4(m) {
    const out = new Float32Array(9);
    out[0] = m[0]; out[1] = m[1]; out[2] = m[2];
    out[3] = m[4]; out[4] = m[5]; out[5] = m[6];
    out[6] = m[8]; out[7] = m[9]; out[8] = m[10];
    return out;
  }

  /* Procedural Geometries */
  function buildSphere(latBands = 64, lonBands = 80, radius = 1.0) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon * 2 * Math.PI) / lonBands;
        const x = Math.cos(phi) * sinT;
        const y = cosT;
        const z = Math.sin(phi) * sinT;
        pos.push(x * radius, y * radius, z * radius);
        norm.push(x, y, z);
        uv.push(lon / lonBands, 1 - lat / latBands);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const a = lat * (lonBands + 1) + lon;
        const b = a + lonBands + 1;
        idx.push(a, a + 1, b);
        idx.push(b, a + 1, b + 1);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
  }

  function buildPlane(segs = 64, size = 2.3) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let z = 0; z <= segs; z++) {
      for (let x = 0; x <= segs; x++) {
        const u = x / segs;
        const v = z / segs;
        pos.push((u - 0.5) * size, (v - 0.5) * size, 0);
        norm.push(0, 0, 1);
        uv.push(u, v);
      }
    }
    for (let z = 0; z < segs; z++) {
      for (let x = 0; x < segs; x++) {
        const a = z * (segs + 1) + x;
        const b = a + 1;
        const c = a + segs + 1;
        const d = c + 1;
        idx.push(a, b, c, c, b, d);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
  }

  function buildTorus(major = 0.78, minor = 0.34, segU = 96, segV = 48) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= segV; j++) {
        const v = (j / segV) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const r = major + minor * cv;
        const x = r * cu;
        const y = minor * sv;
        const z = r * su;
        pos.push(x, y, z);
        norm.push(cv * cu, sv, cv * su);
        uv.push((i / segU) * 2, j / segV);
      }
    }
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * (segV + 1) + j;
        const b = a + segV + 1;
        idx.push(a, a + 1, b);
        idx.push(b, a + 1, b + 1);
      }
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
  }

  /**
   * Sculpted high-detail fluted Torus Knot (p=3, q=5) — rich silhouettes & crevices
   * that showcase Fresnel, Rim, Normal, Toon, Water, and Dissolve dramatically!
   */
  function buildSculptedKnot(tubularSegs = 220, radialSegs = 36) {
    const p = 3, q = 5;
    const scale = 0.56;
    const evalCurve = (t) => {
      const r = Math.cos(q * t) + 2.0;
      const x = r * Math.cos(p * t) * 0.55;
      const y = -Math.sin(q * t) * 0.65;
      const z = r * Math.sin(p * t) * 0.55;
      return [x * scale, y * scale, z * scale];
    };
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm3 = (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    };

    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= tubularSegs; i++) {
      const u = (i / tubularSegs) * Math.PI * 2;
      const P = evalCurve(u);
      const P2 = evalCurve(u + 0.004);
      const T = norm3(sub(P2, P));
      const up = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const N = norm3(cross(T, up));
      const B = norm3(cross(T, N));

      for (let j = 0; j <= radialSegs; j++) {
        const v = (j / radialSegs) * Math.PI * 2;
        // Organic fluted rib modulation along knot
        const flute = 1.0 + 0.16 * Math.sin(v * 6.0 + u * 8.0) + 0.07 * Math.cos(u * 15.0);
        const rad = 0.22 * flute;
        const cv = Math.cos(v), sv = Math.sin(v);
        const nx = N[0] * cv + B[0] * sv;
        const ny = N[1] * cv + B[1] * sv;
        const nz = N[2] * cv + B[2] * sv;
        pos.push(P[0] + nx * rad, P[1] + ny * rad, P[2] + nz * rad);
        norm.push(nx, ny, nz);
        uv.push((i / tubularSegs) * 4.0, j / radialSegs);
      }
    }
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * (radialSegs + 1) + j;
        const b = a + radialSegs + 1;
        idx.push(a, a + 1, b);
        idx.push(b, a + 1, b + 1);
      }
    }
    // Recompute smooth vertex normals from triangles for razor-crisp fluted ridges
    const vCount = pos.length / 3;
    const accN = new Float32Array(vCount * 3);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t] * 3, i1 = idx[t + 1] * 3, i2 = idx[t + 2] * 3;
      const e1 = [pos[i1] - pos[i0], pos[i1 + 1] - pos[i0 + 1], pos[i1 + 2] - pos[i0 + 2]];
      const e2 = [pos[i2] - pos[i0], pos[i2 + 1] - pos[i0 + 1], pos[i2 + 2] - pos[i0 + 2]];
      const fn = cross(e1, e2);
      accN[i0] += fn[0]; accN[i0 + 1] += fn[1]; accN[i0 + 2] += fn[2];
      accN[i1] += fn[0]; accN[i1 + 1] += fn[1]; accN[i1 + 2] += fn[2];
      accN[i2] += fn[0]; accN[i2 + 1] += fn[1]; accN[i2 + 2] += fn[2];
    }
    for (let i = 0; i < vCount; i++) {
      const o = i * 3;
      const n = norm3([accN[o], accN[o + 1], accN[o + 2]]);
      norm[o] = n[0]; norm[o + 1] = n[1]; norm[o + 2] = n[2];
    }
    return { pos: new Float32Array(pos), norm: new Float32Array(norm), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
  }

  function buildWireIndices(triIdx) {
    const out = new Uint32Array(triIdx.length * 2);
    let p = 0;
    for (let i = 0; i < triIdx.length; i += 3) {
      const a = triIdx[i], b = triIdx[i + 1], c = triIdx[i + 2];
      out[p++] = a; out[p++] = b;
      out[p++] = b; out[p++] = c;
      out[p++] = c; out[p++] = a;
    }
    return out;
  }

  const BG_VERT = `#version 300 es
precision mediump float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.9999, 1.0);
}`;

  const BG_FRAG = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform int uMode;
uniform vec2 uRes;
out vec4 fragColor;
void main() {
  if (uMode == 1) {
    // Crisp dark checkerboard for transparency inspection
    vec2 cell = floor(gl_FragCoord.xy / 14.0);
    float c = mod(cell.x + cell.y, 2.0);
    vec3 col = mix(vec3(0.11, 0.12, 0.15), vec3(0.17, 0.19, 0.23), c);
    fragColor = vec4(col, 1.0);
  } else if (uMode == 2) {
    // Clean light studio gradient
    float d = length((vUv - vec2(0.5, 0.55)) * vec2(1.2, 1.0));
    vec3 col = mix(vec3(0.86, 0.88, 0.92), vec3(0.58, 0.63, 0.72), clamp(d, 0.0, 1.0));
    fragColor = vec4(col, 1.0);
  } else {
    // Deep studio dark radial gradient
    float d = length((vUv - vec2(0.5, 0.58)) * vec2(1.25, 1.0));
    vec3 col = mix(vec3(0.13, 0.15, 0.20), vec3(0.045, 0.052, 0.072), smoothstep(0.0, 1.0, d));
    fragColor = vec4(col, 1.0);
  }
}`;

  const WIRE_VERT = `#version 300 es
precision mediump float;
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj;
void main() {
  gl_Position = uViewProj * vec4(aPos * 1.003, 1.0);
}`;

  const WIRE_FRAG = `#version 300 es
precision mediump float;
out vec4 fragColor;
void main() { fragColor = vec4(0.9, 0.95, 1.0, 0.28); }`;

  class Preview3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.ready = !!this.gl;
      this.meshName = 'sphere';
      this.backdrop = 0; // 0 dark, 1 checker, 2 bright
      this.wireframe = false;
      this.autoRotate = true;
      this.playing = true;
      this.speed = 1.0;
      this.time = 0.0;
      this.exposure = 1.05;

      // Orbit state
      this.yaw = 0.55;
      this.pitch = 0.28;
      this.dist = 3.05;
      this.lightAngle = 0.65;

      this.program = null;
      this.uniforms = {};
      this.blendMode = 'opaque';
      this.twoSided = false;
      this.hasError = false;
      this.lastErrors = [];
      this.meshes = {};

      if (this.gl) {
        this._init();
        this._bindOrbit();
      }
    }

    _compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS);
      const log = gl.getShaderInfoLog(sh) || '';
      return { sh, ok, log };
    }

    _linkProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs.ok || !fs.ok) {
        const errs = [];
        if (!vs.ok) errs.push({ stage: 'vert', log: vs.log });
        if (!fs.ok) errs.push({ stage: 'frag', log: fs.log });
        gl.deleteShader(vs.sh);
        gl.deleteShader(fs.sh);
        return { ok: false, errs };
      }
      const prog = gl.createProgram();
      gl.attachShader(prog, vs.sh);
      gl.attachShader(prog, fs.sh);
      gl.linkProgram(prog);
      const ok = gl.getProgramParameter(prog, gl.LINK_STATUS);
      const log = gl.getProgramInfoLog(prog) || '';
      gl.deleteShader(vs.sh);
      gl.deleteShader(fs.sh);
      if (!ok) {
        gl.deleteProgram(prog);
        return { ok: false, errs: [{ stage: 'link', log }] };
      }
      return { ok: true, prog };
    }

    _uploadMesh(geo) {
      const gl = this.gl;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const mkBuf = (data, loc, size) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        return b;
      };
      mkBuf(geo.pos, 0, 3);
      mkBuf(geo.norm, 1, 3);
      mkBuf(geo.uv, 2, 2);

      const ebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);

      // Wireframe VAO
      const wVao = gl.createVertexArray();
      gl.bindVertexArray(wVao);
      const wb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, wb);
      gl.bufferData(gl.ARRAY_BUFFER, geo.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const wireIdx = buildWireIndices(geo.idx);
      const wEbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wEbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wireIdx, gl.STATIC_DRAW);

      gl.bindVertexArray(null);
      return { vao, count: geo.idx.length, wVao, wCount: wireIdx.length };
    }

    _init() {
      const gl = this.gl;
      this.meshes.sphere = this._uploadMesh(buildSphere(64, 80, 1.0));
      this.meshes.plane = this._uploadMesh(buildPlane(64, 2.2));
      this.meshes.torus = this._uploadMesh(buildTorus(0.76, 0.33, 96, 48));
      this.meshes.knot = this._uploadMesh(buildSculptedKnot(200, 36));

      this.bgVao = gl.createVertexArray();
      const bgRes = this._linkProgram(BG_VERT, BG_FRAG);
      if (bgRes.ok) {
        this.bgProg = bgRes.prog;
        this.bgModeLoc = gl.getUniformLocation(this.bgProg, 'uMode');
        this.bgResLoc = gl.getUniformLocation(this.bgProg, 'uRes');
      }

      const wRes = this._linkProgram(WIRE_VERT, WIRE_FRAG);
      if (wRes.ok) {
        this.wireProg = wRes.prog;
        this.wireVpLoc = gl.getUniformLocation(this.wireProg, 'uViewProj');
      }
    }

    _bindOrbit() {
      let dragging = false;
      let lx = 0, ly = 0;
      const onDown = (e) => {
        if (e.button !== 0 && e.button !== 1) return;
        dragging = true;
        lx = e.clientX;
        ly = e.clientY;
        this.canvas.setPointerCapture(e.pointerId);
      };
      const onMove = (e) => {
        if (!dragging) return;
        const dx = e.clientX - lx;
        const dy = e.clientY - ly;
        lx = e.clientX;
        ly = e.clientY;
        this.yaw -= dx * 0.009;
        this.pitch = SGE.clamp(this.pitch + dy * 0.009, -1.42, 1.42);
      };
      const onUp = () => { dragging = false; };
      this.canvas.addEventListener('pointerdown', onDown);
      this.canvas.addEventListener('pointermove', onMove);
      this.canvas.addEventListener('pointerup', onUp);
      this.canvas.addEventListener('pointercancel', onUp);
      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.dist = SGE.clamp(this.dist + e.deltaY * 0.0028, 1.65, 6.5);
      }, { passive: false });
      this.canvas.addEventListener('dblclick', () => this.resetCamera());
    }

    resetCamera() {
      this.yaw = 0.55;
      this.pitch = 0.28;
      this.dist = 3.05;
    }

    /**
     * Compile & install a compiled graph result.
     * On failure: KEEPS last successful `this.program` alive and returns structured errors!
     */
    applyCompiled(compiled) {
      if (!this.gl) return { ok: false, errors: [{ stage: 'gl', line: 0, message: 'WebGL2를 사용할 수 없어요', nodeIds: [] }] };
      const res = this._linkProgram(compiled.vert, compiled.frag);
      if (!res.ok) {
        const errors = [];
        for (const err of res.errs) {
          const map = err.stage === 'vert' ? compiled.vertMap : err.stage === 'frag' ? compiled.fragMap : null;
          const parsed = SGE.parseCompileErrors(err.log, map, err.stage);
          errors.push(...parsed);
        }
        this.hasError = true;
        this.lastErrors = errors;
        return { ok: false, errors };
      }

      const gl = this.gl;
      if (this.program) gl.deleteProgram(this.program);
      this.program = res.prog;
      this.uniforms = {
        uModel: gl.getUniformLocation(res.prog, 'uModel'),
        uViewProj: gl.getUniformLocation(res.prog, 'uViewProj'),
        uNormalMat: gl.getUniformLocation(res.prog, 'uNormalMat'),
        uTime: gl.getUniformLocation(res.prog, 'uTime'),
        uCamPos: gl.getUniformLocation(res.prog, 'uCamPos'),
        uLightDir: gl.getUniformLocation(res.prog, 'uLightDir'),
        uResolution: gl.getUniformLocation(res.prog, 'uResolution'),
        uExposure: gl.getUniformLocation(res.prog, 'uExposure'),
      };
      this.blendMode = compiled.blendMode || 'opaque';
      this.twoSided = !!compiled.twoSided;
      this.hasError = false;
      this.lastErrors = [];
      return { ok: true, errors: [] };
    }

    /**
     * Headless compile check without replacing active preview program (used by ?verify=1).
     */
    testCompile(compiled) {
      if (!this.gl) return { ok: false, message: 'No WebGL2' };
      const res = this._linkProgram(compiled.vert, compiled.frag);
      if (!res.ok) {
        return { ok: false, message: res.errs.map((e) => `${e.stage}: ${e.log}`).join(' | ') };
      }
      this.gl.deleteProgram(res.prog);
      return { ok: true };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      return { w, h };
    }

    render(dt) {
      if (!this.gl) return;
      const gl = this.gl;
      if (this.playing) this.time += dt * this.speed;
      if (this.autoRotate) this.yaw += dt * 0.28;

      const { w, h } = this.resize();
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.05, 0.06, 0.08, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Draw backdrop
      if (this.bgProg) {
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.useProgram(this.bgProg);
        gl.uniform1i(this.bgModeLoc, this.backdrop);
        gl.uniform2f(this.bgResLoc, w, h);
        gl.bindVertexArray(this.bgVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      if (!this.program) return;
      const mesh = this.meshes[this.meshName] || this.meshes.sphere;

      const aspect = w / Math.max(h, 1);
      const proj = mat4Perspective((42 * Math.PI) / 180, aspect, 0.1, 50.0);
      const camPos = [
        Math.cos(this.pitch) * Math.sin(this.yaw) * this.dist,
        Math.sin(this.pitch) * this.dist,
        Math.cos(this.pitch) * Math.cos(this.yaw) * this.dist,
      ];
      const view = mat4LookAt(camPos, [0, 0, 0], [0, 1, 0]);
      const viewProj = mat4Mul(proj, view);
      const model = mat4Identity();
      const normMat = mat3NormalFromMat4(model);

      const lightDir = [
        Math.cos(this.lightAngle) * 0.72,
        0.74,
        Math.sin(this.lightAngle) * 0.72,
      ];

      gl.enable(gl.DEPTH_TEST);
    if (this.twoSided || this.meshName === 'plane' || this.blendMode === 'cutout') {
        gl.disable(gl.CULL_FACE);
      } else {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
      }

      const drawMesh = () => {
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      };

      if (this.blendMode === 'alpha') {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      } else if (this.blendMode === 'additive') {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
      } else {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }

      gl.useProgram(this.program);
      if (this.uniforms.uModel) gl.uniformMatrix4fv(this.uniforms.uModel, false, model);
      if (this.uniforms.uViewProj) gl.uniformMatrix4fv(this.uniforms.uViewProj, false, viewProj);
      if (this.uniforms.uNormalMat) gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, normMat);
      if (this.uniforms.uTime) gl.uniform1f(this.uniforms.uTime, this.time);
      if (this.uniforms.uCamPos) gl.uniform3f(this.uniforms.uCamPos, camPos[0], camPos[1], camPos[2]);
      if (this.uniforms.uLightDir) gl.uniform3f(this.uniforms.uLightDir, lightDir[0], lightDir[1], lightDir[2]);
      if (this.uniforms.uResolution) gl.uniform2f(this.uniforms.uResolution, w, h);
      if (this.uniforms.uExposure) gl.uniform1f(this.uniforms.uExposure, this.exposure);

      // Two-pass back-then-front rendering for transparent/additive closed meshes prevents sorting artifacts!
      if ((this.blendMode === 'alpha' || this.blendMode === 'additive') && this.twoSided && this.meshName !== 'plane') {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        drawMesh();
        gl.cullFace(gl.BACK);
        drawMesh();
      } else {
        drawMesh();
      }

      gl.depthMask(true);

      if (this.wireframe && this.wireProg) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(this.wireProg);
        gl.uniformMatrix4fv(this.wireVpLoc, false, viewProj);
        gl.bindVertexArray(mesh.wVao);
        gl.drawElements(gl.LINES, mesh.wCount, gl.UNSIGNED_INT, 0);
        gl.disable(gl.BLEND);
      }

      gl.bindVertexArray(null);
    }
  }

  SGE.Preview3D = Preview3D;
})((window.SGE = window.SGE || {}));
