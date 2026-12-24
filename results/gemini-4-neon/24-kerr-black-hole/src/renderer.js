// Pure WebGL2 renderer (zero external libraries).
// Features:
//  - RGBA16F / RGBA32F ping-pong HDR accumulation with Halton 2D sub-pixel jitter
//  - Interactive real-time rendering (30-60+ fps @ 1080p) + automatic progressive refinement when still
//  - Subtle high-threshold HDR bloom + ACES Filmic tone mapping
//  - Offscreen RGBA32F GPU compute helper for ?verify=1 using the exact same GLSL integrator

(function (global) {
  'use strict';

  function halton(index, base) {
    let f = 1;
    let r = 0;
    let i = index;
    while (i > 0) {
      f /= base;
      r += f * (i % base);
      i = Math.floor(i / base);
    }
    return r;
  }

  class KerrRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true, // allows clean screenshots / verification
      });
      if (!gl) {
        throw new Error('WebGL2 컨텍스트를 생성할 수 없습니다. WebGL2 지원 브라우저가 필요합니다.');
      }
      this.gl = gl;

      // Enable float render targets for HDR accumulation & GPU 32-bit verification
      this.extFloat = gl.getExtension('EXT_color_buffer_float');
      this.extHalfFloat = gl.getExtension('EXT_color_buffer_half_float');
      this.extLinear = gl.getExtension('OES_texture_float_linear');
      this.canRenderFloat32 = !!this.extFloat;

      // Choose HDR internal format cleanly
      if (this.extFloat) {
        this.hdrInternalFormat = gl.RGBA16F;
        this.hdrType = gl.HALF_FLOAT;
      } else if (this.extHalfFloat) {
        this.hdrInternalFormat = gl.RGBA16F;
        this.hdrType = gl.HALF_FLOAT;
      } else {
        this.hdrInternalFormat = gl.RGBA8;
        this.hdrType = gl.UNSIGNED_BYTE;
      }

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      // Compile programs
      const S = global.KerrShaders;
      this.progRay = this._createProgram(S.FULLSCREEN_VERT, S.RAYTRACE_FRAG);
      this.progBloomExtract = this._createProgram(S.FULLSCREEN_VERT, S.BLOOM_EXTRACT_FRAG);
      this.progBlur = this._createProgram(S.FULLSCREEN_VERT, S.BLUR_FRAG);
      this.progComposite = this._createProgram(S.FULLSCREEN_VERT, S.COMPOSITE_FRAG);

      this.uRay = this._getUniforms(this.progRay, [
        'u_resolution', 'u_spin', 'u_rPlus', 'u_rMinus', 'u_rIsco', 'u_rDiskOut',
        'u_fov', 'u_time', 'u_showDisk', 'u_cinematicMode', 'u_obsOutside',
        'u_stepScale', 'u_maxSteps', 'u_jitter', 'u_sampleWeight', 'u_prevAccum',
        'u_shotMode', 'u_camPos', 'u_e0', 'u_e1', 'u_e2', 'u_e3',
      ]);
      this.uBloomExtract = this._getUniforms(this.progBloomExtract, ['u_hdrTex', 'u_threshold']);
      this.uBlur = this._getUniforms(this.progBlur, ['u_tex', 'u_texelDir']);
      this.uComposite = this._getUniforms(this.progComposite, [
        'u_hdrTex', 'u_bloomTex', 'u_exposure', 'u_bloomStrength',
      ]);

      this.width = 0;
      this.height = 0;
      this.accumIndex = 0;
      this.sampleCount = 0;
      this.maxRefineSamples = 32;
      this.accumTargets = [null, null];
      this.bloomTargets = [null, null];
      this.bloomW = 0;
      this.bloomH = 0;

      // GPU info for NOTES / HUD diagnostics
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      this.gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    }

    _compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(`GLSL 컴파일 오류:\n${log}`);
      }
      return sh;
    }

    _createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(prog);
        gl.deleteProgram(prog);
        throw new Error(`GLSL 링크 오류:\n${log}`);
      }
      return prog;
    }

    _getUniforms(prog, names) {
      const gl = this.gl;
      const map = {};
      for (const n of names) {
        map[n] = gl.getUniformLocation(prog, n);
      }
      return map;
    }

    _createRenderTarget(w, h, internalFormat, type, filter) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, type, null);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteTexture(tex);
        gl.deleteFramebuffer(fbo);
        return null;
      }
      return { tex, fbo, w, h };
    }

    _deleteRenderTarget(rt) {
      if (!rt) return;
      const gl = this.gl;
      gl.deleteTexture(rt.tex);
      gl.deleteFramebuffer(rt.fbo);
    }

    resize(width, height) {
      const w = Math.max(2, Math.floor(width));
      const h = Math.max(2, Math.floor(height));
      if (w === this.width && h === this.height) return;

      this.width = w;
      this.height = h;
      this.canvas.width = w;
      this.canvas.height = h;

      for (let i = 0; i < 2; i++) {
        this._deleteRenderTarget(this.accumTargets[i]);
        this._deleteRenderTarget(this.bloomTargets[i]);
      }

      const filter = this.extLinear || this.hdrType === this.gl.HALF_FLOAT ? this.gl.LINEAR : this.gl.NEAREST;
      for (let i = 0; i < 2; i++) {
        let rt = this._createRenderTarget(w, h, this.hdrInternalFormat, this.hdrType, filter);
        if (!rt) {
          // Safe fallback to RGBA8
          this.hdrInternalFormat = this.gl.RGBA8;
          this.hdrType = this.gl.UNSIGNED_BYTE;
          rt = this._createRenderTarget(w, h, this.gl.RGBA8, this.gl.UNSIGNED_BYTE, this.gl.LINEAR);
        }
        this.accumTargets[i] = rt;
      }

      this.bloomW = Math.max(2, Math.floor(w / 4));
      this.bloomH = Math.max(2, Math.floor(h / 4));
      for (let i = 0; i < 2; i++) {
        this.bloomTargets[i] = this._createRenderTarget(
          this.bloomW, this.bloomH, this.hdrInternalFormat, this.hdrType, this.gl.LINEAR
        );
      }

      this.resetAccumulation();
    }

    resetAccumulation() {
      this.sampleCount = 0;
    }

    render(params) {
      const gl = this.gl;
      if (this.width < 2 || this.height < 2) return;

      const isRefining = !params.isMoving;
      if (!isRefining) {
        this.sampleCount = 1;
      } else {
        if (this.sampleCount >= this.maxRefineSamples) {
          // Already fully refined; composite cached HDR buffer without re-raytracing
          this._compositeOnly(params);
          return;
        }
        this.sampleCount++;
      }

      const readIdx = this.accumIndex;
      const writeIdx = 1 - this.accumIndex;
      const readRT = this.accumTargets[readIdx];
      const writeRT = this.accumTargets[writeIdx];

      // Sub-pixel Halton jitter when progressively refining; zero jitter for sample 1
      let jx = 0.0, jy = 0.0;
      if (this.sampleCount > 1) {
        jx = halton(this.sampleCount, 2) - 0.5;
        jy = halton(this.sampleCount, 3) - 0.5;
      }

      // Higher integration accuracy when stopped & refining
      const stepScale = this.sampleCount > 1 ? 0.65 : (params.interactiveStepScale || 1.0);
      const maxSteps = this.sampleCount > 1 ? 300 : (params.interactiveMaxSteps || 180);

      // ---- Pass 1: Kerr Geodesic Ray Tracing + Progressive Accumulation ----
      gl.bindVertexArray(this.vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, writeRT.fbo);
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.progRay);

      const u = this.uRay;
      gl.uniform2f(u.u_resolution, this.width, this.height);
      gl.uniform1f(u.u_spin, params.spin);
      gl.uniform1f(u.u_rPlus, params.rPlus);
      gl.uniform1f(u.u_rMinus, params.rMinus);
      gl.uniform1f(u.u_rIsco, params.rIsco);
      gl.uniform1f(u.u_rDiskOut, params.rDiskOut);
      gl.uniform1f(u.u_fov, params.fov);
      gl.uniform1f(u.u_time, params.diskTime);
      gl.uniform1f(u.u_showDisk, params.showDisk ? 1.0 : 0.0);
      gl.uniform1f(u.u_cinematicMode, params.cinematicMode ? 1.0 : 0.0);
      gl.uniform1f(u.u_obsOutside, params.obsOutside ? 1.0 : 0.0);
      gl.uniform1f(u.u_stepScale, stepScale);
      gl.uniform1i(u.u_maxSteps, maxSteps);
      gl.uniform2f(u.u_jitter, jx, jy);
      gl.uniform1f(u.u_sampleWeight, 1.0 / this.sampleCount);
      gl.uniform1f(u.u_shotMode, params.shotMode || 0.0);

      gl.uniform3f(u.u_camPos, params.camPos[0], params.camPos[1], params.camPos[2]);
      gl.uniform4f(u.u_e0, params.tetrad.e0[0], params.tetrad.e0[1], params.tetrad.e0[2], params.tetrad.e0[3]);
      gl.uniform4f(u.u_e1, params.tetrad.e1[0], params.tetrad.e1[1], params.tetrad.e1[2], params.tetrad.e1[3]);
      gl.uniform4f(u.u_e2, params.tetrad.e2[0], params.tetrad.e2[1], params.tetrad.e2[2], params.tetrad.e2[3]);
      gl.uniform4f(u.u_e3, params.tetrad.e3[0], params.tetrad.e3[1], params.tetrad.e3[2], params.tetrad.e3[3]);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, readRT.tex);
      gl.uniform1i(u.u_prevAccum, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.accumIndex = writeIdx;

      this._runBloomAndComposite(writeRT, params);
    }

    _compositeOnly(params) {
      const currentRT = this.accumTargets[this.accumIndex];
      this._runBloomAndComposite(currentRT, params);
    }

    _runBloomAndComposite(hdrRT, params) {
      const gl = this.gl;
      const b0 = this.bloomTargets[0];
      const b1 = this.bloomTargets[1];

      // ---- Pass 2: High-threshold Bloom Extraction (affects intense HDR disk/photon ring only) ----
      gl.bindFramebuffer(gl.FRAMEBUFFER, b0.fbo);
      gl.viewport(0, 0, this.bloomW, this.bloomH);
      gl.useProgram(this.progBloomExtract);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, hdrRT.tex);
      gl.uniform1i(this.uBloomExtract.u_hdrTex, 0);
      gl.uniform1f(this.uBloomExtract.u_threshold, params.showDisk ? 1.85 : 100.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // ---- Pass 3: Separable Gaussian Blur (2 passes H + V) ----
      gl.useProgram(this.progBlur);
      gl.uniform1i(this.uBlur.u_tex, 0);

      // Horizontal
      gl.bindFramebuffer(gl.FRAMEBUFFER, b1.fbo);
      gl.bindTexture(gl.TEXTURE_2D, b0.tex);
      gl.uniform2f(this.uBlur.u_texelDir, 1.5 / this.bloomW, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Vertical
      gl.bindFramebuffer(gl.FRAMEBUFFER, b0.fbo);
      gl.bindTexture(gl.TEXTURE_2D, b1.tex);
      gl.uniform2f(this.uBlur.u_texelDir, 0.0, 1.5 / this.bloomH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // ---- Pass 4: ACES Filmic Composite to Screen ----
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.progComposite);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, hdrRT.tex);
      gl.uniform1i(this.uComposite.u_hdrTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b0.tex);
      gl.uniform1i(this.uComposite.u_bloomTex, 1);

      gl.uniform1f(this.uComposite.u_exposure, params.exposure || 1.05);
      gl.uniform1f(this.uComposite.u_bloomStrength, params.showDisk ? 0.24 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Run an offscreen RGBA32F GPU verification shader and read back Float32Array
    runFloat32Compute(fragSrc, w, h, setUniforms) {
      const gl = this.gl;
      if (!this.canRenderFloat32) {
        return null;
      }
      const prog = this._createProgram(global.KerrShaders.FULLSCREEN_VERT, fragSrc);
      const rt = this._createRenderTarget(w, h, gl.RGBA32F, gl.FLOAT, gl.NEAREST);
      if (!rt) {
        gl.deleteProgram(prog);
        return null;
      }

      gl.bindVertexArray(this.vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(prog);
      if (setUniforms) setUniforms(gl, prog);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const out = new Float32Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this._deleteRenderTarget(rt);
      gl.deleteProgram(prog);
      return out;
    }
  }

  global.KerrRenderer = KerrRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
