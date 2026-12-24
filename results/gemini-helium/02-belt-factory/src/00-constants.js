/* 00-constants.js — Simulation constants, items, recipes, techs, entity specs */
'use strict';

const GRID_W = 192;
const GRID_H = 192;
const GRID_SIZE = GRID_W * GRID_H;

// Fixed-point integer belt geometry (0 floating-point drift!)
const TICK_HZ = 60;
const TILE_LEN = 256;
const HALF_TILE = 128;
const ITEM_LEN = 64;          // 4 items per lane per tile, 8 items per belt tile
const CURVE_INNER_LEN = 101;  // round(PI/2 * 0.25 * 256)
const CURVE_OUTER_LEN = 302;  // round(PI/2 * 0.75 * 256)
const BELT_SPEED_MK1 = 8;     // 60*8/64 = 7.5 items/s/lane = 15.0 items/s/belt
const BELT_SPEED_MK2 = 16;    // 60*16/64 = 15.0 items/s/lane = 30.0 items/s/belt
const MAX_UG_GAP = 6;         // max empty tiles strictly between ug_in and ug_out (dist <= 7)
const MAX_LINE_TILES = 16;    // max tiles merged into a single TransportLine segment chain
const MAX_CHEST_ITEMS = 400;
const MAX_PLAYER_STACK = 9999;

// Directions: 0=N, 1=E, 2=S, 3=W
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const DIR_NAME = ['N', 'E', 'S', 'W'];
const DIR_RIGHT = [1, 2, 3, 0];
const DIR_LEFT = [3, 0, 1, 2];
const DIR_OPP = [2, 3, 0, 1];

// Status codes (integer for zero-alloc simulation)
const ST_WORKING = 0;
const ST_NO_POWER = 1;
const ST_LOW_POWER = 2;
const ST_NO_INPUT = 3;
const ST_OUTPUT_FULL = 4;
const ST_NO_ORE = 5;
const ST_NO_RECIPE = 6;
const ST_IDLE = 7;
const ST_NO_FUEL = 8;
const ST_LAUNCHING = 9;

const STATUS_META = {
  [ST_WORKING]:     { label: '작동 중',    color: '#4ade80', badge: 'ok' },
  [ST_NO_POWER]:    { label: '전력 미연결', color: '#facc15', badge: 'power' },
  [ST_LOW_POWER]:   { label: '전력 부족',   color: '#fbbf24', badge: 'power' },
  [ST_NO_INPUT]:    { label: '재료 부족',   color: '#fb923c', badge: 'input' },
  [ST_OUTPUT_FULL]: { label: '출력 막힘',   color: '#f87171', badge: 'output' },
  [ST_NO_ORE]:      { label: '광석 고갈',   color: '#94a3b8', badge: 'input' },
  [ST_NO_RECIPE]:   { label: '레시피 필요', color: '#c084fc', badge: 'idle' },
  [ST_IDLE]:        { label: '대기 중',    color: '#94a3b8', badge: 'idle' },
  [ST_NO_FUEL]:     { label: '연료 부족',   color: '#f97316', badge: 'power' },
  [ST_LAUNCHING]:   { label: '발사 중!',   color: '#38bdf8', badge: 'ok' },
};

// Resource tile kinds (0 = none)
const ORE_NONE = 0;
const ORE_IRON = 1;
const ORE_COPPER = 2;
const ORE_COAL = 3;
const ORE_STONE = 4;

const ORE_TO_ITEM = ['', 'iron_ore', 'copper_ore', 'coal', 'stone'];

