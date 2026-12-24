// Material definitions, visual palettes, physical properties, and data-driven reaction tables.
// All materials (21 total, 20 non-empty) and all alchemy reactions are defined declaratively here.

export const MAT = {
  EMPTY: 0,
  STONE: 1,
  SAND: 2,
  WATER: 3,
  OIL: 4,
  LAVA: 5,
  ACID: 6,
  STEAM: 7,
  SMOKE: 8,
  FIRE: 9,
  WOOD: 10,
  ICE: 11,
  GUNPOWDER: 12,
  METAL: 13,
  POISON: 14,
  MOSS: 15,
  EMBER: 16,
  TOXIC_GAS: 17,
  GOLD: 18,
  SLIME: 19,
  BEDROCK: 20,
};

export const MAT_COUNT = 21;
export const MAT_STRIDE = 32; // power of 2 for fast (a << 5) | b indexing

export const CAT = {
  EMPTY: 0,
  STATIC: 1,
  POWDER: 2,
  LIQUID: 3,
  GAS: 4,
  LIVING: 5,
  BURNING: 6,
};

// Pack RGBA into little-endian Uint32 (ABGR) for direct ImageData Uint32Array writes.
export function packABGR(r, g, b, a = 255) {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

export const MATERIALS = [
  {
    id: MAT.EMPTY,
    key: 'EMPTY',
    nameKo: '공기',
    nameEn: 'Empty',
    cat: CAT.EMPTY,
    density: 0,
    dispersion: 0,
    mass: 0,
    flammable: false,
    solid: false,
    liquid: false,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.0,
    emit: null,
    baseColor: [16, 18, 28],
    varRange: 0,
    defaultLife: 0,
    sandbox: true,
    group: 'tool',
  },
  {
    id: MAT.STONE,
    key: 'STONE',
    nameKo: '돌',
    nameEn: 'Stone',
    cat: CAT.STATIC,
    density: 100,
    dispersion: 0,
    mass: 3.0,
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: true,
    blastResist: 0.45,
    opacity: 1.0,
    emit: null,
    baseColor: [98, 102, 114],
    varRange: 18,
    defaultLife: 0,
    sandbox: true,
    group: 'solid',
  },
  {
    id: MAT.SAND,
    key: 'SAND',
    nameKo: '모래',
    nameEn: 'Sand',
    cat: CAT.POWDER,
    density: 60,
    dispersion: 0,
    mass: 2.0,
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: false,
    blastResist: 0.1,
    opacity: 0.92,
    emit: null,
    baseColor: [216, 184, 112],
    varRange: 22,
    defaultLife: 0,
    sandbox: true,
    group: 'powder',
  },
  {
    id: MAT.WATER,
    key: 'WATER',
    nameKo: '물',
    nameEn: 'Water',
    cat: CAT.LIQUID,
    density: 20,
    dispersion: 5,
    mass: 1.0,
    flammable: false,
    solid: false,
    liquid: true,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.22,
    emit: null,
    baseColor: [44, 134, 218],
    varRange: 16,
    defaultLife: 0,
    sandbox: true,
    group: 'liquid',
  },
  {
    id: MAT.OIL,
    key: 'OIL',
    nameKo: '기름',
    nameEn: 'Oil',
    cat: CAT.LIQUID,
    density: 12,
    dispersion: 4,
    mass: 0.8,
    flammable: true,
    solid: false,
    liquid: true,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.45,
    emit: null,
    baseColor: [64, 48, 36],
    varRange: 14,
    defaultLife: 0,
    sandbox: true,
    group: 'liquid',
  },
  {
    id: MAT.LAVA,
    key: 'LAVA',
    nameKo: '용암',
    nameEn: 'Lava',
    cat: CAT.LIQUID,
    density: 45,
    dispersion: 2,
    mass: 3.2,
    flammable: false,
    solid: false,
    liquid: true,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.35,
    emit: [255, 108, 28, 1.35],
    baseColor: [248, 92, 22],
    varRange: 28,
    defaultLife: 0,
    sandbox: true,
    group: 'liquid',
  },
  {
    id: MAT.ACID,
    key: 'ACID',
    nameKo: '산',
    nameEn: 'Acid',
    cat: CAT.LIQUID,
    density: 24,
    dispersion: 4,
    mass: 1.15,
    flammable: false,
    solid: false,
    liquid: true,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.25,
    emit: [92, 255, 86, 0.72],
    baseColor: [110, 242, 68],
    varRange: 22,
    defaultLife: 0,
    sandbox: true,
    group: 'liquid',
  },
  {
    id: MAT.STEAM,
    key: 'STEAM',
    nameKo: '증기',
    nameEn: 'Steam',
    cat: CAT.GAS,
    density: 2,
    dispersion: 3,
    mass: 0.1,
    flammable: false,
    solid: false,
    liquid: false,
    gas: true,
    detachable: false,
    blastResist: 0,
    opacity: 0.08,
    emit: null,
    baseColor: [204, 224, 242],
    varRange: 18,
    defaultLife: 170,
    sandbox: true,
    group: 'gas',
  },
  {
    id: MAT.SMOKE,
    key: 'SMOKE',
    nameKo: '연기',
    nameEn: 'Smoke',
    cat: CAT.GAS,
    density: 3,
    dispersion: 2,
    mass: 0.1,
    flammable: false,
    solid: false,
    liquid: false,
    gas: true,
    detachable: false,
    blastResist: 0,
    opacity: 0.16,
    emit: null,
    baseColor: [74, 76, 84],
    varRange: 16,
    defaultLife: 95,
    sandbox: true,
    group: 'gas',
  },
  {
    id: MAT.FIRE,
    key: 'FIRE',
    nameKo: '불',
    nameEn: 'Fire',
    cat: CAT.GAS,
    density: 1,
    dispersion: 2,
    mass: 0.05,
    flammable: false,
    solid: false,
    liquid: false,
    gas: true,
    detachable: false,
    blastResist: 0,
    opacity: 0.0,
    emit: [255, 168, 48, 1.55],
    baseColor: [255, 162, 34],
    varRange: 34,
    defaultLife: 36,
    sandbox: true,
    group: 'gas',
  },
  {
    id: MAT.WOOD,
    key: 'WOOD',
    nameKo: '나무',
    nameEn: 'Wood',
    cat: CAT.STATIC,
    density: 100,
    dispersion: 0,
    mass: 0.72, // floats on water!
    flammable: true,
    solid: true,
    liquid: false,
    gas: false,
    detachable: true,
    blastResist: 0.2,
    opacity: 1.0,
    emit: null,
    baseColor: [138, 86, 46],
    varRange: 18,
    defaultLife: 0,
    sandbox: true,
    group: 'solid',
  },
  {
    id: MAT.ICE,
    key: 'ICE',
    nameKo: '얼음',
    nameEn: 'Ice',
    cat: CAT.STATIC,
    density: 100,
    dispersion: 0,
    mass: 0.88, // floats on water!
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: true,
    blastResist: 0.22,
    opacity: 0.35,
    emit: [110, 200, 255, 0.15],
    baseColor: [148, 220, 248],
    varRange: 18,
    defaultLife: 0,
    sandbox: true,
    group: 'solid',
  },
  {
    id: MAT.GUNPOWDER,
    key: 'GUNPOWDER',
    nameKo: '화약',
    nameEn: 'Gunpowder',
    cat: CAT.POWDER,
    density: 55,
    dispersion: 0,
    mass: 1.6,
    flammable: true,
    solid: true,
    liquid: false,
    gas: false,
    detachable: false,
    blastResist: 0.0,
    opacity: 0.95,
    emit: null,
    baseColor: [68, 62, 70],
    varRange: 16,
    defaultLife: 0,
    sandbox: true,
    group: 'powder',
  },
  {
    id: MAT.METAL,
    key: 'METAL',
    nameKo: '금속',
    nameEn: 'Metal',
    cat: CAT.STATIC,
    density: 100,
    dispersion: 0,
    mass: 5.2,
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: true,
    blastResist: 0.88,
    opacity: 1.0,
    emit: null,
    baseColor: [132, 146, 162],
    varRange: 16,
    defaultLife: 0,
    sandbox: true,
    group: 'solid',
  },
  {
    id: MAT.POISON,
    key: 'POISON',
    nameKo: '독',
    nameEn: 'Poison',
    cat: CAT.LIQUID,
    density: 22,
    dispersion: 4,
    mass: 1.05,
    flammable: false,
    solid: false,
    liquid: true,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.32,
    emit: [176, 68, 240, 0.45],
    baseColor: [164, 46, 212],
    varRange: 20,
    defaultLife: 0,
    sandbox: true,
    group: 'liquid',
  },
  {
    id: MAT.MOSS,
    key: 'MOSS',
    nameKo: '자라는 이끼',
    nameEn: 'Growing Moss',
    cat: CAT.LIVING,
    density: 100,
    dispersion: 0,
    mass: 0.65,
    flammable: true,
    solid: true,
    liquid: false,
    gas: false,
    detachable: true,
    blastResist: 0.05,
    opacity: 0.85,
    emit: null,
    baseColor: [64, 158, 66],
    varRange: 24,
    defaultLife: 0,
    sandbox: true,
    group: 'solid',
  },
  {
    id: MAT.EMBER,
    key: 'EMBER',
    nameKo: '타는 숯',
    nameEn: 'Ember',
    cat: CAT.BURNING,
    density: 100,
    dispersion: 0,
    mass: 0.55,
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: true,
    blastResist: 0.05,
    opacity: 0.9,
    emit: [255, 118, 28, 1.05],
    baseColor: [214, 72, 24],
    varRange: 26,
    defaultLife: 135,
    sandbox: false,
    group: 'special',
  },
  {
    id: MAT.TOXIC_GAS,
    key: 'TOXIC_GAS',
    nameKo: '독가스',
    nameEn: 'Toxic Gas',
    cat: CAT.GAS,
    density: 4,
    dispersion: 2,
    mass: 0.12,
    flammable: true,
    solid: false,
    liquid: false,
    gas: true,
    detachable: false,
    blastResist: 0,
    opacity: 0.14,
    emit: [130, 232, 96, 0.32],
    baseColor: [128, 206, 98],
    varRange: 20,
    defaultLife: 120,
    sandbox: true,
    group: 'gas',
  },
  {
    id: MAT.GOLD,
    key: 'GOLD',
    nameKo: '황금',
    nameEn: 'Gold',
    cat: CAT.POWDER,
    density: 85,
    dispersion: 0,
    mass: 6.0,
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: false,
    blastResist: 0.65,
    opacity: 1.0,
    emit: [255, 224, 96, 0.35],
    baseColor: [246, 204, 58],
    varRange: 24,
    defaultLife: 0,
    sandbox: true,
    group: 'powder',
  },
  {
    id: MAT.SLIME,
    key: 'SLIME',
    nameKo: '점액',
    nameEn: 'Slime',
    cat: CAT.LIQUID,
    density: 28,
    dispersion: 1,
    mass: 1.3,
    flammable: true,
    solid: false,
    liquid: true,
    gas: false,
    detachable: false,
    blastResist: 0,
    opacity: 0.38,
    emit: [184, 94, 214, 0.28],
    baseColor: [164, 72, 168],
    varRange: 20,
    defaultLife: 0,
    sandbox: true,
    group: 'liquid',
  },
  {
    id: MAT.BEDROCK,
    key: 'BEDROCK',
    nameKo: '기반암',
    nameEn: 'Bedrock',
    cat: CAT.STATIC,
    density: 255,
    dispersion: 0,
    mass: 99,
    flammable: false,
    solid: true,
    liquid: false,
    gas: false,
    detachable: false,
    blastResist: 1.0,
    opacity: 1.0,
    emit: null,
    baseColor: [38, 40, 52],
    varRange: 10,
    defaultLife: 0,
    sandbox: false,
    group: 'solid',
  },
];

// Fast flat lookup arrays indexed by material id (0..MAT_COUNT-1)
export const MAT_CAT = new Uint8Array(MAT_STRIDE);
export const MAT_DENSITY = new Uint8Array(MAT_STRIDE);
export const MAT_DISPERSION = new Uint8Array(MAT_STRIDE);
export const MAT_SOLID = new Uint8Array(MAT_STRIDE);
export const MAT_LIQUID = new Uint8Array(MAT_STRIDE);
export const MAT_GAS = new Uint8Array(MAT_STRIDE);
export const MAT_FLAMMABLE = new Uint8Array(MAT_STRIDE);
export const MAT_DETACHABLE = new Uint8Array(MAT_STRIDE);
export const MAT_DEFAULT_LIFE = new Uint8Array(MAT_STRIDE);
export const MAT_MASS = new Float32Array(MAT_STRIDE);
export const MAT_BLAST_RESIST = new Float32Array(MAT_STRIDE);
export const MAT_OPACITY = new Float32Array(MAT_STRIDE);
export const MAT_EMIT_R = new Float32Array(MAT_STRIDE);
export const MAT_EMIT_G = new Float32Array(MAT_STRIDE);
export const MAT_EMIT_B = new Float32Array(MAT_STRIDE);
export const MAT_EMIT_I = new Float32Array(MAT_STRIDE);

// Precomputed 32 color variations per material in ABGR Uint32 format
export const MAT_PALETTE = new Uint32Array(MAT_STRIDE * 32);

for (const m of MATERIALS) {
  const id = m.id;
  MAT_CAT[id] = m.cat;
  MAT_DENSITY[id] = m.density;
  MAT_DISPERSION[id] = m.dispersion;
  MAT_SOLID[id] = m.solid ? 1 : 0;
  MAT_LIQUID[id] = m.liquid ? 1 : 0;
  MAT_GAS[id] = m.gas ? 1 : 0;
  MAT_FLAMMABLE[id] = m.flammable ? 1 : 0;
  MAT_DETACHABLE[id] = m.detachable ? 1 : 0;
  MAT_DEFAULT_LIFE[id] = m.defaultLife;
  MAT_MASS[id] = m.mass;
  MAT_BLAST_RESIST[id] = m.blastResist;
  MAT_OPACITY[id] = m.opacity;
  if (m.emit) {
    MAT_EMIT_R[id] = m.emit[0];
    MAT_EMIT_G[id] = m.emit[1];
    MAT_EMIT_B[id] = m.emit[2];
    MAT_EMIT_I[id] = m.emit[3];
  }
  const [br, bg, bb] = m.baseColor;
  const vr = m.varRange;
  for (let v = 0; v < 32; v++) {
    const t = (v / 31) * 2 - 1; // -1..1
    let r = br + t * vr;
    let g = bg + t * vr;
    let b = bb + t * vr;
    // Extra chromatic character for specific materials
    if (id === MAT.LAVA) {
      r = Math.min(255, 225 + (v & 7) * 4);
      g = Math.max(40, Math.min(210, 62 + v * 4.5));
      b = Math.max(8, 12 + (v >> 2) * 4);
    } else if (id === MAT.FIRE) {
      r = 255;
      g = Math.min(248, 86 + v * 5.2);
      b = Math.min(180, Math.max(12, (v - 14) * 9));
    } else if (id === MAT.EMBER) {
      r = Math.min(255, 110 + v * 4.8);
      g = Math.min(140, 26 + v * 3.2);
      b = Math.max(10, 14 + (v >> 3) * 4);
    } else if (id === MAT.WOOD) {
      // Grain bands
      const grain = ((v & 3) - 1.5) * 9;
      r = br + grain;
      g = bg + grain * 0.7;
      b = bb + grain * 0.45;
    } else if (id === MAT.WATER) {
      r = br + t * 8;
      g = bg + t * 18;
      b = bb + t * 20;
    } else if (id === MAT.MOSS) {
      r = br + t * 14;
      g = bg + t * 26;
      b = bb + t * 10;
    } else if (id === MAT.GOLD) {
      r = Math.min(255, 224 + v * 1.1);
      g = Math.min(245, 168 + v * 2.5);
      b = Math.min(140, 32 + v * 2.8);
    }
    const cr = Math.max(0, Math.min(255, Math.round(r)));
    const cg = Math.max(0, Math.min(255, Math.round(g)));
    const cb = Math.max(0, Math.min(255, Math.round(b)));
    MAT_PALETTE[(id << 5) | v] = packABGR(cr, cg, cb, 255);
  }
}

// ============================================================================
// DATA-DRIVEN REACTION TABLE
// Each rule defines pairwise alchemy reactions (a, b) -> (aOut, bOut) + optional
// byproduct spawn, explosion radius, new lifetimes, and audio cue.
// ============================================================================
export const REACTIONS = [
  // Water & Ice <-> Lava / Fire / Ember (chain: Lava+Water -> Stone+Steam -> Water)
  { a: MAT.WATER, b: MAT.LAVA, aOut: MAT.STEAM, bOut: MAT.STONE, prob: 0.88, lifeA: 165, spawn: MAT.STEAM, sound: 'steam', symmetric: true },
  { a: MAT.ICE, b: MAT.LAVA, aOut: MAT.STEAM, bOut: MAT.STONE, prob: 0.72, lifeA: 155, spawn: MAT.WATER, sound: 'steam', symmetric: true },
  { a: MAT.ICE, b: MAT.FIRE, aOut: MAT.WATER, bOut: MAT.STEAM, prob: 0.48, lifeB: 130, sound: 'steam', symmetric: true },
  { a: MAT.ICE, b: MAT.EMBER, aOut: MAT.WATER, bOut: MAT.SMOKE, prob: 0.28, lifeB: 80, sound: 'steam', symmetric: true },
  { a: MAT.FIRE, b: MAT.WATER, aOut: MAT.EMPTY, bOut: MAT.STEAM, prob: 0.85, lifeB: 150, sound: 'steam', symmetric: true },
  { a: MAT.EMBER, b: MAT.WATER, aOut: MAT.SMOKE, bOut: MAT.STEAM, prob: 0.52, lifeA: 70, lifeB: 150, sound: 'steam', symmetric: true },

  // Steam condensation on cold/solid surfaces -> completes Water -> Steam -> Water loop
  { a: MAT.STEAM, b: MAT.ICE, aOut: MAT.WATER, bOut: MAT.ICE, prob: 0.55, symmetric: false },
  { a: MAT.STEAM, b: MAT.METAL, aOut: MAT.WATER, bOut: MAT.METAL, prob: 0.16, symmetric: false },
  { a: MAT.STEAM, b: MAT.STONE, aOut: MAT.WATER, bOut: MAT.STONE, prob: 0.045, symmetric: false },

  // Oil ignition (fierce spreading flames + dark smoke)
  { a: MAT.FIRE, b: MAT.OIL, aOut: MAT.FIRE, bOut: MAT.FIRE, prob: 0.68, lifeA: 34, lifeB: 48, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },
  { a: MAT.LAVA, b: MAT.OIL, aOut: MAT.LAVA, bOut: MAT.FIRE, prob: 0.78, lifeB: 50, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },
  { a: MAT.EMBER, b: MAT.OIL, aOut: MAT.EMBER, bOut: MAT.FIRE, prob: 0.58, lifeB: 46, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },

  // Wood combustion (turns into EMBER which spreads fire and burns away, causing collapses!)
  { a: MAT.FIRE, b: MAT.WOOD, aOut: MAT.FIRE, bOut: MAT.EMBER, prob: 0.16, lifeB: 120, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },
  { a: MAT.LAVA, b: MAT.WOOD, aOut: MAT.LAVA, bOut: MAT.EMBER, prob: 0.38, lifeB: 110, spawn: MAT.FIRE, sound: 'fire', symmetric: true },
  { a: MAT.EMBER, b: MAT.WOOD, aOut: MAT.EMBER, bOut: MAT.EMBER, prob: 0.065, lifeB: 125, spawn: MAT.FIRE, symmetric: true },

  // Growing Moss: absorbs Water to grow, flashes rapidly with Fire/Lava
  { a: MAT.WATER, b: MAT.MOSS, aOut: MAT.MOSS, bOut: MAT.MOSS, prob: 0.16, lifeA: 55, lifeB: 48, symmetric: true },
  { a: MAT.FIRE, b: MAT.MOSS, aOut: MAT.FIRE, bOut: MAT.FIRE, prob: 0.58, lifeA: 32, lifeB: 30, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },
  { a: MAT.LAVA, b: MAT.MOSS, aOut: MAT.LAVA, bOut: MAT.FIRE, prob: 0.74, lifeB: 32, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },
  { a: MAT.EMBER, b: MAT.MOSS, aOut: MAT.EMBER, bOut: MAT.FIRE, prob: 0.42, lifeB: 30, spawn: MAT.SMOKE, symmetric: true },

  // Gunpowder detonation (massive chain explosions!)
  { a: MAT.FIRE, b: MAT.GUNPOWDER, aOut: MAT.FIRE, bOut: MAT.FIRE, prob: 1.0, lifeA: 24, lifeB: 28, explode: 19, sound: 'boom', symmetric: true },
  { a: MAT.LAVA, b: MAT.GUNPOWDER, aOut: MAT.LAVA, bOut: MAT.FIRE, prob: 1.0, lifeB: 28, explode: 19, sound: 'boom', symmetric: true },
  { a: MAT.EMBER, b: MAT.GUNPOWDER, aOut: MAT.FIRE, bOut: MAT.FIRE, prob: 0.92, lifeA: 24, lifeB: 28, explode: 19, sound: 'boom', symmetric: true },

  // Acid corrosion (eats stone, wood, sand, moss, ice, gunpowder, slime, and slowly metal!)
  { a: MAT.ACID, b: MAT.STONE, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.22, lifeA: 95, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.WOOD, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.38, lifeA: 95, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.SAND, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.35, lifeA: 85, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.MOSS, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.50, lifeA: 85, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.ICE, aOut: MAT.TOXIC_GAS, bOut: MAT.WATER, prob: 0.34, lifeA: 85, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.METAL, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.06, lifeA: 105, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.GUNPOWDER, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.28, lifeA: 85, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.SLIME, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.34, lifeA: 100, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.EMBER, aOut: MAT.TOXIC_GAS, bOut: MAT.SMOKE, prob: 0.35, lifeA: 90, lifeB: 60, sound: 'acid', symmetric: true },
  { a: MAT.ACID, b: MAT.LAVA, aOut: MAT.TOXIC_GAS, bOut: MAT.STONE, prob: 0.45, lifeA: 105, spawn: MAT.SMOKE, sound: 'steam', symmetric: true },
  { a: MAT.ACID, b: MAT.WATER, aOut: MAT.POISON, bOut: MAT.WATER, prob: 0.045, symmetric: true },

  // Poison & Toxic Gas reactions
  { a: MAT.POISON, b: MAT.FIRE, aOut: MAT.TOXIC_GAS, bOut: MAT.EMPTY, prob: 0.42, lifeA: 115, symmetric: true },
  { a: MAT.POISON, b: MAT.LAVA, aOut: MAT.TOXIC_GAS, bOut: MAT.LAVA, prob: 0.52, lifeA: 115, symmetric: true },
  { a: MAT.TOXIC_GAS, b: MAT.FIRE, aOut: MAT.FIRE, bOut: MAT.SMOKE, prob: 0.45, lifeA: 26, lifeB: 60, sound: 'fire', symmetric: true },
  { a: MAT.TOXIC_GAS, b: MAT.LAVA, aOut: MAT.FIRE, bOut: MAT.LAVA, prob: 0.55, lifeA: 28, sound: 'fire', symmetric: true },

  // Slime combustion & dilution
  { a: MAT.SLIME, b: MAT.FIRE, aOut: MAT.FIRE, bOut: MAT.SMOKE, prob: 0.36, lifeA: 34, lifeB: 70, explode: 8, sound: 'fire', symmetric: true },
  { a: MAT.SLIME, b: MAT.LAVA, aOut: MAT.FIRE, bOut: MAT.LAVA, prob: 0.48, lifeA: 36, spawn: MAT.SMOKE, sound: 'fire', symmetric: true },
  { a: MAT.SLIME, b: MAT.WATER, aOut: MAT.WATER, bOut: MAT.WATER, prob: 0.035, symmetric: true },
];

// Data-driven phase-change / spontaneous decay rules (when a material's life expires)
export const DECAY_RULES = {
  [MAT.STEAM]: {
    to: MAT.WATER, // Steam cools & condenses back into Water!
    altTo: MAT.WATER,
    altProb: 0,
    emitMat: 0,
    emitProb: 0,
    decayRate: 1,
  },
  [MAT.SMOKE]: {
    to: MAT.EMPTY,
    altTo: MAT.EMPTY,
    altProb: 0,
    emitMat: 0,
    emitProb: 0,
    decayRate: 1,
  },
  [MAT.TOXIC_GAS]: {
    to: MAT.EMPTY,
    altTo: MAT.EMPTY,
    altProb: 0,
    emitMat: 0,
    emitProb: 0,
    decayRate: 1,
  },
  [MAT.FIRE]: {
    to: MAT.EMPTY,
    altTo: MAT.SMOKE,
    altProb: 0.26,
    emitMat: MAT.SMOKE,
    emitProb: 0.035,
    decayRate: 1,
  },
  [MAT.EMBER]: {
    to: MAT.EMPTY,
    altTo: MAT.SMOKE,
    altProb: 0.38,
    emitMat: MAT.FIRE,
    emitProb: 0.22,
    decayRate: 1,
  },
};

// Compile REACTIONS into compact flat typed tables indexed by (a << 5) | b
const TABLE_SIZE = MAT_STRIDE * MAT_STRIDE; // 1024
export const REACT_EXISTS = new Uint8Array(TABLE_SIZE);
export const REACT_A_OUT = new Uint8Array(TABLE_SIZE);
export const REACT_B_OUT = new Uint8Array(TABLE_SIZE);
export const REACT_PROB = new Uint8Array(TABLE_SIZE); // 0..255 threshold
export const REACT_LIFE_A = new Uint8Array(TABLE_SIZE);
export const REACT_LIFE_B = new Uint8Array(TABLE_SIZE);
export const REACT_SPAWN = new Uint8Array(TABLE_SIZE);
export const REACT_EXPLODE = new Uint8Array(TABLE_SIZE);
export const REACT_SOUND = new Array(TABLE_SIZE).fill(null);

// Mark which materials actively scan neighbors for reactions (performance optimization!)
// Static solids (STONE, WOOD, ICE, METAL, BEDROCK) and inert powders (SAND, GOLD)
// rely on their reactive partner (FIRE, LAVA, ACID, EMBER, STEAM, WATER) to initiate.
export const MAT_REACTIVE_INITIATOR = new Uint8Array(MAT_STRIDE);

function registerReactionEntry(a, b, aOut, bOut, prob, lifeA, lifeB, spawn, explode, sound) {
  const k = (a << 5) | b;
  if (REACT_EXISTS[k]) return; // keep first defined rule
  REACT_EXISTS[k] = 1;
  REACT_A_OUT[k] = aOut;
  REACT_B_OUT[k] = bOut;
  REACT_PROB[k] = Math.max(1, Math.min(255, Math.round(prob * 255)));
  REACT_LIFE_A[k] = lifeA || 0;
  REACT_LIFE_B[k] = lifeB || 0;
  REACT_SPAWN[k] = spawn || 0;
  REACT_EXPLODE[k] = explode || 0;
  REACT_SOUND[k] = sound || null;
}

for (const r of REACTIONS) {
  registerReactionEntry(
    r.a, r.b, r.aOut, r.bOut, r.prob,
    r.lifeA || 0, r.lifeB || 0, r.spawn || 0, r.explode || 0, r.sound || null
  );
  if (r.symmetric && r.a !== r.b) {
    registerReactionEntry(
      r.b, r.a, r.bOut, r.aOut, r.prob,
      r.lifeB || 0, r.lifeA || 0, r.spawn || 0, r.explode || 0, r.sound || null
    );
  }
}

// Compute initiators: every non-static, non-sand/oil/gunpowder reactive material initiates
const INITIATOR_LIST = [
  MAT.WATER,
  MAT.LAVA,
  MAT.ACID,
  MAT.STEAM,
  MAT.FIRE,
  MAT.POISON,
  MAT.EMBER,
  MAT.TOXIC_GAS,
  MAT.SLIME,
];
for (const id of INITIATOR_LIST) {
  MAT_REACTIVE_INITIATOR[id] = 1;
}

// Fast flat decay arrays
export const DECAY_HAS = new Uint8Array(MAT_STRIDE);
export const DECAY_TO = new Uint8Array(MAT_STRIDE);
export const DECAY_ALT_TO = new Uint8Array(MAT_STRIDE);
export const DECAY_ALT_PROB = new Uint8Array(MAT_STRIDE);
export const DECAY_EMIT_MAT = new Uint8Array(MAT_STRIDE);
export const DECAY_EMIT_PROB = new Uint8Array(MAT_STRIDE);

for (const [idStr, rule] of Object.entries(DECAY_RULES)) {
  const id = Number(idStr);
  DECAY_HAS[id] = 1;
  DECAY_TO[id] = rule.to;
  DECAY_ALT_TO[id] = rule.altTo;
  DECAY_ALT_PROB[id] = Math.round((rule.altProb || 0) * 255);
  DECAY_EMIT_MAT[id] = rule.emitMat || 0;
  DECAY_EMIT_PROB[id] = Math.round((rule.emitProb || 0) * 255);
}

export function getMaterialById(id) {
  return MATERIALS[id] || MATERIALS[0];
}
