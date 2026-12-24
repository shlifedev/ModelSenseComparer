// Multi-pass WebGL2 Planet Renderer:
// Startup Precompute -> Terrain (CDLOD + MRT) -> Ocean (Analytical Ray-Sphere)
// -> Volumetric Clouds (Half-Res + Temporal) -> Unified Atmosphere & Composite

import {
  PLANET_RADIUS,
  DEBUG_MODES,
} from './constants.js';
import {
  CUBE_FACES,
  normalize3,
  len3,
  sub3,
  dot3,
  buildViewRotationMatrix,
  buildPerspectiveMatrix,
  multiplyMat4,
  extractFrustumPlanes,
  computeWrappedOrigin,
} from './math.js';
import {
  initWebGL2,
  createProgram,
  createTexture2D,
  createTexture3D,
  createCubeMap,
  GpuTimer,
} from './gl.js';
import { PlanetQuadtree } from './quadtree.js';
import { FULLSCREEN_VS } from './shaders/common.glsl.js';
import {
  TRANSMITTANCE_LUT_FS,
  MULTISCATTER_LUT_FS,
  CLOUD_SHAPE_3D_FS,
  CLOUD_DETAIL_3D_FS,
  WEATHER_CUBE_FS,
} from './shaders/precompute.glsl.js';
import { TERRAIN_VS, TERRAIN_FS } from './shaders/terrain.glsl.js';
import { OCEAN_FS } from './shaders/ocean.glsl.js';
import { CLOUDS_FS, CLOUDS_TEMPORAL_FS } from './shaders/clouds.glsl.js';
import { COMPOSITE_FS } from './shaders/composite.glsl.js';

