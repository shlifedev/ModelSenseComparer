// Deterministic symmetric map generators (integer only).
import {
  MAP_W, MAP_H, MAP_TILES,
  ELE_WATER, ELE_LOW, ELE_HIGH,
  TILE_GRASS, TILE_WATER, TILE_CLIFF, TILE_RAMP, TILE_BRIDGE, TILE_HIGH,
  RES_MINERAL, RES_GAS,
} from './defs.js';

export function createEmptyMap(id, name) {
  return {
    id,
    name,
    w: MAP_W,
    h: MAP_H,
    tileType: new Uint8Array(MAP_TILES),
    elevation: new Uint8Array(MAP_TILES),
    walkable: new Uint8Array(MAP_TILES),
    buildable: new Uint8Array(MAP_TILES),
    decor: new Uint8Array(MAP_TILES), // deterministic visual variation hash
    resources: [], // { type, tx, ty, amount }
    spawns: [
      { tx: 18, ty: 102 }, // Blue CC top-left tile
      { tx: 107, ty: 23 }, // Red CC top-left tile
    ],
    bridges: [], // { x0, y0, x1, y1 } inclusive
  };
}

function setTile(m, x, y, type, ele, walk, build) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
  const i = y * MAP_W + x;
  m.tileType[i] = type;
  m.elevation[i] = ele;
  m.walkable[i] = walk;
  m.buildable[i] = build;
}

function fillRect(m, x0, y0, x1, y1, type, ele, walk, build) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      setTile(m, x, y, type, ele, walk, build);
    }
  }
}

function hashTile(x, y, salt) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & 255;
}

// Mark cliff rim tiles where HIGH borders LOW/WATER without a ramp.
function finalizeCliffsAndDecor(m, salt) {
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const i = y * MAP_W + x;
      m.decor[i] = hashTile(x, y, salt);
      if (m.tileType[i] === TILE_HIGH) {
        let onEdge = false;
        for (let dy = -1; dy <= 1 && !onEdge; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
            const ni = ny * MAP_W + nx;
            if (m.elevation[ni] < ELE_HIGH && m.tileType[ni] !== TILE_RAMP) {
              onEdge = true;
              break;
            }
          }
        }
        if (onEdge) {
          m.tileType[i] = TILE_CLIFF;
          m.walkable[i] = 0;
          m.buildable[i] = 0;
        }
      }
    }
  }
  // Keep border 1 tile unwalkable for safety
  for (let x = 0; x < MAP_W; x++) {
    m.walkable[x] = 0;
    m.buildable[x] = 0;
    m.walkable[(MAP_H - 1) * MAP_W + x] = 0;
    m.buildable[(MAP_H - 1) * MAP_W + x] = 0;
  }
  for (let y = 0; y < MAP_H; y++) {
    m.walkable[y * MAP_W] = 0;
    m.buildable[y * MAP_W] = 0;
    m.walkable[y * MAP_W + MAP_W - 1] = 0;
    m.buildable[y * MAP_W + MAP_W - 1] = 0;
  }
}

function addSymmetricResource(m, type, tx, ty, amount) {
  m.resources.push({ type, tx, ty, amount });
  // Point symmetry across (64, 64) taking 2x2 footprint for gas and 1x1 for mineral
  const size = type === RES_GAS ? 2 : 1;
  const stx = MAP_W - size - tx;
  const sty = MAP_H - size - ty;
  if (stx !== tx || sty !== ty) {
    m.resources.push({ type, tx: stx, ty: sty, amount });
  }
}

// Mark resource tile footprints as unbuildable (minerals also unwalkable).
function applyResourceFootprints(m) {
  for (let i = 0; i < m.resources.length; i++) {
    const r = m.resources[i];
    if (r.type === RES_MINERAL) {
      setTile(m, r.tx, r.ty, m.tileType[r.ty * MAP_W + r.tx], m.elevation[r.ty * MAP_W + r.tx], 0, 0);
    } else {
      // Gas geyser occupies 2x2 unwalkable until refinery built (refinery allowed on geyser!)
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const x = r.tx + dx;
          const y = r.ty + dy;
          const idx = y * MAP_W + x;
          m.walkable[idx] = 0;
          m.buildable[idx] = 0;
        }
      }
    }
  }
}