// Items catalog (numeric id = index >= 1; 0 = empty)
const ITEMS = [
  null,
  { id: 'iron_ore',     name: '철광석',      color: '#6b8ea8', accent: '#9ec0d9', cat: 'raw' },
  { id: 'copper_ore',   name: '구리광석',    color: '#c87246', accent: '#f0a070', cat: 'raw' },
  { id: 'coal',         name: '석탄',       color: '#2c3138', accent: '#565e6a', cat: 'raw', fuelTicks: 240 },
  { id: 'stone',        name: '돌',         color: '#9a9484', accent: '#c9c2b2', cat: 'raw' },
  { id: 'iron_plate',   name: '철판',       color: '#8fa8bc', accent: '#d1e1ee', cat: 'plate' },
  { id: 'copper_plate', name: '구리판',     color: '#d47f4b', accent: '#f7bc8f', cat: 'plate' },
  { id: 'stone_brick',  name: '벽돌',       color: '#b8b09c', accent: '#ded7c6', cat: 'plate' },
  { id: 'steel_plate',  name: '강철판',     color: '#617182', accent: '#a8bacd', cat: 'plate' },
  { id: 'gear',         name: '톱니바퀴',   color: '#7a8a99', accent: '#cbd5e1', cat: 'part' },
  { id: 'copper_wire',  name: '구리선',     color: '#e0894f', accent: '#ffd0a6', cat: 'part' },
  { id: 'pipe',         name: '파이프',     color: '#7f93a3', accent: '#b8c8d6', cat: 'part' },
  { id: 'circuit',      name: '전자회로',   color: '#34a853', accent: '#80e297', cat: 'part' },
  { id: 'belt_part',    name: '벨트 부품',  color: '#eab308', accent: '#fde047', cat: 'part' },
  { id: 'ins_part',     name: '집게 부품',  color: '#e5b822', accent: '#fff08a', cat: 'part' },
  { id: 'engine',       name: '엔진',       color: '#5b6775', accent: '#9fb0c4', cat: 'adv' },
  { id: 'adv_circuit',  name: '고급회로',   color: '#e14d43', accent: '#ff968f', cat: 'adv' },
  { id: 'rocket_fuel',  name: '로켓 연료',  color: '#f59e0b', accent: '#fde68a', cat: 'adv' },
  { id: 'rocket_frame', name: '로켓 골조',  color: '#cbd5e1', accent: '#ffffff', cat: 'adv' },
  { id: 'sci_red',      name: '자동화 연구팩', color: '#ef4444', accent: '#fca5a5', cat: 'sci' },
  { id: 'sci_green',    name: '물류 연구팩',   color: '#22c55e', accent: '#86efac', cat: 'sci' },
  { id: 'sci_blue',     name: '우주 연구팩',   color: '#3b82f6', accent: '#93c5fd', cat: 'sci' },
];

const ITEM_ID = Object.create(null);
for (let i = 1; i < ITEMS.length; i++) ITEM_ID[ITEMS[i].id] = i;

// Entity kinds (integer constants)
const ENT_NONE = 0;
const ENT_BELT = 1;
const ENT_BELT2 = 2;
const ENT_SPLITTER = 3;
const ENT_SPLITTER2 = 4;
const ENT_UG_IN = 5;
const ENT_UG_OUT = 6;
const ENT_UG2_IN = 7;
const ENT_UG2_OUT = 8;
const ENT_INSERTER = 9;
const ENT_FAST_INSERTER = 10;
const ENT_DRILL = 11;
const ENT_FURNACE = 12;
const ENT_ASSEMBLER = 13;
const ENT_CHEST = 14;
const ENT_GENERATOR = 15;
const ENT_POLE = 16;
const ENT_LAB = 17;
const ENT_SILO = 18;
// Verification-only headless helpers (never exposed on toolbar)
const ENT_SRC = 19;
const ENT_SINK = 20;

