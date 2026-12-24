// Direct WebGL2 Radiance Cascades 2D GI engine (zero libraries).
// Pipeline per frame:
//  1. Instanced shape rasterizer -> wallTex (RGBA8 albedo + mask) & emitTex (RGBA16F HDR additive)
//  2. GPU Jump Flooding Algorithm (JFA+1) -> exact Euclidean SDF (R16F)
//  3. Top-down Radiance Cascades (6 levels, Exact Bilinear Fix, side-aware bounce)
//  4. Resolve cascade 0 -> irrTex (RGBA16F) & ping-pong prevIrrTex for multi-bounce color bleed
//  5. Optional async sensor readback via PBO + fenceSync ring (ZERO GPU stall!)
//  6. Full-resolution composite (wall-masked upsample, tonemap, crisp 1080p game overlay)

class RadianceEngine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      depth: false,
      stencil: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // needed for pixel consistency verify & screenshots
    });
    if (!gl) {
      throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
    }
    this.gl = gl;

    // Detect float/half-float render target extensions
    this.extColorBufFloat = gl.getExtension('EXT_color_buffer_float');
    this.extColorBufHalf = gl.getExtension('EXT_color_buffer_half_float');
    this.extFloatLinear = gl.getExtension('OES_texture_float_linear');
    this.extTimerQuery = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

    this.hasFloatRT = !!this.extColorBufFloat;
    this.hasHalfRT = !!this.extColorBufHalf || !!this.extColorBufFloat;
    if (!this.hasHalfRT) {
      throw new Error('이 환경은 부동소수점 렌더 타깃(EXT_color_buffer_float / half_float)을 지원하지 않습니다.');
    }

    // Internal lighting grid (exact 16:9, divisible by 64)
    // Scene/SDF/Irradiance stay crisp at 1024x576; cascades start at spacing=2 (512x288 probes x 4 dirs)
    // -> every cascade texture is 1024x576 RGBA16F (4.8x fewer texels -> solid 60-120+ FPS at 1080p!)
    this.RC_W = 1024;
    this.RC_H = 576;
    this.BASE_SPACING = 2;
    this.NUM_CASCADES = 5;  // k = 0..4 -> dirs: 4, 16, 64, 256, 1024
    this.BASE_DIR_SIDE = 2; // 2x2 = 4 dirs at cascade 0
    this.L0 = 3.6;          // Interval length of cascade 0 (>= max parent offset 3.0 -> zero backward rays)
    this.TEX_W = (this.RC_W / this.BASE_SPACING) * this.BASE_DIR_SIDE; // 1024
    this.TEX_H = (this.RC_H / this.BASE_SPACING) * this.BASE_DIR_SIDE; // 576

    this.exposure = 1.35;
    this.bounceStrength = 0.78;
    this.useBilinearFix = true;

    // Precompute cascade metadata
    this.cascades = [];
    for (let k = 0; k < this.NUM_CASCADES; k++) {
      const spacing = this.BASE_SPACING << k;
      const dirSide = this.BASE_DIR_SIDE << k;
      const tStart = (this.L0 * (Math.pow(4, k) - 1)) / 3;
      const tEnd = (this.L0 * (Math.pow(4, k + 1) - 1)) / 3;
      this.cascades.push({
        level: k,
        spacing,
        dirSide,
        numDirs: dirSide * dirSide,
        probesX: this.RC_W / spacing,
        probesY: this.RC_H / spacing,
        tStart,
        tEnd,
      });
    }

    this._initPrograms();
    this._initBuffers();
    this._initTargets();
    this._initOverlay();
    this._initAsyncReadback();
  }

  _compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Shader compile error:\n${log}`);
    }
    return sh;
  }

  _link(vsSrc, fsSrc) {
    const gl = this.gl;
    const prog = gl.createProgram();
    const vs = this._compile(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compile(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`Program link error:\n${gl.getProgramInfoLog(prog)}`);
    }
    return prog;
  }

  _getUniforms(prog, names) {
    const map = {};
    for (const n of names) {
      map[n] = this.gl.getUniformLocation(prog, n);
    }
    return map;
  }

  _initPrograms() {
    this.pShape = this._link(Shaders.SHAPE_VS, Shaders.SHAPE_FS);
    this.uShape = this._getUniforms(this.pShape, ['uWorldSize', 'uIsEmitter', 'uAaWidth']);

    this.pJfaSeed = this._link(Shaders.FULLSCREEN_VS, Shaders.JFA_SEED_FS);
    this.uJfaSeed = this._getUniforms(this.pJfaSeed, ['uWallTex', 'uEmitTex', 'uSize']);

    this.pJfaStep = this._link(Shaders.FULLSCREEN_VS, Shaders.JFA_STEP_FS);
    this.uJfaStep = this._getUniforms(this.pJfaStep, ['uJfaTex', 'uSize', 'uStep']);

    this.pSdf = this._link(Shaders.FULLSCREEN_VS, Shaders.SDF_FS);
    this.uSdf = this._getUniforms(this.pSdf, ['uJfaTex', 'uWallTex', 'uEmitTex']);

    this.pCascade = this._link(Shaders.FULLSCREEN_VS, Shaders.RC_CASCADE_FS);
    this.uCascade = this._getUniforms(this.pCascade, [
      'uWallTex', 'uEmitTex', 'uSdfTex', 'uPrevIrrTex', 'uRcSize', 'uBounceStrength',
      'uParentTex', 'uLevel', 'uNumLevels', 'uProbes', 'uDirSide', 'uSpacing',
      'uTStart', 'uTEnd', 'uUseBilinearFix',
    ]);

    this.pResolve = this._link(Shaders.FULLSCREEN_VS, Shaders.RC_RESOLVE_FS);
    this.uResolve = this._getUniforms(this.pResolve, [
      'uCascade0', 'uWallTex', 'uEmitTex', 'uSdfTex', 'uPrevIrrTex',
      'uRcSize', 'uBounceStrength', 'uDirSide0', 'uBaseSpacing', 'uProbes0',
    ]);

    this.pBrute = this._link(Shaders.FULLSCREEN_VS, Shaders.BRUTE_FORCE_FS);
    this.uBrute = this._getUniforms(this.pBrute, [
      'uWallTex', 'uEmitTex', 'uSdfTex', 'uPrevIrrTex', 'uRcSize', 'uBounceStrength',
      'uNumRays', 'uMaxDist', 'uPhaseOffset',
    ]);

    this.pComposite = this._link(Shaders.FULLSCREEN_VS, Shaders.COMPOSITE_FS);
    this.uComposite = this._getUniforms(this.pComposite, [
      'uIrrTex', 'uRefTex', 'uWallTex', 'uEmitTex', 'uSdfTex', 'uDebugTex', 'uOverlayTex',
      'uRcSize', 'uViewMode', 'uSplitX', 'uExposure', 'uIsGame', 'uHasOverlay',
      'uDebugSubMode', 'uDebugProbes', 'uDebugDirSide', 'uTime',
    ]);

    this.pSensor = this._link(Shaders.FULLSCREEN_VS, Shaders.SENSOR_FS);
    this.uSensor = this._getUniforms(this.pSensor, [
      'uIrrTex', 'uWallTex', 'uRcSize', 'uSensorPos[0]', 'uSensorRadius[0]', 'uSensorCount',
    ]);

    this.pMetric = this._link(Shaders.FULLSCREEN_VS, Shaders.METRIC_FS);
    this.uMetric = this._getUniforms(this.pMetric, [
      'uIrrTex', 'uRefTex', 'uWallTex', 'uExposure',
    ]);
  }

  _initBuffers() {
    const gl = this.gl;
    // Empty VAO for fullscreen triangle passes
    this.emptyVao = gl.createVertexArray();

    // Instanced shape VAO (10 floats per instance: geom4 + color4 + meta2)
    this.MAX_INSTANCES = 4096;
    this.INSTANCE_STRIDE = 10;
    this.instanceData = new Float32Array(this.MAX_INSTANCES * this.INSTANCE_STRIDE);

    this.shapeVao = gl.createVertexArray();
    gl.bindVertexArray(this.shapeVao);

    const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.DYNAMIC_DRAW);

    const bytes = this.INSTANCE_STRIDE * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, bytes, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, bytes, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, bytes, 32);
    gl.vertexAttribDivisor(3, 1);

    gl.bindVertexArray(null);
  }

  _makeRT(w, h, internalFormat, format, type, filter = this.gl.NEAREST) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`Framebuffer incomplete (${w}x${h}, fmt=${internalFormat}): ${status}`);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, w, h };
  }

  _initTargets() {
    const gl = this.gl;
    const W = this.RC_W;
    const H = this.RC_H;
    const hf = gl.HALF_FLOAT;
    const fl = gl.FLOAT;
    const linearFloat = this.extFloatLinear ? gl.LINEAR : gl.NEAREST;

    this.wallRT = this._makeRT(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
    this.emitRT = this._makeRT(W, H, gl.RGBA16F, gl.RGBA, hf, gl.NEAREST);

    // JFA ping-pong (RG16UI exact integer seed coords: 4 bytes/px, half bandwidth of RG32F!)
    this.jfaRT = [
      this._makeRT(W, H, gl.RG16UI, gl.RG_INTEGER, gl.UNSIGNED_SHORT, gl.NEAREST),
      this._makeRT(W, H, gl.RG16UI, gl.RG_INTEGER, gl.UNSIGNED_SHORT, gl.NEAREST),
    ];

    this.sdfRT = this._makeRT(W, H, gl.RGBA16F, gl.RGBA, hf, gl.NEAREST);

    // Individual cascade textures so the debug viewer can inspect EVERY level live!
    this.cascadeRTs = [];
    for (let k = 0; k < this.NUM_CASCADES; k++) {
      this.cascadeRTs.push(
        this._makeRT(this.TEX_W, this.TEX_H, gl.RGBA16F, gl.RGBA, hf, gl.NEAREST)
      );
    }

    // Irradiance ping-pong (current frame + previous frame for multi-bounce wall color bleeding)
    this.irrRT = [
      this._makeRT(W, H, gl.RGBA16F, gl.RGBA, hf, linearFloat),
      this._makeRT(W, H, gl.RGBA16F, gl.RGBA, hf, linearFloat),
    ];
    this.irrIdx = 0;

    // Ground truth brute-force reference buffer + accumulation helper
    this.refRT = this._makeRT(W, H, gl.RGBA16F, gl.RGBA, hf, gl.NEAREST);
    this.refBounceRT = this._makeRT(W, H, gl.RGBA16F, gl.RGBA, hf, gl.NEAREST);
    this.refAccumRT = this._makeRT(W, H, gl.RGBA32F, gl.RGBA, fl, gl.NEAREST);
    this.hasReference = false;

    // Downsampled error metric buffer (256 x 144 RGBA32F -> fast CPU reduction)
    this.MET_W = 256;
    this.MET_H = 144;
    this.metricRT = this._makeRT(
      this.MET_W,
      this.MET_H,
      this.hasFloatRT ? gl.RGBA32F : gl.RGBA16F,
      gl.RGBA,
      this.hasFloatRT ? fl : hf,
      gl.NEAREST
    );
    this.metricBuf = new Float32Array(this.MET_W * this.MET_H * 4);
    this.lastMetrics = null;

    // Clear irradiance buffers to pure 0
    for (const rt of [...this.irrRT, this.refRT, this.refBounceRT]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _initOverlay() {
    const gl = this.gl;
    // Match 1024x576 world grid (3.5x faster upload than 1920x1080 while crisp on 1080p!)
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = 1024;
    this.overlayCanvas.height = 576;
    this.overlayCtx = this.overlayCanvas.getContext('2d');

    this.overlayTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 576, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Async GPU timer query ring for accurate live HUD GPU ms readout
    this.gpuTimerQueries = [];
    this.lastGpuMs = 0;
  }

  pollGpuTimers() {
    const tq = this.extTimerQuery;
    if (!tq) return;
    const gl = this.gl;
    while (this.gpuTimerQueries.length > 0) {
      const q = this.gpuTimerQueries[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const disjoint = gl.getParameter(tq.GPU_DISJOINT_EXT);
      if (!disjoint) {
        const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
        this.lastGpuMs = this.lastGpuMs * 0.8 + (ns / 1e6) * 0.2;
      }
      gl.deleteQuery(q);
      this.gpuTimerQueries.shift();
    }
  }

  beginGpuTimer() {
    const tq = this.extTimerQuery;
    if (!tq || this.gpuTimerQueries.length > 3) return null;
    const q = this.gl.createQuery();
    this.gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
    return q;
  }

  endGpuTimer(q) {
    if (!q || !this.extTimerQuery) return;
    this.gl.endQuery(this.extTimerQuery.TIME_ELAPSED_EXT);
    this.gpuTimerQueries.push(q);
  }

  _initAsyncReadback() {
    const gl = this.gl;
    this.SENSOR_MAX = 64;
    this.sensorRT = this._makeRT(
      this.SENSOR_MAX,
      1,
      gl.RGBA32F,
      gl.RGBA,
      gl.FLOAT,
      gl.NEAREST
    );

    // 3-slot ring buffer of PBOs + fenceSync objects -> 0ms GPU pipeline stall!
    this.PBO_SLOTS = 3;
    this.sensorPBOs = [];
    this.sensorFences = new Array(this.PBO_SLOTS).fill(null);
    this.sensorWriteIdx = 0;
    this.sensorCpuData = new Float32Array(this.SENSOR_MAX * 4);
    this.sensorReadValid = false;
    this.sensorPosArr = new Float32Array(this.SENSOR_MAX * 2);
    this.sensorRadArr = new Float32Array(this.SENSOR_MAX);
    this.lastReadbackMs = 0;
    this.maxReadbackMs = 0;

    for (let i = 0; i < this.PBO_SLOTS; i++) {
      const pbo = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, this.SENSOR_MAX * 4 * 4, gl.STREAM_READ);
      this.sensorPBOs.push(pbo);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }

  getCurrentIrrRT() {
    return this.irrRT[this.irrIdx];
  }

  resetBounceHistory() {
    const gl = this.gl;
    for (const rt of this.irrRT) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Pack shape array into float32 instance buffer
  _packShapes(shapes) {
    const count = Math.min(shapes.length, this.MAX_INSTANCES);
    const arr = this.instanceData;
    for (let i = 0; i < count; i++) {
      const s = shapes[i];
      const o = i * this.INSTANCE_STRIDE;
      if (s.type === 'box') {
        arr[o + 0] = s.cx;
        arr[o + 1] = s.cy;
        arr[o + 2] = s.hw;
        arr[o + 3] = s.hh;
        arr[o + 4] = s.color[0];
        arr[o + 5] = s.color[1];
        arr[o + 6] = s.color[2];
        arr[o + 7] = 2.0; // box
        arr[o + 8] = 0.0;
        arr[o + 9] = 0.0;
      } else if (s.type === 'disk') {
        arr[o + 0] = s.x;
        arr[o + 1] = s.y;
        arr[o + 2] = s.r;
        arr[o + 3] = 0.0;
        arr[o + 4] = s.color[0];
        arr[o + 5] = s.color[1];
        arr[o + 6] = s.color[2];
        arr[o + 7] = 1.0; // disk
        arr[o + 8] = s.r;
        arr[o + 9] = s.soft || 0.0;
      } else {
        // Capsule segment
        arr[o + 0] = s.x0;
        arr[o + 1] = s.y0;
        arr[o + 2] = s.x1;
        arr[o + 3] = s.y1;
        arr[o + 4] = s.color[0];
        arr[o + 5] = s.color[1];
        arr[o + 6] = s.color[2];
        arr[o + 7] = 0.0; // segment
        arr[o + 8] = s.r;
        arr[o + 9] = s.soft || 0.0;
      }
    }
    return count;
  }

  _drawShapeBatch(targetRT, shapes, isEmitter, aaWidth = 0.35) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetRT.fbo);
    gl.viewport(0, 0, targetRT.w, targetRT.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (!shapes || shapes.length === 0) return;

    const count = this._packShapes(shapes);
    gl.useProgram(this.pShape);
    gl.uniform2f(this.uShape.uWorldSize, this.RC_W, this.RC_H);
    gl.uniform1i(this.uShape.uIsEmitter, isEmitter ? 1 : 0);
    gl.uniform1f(this.uShape.uAaWidth, aaWidth);

    if (isEmitter) {
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
    } else {
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(this.shapeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, count * this.INSTANCE_STRIDE));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  uploadOverlay() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.overlayCanvas);
  }

  // Runs scene rasterization + JFA SDF + 6-level Radiance Cascades + Resolve.
  renderLighting(walls, emitters) {
    const gl = this.gl;
    const W = this.RC_W;
    const H = this.RC_H;

    // 1. Rasterize walls (albedo+mask) and emitters (additive HDR) in 1 instanced draw call each
    this._drawShapeBatch(this.wallRT, walls, false, 0.25);
    this._drawShapeBatch(this.emitRT, emitters, true, 0.35);

    gl.bindVertexArray(this.emptyVao);
    gl.disable(gl.BLEND);

    // 2. JFA Seed
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.jfaRT[0].fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.pJfaSeed);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uJfaSeed.uWallTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uJfaSeed.uEmitTex, 1);
    gl.uniform2i(this.uJfaSeed.uSize, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. JFA Steps (512, 256, ..., 2, 1, plus extra 1 pass = JFA+1 for exact Euclidean SDF)
    let readIdx = 0;
    gl.useProgram(this.pJfaStep);
    gl.uniform2i(this.uJfaStep.uSize, W, H);
    const steps = [512, 256, 128, 64, 32, 16, 8, 4, 2, 1, 1];
    for (const step of steps) {
      const writeIdx = 1 - readIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.jfaRT[writeIdx].fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.jfaRT[readIdx].tex);
      gl.uniform1i(this.uJfaStep.uJfaTex, 0);
      gl.uniform1i(this.uJfaStep.uStep, step);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      readIdx = writeIdx;
    }

    // 4. Convert nearest seed + masks into packed RGBA16F SDF (r=dist, g=wallMask, b=emitMask)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sdfRT.fbo);
    gl.useProgram(this.pSdf);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.jfaRT[readIdx].tex);
    gl.uniform1i(this.uSdf.uJfaTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uSdf.uWallTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uSdf.uEmitTex, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 5. Radiance Cascades top-down merge (k = 5 down to 0)
    const prevIrrRT = this.irrRT[this.irrIdx];
    const nextIrrIdx = 1 - this.irrIdx;
    const nextIrrRT = this.irrRT[nextIrrIdx];

    gl.useProgram(this.pCascade);
    gl.viewport(0, 0, this.TEX_W, this.TEX_H);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uCascade.uWallTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uCascade.uEmitTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sdfRT.tex);
    gl.uniform1i(this.uCascade.uSdfTex, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, prevIrrRT.tex);
    gl.uniform1i(this.uCascade.uPrevIrrTex, 3);

    gl.uniform2f(this.uCascade.uRcSize, W, H);
    gl.uniform1f(this.uCascade.uBounceStrength, this.bounceStrength);
    gl.uniform1i(this.uCascade.uNumLevels, this.NUM_CASCADES);
    gl.uniform1i(this.uCascade.uUseBilinearFix, this.useBilinearFix ? 1 : 0);

    for (let k = this.NUM_CASCADES - 1; k >= 0; k--) {
      const c = this.cascades[k];
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cascadeRTs[k].fbo);
      gl.activeTexture(gl.TEXTURE4);
      const parentTex = k < this.NUM_CASCADES - 1 ? this.cascadeRTs[k + 1].tex : this.cascadeRTs[0].tex;
      gl.bindTexture(gl.TEXTURE_2D, parentTex);
      gl.uniform1i(this.uCascade.uParentTex, 4);
      gl.uniform1i(this.uCascade.uLevel, k);
      gl.uniform2i(this.uCascade.uProbes, c.probesX, c.probesY);
      gl.uniform1i(this.uCascade.uDirSide, c.dirSide);
      gl.uniform1i(this.uCascade.uSpacing, c.spacing);
      gl.uniform1f(this.uCascade.uTStart, c.tStart);
      gl.uniform1f(this.uCascade.uTEnd, c.tEnd);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 6. Resolve cascade 0 -> nextIrrRT (wall-masked bilinear + visibility check)
    gl.bindFramebuffer(gl.FRAMEBUFFER, nextIrrRT.fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.pResolve);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uResolve.uWallTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uResolve.uEmitTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sdfRT.tex);
    gl.uniform1i(this.uResolve.uSdfTex, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, prevIrrRT.tex);
    gl.uniform1i(this.uResolve.uPrevIrrTex, 3);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.cascadeRTs[0].tex);
    gl.uniform1i(this.uResolve.uCascade0, 4);
    gl.uniform2f(this.uResolve.uRcSize, W, H);
    gl.uniform1f(this.uResolve.uBounceStrength, this.bounceStrength);
    gl.uniform1i(this.uResolve.uDirSide0, this.BASE_DIR_SIDE);
    gl.uniform1i(this.uResolve.uBaseSpacing, this.BASE_SPACING);
    gl.uniform2i(this.uResolve.uProbes0, this.cascades[0].probesX, this.cascades[0].probesY);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.irrIdx = nextIrrIdx;
  }

  // Run multi-bounce warmup so indirect wall color bleeding fully converges (used on scene switches / verify)
  settleLighting(walls, emitters, iterations = 10) {
    this.resetBounceHistory();
    for (let i = 0; i < iterations; i++) {
      this.renderLighting(walls, emitters);
    }
    this.gl.finish();
  }

  // Brute-force Ground Truth reference renderer (exact same scene & bounce equation!).
  // Accumulates stratified sub-passes (e.g. 4 x 256 = 1024 rays/pixel) and iterates wall bounces.
  computeGroundTruth(walls, emitters, raysPerPass = 256, subPasses = 2, bounceIters = 6) {
    const gl = this.gl;
    const W = this.RC_W;
    const H = this.RC_H;

    // Ensure wall/emit/SDF textures match the given scene
    this._drawShapeBatch(this.wallRT, walls, false, 0.25);
    this._drawShapeBatch(this.emitRT, emitters, true, 0.35);

    gl.bindVertexArray(this.emptyVao);
    gl.disable(gl.BLEND);

    // Recompute JFA SDF for this exact scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.jfaRT[0].fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.pJfaSeed);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uJfaSeed.uWallTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uJfaSeed.uEmitTex, 1);
    gl.uniform2i(this.uJfaSeed.uSize, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    let readIdx = 0;
    gl.useProgram(this.pJfaStep);
    gl.uniform2i(this.uJfaStep.uSize, W, H);
    for (const step of [512, 256, 128, 64, 32, 16, 8, 4, 2, 1, 1]) {
      const writeIdx = 1 - readIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.jfaRT[writeIdx].fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.jfaRT[readIdx].tex);
      gl.uniform1i(this.uJfaStep.uJfaTex, 0);
      gl.uniform1i(this.uJfaStep.uStep, step);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      readIdx = writeIdx;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sdfRT.fbo);
    gl.useProgram(this.pSdf);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.jfaRT[readIdx].tex);
    gl.uniform1i(this.uSdf.uJfaTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uSdf.uWallTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uSdf.uEmitTex, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Clear bounce source buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.refBounceRT.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.refRT.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.pBrute);
    gl.viewport(0, 0, W, H);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uBrute.uWallTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uBrute.uEmitTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.sdfRT.tex);
    gl.uniform1i(this.uBrute.uSdfTex, 2);
    gl.uniform2f(this.uBrute.uRcSize, W, H);
    gl.uniform1f(this.uBrute.uBounceStrength, this.bounceStrength);
    gl.uniform1f(this.uBrute.uMaxDist, Math.hypot(W, H));

    // Iterative bounce convergence starting from converged RC? NO! Start from 0 (completely independent!)
    let bRead = this.refBounceRT;
    let bWrite = this.refRT;
    const iters = this.bounceStrength > 0.001 ? bounceIters : 1;
    const fastRays = Math.min(256, raysPerPass);

    for (let it = 0; it < iters; it++) {
      const isLast = it === iters - 1;
      const numRays = isLast ? raysPerPass : Math.min(128, fastRays);
      const passes = isLast ? subPasses : 1;

      if (passes === 1) {
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, bWrite.fbo);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, bRead.tex);
        gl.uniform1i(this.uBrute.uPrevIrrTex, 3);
        gl.uniform1i(this.uBrute.uNumRays, numRays);
        gl.uniform1f(this.uBrute.uPhaseOffset, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        // Multi-pass additive stratified accumulation directly into bWrite with CONSTANT_ALPHA = 1/passes
        gl.bindFramebuffer(gl.FRAMEBUFFER, bWrite.fbo);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendColor(1 / passes, 1 / passes, 1 / passes, 1 / passes);
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, bRead.tex);
        gl.uniform1i(this.uBrute.uPrevIrrTex, 3);
        gl.uniform1i(this.uBrute.uNumRays, numRays);
        for (let sp = 0; sp < passes; sp++) {
          gl.uniform1f(this.uBrute.uPhaseOffset, sp / passes);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.disable(gl.BLEND);
      }
      const tmp = bRead;
      bRead = bWrite;
      bWrite = tmp;
    }

    // Ensure final result lives in this.refRT
    if (bRead !== this.refRT) {
      // One extra 1-pass copy (rare if odd iters)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.refRT.fbo);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bRead.fbo);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    }

    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.hasReference = true;
    gl.finish();
    return this.computeComparisonMetrics();
  }

  // Compute MAE, RMSE, PSNR, maxErr between current RC irrRT and refRT in tonemapped display space [0,1].
  computeComparisonMetrics() {
    if (!this.hasReference) return null;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.metricRT.fbo);
    gl.viewport(0, 0, this.MET_W, this.MET_H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pMetric);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.getCurrentIrrRT().tex);
    gl.uniform1i(this.uMetric.uIrrTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.refRT.tex);
    gl.uniform1i(this.uMetric.uRefTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uMetric.uWallTex, 2);
    gl.uniform1f(this.uMetric.uExposure, this.exposure);

    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    gl.readPixels(0, 0, this.MET_W, this.MET_H, gl.RGBA, gl.FLOAT, this.metricBuf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    let maeSum = 0;
    let mseSum = 0;
    let maxErr = 0;
    let count = 0;
    const d = this.metricBuf;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 0.5) continue; // skip solid wall texels
      maeSum += d[i + 0];
      mseSum += d[i + 1];
      if (d[i + 2] > maxErr) maxErr = d[i + 2];
      count++;
    }
    const mae = count > 0 ? maeSum / count : 0;
    const mse = count > 0 ? mseSum / count : 0;
    const rmse = Math.sqrt(mse);
    const psnr = mse > 1e-10 ? 10 * Math.log10(1.0 / mse) : 99.9;
    this.lastMetrics = { mae, rmse, psnr, maxErr, samples: count };
    return this.lastMetrics;
  }

  // Zero-stall asynchronous GPU sensor readback using PBO ring + fenceSync!
  // Never calls gl.finish() or blocks with timeout > 0 during normal gameplay.
  updateSensorsAsync(sensors) {
    const gl = this.gl;
    const count = Math.min(sensors.length, this.SENSOR_MAX);
    const t0 = performance.now();

    // 1. Non-blocking poll on oldest pending PBO slots
    for (let k = 0; k < this.PBO_SLOTS; k++) {
      const idx = (this.sensorWriteIdx + 1 + k) % this.PBO_SLOTS;
      const fence = this.sensorFences[idx];
      if (!fence) continue;
      const status = gl.clientWaitSync(fence, 0, 0); // timeout = 0 -> ZERO STALL!
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.sensorPBOs[idx]);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.sensorCpuData);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteSync(fence);
        this.sensorFences[idx] = null;
        this.sensorReadValid = true;
      }
    }

    // 2. Render sensor strip directly from current displayed irrRT into sensorRT
    if (count > 0 && !this.sensorFences[this.sensorWriteIdx]) {
      for (let i = 0; i < count; i++) {
        this.sensorPosArr[i * 2] = sensors[i].x;
        // Convert world y (top-down 0=top) to WebGL texture y (bottom-up 0=bottom)
        this.sensorPosArr[i * 2 + 1] = this.RC_H - sensors[i].y;
        this.sensorRadArr[i] = sensors[i].r || 0;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sensorRT.fbo);
      gl.viewport(0, 0, this.SENSOR_MAX, 1);
      gl.disable(gl.BLEND);
      gl.useProgram(this.pSensor);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.getCurrentIrrRT().tex);
      gl.uniform1i(this.uSensor.uIrrTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
      gl.uniform1i(this.uSensor.uWallTex, 1);
      gl.uniform2f(this.uSensor.uRcSize, this.RC_W, this.RC_H);
      gl.uniform2fv(this.uSensor['uSensorPos[0]'], this.sensorPosArr);
      gl.uniform1fv(this.uSensor['uSensorRadius[0]'], this.sensorRadArr);
      gl.uniform1i(this.uSensor.uSensorCount, count);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      // Enqueue async DMA read into current ring PBO slot
      const slot = this.sensorWriteIdx;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.sensorPBOs[slot]);
      gl.readPixels(0, 0, this.SENSOR_MAX, 1, gl.RGBA, gl.FLOAT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.sensorFences[slot] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      this.sensorWriteIdx = (slot + 1) % this.PBO_SLOTS;
    }

    const dt = performance.now() - t0;
    this.lastReadbackMs = dt;
    if (dt > this.maxReadbackMs) this.maxReadbackMs = dt;
    return this.sensorCpuData;
  }

  // Synchronous sensor read used strictly by ?verify=1 automated tests (never in game loop).
  readSensorsSync(sensors) {
    const gl = this.gl;
    const count = Math.min(sensors.length, this.SENSOR_MAX);
    const out = new Float32Array(this.SENSOR_MAX * 4);
    if (count === 0) return out;
    for (let i = 0; i < count; i++) {
      this.sensorPosArr[i * 2] = sensors[i].x;
      this.sensorPosArr[i * 2 + 1] = this.RC_H - sensors[i].y;
      this.sensorRadArr[i] = sensors[i].r || 0;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sensorRT.fbo);
    gl.viewport(0, 0, this.SENSOR_MAX, 1);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pSensor);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.getCurrentIrrRT().tex);
    gl.uniform1i(this.uSensor.uIrrTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uSensor.uWallTex, 1);
    gl.uniform2f(this.uSensor.uRcSize, this.RC_W, this.RC_H);
    gl.uniform2fv(this.uSensor['uSensorPos[0]'], this.sensorPosArr);
    gl.uniform1fv(this.uSensor['uSensorRadius[0]'], this.sensorRadArr);
    gl.uniform1i(this.uSensor.uSensorCount, count);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.readPixels(0, 0, this.SENSOR_MAX, 1, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return out;
  }

  // Read full irradiance inside a world rectangle (top-down y) for ?verify=1 sealed room leak test.
  measureRectIrradiance(x0, y0, x1, y1) {
    const gl = this.gl;
    const rx0 = Math.max(0, Math.floor(x0));
    const rx1 = Math.min(this.RC_W, Math.ceil(x1));
    const ry0 = Math.max(0, Math.floor(this.RC_H - y1)); // flip to WebGL Y
    const ry1 = Math.min(this.RC_H, Math.ceil(this.RC_H - y0));
    const w = Math.max(1, rx1 - rx0);
    const h = Math.max(1, ry1 - ry0);
    const buf = new Float32Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.getCurrentIrrRT().fbo);
    gl.readPixels(rx0, ry0, w, h, gl.RGBA, gl.FLOAT, buf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    let maxCh = 0;
    let sumLum = 0;
    let n = w * h;
    for (let i = 0; i < buf.length; i += 4) {
      const r = buf[i];
      const g = buf[i + 1];
      const b = buf[i + 2];
      const m = Math.max(r, g, b);
      if (m > maxCh) maxCh = m;
      sumLum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    return { maxChannel: maxCh, meanLum: sumLum / Math.max(1, n), pixels: n };
  }

  // Read actual rendered canvas sRGB pixel (0..1) at world coordinate (top-down y).
  sampleCanvasPixel(wx, wy) {
    const gl = this.gl;
    const px = Math.max(0, Math.min(this.canvas.width - 1, Math.round((wx / this.RC_W) * this.canvas.width)));
    const py = Math.max(0, Math.min(this.canvas.height - 1, Math.round(((this.RC_H - wy) / this.RC_H) * this.canvas.height)));
    const buf = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return [buf[0] / 255, buf[1] / 255, buf[2] / 255];
  }

  // Matches COMPOSITE_FS tonemapLinearToDisplay verbatim.
  tonemapCPU(rgb) {
    return rgb.map((v) => {
      let c = Math.max(v * this.exposure, 0);
      c = c / (1 + c * 0.65);
      return Math.pow(Math.min(1, Math.max(0, c)), 1 / 2.2);
    });
  }

  // Convert world coordinates (top-down: y=0 at top) to WebGL shape coordinates (bottom-up: y=0 at bottom).
  static flipShapesY(shapes) {
    const H = WORLD_H;
    return shapes.map((s) => {
      if (s.type === 'box') {
        return { ...s, cy: H - s.cy };
      }
      if (s.type === 'disk') {
        return { ...s, y: H - s.y };
      }
      return { ...s, y0: H - s.y0, y1: H - s.y1 };
    });
  }

  composite(opts) {
    const gl = this.gl;
    const {
      viewMode = 0, // 0=final, 1=split, 2=diff*4, 3=reference, 4=cascade
      splitX = 0.5,
      isGame = true,
      hasOverlay = false,
      debugCascade = 0,
      debugSubMode = 0,
      time = 0,
    } = opts;

    if (hasOverlay) {
      this.uploadOverlay();
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pComposite);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.getCurrentIrrRT().tex);
    gl.uniform1i(this.uComposite.uIrrTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.refRT.tex);
    gl.uniform1i(this.uComposite.uRefTex, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.wallRT.tex);
    gl.uniform1i(this.uComposite.uWallTex, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.emitRT.tex);
    gl.uniform1i(this.uComposite.uEmitTex, 3);

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.sdfRT.tex);
    gl.uniform1i(this.uComposite.uSdfTex, 4);

    const cIdx = Math.max(0, Math.min(this.NUM_CASCADES - 1, debugCascade));
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.cascadeRTs[cIdx].tex);
    gl.uniform1i(this.uComposite.uDebugTex, 5);

    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
    gl.uniform1i(this.uComposite.uOverlayTex, 6);

    gl.uniform2f(this.uComposite.uRcSize, this.RC_W, this.RC_H);
    gl.uniform1i(this.uComposite.uViewMode, viewMode);
    gl.uniform1f(this.uComposite.uSplitX, splitX);
    gl.uniform1f(this.uComposite.uExposure, this.exposure);
    gl.uniform1i(this.uComposite.uIsGame, isGame ? 1 : 0);
    gl.uniform1i(this.uComposite.uHasOverlay, hasOverlay ? 1 : 0);
    gl.uniform1i(this.uComposite.uDebugSubMode, debugSubMode);
    gl.uniform2i(this.uComposite.uDebugProbes, this.cascades[cIdx].probesX, this.cascades[cIdx].probesY);
    gl.uniform1i(this.uComposite.uDebugDirSide, this.cascades[cIdx].dirSide);
    gl.uniform1f(this.uComposite.uTime, time);

    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
