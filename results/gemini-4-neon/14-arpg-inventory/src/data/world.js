// Worldbuilding & Core Taxonomy for 『솔트워크 : 염전과 가마의 아카이브 (SALTWORK)』
// Warm sun-cured limestone, celadon glaze, oxidized brass, and kiln-terracotta ARPG inventory.

export const WORLD = {
  title: '솔트워크',
  subtitle: '염전·도기 원정대 장비 기록부',
  code: 'SALTWORK // KILN ARCHIVE IV',
  baseResistCap: 75,
  backpackCols: 10,
  backpackRows: 6,
  stashCols: 10,
  stashRows: 6,
};

// 4-Channel Colorblind-Safe Rarity Encoding:
// 1. Hue & Luminance  2. Geometric Stamp Glyph  3. Border/Pattern Token  4. Explicit Tag
export const RARITIES = {
  common: {
    id: 'common',
    rank: 0,
    name: '일반',
    materialName: '소성토',
    stamp: '·',
    stampName: '원점',
    code: 'I',
    color: '#5F5B54',
    bg: '#E8E2D6',
    border: '#9A9284',
    accent: '#6F695F',
    pattern: 'none',
    dismantleYield: { brass: 2, glaze: 1, crystal: 0 },
  },
  magic: {
    id: 'magic',
    rank: 1,
    name: '세공',
    materialName: '청화',
    stamp: '◆',
    stampName: '마름모',
    code: 'II',
    color: '#194E8A',
    bg: '#DDE7F2',
    border: '#2E66A8',
    accent: '#1E5494',
    pattern: 'stripe',
    dismantleYield: { brass: 4, glaze: 3, crystal: 0 },
  },
  rare: {
    id: 'rare',
    rank: 2,
    name: '명품',
    materialName: '황동',
    stamp: '✦',
    stampName: '사각별',
    code: 'III',
    color: '#8C4E08',
    bg: '#F3E5CE',
    border: '#B8731A',
    accent: '#9E5C0C',
    pattern: 'hatch',
    dismantleYield: { brass: 8, glaze: 5, crystal: 1 },
  },
  unique: {
    id: 'unique',
    rank: 3,
    name: '유물',
    materialName: '진사',
    stamp: '⬢',
    stampName: '육각인',
    code: 'IV',
    color: '#94221E',
    bg: '#F3DDD8',
    border: '#B5382C',
    accent: '#A12922',
    pattern: 'cross',
    dismantleYield: { brass: 14, glaze: 10, crystal: 3 },
  },
  set: {
    id: 'set',
    rank: 4,
    name: '세트',
    materialName: '비취',
    stamp: '◎',
    stampName: '이중환',
    code: 'S',
    color: '#0E5D46',
    bg: '#D8ECE4',
    border: '#1B7B5E',
    accent: '#136B50',
    pattern: 'step',
    dismantleYield: { brass: 12, glaze: 12, crystal: 3 },
  },
};

export const RARITY_ORDER = ['common', 'magic', 'rare', 'unique', 'set'];

// 12 Equipment Slots arranged in a symmetrical 3×4 Expedition Paperdoll Grid
export const EQUIP_SLOTS = [
  { id: 'shoulders', name: '어깨보호구', short: '어깨', row: 0, col: 0, accepts: ['shoulders'] },
  { id: 'helm',      name: '투구',       short: '투구', row: 0, col: 1, accepts: ['helm'] },
  { id: 'amulet',    name: '목걸이',     short: '목걸이', row: 0, col: 2, accepts: ['amulet'] },

  { id: 'gloves',    name: '장갑',       short: '장갑', row: 1, col: 0, accepts: ['gloves'] },
  { id: 'chest',     name: '갑옷',       short: '갑옷', row: 1, col: 1, accepts: ['chest'] },
  { id: 'cloak',     name: '망토',       short: '망토', row: 1, col: 2, accepts: ['cloak'] },

  { id: 'mainHand',  name: '주무기',     short: '주무기', row: 2, col: 0, accepts: ['weapon1h', 'weapon2h'] },
  { id: 'belt',      name: '허리띠',     short: '허리띠', row: 2, col: 1, accepts: ['belt'] },
  { id: 'offHand',   name: '보조장비',   short: '보조', row: 2, col: 2, accepts: ['offHand'] },

  { id: 'ring1',     name: '왼손 반지',  short: '왼반지', row: 3, col: 0, accepts: ['ring'] },
  { id: 'boots',     name: '장화',       short: '장화', row: 3, col: 1, accepts: ['boots'] },
  { id: 'ring2',     name: '오른손 반지', short: '오른반지', row: 3, col: 2, accepts: ['ring'] },
];

