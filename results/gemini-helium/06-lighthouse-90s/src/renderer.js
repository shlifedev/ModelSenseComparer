/* WebGL2 HDR multi-pass renderer.
 * Stateless: render(t) depends solely on t (pure deterministic function).
 */
(function (root) {
  'use strict';

  const T = root.LH.Timeline;
  const G = root.LH.Geometry;
  const S = root.LH.Shaders;

  function compileShader(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown error';
      throw new Error(`Shader compile error [${label}]: ${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc, label) {
    const prog = gl.createProgram();
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, label + ':VS');
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, label + ':FS');
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'unknown error';
      throw new Error(`Program link error [${label}]: ${log}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const uniforms = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      if (!info) continue;
      // Strip trailing [0] for array uniforms
      const cleanName = info.name.replace(/\[0\]$/, '');
      uniforms[cleanName] = gl.getUniformLocation(prog, info.name);
      if (info.name !== cleanName) {
        uniforms[info.name] = gl.getUniformLocation(prog, info.name);
      }
    }
    return { prog, u: uniforms };
  }

  function createColorTex(gl, w, h, hdrFormat, filter) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const fmt = hdrFormat ? gl.RGBA16F : gl.RGBA8;
    const type = hdrFormat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  function createFBO(gl, w, h, hdrFormat, withDepth) {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const colorTex = createColorTex(gl, w, h, hdrFormat, gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
    let depthTex = null;
    if (withDepth) {
      depthTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, depthTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    }
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`FBO incomplete (${w}x${h}, hdr=${hdrFormat}, depth=${withDepth}): 0x${status.toString(16)}`);
    }
    return { fb, colorTex, depthTex, w, h };
  }

  function destroyFBO(gl, fbo) {
    if (!fbo) return;
    if (fbo.colorTex) gl.deleteTexture(fbo.colorTex);
    if (fbo.depthTex) gl.deleteTexture(fbo.depthTex);
    if (fbo.fb) gl.deleteFramebuffer(fbo.fb);
  }

  function uploadSolidMesh(gl, data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 8 * 4);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: data.indices.length };
  }

  function uploadOceanMesh(gl, data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
    const stride = 5 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 3 * 4);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: data.indices.length };
  }

  function extractNormalMat3(m4) {
    // Upper-left 3x3 inverse transpose (for uniform/rigid transforms, simple cofactor works for any scale!)
    const a00 = m4[0], a01 = m4[4], a02 = m4[8];
    const a10 = m4[1], a11 = m4[5], a12 = m4[9];
    const a20 = m4[2], a21 = m4[6], a22 = m4[10];
    const c00 = a11 * a22 - a12 * a21;
    const c01 = -(a10 * a22 - a12 * a20);
    const c02 = a10 * a21 - a11 * a20;
    const c10 = -(a01 * a22 - a02 * a21);
    const c11 = a00 * a22 - a02 * a20;
    const c12 = -(a00 * a21 - a01 * a20);
    const c20 = a01 * a12 - a02 * a11;
    const c21 = -(a00 * a12 - a02 * a10);
    const c22 = a00 * a11 - a01 * a10;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    const invDet = Math.abs(det) > 1e-8 ? 1.0 / det : 1.0;
    // Column-major transpose of cofactor = cofactor directly laid out by columns
    return new Float32Array([
      c00 * invDet, c01 * invDet, c02 * invDet,
      c10 * invDet, c11 * invDet, c12 * invDet,
      c20 * invDet, c21 * invDet, c22 * invDet
    ]);
  }

  function projectToUv(vp, p) {
    const x = vp[0]*p[0] + vp[4]*p[1] + vp[8]*p[2] + vp[12];
    const y = vp[1]*p[0] + vp[5]*p[1] + vp[9]*p[2] + vp[13];
    const w = vp[3]*p[0] + vp[7]*p[1] + vp[11]*p[2] + vp[15];
    if (w <= 0.1) return { uv: [0.5, 0.5], vis: 0.0 };
    const nx = x / w, ny = y / w;
    const u = nx * 0.5 + 0.5, v = ny * 0.5 + 0.5;
    const vis = (u > -0.25 && u < 1.25 && v > -0.25 && v < 1.25) ? 1.0 : 0.0;
    return { uv: [u, v], vis };
  }

  class LighthouseRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
      if (!gl) {
        throw new Error('WebGL2 is required to play this cinematic.');
      }
      this.gl = gl;

      // Check HDR render target support
      const extFloat = gl.getExtension('EXT_color_buffer_float');
      const extHalf = gl.getExtension('EXT_color_buffer_half_float');
      this.hdrSupported = Boolean(extFloat || extHalf);
      this.extLinear = gl.getExtension('OES_texture_float_linear');
      this.rendererName = this.queryRendererName();

      // Compile all shader programs
      this.progSky = createProgram(gl, S.FULLSCREEN_VERT, S.SKY_FRAG, 'sky');
      this.progOcean = createProgram(gl, S.OCEAN_VERT, S.OCEAN_FRAG, 'ocean');
      this.progSolid = createProgram(gl, S.SOLID_VERT, S.SOLID_FRAG, 'solid');
      this.progGlass = createProgram(gl, S.SOLID_VERT, S.GLASS_FRAG, 'glass');
      this.progVol = createProgram(gl, S.FULLSCREEN_VERT, S.VOLUMETRIC_FRAG, 'volumetric');
      this.progRain = createProgram(gl, S.RAIN_VERT, S.RAIN_FRAG, 'rain');
      this.progPart = createProgram(gl, S.PARTICLE_VERT, S.PARTICLE_FRAG, 'particles');
      this.progBright = createProgram(gl, S.FULLSCREEN_VERT, S.BRIGHT_FRAG, 'bright');
      this.progBlur = createProgram(gl, S.FULLSCREEN_VERT, S.BLUR_FRAG, 'blur');
      this.progComp = createProgram(gl, S.FULLSCREEN_VERT, S.COMPOSITE_FRAG, 'composite');

      // Empty VAO for fullscreen triangle passes
      this.emptyVao = gl.createVertexArray();

      // Build procedural 3D meshes
      this.meshCliff = uploadSolidMesh(gl, G.buildCliffIsland());
      this.meshTower = uploadSolidMesh(gl, G.buildLighthouse());
      this.meshFresnel = uploadSolidMesh(gl, G.buildFresnelAssembly());
      this.meshGlass = uploadSolidMesh(gl, G.buildLanternGlass());
      this.meshShip = uploadSolidMesh(gl, G.buildShip());
      this.meshOcean = uploadOceanMesh(gl, G.buildOceanGrid());

      // Instanced rain setup (1800 streaks)
      this.rainCount = 1800;
      this.rainVao = gl.createVertexArray();
      gl.bindVertexArray(this.rainVao);
      const quadVerts = new Float32Array([-1,0, 1,0, 1,1, -1,0, 1,1, -1,1]);
      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const rainBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, rainBuf);
      gl.bufferData(gl.ARRAY_BUFFER, G.buildRainData(this.rainCount), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.bindVertexArray(null);

      // Instanced particle billboards (cliff spray + mist + lantern motes + ship steam)
      const pInfo = G.buildParticleData(88, 34, 64);
      this.partCount = pInfo.count;
      this.partVao = gl.createVertexArray();
      gl.bindVertexArray(this.partVao);
      const pqVerts = new Float32Array([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1]);
      const pqBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pqBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pqVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const pBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pInfo.data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.bindVertexArray(null);

      // Precomputed static identity matrix
      this.idMat4 = T.makeModelMat(0, 0, 0, 0, 0, 0, 1, 1, 1);
      this.idMat3 = new Float32Array([1,0,0, 0,1,0, 0,0,1]);

      this.width = 0;
      this.height = 0;
      this.sceneFBO = null;
      this.volFBO = null;
      this.bloomFBOs = []; // 4 levels, each { a, b }
      this.resize(1280, 720);
    }

    queryRendererName() {
      const gl = this.gl;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        return gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || gl.getParameter(gl.RENDERER);
      }
      return gl.getParameter(gl.RENDERER) || 'WebGL2';
    }

    resize(w, h) {
      w = Math.max(320, Math.round(w));
      h = Math.max(180, Math.round(h));
      if (w === this.width && h === this.height && this.sceneFBO) return;
      this.width = w;
      this.height = h;
      this.canvas.width = w;
      this.canvas.height = h;

      const gl = this.gl;
      destroyFBO(gl, this.sceneFBO);
      destroyFBO(gl, this.volFBO);
      for (const pair of this.bloomFBOs) {
        destroyFBO(gl, pair.a);
        destroyFBO(gl, pair.b);
      }
      this.bloomFBOs = [];

      const useHdr = this.hdrSupported;
      try {
        this.sceneFBO = createFBO(gl, w, h, useHdr, true);
        this.volFBO = createFBO(gl, Math.max(160, Math.round(w * 0.5)), Math.max(90, Math.round(h * 0.5)), useHdr, false);
        let bw = Math.max(80, Math.round(w * 0.5));
        let bh = Math.max(45, Math.round(h * 0.5));
        for (let i = 0; i < 4; i++) {
          this.bloomFBOs.push({
            a: createFBO(gl, bw, bh, useHdr, false),
            b: createFBO(gl, bw, bh, useHdr, false)
          });
          bw = Math.max(20, Math.round(bw * 0.5));
          bh = Math.max(12, Math.round(bh * 0.5));
        }
      } catch (e) {
        // Fallback to RGBA8 if RGBA16F fails on constrained driver
        this.hdrSupported = false;
        this.sceneFBO = createFBO(gl, w, h, false, true);
        this.volFBO = createFBO(gl, Math.max(160, Math.round(w * 0.5)), Math.max(90, Math.round(h * 0.5)), false, false);
        let bw = Math.max(80, Math.round(w * 0.5));
        let bh = Math.max(45, Math.round(h * 0.5));
        for (let i = 0; i < 4; i++) {
          this.bloomFBOs.push({
            a: createFBO(gl, bw, bh, false, false),
            b: createFBO(gl, bw, bh, false, false)
          });
          bw = Math.max(20, Math.round(bw * 0.5));
          bh = Math.max(12, Math.round(bh * 0.5));
        }
      }
    }

    render(t) {
      const gl = this.gl;
      const frame = T.evaluateFrame(t);
      const { cam, lamp, lightning, ship, storm } = frame;
      const aspect = this.width / this.height;
      const near = 0.25;
      const far = 3200.0;
      const mats = T.makeViewProj(cam, aspect, near, far);
      const lanternPos = [0.0, T.WORLD.lanternCenterY, 0.0];

      // --- PASS 1: Main 3D HDR Scene (Sky + Ocean + Solid World + Translucent Glass + Spray + Rain) ---
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO.fb);
      gl.viewport(0, 0, this.width, this.height);
      gl.depthMask(true);
      gl.clearColor(0.008, 0.014, 0.028, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1A. Storm Sky Dome (no depth write)
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.progSky.prog);
      const sk = this.progSky.u;
      gl.uniformMatrix4fv(sk.uInvViewProj, false, mats.invViewProj);
      gl.uniform3fv(sk.uCamPos, cam.pos);
      gl.uniform1f(sk.uTime, frame.t);
      gl.uniform1f(sk.uStorm, storm);
      gl.uniform1f(sk.uLightning, lightning.intensity);
      gl.uniform3fv(sk.uLightningDir, lightning.dir);
      gl.uniform1f(sk.uLightningAz, lightning.az);
      gl.uniform1f(sk.uLightningSeed, lightning.eventIdx + 1.0);
      gl.uniform3fv(sk.uLanternPos, lanternPos);
      gl.uniform3fv(sk.uBeamDirA, lamp.beamDirA);
      gl.uniform3fv(sk.uBeamDirB, lamp.beamDirB);
      gl.uniform1f(sk.uBeamPower, lamp.beamPower);
      gl.uniform1f(sk.uFade, cam.fade);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 1B. 3D Displaced Gerstner Storm Ocean (depth test on!)
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.useProgram(this.progOcean.prog);
      const oc = this.progOcean.u;
      gl.uniformMatrix4fv(oc.uViewProj, false, mats.viewProj);
      gl.uniform3fv(oc.uCamPos, cam.pos);
      gl.uniform1f(oc.uTime, frame.t);
      gl.uniform1f(oc.uStorm, storm);
      gl.uniform1f(oc.uLightning, lightning.intensity);
      gl.uniform3fv(oc.uLightningDir, lightning.dir);
      gl.uniform3fv(oc.uLanternPos, lanternPos);
      gl.uniform3fv(oc.uBeamDirA, lamp.beamDirA);
      gl.uniform3fv(oc.uBeamDirB, lamp.beamDirB);
      gl.uniform1f(oc.uBeamPower, lamp.beamPower);
      gl.uniform3fv(oc.uShipPos, ship.pos);
      gl.uniform3fv(oc.uShipLampPos, ship.lampPos);
      gl.uniform1f(oc.uShipSignal, ship.signal);
      gl.uniform1f(oc.uFogDensity, cam.fogDensity);
      gl.bindVertexArray(this.meshOcean.vao);
      gl.drawElements(gl.TRIANGLES, this.meshOcean.count, gl.UNSIGNED_INT, 0);

      // 1C. Solid PBR World (Cliff, Lighthouse, Fresnel Drum, Ship)
      gl.useProgram(this.progSolid.prog);
      const so = this.progSolid.u;
      gl.uniformMatrix4fv(so.uViewProj, false, mats.viewProj);
      gl.uniform3fv(so.uCamPos, cam.pos);
      gl.uniform1f(so.uTime, frame.t);
      gl.uniform1f(so.uStorm, storm);
      gl.uniform1f(so.uLightning, lightning.intensity);
      gl.uniform3fv(so.uLightningDir, lightning.dir);
      gl.uniform3fv(so.uLanternPos, lanternPos);
      gl.uniform3fv(so.uBeamDirA, lamp.beamDirA);
      gl.uniform3fv(so.uBeamDirB, lamp.beamDirB);
      gl.uniform1f(so.uBeamPower, lamp.beamPower);
      gl.uniform1f(so.uFilamentGlow, lamp.filamentGlow);
      gl.uniform1fv(so.uWinLit, new Float32Array(lamp.winLit));
      gl.uniform1f(so.uCottageGlow, lamp.cottageGlow);
      gl.uniform1f(so.uShipDeckLight, ship.deckLight);
      gl.uniform1f(so.uShipSignal, ship.signal);
      gl.uniform3fv(so.uShipLampPos, ship.lampPos);
      gl.uniform1f(so.uFogDensity, cam.fogDensity);
      gl.uniform1f(so.uInteriorMode, cam.interiorMode);

      // Cliff island
      gl.uniformMatrix4fv(so.uModel, false, this.idMat4);
      gl.uniformMatrix3fv(so.uNormalMat, false, this.idMat3);
      gl.bindVertexArray(this.meshCliff.vao);
      gl.drawElements(gl.TRIANGLES, this.meshCliff.count, gl.UNSIGNED_INT, 0);

      // Lighthouse tower & cottage
      gl.bindVertexArray(this.meshTower.vao);
      gl.drawElements(gl.TRIANGLES, this.meshTower.count, gl.UNSIGNED_INT, 0);

      // Rotating First-Order Fresnel Lens Drum + Filament + Brass Gear Ring
      const fresnelMat = T.makeModelMat(0, T.WORLD.lanternCenterY, 0, lamp.angle, 0, 0, 1, 1, 1);
      gl.uniformMatrix4fv(so.uModel, false, fresnelMat);
      gl.uniformMatrix3fv(so.uNormalMat, false, extractNormalMat3(fresnelMat));
      gl.bindVertexArray(this.meshFresnel.vao);
      gl.drawElements(gl.TRIANGLES, this.meshFresnel.count, gl.UNSIGNED_INT, 0);

      // Pitching & rolling coastal ship on Gerstner waves
      const shipMat = T.makeModelMat(ship.pos[0], ship.pos[1], ship.pos[2], ship.heading, ship.pitch, ship.roll, 1, 1, 1);
      gl.uniformMatrix4fv(so.uModel, false, shipMat);
      gl.uniformMatrix3fv(so.uNormalMat, false, extractNormalMat3(shipMat));
      gl.bindVertexArray(this.meshShip.vao);
      gl.drawElements(gl.TRIANGLES, this.meshShip.count, gl.UNSIGNED_INT, 0);

      // 1D. Translucent outer rain-streaked lantern glass
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.progGlass.prog);
      const gg = this.progGlass.u;
      gl.uniformMatrix4fv(gg.uViewProj, false, mats.viewProj);
      gl.uniformMatrix4fv(gg.uModel, false, this.idMat4);
      gl.uniformMatrix3fv(gg.uNormalMat, false, this.idMat3);
      gl.uniform3fv(gg.uCamPos, cam.pos);
      gl.uniform1f(gg.uTime, frame.t);
      gl.uniform1f(gg.uLightning, lightning.intensity);
      gl.uniform1f(gg.uFilamentGlow, lamp.filamentGlow);
      gl.uniform1f(gg.uBeamPower, lamp.beamPower);
      gl.uniform1f(gg.uInteriorMode, cam.interiorMode);
      gl.bindVertexArray(this.meshGlass.vao);
      gl.drawElements(gl.TRIANGLES, this.meshGlass.count, gl.UNSIGNED_INT, 0);

      // 1E. Instanced cliff spray plumes, sea mist, lantern dust motes & ship steam
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.progPart.prog);
      const pt = this.progPart.u;
      gl.uniformMatrix4fv(pt.uViewProj, false, mats.viewProj);
      gl.uniform3fv(pt.uCamPos, cam.pos);
      gl.uniform3fv(pt.uCamRight, mats.right);
      gl.uniform3fv(pt.uCamUp, mats.up);
      gl.uniform1f(pt.uTime, frame.t);
      gl.uniform1f(pt.uStorm, storm);
      gl.uniform1f(pt.uLightning, lightning.intensity);
      gl.uniform3fv(pt.uLanternPos, lanternPos);
      gl.uniform3fv(pt.uBeamDirA, lamp.beamDirA);
      gl.uniform3fv(pt.uBeamDirB, lamp.beamDirB);
      gl.uniform1f(pt.uBeamPower, lamp.beamPower);
      gl.uniform1f(pt.uFilamentGlow, lamp.filamentGlow);
      gl.uniform3fv(pt.uShipPos, ship.pos);
      gl.uniform1f(pt.uInteriorMode, cam.interiorMode);
      gl.bindVertexArray(this.partVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.partCount);

      // 1F. Instanced 3D deterministic storm rain streaks lit by lighthouse beam!
      gl.useProgram(this.progRain.prog);
      const rn = this.progRain.u;
      gl.uniformMatrix4fv(rn.uViewProj, false, mats.viewProj);
      gl.uniform3fv(rn.uCamPos, cam.pos);
      gl.uniform1f(rn.uTime, frame.t);
      gl.uniform1f(rn.uRainLevel, cam.rainLevel);
      gl.uniform1f(rn.uInteriorMode, cam.interiorMode);
      gl.uniform3fv(rn.uLanternPos, lanternPos);
      gl.uniform3fv(rn.uBeamDirA, lamp.beamDirA);
      gl.uniform3fv(rn.uBeamDirB, lamp.beamDirB);
      gl.uniform1f(rn.uBeamPower, lamp.beamPower);
      gl.uniform1f(rn.uLightning, lightning.intensity);
      gl.bindVertexArray(this.rainVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.rainCount);

      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);

      // --- PASS 2: Half-Resolution Depth-Aware Volumetric Beam Scattering ---
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.volFBO.fb);
      gl.viewport(0, 0, this.volFBO.w, this.volFBO.h);
      gl.useProgram(this.progVol.prog);
      const vl = this.progVol.u;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.depthTex);
      gl.uniform1i(vl.uDepthTex, 0);
      gl.uniformMatrix4fv(vl.uInvViewProj, false, mats.invViewProj);
      gl.uniformMatrix4fv(vl.uViewProj, false, mats.viewProj);
      gl.uniform3fv(vl.uCamPos, cam.pos);
      gl.uniform1f(vl.uTime, frame.t);
      gl.uniform1f(vl.uNear, near);
      gl.uniform1f(vl.uFar, far);
      gl.uniform3fv(vl.uLanternPos, lanternPos);
      gl.uniform3fv(vl.uBeamDirA, lamp.beamDirA);
      gl.uniform3fv(vl.uBeamDirB, lamp.beamDirB);
      gl.uniform1f(vl.uBeamPower, lamp.beamPower);
      gl.uniform1f(vl.uFilamentGlow, lamp.filamentGlow);
      gl.uniform3fv(vl.uShipLampPos, ship.lampPos);
      gl.uniform3fv(vl.uShipSignalDir, ship.signalDir);
      gl.uniform1f(vl.uShipSignal, ship.signal);
      gl.uniform1f(vl.uStorm, storm);
      gl.uniform1f(vl.uInteriorMode, cam.interiorMode);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // --- PASS 3: Bright-Pass + 4-Level Separable Gaussian Bloom Pyramid ---
      const b0 = this.bloomFBOs[0];
      gl.bindFramebuffer(gl.FRAMEBUFFER, b0.a.fb);
      gl.viewport(0, 0, b0.a.w, b0.a.h);
      gl.useProgram(this.progBright.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.colorTex);
      gl.uniform1i(this.progBright.u.uSceneTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.volFBO.colorTex);
      gl.uniform1i(this.progBright.u.uVolTex, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(this.progBlur.prog);
      const bl = this.progBlur.u;
      let prevTex = b0.a.colorTex;
      for (let i = 0; i < this.bloomFBOs.length; i++) {
        const pair = this.bloomFBOs[i];
        // Horizontal blur into pair.b
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair.b.fb);
        gl.viewport(0, 0, pair.b.w, pair.b.h);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, prevTex);
        gl.uniform1i(bl.uTex, 0);
        gl.uniform2f(bl.uDir, 1.0 / pair.b.w, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // Vertical blur into pair.a
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair.a.fb);
        gl.viewport(0, 0, pair.a.w, pair.a.h);
        gl.bindTexture(gl.TEXTURE_2D, pair.b.colorTex);
        gl.uniform2f(bl.uDir, 0.0, 1.0 / pair.a.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        prevTex = pair.a.colorTex;
      }

      // --- PASS 4: Final ACES Filmic Composite to Screen ---
      const lProj = projectToUv(mats.viewProj, lanternPos);
      const sProj = projectToUv(mats.viewProj, ship.lampPos);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.progComp.prog);
      const cp = this.progComp.u;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.colorTex);
      gl.uniform1i(cp.uSceneTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.volFBO.colorTex);
      gl.uniform1i(cp.uVolTex, 1);
      for (let i = 0; i < 4; i++) {
        gl.activeTexture(gl.TEXTURE2 + i);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomFBOs[i].a.colorTex);
        gl.uniform1i(cp['uBloom' + i], 2 + i);
      }
      gl.uniform1f(cp.uTime, frame.t);
      gl.uniform1f(cp.uExposure, cam.exposure);
      gl.uniform1f(cp.uFade, cam.fade);
      gl.uniform1f(cp.uStorm, storm);
      gl.uniform1f(cp.uInteriorMode, cam.interiorMode);
      gl.uniform2f(cp.uResolution, this.width, this.height);
      gl.uniform2fv(cp.uLanternUv, lProj.uv);
      gl.uniform1f(cp.uLanternVisible, lProj.vis);
      gl.uniform1f(cp.uBeamPower, lamp.beamPower);
      gl.uniform2fv(cp.uShipUv, sProj.uv);
      gl.uniform1f(cp.uShipVisible, sProj.vis);
      gl.uniform1f(cp.uShipSignal, ship.signal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      return frame;
    }

    readPixelsRGBA(outBuffer) {
      const gl = this.gl;
      const buf = outBuffer || new Uint8Array(this.width * this.height * 4);
      gl.readPixels(0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return buf;
    }
  }

  root.LH = root.LH || {};
  root.LH.Renderer = LighthouseRenderer;
})(window);
