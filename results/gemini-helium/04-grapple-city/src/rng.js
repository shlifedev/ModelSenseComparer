// Deterministic PRNG and zero-allocation math helpers

export function createRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Frame-rate independent exponential smoothing
export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function vecLen(x, y, z) {
  return Math.hypot(x, y, z);
}

export function vecLenSq(x, y, z) {
  return x * x + y * y + z * z;
}

export function wrapAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function dampAngle(current, target, lambda, dt) {
  return current + wrapAngle(target - current) * (1 - Math.exp(-lambda * dt));
}

export function distToAABB(px, py, pz, b) {
  const cx = clamp(px, b.minX, b.maxX);
  const cy = clamp(py, b.minY, b.maxY);
  const cz = clamp(pz, b.minZ, b.maxZ);
  return Math.hypot(px - cx, py - cy, pz - cz);
}

export function closestPointOnAABB(px, py, pz, b, out) {
  const cx = clamp(px, b.minX, b.maxX);
  const cy = clamp(py, b.minY, b.maxY);
  const cz = clamp(pz, b.minZ, b.maxZ);
  // If point is strictly inside, push out to nearest face
  if (px > b.minX && px < b.maxX && py > b.minY && py < b.maxY && pz > b.minZ && pz < b.maxZ) {
    const dx0 = px - b.minX;
    const dx1 = b.maxX - px;
    const dy0 = py - b.minY;
    const dy1 = b.maxY - py;
    const dz0 = pz - b.minZ;
    const dz1 = b.maxZ - pz;
    const m = Math.min(dx0, dx1, dy0, dy1, dz0, dz1);
    if (m === dx0) { out.x = b.minX; out.y = py; out.z = pz; }
    else if (m === dx1) { out.x = b.maxX; out.y = py; out.z = pz; }
    else if (m === dy0) { out.x = px; out.y = b.minY; out.z = pz; }
    else if (m === dy1) { out.x = px; out.y = b.maxY; out.z = pz; }
    else if (m === dz0) { out.x = px; out.y = py; out.z = b.minZ; }
    else { out.x = px; out.y = py; out.z = b.maxZ; }
    return out;
  }
  out.x = cx;
  out.y = cy;
  out.z = cz;
  return out;
}

// Ray-AABB slab intersection returning entry t in [0, maxDist] or -1
export function rayIntersectAABB(ox, oy, oz, dx, dy, dz, maxDist, b, outNormal) {
  let tmin = 0;
  let tmax = maxDist;
  let hitAxis = -1;
  let hitSign = 0;

  // X slab
  if (Math.abs(dx) < 1e-10) {
    if (ox < b.minX || ox > b.maxX) return -1;
  } else {
    const inv = 1 / dx;
    let t1 = (b.minX - ox) * inv;
    let t2 = (b.maxX - ox) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = 0; hitSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }

  // Y slab
  if (Math.abs(dy) < 1e-10) {
    if (oy < b.minY || oy > b.maxY) return -1;
  } else {
    const inv = 1 / dy;
    let t1 = (b.minY - oy) * inv;
    let t2 = (b.maxY - oy) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = 1; hitSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }

  // Z slab
  if (Math.abs(dz) < 1e-10) {
    if (oz < b.minZ || oz > b.maxZ) return -1;
  } else {
    const inv = 1 / dz;
    let t1 = (b.minZ - oz) * inv;
    let t2 = (b.maxZ - oz) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = 2; hitSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }

  if (hitAxis === -1) return -1; // started inside box
  if (outNormal) {
    outNormal.x = hitAxis === 0 ? hitSign : 0;
    outNormal.y = hitAxis === 1 ? hitSign : 0;
    outNormal.z = hitAxis === 2 ? hitSign : 0;
  }
  return tmin;
}

export function pointInAABBStrict(x, y, z, b, eps = 0) {
  return (
    x > b.minX + eps && x < b.maxX - eps &&
    y > b.minY + eps && y < b.maxY - eps &&
    z > b.minZ + eps && z < b.maxZ - eps
  );
}
