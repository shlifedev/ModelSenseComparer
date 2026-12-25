// 한 프레임 = (u: 카메라 시각, w: 세계 시각)의 순수 함수. 바깥 레이어부터 안쪽으로 그린다.
class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2를 쓸 수 없는 브라우저예요.');
    this.canvas = canvas; this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.progs = {}; this.empty = gl.createVertexArray();
    const P = (n, v, f) => this.progs[n] = this.program(v, f, n);
    P('lcd', VS_FULL, FS_LCD); P('lcdq', VS_QUAD3, FS_LCD); P('planet', VS_FULL, FS_PLANET); P('cloud', VS_FULL, FS_CLOUD); P('city', VS_CITY, FS_CITY); P('room', VS_ROOM, FS_ROOM); P('glass', VS_GLASS, FS_GLASS); P('rain', VS_RAIN, FS_RAIN);
    P('space', VS_FULL, FS_SPACE); P('star', VS_STAR, FS_STAR); P('body', VS_BODY, FS_BODY); P('line', VS_LINE, FS_LINE); P('gals', VS_GALS, FS_GALS); P('down', VS_FULL, FS_DOWN); P('up', VS_FULL, FS_UP); P('final', VS_FULL, FS_FINAL);
  }
  program(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const U = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); U[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, U };
  }
  use(name, vals) { const gl = this.gl, { p, U } = this.progs[name]; gl.useProgram(p); this.cur = U; this.unit = 0; if (vals) this.set(vals); }
  set(vals) { const gl = this.gl; for (const k in vals) { const u = this.cur[k]; if (!u) continue; const v = vals[k], l = u[0]; switch (u[1]) { case gl.FLOAT: gl.uniform1f(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + this.unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, this.unit++); break; case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + this.unit); gl.bindTexture(gl.TEXTURE_3D, v); gl.uniform1i(l, this.unit++); break; } } }
  tex2D(w, h, ifmt, fmt, type, data, o = {}) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (data instanceof HTMLCanvasElement) gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, fmt, type, data); else gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); const wr = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (o.mip) gl.generateMipmap(gl.TEXTURE_2D); if (o.aniso && this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; }
  vao(list, index) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); for (const { data, stride, attrs, div } of list) { const b = this.lastBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (const [loc, n, off] of attrs) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, off * 4); if (div) gl.vertexAttribDivisor(loc, 1); } } if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); } gl.bindVertexArray(null); return v; }
  async load(progress = () => { }) {
    const gl = this.gl, step = async s => { progress(s); await new Promise(r => setTimeout(r, 0)); };
    await step('픽셀을 찍는 중'); this.game = new PixelGame(); this.game.frame(0);
    this.tGame = this.tex2D(0, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, this.game.c, { clamp: true, mip: true });
    const ui = drawUI(this.game), at = drawAtlas(this.game);
    this.tFB = this.tex2D(0, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, ui, { clamp: true, mip: true }); this.tAtlas = this.tex2D(0, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, at, { clamp: true, mip: true, aniso: true });
    await step('구름과 바다를 섞는 중'); const n2 = bakeNoise2D(); this.tN = this.tex2D(n2.size, n2.size, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, n2.data, { mip: true });
    await step('은하 사이에 실을 잇는 중'); const web = this.web = bakeWeb(); this.tWeb = this.tex2D(web.size, web.size, gl.R8, gl.RED, gl.UNSIGNED_BYTE, web.data, { mip: true });
    const n3 = bakeNoise3D(); this.tN3 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.tN3); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n3.size, n3.size, n3.size, 0, gl.RED, gl.UNSIGNED_BYTE, n3.data); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.generateMipmap(gl.TEXTURE_3D);
    await step('방을 어지르는 중'); const { mesh, fairy } = buildRoom(); bakeRoom(mesh, fairy); this.roomN = mesh.idx.length; this.roomTris = this.roomN / 3;
    this.vRoom = this.vao([{ data: new Float32Array(mesh.v), stride: 16, attrs: [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 3, 9], [4, 4, 12]] }], new Uint32Array(mesh.idx));
    const zc = (WIN_Z + OUT_Z) / 2, gq = []; for (const s of [-1, 1]) for (const k of [0, 1]) { const cx = s * (.98 - k * .05), z = zc + .03 + k * .045, a = cx - .26, c = cx + .26, l = -.31, h = 1.01; gq.push(a, l, z, c, l, z, c, h, z, a, l, z, c, h, z, a, h, z); } this.vGlass = this.vao([{ data: new Float32Array(gq), stride: 3, attrs: [[0, 3, 0]] }]);
    await step('도시에 불을 켜는 중'); const hillAt = (x, z) => { const s = (px, pz, L, ch) => n2.data[(Math.floor(mod(pz / L, 1) * 512) * 512 + Math.floor(mod(px / L, 1) * 512)) * 4 + ch] / 255; return sstep(.60, .66, s(x + 2300, z - 1500, 1.25e4, 1) + .06 * (s(x, z, 2100, 0) - .5)) * sstep(900, 1700, Math.hypot(x, z)); }; const city = buildCity((x, z) => hillAt(x, z) < .35); this.cityN = city.data.length / 8; this.chunks = city.chunks; this.vCity = this.vao([{ data: CUBE, stride: 6, attrs: [[0, 3, 0], [1, 3, 3]] }, { data: city.data, stride: 8, attrs: [[2, 4, 0], [3, 4, 4]], div: 1 }]); this.bCity = this.lastBuf;
    await step('별을 뿌리는 중'); const st = buildStars(), du = buildDust(), ga = buildGalaxies(), ob = buildOrbits(); const sa = [[0, 3, 0], [1, 4, 3]]; this.starN = st.length / 7; this.vStar = this.vao([{ data: st, stride: 7, attrs: sa }]); this.dustN = du.length / 7; this.vDust = this.vao([{ data: du, stride: 7, attrs: sa }]); this.galN = ga.length / 12; this.vGals = this.vao([{ data: ga, stride: 12, attrs: [[0, 4, 0], [1, 4, 4], [2, 4, 8]], div: 1 }]); this.rings = ob.rings; this.vLine = this.vao([{ data: ob.data, stride: 4, attrs: [[0, 4, 0]] }]);
  }
  resize(w, h) {
    w = Math.max(16, w | 0); h = Math.max(16, h | 0); if (this.W === w && this.H === h) return; const gl = this.gl; this.W = w; this.H = h; this.canvas.width = w; this.canvas.height = h;
    if (this.fbo) { for (const f of [this.fbo, this.res, ...this.mips]) { gl.deleteFramebuffer(f.f); if (f.t) gl.deleteTexture(f.t); if (f.c) gl.deleteRenderbuffer(f.c); if (f.d) gl.deleteRenderbuffer(f.d); } }
    const ifmt = this.hdr ? gl.RGBA16F : gl.RGBA8, type = this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, smp = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, ifmt, gl.SAMPLES)[0] || 0);
    const mk = (w, h) => { const t = this.tex2D(w, h, ifmt, gl.RGBA, type, null, { clamp: true }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t, w, h }; };
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, ifmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); this.fbo = { f, c, d };
    this.res = mk(w, h); this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(mk(a, b)); }
  }
  tri() { this.gl.bindVertexArray(this.empty); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  render(u, w) { this.renderCam(cameraAt(u, this.W / this.H), mod(w, DUR)); }
  renderCam(cam, w) {
    const gl = this.gl, { W, H } = this, L = cam.lam, pix = 2 * cam.ty / H; this.cam = cam;
    const ray = { uRight: cam.right, uUp: cam.up, uBack: cam.back, uTan: [cam.tx, cam.ty], uRes: [W, H], uPix: pix };
    if (this.game.frame(w)) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tGame); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, this.game.c); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.f); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const add = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }, over = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
    if (L > 5.0) this.drawUniverse(cam, ray, w, add, over);
    if (L > 13.6) { add(); this.drawLCD('lcd', scaleCam(cam, 1 / LOOP_R), ray); if (L < 18.6) this.drawGalaxies(cam, ray, add); }
    if (L < 5.4) this.drawLocal(cam, ray, w, over);
    this.post(L);
  }
  lcdU(cam) { return { uCam: mul3(cam.pos, 1 / PX), uFB: this.tFB, uGame: this.tGame, uWebT: this.tWeb, uFocal: [HL_FB.x, HL_FB.y, SUB, 0], uNode: this.web.node, uWebMean: this.web.mean, uGain: 1 }; }
  drawLCD(name, cam, ray, extra) { const gl = this.gl; this.use(name, { ...ray, ...this.lcdU(cam), ...extra }); if (name === 'lcd') this.tri(); else { gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
  landU(cam, w) { const c = sub3(cam.pos, [0, GROUND_Y, 0]); return { uC: c, uCp: dot3(c, c) + 2 * R_PLANET * c[1], uFlat: cam.lam < 3.75 ? 1 : 0, uLam: cam.lam, uW: w, uN: this.tN, uWebT: this.tWeb, uWebMean: this.web.mean, uSun: SUN_DIR }; }
  drawLocal(cam, ray, w, over) {
    const gl = this.gl, L = cam.lam; if (L < -0.75) { gl.disable(gl.BLEND); this.drawLCD('lcd', cam, ray); return; }
    const near = clamp(cam.D * .025, .004, 400), VP = viewProj(cam, [0, 0, 0], near, 9e4), out = L > .40;
    if (out) { over(); this.use('planet', { ...ray, ...this.landU(cam, w) }); this.tri(); }
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); const roomOn = L < 3.3;
    if (roomOn) { this.use('room', { uVP: VP, uW: w, uCamL: cam.pos, uPix: ray.uPix, uAdapt: 1 + 1.5 * sstep(.6, 1.7, L), uN: this.tN, uAtlas: this.tAtlas }); gl.bindVertexArray(this.vRoom); gl.drawElements(gl.TRIANGLES, this.roomN, gl.UNSIGNED_INT, 0); const a = fbToWorld(0, FB_H), b = fbToWorld(FB_W, 0); this.drawLCD('lcdq', cam, ray, { uVP: VP, uRect: [a[0], a[1], b[0], b[1]] }); }
    if (out) { const fade = 1 - sstep(4.5, 5.25, L); if (fade < 1) over(); this.use('city', { ...ray, uVP: VP, uCamL: cam.pos, uW: w, uFade: fade, uHoleOpen: roomOn ? 1 : 0, uN: this.tN }); gl.bindVertexArray(this.vCity); gl.bindBuffer(gl.ARRAY_BUFFER, this.bCity); if (fade > 0) for (const c of this.chunks) { if (!inView(cam, c.c, c.r)) continue; gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, c.first * 32); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, c.first * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, c.n); } }
    over(); gl.depthMask(false);
    if (roomOn && out) { this.use('glass', { uVP: VP, uCamL: cam.pos, uW: w, uPix: ray.uPix }); gl.bindVertexArray(this.vGlass); gl.drawArrays(gl.TRIANGLES, 0, 24); }
    if (out && L < 3.4) { const alt = cam.pos[1] - GROUND_Y, k = 1 - sstep(700, 1500, alt); for (const [S, v, n] of [[5, 160, 1900], [20, 50, 1900], [80, 18, 1900], [320, 7, 1900]]) { const ls = Math.log10(S), a = sstep(ls - .75, ls - .2, L) * (1 - sstep(ls + .75, ls + 1.35, L)) * k + (S === 5 ? (1 - sstep(.7, 1.3, L)) * .6 : 0); if (a <= .01) continue; this.use('rain', { uVP: VP, uCamL: cam.pos, uUpV: [this.H / 1080, 0, 0], uL: S, uVel: S * v / DUR, uW: w, uA: Math.min(a, 1) * .30, uZ: OUT_Z + .15 }); gl.bindVertexArray(this.empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(true); if (out) this.drawClouds(cam, ray, w, over);
  }
  drawClouds(cam, ray, w, over) { if (cam.pos[1] - GROUND_Y < 1300 || cam.lam > 9.2) return; over(); const c2 = cameraFromLambda(3.55, 1.777), h = [c2.pos[0], c2.pos[2]]; this.use('cloud', { ...ray, ...this.landU(cam, w), uN3: this.tN3, uHole: [0, 0, h[0], h[1]] }); this.tri(); }
  drawUniverse(cam, ray, w, add, over) {
    const gl = this.gl, L = cam.lam, D = cam.D, sc = this.H / 1080, near = D * .01, far = D * 1e7;
    if (L < 17.2) { gl.disable(gl.BLEND); const g = sub3(cam.pos, GAL_C); this.use('space', { ...ray, uS: sub3(cam.pos, SUN_P), uG: mul3(g, 1 / GAL_R), uGU: GAL_U, uGV: GAL_V, uGN: GAL_N, uD: D, uLam: L, uTintB: sstep(16.2, 17.6, L), uN: this.tN, uN3: this.tN3 }); this.tri(); }
    add(); const sunCam = sub3(cam.pos, SUN_P), VPs = viewProj(cam, SUN_P, near, far);
    if (L < 13.7) this.drawGalaxies(cam, ray, add);
    if (L < 15.5) { this.use('star', { uVP: VPs, uCamL: sunCam, uScale: sc, uD: D, uGain: .95, uK: .80, uFlatL: 0, uTint: [1, 1, 1] }); gl.bindVertexArray(this.vStar); gl.drawArrays(gl.POINTS, 0, this.starN); }
    if (L < 13) { this.use('star', { uVP: VPs, uCamL: sunCam, uScale: sc * .8, uD: D, uGain: 1.15, uK: 1.3, uFlatL: 0, uTint: [1, 1, 1] }); gl.bindVertexArray(this.vDust); gl.drawArrays(gl.POINTS, 0, this.dustN);
      const lg = sstep(7.4, 8.5, L) * (1 - sstep(10.4, 11.4, L)); if (lg > .005) { this.use('line', { uVP: VPs, uCamL: sunCam, uD: D, uGain: lg * .42 }); gl.bindVertexArray(this.vLine); for (const r of this.rings) gl.drawArrays(gl.LINE_STRIP, r[0], r[1]); } }
    // 천체는 먼 것부터
    const list = []; if (L < 14.2) { const k = 1 - sstep(12.8, 14.2, L); list.push({ p: [0, 0, 0], r: 4.5e7, t: 0, A: [0, 0, 0], B: [0, 0, 0], s: 0, g: 1.15 * k, e: 15 }); if (L < 12) { const g = 1 - sstep(11, 12, L); for (const b of BODIES) list.push({ ...b, g, e: b.t === 3 ? 2.6 : 1.3 }); for (const m of MOONS) list.push({ ...m, g: g * (1 - sstep(9.6, 10.6, L)), e: 1.3 }); if (L > 8.9) list.push({ p: HOME_REL, r: R_PLANET, t: 1, A: [.03, .10, .28], B: [.55, .75, .95], s: .4, g, e: 1.3 }); } }
    for (const b of list) b.d = len3(sub3(b.p, sunCam)); const hd = len3(sub3(HOME_REL, sunCam)); if (L < 10) list.push({ planet: 1, d: hd - 1 }); list.sort((a, b) => b.d - a.d); over();
    for (const b of list) { if (b.planet) { if (L >= 5.4) { this.use('planet', { ...ray, ...this.landU(cam, w) }); this.tri(); this.drawClouds(cam, ray, w, over); } else if (L > 5) { /* 근거리 패스가 이어서 그린다 */ } continue; }
      this.use('body', { ...ray, uVP: VPs, uCamL: sunCam, uP: b.p, uSunP: [0, 0, 0], uColA: b.A, uColB: b.B, uRingN: norm3([.32, .86, .30]), uR: b.r, uType: b.t, uMin: ray.uPix * 1.1, uExt: b.e, uSeed: b.s, uGain: b.g, uW: w, uN: this.tN }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
  drawGalaxies(cam, ray, add) { const gl = this.gl, L = cam.lam, k = sstep(16.2, 17.6, L); add(); this.use('gals', { ...ray, uVP: viewProj(cam, [0, 0, 0], cam.D * .01, cam.D * 1e9), uCamL: cam.pos, uD: cam.D, uGain: .42 * lerp(.05, 1, sstep(13.2, 14.7, L)), uN: this.tN, uTint: [lerp(1, .22, k), lerp(1, .40, k), 1] }); gl.bindVertexArray(this.vGals); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.galN); }
  post(L) {
    const gl = this.gl, { W, H } = this; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbo.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.res.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    let src = this.res; this.mips.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); this.use('down', { uT: src.t, uTx: [1 / m.w, 1 / m.h], uFirst: i === 0 ? 1 : 0 }); this.tri(); src = m; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = this.mips.length - 1; i > 0; i--) { const a = this.mips[i], b = this.mips[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); this.use('up', { uT: a.t, uTx: [1 / b.w, 1 / b.h], uSr: [1 / a.w, 1 / a.h], uA: .85 }); this.tri(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); this.use('final', { uT: this.res.t, uB: this.mips[0].t, uTx: [1 / W, 1 / H], uBloom: bloomAt(L), uExp: exposureAt(L) }); this.tri();
  }
}
// 눈이 어두움에 적응하듯 천천히 바뀌는 노출. 양 끝 값이 같아야 이음매가 맞는다
const exposureAt = pchip([[LAMBDA0, .80], [-1.2, .78], [-.4, .95], [.3, 1.08], [1.2, 1.12], [3, 1.1], [5, 1], [16, 1], [17.6, .92], [LAMBDA0 + LOOP_DEC, .80]]);
const bloomAt = pchip([[-9, .10], [-1.9, .10], [30, .10]]);
