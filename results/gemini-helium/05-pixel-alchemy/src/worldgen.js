import { RNG, fbm2D } from './rng.js';
import { MAT } from './materials.js';
import { Enemy } from './entities.js';

export const BIOMES = [
  { id: 'moss', name: '이끼 동굴', sub: 'Mossy Ruins', x0: 0, x1: 680, ambient: [112, 122, 134], bgTop: '#16242a', bgBot: '#0f181f' },
  { id: 'acid', name: '독과 산의 폐광', sub: 'Acid & Venom Mines', x0: 680, x1: 1360, ambient: [76, 92, 80], bgTop: '#16211c', bgBot: '#0c1411' },
  { id: 'frost_magma', name: '빙결 용광로', sub: 'Frozen Magma Rift', x0: 1360, x1: 1760, ambient: [84, 80, 108], bgTop: '#1d1c2e', bgBot: '#1d1016' },
  { id: 'caldera', name: '연금술의 성소', sub: 'Alchemist Caldera', x0: 1760, x1: 2048, ambient: [68, 56, 72], bgTop: '#22101a', bgBot: '#14090d' },
];

export function getBiomeAt(x) {
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    if (x >= BIOMES[i].x0) return BIOMES[i];
  }
  return BIOMES[0];
}

// Smooth main tunnel centerline height across 2048×1024 dungeon
function tunnelCenterY(x, seed) {
  const base = x < 680 ? 480 : x < 1360 ? 520 : x < 1760 ? 500 : 515;
  const wave = Math.sin(x * 0.008 + seed) * 58 + Math.cos(x * 0.021 + seed * 0.5) * 28;
  return base + wave * (x > 1730 ? 0.15 : 1.0);
}

