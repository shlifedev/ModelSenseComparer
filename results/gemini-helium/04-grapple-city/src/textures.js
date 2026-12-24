// Procedural CanvasTexture generators — zero external image requests.

import * as THREE from 'three';
import { createRng } from './rng.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCityTextures() {
  return {
    glassBlue: makeGlassFacade(101, '#4c769d', '#2b4764', '#9ecfff', '#ffe3a8'),
    glassSlate: makeGlassFacade(202, '#5a6b7d', '#313d4a', '#b6d2e8', '#ffd294'),
    glassTeal: makeGlassFacade(303, '#3b7c88', '#224c55', '#9ee6ea', '#ffdf9e'),
    concreteWarm: makeApartmentFacade(404, '#b8aea1', '#9c9284', '#514d4a', '#ffe0a6', false),
    brickOchre: makeApartmentFacade(505, '#a8694e', '#864e38', '#463732', '#ffd793', true),
    steelFrame: makeSteelFrameTexture(606),
    warehouse: makeWarehouseTexture(707),
    container: makeContainerTexture(808),
    road: makeRoadTexture(909),
    roof: makeRoofTexture(1010),
    silo: makeSiloTexture(1111),
    crane: makeCraneTexture(1212),
    helipad: makeHelipadTexture(),
    spark: makeSoftGlowTexture('rgba(255,255,255,1)', 'rgba(130,220,255,0)'),
  };
}

function makeGlassFacade(seed, baseHex, darkHex, reflectHex, warmLitHex) {
  const rng = createRng(seed);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Subtle vertical reflection gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, darkHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal sky sheen bands
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = reflectHex;
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 95);
  ctx.lineTo(0, 215);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 380);
  ctx.lineTo(512, 260);
  ctx.lineTo(512, 315);
  ctx.lineTo(0, 435);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Curtain wall panes (8 cols x 16 floors per tile => ~32m wide x 56m tall)
  const cols = 8;
  const rows = 16;
  const pw = 512 / cols;
  const ph = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Spandrel floor slab strip
    ctx.fillStyle = 'rgba(15, 22, 32, 0.55)';
    ctx.fillRect(0, r * ph, 512, 7);
    ctx.fillStyle = 'rgba(200, 228, 255, 0.15)';
    ctx.fillRect(0, r * ph + 7, 512, 1.5);

    const floorLitProb = rng() * 0.42;
    for (let col = 0; col < cols; col++) {
      const x = col * pw;
      const y = r * ph;
      const v = rng();
      if (v < floorLitProb * 0.72) {
        // Warm office strip light
        ctx.fillStyle = warmLitHex;
        ctx.globalAlpha = 0.18 + rng() * 0.34;
        ctx.fillRect(x + 4, y + 9, pw - 8, ph - 12);
        // Ceiling fluorescent accent
        ctx.globalAlpha = 0.42;
        ctx.fillRect(x + 6, y + 9, pw - 12, 4);
      } else if (v < floorLitProb + 0.25) {
        // Cool sky reflection panel
        ctx.fillStyle = reflectHex;
        ctx.globalAlpha = 0.12 + rng() * 0.22;
        ctx.fillRect(x + 3, y + 8, pw - 6, ph - 10);
      } else {
        // Deep glass tint variance
        ctx.fillStyle = '#122030';
        ctx.globalAlpha = 0.15 + rng() * 0.22;
        ctx.fillRect(x + 3, y + 8, pw - 6, ph - 10);
      }
      ctx.globalAlpha = 1;
      // Vertical mullion
      ctx.fillStyle = 'rgba(22, 30, 42, 0.6)';
      ctx.fillRect(x, y, 3, ph);
    }
  }

  return finalizeTexture(c, 1, 1, true);
}

