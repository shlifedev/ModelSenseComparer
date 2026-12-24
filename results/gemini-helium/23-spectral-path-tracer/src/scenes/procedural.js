// Procedural 131,072-triangle sculptural centerpiece:
// A closed manifold twisted fluted (2, 3) trefoil torus-knot sculpture with
// harmonic spiral ridges & smooth holonomy-corrected Bishop frame normals,
// mounted cleanly on a dark honed circular museum plinth.

import { v3, v3Add, v3Sub, v3Scale, v3Cross, v3Dot, v3Norm } from '../math/vec.js';
import { buildBVH } from '../math/bvh.js';

function knotCenter(u) {
  // Balanced sculptural trefoil (p=2, q=3) with elevated arches
  const R = 0.72;
  const rWave = 0.31;
  const rY = 0.36;
  const c2 = Math.cos(2.0 * u), s2 = Math.sin(2.0 * u);
  const c3 = Math.cos(3.0 * u), s3 = Math.sin(3.0 * u);
  return v3(
    (R + rWave * c3) * c2,
    rY * s3,
    (R + rWave * c3) * s2
  );
}

function knotTangent(u) {
  const eps = 1e-5;
  return v3Norm(v3Sub(knotCenter(u + eps), knotCenter(u - eps)));
}

// Compute sculpted cross-section radius modulation (real high-density geometry, zero fake bump!)
function fluteRadius(u, v) {
  const r0 = 0.165;
  // Smooth tapering swell along the three lobes
  const lobe = 1.0 + 0.11 * Math.cos(3.0 * u);
  // Crisp helical primary flutes (12 around circumference, spiraling smoothly 3x around loop)
  const flute1 = 0.145 * Math.cos(12.0 * v + 6.0 * u);
  // Sharp secondary chisel ribs
  const flute2 = 0.048 * Math.cos(24.0 * v + 12.0 * u + 0.4);
  // Delicate axial wave ripple along arc length
  const ripple = 0.032 * Math.cos(36.0 * u - 6.0 * v);
  // Subtle micro-beading catching studio rim lights
  const micro = 0.014 * Math.sin(48.0 * v - 18.0 * u);
  return r0 * lobe * (1.0 + flute1 + flute2 + ripple + micro);
}

/**
 * Generate the closed high-resolution procedural torus-knot sculpture (>100K triangles).
 * @param {object} opts
 * @returns mesh object with BVH & GPU-ready ordered indices
 */