const ENTITY_SPECS = {
  [ENT_BELT]:          { key: 'belt',          name: '벨트',       w: 1, h: 1, cat: 'logistics', hotkey: '1', speed: BELT_SPEED_MK1, powerKW: 0,   cost: { iron_plate: 1 } },
  [ENT_BELT2]:         { key: 'belt2',         name: '고속 벨트',  w: 1, h: 1, cat: 'logistics', hotkey: '2', speed: BELT_SPEED_MK2, powerKW: 0,   cost: { iron_plate: 2, gear: 1 }, reqTech: 'fast_logistics' },
  [ENT_SPLITTER]:      { key: 'splitter',      name: '분배기',     w: 2, h: 1, cat: 'logistics', hotkey: '3', speed: BELT_SPEED_MK1, powerKW: 0,   cost: { iron_plate: 4, circuit: 1 } },
  [ENT_SPLITTER2]:     { key: 'splitter2',     name: '고속 분배기', w: 2, h: 1, cat: 'logistics', hotkey: '',  speed: BELT_SPEED_MK2, powerKW: 0,   cost: { iron_plate: 6, gear: 2, circuit: 2 }, reqTech: 'fast_logistics' },
  [ENT_UG_IN]:         { key: 'ug_in',         name: '지하 벨트',  w: 1, h: 1, cat: 'logistics', hotkey: '4', speed: BELT_SPEED_MK1, powerKW: 0,   cost: { iron_plate: 2 } },
  [ENT_UG_OUT]:        { key: 'ug_out',        name: '지하 출구',  w: 1, h: 1, cat: 'logistics', hotkey: '',  speed: BELT_SPEED_MK1, powerKW: 0,   cost: { iron_plate: 2 }, hidden: true },
  [ENT_UG2_IN]:        { key: 'ug2_in',        name: '고속 지하',  w: 1, h: 1, cat: 'logistics', hotkey: '',  speed: BELT_SPEED_MK2, powerKW: 0,   cost: { iron_plate: 4, gear: 2 }, reqTech: 'fast_logistics' },
  [ENT_UG2_OUT]:       { key: 'ug2_out',       name: '고속 출구',  w: 1, h: 1, cat: 'logistics', hotkey: '',  speed: BELT_SPEED_MK2, powerKW: 0,   cost: { iron_plate: 4, gear: 2 }, hidden: true },
  [ENT_INSERTER]:      { key: 'inserter',      name: '집게 팔',    w: 1, h: 1, cat: 'logistics', hotkey: '5', swingTicks: 36, powerKW: 12,  cost: { iron_plate: 1, gear: 1, circuit: 1 } },
  [ENT_FAST_INSERTER]: { key: 'fast_inserter', name: '고속 집게',  w: 1, h: 1, cat: 'logistics', hotkey: '6', swingTicks: 15, powerKW: 30,  cost: { iron_plate: 2, gear: 2, circuit: 2 }, reqTech: 'fast_logistics' },
  [ENT_CHEST]:         { key: 'chest',         name: '상자',       w: 1, h: 1, cat: 'logistics', hotkey: '7', powerKW: 0,   cost: { iron_plate: 4 } },
  [ENT_DRILL]:         { key: 'drill',         name: '채굴기',     w: 2, h: 2, cat: 'prod',      hotkey: '8', powerKW: 60,  mineTicks: 60,  cost: { iron_plate: 6, gear: 2, circuit: 1 } },
  [ENT_FURNACE]:       { key: 'furnace',       name: '제련로',     w: 2, h: 2, cat: 'prod',      hotkey: '9', powerKW: 90,  cost: { stone: 6, iron_plate: 4 } },
  [ENT_ASSEMBLER]:     { key: 'assembler',     name: '조립기',     w: 2, h: 2, cat: 'prod',      hotkey: '0', powerKW: 120, cost: { iron_plate: 6, gear: 3, circuit: 2 } },
  [ENT_GENERATOR]:     { key: 'generator',     name: '발전기',     w: 2, h: 2, cat: 'power',     hotkey: '',  powerKW: 0,   genKW: 900,  cost: { iron_plate: 8, gear: 4, pipe: 2 } },
  [ENT_POLE]:          { key: 'pole',          name: '전봇대',     w: 1, h: 1, cat: 'power',     hotkey: '',  powerKW: 0,   wireRange: 8, supplyRadius: 4, cost: { iron_plate: 2, copper_wire: 2 } },
  [ENT_LAB]:           { key: 'lab',           name: '연구소',     w: 2, h: 2, cat: 'sci',       hotkey: '',  powerKW: 80,  cost: { iron_plate: 6, gear: 4, circuit: 3 } },
  [ENT_SILO]:          { key: 'silo',          name: '로켓 사일로', w: 3, h: 3, cat: 'sci',      hotkey: '',  powerKW: 500, cost: { steel_plate: 40, stone_brick: 30, adv_circuit: 15, engine: 10 }, reqTech: 'rocketry' },
  [ENT_SRC]:           { key: 'src',           name: '소스(테스트)', w: 1, h: 1, cat: 'test', hotkey: '', powerKW: 0, hidden: true },
  [ENT_SINK]:          { key: 'sink',          name: '싱크(테스트)', w: 1, h: 1, cat: 'test', hotkey: '', powerKW: 0, hidden: true },
};

const HOTBAR_KINDS = [
  ENT_BELT, ENT_SPLITTER, ENT_UG_IN, ENT_INSERTER, ENT_CHEST,
  ENT_DRILL, ENT_FURNACE, ENT_ASSEMBLER, ENT_GENERATOR, ENT_POLE,
  ENT_LAB, ENT_BELT2, ENT_FAST_INSERTER, ENT_SILO,
];

