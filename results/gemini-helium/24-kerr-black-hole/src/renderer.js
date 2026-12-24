/* global window, KerrShaders */
(function (global) {
  'use strict';

  function halton(index, base) {
    let f = 1.0;
    let r = 0.0;
    let i = index;
    while (i > 0) {
      f /= base;
      r += f * (i % base);
      i = Math.floor(i / base);
    }
    return r;
  }

  function compileShader(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown shader error';
      gl.deleteShader(sh);
      throw new Error(`[${label}] ${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc, label) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, label + ':vs');
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, label + ':fs');
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'unknown link error';
      gl.deleteProgram(prog);
      throw new Error(`[${label}] link failed: ${log}`);
    }
    return prog;
  }

  function collectUniforms(gl, prog, names) {
    const map = {};
    for (const n of names) {
      map[n] = gl.getUniformLocation(prog, n);
    }
    return map;
  }

  class KerrRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        throw new Error('이 브라우저는 WebGL2를 지원하지 않아요.');
      }
      this.gl = gl;

      this.extColorFloat = gl.getExtension('EXT_color_buffer_float');
      this.extColorHalfFloat = gl.getExtension('EXT_color_buffer_half_float');
      this.extFloatLinear = gl.getExtension('OES_texture_float_linear');
      this.hasFloatRT = Boolean(this.extColorFloat);
      this.hasHalfFloatRT = Boolean(this.extColorFloat || this.extColorHalfFloat);

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      // Compile programs
      this.progTrace = createProgram(
        gl,
        KerrShaders.FULLSCREEN_VERT,
        KerrShaders.RAYTRACE_FRAG,
        'raytrace'
      );
      this.progBloomExtract = createProgram(
        gl,
        KerrShaders.FULLSCREEN_VERT,
        KerrShaders.BLOOM_EXTRACT_FRAG,
        'bloomExtract'
      );
      this.progBlur = createProgram(
        gl,
        KerrShaders.FULLSCREEN_VERT,
        KerrShaders.BLUR_FRAG,
        'blur'
      );
      this.progPresent = createProgram(
        gl,
        KerrShaders.FULLSCREEN_VERT,
        KerrShaders.PRESENT_FRAG,
        'present'
      );
      this.progVerify = createProgram(
        gl,
        KerrShaders.FULLSCREEN_VERT,
        KerrShaders.VERIFY_GPU_FRAG,
        'verifyGpu'
      );

      this.uTrace = collectUniforms(gl, this.progTrace, [
        'uResolution', 'uJitter', 'uSpin', 'uRPlus', 'uRMinus', 'uRISCO', 'uROut',
        'uTime', 'uFovTan', 'uPixelAng', 'uExposure', 'uDiskEnabled', 'uCinematic',
        'uObserverInside', 'uFrameIndex', 'uMaxSteps', 'uCamPos',
        'uE0', 'uE1', 'uE2', 'uE3', 'uAccumTex', 'uBlendWeight', 'uStarBoost', 'uIsVerifyShot',
      ]);
      this.uBloom = collectUniforms(gl, this.progBloomExtract, ['uTex', 'uThreshold']);
      this.uBlur = collectUniforms(gl, this.progBlur, ['uTex', 'uDir']);
      this.uPresent = collectUniforms(gl, this.progPresent, ['uSceneTex', 'uBloomTex', 'uBloomStrength']);
      this.uVerify = collectUniforms(gl, this.progVerify, [
        'uMode', 'uCount', 'uSpin', 'uRPlus', 'uStartR', 'uBMin', 'uBMax',
      ]);

      this.width = 0;
      this.height = 0;
      this.bloomW = 0;
      this.bloomH = 0;
      this.accumIndex = 0;
      this.accumTargets = [];
      this.bloomTargets = [];
      this.ping = 0;
      this.renderScale = 1.0;

      this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, 1.0);
    }

    _makeTarget(w, h, useFloat) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      let internalFormat = gl.RGBA8;
      let type = gl.UNSIGNED_BYTE;
      if (useFloat && this.hasHalfFloatRT) {
        internalFormat = gl.RGBA16F;
        type = gl.HALF_FLOAT;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(tex);
        if (useFloat) return this._makeTarget(w, h, false);
        throw new Error('Framebuffer creation failed: ' + status);
      }
      return { tex, fbo, w, h };
    }

    _disposeTargets(list) {
      const gl = this.gl;
      for (const t of list) {
        gl.deleteFramebuffer(t.fbo);
        gl.deleteTexture(t.tex);
      }
      list.length = 0;
    }

    resize(cssW, cssH, dpr = 1.0) {
      const safeDpr = Math.min(Math.max(dpr, 1.0), 2.0);
      const displayW = Math.max(64, Math.floor(cssW * safeDpr));
      const displayH = Math.max(64, Math.floor(cssH * safeDpr));
      if (this.canvas.width !== displayW || this.canvas.height !== displayH) {
        this.canvas.width = displayW;
        this.canvas.height = displayH;
      }
      const w = Math.max(64, Math.floor(displayW * this.renderScale));
      const h = Math.max(64, Math.floor(displayH * this.renderScale));
      if (w === this.width && h === this.height && this.accumTargets.length === 2) {
        return;
      }
      this.width = w;
      this.height = h;
      this.bloomW = Math.max(32, Math.floor(w / 4));
      this.bloomH = Math.max(32, Math.floor(h / 4));

      this._disposeTargets(this.accumTargets);
      this._disposeTargets(this.bloomTargets);
      this.accumTargets.push(this._makeTarget(w, h, true));
      this.accumTargets.push(this._makeTarget(w, h, true));
      this.bloomTargets.push(this._makeTarget(this.bloomW, this.bloomH, true));
      this.bloomTargets.push(this._makeTarget(this.bloomW, this.bloomH, true));
      this.resetAccum();
    }

    resetAccum() {
      this.accumIndex = 0;
    }

    render(params) {
      const gl = this.gl;
      gl.bindVertexArray(this.vao);

      const srcTarget = this.accumTargets[this.ping];
      const dstTarget = this.accumTargets[1 - this.ping];

      const frameIdx = this.accumIndex;
      const jitterX = frameIdx === 0 ? 0.0 : (halton(frameIdx + 1, 2) - 0.5);
      const jitterY = frameIdx === 0 ? 0.0 : (halton(frameIdx + 1, 3) - 0.5);
      const blendWeight = frameIdx === 0 ? 1.0 : 1.0 / (frameIdx + 1);

      const fovTan = Math.tan((params.fovDeg * Math.PI) / 360.0);
      const pixelAng = (2.0 * fovTan) / this.height;

      // Pass 1: Relativistic geodesic ray trace into progressive ping-pong buffer
      gl.bindFramebuffer(gl.FRAMEBUFFER, dstTarget.fbo);
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.progTrace);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTarget.tex);
      gl.uniform1i(this.uTrace.uAccumTex, 0);

      gl.uniform2f(this.uTrace.uResolution, this.width, this.height);
      gl.uniform2f(this.uTrace.uJitter, jitterX, jitterY);
      gl.uniform1f(this.uTrace.uSpin, params.spin);
      gl.uniform1f(this.uTrace.uRPlus, params.rPlus);
      gl.uniform1f(this.uTrace.uRMinus, params.rMinus);
      gl.uniform1f(this.uTrace.uRISCO, params.rISCO);
      gl.uniform1f(this.uTrace.uROut, params.rOut);
      gl.uniform1f(this.uTrace.uTime, params.time);
      gl.uniform1f(this.uTrace.uFovTan, fovTan);
      gl.uniform1f(this.uTrace.uPixelAng, pixelAng);
      gl.uniform1f(this.uTrace.uExposure, params.exposure);
      gl.uniform1i(this.uTrace.uDiskEnabled, params.diskEnabled ? 1 : 0);
      gl.uniform1i(this.uTrace.uCinematic, params.cinematic ? 1 : 0);
      gl.uniform1i(this.uTrace.uObserverInside, params.observerInside ? 1 : 0);
      gl.uniform1i(this.uTrace.uFrameIndex, frameIdx);
      gl.uniform1i(this.uTrace.uMaxSteps, params.maxSteps);
      gl.uniform3f(this.uTrace.uCamPos, params.camPos[0], params.camPos[1], params.camPos[2]);
      gl.uniform4fv(this.uTrace.uE0, params.tetrad.e0);
      gl.uniform4fv(this.uTrace.uE1, params.tetrad.e1);
      gl.uniform4fv(this.uTrace.uE2, params.tetrad.e2);
      gl.uniform4fv(this.uTrace.uE3, params.tetrad.e3);
      gl.uniform1f(this.uTrace.uBlendWeight, blendWeight);
      gl.uniform1f(this.uTrace.uStarBoost, params.starBoost);
      gl.uniform1i(this.uTrace.uIsVerifyShot, params.isShot ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      this.ping = 1 - this.ping;
      this.accumIndex = Math.min(this.accumIndex + 1, params.maxAccum || 96);

      const sceneTex = this.accumTargets[this.ping].tex;

      // Pass 2: Selective HDR bloom extract (quarter resolution)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomTargets[0].fbo);
      gl.viewport(0, 0, this.bloomW, this.bloomH);
      gl.useProgram(this.progBloomExtract);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.uniform1i(this.uBloom.uTex, 0);
      gl.uniform1f(this.uBloom.uThreshold, params.diskEnabled ? 1.15 : 3.2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Pass 3: Separable Gaussian blur (2 iterations for soft wide halo)
      gl.useProgram(this.progBlur);
      for (let pass = 0; pass < 2; pass++) {
        const spread = pass === 0 ? 1.0 : 2.1;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomTargets[1].fbo);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[0].tex);
        gl.uniform1i(this.uBlur.uTex, 0);
        gl.uniform2f(this.uBlur.uDir, spread / this.bloomW, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomTargets[0].fbo);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[1].tex);
        gl.uniform1i(this.uBlur.uTex, 0);
        gl.uniform2f(this.uBlur.uDir, 0.0, spread / this.bloomH);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // Pass 4: ACES Filmic tone mapping + gamma + subtle vignette to screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.progPresent);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.uniform1i(this.uPresent.uSceneTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[0].tex);
      gl.uniform1i(this.uPresent.uBloomTex, 1);
      gl.uniform1f(this.uPresent.uBloomStrength, params.diskEnabled ? 0.34 : 0.08);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      return this.accumIndex;
    }

    // Run the exact GPU float32 verification shader and return Float32Array results
    runVerifyPass({ mode, count, spin, rPlus, startR, bMin, bMax }) {
      const gl = this.gl;
      if (!this.extColorFloat) {
        return { supported: false, error: 'EXT_color_buffer_float 미지원' };
      }

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, count, 1, 0, gl.RGBA, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(tex);
        return { supported: false, error: 'RGBA32F FBO 불완전: ' + status };
      }

      gl.bindVertexArray(this.vao);
      gl.viewport(0, 0, count, 1);
      gl.useProgram(this.progVerify);
      gl.uniform1i(this.uVerify.uMode, mode);
      gl.uniform1i(this.uVerify.uCount, count);
      gl.uniform1f(this.uVerify.uSpin, spin);
      gl.uniform1f(this.uVerify.uRPlus, rPlus);
      gl.uniform1f(this.uVerify.uStartR, startR);
      gl.uniform1f(this.uVerify.uBMin, bMin);
      gl.uniform1f(this.uVerify.uBMax, bMax);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const data = new Float32Array(count * 4);
      gl.readPixels(0, 0, count, 1, gl.RGBA, gl.FLOAT, data);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);

      return { supported: true, data };
    }
  }

  global.KerrRenderer = KerrRenderer;
})(window);