export function createProceduralSculpture({
  uSegs = 512,   // 512 * 128 * 2 = 131,072 triangles!
  vSegs = 128,
  plinthTopY = 0.0,
  scale = 1.0,
} = {}) {
  // Build closed Bishop (parallel-transport) frame along u ∈ [0, 2π]
  const centers = new Array(uSegs);
  const tangents = new Array(uSegs);
  const normalsF = new Array(uSegs);
  const binormalsF = new Array(uSegs);

  for (let i = 0; i < uSegs; i++) {
    const u = (i / uSegs) * Math.PI * 2.0;
    centers[i] = knotCenter(u);
    tangents[i] = knotTangent(u);
  }

  // Initial orthogonal frame at i = 0
  const t0 = tangents[0];
  let nCur = v3Norm(v3Cross(t0, Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  normalsF[0] = nCur;
  binormalsF[0] = v3Norm(v3Cross(t0, nCur));

  for (let i = 1; i <= uSegs; i++) {
    const prevT = tangents[i - 1];
    const currT = tangents[i % uSegs];
    const axis = v3Cross(prevT, currT);
    const axisLen = Math.hypot(axis[0], axis[1], axis[2]);
    let nextN = nCur;
    if (axisLen > 1e-8) {
      const k = v3Scale(axis, 1.0 / axisLen);
      const cosA = Math.max(-1, Math.min(1, v3Dot(prevT, currT)));
      const sinA = axisLen;
      // Rodrigues' rotation formula
      const kCrossN = v3Cross(k, nCur);
      const kDotN = v3Dot(k, nCur);
      nextN = [
        nCur[0] * cosA + kCrossN[0] * sinA + k[0] * kDotN * (1 - cosA),
        nCur[1] * cosA + kCrossN[1] * sinA + k[1] * kDotN * (1 - cosA),
        nCur[2] * cosA + kCrossN[2] * sinA + k[2] * kDotN * (1 - cosA),
      ];
    }
    // Re-orthogonalize against currT
    const proj = v3Dot(nextN, currT);
    nextN = v3Norm(v3Sub(nextN, v3Scale(currT, proj)));
    nCur = nextN;
    if (i < uSegs) {
      normalsF[i] = nextN;
      binormalsF[i] = v3Norm(v3Cross(currT, nextN));
    }
  }

  // Measure holonomy twist mismatch between transported frame at u=2π and starting frame at u=0
  const dotEnd = Math.max(-1, Math.min(1, v3Dot(nCur, normalsF[0])));
  const sinEnd = v3Dot(v3Cross(normalsF[0], nCur), tangents[0]);
  const twistErr = Math.atan2(sinEnd, dotEnd);
  // Adjust twist by an exact integer multiple of 2π/12 if desired; distributing -twistErr seals seam seamlessly
  const untwist = -twistErr;

  const vertCount = uSegs * vSegs;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);

  // Tilt slightly upright like a poised museum sculpture
  const tiltX = 0.42;
  const cX = Math.cos(tiltX), sX = Math.sin(tiltX);
  const rotTilt = (p) => [p[0], cX * p[1] - sX * p[2], sX * p[1] + cX * p[2]];

  let minY = Infinity;
  for (let i = 0; i < uSegs; i++) {
    const u = (i / uSegs) * Math.PI * 2.0;
    const phiTwist = untwist * (i / uSegs);
    const ct = Math.cos(phiTwist), st = Math.sin(phiTwist);
    const N0 = normalsF[i], B0 = binormalsF[i];
    const N = [
      N0[0] * ct + B0[0] * st,
      N0[1] * ct + B0[1] * st,
      N0[2] * ct + B0[2] * st,
    ];
    const B = [
      -N0[0] * st + B0[0] * ct,
      -N0[1] * st + B0[1] * ct,
      -N0[2] * st + B0[2] * ct,
    ];
    const C = centers[i];

    for (let j = 0; j < vSegs; j++) {
      const v = (j / vSegs) * Math.PI * 2.0;
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = fluteRadius(u, v);
      const p = v3Add(C, v3Add(v3Scale(N, r * cv), v3Scale(B, r * sv)));
      const q = rotTilt(p);
      const idx = (i * vSegs + j) * 3;
      positions[idx] = q[0] * scale;
      positions[idx + 1] = q[1] * scale;
      positions[idx + 2] = q[2] * scale;
      if (positions[idx + 1] < minY) minY = positions[idx + 1];
    }
  }

  // Seat sculpture gently on plinth top (tiny 0.002 lift keeps shadows razor-crisp)
  const shiftY = plinthTopY + 0.002 - minY;
  for (let k = 1; k < positions.length; k += 3) {
    positions[k] += shiftY;
  }

  // Generate closed seam-free triangle indices
  const triCount = uSegs * vSegs * 2;
  const indices = new Uint32Array(triCount * 3);
  let ptr = 0;
  for (let i = 0; i < uSegs; i++) {
    const ni = (i + 1) % uSegs;
    for (let j = 0; j < vSegs; j++) {
      const nj = (j + 1) % vSegs;
      const a = i * vSegs + j;
      const b = ni * vSegs + j;
      const c = ni * vSegs + nj;
      const d = i * vSegs + nj;

      // Outward CCW winding
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;

      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  // Accumulate area-weighted smooth vertex normals (automatically exact across seams!)
  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];
    const a0 = i0 * 3, a1 = i1 * 3, a2 = i2 * 3;
    const e1x = positions[a1] - positions[a0];
    const e1y = positions[a1 + 1] - positions[a0 + 1];
    const e1z = positions[a1 + 2] - positions[a0 + 2];
    const e2x = positions[a2] - positions[a0];
    const e2y = positions[a2 + 1] - positions[a0 + 1];
    const e2z = positions[a2 + 2] - positions[a0 + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;

    normals[a0] += nx; normals[a0 + 1] += ny; normals[a0 + 2] += nz;
    normals[a1] += nx; normals[a1 + 1] += ny; normals[a1 + 2] += nz;
    normals[a2] += nx; normals[a2 + 1] += ny; normals[a2 + 2] += nz;
  }

  for (let k = 0; k < vertCount; k++) {
    const o = k * 3;
    const len = Math.hypot(normals[o], normals[o + 1], normals[o + 2]) || 1.0;
    normals[o] /= len;
    normals[o + 1] /= len;
    normals[o + 2] /= len;
  }

  // Verify outward winding using vertex normal dot outward tube direction at vertex 0
  const checkN = [normals[0], normals[1], normals[2]];
  const c0 = rotTilt(centers[0]);
  const out0 = [positions[0] - c0[0] * scale, positions[1] - (c0[1] * scale + shiftY), positions[2] - c0[2] * scale];
  if (v3Dot(checkN, out0) < 0) {
    // Flip winding and normals so mesh is guaranteed outward CCW
    for (let t = 0; t < triCount; t++) {
      const tmp = indices[t * 3 + 1];
      indices[t * 3 + 1] = indices[t * 3 + 2];
      indices[t * 3 + 2] = tmp;
    }
    for (let k = 0; k < normals.length; k++) normals[k] = -normals[k];
  }

  // Build custom binned-SAH BVH
  const tStart = performance.now ? performance.now() : Date.now();
  const bvh = buildBVH(positions, indices);
  const buildMs = (performance.now ? performance.now() : Date.now()) - tStart;

  // Reorder triangle index buffer by BVH leaf order for contiguous GPU texture reads
  const orderedIndices = new Uint32Array(triCount * 3);
  const matIds = new Uint32Array(triCount);
  for (let i = 0; i < triCount; i++) {
    const origT = bvh.triOrder[i];
    orderedIndices[i * 3] = indices[origT * 3];
    orderedIndices[i * 3 + 1] = indices[origT * 3 + 1];
    orderedIndices[i * 3 + 2] = indices[origT * 3 + 2];
    matIds[i] = 0;
  }

  const bMin = bvh.bounds.min, bMax = bvh.bounds.max;
  const center = [
    0.5 * (bMin[0] + bMax[0]),
    0.5 * (bMin[1] + bMax[1]),
    0.5 * (bMin[2] + bMax[2]),
  ];

  return {
    name: 'Sculptural Fluted Trefoil Knot',
    positions,
    normals,
    indices: orderedIndices,
    matIds,
    bvh,
    bvhBuildMs: buildMs,
    triCount,
    vertCount,
    center,
    bounds: bvh.bounds,
  };
}
