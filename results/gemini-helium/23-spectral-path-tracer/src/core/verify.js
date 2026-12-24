// Automated GPU Verification Suite for ?verify=1
// Executes all 4 required checks on the ACTUAL WebGL2 shaders & geometry:
// 1. White Furnace energy conservation (<= 1% error across diffuse, rough metals, rough glass, thin film)
// 2. Cornell Box NEE-only vs BSDF-only vs MIS mean luminance parity (<= 1% error)
// 3. Prism deviation angle at 450nm, 550nm, 650nm vs exact analytic Snell formula (<= 0.05°)
// 4. Custom SAH BVH vs chunked brute-force triangle loop on 10,000 rays over full 131,072-tri mesh!

import {
  composeShader,
  createProgram,
  createFloatTexture,
  createFBO,
  FULLSCREEN_VERT_SRC,
  uploadMeshToGPU,
} from './gl.js';
import { analyticPrismDeviationDeg, GLASS_SELLMEIER } from '../math/spectral.js';
import { makeCameraBasis } from '../math/vec.js';
import { createProceduralSculpture } from '../scenes/procedural.js';

function readFloatBuffer(gl, tex, w, h) {
  const fbo = createFBO(gl, [tex]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  const out = new Float32Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);
  return out;
}

function meanXYZ(buf, w, h, filterFn = null) {
  let sx = 0, sy = 0, sz = 0, count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (filterFn && !filterFn(x, y, buf[i], buf[i + 1], buf[i + 2])) continue;
      sx += buf[i];
      sy += buf[i + 1];
      sz += buf[i + 2];
      count++;
    }
  }
  return count > 0 ? { x: sx / count, y: sy / count, z: sz / count, count } : { x: 0, y: 0, z: 0, count: 0 };
}

