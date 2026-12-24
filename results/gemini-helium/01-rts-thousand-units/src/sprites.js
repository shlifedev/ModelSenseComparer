// Procedural offscreen terrain baker & rotated unit/building sprite atlas.
// Zero external images; all art synthesized in Canvas2D at boot.
import {
  MAP_W, MAP_H,
  TILE_GRASS, TILE_WATER, TILE_CLIFF, TILE_RAMP, TILE_BRIDGE, TILE_HIGH,
  ELE_HIGH, ELE_WATER,
  U_WORKER, U_RIFLE, U_RANGER, U_VANGUARD, U_TANK, U_ARTILLERY,
  B_CC, B_DEPOT, B_REFINERY, B_BARRACKS, B_FACTORY, B_TURRET, BUILDING_DEFS,
} from './sim/defs.js';

export const TILE_PX = 24;
export const UNIT_DIRS = 32;
export const SPR_CELL = 40; // pixels per cell in unit atlas

const TEAM_PAL = [
  { main: '#339dff', dark: '#154e8a', light: '#99d5ff', glow: '#58f3ff', trim: '#dbeeff' },
  { main: '#ff5247', dark: '#8d1f1b', light: '#ffafa3', glow: '#ffaa3b', trim: '#ffe6e2' },
];

export function bakeTerrainCanvas(map) {
  const c = document.createElement('canvas');
  c.width = MAP_W * TILE_PX;
  c.height = MAP_H * TILE_PX;
  const ctx = c.getContext('2d');

  // Precompute tile colors and draw base terrain
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const idx = y * MAP_W + x;
      const tt = map.tileType[idx];
      const n = map.decor[idx];
      const px = x * TILE_PX;
      const py = y * TILE_PX;

      if (tt === TILE_WATER) {
        // Layered abyssal teal-blue water
        const depth = ((x + y) & 1) ? 0 : 1;
        const g = 34 + (n & 7) + depth * 2;
        const b = 56 + (n & 15) + depth * 4;
        ctx.fillStyle = `rgb(14, ${g}, ${b})`;
        ctx.fillRect(px, py, TILE_PX, TILE_PX);

        // Shoreline foam / concrete bank edge if adjacent to land
        const nearL = x > 0 && map.tileType[idx - 1] !== TILE_WATER;
        const nearR = x < MAP_W - 1 && map.tileType[idx + 1] !== TILE_WATER;
        const nearU = y > 0 && map.tileType[idx - MAP_W] !== TILE_WATER;
        const nearD = y < MAP_H - 1 && map.tileType[idx + MAP_W] !== TILE_WATER;
        if (nearL) { ctx.fillStyle = 'rgba(130, 195, 220, 0.35)'; ctx.fillRect(px, py, 3, TILE_PX); ctx.fillStyle = '#364148'; ctx.fillRect(px, py, 1, TILE_PX); }
        if (nearR) { ctx.fillStyle = 'rgba(130, 195, 220, 0.35)'; ctx.fillRect(px + TILE_PX - 3, py, 3, TILE_PX); ctx.fillStyle = '#364148'; ctx.fillRect(px + TILE_PX - 1, py, 1, TILE_PX); }
        if (nearU) { ctx.fillStyle = 'rgba(130, 195, 220, 0.38)'; ctx.fillRect(px, py, TILE_PX, 4); }
        if (nearD) { ctx.fillStyle = 'rgba(80, 135, 165, 0.3)'; ctx.fillRect(px, py + TILE_PX - 3, TILE_PX, 3); }
        continue;
      }

      if (tt === TILE_BRIDGE) {
        // Steel-truss narrow tactical bridge with lane markings & hazard edges
        ctx.fillStyle = '#3d454e';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        // Steel decking ribs
        ctx.fillStyle = '#30373f';
        ctx.fillRect(px + 2, py, 2, TILE_PX);
        ctx.fillRect(px + 10, py, 2, TILE_PX);
        ctx.fillRect(px + 18, py, 2, TILE_PX);
        // Subtle metallic plate sheen
        ctx.fillStyle = 'rgba(180, 200, 215, 0.08)';
        ctx.fillRect(px + 4, py + 2, TILE_PX - 8, TILE_PX - 4);
        // Dashed tactical lane line across bridge center
        const brU = y > 0 && map.tileType[idx - MAP_W] === TILE_BRIDGE;
        const brD = y < MAP_H - 1 && map.tileType[idx + MAP_W] === TILE_BRIDGE;
        if (!brU) {
          // North guardrail + amber hazard stripe
          ctx.fillStyle = '#1f2429';
          ctx.fillRect(px, py, TILE_PX, 4);
          ctx.fillStyle = '#d9a429';
          for (let s = 0; s < TILE_PX; s += 8) ctx.fillRect(px + s, py + 1, 4, 2);
        } else {
          ctx.fillStyle = 'rgba(220, 232, 240, 0.28)';
          ctx.fillRect(px + 4, py, 7, 1);
          ctx.fillRect(px + 15, py, 7, 1);
        }
        if (!brD) {
          ctx.fillStyle = '#1f2429';
          ctx.fillRect(px, py + TILE_PX - 4, TILE_PX, 4);
          ctx.fillStyle = '#d9a429';
          for (let s = 0; s < TILE_PX; s += 8) ctx.fillRect(px + s, py + TILE_PX - 3, 4, 2);
        }
        continue;
      }

      if (tt === TILE_RAMP) {
        // Sloped stone-steel ramp with chevrons
        ctx.fillStyle = '#5c5b50';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        ctx.fillStyle = '#6f6c5e';
        ctx.fillRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.fillStyle = 'rgba(255, 240, 200, 0.14)';
        ctx.fillRect(px, py + 6, TILE_PX, 2);
        ctx.fillRect(px, py + 14, TILE_PX, 2);
        ctx.fillStyle = 'rgba(20, 22, 18, 0.28)';
        ctx.fillRect(px, py + 8, TILE_PX, 2);
        ctx.fillRect(px, py + 16, TILE_PX, 2);
        continue;
      }

      if (tt === TILE_HIGH || tt === TILE_CLIFF) {
        // Elevated sandstone-slate plateau (smooth subtle variation)
        const v = (n & 7) - 4;
        const p2 = (((x >> 2) * 7 + (y >> 2) * 11) & 3) - 1;
        ctx.fillStyle = `rgb(${88 + v + p2 * 2}, ${85 + v + p2 * 2}, ${72 + v + p2})`;
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        if ((n & 7) === 0) {
          ctx.fillStyle = 'rgba(255, 245, 215, 0.05)';
          ctx.fillRect(px + 2, py + 2, 11, 7);
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
        ctx.fillRect(px, py, TILE_PX, 1);
        ctx.fillRect(px, py, 1, TILE_PX);
        if (tt === TILE_CLIFF) {
          ctx.fillStyle = '#4a4539';
          ctx.fillRect(px, py, TILE_PX, TILE_PX);
          ctx.fillStyle = '#686150';
          ctx.fillRect(px + 1, py + 1, TILE_PX - 2, 9);
          ctx.fillStyle = '#2d2a22';
          ctx.fillRect(px, py + 12, TILE_PX, TILE_PX - 12);
          ctx.fillStyle = '#7e7663';
          ctx.fillRect(px + 2, py + 2, 9, 2);
          ctx.fillRect(px + 13, py + 5, 8, 2);
          ctx.fillStyle = '#211f19';
          ctx.fillRect(px + 4, py + 16, 13, 3);
        }
        continue;
      }

      // Low ground: smooth organic tactical olive-slate earth (low visual noise for unit clarity!)
      const tone = (n & 7) - 4;
      const patch = (((x >> 3) * 13 + (y >> 3) * 29) & 3) - 1;
      const r = 46 + tone + patch * 2;
      const g = 56 + tone + patch * 2;
      const b = 47 + tone + patch;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(px, py, TILE_PX, TILE_PX);

      if ((n & 15) === 1) {
        ctx.fillStyle = 'rgba(92, 108, 84, 0.18)';
        ctx.fillRect(px + (n & 8), py + ((n >> 2) & 8), 6, 4);
      } else if ((n & 31) === 9) {
        ctx.fillStyle = 'rgba(18, 24, 18, 0.22)';
        ctx.fillRect(px + 7, py + 13, 3, 2);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
      ctx.fillRect(px, py, TILE_PX, 1);
      ctx.fillRect(px, py, 1, TILE_PX);

      // Cast subtle shadow south-east from adjacent high-ground cliff
      const hiU = y > 0 && map.elevation[idx - MAP_W] === ELE_HIGH;
      const hiL = x > 0 && map.elevation[idx - 1] === ELE_HIGH;
      if (hiU) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.fillRect(px, py, TILE_PX, 8);
      }
      if (hiL) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(px, py, 6, TILE_PX);
      }
    }
  }

  return c;
}

