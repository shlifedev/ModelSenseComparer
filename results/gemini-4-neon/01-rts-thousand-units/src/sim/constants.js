// Simulation constants, unit/building specs, counter tags, and command codes.
// Pure integer values throughout.

import { FP_ONE, TILE_FP } from './fixed.js';

export const TICK_RATE = 20; // 20 Hz fixed simulation tick
export const TICK_MS = 50;

export const MAP_W = 128;
export const MAP_H = 128;
export const MAP_TILES = MAP_W * MAP_H; // 16384
export const MAP_FP_W = MAP_W * TILE_FP; // 1,048,576
export const MAP_FP_H = MAP_H * TILE_FP;

export const MAX_UNITS = 2048;
export const MAX_BUILDINGS = 256;
export const MAX_RESOURCES = 160;
export const MAX_PROJECTILES = 2048;
export const MAX_ORDERS = 8;
export const MAX_PROD_QUEUE = 8;
export const MAX_SUPPLY = 200;

export const BLD_ID_OFFSET = 0x10000;
export const RES_ID_OFFSET = 0x20000;

// Terrain types
export const TERRAIN_WATER = 0;
export const TERRAIN_LOW = 1;
export const TERRAIN_HIGH = 2;
export const TERRAIN_RAMP = 3;
export const TERRAIN_BRIDGE = 4;

// Fog states
export const FOG_UNEXPLORED = 0;
export const FOG_EXPLORED = 1;
export const FOG_VISIBLE = 2;

// Armor tags
export const TAG_NONE = 0;
export const TAG_LIGHT = 1;
export const TAG_ARMORED = 2;
export const TAG_STRUCTURE = 3;

// Resource types
export const RES_CRYSTAL = 0;
export const RES_FLUX = 1;

// Unit type IDs
export const U_HARVESTER = 0;
export const U_TROOPER = 1;
export const U_LANCER = 2;
export const U_PYRO = 3;
export const U_RAILWALKER = 4;
export const U_ARTILLERY = 5;
export const UNIT_TYPE_COUNT = 6;

// Building type IDs
export const B_NEXUS = 0;
export const B_PYLON = 1;
export const B_REFINERY = 2;
export const B_BARRACKS = 3;
export const B_FOUNDRY = 4;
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
export const ORD_BUILD = 7;

// Worker harvest sub-states
export const HARV_TO_RES = 0;
export const HARV_MINING = 1;
export const HARV_RETURNING = 2;

// Command types (serialized in replay!)
export const CMD_MOVE = 1;
export const CMD_ATTACK_MOVE = 2;
export const CMD_ATTACK_TARGET = 3;
export const CMD_PATROL = 4;
export const CMD_HOLD = 5;
export const CMD_STOP = 6;
export const CMD_HARVEST = 7;
export const CMD_BUILD = 8;
export const CMD_TRAIN = 9;
export const CMD_CANCEL_TRAIN = 10;
export const CMD_RALLY = 11;

// Projectile visual styles
export const PROJ_BULLET = 0;
export const PROJ_LANCE = 1;
export const PROJ_FLAME = 2;
export const PROJ_RAIL = 3;
export const PROJ_SHELL = 4;
export const PROJ_TURRET = 5;

// Unit specifications (all distances/radii/speeds in fixed-point integers!)
// 1 tile = 32px = 8192 FP; 1 px = 256 FP.
export const UNIT_DEFS = [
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
export const BUILDING_DEFS = [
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
