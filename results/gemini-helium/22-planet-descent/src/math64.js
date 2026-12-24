// Double-precision (IEEE-754 Float64) vector/matrix/ray math utilities.
// At R = 6,000,000 m, Float64 gives ~1.3 nm resolution vs Float32's ~0.715 m.

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function v3(x = 0, y = 0, z = 0) {
  return [x, y, z];
}

export function v3Copy(out, a) {
  out[0] = a[0];
  out[1] = a[1];
  out[2] = a[2];
  return out;
}

export function v3Add(out, a, b) {
  out[0] = a[0] + b[0];
  out[1] = a[1] + b[1];
  out[2] = a[2] + b[2];
  return out;
}

export function v3Sub(out, a, b) {
  out[0] = a[0] - b[0];
  out[1] = a[1] - b[1];
  out[2] = a[2] - b[2];
  return out;
}

export function v3Scale(out, a, s) {
  out[0] = a[0] * s;
  out[1] = a[1] * s;
  out[2] = a[2] * s;
  return out;
}

export function v3AddScaled(out, a, b, s) {
  out[0] = a[0] + b[0] * s;
  out[1] = a[1] + b[1] * s;
  out[2] = a[2] + b[2] * s;
  return out;
}

export function v3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(out, a, b) {
  const ax = a[0], ay = a[1], az = a[2];
  const bx = b[0], by = b[1], bz = b[2];
  out[0] = ay * bz - az * by;
  out[1] = az * bx - ax * bz;
  out[2] = ax * by - ay * bx;
  return out;
}

