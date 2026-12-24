// Strict integer / fixed-point math for deterministic simulation.
// ZERO Math.random, Math.sin, Math.cos, Math.atan2, Math.sqrt, Date, or performance calls.

export const FP_SHIFT = 8;
export const FP_ONE = 256; // 1 << 8
export const FP_HALF = 128;

export const TILE_PX = 32;
export const TILE_FP = TILE_PX << FP_SHIFT; // 8192
export const TILE_FP_HALF = TILE_FP >> 1; // 4096
export const TILE_FP_SHIFT = 13; // 2^13 = 8192

export const ANGLE_BITS = 10;
export const ANGLE_COUNT = 1024; // full circle = 1024 units
export const ANGLE_MASK = 1023;
export const ANGLE_QUARTER = 256;
export const ANGLE_HALF = 512;

// Precomputed exact quarter-wave sine table: round(sin(i * pi / 512) * 16384) for i = 0..256.
// Pure integer constants — zero transcendental runtime calls.
const SIN_Q1 = new Int16Array([
      0,   101,   201,   302,   402,   503,   603,   704,
    804,   904,  1005,  1105,  1205,  1306,  1406,  1506,
   1606,  1706,  1806,  1906,  2006,  2105,  2205,  2305,
   2404,  2504,  2603,  2702,  2801,  2900,  2999,  3098,
   3196,  3295,  3393,  3492,  3590,  3688,  3786,  3883,
   3981,  4078,  4176,  4273,  4370,  4467,  4563,  4660,
   4756,  4852,  4948,  5044,  5139,  5235,  5330,  5425,
   5520,  5614,  5708,  5803,  5897,  5990,  6084,  6177,
   6270,  6363,  6455,  6547,  6639,  6731,  6823,  6914,
   7005,  7096,  7186,  7276,  7366,  7456,  7545,  7635,
   7723,  7812,  7900,  7988,  8076,  8163,  8250,  8337,
   8423,  8509,  8595,  8680,  8765,  8850,  8935,  9019,
   9102,  9186,  9269,  9352,  9434,  9516,  9598,  9679,
   9760,  9841,  9921, 10001, 10080, 10159, 10238, 10316,
  10394, 10471, 10549, 10625, 10702, 10778, 10853, 10928,
  11003, 11077, 11151, 11224, 11297, 11370, 11442, 11514,
  11585, 11656, 11727, 11797, 11866, 11935, 12004, 12072,
  12140, 12207, 12274, 12340, 12406, 12472, 12537, 12601,
  12665, 12729, 12792, 12854, 12916, 12978, 13039, 13100,
  13160, 13219, 13279, 13337, 13395, 13453, 13510, 13567,
  13623, 13678, 13733, 13788, 13842, 13896, 13949, 14001,
  14053, 14104, 14155, 14206, 14256, 14305, 14354, 14402,
  14449, 14497, 14543, 14589, 14635, 14680, 14724, 14768,
  14811, 14854, 14896, 14937, 14978, 15019, 15059, 15098,
  15137, 15175, 15213, 15250, 15286, 15322, 15357, 15392,
  15426, 15460, 15493, 15525, 15557, 15588, 15619, 15649,
  15679, 15707, 15736, 15763, 15791, 15817, 15843, 15868,
  15893, 15917, 15941, 15964, 15986, 16008, 16029, 16049,
  16069, 16088, 16107, 16125, 16143, 16160, 16176, 16192,
  16207, 16221, 16235, 16248, 16261, 16273, 16284, 16294,
  16305, 16314, 16323, 16331, 16339, 16346, 16352, 16358,
  16363, 16368, 16372, 16375, 16378, 16380, 16382, 16383,
  16384
]);

// Precomputed atan table for ratios 0..256 (y/x from 0 to 1), scaled to ANGLE_COUNT (0..128 for 0..45 deg).
const ATAN_Q = new Uint8Array([
    0,   1,   1,   2,   3,   3,   4,   4,   5,   6,   6,   7,   8,   8,   9,  10,
   10,  11,  11,  12,  13,  13,  14,  15,  15,  16,  16,  17,  18,  18,  19,  20,
   20,  21,  21,  22,  23,  23,  24,  25,  25,  26,  26,  27,  28,  28,  29,  29,
   30,  31,  31,  32,  33,  33,  34,  34,  35,  36,  36,  37,  37,  38,  39,  39,
   40,  40,  41,  42,  42,  43,  43,  44,  44,  45,  46,  46,  47,  47,  48,  49,
   49,  50,  50,  51,  51,  52,  53,  53,  54,  54,  55,  55,  56,  56,  57,  58,
   58,  59,  59,  60,  60,  61,  61,  62,  62,  63,  63,  64,  65,  65,  66,  66,
   67,  67,  68,  68,  69,  69,  70,  70,  71,  71,  72,  72,  73,  73,  74,  74,
   75,  75,  76,  76,  77,  77,  78,  78,  79,  79,  80,  80,  81,  81,  82,  82,
   83,  83,  84,  84,  85,  85,  85,  86,  86,  87,  87,  88,  88,  89,  89,  90,
   90,  90,  91,  91,  92,  92,  93,  93,  94,  94,  94,  95,  95,  96,  96,  97,
   97,  97,  98,  98,  99,  99, 100, 100, 100, 101, 101, 102, 102, 102, 103, 103,
  104, 104, 104, 105, 105, 106, 106, 106, 107, 107, 108, 108, 108, 109, 109, 110,
  110, 110, 111, 111, 111, 112, 112, 113, 113, 113, 114, 114, 114, 115, 115, 116,
  116, 116, 117, 117, 117, 118, 118, 118, 119, 119, 119, 120, 120, 120, 121, 121,
  121, 122, 122, 122, 123, 123, 123, 124, 124, 124, 125, 125, 125, 126, 126, 126,
  128
]);