function isBeltKind(k) {
  return k === ENT_BELT || k === ENT_BELT2 || k === ENT_UG_IN || k === ENT_UG_OUT || k === ENT_UG2_IN || k === ENT_UG2_OUT;
}
function isPlainBeltKind(k) { return k === ENT_BELT || k === ENT_BELT2; }
function isSplitterKind(k) { return k === ENT_SPLITTER || k === ENT_SPLITTER2; }
function isUgInKind(k) { return k === ENT_UG_IN || k === ENT_UG2_IN; }
function isUgOutKind(k) { return k === ENT_UG_OUT || k === ENT_UG2_OUT; }
function isUgKind(k) { return isUgInKind(k) || isUgOutKind(k); }
function isInserterKind(k) { return k === ENT_INSERTER || k === ENT_FAST_INSERTER; }
function isFastTier(k) { return k === ENT_BELT2 || k === ENT_SPLITTER2 || k === ENT_UG2_IN || k === ENT_UG2_OUT; }
function beltSpeedOfKind(k) { return isFastTier(k) ? BELT_SPEED_MK2 : BELT_SPEED_MK1; }
function ugPairOutKind(k) { return k === ENT_UG2_IN ? ENT_UG2_OUT : ENT_UG_OUT; }
function ugPairInKind(k) { return k === ENT_UG2_OUT ? ENT_UG2_IN : ENT_UG_IN; }

// Entity footprint dimensions taking rotation into account (splitter is 2x1 perpendicular to dir)
function getFootprint(kind, dir) {
  const s = ENTITY_SPECS[kind];
  if (isSplitterKind(kind)) {
    return (dir === 0 || dir === 2) ? { w: 2, h: 1 } : { w: 1, h: 2 };
  }
  return { w: s.w, h: s.h };
}

// Occupied tile offsets for an entity anchored at (x, y)
function getFootprintTiles(kind, x, y, dir) {
  const out = [];
  if (isSplitterKind(kind)) {
    // Primary is left half facing dir; secondary is +DIR_RIGHT
    const rd = DIR_RIGHT[dir];
    out.push({ x, y }, { x: x + DX[rd], y: y + DY[rd] });
    return out;
  }
  const s = ENTITY_SPECS[kind];
  for (let dy = 0; dy < s.h; dy++) {
    for (let dx = 0; dx < s.w; dx++) out.push({ x: x + dx, y: y + dy });
  }
  return out;
}

// Recipes (Furnace & Assembler; stage depth 1..5!)
const RECIPES = [
  // Furnace recipes (auto-selected from input ore/plate)
  { id: 'smelt_iron',   name: '철판 제련',   machine: 'furnace',   ticks: 60,  inputs: { iron_ore: 1 },    outputs: { iron_plate: 1 },   depth: 1 },
  { id: 'smelt_copper', name: '구리판 제련', machine: 'furnace',   ticks: 60,  inputs: { copper_ore: 1 },  outputs: { copper_plate: 1 }, depth: 1 },
  { id: 'smelt_brick',  name: '벽돌 제련',   machine: 'furnace',   ticks: 90,  inputs: { stone: 2 },       outputs: { stone_brick: 1 },  depth: 1 },
  { id: 'smelt_steel',  name: '강철 제련',   machine: 'furnace',   ticks: 120, inputs: { iron_plate: 2 },  outputs: { steel_plate: 1 },  depth: 2 },

  // Assembler recipes
  { id: 'gear',         name: '톱니바퀴',    machine: 'assembler', ticks: 30,  inputs: { iron_plate: 2 }, outputs: { gear: 1 }, depth: 2 },
  { id: 'copper_wire',  name: '구리선',      machine: 'assembler', ticks: 30,  inputs: { copper_plate: 1 }, outputs: { copper_wire: 2 }, depth: 2 },
  { id: 'pipe',         name: '파이프',      machine: 'assembler', ticks: 30,  inputs: { iron_plate: 1 }, outputs: { pipe: 1 }, depth: 2 },
  { id: 'circuit',      name: '전자회로',    machine: 'assembler', ticks: 30,  inputs: { iron_plate: 1, copper_wire: 3 }, outputs: { circuit: 1 }, depth: 3 },
  { id: 'belt_part',    name: '벨트 부품',   machine: 'assembler', ticks: 30,  inputs: { iron_plate: 1, gear: 1 }, outputs: { belt_part: 2 }, depth: 3 },
  { id: 'ins_part',     name: '집게 부품',   machine: 'assembler', ticks: 30,  inputs: { iron_plate: 1, gear: 1, circuit: 1 }, outputs: { ins_part: 1 }, depth: 4 },
  { id: 'sci_red',      name: '자동화 연구팩', machine: 'assembler', ticks: 120, inputs: { copper_plate: 1, gear: 1 }, outputs: { sci_red: 1 }, depth: 3 },
  { id: 'sci_green',    name: '물류 연구팩', machine: 'assembler', ticks: 150, inputs: { belt_part: 1, ins_part: 1 }, outputs: { sci_green: 1 }, depth: 4 },
  { id: 'engine',       name: '엔진',        machine: 'assembler', ticks: 120, inputs: { steel_plate: 1, gear: 1, pipe: 2 }, outputs: { engine: 1 }, depth: 3 },
  { id: 'adv_circuit',  name: '고급회로',    machine: 'assembler', ticks: 120, inputs: { circuit: 2, copper_wire: 2, steel_plate: 1 }, outputs: { adv_circuit: 1 }, depth: 4 },
  { id: 'rocket_fuel',  name: '로켓 연료',   machine: 'assembler', ticks: 150, inputs: { coal: 2, engine: 1 }, outputs: { rocket_fuel: 1 }, depth: 4 },
  { id: 'sci_blue',     name: '우주 연구팩', machine: 'assembler', ticks: 180, inputs: { adv_circuit: 1, engine: 1, stone_brick: 2 }, outputs: { sci_blue: 1 }, depth: 5 },
  { id: 'rocket_frame', name: '로켓 골조',   machine: 'assembler', ticks: 180, inputs: { steel_plate: 4, copper_plate: 2, adv_circuit: 2 }, outputs: { rocket_frame: 1 }, depth: 5 },
];

