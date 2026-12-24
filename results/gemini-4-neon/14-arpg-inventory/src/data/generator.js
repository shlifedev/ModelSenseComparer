// Deterministic Procedural Item Generator (150+ items across Equipment, Backpack & 4 Stash Tabs)
// Includes carefully balanced starter loadout + rich showcase comparison cases
// (2H vs 1H+Shield, Fire Resist Cap Breach, Set Bonus Break/Completion, Dual Ring Comparison)

import {
  WORLD, RARITIES, ITEM_TEMPLATES, TEMPLATE_MAP, SETS,
  GEM_FAMILIES, GEM_TIERS, PREFIXES, SUFFIXES, RARE_TITLE_A, RARE_TITLE_B,
} from './world.js';

// Mulberry32 deterministic PRNG
export function createRng(seed = 20260414) {
  let s = seed >>> 0;
  return function rng() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function randFloat(rng, min, max, decimals = 1) {
  const v = min + rng() * (max - min);
  return Number(v.toFixed(decimals));
}

let nextIdNum = 1;
export function allocItemId(prefix = 'item') {
  return `${prefix}-${String(nextIdNum++).padStart(4, '0')}`;
}

export function createGemItem(familyKey, tierIndex, rng = Math.random) {
  const fam = GEM_FAMILIES[familyKey];
  const tier = GEM_TIERS[tierIndex];
  return {
    id: allocItemId('gem'),
    kind: 'gem',
    templateKey: 'gem',
    slotType: 'gem',
    category: 'gem',
    gemFamily: familyKey,
    gemTier: tierIndex,
    name: `${tier.prefix} ${fam.name}`,
    subtypeLabel: `유약 보석 · ${fam.cutLabel}`,
    rarity: tierIndex === 2 ? 'rare' : tierIndex === 1 ? 'magic' : 'common',
    w: 1,
    h: 1,
    rotated: false,
    sockets: 0,
    gems: [],
    affixes: {},
    level: 20 + tierIndex * 18,
    seed: Math.floor(rng() * 100000),
    flavor: `${fam.element} 유약을 ${tier.label} 공정으로 구워낸 소켓 보석.`,
  };
}

function buildEquipmentItem({
  templateKey,
  rarity,
  name,
  setId = null,
  level = 52,
  sockets = 0,
  gems = [],
  affixes = {},
  baseOverride = {},
  flavor = '',
  uniqueNote = '',
  seed = 1,
}) {
  const tpl = TEMPLATE_MAP[templateKey];
  const item = {
    id: allocItemId('eq'),
    kind: 'equipment',
    templateKey,
    slotType: tpl.slotType,
    category: tpl.category,
    handed: tpl.handed || null,
    name,
    subtypeLabel: tpl.handed === '2h' ? `${tpl.name} (양손)` : tpl.handed === '1h' ? `${tpl.name} (한손)` : tpl.name,
    rarity,
    setId,
    w: tpl.w,
    h: tpl.h,
    rotated: false,
    sockets,
    gems,
    affixes: { ...affixes },
    level,
    seed,
    flavor,
    uniqueNote,
  };

  if (tpl.category === 'weapon') {
    const scale = 1 + (level - 40) * 0.014 + RARITIES[rarity].rank * 0.08;
    item.baseMinDmg = baseOverride.baseMinDmg ?? Math.round(tpl.baseMinDmg * scale);
    item.baseMaxDmg = baseOverride.baseMaxDmg ?? Math.round(tpl.baseMaxDmg * scale);
    item.baseAps = baseOverride.baseAps ?? tpl.baseAps;
  }
  if (tpl.baseArmor) {
    const scale = 1 + (level - 40) * 0.012 + RARITIES[rarity].rank * 0.07;
    item.baseArmor = baseOverride.baseArmor ?? Math.round(tpl.baseArmor * scale);
  }
  if (tpl.baseBlock) {
    item.baseBlock = baseOverride.baseBlock ?? tpl.baseBlock;
  }
  if (tpl.baseSpellBonus) {
    item.baseSpellBonus = baseOverride.baseSpellBonus ?? tpl.baseSpellBonus;
  }

  return item;
}

// Affix roll pools by category
const AFFIX_POOLS = {
  weapon: [
    { key: 'dmgPct', min: 8, max: 24, int: true },
    { key: 'flatPhysDmg', min: 10, max: 32, int: true },
    { key: 'flatFireDmg', min: 12, max: 34, int: true },
    { key: 'flatColdDmg', min: 10, max: 30, int: true },
    { key: 'flatLightDmg', min: 10, max: 30, int: true },
    { key: 'attackSpeed', min: 5, max: 15, int: true },
    { key: 'critChance', min: 2.5, max: 8.5, int: false },
    { key: 'critDmg', min: 16, max: 46, int: true },
    { key: 'lifeOnHit', min: 12, max: 36, int: true },
    { key: 'fireRes', min: 10, max: 24, int: true },
  ],
  armor: [
    { key: 'maxHp', min: 75, max: 220, int: true },
    { key: 'armor', min: 55, max: 185, int: true },
    { key: 'fireRes', min: 12, max: 32, int: true },
    { key: 'coldRes', min: 12, max: 32, int: true },
    { key: 'lightRes', min: 12, max: 32, int: true },
    { key: 'allRes', min: 6, max: 15, int: true },
    { key: 'moveSpeed', min: 6, max: 14, int: true },
    { key: 'cdr', min: 4, max: 10, int: true },
    { key: 'critChance', min: 2, max: 5.5, int: false },
    { key: 'dmgPct', min: 5, max: 14, int: true },
  ],
  jewelry: [
    { key: 'fireRes', min: 14, max: 34, int: true },
    { key: 'coldRes', min: 14, max: 34, int: true },
    { key: 'lightRes', min: 14, max: 34, int: true },
    { key: 'allRes', min: 7, max: 16, int: true },
    { key: 'critChance', min: 3, max: 8, int: false },
    { key: 'critDmg', min: 16, max: 44, int: true },
    { key: 'attackSpeed', min: 5, max: 13, int: true },
    { key: 'dmgPct', min: 6, max: 18, int: true },
    { key: 'maxHp', min: 65, max: 180, int: true },
    { key: 'flatFireDmg', min: 8, max: 22, int: true },
    { key: 'cdr', min: 4, max: 10, int: true },
  ],
};

function generateProceduralItem(rng, forcedTemplate = null, forcedRarity = null) {
  const tpl = forcedTemplate ? TEMPLATE_MAP[forcedTemplate] : pick(rng, ITEM_TEMPLATES);
  let rarity = forcedRarity;
  if (!rarity) {
    const r = rng();
    if (r < 0.16) rarity = 'common';
    else if (r < 0.48) rarity = 'magic';
    else if (r < 0.84) rarity = 'rare';
    else if (r < 0.93) rarity = 'unique';
    else rarity = 'set';
  }

  let setId = null;
  let name = '';
  let flavor = '';
  let uniqueNote = '';

  if (rarity === 'set') {
    // Pick matching set for this slot if any, else downgrade to rare
    const compatibleSets = Object.values(SETS).filter(s => {
      if (tpl.slotType === 'ring') return s.slots.includes('ring1');
      if (tpl.slotType === 'weapon1h' || tpl.slotType === 'weapon2h') return s.slots.includes('mainHand');
      return s.slots.includes(tpl.slotType);
    });
    if (compatibleSets.length > 0) {
      const chosenSet = pick(rng, compatibleSets);
      setId = chosenSet.id;
      name = `${chosenSet.short}의 ${tpl.name}`;
      flavor = chosenSet.theme;
    } else {
      rarity = 'rare';
    }
  }

  if (rarity === 'common') {
    name = `${pick(rng, tpl.materials)} ${tpl.name}`;
    flavor = '염전 표준 규격으로 소성된 실용 장비.';
  } else if (rarity === 'magic') {
    name = `${pick(rng, PREFIXES)} ${tpl.name}`;
    if (rng() > 0.45) name = `${name} · ${pick(rng, SUFFIXES)}`;
    flavor = '청화 유약으로 한 차례 재벌구이해 마력을 머금었다.';
  } else if (rarity === 'rare') {
    name = `${pick(rng, RARE_TITLE_A)}의 ${pick(rng, RARE_TITLE_B)}`;
    flavor = `가마 장인이 황동 인장을 새겨 출고한 특주 ${tpl.name}.`;
  } else if (rarity === 'unique') {
    name = `〈${pick(rng, RARE_TITLE_A)} ${pick(rng, RARE_TITLE_B)}〉`;
    flavor = '오래된 해안 가마 유적에서 온전한 유약 그대로 인양된 유물.';
    uniqueNote = pick(rng, [
      '염전 지대에서 화염·냉기 피해의 잔열이 2초 더 남는다.',
      '치명타 적중 시 도기 파편이 튀어 주변 적의 방어를 깎는다.',
      '저항 상한에 도달한 원소가 하나 이상이면 공격 속도가 안정된다.',
      '소켓에 보석을 장착하면 황동 테두리가 미세하게 공명한다.',
    ]);
  }

  const affixCountByRarity = { common: 1, magic: 2, rare: 4, unique: 5, set: 4 };
  const targetCount = affixCountByRarity[rarity];
  const pool = [...AFFIX_POOLS[tpl.category]];
  const affixes = {};
  const tierMult = 0.72 + RARITIES[rarity].rank * 0.12 + rng() * 0.22;

  for (let i = 0; i < targetCount && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const entry = pool.splice(idx, 1)[0];
    if (entry.key === 'moveSpeed' && tpl.key !== 'boots' && tpl.key !== 'cloak') {
      i--;
      continue;
    }
    const raw = entry.min + rng() * (entry.max - entry.min);
    const val = raw * Math.min(1.25, tierMult);
    affixes[entry.key] = entry.int ? Math.round(val) : Number(val.toFixed(1));
  }

  // Sockets
  let sockets = 0;
  if (tpl.maxSockets > 0) {
    const roll = rng();
    if (rarity === 'unique' || rarity === 'set') {
      sockets = Math.min(tpl.maxSockets, roll < 0.25 ? 1 : roll < 0.78 ? 2 : tpl.maxSockets);
    } else if (rarity === 'rare') {
      sockets = roll < 0.35 ? 0 : roll < 0.75 ? 1 : Math.min(tpl.maxSockets, 2);
    } else if (rarity === 'magic') {
      sockets = roll < 0.65 ? 0 : 1;
    }
  }

  // Occasionally pre-socket a gem on higher-tier items
  const gems = [];
  if (sockets > 0 && (rarity === 'unique' || rarity === 'set') && rng() < 0.28) {
    const famKeys = Object.keys(GEM_FAMILIES);
    gems.push(createGemItem(pick(rng, famKeys), randInt(rng, 0, 1), rng));
  }

  const level = randInt(rng, 42, 62);
  return buildEquipmentItem({
    templateKey: tpl.key,
    rarity,
    name,
    setId,
    level,
    sockets,
    gems,
    affixes,
    flavor,
    uniqueNote,
    seed: Math.floor(rng() * 100000),
  });
}

// Helper to pack items onto a grid without overlaps
function placeOnGrid(gridItems, cols, rows, item, preferredX = null, preferredY = null) {
  const occupied = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (const placed of gridItems) {
    const pw = placed.rotated ? placed.h : placed.w;
    const ph = placed.rotated ? placed.w : placed.h;
    for (let dy = 0; dy < ph; dy++) {
      for (let dx = 0; dx < pw; dx++) {
        if (placed.y + dy < rows && placed.x + dx < cols) {
          occupied[placed.y + dy][placed.x + dx] = true;
        }
      }
    }
  }

  const fits = (x, y, w, h) => {
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (occupied[y + dy][x + dx]) return false;
      }
    }
    return true;
  };

  if (preferredX !== null && preferredY !== null && fits(preferredX, preferredY, item.w, item.h)) {
    item.x = preferredX;
    item.y = preferredY;
    gridItems.push(item);
    return true;
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (fits(x, y, item.w, item.h)) {
        item.x = x;
        item.y = y;
        gridItems.push(item);
        return true;
      }
    }
  }
  return false;
}

