// WebGL2 Scene Renderer:
// - Shadow depth pass (2048x2048 ortho frustum fitted per scene!)
// - Sky dome pass (daylight studio cyclorama or deep space observatory)
// - GPU-instanced PBR opaque pass (renders 3,000 bodies in ~6 draw calls!)
// - Custom precision compound T-Handle & suspension bridge cables
// - Translucent Fresnel glass pass (Scene 6 thin wall + Scene 8 bowl)
// - Crisp debug overlay pass (contact points, normal vectors, sleep tint, joint anchors/separation,
//   T-handle L & omega vectors + trails, bullet tracers + impact rings, mouse drag tether)

import { qPosScaleToMat4 } from '../math/quat.js';
import { BODY_DYNAMIC } from '../physics/body.js';
import { SHAPE_BOX, SHAPE_CAPSULE, SHAPE_CONVEX, SHAPE_PLANE, SHAPE_SPHERE, SHAPE_TRIMESH } from '../physics/shapes.js';
import { mat4LookAt, mat4Mul, mat4Ortho } from './camera.js';
import { createProgram, createShadowFBO, getUniforms, resizeCanvas } from './gl.js';
import {
  buildBoxMesh,
  buildCapsuleMesh,
  buildConvexMesh,
  buildPlaneMesh,
  buildSphereMesh,
  buildTHandleParts,
  buildTrimeshRender,
} from './meshes.js';
import { GLASS_FS, GLASS_VS, LINE_FS, LINE_VS, PBR_FS, PBR_VS, SHADOW_FS, SHADOW_VS, SKY_FS, SKY_VS } from './shaders.js';

const MAT_IDS = {
  matte: 0,
  default: 0,
  studio: 1,
  wood: 2,
  stone: 3,
  metal: 4,
  brass: 4,
  ceramic: 5,
  crate: 6,
  domino: 7,
  glass: 0,
};

const FLOATS_PER_INST = 24; // 16 mat4 + 4 color + 4 params

class InstanceBatch {
  constructor(gl, mesh, initialCap = 64) {
    this.gl = gl;
    this.mesh = mesh;
    this.cap = initialCap;
    this.count = 0;
    this.data = new Float32Array(initialCap * FLOATS_PER_INST);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    // Re-bind mesh attributes using the shared VAO? WebGL2 requires binding per-VAO buffers cleanly:
    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
  }
}

// Helper: attach per-instance buffers onto a mesh's VAO once (clean & ultra-fast!)
function attachInstanceBuffer(gl, mesh, cap = 512) {
  const buf = gl.createBuffer();
  const data = new Float32Array(cap * FLOATS_PER_INST);
  gl.bindVertexArray(mesh.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const stride = FLOATS_PER_INST * 4;
  for (let c = 0; c < 4; c++) {
    const loc = 3 + c;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, stride, c * 16);
    gl.vertexAttribDivisor(loc, 1);
  }
  gl.enableVertexAttribArray(7);
  gl.vertexAttribPointer(7, 4, gl.FLOAT, false, stride, 64);
  gl.vertexAttribDivisor(7, 1);
  gl.enableVertexAttribArray(8);
  gl.vertexAttribPointer(8, 4, gl.FLOAT, false, stride, 80);
  gl.vertexAttribDivisor(8, 1);
  gl.bindVertexArray(null);
  return { mesh, buf, data, cap, count: 0 };
}

function ensureBatchCap(gl, batch, needed) {
  if (needed <= batch.cap) return;
  let cap = batch.cap;
  while (cap < needed) cap *= 2;
  const nd = new Float32Array(cap * FLOATS_PER_INST);
  nd.set(batch.data.subarray(0, batch.count * FLOATS_PER_INST));
  batch.data = nd;
  batch.cap = cap;
  gl.bindBuffer(gl.ARRAY_BUFFER, batch.buf);
  gl.bufferData(gl.ARRAY_BUFFER, nd.byteLength, gl.DYNAMIC_DRAW);
}