export function generateDungeon(world, rigidBodies, seed = 2026) {
  world.clear();
  rigidBodies.clear();
  const rng = new RNG(seed);
  const w = world.w;
  const h = world.h;

  // 1. Fill base rock strata tailored by biome
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Unbreakable outer rim
      if (x < 6 || x >= w - 6 || y < 6 || y >= h - 6) {
        world.set(x, y, MAT.OBSIDIAN, false);
        continue;
      }

      const n = fbm2D(x * 0.012, y * 0.012, 3, seed);
      const fine = fbm2D(x * 0.045, y * 0.045, 2, seed + 55);
      let m = MAT.STONE;

      if (x < 680) {
        m = n > 0.52 ? MAT.DIRT : MAT.STONE;
      } else if (x < 1360) {
        m = n > 0.66 ? MAT.METAL : MAT.STONE;
      } else if (x < 1760) {
        m = y < 490 ? (n > 0.48 ? MAT.ICE : MAT.STONE) : (n > 0.56 ? MAT.OBSIDIAN : MAT.STONE);
      } else {
        m = n > 0.45 ? MAT.OBSIDIAN : MAT.STONE;
      }

      // Scattered rich Gold ore veins!
      if (fine > 0.785 && n < 0.55 && y > 220 && y < 860 && (x > 120 && x < 1940)) {
        m = MAT.GOLD;
      }

      world.set(x, y, m, false);
    }
  }

  // 2. Carve main navigable horizontal expedition cavern + side pockets!
  for (let x = 36; x < w - 36; x++) {
    const cy = tunnelCenterY(x, seed * 0.13);
    const nRad = fbm2D(x * 0.018, 3.1, 3, seed + 10);
    let halfH = x > 1760 ? 185 : Math.floor(86 + nRad * 62);
    if (x < 180) halfH = 95; // clean spawn shrine
    const topY = Math.max(40, Math.floor(cy - halfH));
    const botY = Math.min(h - 40, Math.floor(cy + halfH));

    for (let y = topY; y <= botY; y++) {
      // Leave playful natural terrain islands/ledges inside wide sections
      const island = fbm2D(x * 0.025, y * 0.032, 2, seed + 99);
      const distCenter = Math.abs(y - cy) / halfH;
      if (x > 190 && x < 1730 && distCenter > 0.55 && island > 0.66) continue;
      world.set(x, y, MAT.EMPTY, false);
    }

    // Secondary lower or upper cavern pocket for exploration
    if (x > 240 && x < 1700) {
      const pocketNoise = fbm2D(x * 0.009, 9.7, 2, seed + 201);
      if (pocketNoise > 0.52) {
        const py = Math.floor(cy + 145);
        const ph = Math.floor((pocketNoise - 0.5) * 140);
        for (let y = py - ph; y <= py + ph && y < h - 30; y++) {
          world.set(x, y, MAT.EMPTY, false);
        }
      }
      if (pocketNoise < 0.46) {
        const uy = Math.floor(cy - 140);
        const uh = Math.floor((0.48 - pocketNoise) * 130);
        for (let y = Math.max(30, uy - uh); y <= uy + uh; y++) {
          world.set(x, y, MAT.EMPTY, false);
        }
      }
    }
  }

  // Smooth spawn alcove floor
  const spawnX = 92;
  const spawnFloorY = Math.floor(tunnelCenterY(spawnX, seed * 0.13) + 52);
  world.fillRect(46, spawnFloorY - 96, 195, spawnFloorY, MAT.EMPTY, false);
  world.fillRect(42, spawnFloorY, 200, spawnFloorY + 34, MAT.STONE, false);
  world.fillRect(42, spawnFloorY, 200, spawnFloorY + 6, MAT.DIRT, false);

  // Welcome diorama: wooden bridge over clear water + warm brazier + oil puddle + gunpowder barrel!
  // Brazier on left of player
  world.fillRect(62, spawnFloorY - 6, 74, spawnFloorY - 1, MAT.METAL, false);
  world.fillRect(64, spawnFloorY - 10, 72, spawnFloorY - 7, MAT.WOOD, false);
  world.paintCircle(68, spawnFloorY - 14, 4, MAT.FIRE, true, 0.9, false);

  // Clear water pond + wooden bridge right ahead!
  const pondX0 = 165, pondX1 = 248;
  world.fillRect(pondX0, spawnFloorY - 4, pondX1, spawnFloorY + 34, MAT.EMPTY, false);
  world.fillRect(pondX0 - 4, spawnFloorY + 30, pondX1 + 4, spawnFloorY + 46, MAT.STONE, false);
  world.fillRect(pondX0, spawnFloorY + 6, pondX1, spawnFloorY + 29, MAT.WATER, false);
  // Destructible wooden bridge spanning pond
  world.fillRect(pondX0 - 8, spawnFloorY - 2, pondX1 + 8, spawnFloorY + 3, MAT.WOOD, false);
  // Floating moss along water edge
  for (let x = pondX0 - 10; x < pondX0; x++) {
    world.set(x, spawnFloorY - 1, MAT.MOSS, false, 60);
  }

  // First Oil + Gunpowder teaching spot just past the bridge
  const teachX = 290;
  const teachY = Math.floor(tunnelCenterY(teachX, seed * 0.13) + 52);
  world.fillRect(teachX - 30, teachY - 8, teachX + 35, teachY + 8, MAT.EMPTY, false);
  world.fillRect(teachX - 34, teachY + 8, teachX + 38, teachY + 20, MAT.STONE, false);
  world.fillRect(teachX - 24, teachY + 2, teachX + 24, teachY + 7, MAT.OIL, false);
  world.fillRect(teachX + 6, teachY - 8, teachX + 18, teachY + 1, MAT.WOOD, false);
  world.fillRect(teachX + 8, teachY - 6, teachX + 16, teachY - 1, MAT.GUNPOWDER, false);

  // 3. Populate Biome 1: Mossy Ruins (x = 180..680)
  const enemies = [];
  for (let x = 220; x < 660; x += 26) {
    const cy = tunnelCenterY(x, seed * 0.13);
    // Find ceiling and floor
    let fy = findFloor(world, x, cy, 180);
    let ceilY = findCeiling(world, x, cy, 180);

    // Growing Moss carpets & vines!
    if (fy > 0 && rng.chance(0.75)) {
      for (let mx = x - 8; mx <= x + 8; mx++) {
        const mfy = findFloor(world, mx, cy, 180);
        if (mfy > 0) world.set(mx, mfy - 1, MAT.MOSS, false, 55);
      }
    }
    if (ceilY > 0 && rng.chance(0.62)) {
      const vineLen = rng.int(10, 34);
      for (let vy = 0; vy < vineLen; vy++) {
        if (world.isEmpty(x, ceilY + vy)) world.set(x, ceilY + vy, MAT.MOSS, false, 20);
      }
    }
    // Random wooden scaffolding platforms & crates
    if (fy > 0 && rng.chance(0.32)) {
      const px = x;
      const py = fy - rng.int(26, 48);
      world.fillRect(px - 22, py, px + 22, py + 3, MAT.WOOD, false);
      if (rng.chance(0.5)) {
        rigidBodies.createRectBody(px, py - 10, 12, 12, MAT.WOOD, x);
      }
    }
    // Water / Oil pools in dips
    if (fy > 0 && rng.chance(0.28)) {
      const matPool = rng.chance(0.6) ? MAT.WATER : MAT.OIL;
      const pr = rng.int(14, 24);
      world.fillRect(x - pr, fy + 1, x + pr, fy + 14, MAT.EMPTY, false);
      world.fillRect(x - pr - 3, fy + 14, x + pr + 3, fy + 22, MAT.STONE, false);
      world.fillRect(x - pr, fy + 5, x + pr, fy + 13, matPool, false);
    }
    // Explosive gunpowder kegs near oil
    if (fy > 0 && rng.chance(0.2)) {
      world.fillRect(x - 6, fy - 10, x + 6, fy - 1, MAT.GUNPOWDER, false);
      world.fillRect(x - 7, fy - 11, x + 7, fy - 10, MAT.WOOD, false);
    }
  }

  // Spawn Biome 1 enemies (slimes, goblins, beetles, imps)
  for (let x = 250; x < 670; x += 68) {
    const cy = tunnelCenterY(x, seed * 0.13);
    const fy = findFloor(world, x, cy, 180);
    if (fy < 0) continue;
    const roll = rng.next();
    const kind = roll < 0.35 ? 'slime' : roll < 0.7 ? 'goblin' : roll < 0.88 ? 'beetle' : 'imp';
    enemies.push(new Enemy(kind, x, kind === 'imp' || kind === 'beetle' ? fy - 48 : fy - 14));
  }

  // 4. Populate Biome 2: Acid & Venom Mines (x = 680..1360)
  for (let x = 695; x < 1345; x += 32) {
    const cy = tunnelCenterY(x, seed * 0.13);
    const fy = findFloor(world, x, cy, 200);
    const ceilY = findCeiling(world, x, cy, 200);

    // Metal catwalks across acid pits
    if (fy > 0 && rng.chance(0.38)) {
      const matPool = rng.chance(0.55) ? MAT.ACID : MAT.POISON;
      const pr = rng.int(16, 28);
      world.fillRect(x - pr, fy, x + pr, fy + 18, MAT.EMPTY, false);
      world.fillRect(x - pr - 3, fy + 18, x + pr + 3, fy + 28, MAT.OBSIDIAN, false);
      world.fillRect(x - pr, fy + 6, x + pr, fy + 17, matPool, false);
      world.fillRect(x - pr - 6, fy - 16, x + pr + 6, fy - 12, MAT.METAL, false);
    }
    // Overhead glass tanks containing acid/poison/oil!
    if (ceilY > 0 && rng.chance(0.28)) {
      const ty = ceilY + 26;
      world.fillRect(x - 16, ty - 14, x + 16, ty + 14, MAT.GLASS, false);
      const fillM = rng.chance(0.5) ? MAT.ACID : MAT.POISON;
      world.fillRect(x - 13, ty - 11, x + 13, ty + 11, fillM, false);
    }
    // Sand mounds & toxic gas pockets
    if (fy > 0 && rng.chance(0.35)) {
      world.paintCircle(x, fy - 4, rng.int(8, 16), MAT.SAND, true, 0.9, false);
    }
    if (fy > 0 && rng.chance(0.22)) {
      world.paintCircle(x, fy - 24, 12, MAT.TOXIC_GAS, true, 0.4, false);
    }
    // Gunpowder minecart
    if (fy > 0 && rng.chance(0.18)) {
      world.fillRect(x - 9, fy - 8, x + 9, fy - 1, MAT.METAL, false);
      world.fillRect(x - 7, fy - 11, x + 7, fy - 4, MAT.GUNPOWDER, false);
    }
  }

  for (let x = 720; x < 1340; x += 64) {
    const cy = tunnelCenterY(x, seed * 0.13);
    const fy = findFloor(world, x, cy, 200);
    if (fy < 0) continue;
    const roll = rng.next();
    const kind = roll < 0.3 ? 'automaton' : roll < 0.56 ? 'slime' : roll < 0.8 ? 'imp' : 'beetle';
    enemies.push(new Enemy(kind, x, kind === 'imp' || kind === 'beetle' ? fy - 52 : fy - 18));
  }

  // 5. Populate Biome 3: Frozen Magma Rift (x = 1360..1760)
  for (let x = 1375; x < 1745; x += 30) {
    const cy = tunnelCenterY(x, seed * 0.13);
    const fy = findFloor(world, x, cy, 200);
    const ceilY = findCeiling(world, x, cy, 200);

    // Lava pools below!
    if (fy > 0 && rng.chance(0.55)) {
      const pr = rng.int(16, 28);
      world.fillRect(x - pr, fy, x + pr, fy + 22, MAT.EMPTY, false);
      world.fillRect(x - pr - 3, fy + 22, x + pr + 3, fy + 32, MAT.OBSIDIAN, false);
      world.fillRect(x - pr, fy + 9, x + pr, fy + 21, MAT.LAVA, false);
    }
    // Ice bridges directly over lava — melt them to trigger steam/stone showers!
    if (fy > 0 && rng.chance(0.65)) {
      const bridgeY = fy - rng.int(22, 42);
      world.fillRect(x - 24, bridgeY, x + 24, bridgeY + 6, MAT.ICE, false);
      world.fillRect(x - 20, bridgeY - 4, x + 20, bridgeY - 1, MAT.SNOW, false);
    }
    // Hanging icicles!
    if (ceilY > 0 && rng.chance(0.7)) {
      const icLen = rng.int(14, 38);
      for (let iy = 0; iy < icLen; iy++) {
        const hw = Math.max(0, Math.floor((1 - iy / icLen) * 4));
        for (let ix = -hw; ix <= hw; ix++) {
          world.set(x + ix, ceilY + iy, MAT.ICE, false);
        }
      }
    }
  }

  for (let x = 1390; x < 1740; x += 62) {
    const cy = tunnelCenterY(x, seed * 0.13);
    const fy = findFloor(world, x, cy, 200);
    if (fy < 0) continue;
    const roll = rng.next();
    const kind = roll < 0.4 ? 'wraith' : roll < 0.8 ? 'hound' : 'beetle';
    enemies.push(new Enemy(kind, x, kind === 'wraith' || kind === 'beetle' ? fy - 56 : fy - 18));
  }

  // 6. Boss Arena: Alchemist's Caldera (x = 1760..2020)
  const bx0 = 1765, bx1 = 2022, bCeil = 320, bFloor = 665;
  world.fillRect(bx0, bCeil, bx1, bFloor, MAT.EMPTY, false);
  world.fillRect(bx0 - 8, bFloor, bx1 + 8, bFloor + 50, MAT.OBSIDIAN, false);
  // Bubbling lava floor moat
  world.fillRect(bx0 + 6, bFloor - 26, bx1 - 6, bFloor - 1, MAT.LAVA, false);
  // Central suspended metal combat bridge + side obsidian ledges
  world.fillRect(bx0 + 28, bFloor - 78, bx1 - 28, bFloor - 66, MAT.METAL, false);
  world.fillRect(bx0 + 10, bFloor - 138, bx0 + 68, bFloor - 126, MAT.OBSIDIAN, false);
  world.fillRect(bx1 - 68, bFloor - 138, bx1 - 10, bFloor - 126, MAT.OBSIDIAN, false);
  // Destructible stone pillars (great for detaching into rigid bodies!)
  world.fillRect(bx0 + 82, bFloor - 190, bx0 + 96, bFloor - 78, MAT.STONE, false);
  world.fillRect(bx1 - 96, bFloor - 190, bx1 - 82, bFloor - 78, MAT.STONE, false);
  // 3 Overhead Glass Alchemy Tanks — shoot to dump Water, Oil, or Acid onto Boss!
  const tankDefs = [
    { cx: bx0 + 68, m: MAT.WATER },
    { cx: Math.floor((bx0 + bx1) * 0.5), m: MAT.OIL },
    { cx: bx1 - 68, m: MAT.ACID },
  ];
  for (const td of tankDefs) {
    world.fillRect(td.cx - 22, bCeil + 18, td.cx + 22, bCeil + 60, MAT.GLASS, false);
    world.fillRect(td.cx - 18, bCeil + 22, td.cx + 18, bCeil + 56, td.m, false);
  }

  // Spawn Boss!
  const boss = new Enemy('boss', Math.floor((bx0 + bx1) * 0.5) + 20, bFloor - 175);
  enemies.push(boss);

  // Collectible Spell Pickups scattered along the dungeon!
  const pickups = [
    { x: 350, y: findFloor(world, 350, tunnelCenterY(350, seed * 0.13), 180) - 10, spellId: 'trail_gunpowder', kind: 'spell', taken: false },
    { x: 560, y: findFloor(world, 560, tunnelCenterY(560, seed * 0.13), 180) - 10, kind: 'heal', amount: 45, taken: false },
    { x: 890, y: findFloor(world, 890, tunnelCenterY(890, seed * 0.13), 200) - 10, spellId: 'homing', kind: 'spell', taken: false },
    { x: 1120, y: findFloor(world, 1120, tunnelCenterY(1120, seed * 0.13), 200) - 10, kind: 'heal', amount: 55, taken: false },
    { x: 1490, y: findFloor(world, 1490, tunnelCenterY(1490, seed * 0.13), 200) - 10, spellId: 'lightning', kind: 'spell', taken: false },
    { x: 1690, y: findFloor(world, 1690, tunnelCenterY(1690, seed * 0.13), 200) - 10, kind: 'heal', amount: 65, taken: false },
  ];

  // Wake only active hazards (lava near ice, fire brazier, moss hydration) — rest sleeps!
  world.wakeRect(56, spawnFloorY - 22, 82, spawnFloorY);
  world.wakeRect(150, spawnFloorY - 12, 260, spawnFloorY + 32);

  return {
    spawnX,
    spawnY: spawnFloorY - 9,
    enemies,
    boss,
    pickups,
  };
}