export const EQUIP_SLOT_MAP = Object.fromEntries(EQUIP_SLOTS.map(s => [s.id, s]));

// 4 Themed Stash Tabs
export const STASH_TABS = [
  { id: 'stash-0', index: 0, roman: 'Ⅰ', name: '병기창',   subtitle: '무기·방어구' },
  { id: 'stash-1', index: 1, roman: 'Ⅱ', name: '장신구함', subtitle: '반지·목걸이·세트' },
  { id: 'stash-2', index: 2, roman: 'Ⅲ', name: '유약·보석', subtitle: '보석·소켓 장비' },
  { id: 'stash-3', index: 3, roman: 'Ⅳ', name: '원정 예비', subtitle: '혼합 전리품' },
];

// 4 Iconic Saltwork Sets
export const SETS = {
  saltWarden: {
    id: 'saltWarden',
    name: '염전 파수꾼의 맹세',
    short: '염전 파수꾼',
    theme: '해안 염전의 소금 성벽을 지키던 중장 방패병의 도기 갑주',
    slots: ['helm', 'chest', 'gloves', 'boots', 'offHand'],
    bonuses: [
      {
        count: 2,
        label: '방어도 +260, 화염 저항 +16%',
        stats: { armor: 260, fireRes: 16 },
      },
      {
        count: 4,
        label: '초당 피해 +18%, 모든 저항 +10%, 막기 확률 +8%',
        stats: { dmgPct: 18, allRes: 10, blockChance: 8 },
      },
    ],
  },
  kilnMaster: {
    id: 'kilnMaster',
    name: '가마 장인의 유약',
    short: '가마 장인',
    theme: '고온 가마의 불꽃을 유약에 가둔 연금 도공의 예복',
    slots: ['mainHand', 'helm', 'cloak', 'amulet'],
    bonuses: [
      {
        count: 2,
        label: '화염 피해 +24%, 공격 속도 +8%',
        stats: { fireDmgPct: 24, attackSpeed: 8 },
      },
      {
        count: 4,
        label: '치명타 피해 +45%, 화염 저항 상한 +5%',
        stats: { critDmg: 45, fireResCapBonus: 5 },
      },
    ],
  },
  tideStalker: {
    id: 'tideStalker',
    name: '조수 추적자의 돛',
    short: '조수 추적자',
    theme: '썰물 틈새를 가로지르는 신속 척후대의 경량 장비',
    slots: ['mainHand', 'shoulders', 'gloves', 'belt'],
    bonuses: [
      {
        count: 2,
        label: '치명타 확률 +7%, 공격 속도 +10%',
        stats: { critChance: 7, attackSpeed: 10 },
      },
      {
        count: 4,
        label: '초당 피해 +20%, 이동 속도 +12%',
        stats: { dmgPct: 20, moveSpeed: 12 },
      },
    ],
  },
  brassSurveyor: {
    id: 'brassSurveyor',
    name: '황동 계측관의 인장',
    short: '황동 계측관',
    theme: '염도와 풍향을 재던 측량 길드의 정밀 황동 장신구',
    slots: ['ring1', 'ring2', 'amulet'],
    bonuses: [
      {
        count: 2,
        label: '모든 저항 +12%, 최대 생명력 +180',
        stats: { allRes: 12, maxHp: 180 },
      },
      {
        count: 3,
        label: '장착 보석 효과 +35%, 초당 피해 +14%',
        stats: { gemPowerPct: 35, dmgPct: 14 },
      },
    ],
  },
};

