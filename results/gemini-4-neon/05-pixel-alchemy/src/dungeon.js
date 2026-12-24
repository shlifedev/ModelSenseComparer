// Procedural 2048x1024 Multi-Zone Subterranean Dungeon Generator
// 4 Distinct Zones with unique material compositions, hazards, traps, wand pedestals, and Boss Sanctum:
//   1. Mossy Mines (이끼 광산) — Upper-Left: Stone, Wood bridges, Water, Growing Moss, Oil, Gunpowder, Gold
//   2. Frozen Acid Vaults (빙결 산성 금고) — Upper-Right: Ice caverns, Metal tanks, Acid leaks, Poison basins
//   3. Fungal Oil Depths (균사 독성 습지) — Lower-Left: Lush Moss canopies, Slime, Oil lakes, Poison, Gunpowder pods
//   4. Molten Sanctum (용암 심연 & 보스 성소) — Lower-Right: Lava falls, Metal/Stone bridges, overhead Water/Ice & Boss Arena

import { MAT } from './materials.js';

export const ZONES = [
  {
    id: 0,
    key: 'MOSSY_MINES',
    nameKo: '1구역 · 이끼 광산',
    nameEn: 'Mossy Mines',
    descKo: '나무 다리, 자라는 이끼, 기름통과 화약이 얽힌 동굴',
    ambient: [58, 66, 78],
    bgTint: [18, 22, 28],
    bgBrick: [28, 34, 42],
  },
  {
    id: 1,
    key: 'FROZEN_ACID',
    nameKo: '2구역 · 빙결 산성 금고',
    nameEn: 'Frozen Acid Vaults',
    descKo: '얼음 종유석과 금속 수조에서 부식성 산과 독이 새는 금고',
    ambient: [52, 72, 90],
    bgTint: [14, 24, 34],
    bgBrick: [22, 38, 52],
  },
  {
    id: 2,
    key: 'FUNGAL_OIL',
    nameKo: '3구역 · 균사 독성 습지',
    nameEn: 'Fungal Oil Depths',
    descKo: '점액·독·기름 웅덩이와 거대 이끼가 연쇄 발화하는 습지',
    ambient: [62, 50, 78],
    bgTint: [22, 16, 28],
    bgBrick: [34, 24, 44],
  },
  {
    id: 3,
    key: 'MOLTEN_SANCTUM',
    nameKo: '4구역 · 용암 심연 (보스 성소)',
    nameEn: 'Molten Sanctum',
    descKo: '끓는 용암 폭포와 연금술 거신이 도사리는 최심부 성소',
    ambient: [64, 40, 34],
    bgTint: [26, 14, 14],
    bgBrick: [40, 22, 20],
  },
];

export function getZoneAt(x, y) {
  if (y < 512) {
    return x < 1024 ? ZONES[0] : ZONES[1];
  }
  return x < 1024 ? ZONES[2] : ZONES[3];
}

// Deterministic seeded PRNG + 2D value noise for crisp organic cave walls
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const n00 = hash2D(ix, iy, seed);
  const n10 = hash2D(ix + 1, iy, seed);
  const n01 = hash2D(ix, iy + 1, seed);
  const n11 = hash2D(ix + 1, iy + 1, seed);
  return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
}

function fbm2D(x, y, seed) {
  return (
    smoothNoise2D(x, y, seed) * 0.58 +
    smoothNoise2D(x * 2.03, y * 2.03, seed + 17) * 0.28 +
    smoothNoise2D(x * 4.1, y * 4.1, seed + 53) * 0.14
  );
}

