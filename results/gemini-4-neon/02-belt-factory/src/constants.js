// Core fixed-point constants, directions, items, recipes, buildings, and tech tree.

export const TPS = 60;
export const TILE_LEN = 256;          // 1 straight belt tile in fixed-point units
export const HALF_TILE = 128;         // Splitter / underground half tile
export const CURVE_INNER_LEN = 96;    // Inner curve arc (multiple of 16)
export const CURVE_OUTER_LEN = 304;   // Outer curve arc (multiple of 16)
export const ITEM_SPACING = 64;       // 4 items per straight tile per lane
export const BELT_SPEED_T1 = 8;       // 8/64 * 60 = 7.5 items/s/lane (15/s belt)
export const BELT_SPEED_T2 = 16;      // 16/64 * 60 = 15 items/s/lane (30/s belt)
export const SIDE_POS_NEAR = 64;      // Upstream side-load position along target tile
export const SIDE_POS_FAR = 192;      // Downstream side-load position along target tile

export const MAX_UG_GAP_T1 = 5;       // Max gap tiles between underground in/out (dist <= 6)
export const MAX_UG_GAP_T2 = 7;       // Fast underground max gap (dist <= 8)

export const WORK_SCALE = 1000;       // Fixed-point multiplier for power-scaled progress
export const FUEL_ENERGY_PER_COAL = 240000; // 240 ticks * 1000 at 100% load (= 4s @ 900kW)
export const ROCKET_PARTS_REQUIRED = 50;

export const MAP_W = 192;
export const MAP_H = 192;

// Directions: 0=North, 1=East, 2=South, 3=West
export const DIR_N = 0;
export const DIR_E = 1;
export const DIR_S = 2;
export const DIR_W = 3;
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const DIR_NAMES = ['북', '동', '남', '서'];

// Terrain / Ore types
export const ORE_NONE = 0;
export const ORE_IRON = 1;
export const ORE_COPPER = 2;
export const ORE_COAL = 3;
export const ORE_STONE = 4;

// Item IDs (0 = empty)
export const ITEM_NONE = 0;
export const ITEM_IRON_ORE = 1;
export const ITEM_COPPER_ORE = 2;
export const ITEM_COAL = 3;
export const ITEM_STONE = 4;
export const ITEM_IRON_PLATE = 5;
export const ITEM_COPPER_PLATE = 6;
export const ITEM_STONE_BRICK = 7;
export const ITEM_STEEL_PLATE = 8;
export const ITEM_IRON_GEAR = 9;
export const ITEM_COPPER_WIRE = 10;
export const ITEM_CIRCUIT = 11;
export const ITEM_RED_SCIENCE = 12;
export const ITEM_GREEN_SCIENCE = 13;
export const ITEM_ENGINE = 14;
export const ITEM_ADV_CIRCUIT = 15;
export const ITEM_ROCKET_FUEL = 16;
export const ITEM_ROCKET_PART = 17;
export const ITEM_COUNT = 18; // indices 0..17

export const ITEMS = [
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

export const ORE_TO_ITEM = [
  ITEM_NONE,
  ITEM_IRON_ORE,
  ITEM_COPPER_ORE,
  ITEM_COAL,
  ITEM_STONE,
];

// Recipes
export const RECIPES = [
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

export const RECIPE_BY_KEY = Object.fromEntries(RECIPES.map(r => [r.key, r]));
export const SMELT_BY_INPUT = {
  [ITEM_IRON_ORE]: 0,
  [ITEM_COPPER_ORE]: 1,
  [ITEM_STONE]: 2,
  [ITEM_IRON_PLATE]: 3,
};

// Building / Entity Types
export const ENT_BELT = 'belt';
export const ENT_FAST_BELT = 'fast_belt';
export const ENT_UG_IN = 'ug_in';
export const ENT_UG_OUT = 'ug_out';
export const ENT_FAST_UG_IN = 'fast_ug_in';
export const ENT_FAST_UG_OUT = 'fast_ug_out';
export const ENT_SPLITTER = 'splitter';
export const ENT_FAST_SPLITTER = 'fast_splitter';
export const ENT_INSERTER = 'inserter';
export const ENT_FAST_INSERTER = 'fast_inserter';
export const ENT_CHEST = 'chest';
export const ENT_MINER = 'miner';
export const ENT_FURNACE = 'furnace';
export const ENT_ASSEMBLER = 'assembler';
export const ENT_GENERATOR = 'generator';
export const ENT_TURBINE = 'turbine';
export const ENT_POLE = 'pole';
export const ENT_SUBSTATION = 'substation';
export const ENT_LAB = 'lab';
export const ENT_SILO = 'silo';
export const ENT_LANDING_POD = 'landing_pod';

export const BUILDINGS = {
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

export const TOOLBAR_ORDER = [
  ENT_BELT, ENT_UG_IN, ENT_SPLITTER,
  ENT_INSERTER, ENT_FAST_INSERTER, ENT_CHEST,
  ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_LAB,
  ENT_GENERATOR, ENT_POLE,
  ENT_FAST_BELT, ENT_FAST_UG_IN, ENT_FAST_SPLITTER,
  ENT_TURBINE, ENT_SUBSTATION, ENT_SILO,
];

// Tech Tree (balanced for ~25-30 min first playthrough)
export const TECHS = [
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

export const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t]));

// Machine Status codes ("왜 멈췄지?" diagnosis)
export const STATUS_WORKING = 0;
export const STATUS_NO_POWER = 1;
export const STATUS_LOW_POWER = 2;
export const STATUS_NO_INPUT = 3;
export const STATUS_OUTPUT_FULL = 4;
export const STATUS_NO_RECIPE = 5;
export const STATUS_NO_FUEL = 6;
export const STATUS_NO_ORE = 7;
export const STATUS_IDLE = 8;

export const STATUS_INFO = {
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
export function getFootprint(type, dir) {
  const def = BUILDINGS[type];
  if (!def) return { w: 1, h: 1 };
  if (def.isSplitter) {
    // North/South: 2 wide (x), 1 tall (y); East/West: 1 wide (x), 2 tall (y)
    return (dir === DIR_N || dir === DIR_S) ? { w: 2, h: 1 } : { w: 1, h: 2 };
  }
  return { w: def.w, h: def.h };
}

// Get left and right tile coordinates of a splitter relative to its direction
export function getSplitterTiles(ent) {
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
export const CURVE_STRAIGHT = 0;
export const CURVE_LEFT = 1;  // turns left (counter-clockwise: inDir -> (inDir+3)%4)
export const CURVE_RIGHT = 2; // turns right (clockwise: inDir -> (inDir+1)%4)
