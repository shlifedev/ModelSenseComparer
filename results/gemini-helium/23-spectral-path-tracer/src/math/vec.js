// Minimal 3D vector & matrix math helpers (zero external dependencies)

export function v3(x = 0, y = 0, z = 0) {
  return [x, y, z];
}

export function v3Add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function v3Sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function v3Scale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function v3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function v3Len(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

export function v3Norm(a) {
  const len = Math.hypot(a[0], a[1], a[2]) || 1.0;
  return [a[0] / len, a[1] / len, a[2] / len];
}

export function v3Lerp(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function v3RotX(p, rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]];
}

export function v3RotY(p, rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]];
}

export function v3RotZ(p, rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
}

export function makeCameraBasis(pos, target, up = [0, 1, 0]) {
  const forward = v3Norm(v3Sub(target, pos));
  const right = v3Norm(v3Cross(forward, up));
  const camUp = v3Norm(v3Cross(right, forward));
  return { forward, right, up: camUp };
}

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

// Compute triangle area-weighted face normal (unnormalized)
export function triCross(a, b, c) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
  return [
    aby * acz - abz * acy,
    abz * acx - abx * acz,
    abx * acy - aby * acx,
  ];
}

export function signedVolumeOfMesh(positions, indices) {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return vol / 6.0;
}