function makeApartmentFacade(seed, baseHex, darkHex, winHex, warmHex, isBrick) {
  const rng = createRng(seed);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete/brick grain
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rng() * 512, rng() * 512, isBrick ? 14 : 24, isBrick ? 6 : 12);
  }
  if (isBrick) {
    ctx.strokeStyle = 'rgba(60, 32, 24, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 512; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }

  const cols = 6;
  const rows = 10;
  const pw = 512 / cols;
  const ph = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Horizontal balcony slab line
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, r * ph, 512, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, r * ph + 5, 512, 4);

    for (let col = 0; col < cols; col++) {
      const x = col * pw;
      const y = r * ph;
      // Recessed window opening
      ctx.fillStyle = winHex;
      ctx.fillRect(x + 12, y + 12, pw - 24, ph - 24);
      // Warm interior light
      if (rng() < 0.28) {
        ctx.fillStyle = warmHex;
        ctx.globalAlpha = 0.28 + rng() * 0.35;
        ctx.fillRect(x + 14, y + 14, pw - 28, ph - 28);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(160, 196, 224, 0.12)';
        ctx.fillRect(x + 14, y + 14, (pw - 28) * 0.48, ph - 28);
      }
      // Window cross frame
      ctx.fillStyle = 'rgba(225,220,210,0.45)';
      ctx.fillRect(x + pw * 0.5 - 1.5, y + 12, 3, ph - 24);
      // Balcony railing bar
      ctx.fillStyle = darkHex;
      ctx.fillRect(x + 8, y + ph - 16, pw - 16, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x + 8, y + ph - 16, pw - 16, 2);
      // Occasional AC unit box
      if (rng() < 0.35) {
        ctx.fillStyle = '#d3cdc2';
        ctx.fillRect(x + pw - 22, y + ph - 24, 12, 9);
      }
    }
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeSteelFrameTexture(seed) {
  const rng = createRng(seed);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Dark hollow interior depth
  ctx.fillStyle = '#2d333b';
  ctx.fillRect(0, 0, 512, 512);

  // Exposed concrete floor slabs
  const rows = 8;
  const cols = 6;
  const ph = 512 / rows;
  const pw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#8b8882';
    ctx.fillRect(0, r * ph, 512, 10);
    ctx.fillStyle = '#4c5158';
    ctx.fillRect(0, r * ph + 10, 512, 6);
    // Orange safety netting band on some floors!
    if (rng() < 0.32) {
      ctx.fillStyle = 'rgba(224, 114, 44, 0.72)';
      ctx.fillRect(0, r * ph + 28, 512, ph - 32);
    }
  }
  // Vertical steel I-beams + diagonal X bracing
  ctx.strokeStyle = '#6f7883';
  ctx.lineWidth = 4;
  for (let col = 0; col < cols; col++) {
    ctx.fillStyle = '#9aa1aa';
    ctx.fillRect(col * pw, 0, 7, 512);
    if (col % 2 === 0) {
      for (let r = 0; r < rows; r++) {
        ctx.beginPath();
        ctx.moveTo(col * pw + 4, r * ph + 10);
        ctx.lineTo((col + 1) * pw + 4, (r + 1) * ph);
        ctx.stroke();
      }
    }
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeWarehouseTexture(seed) {
  const rng = createRng(seed);
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#7f8992';
  ctx.fillRect(0, 0, 512, 256);
  // Corrugation ribs
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x + 4, 0, 3, 256);
  }
  // Lower rust/concrete plinth
  ctx.fillStyle = '#5c5855';
  ctx.fillRect(0, 200, 512, 56);
  // Safety stripe
  ctx.fillStyle = '#d98f2b';
  ctx.fillRect(0, 194, 512, 6);
  // Upper clerestory windows
  for (let x = 24; x < 512; x += 96) {
    ctx.fillStyle = '#334657';
    ctx.fillRect(x, 34, 62, 24);
    ctx.fillStyle = rng() < 0.35 ? 'rgba(255, 224, 150, 0.38)' : 'rgba(180, 215, 240, 0.2)';
    ctx.fillRect(x + 2, 36, 58, 20);
  }
  // Roll-up loading bay doors
  for (let x = 44; x < 512; x += 170) {
    ctx.fillStyle = '#474e55';
    ctx.fillRect(x, 148, 86, 108);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let y = 156; y < 252; y += 12) ctx.fillRect(x + 2, y, 82, 3);
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeContainerTexture(seed) {
  const rng = createRng(seed);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  // Pure white-neutral tinted via vertex colors so 1 material renders red/teal/amber/navy!
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x + 6, 0, 5, 256);
  }
  // Horizontal stack seam bands (each container ~3.4m)
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(0, y, 256, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, y + 6, 256, 2);
    // Corner stencil mark
    if (rng() < 0.7) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(14, y + 18, 28, 6);
      ctx.fillRect(14, y + 28, 18, 4);
    }
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeRoadTexture(seed) {
  const rng = createRng(seed);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Tile covers exactly one 92m x 92m city block!
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grit
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rng() * 512, rng() * 512, 4, 4);
  }

  // Sidewalk pad occupying central block area (road sits on outer borders!)
  const roadPx = Math.round((24 / 92) * 512 * 0.5); // ~67px half-road on each border
  ctx.fillStyle = '#535861';
  ctx.fillRect(roadPx, roadPx, 512 - roadPx * 2, 512 - roadPx * 2);
  ctx.strokeStyle = '#757b85';
  ctx.lineWidth = 4;
  ctx.strokeRect(roadPx + 2, roadPx + 2, 512 - roadPx * 2 - 4, 512 - roadPx * 2 - 4);

  // Subtle dashed white lane dividers along road edges (clean, zero double-yellow clutter)
  ctx.strokeStyle = 'rgba(235, 224, 175, 0.58)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([16, 20]);
  ctx.beginPath();
  ctx.moveTo(2, roadPx + 14); ctx.lineTo(2, 512 - roadPx - 14);
  ctx.moveTo(510, roadPx + 14); ctx.lineTo(510, 512 - roadPx - 14);
  ctx.moveTo(roadPx + 14, 2); ctx.lineTo(512 - roadPx - 14, 2);
  ctx.moveTo(roadPx + 14, 510); ctx.lineTo(512 - roadPx - 14, 510);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp crosswalk stripes cleanly aligned to sidewalk edge
  ctx.fillStyle = 'rgba(230, 236, 242, 0.62)';
  for (let i = 0; i < 5; i++) {
    const o = 12 + i * 10;
    ctx.fillRect(o, roadPx - 14, 4, 12);
    ctx.fillRect(512 - o - 4, roadPx - 14, 4, 12);
    ctx.fillRect(roadPx - 14, o, 12, 4);
    ctx.fillRect(roadPx - 14, 512 - o - 4, 12, 4);
  }

  return finalizeTexture(c, 1, 1, true);
}

