// Built bundle from out/src/ (zero external dependencies, file:// compatible)
(function() {
  'use strict';
  const __modules = Object.create(null);
  const __cache = Object.create(null);
  function __require(id) {
    if (__cache[id]) return __cache[id];
    const fn = __modules[id];
    if (!fn) throw new Error('Missing module: ' + id);
    const exp = {};
    __cache[id] = exp;
    fn(exp);
    return exp;
  }

  __modules["sim/fixed.js"] = function(exports) {
// Strict integer / fixed-point math for deterministic simulation.
// ZERO Math.random, Math.sin, Math.cos, Math.atan2, Math.sqrt, Date, or performance calls.

const FP_SHIFT = 8;
const FP_ONE = 256; // 1 << 8
const FP_HALF = 128;

const TILE_PX = 32;
const TILE_FP = TILE_PX << FP_SHIFT; // 8192
const TILE_FP_HALF = TILE_FP >> 1; // 4096
const TILE_FP_SHIFT = 13; // 2^13 = 8192

const ANGLE_BITS = 10;
const ANGLE_COUNT = 1024; // full circle = 1024 units
const ANGLE_MASK = 1023;
const ANGLE_QUARTER = 256;
const ANGLE_HALF = 512;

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

function iabs(v) {
  v = v | 0;
  return v < 0 ? -v : v;
}

function imin(a, b) {
  a = a | 0;
  b = b | 0;
  return a < b ? a : b;
}

function imax(a, b) {
  a = a | 0;
  b = b | 0;
  return a > b ? a : b;
}

function iclamp(v, lo, hi) {
  v = v | 0;
  lo = lo | 0;
  hi = hi | 0;
  return v < lo ? lo : v > hi ? hi : v;
}

// Exact integer square root for non-negative 32-bit unsigned integers (0..2^31-1).
// Pure bitwise shift-subtract algorithm — 100% deterministic across all JS engines.
function isqrt32(n) {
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
function ihypot(dx, dy) {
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
function isin14(angle) {
  const a = angle & ANGLE_MASK;
  if (a <= 256) return SIN_Q1[a];
  if (a <= 512) return SIN_Q1[512 - a];
  if (a <= 768) return -SIN_Q1[a - 512];
  return -SIN_Q1[1024 - a];
}

// Cosine in 14-bit fixed point (-16384..16384)
function icos14(angle) {
  return isin14((angle + 256) & ANGLE_MASK);
}

// Sine / Cosine in FP_ONE (256) scale
function isinFP(angle) {
  return isin14(angle) >> 6;
}

function icosFP(angle) {
  return icos14(angle) >> 6;
}

// Integer atan2 returning angle in 0..1023 (0 = +X, 256 = +Y, 512 = -X, 768 = -Y)
function iatan2(dy, dx) {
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
function angleDiff(a, b) {
  let d = ((b - a) & ANGLE_MASK);
  if (d >= 512) d -= 1024;
  return d | 0;
}

// Fixed-point multiply (FP_SHIFT = 8): (a * b) >> 8 using exact integer math
function fpmul(a, b) {
  return (Math.imul(a | 0, b | 0) >> FP_SHIFT) | 0;
}

// Tile center in fixed point
function tileToFP(t) {
  return ((t << TILE_FP_SHIFT) + TILE_FP_HALF) | 0;
}

function fpToTile(v) {
  return (v >> TILE_FP_SHIFT) | 0;
}

// Integer division toward zero
function idiv(a, b) {
  return ((a | 0) / (b | 0)) | 0;
}

exports.FP_SHIFT = FP_SHIFT;
exports.FP_ONE = FP_ONE;
exports.FP_HALF = FP_HALF;
exports.TILE_PX = TILE_PX;
exports.TILE_FP = TILE_FP;
exports.TILE_FP_HALF = TILE_FP_HALF;
exports.TILE_FP_SHIFT = TILE_FP_SHIFT;
exports.ANGLE_BITS = ANGLE_BITS;
exports.ANGLE_COUNT = ANGLE_COUNT;
exports.ANGLE_MASK = ANGLE_MASK;
exports.ANGLE_QUARTER = ANGLE_QUARTER;
exports.ANGLE_HALF = ANGLE_HALF;
exports.iabs = iabs;
exports.imin = imin;
exports.imax = imax;
exports.iclamp = iclamp;
exports.isqrt32 = isqrt32;
exports.ihypot = ihypot;
exports.isin14 = isin14;
exports.icos14 = icos14;
exports.isinFP = isinFP;
exports.icosFP = icosFP;
exports.iatan2 = iatan2;
exports.angleDiff = angleDiff;
exports.fpmul = fpmul;
exports.tileToFP = tileToFP;
exports.fpToTile = fpToTile;
exports.idiv = idiv;
  };
  __modules["sim/rng.js"] = function(exports) {
// Deterministic 32-bit xorshift PRNG (zero Math.random).

class DeterministicRNG {
  constructor(seed) {
    this.state = (seed | 0) || 0x12345678;
    // Mix initial seed thoroughly
    this.nextU32();
    this.nextU32();
  }

  nextU32() {
    let x = this.state | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x | 0;
    return x >>> 0;
  }

  // Returns integer in [0, maxExclusive - 1]
  nextInt(maxExclusive) {
    maxExclusive = maxExclusive | 0;
    if (maxExclusive <= 1) return 0;
    return (this.nextU32() % (maxExclusive >>> 0)) | 0;
  }

  // Returns integer in [minInclusive, maxInclusive]
  nextRange(minInclusive, maxInclusive) {
    minInclusive = minInclusive | 0;
    maxInclusive = maxInclusive | 0;
    if (maxInclusive <= minInclusive) return minInclusive;
    return (minInclusive + this.nextInt((maxInclusive - minInclusive + 1) | 0)) | 0;
  }

  clone() {
    const r = new DeterministicRNG(1);
    r.state = this.state | 0;
    return r;
  }
}

exports.DeterministicRNG = DeterministicRNG;
  };
  __modules["sim/constants.js"] = function(exports) {
// Simulation constants, unit/building specs, counter tags, and command codes.
// Pure integer values throughout.
const { FP_ONE, TILE_FP } = __require("sim/fixed.js");
const TICK_RATE = 20; // 20 Hz fixed simulation tick
const TICK_MS = 50;

const MAP_W = 128;
const MAP_H = 128;
const MAP_TILES = MAP_W * MAP_H; // 16384
const MAP_FP_W = MAP_W * TILE_FP; // 1,048,576
const MAP_FP_H = MAP_H * TILE_FP;

const MAX_UNITS = 2048;
const MAX_BUILDINGS = 256;
const MAX_RESOURCES = 160;
const MAX_PROJECTILES = 2048;
const MAX_ORDERS = 8;
const MAX_PROD_QUEUE = 8;
const MAX_SUPPLY = 200;

const BLD_ID_OFFSET = 0x10000;
const RES_ID_OFFSET = 0x20000;

// Terrain types
const TERRAIN_WATER = 0;
const TERRAIN_LOW = 1;
const TERRAIN_HIGH = 2;
const TERRAIN_RAMP = 3;
const TERRAIN_BRIDGE = 4;

// Fog states
const FOG_UNEXPLORED = 0;
const FOG_EXPLORED = 1;
const FOG_VISIBLE = 2;

// Armor tags
const TAG_NONE = 0;
const TAG_LIGHT = 1;
const TAG_ARMORED = 2;
const TAG_STRUCTURE = 3;

// Resource types
const RES_CRYSTAL = 0;
const RES_FLUX = 1;

// Unit type IDs
const U_HARVESTER = 0;
const U_TROOPER = 1;
const U_LANCER = 2;
const U_PYRO = 3;
const U_RAILWALKER = 4;
const U_ARTILLERY = 5;
const UNIT_TYPE_COUNT = 6;

// Building type IDs
const B_NEXUS = 0;
const B_PYLON = 1;
const B_REFINERY = 2;
const B_BARRACKS = 3;
const B_FOUNDRY = 4;
const B_TURRET = 5;
const BUILDING_TYPE_COUNT = 6;

// Order types
const ORD_NONE = 0;
const ORD_MOVE = 1;
const ORD_ATTACK_MOVE = 2;
const ORD_ATTACK_TARGET = 3;
const ORD_PATROL = 4;
const ORD_HOLD = 5;
const ORD_HARVEST = 6;
const ORD_BUILD = 7;

// Worker harvest sub-states
const HARV_TO_RES = 0;
const HARV_MINING = 1;
const HARV_RETURNING = 2;

// Command types (serialized in replay!)
const CMD_MOVE = 1;
const CMD_ATTACK_MOVE = 2;
const CMD_ATTACK_TARGET = 3;
const CMD_PATROL = 4;
const CMD_HOLD = 5;
const CMD_STOP = 6;
const CMD_HARVEST = 7;
const CMD_BUILD = 8;
const CMD_TRAIN = 9;
const CMD_CANCEL_TRAIN = 10;
const CMD_RALLY = 11;

// Projectile visual styles
const PROJ_BULLET = 0;
const PROJ_LANCE = 1;
const PROJ_FLAME = 2;
const PROJ_RAIL = 3;
const PROJ_SHELL = 4;
const PROJ_TURRET = 5;

// Unit specifications (all distances/radii/speeds in fixed-point integers!)
// 1 tile = 32px = 8192 FP; 1 px = 256 FP.
const UNIT_DEFS = [
  {
    id: U_HARVESTER,
    name: 'Harvester',
    koName: '일꾼',
    hotkey: 'Q',
    costM: 50,
    costG: 0,
    buildTicks: 180, // 9s
    supply: 1,
    maxHp: 50,
    armor: 0,
    tag: TAG_LIGHT,
    speed: 1450, // ~3.5 tiles/sec
    radius: 9 * FP_ONE,
    range: (12 * TILE_FP / 10) | 0, // 1.2 tiles
    minRange: 0,
    acquireRange: 5 * TILE_FP,
    dmg: 5,
    bonusTag: TAG_NONE,
    bonusDmg: 0,
    reloadTicks: 20,
    splash: 0,
    visionTiles: 7,
    projSpeed: 0, // melee
    projStyle: PROJ_BULLET,
    trainedAt: B_NEXUS,
    isWorker: 1,
    value: 50,
  },
  {
    id: U_TROOPER,
    name: 'Trooper',
    koName: '돌격병',
    hotkey: 'Q',
    costM: 50,
    costG: 0,
    buildTicks: 150, // 7.5s
    supply: 1,
    maxHp: 55,
    armor: 0,
    tag: TAG_LIGHT,
    speed: 1520, // ~3.7 tiles/sec
    radius: 8 * FP_ONE,
    range: 5 * TILE_FP,
    minRange: 0,
    acquireRange: 8 * TILE_FP,
    dmg: 7,
    bonusTag: TAG_LIGHT,
    bonusDmg: 7, // 14 vs LIGHT
    reloadTicks: 12,
    splash: 0,
    visionTiles: 8,
    projSpeed: 6400,
    projStyle: PROJ_BULLET,
    trainedAt: B_BARRACKS,
    isWorker: 0,
    value: 50,
  },
  {
    id: U_LANCER,
    name: 'Lancer',
    koName: '창기병',
    hotkey: 'W',
    costM: 75,
    costG: 25,
    buildTicks: 190, // 9.5s
    supply: 2,
    maxHp: 110,
    armor: 1,
    tag: TAG_LIGHT,
    speed: 2380, // ~5.8 tiles/sec (fast flanker / tank killer)
    radius: 9 * FP_ONE,
    range: (17 * TILE_FP / 10) | 0, // 1.7 tiles
    minRange: 0,
    acquireRange: 9 * TILE_FP,
    dmg: 12,
    bonusTag: TAG_ARMORED,
    bonusDmg: 20, // 32 vs ARMORED!
    reloadTicks: 13,
    splash: 0,
    visionTiles: 9,
    projSpeed: 0, // instant energy lance
    projStyle: PROJ_LANCE,
    trainedAt: B_BARRACKS,
    isWorker: 0,
    value: 100,
  },
  {
    id: U_PYRO,
    name: 'Pyro',
    koName: '화염병',
    hotkey: 'E',
    costM: 100,
    costG: 25,
    buildTicks: 220, // 11s
    supply: 2,
    maxHp: 145,
    armor: 2,
    tag: TAG_ARMORED,
    speed: 1380,
    radius: 10 * FP_ONE,
    range: (34 * TILE_FP / 10) | 0, // 3.4 tiles
    minRange: 0,
    acquireRange: 8 * TILE_FP,
    dmg: 10,
    bonusTag: TAG_LIGHT,
    bonusDmg: 15, // 25 splash vs LIGHT!
    reloadTicks: 17,
    splash: (17 * TILE_FP / 10) | 0, // 1.7 tile splash!
    visionTiles: 8,
    projSpeed: 4200,
    projStyle: PROJ_FLAME,
    trainedAt: B_BARRACKS,
    isWorker: 0,
    value: 125,
  },
  {
    id: U_RAILWALKER,
    name: 'Railwalker',
    koName: '레일워커',
    hotkey: 'Q',
    costM: 125,
    costG: 75,
    buildTicks: 260, // 13s
    supply: 3,
    maxHp: 215,
    armor: 3,
    tag: TAG_ARMORED,
    speed: 1260,
    radius: 11 * FP_ONE,
    range: (72 * TILE_FP / 10) | 0, // 7.2 tiles
    minRange: 0,
    acquireRange: 9 * TILE_FP,
    dmg: 18,
    bonusTag: TAG_ARMORED,
    bonusDmg: 26, // 44 vs ARMORED!
    reloadTicks: 26,
    splash: 0,
    visionTiles: 9,
    projSpeed: 9600,
    projStyle: PROJ_RAIL,
    trainedAt: B_FOUNDRY,
    isWorker: 0,
    value: 200,
  },
  {
    id: U_ARTILLERY,
    name: 'Artillery',
    koName: '공성전차',
    hotkey: 'W',
    costM: 150,
    costG: 100,
    buildTicks: 320, // 16s
    supply: 3,
    maxHp: 165,
    armor: 2,
    tag: TAG_ARMORED,
    speed: 1080,
    radius: 12 * FP_ONE,
    range: (108 * TILE_FP / 10) | 0, // 10.8 tiles
    minRange: (24 * TILE_FP / 10) | 0, // 2.4 tiles min range
    acquireRange: 11 * TILE_FP,
    dmg: 26,
    bonusTag: TAG_ARMORED,
    bonusDmg: 22, // 48 splash vs ARMORED, 26 splash vs LIGHT/STRUCT
    reloadTicks: 44,
    splash: (22 * TILE_FP / 10) | 0, // 2.2 tile splash
    visionTiles: 10,
    projSpeed: 4800,
    projStyle: PROJ_SHELL,
    trainedAt: B_FOUNDRY,
    isWorker: 0,
    value: 250,
  },
];

// Building specifications
const BUILDING_DEFS = [
  {
    id: B_NEXUS,
    name: 'Command Nexus',
    koName: '사령부',
    hotkey: 'C',
    size: 4, // 4x4 tiles
    costM: 350,
    costG: 0,
    buildTicks: 500, // 25s
    maxHp: 1200,
    armor: 2,
    supplyProvided: 12,
    visionTiles: 11,
    prereq: -1,
    canTrain: [U_HARVESTER],
    isDropoff: 1,
    needsGeyser: 0,
    range: 0,
    dmg: 0,
    bonusTag: TAG_NONE,
    bonusDmg: 0,
    reloadTicks: 0,
  },
  {
    id: B_PYLON,
    name: 'Supply Pylon',
    koName: '보급소',
    hotkey: 'V',
    size: 2,
    costM: 100,
    costG: 0,
    buildTicks: 200, // 10s
    maxHp: 350,
    armor: 1,
    supplyProvided: 12,
    visionTiles: 8,
    prereq: -1,
    canTrain: [],
    isDropoff: 0,
    needsGeyser: 0,
    range: 0,
    dmg: 0,
    bonusTag: TAG_NONE,
    bonusDmg: 0,
    reloadTicks: 0,
  },
  {
    id: B_REFINERY,
    name: 'Flux Refinery',
    koName: '정제소',
    hotkey: 'E',
    size: 3,
    costM: 75,
    costG: 0,
    buildTicks: 200, // 10s
    maxHp: 450,
    armor: 1,
    supplyProvided: 0,
    visionTiles: 7,
    prereq: -1,
    canTrain: [],
    isDropoff: 0,
    needsGeyser: 1,
    range: 0,
    dmg: 0,
    bonusTag: TAG_NONE,
    bonusDmg: 0,
    reloadTicks: 0,
  },
  {
    id: B_BARRACKS,
    name: 'Barracks',
    koName: '병영',
    hotkey: 'B',
    size: 3,
    costM: 150,
    costG: 0,
    buildTicks: 300, // 15s
    maxHp: 700,
    armor: 1,
    supplyProvided: 0,
    visionTiles: 8,
    prereq: -1,
    canTrain: [U_TROOPER, U_LANCER, U_PYRO],
    isDropoff: 0,
    needsGeyser: 0,
    range: 0,
    dmg: 0,
    bonusTag: TAG_NONE,
    bonusDmg: 0,
    reloadTicks: 0,
  },
  {
    id: B_FOUNDRY,
    name: 'Foundry',
    koName: '군수공장',
    hotkey: 'F',
    size: 3,
    costM: 200,
    costG: 75,
    buildTicks: 360, // 18s
    maxHp: 800,
    armor: 2,
    supplyProvided: 0,
    visionTiles: 8,
    prereq: B_BARRACKS,
    canTrain: [U_RAILWALKER, U_ARTILLERY],
    isDropoff: 0,
    needsGeyser: 0,
    range: 0,
    dmg: 0,
    bonusTag: TAG_NONE,
    bonusDmg: 0,
    reloadTicks: 0,
  },
  {
    id: B_TURRET,
    name: 'Defense Turret',
    koName: '방어포탑',
    hotkey: 'T',
    size: 2,
    costM: 125,
    costG: 25,
    buildTicks: 220, // 11s
    maxHp: 450,
    armor: 2,
    supplyProvided: 0,
    visionTiles: 10,
    prereq: B_BARRACKS,
    canTrain: [],
    isDropoff: 0,
    needsGeyser: 0,
    range: (76 * TILE_FP / 10) | 0, // 7.6 tiles
    dmg: 16,
    bonusTag: TAG_ARMORED,
    bonusDmg: 10,
    reloadTicks: 14,
  },
];

exports.TICK_RATE = TICK_RATE;
exports.TICK_MS = TICK_MS;
exports.MAP_W = MAP_W;
exports.MAP_H = MAP_H;
exports.MAP_TILES = MAP_TILES;
exports.MAP_FP_W = MAP_FP_W;
exports.MAP_FP_H = MAP_FP_H;
exports.MAX_UNITS = MAX_UNITS;
exports.MAX_BUILDINGS = MAX_BUILDINGS;
exports.MAX_RESOURCES = MAX_RESOURCES;
exports.MAX_PROJECTILES = MAX_PROJECTILES;
exports.MAX_ORDERS = MAX_ORDERS;
exports.MAX_PROD_QUEUE = MAX_PROD_QUEUE;
exports.MAX_SUPPLY = MAX_SUPPLY;
exports.BLD_ID_OFFSET = BLD_ID_OFFSET;
exports.RES_ID_OFFSET = RES_ID_OFFSET;
exports.TERRAIN_WATER = TERRAIN_WATER;
exports.TERRAIN_LOW = TERRAIN_LOW;
exports.TERRAIN_HIGH = TERRAIN_HIGH;
exports.TERRAIN_RAMP = TERRAIN_RAMP;
exports.TERRAIN_BRIDGE = TERRAIN_BRIDGE;
exports.FOG_UNEXPLORED = FOG_UNEXPLORED;
exports.FOG_EXPLORED = FOG_EXPLORED;
exports.FOG_VISIBLE = FOG_VISIBLE;
exports.TAG_NONE = TAG_NONE;
exports.TAG_LIGHT = TAG_LIGHT;
exports.TAG_ARMORED = TAG_ARMORED;
exports.TAG_STRUCTURE = TAG_STRUCTURE;
exports.RES_CRYSTAL = RES_CRYSTAL;
exports.RES_FLUX = RES_FLUX;
exports.U_HARVESTER = U_HARVESTER;
exports.U_TROOPER = U_TROOPER;
exports.U_LANCER = U_LANCER;
exports.U_PYRO = U_PYRO;
exports.U_RAILWALKER = U_RAILWALKER;
exports.U_ARTILLERY = U_ARTILLERY;
exports.UNIT_TYPE_COUNT = UNIT_TYPE_COUNT;
exports.B_NEXUS = B_NEXUS;
exports.B_PYLON = B_PYLON;
exports.B_REFINERY = B_REFINERY;
exports.B_BARRACKS = B_BARRACKS;
exports.B_FOUNDRY = B_FOUNDRY;
exports.B_TURRET = B_TURRET;
exports.BUILDING_TYPE_COUNT = BUILDING_TYPE_COUNT;
exports.ORD_NONE = ORD_NONE;
exports.ORD_MOVE = ORD_MOVE;
exports.ORD_ATTACK_MOVE = ORD_ATTACK_MOVE;
exports.ORD_ATTACK_TARGET = ORD_ATTACK_TARGET;
exports.ORD_PATROL = ORD_PATROL;
exports.ORD_HOLD = ORD_HOLD;
exports.ORD_HARVEST = ORD_HARVEST;
exports.ORD_BUILD = ORD_BUILD;
exports.HARV_TO_RES = HARV_TO_RES;
exports.HARV_MINING = HARV_MINING;
exports.HARV_RETURNING = HARV_RETURNING;
exports.CMD_MOVE = CMD_MOVE;
exports.CMD_ATTACK_MOVE = CMD_ATTACK_MOVE;
exports.CMD_ATTACK_TARGET = CMD_ATTACK_TARGET;
exports.CMD_PATROL = CMD_PATROL;
exports.CMD_HOLD = CMD_HOLD;
exports.CMD_STOP = CMD_STOP;
exports.CMD_HARVEST = CMD_HARVEST;
exports.CMD_BUILD = CMD_BUILD;
exports.CMD_TRAIN = CMD_TRAIN;
exports.CMD_CANCEL_TRAIN = CMD_CANCEL_TRAIN;
exports.CMD_RALLY = CMD_RALLY;
exports.PROJ_BULLET = PROJ_BULLET;
exports.PROJ_LANCE = PROJ_LANCE;
exports.PROJ_FLAME = PROJ_FLAME;
exports.PROJ_RAIL = PROJ_RAIL;
exports.PROJ_SHELL = PROJ_SHELL;
exports.PROJ_TURRET = PROJ_TURRET;
exports.UNIT_DEFS = UNIT_DEFS;
exports.BUILDING_DEFS = BUILDING_DEFS;
  };
  __modules["sim/map.js"] = function(exports) {
// Deterministic integer-only map generator.
// Supports: 'skirmish' (Twin Bridges Valley), 'bridge_test' (Single Narrow Bridge), 'stress_arena' (500v500).
const { MAP_W, MAP_H, MAP_TILES,
  TERRAIN_WATER, TERRAIN_LOW, TERRAIN_HIGH, TERRAIN_RAMP, TERRAIN_BRIDGE,
  RES_CRYSTAL, RES_FLUX, } = __require("sim/constants.js");
const { iabs, iclamp } = __require("sim/fixed.js");
function createMapData(mapId) {
  const terrain = new Uint8Array(MAP_TILES);
  const elevation = new Uint8Array(MAP_TILES);
  const baseWalkable = new Uint8Array(MAP_TILES);
  const resources = []; // { type, tx, ty, amount }
  const bases = []; // { tx, ty, ownerHint } — strategic base spots (known map layout)

  const setTile = (x, y, t, elev) => {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const idx = (y * MAP_W + x) | 0;
    terrain[idx] = t;
    elevation[idx] = elev;
    baseWalkable[idx] = t === TERRAIN_WATER ? 0 : 1;
  };

  const fillRect = (x0, y0, x1, y1, t, elev) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        setTile(x, y, t, elev);
      }
    }
  };

  const fillCircle = (cx, cy, r, t, elev) => {
    const r2 = (r * r) | 0;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) setTile(x, y, t, elev);
      }
    }
  };

  // Helper to add a mineral line + geysers around a base center (bx, by)
  // dirX, dirY points from base center toward mineral arc (e.g. -1, -1 for top-left)
  const addBaseResources = (bx, by, arcDirX, arcDirY, crystalAmt, geyserCount) => {
    // Place 7 crystal patches in a neat accessible arc around the base
    const offsets = [
      [-6, -3], [-6, -1], [-6, 1], [-5, 3],
      [-3, -6], [-1, -6], [1, -6],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const ox = offsets[i][0] * arcDirX;
      const oy = offsets[i][1] * arcDirY;
      const rx = iclamp(bx + ox, 3, MAP_W - 4);
      const ry = iclamp(by + oy, 3, MAP_H - 4);
      resources.push({ type: RES_CRYSTAL, tx: rx, ty: ry, amount: crystalAmt });
    }
    // Place Flux geyser(s)
    if (geyserCount >= 1) {
      const gx1 = iclamp(bx + 5 * arcDirX, 4, MAP_W - 5);
      const gy1 = iclamp(by - 5 * arcDirY, 4, MAP_H - 5);
      resources.push({ type: RES_FLUX, tx: gx1, ty: gy1, amount: 2200 });
    }
    if (geyserCount >= 2) {
      const gx2 = iclamp(bx - 5 * arcDirX, 4, MAP_W - 5);
      const gy2 = iclamp(by + 6 * arcDirY, 4, MAP_H - 5);
      resources.push({ type: RES_FLUX, tx: gx2, ty: gy2, amount: 2200 });
    }
  };

  if (mapId === 'bridge_test') {
    // Open plains on West & East divided by an impassable river with ONE single 4-tile-wide bridge.
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, TERRAIN_LOW, 1);
    // Border water margin
    for (let i = 0; i < MAP_W; i++) {
      setTile(i, 0, TERRAIN_WATER, 0);
      setTile(i, MAP_H - 1, TERRAIN_WATER, 0);
      setTile(0, i, TERRAIN_WATER, 0);
      setTile(MAP_W - 1, i, TERRAIN_WATER, 0);
    }
    // River spanning full vertical height: x = 58..69 (12 tiles wide)
    fillRect(58, 0, 69, MAP_H - 1, TERRAIN_WATER, 0);
    // Single narrow bridge: y = 62..65 (4 tiles wide, 12 tiles long)
    fillRect(58, 62, 69, 65, TERRAIN_BRIDGE, 1);

    bases.push({ tx: 20, ty: 64, ownerHint: 0 });
    bases.push({ tx: 106, ty: 64, ownerHint: 1 });
  } else if (mapId === 'stress_arena') {
    // Wide open crucible for 500 vs 500 battle on one screen, with decorative side plateaus
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, TERRAIN_LOW, 1);
    for (let i = 0; i < MAP_W; i++) {
      setTile(i, 0, TERRAIN_WATER, 0);
      setTile(i, MAP_H - 1, TERRAIN_WATER, 0);
      setTile(0, i, TERRAIN_WATER, 0);
      setTile(MAP_W - 1, i, TERRAIN_WATER, 0);
    }
    // Decorative top & bottom high-ground overlooks outside main battle corridor
    fillRect(42, 4, 86, 16, TERRAIN_HIGH, 2);
    fillRect(60, 16, 68, 18, TERRAIN_RAMP, 1);
    fillRect(42, 111, 86, 123, TERRAIN_HIGH, 2);
    fillRect(60, 109, 68, 111, TERRAIN_RAMP, 1);

    bases.push({ tx: 20, ty: 64, ownerHint: 0 });
    bases.push({ tx: 108, ty: 64, ownerHint: 1 });
  } else {
    // Default 'skirmish': "Twin Bridges Valley" — symmetrical RTS map with high ground, ramps, river & bridges!
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, TERRAIN_LOW, 1);

    // Outer water border (2 tiles)
    for (let i = 0; i < MAP_W; i++) {
      for (let b = 0; b < 2; b++) {
        setTile(i, b, TERRAIN_WATER, 0);
        setTile(i, MAP_H - 1 - b, TERRAIN_WATER, 0);
        setTile(b, i, TERRAIN_WATER, 0);
        setTile(MAP_W - 1 - b, i, TERRAIN_WATER, 0);
      }
    }

    // Diagonal central river running from bottom-left (x+y ~ 128) across map!
    // x + y in [123..131] -> water (9 tiles wide diagonally)
    for (let y = 2; y < MAP_H - 2; y++) {
      for (let x = 2; x < MAP_W - 2; x++) {
        const s = x + y;
        if (s >= 124 && s <= 130) {
          setTile(x, y, TERRAIN_WATER, 0);
        }
      }
    }

    // Main Base High Ground Plateaus (Elevation 2!)
    // Player 0 (Top-Left): x=4..30, y=4..30
    fillRect(4, 4, 30, 30, TERRAIN_HIGH, 2);
    // Player 1 (Bottom-Right): x=97..123, y=97..123 (exact rotational mirror!)
    fillRect(97, 97, 123, 123, TERRAIN_HIGH, 2);

    // Cliff walls around high ground (unwalkable 1-tile cliff rim except at ramps!)
    // Wait: we use TERRAIN_HIGH vs TERRAIN_LOW elevation difference to block walking UNLESS on TERRAIN_RAMP!
    // Let's explicitly enforce cliff walkability between HIGH and LOW below, and carve generous 6-tile ramps!
    // P0 Main Ramps: South ramp toward Natural (x=15..21, y=29..32) and East ramp toward Third (x=29..32, y=15..21)
    fillRect(15, 29, 21, 32, TERRAIN_RAMP, 1);
    fillRect(29, 15, 32, 21, TERRAIN_RAMP, 1);
    // P1 Main Ramps (mirrored: 127 - x, 127 - y)
    fillRect(106, 95, 112, 98, TERRAIN_RAMP, 1);
    fillRect(95, 106, 98, 112, TERRAIN_RAMP, 1);

    // Two Strategic Central High Ground Watchtower Ridges overlooking the center bridge!
    // NW Watchtower: x=42..54, y=42..54
    fillRect(42, 42, 54, 54, TERRAIN_HIGH, 2);
    fillRect(46, 40, 50, 43, TERRAIN_RAMP, 1); // Ramp facing NW
    fillRect(40, 46, 43, 50, TERRAIN_RAMP, 1); // Ramp facing W
    // SE Watchtower (mirror): x=73..85, y=73..85
    fillRect(73, 73, 85, 85, TERRAIN_HIGH, 2);
    fillRect(77, 84, 81, 87, TERRAIN_RAMP, 1);
    fillRect(84, 77, 87, 81, TERRAIN_RAMP, 1);

    // 3 Bridges across the diagonal river!
    // 1) Center Main Bridge (6 tiles wide, centered around (64,64), running NW-SE)
    for (let y = 55; y <= 72; y++) {
      for (let x = 55; x <= 72; x++) {
        if (iabs(x - y) <= 3 && (x + y) >= 122 && (x + y) <= 132) {
          setTile(x, y, TERRAIN_BRIDGE, 1);
        }
      }
    }
    // 2) North-East Flank Bridge (4 tiles wide, centered around (100, 27))
    for (let y = 18; y <= 36; y++) {
      for (let x = 92; x <= 109; x++) {
        if (iabs((x - 100) - (y - 27)) <= 2 && (x + y) >= 122 && (x + y) <= 132) {
          setTile(x, y, TERRAIN_BRIDGE, 1);
        }
      }
    }
    // 3) South-West Flank Bridge (4 tiles wide, mirror centered around (27, 100))
    for (let y = 92; y <= 109; y++) {
      for (let x = 18; x <= 36; x++) {
        if (iabs((x - 27) - (y - 100)) <= 2 && (x + y) >= 122 && (x + y) <= 132) {
          setTile(x, y, TERRAIN_BRIDGE, 1);
        }
      }
    }

    // Cliff rim tiles: make any HIGH tile bordering a LOW or WATER tile (not RAMP) an impassable cliff edge!
    // Actually, better: mark 1-tile cliff band on the outer border of HIGH tiles where adjacent to LOW,
    // EXCEPT where adjacent to RAMP, so units can NEVER walk directly up/down a cliff without using a ramp!
    const cliffMark = new Uint8Array(MAP_TILES);
    for (let y = 2; y < MAP_H - 2; y++) {
      for (let x = 2; x < MAP_W - 2; x++) {
        const idx = y * MAP_W + x;
        if (terrain[idx] !== TERRAIN_HIGH) continue;
        let touchesLow = false;
        let touchesRamp = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nt = terrain[(y + dy) * MAP_W + (x + dx)];
            if (nt === TERRAIN_LOW || nt === TERRAIN_WATER) touchesLow = true;
            if (nt === TERRAIN_RAMP) touchesRamp = true;
          }
        }
        if (touchesLow && !touchesRamp) {
          cliffMark[idx] = 1;
        }
      }
    }
    for (let i = 0; i < MAP_TILES; i++) {
      if (cliffMark[i]) {
        baseWalkable[i] = 0; // impassable cliff wall, stays elevation 2 visually!
      }
    }
    // Ensure ramp tiles and their immediate approaches are walkable
    for (let y = 2; y < MAP_H - 2; y++) {
      for (let x = 2; x < MAP_W - 2; x++) {
        const idx = y * MAP_W + x;
        if (terrain[idx] === TERRAIN_RAMP) {
          baseWalkable[idx] = 1;
          elevation[idx] = 1;
        }
      }
    }

    // Strategic Base Locations (6 total: Main, Natural, Third for each player)
    // Player 0 bases:
    bases.push({ tx: 16, ty: 16, ownerHint: 0, kind: 'main' });
    bases.push({ tx: 18, ty: 48, ownerHint: 0, kind: 'natural' });
    bases.push({ tx: 56, ty: 16, ownerHint: 0, kind: 'third' });
    // Player 1 bases (exact rotational mirror: 127 - tx, 127 - ty):
    bases.push({ tx: 111, ty: 111, ownerHint: 1, kind: 'main' });
    bases.push({ tx: 109, ty: 79, ownerHint: 1, kind: 'natural' });
    bases.push({ tx: 71, ty: 111, ownerHint: 1, kind: 'third' });

    // Add resources to each base symmetrically
    addBaseResources(16, 16, 1, 1, 1500, 2);
    addBaseResources(18, 48, 1, -1, 1400, 1);
    addBaseResources(56, 16, -1, 1, 1600, 2);

    addBaseResources(111, 111, -1, -1, 1500, 2);
    addBaseResources(109, 79, -1, 1, 1400, 1);
    addBaseResources(71, 111, 1, -1, 1600, 2);

    // Ensure resource tiles are on flat walkable ground (not cliff edges)
    for (let i = 0; i < resources.length; i++) {
      const r = resources[i];
      const idx = r.ty * MAP_W + r.tx;
      if (terrain[idx] === TERRAIN_WATER) {
        terrain[idx] = TERRAIN_LOW;
        elevation[idx] = 1;
      }
      baseWalkable[idx] = 1;
    }
  }

  return {
    mapId,
    w: MAP_W,
    h: MAP_H,
    terrain,
    elevation,
    baseWalkable,
    resources,
    bases,
  };
}

exports.createMapData = createMapData;
  };
  __modules["sim/flowfield.js"] = function(exports) {
// Deterministic integer-only Flow Field navigation with Bucket-Queue Dijkstra.
// Designed for 500+ units flowing smoothly in parallel lanes across narrow bridges
// without single-file queuing, corner snagging, or floating-point math.
const { MAP_W, MAP_H, MAP_TILES } = __require("sim/constants.js");
const { ihypot, FP_ONE } = __require("sim/fixed.js");
const INF_COST = 0x3fffffff;
const NUM_BUCKETS = 32; // >= max edge weight (14) + 1
const BUCKET_MASK = 31;
const CACHE_CAPACITY = 48;

// 8-direction neighbor tables
const DIR_DX = new Int8Array([1, -1, 0, 0, 1, -1, 1, -1]);
const DIR_DY = new Int8Array([0, 0, 1, -1, 1, 1, -1, -1]);
const DIR_COST = new Int8Array([10, 10, 10, 10, 14, 14, 14, 14]);
// Pre-normalized direction vectors scaled to FP_ONE (256)
const DIR_VX = new Int16Array([256, -256, 0, 0, 181, -181, 181, -181]);
const DIR_VY = new Int16Array([0, 0, 256, -256, 181, 181, -181, -181]);

class FlowFieldCache {
  constructor() {
    this.entries = [];
    this.terrainVersion = -1;

    // Reusable bucket-queue buffers (zero allocations during Dijkstra!)
    // Each tile is inserted into buckets; worst case each tile relaxed ~2 times -> 65536 slots per bucket ring?
    // Better: intrusive singly-linked list per bucket, wait: a tile can be relaxed more than once only if not yet popped,
    // or use a flat queue per bucket of fixed size or a simple flat circular queue with duplicate-skip.
    this.buckets = new Array(NUM_BUCKETS);
    this.bucketLen = new Int32Array(NUM_BUCKETS);
    for (let i = 0; i < NUM_BUCKETS; i++) {
      this.buckets[i] = new Int32Array(4096);
    }
    // Reusable cost buffer during field build
    this.workDist = new Int32Array(MAP_TILES);
  }

  clear(terrainVersion) {
    this.entries.length = 0;
    this.terrainVersion = terrainVersion | 0;
  }

  getField(gx, gy, walkable, terrainVersion, currentTick) {
    gx = gx | 0;
    gy = gy | 0;
    if (gx < 0) gx = 0;
    else if (gx >= MAP_W) gx = MAP_W - 1;
    if (gy < 0) gy = 0;
    else if (gy >= MAP_H) gy = MAP_H - 1;

    if (terrainVersion !== this.terrainVersion) {
      this.clear(terrainVersion);
    }

    // If requested goal tile is blocked (e.g. clicking on water or a building),
    // deterministically snap to nearest walkable tile via expanding ring search.
    const startIdx = (gy * MAP_W + gx) | 0;
    if (!walkable[startIdx]) {
      let found = -1;
      for (let r = 1; r <= 16 && found === -1; r++) {
        for (let dy = -r; dy <= r && found === -1; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx !== -r && dx !== r && dy !== -r && dy !== r) continue;
            const nx = gx + dx;
            const ny = gy + dy;
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            const ni = (ny * MAP_W + nx) | 0;
            if (walkable[ni]) {
              gx = nx;
              gy = ny;
              found = ni;
              break;
            }
          }
        }
      }
      if (found === -1) return null;
    }

    const key = ((gy << 8) | gx) | 0;
    const entries = this.entries;
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].key === key) {
        entries[i].lastTick = currentTick | 0;
        return entries[i];
      }
    }

    // Allocate or deterministically evict LRU entry (tie-break by smallest key)
    let entry;
    if (entries.length < CACHE_CAPACITY) {
      entry = {
        key,
        gx,
        gy,
        lastTick: currentTick | 0,
        dist: new Int32Array(MAP_TILES),
        vx: new Int16Array(MAP_TILES),
        vy: new Int16Array(MAP_TILES),
      };
      entries.push(entry);
    } else {
      let evictIdx = 0;
      let oldestTick = entries[0].lastTick;
      let oldestKey = entries[0].key;
      for (let i = 1; i < entries.length; i++) {
        const lt = entries[i].lastTick;
        if (lt < oldestTick || (lt === oldestTick && entries[i].key < oldestKey)) {
          oldestTick = lt;
          oldestKey = entries[i].key;
          evictIdx = i;
        }
      }
      entry = entries[evictIdx];
      entry.key = key;
      entry.gx = gx;
      entry.gy = gy;
      entry.lastTick = currentTick | 0;
    }

    this._computeField(entry, walkable);
    return entry;
  }

  _computeField(entry, walkable) {
    const dist = entry.dist;
    const vx = entry.vx;
    const vy = entry.vy;
    const buckets = this.buckets;
    const bucketLen = this.bucketLen;

    dist.fill(INF_COST);
    bucketLen.fill(0);

    const goalIdx = (entry.gy * MAP_W + entry.gx) | 0;
    dist[goalIdx] = 0;
    buckets[0][0] = goalIdx;
    bucketLen[0] = 1;

    let remaining = 1;
    let curCost = 0;

    // Dial's Bucket-Queue Dijkstra (100% deterministic integer order!)
    while (remaining > 0) {
      const bi = curCost & BUCKET_MASK;
      const len = bucketLen[bi];
      if (len === 0) {
        curCost++;
        continue;
      }
      const arr = buckets[bi];
      // Process bucket completely; new pushes into other buckets will be visited later.
      bucketLen[bi] = 0;
      remaining -= len;

      for (let i = 0; i < len; i++) {
        const idx = arr[i];
        const d = dist[idx];
        if (d !== curCost) continue; // stale duplicate entry

        const x = idx & (MAP_W - 1);
        const y = idx >> 7; // MAP_W === 128

        // Cardinal neighbors (0..3)
        const wR = x + 1 < MAP_W && walkable[idx + 1] !== 0;
        const wL = x > 0 && walkable[idx - 1] !== 0;
        const wD = y + 1 < MAP_H && walkable[idx + MAP_W] !== 0;
        const wU = y > 0 && walkable[idx - MAP_W] !== 0;

        const c10 = (d + 10) | 0;
        if (wR) {
          const ni = idx + 1;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wL) {
          const ni = idx - 1;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wD) {
          const ni = idx + MAP_W;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wU) {
          const ni = idx - MAP_W;
          if (c10 < dist[ni]) {
            dist[ni] = c10;
            const nb = c10 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }

        // Diagonal neighbors (strictly no corner cutting: both flanking cardinals must be walkable)
        const c14 = (d + 14) | 0;
        if (wR && wD) {
          const ni = idx + MAP_W + 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wL && wD) {
          const ni = idx + MAP_W - 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wR && wU) {
          const ni = idx - MAP_W + 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
        if (wL && wU) {
          const ni = idx - MAP_W - 1;
          if (walkable[ni] && c14 < dist[ni]) {
            dist[ni] = c14;
            const nb = c14 & BUCKET_MASK;
            const nl = bucketLen[nb];
            if (nl < 4096) { buckets[nb][nl] = ni; bucketLen[nb] = nl + 1; remaining++; }
          }
        }
      }
      curCost++;
    }

    // Compute smooth, wall-safe, multi-lane flow vectors (FP_ONE = 256 scale)
    for (let y = 0; y < MAP_H; y++) {
      const row = y * MAP_W;
      for (let x = 0; x < MAP_W; x++) {
        const idx = row + x;
        const dc = dist[idx];
        if (dc === 0 || dc >= INF_COST) {
          vx[idx] = 0;
          vy[idx] = 0;
          continue;
        }

        const wL = x > 0 && dist[idx - 1] < INF_COST;
        const wR = x + 1 < MAP_W && dist[idx + 1] < INF_COST;
        const wU = y > 0 && dist[idx - MAP_W] < INF_COST;
        const wD = y + 1 < MAP_H && dist[idx + MAP_W] < INF_COST;

        const cL = wL ? dist[idx - 1] : dc;
        const cR = wR ? dist[idx + 1] : dc;
        const cU = wU ? dist[idx - MAP_W] : dc;
        const cD = wD ? dist[idx + MAP_W] : dc;

        let gx = (cL - cR) | 0;
        let gy = (cU - cD) | 0;

        // Strictly prevent vector from pointing into an unwalkable cardinal neighbor!
        // This guarantees parallel multi-lane bridge flow & smooth riverbank gliding!
        if (!wR && gx > 0) gx = 0;
        if (!wL && gx < 0) gx = 0;
        if (!wD && gy > 0) gy = 0;
        if (!wU && gy < 0) gy = 0;

        // Also guard against diagonal wall corners: if moving diagonally toward a blocked corner,
        // deflect cleanly along the lower-cost cardinal axis so units never snag on bridge posts!
        if (gx > 0 && gy > 0 && (!wR || !wD || dist[idx + MAP_W + 1] >= INF_COST)) {
          if (cR <= cD) gy = 0; else gx = 0;
        } else if (gx < 0 && gy > 0 && (!wL || !wD || dist[idx + MAP_W - 1] >= INF_COST)) {
          if (cL <= cD) gy = 0; else gx = 0;
        } else if (gx > 0 && gy < 0 && (!wR || !wU || dist[idx - MAP_W + 1] >= INF_COST)) {
          if (cR <= cU) gy = 0; else gx = 0;
        } else if (gx < 0 && gy < 0 && (!wL || !wU || dist[idx - MAP_W - 1] >= INF_COST)) {
          if (cL <= cU) gy = 0; else gx = 0;
        }

        if (gx === 0 && gy === 0) {
          // Fallback: point directly to best reachable neighbor
          let bestD = dc;
          let bestDir = -1;
          for (let k = 0; k < 8; k++) {
            const nx = x + DIR_DX[k];
            const ny = y + DIR_DY[k];
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            // Disallow corner-cut fallback
            if (k >= 4) {
              if (!walkable[row + nx] || !walkable[ny * MAP_W + x]) continue;
            }
            const nd = dist[ny * MAP_W + nx];
            if (nd < bestD) {
              bestD = nd;
              bestDir = k;
            }
          }
          if (bestDir >= 0) {
            vx[idx] = DIR_VX[bestDir];
            vy[idx] = DIR_VY[bestDir];
          } else {
            vx[idx] = 0;
            vy[idx] = 0;
          }
        } else {
          const len = ihypot(gx, gy);
          if (len > 0) {
            vx[idx] = ((Math.imul(gx, FP_ONE) / len) | 0);
            vy[idx] = ((Math.imul(gy, FP_ONE) / len) | 0);
          } else {
            vx[idx] = 0;
            vy[idx] = 0;
          }
        }
      }
    }
  }
}

exports.FlowFieldCache = FlowFieldCache;
exports.INF_COST = INF_COST;
  };
  __modules["sim/sim.js"] = function(exports) {
// Core deterministic fixed-point RTS simulation engine (20Hz fixed tick).
// Pure integer / fixed-point math only. Zero Math.random, Math.sin, Date, or performance calls.
const { FP_ONE, FP_SHIFT, TILE_FP, TILE_FP_HALF, TILE_FP_SHIFT,
  ANGLE_MASK, iabs, imin, imax, iclamp, isqrt32, ihypot, iatan2, angleDiff,
  tileToFP, fpToTile, fpmul, } = __require("sim/fixed.js");
const { DeterministicRNG } = __require("sim/rng.js");
const { MAP_W, MAP_H, MAP_TILES, MAP_FP_W, MAP_FP_H,
  MAX_UNITS, MAX_BUILDINGS, MAX_RESOURCES, MAX_PROJECTILES,
  MAX_ORDERS, MAX_PROD_QUEUE, MAX_SUPPLY,
  BLD_ID_OFFSET, RES_ID_OFFSET,
  TERRAIN_WATER, TERRAIN_BRIDGE, TERRAIN_HIGH,
  FOG_UNEXPLORED, FOG_EXPLORED, FOG_VISIBLE,
  TAG_STRUCTURE, RES_CRYSTAL, RES_FLUX,
  U_HARVESTER, U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY,
  B_NEXUS, B_PYLON, B_REFINERY, B_BARRACKS, B_FOUNDRY, B_TURRET,
  ORD_NONE, ORD_MOVE, ORD_ATTACK_MOVE, ORD_ATTACK_TARGET, ORD_PATROL, ORD_HOLD, ORD_HARVEST, ORD_BUILD,
  HARV_TO_RES, HARV_MINING, HARV_RETURNING,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_TARGET, CMD_PATROL, CMD_HOLD, CMD_STOP,
  CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_CANCEL_TRAIN, CMD_RALLY,
  PROJ_TURRET,
  UNIT_DEFS, BUILDING_DEFS, } = __require("sim/constants.js");
const { createMapData } = __require("sim/map.js");
const { FlowFieldCache, INF_COST } = __require("sim/flowfield.js");
// Precomputed integer circle offsets for vision radii 1..13 (pure integer, no Math.sqrt)
const VISION_OFFSETS = [];
for (let r = 0; r <= 14; r++) {
  const arr = [];
  const r2 = (r * r + r) | 0; // slightly rounded integer disc
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r2) {
        arr.push(dx, dy);
      }
    }
  }
  VISION_OFFSETS.push(new Int8Array(arr));
}

const COARSE_SHIFT = 2; // 4 tiles per coarse cell -> 32x32 grid
const COARSE_W = MAP_W >> COARSE_SHIFT; // 32
const COARSE_H = MAP_H >> COARSE_SHIFT; // 32
const COARSE_CELLS = COARSE_W * COARSE_H; // 1024

class Simulation {
  constructor(seed = 1337, mapId = 'skirmish', options = {}) {
    this.seed = seed | 0;
    this.mapId = mapId;
    this.ignoreSupplyCap = options.ignoreSupplyCap ? 1 : 0;
    this.enableFog = options.enableFog === false ? 0 : 1;

    this.map = createMapData(mapId);
    this.walkable = new Uint8Array(MAP_TILES);
    this.walkable.set(this.map.baseWalkable);
    this.buildingAtTile = new Int16Array(MAP_TILES);
    this.buildingAtTile.fill(-1);

    this.terrainVersion = 1;
    this.flowCache = new FlowFieldCache();

    this.tick = 0;
    this.rng = new DeterministicRNG(this.seed);
    this.nextOrderId = 1;
    this.winner = -1; // -1 = ongoing, 0 = blue, 1 = red, 2 = draw

    // Players (0 = Blue / Human or AI-0, 1 = Red / AI-1)
    this.minerals = new Int32Array(2);
    this.gas = new Int32Array(2);
    this.supplyUsed = new Int32Array(2);
    this.supplyCap = new Int32Array(2);
    this.totalKills = new Int32Array(2);
    this.totalLosses = new Int32Array(2);
    this.totalHarvested = new Int32Array(2);

    // Fog of war per team
    this.fog = [new Uint8Array(MAP_TILES), new Uint8Array(MAP_TILES)];
    // Temporary high-ground fire reveal timers per team
    this.revealTimer = [new Uint8Array(MAP_TILES), new Uint8Array(MAP_TILES)];
    // Vision dedup stamp per tick (not needed in hash, cleared/reused inside updateFog)
    this._visionStamp = new Int32Array(MAP_TILES);
    this._visionStampId = 1;

    // --- Units SoA ---
    this.unitHighWater = 0;
    this.unitCount = 0;
    this.uAlive = new Uint8Array(MAX_UNITS);
    this.uTeam = new Uint8Array(MAX_UNITS);
    this.uType = new Uint8Array(MAX_UNITS);
    this.uX = new Int32Array(MAX_UNITS);
    this.uY = new Int32Array(MAX_UNITS);
    this.uPrevX = new Int32Array(MAX_UNITS);
    this.uPrevY = new Int32Array(MAX_UNITS);
    this.uAngle = new Int16Array(MAX_UNITS);
    this.uPrevAngle = new Int16Array(MAX_UNITS);
    this.uTurretAngle = new Int16Array(MAX_UNITS);
    this.uPrevTurretAngle = new Int16Array(MAX_UNITS);
    this.uHp = new Int32Array(MAX_UNITS);
    this.uCooldown = new Int16Array(MAX_UNITS);
    this.uAttackFlash = new Uint8Array(MAX_UNITS);
    this.uTargetId = new Int32Array(MAX_UNITS);
    this.uCarryType = new Uint8Array(MAX_UNITS);
    this.uCarryAmt = new Int16Array(MAX_UNITS);
    this.uHarvestState = new Uint8Array(MAX_UNITS);
    this.uHarvestTimer = new Int16Array(MAX_UNITS);
    this.uMoveOrderId = new Int32Array(MAX_UNITS);
    this.uLastArrivedOrderId = new Int32Array(MAX_UNITS);
    this.uArrivalRadius = new Int32Array(MAX_UNITS);
    this.uStuckTicks = new Int16Array(MAX_UNITS);
    this.uIsMoving = new Uint8Array(MAX_UNITS);
    this.uPatrolOx = new Int32Array(MAX_UNITS);
    this.uPatrolOy = new Int32Array(MAX_UNITS);

    // Per-unit Order Queue (MAX_UNITS * MAX_ORDERS)
    this.uOrderCount = new Uint8Array(MAX_UNITS);
    this.uOrderType = new Uint8Array(MAX_UNITS * MAX_ORDERS);
    this.uOrderX = new Int32Array(MAX_UNITS * MAX_ORDERS);
    this.uOrderY = new Int32Array(MAX_UNITS * MAX_ORDERS);
    this.uOrderArg = new Int32Array(MAX_UNITS * MAX_ORDERS);

    // --- Buildings SoA ---
    this.buildingHighWater = 0;
    this.buildingCount = 0;
    this.bAlive = new Uint8Array(MAX_BUILDINGS);
    this.bTeam = new Uint8Array(MAX_BUILDINGS);
    this.bType = new Uint8Array(MAX_BUILDINGS);
    this.bTileX = new Int16Array(MAX_BUILDINGS);
    this.bTileY = new Int16Array(MAX_BUILDINGS);
    this.bX = new Int32Array(MAX_BUILDINGS);
    this.bY = new Int32Array(MAX_BUILDINGS);
    this.bHp = new Int32Array(MAX_BUILDINGS);
    this.bBuilt = new Uint8Array(MAX_BUILDINGS);
    this.bBuildProg = new Int32Array(MAX_BUILDINGS);
    this.bCooldown = new Int16Array(MAX_BUILDINGS);
    this.bAngle = new Int16Array(MAX_BUILDINGS);
    this.bRallyX = new Int32Array(MAX_BUILDINGS);
    this.bRallyY = new Int32Array(MAX_BUILDINGS);
    this.bRallyTarget = new Int32Array(MAX_BUILDINGS);
    this.bGeyserId = new Int16Array(MAX_BUILDINGS);
    this.bQueueCount = new Uint8Array(MAX_BUILDINGS);
    this.bQueueType = new Uint8Array(MAX_BUILDINGS * MAX_PROD_QUEUE);
    this.bQueueProg = new Int32Array(MAX_BUILDINGS);

    // --- Resources SoA ---
    this.resourceCount = 0;
    this.rAlive = new Uint8Array(MAX_RESOURCES);
    this.rType = new Uint8Array(MAX_RESOURCES);
    this.rTileX = new Int16Array(MAX_RESOURCES);
    this.rTileY = new Int16Array(MAX_RESOURCES);
    this.rX = new Int32Array(MAX_RESOURCES);
    this.rY = new Int32Array(MAX_RESOURCES);
    this.rAmount = new Int32Array(MAX_RESOURCES);
    this.rRefineryId = new Int16Array(MAX_RESOURCES);

    // --- Projectiles SoA ---
    this.projHighWater = 0;
    this.projCount = 0;
    this.pAlive = new Uint8Array(MAX_PROJECTILES);
    this.pTeam = new Uint8Array(MAX_PROJECTILES);
    this.pStyle = new Uint8Array(MAX_PROJECTILES);
    this.pBonusTag = new Uint8Array(MAX_PROJECTILES);
    this.pFromElev = new Uint8Array(MAX_PROJECTILES);
    this.pX = new Int32Array(MAX_PROJECTILES);
    this.pY = new Int32Array(MAX_PROJECTILES);
    this.pPrevX = new Int32Array(MAX_PROJECTILES);
    this.pPrevY = new Int32Array(MAX_PROJECTILES);
    this.pTargetX = new Int32Array(MAX_PROJECTILES);
    this.pTargetY = new Int32Array(MAX_PROJECTILES);
    this.pTargetId = new Int32Array(MAX_PROJECTILES);
    this.pSpeed = new Int32Array(MAX_PROJECTILES);
    this.pDmg = new Int32Array(MAX_PROJECTILES);
    this.pBonusDmg = new Int32Array(MAX_PROJECTILES);
    this.pSplash = new Int32Array(MAX_PROJECTILES);
    this.pLife = new Int16Array(MAX_PROJECTILES);

    // --- Spatial Hash Grids (rebuilt each tick, zero allocation) ---
    this._cellHead = new Int32Array(MAP_TILES);
    this._cellNext = new Int32Array(MAX_UNITS);
    this._tileDensity = new Uint8Array(MAP_TILES);
    this._teamCellHead0 = new Int32Array(COARSE_CELLS);
    this._teamCellHead1 = new Int32Array(COARSE_CELLS);
    this._teamCellNext = new Int32Array(MAX_UNITS);

    // --- Transient Visual / Audio Events (purely for renderer/SFX, never read by sim!) ---
    this.collectEvents = options.collectEvents ? 1 : 0;
    this.events = []; // { type: 'fire'|'hit'|'die'|'explode'|'alert'|'train'|'build', x, y, style, team }
    this.lastAlertX = [0, 0];
    this.lastAlertY = [0, 0];
    this.lastAlertTick = [-999, -999];

    // Setup map resources
    this._initMapResources();
  }

  _initMapResources() {
    const mres = this.map.resources;
    this.resourceCount = 0;
    for (let i = 0; i < mres.length && i < MAX_RESOURCES; i++) {
      const mr = mres[i];
      const r = this.resourceCount++;
      this.rAlive[r] = 1;
      this.rType[r] = mr.type;
      this.rTileX[r] = mr.tx;
      this.rTileY[r] = mr.ty;
      this.rX[r] = tileToFP(mr.tx);
      this.rY[r] = tileToFP(mr.ty);
      this.rAmount[r] = mr.amount | 0;
      this.rRefineryId[r] = -1;
    }
  }

  // Standard 2-player skirmish setup (symmetric starting bases & workers)
  setupSkirmish() {
    this.minerals[0] = 200;
    this.minerals[1] = 200;
    this.gas[0] = 0;
    this.gas[1] = 0;

    // P0 Main at (16, 16), P1 Main at (111, 111)
    const b0 = this.spawnBuilding(0, B_NEXUS, 14, 14, true);
    const b1 = this.spawnBuilding(1, B_NEXUS, 109, 109, true);

    // Spawn 6 workers per player and auto-assign to harvest nearest crystals
    const wOffsets0 = [[13, 18], [15, 18], [17, 18], [18, 16], [18, 14], [14, 12]];
    const wOffsets1 = [[114, 109], [112, 109], [110, 109], [109, 111], [109, 113], [113, 115]];

    for (let i = 0; i < 6; i++) {
      const u0 = this.spawnUnit(0, U_HARVESTER, tileToFP(wOffsets0[i][0]), tileToFP(wOffsets0[i][1]));
      const r0 = this._findNearestResource(0, this.uX[u0], this.uY[u0], RES_CRYSTAL);
      if (r0 >= 0) this._setSingleOrder(u0, ORD_HARVEST, this.rX[r0], this.rY[r0], RES_ID_OFFSET + r0);

      const u1 = this.spawnUnit(1, U_HARVESTER, tileToFP(wOffsets1[i][0]), tileToFP(wOffsets1[i][1]));
      const r1 = this._findNearestResource(1, this.uX[u1], this.uY[u1], RES_CRYSTAL);
      if (r1 >= 0) this._setSingleOrder(u1, ORD_HARVEST, this.rX[r1], this.rY[r1], RES_ID_OFFSET + r1);
    }

    // Set initial rally points toward nearby crystal patch
    if (b0 >= 0) {
      const r0 = this._findNearestResource(0, this.bX[b0], this.bY[b0], RES_CRYSTAL);
      if (r0 >= 0) {
        this.bRallyX[b0] = this.rX[r0];
        this.bRallyY[b0] = this.rY[r0];
        this.bRallyTarget[b0] = RES_ID_OFFSET + r0;
      }
    }
    if (b1 >= 0) {
      const r1 = this._findNearestResource(1, this.bX[b1], this.bY[b1], RES_CRYSTAL);
      if (r1 >= 0) {
        this.bRallyX[b1] = this.rX[r1];
        this.bRallyY[b1] = this.rY[r1];
        this.bRallyTarget[b1] = RES_ID_OFFSET + r1;
      }
    }

    this._recomputeSupply();
    this._updateFog();
  }

  // Setup 500 vs 500 stress battle (1,000 units on one screen!)
  setupStressBattle() {
    this.ignoreSupplyCap = 1;
    this.enableFog = 0;
    this.fog[0].fill(FOG_VISIBLE);
    this.fog[1].fill(FOG_VISIBLE);
    this.minerals[0] = 9999;
    this.minerals[1] = 9999;

    // Balanced 500-unit combined-arms army per side
    // 200 Troopers, 110 Lancers, 80 Pyros, 70 Railwalkers, 40 Artillery = 500 units!
    const roster = [
      { type: U_LANCER, count: 110 },     // front flankers
      { type: U_PYRO, count: 80 },        // front line
      { type: U_TROOPER, count: 200 },    // core infantry
      { type: U_RAILWALKER, count: 70 },  // heavy support
      { type: U_ARTILLERY, count: 40 },   // backline siege
    ];

    const ids0 = [];
    const ids1 = [];

    // Arrange neatly in 20 columns x 25 rows per side facing each other around map center (64, 64)
    const rows = 25;
    const spacingX = (12 * TILE_FP / 10) | 0; // 1.2 tiles
    const spacingY = (13 * TILE_FP / 10) | 0; // 1.3 tiles
    const baseY = tileToFP(48);

    let idx = 0;
    for (let r = 0; r < roster.length; r++) {
      const spec = roster[r];
      for (let k = 0; k < spec.count; k++) {
        const col = (idx / rows) | 0; // 0..19 (0 = frontmost!)
        const row = idx % rows;
        const jitterX = (((idx * 37) & 7) - 3) * FP_ONE;
        const jitterY = (((idx * 53) & 7) - 3) * FP_ONE;

        // Team 0 (Blue) on West side (x = 56 down to 33), facing East (angle 0)
        const x0 = (tileToFP(56) - Math.imul(col, spacingX) + jitterX) | 0;
        const y0 = (baseY + Math.imul(row, spacingY) + jitterY) | 0;
        const u0 = this.spawnUnit(0, spec.type, x0, y0);
        if (u0 >= 0) {
          this.uAngle[u0] = 0;
          this.uPrevAngle[u0] = 0;
          this.uTurretAngle[u0] = 0;
          this.uPrevTurretAngle[u0] = 0;
          ids0.push(u0);
        }

        // Team 1 (Red) on East side (x = 71 up to 94), facing West (angle 512)
        const x1 = (tileToFP(71) + Math.imul(col, spacingX) - jitterX) | 0;
        const y1 = (baseY + Math.imul(row, spacingY) - jitterY) | 0;
        const u1 = this.spawnUnit(1, spec.type, x1, y1);
        if (u1 >= 0) {
          this.uAngle[u1] = 512;
          this.uPrevAngle[u1] = 512;
          this.uTurretAngle[u1] = 512;
          this.uPrevTurretAngle[u1] = 512;
          ids1.push(u1);
        }
        idx++;
      }
    }

    // Issue Attack-Move commands right into enemy side
    this.applyCommand({ p: 0, type: CMD_ATTACK_MOVE, u: ids0, x: tileToFP(76), y: tileToFP(64), shift: 0 });
    this.applyCommand({ p: 1, type: CMD_ATTACK_MOVE, u: ids1, x: tileToFP(51), y: tileToFP(64), shift: 0 });
    this._recomputeSupply();
  }

  // Setup 500-unit narrow bridge crossing test
  setupBridgeTest(unitCount = 500) {
    this.ignoreSupplyCap = 1;
    this.enableFog = 0;
    this.fog[0].fill(FOG_VISIBLE);
    this.fog[1].fill(FOG_VISIBLE);

    const ids = [];
    const cols = 20;
    const rows = ((unitCount + cols - 1) / cols) | 0;
    const spacing = (14 * TILE_FP / 10) | 0;
    const startX = tileToFP(24);
    const startY = tileToFP(64) - ((Math.imul(rows - 1, spacing)) >> 1);

    for (let i = 0; i < unitCount; i++) {
      const col = i % cols;
      const row = (i / cols) | 0;
      const x = (startX + Math.imul(col, spacing)) | 0;
      const y = (startY + Math.imul(row, spacing)) | 0;
      // Mix of Troopers, Lancers, Pyros to test heterogeneous unit radii too!
      const utype = (i % 5 === 0) ? U_PYRO : (i % 3 === 0) ? U_LANCER : U_TROOPER;
      const u = this.spawnUnit(0, utype, x, y);
      if (u >= 0) ids.push(u);
    }

    // Single group Move command across the narrow bridge to East side (96, 64)
    this.applyCommand({ p: 0, type: CMD_MOVE, u: ids, x: tileToFP(96), y: tileToFP(64), shift: 0 });
    this._recomputeSupply();
    return ids;
  }

  // Spawn a unit at fixed-point (x, y)
  spawnUnit(team, type, x, y) {
    let slot = -1;
    for (let i = 0; i < MAX_UNITS; i++) {
      if (!this.uAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const def = UNIT_DEFS[type];
    x = iclamp(x | 0, TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
    y = iclamp(y | 0, TILE_FP * 2, MAP_FP_H - TILE_FP * 2);

    this.uAlive[slot] = 1;
    this.uTeam[slot] = team | 0;
    this.uType[slot] = type | 0;
    this.uX[slot] = x;
    this.uY[slot] = y;
    this.uPrevX[slot] = x;
    this.uPrevY[slot] = y;
    const initAng = team === 0 ? 128 : 640;
    this.uAngle[slot] = initAng;
    this.uPrevAngle[slot] = initAng;
    this.uTurretAngle[slot] = initAng;
    this.uPrevTurretAngle[slot] = initAng;
    this.uHp[slot] = def.maxHp | 0;
    this.uCooldown[slot] = 0;
    this.uAttackFlash[slot] = 0;
    this.uTargetId[slot] = -1;
    this.uCarryType[slot] = 0;
    this.uCarryAmt[slot] = 0;
    this.uHarvestState[slot] = HARV_TO_RES;
    this.uHarvestTimer[slot] = 0;
    this.uMoveOrderId[slot] = 0;
    this.uLastArrivedOrderId[slot] = 0;
    this.uArrivalRadius[slot] = TILE_FP;
    this.uStuckTicks[slot] = 0;
    this.uIsMoving[slot] = 0;
    this.uOrderCount[slot] = 0;
    this.uPatrolOx[slot] = x;
    this.uPatrolOy[slot] = y;

    this.unitCount++;
    if (slot >= this.unitHighWater) this.unitHighWater = slot + 1;
    this.supplyUsed[team] += def.supply;
    return slot;
  }

  // Spawn a building at top-left tile (tx, ty)
  spawnBuilding(team, type, tx, ty, instant = false) {
    let slot = -1;
    for (let i = 0; i < MAX_BUILDINGS; i++) {
      if (!this.bAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const def = BUILDING_DEFS[type];
    const sz = def.size;

    // Find geyser if refinery
    let geyserId = -1;
    if (def.needsGeyser) {
      geyserId = this._findGeyserUnderFootprint(tx, ty, sz);
      if (geyserId < 0) return -1;
    }

    this.bAlive[slot] = 1;
    this.bTeam[slot] = team | 0;
    this.bType[slot] = type | 0;
    this.bTileX[slot] = tx | 0;
    this.bTileY[slot] = ty | 0;
    const cx = ((tx << TILE_FP_SHIFT) + ((sz * TILE_FP) >> 1)) | 0;
    const cy = ((ty << TILE_FP_SHIFT) + ((sz * TILE_FP) >> 1)) | 0;
    this.bX[slot] = cx;
    this.bY[slot] = cy;
    this.bBuilt[slot] = instant ? 1 : 0;
    this.bBuildProg[slot] = instant ? def.buildTicks : 0;
    this.bHp[slot] = instant ? def.maxHp : imax(1, (def.maxHp / 10) | 0);
    this.bCooldown[slot] = 0;
    this.bAngle[slot] = team === 0 ? 128 : 640;
    this.bRallyX[slot] = iclamp(cx + (team === 0 ? sz * TILE_FP : -sz * TILE_FP), TILE_FP * 3, MAP_FP_W - TILE_FP * 3);
    this.bRallyY[slot] = iclamp(cy + (team === 0 ? sz * TILE_FP : -sz * TILE_FP), TILE_FP * 3, MAP_FP_H - TILE_FP * 3);
    this.bRallyTarget[slot] = -1;
    this.bGeyserId[slot] = geyserId;
    this.bQueueCount[slot] = 0;
    this.bQueueProg[slot] = 0;

    if (geyserId >= 0) {
      this.rRefineryId[geyserId] = slot;
    }

    // Mark footprint unwalkable
    for (let dy = 0; dy < sz; dy++) {
      for (let dx = 0; dx < sz; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (idx >= 0 && idx < MAP_TILES) {
          this.walkable[idx] = 0;
          this.buildingAtTile[idx] = slot;
        }
      }
    }
    this.terrainVersion++;
    this.buildingCount++;
    if (slot >= this.buildingHighWater) this.buildingHighWater = slot + 1;
    if (instant) {
      this._recomputeSupply();
    }
    return slot;
  }

  _findGeyserUnderFootprint(tx, ty, sz) {
    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r] || this.rType[r] !== RES_FLUX) continue;
      if (this.rRefineryId[r] >= 0) continue;
      const rx = this.rTileX[r];
      const ry = this.rTileY[r];
      if (rx >= tx - 1 && rx <= tx + sz && ry >= ty - 1 && ry <= ty + sz) {
        return r;
      }
    }
    return -1;
  }

  canPlaceBuilding(team, type, tx, ty) {
    const def = BUILDING_DEFS[type];
    if (!def) return false;
    const sz = def.size;
    if (tx < 2 || ty < 2 || tx + sz > MAP_W - 2 || ty + sz > MAP_H - 2) return false;

    // Check prerequisite building
    if (def.prereq >= 0 && !this.hasCompletedBuilding(team, def.prereq)) return false;

    // If refinery, must sit on an available Flux geyser
    if (def.needsGeyser) {
      const g = this._findGeyserUnderFootprint(tx, ty, sz);
      if (g < 0) return false;
      // Snap check: check tiles walkable (except geyser itself)
      for (let dy = 0; dy < sz; dy++) {
        for (let dx = 0; dx < sz; dx++) {
          const idx = (ty + dy) * MAP_W + (tx + dx);
          if (!this.walkable[idx]) return false;
        }
      }
      return true;
    }

    // All tiles must be walkable, flat same elevation (not bridge/water), and not overlapping resources
    const baseElev = this.map.elevation[ty * MAP_W + tx];
    for (let dy = 0; dy < sz; dy++) {
      for (let dx = 0; dx < sz; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (!this.walkable[idx]) return false;
        if (this.map.terrain[idx] === TERRAIN_BRIDGE || this.map.terrain[idx] === TERRAIN_WATER) return false;
        if (this.map.elevation[idx] !== baseElev) return false;
      }
    }

    // Don't block crystal patches or geysers directly
    const pad = type === B_NEXUS ? 2 : 1;
    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r]) continue;
      const rx = this.rTileX[r];
      const ry = this.rTileY[r];
      if (rx >= tx - pad && rx < tx + sz + pad && ry >= ty - pad && ry < ty + sz + pad) {
        return false;
      }
    }

    return true;
  }

  hasCompletedBuilding(team, bType) {
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (this.bAlive[b] && this.bTeam[b] === team && this.bType[b] === bType && this.bBuilt[b]) {
        return true;
      }
    }
    return false;
  }

  _recomputeSupply() {
    this.supplyUsed[0] = 0;
    this.supplyUsed[1] = 0;
    this.supplyCap[0] = 0;
    this.supplyCap[1] = 0;
    for (let u = 0; u < this.unitHighWater; u++) {
      if (!this.uAlive[u]) continue;
      this.supplyUsed[this.uTeam[u]] += UNIT_DEFS[this.uType[u]].supply;
    }
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b] || !this.bBuilt[b]) continue;
      const t = this.bTeam[b];
      this.supplyCap[t] = imin(MAX_SUPPLY, this.supplyCap[t] + BUILDING_DEFS[this.bType[b]].supplyProvided);
    }
  }

  // --- Command Execution (shared identically by Human, AI, and Replay!) ---
  applyCommand(cmd) {
    if (!cmd) return;
    const team = cmd.p | 0;
    const type = cmd.type | 0;
    const shift = cmd.shift ? 1 : 0;

    if (type === CMD_MOVE || type === CMD_ATTACK_MOVE || type === CMD_PATROL) {
      const units = cmd.u;
      if (!units || units.length === 0) return;
      const gx = iclamp(cmd.x | 0, TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
      const gy = iclamp(cmd.y | 0, TILE_FP * 2, MAP_FP_H - TILE_FP * 2);

      // Count valid owned units in order to compute crowd arrival radius
      let validCount = 0;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u >= 0 && u < MAX_UNITS && this.uAlive[u] && this.uTeam[u] === team) validCount++;
      }
      if (validCount === 0) return;

      const orderId = this.nextOrderId++;
      // Crowd packing radius proportional to sqrt(N): comfortable 18px-per-unit circle radius
      const arrivalRadius = imax(
        (TILE_FP * 3) >> 2,
        imin(15 * TILE_FP, Math.imul(18 * FP_ONE, isqrt32(validCount)))
      );
      const ordType = type === CMD_MOVE ? ORD_MOVE : type === CMD_ATTACK_MOVE ? ORD_ATTACK_MOVE : ORD_PATROL;

      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this._pushOrder(u, ordType, gx, gy, orderId, shift, arrivalRadius);
      }
      return;
    }

    if (type === CMD_ATTACK_TARGET) {
      const units = cmd.u;
      const tid = cmd.target | 0;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this._pushOrder(u, ORD_ATTACK_TARGET, 0, 0, tid, shift, TILE_FP);
      }
      return;
    }

    if (type === CMD_HOLD) {
      const units = cmd.u;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this._pushOrder(u, ORD_HOLD, this.uX[u], this.uY[u], 0, shift, TILE_FP);
      }
      return;
    }

    if (type === CMD_STOP) {
      const units = cmd.u;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        this.uOrderCount[u] = 0;
        this.uTargetId[u] = -1;
        this.uIsMoving[u] = 0;
      }
      return;
    }

    if (type === CMD_HARVEST) {
      const units = cmd.u;
      const target = cmd.target | 0;
      if (!units) return;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        if (!UNIT_DEFS[this.uType[u]].isWorker) continue;
        this._pushOrder(u, ORD_HARVEST, 0, 0, target, shift, TILE_FP);
        if (!shift) {
          this.uHarvestState[u] = this.uCarryAmt[u] > 0 ? HARV_RETURNING : HARV_TO_RES;
        }
      }
      return;
    }

    if (type === CMD_BUILD) {
      const units = cmd.u;
      const bType = cmd.bType | 0;
      const tx = cmd.tx | 0;
      const ty = cmd.ty | 0;
      if (!units || units.length === 0) return;
      // Pick closest valid worker from selection
      const gx = tileToFP(tx + (BUILDING_DEFS[bType].size >> 1));
      const gy = tileToFP(ty + (BUILDING_DEFS[bType].size >> 1));
      let bestU = -1;
      let bestD = 0x7fffffff;
      for (let i = 0; i < units.length; i++) {
        const u = units[i] | 0;
        if (u < 0 || u >= MAX_UNITS || !this.uAlive[u] || this.uTeam[u] !== team) continue;
        if (!UNIT_DEFS[this.uType[u]].isWorker) continue;
        const d = ihypot(this.uX[u] - gx, this.uY[u] - gy);
        if (d < bestD) { bestD = d; bestU = u; }
      }
      if (bestU < 0) return;
      // Encode (tx, ty) in orderX/orderY and bType in arg
      this._pushOrder(bestU, ORD_BUILD, tx, ty, bType, shift, TILE_FP);
      return;
    }

    if (type === CMD_TRAIN) {
      const buildings = cmd.b;
      const uType = cmd.uType | 0;
      const uDef = UNIT_DEFS[uType];
      if (!buildings || !uDef) return;

      // Pick the building among selected that can train uType with the shortest queue (SC2 smart prod!)
      let bestB = -1;
      let bestQ = MAX_PROD_QUEUE;
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i] | 0;
        if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] !== team || !this.bBuilt[b]) continue;
        if (this.bType[b] !== uDef.trainedAt) continue;
        const qc = this.bQueueCount[b];
        if (qc < bestQ) { bestQ = qc; bestB = b; }
      }
      if (bestB < 0 || bestQ >= MAX_PROD_QUEUE) return;
      if (this.minerals[team] < uDef.costM || this.gas[team] < uDef.costG) return;

      this.minerals[team] -= uDef.costM;
      this.gas[team] -= uDef.costG;
      this.bQueueType[bestB * MAX_PROD_QUEUE + bestQ] = uType;
      this.bQueueCount[bestB] = bestQ + 1;
      return;
    }

    if (type === CMD_CANCEL_TRAIN) {
      const b = cmd.bId | 0;
      const slot = cmd.slot | 0;
      if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] !== team) return;
      const qc = this.bQueueCount[b];
      if (slot < 0 || slot >= qc) return;
      const base = b * MAX_PROD_QUEUE;
      const uType = this.bQueueType[base + slot];
      const uDef = UNIT_DEFS[uType];
      this.minerals[team] += uDef.costM;
      this.gas[team] += uDef.costG;
      for (let k = slot; k < qc - 1; k++) {
        this.bQueueType[base + k] = this.bQueueType[base + k + 1];
      }
      this.bQueueCount[b] = qc - 1;
      if (slot === 0) this.bQueueProg[b] = 0;
      return;
    }

    if (type === CMD_RALLY) {
      const buildings = cmd.b;
      if (!buildings) return;
      const rx = iclamp(cmd.x | 0, TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
      const ry = iclamp(cmd.y | 0, TILE_FP * 2, MAP_FP_H - TILE_FP * 2);
      const target = cmd.target !== undefined ? (cmd.target | 0) : -1;
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i] | 0;
        if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] !== team) continue;
        this.bRallyX[b] = rx;
        this.bRallyY[b] = ry;
        this.bRallyTarget[b] = target;
      }
      return;
    }
  }

  _setSingleOrder(u, oType, ox, oy, arg) {
    const base = u * MAX_ORDERS;
    this.uOrderCount[u] = 1;
    this.uOrderType[base] = oType;
    this.uOrderX[base] = ox | 0;
    this.uOrderY[base] = oy | 0;
    this.uOrderArg[base] = arg | 0;
  }

  _pushOrder(u, oType, ox, oy, arg, shift, arrivalRadius) {
    const base = u * MAX_ORDERS;
    if (!shift || this.uOrderCount[u] === 0) {
      this.uOrderCount[u] = 1;
      this.uOrderType[base] = oType;
      this.uOrderX[base] = ox | 0;
      this.uOrderY[base] = oy | 0;
      this.uOrderArg[base] = arg | 0;
      this.uTargetId[u] = -1;
      this.uStuckTicks[u] = 0;
      if (oType === ORD_MOVE || oType === ORD_ATTACK_MOVE || oType === ORD_PATROL) {
        this.uMoveOrderId[u] = arg | 0;
        this.uArrivalRadius[u] = arrivalRadius | 0;
      }
      if (oType === ORD_PATROL) {
        this.uPatrolOx[u] = this.uX[u];
        this.uPatrolOy[u] = this.uY[u];
      }
    } else {
      let c = this.uOrderCount[u];
      if (c >= MAX_ORDERS) c = MAX_ORDERS - 1;
      this.uOrderType[base + c] = oType;
      this.uOrderX[base + c] = ox | 0;
      this.uOrderY[base + c] = oy | 0;
      this.uOrderArg[base + c] = arg | 0;
      if (c < MAX_ORDERS) this.uOrderCount[u] = c + 1;
      if (oType === ORD_MOVE || oType === ORD_ATTACK_MOVE) {
        this.uArrivalRadius[u] = arrivalRadius | 0;
      }
    }
  }

  _popOrder(u) {
    const c = this.uOrderCount[u];
    if (c <= 0) return;
    const base = u * MAX_ORDERS;
    if (c === 1) {
      this.uOrderCount[u] = 0;
      this.uIsMoving[u] = 0;
      return;
    }
    for (let k = 0; k < c - 1; k++) {
      this.uOrderType[base + k] = this.uOrderType[base + k + 1];
      this.uOrderX[base + k] = this.uOrderX[base + k + 1];
      this.uOrderY[base + k] = this.uOrderY[base + k + 1];
      this.uOrderArg[base + k] = this.uOrderArg[base + k + 1];
    }
    this.uOrderCount[u] = c - 1;
    this.uTargetId[u] = -1;
    this.uStuckTicks[u] = 0;
    const nextType = this.uOrderType[base];
    if (nextType === ORD_MOVE || nextType === ORD_ATTACK_MOVE) {
      this.uMoveOrderId[u] = this.uOrderArg[base];
    } else if (nextType === ORD_PATROL) {
      this.uPatrolOx[u] = this.uX[u];
      this.uPatrolOy[u] = this.uY[u];
    }
  }

  // --- Main Fixed 20Hz Simulation Step ---
  step() {
    this.tick = (this.tick + 1) | 0;
    if (this.collectEvents) this.events.length = 0;

    // 1. Save previous positions/angles for render interpolation
    const uhw = this.unitHighWater;
    for (let u = 0; u < uhw; u++) {
      if (!this.uAlive[u]) continue;
      this.uPrevX[u] = this.uX[u];
      this.uPrevY[u] = this.uY[u];
      this.uPrevAngle[u] = this.uAngle[u];
      this.uPrevTurretAngle[u] = this.uTurretAngle[u];
      if (this.uCooldown[u] > 0) this.uCooldown[u]--;
      if (this.uAttackFlash[u] > 0) this.uAttackFlash[u]--;
    }

    // 2. Rebuild spatial hash grids (fine 1-tile grid + coarse per-team 4-tile grid)
    this._rebuildSpatialGrids();

    // 3. Update Fog of War (every 2 ticks -> 10Hz, deterministic!)
    if (this.enableFog && ((this.tick & 1) === 0 || this.tick === 1)) {
      this._updateFog();
    }

    // 4. Update Buildings (production queues + turret attacks)
    this._stepBuildings();

    // 5. Update Units (orders, harvesting, building, combat, flow-field steering)
    this._stepUnits();

    // 6. Rebuild fine spatial grid & run 2-pass PBD collision separation + wall clamping
    this._rebuildFineGrid();
    this._resolveCollisions(0);
    this._rebuildFineGrid();
    this._resolveCollisions(1);

    // 7. Update Projectiles & apply splash/direct hits
    this._stepProjectiles();

    // 8. Check victory condition (every 20 ticks, skip in bridge_test/stress_arena without buildings)
    if ((this.tick % 20) === 0 && this.winner < 0 && this.mapId === 'skirmish') {
      this._checkVictory();
    }
  }

  _rebuildSpatialGrids() {
    this._cellHead.fill(-1);
    this._tileDensity.fill(0);
    this._teamCellHead0.fill(-1);
    this._teamCellHead1.fill(-1);

    const uhw = this.unitHighWater;
    const uAlive = this.uAlive;
    const uX = this.uX;
    const uY = this.uY;
    const uTeam = this.uTeam;
    const td = this._tileDensity;

    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      const tx = iclamp(uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const ty = iclamp(uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
      const ci = (ty * MAP_W + tx) | 0;
      this._cellNext[u] = this._cellHead[ci];
      this._cellHead[ci] = u;
      if (td[ci] < 255) td[ci]++;

      const cci = ((ty >> COARSE_SHIFT) * COARSE_W + (tx >> COARSE_SHIFT)) | 0;
      if (uTeam[u] === 0) {
        this._teamCellNext[u] = this._teamCellHead0[cci];
        this._teamCellHead0[cci] = u;
      } else {
        this._teamCellNext[u] = this._teamCellHead1[cci];
        this._teamCellHead1[cci] = u;
      }
    }
  }

  _rebuildFineGrid() {
    this._cellHead.fill(-1);
    const uhw = this.unitHighWater;
    const uAlive = this.uAlive;
    const uX = this.uX;
    const uY = this.uY;
    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      const tx = iclamp(uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const ty = iclamp(uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
      const ci = (ty * MAP_W + tx) | 0;
      this._cellNext[u] = this._cellHead[ci];
      this._cellHead[ci] = u;
    }
  }

  _updateFog() {
    const elev = this.map.elevation;
    for (let team = 0; team < 2; team++) {
      const fog = this.fog[team];
      const rev = this.revealTimer[team];

      // Demote VISIBLE -> EXPLORED; keep active temporary fire-reveals visible
      for (let i = 0; i < MAP_TILES; i++) {
        if (fog[i] === FOG_VISIBLE) fog[i] = FOG_EXPLORED;
        if (rev[i] > 0) {
          rev[i] = (rev[i] - 2) > 0 ? (rev[i] - 2) : 0;
          if (rev[i] > 0) fog[i] = FOG_VISIBLE;
        }
      }

      // Stamp units (deduplicated per tile+radius via _visionStamp)
      const stampBase = (this._visionStampId += 16);
      const stamp = this._visionStamp;
      const uhw = this.unitHighWater;
      for (let u = 0; u < uhw; u++) {
        if (!this.uAlive[u] || this.uTeam[u] !== team) continue;
        const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
        const ti = ty * MAP_W + tx;
        const obsElev = elev[ti];
        const vr = imin(14, UNIT_DEFS[this.uType[u]].visionTiles + (obsElev >= 2 ? 1 : 0));
        const mark = stampBase + vr;
        if (stamp[ti] >= mark) continue;
        stamp[ti] = mark;

        const offs = VISION_OFFSETS[vr];
        for (let k = 0; k < offs.length; k += 2) {
          const nx = tx + offs[k];
          const ny = ty + offs[k + 1];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          // High-ground vision rule: low-ground observer cannot see higher elevation tiles!
          if (elev[ni] <= obsElev) {
            fog[ni] = FOG_VISIBLE;
          }
        }
      }

      // Stamp buildings
      const bhw = this.buildingHighWater;
      for (let b = 0; b < bhw; b++) {
        if (!this.bAlive[b] || this.bTeam[b] !== team) continue;
        const def = BUILDING_DEFS[this.bType[b]];
        const tx = iclamp(this.bX[b] >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const ty = iclamp(this.bY[b] >> TILE_FP_SHIFT, 0, MAP_H - 1);
        const ti = ty * MAP_W + tx;
        const obsElev = elev[ti];
        const vr = imin(14, (this.bBuilt[b] ? def.visionTiles : 6) + (obsElev >= 2 ? 1 : 0));
        const offs = VISION_OFFSETS[vr];
        for (let k = 0; k < offs.length; k += 2) {
          const nx = tx + offs[k];
          const ny = ty + offs[k + 1];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          if (elev[ni] <= obsElev) {
            fog[ni] = FOG_VISIBLE;
          }
        }
      }
    }
  }

  isTileVisibleTo(team, tx, ty) {
    if (!this.enableFog) return true;
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    return this.fog[team][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  isUnitVisibleTo(team, u) {
    if (!this.uAlive[u]) return false;
    if (this.uTeam[u] === team || !this.enableFog) return true;
    const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
    return this.fog[team][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  _stepBuildings() {
    const bhw = this.buildingHighWater;
    for (let b = 0; b < bhw; b++) {
      if (!this.bAlive[b]) continue;
      if (!this.bBuilt[b]) continue;

      const team = this.bTeam[b];
      const bType = this.bType[b];
      const def = BUILDING_DEFS[bType];

      // Production queue processing
      const qc = this.bQueueCount[b];
      if (qc > 0) {
        const base = b * MAX_PROD_QUEUE;
        const uType = this.bQueueType[base];
        const uDef = UNIT_DEFS[uType];
        // Wait if supply capped (unless ignoreSupplyCap)
        if (this.ignoreSupplyCap || (this.supplyUsed[team] + uDef.supply <= this.supplyCap[team])) {
          this.bQueueProg[b]++;
          if (this.bQueueProg[b] >= uDef.buildTicks) {
            // Find walkable spawn tile adjacent to building footprint
            const sp = this._findBuildingSpawnPoint(b);
            if (sp) {
              const nu = this.spawnUnit(team, uType, sp.x, sp.y);
              if (nu >= 0) {
                this.bQueueProg[b] = 0;
                for (let k = 0; k < qc - 1; k++) {
                  this.bQueueType[base + k] = this.bQueueType[base + k + 1];
                }
                this.bQueueCount[b] = qc - 1;
                if (this.collectEvents) {
                  this.events.push({ type: 'train', x: sp.x, y: sp.y, team, uType });
                }
                // Apply rally order!
                const rTarget = this.bRallyTarget[b];
                if (uDef.isWorker && rTarget >= RES_ID_OFFSET) {
                  const resIdx = rTarget - RES_ID_OFFSET;
                  if (resIdx >= 0 && resIdx < this.resourceCount && this.rAlive[resIdx]) {
                    this._setSingleOrder(nu, ORD_HARVEST, this.rX[resIdx], this.rY[resIdx], rTarget);
                  }
                } else if (uDef.isWorker && rTarget >= BLD_ID_OFFSET && rTarget < RES_ID_OFFSET) {
                  const rb = rTarget - BLD_ID_OFFSET;
                  if (rb >= 0 && rb < MAX_BUILDINGS && this.bAlive[rb] && this.bType[rb] === B_REFINERY) {
                    this._setSingleOrder(nu, ORD_HARVEST, this.bX[rb], this.bY[rb], rTarget);
                  }
                } else if (this.bRallyX[b] !== 0 || this.bRallyY[b] !== 0) {
                  const ord = uDef.isWorker ? ORD_MOVE : ORD_ATTACK_MOVE;
                  const oid = this.nextOrderId++;
                  this._pushOrder(nu, ord, this.bRallyX[b], this.bRallyY[b], oid, 0, TILE_FP * 2);
                }
              }
            }
          }
        }
      }

      // Turret defense firing
      if (def.dmg > 0) {
        if (this.bCooldown[b] > 0) {
          this.bCooldown[b]--;
        } else {
          const enemyU = this._findNearestEnemyUnit(team, this.bX[b], this.bY[b], def.range, 0);
          if (enemyU >= 0) {
            const dx = this.uX[enemyU] - this.bX[b];
            const dy = this.uY[enemyU] - this.bY[b];
            this.bAngle[b] = iatan2(dy, dx);
            this.bCooldown[b] = def.reloadTicks;
            const elev = this.map.elevation[this.bTileY[b] * MAP_W + this.bTileX[b]];
            this._spawnProjectile(
              team, PROJ_TURRET, this.bX[b], this.bY[b],
              this.uX[enemyU], this.uY[enemyU], enemyU,
              7600, def.dmg, def.bonusTag, def.bonusDmg, 0, elev
            );
            this._stampFireReveal(1 - team, this.bX[b], this.bY[b]);
            if (this.collectEvents) {
              this.events.push({ type: 'fire', x: this.bX[b], y: this.bY[b], style: PROJ_TURRET, team });
            }
          }
        }
      }
    }
  }

  _findBuildingSpawnPoint(b) {
    const tx = this.bTileX[b];
    const ty = this.bTileY[b];
    const sz = BUILDING_DEFS[this.bType[b]].size;
    const rx = this.bRallyX[b];
    const ry = this.bRallyY[b];

    let bestX = -1;
    let bestY = -1;
    let bestD = 0x7fffffff;

    for (let y = ty - 1; y <= ty + sz; y++) {
      for (let x = tx - 1; x <= tx + sz; x++) {
        if (x >= tx && x < tx + sz && y >= ty && y < ty + sz) continue;
        if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) continue;
        if (!this.walkable[y * MAP_W + x]) continue;
        const px = tileToFP(x);
        const py = tileToFP(y);
        const d = ihypot(px - rx, py - ry);
        if (d < bestD) {
          bestD = d;
          bestX = px;
          bestY = py;
        }
      }
    }
    if (bestX < 0) return null;
    return { x: bestX, y: bestY };
  }

  _stepUnits() {
    const uhw = this.unitHighWater;
    for (let u = 0; u < uhw; u++) {
      if (!this.uAlive[u]) continue;

      const team = this.uTeam[u];
      const uType = this.uType[u];
      const def = UNIT_DEFS[uType];
      const base = u * MAX_ORDERS;
      const oCount = this.uOrderCount[u];
      const oType = oCount > 0 ? this.uOrderType[base] : ORD_NONE;

      this.uIsMoving[u] = 0;

      // Handle Worker Build order
      if (oType === ORD_BUILD) {
        this._stepWorkerBuild(u, base, def);
        continue;
      }

      // Handle Worker Harvest order
      if (oType === ORD_HARVEST) {
        this._stepWorkerHarvest(u, base, def);
        continue;
      }

      // Handle Pure Move order (ignore combat, strictly move to destination)
      if (oType === ORD_MOVE) {
        const gx = this.uOrderX[base];
        const gy = this.uOrderY[base];
        const orderId = this.uOrderArg[base];
        if (this._moveUnitToward(u, gx, gy, def.speed, orderId, true)) {
          this.uLastArrivedOrderId[u] = orderId;
          this._popOrder(u);
        }
        continue;
      }

      // Handle Hold Position: never move, attack enemies in weapon range
      if (oType === ORD_HOLD) {
        const tid = this._acquireOrValidateTarget(u, def, def.range);
        if (tid >= 0) {
          this._tryAttackTarget(u, def, tid);
        }
        continue;
      }

      // Handle Explicit Attack Target order
      if (oType === ORD_ATTACK_TARGET) {
        const tid = this.uOrderArg[base];
        if (!this._isValidEnemyTarget(team, tid, false)) {
          this._popOrder(u);
          continue;
        }
        const pos = this._getTargetPos(tid);
        const targetRad = this._getTargetRadius(tid);
        const dist = ihypot(pos.x - this.uX[u], pos.y - this.uY[u]);
        const effRange = (def.range + targetRad) | 0;

        if (dist <= effRange && dist >= def.minRange) {
          this._tryAttackTarget(u, def, tid);
        } else if (dist < def.minRange) {
          // Artillery back away slightly if target inside minRange
          const awayX = iclamp(this.uX[u] - (pos.x - this.uX[u]), TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
          const awayY = iclamp(this.uY[u] - (pos.y - this.uY[u]), TILE_FP * 2, MAP_FP_H - TILE_FP * 2);
          this._moveUnitToward(u, awayX, awayY, def.speed, 0, false);
        } else {
          this._moveUnitToward(u, pos.x, pos.y, def.speed, 0, false);
        }
        continue;
      }

      // Handle Attack-Move, Patrol, or Idle auto-acquire!
      const isPatrol = oType === ORD_PATROL;
      const isAttackMove = oType === ORD_ATTACK_MOVE;
      const acquireR = def.isWorker ? (4 * TILE_FP) : def.acquireRange;

      // Workers only self-defend when idle if enemy is very close; combat units acquire freely
      let tid = -1;
      if (!def.isWorker || oType === ORD_ATTACK_MOVE || oType === ORD_PATROL) {
        tid = this._acquireOrValidateTarget(u, def, acquireR);
      }

      if (tid >= 0) {
        const pos = this._getTargetPos(tid);
        const targetRad = this._getTargetRadius(tid);
        const dist = ihypot(pos.x - this.uX[u], pos.y - this.uY[u]);
        const effRange = (def.range + targetRad) | 0;

        if (dist <= effRange && dist >= def.minRange) {
          this._tryAttackTarget(u, def, tid);
        } else if (dist < def.minRange) {
          // Inside min-range: find another enemy in valid band, or kite back
          const alt = this._findNearestEnemyUnit(team, this.uX[u], this.uY[u], def.range, def.minRange);
          if (alt >= 0) {
            this.uTargetId[u] = alt;
            this._tryAttackTarget(u, def, alt);
          } else {
            const dx = this.uX[u] - pos.x;
            const dy = this.uY[u] - pos.y;
            const d = ihypot(dx, dy) || 1;
            const kx = iclamp(this.uX[u] + ((Math.imul(dx, TILE_FP * 2) / d) | 0), TILE_FP * 2, MAP_FP_W - TILE_FP * 2);
            const ky = iclamp(this.uY[u] + ((Math.imul(dy, TILE_FP * 2) / d) | 0), TILE_FP * 2, MAP_FP_H - TILE_FP * 2);
            this._moveUnitToward(u, kx, ky, def.speed, 0, false);
          }
        } else {
          // Chase enemy
          this._moveUnitToward(u, pos.x, pos.y, def.speed, 0, false);
        }
        continue;
      }

      // No enemy in acquire range: execute Attack-Move or Patrol movement
      if (isAttackMove) {
        const gx = this.uOrderX[base];
        const gy = this.uOrderY[base];
        const orderId = this.uOrderArg[base];
        if (this._moveUnitToward(u, gx, gy, def.speed, orderId, true)) {
          this.uLastArrivedOrderId[u] = orderId;
          this._popOrder(u);
        }
      } else if (isPatrol) {
        const gx = this.uOrderX[base];
        const gy = this.uOrderY[base];
        const orderId = this.uOrderArg[base];
        if (this._moveUnitToward(u, gx, gy, def.speed, orderId, false)) {
          // Swap patrol endpoints and keep patrolling!
          const ox = this.uPatrolOx[u];
          const oy = this.uPatrolOy[u];
          this.uPatrolOx[u] = gx;
          this.uPatrolOy[u] = gy;
          this.uOrderX[base] = ox;
          this.uOrderY[base] = oy;
        }
      }
    }
  }

  _stepWorkerBuild(u, base, def) {
    const team = this.uTeam[u];
    const tx = this.uOrderX[base];
    const ty = this.uOrderY[base];
    const bType = this.uOrderArg[base];
    const bDef = BUILDING_DEFS[bType];
    if (!bDef) { this._popOrder(u); return; }

    const cx = ((tx << TILE_FP_SHIFT) + ((bDef.size * TILE_FP) >> 1)) | 0;
    const cy = ((ty << TILE_FP_SHIFT) + ((bDef.size * TILE_FP) >> 1)) | 0;
    const buildReach = (((bDef.size * TILE_FP) >> 1) + TILE_FP * 2) | 0;

    // Check if an unfinished building of this type already exists at (tx, ty)
    const existingB = this.buildingAtTile[ty * MAP_W + tx];
    if (existingB >= 0 && this.bAlive[existingB] && this.bTeam[existingB] === team && this.bType[existingB] === bType) {
      if (this.bBuilt[existingB]) {
        this._popOrder(u);
        return;
      }
      const dist = ihypot(cx - this.uX[u], cy - this.uY[u]);
      if (dist > buildReach) {
        this._moveUnitToward(u, cx, cy, def.speed, 0, false);
        return;
      }
      // Advance construction!
      this.bBuildProg[existingB]++;
      const targetHp = imax(1, ((Math.imul(bDef.maxHp, this.bBuildProg[existingB]) / bDef.buildTicks) | 0));
      if (this.bHp[existingB] < targetHp) this.bHp[existingB] = imin(bDef.maxHp, this.bHp[existingB] + 4);
      this.uAngle[u] = iatan2(cy - this.uY[u], cx - this.uX[u]);
      if (this.bBuildProg[existingB] >= bDef.buildTicks) {
        this.bBuilt[existingB] = 1;
        this.bHp[existingB] = bDef.maxHp;
        this._recomputeSupply();
        if (this.collectEvents) {
          this.events.push({ type: 'build', x: cx, y: cy, team, bType });
        }
        this._popOrder(u);
        // If refinery finished and worker has no more orders, immediately start harvesting gas!
        if (bType === B_REFINERY && this.uOrderCount[u] === 0) {
          this._setSingleOrder(u, ORD_HARVEST, cx, cy, BLD_ID_OFFSET + existingB);
          this.uHarvestState[u] = HARV_TO_RES;
        }
      }
      return;
    }

    // Walk to build site first
    const dist = ihypot(cx - this.uX[u], cy - this.uY[u]);
    if (dist > buildReach) {
      this._moveUnitToward(u, cx, cy, def.speed, 0, false);
      return;
    }

    // Try to start building
    if (this.minerals[team] < bDef.costM || this.gas[team] < bDef.costG || !this.canPlaceBuilding(team, bType, tx, ty)) {
      this._popOrder(u);
      return;
    }

    this.minerals[team] -= bDef.costM;
    this.gas[team] -= bDef.costG;
    const nb = this.spawnBuilding(team, bType, tx, ty, false);
    if (nb < 0) {
      this.minerals[team] += bDef.costM;
      this.gas[team] += bDef.costG;
      this._popOrder(u);
      return;
    }
    // Push worker outside footprint if overlapping
    const utx = fpToTile(this.uX[u]);
    const uty = fpToTile(this.uY[u]);
    if (utx >= tx && utx < tx + bDef.size && uty >= ty && uty < ty + bDef.size) {
      const sp = this._findBuildingSpawnPoint(nb);
      if (sp) { this.uX[u] = sp.x; this.uY[u] = sp.y; }
    }
  }

  _stepWorkerHarvest(u, base, def) {
    const team = this.uTeam[u];
    let target = this.uOrderArg[base];
    const hState = this.uHarvestState[u];

    if (hState === HARV_RETURNING) {
      const dropB = this._findNearestDropoff(team, this.uX[u], this.uY[u]);
      if (dropB < 0) return;
      const bx = this.bX[dropB];
      const by = this.bY[dropB];
      const dist = ihypot(bx - this.uX[u], by - this.uY[u]);
      if (dist <= (3 * TILE_FP + TILE_FP_HALF)) {
        if (this.uCarryAmt[u] > 0) {
          if (this.uCarryType[u] === RES_CRYSTAL) {
            this.minerals[team] += this.uCarryAmt[u];
          } else {
            this.gas[team] += this.uCarryAmt[u];
          }
          this.totalHarvested[team] += this.uCarryAmt[u];
          this.uCarryAmt[u] = 0;
        }
        this.uHarvestState[u] = HARV_TO_RES;
      } else {
        this._moveUnitToward(u, bx, by, def.speed, 0, false);
      }
      return;
    }

    // Validate resource or refinery target
    let rx = 0, ry = 0, isGas = false, resIdx = -1;
    if (target >= RES_ID_OFFSET) {
      resIdx = target - RES_ID_OFFSET;
      if (resIdx < 0 || resIdx >= this.resourceCount || !this.rAlive[resIdx] || this.rAmount[resIdx] <= 0) {
        // Auto-switch to nearest crystal!
        const nr = this._findNearestResource(team, this.uX[u], this.uY[u], RES_CRYSTAL);
        if (nr < 0) { this._popOrder(u); return; }
        resIdx = nr;
        target = RES_ID_OFFSET + nr;
        this.uOrderArg[base] = target;
      }
      if (this.rType[resIdx] === RES_FLUX) {
        // Must have own built refinery on this geyser
        const refB = this.rRefineryId[resIdx];
        if (refB < 0 || !this.bAlive[refB] || this.bTeam[refB] !== team || !this.bBuilt[refB]) {
          this._popOrder(u);
          return;
        }
        rx = this.bX[refB];
        ry = this.bY[refB];
        isGas = true;
      } else {
        rx = this.rX[resIdx];
        ry = this.rY[resIdx];
        isGas = false;
      }
    } else if (target >= BLD_ID_OFFSET) {
      const refB = target - BLD_ID_OFFSET;
      if (refB < 0 || refB >= MAX_BUILDINGS || !this.bAlive[refB] || this.bTeam[refB] !== team || this.bType[refB] !== B_REFINERY) {
        this._popOrder(u);
        return;
      }
      if (!this.bBuilt[refB]) return; // wait until finished
      resIdx = this.bGeyserId[refB];
      if (resIdx < 0 || !this.rAlive[resIdx] || this.rAmount[resIdx] <= 0) {
        this._popOrder(u);
        return;
      }
      rx = this.bX[refB];
      ry = this.bY[refB];
      isGas = true;
    } else {
      this._popOrder(u);
      return;
    }

    const reach = isGas ? (2 * TILE_FP + TILE_FP_HALF) : (TILE_FP + TILE_FP_HALF);
    const dist = ihypot(rx - this.uX[u], ry - this.uY[u]);

    if (hState === HARV_TO_RES) {
      if (dist <= reach) {
        this.uHarvestState[u] = HARV_MINING;
        this.uHarvestTimer[u] = isGas ? 18 : 20; // crisp 0.9-1.0s gather time
        this.uAngle[u] = iatan2(ry - this.uY[u], rx - this.uX[u]);
      } else {
        this._moveUnitToward(u, rx, ry, def.speed, 0, false);
      }
    } else if (hState === HARV_MINING) {
      if (dist > reach + TILE_FP) {
        this.uHarvestState[u] = HARV_TO_RES;
        return;
      }
      this.uHarvestTimer[u]--;
      if (this.uHarvestTimer[u] <= 0) {
        const take = imin(10, this.rAmount[resIdx]);
        this.rAmount[resIdx] -= take;
        if (this.rAmount[resIdx] <= 0) {
          this.rAmount[resIdx] = 0;
          if (!isGas) this.rAlive[resIdx] = 0;
        }
        this.uCarryType[u] = isGas ? RES_FLUX : RES_CRYSTAL;
        this.uCarryAmt[u] = take;
        this.uHarvestState[u] = HARV_RETURNING;
      }
    }
  }

  _findNearestDropoff(team, x, y) {
    let best = -1;
    let bestD = 0x7fffffff;
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b] || this.bTeam[b] !== team || !this.bBuilt[b]) continue;
      if (!BUILDING_DEFS[this.bType[b]].isDropoff) continue;
      const d = ihypot(this.bX[b] - x, this.bY[b] - y);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  _findNearestResource(team, x, y, resType) {
    let best = -1;
    let bestD = 0x7fffffff;
    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r] || this.rType[r] !== resType || this.rAmount[r] <= 0) continue;
      if (resType === RES_FLUX) {
        const refB = this.rRefineryId[r];
        if (refB < 0 || !this.bAlive[refB] || this.bTeam[refB] !== team || !this.bBuilt[refB]) continue;
      }
      const d = ihypot(this.rX[r] - x, this.rY[r] - y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  // --- Crowd-Safe Flow-Field Movement ---
  // Returns true if unit has arrived at destination.
  _moveUnitToward(u, gx, gy, speed, orderId, allowCrowdSettle) {
    const ux = this.uX[u];
    const uy = this.uY[u];
    const tx = iclamp(ux >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(uy >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const gtx = iclamp(gx >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const gty = iclamp(gy >> TILE_FP_SHIFT, 0, MAP_H - 1);

    const dxGoal = gx - ux;
    const dyGoal = gy - uy;
    const distGoal = ihypot(dxGoal, dyGoal);

    // Direct close-range arrival (never stop on a bridge!)
    const onBridge = this.map.terrain[ty * MAP_W + tx] === TERRAIN_BRIDGE;
    if (!onBridge && distGoal <= (TILE_FP >> 1)) {
      return true;
    }

    // Lookup / compute flow field to goal tile
    const field = this.flowCache.getField(gtx, gty, this.walkable, this.terrainVersion, this.tick);
    let vx = 0;
    let vy = 0;

    if (field) {
      const idx = ty * MAP_W + tx;
      const fDist = field.dist[idx];

      // Crowd arrival check using PATH distance (guarantees units cross bridge completely before settling!)
      if (allowCrowdSettle && !onBridge && orderId > 0 && fDist < INF_COST) {
        const arrRadTiles = imax(1, this.uArrivalRadius[u] >> TILE_FP_SHIFT);
        const arrCost = (arrRadTiles * 10) | 0;
        if (fDist <= arrCost) {
          // Check if close to goal OR touching an already-settled teammate from same order
          if (distGoal <= (TILE_FP * 3) >> 1) {
            return true;
          }
          if (this._touchesSettledTeammate(u, orderId)) {
            return true;
          }
        }
      }

      if (fDist < INF_COST && fDist > 0) {
        // When very close to goal (within 2 tiles and clear), steer straight to exact sub-tile (gx, gy)
        if (fDist <= 14 && distGoal > 0) {
          vx = ((Math.imul(dxGoal, FP_ONE) / distGoal) | 0);
          vy = ((Math.imul(dyGoal, FP_ONE) / distGoal) | 0);
        } else {
          vx = field.vx[idx];
          vy = field.vy[idx];
        }
      } else if (fDist === 0 && distGoal > 0) {
        vx = ((Math.imul(dxGoal, FP_ONE) / distGoal) | 0);
        vy = ((Math.imul(dyGoal, FP_ONE) / distGoal) | 0);
      } else {
        // Unreachable tile (rare edge case: pushed slightly into corner): snap toward nearest walkable neighbor
        let bestN = -1;
        let bestD = INF_COST;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = tx + dx, ny = ty + dy;
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            const nd = field.dist[ny * MAP_W + nx];
            if (nd < bestD) { bestD = nd; bestN = ny * MAP_W + nx; }
          }
        }
        if (bestN >= 0) {
          const ntx = bestN & (MAP_W - 1);
          const nty = bestN >> 7;
          const ddx = tileToFP(ntx) - ux;
          const ddy = tileToFP(nty) - uy;
          const dd = ihypot(ddx, ddy) || 1;
          vx = ((Math.imul(ddx, FP_ONE) / dd) | 0);
          vy = ((Math.imul(ddy, FP_ONE) / dd) | 0);
        } else {
          return true; // truly unreachable
        }
      }
    } else if (distGoal > 0) {
      vx = ((Math.imul(dxGoal, FP_ONE) / distGoal) | 0);
      vy = ((Math.imul(dyGoal, FP_ONE) / distGoal) | 0);
    }

    if (vx === 0 && vy === 0) {
      return !onBridge && distGoal <= TILE_FP * 2;
    }

    // Continuum crowd density-aware lane flow:
    // Check density of tile ahead; if crowded (>=3 units in a 32x32 tile), smoothly steer into
    // a less-crowded adjacent walkable lane or throttle forward push to prevent squishing!
    let effSpeed = speed;
    const aheadX = iclamp((ux + fpmul(vx, TILE_FP)) >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const aheadY = iclamp((uy + fpmul(vy, TILE_FP)) >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const aheadIdx = (aheadY * MAP_W + aheadX) | 0;
    const curIdx = (ty * MAP_W + tx) | 0;
    if (aheadIdx !== curIdx) {
      const dens = this._tileDensity[aheadIdx];
      if (dens >= 2) {
        // Look at left/right lateral tiles perpendicular to flow to fill all lanes of a bridge!
        const lx = iclamp(tx - (vy > 64 ? 1 : vy < -64 ? -1 : 0), 0, MAP_W - 1);
        const ly = iclamp(ty + (vx > 64 ? 1 : vx < -64 ? -1 : 0), 0, MAP_H - 1);
        const rx = iclamp(tx + (vy > 64 ? 1 : vy < -64 ? -1 : 0), 0, MAP_W - 1);
        const ry = iclamp(ty - (vx > 64 ? 1 : vx < -64 ? -1 : 0), 0, MAP_H - 1);
        const lIdx = (ly * MAP_W + lx) | 0;
        const rIdx = (ry * MAP_W + rx) | 0;
        const lOk = this.walkable[lIdx] && this._tileDensity[lIdx] < dens;
        const rOk = this.walkable[rIdx] && this._tileDensity[rIdx] < dens;
        if (lOk && (!rOk || this._tileDensity[lIdx] <= this._tileDensity[rIdx])) {
          vx = ((vx * 3 - vy * 2) >> 2) | 0;
          vy = ((vy * 3 + vx * 2) >> 2) | 0;
          effSpeed = ((speed * 75) / 100) | 0;
        } else if (rOk) {
          vx = ((vx * 3 + vy * 2) >> 2) | 0;
          vy = ((vy * 3 - vx * 2) >> 2) | 0;
          effSpeed = ((speed * 75) / 100) | 0;
        } else if (dens === 2) {
          effSpeed = ((speed * 80) / 100) | 0;
        } else if (dens === 3) {
          effSpeed = ((speed * 35) / 100) | 0;
        } else {
          effSpeed = ((speed * 5) / 100) | 0;
        }
      }
    }

    const stepX = fpmul(vx, effSpeed);
    const stepY = fpmul(vy, effSpeed);

    // Apply movement + immediate wall clamping
    this.uX[u] = iclamp((ux + stepX) | 0, TILE_FP, MAP_FP_W - TILE_FP);
    this.uY[u] = iclamp((uy + stepY) | 0, TILE_FP, MAP_FP_H - TILE_FP);
    this._clampUnitOutOfWalls(u);

    // Smoothly rotate facing angle toward travel direction
    const targetAng = iatan2(vy, vx);
    const diff = angleDiff(this.uAngle[u], targetAng);
    const turn = iclamp(diff, -96, 96);
    this.uAngle[u] = (this.uAngle[u] + turn) & ANGLE_MASK;
    // Align turret gently with hull when moving without target
    if (this.uTargetId[u] < 0) {
      const tdiff = angleDiff(this.uTurretAngle[u], targetAng);
      this.uTurretAngle[u] = (this.uTurretAngle[u] + iclamp(tdiff, -80, 80)) & ANGLE_MASK;
    }
    this.uIsMoving[u] = 1;
    return false;
  }

  _touchesSettledTeammate(u, orderId) {
    const ux = this.uX[u];
    const uy = this.uY[u];
    const team = this.uTeam[u];
    const rU = UNIT_DEFS[this.uType[u]].radius;
    const tx = iclamp(ux >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(uy >> TILE_FP_SHIFT, 0, MAP_H - 1);

    const minX = imax(0, tx - 1);
    const maxX = imin(MAP_W - 1, tx + 1);
    const minY = imax(0, ty - 1);
    const maxY = imin(MAP_H - 1, ty + 1);

    for (let cy = minY; cy <= maxY; cy++) {
      const row = cy * MAP_W;
      for (let cx = minX; cx <= maxX; cx++) {
        let o = this._cellHead[row + cx];
        while (o !== -1) {
          if (o !== u && this.uTeam[o] === team && !this.uIsMoving[o] && this.uLastArrivedOrderId[o] === orderId) {
            const sumR = (rU + UNIT_DEFS[this.uType[o]].radius + (4 * FP_ONE)) | 0;
            const dx = this.uX[o] - ux;
            const dy = this.uY[o] - uy;
            if (iabs(dx) < sumR && iabs(dy) < sumR && ihypot(dx, dy) < sumR) {
              return true;
            }
          }
          o = this._cellNext[o];
        }
      }
    }
    return false;
  }

  // --- 2-Pass Position-Based Collision Separation + Cooperative Yielding ---
  _resolveCollisions(pass) {
    const uhw = this.unitHighWater;
    const uAlive = this.uAlive;
    const uX = this.uX;
    const uY = this.uY;
    const uType = this.uType;
    const uTeam = this.uTeam;
    const uIsMoving = this.uIsMoving;
    const cellHead = this._cellHead;
    const cellNext = this._cellNext;

    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      const ux = uX[u];
      const uy = uY[u];
      const rA = UNIT_DEFS[uType[u]].radius;
      const movA = uIsMoving[u];
      const teamA = uTeam[u];

      const tx = iclamp(ux >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const ty = iclamp(uy >> TILE_FP_SHIFT, 0, MAP_H - 1);
      const minX = imax(0, tx - 1);
      const maxX = imin(MAP_W - 1, tx + 1);
      const minY = imax(0, ty - 1);
      const maxY = imin(MAP_H - 1, ty + 1);

      for (let cy = minY; cy <= maxY; cy++) {
        const row = cy * MAP_W;
        for (let cx = minX; cx <= maxX; cx++) {
          let o = cellHead[row + cx];
          while (o !== -1) {
            // Process each unordered pair once (o > u) for exact symmetry & 2x speed!
            if (o > u) {
              const rB = UNIT_DEFS[uType[o]].radius;
              // Add small comfort gap (2 px) so units look cleanly separated, not squished
              const minDist = (rA + rB + (2 * FP_ONE)) | 0;
              let dx = uX[o] - uX[u];
              let dy = uY[o] - uY[u];
              if (iabs(dx) < minDist && iabs(dy) < minDist) {
                const dist = ihypot(dx, dy);
                if (dist < minDist) {
                  let nx, ny;
                  if (dist > 4) {
                    nx = ((Math.imul(dx, FP_ONE) / dist) | 0);
                    ny = ((Math.imul(dy, FP_ONE) / dist) | 0);
                  } else {
                    // Deterministic tie-breaker for exact coincidence (zero randomness!)
                    const h = ((u * 73 + o * 137 + pass * 31) & 3);
                    nx = h === 0 ? FP_ONE : h === 1 ? -FP_ONE : 0;
                    ny = h === 2 ? FP_ONE : h === 3 ? -FP_ONE : 0;
                  }

                  const overlap = (minDist - dist) | 0;
                  // Cooperative yielding: moving friendly pushes idle friendly 75/25 so crowds part cleanly!
                  const movB = uIsMoving[o];
                  let wA = 128; // 0.5 in FP_ONE
                  let wB = 128;
                  if (teamA === uTeam[o]) {
                    if (movA && !movB) { wA = 64; wB = 192; }
                    else if (!movA && movB) { wA = 192; wB = 64; }
                  }

                  // Resolve 95% of overlap per pass (2 passes -> >99% overlap eliminated cleanly!)
                  const push = ((Math.imul(overlap, 245)) >> FP_SHIFT) | 0;
                  const pA = fpmul(push, wA);
                  const pB = fpmul(push, wB);

                  uX[u] = (uX[u] - fpmul(nx, pA)) | 0;
                  uY[u] = (uY[u] - fpmul(ny, pA)) | 0;
                  uX[o] = (uX[o] + fpmul(nx, pB)) | 0;
                  uY[o] = (uY[o] + fpmul(ny, pB)) | 0;
                }
              }
            }
            o = cellNext[o];
          }
        }
      }
    }

    // Clamp every unit against unwalkable walls/water/buildings after separation pass
    for (let u = 0; u < uhw; u++) {
      if (!uAlive[u]) continue;
      this._clampUnitOutOfWalls(u);
    }
  }

  _clampUnitOutOfWalls(u) {
    let x = iclamp(this.uX[u], TILE_FP, MAP_FP_W - TILE_FP);
    let y = iclamp(this.uY[u], TILE_FP, MAP_FP_H - TILE_FP);
    const rad = (UNIT_DEFS[this.uType[u]].radius + FP_ONE) | 0;

    const tx = iclamp(x >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(y >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const walkable = this.walkable;

    // Check 3x3 surrounding tiles for unwalkable AABBs and project circle cleanly outside
    const minX = imax(0, tx - 1);
    const maxX = imin(MAP_W - 1, tx + 1);
    const minY = imax(0, ty - 1);
    const maxY = imin(MAP_H - 1, ty + 1);

    for (let cy = minY; cy <= maxY; cy++) {
      const row = cy * MAP_W;
      const boxY0 = cy << TILE_FP_SHIFT;
      const boxY1 = boxY0 + TILE_FP;
      for (let cx = minX; cx <= maxX; cx++) {
        if (walkable[row + cx]) continue;
        const boxX0 = cx << TILE_FP_SHIFT;
        const boxX1 = boxX0 + TILE_FP;

        // Closest point on tile AABB to circle center (x, y)
        const closestX = iclamp(x, boxX0, boxX1);
        const closestY = iclamp(y, boxY0, boxY1);
        const dx = x - closestX;
        const dy = y - closestY;

        if (dx === 0 && dy === 0) {
          // Center somehow inside unwalkable tile: push toward nearest walkable cardinal edge
          const dL = x - boxX0;
          const dR = boxX1 - x;
          const dU = y - boxY0;
          const dD = boxY1 - y;
          const m = imin(imin(dL, dR), imin(dU, dD));
          if (m === dL) x = boxX0 - rad;
          else if (m === dR) x = boxX1 + rad;
          else if (m === dU) y = boxY0 - rad;
          else y = boxY1 + rad;
        } else if (iabs(dx) < rad && iabs(dy) < rad) {
          const dist = ihypot(dx, dy);
          if (dist < rad && dist > 0) {
            const push = rad - dist;
            x = (x + ((Math.imul(dx, push) / dist) | 0)) | 0;
            y = (y + ((Math.imul(dy, push) / dist) | 0)) | 0;
          }
        }
      }
    }

    this.uX[u] = iclamp(x, TILE_FP, MAP_FP_W - TILE_FP);
    this.uY[u] = iclamp(y, TILE_FP, MAP_FP_H - TILE_FP);
  }

  // --- Combat, Target Acquisition, Projectiles ---
  _acquireOrValidateTarget(u, def, maxRange) {
    const team = this.uTeam[u];
    const cur = this.uTargetId[u];
    if (cur >= 0 && this._isValidEnemyTarget(team, cur, true)) {
      const pos = this._getTargetPos(cur);
      const tRad = this._getTargetRadius(cur);
      const dist = ihypot(pos.x - this.uX[u], pos.y - this.uY[u]);
      if (dist <= maxRange + tRad + TILE_FP) {
        return cur;
      }
    }

    // Stagger scans every 4 ticks when idle/marching (unless target just became invalid)
    if (cur < 0 && ((this.tick + u) & 3) !== 0) {
      return -1;
    }

    let best = this._findNearestEnemyUnit(team, this.uX[u], this.uY[u], maxRange, 0);
    if (best < 0) {
      best = this._findNearestEnemyBuilding(team, this.uX[u], this.uY[u], maxRange);
    }
    this.uTargetId[u] = best;
    return best;
  }

  _isValidEnemyTarget(team, tid, requireVisible) {
    if (tid < 0) return false;
    if (tid < BLD_ID_OFFSET) {
      if (tid >= MAX_UNITS || !this.uAlive[tid] || this.uTeam[tid] === team) return false;
      if (requireVisible && !this.isUnitVisibleTo(team, tid)) return false;
      return true;
    }
    if (tid < RES_ID_OFFSET) {
      const b = tid - BLD_ID_OFFSET;
      if (b < 0 || b >= MAX_BUILDINGS || !this.bAlive[b] || this.bTeam[b] === team) return false;
      if (requireVisible && this.enableFog) {
        const tx = iclamp(this.bX[b] >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const ty = iclamp(this.bY[b] >> TILE_FP_SHIFT, 0, MAP_H - 1);
        if (this.fog[team][ty * MAP_W + tx] !== FOG_VISIBLE) return false;
      }
      return true;
    }
    return false;
  }

  _getTargetPos(tid) {
    if (tid < BLD_ID_OFFSET) {
      return { x: this.uX[tid], y: this.uY[tid] };
    }
    const b = tid - BLD_ID_OFFSET;
    return { x: this.bX[b], y: this.bY[b] };
  }

  _getTargetRadius(tid) {
    if (tid < BLD_ID_OFFSET) {
      return UNIT_DEFS[this.uType[tid]].radius;
    }
    const b = tid - BLD_ID_OFFSET;
    return (BUILDING_DEFS[this.bType[b]].size * TILE_FP) >> 1;
  }

  _findNearestEnemyUnit(team, x, y, maxRange, minRange) {
    const enemyHead = team === 0 ? this._teamCellHead1 : this._teamCellHead0;
    const cellNext = this._teamCellNext;
    const cx = iclamp(x >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_W - 1);
    const cy = iclamp(y >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_H - 1);
    const span = ((maxRange >> (TILE_FP_SHIFT + COARSE_SHIFT)) + 1) | 0;

    const minX = imax(0, cx - span);
    const maxX = imin(COARSE_W - 1, cx + span);
    const minY = imax(0, cy - span);
    const maxY = imin(COARSE_H - 1, cy + span);

    let best = -1;
    let bestD = maxRange + (TILE_FP >> 1);
    const fog = this.enableFog ? this.fog[team] : null;

    for (let gy = minY; gy <= maxY; gy++) {
      const row = gy * COARSE_W;
      for (let gx = minX; gx <= maxX; gx++) {
        let e = enemyHead[row + gx];
        while (e !== -1) {
          if (this.uAlive[e]) {
            const ex = this.uX[e];
            const ey = this.uY[e];
            const dx = ex - x;
            const dy = ey - y;
            if (iabs(dx) <= bestD && iabs(dy) <= bestD) {
              // Fog check
              if (fog) {
                const etx = iclamp(ex >> TILE_FP_SHIFT, 0, MAP_W - 1);
                const ety = iclamp(ey >> TILE_FP_SHIFT, 0, MAP_H - 1);
                if (fog[ety * MAP_W + etx] !== FOG_VISIBLE) {
                  e = cellNext[e];
                  continue;
                }
              }
              const d = ihypot(dx, dy);
              if (d < bestD && d >= minRange) {
                bestD = d;
                best = e;
              }
            }
          }
          e = cellNext[e];
        }
      }
    }
    return best;
  }

  _findNearestEnemyBuilding(team, x, y, maxRange) {
    let best = -1;
    let bestD = maxRange + (TILE_FP * 2);
    const fog = this.enableFog ? this.fog[team] : null;
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b] || this.bTeam[b] === team) continue;
      const bx = this.bX[b];
      const by = this.bY[b];
      if (fog) {
        const btx = iclamp(bx >> TILE_FP_SHIFT, 0, MAP_W - 1);
        const bty = iclamp(by >> TILE_FP_SHIFT, 0, MAP_H - 1);
        if (fog[bty * MAP_W + btx] !== FOG_VISIBLE) continue;
      }
      const rad = (BUILDING_DEFS[this.bType[b]].size * TILE_FP) >> 1;
      const d = ihypot(bx - x, by - y) - rad;
      if (d < bestD) {
        bestD = d;
        best = BLD_ID_OFFSET + b;
      }
    }
    return best;
  }

  _tryAttackTarget(u, def, tid) {
    const pos = this._getTargetPos(tid);
    const dx = pos.x - this.uX[u];
    const dy = pos.y - this.uY[u];
    const aimAng = iatan2(dy, dx);
    this.uTurretAngle[u] = aimAng;
    // Rotate hull for non-turret units
    if (def.id !== U_ARTILLERY && def.id !== U_RAILWALKER) {
      this.uAngle[u] = aimAng;
    }

    if (this.uCooldown[u] > 0) return;
    this.uCooldown[u] = def.reloadTicks;
    this.uAttackFlash[u] = 4;

    const team = this.uTeam[u];
    const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const fromElev = this.map.elevation[ty * MAP_W + tx];

    // Firing briefly reveals attacker to enemy (StarCraft high-ground firing reveal!)
    this._stampFireReveal(1 - team, this.uX[u], this.uY[u]);

    if (this.collectEvents) {
      this.events.push({ type: 'fire', x: this.uX[u], y: this.uY[u], tx: pos.x, ty: pos.y, style: def.projStyle, team });
    }

    if (def.projSpeed === 0) {
      // Instant melee / energy lance strike
      this._applyHit(team, tid, pos.x, pos.y, def.dmg, def.bonusTag, def.bonusDmg, def.splash, fromElev);
    } else {
      this._spawnProjectile(
        team, def.projStyle, this.uX[u], this.uY[u],
        pos.x, pos.y, tid,
        def.projSpeed, def.dmg, def.bonusTag, def.bonusDmg, def.splash, fromElev
      );
    }
  }

  _stampFireReveal(enemyTeam, x, y) {
    if (!this.enableFog) return;
    const tx = iclamp(x >> TILE_FP_SHIFT, 1, MAP_W - 2);
    const ty = iclamp(y >> TILE_FP_SHIFT, 1, MAP_H - 2);
    const rev = this.revealTimer[enemyTeam];
    const fog = this.fog[enemyTeam];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        rev[idx] = 40; // 2 seconds reveal
        fog[idx] = FOG_VISIBLE;
      }
    }
  }

  _spawnProjectile(team, style, x, y, tx, ty, tid, speed, dmg, bonusTag, bonusDmg, splash, fromElev) {
    let slot = -1;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      if (!this.pAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return;

    this.pAlive[slot] = 1;
    this.pTeam[slot] = team;
    this.pStyle[slot] = style;
    this.pBonusTag[slot] = bonusTag;
    this.pFromElev[slot] = fromElev;
    this.pX[slot] = x;
    this.pY[slot] = y;
    this.pPrevX[slot] = x;
    this.pPrevY[slot] = y;
    this.pTargetX[slot] = tx;
    this.pTargetY[slot] = ty;
    this.pTargetId[slot] = tid;
    this.pSpeed[slot] = speed;
    this.pDmg[slot] = dmg;
    this.pBonusDmg[slot] = bonusDmg;
    this.pSplash[slot] = splash;
    this.pLife[slot] = 50;

    this.projCount++;
    if (slot >= this.projHighWater) this.projHighWater = slot + 1;
  }

  _stepProjectiles() {
    const phw = this.projHighWater;
    for (let p = 0; p < phw; p++) {
      if (!this.pAlive[p]) continue;
      this.pPrevX[p] = this.pX[p];
      this.pPrevY[p] = this.pY[p];
      this.pLife[p]--;

      // Homing tracking for non-splash direct shots; ground-target for artillery shells
      const tid = this.pTargetId[p];
      if (this.pSplash[p] === 0 && tid >= 0 && this._isValidEnemyTarget(this.pTeam[p], tid, false)) {
        const pos = this._getTargetPos(tid);
        this.pTargetX[p] = pos.x;
        this.pTargetY[p] = pos.y;
      }

      const dx = this.pTargetX[p] - this.pX[p];
      const dy = this.pTargetY[p] - this.pY[p];
      const dist = ihypot(dx, dy);
      const spd = this.pSpeed[p];

      if (dist <= spd || this.pLife[p] <= 0) {
        this.pX[p] = this.pTargetX[p];
        this.pY[p] = this.pTargetY[p];
        this._applyHit(
          this.pTeam[p], tid, this.pTargetX[p], this.pTargetY[p],
          this.pDmg[p], this.pBonusTag[p], this.pBonusDmg[p], this.pSplash[p], this.pFromElev[p]
        );
        this.pAlive[p] = 0;
        this.projCount--;
      } else {
        this.pX[p] = (this.pX[p] + ((Math.imul(dx, spd) / dist) | 0)) | 0;
        this.pY[p] = (this.pY[p] + ((Math.imul(dy, spd) / dist) | 0)) | 0;
      }
    }
  }

  _applyHit(attackerTeam, tid, hx, hy, baseDmg, bonusTag, bonusDmg, splash, fromElev) {
    if (this.collectEvents) {
      this.events.push({ type: splash > 0 ? 'explode' : 'hit', x: hx, y: hy, radius: splash, team: attackerTeam });
    }

    if (splash > 0) {
      // Area splash damages all enemy units (and target building if hit) within splash radius!
      const enemyHead = attackerTeam === 0 ? this._teamCellHead1 : this._teamCellHead0;
      const cellNext = this._teamCellNext;
      const cx = iclamp(hx >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_W - 1);
      const cy = iclamp(hy >> (TILE_FP_SHIFT + COARSE_SHIFT), 0, COARSE_H - 1);
      const minX = imax(0, cx - 1);
      const maxX = imin(COARSE_W - 1, cx + 1);
      const minY = imax(0, cy - 1);
      const maxY = imin(COARSE_H - 1, cy + 1);

      for (let gy = minY; gy <= maxY; gy++) {
        const row = gy * COARSE_W;
        for (let gx = minX; gx <= maxX; gx++) {
          let e = enemyHead[row + gx];
          while (e !== -1) {
            const nextE = cellNext[e];
            if (this.uAlive[e]) {
              const dist = ihypot(this.uX[e] - hx, this.uY[e] - hy);
              if (dist <= splash) {
                // Full damage in inner 60%, 60% damage in outer ring
                const falloff = dist <= ((splash * 6) / 10 | 0) ? 100 : 60;
                this._damageUnit(attackerTeam, e, baseDmg, bonusTag, bonusDmg, fromElev, falloff);
              }
            }
            e = nextE;
          }
        }
      }
      // Also damage target building if it was a building
      if (tid >= BLD_ID_OFFSET && tid < RES_ID_OFFSET) {
        this._damageBuilding(attackerTeam, tid - BLD_ID_OFFSET, baseDmg, fromElev);
      }
      return;
    }

    // Single-target hit
    if (tid >= 0 && tid < BLD_ID_OFFSET) {
      if (this.uAlive[tid] && this.uTeam[tid] !== attackerTeam) {
        this._damageUnit(attackerTeam, tid, baseDmg, bonusTag, bonusDmg, fromElev, 100);
      }
    } else if (tid >= BLD_ID_OFFSET && tid < RES_ID_OFFSET) {
      const b = tid - BLD_ID_OFFSET;
      if (b >= 0 && b < MAX_BUILDINGS && this.bAlive[b] && this.bTeam[b] !== attackerTeam) {
        this._damageBuilding(attackerTeam, b, baseDmg, fromElev);
      }
    }
  }

  _damageUnit(attackerTeam, u, baseDmg, bonusTag, bonusDmg, fromElev, scalePct) {
    const def = UNIT_DEFS[this.uType[u]];
    let raw = baseDmg + (def.tag === bonusTag ? bonusDmg : 0);
    if (scalePct < 100) {
      raw = imax(1, ((Math.imul(raw, scalePct) / 100) | 0));
    }
    let dmg = imax(1, raw - def.armor);

    // High-ground combat advantage: shooting uphill deals 70% damage!
    const tx = iclamp(this.uX[u] >> TILE_FP_SHIFT, 0, MAP_W - 1);
    const ty = iclamp(this.uY[u] >> TILE_FP_SHIFT, 0, MAP_H - 1);
    const targetElev = this.map.elevation[ty * MAP_W + tx];
    if (fromElev < targetElev) {
      dmg = imax(1, ((Math.imul(dmg, 70) / 100) | 0));
    }

    this.uHp[u] -= dmg;
    const victimTeam = this.uTeam[u];
    this._recordAttackAlert(victimTeam, this.uX[u], this.uY[u]);

    if (this.uHp[u] <= 0) {
      this.uAlive[u] = 0;
      this.uHp[u] = 0;
      this.unitCount--;
      this.supplyUsed[victimTeam] = imax(0, this.supplyUsed[victimTeam] - def.supply);
      this.totalKills[attackerTeam]++;
      this.totalLosses[victimTeam]++;
      if (this.collectEvents) {
        this.events.push({ type: 'die', x: this.uX[u], y: this.uY[u], team: victimTeam, uType: this.uType[u] });
      }
    }
  }

  _damageBuilding(attackerTeam, b, baseDmg, fromElev) {
    const def = BUILDING_DEFS[this.bType[b]];
    let dmg = imax(1, baseDmg - def.armor);
    const targetElev = this.map.elevation[this.bTileY[b] * MAP_W + this.bTileX[b]];
    if (fromElev < targetElev) {
      dmg = imax(1, ((Math.imul(dmg, 70) / 100) | 0));
    }
    this.bHp[b] -= dmg;
    const victimTeam = this.bTeam[b];
    this._recordAttackAlert(victimTeam, this.bX[b], this.bY[b]);

    if (this.bHp[b] <= 0) {
      this.bAlive[b] = 0;
      this.bHp[b] = 0;
      this.buildingCount--;
      // Free refinery link
      const gId = this.bGeyserId[b];
      if (gId >= 0 && gId < MAX_RESOURCES) this.rRefineryId[gId] = -1;
      // Restore footprint walkability
      const tx = this.bTileX[b];
      const ty = this.bTileY[b];
      const sz = def.size;
      for (let dy = 0; dy < sz; dy++) {
        for (let dx = 0; dx < sz; dx++) {
          const idx = (ty + dy) * MAP_W + (tx + dx);
          if (idx >= 0 && idx < MAP_TILES) {
            this.walkable[idx] = this.map.baseWalkable[idx];
            this.buildingAtTile[idx] = -1;
          }
        }
      }
      this.terrainVersion++;
      this._recomputeSupply();
      if (this.collectEvents) {
        this.events.push({ type: 'explode', x: this.bX[b], y: this.bY[b], radius: TILE_FP * 2, team: victimTeam, big: 1 });
      }
    }
  }

  _recordAttackAlert(team, x, y) {
    if (this.tick - this.lastAlertTick[team] > 100) {
      this.lastAlertX[team] = x;
      this.lastAlertY[team] = y;
      this.lastAlertTick[team] = this.tick;
      if (this.collectEvents) {
        this.events.push({ type: 'alert', x, y, team });
      }
    }
  }

  _checkVictory() {
    let b0 = 0, b1 = 0;
    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b]) continue;
      if (this.bTeam[b] === 0) b0++; else b1++;
    }
    if (b0 === 0 && b1 === 0) this.winner = 2;
    else if (b0 === 0) this.winner = 1;
    else if (b1 === 0) this.winner = 0;
  }

  // --- Deterministic Full-State Hash (FNV-1a 32-bit over all authoritative sim state) ---
  computeHash() {
    let h = 2166136261 >>> 0;
    const mix = (v) => {
      h ^= (v | 0);
      h = Math.imul(h, 16777619) >>> 0;
    };

    mix(this.tick);
    mix(this.rng.state);
    mix(this.nextOrderId);
    mix(this.winner);
    mix(this.unitCount);
    mix(this.buildingCount);
    mix(this.projCount);

    for (let t = 0; t < 2; t++) {
      mix(this.minerals[t]);
      mix(this.gas[t]);
      mix(this.supplyUsed[t]);
      mix(this.supplyCap[t]);
      mix(this.totalKills[t]);
      mix(this.totalLosses[t]);
    }

    for (let u = 0; u < this.unitHighWater; u++) {
      if (!this.uAlive[u]) continue;
      mix(u);
      mix(this.uTeam[u] | (this.uType[u] << 4) | (this.uOrderCount[u] << 8));
      mix(this.uX[u]);
      mix(this.uY[u]);
      mix(this.uAngle[u] | (this.uCooldown[u] << 16));
      mix(this.uHp[u]);
      mix(this.uTargetId[u]);
      mix(this.uCarryAmt[u] | (this.uHarvestState[u] << 16));
      mix(this.uMoveOrderId[u]);
      if (this.uOrderCount[u] > 0) {
        const base = u * MAX_ORDERS;
        mix(this.uOrderType[base]);
        mix(this.uOrderX[base]);
        mix(this.uOrderY[base]);
        mix(this.uOrderArg[base]);
      }
    }

    for (let b = 0; b < this.buildingHighWater; b++) {
      if (!this.bAlive[b]) continue;
      mix(b);
      mix(this.bTeam[b] | (this.bType[b] << 4) | (this.bBuilt[b] << 8) | (this.bQueueCount[b] << 12));
      mix(this.bHp[b]);
      mix(this.bBuildProg[b]);
      mix(this.bQueueProg[b]);
      mix(this.bCooldown[b]);
    }

    for (let r = 0; r < this.resourceCount; r++) {
      if (!this.rAlive[r]) continue;
      mix(r);
      mix(this.rAmount[r]);
      mix(this.rRefineryId[r]);
    }

    for (let p = 0; p < this.projHighWater; p++) {
      if (!this.pAlive[p]) continue;
      mix(p);
      mix(this.pX[p]);
      mix(this.pY[p]);
      mix(this.pLife[p]);
    }

    // Hash Fog arrays in 32-bit chunks (fast!)
    if (this.enableFog) {
      for (let t = 0; t < 2; t++) {
        const f = this.fog[t];
        for (let i = 0; i < MAP_TILES; i += 4) {
          mix(f[i] | (f[i + 1] << 8) | (f[i + 2] << 16) | (f[i + 3] << 24));
        }
      }
    }

    return h >>> 0;
  }

  // --- Fast Deterministic Snapshot Save/Restore (for sub-100ms timeline seeking!) ---
  saveSnapshot() {
    const uhw = this.unitHighWater;
    const bhw = this.buildingHighWater;
    const phw = this.projHighWater;
    return {
      tick: this.tick,
      rngState: this.rng.state,
      nextOrderId: this.nextOrderId,
      winner: this.winner,
      terrainVersion: this.terrainVersion,
      unitHighWater: uhw,
      unitCount: this.unitCount,
      buildingHighWater: bhw,
      buildingCount: this.buildingCount,
      projHighWater: phw,
      projCount: this.projCount,

      walkable: this.walkable.slice(),
      buildingAtTile: this.buildingAtTile.slice(),
      minerals: this.minerals.slice(),
      gas: this.gas.slice(),
      supplyUsed: this.supplyUsed.slice(),
      supplyCap: this.supplyCap.slice(),
      totalKills: this.totalKills.slice(),
      totalLosses: this.totalLosses.slice(),
      totalHarvested: this.totalHarvested.slice(),
      fog0: this.fog[0].slice(),
      fog1: this.fog[1].slice(),
      rev0: this.revealTimer[0].slice(),
      rev1: this.revealTimer[1].slice(),

      // Units (only slice up to highWater for speed & small RAM!)
      uAlive: this.uAlive.slice(0, uhw),
      uTeam: this.uTeam.slice(0, uhw),
      uType: this.uType.slice(0, uhw),
      uX: this.uX.slice(0, uhw),
      uY: this.uY.slice(0, uhw),
      uPrevX: this.uPrevX.slice(0, uhw),
      uPrevY: this.uPrevY.slice(0, uhw),
      uAngle: this.uAngle.slice(0, uhw),
      uPrevAngle: this.uPrevAngle.slice(0, uhw),
      uTurretAngle: this.uTurretAngle.slice(0, uhw),
      uPrevTurretAngle: this.uPrevTurretAngle.slice(0, uhw),
      uHp: this.uHp.slice(0, uhw),
      uCooldown: this.uCooldown.slice(0, uhw),
      uAttackFlash: this.uAttackFlash.slice(0, uhw),
      uTargetId: this.uTargetId.slice(0, uhw),
      uCarryType: this.uCarryType.slice(0, uhw),
      uCarryAmt: this.uCarryAmt.slice(0, uhw),
      uHarvestState: this.uHarvestState.slice(0, uhw),
      uHarvestTimer: this.uHarvestTimer.slice(0, uhw),
      uMoveOrderId: this.uMoveOrderId.slice(0, uhw),
      uLastArrivedOrderId: this.uLastArrivedOrderId.slice(0, uhw),
      uArrivalRadius: this.uArrivalRadius.slice(0, uhw),
      uStuckTicks: this.uStuckTicks.slice(0, uhw),
      uIsMoving: this.uIsMoving.slice(0, uhw),
      uPatrolOx: this.uPatrolOx.slice(0, uhw),
      uPatrolOy: this.uPatrolOy.slice(0, uhw),
      uOrderCount: this.uOrderCount.slice(0, uhw),
      uOrderType: this.uOrderType.slice(0, uhw * MAX_ORDERS),
      uOrderX: this.uOrderX.slice(0, uhw * MAX_ORDERS),
      uOrderY: this.uOrderY.slice(0, uhw * MAX_ORDERS),
      uOrderArg: this.uOrderArg.slice(0, uhw * MAX_ORDERS),

      // Buildings
      bAlive: this.bAlive.slice(0, bhw),
      bTeam: this.bTeam.slice(0, bhw),
      bType: this.bType.slice(0, bhw),
      bTileX: this.bTileX.slice(0, bhw),
      bTileY: this.bTileY.slice(0, bhw),
      bX: this.bX.slice(0, bhw),
      bY: this.bY.slice(0, bhw),
      bHp: this.bHp.slice(0, bhw),
      bBuilt: this.bBuilt.slice(0, bhw),
      bBuildProg: this.bBuildProg.slice(0, bhw),
      bCooldown: this.bCooldown.slice(0, bhw),
      bAngle: this.bAngle.slice(0, bhw),
      bRallyX: this.bRallyX.slice(0, bhw),
      bRallyY: this.bRallyY.slice(0, bhw),
      bRallyTarget: this.bRallyTarget.slice(0, bhw),
      bGeyserId: this.bGeyserId.slice(0, bhw),
      bQueueCount: this.bQueueCount.slice(0, bhw),
      bQueueType: this.bQueueType.slice(0, bhw * MAX_PROD_QUEUE),
      bQueueProg: this.bQueueProg.slice(0, bhw),

      // Resources
      rAlive: this.rAlive.slice(0, this.resourceCount),
      rAmount: this.rAmount.slice(0, this.resourceCount),
      rRefineryId: this.rRefineryId.slice(0, this.resourceCount),

      // Projectiles
      pAlive: this.pAlive.slice(0, phw),
      pTeam: this.pTeam.slice(0, phw),
      pStyle: this.pStyle.slice(0, phw),
      pBonusTag: this.pBonusTag.slice(0, phw),
      pFromElev: this.pFromElev.slice(0, phw),
      pX: this.pX.slice(0, phw),
      pY: this.pY.slice(0, phw),
      pPrevX: this.pPrevX.slice(0, phw),
      pPrevY: this.pPrevY.slice(0, phw),
      pTargetX: this.pTargetX.slice(0, phw),
      pTargetY: this.pTargetY.slice(0, phw),
      pTargetId: this.pTargetId.slice(0, phw),
      pSpeed: this.pSpeed.slice(0, phw),
      pDmg: this.pDmg.slice(0, phw),
      pBonusDmg: this.pBonusDmg.slice(0, phw),
      pSplash: this.pSplash.slice(0, phw),
      pLife: this.pLife.slice(0, phw),
    };
  }

  loadSnapshot(s) {
    this.tick = s.tick;
    this.rng.state = s.rngState;
    this.nextOrderId = s.nextOrderId;
    this.winner = s.winner;
    this.terrainVersion = s.terrainVersion;
    this.flowCache.clear(this.terrainVersion);

    this.unitHighWater = s.unitHighWater;
    this.unitCount = s.unitCount;
    this.buildingHighWater = s.buildingHighWater;
    this.buildingCount = s.buildingCount;
    this.projHighWater = s.projHighWater;
    this.projCount = s.projCount;

    this.walkable.set(s.walkable);
    this.buildingAtTile.set(s.buildingAtTile);
    this.minerals.set(s.minerals);
    this.gas.set(s.gas);
    this.supplyUsed.set(s.supplyUsed);
    this.supplyCap.set(s.supplyCap);
    this.totalKills.set(s.totalKills);
    this.totalLosses.set(s.totalLosses);
    this.totalHarvested.set(s.totalHarvested);
    this.fog[0].set(s.fog0);
    this.fog[1].set(s.fog1);
    this.revealTimer[0].set(s.rev0);
    this.revealTimer[1].set(s.rev1);

    this.uAlive.fill(0);
    this.uAlive.set(s.uAlive);
    this.uTeam.set(s.uTeam);
    this.uType.set(s.uType);
    this.uX.set(s.uX);
    this.uY.set(s.uY);
    this.uPrevX.set(s.uPrevX);
    this.uPrevY.set(s.uPrevY);
    this.uAngle.set(s.uAngle);
    this.uPrevAngle.set(s.uPrevAngle);
    this.uTurretAngle.set(s.uTurretAngle);
    this.uPrevTurretAngle.set(s.uPrevTurretAngle);
    this.uHp.set(s.uHp);
    this.uCooldown.set(s.uCooldown);
    this.uAttackFlash.set(s.uAttackFlash);
    this.uTargetId.set(s.uTargetId);
    this.uCarryType.set(s.uCarryType);
    this.uCarryAmt.set(s.uCarryAmt);
    this.uHarvestState.set(s.uHarvestState);
    this.uHarvestTimer.set(s.uHarvestTimer);
    this.uMoveOrderId.set(s.uMoveOrderId);
    this.uLastArrivedOrderId.set(s.uLastArrivedOrderId);
    this.uArrivalRadius.set(s.uArrivalRadius);
    this.uStuckTicks.set(s.uStuckTicks);
    this.uIsMoving.set(s.uIsMoving);
    this.uPatrolOx.set(s.uPatrolOx);
    this.uPatrolOy.set(s.uPatrolOy);
    this.uOrderCount.set(s.uOrderCount);
    this.uOrderType.set(s.uOrderType);
    this.uOrderX.set(s.uOrderX);
    this.uOrderY.set(s.uOrderY);
    this.uOrderArg.set(s.uOrderArg);

    this.bAlive.fill(0);
    this.bAlive.set(s.bAlive);
    this.bTeam.set(s.bTeam);
    this.bType.set(s.bType);
    this.bTileX.set(s.bTileX);
    this.bTileY.set(s.bTileY);
    this.bX.set(s.bX);
    this.bY.set(s.bY);
    this.bHp.set(s.bHp);
    this.bBuilt.set(s.bBuilt);
    this.bBuildProg.set(s.bBuildProg);
    this.bCooldown.set(s.bCooldown);
    this.bAngle.set(s.bAngle);
    this.bRallyX.set(s.bRallyX);
    this.bRallyY.set(s.bRallyY);
    this.bRallyTarget.set(s.bRallyTarget);
    this.bGeyserId.set(s.bGeyserId);
    this.bQueueCount.set(s.bQueueCount);
    this.bQueueType.set(s.bQueueType);
    this.bQueueProg.set(s.bQueueProg);

    this.rAlive.set(s.rAlive);
    this.rAmount.set(s.rAmount);
    this.rRefineryId.set(s.rRefineryId);

    this.pAlive.fill(0);
    this.pAlive.set(s.pAlive);
    this.pTeam.set(s.pTeam);
    this.pStyle.set(s.pStyle);
    this.pBonusTag.set(s.pBonusTag);
    this.pFromElev.set(s.pFromElev);
    this.pX.set(s.pX);
    this.pY.set(s.pY);
    this.pPrevX.set(s.pPrevX);
    this.pPrevY.set(s.pPrevY);
    this.pTargetX.set(s.pTargetX);
    this.pTargetY.set(s.pTargetY);
    this.pTargetId.set(s.pTargetId);
    this.pSpeed.set(s.pSpeed);
    this.pDmg.set(s.pDmg);
    this.pBonusDmg.set(s.pBonusDmg);
    this.pSplash.set(s.pSplash);
    this.pLife.set(s.pLife);

    this._rebuildSpatialGrids();
  }
}

exports.Simulation = Simulation;
  };
  __modules["sim/ai.js"] = function(exports) {
// Fair, zero-cheat, fog-respecting deterministic RTS AI.
// Strictly integer/fixed-point math only. Uses its own RNG separate from sim.rng
// so replay playback (with AI disabled) matches live sim hashes bit-for-bit!
const { TILE_FP, TILE_FP_SHIFT, iclamp, imax, imin, ihypot, tileToFP, fpToTile, } = __require("sim/fixed.js");
const { DeterministicRNG } = __require("sim/rng.js");
const { MAP_W, MAP_H, MAX_UNITS, MAX_BUILDINGS, MAX_ORDERS, MAX_PROD_QUEUE,
  BLD_ID_OFFSET, RES_ID_OFFSET, FOG_VISIBLE,
  RES_CRYSTAL, RES_FLUX,
  U_HARVESTER, U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY, UNIT_TYPE_COUNT,
  B_NEXUS, B_PYLON, B_REFINERY, B_BARRACKS, B_FOUNDRY, B_TURRET,
  ORD_NONE, ORD_BUILD, ORD_HARVEST,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_RALLY,
  UNIT_DEFS, BUILDING_DEFS, } = __require("sim/constants.js");
class FairAI {
  constructor(team, seed, style = -1) {
    this.team = team | 0;
    this.rng = new DeterministicRNG((seed ^ Math.imul((team + 1) | 0, 0x9e3779b9)) | 0);
    // Opening doctrine (0 = Aggressive Bio/Raider, 1 = Macro Mech/Siege), still 100% fair & adaptive!
    this.style = style >= 0 ? (style | 0) : ((team + (seed & 1)) & 1);

    // Fog-only intelligence memory (updated strictly from visible enemies!)
    this.scoutedUnits = new Int32Array(UNIT_TYPE_COUNT);
    this.scoutedTurrets = 0;
    this.knownEnemyBases = []; // { tx, ty, lastSeenTick }
    this.lastScoutTick = -999;
    this.scoutUnitId = -1;

    // Tactical state
    this.state = 'BUILDUP'; // 'BUILDUP' | 'ATTACK' | 'RETREAT'
    this.attackTargetX = 0;
    this.attackTargetY = 0;
    this.retreatUntilTick = 0;
    this.lastAttackCmdTick = -999;
    this.lastMacroTick = -999;
    this.expandAttemptTick = -999;
    this.waveCount = 0;
  }

  // Returns an array of standard Command objects for this tick (recorded in replay!)
  think(sim) {
    const cmds = [];
    const tick = sim.tick;
    const team = this.team;

    // Think every 10 ticks (2 Hz decision rate — fast, human-like APM, zero lag!)
    if (((tick + team * 5) % 10) !== 0) return cmds;

    // Gather ONLY own units/buildings and VISIBLE enemy units/buildings (ZERO CHEATING!)
    const myWorkers = [];
    const idleWorkers = [];
    const myCombat = [];
    const myUnitCounts = new Int32Array(UNIT_TYPE_COUNT);

    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u] || sim.uTeam[u] !== team) continue;
      const ut = sim.uType[u];
      myUnitCounts[ut]++;
      if (ut === U_HARVESTER) {
        myWorkers.push(u);
        if (sim.uOrderCount[u] === 0) idleWorkers.push(u);
      } else {
        myCombat.push(u);
      }
    }

    const myNexuses = [];
    const myBarracks = [];
    const myFoundries = [];
    const myRefineries = [];
    const myTurrets = [];
    let pendingPylons = 0;
    let pendingBarracks = 0;
    let pendingFoundries = 0;
    let pendingNexuses = 0;
    let pendingRefineries = 0;
    let pendingTurrets = 0;

    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b] || sim.bTeam[b] !== team) continue;
      const bt = sim.bType[b];
      const built = sim.bBuilt[b];
      if (bt === B_NEXUS) { if (built) myNexuses.push(b); else pendingNexuses++; }
      else if (bt === B_PYLON) { if (!built) pendingPylons++; }
      else if (bt === B_BARRACKS) { if (built) myBarracks.push(b); else pendingBarracks++; }
      else if (bt === B_FOUNDRY) { if (built) myFoundries.push(b); else pendingFoundries++; }
      else if (bt === B_REFINERY) { if (built) myRefineries.push(b); else pendingRefineries++; }
      else if (bt === B_TURRET) { if (built) myTurrets.push(b); else pendingTurrets++; }
    }

    // Count workers already walking to construct buildings
    for (let i = 0; i < myWorkers.length; i++) {
      const w = myWorkers[i];
      if (sim.uOrderCount[w] > 0 && sim.uOrderType[w * MAX_ORDERS] === ORD_BUILD) {
        const bt = sim.uOrderArg[w * MAX_ORDERS];
        if (bt === B_PYLON) pendingPylons++;
        else if (bt === B_BARRACKS) pendingBarracks++;
        else if (bt === B_FOUNDRY) pendingFoundries++;
        else if (bt === B_NEXUS) pendingNexuses++;
        else if (bt === B_REFINERY) pendingRefineries++;
        else if (bt === B_TURRET) pendingTurrets++;
      }
    }

    if (myNexuses.length === 0 && myWorkers.length === 0 && myCombat.length === 0) return cmds;

    const mainBase = myNexuses.length > 0 ? myNexuses[0] : -1;
    const homeX = mainBase >= 0 ? sim.bX[mainBase] : tileToFP(team === 0 ? 16 : 111);
    const homeY = mainBase >= 0 ? sim.bY[mainBase] : tileToFP(team === 0 ? 16 : 111);

    // 1. Update fog-filtered scouting intel
    const visibleEnemies = this._scanVisibleEnemies(sim);

    // 2. Worker management: assign idle workers + saturate refineries
    this._manageWorkers(sim, cmds, myWorkers, idleWorkers, myRefineries, homeX, homeY);

    // 3. Macro economy & building construction (every 20 ticks = 1s)
    if (tick - this.lastMacroTick >= 20) {
      this.lastMacroTick = tick;
      this._manageMacro(
        sim, cmds, myWorkers, myNexuses, myBarracks, myFoundries, myRefineries, myTurrets,
        myUnitCounts, pendingPylons, pendingBarracks, pendingFoundries, pendingNexuses, pendingRefineries, pendingTurrets,
        homeX, homeY
      );
    }

    // 4. Scouting orders (fair fog scouting!)
    this._manageScouting(sim, cmds, myWorkers, myCombat, homeX, homeY);

    // 5. Tactical army control (defense, timing attacks, retreat when outmatched!)
    this._manageArmy(sim, cmds, myCombat, myNexuses, myTurrets, visibleEnemies, homeX, homeY);

    return cmds;
  }

  _scanVisibleEnemies(sim) {
    const team = this.team;
    const fog = sim.fog[team];
    const visUnits = [];
    const visBuildings = [];

    // Slow decay of remembered enemy composition every 100 ticks
    if ((sim.tick % 100) === 0) {
      for (let i = 0; i < UNIT_TYPE_COUNT; i++) {
        this.scoutedUnits[i] = (this.scoutedUnits[i] * 7 / 8) | 0;
      }
      this.scoutedTurrets = (this.scoutedTurrets * 3 / 4) | 0;
    }

    const curSeenTypes = new Int32Array(UNIT_TYPE_COUNT);
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u] || sim.uTeam[u] === team) continue;
      if (!sim.isUnitVisibleTo(team, u)) continue;
      visUnits.push(u);
      curSeenTypes[sim.uType[u]]++;
    }
    for (let i = 0; i < UNIT_TYPE_COUNT; i++) {
      if (curSeenTypes[i] > this.scoutedUnits[i]) {
        this.scoutedUnits[i] = curSeenTypes[i];
      }
    }

    let seenTurrets = 0;
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b] || sim.bTeam[b] === team) continue;
      const btx = iclamp(sim.bX[b] >> TILE_FP_SHIFT, 0, MAP_W - 1);
      const bty = iclamp(sim.bY[b] >> TILE_FP_SHIFT, 0, MAP_H - 1);
      if (fog[bty * MAP_W + btx] !== FOG_VISIBLE) continue;
      visBuildings.push(b);
      if (sim.bType[b] === B_TURRET) seenTurrets++;
      // Remember confirmed enemy base/building coordinates
      const tx = sim.bTileX[b];
      const ty = sim.bTileY[b];
      let found = false;
      for (let k = 0; k < this.knownEnemyBases.length; k++) {
        const kb = this.knownEnemyBases[k];
        if (ihypot(tileToFP(kb.tx - tx), tileToFP(kb.ty - ty)) < 10 * TILE_FP) {
          kb.tx = tx;
          kb.ty = ty;
          kb.lastSeenTick = sim.tick;
          found = true;
          break;
        }
      }
      if (!found) {
        this.knownEnemyBases.push({ tx, ty, lastSeenTick: sim.tick });
      }
    }
    if (seenTurrets > this.scoutedTurrets) this.scoutedTurrets = seenTurrets;

    // Prune known enemy base locations if we currently see that spot empty!
    for (let k = this.knownEnemyBases.length - 1; k >= 0; k--) {
      const kb = this.knownEnemyBases[k];
      const idx = iclamp(kb.ty, 0, MAP_H - 1) * MAP_W + iclamp(kb.tx, 0, MAP_W - 1);
      if (fog[idx] === FOG_VISIBLE) {
        let stillThere = false;
        for (let i = 0; i < visBuildings.length; i++) {
          const vb = visBuildings[i];
          if (ihypot(sim.bX[vb] - tileToFP(kb.tx), sim.bY[vb] - tileToFP(kb.ty)) < 10 * TILE_FP) {
            stillThere = true;
            break;
          }
        }
        if (!stillThere) this.knownEnemyBases.splice(k, 1);
      }
    }

    return { units: visUnits, buildings: visBuildings };
  }

  _manageWorkers(sim, cmds, myWorkers, idleWorkers, myRefineries, homeX, homeY) {
    const team = this.team;

    // Send idle workers to nearest crystal
    if (idleWorkers.length > 0) {
      for (let i = 0; i < idleWorkers.length; i++) {
        const w = idleWorkers[i];
        if (w === this.scoutUnitId) continue;
        const r = sim._findNearestResource(team, sim.uX[w], sim.uY[w], RES_CRYSTAL);
        if (r >= 0) {
          cmds.push({ p: team, type: CMD_HARVEST, u: [w], target: RES_ID_OFFSET + r, shift: 0 });
        }
      }
    }

    // Ensure up to 3 workers assigned to each completed Refinery
    if ((sim.tick % 40) === 0 && myRefineries.length > 0) {
      for (let i = 0; i < myRefineries.length; i++) {
        const refB = myRefineries[i];
        const gId = sim.bGeyserId[refB];
        if (gId < 0 || sim.rAmount[gId] <= 0) continue;
        const targetId = BLD_ID_OFFSET + refB;
        let assigned = 0;
        for (let j = 0; j < myWorkers.length; j++) {
          const w = myWorkers[j];
          const base = w * MAX_ORDERS;
          if (sim.uOrderCount[w] > 0 && sim.uOrderType[base] === ORD_HARVEST && sim.uOrderArg[base] === targetId) {
            assigned++;
          }
        }
        if (assigned < 3) {
          // Pick closest mineral-harvesting worker near this refinery
          let bestW = -1;
          let bestD = 22 * TILE_FP;
          for (let j = 0; j < myWorkers.length; j++) {
            const w = myWorkers[j];
            if (w === this.scoutUnitId) continue;
            const base = w * MAX_ORDERS;
            if (sim.uOrderCount[w] > 0 && sim.uOrderType[base] === ORD_BUILD) continue;
            if (sim.uOrderCount[w] > 0 && sim.uOrderType[base] === ORD_HARVEST && sim.uOrderArg[base] >= BLD_ID_OFFSET && sim.uOrderArg[base] < RES_ID_OFFSET) continue;
            const d = ihypot(sim.uX[w] - sim.bX[refB], sim.uY[w] - sim.bY[refB]);
            if (d < bestD) { bestD = d; bestW = w; }
          }
          if (bestW >= 0) {
            cmds.push({ p: team, type: CMD_HARVEST, u: [bestW], target: targetId, shift: 0 });
          }
        }
      }
    }
  }

  _manageMacro(
    sim, cmds, myWorkers, myNexuses, myBarracks, myFoundries, myRefineries, myTurrets,
    myUnitCounts, pendingPylons, pendingBarracks, pendingFoundries, pendingNexuses, pendingRefineries, pendingTurrets,
    homeX, homeY
  ) {
    const team = this.team;
    let m = sim.minerals[team];
    let g = sim.gas[team];
    const supUsed = sim.supplyUsed[team];
    const supCap = sim.supplyCap[team];
    const workerCount = myUnitCounts[U_HARVESTER];
    const targetWorkers = imin(32, imax(14, myNexuses.length * 13));

    const pickBuilder = (nearX, nearY) => {
      let best = -1;
      let bestD = 0x7fffffff;
      for (let i = 0; i < myWorkers.length; i++) {
        const w = myWorkers[i];
        if (w === this.scoutUnitId) continue;
        if (sim.uOrderCount[w] > 0 && sim.uOrderType[w * MAX_ORDERS] === ORD_BUILD) continue;
        const d = ihypot(sim.uX[w] - nearX, sim.uY[w] - nearY);
        if (d < bestD) { bestD = d; best = w; }
      }
      return best;
    };

    // 1. Supply Pylon if near supply block!
    const effCap = supCap + pendingPylons * 12;
    if (supUsed + 6 >= effCap && supCap < 200 && m >= 100 && pendingPylons < 2 && myNexuses.length > 0) {
      const spot = this._findBuildSpot(sim, B_PYLON, fpToTile(homeX), fpToTile(homeY), 14);
      const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
      if (spot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_PYLON, tx: spot.tx, ty: spot.ty, shift: 0 });
        m -= 100;
      }
    }

    // 2. Train Workers at Nexuses
    if (workerCount < targetWorkers && m >= 50 && supUsed + 1 <= supCap) {
      for (let i = 0; i < myNexuses.length; i++) {
        const nb = myNexuses[i];
        if (sim.bQueueCount[nb] < 2 && m >= 50) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [nb], uType: U_HARVESTER });
          m -= 50;
          break;
        }
      }
    }

    // 3. Build Refinery on nearest free geyser near an owned Nexus
    const wantRefineries = imin(myNexuses.length + 1, 3);
    if (myRefineries.length + pendingRefineries < wantRefineries && myBarracks.length + pendingBarracks >= 1 && m >= 75) {
      const gSpot = this._findRefinerySpot(sim, myNexuses);
      const builder = gSpot ? pickBuilder(tileToFP(gSpot.tx), tileToFP(gSpot.ty)) : -1;
      if (gSpot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_REFINERY, tx: gSpot.tx, ty: gSpot.ty, shift: 0 });
        m -= 75;
      }
    }

    // 4. Build Barracks (scale aggressively with economy!)
    const wantBarracks = this.style === 0
      ? imin(6, 2 + myNexuses.length + (m > 450 ? 2 : 0))
      : imin(5, 1 + myNexuses.length + (m > 500 ? 1 : 0));
    if (myBarracks.length + pendingBarracks < wantBarracks && m >= 150 && pendingBarracks < 2) {
      const anchorB = myNexuses[myNexuses.length - 1];
      const atx = anchorB !== undefined ? fpToTile(sim.bX[anchorB]) : fpToTile(homeX);
      const aty = anchorB !== undefined ? fpToTile(sim.bY[anchorB]) : fpToTile(homeY);
      const spot = this._findBuildSpot(sim, B_BARRACKS, atx, aty, 16);
      const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
      if (spot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_BARRACKS, tx: spot.tx, ty: spot.ty, shift: 0 });
        m -= 150;
      }
    }

    // 5. Build Foundry (tech to Railwalkers & Artillery!)
    const wantFoundries = this.style === 1
      ? imin(3, myNexuses.length + (m > 500 && g > 200 ? 1 : 0))
      : (sim.tick > 1400 ? imin(3, myNexuses.length) : 1);
    if (myBarracks.length >= 1 && myFoundries.length + pendingFoundries < wantFoundries && m >= 200 && g >= 75 && pendingFoundries === 0) {
      const spot = this._findBuildSpot(sim, B_FOUNDRY, fpToTile(homeX), fpToTile(homeY), 16);
      const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
      if (spot && builder >= 0) {
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_FOUNDRY, tx: spot.tx, ty: spot.ty, shift: 0 });
        m -= 200;
        g -= 75;
      }
    }

    // 6. Expand to Natural / Third Base!
    const wantNexuses = sim.tick > 3200 ? 3 : sim.tick > 1300 ? 2 : 1;
    if (
      myNexuses.length + pendingNexuses < wantNexuses &&
      pendingNexuses === 0 &&
      m >= 350 &&
      sim.tick - this.expandAttemptTick > 200
    ) {
      const expSpot = this._findExpansionSpot(sim, myNexuses, homeX, homeY);
      const builder = expSpot ? pickBuilder(tileToFP(expSpot.tx), tileToFP(expSpot.ty)) : -1;
      if (expSpot && builder >= 0) {
        this.expandAttemptTick = sim.tick;
        cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_NEXUS, tx: expSpot.tx, ty: expSpot.ty, shift: 0 });
        m -= 350;
      }
    }

    // 7. Defensive Turret near natural/main entrance (1 per Nexus, max 3)
    if (
      myBarracks.length >= 1 &&
      myTurrets.length + pendingTurrets < imin(3, myNexuses.length) &&
      sim.tick > 1400 &&
      m >= 125 && g >= 25 &&
      pendingTurrets === 0
    ) {
      const anchorB = myNexuses[myNexuses.length - 1];
      if (anchorB !== undefined) {
        // Place turret toward map center from base
        const btx = fpToTile(sim.bX[anchorB]);
        const bty = fpToTile(sim.bY[anchorB]);
        const dirX = btx < 64 ? 6 : -6;
        const dirY = bty < 64 ? 6 : -6;
        const spot = this._findBuildSpot(sim, B_TURRET, btx + dirX, bty + dirY, 10);
        const builder = spot ? pickBuilder(tileToFP(spot.tx), tileToFP(spot.ty)) : -1;
        if (spot && builder >= 0) {
          cmds.push({ p: team, type: CMD_BUILD, u: [builder], bType: B_TURRET, tx: spot.tx, ty: spot.ty, shift: 0 });
          m -= 125;
          g -= 25;
        }
      }
    }

    // 8. Adaptive Counter Unit Production!
    // Choose unit types based on what enemy composition was ACTUALLY SCOUTED!
    const enemyLight = this.scoutedUnits[U_TROOPER] + this.scoutedUnits[U_LANCER];
    const enemyArmored = this.scoutedUnits[U_PYRO] + this.scoutedUnits[U_RAILWALKER] + this.scoutedUnits[U_ARTILLERY];
    const enemySiege = this.scoutedUnits[U_ARTILLERY] + this.scoutedTurrets;

    // Barracks production (Trooper / Lancer / Pyro)
    if (myBarracks.length > 0 && supUsed + 2 <= supCap) {
      for (let i = 0; i < myBarracks.length; i++) {
        const bb = myBarracks[i];
        if (sim.bQueueCount[bb] >= 2) continue;

        let pick = U_TROOPER;
        const roll = this.rng.nextInt(100);

        if (enemyLight >= 4 && enemyLight > enemyArmored && m >= 100 && g >= 25) {
          // Counter Light swarms with Pyros!
          pick = roll < 60 ? U_PYRO : roll < 85 ? U_TROOPER : U_LANCER;
        } else if (enemySiege >= 2 && m >= 75 && g >= 25) {
          // Counter Artillery/Turrets with fast Lancers!
          pick = roll < 65 ? U_LANCER : U_TROOPER;
        } else if (enemyArmored >= 3 && m >= 75 && g >= 25) {
          // Counter Armored with Lancers + Trooper meatshield!
          pick = roll < 55 ? U_LANCER : U_TROOPER;
        } else {
          // Opening doctrine mix before enemy army is heavily scouted
          if (this.style === 0) {
            pick = (roll < 35 && m >= 100 && g >= 25) ? U_PYRO
              : (roll < 65 && m >= 75 && g >= 25) ? U_LANCER
              : U_TROOPER;
          } else {
            pick = (roll < 30 && m >= 100 && g >= 25) ? U_PYRO
              : (roll < 50 && m >= 75 && g >= 25) ? U_LANCER
              : U_TROOPER;
          }
        }

        const uDef = UNIT_DEFS[pick];
        if (m >= uDef.costM && g >= uDef.costG && supUsed + uDef.supply <= supCap) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [bb], uType: pick });
          m -= uDef.costM;
          g -= uDef.costG;
        } else if (m >= 50 && supUsed + 1 <= supCap) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [bb], uType: U_TROOPER });
          m -= 50;
        }
      }
    }

    // Foundry production (Railwalker / Artillery)
    if (myFoundries.length > 0 && supUsed + 3 <= supCap) {
      for (let i = 0; i < myFoundries.length; i++) {
        const fb = myFoundries[i];
        if (sim.bQueueCount[fb] >= 2) continue;

        let pick = U_RAILWALKER;
        const roll = this.rng.nextInt(100);
        if (enemyLight >= 5 && enemyLight > enemyArmored && m >= 150 && g >= 100) {
          pick = roll < 65 ? U_ARTILLERY : U_RAILWALKER;
        } else if (enemyArmored >= 3) {
          pick = roll < 70 ? U_RAILWALKER : U_ARTILLERY;
        } else if (this.scoutedTurrets >= 1 && m >= 150 && g >= 100) {
          pick = U_ARTILLERY;
        } else {
          pick = (roll < 45 && m >= 150 && g >= 100) ? U_ARTILLERY : U_RAILWALKER;
        }

        const uDef = UNIT_DEFS[pick];
        if (m >= uDef.costM && g >= uDef.costG && supUsed + uDef.supply <= supCap) {
          cmds.push({ p: team, type: CMD_TRAIN, b: [fb], uType: pick });
          m -= uDef.costM;
          g -= uDef.costG;
        }
      }
    }

    // Set rallies toward staging area between home and center
    if ((sim.tick % 200) === 0 && (myBarracks.length > 0 || myFoundries.length > 0)) {
      const rx = ((homeX * 2 + tileToFP(64)) / 3) | 0;
      const ry = ((homeY * 2 + tileToFP(64)) / 3) | 0;
      const prodB = myBarracks.concat(myFoundries);
      cmds.push({ p: team, type: CMD_RALLY, b: prodB, x: rx, y: ry, target: -1 });
    }
  }

  _manageScouting(sim, cmds, myWorkers, myCombat, homeX, homeY) {
    const team = this.team;
    // Check if current scout is dead
    if (this.scoutUnitId >= 0 && (!sim.uAlive[this.scoutUnitId] || sim.uTeam[this.scoutUnitId] !== team)) {
      this.scoutUnitId = -1;
    }

    // Scout at ~25s (tick 500) and periodically every ~45s (900 ticks)
    if (this.scoutUnitId < 0 && sim.tick >= 480 && sim.tick - this.lastScoutTick >= 800) {
      // Prefer a fast Lancer scout if available, otherwise a spare Harvester
      let scout = -1;
      for (let i = 0; i < myCombat.length; i++) {
        if (sim.uType[myCombat[i]] === U_LANCER) { scout = myCombat[i]; break; }
      }
      if (scout < 0 && myCombat.length > 0) scout = myCombat[0];
      if (scout < 0 && myWorkers.length >= 8) scout = myWorkers[myWorkers.length - 1];

      if (scout >= 0) {
        this.scoutUnitId = scout;
        this.lastScoutTick = sim.tick;
        // Scout enemy possible base locations on the map!
        const enemyBases = sim.map.bases.filter((b) => b.ownerHint !== team);
        const pickBase = enemyBases.length > 0
          ? enemyBases[this.rng.nextInt(enemyBases.length)]
          : { tx: team === 0 ? 111 : 16, ty: team === 0 ? 111 : 16 };
        cmds.push({
          p: team,
          type: CMD_MOVE,
          u: [scout],
          x: tileToFP(pickBase.tx),
          y: tileToFP(pickBase.ty),
          shift: 0,
        });
      }
    }
  }

  _manageArmy(sim, cmds, myCombat, myNexuses, myTurrets, visibleEnemies, homeX, homeY) {
    const team = this.team;
    if (myCombat.length === 0) return;

    // Filter out active scout from main army
    const army = [];
    for (let i = 0; i < myCombat.length; i++) {
      if (myCombat[i] !== this.scoutUnitId) army.push(myCombat[i]);
    }
    if (army.length === 0) return;

    // 1. Check if any own base is under immediate visible attack!
    let threatX = -1, threatY = -1;
    for (let i = 0; i < visibleEnemies.units.length && threatX < 0; i++) {
      const eu = visibleEnemies.units[i];
      for (let j = 0; j < myNexuses.length; j++) {
        const nb = myNexuses[j];
        if (ihypot(sim.uX[eu] - sim.bX[nb], sim.uY[eu] - sim.bY[nb]) < 20 * TILE_FP) {
          threatX = sim.uX[eu];
          threatY = sim.uY[eu];
          break;
        }
      }
    }

    if (threatX >= 0) {
      if (sim.tick - this.lastAttackCmdTick >= 30) {
        this.lastAttackCmdTick = sim.tick;
        this.state = 'DEFEND';
        cmds.push({ p: team, type: CMD_ATTACK_MOVE, u: army, x: threatX, y: threatY, shift: 0 });
      }
      return;
    }

    // Compute army centroid & combat power
    let sumX = 0, sumY = 0, myPower = 0;
    for (let i = 0; i < army.length; i++) {
      const u = army[i];
      sumX += sim.uX[u] >> 8;
      sumY += sim.uY[u] >> 8;
      const def = UNIT_DEFS[sim.uType[u]];
      myPower += ((def.value * sim.uHp[u]) / def.maxHp) | 0;
    }
    const armyCx = ((sumX / army.length) | 0) << 8;
    const armyCy = ((sumY / army.length) | 0) << 8;

    // 2. Tactical Retreat Check!
    // Evaluate visible enemy strength near our advancing army (ONLY visible enemies!).
    const distFromHome = ihypot(armyCx - homeX, armyCy - homeY);
    if (this.state === 'ATTACK' && distFromHome > 24 * TILE_FP && visibleEnemies.units.length > 0) {
      let localEnemyPower = 0;
      for (let i = 0; i < visibleEnemies.units.length; i++) {
        const eu = visibleEnemies.units[i];
        if (ihypot(sim.uX[eu] - armyCx, sim.uY[eu] - armyCy) < 18 * TILE_FP) {
          const def = UNIT_DEFS[sim.uType[eu]];
          localEnemyPower += ((def.value * sim.uHp[eu]) / def.maxHp) | 0;
        }
      }
      for (let i = 0; i < visibleEnemies.buildings.length; i++) {
        const eb = visibleEnemies.buildings[i];
        if (sim.bType[eb] === B_TURRET && ihypot(sim.bX[eb] - armyCx, sim.bY[eb] - armyCy) < 14 * TILE_FP) {
          localEnemyPower += 250;
        }
      }

      // If significantly outmatched locally, retreat to rally point and regroup!
      if (localEnemyPower > ((myPower * 135) / 100 | 0)) {
        this.state = 'RETREAT';
        this.retreatUntilTick = sim.tick + 160; // 8s regroup
        this.lastAttackCmdTick = sim.tick;
        const rx = ((homeX * 3 + tileToFP(64)) / 4) | 0;
        const ry = ((homeY * 3 + tileToFP(64)) / 4) | 0;
        cmds.push({ p: team, type: CMD_MOVE, u: army, x: rx, y: ry, shift: 0 });
        return;
      }
    }

    if (this.state === 'RETREAT' && sim.tick < this.retreatUntilTick) {
      return;
    }

    // 3. Decide when to launch an attack push!
    // Style 0 pushes earlier & aggressively; Style 1 builds a heavier mech timing push.
    // Past 3:00 (tick 3600), escalate decisively so matches reach a thrilling finish around ~4-6 min!
    const baseThreshold = this.style === 0 ? 8 : 13;
    const attackThreshold = sim.tick > 4200 ? 6 : imin(20, baseThreshold + this.waveCount * 2);

    if (army.length >= attackThreshold || (this.state === 'ATTACK' && army.length >= 4)) {
      if (this.state !== 'ATTACK' || sim.tick - this.lastAttackCmdTick >= 60) {
        if (this.state !== 'ATTACK') this.waveCount++;
        this.state = 'ATTACK';
        this.lastAttackCmdTick = sim.tick;

        // Pick target strictly from visible enemy buildings/units OR confirmed scouted bases OR systematic enemy-half sweep!
        let tx = 0, ty = 0;
        if (visibleEnemies.buildings.length > 0) {
          const tb = visibleEnemies.buildings[0];
          tx = sim.bX[tb];
          ty = sim.bY[tb];
        } else if (this.knownEnemyBases.length > 0) {
          const kb = this.knownEnemyBases[0];
          tx = tileToFP(kb.tx);
          ty = tileToFP(kb.ty);
        } else if (visibleEnemies.units.length > 0) {
          const tu = visibleEnemies.units[0];
          tx = sim.uX[tu];
          ty = sim.uY[tu];
        } else {
          // Sweep enemy bases and surrounding build areas (fog-fair!)
          const sweepPoints = team === 0
            ? [[111, 111], [109, 79], [71, 111], [100, 102], [116, 100], [100, 116], [85, 85], [64, 64]]
            : [[16, 16], [18, 48], [56, 16], [27, 25], [11, 27], [27, 11], [42, 42], [64, 64]];
          const idx = ((sim.tick / 120 | 0) + this.waveCount) % sweepPoints.length;
          tx = tileToFP(sweepPoints[idx][0]);
          ty = tileToFP(sweepPoints[idx][1]);
        }

        cmds.push({ p: team, type: CMD_ATTACK_MOVE, u: army, x: tx, y: ty, shift: 0 });
      }
    } else if (this.state !== 'BUILDUP') {
      this.state = 'BUILDUP';
      const rx = ((homeX * 2 + tileToFP(64)) / 3) | 0;
      const ry = ((homeY * 2 + tileToFP(64)) / 3) | 0;
      cmds.push({ p: team, type: CMD_ATTACK_MOVE, u: army, x: rx, y: ry, shift: 0 });
    }
  }

  _findBuildSpot(sim, bType, centerTx, centerTy, maxRadius) {
    const team = this.team;
    const sz = BUILDING_DEFS[bType].size;
    // Spiral search outward from centerTx, centerTy with deterministic start offset
    const off = this.rng.nextInt(4);
    for (let r = 3; r <= maxRadius; r += 1) {
      for (let s = 0; s < 4; s++) {
        const side = (s + off) & 3;
        for (let k = -r; k <= r; k += 2) {
          let tx, ty;
          if (side === 0) { tx = centerTx + k; ty = centerTy - r; }
          else if (side === 1) { tx = centerTx + r; ty = centerTy + k; }
          else if (side === 2) { tx = centerTx - k; ty = centerTy + r; }
          else { tx = centerTx - r; ty = centerTy - k; }
          tx = iclamp(tx, 3, MAP_W - sz - 3);
          ty = iclamp(ty, 3, MAP_H - sz - 3);
          if (sim.canPlaceBuilding(team, bType, tx, ty)) {
            return { tx, ty };
          }
        }
      }
    }
    return null;
  }

  _findRefinerySpot(sim, myNexuses) {
    const team = this.team;
    let best = null;
    let bestD = 20 * TILE_FP;
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r] || sim.rType[r] !== RES_FLUX || sim.rRefineryId[r] >= 0) continue;
      for (let i = 0; i < myNexuses.length; i++) {
        const nb = myNexuses[i];
        const d = ihypot(sim.rX[r] - sim.bX[nb], sim.rY[r] - sim.bY[nb]);
        if (d < bestD) {
          const tx = sim.rTileX[r] - 1;
          const ty = sim.rTileY[r] - 1;
          if (sim.canPlaceBuilding(team, B_REFINERY, tx, ty)) {
            bestD = d;
            best = { tx, ty };
          }
        }
      }
    }
    return best;
  }

  _findExpansionSpot(sim, myNexuses, homeX, homeY) {
    const team = this.team;
    const bases = sim.map.bases;
    let best = null;
    let bestD = 0x7fffffff;
    for (let i = 0; i < bases.length; i++) {
      const bs = bases[i];
      // Skip if we already have a Nexus near this spot
      let owned = false;
      for (let j = 0; j < myNexuses.length; j++) {
        const nb = myNexuses[j];
        if (ihypot(tileToFP(bs.tx) - sim.bX[nb], tileToFP(bs.ty) - sim.bY[nb]) < 14 * TILE_FP) {
          owned = true;
          break;
        }
      }
      if (owned) continue;
      // Only consider spots not visibly occupied by enemy
      const tx = bs.tx - 2;
      const ty = bs.ty - 2;
      const d = ihypot(tileToFP(bs.tx) - homeX, tileToFP(bs.ty) - homeY);
      if (d < bestD && sim.canPlaceBuilding(team, B_NEXUS, tx, ty)) {
        bestD = d;
        best = { tx, ty };
      }
    }
    return best;
  }
}

exports.FairAI = FairAI;
  };
  __modules["sim/replay.js"] = function(exports) {
// Commands-only Replay recorder, JSON serializer, and fast Snapshot-backed timeline seeker.
// Exported replay files contain ONLY seed, mapId, totalTicks, and commands — zero snapshots!
const { Simulation } = __require("sim/sim.js");
const SNAPSHOT_INTERVAL = 400; // Every 20s of game time (in-memory only!)

class ReplayRecorder {
  constructor(seed, mapId = 'skirmish', mode = 'skirmish') {
    this.seed = seed | 0;
    this.mapId = mapId;
    this.mode = mode;
    this.totalTicks = 0;
    this.commands = []; // { t, p, type, ... }
  }

  record(tick, cmd) {
    // Store minimal command payload (deep-copy unit/building id arrays so later mutations can't corrupt log)
    const entry = { t: tick | 0, p: cmd.p | 0, type: cmd.type | 0 };
    if (cmd.u) entry.u = cmd.u.slice();
    if (cmd.b) entry.b = cmd.b.slice();
    if (cmd.x !== undefined) entry.x = cmd.x | 0;
    if (cmd.y !== undefined) entry.y = cmd.y | 0;
    if (cmd.tx !== undefined) entry.tx = cmd.tx | 0;
    if (cmd.ty !== undefined) entry.ty = cmd.ty | 0;
    if (cmd.target !== undefined) entry.target = cmd.target | 0;
    if (cmd.bType !== undefined) entry.bType = cmd.bType | 0;
    if (cmd.uType !== undefined) entry.uType = cmd.uType | 0;
    if (cmd.bId !== undefined) entry.bId = cmd.bId | 0;
    if (cmd.slot !== undefined) entry.slot = cmd.slot | 0;
    if (cmd.shift) entry.shift = 1;
    this.commands.push(entry);
  }

  setTotalTicks(t) {
    if (t > this.totalTicks) this.totalTicks = t | 0;
  }

  toData() {
    return {
      version: 1,
      seed: this.seed,
      mapId: this.mapId,
      mode: this.mode,
      totalTicks: this.totalTicks,
      commands: this.commands,
    };
  }

  toJSON() {
    return JSON.stringify(this.toData());
  }

  static fromJSON(jsonStr) {
    const data = JSON.parse(jsonStr);
    if (!data || typeof data.seed !== 'number' || !Array.isArray(data.commands)) {
      throw new Error('Invalid replay JSON format');
    }
    const rec = new ReplayRecorder(data.seed, data.mapId || 'skirmish', data.mode || 'skirmish');
    rec.totalTicks = (data.totalTicks | 0) || 0;
    rec.commands = data.commands;
    return rec;
  }
}

class ReplayPlayer {
  constructor(replayData, simOptions = {}) {
    this.data = replayData;
    this.simOptions = simOptions;
    this.commands = replayData.commands || [];
    this.totalTicks = replayData.totalTicks | 0;
    if (this.commands.length > 0) {
      const lastCmdTick = this.commands[this.commands.length - 1].t | 0;
      if (lastCmdTick > this.totalTicks) this.totalTicks = lastCmdTick;
    }

    // Index commands by tick bucket for O(1) lookup per tick
    this.cmdsByTick = new Map();
    for (let i = 0; i < this.commands.length; i++) {
      const c = this.commands[i];
      const t = c.t | 0;
      let list = this.cmdsByTick.get(t);
      if (!list) {
        list = [];
        this.cmdsByTick.set(t, list);
      }
      list.push(c);
    }

    // Runtime-only deterministic keyframe snapshot cache (not serialized in replay file!)
    this.snapshots = new Map();
    this.sim = this._createFreshSim();
    this.snapshots.set(0, this.sim.saveSnapshot());
  }

  _createFreshSim() {
    const sim = new Simulation(this.data.seed, this.data.mapId || 'skirmish', this.simOptions);
    if (this.data.mode === 'stress') {
      sim.setupStressBattle();
    } else if (this.data.mode === 'bridge_test') {
      sim.setupBridgeTest(500);
    } else {
      sim.setupSkirmish();
    }
    return sim;
  }

  // Step replay forward by 1 tick (applying any commands stamped for this tick BEFORE stepping,
  // matching live match execution order identically!)
  stepOne() {
    const curTick = this.sim.tick;
    const cmds = this.cmdsByTick.get(curTick);
    if (cmds) {
      for (let i = 0; i < cmds.length; i++) {
        this.sim.applyCommand(cmds[i]);
      }
    }
    this.sim.step();
    if ((this.sim.tick % SNAPSHOT_INTERVAL) === 0 && !this.snapshots.has(this.sim.tick)) {
      this.snapshots.set(this.sim.tick, this.sim.saveSnapshot());
    }
  }

  // Seek to ANY targetTick (forwards or backwards) in << 1 second!
  // Uses nearest in-memory snapshot <= targetTick and deterministically steps forward.
  seekTo(targetTick) {
    targetTick = targetTick | 0;
    if (targetTick < 0) targetTick = 0;
    if (targetTick > this.totalTicks) targetTick = this.totalTicks;

    // Disable transient FX event collection during fast-forward for max speed!
    const prevCollect = this.sim.collectEvents;
    this.sim.collectEvents = 0;

    // Find highest cached snapshot <= targetTick
    let bestSnapTick = 0;
    if (this.sim.tick <= targetTick) {
      // Can either continue from current tick or jump to a closer snapshot
      bestSnapTick = this.sim.tick;
    }
    for (const st of this.snapshots.keys()) {
      if (st <= targetTick && st > bestSnapTick) {
        bestSnapTick = st;
      }
    }

    // If seeking backward OR a cached snapshot is closer than current tick, restore snapshot
    if (this.sim.tick > targetTick || bestSnapTick > this.sim.tick) {
      const snap = this.snapshots.get(bestSnapTick);
      if (snap) {
        this.sim.loadSnapshot(snap);
      } else {
        this.sim = this._createFreshSim();
        this.snapshots.set(0, this.sim.saveSnapshot());
      }
    }

    while (this.sim.tick < targetTick) {
      this.stepOne();
    }

    this.sim.collectEvents = prevCollect;
    this.sim.events.length = 0;
    return this.sim;
  }
}

exports.SNAPSHOT_INTERVAL = SNAPSHOT_INTERVAL;
exports.ReplayRecorder = ReplayRecorder;
exports.ReplayPlayer = ReplayPlayer;
  };
  __modules["render/atlas.js"] = function(exports) {
// Procedural Sprite Atlas generator (1024x1024 Canvas2D, zero external image assets!).
// Generates distinct sci-fi top-down vector sprites for all 6 units (+ turrets), 6 buildings,
// resources, shadows, selection rings, projectiles, and explosion particles.
const { U_HARVESTER, U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY,
  B_NEXUS, B_PYLON, B_REFINERY, B_BARRACKS, B_FOUNDRY, B_TURRET, } = __require("sim/constants.js");
const ATLAS_SIZE = 1024;
const CELL = 64;

const TEAM_COLORS = [
  { main: '#2ea8ff', dark: '#10497d', light: '#8ce6ff', core: '#5cf2ff' }, // Team 0 Blue
  { main: '#ff4254', dark: '#7a1220', light: '#ff9ca6', core: '#ffae52' }, // Team 1 Red
];

function uvRect(px, py, pw, ph) {
  return {
    u: px / ATLAS_SIZE,
    v: py / ATLAS_SIZE,
    uw: pw / ATLAS_SIZE,
    vh: ph / ATLAS_SIZE,
    px, py, pw, ph,
  };
}

function createSpriteAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const sprites = {
    unit: [[], []],     // [team][uType]
    turret: [[], []],   // [team][uType] (for Railwalker, Artillery)
    building: [[], []], // [team][bType]
    bTurret: [null, null], // Defense turret top
    crystal: null,
    geyser: null,
    shadow: null,
    ring: null,
    glow: null,
    white: null,
    bolt: null,
  };

  // --- Row 0 & Row 1: Units for Team 0 & Team 1 (64x64 each) ---
  for (let team = 0; team < 2; team++) {
    const pal = TEAM_COLORS[team];
    const rowY = team * CELL;

    for (let ut = 0; ut < 6; ut++) {
      const cx = ut * CELL + CELL / 2;
      const cy = rowY + CELL / 2;
      ctx.save();
      ctx.translate(cx, cy);
      drawUnitSprite(ctx, ut, pal);
      ctx.restore();
      sprites.unit[team][ut] = uvRect(ut * CELL, rowY, CELL, CELL);
    }

    // Independent Turrets for Railwalker (col 6), Artillery (col 7), Defense Turret (col 8)
    drawTurretSlot(ctx, 6 * CELL + 32, rowY + 32, 'rail', pal);
    sprites.turret[team][U_RAILWALKER] = uvRect(6 * CELL, rowY, CELL, CELL);

    drawTurretSlot(ctx, 7 * CELL + 32, rowY + 32, 'artillery', pal);
    sprites.turret[team][U_ARTILLERY] = uvRect(7 * CELL, rowY, CELL, CELL);

    drawTurretSlot(ctx, 8 * CELL + 32, rowY + 32, 'defense', pal);
    sprites.bTurret[team] = uvRect(8 * CELL, rowY, CELL, CELL);
  }

  // --- Row 2..5: Buildings (128x128 each! Team 0 at y=128, Team 1 at y=256) ---
  for (let team = 0; team < 2; team++) {
    const pal = TEAM_COLORS[team];
    const rowY = 128 + team * 128;
    for (let bt = 0; bt < 6; bt++) {
      const bx = bt * 128;
      ctx.save();
      ctx.translate(bx + 64, rowY + 64);
      drawBuildingSprite(ctx, bt, pal);
      ctx.restore();
      sprites.building[team][bt] = uvRect(bx, rowY, 128, 128);
    }
  }

  // --- Row y=384: Resources & FX primitives (64x64 each) ---
  // Crystal cluster (0, 384)
  ctx.save();
  ctx.translate(32, 384 + 32);
  drawCrystalSprite(ctx);
  ctx.restore();
  sprites.crystal = uvRect(0, 384, 64, 64);

  // Flux Geyser (64, 384)
  ctx.save();
  ctx.translate(96, 384 + 32);
  drawGeyserSprite(ctx);
  ctx.restore();
  sprites.geyser = uvRect(64, 384, 64, 64);

  // Soft shadow disc (128, 384)
  {
    const g = ctx.createRadialGradient(160, 416, 4, 160, 416, 28);
    g.addColorStop(0, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(160, 416, 28, 0, Math.PI * 2);
    ctx.fill();
    sprites.shadow = uvRect(128, 384, 64, 64);
  }

  // Crisp selection ring (192, 384)
  {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(224, 416, 26, 0, Math.PI * 2);
    ctx.stroke();
    sprites.ring = uvRect(192, 384, 64, 64);
  }

  // Soft additive glow / explosion particle (256, 384)
  {
    const g = ctx.createRadialGradient(288, 416, 1, 288, 416, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,245,210,0.8)');
    g.addColorStop(0.7, 'rgba(255,160,60,0.3)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(288, 416, 30, 0, Math.PI * 2);
    ctx.fill();
    sprites.glow = uvRect(256, 384, 64, 64);
  }

  // Elongated laser/tracer bolt (320, 384)
  {
    const g = ctx.createLinearGradient(324, 416, 380, 416);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(324, 408, 56, 16, 8);
    ctx.fill();
    sprites.bolt = uvRect(320, 384, 64, 64);
  }

  // Solid white square for crisp HP bars & quads (384, 384)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(388, 388, 56, 56);
  sprites.white = uvRect(390, 390, 52, 52);

  return { canvas, sprites };
}

function drawUnitSprite(ctx, uType, pal) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (uType === U_HARVESTER) {
    // Compact industrial hover-worker with front mining pincers & yellow accent
    ctx.fillStyle = '#2c3642';
    ctx.strokeStyle = '#0e1319';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -13, 28, 26, 7);
    ctx.fill();
    ctx.stroke();

    // Team hull plate
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-12, -9, 20, 18, 5);
    ctx.fill();

    // Industrial yellow hazard stripe
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(-10, -3, 10, 6);

    // Front pincers
    ctx.strokeStyle = '#cfd8e3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -8); ctx.lineTo(20, -5);
    ctx.moveTo(10, 8); ctx.lineTo(20, 5);
    ctx.stroke();

    // Glowing drill core
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(11, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (uType === U_TROOPER) {
    // Agile exo-armor marine with shoulder pads & pulse rifle
    // Twin rifle barrel
    ctx.fillStyle = '#d0dce8';
    ctx.fillRect(4, -5, 19, 3.5);
    ctx.fillStyle = pal.core;
    ctx.fillRect(19, -4.5, 4, 2.5);

    // Armored shoulder pauldrons
    ctx.fillStyle = pal.dark;
    ctx.strokeStyle = '#0d1218';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, -10, 8, 0, Math.PI * 2);
    ctx.arc(-2, 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(-1, -9, 5.5, 0, Math.PI * 2);
    ctx.arc(-1, 9, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Helmet & bright visor
    ctx.fillStyle = '#dce6f2';
    ctx.beginPath();
    ctx.arc(1, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(5, 0, 4.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();
  } else if (uType === U_LANCER) {
    // Sleek delta-wing fast hover raider with glowing forward energy lance!
    // Thruster glow
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.ellipse(-18, -7, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(-18, 7, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forward energy blade/lance
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(8, -3.5);
    ctx.lineTo(27, 0);
    ctx.lineTo(8, 3.5);
    ctx.closePath();
    ctx.fill();

    // Swept delta wings
    ctx.fillStyle = pal.dark;
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-14, -18);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-17, 0);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-14, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner team chassis
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();

    // Cockpit glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(2, 0, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (uType === U_PYRO) {
    // Broad heavy flame-trooper juggernaut with twin orange fuel canisters & dual nozzles!
    // Dual flamethrower barrels
    ctx.fillStyle = '#53606e';
    ctx.fillRect(6, -10, 17, 5);
    ctx.fillRect(6, 5, 17, 5);
    ctx.fillStyle = '#ff9838';
    ctx.fillRect(20, -9.5, 4, 4);
    ctx.fillRect(20, 5.5, 4, 4);

    // Wide armored hull
    ctx.fillStyle = pal.dark;
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-17, -17, 30, 34, 9);
    ctx.fill();
    ctx.stroke();

    // Fuel canisters on rear corners
    ctx.fillStyle = '#ff7b29';
    ctx.beginPath();
    ctx.roundRect(-16, -14, 10, 11, 3);
    ctx.roundRect(-16, 3, 10, 11, 3);
    ctx.fill();

    // Team armor chest plate
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-6, -12, 16, 24, 5);
    ctx.fill();

    // Heavy dome helm
    ctx.fillStyle = '#c8d4e0';
    ctx.beginPath();
    ctx.arc(2, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(4, -4, 5, 8);
  } else if (uType === U_RAILWALKER) {
    // Heavy mech legs + base chassis (turret drawn separately!)
    ctx.fillStyle = '#25303c';
    ctx.strokeStyle = '#0a0e14';
    ctx.lineWidth = 2;
    // 4 heavy mechanical legs splayed out
    const legs = [[-16, -17], [10, -17], [-16, 11], [10, 11]];
    for (const [lx, ly] of legs) {
      ctx.beginPath();
      ctx.roundRect(lx, ly, 12, 7, 2);
      ctx.fill();
      ctx.stroke();
    }
    // Octagonal lower chassis
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-16, -14, 32, 28, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-11, -10, 22, 20, 4);
    ctx.fill();
  } else if (uType === U_ARTILLERY) {
    // Wide tracked heavy siege tank hull (turret drawn separately!)
    // Treads
    ctx.fillStyle = '#1e252e';
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -22, 48, 10, 3);
    ctx.roundRect(-24, 12, 48, 10, 3);
    ctx.fill();
    ctx.stroke();
    // Tread cleats
    ctx.fillStyle = '#384554';
    for (let x = -20; x <= 18; x += 6) {
      ctx.fillRect(x, -21, 3, 8);
      ctx.fillRect(x, 13, 3, 8);
    }
    // Armored body
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-20, -14, 40, 28, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.roundRect(-15, -10, 30, 20, 3);
    ctx.fill();
    // Rear engine vents
    ctx.fillStyle = '#182028';
    ctx.fillRect(-18, -7, 6, 14);
  }
}

function drawTurretSlot(ctx, cx, cy, kind, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 2;

  if (kind === 'rail') {
    // Twin magnetic railgun barrels with glowing accelerator coils
    ctx.fillStyle = '#48596b';
    ctx.fillRect(2, -7, 24, 4.5);
    ctx.fillRect(2, 2.5, 24, 4.5);
    ctx.fillStyle = pal.core;
    ctx.fillRect(6, -1.5, 19, 3);
    // Turret housing
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.roundRect(-11, -9, 19, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(-2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'artillery') {
    // Massive long siege cannon barrel + muzzle brake
    ctx.fillStyle = '#607285';
    ctx.fillRect(2, -4, 24, 8);
    ctx.strokeRect(2, -4, 24, 8);
    ctx.fillStyle = '#8ea2b8';
    ctx.fillRect(23, -6, 6, 12);
    ctx.strokeRect(23, -6, 6, 12);
    // Heavy turret breech
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.roundRect(-13, -10, 22, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(-4, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'defense') {
    // Twin autocannon defense turret head
    ctx.fillStyle = '#8fa3b8';
    ctx.fillRect(4, -6, 22, 4);
    ctx.fillRect(4, 2, 22, 4);
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBuildingSprite(ctx, bType, pal) {
  ctx.strokeStyle = '#0a0f16';
  ctx.lineWidth = 3;

  if (bType === B_NEXUS) {
    // Octagonal Command Citadel
    ctx.fillStyle = '#24303e';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const r = 56;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner armored wings
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-42, -42, 84, 84, 14);
    ctx.fill();
    ctx.stroke();

    // Team corner armor plates
    ctx.fillStyle = pal.main;
    ctx.fillRect(-38, -38, 22, 22);
    ctx.fillRect(16, -38, 22, 22);
    ctx.fillRect(-38, 16, 22, 22);
    ctx.fillRect(16, 16, 22, 22);

    // Central reactor core
    const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 22);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, pal.core);
    g.addColorStop(1, pal.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (bType === B_PYLON) {
    // Supply Pylon energy spire
    ctx.fillStyle = '#253140';
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing diamond spire
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (bType === B_REFINERY) {
    // Industrial Flux Extractor with emerald gas dome
    ctx.fillStyle = '#243336';
    ctx.beginPath();
    ctx.roundRect(-50, -50, 100, 100, 18);
    ctx.fill();
    ctx.stroke();

    // Extractor pipes
    ctx.fillStyle = pal.main;
    ctx.fillRect(-44, -10, 88, 20);
    ctx.fillRect(-10, -44, 20, 88);

    // Glowing emerald containment dome
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
    g.addColorStop(0, '#b8ffd0');
    g.addColorStop(0.55, '#2ae878');
    g.addColorStop(1, '#0d4f2a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (bType === B_BARRACKS) {
    // Military Barracks with deployment bay & team markings
    ctx.fillStyle = '#293440';
    ctx.beginPath();
    ctx.roundRect(-52, -48, 104, 96, 10);
    ctx.fill();
    ctx.stroke();

    // Roof wing plates
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-44, -40, 36, 80);
    ctx.fillRect(8, -40, 36, 80);

    // Center runway tarmac
    ctx.fillStyle = '#182028';
    ctx.fillRect(-10, -42, 20, 84);
    ctx.fillStyle = pal.core;
    for (let y = -32; y <= 30; y += 14) {
      ctx.fillRect(-4, y, 8, 5);
    }

    // Team chevrons
    ctx.fillStyle = pal.main;
    ctx.fillRect(-38, -28, 24, 18);
    ctx.fillRect(14, -28, 24, 18);
    ctx.fillRect(-38, 10, 24, 18);
    ctx.fillRect(14, 10, 24, 18);
  } else if (bType === B_FOUNDRY) {
    // Heavy Mech Foundry with forge core & gantry bars
    ctx.fillStyle = '#2a2e38';
    ctx.beginPath();
    ctx.roundRect(-52, -52, 104, 104, 8);
    ctx.fill();
    ctx.stroke();

    // Molten forge vents
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(-40, -38, 24, 24);
    ctx.fillRect(16, 14, 24, 24);

    // Team assembly bay
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-14, -44, 58, 50);
    ctx.strokeRect(-14, -44, 58, 50);
    ctx.fillStyle = pal.main;
    ctx.fillRect(-8, -36, 46, 14);
    ctx.fillRect(-42, 14, 48, 24);

    // Gantry beam
    ctx.fillStyle = '#8c9eb0';
    ctx.fillRect(-50, -6, 100, 12);
    ctx.strokeRect(-50, -6, 100, 12);
  } else if (bType === B_TURRET) {
    // Armored octagonal bunker base (turret top drawn separately!)
    ctx.fillStyle = '#25313e';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const r = 46;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCrystalSprite(ctx) {
  // Glowing blue-cyan mineral shard cluster
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  g.addColorStop(0, 'rgba(70,255,245,0.55)');
  g.addColorStop(1, 'rgba(0,180,220,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  const shards = [
    { a: -0.4, l: 24, w: 9, c: '#1ad6e8' },
    { a: 0.7, l: 21, w: 8, c: '#3ff2ff' },
    { a: 2.1, l: 22, w: 9, c: '#14b2d4' },
    { a: -2.2, l: 19, w: 8, c: '#5ff9ff' },
    { a: 3.0, l: 16, w: 7, c: '#9cfcff' },
  ];
  for (const s of shards) {
    ctx.save();
    ctx.rotate(s.a);
    ctx.fillStyle = s.c;
    ctx.strokeStyle = '#083a4f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -s.w * 0.5);
    ctx.lineTo(s.l, 0);
    ctx.lineTo(0, s.w * 0.5);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#e0ffff';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGeyserSprite(ctx) {
  // Crater rim + glowing emerald flux gas
  ctx.fillStyle = '#24302a';
  ctx.strokeStyle = '#0f1612';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  g.addColorStop(0, '#d8ffdf');
  g.addColorStop(0.45, '#3ef57a');
  g.addColorStop(0.85, '#137a3b');
  g.addColorStop(1, 'rgba(10,60,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
}

exports.ATLAS_SIZE = ATLAS_SIZE;
exports.createSpriteAtlas = createSpriteAtlas;
  };
  __modules["render/terrain.js"] = function(exports) {
// Procedural Map Terrain Texture generator (2048x2048 full-map + 256x256 minimap base).
// Draws stylized sci-fi terrain with elevation cliffs, ramps, water shorelines, and metal bridges.
const { MAP_W, MAP_H,
  TERRAIN_WATER, TERRAIN_LOW, TERRAIN_HIGH, TERRAIN_RAMP, TERRAIN_BRIDGE, } = __require("sim/constants.js");
const TERRAIN_TEX_SIZE = 2048; // 16px per tile (128 * 16 = 2048)
const PX_PER_TILE = TERRAIN_TEX_SIZE / MAP_W; // 16

function hash2d(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) & 255;
}

function createTerrainTextures(map) {
  const canvas = document.createElement('canvas');
  canvas.width = TERRAIN_TEX_SIZE;
  canvas.height = TERRAIN_TEX_SIZE;
  const ctx = canvas.getContext('2d');

  const miniCanvas = document.createElement('canvas');
  miniCanvas.width = MAP_W;
  miniCanvas.height = MAP_H;
  const mctx = miniCanvas.getContext('2d');
  const mImg = mctx.createImageData(MAP_W, MAP_H);
  const md = mImg.data;

  const terrain = map.terrain;
  const walkable = map.baseWalkable;

  // Draw tile-by-tile terrain with subtle procedural noise & elevation depth
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const idx = y * MAP_W + x;
      const t = terrain[idx];
      const w = walkable[idx];
      const h = hash2d(x, y);
      const v = (h - 128) * 0.06; // subtle per-tile tone variation

      let r, g, b;
      if (t === TERRAIN_WATER) {
        // Deep tactical ocean / river with wave shimmer
        const wave = ((x * 3 + y * 5) & 15) < 3 ? 8 : 0;
        r = 16 + wave + v;
        g = 42 + wave + v;
        b = 68 + wave * 1.4 + v;
      } else if (t === TERRAIN_HIGH) {
        if (!w) {
          // Cliff edge wall — dark rock bevel so high ground pops dramatically!
          r = 46 + v;
          g = 44 + v;
          b = 42 + v;
        } else {
          // Elevated plateau (warm sunlit sandstone-slate)
          r = 66 + v * 1.2;
          g = 72 + v * 1.1;
          b = 68 + v;
        }
      } else if (t === TERRAIN_RAMP) {
        // Striped industrial ramp connecting low & high ground
        r = 74 + v;
        g = 80 + v;
        b = 76 + v;
      } else if (t === TERRAIN_BRIDGE) {
        // Industrial metal bridge deck
        r = 76 + v * 0.6;
        g = 84 + v * 0.6;
        b = 96 + v * 0.6;
      } else {
        // Low ground (cool dark mossy basalt plain)
        r = 39 + v * 1.1;
        g = 50 + v * 1.1;
        b = 48 + v;
      }

      const px = x * PX_PER_TILE;
      const py = y * PX_PER_TILE;
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(px, py, PX_PER_TILE, PX_PER_TILE);

      // Subtle tile micro-grid on ground
      if (t !== TERRAIN_WATER && ((x & 3) === 0 || (y & 3) === 0)) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        if ((x & 3) === 0) ctx.fillRect(px, py, 1, PX_PER_TILE);
        if ((y & 3) === 0) ctx.fillRect(px, py, PX_PER_TILE, 1);
      }

      // Shoreline foam highlight where water meets land
      if (t === TERRAIN_WATER) {
        const adjLand =
          (x > 0 && terrain[idx - 1] !== TERRAIN_WATER) ||
          (x < MAP_W - 1 && terrain[idx + 1] !== TERRAIN_WATER) ||
          (y > 0 && terrain[idx - MAP_W] !== TERRAIN_WATER) ||
          (y < MAP_H - 1 && terrain[idx + MAP_W] !== TERRAIN_WATER);
        if (adjLand) {
          ctx.fillStyle = 'rgba(110, 200, 235, 0.25)';
          ctx.fillRect(px, py, PX_PER_TILE, PX_PER_TILE);
        }
      }

      // Bridge rivets, plating, and yellow safety edges
      if (t === TERRAIN_BRIDGE) {
        ctx.fillStyle = 'rgba(190, 215, 240, 0.14)';
        ctx.fillRect(px + 1, py + 1, PX_PER_TILE - 2, PX_PER_TILE - 2);
        // Hazard guardrail if adjacent to water
        ctx.fillStyle = '#e3b33a';
        if (y > 0 && terrain[idx - MAP_W] === TERRAIN_WATER) ctx.fillRect(px, py, PX_PER_TILE, 3);
        if (y < MAP_H - 1 && terrain[idx + MAP_W] === TERRAIN_WATER) ctx.fillRect(px, py + PX_PER_TILE - 3, PX_PER_TILE, 3);
        if (x > 0 && terrain[idx - 1] === TERRAIN_WATER) ctx.fillRect(px, py, 3, PX_PER_TILE);
        if (x < MAP_W - 1 && terrain[idx + 1] === TERRAIN_WATER) ctx.fillRect(px + PX_PER_TILE - 3, py, 3, PX_PER_TILE);
      }

      // Ramp chevron treads
      if (t === TERRAIN_RAMP) {
        ctx.fillStyle = 'rgba(215, 225, 210, 0.16)';
        ctx.fillRect(px + 2, py + 3, PX_PER_TILE - 4, 3);
        ctx.fillRect(px + 2, py + 10, PX_PER_TILE - 4, 3);
      }

      // Cliff drop shadow on low ground south-east of high ground
      if (t === TERRAIN_LOW) {
        const upHigh = y > 0 && terrain[idx - MAP_W] === TERRAIN_HIGH;
        const leftHigh = x > 0 && terrain[idx - 1] === TERRAIN_HIGH;
        if (upHigh || leftHigh) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(px, py, PX_PER_TILE, PX_PER_TILE);
        }
      }

      // High ground top bevel highlight
      if (t === TERRAIN_HIGH && !w) {
        ctx.fillStyle = 'rgba(255, 235, 195, 0.18)';
        ctx.fillRect(px, py, PX_PER_TILE, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.fillRect(px, py + PX_PER_TILE - 4, PX_PER_TILE, 4);
      }

      // Minimap pixel
      const mi = idx * 4;
      md[mi] = Math.max(0, Math.min(255, r * 1.15)) | 0;
      md[mi + 1] = Math.max(0, Math.min(255, g * 1.15)) | 0;
      md[mi + 2] = Math.max(0, Math.min(255, b * 1.15)) | 0;
      md[mi + 3] = 255;
    }
  }

  mctx.putImageData(mImg, 0, 0);
  return { terrainCanvas: canvas, minimapCanvas: miniCanvas };
}

exports.TERRAIN_TEX_SIZE = TERRAIN_TEX_SIZE;
exports.createTerrainTextures = createTerrainTextures;
  };
  __modules["render/webgl.js"] = function(exports) {
// High-performance WebGL2 Instanced RTS Renderer.
// Renders terrain, 1,000+ interpolated units, turrets, buildings, resources, projectiles,
// particles, selection rings, health bars, and bilinear Fog of War in ~4 draw calls (<2ms)!
const { MAP_W, MAP_H, MAP_TILES, TILE_FP,
  FOG_VISIBLE, FOG_EXPLORED,
  RES_CRYSTAL, U_RAILWALKER, U_ARTILLERY, B_TURRET,
  PROJ_BULLET, PROJ_LANCE, PROJ_FLAME, PROJ_RAIL, PROJ_SHELL, PROJ_TURRET,
  UNIT_DEFS, BUILDING_DEFS, } = __require("sim/constants.js");
const { FP_ONE, TILE_PX, ANGLE_COUNT } = __require("sim/fixed.js");
const MAX_INSTANCES = 12288;
const FLOATS_PER_INST = 13; // x, y, w, h, rot, u, v, uw, vh, r, g, b, a
const MAX_PARTICLES = 1024;
const TWO_PI = Math.PI * 2;
const ANG_TO_RAD = TWO_PI / ANGLE_COUNT;
const INV_FP = 1 / FP_ONE;

const QUAD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform vec2 uCamPos;
uniform vec2 uViewSize;
uniform float uZoom;
uniform vec2 uWorldSize;
out vec2 vUv;
void main() {
  vUv = aPos;
  vec2 worldPos = aPos * uWorldSize;
  vec2 screen = (worldPos - uCamPos) * uZoom + uViewSize * 0.5;
  vec2 ndc = (screen / uViewSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}
`;

const TERRAIN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 outColor;
void main() {
  outColor = texture(uTex, vUv);
}
`;

const FOG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uFog;
out vec4 outColor;
void main() {
  // uFog stores 0.0 (unexplored), 0.5 (explored shroud), 1.0 (visible)
  float f = texture(uFog, vUv).r;
  float alpha = 0.0;
  if (f < 0.5) {
    alpha = mix(0.92, 0.52, f * 2.0);
  } else {
    alpha = mix(0.52, 0.0, (f - 0.5) * 2.0);
  }
  outColor = vec4(0.03, 0.05, 0.08, alpha);
}
`;

const INST_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; // -0.5..0.5
layout(location = 1) in vec4 aPosSize; // x, y, w, h
layout(location = 2) in float aRot;
layout(location = 3) in vec4 aUvRect;  // u, v, uw, vh
layout(location = 4) in vec4 aColor;   // r, g, b, a

uniform vec2 uCamPos;
uniform vec2 uViewSize;
uniform float uZoom;

out vec2 vUv;
out vec4 vColor;

void main() {
  float c = cos(aRot);
  float s = sin(aRot);
  vec2 local = aCorner * aPosSize.zw;
  vec2 rotated = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
  vec2 worldPos = aPosSize.xy + rotated;
  vec2 screen = (worldPos - uCamPos) * uZoom + uViewSize * 0.5;
  vec2 ndc = (screen / uViewSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  vUv = aUvRect.xy + (aCorner + 0.5) * aUvRect.zw;
  vColor = aColor;
}
`;

const INST_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
uniform sampler2D uAtlas;
out vec4 outColor;
void main() {
  vec4 tex = texture(uAtlas, vUv);
  outColor = tex * vColor;
  if (outColor.a < 0.01) discard;
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('Shader compile failed: ' + log);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
  }
  return prog;
}

function lerpAngleRad(prevA, currA, alpha) {
  let diff = (currA - prevA) & 1023;
  if (diff >= 512) diff -= 1024;
  return (prevA + diff * alpha) * ANG_TO_RAD;
}

class WebGLRenderer {
  constructor(canvas, atlas, terrainCanvas) {
    this.canvas = canvas;
    this.atlas = atlas;
    this.sprites = atlas.sprites;

    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;

    this.terrainProg = createProgram(gl, QUAD_VS, TERRAIN_FS);
    this.fogProg = createProgram(gl, QUAD_VS, FOG_FS);
    this.instProg = createProgram(gl, INST_VS, INST_FS);

    // Full-quad VAO (0..1)
    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const qBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Instanced sprite VAO
    this.instVao = gl.createVertexArray();
    gl.bindVertexArray(this.instVao);
    const cBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
      -0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    ]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.instData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INST);
    this.instCount = 0;
    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instData.byteLength, gl.DYNAMIC_DRAW);

    const stride = FLOATS_PER_INST * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 20);
    gl.vertexAttribDivisor(3, 1);

    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 36);
    gl.vertexAttribDivisor(4, 1);

    gl.bindVertexArray(null);

    // Textures
    this.terrainTex = this._uploadCanvasTex(terrainCanvas, true);
    this.atlasTex = this._uploadCanvasTex(atlas.canvas, true);

    // Fog texture (128x128 R8)
    this.fogBytes = new Uint8Array(MAP_TILES);
    this.fogTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, MAP_W, MAP_H, 0, gl.RED, gl.UNSIGNED_BYTE, this.fogBytes);

    // Cache uniform locations
    this.uTerrain = {
      camPos: gl.getUniformLocation(this.terrainProg, 'uCamPos'),
      viewSize: gl.getUniformLocation(this.terrainProg, 'uViewSize'),
      zoom: gl.getUniformLocation(this.terrainProg, 'uZoom'),
      worldSize: gl.getUniformLocation(this.terrainProg, 'uWorldSize'),
    };
    this.uFog = {
      camPos: gl.getUniformLocation(this.fogProg, 'uCamPos'),
      viewSize: gl.getUniformLocation(this.fogProg, 'uViewSize'),
      zoom: gl.getUniformLocation(this.fogProg, 'uZoom'),
      worldSize: gl.getUniformLocation(this.fogProg, 'uWorldSize'),
    };
    this.uInst = {
      camPos: gl.getUniformLocation(this.instProg, 'uCamPos'),
      viewSize: gl.getUniformLocation(this.instProg, 'uViewSize'),
      zoom: gl.getUniformLocation(this.instProg, 'uZoom'),
    };

    // Pooled cosmetic particle arrays (zero GC allocations!)
    this.ptAlive = new Uint8Array(MAX_PARTICLES);
    this.ptX = new Float32Array(MAX_PARTICLES);
    this.ptY = new Float32Array(MAX_PARTICLES);
    this.ptVx = new Float32Array(MAX_PARTICLES);
    this.ptVy = new Float32Array(MAX_PARTICLES);
    this.ptSize = new Float32Array(MAX_PARTICLES);
    this.ptLife = new Float32Array(MAX_PARTICLES);
    this.ptMaxLife = new Float32Array(MAX_PARTICLES);
    this.ptR = new Float32Array(MAX_PARTICLES);
    this.ptG = new Float32Array(MAX_PARTICLES);
    this.ptB = new Float32Array(MAX_PARTICLES);
    this.ptCursor = 0;

    // Instant laser/beam visual trails
    this.beams = [];

    this.backend = 'WebGL2';
    this._lastFogTick = -1;
    this._lastFogMode = -99;
  }

  _uploadCanvasTex(srcCanvas, mipmap) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    if (mipmap) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  updateTerrainTexture(terrainCanvas) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.terrainTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, terrainCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  spawnParticle(x, y, vx, vy, size, life, r, g, b) {
    const i = this.ptCursor;
    this.ptCursor = (i + 1) & (MAX_PARTICLES - 1);
    this.ptAlive[i] = 1;
    this.ptX[i] = x;
    this.ptY[i] = y;
    this.ptVx[i] = vx;
    this.ptVy[i] = vy;
    this.ptSize[i] = size;
    this.ptLife[i] = life;
    this.ptMaxLife[i] = life;
    this.ptR[i] = r;
    this.ptG[i] = g;
    this.ptB[i] = b;
  }

  ingestSimEvents(events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const x = ev.x * INV_FP;
      const y = ev.y * INV_FP;
      if (ev.type === 'fire') {
        if (ev.style === PROJ_LANCE && ev.tx !== undefined) {
          this.beams.push({
            x0: x, y0: y, x1: ev.tx * INV_FP, y1: ev.ty * INV_FP,
            life: 0.14, maxLife: 0.14,
            r: ev.team === 0 ? 0.45 : 1.0, g: ev.team === 0 ? 0.92 : 0.45, b: ev.team === 0 ? 1.0 : 0.35, w: 3.5,
          });
        } else {
          this.spawnParticle(x, y, 0, 0, 14, 0.1, 1.0, 0.9, 0.55);
        }
      } else if (ev.type === 'explode') {
        const rad = ev.big ? 68 : Math.max(24, (ev.radius * INV_FP) * 1.15);
        this.spawnParticle(x, y, 0, 0, rad, ev.big ? 0.45 : 0.25, 1.0, 0.65, 0.25);
        const count = ev.big ? 10 : 3;
        for (let k = 0; k < count; k++) {
          const ang = ((k * 1.9 + i * 0.7) % TWO_PI);
          const spd = 30 + (k & 3) * 28;
          this.spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, ev.big ? 22 : 12, 0.3, 1.0, 0.48, 0.15);
        }
      } else if (ev.type === 'hit') {
        this.spawnParticle(x, y, 0, 0, 13, 0.12, 1.0, 0.88, 0.5);
      } else if (ev.type === 'die') {
        const isBlue = ev.team === 0;
        this.spawnParticle(x, y, 0, 0, 26, 0.28, 1.0, 0.55, 0.2);
        this.spawnParticle(x, y, 16, -18, 12, 0.24, isBlue ? 0.35 : 1.0, isBlue ? 0.8 : 0.3, isBlue ? 1.0 : 0.35);
        this.spawnParticle(x, y, -18, 14, 12, 0.24, 1.0, 0.78, 0.3);
      }
    }
  }

  stepParticles(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.ptAlive[i]) continue;
      this.ptLife[i] -= dt;
      if (this.ptLife[i] <= 0) {
        this.ptAlive[i] = 0;
        continue;
      }
      this.ptX[i] += this.ptVx[i] * dt;
      this.ptY[i] += this.ptVy[i] * dt;
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
  }

  _push(x, y, w, h, rot, uv, r, g, b, a) {
    if (this.instCount >= MAX_INSTANCES) return;
    let o = this.instCount * FLOATS_PER_INST;
    const d = this.instData;
    d[o] = x; d[o + 1] = y; d[o + 2] = w; d[o + 3] = h;
    d[o + 4] = rot;
    d[o + 5] = uv.u; d[o + 6] = uv.v; d[o + 7] = uv.uw; d[o + 8] = uv.vh;
    d[o + 9] = r; d[o + 10] = g; d[o + 11] = b; d[o + 12] = a;
    this.instCount++;
  }

  render(sim, cam, alpha, selection, viewTeam) {
    const gl = this.gl;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    gl.viewport(0, 0, vw, vh);
    gl.clearColor(0.04, 0.07, 0.11, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;

    // 1. Draw Terrain Quad
    gl.useProgram(this.terrainProg);
    gl.bindVertexArray(this.quadVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.terrainTex);
    gl.uniform2f(this.uTerrain.camPos, cam.x, cam.y);
    gl.uniform2f(this.uTerrain.viewSize, vw, vh);
    gl.uniform1f(this.uTerrain.zoom, cam.zoom);
    gl.uniform2f(this.uTerrain.worldSize, worldW, worldH);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Compute camera frustum cull bounds in world px (with generous margin)
    const halfW = (vw * 0.5) / cam.zoom + 128;
    const halfH = (vh * 0.5) / cam.zoom + 128;
    const minX = cam.x - halfW;
    const maxX = cam.x + halfW;
    const minY = cam.y - halfH;
    const maxY = cam.y + halfH;

    const fog = (viewTeam >= 0 && sim.enableFog) ? sim.fog[viewTeam] : null;
    const sp = this.sprites;
    this.instCount = 0;

    // 2. Pack Resources (visible or explored!)
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      const rx = sim.rX[r] * INV_FP;
      const ry = sim.rY[r] * INV_FP;
      if (rx < minX || rx > maxX || ry < minY || ry > maxY) continue;
      if (fog && fog[sim.rTileY[r] * MAP_W + sim.rTileX[r]] === 0) continue;
      const uv = sim.rType[r] === RES_CRYSTAL ? sp.crystal : sp.geyser;
      const sz = sim.rType[r] === RES_CRYSTAL ? 34 : 52;
      this._push(rx, ry, sz, sz, 0, uv, 1, 1, 1, 1);
    }

    // 3. Pack Buildings
    const bSel = selection.buildings;
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const bx = sim.bX[b] * INV_FP;
      const by = sim.bY[b] * INV_FP;
      if (bx < minX || bx > maxX || by < minY || by > maxY) continue;
      const bTeam = sim.bTeam[b];
      if (fog && bTeam !== viewTeam) {
        const fState = fog[sim.bTileY[b] * MAP_W + sim.bTileX[b]];
        if (fState === 0) continue;
      }
      const def = BUILDING_DEFS[sim.bType[b]];
      const sizePx = def.size * TILE_PX;

      // Ground shadow
      this._push(bx + 4, by + 6, sizePx * 1.12, sizePx * 1.12, 0, sp.shadow, 1, 1, 1, 0.85);
      // Selection ring
      if (bSel.has(b)) {
        const isOwn = bTeam === viewTeam || viewTeam < 0;
        this._push(bx, by, sizePx * 1.16, sizePx * 1.16, 0, sp.ring, isOwn ? 0.2 : 1.0, isOwn ? 1.0 : 0.25, isOwn ? 0.45 : 0.25, 0.92);
      }
      const built = sim.bBuilt[b];
      const a = built ? 1.0 : 0.65;
      const tint = built ? 1.0 : 0.85;
      this._push(bx, by, sizePx, sizePx, 0, sp.building[bTeam][sim.bType[b]], tint, tint, 1.0, a);

      if (sim.bType[b] === B_TURRET && built) {
        this._push(bx, by, 42, 42, sim.bAngle[b] * ANG_TO_RAD, sp.bTurret[bTeam], 1, 1, 1, 1);
      }

      // Building HP / Build progress bar
      const hp = sim.bHp[b];
      if (hp < def.maxHp || bSel.has(b) || !built) {
        const bw = sizePx * 0.82;
        const barY = by - sizePx * 0.56;
        this._push(bx, barY, bw + 2, 7, 0, sp.white, 0.05, 0.08, 0.12, 0.85);
        const ratio = Math.max(0, Math.min(1, hp / def.maxHp));
        const hr = ratio > 0.5 ? (1 - ratio) * 2 : 1;
        const hg = ratio > 0.5 ? 0.95 : ratio * 1.8;
        this._push(bx - bw * 0.5 + bw * ratio * 0.5, barY, bw * ratio, 4.5, 0, sp.white, hr, hg, 0.2, 0.95);
        if (!built) {
          const pr = Math.min(1, sim.bBuildProg[b] / def.buildTicks);
          this._push(bx - bw * 0.5 + bw * pr * 0.5, barY + 6, bw * pr, 3.5, 0, sp.white, 0.25, 0.82, 1.0, 0.95);
        } else if (sim.bQueueCount[b] > 0 && (bTeam === viewTeam || viewTeam < 0)) {
          const qType = sim.bQueueType[b * 8];
          const pr = Math.min(1, sim.bQueueProg[b] / UNIT_DEFS[qType].buildTicks);
          this._push(bx - bw * 0.5 + bw * pr * 0.5, barY + 6, bw * pr, 3.5, 0, sp.white, 0.95, 0.85, 0.25, 0.95);
        }
      }
    }

    // 4. Pack Units (with smooth fixed-tick render interpolation!)
    const uSel = selection.units;
    const uAlive = sim.uAlive;
    const uTeam = sim.uTeam;
    const uType = sim.uType;
    const uX = sim.uX;
    const uY = sim.uY;
    const uPrevX = sim.uPrevX;
    const uPrevY = sim.uPrevY;
    const uAngle = sim.uAngle;
    const uPrevAngle = sim.uPrevAngle;
    const uTurretAngle = sim.uTurretAngle;
    const uPrevTurretAngle = sim.uPrevTurretAngle;
    const uHp = sim.uHp;

    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!uAlive[u]) continue;
      const team = uTeam[u];
      const wx = (uPrevX[u] + (uX[u] - uPrevX[u]) * alpha) * INV_FP;
      const wy = (uPrevY[u] + (uY[u] - uPrevY[u]) * alpha) * INV_FP;
      if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;

      if (fog && team !== viewTeam) {
        const tx = Math.max(0, Math.min(MAP_W - 1, uX[u] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, uY[u] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }

      const ut = uType[u];
      const def = UNIT_DEFS[ut];
      const sprSize = (def.radius * INV_FP) * 2.55;
      const rot = lerpAngleRad(uPrevAngle[u], uAngle[u], alpha);

      // Shadow
      this._push(wx + 2, wy + 3, sprSize * 0.95, sprSize * 0.95, 0, sp.shadow, 1, 1, 1, 0.72);

      // Selection ring
      const isSel = uSel.has(u);
      if (isSel) {
        const own = team === viewTeam || viewTeam < 0;
        this._push(wx, wy, sprSize * 1.1, sprSize * 1.1, 0, sp.ring, own ? 0.2 : 1.0, own ? 1.0 : 0.3, own ? 0.45 : 0.3, 0.95);
      }

      // Main unit body
      const flash = sim.uAttackFlash[u] > 0 ? 1.2 : 1.0;
      this._push(wx, wy, sprSize, sprSize, rot, sp.unit[team][ut], flash, flash, flash, 1.0);

      // Independent turret for Railwalker / Artillery
      if (ut === U_RAILWALKER || ut === U_ARTILLERY) {
        const tRot = lerpAngleRad(uPrevTurretAngle[u], uTurretAngle[u], alpha);
        this._push(wx, wy, sprSize, sprSize, tRot, sp.turret[team][ut], flash, flash, flash, 1.0);
      }

      // Carrying resource glow indicator for Harvester
      if (sim.uCarryAmt[u] > 0) {
        const isCrys = sim.uCarryType[u] === RES_CRYSTAL;
        this._push(wx + Math.cos(rot) * 7, wy + Math.sin(rot) * 7, 7, 7, 0, sp.glow, isCrys ? 0.25 : 0.3, isCrys ? 0.95 : 1.0, isCrys ? 1.0 : 0.45, 0.95);
      }

      // Crisp HP bar (shown when selected or damaged)
      const hp = uHp[u];
      if (isSel || hp < def.maxHp) {
        const bw = sprSize * 0.85;
        const barY = wy - sprSize * 0.56;
        const ratio = Math.max(0, Math.min(1, hp / def.maxHp));
        this._push(wx, barY, bw + 1.5, 4.2, 0, sp.white, 0.05, 0.08, 0.12, 0.82);
        const hr = ratio > 0.5 ? (1 - ratio) * 2 : 1.0;
        const hg = ratio > 0.5 ? 0.95 : ratio * 1.85;
        this._push(wx - bw * 0.5 + bw * ratio * 0.5, barY, bw * ratio, 2.6, 0, sp.white, hr, hg, 0.18, 0.96);
      }
    }

    // 5. Pack Projectiles
    for (let p = 0; p < sim.projHighWater; p++) {
      if (!sim.pAlive[p]) continue;
      const px = (sim.pPrevX[p] + (sim.pX[p] - sim.pPrevX[p]) * alpha) * INV_FP;
      const py = (sim.pPrevY[p] + (sim.pY[p] - sim.pPrevY[p]) * alpha) * INV_FP;
      if (px < minX || px > maxX || py < minY || py > maxY) continue;
      if (fog) {
        const tx = Math.max(0, Math.min(MAP_W - 1, sim.pX[p] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, sim.pY[p] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }
      const rot = Math.atan2(sim.pTargetY[p] - sim.pY[p], sim.pTargetX[p] - sim.pX[p]);
      const st = sim.pStyle[p];
      if (st === PROJ_SHELL) {
        this._push(px, py, 16, 7, rot, sp.bolt, 1.0, 0.72, 0.25, 1.0);
      } else if (st === PROJ_RAIL) {
        this._push(px, py, 28, 5, rot, sp.bolt, sim.pTeam[p] === 0 ? 0.45 : 1.0, 0.92, 1.0, 1.0);
      } else if (st === PROJ_FLAME) {
        this._push(px, py, 20, 20, rot, sp.glow, 1.0, 0.52, 0.12, 0.92);
      } else if (st === PROJ_TURRET) {
        this._push(px, py, 18, 4.5, rot, sp.bolt, 1.0, 0.95, 0.4, 1.0);
      } else {
        this._push(px, py, 12, 3.2, rot, sp.bolt, sim.pTeam[p] === 0 ? 0.65 : 1.0, sim.pTeam[p] === 0 ? 0.92 : 0.65, 0.45, 0.95);
      }
    }

    // 6. Pack Instant Energy Beams (Lancers)
    for (let i = 0; i < this.beams.length; i++) {
      const bm = this.beams[i];
      const mx = (bm.x0 + bm.x1) * 0.5;
      const my = (bm.y0 + bm.y1) * 0.5;
      const dx = bm.x1 - bm.x0;
      const dy = bm.y1 - bm.y0;
      const len = Math.hypot(dx, dy);
      const rot = Math.atan2(dy, dx);
      const a = Math.max(0, bm.life / bm.maxLife);
      this._push(mx, my, len, bm.w, rot, sp.bolt, bm.r, bm.g, bm.b, a);
    }

    // 7. Pack Particles & Explosions
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.ptAlive[i]) continue;
      const px = this.ptX[i];
      const py = this.ptY[i];
      if (px < minX || px > maxX || py < minY || py > maxY) continue;
      const t = Math.max(0, this.ptLife[i] / this.ptMaxLife[i]);
      const sz = this.ptSize[i] * (1.25 - t * 0.4);
      this._push(px, py, sz, sz, 0, sp.glow, this.ptR[i], this.ptG[i], this.ptB[i], t * 0.92);
    }

    // Draw all instances in ONE single GPU draw call!
    if (this.instCount > 0) {
      gl.useProgram(this.instProg);
      gl.bindVertexArray(this.instVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform2f(this.uInst.camPos, cam.x, cam.y);
      gl.uniform2f(this.uInst.viewSize, vw, vh);
      gl.uniform1f(this.uInst.zoom, cam.zoom);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instData.subarray(0, this.instCount * FLOATS_PER_INST));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.instCount);
    }

    // 8. Draw Fog of War Quad (only when viewing a specific team's fog)
    if (fog) {
      if (this._lastFogTick !== sim.tick || this._lastFogMode !== viewTeam) {
        const fb = this.fogBytes;
        for (let i = 0; i < MAP_TILES; i++) {
          const s = fog[i];
          fb[i] = s === FOG_VISIBLE ? 255 : s === FOG_EXPLORED ? 128 : 0;
        }
        gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP_W, MAP_H, gl.RED, gl.UNSIGNED_BYTE, fb);
        this._lastFogTick = sim.tick;
        this._lastFogMode = viewTeam;
      }
      gl.useProgram(this.fogProg);
      gl.bindVertexArray(this.quadVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
      gl.uniform2f(this.uFog.camPos, cam.x, cam.y);
      gl.uniform2f(this.uFog.viewSize, vw, vh);
      gl.uniform1f(this.uFog.zoom, cam.zoom);
      gl.uniform2f(this.uFog.worldSize, worldW, worldH);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }
}

exports.WebGLRenderer = WebGLRenderer;
  };
  __modules["render/canvas2d.js"] = function(exports) {
// Optimized Canvas2D Fallback Renderer (used automatically only if WebGL2 is unavailable).
const { MAP_W, MAP_H, FOG_VISIBLE, FOG_EXPLORED,
  RES_CRYSTAL, U_RAILWALKER, U_ARTILLERY, B_TURRET,
  UNIT_DEFS, BUILDING_DEFS, } = __require("sim/constants.js");
const { FP_ONE, TILE_PX, ANGLE_COUNT } = __require("sim/fixed.js");
const INV_FP = 1 / FP_ONE;
const ANG_TO_RAD = (Math.PI * 2) / ANGLE_COUNT;

class Canvas2DRenderer {
  constructor(canvas, atlas, terrainCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.atlas = atlas;
    this.sprites = atlas.sprites;
    this.terrainCanvas = terrainCanvas;
    this.backend = 'Canvas2D';
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = MAP_W;
    this.fogCanvas.height = MAP_H;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogImg = this.fogCtx.createImageData(MAP_W, MAP_H);
    this.particles = [];
  }

  updateTerrainTexture(terrainCanvas) {
    this.terrainCanvas = terrainCanvas;
  }

  ingestSimEvents(events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'explode' || ev.type === 'die') {
        this.particles.push({
          x: ev.x * INV_FP, y: ev.y * INV_FP,
          r: ev.big ? 45 : 18, life: 0.25, maxLife: 0.25,
        });
      }
    }
    if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
  }

  stepParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].life -= dt;
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
  }

  render(sim, cam, alpha, selection, viewTeam) {
    const ctx = this.ctx;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    ctx.fillStyle = '#0a121c';
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(vw * 0.5, vh * 0.5);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;
    ctx.drawImage(this.terrainCanvas, 0, 0, worldW, worldH);

    const fog = (viewTeam >= 0 && sim.enableFog) ? sim.fog[viewTeam] : null;
    const sp = this.sprites;
    const ac = this.atlas.canvas;

    const drawSpr = (uv, x, y, w, h, rot) => {
      if (rot === 0) {
        ctx.drawImage(ac, uv.px, uv.py, uv.pw, uv.ph, x - w * 0.5, y - h * 0.5, w, h);
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.drawImage(ac, uv.px, uv.py, uv.pw, uv.ph, -w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      }
    };

    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      if (fog && fog[sim.rTileY[r] * MAP_W + sim.rTileX[r]] === 0) continue;
      const uv = sim.rType[r] === RES_CRYSTAL ? sp.crystal : sp.geyser;
      const sz = sim.rType[r] === RES_CRYSTAL ? 34 : 52;
      drawSpr(uv, sim.rX[r] * INV_FP, sim.rY[r] * INV_FP, sz, sz, 0);
    }

    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const bTeam = sim.bTeam[b];
      if (fog && bTeam !== viewTeam && fog[sim.bTileY[b] * MAP_W + sim.bTileX[b]] === 0) continue;
      const def = BUILDING_DEFS[sim.bType[b]];
      const sz = def.size * TILE_PX;
      const bx = sim.bX[b] * INV_FP;
      const by = sim.bY[b] * INV_FP;
      drawSpr(sp.building[bTeam][sim.bType[b]], bx, by, sz, sz, 0);
      if (sim.bType[b] === B_TURRET && sim.bBuilt[b]) {
        drawSpr(sp.bTurret[bTeam], bx, by, 42, 42, sim.bAngle[b] * ANG_TO_RAD);
      }
    }

    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u]) continue;
      const team = sim.uTeam[u];
      if (fog && team !== viewTeam) {
        const tx = Math.max(0, Math.min(MAP_W - 1, sim.uX[u] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, sim.uY[u] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }
      const wx = (sim.uPrevX[u] + (sim.uX[u] - sim.uPrevX[u]) * alpha) * INV_FP;
      const wy = (sim.uPrevY[u] + (sim.uY[u] - sim.uPrevY[u]) * alpha) * INV_FP;
      const ut = sim.uType[u];
      const sz = (UNIT_DEFS[ut].radius * INV_FP) * 2.55;
      drawSpr(sp.unit[team][ut], wx, wy, sz, sz, sim.uAngle[u] * ANG_TO_RAD);
      if (ut === U_RAILWALKER || ut === U_ARTILLERY) {
        drawSpr(sp.turret[team][ut], wx, wy, sz, sz, sim.uTurretAngle[u] * ANG_TO_RAD);
      }
    }

    for (let p = 0; p < sim.projHighWater; p++) {
      if (!sim.pAlive[p]) continue;
      const px = (sim.pPrevX[p] + (sim.pX[p] - sim.pPrevX[p]) * alpha) * INV_FP;
      const py = (sim.pPrevY[p] + (sim.pY[p] - sim.pPrevY[p]) * alpha) * INV_FP;
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }

    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      ctx.fillStyle = `rgba(255,140,40,${(pt.life / pt.maxLife) * 0.7})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (fog) {
      const d = this.fogImg.data;
      for (let i = 0; i < MAP_W * MAP_H; i++) {
        const o = i * 4;
        d[o] = 8; d[o + 1] = 12; d[o + 2] = 20;
        d[o + 3] = fog[i] === FOG_VISIBLE ? 0 : fog[i] === FOG_EXPLORED ? 132 : 235;
      }
      this.fogCtx.putImageData(this.fogImg, 0, 0);
      ctx.drawImage(this.fogCanvas, 0, 0, worldW, worldH);
    }

    ctx.restore();
  }
}

exports.Canvas2DRenderer = Canvas2DRenderer;
  };
  __modules["render/overlay.js"] = function(exports) {
// Tactical 2D Overlay (selection drag box, Shift-waypoints, rally flags, build ghost, click pings)
// + Interactive Minimap renderer.
const { MAP_W, MAP_H, MAX_ORDERS, FOG_VISIBLE, FOG_EXPLORED,
  ORD_MOVE, ORD_ATTACK_MOVE, ORD_PATROL, ORD_BUILD,
  RES_CRYSTAL, BUILDING_DEFS, } = __require("sim/constants.js");
const { FP_ONE, TILE_PX, TILE_FP } = __require("sim/fixed.js");
const INV_FP = 1 / FP_ONE;

class TacticalOverlay {
  constructor(overlayCanvas, minimapCanvas, minimapTerrainCanvas) {
    this.canvas = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');
    this.miniCanvas = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.miniTerrain = minimapTerrainCanvas;
    this.pings = []; // { x, y, color, life, maxLife }
  }

  setMinimapTerrain(miniTerrain) {
    this.miniTerrain = miniTerrain;
  }

  addPing(worldX, worldY, color = '#45ff8a') {
    this.pings.push({ x: worldX, y: worldY, color, life: 0.45, maxLife: 0.45 });
  }

  step(dt) {
    for (let i = this.pings.length - 1; i >= 0; i--) {
      this.pings[i].life -= dt;
      if (this.pings[i].life <= 0) this.pings.splice(i, 1);
    }
  }

  worldToScreen(wx, wy, cam, vw, vh) {
    return {
      x: (wx - cam.x) * cam.zoom + vw * 0.5,
      y: (wy - cam.y) * cam.zoom + vh * 0.5,
    };
  }

  renderOverlay(sim, cam, inputState, selection, viewTeam) {
    const ctx = this.ctx;
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    ctx.clearRect(0, 0, vw, vh);

    // 1. Shift-queued waypoints for selected units (cap at 40 drawn for perf if 500 selected)
    let drawnWp = 0;
    for (const u of selection.units) {
      if (drawnWp >= 40) break;
      if (!sim.uAlive[u] || sim.uOrderCount[u] === 0) continue;
      const oc = sim.uOrderCount[u];
      const base = u * MAX_ORDERS;
      let prev = this.worldToScreen(sim.uX[u] * INV_FP, sim.uY[u] * INV_FP, cam, vw, vh);
      for (let k = 0; k < oc; k++) {
        const ot = sim.uOrderType[base + k];
        let wx, wy, col;
        if (ot === ORD_MOVE) {
          wx = sim.uOrderX[base + k] * INV_FP;
          wy = sim.uOrderY[base + k] * INV_FP;
          col = '#3cff88';
        } else if (ot === ORD_ATTACK_MOVE) {
          wx = sim.uOrderX[base + k] * INV_FP;
          wy = sim.uOrderY[base + k] * INV_FP;
          col = '#ff4b5c';
        } else if (ot === ORD_PATROL) {
          wx = sim.uOrderX[base + k] * INV_FP;
          wy = sim.uOrderY[base + k] * INV_FP;
          col = '#52c8ff';
        } else if (ot === ORD_BUILD) {
          const def = BUILDING_DEFS[sim.uOrderArg[base + k]];
          wx = (sim.uOrderX[base + k] + def.size * 0.5) * TILE_PX;
          wy = (sim.uOrderY[base + k] + def.size * 0.5) * TILE_PX;
          col = '#ffd24c';
        } else {
          continue;
        }
        const cur = this.worldToScreen(wx, wy, cam, vw, vh);
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(cur.x, cur.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cur.x, cur.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        prev = cur;
      }
      drawnWp++;
    }
    ctx.globalAlpha = 1;

    // 2. Rally Point lines & flags for selected buildings
    for (const b of selection.buildings) {
      if (!sim.bAlive[b] || (sim.bRallyX[b] === 0 && sim.bRallyY[b] === 0)) continue;
      if (BUILDING_DEFS[sim.bType[b]].canTrain.length === 0) continue;
      const p0 = this.worldToScreen(sim.bX[b] * INV_FP, sim.bY[b] * INV_FP, cam, vw, vh);
      const p1 = this.worldToScreen(sim.bRallyX[b] * INV_FP, sim.bRallyY[b] * INV_FP, cam, vw, vh);
      ctx.strokeStyle = '#ffdf5e';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Flag icon
      ctx.fillStyle = '#ffdf5e';
      ctx.fillRect(p1.x - 1, p1.y - 16, 2, 16);
      ctx.beginPath();
      ctx.moveTo(p1.x + 1, p1.y - 16);
      ctx.lineTo(p1.x + 13, p1.y - 11);
      ctx.lineTo(p1.x + 1, p1.y - 6);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Build placement ghost
    if (inputState.buildType >= 0) {
      const def = BUILDING_DEFS[inputState.buildType];
      const tx = inputState.hoverTileX;
      const ty = inputState.hoverTileY;
      const valid = sim.canPlaceBuilding(inputState.playerTeam, inputState.buildType, tx, ty);
      const tl = this.worldToScreen(tx * TILE_PX, ty * TILE_PX, cam, vw, vh);
      const sz = def.size * TILE_PX * cam.zoom;
      ctx.fillStyle = valid ? 'rgba(50, 255, 130, 0.28)' : 'rgba(255, 60, 75, 0.34)';
      ctx.strokeStyle = valid ? '#42ff96' : '#ff4558';
      ctx.lineWidth = 2;
      ctx.fillRect(tl.x, tl.y, sz, sz);
      ctx.strokeRect(tl.x, tl.y, sz, sz);
      // Sub-tile grid lines
      ctx.strokeStyle = valid ? 'rgba(66,255,150,0.35)' : 'rgba(255,69,88,0.4)';
      ctx.lineWidth = 1;
      for (let i = 1; i < def.size; i++) {
        const off = i * TILE_PX * cam.zoom;
        ctx.beginPath();
        ctx.moveTo(tl.x + off, tl.y); ctx.lineTo(tl.x + off, tl.y + sz);
        ctx.moveTo(tl.x, tl.y + off); ctx.lineTo(tl.x + sz, tl.y + off);
        ctx.stroke();
      }
    }

    // 4. Command click pings
    for (let i = 0; i < this.pings.length; i++) {
      const p = this.pings[i];
      const t = 1 - p.life / p.maxLife;
      const sc = this.worldToScreen(p.x, p.y, cam, vw, vh);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, (8 + t * 22) * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 5. Drag selection box
    if (inputState.dragging) {
      const x0 = Math.min(inputState.dragStartX, inputState.dragCurX);
      const y0 = Math.min(inputState.dragStartY, inputState.dragCurY);
      const w = Math.abs(inputState.dragCurX - inputState.dragStartX);
      const h = Math.abs(inputState.dragCurY - inputState.dragStartY);
      ctx.fillStyle = 'rgba(66, 255, 140, 0.14)';
      ctx.strokeStyle = '#4bff96';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeRect(x0, y0, w, h);
    }
  }

  renderMinimap(sim, cam, viewWidth, viewHeight, viewTeam) {
    const mctx = this.mctx;
    const mw = this.miniCanvas.width;
    const mh = this.miniCanvas.height;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    // Terrain base
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(this.miniTerrain, 0, 0, mw, mh);

    const fog = (viewTeam >= 0 && sim.enableFog) ? sim.fog[viewTeam] : null;

    // Resources
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      if (fog && fog[sim.rTileY[r] * MAP_W + sim.rTileX[r]] === 0) continue;
      mctx.fillStyle = sim.rType[r] === RES_CRYSTAL ? '#29f2ff' : '#4eff7b';
      mctx.fillRect(sim.rTileX[r] * sx, sim.rTileY[r] * sy, 2.5, 2.5);
    }

    // Buildings
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const bTeam = sim.bTeam[b];
      if (fog && bTeam !== viewTeam && fog[sim.bTileY[b] * MAP_W + sim.bTileX[b]] === 0) continue;
      const sz = BUILDING_DEFS[sim.bType[b]].size;
      mctx.fillStyle = bTeam === 0 ? '#3bb6ff' : '#ff4254';
      mctx.fillRect(sim.bTileX[b] * sx, sim.bTileY[b] * sy, Math.max(3, sz * sx), Math.max(3, sz * sy));
    }

    // Units
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u]) continue;
      const team = sim.uTeam[u];
      const tx = Math.max(0, Math.min(MAP_W - 1, sim.uX[u] >> 13));
      const ty = Math.max(0, Math.min(MAP_H - 1, sim.uY[u] >> 13));
      if (fog && team !== viewTeam && fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      mctx.fillStyle = team === 0 ? '#78d5ff' : '#ff6b78';
      mctx.fillRect(tx * sx - 0.5, ty * sy - 0.5, 2.2, 2.2);
    }

    // Fog shroud overlay on minimap (fast 2-tile stride)
    if (fog) {
      for (let y = 0; y < MAP_H; y += 2) {
        const row = y * MAP_W;
        for (let x = 0; x < MAP_W; x += 2) {
          const f = fog[row + x];
          if (f === FOG_VISIBLE) continue;
          mctx.fillStyle = f === FOG_EXPLORED ? 'rgba(5,10,18,0.5)' : 'rgba(4,7,12,0.9)';
          mctx.fillRect(x * sx, y * sy, sx * 2 + 0.5, sy * 2 + 0.5);
        }
      }
    }

    // Alert pulse on minimap
    if (viewTeam >= 0 && sim.tick - sim.lastAlertTick[viewTeam] < 60) {
      const ax = (sim.lastAlertX[viewTeam] * INV_FP / TILE_PX) * sx;
      const ay = (sim.lastAlertY[viewTeam] * INV_FP / TILE_PX) * sy;
      const rad = 4 + ((sim.tick % 20) * 0.5);
      mctx.strokeStyle = '#ff3b4e';
      mctx.lineWidth = 2;
      mctx.beginPath();
      mctx.arc(ax, ay, rad, 0, Math.PI * 2);
      mctx.stroke();
    }

    // Camera viewport frame
    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;
    const visW = viewWidth / cam.zoom;
    const visH = viewHeight / cam.zoom;
    const rx = ((cam.x - visW * 0.5) / worldW) * mw;
    const ry = ((cam.y - visH * 0.5) / worldH) * mh;
    const rw = (visW / worldW) * mw;
    const rh = (visH / worldH) * mh;
    mctx.strokeStyle = '#ffffff';
    mctx.lineWidth = 1.5;
    mctx.strokeRect(rx, ry, rw, rh);
  }
}

exports.TacticalOverlay = TacticalOverlay;
  };
  __modules["audio/sfx.js"] = function(exports) {
// Procedural Web Audio API sound effects synthesizer (zero external audio files!).
// Voice-limited and rate-limited so 1,000-unit battles sound punchy without clipping or lag.
const { PROJ_BULLET, PROJ_LANCE, PROJ_FLAME, PROJ_RAIL, PROJ_SHELL, PROJ_TURRET, } = __require("sim/constants.js");
class ProceduralAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.28;
    this.lastPlayed = new Map();
    this.noiseBuf = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      // Pre-generate 0.5s deterministic white noise buffer for gunfire & explosions
      const len = this.ctx.sampleRate >> 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      let s = 0x13579bdf;
      for (let i = 0; i < len; i++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        ch[i] = ((s >>> 0) / 4294967295) * 2 - 1;
      }
    } catch (_) {
      this.ctx = null;
    }
  }

  _canPlay(key, minGapMs) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime * 1000;
    const prev = this.lastPlayed.get(key) || -1e9;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  playUI(kind) {
    if (!this._canPlay('ui_' + kind, 40)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.connect(g);
    g.connect(ctx.destination);
    if (kind === 'cmd') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.055);
      g.gain.setValueAtTime(this.volume * 0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.start(t); osc.stop(t + 0.07);
    } else if (kind === 'alert') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.setValueAtTime(390, t + 0.08);
      g.gain.setValueAtTime(this.volume * 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t); osc.stop(t + 0.19);
    } else if (kind === 'ready') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, t);
      osc.frequency.setValueAtTime(784, t + 0.07);
      g.gain.setValueAtTime(this.volume * 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t); osc.stop(t + 0.17);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, t);
      g.gain.setValueAtTime(this.volume * 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.start(t); osc.stop(t + 0.045);
    }
  }

  ingestSimEvents(events, cam, viewW, viewH) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const halfW = (viewW * 0.55) / cam.zoom;
    const halfH = (viewH * 0.55) / cam.zoom;
    let played = 0;

    for (let i = 0; i < events.length && played < 4; i++) {
      const ev = events[i];
      const wx = ev.x / 256;
      const wy = ev.y / 256;
      if (Math.abs(wx - cam.x) > halfW || Math.abs(wy - cam.y) > halfH) {
        if (ev.type === 'alert' && ev.team === 0) {
          this.playUI('alert');
          played++;
        }
        continue;
      }
      if (ev.type === 'fire') {
        this._playWeapon(ev.style);
        played++;
      } else if (ev.type === 'explode') {
        this._playExplosion(!!ev.big);
        played++;
      } else if (ev.type === 'train' && ev.team === 0) {
        this.playUI('ready');
        played++;
      }
    }
  }

  _playWeapon(style) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (style === PROJ_BULLET || style === PROJ_TURRET) {
      if (!this._canPlay('bullet', 65) || !this.noiseBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = style === PROJ_TURRET ? 1100 : 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.volume * 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.05);
    } else if (style === PROJ_LANCE) {
      if (!this._canPlay('lance', 75)) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1250, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.08);
      g.gain.setValueAtTime(this.volume * 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.09);
    } else if (style === PROJ_FLAME) {
      if (!this._canPlay('flame', 110) || !this.noiseBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(900, t);
      flt.frequency.exponentialRampToValueAtTime(300, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.volume * 0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.16);
    } else if (style === PROJ_RAIL) {
      if (!this._canPlay('rail', 110)) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
      g.gain.setValueAtTime(this.volume * 0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.16);
    } else if (style === PROJ_SHELL) {
      if (!this._canPlay('shell', 130)) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.18);
      g.gain.setValueAtTime(this.volume * 0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.21);
    }
  }

  _playExplosion(big) {
    if (!this._canPlay(big ? 'bigboom' : 'boom', big ? 120 : 95) || !this.noiseBuf) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(big ? 420 : 620, t);
    flt.frequency.exponentialRampToValueAtTime(60, t + (big ? 0.4 : 0.2));
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * (big ? 0.55 : 0.3), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.42 : 0.22));
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t); src.stop(t + (big ? 0.44 : 0.23));
  }
}

exports.ProceduralAudio = ProceduralAudio;
  };
  __modules["ui/input.js"] = function(exports) {
// StarCraft-grade RTS input controller:
// Drag box, double-click same type, Ctrl+0-9 control groups, A-move, Patrol, Hold, Stop,
// Shift command queuing, Rally points, Build placement ghost, Minimap left/right clicks, Camera pan/zoom.
const { MAP_W, MAP_H, BLD_ID_OFFSET, RES_ID_OFFSET, FOG_VISIBLE,
  RES_FLUX, B_REFINERY,
  CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_TARGET, CMD_PATROL, CMD_HOLD, CMD_STOP,
  CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_CANCEL_TRAIN, CMD_RALLY,
  UNIT_DEFS, BUILDING_DEFS, } = __require("sim/constants.js");
const { FP_ONE, TILE_PX, TILE_FP } = __require("sim/fixed.js");
const INV_FP = 1 / FP_ONE;

class InputController {
  constructor(app) {
    this.app = app;
    this.playerTeam = 0;

    this.selection = {
      units: new Set(),
      buildings: new Set(),
    };

    // Control groups 0..9
    this.groups = Array.from({ length: 10 }, () => ({ units: [], buildings: [] }));
    this.lastGroupKey = -1;
    this.lastGroupTime = 0;

    // Targeting / build mode
    this.mode = 'normal'; // 'normal' | 'attack_move' | 'patrol' | 'rally' | 'build'
    this.buildType = -1;
    this.hoverTileX = 0;
    this.hoverTileY = 0;

    // Drag state
    this.dragging = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragCurX = 0;
    this.dragCurY = 0;

    // Middle-mouse pan
    this.panning = false;
    this.panLastX = 0;
    this.panLastY = 0;

    // Minimap drag
    this.miniDragging = false;

    // Double-click detection
    this.lastClickTime = 0;
    this.lastClickUnit = -1;

    // Keyboard state
    this.keys = new Set();
    this.nexusCycleIdx = 0;

    this._bindEvents();
  }

  get stateForOverlay() {
    return {
      dragging: this.dragging,
      dragStartX: this.dragStartX,
      dragStartY: this.dragStartY,
      dragCurX: this.dragCurX,
      dragCurY: this.dragCurY,
      buildType: this.mode === 'build' ? this.buildType : -1,
      hoverTileX: this.hoverTileX,
      hoverTileY: this.hoverTileY,
      playerTeam: this.playerTeam,
    };
  }

  _bindEvents() {
    const canvas = this.app.overlayCanvas;
    const mini = this.app.minimapCanvas;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    mini.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => this._onCanvasMouseDown(e));
    window.addEventListener('mousemove', (e) => this._onWindowMouseMove(e));
    window.addEventListener('mouseup', (e) => this._onWindowMouseUp(e));
    canvas.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });

    mini.addEventListener('mousedown', (e) => this._onMinimapMouseDown(e));

    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
      this.panning = false;
      this.miniDragging = false;
    });
  }

  screenToWorld(sx, sy) {
    const rect = this.app.overlayCanvas.getBoundingClientRect();
    const dpr = this.app.dpr;
    const px = (sx - rect.left) * dpr;
    const py = (sy - rect.top) * dpr;
    const cam = this.app.cam;
    const vw = this.app.overlayCanvas.width;
    const vh = this.app.overlayCanvas.height;
    return {
      x: (px - vw * 0.5) / cam.zoom + cam.x,
      y: (py - vh * 0.5) / cam.zoom + cam.y,
      px,
      py,
    };
  }

  _updateCursor() {
    const el = this.app.overlayCanvas;
    if (this.mode === 'attack_move') el.style.cursor = 'crosshair';
    else if (this.mode === 'patrol') el.style.cursor = 'cell';
    else if (this.mode === 'rally') el.style.cursor = 'pointer';
    else if (this.mode === 'build') el.style.cursor = 'copy';
    else el.style.cursor = 'default';
  }

  setMode(mode, buildType = -1) {
    this.mode = mode;
    this.buildType = mode === 'build' ? buildType : -1;
    this._updateCursor();
  }

  pruneDeadSelection() {
    const sim = this.app.sim;
    for (const u of this.selection.units) {
      if (!sim.uAlive[u]) this.selection.units.delete(u);
    }
    for (const b of this.selection.buildings) {
      if (!sim.bAlive[b]) this.selection.buildings.delete(b);
    }
  }

  hasSelectedWorker() {
    const sim = this.app.sim;
    for (const u of this.selection.units) {
      if (sim.uAlive[u] && sim.uTeam[u] === this.playerTeam && UNIT_DEFS[sim.uType[u]].isWorker) {
        return true;
      }
    }
    return false;
  }

  _ownedSelectedUnits() {
    const sim = this.app.sim;
    const out = [];
    for (const u of this.selection.units) {
      if (sim.uAlive[u] && sim.uTeam[u] === this.playerTeam) out.push(u);
    }
    return out;
  }

  _ownedSelectedBuildings() {
    const sim = this.app.sim;
    const out = [];
    for (const b of this.selection.buildings) {
      if (sim.bAlive[b] && sim.bTeam[b] === this.playerTeam) out.push(b);
    }
    return out;
  }

  _onCanvasMouseDown(e) {
    this.app.audio.unlock();
    const pos = this.screenToWorld(e.clientX, e.clientY);

    if (e.button === 1) {
      e.preventDefault();
      this.panning = true;
      this.panLastX = e.clientX;
      this.panLastY = e.clientY;
      this.app.autoCamEnabled = false;
      return;
    }

    // Right click: cancel special mode OR issue smart command
    if (e.button === 2) {
      if (this.mode !== 'normal') {
        this.setMode('normal');
        return;
      }
      if (!this.app.canControlPlayer()) return;
      this._issueSmartRightClick(pos.x, pos.y, e.shiftKey);
      return;
    }

    if (e.button !== 0) return;

    // Left click in special command mode
    if (this.mode !== 'normal') {
      if (!this.app.canControlPlayer()) {
        this.setMode('normal');
        return;
      }
      this._executeLeftModeClick(pos.x, pos.y, e.shiftKey);
      return;
    }

    // Start potential drag selection
    this.dragging = true;
    this.dragStartX = pos.px;
    this.dragStartY = pos.py;
    this.dragCurX = pos.px;
    this.dragCurY = pos.py;
  }

  _onWindowMouseMove(e) {
    const pos = this.screenToWorld(e.clientX, e.clientY);

    if (this.panning) {
      const dx = (e.clientX - this.panLastX) * this.app.dpr / this.app.cam.zoom;
      const dy = (e.clientY - this.panLastY) * this.app.dpr / this.app.cam.zoom;
      this.app.cam.x -= dx;
      this.app.cam.y -= dy;
      this.app.clampCamera();
      this.panLastX = e.clientX;
      this.panLastY = e.clientY;
      return;
    }

    if (this.miniDragging) {
      this._panCameraToMinimapClient(e.clientX, e.clientY);
      return;
    }

    if (this.dragging) {
      this.dragCurX = pos.px;
      this.dragCurY = pos.py;
    }

    if (this.mode === 'build' && this.buildType >= 0) {
      const def = BUILDING_DEFS[this.buildType];
      let tx = Math.floor(pos.x / TILE_PX - def.size * 0.5 + 0.5);
      let ty = Math.floor(pos.y / TILE_PX - def.size * 0.5 + 0.5);
      // Auto-snap Refinery to nearest Flux geyser within 4 tiles!
      if (this.buildType === B_REFINERY) {
        const sim = this.app.sim;
        let bestD = 5;
        for (let r = 0; r < sim.resourceCount; r++) {
          if (!sim.rAlive[r] || sim.rType[r] !== RES_FLUX || sim.rRefineryId[r] >= 0) continue;
          const d = Math.hypot(sim.rTileX[r] - (pos.x / TILE_PX), sim.rTileY[r] - (pos.y / TILE_PX));
          if (d < bestD) {
            bestD = d;
            tx = sim.rTileX[r] - 1;
            ty = sim.rTileY[r] - 1;
          }
        }
      }
      this.hoverTileX = Math.max(2, Math.min(MAP_W - def.size - 2, tx));
      this.hoverTileY = Math.max(2, Math.min(MAP_H - def.size - 2, ty));
    }
  }

  _onWindowMouseUp(e) {
    if (e.button === 1) {
      this.panning = false;
      return;
    }
    if (this.miniDragging) {
      this.miniDragging = false;
      return;
    }
    if (!this.dragging || e.button !== 0) return;

    this.dragging = false;
    const dx = Math.abs(this.dragCurX - this.dragStartX);
    const dy = Math.abs(this.dragCurY - this.dragStartY);

    if (dx < 6 && dy < 6) {
      const pos = this.screenToWorld(e.clientX, e.clientY);
      this._selectSingleAt(pos.x, pos.y, e.shiftKey, e.ctrlKey || e.metaKey);
    } else {
      this._selectInBox(this.dragStartX, this.dragStartY, this.dragCurX, this.dragCurY, e.shiftKey);
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const before = this.screenToWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    this.app.cam.zoom = Math.max(0.36, Math.min(1.65, this.app.cam.zoom * factor));
    const after = this.screenToWorld(e.clientX, e.clientY);
    this.app.cam.x += before.x - after.x;
    this.app.cam.y += before.y - after.y;
    this.app.clampCamera();
  }

  _onMinimapMouseDown(e) {
    this.app.audio.unlock();
    const world = this._minimapClientToWorld(e.clientX, e.clientY);
    if (!world) return;

    if (e.button === 0 && (this.mode === 'attack_move' || this.mode === 'patrol' || this.mode === 'rally')) {
      if (this.app.canControlPlayer()) {
        this._executeLeftModeClick(world.x, world.y, e.shiftKey);
      }
      return;
    }

    if (e.button === 2) {
      if (this.app.canControlPlayer()) {
        this._issueSmartRightClick(world.x, world.y, e.shiftKey);
      }
      return;
    }

    if (e.button === 0) {
      this.miniDragging = true;
      this.app.autoCamEnabled = false;
      this.app.cam.x = world.x;
      this.app.cam.y = world.y;
      this.app.clampCamera();
    }
  }

  _minimapClientToWorld(clientX, clientY) {
    const rect = this.app.minimapCanvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      x: nx * MAP_W * TILE_PX,
      y: ny * MAP_H * TILE_PX,
    };
  }

  _panCameraToMinimapClient(clientX, clientY) {
    const w = this._minimapClientToWorld(clientX, clientY);
    if (!w) return;
    this.app.cam.x = w.x;
    this.app.cam.y = w.y;
    this.app.clampCamera();
  }

  _selectSingleAt(wx, wy, shift, ctrl) {
    const sim = this.app.sim;
    const hitU = this._pickUnitAt(wx, wy);

    if (hitU >= 0) {
      const now = performance.now();
      const isDoubleClick = (now - this.lastClickTime < 340 && this.lastClickUnit === hitU);
      this.lastClickTime = now;
      this.lastClickUnit = hitU;

      // Double-click or Ctrl+click on owned unit -> select all visible same-type owned units on screen!
      if ((isDoubleClick || ctrl) && sim.uTeam[hitU] === this.playerTeam) {
        const targetType = sim.uType[hitU];
        if (!shift) {
          this.selection.units.clear();
          this.selection.buildings.clear();
        }
        const cam = this.app.cam;
        const halfW = (this.app.overlayCanvas.width * 0.5) / cam.zoom;
        const halfH = (this.app.overlayCanvas.height * 0.5) / cam.zoom;
        for (let u = 0; u < sim.unitHighWater; u++) {
          if (!sim.uAlive[u] || sim.uTeam[u] !== this.playerTeam || sim.uType[u] !== targetType) continue;
          const ux = sim.uX[u] * INV_FP;
          const uy = sim.uY[u] * INV_FP;
          if (Math.abs(ux - cam.x) <= halfW && Math.abs(uy - cam.y) <= halfH) {
            this.selection.units.add(u);
          }
        }
        this.app.audio.playUI('click');
        return;
      }

      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
        this.selection.units.add(hitU);
      } else {
        this.selection.buildings.clear();
        if (this.selection.units.has(hitU)) this.selection.units.delete(hitU);
        else this.selection.units.add(hitU);
      }
      this.app.audio.playUI('click');
      return;
    }

    const hitB = this._pickBuildingAt(wx, wy);
    if (hitB >= 0) {
      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
        this.selection.buildings.add(hitB);
      } else {
        this.selection.units.clear();
        if (this.selection.buildings.has(hitB)) this.selection.buildings.delete(hitB);
        else this.selection.buildings.add(hitB);
      }
      this.app.audio.playUI('click');
      return;
    }

    if (!shift) {
      this.selection.units.clear();
      this.selection.buildings.clear();
    }
  }

  _selectInBox(sx0, sy0, sx1, sy1, shift) {
    const sim = this.app.sim;
    const cam = this.app.cam;
    const vw = this.app.overlayCanvas.width;
    const vh = this.app.overlayCanvas.height;

    const toWorld = (px, py) => ({
      x: (px - vw * 0.5) / cam.zoom + cam.x,
      y: (py - vh * 0.5) / cam.zoom + cam.y,
    });
    const a = toWorld(Math.min(sx0, sx1), Math.min(sy0, sy1));
    const b = toWorld(Math.max(sx0, sx1), Math.max(sy0, sy1));

    const foundUnits = [];
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u] || sim.uTeam[u] !== this.playerTeam) continue;
      const ux = sim.uX[u] * INV_FP;
      const uy = sim.uY[u] * INV_FP;
      if (ux >= a.x && ux <= b.x && uy >= a.y && uy <= b.y) {
        foundUnits.push(u);
      }
    }

    if (foundUnits.length > 0) {
      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
      }
      for (let i = 0; i < foundUnits.length; i++) this.selection.units.add(foundUnits[i]);
      this.app.audio.playUI('click');
      return;
    }

    // Fall back to buildings if no units in box
    const foundB = [];
    for (let bi = 0; bi < sim.buildingHighWater; bi++) {
      if (!sim.bAlive[bi] || sim.bTeam[bi] !== this.playerTeam) continue;
      const bx = sim.bX[bi] * INV_FP;
      const by = sim.bY[bi] * INV_FP;
      if (bx >= a.x && bx <= b.x && by >= a.y && by <= b.y) foundB.push(bi);
    }
    if (foundB.length > 0) {
      if (!shift) {
        this.selection.units.clear();
        this.selection.buildings.clear();
      }
      for (let i = 0; i < foundB.length; i++) this.selection.buildings.add(foundB[i]);
      this.app.audio.playUI('click');
    }
  }

  _pickUnitAt(wx, wy) {
    const sim = this.app.sim;
    const vt = this.app.viewTeam;
    const fog = (vt >= 0 && sim.enableFog) ? sim.fog[vt] : null;
    let best = -1;
    let bestD = 22;
    for (let u = 0; u < sim.unitHighWater; u++) {
      if (!sim.uAlive[u]) continue;
      if (fog && sim.uTeam[u] !== vt) {
        const tx = Math.max(0, Math.min(MAP_W - 1, sim.uX[u] >> 13));
        const ty = Math.max(0, Math.min(MAP_H - 1, sim.uY[u] >> 13));
        if (fog[ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }
      const rad = Math.max(14, (UNIT_DEFS[sim.uType[u]].radius * INV_FP) * 1.45);
      const d = Math.hypot(sim.uX[u] * INV_FP - wx, sim.uY[u] * INV_FP - wy);
      if (d <= rad && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  _pickBuildingAt(wx, wy) {
    const sim = this.app.sim;
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (!sim.bAlive[b]) continue;
      const half = BUILDING_DEFS[sim.bType[b]].size * TILE_PX * 0.5;
      const bx = sim.bX[b] * INV_FP;
      const by = sim.bY[b] * INV_FP;
      if (Math.abs(wx - bx) <= half && Math.abs(wy - by) <= half) return b;
    }
    return -1;
  }

  _pickResourceAt(wx, wy) {
    const sim = this.app.sim;
    for (let r = 0; r < sim.resourceCount; r++) {
      if (!sim.rAlive[r]) continue;
      const d = Math.hypot(sim.rX[r] * INV_FP - wx, sim.rY[r] * INV_FP - wy);
      if (d <= 24) return r;
    }
    return -1;
  }

  _issueSmartRightClick(wx, wy, shift) {
    const sim = this.app.sim;
    const units = this._ownedSelectedUnits();
    const buildings = this._ownedSelectedBuildings();

    if (buildings.length > 0 && units.length === 0) {
      // Set Rally Point on selected buildings!
      let target = -1;
      const res = this._pickResourceAt(wx, wy);
      if (res >= 0) target = RES_ID_OFFSET + res;
      else {
        const bHit = this._pickBuildingAt(wx, wy);
        if (bHit >= 0 && sim.bTeam[bHit] === this.playerTeam && sim.bType[bHit] === B_REFINERY) {
          target = BLD_ID_OFFSET + bHit;
        }
      }
      this.app.issuePlayerCommand({
        p: this.playerTeam,
        type: CMD_RALLY,
        b: buildings,
        x: Math.round(wx * FP_ONE),
        y: Math.round(wy * FP_ONE),
        target,
      });
      this.app.overlay.addPing(wx, wy, '#ffdf5e');
      this.app.audio.playUI('cmd');
      return;
    }

    if (units.length === 0) return;

    // 1. Right-click enemy unit -> Attack Target
    const hitU = this._pickUnitAt(wx, wy);
    if (hitU >= 0 && sim.uTeam[hitU] !== this.playerTeam) {
      this.app.issuePlayerCommand({
        p: this.playerTeam,
        type: CMD_ATTACK_TARGET,
        u: units,
        target: hitU,
        shift: shift ? 1 : 0,
      });
      this.app.overlay.addPing(sim.uX[hitU] * INV_FP, sim.uY[hitU] * INV_FP, '#ff4558');
      this.app.audio.playUI('cmd');
      return;
    }

    // 2. Right-click building -> Attack if enemy, Harvest if own Refinery (worker), Resume build if own unfinished!
    const hitB = this._pickBuildingAt(wx, wy);
    if (hitB >= 0) {
      if (sim.bTeam[hitB] !== this.playerTeam) {
        this.app.issuePlayerCommand({
          p: this.playerTeam,
          type: CMD_ATTACK_TARGET,
          u: units,
          target: BLD_ID_OFFSET + hitB,
          shift: shift ? 1 : 0,
        });
        this.app.overlay.addPing(sim.bX[hitB] * INV_FP, sim.bY[hitB] * INV_FP, '#ff4558');
        this.app.audio.playUI('cmd');
        return;
      }
      if (this.hasSelectedWorker()) {
        if (!sim.bBuilt[hitB]) {
          this.app.issuePlayerCommand({
            p: this.playerTeam,
            type: CMD_BUILD,
            u: units,
            bType: sim.bType[hitB],
            tx: sim.bTileX[hitB],
            ty: sim.bTileY[hitB],
            shift: shift ? 1 : 0,
          });
          this.app.overlay.addPing(sim.bX[hitB] * INV_FP, sim.bY[hitB] * INV_FP, '#ffd24c');
          this.app.audio.playUI('cmd');
          return;
        }
        if (sim.bType[hitB] === B_REFINERY) {
          this.app.issuePlayerCommand({
            p: this.playerTeam,
            type: CMD_HARVEST,
            u: units,
            target: BLD_ID_OFFSET + hitB,
            shift: shift ? 1 : 0,
          });
          this.app.overlay.addPing(sim.bX[hitB] * INV_FP, sim.bY[hitB] * INV_FP, '#4eff7b');
          this.app.audio.playUI('cmd');
          return;
        }
      }
    }

    // 3. Right-click resource crystal (with worker selected) -> Harvest
    if (this.hasSelectedWorker()) {
      const res = this._pickResourceAt(wx, wy);
      if (res >= 0) {
        this.app.issuePlayerCommand({
          p: this.playerTeam,
          type: CMD_HARVEST,
          u: units,
          target: RES_ID_OFFSET + res,
          shift: shift ? 1 : 0,
        });
        this.app.overlay.addPing(sim.rX[res] * INV_FP, sim.rY[res] * INV_FP, '#2ef2ff');
        this.app.audio.playUI('cmd');
        return;
      }
    }

    // 4. Default -> Move
    this.app.issuePlayerCommand({
      p: this.playerTeam,
      type: CMD_MOVE,
      u: units,
      x: Math.round(wx * FP_ONE),
      y: Math.round(wy * FP_ONE),
      shift: shift ? 1 : 0,
    });
    this.app.overlay.addPing(wx, wy, '#42ff96');
    this.app.audio.playUI('cmd');
  }

  _executeLeftModeClick(wx, wy, shift) {
    const units = this._ownedSelectedUnits();
    const buildings = this._ownedSelectedBuildings();

    if (this.mode === 'attack_move' && units.length > 0) {
      // If clicking directly on enemy, attack target; else attack-move ground!
      const hitU = this._pickUnitAt(wx, wy);
      if (hitU >= 0 && this.app.sim.uTeam[hitU] !== this.playerTeam) {
        this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_ATTACK_TARGET, u: units, target: hitU, shift: shift ? 1 : 0 });
      } else {
        this.app.issuePlayerCommand({
          p: this.playerTeam, type: CMD_ATTACK_MOVE, u: units,
          x: Math.round(wx * FP_ONE), y: Math.round(wy * FP_ONE), shift: shift ? 1 : 0,
        });
      }
      this.app.overlay.addPing(wx, wy, '#ff4558');
      this.app.audio.playUI('cmd');
      if (!shift) this.setMode('normal');
      return;
    }

    if (this.mode === 'patrol' && units.length > 0) {
      this.app.issuePlayerCommand({
        p: this.playerTeam, type: CMD_PATROL, u: units,
        x: Math.round(wx * FP_ONE), y: Math.round(wy * FP_ONE), shift: shift ? 1 : 0,
      });
      this.app.overlay.addPing(wx, wy, '#52c8ff');
      this.app.audio.playUI('cmd');
      if (!shift) this.setMode('normal');
      return;
    }

    if (this.mode === 'rally' && buildings.length > 0) {
      let target = -1;
      const res = this._pickResourceAt(wx, wy);
      if (res >= 0) target = RES_ID_OFFSET + res;
      this.app.issuePlayerCommand({
        p: this.playerTeam, type: CMD_RALLY, b: buildings,
        x: Math.round(wx * FP_ONE), y: Math.round(wy * FP_ONE), target,
      });
      this.app.overlay.addPing(wx, wy, '#ffdf5e');
      this.app.audio.playUI('cmd');
      this.setMode('normal');
      return;
    }

    if (this.mode === 'build' && this.buildType >= 0 && units.length > 0) {
      const tx = this.hoverTileX;
      const ty = this.hoverTileY;
      if (this.app.sim.canPlaceBuilding(this.playerTeam, this.buildType, tx, ty)) {
        this.app.issuePlayerCommand({
          p: this.playerTeam,
          type: CMD_BUILD,
          u: units,
          bType: this.buildType,
          tx,
          ty,
          shift: shift ? 1 : 0,
        });
        const def = BUILDING_DEFS[this.buildType];
        this.app.overlay.addPing((tx + def.size * 0.5) * TILE_PX, (ty + def.size * 0.5) * TILE_PX, '#ffd24c');
        this.app.audio.playUI('cmd');
        if (!shift) this.setMode('normal');
      } else {
        this.app.audio.playUI('alert');
      }
      return;
    }

    this.setMode('normal');
  }

  triggerUnitCommand(cmdName) {
    if (!this.app.canControlPlayer()) return;
    const units = this._ownedSelectedUnits();
    if (cmdName === 'attack_move') {
      if (units.length > 0) this.setMode('attack_move');
    } else if (cmdName === 'patrol') {
      if (units.length > 0) this.setMode('patrol');
    } else if (cmdName === 'hold') {
      if (units.length > 0) {
        this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_HOLD, u: units, shift: 0 });
        this.app.audio.playUI('cmd');
      }
    } else if (cmdName === 'stop') {
      if (units.length > 0) {
        this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_STOP, u: units, shift: 0 });
        this.app.audio.playUI('cmd');
      }
    } else if (cmdName === 'rally') {
      if (this._ownedSelectedBuildings().length > 0) this.setMode('rally');
    }
  }

  triggerTrain(uType) {
    if (!this.app.canControlPlayer()) return;
    const buildings = this._ownedSelectedBuildings();
    if (buildings.length === 0) return;
    this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_TRAIN, b: buildings, uType });
    this.app.audio.playUI('click');
  }

  triggerCancelTrain(bId, slot) {
    if (!this.app.canControlPlayer()) return;
    this.app.issuePlayerCommand({ p: this.playerTeam, type: CMD_CANCEL_TRAIN, bId, slot });
    this.app.audio.playUI('click');
  }

  triggerBuild(bType) {
    if (!this.app.canControlPlayer()) return;
    if (!this.hasSelectedWorker()) return;
    this.setMode('build', bType);
  }

  handleControlGroup(digit, ctrl, shift) {
    const sim = this.app.sim;
    const grp = this.groups[digit];
    if (ctrl) {
      grp.units = this._ownedSelectedUnits();
      grp.buildings = this._ownedSelectedBuildings();
      this.app.audio.playUI('click');
      return;
    }
    if (shift) {
      const uSet = new Set(grp.units);
      const bSet = new Set(grp.buildings);
      for (const u of this._ownedSelectedUnits()) uSet.add(u);
      for (const b of this._ownedSelectedBuildings()) bSet.add(b);
      grp.units = Array.from(uSet);
      grp.buildings = Array.from(bSet);
      this.app.audio.playUI('click');
      return;
    }

    // Recall group (prune dead)
    grp.units = grp.units.filter((u) => sim.uAlive[u] && sim.uTeam[u] === this.playerTeam);
    grp.buildings = grp.buildings.filter((b) => sim.bAlive[b] && sim.bTeam[b] === this.playerTeam);
    if (grp.units.length === 0 && grp.buildings.length === 0) return;

    this.selection.units = new Set(grp.units);
    this.selection.buildings = new Set(grp.buildings);

    const now = performance.now();
    if (this.lastGroupKey === digit && now - this.lastGroupTime < 360) {
      // Double-tap -> center camera on group centroid!
      let sx = 0, sy = 0, cnt = 0;
      for (const u of grp.units) { sx += sim.uX[u] * INV_FP; sy += sim.uY[u] * INV_FP; cnt++; }
      for (const b of grp.buildings) { sx += sim.bX[b] * INV_FP; sy += sim.bY[b] * INV_FP; cnt++; }
      if (cnt > 0) {
        this.app.autoCamEnabled = false;
        this.app.cam.x = sx / cnt;
        this.app.cam.y = sy / cnt;
        this.app.clampCamera();
      }
    }
    this.lastGroupKey = digit;
    this.lastGroupTime = now;
    this.app.audio.playUI('click');
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    this.app.audio.unlock();
    this.keys.add(e.code);

    // Control groups 0..9 (Ctrl+digit, Shift+digit, or bare digit)
    if (e.code.startsWith('Digit') && e.code.length === 6) {
      const digit = parseInt(e.code[5], 10);
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        e.preventDefault();
      }
      this.handleControlGroup(digit, e.ctrlKey || e.metaKey, e.shiftKey);
      return;
    }

    if (e.code === 'Escape') {
      if (this.mode !== 'normal') this.setMode('normal');
      else { this.selection.units.clear(); this.selection.buildings.clear(); }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      const sim = this.app.sim;
      if (sim.lastAlertTick[this.playerTeam] > 0) {
        this.app.autoCamEnabled = false;
        this.app.cam.x = sim.lastAlertX[this.playerTeam] * INV_FP;
        this.app.cam.y = sim.lastAlertY[this.playerTeam] * INV_FP;
        this.app.clampCamera();
      } else {
        this._jumpToNextNexus();
      }
      return;
    }

    if (e.code === 'Home' || e.code === 'Backspace') {
      this._jumpToNextNexus();
      return;
    }

    if (!this.app.canControlPlayer()) return;

    const key = e.key.toUpperCase();
    const units = this._ownedSelectedUnits();
    const buildings = this._ownedSelectedBuildings();

    // Unit hotkeys
    if (units.length > 0) {
      if (key === 'A') { this.triggerUnitCommand('attack_move'); return; }
      if (key === 'P') { this.triggerUnitCommand('patrol'); return; }
      if (key === 'H') { this.triggerUnitCommand('hold'); return; }
      if (key === 'S' && !this.keys.has('ControlLeft')) {
        // Note: S is also camera pan down when nothing selected, or Stop when units selected!
        // Use Arrow keys for pan anytime, and only Stop on S when units selected (Wait: keep WASD panning only when no command conflict, OR let Arrow keys + middle-drag + minimap pan while S = Stop and A = Attack-Move like real StarCraft!).
        this.triggerUnitCommand('stop');
        return;
      }
      // Worker build hotkeys
      if (this.hasSelectedWorker()) {
        for (let bt = 0; bt < BUILDING_DEFS.length; bt++) {
          if (BUILDING_DEFS[bt].hotkey === key) {
            this.triggerBuild(bt);
            return;
          }
        }
      }
    }

    // Building training / rally hotkeys
    if (buildings.length > 0 && units.length === 0) {
      if (key === 'Y') { this.triggerUnitCommand('rally'); return; }
      const bType = this.app.sim.bType[buildings[0]];
      const canTrain = BUILDING_DEFS[bType].canTrain;
      for (let i = 0; i < canTrain.length; i++) {
        const ut = canTrain[i];
        if (UNIT_DEFS[ut].hotkey === key) {
          this.triggerTrain(ut);
          return;
        }
      }
    }
  }

  _jumpToNextNexus() {
    const sim = this.app.sim;
    const nexuses = [];
    for (let b = 0; b < sim.buildingHighWater; b++) {
      if (sim.bAlive[b] && sim.bTeam[b] === this.playerTeam && sim.bType[b] === 0) nexuses.push(b);
    }
    if (nexuses.length === 0) return;
    const b = nexuses[this.nexusCycleIdx % nexuses.length];
    this.nexusCycleIdx++;
    this.app.autoCamEnabled = false;
    this.app.cam.x = sim.bX[b] * INV_FP;
    this.app.cam.y = sim.bY[b] * INV_FP;
    this.app.clampCamera();
  }

  stepCamera(dt) {
    const spd = (900 / this.app.cam.zoom) * dt;
    let dx = 0, dy = 0;
    if (this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('ArrowDown')) dy += 1;

    // Also allow WASD panning when no units are selected (so A/S never conflict with Attack-Move / Stop!)
    if (this.selection.units.size === 0 && this.selection.buildings.size === 0) {
      if (this.keys.has('KeyA')) dx -= 1;
      if (this.keys.has('KeyD')) dx += 1;
      if (this.keys.has('KeyW')) dy -= 1;
      if (this.keys.has('KeyS')) dy += 1;
    }

    if (dx !== 0 || dy !== 0) {
      this.app.autoCamEnabled = false;
      this.app.cam.x += dx * spd;
      this.app.cam.y += dy * spd;
      this.app.clampCamera();
    }
  }
}

exports.InputController = InputController;
  };
  __modules["ui/autocam.js"] = function(exports) {
// Auto-Battle Camera for ?demo=1 (AI vs AI spectator mode).
// Tracks active combat clusters smoothly without jarring whip-panning.
const { MAP_W, MAP_H } = __require("sim/constants.js");
const { FP_ONE, TILE_PX, TILE_FP_SHIFT } = __require("sim/fixed.js");
const INV_FP = 1 / FP_ONE;

class AutoBattleCamera {
  constructor() {
    this.targetX = (MAP_W * TILE_PX) * 0.5;
    this.targetY = (MAP_H * TILE_PX) * 0.5;
    this.targetZoom = 0.78;
    this.holdTimer = 0;
    this.heat = new Float32Array(16 * 16); // 16x16 sector combat heat map
  }

  ingestEvents(events) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      let w = 0;
      if (ev.type === 'die') w = 6.0;
      else if (ev.type === 'explode') w = ev.big ? 20.0 : 4.5;
      else if (ev.type === 'fire') w = 0.8;
      if (w <= 0) continue;
      const sx = Math.max(0, Math.min(15, (ev.x >> 13) >> 3));
      const sy = Math.max(0, Math.min(15, (ev.y >> 13) >> 3));
      this.heat[sy * 16 + sx] += w;
    }
  }

  update(sim, cam, dt) {
    // Decay heat
    const decay = Math.exp(-dt * 0.55);
    let bestHeat = 0;
    let bestSx = -1, bestSy = -1;
    for (let i = 0; i < 256; i++) {
      this.heat[i] *= decay;
      if (this.heat[i] > bestHeat) {
        bestHeat = this.heat[i];
        bestSx = i & 15;
        bestSy = i >> 4;
      }
    }

    this.holdTimer -= dt;
    if (this.holdTimer <= 0) {
      if (bestHeat > 3.5 && bestSx >= 0) {
        // Compute exact centroid of fighting units around hottest sector
        const cx = (bestSx + 0.5) * 8 * TILE_PX;
        const cy = (bestSy + 0.5) * 8 * TILE_PX;
        let sumX = 0, sumY = 0, cnt = 0;
        for (let u = 0; u < sim.unitHighWater; u++) {
          if (!sim.uAlive[u]) continue;
          const ux = sim.uX[u] * INV_FP;
          const uy = sim.uY[u] * INV_FP;
          if (Math.abs(ux - cx) < 420 && Math.abs(uy - cy) < 420) {
            sumX += ux; sumY += uy; cnt++;
          }
        }
        if (cnt > 0) {
          this.targetX = sumX / cnt;
          this.targetY = sumY / cnt;
          this.targetZoom = cnt > 45 ? 0.62 : cnt > 20 ? 0.74 : 0.86;
          this.holdTimer = 3.2;
        }
      } else {
        // No hot battle right now: alternate watching expanding bases & marching armies!
        const phase = Math.floor(sim.tick / 160) % 3;
        if (phase === 2) {
          this.targetX = (MAP_W * TILE_PX) * 0.5;
          this.targetY = (MAP_H * TILE_PX) * 0.5;
          this.targetZoom = 0.68;
        } else {
          // Track leading combat unit of team `phase`
          let sumX = 0, sumY = 0, cnt = 0;
          for (let u = 0; u < sim.unitHighWater; u++) {
            if (!sim.uAlive[u] || sim.uTeam[u] !== phase || sim.uType[u] === 0) continue;
            sumX += sim.uX[u] * INV_FP;
            sumY += sim.uY[u] * INV_FP;
            cnt++;
          }
          if (cnt > 0) {
            this.targetX = sumX / cnt;
            this.targetY = sumY / cnt;
            this.targetZoom = 0.82;
          } else {
            this.targetX = phase === 0 ? 16 * TILE_PX : 111 * TILE_PX;
            this.targetY = phase === 0 ? 16 * TILE_PX : 111 * TILE_PX;
            this.targetZoom = 0.9;
          }
        }
        this.holdTimer = 3.0;
      }
    }

    const smooth = 1 - Math.exp(-dt * 2.6);
    cam.x += (this.targetX - cam.x) * smooth;
    cam.y += (this.targetY - cam.y) * smooth;
    cam.zoom += (this.targetZoom - cam.zoom) * smooth;
  }
}

exports.AutoBattleCamera = AutoBattleCamera;
  };
  __modules["ui/hud.js"] = function(exports) {
// Tactical RTS HUD Manager:
// Top bar (resources, supply, clock, speed, mode/replay controls),
// Bottom bar (minimap wrapper, selection info + prod queue, StarCraft command card, control groups),
// Replay timeline scrubber, Stress perf overlay, Demo scoreboard & Winner banner.
const { TICK_RATE, MAX_PROD_QUEUE,
  U_HARVESTER, UNIT_DEFS, BUILDING_DEFS, } = __require("sim/constants.js");
function fmtTime(ticks) {
  const sec = Math.floor(ticks / TICK_RATE);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

class HUDController {
  constructor(app) {
    this.app = app;
    this._lastCardKey = '';
    this._lastHudUpdate = 0;

    // Grab DOM elements
    this.elMinerals = document.getElementById('hud-minerals');
    this.elGas = document.getElementById('hud-gas');
    this.elSupply = document.getElementById('hud-supply');
    this.elClock = document.getElementById('hud-clock');
    this.elSpeed = document.getElementById('hud-speed');
    this.elModeBadge = document.getElementById('hud-mode-badge');
    this.elFogBtn = document.getElementById('btn-fog');
    this.elMuteBtn = document.getElementById('btn-mute');
    this.elAutoCamBtn = document.getElementById('btn-autocam');
    this.elSelTitle = document.getElementById('sel-title');
    this.elSelDetails = document.getElementById('sel-details');
    this.elProdQueue = document.getElementById('prod-queue');
    this.elCmdCard = document.getElementById('cmd-card');
    this.elGroupBar = document.getElementById('group-bar');
    this.elReplayBar = document.getElementById('replay-bar');
    this.elReplaySlider = document.getElementById('replay-slider');
    this.elReplayTime = document.getElementById('replay-time');
    this.elReplaySeekMs = document.getElementById('replay-seek-ms');
    this.elReplayPlayBtn = document.getElementById('btn-replay-play');
    this.elStressOverlay = document.getElementById('stress-overlay');
    this.elDemoScore = document.getElementById('demo-scoreboard');
    this.elWinnerBanner = document.getElementById('winner-banner');

    this._bindButtons();
  }

  _bindButtons() {
    document.getElementById('btn-speed').addEventListener('click', () => {
      const speeds = [1, 2, 4, 0.5];
      const idx = speeds.indexOf(this.app.gameSpeed);
      this.app.gameSpeed = speeds[(idx + 1) % speeds.length];
      this.elSpeed.textContent = `${this.app.gameSpeed}x`;
    });

    this.elFogBtn.addEventListener('click', () => {
      if (this.app.mode === 'skirmish') {
        this.app.viewTeam = this.app.viewTeam === 0 ? -1 : 0;
      } else {
        // Cycle All (-1) -> Blue (0) -> Red (1)
        this.app.viewTeam = this.app.viewTeam === -1 ? 0 : this.app.viewTeam === 0 ? 1 : -1;
      }
      this._updateFogLabel();
    });

    this.elMuteBtn.addEventListener('click', () => {
      this.app.audio.muted = !this.app.audio.muted;
      this.elMuteBtn.textContent = this.app.audio.muted ? 'SFX: OFF' : 'SFX: ON';
    });

    this.elAutoCamBtn.addEventListener('click', () => {
      this.app.autoCamEnabled = !this.app.autoCamEnabled;
      this.elAutoCamBtn.classList.toggle('active', this.app.autoCamEnabled);
    });

    document.getElementById('btn-export-replay').addEventListener('click', () => {
      this.app.exportReplayFile();
    });

    const fileInput = document.getElementById('replay-file-input');
    document.getElementById('btn-import-replay').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.app.loadReplayJSON(String(reader.result));
        } catch (err) {
          alert('Replay load failed: ' + err.message);
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });

    document.getElementById('btn-watch-current').addEventListener('click', () => {
      this.app.enterCurrentReplay();
    });

    // Replay scrubber: click/drag to seek to ANY tick in < 1s!
    this.elReplaySlider.addEventListener('input', () => {
      const targetTick = parseInt(this.elReplaySlider.value, 10) || 0;
      const ms = this.app.seekReplay(targetTick);
      this.elReplaySeekMs.textContent = `Seek: ${ms.toFixed(1)}ms`;
    });

    this.elReplayPlayBtn.addEventListener('click', () => {
      this.app.paused = !this.app.paused;
      this.elReplayPlayBtn.textContent = this.app.paused ? 'Play' : 'Pause';
    });

    document.getElementById('btn-exit-replay').addEventListener('click', () => {
      this.app.startSkirmish(1337);
    });

    // Mode switcher buttons
    document.getElementById('btn-mode-skirmish').addEventListener('click', () => this.app.startSkirmish(1337));
    document.getElementById('btn-mode-demo').addEventListener('click', () => this.app.startDemo(2026));
    document.getElementById('btn-mode-stress').addEventListener('click', () => this.app.startStress());
    document.getElementById('btn-mode-bridge').addEventListener('click', () => this.app.startBridgeSandbox());
    document.getElementById('btn-mode-verify').addEventListener('click', () => this.app.startVerify());

    // Build 10 control group tabs
    this.elGroupBar.innerHTML = '';
    this.groupButtons = [];
    for (let i = 1; i <= 10; i++) {
      const d = i % 10;
      const btn = document.createElement('button');
      btn.className = 'grp-btn empty';
      btn.textContent = `${d}`;
      btn.title = `Group ${d} (Ctrl+${d} assign, ${d} select, double-tap center)`;
      btn.addEventListener('click', () => this.app.input.handleControlGroup(d, false, false));
      this.elGroupBar.appendChild(btn);
      this.groupButtons[d] = btn;
    }
  }

  _updateFogLabel() {
    const vt = this.app.viewTeam;
    this.elFogBtn.textContent = vt === -1 ? 'Fog: OFF' : vt === 0 ? 'Fog: Blue' : 'Fog: Red';
  }

  onModeChanged() {
    this._lastCardKey = '';
    const m = this.app.mode;
    const labels = {
      skirmish: 'SKIRMISH (Player vs Fair AI)',
      demo: 'DEMO MODE (AI vs AI)',
      stress: 'STRESS TEST (500 vs 500)',
      bridge: 'BRIDGE TEST (500 Units)',
      replay: 'REPLAY PLAYBACK',
      verify: 'VERIFICATION SUITE',
    };
    this.elModeBadge.textContent = labels[m] || m;
    this.elStressOverlay.style.display = m === 'stress' ? 'block' : 'none';
    this.elDemoScore.style.display = (m === 'demo' || m === 'replay') ? 'flex' : 'none';
    this.elReplayBar.style.display = m === 'replay' ? 'flex' : 'none';
    this.elAutoCamBtn.style.display = (m === 'demo' || m === 'replay') ? 'inline-block' : 'none';
    this.elAutoCamBtn.classList.toggle('active', this.app.autoCamEnabled);
    this.elWinnerBanner.style.display = 'none';
    this.elSpeed.textContent = `${this.app.gameSpeed}x`;
    this._updateFogLabel();
  }

  update(nowMs) {
    if (nowMs - this._lastHudUpdate < 80) return; // ~12.5 Hz DOM updates (zero UI lag!)
    this._lastHudUpdate = nowMs;

    const sim = this.app.sim;
    const team = this.app.viewTeam >= 0 ? this.app.viewTeam : 0;

    this.elMinerals.textContent = String(sim.minerals[team]);
    this.elGas.textContent = String(sim.gas[team]);
    this.elSupply.textContent = sim.ignoreSupplyCap ? `${sim.supplyUsed[team]}/∞` : `${sim.supplyUsed[team]}/${sim.supplyCap[team]}`;
    this.elClock.textContent = fmtTime(sim.tick);

    // Update control group badges
    const groups = this.app.input.groups;
    for (let d = 0; d < 10; d++) {
      const cnt = groups[d].units.length + groups[d].buildings.length;
      const btn = this.groupButtons[d];
      btn.classList.toggle('empty', cnt === 0);
      btn.innerHTML = cnt > 0 ? `${d}<span>${cnt}</span>` : `${d}`;
    }

    // Update Replay Scrubber
    if (this.app.mode === 'replay' && this.app.replayPlayer) {
      const tot = this.app.replayPlayer.totalTicks;
      this.elReplaySlider.max = String(tot);
      this.elReplaySlider.value = String(sim.tick);
      this.elReplayTime.textContent = `${fmtTime(sim.tick)} / ${fmtTime(tot)}`;
      this.elReplayPlayBtn.textContent = this.app.paused ? 'Play' : 'Pause';
    }

    // Update Demo / Replay Scoreboard
    if (this.app.mode === 'demo' || this.app.mode === 'replay') {
      let bUnits = 0, rUnits = 0;
      for (let u = 0; u < sim.unitHighWater; u++) {
        if (!sim.uAlive[u]) continue;
        if (sim.uTeam[u] === 0) bUnits++; else rUnits++;
      }
      this.elDemoScore.innerHTML =
        `<div class="sc-team blue"><b>BLUE AI</b><span>M:${sim.minerals[0]} G:${sim.gas[0]}</span><span>Sup:${sim.supplyUsed[0]}/${sim.supplyCap[0]}</span><span>Units:${bUnits}</span><span>Kills:${sim.totalKills[0]}</span></div>` +
        `<div class="sc-vs">VS</div>` +
        `<div class="sc-team red"><b>RED AI</b><span>M:${sim.minerals[1]} G:${sim.gas[1]}</span><span>Sup:${sim.supplyUsed[1]}/${sim.supplyCap[1]}</span><span>Units:${rUnits}</span><span>Kills:${sim.totalKills[1]}</span></div>`;
    }

    // Winner banner
    if (sim.winner >= 0) {
      const txt = sim.winner === 0 ? 'BLUE VICTORY!' : sim.winner === 1 ? 'RED VICTORY!' : 'DRAW';
      this.elWinnerBanner.textContent = `${txt} (${fmtTime(sim.tick)})`;
      this.elWinnerBanner.style.display = 'block';
    } else {
      this.elWinnerBanner.style.display = 'none';
    }

    this._updateSelectionPanel();
  }

  updateStressMetrics(metrics) {
    if (this.app.mode !== 'stress') return;
    this.elStressOverlay.innerHTML =
      `<div class="st-title">500 vs 500 STRESS BENCHMARK</div>` +
      `<div class="st-row"><span>FPS</span><b class="${metrics.fps >= 55 ? 'ok' : 'warn'}">${metrics.fps.toFixed(1)}</b></div>` +
      `<div class="st-row"><span>Sim / tick</span><b>${metrics.simMs.toFixed(2)} ms</b></div>` +
      `<div class="st-row"><span>Render / frame</span><b>${metrics.renderMs.toFixed(2)} ms</b></div>` +
      `<div class="st-row"><span>Active Units</span><b>${metrics.unitCount} (${metrics.blueCount} vs ${metrics.redCount})</b></div>` +
      `<div class="st-row"><span>Renderer</span><b>${metrics.backend}</b></div>` +
      `<button id="btn-stress-reset" class="st-btn">Reset 500 vs 500</button>`;
    const rb = document.getElementById('btn-stress-reset');
    if (rb) rb.onclick = () => this.app.startStress();
  }

  _updateSelectionPanel() {
    const sim = this.app.sim;
    const sel = this.app.input.selection;
    const uIds = Array.from(sel.units);
    const bIds = Array.from(sel.buildings);

    if (uIds.length === 0 && bIds.length === 0) {
      this.elSelTitle.textContent = 'No Selection';
      this.elSelDetails.textContent = 'Drag to select units | Double-click same type | Ctrl+1..9 groups | A: Attack-Move | P: Patrol | H: Hold | Shift: Queue';
      this.elProdQueue.innerHTML = '';
      this._renderCommandCard('none', null);
      return;
    }

    if (uIds.length === 1) {
      const u = uIds[0];
      const def = UNIT_DEFS[sim.uType[u]];
      const tagStr = def.tag === 1 ? 'Light' : 'Armored';
      const bonusStr = def.bonusDmg > 0 ? ` (+${def.bonusDmg} vs ${def.bonusTag === 1 ? 'Light' : 'Armored'})` : '';
      this.elSelTitle.textContent = `${def.name} (${def.koName})`;
      this.elSelDetails.textContent = `HP ${sim.uHp[u]}/${def.maxHp} | Armor ${def.armor} (${tagStr}) | Dmg ${def.dmg}${bonusStr} | Orders: ${sim.uOrderCount[u]}`;
      this.elProdQueue.innerHTML = '';
      this._renderCommandCard(def.isWorker && sim.uTeam[u] === 0 ? 'worker' : sim.uTeam[u] === 0 ? 'combat' : 'enemy', null);
      return;
    }

    if (uIds.length > 1) {
      const counts = new Map();
      let hasWorker = false;
      for (const u of uIds) {
        const ut = sim.uType[u];
        counts.set(ut, (counts.get(ut) || 0) + 1);
        if (ut === U_HARVESTER && sim.uTeam[u] === 0) hasWorker = true;
      }
      const summary = Array.from(counts.entries())
        .map(([ut, c]) => `${UNIT_DEFS[ut].name} x${c}`)
        .join(' · ');
      this.elSelTitle.textContent = `${uIds.length} Units Selected`;
      this.elSelDetails.textContent = summary;
      this.elProdQueue.innerHTML = '';
      this._renderCommandCard(hasWorker ? 'worker' : 'combat', null);
      return;
    }

    // Building(s) selected
    const b = bIds[0];
    const bType = sim.bType[b];
    const bDef = BUILDING_DEFS[bType];
    this.elSelTitle.textContent = bIds.length > 1 ? `${bDef.name} x${bIds.length}` : `${bDef.name} (${bDef.koName})`;
    const status = sim.bBuilt[b] ? `HP ${sim.bHp[b]}/${bDef.maxHp}` : `Building ${Math.floor((sim.bBuildProg[b] / bDef.buildTicks) * 100)}%`;
    this.elSelDetails.textContent = status + (bDef.canTrain.length > 0 ? ' | Right-click to set Rally Point' : '');

    // Render production queue (clickable to cancel!)
    if (sim.bTeam[b] === 0 && sim.bQueueCount[b] > 0) {
      let html = '';
      const base = b * MAX_PROD_QUEUE;
      for (let k = 0; k < sim.bQueueCount[b]; k++) {
        const ut = sim.bQueueType[base + k];
        const pct = k === 0 ? Math.floor((sim.bQueueProg[b] / UNIT_DEFS[ut].buildTicks) * 100) : 0;
        html += `<button class="q-item" data-b="${b}" data-slot="${k}" title="Click to cancel (100% refund)">${UNIT_DEFS[ut].name.slice(0, 4)}${k === 0 ? ` ${pct}%` : ''}</button>`;
      }
      this.elProdQueue.innerHTML = html;
      this.elProdQueue.querySelectorAll('.q-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.app.input.triggerCancelTrain(parseInt(btn.dataset.b, 10), parseInt(btn.dataset.slot, 10));
        });
      });
    } else {
      this.elProdQueue.innerHTML = '';
    }

    this._renderCommandCard(sim.bTeam[b] === 0 ? `b_${bType}` : 'enemy', bDef);
  }

  _renderCommandCard(cardKey, bDef) {
    if (cardKey === this._lastCardKey) return;
    this._lastCardKey = cardKey;
    const el = this.elCmdCard;
    el.innerHTML = '';

    const addBtn = (label, hotkey, sub, onClick) => {
      const btn = document.createElement('button');
      btn.className = 'cmd-btn';
      btn.innerHTML = `<span class="hk">${hotkey}</span><b>${label}</b><small>${sub}</small>`;
      btn.addEventListener('click', onClick);
      el.appendChild(btn);
    };

    if (cardKey === 'combat' || cardKey === 'worker') {
      addBtn('Attack-Move', 'A', 'Engage en route', () => this.app.input.triggerUnitCommand('attack_move'));
      addBtn('Patrol', 'P', 'Loop route', () => this.app.input.triggerUnitCommand('patrol'));
      addBtn('Hold', 'H', 'Hold ground', () => this.app.input.triggerUnitCommand('hold'));
      addBtn('Stop', 'S', 'Clear orders', () => this.app.input.triggerUnitCommand('stop'));
    }

    if (cardKey === 'worker') {
      for (let bt = 0; bt < BUILDING_DEFS.length; bt++) {
        const d = BUILDING_DEFS[bt];
        const cost = d.costG > 0 ? `${d.costM}M ${d.costG}G` : `${d.costM}M`;
        addBtn(d.name.replace('Command ', '').replace('Defense ', '').replace('Flux ', '').replace('Supply ', ''), d.hotkey, cost, () => this.app.input.triggerBuild(bt));
      }
    }

    if (cardKey.startsWith('b_') && bDef && bDef.canTrain.length > 0) {
      for (let i = 0; i < bDef.canTrain.length; i++) {
        const ut = bDef.canTrain[i];
        const ud = UNIT_DEFS[ut];
        const cost = ud.costG > 0 ? `${ud.costM}M ${ud.costG}G` : `${ud.costM}M`;
        addBtn(ud.name, ud.hotkey, cost, () => this.app.input.triggerTrain(ut));
      }
      addBtn('Rally Point', 'Y', 'Right-click map', () => this.app.input.triggerUnitCommand('rally'));
    }
  }
}

exports.HUDController = HUDController;
  };
  __modules["modes/verify.js"] = function(exports) {
// Automated ?verify=1 Verification Suite.
// Renders live progress & final pass/fail results table and sets:
//   window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }
const { Simulation } = __require("sim/sim.js");
const { FairAI } = __require("sim/ai.js");
const { ReplayRecorder, ReplayPlayer } = __require("sim/replay.js");
const { U_TROOPER, U_LANCER, U_PYRO, U_RAILWALKER, U_ARTILLERY,
  CMD_ATTACK_MOVE, UNIT_DEFS, } = __require("sim/constants.js");
const { TILE_FP_SHIFT, FP_ONE, ihypot, tileToFP } = __require("sim/fixed.js");
function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function runVerifyMode(containerEl) {
  window.__verify = { done: false, checks: [] };
  const checks = [];

  containerEl.style.display = 'flex';
  const renderTable = (statusText) => {
    const rows = checks.map((c) => `
      <tr class="${c.pass ? 'pass' : 'fail'}">
        <td>${c.name}</td>
        <td><span class="badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td><code>${c.measured}</code></td>
        <td><code>${c.expected}</code></td>
      </tr>
    `).join('');
    containerEl.innerHTML = `
      <div class="verify-card">
        <div class="verify-hdr">
          <h2>RTS Deterministic Verification Suite (<code>?verify=1</code>)</h2>
          <div class="verify-status">${statusText}</div>
        </div>
        <table class="verify-table">
          <thead>
            <tr><th>Check</th><th>Status</th><th>Measured</th><th>Expected</th></tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="4" style="text-align:center;opacity:0.7">Running checks...</td></tr>'}</tbody>
        </table>
      </div>
    `;
  };

  renderTable('Running 10-minute (12,000 ticks) match #1...');
  await yieldFrame();

  // --- CHECK 1: 10-minute (12,000 ticks) Determinism ---
  const SEED = 4242;
  const TOTAL_TICKS = 12000; // 10 minutes at 20Hz

  async function runFullMatch(seed, record) {
    const sim = new Simulation(seed, 'skirmish');
    sim.setupSkirmish();
    const ai0 = new FairAI(0, seed);
    const ai1 = new FairAI(1, seed);
    const rec = record ? new ReplayRecorder(seed, 'skirmish', 'skirmish') : null;
    const hashes = new Uint32Array(TOTAL_TICKS + 1);
    hashes[0] = sim.computeHash();

    for (let t = 0; t < TOTAL_TICKS; t++) {
      const c0 = ai0.think(sim);
      const c1 = ai1.think(sim);
      for (let i = 0; i < c0.length; i++) {
        if (rec) rec.record(sim.tick, c0[i]);
        sim.applyCommand(c0[i]);
      }
      for (let i = 0; i < c1.length; i++) {
        if (rec) rec.record(sim.tick, c1[i]);
        sim.applyCommand(c1[i]);
      }
      sim.step();
      hashes[t + 1] = sim.computeHash();
      if ((t & 2047) === 2047) {
        renderTable(`Running ${record ? 'match #1' : 'match #2'} (${Math.round((t / TOTAL_TICKS) * 100)}%)...`);
        await yieldFrame();
      }
    }
    if (rec) rec.setTotalTicks(TOTAL_TICKS);
    return { sim, hashes, rec };
  }

  const run1 = await runFullMatch(SEED, true);
  renderTable('Running 10-minute (12,000 ticks) match #2 for bit-exact hash comparison...');
  await yieldFrame();
  const run2 = await runFullMatch(SEED, false);

  let mismatches = 0;
  let firstMismatch = -1;
  for (let t = 0; t <= TOTAL_TICKS; t++) {
    if (run1.hashes[t] !== run2.hashes[t]) {
      mismatches++;
      if (firstMismatch < 0) firstMismatch = t;
    }
  }
  checks.push({
    name: '10-Min Determinism (12,000 ticks, tick-by-tick hash)',
    pass: mismatches === 0,
    measured: `${mismatches} mismatches / ${TOTAL_TICKS} ticks (final 0x${run1.hashes[TOTAL_TICKS].toString(16)})`,
    expected: `0 mismatches across ${TOTAL_TICKS} ticks`,
  });
  renderTable('Testing commands-only Replay midpoint seek...');
  await yieldFrame();

  // --- CHECK 2 & 3: Replay Commands-Only Midpoint Seek Exactness + Latency (<1s) ---
  const jsonStr = run1.rec.toJSON();
  const parsed = ReplayRecorder.fromJSON(jsonStr).toData();
  const commandsOnly = Array.isArray(parsed.commands) && !('snapshots' in parsed) && !('units' in parsed);

  const player = new ReplayPlayer(parsed);
  const tCold0 = performance.now();
  player.seekTo(6000); // 0 -> 5:00 midpoint (cold cache!)
  const coldSeekMs = performance.now() - tCold0;
  const hashMid = player.sim.computeHash();

  const tFwd0 = performance.now();
  player.seekTo(9000);
  const fwdSeekMs = performance.now() - tFwd0;
  const hash9000 = player.sim.computeHash();

  const tWarm0 = performance.now();
  player.seekTo(3000); // jump backward using snapshot cache
  const warmSeekMs = performance.now() - tWarm0;
  const hash3000 = player.sim.computeHash();

  player.seekTo(12000);
  const hashEnd = player.sim.computeHash();

  const allHashesMatch =
    commandsOnly &&
    hashMid === run1.hashes[6000] &&
    hash9000 === run1.hashes[9000] &&
    hash3000 === run1.hashes[3000] &&
    hashEnd === run1.hashes[12000];

  checks.push({
    name: 'Replay Midpoint Seek State Hash Match (commands-only)',
    pass: allHashesMatch,
    measured: `mid 0x${hashMid.toString(16)} == live 0x${run1.hashes[6000].toString(16)} (${parsed.commands.length} cmds, ${(jsonStr.length / 1024).toFixed(1)}KB)`,
    expected: 'Bit-exact hash match at ticks 3000, 6000, 9000, 12000',
  });

  const maxSeekMs = Math.max(coldSeekMs, fwdSeekMs, warmSeekMs);
  checks.push({
    name: 'Replay Timeline Seek Speed (< 1000ms)',
    pass: maxSeekMs < 1000,
    measured: `cold 0->6000: ${coldSeekMs.toFixed(1)}ms | warm 9000->3000: ${warmSeekMs.toFixed(1)}ms`,
    expected: '< 1000ms for any timeline seek',
  });

  renderTable('Running 500-unit narrow bridge crossing test...');
  await yieldFrame();

  // --- CHECK 4 & 5: 500 Units Across Single Narrow Bridge (0 stuck, multi-lane, non-stacked) ---
  const bsim = new Simulation(777, 'bridge_test');
  const ids = bsim.setupBridgeTest(500);
  let maxYRows = 0;
  let sumSpread = 0;
  let spreadSamples = 0;
  let maxSevOverlaps = 0;
  let finishTick = -1;

  for (let t = 1; t <= 2400; t++) {
    bsim.step();
    let east = 0;
    let onBridge = 0;
    let minY = 1e9;
    let maxY = -1e9;
    let yMask = 0;

    for (let i = 0; i < ids.length; i++) {
      const u = ids[i];
      const tx = bsim.uX[u] >> TILE_FP_SHIFT;
      const ty = bsim.uY[u] >> TILE_FP_SHIFT;
      if (tx >= 70) east++;
      if (tx >= 58 && tx <= 69) {
        onBridge++;
        if (bsim.uY[u] < minY) minY = bsim.uY[u];
        if (bsim.uY[u] > maxY) maxY = bsim.uY[u];
        if (ty >= 62 && ty <= 65) yMask |= (1 << (ty - 62));
      }
    }

    // Count distinct bridge Y-lanes occupied
    let rowsUsed = 0;
    for (let b = 0; b < 4; b++) if (yMask & (1 << b)) rowsUsed++;
    if (rowsUsed > maxYRows) maxYRows = rowsUsed;
    if (onBridge >= 10) {
      sumSpread += (maxY - minY) / FP_ONE;
      spreadSamples++;
    }

    if ((t % 60) === 0) {
      let sev = 0;
      for (let i = 0; i < ids.length; i++) {
        const u = ids[i];
        const rA = UNIT_DEFS[bsim.uType[u]].radius;
        for (let j = i + 1; j < ids.length; j++) {
          const v = ids[j];
          const rSum = rA + UNIT_DEFS[bsim.uType[v]].radius;
          const dx = bsim.uX[v] - bsim.uX[u];
          const dy = bsim.uY[v] - bsim.uY[u];
          if (Math.abs(dx) < rSum && Math.abs(dy) < rSum && ihypot(dx, dy) < (rSum >> 1)) {
            sev++;
          }
        }
      }
      if (sev > maxSevOverlaps) maxSevOverlaps = sev;
    }

    if (east === 500) {
      finishTick = t;
      break;
    }
    if ((t & 255) === 255) await yieldFrame();
  }

  let stuck = 0;
  for (let i = 0; i < ids.length; i++) {
    if ((bsim.uX[ids[i]] >> TILE_FP_SHIFT) < 70) stuck++;
  }
  const avgSpread = spreadSamples > 0 ? sumSpread / spreadSamples : 0;

  checks.push({
    name: 'Bridge Crossing: 500 Units Zero Stuck',
    pass: stuck === 0,
    measured: `${stuck} stuck (${500 - stuck}/500 crossed in ${finishTick} ticks / ${(finishTick / 20).toFixed(1)}s)`,
    expected: '0 stuck units (500/500 crossed)',
  });

  checks.push({
    name: 'Bridge Crowd Flow (Multi-Lane & Non-Squished)',
    pass: maxYRows >= 3 && avgSpread >= 70 && maxSevOverlaps <= 10,
    measured: `${maxYRows}/4 lanes active, avg width ${avgSpread.toFixed(1)}px/128px, max severe overlaps ${maxSevOverlaps}/124750 pairs`,
    expected: '>=3/4 lanes, >=70px spread, <=10 severe overlap pairs',
  });

  renderTable('Running unit counter composition reversal check...');
  await yieldFrame();

  // --- CHECK 6: Equal-Cost Unit Counter Reversals ---
  function duel(typeA, countA, typeB, countB) {
    const dsim = new Simulation(101, 'stress_arena', { ignoreSupplyCap: true, enableFog: false });
    const idsA = [], idsB = [];
    for (let i = 0; i < countA; i++) {
      idsA.push(dsim.spawnUnit(0, typeA, tileToFP(52 - ((i / 5) | 0)), tileToFP(60 + (i % 5) * 2)));
    }
    for (let i = 0; i < countB; i++) {
      idsB.push(dsim.spawnUnit(1, typeB, tileToFP(76 + ((i / 5) | 0)), tileToFP(60 + (i % 5) * 2)));
    }
    dsim.applyCommand({ p: 0, type: CMD_ATTACK_MOVE, u: idsA, x: tileToFP(80), y: tileToFP(64) });
    dsim.applyCommand({ p: 1, type: CMD_ATTACK_MOVE, u: idsB, x: tileToFP(48), y: tileToFP(64) });
    for (let t = 0; t < 1400; t++) {
      dsim.step();
      let a = 0, b = 0;
      for (let i = 0; i < idsA.length; i++) if (dsim.uAlive[idsA[i]]) a++;
      for (let i = 0; i < idsB.length; i++) if (dsim.uAlive[idsB[i]]) b++;
      if (a === 0 || b === 0) return a > b;
    }
    return false;
  }

  const duels = [
    ['Trooper>Lancer', duel(U_TROOPER, 20, U_LANCER, 10)],
    ['Pyro>Trooper', duel(U_PYRO, 8, U_TROOPER, 20)],
    ['Rail>Pyro', duel(U_RAILWALKER, 5, U_PYRO, 8)],
    ['Trooper>Rail', duel(U_TROOPER, 20, U_RAILWALKER, 5)],
    ['Lancer>Artillery', duel(U_LANCER, 10, U_ARTILLERY, 4)],
    ['Artillery>Pyro', duel(U_ARTILLERY, 4, U_PYRO, 8)],
  ];
  const passedDuels = duels.filter((d) => d[1]).length;
  checks.push({
    name: 'Unit Counter Reversals (Equal 1000-Resource Armies)',
    pass: passedDuels === duels.length,
    measured: `${passedDuels}/${duels.length} confirmed (${duels.map((d) => `${d[0]}:${d[1] ? 'OK' : 'FAIL'}`).join(', ')})`,
    expected: `${duels.length}/${duels.length} counter matchups flip outcome`,
  });

  const allPass = checks.every((c) => c.pass);
  window.__verify = { done: true, allPass, checks };
  renderTable(allPass ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
}

exports.runVerifyMode = runVerifyMode;
  };
  __modules["main.js"] = function(exports) {
// Main Application Bootstrap: Fixed 20Hz Sim Loop + Render Interpolation + URL Mode Router.
const { Simulation } = __require("sim/sim.js");
const { FairAI } = __require("sim/ai.js");
const { ReplayRecorder, ReplayPlayer } = __require("sim/replay.js");
const { MAP_W, MAP_H, TICK_MS } = __require("sim/constants.js");
const { TILE_PX } = __require("sim/fixed.js");
const { createSpriteAtlas } = __require("render/atlas.js");
const { createTerrainTextures } = __require("render/terrain.js");
const { WebGLRenderer } = __require("render/webgl.js");
const { Canvas2DRenderer } = __require("render/canvas2d.js");
const { TacticalOverlay } = __require("render/overlay.js");
const { ProceduralAudio } = __require("audio/sfx.js");
const { InputController } = __require("ui/input.js");
const { AutoBattleCamera } = __require("ui/autocam.js");
const { HUDController } = __require("ui/hud.js");
const { runVerifyMode } = __require("modes/verify.js");
class RTSApp {
  constructor() {
    this.gameCanvas = document.getElementById('game-canvas');
    this.overlayCanvas = document.getElementById('overlay-canvas');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.verifyContainer = document.getElementById('verify-container');

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cam = { x: 18 * TILE_PX, y: 18 * TILE_PX, zoom: 0.92 };

    this.mode = 'skirmish'; // 'skirmish' | 'demo' | 'stress' | 'bridge' | 'replay' | 'verify'
    this.viewTeam = 0;      // -1 = full vision, 0 = blue fog, 1 = red fog
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;

    this.sim = null;
    this.ais = [null, null];
    this.recorder = null;
    this.replayPlayer = null;
    this.pendingPlayerCmds = [];

    this.atlas = createSpriteAtlas();
    this.terrainTexBundle = null;
    this.renderer = null;
    this.overlay = null;
    this.audio = new ProceduralAudio();
    this.autoCam = new AutoBattleCamera();
    this.input = new InputController(this);
    this.hud = new HUDController(this);

    // Performance metrics (rolling EMA for ?stress=1)
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this.emaSimMs = 0;
    this.emaRenderMs = 0;
    this.emaFrameMs = 16.67;
    this.stressFrames = 0;
    this.stressTicks = 0;
    this.lastStressHudMs = 0;

    this._resize();
    window.addEventListener('resize', () => this._resize());

    // Route URL query parameters (?verify=1, ?stress=1, ?demo=1, ?bridge=1)
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1') {
      this.startVerify();
    } else if (params.get('stress') === '1') {
      this.startStress();
    } else if (params.get('demo') === '1') {
      const s = parseInt(params.get('seed') || '2026', 10) || 2026;
      this.startDemo(s);
    } else if (params.get('bridge') === '1') {
      this.startBridgeSandbox();
    } else {
      const s = parseInt(params.get('seed') || '1337', 10) || 1337;
      this.startSkirmish(s);
    }

    // Expose safe debugging handle
    window.__rts = this;
    requestAnimationFrame((t) => this._loop(t));
  }

  _resize() {
    const vp = document.getElementById('viewport');
    const w = Math.max(320, vp.clientWidth);
    const h = Math.max(240, vp.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.gameCanvas.width = Math.round(w * this.dpr);
    this.gameCanvas.height = Math.round(h * this.dpr);
    this.overlayCanvas.width = Math.round(w * this.dpr);
    this.overlayCanvas.height = Math.round(h * this.dpr);
    this.clampCamera();
  }

  clampCamera() {
    const worldW = MAP_W * TILE_PX;
    const worldH = MAP_H * TILE_PX;
    this.cam.x = Math.max(0, Math.min(worldW, this.cam.x));
    this.cam.y = Math.max(0, Math.min(worldH, this.cam.y));
  }

  _initRenderForSim(sim) {
    this.terrainTexBundle = createTerrainTextures(sim.map);
    if (!this.renderer) {
      try {
        this.renderer = new WebGLRenderer(this.gameCanvas, this.atlas, this.terrainTexBundle.terrainCanvas);
      } catch (_) {
        this.renderer = new Canvas2DRenderer(this.gameCanvas, this.atlas, this.terrainTexBundle.terrainCanvas);
      }
    } else {
      this.renderer.updateTerrainTexture(this.terrainTexBundle.terrainCanvas);
    }
    if (!this.overlay) {
      this.overlay = new TacticalOverlay(this.overlayCanvas, this.minimapCanvas, this.terrainTexBundle.minimapCanvas);
    } else {
      this.overlay.setMinimapTerrain(this.terrainTexBundle.minimapCanvas);
    }
  }

  canControlPlayer() {
    return this.mode === 'skirmish' || this.mode === 'bridge' || this.mode === 'stress';
  }

  issuePlayerCommand(cmd) {
    this.pendingPlayerCmds.push(cmd);
  }

  startSkirmish(seed = 1337) {
    this.verifyContainer.style.display = 'none';
    this.mode = 'skirmish';
    this.viewTeam = 0;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(seed, 'skirmish', { collectEvents: true });
    this.sim.setupSkirmish();
    this.ais = [null, new FairAI(1, seed)];
    this.recorder = new ReplayRecorder(seed, 'skirmish', 'skirmish');
    this._initRenderForSim(this.sim);

    this.cam.x = 18 * TILE_PX;
    this.cam.y = 18 * TILE_PX;
    this.cam.zoom = 0.92;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  startDemo(seed = 2026) {
    this.verifyContainer.style.display = 'none';
    this.mode = 'demo';
    this.viewTeam = -1; // Spectator sees full battle (both AIs strictly obey their own fog!)
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = true;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(seed, 'skirmish', { collectEvents: true });
    this.sim.setupSkirmish();
    this.ais = [new FairAI(0, seed), new FairAI(1, seed)];
    this.recorder = new ReplayRecorder(seed, 'skirmish', 'skirmish');
    this.autoCam = new AutoBattleCamera();
    this._initRenderForSim(this.sim);

    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    this.cam.zoom = 0.65;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  startStress() {
    this.verifyContainer.style.display = 'none';
    this.mode = 'stress';
    this.viewTeam = -1;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(999, 'stress_arena', { collectEvents: true, ignoreSupplyCap: true, enableFog: false });
    this.sim.setupStressBattle();
    this.ais = [null, null];
    this.recorder = new ReplayRecorder(999, 'stress_arena', 'stress');
    this._initRenderForSim(this.sim);

    // Frame camera so ALL 1,000 units (x = 32..96 tiles, y = 46..82 tiles) fit on one screen!
    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    const fitW = this.gameCanvas.width / (72 * TILE_PX);
    const fitH = this.gameCanvas.height / (44 * TILE_PX);
    this.cam.zoom = Math.max(0.38, Math.min(0.85, Math.min(fitW, fitH)));
    this.clampCamera();

    this.emaSimMs = 0;
    this.emaRenderMs = 0;
    this.emaFrameMs = 16.67;
    this.stressFrames = 0;
    this.stressTicks = 0;
    this.hud.onModeChanged();
  }

  startBridgeSandbox() {
    this.verifyContainer.style.display = 'none';
    this.mode = 'bridge';
    this.viewTeam = -1;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = false;
    this.replayPlayer = null;
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.sim = new Simulation(777, 'bridge_test', { collectEvents: true, ignoreSupplyCap: true, enableFog: false });
    const ids = this.sim.setupBridgeTest(500);
    for (let i = 0; i < ids.length; i++) this.input.selection.units.add(ids[i]);
    this.ais = [null, null];
    this.recorder = new ReplayRecorder(777, 'bridge_test', 'bridge_test');
    this._initRenderForSim(this.sim);

    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    this.cam.zoom = 0.52;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  startVerify() {
    this.mode = 'verify';
    this.paused = true;
    if (!this.sim) {
      this.sim = new Simulation(1337, 'skirmish', { collectEvents: false });
      this.sim.setupSkirmish();
      this._initRenderForSim(this.sim);
    }
    this.hud.onModeChanged();
    runVerifyMode(this.verifyContainer);
  }

  exportReplayFile() {
    if (!this.recorder) return;
    this.recorder.setTotalTicks(this.sim.tick);
    const json = this.recorder.toJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rts-replay-seed${this.recorder.seed}-t${this.recorder.totalTicks}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  enterCurrentReplay() {
    if (!this.recorder) return;
    this.recorder.setTotalTicks(this.sim.tick);
    this.loadReplayJSON(this.recorder.toJSON());
  }

  loadReplayJSON(jsonStr) {
    const rec = ReplayRecorder.fromJSON(jsonStr);
    const data = rec.toData();
    this.verifyContainer.style.display = 'none';
    this.mode = 'replay';
    this.viewTeam = -1;
    this.gameSpeed = 1;
    this.paused = false;
    this.autoCamEnabled = true;
    this.ais = [null, null];
    this.pendingPlayerCmds.length = 0;
    this.input.selection.units.clear();
    this.input.selection.buildings.clear();
    this.input.setMode('normal');

    this.replayPlayer = new ReplayPlayer(data, { collectEvents: true });
    this.sim = this.replayPlayer.sim;
    this.recorder = rec;
    this.autoCam = new AutoBattleCamera();
    this._initRenderForSim(this.sim);

    this.cam.x = 64 * TILE_PX;
    this.cam.y = 64 * TILE_PX;
    this.cam.zoom = 0.65;
    this.clampCamera();
    this.hud.onModeChanged();
  }

  seekReplay(targetTick) {
    if (!this.replayPlayer) return 0;
    const t0 = performance.now();
    this.sim = this.replayPlayer.seekTo(targetTick);
    const dt = performance.now() - t0;
    this.input.pruneDeadSelection();
    return dt;
  }

  _stepSimulationTick() {
    const t0 = performance.now();

    if (this.mode === 'replay' && this.replayPlayer) {
      if (this.sim.tick < this.replayPlayer.totalTicks) {
        this.replayPlayer.stepOne();
        this.sim = this.replayPlayer.sim;
      } else {
        this.paused = true;
      }
    } else {
      // Collect player commands for this tick
      if (this.pendingPlayerCmds.length > 0) {
        for (let i = 0; i < this.pendingPlayerCmds.length; i++) {
          const c = this.pendingPlayerCmds[i];
          if (this.recorder) this.recorder.record(this.sim.tick, c);
          this.sim.applyCommand(c);
        }
        this.pendingPlayerCmds.length = 0;
      }

      // Collect AI commands (fair fog-respecting AI!)
      for (let t = 0; t < 2; t++) {
        if (!this.ais[t]) continue;
        const cmds = this.ais[t].think(this.sim);
        for (let i = 0; i < cmds.length; i++) {
          if (this.recorder) this.recorder.record(this.sim.tick, cmds[i]);
          this.sim.applyCommand(cmds[i]);
        }
      }

      this.sim.step();
      if (this.recorder) this.recorder.setTotalTicks(this.sim.tick);
    }

    const simMs = performance.now() - t0;
    this.emaSimMs = this.stressTicks === 0 ? simMs : this.emaSimMs * 0.9 + simMs * 0.1;
    this.stressTicks++;

    if (this.sim.events.length > 0) {
      this.renderer.ingestSimEvents(this.sim.events);
      this.audio.ingestSimEvents(this.sim.events, this.cam, this.gameCanvas.width, this.gameCanvas.height);
      if (this.autoCamEnabled) this.autoCam.ingestEvents(this.sim.events);
    }
    this.input.pruneDeadSelection();
  }

  _loop(now) {
    const rawDtMs = now - this.lastFrameTime;
    this.lastFrameTime = now;
    const clampedDtMs = Math.min(100, Math.max(0, rawDtMs));
    const dtSec = clampedDtMs * 0.001;

    if (this.mode !== 'verify' && this.sim) {
      // Fixed 20Hz simulation accumulator
      if (!this.paused) {
        this.accumulator += clampedDtMs * this.gameSpeed;
        let maxSteps = this.gameSpeed >= 4 ? 8 : 4;
        while (this.accumulator >= TICK_MS && maxSteps > 0) {
          this._stepSimulationTick();
          this.accumulator -= TICK_MS;
          maxSteps--;
        }
        if (this.accumulator > TICK_MS * 2) this.accumulator = 0;
      }

      const alpha = this.paused ? 1 : Math.max(0, Math.min(1, this.accumulator / TICK_MS));

      // Camera & cosmetic updates
      this.input.stepCamera(dtSec);
      if (this.autoCamEnabled && !this.paused) {
        this.autoCam.update(this.sim, this.cam, dtSec);
        this.clampCamera();
      }
      this.renderer.stepParticles(dtSec);
      this.overlay.step(dtSec);

      // Render frame & measure render ms
      const rt0 = performance.now();
      this.renderer.render(this.sim, this.cam, alpha, this.input.selection, this.viewTeam);
      this.overlay.renderOverlay(this.sim, this.cam, this.input.stateForOverlay, this.input.selection, this.viewTeam);
      this.overlay.renderMinimap(this.sim, this.cam, this.gameCanvas.width, this.gameCanvas.height, this.viewTeam);
      const renderMs = performance.now() - rt0;

      this.emaRenderMs = this.stressFrames === 0 ? renderMs : this.emaRenderMs * 0.9 + renderMs * 0.1;
      if (rawDtMs > 0 && rawDtMs < 200) {
        this.emaFrameMs = this.stressFrames === 0 ? rawDtMs : this.emaFrameMs * 0.9 + rawDtMs * 0.1;
      }
      this.stressFrames++;

      if (this.mode === 'stress') {
        let blue = 0, red = 0;
        for (let u = 0; u < this.sim.unitHighWater; u++) {
          if (!this.sim.uAlive[u]) continue;
          if (this.sim.uTeam[u] === 0) blue++; else red++;
        }
        const metrics = {
          fps: this.emaFrameMs > 0 ? 1000 / this.emaFrameMs : 60,
          simMs: this.emaSimMs,
          renderMs: this.emaRenderMs,
          unitCount: blue + red,
          blueCount: blue,
          redCount: red,
          backend: this.renderer.backend,
          ticks: this.stressTicks,
          frames: this.stressFrames,
        };
        window.__stressMetrics = metrics;
        if (now - this.lastStressHudMs > 120) {
          this.lastStressHudMs = now;
          this.hud.updateStressMetrics(metrics);
        }
      }

      this.hud.update(now);
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new RTSApp();
});

exports.RTSApp = RTSApp;
  };

  __require('main.js');
})();