export class SceneRenderer {
  constructor(gl) {
    this.gl = gl;

    // Programs
    this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.shadowU = getUniforms(gl, this.shadowProg, ['uLightVP', 'uInstanced', 'uModel']);

    this.pbrProg = createProgram(gl, PBR_VS, PBR_FS);
    this.pbrU = getUniforms(gl, this.pbrProg, [
      'uVP', 'uLightVP', 'uInstanced', 'uModel', 'uColor', 'uParams',
      'uCamPos', 'uSunDir', 'uSunColor', 'uSkyColor', 'uGroundColor',
      'uFogColor', 'uFogDensity', 'uMoodSpace', 'uShowSleep',
      'uShadowMap', 'uShadowSize', 'uHasShadow',
    ]);

    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.skyU = getUniforms(gl, this.skyProg, ['uInvVP', 'uMoodSpace']);

    this.glassProg = createProgram(gl, GLASS_VS, GLASS_FS);
    this.glassU = getUniforms(gl, this.glassProg, ['uVP', 'uModel', 'uCamPos', 'uGlassColor', 'uTargetPattern']);

    this.lineProg = createProgram(gl, LINE_VS, LINE_FS);
    this.lineU = getUniforms(gl, this.lineProg, ['uVP', 'uPointSize', 'uIsPoint']);

    // Shadow FBO
    this.shadow = createShadowFBO(gl, 2048);

    // Sky fullscreen quad
    this.skyVAO = gl.createVertexArray();
    gl.bindVertexArray(this.skyVAO);
    const sq = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sq);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Shared primitive batches
    this.sphereBatch = attachInstanceBuffer(gl, buildSphereMesh(gl, 12, 18), 1024);
    this.boxBatch = attachInstanceBuffer(gl, buildBoxMesh(gl), 1024);
    this.planeMesh = buildPlaneMesh(gl, 180);

    // Dynamic shape-keyed mesh cache (for capsules, convex hulls, static trimeshes)
    this.capsuleBatches = new Map();
    this.convexBatches = new Map();
    this.trimeshCache = new Map();
    this.tHandleParts = null;
    this.bowlMesh = null;
    this.currentSceneId = -1;

    // Debug line & point stream buffers
    this.lineCap = 16384;
    this.linePos = new Float32Array(this.lineCap * 3);
    this.lineCol = new Float32Array(this.lineCap * 4);
    this.lineCount = 0;

    this.lineVAO = gl.createVertexArray();
    gl.bindVertexArray(this.lineVAO);
    this.linePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.linePos.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.lineColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineCol.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.ptCap = 4096;
    this.ptPos = new Float32Array(this.ptCap * 3);
    this.ptCol = new Float32Array(this.ptCap * 4);
    this.ptCount = 0;