// 5 Glaze Gem Families (each has distinct geometric cut shape for colorblind clarity!)
export const GEM_FAMILIES = {
  cinnabar: {
    id: 'cinnabar',
    name: '진사석',
    element: '화염',
    cut: 'hex', // Hexagon cut
    cutLabel: '육각 연마',
    color: '#C23B2B',
    light: '#F4A698',
    dark: '#6D1710',
    effects: {
      weapon: { stat: 'flatFireDmg', values: [10, 18, 28], label: '화염 피해' },
      armor:  { stat: 'fireRes',     values: [10, 16, 24], label: '화염 저항' },
      jewelry:{ stat: 'critDmg',     values: [12, 20, 32], label: '치명타 피해' },
    },
  },
  cobalt: {
    id: 'cobalt',
    name: '청금석',
    element: '냉기',
    cut: 'drop', // Teardrop cut
    cutLabel: '물방울 연마',
    color: '#1D5CA8',
    light: '#9EC5F2',
    dark: '#0E2E5A',
    effects: {
      weapon: { stat: 'flatColdDmg', values: [9, 17, 26], label: '냉기 피해' },
      armor:  { stat: 'coldRes',     values: [10, 16, 24], label: '냉기 저항' },
      jewelry:{ stat: 'cdr',         values: [4, 7, 10],   label: '재사용 대기시간 감소' },
    },
  },
  amber: {
    id: 'amber',
    name: '호박석',
    element: '번개',
    cut: 'lozenge', // Diamond/marquise cut
    cutLabel: '마름모 연마',
    color: '#C97B14',
    light: '#F7D28B',
    dark: '#6E3E05',
    effects: {
      weapon: { stat: 'attackSpeed', values: [5, 8, 12],   label: '공격 속도' },
      armor:  { stat: 'lightRes',    values: [10, 16, 24], label: '번개 저항' },
      jewelry:{ stat: 'critChance',  values: [2.5, 4, 6],  label: '치명타 확률' },
    },
  },
  celadon: {
    id: 'celadon',
    name: '비취석',
    element: '활력',
    cut: 'octagon', // Emerald octagon cut
    cutLabel: '팔각 연마',
    color: '#167C5E',
    light: '#93DEC4',
    dark: '#0A4030',
    effects: {
      weapon: { stat: 'lifeOnHit', values: [12, 22, 36],   label: '적중 시 생명력' },
      armor:  { stat: 'maxHp',     values: [80, 145, 230], label: '최대 생명력' },
      jewelry:{ stat: 'armor',     values: [85, 150, 240], label: '방어도' },
    },
  },
  brineQuartz: {
    id: 'brineQuartz',
    name: '소금수정',
    element: '염화',
    cut: 'prism', // Tall crystal prism
    cutLabel: '기둥 결정',
    color: '#5E6E78',
    light: '#DCE7EE',
    dark: '#2C3740',
    effects: {
      weapon: { stat: 'flatPhysDmg', values: [11, 20, 32], label: '물리 피해' },
      armor:  { stat: 'allRes',      values: [5, 9, 14],   label: '모든 저항' },
      jewelry:{ stat: 'dmgPct',      values: [5, 9, 14],   label: '초당 피해 증폭' },
    },
  },
};

export const GEM_TIERS = [
  { tier: 0, prefix: '조약', label: '1단계 · 조약' },
  { tier: 1, prefix: '연마된', label: '2단계 · 연마' },
  { tier: 2, prefix: '결정화', label: '3단계 · 결정' },
];