export function generateInitialWorldState() {
  nextIdNum = 1;
  const rng = createRng(20261224);

  // =========================================================================
  // 1. CURATED 12 EQUIPPED ITEMS
  // Carefully balanced so:
  // - Fire Resist sits right near cap (78% raw -> 75% capped!), so replacing a Fire Res item
  //   triggers the iconic "화염 저항이 상한 아래로 떨어져요" warning!
  // - Salt-Warden Set has 2 pieces equipped (Chest + Shield), so equipping a 2H weapon
  //   removes Shield AND breaks the 2-piece Salt-Warden bonus (losing +260 Armor & +16% Fire Res)!
  // - Brass-Surveyor Set has 2 pieces equipped (Amulet + Ring2), so Ring1 vs Ring2 comparison
  //   dramatically shows why replacing Ring1 is smart while replacing Ring2 breaks the Set!
  // =========================================================================
  const equipped = {
    helm: buildEquipmentItem({
      templateKey: 'helm',
      rarity: 'rare',
      name: '해무의 도기 투구',
      level: 54,
      sockets: 1,
      gems: [createGemItem('celadon', 1, rng)],
      affixes: { maxHp: 130, coldRes: 22, lightRes: 14, armor: 85 },
      flavor: '소금바람을 막아주는 넓은 황동 차양이 달린 투구.',
      seed: 101,
    }),
    shoulders: buildEquipmentItem({
      templateKey: 'shoulders',
      rarity: 'magic',
      name: '염전 수호의 어깨보호구',
      level: 50,
      sockets: 0,
      affixes: { armor: 92, lightRes: 22, maxHp: 95 },
      flavor: '겹친 소성토 판을 황동 리벳으로 이은 견갑.',
      seed: 102,
    }),
    amulet: buildEquipmentItem({
      templateKey: 'amulet',
      rarity: 'set',
      setId: 'brassSurveyor',
      name: '황동 계측관의 나침 목걸이',
      level: 56,
      sockets: 1,
      gems: [createGemItem('amber', 1, rng)],
      affixes: { critChance: 5.5, dmgPct: 11, coldRes: 16 },
      flavor: SETS.brassSurveyor.theme,
      seed: 103,
    }),
    gloves: buildEquipmentItem({
      templateKey: 'gloves',
      rarity: 'rare',
      name: '가마터의 열기 장갑',
      level: 53,
      sockets: 0,
      affixes: { attackSpeed: 9, critChance: 4.5, fireRes: 14, maxHp: 80 },
      flavor: '불길 속 도기를 집어 올리던 장인의 석면 가죽 장갑.',
      seed: 104,
    }),
    chest: buildEquipmentItem({
      templateKey: 'chest',
      rarity: 'set',
      setId: 'saltWarden',
      name: '염전 파수꾼의 흉갑',
      level: 56,
      sockets: 2,
      gems: [createGemItem('celadon', 1, rng)],
      affixes: { maxHp: 185, armor: 140, coldRes: 18 },
      flavor: SETS.saltWarden.theme,
      seed: 105,
    }),
    cloak: buildEquipmentItem({
      templateKey: 'cloak',
      rarity: 'rare',
      name: '표백 돛천의 항해 망토',
      level: 52,
      sockets: 1,
      gems: [],
      affixes: { allRes: 6, moveSpeed: 10, maxHp: 100, lightRes: 16 },
      flavor: '소금물에 여러 번 빨아 단단해진 돛천 망토.',
      seed: 106,
    }),
    mainHand: buildEquipmentItem({
      templateKey: 'sword1h',
      rarity: 'rare',
      name: '백염의 선봉 직검',
      level: 55,
      sockets: 1,
      gems: [createGemItem('brineQuartz', 1, rng)],
      baseOverride: { baseMinDmg: 52, baseMaxDmg: 78, baseAps: 1.42 },
      affixes: { dmgPct: 14, flatPhysDmg: 18, attackSpeed: 8, critChance: 4.5 },
      flavor: '날 등선을 따라 염화 홈이 파인 원정대 표준 한손검.',
      seed: 107,
    }),
    belt: buildEquipmentItem({
      templateKey: 'belt',
      rarity: 'rare',
      name: '측량사의 황동 허리띠',
      level: 52,
      sockets: 0,
      affixes: { maxHp: 135, coldRes: 16, lightRes: 18, armor: 75 },
      flavor: '무거운 계측추를 매달아도 처지지 않는 두꺼운 가죽 벨트.',
      seed: 108,
    }),
    offHand: buildEquipmentItem({
      templateKey: 'shield',
      rarity: 'set',
      setId: 'saltWarden',
      name: '염전 파수꾼의 도기 방패',
      level: 56,
      sockets: 1,
      gems: [],
      baseOverride: { baseArmor: 295, baseBlock: 25 },
      affixes: { maxHp: 140, fireRes: 12, coldRes: 15, blockChance: 6 },
      flavor: SETS.saltWarden.theme,
      seed: 109,
    }),
    ring1: buildEquipmentItem({
      templateKey: 'ring',
      rarity: 'magic',
      name: '그을린 가마터 반지',
      level: 48,
      sockets: 0,
      affixes: { fireRes: 18, critChance: 3.0, maxHp: 60 },
      flavor: '불꽃 그을음이 얇게 입혀진 실용 반지.',
      seed: 110,
    }),
    boots: buildEquipmentItem({
      templateKey: 'boots',
      rarity: 'rare',
      name: '방파제의 징박이 장화',
      level: 54,
      sockets: 0,
      affixes: { moveSpeed: 12, coldRes: 16, lightRes: 18, armor: 95 },
      flavor: '미끄러운 소금 바닥에서도 단단히 버티는 황동 징 장화.',
      seed: 111,
    }),
    ring2: buildEquipmentItem({
      templateKey: 'ring',
      rarity: 'set',
      setId: 'brassSurveyor',
      name: '황동 계측관의 인장 반지',
      level: 56,
      sockets: 1,
      gems: [],
      affixes: { critDmg: 28, attackSpeed: 7, lightRes: 14 },
      flavor: SETS.brassSurveyor.theme,
      seed: 112,
    }),
  };

  // =========================================================================
  // 2. CURATED SHOWCASE ITEMS IN BACKPACK (Scattered intentionally for Auto-Sort!)
  // =========================================================================
  const backpack = [];

  // Showcase A: Powerful 2H Greatsword (2x4) — boosts DPS hugely, BUT unequips Shield AND breaks Salt-Warden 2pc!
  const showcase2H = buildEquipmentItem({
    templateKey: 'greatsword',
    rarity: 'unique',
    name: '〈백염의 천칭〉',
    level: 60,
    sockets: 2,
    gems: [],
    baseOverride: { baseMinDmg: 108, baseMaxDmg: 162, baseAps: 1.2 },
    affixes: { dmgPct: 22, flatFireDmg: 28, critDmg: 42, critChance: 6.5, attackSpeed: 10 },
    flavor: '염전 법정의 저울추를 녹여 벼려낸 거대한 양손 대검.',
    uniqueNote: '양손 장착 시 막대한 화력을 내지만 보조 방패와 파수꾼 세트가 해제됩니다.',
    seed: 201,
  });

  // Showcase B: High-DPS 1H Sword (1x3) — clean DPS upgrade, drops Fire Res if swapping or compares directly
  const showcase1H = buildEquipmentItem({
    templateKey: 'sword1h',
    rarity: 'unique',
    name: '〈가마심의 청화검〉',
    level: 59,
    sockets: 2,
    gems: [],
    baseOverride: { baseMinDmg: 60, baseMaxDmg: 92, baseAps: 1.48 },
    affixes: { dmgPct: 18, flatFireDmg: 24, critChance: 6.0, attackSpeed: 10 },
    flavor: '청화 유약이 날결을 따라 흐르는 날렵한 한손검.',
    uniqueNote: '빈 소켓 2개에 진사석이나 소금수정을 박으면 화력이 더 크게 뜁니다.',
    seed: 202,
  });

  // Showcase C: DPS Ring with NO Fire Resist — replacing Ring1 gives +DPS BUT drops Fire Res below 75% cap!
  const showcaseRingTradeoff = buildEquipmentItem({
    templateKey: 'ring',
    rarity: 'rare',
    name: '조류의 송곳니 반지',
    level: 58,
    sockets: 1,
    gems: [],
    affixes: { dmgPct: 15, critChance: 6.5, critDmg: 34, attackSpeed: 9 },
    flavor: '공격 성능은 출중하지만 화염 보호 각인이 빠진 황동 반지.',
    seed: 203,
  });

  // Showcase D: High Fire Resist Ring ("화염 저항 20 이상 반지" search hit!) + Brass-Surveyor 3rd piece?
  const showcaseRingFire = buildEquipmentItem({
    templateKey: 'ring',
    rarity: 'rare',
    name: '화구의 진사 인장',
    level: 57,
    sockets: 1,
    gems: [],
    affixes: { fireRes: 28, critChance: 5.5, dmgPct: 10, maxHp: 115 },
    flavor: '불가마의 열기를 고스란히 버텨내는 두꺼운 진사 유약 반지.',
    seed: 204,
  });

  // Showcase E: Set Helm (Salt-Warden's Helm) — equipping lets you keep 2pc even if swapping shield, OR pushes toward 4pc!
  const showcaseSetHelm = buildEquipmentItem({
    templateKey: 'helm',
    rarity: 'set',
    setId: 'saltWarden',
    name: '염전 파수꾼의 투구',
    level: 57,
    sockets: 2,
    gems: [],
    affixes: { maxHp: 165, fireRes: 20, armor: 130, allRes: 9 },
    flavor: SETS.saltWarden.theme,
    seed: 205,
  });

  // Showcase F: Kiln-Master Staff (2x4) — Set weapon
  const showcaseStaff = buildEquipmentItem({
    templateKey: 'staff',
    rarity: 'set',
    setId: 'kilnMaster',
    name: '가마 장인의 유약 지팡이',
    level: 58,
    sockets: 2,
    gems: [],
    baseOverride: { baseMinDmg: 96, baseMaxDmg: 148, baseAps: 1.26 },
    affixes: { fireDmgPct: 26, flatFireDmg: 32, critChance: 7, cdr: 9 },
    flavor: SETS.kilnMaster.theme,
    seed: 206,
  });

  // Showcase G: Gloves (Tide-Stalker) — breaks fire resist cap (-16% fireRes) while boosting DPS!
  const showcaseGloves = buildEquipmentItem({
    templateKey: 'gloves',
    rarity: 'set',
    setId: 'tideStalker',
    name: '조수 추적자의 장갑',
    level: 58,
    sockets: 1,
    gems: [],
    affixes: { attackSpeed: 14, critChance: 7.0, critDmg: 34, coldRes: 18 },
    flavor: SETS.tideStalker.theme,
    seed: 207,
  });

  // Showcase H: Bow (2x4), Dagger (1x2), Focus (2x2), Belt (2x1), Boots (2x2), Gems (1x1)
  const showcaseDagger = buildEquipmentItem({
    templateKey: 'dagger',
    rarity: 'rare',
    name: '썰물의 비취 비수',
    level: 55,
    sockets: 1,
    gems: [],
    affixes: { attackSpeed: 13, critChance: 6.5, flatColdDmg: 22, lifeOnHit: 24 },
    flavor: '가볍고 빠르게 찌르는 해안 척후대의 단검.',
    seed: 208,
  });

  const showcaseFocus = buildEquipmentItem({
    templateKey: 'focus',
    rarity: 'unique',
    name: '〈재의 등불〉',
    level: 57,
    sockets: 2,
    gems: [],
    affixes: { dmgPct: 16, fireDmgPct: 18, critChance: 5.5, fireRes: 22, cdr: 8 },
    flavor: '꺼지지 않는 가마 재를 담은 황동 격자 등불.',
    uniqueNote: '방패 대신 장착하면 방어와 파수꾼 세트를 내주고 화력이 올라갑니다.',
    seed: 209,
  });

  const showcaseBelt = buildEquipmentItem({
    templateKey: 'belt',
    rarity: 'set',
    setId: 'tideStalker',
    name: '조수 추적자의 허리띠',
    level: 56,
    sockets: 1,
    gems: [],
    affixes: { maxHp: 155, allRes: 11, attackSpeed: 7, fireRes: 16 },
    flavor: SETS.tideStalker.theme,
    seed: 210,
  });

  const showcaseGem1 = createGemItem('cinnabar', 2, rng);
  const showcaseGem2 = createGemItem('brineQuartz', 2, rng);
  const showcaseGem3 = createGemItem('cobalt', 1, rng);
  const showcaseGem4 = createGemItem('amber', 2, rng);
  const showcaseGem5 = createGemItem('celadon', 2, rng);

  // Place backpack items with deliberate fragmentation so Auto-Sort visibly compacts gaps!
  const backpackPlacements = [
    [showcase2H, 0, 0],           // 2x4 at top-left
    [showcase1H, 3, 0],           // 1x3 leaving gap at col 2!
    [showcaseSetHelm, 5, 0],      // 2x2 leaving gap at col 4!
    [showcaseRingTradeoff, 8, 0], // 1x1
    [showcaseRingFire, 9, 1],     // 1x1 staggered
    [showcaseFocus, 3, 3],        // 2x2 bottom-mid
    [showcaseGloves, 6, 3],       // 2x2 bottom-right-ish
    [showcaseDagger, 2, 4],       // 1x2 tucked near bottom
    [showcaseBelt, 0, 5],         // 2x1 bottom-left
    [showcaseGem1, 4, 2],
    [showcaseGem2, 7, 1],
    [showcaseGem3, 9, 4],
    [showcaseGem4, 8, 5],
    [showcaseGem5, 5, 5],
    [showcaseStaff, 8, 2],        // 2x4 won't fit at (8,2) since rows=6 -> fallback below
  ];

  for (const [item, px, py] of backpackPlacements) {
    if (!placeOnGrid(backpack, WORLD.backpackCols, WORLD.backpackRows, item, px, py)) {
      // If showcaseStaff doesn't fit in backpack, put it in Stash 0 later
      if (item !== showcaseStaff) {
        placeOnGrid(backpack, WORLD.backpackCols, WORLD.backpackRows, item);
      }
    }
  }

  // Add a few extra varied 1x1 / 1x2 / 2x1 pieces in backpack to reach ~18 items with nice breathing room
  const extraBagTemplates = ['amulet', 'ring', 'dagger', 'belt'];
  for (const tk of extraBagTemplates) {
    const it = generateProceduralItem(rng, tk);
    placeOnGrid(backpack, WORLD.backpackCols, WORLD.backpackRows, it);
  }

  // =========================================================================
  // 3. FOUR STASH TABS (~115+ items -> Total 145+ distinct procedural items!)
  // =========================================================================
  const stashes = [[], [], [], []];

  // Tab 0 (Ⅰ. 병기창): Weapons & Armor (all 10 weapon types represented clearly!)
  placeOnGrid(stashes[0], WORLD.stashCols, WORLD.stashRows, showcaseStaff, 0, 0);
  const armoryTemplates = [
    'bow', 'greataxe', 'spear', 'greatsword',
    'axe1h', 'mace', 'wand', 'sword1h', 'dagger',
    'shield', 'chest', 'helm', 'shoulders', 'boots',
    'gloves', 'cloak', 'bow', 'spear', 'mace', 'axe1h', 'wand',
  ];
  for (const tk of armoryTemplates) {
    const it = generateProceduralItem(rng, tk);
    placeOnGrid(stashes[0], WORLD.stashCols, WORLD.stashRows, it);
  }

  // Tab 1 (Ⅱ. 장신구함): Rings (several with Fire Res >= 20 for natural search!), Amulets, Belts, Set Pieces
  // Guarantee at least 4 rich Fire-Resist >= 20 rings across stash so searching "화염 저항 20 이상 반지" feels super rewarding
  const curatedFireRings = [
    { name: '가마벽의 진사 가락지', affixes: { fireRes: 26, maxHp: 110, critChance: 4.5, dmgPct: 8 } },
    { name: '백염 감시관의 반지',   affixes: { fireRes: 31, allRes: 10, attackSpeed: 8 } },
    { name: '황동 계측관의 예비 반지', setId: 'brassSurveyor', rarity: 'set', affixes: { fireRes: 22, critDmg: 30, maxHp: 95 } },
    { name: '잔열의 청화 반지',     affixes: { fireRes: 24, flatFireDmg: 16, critChance: 5.0 } },
  ];
  for (let i = 0; i < curatedFireRings.length; i++) {
    const cfg = curatedFireRings[i];
    const rItem = buildEquipmentItem({
      templateKey: 'ring',
      rarity: cfg.rarity || 'rare',
      setId: cfg.setId || null,
      name: cfg.name,
      level: 55 + i,
      sockets: i % 2 === 0 ? 1 : 0,
      affixes: cfg.affixes,
      flavor: '고온 가마 앞에서도 식지 않는 내화 유약 반지.',
      seed: 300 + i,
    });
    placeOnGrid(stashes[1], WORLD.stashCols, WORLD.stashRows, rItem);
  }

  // Add guaranteed Set pieces for all 4 sets in Tab 1 so players can complete 2pc/3pc/4pc sets!
  const curatedSetPieces = [
    { templateKey: 'boots', setId: 'saltWarden', name: '염전 파수꾼의 장화', affixes: { moveSpeed: 12, fireRes: 18, armor: 120, maxHp: 130 } },
    { templateKey: 'gloves', setId: 'saltWarden', name: '염전 파수꾼의 장갑', affixes: { attackSpeed: 9, armor: 110, coldRes: 20, maxHp: 115 } },
    { templateKey: 'cloak', setId: 'kilnMaster', name: '가마 장인의 유약 망토', affixes: { fireRes: 24, fireDmgPct: 16, cdr: 8, maxHp: 120 } },
    { templateKey: 'amulet', setId: 'kilnMaster', name: '가마 장인의 화로 목걸이', affixes: { fireDmgPct: 18, critDmg: 34, fireRes: 18, critChance: 5.5 } },
    { templateKey: 'shoulders', setId: 'tideStalker', name: '조수 추적자의 어깨보호구', affixes: { attackSpeed: 8, critChance: 4.5, lightRes: 22, maxHp: 110 } },
  ];
  for (let i = 0; i < curatedSetPieces.length; i++) {
    const cfg = curatedSetPieces[i];
    const sItem = buildEquipmentItem({
      templateKey: cfg.templateKey,
      rarity: 'set',
      setId: cfg.setId,
      name: cfg.name,
      level: 57,
      sockets: 1,
      affixes: cfg.affixes,
      flavor: SETS[cfg.setId].theme,
      seed: 350 + i,
    });
    placeOnGrid(stashes[1], WORLD.stashCols, WORLD.stashRows, sItem);
  }
  // Fill rest of Tab 1 with rings, amulets, belts
  const reliquaryTemplates = [
    'ring', 'amulet', 'ring', 'amulet', 'ring', 'belt', 'ring', 'amulet',
    'ring', 'ring', 'amulet', 'belt', 'ring', 'amulet', 'ring', 'ring',
    'amulet', 'ring', 'ring', 'amulet', 'ring', 'belt', 'ring', 'amulet',
  ];
  for (const tk of reliquaryTemplates) {
    const it = generateProceduralItem(rng, tk);
    placeOnGrid(stashes[1], WORLD.stashCols, WORLD.stashRows, it);
  }

  // Tab 2 (Ⅲ. 유약·보석): 30+ Gems across all 5 families & 3 tiers + socketed relic gear
  const gemFams = Object.keys(GEM_FAMILIES);
  for (let i = 0; i < 32; i++) {
    const fam = gemFams[i % gemFams.length];
    const tier = i < 12 ? 0 : i < 24 ? 1 : 2;
    const gem = createGemItem(fam, tier, rng);
    placeOnGrid(stashes[2], WORLD.stashCols, WORLD.stashRows, gem);
  }
  const socketGearTemplates = ['sword1h', 'wand', 'focus', 'helm', 'shield', 'ring', 'amulet', 'dagger'];
  for (const tk of socketGearTemplates) {
    const it = generateProceduralItem(rng, tk, 'rare');
    it.sockets = Math.max(1, TEMPLATE_MAP[tk].maxSockets);
    placeOnGrid(stashes[2], WORLD.stashCols, WORLD.stashRows, it);
  }

  // Tab 3 (Ⅳ. 원정 예비): Mixed expedition loot across all rarities & archetypes
  const reserveTemplates = [
    'greatsword', 'bow', 'staff', 'spear', 'greataxe',
    'chest', 'cloak', 'shield', 'focus', 'helm',
    'shoulders', 'gloves', 'boots', 'belt', 'sword1h',
    'axe1h', 'mace', 'dagger', 'wand', 'ring', 'amulet',
    'ring', 'ring', 'amulet', 'dagger',
  ];
  for (const tk of reserveTemplates) {
    const it = generateProceduralItem(rng, tk);
    placeOnGrid(stashes[3], WORLD.stashCols, WORLD.stashRows, it);
  }

  // Ensure total count is comfortably > 120 (typically ~140-150!)
  return {
    equipped,
    backpack,
    stashes,
    materials: { brass: 48, glaze: 32, crystal: 9 },
  };
}
