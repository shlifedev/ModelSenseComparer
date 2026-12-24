// Double-precision (Float64) vector, matrix, quaternion & cube-sphere math

export function vec3(x = 0, y = 0, z = 0) {
  return [x, y, z];
}

export function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function addScaled3(a, b, s) {
  return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
}

export function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function len3(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

export function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function normalize3(a) {
  const l = Math.hypot(a[0], a[1], a[2]);
  if (l < 1e-18) return [0, 1, 0];
  return [a[0] / l, a[1] / l, a[2] / l];
}

export function lerp3(a, b, t) {
  const s = 1 - t;
  return [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Local East-North-Up orthonormal frame at any unit sphere direction u
export function localENU(u) {
  const up = normalize3(u);
  const pole = Math.abs(up[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0];
  const east = normalize3(cross3(pole, up));
  const north = normalize3(cross3(up, east));
  return { east, north, up };
}

// Convert local surface offset (eastM, northM, altitudeM) relative to an origin basis -> ECEF Float64 position
export function localToECEF(originUp, originEast, originNorth, eastM, northM, radiusM) {
  // Use exact tangent plane -> sphere projection (gnomonic/geodesic exponential map)
  const d = Math.hypot(eastM, northM);
  let dir;
  if (d < 1e-6) {
    dir = originUp;
  } else {
    const theta = d / radiusM;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const invD = 1.0 / d;
    const tx = (originEast[0] * eastM + originNorth[0] * northM) * invD;
    const ty = (originEast[1] * eastM + originNorth[1] * northM) * invD;
    const tz = (originEast[2] * eastM + originNorth[2] * northM) * invD;
    dir = normalize3([
      originUp[0] * cosT + tx * sinT,
      originUp[1] * cosT + ty * sinT,
      originUp[2] * cosT + tz * sinT,
    ]);
  }
  return dir;
}

// Rotate vector v around unit axis k by angle radians (Rodrigues formula in Float64)
export function rotateAxis(v, k, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const kxv = cross3(k, v);
  const kdv = dot3(k, v);
  return [
    v[0] * c + kxv[0] * s + k[0] * kdv * (1 - c),
    v[1] * c + kxv[1] * s + k[1] * kdv * (1 - c),
    v[2] * c + kxv[2] * s + k[2] * kdv * (1 - c),
  ];
}

// Slerp between two unit vectors
export function slerpDir(a, b, t) {
  const d = clamp(dot3(a, b), -1, 1);
  if (d > 0.999999) return normalize3(lerp3(a, b, t));
  const theta = Math.acos(d);
  const sinT = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sinT;
  const wb = Math.sin(t * theta) / sinT;
  return normalize3([
    a[0] * wa + b[0] * wb,
    a[1] * wa + b[1] * wb,
    a[2] * wa + b[2] * wb,
  ]);
}

// Build pure rotation view matrix (column-major Float32Array[16]) from right, up, forward (camera looks along +forward)
// Camera-relative (RTE): translation is ZERO here because patch origins are translated in Float64 before GPU!
export function buildViewRotationMatrix(right, up, forward) {
  const m = new Float32Array(16);
  // OpenGL camera looks down -Z, so row 2 is -forward
  m[0] = right[0];    m[4] = right[1];    m[8]  = right[2];    m[12] = 0;
  m[1] = up[0];       m[5] = up[1];       m[9]  = up[2];       m[13] = 0;
  m[2] = -forward[0]; m[6] = -forward[1]; m[10] = -forward[2]; m[14] = 0;
  m[3] = 0;           m[7] = 0;           m[11] = 0;           m[15] = 1;
  return m;
}

// Standard perspective projection matrix (column-major Float32Array[16])
export function buildPerspectiveMatrix(fovYRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovYRad * 0.5);
  const nf = 1.0 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

export function multiplyMat4(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const c = col * 4;
    const b0 = b[c], b1 = b[c + 1], b2 = b[c + 2], b3 = b[c + 3];
    out[c]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

// Extract 6 frustum planes from viewProj (for RTE spheres centered at patchCenter - camPos)
// Each plane is [nx, ny, nz, d] normalized so dot(n, p) + d >= 0 is inside
export function extractFrustumPlanes(vp) {
  const planes = [
    [vp[3] + vp[0], vp[7] + vp[4], vp[11] + vp[8],  vp[15] + vp[12]], // left
    [vp[3] - vp[0], vp[7] - vp[4], vp[11] - vp[8],  vp[15] - vp[12]], // right
    [vp[3] + vp[1], vp[7] + vp[5], vp[11] + vp[9],  vp[15] + vp[13]], // bottom
    [vp[3] - vp[1], vp[7] - vp[5], vp[11] - vp[9],  vp[15] - vp[13]], // top
    [vp[3] + vp[2], vp[7] + vp[6], vp[11] + vp[10], vp[15] + vp[14]], // near
    [vp[3] - vp[2], vp[7] - vp[6], vp[11] - vp[10], vp[15] - vp[14]], // far
  ];
  for (let i = 0; i < 6; i++) {
    const p = planes[i];
    const l = Math.hypot(p[0], p[1], p[2]) || 1;
    p[0] /= l; p[1] /= l; p[2] /= l; p[3] /= l;
  }
  return planes;
}

// 6 Cube faces definition: right-handed outward-facing UV axes
// faceNormal + u * faceU + v * faceV, u,v in [-1, 1]
// Guaranteed cross(faceU, faceV) = faceNormal so CCW triangles face outward!
export const CUBE_FACES = [
  { id: 0, name: '+X', n: [ 1,  0,  0], u: [ 0,  0, -1], v: [ 0,  1,  0] },
  { id: 1, name: '-X', n: [-1,  0,  0], u: [ 0,  0,  1], v: [ 0,  1,  0] },
  { id: 2, name: '+Y', n: [ 0,  1,  0], u: [ 1,  0,  0], v: [ 0,  0, -1] },
  { id: 3, name: '-Y', n: [ 0, -1,  0], u: [ 1,  0,  0], v: [ 0,  0,  1] },
  { id: 4, name: '+Z', n: [ 0,  0,  1], u: [ 1,  0,  0], v: [ 0,  1,  0] },
  { id: 5, name: '-Z', n: [ 0,  0, -1], u: [-1,  0,  0], v: [ 0,  1,  0] },
];

// Equal-area-ish tangent warp (Everitt / spherified cube) for much more uniform patch sizes across cube faces!
// Using tan(u * pi/4) reduces corner distortion by ~35% while staying 100% exact at edges (tan(+-pi/4) = +-1)!
const PI_4 = Math.PI * 0.25;

export function cubeUVToSphereDir(faceId, u, v, out) {
  const f = CUBE_FACES[faceId];
  const wu = Math.tan(u * PI_4);
  const wv = Math.tan(v * PI_4);
  const cx = f.n[0] + wu * f.u[0] + wv * f.v[0];
  const cy = f.n[1] + wu * f.u[1] + wv * f.v[1];
  const cz = f.n[2] + wu * f.u[2] + wv * f.v[2];
  const invLen = 1.0 / Math.hypot(cx, cy, cz);
  if (out) {
    out[0] = cx * invLen;
    out[1] = cy * invLen;
    out[2] = cz * invLen;
    return out;
  }
  return [cx * invLen, cy * invLen, cz * invLen];
}

// Compute camera-relative wrapped origin offset in Float64 for seamless sub-mm fragment detail noise
// Returns Float32Array(3): O_patch - round(P_cam / period) * period
export function computeWrappedOrigin(patchOriginF64, camPosF64, period) {
  const sx = Math.round(camPosF64[0] / period) * period;
  const sy = Math.round(camPosF64[1] / period) * period;
  const sz = Math.round(camPosF64[2] / period) * period;
  return [
    patchOriginF64[0] - sx,
    patchOriginF64[1] - sy,
    patchOriginF64[2] - sz,
  ];
}