function makeRoofTexture(seed) {
  const rng = createRng(seed);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#474c54';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 32) {
    ctx.strokeRect(i, 0, 32, 256);
    ctx.strokeRect(0, i, 256, 32);
  }
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(rng() * 256, rng() * 256, 8, 8);
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeSiloTexture(seed) {
  const rng = createRng(seed);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#9fa8b0');
  g.addColorStop(0.5, '#d0d7dd');
  g.addColorStop(1, '#848e96');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, y, 256, 3);
  }
  // Warning band
  ctx.fillStyle = '#cc5a3a';
  ctx.fillRect(0, 48, 256, 16);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(90,65,45,0.08)';
    ctx.fillRect(rng() * 256, rng() * 256, 4, 24);
  }
  return finalizeTexture(c, 1, 1, true);
}

function makeCraneTexture(seed) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eaeaea';
  ctx.fillRect(0, 0, 128, 128);
  // Truss X silhouette
  ctx.strokeStyle = 'rgba(20,24,28,0.62)';
  ctx.lineWidth = 10;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(128, 128);
  ctx.moveTo(128, 0); ctx.lineTo(0, 128);
  ctx.stroke();
  return finalizeTexture(c, 1, 1, true);
}

function makeHelipadTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(40, 46, 54, 0.92)';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd15c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(88, 66, 20, 124);
  ctx.fillRect(148, 66, 20, 124);
  ctx.fillRect(88, 118, 80, 20);
  return finalizeTexture(c, 1, 1, true);
}

function makeSoftGlowTexture(inner, outer) {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
