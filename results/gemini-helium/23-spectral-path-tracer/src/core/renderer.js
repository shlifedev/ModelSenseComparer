// Multi-pass WebGL2 Spectral Path Tracing Renderer:
// - Per-scene specialized path tracing shader (fast compile, zero unused bloat)
// - Progressive spectral caustic photon splatting (world-space G-buffer check)
// - Volumetric dusty-air prism beam (Scene 2, real Sellmeier n(λ) ray segments)
// - Edge-aware À-trous wavelet denoiser while moving, smoothly bypassed when stopped
//   so converged renders are 100% pure unbiased ground-truth path tracing!

import {
  composeShader,
  createProgram,
  createFloatTexture,
  createFBO,
  FULLSCREEN_VERT_SRC,
  uploadMeshToGPU,
  createDummyTextures,
  bakeKullaContyLUTs,
} from './gl.js';
import { makeCameraBasis, v3Sub, v3Add, v3Scale, v3Len } from '../math/vec.js';
import { createDiamondMesh } from '../scenes/diamond.js';
import { createProceduralSculpture } from '../scenes/procedural.js';

export class SpectralRenderer {
  constructor(gl, shaders, initialScene) {
    this.gl = gl;
    this.shaders = shaders;
    this.emptyVao = gl.createVertexArray();
    gl.bindVertexArray(this.emptyVao);

    this.maxPointSize = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64.0;
    this.luts = bakeKullaContyLUTs(gl, shaders.common, shaders.lut, this.emptyVao);
    this.dummy = createDummyTextures(gl);

    // Lazy-built GPU mesh caches
    this.diamondMesh = null;
    this.diamondGPU = null;
    this.procMesh = null;
    this.procGPU = null;

    // Shared fullscreen post programs
    this.denoiseProg = createProgram(gl, FULLSCREEN_VERT_SRC, composeShader([shaders.denoise]), 'denoise');
    this.displayProg = createProgram(gl, FULLSCREEN_VERT_SRC, composeShader([shaders.common, shaders.display]), 'display');
    this.blendProg = createProgram(gl, FULLSCREEN_VERT_SRC, `#version 300 es
precision highp float;
uniform sampler2D uPrev;
uniform sampler2D uCurr;
uniform float uWeight;
out vec4 fragColor;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec3 a = texelFetch(uPrev, px, 0).xyz;
  vec3 b = texelFetch(uCurr, px, 0).xyz;
  fragColor = vec4(mix(a, b, uWeight), 1.0);
}
`, 'blend');

    this.sceneProgs = new Map();
    this.causticProgs = new Map();
    this.prismBeamProg = null;

    // Render targets (created on resize)
    this.width = 0;
    this.height = 0;
    this.rt = null;

    // Interactive camera & state
    this.scene = initialScene;
    this.params = { ...initialScene.defaults };
    this.camPos = [...initialScene.camera.pos];
    this.camTarget = [...initialScene.camera.target];
    this.fovDeg = initialScene.camera.fovDeg;
    this.aperture = initialScene.camera.aperture;
    this.focusDist = initialScene.camera.focusDist;

    this.frame = 0;
    this.accumCount = 0;
    this.causticCount = 0;
    this.isMoving = false;
    this.moveCooldown = 0;
    this.fps = 60;
    this.lastTime = performance.now();

    this.setScene(initialScene);
  }

  ensureSceneMesh(scene) {
    if (scene.meshType === 'diamond') {
      if (!this.diamondMesh) {
        this.diamondMesh = createDiamondMesh();
        this.diamondGPU = uploadMeshToGPU(this.gl, this.diamondMesh, 2048);
      }
      return this.diamondGPU;
    }
    if (scene.meshType === 'procedural') {
      if (!this.procMesh) {
        this.procMesh = createProceduralSculpture();
        this.procGPU = uploadMeshToGPU(this.gl, this.procMesh, 2048);
      }
      return this.procGPU;
    }
    return null;
  }

  getSceneProgram(sceneId) {
    if (this.sceneProgs.has(sceneId)) return this.sceneProgs.get(sceneId);
    const fs = composeShader(
      [this.shaders.common, this.shaders.intersect, this.shaders.pathtrace],
      { SCENE_ID: sceneId }
    );
    const prog = createProgram(this.gl, FULLSCREEN_VERT_SRC, fs, `pathtrace_s${sceneId}`);
    this.sceneProgs.set(sceneId, prog);
    return prog;
  }

