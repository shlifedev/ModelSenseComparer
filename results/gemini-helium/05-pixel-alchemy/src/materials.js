export const STATE_EMPTY = 0;
export const STATE_SOLID = 1;
export const STATE_POWDER = 2;
export const STATE_LIQUID = 3;
export const STATE_GAS = 4;

export const MAT = {
  EMPTY: 0,
  STONE: 1,
  DIRT: 2,
  SAND: 3,
  WATER: 4,
  OIL: 5,
  LAVA: 6,
  ACID: 7,
  STEAM: 8,
  SMOKE: 9,
  FIRE: 10,
  WOOD: 11,
  ICE: 12,
  GUNPOWDER: 13,
  METAL: 14,
  POISON: 15,
  MOSS: 16,
  OBSIDIAN: 17,
  SNOW: 18,
  EMBER: 19,
  TOXIC_GAS: 20,
  GLASS: 21,
  ASH: 22,
  BLOOD: 23,
  GOLD: 24,
};

export const MAT_COUNT = 25;

// Flags bitmask
export const FLAG_FLAMMABLE = 1 << 0;
export const FLAG_CORRODIBLE = 1 << 1;
export const FLAG_OPAQUE = 1 << 2;
export const FLAG_EMISSIVE = 1 << 3;
export const FLAG_RIGID_OK = 1 << 4;
export const FLAG_ANIMATED = 1 << 5;
export const FLAG_SLIPPERY = 1 << 6;
export const FLAG_CONDUCTIVE = 1 << 7;
export const FLAG_EXPLOSIVE = 1 << 8;
export const FLAG_FRAGILE = 1 << 9;
export const FLAG_COLLECTIBLE = 1 << 10;
export const FLAG_SEMI_OPAQUE = 1 << 11;

