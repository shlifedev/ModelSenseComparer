// Auto-bundled standalone classic script for zero-server file:// execution.
// Original modular ES sources live in ./src/
(() => {
'use strict';

// ===== constants.js =====
// Core fixed-point constants, directions, items, recipes, buildings, and tech tree.

const TPS = 60;
const TILE_LEN = 256;          // 1 straight belt tile in fixed-point units
const HALF_TILE = 128;         // Splitter / underground half tile
const CURVE_INNER_LEN = 96;    // Inner curve arc (multiple of 16)
const CURVE_OUTER_LEN = 304;   // Outer curve arc (multiple of 16)
const ITEM_SPACING = 64;       // 4 items per straight tile per lane
const BELT_SPEED_T1 = 8;       // 8/64 * 60 = 7.5 items/s/lane (15/s belt)
const BELT_SPEED_T2 = 16;      // 16/64 * 60 = 15 items/s/lane (30/s belt)
const SIDE_POS_NEAR = 64;      // Upstream side-load position along target tile
const SIDE_POS_FAR = 192;      // Downstream side-load position along target tile

const MAX_UG_GAP_T1 = 5;       // Max gap tiles between underground in/out (dist <= 6)
const MAX_UG_GAP_T2 = 7;       // Fast underground max gap (dist <= 8)

const WORK_SCALE = 1000;       // Fixed-point multiplier for power-scaled progress
const FUEL_ENERGY_PER_COAL = 240000; // 240 ticks * 1000 at 100% load (= 4s @ 900kW)
const ROCKET_PARTS_REQUIRED = 50;

const MAP_W = 192;
const MAP_H = 192;

// Directions: 0=North, 1=East, 2=South, 3=West
const DIR_N = 0;
const DIR_E = 1;
const DIR_S = 2;
const DIR_W = 3;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const DIR_NAMES = ['북', '동', '남', '서'];

// Terrain / Ore types
const ORE_NONE = 0;
const ORE_IRON = 1;
const ORE_COPPER = 2;
const ORE_COAL = 3;
const ORE_STONE = 4;

// Item IDs (0 = empty)
const ITEM_NONE = 0;
const ITEM_IRON_ORE = 1;
const ITEM_COPPER_ORE = 2;
const ITEM_COAL = 3;
const ITEM_STONE = 4;
const ITEM_IRON_PLATE = 5;
const ITEM_COPPER_PLATE = 6;
const ITEM_STONE_BRICK = 7;
const ITEM_STEEL_PLATE = 8;
const ITEM_IRON_GEAR = 9;
const ITEM_COPPER_WIRE = 10;
const ITEM_CIRCUIT = 11;
const ITEM_RED_SCIENCE = 12;
const ITEM_GREEN_SCIENCE = 13;
const ITEM_ENGINE = 14;
const ITEM_ADV_CIRCUIT = 15;
const ITEM_ROCKET_FUEL = 16;
const ITEM_ROCKET_PART = 17;
const ITEM_COUNT = 18; // indices 0..17

const ITEMS = [
  { id: 0, key: 'none', name: '없음', color: '#000000' },
  { id: ITEM_IRON_ORE, key: 'iron_ore', name: '철광석', color: '#6b8ba4' },
  { id: ITEM_COPPER_ORE, key: 'copper_ore', name: '구리광석', color: '#d4743b' },
  { id: ITEM_COAL, key: 'coal', name: '석탄', color: '#383b42' },
  { id: ITEM_STONE, key: 'stone', name: '돌', color: '#b5a382' },
  { id: ITEM_IRON_PLATE, key: 'iron_plate', name: '철판', color: '#b8c4d0' },
  { id: ITEM_COPPER_PLATE, key: 'copper_plate', name: '구리판', color: '#e88b52' },
  { id: ITEM_STONE_BRICK, key: 'stone_brick', name: '석재 벽돌', color: '#cbb997' },
  { id: ITEM_STEEL_PLATE, key: 'steel_plate', name: '강철판', color: '#7b8a99' },
  { id: ITEM_IRON_GEAR, key: 'iron_gear', name: '철 톱니바퀴', color: '#9aa8b8' },
  { id: ITEM_COPPER_WIRE, key: 'copper_wire', name: '구리 전선', color: '#f29f58' },
  { id: ITEM_CIRCUIT, key: 'circuit', name: '전자 회로', color: '#45c46a' },
  { id: ITEM_RED_SCIENCE, key: 'red_science', name: '자동화 과학 팩', color: '#ef4759' },
  { id: ITEM_GREEN_SCIENCE, key: 'green_science', name: '물류 과학 팩', color: '#3ed476' },
  { id: ITEM_ENGINE, key: 'engine', name: '엔진 유닛', color: '#d8a14c' },
  { id: ITEM_ADV_CIRCUIT, key: 'adv_circuit', name: '고급 회로', color: '#e64d6d' },
  { id: ITEM_ROCKET_FUEL, key: 'rocket_fuel', name: '로켓 연료', color: '#f5c542' },
  { id: ITEM_ROCKET_PART, key: 'rocket_part', name: '로켓 부품', color: '#e8eef5' },
];

const ORE_TO_ITEM = [
  ITEM_NONE,
  ITEM_IRON_ORE,
  ITEM_COPPER_ORE,
  ITEM_COAL,
  ITEM_STONE,
];

// Recipes
const RECIPES = [
  // Furnace recipes (category: 'smelt')
  {
    id: 0, key: 'iron_plate', name: '철판 제련', category: 'smelt',
    ticks: 120, inputs: [[ITEM_IRON_ORE, 1]], outputs: [[ITEM_IRON_PLATE, 1]], tech: null,
  },
  {
    id: 1, key: 'copper_plate', name: '구리판 제련', category: 'smelt',
    ticks: 120, inputs: [[ITEM_COPPER_ORE, 1]], outputs: [[ITEM_COPPER_PLATE, 1]], tech: null,
  },
  {
    id: 2, key: 'stone_brick', name: '벽돌 소성', category: 'smelt',
    ticks: 120, inputs: [[ITEM_STONE, 2]], outputs: [[ITEM_STONE_BRICK, 1]], tech: null,
  },
  {
    id: 3, key: 'steel_plate', name: '강철 제련', category: 'smelt',
    ticks: 180, inputs: [[ITEM_IRON_PLATE, 2]], outputs: [[ITEM_STEEL_PLATE, 1]], tech: 'steel',
  },

  // Assembler recipes (category: 'craft')
  {
    id: 4, key: 'iron_gear', name: '철 톱니바퀴', category: 'craft',
    ticks: 60, inputs: [[ITEM_IRON_PLATE, 2]], outputs: [[ITEM_IRON_GEAR, 1]], tech: null,
  },
  {
    id: 5, key: 'copper_wire', name: '구리 전선', category: 'craft',
    ticks: 60, inputs: [[ITEM_COPPER_PLATE, 1]], outputs: [[ITEM_COPPER_WIRE, 2]], tech: null,
  },
  {
    id: 6, key: 'circuit', name: '전자 회로', category: 'craft',
    ticks: 90, inputs: [[ITEM_IRON_PLATE, 1], [ITEM_COPPER_WIRE, 2]], outputs: [[ITEM_CIRCUIT, 1]], tech: null,
  },
  {
    id: 7, key: 'red_science', name: '자동화 과학 팩', category: 'craft',
    ticks: 120, inputs: [[ITEM_COPPER_PLATE, 1], [ITEM_IRON_GEAR, 1]], outputs: [[ITEM_RED_SCIENCE, 1]], tech: null,
  },
  {
    id: 8, key: 'green_science', name: '물류 과학 팩', category: 'craft',
    ticks: 180, inputs: [[ITEM_IRON_GEAR, 1], [ITEM_CIRCUIT, 1]], outputs: [[ITEM_GREEN_SCIENCE, 1]], tech: 'logistics',
  },
  {
    id: 9, key: 'engine', name: '엔진 유닛', category: 'craft',
    ticks: 180, inputs: [[ITEM_STEEL_PLATE, 1], [ITEM_IRON_GEAR, 2]], outputs: [[ITEM_ENGINE, 1]], tech: 'advanced',
  },
  {
    id: 10, key: 'adv_circuit', name: '고급 회로', category: 'craft',
    ticks: 240, inputs: [[ITEM_CIRCUIT, 2], [ITEM_COPPER_WIRE, 2], [ITEM_STONE_BRICK, 1]], outputs: [[ITEM_ADV_CIRCUIT, 1]], tech: 'advanced',
  },
  {
    id: 11, key: 'rocket_fuel', name: '로켓 연료', category: 'craft',
    ticks: 180, inputs: [[ITEM_COAL, 3], [ITEM_STEEL_PLATE, 1]], outputs: [[ITEM_ROCKET_FUEL, 1]], tech: 'advanced',
  },

  // Rocket Silo recipe (category: 'silo')
  {
    id: 12, key: 'rocket_part', name: '로켓 부품 조립', category: 'silo',
    ticks: 180,
    inputs: [
      [ITEM_STEEL_PLATE, 1],
      [ITEM_ENGINE, 1],
      [ITEM_ADV_CIRCUIT, 1],
      [ITEM_ROCKET_FUEL, 1],
    ],
    outputs: [[ITEM_ROCKET_PART, 1]],
    tech: 'rocketry',
  },
];

const RECIPE_BY_KEY = Object.fromEntries(RECIPES.map(r => [r.key, r]));
const SMELT_BY_INPUT = {
  [ITEM_IRON_ORE]: 0,
  [ITEM_COPPER_ORE]: 1,
  [ITEM_STONE]: 2,
  [ITEM_IRON_PLATE]: 3,
};

// Building / Entity Types
const ENT_BELT = 'belt';
const ENT_FAST_BELT = 'fast_belt';
const ENT_UG_IN = 'ug_in';
const ENT_UG_OUT = 'ug_out';
const ENT_FAST_UG_IN = 'fast_ug_in';
const ENT_FAST_UG_OUT = 'fast_ug_out';
const ENT_SPLITTER = 'splitter';
const ENT_FAST_SPLITTER = 'fast_splitter';
const ENT_INSERTER = 'inserter';
const ENT_FAST_INSERTER = 'fast_inserter';
const ENT_CHEST = 'chest';
const ENT_MINER = 'miner';
const ENT_FURNACE = 'furnace';
const ENT_ASSEMBLER = 'assembler';
const ENT_GENERATOR = 'generator';
const ENT_TURBINE = 'turbine';
const ENT_POLE = 'pole';
const ENT_SUBSTATION = 'substation';
const ENT_LAB = 'lab';
const ENT_SILO = 'silo';
const ENT_LANDING_POD = 'landing_pod';

const BUILDINGS = {
  [ENT_BELT]: {
    type: ENT_BELT, name: '벨트', short: '벨트', category: 'logistics',
    w: 1, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T1, isBelt: true, tech: null, hotkey: '1',
    desc: '2레인 컨베이어 벨트 (15개/초). 드래그하면 자동으로 꺾여요.',
  },
  [ENT_UG_IN]: {
    type: ENT_UG_IN, name: '지하 벨트', short: '지하', category: 'logistics',
    w: 1, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T1, maxGap: MAX_UG_GAP_T1, isBelt: true, isUG: true, ugDir: 'in', tech: 'logistics', hotkey: '2',
    desc: '장애물 아래로 최대 5칸 통과 (15개/초). 첫 클릭 입구, 두 번째 클릭 출구.',
  },
  [ENT_UG_OUT]: {
    type: ENT_UG_OUT, name: '지하 벨트 출구', short: '지하출', category: 'hidden',
    w: 1, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T1, maxGap: MAX_UG_GAP_T1, isBelt: true, isUG: true, ugDir: 'out', tech: 'logistics',
    desc: '지하 벨트 출구 (15개/초).',
  },
  [ENT_SPLITTER]: {
    type: ENT_SPLITTER, name: '분배기', short: '분배기', category: 'logistics',
    w: 2, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T1, isSplitter: true, tech: 'logistics', hotkey: '3',
    desc: '2레인 입력을 양쪽으로 50:50 분배하거나 합쳐요 (최대 30개/초).',
  },
  [ENT_FAST_BELT]: {
    type: ENT_FAST_BELT, name: '고속 벨트', short: '고속벨트', category: 'logistics',
    w: 1, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T2, isBelt: true, tech: 'steel',
    desc: '2배 빠른 고속 컨베이어 벨트 (30개/초).',
  },
  [ENT_FAST_UG_IN]: {
    type: ENT_FAST_UG_IN, name: '고속 지하 벨트', short: '고속지하', category: 'logistics',
    w: 1, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T2, maxGap: MAX_UG_GAP_T2, isBelt: true, isUG: true, ugDir: 'in', tech: 'steel',
    desc: '최대 7칸 통과하는 고속 지하 벨트 (30개/초).',
  },
  [ENT_FAST_UG_OUT]: {
    type: ENT_FAST_UG_OUT, name: '고속 지하 출구', short: '고속지출', category: 'hidden',
    w: 1, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T2, maxGap: MAX_UG_GAP_T2, isBelt: true, isUG: true, ugDir: 'out', tech: 'steel',
    desc: '고속 지하 벨트 출구 (30개/초).',
  },
  [ENT_FAST_SPLITTER]: {
    type: ENT_FAST_SPLITTER, name: '고속 분배기', short: '고속분배', category: 'logistics',
    w: 2, h: 1, rotatable: true, powerKW: 0, speed: BELT_SPEED_T2, isSplitter: true, tech: 'steel',
    desc: '고속 2레인 분배기 (최대 60개/초).',
  },
  [ENT_INSERTER]: {
    type: ENT_INSERTER, name: '집게 팔', short: '집게', category: 'logistics',
    w: 1, h: 1, rotatable: true, powerKW: 15, swingTicks: 40, isInserter: true, tech: null, hotkey: '4',
    desc: '뒤에서 아이템을 집어 앞으로 옮겨요 (1.5개/초, 15 kW).',
  },
  [ENT_FAST_INSERTER]: {
    type: ENT_FAST_INSERTER, name: '고속 집게 팔', short: '고속집게', category: 'logistics',
    w: 1, h: 1, rotatable: true, powerKW: 30, swingTicks: 20, isInserter: true, tech: 'logistics',
    desc: '2배 빠른 집게 팔 (3.0개/초, 30 kW).',
  },
  [ENT_CHEST]: {
    type: ENT_CHEST, name: '보관 상자', short: '상자', category: 'logistics',
    w: 1, h: 1, rotatable: false, powerKW: 0, capacity: 200, isChest: true, tech: null, hotkey: '5',
    desc: '아이템을 최대 200개 보관하는 창고 상자.',
  },
  [ENT_MINER]: {
    type: ENT_MINER, name: '채굴기', short: '채굴기', category: 'production',
    w: 2, h: 2, rotatable: true, powerKW: 90, mineTicks: 40, isMachine: true, tech: null, hotkey: '6',
    desc: '광맥 위에서 1.5개/초 채굴해 앞쪽 벨트로 바로 배출해요 (90 kW).',
  },
  [ENT_FURNACE]: {
    type: ENT_FURNACE, name: '전기 제련로', short: '제련로', category: 'production',
    w: 2, h: 2, rotatable: false, powerKW: 120, isMachine: true, tech: null, hotkey: '7',
    desc: '광석/철판을 자동으로 판재·벽돌·강철로 제련해요 (120 kW).',
  },
  [ENT_ASSEMBLER]: {
    type: ENT_ASSEMBLER, name: '조립기', short: '조립기', category: 'production',
    w: 3, h: 3, rotatable: false, powerKW: 150, isMachine: true, tech: null, hotkey: '8',
    desc: '재료를 조합해 부품과 과학 팩을 만들어요 (150 kW). 클릭해 레시피 선택.',
  },
  [ENT_GENERATOR]: {
    type: ENT_GENERATOR, name: '석탄 발전기', short: '발전기', category: 'power',
    w: 2, h: 2, rotatable: false, powerKW: 0, genKW: 900, isMachine: true, isGenerator: true, tech: null, hotkey: '9',
    desc: '석탄을 태워 900 kW 전력을 생산해요. 집게 팔로 석탄을 공급하세요.',
  },
  [ENT_TURBINE]: {
    type: ENT_TURBINE, name: '고출력 터빈', short: '터빈', category: 'power',
    w: 3, h: 2, rotatable: false, powerKW: 0, genKW: 2400, fuelRate: 2, isMachine: true, isGenerator: true, tech: 'advanced',
    desc: '석탄을 연소해 2,400 kW 고출력 전력을 생산해요.',
  },
  [ENT_POLE]: {
    type: ENT_POLE, name: '전봇대', short: '전봇대', category: 'power',
    w: 1, h: 1, rotatable: false, powerKW: 0, supplyRadius: 3, wireReach: 8, isPole: true, tech: null, hotkey: '0',
    desc: '주변 7×7 칸에 전력을 공급하고 인근 전봇대와 자동 연결돼요.',
  },
  [ENT_SUBSTATION]: {
    type: ENT_SUBSTATION, name: '변전소', short: '변전소', category: 'power',
    w: 2, h: 2, rotatable: false, powerKW: 0, supplyRadius: 7, wireReach: 16, isPole: true, tech: 'steel',
    desc: '넓은 15×15 범위에 전력을 공급하는 대형 변전소.',
  },
  [ENT_LAB]: {
    type: ENT_LAB, name: '연구소', short: '연구소', category: 'production',
    w: 3, h: 3, rotatable: false, powerKW: 180, labTicks: 120, isMachine: true, tech: null,
    desc: '과학 팩을 투입해 새로운 기술을 연구해요 (180 kW).',
  },
  [ENT_SILO]: {
    type: ENT_SILO, name: '로켓 발사대', short: '발사대', category: 'production',
    w: 5, h: 5, rotatable: false, powerKW: 1000, isMachine: true, tech: 'rocketry',
    desc: '강철·엔진·고급 회로·로켓 연료로 부품 50개를 조립해 로켓을 발사해요!',
  },
  [ENT_LANDING_POD]: {
    type: ENT_LANDING_POD, name: '착륙선 (비상 태양광)', short: '착륙선', category: 'hidden',
    w: 2, h: 2, rotatable: false, powerKW: 0, genKW: 240, supplyRadius: 4, wireReach: 9,
    isMachine: true, isGenerator: true, isFreeSolar: true, isPole: true, indestructible: true, tech: null,
    desc: '초기 기동용 비상 태양광 발전 (240 kW) 및 전봇대 기능을 제공해요.',
  },
};

const TOOLBAR_ORDER = [
  ENT_BELT, ENT_UG_IN, ENT_SPLITTER,
  ENT_INSERTER, ENT_FAST_INSERTER, ENT_CHEST,
  ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_LAB,
  ENT_GENERATOR, ENT_POLE,
  ENT_FAST_BELT, ENT_FAST_UG_IN, ENT_FAST_SPLITTER,
  ENT_TURBINE, ENT_SUBSTATION, ENT_SILO,
];

// Tech Tree (balanced for ~25-30 min first playthrough)
const TECHS = [
  {
    id: 'logistics',
    name: '물류 확장',
    desc: '분배기, 지하 벨트, 고속 집게 팔, 물류 과학 팩 해금',
    cost: 15,
    packs: [ITEM_RED_SCIENCE],
    prereqs: [],
    unlocks: ['분배기', '지하 벨트', '고속 집게 팔', '물류 과학 팩'],
  },
  {
    id: 'steel',
    name: '강철 & 고속 물류',
    desc: '강철 제련, 고속 벨트·분배기·지하 벨트, 변전소 해금',
    cost: 25,
    packs: [ITEM_RED_SCIENCE],
    prereqs: ['logistics'],
    unlocks: ['강철판', '고속 벨트(30/초)', '변전소'],
  },
  {
    id: 'advanced',
    name: '고급 전자 & 추진',
    desc: '엔진 유닛, 고급 회로, 로켓 연료, 고출력 터빈 해금',
    cost: 30,
    packs: [ITEM_RED_SCIENCE, ITEM_GREEN_SCIENCE],
    prereqs: ['steel'],
    unlocks: ['엔진 유닛', '고급 회로', '로켓 연료', '고출력 터빈'],
  },
  {
    id: 'rocketry',
    name: '로켓 공학',
    desc: '최종 목표인 로켓 발사대 건설 해금',
    cost: 50,
    packs: [ITEM_RED_SCIENCE, ITEM_GREEN_SCIENCE],
    prereqs: ['advanced'],
    unlocks: ['로켓 발사대'],
  },
  {
    id: 'infinite_prod',
    name: '공장 효율 최적화 (반복)',
    desc: '로켓 발사 이후에도 연구소를 계속 가동할 수 있는 반복 연구',
    cost: 100,
    packs: [ITEM_RED_SCIENCE, ITEM_GREEN_SCIENCE],
    prereqs: ['rocketry'],
    repeatable: true,
    unlocks: ['공장 자동화 마스터리'],
  },
];

const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t]));

// Machine Status codes ("왜 멈췄지?" diagnosis)
const STATUS_WORKING = 0;
const STATUS_NO_POWER = 1;
const STATUS_LOW_POWER = 2;
const STATUS_NO_INPUT = 3;
const STATUS_OUTPUT_FULL = 4;
const STATUS_NO_RECIPE = 5;
const STATUS_NO_FUEL = 6;
const STATUS_NO_ORE = 7;
const STATUS_IDLE = 8;

const STATUS_INFO = {
  [STATUS_WORKING]: { label: '정상 가동', color: '#39d98a', short: '정상' },
  [STATUS_NO_POWER]: { label: '전력 미연결', color: '#ff4d5a', short: '무전력' },
  [STATUS_LOW_POWER]: { label: '전력 부족', color: '#ffbe3d', short: '저전력' },
  [STATUS_NO_INPUT]: { label: '재료 부족', color: '#ff5c5c', short: '재료부족' },
  [STATUS_OUTPUT_FULL]: { label: '출력 막힘', color: '#d96bff', short: '출력막힘' },
  [STATUS_NO_RECIPE]: { label: '레시피/연구 미설정', color: '#4da6ff', short: '미설정' },
  [STATUS_NO_FUEL]: { label: '석탄(연료) 부족', color: '#ff6e40', short: '연료부족' },
  [STATUS_NO_ORE]: { label: '광맥 없음', color: '#9aa4b2', short: '광맥없음' },
  [STATUS_IDLE]: { label: '대기 중', color: '#708090', short: '대기' },
};

// Footprint helper taking rotation into account (for 2x1 splitters, 3x2 turbines, etc.)
function getFootprint(type, dir) {
  const def = BUILDINGS[type];
  if (!def) return { w: 1, h: 1 };
  if (def.isSplitter) {
    // North/South: 2 wide (x), 1 tall (y); East/West: 1 wide (x), 2 tall (y)
    return (dir === DIR_N || dir === DIR_S) ? { w: 2, h: 1 } : { w: 1, h: 2 };
  }
  return { w: def.w, h: def.h };
}

// Get left and right tile coordinates of a splitter relative to its direction
function getSplitterTiles(ent) {
  // For N: left=(x,y), right=(x+1,y)
  // For S: left=(x+1,y), right=(x,y)
  // For E: left=(x,y), right=(x,y+1)
  // For W: left=(x,y+1), right=(x,y)
  const { x, y, dir } = ent;
  if (dir === DIR_N) return [{ x, y }, { x: x + 1, y }];
  if (dir === DIR_S) return [{ x: x + 1, y }, { x, y }];
  if (dir === DIR_E) return [{ x, y }, { x, y: y + 1 }];
  return [{ x, y: y + 1 }, { x, y }];
}

// Belt curve shape constants
const CURVE_STRAIGHT = 0;
const CURVE_LEFT = 1;  // turns left (counter-clockwise: inDir -> (inDir+3)%4)
const CURVE_RIGHT = 2; // turns right (clockwise: inDir -> (inDir+1)%4)

// ===== world.js =====
// Deterministic map, tile grid, entity storage, and spatial queries.


// Deterministic Mulberry32 PRNG
function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class FactoryWorld {
  constructor(width = MAP_W, height = MAP_H, seed = 42069) {
    this.w = width;
    this.h = height;
    this.seed = seed;
    this.size = width * height;

    // Terrain & Ore grids
    this.ore = new Uint8Array(this.size);
    this.groundVar = new Uint8Array(this.size);

    // Tile -> Entity ID (-1 = empty)
    this.tileEnt = new Int32Array(this.size).fill(-1);

    // Entities map (by id) + dense lists by role for blazing-fast simulation
    this.nextId = 1;
    this.entities = new Map();
    this.entityList = [];       // all entities
    this.machines = [];         // miners, furnaces, assemblers, generators, turbines, labs, silos, landing pods
    this.inserters = [];        // inserters & fast inserters
    this.splitters = [];        // splitters & fast splitters
    this.poles = [];            // poles, substations, landing pods
    this.chests = [];           // storage chests

    // Belt topology structures (managed by transport.js)
    this.lines = [];            // TransportLine[]
    this.sideLoaders = [];      // SideLoader[]
    // Per-tile belt metadata for O(1) lookup:
    // tileCurve[idx] = CURVE_STRAIGHT | CURVE_LEFT | CURVE_RIGHT
    this.tileCurve = new Uint8Array(this.size);
    // tileLine0[idx], tileSegStart0[idx], tileSegLen0[idx] (left lane = 0)
    // tileLine1[idx], tileSegStart1[idx], tileSegLen1[idx] (right lane = 1)
    this.tileLine0 = new Int32Array(this.size).fill(-1);
    this.tileSegStart0 = new Int32Array(this.size);
    this.tileSegLen0 = new Int32Array(this.size);
    this.tileLine1 = new Int32Array(this.size).fill(-1);
    this.tileSegStart1 = new Int32Array(this.size);
    this.tileSegLen1 = new Int32Array(this.size);

    // Underground pairing: entId -> paired entId (-1 if unpaired)
    this.ugPair = new Map();

    // Power network state
    this.powerNets = [];        // [{ id, supplyKW, demandKW, satisfaction, loadRatio, poles, machines }]
    this.powerWires = [];       // [{ x1, y1, x2, y2, netId }]
    this.tilePoweredBy = new Int32Array(this.size).fill(-1); // netId covering each tile (-1 = none)

    // Simulation state
    this.tick = 0;
    this.topologyDirty = true;
    this.powerDirty = true;

    // Research state
    this.unlockedTechs = new Set();
    this.activeTech = 'logistics';
    this.techProgress = {};
    for (const t of TECHS) this.techProgress[t.id] = 0;

    // Rocket launch state
    this.rocketsLaunched = 0;
    this.launchAnimTick = 0;     // >0 during launch sequence
    this.launchSiloId = -1;
    this.victoryTimeTicks = -1;

    // Exact Item Conservation Accounting (per item type!)
    // Invariant every tick: produced[i] === consumed[i] + onBelts[i] + inMachines[i] + inChests[i]
    this.produced = new Int32Array(ITEM_COUNT);
    this.consumed = new Int32Array(ITEM_COUNT);

    // Rolling throughput trackers (last 60 ticks / 600 ticks)
    this.recentProduced = new Int32Array(ITEM_COUNT);
    this.prevProducedSnap = new Int32Array(ITEM_COUNT);
    this.prodRatePerMin = new Float32Array(ITEM_COUNT);

    // Statistics cache (updated periodically or on demand)
    this.cachedBeltItemCount = 0;
    this.cachedMachineCount = 0;

    // Event notifications for UI/audio
    this.events = [];

    // Extra hooks for verification tests (e.g., virtual infinite sources / sinks)
    this.testSources = [];
    this.testSinks = [];
  }

  idx(x, y) {
    return y * this.w + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  generateTerrain(placeLandingPod = true) {
    const rng = makeRng(this.seed);
    this.ore.fill(ORE_NONE);
    for (let i = 0; i < this.size; i++) {
      this.groundVar[i] = Math.floor(rng() * 4);
    }

    const cx = Math.floor(this.w / 2);
    const cy = Math.floor(this.h / 2);

    const paintPatch = (px, py, rx, ry, oreType) => {
      for (let dy = -ry - 2; dy <= ry + 2; dy++) {
        for (let dx = -rx - 2; dx <= rx + 2; dx++) {
          const x = px + dx;
          const y = py + dy;
          if (!this.inBounds(x, y)) continue;
          const nx = dx / rx;
          const ny = dy / ry;
          const angle = Math.atan2(ny, nx);
          const wobble = 0.14 * Math.sin(angle * 3 + px) + 0.1 * Math.cos(angle * 5 + py);
          if (nx * nx + ny * ny <= 1 + wobble) {
            this.ore[this.idx(x, y)] = oreType;
          }
        }
      }
    };

    // Guaranteed generous starter patches arranged neatly around center (cx, cy)
    paintPatch(cx - 12, cy - 8, 6, 5, ORE_IRON);
    paintPatch(cx + 12, cy - 8, 6, 5, ORE_COPPER);
    paintPatch(cx - 12, cy + 9, 5, 5, ORE_COAL);
    paintPatch(cx + 12, cy + 9, 5, 4, ORE_STONE);

    // Rich secondary patches for scaling up
    const ringPatches = [
      [-36, -24, 9, 7, ORE_IRON],
      [34, -26, 9, 7, ORE_COPPER],
      [-34, 26, 8, 7, ORE_COAL],
      [34, 24, 7, 6, ORE_STONE],
      [0, -34, 9, 6, ORE_IRON],
      [0, 34, 8, 6, ORE_COPPER],
      [-56, 0, 10, 8, ORE_IRON],
      [56, 0, 10, 8, ORE_COPPER],
      [-52, -48, 9, 8, ORE_COAL],
      [52, 48, 9, 8, ORE_COAL],
      [-52, 48, 8, 7, ORE_STONE],
      [52, -48, 8, 7, ORE_STONE],
      [-70, -24, 10, 9, ORE_IRON],
      [70, 24, 10, 9, ORE_COPPER],
    ];
    for (const [ox, oy, rx, ry, t] of ringPatches) {
      paintPatch(cx + ox, cy + oy, rx, ry, t);
    }

    // Place starter Landing Pod at center (clear of ores)
    if (placeLandingPod) {
      this.placeEntity(ENT_LANDING_POD, cx - 1, cy - 1, 0);
    }
  }

  canPlace(type, x, y, dir = 0) {
    const def = BUILDINGS[type];
    if (!def) return false;
    const { w, h } = getFootprint(type, dir);
    if (x < 0 || y < 0 || x + w > this.w || y + h > this.h) return false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (this.tileEnt[this.idx(x + dx, y + dy)] !== -1) return false;
      }
    }
    return true;
  }

  getEntityAt(x, y) {
    if (!this.inBounds(x, y)) return null;
    const id = this.tileEnt[this.idx(x, y)];
    return id === -1 ? null : (this.entities.get(id) || null);
  }

  isTechUnlocked(techId) {
    if (!techId) return true;
    return this.unlockedTechs.has(techId);
  }

  unlockAllTechs() {
    for (const t of TECHS) {
      this.unlockedTechs.add(t.id);
      this.techProgress[t.id] = t.cost;
    }
    this.activeTech = null;
  }

  placeEntity(type, x, y, dir = 0, opts = null) {
    if (!this.canPlace(type, x, y, dir)) return null;
    const def = BUILDINGS[type];
    const { w, h } = getFootprint(type, dir);
    const id = (opts && opts.forceId != null) ? opts.forceId : this.nextId++;
    if (id >= this.nextId) this.nextId = id + 1;

    const ent = {
      id,
      type,
      x,
      y,
      w,
      h,
      dir: def.rotatable ? (dir & 3) : 0,
      status: STATUS_IDLE,
      statusDetail: '',
      netId: -1,
    };

    // Role-specific fields
    if (def.isSplitter) {
      ent.inToggle = [0, 0];
      ent.outToggle = [0, 0];
      // Cached transport line refs: [side0, side1] per lane [0, 1]
      ent.inLine = [[-1, -1], [-1, -1]];
      ent.outLine = [[-1, -1], [-1, -1]];
      this.splitters.push(ent);
    } else if (def.isInserter) {
      ent.armProgress = 0;     // 0 = at pickup, swingTicks/2 = at drop, swingTicks = cycle done (scaled by WORK_SCALE)
      ent.state = 0;           // 0 = waiting pickup, 1 = swinging to drop, 2 = waiting drop, 3 = returning
      ent.heldItem = 0;
      ent.srcEntId = -1;
      ent.dstEntId = -1;
      ent.srcX = 0;
      ent.srcY = 0;
      ent.dstX = 0;
      ent.dstY = 0;
      this.inserters.push(ent);
    } else if (def.isChest) {
      ent.inv = new Int32Array(ITEM_COUNT);
      ent.invTotal = 0;
      this.chests.push(ent);
    }

    if (def.isMachine) {
      ent.progress = 0;
      ent.recipeId = (opts && opts.recipeId != null) ? opts.recipeId : -1;
      ent.inBuf = new Int32Array(ITEM_COUNT);
      ent.outBuf = new Int32Array(ITEM_COUNT);
      ent.inTotal = 0;
      ent.outTotal = 0;
      ent.fuelEnergy = 0;
      ent.mineOre = ORE_NONE;
      ent.mineOutX = 0;
      ent.mineOutY = 0;
      ent.mineOutEntId = -1;
      ent.mineLaneToggle = 0;
      ent.rocketParts = 0;
      if (type === ENT_SILO) {
        ent.recipeId = 12; // rocket_part
      }
      if (type === ENT_MINER) {
        ent.mineOre = this.detectMinerOre(x, y, w, h);
      }
      this.machines.push(ent);
    }

    if (def.isPole) {
      this.poles.push(ent);
    }

    this.entities.set(id, ent);
    this.entityList.push(ent);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.tileEnt[this.idx(x + dx, y + dy)] = id;
      }
    }

    if (def.isBelt || def.isSplitter || def.isInserter || def.isMachine || def.isChest) {
      this.topologyDirty = true;
    }
    if (def.isPole || def.isMachine || def.isInserter) {
      this.powerDirty = true;
    }
    return ent;
  }

  detectMinerOre(x, y, w, h) {
    const counts = [0, 0, 0, 0, 0];
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const o = this.ore[this.idx(x + dx, y + dy)];
        if (o !== ORE_NONE) counts[o]++;
      }
    }
    let best = ORE_NONE;
    let bestC = 0;
    for (let o = 1; o <= 4; o++) {
      if (counts[o] > bestC) {
        bestC = counts[o];
        best = o;
      }
    }
    return best;
  }

  // Reclaim any items inside an entity when removed (keeps conservation exact!)
  reclaimEntityItems(ent) {
    const def = BUILDINGS[ent.type];
    if (def.isInserter && ent.heldItem > 0) {
      this.consumed[ent.heldItem]++;
      ent.heldItem = 0;
    }
    if (def.isChest && ent.invTotal > 0) {
      for (let i = 1; i < ITEM_COUNT; i++) {
        if (ent.inv[i] > 0) {
          this.consumed[i] += ent.inv[i];
          ent.inv[i] = 0;
        }
      }
      ent.invTotal = 0;
    }
    if (def.isMachine) {
      for (let i = 1; i < ITEM_COUNT; i++) {
        if (ent.inBuf[i] > 0) {
          this.consumed[i] += ent.inBuf[i];
          ent.inBuf[i] = 0;
        }
        if (ent.outBuf[i] > 0) {
          this.consumed[i] += ent.outBuf[i];
          ent.outBuf[i] = 0;
        }
      }
      ent.inTotal = 0;
      ent.outTotal = 0;
    }
  }

  removeEntity(id, allowIndestructible = false) {
    const ent = this.entities.get(id);
    if (!ent) return null;
    const def = BUILDINGS[ent.type];
    if (def.indestructible && !allowIndestructible) return null;

    this.reclaimEntityItems(ent);

    for (let dy = 0; dy < ent.h; dy++) {
      for (let dx = 0; dx < ent.w; dx++) {
        this.tileEnt[this.idx(ent.x + dx, ent.y + dy)] = -1;
      }
    }

    this.entities.delete(id);
    removeFromArray(this.entityList, ent);
    if (def.isSplitter) removeFromArray(this.splitters, ent);
    if (def.isInserter) removeFromArray(this.inserters, ent);
    if (def.isChest) removeFromArray(this.chests, ent);
    if (def.isMachine) removeFromArray(this.machines, ent);
    if (def.isPole) removeFromArray(this.poles, ent);

    this.topologyDirty = true;
    if (def.isPole || def.isMachine || def.isInserter) {
      this.powerDirty = true;
    }
    return ent;
  }

  rotateEntity(id, delta = 1) {
    const ent = this.entities.get(id);
    if (!ent) return false;
    const def = BUILDINGS[ent.type];
    if (!def.rotatable) return false;
    const newDir = (ent.dir + delta + 4) & 3;
    const newFp = getFootprint(ent.type, newDir);
    if (newFp.w !== ent.w || newFp.h !== ent.h) {
      // Check new footprint tiles (ignoring self)
      if (ent.x + newFp.w > this.w || ent.y + newFp.h > this.h) return false;
      for (let dy = 0; dy < newFp.h; dy++) {
        for (let dx = 0; dx < newFp.w; dx++) {
          const other = this.tileEnt[this.idx(ent.x + dx, ent.y + dy)];
          if (other !== -1 && other !== ent.id) return false;
        }
      }
      // Clear old footprint
      for (let dy = 0; dy < ent.h; dy++) {
        for (let dx = 0; dx < ent.w; dx++) {
          this.tileEnt[this.idx(ent.x + dx, ent.y + dy)] = -1;
        }
      }
      ent.w = newFp.w;
      ent.h = newFp.h;
      for (let dy = 0; dy < ent.h; dy++) {
        for (let dx = 0; dx < ent.w; dx++) {
          this.tileEnt[this.idx(ent.x + dx, ent.y + dy)] = ent.id;
        }
      }
    }
    ent.dir = newDir;
    this.topologyDirty = true;
    return true;
  }

  setRecipe(id, recipeId) {
    const ent = this.entities.get(id);
    if (!ent) return false;
    if (ent.type !== ENT_ASSEMBLER && ent.type !== ENT_FURNACE) return false;
    if (ent.recipeId === recipeId) return true;
    // Reclaim incompatible input items if changing recipe cleanly
    for (let i = 1; i < ITEM_COUNT; i++) {
      if (ent.inBuf[i] > 0) {
        this.consumed[i] += ent.inBuf[i];
        ent.inBuf[i] = 0;
      }
    }
    ent.inTotal = 0;
    ent.progress = 0;
    ent.recipeId = recipeId;
    return true;
  }
}

function removeFromArray(arr, item) {
  const idx = arr.indexOf(item);
  if (idx !== -1) {
    const last = arr.length - 1;
    if (idx !== last) arr[idx] = arr[last];
    arr.pop();
  }
}

// ===== transport.js =====
// Exact 2-lane TransportLine belt engine:
// - Ring-buffer fixed-point lanes (zero overlap, zero item loss)
// - Straight, curved (L/R), side-loading, underground tunnels, splitters, closed loops
// - 100% item-preserving topology rebuild on player edits


const SEG_STRAIGHT = 0;
const SEG_CURVE_L = 1;
const SEG_CURVE_R = 2;
const SEG_HALF_IN = 3;   // Splitter input half or UG entrance visible half
const SEG_HALF_OUT = 4;  // Splitter output half or UG exit visible half
const SEG_TUNNEL = 5;    // Underground hidden tunnel segment

class TransportLine {
  constructor(id, speed) {
    this.id = id;
    this.speed = speed;
    this.len = 0;

    // Ring buffer storing items sorted FRONT-to-BACK (logical idx 0 has largest pos <= len)
    this.cap = 32;
    this.mask = 31;
    this.head = 0;
    this.count = 0;
    this.pos = new Int32Array(32);
    this.type = new Uint8Array(32);

    // Segments in back-to-front order (ascending startPos)
    this.segs = [];

    // End transfer target:
    // -1 = dead end (or splitter handles it directly)
    // loopSelf = true if closed belt loop wrapping back to pos 0
    this.loopSelf = false;
    // Speed-mismatch handoff target (e.g. T1 belt directly feeding T2 belt rear)
    this.nextLineId = -1;

    // Diagnostics: whether frontmost item moved this tick (for bottleneck overlay)
    this.stalled = false;
  }

  _grow() {
    const oldCap = this.cap;
    const newCap = oldCap * 2;
    const newPos = new Int32Array(newCap);
    const newType = new Uint8Array(newCap);
    for (let i = 0; i < this.count; i++) {
      const pi = (this.head + i) & this.mask;
      newPos[i] = this.pos[pi];
      newType[i] = this.type[pi];
    }
    this.pos = newPos;
    this.type = newType;
    this.head = 0;
    this.cap = newCap;
    this.mask = newCap - 1;
  }

  getPos(i) {
    return this.pos[(this.head + i) & this.mask];
  }

  getType(i) {
    return this.type[(this.head + i) & this.mask];
  }

  // O(1) pop frontmost item (idx 0)
  popFront() {
    const pi = this.head;
    const t = this.type[pi];
    this.head = (this.head + 1) & this.mask;
    this.count--;
    return t;
  }

  // O(1) push at rear (idx = count)
  pushBack(p, t) {
    if (this.count === this.cap) this._grow();
    const pi = (this.head + this.count) & this.mask;
    this.pos[pi] = p;
    this.type[pi] = t;
    this.count++;
  }

  // Insert at logical index idx (0..count)
  insertAt(idx, p, t) {
    if (this.count === this.cap) this._grow();
    const mask = this.mask;
    if (idx === 0) {
      this.head = (this.head - 1) & mask;
      this.pos[this.head] = p;
      this.type[this.head] = t;
      this.count++;
      return;
    }
    if (idx === this.count) {
      this.pushBack(p, t);
      return;
    }
    // Shift smaller side
    if (idx <= (this.count >> 1)) {
      this.head = (this.head - 1) & mask;
      for (let i = 0; i < idx; i++) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i + 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
      const pi = (this.head + idx) & mask;
      this.pos[pi] = p;
      this.type[pi] = t;
    } else {
      for (let i = this.count; i > idx; i--) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i - 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
      const pi = (this.head + idx) & mask;
      this.pos[pi] = p;
      this.type[pi] = t;
    }
    this.count++;
  }

  // Remove at logical index idx (0..count-1) and return item type
  removeAt(idx) {
    const mask = this.mask;
    const removedType = this.type[(this.head + idx) & mask];
    if (idx === 0) {
      this.head = (this.head + 1) & mask;
      this.count--;
      return removedType;
    }
    if (idx === this.count - 1) {
      this.count--;
      return removedType;
    }
    if (idx <= (this.count >> 1)) {
      for (let i = idx; i > 0; i--) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i - 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
      this.head = (this.head + 1) & mask;
    } else {
      for (let i = idx; i < this.count - 1; i++) {
        const dst = (this.head + i) & mask;
        const src = (this.head + i + 1) & mask;
        this.pos[dst] = this.pos[src];
        this.type[dst] = this.type[src];
      }
    }
    this.count--;
    return removedType;
  }

  // Check if an item can be placed at pos=0 (rear start of line)
  canAcceptAtStart() {
    if (this.count === 0) return true;
    const rearPos = this.pos[(this.head + this.count - 1) & this.mask];
    return rearPos >= ITEM_SPACING;
  }

  // Try inserting an item near targetPos (within +/- window) without violating ITEM_SPACING
  // Returns true if inserted.
  tryInsertNear(targetPos, itemType, window = 16) {
    const n = this.count;
    if (n === 0) {
      const p = targetPos < 0 ? 0 : (targetPos > this.len ? this.len : targetPos);
      this.pushBack(p, itemType);
      return true;
    }

    // Binary search for first logical index i where pos[i] < targetPos
    // Remember pos is strictly descending: pos[0] > pos[1] > ... > pos[n-1]
    const mask = this.mask;
    const head = this.head;
    const pos = this.pos;
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (pos[(head + mid) & mask] >= targetPos) lo = mid + 1;
      else hi = mid;
    }
    // Insert index will be `lo`:
    // Ahead neighbor (if lo > 0): pos[lo - 1] >= targetPos
    // Behind neighbor (if lo < n): pos[lo] < targetPos
    const minAllowed = lo < n ? pos[(head + lo) & mask] + ITEM_SPACING : 0;
    const maxAllowed = lo > 0 ? pos[(head + lo - 1) & mask] - ITEM_SPACING : this.len;
    if (minAllowed > maxAllowed) return false;

    const wMin = targetPos - window < 0 ? 0 : targetPos - window;
    const wMax = targetPos + window > this.len ? this.len : targetPos + window;
    const clampedLo = minAllowed > wMin ? minAllowed : wMin;
    const clampedHi = maxAllowed < wMax ? maxAllowed : wMax;
    if (clampedLo > clampedHi) return false;

    // Pick closest point in [clampedLo, clampedHi] to targetPos
    let placePos = targetPos;
    if (placePos < clampedLo) placePos = clampedLo;
    else if (placePos > clampedHi) placePos = clampedHi;

    this.insertAt(lo, placePos, itemType);
    return true;
  }

  // Find and remove an item in [minPos, maxPos] (preferring frontmost) matching optional filterFn
  takeInRange(minPos, maxPos, filterFn = null) {
    const n = this.count;
    if (n === 0) return 0;
    const mask = this.mask;
    const head = this.head;
    const pos = this.pos;
    const type = this.type;

    // Binary search for first index i where pos[i] <= maxPos
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (pos[(head + mid) & mask] > maxPos) lo = mid + 1;
      else hi = mid;
    }

    for (let i = lo; i < n; i++) {
      const pi = (head + i) & mask;
      if (pos[pi] < minPos) break;
      const t = type[pi];
      if (!filterFn || filterFn(t)) {
        this.removeAt(i);
        return t;
      }
    }
    return 0;
  }

  // Advance every item forward by this.speed without ever overlapping
  step() {
    const n = this.count;
    if (n === 0) {
      this.stalled = false;
      return;
    }
    const step = this.speed;
    const mask = this.mask;
    const head = this.head;
    const pos = this.pos;

    let maxPos = this.len;
    const firstIdx = head;
    const firstOld = pos[firstIdx];
    let firstNew = firstOld + step;
    if (firstNew > maxPos) firstNew = maxPos;
    pos[firstIdx] = firstNew;
    this.stalled = (firstNew === firstOld && firstOld === this.len);
    maxPos = firstNew - ITEM_SPACING;

    for (let i = 1; i < n; i++) {
      const pi = (head + i) & mask;
      let p = pos[pi] + step;
      if (p > maxPos) p = maxPos;
      pos[pi] = p;
      maxPos = p - ITEM_SPACING;
    }
  }
}

// Compute segment geometry for O(1) rendering
function makeSegGeometry(tileIdx, tx, ty, kind, dir, lane, startPos, segLen, ugInEntId = -1) {
  const seg = {
    tileIdx,
    tx,
    ty,
    kind,
    dir,
    lane,
    startPos,
    len: segLen,
    ugInEntId,
    hidden: kind === SEG_TUNNEL,
    x0: 0, y0: 0, dx: 0, dy: 0,
    cx: 0, cy: 0, r: 0, a0: 0, da: 0,
    isCurve: false,
  };

  if (kind === SEG_TUNNEL) return seg;

  const fx = DX[dir];
  const fy = DY[dir];
  const rx = DX[(dir + 1) & 3];
  const ry = DY[(dir + 1) & 3];
  const laneOff = lane === 0 ? -0.25 : 0.25;

  if (kind === SEG_STRAIGHT) {
    seg.x0 = tx + 0.5 - 0.5 * fx + laneOff * rx;
    seg.y0 = ty + 0.5 - 0.5 * fy + laneOff * ry;
    seg.dx = fx;
    seg.dy = fy;
  } else if (kind === SEG_HALF_IN) {
    seg.x0 = tx + 0.5 - 0.5 * fx + laneOff * rx;
    seg.y0 = ty + 0.5 - 0.5 * fy + laneOff * ry;
    seg.dx = 0.5 * fx;
    seg.dy = 0.5 * fy;
  } else if (kind === SEG_HALF_OUT) {
    seg.x0 = tx + 0.5 + laneOff * rx;
    seg.y0 = ty + 0.5 + laneOff * ry;
    seg.dx = 0.5 * fx;
    seg.dy = 0.5 * fy;
  } else if (kind === SEG_CURVE_L || kind === SEG_CURVE_R) {
    seg.isCurve = true;
    const isLeft = kind === SEG_CURVE_L;
    const inDir = isLeft ? ((dir + 1) & 3) : ((dir + 3) & 3);
    const inRx = DX[(inDir + 1) & 3];
    const inRy = DY[(inDir + 1) & 3];
    const cx = tx + 0.5 + 0.5 * fx - 0.5 * DX[inDir];
    const cy = ty + 0.5 + 0.5 * fy - 0.5 * DY[inDir];
    const sx = tx + 0.5 - 0.5 * DX[inDir] + laneOff * inRx;
    const sy = ty + 0.5 - 0.5 * DY[inDir] + laneOff * inRy;
    seg.cx = cx;
    seg.cy = cy;
    seg.r = Math.hypot(sx - cx, sy - cy);
    seg.a0 = Math.atan2(sy - cy, sx - cx);
    seg.da = isLeft ? (-Math.PI / 2) : (Math.PI / 2);
  }

  return seg;
}

// Helper: does entity at (x, y) output belts forward in direction `expectedDir`?
function tileOutputsInDir(world, x, y, expectedDir) {
  const ent = world.getEntityAt(x, y);
  if (!ent) return false;
  const def = BUILDINGS[ent.type];
  if (ent.dir !== expectedDir) return false;
  if (def.isSplitter) return true;
  if (def.isBelt) {
    // Underground IN does NOT output forward on surface!
    if (def.ugDir === 'in') return false;
    return true;
  }
  return false;
}

function matchingUgOutType(inType) {
  return inType === ENT_UG_IN ? ENT_UG_OUT : (inType === ENT_FAST_UG_IN ? ENT_FAST_UG_OUT : null);
}

// Stash all existing belt items by physical location before rebuilding lines so NOTHING is ever lost!
function stashExistingItems(world) {
  // tileBuckets: key = `${tileIdx}:${half}:${lane}` -> [{ localPos, type }]
  // tunnelBuckets: key = `${ugInEntId}:${lane}` -> [{ localPos, type }]
  const tileBuckets = new Map();
  const tunnelBuckets = new Map();

  for (const line of world.lines) {
    const segs = line.segs;
    let sIdx = segs.length - 1;
    for (let i = 0; i < line.count; i++) {
      const p = line.getPos(i);
      const t = line.getType(i);
      while (sIdx > 0 && p < segs[sIdx].startPos) sIdx--;
      const seg = segs[sIdx];
      if (!seg) {
        world.consumed[t]++;
        continue;
      }
      const localPos = p - seg.startPos;
      if (seg.kind === SEG_TUNNEL) {
        const key = `${seg.ugInEntId}:${seg.lane}`;
        let arr = tunnelBuckets.get(key);
        if (!arr) { arr = []; tunnelBuckets.set(key, arr); }
        arr.push({ localPos, type: t });
      } else {
        const half = seg.kind === SEG_HALF_OUT ? 1 : 0;
        const key = `${seg.tileIdx}:${half}:${seg.lane}`;
        let arr = tileBuckets.get(key);
        if (!arr) { arr = []; tileBuckets.set(key, arr); }
        arr.push({ localPos, type: t });
      }
    }
  }
  return { tileBuckets, tunnelBuckets };
}

// Rebuild entire belt transport network deterministically from current tile grid
function rebuildTransportLines(world, preserveItems = true) {
  const stashed = preserveItems ? stashExistingItems(world) : null;

  world.lines = [];
  world.sideLoaders = [];
  world.tileCurve.fill(CURVE_STRAIGHT);
  world.tileLine0.fill(-1);
  world.tileLine1.fill(-1);
  world.tileSegStart0.fill(0);
  world.tileSegLen0.fill(0);
  world.tileSegStart1.fill(0);
  world.tileSegLen1.fill(0);
  world.ugPair.clear();

  // 1. Pair Underground Belts deterministically
  // Sort entities by tileIdx for strict determinism across save/load
  const beltEnts = [];
  for (const ent of world.entityList) {
    const def = BUILDINGS[ent.type];
    if (def.isBelt || def.isSplitter) {
      beltEnts.push(ent);
    }
  }
  beltEnts.sort((a, b) => (a.y * world.w + a.x) - (b.y * world.w + b.x));

  for (const ent of beltEnts) {
    const def = BUILDINGS[ent.type];
    if (def.isUG && def.ugDir === 'in') {
      const wantOut = matchingUgOutType(ent.type);
      const dx = DX[ent.dir];
      const dy = DY[ent.dir];
      const maxDist = def.maxGap + 1;
      for (let d = 1; d <= maxDist; d++) {
        const nx = ent.x + dx * d;
        const ny = ent.y + dy * d;
        if (!world.inBounds(nx, ny)) break;
        const other = world.getEntityAt(nx, ny);
        if (!other) continue;
        const oDef = BUILDINGS[other.type];
        if (oDef.isUG && other.dir === ent.dir && oDef.speed === def.speed) {
          if (other.type === wantOut) {
            world.ugPair.set(ent.id, other.id);
            world.ugPair.set(other.id, ent.id);
          }
          // Same-tier same-dir underground entrance blocks pairing past it
          break;
        }
      }
    }
  }

  // 2. Determine Curves for standard straight/fast belts (NOT undergrounds, NOT splitters)
  for (const ent of beltEnts) {
    const def = BUILDINGS[ent.type];
    if (!def.isBelt || def.isUG) continue;
    const d = ent.dir;
    const backX = ent.x - DX[d];
    const backY = ent.y - DY[d];
    if (tileOutputsInDir(world, backX, backY, d)) {
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_STRAIGHT;
      continue;
    }
    const leftSideDir = (d + 3) & 3;
    const rightSideDir = (d + 1) & 3;
    // Belt on left side feeds into us if it points (leftSideDir + 2) & 3 = (d + 1) & 3
    const fromLeft = tileOutputsInDir(world, ent.x + DX[leftSideDir], ent.y + DY[leftSideDir], (d + 1) & 3);
    const fromRight = tileOutputsInDir(world, ent.x + DX[rightSideDir], ent.y + DY[rightSideDir], (d + 3) & 3);

    if (fromLeft && !fromRight) {
      // Coming from left (going rightSideDir) turning to d -> LEFT turn!
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_LEFT;
    } else if (fromRight && !fromLeft) {
      // Coming from right (going leftSideDir) turning to d -> RIGHT turn!
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_RIGHT;
    } else {
      world.tileCurve[world.idx(ent.x, ent.y)] = CURVE_STRAIGHT;
    }
  }

  // 3. Build atomic lane-segment nodes graph
  // A "node" represents one half-or-full belt tile (for both lanes together, since lane parity never flips).
  // Node key: for normal belt / ug_in / ug_out: `tileIdx * 2 + 0`.
  // For splitter tile: input half = `tileIdx * 2 + 0`, output half = `tileIdx * 2 + 1`.
  const nodes = new Map(); // nodeKey -> { key, tileIdx, tx, ty, ent, half, dir, speed, kindBase, nextKey, prevKey, ugTunnelDist, ugInEntId }

  for (const ent of beltEnts) {
    const def = BUILDINGS[ent.type];
    if (def.isSplitter) {
      const tiles = getSplitterTiles(ent);
      for (let side = 0; side < 2; side++) {
        const { x, y } = tiles[side];
        const tileIdx = world.idx(x, y);
        const kIn = tileIdx * 2;
        const kOut = tileIdx * 2 + 1;
        nodes.set(kIn, {
          key: kIn, tileIdx, tx: x, ty: y, ent, side, half: 0,
          dir: ent.dir, speed: def.speed, kindBase: SEG_HALF_IN,
          nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: -1,
        });
        nodes.set(kOut, {
          key: kOut, tileIdx, tx: x, ty: y, ent, side, half: 1,
          dir: ent.dir, speed: def.speed, kindBase: SEG_HALF_OUT,
          nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: -1,
        });
      }
    } else if (def.isUG) {
      const tileIdx = world.idx(ent.x, ent.y);
      const isIn = def.ugDir === 'in';
      const key = tileIdx * 2 + (isIn ? 0 : 1);
      nodes.set(key, {
        key, tileIdx, tx: ent.x, ty: ent.y, ent, side: 0, half: isIn ? 0 : 1,
        dir: ent.dir, speed: def.speed, kindBase: isIn ? SEG_HALF_IN : SEG_HALF_OUT,
        nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: isIn ? ent.id : -1,
      });
    } else {
      const tileIdx = world.idx(ent.x, ent.y);
      const curve = world.tileCurve[tileIdx];
      const kindBase = curve === CURVE_LEFT ? SEG_CURVE_L : (curve === CURVE_RIGHT ? SEG_CURVE_R : SEG_STRAIGHT);
      const key = tileIdx * 2;
      nodes.set(key, {
        key, tileIdx, tx: ent.x, ty: ent.y, ent, side: 0, half: 0,
        dir: ent.dir, speed: def.speed, kindBase,
        nextKey: -1, prevKey: -1, ugTunnelDist: 0, ugInEntId: -1,
      });
    }
  }

  // Link direct chain edges (same-line connections) and record side-loaders & speed-change handoffs
  const pendingSideLoads = []; // { fromNodeKey, targetTileIdx, targetSide }
  const speedHandoffs = [];    // { fromNodeKey, toNodeKey }

  for (const node of nodes.values()) {
    const def = BUILDINGS[node.ent.type];

    // Splitter input half terminates at the splitter mechanism
    if (def.isSplitter && node.half === 0) continue;

    // Underground IN connects through hidden tunnel to paired Underground OUT!
    if (def.isUG && def.ugDir === 'in') {
      const outId = world.ugPair.get(node.ent.id);
      if (outId != null) {
        const outEnt = world.entities.get(outId);
        if (outEnt) {
          const outKey = world.idx(outEnt.x, outEnt.y) * 2 + 1;
          const outNode = nodes.get(outKey);
          if (outNode) {
            node.nextKey = outKey;
            node.ugTunnelDist = Math.abs(outEnt.x - node.tx) + Math.abs(outEnt.y - node.ty);
            outNode.prevKey = node.key;
          }
        }
      }
      continue;
    }

    // Otherwise, this node outputs forward onto the tile in front of it!
    const fx = node.tx + DX[node.dir];
    const fy = node.ty + DY[node.dir];
    if (!world.inBounds(fx, fy)) continue;
    const frontEnt = world.getEntityAt(fx, fy);
    if (!frontEnt) continue;
    const fDef = BUILDINGS[frontEnt.type];
    if (!fDef.isBelt && !fDef.isSplitter) continue;

    const frontTileIdx = world.idx(fx, fy);

    // Case A: Front entity is Underground OUT -> cannot enter rear of an underground exit
    if (fDef.isUG && fDef.ugDir === 'out') continue;

    // Case B: Front entity is Splitter -> can ONLY enter from rear (matching dir)
    if (fDef.isSplitter) {
      if (frontEnt.dir === node.dir) {
        const toKey = frontTileIdx * 2; // splitter input half
        const toNode = nodes.get(toKey);
        if (toNode && toNode.prevKey === -1) {
          if (toNode.speed === node.speed) {
            node.nextKey = toKey;
            toNode.prevKey = node.key;
          } else {
            speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
          }
        }
      }
      continue;
    }

    // Case C: Front entity is Underground IN
    if (fDef.isUG && fDef.ugDir === 'in') {
      const toKey = frontTileIdx * 2;
      const toNode = nodes.get(toKey);
      if (!toNode) continue;
      if (frontEnt.dir === node.dir) {
        if (toNode.prevKey === -1) {
          if (toNode.speed === node.speed) {
            node.nextKey = toKey;
            toNode.prevKey = node.key;
          } else {
            speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
          }
        }
      } else if (((frontEnt.dir + 2) & 3) !== node.dir) {
        // Side-loading onto open rear half of underground entrance
        const isFromLeft = node.dir === ((frontEnt.dir + 1) & 3);
        pendingSideLoads.push({
          fromNodeKey: node.key,
          targetTileIdx: frontTileIdx,
          targetLane: isFromLeft ? 0 : 1,
          isFromLeft,
          isHalfIn: true,
        });
      }
      continue;
    }

    // Case D: Front entity is normal/fast belt
    const toKey = frontTileIdx * 2;
    const toNode = nodes.get(toKey);
    if (!toNode) continue;
    const frontCurve = world.tileCurve[frontTileIdx];
    const oppDir = (frontEnt.dir + 2) & 3;
    if (node.dir === oppDir) continue; // head-on collision: do not merge

    if (frontCurve === CURVE_STRAIGHT) {
      if (frontEnt.dir === node.dir) {
        if (toNode.prevKey === -1) {
          if (toNode.speed === node.speed) {
            node.nextKey = toKey;
            toNode.prevKey = node.key;
          } else {
            speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
          }
        }
      } else {
        // Perpendicular side-load into straight belt!
        const isFromLeft = node.dir === ((frontEnt.dir + 1) & 3);
        pendingSideLoads.push({
          fromNodeKey: node.key,
          targetTileIdx: frontTileIdx,
          targetLane: isFromLeft ? 0 : 1,
          isFromLeft,
          isHalfIn: false,
        });
      }
    } else {
      // Front belt is curved! Its single expected input direction is:
      const expectedInDir = frontCurve === CURVE_LEFT
        ? ((frontEnt.dir + 1) & 3)
        : ((frontEnt.dir + 3) & 3);
      if (node.dir === expectedInDir && toNode.prevKey === -1) {
        if (toNode.speed === node.speed) {
          node.nextKey = toKey;
          toNode.prevKey = node.key;
        } else {
          speedHandoffs.push({ fromNodeKey: node.key, toNodeKey: toKey });
        }
      }
    }
  }

  // 4. Trace connected chains into pairs of TransportLines (lane 0 and lane 1)
  const visited = new Set();
  const nodeLineId = new Map(); // nodeKey -> [line0Id, line1Id]

  const buildChain = (startNode, isLoop) => {
    const chain = [];
    let cur = startNode;
    while (cur && !visited.has(cur.key)) {
      visited.add(cur.key);
      chain.push(cur);
      if (cur.nextKey === -1) break;
      cur = nodes.get(cur.nextKey);
      if (isLoop && cur === startNode) break;
    }

    const line0 = new TransportLine(world.lines.length, startNode.speed);
    const line1 = new TransportLine(world.lines.length + 1, startNode.speed);
    line0.loopSelf = isLoop;
    line1.loopSelf = isLoop;
    world.lines.push(line0, line1);

    for (let i = 0; i < chain.length; i++) {
      const n = chain[i];
      nodeLineId.set(n.key, [line0.id, line1.id]);

      for (let lane = 0; lane < 2; lane++) {
        const line = lane === 0 ? line0 : line1;
        let segLen = TILE_LEN;
        if (n.kindBase === SEG_HALF_IN || n.kindBase === SEG_HALF_OUT) {
          segLen = HALF_TILE;
        } else if (n.kindBase === SEG_CURVE_L) {
          segLen = lane === 0 ? CURVE_INNER_LEN : CURVE_OUTER_LEN;
        } else if (n.kindBase === SEG_CURVE_R) {
          segLen = lane === 0 ? CURVE_OUTER_LEN : CURVE_INNER_LEN;
        }

        const startPos = line.len;
        const seg = makeSegGeometry(n.tileIdx, n.tx, n.ty, n.kindBase, n.dir, lane, startPos, segLen, n.ugInEntId);
        line.segs.push(seg);
        line.len += segLen;

        // Record per-tile lookup (note: for splitters, tile has BOTH half=0 and half=1;
        // inserters interact with the tile via helper that checks splitter halves or normal tileLine)
        if (n.half === 0 || BUILDINGS[n.ent.type].isUG) {
          if (lane === 0) {
            world.tileLine0[n.tileIdx] = line.id;
            world.tileSegStart0[n.tileIdx] = startPos;
            world.tileSegLen0[n.tileIdx] = segLen;
          } else {
            world.tileLine1[n.tileIdx] = line.id;
            world.tileSegStart1[n.tileIdx] = startPos;
            world.tileSegLen1[n.tileIdx] = segLen;
          }
        }

        // If this node is an underground entrance linked to an exit, append the hidden tunnel segment!
        if (n.ugTunnelDist > 0) {
          const tunnelLen = n.ugTunnelDist * TILE_LEN;
          const tSeg = makeSegGeometry(n.tileIdx, n.tx, n.ty, SEG_TUNNEL, n.dir, lane, line.len, tunnelLen, n.ugInEntId);
          line.segs.push(tSeg);
          line.len += tunnelLen;
        }
      }
    }
  };

  // Deterministic order: sorted keys
  const sortedKeys = Array.from(nodes.keys()).sort((a, b) => a - b);

  // First pass: chains with a clear start (prevKey === -1)
  for (const k of sortedKeys) {
    if (visited.has(k)) continue;
    const n = nodes.get(k);
    if (n.prevKey === -1) {
      buildChain(n, false);
    }
  }

  // Second pass: closed loops (every remaining unvisited node is in a cycle)
  for (const k of sortedKeys) {
    if (visited.has(k)) continue;
    const n = nodes.get(k);
    buildChain(n, true);
  }

  // 5. Wire Splitter line references
  for (const sp of world.splitters) {
    const tiles = getSplitterTiles(sp);
    for (let side = 0; side < 2; side++) {
      const tileIdx = world.idx(tiles[side].x, tiles[side].y);
      const inLines = nodeLineId.get(tileIdx * 2);
      const outLines = nodeLineId.get(tileIdx * 2 + 1);
      for (let lane = 0; lane < 2; lane++) {
        sp.inLine[lane][side] = inLines ? inLines[lane] : -1;
        sp.outLine[lane][side] = outLines ? outLines[lane] : -1;
      }
    }
  }

  // 6. Wire Speed-change direct handoffs
  for (const h of speedHandoffs) {
    const fromL = nodeLineId.get(h.fromNodeKey);
    const toL = nodeLineId.get(h.toNodeKey);
    if (fromL && toL) {
      world.lines[fromL[0]].nextLineId = toL[0];
      world.lines[fromL[1]].nextLineId = toL[1];
    }
  }

  // 7. Wire Side-Loaders
  for (const sl of pendingSideLoads) {
    const fromLines = nodeLineId.get(sl.fromNodeKey);
    if (!fromLines) continue;
    const tgtLineId = sl.targetLane === 0 ? world.tileLine0[sl.targetTileIdx] : world.tileLine1[sl.targetTileIdx];
    const tgtStart = sl.targetLane === 0 ? world.tileSegStart0[sl.targetTileIdx] : world.tileSegStart1[sl.targetTileIdx];
    if (tgtLineId === -1) continue;

    // For a left side-load: feeder lane 0 hits downstream (192), feeder lane 1 hits upstream (64).
    // For a right side-load: feeder lane 1 hits downstream (192), feeder lane 0 hits upstream (64).
    // For side-loading into underground entrance (length 128), map onto 96 and 32.
    const posFar = sl.isHalfIn ? 96 : SIDE_POS_FAR;
    const posNear = sl.isHalfIn ? 32 : SIDE_POS_NEAR;

    const lane0Pos = tgtStart + (sl.isFromLeft ? posFar : posNear);
    const lane1Pos = tgtStart + (sl.isFromLeft ? posNear : posFar);

    world.sideLoaders.push({
      fromLineId: fromLines[0],
      toLineId: tgtLineId,
      targetPos: lane0Pos,
    });
    world.sideLoaders.push({
      fromLineId: fromLines[1],
      toLineId: tgtLineId,
      targetPos: lane1Pos,
    });
  }

  // 8. Restore stashed items onto rebuilt lines (exact zero-loss conservation!)
  if (stashed) {
    const { tileBuckets, tunnelBuckets } = stashed;
    const restoredTileKeys = new Set();
    const restoredTunnelKeys = new Set();

    for (const line of world.lines) {
      for (const seg of line.segs) {
        if (seg.kind === SEG_TUNNEL) {
          const key = `${seg.ugInEntId}:${seg.lane}`;
          const items = tunnelBuckets.get(key);
          if (items) {
            restoredTunnelKeys.add(key);
            for (const it of items) {
              const clamped = it.localPos > seg.len ? seg.len : (it.localPos < 0 ? 0 : it.localPos);
              if (!line.tryInsertNear(seg.startPos + clamped, it.type, seg.len)) {
                world.consumed[it.type]++;
              }
            }
          }
        } else {
          const half = seg.kind === SEG_HALF_OUT ? 1 : 0;
          const key = `${seg.tileIdx}:${half}:${seg.lane}`;
          const items = tileBuckets.get(key);
          if (items) {
            restoredTileKeys.add(key);
            for (const it of items) {
              const scaled = Math.min(seg.len, Math.max(0, it.localPos));
              if (!line.tryInsertNear(seg.startPos + scaled, it.type, seg.len)) {
                // If belt shrunk (e.g. straight became tight inner curve), try anywhere nearby on line before reclaiming
                if (!line.tryInsertNear(seg.startPos + scaled, it.type, TILE_LEN)) {
                  world.consumed[it.type]++;
                }
              }
            }
          }
        }
      }
    }

    // Any items from deleted belt tiles or broken underground tunnels are cleanly reclaimed into consumed[]
    for (const [k, items] of tileBuckets) {
      if (!restoredTileKeys.has(k)) {
        for (const it of items) world.consumed[it.type]++;
      }
    }
    for (const [k, items] of tunnelBuckets) {
      if (!restoredTunnelKeys.has(k)) {
        for (const it of items) world.consumed[it.type]++;
      }
    }
  }
}

// Step all transport lines, splitters, loops, speed handoffs, and side-loaders
function stepTransport(world) {
  const lines = world.lines;
  const lineCount = lines.length;

  // 1. Advance every TransportLine forward
  for (let i = 0; i < lineCount; i++) {
    lines[i].step();
  }

  // 2. Process closed loops & speed-mismatch handoffs
  for (let i = 0; i < lineCount; i++) {
    const line = lines[i];
    if (line.count === 0) continue;
    if (line.getPos(0) < line.len) continue;

    if (line.loopSelf) {
      // Check if rear has space >= ITEM_SPACING (remember front item will be popped first!)
      if (line.count === 1 || line.getPos(line.count - 1) >= ITEM_SPACING) {
        const t = line.popFront();
        line.pushBack(0, t);
      }
    } else if (line.nextLineId !== -1) {
      const dst = lines[line.nextLineId];
      if (dst.canAcceptAtStart()) {
        const t = line.popFront();
        dst.pushBack(0, t);
      }
    }
  }

  // 3. Process Splitters (exact per-lane alternating 50/50 split & merge, overflow fallback)
  const splitters = world.splitters;
  for (let s = 0; s < splitters.length; s++) {
    const sp = splitters[s];
    for (let lane = 0; lane < 2; lane++) {
      const in0Id = sp.inLine[lane][0];
      const in1Id = sp.inLine[lane][1];
      const out0Id = sp.outLine[lane][0];
      const out1Id = sp.outLine[lane][1];

      // Up to 2 transfers per lane per tick (so 2-in-2-out sustains full 2x throughput!)
      for (let attempt = 0; attempt < 2; attempt++) {
        const prefIn = sp.inToggle[lane];
        let chosenInLine = null;
        let usedInSide = -1;

        for (let k = 0; k < 2; k++) {
          const side = (prefIn + k) & 1;
          const lid = side === 0 ? in0Id : in1Id;
          if (lid === -1) continue;
          const inLine = lines[lid];
          if (inLine.count > 0 && inLine.getPos(0) === inLine.len) {
            chosenInLine = inLine;
            usedInSide = side;
            break;
          }
        }
        if (!chosenInLine) break;

        const prefOut = sp.outToggle[lane];
        let chosenOutLine = null;
        let usedOutSide = -1;

        for (let k = 0; k < 2; k++) {
          const side = (prefOut + k) & 1;
          const lid = side === 0 ? out0Id : out1Id;
          if (lid === -1) continue;
          const outLine = lines[lid];
          if (outLine.canAcceptAtStart()) {
            chosenOutLine = outLine;
            usedOutSide = side;
            break;
          }
        }
        if (!chosenOutLine) break;

        const item = chosenInLine.popFront();
        chosenOutLine.pushBack(0, item);
        sp.inToggle[lane] = (usedInSide ^ 1);
        sp.outToggle[lane] = (usedOutSide ^ 1);
      }
    }
  }

  // 4. Process Side-Loaders
  const sideLoaders = world.sideLoaders;
  for (let i = 0; i < sideLoaders.length; i++) {
    const sl = sideLoaders[i];
    const src = lines[sl.fromLineId];
    if (src.count === 0) continue;
    if (src.getPos(0) < src.len) continue;
    const dst = lines[sl.toLineId];
    const itemType = src.getType(0);
    if (dst.tryInsertNear(sl.targetPos, itemType, 16)) {
      src.popFront();
    }
  }
}

// Helper for inserters/miners: try dropping item onto tile (tx, ty) on specified lane (0 or 1, or -1 for either)
function tryDropOnBeltTile(world, tx, ty, itemType, preferredLane = 1, preferLocalPos = 128) {
  if (!world.inBounds(tx, ty)) return false;
  const tileIdx = world.idx(tx, ty);
  const entId = world.tileEnt[tileIdx];
  if (entId === -1) return false;
  const ent = world.entities.get(entId);
  if (!ent) return false;
  const def = BUILDINGS[ent.type];
  if (!def.isBelt) return false;

  const tryLane = (lane) => {
    const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
    if (lid === -1) return false;
    const start = lane === 0 ? world.tileSegStart0[tileIdx] : world.tileSegStart1[tileIdx];
    const len = lane === 0 ? world.tileSegLen0[tileIdx] : world.tileSegLen1[tileIdx];
    const target = start + Math.min(len, Math.max(0, Math.round(preferLocalPos * len / TILE_LEN)));
    return world.lines[lid].tryInsertNear(target, itemType, Math.min(48, len >> 1));
  };

  if (preferredLane === 0 || preferredLane === 1) {
    return tryLane(preferredLane);
  }
  return tryLane(1) || tryLane(0);
}

// Helper for inserters: pick up an item from belt tile (tx, ty) matching optional filterFn
function takeFromBeltTile(world, tx, ty, filterFn = null) {
  if (!world.inBounds(tx, ty)) return 0;
  const tileIdx = world.idx(tx, ty);
  const entId = world.tileEnt[tileIdx];
  if (entId === -1) return 0;
  const ent = world.entities.get(entId);
  if (!ent) return 0;
  const def = BUILDINGS[ent.type];
  if (!def.isBelt) return 0;

  for (let lane = 0; lane < 2; lane++) {
    const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
    if (lid === -1) continue;
    const start = lane === 0 ? world.tileSegStart0[tileIdx] : world.tileSegStart1[tileIdx];
    const len = lane === 0 ? world.tileSegLen0[tileIdx] : world.tileSegLen1[tileIdx];
    const item = world.lines[lid].takeInRange(start, start + len, filterFn);
    if (item !== 0) return item;
  }
  return 0;
}

// Determine which lane (0 or 1) an inserter facing `insDir` drops onto on a belt facing `beltDir`
// Factorio rule: perpendicular -> FAR lane; parallel -> RIGHT lane (lane 1)
function getInserterDropLane(insDir, beltDir) {
  if (insDir === beltDir) return 1;              // same dir -> right lane
  if (insDir === ((beltDir + 2) & 3)) return 0;  // opposite dir -> left lane
  if (insDir === ((beltDir + 1) & 3)) return 1;  // pointing right across belt -> far side is right lane (1)
  return 0;                                      // pointing left across belt -> far side is left lane (0)
}

// ===== simulation.js =====
// Complete fixed-tick factory simulation:
// - Power networks, miners, furnaces, assemblers, inserters, generators, labs, rocket silo
// - Live bottleneck / stop-reason diagnostics ("왜 멈췄지?")
// - Exact conservation auditing (produced = consumed + onBelts + inMachines + inChests)
// - Deterministic JSON save/load and deep state digest




// Rebuild power network connected components & machine tile coverage
function rebuildPowerNetworks(world) {
  world.powerNets = [];
  world.powerWires = [];
  world.tilePoweredBy.fill(-1);

  const poles = world.poles;
  const n = poles.length;
  // Sort poles deterministically by id
  poles.sort((a, b) => a.id - b.id);

  // Build adjacency graph between poles within max(wireReachA, wireReachB)
  const adj = Array.from({ length: n }, () => []);
  const centers = poles.map(p => ({
    x: p.x + p.w * 0.5,
    y: p.y + p.h * 0.5,
    reach: BUILDINGS[p.type].wireReach,
    rad: BUILDINGS[p.type].supplyRadius,
  }));

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = centers[i].x - centers[j].x;
      const dy = centers[i].y - centers[j].y;
      const maxR = Math.min(centers[i].reach, centers[j].reach);
      // Allow substation to reach standard pole up to larger reach? Actually min or max: max makes substation bridge poles easily!
      const reach = Math.max(centers[i].reach, centers[j].reach);
      if (dx * dx + dy * dy <= reach * reach) {
        adj[i].push(j);
        adj[j].push(i);
      }
      void maxR;
    }
  }

  // BFS connected components
  const visited = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const netId = world.powerNets.length;
    const net = {
      id: netId,
      supplyKW: 0,
      demandKW: 0,
      satisfaction: 1.0,
      loadRatio: 0.0,
      poles: [],
      generators: [],
      consumers: [],
    };
    world.powerNets.push(net);

    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const u = queue.shift();
      const pole = poles[u];
      pole.netId = netId;
      net.poles.push(pole);

      // Paint supply coverage on tiles
      const rad = centers[u].rad;
      const x0 = Math.max(0, pole.x - rad);
      const y0 = Math.max(0, pole.y - rad);
      const x1 = Math.min(world.w - 1, pole.x + pole.w - 1 + rad);
      const y1 = Math.min(world.h - 1, pole.y + pole.h - 1 + rad);
      for (let ty = y0; ty <= y1; ty++) {
        const row = ty * world.w;
        for (let tx = x0; tx <= x1; tx++) {
          if (world.tilePoweredBy[row + tx] === -1) {
            world.tilePoweredBy[row + tx] = netId;
          }
        }
      }

      for (const v of adj[u]) {
        if (u < v) {
          world.powerWires.push({
            x1: centers[u].x, y1: centers[u].y,
            x2: centers[v].x, y2: centers[v].y,
            netId,
          });
        }
        if (!visited[v]) {
          visited[v] = 1;
          queue.push(v);
        }
      }
    }
  }

  // Assign each machine and inserter to a power network if ANY of its footprint tiles is powered
  const assignEntNet = (ent) => {
    const def = BUILDINGS[ent.type];
    if (def.isPole) {
      // Landing pod is both pole & generator
      if (def.isGenerator && ent.netId !== -1) {
        world.powerNets[ent.netId].generators.push(ent);
      }
      return;
    }
    let foundNet = -1;
    for (let dy = 0; dy < ent.h && foundNet === -1; dy++) {
      for (let dx = 0; dx < ent.w; dx++) {
        const nid = world.tilePoweredBy[world.idx(ent.x + dx, ent.y + dy)];
        if (nid !== -1) {
          foundNet = nid;
          break;
        }
      }
    }
    ent.netId = foundNet;
    if (foundNet !== -1) {
      if (def.isGenerator) {
        world.powerNets[foundNet].generators.push(ent);
      } else if (def.powerKW > 0) {
        world.powerNets[foundNet].consumers.push(ent);
      }
    }
  };

  for (const m of world.machines) assignEntNet(m);
  for (const ins of world.inserters) assignEntNet(ins);
  world.powerDirty = false;
}

// Resolve cached references for miners & inserters when grid topology changes
function rebuildEntityLinks(world) {
  // Sort dense lists deterministically by id
  world.machines.sort((a, b) => a.id - b.id);
  world.inserters.sort((a, b) => a.id - b.id);
  world.splitters.sort((a, b) => a.id - b.id);
  world.chests.sort((a, b) => a.id - b.id);

  // Miners: resolve output spout tile
  for (const m of world.machines) {
    if (m.type !== ENT_MINER) continue;
    m.mineOre = world.detectMinerOre(m.x, m.y, m.w, m.h);
    // Output spout is directly in front of the front-left tile relative to dir
    if (m.dir === 0) { m.mineOutX = m.x; m.mineOutY = m.y - 1; }
    else if (m.dir === 1) { m.mineOutX = m.x + 2; m.mineOutY = m.y; }
    else if (m.dir === 2) { m.mineOutX = m.x + 1; m.mineOutY = m.y + 2; }
    else { m.mineOutX = m.x - 1; m.mineOutY = m.y + 1; }
    const outEnt = world.getEntityAt(m.mineOutX, m.mineOutY);
    m.mineOutEntId = outEnt ? outEnt.id : -1;
  }

  // Inserters: resolve pickup (behind) and drop (front) tiles & entities
  for (const ins of world.inserters) {
    ins.srcX = ins.x - DX[ins.dir];
    ins.srcY = ins.y - DY[ins.dir];
    ins.dstX = ins.x + DX[ins.dir];
    ins.dstY = ins.y + DY[ins.dir];
    const srcEnt = world.getEntityAt(ins.srcX, ins.srcY);
    const dstEnt = world.getEntityAt(ins.dstX, ins.dstY);
    ins.srcEntId = srcEnt ? srcEnt.id : -1;
    ins.dstEntId = dstEnt ? dstEnt.id : -1;
  }
}

function ensureRebuilt(world) {
  if (world.topologyDirty) {
    rebuildTransportLines(world, true);
    rebuildEntityLinks(world);
    world.topologyDirty = false;
  }
  if (world.powerDirty) {
    rebuildPowerNetworks(world);
  }
}

// Check if a target entity (machine/chest) wants to accept `itemType` into its input/storage
function canAcceptItem(world, ent, itemType) {
  const def = BUILDINGS[ent.type];
  if (def.isChest) {
    return ent.invTotal < def.capacity;
  }
  if (!def.isMachine) return false;

  if (def.isGenerator) {
    if (def.isFreeSolar) return false;
    return itemType === ITEM_COAL && ent.inBuf[ITEM_COAL] < 10;
  }

  if (ent.type === ENT_FURNACE) {
    const smeltId = SMELT_BY_INPUT[itemType];
    if (smeltId == null) return false;
    const recipe = RECIPES[smeltId];
    if (!world.isTechUnlocked(recipe.tech)) return false;
    // If furnace already has another recipe active with items in input, match it
    if (ent.recipeId !== -1 && ent.recipeId !== smeltId && ent.inTotal > 0) return false;
    if (ent.recipeId !== -1 && ent.recipeId !== smeltId && ent.outTotal > 0) return false;
    return ent.inBuf[itemType] < 10;
  }

  if (ent.type === ENT_ASSEMBLER || ent.type === ENT_SILO) {
    if (ent.recipeId === -1) return false;
    const recipe = RECIPES[ent.recipeId];
    for (let i = 0; i < recipe.inputs.length; i++) {
      const [ingId, qty] = recipe.inputs[i];
      if (ingId === itemType) {
        const cap = Math.max(6, qty * 3);
        return ent.inBuf[ingId] < cap;
      }
    }
    return false;
  }

  if (ent.type === ENT_LAB) {
    const tech = world.activeTech ? TECH_BY_ID[world.activeTech] : null;
    if (!tech) return false;
    if (!tech.packs.includes(itemType)) return false;
    return ent.inBuf[itemType] < 6;
  }

  return false;
}

function insertIntoEntity(world, ent, itemType) {
  const def = BUILDINGS[ent.type];
  if (def.isChest) {
    if (ent.invTotal >= def.capacity) return false;
    ent.inv[itemType]++;
    ent.invTotal++;
    return true;
  }
  if (!canAcceptItem(world, ent, itemType)) return false;
  if (ent.type === ENT_FURNACE && ent.recipeId === -1) {
    ent.recipeId = SMELT_BY_INPUT[itemType];
  } else if (ent.type === ENT_FURNACE && ent.inTotal === 0 && ent.outTotal === 0) {
    ent.recipeId = SMELT_BY_INPUT[itemType];
  }
  ent.inBuf[itemType]++;
  ent.inTotal++;
  return true;
}

// Take 1 output item from a machine or chest (matching optional filterFn)
function takeFromEntity(ent, filterFn) {
  const def = BUILDINGS[ent.type];
  if (def.isChest) {
    if (ent.invTotal === 0) return 0;
    for (let i = 1; i < ITEM_COUNT; i++) {
      if (ent.inv[i] > 0 && (!filterFn || filterFn(i))) {
        ent.inv[i]--;
        ent.invTotal--;
        return i;
      }
    }
    return 0;
  }
  if (def.isMachine && ent.outTotal > 0) {
    for (let i = 1; i < ITEM_COUNT; i++) {
      if (ent.outBuf[i] > 0 && (!filterFn || filterFn(i))) {
        ent.outBuf[i]--;
        ent.outTotal--;
        return i;
      }
    }
  }
  return 0;
}

// Step power networks: compute supply, demand, satisfaction, and burn coal fuel
function stepPower(world) {
  const nets = world.powerNets;
  for (let n = 0; n < nets.length; n++) {
    const net = nets[n];
    let supply = 0;

    // 1. Check generators & refuel if needed
    for (let i = 0; i < net.generators.length; i++) {
      const g = net.generators[i];
      const def = BUILDINGS[g.type];
      if (def.isFreeSolar) {
        supply += def.genKW;
        g.status = STATUS_WORKING;
        g.statusDetail = `비상 태양광 ${def.genKW} kW 공급 중`;
        continue;
      }
      if (g.fuelEnergy <= 0 && g.inBuf[ITEM_COAL] > 0) {
        g.inBuf[ITEM_COAL]--;
        g.inTotal--;
        world.consumed[ITEM_COAL]++;
        g.fuelEnergy += FUEL_ENERGY_PER_COAL;
      }
      if (g.fuelEnergy > 0) {
        supply += def.genKW;
        g.status = STATUS_WORKING;
        g.statusDetail = `${def.genKW} kW 발전 중`;
      } else {
        g.status = STATUS_NO_FUEL;
        g.statusDetail = '석탄 부족: 집게 팔로 석탄을 공급하세요';
      }
    }

    // 2. Compute demand from connected machines & inserters
    let demand = 0;
    for (let i = 0; i < net.consumers.length; i++) {
      const c = net.consumers[i];
      demand += BUILDINGS[c.type].powerKW;
    }

    net.supplyKW = supply;
    net.demandKW = demand;
    if (demand <= 0) {
      net.satisfaction = supply > 0 ? 1.0 : 0.0;
      net.loadRatio = 0.0;
    } else if (supply <= 0) {
      net.satisfaction = 0.0;
      net.loadRatio = 0.0;
    } else if (supply >= demand) {
      net.satisfaction = 1.0;
      net.loadRatio = demand / supply;
    } else {
      net.satisfaction = supply / demand;
      net.loadRatio = 1.0;
    }

    // 3. Deduct fuel energy deterministically based on loadRatio (minimum 10% idle burn while online)
    const burnBase = Math.max(100, Math.round(1000 * net.loadRatio));
    for (let i = 0; i < net.generators.length; i++) {
      const g = net.generators[i];
      const def = BUILDINGS[g.type];
      if (def.isFreeSolar) continue;
      if (g.fuelEnergy > 0) {
        const rate = def.fuelRate || 1;
        g.fuelEnergy -= burnBase * rate;
        if (g.fuelEnergy < 0) g.fuelEnergy = 0;
      }
    }
  }

  // Update disconnected generators' status
  for (let i = 0; i < world.machines.length; i++) {
    const m = world.machines[i];
    const def = BUILDINGS[m.type];
    if (!def.isGenerator || m.netId !== -1) continue;
    if (m.inBuf[ITEM_COAL] <= 0 && m.fuelEnergy <= 0) {
      m.status = STATUS_NO_FUEL;
      m.statusDetail = '전봇대 미연결 · 석탄 부족';
    } else {
      m.status = STATUS_NO_POWER;
      m.statusDetail = '전봇대와 연결되지 않음';
    }
  }
}

function getEntityPowerStep(world, ent) {
  if (ent.netId === -1) return -1; // No power pole coverage
  const sat = world.powerNets[ent.netId].satisfaction;
  return Math.floor(WORK_SCALE * sat);
}

// Step all production machines (Miners, Furnaces, Assemblers, Labs, Rocket Silo)
function stepMachines(world) {
  const machines = world.machines;
  for (let i = 0; i < machines.length; i++) {
    const m = machines[i];
    const def = BUILDINGS[m.type];
    if (def.isGenerator) continue; // handled in stepPower

    const powerStep = getEntityPowerStep(world, m);
    if (powerStep < 0) {
      m.status = STATUS_NO_POWER;
      m.statusDetail = '전력 미연결: 주변에 전봇대를 배치하세요';
      continue;
    }
    if (powerStep === 0) {
      m.status = STATUS_LOW_POWER;
      m.statusDetail = '전력 0%: 발전기에 석탄을 공급하거나 발전기를 추가하세요';
      continue;
    }
    const lowPower = powerStep < 950;
    const pct = Math.round(powerStep / 10);

    // --- MINER ---
    if (m.type === ENT_MINER) {
      if (m.mineOre === ORE_NONE) {
        m.status = STATUS_NO_ORE;
        m.statusDetail = '광맥 없음: 철·구리·석탄·돌 광맥 위에 배치하세요';
        continue;
      }
      const oreItem = ORE_TO_ITEM[m.mineOre];
      const needTicks = def.mineTicks * WORK_SCALE;

      if (m.progress < needTicks) {
        m.progress += powerStep;
        m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
        m.statusDetail = lowPower
          ? `전력 부족 (${pct}% 속도): ${ITEMS[oreItem].name} 채굴 중`
          : `${ITEMS[oreItem].name} 채굴 중`;
      }

      if (m.progress >= needTicks) {
        // Try outputting directly onto spout tile (belt or chest/furnace)
        let delivered = false;
        const outEnt = m.mineOutEntId !== -1 ? world.entities.get(m.mineOutEntId) : null;
        if (outEnt) {
          const oDef = BUILDINGS[outEnt.type];
          if (oDef.isBelt) {
            const dropLane = getInserterDropLane(m.dir, outEnt.dir);
            delivered = tryDropOnBeltTile(world, m.mineOutX, m.mineOutY, oreItem, dropLane, 128);
            if (!delivered) {
              // Also try other lane if parallel so single miner doesn't stall unnecessarily when feeding straight belt
              if (outEnt.dir === m.dir) {
                delivered = tryDropOnBeltTile(world, m.mineOutX, m.mineOutY, oreItem, dropLane ^ 1, 128);
              }
            }
          } else if (oDef.isChest || oDef.isMachine) {
            delivered = insertIntoEntity(world, outEnt, oreItem);
          }
        }
        if (delivered) {
          world.produced[oreItem]++;
          m.progress -= needTicks;
          m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
          m.statusDetail = lowPower
            ? `전력 부족 (${pct}% 속도): ${ITEMS[oreItem].name} 채굴 중`
            : `${ITEMS[oreItem].name} 채굴 중`;
        } else {
          m.progress = needTicks;
          m.status = STATUS_OUTPUT_FULL;
          m.statusDetail = outEnt
            ? '출력 막힘: 앞쪽 벨트 또는 기계가 가득 찼습니다'
            : '출력 막힘: 채굴기 배출구 앞에 벨트나 상자를 놓으세요';
        }
      }
      continue;
    }

    // --- LAB ---
    if (m.type === ENT_LAB) {
      const tech = world.activeTech ? TECH_BY_ID[world.activeTech] : null;
      if (!tech) {
        m.status = STATUS_NO_RECIPE;
        m.statusDetail = '활성 연구 없음: 상단 기술 버튼을 눌러 연구를 선택하세요';
        continue;
      }
      // Check if all required packs are present
      let missingPack = 0;
      for (let k = 0; k < tech.packs.length; k++) {
        if (m.inBuf[tech.packs[k]] < 1) {
          missingPack = tech.packs[k];
          break;
        }
      }
      if (missingPack !== 0) {
        m.status = STATUS_NO_INPUT;
        m.statusDetail = `재료 부족: ${ITEMS[missingPack].name} 필요`;
        continue;
      }

      const needTicks = def.labTicks * WORK_SCALE;
      m.progress += powerStep;
      m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
      m.statusDetail = lowPower
        ? `전력 부족 (${pct}% 속도): ${tech.name} 연구 중`
        : `${tech.name} 연구 중`;

      if (m.progress >= needTicks) {
        m.progress -= needTicks;
        // Consume 1 of each required science pack atomically
        for (let k = 0; k < tech.packs.length; k++) {
          const pid = tech.packs[k];
          m.inBuf[pid]--;
          m.inTotal--;
          world.consumed[pid]++;
        }
        world.techProgress[tech.id]++;
        if (world.techProgress[tech.id] >= tech.cost) {
          if (tech.repeatable) {
            world.techProgress[tech.id] = 0;
            world.events.push({ type: 'tech_complete', techId: tech.id, name: tech.name });
          } else {
            world.unlockedTechs.add(tech.id);
            world.events.push({ type: 'tech_complete', techId: tech.id, name: tech.name });
            // Auto-select next available tech for smooth progression!
            const next = TECHS.find(t =>
              !world.unlockedTechs.has(t.id) &&
              t.prereqs.every(p => world.unlockedTechs.has(p))
            );
            world.activeTech = next ? next.id : null;
          }
        }
      }
      continue;
    }

    // --- FURNACE, ASSEMBLER, ROCKET SILO ---
    if (m.type === ENT_FURNACE || m.type === ENT_ASSEMBLER || m.type === ENT_SILO) {
      if (m.recipeId === -1) {
        m.status = STATUS_NO_RECIPE;
        m.statusDetail = m.type === ENT_FURNACE
          ? '재료 대기 중: 광석 또는 철판을 투입하면 자동 제련됩니다'
          : '레시피 미설정: 조립기를 클릭해 생산할 부품을 선택하세요';
        continue;
      }

      const recipe = RECIPES[m.recipeId];
      // Check output buffer space (Rocket Silo auto-absorbs rocket_part into rocket progress)
      if (m.type !== ENT_SILO) {
        const [outId, outQty] = recipe.outputs[0];
        if (m.outBuf[outId] + outQty > 10) {
          m.status = STATUS_OUTPUT_FULL;
          m.statusDetail = `출력 막힘: ${ITEMS[outId].name} 배출구가 가득 참 (집게 팔 확인)`;
          continue;
        }
      }

      // Check ingredients
      let missingId = 0;
      let missingNeed = 0;
      let missingHave = 0;
      for (let k = 0; k < recipe.inputs.length; k++) {
        const [ingId, qty] = recipe.inputs[k];
        if (m.inBuf[ingId] < qty) {
          missingId = ingId;
          missingNeed = qty;
          missingHave = m.inBuf[ingId];
          break;
        }
      }
      if (missingId !== 0) {
        m.status = STATUS_NO_INPUT;
        m.statusDetail = `재료 부족: ${ITEMS[missingId].name} 필요 (${missingHave}/${missingNeed})`;
        continue;
      }

      const needTicks = recipe.ticks * WORK_SCALE;
      m.progress += powerStep;
      m.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
      m.statusDetail = lowPower
        ? `전력 부족 (${pct}% 속도): ${recipe.name} 가동 중`
        : `${recipe.name} 가동 중`;

      if (m.progress >= needTicks) {
        m.progress -= needTicks;
        // Atomically consume inputs and produce outputs!
        for (let k = 0; k < recipe.inputs.length; k++) {
          const [ingId, qty] = recipe.inputs[k];
          m.inBuf[ingId] -= qty;
          m.inTotal -= qty;
          world.consumed[ingId] += qty;
        }
        if (m.type === ENT_SILO) {
          // Produce and immediately assemble 1 rocket part onto the rocket (counted in produced AND consumed cleanly!)
          world.produced[ITEM_ROCKET_PART]++;
          world.consumed[ITEM_ROCKET_PART]++;
          m.rocketParts++;
          if (m.rocketParts >= ROCKET_PARTS_REQUIRED) {
            m.rocketParts = 0;
            world.rocketsLaunched++;
            world.launchAnimTick = 360; // 6-second cinematic launch sequence!
            world.launchSiloId = m.id;
            if (world.victoryTimeTicks < 0) {
              world.victoryTimeTicks = world.tick;
            }
            world.events.push({ type: 'rocket_launch', siloId: m.id, count: world.rocketsLaunched });
          }
        } else {
          for (let k = 0; k < recipe.outputs.length; k++) {
            const [outId, outQty] = recipe.outputs[k];
            m.outBuf[outId] += outQty;
            m.outTotal += outQty;
            world.produced[outId] += outQty;
          }
        }
      }
    }
  }
}

// Step all Inserters
function stepInserters(world) {
  const inserters = world.inserters;
  for (let i = 0; i < inserters.length; i++) {
    const ins = inserters[i];
    const def = BUILDINGS[ins.type];
    const powerStep = getEntityPowerStep(world, ins);

    if (powerStep < 0) {
      ins.status = STATUS_NO_POWER;
      ins.statusDetail = '전력 미연결: 주변에 전봇대를 배치하세요';
      continue;
    }
    if (powerStep === 0) {
      ins.status = STATUS_LOW_POWER;
      ins.statusDetail = '전력 0%';
      continue;
    }

    const lowPower = powerStep < 950;
    const halfSwing = (def.swingTicks >> 1) * WORK_SCALE;
    const srcEnt = ins.srcEntId !== -1 ? world.entities.get(ins.srcEntId) : null;
    const dstEnt = ins.dstEntId !== -1 ? world.entities.get(ins.dstEntId) : null;

    if (ins.state === 0) {
      // Waiting at pickup side (armProgress === 0)
      if (!srcEnt || !dstEnt) {
        ins.status = STATUS_IDLE;
        ins.statusDetail = !srcEnt ? '입력 대상 없음' : '출력 대상 없음';
        continue;
      }

      const dDef = BUILDINGS[dstEnt.type];
      const sDef = BUILDINGS[srcEnt.type];

      // Build smart filter based on destination machine
      let filterFn = null;
      if (!dDef.isBelt) {
        filterFn = (itemType) => canAcceptItem(world, dstEnt, itemType);
      }

      let picked = 0;
      if (sDef.isBelt) {
        picked = takeFromBeltTile(world, ins.srcX, ins.srcY, filterFn);
      } else if (sDef.isMachine || sDef.isChest) {
        picked = takeFromEntity(srcEnt, filterFn);
      }

      if (picked !== 0) {
        ins.heldItem = picked;
        ins.state = 1; // start swinging to drop
        ins.armProgress = powerStep;
        if (ins.armProgress > halfSwing) ins.armProgress = halfSwing;
        ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
        ins.statusDetail = `${ITEMS[picked].name} 이송 중`;
      } else {
        ins.status = STATUS_IDLE;
        ins.statusDetail = '대상 아이템 대기 중';
      }
    } else if (ins.state === 1) {
      // Swinging toward drop side
      ins.armProgress += powerStep;
      if (ins.armProgress >= halfSwing) {
        ins.armProgress = halfSwing;
        ins.state = 2;
      }
      ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
    } else if (ins.state === 2) {
      // At drop side: try depositing heldItem
      if (!dstEnt) {
        ins.status = STATUS_OUTPUT_FULL;
        ins.statusDetail = '출력 막힘: 내려놓을 벨트나 기계가 없습니다';
        continue;
      }
      const dDef = BUILDINGS[dstEnt.type];
      let dropped = false;
      if (dDef.isBelt) {
        const dropLane = getInserterDropLane(ins.dir, dstEnt.dir);
        dropped = tryDropOnBeltTile(world, ins.dstX, ins.dstY, ins.heldItem, dropLane, 128);
      } else if (dDef.isMachine || dDef.isChest) {
        dropped = insertIntoEntity(world, dstEnt, ins.heldItem);
      }

      if (dropped) {
        ins.heldItem = 0;
        ins.state = 3; // return to pickup
        ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
      } else {
        ins.status = STATUS_OUTPUT_FULL;
        ins.statusDetail = `출력 막힘: ${ITEMS[ins.heldItem].name} 투입 대기 중`;
      }
    } else if (ins.state === 3) {
      // Returning to pickup side
      ins.armProgress -= powerStep;
      if (ins.armProgress <= 0) {
        ins.armProgress = 0;
        ins.state = 0;
      }
      ins.status = lowPower ? STATUS_LOW_POWER : STATUS_WORKING;
    }
  }
}

// Virtual test sources/sinks used strictly by ?verify=1 throughput tests
function stepTestFixtures(world) {
  if (world.testSources.length > 0) {
    for (let i = 0; i < world.testSources.length; i++) {
      const src = world.testSources[i];
      const tileIdx = world.idx(src.x, src.y);
      for (const lane of src.lanes) {
        const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
        if (lid === -1) continue;
        const line = world.lines[lid];
        const start = lane === 0 ? world.tileSegStart0[tileIdx] : world.tileSegStart1[tileIdx];
        if (start === 0) {
          if (line.canAcceptAtStart()) {
            line.pushBack(0, src.itemType);
            world.produced[src.itemType]++;
            src.spawned++;
          }
        } else {
          if (line.tryInsertNear(start, src.itemType, 4)) {
            world.produced[src.itemType]++;
            src.spawned++;
          }
        }
      }
    }
  }
  if (world.testSinks.length > 0) {
    for (let i = 0; i < world.testSinks.length; i++) {
      const sink = world.testSinks[i];
      const tileIdx = world.idx(sink.x, sink.y);
      for (const lane of sink.lanes) {
        const lid = lane === 0 ? world.tileLine0[tileIdx] : world.tileLine1[tileIdx];
        if (lid === -1) continue;
        const line = world.lines[lid];
        if (line.count > 0 && line.getPos(0) === line.len) {
          const t = line.popFront();
          world.consumed[t]++;
          sink.collected++;
          if (lane === 0) sink.collectedL0++;
          else sink.collectedL1++;
        }
      }
    }
  }
}

// Advance simulation by exactly 1 fixed tick (1/60s)
function stepTick(world) {
  ensureRebuilt(world);

  // 1. Belts move & splitters/side-loaders transfer
  stepTransport(world);

  // 2. Test sources/sinks (no-op in normal game)
  if (world.testSources.length > 0 || world.testSinks.length > 0) {
    stepTestFixtures(world);
  }

  // 3. Power networks
  stepPower(world);

  // 4. Production machines
  stepMachines(world);

  // 5. Inserters
  stepInserters(world);

  // 6. Launch animation countdown
  if (world.launchAnimTick > 0) {
    world.launchAnimTick--;
  }

  world.tick++;

  // Update per-minute production rates every 60 ticks (1 simulated second)
  if (world.tick % 60 === 0) {
    for (let i = 1; i < ITEM_COUNT; i++) {
      const delta = world.produced[i] - world.prevProducedSnap[i];
      world.prevProducedSnap[i] = world.produced[i];
      // Exponential moving average in items/min
      world.prodRatePerMin[i] = world.prodRatePerMin[i] * 0.75 + (delta * 60) * 0.25;
    }
  }
}

// Compute exact item counts across all 4 storage domains + verify conservation law & zero overlaps
function auditConservation(world) {
  const onBelts = new Int32Array(ITEM_COUNT);
  const inMachines = new Int32Array(ITEM_COUNT);
  const inChests = new Int32Array(ITEM_COUNT);

  let totalBeltItems = 0;
  let overlapViolations = 0;
  let boundsViolations = 0;

  for (let i = 0; i < world.lines.length; i++) {
    const line = world.lines[i];
    const n = line.count;
    totalBeltItems += n;
    let prevPos = line.len + 64;
    for (let j = 0; j < n; j++) {
      const p = line.getPos(j);
      const t = line.getType(j);
      onBelts[t]++;
      if (p < 0 || p > line.len) boundsViolations++;
      if (j > 0 && (prevPos - p) < 64) overlapViolations++;
      prevPos = p;
    }
  }

  for (let i = 0; i < world.machines.length; i++) {
    const m = world.machines[i];
    for (let t = 1; t < ITEM_COUNT; t++) {
      inMachines[t] += m.inBuf[t] + m.outBuf[t];
    }
  }

  // Inserters are machines too: items in flight in claws belong to inMachines
  for (let i = 0; i < world.inserters.length; i++) {
    const ins = world.inserters[i];
    if (ins.heldItem > 0) {
      inMachines[ins.heldItem]++;
    }
  }

  for (let i = 0; i < world.chests.length; i++) {
    const c = world.chests[i];
    for (let t = 1; t < ITEM_COUNT; t++) {
      inChests[t] += c.inv[t];
    }
  }

  let totalProduced = 0;
  let totalConsumed = 0;
  let totalBelts = 0;
  let totalMachines = 0;
  let totalChests = 0;
  let mismatchTypes = 0;
  let maxDelta = 0;

  for (let t = 1; t < ITEM_COUNT; t++) {
    const prod = world.produced[t];
    const cons = world.consumed[t];
    const rhs = cons + onBelts[t] + inMachines[t] + inChests[t];
    const diff = Math.abs(prod - rhs);
    if (diff !== 0) {
      mismatchTypes++;
      if (diff > maxDelta) maxDelta = diff;
    }
    totalProduced += prod;
    totalConsumed += cons;
    totalBelts += onBelts[t];
    totalMachines += inMachines[t];
    totalChests += inChests[t];
  }

  world.cachedBeltItemCount = totalBeltItems;

  return {
    ok: mismatchTypes === 0 && overlapViolations === 0 && boundsViolations === 0,
    mismatchTypes,
    maxDelta,
    overlapViolations,
    boundsViolations,
    totalProduced,
    totalConsumed,
    totalBelts,
    totalMachines,
    totalChests,
  };
}

// Compute live factory bottleneck summary for Bottleneck Overlay
function getBottleneckReport(world) {
  const counts = {
    working: 0,
    noPower: 0,
    lowPower: 0,
    noInput: 0,
    outputFull: 0,
    noRecipe: 0,
    noFuel: 0,
    noOre: 0,
    idle: 0,
    stalledBelts: 0,
  };
  const issues = []; // grouped hotspots

  const missingItemMap = new Map(); // itemId -> { count, sampleEnt }
  const blockedMachineMap = new Map(); // type -> { count, sampleEnt }
  const powerIssues = [];

  for (const m of world.machines) {
    if (m.type === ENT_LANDING_POD) continue;
    switch (m.status) {
      case STATUS_WORKING: counts.working++; break;
      case STATUS_NO_POWER:
        counts.noPower++;
        powerIssues.push(m);
        break;
      case STATUS_LOW_POWER:
        counts.lowPower++;
        powerIssues.push(m);
        break;
      case STATUS_NO_INPUT: {
        counts.noInput++;
        // Find which item is missing
        let missingKey = m.statusDetail || '재료 부족';
        let entry = missingItemMap.get(missingKey);
        if (!entry) { entry = { count: 0, sample: m, detail: missingKey }; missingItemMap.set(missingKey, entry); }
        entry.count++;
        break;
      }
      case STATUS_OUTPUT_FULL: {
        counts.outputFull++;
        const k = BUILDINGS[m.type].name;
        let entry = blockedMachineMap.get(k);
        if (!entry) { entry = { count: 0, sample: m, name: k }; blockedMachineMap.set(k, entry); }
        entry.count++;
        break;
      }
      case STATUS_NO_RECIPE: counts.noRecipe++; break;
      case STATUS_NO_FUEL:
        counts.noFuel++;
        issues.push({
          severity: 100,
          kind: 'fuel',
          label: `발전기 연료(석탄) 부족`,
          x: m.x + m.w * 0.5,
          y: m.y + m.h * 0.5,
        });
        break;
      case STATUS_NO_ORE: counts.noOre++; break;
      default: counts.idle++; break;
    }
  }

  for (const l of world.lines) {
    if (l.stalled) counts.stalledBelts++;
  }

  // Summarize top power net shortages
  for (const net of world.powerNets) {
    if (net.demandKW > 0 && net.satisfaction < 0.95) {
      const sample = net.poles[0] || net.consumers[0];
      issues.push({
        severity: 95,
        kind: 'power',
        label: `전력망 #${net.id + 1} 부족 (${Math.round(net.satisfaction * 100)}%, ${Math.round(net.supplyKW)}/${Math.round(net.demandKW)} kW)`,
        x: sample ? sample.x + 0.5 : world.w * 0.5,
        y: sample ? sample.y + 0.5 : world.h * 0.5,
      });
    }
  }

  if (counts.noPower > 0) {
    const sample = powerIssues.find(m => m.status === STATUS_NO_POWER);
    if (sample) {
      issues.push({
        severity: 90,
        kind: 'power',
        label: `전력 미연결 기계 ${counts.noPower}대`,
        x: sample.x + sample.w * 0.5,
        y: sample.y + sample.h * 0.5,
      });
    }
  }

  for (const entry of missingItemMap.values()) {
    issues.push({
      severity: 70 + Math.min(20, entry.count),
      kind: 'input',
      label: `${entry.detail} (${entry.count}대 대기)`,
      x: entry.sample.x + entry.sample.w * 0.5,
      y: entry.sample.y + entry.sample.h * 0.5,
    });
  }

  for (const entry of blockedMachineMap.values()) {
    issues.push({
      severity: 60 + Math.min(20, entry.count),
      kind: 'output',
      label: `${entry.name} 출력 막힘 (${entry.count}대 정체)`,
      x: entry.sample.x + entry.sample.w * 0.5,
      y: entry.sample.y + entry.sample.h * 0.5,
    });
  }

  issues.sort((a, b) => b.severity - a.severity);
  return { counts, topIssues: issues.slice(0, 6) };
}

// ============================================================
// Deterministic Save / Load & Deep Equivalence Verification
// ============================================================

function packSparseInt32(arr) {
  const out = [];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] !== 0) out.push(i, arr[i]);
  }
  return out;
}

function unpackSparseInt32(arr, pairs) {
  arr.fill(0);
  let total = 0;
  for (let i = 0; i < pairs.length; i += 2) {
    arr[pairs[i]] = pairs[i + 1];
    total += pairs[i + 1];
  }
  return total;
}

function serializeWorld(world) {
  ensureRebuilt(world);

  // Sort entities by id for canonical serialization
  const sortedEnts = Array.from(world.entities.values()).sort((a, b) => a.id - b.id);
  const ents = sortedEnts.map(e => {
    const def = BUILDINGS[e.type];
    const obj = { id: e.id, t: e.type, x: e.x, y: e.y, d: e.dir };
    if (def.isSplitter) {
      obj.it = [e.inToggle[0], e.inToggle[1]];
      obj.ot = [e.outToggle[0], e.outToggle[1]];
    }
    if (def.isInserter) {
      obj.ap = e.armProgress;
      obj.st = e.state;
      obj.hi = e.heldItem;
    }
    if (def.isChest) {
      obj.inv = packSparseInt32(e.inv);
    }
    if (def.isMachine) {
      obj.pr = e.progress;
      obj.rc = e.recipeId;
      obj.ib = packSparseInt32(e.inBuf);
      obj.ob = packSparseInt32(e.outBuf);
      obj.fe = e.fuelEnergy;
      obj.rp = e.rocketParts;
    }
    return obj;
  });

  // Serialize exact TransportLine items in canonical lineId order
  const lineItems = world.lines.map(line => {
    const arr = new Array(line.count * 2);
    for (let i = 0; i < line.count; i++) {
      arr[i * 2] = line.getPos(i);
      arr[i * 2 + 1] = line.getType(i);
    }
    return arr;
  });

  // Pack ore grid with RLE so custom/generated maps restore bit-for-bit
  const oreRLE = [];
  let runVal = world.ore[0];
  let runLen = 1;
  for (let i = 1; i < world.ore.length; i++) {
    if (world.ore[i] === runVal) runLen++;
    else {
      oreRLE.push(runVal, runLen);
      runVal = world.ore[i];
      runLen = 1;
    }
  }
  oreRLE.push(runVal, runLen);

  return JSON.stringify({
    v: 1,
    w: world.w,
    h: world.h,
    seed: world.seed,
    tick: world.tick,
    nextId: world.nextId,
    oreRLE,
    unlocked: Array.from(world.unlockedTechs).sort(),
    activeTech: world.activeTech,
    techProgress: world.techProgress,
    rocketsLaunched: world.rocketsLaunched,
    launchAnimTick: world.launchAnimTick,
    launchSiloId: world.launchSiloId,
    victoryTimeTicks: world.victoryTimeTicks,
    produced: Array.from(world.produced),
    consumed: Array.from(world.consumed),
    prevProducedSnap: Array.from(world.prevProducedSnap),
    ents,
    lineItems,
  });
}

function deserializeWorld(jsonStr) {
  const data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
  const world = new FactoryWorld(data.w, data.h, data.seed);
  world.generateTerrain(false);

  // Restore exact ore map from RLE
  let idx = 0;
  for (let i = 0; i < data.oreRLE.length; i += 2) {
    const val = data.oreRLE[i];
    const len = data.oreRLE[i + 1];
    world.ore.fill(val, idx, idx + len);
    idx += len;
  }

  world.tick = data.tick;
  world.unlockedTechs = new Set(data.unlocked);
  world.activeTech = data.activeTech;
  world.techProgress = { ...data.techProgress };
  world.rocketsLaunched = data.rocketsLaunched || 0;
  world.launchAnimTick = data.launchAnimTick || 0;
  world.launchSiloId = data.launchSiloId != null ? data.launchSiloId : -1;
  world.victoryTimeTicks = data.victoryTimeTicks != null ? data.victoryTimeTicks : -1;

  for (let i = 0; i < ITEM_COUNT; i++) {
    world.produced[i] = data.produced[i] || 0;
    world.consumed[i] = data.consumed[i] || 0;
    world.prevProducedSnap[i] = (data.prevProducedSnap && data.prevProducedSnap[i]) || 0;
  }

  // Restore all entities with exact IDs & internal states
  for (const o of data.ents) {
    const ent = world.placeEntity(o.t, o.x, o.y, o.d, { forceId: o.id, recipeId: o.rc });
    if (!ent) continue;
    const def = BUILDINGS[ent.type];
    if (def.isSplitter && o.it && o.ot) {
      ent.inToggle[0] = o.it[0];
      ent.inToggle[1] = o.it[1];
      ent.outToggle[0] = o.ot[0];
      ent.outToggle[1] = o.ot[1];
    }
    if (def.isInserter) {
      ent.armProgress = o.ap || 0;
      ent.state = o.st || 0;
      ent.heldItem = o.hi || 0;
    }
    if (def.isChest && o.inv) {
      ent.invTotal = unpackSparseInt32(ent.inv, o.inv);
    }
    if (def.isMachine) {
      ent.progress = o.pr || 0;
      ent.recipeId = o.rc != null ? o.rc : -1;
      ent.inTotal = o.ib ? unpackSparseInt32(ent.inBuf, o.ib) : 0;
      ent.outTotal = o.ob ? unpackSparseInt32(ent.outBuf, o.ob) : 0;
      ent.fuelEnergy = o.fe || 0;
      ent.rocketParts = o.rp || 0;
    }
  }
  world.nextId = data.nextId;

  // Deterministically rebuild transport topology & power networks
  rebuildTransportLines(world, false);
  rebuildEntityLinks(world);
  rebuildPowerNetworks(world);
  world.topologyDirty = false;
  world.powerDirty = false;

  // Restore exact TransportLine item positions & types
  if (data.lineItems && data.lineItems.length === world.lines.length) {
    for (let i = 0; i < world.lines.length; i++) {
      const line = world.lines[i];
      const arr = data.lineItems[i];
      for (let j = 0; j < arr.length; j += 2) {
        line.pushBack(arr[j], arr[j + 1]);
      }
    }
  }

  return world;
}

// Deterministic FNV-1a 32-bit hash & deep comparator for save/load equivalence proof
function computeStateDigest(world) {
  const s = serializeWorld(world);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return { hash: (h >>> 0).toString(16).padStart(8, '0'), raw: s };
}

// ===== sprites.js =====
// Procedural Canvas2D Sprite Atlas (100% code-generated, zero external assets).
// Generates a 2048x2048 texture atlas with crisp UV rects for WebGL2 instanced rendering
// and Canvas2D fallback, plus small icon data URLs for the HTML UI.


const ATLAS_SIZE = 2048;

function createSpriteAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const sprites = {}; // name -> { x, y, w, h, u0, v0, u1, v1 }

  // Shelf packer with 2px padding to avoid bleeding
  let curX = 2;
  let curY = 2;
  let rowH = 0;

  function alloc(name, w, h, drawFn) {
    if (curX + w + 2 > ATLAS_SIZE) {
      curX = 2;
      curY += rowH + 2;
      rowH = 0;
    }
    const x = curX;
    const y = curY;
    curX += w + 2;
    if (h > rowH) rowH = h;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    drawFn(ctx, w, h);
    ctx.restore();

    // Inset UV slightly (0.5px) to prevent edge bleeding at any zoom level
    sprites[name] = {
      x, y, w, h,
      u0: (x + 0.5) / ATLAS_SIZE,
      v0: (y + 0.5) / ATLAS_SIZE,
      u1: (x + w - 0.5) / ATLAS_SIZE,
      v1: (y + h - 0.5) / ATLAS_SIZE,
    };
  }

  // --- 0. Solid white pixel & soft radial glow (for tinting quads, overlays, particles) ---
  alloc('white', 16, 16, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
  });

  alloc('glow', 64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

  alloc('ring', 64, 64, (c, w, h) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 4;
    c.strokeRect(3, 3, w - 6, h - 6);
  });

  // --- 1. Terrain Tiles (4 subtle variations) ---
  const groundColors = ['#262b30', '#282d32', '#252a2f', '#2a2f35'];
  for (let v = 0; v < 4; v++) {
    alloc(`ground_${v}`, 64, 64, (c, w, h) => {
      c.fillStyle = groundColors[v];
      c.fillRect(0, 0, w, h);
      // Subtle industrial terrain speckles
      c.fillStyle = 'rgba(255,255,255,0.025)';
      c.fillRect((v * 17) % 48, (v * 23) % 48, 8, 5);
      c.fillStyle = 'rgba(0,0,0,0.08)';
      c.fillRect((v * 29 + 11) % 50, (v * 13 + 7) % 50, 6, 6);
      // Faint hairline grid edge
      c.strokeStyle = 'rgba(255,255,255,0.035)';
      c.lineWidth = 1;
      c.strokeRect(0.5, 0.5, w - 1, h - 1);
    });
  }

  // --- 2. Ore Deposit Overlays ---
  const drawOrePatch = (c, w, h, mainCol, hiCol, darkCol, seed) => {
    const pts = [
      [14, 16, 11], [38, 14, 10], [26, 32, 13], [48, 34, 11],
      [16, 48, 10], [42, 50, 9], [30, 18, 7], [12, 34, 8],
    ];
    for (let i = 0; i < pts.length; i++) {
      const [px, py, r] = pts[i];
      const ox = ((seed * 7 + i * 13) % 7) - 3;
      const oy = ((seed * 11 + i * 5) % 7) - 3;
      c.fillStyle = darkCol;
      c.beginPath();
      c.moveTo(px + ox - r * 0.8, py + oy + r * 0.2);
      c.lineTo(px + ox - r * 0.2, py + oy - r * 0.7);
      c.lineTo(px + ox + r * 0.7, py + oy - r * 0.3);
      c.lineTo(px + ox + r * 0.6, py + oy + r * 0.6);
      c.lineTo(px + ox - r * 0.4, py + oy + r * 0.7);
      c.closePath();
      c.fill();

      c.fillStyle = mainCol;
      c.beginPath();
      c.moveTo(px + ox - r * 0.6, py + oy + r * 0.1);
      c.lineTo(px + ox - r * 0.1, py + oy - r * 0.55);
      c.lineTo(px + ox + r * 0.55, py + oy - r * 0.2);
      c.lineTo(px + ox + r * 0.4, py + oy + r * 0.45);
      c.closePath();
      c.fill();

      c.fillStyle = hiCol;
      c.fillRect(px + ox - r * 0.15, py + oy - r * 0.35, r * 0.4, r * 0.28);
    }
  };

  alloc('ore_1', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#6793b8', '#a3cce8', '#3c5770', 1));
  alloc('ore_2', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#d97236', '#ffb074', '#7a3c19', 2));
  alloc('ore_3', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#2c3038', '#4f5664', '#131518', 3));
  alloc('ore_4', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#b4a382', '#ded1b4', '#6d624c', 4));

  // --- 3. Belts (Straight + Left Curve + Right Curve, 4 anim frames each, T1 Yellow & T2 Fast Red) ---
  // Canonical sprite orientation: pointing NORTH (up, -Y)! Renderer rotates by dir * PI/2.
  function drawBeltSet(prefix, accentCol, accentHi, darkTrack) {
    // 4 animation frames for straight belt
    for (let f = 0; f < 4; f++) {
      const off = (f / 4) * 16; // scrolls UP (-Y)
      alloc(`${prefix}_straight_${f}`, 64, 64, (c, w, h) => {
        // Metallic side rails
        c.fillStyle = '#474e57';
        c.fillRect(3, 0, w - 6, h);
        c.fillStyle = '#626b76';
        c.fillRect(4, 0, 4, h);
        c.fillRect(w - 8, 0, 4, h);
        // Dark conveyor rubber surface
        c.fillStyle = darkTrack;
        c.fillRect(8, 0, w - 16, h);
        // Subtle center lane divider
        c.fillStyle = 'rgba(255,255,255,0.07)';
        c.fillRect(31, 0, 2, h);
        // Moving tread ribs + directional chevrons
        for (let y = -16; y <= 80; y += 16) {
          const yy = y - off;
          c.fillStyle = 'rgba(0,0,0,0.28)';
          c.fillRect(8, yy, w - 16, 3);
          // Chevron pointing UP
          c.strokeStyle = accentCol;
          c.lineWidth = 3.5;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(18, yy + 10);
          c.lineTo(32, yy + 3);
          c.lineTo(46, yy + 10);
          c.stroke();
          c.strokeStyle = accentHi;
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(22, yy + 9);
          c.lineTo(32, yy + 4);
          c.lineTo(42, yy + 9);
          c.stroke();
        }
        // Bolt accents on side rails
        c.fillStyle = '#2b3036';
        for (let by = 8; by < 64; by += 16) {
          c.fillRect(5, by, 2, 2);
          c.fillRect(w - 7, by, 2, 2);
        }
      });

      // Curved Left (outDir = N, inDir = E -> enters West edge, exits North edge; pivot at Top-Left (0,0)!)
      alloc(`${prefix}_curveL_${f}`, 64, 64, (c) => {
        const drawArcTrack = () => {
          // Outer rail ring (r = 61) -> inner rail ring (r = 3)
          c.beginPath();
          c.arc(0, 0, 61, 0, Math.PI / 2);
          c.arc(0, 0, 3, Math.PI / 2, 0, true);
          c.closePath();
          c.fillStyle = '#474e57';
          c.fill();

          // Rubber track (r = 56 to r = 8)
          c.beginPath();
          c.arc(0, 0, 56, 0, Math.PI / 2);
          c.arc(0, 0, 8, Math.PI / 2, 0, true);
          c.closePath();
          c.fillStyle = darkTrack;
          c.fill();

          // Rim highlights
          c.strokeStyle = '#626b76';
          c.lineWidth = 3;
          c.beginPath(); c.arc(0, 0, 58, 0, Math.PI / 2); c.stroke();
          c.beginPath(); c.arc(0, 0, 6, 0, Math.PI / 2); c.stroke();

          // Center lane divider (r = 32)
          c.strokeStyle = 'rgba(255,255,255,0.08)';
          c.lineWidth = 1.5;
          c.beginPath(); c.arc(0, 0, 32, 0, Math.PI / 2); c.stroke();

          // Animated chevrons moving counter-clockwise from angle PI/2 -> 0
          const stepAng = Math.PI / 8;
          const phase = (f / 4) * stepAng;
          for (let k = -1; k <= 5; k++) {
            const ang = Math.PI / 2 - k * stepAng - phase;
            if (ang < -0.2 || ang > Math.PI / 2 + 0.2) continue;
            c.save();
            c.rotate(ang);
            // Pointing toward decreasing angle (-Y in local rotated frame when radial is +X)
            c.strokeStyle = accentCol;
            c.lineWidth = 3.2;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(20, 4);
            c.lineTo(32, -4);
            c.lineTo(44, 4);
            c.stroke();
            c.restore();
          }
        };
        drawArcTrack();
      });

      // Curved Right (outDir = N, inDir = W -> enters East edge, exits North edge; pivot at Top-Right (64,0)!)
      alloc(`${prefix}_curveR_${f}`, 64, 64, (c) => {
        c.save();
        c.translate(64, 0);
        c.scale(-1, 1);
        c.beginPath();
        c.arc(0, 0, 61, 0, Math.PI / 2);
        c.arc(0, 0, 3, Math.PI / 2, 0, true);
        c.closePath();
        c.fillStyle = '#474e57';
        c.fill();

        c.beginPath();
        c.arc(0, 0, 56, 0, Math.PI / 2);
        c.arc(0, 0, 8, Math.PI / 2, 0, true);
        c.closePath();
        c.fillStyle = darkTrack;
        c.fill();

        c.strokeStyle = '#626b76';
        c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, 58, 0, Math.PI / 2); c.stroke();
        c.beginPath(); c.arc(0, 0, 6, 0, Math.PI / 2); c.stroke();

        c.strokeStyle = 'rgba(255,255,255,0.08)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(0, 0, 32, 0, Math.PI / 2); c.stroke();

        const stepAng = Math.PI / 8;
        const phase = (f / 4) * stepAng;
        for (let k = -1; k <= 5; k++) {
          const ang = Math.PI / 2 - k * stepAng - phase;
          if (ang < -0.2 || ang > Math.PI / 2 + 0.2) continue;
          c.save();
          c.rotate(ang);
          c.strokeStyle = accentCol;
          c.lineWidth = 3.2;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(20, 4);
          c.lineTo(32, -4);
          c.lineTo(44, 4);
          c.stroke();
          c.restore();
        }
        c.restore();
      });
    }

    // Underground IN hood (pointing North: rear half open belt at bottom, steel hood at top)
    alloc(`${prefix}_ug_in`, 64, 64, (c, w, h) => {
      // Bottom open belt half
      c.fillStyle = '#474e57';
      c.fillRect(3, 28, w - 6, 36);
      c.fillStyle = darkTrack;
      c.fillRect(8, 28, w - 16, 36);
      // Dark tunnel pit opening
      c.fillStyle = '#0e1114';
      c.fillRect(8, 22, w - 16, 12);
      // Heavy angled hood on top half
      const g = c.createLinearGradient(0, 4, 0, 30);
      g.addColorStop(0, '#6a7480');
      g.addColorStop(1, '#3b424b');
      c.fillStyle = g;
      c.fillRect(3, 4, w - 6, 24);
      c.strokeStyle = '#1d2228';
      c.lineWidth = 2;
      c.strokeRect(3, 4, w - 6, 24);
      // Accent bar & UP arrow into tunnel
      c.fillStyle = accentCol;
      c.fillRect(6, 7, w - 12, 5);
      c.fillStyle = accentHi;
      c.beginPath();
      c.moveTo(32, 14);
      c.lineTo(42, 24);
      c.lineTo(22, 24);
      c.closePath();
      c.fill();
    });

    // Underground OUT hood (pointing North: steel hood at bottom, open belt exiting top)
    alloc(`${prefix}_ug_out`, 64, 64, (c, w, h) => {
      // Top open belt half
      c.fillStyle = '#474e57';
      c.fillRect(3, 0, w - 6, 36);
      c.fillStyle = darkTrack;
      c.fillRect(8, 0, w - 16, 36);
      // Dark pit shadow
      c.fillStyle = '#0e1114';
      c.fillRect(8, 28, w - 16, 10);
      // Heavy hood on bottom half
      const g = c.createLinearGradient(0, 34, 0, 60);
      g.addColorStop(0, '#3b424b');
      g.addColorStop(1, '#6a7480');
      c.fillStyle = g;
      c.fillRect(3, 36, w - 6, 24);
      c.strokeStyle = '#1d2228';
      c.lineWidth = 2;
      c.strokeRect(3, 36, w - 6, 24);
      // Accent bar & UP arrow exiting tunnel
      c.fillStyle = accentCol;
      c.fillRect(6, 52, w - 12, 5);
      c.fillStyle = accentHi;
      c.beginPath();
      c.moveTo(32, 39);
      c.lineTo(42, 49);
      c.lineTo(22, 49);
      c.closePath();
      c.fill();
    });

    // Splitter (2x1 = 128x64, pointing North)
    alloc(`${prefix}_splitter`, 128, 64, (c, w, h) => {
      // Two underlying belt tracks
      for (const bx of [0, 64]) {
        c.fillStyle = '#474e57';
        c.fillRect(bx + 3, 0, 58, h);
        c.fillStyle = darkTrack;
        c.fillRect(bx + 8, 0, 48, h);
      }
      // Central mechanical bridge housing
      const g = c.createLinearGradient(0, 14, 0, 50);
      g.addColorStop(0, '#727c88');
      g.addColorStop(0.5, '#4c545e');
      g.addColorStop(1, '#31373f');
      c.fillStyle = g;
      c.fillRect(2, 16, w - 4, 32);
      c.strokeStyle = '#1a1e24';
      c.lineWidth = 2.5;
      c.strokeRect(2, 16, w - 4, 32);
      // Accent trim + double arrows
      c.fillStyle = accentCol;
      c.fillRect(6, 20, w - 12, 5);
      c.fillRect(6, 39, w - 12, 5);
      c.fillStyle = accentHi;
      for (const ax of [32, 96]) {
        c.beginPath();
        c.moveTo(ax, 24);
        c.lineTo(ax + 10, 36);
        c.lineTo(ax - 10, 36);
        c.closePath();
        c.fill();
      }
      // Center equalizer emblem
      c.fillStyle = '#252a30';
      c.fillRect(54, 24, 20, 16);
      c.fillStyle = accentHi;
      c.fillRect(57, 29, 14, 2);
      c.fillRect(57, 33, 14, 2);
    });
  }

  drawBeltSet('belt1', '#e0a82e', '#ffd966', '#23272d');
  drawBeltSet('belt2', '#d9483b', '#ff8577', '#262124');

  // --- 4. Inserters (Base + Articulated Arm + Claw, Yellow T1 & Blue Fast T2) ---
  function drawInserterSet(prefix, bodyCol, hiCol) {
    alloc(`${prefix}_base`, 64, 64, (c) => {
      // Square mounting plate
      c.fillStyle = '#2b3038';
      c.fillRect(14, 14, 36, 36);
      c.strokeStyle = '#14171c';
      c.lineWidth = 2;
      c.strokeRect(14, 14, 36, 36);
      // Pivot ring
      c.fillStyle = bodyCol;
      c.beginPath();
      c.arc(32, 32, 13, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = hiCol;
      c.beginPath();
      c.arc(32, 32, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1d2228';
      c.beginPath();
      c.arc(32, 32, 3.5, 0, Math.PI * 2);
      c.fill();
    });

    // Arm points UP (-Y) from center (32, 52) to claw at (32, 8)
    alloc(`${prefix}_arm`, 64, 64, (c) => {
      c.fillStyle = '#1a1e24';
      c.fillRect(27, 14, 10, 40);
      c.fillStyle = bodyCol;
      c.fillRect(28.5, 16, 7, 36);
      c.fillStyle = hiCol;
      c.fillRect(30.5, 18, 3, 30);
      // Claw prongs at top
      c.strokeStyle = '#d2dae2';
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(27, 18); c.lineTo(22, 10); c.lineTo(26, 5);
      c.moveTo(37, 18); c.lineTo(42, 10); c.lineTo(38, 5);
      c.stroke();
    });
  }

  drawInserterSet('ins1', '#d9a12b', '#ffdb70');
  drawInserterSet('ins2', '#2c84d4', '#70beff');

  // --- 5. Storage Chest (1x1) ---
  alloc('chest', 64, 64, (c) => {
    c.fillStyle = '#20242a';
    c.fillRect(6, 6, 52, 52);
    const g = c.createLinearGradient(8, 8, 8, 56);
    g.addColorStop(0, '#8d7352');
    g.addColorStop(1, '#5e4b34');
    c.fillStyle = g;
    c.fillRect(8, 8, 48, 48);
    // Steel corner brackets & latch
    c.fillStyle = '#48505a';
    c.fillRect(8, 8, 48, 7);
    c.fillRect(8, 49, 48, 7);
    c.fillRect(8, 28, 48, 5);
    c.fillStyle = '#d9b552';
    c.fillRect(27, 25, 10, 11);
    c.strokeStyle = '#181b20';
    c.lineWidth = 2;
    c.strokeRect(8, 8, 48, 48);
  });

  // --- 6. Electric Mining Drill (2x2 = 128x128, canonical output NORTH) ---
  alloc('miner', 128, 128, (c) => {
    // Heavy base chassis
    c.fillStyle = '#252a30';
    c.fillRect(6, 10, 116, 112);
    // Yellow hazard frame
    c.fillStyle = '#c99324';
    c.fillRect(10, 14, 108, 104);
    c.fillStyle = '#38404a';
    c.fillRect(18, 22, 92, 88);
    // Side trusses & vents
    c.fillStyle = '#535e6b';
    c.fillRect(12, 34, 12, 60);
    c.fillRect(104, 34, 12, 60);
    // Output chute at front-left (top-left, facing North!)
    c.fillStyle = '#4f5966';
    c.fillRect(14, 2, 36, 18);
    c.fillStyle = '#ffcf48';
    c.beginPath();
    c.moveTo(32, 3);
    c.lineTo(42, 15);
    c.lineTo(22, 15);
    c.closePath();
    c.fill();
    // Drill bay pit
    c.fillStyle = '#1a1e23';
    c.beginPath();
    c.arc(64, 66, 30, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6c7785';
    c.lineWidth = 4;
    c.stroke();
    // Outer border
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 10, 116, 112);
  });

  // Rotating drill head overlay
  alloc('miner_drill', 64, 64, (c) => {
    c.translate(32, 32);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#8b99a8';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(22, -7);
      c.lineTo(26, 2);
      c.lineTo(8, 8);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#d4dee8';
    c.beginPath();
    c.arc(0, 0, 8, 0, Math.PI * 2);
    c.fill();
  });

  // --- 7. Electric Furnace (2x2 = 128x128) ---
  alloc('furnace', 128, 128, (c) => {
    c.fillStyle = '#252a30';
    c.fillRect(6, 6, 116, 116);
    const g = c.createLinearGradient(0, 6, 0, 122);
    g.addColorStop(0, '#6a727d');
    g.addColorStop(1, '#3d444d');
    c.fillStyle = g;
    c.fillRect(10, 10, 108, 108);
    // Steel bands & chimney vents
    c.fillStyle = '#2a3038';
    c.fillRect(16, 16, 96, 20);
    c.fillStyle = '#1a1e24';
    c.fillRect(26, 20, 22, 12);
    c.fillRect(80, 20, 22, 12);
    // Heating chamber
    c.fillStyle = '#1c1816';
    c.fillRect(24, 46, 80, 56);
    c.strokeStyle = '#808b99';
    c.lineWidth = 4;
    c.strokeRect(24, 46, 80, 56);
    // Heating coils inside
    c.fillStyle = '#47332b';
    for (let cx = 34; cx <= 86; cx += 16) {
      c.fillRect(cx, 54, 8, 40);
    }
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 116, 116);
  });

  alloc('furnace_glow', 96, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,235,140,0.95)');
    g.addColorStop(0.5, 'rgba(255,120,30,0.75)');
    g.addColorStop(1, 'rgba(255,60,10,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

  // --- 8. Assembling Machine (3x3 = 192x192) ---
  alloc('assembler', 192, 192, (c) => {
    c.fillStyle = '#1f252c';
    c.fillRect(6, 6, 180, 180);
    const g = c.createLinearGradient(0, 10, 0, 182);
    g.addColorStop(0, '#4d6f91');
    g.addColorStop(1, '#2d455e');
    c.fillStyle = g;
    c.fillRect(12, 12, 168, 168);
    // Corner heavy bumpers
    c.fillStyle = '#2b333d';
    for (const [bx, by] of [[12, 12], [148, 12], [12, 148], [148, 148]]) {
      c.fillRect(bx, by, 32, 32);
      c.fillStyle = '#c99324';
      c.fillRect(bx + 6, by + 6, 20, 6);
      c.fillStyle = '#2b333d';
    }
    // Inner assembly bay
    c.fillStyle = '#222a33';
    c.fillRect(36, 36, 120, 120);
    c.strokeStyle = '#759ec4';
    c.lineWidth = 4;
    c.strokeRect(36, 36, 120, 120);
    // Metallic outer frame
    c.strokeStyle = '#14191f';
    c.lineWidth = 4;
    c.strokeRect(6, 6, 180, 180);
  });

  alloc('gear_spin', 64, 64, (c) => {
    c.translate(32, 32);
    c.fillStyle = '#8fa4ba';
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillRect(-5, -28, 10, 10);
    }
    c.beginPath();
    c.arc(0, 0, 21, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#33404e';
    c.beginPath();
    c.arc(0, 0, 9, 0, Math.PI * 2);
    c.fill();
  });

  // --- 9. Coal Generator (2x2 = 128x128) & Turbine (3x2 = 192x128) ---
  alloc('generator', 128, 128, (c) => {
    c.fillStyle = '#23282e';
    c.fillRect(6, 6, 116, 116);
    // Boiler tank
    const g = c.createLinearGradient(12, 12, 116, 12);
    g.addColorStop(0, '#5d6773');
    g.addColorStop(0.5, '#8692a1');
    g.addColorStop(1, '#434b54');
    c.fillStyle = g;
    c.fillRect(14, 16, 100, 56);
    // Copper dynamo coils
    c.fillStyle = '#b86332';
    c.fillRect(18, 80, 92, 32);
    c.fillStyle = '#e89658';
    for (let x = 24; x <= 96; x += 14) {
      c.fillRect(x, 83, 8, 26);
    }
    // Exhaust pipe
    c.fillStyle = '#2d333b';
    c.beginPath();
    c.arc(64, 44, 18, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#15181c';
    c.beginPath();
    c.arc(64, 44, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 116, 116);
  });

  alloc('turbine', 192, 128, (c) => {
    c.fillStyle = '#20262e';
    c.fillRect(6, 6, 180, 116);
    const g = c.createLinearGradient(0, 12, 0, 116);
    g.addColorStop(0, '#6e8499');
    g.addColorStop(0.5, '#465869');
    g.addColorStop(1, '#2b3642');
    c.fillStyle = g;
    c.fillRect(12, 14, 168, 100);
    // Twin copper generator rings
    c.fillStyle = '#cc7038';
    for (let x = 26; x <= 146; x += 30) {
      c.fillRect(x, 22, 18, 84);
      c.fillStyle = '#f2a463';
      c.fillRect(x + 4, 26, 6, 76);
      c.fillStyle = '#cc7038';
    }
    // Electric yellow lightning stripe
    c.fillStyle = '#f0c43c';
    c.fillRect(14, 58, 164, 12);
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 180, 116);
  });

  // --- 10. Power Pole (1x1) & Substation (2x2) & Landing Pod (2x2) ---
  alloc('pole', 64, 64, (c) => {
    // Concrete footing
    c.fillStyle = '#4e555e';
    c.fillRect(20, 20, 24, 24);
    // Wooden/steel crossbar
    c.fillStyle = '#8b6844';
    c.fillRect(10, 27, 44, 10);
    c.fillStyle = '#6c5033';
    c.fillRect(27, 10, 10, 44);
    // Ceramic insulators + copper tips
    for (const [ix, iy] of [[14, 32], [50, 32], [32, 14], [32, 50]]) {
      c.fillStyle = '#5bb8d4';
      c.beginPath();
      c.arc(ix, iy, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e89352';
      c.beginPath();
      c.arc(ix, iy, 2.5, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#d4dee8';
    c.beginPath();
    c.arc(32, 32, 6, 0, Math.PI * 2);
    c.fill();
  });

  alloc('substation', 128, 128, (c) => {
    c.fillStyle = '#272d36';
    c.fillRect(8, 8, 112, 112);
    c.fillStyle = '#4c5969';
    c.fillRect(16, 16, 96, 96);
    // Transformer coils
    for (const [cx, cy] of [[40, 40], [88, 40], [40, 88], [88, 88]]) {
      c.fillStyle = '#2d3742';
      c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4db8e8';
      c.beginPath(); c.arc(cx, cy, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f0a25a';
      c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fill();
    }
    // Center high-voltage pylon
    c.fillStyle = '#e0b83d';
    c.fillRect(54, 54, 20, 20);
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(8, 8, 112, 112);
  });

  alloc('landing_pod', 128, 128, (c) => {
    // Solar wings
    c.fillStyle = '#1d3c63';
    c.fillRect(6, 22, 116, 84);
    c.strokeStyle = '#4888c8';
    c.lineWidth = 2;
    for (let x = 14; x < 120; x += 14) {
      c.beginPath(); c.moveTo(x, 22); c.lineTo(x, 106); c.stroke();
    }
    for (let y = 34; y < 106; y += 16) {
      c.beginPath(); c.moveTo(6, y); c.lineTo(122, y); c.stroke();
    }
    // White aerospace capsule core
    c.fillStyle = '#d4dce6';
    c.beginPath();
    c.arc(64, 64, 34, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#334050';
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = '#f0a22e';
    c.beginPath();
    c.arc(64, 64, 16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#38d9a9';
    c.beginPath();
    c.arc(64, 64, 7, 0, Math.PI * 2);
    c.fill();
  });

  // --- 11. Research Lab (3x3 = 192x192) ---
  alloc('lab', 192, 192, (c) => {
    c.fillStyle = '#20262e';
    c.fillRect(8, 8, 176, 176);
    c.fillStyle = '#475361';
    c.fillRect(16, 16, 160, 160);
    // Dome glass ring
    c.fillStyle = '#1e2c3d';
    c.beginPath();
    c.arc(96, 96, 66, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8fa4b8';
    c.lineWidth = 6;
    c.stroke();
    // Glowing inner dome
    const g = c.createRadialGradient(84, 84, 8, 96, 96, 60);
    g.addColorStop(0, '#99f0ff');
    g.addColorStop(0.5, '#2b8cc4');
    g.addColorStop(1, '#122840');
    c.fillStyle = g;
    c.beginPath();
    c.arc(96, 96, 56, 0, Math.PI * 2);
    c.fill();
    // Specular highlight
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.beginPath();
    c.ellipse(76, 72, 22, 12, -0.6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#14171c';
    c.lineWidth = 4;
    c.strokeRect(8, 8, 176, 176);
  });

  // --- 12. Rocket Silo (5x5 = 256x256) + Rocket Sprite ---
  alloc('silo', 256, 256, (c) => {
    // Concrete pad
    c.fillStyle = '#363d45';
    c.fillRect(4, 4, 248, 248);
    // Yellow/black hazard border
    c.save();
    c.strokeStyle = '#d9a426';
    c.lineWidth = 10;
    c.strokeRect(12, 12, 232, 232);
    c.strokeStyle = '#1b1f24';
    c.lineWidth = 10;
    c.setLineDash([16, 16]);
    c.strokeRect(12, 12, 232, 232);
    c.restore();

    // Inner blast pit
    c.fillStyle = '#11151a';
    c.fillRect(42, 42, 172, 172);
    c.strokeStyle = '#6c7988';
    c.lineWidth = 6;
    c.strokeRect(42, 42, 172, 172);

    // Gantry arms
    c.fillStyle = '#c84b36';
    c.fillRect(28, 110, 26, 36);
    c.fillRect(202, 110, 26, 36);
    c.fillStyle = '#5c6875';
    c.fillRect(108, 28, 40, 20);
    c.fillRect(108, 208, 40, 20);

    // Exhaust trenches
    c.fillStyle = '#1c2229';
    c.fillRect(54, 108, 148, 40);
    c.fillRect(108, 54, 40, 148);
  });

  alloc('rocket', 128, 192, (c) => {
    // Fins
    c.fillStyle = '#d9483b';
    c.beginPath();
    c.moveTo(42, 134); c.lineTo(14, 178); c.lineTo(42, 166); c.closePath();
    c.moveTo(86, 134); c.lineTo(114, 178); c.lineTo(86, 166); c.closePath();
    c.fill();
    // Main fuselage
    const g = c.createLinearGradient(38, 0, 90, 0);
    g.addColorStop(0, '#c0cad4');
    g.addColorStop(0.45, '#f6f9fc');
    g.addColorStop(1, '#8593a3');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(64, 12);
    c.quadraticCurveTo(92, 48, 88, 164);
    c.lineTo(40, 164);
    c.quadraticCurveTo(36, 48, 64, 12);
    c.closePath();
    c.fill();
    c.strokeStyle = '#252d36';
    c.lineWidth = 3;
    c.stroke();
    // Red nose cone & stripe
    c.fillStyle = '#d9483b';
    c.beginPath();
    c.moveTo(64, 12);
    c.quadraticCurveTo(78, 30, 82, 48);
    c.lineTo(46, 48);
    c.quadraticCurveTo(50, 30, 64, 12);
    c.closePath();
    c.fill();
    c.fillRect(42, 118, 44, 12);
    // Viewport window
    c.fillStyle = '#2a4d6e';
    c.beginPath(); c.arc(64, 82, 13, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6ad4ff';
    c.beginPath(); c.arc(64, 82, 9, 0, Math.PI * 2); c.fill();
    // Thruster nozzle
    c.fillStyle = '#333b45';
    c.fillRect(48, 164, 32, 16);
  });

  // --- 13. All 17 Item Icons (48x48 each, super clear & unmistakable even zoomed out!) ---
  function drawItemIcon(c, itemId) {
    // Drop shadow for legibility on dark belts
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath(); c.arc(24, 26, 17, 0, Math.PI * 2); c.fill();

    switch (itemId) {
      case ITEM_IRON_ORE:
        c.fillStyle = '#5c85a8';
        c.beginPath(); c.moveTo(10, 28); c.lineTo(18, 11); c.lineTo(34, 14); c.lineTo(39, 30); c.lineTo(24, 38); c.closePath(); c.fill();
        c.fillStyle = '#9ec7e8';
        c.beginPath(); c.moveTo(16, 22); c.lineTo(20, 14); c.lineTo(31, 17); c.lineTo(27, 25); c.closePath(); c.fill();
        break;
      case ITEM_COPPER_ORE:
        c.fillStyle = '#c86026';
        c.beginPath(); c.moveTo(11, 29); c.lineTo(17, 12); c.lineTo(35, 13); c.lineTo(38, 29); c.lineTo(23, 38); c.closePath(); c.fill();
        c.fillStyle = '#ffaa64';
        c.beginPath(); c.moveTo(17, 23); c.lineTo(21, 15); c.lineTo(32, 17); c.lineTo(28, 26); c.closePath(); c.fill();
        break;
      case ITEM_COAL:
        c.fillStyle = '#1c1f24';
        c.beginPath(); c.moveTo(10, 28); c.lineTo(16, 12); c.lineTo(33, 12); c.lineTo(39, 27); c.lineTo(29, 38); c.lineTo(14, 36); c.closePath(); c.fill();
        c.strokeStyle = '#545d6b'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#404752';
        c.fillRect(18, 17, 10, 7);
        break;
      case ITEM_STONE:
        c.fillStyle = '#a89675';
        c.beginPath(); c.ellipse(24, 25, 15, 12, -0.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#d9ccb2';
        c.beginPath(); c.ellipse(21, 21, 8, 5, -0.2, 0, Math.PI * 2); c.fill();
        break;
      case ITEM_IRON_PLATE:
        c.fillStyle = '#9aa8b8';
        c.fillRect(9, 13, 30, 22);
        c.fillStyle = '#d6e1ec';
        c.fillRect(11, 15, 26, 8);
        c.strokeStyle = '#4a5562'; c.lineWidth = 2; c.strokeRect(9, 13, 30, 22);
        break;
      case ITEM_COPPER_PLATE:
        c.fillStyle = '#d9763c';
        c.fillRect(9, 13, 30, 22);
        c.fillStyle = '#ffb37b';
        c.fillRect(11, 15, 26, 8);
        c.strokeStyle = '#753917'; c.lineWidth = 2; c.strokeRect(9, 13, 30, 22);
        break;
      case ITEM_STONE_BRICK:
        c.fillStyle = '#c4b190';
        c.fillRect(8, 15, 32, 18);
        c.strokeStyle = '#6e624d'; c.lineWidth = 2; c.strokeRect(8, 15, 32, 18);
        c.beginPath(); c.moveTo(8, 24); c.lineTo(40, 24); c.moveTo(24, 15); c.lineTo(24, 24); c.stroke();
        break;
      case ITEM_STEEL_PLATE:
        c.fillStyle = '#5a6878';
        c.fillRect(8, 11, 32, 26);
        c.fillStyle = '#8b9cad';
        c.fillRect(11, 14, 26, 6);
        c.fillRect(11, 24, 26, 6);
        c.strokeStyle = '#262e38'; c.lineWidth = 2; c.strokeRect(8, 11, 32, 26);
        break;
      case ITEM_IRON_GEAR:
        c.save();
        c.translate(24, 24);
        c.fillStyle = '#b4c2d1';
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          c.fillRect(-3.5, -17, 7, 7);
        }
        c.beginPath(); c.arc(0, 0, 12.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#333b45';
        c.beginPath(); c.arc(0, 0, 5.5, 0, Math.PI * 2); c.fill();
        c.restore();
        break;
      case ITEM_COPPER_WIRE:
        c.strokeStyle = '#f09446';
        c.lineWidth = 4;
        c.beginPath(); c.arc(21, 24, 11, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#ffbe7d';
        c.lineWidth = 3;
        c.beginPath(); c.arc(27, 24, 10, 0, Math.PI * 2); c.stroke();
        break;
      case ITEM_CIRCUIT:
        c.fillStyle = '#249449';
        c.fillRect(9, 10, 30, 28);
        c.strokeStyle = '#135429'; c.lineWidth = 2; c.strokeRect(9, 10, 30, 28);
        c.fillStyle = '#f2be42';
        c.fillRect(13, 14, 22, 4);
        c.fillRect(13, 22, 10, 10);
        c.fillStyle = '#242a30';
        c.fillRect(26, 22, 9, 10);
        break;
      case ITEM_RED_SCIENCE:
        // Flask
        c.fillStyle = '#d4e2f0';
        c.fillRect(20, 7, 8, 9);
        c.fillStyle = '#f03e52';
        c.beginPath(); c.arc(24, 28, 13, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ffd1d6'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.arc(19, 24, 4, 0, Math.PI * 2); c.fill();
        break;
      case ITEM_GREEN_SCIENCE:
        c.fillStyle = '#d4e2f0';
        c.fillRect(20, 7, 8, 9);
        c.fillStyle = '#2ed16f';
        c.beginPath(); c.arc(24, 28, 13, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#c8ffd9'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.arc(19, 24, 4, 0, Math.PI * 2); c.fill();
        break;
      case ITEM_ENGINE:
        c.fillStyle = '#b88635';
        c.fillRect(10, 12, 28, 24);
        c.fillStyle = '#e8c166';
        c.fillRect(14, 16, 8, 16);
        c.fillRect(26, 16, 8, 16);
        c.fillStyle = '#4a5562';
        c.fillRect(18, 9, 12, 6);
        c.strokeStyle = '#332510'; c.lineWidth = 2; c.strokeRect(10, 12, 28, 24);
        break;
      case ITEM_ADV_CIRCUIT:
        c.fillStyle = '#cf3452';
        c.fillRect(9, 10, 30, 28);
        c.strokeStyle = '#6b1426'; c.lineWidth = 2; c.strokeRect(9, 10, 30, 28);
        c.fillStyle = '#4ad4ff';
        c.fillRect(13, 14, 10, 10);
        c.fillStyle = '#ffd24d';
        c.fillRect(26, 14, 9, 20);
        c.fillRect(13, 28, 10, 5);
        break;
      case ITEM_ROCKET_FUEL:
        c.fillStyle = '#e0a922';
        c.fillRect(11, 10, 26, 28);
        c.fillStyle = '#fff099';
        c.fillRect(15, 16, 18, 16);
        c.fillStyle = '#d9483b';
        c.beginPath(); c.moveTo(24, 17); c.lineTo(30, 28); c.lineTo(18, 28); c.closePath(); c.fill();
        c.strokeStyle = '#5c4108'; c.lineWidth = 2; c.strokeRect(11, 10, 26, 28);
        break;
      case ITEM_ROCKET_PART:
        c.fillStyle = '#e8eef5';
        c.beginPath(); c.moveTo(24, 8); c.lineTo(36, 36); c.lineTo(12, 36); c.closePath(); c.fill();
        c.fillStyle = '#e0483b';
        c.fillRect(16, 25, 16, 6);
        break;
    }
  }

  for (let id = 1; id <= 17; id++) {
    alloc(`item_${id}`, 48, 48, (c) => drawItemIcon(c, id));
  }

  // --- 14. Status Icons (for "왜 멈췄지?" diagnosis on machines) ---
  alloc('status_power', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffbe2e';
    c.beginPath();
    c.moveTo(27, 7); c.lineTo(14, 26); c.lineTo(23, 26); c.lineTo(20, 41); c.lineTo(34, 21); c.lineTo(25, 21);
    c.closePath();
    c.fill();
  });

  alloc('status_input', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ff5959';
    c.lineWidth = 4;
    c.strokeRect(14, 14, 20, 20);
    c.fillStyle = '#ff5959';
    c.fillRect(22, 18, 4, 8);
    c.fillRect(22, 28, 4, 4);
  });

  alloc('status_output', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d96bff';
    c.beginPath();
    c.moveTo(24, 10); c.lineTo(36, 24); c.lineTo(29, 24); c.lineTo(29, 36); c.lineTo(19, 36); c.lineTo(19, 24); c.lineTo(12, 24);
    c.closePath();
    c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(12, 10); c.lineTo(36, 10); c.stroke();
  });

  alloc('status_question', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5eb0ff';
    c.font = 'bold 28px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', 24, 26);
  });

  alloc('status_fuel', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff6b35';
    c.beginPath();
    c.moveTo(24, 9);
    c.quadraticCurveTo(36, 22, 33, 32);
    c.quadraticCurveTo(24, 41, 15, 32);
    c.quadraticCurveTo(12, 22, 24, 9);
    c.fill();
  });

  // Helper to extract crisp data URL of any sprite for HTML toolbar/inspector icons
  const iconCache = new Map();
  function getIconDataURL(spriteName) {
    if (iconCache.has(spriteName)) return iconCache.get(spriteName);
    const sp = sprites[spriteName];
    if (!sp) return '';
    const tmp = document.createElement('canvas');
    tmp.width = 40;
    tmp.height = 40;
    const tctx = tmp.getContext('2d');
    const scale = Math.min(36 / sp.w, 36 / sp.h);
    const dw = sp.w * scale;
    const dh = sp.h * scale;
    tctx.drawImage(canvas, sp.x, sp.y, sp.w, sp.h, (40 - dw) / 2, (40 - dh) / 2, dw, dh);
    const url = tmp.toDataURL();
    iconCache.set(spriteName, url);
    return url;
  }

  return { canvas, sprites, getIconDataURL };
}

// ===== renderer.js =====
// High-performance WebGL2 Instanced Sprite Renderer (+ automatic Canvas2D fallback)
// + 2D overlay canvas for ghosts, blueprint preview, wires, selection box, and minimap.


const MAX_INSTANCES = 120000;
const FLOATS_PER_INST = 13; // cx, cy, w, h, rot, u0, v0, u1, v1, r, g, b, a

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_rect;   // cx, cy, w, h
layout(location = 2) in float a_rot;
layout(location = 3) in vec4 a_uv;     // u0, v0, u1, v1
layout(location = 4) in vec4 a_color;  // r, g, b, a

uniform vec2 u_cam;
uniform vec2 u_scale; // (2*zoom/viewW, 2*zoom/viewH)

out vec2 v_uv;
out vec4 v_color;

void main() {
  vec2 p = a_corner * a_rect.zw;
  float c = cos(a_rot);
  float s = sin(a_rot);
  vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  vec2 world = a_rect.xy + rp;
  vec2 delta = world - u_cam;
  gl_Position = vec4(delta.x * u_scale.x, -delta.y * u_scale.y, 0.0, 1.0);
  vec2 t = a_corner + 0.5;
  v_uv = mix(a_uv.xy, a_uv.zw, t);
  v_color = a_color;
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
in vec2 v_uv;
in vec4 v_color;
out vec4 outColor;

void main() {
  vec4 tex = texture(u_tex, v_uv);
  outColor = tex * v_color;
  if (outColor.a < 0.01) discard;
}
`;

class FactoryRenderer {
  constructor(glCanvas, overlayCanvas, minimapCanvas, atlas) {
    this.glCanvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.atlas = atlas;
    this.sprites = atlas.sprites;

    // Camera state
    this.camX = 96;
    this.camY = 96;
    this.zoom = 44; // CSS pixels per tile
    this.viewW = 1280;
    this.viewH = 720;
    this.dpr = window.devicePixelRatio || 1;

    // Overlay toggles
    this.bottleneckMode = false;
    this.showPowerGrid = false;

    // Instance buffer
    this.instData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INST);
    this.instCount = 0;

    // WebGL2 initialization (with Canvas2D fallback if unavailable)
    this.gl = null;
    this.fallback2d = null;
    this._initWebGL();

    // Minimap static terrain cache
    this._minimapBase = null;
    this._minimapTick = -1;
  }

  _initWebGL() {
    const gl = this.glCanvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      this.fallback2d = this.glCanvas.getContext('2d');
      return;
    }
    this.gl = gl;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      this.gl = null;
      this.fallback2d = this.glCanvas.getContext('2d');
      return;
    }
    this.prog = prog;
    this.uCam = gl.getUniformLocation(prog, 'u_cam');
    this.uScale = gl.getUniformLocation(prog, 'u_scale');
    this.uTex = gl.getUniformLocation(prog, 'u_tex');

    // VAO with static unit quad + dynamic instance buffer
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    const quadVerts = new Float32Array([
      -0.5, -0.5,
       0.5, -0.5,
      -0.5,  0.5,
       0.5,  0.5,
    ]);
    const qbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ARRAY_BUFFER, this.instData.byteLength, gl.DYNAMIC_DRAW);

    const stride = FLOATS_PER_INST * 4;
    // loc 1: rect (4 floats)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);
    // loc 2: rot (1 float)
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(2, 1);
    // loc 3: uv (4 floats)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 20);
    gl.vertexAttribDivisor(3, 1);
    // loc 4: color (4 floats)
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 36);
    gl.vertexAttribDivisor(4, 1);

    gl.bindVertexArray(null);

    // Upload procedural sprite atlas texture
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  resize(width, height) {
    this.viewW = Math.max(1, width);
    this.viewH = Math.max(1, height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.floor(this.viewW * this.dpr);
    const ph = Math.floor(this.viewH * this.dpr);
    if (this.glCanvas.width !== pw || this.glCanvas.height !== ph) {
      this.glCanvas.width = pw;
      this.glCanvas.height = ph;
    }
    if (this.overlayCanvas.width !== pw || this.overlayCanvas.height !== ph) {
      this.overlayCanvas.width = pw;
      this.overlayCanvas.height = ph;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, pw, ph);
    }
  }

  screenToWorld(sx, sy) {
    return {
      x: this.camX + (sx - this.viewW * 0.5) / this.zoom,
      y: this.camY + (sy - this.viewH * 0.5) / this.zoom,
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.camX) * this.zoom + this.viewW * 0.5,
      y: (wy - this.camY) * this.zoom + this.viewH * 0.5,
    };
  }

  _push(sp, cx, cy, w, h, rot = 0, r = 1, g = 1, b = 1, a = 1) {
    if (this.instCount >= MAX_INSTANCES || !sp) return;
    const o = this.instCount * FLOATS_PER_INST;
    const d = this.instData;
    d[o] = cx;
    d[o + 1] = cy;
    d[o + 2] = w;
    d[o + 3] = h;
    d[o + 4] = rot;
    d[o + 5] = sp.u0;
    d[o + 6] = sp.v0;
    d[o + 7] = sp.u1;
    d[o + 8] = sp.v1;
    d[o + 9] = r;
    d[o + 10] = g;
    d[o + 11] = b;
    d[o + 12] = a;
    this.instCount++;
  }

  render(world, editorState) {
    this.instCount = 0;

    // Subtle camera rumble during rocket liftoff!
    let shakeX = 0;
    let shakeY = 0;
    if (world.launchAnimTick > 140) {
      const intensity = Math.min(1, (world.launchAnimTick - 140) / 140) * 0.16;
      shakeX = (Math.sin(world.tick * 1.9) * intensity);
      shakeY = (Math.cos(world.tick * 2.3) * intensity);
    }
    const camX = this.camX + shakeX;
    const camY = this.camY + shakeY;

    const halfW = (this.viewW * 0.5) / this.zoom + 2;
    const halfH = (this.viewH * 0.5) / this.zoom + 2;
    const minX = Math.max(0, Math.floor(camX - halfW));
    const maxX = Math.min(world.w - 1, Math.ceil(camX + halfW));
    const minY = Math.max(0, Math.floor(camY - halfH));
    const maxY = Math.min(world.h - 1, Math.ceil(camY + halfH));

    const sp = this.sprites;
    const white = sp.white;
    const dim = this.bottleneckMode ? 0.58 : 1.0;

    // 1. Ground & Ore Tiles
    const showGridTiles = this.zoom >= 10;
    if (showGridTiles) {
      const groundSp = [sp.ground_0, sp.ground_1, sp.ground_2, sp.ground_3];
      const oreSp = [null, sp.ore_1, sp.ore_2, sp.ore_3, sp.ore_4];
      for (let ty = minY; ty <= maxY; ty++) {
        const row = ty * world.w;
        for (let tx = minX; tx <= maxX; tx++) {
          const idx = row + tx;
          this._push(groundSp[world.groundVar[idx]], tx + 0.5, ty + 0.5, 1.0, 1.0, 0, dim, dim, dim, 1);
          const ore = world.ore[idx];
          if (ore !== 0) {
            this._push(oreSp[ore], tx + 0.5, ty + 0.5, 1.0, 1.0, 0, dim, dim, dim, 1);
          }
        }
      }
    } else {
      // Far zoom-out optimization: single ground backdrop + ore tiles only!
      this._push(white, world.w * 0.5, world.h * 0.5, world.w, world.h, 0, 0.16 * dim, 0.18 * dim, 0.20 * dim, 1);
      const oreColors = [null, [0.42, 0.58, 0.72], [0.85, 0.45, 0.22], [0.16, 0.18, 0.22], [0.70, 0.64, 0.51]];
      for (let ty = minY; ty <= maxY; ty++) {
        const row = ty * world.w;
        for (let tx = minX; tx <= maxX; tx++) {
          const ore = world.ore[row + tx];
          if (ore !== 0) {
            const c = oreColors[ore];
            this._push(white, tx + 0.5, ty + 0.5, 1.0, 1.0, 0, c[0] * dim, c[1] * dim, c[2] * dim, 1);
          }
        }
      }
    }

    // Power Grid coverage tint (when placing poles, holding pole, or bottleneck/power overlay active)
    const placingPole = editorState && editorState.tool && BUILDINGS[editorState.tool]?.isPole;
    if (this.showPowerGrid || placingPole || this.bottleneckMode) {
      for (let i = 0; i < world.poles.length; i++) {
        const p = world.poles[i];
        const rad = BUILDINGS[p.type].supplyRadius;
        const sizeW = p.w + rad * 2;
        const sizeH = p.h + rad * 2;
        const pcx = p.x + p.w * 0.5;
        const pcy = p.y + p.h * 0.5;
        if (pcx + sizeW * 0.5 < minX || pcx - sizeW * 0.5 > maxX || pcy + sizeH * 0.5 < minY || pcy - sizeH * 0.5 > maxY) continue;
        const net = p.netId !== -1 ? world.powerNets[p.netId] : null;
        const low = net && net.demandKW > 0 && net.satisfaction < 0.95;
        if (low) {
          this._push(white, pcx, pcy, sizeW, sizeH, 0, 1.0, 0.75, 0.15, 0.18);
        } else if (this.showPowerGrid || placingPole) {
          this._push(white, pcx, pcy, sizeW, sizeH, 0, 0.22, 0.62, 1.0, 0.12);
        }
      }
    }

    // 2. Belts, Undergrounds, Splitters
    const f1 = (world.tick >> 2) & 3;
    const f2 = (world.tick >> 1) & 3;
    const HALF_PI = Math.PI * 0.5;

    const ents = world.entityList;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.x + e.w < minX || e.x > maxX + 1 || e.y + e.h < minY || e.y > maxY + 1) continue;
      const def = BUILDINGS[e.type];
      if (!def.isBelt && !def.isSplitter) continue;

      const isFast = def.speed > 8;
      const prefix = isFast ? 'belt2' : 'belt1';
      const animF = isFast ? f2 : f1;
      const rot = e.dir * HALF_PI;

      if (def.isSplitter) {
        this._push(sp[`${prefix}_splitter`], e.x + e.w * 0.5, e.y + e.h * 0.5, 2.0, 1.0, rot, dim, dim, dim, 1);
      } else if (def.isUG) {
        const k = def.ugDir === 'in' ? `${prefix}_ug_in` : `${prefix}_ug_out`;
        this._push(sp[k], e.x + 0.5, e.y + 0.5, 1.0, 1.0, rot, dim, dim, dim, 1);
      } else {
        const curve = world.tileCurve[world.idx(e.x, e.y)];
        let sprName;
        if (curve === CURVE_LEFT) sprName = `${prefix}_curveL_${animF}`;
        else if (curve === CURVE_RIGHT) sprName = `${prefix}_curveR_${animF}`;
        else sprName = `${prefix}_straight_${animF}`;
        this._push(sp[sprName], e.x + 0.5, e.y + 0.5, 1.0, 1.0, rot, dim, dim, dim, 1);
      }

      // Bottleneck highlight on stalled belts!
      if (this.bottleneckMode && def.isBelt) {
        const tidx = world.idx(e.x, e.y);
        const l0 = world.tileLine0[tidx];
        const l1 = world.tileLine1[tidx];
        const stalled = (l0 !== -1 && world.lines[l0].stalled) || (l1 !== -1 && world.lines[l1].stalled);
        if (stalled) {
          const pulse = 0.35 + 0.2 * Math.sin(world.tick * 0.15);
          this._push(white, e.x + 0.5, e.y + 0.5, 0.96, 0.96, 0, 1.0, 0.22, 0.12, pulse);
        }
      }
    }

    // 3. Belt Items — O(items + segments) sequential scan per TransportLine!
    const itemSize = 0.36;
    const itemSprites = [null];
    for (let id = 1; id <= 17; id++) itemSprites.push(sp[`item_${id}`]);

    const lines = world.lines;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const count = line.count;
      if (count === 0) continue;
      const segs = line.segs;
      let sIdx = segs.length - 1;
      const head = line.head;
      const mask = line.mask;
      const posArr = line.pos;
      const typeArr = line.type;

      for (let i = 0; i < count; i++) {
        const pi = (head + i) & mask;
        const p = posArr[pi];
        while (sIdx > 0 && p < segs[sIdx].startPos) sIdx--;
        const seg = segs[sIdx];
        if (seg.hidden) continue;

        const t = (p - seg.startPos) / seg.len;
        let wx, wy;
        if (seg.isCurve) {
          const ang = seg.a0 + seg.da * t;
          wx = seg.cx + seg.r * Math.cos(ang);
          wy = seg.cy + seg.r * Math.sin(ang);
        } else {
          wx = seg.x0 + seg.dx * t;
          wy = seg.y0 + seg.dy * t;
        }

        if (wx < minX - 0.5 || wx > maxX + 1.5 || wy < minY - 0.5 || wy > maxY + 1.5) continue;
        this._push(itemSprites[typeArr[pi]], wx, wy, itemSize, itemSize, 0, 1, 1, 1, 1);
      }
    }

    // 4. Machines, Chests, Poles, Rocket Silo
    const pulseAnim = 0.65 + 0.35 * Math.sin(world.tick * 0.14);
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.x + e.w < minX || e.x > maxX + 1 || e.y + e.h < minY || e.y > maxY + 1) continue;
      const def = BUILDINGS[e.type];
      if (def.isBelt || def.isSplitter || def.isInserter) continue;

      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      const rot = def.rotatable ? e.dir * HALF_PI : 0;
      const tint = this.bottleneckMode ? 0.85 : 1.0;

      this._push(sp[e.type], cx, cy, e.w, e.h, rot, tint, tint, tint, 1);

      // Animated working details
      const active = e.status === STATUS_WORKING || e.status === STATUS_LOW_POWER;
      if (e.type === ENT_MINER) {
        const spin = active ? (world.tick * 0.18 + e.id) : e.id;
        this._push(sp.miner_drill, cx, cy, 0.95, 0.95, spin, tint, tint, tint, 1);
      } else if (e.type === ENT_FURNACE) {
        if (active) {
          this._push(sp.furnace_glow, cx, cy + 0.22, 1.45, 0.95, 0, 1, 0.85, 0.55, 0.72 * pulseAnim);
        }
        if (e.recipeId >= 0) {
          const outItem = RECIPES[e.recipeId].outputs[0][0];
          this._push(itemSprites[outItem], cx, cy - 0.18, 0.62, 0.62, 0, 1, 1, 1, 0.92);
        }
      } else if (e.type === ENT_ASSEMBLER) {
        const spin = active ? (world.tick * 0.12 + e.id) : 0;
        this._push(sp.gear_spin, cx - 0.42, cy - 0.32, 0.72, 0.72, spin, 0.9, 0.95, 1, 0.85);
        this._push(sp.gear_spin, cx + 0.42, cy + 0.32, 0.62, 0.62, -spin * 1.2, 0.9, 0.95, 1, 0.85);
        if (e.recipeId >= 0) {
          const outItem = RECIPES[e.recipeId].outputs[0][0];
          // Crisp badge backdrop + output item icon
          this._push(sp.glow, cx, cy, 1.35, 1.35, 0, 0.08, 0.12, 0.18, 0.75);
          this._push(itemSprites[outItem], cx, cy, 0.95, 0.95, 0, 1, 1, 1, 1);
        }
      } else if (e.type === ENT_GENERATOR || e.type === ENT_TURBINE) {
        if (active) {
          this._push(sp.glow, cx, cy, e.w * 0.9, e.h * 0.9, 0, 1.0, 0.65, 0.25, 0.25 * pulseAnim);
        }
      } else if (e.type === ENT_LAB) {
        if (active) {
          this._push(sp.glow, cx, cy, 2.3, 2.3, 0, 0.35, 0.88, 1.0, 0.48 * pulseAnim);
        }
      } else if (e.type === ENT_SILO) {
        // Draw rocket emerging from the silo pit based on rocketParts (0..50) or launch animation!
        const isLaunching = world.launchAnimTick > 0 && world.launchSiloId === e.id;
        if (isLaunching) {
          const elapsed = 360 - world.launchAnimTick; // 0 -> 360
          const lift = elapsed > 60 ? Math.pow((elapsed - 60) / 36, 2.1) : 0;
          const ry = cy - 0.5 - lift;
          // Engine flame & smoke
          const flameH = 1.6 + Math.sin(world.tick * 0.9) * 0.45;
          this._push(sp.glow, cx, ry + 1.8, 3.8, 3.8, 0, 1.0, 0.65, 0.2, 0.85);
          this._push(sp.glow, cx, ry + 2.2, 2.2, flameH * 1.4, 0, 1.0, 0.92, 0.65, 0.95);
          // Smoke clouds billowing from silo pad
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + world.tick * 0.03;
            const spread = 0.6 + ((elapsed + k * 25) % 90) * 0.04;
            const alpha = Math.max(0, 0.65 - spread * 0.14);
            this._push(sp.glow, cx + Math.cos(ang) * spread, cy + Math.sin(ang) * spread * 0.7, 2.4, 2.4, 0, 0.85, 0.88, 0.92, alpha);
          }
          this._push(sp.rocket, cx, ry, 2.2, 3.3, 0, 1, 1, 1, 1);
        } else if (e.rocketParts > 0) {
          const frac = e.rocketParts / ROCKET_PARTS_REQUIRED;
          const scale = 0.45 + 0.55 * frac;
          this._push(sp.rocket, cx, cy - 0.1 - frac * 0.4, 2.0 * scale, 3.0 * scale, 0, 1, 1, 1, 0.6 + 0.4 * frac);
        }
      }

      // Status indicators & Bottleneck Overlay highlights on every machine
      if (def.isMachine && e.type !== ENT_LANDING_POD) {
        const st = e.status;
        if (this.bottleneckMode) {
          let r = 0.2, g = 0.85, b = 0.45, a = 0.25;
          if (st === STATUS_NO_INPUT || st === STATUS_NO_FUEL) { r = 1.0; g = 0.22; b = 0.22; a = 0.55; }
          else if (st === STATUS_OUTPUT_FULL) { r = 0.88; g = 0.30; b = 1.0; a = 0.55; }
          else if (st === STATUS_NO_POWER || st === STATUS_LOW_POWER) { r = 1.0; g = 0.78; b = 0.15; a = 0.58; }
          else if (st === STATUS_NO_RECIPE) { r = 0.30; g = 0.68; b = 1.0; a = 0.45; }
          else if (st === STATUS_NO_ORE) { r = 0.6; g = 0.6; b = 0.65; a = 0.45; }
          this._push(white, cx, cy, e.w - 0.08, e.h - 0.08, 0, r, g, b, a);
          this._push(sp.ring, cx, cy, e.w, e.h, 0, r, g, b, Math.min(1, a + 0.35));
        }

        // Corner status indicator light (always visible when zoomed in enough)
        if (this.zoom >= 14) {
          let lr = 0.22, lg = 0.88, lb = 0.52;
          if (st === STATUS_NO_POWER || st === STATUS_NO_INPUT || st === STATUS_NO_FUEL) { lr = 1.0; lg = 0.28; lb = 0.32; }
          else if (st === STATUS_LOW_POWER) { lr = 1.0; lg = 0.76; lb = 0.22; }
          else if (st === STATUS_OUTPUT_FULL) { lr = 0.85; lg = 0.40; lb = 1.0; }
          else if (st === STATUS_NO_RECIPE) { lr = 0.32; lg = 0.66; lb = 1.0; }
          else if (st === STATUS_NO_ORE) { lr = 0.6; lg = 0.64; lb = 0.7; }
          this._push(sp.glow, e.x + e.w - 0.28, e.y + 0.28, 0.42, 0.42, 0, lr, lg, lb, 0.95);
        }

        // Floating problem glyph on stopped machines
        if (st !== STATUS_WORKING && (this.zoom >= 18 || this.bottleneckMode)) {
          const blink = 0.72 + 0.28 * Math.sin(world.tick * 0.16);
          let icon = null;
          if (st === STATUS_NO_POWER || st === STATUS_LOW_POWER) icon = sp.status_power;
          else if (st === STATUS_NO_INPUT) icon = sp.status_input;
          else if (st === STATUS_OUTPUT_FULL) icon = sp.status_output;
          else if (st === STATUS_NO_RECIPE) icon = sp.status_question;
          else if (st === STATUS_NO_FUEL) icon = sp.status_fuel;
          if (icon) {
            const s = Math.min(0.88, Math.max(0.58, e.w * 0.35));
            this._push(icon, cx, cy - e.h * 0.15, s, s, 0, 1, 1, 1, blink);
          }
        }
      }
    }

    // 5. Inserters (Base + Swinging Arm + Carried Item!)
    const inserters = world.inserters;
    for (let i = 0; i < inserters.length; i++) {
      const ins = inserters[i];
      if (ins.x < minX - 1 || ins.x > maxX + 1 || ins.y < minY - 1 || ins.y > maxY + 1) continue;
      const def = BUILDINGS[ins.type];
      const prefix = ins.type === ENT_FAST_INSERTER ? 'ins2' : 'ins1';
      const cx = ins.x + 0.5;
      const cy = ins.y + 0.5;

      this._push(sp[`${prefix}_base`], cx, cy, 0.9, 0.9, 0, dim, dim, dim, 1);

      // Compute smooth swing angle from pickup side (dir + 2) to drop side (dir)
      const halfSwing = (def.swingTicks >> 1) * WORK_SCALE;
      const frac = halfSwing > 0 ? (ins.armProgress / halfSwing) : 0;
      const pickupAngle = ((ins.dir + 2) & 3) * HALF_PI;
      const armRot = pickupAngle + frac * Math.PI;

      // Arm quad pivot offset: arm sprite extends from center (0, 0) toward -Y by ~0.55 tiles
      const ax = cx + Math.sin(armRot) * 0.35;
      const ay = cy - Math.cos(armRot) * 0.35;
      this._push(sp[`${prefix}_arm`], ax, ay, 0.85, 0.85, armRot, 1, 1, 1, 1);

      // Held item in claw
      if (ins.heldItem > 0) {
        const hx = cx + Math.sin(armRot) * 0.68;
        const hy = cy - Math.cos(armRot) * 0.68;
        this._push(itemSprites[ins.heldItem], hx, hy, 0.38, 0.38, 0, 1, 1, 1, 1);
      }

      if (ins.status === STATUS_NO_POWER && (this.zoom >= 22 || this.bottleneckMode)) {
        this._push(sp.status_power, cx, cy, 0.52, 0.52, 0, 1, 1, 1, 0.85);
      }
    }

    // 6. Power Wires (rendered cleanly as thin rotated quads in the SAME WebGL batch!)
    if (this.zoom >= 10) {
      const wireThick = Math.max(0.035, 1.4 / this.zoom);
      for (let i = 0; i < world.powerWires.length; i++) {
        const w = world.powerWires[i];
        const minWx = Math.min(w.x1, w.x2);
        const maxWx = Math.max(w.x1, w.x2);
        const minWy = Math.min(w.y1, w.y2);
        const maxWy = Math.max(w.y1, w.y2);
        if (maxWx < minX || minWx > maxX + 1 || maxWy < minY || minWy > maxY + 1) continue;
        const dx = w.x2 - w.x1;
        const dy = w.y2 - w.y1;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const net = world.powerNets[w.netId];
        const low = net && net.demandKW > 0 && net.satisfaction < 0.95;
        if (low) {
          this._push(white, (w.x1 + w.x2) * 0.5, (w.y1 + w.y2) * 0.5, dist, wireThick * 1.4, ang, 1.0, 0.72, 0.15, 0.85);
        } else {
          this._push(white, (w.x1 + w.x2) * 0.5, (w.y1 + w.y2) * 0.5, dist, wireThick, ang, 0.84, 0.56, 0.30, 0.62);
        }
      }
    }

    // Flush WebGL2 or Canvas2D fallback!
    if (this.gl) {
      this._flushWebGL(camX, camY);
    } else if (this.fallback2d) {
      this._flushFallback2D(camX, camY);
    }

    // 7. Render 2D Interactive Overlay (ghosts, blueprint, selection marquee, hover highlight, underground preview)
    this._renderOverlay2D(world, editorState, camX, camY);

    // 8. Update Minimap (throttled to ~10 Hz so zero cost)
    if (this.minimapCtx && (world.tick !== this._minimapTick && (world.tick % 6 === 0 || this._minimapTick < 0))) {
      this._minimapTick = world.tick;
      this._renderMinimap(world);
    }
  }

  _flushWebGL(camX, camY) {
    const gl = this.gl;
    gl.clearColor(0.11, 0.13, 0.15, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.instCount === 0) return;

    gl.useProgram(this.prog);
    gl.uniform2f(this.uCam, camX, camY);
    gl.uniform2f(this.uScale, (2.0 * this.zoom) / this.viewW, (2.0 * this.zoom) / this.viewH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.uTex, 0);

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instData.subarray(0, this.instCount * FLOATS_PER_INST));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.instCount);
    gl.bindVertexArray(null);
  }

  _flushFallback2D(camX, camY) {
    const ctx = this.fallback2d;
    const pw = this.glCanvas.width;
    const ph = this.glCanvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, pw, ph);
    const scale = this.zoom * this.dpr;
    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const d = this.instData;
    const atlasCanvas = this.atlas.canvas;
    const as = atlasCanvas.width;

    for (let i = 0; i < this.instCount; i++) {
      const o = i * FLOATS_PER_INST;
      const sx = (d[o] - camX) * scale + hw;
      const sy = (d[o + 1] - camY) * scale + hh;
      const sw = d[o + 2] * scale;
      const sh = d[o + 3] * scale;
      const rot = d[o + 4];
      const ux = d[o + 5] * as;
      const uy = d[o + 6] * as;
      const uw = (d[o + 7] - d[o + 5]) * as;
      const uh = (d[o + 8] - d[o + 6]) * as;
      ctx.save();
      ctx.globalAlpha = d[o + 12];
      ctx.translate(sx, sy);
      if (rot !== 0) ctx.rotate(rot);
      ctx.drawImage(atlasCanvas, ux, uy, uw, uh, -sw * 0.5, -sh * 0.5, sw, sh);
      ctx.restore();
    }
  }

  _renderOverlay2D(world, ed, camX, camY) {
    const ctx = this.overlayCtx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    if (!ed) return;

    const toS = (wx, wy) => ({
      x: (wx - camX) * this.zoom + this.viewW * 0.5,
      y: (wy - camY) * this.zoom + this.viewH * 0.5,
    });
    const z = this.zoom;

    // 1. Selected / Hovered entity highlight outline
    const drawEntOutline = (ent, color, lineW = 2) => {
      const p = toS(ent.x, ent.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      ctx.strokeRect(p.x + 1, p.y + 1, ent.w * z - 2, ent.h * z - 2);
      // If underground belt is paired, draw dashed tunnel line to its partner!
      const def = BUILDINGS[ent.type];
      if (def.isUG) {
        const pid = world.ugPair.get(ent.id);
        if (pid != null) {
          const partner = world.entities.get(pid);
          if (partner) {
            const p1 = toS(ent.x + 0.5, ent.y + 0.5);
            const p2 = toS(partner.x + 0.5, partner.y + 0.5);
            ctx.save();
            ctx.strokeStyle = '#ffda59';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };

    if (ed.selectedEntId !== -1) {
      const sel = world.entities.get(ed.selectedEntId);
      if (sel) drawEntOutline(sel, '#4fd1ff', 2.5);
    }
    if (ed.hoverTile) {
      const hEnt = world.getEntityAt(ed.hoverTile.x, ed.hoverTile.y);
      if (hEnt && hEnt.id !== ed.selectedEntId) {
        drawEntOutline(hEnt, 'rgba(255,255,255,0.55)', 1.5);
      }
    }

    // 2. Placement Ghost (single building)
    if (ed.tool && ed.hoverTile && !ed.blueprint && !ed.copyBox) {
      const tx = ed.hoverTile.x;
      const ty = ed.hoverTile.y;
      const type = ed.tool;
      const dir = ed.dir;
      const def = BUILDINGS[type];
      const fp = getFootprint(type, dir);
      const valid = world.canPlace(type, tx, ty, dir);
      const p = toS(tx, ty);

      // Power pole supply preview + prospective wires
      if (def.isPole) {
        const rad = def.supplyRadius;
        const spArea = toS(tx - rad, ty - rad);
        ctx.fillStyle = 'rgba(70, 170, 255, 0.14)';
        ctx.strokeStyle = 'rgba(95, 195, 255, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(spArea.x, spArea.y, (fp.w + rad * 2) * z, (fp.h + rad * 2) * z);
        ctx.strokeRect(spArea.x, spArea.y, (fp.w + rad * 2) * z, (fp.h + rad * 2) * z);
        // Preview wires to nearby poles
        const cx = tx + fp.w * 0.5;
        const cy = ty + fp.h * 0.5;
        const pCenter = toS(cx, cy);
        ctx.strokeStyle = 'rgba(255, 210, 110, 0.8)';
        ctx.setLineDash([4, 4]);
        for (const pole of world.poles) {
          const pcx = pole.x + pole.w * 0.5;
          const pcy = pole.y + pole.h * 0.5;
          const reach = Math.max(def.wireReach, BUILDINGS[pole.type].wireReach);
          if ((pcx - cx) ** 2 + (pcy - cy) ** 2 <= reach * reach) {
            const p2 = toS(pcx, pcy);
            ctx.beginPath(); ctx.moveTo(pCenter.x, pCenter.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }

      // Underground belt dashed tunnel pairing preview!
      if (def.isUG) {
        const isOut = def.ugDir === 'out';
        const dx = DX[dir] * (isOut ? -1 : 1);
        const dy = DY[dir] * (isOut ? -1 : 1);
        const wantType = isOut
          ? (type === ENT_UG_OUT ? ENT_UG_IN : ENT_FAST_UG_IN)
          : (type === ENT_UG_IN ? ENT_UG_OUT : ENT_FAST_UG_OUT);
        const maxD = def.maxGap + 1;
        for (let d = 1; d <= maxD; d++) {
          const nx = tx + dx * d;
          const ny = ty + dy * d;
          const other = world.getEntityAt(nx, ny);
          if (other && other.type === wantType && other.dir === dir) {
            const p1 = toS(tx + 0.5, ty + 0.5);
            const p2 = toS(nx + 0.5, ny + 0.5);
            ctx.save();
            ctx.strokeStyle = '#ffda59';
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 5]);
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            ctx.restore();
            break;
          }
        }
      }

      // Ghost footprint box
      ctx.fillStyle = valid ? 'rgba(65, 225, 130, 0.25)' : 'rgba(255, 75, 85, 0.32)';
      ctx.strokeStyle = valid ? '#45e68b' : '#ff525c';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x, p.y, fp.w * z, fp.h * z);
      ctx.strokeRect(p.x, p.y, fp.w * z, fp.h * z);

      // Draw crisp ghost sprite
      const sprKey = def.isSplitter
        ? (def.speed > 8 ? 'belt2_splitter' : 'belt1_splitter')
        : def.isUG
          ? `${def.speed > 8 ? 'belt2' : 'belt1'}_ug_${def.ugDir}`
          : def.isBelt
            ? `${def.speed > 8 ? 'belt2' : 'belt1'}_straight_0`
            : def.isInserter
              ? `${type === ENT_FAST_INSERTER ? 'ins2' : 'ins1'}_base`
              : type;
      const gsp = this.sprites[sprKey];
      if (gsp) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.translate(p.x + fp.w * z * 0.5, p.y + fp.h * z * 0.5);
        if (def.rotatable) ctx.rotate(dir * Math.PI * 0.5);
        const dw = (def.isSplitter ? 2 : fp.w) * z;
        const dh = (def.isSplitter ? 1 : fp.h) * z;
        ctx.drawImage(this.atlas.canvas, gsp.x, gsp.y, gsp.w, gsp.h, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }

      // Direction arrow for rotatable buildings (extra clear for inserters & miners!)
      if (def.rotatable) {
        const cx = p.x + fp.w * z * 0.5;
        const cy = p.y + fp.h * z * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(dir * Math.PI * 0.5);
        ctx.fillStyle = '#ffe052';
        ctx.strokeStyle = '#14171c';
        ctx.lineWidth = 1.5;
        const sz = Math.max(6, z * 0.28);
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.15);
        ctx.lineTo(sz * 0.75, sz * 0.35);
        ctx.lineTo(-sz * 0.75, sz * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inserter pickup/drop markers
        if (def.isInserter) {
          ctx.fillStyle = '#4ad4ff';
          ctx.beginPath(); ctx.arc(0, z, Math.max(3, z * 0.14), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#45e68b';
          ctx.beginPath(); ctx.arc(0, -z, Math.max(3, z * 0.14), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    // 3. Blueprint Stamp Preview
    if (ed.blueprint && ed.hoverTile) {
      const ox = ed.hoverTile.x;
      const oy = ed.hoverTile.y;
      for (const item of ed.blueprint.items) {
        const tx = ox + item.rx;
        const ty = oy + item.ry;
        const fp = getFootprint(item.type, item.dir);
        const valid = world.canPlace(item.type, tx, ty, item.dir);
        const p = toS(tx, ty);
        ctx.fillStyle = valid ? 'rgba(72, 185, 255, 0.32)' : 'rgba(255, 75, 85, 0.38)';
        ctx.strokeStyle = valid ? '#6ad4ff' : '#ff525c';
        ctx.lineWidth = 1.5;
        ctx.fillRect(p.x, p.y, fp.w * z, fp.h * z);
        ctx.strokeRect(p.x, p.y, fp.w * z, fp.h * z);
      }
      // Bounding frame
      const bp = toS(ox, oy);
      ctx.strokeStyle = '#8ce0ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(bp.x, bp.y, ed.blueprint.w * z, ed.blueprint.h * z);
      ctx.setLineDash([]);
    }

    // 4. Copy / Cut Selection Marquee Box
    if (ed.copyBox) {
      const x0 = Math.min(ed.copyBox.x0, ed.copyBox.x1);
      const y0 = Math.min(ed.copyBox.y0, ed.copyBox.y1);
      const x1 = Math.max(ed.copyBox.x0, ed.copyBox.x1) + 1;
      const y1 = Math.max(ed.copyBox.y0, ed.copyBox.y1) + 1;
      const p = toS(x0, y0);
      ctx.fillStyle = ed.copyMode === 'cut' ? 'rgba(255, 110, 80, 0.2)' : 'rgba(80, 195, 255, 0.2)';
      ctx.strokeStyle = ed.copyMode === 'cut' ? '#ff7c5c' : '#66d4ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(p.x, p.y, (x1 - x0) * z, (y1 - y0) * z);
      ctx.strokeRect(p.x, p.y, (x1 - x0) * z, (y1 - y0) * z);
      ctx.setLineDash([]);
    }
  }

  _renderMinimap(world) {
    const ctx = this.minimapCtx;
    const cw = this.minimapCanvas.width;
    const ch = this.minimapCanvas.height;

    if (!this._minimapBase || this._minimapBase.width !== world.w) {
      const off = document.createElement('canvas');
      off.width = world.w;
      off.height = world.h;
      const octx = off.getContext('2d');
      const img = octx.createImageData(world.w, world.h);
      const d = img.data;
      for (let i = 0; i < world.size; i++) {
        const ore = world.ore[i];
        let r = 34, g = 40, b = 46;
        if (ore === 1) { r = 95; g = 142; b = 180; }
        else if (ore === 2) { r = 212; g = 112; b = 55; }
        else if (ore === 3) { r = 20; g = 22; b = 26; }
        else if (ore === 4) { r = 176; g = 158; b = 125; }
        const p = i * 4;
        d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      this._minimapBase = off;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this._minimapBase, 0, 0, cw, ch);

    const sx = cw / world.w;
    const sy = ch / world.h;

    for (let i = 0; i < world.entityList.length; i++) {
      const e = world.entityList[i];
      const def = BUILDINGS[e.type];
      if (this.bottleneckMode && def.isMachine && e.type !== ENT_LANDING_POD) {
        if (e.status === STATUS_NO_INPUT || e.status === STATUS_NO_FUEL) ctx.fillStyle = '#ff3838';
        else if (e.status === STATUS_OUTPUT_FULL) ctx.fillStyle = '#e066ff';
        else if (e.status === STATUS_NO_POWER || e.status === STATUS_LOW_POWER) ctx.fillStyle = '#ffd033';
        else ctx.fillStyle = '#3ad97b';
      } else if (def.isBelt || def.isSplitter) {
        ctx.fillStyle = def.speed > 8 ? '#e05040' : '#d6a438';
      } else if (def.isPole) {
        ctx.fillStyle = '#6ad4ff';
      } else if (e.type === ENT_SILO) {
        ctx.fillStyle = '#ffffff';
      } else if (def.isMachine) {
        ctx.fillStyle = '#6da4d9';
      } else {
        ctx.fillStyle = '#9ea8b4';
      }
      ctx.fillRect(e.x * sx, e.y * sy, Math.max(1.2, e.w * sx), Math.max(1.2, e.h * sy));
    }

    // Camera viewport rectangle
    const halfW = (this.viewW * 0.5) / this.zoom;
    const halfH = (this.viewH * 0.5) / this.zoom;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      (this.camX - halfW) * sx,
      (this.camY - halfH) * sy,
      (halfW * 2) * sx,
      (halfH * 2) * sy
    );
  }
}

// ===== audio.js =====
// Procedural WebAudio sound effects (zero external audio files).
// Unlocked cleanly on first user pointer/keyboard gesture, with mute toggle.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.dragPitchStep = 0;
    this.lastDragTime = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, freqEnd, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  playBeltPlace() {
    this.unlock();
    const now = performance.now();
    if (now - this.lastDragTime < 220) {
      this.dragPitchStep = Math.min(12, this.dragPitchStep + 1);
    } else {
      this.dragPitchStep = 0;
    }
    this.lastDragTime = now;
    const base = 340 * Math.pow(1.045, this.dragPitchStep);
    this._tone(base, base * 0.72, 0.055, 'triangle', 0.065);
  }

  playPlaceHeavy() {
    this.unlock();
    this._tone(150, 58, 0.11, 'sawtooth', 0.07);
    this._tone(310, 180, 0.06, 'triangle', 0.045, 0.01);
  }

  playDelete() {
    this.unlock();
    this._tone(240, 110, 0.075, 'square', 0.045);
  }

  playRotate() {
    this.unlock();
    this._tone(520, 680, 0.04, 'sine', 0.05);
  }

  playPipette() {
    this.unlock();
    this._tone(660, 880, 0.055, 'sine', 0.055);
  }

  playBlueprint() {
    this.unlock();
    this._tone(420, 630, 0.09, 'triangle', 0.065);
    this._tone(630, 920, 0.11, 'sine', 0.05, 0.04);
  }

  playError() {
    this.unlock();
    this._tone(160, 120, 0.12, 'sawtooth', 0.055);
  }

  playTechComplete() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._tone(f, f, 0.28, 'triangle', 0.075, i * 0.085);
    });
  }

  playRocketLaunch() {
    this.unlock();
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    // Synthesized rocket roar using filtered noise buffer
    const dur = 3.6;
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const t0 = this.ctx.currentTime;
    filter.frequency.setValueAtTime(140, t0);
    filter.frequency.exponentialRampToValueAtTime(900, t0 + 1.4);
    filter.frequency.exponentialRampToValueAtTime(220, t0 + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.2, t0 + 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);

    // Heroic brass-like fanfare chord
    [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
      this._tone(f, f, 1.4, 'triangle', 0.06, 0.5 + i * 0.12);
    });
  }
}

// ===== editor.js =====
// Interactive Factory Editor & Input Controller:
// - Smart belt drag-to-build (auto-orient & auto-curve + Shift axis lock)
// - Rotation (R / Shift+R) for ghost, placed building, and whole blueprints
// - Pipette / Eyedropper (Q)
// - Area Copy/Cut/Paste Blueprints (Ctrl+C / Ctrl+X / Ctrl+V)
// - Batched Undo / Redo (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z)
// - Smooth WASD/Arrow pan, Space/Middle/Empty-left drag pan, wheel zoom to cursor



class FactoryEditor {
  constructor(world, renderer, sound, callbacks = {}) {
    this.world = world;
    this.renderer = renderer;
    this.sound = sound;
    this.cb = callbacks; // { onSelect, onToolChange, onToast, onToggleBottleneck, onToggleTech, onUndoRedoChange }

    // Current cursor tool state
    this.tool = null;           // building type string or null (inspect/pan mode)
    this.dir = 1;               // default East
    this.toolRecipeId = -1;     // remembered recipe when pipetting an assembler
    this.selectedEntId = -1;
    this.hoverTile = null;

    // Blueprint / Copy-Cut state
    this.copyMode = null;       // null | 'copy' | 'cut'
    this.copyBox = null;        // { x0, y0, x1, y1 }
    this.clipboard = null;      // { w, h, items: [{ rx, ry, type, dir, recipeId }] }
    this.blueprint = null;      // active blueprint attached to cursor
    this.savedBlueprints = [null, null, null];

    // Undo / Redo history
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 100;
    this._activeBatch = null;

    // Pointer drag states
    this.keys = new Set();
    this.isPanning = false;
    this.panStartMouse = null;
    this.panStartCam = null;
    this.panMoved = false;

    this.isBuilding = false;
    this.isErasing = false;
    this.lastDragTile = null;
    this.dragAnchorTile = null;
    this.dragAxisLock = null; // null | 'x' | 'y'
    this.lastPlacedBeltId = -1;

    this.minimapDragging = false;

    this._bindEvents();
  }

  setWorld(newWorld) {
    this.world = newWorld;
    this.selectedEntId = -1;
    this.undoStack = [];
    this.redoStack = [];
    this._activeBatch = null;
    this._notifyUndoRedo();
    if (this.cb.onSelect) this.cb.onSelect(null);
  }

  selectTool(type, dir = null, recipeId = -1) {
    if (type && !this.world.isTechUnlocked(BUILDINGS[type]?.tech)) {
      this.sound.playError();
      this._toast('아직 연구로 해금되지 않은 건물입니다.');
      return;
    }
    this.tool = type;
    if (dir !== null) this.dir = dir & 3;
    this.toolRecipeId = recipeId;
    this.blueprint = null;
    this.copyMode = null;
    this.copyBox = null;
    if (this.cb.onToolChange) this.cb.onToolChange(this.tool);
  }

  clearCursor() {
    this.tool = null;
    this.blueprint = null;
    this.copyMode = null;
    this.copyBox = null;
    this.toolRecipeId = -1;
    if (this.cb.onToolChange) this.cb.onToolChange(null);
  }

  startCopyMode(mode = 'copy') {
    this.tool = null;
    this.blueprint = null;
    this.copyMode = mode;
    this.copyBox = null;
    if (this.cb.onToolChange) this.cb.onToolChange(null);
    this._toast(mode === 'cut' ? '잘라낼 영역을 드래그하세요 (Esc 취소)' : '복사할 영역을 드래그하세요 (Esc 취소)');
  }

  equipClipboard() {
    if (!this.clipboard || this.clipboard.items.length === 0) {
      this._toast('복사된 블루프린트가 없습니다 (Ctrl+C로 영역 복사)');
      return;
    }
    this.tool = null;
    this.copyMode = null;
    this.copyBox = null;
    this.blueprint = this._cloneBlueprint(this.clipboard);
    if (this.cb.onToolChange) this.cb.onToolChange(null);
  }

  saveBlueprintSlot(slotIdx) {
    const bp = this.blueprint || this.clipboard;
    if (!bp || bp.items.length === 0) {
      this._toast('먼저 Ctrl+C로 영역을 복사하세요.');
      return;
    }
    this.savedBlueprints[slotIdx] = this._cloneBlueprint(bp);
    this._toast(`블루프린트 슬롯 ${slotIdx + 1} 저장 (${bp.items.length}개 건물)`);
  }

  loadBlueprintSlot(slotIdx) {
    const bp = this.savedBlueprints[slotIdx];
    if (!bp) {
      this._toast(`블루프린트 슬롯 ${slotIdx + 1}이 비어 있습니다.`);
      return;
    }
    this.tool = null;
    this.copyMode = null;
    this.copyBox = null;
    this.blueprint = this._cloneBlueprint(bp);
    if (this.cb.onToolChange) this.cb.onToolChange(null);
  }

  _cloneBlueprint(bp) {
    return {
      w: bp.w,
      h: bp.h,
      items: bp.items.map(it => ({ ...it })),
    };
  }

  rotateBlueprint(delta = 1) {
    if (!this.blueprint) return;
    const steps = ((delta % 4) + 4) % 4;
    for (let s = 0; s < steps; s++) {
      const oldW = this.blueprint.w;
      const oldH = this.blueprint.h;
      const nextItems = this.blueprint.items.map(it => {
        const def = BUILDINGS[it.type];
        const fp = getFootprint(it.type, it.dir);
        const newDir = def.rotatable ? ((it.dir + 1) & 3) : 0;
        // 90 deg clockwise rotation in (+X right, +Y down) space:
        // Tile rectangle [rx .. rx+fp.w-1] x [ry .. ry+fp.h-1] inside [0..oldW-1] x [0..oldH-1]
        // maps to newX = oldH - (ry + fp.h), newY = rx
        const nx = oldH - (it.ry + fp.h);
        const ny = it.rx;
        return { ...it, rx: nx, ry: ny, dir: newDir };
      });
      this.blueprint = { w: oldH, h: oldW, items: nextItems };
    }
    this.sound.playRotate();
  }

  // --- Undo / Redo Batch Engine ---
  _beginBatch() {
    if (!this._activeBatch) this._activeBatch = [];
  }

  _commitBatch() {
    if (this._activeBatch && this._activeBatch.length > 0) {
      this.undoStack.push(this._activeBatch);
      if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
      this.redoStack.length = 0;
      this._notifyUndoRedo();
    }
    this._activeBatch = null;
  }

  _notifyUndoRedo() {
    if (this.cb.onUndoRedoChange) {
      this.cb.onUndoRedoChange(this.undoStack.length > 0, this.redoStack.length > 0);
    }
  }

  _doPlace(type, x, y, dir, recipeId = -1) {
    const ent = this.world.placeEntity(type, x, y, dir, recipeId >= 0 ? { recipeId } : null);
    if (!ent) return null;
    if (this._activeBatch) {
      this._activeBatch.push({ op: 'place', x, y, type, dir: ent.dir, recipeId: ent.recipeId ?? -1 });
    }
    return ent;
  }

  _doRemove(ent) {
    if (!ent) return false;
    const snap = {
      op: 'remove',
      x: ent.x,
      y: ent.y,
      type: ent.type,
      dir: ent.dir,
      recipeId: ent.recipeId != null ? ent.recipeId : -1,
    };
    const removed = this.world.removeEntity(ent.id);
    if (!removed) return false;
    if (this.selectedEntId === ent.id) {
      this.selectedEntId = -1;
      if (this.cb.onSelect) this.cb.onSelect(null);
    }
    if (this._activeBatch) this._activeBatch.push(snap);
    return true;
  }

  _doRotate(ent, delta = 1) {
    if (!ent) return false;
    const oldDir = ent.dir;
    if (!this.world.rotateEntity(ent.id, delta)) return false;
    if (this._activeBatch) {
      this._activeBatch.push({ op: 'rotate', x: ent.x, y: ent.y, oldDir, newDir: ent.dir });
    }
    return true;
  }

  setEntityRecipe(ent, recipeId) {
    if (!ent) return;
    const oldRecipe = ent.recipeId;
    if (oldRecipe === recipeId) return;
    this._beginBatch();
    if (this.world.setRecipe(ent.id, recipeId)) {
      this._activeBatch.push({ op: 'recipe', x: ent.x, y: ent.y, oldRecipe, newRecipe: recipeId });
    }
    this._commitBatch();
    this.sound.playRotate();
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const batch = this.undoStack.pop();
    for (let i = batch.length - 1; i >= 0; i--) {
      const a = batch[i];
      if (a.op === 'place') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent && ent.type === a.type) this.world.removeEntity(ent.id);
      } else if (a.op === 'remove') {
        this.world.placeEntity(a.type, a.x, a.y, a.dir, a.recipeId >= 0 ? { recipeId: a.recipeId } : null);
      } else if (a.op === 'rotate') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.rotateEntity(ent.id, (a.oldDir - ent.dir + 4) & 3);
      } else if (a.op === 'recipe') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.setRecipe(ent.id, a.oldRecipe);
      }
    }
    ensureRebuilt(this.world);
    this.redoStack.push(batch);
    this.sound.playRotate();
    this._notifyUndoRedo();
    this._toast('실행 취소 (Undo)');
  }

  redo() {
    if (this.redoStack.length === 0) return;
    const batch = this.redoStack.pop();
    for (let i = 0; i < batch.length; i++) {
      const a = batch[i];
      if (a.op === 'place') {
        this.world.placeEntity(a.type, a.x, a.y, a.dir, a.recipeId >= 0 ? { recipeId: a.recipeId } : null);
      } else if (a.op === 'remove') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent && ent.type === a.type) this.world.removeEntity(ent.id);
      } else if (a.op === 'rotate') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.rotateEntity(ent.id, (a.newDir - ent.dir + 4) & 3);
      } else if (a.op === 'recipe') {
        const ent = this.world.getEntityAt(a.x, a.y);
        if (ent) this.world.setRecipe(ent.id, a.newRecipe);
      }
    }
    ensureRebuilt(this.world);
    this.undoStack.push(batch);
    this.sound.playRotate();
    this._notifyUndoRedo();
    this._toast('다시 실행 (Redo)');
  }

  _toast(msg) {
    if (this.cb.onToast) this.cb.onToast(msg);
  }

  // Called once per render frame for smooth WASD camera panning
  updateCamera(dtSec) {
    let vx = 0;
    let vy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) vy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) vy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) vx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) vx += 1;
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      const speed = (650 / this.renderer.zoom) * dtSec;
      this.renderer.camX = Math.max(0, Math.min(this.world.w, this.renderer.camX + (vx / len) * speed));
      this.renderer.camY = Math.max(0, Math.min(this.world.h, this.renderer.camY + (vy / len) * speed));
    }
  }

  jumpTo(wx, wy, targetZoom = null) {
    this.renderer.camX = Math.max(0, Math.min(this.world.w, wx));
    this.renderer.camY = Math.max(0, Math.min(this.world.h, wy));
    if (targetZoom !== null) this.renderer.zoom = targetZoom;
  }

  // --- Event Binding ---
  _bindEvents() {
    const canvas = this.renderer.overlayCanvas;

    const getTileFromEvent = (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const w = this.renderer.screenToWorld(sx, sy);
      return { x: Math.floor(w.x), y: Math.floor(w.y), sx, sy };
    };

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      const t = getTileFromEvent(e);
      this.hoverTile = { x: t.x, y: t.y };

      // Middle mouse OR Space+Left -> Pan
      if (e.button === 1 || (e.button === 0 && this.keys.has('Space'))) {
        this.isPanning = true;
        this.panStartMouse = { x: e.clientX, y: e.clientY };
        this.panStartCam = { x: this.renderer.camX, y: this.renderer.camY };
        this.panMoved = false;
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Right mouse -> Delete (or Shift+Right -> Copy recipe, or cancel active tool/blueprint!)
      if (e.button === 2) {
        if (this.copyMode || this.blueprint) {
          this.clearCursor();
          return;
        }
        const ent = this.world.getEntityAt(t.x, t.y);
        if (e.shiftKey && ent && ent.type === ENT_ASSEMBLER && ent.recipeId >= 0) {
          this.toolRecipeId = ent.recipeId;
          this.sound.playPipette();
          this._toast('조립기 레시피 복사됨 (Shift+좌클릭으로 붙여넣기)');
          return;
        }
        if (ent) {
          this.isErasing = true;
          this._beginBatch();
          if (this._doRemove(ent)) this.sound.playDelete();
          canvas.setPointerCapture(e.pointerId);
        } else if (this.tool) {
          // Right click on empty ground cancels active tool smoothly
          this.clearCursor();
        }
        return;
      }

      if (e.button !== 0) return;

      // Copy / Cut marquee start
      if (this.copyMode) {
        this.copyBox = { x0: t.x, y0: t.y, x1: t.x, y1: t.y };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Blueprint paste click!
      if (this.blueprint) {
        this._stampBlueprint(t.x, t.y);
        return;
      }

      // Shift+LeftClick on Assembler -> Paste copied recipe!
      if (e.shiftKey && this.toolRecipeId >= 0) {
        const ent = this.world.getEntityAt(t.x, t.y);
        if (ent && ent.type === ENT_ASSEMBLER) {
          this.setEntityRecipe(ent, this.toolRecipeId);
          this._toast('조립기 레시피 적용됨');
          return;
        }
      }

      // Active placement tool
      if (this.tool) {
        this.isBuilding = true;
        this.lastDragTile = { x: t.x, y: t.y };
        this.dragAnchorTile = { x: t.x, y: t.y };
        this.dragAxisLock = null;
        this.lastPlacedBeltId = -1;
        this._beginBatch();
        this._tryPlaceAt(t.x, t.y, true);
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // No tool active: Left click selects machine OR left-drag pans the camera!
      this.isPanning = true;
      this.panStartMouse = { x: e.clientX, y: e.clientY };
      this.panStartCam = { x: this.renderer.camX, y: this.renderer.camY };
      this.panMoved = false;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      const t = getTileFromEvent(e);
      this.hoverTile = { x: t.x, y: t.y };

      if (this.isPanning && this.panStartMouse) {
        const dx = e.clientX - this.panStartMouse.x;
        const dy = e.clientY - this.panStartMouse.y;
        if (Math.hypot(dx, dy) > 4) this.panMoved = true;
        this.renderer.camX = Math.max(0, Math.min(this.world.w, this.panStartCam.x - dx / this.renderer.zoom));
        this.renderer.camY = Math.max(0, Math.min(this.world.h, this.panStartCam.y - dy / this.renderer.zoom));
        return;
      }

      if (this.copyMode && this.copyBox) {
        this.copyBox.x1 = t.x;
        this.copyBox.y1 = t.y;
        return;
      }

      if (this.isErasing) {
        const ent = this.world.getEntityAt(t.x, t.y);
        if (ent && this._doRemove(ent)) {
          this.sound.playDelete();
        }
        return;
      }

      if (this.isBuilding && this.tool) {
        this._handleBuildDrag(t.x, t.y, e.shiftKey);
      }
    });

    const endPointer = (e) => {
      if (this.isPanning) {
        const wasClick = !this.panMoved && e.button === 0 && !this.tool && !this.copyMode && !this.blueprint;
        this.isPanning = false;
        this.panStartMouse = null;
        if (wasClick) {
          const t = getTileFromEvent(e);
          const ent = this.world.getEntityAt(t.x, t.y);
          this.selectedEntId = ent ? ent.id : -1;
          if (this.cb.onSelect) this.cb.onSelect(ent || null);
        }
      }

      if (this.copyMode && this.copyBox) {
        this._finishCopyBox();
      }

      if (this.isBuilding || this.isErasing) {
        this.isBuilding = false;
        this.isErasing = false;
        this.lastDragTile = null;
        this.dragAnchorTile = null;
        this.dragAxisLock = null;
        this.lastPlacedBeltId = -1;
        this._commitBatch();
      }
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    // Smooth Zoom to Cursor
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = this.renderer.screenToWorld(sx, sy);

      const factor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
      this.renderer.zoom = Math.max(5.5, Math.min(110, this.renderer.zoom * factor));

      const after = this.renderer.screenToWorld(sx, sy);
      this.renderer.camX = Math.max(0, Math.min(this.world.w, this.renderer.camX + (before.x - after.x)));
      this.renderer.camY = Math.max(0, Math.min(this.world.h, this.renderer.camY + (before.y - after.y)));
    }, { passive: false });

    // Minimap navigation
    if (this.renderer.minimapCanvas) {
      const mm = this.renderer.minimapCanvas;
      const jumpMM = (e) => {
        const rect = mm.getBoundingClientRect();
        const fx = (e.clientX - rect.left) / rect.width;
        const fy = (e.clientY - rect.top) / rect.height;
        this.jumpTo(fx * this.world.w, fy * this.world.h);
      };
      mm.addEventListener('pointerdown', (e) => {
        this.minimapDragging = true;
        jumpMM(e);
        mm.setPointerCapture(e.pointerId);
      });
      mm.addEventListener('pointermove', (e) => {
        if (this.minimapDragging) jumpMM(e);
      });
      mm.addEventListener('pointerup', () => { this.minimapDragging = false; });
    }

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);

      const mod = e.ctrlKey || e.metaKey;

      // Undo / Redo
      if (mod && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        this.undo();
        return;
      }
      if (mod && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) {
        e.preventDefault();
        this.redo();
        return;
      }

      // Copy / Cut / Paste Blueprints
      if (mod && e.code === 'KeyC') {
        e.preventDefault();
        this.startCopyMode('copy');
        return;
      }
      if (mod && e.code === 'KeyX') {
        e.preventDefault();
        this.startCopyMode('cut');
        return;
      }
      if (mod && e.code === 'KeyV') {
        e.preventDefault();
        this.equipClipboard();
        return;
      }

      if (mod) return;

      // Rotate (R / Shift+R)
      if (e.code === 'KeyR') {
        e.preventDefault();
        const delta = e.shiftKey ? -1 : 1;
        if (this.blueprint) {
          this.rotateBlueprint(delta);
        } else if (!this.tool && this.hoverTile) {
          const ent = this.world.getEntityAt(this.hoverTile.x, this.hoverTile.y);
          if (ent && BUILDINGS[ent.type].rotatable) {
            this._beginBatch();
            if (this._doRotate(ent, delta)) this.sound.playRotate();
            this._commitBatch();
          }
        } else {
          // If hovering an existing rotatable building of same/any type while holding a tool?
          // Rotate ghost direction (standard Factorio behavior!)
          this.dir = (this.dir + delta + 4) & 3;
          this.sound.playRotate();
        }
        return;
      }

      // Flip underground in/out (F)
      if (e.code === 'KeyF') {
        if (this.tool === ENT_UG_IN) this.selectTool(ENT_UG_OUT, this.dir);
        else if (this.tool === ENT_UG_OUT) this.selectTool(ENT_UG_IN, this.dir);
        else if (this.tool === ENT_FAST_UG_IN) this.selectTool(ENT_FAST_UG_OUT, this.dir);
        else if (this.tool === ENT_FAST_UG_OUT) this.selectTool(ENT_FAST_UG_IN, this.dir);
        this.sound.playRotate();
        return;
      }

      // Pipette / Eyedropper (Q)
      if (e.code === 'KeyQ') {
        e.preventDefault();
        if (this.tool || this.blueprint || this.copyMode) {
          this.clearCursor();
          return;
        }
        if (this.hoverTile) {
          const ent = this.world.getEntityAt(this.hoverTile.x, this.hoverTile.y);
          if (ent && ent.type !== ENT_LANDING_POD) {
            this.selectTool(ent.type, ent.dir, ent.recipeId != null ? ent.recipeId : -1);
            this.sound.playPipette();
            this._toast(`스포이드: ${BUILDINGS[ent.type].name}`);
          }
        }
        return;
      }

      // Escape: clear cursor / close selection
      if (e.code === 'Escape') {
        if (this.tool || this.blueprint || this.copyMode) {
          this.clearCursor();
        } else if (this.selectedEntId !== -1) {
          this.selectedEntId = -1;
          if (this.cb.onSelect) this.cb.onSelect(null);
        }
        return;
      }

      // Bottleneck Overlay toggle (B)
      if (e.code === 'KeyB') {
        if (this.cb.onToggleBottleneck) this.cb.onToggleBottleneck();
        return;
      }

      // Tech tree toggle (T)
      if (e.code === 'KeyT') {
        if (this.cb.onToggleTech) this.cb.onToggleTech();
        return;
      }

      // Power grid overlay toggle (P)
      if (e.code === 'KeyP') {
        this.renderer.showPowerGrid = !this.renderer.showPowerGrid;
        this._toast(this.renderer.showPowerGrid ? '전력망 범위 표시 켜짐' : '전력망 범위 표시 꺼짐');
        return;
      }

      // Number hotkeys 1..9, 0
      if (e.key >= '0' && e.key <= '9') {
        for (const def of Object.values(BUILDINGS)) {
          if (def.hotkey === e.key) {
            this.selectTool(def.type);
            break;
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _tryPlaceAt(tx, ty, isFirstClick = false) {
    const type = this.tool;
    const def = BUILDINGS[type];
    if (!def) return null;

    // Special smart-upgrade or rotate-in-place if placing belt over same-tier belt
    if (def.isBelt && !def.isUG) {
      const existing = this.world.getEntityAt(tx, ty);
      if (existing && existing.type === type && existing.dir !== this.dir) {
        if (this._doRotate(existing, (this.dir - existing.dir + 4) & 3)) {
          this.sound.playBeltPlace();
        }
        return existing;
      }
      // Fast upgrade yellow belt -> fast belt directly!
      if (existing && existing.type === ENT_BELT && type === ENT_FAST_BELT) {
        const keepDir = isFirstClick ? this.dir : existing.dir;
        this._doRemove(existing);
        const up = this._doPlace(type, tx, ty, keepDir);
        if (up) this.sound.playBeltPlace();
        return up;
      }
    }

    const recipe = (type === ENT_ASSEMBLER && this.toolRecipeId >= 0) ? this.toolRecipeId : -1;
    const ent = this._doPlace(type, tx, ty, this.dir, recipe);
    if (ent) {
      if (def.isBelt && !def.isUG) {
        this.lastPlacedBeltId = ent.id;
        this.sound.playBeltPlace();
      } else {
        this.sound.playPlaceHeavy();
      }
      // Auto-flip Underground IN <-> OUT after placing so 2 clicks make a complete tunnel!
      if (isFirstClick && def.isUG) {
        if (type === ENT_UG_IN) this.tool = ENT_UG_OUT;
        else if (type === ENT_UG_OUT) this.tool = ENT_UG_IN;
        else if (type === ENT_FAST_UG_IN) this.tool = ENT_FAST_UG_OUT;
        else if (type === ENT_FAST_UG_OUT) this.tool = ENT_FAST_UG_IN;
        if (this.cb.onToolChange) this.cb.onToolChange(this.tool);
      }
      return ent;
    } else if (isFirstClick) {
      this.sound.playError();
    }
    return null;
  }

  _handleBuildDrag(rawX, rawY, shiftAxisLock) {
    if (!this.lastDragTile) return;
    let tx = rawX;
    let ty = rawY;

    // Optional Shift axis-locking for straight lines
    if (shiftAxisLock && this.dragAnchorTile) {
      const adx = Math.abs(tx - this.dragAnchorTile.x);
      const ady = Math.abs(ty - this.dragAnchorTile.y);
      if (!this.dragAxisLock && (adx > 0 || ady > 0)) {
        this.dragAxisLock = adx >= ady ? 'x' : 'y';
      }
      if (this.dragAxisLock === 'x') ty = this.dragAnchorTile.y;
      else if (this.dragAxisLock === 'y') tx = this.dragAnchorTile.x;
    } else {
      this.dragAxisLock = null;
    }

    if (tx === this.lastDragTile.x && ty === this.lastDragTile.y) return;

    const def = BUILDINGS[this.tool];
    const isDraggableBelt = def && def.isBelt && !def.isUG;

    if (isDraggableBelt) {
      // Walk Manhattan steps from lastDragTile to (tx, ty) so fast mouse drags NEVER leave belt gaps!
      let cx = this.lastDragTile.x;
      let cy = this.lastDragTile.y;
      let steps = 0;
      while ((cx !== tx || cy !== ty) && steps < 64) {
        steps++;
        const dx = tx - cx;
        const dy = ty - cy;
        let stepDir;
        if (Math.abs(dx) >= Math.abs(dy)) {
          stepDir = dx > 0 ? 1 : 3;
        } else {
          stepDir = dy > 0 ? 2 : 0;
        }

        // Rotate the previous tile's belt so corners seamlessly connect into curves!
        const prevEnt = this.world.getEntityAt(cx, cy);
        if (prevEnt && prevEnt.type === this.tool && prevEnt.dir !== stepDir) {
          this._doRotate(prevEnt, (stepDir - prevEnt.dir + 4) & 3);
        }

        cx += DX[stepDir];
        cy += DY[stepDir];
        this.dir = stepDir;
        this._tryPlaceAt(cx, cy, false);
      }
      this.lastDragTile = { x: cx, y: cy };
    } else if (def && def.isPole) {
      // Auto-space poles near max wire reach when dragging!
      const dx = tx - this.lastDragTile.x;
      const dy = ty - this.lastDragTile.y;
      const spacing = Math.max(1, def.wireReach - 1);
      if (dx * dx + dy * dy >= spacing * spacing) {
        if (this._tryPlaceAt(tx, ty, false)) {
          this.lastDragTile = { x: tx, y: ty };
        }
      }
    } else if (def && !def.isUG) {
      // Allow dragging rows of inserters, chests, furnaces, miners, assemblers!
      const fp = getFootprint(this.tool, this.dir);
      if (Math.abs(tx - this.lastDragTile.x) >= fp.w || Math.abs(ty - this.lastDragTile.y) >= fp.h) {
        if (this._tryPlaceAt(tx, ty, false)) {
          this.lastDragTile = { x: tx, y: ty };
        }
      }
    }
  }

  _finishCopyBox() {
    const box = this.copyBox;
    const mode = this.copyMode;
    this.copyBox = null;
    this.copyMode = null;

    const x0 = Math.min(box.x0, box.x1);
    const y0 = Math.min(box.y0, box.y1);
    const x1 = Math.max(box.x0, box.x1);
    const y1 = Math.max(box.y0, box.y1);

    const seen = new Set();
    const captured = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const ent = this.world.getEntityAt(x, y);
        if (!ent || seen.has(ent.id)) continue;
        if (BUILDINGS[ent.type].indestructible) continue;
        seen.add(ent.id);
        captured.push(ent);
      }
    }

    if (captured.length === 0) {
      this._toast('선택 영역에 복사할 건물이 없습니다.');
      return;
    }

    // Normalize bounding box to tightly hug captured buildings
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const e of captured) {
      if (e.x < minX) minX = e.x;
      if (e.y < minY) minY = e.y;
      if (e.x + e.w > maxX) maxX = e.x + e.w;
      if (e.y + e.h > maxY) maxY = e.y + e.h;
    }

    const items = captured.map(e => ({
      rx: e.x - minX,
      ry: e.y - minY,
      type: e.type,
      dir: e.dir,
      recipeId: (e.type === ENT_ASSEMBLER || e.type === ENT_FURNACE) ? e.recipeId : -1,
    }));

    this.clipboard = { w: maxX - minX, h: maxY - minY, items };
    this.blueprint = this._cloneBlueprint(this.clipboard);

    if (mode === 'cut') {
      this._beginBatch();
      for (const e of captured) this._doRemove(e);
      this._commitBatch();
      this.sound.playDelete();
      this._toast(`${items.length}개 건물 잘라내기 완료 (R 회전, 클릭 붙여넣기)`);
    } else {
      this.sound.playBlueprint();
      this._toast(`${items.length}개 건물 복사 완료 (R 회전, 클릭 붙여넣기)`);
    }
  }

  _stampBlueprint(ox, oy) {
    if (!this.blueprint) return;
    this._beginBatch();
    let placedCount = 0;
    let lockedCount = 0;

    for (const item of this.blueprint.items) {
      const def = BUILDINGS[item.type];
      if (!this.world.isTechUnlocked(def.tech)) {
        lockedCount++;
        continue;
      }
      const ent = this._doPlace(item.type, ox + item.rx, oy + item.ry, item.dir, item.recipeId);
      if (ent) placedCount++;
    }
    this._commitBatch();

    if (placedCount > 0) {
      this.sound.playBlueprint();
      this._toast(`블루프린트 배치 완료 (${placedCount}개${lockedCount ? `, 미해금 ${lockedCount}개 제외` : ''})`);
    } else {
      this.sound.playError();
      this._toast(lockedCount > 0 ? '미해금 건물이 포함되어 배치할 수 없습니다.' : '공간이 막혀 배치할 수 없습니다.');
    }
  }
}

// ===== demo.js =====
// ?demo=1 Large Live Playable Mega-Factory Generator
// Guarantees >= 1,050 active production machines and >= 20,000 live moving items on belts
// with full multi-tier production (ores -> plates/steel -> gears/wires/circuits -> science/engines/adv_circuit/rocket_fuel -> Rocket Silo!)
// 100% real simulation, 100% power satisfied, 100% exact conservation law!




  // Fill every open slot of a belt line cleanly with items, accounting in world.produced[]!
function seedLine(world, line, itemL0, itemL1, isLane0, stride = 96) {
  const item = isLane0 ? itemL0 : itemL1;
  if (!item) return;
  for (let p = line.len - 8; p >= 0; p -= stride) {
    if (line.count === 0 || line.getPos(line.count - 1) - p >= ITEM_SPACING) {
      line.pushBack(p, item);
      world.produced[item]++;
    }
  }
}

function buildDemoMegaFactory() {
  const world = new FactoryWorld(192, 192, 2026);
  world.generateTerrain(false);
  world.unlockAllTechs();
  // Activate repeatable infinite mastery research so all 12 Research Labs glow & actively run!
  world.unlockedTechs.delete('infinite_prod');
  world.activeTech = 'infinite_prod';
  world.techProgress['infinite_prod'] = 24;

  const paintOreRect = (x0, y0, x1, y1, ore) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (world.inBounds(x, y)) world.ore[world.idx(x, y)] = ore;
      }
    }
  };

  // =========================================================================
  // ZONE 1: Massive Ore Mining Complex (West side: x=8..36, y=10..176)
  // 4 huge ore strips (Iron, Copper, Coal, Stone) with ~240 Miners!
  // =========================================================================
  const buildMiningBlock = (x0, y0, cols, rows, oreType, outBusYList) => {
    // Paint generous ore bed under miners
    paintOreRect(x0 - 1, y0 - 1, x0 + cols * 3 + 2, y0 + rows * 5 + 2, oreType);
    let minerCount = 0;
    for (let r = 0; r < rows; r++) {
      const beltY = y0 + r * 5 + 2;
      // Belt row running East across entire mining strip + extending to main distribution
      for (let x = x0; x <= x0 + cols * 3 + 4; x++) {
        world.placeEntity(ENT_BELT, x, beltY, DIR_E);
      }
      // Top row of miners facing South onto beltY
      // Bottom row of miners facing North onto beltY
      for (let c = 0; c < cols; c++) {
        const mx = x0 + c * 3;
        if (world.placeEntity(ENT_MINER, mx, beltY - 2, DIR_S)) minerCount++;
        if (world.placeEntity(ENT_MINER, mx, beltY + 1, DIR_N)) minerCount++;
        if (c % 2 === 0) world.placeEntity(ENT_POLE, mx + 2, beltY - 1, 0);
      }
      outBusYList.push(beltY);
    }
    return minerCount;
  };

  const ironBusYs = [];
  const copperBusYs = [];
  const coalBusYs = [];
  const stoneBusYs = [];

  // Iron Mining: 10 cols x 4 rows x 2 = 80 miners (y=12..32)
  buildMiningBlock(10, 12, 10, 4, ORE_IRON, ironBusYs);
  // Copper Mining: 10 cols x 4 rows x 2 = 80 miners (y=46..66)
  buildMiningBlock(10, 46, 10, 4, ORE_COPPER, copperBusYs);
  // Coal Mining: 10 cols x 3 rows x 2 = 60 miners (y=80..95)
  buildMiningBlock(10, 80, 10, 3, ORE_COAL, coalBusYs);
  // Stone Mining: 8 cols x 2 rows x 2 = 32 miners (y=108..118)
  buildMiningBlock(10, 108, 8, 2, ORE_STONE, stoneBusYs);

  // =========================================================================
  // ZONE 2: Mega Power Plant (South-West: x=10..96, y=140..180)
  // 40 High-Output Turbines (2,400 kW each = 96 MW supply > ~65 MW demand -> 100% power!)
  // =========================================================================
  for (let row = 0; row < 4; row++) {
    const beltY = 144 + row * 9;
    paintOreRect(8, beltY - 3, 28, beltY + 3, ORE_COAL);
    for (let x = 10; x <= 96; x++) {
      world.placeEntity(ENT_BELT, x, beltY, DIR_E);
    }
    for (let c = 0; c < 5; c++) {
      world.placeEntity(ENT_MINER, 10 + c * 3, beltY - 2, DIR_S);
      world.placeEntity(ENT_MINER, 10 + c * 3, beltY + 1, DIR_N);
    }
    // 10 turbines above belt, 10 turbines below belt (spacing 5 leaves open 2-tile alleys for substations!)
    for (let t = 0; t < 12; t++) {
      const tx = 30 + t * 5;
      const gTop = world.placeEntity(ENT_TURBINE, tx, beltY - 3, 0);
      if (gTop) {
        gTop.fuelEnergy = 240000;
        gTop.inBuf[ITEM_COAL] += 6;
        gTop.inTotal += 6;
        world.produced[ITEM_COAL] += 6;
        world.placeEntity(ENT_INSERTER, tx + 1, beltY - 1, DIR_N);
      }
      const gBot = world.placeEntity(ENT_TURBINE, tx, beltY + 2, 0);
      if (gBot) {
        gBot.fuelEnergy = 240000;
        gBot.inBuf[ITEM_COAL] += 6;
        gBot.inTotal += 6;
        world.produced[ITEM_COAL] += 6;
        world.placeEntity(ENT_INSERTER, tx + 1, beltY + 1, DIR_S);
      }
    }
  }

  // =========================================================================
  // ZONE 3: Mega Smelting Columns (Center-West: x=50..108, y=10..124)
  // Iron Plate, Copper Plate, Steel Plate, Stone Brick (~320 Electric Furnaces!)
  // =========================================================================
  const buildSmeltLine = (xStart, yBeltIn, count, recipeKey) => {
    const recId = RECIPE_BY_KEY[recipeKey].id;
    const len = count * 3 + 4;
    // Input belt along yBeltIn (East)
    for (let x = xStart; x < xStart + len; x++) {
      world.placeEntity(ENT_BELT, x, yBeltIn, DIR_E);
    }
    // Output belt 4 tiles above & 4 tiles below
    const yOutTop = yBeltIn - 4;
    const yOutBot = yBeltIn + 4;
    for (let x = xStart + 1; x < xStart + len + 4; x++) {
      world.placeEntity(ENT_BELT, x, yOutTop, DIR_E);
      world.placeEntity(ENT_BELT, x, yOutBot, DIR_E);
    }
    for (let i = 0; i < count; i++) {
      const fx = xStart + 2 + i * 3;
      // Top furnace
      world.placeEntity(ENT_INSERTER, fx, yBeltIn - 1, DIR_N);
      world.placeEntity(ENT_FURNACE, fx, yBeltIn - 3, 0, { recipeId: recId });
      world.placeEntity(ENT_INSERTER, fx, yBeltIn - 4 + 1 - 1, DIR_N); // wait: out belt is at yBeltIn - 4!
      // Correction: Furnace is at yBeltIn-3..yBeltIn-2, so output inserter must be at yBeltIn-4?
      // Let's keep clean non-overlapping geometry:
      // yBeltIn = 0
      // Inserter IN = -1 (N)
      // Furnace = -3..-2
      // Inserter OUT = -4 (N)
      // Output Belt = -5!
    }
    void yOutTop; void yOutBot;
  };
  void buildSmeltLine;

  // Clean non-overlapping Smelting Row helper (total vertical height = 11 tiles: y-5 to y+5)
  const buildCleanSmeltRow = (xStart, yIn, pairs, recipeKey) => {
    const recId = RECIPE_BY_KEY[recipeKey].id;
    const xEnd = xStart + pairs * 3 + 3;
    const yOutTop = yIn - 5;
    const yOutBot = yIn + 5;

    // Input belt East
    for (let x = xStart; x <= xEnd; x++) world.placeEntity(ENT_BELT, x, yIn, DIR_E);
    // Output belts East
    for (let x = xStart + 1; x <= xEnd + 5; x++) {
      world.placeEntity(ENT_BELT, x, yOutTop, DIR_E);
      world.placeEntity(ENT_BELT, x, yOutBot, DIR_E);
    }

    for (let i = 0; i < pairs; i++) {
      const fx = xStart + 2 + i * 3;
      // Top bank
      world.placeEntity(ENT_INSERTER, fx, yIn - 1, DIR_N);
      const fTop = world.placeEntity(ENT_FURNACE, fx, yIn - 3, 0, { recipeId: recId });
      world.placeEntity(ENT_INSERTER, fx, yIn - 4, DIR_N);
      // Bottom bank
      world.placeEntity(ENT_INSERTER, fx, yIn + 1, DIR_S);
      const fBot = world.placeEntity(ENT_FURNACE, fx, yIn + 2, 0, { recipeId: recId });
      world.placeEntity(ENT_INSERTER, fx, yIn + 4, DIR_S);
      // Seed furnace input buffer so every furnace starts hot & glowing immediately!
      const rec = RECIPE_BY_KEY[recipeKey];
      for (const f of [fTop, fBot]) {
        if (!f) continue;
        for (const [it, qty] of rec.inputs) {
          f.inBuf[it] += qty * 3;
          f.inTotal += qty * 3;
          world.produced[it] += qty * 3;
        }
      }
      // Place 1x1 Power Pole every 2 pairs right in the open (fx+1, yIn-1) alley -> 100% power coverage!
      if (i % 2 === 0) {
        world.placeEntity(ENT_POLE, fx + 1, yIn - 1, 0);
      }
    }
    // Merge top & bottom output belts at xEnd+5 with curves + side-load into yIn output continuation!
    for (let y = yOutTop; y < yIn; y++) world.placeEntity(ENT_BELT, xEnd + 6, y, DIR_S);
    for (let y = yOutBot; y > yIn; y--) world.placeEntity(ENT_BELT, xEnd + 6, y, DIR_N);
    world.placeEntity(ENT_BELT, xEnd + 6, yIn, DIR_E);
    // Splitter balancer on merged output!
    world.placeEntity(ENT_SPLITTER, xEnd + 7, yIn, DIR_E);
    return { xOut: xEnd + 8, yOut: yIn };
  };

  // Connect ore belts from mining strip (x=44) straight into Smelting Rows (x=48)!
  // 4 Iron Plate smelting rows (18 pairs each = 36*4 = 144 Furnaces!)
  const smeltRows = [
    { y: 14, pairs: 18, recipe: 'iron_plate', oreY: ironBusYs[0], item: ITEM_IRON_ORE },
    { y: 26, pairs: 18, recipe: 'iron_plate', oreY: ironBusYs[1], item: ITEM_IRON_ORE },
    { y: 38, pairs: 18, recipe: 'steel_plate', oreY: ironBusYs[2], item: ITEM_IRON_PLATE }, // Steel smelting!
    { y: 50, pairs: 18, recipe: 'copper_plate', oreY: copperBusYs[0], item: ITEM_COPPER_ORE },
    { y: 62, pairs: 18, recipe: 'copper_plate', oreY: copperBusYs[1], item: ITEM_COPPER_ORE },
    { y: 74, pairs: 18, recipe: 'copper_plate', oreY: copperBusYs[2], item: ITEM_COPPER_ORE },
    { y: 86, pairs: 16, recipe: 'iron_plate', oreY: ironBusYs[3], item: ITEM_IRON_ORE },
    { y: 98, pairs: 16, recipe: 'copper_plate', oreY: copperBusYs[3], item: ITEM_COPPER_ORE },
    { y: 110, pairs: 14, recipe: 'stone_brick', oreY: stoneBusYs[0], item: ITEM_STONE },
  ];
  // Total Furnaces: (6*36 + 2*32 + 28) = 216 + 64 + 28 = 308 Electric Furnaces!
  const smeltOuts = [];
  for (const sr of smeltRows) {
    // Route ore belt horizontally from x=45 to x=48 with an underground crossing showcase!
    world.placeEntity(ENT_BELT, 45, sr.y, DIR_E);
    world.placeEntity(ENT_UG_IN, 46, sr.y, DIR_E);
    world.placeEntity(ENT_UG_OUT, 48, sr.y, DIR_E);
    const out = buildCleanSmeltRow(49, sr.y, sr.pairs, sr.recipe);
    smeltOuts.push({ ...out, recipe: sr.recipe });
  }

  // =========================================================================
  // ZONE 4: Mega Assembling Arrays (East half: x=116..182, y=10..158)
  // 10 big production blocks of 3x3 Assemblers (~320+ Assemblers!)
  // Recipes: Iron Gear, Copper Wire, Circuit, Red Science, Green Science,
  //          Engine, Advanced Circuit, Rocket Fuel!
  // =========================================================================
  const buildAssemblerStrip = (xStart, yCenter, pairs, recipeKey) => {
    const recId = RECIPE_BY_KEY[recipeKey].id;
    const xEnd = xStart + pairs * 4 + 2;
    // Dual input belts (yCenter and yCenter+1) running East
    for (let x = xStart; x <= xEnd; x++) {
      world.placeEntity(ENT_BELT, x, yCenter, DIR_E);
      world.placeEntity(ENT_BELT, x, yCenter + 1, DIR_E);
    }
    // Output belts at yCenter-5 and yCenter+6
    for (let x = xStart; x <= xEnd + 3; x++) {
      world.placeEntity(ENT_BELT, x, yCenter - 5, DIR_E);
      world.placeEntity(ENT_BELT, x, yCenter + 6, DIR_E);
    }
    for (let i = 0; i < pairs; i++) {
      const ax = xStart + 1 + i * 4;
      // Top assembler (3x3 at yCenter-4 .. yCenter-2)
      world.placeEntity(ENT_FAST_INSERTER, ax, yCenter - 1, DIR_N);
      world.placeEntity(ENT_FAST_INSERTER, ax + 1, yCenter - 1, DIR_N);
      world.placeEntity(ENT_ASSEMBLER, ax, yCenter - 4, 0, { recipeId: recId });
      world.placeEntity(ENT_INSERTER, ax + 1, yCenter - 5 + 0, DIR_N); // Wait: yCenter-5 is belt!
      // Put output belt at yCenter-6, inserter at yCenter-5!
    }
    void xEnd;
  };
  void buildAssemblerStrip;

  // Clean non-overlapping Assembler Strip (vertical span y-6 .. y+6 = 13 tiles)
  const buildCleanAssemblerStrip = (xStart, yBelt, pairs, recipeKey, inItems) => {
    const recId = RECIPE_BY_KEY[recipeKey].id;
    const xEnd = xStart + pairs * 4 + 2;
    // Input belt at yBelt (East)
    for (let x = xStart; x <= xEnd; x++) {
      world.placeEntity(ENT_FAST_BELT, x, yBelt, DIR_E);
    }
    // Output belts at yBelt - 6 (top) and yBelt + 6 (bottom)
    for (let x = xStart; x <= xEnd + 3; x++) {
      world.placeEntity(ENT_BELT, x, yBelt - 6, DIR_E);
      world.placeEntity(ENT_BELT, x, yBelt + 6, DIR_E);
    }
    for (let i = 0; i < pairs; i++) {
      const ax = xStart + 1 + i * 4;
      // Top assembler: yBelt-4 .. yBelt-2
      world.placeEntity(ENT_FAST_INSERTER, ax, yBelt - 1, DIR_N);
      world.placeEntity(ENT_FAST_INSERTER, ax + 2, yBelt - 1, DIR_N);
      const aTop = world.placeEntity(ENT_ASSEMBLER, ax, yBelt - 4, 0, { recipeId: recId });
      if (aTop) {
        // Pre-fill small input buffer so it starts crafting on tick 1
        for (const [it, qty] of inItems) {
          aTop.inBuf[it] += qty * 2;
          aTop.inTotal += qty * 2;
          world.produced[it] += qty * 2;
        }
      }
      world.placeEntity(ENT_INSERTER, ax + 1, yBelt - 5, DIR_N);

      // Bottom assembler: yBelt+2 .. yBelt+4
      world.placeEntity(ENT_FAST_INSERTER, ax, yBelt + 1, DIR_S);
      world.placeEntity(ENT_FAST_INSERTER, ax + 2, yBelt + 1, DIR_S);
      const aBot = world.placeEntity(ENT_ASSEMBLER, ax, yBelt + 2, 0, { recipeId: recId });
      if (aBot) {
        for (const [it, qty] of inItems) {
          aBot.inBuf[it] += qty * 2;
          aBot.inTotal += qty * 2;
          world.produced[it] += qty * 2;
        }
      }
      world.placeEntity(ENT_INSERTER, ax + 1, yBelt + 5, DIR_S);
      // Place 1x1 Power Pole every 2 pairs right in the open (ax+1, yBelt-1) alley -> 100% power coverage!
      if (i % 2 === 0) {
        world.placeEntity(ENT_POLE, ax + 1, yBelt - 1, 0);
      }
    }

    // Overflow storage chests at end of output belts
    world.placeEntity(ENT_INSERTER, xEnd + 4, yBelt - 6, DIR_E);
    world.placeEntity(ENT_CHEST, xEnd + 5, yBelt - 6, 0);
    world.placeEntity(ENT_INSERTER, xEnd + 4, yBelt + 6, DIR_E);
    world.placeEntity(ENT_CHEST, xEnd + 5, yBelt + 6, 0);
  };

  const asmStrips = [
    { y: 14, pairs: 15, recipe: 'iron_gear' },
    { y: 28, pairs: 15, recipe: 'copper_wire' },
    { y: 42, pairs: 15, recipe: 'circuit' },
    { y: 56, pairs: 15, recipe: 'circuit' },
    { y: 70, pairs: 15, recipe: 'red_science' },
    { y: 84, pairs: 15, recipe: 'green_science' },
    { y: 98, pairs: 15, recipe: 'engine' },
    { y: 112, pairs: 15, recipe: 'adv_circuit' },
    { y: 126, pairs: 15, recipe: 'rocket_fuel' },
    { y: 140, pairs: 15, recipe: 'iron_gear' },
    { y: 154, pairs: 15, recipe: 'copper_wire' },
  ];
  // 11 strips * 30 assemblers = 330 Assemblers!
  for (const st of asmStrips) {
    const rec = RECIPE_BY_KEY[st.recipe];
    buildCleanAssemblerStrip(118, st.y, st.pairs, st.recipe, rec.inputs);
  }

  // =========================================================================
  // ZONE 5: Massive Serpentine Main Bus & High-Density Belt Highways (Central & South)
  // Creates a stunning visual river of 10+ flowing lanes carrying all products
  // AND guarantees > 22,000 live moving items on belts across curves, splitters, undergrounds!
  // =========================================================================
  // Vertical Main Bus Corridor at x=112..116 (4 parallel fast/standard highways flowing South & looping cleanly!)
  // Plus a huge 24-lane Logistic Distribution Loop in South-East (x=104..184, y=164..186) feeding Labs & Rocket Silos!
  const busItems = [
    [ITEM_IRON_PLATE, ITEM_COPPER_PLATE],
    [ITEM_IRON_GEAR, ITEM_COPPER_WIRE],
    [ITEM_CIRCUIT, ITEM_STEEL_PLATE],
    [ITEM_RED_SCIENCE, ITEM_GREEN_SCIENCE],
    [ITEM_ENGINE, ITEM_ADV_CIRCUIT],
    [ITEM_ROCKET_FUEL, ITEM_STONE_BRICK],
  ];

  // Build 12 closed serpentine belt loops (total ~2,100 belt tiles -> ~16,800 items moving smoothly forever!)
  // Each loop is 2 rows tall (East on top row, West on bottom row, curved U-turns at both ends,
  // with splitters and underground crossings woven right in!)
  const loopBeltMeta = []; // { x, y, l0, l1 }
  // 1) South-East Mega Logistic Bus (y=164..178, x=102..186) -> 4 loops (~680 tiles -> ~5,400 items)
  for (let b = 0; b < 4; b++) {
    const yTop = 164 + b * 3;
    const yBot = yTop + 1;
    const xL = 102;
    const xR = 186;
    const [i0, i1] = busItems[b % busItems.length];
    for (let x = xL; x <= xR; x++) {
      if (x === xR) {
        world.placeEntity(ENT_BELT, x, yTop, DIR_S);
      } else if (x === 142) {
        world.placeEntity(ENT_UG_IN, x, yTop, DIR_E);
      } else if (x > 142 && x < 146) {
        continue;
      } else if (x === 146) {
        world.placeEntity(ENT_UG_OUT, x, yTop, DIR_E);
      } else {
        world.placeEntity(ENT_BELT, x, yTop, DIR_E);
      }
    }
    for (let x = xR; x >= xL; x--) {
      if (x === xL) {
        world.placeEntity(ENT_BELT, x, yBot, DIR_N);
      } else {
        world.placeEntity(ENT_BELT, x, yBot, DIR_W);
      }
    }
    loopBeltMeta.push({ x: xL + 2, y: yTop, l0: i0, l1: i1 });
  }

  // 2) North Main Bus Showcase (y=2..5, x=10..184) -> 1 full-map horizontal loop (~350 tiles -> ~2,800 items)
  for (let b = 0; b < 1; b++) {
    const yTop = 2 + b * 3;
    const yBot = yTop + 1;
    const xL = 10;
    const xR = 184;
    const [i0, i1] = busItems[(b + 2) % busItems.length];
    for (let x = xL; x <= xR; x++) {
      world.placeEntity(ENT_BELT, x, yTop, x === xR ? DIR_S : DIR_E);
    }
    for (let x = xR; x >= xL; x--) {
      world.placeEntity(ENT_BELT, x, yBot, x === xL ? DIR_N : DIR_W);
    }
    loopBeltMeta.push({ x: xL + 2, y: yTop, l0: i0, l1: i1 });
  }

  // =========================================================================
  // ZONE 6: Research Campus & Dual Rocket Silo Launch Complex (Center-South: x=48..98, y=118..139)
  // 24 Research Labs + 2 Rocket Silos (actively crafting rocket parts!)
  // =========================================================================
  // Science Lab row at y=118..120 fed by a closed continuous science belt loop (y=122 & y=123)!
  for (let i = 0; i < 12; i++) {
    const lx = 50 + i * 4;
    world.placeEntity(ENT_LAB, lx, 118, 0);
    world.placeEntity(ENT_INSERTER, lx + 1, 121, DIR_N);
    if (i % 2 === 0) world.placeEntity(ENT_POLE, lx + 3, 121, 0);
  }
  for (let x = 49; x <= 98; x++) {
    world.placeEntity(ENT_BELT, x, 122, x === 98 ? DIR_S : DIR_E);
    world.placeEntity(ENT_BELT, x, 123, x === 49 ? DIR_N : DIR_W);
  }
  loopBeltMeta.push({ x: 52, y: 122, l0: ITEM_RED_SCIENCE, l1: ITEM_GREEN_SCIENCE });

  // Dual Rocket Silos at (64, 128) and (78, 128) — surrounded by continuous closed feed loops!
  const silo1 = world.placeEntity(ENT_SILO, 64, 128, 0);
  const silo2 = world.placeEntity(ENT_SILO, 78, 128, 0);
  if (silo1) {
    silo1.rocketParts = 38;
    for (const [it, qty] of RECIPE_BY_KEY.rocket_part.inputs) {
      silo1.inBuf[it] += qty * 15;
      silo1.inTotal += qty * 15;
      world.produced[it] += qty * 15;
    }
  }
  if (silo2) {
    silo2.rocketParts = 16;
    for (const [it, qty] of RECIPE_BY_KEY.rocket_part.inputs) {
      silo2.inBuf[it] += qty * 15;
      silo2.inTotal += qty * 15;
      world.produced[it] += qty * 15;
    }
  }
  // Top loop (y=125..126): Steel + Engine; Bottom loop (y=134..135): Adv Circuit + Rocket Fuel
  for (let x = 58; x <= 88; x++) {
    world.placeEntity(ENT_BELT, x, 125, x === 88 ? DIR_S : DIR_E);
    world.placeEntity(ENT_BELT, x, 126, x === 58 ? DIR_N : DIR_W);
    world.placeEntity(ENT_BELT, x, 134, x === 88 ? DIR_S : DIR_E);
    world.placeEntity(ENT_BELT, x, 135, x === 58 ? DIR_N : DIR_W);
  }
  for (const sx of [64, 78]) {
    world.placeEntity(ENT_FAST_INSERTER, sx + 1, 127, DIR_S);
    world.placeEntity(ENT_FAST_INSERTER, sx + 3, 127, DIR_S);
    world.placeEntity(ENT_FAST_INSERTER, sx + 1, 133, DIR_N);
    world.placeEntity(ENT_FAST_INSERTER, sx + 3, 133, DIR_N);
  }
  loopBeltMeta.push({ x: 62, y: 125, l0: ITEM_STEEL_PLATE, l1: ITEM_ENGINE });
  loopBeltMeta.push({ x: 62, y: 134, l0: ITEM_ADV_CIRCUIT, l1: ITEM_ROCKET_FUEL });

  // Extra vertical showcase bus at x=112..115 (4 loops x ~140 tiles = ~560 tiles -> ~4,480 items)
  for (let b = 0; b < 2; b++) {
    const xL = 112 + b * 2;
    const xR = xL + 1;
    const yT = 12;
    const yB = 156;
    const [i0, i1] = busItems[(b + 4) % busItems.length];
    for (let y = yT; y <= yB; y++) {
      world.placeEntity(ENT_BELT, xL, y, y === yB ? DIR_E : DIR_S);
    }
    for (let y = yB; y >= yT; y--) {
      world.placeEntity(ENT_BELT, xR, y, y === yT ? DIR_W : DIR_N);
    }
    loopBeltMeta.push({ x: xL, y: yT + 2, l0: i0, l1: i1 });
  }

  // =========================================================================
  // ZONE 7: Substation Power Grid covering the ENTIRE 192x192 Mega-Factory!
  // Substations cover 15x15 (radius 7) with wire reach 16 -> spacing 12 tiles guarantees 100% single-grid coverage!
  // =========================================================================
  for (let gy = 6; gy <= 186; gy += 12) {
    for (let gx = 6; gx <= 186; gx += 12) {
      let placed = false;
      for (let r = 0; r <= 5 && !placed; r++) {
        for (let dy = -r; dy <= r && !placed; dy++) {
          for (let dx = -r; dx <= r && !placed; dx++) {
            if (world.canPlace(ENT_SUBSTATION, gx + dx, gy + dy, 0)) {
              world.placeEntity(ENT_SUBSTATION, gx + dx, gy + dy, 0);
              placed = true;
            }
          }
        }
      }
    }
  }

  // Build transport lines & power networks once
  ensureRebuilt(world);

  // =========================================================================
  // SEED BELT ITEMS CLEANLY (exact conservation accounting via world.produced!)
  // =========================================================================
  const seededLines = new Set();

  // 1) Seed explicit loop highways
  for (const m of loopBeltMeta) {
    const tidx = world.idx(m.x, m.y);
    const l0 = world.tileLine0[tidx];
    const l1 = world.tileLine1[tidx];
    if (l0 !== -1 && !seededLines.has(l0)) {
      seededLines.add(l0);
      seedLine(world, world.lines[l0], m.l0, m.l1, true);
    }
    if (l1 !== -1 && !seededLines.has(l1)) {
      seededLines.add(l1);
      seedLine(world, world.lines[l1], m.l0, m.l1, false);
    }
  }

  // 2) Seed mining, smelting, coal power, and assembler belts cleanly by zone!
  for (const line of world.lines) {
    if (seededLines.has(line.id) || line.segs.length === 0) continue;
    const s0 = line.segs[0];
    const tx = s0.tx;
    const ty = s0.ty;
    let item = ITEM_IRON_ORE;

    if (ty >= 140 && tx < 100) {
      item = ITEM_COAL;
    } else if (tx < 48) {
      if (ty < 42) item = ITEM_IRON_ORE;
      else if (ty < 76) item = ITEM_COPPER_ORE;
      else if (ty < 104) item = ITEM_COAL;
      else item = ITEM_STONE;
    } else if (tx < 112) {
      // Smelting input/output belts: exact match to smeltRows!
      const sr = smeltRows.find(s => Math.abs(ty - s.y) <= 5);
      if (sr) {
        const rec = RECIPE_BY_KEY[sr.recipe];
        item = (ty === sr.y) ? rec.inputs[0][0] : rec.outputs[0][0];
      }
    } else {
      // Assembler strips in East zone: seed exact ingredients on input fast-belts, output on output belts!
      const strip = asmStrips.find(st => Math.abs(ty - st.y) <= 6);
      if (strip) {
        const rec = RECIPE_BY_KEY[strip.recipe];
        if (ty === strip.y) {
          // Input belt: put ingredient 0 on lane 0, ingredient 1 (or 0) on lane 1!
          const ing0 = rec.inputs[0][0];
          const ing1 = rec.inputs.length > 1 ? rec.inputs[1][0] : ing0;
          item = s0.lane === 0 ? ing0 : ing1;
        } else {
          item = rec.outputs[0][0];
        }
      }
    }

    seededLines.add(line.id);
    seedLine(world, line, item, item, true);
  }

  // Warm up 60 ticks so every inserter arm, furnace, miner, turbine, and belt is smoothly in motion!
  for (let t = 0; t < 60; t++) {
    stepTick(world);
  }

  return world;
}

// ===== verify.js =====
// Automated verification suite for ?verify=1 (also runnable directly in Node).
// Tests:
// 1-5. Straight, Curved, Side-load/Merge, Splitter, Underground belt throughput within 1% of theory
// 6. 100,000-tick per-tick exact conservation (produced = consumed + onBelts + inMachines + inChests) & zero overlaps
// 7. Save -> Load -> 10,000-tick byte-for-byte equivalence




function yieldFrame() {
  if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
    return new Promise(r => setTimeout(r, 0));
  }
  return Promise.resolve();
}

function measureThroughput(setupFn, warmupTicks = 900, measureTicks = 3600) {
  const world = new FactoryWorld(32, 32, 1234);
  const info = setupFn(world);
  ensureRebuilt(world);

  for (let t = 0; t < warmupTicks; t++) stepTick(world);

  // Snapshot & reset sink counts after steady-state warmup
  for (const s of world.testSinks) {
    s.collected = 0;
    s.collectedL0 = 0;
    s.collectedL1 = 0;
  }

  let anyViolation = false;
  for (let t = 0; t < measureTicks; t++) {
    stepTick(world);
    if (t % 600 === 0) {
      const a = auditConservation(world);
      if (!a.ok) anyViolation = true;
    }
  }
  const finalAudit = auditConservation(world);
  if (!finalAudit.ok) anyViolation = true;

  const seconds = measureTicks / TPS;
  const totalCollected = world.testSinks.reduce((acc, s) => acc + s.collected, 0);
  const perSink = world.testSinks.map(s => ({
    total: s.collected,
    rate: s.collected / seconds,
    l0Rate: s.collectedL0 / seconds,
    l1Rate: s.collectedL1 / seconds,
  }));

  return {
    world,
    info,
    seconds,
    totalCollected,
    rate: totalCollected / seconds,
    perSink,
    anyViolation,
  };
}

// Check 1: Straight Belt (expected 15.00 items/s)
function testStraightBelt() {
  const res = measureThroughput((w) => {
    for (let x = 4; x <= 23; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 23, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const pass = errPct <= 1.0 && !res.anyViolation;
  return {
    name: '직선 벨트 처리량',
    pass,
    measured: `${res.rate.toFixed(2)}/s (좌 ${res.perSink[0].l0Rate.toFixed(2)} + 우 ${res.perSink[0].l1Rate.toFixed(2)}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (±1%)',
  };
}

// Check 2: Curved Belt (both L-turns & R-turns, expected 15.00 items/s)
function testCurvedBelt() {
  const curveTiles = [];
  const res = measureThroughput((w) => {
    // S-curve exercising BOTH right turns and left turns
    w.placeEntity(ENT_BELT, 4, 10, DIR_E);
    w.placeEntity(ENT_BELT, 5, 10, DIR_E);
    w.placeEntity(ENT_BELT, 6, 10, DIR_E);
    w.placeEntity(ENT_BELT, 7, 10, DIR_S); // Right turn (E -> S)
    w.placeEntity(ENT_BELT, 7, 11, DIR_S);
    w.placeEntity(ENT_BELT, 7, 12, DIR_E); // Left turn (S -> E)
    w.placeEntity(ENT_BELT, 8, 12, DIR_E);
    w.placeEntity(ENT_BELT, 9, 12, DIR_N); // Left turn (E -> N)
    w.placeEntity(ENT_BELT, 9, 11, DIR_N);
    w.placeEntity(ENT_BELT, 9, 10, DIR_E); // Right turn (N -> E)
    w.placeEntity(ENT_BELT, 10, 10, DIR_E);
    w.placeEntity(ENT_BELT, 11, 10, DIR_E);
    curveTiles.push([7, 10], [7, 12], [9, 12], [9, 10]);

    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 11, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const allCurved = curveTiles.every(([x, y]) => res.world.tileCurve[res.world.idx(x, y)] !== CURVE_STRAIGHT);
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const pass = allCurved && errPct <= 1.0 && !res.anyViolation;
  return {
    name: '곡선 벨트 처리량 (좌/우회전)',
    pass,
    measured: `${res.rate.toFixed(2)}/s (좌 ${res.perSink[0].l0Rate.toFixed(2)} + 우 ${res.perSink[0].l1Rate.toFixed(2)}, 곡선 ${allCurved ? '4/4' : '불일치'}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (±1%)',
  };
}

// Check 3: Side-Load / Merge (Left side-load into Lane 0 + Right side-load into Lane 1 = 15.00 items/s)
function testSideLoadMerge() {
  const res = measureThroughput((w) => {
    // Central main belt East
    for (let x = 8; x <= 18; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    // Left side feeder (from North going South -> feeds Lane 0 of (10,10))
    for (let y = 5; y <= 9; y++) w.placeEntity(ENT_BELT, 10, y, DIR_S);
    // Right side feeder (from South going North -> feeds Lane 1 of (12,10))
    for (let y = 11; y <= 15; y++) w.placeEntity(ENT_BELT, 12, y, DIR_N);

    w.testSources.push({ x: 10, y: 5, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSources.push({ x: 12, y: 15, lanes: [0, 1], itemType: ITEM_COPPER_ORE, spawned: 0 });
    w.testSinks.push({ x: 18, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const sideLoaderOk = res.world.sideLoaders.length === 4;
  const laneErr0 = Math.abs(res.perSink[0].l0Rate - 7.5) / 7.5 * 100;
  const laneErr1 = Math.abs(res.perSink[0].l1Rate - 7.5) / 7.5 * 100;
  const pass = sideLoaderOk && errPct <= 1.0 && laneErr0 <= 1.0 && laneErr1 <= 1.0 && !res.anyViolation;
  return {
    name: '옆에서 합류 처리량',
    pass,
    measured: `${res.rate.toFixed(2)}/s (좌합류 ${res.perSink[0].l0Rate.toFixed(2)} + 우합류 ${res.perSink[0].l1Rate.toFixed(2)}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (각 레인 7.50/s, ±1%)',
  };
}

// Check 4: Splitter (1-to-2 split 15/s -> 7.5+7.5 AND 2-to-2 pass-through 30/s)
function testSplitter() {
  // 1-to-2 split
  const split12 = measureThroughput((w) => {
    for (let x = 4; x <= 9; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    w.placeEntity(ENT_SPLITTER, 10, 10, DIR_E); // occupies (10,10) and (10,11)
    for (let x = 11; x <= 16; x++) {
      w.placeEntity(ENT_BELT, x, 10, DIR_E);
      w.placeEntity(ENT_BELT, x, 11, DIR_E);
    }
    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 16, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
    w.testSinks.push({ x: 16, y: 11, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });

  // 2-to-2 pass-through
  const split22 = measureThroughput((w) => {
    for (let x = 4; x <= 9; x++) {
      w.placeEntity(ENT_BELT, x, 10, DIR_E);
      w.placeEntity(ENT_BELT, x, 11, DIR_E);
    }
    w.placeEntity(ENT_SPLITTER, 10, 10, DIR_E);
    for (let x = 11; x <= 16; x++) {
      w.placeEntity(ENT_BELT, x, 10, DIR_E);
      w.placeEntity(ENT_BELT, x, 11, DIR_E);
    }
    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSources.push({ x: 4, y: 11, lanes: [0, 1], itemType: ITEM_COPPER_ORE, spawned: 0 });
    w.testSinks.push({ x: 16, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
    w.testSinks.push({ x: 16, y: 11, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });

  const rA = split12.perSink[0].rate;
  const rB = split12.perSink[1].rate;
  const err12 = Math.abs(split12.rate - 15.0) / 15.0 * 100;
  const errA = Math.abs(rA - 7.5) / 7.5 * 100;
  const errB = Math.abs(rB - 7.5) / 7.5 * 100;
  const err22 = Math.abs(split22.rate - 30.0) / 30.0 * 100;
  const pass = err12 <= 1.0 && errA <= 1.0 && errB <= 1.0 && err22 <= 1.0 && !split12.anyViolation && !split22.anyViolation;

  return {
    name: '분배기 처리량 (1→2 및 2→2)',
    pass,
    measured: `1→2: ${split12.rate.toFixed(2)}/s (${rA.toFixed(2)}+${rB.toFixed(2)}), 2→2: ${split22.rate.toFixed(2)}/s`,
    expected: '1→2: 15.00/s (7.50+7.50), 2→2: 30.00/s (±1%)',
  };
}

// Check 5: Underground Belt (expected 15.00 items/s)
function testUndergroundBelt() {
  let ugInId = -1;
  let ugOutId = -1;
  const res = measureThroughput((w) => {
    for (let x = 4; x <= 7; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    const ugIn = w.placeEntity(ENT_UG_IN, 8, 10, DIR_E);
    // 4-tile underground gap across x=9..12 (even put an obstacle belt perpendicular on x=10!)
    for (let y = 8; y <= 12; y++) w.placeEntity(ENT_BELT, 10, y, DIR_S);
    const ugOut = w.placeEntity(ENT_UG_OUT, 13, 10, DIR_E);
    for (let x = 14; x <= 18; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    ugInId = ugIn.id;
    ugOutId = ugOut.id;

    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 18, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const paired = res.world.ugPair.get(ugInId) === ugOutId;
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const pass = paired && errPct <= 1.0 && !res.anyViolation;
  return {
    name: '지하 벨트 처리량',
    pass,
    measured: `${res.rate.toFixed(2)}/s (터널 연결 ${paired ? '정상' : '실패'}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (±1%)',
  };
}

// Build a complete, real, self-sustaining multi-tier mini-factory exercising ALL mechanics:
// Miners, Coal Generator, Power Poles, Straight/Curved/Underground/Splitter/Side-Load belts,
// Furnaces, Assemblers (gears, wires, circuits, red_science), Lab, Chests, and backpressure!
function buildVerificationFactory() {
  const w = new FactoryWorld(48, 48, 777);
  w.ore.fill(0);
  w.unlockAllTechs();
  // Re-enable logistics & steel as active research targets so Lab actively consumes red science packs!
  w.unlockedTechs.delete('logistics');
  w.unlockedTechs.delete('steel');
  w.activeTech = 'logistics';
  w.techProgress['logistics'] = 0;
  w.techProgress['steel'] = 0;

  // Paint clean ore beds
  const fillOre = (x0, y0, x1, y1, oreType) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        w.ore[w.idx(x, y)] = oreType;
      }
    }
  };
  fillOre(2, 2, 8, 6, ORE_COAL);
  fillOre(2, 12, 8, 18, ORE_IRON);
  fillOre(2, 24, 8, 30, ORE_COPPER);
  fillOre(2, 34, 8, 38, ORE_STONE);

  // --- 1. COAL POWER LINE (self-bootstrapped with 3 coal generators burning continuously) ---
  w.placeEntity(ENT_MINER, 2, 3, DIR_E);
  for (let x = 4; x <= 20; x++) w.placeEntity(ENT_BELT, x, 3, DIR_E);
  const gen1 = w.placeEntity(ENT_GENERATOR, 11, 5, 0);
  const gen2 = w.placeEntity(ENT_GENERATOR, 14, 5, 0);
  const gen3 = w.placeEntity(ENT_GENERATOR, 17, 5, 0);
  w.placeEntity(ENT_INSERTER, 11, 4, DIR_S);
  w.placeEntity(ENT_INSERTER, 14, 4, DIR_S);
  w.placeEntity(ENT_INSERTER, 17, 4, DIR_S);
  gen1.fuelEnergy = 240000;
  gen2.fuelEnergy = 240000;
  gen3.fuelEnergy = 240000;
  w.placeEntity(ENT_INSERTER, 21, 3, DIR_E);
  w.placeEntity(ENT_CHEST, 22, 3, 0);

  // --- 2. IRON ORE -> SPLITTER + UNDERGROUND + CURVES -> FURNACES -> GEARS & CHEST ---
  w.placeEntity(ENT_MINER, 2, 13, DIR_E);
  w.placeEntity(ENT_MINER, 2, 16, DIR_E);
  w.placeEntity(ENT_BELT, 4, 13, DIR_E);
  w.placeEntity(ENT_BELT, 5, 13, DIR_E);
  w.placeEntity(ENT_BELT, 6, 13, DIR_E);
  w.placeEntity(ENT_BELT, 7, 13, DIR_E);
  w.placeEntity(ENT_BELT, 4, 16, DIR_E);
  w.placeEntity(ENT_BELT, 5, 16, DIR_E);
  w.placeEntity(ENT_BELT, 6, 16, DIR_N);
  w.placeEntity(ENT_BELT, 6, 15, DIR_N);
  w.placeEntity(ENT_BELT, 6, 14, DIR_N);

  w.placeEntity(ENT_SPLITTER, 8, 13, DIR_E);
  w.placeEntity(ENT_BELT, 9, 13, DIR_E);
  w.placeEntity(ENT_UG_IN, 10, 13, DIR_E);
  w.placeEntity(ENT_UG_OUT, 14, 13, DIR_E);
  for (let x = 15; x <= 20; x++) w.placeEntity(ENT_BELT, x, 13, DIR_E);
  for (let x = 9; x <= 17; x++) w.placeEntity(ENT_BELT, x, 14, DIR_E);

  w.placeEntity(ENT_FURNACE, 15, 10, 0);
  w.placeEntity(ENT_INSERTER, 15, 12, DIR_N);
  w.placeEntity(ENT_FURNACE, 18, 10, 0);
  w.placeEntity(ENT_INSERTER, 18, 12, DIR_N);

  w.placeEntity(ENT_INSERTER, 15, 9, DIR_N);
  w.placeEntity(ENT_INSERTER, 18, 9, DIR_N);
  for (let x = 15; x <= 28; x++) w.placeEntity(ENT_BELT, x, 8, DIR_E);

  w.placeEntity(ENT_INSERTER, 21, 9, DIR_S);
  w.placeEntity(ENT_ASSEMBLER, 21, 10, 0, { recipeId: RECIPE_BY_KEY.iron_gear.id });
  w.placeEntity(ENT_INSERTER, 24, 11, DIR_E);
  for (let y = 11; y <= 20; y++) w.placeEntity(ENT_BELT, 25, y, DIR_S);

  w.placeEntity(ENT_INSERTER, 29, 8, DIR_E);
  w.placeEntity(ENT_CHEST, 30, 8, 0);

  // --- 3. COPPER ORE -> FURNACES -> COPPER PLATES -> RED SCIENCE -> LAB ---
  w.placeEntity(ENT_MINER, 2, 25, DIR_E);
  for (let x = 4; x <= 14; x++) w.placeEntity(ENT_BELT, x, 25, DIR_E);
  w.placeEntity(ENT_FURNACE, 11, 22, 0);
  w.placeEntity(ENT_INSERTER, 11, 24, DIR_N);
  w.placeEntity(ENT_FURNACE, 14, 22, 0);
  w.placeEntity(ENT_INSERTER, 14, 24, DIR_N);
  w.placeEntity(ENT_INSERTER, 11, 21, DIR_N);
  w.placeEntity(ENT_INSERTER, 14, 21, DIR_N);
  for (let x = 11; x <= 24; x++) w.placeEntity(ENT_BELT, x, 20, DIR_E);
  for (let y = 21; y <= 24; y++) w.placeEntity(ENT_BELT, 25, y, DIR_S);

  w.placeEntity(ENT_FAST_INSERTER, 26, 22, DIR_E);
  w.placeEntity(ENT_ASSEMBLER, 27, 21, 0, { recipeId: RECIPE_BY_KEY.red_science.id });

  w.placeEntity(ENT_INSERTER, 30, 22, DIR_E);
  for (let x = 31; x <= 36; x++) w.placeEntity(ENT_BELT, x, 22, DIR_E);
  w.placeEntity(ENT_INSERTER, 33, 21, DIR_N);
  w.placeEntity(ENT_LAB, 32, 18, 0);
  w.placeEntity(ENT_INSERTER, 37, 22, DIR_E);
  w.placeEntity(ENT_CHEST, 38, 22, 0);

  // Stone miner -> direct furnace -> chest
  w.placeEntity(ENT_MINER, 2, 35, DIR_E);
  w.placeEntity(ENT_FURNACE, 4, 35, 0);
  w.placeEntity(ENT_INSERTER, 6, 35, DIR_E);
  w.placeEntity(ENT_CHEST, 7, 35, 0);

  // Place Power Poles AFTER buildings on open tiles (with slight fallback search) so every machine is powered!
  for (let gy = 5; gy <= 37; gy += 6) {
    for (let gx = 5; gx <= 39; gx += 6) {
      let placed = false;
      for (let r = 0; r <= 2 && !placed; r++) {
        for (let dy = -r; dy <= r && !placed; dy++) {
          for (let dx = -r; dx <= r && !placed; dx++) {
            if (w.canPlace(ENT_POLE, gx + dx, gy + dy, 0)) {
              w.placeEntity(ENT_POLE, gx + dx, gy + dy, 0);
              placed = true;
            }
          }
        }
      }
    }
  }

  ensureRebuilt(w);
  return w;
}

// Check 6: 100,000-Tick Per-Tick Conservation Law + Zero Overlap
async function testConservation100k(onProgress) {
  const world = buildVerificationFactory();
  const TOTAL_TICKS = 100000;
  let failedTicks = 0;
  let firstFailTick = -1;
  let maxDelta = 0;
  let totalOverlapViolations = 0;
  let totalBoundsViolations = 0;
  let lastAudit = null;

  for (let t = 1; t <= TOTAL_TICKS; t++) {
    stepTick(world);
    const a = auditConservation(world);
    lastAudit = a;
    if (!a.ok) {
      failedTicks++;
      if (firstFailTick === -1) firstFailTick = t;
      if (a.maxDelta > maxDelta) maxDelta = a.maxDelta;
      totalOverlapViolations += a.overlapViolations;
      totalBoundsViolations += a.boundsViolations;
    }
    if (t % 5000 === 0) {
      if (onProgress) onProgress(`보존 법칙 검증 중... (${(t / 1000).toFixed(0)}k / 100k 틱)`);
      await yieldFrame();
    }
  }

  // Ensure meaningful activity happened across all categories
  const activeEnough =
    lastAudit.totalProduced > 2000 &&
    lastAudit.totalConsumed > 500 &&
    lastAudit.totalBelts > 0 &&
    lastAudit.totalMachines > 0 &&
    lastAudit.totalChests > 0;

  const pass = failedTicks === 0 && totalOverlapViolations === 0 && totalBoundsViolations === 0 && activeEnough;
  return {
    name: '10만 틱 매 틱 보존 법칙 & 비겹침',
    pass,
    measured: `위반 ${failedTicks}회/100,000틱 (겹침 ${totalOverlapViolations}, 생산=${lastAudit.totalProduced}, 소비=${lastAudit.totalConsumed}, 벨트=${lastAudit.totalBelts}, 기계=${lastAudit.totalMachines}, 상자=${lastAudit.totalChests})`,
    expected: '위반 0회/100,000틱 (매 틱 생산=소비+벨트+기계+상자)',
  };
}

// Check 7: Save -> Load -> 10,000-Tick Bit-for-Bit Equivalence
async function testSaveLoad10k(onProgress) {
  const orig = buildVerificationFactory();
  // Warm up 1,500 ticks so all belts, inserters, splitters, machines are mid-cycle
  for (let t = 0; t < 1500; t++) stepTick(orig);

  const savedJson = serializeWorld(orig);
  const loaded = deserializeWorld(savedJson);

  // Immediately verify tick-0 equivalence after load
  const d0Orig = computeStateDigest(orig);
  const d0Load = computeStateDigest(loaded);
  const immediateMatch = d0Orig.raw === d0Load.raw;

  const RUN_TICKS = 10000;
  for (let t = 1; t <= RUN_TICKS; t++) {
    stepTick(orig);
    stepTick(loaded);
    if (t % 2500 === 0) {
      if (onProgress) onProgress(`저장/불러오기 동등성 검증 중... (${t} / ${RUN_TICKS} 틱)`);
      await yieldFrame();
    }
  }

  const d1Orig = computeStateDigest(orig);
  const d1Load = computeStateDigest(loaded);
  const exactMatch = immediateMatch && d1Orig.raw === d1Load.raw;

  // Count first difference if any (for clear debugging)
  let diffDetail = '차이 0건';
  if (!exactMatch) {
    for (let i = 0; i < Math.max(d1Orig.raw.length, d1Load.raw.length); i++) {
      if (d1Orig.raw[i] !== d1Load.raw[i]) {
        diffDetail = `offset ${i}: orig='${d1Orig.raw.slice(i, i + 24)}' vs load='${d1Load.raw.slice(i, i + 24)}'`;
        break;
      }
    }
  }

  return {
    name: '저장 후 불러오기 1만 틱 동등성',
    pass: exactMatch,
    measured: `원본 #${d1Orig.hash} vs 복원 #${d1Load.hash} (${diffDetail}, 총 ${orig.tick}틱)`,
    expected: '10,000틱 후 상태 해시 및 전체 상태 100% 일치',
  };
}

async function runAllVerificationChecks(onProgress = null) {
  const checks = [];
  const tStart = performance.now();

  if (onProgress) onProgress('직선 벨트 처리량 검증 중...');
  await yieldFrame();
  checks.push(testStraightBelt());

  if (onProgress) onProgress('곡선 벨트 처리량 검증 중...');
  await yieldFrame();
  checks.push(testCurvedBelt());

  if (onProgress) onProgress('합류(사이드로딩) 처리량 검증 중...');
  await yieldFrame();
  checks.push(testSideLoadMerge());

  if (onProgress) onProgress('분배기 처리량 검증 중...');
  await yieldFrame();
  checks.push(testSplitter());

  if (onProgress) onProgress('지하 벨트 처리량 검증 중...');
  await yieldFrame();
  checks.push(testUndergroundBelt());

  checks.push(await testConservation100k(onProgress));
  checks.push(await testSaveLoad10k(onProgress));

  const elapsedMs = Math.round(performance.now() - tStart);
  return {
    done: true,
    allPass: checks.every(c => c.pass),
    elapsedMs,
    checks,
  };
}

// Render verification report overlay on screen & set window.__verify
async function runVerifyModeUI() {
  window.__verify = { done: false, checks: [] };

  const root = document.createElement('div');
  root.id = 'verify-screen';
  root.innerHTML = `
    <div class="verify-card">
      <div class="verify-header">
        <h1>벨트 위의 공장 — 자동 검증 모드 (<code>?verify=1</code>)</h1>
        <p id="verify-status">검사를 준비하는 중...</p>
      </div>
      <table class="verify-table">
        <thead>
          <tr>
            <th>검증 항목</th>
            <th>결과</th>
            <th>측정값</th>
            <th>기대값</th>
          </tr>
        </thead>
        <tbody id="verify-tbody">
          <tr><td colspan="4" class="verify-loading">시뮬레이션 실행 중...</td></tr>
        </tbody>
      </table>
      <div class="verify-footer">
        <span id="verify-summary"></span>
        <div class="verify-actions">
          <button id="verify-btn-play" class="btn">새 게임 시작</button>
          <button id="verify-btn-demo" class="btn btn-primary">대형 데모 공장 (?demo=1)</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  document.getElementById('verify-btn-play').onclick = () => {
    window.location.search = '';
  };
  document.getElementById('verify-btn-demo').onclick = () => {
    window.location.search = '?demo=1';
  };

  const statusEl = document.getElementById('verify-status');
  const tbody = document.getElementById('verify-tbody');
  const summaryEl = document.getElementById('verify-summary');

  const result = await runAllVerificationChecks((msg) => {
    statusEl.textContent = msg;
  });

  tbody.innerHTML = '';
  for (const c of result.checks) {
    const tr = document.createElement('tr');
    tr.className = c.pass ? 'row-pass' : 'row-fail';
    tr.innerHTML = `
      <td><strong>${c.name}</strong></td>
      <td><span class="badge ${c.pass ? 'badge-pass' : 'badge-fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
      <td><code>${c.measured}</code></td>
      <td><code>${c.expected}</code></td>
    `;
    tbody.appendChild(tr);
  }

  const passCount = result.checks.filter(c => c.pass).length;
  statusEl.textContent = result.allPass
    ? `모든 검증 통과! (${passCount}/${result.checks.length}, 소요 ${(result.elapsedMs / 1000).toFixed(2)}초)`
    : `일부 검증 실패 (${passCount}/${result.checks.length})`;
  summaryEl.textContent = `window.__verify 설정 완료 · 총 ${(result.elapsedMs / 1000).toFixed(2)}초`;

  window.__verify = {
    done: true,
    checks: result.checks.map(({ name, pass, measured, expected }) => ({
      name, pass, measured, expected,
    })),
  };
}

// ===== ui.js =====
// Reactive Factory HUD, Objective Strip, Build Toolbar, Machine Inspector & Recipe Picker,
// Bottleneck Diagnosis Panel, Tech Tree Modal, Save/Load, and Rocket Launch Victory Overlay.



const SAVE_STORAGE_KEY = 'belt_factory_save_v1';

function buildingIconKey(type) {
  const def = BUILDINGS[type];
  if (!def) return 'white';
  if (def.isSplitter) return def.speed > 8 ? 'belt2_splitter' : 'belt1_splitter';
  if (def.isUG) return `${def.speed > 8 ? 'belt2' : 'belt1'}_ug_${def.ugDir}`;
  if (def.isBelt) return `${def.speed > 8 ? 'belt2' : 'belt1'}_straight_0`;
  if (def.isInserter) return `${type === ENT_FAST_INSERTER ? 'ins2' : 'ins1'}_base`;
  return type;
}

class FactoryUI {
  constructor(world, renderer, editor, sound, atlas, hooks) {
    this.world = world;
    this.renderer = renderer;
    this.editor = editor;
    this.sound = sound;
    this.atlas = atlas;
    this.hooks = hooks; // { onLoadWorld, onTogglePause, onSetSpeed, onResetGame, isDemo }

    this.selectedEnt = null;
    this.techModalOpen = false;
    this.showPerf = !!hooks.isDemo;
    this.victoryShown = false;
    this.toastTimer = null;

    this._buildDOM();
    this._renderToolbar();
    this.refreshFast(60, 0.2);
  }

  setWorld(newWorld) {
    this.world = newWorld;
    this.selectedEnt = null;
    this.victoryShown = false;
    this._renderToolbar();
    this._renderInspector();
    this._renderTechModal();
  }

  showToast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.classList.remove('visible');
    }, 2400);
  }

  onSelectEntity(ent) {
    this.selectedEnt = ent;
    this._renderInspector();
  }

  onToolChange() {
    this._updateToolbarSelection();
  }

  onUndoRedoChange(canUndo, canRedo) {
    this.btnUndo.disabled = !canUndo;
    this.btnRedo.disabled = !canRedo;
  }

  toggleBottleneck() {
    this.renderer.bottleneckMode = !this.renderer.bottleneckMode;
    this.btnBottleneck.classList.toggle('active-alert', this.renderer.bottleneckMode);
    this.elBottleneckPanel.classList.toggle('hidden', !this.renderer.bottleneckMode);
    this.sound.playRotate();
    if (this.renderer.bottleneckMode) this._renderBottleneckPanel();
    this.showToast(this.renderer.bottleneckMode ? '병목 오버레이 켜짐 (B)' : '병목 오버레이 꺼짐');
  }

  toggleTechModal() {
    this.techModalOpen = !this.techModalOpen;
    this.elTechModal.classList.toggle('hidden', !this.techModalOpen);
    if (this.techModalOpen) this._renderTechModal();
  }

  togglePerf() {
    this.showPerf = !this.showPerf;
    this.elPerf.classList.toggle('hidden', !this.showPerf);
  }

  _buildDOM() {
    const hud = document.getElementById('hud');
    hud.innerHTML = `
      <!-- Top Bar -->
      <div class="hud-top">
        <div class="hud-top-left">
          <div class="goal-strip" id="goal-strip" title="클릭하면 추천 건물을 바로 선택해요">
            <span class="goal-badge">목표</span>
            <span class="goal-text" id="goal-text"></span>
          </div>
          <div class="perf-pill ${this.showPerf ? '' : 'hidden'}" id="perf-pill">
            <span id="perf-fps">60 fps</span>
            <span class="sep">·</span>
            <span id="perf-sim">0.2ms</span>
            <span class="sep">·</span>
            <span id="perf-items">벨트 0</span>
            <span class="sep">·</span>
            <span id="perf-machines">기계 0</span>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="stat-pill" id="power-pill" title="전체 전력 공급 / 수요">
            <span class="pill-icon">⚡</span>
            <div class="pill-body">
              <div class="pill-row"><span id="power-text">240 / 0 kW</span><strong id="power-pct">100%</strong></div>
              <div class="bar-track"><div class="bar-fill" id="power-bar" style="width:100%"></div></div>
            </div>
          </div>

          <button class="stat-pill clickable" id="tech-pill" title="클릭해 연구 기술 선택 (T)">
            <span class="pill-icon">🔬</span>
            <div class="pill-body">
              <div class="pill-row"><span id="tech-name">물류 확장</span><strong id="tech-count">0/15</strong></div>
              <div class="bar-track"><div class="bar-fill tech" id="tech-bar" style="width:0%"></div></div>
            </div>
          </button>

          <div class="stat-pill hidden" id="rocket-pill" title="로켓 조립 진행도">
            <span class="pill-icon">🚀</span>
            <div class="pill-body">
              <div class="pill-row"><span id="rocket-text">로켓 부품</span><strong id="rocket-count">0/50</strong></div>
              <div class="bar-track"><div class="bar-fill rocket" id="rocket-bar" style="width:0%"></div></div>
            </div>
          </div>
        </div>

        <div class="hud-top-right">
          <button class="hud-btn" id="btn-bottleneck" title="공장 전체 병목 오버레이 켜기/끄기 (B)">🔍 병목 <kbd>B</kbd></button>
          <button class="hud-btn" id="btn-power-grid" title="전력망 공급 범위 보기 (P)">⚡ 전력망</button>
          <div class="btn-group">
            <button class="hud-btn" id="btn-copy" title="영역 복사 블루프린트 (Ctrl+C)">📋 복사</button>
            <button class="hud-btn" id="btn-paste" title="블루프린트 붙여넣기 (Ctrl+V)">📌 붙이기</button>
            <button class="hud-btn" id="btn-undo" title="실행 취소 (Ctrl+Z)" disabled>↩</button>
            <button class="hud-btn" id="btn-redo" title="다시 실행 (Ctrl+Y)" disabled>↪</button>
          </div>
          <div class="btn-group">
            <button class="hud-btn" id="btn-speed" title="시뮬레이션 속도 전환">▶ 1×</button>
            <button class="hud-btn" id="btn-save" title="공장 저장 (로컬 저장소)">💾 저장</button>
            <button class="hud-btn" id="btn-load" title="저장된 공장 불러오기">📂 불러오기</button>
            <button class="hud-btn" id="btn-mute" title="효과음 켜기/끄기">🔊</button>
          </div>
          <button class="hud-btn accent" id="btn-mode-switch" title="대형 데모 공장 또는 새 게임으로 전환">
            ${this.hooks.isDemo ? '🌱 새 공장' : '🏭 대형 데모'}
          </button>
        </div>
      </div>

      <!-- Bottleneck Summary Panel (shown when B overlay active) -->
      <div class="floating-panel left hidden" id="bottleneck-panel">
        <div class="panel-title">
          <span>🔍 공장 전체 병목 진단</span>
          <button class="icon-close" id="btn-close-bottleneck">✕</button>
        </div>
        <div class="bn-legend">
          <span class="dot red"></span>재료/연료 부족
          <span class="dot purple"></span>출력 막힘
          <span class="dot yellow"></span>전력 부족
          <span class="dot green"></span>정상 가동
        </div>
        <div class="bn-counts" id="bn-counts"></div>
        <div class="bn-list" id="bn-list"></div>
      </div>

      <!-- Right Inspector Drawer -->
      <div class="floating-panel right hidden" id="inspector-panel"></div>

      <!-- Tech Tree Modal -->
      <div class="modal-backdrop hidden" id="tech-modal">
        <div class="modal-card">
          <div class="panel-title">
            <span>🔬 기술 연구 트리 (연구소에서 과학 팩을 소비해 해금)</span>
            <button class="icon-close" id="btn-close-tech">✕</button>
          </div>
          <div class="tech-grid" id="tech-grid"></div>
        </div>
      </div>

      <!-- Rocket Launch Victory Modal -->
      <div class="modal-backdrop hidden" id="victory-modal">
        <div class="modal-card victory">
          <h2>🚀 로켓 발사 성공!</h2>
          <p id="victory-stats"></p>
          <div class="victory-actions">
            <button class="hud-btn accent" id="btn-victory-continue">계속 플레이하기</button>
            <button class="hud-btn" id="btn-victory-demo">대형 공장 데모 보기 (?demo=1)</button>
          </div>
        </div>
      </div>

      <!-- Minimap Container -->
      <div class="minimap-wrap" title="클릭하거나 드래그해 카메라 이동">
        <canvas id="minimap-canvas" width="168" height="168"></canvas>
      </div>

      <!-- Bottom Build Bar + Contextual Hint -->
      <div class="hud-bottom">
        <div class="hint-bar" id="hint-bar">
          벨트 드래그 연결 · <kbd>Shift</kbd> 직선 · <kbd>R</kbd> 회전 · <kbd>Q</kbd> 스포이드 · <kbd>Ctrl+C/V</kbd> 블루프린트 · <kbd>Ctrl+Z</kbd> 취소 · <kbd>B</kbd> 병목 · <kbd>WASD</kbd>/휠 이동
        </div>
        <div class="toolbar" id="toolbar"></div>
      </div>

      <div class="toast" id="toast"></div>
    `;

    this.elGoalStrip = document.getElementById('goal-strip');
    this.elGoalText = document.getElementById('goal-text');
    this.elPerf = document.getElementById('perf-pill');
    this.elPerfFps = document.getElementById('perf-fps');
    this.elPerfSim = document.getElementById('perf-sim');
    this.elPerfItems = document.getElementById('perf-items');
    this.elPerfMachines = document.getElementById('perf-machines');

    this.elPowerPill = document.getElementById('power-pill');
    this.elPowerText = document.getElementById('power-text');
    this.elPowerPct = document.getElementById('power-pct');
    this.elPowerBar = document.getElementById('power-bar');

    this.elTechName = document.getElementById('tech-name');
    this.elTechCount = document.getElementById('tech-count');
    this.elTechBar = document.getElementById('tech-bar');

    this.elRocketPill = document.getElementById('rocket-pill');
    this.elRocketText = document.getElementById('rocket-text');
    this.elRocketCount = document.getElementById('rocket-count');
    this.elRocketBar = document.getElementById('rocket-bar');

    this.btnBottleneck = document.getElementById('btn-bottleneck');
    this.btnPowerGrid = document.getElementById('btn-power-grid');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnRedo = document.getElementById('btn-redo');
    this.btnSpeed = document.getElementById('btn-speed');
    this.btnMute = document.getElementById('btn-mute');

    this.elBottleneckPanel = document.getElementById('bottleneck-panel');
    this.elBnCounts = document.getElementById('bn-counts');
    this.elBnList = document.getElementById('bn-list');
    this.elInspector = document.getElementById('inspector-panel');
    this.elTechModal = document.getElementById('tech-modal');
    this.elTechGrid = document.getElementById('tech-grid');
    this.elVictoryModal = document.getElementById('victory-modal');
    this.elVictoryStats = document.getElementById('victory-stats');
    this.elToolbar = document.getElementById('toolbar');
    this.elHintBar = document.getElementById('hint-bar');
    this.elToast = document.getElementById('toast');

    // Bind button events
    this.btnBottleneck.onclick = () => this.toggleBottleneck();
    document.getElementById('btn-close-bottleneck').onclick = () => this.toggleBottleneck();
    this.btnPowerGrid.onclick = () => {
      this.renderer.showPowerGrid = !this.renderer.showPowerGrid;
      this.btnPowerGrid.classList.toggle('active', this.renderer.showPowerGrid);
    };
    document.getElementById('tech-pill').onclick = () => this.toggleTechModal();
    document.getElementById('btn-close-tech').onclick = () => this.toggleTechModal();
    this.elTechModal.onclick = (e) => { if (e.target === this.elTechModal) this.toggleTechModal(); };

    document.getElementById('btn-copy').onclick = () => this.editor.startCopyMode('copy');
    document.getElementById('btn-paste').onclick = () => this.editor.equipClipboard();
    this.btnUndo.onclick = () => this.editor.undo();
    this.btnRedo.onclick = () => this.editor.redo();

    let speedIdx = 0;
    const speeds = [1, 2, 4, 0];
    const speedLabels = ['▶ 1×', '⏩ 2×', '⏭ 4×', '⏸ 정지'];
    this.btnSpeed.onclick = () => {
      speedIdx = (speedIdx + 1) % speeds.length;
      this.btnSpeed.textContent = speedLabels[speedIdx];
      this.btnSpeed.classList.toggle('active', speeds[speedIdx] !== 1);
      if (this.hooks.onSetSpeed) this.hooks.onSetSpeed(speeds[speedIdx]);
    };

    document.getElementById('btn-save').onclick = () => this._saveFactory();
    document.getElementById('btn-load').onclick = () => this._loadFactory();
    this.btnMute.onclick = () => {
      const m = this.sound.toggleMute();
      this.btnMute.textContent = m ? '🔇' : '🔊';
    };
    document.getElementById('btn-mode-switch').onclick = () => {
      window.location.search = this.hooks.isDemo ? '' : '?demo=1';
    };

    document.getElementById('btn-victory-continue').onclick = () => {
      this.elVictoryModal.classList.add('hidden');
    };
    document.getElementById('btn-victory-demo').onclick = () => {
      window.location.search = '?demo=1';
    };

    this._goalActionTool = null;
    this.elGoalStrip.onclick = () => {
      if (this._goalActionTool === 'tech') {
        this.toggleTechModal();
      } else if (this._goalActionTool) {
        this.editor.selectTool(this._goalActionTool);
      }
    };

    // F3 toggles perf overlay
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3') {
        e.preventDefault();
        this.togglePerf();
      }
    });
  }

  _saveFactory() {
    try {
      const json = serializeWorld(this.world);
      localStorage.setItem(SAVE_STORAGE_KEY, json);
      this.sound.playBlueprint();
      this.showToast(`공장 저장 완료 (${Math.round(json.length / 1024)} KB, 틱 ${this.world.tick})`);
    } catch (err) {
      this.sound.playError();
      this.showToast('저장 실패: ' + err.message);
    }
  }

  _loadFactory() {
    try {
      const json = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!json) {
        this.sound.playError();
        this.showToast('저장된 공장이 없습니다. 먼저 저장하세요.');
        return;
      }
      const loaded = deserializeWorld(json);
      if (this.hooks.onLoadWorld) this.hooks.onLoadWorld(loaded);
      this.sound.playTechComplete();
      this.showToast(`공장 불러오기 완료 (틱 ${loaded.tick}, 기계 ${loaded.machines.length}대)`);
    } catch (err) {
      this.sound.playError();
      this.showToast('불러오기 실패: ' + err.message);
    }
  }

  _renderToolbar() {
    this.elToolbar.innerHTML = '';
    this.toolButtons = new Map();

    for (const type of TOOLBAR_ORDER) {
      const def = BUILDINGS[type];
      const unlocked = this.world.isTechUnlocked(def.tech);
      const btn = document.createElement('button');
      btn.className = `tool-btn ${unlocked ? '' : 'locked'}`;
      btn.dataset.type = type;
      const techReq = def.tech ? TECH_BY_ID[def.tech]?.name : '';
      btn.title = unlocked
        ? `${def.name}${def.hotkey ? ` [${def.hotkey}]` : ''}\n${def.desc}`
        : `${def.name} (잠김 — '${techReq}' 연구로 해금)`;

      const iconUrl = this.atlas.getIconDataURL(buildingIconKey(type));
      btn.innerHTML = `
        ${def.hotkey ? `<span class="hotkey">${def.hotkey}</span>` : ''}
        <img src="${iconUrl}" alt="${def.short}" draggable="false" />
        <span class="tool-label">${def.short}</span>
        ${unlocked ? '' : '<span class="lock-mark">🔒</span>'}
      `;
      btn.onclick = () => {
        if (this.editor.tool === type) this.editor.clearCursor();
        else this.editor.selectTool(type);
      };
      this.elToolbar.appendChild(btn);
      this.toolButtons.set(type, btn);
    }
    this._updateToolbarSelection();
  }

  _updateToolbarSelection() {
    const cur = this.editor.tool;
    for (const [type, btn] of this.toolButtons) {
      const match = cur === type ||
        (type === ENT_UG_IN && cur === ENT_UG_OUT) ||
        (type === ENT_FAST_UG_IN && cur === ENT_FAST_UG_OUT);
      btn.classList.toggle('selected', match);
    }

    if (this.editor.blueprint) {
      this.elHintBar.innerHTML = `📌 <strong>블루프린트 배치 모드</strong> (${this.editor.blueprint.items.length}개) · 클릭 배치 · <kbd>R</kbd> 전체 회전 · <kbd>우클릭/Esc</kbd> 취소`;
    } else if (this.editor.copyMode) {
      this.elHintBar.innerHTML = `📋 <strong>영역 ${this.editor.copyMode === 'cut' ? '잘라내기' : '복사'}</strong> · 드래그해 건물 선택 · <kbd>Esc</kbd> 취소`;
    } else if (cur) {
      const def = BUILDINGS[cur];
      this.elHintBar.innerHTML = `<strong>${def.name}</strong> (${DIR_NAMES[this.editor.dir]}) — ${def.desc} · <kbd>R</kbd> 회전${def.isUG ? ' · <kbd>F</kbd> 입구/출구 전환' : ''} · <kbd>우클릭/Esc</kbd> 해제`;
    } else {
      this.elHintBar.innerHTML = `건물 클릭해 상태 확인 · 벨트 드래그 연결 · <kbd>R</kbd> 회전 · <kbd>Q</kbd> 스포이드 · <kbd>Ctrl+C/V</kbd> 블루프린트 · <kbd>Ctrl+Z</kbd> 취소 · <kbd>B</kbd> 병목`;
    }
  }

  _computeNextGoal() {
    const w = this.world;
    if (w.rocketsLaunched > 0) {
      return { text: `로켓 ${w.rocketsLaunched}회 발사 달성! 공장을 확장해 더 빠르게 발사하세요`, tool: null, highlight: null };
    }
    const hasMiner = w.machines.some(m => m.type === ENT_MINER);
    if (!hasMiner) {
      return { text: '광맥(철·석탄) 위에 채굴기 [6] 를 놓으세요 (착륙선 근처 자동 전력)', tool: ENT_MINER, highlight: ENT_MINER };
    }
    const hasBelt = w.entityList.some(e => BUILDINGS[e.type].isBelt);
    if (!hasBelt) {
      return { text: '채굴기 화살표 앞에서 벨트 [1] 를 드래그해 광석을 옮기세요', tool: ENT_BELT, highlight: ENT_BELT };
    }
    const hasFurnace = w.machines.some(m => m.type === ENT_FURNACE);
    if (!hasFurnace) {
      return { text: '제련로 [7] + 집게 팔 [4] 로 광석을 철판·구리판으로 제련하세요', tool: ENT_FURNACE, highlight: ENT_FURNACE };
    }
    if (w.produced[ITEM_IRON_PLATE] === 0 && w.produced[ITEM_COPPER_PLATE] === 0) {
      return { text: '전봇대 [0] 로 착륙선 전력을 연결하고 집게 팔 [4] 로 제련로에 광석을 넣으세요', tool: ENT_POLE, highlight: ENT_POLE };
    }
    const hasGen = w.machines.some(m => m.type === ENT_GENERATOR || m.type === 'turbine');
    const lowNet = w.powerNets.some(n => n.demandKW > 0 && n.satisfaction < 0.95);
    if (!hasGen || lowNet) {
      return { text: '석탄 발전기 [9] 를 배치하고 석탄을 공급해 전력을 늘리세요 (부족 시 공장 감속)', tool: ENT_GENERATOR, highlight: ENT_GENERATOR };
    }
    const hasAsm = w.machines.some(m => m.type === ENT_ASSEMBLER);
    if (!hasAsm) {
      return { text: '조립기 [8] 를 배치해 클릭 후 톱니바퀴·자동화 과학 팩을 생산하세요', tool: ENT_ASSEMBLER, highlight: ENT_ASSEMBLER };
    }
    const hasLab = w.machines.some(m => m.type === ENT_LAB);
    if (!hasLab) {
      return { text: '연구소를 짓고 자동화 과학 팩을 투입해 분배기·지하벨트 기술을 연구하세요', tool: ENT_LAB, highlight: ENT_LAB };
    }
    if (!w.isTechUnlocked('rocketry')) {
      const cur = w.activeTech ? TECH_BY_ID[w.activeTech] : null;
      if (cur) {
        return { text: `연구 진행 중: ${cur.name} (${w.techProgress[cur.id]}/${cur.cost}) — 병목 확인 [B]`, tool: 'tech', highlight: null };
      }
      return { text: '상단 기술 연구 [T] 를 열어 다음 기술을 선택하세요', tool: 'tech', highlight: null };
    }
    const silo = w.machines.find(m => m.type === ENT_SILO);
    if (!silo) {
      return { text: '최종 목표! 로켓 발사대를 짓고 강철·엔진·고급 회로·로켓 연료를 공급하세요', tool: ENT_SILO, highlight: ENT_SILO };
    }
    return {
      text: `로켓 조립 중 (${silo.rocketParts}/${ROCKET_PARTS_REQUIRED}) — 4종 재료를 발사대에 공급해 발사하세요!`,
      tool: null,
      highlight: null,
    };
  }

  _renderTechModal() {
    this.elTechGrid.innerHTML = '';
    for (const tech of TECHS) {
      const done = this.world.unlockedTechs.has(tech.id);
      const active = this.world.activeTech === tech.id;
      const canStart = !done && tech.prereqs.every(p => this.world.unlockedTechs.has(p));
      const prog = this.world.techProgress[tech.id] || 0;
      const pct = Math.min(100, Math.round((prog / tech.cost) * 100));

      const card = document.createElement('div');
      card.className = `tech-card ${done ? 'done' : active ? 'active' : canStart ? 'avail' : 'locked'}`;
      const packHtml = tech.packs.map(pid => {
        const url = this.atlas.getIconDataURL(`item_${pid}`);
        return `<span class="pack-chip"><img src="${url}" /> ${ITEMS[pid].name} ×${tech.cost}</span>`;
      }).join('');

      card.innerHTML = `
        <div class="tech-head">
          <strong>${tech.name}</strong>
          <span class="tech-badge">${done ? '완료' : active ? '연구 중' : canStart ? '선택 가능' : '선행 필요'}</span>
        </div>
        <p class="tech-desc">${tech.desc}</p>
        <div class="tech-packs">${packHtml}</div>
        <div class="tech-unlocks">해금: ${tech.unlocks.join(', ')}</div>
        <div class="bar-track"><div class="bar-fill tech" style="width:${pct}%"></div></div>
        <div class="tech-foot">
          <span>${prog} / ${tech.cost}</span>
          ${(!done && canStart && !active) ? '<button class="hud-btn accent btn-pick-tech">연구 시작</button>' : ''}
        </div>
      `;
      const pickBtn = card.querySelector('.btn-pick-tech');
      if (pickBtn) {
        pickBtn.onclick = () => {
          this.world.activeTech = tech.id;
          this.sound.playRotate();
          this._renderTechModal();
          this.showToast(`연구 목표 설정: ${tech.name}`);
        };
      }
      this.elTechGrid.appendChild(card);
    }
  }

  _renderBottleneckPanel() {
    const rep = getBottleneckReport(this.world);
    const c = rep.counts;
    this.elBnCounts.innerHTML = `
      <div class="bn-stat ok"><span>정상</span><strong>${c.working}</strong></div>
      <div class="bn-stat red"><span>재료/연료</span><strong>${c.noInput + c.noFuel}</strong></div>
      <div class="bn-stat purple"><span>출력 막힘</span><strong>${c.outputFull}</strong></div>
      <div class="bn-stat yellow"><span>전력 부족</span><strong>${c.noPower + c.lowPower}</strong></div>
      <div class="bn-stat orange"><span>정체 벨트</span><strong>${c.stalledBelts}</strong></div>
    `;

    this.elBnList.innerHTML = '';
    if (rep.topIssues.length === 0) {
      this.elBnList.innerHTML = '<div class="bn-empty">✅ 주요 병목이 감지되지 않았습니다!</div>';
      return;
    }
    for (const iss of rep.topIssues) {
      const row = document.createElement('div');
      row.className = `bn-issue kind-${iss.kind}`;
      row.innerHTML = `
        <span class="bn-label">${iss.label}</span>
        <button class="hud-btn small">이동</button>
      `;
      row.querySelector('button').onclick = () => {
        this.editor.jumpTo(iss.x, iss.y, Math.max(28, this.renderer.zoom));
      };
      this.elBnList.appendChild(row);
    }
  }

  _renderInspector() {
    const ent = this.selectedEnt;
    if (!ent || !this.world.entities.has(ent.id)) {
      this.elInspector.classList.add('hidden');
      return;
    }
    this.elInspector.classList.remove('hidden');

    const def = BUILDINGS[ent.type];
    const stInfo = STATUS_INFO[ent.status] || STATUS_INFO[0];
    const iconUrl = this.atlas.getIconDataURL(buildingIconKey(ent.type));

    let bodyHtml = '';

    // Status diagnosis ("왜 멈췄지?")
    if (def.isMachine || def.isInserter) {
      const net = ent.netId !== -1 ? this.world.powerNets[ent.netId] : null;
      const powerText = def.powerKW > 0
        ? (net
          ? `전력망 #${net.id + 1}: ${Math.round(net.satisfaction * 100)}% (${Math.round(net.supplyKW)} / ${Math.round(net.demandKW)} kW)`
          : '전력망 미연결 (주변에 전봇대 배치 필요)')
        : (def.isGenerator
          ? `발전 출력: ${def.genKW} kW${def.isFreeSolar ? ' (무한 태양광)' : ''}`
          : '전력 불필요');

      bodyHtml += `
        <div class="diag-banner" style="border-left: 4px solid ${stInfo.color}">
          <div class="diag-title" style="color:${stInfo.color}">${stInfo.label}</div>
          <div class="diag-detail">${ent.statusDetail || stInfo.label}</div>
        </div>
        <div class="insp-meta">${powerText}</div>
      `;
    }

    // Machine progress & buffers
    if (def.isMachine && ent.type !== ENT_LANDING_POD) {
      let progPct = 0;
      if (ent.type === ENT_MINER) progPct = Math.min(100, Math.round(ent.progress / (def.mineTicks * WORK_SCALE) * 100));
      else if (ent.type === ENT_LAB) progPct = Math.min(100, Math.round(ent.progress / (def.labTicks * WORK_SCALE) * 100));
      else if (ent.recipeId >= 0) progPct = Math.min(100, Math.round(ent.progress / (RECIPES[ent.recipeId].ticks * WORK_SCALE) * 100));

      if (!def.isGenerator) {
        bodyHtml += `
          <div class="insp-section">
            <div class="insp-row"><span>작업 진행</span><span>${progPct}%</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${progPct}%"></div></div>
          </div>
        `;
      }

      if (ent.type === ENT_SILO) {
        const rPct = Math.round((ent.rocketParts / ROCKET_PARTS_REQUIRED) * 100);
        bodyHtml += `
          <div class="insp-section">
            <div class="insp-row"><span>🚀 로켓 조립</span><strong>${ent.rocketParts} / ${ROCKET_PARTS_REQUIRED} (${rPct}%)</strong></div>
            <div class="bar-track"><div class="bar-fill rocket" style="width:${rPct}%"></div></div>
          </div>
        `;
      }

      // Input & Output Inventory Chips
      const renderBuf = (buf, label) => {
        const chips = [];
        for (let i = 1; i < ITEM_COUNT; i++) {
          if (buf[i] > 0) {
            const url = this.atlas.getIconDataURL(`item_${i}`);
            chips.push(`<span class="item-chip"><img src="${url}" /> ${ITEMS[i].name} <strong>${buf[i]}</strong></span>`);
          }
        }
        return `<div class="insp-section"><div class="insp-sub">${label}</div><div class="chip-wrap">${chips.length ? chips.join('') : '<span class="muted">비어 있음</span>'}</div></div>`;
      };
      bodyHtml += renderBuf(ent.inBuf, '입력 버퍼');
      if (!def.isGenerator && ent.type !== ENT_LAB && ent.type !== ENT_MINER && ent.type !== ENT_SILO) {
        bodyHtml += renderBuf(ent.outBuf, '출력 버퍼');
      }
    }

    // Chest contents
    if (def.isChest) {
      const chips = [];
      for (let i = 1; i < ITEM_COUNT; i++) {
        if (ent.inv[i] > 0) {
          const url = this.atlas.getIconDataURL(`item_${i}`);
          chips.push(`<span class="item-chip"><img src="${url}" /> ${ITEMS[i].name} <strong>${ent.inv[i]}</strong></span>`);
        }
      }
      bodyHtml += `
        <div class="insp-section">
          <div class="insp-row"><span>보관량</span><strong>${ent.invTotal} / ${def.capacity}</strong></div>
          <div class="chip-wrap">${chips.length ? chips.join('') : '<span class="muted">비어 있음</span>'}</div>
        </div>
      `;
    }

    // Belt Lane Diagnostics
    if (def.isBelt) {
      const tidx = this.world.idx(ent.x, ent.y);
      const l0 = this.world.tileLine0[tidx];
      const l1 = this.world.tileLine1[tidx];
      const line0 = l0 !== -1 ? this.world.lines[l0] : null;
      const line1 = l1 !== -1 ? this.world.lines[l1] : null;
      const rate = def.speed > 8 ? '30개/초' : '15개/초';
      bodyHtml += `
        <div class="insp-section">
          <div class="insp-meta">방향: ${DIR_NAMES[ent.dir]} · 최대 처리량: ${rate} (2레인)</div>
          <div class="insp-row"><span>좌측 레인 라인 #${l0}</span><span>${line0 ? `${line0.count}개 ${line0.stalled ? '🔴 정체' : '🟢 이동'}` : '-'}</span></div>
          <div class="insp-row"><span>우측 레인 라인 #${l1}</span><span>${line1 ? `${line1.count}개 ${line1.stalled ? '🔴 정체' : '🟢 이동'}` : '-'}</span></div>
        </div>
      `;
    }

    // Inserter info
    if (def.isInserter) {
      const held = ent.heldItem ? ITEMS[ent.heldItem].name : '없음';
      bodyHtml += `<div class="insp-meta">방향: ${DIR_NAMES[ent.dir]} · 집고 있는 아이템: <strong>${held}</strong></div>`;
    }

    // Assembler Recipe Picker!
    let recipePickerHtml = '';
    if (ent.type === ENT_ASSEMBLER) {
      const craftRecipes = RECIPES.filter(r => r.category === 'craft');
      const itemsHtml = craftRecipes.map(r => {
        const unlocked = this.world.isTechUnlocked(r.tech);
        const sel = ent.recipeId === r.id;
        const outUrl = this.atlas.getIconDataURL(`item_${r.outputs[0][0]}`);
        const ingText = r.inputs.map(([id, q]) => `${ITEMS[id].name}×${q}`).join(' + ');
        return `
          <button class="recipe-btn ${sel ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-rid="${r.id}" ${unlocked ? '' : 'disabled'} title="${r.name}: ${ingText} → ${(r.ticks / 60).toFixed(1)}초">
            <img src="${outUrl}" />
            <div class="recipe-info">
              <div class="recipe-name">${r.name}</div>
              <div class="recipe-ing">${ingText}</div>
            </div>
          </button>
        `;
      }).join('');
      recipePickerHtml = `<div class="insp-section"><div class="insp-sub">생산 레시피 선택</div><div class="recipe-list">${itemsHtml}</div></div>`;
    }

    this.elInspector.innerHTML = `
      <div class="panel-title">
        <span class="insp-head"><img src="${iconUrl}" class="insp-icon" /> ${def.name} <small>(${ent.x},${ent.y})</small></span>
        <button class="icon-close" id="btn-close-insp">✕</button>
      </div>
      ${bodyHtml}
      ${recipePickerHtml}
    `;

    document.getElementById('btn-close-insp').onclick = () => {
      this.selectedEnt = null;
      this.editor.selectedEntId = -1;
      this.elInspector.classList.add('hidden');
    };

    if (ent.type === ENT_ASSEMBLER) {
      this.elInspector.querySelectorAll('.recipe-btn').forEach(btn => {
        btn.onclick = () => {
          const rid = Number(btn.dataset.rid);
          this.editor.setEntityRecipe(ent, rid);
          this._renderInspector();
        };
      });
    }
  }

  // Called ~6 times/sec from main loop to keep HUD live with negligible DOM cost
  refreshFast(fps, simMs) {
    const w = this.world;

    // Drain simulation events (tech complete, rocket launch!)
    while (w.events.length > 0) {
      const ev = w.events.shift();
      if (ev.type === 'tech_complete') {
        this.sound.playTechComplete();
        this.showToast(`🎉 기술 연구 완료: ${ev.name}! 새 건물/레시피가 해금되었어요.`);
        this._renderToolbar();
        if (this.techModalOpen) this._renderTechModal();
      } else if (ev.type === 'rocket_launch') {
        this.sound.playRocketLaunch();
        this.showToast(`🚀 로켓 발사!! (누적 ${ev.count}회)`);
        // Jump camera gently to launching silo if user wasn't looking at it
        const silo = w.entities.get(ev.siloId);
        if (silo) {
          this.editor.jumpTo(silo.x + 2.5, silo.y + 2.5, Math.max(24, Math.min(48, this.renderer.zoom)));
        }
      }
    }

    // Show victory modal once rocket clears screen after first launch
    if (w.rocketsLaunched > 0 && w.launchAnimTick === 0 && !this.victoryShown && !this.hooks.isDemo) {
      this.victoryShown = true;
      const mins = Math.floor(w.victoryTimeTicks / 3600);
      const secs = Math.floor((w.victoryTimeTicks % 3600) / 60);
      let totalProd = 0;
      for (let i = 1; i < ITEM_COUNT; i++) totalProd += w.produced[i];
      this.elVictoryStats.innerHTML = `
        클리어 시간: <strong>${mins}분 ${secs}초</strong> ·
        총 생산 아이템: <strong>${totalProd.toLocaleString()}개</strong> ·
        가동 기계: <strong>${w.machines.length}대</strong>
      `;
      this.elVictoryModal.classList.remove('hidden');
    }

    // Update Perf pill
    if (this.showPerf) {
      let beltItems = 0;
      for (let i = 0; i < w.lines.length; i++) beltItems += w.lines[i].count;
      w.cachedBeltItemCount = beltItems;
      this.elPerfFps.textContent = `${Math.round(fps)} fps`;
      this.elPerfSim.textContent = `심 ${simMs.toFixed(2)}ms`;
      this.elPerfItems.textContent = `벨트 ${beltItems.toLocaleString()}개`;
      this.elPerfMachines.textContent = `기계 ${w.machines.length.toLocaleString()}대`;
    }

    // Power summary across all nets
    let totSup = 0;
    let totDem = 0;
    let minSat = 1.0;
    for (const n of w.powerNets) {
      totSup += n.supplyKW;
      totDem += n.demandKW;
      if (n.demandKW > 0 && n.satisfaction < minSat) minSat = n.satisfaction;
    }
    const fmtPower = (kw) => kw >= 1000 ? `${(kw / 1000).toFixed(1)} MW` : `${Math.round(kw)} kW`;
    const pct = Math.round(minSat * 100);
    this.elPowerText.textContent = `${fmtPower(totSup)} / ${fmtPower(totDem)}`;
    this.elPowerPct.textContent = `${pct}%`;
    this.elPowerBar.style.width = `${pct}%`;
    this.elPowerBar.style.background = pct >= 95 ? '#39d98a' : (pct >= 50 ? '#ffbe3d' : '#ff4d5a');
    this.elPowerPill.classList.toggle('warn', pct < 95 && totDem > 0);

    // Research summary
    const tech = w.activeTech ? TECH_BY_ID[w.activeTech] : null;
    if (tech) {
      const prog = w.techProgress[tech.id] || 0;
      this.elTechName.textContent = tech.name;
      this.elTechCount.textContent = `${prog}/${tech.cost}`;
      this.elTechBar.style.width = `${Math.min(100, Math.round(prog / tech.cost * 100))}%`;
    } else if (w.unlockedTechs.size === TECHS.length) {
      this.elTechName.textContent = '모든 연구 완료';
      this.elTechCount.textContent = '✓';
      this.elTechBar.style.width = '100%';
    } else {
      this.elTechName.textContent = '연구 선택 필요';
      this.elTechCount.textContent = '클릭';
      this.elTechBar.style.width = '0%';
    }

    // Rocket Silo progress pill
    const silo = w.machines.find(m => m.type === ENT_SILO);
    if (silo || w.rocketsLaunched > 0) {
      this.elRocketPill.classList.remove('hidden');
      const parts = silo ? silo.rocketParts : 0;
      this.elRocketText.textContent = w.rocketsLaunched > 0 ? `로켓 (발사 ${w.rocketsLaunched}회)` : '로켓 조립';
      this.elRocketCount.textContent = `${parts}/${ROCKET_PARTS_REQUIRED}`;
      this.elRocketBar.style.width = `${Math.round((parts / ROCKET_PARTS_REQUIRED) * 100)}%`;
    } else {
      this.elRocketPill.classList.add('hidden');
    }

    // Goal guidance strip (non-intrusive next action)
    const goal = this._computeNextGoal();
    this.elGoalText.textContent = goal.text;
    this._goalActionTool = goal.tool;
    for (const [type, btn] of this.toolButtons) {
      btn.classList.toggle('pulse-hint', goal.highlight === type && !this.hooks.isDemo);
    }

    // Refresh inspector live values if open
    if (this.selectedEnt && !this.elInspector.classList.contains('hidden')) {
      this._renderInspector();
    }

    // Refresh bottleneck summary if open
    if (this.renderer.bottleneckMode) {
      this._renderBottleneckPanel();
    }
  }
}

// ===== main.js =====
// Main entry point: handles ?verify=1, ?demo=1, and normal play modes.











function boot() {
  const params = new URLSearchParams(window.location.search);
  const isVerify = params.get('verify') === '1';
  const isDemo = params.get('demo') === '1';

  if (isVerify) {
    document.getElementById('game-container').classList.add('hidden');
    runVerifyModeUI();
    return;
  }

  // Initialize World (normal starter world OR ?demo=1 mega-factory)
  let world;
  if (isDemo) {
    world = buildDemoMegaFactory();
  } else {
    world = new FactoryWorld(192, 192, 42069);
    world.generateTerrain(true);
    ensureRebuilt(world);
  }

  const glCanvas = document.getElementById('gl-canvas');
  const overlayCanvas = document.getElementById('overlay-canvas');
  const atlas = createSpriteAtlas();
  const sound = new SoundEngine();

  // Build UI shell first so minimap canvas exists
  const tempMinimap = null;
  const renderer = new FactoryRenderer(glCanvas, overlayCanvas, tempMinimap, atlas);

  let ui = null;
  const editor = new FactoryEditor(world, renderer, sound, {
    onSelect: (ent) => ui && ui.onSelectEntity(ent),
    onToolChange: () => ui && ui.onToolChange(),
    onToast: (msg) => ui && ui.showToast(msg),
    onToggleBottleneck: () => ui && ui.toggleBottleneck(),
    onToggleTech: () => ui && ui.toggleTechModal(),
    onUndoRedoChange: (u, r) => ui && ui.onUndoRedoChange(u, r),
  });

  let simSpeed = 1;
  ui = new FactoryUI(world, renderer, editor, sound, atlas, {
    isDemo,
    onSetSpeed: (sp) => { simSpeed = sp; },
    onLoadWorld: (loadedWorld) => {
      world = loadedWorld;
      editor.setWorld(world);
      ui.setWorld(world);
      renderer._minimapBase = null;
    },
  });

  // Bind minimap canvas created inside HUD
  const mmCanvas = document.getElementById('minimap-canvas');
  renderer.minimapCanvas = mmCanvas;
  renderer.minimapCtx = mmCanvas.getContext('2d');
  // Attach minimap click/drag handlers
  let mmDrag = false;
  const jumpMM = (e) => {
    const rect = mmCanvas.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    editor.jumpTo(fx * world.w, fy * world.h);
  };
  mmCanvas.addEventListener('pointerdown', (e) => { mmDrag = true; jumpMM(e); mmCanvas.setPointerCapture(e.pointerId); });
  mmCanvas.addEventListener('pointermove', (e) => { if (mmDrag) jumpMM(e); });
  mmCanvas.addEventListener('pointerup', () => { mmDrag = false; });

  // Initial Camera Framing
  if (isDemo) {
    // Frame the vibrant Rocket Silo + Smelting + Assembler + Mega Bus center!
    renderer.camX = 96;
    renderer.camY = 104;
    renderer.zoom = 16;
  } else {
    renderer.camX = 96;
    renderer.camY = 96;
    renderer.zoom = 42;
  }

  const handleResize = () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', handleResize);
  handleResize();

  // Expose lightweight runtime telemetry handle for performance inspection
  window.__factory = {
    getWorld: () => world,
    getRenderer: () => renderer,
    getEditor: () => editor,
    fps: 60,
    simMs: 0,
    renderMs: 0,
    frameMs: 0,
    framesRendered: 0,
  };

  // Fixed-timestep 60 TPS simulation loop + display-synced render loop
  const TICK_MS = 1000 / TPS;
  let lastTime = performance.now();
  let accumulator = 0;
  let fpsFrames = 0;
  let fpsTimer = lastTime;
  let currentFps = 60;
  let smoothSimMs = 0;
  let smoothRenderMs = 0;
  let lastHudRefresh = 0;

  function frame(now) {
    const rawDt = now - lastTime;
    lastTime = now;
    const dtMs = Math.min(100, Math.max(0, rawDt));

    editor.updateCamera(dtMs / 1000);

    // Fixed-step simulation (offscreen simulated identically to onscreen!)
    if (simSpeed > 0) {
      accumulator += dtMs * simSpeed;
      const maxSteps = Math.max(4, simSpeed * 2);
      let steps = 0;
      const s0 = performance.now();
      while (accumulator >= TICK_MS && steps < maxSteps) {
        stepTick(world);
        accumulator -= TICK_MS;
        steps++;
      }
      if (steps > 0) {
        const perTick = (performance.now() - s0) / steps;
        smoothSimMs = smoothSimMs * 0.88 + perTick * 0.12;
      }
      if (accumulator > TICK_MS * maxSteps) accumulator = 0;
    }

    const r0 = performance.now();
    renderer.render(world, editor);
    const rMs = performance.now() - r0;
    smoothRenderMs = smoothRenderMs * 0.88 + rMs * 0.12;

    fpsFrames++;
    window.__factory.framesRendered++;
    if (now - fpsTimer >= 500) {
      currentFps = (fpsFrames * 1000) / (now - fpsTimer);
      fpsFrames = 0;
      fpsTimer = now;
      window.__factory.fps = currentFps;
      window.__factory.simMs = smoothSimMs;
      window.__factory.renderMs = smoothRenderMs;
      window.__factory.frameMs = smoothSimMs + smoothRenderMs;
    }

    if (now - lastHudRefresh >= 160) {
      lastHudRefresh = now;
      ui.refreshFast(currentFps, smoothSimMs);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

})();
