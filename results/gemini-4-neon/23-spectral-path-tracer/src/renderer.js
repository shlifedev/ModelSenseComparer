// Direct WebGL2 Spectral Path Tracer Engine (Zero Rendering Libraries)
// Manages GPU Kulla-Conty LUT precomputation, SAH BVH/geometry texture uploads,
// MRT progressive path tracing, additive gl.POINTS spectral caustic light tracing,
// temporal + edge-stopping A-Trous denoising, display tone mapping, and GPU verification passes.

(function (global) {
  'use strict';

  const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}`;

  function splitNamedShaders(src) {
    const out = {};
    const parts = src.split(/\/\/\s*@SHADER:\s*(\w+)/);
    for (let i = 1; i < parts.length; i += 2) {
      out[parts[i].trim()] = parts[i + 1].trim();
    }
    return out;
  }

  class SpectralRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: false,
        depth: false,
        stencil: false,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('WebGL2 is not supported in this browser.');
      this.gl = gl;

      this.extColorFloat = gl.getExtension('EXT_color_buffer_float');
      if (!this.extColorFloat) {
        throw new Error('WebGL2 EXT_color_buffer_float is required for spectral accumulation.');
      }
      this.extFloatBlend = !!gl.getExtension('EXT_float_blend');
      this.extFloatLinear = !!gl.getExtension('OES_texture_float_linear');
      this.causticInternalFormat = this.extFloatBlend ? gl.RGBA32F : gl.RGBA16F;

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      this.programs = {};
      this.textures = {};
      this.fbos = {};

      this.renderW = 0;
      this.renderH = 0;
      this.displayW = 0;
      this.displayH = 0;

      this.scene = null;
      this.bvh = null;
      this.frameIndex = 0;
      this.sampleCount = 0;
      this.causticFrames = 0;
      this.accumPing = 0;
      this.histPing = 0;

      this.prevCam = null;
      this.resetTemporal = true;

      this._compileAllShaders();
      this._uploadSpectralLUT();
      this._precomputeKullaContyLUTs();
    }

    _compileShader(type, source, label) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        console.error(`Shader compile error [${label}]:`, log);
        throw new Error(`Shader compile error [${label}]: ${log}`);
      }
      return sh;
    }

    _linkProgram(vertSrc, fragSrc, label) {
      const gl = this.gl;
      const vs = this._compileShader(gl.VERTEX_SHADER, vertSrc, label + ':vert');
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fragSrc, label + ':frag');
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(prog);
        console.error(`Program link error [${label}]:`, log);
        throw new Error(`Program link error [${label}]: ${log}`);
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return { prog, u: {} };
    }

    _u(progObj, name) {
      if (!(name in progObj.u)) {
        progObj.u[name] = this.gl.getUniformLocation(progObj.prog, name);
      }
      return progObj.u[name];
    }

    _compileAllShaders() {
      const S = global.SHADER_SOURCES;
      const common = S.common;
      const lutParts = splitNamedShaders(S.lut);
      const causticParts = splitNamedShaders(S.caustics);
      const denoiseParts = splitNamedShaders(S.denoise);
      const displayParts = splitNamedShaders(S.display);
      const verifyParts = splitNamedShaders(S.verify);

      this.programs.lutMetalE = this._linkProgram(FULLSCREEN_VERT, lutParts.lut_metal_e, 'lutMetalE');
      this.programs.lutMetalAvg = this._linkProgram(FULLSCREEN_VERT, lutParts.lut_metal_avg, 'lutMetalAvg');
      this.programs.lutDielE = this._linkProgram(FULLSCREEN_VERT, lutParts.lut_diel_e, 'lutDielE');
      this.programs.lutDielAvg = this._linkProgram(FULLSCREEN_VERT, lutParts.lut_diel_avg, 'lutDielAvg');

      const ptFrag = `#version 300 es\nprecision highp float;\nprecision highp int;\n${common}\n${S.pathtrace}`;
      this.programs.pathtrace = this._linkProgram(FULLSCREEN_VERT, ptFrag, 'pathtrace');

      const caustVert = `#version 300 es\nprecision highp float;\nprecision highp int;\n${common}\n${causticParts.caustics_vert}`;
      this.programs.caustics = this._linkProgram(caustVert, causticParts.caustics_frag, 'caustics');

      this.programs.temporal = this._linkProgram(FULLSCREEN_VERT, denoiseParts.temporal_frag, 'temporal');
      this.programs.atrous = this._linkProgram(FULLSCREEN_VERT, denoiseParts.atrous_frag, 'atrous');
      this.programs.display = this._linkProgram(FULLSCREEN_VERT, displayParts.display_frag, 'display');

      const vPrismFrag = `#version 300 es\nprecision highp float;\nprecision highp int;\n${common}\n${verifyParts.verify_prism_frag}`;
      const vBvhFrag = `#version 300 es\nprecision highp float;\nprecision highp int;\n${common}\n${verifyParts.verify_bvh_frag}`;
      const vBfFrag = `#version 300 es\nprecision highp float;\nprecision highp int;\n${common}\n${verifyParts.verify_bf_chunk_frag}`;
      this.programs.verifyPrism = this._linkProgram(FULLSCREEN_VERT, vPrismFrag, 'verifyPrism');
      this.programs.verifyBvh = this._linkProgram(FULLSCREEN_VERT, vBvhFrag, 'verifyBvh');
      this.programs.verifyBf = this._linkProgram(FULLSCREEN_VERT, vBfFrag, 'verifyBf');
    }

    _createFloatTex(w, h, data = null, linear = false, internalFormat = null) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const ifmt = internalFormat || gl.RGBA32F;
      const type = ifmt === gl.RGBA16F ? gl.HALF_FLOAT : gl.FLOAT;
      gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, gl.RGBA, type, data);
      const filt = (linear && this.extFloatLinear) ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    _uploadSpectralLUT() {
      const lut = global.SpectralData.buildSpectralLUTTextureData();
      this.textures.spectral = this._createFloatTex(lut.width, lut.height, lut.data, false);
    }

    _precomputeKullaContyLUTs() {
      const gl = this.gl;
      const t0 = performance.now();

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);

      // 1. Metal E(mu, alpha) 64x64 -> E + E_avg
      const metalTmp = this._createFloatTex(64, 64, null, false);
      this.textures.metalLut = this._createFloatTex(64, 64, null, false);

      gl.viewport(0, 0, 64, 64);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, metalTmp, 0);
      gl.useProgram(this.programs.lutMetalE.prog);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures.metalLut, 0);
      gl.useProgram(this.programs.lutMetalAvg.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, metalTmp);
      gl.uniform1i(this._u(this.programs.lutMetalAvg, 'uPrev'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2. Dielectric E(mu, alpha, eta) 1024x32 (32 slices of 32x32) -> (E, Er, E_avg, F_avg)
      const dielTmp = this._createFloatTex(1024, 32, null, false);
      this.textures.dielLut = this._createFloatTex(1024, 32, null, false);

      gl.viewport(0, 0, 1024, 32);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dielTmp, 0);
      gl.useProgram(this.programs.lutDielE.prog);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures.dielLut, 0);
      gl.useProgram(this.programs.lutDielAvg.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dielTmp);
      gl.uniform1i(this._u(this.programs.lutDielAvg, 'uPrev'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteTexture(metalTmp);
      gl.deleteTexture(dielTmp);
      gl.deleteFramebuffer(fbo);
      gl.finish();
      this.lutPrecomputeMs = performance.now() - t0;
    }

    resizeRenderTargets(w, h) {
      w = Math.max(16, Math.floor(w));
      h = Math.max(16, Math.floor(h));
      if (this.renderW === w && this.renderH === h) return;

      const gl = this.gl;
      const disposeKeys = [
        'accum0', 'accum1', 'instant', 'normDepth0', 'normDepth1',
        'albedoRough', 'caustic', 'hist0', 'hist1', 'atrous0', 'atrous1',
      ];
      for (const k of disposeKeys) {
        if (this.textures[k]) gl.deleteTexture(this.textures[k]);
      }
      for (const k of Object.keys(this.fbos)) {
        if (this.fbos[k]) gl.deleteFramebuffer(this.fbos[k]);
      }

      this.renderW = w;
      this.renderH = h;

      this.textures.accum0 = this._createFloatTex(w, h, null, false);
      this.textures.accum1 = this._createFloatTex(w, h, null, false);
      this.textures.instant = this._createFloatTex(w, h, null, false);
      this.textures.normDepth0 = this._createFloatTex(w, h, null, false);
      this.textures.normDepth1 = this._createFloatTex(w, h, null, false);
      this.textures.albedoRough = this._createFloatTex(w, h, null, false);
      this.textures.caustic = this._createFloatTex(w, h, null, false, this.causticInternalFormat);
      this.textures.hist0 = this._createFloatTex(w, h, null, false);
      this.textures.hist1 = this._createFloatTex(w, h, null, false);
      this.textures.atrous0 = this._createFloatTex(w, h, null, true);
      this.textures.atrous1 = this._createFloatTex(w, h, null, true);

      // MRT FBOs for path tracing (ping-pong accum + normDepth)
      for (let i = 0; i < 2; i++) {
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, i === 0 ? this.textures.accum0 : this.textures.accum1, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.textures.instant, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, i === 0 ? this.textures.normDepth0 : this.textures.normDepth1, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT3, gl.TEXTURE_2D, this.textures.albedoRough, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2, gl.COLOR_ATTACHMENT3]);
        this.fbos['pt' + i] = fbo;
      }

      const makeSingleFBO = (tex) => {
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return fbo;
      };
      this.fbos.caustic = makeSingleFBO(this.textures.caustic);
      this.fbos.hist0 = makeSingleFBO(this.textures.hist0);
      this.fbos.hist1 = makeSingleFBO(this.textures.hist1);
      this.fbos.atrous0 = makeSingleFBO(this.textures.atrous0);
      this.fbos.atrous1 = makeSingleFBO(this.textures.atrous1);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.resetAccumulation(true);
    }

    loadScene(scene) {
      const gl = this.gl;
      this.scene = scene;
      this.bvh = global.BVHBuilder.buildBVH(scene.mesh);

      if (this.textures.bvh) gl.deleteTexture(this.textures.bvh);
      if (this.textures.triGeo) gl.deleteTexture(this.textures.triGeo);
      if (this.textures.triNorm) gl.deleteTexture(this.textures.triNorm);

      this.textures.bvh = this._createFloatTex(this.bvh.texWidth, this.bvh.bvhTexH, this.bvh.bvhData, false);
      this.textures.triGeo = this._createFloatTex(this.bvh.texWidth, this.bvh.triTexH, this.bvh.triGeoData, false);
      this.textures.triNorm = this._createFloatTex(this.bvh.texWidth, this.bvh.triTexH, this.bvh.triNormData, false);

      this.resetAccumulation(true);
      return this.bvh;
    }

    resetAccumulation(resetTemporal = false) {
      this.sampleCount = 0;
      this.causticFrames = 0;
      if (resetTemporal) {
        this.resetTemporal = true;
      }
      if (this.fbos.caustic) {
        const gl = this.gl;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos.caustic);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    }

    _bindSceneUniforms(progObj, opts = {}) {
      const gl = this.gl;
      const sc = this.scene;
      const u = (name) => this._u(progObj, name);

      // Bind static & geometry textures on units 0..5
      const bindT = (unit, tex, name) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(u(name), unit);
      };
      bindT(0, this.textures.spectral, 'uSpectralLut');
      bindT(1, this.textures.metalLut, 'uMetalLut');
      bindT(2, this.textures.dielLut, 'uDielLut');
      bindT(3, this.textures.bvh, 'uBvhTex');
      bindT(4, this.textures.triGeo, 'uTriGeoTex');
      bindT(5, this.textures.triNorm, 'uTriNormTex');

      gl.uniform1i(u('uTriCount'), this.bvh.triCount);
      gl.uniform1i(u('uNumLights'), sc.lights.length);
      gl.uniform1i(u('uNumSpheres'), sc.spheres.length);

      // Pack materials
      const matA = new Float32Array(24 * 4);
      const matB = new Float32Array(24 * 4);
      const matC = new Float32Array(24 * 4);
      for (let i = 0; i < sc.materials.length && i < 24; i++) {
        const m = sc.materials[i];
        matA.set(m.A, i * 4);
        matB.set(m.B, i * 4);
        matC.set(m.C, i * 4);
      }
      gl.uniform4fv(u('uMatA[0]'), matA);
      gl.uniform4fv(u('uMatB[0]'), matB);
      gl.uniform4fv(u('uMatC[0]'), matC);

      // Pack lights (with optional intensity/temperature overrides)
      const lightIntScale = opts.lightIntensity !== undefined ? opts.lightIntensity : 1.0;
      const lightTempOverride = opts.lightTempK;

      const lPos = new Float32Array(6 * 4);
      const lU = new Float32Array(6 * 4);
      const lV = new Float32Array(6 * 4);
      const lNorm = new Float32Array(6 * 4);
      const lSpec = new Float32Array(6 * 4);

      for (let i = 0; i < sc.lights.length && i < 6; i++) {
        const l = sc.lights[i];
        lPos.set([l.P0[0], l.P0[1], l.P0[2], l.area], i * 4);
        lU.set([l.E1[0], l.E1[1], l.E1[2], l.cosHalf], i * 4);
        lV.set([l.E2[0], l.E2[1], l.E2[2], l.weight], i * 4);
        lNorm.set([l.normal[0], l.normal[1], l.normal[2], l.kind], i * 4);
        let specType = l.specType;
        let tempK = l.tempK;
        if (lightTempOverride !== undefined && lightTempOverride !== null) {
          if (lightTempOverride === 0) {
            specType = 0; // D65
          } else {
            specType = 1; // Planck Blackbody
            tempK = lightTempOverride;
          }
        }
        lSpec.set([l.intensity * lightIntScale, specType, tempK, l.matId], i * 4);
      }
      gl.uniform4fv(u('uLightPos[0]'), lPos);
      gl.uniform4fv(u('uLightU[0]'), lU);
      gl.uniform4fv(u('uLightV[0]'), lV);
      gl.uniform4fv(u('uLightNorm[0]'), lNorm);
      gl.uniform4fv(u('uLightSpec[0]'), lSpec);

      // Pack spheres
      const spPos = new Float32Array(12 * 4);
      const spMat = new Float32Array(12 * 4);
      for (let i = 0; i < sc.spheres.length && i < 12; i++) {
        const s = sc.spheres[i];
        spPos.set([s.pos[0], s.pos[1], s.pos[2], s.rad], i * 4);
        spMat.set([s.matId, s.seed || 1.0, 0, 0], i * 4);
      }
      gl.uniform4fv(u('uSpherePosRad[0]'), spPos);
      gl.uniform4fv(u('uSphereMat[0]'), spMat);
    }

    _computeCameraBasis(cam, aspect) {
      const { v3Sub, v3Cross, v3Norm } = global.Geometry;
      const fwd = v3Norm(v3Sub(cam.target, cam.pos));
      const worldUp = Math.abs(fwd[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
      const right = v3Norm(v3Cross(fwd, worldUp));
      const up = v3Norm(v3Cross(right, fwd));
      const tanHalfFov = Math.tan(((cam.fov * Math.PI) / 180) * 0.5);
      return { pos: cam.pos.slice(), right, up, fwd, tanHalfFov, aspect, focalDist: cam.focalDist, aperture: cam.aperture };
    }

    renderFrame(cam, opts = {}) {
      const gl = this.gl;
      const sc = this.scene;
      if (!sc) return;

      const displayW = this.canvas.width;
      const displayH = this.canvas.height;
      const isMoving = !!opts.isMoving;
      const scale = isMoving ? (opts.movingScale || 0.72) : 1.0;
      const targetW = Math.max(64, Math.floor(displayW * scale));
      const targetH = Math.max(64, Math.floor(displayH * scale));
      this.resizeRenderTargets(targetW, targetH);

      const aspect = displayW / Math.max(1, displayH);
      const basis = this._computeCameraBasis(cam, aspect);

      const sppPerFrame = opts.sppPerFrame || 1;
      const maxBounces = opts.maxBounces || (sc.id === 4 ? 14 : 10);
      const samplingMode = opts.samplingMode !== undefined ? opts.samplingMode : 0;
      const enableCaustics = opts.enableCaustics !== undefined ? opts.enableCaustics : (sc.id !== 3);
      const whiteFurnace = opts.whiteFurnace ? 1 : 0;
      const suppressCausticPaths = (enableCaustics && !whiteFurnace && samplingMode === 0 && (sc.id === 1 || sc.id === 2 || sc.id === 4 || sc.id === 5)) ? 1 : 0;

      // ---- 1. Path Trace Pass (MRT) ----
      const writePing = 1 - this.accumPing;
      const prevAccumTex = this.accumPing === 0 ? this.textures.accum0 : this.textures.accum1;
      const currAccumTex = writePing === 0 ? this.textures.accum0 : this.textures.accum1;
      const prevNormDepthTex = this.accumPing === 0 ? this.textures.normDepth0 : this.textures.normDepth1;
      const currNormDepthTex = writePing === 0 ? this.textures.normDepth0 : this.textures.normDepth1;

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos['pt' + writePing]);
      gl.viewport(0, 0, this.renderW, this.renderH);
      gl.disable(gl.BLEND);

      const pt = this.programs.pathtrace;
      gl.useProgram(pt.prog);
      this._bindSceneUniforms(pt, opts);

      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, prevAccumTex);
      gl.uniform1i(this._u(pt, 'uPrevAccum'), 6);

      gl.uniform3fv(this._u(pt, 'uCamPos'), basis.pos);
      gl.uniform3fv(this._u(pt, 'uCamRight'), basis.right);
      gl.uniform3fv(this._u(pt, 'uCamUp'), basis.up);
      gl.uniform3fv(this._u(pt, 'uCamFwd'), basis.fwd);
      gl.uniform1f(this._u(pt, 'uTanHalfFov'), basis.tanHalfFov);
      gl.uniform1f(this._u(pt, 'uAspect'), basis.aspect);
      gl.uniform1f(this._u(pt, 'uFocalDist'), basis.focalDist);
      gl.uniform1f(this._u(pt, 'uAperture'), basis.aperture);
      gl.uniform2f(this._u(pt, 'uResolution'), this.renderW, this.renderH);
      gl.uniform1i(this._u(pt, 'uFrameIndex'), this.frameIndex);
      gl.uniform1i(this._u(pt, 'uSampleCount'), this.sampleCount);
      gl.uniform1i(this._u(pt, 'uSppPerFrame'), sppPerFrame);
      gl.uniform1i(this._u(pt, 'uMaxBounces'), maxBounces);
      gl.uniform1i(this._u(pt, 'uSamplingMode'), samplingMode);
      gl.uniform1i(this._u(pt, 'uSuppressCausticPaths'), suppressCausticPaths);
      gl.uniform1i(this._u(pt, 'uWhiteFurnace'), whiteFurnace);
      gl.uniform3fv(this._u(pt, 'uBgRadianceXYZ'), sc.bgRadianceXYZ || [0, 0, 0]);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      this.accumPing = writePing;
      this.sampleCount += sppPerFrame;

      // ---- 2. Spectral Caustic Light Tracing Pass (gl.POINTS + Additive Float Blend) ----
      if (enableCaustics && !whiteFurnace && sc.lights.length > 0 && (sc.causticTarget[3] > 0 || sc.hazeDensity > 0)) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos.caustic);
        gl.viewport(0, 0, this.renderW, this.renderH);
        if (isMoving || this.causticFrames === 0) {
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          if (isMoving) this.causticFrames = 0;
        }
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ONE, gl.ONE);

        const cp = this.programs.caustics;
        gl.useProgram(cp.prog);
        this._bindSceneUniforms(cp, opts);

        const photonBudget = isMoving
          ? (sc.id === 5 ? 12000 : 28000)
          : (opts.photonCount || (sc.id === 2 ? 110000 : sc.id === 4 ? 95000 : sc.id === 5 ? 36000 : 75000));

        gl.uniform3fv(this._u(cp, 'uCamPos'), basis.pos);
        gl.uniform3fv(this._u(cp, 'uCamRight'), basis.right);
        gl.uniform3fv(this._u(cp, 'uCamUp'), basis.up);
        gl.uniform3fv(this._u(cp, 'uCamFwd'), basis.fwd);
        gl.uniform1f(this._u(cp, 'uTanHalfFov'), basis.tanHalfFov);
        gl.uniform1f(this._u(cp, 'uAspect'), basis.aspect);
        gl.uniform1f(this._u(cp, 'uFocalDist'), basis.focalDist);
        gl.uniform1f(this._u(cp, 'uAperture'), basis.aperture);
        gl.uniform2f(this._u(cp, 'uResolution'), this.renderW, this.renderH);
        gl.uniform1i(this._u(cp, 'uFrameIndex'), this.frameIndex);
        gl.uniform1i(this._u(cp, 'uPhotonCount'), photonBudget);
        gl.uniform1f(this._u(cp, 'uPointSize'), isMoving ? 1.5 : 1.0);
        gl.uniform4fv(this._u(cp, 'uTargetSphere'), sc.causticTarget);
        gl.uniform1f(this._u(cp, 'uHazeDensity'), sc.hazeDensity || 0.0);
        gl.uniform1f(this._u(cp, 'uCausticGain'), 1.0);

        gl.drawArrays(gl.POINTS, 0, photonBudget);
        gl.disable(gl.BLEND);
        this.causticFrames += 1;
      }

      // ---- 3. Interactive Denoiser (Temporal + 3-Pass A-Trous) ----
      // Auto mode: full denoiser while moving, smoothly fades to 0.0 (100% pure ground truth!) by 24 SPP when still
      const denoiseMode = opts.denoiseMode !== undefined ? opts.denoiseMode : 0; // 0=Auto, 1=Always, 2=Off
      let denoiseBlend = 0.0;
      if (!whiteFurnace && denoiseMode !== 2) {
        if (isMoving) {
          denoiseBlend = 1.0;
        } else if (denoiseMode === 1) {
          denoiseBlend = 0.85;
        } else if (this.sampleCount < 24) {
          denoiseBlend = Math.max(0.0, Math.min(1.0, 1.0 - (this.sampleCount - 4) / 20.0));
        }
      }

      let denoisedOutTex = this.textures.atrous0;
      if (denoiseBlend > 0.001) {
        const writeHist = 1 - this.histPing;
        const prevHistTex = this.histPing === 0 ? this.textures.hist0 : this.textures.hist1;
        const currHistTex = writeHist === 0 ? this.textures.hist0 : this.textures.hist1;

        gl.bindFramebuffer(gl.FRAMEBUFFER, writeHist === 0 ? this.fbos.hist0 : this.fbos.hist1);
        gl.viewport(0, 0, this.renderW, this.renderH);
        const tp = this.programs.temporal;
        gl.useProgram(tp.prog);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, isMoving ? this.textures.instant : currAccumTex);
        gl.uniform1i(this._u(tp, 'uCurrInstant'), 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.textures.caustic);
        gl.uniform1i(this._u(tp, 'uCurrCaustic'), 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, currNormDepthTex);
        gl.uniform1i(this._u(tp, 'uCurrNormDepth'), 2);

        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, prevHistTex);
        gl.uniform1i(this._u(tp, 'uPrevHistory'), 3);

        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D, prevNormDepthTex);
        gl.uniform1i(this._u(tp, 'uPrevNormDepth'), 4);

        const pCam = this.prevCam || basis;
        gl.uniform3fv(this._u(tp, 'uCamPos'), basis.pos);
        gl.uniform3fv(this._u(tp, 'uCamRight'), basis.right);
        gl.uniform3fv(this._u(tp, 'uCamUp'), basis.up);
        gl.uniform3fv(this._u(tp, 'uCamFwd'), basis.fwd);
        gl.uniform1f(this._u(tp, 'uTanHalfFov'), basis.tanHalfFov);
        gl.uniform1f(this._u(tp, 'uAspect'), basis.aspect);

        gl.uniform3fv(this._u(tp, 'uPrevCamPos'), pCam.pos);
        gl.uniform3fv(this._u(tp, 'uPrevCamRight'), pCam.right);
        gl.uniform3fv(this._u(tp, 'uPrevCamUp'), pCam.up);
        gl.uniform3fv(this._u(tp, 'uPrevCamFwd'), pCam.fwd);
        gl.uniform1f(this._u(tp, 'uPrevTanHalfFov'), pCam.tanHalfFov);

        gl.uniform2f(this._u(tp, 'uResolution'), this.renderW, this.renderH);
        gl.uniform1f(this._u(tp, 'uCausticScale'), this.causticFrames > 0 ? 1.0 / this.causticFrames : 0.0);
        gl.uniform1i(this._u(tp, 'uStationaryAccum'), isMoving ? 0 : 1);
        gl.uniform1i(this._u(tp, 'uResetHistory'), this.resetTemporal ? 1 : 0);

        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.histPing = writeHist;
        this.resetTemporal = false;

        // 3-pass Edge-Stopping A-Trous Wavelet Denoiser (steps 1, 2, 4)
        const ap = this.programs.atrous;
        gl.useProgram(ap.prog);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, currNormDepthTex);
        gl.uniform1i(this._u(ap, 'uNormalDepthTex'), 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.textures.albedoRough);
        gl.uniform1i(this._u(ap, 'uAlbedoRoughTex'), 2);
        gl.uniform2f(this._u(ap, 'uResolution'), this.renderW, this.renderH);

        const steps = [1, 2, 4];
        const sigmas = isMoving ? [1.8, 1.3, 0.9] : [1.0, 0.7, 0.45];
        let inTex = currHistTex;
        for (let pass = 0; pass < steps.length; pass++) {
          const outFbo = (pass % 2 === 0) ? this.fbos.atrous0 : this.fbos.atrous1;
          const outTex = (pass % 2 === 0) ? this.textures.atrous0 : this.textures.atrous1;
          gl.bindFramebuffer(gl.FRAMEBUFFER, outFbo);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, inTex);
          gl.uniform1i(this._u(ap, 'uInputTex'), 0);
          gl.uniform1i(this._u(ap, 'uStepSize'), steps[pass]);
          gl.uniform1f(this._u(ap, 'uSigmaColor'), sigmas[pass]);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          inTex = outTex;
          denoisedOutTex = outTex;
        }
      }

      // ---- 4. Display Tone-Map Pass ----
      if (!opts.skipDisplay) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, displayW, displayH);
        const dp = this.programs.display;
        gl.useProgram(dp.prog);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, currAccumTex);
        gl.uniform1i(this._u(dp, 'uAccumTex'), 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.textures.caustic);
        gl.uniform1i(this._u(dp, 'uCausticTex'), 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, denoisedOutTex);
        gl.uniform1i(this._u(dp, 'uDenoisedTex'), 2);

        gl.uniform2f(this._u(dp, 'uResolution'), displayW, displayH);
        gl.uniform2f(this._u(dp, 'uRenderRes'), this.renderW, this.renderH);
        gl.uniform1f(this._u(dp, 'uCausticFrames'), this.causticFrames);
        gl.uniform1f(this._u(dp, 'uDenoiseBlend'), denoiseBlend);
        gl.uniform1f(this._u(dp, 'uExposure'), opts.exposure !== undefined ? opts.exposure : (sc.exposure || 0));
        gl.uniform1i(this._u(dp, 'uToneMapMode'), opts.toneMapMode !== undefined ? opts.toneMapMode : (sc.toneMapMode || 0));

        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      this.prevCam = basis;
      this.frameIndex += 1;
    }

    // Read raw linear accumulated CIE XYZ buffer from GPU (for exact unbiased verification!)
    readAccumBuffer() {
      const gl = this.gl;
      const currAccumTex = this.accumPing === 0 ? this.textures.accum0 : this.textures.accum1;
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, currAccumTex, 0);
      const buf = new Float32Array(this.renderW * this.renderH * 4);
      gl.readPixels(0, 0, this.renderW, this.renderH, gl.RGBA, gl.FLOAT, buf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      return { width: this.renderW, height: this.renderH, data: buf };
    }

    readNormDepthBuffer() {
      const gl = this.gl;
      const currND = this.accumPing === 0 ? this.textures.normDepth0 : this.textures.normDepth1;
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, currND, 0);
      const buf = new Float32Array(this.renderW * this.renderH * 4);
      gl.readPixels(0, 0, this.renderW, this.renderH, gl.RGBA, gl.FLOAT, buf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      return { width: this.renderW, height: this.renderH, data: buf };
    }

    // Read primary hit depth at a canvas pixel (for Click-to-Focus!)
    pickDepthAtUV(u, v) {
      const gl = this.gl;
      const currND = this.accumPing === 0 ? this.textures.normDepth0 : this.textures.normDepth1;
      const px = Math.max(0, Math.min(this.renderW - 1, Math.floor(u * this.renderW)));
      const py = Math.max(0, Math.min(this.renderH - 1, Math.floor((1.0 - v) * this.renderH)));
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, currND, 0);
      const out = new Float32Array(4);
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.FLOAT, out);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      return out[3];
    }

    // ---------------- GPU VERIFICATION KERNELS (?verify=1) ----------------
    // 1. Trace 64 monochromatic rays through the ACTUAL Scene 2 equilateral SF11 prism BVH
    runPrismDeviationGPU(scene2, lambdaNm) {
      const gl = this.gl;
      const pm = scene2.prismMeta;
      const tex = this._createFloatTex(64, 1, null, false);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, 64, 1);

      const vp = this.programs.verifyPrism;
      gl.useProgram(vp.prog);
      this._bindSceneUniforms(vp);

      // Spread rays vertically along the prism face (y axis) so all 64 hit the exact same 60-deg planar faces!
      gl.uniform3fv(this._u(vp, 'uRayOriginBase'), pm.slitCenter);
      gl.uniform3fv(this._u(vp, 'uRayDir'), pm.beamDir);
      gl.uniform3fv(this._u(vp, 'uSpreadAxis'), [0, 1, 0]);
      gl.uniform1f(this._u(vp, 'uLambdaNm'), lambdaNm);
      gl.uniform1i(this._u(vp, 'uSellmeierId'), 0); // SF11

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const buf = new Float32Array(64 * 4);
      gl.readPixels(0, 0, 64, 1, gl.RGBA, gl.FLOAT, buf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);

      const din = pm.beamDir;
      let sumDeg = 0;
      let validCount = 0;
      for (let i = 0; i < 64; i++) {
        const refr = buf[i * 4 + 3];
        if (Math.round(refr) === 2) {
          const dx = buf[i * 4], dy = buf[i * 4 + 1], dz = buf[i * 4 + 2];
          const dot = Math.max(-1, Math.min(1, dx * din[0] + dy * din[1] + dz * din[2]));
          sumDeg += (Math.acos(dot) * 180) / Math.PI;
          validCount++;
        }
      }
      return { meanDeg: validCount > 0 ? sumDeg / validCount : NaN, validRays: validCount };
    }

    // 2. Trace 10,000 rays (100x100) using BOTH GPU BVH AND chunked GPU Brute-Force over ALL triangles!
    runBvhVsBruteForceGPU(cam, gridSize = 100) {
      const gl = this.gl;
      const basis = this._computeCameraBasis(cam, 1.0);
      const W = gridSize, H = gridSize;

      const texBvh = this._createFloatTex(W, H, null, false);
      const texBf0 = this._createFloatTex(W, H, null, false);
      const texBf1 = this._createFloatTex(W, H, null, false);
      const fbo = gl.createFramebuffer();

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, W, H);

      // Pass A: GPU BVH Traversal
      const tBvh0 = performance.now();
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texBvh, 0);
      const pb = this.programs.verifyBvh;
      gl.useProgram(pb.prog);
      this._bindSceneUniforms(pb);
      gl.uniform3fv(this._u(pb, 'uCamPos'), basis.pos);
      gl.uniform3fv(this._u(pb, 'uCamRight'), basis.right);
      gl.uniform3fv(this._u(pb, 'uCamUp'), basis.up);
      gl.uniform3fv(this._u(pb, 'uCamFwd'), basis.fwd);
      gl.uniform1f(this._u(pb, 'uTanHalfFov'), basis.tanHalfFov);
      gl.uniform1f(this._u(pb, 'uAspect'), 1.0);
      gl.uniform2f(this._u(pb, 'uGridRes'), W, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.finish();
      const bvhMs = performance.now() - tBvh0;

      const bvhData = new Float32Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, bvhData);

      // Pass B: Chunked GPU Brute-Force over EVERY triangle in uTriGeoTex
      const tBf0 = performance.now();
      const pf = this.programs.verifyBf;
      gl.useProgram(pf.prog);
      this._bindSceneUniforms(pf);
      gl.uniform3fv(this._u(pf, 'uCamPos'), basis.pos);
      gl.uniform3fv(this._u(pf, 'uCamRight'), basis.right);
      gl.uniform3fv(this._u(pf, 'uCamUp'), basis.up);
      gl.uniform3fv(this._u(pf, 'uCamFwd'), basis.fwd);
      gl.uniform1f(this._u(pf, 'uTanHalfFov'), basis.tanHalfFov);
      gl.uniform1f(this._u(pf, 'uAspect'), 1.0);
      gl.uniform2f(this._u(pf, 'uGridRes'), W, H);

      const chunkSize = 4096;
      const totalTris = this.bvh.triCount;
      let ping = 0;
      for (let start = 0; start < totalTris; start += chunkSize) {
        const end = Math.min(totalTris, start + chunkSize);
        const outTex = ping === 0 ? texBf0 : texBf1;
        const inTex = ping === 0 ? texBf1 : texBf0;
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, outTex, 0);
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, inTex);
        gl.uniform1i(this._u(pf, 'uPrevBest'), 6);
        gl.uniform1i(this._u(pf, 'uTriStart'), start);
        gl.uniform1i(this._u(pf, 'uTriEnd'), end);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ping = 1 - ping;
      }
      gl.finish();
      const bfMs = performance.now() - tBf0;

      const finalBfTex = ping === 1 ? texBf0 : texBf1;
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, finalBfTex, 0);
      const bfData = new Float32Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, bfData);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(texBvh);
      gl.deleteTexture(texBf0);
      gl.deleteTexture(texBf1);

      const totalRays = W * H;
      let matches = 0;
      let hits = 0;
      let maxDt = 0;
      for (let i = 0; i < totalRays; i++) {
        const bT = bvhData[i * 4], bId = Math.round(bvhData[i * 4 + 1]), bHit = bvhData[i * 4 + 2] > 0.5;
        const fT = bfData[i * 4], fId = Math.round(bfData[i * 4 + 1]), fHit = bfData[i * 4 + 2] > 0.5;
        if (bHit) hits++;
        if (bHit !== fHit) continue;
        if (!bHit) {
          matches++;
        } else {
          const dt = Math.abs(bT - fT);
          if (dt > maxDt) maxDt = dt;
          if (dt <= 1e-4 && (bId === fId || dt <= 1e-5)) {
            matches++;
          }
        }
      }

      return { totalRays, matches, hits, maxDt, bvhMs, bfMs, triCount: totalTris };
    }
  }

  global.SpectralRenderer = SpectralRenderer;
})(window);
