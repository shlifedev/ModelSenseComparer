/* Built by out/build.mjs — zero external dependencies, file:// compatible */
(function() {
  'use strict';
  const __mods = Object.create(null);
  const __cache = Object.create(null);
  function __req(id) {
    if (__cache[id]) return __cache[id].exports;
    const fn = __mods[id];
    if (!fn) throw new Error('Missing module: ' + id);
    const mod = { exports: {} };
    __cache[id] = mod;
    fn(mod.exports, __req);
    return mod.exports;
  }
  __mods['sim/fp.js'] = function(__exp, __req) {
// Fixed-point integer math (Q10: 1024 = 1 tile).
// Zero floating point, zero Math.sin/cos/atan/sqrt/random, zero wall-clock calls.
const FP = 1024;
const FP_SHIFT = 10;
const FP_HALF = 512;
const SIN_LUT = new Int16Array([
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
const COS_LUT = new Int16Array([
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
function iabs(a) {
  return a < 0 ? -a : a;
}
function imin(a, b) {
  return a < b ? a : b;
}
function imax(a, b) {
  return a > b ? a : b;
}
function iclamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

// Truncated integer division for safe signed integers.
function idiv(a, b) {
  return (a / b) | 0;
}
function fpMul(a, b) {
  return Math.imul(a, b) >> FP_SHIFT;
}

// Exact integer floor(sqrt(n)) for non-negative integers up to 2^50 (safe integer arithmetic only).
function isqrt(n) {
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
function ihypot(dx, dy) {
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
function distSqCoarse(dx, dy) {
  const sx = dx >> 4;
  const sy = dy >> 4;
  return Math.imul(sx, sx) + Math.imul(sy, sy);
}

// Exact squared distance (safe integer up to 2^52)
function distSqExact(dx, dy) {
  return dx * dx + dy * dy;
}

// Returns binary angle 0..255 (0=+X, 64=+Y, 128=-X, 192=-Y) using pure integer math.
function atan2Int(dy, dx) {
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
function angleDiff(a, b) {
  let d = (b - a) & 255;
  if (d >= 128) d -= 256;
  return d;
}
function sinInt(ang) {
  return SIN_LUT[ang & 255];
}
function cosInt(ang) {
  return COS_LUT[ang & 255];
}

// Deterministic 32-bit PRNG (xorshift32), stored as unsigned/signed int32.
class DetRng {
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
class Hash64 {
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

__exp.iabs = iabs;
__exp.imin = imin;
__exp.imax = imax;
__exp.iclamp = iclamp;
__exp.idiv = idiv;
__exp.fpMul = fpMul;
__exp.isqrt = isqrt;
__exp.ihypot = ihypot;
__exp.distSqCoarse = distSqCoarse;
__exp.distSqExact = distSqExact;
__exp.atan2Int = atan2Int;
__exp.angleDiff = angleDiff;
__exp.sinInt = sinInt;
__exp.cosInt = cosInt;
__exp.DetRng = DetRng;
__exp.Hash64 = Hash64;
__exp.FP = FP;
__exp.FP_SHIFT = FP_SHIFT;
__exp.FP_HALF = FP_HALF;
__exp.SIN_LUT = SIN_LUT;
__exp.COS_LUT = COS_LUT;
  };
  __mods['sim/defs.js'] = function(__exp, __req) {
// Game definitions & pure integer constants for IRON FRONT RTS.
const { FP } = __req('sim/fp.js');
const TICK_HZ = 20;
const TICK_MS = 50; // 1000 / 20
const SNAPSHOT_INTERVAL = 200; // 10s game time per checkpoint
const MAP_W = 128;
const MAP_H = 128;
const MAP_TILES = MAP_W * MAP_H;
const WORLD_W = MAP_W * FP; // 131072
const WORLD_H = MAP_H * FP;
const MAX_UNITS = 1200;
const MAX_BUILDINGS = 256;
const MAX_RESOURCES = 256;
const MAX_PROJECTILES = 1024;
const MAX_QUEUE = 5;
const MAX_ORDERS = 8;

// Teams
const TEAM_COUNT = 2;
const TEAM_BLUE = 0;
const TEAM_RED = 1;

// Tile elevation & terrain types (stored as Uint8Array)
const ELE_WATER = 0;   // River / chasm (impassable)
const ELE_LOW = 1;     // Low ground
const ELE_HIGH = 2;    // High ground plateau
const TILE_GRASS = 0;
const TILE_WATER = 1;
const TILE_CLIFF = 2;
const TILE_RAMP = 3;
const TILE_BRIDGE = 4;
const TILE_HIGH = 5;

// Fog states per team (stored as Uint8Array)
const FOG_UNEXPLORED = 0;
const FOG_SHROUD = 1;
const FOG_VISIBLE = 2;

// Armor classes
const ARMOR_LIGHT = 0;
const ARMOR_ARMORED = 1;
const ARMOR_STRUCTURE = 2;

// Resource types
const RES_MINERAL = 0;
const RES_GAS = 1;

// Unit IDs
const U_WORKER = 0;
const U_RIFLE = 1;
const U_RANGER = 2;
const U_VANGUARD = 3;
const U_TANK = 4;
const U_ARTILLERY = 5;
const UNIT_TYPE_COUNT = 6;

// Building IDs
const B_CC = 0;
const B_DEPOT = 1;
const B_REFINERY = 2;
const B_BARRACKS = 3;
const B_FACTORY = 4;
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
const ORD_RETURN = 7;
const ORD_BUILD = 8;
const ORD_REPAIR = 9;
const ORD_STOP = 10;

// Command types (stored in replay command log)
const CMD_MOVE = 1;
const CMD_ATTACK_MOVE = 2;
const CMD_ATTACK_UNIT = 3;
const CMD_ATTACK_BLDG = 4;
const CMD_PATROL = 5;
const CMD_HOLD = 6;
const CMD_STOP = 7;
const CMD_HARVEST = 8;
const CMD_BUILD = 9;
const CMD_REPAIR = 10;
const CMD_TRAIN = 11;
const CMD_CANCEL_QUEUE = 12;
const CMD_RALLY = 13;

// Projectile types
const PROJ_BULLET = 0;
const PROJ_RAIL = 1;
const PROJ_AUTO = 2;
const PROJ_SHELL = 3;
const PROJ_MORTAR = 4;
const PROJ_TURRET = 5;

// Units: all distances in FP (1024 = 1 tile), speeds in FP per 50ms tick.
// (1 tile/sec = 1024/20 ≈ 51 FP/tick)
const UNIT_DEFS = [
  {
    id: U_WORKER,
    key: 'worker',
    name: '일꾼',
    short: '일꾼',
    hotkey: 'W',
    minerals: 50,
    gas: 0,
    supply: 1,
    buildTicks: 110, // 5.5s
    hp: 60,
    armor: 0,
    armorClass: ARMOR_LIGHT,
    radius: 300,
    speed: 174, // ~3.4 t/s
    sight: 7,
    range: 1150, // ~1.12t
    minRange: 0,
    aggro: 0, // workers don't auto-chase far
    dmg: 5,
    bonusLight: 0,
    bonusArmored: 0,
    bonusStruct: 0,
    splash: 0,
    cooldown: 16,
    projType: PROJ_BULLET,
    projSpeed: 1800,
    turnRate: 24,
    isWorker: 1,
    role: '자원 채취 · 건설 · 수리',
  },
  {
    id: U_RIFLE,
    key: 'rifle',
    name: '보병',
    short: '보병',
    hotkey: 'Q',
    minerals: 50,
    gas: 0,
    supply: 1,
    buildTicks: 80, // 4s
    hp: 62,
    armor: 0,
    armorClass: ARMOR_LIGHT,
    radius: 260,
    speed: 176, // ~3.44 t/s
    sight: 8,
    range: 5200, // 5.1t
    minRange: 0,
    aggro: 7400,
    dmg: 8,
    bonusLight: 1,
    bonusArmored: 0,
    bonusStruct: 0,
    splash: 0,
    cooldown: 11,
    projType: PROJ_BULLET,
    projSpeed: 2200,
    turnRate: 28,
    isWorker: 0,
    role: '대전차병 · 근접 자주포에 강함',
  },
  {
    id: U_RANGER,
    key: 'ranger',
    name: '대전차병',
    short: '대전차',
    hotkey: 'E',
    minerals: 50,
    gas: 20,
    supply: 1,
    buildTicks: 110, // 5.5s
    hp: 90,
    armor: 0,
    armorClass: ARMOR_LIGHT,
    radius: 300,
    speed: 164, // ~3.2 t/s
    sight: 9,
    range: 8000, // 7.8t (outranges Tank!)
    minRange: 0,
    aggro: 9400,
    dmg: 8,
    bonusLight: 0,
    bonusArmored: 30, // 38 vs Armored!
    bonusStruct: 8,
    splash: 0,
    cooldown: 16,
    projType: PROJ_RAIL,
    projSpeed: 3200,
    turnRate: 24,
    isWorker: 0,
    role: '중장갑 · 전차 · 포탑 특효',
  },
  {
    id: U_VANGUARD,
    key: 'vanguard',
    name: '돌격기',
    short: '돌격기',
    hotkey: 'V',
    minerals: 70,
    gas: 20,
    supply: 2,
    buildTicks: 140, // 7s
    hp: 138,
    armor: 2,
    armorClass: ARMOR_ARMORED,
    radius: 370,
    speed: 266, // ~5.2 t/s
    sight: 9,
    range: 4600, // 4.5t
    minRange: 0,
    aggro: 7400,
    dmg: 8,
    bonusLight: 9, // 17 vs Light!
    bonusArmored: 0,
    bonusStruct: 0,
    splash: 0,
    cooldown: 10,
    projType: PROJ_AUTO,
    projSpeed: 2400,
    turnRate: 20,
    isWorker: 0,
    role: '고속 기동 · 경장갑 · 자주포 견제',
  },
  {
    id: U_TANK,
    key: 'tank',
    name: '중전차',
    short: '중전차',
    hotkey: 'T',
    minerals: 110,
    gas: 60,
    supply: 3,
    buildTicks: 150, // 7.5s
    hp: 215,
    armor: 3,
    armorClass: ARMOR_ARMORED,
    radius: 440,
    speed: 132, // ~2.58 t/s
    sight: 10,
    range: 7000, // 6.8t (slightly shorter than Ranger)
    minRange: 0,
    aggro: 8600,
    dmg: 22,
    bonusLight: 14, // 36 vs Light!
    bonusArmored: 0,
    bonusStruct: 8,
    splash: 1200, // ~1.17t splash
    cooldown: 32,
    projType: PROJ_SHELL,
    projSpeed: 1850,
    turnRate: 12,
    isWorker: 0,
    role: '범위 포격 · 보병 밀집 진형 학살',
  },
  {
    id: U_ARTILLERY,
    key: 'artillery',
    name: '자주포',
    short: '자주포',
    hotkey: 'G',
    minerals: 90,
    gas: 70,
    supply: 3,
    buildTicks: 220, // 11s
    hp: 108,
    armor: 0,
    armorClass: ARMOR_LIGHT,
    radius: 420,
    speed: 108, // ~2.1 t/s
    sight: 10,
    range: 12400, // 12.1t
    minRange: 3400, // 3.3t blind spot
    aggro: 13200,
    dmg: 32,
    bonusLight: 0,
    bonusArmored: 28, // 60 vs Armored!
    bonusStruct: 34, // 66 vs Structure!
    splash: 2150, // ~2.1t splash
    cooldown: 46,
    projType: PROJ_MORTAR,
    projSpeed: 540, // ballistic arc
    turnRate: 10,
    isWorker: 0,
    role: '초장거리 곡사 · 중전차 · 건물 파괴',
  },
];

// Buildings
const BUILDING_DEFS = [
  {
    id: B_CC,
    key: 'cc',
    name: '사령부',
    short: '사령부',
    hotkey: 'C',
    minerals: 320,
    gas: 0,
    w: 3,
    h: 3,
    hp: 1200,
    armor: 2,
    sight: 11,
    buildTicks: 340, // 17s
    supply: 14,
    req: -1,
    trains: [U_WORKER],
    onGeyser: 0,
    isDropoff: 1,
    range: 0,
    dmg: 0,
    bonusArmored: 0,
    cooldown: 0,
    role: '자원 반입 · 보급 +14 · 일꾼 생산',
  },
  {
    id: B_DEPOT,
    key: 'depot',
    name: '보급고',
    short: '보급고',
    hotkey: 'D',
    minerals: 100,
    gas: 0,
    w: 2,
    h: 2,
    hp: 360,
    armor: 1,
    sight: 7,
    buildTicks: 140, // 7s
    supply: 10,
    req: -1,
    trains: [],
    onGeyser: 0,
    isDropoff: 0,
    range: 0,
    dmg: 0,
    bonusArmored: 0,
    cooldown: 0,
    role: '최대 보급 +10',
  },
  {
    id: B_REFINERY,
    key: 'refinery',
    name: '정제소',
    short: '정제소',
    hotkey: 'R',
    minerals: 75,
    gas: 0,
    w: 2,
    h: 2,
    hp: 460,
    armor: 1,
    sight: 7,
    buildTicks: 140, // 7s
    supply: 0,
    req: -1,
    trains: [],
    onGeyser: 1,
    isDropoff: 1,
    range: 0,
    dmg: 0,
    bonusArmored: 0,
    cooldown: 0,
    role: '가스 간헐천 위에 건설 · 가스 채취',
  },
  {
    id: B_BARRACKS,
    key: 'barracks',
    name: '병영',
    short: '병영',
    hotkey: 'B',
    minerals: 150,
    gas: 0,
    w: 3,
    h: 2,
    hp: 720,
    armor: 1,
    sight: 9,
    buildTicks: 200, // 10s
    supply: 0,
    req: -1,
    trains: [U_RIFLE, U_RANGER],
    onGeyser: 0,
    isDropoff: 0,
    range: 0,
    dmg: 0,
    bonusArmored: 0,
    cooldown: 0,
    role: '보병 · 대전차병 생산',
  },
  {
    id: B_FACTORY,
    key: 'factory',
    name: '군수공장',
    short: '공장',
    hotkey: 'F',
    minerals: 170,
    gas: 80,
    w: 3,
    h: 3,
    hp: 920,
    armor: 2,
    sight: 9,
    buildTicks: 260, // 13s
    supply: 0,
    req: B_BARRACKS,
    trains: [U_VANGUARD, U_TANK, U_ARTILLERY],
    onGeyser: 0,
    isDropoff: 0,
    range: 0,
    dmg: 0,
    bonusArmored: 0,
    cooldown: 0,
    role: '돌격기 · 중전차 · 자주포 생산 (병영 필요)',
  },
  {
    id: B_TURRET,
    key: 'turret',
    name: '방어포탑',
    short: '포탑',
    hotkey: 'T',
    minerals: 120,
    gas: 0,
    w: 2,
    h: 2,
    hp: 460,
    armor: 2,
    sight: 10,
    buildTicks: 160, // 8s
    supply: 0,
    req: B_BARRACKS,
    trains: [],
    onGeyser: 0,
    isDropoff: 0,
    range: 7800, // 7.6t
    dmg: 16,
    bonusArmored: 10,
    cooldown: 16,
    role: '자동 방어 포탑 (병영 필요)',
  },
];

// Economy constants (integer only)
const START_MINERALS = 320;
const START_GAS = 80;
const MAX_SUPPLY = 200;
const HARVEST_MINERAL_AMOUNT = 14;
const HARVEST_GAS_AMOUNT = 12;
const HARVEST_MINERAL_TICKS = 24; // 1.2s
const HARVEST_GAS_TICKS = 22;     // 1.1s
const HIGH_GROUND_MISS_PCT = 30;  // 30% miss chance shooting low -> high
const REPAIR_TICKS_PER_HP = 1;
const WORKER_BUILD_RATE = 1;

// Resource value weight (scaled x2 to stay integer: 2M + 3G)
function unitCostValue2(type) {
  const d = UNIT_DEFS[type];
  return d.minerals * 2 + d.gas * 3;
}

__exp.unitCostValue2 = unitCostValue2;
__exp.TICK_HZ = TICK_HZ;
__exp.TICK_MS = TICK_MS;
__exp.SNAPSHOT_INTERVAL = SNAPSHOT_INTERVAL;
__exp.MAP_W = MAP_W;
__exp.MAP_H = MAP_H;
__exp.MAP_TILES = MAP_TILES;
__exp.WORLD_W = WORLD_W;
__exp.WORLD_H = WORLD_H;
__exp.MAX_UNITS = MAX_UNITS;
__exp.MAX_BUILDINGS = MAX_BUILDINGS;
__exp.MAX_RESOURCES = MAX_RESOURCES;
__exp.MAX_PROJECTILES = MAX_PROJECTILES;
__exp.MAX_QUEUE = MAX_QUEUE;
__exp.MAX_ORDERS = MAX_ORDERS;
__exp.TEAM_COUNT = TEAM_COUNT;
__exp.TEAM_BLUE = TEAM_BLUE;
__exp.TEAM_RED = TEAM_RED;
__exp.ELE_WATER = ELE_WATER;
__exp.ELE_LOW = ELE_LOW;
__exp.ELE_HIGH = ELE_HIGH;
__exp.TILE_GRASS = TILE_GRASS;
__exp.TILE_WATER = TILE_WATER;
__exp.TILE_CLIFF = TILE_CLIFF;
__exp.TILE_RAMP = TILE_RAMP;
__exp.TILE_BRIDGE = TILE_BRIDGE;
__exp.TILE_HIGH = TILE_HIGH;
__exp.FOG_UNEXPLORED = FOG_UNEXPLORED;
__exp.FOG_SHROUD = FOG_SHROUD;
__exp.FOG_VISIBLE = FOG_VISIBLE;
__exp.ARMOR_LIGHT = ARMOR_LIGHT;
__exp.ARMOR_ARMORED = ARMOR_ARMORED;
__exp.ARMOR_STRUCTURE = ARMOR_STRUCTURE;
__exp.RES_MINERAL = RES_MINERAL;
__exp.RES_GAS = RES_GAS;
__exp.U_WORKER = U_WORKER;
__exp.U_RIFLE = U_RIFLE;
__exp.U_RANGER = U_RANGER;
__exp.U_VANGUARD = U_VANGUARD;
__exp.U_TANK = U_TANK;
__exp.U_ARTILLERY = U_ARTILLERY;
__exp.UNIT_TYPE_COUNT = UNIT_TYPE_COUNT;
__exp.B_CC = B_CC;
__exp.B_DEPOT = B_DEPOT;
__exp.B_REFINERY = B_REFINERY;
__exp.B_BARRACKS = B_BARRACKS;
__exp.B_FACTORY = B_FACTORY;
__exp.B_TURRET = B_TURRET;
__exp.BUILDING_TYPE_COUNT = BUILDING_TYPE_COUNT;
__exp.ORD_NONE = ORD_NONE;
__exp.ORD_MOVE = ORD_MOVE;
__exp.ORD_ATTACK_MOVE = ORD_ATTACK_MOVE;
__exp.ORD_ATTACK_TARGET = ORD_ATTACK_TARGET;
__exp.ORD_PATROL = ORD_PATROL;
__exp.ORD_HOLD = ORD_HOLD;
__exp.ORD_HARVEST = ORD_HARVEST;
__exp.ORD_RETURN = ORD_RETURN;
__exp.ORD_BUILD = ORD_BUILD;
__exp.ORD_REPAIR = ORD_REPAIR;
__exp.ORD_STOP = ORD_STOP;
__exp.CMD_MOVE = CMD_MOVE;
__exp.CMD_ATTACK_MOVE = CMD_ATTACK_MOVE;
__exp.CMD_ATTACK_UNIT = CMD_ATTACK_UNIT;
__exp.CMD_ATTACK_BLDG = CMD_ATTACK_BLDG;
__exp.CMD_PATROL = CMD_PATROL;
__exp.CMD_HOLD = CMD_HOLD;
__exp.CMD_STOP = CMD_STOP;
__exp.CMD_HARVEST = CMD_HARVEST;
__exp.CMD_BUILD = CMD_BUILD;
__exp.CMD_REPAIR = CMD_REPAIR;
__exp.CMD_TRAIN = CMD_TRAIN;
__exp.CMD_CANCEL_QUEUE = CMD_CANCEL_QUEUE;
__exp.CMD_RALLY = CMD_RALLY;
__exp.PROJ_BULLET = PROJ_BULLET;
__exp.PROJ_RAIL = PROJ_RAIL;
__exp.PROJ_AUTO = PROJ_AUTO;
__exp.PROJ_SHELL = PROJ_SHELL;
__exp.PROJ_MORTAR = PROJ_MORTAR;
__exp.PROJ_TURRET = PROJ_TURRET;
__exp.UNIT_DEFS = UNIT_DEFS;
__exp.BUILDING_DEFS = BUILDING_DEFS;
__exp.START_MINERALS = START_MINERALS;
__exp.START_GAS = START_GAS;
__exp.MAX_SUPPLY = MAX_SUPPLY;
__exp.HARVEST_MINERAL_AMOUNT = HARVEST_MINERAL_AMOUNT;
__exp.HARVEST_GAS_AMOUNT = HARVEST_GAS_AMOUNT;
__exp.HARVEST_MINERAL_TICKS = HARVEST_MINERAL_TICKS;
__exp.HARVEST_GAS_TICKS = HARVEST_GAS_TICKS;
__exp.HIGH_GROUND_MISS_PCT = HIGH_GROUND_MISS_PCT;
__exp.REPAIR_TICKS_PER_HP = REPAIR_TICKS_PER_HP;
__exp.WORKER_BUILD_RATE = WORKER_BUILD_RATE;
  };
  __mods['sim/map.js'] = function(__exp, __req) {
// Deterministic symmetric map generators (integer only).
const { MAP_W, MAP_H, MAP_TILES, ELE_WATER, ELE_LOW, ELE_HIGH, TILE_GRASS, TILE_WATER, TILE_CLIFF, TILE_RAMP, TILE_BRIDGE, TILE_HIGH, RES_MINERAL, RES_GAS } = __req('sim/defs.js');
function createEmptyMap(id, name) {
  return {
    id,
    name,
    w: MAP_W,
    h: MAP_H,
    tileType: new Uint8Array(MAP_TILES),
    elevation: new Uint8Array(MAP_TILES),
    walkable: new Uint8Array(MAP_TILES),
    buildable: new Uint8Array(MAP_TILES),
    decor: new Uint8Array(MAP_TILES), // deterministic visual variation hash
    resources: [], // { type, tx, ty, amount }
    spawns: [
      { tx: 18, ty: 102 }, // Blue CC top-left tile
      { tx: 107, ty: 23 }, // Red CC top-left tile
    ],
    bridges: [], // { x0, y0, x1, y1 } inclusive
  };
}

function setTile(m, x, y, type, ele, walk, build) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
  const i = y * MAP_W + x;
  m.tileType[i] = type;
  m.elevation[i] = ele;
  m.walkable[i] = walk;
  m.buildable[i] = build;
}

function fillRect(m, x0, y0, x1, y1, type, ele, walk, build) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      setTile(m, x, y, type, ele, walk, build);
    }
  }
}

function hashTile(x, y, salt) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & 255;
}

// Mark cliff rim tiles where HIGH borders LOW/WATER without a ramp.
function finalizeCliffsAndDecor(m, salt) {
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const i = y * MAP_W + x;
      m.decor[i] = hashTile(x, y, salt);
      if (m.tileType[i] === TILE_HIGH) {
        let onEdge = false;
        for (let dy = -1; dy <= 1 && !onEdge; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            const ni = ny * MAP_W + nx;
            if (m.elevation[ni] < ELE_HIGH && m.tileType[ni] !== TILE_RAMP) {
              onEdge = true;
              break;
            }
          }
        }
        if (onEdge) {
          m.tileType[i] = TILE_CLIFF;
          m.walkable[i] = 0;
          m.buildable[i] = 0;
        }
      }
    }
  }
  // Keep border 1 tile unwalkable for safety
  for (let x = 0; x < MAP_W; x++) {
    m.walkable[x] = 0;
    m.buildable[x] = 0;
    m.walkable[(MAP_H - 1) * MAP_W + x] = 0;
    m.buildable[(MAP_H - 1) * MAP_W + x] = 0;
  }
  for (let y = 0; y < MAP_H; y++) {
    m.walkable[y * MAP_W] = 0;
    m.buildable[y * MAP_W] = 0;
    m.walkable[y * MAP_W + MAP_W - 1] = 0;
    m.buildable[y * MAP_W + MAP_W - 1] = 0;
  }
}

function addSymmetricResource(m, type, tx, ty, amount) {
  m.resources.push({ type, tx, ty, amount });
  // Point symmetry across (64, 64) taking 2x2 footprint for gas and 1x1 for mineral
  const size = type === RES_GAS ? 2 : 1;
  const stx = MAP_W - size - tx;
  const sty = MAP_H - size - ty;
  if (stx !== tx || sty !== ty) {
    m.resources.push({ type, tx: stx, ty: sty, amount });
  }
}

// Mark resource tile footprints as unbuildable (minerals also unwalkable).
function applyResourceFootprints(m) {
  for (let i = 0; i < m.resources.length; i++) {
    const r = m.resources[i];
    if (r.type === RES_MINERAL) {
      setTile(m, r.tx, r.ty, m.tileType[r.ty * MAP_W + r.tx], m.elevation[r.ty * MAP_W + r.tx], 0, 0);
    } else {
      // Gas geyser occupies 2x2 unwalkable until refinery built (refinery allowed on geyser!)
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const x = r.tx + dx;
          const y = r.ty + dy;
          const idx = y * MAP_W + x;
          m.walkable[idx] = 0;
          m.buildable[idx] = 0;
        }
      }
    }
  }
}

// Main symmetric duel map: Twin Peaks & Central Narrow Bridge.
function buildTwinPeaksMap() {
  const m = createEmptyMap('twin_peaks', '쌍봉 협곡');
  m.tileType.fill(TILE_GRASS);
  m.elevation.fill(ELE_LOW);
  m.walkable.fill(1);
  m.buildable.fill(1);

  // Subtle decorative central river running vertically with symmetric gentle curve.
  for (let y = 0; y < MAP_H; y++) {
    // Symmetric curve: around center (y=64) river sits cleanly at x=59..68.
    let offset = 0;
    if (y < 48) {
      offset = -((48 - y) / 6) | 0; // curves slightly left toward top
    } else if (y > 79) {
      offset = ((y - 79) / 6) | 0; // curves slightly right toward bottom
    }
    const rx0 = 59 + offset;
    const rx1 = 68 + offset;
    for (let x = rx0; x <= rx1; x++) {
      setTile(m, x, y, TILE_WATER, ELE_WATER, 0, 0);
    }
  }

  // Three symmetric crossings:
  // 1) Central narrow steel bridge (4 tiles wide: y=62..65, x=57..70)
  fillRect(m, 57, 62, 70, 65, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 57, y0: 62, x1: 70, y1: 65 });

  // 2) North flank bridge (4 tiles wide: y=20..23)
  // At y=20..23 offset is approx -4..-5, so river is ~54..64; span generously 51..67
  fillRect(m, 51, 20, 67, 23, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 51, y0: 20, x1: 67, y1: 23 });

  // 3) South flank bridge (symmetric to north: y=104..107)
  fillRect(m, 60, 104, 76, 107, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 60, y0: 104, x1: 76, y1: 107 });

  // High ground main plateaus (Blue SW, Red NE - exact point symmetry)
  fillRect(m, 6, 88, 34, 121, TILE_HIGH, ELE_HIGH, 1, 1);
  fillRect(m, 93, 6, 121, 39, TILE_HIGH, ELE_HIGH, 1, 1);

  // Ramps for Blue main plateau:
  // East ramp toward natural expansion (y=102..106, x=32..36)
  fillRect(m, 32, 102, 36, 106, TILE_RAMP, ELE_LOW, 1, 0);
  // North ramp toward center / flank (x=18..22, y=86..90)
  fillRect(m, 18, 86, 22, 90, TILE_RAMP, ELE_LOW, 1, 0);

  // Symmetric ramps for Red main plateau:
  // West ramp (127-36..127-32 = 91..95, 127-106..127-102 = 21..25)
  fillRect(m, 91, 21, 95, 25, TILE_RAMP, ELE_LOW, 1, 0);
  // South ramp (127-22..127-18 = 105..109, 127-90..127-86 = 37..41)
  fillRect(m, 105, 37, 109, 41, TILE_RAMP, ELE_LOW, 1, 0);

  // Tactical High-Ground Watch Ridges overlooking central bridge (symmetric!)
  fillRect(m, 44, 52, 53, 60, TILE_HIGH, ELE_HIGH, 1, 1);
  fillRect(m, 41, 54, 45, 58, TILE_RAMP, ELE_LOW, 1, 0); // West ramp onto Blue ridge

  fillRect(m, 74, 67, 83, 75, TILE_HIGH, ELE_HIGH, 1, 1);
  fillRect(m, 82, 69, 86, 73, TILE_RAMP, ELE_LOW, 1, 0); // East ramp onto Red ridge

  // Subtle rock outcrops framing sides (symmetric)
  fillRect(m, 38, 28, 43, 33, TILE_HIGH, ELE_HIGH, 0, 0);
  fillRect(m, 84, 94, 89, 99, TILE_HIGH, ELE_HIGH, 0, 0);

  // Spawns: Blue CC (19, 103), Red CC (106, 22)
  m.spawns = [
    { tx: 19, ty: 103 },
    { tx: 106, ty: 22 },
  ];

  // Main base minerals (SW Blue, symmetric NE Red) - 7 patches + 2 geysers
  const blueMinerals = [
    [10, 96], [10, 98], [10, 100], [10, 102], [11, 104], [12, 106], [14, 108],
  ];
  for (let i = 0; i < blueMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, blueMinerals[i][0], blueMinerals[i][1], 1800);
  }
  addSymmetricResource(m, RES_GAS, 16, 112, 2600);
  addSymmetricResource(m, RES_GAS, 14, 92, 2600);

  // Natural expansion (outside main ramp, near y=104, x=44)
  const natMinerals = [
    [41, 113], [43, 114], [45, 114], [47, 114], [49, 113], [51, 112],
  ];
  for (let i = 0; i < natMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, natMinerals[i][0], natMinerals[i][1], 1600);
  }
  addSymmetricResource(m, RES_GAS, 52, 106, 2400);

  // Third expansion (NW corner for Blue / SE corner for Red)
  const thirdMinerals = [
    [12, 22], [12, 24], [12, 26], [13, 28], [15, 30], [17, 31],
  ];
  for (let i = 0; i < thirdMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, thirdMinerals[i][0], thirdMinerals[i][1], 1600);
  }
  addSymmetricResource(m, RES_GAS, 19, 17, 2400);

  // Mid contested pocket (near watch terrace)
  const midMinerals = [
    [43, 76], [45, 77], [47, 78], [49, 78],
  ];
  for (let i = 0; i < midMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, midMinerals[i][0], midMinerals[i][1], 2000);
  }
  addSymmetricResource(m, RES_GAS, 50, 72, 2800);

  finalizeCliffsAndDecor(m, 1337);
  applyResourceFootprints(m);
  return m;
}

// Single narrow bridge test map (for 500-unit bridge crossing verification).
function buildBridgeTestMap() {
  const m = createEmptyMap('bridge_test', '단일 협교 검증장');
  m.tileType.fill(TILE_GRASS);
  m.elevation.fill(ELE_LOW);
  m.walkable.fill(1);
  m.buildable.fill(1);

  // Wide river dividing the entire map cleanly from top to bottom
  fillRect(m, 58, 0, 67, MAP_H - 1, TILE_WATER, ELE_WATER, 0, 0);

  // Single narrow 4-tile-wide bridge across river
  fillRect(m, 57, 62, 68, 65, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 57, y0: 62, x1: 68, y1: 65 });

  // Stone walls along north/south extreme borders just for clean look
  m.spawns = [
    { tx: 18, ty: 62 },
    { tx: 106, ty: 62 },
  ];
  finalizeCliffsAndDecor(m, 777);
  return m;
}

// Open dramatic arena with twin wide bridges & framed cliffs for 500 vs 500 stress battle.
function buildStressArenaMap() {
  const m = createEmptyMap('stress_arena', '대규모 격전지');
  m.tileType.fill(TILE_GRASS);
  m.elevation.fill(ELE_LOW);
  m.walkable.fill(1);
  m.buildable.fill(1);

  // Dramatic outer high-ground ridges framing the arena
  fillRect(m, 0, 0, 127, 14, TILE_HIGH, ELE_HIGH, 0, 0);
  fillRect(m, 0, 113, 127, 127, TILE_HIGH, ELE_HIGH, 0, 0);

  // Shallow/canal river with huge open central steel crossing (so 1000 units clash head-on)
  fillRect(m, 61, 15, 66, 36, TILE_WATER, ELE_WATER, 0, 0);
  fillRect(m, 61, 91, 66, 112, TILE_WATER, ELE_WATER, 0, 0);

  // Wide steel central bridgeway decking (visual landmark in middle)
  fillRect(m, 59, 44, 68, 83, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 59, y0: 44, x1: 68, y1: 83 });

  // Also small flank bridges north & south
  fillRect(m, 60, 24, 67, 29, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 60, y0: 24, x1: 67, y1: 29 });
  fillRect(m, 60, 98, 67, 103, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 60, y0: 98, x1: 67, y1: 103 });

  // Aesthetic high ground watch corners
  fillRect(m, 22, 16, 36, 26, TILE_HIGH, ELE_HIGH, 1, 0);
  fillRect(m, 91, 101, 105, 111, TILE_HIGH, ELE_HIGH, 1, 0);
  fillRect(m, 22, 101, 36, 111, TILE_HIGH, ELE_HIGH, 1, 0);
  fillRect(m, 91, 16, 105, 26, TILE_HIGH, ELE_HIGH, 1, 0);

  m.spawns = [
    { tx: 34, ty: 62 },
    { tx: 90, ty: 62 },
  ];
  finalizeCliffsAndDecor(m, 9001);
  return m;
}
function createMapById(mapId) {
  if (mapId === 'bridge_test') return buildBridgeTestMap();
  if (mapId === 'stress_arena') return buildStressArenaMap();
  return buildTwinPeaksMap();
}

__exp.createEmptyMap = createEmptyMap;
__exp.buildTwinPeaksMap = buildTwinPeaksMap;
__exp.buildBridgeTestMap = buildBridgeTestMap;
__exp.buildStressArenaMap = buildStressArenaMap;
__exp.createMapById = createMapById;
  };
  __mods['sim/flow.js'] = function(__exp, __req) {
// Deterministic integer Flow-Field pathfinder using Dial's algorithm
// with exact doubly-linked bucket lists (O(N), zero corruption, zero allocations per query).
const { MAP_W, MAP_H, MAP_TILES } = __req('sim/defs.js');

const INF = 0x3fffffff;
const BUCKET_COUNT = 32; // strictly > max edge weight (14)
const CACHE_MAX = 32;

const DX8 = new Int8Array([1, -1, 0, 0, 1, 1, -1, -1]);
const DY8 = new Int8Array([0, 0, 1, -1, 1, -1, 1, -1]);
const DC8 = new Uint8Array([10, 10, 10, 10, 14, 14, 14, 14]);
class FlowField {
  constructor() {
    this.goalKey = -1;
    this.terrainVersion = -1;
    this.lastUsed = 0;
    this.goalX = 0;
    this.goalY = 0;
    this.dist = new Int32Array(MAP_TILES);
    this.vx = new Int8Array(MAP_TILES);
    this.vy = new Int8Array(MAP_TILES);
  }
}
class FlowCache {
  constructor() {
    this.fields = [];
    for (let i = 0; i < CACHE_MAX; i++) this.fields.push(new FlowField());
    this.useCounter = 0;

    // Doubly-linked circular bucket queue for exact O(1) decrease-key
    this.bucketHead = new Int32Array(BUCKET_COUNT);
    this.prevNode = new Int32Array(MAP_TILES);
    this.nextNode = new Int32Array(MAP_TILES);
    this.nodeBucket = new Int8Array(MAP_TILES);

    // BFS scratch for nearest walkable fallback
    this.bfsQueue = new Int32Array(MAP_TILES);
    this.bfsSeen = new Uint32Array(MAP_TILES);
    this.bfsStamp = 1;
  }

  clear() {
    for (let i = 0; i < CACHE_MAX; i++) {
      this.fields[i].goalKey = -1;
      this.fields[i].terrainVersion = -1;
      this.fields[i].lastUsed = 0;
    }
    this.useCounter = 0;
  }

  findNearestWalkable(walkable, gx, gy) {
    if (gx < 0) gx = 0;
    if (gy < 0) gy = 0;
    if (gx >= MAP_W) gx = MAP_W - 1;
    if (gy >= MAP_H) gy = MAP_H - 1;
    const startIdx = gy * MAP_W + gx;
    if (walkable[startIdx]) return startIdx;

    this.bfsStamp = (this.bfsStamp + 1) >>> 0;
    if (this.bfsStamp === 0) {
      this.bfsSeen.fill(0);
      this.bfsStamp = 1;
    }
    const stamp = this.bfsStamp;
    const q = this.bfsQueue;
    const seen = this.bfsSeen;
    let head = 0;
    let tail = 0;
    q[tail++] = startIdx;
    seen[startIdx] = stamp;

    while (head < tail) {
      const idx = q[head++];
      const x = idx % MAP_W;
      const y = (idx / MAP_W) | 0;
      for (let d = 0; d < 8; d++) {
        const nx = x + DX8[d];
        const ny = y + DY8[d];
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const ni = ny * MAP_W + nx;
        if (seen[ni] === stamp) continue;
        if (walkable[ni]) return ni;
        seen[ni] = stamp;
        q[tail++] = ni;
      }
    }
    return startIdx;
  }

  get(walkable, terrainVersion, rawGx, rawGy) {
    const gx = rawGx < 0 ? 0 : (rawGx >= MAP_W ? MAP_W - 1 : rawGx);
    const gy = rawGy < 0 ? 0 : (rawGy >= MAP_H ? MAP_H - 1 : rawGy);
    const goalKey = gy * MAP_W + gx;
    this.useCounter++;

    let oldest = this.fields[0];
    for (let i = 0; i < CACHE_MAX; i++) {
      const f = this.fields[i];
      if (f.goalKey === goalKey && f.terrainVersion === terrainVersion) {
        f.lastUsed = this.useCounter;
        return f;
      }
      if (f.lastUsed < oldest.lastUsed) oldest = f;
    }

    oldest.goalKey = goalKey;
    oldest.terrainVersion = terrainVersion;
    oldest.lastUsed = this.useCounter;
    this._build(oldest, walkable, gx, gy);
    return oldest;
  }

  _build(field, walkable, gx, gy) {
    const dist = field.dist;
    dist.fill(INF);

    const startIdx = this.findNearestWalkable(walkable, gx, gy);
    field.goalX = startIdx % MAP_W;
    field.goalY = (startIdx / MAP_W) | 0;

    const bHead = this.bucketHead;
    const prev = this.prevNode;
    const next = this.nextNode;
    const nBkt = this.nodeBucket;
    bHead.fill(-1);
    nBkt.fill(-1);

    // Insert goal into bucket 0
    dist[startIdx] = 0;
    prev[startIdx] = -1;
    next[startIdx] = -1;
    bHead[0] = startIdx;
    nBkt[startIdx] = 0;

    let remaining = 1;
    let curDist = 0;

    while (remaining > 0) {
      let bIdx = curDist & (BUCKET_COUNT - 1);
      while (bHead[bIdx] === -1) {
        curDist++;
        bIdx = curDist & (BUCKET_COUNT - 1);
      }
      // Pop head of bucket bIdx
      const idx = bHead[bIdx];
      const after = next[idx];
      bHead[bIdx] = after;
      if (after !== -1) prev[after] = -1;
      nBkt[idx] = -1;
      remaining--;

      const d0 = dist[idx];
      const x = idx % MAP_W;
      const y = (idx / MAP_W) | 0;

      for (let d = 0; d < 8; d++) {
        const nx = x + DX8[d];
        const ny = y + DY8[d];
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const ni = ny * MAP_W + nx;
        if (!walkable[ni]) continue;

        if (d >= 4) {
          if (!walkable[y * MAP_W + nx] || !walkable[ny * MAP_W + x]) continue;
        }

        const nd = d0 + DC8[d];
        if (nd < dist[ni]) {
          // Remove ni from previous bucket if queued
          const oldB = nBkt[ni];
          if (oldB !== -1) {
            const p = prev[ni];
            const n = next[ni];
            if (p !== -1) next[p] = n;
            else bHead[oldB] = n;
            if (n !== -1) prev[n] = p;
          } else {
            remaining++;
          }
          dist[ni] = nd;
          const nb = nd & (BUCKET_COUNT - 1);
          const oldHead = bHead[nb];
          prev[ni] = -1;
          next[ni] = oldHead;
          if (oldHead !== -1) prev[oldHead] = ni;
          bHead[nb] = ni;
          nBkt[ni] = nb;
        }
      }
    }

    // Build smooth integer flow vectors from exact integration field
    const vx = field.vx;
    const vy = field.vy;
    for (let y = 0; y < MAP_H; y++) {
      const row = y * MAP_W;
      for (let x = 0; x < MAP_W; x++) {
        const idx = row + x;
        const d0 = dist[idx];
        if (!walkable[idx] || d0 === INF || d0 === 0) {
          vx[idx] = 0;
          vy[idx] = 0;
          continue;
        }

        let bestD = d0;
        let bestX = 0;
        let bestY = 0;
        for (let d = 0; d < 8; d++) {
          const nx = x + DX8[d];
          const ny = y + DY8[d];
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          if (!walkable[ni]) continue;
          if (d >= 4 && (!walkable[row + nx] || !walkable[ny * MAP_W + x])) continue;
          const nd = dist[ni];
          if (nd < bestD) {
            bestD = nd;
            bestX = DX8[d];
            bestY = DY8[d];
          }
        }

        const wL = x > 0 && walkable[idx - 1];
        const wR = x < MAP_W - 1 && walkable[idx + 1];
        const wU = y > 0 && walkable[idx - MAP_W];
        const wD = y < MAP_H - 1 && walkable[idx + MAP_W];

        let gxVal = 0;
        let gyVal = 0;
        if (wL && wR && dist[idx - 1] < INF && dist[idx + 1] < INF) {
          gxVal = dist[idx - 1] - dist[idx + 1];
        } else if (wL && dist[idx - 1] < INF && dist[idx - 1] < d0) {
          gxVal = dist[idx - 1] - d0;
        } else if (wR && dist[idx + 1] < INF && dist[idx + 1] < d0) {
          gxVal = d0 - dist[idx + 1];
        }

        if (wU && wD && dist[idx - MAP_W] < INF && dist[idx + MAP_W] < INF) {
          gyVal = dist[idx - MAP_W] - dist[idx + MAP_W];
        } else if (wU && dist[idx - MAP_W] < INF && dist[idx - MAP_W] < d0) {
          gyVal = dist[idx - MAP_W] - d0;
        } else if (wD && dist[idx + MAP_W] < INF && dist[idx + MAP_W] < d0) {
          gyVal = d0 - dist[idx + MAP_W];
        }

        const dot = gxVal * bestX + gyVal * bestY;
        if (dot <= 0) {
          gxVal = bestX * 10;
          gyVal = bestY * 10;
        } else if (bestX !== 0 && bestY === 0 && !wU && !wD) {
          gyVal = 0;
        } else if (bestY !== 0 && bestX === 0 && !wL && !wR) {
          gxVal = 0;
        }

        const ax = gxVal < 0 ? -gxVal : gxVal;
        const ay = gyVal < 0 ? -gyVal : gyVal;
        if (ax === 0 && ay === 0) {
          vx[idx] = bestX * 100;
          vy[idx] = bestY * 100;
        } else {
          const mx = ax > ay ? ax : ay;
          const mn = ax > ay ? ay : ax;
          const len = mx + ((mn * 3) >> 3);
          vx[idx] = ((gxVal * 100) / len) | 0;
          vy[idx] = ((gyVal * 100) / len) | 0;
        }
      }
    }
  }
}

__exp.FlowField = FlowField;
__exp.FlowCache = FlowCache;
  };
  __mods['sim/ai.js'] = function(__exp, __req) {
// Fair, non-cheating, fog-aware adaptive AI (strictly integer arithmetic).
// Reads ONLY own units/buildings, own fog grid, and own scouted memory.
// Issues ALL actions through the exact same issueCmd(team, cmd) pathway as humans.
const { FP, FP_HALF, ihypot, imax, imin, iclamp, idiv } = __req('sim/fp.js');
const { MAP_W, MAP_H, RES_MINERAL, RES_GAS, U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS, B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, BUILDING_DEFS, ORD_NONE, ORD_HARVEST, ORD_RETURN, ORD_BUILD, ORD_ATTACK_MOVE, ORD_MOVE, CMD_MOVE, CMD_ATTACK_MOVE, CMD_HARVEST, CMD_BUILD, CMD_TRAIN, CMD_RALLY, unitCostValue2 } = __req('sim/defs.js');
function createAiState(team, difficulty) {
  const aggressive = difficulty === 'aggressive';
  return {
    team,
    aggressive: aggressive ? 1 : 0,
    thinkInterval: aggressive ? 14 : 16,
    phase: 0, // 0 build, 1 attacking, 2 retreating
    lastAttackTick: 0,
    lastScoutTick: 0,
    lastExpandTick: 0,
    lastRetreatTick: 0,
    attackLane: team & 1, // cycles 0=center, 1=flankA, 2=flankB
    // Remembered enemy composition (UPDATED ONLY FROM VISIBLE ENEMIES!)
    seenCount: new Int16Array(6), // counts seen per unit type
    seenTick: new Int32Array(6),
    seenTotalPower: 0,
    seenEnemyBaseX: team === 0 ? 107 * FP : 20 * FP,
    seenEnemyBaseY: team === 0 ? 24 * FP : 104 * FP,
    seenEnemyBaseValid: 0,
    scoutUnitId: -1,
    nextWaveMinPower: aggressive ? 1400 : 1800,
    rallyX: team === 0 ? 38 * FP : 89 * FP,
    rallyY: team === 0 ? 94 * FP : 33 * FP,
    defendX: -1,
    defendY: -1,
    lastBuildTryTick: -100,
  };
}
function cloneAiState(s) {
  if (!s) return null;
  return {
    team: s.team,
    aggressive: s.aggressive,
    thinkInterval: s.thinkInterval,
    phase: s.phase,
    lastAttackTick: s.lastAttackTick,
    lastScoutTick: s.lastScoutTick,
    lastExpandTick: s.lastExpandTick,
    lastRetreatTick: s.lastRetreatTick,
    attackLane: s.attackLane,
    seenCount: new Int16Array(s.seenCount),
    seenTick: new Int32Array(s.seenTick),
    seenTotalPower: s.seenTotalPower,
    seenEnemyBaseX: s.seenEnemyBaseX,
    seenEnemyBaseY: s.seenEnemyBaseY,
    seenEnemyBaseValid: s.seenEnemyBaseValid,
    scoutUnitId: s.scoutUnitId,
    nextWaveMinPower: s.nextWaveMinPower,
    rallyX: s.rallyX,
    rallyY: s.rallyY,
    defendX: s.defendX,
    defendY: s.defendY,
    lastBuildTryTick: s.lastBuildTryTick,
  };
}
function stepAI(sim, ai, issueCmd) {
  const team = ai.team;
  // Offset thinking phase by team so both AIs feel natural
  if (((sim.tick + team * 7) % ai.thinkInterval) !== 0) return;

  const enemy = 1 - team;
  const mins = sim.minerals[team];
  const gas = sim.gas[team];
  const supUsed = sim.supplyUsed[team];
  const supMax = sim.supplyMax[team];
  const supFree = supMax - supUsed;

  // 1. Gather own buildings & units (zero enemy leaks!)
  const myCC = [];
  const myBarracks = [];
  const myFactory = [];
  const myDepots = [];
  const myRefineries = [];
  const myTurrets = [];
  let pendingDepots = 0;
  let pendingCC = 0;
  let pendingBarracks = 0;
  let pendingFactory = 0;
  let pendingRefinery = 0;
  let homeX = sim.map.spawns[team].tx * FP + FP;
  let homeY = sim.map.spawns[team].ty * FP + FP;

  for (let i = 0; i < sim.bCount; i++) {
    if (!sim.bAlive[i] || sim.bTeam[i] !== team) continue;
    const bt = sim.bType[i];
    const built = sim.bBuilt[i] === 1;
    if (bt === B_CC) { myCC.push(i); if (!built) pendingCC++; }
    else if (bt === B_DEPOT) { myDepots.push(i); if (!built) pendingDepots++; }
    else if (bt === B_REFINERY) { myRefineries.push(i); if (!built) pendingRefinery++; }
    else if (bt === B_BARRACKS) { myBarracks.push(i); if (!built) pendingBarracks++; }
    else if (bt === B_FACTORY) { myFactory.push(i); if (!built) pendingFactory++; }
    else if (bt === B_TURRET) { myTurrets.push(i); }
  }
  if (myCC.length === 0) return; // Defeated

  homeX = sim.bTx[myCC[0]] * FP + FP + FP_HALF;
  homeY = sim.bTy[myCC[0]] * FP + FP + FP_HALF;

  const myWorkers = [];
  const idleWorkers = [];
  const gasWorkers = [];
  const myCombat = [];
  const combatByType = new Int16Array(6);
  let myArmyPower = 0;
  let myArmyCx = 0;
  let myArmyCy = 0;

  for (let i = 0; i < sim.uCount; i++) {
    if (!sim.uAlive[i] || sim.uTeam[i] !== team) continue;
    const ut = sim.uType[i];
    const uId = sim.uId[i];
    if (ut === U_WORKER) {
      myWorkers.push(i);
      const ord = sim.uOrder[i];
      if (ord === ORD_NONE) idleWorkers.push(i);
      else if ((ord === ORD_HARVEST || ord === ORD_RETURN) && sim.uLastResIdx[i] >= 0 && sim.rType[sim.uLastResIdx[i]] === RES_GAS) {
        gasWorkers.push(i);
      }
    } else {
      myCombat.push(uId);
      combatByType[ut]++;
      myArmyPower += unitCostValue2(ut);
      myArmyCx += sim.uX[i];
      myArmyCy += sim.uY[i];
    }
  }
  if (myCombat.length > 0) {
    myArmyCx = idiv(myArmyCx, myCombat.length);
    myArmyCy = idiv(myArmyCy, myCombat.length);
  } else {
    myArmyCx = homeX;
    myArmyCy = homeY;
  }

  // 2. Update scout memory STRICTLY from currently visible enemies!
  // Decay stale sightings (> 2400 ticks old = 2 min)
  for (let t = 0; t < 6; t++) {
    if (sim.tick - ai.seenTick[t] > 2400) ai.seenCount[t] = 0;
  }
  const visEnemyTypeCount = new Int16Array(6);
  let threatX = -1, threatY = -1;
  let threatPowerNearBase = 0;
  let visEnemyPowerNearArmy = 0;

  for (let i = 0; i < sim.uCount; i++) {
    if (!sim.uAlive[i] || sim.uTeam[i] !== enemy) continue;
    // STRICT FOG CHECK: AI never sees units hidden in fog!
    if (!sim.isUnitVisibleTo(team, i)) continue;
    const ut = sim.uType[i];
    visEnemyTypeCount[ut]++;
    const pwr = unitCostValue2(ut);
    const ux = sim.uX[i];
    const uy = sim.uY[i];

    // Near any of our bases?
    for (let c = 0; c < myCC.length; c++) {
      const cx = sim.bTx[myCC[c]] * FP + FP;
      const cy = sim.bTy[myCC[c]] * FP + FP;
      if (ihypot(ux - cx, uy - cy) < 18000) {
        threatPowerNearBase += pwr;
        threatX = ux;
        threatY = uy;
      }
    }
    // Near our army?
    if (myCombat.length > 0 && ihypot(ux - myArmyCx, uy - myArmyCy) < 14000) {
      visEnemyPowerNearArmy += pwr;
    }
  }
  for (let t = 0; t < 6; t++) {
    if (visEnemyTypeCount[t] > 0) {
      ai.seenCount[t] = imax(ai.seenCount[t], visEnemyTypeCount[t]);
      ai.seenTick[t] = sim.tick;
    }
  }

  // Update remembered enemy building location strictly from visible ghosts
  const ghosts = sim.ghostBuildings[team];
  if (ghosts.length > 0) {
    // Prefer closest remembered enemy building (bonus weight for Command Center!)
    let picked = ghosts[0];
    let bestScore = 0x7fffffff;
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i];
      const gd = BUILDING_DEFS[g.type];
      const gx = g.tx * FP + idiv(gd.w * FP, 2);
      const gy = g.ty * FP + idiv(gd.h * FP, 2);
      const d = ihypot(gx - myArmyCx, gy - myArmyCy) - (g.type === B_CC ? 8000 : 0);
      if (d < bestScore) { bestScore = d; picked = g; }
    }
    const gd = BUILDING_DEFS[picked.type];
    ai.seenEnemyBaseX = picked.tx * FP + idiv(gd.w * FP, 2);
    ai.seenEnemyBaseY = picked.ty * FP + idiv(gd.h * FP, 2);
    ai.seenEnemyBaseValid = 1;
  } else if (sim.isTileVisible(team, ai.seenEnemyBaseX >> 10, ai.seenEnemyBaseY >> 10)) {
    // Current target spot cleared — sweep enemy base, expansions, and corners systematically!
    const spots = team === 0
      ? [[106, 23], [84, 21], [108, 102], [75, 52], [43, 105], [16, 24], [64, 63]]
      : [[21, 104], [43, 105], [16, 24], [52, 74], [84, 21], [108, 102], [64, 63]];
    const pick = spots[(sim.tick >> 8) % spots.length];
    ai.seenEnemyBaseX = pick[0] * FP;
    ai.seenEnemyBaseY = pick[1] * FP;
    ai.seenEnemyBaseValid = 0;
  }

  // 3. Assign idle workers to minerals or gas!
  if (idleWorkers.length > 0) {
    // Keep up to 3 workers per completed refinery
    const needGas = myRefineries.some(bi => sim.bBuilt[bi]) && gasWorkers.length < myRefineries.length * 3;
    for (let k = 0; k < idleWorkers.length; k++) {
      const wi = idleWorkers[k];
      const wId = sim.uId[wi];
      if (needGas && k === 0) {
        const gIdx = _findNearestActiveGas(sim, sim.uX[wi], sim.uY[wi]);
        if (gIdx >= 0) {
          issueCmd(team, { type: CMD_HARVEST, unitIds: [wId], resIdx: gIdx, queue: false });
          continue;
        }
      }
      const mIdx = sim.findNearestResource(sim.uX[wi], sim.uY[wi], RES_MINERAL, 26000);
      if (mIdx >= 0) {
        issueCmd(team, { type: CMD_HARVEST, unitIds: [wId], resIdx: mIdx, queue: false });
      }
    }
  }
  // Move excess mineral workers to gas once refinery finishes
  const builtRefs = myRefineries.filter(bi => sim.bBuilt[bi] && sim.rActive[sim.bGeyserIdx[bi]]);
  if (builtRefs.length > 0 && gasWorkers.length < builtRefs.length * 2 && myWorkers.length >= 9) {
    const rIdx = sim.bGeyserIdx[builtRefs[0]];
    if (rIdx >= 0) {
      for (let k = 0; k < myWorkers.length; k++) {
        const wi = myWorkers[k];
        if (sim.uOrder[wi] === ORD_HARVEST && sim.uLastResIdx[wi] >= 0 && sim.rType[sim.uLastResIdx[wi]] === RES_MINERAL) {
          issueCmd(team, { type: CMD_HARVEST, unitIds: [sim.uId[wi]], resIdx: rIdx, queue: false });
          break;
        }
      }
    }
  }

  // 4. Train workers (up to 13 per CC, max 32 total)
  const targetWorkers = imin(32, myCC.length * 13);
  const queuedWorkers = _countQueuedType(sim, myCC, U_WORKER);
  if (myWorkers.length + queuedWorkers < targetWorkers && mins >= 50 && supFree >= 1) {
    const ccIds = myCC.filter(bi => sim.bBuilt[bi]).map(bi => sim.bId[bi]);
    if (ccIds.length > 0) {
      issueCmd(team, { type: CMD_TRAIN, bldgIds: ccIds, unitType: U_WORKER });
    }
  }

  // 5. Construction Macro (strictly paid with real minerals/gas by workers!)
  const builderSlot = _pickBuilderWorker(sim, myWorkers, homeX, homeY);
  if (builderSlot >= 0 && sim.tick - ai.lastBuildTryTick >= 20) {
    const builderId = sim.uId[builderSlot];
    const hasBuiltBarracks = myBarracks.some(bi => sim.bBuilt[bi]);
    const wantDepot = supFree <= 6 && supMax < 200 && pendingDepots === 0 && mins >= 100 && sim.tick > 100;
    const wantFirstBarracks = myBarracks.length === 0 && mins >= 150;
    const wantRefinery = myBarracks.length >= 1 && myRefineries.length === 0 && mins >= 75;
    const wantSecondRefinery = myCC.length >= 2 && myRefineries.length < 2 && mins >= 75 && gas < 180;
    const wantFactory = hasBuiltBarracks && myFactory.length === 0 && mins >= 170 && gas >= 80;
    const wantMoreBarracks = myBarracks.length < (mins > 600 ? 6 : (myCC.length >= 2 ? 4 : 2)) && mins >= 200 && pendingBarracks === 0 && sim.tick > 300;
    const wantMoreFactory = hasBuiltBarracks && myFactory.length < (mins > 700 ? 4 : (myCC.length >= 2 ? 2 : 1)) && mins >= 190 && gas >= 90 && pendingFactory === 0 && sim.tick > 900;
    const wantExpand = myCC.length < 3 && pendingCC === 0 && mins >= 340 && myWorkers.length >= 11 && sim.tick - ai.lastExpandTick > 800 && sim.tick > 900;
    const wantTurret = hasBuiltBarracks && myTurrets.length < (ai.aggressive ? 1 : 2) && mins >= 180 && sim.tick > 700;

    let builtSomething = false;
    if (wantDepot) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_DEPOT, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantFirstBarracks) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_BARRACKS, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantRefinery || wantSecondRefinery) {
      const gIdx = _findNearestUnrefinedGas(sim, homeX, homeY);
      if (gIdx >= 0) {
        builtSomething = issueCmd(team, {
          type: CMD_BUILD, unitIds: [builderId], bType: B_REFINERY, tx: sim.rTx[gIdx], ty: sim.rTy[gIdx], queue: false,
        });
      }
    } else if (wantFactory || wantMoreFactory) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_FACTORY, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantExpand) {
      const exp = _findExpansionSite(sim, team, homeX, homeY);
      if (exp) {
        builtSomething = issueCmd(team, { type: CMD_BUILD, unitIds: [builderId], bType: B_CC, tx: exp.tx, ty: exp.ty, queue: false });
        if (builtSomething) ai.lastExpandTick = sim.tick;
      }
    } else if (wantMoreBarracks) {
      builtSomething = _tryPlaceNear(sim, team, builderId, B_BARRACKS, sim.bTx[myCC[0]], sim.bTy[myCC[0]], issueCmd);
    } else if (wantTurret) {
      // Place turret slightly forward toward center bridge
      const ftx = sim.bTx[myCC[0]] + (team === 0 ? 8 : -8);
      const fty = sim.bTy[myCC[0]] + (team === 0 ? -4 : 4);
      builtSomething = _tryPlaceNear(sim, team, builderId, B_TURRET, ftx, fty, issueCmd);
    }
    if (builtSomething) ai.lastBuildTryTick = sim.tick;
  }

  // 6. Adaptive Counter Unit Production (trains from ALL ready buildings!)
  const desiredRatios = _computeCounterComposition(ai, team);
  const builtBarracksIds = myBarracks.filter(bi => sim.bBuilt[bi] && sim.bQLen[bi] < 2).map(bi => sim.bId[bi]);
  const builtFactoryIds = myFactory.filter(bi => sim.bBuilt[bi] && sim.bQLen[bi] < 2).map(bi => sim.bId[bi]);
  let remMins = sim.minerals[team];
  let remGas = sim.gas[team];
  let remSup = supFree;

  for (let n = 0; n < builtFactoryIds.length && remSup >= 2; n++) {
    const fPick = _pickBestUnit(sim, team, [U_VANGUARD, U_TANK, U_ARTILLERY], combatByType, desiredRatios, remMins, remGas, remSup);
    if (fPick < 0) break;
    if (issueCmd(team, { type: CMD_TRAIN, bldgIds: builtFactoryIds, unitType: fPick })) {
      const ud = UNIT_DEFS[fPick];
      remMins -= ud.minerals; remGas -= ud.gas; remSup -= ud.supply;
      combatByType[fPick]++;
    } else break;
  }
  const reserveGas = (myFactory.length === 0 && myBarracks.length > 0) ? 80 : 0;
  for (let n = 0; n < builtBarracksIds.length && remSup >= 1; n++) {
    const bPick = _pickBestUnit(sim, team, [U_RIFLE, U_RANGER], combatByType, desiredRatios, remMins, imax(0, remGas - reserveGas), remSup);
    if (bPick < 0) break;
    if (issueCmd(team, { type: CMD_TRAIN, bldgIds: builtBarracksIds, unitType: bPick })) {
      const ud = UNIT_DEFS[bPick];
      remMins -= ud.minerals; remGas -= ud.gas; remSup -= ud.supply;
      combatByType[bPick]++;
    } else break;
  }

  // Set rally points of production buildings toward forward rally spot
  if (sim.tick % 200 === 0) {
    const prodIds = myBarracks.concat(myFactory).map(bi => sim.bId[bi]);
    if (prodIds.length > 0) {
      issueCmd(team, { type: CMD_RALLY, bldgIds: prodIds, x: ai.rallyX, y: ai.rallyY });
    }
  }

  // 7. Scouting (sends early scout to learn enemy composition & base!)
  if (sim.tick >= 260 && sim.tick - ai.lastScoutTick >= 420) {
    let scout = -1;
    // Prefer Vanguard scout, else Rifleman, else 1 spare worker early
    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i] || sim.uTeam[i] !== team) continue;
      if (sim.uType[i] === U_VANGUARD) { scout = i; break; }
      if (scout < 0 && sim.uType[i] === U_RIFLE) scout = i;
    }
    if (scout < 0 && myWorkers.length >= 10 && sim.tick < 600) {
      scout = myWorkers[myWorkers.length - 1];
    }
    if (scout >= 0) {
      ai.lastScoutTick = sim.tick;
      ai.scoutUnitId = sim.uId[scout];
      const tx = ai.seenEnemyBaseValid ? ai.seenEnemyBaseX : (team === 0 ? 107 * FP : 20 * FP);
      const ty = ai.seenEnemyBaseValid ? ai.seenEnemyBaseY : (team === 0 ? 24 * FP : 104 * FP);
      issueCmd(team, { type: CMD_MOVE, unitIds: [sim.uId[scout]], x: tx, y: ty, queue: false });
    }
  }

  // 8. Tactical Defense, Retreat, Regroup & Multi-Lane Attack!
  if (myCombat.length === 0) return;

  // Priority A: Defend own base under attack (without pulling entire winning army home for 1 scout!)
  if (threatPowerNearBase > 0 && threatX >= 0) {
    if (threatPowerNearBase >= 500 || myArmyPower < 1400 || ai.phase !== 1) {
      ai.phase = 0;
      issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: myCombat, x: threatX, y: threatY, queue: false });
      return;
    }
    // Small raid while our main army is attacking: pull only the closest 6 combat units to defend
    const sorted = myCombat
      .map(id => {
        const si = sim.unitIdToIdx.get(id);
        return { id, d: si !== undefined ? ihypot(sim.uX[si] - threatX, sim.uY[si] - threatY) : 999999 };
      })
      .sort((a, b) => a.d - b.d);
    const defenders = sorted.slice(0, imin(6, sorted.length)).map(x => x.id);
    if (defenders.length > 0) {
      issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: defenders, x: threatX, y: threatY, queue: false });
    }
  }

  // Priority B: Retreat if outnumbered in open battle (never cheats — compares ONLY visible enemies!)
  if (ai.phase === 1 && visEnemyPowerNearArmy > 0 && myArmyPower * 100 < visEnemyPowerNearArmy * 72) {
    if (sim.tick - ai.lastRetreatTick > 100) {
      ai.phase = 2;
      ai.lastRetreatTick = sim.tick;
      // Retreat straight toward own base rally
      const rx = homeX + (team === 0 ? 14 * FP : -14 * FP);
      const ry = homeY + (team === 0 ? -8 * FP : 8 * FP);
      issueCmd(team, { type: CMD_MOVE, unitIds: myCombat, x: rx, y: ry, queue: false });
      return;
    }
  }

  // Priority C: Launch coordinated attack once army threshold is reached (and recovered after retreat)
  const readyAfterRetreat = ai.phase !== 2 || sim.tick - ai.lastRetreatTick > 140;
  const timePressure = sim.tick > 3000 ? 800 : (sim.tick > 1800 ? 400 : 0);
  const threshold = imax(650, ai.nextWaveMinPower - timePressure);

  if (readyAfterRetreat && myArmyPower >= threshold && sim.tick - ai.lastAttackTick >= 130) {
    ai.phase = 1;
    ai.lastAttackTick = sim.tick;
    const lane = ai.attackLane % 3;
    ai.attackLane++;

    const destX = ai.seenEnemyBaseX;
    const destY = ai.seenEnemyBaseY;

    // Split army into forward units (already crossed river -> push straight on!)
    // and rear units (on our side -> route via chosen flank/center lane).
    const forward = [];
    const rear = [];
    for (let i = 0; i < myCombat.length; i++) {
      const si = sim.unitIdToIdx.get(myCombat[i]);
      if (si === undefined) continue;
      const uxTile = sim.uX[si] >> 10;
      const crossed = (team === 0 && uxTile >= 62) || (team === 1 && uxTile <= 65);
      if (crossed) forward.push(myCombat[i]);
      else rear.push(myCombat[i]);
    }
    if (forward.length > 0) {
      issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: forward, x: destX, y: destY, queue: false });
    }
    if (rear.length > 0) {
      if (sim.tick > 2800 || ai.seenEnemyBaseValid) {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: false });
      } else if (lane === 1) {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: 58 * FP, y: 21 * FP, queue: false });
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: true });
      } else if (lane === 2) {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: 68 * FP, y: 105 * FP, queue: false });
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: true });
      } else {
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: 64 * FP, y: 63 * FP, queue: false });
        issueCmd(team, { type: CMD_ATTACK_MOVE, unitIds: rear, x: destX, y: destY, queue: true });
      }
    }
    ai.nextWaveMinPower = iclamp(ai.nextWaveMinPower + 80, 900, 1900);
  }
}

// Compute desired unit counts based STRICTLY on scouted enemy composition.
function _computeCounterComposition(ai) {
  const s = ai.seenCount;
  const enemyLight = s[U_RIFLE] + s[U_RANGER];
  const enemyArmor = s[U_VANGUARD] + s[U_TANK] * 2;
  const enemyArt = s[U_ARTILLERY];
  const enemyRifle = s[U_RIFLE];

  // Baseline weights (out of 100)
  let wRifle = 34;
  let wRanger = 20;
  let wVanguard = 20;
  let wTank = 16;
  let wArt = 10;

  if (enemyRifle >= 5) {
    // Enemy massing light bio -> pivot to Tank splash & Vanguard!
    wTank += 16;
    wVanguard += 12;
    wRifle -= 10;
  }
  if (enemyArmor >= 4) {
    // Enemy armored force -> pivot to Ranger anti-armor & Artillery!
    wRanger += 20;
    wArt += 10;
    wVanguard -= 6;
  }
  if (enemyArt >= 2) {
    // Enemy artillery -> flank hard with fast Vanguards!
    wVanguard += 22;
    wTank -= 8;
  }
  if (s[U_RANGER] >= 5 && enemyArmor < 3) {
    // Enemy Ranger heavy -> flood Riflemen + Vanguard!
    wRifle += 20;
    wVanguard += 12;
    wTank -= 8;
  }

  return [
    0,
    imax(8, wRifle),
    imax(8, wRanger),
    imax(8, wVanguard),
    imax(6, wTank),
    imax(4, wArt),
  ];
}

function _pickBestUnit(sim, team, options, curCounts, desiredWeights, mins, gas, supFree) {
  let totalCur = 1;
  for (let t = 1; t < 6; t++) totalCur += curCounts[t];
  let totalW = 1;
  for (let t = 1; t < 6; t++) totalW += desiredWeights[t];

  let bestType = -1;
  let bestScore = -999999;
  for (let i = 0; i < options.length; i++) {
    const ut = options[i];
    const d = UNIT_DEFS[ut];
    if (mins < d.minerals || gas < d.gas || supFree < d.supply) continue;
    // Integer deficit score = desiredShare - actualShare
    const desired = idiv(desiredWeights[ut] * 1000, totalW);
    const actual = idiv(curCounts[ut] * 1000, totalCur);
    const score = desired - actual;
    if (score > bestScore) {
      bestScore = score;
      bestType = ut;
    }
  }
  return bestType;
}

function _countQueuedType(sim, bldgSlots, uType) {
  let c = 0;
  for (let i = 0; i < bldgSlots.length; i++) {
    const bi = bldgSlots[i];
    const base = bi * 5;
    for (let q = 0; q < sim.bQLen[bi]; q++) {
      if (sim.bQTypes[base + q] === uType) c++;
    }
  }
  return c;
}

function _pickBuilderWorker(sim, myWorkers, homeX, homeY) {
  let best = -1;
  let bestD = 0x7fffffff;
  for (let i = 0; i < myWorkers.length; i++) {
    const wi = myWorkers[i];
    const ord = sim.uOrder[wi];
    if (ord === ORD_BUILD || ord === ORD_RETURN) continue;
    const d = ihypot(sim.uX[wi] - homeX, sim.uY[wi] - homeY);
    if (ord === ORD_NONE) return wi;
    if (d < bestD) { bestD = d; best = wi; }
  }
  return best;
}

function _tryPlaceNear(sim, team, builderId, bType, baseTx, baseTy, issueCmd) {
  const bd = BUILDING_DEFS[bType];
  // Deterministic spiral search keeping 1-tile walking avenue around placed buildings
  for (let r = 4; r <= 18; r += 2) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        if (Math.abs(dx) < r && Math.abs(dy) < r) continue;
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (!sim.canPlaceBuilding(team, bType, tx, ty)) continue;
        let clear = true;
        for (let my = -1; my <= bd.h && clear; my++) {
          for (let mx = -1; mx <= bd.w; mx++) {
            if (mx >= 0 && mx < bd.w && my >= 0 && my < bd.h) continue;
            const nx = tx + mx, ny = ty + my;
            if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H && !sim.walkable[ny * MAP_W + nx]) {
              clear = false; break;
            }
          }
        }
        if (clear && issueCmd(team, { type: CMD_BUILD, unitIds: [builderId], bType, tx, ty, queue: false })) {
          return true;
        }
      }
    }
  }
  // Fallback without margin if base gets very crowded
  for (let r = 4; r <= 20; r += 2) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (sim.canPlaceBuilding(team, bType, tx, ty)) {
          if (issueCmd(team, { type: CMD_BUILD, unitIds: [builderId], bType, tx, ty, queue: false })) return true;
        }
      }
    }
  }
  return false;
}

function _findNearestUnrefinedGas(sim, x, y) {
  let best = -1;
  let bestD = 26000;
  for (let i = 0; i < sim.rCount; i++) {
    if (!sim.rActive[i] || sim.rType[i] !== RES_GAS || sim.rHasRefinery[i]) continue;
    const rx = sim.rTx[i] * FP + FP;
    const ry = sim.rTy[i] * FP + FP;
    const d = ihypot(rx - x, ry - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function _findNearestActiveGas(sim, x, y) {
  let best = -1;
  let bestD = 24000;
  for (let i = 0; i < sim.rCount; i++) {
    if (!sim.rActive[i] || sim.rType[i] !== RES_GAS || !sim.rHasRefinery[i]) continue;
    const rx = sim.rTx[i] * FP + FP;
    const ry = sim.rTy[i] * FP + FP;
    const d = ihypot(rx - x, ry - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// Find nearest mineral cluster without an existing friendly Command Center.
function _findExpansionSite(sim, team, homeX, homeY) {
  let best = null;
  let bestD = 0x7fffffff;
  for (let i = 0; i < sim.rCount; i++) {
    if (!sim.rActive[i] || sim.rType[i] !== RES_MINERAL) continue;
    const mx = sim.rTx[i] * FP + FP_HALF;
    const my = sim.rTy[i] * FP + FP_HALF;
    // Skip clusters that already have a friendly CC within 14 tiles
    let covered = false;
    for (let b = 0; b < sim.bCount; b++) {
      if (!sim.bAlive[b] || sim.bTeam[b] !== team || sim.bType[b] !== B_CC) continue;
      const cx = sim.bTx[b] * FP + FP + FP_HALF;
      const cy = sim.bTy[b] * FP + FP + FP_HALF;
      if (ihypot(cx - mx, cy - my) < 14 * FP) { covered = true; break; }
    }
    if (covered) continue;
    const dist = ihypot(mx - homeX, my - homeY);
    if (dist < bestD) {
      // Find valid CC placement offset near mineral cluster
      for (let r = 3; r <= 7; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = sim.rTx[i] + dx;
            const ty = sim.rTy[i] + dy;
            if (sim.canPlaceBuilding(team, B_CC, tx, ty)) {
              bestD = dist;
              best = { tx, ty };
              dy = 999; dx = 999; r = 999;
            }
          }
        }
      }
    }
  }
  return best;
}

__exp.createAiState = createAiState;
__exp.cloneAiState = cloneAiState;
__exp.stepAI = stepAI;
  };
  __mods['sim/sim.js'] = function(__exp, __req) {
// Core deterministic 20Hz RTS simulation (strictly integer / fixed-point math).
// Zero floating point, zero Math.sin/cos/atan/sqrt/random, zero wall-clock calls.
const { FP, FP_SHIFT, FP_HALF, imax, imin, iclamp, iabs, idiv, isqrt, ihypot, atan2Int, angleDiff, sinInt, cosInt, DetRng, Hash64 } = __req('sim/fp.js');
const { MAP_W, MAP_H, MAP_TILES, WORLD_W, WORLD_H, MAX_UNITS, MAX_BUILDINGS, MAX_RESOURCES, MAX_PROJECTILES, MAX_QUEUE, TEAM_COUNT, TEAM_BLUE, TEAM_RED, ELE_WATER, ELE_LOW, ELE_HIGH, TILE_BRIDGE, TILE_RAMP, FOG_UNEXPLORED, FOG_SHROUD, FOG_VISIBLE, ARMOR_LIGHT, ARMOR_ARMORED, ARMOR_STRUCTURE, RES_MINERAL, RES_GAS, U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS, B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, BUILDING_DEFS, ORD_NONE, ORD_MOVE, ORD_ATTACK_MOVE, ORD_ATTACK_TARGET, ORD_PATROL, ORD_HOLD, ORD_HARVEST, ORD_RETURN, ORD_BUILD, ORD_REPAIR, ORD_STOP, CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_UNIT, CMD_ATTACK_BLDG, CMD_PATROL, CMD_HOLD, CMD_STOP, CMD_HARVEST, CMD_BUILD, CMD_REPAIR, CMD_TRAIN, CMD_CANCEL_QUEUE, CMD_RALLY, PROJ_TURRET, START_MINERALS, START_GAS, MAX_SUPPLY, HARVEST_MINERAL_AMOUNT, HARVEST_GAS_AMOUNT, HARVEST_MINERAL_TICKS, HARVEST_GAS_TICKS, HIGH_GROUND_MISS_PCT } = __req('sim/defs.js');
const { createMapById } = __req('sim/map.js');
const { FlowCache } = __req('sim/flow.js');
class Simulation {
  constructor(mapId, seed) {
    this.mapId = mapId || 'twin_peaks';
    this.seed = (seed | 0) || 42;
    this.map = createMapById(this.mapId);
    this.rng = new DetRng(this.seed);
    this.hasher = new Hash64();
    this.flow = new FlowCache();

    // Dynamic terrain walkability/buildability copied from map so resets are clean
    this.walkable = new Uint8Array(this.map.walkable);
    this.buildable = new Uint8Array(this.map.buildable);
    this.elevation = new Uint8Array(this.map.elevation);
    this.tileType = new Uint8Array(this.map.tileType);
    this.terrainVersion = 1;

    // Game clock & match state
    this.tick = 0;
    this.winner = -1; // -1 playing, 0 blue, 1 red, 2 draw
    this.nextUnitId = 1;
    this.nextBldgId = 1;

    // Team resources & stats
    this.minerals = new Int32Array(TEAM_COUNT);
    this.gas = new Int32Array(TEAM_COUNT);
    this.supplyUsed = new Int32Array(TEAM_COUNT);
    this.supplyMax = new Int32Array(TEAM_COUNT);
    this.teamKills = new Int32Array(TEAM_COUNT);
    this.teamLosses = new Int32Array(TEAM_COUNT);
    this.teamUnitCount = new Int32Array(TEAM_COUNT);
    this.teamBldgCount = new Int32Array(TEAM_COUNT);
    this.teamGatheredMin = new Int32Array(TEAM_COUNT);
    this.teamGatheredGas = new Int32Array(TEAM_COUNT);

    // Fog of war per team (0 unexplored, 1 shroud, 2 visible)
    this.fog = [new Uint8Array(MAP_TILES), new Uint8Array(MAP_TILES)];
    // Ghost building memory per team: flat map of last seen enemy buildings
    // Each entry: { id, team, type, tx, ty, hp, maxHp }
    this.ghostBuildings = [[], []];
    this.fogOverride = -1; // UI display only (never read by sim/AI!)

    // --- Units SoA ---
    this.uCount = 0; // high water mark
    this.uAlive = new Uint8Array(MAX_UNITS);
    this.uId = new Int32Array(MAX_UNITS);
    this.uTeam = new Uint8Array(MAX_UNITS);
    this.uType = new Uint8Array(MAX_UNITS);
    this.uX = new Int32Array(MAX_UNITS);
    this.uY = new Int32Array(MAX_UNITS);
    this.uPrevX = new Int32Array(MAX_UNITS);
    this.uPrevY = new Int32Array(MAX_UNITS);
    this.uVx = new Int32Array(MAX_UNITS);
    this.uVy = new Int32Array(MAX_UNITS);
    this.uAngle = new Uint8Array(MAX_UNITS);
    this.uPrevAngle = new Uint8Array(MAX_UNITS);
    this.uTurretAngle = new Uint8Array(MAX_UNITS);
    this.uPrevTurretAngle = new Uint8Array(MAX_UNITS);
    this.uHp = new Int32Array(MAX_UNITS);
    this.uCooldown = new Int16Array(MAX_UNITS);
    this.uFlash = new Uint8Array(MAX_UNITS);
    this.uKills = new Int16Array(MAX_UNITS);
    this.uReveal = new Uint8Array(MAX_UNITS); // revealed briefly when firing from high ground

    // Unit orders
    this.uOrder = new Uint8Array(MAX_UNITS);
    this.uOrderX = new Int32Array(MAX_UNITS);
    this.uOrderY = new Int32Array(MAX_UNITS);
    this.uOrderTarget = new Int32Array(MAX_UNITS); // entity ID or resource index
    this.uOrderIsBldg = new Uint8Array(MAX_UNITS);
    this.uOrderBuildType = new Int8Array(MAX_UNITS);
    this.uPatrolAX = new Int32Array(MAX_UNITS);
    this.uPatrolAY = new Int32Array(MAX_UNITS);
    this.uPatrolPhase = new Uint8Array(MAX_UNITS);
    this.uGroupSpread = new Int32Array(MAX_UNITS);

    // Shift-queued orders (up to MAX_QUEUE per unit)
    this.uQLen = new Uint8Array(MAX_UNITS);
    this.uQOrd = new Uint8Array(MAX_UNITS * MAX_QUEUE);
    this.uQX = new Int32Array(MAX_UNITS * MAX_QUEUE);
    this.uQY = new Int32Array(MAX_UNITS * MAX_QUEUE);
    this.uQTarget = new Int32Array(MAX_UNITS * MAX_QUEUE);
    this.uQIsBldg = new Uint8Array(MAX_UNITS * MAX_QUEUE);
    this.uQBuildType = new Int8Array(MAX_UNITS * MAX_QUEUE);

    // Worker cargo / harvest state
    this.uCargoType = new Int8Array(MAX_UNITS); // -1 none, 0 min, 1 gas
    this.uCargoAmt = new Uint8Array(MAX_UNITS);
    this.uHarvestTimer = new Int16Array(MAX_UNITS);
    this.uLastResIdx = new Int16Array(MAX_UNITS);

    // Anti-stuck tracking
    this.uStuckTicks = new Uint16Array(MAX_UNITS);
    this.uCheckX = new Int32Array(MAX_UNITS);
    this.uCheckY = new Int32Array(MAX_UNITS);
    this.uCheckTimer = new Uint8Array(MAX_UNITS);
    this.uUnstuckTicks = new Uint8Array(MAX_UNITS);
    this.uUnstuckSign = new Int8Array(MAX_UNITS);
    this.uHasTarget = new Uint8Array(MAX_UNITS);

    // Quick unitId -> slot lookup (updated on spawn/death)
    this.unitIdToIdx = new Map();
    this.bldgIdToIdx = new Map();

    // --- Buildings SoA ---
    this.bCount = 0;
    this.bAlive = new Uint8Array(MAX_BUILDINGS);
    this.bId = new Int32Array(MAX_BUILDINGS);
    this.bTeam = new Uint8Array(MAX_BUILDINGS);
    this.bType = new Uint8Array(MAX_BUILDINGS);
    this.bTx = new Int16Array(MAX_BUILDINGS);
    this.bTy = new Int16Array(MAX_BUILDINGS);
    this.bHp = new Int32Array(MAX_BUILDINGS);
    this.bBuilt = new Uint8Array(MAX_BUILDINGS);
    this.bBuildProg = new Int32Array(MAX_BUILDINGS);
    this.bCooldown = new Int16Array(MAX_BUILDINGS);
    this.bTurretAngle = new Uint8Array(MAX_BUILDINGS);
    this.bFlash = new Uint8Array(MAX_BUILDINGS);
    this.bKills = new Int16Array(MAX_BUILDINGS);
    this.bGeyserIdx = new Int16Array(MAX_BUILDINGS);
    this.bRallyType = new Uint8Array(MAX_BUILDINGS); // 0 none, 1 ground, 2 resource
    this.bRallyX = new Int32Array(MAX_BUILDINGS);
    this.bRallyY = new Int32Array(MAX_BUILDINGS);
    this.bRallyRes = new Int16Array(MAX_BUILDINGS);
    this.bQLen = new Uint8Array(MAX_BUILDINGS);
    this.bQTypes = new Int8Array(MAX_BUILDINGS * MAX_QUEUE);
    this.bTrainProg = new Int32Array(MAX_BUILDINGS);

    // --- Resources SoA ---
    this.rCount = 0;
    this.rActive = new Uint8Array(MAX_RESOURCES);
    this.rType = new Uint8Array(MAX_RESOURCES);
    this.rTx = new Int16Array(MAX_RESOURCES);
    this.rTy = new Int16Array(MAX_RESOURCES);
    this.rAmount = new Int32Array(MAX_RESOURCES);
    this.rMaxAmount = new Int32Array(MAX_RESOURCES);
    this.rHasRefinery = new Uint8Array(MAX_RESOURCES);

    // --- Projectiles SoA ---
    this.pCount = 0;
    this.pActive = new Uint8Array(MAX_PROJECTILES);
    this.pTeam = new Uint8Array(MAX_PROJECTILES);
    this.pType = new Uint8Array(MAX_PROJECTILES);
    this.pX = new Int32Array(MAX_PROJECTILES);
    this.pY = new Int32Array(MAX_PROJECTILES);
    this.pPrevX = new Int32Array(MAX_PROJECTILES);
    this.pPrevY = new Int32Array(MAX_PROJECTILES);
    this.pStartX = new Int32Array(MAX_PROJECTILES);
    this.pStartY = new Int32Array(MAX_PROJECTILES);
    this.pTargetX = new Int32Array(MAX_PROJECTILES);
    this.pTargetY = new Int32Array(MAX_PROJECTILES);
    this.pTargetId = new Int32Array(MAX_PROJECTILES);
    this.pTargetIsBldg = new Uint8Array(MAX_PROJECTILES);
    this.pProg = new Int16Array(MAX_PROJECTILES);
    this.pDur = new Int16Array(MAX_PROJECTILES);
    this.pDmg = new Int16Array(MAX_PROJECTILES);
    this.pBonusL = new Int16Array(MAX_PROJECTILES);
    this.pBonusA = new Int16Array(MAX_PROJECTILES);
    this.pBonusS = new Int16Array(MAX_PROJECTILES);
    this.pSplash = new Int16Array(MAX_PROJECTILES);
    this.pMiss = new Uint8Array(MAX_PROJECTILES);
    this.pSrcId = new Int32Array(MAX_PROJECTILES);
    this.pSrcIsBldg = new Uint8Array(MAX_PROJECTILES);

    // Spatial hash grid: 64x64 cells of 2x2 tiles (2048 FP each)
    this.gridW = MAP_W >> 1;
    this.gridH = MAP_H >> 1;
    this.gridHead = new Int32Array(this.gridW * this.gridH);
    this.gridNext = new Int32Array(MAX_UNITS);
    this.cellDensity = new Uint16Array(this.gridW * this.gridH);

    // Bridge fast lookup tile mask (1 if bridge tile)
    this.isBridge = new Uint8Array(MAP_TILES);
    for (let i = 0; i < MAP_TILES; i++) {
      if (this.tileType[i] === TILE_BRIDGE) this.isBridge[i] = 1;
    }

    // Visual/audio transient events (excluded from determinism hash & snapshots)
    this.events = [];
    this.recordEvents = false;
    this.alerts = []; // { team, x, y, tick, kind }

    // Last attack-move/battle hotspot tracking (pure integer, optional camera aid)
    this.battleHeat = new Uint16Array(64 * 64);
    this.lastAlertTick = new Int32Array([-1000, -1000]);

    // Optional AI hooks attached by caller (state persisted in snapshot!)
    this.aiStates = [null, null];
    this.noVictoryCheck = false;

    // Load resources from map
    this._initResources();
  }

  _initResources() {
    this.rCount = 0;
    this.rActive.fill(0);
    this.rHasRefinery.fill(0);
    const res = this.map.resources;
    for (let i = 0; i < res.length && i < MAX_RESOURCES; i++) {
      const r = res[i];
      this.rActive[i] = 1;
      this.rType[i] = r.type;
      this.rTx[i] = r.tx;
      this.rTy[i] = r.ty;
      this.rAmount[i] = r.amount;
      this.rMaxAmount[i] = r.amount;
      this.rCount = i + 1;
    }
  }

  // Standard symmetric match start (CC + 8 workers + starting resources)
  setupStandardMatch() {
    this.minerals[0] = START_MINERALS;
    this.minerals[1] = START_MINERALS;
    this.gas[0] = START_GAS;
    this.gas[1] = START_GAS;

    for (let team = 0; team < TEAM_COUNT; team++) {
      const sp = this.map.spawns[team];
      const ccIdx = this.spawnBuilding(team, B_CC, sp.tx, sp.ty, true);
      const cx = (sp.tx + 1) * FP + FP_HALF;
      const cy = (sp.ty + 1) * FP + FP_HALF;
      const nearRes = this.findNearestResource(cx, cy, RES_MINERAL, 18000);
      // Rally CC straight to minerals
      if (ccIdx >= 0 && nearRes >= 0) {
        this.bRallyType[ccIdx] = 2;
        this.bRallyRes[ccIdx] = nearRes;
      }
      // Spawn 8 starting workers arranged nicely toward nearest minerals
      const towardX = nearRes >= 0 ? (this.rTx[nearRes] * FP + FP_HALF - cx) : (team === 0 ? -1000 : 1000);
      const towardY = nearRes >= 0 ? (this.rTy[nearRes] * FP + FP_HALF - cy) : 0;
      const baseAng = atan2Int(towardY, towardX);
      for (let i = 0; i < 8; i++) {
        const ang = (baseAng - 40 + i * 11) & 255;
        const ux = cx + ((cosInt(ang) * 2800) >> FP_SHIFT);
        const uy = cy + ((sinInt(ang) * 2800) >> FP_SHIFT);
        const uIdx = this.spawnUnit(team, U_WORKER, ux, uy);
        if (uIdx >= 0 && nearRes >= 0) {
          // Spread workers across local mineral patches
          const patch = this._pickLocalMineral(cx, cy, i);
          this.uOrder[uIdx] = ORD_HARVEST;
          this.uOrderTarget[uIdx] = patch >= 0 ? patch : nearRes;
          this.uLastResIdx[uIdx] = this.uOrderTarget[uIdx];
        }
      }
    }
    this.recomputeSupplyAndCounts();
    this.updateFog();
  }

  _pickLocalMineral(cx, cy, offset) {
    const candidates = [];
    for (let i = 0; i < this.rCount; i++) {
      if (!this.rActive[i] || this.rType[i] !== RES_MINERAL) continue;
      const rx = this.rTx[i] * FP + FP_HALF;
      const ry = this.rTy[i] * FP + FP_HALF;
      const d = ihypot(rx - cx, ry - cy);
      if (d < 16000) candidates.push({ i, d });
    }
    candidates.sort((a, b) => a.d - b.d || a.i - b.i);
    if (candidates.length === 0) return -1;
    return candidates[offset % candidates.length].i;
  }

  // Spawn 500 vs 500 massive battle for ?stress=1
  setupStressBattle() {
    this.noVictoryCheck = true;
    this.minerals[0] = 0;
    this.minerals[1] = 0;
    this.gas[0] = 0;
    this.gas[1] = 0;
    // Balanced combined-arms mix totaling exactly 500 units per side (1,000 total)
    const comp = [
      [U_RIFLE, 230],
      [U_RANGER, 100],
      [U_VANGUARD, 85],
      [U_TANK, 55],
      [U_ARTILLERY, 30],
    ];
    for (let team = 0; team < 2; team++) {
      const ids = [];
      let rowBaseX = team === 0 ? 50 : 77;
      let cursor = 0;
      for (let c = 0; c < comp.length; c++) {
        const uType = comp[c][0];
        const count = comp[c][1];
        const cols = c === 0 ? 8 : (c === 1 ? 4 : (c === 2 ? 3 : (c === 3 ? 2 : 2)));
        const stepX = team === 0 ? -1050 : 1050;
        const stepY = uType === U_TANK || uType === U_ARTILLERY ? 1200 : 880;
        for (let i = 0; i < count; i++) {
          const col = i % cols;
          const row = (i / cols) | 0;
          const rowsTotal = (((count + cols - 1) / cols) | 0);
          const ux = rowBaseX * FP + col * stepX;
          const uy = 64 * FP + (row - (rowsTotal >> 1)) * stepY;
          const clampedX = iclamp(ux, 3 * FP, (MAP_W - 3) * FP);
          const clampedY = iclamp(uy, 17 * FP, 110 * FP);
          const idx = this.spawnUnit(team, uType, clampedX, clampedY);
          if (idx >= 0) {
            this.uAngle[idx] = team === 0 ? 0 : 128;
            this.uPrevAngle[idx] = this.uAngle[idx];
            this.uTurretAngle[idx] = this.uAngle[idx];
            this.uPrevTurretAngle[idx] = this.uAngle[idx];
            ids.push(this.uId[idx]);
          }
          cursor++;
        }
        rowBaseX += team === 0 ? -(cols + 1) : (cols + 1);
      }
      // Order all 500 units to attack-move toward center enemy line!
      const targetX = team === 0 ? 80 * FP : 47 * FP;
      const targetY = 64 * FP;
      this.issueCommand(team, { type: CMD_ATTACK_MOVE, unitIds: ids, x: targetX, y: targetY, queue: false });
    }
    this.recomputeSupplyAndCounts();
    this.updateFog();
  }

  // Dedicated 500-unit narrow bridge crossing scenario (for ?verify=1).
  setupBridgeTest() {
    this.noVictoryCheck = true;
    const ids = [];
    // Spawn 500 rifle/vanguard/tank mixed army in a tight staging block on the West bank
    const cols = 20;
    const rows = 25;
    let spawned = 0;
    for (let r = 0; r < rows && spawned < 500; r++) {
      for (let c = 0; c < cols && spawned < 500; c++) {
        const type = spawned % 10 === 0 ? U_TANK : (spawned % 4 === 0 ? U_VANGUARD : U_RIFLE);
        const ux = (30 + c) * FP + FP_HALF;
        const uy = (51 + r) * FP + FP_HALF;
        const idx = this.spawnUnit(TEAM_BLUE, type, ux, uy);
        if (idx >= 0) {
          this.uAngle[idx] = 0;
          this.uPrevAngle[idx] = 0;
          ids.push(this.uId[idx]);
          spawned++;
        }
      }
    }
    // Order all 500 to cross the SINGLE 4-tile-wide narrow bridge (x=57..68, y=62..65) to East bank!
    this.issueCommand(TEAM_BLUE, {
      type: CMD_MOVE,
      unitIds: ids,
      x: 92 * FP + FP_HALF,
      y: 63 * FP + FP_HALF,
      queue: false,
    });
    this.recomputeSupplyAndCounts();
    this.updateFog();
    return ids;
  }

  emitEvent(ev) {
    if (!this.recordEvents) return;
    if (this.events.length < 400) this.events.push(ev);
  }

  addAlert(team, x, y, kind) {
    if (this.tick - this.lastAlertTick[team] < 90 && kind === 'attack') return;
    this.lastAlertTick[team] = this.tick;
    if (this.alerts.length >= 12) this.alerts.shift();
    this.alerts.push({ team, x, y, tick: this.tick, kind });
  }

  spawnUnit(team, type, x, y) {
    let slot = -1;
    for (let i = 0; i < MAX_UNITS; i++) {
      if (!this.uAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const d = UNIT_DEFS[type];
    const id = this.nextUnitId++;
    const cx = iclamp(x | 0, FP + d.radius, WORLD_W - FP - d.radius);
    const cy = iclamp(y | 0, FP + d.radius, WORLD_H - FP - d.radius);

    // Ensure spawned on walkable tile
    const tx = cx >> FP_SHIFT;
    const ty = cy >> FP_SHIFT;
    let fx = cx;
    let fy = cy;
    if (!this.walkable[ty * MAP_W + tx]) {
      const ni = this.flow.findNearestWalkable(this.walkable, tx, ty);
      fx = (ni % MAP_W) * FP + FP_HALF;
      fy = ((ni / MAP_W) | 0) * FP + FP_HALF;
    }

    this.uAlive[slot] = 1;
    this.uId[slot] = id;
    this.uTeam[slot] = team;
    this.uType[slot] = type;
    this.uX[slot] = fx;
    this.uY[slot] = fy;
    this.uPrevX[slot] = fx;
    this.uPrevY[slot] = fy;
    this.uVx[slot] = 0;
    this.uVy[slot] = 0;
    const initAng = team === 0 ? 0 : 128;
    this.uAngle[slot] = initAng;
    this.uPrevAngle[slot] = initAng;
    this.uTurretAngle[slot] = initAng;
    this.uPrevTurretAngle[slot] = initAng;
    this.uHp[slot] = d.hp;
    this.uCooldown[slot] = 0;
    this.uFlash[slot] = 0;
    this.uKills[slot] = 0;
    this.uReveal[slot] = 0;

    this.uOrder[slot] = ORD_NONE;
    this.uOrderX[slot] = fx;
    this.uOrderY[slot] = fy;
    this.uOrderTarget[slot] = -1;
    this.uOrderIsBldg[slot] = 0;
    this.uOrderBuildType[slot] = -1;
    this.uPatrolAX[slot] = fx;
    this.uPatrolAY[slot] = fy;
    this.uPatrolPhase[slot] = 0;
    this.uGroupSpread[slot] = 750;
    this.uQLen[slot] = 0;

    this.uCargoType[slot] = -1;
    this.uCargoAmt[slot] = 0;
    this.uHarvestTimer[slot] = 0;
    this.uLastResIdx[slot] = -1;

    this.uStuckTicks[slot] = 0;
    this.uCheckX[slot] = fx;
    this.uCheckY[slot] = fy;
    this.uCheckTimer[slot] = 0;
    this.uUnstuckTicks[slot] = 0;
    this.uUnstuckSign[slot] = (id & 1) ? 1 : -1;
    this.uHasTarget[slot] = 0;

    this.unitIdToIdx.set(id, slot);
    if (slot + 1 > this.uCount) this.uCount = slot + 1;
    return slot;
  }

  killUnit(slot) {
    if (!this.uAlive[slot]) return;
    const team = this.uTeam[slot];
    const type = this.uType[slot];
    const x = this.uX[slot];
    const y = this.uY[slot];
    this.unitIdToIdx.delete(this.uId[slot]);
    this.uAlive[slot] = 0;
    this.teamLosses[team]++;
    this.teamKills[1 - team]++;

    // Heat map for demo camera
    const hx = iclamp(x >> (FP_SHIFT + 1), 0, 63);
    const hy = iclamp(y >> (FP_SHIFT + 1), 0, 63);
    const hi = hy * 64 + hx;
    const add = type >= U_TANK ? 18 : 8;
    this.battleHeat[hi] = imin(65000, this.battleHeat[hi] + add);

    this.emitEvent({ k: 'death', x, y, team, type });
  }

  canPlaceBuilding(team, type, tx, ty) {
    const d = BUILDING_DEFS[type];
    if (tx < 1 || ty < 1 || tx + d.w >= MAP_W - 1 || ty + d.h >= MAP_H - 1) return false;
    // Tech requirement
    if (d.req >= 0 && !this.hasCompletedBuilding(team, d.req)) return false;

    if (d.onGeyser) {
      // Must align cleanly over an active gas geyser without an existing refinery
      for (let i = 0; i < this.rCount; i++) {
        if (this.rActive[i] && this.rType[i] === RES_GAS && !this.rHasRefinery[i]) {
          if (this.rTx[i] === tx && this.rTy[i] === ty) return true;
        }
      }
      return false;
    }

    // All footprint tiles must be buildable & share same elevation
    const baseEle = this.elevation[ty * MAP_W + tx];
    if (baseEle === ELE_WATER) return false;
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (!this.buildable[idx]) return false;
        if (this.elevation[idx] !== baseEle) return false;
      }
    }
    return true;
  }

  hasCompletedBuilding(team, bType) {
    for (let i = 0; i < this.bCount; i++) {
      if (this.bAlive[i] && this.bTeam[i] === team && this.bType[i] === bType && this.bBuilt[i]) {
        return true;
      }
    }
    return false;
  }

  spawnBuilding(team, type, tx, ty, instant) {
    let slot = -1;
    for (let i = 0; i < MAX_BUILDINGS; i++) {
      if (!this.bAlive[i]) { slot = i; break; }
    }
    if (slot < 0) return -1;

    const d = BUILDING_DEFS[type];
    const id = this.nextBldgId++;
    this.bAlive[slot] = 1;
    this.bId[slot] = id;
    this.bTeam[slot] = team;
    this.bType[slot] = type;
    this.bTx[slot] = tx;
    this.bTy[slot] = ty;
    this.bHp[slot] = instant ? d.hp : imax(1, idiv(d.hp, 5));
    this.bBuilt[slot] = instant ? 1 : 0;
    this.bBuildProg[slot] = instant ? d.buildTicks : 0;
    this.bCooldown[slot] = 0;
    this.bTurretAngle[slot] = team === 0 ? 0 : 128;
    this.bFlash[slot] = 0;
    this.bKills[slot] = 0;
    this.bGeyserIdx[slot] = -1;
    this.bRallyType[slot] = 0;
    this.bRallyX[slot] = (tx + d.w) * FP + FP_HALF;
    this.bRallyY[slot] = (ty + d.h) * FP + FP_HALF;
    this.bRallyRes[slot] = -1;
    this.bQLen[slot] = 0;
    this.bTrainProg[slot] = 0;

    if (d.onGeyser) {
      for (let i = 0; i < this.rCount; i++) {
        if (this.rActive[i] && this.rType[i] === RES_GAS && this.rTx[i] === tx && this.rTy[i] === ty) {
          this.rHasRefinery[i] = 1;
          this.bGeyserIdx[slot] = i;
          break;
        }
      }
    }

    // Mark footprint unwalkable & unbuildable
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        this.walkable[idx] = 0;
        this.buildable[idx] = 0;
      }
    }
    this.terrainVersion++;
    this.bldgIdToIdx.set(id, slot);
    if (slot + 1 > this.bCount) this.bCount = slot + 1;
    return slot;
  }

  killBuilding(slot) {
    if (!this.bAlive[slot]) return;
    const d = BUILDING_DEFS[this.bType[slot]];
    const tx = this.bTx[slot];
    const ty = this.bTy[slot];
    const team = this.bTeam[slot];
    const bId = this.bId[slot];

    if (this.bGeyserIdx[slot] >= 0) {
      this.rHasRefinery[this.bGeyserIdx[slot]] = 0;
    }

    // Free footprint (unless geyser stays unwalkable)
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const idx = (ty + dy) * MAP_W + (tx + dx);
        if (!d.onGeyser) {
          this.walkable[idx] = this.map.walkable[idx];
          this.buildable[idx] = this.map.buildable[idx];
        }
      }
    }
    this.terrainVersion++;
    this.bldgIdToIdx.delete(bId);
    this.bAlive[slot] = 0;
    this.teamLosses[team] += 5;
    this.teamKills[1 - team] += 5;

    // Remove ghost if enemy sees destruction
    const gList = this.ghostBuildings[1 - team];
    for (let i = gList.length - 1; i >= 0; i--) {
      if (gList[i].id === bId) gList.splice(i, 1);
    }

    const cx = tx * FP + idiv(d.w * FP, 2);
    const cy = ty * FP + idiv(d.h * FP, 2);
    this.emitEvent({ k: 'bldgDeath', x: cx, y: cy, w: d.w, h: d.h, team });
  }

  // Push a command onto a unit's Shift queue
  _pushUnitOrder(slot, ord, x, y, target, isBldg, buildType) {
    const q = this.uQLen[slot];
    if (q >= MAX_QUEUE) return;
    const base = slot * MAX_QUEUE + q;
    this.uQOrd[base] = ord;
    this.uQX[base] = x;
    this.uQY[base] = y;
    this.uQTarget[base] = target;
    this.uQIsBldg[base] = isBldg;
    this.uQBuildType[base] = buildType;
    this.uQLen[slot] = q + 1;
  }

  _popUnitOrder(slot) {
    const q = this.uQLen[slot];
    if (q <= 0) {
      this.uOrder[slot] = ORD_NONE;
      this.uOrderTarget[slot] = -1;
      return false;
    }
    const base = slot * MAX_QUEUE;
    const ord = this.uQOrd[base];
    const x = this.uQX[base];
    const y = this.uQY[base];
    const target = this.uQTarget[base];
    const isBldg = this.uQIsBldg[base];
    const buildType = this.uQBuildType[base];
    // Shift down
    for (let i = 0; i < q - 1; i++) {
      this.uQOrd[base + i] = this.uQOrd[base + i + 1];
      this.uQX[base + i] = this.uQX[base + i + 1];
      this.uQY[base + i] = this.uQY[base + i + 1];
      this.uQTarget[base + i] = this.uQTarget[base + i + 1];
      this.uQIsBldg[base + i] = this.uQIsBldg[base + i + 1];
      this.uQBuildType[base + i] = this.uQBuildType[base + i + 1];
    }
    this.uQLen[slot] = q - 1;
    this._applyUnitOrder(slot, ord, x, y, target, isBldg, buildType, this.uGroupSpread[slot]);
    return true;
  }

  _applyUnitOrder(slot, ord, x, y, target, isBldg, buildType, spread) {
    this.uOrder[slot] = ord;
    this.uOrderX[slot] = iclamp(x | 0, FP, WORLD_W - FP);
    this.uOrderY[slot] = iclamp(y | 0, FP, WORLD_H - FP);
    this.uOrderTarget[slot] = target | 0;
    this.uOrderIsBldg[slot] = isBldg ? 1 : 0;
    this.uOrderBuildType[slot] = buildType | 0;
    this.uGroupSpread[slot] = spread | 0;
    this.uStuckTicks[slot] = 0;
    this.uUnstuckTicks[slot] = 0;
    this.uCheckX[slot] = this.uX[slot];
    this.uCheckY[slot] = this.uY[slot];
    this.uCheckTimer[slot] = 0;
    if (ord === ORD_PATROL) {
      this.uPatrolAX[slot] = this.uX[slot];
      this.uPatrolAY[slot] = this.uY[slot];
      this.uPatrolPhase[slot] = 0;
    }
    if (ord === ORD_HARVEST && target >= 0 && target < this.rCount) {
      this.uLastResIdx[slot] = target;
    }
  }

  // Unified command entry point used identically by Human player, AI, and Replay playback!
  issueCommand(team, cmd) {
    if (!cmd || team < 0 || team >= TEAM_COUNT) return false;
    const type = cmd.type | 0;

    if (type === CMD_TRAIN) {
      const bIds = cmd.bldgIds || [];
      const unitType = cmd.unitType | 0;
      if (unitType < 0 || unitType >= UNIT_DEFS.length) return false;
      const uDef = UNIT_DEFS[unitType];
      // Sort matching buildings by shortest queue (deterministic tie-break by bId)
      const valid = [];
      for (let i = 0; i < bIds.length; i++) {
        const bi = this.bldgIdToIdx.get(bIds[i]);
        if (bi === undefined || !this.bAlive[bi]) continue;
        if (this.bTeam[bi] !== team || !this.bBuilt[bi]) continue;
        const bDef = BUILDING_DEFS[this.bType[bi]];
        if (bDef.trains.indexOf(unitType) < 0) continue;
        if (this.bQLen[bi] >= MAX_QUEUE) continue;
        valid.push(bi);
      }
      if (valid.length === 0) return false;
      valid.sort((a, b) => this.bQLen[a] - this.bQLen[b] || this.bId[a] - this.bId[b]);
      const chosen = valid[0];
      if (this.minerals[team] < uDef.minerals || this.gas[team] < uDef.gas) return false;
      this.minerals[team] -= uDef.minerals;
      this.gas[team] -= uDef.gas;
      const q = this.bQLen[chosen];
      this.bQTypes[chosen * MAX_QUEUE + q] = unitType;
      this.bQLen[chosen] = q + 1;
      return true;
    }

    if (type === CMD_CANCEL_QUEUE) {
      const bi = this.bldgIdToIdx.get(cmd.bldgId);
      if (bi === undefined || !this.bAlive[bi] || this.bTeam[bi] !== team) return false;
      const slot = cmd.slot | 0;
      const q = this.bQLen[bi];
      if (slot < 0 || slot >= q) return false;
      const base = bi * MAX_QUEUE;
      const uType = this.bQTypes[base + slot];
      const uDef = UNIT_DEFS[uType];
      this.minerals[team] += uDef.minerals;
      this.gas[team] += uDef.gas;
      for (let i = slot; i < q - 1; i++) {
        this.bQTypes[base + i] = this.bQTypes[base + i + 1];
      }
      this.bQLen[bi] = q - 1;
      if (slot === 0) this.bTrainProg[bi] = 0;
      return true;
    }

    if (type === CMD_RALLY) {
      const bIds = cmd.bldgIds || [];
      let ok = false;
      for (let i = 0; i < bIds.length; i++) {
        const bi = this.bldgIdToIdx.get(bIds[i]);
        if (bi === undefined || !this.bAlive[bi] || this.bTeam[bi] !== team) continue;
        if (cmd.resIdx !== undefined && cmd.resIdx >= 0 && cmd.resIdx < this.rCount && this.rActive[cmd.resIdx]) {
          this.bRallyType[bi] = 2;
          this.bRallyRes[bi] = cmd.resIdx;
          this.bRallyX[bi] = this.rTx[cmd.resIdx] * FP + FP_HALF;
          this.bRallyY[bi] = this.rTy[cmd.resIdx] * FP + FP_HALF;
        } else {
          this.bRallyType[bi] = 1;
          this.bRallyRes[bi] = -1;
          this.bRallyX[bi] = iclamp(cmd.x | 0, FP, WORLD_W - FP);
          this.bRallyY[bi] = iclamp(cmd.y | 0, FP, WORLD_H - FP);
        }
        ok = true;
      }
      return ok;
    }

    // Unit orders
    const unitIds = cmd.unitIds || [];
    const queue = !!cmd.queue;
    const validSlots = [];
    for (let i = 0; i < unitIds.length; i++) {
      const si = this.unitIdToIdx.get(unitIds[i]);
      if (si === undefined || !this.uAlive[si] || this.uTeam[si] !== team) continue;
      validSlots.push(si);
    }
    if (validSlots.length === 0) return false;

    // Compute natural arrival radius based on group size so crowds fan out cleanly
    const count = validSlots.length;
    const spread = count <= 1 ? 750 : iclamp(700 + isqrt(count) * 400, 1100, 10000);

    if (type === CMD_BUILD) {
      const bType = cmd.bType | 0;
      if (bType < 0 || bType >= BUILDING_DEFS.length) return false;
      const bDef = BUILDING_DEFS[bType];
      const tx = cmd.tx | 0;
      const ty = cmd.ty | 0;
      // Pick first worker from selection
      let worker = -1;
      let bestDist = 0x7fffffff;
      const bCx = tx * FP + idiv(bDef.w * FP, 2);
      const bCy = ty * FP + idiv(bDef.h * FP, 2);
      for (let i = 0; i < validSlots.length; i++) {
        const si = validSlots[i];
        if (!UNIT_DEFS[this.uType[si]].isWorker) continue;
        const d = ihypot(this.uX[si] - bCx, this.uY[si] - bCy);
        if (d < bestDist) { bestDist = d; worker = si; }
      }
      if (worker < 0) return false;
      if (!this.canPlaceBuilding(team, bType, tx, ty)) return false;
      if (this.minerals[team] < bDef.minerals || this.gas[team] < bDef.gas) return false;
      // Reserve resources & issue build order (worker places foundation on arrival if queued,
      // or right away so footprint reserves cleanly and players see the construction frame!).
      this.minerals[team] -= bDef.minerals;
      this.gas[team] -= bDef.gas;
      const bIdx = this.spawnBuilding(team, bType, tx, ty, false);
      if (bIdx < 0) {
        this.minerals[team] += bDef.minerals;
        this.gas[team] += bDef.gas;
        return false;
      }
      const bId = this.bId[bIdx];
      if (queue && this.uOrder[worker] !== ORD_NONE) {
        this._pushUnitOrder(worker, ORD_BUILD, bCx, bCy, bId, 1, bType);
      } else {
        this.uQLen[worker] = 0;
        this._applyUnitOrder(worker, ORD_BUILD, bCx, bCy, bId, 1, bType, 900);
      }
      return true;
    }

    let ord = ORD_NONE;
    let ox = cmd.x | 0;
    let oy = cmd.y | 0;
    let target = -1;
    let isBldg = 0;

    if (type === CMD_MOVE) ord = ORD_MOVE;
    else if (type === CMD_ATTACK_MOVE) ord = ORD_ATTACK_MOVE;
    else if (type === CMD_ATTACK_UNIT) { ord = ORD_ATTACK_TARGET; target = cmd.targetId | 0; isBldg = 0; }
    else if (type === CMD_ATTACK_BLDG) { ord = ORD_ATTACK_TARGET; target = cmd.targetId | 0; isBldg = 1; }
    else if (type === CMD_PATROL) ord = ORD_PATROL;
    else if (type === CMD_HOLD) ord = ORD_HOLD;
    else if (type === CMD_STOP) ord = ORD_STOP;
    else if (type === CMD_HARVEST) { ord = ORD_HARVEST; target = cmd.resIdx | 0; }
    else if (type === CMD_REPAIR) { ord = ORD_REPAIR; target = cmd.targetId | 0; isBldg = cmd.isBldg ? 1 : 0; }
    else return false;

    for (let i = 0; i < validSlots.length; i++) {
      const si = validSlots[i];
      if (ord === ORD_HARVEST && !UNIT_DEFS[this.uType[si]].isWorker) continue;
      if (ord === ORD_REPAIR && !UNIT_DEFS[this.uType[si]].isWorker) continue;
      if (ord === ORD_STOP || ord === ORD_HOLD) {
        this.uQLen[si] = 0;
        this._applyUnitOrder(si, ord, this.uX[si], this.uY[si], -1, 0, -1, 750);
      } else if (queue && this.uOrder[si] !== ORD_NONE) {
        this._pushUnitOrder(si, ord, ox, oy, target, isBldg, -1);
        this.uGroupSpread[si] = spread;
      } else {
        this.uQLen[si] = 0;
        this._applyUnitOrder(si, ord, ox, oy, target, isBldg, -1, spread);
      }
    }
    return true;
  }

  // --- Core 20Hz Fixed Tick ---
  step() {
    this.tick++;
    this.events.length = 0;

    // 1. Decay battle heatmap gently (pure integer)
    if ((this.tick & 7) === 0) {
      const bh = this.battleHeat;
      for (let i = 0; i < bh.length; i++) {
        if (bh[i] > 0) bh[i] = bh[i] > 4 ? bh[i] - 4 : 0;
      }
    }

    // 2. Snapshot previous positions/angles for 60fps interpolated rendering
    const uc = this.uCount;
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      this.uPrevX[i] = this.uX[i];
      this.uPrevY[i] = this.uY[i];
      this.uPrevAngle[i] = this.uAngle[i];
      this.uPrevTurretAngle[i] = this.uTurretAngle[i];
      if (this.uCooldown[i] > 0) this.uCooldown[i]--;
      if (this.uFlash[i] > 0) this.uFlash[i]--;
      if (this.uReveal[i] > 0) this.uReveal[i]--;
    }
    const pc = this.pCount;
    for (let i = 0; i < pc; i++) {
      if (!this.pActive[i]) continue;
      this.pPrevX[i] = this.pX[i];
      this.pPrevY[i] = this.pY[i];
    }

    // 3. Rebuild spatial hash grid (64x64 cells, O(N))
    this._rebuildSpatialHash();

    // 4. Update fog of war every 4 ticks (5Hz, crisp & fast & deterministic)
    if ((this.tick & 3) === 0) {
      this.updateFog();
    }

    // 5. Recompute supply & team counts
    this.recomputeSupplyAndCounts();

    // 6. Update buildings (production queues + defensive turrets)
    this._stepBuildings();

    // 7. Update units (orders, economy, combat targeting, flow-field steering)
    this._stepUnits();

    // 8. Crowd separation + bridge lane dispersion + wall collision resolution
    this._resolveCrowdAndMove();

    // 9. Update projectiles & apply damage/splash
    this._stepProjectiles();

    // 10. Trim high-water marks cleanly (optional perf hygiene)
    while (this.uCount > 0 && !this.uAlive[this.uCount - 1]) this.uCount--;
    while (this.bCount > 0 && !this.bAlive[this.bCount - 1]) this.bCount--;
    while (this.pCount > 0 && !this.pActive[this.pCount - 1]) this.pCount--;

    // 11. Victory check
    if (!this.noVictoryCheck && this.winner === -1 && this.tick > 20) {
      const b0 = this.teamBldgCount[0];
      const b1 = this.teamBldgCount[1];
      if (b0 === 0 && b1 === 0) this.winner = 2;
      else if (b1 === 0) this.winner = 0;
      else if (b0 === 0) this.winner = 1;
    }
  }

  _rebuildSpatialHash() {
    this.gridHead.fill(-1);
    this.cellDensity.fill(0);
    const uc = this.uCount;
    const gw = this.gridW;
    const shift = FP_SHIFT + 1;
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      const cx = iclamp(this.uX[i] >> shift, 0, gw - 1);
      const cy = iclamp(this.uY[i] >> shift, 0, gw - 1);
      const cell = cy * gw + cx;
      this.gridNext[i] = this.gridHead[cell];
      this.gridHead[cell] = i;
      this.cellDensity[cell]++;
    }
  }

  recomputeSupplyAndCounts() {
    this.supplyUsed[0] = 0; this.supplyUsed[1] = 0;
    this.supplyMax[0] = 0; this.supplyMax[1] = 0;
    this.teamUnitCount[0] = 0; this.teamUnitCount[1] = 0;
    this.teamBldgCount[0] = 0; this.teamBldgCount[1] = 0;

    for (let i = 0; i < this.uCount; i++) {
      if (!this.uAlive[i]) continue;
      const t = this.uTeam[i];
      this.teamUnitCount[t]++;
      this.supplyUsed[t] += UNIT_DEFS[this.uType[i]].supply;
    }
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i]) continue;
      const t = this.bTeam[i];
      this.teamBldgCount[t]++;
      if (this.bBuilt[i]) {
        this.supplyMax[t] += BUILDING_DEFS[this.bType[i]].supply;
      }
    }
    if (this.supplyMax[0] > MAX_SUPPLY) this.supplyMax[0] = MAX_SUPPLY;
    if (this.supplyMax[1] > MAX_SUPPLY) this.supplyMax[1] = MAX_SUPPLY;
  }

  // Reveal circular area respecting high-ground occlusion!
  _revealCircle(fogArr, cxTile, cyTile, radius, viewerEle) {
    const r2 = radius * radius;
    const x0 = imax(0, cxTile - radius);
    const x1 = imin(MAP_W - 1, cxTile + radius);
    const y0 = imax(0, cyTile - radius);
    const y1 = imin(MAP_H - 1, cyTile + radius);
    const ele = this.elevation;
    for (let y = y0; y <= y1; y++) {
      const dy = y - cyTile;
      const dy2 = dy * dy;
      const row = y * MAP_W;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cxTile;
        if (dx * dx + dy2 > r2) continue;
        const idx = row + x;
        // High-ground rule: low ground cannot see onto high ground!
        if (ele[idx] > viewerEle) continue;
        fogArr[idx] = FOG_VISIBLE;
      }
    }
  }

  updateFog() {
    for (let t = 0; t < TEAM_COUNT; t++) {
      const f = this.fog[t];
      for (let i = 0; i < MAP_TILES; i++) {
        if (f[i] === FOG_VISIBLE) f[i] = FOG_SHROUD;
      }
      // Reveal from buildings
      for (let i = 0; i < this.bCount; i++) {
        if (!this.bAlive[i] || this.bTeam[i] !== t) continue;
        const d = BUILDING_DEFS[this.bType[i]];
        const cx = this.bTx[i] + (d.w >> 1);
        const cy = this.bTy[i] + (d.h >> 1);
        const e = this.elevation[cy * MAP_W + cx];
        this._revealCircle(f, cx, cy, d.sight, e);
      }
      // Reveal from units
      for (let i = 0; i < this.uCount; i++) {
        if (!this.uAlive[i] || this.uTeam[i] !== t) continue;
        const d = UNIT_DEFS[this.uType[i]];
        const cx = this.uX[i] >> FP_SHIFT;
        const cy = this.uY[i] >> FP_SHIFT;
        const ti = cy * MAP_W + cx;
        // Units on ramp can peek onto adjacent high ground edge
        const e = this.tileType[ti] === TILE_RAMP ? ELE_HIGH : this.elevation[ti];
        this._revealCircle(f, cx, cy, d.sight, e);
      }

      // Update ghost building memory for team t
      const enemy = 1 - t;
      const gList = this.ghostBuildings[t];
      // Remove ghosts whose tiles are currently visible (will re-add if alive)
      for (let i = gList.length - 1; i >= 0; i--) {
        const g = gList[i];
        const gd = BUILDING_DEFS[g.type];
        const gx = g.tx + (gd.w >> 1);
        const gy = g.ty + (gd.h >> 1);
        if (f[gy * MAP_W + gx] === FOG_VISIBLE) {
          gList.splice(i, 1);
        }
      }
      for (let i = 0; i < this.bCount; i++) {
        if (!this.bAlive[i] || this.bTeam[i] !== enemy) continue;
        const d = BUILDING_DEFS[this.bType[i]];
        const tx = this.bTx[i];
        const ty = this.bTy[i];
        if (this.isRectVisible(t, tx, ty, d.w, d.h)) {
          gList.push({
            id: this.bId[i],
            team: enemy,
            type: this.bType[i],
            tx, ty,
            hp: this.bHp[i],
            maxHp: d.hp,
            built: this.bBuilt[i],
          });
        }
      }
    }
  }

  isTileVisible(team, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
    return this.fog[team][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  isRectVisible(team, tx, ty, w, h) {
    const f = this.fog[team];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (f[(ty + dy) * MAP_W + (tx + dx)] === FOG_VISIBLE) return true;
      }
    }
    return false;
  }

  // Unit visibility helper (includes StarCraft-style brief reveal when shooter fires from high ground)
  isUnitVisibleTo(viewerTeam, unitSlot) {
    if (this.uTeam[unitSlot] === viewerTeam) return true;
    if (this.uReveal[unitSlot] > 0) return true;
    const tx = this.uX[unitSlot] >> FP_SHIFT;
    const ty = this.uY[unitSlot] >> FP_SHIFT;
    return this.fog[viewerTeam][ty * MAP_W + tx] === FOG_VISIBLE;
  }

  _stepBuildings() {
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i]) continue;
      if (this.bFlash[i] > 0) this.bFlash[i]--;
      if (!this.bBuilt[i]) continue;

      const team = this.bTeam[i];
      const bType = this.bType[i];
      const d = BUILDING_DEFS[bType];

      // Production queue
      if (this.bQLen[i] > 0) {
        const base = i * MAX_QUEUE;
        const uType = this.bQTypes[base];
        const uDef = UNIT_DEFS[uType];
        // Wait if supply-capped
        if (this.supplyUsed[team] + uDef.supply <= this.supplyMax[team] || uDef.supply === 0) {
          this.bTrainProg[i]++;
          if (this.bTrainProg[i] >= uDef.buildTicks) {
            this.bTrainProg[i] = 0;
            // Pop queue
            const q = this.bQLen[i];
            for (let k = 0; k < q - 1; k++) this.bQTypes[base + k] = this.bQTypes[base + k + 1];
            this.bQLen[i] = q - 1;
            // Spawn unit near building perimeter facing rally
            const sp = this._findBuildingExit(i);
            const uSlot = this.spawnUnit(team, uType, sp.x, sp.y);
            if (uSlot >= 0) {
              this.supplyUsed[team] += uDef.supply;
              // Apply rally
              if (this.bRallyType[i] === 2 && uDef.isWorker && this.bRallyRes[i] >= 0 && this.rActive[this.bRallyRes[i]]) {
                this._applyUnitOrder(uSlot, ORD_HARVEST, this.rTx[this.bRallyRes[i]] * FP + FP_HALF, this.rTy[this.bRallyRes[i]] * FP + FP_HALF, this.bRallyRes[i], 0, -1, 750);
              } else if (this.bRallyType[i] >= 1) {
                this._applyUnitOrder(uSlot, uDef.isWorker ? ORD_MOVE : ORD_ATTACK_MOVE, this.bRallyX[i], this.bRallyY[i], -1, 0, -1, 1400);
              }
              this.emitEvent({ k: 'train', team, x: sp.x, y: sp.y, type: uType });
            }
          }
        }
      }

      // Defensive turret firing
      if (d.range > 0) {
        if (this.bCooldown[i] > 0) this.bCooldown[i]--;
        if (this.bCooldown[i] <= 0) {
          const cx = this.bTx[i] * FP + idiv(d.w * FP, 2);
          const cy = this.bTy[i] * FP + idiv(d.h * FP, 2);
          const target = this._findEnemyUnitInRange(team, cx, cy, d.range, 0, true);
          if (target >= 0) {
            const tx = this.uX[target];
            const ty = this.uY[target];
            this.bTurretAngle[i] = atan2Int(ty - cy, tx - cx);
            this.bCooldown[i] = d.cooldown;
            this.bFlash[i] = 4;
            const eleFrom = this.elevation[(cy >> FP_SHIFT) * MAP_W + (cx >> FP_SHIFT)];
            const eleTo = this.elevation[(ty >> FP_SHIFT) * MAP_W + (tx >> FP_SHIFT)];
            const miss = eleFrom < eleTo && this.rng.nextInt(100) < HIGH_GROUND_MISS_PCT ? 1 : 0;
            this._spawnProjectile(
              team, PROJ_TURRET, cx, cy, tx, ty, this.uId[target], 0,
              2200, d.dmg, 0, d.bonusArmored, 0, 0, miss, this.bId[i], 1
            );
            this.emitEvent({ k: 'shot', type: PROJ_TURRET, x: cx, y: cy, tx, ty });
          }
        }
      }
    }
  }

  _findBuildingExit(bi) {
    const d = BUILDING_DEFS[this.bType[bi]];
    const tx0 = this.bTx[bi];
    const ty0 = this.bTy[bi];
    const rX = this.bRallyType[bi] >= 1 ? this.bRallyX[bi] : (tx0 + d.w) * FP;
    const rY = this.bRallyType[bi] >= 1 ? this.bRallyY[bi] : (ty0 + d.h) * FP;
    let bestX = (tx0 + d.w) * FP + FP_HALF;
    let bestY = (ty0 + d.h) * FP + FP_HALF;
    let bestD = 0x7fffffff;
    for (let dy = -1; dy <= d.h; dy++) {
      for (let dx = -1; dx <= d.w; dx++) {
        if (dx >= 0 && dx < d.w && dy >= 0 && dy < d.h) continue;
        const x = tx0 + dx;
        const y = ty0 + dy;
        if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) continue;
        if (!this.walkable[y * MAP_W + x]) continue;
        const wx = x * FP + FP_HALF;
        const wy = y * FP + FP_HALF;
        const dist = ihypot(wx - rX, wy - rY);
        if (dist < bestD) { bestD = dist; bestX = wx; bestY = wy; }
      }
    }
    return { x: bestX, y: bestY };
  }

  findNearestResource(x, y, resType, maxDist) {
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < this.rCount; i++) {
      if (!this.rActive[i]) continue;
      if (resType >= 0 && this.rType[i] !== resType) continue;
      if (resType === RES_GAS && !this.rHasRefinery[i]) continue;
      const rx = this.rTx[i] * FP + (this.rType[i] === RES_GAS ? FP : FP_HALF);
      const ry = this.rTy[i] * FP + (this.rType[i] === RES_GAS ? FP : FP_HALF);
      const d = ihypot(rx - x, ry - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  findNearestDropoff(team, x, y, resType) {
    let best = -1;
    let bestD = 0x7fffffff;
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i] || this.bTeam[i] !== team || !this.bBuilt[i]) continue;
      const bType = this.bType[i];
      if (resType === RES_GAS) {
        if (bType !== B_CC && bType !== B_REFINERY) continue;
      } else {
        if (bType !== B_CC) continue;
      }
      const d = BUILDING_DEFS[bType];
      const cx = this.bTx[i] * FP + idiv(d.w * FP, 2);
      const cy = this.bTy[i] * FP + idiv(d.h * FP, 2);
      const dist = ihypot(cx - x, cy - y);
      if (dist < bestD) { bestD = dist; best = i; }
    }
    return best;
  }

  _findEnemyUnitInRange(team, x, y, range, minRange, requireFog) {
    const enemy = 1 - team;
    const gw = this.gridW;
    const shift = FP_SHIFT + 1;
    const cRad = ((range + 2047) >> shift) + 1;
    const cX = x >> shift;
    const cY = y >> shift;
    const x0 = imax(0, cX - cRad);
    const x1 = imin(gw - 1, cX + cRad);
    const y0 = imax(0, cY - cRad);
    const y1 = imin(gw - 1, cY + cRad);

    let bestSlot = -1;
    let bestScore = 0x7fffffff;
    const head = this.gridHead;
    const next = this.gridNext;

    for (let cy = y0; cy <= y1; cy++) {
      const row = cy * gw;
      for (let cx = x0; cx <= x1; cx++) {
        let idx = head[row + cx];
        while (idx !== -1) {
          if (this.uAlive[idx] && this.uTeam[idx] === enemy) {
            if (!requireFog || this.isUnitVisibleTo(team, idx)) {
              const dx = this.uX[idx] - x;
              const dy = this.uY[idx] - y;
              const d = ihypot(dx, dy);
              if (d <= range && d >= minRange) {
                // Prioritize closer enemies (with deterministic unitId tie-break)
                const score = d;
                if (score < bestScore || (score === bestScore && this.uId[idx] < this.uId[bestSlot])) {
                  bestScore = score;
                  bestSlot = idx;
                }
              }
            }
          }
          idx = next[idx];
        }
      }
    }
    return bestSlot;
  }

  _findEnemyBldgInRange(team, x, y, range, minRange) {
    const enemy = 1 - team;
    let best = -1;
    let bestD = range + 1;
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i] || this.bTeam[i] !== enemy) continue;
      const d = BUILDING_DEFS[this.bType[i]];
      const bx0 = this.bTx[i] * FP;
      const by0 = this.bTy[i] * FP;
      const bx1 = bx0 + d.w * FP;
      const by1 = by0 + d.h * FP;
      // Closest point on building rect
      const px = iclamp(x, bx0, bx1);
      const py = iclamp(y, by0, by1);
      const dist = ihypot(px - x, py - y);
      if (dist <= range && dist >= minRange) {
        if (this.isRectVisible(team, this.bTx[i], this.bTy[i], d.w, d.h)) {
          if (dist < bestD) { bestD = dist; best = i; }
        }
      }
    }
    return best;
  }

  _fireUnitWeapon(uSlot, tx, ty, targetId, isBldg) {
    const d = UNIT_DEFS[this.uType[uSlot]];
    const team = this.uTeam[uSlot];
    const ux = this.uX[uSlot];
    const uy = this.uY[uSlot];
    const ang = atan2Int(ty - uy, tx - ux);
    this.uTurretAngle[uSlot] = ang;
    if (this.uType[uSlot] !== U_TANK) this.uAngle[uSlot] = ang;
    this.uCooldown[uSlot] = d.cooldown;
    this.uFlash[uSlot] = 4;

    // High-ground rule: low shooting up into high ground has 30% miss chance!
    // AND shooting reveals the shooter briefly to the defender (StarCraft rule!)
    const uTile = (uy >> FP_SHIFT) * MAP_W + (ux >> FP_SHIFT);
    const tTile = iclamp(ty >> FP_SHIFT, 0, MAP_H - 1) * MAP_W + iclamp(tx >> FP_SHIFT, 0, MAP_W - 1);
    const eleFrom = this.elevation[uTile];
    const eleTo = this.elevation[tTile];
    if (eleFrom > eleTo) this.uReveal[uSlot] = 35; // 1.75s reveal

    const ranged = d.range > 1800;
    const miss = (ranged && eleFrom < eleTo && this.rng.nextInt(100) < HIGH_GROUND_MISS_PCT) ? 1 : 0;

    this._spawnProjectile(
      team, d.projType, ux, uy, tx, ty, targetId, isBldg,
      d.projSpeed, d.dmg, d.bonusLight, d.bonusArmored, d.bonusStruct, d.splash, miss,
      this.uId[uSlot], 0
    );
    this.emitEvent({ k: 'shot', type: d.projType, x: ux, y: uy, tx, ty, unitType: this.uType[uSlot] });
  }

  _spawnProjectile(team, pType, sx, sy, tx, ty, targetId, isBldg, speed, dmg, bL, bA, bS, splash, miss, srcId, srcIsBldg) {
    let slot = -1;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      if (!this.pActive[i]) { slot = i; break; }
    }
    if (slot < 0) return;

    const dist = ihypot(tx - sx, ty - sy);
    const dur = imax(2, iclamp(idiv(dist + speed - 1, speed), 2, 48));
    this.pActive[slot] = 1;
    this.pTeam[slot] = team;
    this.pType[slot] = pType;
    this.pX[slot] = sx; this.pY[slot] = sy;
    this.pPrevX[slot] = sx; this.pPrevY[slot] = sy;
    this.pStartX[slot] = sx; this.pStartY[slot] = sy;
    this.pTargetX[slot] = tx; this.pTargetY[slot] = ty;
    this.pTargetId[slot] = targetId;
    this.pTargetIsBldg[slot] = isBldg;
    this.pProg[slot] = 0;
    this.pDur[slot] = dur;
    this.pDmg[slot] = dmg;
    this.pBonusL[slot] = bL;
    this.pBonusA[slot] = bA;
    this.pBonusS[slot] = bS;
    this.pSplash[slot] = splash;
    this.pMiss[slot] = miss;
    this.pSrcId[slot] = srcId;
    this.pSrcIsBldg[slot] = srcIsBldg;
    if (slot + 1 > this.pCount) this.pCount = slot + 1;
  }

  _stepUnits() {
    const uc = this.uCount;
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      const d = UNIT_DEFS[this.uType[i]];
      const team = this.uTeam[i];
      const ux = this.uX[i];
      const uy = this.uY[i];
      const ord = this.uOrder[i];
      this.uHasTarget[i] = 0;

      // Reset desired velocity
      let desVx = 0;
      let desVy = 0;
      let wantMove = false;
      let goalX = ux;
      let goalY = uy;
      let stopRadius = 500;

      // --- Worker Economy & Construction Orders ---
      if (d.isWorker && ord === ORD_BUILD) {
        const bi = this.bldgIdToIdx.get(this.uOrderTarget[i]);
        if (bi === undefined || !this.bAlive[bi] || this.bBuilt[bi]) {
          // Resume shift queue or find nearest mineral
          if (!this._popUnitOrder(i)) {
            const near = this.findNearestResource(ux, uy, RES_MINERAL, 16000);
            if (near >= 0) this._applyUnitOrder(i, ORD_HARVEST, this.rTx[near] * FP + FP_HALF, this.rTy[near] * FP + FP_HALF, near, 0, -1, 750);
          }
          this.uVx[i] = 0; this.uVy[i] = 0;
          continue;
        }
        const bd = BUILDING_DEFS[this.bType[bi]];
        const bx0 = this.bTx[bi] * FP;
        const by0 = this.bTy[bi] * FP;
        const bx1 = bx0 + bd.w * FP;
        const by1 = by0 + bd.h * FP;
        const px = iclamp(ux, bx0, bx1);
        const py = iclamp(uy, by0, by1);
        const dist = ihypot(px - ux, py - uy);
        if (dist <= 950) {
          this.bBuildProg[bi]++;
          const targetHp = imax(1, idiv(bd.hp * this.bBuildProg[bi], bd.buildTicks));
          if (this.bHp[bi] < targetHp) {
            this.bHp[bi] = imin(bd.hp, this.bHp[bi] + imax(1, idiv(bd.hp, bd.buildTicks)));
          }
          this.uAngle[i] = atan2Int(by0 + idiv(bd.h * FP, 2) - uy, bx0 + idiv(bd.w * FP, 2) - ux);
          if (this.bBuildProg[bi] >= bd.buildTicks) {
            this.bBuilt[bi] = 1;
            this.bHp[bi] = bd.hp;
            this.emitEvent({ k: 'bldgDone', team, x: bx0 + idiv(bd.w * FP, 2), y: by0 + idiv(bd.h * FP, 2), type: this.bType[bi] });
            if (!this._popUnitOrder(i)) {
              const near = this.bType[bi] === B_REFINERY ? this.bGeyserIdx[bi] : this.findNearestResource(ux, uy, RES_MINERAL, 16000);
              if (near >= 0) this._applyUnitOrder(i, ORD_HARVEST, this.rTx[near] * FP + FP_HALF, this.rTy[near] * FP + FP_HALF, near, 0, -1, 750);
            }
          }
        } else {
          wantMove = true;
          goalX = px;
          goalY = py;
          stopRadius = 700;
        }
      } else if (d.isWorker && ord === ORD_REPAIR) {
        const isB = this.uOrderIsBldg[i];
        let done = false;
        let px = ux, py = uy;
        if (isB) {
          const bi = this.bldgIdToIdx.get(this.uOrderTarget[i]);
          if (bi === undefined || !this.bAlive[bi]) done = true;
          else {
            const bd = BUILDING_DEFS[this.bType[bi]];
            if (this.bBuilt[bi] && this.bHp[bi] >= bd.hp) done = true;
            else {
              px = iclamp(ux, this.bTx[bi] * FP, (this.bTx[bi] + bd.w) * FP);
              py = iclamp(uy, this.bTy[bi] * FP, (this.bTy[bi] + bd.h) * FP);
              if (ihypot(px - ux, py - uy) <= 1000) {
                if (!this.bBuilt[bi]) {
                  // Resume construction seamlessly
                  this.bBuildProg[bi]++;
                  const targetHp = imax(1, idiv(bd.hp * this.bBuildProg[bi], bd.buildTicks));
                  if (this.bHp[bi] < targetHp) this.bHp[bi] = imin(bd.hp, targetHp);
                  if (this.bBuildProg[bi] >= bd.buildTicks) {
                    this.bBuilt[bi] = 1;
                    this.bHp[bi] = bd.hp;
                    this.emitEvent({ k: 'bldgDone', team, x: this.bTx[bi] * FP + idiv(bd.w * FP, 2), y: this.bTy[bi] * FP + idiv(bd.h * FP, 2), type: this.bType[bi] });
                    done = true;
                  }
                } else if ((this.tick & 1) === 0 && this.minerals[team] >= 1) {
                  this.bHp[bi] = imin(bd.hp, this.bHp[bi] + 2);
                }
              } else { wantMove = true; goalX = px; goalY = py; stopRadius = 750; }
            }
          }
        } else {
          const ti = this.unitIdToIdx.get(this.uOrderTarget[i]);
          if (ti === undefined || !this.uAlive[ti]) done = true;
          else {
            const td = UNIT_DEFS[this.uType[ti]];
            if (this.uHp[ti] >= td.hp) done = true;
            else {
              px = this.uX[ti]; py = this.uY[ti];
              if (ihypot(px - ux, py - uy) <= 950) {
                if ((this.tick & 1) === 0) this.uHp[ti] = imin(td.hp, this.uHp[ti] + 2);
              } else { wantMove = true; goalX = px; goalY = py; stopRadius = 700; }
            }
          }
        }
        if (done) this._popUnitOrder(i);
      } else if (d.isWorker && ord === ORD_HARVEST) {
        let rIdx = this.uOrderTarget[i];
        if (rIdx < 0 || rIdx >= this.rCount || !this.rActive[rIdx] || (this.rType[rIdx] === RES_GAS && !this.rHasRefinery[rIdx])) {
          // Find next mineral patch nearby
          const nextR = this.findNearestResource(ux, uy, this.uCargoType[i] === RES_GAS ? RES_GAS : RES_MINERAL, 16000);
          if (nextR < 0) {
            this.uOrder[i] = ORD_NONE;
          } else {
            rIdx = nextR;
            this.uOrderTarget[i] = rIdx;
            this.uLastResIdx[i] = rIdx;
          }
        }
        if (this.uOrder[i] === ORD_HARVEST) {
          const rType = this.rType[rIdx];
          const rSize = rType === RES_GAS ? 2 : 1;
          const rx0 = this.rTx[rIdx] * FP;
          const ry0 = this.rTy[rIdx] * FP;
          const px = iclamp(ux, rx0, rx0 + rSize * FP);
          const py = iclamp(uy, ry0, ry0 + rSize * FP);
          const dist = ihypot(px - ux, py - uy);
          if (dist <= 950) {
            this.uAngle[i] = atan2Int(ry0 + idiv(rSize * FP, 2) - uy, rx0 + idiv(rSize * FP, 2) - ux);
            this.uHarvestTimer[i]++;
            const need = rType === RES_GAS ? HARVEST_GAS_TICKS : HARVEST_MINERAL_TICKS;
            if (this.uHarvestTimer[i] >= need) {
              this.uHarvestTimer[i] = 0;
              const take = imin(this.rAmount[rIdx], rType === RES_GAS ? HARVEST_GAS_AMOUNT : HARVEST_MINERAL_AMOUNT);
              this.rAmount[rIdx] -= take;
              this.uCargoType[i] = rType;
              this.uCargoAmt[i] = take;
              if (this.rAmount[rIdx] <= 0) {
                this.rActive[rIdx] = 0;
                if (rType === RES_MINERAL) {
                  const ti = this.rTy[rIdx] * MAP_W + this.rTx[rIdx];
                  this.walkable[ti] = 1;
                  this.buildable[ti] = 1;
                  this.terrainVersion++;
                }
              }
              this.uOrder[i] = ORD_RETURN;
            }
          } else {
            wantMove = true;
            goalX = px;
            goalY = py;
            stopRadius = 700;
          }
        }
      } else if (d.isWorker && ord === ORD_RETURN) {
        const cType = this.uCargoType[i];
        const bi = this.findNearestDropoff(team, ux, uy, cType);
        if (bi < 0) {
          this.uOrder[i] = ORD_NONE;
        } else {
          const bd = BUILDING_DEFS[this.bType[bi]];
          const bx0 = this.bTx[bi] * FP;
          const by0 = this.bTy[bi] * FP;
          const px = iclamp(ux, bx0, bx0 + bd.w * FP);
          const py = iclamp(uy, by0, by0 + bd.h * FP);
          if (ihypot(px - ux, py - uy) <= 1000) {
            if (cType === RES_GAS) {
              this.gas[team] += this.uCargoAmt[i];
              this.teamGatheredGas[team] += this.uCargoAmt[i];
            } else {
              this.minerals[team] += this.uCargoAmt[i];
              this.teamGatheredMin[team] += this.uCargoAmt[i];
            }
            this.uCargoAmt[i] = 0;
            this.uCargoType[i] = -1;
            const back = this.uLastResIdx[i];
            if (back >= 0 && this.rActive[back]) {
              this.uOrder[i] = ORD_HARVEST;
              this.uOrderTarget[i] = back;
            } else {
              const near = this.findNearestResource(ux, uy, cType, 16000);
              if (near >= 0) {
                this.uOrder[i] = ORD_HARVEST;
                this.uOrderTarget[i] = near;
                this.uLastResIdx[i] = near;
              } else {
                this.uOrder[i] = ORD_NONE;
              }
            }
          } else {
            wantMove = true;
            goalX = px;
            goalY = py;
            stopRadius = 750;
          }
        }
      } else {
        // --- Combat & Movement Orders ---
        if (ord === ORD_ATTACK_TARGET) {
          const isB = this.uOrderIsBldg[i];
          let found = false;
          let tx = 0, ty = 0, tRad = 0;
          if (isB) {
            const bi = this.bldgIdToIdx.get(this.uOrderTarget[i]);
            if (bi !== undefined && this.bAlive[bi]) {
              const bd = BUILDING_DEFS[this.bType[bi]];
              tx = iclamp(ux, this.bTx[bi] * FP, (this.bTx[bi] + bd.w) * FP);
              ty = iclamp(uy, this.bTy[bi] * FP, (this.bTy[bi] + bd.h) * FP);
              found = true;
            }
          } else {
            const ti = this.unitIdToIdx.get(this.uOrderTarget[i]);
            if (ti !== undefined && this.uAlive[ti] && (this.isUnitVisibleTo(team, ti) || ihypot(this.uX[ti] - ux, this.uY[ti] - uy) < 9000)) {
              tx = this.uX[ti];
              ty = this.uY[ti];
              tRad = UNIT_DEFS[this.uType[ti]].radius;
              found = true;
            }
          }
          if (!found) {
            this._popUnitOrder(i);
          } else {
            const dist = ihypot(tx - ux, ty - uy);
            if (dist <= d.range + tRad && dist >= d.minRange) {
              this.uHasTarget[i] = 1;
              if (this.uCooldown[i] <= 0) {
                this._fireUnitWeapon(i, tx, ty, this.uOrderTarget[i], isB);
              }
            } else if (dist < d.minRange) {
              // Artillery backing off slightly? Keep stationary so it doesn't wander into death
              this.uHasTarget[i] = 1;
            } else {
              wantMove = true;
              goalX = tx;
              goalY = ty;
              stopRadius = imax(600, d.range - 300);
            }
          }
        } else if (ord === ORD_HOLD) {
          // Never move; engage any enemy in weapon range
          const eu = this._findEnemyUnitInRange(team, ux, uy, d.range, d.minRange, true);
          if (eu >= 0) {
            this.uHasTarget[i] = 1;
            if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, this.uX[eu], this.uY[eu], this.uId[eu], 0);
          } else {
            const eb = this._findEnemyBldgInRange(team, ux, uy, d.range, d.minRange);
            if (eb >= 0) {
              const bd = BUILDING_DEFS[this.bType[eb]];
              const px = iclamp(ux, this.bTx[eb] * FP, (this.bTx[eb] + bd.w) * FP);
              const py = iclamp(uy, this.bTy[eb] * FP, (this.bTy[eb] + bd.h) * FP);
              this.uHasTarget[i] = 1;
              if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, px, py, this.bId[eb], 1);
            }
          }
        } else if (ord === ORD_MOVE) {
          wantMove = true;
          goalX = this.uOrderX[i];
          goalY = this.uOrderY[i];
          stopRadius = this.uGroupSpread[i];
        } else {
          // ORD_ATTACK_MOVE, ORD_PATROL, ORD_STOP, ORD_NONE
          const canAcquire = d.aggro > 0;
          let engaged = false;
          if (canAcquire) {
            // Check weapons range first, then aggro range (except idle stops at slightly smaller leash)
            const acqRange = (ord === ORD_ATTACK_MOVE || ord === ORD_PATROL) ? d.aggro : imin(d.aggro, d.range + 1800);
            let eu = this._findEnemyUnitInRange(team, ux, uy, acqRange, d.minRange, true);
            if (eu >= 0) {
              const ed = ihypot(this.uX[eu] - ux, this.uY[eu] - uy);
              if (ed <= d.range && ed >= d.minRange) {
                this.uHasTarget[i] = 1;
                engaged = true;
                if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, this.uX[eu], this.uY[eu], this.uId[eu], 0);
              } else if (ed > d.range) {
                wantMove = true;
                goalX = this.uX[eu];
                goalY = this.uY[eu];
                stopRadius = d.range - 200;
                this.uHasTarget[i] = 1;
                engaged = true;
              } else if (d.minRange > 0) {
                // Enemy inside Artillery blind spot: check if another target IS inside valid firing range
                const alt = this._findEnemyUnitInRange(team, ux, uy, d.range, d.minRange, true);
                if (alt >= 0) {
                  this.uHasTarget[i] = 1;
                  engaged = true;
                  if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, this.uX[alt], this.uY[alt], this.uId[alt], 0);
                }
              }
            }
            if (!engaged) {
              const eb = this._findEnemyBldgInRange(team, ux, uy, acqRange, d.minRange);
              if (eb >= 0) {
                const bd = BUILDING_DEFS[this.bType[eb]];
                const px = iclamp(ux, this.bTx[eb] * FP, (this.bTx[eb] + bd.w) * FP);
                const py = iclamp(uy, this.bTy[eb] * FP, (this.bTy[eb] + bd.h) * FP);
                const ed = ihypot(px - ux, py - uy);
                if (ed <= d.range && ed >= d.minRange) {
                  this.uHasTarget[i] = 1;
                  engaged = true;
                  if (this.uCooldown[i] <= 0) this._fireUnitWeapon(i, px, py, this.bId[eb], 1);
                } else if (ed > d.range) {
                  wantMove = true;
                  goalX = px;
                  goalY = py;
                  stopRadius = d.range - 200;
                  this.uHasTarget[i] = 1;
                  engaged = true;
                }
              }
            }
          }
          if (!engaged) {
            if (ord === ORD_ATTACK_MOVE) {
              wantMove = true;
              goalX = this.uOrderX[i];
              goalY = this.uOrderY[i];
              stopRadius = this.uGroupSpread[i];
            } else if (ord === ORD_PATROL) {
              wantMove = true;
              goalX = this.uPatrolPhase[i] === 0 ? this.uOrderX[i] : this.uPatrolAX[i];
              goalY = this.uPatrolPhase[i] === 0 ? this.uOrderY[i] : this.uPatrolAY[i];
              stopRadius = imin(this.uGroupSpread[i], 1400);
            }
          }
        }
      }

      // --- Compute desired velocity using Flow Field ---
      if (wantMove) {
        const dxG = goalX - ux;
        const dyG = goalY - uy;
        const distG = ihypot(dxG, dyG);
        const curTile = (uy >> FP_SHIFT) * MAP_W + (ux >> FP_SHIFT);
        const onBridge = this.isBridge[curTile] === 1;

        // Arrival check (NEVER terminate order while still standing on a bridge!)
        const effectiveStop = (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE) && !this.uHasTarget[i]
          ? (onBridge ? 0 : stopRadius)
          : stopRadius;

        if (!this.uHasTarget[i] && distG <= effectiveStop && (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE || ord === ORD_PATROL)) {
          if (ord === ORD_PATROL) {
            this.uPatrolPhase[i] ^= 1;
            this.uStuckTicks[i] = 0;
          } else {
            this._popUnitOrder(i);
          }
          wantMove = false;
        } else {
          // If close AND unobstructed direct sight, steer straight; else sample Flow Field!
          const gTx = iclamp(goalX >> FP_SHIFT, 0, MAP_W - 1);
          const gTy = iclamp(goalY >> FP_SHIFT, 0, MAP_H - 1);
          let dirX = 0;
          let dirY = 0;

          if (distG < 5200 && !onBridge && this._isLineClear(ux, uy, goalX, goalY)) {
            if (distG > 0) {
              dirX = idiv(dxG * 100, distG);
              dirY = idiv(dyG * 100, distG);
            }
          } else {
            const ff = this.flow.get(this.walkable, this.terrainVersion, gTx, gTy);
            dirX = ff.vx[curTile];
            dirY = ff.vy[curTile];
            if (dirX === 0 && dirY === 0 && distG > 0) {
              dirX = idiv(dxG * 100, distG);
              dirY = idiv(dyG * 100, distG);
            }

            // Anti-conga-line bridge lane balancing: if on or approaching a bridge,
            // nudge slightly perpendicular toward the emptier neighboring lane!
            if (onBridge) {
              const tx = ux >> FP_SHIFT;
              const ty = uy >> FP_SHIFT;
              if (iabs(dirX) >= iabs(dirY)) {
                const upFree = ty > 0 && this.walkable[(ty - 1) * MAP_W + tx] && this.isBridge[(ty - 1) * MAP_W + tx];
                const dnFree = ty < MAP_H - 1 && this.walkable[(ty + 1) * MAP_W + tx] && this.isBridge[(ty + 1) * MAP_W + tx];
                if (upFree && dnFree) {
                  // deterministic lane dispersion by unit id
                  const laneOff = ((this.uId[i] % 5) - 2) * 6;
                  dirY += laneOff;
                }
              } else {
                const lFree = tx > 0 && this.walkable[ty * MAP_W + tx - 1] && this.isBridge[ty * MAP_W + tx - 1];
                const rFree = tx < MAP_W - 1 && this.walkable[ty * MAP_W + tx + 1] && this.isBridge[ty * MAP_W + tx + 1];
                if (lFree && rFree) {
                  const laneOff = ((this.uId[i] % 5) - 2) * 6;
                  dirX += laneOff;
                }
              }
            }
          }

          // Anti-stuck watchdog & temporary perpendicular escape impulse (applies to ALL moving orders!)
          if (!this.uHasTarget[i] && wantMove) {
            this.uCheckTimer[i]++;
            if (this.uCheckTimer[i] >= 12) {
              this.uCheckTimer[i] = 0;
              const moved = ihypot(ux - this.uCheckX[i], uy - this.uCheckY[i]);
              this.uCheckX[i] = ux;
              this.uCheckY[i] = uy;
              if (moved < 380) {
                this.uStuckTicks[i] += 12;
                if (this.uStuckTicks[i] >= 24 && !onBridge && distG <= stopRadius + 2400 && (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE || ord === ORD_PATROL)) {
                  // Nearby arrived cluster -> settle cleanly
                  if (ord === ORD_PATROL) this.uPatrolPhase[i] ^= 1;
                  else this._popUnitOrder(i);
                  wantMove = false;
                } else if (this.uStuckTicks[i] >= 24) {
                  // Brief perpendicular dodge to slip past blocker/corner
                  this.uUnstuckTicks[i] = 12;
                  this.uUnstuckSign[i] = ((this.uId[i] + this.uStuckTicks[i]) & 1) ? 1 : -1;
                }
              } else {
                this.uStuckTicks[i] = 0;
              }
            }
            if (this.uUnstuckTicks[i] > 0) {
              this.uUnstuckTicks[i]--;
              const px = -dirY * this.uUnstuckSign[i];
              const py = dirX * this.uUnstuckSign[i];
              dirX = dirX + idiv(px * 3, 4);
              dirY = dirY + idiv(py * 3, 4);
            }
          }

          if (wantMove) {
            const len = ihypot(dirX, dirY);
            if (len > 0) {
              desVx = idiv(dirX * d.speed, len);
              desVy = idiv(dirY * d.speed, len);
              const wantAng = atan2Int(desVy, desVx);
              const diff = angleDiff(this.uAngle[i], wantAng);
              const stepA = iclamp(diff, -d.turnRate, d.turnRate);
              this.uAngle[i] = (this.uAngle[i] + stepA) & 255;
              if (this.uType[i] !== U_TANK) this.uTurretAngle[i] = this.uAngle[i];
            }
          }
        }
      }

      this.uVx[i] = desVx;
      this.uVy[i] = desVy;
    }
  }

  _isLineClear(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = ihypot(dx, dy);
    const steps = idiv(dist, 512) + 1;
    for (let s = 1; s < steps; s++) {
      const px = x0 + idiv(dx * s, steps);
      const py = y0 + idiv(dy * s, steps);
      if (!this._canUnitStandAt(px, py, 260)) return false;
    }
    return true;
  }

  // O(N) spatial-hash separation + perpendicular slip + axis-separated terrain clamp.
  // Prevents stacking/mush AND prevents head-on bridge deadlocks!
  _resolveCrowdAndMove() {
    const uc = this.uCount;
    const gw = this.gridW;
    const shift = FP_SHIFT + 1;
    const head = this.gridHead;
    const next = this.gridNext;

    // 1. Soft separation steering + lateral slip impulse
    for (let i = 0; i < uc; i++) {
      if (!this.uAlive[i]) continue;
      const ri = UNIT_DEFS[this.uType[i]].radius;
      const xi = this.uX[i];
      const yi = this.uY[i];
      const vxi = this.uVx[i];
      const vyi = this.uVy[i];
      const movingI = (vxi !== 0 || vyi !== 0);
      const holdI = this.uOrder[i] === ORD_HOLD;

      const cx = iclamp(xi >> shift, 0, gw - 1);
      const cy = iclamp(yi >> shift, 0, gw - 1);
      const x0 = imax(0, cx - 1);
      const x1 = imin(gw - 1, cx + 1);
      const y0 = imax(0, cy - 1);
      const y1 = imin(gw - 1, cy + 1);

      let sepX = 0;
      let sepY = 0;
      let slipX = 0;
      let slipY = 0;
      let neighbors = 0;

      for (let gy = y0; gy <= y1; gy++) {
        const row = gy * gw;
        for (let gx = x0; gx <= x1; gx++) {
          let j = head[row + gx];
          while (j !== -1) {
            if (j !== i && this.uAlive[j]) {
              const rSum = ri + UNIT_DEFS[this.uType[j]].radius + 70;
              const dx = xi - this.uX[j];
              const dy = yi - this.uY[j];
              if (iabs(dx) < rSum && iabs(dy) < rSum) {
                let d = ihypot(dx, dy);
                if (d < rSum) {
                  let nx, ny;
                  if (d === 0) {
                    const ang = ((this.uId[i] * 37) + (this.uId[j] * 17)) & 255;
                    nx = cosInt(ang);
                    ny = sinInt(ang);
                    d = 1;
                  } else {
                    nx = idiv(dx * FP, d);
                    ny = idiv(dy * FP, d);
                  }
                  const overlap = rSum - d;
                  // Yielding weight: idle non-Hold units yield easily so moving armies flow smoothly!
                  const movingJ = (this.uVx[j] !== 0 || this.uVy[j] !== 0);
                  let wt = 50; // 0..100
                  if (movingI && !movingJ && this.uOrder[j] !== ORD_HOLD) wt = 25;
                  else if (!movingI && movingJ && !holdI) wt = 85;
                  else if (holdI) wt = 10;

                  const push = idiv(overlap * wt, 100);
                  sepX += idiv(nx * push, 3 * FP);
                  sepY += idiv(ny * push, 3 * FP);

                  // Lateral slip when both moving in similar direction (no conga blocking!)
                  if (movingI && movingJ && overlap > 80) {
                    const dot = Math.imul(vxi, this.uVx[j]) + Math.imul(vyi, this.uVy[j]);
                    if (dot > 0) {
                      const sgn = this.uId[i] < this.uId[j] ? 1 : -1;
                      const mag = imin(28, idiv(overlap, 16));
                      slipX += idiv(-ny * mag * sgn, FP);
                      slipY += idiv(nx * mag * sgn, FP);
                    }
                  }
                  neighbors++;
                  if (neighbors >= 12) break;
                }
              }
            }
            j = next[j];
          }
          if (neighbors >= 12) break;
        }
        if (neighbors >= 12) break;
      }

      // Clamp total separation force so units never jitter violently
      const maxPush = movingI ? 140 : 80;
      const sx = iclamp(sepX + slipX, -maxPush, maxPush);
      const sy = iclamp(sepY + slipY, -maxPush, maxPush);
      let mvX = vxi + sx;
      let mvY = vyi + sy;
      // If actively moving, clamp max velocity to 1.25x speed for silky consistency
      const sp = UNIT_DEFS[this.uType[i]].speed;
      const maxV = movingI ? (sp + (sp >> 2)) : maxPush;
      const mLen = ihypot(mvX, mvY);
      if (mLen > maxV && mLen > 0) {
        mvX = idiv(mvX * maxV, mLen);
        mvY = idiv(mvY * maxV, mLen);
      }

      // Axis-separated terrain collision with slide
      const nxPos = xi + mvX;
      const nyPos = yi + mvY;
      let finalX = xi;
      let finalY = yi;
      if (this._canUnitStandAt(nxPos, yi, ri)) finalX = nxPos;
      if (this._canUnitStandAt(finalX, nyPos, ri)) finalY = nyPos;

      // Safety escape if trapped inside unwalkable tile (e.g., building placed overlapping edge)
      if (!this.walkable[(finalY >> FP_SHIFT) * MAP_W + (finalX >> FP_SHIFT)]) {
        const safe = this.flow.findNearestWalkable(this.walkable, finalX >> FP_SHIFT, finalY >> FP_SHIFT);
        finalX = (safe % MAP_W) * FP + FP_HALF;
        finalY = ((safe / MAP_W) | 0) * FP + FP_HALF;
      }

      this.uX[i] = iclamp(finalX, FP + ri, WORLD_W - FP - ri);
      this.uY[i] = iclamp(finalY, FP + ri, WORLD_H - FP - ri);
    }

    // 2. Hard de-overlap projection across 3x3 cells (3 iterations)
    // Guarantees units never collapse into an overlapping mush even at narrow bridge mouths!
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < uc; i++) {
        if (!this.uAlive[i]) continue;
        const ri = UNIT_DEFS[this.uType[i]].radius;
        const xi = this.uX[i];
        const yi = this.uY[i];
        const cx = iclamp(xi >> shift, 0, gw - 1);
        const cy = iclamp(yi >> shift, 0, gw - 1);
        const x0 = imax(0, cx - 1);
        const x1 = imin(gw - 1, cx + 1);
        const y0 = imax(0, cy - 1);
        const y1 = imin(gw - 1, cy + 1);
        let checked = 0;
        for (let gy = y0; gy <= y1; gy++) {
          const row = gy * gw;
          for (let gx = x0; gx <= x1; gx++) {
            let j = head[row + gx];
            while (j !== -1) {
              if (j > i && this.uAlive[j]) {
                const rj = UNIT_DEFS[this.uType[j]].radius;
                const rMin = ri + rj;
                const dx = this.uX[j] - this.uX[i];
                const dy = this.uY[j] - this.uY[i];
                if (iabs(dx) < rMin && iabs(dy) < rMin) {
                  const d = ihypot(dx, dy);
                  if (d < rMin) {
                    let nx, ny;
                    if (d === 0) {
                      const a = (this.uId[i] * 29 + this.uId[j] * 13) & 255;
                      nx = cosInt(a); ny = sinInt(a);
                    } else {
                      nx = idiv(dx * FP, d);
                      ny = idiv(dy * FP, d);
                    }
                    const half = idiv(rMin - d + 1, 2);
                    const ox = idiv(nx * half, FP);
                    const oy = idiv(ny * half, FP);
                    const axi = this.uX[i] - ox;
                    const ayi = this.uY[i] - oy;
                    const axj = this.uX[j] + ox;
                    const ayj = this.uY[j] + oy;
                    if (this._canUnitStandAt(axi, this.uY[i], ri)) this.uX[i] = axi;
                    if (this._canUnitStandAt(this.uX[i], ayi, ri)) this.uY[i] = ayi;
                    if (this._canUnitStandAt(axj, this.uY[j], rj)) this.uX[j] = axj;
                    if (this._canUnitStandAt(this.uX[j], ayj, rj)) this.uY[j] = ayj;
                    checked++;
                    if (checked >= 10) break;
                  }
                }
              }
              j = next[j];
            }
            if (checked >= 10) break;
          }
          if (checked >= 10) break;
        }
      }
    }
  }

  _canUnitStandAt(x, y, radius) {
    // Check compact inner radius so units fit naturally through narrow bridges & doors
    const r = imin(radius, 260);
    const x0 = (x - r) >> FP_SHIFT;
    const x1 = (x + r) >> FP_SHIFT;
    const y0 = (y - r) >> FP_SHIFT;
    const y1 = (y + r) >> FP_SHIFT;
    if (x0 < 1 || y0 < 1 || x1 >= MAP_W - 1 || y1 >= MAP_H - 1) return false;
    return (
      this.walkable[y0 * MAP_W + x0] === 1 &&
      this.walkable[y0 * MAP_W + x1] === 1 &&
      this.walkable[y1 * MAP_W + x0] === 1 &&
      this.walkable[y1 * MAP_W + x1] === 1
    );
  }

  _stepProjectiles() {
    const pc = this.pCount;
    for (let i = 0; i < pc; i++) {
      if (!this.pActive[i]) continue;
      this.pProg[i]++;
      const prog = this.pProg[i];
      const dur = this.pDur[i];

      // Gently track non-mortar target units during flight
      if (this.pSplash[i] === 0 && !this.pTargetIsBldg[i] && this.pTargetId[i] >= 0) {
        const ti = this.unitIdToIdx.get(this.pTargetId[i]);
        if (ti !== undefined && this.uAlive[ti]) {
          this.pTargetX[i] = this.uX[ti];
          this.pTargetY[i] = this.uY[ti];
        }
      }

      if (prog >= dur) {
        this._detonateProjectile(i);
        this.pActive[i] = 0;
      } else {
        this.pX[i] = this.pStartX[i] + idiv((this.pTargetX[i] - this.pStartX[i]) * prog, dur);
        this.pY[i] = this.pStartY[i] + idiv((this.pTargetY[i] - this.pStartY[i]) * prog, dur);
      }
    }
  }

  _applyDamageToUnit(slot, rawDmg, bL, bA, srcTeam, srcId, srcIsBldg, multPct) {
    if (!this.uAlive[slot]) return;
    const d = UNIT_DEFS[this.uType[slot]];
    const bonus = d.armorClass === ARMOR_LIGHT ? bL : bA;
    const dmgBase = imax(1, rawDmg + bonus - d.armor);
    const dmg = imax(1, idiv(dmgBase * multPct, 100));
    this.uHp[slot] -= dmg;
    if (this.uHp[slot] <= 0) {
      if (srcId >= 0) {
        if (srcIsBldg) {
          const bi = this.bldgIdToIdx.get(srcId);
          if (bi !== undefined && this.bAlive[bi]) this.bKills[bi]++;
        } else {
          const si = this.unitIdToIdx.get(srcId);
          if (si !== undefined && this.uAlive[si]) this.uKills[si]++;
        }
      }
      this.killUnit(slot);
    } else if (d.isWorker) {
      this.addAlert(this.uTeam[slot], this.uX[slot], this.uY[slot], 'attack');
    }
  }

  _applyDamageToBldg(slot, rawDmg, bS, srcTeam, multPct) {
    if (!this.bAlive[slot]) return;
    const d = BUILDING_DEFS[this.bType[slot]];
    const dmgBase = imax(1, rawDmg + bS - d.armor);
    const dmg = imax(1, idiv(dmgBase * multPct, 100));
    this.bHp[slot] -= dmg;
    const cx = this.bTx[slot] * FP + idiv(d.w * FP, 2);
    const cy = this.bTy[slot] * FP + idiv(d.h * FP, 2);
    this.addAlert(this.bTeam[slot], cx, cy, 'attack');
    if (this.bHp[slot] <= 0) {
      this.killBuilding(slot);
    }
  }

  _detonateProjectile(pSlot) {
    const team = this.pTeam[pSlot];
    const enemy = 1 - team;
    const tx = this.pTargetX[pSlot];
    const ty = this.pTargetY[pSlot];
    const splash = this.pSplash[pSlot];

    if (this.pMiss[pSlot]) {
      this.emitEvent({ k: 'miss', x: tx, y: ty, team });
      return;
    }

    if (splash > 0) {
      // Area splash via spatial hash
      const gw = this.gridW;
      const shift = FP_SHIFT + 1;
      const cRad = ((splash + 2047) >> shift) + 1;
      const cx0 = imax(0, (tx >> shift) - cRad);
      const cx1 = imin(gw - 1, (tx >> shift) + cRad);
      const cy0 = imax(0, (ty >> shift) - cRad);
      const cy1 = imin(gw - 1, (ty >> shift) + cRad);
      const halfSplash = splash >> 1;

      for (let cy = cy0; cy <= cy1; cy++) {
        const row = cy * gw;
        for (let cx = cx0; cx <= cx1; cx++) {
          let ui = this.gridHead[row + cx];
          while (ui !== -1) {
            const nxt = this.gridNext[ui]; // read before potential killUnit
            if (this.uAlive[ui] && this.uTeam[ui] === enemy) {
              const dist = ihypot(this.uX[ui] - tx, this.uY[ui] - ty);
              if (dist <= splash + UNIT_DEFS[this.uType[ui]].radius) {
                const isDirect = this.uId[ui] === this.pTargetId[pSlot] && !this.pTargetIsBldg[pSlot];
                const pct = isDirect ? 100 : (dist <= halfSplash ? 70 : 40);
                this._applyDamageToUnit(ui, this.pDmg[pSlot], this.pBonusL[pSlot], this.pBonusA[pSlot], team, this.pSrcId[pSlot], this.pSrcIsBldg[pSlot], pct);
              }
            }
            ui = nxt;
          }
        }
      }
      // Buildings caught in mortar/shell splash
      for (let bi = 0; bi < this.bCount; bi++) {
        if (!this.bAlive[bi] || this.bTeam[bi] !== enemy) continue;
        const bd = BUILDING_DEFS[this.bType[bi]];
        const px = iclamp(tx, this.bTx[bi] * FP, (this.bTx[bi] + bd.w) * FP);
        const py = iclamp(ty, this.bTy[bi] * FP, (this.bTy[bi] + bd.h) * FP);
        const dist = ihypot(px - tx, py - ty);
        if (dist <= splash) {
          this._applyDamageToBldg(bi, this.pDmg[pSlot], this.pBonusS[pSlot], team, dist <= halfSplash ? 100 : 55);
        }
      }
      this.emitEvent({ k: 'blast', x: tx, y: ty, splash, type: this.pType[pSlot] });
    } else {
      // Single target hit
      if (this.pTargetIsBldg[pSlot]) {
        const bi = this.bldgIdToIdx.get(this.pTargetId[pSlot]);
        if (bi !== undefined && this.bAlive[bi]) {
          this._applyDamageToBldg(bi, this.pDmg[pSlot], this.pBonusS[pSlot], team, 100);
        }
      } else {
        const ui = this.unitIdToIdx.get(this.pTargetId[pSlot]);
        if (ui !== undefined && this.uAlive[ui]) {
          this._applyDamageToUnit(ui, this.pDmg[pSlot], this.pBonusL[pSlot], this.pBonusA[pSlot], team, this.pSrcId[pSlot], this.pSrcIsBldg[pSlot], 100);
        }
      }
      this.emitEvent({ k: 'hit', x: tx, y: ty, type: this.pType[pSlot] });
    }
  }

  // Deterministic 64-bit FNV-1a hash covering every simulation state variable.
  hashState() {
    const h = this.hasher;
    h.reset();
    h.mix(this.tick);
    h.mix(this.rng.state);
    h.mix(this.winner);
    h.mix(this.terrainVersion);
    h.mix(this.nextUnitId);
    h.mix(this.nextBldgId);

    for (let t = 0; t < TEAM_COUNT; t++) {
      h.mix(this.minerals[t]);
      h.mix(this.gas[t]);
      h.mix(this.supplyUsed[t]);
      h.mix(this.supplyMax[t]);
      h.mix(this.teamKills[t]);
      h.mix(this.teamLosses[t]);
    }

    h.mix(this.uCount);
    for (let i = 0; i < this.uCount; i++) {
      if (!this.uAlive[i]) continue;
      h.mix(i);
      h.mix(this.uId[i]);
      h.mix(this.uTeam[i]);
      h.mix(this.uType[i]);
      h.mix(this.uX[i]);
      h.mix(this.uY[i]);
      h.mix(this.uVx[i]);
      h.mix(this.uVy[i]);
      h.mix(this.uAngle[i]);
      h.mix(this.uTurretAngle[i]);
      h.mix(this.uHp[i]);
      h.mix(this.uCooldown[i]);
      h.mix(this.uKills[i]);
      h.mix(this.uOrder[i]);
      h.mix(this.uOrderX[i]);
      h.mix(this.uOrderY[i]);
      h.mix(this.uOrderTarget[i]);
      h.mix(this.uQLen[i]);
      h.mix(this.uCargoType[i]);
      h.mix(this.uCargoAmt[i]);
      h.mix(this.uHarvestTimer[i]);
      h.mix(this.uStuckTicks[i]);
    }

    h.mix(this.bCount);
    for (let i = 0; i < this.bCount; i++) {
      if (!this.bAlive[i]) continue;
      h.mix(i);
      h.mix(this.bId[i]);
      h.mix(this.bTeam[i]);
      h.mix(this.bType[i]);
      h.mix(this.bTx[i]);
      h.mix(this.bTy[i]);
      h.mix(this.bHp[i]);
      h.mix(this.bBuilt[i]);
      h.mix(this.bBuildProg[i]);
      h.mix(this.bCooldown[i]);
      h.mix(this.bQLen[i]);
      h.mix(this.bTrainProg[i]);
      h.mix(this.bRallyType[i]);
      h.mix(this.bRallyX[i]);
      h.mix(this.bRallyY[i]);
    }

    for (let i = 0; i < this.rCount; i++) {
      h.mix(this.rActive[i]);
      h.mix(this.rAmount[i]);
      h.mix(this.rHasRefinery[i]);
    }

    h.mix(this.pCount);
    for (let i = 0; i < this.pCount; i++) {
      if (!this.pActive[i]) continue;
      h.mix(i);
      h.mix(this.pX[i]);
      h.mix(this.pY[i]);
      h.mix(this.pProg[i]);
      h.mix(this.pTargetId[i]);
      h.mix(this.pMiss[i]);
    }

    // Include fog bit summary (sampled strided or full fast mix — full mix over 32KB takes <0.05ms)
    for (let t = 0; t < TEAM_COUNT; t++) {
      const f = this.fog[t];
      for (let i = 0; i < MAP_TILES; i += 4) {
        h.mix((f[i]) | (f[i + 1] << 2) | (f[i + 2] << 4) | (f[i + 3] << 6));
      }
    }
    return h.hex();
  }
}

__exp.Simulation = Simulation;
  };
  __mods['sim/replay.js'] = function(__exp, __req) {
// Command-only replay system + fast TypedArray snapshot checkpoints for <1s seeking.
const { SNAPSHOT_INTERVAL } = __req('sim/defs.js');
const { Simulation } = __req('sim/sim.js');
const { cloneAiState } = __req('sim/ai.js');

// Capture a complete bit-exact snapshot of simulation state (TypedArray clones).
function captureSnapshot(sim) {
  return {
    tick: sim.tick,
    rngState: sim.rng.state,
    winner: sim.winner,
    nextUnitId: sim.nextUnitId,
    nextBldgId: sim.nextBldgId,
    terrainVersion: sim.terrainVersion,
    noVictoryCheck: sim.noVictoryCheck,

    walkable: sim.walkable.slice(),
    buildable: sim.buildable.slice(),
    minerals: sim.minerals.slice(),
    gas: sim.gas.slice(),
    supplyUsed: sim.supplyUsed.slice(),
    supplyMax: sim.supplyMax.slice(),
    teamKills: sim.teamKills.slice(),
    teamLosses: sim.teamLosses.slice(),
    teamUnitCount: sim.teamUnitCount.slice(),
    teamBldgCount: sim.teamBldgCount.slice(),
    teamGatheredMin: sim.teamGatheredMin.slice(),
    teamGatheredGas: sim.teamGatheredGas.slice(),

    fog0: sim.fog[0].slice(),
    fog1: sim.fog[1].slice(),
    ghost0: sim.ghostBuildings[0].map(g => ({ ...g })),
    ghost1: sim.ghostBuildings[1].map(g => ({ ...g })),
    battleHeat: sim.battleHeat.slice(),
    lastAlertTick: sim.lastAlertTick.slice(),

    uCount: sim.uCount,
    uAlive: sim.uAlive.slice(0, sim.uCount),
    uId: sim.uId.slice(0, sim.uCount),
    uTeam: sim.uTeam.slice(0, sim.uCount),
    uType: sim.uType.slice(0, sim.uCount),
    uX: sim.uX.slice(0, sim.uCount),
    uY: sim.uY.slice(0, sim.uCount),
    uVx: sim.uVx.slice(0, sim.uCount),
    uVy: sim.uVy.slice(0, sim.uCount),
    uAngle: sim.uAngle.slice(0, sim.uCount),
    uTurretAngle: sim.uTurretAngle.slice(0, sim.uCount),
    uHp: sim.uHp.slice(0, sim.uCount),
    uCooldown: sim.uCooldown.slice(0, sim.uCount),
    uFlash: sim.uFlash.slice(0, sim.uCount),
    uKills: sim.uKills.slice(0, sim.uCount),
    uReveal: sim.uReveal.slice(0, sim.uCount),
    uOrder: sim.uOrder.slice(0, sim.uCount),
    uOrderX: sim.uOrderX.slice(0, sim.uCount),
    uOrderY: sim.uOrderY.slice(0, sim.uCount),
    uOrderTarget: sim.uOrderTarget.slice(0, sim.uCount),
    uOrderIsBldg: sim.uOrderIsBldg.slice(0, sim.uCount),
    uOrderBuildType: sim.uOrderBuildType.slice(0, sim.uCount),
    uPatrolAX: sim.uPatrolAX.slice(0, sim.uCount),
    uPatrolAY: sim.uPatrolAY.slice(0, sim.uCount),
    uPatrolPhase: sim.uPatrolPhase.slice(0, sim.uCount),
    uGroupSpread: sim.uGroupSpread.slice(0, sim.uCount),
    uQLen: sim.uQLen.slice(0, sim.uCount),
    uQOrd: sim.uQOrd.slice(0, sim.uCount * 5),
    uQX: sim.uQX.slice(0, sim.uCount * 5),
    uQY: sim.uQY.slice(0, sim.uCount * 5),
    uQTarget: sim.uQTarget.slice(0, sim.uCount * 5),
    uQIsBldg: sim.uQIsBldg.slice(0, sim.uCount * 5),
    uQBuildType: sim.uQBuildType.slice(0, sim.uCount * 5),
    uCargoType: sim.uCargoType.slice(0, sim.uCount),
    uCargoAmt: sim.uCargoAmt.slice(0, sim.uCount),
    uHarvestTimer: sim.uHarvestTimer.slice(0, sim.uCount),
    uLastResIdx: sim.uLastResIdx.slice(0, sim.uCount),
    uStuckTicks: sim.uStuckTicks.slice(0, sim.uCount),
    uCheckX: sim.uCheckX.slice(0, sim.uCount),
    uCheckY: sim.uCheckY.slice(0, sim.uCount),
    uCheckTimer: sim.uCheckTimer.slice(0, sim.uCount),
    uUnstuckTicks: sim.uUnstuckTicks.slice(0, sim.uCount),
    uUnstuckSign: sim.uUnstuckSign.slice(0, sim.uCount),
    uHasTarget: sim.uHasTarget.slice(0, sim.uCount),

    bCount: sim.bCount,
    bAlive: sim.bAlive.slice(0, sim.bCount),
    bId: sim.bId.slice(0, sim.bCount),
    bTeam: sim.bTeam.slice(0, sim.bCount),
    bType: sim.bType.slice(0, sim.bCount),
    bTx: sim.bTx.slice(0, sim.bCount),
    bTy: sim.bTy.slice(0, sim.bCount),
    bHp: sim.bHp.slice(0, sim.bCount),
    bBuilt: sim.bBuilt.slice(0, sim.bCount),
    bBuildProg: sim.bBuildProg.slice(0, sim.bCount),
    bCooldown: sim.bCooldown.slice(0, sim.bCount),
    bTurretAngle: sim.bTurretAngle.slice(0, sim.bCount),
    bFlash: sim.bFlash.slice(0, sim.bCount),
    bKills: sim.bKills.slice(0, sim.bCount),
    bGeyserIdx: sim.bGeyserIdx.slice(0, sim.bCount),
    bRallyType: sim.bRallyType.slice(0, sim.bCount),
    bRallyX: sim.bRallyX.slice(0, sim.bCount),
    bRallyY: sim.bRallyY.slice(0, sim.bCount),
    bRallyRes: sim.bRallyRes.slice(0, sim.bCount),
    bQLen: sim.bQLen.slice(0, sim.bCount),
    bQTypes: sim.bQTypes.slice(0, sim.bCount * 5),
    bTrainProg: sim.bTrainProg.slice(0, sim.bCount),

    rCount: sim.rCount,
    rActive: sim.rActive.slice(0, sim.rCount),
    rAmount: sim.rAmount.slice(0, sim.rCount),
    rHasRefinery: sim.rHasRefinery.slice(0, sim.rCount),

    pCount: sim.pCount,
    pActive: sim.pActive.slice(0, sim.pCount),
    pTeam: sim.pTeam.slice(0, sim.pCount),
    pType: sim.pType.slice(0, sim.pCount),
    pX: sim.pX.slice(0, sim.pCount),
    pY: sim.pY.slice(0, sim.pCount),
    pStartX: sim.pStartX.slice(0, sim.pCount),
    pStartY: sim.pStartY.slice(0, sim.pCount),
    pTargetX: sim.pTargetX.slice(0, sim.pCount),
    pTargetY: sim.pTargetY.slice(0, sim.pCount),
    pTargetId: sim.pTargetId.slice(0, sim.pCount),
    pTargetIsBldg: sim.pTargetIsBldg.slice(0, sim.pCount),
    pProg: sim.pProg.slice(0, sim.pCount),
    pDur: sim.pDur.slice(0, sim.pCount),
    pDmg: sim.pDmg.slice(0, sim.pCount),
    pBonusL: sim.pBonusL.slice(0, sim.pCount),
    pBonusA: sim.pBonusA.slice(0, sim.pCount),
    pBonusS: sim.pBonusS.slice(0, sim.pCount),
    pSplash: sim.pSplash.slice(0, sim.pCount),
    pMiss: sim.pMiss.slice(0, sim.pCount),
    pSrcId: sim.pSrcId.slice(0, sim.pCount),
    pSrcIsBldg: sim.pSrcIsBldg.slice(0, sim.pCount),

    aiStates: [cloneAiState(sim.aiStates[0]), cloneAiState(sim.aiStates[1])],
  };
}
function restoreSnapshot(sim, s) {
  sim.tick = s.tick;
  sim.rng.state = s.rngState;
  sim.winner = s.winner;
  sim.nextUnitId = s.nextUnitId;
  sim.nextBldgId = s.nextBldgId;
  sim.terrainVersion = s.terrainVersion;
  sim.noVictoryCheck = s.noVictoryCheck;
  sim.flow.clear();

  sim.walkable.set(s.walkable);
  sim.buildable.set(s.buildable);
  sim.minerals.set(s.minerals);
  sim.gas.set(s.gas);
  sim.supplyUsed.set(s.supplyUsed);
  sim.supplyMax.set(s.supplyMax);
  sim.teamKills.set(s.teamKills);
  sim.teamLosses.set(s.teamLosses);
  sim.teamUnitCount.set(s.teamUnitCount);
  sim.teamBldgCount.set(s.teamBldgCount);
  sim.teamGatheredMin.set(s.teamGatheredMin);
  sim.teamGatheredGas.set(s.teamGatheredGas);

  sim.fog[0].set(s.fog0);
  sim.fog[1].set(s.fog1);
  sim.ghostBuildings[0] = s.ghost0.map(g => ({ ...g }));
  sim.ghostBuildings[1] = s.ghost1.map(g => ({ ...g }));
  sim.battleHeat.set(s.battleHeat);
  sim.lastAlertTick.set(s.lastAlertTick);

  sim.uCount = s.uCount;
  sim.uAlive.fill(0);
  sim.uAlive.set(s.uAlive);
  sim.uId.set(s.uId);
  sim.uTeam.set(s.uTeam);
  sim.uType.set(s.uType);
  sim.uX.set(s.uX); sim.uPrevX.set(s.uX);
  sim.uY.set(s.uY); sim.uPrevY.set(s.uY);
  sim.uVx.set(s.uVx);
  sim.uVy.set(s.uVy);
  sim.uAngle.set(s.uAngle); sim.uPrevAngle.set(s.uAngle);
  sim.uTurretAngle.set(s.uTurretAngle); sim.uPrevTurretAngle.set(s.uTurretAngle);
  sim.uHp.set(s.uHp);
  sim.uCooldown.set(s.uCooldown);
  sim.uFlash.set(s.uFlash);
  sim.uKills.set(s.uKills);
  sim.uReveal.set(s.uReveal);
  sim.uOrder.set(s.uOrder);
  sim.uOrderX.set(s.uOrderX);
  sim.uOrderY.set(s.uOrderY);
  sim.uOrderTarget.set(s.uOrderTarget);
  sim.uOrderIsBldg.set(s.uOrderIsBldg);
  sim.uOrderBuildType.set(s.uOrderBuildType);
  sim.uPatrolAX.set(s.uPatrolAX);
  sim.uPatrolAY.set(s.uPatrolAY);
  sim.uPatrolPhase.set(s.uPatrolPhase);
  sim.uGroupSpread.set(s.uGroupSpread);
  sim.uQLen.set(s.uQLen);
  sim.uQOrd.set(s.uQOrd);
  sim.uQX.set(s.uQX);
  sim.uQY.set(s.uQY);
  sim.uQTarget.set(s.uQTarget);
  sim.uQIsBldg.set(s.uQIsBldg);
  sim.uQBuildType.set(s.uQBuildType);
  sim.uCargoType.set(s.uCargoType);
  sim.uCargoAmt.set(s.uCargoAmt);
  sim.uHarvestTimer.set(s.uHarvestTimer);
  sim.uLastResIdx.set(s.uLastResIdx);
  sim.uStuckTicks.set(s.uStuckTicks);
  sim.uCheckX.set(s.uCheckX);
  sim.uCheckY.set(s.uCheckY);
  sim.uCheckTimer.set(s.uCheckTimer);
  sim.uUnstuckTicks.set(s.uUnstuckTicks);
  sim.uUnstuckSign.set(s.uUnstuckSign);
  sim.uHasTarget.set(s.uHasTarget);

  sim.unitIdToIdx.clear();
  for (let i = 0; i < sim.uCount; i++) {
    if (sim.uAlive[i]) sim.unitIdToIdx.set(sim.uId[i], i);
  }

  sim.bCount = s.bCount;
  sim.bAlive.fill(0);
  sim.bAlive.set(s.bAlive);
  sim.bId.set(s.bId);
  sim.bTeam.set(s.bTeam);
  sim.bType.set(s.bType);
  sim.bTx.set(s.bTx);
  sim.bTy.set(s.bTy);
  sim.bHp.set(s.bHp);
  sim.bBuilt.set(s.bBuilt);
  sim.bBuildProg.set(s.bBuildProg);
  sim.bCooldown.set(s.bCooldown);
  sim.bTurretAngle.set(s.bTurretAngle);
  sim.bFlash.set(s.bFlash);
  sim.bKills.set(s.bKills);
  sim.bGeyserIdx.set(s.bGeyserIdx);
  sim.bRallyType.set(s.bRallyType);
  sim.bRallyX.set(s.bRallyX);
  sim.bRallyY.set(s.bRallyY);
  sim.bRallyRes.set(s.bRallyRes);
  sim.bQLen.set(s.bQLen);
  sim.bQTypes.set(s.bQTypes);
  sim.bTrainProg.set(s.bTrainProg);

  sim.bldgIdToIdx.clear();
  for (let i = 0; i < sim.bCount; i++) {
    if (sim.bAlive[i]) sim.bldgIdToIdx.set(sim.bId[i], i);
  }

  sim.rCount = s.rCount;
  sim.rActive.set(s.rActive);
  sim.rAmount.set(s.rAmount);
  sim.rHasRefinery.set(s.rHasRefinery);

  sim.pCount = s.pCount;
  sim.pActive.fill(0);
  sim.pActive.set(s.pActive);
  sim.pTeam.set(s.pTeam);
  sim.pType.set(s.pType);
  sim.pX.set(s.pX); sim.pPrevX.set(s.pX);
  sim.pY.set(s.pY); sim.pPrevY.set(s.pY);
  sim.pStartX.set(s.pStartX);
  sim.pStartY.set(s.pStartY);
  sim.pTargetX.set(s.pTargetX);
  sim.pTargetY.set(s.pTargetY);
  sim.pTargetId.set(s.pTargetId);
  sim.pTargetIsBldg.set(s.pTargetIsBldg);
  sim.pProg.set(s.pProg);
  sim.pDur.set(s.pDur);
  sim.pDmg.set(s.pDmg);
  sim.pBonusL.set(s.pBonusL);
  sim.pBonusA.set(s.pBonusA);
  sim.pBonusS.set(s.pBonusS);
  sim.pSplash.set(s.pSplash);
  sim.pMiss.set(s.pMiss);
  sim.pSrcId.set(s.pSrcId);
  sim.pSrcIsBldg.set(s.pSrcIsBldg);

  sim.aiStates = [cloneAiState(s.aiStates[0]), cloneAiState(s.aiStates[1])];
  sim.events.length = 0;
}

// Command-only Replay Recorder (no snapshots inside exported JSON!).
class ReplayRecorder {
  constructor(mapId, seed, mode) {
    this.version = 1;
    this.mapId = mapId;
    this.seed = seed | 0;
    this.mode = mode || 'pvai';
    this.commands = []; // { tick, team, cmd }
    this.totalTicks = 0;
    this.winner = -1;
    this.snapshots = new Map(); // tick -> snapshot (in-memory only!)
  }

  record(tick, team, cmd) {
    // Store minimal immutable copy of command only
    const copy = {};
    for (const k in cmd) {
      const v = cmd[k];
      copy[k] = Array.isArray(v) ? v.slice() : v;
    }
    this.commands.push({ tick: tick | 0, team: team | 0, cmd: copy });
  }

  maybeCheckpoint(sim) {
    if (sim.tick % SNAPSHOT_INTERVAL === 0 && !this.snapshots.has(sim.tick)) {
      this.snapshots.set(sim.tick, captureSnapshot(sim));
    }
  }

  toJSON() {
    // Command-only JSON export (zero snapshots!)
    return JSON.stringify({
      version: this.version,
      mapId: this.mapId,
      seed: this.seed,
      mode: this.mode,
      totalTicks: this.totalTicks,
      winner: this.winner,
      commands: this.commands,
    });
  }

  static fromJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj.seed !== 'number' || !Array.isArray(obj.commands)) {
      throw new Error('올바르지 않은 리플레이 파일 형식입니다.');
    }
    const r = new ReplayRecorder(obj.mapId || 'twin_peaks', obj.seed | 0, obj.mode || 'pvai');
    r.version = obj.version || 1;
    r.totalTicks = obj.totalTicks | 0;
    r.winner = typeof obj.winner === 'number' ? obj.winner : -1;
    r.commands = obj.commands;
    return r;
  }
}

// Replay Player with checkpoint caching for <1s random-access timeline seeking.
class ReplayPlayer {
  constructor(replayData) {
    this.data = replayData;
    this.sim = new Simulation(replayData.mapId, replayData.seed);
    this.sim.setupStandardMatch();

    // Sort commands by tick stably
    this.commands = replayData.commands.slice().sort((a, b) => a.tick - b.tick);
    this.cmdCursor = 0;

    // Cache snapshots in memory (tick -> snapshot)
    this.snapshots = new Map();
    this.snapshots.set(0, captureSnapshot(this.sim));
    this.killTicks = []; // Optional timeline marker ticks (populated lazily)
    this.playing = true;
    this.speed = 1;
  }

  get totalTicks() {
    if (this.data.totalTicks > 0) return this.data.totalTicks;
    const last = this.commands.length ? this.commands[this.commands.length - 1].tick : 0;
    return Math.max(last + 100, this.sim.tick);
  }

  // Advance simulation by one tick applying recorded commands scheduled for that tick.
  stepOne() {
    const t = this.sim.tick;
    while (this.cmdCursor < this.commands.length && this.commands[this.cmdCursor].tick === t) {
      const e = this.commands[this.cmdCursor++];
      this.sim.issueCommand(e.team, e.cmd);
    }
    const prevKills = this.sim.teamKills[0] + this.sim.teamKills[1];
    this.sim.step();
    if (this.sim.teamKills[0] + this.sim.teamKills[1] > prevKills && this.killTicks.length < 400) {
      this.killTicks.push(this.sim.tick);
    }
    if (this.sim.tick % SNAPSHOT_INTERVAL === 0 && !this.snapshots.has(this.sim.tick)) {
      this.snapshots.set(this.sim.tick, captureSnapshot(this.sim));
    }
  }

  // Build checkpoints up front (fast slice/step) so scrubbing anywhere takes <100ms!
  preindex(maxTicks, onProgress) {
    const limit = Math.min(maxTicks || this.totalTicks, 24000);
    while (this.sim.tick < limit) {
      this.stepOne();
      if (onProgress && (this.sim.tick % 600 === 0)) onProgress(this.sim.tick, limit);
    }
  }

  // Seek to any target tick using the closest earlier cached snapshot (bit-exact!).
  seekTo(targetTick) {
    const goal = Math.max(0, Math.min(targetTick | 0, this.totalTicks));
    let bestSnapTick = 0;
    for (const k of this.snapshots.keys()) {
      if (k <= goal && k > bestSnapTick) bestSnapTick = k;
    }
    restoreSnapshot(this.sim, this.snapshots.get(bestSnapTick));
    // Re-position command cursor to first command >= sim.tick
    let lo = 0, hi = this.commands.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.commands[mid].tick < this.sim.tick) lo = mid + 1;
      else hi = mid;
    }
    this.cmdCursor = lo;

    while (this.sim.tick < goal) {
      this.stepOne();
    }
    return this.sim.tick;
  }
}

__exp.captureSnapshot = captureSnapshot;
__exp.restoreSnapshot = restoreSnapshot;
__exp.ReplayRecorder = ReplayRecorder;
__exp.ReplayPlayer = ReplayPlayer;
  };
  __mods['audio.js'] = function(__exp, __req) {
// Procedural Web Audio synthesizer with polyphony throttling (zero external files).
const { PROJ_BULLET, PROJ_RAIL, PROJ_AUTO, PROJ_SHELL, PROJ_MORTAR, PROJ_TURRET } = __req('sim/defs.js');
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.noiseBuf = null;
    this.muted = false;
    this.lastPlayed = new Map();
    this.volume = 0.28;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 6;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      // Shared white noise buffer for gunfire & explosions
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, len);
      const data = buf.getChannelData(0);
      let s = 1234567;
      for (let i = 0; i < len; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        data[i] = ((s >>> 8) / 0x800000) - 1;
      }
      this.noiseBuf = buf;
    } catch (_) {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  _canPlay(key, minMs) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) || 0;
    if (now - prev < minMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  _tone(freq0, freq1, dur, type, gainVal, delay = 0) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.comp);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, filterFreq, gainVal, filterType = 'lowpass', delay = 0) {
    if (!this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreq * 0.25), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.comp);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  playShot(projType, distScale = 1) {
    const vol = Math.max(0.05, Math.min(1, distScale));
    if (projType === PROJ_BULLET) {
      if (!this._canPlay('bullet', 68)) return;
      this._noise(0.045, 2200, 0.08 * vol, 'bandpass');
    } else if (projType === PROJ_RAIL) {
      if (!this._canPlay('rail', 95)) return;
      this._tone(1320, 180, 0.14, 'sawtooth', 0.07 * vol);
      this._tone(660, 110, 0.12, 'triangle', 0.05 * vol);
    } else if (projType === PROJ_AUTO) {
      if (!this._canPlay('auto', 75)) return;
      this._noise(0.06, 1200, 0.1 * vol, 'bandpass');
      this._tone(240, 80, 0.05, 'square', 0.04 * vol);
    } else if (projType === PROJ_SHELL) {
      if (!this._canPlay('shell', 110)) return;
      this._noise(0.16, 620, 0.18 * vol, 'lowpass');
      this._tone(145, 38, 0.18, 'triangle', 0.16 * vol);
    } else if (projType === PROJ_MORTAR) {
      if (!this._canPlay('mortar', 180)) return;
      this._noise(0.22, 480, 0.16 * vol, 'lowpass');
      this._tone(110, 42, 0.25, 'sine', 0.14 * vol);
    } else if (projType === PROJ_TURRET) {
      if (!this._canPlay('turret', 100)) return;
      this._noise(0.08, 1600, 0.11 * vol, 'bandpass');
      this._tone(360, 110, 0.08, 'sawtooth', 0.05 * vol);
    }
  }

  playBlast(big = false, distScale = 1) {
    const vol = Math.max(0.06, Math.min(1, distScale));
    if (!this._canPlay(big ? 'bigblast' : 'blast', big ? 130 : 95)) return;
    this._noise(big ? 0.36 : 0.2, big ? 420 : 680, (big ? 0.26 : 0.16) * vol, 'lowpass');
    this._tone(big ? 92 : 120, 26, big ? 0.34 : 0.18, 'sine', (big ? 0.24 : 0.12) * vol);
  }

  playDeath(heavy = false, distScale = 1) {
    const vol = Math.max(0.05, Math.min(1, distScale));
    if (!this._canPlay('death', heavy ? 120 : 80)) return;
    if (heavy) {
      this._noise(0.32, 520, 0.22 * vol, 'lowpass');
      this._tone(130, 32, 0.28, 'sawtooth', 0.12 * vol);
    } else {
      this._noise(0.08, 900, 0.08 * vol, 'bandpass');
    }
  }

  playSelect() {
    if (!this._canPlay('select', 45)) return;
    this._tone(520, 740, 0.045, 'sine', 0.08);
  }

  playOrder(attack = false) {
    if (!this._canPlay('order', 55)) return;
    if (attack) {
      this._tone(380, 260, 0.06, 'sawtooth', 0.07);
      this._tone(520, 340, 0.08, 'triangle', 0.06, 0.04);
    } else {
      this._tone(640, 880, 0.05, 'sine', 0.07);
    }
  }

  playError() {
    if (!this._canPlay('err', 140)) return;
    this._tone(190, 140, 0.11, 'square', 0.08);
  }

  playBuildDone() {
    if (!this._canPlay('bdone', 250)) return;
    this._tone(440, 440, 0.09, 'triangle', 0.09, 0);
    this._tone(554, 554, 0.09, 'triangle', 0.09, 0.08);
    this._tone(659, 659, 0.16, 'triangle', 0.1, 0.16);
  }

  playAlert() {
    if (!this._canPlay('alert', 2200)) return;
    this._tone(740, 520, 0.12, 'triangle', 0.1, 0);
    this._tone(740, 520, 0.14, 'triangle', 0.1, 0.15);
  }
}

__exp.SoundEngine = SoundEngine;
  };
  __mods['sprites.js'] = function(__exp, __req) {
// Procedural offscreen terrain baker & rotated unit/building sprite atlas.
// Zero external images; all art synthesized in Canvas2D at boot.
const { MAP_W, MAP_H, TILE_GRASS, TILE_WATER, TILE_CLIFF, TILE_RAMP, TILE_BRIDGE, TILE_HIGH, ELE_HIGH, ELE_WATER, U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, BUILDING_DEFS } = __req('sim/defs.js');
const TILE_PX = 24;
const UNIT_DIRS = 32;
const SPR_CELL = 40; // pixels per cell in unit atlas

const TEAM_PAL = [
  { main: '#339dff', dark: '#154e8a', light: '#99d5ff', glow: '#58f3ff', trim: '#dbeeff' },
  { main: '#ff5247', dark: '#8d1f1b', light: '#ffafa3', glow: '#ffaa3b', trim: '#ffe6e2' },
];
function bakeTerrainCanvas(map) {
  const c = document.createElement('canvas');
  c.width = MAP_W * TILE_PX;
  c.height = MAP_H * TILE_PX;
  const ctx = c.getContext('2d');

  // Precompute tile colors and draw base terrain
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const idx = y * MAP_W + x;
      const tt = map.tileType[idx];
      const n = map.decor[idx];
      const px = x * TILE_PX;
      const py = y * TILE_PX;

      if (tt === TILE_WATER) {
        // Layered abyssal teal-blue water
        const depth = ((x + y) & 1) ? 0 : 1;
        const g = 34 + (n & 7) + depth * 2;
        const b = 56 + (n & 15) + depth * 4;
        ctx.fillStyle = `rgb(14, ${g}, ${b})`;
        ctx.fillRect(px, py, TILE_PX, TILE_PX);

        // Shoreline foam / concrete bank edge if adjacent to land
        const nearL = x > 0 && map.tileType[idx - 1] !== TILE_WATER;
        const nearR = x < MAP_W - 1 && map.tileType[idx + 1] !== TILE_WATER;
        const nearU = y > 0 && map.tileType[idx - MAP_W] !== TILE_WATER;
        const nearD = y < MAP_H - 1 && map.tileType[idx + MAP_W] !== TILE_WATER;
        if (nearL) { ctx.fillStyle = 'rgba(130, 195, 220, 0.35)'; ctx.fillRect(px, py, 3, TILE_PX); ctx.fillStyle = '#364148'; ctx.fillRect(px, py, 1, TILE_PX); }
        if (nearR) { ctx.fillStyle = 'rgba(130, 195, 220, 0.35)'; ctx.fillRect(px + TILE_PX - 3, py, 3, TILE_PX); ctx.fillStyle = '#364148'; ctx.fillRect(px + TILE_PX - 1, py, 1, TILE_PX); }
        if (nearU) { ctx.fillStyle = 'rgba(130, 195, 220, 0.38)'; ctx.fillRect(px, py, TILE_PX, 4); }
        if (nearD) { ctx.fillStyle = 'rgba(80, 135, 165, 0.3)'; ctx.fillRect(px, py + TILE_PX - 3, TILE_PX, 3); }
        continue;
      }

      if (tt === TILE_BRIDGE) {
        // Steel-truss narrow tactical bridge with lane markings & hazard edges
        ctx.fillStyle = '#3d454e';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        // Steel decking ribs
        ctx.fillStyle = '#30373f';
        ctx.fillRect(px + 2, py, 2, TILE_PX);
        ctx.fillRect(px + 10, py, 2, TILE_PX);
        ctx.fillRect(px + 18, py, 2, TILE_PX);
        // Subtle metallic plate sheen
        ctx.fillStyle = 'rgba(180, 200, 215, 0.08)';
        ctx.fillRect(px + 4, py + 2, TILE_PX - 8, TILE_PX - 4);
        // Dashed tactical lane line across bridge center
        const brU = y > 0 && map.tileType[idx - MAP_W] === TILE_BRIDGE;
        const brD = y < MAP_H - 1 && map.tileType[idx + MAP_W] === TILE_BRIDGE;
        if (!brU) {
          // North guardrail + amber hazard stripe
          ctx.fillStyle = '#1f2429';
          ctx.fillRect(px, py, TILE_PX, 4);
          ctx.fillStyle = '#d9a429';
          for (let s = 0; s < TILE_PX; s += 8) ctx.fillRect(px + s, py + 1, 4, 2);
        } else {
          ctx.fillStyle = 'rgba(220, 232, 240, 0.28)';
          ctx.fillRect(px + 4, py, 7, 1);
          ctx.fillRect(px + 15, py, 7, 1);
        }
        if (!brD) {
          ctx.fillStyle = '#1f2429';
          ctx.fillRect(px, py + TILE_PX - 4, TILE_PX, 4);
          ctx.fillStyle = '#d9a429';
          for (let s = 0; s < TILE_PX; s += 8) ctx.fillRect(px + s, py + TILE_PX - 3, 4, 2);
        }
        continue;
      }

      if (tt === TILE_RAMP) {
        // Sloped stone-steel ramp with chevrons
        ctx.fillStyle = '#5c5b50';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        ctx.fillStyle = '#6f6c5e';
        ctx.fillRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.fillStyle = 'rgba(255, 240, 200, 0.14)';
        ctx.fillRect(px, py + 6, TILE_PX, 2);
        ctx.fillRect(px, py + 14, TILE_PX, 2);
        ctx.fillStyle = 'rgba(20, 22, 18, 0.28)';
        ctx.fillRect(px, py + 8, TILE_PX, 2);
        ctx.fillRect(px, py + 16, TILE_PX, 2);
        continue;
      }

      if (tt === TILE_HIGH || tt === TILE_CLIFF) {
        // Elevated sandstone-slate plateau (smooth subtle variation)
        const v = (n & 7) - 4;
        const p2 = (((x >> 2) * 7 + (y >> 2) * 11) & 3) - 1;
        ctx.fillStyle = `rgb(${88 + v + p2 * 2}, ${85 + v + p2 * 2}, ${72 + v + p2})`;
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        if ((n & 7) === 0) {
          ctx.fillStyle = 'rgba(255, 245, 215, 0.05)';
          ctx.fillRect(px + 2, py + 2, 11, 7);
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
        ctx.fillRect(px, py, TILE_PX, 1);
        ctx.fillRect(px, py, 1, TILE_PX);
        if (tt === TILE_CLIFF) {
          ctx.fillStyle = '#4a4539';
          ctx.fillRect(px, py, TILE_PX, TILE_PX);
          ctx.fillStyle = '#686150';
          ctx.fillRect(px + 1, py + 1, TILE_PX - 2, 9);
          ctx.fillStyle = '#2d2a22';
          ctx.fillRect(px, py + 12, TILE_PX, TILE_PX - 12);
          ctx.fillStyle = '#7e7663';
          ctx.fillRect(px + 2, py + 2, 9, 2);
          ctx.fillRect(px + 13, py + 5, 8, 2);
          ctx.fillStyle = '#211f19';
          ctx.fillRect(px + 4, py + 16, 13, 3);
        }
        continue;
      }

      // Low ground: smooth organic tactical olive-slate earth (low visual noise for unit clarity!)
      const tone = (n & 7) - 4;
      const patch = (((x >> 3) * 13 + (y >> 3) * 29) & 3) - 1;
      const r = 46 + tone + patch * 2;
      const g = 56 + tone + patch * 2;
      const b = 47 + tone + patch;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(px, py, TILE_PX, TILE_PX);

      if ((n & 15) === 1) {
        ctx.fillStyle = 'rgba(92, 108, 84, 0.18)';
        ctx.fillRect(px + (n & 8), py + ((n >> 2) & 8), 6, 4);
      } else if ((n & 31) === 9) {
        ctx.fillStyle = 'rgba(18, 24, 18, 0.22)';
        ctx.fillRect(px + 7, py + 13, 3, 2);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
      ctx.fillRect(px, py, TILE_PX, 1);
      ctx.fillRect(px, py, 1, TILE_PX);

      // Cast subtle shadow south-east from adjacent high-ground cliff
      const hiU = y > 0 && map.elevation[idx - MAP_W] === ELE_HIGH;
      const hiL = x > 0 && map.elevation[idx - 1] === ELE_HIGH;
      if (hiU) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.fillRect(px, py, TILE_PX, 8);
      }
      if (hiL) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(px, py, 6, TILE_PX);
      }
    }
  }

  return c;
}

// Bake static 128x128 minimap terrain image
function bakeMinimapTerrain(map) {
  const c = document.createElement('canvas');
  c.width = MAP_W;
  c.height = MAP_H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  for (let i = 0; i < MAP_W * MAP_H; i++) {
    const tt = map.tileType[i];
    let r = 46, g = 58, b = 46;
    if (tt === TILE_WATER) { r = 18; g = 52; b = 82; }
    else if (tt === TILE_BRIDGE) { r = 132; g = 140; b = 152; }
    else if (tt === TILE_RAMP) { r = 122; g = 114; b = 94; }
    else if (tt === TILE_CLIFF) { r = 64; g = 58; b = 48; }
    else if (tt === TILE_HIGH) { r = 98; g = 94; b = 78; }
    const p = i * 4;
    d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Draw a single unit facing right (+X) centered at (0,0) in logical sprite coords.
function drawUnitShape(ctx, type, pal, isTurretOnly) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (type === U_WORKER) {
    // Industrial exo-suit worker
    ctx.fillStyle = '#d9b338';
    ctx.strokeStyle = '#0c1117';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-6.5, -6.5, 13, 13, 3);
    ctx.fill();
    ctx.stroke();
    // Team stripe
    ctx.fillStyle = pal.main;
    ctx.fillRect(-5, -4, 5, 8);
    // Mining arms
    ctx.fillStyle = '#8b98a6';
    ctx.fillRect(4, -6, 6, 3);
    ctx.fillRect(4, 3, 6, 3);
    // Cockpit visor
    ctx.fillStyle = pal.glow;
    ctx.fillRect(1.5, -3.5, 3.5, 7);
    return;
  }

  if (type === U_RIFLE) {
    // Armored Marine / Trooper silhouette
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.5;
    // Shoulder pauldrons
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.ellipse(-1, -5.5, 4.5, 3.2, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-1, 5.5, 4.5, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Gun barrel
    ctx.fillStyle = '#b4c2cf';
    ctx.fillRect(1, 2.2, 9.5, 2.6);
    ctx.strokeRect(1, 2.2, 9.5, 2.6);
    // Armor torso
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Helmet highlight & visor
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.arc(1.2, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.glow;
    ctx.fillRect(2.5, -2.2, 2.6, 4.4);
    return;
  }

  if (type === U_RANGER) {
    // Sleek Anti-Armor Railgunner
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.5;
    // Cloak/backpack
    ctx.fillStyle = '#2b3440';
    ctx.fillRect(-7, -5, 6, 10);
    ctx.strokeRect(-7, -5, 6, 10);
    // Long glowing railgun barrel
    ctx.fillStyle = '#5a6878';
    ctx.fillRect(-1, -1.5, 14.5, 3.2);
    ctx.strokeRect(-1, -1.5, 14.5, 3.2);
    ctx.fillStyle = pal.glow;
    ctx.fillRect(3, -0.7, 10, 1.4);
    // Hooded torso
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(4.5, 0);
    ctx.lineTo(-4, -5.5);
    ctx.lineTo(-5.5, 0);
    ctx.lineTo(-4, 5.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.trim;
    ctx.beginPath();
    ctx.arc(0.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (type === U_VANGUARD) {
    // Fast twin-thruster hover-skimmer / raider
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.6;
    // Thruster glow
    ctx.fillStyle = '#6cf7ff';
    ctx.fillRect(-11, -5, 3.5, 3);
    ctx.fillRect(-11, 2, 3.5, 3);
    // Swept angular hull
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-2, -8.5);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-2, 8.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Top armor plate
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-1, -5.2);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-1, 5.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Twin autocannons
    ctx.fillStyle = '#cad6e2';
    ctx.fillRect(3, -5.5, 6.5, 2);
    ctx.fillRect(3, 3.5, 6.5, 2);
    // Canopy
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.ellipse(2, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (type === U_TANK) {
    if (!isTurretOnly) {
      // Heavy tracked tank hull
      ctx.strokeStyle = '#0b1016';
      ctx.lineWidth = 1.7;
      // Left/right treads
      ctx.fillStyle = '#242930';
      ctx.fillRect(-12, -10, 24, 5);
      ctx.strokeRect(-12, -10, 24, 5);
      ctx.fillRect(-12, 5, 24, 5);
      ctx.strokeRect(-12, 5, 24, 5);
      // Chassis
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.roundRect(-10, -7, 20, 14, 2);
      ctx.fill(); ctx.stroke();
      // Armor deck
      ctx.fillStyle = pal.main;
      ctx.fillRect(-7.5, -5.5, 15, 11);
      // Front headlight / chevron
      ctx.fillStyle = pal.trim;
      ctx.fillRect(8, -4.5, 1.8, 9);
      return;
    } else {
      // Rotating heavy cannon turret
      ctx.strokeStyle = '#0b1016';
      ctx.lineWidth = 1.6;
      // Cannon barrel
      ctx.fillStyle = '#798796';
      ctx.fillRect(2, -2.2, 14.5, 4.4);
      ctx.strokeRect(2, -2.2, 14.5, 4.4);
      ctx.fillStyle = '#c8d6e4';
      ctx.fillRect(14, -2.8, 3, 5.6);
      ctx.strokeRect(14, -2.8, 3, 5.6);
      // Turret housing
      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.roundRect(-6.5, -5.5, 12, 11, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.light;
      ctx.fillRect(-3.5, -3.5, 6, 4);
      ctx.fillStyle = '#1b222a';
      ctx.beginPath();
      ctx.arc(-1, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
  }

  if (type === U_ARTILLERY) {
    // Wide tracked siege mortar / howitzer
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.7;
    // Heavy treads
    ctx.fillStyle = '#242930';
    ctx.fillRect(-12, -10.5, 23, 4.5);
    ctx.strokeRect(-12, -10.5, 23, 4.5);
    ctx.fillRect(-12, 6, 23, 4.5);
    ctx.strokeRect(-12, 6, 23, 4.5);
    // Outrigger spades
    ctx.fillStyle = '#53606e';
    ctx.fillRect(-14, -7.5, 3, 15);
    // Carriage
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-10, -7, 19, 14, 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.fillRect(-8, -5, 13, 10);
    // Elevated long siege barrel
    ctx.fillStyle = '#8b99a8';
    ctx.fillRect(-4, -3, 20, 6);
    ctx.strokeRect(-4, -3, 20, 6);
    ctx.fillStyle = '#d9b338';
    ctx.fillRect(10, -3.4, 3.2, 6.8);
    ctx.fillStyle = pal.glow;
    ctx.fillRect(-2, -1.2, 4, 2.4);
  }
}
function bakeSpriteAtlases() {
  // Atlas layout: rows = (team * 7 + slot), where slot 0..5 = units, slot 6 = tank turret
  // cols = UNIT_DIRS (32)
  const rows = 2 * 7;
  const canvas = document.createElement('canvas');
  canvas.width = UNIT_DIRS * SPR_CELL;
  canvas.height = rows * SPR_CELL;
  const ctx = canvas.getContext('2d');

  for (let team = 0; team < 2; team++) {
    const pal = TEAM_PAL[team];
    for (let slot = 0; slot < 7; slot++) {
      const isTurret = slot === 6;
      const uType = isTurret ? U_TANK : slot;
      const rowY = (team * 7 + slot) * SPR_CELL;
      for (let dir = 0; dir < UNIT_DIRS; dir++) {
        const ang = (dir / UNIT_DIRS) * Math.PI * 2;
        const cx = dir * SPR_CELL + SPR_CELL / 2;
        const cy = rowY + SPR_CELL / 2;

        // Soft drop shadow (skip for tank turret separate pass)
        if (!isTurret) {
          ctx.save();
          ctx.translate(cx + 2, cy + 2.5);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
          ctx.beginPath();
          const rx = uType >= U_TANK ? 13 : (uType === U_VANGUARD ? 10 : 7.5);
          const ry = uType >= U_TANK ? 10 : (uType === U_VANGUARD ? 8 : 6.5);
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        drawUnitShape(ctx, uType, pal, isTurret);
        ctx.restore();
      }
    }
  }

  // Also pre-bake static building base sprites (without turret for B_TURRET)
  const bldgCanvases = [[], []];
  for (let team = 0; team < 2; team++) {
    const pal = TEAM_PAL[team];
    for (let bt = 0; bt < BUILDING_DEFS.length; bt++) {
      const d = BUILDING_DEFS[bt];
      const w = d.w * TILE_PX;
      const h = d.h * TILE_PX;
      const bc = document.createElement('canvas');
      bc.width = w;
      bc.height = h;
      const bctx = bc.getContext('2d');
      drawBuildingSprite(bctx, bt, w, h, pal);
      bldgCanvases[team].push(bc);
    }
  }

  return { unitAtlas: canvas, bldgCanvases, teamPal: TEAM_PAL };
}

function drawBuildingSprite(ctx, bt, w, h, pal) {
  // Base cast shadow pad
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(4, 5, w - 4, h - 4);

  // Concrete steel foundation
  ctx.fillStyle = '#363d46';
  ctx.strokeStyle = '#0d1218';
  ctx.lineWidth = 2;
  ctx.fillRect(2, 2, w - 6, h - 6);
  ctx.strokeRect(2, 2, w - 6, h - 6);

  // Inner metallic deck
  ctx.fillStyle = '#4e5966';
  ctx.fillRect(6, 6, w - 14, h - 14);

  if (bt === B_CC) {
    // Command Center: armored command bastion with central blue/red dome & landing pad
    ctx.fillStyle = pal.dark;
    ctx.fillRect(10, 10, w - 22, h - 22);
    ctx.fillStyle = '#627080';
    ctx.fillRect(16, 16, w - 34, h - 34);
    // Corner bastions
    ctx.fillStyle = pal.main;
    ctx.fillRect(6, 6, 14, 14);
    ctx.fillRect(w - 22, 6, 14, 14);
    ctx.fillRect(6, h - 22, 14, 14);
    ctx.fillRect(w - 22, h - 22, 14, 14);
    // Central glowing core
    ctx.fillStyle = '#1b242e';
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 7, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (bt === B_DEPOT) {
    ctx.fillStyle = '#2d353e';
    ctx.fillRect(8, 8, w - 18, h - 18);
    ctx.fillStyle = pal.main;
    ctx.fillRect(10, 10, w - 22, 8);
    ctx.fillRect(10, h - 20, w - 22, 8);
    ctx.fillStyle = '#d9a429';
    ctx.fillRect(w / 2 - 6, h / 2 - 5, 10, 8);
    return;
  }

  if (bt === B_REFINERY) {
    // Gas extractor dome + pipes
    ctx.fillStyle = '#2a3836';
    ctx.fillRect(6, 6, w - 14, h - 14);
    ctx.fillStyle = '#38d984';
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0e241b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.fillRect(6, 6, 12, 10);
    ctx.fillRect(w - 20, h - 18, 12, 10);
    return;
  }

  if (bt === B_BARRACKS) {
    // Rectangular troop bay with glowing hangar gate
    ctx.fillStyle = pal.dark;
    ctx.fillRect(8, 8, w - 18, h - 18);
    ctx.fillStyle = pal.main;
    ctx.fillRect(8, 8, w - 18, 9);
    ctx.fillStyle = '#222a33';
    ctx.fillRect(16, h / 2 - 4, w - 34, 16);
    ctx.fillStyle = pal.glow;
    ctx.fillRect(18, 22, w - 38, 3);
    // Roof vents
    ctx.fillStyle = '#738294';
    ctx.fillRect(14, 11, 10, 4);
    ctx.fillRect(w - 26, 11, 10, 4);
    return;
  }

  if (bt === B_FACTORY) {
    // Wide armored factory with heavy gantry & vehicle bay
    ctx.fillStyle = '#2f3640';
    ctx.fillRect(8, 8, w - 18, h - 18);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(10, 10, w - 22, 18);
    ctx.fillStyle = pal.main;
    ctx.fillRect(10, 10, w - 22, 7);
    // Hazard yellow bay stripes
    ctx.fillStyle = '#d9a429';
    for (let x = 14; x < w - 18; x += 10) {
      ctx.fillRect(x, h - 22, 6, 3);
    }
    ctx.fillStyle = '#1b2026';
    ctx.fillRect(16, 30, w - 34, h - 54);
    // Smokestacks
    ctx.fillStyle = '#6c7a88';
    ctx.fillRect(12, 14, 9, 9);
    ctx.fillRect(w - 23, 14, 9, 9);
    return;
  }

  if (bt === B_TURRET) {
    // Reinforced gun platform (rotating cannon drawn dynamically!)
    ctx.fillStyle = '#333b44';
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c1117';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

__exp.bakeTerrainCanvas = bakeTerrainCanvas;
__exp.bakeMinimapTerrain = bakeMinimapTerrain;
__exp.bakeSpriteAtlases = bakeSpriteAtlases;
__exp.TILE_PX = TILE_PX;
__exp.UNIT_DIRS = UNIT_DIRS;
__exp.SPR_CELL = SPR_CELL;
  };
  __mods['renderer.js'] = function(__exp, __req) {
// 60fps interpolated Canvas2D renderer with zero per-unit save/restore overhead.
const { FP, FP_SHIFT, FP_HALF } = __req('sim/fp.js');
const { MAP_W, MAP_H, WORLD_W, WORLD_H, FOG_UNEXPLORED, FOG_SHROUD, FOG_VISIBLE, RES_MINERAL, RES_GAS, U_WORKER, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS, B_TURRET, BUILDING_DEFS, PROJ_BULLET, PROJ_RAIL, PROJ_AUTO, PROJ_SHELL, PROJ_MORTAR, PROJ_TURRET, ORD_NONE, ORD_MOVE, ORD_ATTACK_MOVE, ORD_PATROL, ORD_HARVEST } = __req('sim/defs.js');
const { TILE_PX, UNIT_DIRS, SPR_CELL, bakeTerrainCanvas, bakeMinimapTerrain, bakeSpriteAtlases } = __req('sprites.js');
class Renderer {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.miniCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas.getContext('2d');

    this.atlases = bakeSpriteAtlases();
    this.terrainCanvas = null;
    this.miniTerrain = null;
    this.currentMapId = null;

    // Low-res fog canvas (128x128 smoothed onto screen)
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = MAP_W;
    this.fogCanvas.height = MAP_H;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogImg = this.fogCtx.createImageData(MAP_W, MAP_H);
    this.lastFogTick = -1;
    this.lastFogTeam = -99;

    // Camera state (world pixel coords centered at screen center)
    this.camX = (MAP_W * TILE_PX) / 2;
    this.camY = (MAP_H * TILE_PX) / 2;
    this.zoom = 1.0;
    this.viewW = 1280;
    this.viewH = 720;

    // Transient visual effects (decals, explosions, flashes, floating MISS)
    this.fxParticles = [];
    this.fxRings = [];
    this.fxDecals = [];
    this.fxTexts = [];
    this.fxPings = [];
  }

  ensureMapAssets(sim) {
    if (this.currentMapId !== sim.map.id) {
      this.currentMapId = sim.map.id;
      this.terrainCanvas = bakeTerrainCanvas(sim.map);
      this.miniTerrain = bakeMinimapTerrain(sim.map);
      this.fxParticles.length = 0;
      this.fxRings.length = 0;
      this.fxDecals.length = 0;
      this.fxTexts.length = 0;
      this.fxPings.length = 0;
      this.lastFogTick = -1;
    }
  }

  resize(w, h, dpr) {
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clampCamera() {
    const mapPxW = MAP_W * TILE_PX;
    const mapPxH = MAP_H * TILE_PX;
    const halfW = this.viewW / (2 * this.zoom);
    const halfH = this.viewH / (2 * this.zoom);
    if (halfW * 2 >= mapPxW) this.camX = mapPxW / 2;
    else this.camX = Math.max(halfW - 60, Math.min(mapPxW - halfW + 60, this.camX));
    if (halfH * 2 >= mapPxH) this.camY = mapPxH / 2;
    else this.camY = Math.max(halfH - 60, Math.min(mapPxH - halfH + 80, this.camY));
  }

  screenToWorldFP(sx, sy) {
    const wx = (sx - this.viewW / 2) / this.zoom + this.camX;
    const wy = (sy - this.viewH / 2) / this.zoom + this.camY;
    return {
      x: Math.round((wx / TILE_PX) * FP),
      y: Math.round((wy / TILE_PX) * FP),
    };
  }

  worldFPToScreen(fx, fy) {
    const wx = (fx / FP) * TILE_PX;
    const wy = (fy / FP) * TILE_PX;
    return {
      x: (wx - this.camX) * this.zoom + this.viewW / 2,
      y: (wy - this.camY) * this.zoom + this.viewH / 2,
    };
  }

  addPing(fx, fy, color) {
    this.fxPings.push({
      x: (fx / FP) * TILE_PX,
      y: (fy / FP) * TILE_PX,
      color,
      life: 0.7,
      maxLife: 0.7,
    });
  }

  // Drain sim events into visual particles/rings/decals and trigger throttled audio
  consumeEvents(sim, audio, viewTeam) {
    const evs = sim.events;
    if (!evs.length) return;
    const maxDist = Math.max(this.viewW, this.viewH) / this.zoom * 0.85;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      const wx = (e.x / FP) * TILE_PX;
      const wy = (e.y / FP) * TILE_PX;
      const dx = wx - this.camX;
      const dy = wy - this.camY;
      const d = Math.hypot(dx, dy);
      const onScreen = d < maxDist;
      const distScale = Math.max(0.08, 1 - d / (maxDist * 1.4));

      if (e.k === 'shot') {
        if (onScreen && audio) audio.playShot(e.type, distScale);
      } else if (e.k === 'blast') {
        const big = e.type === PROJ_MORTAR;
        if (onScreen && audio) audio.playBlast(big, distScale);
        if (this.fxRings.length < 180) {
          this.fxRings.push({ x: wx, y: wy, r: big ? 48 : 30, color: big ? '#ff9d3b' : '#ffc864', life: big ? 0.42 : 0.28, maxLife: big ? 0.42 : 0.28 });
        }
        if (this.fxDecals.length < 120) {
          this.fxDecals.push({ x: wx, y: wy, r: big ? 18 : 11, alpha: 0.35 });
        } else if (Math.random() < 0.2) {
          this.fxDecals[Math.floor(Math.random() * this.fxDecals.length)] = { x: wx, y: wy, r: big ? 18 : 11, alpha: 0.35 };
        }
        const nP = big ? 8 : 4;
        for (let p = 0; p < nP && this.fxParticles.length < 400; p++) {
          const a = Math.random() * Math.PI * 2;
          const sp = (big ? 50 : 35) + Math.random() * 55;
          this.fxParticles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: big ? 4 : 2.5, color: p % 2 ? '#ffae42' : '#ff5522', life: 0.35 + Math.random() * 0.2, maxLife: 0.5 });
        }
      } else if (e.k === 'hit') {
        if (onScreen && this.fxParticles.length < 400) {
          this.fxParticles.push({ x: wx, y: wy, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r: 2, color: e.type === PROJ_RAIL ? '#7bfaff' : '#ffe680', life: 0.16, maxLife: 0.16 });
        }
      } else if (e.k === 'miss') {
        if (onScreen && this.zoom >= 0.7 && this.fxTexts.length < 40) {
          this.fxTexts.push({ x: wx, y: wy - 8, text: 'MISS', color: '#cbd5e1', life: 0.65, maxLife: 0.65 });
        }
      } else if (e.k === 'death') {
        const heavy = e.type >= U_TANK;
        if (onScreen && audio) audio.playDeath(heavy, distScale);
        if (heavy && this.fxRings.length < 180) {
          this.fxRings.push({ x: wx, y: wy, r: 34, color: '#ff7034', life: 0.35, maxLife: 0.35 });
        }
        const nP = heavy ? 10 : 3;
        for (let p = 0; p < nP && this.fxParticles.length < 400; p++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 25 + Math.random() * 65;
          this.fxParticles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: heavy ? 3.8 : 2.2, color: p === 0 ? '#ffd166' : (e.team === 0 ? '#55b2ff' : '#ff6b57'), life: 0.35 + Math.random() * 0.2, maxLife: 0.55 });
        }
      } else if (e.k === 'bldgDeath') {
        if (audio) audio.playBlast(true, distScale);
        this.fxRings.push({ x: wx, y: wy, r: e.w * TILE_PX * 0.9, color: '#ff7b29', life: 0.6, maxLife: 0.6 });
        this.fxDecals.push({ x: wx, y: wy, r: e.w * 10, alpha: 0.5 });
      } else if (e.k === 'bldgDone') {
        if (e.team === viewTeam && audio) audio.playBuildDone();
      }
    }
    if (audio && viewTeam >= 0 && sim.alerts.length > 0) {
      const latest = sim.alerts[sim.alerts.length - 1];
      if (latest.team === viewTeam && sim.tick - latest.tick <= 2) {
        audio.playAlert();
      }
    }
  }

  updateFx(dt) {
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.life -= dt;
      if (p.life <= 0) { this.fxParticles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (let i = this.fxRings.length - 1; i >= 0; i--) {
      this.fxRings[i].life -= dt;
      if (this.fxRings[i].life <= 0) this.fxRings.splice(i, 1);
    }
    for (let i = this.fxTexts.length - 1; i >= 0; i--) {
      const t = this.fxTexts[i];
      t.life -= dt;
      t.y -= 18 * dt;
      if (t.life <= 0) this.fxTexts.splice(i, 1);
    }
    for (let i = this.fxPings.length - 1; i >= 0; i--) {
      this.fxPings[i].life -= dt;
      if (this.fxPings[i].life <= 0) this.fxPings.splice(i, 1);
    }
  }

  _updateFogTexture(sim, viewTeam) {
    if (viewTeam < 0) return;
    if (this.lastFogTick === sim.tick && this.lastFogTeam === viewTeam) return;
    this.lastFogTick = sim.tick;
    this.lastFogTeam = viewTeam;
    const f = sim.fog[viewTeam];
    const data = this.fogImg.data;
    for (let i = 0; i < MAP_W * MAP_H; i++) {
      const st = f[i];
      const p = i * 4;
      if (st === FOG_VISIBLE) {
        data[p] = 0; data[p + 1] = 0; data[p + 2] = 0; data[p + 3] = 0;
      } else if (st === FOG_SHROUD) {
        data[p] = 10; data[p + 1] = 15; data[p + 2] = 22; data[p + 3] = 142;
      } else {
        data[p] = 6; data[p + 1] = 10; data[p + 2] = 16; data[p + 3] = 238;
      }
    }
    this.fogCtx.putImageData(this.fogImg, 0, 0);
  }

  render(sim, alpha, uiState, timeSec) {
    this.ensureMapAssets(sim);
    this.clampCamera();
    const ctx = this.ctx;
    const viewTeam = sim.fogOverride; // -1 = show all (demo/stress/spectator), 0/1 = team fog

    // Clear outer backdrop
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Visible world bounds in pixels
    const halfW = this.viewW / (2 * this.zoom);
    const halfH = this.viewH / (2 * this.zoom);
    const minWX = this.camX - halfW - 60;
    const maxWX = this.camX + halfW + 60;
    const minWY = this.camY - halfH - 60;
    const maxWY = this.camY + halfH + 60;

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Baked terrain canvas (single drawImage!)
    ctx.drawImage(this.terrainCanvas, 0, 0);

    // 2. Subtle animated water shimmer bands
    ctx.fillStyle = 'rgba(130, 210, 240, 0.08)';
    const waveShift = ((timeSec * 14) % 24);
    const bx0 = Math.max(0, Math.floor(minWX / TILE_PX));
    const bx1 = Math.min(MAP_W - 1, Math.ceil(maxWX / TILE_PX));
    const by0 = Math.max(0, Math.floor(minWY / TILE_PX));
    const by1 = Math.min(MAP_H - 1, Math.ceil(maxWY / TILE_PX));
    const ttArr = sim.tileType;
    for (let y = by0; y <= by1; y += 2) {
      const row = y * MAP_W;
      for (let x = bx0; x <= bx1; x++) {
        if (ttArr[row + x] === 1) {
          ctx.fillRect(x * TILE_PX + 2, y * TILE_PX + waveShift, TILE_PX - 4, 2);
        }
      }
    }

    // 3. Scorch decals
    if (this.fxDecals.length > 0) {
      ctx.fillStyle = 'rgba(15, 13, 12, 0.42)';
      for (let i = 0; i < this.fxDecals.length; i++) {
        const dc = this.fxDecals[i];
        if (dc.x < minWX || dc.x > maxWX || dc.y < minWY || dc.y > maxWY) continue;
        ctx.beginPath();
        ctx.arc(dc.x, dc.y, dc.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Resources (Mineral crystals & Gas geysers)
    for (let i = 0; i < sim.rCount; i++) {
      if (!sim.rActive[i]) continue;
      const rType = sim.rType[i];
      const wx = sim.rTx[i] * TILE_PX;
      const wy = sim.rTy[i] * TILE_PX;
      if (wx + 48 < minWX || wx > maxWX || wy + 48 < minWY || wy > maxWY) continue;
      if (viewTeam >= 0 && sim.fog[viewTeam][sim.rTy[i] * MAP_W + sim.rTx[i]] === FOG_UNEXPLORED) continue;

      if (rType === RES_MINERAL) {
        const ratio = Math.max(0.35, sim.rAmount[i] / sim.rMaxAmount[i]);
        const cx = wx + TILE_PX / 2;
        const cy = wy + TILE_PX / 2;
        const s = 9 * ratio;
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(cx + 2, cy + 4, s + 2, s * 0.7, 0, 0, Math.PI * 2); ctx.fill();
        // Faceted azure crystal cluster
        ctx.fillStyle = '#2596e8';
        ctx.beginPath();
        ctx.moveTo(cx - s, cy + s * 0.4);
        ctx.lineTo(cx - s * 0.3, cy - s * 1.1);
        ctx.lineTo(cx + s * 0.5, cy - s * 0.7);
        ctx.lineTo(cx + s, cy + s * 0.5);
        ctx.lineTo(cx, cy + s * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7de3ff';
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.2, cy - s * 0.95);
        ctx.lineTo(cx + s * 0.35, cy - s * 0.5);
        ctx.lineTo(cx - s * 0.05, cy + s * 0.35);
        ctx.lineTo(cx - s * 0.6, cy + s * 0.1);
        ctx.closePath();
        ctx.fill();
      } else {
        // Bubbling emerald gas geyser
        const cx = wx + TILE_PX;
        const cy = wy + TILE_PX;
        const pulse = 0.85 + 0.15 * Math.sin(timeSec * 3.5 + i);
        ctx.fillStyle = '#1f2e28';
        ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(48, 224, 132, ${0.55 * pulse})`;
        ctx.beginPath(); ctx.arc(cx, cy, 12 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9cffc5';
        ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 5. Buildings + Ghost enemy buildings under fog
    const selBldgs = uiState.selectedBldgs;
    for (let i = 0; i < sim.bCount; i++) {
      if (!sim.bAlive[i]) continue;
      const team = sim.bTeam[i];
      const bt = sim.bType[i];
      const d = BUILDING_DEFS[bt];
      if (viewTeam >= 0 && team !== viewTeam && !sim.isRectVisible(viewTeam, sim.bTx[i], sim.bTy[i], d.w, d.h)) continue;
      const wx = sim.bTx[i] * TILE_PX;
      const wy = sim.bTy[i] * TILE_PX;
      const pw = d.w * TILE_PX;
      const ph = d.h * TILE_PX;
      if (wx + pw < minWX || wx > maxWX || wy + ph < minWY || wy > maxWY) continue;

      const isSel = selBldgs.has(sim.bId[i]);
      if (isSel) {
        ctx.strokeStyle = '#53ff9f';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx - 2, wy - 2, pw + 4, ph + 4);
      }

      if (sim.bBuilt[i]) {
        ctx.drawImage(this.atlases.bldgCanvases[team][bt], wx, wy);
        if (bt === B_TURRET) {
          // Rotating turret gun barrel
          const ang = (sim.bTurretAngle[i] / 256) * Math.PI * 2;
          ctx.save();
          ctx.translate(wx + pw / 2 - 1, wy + ph / 2 - 1);
          ctx.rotate(ang);
          ctx.fillStyle = '#cfdce8';
          ctx.fillRect(0, -3.2, 19, 6.4);
          ctx.strokeStyle = '#0d1218';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(0, -3.2, 19, 6.4);
          if (sim.bFlash[i] > 0) {
            ctx.fillStyle = '#fff099';
            ctx.beginPath(); ctx.arc(20, 0, 5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // Under construction scaffold
        ctx.globalAlpha = 0.52;
        ctx.drawImage(this.atlases.bldgCanvases[team][bt], wx, wy);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(wx + 2, wy + 2, pw - 4, ph - 4);
        ctx.setLineDash([]);
        // Build progress bar
        const pct = Math.min(1, sim.bBuildProg[i] / d.buildTicks);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(wx + 4, wy + ph - 9, pw - 8, 5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(wx + 5, wy + ph - 8, (pw - 10) * pct, 3);
      }

      // Production queue progress bar on selected / active own buildings
      if (sim.bBuilt[i] && sim.bQLen[i] > 0 && (team === viewTeam || viewTeam < 0)) {
        const uType = sim.bQTypes[i * 5];
        const pct = Math.min(1, sim.bTrainProg[i] / UNIT_DEFS[uType].buildTicks);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(wx + 4, wy + ph - 7, pw - 8, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(wx + 5, wy + ph - 6, (pw - 10) * pct, 2);
      }

      // Building HP bar if damaged or selected
      if (isSel || sim.bHp[i] < d.hp) {
        const ratio = Math.max(0, sim.bHp[i] / d.hp);
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(wx + 2, wy - 7, pw - 4, 5);
        ctx.fillStyle = ratio > 0.5 ? '#22c55e' : (ratio > 0.25 ? '#eab308' : '#ef4444');
        ctx.fillRect(wx + 3, wy - 6, (pw - 6) * ratio, 3);
      }

      // Rally line for selected own buildings
      if (isSel && sim.bRallyType[i] > 0) {
        const rx = (sim.bRallyX[i] / FP) * TILE_PX;
        const ry = (sim.bRallyY[i] / FP) * TILE_PX;
        ctx.strokeStyle = sim.bRallyType[i] === 2 ? 'rgba(56, 224, 255, 0.7)' : 'rgba(83, 255, 159, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(wx + pw / 2, wy + ph / 2);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = sim.bRallyType[i] === 2 ? '#38e0ff' : '#53ff9f';
        ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Ghost enemy buildings under fog shroud
    if (viewTeam >= 0) {
      const ghosts = sim.ghostBuildings[viewTeam];
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        const wx = g.tx * TILE_PX;
        const wy = g.ty * TILE_PX;
        ctx.globalAlpha = 0.42;
        ctx.drawImage(this.atlases.bldgCanvases[g.team][g.type], wx, wy);
        ctx.globalAlpha = 1;
      }
    }

    // 6. Selected unit order/shift waypoint lines
    const selUnits = uiState.selectedUnits;
    if (selUnits.size > 0 && selUnits.size <= 160) {
      ctx.lineWidth = 1.25;
      for (const uid of selUnits) {
        const si = sim.unitIdToIdx.get(uid);
        if (si === undefined || !sim.uAlive[si]) continue;
        const ord = sim.uOrder[si];
        if (ord === ORD_NONE && sim.uQLen[si] === 0) continue;
        const ux = ((sim.uPrevX[si] + (sim.uX[si] - sim.uPrevX[si]) * alpha) / FP) * TILE_PX;
        const uy = ((sim.uPrevY[si] + (sim.uY[si] - sim.uPrevY[si]) * alpha) / FP) * TILE_PX;
        if (ord === ORD_MOVE || ord === ORD_ATTACK_MOVE || ord === ORD_PATROL) {
          const ox = (sim.uOrderX[si] / FP) * TILE_PX;
          const oy = (sim.uOrderY[si] / FP) * TILE_PX;
          ctx.strokeStyle = ord === ORD_ATTACK_MOVE ? 'rgba(255,95,82,0.5)' : (ord === ORD_PATROL ? 'rgba(90,210,255,0.5)' : 'rgba(83,255,159,0.45)');
          ctx.beginPath(); ctx.moveTo(ux, uy); ctx.lineTo(ox, oy); ctx.stroke();
          let px = ox, py = oy;
          const base = si * 5;
          for (let q = 0; q < sim.uQLen[si]; q++) {
            const qx = (sim.uQX[base + q] / FP) * TILE_PX;
            const qy = (sim.uQY[base + q] / FP) * TILE_PX;
            const qOrd = sim.uQOrd[base + q];
            ctx.strokeStyle = qOrd === ORD_ATTACK_MOVE ? 'rgba(255,95,82,0.55)' : 'rgba(83,255,159,0.5)';
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke();
            ctx.fillStyle = qOrd === ORD_ATTACK_MOVE ? '#ff5f52' : '#53ff9f';
            ctx.beginPath(); ctx.arc(qx, qy, 3, 0, Math.PI * 2); ctx.fill();
            px = qx; py = qy;
          }
        }
      }
    }

    // 7. Selection rings (fast pass before sprites)
    if (selUnits.size > 0) {
      ctx.strokeStyle = '#53ff9f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const uid of selUnits) {
        const si = sim.unitIdToIdx.get(uid);
        if (si === undefined || !sim.uAlive[si]) continue;
        const px = ((sim.uPrevX[si] + (sim.uX[si] - sim.uPrevX[si]) * alpha) / FP) * TILE_PX;
        const py = ((sim.uPrevY[si] + (sim.uY[si] - sim.uPrevY[si]) * alpha) / FP) * TILE_PX;
        const r = sim.uType[si] >= U_TANK ? 13 : 8.5;
        ctx.moveTo(px + r, py + 1);
        ctx.ellipse(px, py + 1, r, r * 0.72, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // 8. Units pass — ZERO save/rotate/restore! Pure axis-aligned drawImage from pre-rotated atlas!
    const atlas = this.atlases.unitAtlas;
    const fpToPx = TILE_PX / FP;
    const halfCell = SPR_CELL / 2;
    const uc = sim.uCount;
    const showHpAlwaysZoom = this.zoom >= 0.72;
    const hpDrawQueue = [];

    for (let i = 0; i < uc; i++) {
      if (!sim.uAlive[i]) continue;
      const team = sim.uTeam[i];
      if (viewTeam >= 0 && team !== viewTeam && !sim.isUnitVisibleTo(viewTeam, i)) continue;

      const xFP = sim.uPrevX[i] + (sim.uX[i] - sim.uPrevX[i]) * alpha;
      const yFP = sim.uPrevY[i] + (sim.uY[i] - sim.uPrevY[i]) * alpha;
      const px = xFP * fpToPx;
      const py = yFP * fpToPx;
      if (px < minWX || px > maxWX || py < minWY || py > maxWY) continue;

      const uType = sim.uType[i];
      // Quantize angle to 0..31 sprite index
      const aDir = ((sim.uAngle[i] + 4) >> 3) & (UNIT_DIRS - 1);
      const sx = aDir * SPR_CELL;
      const sy = (team * 7 + uType) * SPR_CELL;
      const scale = uType === U_TANK || uType === U_ARTILLERY ? 1.0 : (uType === U_VANGUARD ? 0.92 : 0.85);
      const drawSize = SPR_CELL * scale;
      const dHalf = drawSize * 0.5;
      ctx.drawImage(atlas, sx, sy, SPR_CELL, SPR_CELL, px - dHalf, py - dHalf, drawSize, drawSize);

      // Tank rotating turret second drawImage
      if (uType === U_TANK) {
        const tDir = ((sim.uTurretAngle[i] + 4) >> 3) & (UNIT_DIRS - 1);
        const tsx = tDir * SPR_CELL;
        const tsy = (team * 7 + 6) * SPR_CELL;
        ctx.drawImage(atlas, tsx, tsy, SPR_CELL, SPR_CELL, px - dHalf, py - dHalf, drawSize, drawSize);
      }

      // Worker cargo glow dot
      if (uType === U_WORKER && sim.uCargoAmt[i] > 0) {
        ctx.fillStyle = sim.uCargoType[i] === RES_GAS ? '#4dff9a' : '#6ce7ff';
        ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
      }

      // Muzzle flash
      if (sim.uFlash[i] > 0) {
        const aRad = (sim.uTurretAngle[i] / 256) * Math.PI * 2;
        const distM = uType >= U_TANK ? 14 : (uType === U_RANGER ? 11 : 8);
        ctx.fillStyle = uType === U_RANGER ? '#8ef8ff' : '#fff099';
        ctx.beginPath();
        ctx.arc(px + Math.cos(aRad) * distM, py + Math.sin(aRad) * distM, uType >= U_TANK ? 4.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Queue damaged/selected HP bar
      const maxHp = UNIT_DEFS[uType].hp;
      if (showHpAlwaysZoom && (sim.uHp[i] < maxHp || selUnits.has(sim.uId[i]))) {
        hpDrawQueue.push(px, py, sim.uHp[i] / maxHp, uType >= U_TANK ? 20 : 12);
      }
    }

    // Batched HP bars (super fast fillRect pass)
    if (hpDrawQueue.length > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      for (let k = 0; k < hpDrawQueue.length; k += 4) {
        const x = hpDrawQueue[k], y = hpDrawQueue[k + 1], w = hpDrawQueue[k + 3];
        ctx.fillRect(x - w / 2, y - w * 0.55 - 5, w, 3);
      }
      for (let k = 0; k < hpDrawQueue.length; k += 4) {
        const x = hpDrawQueue[k], y = hpDrawQueue[k + 1], r = Math.max(0, hpDrawQueue[k + 2]), w = hpDrawQueue[k + 3];
        ctx.fillStyle = r > 0.55 ? '#22c55e' : (r > 0.25 ? '#eab308' : '#ef4444');
        ctx.fillRect(x - w / 2, y - w * 0.55 - 5, w * r, 3);
      }
    }

    // 9. Projectiles & Ballistic Artillery Arcs
    const pc = sim.pCount;
    for (let i = 0; i < pc; i++) {
      if (!sim.pActive[i]) continue;
      const pt = sim.pType[i];
      const px = (sim.pPrevX[i] + (sim.pX[i] - sim.pPrevX[i]) * alpha) * fpToPx;
      const py = (sim.pPrevY[i] + (sim.pY[i] - sim.pPrevY[i]) * alpha) * fpToPx;
      if (px < minWX || px > maxWX || py < minWY || py > maxWY) continue;
      if (viewTeam >= 0 && sim.pTeam[i] !== viewTeam) {
        const tx = Math.max(0, Math.min(MAP_W - 1, Math.floor(px / TILE_PX)));
        const ty = Math.max(0, Math.min(MAP_H - 1, Math.floor(py / TILE_PX)));
        if (sim.fog[viewTeam][ty * MAP_W + tx] !== FOG_VISIBLE) continue;
      }

      if (pt === PROJ_RAIL) {
        const sx = sim.pStartX[i] * fpToPx;
        const sy = sim.pStartY[i] * fpToPx;
        ctx.strokeStyle = sim.pTeam[i] === 0 ? '#6ef2ff' : '#ff9f43';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + (sx - px) * 0.25, py + (sy - py) * 0.25);
        ctx.lineTo(px, py);
        ctx.stroke();
      } else if (pt === PROJ_MORTAR) {
        const t = Math.min(1, (sim.pProg[i] + alpha) / sim.pDur[i]);
        const arcH = Math.sin(t * Math.PI) * 58;
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(px, py, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        // Elevated glowing mortar shell
        ctx.fillStyle = '#ffdf73';
        ctx.beginPath(); ctx.arc(px, py - arcH, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff5722';
        ctx.beginPath(); ctx.arc(px, py - arcH + 1.5, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (pt === PROJ_SHELL) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      } else {
        // Bullet / Autocannon / Turret tracer
        const pvx = sim.pPrevX[i] * fpToPx;
        const pvy = sim.pPrevY[i] * fpToPx;
        ctx.strokeStyle = pt === PROJ_AUTO ? '#ffbe4a' : (sim.pTeam[i] === 0 ? '#c4f0ff' : '#ffd2a8');
        ctx.lineWidth = pt === PROJ_AUTO ? 1.8 : 1.3;
        ctx.beginPath(); ctx.moveTo(pvx, pvy); ctx.lineTo(px, py); ctx.stroke();
      }
    }

    // 10. Explosions, Shockwave Rings & Floating MISS Texts
    for (let i = 0; i < this.fxRings.length; i++) {
      const r = this.fxRings[i];
      const t = 1 - r.life / r.maxLife;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 4 + r.r * t, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < this.fxParticles.length; i++) {
      const p = this.fxParticles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < this.fxPings.length; i++) {
      const pg = this.fxPings[i];
      const t = 1 - pg.life / pg.maxLife;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = pg.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pg.x, pg.y, 6 + t * 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (this.fxTexts.length > 0) {
      ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.fxTexts.length; i++) {
        const ft = this.fxTexts[i];
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
    }

    // 11. Build placement ghost preview
    if (uiState.buildMode >= 0 && uiState.mouseWorldFP) {
      const bt = uiState.buildMode;
      const bd = BUILDING_DEFS[bt];
      let tx = Math.floor(uiState.mouseWorldFP.x / FP) - Math.floor(bd.w / 2);
      let ty = Math.floor(uiState.mouseWorldFP.y / FP) - Math.floor(bd.h / 2);
      // Snap refinery onto nearest gas geyser under cursor
      if (bd.onGeyser) {
        let bestD = 3.5;
        for (let r = 0; r < sim.rCount; r++) {
          if (!sim.rActive[r] || sim.rType[r] !== RES_GAS || sim.rHasRefinery[r]) continue;
          const d = Math.hypot(sim.rTx[r] + 1 - uiState.mouseWorldFP.x / FP, sim.rTy[r] + 1 - uiState.mouseWorldFP.y / FP);
          if (d < bestD) { bestD = d; tx = sim.rTx[r]; ty = sim.rTy[r]; }
        }
      }
      const valid = sim.canPlaceBuilding(0, bt, tx, ty) && sim.minerals[0] >= bd.minerals && sim.gas[0] >= bd.gas;
      const px = tx * TILE_PX;
      const py = ty * TILE_PX;
      ctx.globalAlpha = 0.65;
      ctx.drawImage(this.atlases.bldgCanvases[0][bt], px, py);
      ctx.globalAlpha = 1;
      ctx.fillStyle = valid ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(px, py, bd.w * TILE_PX, bd.h * TILE_PX);
      ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, bd.w * TILE_PX, bd.h * TILE_PX);
      if (bd.range > 0) {
        ctx.strokeStyle = 'rgba(100, 220, 255, 0.45)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(px + (bd.w * TILE_PX) / 2, py + (bd.h * TILE_PX) / 2, (bd.range / FP) * TILE_PX, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 12. Fog of War smooth overlay
    if (viewTeam >= 0) {
      this._updateFogTexture(sim, viewTeam);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.fogCanvas, 0, 0, MAP_W * TILE_PX, MAP_H * TILE_PX);
    }

    ctx.restore();

    // 13. Drag selection box (screen space)
    if (uiState.dragBox) {
      const b = uiState.dragBox;
      ctx.fillStyle = 'rgba(83, 255, 159, 0.14)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#53ff9f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // 14. Render Minimap
    this.renderMinimap(sim, viewTeam, timeSec);
  }

  renderMinimap(sim, viewTeam, timeSec) {
    if (!this.miniTerrain) return;
    const mc = this.miniCtx;
    const mw = this.miniCanvas.width;
    const mh = this.miniCanvas.height;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    mc.drawImage(this.miniTerrain, 0, 0, mw, mh);

    // Resources
    for (let i = 0; i < sim.rCount; i++) {
      if (!sim.rActive[i]) continue;
      if (viewTeam >= 0 && sim.fog[viewTeam][sim.rTy[i] * MAP_W + sim.rTx[i]] === FOG_UNEXPLORED) continue;
      mc.fillStyle = sim.rType[i] === RES_GAS ? '#34d399' : '#38bdf8';
      mc.fillRect(sim.rTx[i] * sx, sim.rTy[i] * sy, Math.max(2, sx * (sim.rType[i] === RES_GAS ? 2 : 1.2)), Math.max(2, sy * (sim.rType[i] === RES_GAS ? 2 : 1.2)));
    }

    // Buildings
    for (let i = 0; i < sim.bCount; i++) {
      if (!sim.bAlive[i]) continue;
      const t = sim.bTeam[i];
      const d = BUILDING_DEFS[sim.bType[i]];
      if (viewTeam >= 0 && t !== viewTeam && !sim.isRectVisible(viewTeam, sim.bTx[i], sim.bTy[i], d.w, d.h)) continue;
      mc.fillStyle = t === 0 ? '#3b9eff' : '#ff5547';
      mc.fillRect(sim.bTx[i] * sx, sim.bTy[i] * sy, Math.max(3, d.w * sx), Math.max(3, d.h * sy));
    }
    if (viewTeam >= 0) {
      const gs = sim.ghostBuildings[viewTeam];
      for (let i = 0; i < gs.length; i++) {
        const g = gs[i];
        const d = BUILDING_DEFS[g.type];
        mc.fillStyle = g.team === 0 ? 'rgba(59,158,255,0.45)' : 'rgba(255,85,71,0.45)';
        mc.fillRect(g.tx * sx, g.ty * sy, Math.max(2, d.w * sx), Math.max(2, d.h * sy));
      }
    }

    // Units
    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i]) continue;
      const t = sim.uTeam[i];
      if (viewTeam >= 0 && t !== viewTeam && !sim.isUnitVisibleTo(viewTeam, i)) continue;
      mc.fillStyle = t === 0 ? '#74c7ff' : '#ff7b70';
      const x = (sim.uX[i] / FP) * sx;
      const y = (sim.uY[i] / FP) * sy;
      mc.fillRect(x - 0.8, y - 0.8, 2.2, 2.2);
    }

    // Fog overlay on minimap
    if (viewTeam >= 0) {
      mc.drawImage(this.fogCanvas, 0, 0, mw, mh);
    }

    // Alert pulse rings on minimap
    for (let i = 0; i < sim.alerts.length; i++) {
      const a = sim.alerts[i];
      if (viewTeam >= 0 && a.team !== viewTeam) continue;
      const age = sim.tick - a.tick;
      if (age > 90) continue;
      const x = (a.x / FP) * sx;
      const y = (a.y / FP) * sy;
      const r = 3 + ((timeSec * 22 + age) % 14);
      mc.strokeStyle = '#ffdf4d';
      mc.lineWidth = 1.4;
      mc.beginPath(); mc.arc(x, y, r, 0, Math.PI * 2); mc.stroke();
    }

    // Camera viewport rectangle
    const halfW = (this.viewW / (2 * this.zoom)) / TILE_PX;
    const halfH = (this.viewH / (2 * this.zoom)) / TILE_PX;
    const cx = this.camX / TILE_PX;
    const cy = this.camY / TILE_PX;
    mc.strokeStyle = '#f8fafc';
    mc.lineWidth = 1.25;
    mc.strokeRect((cx - halfW) * sx, (cy - halfH) * sy, halfW * 2 * sx, halfH * 2 * sy);
  }
}

__exp.Renderer = Renderer;
  };
  __mods['input.js'] = function(__exp, __req) {
// StarCraft-level input handler: box select, double-click same type, Ctrl+0..9 groups,
// smart right-click, A-move, Patrol, Hold, Stop, Shift queue, Rally, Build ghost, Minimap cmds.
const { FP } = __req('sim/fp.js');
const { MAP_W, MAP_H, WORLD_W, WORLD_H, UNIT_DEFS, BUILDING_DEFS, U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, RES_GAS, CMD_MOVE, CMD_ATTACK_MOVE, CMD_ATTACK_UNIT, CMD_ATTACK_BLDG, CMD_PATROL, CMD_HOLD, CMD_STOP, CMD_HARVEST, CMD_BUILD, CMD_REPAIR, CMD_TRAIN, CMD_RALLY } = __req('sim/defs.js');
const { TILE_PX } = __req('sprites.js');
class InputController {
  constructor(canvas, minimapCanvas, renderer, getContext) {
    this.canvas = canvas;
    this.mini = minimapCanvas;
    this.renderer = renderer;
    this.getContext = getContext; // returns { sim, issuePlayerCmd, mode, audio, onStateChange }

    this.selectedUnits = new Set();
    this.selectedBldgs = new Set();
    this.controlGroups = Array.from({ length: 10 }, () => ({ units: [], bldgs: [] }));
    this.activeSubType = -1; // -1 all

    this.commandMode = null; // null | 'attack' | 'move' | 'patrol'
    this.buildMode = -1;     // -1 | B_*
    this.dragStart = null;
    this.dragBox = null;
    this.panning = false;
    this.panLast = null;
    this.miniDragging = false;
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorldFP = null;
    this.mouseInside = false;

    this.keys = new Set();
    this.lastClickTime = 0;
    this.lastClickUnitId = -1;
    this.lastGroupTap = { num: -1, time: 0 };

    this._bind();
  }

  clearSelection() {
    this.selectedUnits.clear();
    this.selectedBldgs.clear();
    this.commandMode = null;
    this.buildMode = -1;
    this.activeSubType = -1;
  }

  pruneDead(sim) {
    for (const id of this.selectedUnits) {
      const idx = sim.unitIdToIdx.get(id);
      if (idx === undefined || !sim.uAlive[idx]) this.selectedUnits.delete(id);
    }
    for (const id of this.selectedBldgs) {
      const idx = sim.bldgIdToIdx.get(id);
      if (idx === undefined || !sim.bAlive[idx]) this.selectedBldgs.delete(id);
    }
  }

  getUiState() {
    return {
      selectedUnits: this.selectedUnits,
      selectedBldgs: this.selectedBldgs,
      dragBox: this.dragBox,
      buildMode: this.buildMode,
      commandMode: this.commandMode,
      mouseWorldFP: this.mouseWorldFP,
    };
  }

  _bind() {
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.mini.addEventListener('contextmenu', e => e.preventDefault());

    this.canvas.addEventListener('mousedown', e => this._onMouseDown(e));
    window.addEventListener('mousemove', e => this._onMouseMove(e));
    window.addEventListener('mouseup', e => this._onMouseUp(e));
    this.canvas.addEventListener('mouseenter', () => { this.mouseInside = true; });
    this.canvas.addEventListener('mouseleave', () => { this.mouseInside = false; });
    this.canvas.addEventListener('wheel', e => this._onWheel(e), { passive: false });

    this.mini.addEventListener('mousedown', e => this._onMiniMouseDown(e));
    window.addEventListener('keydown', e => this._onKeyDown(e));
    window.addEventListener('keyup', e => { this.keys.delete(e.code); });
  }

  _canvasPos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _miniPosToFP(e) {
    const r = this.mini.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const v = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    return { x: Math.round(u * WORLD_W), y: Math.round(v * WORLD_H) };
  }

  _isInteractivePlay() {
    const ctx = this.getContext();
    return ctx && ctx.mode === 'play' && ctx.sim && ctx.sim.winner === -1;
  }

  _onMouseDown(e) {
    const ctx = this.getContext();
    if (!ctx || !ctx.sim) return;
    if (ctx.audio) ctx.audio.unlock();
    const pos = this._canvasPos(e);
    this.mouseScreen = pos;
    this.mouseWorldFP = this.renderer.screenToWorldFP(pos.x, pos.y);

    // Middle mouse camera pan works in ALL live modes (play, demo, stress, replay)
    if (e.button === 1) {
      e.preventDefault();
      this.panning = true;
      this.panLast = pos;
      return;
    }

    if (!this._isInteractivePlay()) return;

    if (e.button === 2) {
      // Cancel targeting/build mode first, otherwise smart right-click order
      if (this.commandMode || this.buildMode >= 0) {
        this.commandMode = null;
        this.buildMode = -1;
        ctx.onStateChange();
        return;
      }
      this._issueSmartOrder(this.mouseWorldFP.x, this.mouseWorldFP.y, e.shiftKey);
      return;
    }

    if (e.button === 0) {
      if (this.buildMode >= 0) {
        this._tryPlaceBuilding(this.mouseWorldFP.x, this.mouseWorldFP.y, e.shiftKey);
        return;
      }
      if (this.commandMode) {
        this._executeTargetedCommand(this.mouseWorldFP.x, this.mouseWorldFP.y, e.shiftKey);
        return;
      }
      this.dragStart = pos;
      this.dragBox = { x: pos.x, y: pos.y, w: 0, h: 0 };
    }
  }

  _onMouseMove(e) {
    const pos = this._canvasPos(e);
    this.mouseScreen = pos;
    if (this.panning && this.panLast) {
      const dx = (pos.x - this.panLast.x) / this.renderer.zoom;
      const dy = (pos.y - this.panLast.y) / this.renderer.zoom;
      this.renderer.camX -= dx;
      this.renderer.camY -= dy;
      this.panLast = pos;
      const ctx = this.getContext();
      if (ctx && ctx.onCameraManual) ctx.onCameraManual();
      return;
    }
    if (this.miniDragging) {
      const fp = this._miniPosToFP(e);
      this.renderer.camX = (fp.x / FP) * TILE_PX;
      this.renderer.camY = (fp.y / FP) * TILE_PX;
      const ctx = this.getContext();
      if (ctx && ctx.onCameraManual) ctx.onCameraManual();
      return;
    }
    this.mouseWorldFP = this.renderer.screenToWorldFP(pos.x, pos.y);
    if (this.dragStart) {
      this.dragBox = {
        x: Math.min(this.dragStart.x, pos.x),
        y: Math.min(this.dragStart.y, pos.y),
        w: Math.abs(pos.x - this.dragStart.x),
        h: Math.abs(pos.y - this.dragStart.y),
      };
    }
  }

  _onMouseUp(e) {
    if (e.button === 1) { this.panning = false; this.panLast = null; return; }
    if (this.miniDragging) { this.miniDragging = false; return; }
    if (e.button === 0 && this.dragStart) {
      const box = this.dragBox;
      this.dragStart = null;
      this.dragBox = null;
      if (!this._isInteractivePlay()) return;
      if (box.w < 6 && box.h < 6) {
        this._singleClickSelect(this.mouseScreen.x, this.mouseScreen.y, e.shiftKey, e.ctrlKey || e.metaKey);
      } else {
        this._boxSelect(box, e.shiftKey);
      }
      this.getContext().onStateChange();
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    this.renderer.zoom = Math.max(0.45, Math.min(2.2, this.renderer.zoom * factor));
  }

  _onMiniMouseDown(e) {
    const ctx = this.getContext();
    if (!ctx || !ctx.sim) return;
    if (ctx.audio) ctx.audio.unlock();
    const fp = this._miniPosToFP(e);
    if (e.button === 0) {
      if (this._isInteractivePlay() && this.commandMode) {
        this._executeTargetedCommand(fp.x, fp.y, e.shiftKey);
        return;
      }
      this.miniDragging = true;
      this.renderer.camX = (fp.x / FP) * TILE_PX;
      this.renderer.camY = (fp.y / FP) * TILE_PX;
      if (ctx.onCameraManual) ctx.onCameraManual();
    } else if (e.button === 2 && this._isInteractivePlay()) {
      if (this.selectedBldgs.size > 0 && this.selectedUnits.size === 0) {
        ctx.issuePlayerCmd({ type: CMD_RALLY, bldgIds: Array.from(this.selectedBldgs), x: fp.x, y: fp.y });
        this.renderer.addPing(fp.x, fp.y, '#53ff9f');
        if (ctx.audio) ctx.audio.playOrder(false);
      } else if (this.selectedUnits.size > 0) {
        ctx.issuePlayerCmd({ type: CMD_MOVE, unitIds: Array.from(this.selectedUnits), x: fp.x, y: fp.y, queue: e.shiftKey });
        this.renderer.addPing(fp.x, fp.y, '#53ff9f');
        if (ctx.audio) ctx.audio.playOrder(false);
      }
    }
  }

  _findUnitAt(sim, wxFP, wyFP, teamFilter) {
    let best = -1;
    let bestD = 820;
    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i]) continue;
      if (teamFilter >= 0 && sim.uTeam[i] !== teamFilter) continue;
      if (teamFilter < 0 && sim.uTeam[i] !== 0 && !sim.isUnitVisibleTo(0, i)) continue;
      const d = Math.hypot(sim.uX[i] - wxFP, sim.uY[i] - wyFP);
      const hitR = UNIT_DEFS[sim.uType[i]].radius + 320;
      if (d <= hitR && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  _findBldgAt(sim, wxFP, wyFP, teamFilter) {
    const tx = wxFP / FP;
    const ty = wyFP / FP;
    for (let i = 0; i < sim.bCount; i++) {
      if (!sim.bAlive[i]) continue;
      if (teamFilter >= 0 && sim.bTeam[i] !== teamFilter) continue;
      const d = BUILDING_DEFS[sim.bType[i]];
      if (teamFilter < 0 && sim.bTeam[i] !== 0 && !sim.isRectVisible(0, sim.bTx[i], sim.bTy[i], d.w, d.h)) continue;
      if (tx >= sim.bTx[i] && tx <= sim.bTx[i] + d.w && ty >= sim.bTy[i] && ty <= sim.bTy[i] + d.h) return i;
    }
    return -1;
  }

  _findResourceAt(sim, wxFP, wyFP) {
    const tx = wxFP / FP;
    const ty = wyFP / FP;
    for (let i = 0; i < sim.rCount; i++) {
      if (!sim.rActive[i]) continue;
      const sz = sim.rType[i] === RES_GAS ? 2 : 1;
      if (tx >= sim.rTx[i] - 0.35 && tx <= sim.rTx[i] + sz + 0.35 && ty >= sim.rTy[i] - 0.35 && ty <= sim.rTy[i] + sz + 0.35) {
        return i;
      }
    }
    return -1;
  }

  _singleClickSelect(sx, sy, shift, ctrl) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const fp = this.renderer.screenToWorldFP(sx, sy);
    const ui = this._findUnitAt(sim, fp.x, fp.y, 0);

    if (ui >= 0) {
      const uId = sim.uId[ui];
      const uType = sim.uType[ui];
      const now = performance.now();
      const isDouble = ctrl || (this.lastClickUnitId === uId && now - this.lastClickTime < 360);
      this.lastClickUnitId = uId;
      this.lastClickTime = now;

      if (!shift) {
        this.selectedUnits.clear();
        this.selectedBldgs.clear();
      }
      if (isDouble) {
        // Select all own units of the SAME type visible on screen!
        for (let i = 0; i < sim.uCount; i++) {
          if (!sim.uAlive[i] || sim.uTeam[i] !== 0 || sim.uType[i] !== uType) continue;
          const sp = this.renderer.worldFPToScreen(sim.uX[i], sim.uY[i]);
          if (sp.x >= 0 && sp.x <= this.renderer.viewW && sp.y >= 0 && sp.y <= this.renderer.viewH) {
            this.selectedUnits.add(sim.uId[i]);
          }
        }
      } else if (shift && this.selectedUnits.has(uId)) {
        this.selectedUnits.delete(uId);
      } else {
        this.selectedUnits.add(uId);
      }
      this.activeSubType = -1;
      if (ctx.audio) ctx.audio.playSelect();
      return;
    }

    const bi = this._findBldgAt(sim, fp.x, fp.y, 0);
    if (bi >= 0) {
      const bId = sim.bId[bi];
      const bType = sim.bType[bi];
      const now = performance.now();
      const isDouble = ctrl || (this.lastClickUnitId === (100000 + bId) && now - this.lastClickTime < 360);
      this.lastClickUnitId = 100000 + bId;
      this.lastClickTime = now;
      if (!shift) {
        this.selectedUnits.clear();
        this.selectedBldgs.clear();
      }
      if (isDouble) {
        for (let i = 0; i < sim.bCount; i++) {
          if (sim.bAlive[i] && sim.bTeam[i] === 0 && sim.bType[i] === bType) {
            this.selectedBldgs.add(sim.bId[i]);
          }
        }
      } else {
        this.selectedBldgs.add(bId);
      }
      if (ctx.audio) ctx.audio.playSelect();
      return;
    }

    if (!shift) {
      this.selectedUnits.clear();
      this.selectedBldgs.clear();
    }
  }

  _boxSelect(box, shift) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const combat = [];
    const workers = [];
    const bldgs = [];

    for (let i = 0; i < sim.uCount; i++) {
      if (!sim.uAlive[i] || sim.uTeam[i] !== 0) continue;
      const sp = this.renderer.worldFPToScreen(sim.uX[i], sim.uY[i]);
      if (sp.x >= box.x && sp.x <= box.x + box.w && sp.y >= box.y && sp.y <= box.y + box.h) {
        if (UNIT_DEFS[sim.uType[i]].isWorker) workers.push(sim.uId[i]);
        else combat.push(sim.uId[i]);
      }
    }
    if (combat.length === 0 && workers.length === 0) {
      for (let i = 0; i < sim.bCount; i++) {
        if (!sim.bAlive[i] || sim.bTeam[i] !== 0) continue;
        const d = BUILDING_DEFS[sim.bType[i]];
        const cx = (sim.bTx[i] + d.w / 2) * FP;
        const cy = (sim.bTy[i] + d.h / 2) * FP;
        const sp = this.renderer.worldFPToScreen(cx, cy);
        if (sp.x >= box.x && sp.x <= box.x + box.w && sp.y >= box.y && sp.y <= box.y + box.h) {
          bldgs.push(sim.bId[i]);
        }
      }
    }

    if (!shift) {
      this.selectedUnits.clear();
      this.selectedBldgs.clear();
    }
    // StarCraft-style priority: combat units override workers in box unless Shift-adding
    const pick = combat.length > 0 && !shift ? combat : (combat.length > 0 ? combat.concat(workers) : workers);
    if (pick.length > 0) {
      for (const id of pick) this.selectedUnits.add(id);
      this.selectedBldgs.clear();
      this.activeSubType = -1;
      if (ctx.audio) ctx.audio.playSelect();
    } else if (bldgs.length > 0 && this.selectedUnits.size === 0) {
      for (const id of bldgs) this.selectedBldgs.add(id);
      if (ctx.audio) ctx.audio.playSelect();
    }
  }

  _issueSmartOrder(wxFP, wyFP, queue) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    this.pruneDead(sim);

    // Building rally point!
    if (this.selectedBldgs.size > 0 && this.selectedUnits.size === 0) {
      const resIdx = this._findResourceAt(sim, wxFP, wyFP);
      ctx.issuePlayerCmd({
        type: CMD_RALLY,
        bldgIds: Array.from(this.selectedBldgs),
        x: wxFP, y: wyFP,
        resIdx: resIdx >= 0 ? resIdx : -1,
      });
      this.renderer.addPing(wxFP, wyFP, resIdx >= 0 ? '#38e0ff' : '#53ff9f');
      if (ctx.audio) ctx.audio.playOrder(false);
      return;
    }

    if (this.selectedUnits.size === 0) return;
    const ids = Array.from(this.selectedUnits);

    // Check enemy unit
    const eu = this._findUnitAt(sim, wxFP, wyFP, 1);
    if (eu >= 0) {
      ctx.issuePlayerCmd({ type: CMD_ATTACK_UNIT, unitIds: ids, targetId: sim.uId[eu], queue });
      this.renderer.addPing(sim.uX[eu], sim.uY[eu], '#ff5f52');
      if (ctx.audio) ctx.audio.playOrder(true);
      return;
    }

    // Check enemy building
    const eb = this._findBldgAt(sim, wxFP, wyFP, 1);
    if (eb >= 0) {
      ctx.issuePlayerCmd({ type: CMD_ATTACK_BLDG, unitIds: ids, targetId: sim.bId[eb], queue });
      this.renderer.addPing(wxFP, wyFP, '#ff5f52');
      if (ctx.audio) ctx.audio.playOrder(true);
      return;
    }

    // Check resource patch (workers harvest)
    const rIdx = this._findResourceAt(sim, wxFP, wyFP);
    if (rIdx >= 0 && ids.some(id => {
      const si = sim.unitIdToIdx.get(id);
      return si !== undefined && UNIT_DEFS[sim.uType[si]].isWorker;
    })) {
      ctx.issuePlayerCmd({ type: CMD_HARVEST, unitIds: ids, resIdx: rIdx, queue });
      this.renderer.addPing(wxFP, wyFP, '#38e0ff');
      if (ctx.audio) ctx.audio.playOrder(false);
      return;
    }

    // Check friendly damaged building/unit for repair
    const fb = this._findBldgAt(sim, wxFP, wyFP, 0);
    if (fb >= 0 && sim.bHp[fb] < BUILDING_DEFS[sim.bType[fb]].hp) {
      ctx.issuePlayerCmd({ type: CMD_REPAIR, unitIds: ids, targetId: sim.bId[fb], isBldg: 1, queue });
      this.renderer.addPing(wxFP, wyFP, '#facc15');
      if (ctx.audio) ctx.audio.playOrder(false);
      return;
    }

    // Ground move
    ctx.issuePlayerCmd({ type: CMD_MOVE, unitIds: ids, x: wxFP, y: wyFP, queue });
    this.renderer.addPing(wxFP, wyFP, '#53ff9f');
    if (ctx.audio) ctx.audio.playOrder(false);
  }

  _executeTargetedCommand(wxFP, wyFP, queue) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const ids = Array.from(this.selectedUnits);
    if (ids.length === 0) { this.commandMode = null; return; }

    if (this.commandMode === 'attack') {
      const eu = this._findUnitAt(sim, wxFP, wyFP, 1);
      const eb = eu < 0 ? this._findBldgAt(sim, wxFP, wyFP, 1) : -1;
      if (eu >= 0) ctx.issuePlayerCmd({ type: CMD_ATTACK_UNIT, unitIds: ids, targetId: sim.uId[eu], queue });
      else if (eb >= 0) ctx.issuePlayerCmd({ type: CMD_ATTACK_BLDG, unitIds: ids, targetId: sim.bId[eb], queue });
      else ctx.issuePlayerCmd({ type: CMD_ATTACK_MOVE, unitIds: ids, x: wxFP, y: wyFP, queue });
      this.renderer.addPing(wxFP, wyFP, '#ff5f52');
      if (ctx.audio) ctx.audio.playOrder(true);
    } else if (this.commandMode === 'patrol') {
      ctx.issuePlayerCmd({ type: CMD_PATROL, unitIds: ids, x: wxFP, y: wyFP, queue });
      this.renderer.addPing(wxFP, wyFP, '#38bdf8');
      if (ctx.audio) ctx.audio.playOrder(false);
    } else if (this.commandMode === 'move') {
      ctx.issuePlayerCmd({ type: CMD_MOVE, unitIds: ids, x: wxFP, y: wyFP, queue });
      this.renderer.addPing(wxFP, wyFP, '#53ff9f');
      if (ctx.audio) ctx.audio.playOrder(false);
    }
    if (!queue) this.commandMode = null;
    ctx.onStateChange();
  }

  _tryPlaceBuilding(wxFP, wyFP, shift) {
    const ctx = this.getContext();
    const sim = ctx.sim;
    const bt = this.buildMode;
    const bd = BUILDING_DEFS[bt];
    let tx = Math.floor(wxFP / FP) - Math.floor(bd.w / 2);
    let ty = Math.floor(wyFP / FP) - Math.floor(bd.h / 2);
    if (bd.onGeyser) {
      let bestD = 3.5;
      for (let r = 0; r < sim.rCount; r++) {
        if (!sim.rActive[r] || sim.rType[r] !== RES_GAS || sim.rHasRefinery[r]) continue;
        const d = Math.hypot(sim.rTx[r] + 1 - wxFP / FP, sim.rTy[r] + 1 - wyFP / FP);
        if (d < bestD) { bestD = d; tx = sim.rTx[r]; ty = sim.rTy[r]; }
      }
    }
    const ok = ctx.issuePlayerCmd({
      type: CMD_BUILD,
      unitIds: Array.from(this.selectedUnits),
      bType: bt, tx, ty, queue: shift,
    });
    if (ok) {
      this.renderer.addPing((tx + bd.w / 2) * FP, (ty + bd.h / 2) * FP, '#facc15');
      if (ctx.audio) ctx.audio.playOrder(false);
      if (!shift) this.buildMode = -1;
    } else {
      if (ctx.audio) ctx.audio.playError();
    }
    ctx.onStateChange();
  }

  triggerCommandKey(action) {
    const ctx = this.getContext();
    if (!this._isInteractivePlay()) return;
    const sim = ctx.sim;
    this.pruneDead(sim);
    const ids = Array.from(this.selectedUnits);

    if (action === 'attack') { if (ids.length) { this.commandMode = 'attack'; this.buildMode = -1; } }
    else if (action === 'move') { if (ids.length) { this.commandMode = 'move'; this.buildMode = -1; } }
    else if (action === 'patrol') { if (ids.length) { this.commandMode = 'patrol'; this.buildMode = -1; } }
    else if (action === 'hold') {
      if (ids.length) {
        ctx.issuePlayerCmd({ type: CMD_HOLD, unitIds: ids });
        if (ctx.audio) ctx.audio.playOrder(false);
      }
    } else if (action === 'stop') {
      if (ids.length) {
        ctx.issuePlayerCmd({ type: CMD_STOP, unitIds: ids });
        if (ctx.audio) ctx.audio.playOrder(false);
      }
    } else if (action.startsWith('build:')) {
      const bt = parseInt(action.slice(6), 10);
      this.buildMode = bt;
      this.commandMode = null;
    } else if (action.startsWith('train:')) {
      const ut = parseInt(action.slice(6), 10);
      if (this.selectedBldgs.size > 0) {
        const ok = ctx.issuePlayerCmd({ type: CMD_TRAIN, bldgIds: Array.from(this.selectedBldgs), unitType: ut });
        if (ctx.audio) ok ? ctx.audio.playSelect() : ctx.audio.playError();
      }
    }
    ctx.onStateChange();
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    this.keys.add(e.code);
    const ctx = this.getContext();
    if (!ctx || !ctx.sim) return;
    if (ctx.audio) ctx.audio.unlock();

    // Replay/Demo pause shortcut
    if (e.code === 'Space' && !this._isInteractivePlay()) {
      e.preventDefault();
      if (ctx.onTogglePause) ctx.onTogglePause();
      return;
    }

    if (!this._isInteractivePlay()) return;
    const sim = ctx.sim;
    const k = e.key.toUpperCase();

    if (e.code === 'Escape') {
      this.commandMode = null;
      this.buildMode = -1;
      ctx.onStateChange();
      return;
    }

    // Space: jump camera to latest player alert or Command Center
    if (e.code === 'Space') {
      e.preventDefault();
      for (let i = sim.alerts.length - 1; i >= 0; i--) {
        if (sim.alerts[i].team === 0 && sim.tick - sim.alerts[i].tick < 200) {
          this.renderer.camX = (sim.alerts[i].x / FP) * TILE_PX;
          this.renderer.camY = (sim.alerts[i].y / FP) * TILE_PX;
          return;
        }
      }
      for (let i = 0; i < sim.bCount; i++) {
        if (sim.bAlive[i] && sim.bTeam[i] === 0 && sim.bType[i] === B_CC) {
          this.renderer.camX = (sim.bTx[i] + 1.5) * TILE_PX;
          this.renderer.camY = (sim.bTy[i] + 1.5) * TILE_PX;
          return;
        }
      }
      return;
    }

    // F2: select all combat units
    if (e.code === 'F2') {
      e.preventDefault();
      this.selectedUnits.clear();
      this.selectedBldgs.clear();
      for (let i = 0; i < sim.uCount; i++) {
        if (sim.uAlive[i] && sim.uTeam[i] === 0 && !UNIT_DEFS[sim.uType[i]].isWorker) {
          this.selectedUnits.add(sim.uId[i]);
        }
      }
      if (ctx.audio) ctx.audio.playSelect();
      ctx.onStateChange();
      return;
    }

    // Control groups 0..9
    if (e.code.startsWith('Digit')) {
      const num = parseInt(e.code.slice(5), 10);
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.controlGroups[num] = {
          units: Array.from(this.selectedUnits),
          bldgs: Array.from(this.selectedBldgs),
        };
        if (ctx.audio) ctx.audio.playSelect();
        ctx.onStateChange();
      } else if (e.shiftKey) {
        const g = this.controlGroups[num];
        for (const id of this.selectedUnits) if (!g.units.includes(id)) g.units.push(id);
        for (const id of this.selectedBldgs) if (!g.bldgs.includes(id)) g.bldgs.push(id);
        ctx.onStateChange();
      } else {
        const g = this.controlGroups[num];
        const aliveU = g.units.filter(id => { const i = sim.unitIdToIdx.get(id); return i !== undefined && sim.uAlive[i]; });
        const aliveB = g.bldgs.filter(id => { const i = sim.bldgIdToIdx.get(id); return i !== undefined && sim.bAlive[i]; });
        g.units = aliveU; g.bldgs = aliveB;
        if (aliveU.length || aliveB.length) {
          this.selectedUnits = new Set(aliveU);
          this.selectedBldgs = new Set(aliveB);
          const now = performance.now();
          if (this.lastGroupTap.num === num && now - this.lastGroupTap.time < 350) {
            // Double tap centers camera on group
            let cx = 0, cy = 0, n = 0;
            for (const id of aliveU) { const i = sim.unitIdToIdx.get(id); cx += sim.uX[i]; cy += sim.uY[i]; n++; }
            if (n === 0) for (const id of aliveB) { const i = sim.bldgIdToIdx.get(id); cx += (sim.bTx[i] + 1) * FP; cy += (sim.bTy[i] + 1) * FP; n++; }
            if (n > 0) {
              this.renderer.camX = (cx / n / FP) * TILE_PX;
              this.renderer.camY = (cy / n / FP) * TILE_PX;
            }
          }
          this.lastGroupTap = { num, time: now };
          if (ctx.audio) ctx.audio.playSelect();
          ctx.onStateChange();
        }
      }
      return;
    }

    // Tab: cycle subgroup type
    if (e.code === 'Tab' && this.selectedUnits.size > 0) {
      e.preventDefault();
      const types = new Set();
      for (const id of this.selectedUnits) {
        const si = sim.unitIdToIdx.get(id);
        if (si !== undefined && sim.uAlive[si]) types.add(sim.uType[si]);
      }
      const list = Array.from(types).sort((a, b) => a - b);
      if (list.length > 1) {
        const pos = list.indexOf(this.activeSubType);
        this.activeSubType = list[(pos + 1) % list.length];
        ctx.onStateChange();
      }
      return;
    }

    // Unit hotkeys
    if (this.selectedUnits.size > 0) {
      const hasWorker = Array.from(this.selectedUnits).some(id => {
        const i = sim.unitIdToIdx.get(id);
        return i !== undefined && sim.uAlive[i] && UNIT_DEFS[sim.uType[i]].isWorker;
      });
      if (k === 'A') { this.triggerCommandKey('attack'); return; }
      if (k === 'M') { this.triggerCommandKey('move'); return; }
      if (k === 'P') { this.triggerCommandKey('patrol'); return; }
      if (k === 'H') { this.triggerCommandKey('hold'); return; }
      if (k === 'S') { this.triggerCommandKey('stop'); return; }
      if (hasWorker) {
        for (const bd of BUILDING_DEFS) {
          if (bd.hotkey === k) { this.triggerCommandKey('build:' + bd.id); return; }
        }
      }
    }

    // Building train hotkeys
    if (this.selectedBldgs.size > 0) {
      const firstId = Array.from(this.selectedBldgs)[0];
      const bi = sim.bldgIdToIdx.get(firstId);
      if (bi !== undefined && sim.bAlive[bi]) {
        const bDef = BUILDING_DEFS[sim.bType[bi]];
        for (const ut of bDef.trains) {
          if (UNIT_DEFS[ut].hotkey === k) {
            this.triggerCommandKey('train:' + ut);
            return;
          }
        }
      }
    }
  }

  updateCamera(dt, allowEdgeScroll) {
    const speed = (680 / this.renderer.zoom) * dt;
    let moved = false;
    if (this.keys.has('ArrowLeft')) { this.renderer.camX -= speed; moved = true; }
    if (this.keys.has('ArrowRight')) { this.renderer.camX += speed; moved = true; }
    if (this.keys.has('ArrowUp')) { this.renderer.camY -= speed; moved = true; }
    if (this.keys.has('ArrowDown')) { this.renderer.camY += speed; moved = true; }

    if (allowEdgeScroll && this.mouseInside && !this.dragStart && !this.panning) {
      const m = 14;
      if (this.mouseScreen.x < m) { this.renderer.camX -= speed; moved = true; }
      if (this.mouseScreen.x > this.renderer.viewW - m) { this.renderer.camX += speed; moved = true; }
      if (this.mouseScreen.y < m) { this.renderer.camY -= speed; moved = true; }
      if (this.mouseScreen.y > this.renderer.viewH - m) { this.renderer.camY += speed; moved = true; }
    }
    if (moved) {
      const ctx = this.getContext();
      if (ctx && ctx.onCameraManual) ctx.onCameraManual();
    }
  }
}

__exp.InputController = InputController;
  };
  __mods['modes.js'] = function(__exp, __req) {
// Special judge & spectator modes: ?demo=1 auto-camera, ?stress=1 telemetry, ?verify=1 suite.
const { FP, FP_SHIFT } = __req('sim/fp.js');
const { U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY, UNIT_DEFS, CMD_ATTACK_MOVE } = __req('sim/defs.js');
const { Simulation } = __req('sim/sim.js');
const { createAiState, stepAI } = __req('sim/ai.js');
const { ReplayRecorder, ReplayPlayer } = __req('sim/replay.js');
const { TILE_PX } = __req('sprites.js');

// Smooth auto-camera for ?demo=1: follows the hottest combat zone with dwell hysteresis.
class DemoCamera {
  constructor() {
    this.enabled = true;
    this.targetX = 64 * TILE_PX;
    this.targetY = 64 * TILE_PX;
    this.lastSwitchSec = -10;
  }

  update(sim, renderer, dt, timeSec) {
    if (!this.enabled) return;

    // Pick hottest cell in sim.battleHeat (64x64 grid of 2x2 tiles)
    let bestScore = 0;
    let bestX = this.targetX;
    let bestY = this.targetY;
    const bh = sim.battleHeat;
    for (let cy = 0; cy < 64; cy++) {
      const row = cy * 64;
      for (let cx = 0; cx < 64; cx++) {
        const s = bh[row + cx];
        if (s > bestScore) {
          bestScore = s;
          bestX = (cx * 2 + 1) * TILE_PX;
          bestY = (cy * 2 + 1) * TILE_PX;
        }
      }
    }

    // Fallback: track army centroid of units actively fighting or center bridge
    if (bestScore < 6) {
      let ax = 0, ay = 0, n = 0;
      for (let i = 0; i < sim.uCount; i++) {
        if (!sim.uAlive[i] || sim.uType[i] === 0) continue;
        if (sim.uHasTarget[i]) {
          ax += sim.uX[i]; ay += sim.uY[i]; n++;
        }
      }
      if (n > 0) {
        bestX = (ax / n / FP) * TILE_PX;
        bestY = (ay / n / FP) * TILE_PX;
        bestScore = 20;
      } else {
        bestX = 64 * TILE_PX;
        bestY = 64 * TILE_PX;
      }
    }

    if (timeSec - this.lastSwitchSec >= 2.2) {
      const dist = Math.hypot(bestX - this.targetX, bestY - this.targetY);
      if (dist > 140 || bestScore > 12) {
        this.targetX = bestX;
        this.targetY = bestY;
        this.lastSwitchSec = timeSec;
      }
    }

    const k = Math.min(1, dt * 2.2);
    renderer.camX += (this.targetX - renderer.camX) * k;
    renderer.camY += (this.targetY - renderer.camY) * k;
  }
}

// Automated ?verify=1 verification harness running inside the browser with live progress UI!
async function runBrowserVerification(onProgress) {
  const checks = [];
  const yieldUI = () => new Promise(r => setTimeout(r, 0));

  // Check 1: 10-minute (12,000 ticks) bit-exact determinism (2 full runs, per-tick hash compare)
  onProgress('1/4 · 10분(12,000틱) 결정성 해시 비교 실행 중... (1회차)');
  await yieldUI();

  function runMatch(seed, maxTicks, record, progressPrefix) {
    const sim = new Simulation('twin_peaks', seed);
    sim.setupStandardMatch();
    sim.aiStates = [createAiState(0, 'aggressive'), createAiState(1, 'normal')];
    const rec = record ? new ReplayRecorder('twin_peaks', seed, 'demo') : null;
    const issueCmd = (team, cmd) => {
      if (rec) rec.record(sim.tick, team, cmd);
      return sim.issueCommand(team, cmd);
    };
    const hashes = new Array(maxTicks);
    const stepBatch = 400;
    return (async () => {
      for (let t = 0; t < maxTicks; t++) {
        if (sim.winner === -1) {
          stepAI(sim, sim.aiStates[0], issueCmd);
          stepAI(sim, sim.aiStates[1], issueCmd);
        }
        sim.step();
        hashes[t] = sim.hashState();
        if (t > 0 && t % stepBatch === 0) {
          onProgress(`${progressPrefix} (${t}/${maxTicks} 틱)`);
          await yieldUI();
        }
      }
      if (rec) {
        rec.totalTicks = maxTicks;
        rec.winner = sim.winner;
      }
      return { hashes, rec, winner: sim.winner };
    })();
  }

  const r1 = await runMatch(20261224, 12000, true, '1/4 · 결정성 검사 1회차');
  const r2 = await runMatch(20261224, 12000, false, '1/4 · 결정성 검사 2회차');

  let mismatches = 0;
  let firstMismatch = -1;
  for (let i = 0; i < 12000; i++) {
    if (r1.hashes[i] !== r2.hashes[i]) {
      mismatches++;
      if (firstMismatch < 0) firstMismatch = i + 1;
    }
  }
  checks.push({
    name: '10분(12,000틱) 2회 실행 해시 일치',
    pass: mismatches === 0,
    measured: mismatches === 0 ? `12,000/12,000 일치 (${r1.hashes[11999]})` : `불일치 ${mismatches}틱 (최초 ${firstMismatch}틱)`,
    expected: '12,000/12,000 일치',
  });

  // Check 2: Replay command-only JSON roundtrip + random-access seek equivalence & latency (<1s)
  onProgress('2/4 · 명령 전용 리플레이 중간 점프 및 속도 검증 중...');
  await yieldUI();
  const json = r1.rec.toJSON();
  const parsed = ReplayRecorder.fromJSON(json);
  const rp = new ReplayPlayer(parsed);
  rp.preindex(12000);
  const seekTargets = [2400, 6000, 9600, 12000];
  let allSeekOk = true;
  let maxSeekMs = 0;
  const badTicks = [];
  for (const target of seekTargets) {
    const s0 = performance.now();
    rp.seekTo(target);
    const dtMs = performance.now() - s0;
    if (dtMs > maxSeekMs) maxSeekMs = dtMs;
    const h = rp.sim.hashState();
    if (h !== r1.hashes[target - 1]) {
      allSeekOk = false;
      badTicks.push(target);
    }
  }
  checks.push({
    name: '리플레이 중간 점프 상태 일치 (명령만 저장)',
    pass: allSeekOk,
    measured: allSeekOk
      ? `${seekTargets.length}/${seekTargets.length} 일치 (JSON ${(json.length / 1024).toFixed(1)}KB)`
      : `불일치 틱: ${badTicks.join(', ')}`,
    expected: '모든 점프 시점 해시 일치',
  });
  checks.push({
    name: '리플레이 임의 시점 점프 속도',
    pass: maxSeekMs < 1000,
    measured: `최대 ${maxSeekMs.toFixed(1)} ms`,
    expected: '< 1000 ms',
  });

  // Check 3: 500-unit narrow bridge crossing (0 stuck, multi-lane spread, low overlap)
  onProgress('3/4 · 500기 좁은 다리 건너기 검사 중...');
  await yieldUI();
  const bs = new Simulation('bridge_test', 42);
  bs.setupBridgeTest();
  let peakLanes = 0;
  let crossedTick = -1;
  let maxSevereOverlap = 0;
  const maxBridgeTicks = 1800;
  for (let t = 0; t < maxBridgeTicks; t++) {
    bs.step();
    const lanes = new Set();
    let crossed = 0;
    for (let i = 0; i < bs.uCount; i++) {
      if (!bs.uAlive[i]) continue;
      const tx = bs.uX[i] >> FP_SHIFT;
      const ty = bs.uY[i] >> FP_SHIFT;
      if (tx >= 59 && tx <= 66 && ty >= 62 && ty <= 65) lanes.add(ty);
      if (tx >= 69) crossed++;
    }
    if (lanes.size > peakLanes) peakLanes = lanes.size;
    if (t % 40 === 0) {
      let severe = 0;
      let total = 0;
      for (let i = 0; i < bs.uCount; i++) {
        if (!bs.uAlive[i]) continue;
        total++;
        const ri = UNIT_DEFS[bs.uType[i]].radius;
        for (let j = i + 1; j < bs.uCount; j++) {
          if (!bs.uAlive[j]) continue;
          const dx = bs.uX[i] - bs.uX[j];
          const dy = bs.uY[i] - bs.uY[j];
          const lim = (ri + UNIT_DEFS[bs.uType[j]].radius) * 0.5;
          if (Math.abs(dx) < lim && Math.abs(dy) < lim && dx * dx + dy * dy < lim * lim) {
            severe++;
            break;
          }
        }
      }
      const pct = total > 0 ? (severe / total) * 100 : 0;
      if (pct > maxSevereOverlap) maxSevereOverlap = pct;
    }
    if (crossed === 500) {
      crossedTick = bs.tick;
      break;
    }
    if (t % 200 === 0) await yieldUI();
  }
  let stuck = 0;
  for (let i = 0; i < bs.uCount; i++) {
    if (bs.uAlive[i] && (bs.uX[i] >> FP_SHIFT) < 69) stuck++;
  }
  checks.push({
    name: '좁은 다리 500기 건너기 (낀 유닛 0기)',
    pass: stuck === 0,
    measured: `끼임 ${stuck}기 / 500기 (${crossedTick > 0 ? (crossedTick / 20).toFixed(1) + '초 완료' : '미완료'})`,
    expected: '0기 끼임',
  });
  checks.push({
    name: '좁은 다리 다중 차선 분산 (한 줄 행진 방지)',
    pass: peakLanes >= 3,
    measured: `최대 동시 사용 차선 ${peakLanes}/4, 심한 겹침 최대 ${maxSevereOverlap.toFixed(1)}%`,
    expected: '>= 3/4 차선 사용',
  });

  // Check 4: Equal-resource unit counter triangle
  onProgress('4/4 · 동일 자원 상성 역전 검사 중...');
  await yieldUI();
  function runDuel(tA, nA, tB, nB) {
    const s = new Simulation('bridge_test', 100);
    s.noVictoryCheck = true;
    const idsA = [];
    const idsB = [];
    for (let i = 0; i < nA; i++) {
      const col = i % 4, row = (i / 4) | 0;
      const u = s.spawnUnit(0, tA, (30 - col * 2) * FP, (55 + row * 2) * FP);
      idsA.push(s.uId[u]);
    }
    for (let i = 0; i < nB; i++) {
      const col = i % 4, row = (i / 4) | 0;
      const u = s.spawnUnit(1, tB, (44 + col * 2) * FP, (55 + row * 2) * FP);
      idsB.push(s.uId[u]);
    }
    s.issueCommand(0, { type: CMD_ATTACK_MOVE, unitIds: idsA, x: 48 * FP, y: 59 * FP });
    s.issueCommand(1, { type: CMD_ATTACK_MOVE, unitIds: idsB, x: 26 * FP, y: 59 * FP });
    for (let t = 0; t < 900; t++) {
      s.step();
      if (s.teamUnitCount[0] === 0 || s.teamUnitCount[1] === 0) break;
    }
    return s.teamUnitCount[0] > s.teamUnitCount[1];
  }
  const c1 = runDuel(U_RIFLE, 16, U_RANGER, 10);
  const c2 = runDuel(U_RANGER, 10, U_TANK, 4);
  const c3 = runDuel(U_TANK, 4, U_RIFLE, 16);
  const c4 = runDuel(U_VANGUARD, 8, U_ARTILLERY, 4);
  const c5 = runDuel(U_ARTILLERY, 4, U_TANK, 4);
  const passedDuels = [c1, c2, c3, c4, c5].filter(Boolean).length;
  checks.push({
    name: '유닛 상성 역전 (동일 자원 가치)',
    pass: passedDuels === 5,
    measured: `보병>대전차(${c1 ? 'O' : 'X'}) · 대전차>중전차(${c2 ? 'O' : 'X'}) · 중전차>보병(${c3 ? 'O' : 'X'}) · 돌격>자주포(${c4 ? 'O' : 'X'}) · 자주포>중전차(${c5 ? 'O' : 'X'})`,
    expected: '5/5 상성 성립',
  });

  const result = { done: true, checks };
  window.__verify = result;
  return result;
}

__exp.DemoCamera = DemoCamera;
__exp.runBrowserVerification = runBrowserVerification;
  };
  __mods['ui.js'] = function(__exp, __req) {
// HUD, Command Card, Selection Panel, Replay Bar, Title Overlay, Stress & Verify UI.
const { UNIT_DEFS, BUILDING_DEFS, U_WORKER, CMD_CANCEL_QUEUE, TICK_HZ } = __req('sim/defs.js');
function formatClock(ticks) {
  const sec = Math.floor(ticks / TICK_HZ);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
class UIController {
  constructor(handlers) {
    this.h = handlers;
    this.el = {
      titleOverlay: document.getElementById('title-overlay'),
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      selPanel: document.getElementById('selection-panel'),
      cmdCard: document.getElementById('command-card'),
      topLeft: document.getElementById('top-left'),
      topCenter: document.getElementById('top-center'),
      topRight: document.getElementById('top-right'),
      replayBar: document.getElementById('replay-bar'),
      replaySlider: document.getElementById('replay-slider'),
      replayTime: document.getElementById('replay-time'),
      replayMarkers: document.getElementById('replay-markers'),
      replayPlayBtn: document.getElementById('replay-play'),
      stressHud: document.getElementById('stress-hud'),
      verifyOverlay: document.getElementById('verify-overlay'),
      verifyProgress: document.getElementById('verify-progress'),
      verifyBody: document.getElementById('verify-body'),
      victoryOverlay: document.getElementById('victory-overlay'),
      victoryTitle: document.getElementById('victory-title'),
      victorySub: document.getElementById('victory-sub'),
      fileInput: document.getElementById('replay-file-input'),
      fogBtn: document.getElementById('btn-fog'),
      autoCamBtn: document.getElementById('btn-autocam'),
      muteBtn: document.getElementById('btn-mute'),
      pauseBtn: document.getElementById('btn-pause'),
      seedInput: document.getElementById('seed-input'),
      diffSelect: document.getElementById('diff-select'),
      modeBadge: document.getElementById('mode-badge'),
      groupBar: document.getElementById('group-bar'),
    };
    this._lastCmdSig = '';
    this._lastSelSig = '';
    this._bind();
  }

  _bind() {
    document.getElementById('btn-start-play').onclick = () => {
      const seed = parseInt(this.el.seedInput.value, 10) || 20261224;
      const diff = this.el.diffSelect.value || 'normal';
      this.h.startPlay(seed, diff);
    };
    document.getElementById('btn-start-demo').onclick = () => {
      const seed = parseInt(this.el.seedInput.value, 10) || 20261224;
      this.h.startDemo(seed);
    };
    document.getElementById('btn-start-stress').onclick = () => this.h.startStress();
    document.getElementById('btn-start-verify').onclick = () => this.h.startVerify();
    document.getElementById('btn-load-title').onclick = () => this.el.fileInput.click();
    document.getElementById('btn-load-top').onclick = () => this.el.fileInput.click();
    document.getElementById('btn-save-top').onclick = () => this.h.exportReplay();
    document.getElementById('btn-menu').onclick = () => this.h.goTitle();
    document.getElementById('btn-victory-menu').onclick = () => this.h.goTitle();
    document.getElementById('btn-victory-save').onclick = () => this.h.exportReplay();
    document.getElementById('btn-victory-replay').onclick = () => this.h.watchLastReplay();
    document.getElementById('btn-stress-restart').onclick = () => this.h.startStress();

    this.el.muteBtn.onclick = () => this.h.toggleMute();
    this.el.pauseBtn.onclick = () => this.h.togglePause();
    this.el.fogBtn.onclick = () => this.h.cycleFog();
    this.el.autoCamBtn.onclick = () => this.h.toggleAutoCam();

    document.querySelectorAll('[data-speed]').forEach(btn => {
      btn.onclick = () => this.h.setSpeed(parseInt(btn.dataset.speed, 10));
    });

    this.el.replayPlayBtn.onclick = () => this.h.togglePause();
    this.el.replaySlider.oninput = () => {
      const t = parseInt(this.el.replaySlider.value, 10);
      this.h.seekReplay(t);
    };
    document.getElementById('btn-replay-export').onclick = () => this.h.exportReplay();
    document.getElementById('btn-replay-close').onclick = () => this.h.goTitle();

    this.el.fileInput.onchange = e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.h.importReplay(String(reader.result));
        } catch (err) {
          alert('리플레이 불러오기 실패: ' + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    };
  }

  setModeVisibility(mode) {
    this.el.titleOverlay.classList.toggle('hidden', mode !== 'title');
    this.el.hudTop.classList.toggle('hidden', mode === 'title' || mode === 'verify');
    this.el.hudBottom.classList.toggle('hidden', mode === 'title' || mode === 'verify');
    this.el.replayBar.classList.toggle('hidden', mode !== 'replay');
    this.el.stressHud.classList.toggle('hidden', mode !== 'stress');
    this.el.verifyOverlay.classList.toggle('hidden', mode !== 'verify');
    this.el.victoryOverlay.classList.add('hidden');
    this.el.fogBtn.classList.toggle('hidden', mode === 'play' || mode === 'stress');
    this.el.autoCamBtn.classList.toggle('hidden', mode !== 'demo');
    this.el.groupBar.classList.toggle('hidden', mode !== 'play');
    this._lastCmdSig = '';
    this._lastSelSig = '';
  }

  showVictory(winner, mode, sim) {
    this.el.victoryOverlay.classList.remove('hidden');
    if (mode === 'play') {
      this.el.victoryTitle.textContent = winner === 0 ? '승리!' : (winner === 1 ? '패배' : '무승부');
    } else {
      this.el.victoryTitle.textContent = winner === 0 ? '블루 진영 승리' : (winner === 1 ? '레드 진영 승리' : '무승부');
    }
    this.el.victorySub.textContent = `경기 시간 ${formatClock(sim.tick)} · 처치 ${sim.teamKills[0]} : ${sim.teamKills[1]} · 채취 광물 ${sim.teamGatheredMin[0]} / ${sim.teamGatheredMin[1]}`;
  }

  updateTopBar(sim, mode, paused, speed, muted, autoCam) {
    if (mode === 'play') {
      this.el.topLeft.innerHTML =
        `<span class="res min">◆ ${sim.minerals[0]}</span>` +
        `<span class="res gas">● ${sim.gas[0]}</span>` +
        `<span class="res sup ${sim.supplyUsed[0] >= sim.supplyMax[0] ? 'cap' : ''}">▲ ${sim.supplyUsed[0]}/${sim.supplyMax[0]}</span>`;
      this.el.modeBadge.textContent = '대전';
    } else {
      this.el.topLeft.innerHTML =
        `<span class="team-tag blue">BLUE ${sim.teamUnitCount[0]}기 · ◆${sim.minerals[0]} ●${sim.gas[0]} (${sim.supplyUsed[0]}/${sim.supplyMax[0]})</span>` +
        `<span class="team-tag red">RED ${sim.teamUnitCount[1]}기 · ◆${sim.minerals[1]} ●${sim.gas[1]} (${sim.supplyUsed[1]}/${sim.supplyMax[1]})</span>`;
      this.el.modeBadge.textContent = mode === 'demo' ? 'DEMO' : (mode === 'replay' ? 'REPLAY' : 'STRESS');
    }
    this.el.topCenter.textContent = formatClock(sim.tick);
    this.el.pauseBtn.textContent = paused ? '▶' : '⏸';
    this.el.muteBtn.textContent = muted ? '🔇' : '🔊';
    this.el.fogBtn.textContent = sim.fogOverride === -1 ? '시야: 전체' : (sim.fogOverride === 0 ? '시야: 블루' : '시야: 레드');
    this.el.autoCamBtn.textContent = autoCam ? '자동카메라 ON' : '자동카메라 OFF';
    document.querySelectorAll('[data-speed]').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.speed, 10) === speed);
    });
  }

  updateStressHud(stats, sim) {
    this.el.stressHud.innerHTML =
      `<div class="stress-title">500 vs 500 스트레스 테스트</div>` +
      `<div class="stress-row"><span>FPS</span><b>${stats.fps.toFixed(1)}</b></div>` +
      `<div class="stress-row"><span>Sim ms</span><b>${stats.simAvg.toFixed(2)} / ${stats.simMax.toFixed(2)}</b></div>` +
      `<div class="stress-row"><span>Render ms</span><b>${stats.renAvg.toFixed(2)} / ${stats.renMax.toFixed(2)}</b></div>` +
      `<div class="stress-row"><span>유닛</span><b>${sim.teamUnitCount[0]} + ${sim.teamUnitCount[1]} = ${sim.teamUnitCount[0] + sim.teamUnitCount[1]}</b></div>` +
      `<div class="stress-row"><span>Tick</span><b>${sim.tick}</b></div>` +
      `<div class="stress-row"><span>Hash</span><b>${stats.hash}</b></div>` +
      `<button id="btn-stress-restart-dyn" class="btn-mini">재시작</button>`;
    const rb = document.getElementById('btn-stress-restart-dyn');
    if (rb) rb.onclick = () => this.h.startStress();
  }

  updateReplayBar(rp) {
    const total = rp.totalTicks;
    this.el.replaySlider.max = String(total);
    this.el.replaySlider.value = String(rp.sim.tick);
    this.el.replayTime.textContent = `${formatClock(rp.sim.tick)} / ${formatClock(total)}`;
    this.el.replayPlayBtn.textContent = rp.playing ? '⏸' : '▶';
    if (rp.killTicks.length > 0 && this.el.replayMarkers.childElementCount !== Math.min(80, rp.killTicks.length)) {
      const frag = document.createDocumentFragment();
      const step = Math.max(1, Math.floor(rp.killTicks.length / 80));
      for (let i = 0; i < rp.killTicks.length; i += step) {
        const dot = document.createElement('span');
        dot.className = 'r-marker';
        dot.style.left = `${(rp.killTicks[i] / Math.max(1, total)) * 100}%`;
        frag.appendChild(dot);
      }
      this.el.replayMarkers.innerHTML = '';
      this.el.replayMarkers.appendChild(frag);
    }
  }

  updateGroupBar(input) {
    const html = [];
    for (let i = 1; i <= 9; i++) {
      const g = input.controlGroups[i];
      const cnt = g.units.length + g.bldgs.length;
      if (cnt > 0) html.push(`<button class="grp-pill" data-grp="${i}"><span>${i}</span><em>${cnt}</em></button>`);
    }
    this.el.groupBar.innerHTML = html.join('');
    this.el.groupBar.querySelectorAll('[data-grp]').forEach(btn => {
      btn.onclick = () => {
        const num = parseInt(btn.dataset.grp, 10);
        const ev = new KeyboardEvent('keydown', { code: 'Digit' + num, key: String(num) });
        window.dispatchEvent(ev);
      };
    });
  }

  updateSelectionAndCard(sim, input, mode) {
    if (mode !== 'play') {
      const counts = [new Int32Array(6), new Int32Array(6)];
      for (let i = 0; i < sim.uCount; i++) {
        if (sim.uAlive[i]) counts[sim.uTeam[i]][sim.uType[i]]++;
      }
      this.el.selPanel.innerHTML =
        `<div class="spec-grid">` +
        `<div class="spec-row blue"><b>BLUE</b><span>처치 ${sim.teamKills[0]}</span><span>건물 ${sim.teamBldgCount[0]}</span><span>보병${counts[0][1]}·대전${counts[0][2]}·돌격${counts[0][3]}·전차${counts[0][4]}·포${counts[0][5]}</span></div>` +
        `<div class="spec-row red"><b>RED</b><span>처치 ${sim.teamKills[1]}</span><span>건물 ${sim.teamBldgCount[1]}</span><span>보병${counts[1][1]}·대전${counts[1][2]}·돌격${counts[1][3]}·전차${counts[1][4]}·포${counts[1][5]}</span></div>` +
        `<div class="spec-hint">${mode === 'demo' ? 'AI vs AI 관전 · 휠 확대/축소 · 미니맵 이동' : (mode === 'replay' ? '리플레이 재생 · 위 타임라인으로 즉시 이동' : '500 vs 500 대규모 교전 테스트 진행 중')}</div></div>`;
      this.el.cmdCard.classList.add('hidden');
      this._lastCmdSig = '';
      this._lastSelSig = '';
      return;
    }
    this.el.cmdCard.classList.remove('hidden');

    input.pruneDead(sim);
    const uIds = Array.from(input.selectedUnits);
    const bIds = Array.from(input.selectedBldgs);

    // Build selection panel signature (avoids rebuilding DOM unnecessarily every frame)
    const selSig = `${uIds.length}:${bIds.length}:${input.activeSubType}:${sim.tick >> 2}`;
    if (selSig !== this._lastSelSig) {
      this._lastSelSig = selSig;
      this._renderSelectionPanel(sim, input, uIds, bIds);
    }

    const hasWorker = uIds.some(id => {
      const i = sim.unitIdToIdx.get(id);
      return i !== undefined && sim.uAlive[i] && UNIT_DEFS[sim.uType[i]].isWorker;
    });
    const firstBldgType = bIds.length ? (() => {
      const bi = sim.bldgIdToIdx.get(bIds[0]);
      return bi !== undefined && sim.bAlive[bi] ? sim.bType[bi] : -1;
    })() : -1;
    const cmdSig = `${uIds.length > 0 ? 1 : 0}:${hasWorker ? 1 : 0}:${firstBldgType}:${input.commandMode}:${input.buildMode}:${sim.minerals[0] >= 50 ? 1 : 0}:${sim.hasCompletedBuilding(0, 3) ? 1 : 0}`;
    if (cmdSig !== this._lastCmdSig) {
      this._lastCmdSig = cmdSig;
      this._renderCommandCard(sim, input, uIds, bIds, hasWorker, firstBldgType);
    }
  }

  _renderSelectionPanel(sim, input, uIds, bIds) {
    if (uIds.length === 1) {
      const si = sim.unitIdToIdx.get(uIds[0]);
      const d = UNIT_DEFS[sim.uType[si]];
      const hp = sim.uHp[si];
      this.el.selPanel.innerHTML =
        `<div class="sel-card">` +
        `<div class="sel-title">${d.name} <span class="badge">${d.armorClass === 1 ? '중장갑' : '경장갑'}</span></div>` +
        `<div class="hp-bar"><div style="width:${Math.round((hp / d.hp) * 100)}%"></div></div>` +
        `<div class="sel-stats">HP ${hp}/${d.hp} · 공격 ${d.dmg} · 방어 ${d.armor} · 처치 ${sim.uKills[si]}</div>` +
        `<div class="sel-role">${d.role}</div></div>`;
      return;
    }

    if (uIds.length > 1) {
      const counts = new Int32Array(6);
      for (const id of uIds) {
        const si = sim.unitIdToIdx.get(id);
        if (si !== undefined) counts[sim.uType[si]]++;
      }
      let html = `<div class="sel-multi-head">선택됨: <b>${uIds.length}기</b> (클릭하여 종류 필터 · Tab 전환)</div><div class="sel-badges">`;
      for (let t = 0; t < 6; t++) {
        if (!counts[t]) continue;
        const active = input.activeSubType === t ? 'active' : '';
        html += `<button class="u-badge ${active}" data-filter-type="${t}">${UNIT_DEFS[t].short} <b>${counts[t]}</b></button>`;
      }
      html += '</div>';
      this.el.selPanel.innerHTML = html;
      this.el.selPanel.querySelectorAll('[data-filter-type]').forEach(btn => {
        btn.onclick = () => {
          const ft = parseInt(btn.dataset.filterType, 10);
          const next = new Set();
          for (const id of input.selectedUnits) {
            const si = sim.unitIdToIdx.get(id);
            if (si !== undefined && sim.uType[si] === ft) next.add(id);
          }
          input.selectedUnits = next;
          input.activeSubType = ft;
          this._lastSelSig = '';
          this._lastCmdSig = '';
        };
      });
      return;
    }

    if (bIds.length >= 1) {
      const bi = sim.bldgIdToIdx.get(bIds[0]);
      if (bi === undefined) { this.el.selPanel.innerHTML = ''; return; }
      const d = BUILDING_DEFS[sim.bType[bi]];
      const hp = sim.bHp[bi];
      let html = `<div class="sel-card"><div class="sel-title">${d.name}${bIds.length > 1 ? ` ×${bIds.length}` : ''}</div>` +
        `<div class="hp-bar"><div style="width:${Math.round((hp / d.hp) * 100)}%"></div></div>` +
        `<div class="sel-stats">HP ${hp}/${d.hp} · ${sim.bBuilt[bi] ? '가동 중' : `건설 중 ${Math.round((sim.bBuildProg[bi] / d.buildTicks) * 100)}%`}</div>`;
      const qLen = sim.bQLen[bi];
      if (qLen > 0) {
        const base = bi * 5;
        html += `<div class="queue-row">`;
        for (let q = 0; q < qLen; q++) {
          const uDef = UNIT_DEFS[sim.bQTypes[base + q]];
          const pct = q === 0 ? Math.round((sim.bTrainProg[bi] / uDef.buildTicks) * 100) : 0;
          html += `<button class="q-slot" data-cancel-bldg="${sim.bId[bi]}" data-cancel-slot="${q}" title="클릭하여 취소(100% 환불)">${uDef.short}${q === 0 ? ` <em>${pct}%</em>` : ''}</button>`;
        }
        html += `</div>`;
      } else {
        html += `<div class="sel-role">${d.role}</div>`;
      }
      html += `</div>`;
      this.el.selPanel.innerHTML = html;
      this.el.selPanel.querySelectorAll('[data-cancel-slot]').forEach(btn => {
        btn.onclick = () => {
          this.h.issuePlayerCmd({
            type: CMD_CANCEL_QUEUE,
            bldgId: parseInt(btn.dataset.cancelBldg, 10),
            slot: parseInt(btn.dataset.cancelSlot, 10),
          });
          this._lastSelSig = '';
        };
      });
      return;
    }

    this.el.selPanel.innerHTML = '<div class="sel-empty">드래그 선택 · 더블클릭 같은 종류 · Ctrl+숫자 부대 지정 · 우클릭 이동/채취/공격/랠리</div>';
  }

  _renderCommandCard(sim, input, uIds, bIds, hasWorker, firstBldgType) {
    const btns = [];
    const addBtn = (label, hotkey, action, sub = '', active = false, disabled = false) => {
      btns.push(
        `<button class="cmd-btn ${active ? 'active' : ''} ${disabled ? 'disabled' : ''}" data-act="${action}" title="${label} ${sub}">` +
        `<span class="hk">${hotkey}</span><span class="lbl">${label}</span>${sub ? `<span class="cost">${sub}</span>` : ''}</button>`
      );
    };

    if (uIds.length > 0) {
      addBtn('이동', 'M', 'move', '', input.commandMode === 'move');
      addBtn('정지', 'S', 'stop');
      addBtn('홀드', 'H', 'hold');
      addBtn('어택땅', 'A', 'attack', '', input.commandMode === 'attack');
      addBtn('순찰', 'P', 'patrol', '', input.commandMode === 'patrol');
      if (hasWorker) {
        for (const bd of BUILDING_DEFS) {
          const reqOk = bd.req < 0 || sim.hasCompletedBuilding(0, bd.req);
          const cost = `${bd.minerals}${bd.gas ? '/' + bd.gas : ''}`;
          addBtn(bd.short, bd.hotkey, 'build:' + bd.id, cost, input.buildMode === bd.id, !reqOk);
        }
      }
    } else if (firstBldgType >= 0) {
      const bDef = BUILDING_DEFS[firstBldgType];
      for (const ut of bDef.trains) {
        const uDef = UNIT_DEFS[ut];
        const cost = `${uDef.minerals}${uDef.gas ? '/' + uDef.gas : ''}`;
        addBtn(uDef.short, uDef.hotkey, 'train:' + ut, cost, false, false);
      }
    }

    this.el.cmdCard.innerHTML = btns.join('');
    this.el.cmdCard.querySelectorAll('.cmd-btn').forEach(btn => {
      btn.onclick = () => input.triggerCommandKey(btn.dataset.act);
    });
  }

  setVerifyProgress(msg) {
    this.el.verifyProgress.textContent = msg;
  }

  renderVerifyResults(result) {
    const allPass = result.checks.every(c => c.pass);
    this.el.verifyProgress.textContent = allPass
      ? `모든 검증 항목 통과 (${result.checks.length}/${result.checks.length})`
      : `일부 항목 실패 (${result.checks.filter(c => c.pass).length}/${result.checks.length} 통과)`;
    this.el.verifyProgress.className = allPass ? 'verify-status pass' : 'verify-status fail';
    this.el.verifyBody.innerHTML = result.checks.map(c =>
      `<tr class="${c.pass ? 'row-pass' : 'row-fail'}">` +
      `<td><span class="pill ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>` +
      `<td>${c.name}</td>` +
      `<td class="mono">${c.measured}</td>` +
      `<td class="mono muted">${c.expected}</td></tr>`
    ).join('');
  }
}

__exp.formatClock = formatClock;
__exp.UIController = UIController;
  };
  __mods['main.js'] = function(__exp, __req) {
// Bootstrapping, 20Hz fixed-timestep accumulator loop, 60fps interpolated render, URL mode routing.
const { FP } = __req('sim/fp.js');
const { TICK_MS } = __req('sim/defs.js');
const { Simulation } = __req('sim/sim.js');
const { createAiState, stepAI } = __req('sim/ai.js');
const { ReplayRecorder, ReplayPlayer } = __req('sim/replay.js');
const { SoundEngine } = __req('audio.js');
const { Renderer } = __req('renderer.js');
const { InputController } = __req('input.js');
const { DemoCamera, runBrowserVerification } = __req('modes.js');
const { UIController } = __req('ui.js');
const { TILE_PX } = __req('sprites.js');

class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.miniCanvas = document.getElementById('minimap-canvas');
    this.audio = new SoundEngine();
    this.renderer = new Renderer(this.canvas, this.miniCanvas);
    this.demoCam = new DemoCamera();

    this.mode = 'title'; // title | play | demo | stress | replay | verify
    this.sim = null;
    this.recorder = null;
    this.lastReplay = null;
    this.replayPlayer = null;
    this.paused = false;
    this.speed = 1;
    this.accumulator = 0;
    this.lastFrameMs = performance.now();
    this.timeSec = 0;
    this.victoryShown = false;

    // Telemetry for ?stress=1
    this.fpsSamples = [];
    this.simSamples = [];
    this.renSamples = [];
    this.lastTelemetryUpdate = 0;

    this.input = new InputController(this.canvas, this.miniCanvas, this.renderer, () => ({
      sim: this.sim,
      mode: this.mode,
      audio: this.audio,
      issuePlayerCmd: cmd => this.issueCommand(0, cmd),
      onStateChange: () => this.ui.updateSelectionAndCard(this.sim, this.input, this.mode),
      onTogglePause: () => this.togglePause(),
      onCameraManual: () => { if (this.mode === 'demo') this.demoCam.enabled = false; },
    }));

    this.ui = new UIController({
      startPlay: (seed, diff) => this.startPlay(seed, diff),
      startDemo: seed => this.startDemo(seed),
      startStress: () => this.startStress(),
      startVerify: () => this.startVerify(),
      goTitle: () => this.goTitle(),
      exportReplay: () => this.exportReplay(),
      importReplay: txt => this.importReplay(txt),
      watchLastReplay: () => this.watchLastReplay(),
      toggleMute: () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.muted);
      },
      togglePause: () => this.togglePause(),
      setSpeed: s => { this.speed = s; if (this.replayPlayer) this.replayPlayer.speed = s; },
      cycleFog: () => {
        if (!this.sim) return;
        this.sim.fogOverride = this.sim.fogOverride === -1 ? 0 : (this.sim.fogOverride === 0 ? 1 : -1);
      },
      toggleAutoCam: () => { this.demoCam.enabled = !this.demoCam.enabled; },
      seekReplay: t => this.seekReplay(t),
      issuePlayerCmd: cmd => this.issueCommand(0, cmd),
    });

    window.addEventListener('resize', () => this._handleResize());
    this._handleResize();

    // Check URL query flags
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1') {
      this.startVerify();
    } else if (params.get('stress') === '1') {
      this.startStress();
    } else if (params.get('demo') === '1') {
      this.startDemo(parseInt(params.get('seed'), 10) || 20261224);
    } else {
      this.goTitle();
    }

    requestAnimationFrame(now => this._loop(now));
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.replayPlayer) this.replayPlayer.playing = !this.paused;
  }

  _handleResize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.resize(window.innerWidth, window.innerHeight, dpr);
  }

  issueCommand(team, cmd) {
    if (!this.sim) return false;
    if (this.recorder) this.recorder.record(this.sim.tick, team, cmd);
    return this.sim.issueCommand(team, cmd);
  }

  goTitle() {
    this.mode = 'title';
    this.paused = false;
    this.speed = 1;
    this.replayPlayer = null;
    this.input.clearSelection();
    // Live gentle animated skirmish backdrop on title screen
    this.sim = new Simulation('twin_peaks', 99);
    this.sim.setupStandardMatch();
    this.sim.recordEvents = false;
    this.sim.fogOverride = -1;
    this.sim.aiStates = [createAiState(0, 'aggressive'), createAiState(1, 'normal')];
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = 0.85;
    this.ui.setModeVisibility('title');
  }

  startPlay(seed, difficulty) {
    this.audio.unlock();
    this.mode = 'play';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.replayPlayer = null;
    this.input.clearSelection();

    this.sim = new Simulation('twin_peaks', seed);
    this.sim.setupStandardMatch();
    this.sim.recordEvents = true;
    this.sim.fogOverride = 0; // Player Blue sees strictly own fog!
    this.sim.aiStates = [null, createAiState(1, difficulty || 'normal')];
    this.recorder = new ReplayRecorder('twin_peaks', seed, 'pvai');
    this.lastReplay = this.recorder;

    // Focus camera on player base
    const sp = this.sim.map.spawns[0];
    this.renderer.camX = (sp.tx + 2) * TILE_PX;
    this.renderer.camY = (sp.ty + 1) * TILE_PX;
    this.renderer.zoom = 1.05;
    this.ui.setModeVisibility('play');
  }

  startDemo(seed) {
    this.mode = 'demo';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.replayPlayer = null;
    this.input.clearSelection();

    this.sim = new Simulation('twin_peaks', seed);
    this.sim.setupStandardMatch();
    this.sim.recordEvents = true;
    this.sim.fogOverride = -1; // Spectator sees whole map by default (toggleable!)
    this.sim.aiStates = [createAiState(0, 'aggressive'), createAiState(1, 'normal')];
    this.recorder = new ReplayRecorder('twin_peaks', seed, 'demo');
    this.lastReplay = this.recorder;

    this.demoCam.enabled = true;
    this.demoCam.targetX = 64 * TILE_PX;
    this.demoCam.targetY = 64 * TILE_PX;
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = 0.92;
    this.ui.setModeVisibility('demo');
  }

  startStress() {
    this.mode = 'stress';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.replayPlayer = null;
    this.recorder = null;
    this.input.clearSelection();
    this.fpsSamples.length = 0;
    this.simSamples.length = 0;
    this.renSamples.length = 0;

    this.sim = new Simulation('stress_arena', 77);
    this.sim.setupStressBattle();
    this.sim.recordEvents = true;
    this.sim.fogOverride = -1;
    this.sim.aiStates = [null, null];

    // Frame all 1,000 units dramatically on a single screen!
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = Math.min(0.72, window.innerWidth / 1600);
    this.ui.setModeVisibility('stress');
  }

  async startVerify() {
    this.mode = 'verify';
    this.paused = true;
    this.ui.setModeVisibility('verify');
    this.ui.setVerifyProgress('검증 초기화 중...');
    const res = await runBrowserVerification(msg => this.ui.setVerifyProgress(msg));
    this.ui.renderVerifyResults(res);
  }

  exportReplay() {
    const rec = this.replayPlayer ? this.replayPlayer.data : this.lastReplay;
    if (!rec) return;
    if (this.sim && !this.replayPlayer) {
      rec.totalTicks = this.sim.tick;
      rec.winner = this.sim.winner;
    }
    const blob = new Blob([rec.toJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iron-front-replay-${rec.seed}-${rec.totalTicks}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  watchLastReplay() {
    if (!this.lastReplay) return;
    if (this.sim) {
      this.lastReplay.totalTicks = this.sim.tick;
      this.lastReplay.winner = this.sim.winner;
    }
    this._startReplayObject(ReplayRecorder.fromJSON(this.lastReplay.toJSON()));
  }

  importReplay(jsonText) {
    const parsed = ReplayRecorder.fromJSON(jsonText);
    this._startReplayObject(parsed);
  }

  _startReplayObject(replayData) {
    this.mode = 'replay';
    this.paused = false;
    this.speed = 1;
    this.victoryShown = false;
    this.accumulator = 0;
    this.input.clearSelection();
    this.recorder = null;

    this.replayPlayer = new ReplayPlayer(replayData);
    this.replayPlayer.preindex(replayData.totalTicks);
    this.replayPlayer.seekTo(0);
    this.sim = this.replayPlayer.sim;
    this.sim.recordEvents = true;
    this.sim.fogOverride = -1;
    this.renderer.camX = 64 * TILE_PX;
    this.renderer.camY = 64 * TILE_PX;
    this.renderer.zoom = 0.78;
    this.ui.setModeVisibility('replay');
    this.ui.updateReplayBar(this.replayPlayer);
  }

  seekReplay(tick) {
    if (!this.replayPlayer) return;
    this.replayPlayer.seekTo(tick);
    this.sim.recordEvents = true;
    this.ui.updateReplayBar(this.replayPlayer);
  }

  _stepLogicTick() {
    if (!this.sim) return;
    if (this.mode === 'replay' && this.replayPlayer) {
      if (this.replayPlayer.sim.tick < this.replayPlayer.totalTicks) {
        this.replayPlayer.stepOne();
      }
      return;
    }

    if (this.sim.aiStates[0] && this.sim.winner === -1) {
      stepAI(this.sim, this.sim.aiStates[0], (t, c) => this.issueCommand(t, c));
    }
    if (this.sim.aiStates[1] && this.sim.winner === -1) {
      stepAI(this.sim, this.sim.aiStates[1], (t, c) => this.issueCommand(t, c));
    }

    const t0 = performance.now();
    this.sim.step();
    const simMs = performance.now() - t0;

    if (this.mode === 'stress') {
      this.simSamples.push(simMs);
      if (this.simSamples.length > 60) this.simSamples.shift();
    }

    if (this.recorder) {
      this.recorder.totalTicks = this.sim.tick;
      this.recorder.winner = this.sim.winner;
      this.recorder.maybeCheckpoint(this.sim);
    }

    if ((this.mode === 'play' || this.mode === 'demo') && !this.victoryShown && this.sim.winner !== -1) {
      this.victoryShown = true;
      this.ui.showVictory(this.sim.winner, this.mode, this.sim);
    }
  }

  _loop(now) {
    requestAnimationFrame(n => this._loop(n));
    const rawDt = Math.min(0.08, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.timeSec += rawDt;

    if (this.mode === 'verify' || !this.sim) return;

    // Camera movement
    if (this.mode === 'title') {
      this.renderer.camX = 64 * TILE_PX + Math.sin(this.timeSec * 0.14) * 380;
      this.renderer.camY = 64 * TILE_PX + Math.cos(this.timeSec * 0.11) * 260;
    } else if (this.mode === 'demo') {
      this.input.updateCamera(rawDt, false);
      this.demoCam.update(this.sim, this.renderer, rawDt, this.timeSec);
    } else {
      this.input.updateCamera(rawDt, this.mode === 'play');
    }

    // Fixed 20Hz simulation accumulator
    if (!this.paused) {
      const mul = (this.mode === 'play' || this.mode === 'demo' || this.mode === 'replay') ? this.speed : 1;
      this.accumulator += rawDt * 1000 * mul;
      let steps = 0;
      const maxSteps = Math.max(4, mul * 2);
      while (this.accumulator >= TICK_MS && steps < maxSteps) {
        this._stepLogicTick();
        this.renderer.consumeEvents(this.sim, this.mode === 'title' ? null : this.audio, this.mode === 'play' ? 0 : -1);
        this.accumulator -= TICK_MS;
        steps++;
      }
      if (steps >= maxSteps) this.accumulator = 0;
    }

    const alpha = this.paused ? 1 : Math.max(0, Math.min(1, this.accumulator / TICK_MS));
    this.renderer.updateFx(rawDt);

    const r0 = performance.now();
    this.renderer.render(this.sim, alpha, this.input.getUiState(), this.timeSec);
    const renMs = performance.now() - r0;

    // UI updates
    if (this.mode !== 'title') {
      this.ui.updateTopBar(this.sim, this.mode, this.paused, this.speed, this.audio.muted, this.demoCam.enabled);
      this.ui.updateSelectionAndCard(this.sim, this.input, this.mode);
      if (this.mode === 'play') this.ui.updateGroupBar(this.input);
      if (this.mode === 'replay' && this.replayPlayer) this.ui.updateReplayBar(this.replayPlayer);
    }

    if (this.mode === 'stress') {
      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 60) this.fpsSamples.shift();
      this.renSamples.push(renMs);
      if (this.renSamples.length > 60) this.renSamples.shift();
      if (now - this.lastTelemetryUpdate > 160) {
        this.lastTelemetryUpdate = now;
        const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
        const mx = a => a.length ? Math.max(...a) : 0;
        this.ui.updateStressHud({
          fps: avg(this.fpsSamples),
          simAvg: avg(this.simSamples),
          simMax: mx(this.simSamples),
          renAvg: avg(this.renSamples),
          renMax: mx(this.renSamples),
          hash: this.sim.hashState(),
        }, this.sim);
      }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__app = new GameApp();
});


  };

  __req('main.js');
})();
