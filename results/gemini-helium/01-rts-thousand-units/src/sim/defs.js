// Game definitions & pure integer constants for IRON FRONT RTS.
import { FP } from './fp.js';

export const TICK_HZ = 20;
export const TICK_MS = 50; // 1000 / 20
export const SNAPSHOT_INTERVAL = 200; // 10s game time per checkpoint

export const MAP_W = 128;
export const MAP_H = 128;
export const MAP_TILES = MAP_W * MAP_H;
export const WORLD_W = MAP_W * FP; // 131072
export const WORLD_H = MAP_H * FP;

export const MAX_UNITS = 1200;
export const MAX_BUILDINGS = 256;
export const MAX_RESOURCES = 256;
export const MAX_PROJECTILES = 1024;
export const MAX_QUEUE = 5;
export const MAX_ORDERS = 8;

// Teams
export const TEAM_COUNT = 2;
export const TEAM_BLUE = 0;
export const TEAM_RED = 1;

// Tile elevation & terrain types (stored as Uint8Array)
export const ELE_WATER = 0;   // River / chasm (impassable)
export const ELE_LOW = 1;     // Low ground
export const ELE_HIGH = 2;    // High ground plateau

export const TILE_GRASS = 0;
export const TILE_WATER = 1;
export const TILE_CLIFF = 2;
export const TILE_RAMP = 3;
export const TILE_BRIDGE = 4;
export const TILE_HIGH = 5;

// Fog states per team (stored as Uint8Array)
export const FOG_UNEXPLORED = 0;
export const FOG_SHROUD = 1;
export const FOG_VISIBLE = 2;

// Armor classes
export const ARMOR_LIGHT = 0;
export const ARMOR_ARMORED = 1;
export const ARMOR_STRUCTURE = 2;

// Resource types
export const RES_MINERAL = 0;
export const RES_GAS = 1;

// Unit IDs
export const U_WORKER = 0;
export const U_RIFLE = 1;
export const U_RANGER = 2;
export const U_VANGUARD = 3;
export const U_TANK = 4;
export const U_ARTILLERY = 5;
export const UNIT_TYPE_COUNT = 6;

// Building IDs
export const B_CC = 0;
export const B_DEPOT = 1;
export const B_REFINERY = 2;
export const B_BARRACKS = 3;
export const B_FACTORY = 4;
export const B_TURRET = 5;
export const BUILDING_TYPE_COUNT = 6;

// Order types
export const ORD_NONE = 0;
export const ORD_MOVE = 1;
export const ORD_ATTACK_MOVE = 2;
export const ORD_ATTACK_TARGET = 3;
export const ORD_PATROL = 4;
export const ORD_HOLD = 5;
export const ORD_HARVEST = 6;
export const ORD_RETURN = 7;
export const ORD_BUILD = 8;
export const ORD_REPAIR = 9;
export const ORD_STOP = 10;

// Command types (stored in replay command log)
export const CMD_MOVE = 1;
export const CMD_ATTACK_MOVE = 2;
export const CMD_ATTACK_UNIT = 3;
export const CMD_ATTACK_BLDG = 4;
export const CMD_PATROL = 5;
export const CMD_HOLD = 6;
export const CMD_STOP = 7;
export const CMD_HARVEST = 8;
export const CMD_BUILD = 9;
export const CMD_REPAIR = 10;
export const CMD_TRAIN = 11;
export const CMD_CANCEL_QUEUE = 12;
export const CMD_RALLY = 13;

// Projectile types
export const PROJ_BULLET = 0;
export const PROJ_RAIL = 1;
export const PROJ_AUTO = 2;
export const PROJ_SHELL = 3;
export const PROJ_MORTAR = 4;
export const PROJ_TURRET = 5;

// Units: all distances in FP (1024 = 1 tile), speeds in FP per 50ms tick.
// (1 tile/sec = 1024/20 ≈ 51 FP/tick)
export const UNIT_DEFS = [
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
export const BUILDING_DEFS = [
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
export const START_MINERALS = 320;
export const START_GAS = 80;
export const MAX_SUPPLY = 200;
export const HARVEST_MINERAL_AMOUNT = 14;
export const HARVEST_GAS_AMOUNT = 12;
export const HARVEST_MINERAL_TICKS = 24; // 1.2s
export const HARVEST_GAS_TICKS = 22;     // 1.1s
export const HIGH_GROUND_MISS_PCT = 30;  // 30% miss chance shooting low -> high
export const REPAIR_TICKS_PER_HP = 1;
export const WORKER_BUILD_RATE = 1;

// Resource value weight (scaled x2 to stay integer: 2M + 3G)
export function unitCostValue2(type) {
  const d = UNIT_DEFS[type];
  return d.minerals * 2 + d.gas * 3;
}
