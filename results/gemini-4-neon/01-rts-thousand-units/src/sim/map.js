// Deterministic integer-only map generator.
// Supports: 'skirmish' (Twin Bridges Valley), 'bridge_test' (Single Narrow Bridge), 'stress_arena' (500v500).

import {
  MAP_W, MAP_H, MAP_TILES,
  TERRAIN_WATER, TERRAIN_LOW, TERRAIN_HIGH, TERRAIN_RAMP, TERRAIN_BRIDGE,
  RES_CRYSTAL, RES_FLUX,
} from './constants.js';
import { iabs, iclamp } from './fixed.js';

export function createMapData(mapId) {
  const terrain = new Uint8Array(MAP_TILES);
  const elevation = new Uint8Array(MAP_TILES);
  const baseWalkable = new Uint8Array(MAP_TILES);
  const resources = []; // { type, tx, ty, amount }
  const bases = []; // { tx, ty, ownerHint } — strategic base spots (known map layout)

  const setTile = (x, y, t, elev) => {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const idx = (y * MAP_W + x) | 0;
    terrain[idx] = t;
    elevation[idx] = elev;
    baseWalkable[idx] = t === TERRAIN_WATER ? 0 : 1;
  };

  const fillRect = (x0, y0, x1, y1, t, elev) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        setTile(x, y, t, elev);
      }
    }
  };

  const fillCircle = (cx, cy, r, t, elev) => {
    const r2 = (r * r) | 0;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) setTile(x, y, t, elev);
      }
    }
  };

  // Helper to add a mineral line + geysers around a base center (bx, by)
  // dirX, dirY points from base center toward mineral arc (e.g. -1, -1 for top-left)
  const addBaseResources = (bx, by, arcDirX, arcDirY, crystalAmt, geyserCount) => {
    // Place 7 crystal patches in a neat accessible arc around the base
    const offsets = [
      [-6, -3], [-6, -1], [-6, 1], [-5, 3],
      [-3, -6], [-1, -6], [1, -6],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const ox = offsets[i][0] * arcDirX;
      const oy = offsets[i][1] * arcDirY;
      const rx = iclamp(bx + ox, 3, MAP_W - 4);
      const ry = iclamp(by + oy, 3, MAP_H - 4);
      resources.push({ type: RES_CRYSTAL, tx: rx, ty: ry, amount: crystalAmt });
    }
    // Place Flux geyser(s)
    if (geyserCount >= 1) {
      const gx1 = iclamp(bx + 5 * arcDirX, 4, MAP_W - 5);
      const gy1 = iclamp(by - 5 * arcDirY, 4, MAP_H - 5);
      resources.push({ type: RES_FLUX, tx: gx1, ty: gy1, amount: 2200 });
    }
    if (geyserCount >= 2) {
      const gx2 = iclamp(bx - 5 * arcDirX, 4, MAP_W - 5);
      const gy2 = iclamp(by + 6 * arcDirY, 4, MAP_H - 5);
      resources.push({ type: RES_FLUX, tx: gx2, ty: gy2, amount: 2200 });
    }
  };

  if (mapId === 'bridge_test') {
    // Open plains on West & East divided by an impassable river with ONE single 4-tile-wide bridge.
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, TERRAIN_LOW, 1);
    // Border water margin
    for (let i = 0; i < MAP_W; i++) {
      setTile(i, 0, TERRAIN_WATER, 0);
      setTile(i, MAP_H - 1, TERRAIN_WATER, 0);
      setTile(0, i, TERRAIN_WATER, 0);
      setTile(MAP_W - 1, i, TERRAIN_WATER, 0);
    }
    // River spanning full vertical height: x = 58..69 (12 tiles wide)
    fillRect(58, 0, 69, MAP_H - 1, TERRAIN_WATER, 0);
    // Single narrow bridge: y = 62..65 (4 tiles wide, 12 tiles long)
    fillRect(58, 62, 69, 65, TERRAIN_BRIDGE, 1);

    bases.push({ tx: 20, ty: 64, ownerHint: 0 });
    bases.push({ tx: 106, ty: 64, ownerHint: 1 });
  } else if (mapId === 'stress_arena') {
    // Wide open crucible for 500 vs 500 battle on one screen, with decorative side plateaus
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, TERRAIN_LOW, 1);
    for (let i = 0; i < MAP_W; i++) {
      setTile(i, 0, TERRAIN_WATER, 0);
      setTile(i, MAP_H - 1, TERRAIN_WATER, 0);
      setTile(0, i, TERRAIN_WATER, 0);
      setTile(MAP_W - 1, i, TERRAIN_WATER, 0);
    }
    // Decorative top & bottom high-ground overlooks outside main battle corridor
    fillRect(42, 4, 86, 16, TERRAIN_HIGH, 2);
    fillRect(60, 16, 68, 18, TERRAIN_RAMP, 1);
    fillRect(42, 111, 86, 123, TERRAIN_HIGH, 2);
    fillRect(60, 109, 68, 111, TERRAIN_RAMP, 1);

    bases.push({ tx: 20, ty: 64, ownerHint: 0 });
    bases.push({ tx: 108, ty: 64, ownerHint: 1 });
  } else {
    // Default 'skirmish': "Twin Bridges Valley" — symmetrical RTS map with high ground, ramps, river & bridges!
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, TERRAIN_LOW, 1);

    // Outer water border (2 tiles)
    for (let i = 0; i < MAP_W; i++) {
      for (let b = 0; b < 2; b++) {
        setTile(i, b, TERRAIN_WATER, 0);
        setTile(i, MAP_H - 1 - b, TERRAIN_WATER, 0);
        setTile(b, i, TERRAIN_WATER, 0);
        setTile(MAP_W - 1 - b, i, TERRAIN_WATER, 0);
      }
    }

    // Diagonal central river running from bottom-left (x+y ~ 128) across map!
    // x + y in [123..131] -> water (9 tiles wide diagonally)
    for (let y = 2; y < MAP_H - 2; y++) {
      for (let x = 2; x < MAP_W - 2; x++) {
        const s = x + y;
        if (s >= 124 && s <= 130) {
          setTile(x, y, TERRAIN_WATER, 0);
        }
      }
    }

    // Main Base High Ground Plateaus (Elevation 2!)
    // Player 0 (Top-Left): x=4..30, y=4..30
    fillRect(4, 4, 30, 30, TERRAIN_HIGH, 2);
    // Player 1 (Bottom-Right): x=97..123, y=97..123 (exact rotational mirror!)
    fillRect(97, 97, 123, 123, TERRAIN_HIGH, 2);

    // Cliff walls around high ground (unwalkable 1-tile cliff rim except at ramps!)
    // Wait: we use TERRAIN_HIGH vs TERRAIN_LOW elevation difference to block walking UNLESS on TERRAIN_RAMP!
    // Let's explicitly enforce cliff walkability between HIGH and LOW below, and carve generous 6-tile ramps!
    // P0 Main Ramps: South ramp toward Natural (x=15..21, y=29..32) and East ramp toward Third (x=29..32, y=15..21)
    fillRect(15, 29, 21, 32, TERRAIN_RAMP, 1);
    fillRect(29, 15, 32, 21, TERRAIN_RAMP, 1);
    // P1 Main Ramps (mirrored: 127 - x, 127 - y)
    fillRect(106, 95, 112, 98, TERRAIN_RAMP, 1);
    fillRect(95, 106, 98, 112, TERRAIN_RAMP, 1);

    // Two Strategic Central High Ground Watchtower Ridges overlooking the center bridge!
    // NW Watchtower: x=42..54, y=42..54
    fillRect(42, 42, 54, 54, TERRAIN_HIGH, 2);
    fillRect(46, 40, 50, 43, TERRAIN_RAMP, 1); // Ramp facing NW
    fillRect(40, 46, 43, 50, TERRAIN_RAMP, 1); // Ramp facing W
    // SE Watchtower (mirror): x=73..85, y=73..85
    fillRect(73, 73, 85, 85, TERRAIN_HIGH, 2);
    fillRect(77, 84, 81, 87, TERRAIN_RAMP, 1);
    fillRect(84, 77, 87, 81, TERRAIN_RAMP, 1);

    // 3 Bridges across the diagonal river!
    // 1) Center Main Bridge (6 tiles wide, centered around (64,64), running NW-SE)
    for (let y = 55; y <= 72; y++) {
      for (let x = 55; x <= 72; x++) {
        if (iabs(x - y) <= 3 && (x + y) >= 122 && (x + y) <= 132) {
          setTile(x, y, TERRAIN_BRIDGE, 1);
        }
      }
    }
    // 2) North-East Flank Bridge (4 tiles wide, centered around (100, 27))
    for (let y = 18; y <= 36; y++) {
      for (let x = 92; x <= 109; x++) {
        if (iabs((x - 100) - (y - 27)) <= 2 && (x + y) >= 122 && (x + y) <= 132) {
          setTile(x, y, TERRAIN_BRIDGE, 1);
        }
      }
    }
    // 3) South-West Flank Bridge (4 tiles wide, mirror centered around (27, 100))
    for (let y = 92; y <= 109; y++) {
      for (let x = 18; x <= 36; x++) {
        if (iabs((x - 27) - (y - 100)) <= 2 && (x + y) >= 122 && (x + y) <= 132) {
          setTile(x, y, TERRAIN_BRIDGE, 1);
        }
      }
    }

    // Cliff rim tiles: make any HIGH tile bordering a LOW or WATER tile (not RAMP) an impassable cliff edge!
    // Actually, better: mark 1-tile cliff band on the outer border of HIGH tiles where adjacent to LOW,
    // EXCEPT where adjacent to RAMP, so units can NEVER walk directly up/down a cliff without using a ramp!
    const cliffMark = new Uint8Array(MAP_TILES);
    for (let y = 2; y < MAP_H - 2; y++) {
      for (let x = 2; x < MAP_W - 2; x++) {
        const idx = y * MAP_W + x;
        if (terrain[idx] !== TERRAIN_HIGH) continue;
        let touchesLow = false;
        let touchesRamp = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nt = terrain[(y + dy) * MAP_W + (x + dx)];
            if (nt === TERRAIN_LOW || nt === TERRAIN_WATER) touchesLow = true;
            if (nt === TERRAIN_RAMP) touchesRamp = true;
          }
        }
        if (touchesLow && !touchesRamp) {
          cliffMark[idx] = 1;
        }
      }
    }
    for (let i = 0; i < MAP_TILES; i++) {
      if (cliffMark[i]) {
        baseWalkable[i] = 0; // impassable cliff wall, stays elevation 2 visually!
      }
    }
    // Ensure ramp tiles and their immediate approaches are walkable
    for (let y = 2; y < MAP_H - 2; y++) {
      for (let x = 2; x < MAP_W - 2; x++) {
        const idx = y * MAP_W + x;
        if (terrain[idx] === TERRAIN_RAMP) {
          baseWalkable[idx] = 1;
          elevation[idx] = 1;
        }
      }
    }

    // Strategic Base Locations (6 total: Main, Natural, Third for each player)
    // Player 0 bases:
    bases.push({ tx: 16, ty: 16, ownerHint: 0, kind: 'main' });
    bases.push({ tx: 18, ty: 48, ownerHint: 0, kind: 'natural' });
    bases.push({ tx: 56, ty: 16, ownerHint: 0, kind: 'third' });
    // Player 1 bases (exact rotational mirror: 127 - tx, 127 - ty):
    bases.push({ tx: 111, ty: 111, ownerHint: 1, kind: 'main' });
    bases.push({ tx: 109, ty: 79, ownerHint: 1, kind: 'natural' });
    bases.push({ tx: 71, ty: 111, ownerHint: 1, kind: 'third' });

    // Add resources to each base symmetrically
    addBaseResources(16, 16, 1, 1, 1500, 2);
    addBaseResources(18, 48, 1, -1, 1400, 1);
    addBaseResources(56, 16, -1, 1, 1600, 2);

    addBaseResources(111, 111, -1, -1, 1500, 2);
    addBaseResources(109, 79, -1, 1, 1400, 1);
    addBaseResources(71, 111, 1, -1, 1600, 2);

    // Ensure resource tiles are on flat walkable ground (not cliff edges)
    for (let i = 0; i < resources.length; i++) {
      const r = resources[i];
      const idx = r.ty * MAP_W + r.tx;
      if (terrain[idx] === TERRAIN_WATER) {
        terrain[idx] = TERRAIN_LOW;
        elevation[idx] = 1;
      }
      baseWalkable[idx] = 1;
    }
  }

  return {
    mapId,
    w: MAP_W,
    h: MAP_H,
    terrain,
    elevation,
    baseWalkable,
    resources,
    bases,
  };
}
