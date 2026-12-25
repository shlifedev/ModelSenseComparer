// 작은 WebGL2 렌더러. 좌표는 화면 중심이 (0,0), 아래가 +y, 기준 화면이 390x844.
import * as SH from './shaders.js';
import { hash } from '../core/rng.js';

const REF_W = 390, REF_H = 844;

function noiseData(n = 256) {
  // 타일로 이어지는 잡음 네 장: R 큰 얼룩, G 중간 결, B 종이 섬유, A 모래
  const d = new Uint8Array(n * n * 4);
  const lat = (seed, cx, cy) => {
    const t = new Float32Array(cx * cy);
    for (let i = 0; i < t.length; i++) t[i] = hash(i * 1.37 + seed * 91.7);
    return (x, y) => {
      const u = (x / n) * cx, v = (y / n) * cy, x0 = Math.floor(u), y0 = Math.floor(v);
      let fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const g = (a, b) => t[((b + cy) % cy) * cx + ((a + cx) % cx)];
      return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
    };
  };
  const r = [lat(1, 4, 4), lat(2, 8, 8), lat(3, 16, 16), lat(4, 32, 32)];
  const g = [lat(5, 16, 16), lat(6, 32, 32), lat(7, 64, 64), lat(8, 128, 128)];
  const b = [lat(9, 8, 64), lat(10, 64, 10), lat(11, 24, 110)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    d[i] = 255 * (r[0](x, y) * 0.45 + r[1](x, y) * 0.28 + r[2](x, y) * 0.17 + r[3](x, y) * 0.1);
    d[i + 1] = 255 * (g[0](x, y) * 0.35 + g[1](x, y) * 0.3 + g[2](x, y) * 0.2 + g[3](x, y) * 0.15);
    d[i + 2] = 255 * (b[0](x, y) * 0.4 + b[1](x, y) * 0.35 + b[2](x, y) * 0.25);
    d[i + 3] = 255 * hash(i * 0.731);
  }
  return d;
}

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.quality = 1;
    this.cache = new Map();
    this.lost = false;
    this.cam = { x: 0, y: 0, z: 1, r: 0 };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.init(); this.lost = false; });
    this.init();
    this.resize();
  }

  init() {
    const gl = (this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('webgl2');
    this.cache.clear();
    this.prog = {};
    this.noise = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // 격자 메시: 위에서 아래 순서라 종이가 말려 올라올 때 화가 알고리즘으로 겹친다.
    const NX = 12, NY = 48, v = [], ix = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) v.push(i / NX, j / NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; ix.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); }
    this.gridN = ix.length;
    this.grid = gl.createVertexArray(); gl.bindVertexArray(this.grid);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    // 입자 인스턴스
    this.MAXP = 900;
    this.pdata = new Float32Array(this.MAXP * 10); this.pn = 0;
    this.pvao = gl.createVertexArray(); gl.bindVertexArray(this.pvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.pbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf); gl.bufferData(gl.ARRAY_BUFFER, this.pdata.byteLength, gl.DYNAMIC_DRAW);
    for (const [loc, size, off] of [[1, 4, 0], [2, 2, 16], [3, 4, 24]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 40, off); gl.vertexAttribDivisor(loc, 1); }
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    for (const k of Object.keys(SH.PROGRAMS)) this.program(k);
  }

  program(name) {
    if (this.prog[name]) return this.prog[name];
    const gl = this.gl, [vs, fs] = SH.PROGRAMS[name], p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return (this.prog[name] = { p, u });
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    this.scale = Math.min(w / REF_W, h / REF_H);
    this.vw = w / this.scale; this.vh = h / this.scale;
    this.px = pw / this.vw;
  }
  toWorld(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    return [(cx - r.left) / this.scale - this.vw / 2, (cy - r.top) / this.scale - this.vh / 2];
  }

  begin() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.02, 0.02, 0.03, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.pn = 0; this.draws = 0;
    this.setCam(0, 0, 1, 0);
  }
  setCam(x, y, z = 1, r = 0) { this.flush(); this.cam = { x, y, z, r }; }

  blend(m) {
    const gl = this.gl;
    if (m === 'add') gl.blendFunc(gl.ONE, gl.ONE);
    else if (m === 'mul') gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  use(name, uni, texs = []) {
    const gl = this.gl, { p, u } = this.program(name);
    gl.useProgram(p);
    const set = (k, v) => {
      const e = u[k]; if (!e || v == null) return;
      if (e[1] === gl.SAMPLER_2D) gl.uniform1i(e[0], v);
      else if (e[1] === gl.FLOAT) gl.uniform1f(e[0], v);
      else if (e[1] === gl.FLOAT_VEC2) gl.uniform2fv(e[0], v);
      else if (e[1] === gl.FLOAT_VEC3) gl.uniform3fv(e[0], v);
      else if (e[1] === gl.FLOAT_VEC4) gl.uniform4fv(e[0], v);
    };
    set('u_vis', [this.vw, this.vh]); set('u_cam', [this.cam.x, this.cam.y, this.cam.z, this.cam.r]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); set('u_noise', 0);
    texs.forEach(([k, t], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); set(k, i + 1); });
    for (const k in uni) set(k, uni[k]);
  }

  // 화면 전체 셰이더
  full(name, uni = {}, texs = [], blend = 'over') {
    this.flush(); const gl = this.gl;
    this.blend(blend); this.use(name, uni, texs);
    gl.bindVertexArray(this.pvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.draws++;
  }
  // 격자 메시 사각형
  quad(name, box, uni = {}, texs = [], blend = 'over') {
    this.flush(); const gl = this.gl;
    this.blend(blend); this.use(name, { u_box: box, ...uni }, texs);
    gl.bindVertexArray(this.grid); gl.drawElements(gl.TRIANGLES, this.gridN, gl.UNSIGNED_SHORT, 0); this.draws++;
  }

  // 캔버스에서 만든 텍스처. 컨텍스트가 복구되면 캐시가 비어 자동으로 다시 만든다.
  tex(key, make) {
    let t = this.cache.get(key);
    if (!t) {
      const c = make(), gl = this.gl;
      t = { t: gl.createTexture(), w: c.width, h: c.height, last: 0 };
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t.t);
      this.upload(c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.cache.set(key, t);
    }
    return t;
  }
  upload(c) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  // 자주 바뀌는 텍스처 (먹 자국)
  live(key, c, dirty) {
    let t = this.cache.get(key); const gl = this.gl;
    if (!t) {
      t = { t: gl.createTexture() }; this.cache.set(key, t); dirty = true;
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    if (dirty) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t.t); this.upload(c); }
    return t;
  }
  drop(prefix) {
    for (const [k, t] of this.cache) if (k.startsWith(prefix)) { this.gl.deleteTexture(t.t); this.cache.delete(k); }
  }

  // kind: 0 번진 점, 1 원, 2 종이 꽃잎, 3 붓 자국, 4 고리, 5 찢긴 종이, 6 불티, 7 물방울, 8 낙관
  p(kind, x, y, w, h, rot, col, a = 1, seed = 0) {
    if (this.pn >= this.MAXP) this.flush();
    const d = this.pdata, i = this.pn++ * 10;
    d[i] = x; d[i + 1] = y; d[i + 2] = w; d[i + 3] = h; d[i + 4] = rot; d[i + 5] = kind + (seed % 1) * 0.9;
    d[i + 6] = col[0]; d[i + 7] = col[1]; d[i + 8] = col[2]; d[i + 9] = a;
  }
  flush(blend = this.pblend ?? 'over') {
    if (!this.pn) return;
    const gl = this.gl, n = this.pn; this.pn = 0;
    this.blend(blend); this.use('dots', {});
    gl.bindVertexArray(this.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pdata, 0, n * 10);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); this.draws++;
  }
}

export const rgb = (hex) => { const a = parseInt(hex.slice(1), 16); return [((a >> 16) & 255) / 255, ((a >> 8) & 255) / 255, (a & 255) / 255]; };