// 22 Distinct Equipment/Weapon Archetypes (sizes from 1x1 to 2x4)
export const ITEM_TEMPLATES = [
  // 1H Weapons
  {
    key: 'sword1h', name: '한손검', slotType: 'weapon1h', category: 'weapon', handed: '1h',
    w: 1, h: 3, maxSockets: 2,
    baseMinDmg: 36, baseMaxDmg: 58, baseAps: 1.4,
    keywords: ['검', '한손', '한손검', '무기', '도검'],
    materials: ['염화강', '황동날', '청화유약', '소금강철', '단조철'],
  },
  {
    key: 'axe1h', name: '한손 도끼', slotType: 'weapon1h', category: 'weapon', handed: '1h',
    w: 2, h: 3, maxSockets: 2,
    baseMinDmg: 42, baseMaxDmg: 68, baseAps: 1.28,
    keywords: ['도끼', '한손', '한손도끼', '무기'],
    materials: ['수문장', '해안철', '황동자루', '소금날', '검은가마'],
  },
  {
    key: 'dagger', name: '단검', slotType: 'weapon1h', category: 'weapon', handed: '1h',
    w: 1, h: 2, maxSockets: 1,
    baseMinDmg: 26, baseMaxDmg: 42, baseAps: 1.68,
    keywords: ['단검', '검', '한손', '무기', '비수'],
    materials: ['조수날', '유약비수', '어부철', '백염', '황동침'],
  },
  {
    key: 'mace', name: '철퇴', slotType: 'weapon1h', category: 'weapon', handed: '1h',
    w: 1, h: 3, maxSockets: 2,
    baseMinDmg: 44, baseMaxDmg: 64, baseAps: 1.25,
    keywords: ['철퇴', '둔기', '한손', '무기'],
    materials: ['가마추', '염전봉', '황동두', '석회철', '도기추'],
  },
  {
    key: 'wand', name: '마법봉', slotType: 'weapon1h', category: 'weapon', handed: '1h',
    w: 1, h: 3, maxSockets: 2,
    baseMinDmg: 32, baseMaxDmg: 56, baseAps: 1.48,
    keywords: ['마법봉', '완드', '한손', '무기', '지팡이'],
    materials: ['청화대', '유리관', '진사촉', '황동지시봉', '소금결정'],
  },

  // 2H Weapons (up to 2x4!)
  {
    key: 'greatsword', name: '양손 대검', slotType: 'weapon2h', category: 'weapon', handed: '2h',
    w: 2, h: 4, maxSockets: 3,
    baseMinDmg: 76, baseMaxDmg: 122, baseAps: 1.15,
    keywords: ['대검', '검', '양손', '양손무기', '무기'],
    materials: ['백염강', '해벽철', '가마단조', '황동날개', '염장대검'],
  },
  {
    key: 'greataxe', name: '양손 도끼', slotType: 'weapon2h', category: 'weapon', handed: '2h',
    w: 2, h: 4, maxSockets: 3,
    baseMinDmg: 84, baseMaxDmg: 132, baseAps: 1.08,
    keywords: ['도끼', '양손도끼', '양손', '양손무기', '무기'],
    materials: ['방파제', '소금분쇄', '쌍날황동', '해일철', '대형가마'],
  },
  {
    key: 'spear', name: '미늘창', slotType: 'weapon2h', category: 'weapon', handed: '2h',
    w: 1, h: 4, maxSockets: 2,
    baseMinDmg: 70, baseMaxDmg: 114, baseAps: 1.24,
    keywords: ['창', '장창', '미늘창', '양손', '양손무기', '무기'],
    materials: ['염전작살', '등대창', '청동촉', '조류창', '황동깃'],
  },
  {
    key: 'bow', name: '장궁', slotType: 'weapon2h', category: 'weapon', handed: '2h',
    w: 2, h: 4, maxSockets: 3,
    baseMinDmg: 62, baseMaxDmg: 108, baseAps: 1.38,
    keywords: ['활', '장궁', '양손', '양손무기', '무기'],
    materials: ['해풍목', '염장각궁', '황동시위', '부표목', '조수각궁'],
  },
  {
    key: 'staff', name: '유약 지팡이', slotType: 'weapon2h', category: 'weapon', handed: '2h',
    w: 2, h: 4, maxSockets: 3,
    baseMinDmg: 74, baseMaxDmg: 118, baseAps: 1.2,
    keywords: ['지팡이', '스태프', '양손', '양손무기', '무기'],
    materials: ['가마심지', '청화기둥', '비취봉', '진사화로', '백염장'],
  },

  // Off-Hands
  {
    key: 'shield', name: '방패', slotType: 'offHand', category: 'armor', handed: 'off',
    w: 2, h: 3, maxSockets: 2,
    baseArmor: 245, baseBlock: 22,
    keywords: ['방패', '보조', '보조장비', '방어구'],
    materials: ['도기방벽', '황동테', '염전방패', '청화문장', '석회강판'],
  },
  {
    key: 'focus', name: '염전 등불', slotType: 'offHand', category: 'armor', handed: 'off',
    w: 2, h: 2, maxSockets: 2,
    baseArmor: 95, baseBlock: 0, baseSpellBonus: 18,
    keywords: ['등불', '향로', '보조', '보조장비', '촉매'],
    materials: ['황동격자', '진사유리', '해무등', '가마불씨', '청화향로'],
  },

  // Armor
  {
    key: 'helm', name: '투구', slotType: 'helm', category: 'armor',
    w: 2, h: 2, maxSockets: 2,
    baseArmor: 155,
    keywords: ['투구', '모자', '머리', '방어구'],
    materials: ['가마철모', '황동차양', '도기투구', '염전면갑', '청화관'],
  },
  {
    key: 'shoulders', name: '어깨보호구', slotType: 'shoulders', category: 'armor',
    w: 2, h: 2, maxSockets: 1,
    baseArmor: 135,
    keywords: ['어깨', '어깨보호구', '견갑', '방어구'],
    materials: ['겹도기', '황동경첩', '염전견갑', '가죽띠', '청화판'],
  },
  {
    key: 'chest', name: '갑옷', slotType: 'chest', category: 'armor',
    w: 2, h: 3, maxSockets: 3,
    baseArmor: 310,
    keywords: ['갑옷', '흉갑', '상의', '방어구'],
    materials: ['소성흉갑', '황동미늘', '염전외투', '가마판금', '청화갑주'],
  },
  {
    key: 'cloak', name: '망토', slotType: 'cloak', category: 'armor',
    w: 2, h: 3, maxSockets: 1,
    baseArmor: 115,
    keywords: ['망토', '외투', '등', '방어구'],
    materials: ['표백돛천', '염장포', '해무망토', '황동걸쇠', '방수마포'],
  },
  {
    key: 'gloves', name: '장갑', slotType: 'gloves', category: 'armor',
    w: 2, h: 2, maxSockets: 1,
    baseArmor: 120,
    keywords: ['장갑', '건틀릿', '손', '방어구'],
    materials: ['가마가죽', '황동너클', '염전토시', '도기장갑', '석면포'],
  },
  {
    key: 'belt', name: '허리띠', slotType: 'belt', category: 'armor',
    w: 2, h: 1, maxSockets: 1,
    baseArmor: 105,
    keywords: ['허리띠', '벨트', '허리', '방어구'],
    materials: ['황동버클', '선원가죽', '측량대', '염전띠', '리벳띠'],
  },
  {
    key: 'boots', name: '장화', slotType: 'boots', category: 'armor',
    w: 2, h: 2, maxSockets: 1,
    baseArmor: 130,
    keywords: ['장화', '신발', '부츠', '발', '방어구'],
    materials: ['염전장화', '황동징', '방수각반', '석회밑창', '도기경갑'],
  },

  // Jewelry (1x1)
  {
    key: 'amulet', name: '목걸이', slotType: 'amulet', category: 'jewelry',
    w: 1, h: 1, maxSockets: 1,
    keywords: ['목걸이', '부적', '아뮬렛', '장신구'],
    materials: ['황동나침', '청화패', '소금결합', '진사메달', '비취고리'],
  },
  {
    key: 'ring', name: '반지', slotType: 'ring', category: 'jewelry',
    w: 1, h: 1, maxSockets: 1,
    keywords: ['반지', '가락지', '링', '장신구'],
    materials: ['황동인장', '청화가락지', '백염고리', '진사반지', '측량링'],
  },
];