export function generateDungeon(world, rigidBodies, seed = 20261224) {
  world.clear(MAT.EMPTY);
  if (rigidBodies) rigidBodies.clear();

  const W = world.width;
  const H = world.height;
  const mat = world.mat;
  const rng = mulberry32(seed);

  // 1. Base procedural cavern terrain tailored per zone
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      // Indestructible bedrock outer border
      if (x < 10 || x >= W - 10 || y < 10 || y >= H - 10) {
        mat[row + x] = MAT.BEDROCK;
        continue;
      }

      const zone = (y < 512) ? (x < 1024 ? 0 : 1) : (x < 1024 ? 2 : 3);
      const n = fbm2D(x * 0.0155, y * 0.0185, seed);
      const detail = smoothNoise2D(x * 0.06, y * 0.06, seed + 99);

      // Slight horizontal cavern banding so walkways & rooms feel natural to explore
      const band = Math.sin(y * 0.032) * 0.065;
      const threshold = zone === 1 ? 0.50 : zone === 2 ? 0.51 : zone === 3 ? 0.49 : 0.495;

      if (n + band > threshold) {
        if (zone === 0) {
          // Mossy Mines: Stone with sand veins and occasional gold
          if (detail > 0.87) mat[row + x] = MAT.GOLD;
          else if (detail < 0.18 && n < 0.58) mat[row + x] = MAT.SAND;
          else mat[row + x] = MAT.STONE;
        } else if (zone === 1) {
          // Frozen Acid Vaults: Ice caverns + Metal ancient reinforcement
          if (detail > 0.82) mat[row + x] = MAT.METAL;
          else if (n < 0.64 || detail < 0.45) mat[row + x] = MAT.ICE;
          else mat[row + x] = MAT.STONE;
        } else if (zone === 2) {
          // Fungal Oil Depths: Stone & organic Wood roots & Moss
          if (detail > 0.78 && n < 0.59) mat[row + x] = MAT.WOOD;
          else if (detail < 0.22 && n < 0.57) mat[row + x] = MAT.MOSS;
          else mat[row + x] = MAT.STONE;
        } else {
          // Molten Sanctum: Dark Stone with Metal beams and Gold veins
          if (detail > 0.88) mat[row + x] = MAT.GOLD;
          else if (detail > 0.78 && n < 0.58) mat[row + x] = MAT.METAL;
          else mat[row + x] = MAT.STONE;
        }
      }
    }
  }

  // 2. Carve guaranteed interconnected highway tunnels & chambers across all 4 zones!
  const carveTunnel = (x0, y0, x1, y1, radius) => {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 6));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wobble = Math.sin(t * Math.PI * 3) * 14;
      const cx = Math.round(x0 + (x1 - x0) * t);
      const cy = Math.round(y0 + (y1 - y0) * t + wobble);
      world.paintCircle(cx, cy, radius, MAT.EMPTY, { respectBedrock: true });
    }
  };

  // Starting Sanctuary Chamber (Upper-Left of Zone 1)
  const spawn = { x: 140, y: 185 };
  world.paintCircle(spawn.x, spawn.y - 12, 62, MAT.EMPTY);

  // Main exploration network connecting all 4 zones seamlessly:
  // Zone 1 horizontal & vertical routes
  carveTunnel(140, 185, 420, 210, 32);
  carveTunnel(420, 210, 740, 180, 34);
  carveTunnel(740, 180, 990, 220, 32);
  carveTunnel(360, 210, 320, 410, 28);
  carveTunnel(320, 410, 680, 400, 30);
  carveTunnel(680, 400, 980, 380, 28);

  // Zone 1 -> Zone 2 bridge (Frozen Acid Vaults)
  carveTunnel(980, 220, 1340, 210, 34);
  carveTunnel(1340, 210, 1740, 230, 34);
  carveTunnel(1740, 230, 1880, 390, 32);
  carveTunnel(1340, 210, 1320, 420, 30);
  carveTunnel(1320, 420, 1760, 410, 30);

  // Zone 1 -> Zone 3 shaft (Fungal Oil Depths)
  carveTunnel(320, 410, 300, 640, 30);
  carveTunnel(300, 640, 620, 660, 34);
  carveTunnel(620, 660, 960, 720, 34);
  carveTunnel(300, 640, 340, 860, 30);
  carveTunnel(340, 860, 820, 850, 32);

  // Zone 2 & Zone 3 -> Zone 4 (Molten Sanctum + Boss Arena!)
  carveTunnel(1320, 420, 1300, 670, 32);
  carveTunnel(960, 720, 1300, 680, 34);
  carveTunnel(1300, 680, 1580, 760, 34);

  // Build crisp solid starting platform & glowing torch brazier AFTER carving tunnels!
  world.paintRect(spawn.x - 56, spawn.y + 12, spawn.x + 68, spawn.y + 24, MAT.STONE);
  // Warm brazier sconce on the left wall of the entrance chamber
  world.paintRect(spawn.x - 48, spawn.y + 4, spawn.x - 36, spawn.y + 11, MAT.STONE);
  world.paintRect(spawn.x - 45, spawn.y + 2, spawn.x - 39, spawn.y + 7, MAT.LAVA);

  // 3. Hand-crafted Emergent Alchemy Rooms & Traps in each Zone!
  // (A) Zone 1 Tutorial Oil-Pit + Wooden Bridge + Hanging Gunpowder Barrel right outside spawn!
  const trapX = 330, trapY = 205;
  world.paintCircle(trapX, trapY, 52, MAT.EMPTY);
  world.paintRect(trapX - 48, trapY + 28, trapX + 48, trapY + 42, MAT.STONE);
  // Oil basin under a wooden bridge
  world.paintRect(trapX - 36, trapY + 14, trapX + 36, trapY + 27, MAT.OIL);
  world.paintRect(trapX - 42, trapY - 4, trapX + 42, trapY + 1, MAT.WOOD);
  // Gunpowder pile on left side of bridge + hanging wooden ceiling crate!
  world.paintRect(trapX - 24, trapY - 12, trapX - 10, trapY - 5, MAT.GUNPOWDER);
  // Water pool & growing moss shelf nearby
  world.paintRect(510, 195, 595, 222, MAT.EMPTY);
  world.paintRect(508, 220, 598, 228, MAT.STONE);
  world.paintRect(515, 206, 588, 219, MAT.WATER);
  world.paintRect(514, 202, 535, 207, MAT.MOSS);

  // (B) Zone 1 Wooden Bridges & Oil/Water Basins
  for (const bx of [640, 840, 480]) {
    const by = bx === 480 ? 405 : 195;
    world.paintCircle(bx, by, 42, MAT.EMPTY);
    world.paintRect(bx - 38, by + 26, bx + 38, by + 34, MAT.STONE);
    world.paintRect(bx - 32, by + 12, bx + 32, by + 25, bx === 640 ? MAT.WATER : MAT.OIL);
    world.paintRect(bx - 36, by - 4, bx + 36, by + 1, MAT.WOOD);
    if (bx === 840) {
      world.paintRect(bx - 12, by - 14, bx + 12, by - 5, MAT.GUNPOWDER);
    }
  }

  // (C) Zone 2: Frozen Acid Vaults — Metal tanks filled with Acid suspended over Ice & Poison!
  for (const vx of [1260, 1580, 1780]) {
    const vy = vx === 1780 ? 390 : 210;
    world.paintCircle(vx, vy, 50, MAT.EMPTY);
    // Floor ice basin with Poison
    world.paintRect(vx - 44, vy + 28, vx + 44, vy + 38, MAT.ICE);
    world.paintRect(vx - 34, vy + 18, vx + 34, vy + 27, MAT.POISON);
    // Metal vat suspended overhead holding ACID (shoot or wait for corrosion!)
    world.paintRect(vx - 22, vy - 36, vx + 22, vy - 18, MAT.METAL);
    world.paintRect(vx - 19, vy - 34, vx + 19, vy - 21, MAT.ACID);
    // Ice walkway across middle
    world.paintRect(vx - 40, vy - 2, vx + 40, vy + 3, MAT.ICE);
  }

  // (D) Zone 3: Fungal Oil Depths — Lush Moss + Slime + Oil + Poison swamp rooms
  for (const fx of [430, 740, 560]) {
    const fy = fx === 560 ? 845 : 665;
    world.paintCircle(fx, fy, 56, MAT.EMPTY);
    world.paintRect(fx - 50, fy + 34, fx + 50, fy + 44, MAT.STONE);
    world.paintRect(fx - 44, fy + 16, fx - 2, fy + 33, MAT.SLIME);
    world.paintRect(fx + 2, fy + 16, fx + 44, fy + 33, fx === 740 ? MAT.POISON : MAT.OIL);
    world.paintRect(fx - 46, fy - 4, fx + 46, fy + 1, MAT.WOOD);
    world.paintRect(fx - 38, fy - 12, fx + 38, fy - 5, MAT.MOSS);
    world.paintRect(fx - 10, fy - 20, fx + 10, fy - 13, MAT.GUNPOWDER);
  }

  // (E) Zone 4: Molten Sanctum — Lava lakes + overhead Water/Ice pockets + Stone/Metal bridges
  for (const lx of [1220, 1440]) {
    const ly = 690;
    world.paintCircle(lx, ly, 58, MAT.EMPTY);
    world.paintRect(lx - 52, ly + 36, lx + 52, ly + 46, MAT.STONE);
    world.paintRect(lx - 46, ly + 18, lx + 46, ly + 35, MAT.LAVA);
    world.paintRect(lx - 48, ly - 4, lx + 48, ly + 2, MAT.METAL);
    // Overhead water reservoir held by thin ice/wood plug (shoot to quench lava into a steam+stone bridge!)
    world.paintRect(lx - 26, ly - 52, lx + 26, ly - 32, MAT.STONE);
    world.paintRect(lx - 22, ly - 48, lx + 22, ly - 35, MAT.WATER);
    world.paintRect(lx - 14, ly - 35, lx + 14, ly - 31, MAT.ICE);
  }

  // (F) GRAND BOSS SANCTUM (Lower-Right of Zone 4: x=1580..1990, y=640..950)
  const bossArena = { cx: 1785, cy: 785, x0: 1600, x1: 1975, y0: 650, y1: 930 };
  world.paintRect(bossArena.x0, bossArena.y0, bossArena.x1, bossArena.y1, MAT.EMPTY);
  // Sanctum floor with lava trenches on flanks & central stone dais
  world.paintRect(bossArena.x0 - 8, bossArena.y1, bossArena.x1 + 8, bossArena.y1 + 24, MAT.BEDROCK);
  world.paintRect(bossArena.x0 + 8, bossArena.y1 - 14, bossArena.x0 + 95, bossArena.y1 - 1, MAT.LAVA);
  world.paintRect(bossArena.x1 - 95, bossArena.y1 - 14, bossArena.x1 - 8, bossArena.y1 - 1, MAT.LAVA);
  world.paintRect(bossArena.x0 + 96, bossArena.y1 - 16, bossArena.x1 - 96, bossArena.y1 - 1, MAT.STONE);
  // Central oil pool & wooden bridge over it (players can lure the Boss right over oil & ignite it!)
  world.paintRect(bossArena.cx - 42, bossArena.y1 - 16, bossArena.cx + 42, bossArena.y1 - 5, MAT.OIL);
  world.paintRect(bossArena.cx - 48, bossArena.y1 - 21, bossArena.cx + 48, bossArena.y1 - 17, MAT.WOOD);
  // Mid-air combat platforms
  world.paintRect(bossArena.x0 + 35, bossArena.cy + 20, bossArena.x0 + 125, bossArena.cy + 26, MAT.METAL);
  world.paintRect(bossArena.x1 - 125, bossArena.cy + 20, bossArena.x1 - 35, bossArena.cy + 26, MAT.METAL);
  // Destructible ceiling stalactites & overhead Acid/Water tanks!
  world.paintRect(bossArena.cx - 75, bossArena.y0 + 14, bossArena.cx - 35, bossArena.y0 + 46, MAT.WOOD);
  world.paintRect(bossArena.cx - 71, bossArena.y0 + 18, bossArena.cx - 39, bossArena.y0 + 42, MAT.OIL);
  world.paintRect(bossArena.cx + 35, bossArena.y0 + 14, bossArena.cx + 75, bossArena.y0 + 46, MAT.ICE);
  world.paintRect(bossArena.cx + 39, bossArena.y0 + 18, bossArena.cx + 71, bossArena.y0 + 42, MAT.ACID);
  // Hanging stone blocks held by thin wooden struts (blast struts to drop giant Rigid Bodies onto the Boss!)
  for (const sx of [bossArena.cx - 115, bossArena.cx, bossArena.cx + 115]) {
    world.paintRect(sx - 3, bossArena.y0, sx + 3, bossArena.y0 + 14, MAT.WOOD);
    world.paintRect(sx - 12, bossArena.y0 + 15, sx + 12, bossArena.y0 + 36, MAT.STONE);
  }

  // 4. Organic surface dressing: Moss ceilings/floors in Zones 1 & 3, natural pools in caves
  for (let i = 0; i < 65; i++) {
    const px = 40 + Math.floor(rng() * (W - 80));
    const py = 40 + Math.floor(rng() * (H - 80));
    if (px > bossArena.x0 - 30 && py > bossArena.y0 - 30) continue;
    if (Math.hypot(px - spawn.x, py - spawn.y) < 90) continue;
    if (world.get(px, py) !== MAT.EMPTY) continue;

    // Drop down to find floor
    let fy = py;
    while (fy < H - 20 && world.get(px, fy) === MAT.EMPTY) fy++;
    if (fy >= H - 22 || fy - py < 12) continue;

    const zone = (fy < 512) ? (px < 1024 ? 0 : 1) : (px < 1024 ? 2 : 3);
    const poolR = 10 + Math.floor(rng() * 14);
    if (zone === 0) {
      const m = rng() < 0.45 ? MAT.WATER : rng() < 0.72 ? MAT.OIL : rng() < 0.88 ? MAT.SAND : MAT.GUNPOWDER;
      world.paintCircle(px, fy - 4, poolR, m, { overwriteSolid: false });
      if (m === MAT.WATER) world.paintCircle(px - poolR, fy - 2, 5, MAT.MOSS, { overwriteSolid: false });
    } else if (zone === 1) {
      const m = rng() < 0.48 ? MAT.ACID : rng() < 0.82 ? MAT.POISON : MAT.WATER;
      world.paintCircle(px, fy - 4, poolR, m, { overwriteSolid: false });
    } else if (zone === 2) {
      const m = rng() < 0.35 ? MAT.SLIME : rng() < 0.65 ? MAT.OIL : rng() < 0.88 ? MAT.POISON : MAT.GUNPOWDER;
      world.paintCircle(px, fy - 4, poolR, m, { overwriteSolid: false });
      world.paintCircle(px, fy - poolR, 6, MAT.MOSS, { overwriteSolid: false });
    } else {
      const m = rng() < 0.65 ? MAT.LAVA : rng() < 0.85 ? MAT.OIL : MAT.GOLD;
      world.paintCircle(px, fy - 4, poolR, m, { overwriteSolid: false });
    }
  }

  // 5. Place a few starter loose Rigid Bodies (crates & boulders!) in Zone 1 & Boss Arena
  if (rigidBodies) {
    rigidBodies.spawnPreset('hollowCrate', MAT.WOOD, spawn.x + 42, spawn.y + 4, 14);
    rigidBodies.spawnPreset('boulder', MAT.STONE, trapX + 24, trapY - 14, 12);
    rigidBodies.spawnPreset('box', MAT.ICE, 1340, 200, 14);
    rigidBodies.spawnPreset('plank', MAT.WOOD, 580, 648, 12);
  }

  // 6. Pickups / Pedestals (Spells, Healing Crystals, Bonus Wands)
  const pickups = [
    { x: spawn.x + 26, y: spawn.y + 12, kind: 'spell', spellId: 'MOD_HOMING', taken: false },
    { x: 550, y: 190, kind: 'spell', spellId: 'LIGHTNING_ARC', taken: false },
    { x: 840, y: 185, kind: 'heal', amount: 45, taken: false },
    { x: 1024, y: 210, kind: 'spell', spellId: 'TRIPLE_SCATTER', taken: false },
    { x: 1340, y: 205, kind: 'spell', spellId: 'MOD_ACID_TRAIL', taken: false },
    { x: 1750, y: 225, kind: 'heal', amount: 55, taken: false },
    { x: 460, y: 650, kind: 'spell', spellId: 'MOD_LAVA_TRAIL', taken: false },
    { x: 760, y: 650, kind: 'heal', amount: 55, taken: false },
    { x: 1220, y: 678, kind: 'spell', spellId: 'MOD_ORBIT_FIRE', taken: false },
    { x: 1460, y: 678, kind: 'heal', amount: 75, taken: false },
  ];

  // Ensure every pickup pedestal has a little clear space and flat ledge beneath it
  for (const pk of pickups) {
    world.paintCircle(pk.x, pk.y - 6, 16, MAT.EMPTY);
    world.paintRect(pk.x - 12, pk.y + 5, pk.x + 12, pk.y + 10, MAT.STONE);
  }

  // 7. Enemy Spawn Specs across all 4 zones (all 7 enemy species + 1 Boss!)
  const enemySpawns = [
    // Zone 1: Mossy Mines (Cave Imps, Oil Slimes, Ember Bats)
    { type: 'OIL_SLIME', x: trapX + 8, y: trapY - 12 }, // right on the tutorial wooden bridge over oil!
    { type: 'CAVE_IMP', x: 440, y: 195 },
    { type: 'EMBER_BAT', x: 610, y: 165 },
    { type: 'OIL_SLIME', x: 720, y: 175 },
    { type: 'CAVE_IMP', x: 860, y: 182 },
    { type: 'CAVE_IMP', x: 350, y: 395 },
    { type: 'OIL_SLIME', x: 540, y: 395 },
    { type: 'EMBER_BAT', x: 800, y: 375 },

    // Zone 2: Frozen Acid Vaults (Acid Crawlers, Iron Golems, Toxic Spores)
    { type: 'ACID_CRAWLER', x: 1180, y: 205 },
    { type: 'IRON_GOLEM', x: 1360, y: 202 },
    { type: 'ACID_CRAWLER', x: 1580, y: 198 },
    { type: 'TOXIC_SPORE', x: 1720, y: 215 },
    { type: 'IRON_GOLEM', x: 1420, y: 405 },
    { type: 'ACID_CRAWLER', x: 1760, y: 392 },

    // Zone 3: Fungal Oil Depths (Toxic Spores, Oil Slimes, Cave Imps, Acid Crawlers)
    { type: 'OIL_SLIME', x: 360, y: 645 },
    { type: 'TOXIC_SPORE', x: 480, y: 635 },
    { type: 'OIL_SLIME', x: 650, y: 650 },
    { type: 'TOXIC_SPORE', x: 820, y: 695 },
    { type: 'CAVE_IMP', x: 410, y: 840 },
    { type: 'ACID_CRAWLER', x: 640, y: 835 },

    // Zone 4: Molten Sanctum (Pyro Acolytes, Ember Bats, Iron Golems + BOSS!)
    { type: 'PYRO_ACOLYTE', x: 1180, y: 665 },
    { type: 'IRON_GOLEM', x: 1320, y: 672 },
    { type: 'EMBER_BAT', x: 1420, y: 650 },
    { type: 'PYRO_ACOLYTE', x: 1510, y: 715 },

    // THE BOSS inside the Molten Sanctum Arena!
    { type: 'BOSS_COLOSSUS', x: bossArena.cx, y: bossArena.cy - 20 },
  ];

  // Make sure enemy spawn positions are clear of solid rock
  for (const sp of enemySpawns) {
    world.paintCircle(sp.x, sp.y - 6, sp.type === 'BOSS_COLOSSUS' ? 28 : 14, MAT.EMPTY);
  }

  // Wake fluids gently around active rooms, let static rock sleep!
  world.wakeRect(0, 0, W - 1, H - 1);
  // Settle initial liquid/powder pockets for 18 ticks so dungeon starts clean and stable
  for (let i = 0; i < 18; i++) world.step();

  return {
    spawn,
    bossArena,
    pickups,
    enemySpawns,
  };
}