function findFloor(world, x, startY, maxDist) {
  const sy = Math.floor(startY);
  for (let y = sy; y < Math.min(world.h - 10, sy + maxDist); y++) {
    if (world.isSolid(x, y) && !world.isSolid(x, y - 1)) return y;
  }
  return -1;
}

function findCeiling(world, x, startY, maxDist) {
  const sy = Math.floor(startY);
  for (let y = sy; y > Math.max(10, sy - maxDist); y--) {
    if (world.isSolid(x, y) && !world.isSolid(x, y + 1)) return y;
  }
  return -1;
}

// --- Sandbox Playground Chamber (?sandbox=1) ---
export function buildSandboxWorld(world, rigidBodies) {
  world.clear();
  rigidBodies.clear();
  const ox = 760, oy = 360, sw = 528, sh = 300;
  // Thick sealed obsidian outer frame
  world.fillRect(ox - 12, oy - 12, ox + sw + 12, oy + sh + 12, MAT.EMPTY, false);
  world.fillRect(ox - 12, oy - 12, ox + sw + 12, oy, MAT.OBSIDIAN, false);
  world.fillRect(ox - 12, oy + sh, ox + sw + 12, oy + sh + 12, MAT.OBSIDIAN, false);
  world.fillRect(ox - 12, oy, ox, oy + sh, MAT.OBSIDIAN, false);
  world.fillRect(ox + sw, oy, ox + sw + 12, oy + sh, MAT.OBSIDIAN, false);

  // Fun starter shelves showing off alchemy right away!
  // Left: Water pool + wooden bridge + moss
  world.fillRect(ox + 26, oy + 224, ox + 170, oy + 236, MAT.STONE, false);
  world.fillRect(ox + 34, oy + 228, ox + 162, oy + 298, MAT.EMPTY, false);
  world.fillRect(ox + 38, oy + 258, ox + 158, oy + 298, MAT.WATER, false);
  world.fillRect(ox + 24, oy + 216, ox + 174, oy + 222, MAT.WOOD, false);
  world.fillRect(ox + 26, oy + 214, ox + 60, oy + 216, MAT.MOSS, false);

  // Middle: Glass vessel holding Acid + Oil pool below + Gunpowder pile
  world.fillRect(ox + 220, oy + 76, ox + 294, oy + 132, MAT.GLASS, false);
  world.fillRect(ox + 225, oy + 81, ox + 289, oy + 127, MAT.EMPTY, false);
  world.fillRect(ox + 227, oy + 92, ox + 287, oy + 125, MAT.ACID, false);
  world.fillRect(ox + 206, oy + 268, ox + 320, oy + 276, MAT.STONE, false);
  world.fillRect(ox + 212, oy + 254, ox + 314, oy + 267, MAT.OIL, false);
  world.paintCircle(ox + 260, oy + 234, 14, MAT.GUNPOWDER, true, 0.95, false);

  // Right: Ice shelf perched directly above a lava vat!
  world.fillRect(ox + 370, oy + 110, ox + 492, oy + 126, MAT.ICE, false);
  world.fillRect(ox + 380, oy + 100, ox + 482, oy + 109, MAT.SNOW, false);
  world.fillRect(ox + 364, oy + 232, ox + 498, oy + 298, MAT.OBSIDIAN, false);
  world.fillRect(ox + 374, oy + 248, ox + 488, oy + 292, MAT.LAVA, false);

  // A pair of stacked wooden rigid-body crates to poke!
  rigidBodies.createRectBody(ox + 100, oy + 190, 20, 18, MAT.WOOD, 2);
  rigidBodies.createRectBody(ox + 108, oy + 168, 16, 16, MAT.WOOD, 7);

  world.wakeRect(ox, oy, ox + sw, oy + sh);
  return { cx: ox + sw * 0.5, cy: oy + sh * 0.5, x0: ox, y0: oy, x1: ox + sw, y1: oy + sh };
}