const RECIPE_BY_ID = Object.create(null);
const ASSEMBLER_RECIPES = [];
const FURNACE_RECIPES = [];
const FURNACE_INPUT_TO_RECIPE = Object.create(null);

for (const r of RECIPES) {
  r.inIds = [];
  r.inCounts = [];
  for (const k in r.inputs) {
    r.inIds.push(ITEM_ID[k]);
    r.inCounts.push(r.inputs[k]);
  }
  r.outIds = [];
  r.outCounts = [];
  for (const k in r.outputs) {
    r.outIds.push(ITEM_ID[k]);
    r.outCounts.push(r.outputs[k]);
  }
  RECIPE_BY_ID[r.id] = r;
  if (r.machine === 'assembler') ASSEMBLER_RECIPES.push(r);
  else {
    FURNACE_RECIPES.push(r);
    FURNACE_INPUT_TO_RECIPE[r.inIds[0]] = r;
  }
}

// Rocket Silo requires ROCKET_PARTS_REQUIRED cycles of ROCKET_PART_INPUTS to launch!
const ROCKET_PARTS_REQUIRED = 20;
const ROCKET_PART_RECIPE = {
  id: 'rocket_part',
  name: '로켓 조립',
  ticks: 180,
  inIds: [ITEM_ID.rocket_frame, ITEM_ID.rocket_fuel, ITEM_ID.adv_circuit],
  inCounts: [1, 1, 1],
};

// Tech tree balanced for ~25-30 min first-time play
const TECHS = [
  {
    id: 'fast_logistics',
    name: '고속 물류',
    desc: '고속 벨트(30/s) · 고속 집게',
    icon: 'sci_red',
    cost: { sci_red: 25 },
    unlocks: ['고속 벨트', '고속 분배기', '고속 집게'],
  },
  {
    id: 'steel_processing',
    name: '고급 가공',
    desc: '채굴 속도 +30%',
    icon: 'steel_plate',
    cost: { sci_red: 40, sci_green: 20 },
    unlocks: ['채굴 효율 +30%'],
  },
  {
    id: 'factory_boost',
    name: '자동화 효율',
    desc: '기계 속도 +40% · 발전 출력 +50%',
    icon: 'sci_green',
    cost: { sci_red: 60, sci_green: 40 },
    unlocks: ['기계 속도 +40%', '발전 출력 1,350 kW'],
  },
  {
    id: 'rocketry',
    name: '로켓 공학',
    desc: '로켓 사일로 해금',
    icon: 'rocket_frame',
    cost: { sci_red: 80, sci_green: 60, sci_blue: 40 },
    unlocks: ['로켓 사일로'],
  },
];

const TECH_BY_ID = Object.create(null);
for (const t of TECHS) {
  t.costIds = [];
  t.costCounts = [];
  for (const k in t.cost) {
    t.costIds.push(ITEM_ID[k]);
    t.costCounts.push(t.cost[k]);
  }
  TECH_BY_ID[t.id] = t;
}

const LAB_CYCLE_TICKS = 180; // 3s per science pack cycle at 100% power

// Fixed integer scaling for progress (1000 = 100% power satisfaction)
const PWR_SCALE = 1000;
