// Math, easing, seeded RNG, and fair geometric hitbox utilities

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

function smoothstep(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function easeOutCubic(t) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t) {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t) {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  const d = normAngle(b - a);
  return a + d * t;
}

function dampAngle(a, b, lambda, dt) {
  return lerpAngle(a, b, 1 - Math.exp(-lambda * dt));
}

// Circle vs AABB (centered rect or min/max rect)
function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

// Circle vs Line Segment (capsules / beams / blades)
function distPointToSegmentSq(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    const dx = px - x1;
    const dy = py - y1;
    return dx * dx + dy * dy;
  }
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

function circleIntersectsCapsule(cx, cy, cr, x1, y1, x2, y2, capR) {
  const sumR = cr + capR;
  return distPointToSegmentSq(cx, cy, x1, y1, x2, y2) <= sumR * sumR;
}

// Circle vs Sector / Crescent Arc (sword swings!)
function circleIntersectsArc(cx, cy, cr, ox, oy, radius, centerAngle, halfSpread) {
  const dx = cx - ox;
  const dy = cy - oy;
  const d = Math.hypot(dx, dy);
  if (d > radius + cr) return false;
  if (d <= cr * 1.1) return true;
  const a = Math.atan2(dy, dx);
  const diff = Math.abs(normAngle(a - centerAngle));
  const angPad = Math.atan2(cr, Math.max(d, 1));
  return diff <= halfSpread + angPad;
}

// Mulberry32 deterministic PRNG for reproducible tests & clean procedural visuals
function createRNG(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = {
  clamp,
  lerp,
  damp,
  smoothstep,
  easeOutCubic,
  easeInOutCubic,
  easeOutBack,
  dist,
  normAngle,
  lerpAngle,
  dampAngle,
  circleIntersectsRect,
  distPointToSegmentSq,
  circleIntersectsCapsule,
  circleIntersectsArc,
  createRNG,
};
