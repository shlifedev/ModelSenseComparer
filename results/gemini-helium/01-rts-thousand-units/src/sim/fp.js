// Fixed-point integer math (Q10: 1024 = 1 tile).
// Zero floating point, zero Math.sin/cos/atan/sqrt/random, zero wall-clock calls.

export const FP = 1024;
export const FP_SHIFT = 10;
export const FP_HALF = 512;

export const SIN_LUT = new Int16Array([
  0,25,50,75,100,125,150,175,200,224,249,273,297,321,345,369,
  392,415,438,460,483,505,526,548,569,590,610,630,650,669,688,706,
  724,742,759,775,792,807,822,837,851,865,878,891,903,915,926,936,
  946,955,964,972,980,987,993,999,1004,1009,1013,1016,1019,1021,1023,1024,
  1024,1024,1023,1021,1019,1016,1013,1009,1004,999,993,987,980,972,964,955,
  946,936,926,915,903,891,878,865,851,837,822,807,792,775,759,742,
  724,706,688,669,650,630,610,590,569,548,526,505,483,460,438,415,
  392,369,345,321,297,273,249,224,200,175,150,125,100,75,50,25,
  0,-25,-50,-75,-100,-125,-150,-175,-200,-224,-249,-273,-297,-321,-345,-369,
  -392,-415,-438,-460,-483,-505,-526,-548,-569,-590,-610,-630,-650,-669,-688,-706,
  -724,-742,-759,-775,-792,-807,-822,-837,-851,-865,-878,-891,-903,-915,-926,-936,
  -946,-955,-964,-972,-980,-987,-993,-999,-1004,-1009,-1013,-1016,-1019,-1021,-1023,-1024,
  -1024,-1024,-1023,-1021,-1019,-1016,-1013,-1009,-1004,-999,-993,-987,-980,-972,-964,-955,
  -946,-936,-926,-915,-903,-891,-878,-865,-851,-837,-822,-807,-792,-775,-759,-742,
  -724,-706,-688,-669,-650,-630,-610,-590,-569,-548,-526,-505,-483,-460,-438,-415,
  -392,-369,-345,-321,-297,-273,-249,-224,-200,-175,-150,-125,-100,-75,-50,-25
]);

export const COS_LUT = new Int16Array([
  1024,1024,1023,1021,1019,1016,1013,1009,1004,999,993,987,980,972,964,955,
  946,936,926,915,903,891,878,865,851,837,822,807,792,775,759,742,
  724,706,688,669,650,630,610,590,569,548,526,505,483,460,438,415,
  392,369,345,321,297,273,249,224,200,175,150,125,100,75,50,25,
  0,-25,-50,-75,-100,-125,-150,-175,-200,-224,-249,-273,-297,-321,-345,-369,
  -392,-415,-438,-460,-483,-505,-526,-548,-569,-590,-610,-630,-650,-669,-688,-706,
  -724,-742,-759,-775,-792,-807,-822,-837,-851,-865,-878,-891,-903,-915,-926,-936,
  -946,-955,-964,-972,-980,-987,-993,-999,-1004,-1009,-1013,-1016,-1019,-1021,-1023,-1024,
  -1024,-1024,-1023,-1021,-1019,-1016,-1013,-1009,-1004,-999,-993,-987,-980,-972,-964,-955,
  -946,-936,-926,-915,-903,-891,-878,-865,-851,-837,-822,-807,-792,-775,-759,-742,
  -724,-706,-688,-669,-650,-630,-610,-590,-569,-548,-526,-505,-483,-460,-438,-415,
  -392,-369,-345,-321,-297,-273,-249,-224,-200,-175,-150,-125,-100,-75,-50,-25,
  0,25,50,75,100,125,150,175,200,224,249,273,297,321,345,369,
  392,415,438,460,483,505,526,548,569,590,610,630,650,669,688,706,
  724,742,759,775,792,807,822,837,851,865,878,891,903,915,926,936,
  946,955,964,972,980,987,993,999,1004,1009,1013,1016,1019,1021,1023,1024
]);

const ATAN_LUT = new Uint8Array([
  0,1,1,2,3,3,4,4,5,6,6,7,8,8,9,9,10,11,11,12,12,13,13,14,15,15,16,16,17,17,18,18,
  19,19,20,20,21,21,22,22,23,23,24,24,25,25,25,26,26,27,27,27,28,28,29,29,29,30,30,30,31,31,31,32,32
]);

export function iabs(a) {
  return a < 0 ? -a : a;
}

export function imin(a, b) {
  return a < b ? a : b;
}

export function imax(a, b) {
  return a > b ? a : b;
}

export function iclamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

// Truncated integer division for safe signed integers.
export function idiv(a, b) {
  return (a / b) | 0;
}

export function fpMul(a, b) {
  return Math.imul(a, b) >> FP_SHIFT;
}