function renderDataURLFromXYZ(buf, w, h, exposure = 0.72) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const toSRGB = (c) => {
    const x = Math.max(0, c);
    return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  };
  const aces = (x) => Math.max(0, Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((h - 1 - y) * w + x) * 4;
      const di = (y * w + x) * 4;
      const X = buf[si], Y = buf[si + 1], Z = buf[si + 2];
      let r = (3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z) * exposure;
      let g = (-0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z) * exposure;
      let b = (0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z) * exposure;
      img.data[di] = Math.round(toSRGB(aces(r)) * 255);
      img.data[di + 1] = Math.round(toSRGB(aces(g)) * 255);
      img.data[di + 2] = Math.round(toSRGB(aces(b)) * 255);
      img.data[di + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function yieldTick() {
  return new Promise((resolve) => setTimeout(resolve, 16));
}

export async function runVerificationSuite(renderer, onProgress) {
  const gl = renderer.gl;
  const shaders = renderer.shaders;
  const checks = [];
  const thumbnails = {};
  gl.bindVertexArray(renderer.emptyVao);

  const report = (msg) => {
    if (onProgress) onProgress(msg);
  };

  // Helper to run path tracing accumulation passes into a fresh FBO
  function runPTPasses(prog, w, h, passes, sppPerPass, setupUniforms) {
    const accum = [createFloatTexture(gl, w, h), createFloatTexture(gl, w, h)];
    const g0 = createFloatTexture(gl, w, h);
    const g1 = createFloatTexture(gl, w, h);
    const g2 = createFloatTexture(gl, w, h);
    const fbo = [
      createFBO(gl, [accum[0], g0, g1, g2]),
      createFBO(gl, [accum[1], g0, g1, g2]),
    ];

    gl.useProgram(prog);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, w, h);

    const bindTex = (unit, name, tex) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const loc = gl.getUniformLocation(prog, name);
      if (loc) gl.uniform1i(loc, unit);
    };
    bindTex(0, 'uLutE', renderer.luts.lutE);
    bindTex(1, 'uLutEAvg', renderer.luts.lutEAvg);
    bindTex(8, 'uLutDiel', renderer.luts.lutDiel);
    bindTex(9, 'uLutDielAvg', renderer.luts.lutDielAvg);
    renderer.bindMeshTextures(prog, null);
    gl.uniform2i(gl.getUniformLocation(prog, 'uResolution'), w, h);
    setupUniforms(prog);

    let idx = 0;
    let accumCount = 0;
    for (let p = 0; p < passes; p++) {
      const next = 1 - idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[next]);
      bindTex(7, 'uPrevAccum', accum[idx]);
      gl.uniform1ui(gl.getUniformLocation(prog, 'uFrame'), p + 1);
      gl.uniform1i(gl.getUniformLocation(prog, 'uAccumCount'), accumCount);
      gl.uniform1i(gl.getUniformLocation(prog, 'uSamplesPerFrame'), sppPerPass);
      gl.uniform1i(gl.getUniformLocation(prog, 'uResetAccum'), p === 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      idx = next;
      accumCount += sppPerPass;
    }

    const buf = readFloatBuffer(gl, accum[idx], w, h);
    for (const t of [...accum, g0, g1, g2]) gl.deleteTexture(t);
    for (const f of fbo) gl.deleteFramebuffer(f);
    return buf;
  }

  // ==================== 1. WHITE FURNACE TEST ====================
  report('1/4 화이트 퍼니스 에너지 보존 검증 중...');
  await yieldTick();
  const furnaceProg = createProgram(
    gl,
    FULLSCREEN_VERT_SRC,
    composeShader([shaders.common, shaders.intersect, shaders.pathtrace], { SCENE_ID: 99 }),
    'verify_furnace'
  );

  const furnaceCases = [
    { name: 'Furnace: Diffuse Lambertian (albedo=1)', matType: 0, rough: 1.0, ior: 1.5, filmD: 450, passes: 8, spp: 16 },
    { name: 'Furnace: Rough Metal r=0.10 (Kulla-Conty)', matType: 1, rough: 0.10, ior: 1.5, filmD: 450, passes: 8, spp: 16 },
    { name: 'Furnace: Rough Metal r=0.50 (Kulla-Conty)', matType: 1, rough: 0.50, ior: 1.5, filmD: 450, passes: 8, spp: 16 },
    { name: 'Furnace: Rough Metal r=0.85 (Kulla-Conty)', matType: 1, rough: 0.85, ior: 1.5, filmD: 450, passes: 10, spp: 16 },
    { name: 'Furnace: Rough Metal r=1.00 (Kulla-Conty)', matType: 1, rough: 1.00, ior: 1.5, filmD: 450, passes: 10, spp: 16 },
    { name: 'Furnace: Rough Glass n=1.5 r=0.10', matType: 2, rough: 0.10, ior: 1.5, filmD: 450, passes: 10, spp: 16 },
    { name: 'Furnace: Rough Glass n=1.5 r=0.50', matType: 2, rough: 0.50, ior: 1.5, filmD: 450, passes: 12, spp: 16 },
    { name: 'Furnace: Rough Glass n=1.5 r=0.90', matType: 2, rough: 0.90, ior: 1.5, filmD: 450, passes: 12, spp: 16 },
    { name: 'Furnace: Thin-Film Soap Bubble (d=450nm)', matType: 3, rough: 0.0, ior: 1.34, filmD: 450, passes: 8, spp: 16 },
  ];

  const fw = 32, fh = 32;
  for (const fc of furnaceCases) {
    const buf = runPTPasses(furnaceProg, fw, fh, fc.passes, fc.spp, (prog) => {
      gl.uniform1i(gl.getUniformLocation(prog, 'uMaxBounces'), 48);
      gl.uniform1i(gl.getUniformLocation(prog, 'uFurnaceMatType'), fc.matType);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFurnaceRough'), fc.rough);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFurnaceIOR'), fc.ior);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFurnaceFilmD'), fc.filmD);
      gl.uniform1i(gl.getUniformLocation(prog, 'uSampleMode'), 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'uCornellPureMode'), 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'uCausticEnabled'), 0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uAperture'), 0.0);
    });
    const m = meanXYZ(buf, fw, fh);
    const err = Math.abs(m.y - 1.0);
    checks.push({
      name: fc.name,
      measured: Number(m.y.toFixed(5)),
      expected: 1.0,
      error: `${(err * 100).toFixed(3)}%`,
      tolerance: '≤ 1.00%',
      pass: err <= 0.01,
      details: `XYZ=(${m.x.toFixed(4)}, ${m.y.toFixed(4)}, ${m.z.toFixed(4)}), ${fw}×${fh}×${fc.passes * fc.spp} spp`,
    });
  }
  gl.deleteProgram(furnaceProg);

  // ==================== 2. CORNELL BOX NEE vs BSDF vs MIS ====================
  report('2/4 코넬 박스 NEE / BSDF / MIS 평균 밝기 검증 중...');
  await yieldTick();
  const cProg = renderer.getSceneProgram(1);
  const cw = 96, ch = 96;
  const cCamPos = [0.0, 1.0, 3.65];
  const cCamTarget = [0.0, 0.92, -0.05];
  const cBasis = makeCameraBasis(cCamPos, cCamTarget);
  const cTanHalfFov = Math.tan((38.0 * Math.PI) / 360.0);

  const renderCornellMode = async (mode, passes, spp) => {
    const buf = runPTPasses(cProg, cw, ch, passes, spp, (prog) => {
      gl.uniform1i(gl.getUniformLocation(prog, 'uMaxBounces'), 10);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCamPos'), cCamPos);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCamForward'), cBasis.forward);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCamRight'), cBasis.right);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCamUp'), cBasis.up);
      gl.uniform1f(gl.getUniformLocation(prog, 'uTanHalfFov'), cTanHalfFov);
      gl.uniform1f(gl.getUniformLocation(prog, 'uAperture'), 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFocusDist'), 3.6);
      gl.uniform1f(gl.getUniformLocation(prog, 'uLightIntensity'), 16.0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uLightTempK'), 5200.0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uLightAzimuthDeg'), 0.0);
      gl.uniform1i(gl.getUniformLocation(prog, 'uSampleMode'), mode);
      gl.uniform1i(gl.getUniformLocation(prog, 'uCornellPureMode'), 1);
      gl.uniform1i(gl.getUniformLocation(prog, 'uCausticEnabled'), 0);
    });
    return buf;
  };

  const bufMIS = await renderCornellMode(0, 8, 16);   // 128 spp
  await yieldTick();
  const bufNEE = await renderCornellMode(1, 8, 16);   // 128 spp
  await yieldTick();
  const bufBSDF = await renderCornellMode(2, 24, 16); // 384 spp for tight variance on pure BSDF

  const mMIS = meanXYZ(bufMIS, cw, ch);
  const mNEE = meanXYZ(bufNEE, cw, ch);
  const mBSDF = meanXYZ(bufBSDF, cw, ch);

  thumbnails.cornellMIS = renderDataURLFromXYZ(bufMIS, cw, ch, 0.72);
  thumbnails.cornellNEE = renderDataURLFromXYZ(bufNEE, cw, ch, 0.72);
  thumbnails.cornellBSDF = renderDataURLFromXYZ(bufBSDF, cw, ch, 0.72);

  const errNEE = Math.abs(mNEE.y - mMIS.y) / Math.max(1e-6, mMIS.y);
  const errBSDF = Math.abs(mBSDF.y - mMIS.y) / Math.max(1e-6, mMIS.y);
  const errNB = Math.abs(mNEE.y - mBSDF.y) / Math.max(1e-6, mMIS.y);

  checks.push({
    name: 'Cornell Box: NEE-only vs MIS mean luminance',
    measured: Number(mNEE.y.toFixed(5)),
    expected: Number(mMIS.y.toFixed(5)),
    error: `${(errNEE * 100).toFixed(3)}%`,
    tolerance: '≤ 1.00%',
    pass: errNEE <= 0.01,
    details: `${cw}×${ch} · NEE 128 spp vs MIS 128 spp`,
  });
  checks.push({
    name: 'Cornell Box: BSDF-only vs MIS mean luminance',
    measured: Number(mBSDF.y.toFixed(5)),
    expected: Number(mMIS.y.toFixed(5)),
    error: `${(errBSDF * 100).toFixed(3)}%`,
    tolerance: '≤ 1.00%',
    pass: errBSDF <= 0.01,
    details: `${cw}×${ch} · BSDF 384 spp vs MIS 128 spp`,
  });
  checks.push({
    name: 'Cornell Box: NEE-only vs BSDF-only mean luminance',
    measured: Number(mNEE.y.toFixed(5)),
    expected: Number(mBSDF.y.toFixed(5)),
    error: `${(errNB * 100).toFixed(3)}%`,
    tolerance: '≤ 1.00%',
    pass: errNB <= 0.01,
    details: `Direct cross-check between pure estimators`,
  });

  // ==================== 3. PRISM DEVIATION ANGLES (450, 550, 650 nm) ====================
  report('3/4 프리즘 450/550/650nm 굴절 각도 검증 중...');
  await yieldTick();
  const prismProg = createProgram(
    gl,
    FULLSCREEN_VERT_SRC,
    composeShader([shaders.common, shaders.intersect, shaders.verify], { PRISM_ANGLE_VERIFY: 1 }),
    'verify_prism'
  );
  const pTex = createFloatTexture(gl, 3, 1);
  const pFbo = createFBO(gl, [pTex]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, pFbo);
  gl.viewport(0, 0, 3, 1);
  gl.useProgram(prismProg);
  gl.uniform1i(gl.getUniformLocation(prismProg, 'uGlassType'), 1); // SF11
  gl.uniform1f(gl.getUniformLocation(prismProg, 'uDispersionScale'), 1.0);
  gl.uniform1f(gl.getUniformLocation(prismProg, 'uTheta1Deg'), 63.0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const pBuf = readFloatBuffer(gl, pTex, 3, 1);
  gl.deleteFramebuffer(pFbo);
  gl.deleteTexture(pTex);
  gl.deleteProgram(prismProg);

  const testWls = [450, 550, 650];
  for (let i = 0; i < 3; i++) {
    const wl = testWls[i];
    const measured = pBuf[i * 4];
    const nGpu = pBuf[i * 4 + 1];
    const valid = pBuf[i * 4 + 2] > 0.5;
    const analytic = analyticPrismDeviationDeg(wl, 60.0, 63.0, GLASS_SELLMEIER.SF11);
    const errDeg = Math.abs(measured - analytic.deviationDeg);
    checks.push({
      name: `Prism Deviation (SF11, A=60°, θ₁=63°) @ ${wl} nm`,
      measured: Number(measured.toFixed(5)),
      expected: Number(analytic.deviationDeg.toFixed(5)),
      error: `${errDeg.toFixed(5)}°`,
      tolerance: '≤ 0.05000°',
      pass: valid && errDeg <= 0.05,
      details: `n_gpu=${nGpu.toFixed(6)} vs n_ref=${analytic.n.toFixed(6)}`,
    });
  }

  // ==================== 4. BVH vs BRUTE-FORCE (10,000 RAYS ON FULL 131K MESH!) ====================
  report('4/4 BVH vs 전체 삼각형 검사 (10,000 광선, 131,072 삼각형) 검증 중...');
  await yieldTick();
  if (!renderer.procMesh) {
    renderer.procMesh = createProceduralSculpture();
    renderer.procGPU = uploadMeshToGPU(gl, renderer.procMesh, 2048);
  }
  const meshGPU = renderer.procGPU;
  const bvhProg = createProgram(
    gl,
    FULLSCREEN_VERT_SRC,
    composeShader([shaders.common, shaders.intersect, shaders.verify], { BVH_VERIFY_PASS: 1 }),
    'verify_bvh'
  );

  const rw = 100, rh = 100; // 10,000 rays!
  const bvhTex = createFloatTexture(gl, rw, rh);
  const bfTex = [createFloatTexture(gl, rw, rh), createFloatTexture(gl, rw, rh)];
  const bvhFbo = createFBO(gl, [bvhTex]);
  const bfFbo = [createFBO(gl, [bfTex[0]]), createFBO(gl, [bfTex[1]])];

  gl.useProgram(bvhProg);
  renderer.bindMeshTextures(bvhProg, meshGPU);
  gl.uniform3fv(gl.getUniformLocation(bvhProg, 'uBoundsMin'), meshGPU.bounds.min);
  gl.uniform3fv(gl.getUniformLocation(bvhProg, 'uBoundsMax'), meshGPU.bounds.max);
  gl.viewport(0, 0, rw, rh);

  // BVH pass
  gl.bindFramebuffer(gl.FRAMEBUFFER, bvhFbo);
  gl.uniform1i(gl.getUniformLocation(bvhProg, 'uMode'), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const bvhRes = readFloatBuffer(gl, bvhTex, rw, rh);

  // Chunked brute-force passes over ALL 131,072 triangles!
  const triCount = meshGPU.triCount;
  const chunkSize = 8192;
  let bfIdx = 0;
  for (let start = 0; start < triCount; start += chunkSize) {
    const end = Math.min(triCount, start + chunkSize);
    const next = 1 - bfIdx;
    gl.bindFramebuffer(gl.FRAMEBUFFER, bfFbo[next]);
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, bfTex[bfIdx]);
    gl.uniform1i(gl.getUniformLocation(bvhProg, 'uPrevBF'), 8);
    gl.uniform1i(gl.getUniformLocation(bvhProg, 'uMode'), 1);
    gl.uniform1i(gl.getUniformLocation(bvhProg, 'uTriStart'), start);
    gl.uniform1i(gl.getUniformLocation(bvhProg, 'uTriEnd'), end);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    bfIdx = next;
    if ((start / chunkSize) % 4 === 3) {
      report(`4/4 BVH vs 전체 삼각형 검사 (${Math.min(100, Math.round((end / triCount) * 100))}%)...`);
      await yieldTick();
    }
  }
  const bfRes = readFloatBuffer(gl, bfTex[bfIdx], rw, rh);

  gl.deleteFramebuffer(bvhFbo);
  gl.deleteFramebuffer(bfFbo[0]);
  gl.deleteFramebuffer(bfFbo[1]);
  gl.deleteTexture(bvhTex);
  gl.deleteTexture(bfTex[0]);
  gl.deleteTexture(bfTex[1]);
  gl.deleteProgram(bvhProg);

  let matched = 0;
  let hits = 0;
  let mismatches = 0;
  let maxTDiff = 0;
  const totalRays = rw * rh;
  for (let i = 0; i < totalRays; i++) {
    const o = i * 4;
    const tA = bvhRes[o], idA = Math.round(bvhRes[o + 1]);
    const tB = bfRes[o], idB = Math.round(bfRes[o + 1]);
    const hitA = idA >= 0;
    const hitB = idB >= 0;
    if (hitA) hits++;
    if (hitA !== hitB) {
      mismatches++;
      continue;
    }
    if (!hitA && !hitB) {
      matched++;
      continue;
    }
    const td = Math.abs(tA - tB);
    if (td > maxTDiff) maxTDiff = td;
    // Exact triangle match OR identical hit distance on shared edge tie-break (< 1e-4)
    if (idA === idB || td < 1e-4) {
      matched++;
    } else {
      mismatches++;
    }
  }

  checks.push({
    name: `BVH vs Brute-Force (${totalRays.toLocaleString()} rays, ${triCount.toLocaleString()} tris)`,
    measured: matched,
    expected: totalRays,
    error: `${mismatches} mismatches (max Δt=${maxTDiff.toExponential(2)})`,
    tolerance: '0 mismatches',
    pass: mismatches === 0,
    details: `${hits.toLocaleString()} hits, ${(totalRays - hits).toLocaleString()} misses, BVH depth=${meshGPU.nodeCount > 0 ? renderer.procMesh.bvh.maxDepth : 0}`,
  });

  const allPass = checks.every((c) => c.pass);
  window.__verify = {
    done: true,
    allPass,
    checks: checks.map(({ name, pass, measured, expected, error, tolerance, details }) => ({
      name,
      pass,
      measured,
      expected,
      error,
      tolerance,
      details,
    })),
    thumbnails,
  };
  return window.__verify;
}