// Bake static 128x128 minimap terrain image
export function bakeMinimapTerrain(map) {
  const c = document.createElement('canvas');
  c.width = MAP_W;
  c.height = MAP_H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  for (let i = 0; i < MAP_W * MAP_H; i++) {
    const tt = map.tileType[i];
    let r = 46, g = 58, b = 46;
    if (tt === TILE_WATER) { r = 18; g = 52; b = 82; }
    else if (tt === TILE_BRIDGE) { r = 132; g = 140; b = 152; }
    else if (tt === TILE_RAMP) { r = 122; g = 114; b = 94; }
    else if (tt === TILE_CLIFF) { r = 64; g = 58; b = 48; }
    else if (tt === TILE_HIGH) { r = 98; g = 94; b = 78; }
    const p = i * 4;
    d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Draw a single unit facing right (+X) centered at (0,0) in logical sprite coords.
function drawUnitShape(ctx, type, pal, isTurretOnly) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (type === U_WORKER) {
    // Industrial exo-suit worker
    ctx.fillStyle = '#d9b338';
    ctx.strokeStyle = '#0c1117';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-6.5, -6.5, 13, 13, 3);
    ctx.fill();
    ctx.stroke();
    // Team stripe
    ctx.fillStyle = pal.main;
    ctx.fillRect(-5, -4, 5, 8);
    // Mining arms
    ctx.fillStyle = '#8b98a6';
    ctx.fillRect(4, -6, 6, 3);
    ctx.fillRect(4, 3, 6, 3);
    // Cockpit visor
    ctx.fillStyle = pal.glow;
    ctx.fillRect(1.5, -3.5, 3.5, 7);
    return;
  }

  if (type === U_RIFLE) {
    // Armored Marine / Trooper silhouette
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.5;
    // Shoulder pauldrons
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.ellipse(-1, -5.5, 4.5, 3.2, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-1, 5.5, 4.5, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Gun barrel
    ctx.fillStyle = '#b4c2cf';
    ctx.fillRect(1, 2.2, 9.5, 2.6);
    ctx.strokeRect(1, 2.2, 9.5, 2.6);
    // Armor torso
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Helmet highlight & visor
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.arc(1.2, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.glow;
    ctx.fillRect(2.5, -2.2, 2.6, 4.4);
    return;
  }

  if (type === U_RANGER) {
    // Sleek Anti-Armor Railgunner
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.5;
    // Cloak/backpack
    ctx.fillStyle = '#2b3440';
    ctx.fillRect(-7, -5, 6, 10);
    ctx.strokeRect(-7, -5, 6, 10);
    // Long glowing railgun barrel
    ctx.fillStyle = '#5a6878';
    ctx.fillRect(-1, -1.5, 14.5, 3.2);
    ctx.strokeRect(-1, -1.5, 14.5, 3.2);
    ctx.fillStyle = pal.glow;
    ctx.fillRect(3, -0.7, 10, 1.4);
    // Hooded torso
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(4.5, 0);
    ctx.lineTo(-4, -5.5);
    ctx.lineTo(-5.5, 0);
    ctx.lineTo(-4, 5.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.trim;
    ctx.beginPath();
    ctx.arc(0.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (type === U_VANGUARD) {
    // Fast twin-thruster hover-skimmer / raider
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.6;
    // Thruster glow
    ctx.fillStyle = '#6cf7ff';
    ctx.fillRect(-11, -5, 3.5, 3);
    ctx.fillRect(-11, 2, 3.5, 3);
    // Swept angular hull
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-2, -8.5);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-2, 8.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Top armor plate
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-1, -5.2);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-1, 5.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Twin autocannons
    ctx.fillStyle = '#cad6e2';
    ctx.fillRect(3, -5.5, 6.5, 2);
    ctx.fillRect(3, 3.5, 6.5, 2);
    // Canopy
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.ellipse(2, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (type === U_TANK) {
    if (!isTurretOnly) {
      // Heavy tracked tank hull
      ctx.strokeStyle = '#0b1016';
      ctx.lineWidth = 1.7;
      // Left/right treads
      ctx.fillStyle = '#242930';
      ctx.fillRect(-12, -10, 24, 5);
      ctx.strokeRect(-12, -10, 24, 5);
      ctx.fillRect(-12, 5, 24, 5);
      ctx.strokeRect(-12, 5, 24, 5);
      // Chassis
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.roundRect(-10, -7, 20, 14, 2);
      ctx.fill(); ctx.stroke();
      // Armor deck
      ctx.fillStyle = pal.main;
      ctx.fillRect(-7.5, -5.5, 15, 11);
      // Front headlight / chevron
      ctx.fillStyle = pal.trim;
      ctx.fillRect(8, -4.5, 1.8, 9);
      return;
    } else {
      // Rotating heavy cannon turret
      ctx.strokeStyle = '#0b1016';
      ctx.lineWidth = 1.6;
      // Cannon barrel
      ctx.fillStyle = '#798796';
      ctx.fillRect(2, -2.2, 14.5, 4.4);
      ctx.strokeRect(2, -2.2, 14.5, 4.4);
      ctx.fillStyle = '#c8d6e4';
      ctx.fillRect(14, -2.8, 3, 5.6);
      ctx.strokeRect(14, -2.8, 3, 5.6);
      // Turret housing
      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.roundRect(-6.5, -5.5, 12, 11, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.light;
      ctx.fillRect(-3.5, -3.5, 6, 4);
      ctx.fillStyle = '#1b222a';
      ctx.beginPath();
      ctx.arc(-1, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
  }

  if (type === U_ARTILLERY) {
    // Wide tracked siege mortar / howitzer
    ctx.strokeStyle = '#0b1016';
    ctx.lineWidth = 1.7;
    // Heavy treads
    ctx.fillStyle = '#242930';
    ctx.fillRect(-12, -10.5, 23, 4.5);
    ctx.strokeRect(-12, -10.5, 23, 4.5);
    ctx.fillRect(-12, 6, 23, 4.5);
    ctx.strokeRect(-12, 6, 23, 4.5);
    // Outrigger spades
    ctx.fillStyle = '#53606e';
    ctx.fillRect(-14, -7.5, 3, 15);
    // Carriage
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-10, -7, 19, 14, 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.fillRect(-8, -5, 13, 10);
    // Elevated long siege barrel
    ctx.fillStyle = '#8b99a8';
    ctx.fillRect(-4, -3, 20, 6);
    ctx.strokeRect(-4, -3, 20, 6);
    ctx.fillStyle = '#d9b338';
    ctx.fillRect(10, -3.4, 3.2, 6.8);
    ctx.fillStyle = pal.glow;
    ctx.fillRect(-2, -1.2, 4, 2.4);
  }
}

export function bakeSpriteAtlases() {
  // Atlas layout: rows = (team * 7 + slot), where slot 0..5 = units, slot 6 = tank turret
  // cols = UNIT_DIRS (32)
  const rows = 2 * 7;
  const canvas = document.createElement('canvas');
  canvas.width = UNIT_DIRS * SPR_CELL;
  canvas.height = rows * SPR_CELL;
  const ctx = canvas.getContext('2d');

  for (let team = 0; team < 2; team++) {
    const pal = TEAM_PAL[team];
    for (let slot = 0; slot < 7; slot++) {
      const isTurret = slot === 6;
      const uType = isTurret ? U_TANK : slot;
      const rowY = (team * 7 + slot) * SPR_CELL;
      for (let dir = 0; dir < UNIT_DIRS; dir++) {
        const ang = (dir / UNIT_DIRS) * Math.PI * 2;
        const cx = dir * SPR_CELL + SPR_CELL / 2;
        const cy = rowY + SPR_CELL / 2;

        // Soft drop shadow (skip for tank turret separate pass)
        if (!isTurret) {
          ctx.save();
          ctx.translate(cx + 2, cy + 2.5);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
          ctx.beginPath();
          const rx = uType >= U_TANK ? 13 : (uType === U_VANGUARD ? 10 : 7.5);
          const ry = uType >= U_TANK ? 10 : (uType === U_VANGUARD ? 8 : 6.5);
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        drawUnitShape(ctx, uType, pal, isTurret);
        ctx.restore();
      }
    }
  }

  // Also pre-bake static building base sprites (without turret for B_TURRET)
  const bldgCanvases = [[], []];
  for (let team = 0; team < 2; team++) {
    const pal = TEAM_PAL[team];
    for (let bt = 0; bt < BUILDING_DEFS.length; bt++) {
      const d = BUILDING_DEFS[bt];
      const w = d.w * TILE_PX;
      const h = d.h * TILE_PX;
      const bc = document.createElement('canvas');
      bc.width = w;
      bc.height = h;
      const bctx = bc.getContext('2d');
      drawBuildingSprite(bctx, bt, w, h, pal);
      bldgCanvases[team].push(bc);
    }
  }

  return { unitAtlas: canvas, bldgCanvases, teamPal: TEAM_PAL };
}

function drawBuildingSprite(ctx, bt, w, h, pal) {
  // Base cast shadow pad
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(4, 5, w - 4, h - 4);

  // Concrete steel foundation
  ctx.fillStyle = '#363d46';
  ctx.strokeStyle = '#0d1218';
  ctx.lineWidth = 2;
  ctx.fillRect(2, 2, w - 6, h - 6);
  ctx.strokeRect(2, 2, w - 6, h - 6);

  // Inner metallic deck
  ctx.fillStyle = '#4e5966';
  ctx.fillRect(6, 6, w - 14, h - 14);

  if (bt === B_CC) {
    // Command Center: armored command bastion with central blue/red dome & landing pad
    ctx.fillStyle = pal.dark;
    ctx.fillRect(10, 10, w - 22, h - 22);
    ctx.fillStyle = '#627080';
    ctx.fillRect(16, 16, w - 34, h - 34);
    // Corner bastions
    ctx.fillStyle = pal.main;
    ctx.fillRect(6, 6, 14, 14);
    ctx.fillRect(w - 22, 6, 14, 14);
    ctx.fillRect(6, h - 22, 14, 14);
    ctx.fillRect(w - 22, h - 22, 14, 14);
    // Central glowing core
    ctx.fillStyle = '#1b242e';
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 7, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (bt === B_DEPOT) {
    ctx.fillStyle = '#2d353e';
    ctx.fillRect(8, 8, w - 18, h - 18);
    ctx.fillStyle = pal.main;
    ctx.fillRect(10, 10, w - 22, 8);
    ctx.fillRect(10, h - 20, w - 22, 8);
    ctx.fillStyle = '#d9a429';
    ctx.fillRect(w / 2 - 6, h / 2 - 5, 10, 8);
    return;
  }

  if (bt === B_REFINERY) {
    // Gas extractor dome + pipes
    ctx.fillStyle = '#2a3836';
    ctx.fillRect(6, 6, w - 14, h - 14);
    ctx.fillStyle = '#38d984';
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0e241b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = pal.main;
    ctx.fillRect(6, 6, 12, 10);
    ctx.fillRect(w - 20, h - 18, 12, 10);
    return;
  }

  if (bt === B_BARRACKS) {
    // Rectangular troop bay with glowing hangar gate
    ctx.fillStyle = pal.dark;
    ctx.fillRect(8, 8, w - 18, h - 18);
    ctx.fillStyle = pal.main;
    ctx.fillRect(8, 8, w - 18, 9);
    ctx.fillStyle = '#222a33';
    ctx.fillRect(16, h / 2 - 4, w - 34, 16);
    ctx.fillStyle = pal.glow;
    ctx.fillRect(18, 22, w - 38, 3);
    // Roof vents
    ctx.fillStyle = '#738294';
    ctx.fillRect(14, 11, 10, 4);
    ctx.fillRect(w - 26, 11, 10, 4);
    return;
  }

  if (bt === B_FACTORY) {
    // Wide armored factory with heavy gantry & vehicle bay
    ctx.fillStyle = '#2f3640';
    ctx.fillRect(8, 8, w - 18, h - 18);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(10, 10, w - 22, 18);
    ctx.fillStyle = pal.main;
    ctx.fillRect(10, 10, w - 22, 7);
    // Hazard yellow bay stripes
    ctx.fillStyle = '#d9a429';
    for (let x = 14; x < w - 18; x += 10) {
      ctx.fillRect(x, h - 22, 6, 3);
    }
    ctx.fillStyle = '#1b2026';
    ctx.fillRect(16, 30, w - 34, h - 54);
    // Smokestacks
    ctx.fillStyle = '#6c7a88';
    ctx.fillRect(12, 14, 9, 9);
    ctx.fillRect(w - 23, 14, 9, 9);
    return;
  }

  if (bt === B_TURRET) {
    // Reinforced gun platform (rotating cannon drawn dynamically!)
    ctx.fillStyle = '#333b44';
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c1117';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(w / 2 - 1, h / 2 - 1, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}