export function packABGR(r, g, b, a = 255) {
  return (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}

export const MAT_DEFS = [
  {
    id: MAT.EMPTY, key: 'empty', name: '공기', state: STATE_EMPTY,
    density: 0, dispersion: 0, mass: 0, hardness: 0,
    colors: [[0, 0, 0, 0]], flags: 0, sandbox: false,
  },
  {
    id: MAT.STONE, key: 'stone', name: '돌', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 3.0, hardness: 4,
    colors: [[102, 108, 118, 255], [92, 98, 108, 255], [116, 121, 130, 255], [82, 87, 98, 255]],
    flags: FLAG_CORRODIBLE | FLAG_OPAQUE | FLAG_RIGID_OK, sandbox: true,
  },
  {
    id: MAT.DIRT, key: 'dirt', name: '흙', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 1.8, hardness: 2,
    colors: [[118, 86, 62, 255], [104, 74, 52, 255], [132, 96, 68, 255], [94, 68, 48, 255]],
    flags: FLAG_CORRODIBLE | FLAG_OPAQUE | FLAG_RIGID_OK, sandbox: true,
  },
  {
    id: MAT.SAND, key: 'sand', name: '모래', state: STATE_POWDER,
    density: 190, dispersion: 0, mass: 1.5, hardness: 1,
    colors: [[224, 194, 122, 255], [214, 182, 108, 255], [234, 206, 138, 255], [202, 168, 96, 255]],
    flags: FLAG_CORRODIBLE | FLAG_OPAQUE, sandbox: true,
  },
  {
    id: MAT.WATER, key: 'water', name: '물', state: STATE_LIQUID,
    density: 100, dispersion: 5, mass: 1.0, hardness: 0,
    colors: [[52, 138, 214, 215], [44, 126, 202, 215], [64, 154, 228, 215], [38, 118, 192, 215]],
    flags: FLAG_ANIMATED | FLAG_CONDUCTIVE, sandbox: true,
  },
  {
    id: MAT.OIL, key: 'oil', name: '기름', state: STATE_LIQUID,
    density: 80, dispersion: 4, mass: 0.8, hardness: 0,
    colors: [[42, 34, 48, 240], [52, 42, 58, 240], [34, 28, 38, 240], [64, 48, 62, 240]],
    flags: FLAG_FLAMMABLE | FLAG_SLIPPERY | FLAG_ANIMATED, sandbox: true,
  },
  {
    id: MAT.LAVA, key: 'lava', name: '용암', state: STATE_LIQUID,
    density: 180, dispersion: 2, mass: 2.5, hardness: 0,
    colors: [[255, 112, 24, 255], [255, 158, 34, 255], [232, 72, 16, 255], [255, 208, 74, 255]],
    flags: FLAG_EMISSIVE | FLAG_ANIMATED, lightR: 255, lightG: 128, lightB: 44, lightRad: 72, sandbox: true,
  },
  {
    id: MAT.ACID, key: 'acid', name: '산', state: STATE_LIQUID,
    density: 118, dispersion: 4, mass: 1.15, hardness: 0,
    colors: [[102, 242, 72, 232], [84, 222, 56, 232], [134, 255, 92, 232], [68, 198, 48, 232]],
    flags: FLAG_EMISSIVE | FLAG_ANIMATED | FLAG_CONDUCTIVE, lightR: 108, lightG: 255, lightB: 82, lightRad: 44, sandbox: true,
  },
  {
    id: MAT.STEAM, key: 'steam', name: '증기', state: STATE_GAS,
    density: -3, dispersion: 3, mass: 0.1, hardness: 0,
    colors: [[212, 224, 236, 155], [226, 234, 244, 145], [194, 208, 224, 150]],
    flags: FLAG_ANIMATED, sandbox: true, defaultLife: 190,
  },
  {
    id: MAT.SMOKE, key: 'smoke', name: '연기', state: STATE_GAS,
    density: -2, dispersion: 2, mass: 0.1, hardness: 0,
    colors: [[72, 74, 80, 175], [56, 58, 64, 175], [88, 90, 96, 160]],
    flags: FLAG_ANIMATED | FLAG_SEMI_OPAQUE, sandbox: true, defaultLife: 110,
  },
  {
    id: MAT.FIRE, key: 'fire', name: '불', state: STATE_GAS,
    density: -4, dispersion: 2, mass: 0.05, hardness: 0,
    colors: [[255, 228, 96, 245], [255, 166, 38, 245], [255, 98, 24, 235], [230, 52, 16, 225]],
    flags: FLAG_EMISSIVE | FLAG_ANIMATED, lightR: 255, lightG: 162, lightB: 60, lightRad: 68, sandbox: true, defaultLife: 34,
  },
  {
    id: MAT.WOOD, key: 'wood', name: '나무', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 0.72, hardness: 2,
    colors: [[138, 92, 52, 255], [122, 78, 42, 255], [152, 102, 58, 255], [108, 68, 36, 255]],
    flags: FLAG_FLAMMABLE | FLAG_CORRODIBLE | FLAG_OPAQUE | FLAG_RIGID_OK, sandbox: true,
  },
  {
    id: MAT.ICE, key: 'ice', name: '얼음', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 0.9, hardness: 2,
    colors: [[164, 222, 252, 230], [142, 206, 244, 230], [192, 236, 255, 230], [128, 192, 236, 230]],
    flags: FLAG_CORRODIBLE | FLAG_RIGID_OK | FLAG_SLIPPERY | FLAG_FRAGILE | FLAG_SEMI_OPAQUE, sandbox: true,
  },
  {
    id: MAT.GUNPOWDER, key: 'gunpowder', name: '화약', state: STATE_POWDER,
    density: 160, dispersion: 0, mass: 1.2, hardness: 1,
    colors: [[54, 52, 56, 255], [44, 42, 46, 255], [68, 62, 62, 255], [38, 36, 40, 255]],
    flags: FLAG_FLAMMABLE | FLAG_EXPLOSIVE | FLAG_CORRODIBLE | FLAG_OPAQUE, sandbox: true,
  },
  {
    id: MAT.METAL, key: 'metal', name: '금속', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 5.5, hardness: 7,
    colors: [[138, 148, 162, 255], [118, 128, 142, 255], [160, 170, 184, 255], [98, 108, 122, 255]],
    flags: FLAG_CORRODIBLE | FLAG_OPAQUE | FLAG_RIGID_OK | FLAG_CONDUCTIVE, sandbox: true,
  },
  {
    id: MAT.POISON, key: 'poison', name: '독', state: STATE_LIQUID,
    density: 112, dispersion: 4, mass: 1.08, hardness: 0,
    colors: [[154, 54, 212, 224], [128, 42, 188, 224], [182, 74, 234, 224], [106, 36, 162, 224]],
    flags: FLAG_EMISSIVE | FLAG_ANIMATED, lightR: 168, lightG: 66, lightB: 235, lightRad: 34, sandbox: true,
  },
  {
    id: MAT.MOSS, key: 'moss', name: '이끼', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 0.45, hardness: 1,
    colors: [[66, 152, 68, 255], [52, 132, 54, 255], [88, 178, 76, 255], [44, 112, 48, 255]],
    flags: FLAG_FLAMMABLE | FLAG_CORRODIBLE | FLAG_OPAQUE | FLAG_RIGID_OK, sandbox: true, defaultLife: 40,
  },
  {
    id: MAT.OBSIDIAN, key: 'obsidian', name: '흑요석', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 4.5, hardness: 9,
    colors: [[42, 34, 54, 255], [32, 26, 44, 255], [58, 44, 72, 255], [26, 20, 34, 255]],
    flags: FLAG_OPAQUE | FLAG_RIGID_OK, sandbox: true,
  },
  {
    id: MAT.SNOW, key: 'snow', name: '눈', state: STATE_POWDER,
    density: 130, dispersion: 0, mass: 0.6, hardness: 1,
    colors: [[238, 246, 255, 255], [222, 236, 252, 255], [248, 252, 255, 255]],
    flags: FLAG_OPAQUE | FLAG_SLIPPERY, sandbox: true,
  },
  {
    id: MAT.EMBER, key: 'ember', name: '불씨', state: STATE_POWDER,
    density: 170, dispersion: 0, mass: 0.5, hardness: 1,
    colors: [[255, 132, 32, 255], [238, 82, 20, 255], [255, 202, 64, 255], [142, 52, 24, 255]],
    flags: FLAG_EMISSIVE | FLAG_ANIMATED, lightR: 255, lightG: 118, lightB: 32, lightRad: 38, sandbox: true, defaultLife: 90,
  },
  {
    id: MAT.TOXIC_GAS, key: 'toxic_gas', name: '독가스', state: STATE_GAS,
    density: -1, dispersion: 3, mass: 0.12, hardness: 0,
    colors: [[138, 212, 74, 148], [116, 188, 62, 148], [164, 230, 96, 138]],
    flags: FLAG_ANIMATED | FLAG_FLAMMABLE | FLAG_SEMI_OPAQUE, sandbox: true, defaultLife: 185,
  },
  {
    id: MAT.GLASS, key: 'glass', name: '유리', state: STATE_SOLID,
    density: 999, dispersion: 0, mass: 2.0, hardness: 3,
    colors: [[198, 236, 244, 140], [176, 224, 236, 130], [222, 248, 255, 165]],
    flags: FLAG_RIGID_OK | FLAG_FRAGILE, sandbox: true,
  },
  {
    id: MAT.ASH, key: 'ash', name: '재', state: STATE_POWDER,
    density: 120, dispersion: 0, mass: 0.4, hardness: 1,
    colors: [[118, 114, 112, 255], [98, 94, 92, 255], [134, 130, 126, 255]],
    flags: FLAG_OPAQUE, sandbox: true,
  },
  {
    id: MAT.BLOOD, key: 'blood', name: '피', state: STATE_LIQUID,
    density: 105, dispersion: 4, mass: 1.04, hardness: 0,
    colors: [[172, 24, 34, 240], [148, 18, 26, 240], [194, 34, 44, 240]],
    flags: FLAG_ANIMATED, sandbox: true,
  },
  {
    id: MAT.GOLD, key: 'gold', name: '금', state: STATE_POWDER,
    density: 240, dispersion: 0, mass: 4.5, hardness: 2,
    colors: [[255, 214, 68, 255], [238, 182, 34, 255], [255, 238, 118, 255], [214, 152, 24, 255]],
    flags: FLAG_ANIMATED | FLAG_CONDUCTIVE | FLAG_COLLECTIBLE | FLAG_EMISSIVE, lightR: 255, lightG: 214, lightB: 84, lightRad: 20, sandbox: true,
  },
];

// Fast flat typed lookup arrays for hot loops
export const MAT_STATE = new Uint8Array(MAT_COUNT);
export const MAT_DENSITY = new Int16Array(MAT_COUNT);
export const MAT_DISPERSION = new Uint8Array(MAT_COUNT);
export const MAT_FLAGS = new Uint16Array(MAT_COUNT);
export const MAT_MASS = new Float32Array(MAT_COUNT);
export const MAT_HARDNESS = new Uint8Array(MAT_COUNT);
export const MAT_DEFAULT_LIFE = new Uint8Array(MAT_COUNT);
export const MAT_PALETTE_32 = new Array(MAT_COUNT);
export const MAT_COLOR_CSS = new Array(MAT_COUNT);

for (let i = 0; i < MAT_COUNT; i++) {
  const d = MAT_DEFS[i];
  MAT_STATE[i] = d.state;
  MAT_DENSITY[i] = d.density;
  MAT_DISPERSION[i] = d.dispersion;
  MAT_FLAGS[i] = d.flags;
  MAT_MASS[i] = d.mass;
  MAT_HARDNESS[i] = d.hardness;
  MAT_DEFAULT_LIFE[i] = d.defaultLife || 0;
  const pal = new Uint32Array(256);
  const cols = d.colors;
  for (let v = 0; v < 256; v++) {
    const base = cols[v % cols.length];
    const jitter = ((v * 37) % 19) - 9;
    if (d.id === MAT.EMPTY) {
      pal[v] = 0;
    } else {
      const r = Math.max(0, Math.min(255, base[0] + jitter));
      const g = Math.max(0, Math.min(255, base[1] + jitter));
      const b = Math.max(0, Math.min(255, base[2] + jitter));
      pal[v] = packABGR(r, g, b, base[3]);
    }
  }
  MAT_PALETTE_32[i] = pal;
  const c0 = cols[0];
  MAT_COLOR_CSS[i] = `rgba(${c0[0]},${c0[1]},${c0[2]},${(c0[3] / 255).toFixed(2)})`;
}

// Declarative reaction data table.
// Every material-to-material transformation is defined strictly here.
// resA / resB: resulting material id, or -1 to leave unchanged.
// lifeA / lifeB: optional explicit initial life (0 uses MAT_DEFAULT_LIFE).
// spawn: optional extra material spawned in adjacent empty cell.
// explode: if > 0, triggers blast explosion of this radius at contact point.
export const REACTION_RULES = [
  // Water <-> Lava closed loop (with steam cooling back into water in world step)
  { a: MAT.WATER, b: MAT.LAVA, resA: MAT.STEAM, resB: MAT.STONE, chance: 220, spawn: MAT.STEAM, lifeA: 210, symmetric: true, tag: 'water_lava' },
  { a: MAT.WATER, b: MAT.FIRE, resA: MAT.STEAM, resB: MAT.EMPTY, chance: 245, lifeA: 155, symmetric: true, tag: 'water_fire' },
  { a: MAT.BLOOD, b: MAT.FIRE, resA: MAT.STEAM, resB: MAT.EMPTY, chance: 215, lifeA: 120, symmetric: true, tag: 'blood_fire' },
  { a: MAT.BLOOD, b: MAT.LAVA, resA: MAT.STEAM, resB: MAT.STONE, chance: 190, lifeA: 150, symmetric: true, tag: 'blood_lava' },
  { a: MAT.WATER, b: MAT.EMBER, resA: MAT.STEAM, resB: MAT.ASH, chance: 220, lifeA: 120, symmetric: true, tag: 'water_ember' },

  // Ice & Snow thermal loop
  { a: MAT.ICE, b: MAT.LAVA, resA: MAT.WATER, resB: MAT.STONE, chance: 170, spawn: MAT.STEAM, symmetric: true, tag: 'ice_lava' },
  { a: MAT.ICE, b: MAT.FIRE, resA: MAT.WATER, resB: MAT.EMPTY, chance: 125, spawn: MAT.STEAM, symmetric: true, tag: 'ice_fire' },
  { a: MAT.ICE, b: MAT.EMBER, resA: MAT.WATER, resB: MAT.ASH, chance: 105, spawn: MAT.STEAM, symmetric: true, tag: 'ice_ember' },
  { a: MAT.ICE, b: MAT.STEAM, resA: -1, resB: MAT.WATER, chance: 90, symmetric: true, tag: 'steam_condense_ice' },
  { a: MAT.SNOW, b: MAT.LAVA, resA: MAT.STEAM, resB: -1, chance: 210, spawn: MAT.WATER, lifeA: 170, symmetric: true, tag: 'snow_lava' },
  { a: MAT.SNOW, b: MAT.FIRE, resA: MAT.WATER, resB: MAT.EMPTY, chance: 195, spawn: MAT.STEAM, symmetric: true, tag: 'snow_fire' },
  { a: MAT.SNOW, b: MAT.EMBER, resA: MAT.WATER, resB: MAT.SMOKE, chance: 170, symmetric: true, tag: 'snow_ember' },
  { a: MAT.SNOW, b: MAT.STEAM, resA: MAT.WATER, resB: MAT.WATER, chance: 55, symmetric: true, tag: 'steam_condense_snow' },

  // Sand vitrification
  { a: MAT.SAND, b: MAT.LAVA, resA: MAT.GLASS, resB: MAT.STONE, chance: 16, spawn: MAT.SMOKE, symmetric: true, tag: 'sand_glass' },

  // Flammable chain reactions
  { a: MAT.FIRE, b: MAT.OIL, resA: MAT.FIRE, resB: MAT.FIRE, chance: 235, spawn: MAT.SMOKE, lifeA: 42, lifeB: 54, symmetric: true, tag: 'oil_ignite' },
  { a: MAT.LAVA, b: MAT.OIL, resA: -1, resB: MAT.FIRE, chance: 245, spawn: MAT.SMOKE, lifeB: 60, symmetric: true, tag: 'oil_lava' },
  { a: MAT.EMBER, b: MAT.OIL, resA: MAT.FIRE, resB: MAT.FIRE, chance: 210, spawn: MAT.SMOKE, lifeA: 48, lifeB: 56, symmetric: true, tag: 'oil_ember' },

  { a: MAT.FIRE, b: MAT.WOOD, resA: -1, resB: MAT.EMBER, chance: 28, spawn: MAT.FIRE, lifeB: 105, symmetric: true, tag: 'wood_burn' },
  { a: MAT.LAVA, b: MAT.WOOD, resA: -1, resB: MAT.FIRE, chance: 72, spawn: MAT.SMOKE, lifeB: 65, symmetric: true, tag: 'wood_lava' },
  { a: MAT.EMBER, b: MAT.WOOD, resA: -1, resB: MAT.EMBER, chance: 16, spawn: MAT.SMOKE, lifeB: 98, symmetric: true, tag: 'wood_ember' },

  { a: MAT.FIRE, b: MAT.MOSS, resA: MAT.FIRE, resB: MAT.ASH, chance: 150, spawn: MAT.SMOKE, lifeA: 34, symmetric: true, tag: 'moss_burn' },
  { a: MAT.LAVA, b: MAT.MOSS, resA: -1, resB: MAT.FIRE, chance: 215, spawn: MAT.ASH, lifeB: 38, symmetric: true, tag: 'moss_lava' },
  { a: MAT.EMBER, b: MAT.MOSS, resA: MAT.FIRE, resB: MAT.ASH, chance: 115, spawn: MAT.SMOKE, lifeA: 30, symmetric: true, tag: 'moss_ember' },

  // Explosive reactions
  { a: MAT.FIRE, b: MAT.GUNPOWDER, resA: MAT.FIRE, resB: MAT.FIRE, chance: 255, explode: 19, symmetric: true, tag: 'gunpowder_explode' },
  { a: MAT.LAVA, b: MAT.GUNPOWDER, resA: -1, resB: MAT.FIRE, chance: 255, explode: 21, symmetric: true, tag: 'gunpowder_lava' },
  { a: MAT.EMBER, b: MAT.GUNPOWDER, resA: MAT.FIRE, resB: MAT.FIRE, chance: 255, explode: 19, symmetric: true, tag: 'gunpowder_ember' },

  // Poison & Toxic Gas reactions
  { a: MAT.FIRE, b: MAT.POISON, resA: MAT.TOXIC_GAS, resB: MAT.TOXIC_GAS, chance: 175, spawn: MAT.FIRE, lifeA: 185, lifeB: 185, symmetric: true, tag: 'poison_boil' },
  { a: MAT.LAVA, b: MAT.POISON, resA: -1, resB: MAT.TOXIC_GAS, chance: 220, spawn: MAT.SMOKE, lifeB: 200, symmetric: true, tag: 'poison_lava' },
  { a: MAT.FIRE, b: MAT.TOXIC_GAS, resA: MAT.FIRE, resB: MAT.SMOKE, chance: 145, explode: 6, symmetric: true, tag: 'toxic_ignition' },

  // Acid corrosion table (Glass & Obsidian are immune!)
  { a: MAT.ACID, b: MAT.STONE, resA: MAT.TOXIC_GAS, resB: MAT.EMPTY, chance: 26, spawn: MAT.SMOKE, lifeA: 90, symmetric: true, tag: 'acid_stone' },
  { a: MAT.ACID, b: MAT.DIRT, resA: MAT.TOXIC_GAS, resB: MAT.EMPTY, chance: 62, spawn: MAT.SMOKE, lifeA: 100, symmetric: true, tag: 'acid_dirt' },
  { a: MAT.ACID, b: MAT.SAND, resA: MAT.SMOKE, resB: MAT.EMPTY, chance: 55, lifeA: 85, symmetric: true, tag: 'acid_sand' },
  { a: MAT.ACID, b: MAT.WOOD, resA: MAT.SMOKE, resB: MAT.EMPTY, chance: 78, lifeA: 105, symmetric: true, tag: 'acid_wood' },
  { a: MAT.ACID, b: MAT.MOSS, resA: MAT.TOXIC_GAS, resB: MAT.EMPTY, chance: 150, lifeA: 95, symmetric: true, tag: 'acid_moss' },
  { a: MAT.ACID, b: MAT.METAL, resA: MAT.TOXIC_GAS, resB: MAT.EMPTY, chance: 9, spawn: MAT.SMOKE, lifeA: 115, symmetric: true, tag: 'acid_metal' },
  { a: MAT.ACID, b: MAT.GUNPOWDER, resA: MAT.TOXIC_GAS, resB: MAT.SMOKE, chance: 145, lifeA: 100, symmetric: true, tag: 'acid_neutralize_gp' },
  { a: MAT.ACID, b: MAT.ICE, resA: MAT.TOXIC_GAS, resB: MAT.WATER, chance: 95, lifeA: 80, symmetric: true, tag: 'acid_ice' },
  { a: MAT.ACID, b: MAT.SNOW, resA: MAT.TOXIC_GAS, resB: MAT.WATER, chance: 135, lifeA: 80, symmetric: true, tag: 'acid_snow' },
  { a: MAT.ACID, b: MAT.WATER, resA: MAT.POISON, resB: -1, chance: 2, symmetric: true, tag: 'acid_dilute' },

  // Moss hydration (recharges growth energy)
  { a: MAT.MOSS, b: MAT.WATER, resA: -1, resB: -1, chance: 20, lifeA: 95, symmetric: true, tag: 'moss_hydrate' },
];

// Build O(1) lookup table indexed by (matA * MAT_COUNT + matB)
// Stores index+1 into COMPILED_REACTIONS (0 means no reaction).
export const COMPILED_REACTIONS = [null];
export const REACTION_LUT = new Uint16Array(MAT_COUNT * MAT_COUNT);

for (let i = 0; i < REACTION_RULES.length; i++) {
  const r = REACTION_RULES[i];
  const fwd = {
    a: r.a,
    b: r.b,
    resA: r.resA,
    resB: r.resB,
    lifeA: r.lifeA || 0,
    lifeB: r.lifeB || 0,
    spawn: r.spawn || 0,
    chance: r.chance,
    explode: r.explode || 0,
    tag: r.tag,
  };
  const fwdIdx = COMPILED_REACTIONS.length;
  COMPILED_REACTIONS.push(fwd);
  REACTION_LUT[r.a * MAT_COUNT + r.b] = fwdIdx;

  if (r.symmetric && r.a !== r.b) {
    const rev = {
      a: r.b,
      b: r.a,
      resA: r.resB,
      resB: r.resA,
      lifeA: r.lifeB || 0,
      lifeB: r.lifeA || 0,
      spawn: r.spawn || 0,
      chance: r.chance,
      explode: r.explode || 0,
      tag: r.tag,
    };
    const revIdx = COMPILED_REACTIONS.length;
    COMPILED_REACTIONS.push(rev);
    REACTION_LUT[r.b * MAT_COUNT + r.a] = revIdx;
  }
}

export const SANDBOX_MATERIALS = MAT_DEFS.filter((d) => d.sandbox).map((d) => d.id);
export const REAL_MATERIAL_COUNT = MAT_COUNT - 1;