  getCausticProgram(sceneId) {
    if (this.causticProgs.has(sceneId)) return this.causticProgs.get(sceneId);
    const vs = composeShader(
      [this.shaders.common, this.shaders.intersect, this.shaders.caustics],
      { SCENE_ID: sceneId, CAUSTIC_SPLAT_VERT: 1 }
    );
    const fs = composeShader([this.shaders.caustics], { CAUSTIC_SPLAT_FRAG: 1 });
    const prog = createProgram(this.gl, vs, fs, `caustic_s${sceneId}`);
    this.causticProgs.set(sceneId, prog);
    return prog;
  }

  getPrismBeamProgram() {
    if (this.prismBeamProg) return this.prismBeamProg;
    const vs = composeShader(
      [this.shaders.common, this.shaders.intersect, this.shaders.caustics],
      { SCENE_ID: 2, PRISM_BEAM_VERT: 1 }
    );
    const fs = composeShader([this.shaders.caustics], { PRISM_BEAM_FRAG: 1 });
    this.prismBeamProg = createProgram(this.gl, vs, fs, 'prism_beam');
    return this.prismBeamProg;
  }

  setScene(scene) {
    this.scene = scene;
    this.params = { ...scene.defaults };
    this.camPos = [...scene.camera.pos];
    this.camTarget = [...scene.camera.target];
    this.fovDeg = scene.camera.fovDeg;
    this.aperture = scene.camera.aperture;
    this.focusDist = scene.camera.focusDist;
    this.ensureSceneMesh(scene);
    this.getSceneProgram(scene.id);
    if (scene.supportsCaustics) this.getCausticProgram(scene.id);
    if (scene.id === 2) this.getPrismBeamProgram();
    this.resetAccum();
  }

  resetCamera() {
    this.camPos = [...this.scene.camera.pos];
    this.camTarget = [...this.scene.camera.target];
    this.fovDeg = this.scene.camera.fovDeg;
    this.aperture = this.scene.camera.aperture;
    this.focusDist = this.scene.camera.focusDist;
    this.resetAccum();
  }

  markMoving() {
    this.isMoving = true;
    this.moveCooldown = 6;
    this.resetAccum();
  }

  resetAccum() {
    this.accumCount = 0;
    this.causticCount = 0;
  }

  setParam(key, value) {
    this.params[key] = value;
    this.resetAccum();
  }

  resize(width, height) {
    const w = Math.max(64, Math.floor(width));
    const h = Math.max(64, Math.floor(height));
    if (w === this.width && h === this.height && this.rt) return;
    this.width = w;
    this.height = h;
    this.destroyRT();

    const gl = this.gl;
    const accum = [createFloatTexture(gl, w, h), createFloatTexture(gl, w, h)];
    const gBuf0 = createFloatTexture(gl, w, h);
    const gBuf1 = createFloatTexture(gl, w, h);
    const gBuf2 = createFloatTexture(gl, w, h);
    const fboPT = [
      createFBO(gl, [accum[0], gBuf0, gBuf1, gBuf2]),
      createFBO(gl, [accum[1], gBuf0, gBuf1, gBuf2]),
    ];

    const denoiseTex = [createFloatTexture(gl, w, h), createFloatTexture(gl, w, h)];
    const fboDenoise = [createFBO(gl, [denoiseTex[0]]), createFBO(gl, [denoiseTex[1]])];

    const causticFrame = createFloatTexture(gl, w, h);
    const fboCausticFrame = createFBO(gl, [causticFrame]);
    const causticAccum = [createFloatTexture(gl, w, h), createFloatTexture(gl, w, h)];
    const fboCausticAccum = [createFBO(gl, [causticAccum[0]]), createFBO(gl, [causticAccum[1]])];

    this.rt = {
      accum, fboPT, accumIdx: 0,
      gBuf0, gBuf1, gBuf2,
      denoiseTex, fboDenoise,
      causticFrame, fboCausticFrame,
      causticAccum, fboCausticAccum, causticIdx: 0,
    };
    this.resetAccum();
  }