export const TEMPLATE_MAP = Object.fromEntries(ITEM_TEMPLATES.map(t => [t.key, t]));

// Stat Definitions for Display, Formatting, and Natural-Language Search
export const STAT_META = {
  flatPhysDmg:  { key: 'flatPhysDmg',  label: '물리 피해',       unit: '',  isPct: false, higherBetter: true,  group: 'offense' },
  flatFireDmg:  { key: 'flatFireDmg',  label: '화염 피해',       unit: '',  isPct: false, higherBetter: true,  group: 'offense' },
  flatColdDmg:  { key: 'flatColdDmg',  label: '냉기 피해',       unit: '',  isPct: false, higherBetter: true,  group: 'offense' },
  flatLightDmg: { key: 'flatLightDmg', label: '번개 피해',       unit: '',  isPct: false, higherBetter: true,  group: 'offense' },
  dmgPct:       { key: 'dmgPct',       label: '모든 피해',       unit: '%', isPct: true,  higherBetter: true,  group: 'offense' },
  fireDmgPct:   { key: 'fireDmgPct',   label: '화염 피해 증폭',   unit: '%', isPct: true,  higherBetter: true,  group: 'offense' },
  attackSpeed:  { key: 'attackSpeed',  label: '공격 속도',       unit: '%', isPct: true,  higherBetter: true,  group: 'offense' },
  critChance:   { key: 'critChance',   label: '치명타 확률',     unit: '%', isPct: true,  higherBetter: true,  group: 'offense' },
  critDmg:      { key: 'critDmg',      label: '치명타 피해',     unit: '%', isPct: true,  higherBetter: true,  group: 'offense' },
  armor:        { key: 'armor',        label: '방어도',          unit: '',  isPct: false, higherBetter: true,  group: 'defense' },
  blockChance:  { key: 'blockChance',  label: '막기 확률',       unit: '%', isPct: true,  higherBetter: true,  group: 'defense' },
  maxHp:        { key: 'maxHp',        label: '최대 생명력',     unit: '',  isPct: false, higherBetter: true,  group: 'defense' },
  lifeOnHit:    { key: 'lifeOnHit',    label: '적중 시 생명력',  unit: '',  isPct: false, higherBetter: true,  group: 'defense' },
  fireRes:      { key: 'fireRes',      label: '화염 저항',       unit: '%', isPct: true,  higherBetter: true,  group: 'resist' },
  coldRes:      { key: 'coldRes',      label: '냉기 저항',       unit: '%', isPct: true,  higherBetter: true,  group: 'resist' },
  lightRes:     { key: 'lightRes',     label: '번개 저항',       unit: '%', isPct: true,  higherBetter: true,  group: 'resist' },
  allRes:       { key: 'allRes',       label: '모든 저항',       unit: '%', isPct: true,  higherBetter: true,  group: 'resist' },
  moveSpeed:    { key: 'moveSpeed',    label: '이동 속도',       unit: '%', isPct: true,  higherBetter: true,  group: 'utility' },
  cdr:          { key: 'cdr',          label: '재사용 대기시간', unit: '%', isPct: true,  higherBetter: true,  group: 'utility' },
  fireResCapBonus: { key: 'fireResCapBonus', label: '화염 저항 상한', unit: '%', isPct: true, higherBetter: true, group: 'resist' },
  gemPowerPct:  { key: 'gemPowerPct',  label: '보석 효과 증폭',  unit: '%', isPct: true,  higherBetter: true,  group: 'utility' },
};