export class PlanetRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const { gl, caps } = initWebGL2(canvas);
    this.gl = gl;
    this.caps = caps;
    this.gpuTimer = new GpuTimer(gl, caps.timerQuery);

    // Empty VAO for fullscreen procedural triangle draws
    this.emptyVao = gl.createVertexArray();

    // Compile all shader programs
    this.progTransmittance = createProgram(gl, FULLSCREEN_VS, TRANSMITTANCE_LUT_FS, 'TransmittanceLUT');
    this.progMultiScatter = createProgram(gl, FULLSCREEN_VS, MULTISCATTER_LUT_FS, 'MultiScatterLUT');
    this.progCloudShape = createProgram(gl, FULLSCREEN_VS, CLOUD_SHAPE_3D_FS, 'CloudShape3D');
    this.progCloudDetail = createProgram(gl, FULLSCREEN_VS, CLOUD_DETAIL_3D_FS, 'CloudDetail3D');
    this.progWeatherCube = createProgram(gl, FULLSCREEN_VS, WEATHER_CUBE_FS, 'WeatherCube');

    this.progTerrain = createProgram(gl, TERRAIN_VS, TERRAIN_FS, 'Terrain');
    this.progOcean = createProgram(gl, FULLSCREEN_VS, OCEAN_FS, 'Ocean');
    this.progClouds = createProgram(gl, FULLSCREEN_VS, CLOUDS_FS, 'Clouds');
    this.progCloudsTemporal = createProgram(gl, FULLSCREEN_VS, CLOUDS_TEMPORAL_FS, 'CloudsTemporal');
    this.progComposite = createProgram(gl, FULLSCREEN_VS, COMPOSITE_FS, 'Composite');

    // Run startup procedural precomputations (all on GPU, < 50ms total!)
    const t0 = performance.now();
    this.precomputeAssets();
    this.precomputeMs = performance.now() - t0;

    // Terrain cube-sphere CDLOD quadtree
    this.quadtree = new PlanetQuadtree(gl);

    // Screen-size dependent FBOs
    this.width = 0;
    this.height = 0;
    this.cloudW = 0;
    this.cloudH = 0;
    this.fboTerrain = null;
    this.fboSurface = null;
    this.fboCloudRaw = null;
    this.fboCloudHist = [null, null];
    this.cloudHistIdx = 0;

    this.frameIdx = 0;
    this.prevViewProjRot = null;
    this.prevCamPosF64 = null;
    this.resetTemporalNextFrame = true;

    this.debugMode = DEBUG_MODES.FINAL;
    this.exposureOffset = 0.0; // user exposure trim in stops
    this.lastExposure = 1.0;

    this.resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
  }

  precomputeAssets() {
    const gl = this.gl;
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);

    // 1. Transmittance LUT (256 x 64 RGBA16F)
    this.texTransmittance = createTexture2D(gl, 256, 64, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texTransmittance, 0);
    gl.viewport(0, 0, 256, 64);
    gl.useProgram(this.progTransmittance.program);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Multi-Scattering LUT (32 x 32 RGBA16F)
    this.texMultiScatter = createTexture2D(gl, 32, 32, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texMultiScatter, 0);
    gl.viewport(0, 0, 32, 32);
    gl.useProgram(this.progMultiScatter.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texTransmittance);
    gl.uniform1i(this.progMultiScatter.uniforms.u_transmittanceLut, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. 3D Cloud Base Shape (128^3 RGBA8, slice by slice)
    const shapeSize = 128;
    this.texCloudShape3D = createTexture3D(gl, shapeSize, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.REPEAT);
    gl.viewport(0, 0, shapeSize, shapeSize);
    gl.useProgram(this.progCloudShape.program);
    for (let z = 0; z < shapeSize; z++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.texCloudShape3D, 0, z);
      gl.uniform1f(this.progCloudShape.uniforms.u_sliceZ, (z + 0.5) / shapeSize);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 4. 3D Cloud Detail Erosion (32^3 RGBA8, slice by slice)
    const detSize = 32;
    this.texCloudDetail3D = createTexture3D(gl, detSize, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.REPEAT);
    gl.viewport(0, 0, detSize, detSize);
    gl.useProgram(this.progCloudDetail.program);
    for (let z = 0; z < detSize; z++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.texCloudDetail3D, 0, z);
      gl.uniform1f(this.progCloudDetail.uniforms.u_sliceZ, (z + 0.5) / detSize);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 5. Global Weather Cube Map (512 x 512 x 6 RGBA8)
    // OpenGL Cubemap face axes matching standard sampling convention
    const cubeTargets = [
      { target: gl.TEXTURE_CUBE_MAP_POSITIVE_X, n: [ 1,  0,  0], u: [ 0,  0, -1], v: [ 0, -1,  0] },
      { target: gl.TEXTURE_CUBE_MAP_NEGATIVE_X, n: [-1,  0,  0], u: [ 0,  0,  1], v: [ 0, -1,  0] },
      { target: gl.TEXTURE_CUBE_MAP_POSITIVE_Y, n: [ 0,  1,  0], u: [ 1,  0,  0], v: [ 0,  0,  1] },
      { target: gl.TEXTURE_CUBE_MAP_NEGATIVE_Y, n: [ 0, -1,  0], u: [ 1,  0,  0], v: [ 0,  0, -1] },
      { target: gl.TEXTURE_CUBE_MAP_POSITIVE_Z, n: [ 0,  0,  1], u: [ 1,  0,  0], v: [ 0, -1,  0] },
      { target: gl.TEXTURE_CUBE_MAP_NEGATIVE_Z, n: [ 0,  0, -1], u: [-1,  0,  0], v: [ 0, -1,  0] },
    ];
    const weatherSize = 512;
    this.texWeatherCube = createCubeMap(gl, weatherSize, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    gl.viewport(0, 0, weatherSize, weatherSize);
    gl.useProgram(this.progWeatherCube.program);
    for (const face of cubeTargets) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, face.target, this.texWeatherCube, 0);
      gl.uniform3fv(this.progWeatherCube.uniforms.u_faceN, face.n);
      gl.uniform3fv(this.progWeatherCube.uniforms.u_faceU, face.u);
      gl.uniform3fv(this.progWeatherCube.uniforms.u_faceV, face.v);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
  }

  destroyRenderTargets() {
    const gl = this.gl;
    const delFbo = (obj) => {
      if (!obj) return;
      if (obj.fbo) gl.deleteFramebuffer(obj.fbo);
      if (obj.color) gl.deleteTexture(obj.color);
      if (obj.rayT) gl.deleteTexture(obj.rayT);
      if (obj.depth) gl.deleteRenderbuffer(obj.depth);
    };
    delFbo(this.fboTerrain);
    delFbo(this.fboSurface);
    delFbo(this.fboCloudRaw);
    delFbo(this.fboCloudHist[0]);
    delFbo(this.fboCloudHist[1]);
  }

  resize(width, height) {
    const w = Math.max(2, Math.floor(width));
    const h = Math.max(2, Math.floor(height));
    if (w === this.width && h === this.height) return;

    this.destroyRenderTargets();
    this.width = w;
    this.height = h;
    this.cloudW = Math.max(2, Math.floor(w * 0.5));
    this.cloudH = Math.max(2, Math.floor(h * 0.5));
    this.canvas.width = w;
    this.canvas.height = h;

    const gl = this.gl;
    const rayTFilter = this.caps.floatLinear ? gl.LINEAR : gl.NEAREST;

    // Terrain FBO: RGBA16F color + R32F linear ray distance + 24-bit depth buffer
    {
      const fbo = gl.createFramebuffer();
      const color = createTexture2D(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
      const rayT = createTexture2D(gl, w, h, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, rayT, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.fboTerrain = { fbo, color, rayT, depth };
    }

    // Surface FBO (Terrain + Ocean): RGBA16F color + R32F linear ray distance
    {
      const fbo = gl.createFramebuffer();
      const color = createTexture2D(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
      const rayT = createTexture2D(gl, w, h, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, rayT, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.fboSurface = { fbo, color, rayT };
    }

    // Half-Res Raw Clouds FBO: RGBA16F (scatterRGB, trans) + R32F cloudWeightedTKm
    {
      const fbo = gl.createFramebuffer();
      const color = createTexture2D(gl, this.cloudW, this.cloudH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      const rayT = createTexture2D(gl, this.cloudW, this.cloudH, gl.R32F, gl.RED, gl.FLOAT, rayTFilter, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, rayT, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.fboCloudRaw = { fbo, color, rayT };
    }

    // Ping-pong Temporal Cloud History FBOs (Half-Res RGBA16F)
    for (let i = 0; i < 2; i++) {
      const fbo = gl.createFramebuffer();
      const color = createTexture2D(gl, this.cloudW, this.cloudH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      this.fboCloudHist[i] = { fbo, color };
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.resetTemporalNextFrame = true;
  }

  resetTemporal() {
    this.resetTemporalNextFrame = true;
  }

  // Smooth physically-motivated auto-exposure (adapts from bright orbital daylight -> golden sunset -> dim post-sunset twilight!)
  computeAutoExposure(camPosF64, camForward, sunDir) {
    const camR = len3(camPosF64);
    const camAltKm = (camR - PLANET_RADIUS) * 0.001;
    const camUp = normalize3(camPosF64);
    const localSunElev = dot3(camUp, sunDir); // sin(elevation) at sub-camera point

    let baseExp;
    if (camAltKm > 150.0) {
      // Space / Orbital view: expose cleanly for rich continents, deep sapphire oceans, bright sun glint & crisp blue limb
      baseExp = 0.62;
    } else {
      // Atmospheric / Ground view: smoothly open exposure as sun sets into twilight so Earth's shadow & Belt of Venus shine!
      const dayT = Math.max(0, Math.min(1, (localSunElev + 0.08) / 0.34));
      const twilightBoost = Math.pow(1.0 - dayT, 2.4) * 5.8;
      baseExp = 0.72 + twilightBoost;
      // Gently pull down exposure when staring right into the blazing solar disc at low elevation
      const lookSun = Math.max(0, dot3(camForward, sunDir));
      const sunGlare = Math.pow(lookSun, 4.0) * Math.max(0, Math.min(1, (localSunElev + 0.02) / 0.14));
      baseExp *= (1.0 - 0.38 * sunGlare);
      const orbitT = Math.max(0, Math.min(1, (camAltKm - 55.0) / 95.0));
      baseExp = baseExp * (1.0 - orbitT) + 0.62 * orbitT;
    }

    const target = baseExp * Math.pow(2.0, this.exposureOffset);
    this.lastExposure = this.resetTemporalNextFrame
      ? target
      : this.lastExposure * 0.90 + target * 0.10;
    return this.lastExposure;
  }

  render(camera, sunDir, timeSec, syncBuild = false) {
    const gl = this.gl;
    this.frameIdx++;

    const camPos = camera.pos; // Float64 [x, y, z] meters
    const camR = len3(camPos);
    const camAltM = camR - PLANET_RADIUS;
    const camAltKm = camAltM * 0.001;
    const camRadialUp = normalize3(camPos);
    const camPosKm = [camPos[0] * 0.001, camPos[1] * 0.001, camPos[2] * 0.001];

    // Logarithmic depth range adapts gently to altitude while covering 0.15m .. 45,000km!
    const near = Math.max(0.12, Math.min(500.0, camAltM * 0.04));
    const far = Math.max(3.0e6, camR * 2.5 + 8.0e6);
    const logDepthC = 1.0;
    const logDepthFcoef = 1.0 / Math.log2(far * logDepthC + 1.0);

    const aspect = this.width / this.height;
    const fovRad = camera.fovDeg * Math.PI / 180.0;
    const tanHalfFov = Math.tan(fovRad * 0.5);

    const viewRot = buildViewRotationMatrix(camera.right, camera.up, camera.forward);
    const proj = buildPerspectiveMatrix(fovRad, aspect, near, far);
    const viewProjRot = multiplyMat4(proj, viewRot);
    const frustumPlanes = extractFrustumPlanes(viewProjRot);

    // Update Cube-Sphere CDLOD quadtree (unlimited build budget on shot switch / first frame!)
    this.quadtree.update(camPos, frustumPlanes, syncBuild ? 10000 : 12);

    // Precompute Float64 wrapped camera offsets for sub-mm detail & seamless 3D clouds
    const camWrap256 = computeWrappedOrigin(camPos, camPos, 256.0);
    const camWrap4096 = computeWrappedOrigin(camPos, camPos, 4096.0);
    const camPosKmMod64 = [
      camPosKm[0] - Math.round(camPosKm[0] / 64.0) * 64.0,
      camPosKm[1] - Math.round(camPosKm[1] / 64.0) * 64.0,
      camPosKm[2] - Math.round(camPosKm[2] / 64.0) * 64.0,
    ];

    const exposure = this.computeAutoExposure(camPos, camera.forward, sunDir);

    this.gpuTimer.begin();

    // =========================================================================
    // PASS 1: TERRAIN (CDLOD Quadtree -> FBO_Terrain: Color + Linear RayT)
    // =========================================================================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboTerrain.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);

    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [-1, 0, 0, 1]);
    gl.clearBufferfi(gl.DEPTH_STENCIL, 0, 1.0, 0);

    if (this.debugMode !== DEBUG_MODES.ATMOSPHERE_ONLY && this.debugMode !== DEBUG_MODES.CLOUDS_ONLY) {
      const pT = this.progTerrain;
      gl.useProgram(pT.program);
      gl.uniformMatrix4fv(pT.uniforms.u_viewProjRot, false, viewProjRot);
      gl.uniform3fv(pT.uniforms.u_camPosKm, camPosKm);
      gl.uniform3fv(pT.uniforms.u_sunDir, sunDir);
      gl.uniform1f(pT.uniforms.u_timeSec, timeSec);
      gl.uniform1f(pT.uniforms.u_logDepthFcoef, logDepthFcoef);
      gl.uniform1f(pT.uniforms.u_logDepthC, logDepthC);
      gl.uniform1i(pT.uniforms.u_debugMode, this.debugMode);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texTransmittance);
      gl.uniform1i(pT.uniforms.u_transmittanceLut, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texMultiScatter);
      gl.uniform1i(pT.uniforms.u_multiScatterLut, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texWeatherCube);
      gl.uniform1i(pT.uniforms.u_weatherCube, 2);

      const nodes = this.quadtree.visibleNodes;
      const idxCount = this.quadtree.indexCount;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        // Float64 RTE subtraction -> Float32 uniform (sub-mm precision!)
        const rteX = node.origin[0] - camPos[0];
        const rteY = node.origin[1] - camPos[1];
        const rteZ = node.origin[2] - camPos[2];
        const w256 = computeWrappedOrigin(node.origin, camPos, 256.0);
        const w4096 = computeWrappedOrigin(node.origin, camPos, 4096.0);

        gl.uniform3f(pT.uniforms.u_patchOriginRTE, rteX, rteY, rteZ);
        gl.uniform3f(pT.uniforms.u_patchWrap256, w256[0], w256[1], w256[2]);
        gl.uniform3f(pT.uniforms.u_patchWrap4096, w4096[0], w4096[1], w4096[2]);
        gl.uniform2f(pT.uniforms.u_morphRange, node.morphStart, node.morphEnd);
        gl.uniform1f(pT.uniforms.u_patchLevel, node.level);
        gl.uniform1f(pT.uniforms.u_patchWidth, node.nominalWidth);

        gl.bindVertexArray(node.vao);
        gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
    }

    // =========================================================================
    // PASS 2: ANALYTICAL RAY-SPHERE OCEAN (Full-Res -> FBO_Surface)
    // =========================================================================
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(this.emptyVao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboSurface.fbo);
    gl.viewport(0, 0, this.width, this.height);
    const pO = this.progOcean;
    gl.useProgram(pO.program);
    gl.uniform3fv(pO.uniforms.u_camRight, camera.right);
    gl.uniform3fv(pO.uniforms.u_camUpVec, camera.up);
    gl.uniform3fv(pO.uniforms.u_camForward, camera.forward);
    gl.uniform1f(pO.uniforms.u_tanHalfFov, tanHalfFov);
    gl.uniform1f(pO.uniforms.u_aspect, aspect);
    gl.uniform3fv(pO.uniforms.u_camRadialUp, camRadialUp);
    gl.uniform1f(pO.uniforms.u_camAltKm, camAltKm);
    gl.uniform3fv(pO.uniforms.u_camWrap256, camWrap256);
    gl.uniform3fv(pO.uniforms.u_camWrap4096, camWrap4096);
    gl.uniform3fv(pO.uniforms.u_sunDir, sunDir);
    gl.uniform1f(pO.uniforms.u_timeSec, timeSec);
    gl.uniform1i(pO.uniforms.u_debugMode, this.debugMode);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboTerrain.color);
    gl.uniform1i(pO.uniforms.u_terrainColor, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.fboTerrain.rayT);
    gl.uniform1i(pO.uniforms.u_terrainRayT, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texTransmittance);
    gl.uniform1i(pO.uniforms.u_transmittanceLut, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.texMultiScatter);
    gl.uniform1i(pO.uniforms.u_multiScatterLut, 3);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texWeatherCube);
    gl.uniform1i(pO.uniforms.u_weatherCube, 4);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // =========================================================================
    // PASS 3: VOLUMETRIC CLOUDS (Half-Res Raymarch + Temporal Reprojection)
    // =========================================================================
    const runClouds = (this.debugMode === DEBUG_MODES.FINAL || this.debugMode === DEBUG_MODES.CLOUDS_ONLY);
    const readHistIdx = this.cloudHistIdx;
    const writeHistIdx = 1 - this.cloudHistIdx;

    if (runClouds) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboCloudRaw.fbo);
      gl.viewport(0, 0, this.cloudW, this.cloudH);
      const pC = this.progClouds;
      gl.useProgram(pC.program);
      gl.uniform3fv(pC.uniforms.u_camRight, camera.right);
      gl.uniform3fv(pC.uniforms.u_camUpVec, camera.up);
      gl.uniform3fv(pC.uniforms.u_camForward, camera.forward);
      gl.uniform1f(pC.uniforms.u_tanHalfFov, tanHalfFov);
      gl.uniform1f(pC.uniforms.u_aspect, aspect);
      gl.uniform3fv(pC.uniforms.u_camRadialUp, camRadialUp);
      gl.uniform1f(pC.uniforms.u_camAltKm, camAltKm);
      gl.uniform3fv(pC.uniforms.u_camPosKmMod64, camPosKmMod64);
      gl.uniform3fv(pC.uniforms.u_sunDir, sunDir);
      gl.uniform1f(pC.uniforms.u_timeSec, timeSec);
      gl.uniform1f(pC.uniforms.u_frameIdx, this.frameIdx);
      gl.uniform2f(pC.uniforms.u_cloudRes, this.cloudW, this.cloudH);
      gl.uniform1i(pC.uniforms.u_debugMode, this.debugMode);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fboSurface.rayT);
      gl.uniform1i(pC.uniforms.u_surfaceRayT, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texTransmittance);
      gl.uniform1i(pC.uniforms.u_transmittanceLut, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.texMultiScatter);
      gl.uniform1i(pC.uniforms.u_multiScatterLut, 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_3D, this.texCloudShape3D);
      gl.uniform1i(pC.uniforms.u_cloudShape3D, 3);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_3D, this.texCloudDetail3D);
      gl.uniform1i(pC.uniforms.u_cloudDetail3D, 4);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texWeatherCube);
      gl.uniform1i(pC.uniforms.u_weatherCube, 5);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Temporal Reprojection & Variance Clamping
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboCloudHist[writeHistIdx].fbo);
      gl.viewport(0, 0, this.cloudW, this.cloudH);
      const pCT = this.progCloudsTemporal;
      gl.useProgram(pCT.program);

      let histW = 0.0;
      let camDelta = [0, 0, 0];
      if (!this.resetTemporalNextFrame && this.prevViewProjRot && this.prevCamPosF64) {
        camDelta = sub3(camPos, this.prevCamPosF64);
        const moveDist = len3(camDelta);
        // Reset history on teleport; smooth high blend otherwise
        histW = (moveDist < Math.max(500.0, camAltM * 0.25)) ? 0.80 : 0.0;
      }

      gl.uniform3fv(pCT.uniforms.u_camRight, camera.right);
      gl.uniform3fv(pCT.uniforms.u_camUpVec, camera.up);
      gl.uniform3fv(pCT.uniforms.u_camForward, camera.forward);
      gl.uniform1f(pCT.uniforms.u_tanHalfFov, tanHalfFov);
      gl.uniform1f(pCT.uniforms.u_aspect, aspect);
      gl.uniformMatrix4fv(pCT.uniforms.u_prevViewProjRot, false, this.prevViewProjRot || viewProjRot);
      gl.uniform3fv(pCT.uniforms.u_camDeltaM, camDelta);
      gl.uniform1f(pCT.uniforms.u_historyWeight, histW);
      gl.uniform2f(pCT.uniforms.u_invCloudRes, 1.0 / this.cloudW, 1.0 / this.cloudH);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fboCloudRaw.color);
      gl.uniform1i(pCT.uniforms.u_currCloud, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.fboCloudRaw.rayT);
      gl.uniform1i(pCT.uniforms.u_currCloudT, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.fboCloudHist[readHistIdx].color);
      gl.uniform1i(pCT.uniforms.u_prevCloud, 2);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.cloudHistIdx = writeHistIdx;
    }

    // =========================================================================
    // PASS 4: UNIFIED PHYSICAL ATMOSPHERE + BILATERAL COMPOSITE -> SCREEN
    // =========================================================================
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    const pComp = this.progComposite;
    gl.useProgram(pComp.program);

    gl.uniform3fv(pComp.uniforms.u_camRight, camera.right);
    gl.uniform3fv(pComp.uniforms.u_camUpVec, camera.up);
    gl.uniform3fv(pComp.uniforms.u_camForward, camera.forward);
    gl.uniform1f(pComp.uniforms.u_tanHalfFov, tanHalfFov);
    gl.uniform1f(pComp.uniforms.u_aspect, aspect);
    gl.uniform3fv(pComp.uniforms.u_camRadialUp, camRadialUp);
    gl.uniform1f(pComp.uniforms.u_camAltKm, camAltKm);
    gl.uniform3fv(pComp.uniforms.u_sunDir, sunDir);
    gl.uniform1f(pComp.uniforms.u_exposure, exposure);
    gl.uniform1f(pComp.uniforms.u_frameIdx, this.frameIdx);
    gl.uniform1i(pComp.uniforms.u_debugMode, this.debugMode);
    gl.uniform2f(pComp.uniforms.u_invCloudRes, 1.0 / this.cloudW, 1.0 / this.cloudH);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboSurface.color);
    gl.uniform1i(pComp.uniforms.u_surfaceColor, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.fboSurface.rayT);
    gl.uniform1i(pComp.uniforms.u_surfaceRayT, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.fboCloudHist[this.cloudHistIdx].color);
    gl.uniform1i(pComp.uniforms.u_cloudColor, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.fboCloudRaw.rayT);
    gl.uniform1i(pComp.uniforms.u_cloudT, 3);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.texTransmittance);
    gl.uniform1i(pComp.uniforms.u_transmittanceLut, 4);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.texMultiScatter);
    gl.uniform1i(pComp.uniforms.u_multiScatterLut, 5);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    this.gpuTimer.end();

    this.prevViewProjRot = viewProjRot;
    this.prevCamPosF64 = [camPos[0], camPos[1], camPos[2]];
    this.resetTemporalNextFrame = false;

    return {
      patchCount: this.quadtree.visibleNodes.length,
      maxLod: this.quadtree.maxActiveLevel,
      minPatchWidth: this.quadtree.minPatchWidth,
      gpuMs: this.gpuTimer.smoothGpuMs,
      gpuTimerAvailable: this.gpuTimer.available,
      exposure,
    };
  }
}