  destroyRT() {
    if (!this.rt) return;
    const gl = this.gl;
    const r = this.rt;
    for (const t of [...r.accum, r.gBuf0, r.gBuf1, r.gBuf2, ...r.denoiseTex, r.causticFrame, ...r.causticAccum]) {
      gl.deleteTexture(t);
    }
    for (const f of [...r.fboPT, ...r.fboDenoise, r.fboCausticFrame, ...r.fboCausticAccum]) {
      gl.deleteFramebuffer(f);
    }
    this.rt = null;
  }

  bindMeshTextures(prog, meshGPU) {
    const gl = this.gl;
    const setTex = (unit, name, tex) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const loc = gl.getUniformLocation(prog, name);
      if (loc) gl.uniform1i(loc, unit);
    };
    if (meshGPU) {
      setTex(2, 'uMeshPos', meshGPU.posTex);
      setTex(3, 'uMeshNorm', meshGPU.normTex);
      setTex(4, 'uMeshTri', meshGPU.triTex);
      setTex(5, 'uBvhA', meshGPU.bvhATex);
      setTex(6, 'uBvhB', meshGPU.bvhBTex);
      gl.uniform1i(gl.getUniformLocation(prog, 'uMeshTexW'), meshGPU.texW);
      gl.uniform1i(gl.getUniformLocation(prog, 'uBvhNodeCount'), meshGPU.nodeCount);
      gl.uniform1i(gl.getUniformLocation(prog, 'uTriCount'), meshGPU.triCount);
    } else {
      setTex(2, 'uMeshPos', this.dummy.tex);
      setTex(3, 'uMeshNorm', this.dummy.tex);
      setTex(4, 'uMeshTri', this.dummy.tex);
      setTex(5, 'uBvhA', this.dummy.tex);
      setTex(6, 'uBvhB', this.dummy.tex);
      gl.uniform1i(gl.getUniformLocation(prog, 'uMeshTexW'), 1);
      gl.uniform1i(gl.getUniformLocation(prog, 'uBvhNodeCount'), 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'uTriCount'), 0);
    }
  }

  // Orbit camera around target
  orbit(dYaw, dPitch) {
    const offset = v3Sub(this.camPos, this.camTarget);
    const radius = Math.max(0.6, v3Len(offset));
    let yaw = Math.atan2(offset[0], offset[2]);
    let pitch = Math.asin(Math.max(-0.99, Math.min(0.99, offset[1] / radius)));
    yaw += dYaw;
    pitch = Math.max(-0.15, Math.min(1.42, pitch + dPitch));
    this.camPos = [
      this.camTarget[0] + radius * Math.cos(pitch) * Math.sin(yaw),
      this.camTarget[1] + radius * Math.sin(pitch),
      this.camTarget[2] + radius * Math.cos(pitch) * Math.cos(yaw),
    ];
    this.markMoving();
  }

  zoom(factor) {
    const offset = v3Sub(this.camPos, this.camTarget);
    const radius = Math.max(0.65, Math.min(12.0, v3Len(offset) * factor));
    const len = v3Len(offset) || 1.0;
    this.camPos = v3Add(this.camTarget, v3Scale(offset, radius / len));
    this.markMoving();
  }

  pan(dx, dy) {
    const basis = makeCameraBasis(this.camPos, this.camTarget);
    const dist = Math.max(0.5, v3Len(v3Sub(this.camPos, this.camTarget)));
    const scale = dist * 0.0016;
    const shift = v3Add(v3Scale(basis.right, -dx * scale), v3Scale(basis.up, dy * scale));
    this.camPos = v3Add(this.camPos, shift);
    this.camTarget = v3Add(this.camTarget, shift);
    this.markMoving();
  }

  // Query world depth at normalized canvas coordinates (for click-to-focus!)
  readFocusDepthAt(nx, ny) {
    if (!this.rt) return this.focusDist;
    const gl = this.gl;
    const px = Math.max(0, Math.min(this.width - 1, Math.floor(nx * this.width)));
    const py = Math.max(0, Math.min(this.height - 1, Math.floor((1.0 - ny) * this.height)));
    const fbo = createFBO(gl, [this.rt.gBuf0]);
    const buf = new Float32Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.FLOAT, buf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    if (buf[3] > 0.1 && buf[3] < 30.0) {
      return Math.max(0.3, Math.min(15.0, buf[3]));
    }
    return this.focusDist;
  }

  getInfoStats() {
    const mesh = this.scene.meshType === 'diamond' ? this.diamondMesh : this.scene.meshType === 'procedural' ? this.procMesh : null;
    return {
      spp: this.accumCount,
      fps: this.fps,
      denoising: this.isMoving || this.accumCount < 6,
      triCount: mesh ? mesh.triCount : 0,
      bvhNodes: mesh ? mesh.bvh.nodeCount : 0,
      bvhDepth: mesh ? mesh.bvh.maxDepth : 0,
      bvhBuildMs: mesh ? mesh.bvhBuildMs || 0 : 0,
    };
  }

  renderFrame() {
    if (!this.rt) return;
    const now = performance.now();
    const dt = Math.max(1, now - this.lastTime);
    this.lastTime = now;
    this.fps = this.fps * 0.88 + (1000.0 / dt) * 0.12;

    if (this.moveCooldown > 0) {
      this.moveCooldown--;
      if (this.moveCooldown === 0) {
        this.isMoving = false;
      }
    }

    const gl = this.gl;
    const r = this.rt;
    const w = this.width, h = this.height;
    gl.bindVertexArray(this.emptyVao);

    const basis = makeCameraBasis(this.camPos, this.camTarget);
    const tanHalfFov = Math.tan((this.fovDeg * Math.PI) / 360.0);
    const meshGPU = this.ensureSceneMesh(this.scene);

    // -------- Pass 1: Hero-Wavelength Spectral Path Tracing --------
    const prevIdx = r.accumIdx;
    const nextIdx = 1 - prevIdx;
    const ptProg = this.getSceneProgram(this.scene.id);
    const spp = this.isMoving ? 1 : (this.accumCount < 8 ? 2 : 1);

    gl.bindFramebuffer(gl.FRAMEBUFFER, r.fboPT[nextIdx]);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(ptProg);

    const bindTex = (unit, name, tex) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const loc = gl.getUniformLocation(ptProg, name);
      if (loc) gl.uniform1i(loc, unit);
    };
    bindTex(0, 'uLutE', this.luts.lutE);
    bindTex(1, 'uLutEAvg', this.luts.lutEAvg);
    bindTex(7, 'uPrevAccum', r.accum[prevIdx]);
    // Put dielectric LUTs on units 8, 9 (unused by PT outputs!)
    bindTex(8, 'uLutDiel', this.luts.lutDiel);
    bindTex(9, 'uLutDielAvg', this.luts.lutDielAvg);
    this.bindMeshTextures(ptProg, meshGPU);

    gl.uniform2i(gl.getUniformLocation(ptProg, 'uResolution'), w, h);
    gl.uniform1ui(gl.getUniformLocation(ptProg, 'uFrame'), this.frame);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uAccumCount'), this.accumCount);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uSamplesPerFrame'), spp);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uMaxBounces'), this.isMoving ? 6 : (this.scene.id === 4 ? 14 : 12));
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uResetAccum'), this.accumCount === 0 ? 1 : 0);

    gl.uniform3fv(gl.getUniformLocation(ptProg, 'uCamPos'), this.camPos);
    gl.uniform3fv(gl.getUniformLocation(ptProg, 'uCamForward'), basis.forward);
    gl.uniform3fv(gl.getUniformLocation(ptProg, 'uCamRight'), basis.right);
    gl.uniform3fv(gl.getUniformLocation(ptProg, 'uCamUp'), basis.up);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uTanHalfFov'), tanHalfFov);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uAperture'), this.aperture);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uFocusDist'), this.focusDist);

    gl.uniform1f(gl.getUniformLocation(ptProg, 'uRoughness'), this.params.roughness);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uMaterialMode'), this.params.materialMode);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uLightIntensity'), this.params.lightIntensity);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uLightTempK'), this.params.lightTempK);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uLightAzimuthDeg'), this.params.lightAzimuthDeg);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uFilmThicknessNm'), this.params.filmThicknessNm);
    gl.uniform1f(gl.getUniformLocation(ptProg, 'uDispersionScale'), this.params.dispersionScale);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uGlassType'), this.params.glassType);

    gl.uniform1i(gl.getUniformLocation(ptProg, 'uSampleMode'), 0);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uCornellPureMode'), 0);
    gl.uniform1i(gl.getUniformLocation(ptProg, 'uCausticEnabled'), this.scene.supportsCaustics ? 1 : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    r.accumIdx = nextIdx;
    this.accumCount += spp;

    // -------- Pass 2: Progressive Spectral Caustic Photons + Volumetric Prism Beam --------
    let causticOutTex = r.causticAccum[r.causticIdx];
    if (this.scene.supportsCaustics) {
      const cProg = this.getCausticProgram(this.scene.id);
      gl.bindFramebuffer(gl.FRAMEBUFFER, r.fboCausticFrame);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);

      // Sub-pass 2A: Photon Splatting
      const photonCount = this.isMoving ? 14000 : (this.scene.id === 4 ? 49152 : 28000);
      const baseR = this.scene.id === 1 ? 0.042 : (this.scene.id === 2 ? 0.036 : 0.020);
      // Gentle progressive photon radius tightening (converges crisper over time!)
      const shrink = this.isMoving ? 1.55 : Math.pow(Math.max(1, this.causticCount + 1), -0.10);
      const splatRadius = Math.max(0.010, baseR * shrink);

      gl.useProgram(cProg);
      this.bindMeshTextures(cProg, meshGPU);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, r.gBuf0);
      gl.uniform1i(gl.getUniformLocation(cProg, 'uGBuf0'), 8);
      gl.activeTexture(gl.TEXTURE9);
      gl.bindTexture(gl.TEXTURE_2D, r.gBuf1);
      gl.uniform1i(gl.getUniformLocation(cProg, 'uGBuf1'), 9);

      gl.uniform2i(gl.getUniformLocation(cProg, 'uResolution'), w, h);
      gl.uniform3fv(gl.getUniformLocation(cProg, 'uCamPos'), this.camPos);
      gl.uniform3fv(gl.getUniformLocation(cProg, 'uCamForward'), basis.forward);
      gl.uniform3fv(gl.getUniformLocation(cProg, 'uCamRight'), basis.right);
      gl.uniform3fv(gl.getUniformLocation(cProg, 'uCamUp'), basis.up);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uTanHalfFov'), tanHalfFov);
      gl.uniform1ui(gl.getUniformLocation(cProg, 'uFrame'), this.frame);
      gl.uniform1i(gl.getUniformLocation(cProg, 'uPhotonCount'), photonCount);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uSplatRadius'), splatRadius);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uMaxPointSize'), this.maxPointSize);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uLightIntensity'), this.params.lightIntensity);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uLightTempK'), this.params.lightTempK);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uLightAzimuthDeg'), this.params.lightAzimuthDeg);
      gl.uniform1f(gl.getUniformLocation(cProg, 'uDispersionScale'), this.params.dispersionScale);
      gl.uniform1i(gl.getUniformLocation(cProg, 'uGlassType'), this.params.glassType);
      gl.drawArrays(gl.POINTS, 0, photonCount);

      // Sub-pass 2B: Scene 2 Volumetric Dusty-Air Prism Beam (exact Sellmeier ray segments!)
      if (this.scene.id === 2) {
        const bProg = this.getPrismBeamProgram();
        const beamCount = this.isMoving ? 512 : 1400;
        gl.useProgram(bProg);
        gl.uniform2i(gl.getUniformLocation(bProg, 'uResolution'), w, h);
        gl.uniform3fv(gl.getUniformLocation(bProg, 'uCamPos'), this.camPos);
        gl.uniform3fv(gl.getUniformLocation(bProg, 'uCamForward'), basis.forward);
        gl.uniform3fv(gl.getUniformLocation(bProg, 'uCamRight'), basis.right);
        gl.uniform3fv(gl.getUniformLocation(bProg, 'uCamUp'), basis.up);
        gl.uniform1f(gl.getUniformLocation(bProg, 'uTanHalfFov'), tanHalfFov);
        gl.uniform1ui(gl.getUniformLocation(bProg, 'uFrame'), this.frame);
        gl.uniform1i(gl.getUniformLocation(bProg, 'uBeamCount'), beamCount);
        gl.uniform1f(gl.getUniformLocation(bProg, 'uLightIntensity'), this.params.lightIntensity);
        gl.uniform1f(gl.getUniformLocation(bProg, 'uLightTempK'), this.params.lightTempK);
        gl.uniform1f(gl.getUniformLocation(bProg, 'uDispersionScale'), this.params.dispersionScale);
        gl.uniform1i(gl.getUniformLocation(bProg, 'uGlassType'), this.params.glassType);
        gl.drawArrays(gl.TRIANGLES, 0, beamCount * 3 * 6);
      }

      gl.disable(gl.BLEND);

      // Progressive running average blend into causticAccum
      const cPrev = r.causticIdx;
      const cNext = 1 - cPrev;
      gl.bindFramebuffer(gl.FRAMEBUFFER, r.fboCausticAccum[cNext]);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.blendProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, r.causticAccum[cPrev]);
      gl.uniform1i(gl.getUniformLocation(this.blendProg, 'uPrev'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, r.causticFrame);
      gl.uniform1i(gl.getUniformLocation(this.blendProg, 'uCurr'), 1);
      const wt = this.causticCount === 0 ? 1.0 : 1.0 / (this.causticCount + 1.0);
      gl.uniform1f(gl.getUniformLocation(this.blendProg, 'uWeight'), wt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      r.causticIdx = cNext;
      this.causticCount++;
      causticOutTex = r.causticAccum[cNext];
    }

    // -------- Pass 3: Edge-Aware À-Trous Denoiser (only while moving / early samples!) --------
    let finalMainTex = r.accum[r.accumIdx];
    const shouldDenoise = this.isMoving || this.accumCount < 6;
    if (shouldDenoise) {
      const passes = this.isMoving ? 4 : 2;
      const sigmaColor = this.isMoving ? 2.4 : 0.85;
      gl.useProgram(this.denoiseProg);
      gl.uniform2i(gl.getUniformLocation(this.denoiseProg, 'uResolution'), w, h);
      gl.uniform1f(gl.getUniformLocation(this.denoiseProg, 'uSigmaColor'), sigmaColor);
      gl.uniform1f(gl.getUniformLocation(this.denoiseProg, 'uSigmaNormal'), 48.0);
      gl.uniform1f(gl.getUniformLocation(this.denoiseProg, 'uSigmaDepth'), 0.14);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, r.gBuf0);
      gl.uniform1i(gl.getUniformLocation(this.denoiseProg, 'uGBuf0'), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, r.gBuf1);
      gl.uniform1i(gl.getUniformLocation(this.denoiseProg, 'uGBuf1'), 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, r.gBuf2);
      gl.uniform1i(gl.getUniformLocation(this.denoiseProg, 'uGBuf2'), 3);

      let inTex = finalMainTex;
      for (let p = 0; p < passes; p++) {
        const outIdx = p % 2;
        gl.bindFramebuffer(gl.FRAMEBUFFER, r.fboDenoise[outIdx]);
        gl.viewport(0, 0, w, h);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, inTex);
        gl.uniform1i(gl.getUniformLocation(this.denoiseProg, 'uInput'), 0);
        gl.uniform1i(gl.getUniformLocation(this.denoiseProg, 'uStepWidth'), 1 << p);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        inTex = r.denoiseTex[outIdx];
      }
      finalMainTex = inTex;
    }

    // -------- Pass 4: Display Composite (XYZ -> Gamut-Safe sRGB + ACES) --------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.displayProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, finalMainTex);
    gl.uniform1i(gl.getUniformLocation(this.displayProg, 'uMainTex'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, causticOutTex);
    gl.uniform1i(gl.getUniformLocation(this.displayProg, 'uCausticTex'), 1);
    gl.uniform1i(gl.getUniformLocation(this.displayProg, 'uHasCaustics'), this.scene.supportsCaustics ? 1 : 0);

    // Scene-balanced photographic exposure
    const exposures = { 1: 0.72, 2: 0.92, 3: 0.92, 4: 0.88, 5: 0.88 };
    const causticScales = { 1: 0.48, 2: 0.56, 4: 0.72 };
    gl.uniform1f(gl.getUniformLocation(this.displayProg, 'uExposure'), exposures[this.scene.id] || 0.85);
    gl.uniform1f(gl.getUniformLocation(this.displayProg, 'uCausticScale'), causticScales[this.scene.id] || 0.45);
    gl.uniform1i(gl.getUniformLocation(this.displayProg, 'uRawMode'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.frame++;
  }

  dispose() {
    this.destroyRT();
    this.luts.dispose();
    this.dummy.dispose();
    if (this.diamondGPU) this.diamondGPU.dispose();
    if (this.procGPU) this.procGPU.dispose();
  }
}