// Exact integer floor(sqrt(n)) for non-negative integers up to 2^50 (safe integer arithmetic only).
export function isqrt(n) {
  if (n <= 0) return 0;
  if (n === 1) return 1;
  // Initial guess via bit length (pure integer shifts)
  let x = n;
  let c = 0;
  if (x <= 0x7fffffff) {
    let rem = x | 0;
    let res = 0;
    let bit = 1 << 30;
    while (bit > rem) bit >>= 2;
    while (bit !== 0) {
      if (rem >= res + bit) {
        rem -= res + bit;
        res = (res >> 1) + bit;
      } else {
        res >>= 1;
      }
      bit >>= 2;
    }
    return res;
  }
  // Larger safe integer path (for map-wide distances up to ~3.5e10)
  // Compute high bit using integer division by 4
  let bit = 1;
  while (bit * 4 <= x) bit *= 4;
  let res = 0;
  while (bit >= 1) {
    const t = res + bit;
    if (x >= t) {
      x -= t;
      res = res / 2 + bit;
    } else {
      res = res / 2;
    }
    bit = bit / 4;
  }
  c = res | 0;
  return c;
}

// Integer hypot for world coordinates (exact up to full map width 131072).
export function ihypot(dx, dy) {
  const ax = dx < 0 ? -dx : dx;
  const ay = dy < 0 ? -dy : dy;
  if (ax === 0) return ay;
  if (ay === 0) return ax;
  // Fast safe path when both fit in 15 bits (exact 32-bit isqrt)
  if (ax < 32768 && ay < 32768) {
    return isqrt(Math.imul(ax, ax) + Math.imul(ay, ay));
  }
  return isqrt(ax * ax + ay * ay);
}

// Integer squared distance shifted down by 4 bits per axis to stay inside 32-bit signed int
// for all coordinates inside 128x128 FP map (131072 >> 4 = 8192; 2 * 8192^2 = 134M << 2^31).
export function distSqCoarse(dx, dy) {
  const sx = dx >> 4;
  const sy = dy >> 4;
  return Math.imul(sx, sx) + Math.imul(sy, sy);
}

// Exact squared distance (safe integer up to 2^52)
export function distSqExact(dx, dy) {
  return dx * dx + dy * dy;
}

// Returns binary angle 0..255 (0=+X, 64=+Y, 128=-X, 192=-Y) using pure integer math.
export function atan2Int(dy, dx) {
  if (dx === 0 && dy === 0) return 0;
  const ax = dx < 0 ? -dx : dx;
  const ay = dy < 0 ? -dy : dy;
  let ang;
  if (ax >= ay) {
    const idx = ((ay * 64) / ax) | 0;
    ang = ATAN_LUT[idx > 64 ? 64 : idx];
  } else {
    const idx = ((ax * 64) / ay) | 0;
    ang = 64 - ATAN_LUT[idx > 64 ? 64 : idx];
  }
  if (dx < 0) {
    ang = dy < 0 ? 128 + ang : 128 - ang;
  } else if (dy < 0) {
    ang = 256 - ang;
  }
  return ang & 255;
}

// Shortest signed difference b - a in [-128, 127].
export function angleDiff(a, b) {
  let d = (b - a) & 255;
  if (d >= 128) d -= 256;
  return d;
}

export function sinInt(ang) {
  return SIN_LUT[ang & 255];
}

export function cosInt(ang) {
  return COS_LUT[ang & 255];
}

// Deterministic 32-bit PRNG (xorshift32), stored as unsigned/signed int32.
export class DetRng {
  constructor(seed) {
    this.state = (seed | 0) || 0x6d2b79f5;
  }

  nextU32() {
    let x = this.state | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x | 0;
    return x >>> 0;
  }

  // Returns integer in [0, bound)
  nextInt(bound) {
    if (bound <= 1) return 0;
    return (this.nextU32() % (bound | 0)) | 0;
  }
}

// 64-bit split FNV-1a streaming hasher (two independent 32-bit lanes, pure Math.imul).
export class Hash64 {
  constructor() {
    this.h1 = 0x811c9dc5 | 0;
    this.h2 = 0x01000193 ^ 0x9e3779b9;
  }

  reset() {
    this.h1 = 0x811c9dc5 | 0;
    this.h2 = 0x01000193 ^ 0x9e3779b9;
  }

  mix(v) {
    const x = v | 0;
    let a = this.h1;
    a ^= x;
    a = Math.imul(a, 0x01000193);
    this.h1 = a;

    let b = this.h2;
    b ^= (x ^ (a >>> 11));
    b = Math.imul(b, 0x85ebca6b);
    this.h2 = b;
  }

  hex() {
    const p1 = (this.h1 >>> 0).toString(16).padStart(8, '0');
    const p2 = (this.h2 >>> 0).toString(16).padStart(8, '0');
    return p1 + p2;
  }
}