// --- 5 Dramatic Showcase Chain Reactions for ?demo=1 ---
export const DEMO_SCENES = [
  { id: 'lava_water', title: '1/5 용암과 물의 순환', desc: '용암에 물을 부어 돌과 증기를 만들고, 증기가 식어 비로 내리는 순환 반응' },
  { id: 'oil_powder', title: '2/5 기름 강 & 화약 연쇄 폭발', desc: '화약통 폭발이 석조 기둥을 부수고 계단식 기름 웅덩이를 연쇄 점화' },
  { id: 'rigid_bridge', title: '3/5 강체 나무 다리 붕괴 및 조각 분리', desc: '양끝이 끊긴 나무 다리가 픽셀 모양 그대로 구르고 불타며 두 조각으로 분리' },
  { id: 'acid_glass', title: '4/5 산성 탱크 붕괴 & 유리 면역', desc: '산성액이 나무와 금속을 녹여 독가스를 뿜지만, 유리 용기 속 물은 안전하게 보존' },
  { id: 'wand_combo', title: '5/5 마법봉 주문 순서 조합 쇼케이스', desc: '[분열→명중 트리거→기름병→파이어볼트]와 [유도→명중 트리거→폭탄]이 적을 연쇄 연소' },
];

export function buildDemoScene(sceneIdx, world, rigidBodies, projectiles, entities) {
  world.clear();
  rigidBodies.clear();
  projectiles.clear();
  entities.length = 0;

  const ox = 860, oy = 390, sw = 380, sh = 230;
  // Chamber frame
  world.fillRect(ox, oy, ox + sw, oy + 8, MAT.OBSIDIAN, false);
  world.fillRect(ox, oy + sh - 8, ox + sw, oy + sh, MAT.OBSIDIAN, false);
  world.fillRect(ox, oy, ox + 8, oy + sh, MAT.OBSIDIAN, false);
  world.fillRect(ox + sw - 8, oy, ox + sw, oy + sh, MAT.OBSIDIAN, false);

  const cx = ox + sw * 0.5;
  const cy = oy + sh * 0.5;

  if (sceneIdx === 0) {
    // 1. Lava + Water -> Stone + Steam -> Ice ceiling condenses Steam back to Water!
    world.fillRect(ox + 28, oy + 12, ox + sw - 28, oy + 32, MAT.ICE, false); // condensing cold ceiling
    world.fillRect(ox + 54, oy + 142, ox + sw - 54, oy + sh - 8, MAT.STONE, false);
    world.fillRect(ox + 68, oy + 150, ox + sw - 68, oy + sh - 16, MAT.LAVA, false);
    // Suspended water basin ready to burst onto lava immediately
    world.fillRect(cx - 64, oy + 68, cx + 64, oy + 122, MAT.GLASS, false);
    world.fillRect(cx - 60, oy + 72, cx + 60, oy + 118, MAT.WATER, false);
    world.fillRect(cx - 60, oy + 72, cx + 60, oy + 80, MAT.EMPTY, false);
    // Carve spout gaps + initial pouring stream so steam/stone erupts almost immediately!
    world.fillRect(cx - 10, oy + 116, cx + 10, oy + 149, MAT.WATER, false);
    world.fillRect(cx - 44, oy + 116, cx - 30, oy + 149, MAT.WATER, false);
    world.fillRect(cx + 30, oy + 116, cx + 44, oy + 149, MAT.WATER, false);
    world.wakeRect(ox, oy, ox + sw, oy + sh);
  } else if (sceneIdx === 1) {
    // 2. Terraced Oil waterfalls + Gunpowder Kegs + Stone Pillar!
    world.fillRect(ox + 40, oy + 88, ox + 170, oy + 96, MAT.STONE, false);
    world.fillRect(ox + 155, oy + 132, ox + 290, oy + 140, MAT.STONE, false);
    world.fillRect(ox + 44, oy + 176, ox + sw - 44, oy + 190, MAT.STONE, false);
    world.fillRect(ox + 50, oy + 68, ox + 162, oy + 87, MAT.OIL, false);
    world.fillRect(ox + 164, oy + 116, ox + 284, oy + 131, MAT.OIL, false);
    world.fillRect(ox + 60, oy + 158, ox + sw - 60, oy + 175, MAT.OIL, false);
    world.fillRect(ox + 115, oy + 62, ox + 140, oy + 82, MAT.GUNPOWDER, false);
    world.fillRect(ox + 215, oy + 108, ox + 240, oy + 128, MAT.GUNPOWDER, false);
    world.fillRect(ox + 275, oy + 148, ox + 305, oy + 174, MAT.GUNPOWDER, false);
    // Rigid stone boulder sitting on top shelf
    rigidBodies.createRectBody(ox + 88, oy + 52, 24, 22, MAT.STONE, 4);
    // Spark it right away!
    projectiles.fireDirect('firebolt', ox + 42, oy + 58, 0.14, true, null);
    world.wakeRect(ox, oy, ox + sw, oy + sh);
  } else if (sceneIdx === 2) {
    // 3. Severed burning wooden bridge splits into rotating fragments over water!
    world.fillRect(ox + 20, oy + 172, ox + sw - 20, oy + sh - 8, MAT.WATER, false);
    world.fillRect(ox + 20, oy + 138, ox + 88, oy + sh - 8, MAT.STONE, false);
    world.fillRect(ox + sw - 88, oy + 138, ox + sw - 20, oy + sh - 8, MAT.STONE, false);
    // Spawn a long floating wooden beam rigid body + heavy crate + fire igniting its center!
    const beam = rigidBodies.createRectBody(cx, oy + 108, 128, 14, MAT.WOOD, 3, 0, 12);
    if (beam) {
      // Ignite center so it burns in half and splits into 2 separate floating burning planks!
      for (let bx = 56; bx < 72; bx++) {
        for (let by = 0; by < 14; by++) {
          beam.igniteAtLocal(bx, by, 72);
        }
      }
    }
    rigidBodies.createRectBody(cx - 28, oy + 80, 18, 18, MAT.STONE, 9, 8, 0);
    rigidBodies.createRectBody(cx + 30, oy + 76, 20, 16, MAT.WOOD, 5, -6, 0);
    world.fillRect(cx - 24, oy + 118, cx + 24, oy + 128, MAT.FIRE, false);
    world.wakeRect(ox, oy, ox + sw, oy + sh);
  } else if (sceneIdx === 3) {
    // 4. Acid tank rupture melting wood & metal while Glass vessel preserves water!
    world.fillRect(ox + 64, oy + 32, ox + sw - 64, oy + 86, MAT.STONE, false);
    world.fillRect(ox + 70, oy + 38, ox + sw - 70, oy + 80, MAT.ACID, false);
    // Wood & metal walkways below
    world.fillRect(ox + 48, oy + 118, ox + 178, oy + 130, MAT.WOOD, false);
    world.fillRect(ox + 196, oy + 126, ox + 328, oy + 136, MAT.METAL, false);
    // Protected GLASS fishbowl full of WATER right under the acid cascade!
    world.fillRect(cx - 38, oy + 158, cx + 38, oy + 206, MAT.GLASS, false);
    world.fillRect(cx - 33, oy + 163, cx + 33, oy + 201, MAT.WATER, false);
    world.fillRect(cx - 33, oy + 163, cx + 33, oy + 170, MAT.EMPTY, false);
    // Crack the acid dam open!
    world.queueExplosion(cx - 40, oy + 84, 16, 4);
    world.queueExplosion(cx + 55, oy + 84, 16, 4);
    world.wakeRect(ox, oy, ox + sw, oy + sh);
  } else if (sceneIdx === 4) {
    // 5. Wand Combo Showcase against oiled enemies in a stone coliseum!
    world.fillRect(ox + 20, oy + 186, ox + sw - 20, oy + sh - 8, MAT.STONE, false);
    world.fillRect(ox + 95, oy + 174, ox + sw - 36, oy + 185, MAT.OIL, false);
    // Spawn 5 test enemies standing across the oil floor
    const kinds = ['goblin', 'slime', 'automaton', 'goblin', 'beetle'];
    for (let i = 0; i < kinds.length; i++) {
      const e = new Enemy(kinds[i], ox + 130 + i * 48, oy + 162);
      e.oiled = 75;
      entities.push(e);
    }
    world.wakeRect(ox, oy, ox + sw, oy + sh);
  }

  return { cx, cy, x0: ox, y0: oy, x1: ox + sw, y1: oy + sh };
}