// Main symmetric duel map: Twin Peaks & Central Narrow Bridge.
export function buildTwinPeaksMap() {
  const m = createEmptyMap('twin_peaks', '쌍봉 협곡');
  m.tileType.fill(TILE_GRASS);
  m.elevation.fill(ELE_LOW);
  m.walkable.fill(1);
  m.buildable.fill(1);

  // Subtle decorative central river running vertically with symmetric gentle curve.
  for (let y = 0; y < MAP_H; y++) {
    // Symmetric curve: around center (y=64) river sits cleanly at x=59..68.
    let offset = 0;
    if (y < 48) {
      offset = -((48 - y) / 6) | 0; // curves slightly left toward top
    } else if (y > 79) {
      offset = ((y - 79) / 6) | 0; // curves slightly right toward bottom
    }
    const rx0 = 59 + offset;
    const rx1 = 68 + offset;
    for (let x = rx0; x <= rx1; x++) {
      setTile(m, x, y, TILE_WATER, ELE_WATER, 0, 0);
    }
  }

  // Three symmetric crossings:
  // 1) Central narrow steel bridge (4 tiles wide: y=62..65, x=57..70)
  fillRect(m, 57, 62, 70, 65, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 57, y0: 62, x1: 70, y1: 65 });

  // 2) North flank bridge (4 tiles wide: y=20..23)
  // At y=20..23 offset is approx -4..-5, so river is ~54..64; span generously 51..67
  fillRect(m, 51, 20, 67, 23, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 51, y0: 20, x1: 67, y1: 23 });

  // 3) South flank bridge (symmetric to north: y=104..107)
  fillRect(m, 60, 104, 76, 107, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 60, y0: 104, x1: 76, y1: 107 });

  // High ground main plateaus (Blue SW, Red NE - exact point symmetry)
  fillRect(m, 6, 88, 34, 121, TILE_HIGH, ELE_HIGH, 1, 1);
  fillRect(m, 93, 6, 121, 39, TILE_HIGH, ELE_HIGH, 1, 1);

  // Ramps for Blue main plateau:
  // East ramp toward natural expansion (y=102..106, x=32..36)
  fillRect(m, 32, 102, 36, 106, TILE_RAMP, ELE_LOW, 1, 0);
  // North ramp toward center / flank (x=18..22, y=86..90)
  fillRect(m, 18, 86, 22, 90, TILE_RAMP, ELE_LOW, 1, 0);

  // Symmetric ramps for Red main plateau:
  // West ramp (127-36..127-32 = 91..95, 127-106..127-102 = 21..25)
  fillRect(m, 91, 21, 95, 25, TILE_RAMP, ELE_LOW, 1, 0);
  // South ramp (127-22..127-18 = 105..109, 127-90..127-86 = 37..41)
  fillRect(m, 105, 37, 109, 41, TILE_RAMP, ELE_LOW, 1, 0);

  // Tactical High-Ground Watch Ridges overlooking central bridge (symmetric!)
  fillRect(m, 44, 52, 53, 60, TILE_HIGH, ELE_HIGH, 1, 1);
  fillRect(m, 41, 54, 45, 58, TILE_RAMP, ELE_LOW, 1, 0); // West ramp onto Blue ridge

  fillRect(m, 74, 67, 83, 75, TILE_HIGH, ELE_HIGH, 1, 1);
  fillRect(m, 82, 69, 86, 73, TILE_RAMP, ELE_LOW, 1, 0); // East ramp onto Red ridge

  // Subtle rock outcrops framing sides (symmetric)
  fillRect(m, 38, 28, 43, 33, TILE_HIGH, ELE_HIGH, 0, 0);
  fillRect(m, 84, 94, 89, 99, TILE_HIGH, ELE_HIGH, 0, 0);

  // Spawns: Blue CC (19, 103), Red CC (106, 22)
  m.spawns = [
    { tx: 19, ty: 103 },
    { tx: 106, ty: 22 },
  ];

  // Main base minerals (SW Blue, symmetric NE Red) - 7 patches + 2 geysers
  const blueMinerals = [
    [10, 96], [10, 98], [10, 100], [10, 102], [11, 104], [12, 106], [14, 108],
  ];
  for (let i = 0; i < blueMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, blueMinerals[i][0], blueMinerals[i][1], 1800);
  }
  addSymmetricResource(m, RES_GAS, 16, 112, 2600);
  addSymmetricResource(m, RES_GAS, 14, 92, 2600);

  // Natural expansion (outside main ramp, near y=104, x=44)
  const natMinerals = [
    [41, 113], [43, 114], [45, 114], [47, 114], [49, 113], [51, 112],
  ];
  for (let i = 0; i < natMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, natMinerals[i][0], natMinerals[i][1], 1600);
  }
  addSymmetricResource(m, RES_GAS, 52, 106, 2400);

  // Third expansion (NW corner for Blue / SE corner for Red)
  const thirdMinerals = [
    [12, 22], [12, 24], [12, 26], [13, 28], [15, 30], [17, 31],
  ];
  for (let i = 0; i < thirdMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, thirdMinerals[i][0], thirdMinerals[i][1], 1600);
  }
  addSymmetricResource(m, RES_GAS, 19, 17, 2400);

  // Mid contested pocket (near watch terrace)
  const midMinerals = [
    [43, 76], [45, 77], [47, 78], [49, 78],
  ];
  for (let i = 0; i < midMinerals.length; i++) {
    addSymmetricResource(m, RES_MINERAL, midMinerals[i][0], midMinerals[i][1], 2000);
  }
  addSymmetricResource(m, RES_GAS, 50, 72, 2800);

  finalizeCliffsAndDecor(m, 1337);
  applyResourceFootprints(m);
  return m;
}