export function v3Len(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

export function v3Dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function v3Normalize(out, a) {
  const len = Math.hypot(a[0], a[1], a[2]);
  if (len > 0) {
    const inv = 1 / len;
    out[0] = a[0] * inv;
    out[1] = a[1] * inv;
    out[2] = a[2] * inv;
  } else {
    out[0] = 0;
    out[1] = 1;
    out[2] = 0;
  }
  return out;
}

export function v3Lerp(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function mix(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function latLonToDir(latDeg, lonDeg, out = [0, 0, 0]) {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cl = Math.cos(lat);
  out[0] = cl * Math.sin(lon);
  out[1] = Math.sin(lat);
  out[2] = cl * Math.cos(lon);
  return out;
}

export function dirToLatLon(dir) {
  const lat = Math.asin(clamp(dir[1], -1, 1)) * RAD2DEG;
  const lon = Math.atan2(dir[0], dir[2]) * RAD2DEG;
  return [lat, lon];
}

// Local East-North-Up orthonormal frame on unit sphere at normal `up`
export function makeTangentFrame(up) {
  const ref = Math.abs(up[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
  const east = v3Normalize([0, 0, 0], v3Cross([0, 0, 0], ref, up));
  const north = v3Normalize([0, 0, 0], v3Cross([0, 0, 0], up, east));
  return { east, north, up: [up[0], up[1], up[2]] };
}

// Build a camera-basis view matrix (rotation only, since camera sits at origin in RTE space).
// right, up, back (= -forward) are unit Float64 vectors.
export function mat4FromBasis(right, up, forward, out = new Float32Array(16)) {
  const bx = -forward[0], by = -forward[1], bz = -forward[2];
  out[0] = right[0]; out[1] = up[0]; out[2] = bx; out[3] = 0;
  out[4] = right[1]; out[5] = up[1]; out[6] = by; out[7] = 0;
  out[8] = right[2]; out[9] = up[2]; out[10] = bz; out[11] = 0;
  out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
  return out;
}

// Standard column-major mat4 inverse for orthonormal + rotation (view inverse = transpose)
export function mat4Transpose3(m, out = new Float32Array(16)) {
  out[0] = m[0]; out[1] = m[4]; out[2] = m[8]; out[3] = 0;
  out[4] = m[1]; out[5] = m[5]; out[6] = m[9]; out[7] = 0;
  out[8] = m[2]; out[9] = m[6]; out[10] = m[10]; out[11] = 0;
  out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
  return out;
}

// Reversed-Z infinite perspective matrix for [0, 1] clip depth (EXT_clip_control ZERO_TO_ONE_EXT).
// Near maps to Z = 1.0, infinity maps to Z = 0.0.
export function mat4PerspectiveReversedZInfinite(fovYRad, aspect, near, out = new Float32Array(16)) {
  const f = 1.0 / Math.tan(fovYRad * 0.5);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = 0.0;
  out[11] = -1.0;
  out[14] = near;
  return out;
}

// Standard perspective matrix for [-1, 1] clip depth (used with logarithmic depth shader fallback).
export function mat4PerspectiveStandard(fovYRad, aspect, near, far, out = new Float32Array(16)) {
  const f = 1.0 / Math.tan(fovYRad * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1.0;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4Mul(out, a, b) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4];
    const b1 = b[i * 4 + 1];
    const b2 = b[i * 4 + 2];
    const b3 = b[i * 4 + 3];
    out[i * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
    out[i * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
    out[i * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
    out[i * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
  }
  return out;
}

// Extract 6 normalized frustum planes (ax + by + cz + d >= 0 is inside) from VP matrix in RTE space.
export function extractFrustumPlanes(vp, useZeroToOne) {
  const planes = new Array(6);
  const make = (a, b, c, d) => {
    const l = Math.hypot(a, b, c);
    return [a / l, b / l, c / l, d / l];
  };
  // Left: row3 + row0
  planes[0] = make(vp[3] + vp[0], vp[7] + vp[4], vp[11] + vp[8], vp[15] + vp[12]);
  // Right: row3 - row0
  planes[1] = make(vp[3] - vp[0], vp[7] - vp[4], vp[11] - vp[8], vp[15] - vp[12]);
  // Bottom: row3 + row1
  planes[2] = make(vp[3] + vp[1], vp[7] + vp[5], vp[11] + vp[9], vp[15] + vp[13]);
  // Top: row3 - row1
  planes[3] = make(vp[3] - vp[1], vp[7] - vp[5], vp[11] - vp[9], vp[15] - vp[13]);
  if (useZeroToOne) {
    // Reversed-Z [0,1]: near is z <= w (row3 - row2 >= 0), far is z >= 0 (row2 >= 0)
    planes[4] = make(vp[3] - vp[2], vp[7] - vp[6], vp[11] - vp[10], vp[15] - vp[14]);
    planes[5] = make(vp[2], vp[6], vp[10], vp[14]);
  } else {
    planes[4] = make(vp[3] + vp[2], vp[7] + vp[6], vp[11] + vp[10], vp[15] + vp[14]);
    planes[5] = make(vp[3] - vp[2], vp[7] - vp[6], vp[11] - vp[10], vp[15] - vp[14]);
  }
  return planes;
}

// Compute exact cancellation-free ray-sphere parameters in Float64 for sphere radius R
// when camera is at altitude h = |camPos| - R (h > 0).
// In GLSL:
//   float c = -dot(uCamUp, rd);
//   if (c >= c0) {
//     float s = sqrt(max(0.0, (c - c0) * (c + c0)));
//     float t = num / (c + s);
//   }
export function computeSphereParams(camRadius, sphereRadius) {
  const h = camRadius - sphereRadius;
  if (h <= 0) {
    // Inside sphere: handle separately via quadratic
    return { inside: true, h, c0: -1, num: 0, rRatio: h / sphereRadius };
  }
  const num = (h * (2 * sphereRadius + h)) / camRadius;
  const c0 = Math.sqrt(h * (2 * sphereRadius + h)) / camRadius;
  return { inside: false, h, c0, num, rRatio: h / sphereRadius };
}

// Rotate unit vector v around unit axis k by angle radians (Rodrigues)
export function rotateAroundAxis(v, k, angle, out = [0, 0, 0]) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const d = v3Dot(k, v);
  const cx = k[1] * v[2] - k[2] * v[1];
  const cy = k[2] * v[0] - k[0] * v[2];
  const cz = k[0] * v[1] - k[1] * v[0];
  out[0] = v[0] * c + cx * s + k[0] * d * (1 - c);
  out[1] = v[1] * c + cy * s + k[1] * d * (1 - c);
  out[2] = v[2] * c + cz * s + k[2] * d * (1 - c);
  return v3Normalize(out, out);
}

// Spherical linear interpolation of unit vectors
export function v3Slerp(out, a, b, t) {
  let d = clamp(v3Dot(a, b), -1, 1);
  if (d > 0.999995) {
    return v3Normalize(out, v3Lerp(out, a, b, t));
  }
  const theta = Math.acos(d) * t;
  const rx = b[0] - a[0] * d;
  const ry = b[1] - a[1] * d;
  const rz = b[2] - a[2] * d;
  const rl = Math.hypot(rx, ry, rz) || 1;
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  out[0] = a[0] * ct + (rx / rl) * st;
  out[1] = a[1] * ct + (ry / rl) * st;
  out[2] = a[2] * ct + (rz / rl) * st;
  return v3Normalize(out, out);
}

// Cube face <-> direction using tangent-space warp for more uniform quadtree patch sizes.
// face: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
// u, v in [-1, 1]
const QUARTER_PI = Math.PI * 0.25;
export function cubeUVToDir(face, u, v, out = [0, 0, 0]) {
  const tu = Math.tan(u * QUARTER_PI);
  const tv = Math.tan(v * QUARTER_PI);
  let x, y, z;
  switch (face) {
    case 0: x = 1; y = tv; z = -tu; break;
    case 1: x = -1; y = tv; z = tu; break;
    case 2: x = tu; y = 1; z = -tv; break;
    case 3: x = tu; y = -1; z = tv; break;
    case 4: x = tu; y = tv; z = 1; break;
    default: x = -tu; y = tv; z = -1; break;
  }
  const inv = 1 / Math.hypot(x, y, z);
  out[0] = x * inv;
  out[1] = y * inv;
  out[2] = z * inv;
  return out;
}

export function dirToCubeUV(dir) {
  const ax = Math.abs(dir[0]);
  const ay = Math.abs(dir[1]);
  const az = Math.abs(dir[2]);
  let face, tu, tv;
  if (ax >= ay && ax >= az) {
    if (dir[0] >= 0) { face = 0; tu = -dir[2] / ax; tv = dir[1] / ax; }
    else { face = 1; tu = dir[2] / ax; tv = dir[1] / ax; }
  } else if (ay >= ax && ay >= az) {
    if (dir[1] >= 0) { face = 2; tu = dir[0] / ay; tv = -dir[2] / ay; }
    else { face = 3; tu = dir[0] / ay; tv = dir[2] / ay; }
  } else {
    if (dir[2] >= 0) { face = 4; tu = dir[0] / az; tv = dir[1] / az; }
    else { face = 5; tu = -dir[0] / az; tv = dir[1] / az; }
  }
  const invQ = 4 / Math.PI;
  return { face, u: Math.atan(tu) * invQ, v: Math.atan(tv) * invQ };
}