export function formatStatLine(statKey, value) {
  const meta = STAT_META[statKey];
  if (!meta) return `${statKey} +${value}`;
  const rounded = Number.isInteger(value) ? value : Number(value.toFixed(1));
  if (statKey === 'cdr') return `재사용 대기시간 -${rounded}%`;
  const sign = rounded >= 0 ? '+' : '';
  return `${meta.label} ${sign}${rounded}${meta.unit}`;
}

export const PREFIXES = [
  '그을린', '백염의', '유약 바른', '황동빛', '해무 젖은', '가마터의', '조수 넘는',
  '소금 결정', '진사 물든', '청화 문양', '방파제의', '측량관의', '풍화된', '불길 견딘',
  '등대지기의', '비취빛', '연마된', '염도 높은',
];

export const SUFFIXES = [
  '수호', '심판', '파쇄', '집중', '항해', '안정', '격류', '예리함',
  '잔열', '서리', '낙뢰', '균형', '견고함', '관측',
];

export const RARE_TITLE_A = [
  '백염', '가마터', '해무', '조수', '진사', '청화', '방파제', '소금꽃',
  '황동별', '등대', '갯벌', '유약', '화구', '썰물', '성벽', '측량선',
];

export const RARE_TITLE_B = [
  '심판관', '파수꾼', '맹세', '송곳니', '나침반', '방벽', '불씨', '깃발',
  '인장', '균형추', '선봉', '관측자', '유산', '각인', '닻줄', '망루',
];