export function iabs(v) {
  v = v | 0;
  return v < 0 ? -v : v;
}

export function imin(a, b) {
  a = a | 0;
  b = b | 0;
  return a < b ? a : b;
}

export function imax(a, b) {
  a = a | 0;
  b = b | 0;
  return a > b ? a : b;
}

export function iclamp(v, lo, hi) {
  v = v | 0;
  lo = lo | 0;
  hi = hi | 0;
  return v < lo ? lo : v > hi ? hi : v;
}

// Exact integer square root for non-negative 32-bit unsigned integers (0..2^31-1).
// Pure bitwise shift-subtract algorithm — 100% deterministic across all JS engines.
export function isqrt32(n) {
  n = n | 0;
  if (n <= 0) return 0;
  let res = 0;
  let bit = 1 << 30;
  while (bit > n) bit >>= 2;
  while (bit !== 0) {
    if (n >= res + bit) {
      n -= res + bit;
      res = (res >> 1) + bit;
    } else {
      res >>= 1;
    }
    bit >>= 2;
  }
  return res | 0;
}

// Integer distance between two fixed-point deltas (dx, dy in FP units).
// Automatically downshifts large deltas to prevent 32-bit overflow.
export function ihypot(dx, dy) {
  dx = iabs(dx);
  dy = iabs(dy);
  if (dx === 0) return dy;
  if (dy === 0) return dx;
  const mx = dx > dy ? dx : dy;
  if (mx < 30000) {
    return isqrt32((Math.imul(dx, dx) + Math.imul(dy, dy)) | 0);
  }
  // Downshift by 6 (max map coord 1,048,576 >> 6 = 16,384; 16384^2 * 2 < 2^30)
  const sx = dx >> 6;
  const sy = dy >> 6;
  return (isqrt32((Math.imul(sx, sx) + Math.imul(sy, sy)) | 0) << 6) | 0;
}

// Sine in 14-bit fixed point (-16384..16384) for angle 0..1023
export function isin14(angle) {
  const a = angle & ANGLE_MASK;
  if (a <= 256) return SIN_Q1[a];
  if (a <= 512) return SIN_Q1[512 - a];
  if (a <= 768) return -SIN_Q1[a - 512];
  return -SIN_Q1[1024 - a];
}

// Cosine in 14-bit fixed point (-16384..16384)
export function icos14(angle) {
  return isin14((angle + 256) & ANGLE_MASK);
}

// Sine / Cosine in FP_ONE (256) scale
export function isinFP(angle) {
  return isin14(angle) >> 6;
}

export function icosFP(angle) {
  return icos14(angle) >> 6;
}

// Integer atan2 returning angle in 0..1023 (0 = +X, 256 = +Y, 512 = -X, 768 = -Y)
export function iatan2(dy, dx) {
  dx = dx | 0;
  dy = dy | 0;
  if (dx === 0 && dy === 0) return 0;
  const ax = dx < 0 ? -dx : dx;
  const ay = dy < 0 ? -dy : dy;
  let octAngle;
  if (ax >= ay) {
    // Reduce large values so (ay << 8) never overflows int32
    const shift = ax > 0x3fffff ? 8 : 0;
    const num = (ay >> shift) << 8;
    const den = ax >> shift;
    const idx = den > 0 ? ((num / den) | 0) : 256;
    octAngle = ATAN_Q[idx > 256 ? 256 : idx];
  } else {
    const shift = ay > 0x3fffff ? 8 : 0;
    const num = (ax >> shift) << 8;
    const den = ay >> shift;
    const idx = den > 0 ? ((num / den) | 0) : 256;
    octAngle = 256 - ATAN_Q[idx > 256 ? 256 : idx];
  }
  if (dx >= 0) {
    return dy >= 0 ? octAngle : (1024 - octAngle) & ANGLE_MASK;
  } else {
    return dy >= 0 ? (512 - octAngle) & ANGLE_MASK : (512 + octAngle) & ANGLE_MASK;
  }
}

// Shortest signed angular difference from a to b in [-512, 511]
export function angleDiff(a, b) {
  let d = ((b - a) & ANGLE_MASK);
  if (d >= 512) d -= 1024;
  return d | 0;
}

// Fixed-point multiply (FP_SHIFT = 8): (a * b) >> 8 using exact integer math
export function fpmul(a, b) {
  return (Math.imul(a | 0, b | 0) >> FP_SHIFT) | 0;
}

// Tile center in fixed point
export function tileToFP(t) {
  return ((t << TILE_FP_SHIFT) + TILE_FP_HALF) | 0;
}

export function fpToTile(v) {
  return (v >> TILE_FP_SHIFT) | 0;
}

// Integer division toward zero
export function idiv(a, b) {
  return ((a | 0) / (b | 0)) | 0;
}