// Single narrow bridge test map (for 500-unit bridge crossing verification).
export function buildBridgeTestMap() {
  const m = createEmptyMap('bridge_test', '단일 협교 검증장');
  m.tileType.fill(TILE_GRASS);
  m.elevation.fill(ELE_LOW);
  m.walkable.fill(1);
  m.buildable.fill(1);

  // Wide river dividing the entire map cleanly from top to bottom
  fillRect(m, 58, 0, 67, MAP_H - 1, TILE_WATER, ELE_WATER, 0, 0);

  // Single narrow 4-tile-wide bridge across river
  fillRect(m, 57, 62, 68, 65, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 57, y0: 62, x1: 68, y1: 65 });

  // Stone walls along north/south extreme borders just for clean look
  m.spawns = [
    { tx: 18, ty: 62 },
    { tx: 106, ty: 62 },
  ];
  finalizeCliffsAndDecor(m, 777);
  return m;
}

// Open dramatic arena with twin wide bridges & framed cliffs for 500 vs 500 stress battle.
export function buildStressArenaMap() {
  const m = createEmptyMap('stress_arena', '대규모 격전지');
  m.tileType.fill(TILE_GRASS);
  m.elevation.fill(ELE_LOW);
  m.walkable.fill(1);
  m.buildable.fill(1);

  // Dramatic outer high-ground ridges framing the arena
  fillRect(m, 0, 0, 127, 14, TILE_HIGH, ELE_HIGH, 0, 0);
  fillRect(m, 0, 113, 127, 127, TILE_HIGH, ELE_HIGH, 0, 0);

  // Shallow/canal river with huge open central steel crossing (so 1000 units clash head-on)
  fillRect(m, 61, 15, 66, 36, TILE_WATER, ELE_WATER, 0, 0);
  fillRect(m, 61, 91, 66, 112, TILE_WATER, ELE_WATER, 0, 0);

  // Wide steel central bridgeway decking (visual landmark in middle)
  fillRect(m, 59, 44, 68, 83, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 59, y0: 44, x1: 68, y1: 83 });

  // Also small flank bridges north & south
  fillRect(m, 60, 24, 67, 29, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 60, y0: 24, x1: 67, y1: 29 });
  fillRect(m, 60, 98, 67, 103, TILE_BRIDGE, ELE_LOW, 1, 0);
  m.bridges.push({ x0: 60, y0: 98, x1: 67, y1: 103 });

  // Aesthetic high ground watch corners
  fillRect(m, 22, 16, 36, 26, TILE_HIGH, ELE_HIGH, 1, 0);
  fillRect(m, 91, 101, 105, 111, TILE_HIGH, ELE_HIGH, 1, 0);
  fillRect(m, 22, 101, 36, 111, TILE_HIGH, ELE_HIGH, 1, 0);
  fillRect(m, 91, 16, 105, 26, TILE_HIGH, ELE_HIGH, 1, 0);

  m.spawns = [
    { tx: 34, ty: 62 },
    { tx: 90, ty: 62 },
  ];
  finalizeCliffsAndDecor(m, 9001);
  return m;
}

export function createMapById(mapId) {
  if (mapId === 'bridge_test') return buildBridgeTestMap();
  if (mapId === 'stress_arena') return buildStressArenaMap();
  return buildTwinPeaksMap();
}