    this.ptVAO = gl.createVertexArray();
    gl.bindVertexArray(this.ptVAO);
    this.ptPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.ptPos.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.ptColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.ptCol.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Light matrices scratch
    this.lightView = new Float32Array(16);
    this.lightProj = new Float32Array(16);
    this.lightVP = new Float32Array(16);
    this.tmpMat = new Float32Array(16);
    this.idMat = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    void InstanceBatch;
  }

  onSceneChanged(scene) {
    this.currentSceneId = scene.id;
    this.capsuleBatches.clear();
    this.convexBatches.clear();
    this.trimeshCache.clear();
    this.tHandleParts = null;
    this.bowlMesh = null;

    if (scene.spec && scene.handle) {
      this.tHandleParts = buildTHandleParts(this.gl, scene.spec);
    }
    if (scene.visualBowlTris) {
      this.bowlMesh = buildTrimeshRender(this.gl, scene.visualBowlTris);
    }
  }

  _getCapsuleBatch(shape) {
    const key = `${shape.radius.toFixed(4)}_${shape.halfHeight.toFixed(4)}`;
    let b = this.capsuleBatches.get(key);
    if (!b) {
      b = attachInstanceBuffer(this.gl, buildCapsuleMesh(this.gl, shape.radius, shape.halfHeight, 5, 16), 256);
      this.capsuleBatches.set(key, b);
    }
    return b;
  }

  _getConvexBatch(shape) {
    let b = this.convexBatches.get(shape);
    if (!b) {
      b = attachInstanceBuffer(this.gl, buildConvexMesh(this.gl, shape), 256);
      this.convexBatches.set(shape, b);
    }
    return b;
  }

  _pushInstance(batch, body, sx, sy, sz) {
    ensureBatchCap(this.gl, batch, batch.count + 1);
    const off = batch.count * FLOATS_PER_INST;
    const d = batch.data;
    qPosScaleToMat4(this.tmpMat, body.pos, body.quat, sx, sy, sz);
    d.set(this.tmpMat, off);
    d[off + 16] = body.color[0];
    d[off + 17] = body.color[1];
    d[off + 18] = body.color[2];
    d[off + 19] = body.color[3] !== undefined ? body.color[3] : 1.0;
    d[off + 20] = body.roughness;
    d[off + 21] = body.metalness;
    d[off + 22] = MAT_IDS[body.material] !== undefined ? MAT_IDS[body.material] : 0;
    d[off + 23] = body.sleeping ? 1.0 : 0.0;
    batch.count++;
  }

  _addLine(x0, y0, z0, x1, y1, z1, r, g, b, a = 1) {
    if (this.lineCount + 2 > this.lineCap) return;
    const p = this.lineCount * 3;
    const c = this.lineCount * 4;
    this.linePos[p] = x0; this.linePos[p + 1] = y0; this.linePos[p + 2] = z0;
    this.linePos[p + 3] = x1; this.linePos[p + 4] = y1; this.linePos[p + 5] = z1;
    this.lineCol[c] = r; this.lineCol[c + 1] = g; this.lineCol[c + 2] = b; this.lineCol[c + 3] = a;
    this.lineCol[c + 4] = r; this.lineCol[c + 5] = g; this.lineCol[c + 6] = b; this.lineCol[c + 7] = a;
    this.lineCount += 2;
  }

  _addPoint(x, y, z, r, g, b, a = 1) {
    if (this.ptCount + 1 > this.ptCap) return;
    const p = this.ptCount * 3;
    const c = this.ptCount * 4;
    this.ptPos[p] = x; this.ptPos[p + 1] = y; this.ptPos[p + 2] = z;
    this.ptCol[c] = r; this.ptCol[c + 1] = g; this.ptCol[c + 2] = b; this.ptCol[c + 3] = a;
    this.ptCount++;
  }

  render(world, scene, camera, opts = {}) {
    const gl = this.gl;
    const { width, height, aspect } = resizeCanvas(gl.canvas, gl);
    camera.updateMatrices(aspect);

    const isSpace = scene.mood === 'space';
    const sunDir = isSpace ? [0.65, 0.72, 0.55] : [0.55, 0.78, 0.42];
    const sl = Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
    sunDir[0] /= sl; sunDir[1] /= sl; sunDir[2] /= sl;

    // Fit shadow ortho frustum smoothly around scene hero region
    const shadowExtent = scene.id === 3 ? 28 : (scene.id === 4 ? 14 : (scene.id === 8 ? 11 : 13));
    const shadowTarget = scene.id === 3 ? { x: 2, y: 0, z: 6 } : { x: 0, y: 2.5, z: 0 };
    const lightEye = {
      x: shadowTarget.x + sunDir[0] * 32,
      y: shadowTarget.y + sunDir[1] * 32,
      z: shadowTarget.z + sunDir[2] * 32,
    };
    mat4LookAt(this.lightView, lightEye, shadowTarget);
    mat4Ortho(this.lightProj, -shadowExtent, shadowExtent, -shadowExtent, shadowExtent, 1, 75);
    mat4Mul(this.lightVP, this.lightProj, this.lightView);

    // 1. Collect all bodies into instanced batches + special lists
    this.sphereBatch.count = 0;
    this.boxBatch.count = 0;
    for (const b of this.capsuleBatches.values()) b.count = 0;
    for (const b of this.convexBatches.values()) b.count = 0;

    const glassBodies = [];
    const planeBodies = [];
    const trimeshBodies = [];
    const customBodies = [];

    for (let i = 0; i < world.bodies.length; i++) {
      const b = world.bodies[i];
      if (b.hidden) continue;
      if (b.renderMesh === 'thandle') { customBodies.push(b); continue; }
      if (b.material === 'glass' && b.shape.type !== SHAPE_TRIMESH) { glassBodies.push(b); continue; }
      const t = b.shape.type;
      if (t === SHAPE_PLANE) planeBodies.push(b);
      else if (t === SHAPE_TRIMESH) trimeshBodies.push(b);
      else if (t === SHAPE_SPHERE) this._pushInstance(this.sphereBatch, b, b.shape.radius, b.shape.radius, b.shape.radius);
      else if (t === SHAPE_BOX) this._pushInstance(this.boxBatch, b, b.shape.hx * 2, b.shape.hy * 2, b.shape.hz * 2);
      else if (t === SHAPE_CAPSULE) this._pushInstance(this._getCapsuleBatch(b.shape), b, 1, 1, 1);
      else if (t === SHAPE_CONVEX) this._pushInstance(this._getConvexBatch(b.shape), b, 1, 1, 1);
    }

    const activeBatches = [];
    if (this.sphereBatch.count > 0) activeBatches.push(this.sphereBatch);
    if (this.boxBatch.count > 0) activeBatches.push(this.boxBatch);
    for (const b of this.capsuleBatches.values()) if (b.count > 0) activeBatches.push(b);
    for (const b of this.convexBatches.values()) if (b.count > 0) activeBatches.push(b);

    for (const batch of activeBatches) {
      gl.bindBuffer(gl.ARRAY_BUFFER, batch.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data.subarray(0, batch.count * FLOATS_PER_INST));
    }

    // Ensure trimesh render VAOs exist
    for (const tb of trimeshBodies) {
      if (!this.trimeshCache.has(tb.id)) {
        this.trimeshCache.set(tb.id, buildTrimeshRender(gl, tb.shape.tris));
      }
    }

    // 2. Shadow map depth pass
    if (this.shadow && !isSpace) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fbo);
      gl.viewport(0, 0, this.shadow.size, this.shadow.size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.shadowProg);
      gl.uniformMatrix4fv(this.shadowU.uLightVP, false, this.lightVP);
      gl.uniform1i(this.shadowU.uInstanced, 1);
      // Slight front-face cull or polygon offset prevents shadow acne cleanly
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2.0, 4.0);
      for (const batch of activeBatches) {
        gl.bindVertexArray(batch.mesh.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, batch.mesh.count, batch.mesh.indexType, 0, batch.count);
      }
      gl.uniform1i(this.shadowU.uInstanced, 0);
      for (const tb of trimeshBodies) {
        const m = this.trimeshCache.get(tb.id);
        gl.uniformMatrix4fv(this.shadowU.uModel, false, this.idMat);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // 3. Main color pass
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.88, 0.90, 0.93, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 3a. Sky dome
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.skyProg);
    gl.uniformMatrix4fv(this.skyU.uInvVP, false, camera.invVP);
    gl.uniform1i(this.skyU.uMoodSpace, isSpace ? 1 : 0);
    gl.bindVertexArray(this.skyVAO);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);

    // 3b. Opaque PBR pass
    gl.useProgram(this.pbrProg);
    gl.uniformMatrix4fv(this.pbrU.uVP, false, camera.vp);
    gl.uniformMatrix4fv(this.pbrU.uLightVP, false, this.lightVP);
    gl.uniform3f(this.pbrU.uCamPos, camera.pos.x, camera.pos.y, camera.pos.z);
    gl.uniform3f(this.pbrU.uSunDir, sunDir[0], sunDir[1], sunDir[2]);
    if (isSpace) {
      gl.uniform3f(this.pbrU.uSunColor, 2.8, 2.75, 2.65);
      gl.uniform3f(this.pbrU.uSkyColor, 0.22, 0.30, 0.48);
      gl.uniform3f(this.pbrU.uGroundColor, 0.08, 0.12, 0.22);
      gl.uniform3f(this.pbrU.uFogColor, 0.05, 0.08, 0.14);
      gl.uniform1f(this.pbrU.uFogDensity, 0.0);
    } else {
      gl.uniform3f(this.pbrU.uSunColor, 2.65, 2.48, 2.25);
      gl.uniform3f(this.pbrU.uSkyColor, 0.72, 0.80, 0.94);
      gl.uniform3f(this.pbrU.uGroundColor, 0.56, 0.53, 0.48);
      gl.uniform3f(this.pbrU.uFogColor, 0.90, 0.92, 0.94);
      gl.uniform1f(this.pbrU.uFogDensity, 0.011);
    }
    gl.uniform1i(this.pbrU.uMoodSpace, isSpace ? 1 : 0);
    gl.uniform1i(this.pbrU.uShowSleep, opts.showSleep ? 1 : 0);
    if (this.shadow && !isSpace) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shadow.tex);
      gl.uniform1i(this.pbrU.uShadowMap, 0);
      gl.uniform1f(this.pbrU.uShadowSize, this.shadow.size);
      gl.uniform1i(this.pbrU.uHasShadow, 1);
    } else {
      gl.uniform1i(this.pbrU.uHasShadow, 0);
    }

    // Ground planes
    gl.uniform1i(this.pbrU.uInstanced, 0);
    for (const pb of planeBodies) {
      gl.uniformMatrix4fv(this.pbrU.uModel, false, this.idMat);
      gl.uniform4f(this.pbrU.uColor, pb.color[0], pb.color[1], pb.color[2], 1.0);
      gl.uniform4f(this.pbrU.uParams, pb.roughness, pb.metalness, MAT_IDS[pb.material] || 1, 0);
      gl.bindVertexArray(this.planeMesh.vao);
      gl.drawElements(gl.TRIANGLES, this.planeMesh.count, this.planeMesh.indexType, 0);
    }

    // Static trimeshes (stairs, ramps) — double-sided rendering safe
    gl.disable(gl.CULL_FACE);
    for (const tb of trimeshBodies) {
      const m = this.trimeshCache.get(tb.id);
      gl.uniformMatrix4fv(this.pbrU.uModel, false, this.idMat);
      gl.uniform4f(this.pbrU.uColor, tb.color[0], tb.color[1], tb.color[2], 1.0);
      gl.uniform4f(this.pbrU.uParams, tb.roughness, tb.metalness, MAT_IDS[tb.material] || 3, 0);
      gl.bindVertexArray(m.vao);
      gl.drawElements(gl.TRIANGLES, m.count, m.indexType, 0);
    }
    gl.enable(gl.CULL_FACE);

    // Instanced solid dynamic & static shapes
    gl.uniform1i(this.pbrU.uInstanced, 1);
    for (const batch of activeBatches) {
      gl.bindVertexArray(batch.mesh.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, batch.mesh.count, batch.mesh.indexType, 0, batch.count);
    }

    // Custom compound precision T-Handle (Scene 7)
    if (this.tHandleParts && customBodies.length > 0) {
      gl.uniform1i(this.pbrU.uInstanced, 0);
      for (const b of customBodies) {
        qPosScaleToMat4(this.tmpMat, b.pos, b.quat, 1, 1, 1);
        gl.uniformMatrix4fv(this.pbrU.uModel, false, this.tmpMat);
        const drawPart = (mesh, col, rough, metal, matId) => {
          gl.uniform4f(this.pbrU.uColor, col[0], col[1], col[2], 1);
          gl.uniform4f(this.pbrU.uParams, rough, metal, matId, 0);
          gl.bindVertexArray(mesh.vao);
          gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
        };
        drawPart(this.tHandleParts.crossbar, [0.80, 0.84, 0.90], 0.24, 0.90, 4);
        drawPart(this.tHandleParts.stem, [0.58, 0.64, 0.72], 0.28, 0.85, 4);
        drawPart(this.tHandleParts.capPos, [0.95, 0.42, 0.28], 0.28, 0.55, 4); // coral-red +X wing
        drawPart(this.tHandleParts.capNeg, [0.22, 0.74, 0.88], 0.28, 0.55, 4); // cyan -X wing
        drawPart(this.tHandleParts.stemCap, [0.92, 0.72, 0.26], 0.20, 0.92, 4); // gold stem tip
      }
    }

    // Ragdoll face visor indicator so forward orientation is unmistakable!
    if (scene.id === 5 && scene.allLimbs && scene.allLimbs[2]) {
      const head = scene.allLimbs[2];
      const visorPos = head.localToWorld({ x: 0, y: 0, z: 0 }, { x: 0.115, y: 0.025, z: 0 });
      qPosScaleToMat4(this.tmpMat, visorPos, head.quat, 0.08, 0.055, 0.18);
      gl.uniform1i(this.pbrU.uInstanced, 0);
      gl.uniformMatrix4fv(this.pbrU.uModel, false, this.tmpMat);
      gl.uniform4f(this.pbrU.uColor, 0.14, 0.20, 0.28, 1);
      gl.uniform4f(this.pbrU.uParams, 0.18, 0.75, 4, 0);
      gl.bindVertexArray(this.boxBatch.mesh.vao);
      gl.drawElements(gl.TRIANGLES, this.boxBatch.mesh.count, this.boxBatch.mesh.indexType, 0);
    }

    // 3c. Translucent glass pass (Scene 6 thin wall & Scene 8 frosted glass bowl)
    if (glassBodies.length > 0 || this.bowlMesh) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.glassProg);
      gl.uniformMatrix4fv(this.glassU.uVP, false, camera.vp);
      gl.uniform3f(this.glassU.uCamPos, camera.pos.x, camera.pos.y, camera.pos.z);

      for (const gb of glassBodies) {
        qPosScaleToMat4(this.tmpMat, gb.pos, gb.quat, gb.shape.hx * 2, gb.shape.hy * 2, gb.shape.hz * 2);
        gl.uniformMatrix4fv(this.glassU.uModel, false, this.tmpMat);
        gl.uniform4f(this.glassU.uGlassColor, gb.color[0], gb.color[1], gb.color[2], gb.color[3]);
        gl.uniform1i(this.glassU.uTargetPattern, scene.id === 6 ? 1 : 0);
        gl.bindVertexArray(this.boxBatch.mesh.vao);
        gl.drawElements(gl.TRIANGLES, this.boxBatch.mesh.count, this.boxBatch.mesh.indexType, 0);
      }

      if (this.bowlMesh) {
        gl.uniformMatrix4fv(this.glassU.uModel, false, this.idMat);
        gl.uniform4f(this.glassU.uGlassColor, 0.76, 0.86, 0.94, 0.24);
        gl.uniform1i(this.glassU.uTargetPattern, 0);
        gl.bindVertexArray(this.bowlMesh.vao);
        gl.drawElements(gl.TRIANGLES, this.bowlMesh.count, this.bowlMesh.indexType, 0);
      }

      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 4. Crisp lines & points pass (cables, tracers, impact rings, T-handle trails & vectors, debug overlay!)
    this.lineCount = 0;
    this.ptCount = 0;

    // Scene 4 suspension bridge catenary cables & hangers
    if (scene.cableMeta) {
      for (const cm of scene.cableMeta) {
        const pts = [cm.leftTop, ...cm.points, cm.rightTop];
        for (let i = 0; i + 1 < pts.length; i++) {
          this._addLine(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, 0.16, 0.20, 0.26, 0.95);
        }
      }
      if (scene.bridgeJoints) {
        for (const j of scene.bridgeJoints) {
          if (j.kind === 'distance') {
            j.bodyA.localToWorld(j.wa, j.localAnchorA);
            j.bodyB.localToWorld(j.wb, j.localAnchorB);
            const tight = j.separation > 0.008;
            this._addLine(
              j.wa.x, j.wa.y, j.wa.z, j.wb.x, j.wb.y, j.wb.z,
              tight ? 0.95 : 0.30, tight ? 0.22 : 0.36, tight ? 0.20 : 0.44, 0.82,
            );
          }
        }
      }
    }

    // Scene 6 bullet tracer trails & impact ring dots on front face of 4cm glass wall
    if (scene.id === 6 && scene.bullets) {
      for (let i = 0; i < scene.bullets.length; i++) {
        const b = scene.bullets[i];
        const spd = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
        if (spd > 15) {
          const tailLen = Math.min(2.4, spd * 0.011);
          const nx = b.vel.x / spd, ny = b.vel.y / spd, nz = b.vel.z / spd;
          this._addLine(
            b.pos.x, b.pos.y, b.pos.z,
            b.pos.x - nx * tailLen, b.pos.y - ny * tailLen, b.pos.z - nz * tailLen,
            1.0, 0.82, 0.34, 0.88,
          );
        }
      }
      if (scene.impactMarks) {
        for (let i = 0; i < scene.impactMarks.length; i++) {
          const m = scene.impactMarks[i];
          const fade = Math.max(0.25, 1 - m.age * 0.25);
          this._addPoint(m.x - 0.025, m.y, m.z, 0.25, 0.92, 1.0, fade);
        }
      }
    }

    // Scene 7 T-Handle luminous figure-8 trails + L (cyan) and ω (amber) vectors
    if (scene.id === 7 && scene.handle) {
      const tr = scene.trail || [];
      for (let i = 1; i < tr.length; i++) {
        const a = (i / tr.length) * 0.9;
        this._addLine(tr[i - 1].x, tr[i - 1].y, tr[i - 1].z, tr[i].x, tr[i].y, tr[i].z, 1.0, 0.78, 0.24, a);
      }
      const tr2 = scene.trail2 || [];
      for (let i = 1; i < tr2.length; i++) {
        const a = (i / tr2.length) * 0.65;
        this._addLine(tr2[i - 1].x, tr2[i - 1].y, tr2[i - 1].z, tr2[i].x, tr2[i].y, tr2[i].z, 1.0, 0.42, 0.30, a);
      }
      // Conserved angular momentum vector L (cyan)
      const L0 = scene.L0;
      const lm = Math.hypot(L0.x, L0.y, L0.z) || 1;
      this._addLine(0, 0, 0, (L0.x / lm) * 1.9, (L0.y / lm) * 1.9, (L0.z / lm) * 1.9, 0.20, 0.90, 1.0, 0.95);
      // Instantaneous omega vector (emerald-amber)
      const w = scene.handle.angVel;
      const wm = Math.hypot(w.x, w.y, w.z) || 1;
      this._addLine(0, 0, 0, (w.x / wm) * 1.65, (w.y / wm) * 1.65, (w.z / wm) * 1.65, 1.0, 0.56, 0.16, 0.95);
    }

    // Debug overlay: contact points + normals
    if (opts.showContacts) {
      const cap = Math.min(world.manifolds.length, 450);
      for (let i = 0; i < cap; i++) {
        const m = world.manifolds[i];
        const nx = m.nx, ny = m.ny, nz = m.nz;
        for (let ci = 0; ci < m.count; ci++) {
          const p = m.points[ci];
          this._addPoint(p.x, p.y, p.z, 1.0, 0.42, 0.12, 0.95);
          if (opts.showNormals) {
            const len = Math.min(0.85, 0.22 + p.normalImpulse * 0.08);
            this._addLine(p.x, p.y, p.z, p.x + nx * len, p.y + ny * len, p.z + nz * len, 0.08, 0.85, 0.72, 0.92);
          }
        }
      }
    }

    // Debug overlay: joints (green dot if < 1cm, red if >= 1cm!)
    if (opts.showJoints && world.joints.length > 0) {
      for (const j of world.joints) {
        j.bodyA.localToWorld(j.wa, j.localAnchorA);
        j.bodyB.localToWorld(j.wb, j.localAnchorB);
        const bad = j.separation >= 0.01;
        this._addPoint(j.wa.x, j.wa.y, j.wa.z, bad ? 1.0 : 0.18, bad ? 0.18 : 0.88, bad ? 0.20 : 0.48, 0.92);
        if (j.kind !== 'distance') {
          this._addLine(j.wa.x, j.wa.y, j.wa.z, j.wb.x, j.wb.y, j.wb.z, bad ? 1.0 : 0.92, bad ? 0.1 : 0.3, bad ? 0.1 : 0.85, 0.95);
        }
      }
    }

    // Mouse grab spring line
    if (opts.grabLine) {
      const g = opts.grabLine;
      this._addLine(g.a.x, g.a.y, g.a.z, g.b.x, g.b.y, g.b.z, 1.0, 0.48, 0.12, 0.95);
      this._addPoint(g.a.x, g.a.y, g.a.z, 1.0, 0.48, 0.12, 1.0);
      this._addPoint(g.b.x, g.b.y, g.b.z, 1.0, 0.88, 0.35, 1.0);
    }

    // Draw accumulated lines & points on top cleanly
    if (this.lineCount > 0 || this.ptCount > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(this.lineU.uVP, false, camera.vp);

      if (this.lineCount > 0) {
        gl.uniform1i(this.lineU.uIsPoint, 0);
        gl.bindVertexArray(this.lineVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.linePos.subarray(0, this.lineCount * 3));
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lineCol.subarray(0, this.lineCount * 4));
        gl.drawArrays(gl.LINES, 0, this.lineCount);
      }

      if (this.ptCount > 0) {
        if (opts.showContacts) gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(this.lineU.uIsPoint, 1);
        gl.uniform1f(this.lineU.uPointSize, 8.5);
        gl.bindVertexArray(this.ptVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ptPosBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ptPos.subarray(0, this.ptCount * 3));
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ptColBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ptCol.subarray(0, this.ptCount * 4));
        gl.drawArrays(gl.POINTS, 0, this.ptCount);
        if (opts.showContacts) gl.enable(gl.DEPTH_TEST);
      }
      gl.disable(gl.BLEND);
    }

    void BODY_DYNAMIC;
  }
}
