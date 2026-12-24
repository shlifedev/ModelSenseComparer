// Procedural Canvas2D Sprite Atlas (100% code-generated, zero external assets).
// Generates a 2048x2048 texture atlas with crisp UV rects for WebGL2 instanced rendering
// and Canvas2D fallback, plus small icon data URLs for the HTML UI.

import {
  ITEM_IRON_ORE, ITEM_COPPER_ORE, ITEM_COAL, ITEM_STONE,
  ITEM_IRON_PLATE, ITEM_COPPER_PLATE, ITEM_STONE_BRICK, ITEM_STEEL_PLATE,
  ITEM_IRON_GEAR, ITEM_COPPER_WIRE, ITEM_CIRCUIT,
  ITEM_RED_SCIENCE, ITEM_GREEN_SCIENCE,
  ITEM_ENGINE, ITEM_ADV_CIRCUIT, ITEM_ROCKET_FUEL, ITEM_ROCKET_PART,
} from './constants.js';

export const ATLAS_SIZE = 2048;

export function createSpriteAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  const sprites = {}; // name -> { x, y, w, h, u0, v0, u1, v1 }

  // Shelf packer with 2px padding to avoid bleeding
  let curX = 2;
  let curY = 2;
  let rowH = 0;

  function alloc(name, w, h, drawFn) {
    if (curX + w + 2 > ATLAS_SIZE) {
      curX = 2;
      curY += rowH + 2;
      rowH = 0;
    }
    const x = curX;
    const y = curY;
    curX += w + 2;
    if (h > rowH) rowH = h;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    drawFn(ctx, w, h);
    ctx.restore();

    // Inset UV slightly (0.5px) to prevent edge bleeding at any zoom level
    sprites[name] = {
      x, y, w, h,
      u0: (x + 0.5) / ATLAS_SIZE,
      v0: (y + 0.5) / ATLAS_SIZE,
      u1: (x + w - 0.5) / ATLAS_SIZE,
      v1: (y + h - 0.5) / ATLAS_SIZE,
    };
  }

  // --- 0. Solid white pixel & soft radial glow (for tinting quads, overlays, particles) ---
  alloc('white', 16, 16, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
  });

  alloc('glow', 64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

  alloc('ring', 64, 64, (c, w, h) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 4;
    c.strokeRect(3, 3, w - 6, h - 6);
  });

  // --- 1. Terrain Tiles (4 subtle variations) ---
  const groundColors = ['#262b30', '#282d32', '#252a2f', '#2a2f35'];
  for (let v = 0; v < 4; v++) {
    alloc(`ground_${v}`, 64, 64, (c, w, h) => {
      c.fillStyle = groundColors[v];
      c.fillRect(0, 0, w, h);
      // Subtle industrial terrain speckles
      c.fillStyle = 'rgba(255,255,255,0.025)';
      c.fillRect((v * 17) % 48, (v * 23) % 48, 8, 5);
      c.fillStyle = 'rgba(0,0,0,0.08)';
      c.fillRect((v * 29 + 11) % 50, (v * 13 + 7) % 50, 6, 6);
      // Faint hairline grid edge
      c.strokeStyle = 'rgba(255,255,255,0.035)';
      c.lineWidth = 1;
      c.strokeRect(0.5, 0.5, w - 1, h - 1);
    });
  }

  // --- 2. Ore Deposit Overlays ---
  const drawOrePatch = (c, w, h, mainCol, hiCol, darkCol, seed) => {
    const pts = [
      [14, 16, 11], [38, 14, 10], [26, 32, 13], [48, 34, 11],
      [16, 48, 10], [42, 50, 9], [30, 18, 7], [12, 34, 8],
    ];
    for (let i = 0; i < pts.length; i++) {
      const [px, py, r] = pts[i];
      const ox = ((seed * 7 + i * 13) % 7) - 3;
      const oy = ((seed * 11 + i * 5) % 7) - 3;
      c.fillStyle = darkCol;
      c.beginPath();
      c.moveTo(px + ox - r * 0.8, py + oy + r * 0.2);
      c.lineTo(px + ox - r * 0.2, py + oy - r * 0.7);
      c.lineTo(px + ox + r * 0.7, py + oy - r * 0.3);
      c.lineTo(px + ox + r * 0.6, py + oy + r * 0.6);
      c.lineTo(px + ox - r * 0.4, py + oy + r * 0.7);
      c.closePath();
      c.fill();

      c.fillStyle = mainCol;
      c.beginPath();
      c.moveTo(px + ox - r * 0.6, py + oy + r * 0.1);
      c.lineTo(px + ox - r * 0.1, py + oy - r * 0.55);
      c.lineTo(px + ox + r * 0.55, py + oy - r * 0.2);
      c.lineTo(px + ox + r * 0.4, py + oy + r * 0.45);
      c.closePath();
      c.fill();

      c.fillStyle = hiCol;
      c.fillRect(px + ox - r * 0.15, py + oy - r * 0.35, r * 0.4, r * 0.28);
    }
  };

  alloc('ore_1', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#6793b8', '#a3cce8', '#3c5770', 1));
  alloc('ore_2', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#d97236', '#ffb074', '#7a3c19', 2));
  alloc('ore_3', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#2c3038', '#4f5664', '#131518', 3));
  alloc('ore_4', 64, 64, (c, w, h) => drawOrePatch(c, w, h, '#b4a382', '#ded1b4', '#6d624c', 4));

  // --- 3. Belts (Straight + Left Curve + Right Curve, 4 anim frames each, T1 Yellow & T2 Fast Red) ---
  // Canonical sprite orientation: pointing NORTH (up, -Y)! Renderer rotates by dir * PI/2.
  function drawBeltSet(prefix, accentCol, accentHi, darkTrack) {
    // 4 animation frames for straight belt
    for (let f = 0; f < 4; f++) {
      const off = (f / 4) * 16; // scrolls UP (-Y)
      alloc(`${prefix}_straight_${f}`, 64, 64, (c, w, h) => {
        // Metallic side rails
        c.fillStyle = '#474e57';
        c.fillRect(3, 0, w - 6, h);
        c.fillStyle = '#626b76';
        c.fillRect(4, 0, 4, h);
        c.fillRect(w - 8, 0, 4, h);
        // Dark conveyor rubber surface
        c.fillStyle = darkTrack;
        c.fillRect(8, 0, w - 16, h);
        // Subtle center lane divider
        c.fillStyle = 'rgba(255,255,255,0.07)';
        c.fillRect(31, 0, 2, h);
        // Moving tread ribs + directional chevrons
        for (let y = -16; y <= 80; y += 16) {
          const yy = y - off;
          c.fillStyle = 'rgba(0,0,0,0.28)';
          c.fillRect(8, yy, w - 16, 3);
          // Chevron pointing UP
          c.strokeStyle = accentCol;
          c.lineWidth = 3.5;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(18, yy + 10);
          c.lineTo(32, yy + 3);
          c.lineTo(46, yy + 10);
          c.stroke();
          c.strokeStyle = accentHi;
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(22, yy + 9);
          c.lineTo(32, yy + 4);
          c.lineTo(42, yy + 9);
          c.stroke();
        }
        // Bolt accents on side rails
        c.fillStyle = '#2b3036';
        for (let by = 8; by < 64; by += 16) {
          c.fillRect(5, by, 2, 2);
          c.fillRect(w - 7, by, 2, 2);
        }
      });

      // Curved Left (outDir = N, inDir = E -> enters West edge, exits North edge; pivot at Top-Left (0,0)!)
      alloc(`${prefix}_curveL_${f}`, 64, 64, (c) => {
        const drawArcTrack = () => {
          // Outer rail ring (r = 61) -> inner rail ring (r = 3)
          c.beginPath();
          c.arc(0, 0, 61, 0, Math.PI / 2);
          c.arc(0, 0, 3, Math.PI / 2, 0, true);
          c.closePath();
          c.fillStyle = '#474e57';
          c.fill();

          // Rubber track (r = 56 to r = 8)
          c.beginPath();
          c.arc(0, 0, 56, 0, Math.PI / 2);
          c.arc(0, 0, 8, Math.PI / 2, 0, true);
          c.closePath();
          c.fillStyle = darkTrack;
          c.fill();

          // Rim highlights
          c.strokeStyle = '#626b76';
          c.lineWidth = 3;
          c.beginPath(); c.arc(0, 0, 58, 0, Math.PI / 2); c.stroke();
          c.beginPath(); c.arc(0, 0, 6, 0, Math.PI / 2); c.stroke();

          // Center lane divider (r = 32)
          c.strokeStyle = 'rgba(255,255,255,0.08)';
          c.lineWidth = 1.5;
          c.beginPath(); c.arc(0, 0, 32, 0, Math.PI / 2); c.stroke();

          // Animated chevrons moving counter-clockwise from angle PI/2 -> 0
          const stepAng = Math.PI / 8;
          const phase = (f / 4) * stepAng;
          for (let k = -1; k <= 5; k++) {
            const ang = Math.PI / 2 - k * stepAng - phase;
            if (ang < -0.2 || ang > Math.PI / 2 + 0.2) continue;
            c.save();
            c.rotate(ang);
            // Pointing toward decreasing angle (-Y in local rotated frame when radial is +X)
            c.strokeStyle = accentCol;
            c.lineWidth = 3.2;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(20, 4);
            c.lineTo(32, -4);
            c.lineTo(44, 4);
            c.stroke();
            c.restore();
          }
        };
        drawArcTrack();
      });

      // Curved Right (outDir = N, inDir = W -> enters East edge, exits North edge; pivot at Top-Right (64,0)!)
      alloc(`${prefix}_curveR_${f}`, 64, 64, (c) => {
        c.save();
        c.translate(64, 0);
        c.scale(-1, 1);
        c.beginPath();
        c.arc(0, 0, 61, 0, Math.PI / 2);
        c.arc(0, 0, 3, Math.PI / 2, 0, true);
        c.closePath();
        c.fillStyle = '#474e57';
        c.fill();

        c.beginPath();
        c.arc(0, 0, 56, 0, Math.PI / 2);
        c.arc(0, 0, 8, Math.PI / 2, 0, true);
        c.closePath();
        c.fillStyle = darkTrack;
        c.fill();

        c.strokeStyle = '#626b76';
        c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, 58, 0, Math.PI / 2); c.stroke();
        c.beginPath(); c.arc(0, 0, 6, 0, Math.PI / 2); c.stroke();

        c.strokeStyle = 'rgba(255,255,255,0.08)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(0, 0, 32, 0, Math.PI / 2); c.stroke();

        const stepAng = Math.PI / 8;
        const phase = (f / 4) * stepAng;
        for (let k = -1; k <= 5; k++) {
          const ang = Math.PI / 2 - k * stepAng - phase;
          if (ang < -0.2 || ang > Math.PI / 2 + 0.2) continue;
          c.save();
          c.rotate(ang);
          c.strokeStyle = accentCol;
          c.lineWidth = 3.2;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(20, 4);
          c.lineTo(32, -4);
          c.lineTo(44, 4);
          c.stroke();
          c.restore();
        }
        c.restore();
      });
    }

    // Underground IN hood (pointing North: rear half open belt at bottom, steel hood at top)
    alloc(`${prefix}_ug_in`, 64, 64, (c, w, h) => {
      // Bottom open belt half
      c.fillStyle = '#474e57';
      c.fillRect(3, 28, w - 6, 36);
      c.fillStyle = darkTrack;
      c.fillRect(8, 28, w - 16, 36);
      // Dark tunnel pit opening
      c.fillStyle = '#0e1114';
      c.fillRect(8, 22, w - 16, 12);
      // Heavy angled hood on top half
      const g = c.createLinearGradient(0, 4, 0, 30);
      g.addColorStop(0, '#6a7480');
      g.addColorStop(1, '#3b424b');
      c.fillStyle = g;
      c.fillRect(3, 4, w - 6, 24);
      c.strokeStyle = '#1d2228';
      c.lineWidth = 2;
      c.strokeRect(3, 4, w - 6, 24);
      // Accent bar & UP arrow into tunnel
      c.fillStyle = accentCol;
      c.fillRect(6, 7, w - 12, 5);
      c.fillStyle = accentHi;
      c.beginPath();
      c.moveTo(32, 14);
      c.lineTo(42, 24);
      c.lineTo(22, 24);
      c.closePath();
      c.fill();
    });

    // Underground OUT hood (pointing North: steel hood at bottom, open belt exiting top)
    alloc(`${prefix}_ug_out`, 64, 64, (c, w, h) => {
      // Top open belt half
      c.fillStyle = '#474e57';
      c.fillRect(3, 0, w - 6, 36);
      c.fillStyle = darkTrack;
      c.fillRect(8, 0, w - 16, 36);
      // Dark pit shadow
      c.fillStyle = '#0e1114';
      c.fillRect(8, 28, w - 16, 10);
      // Heavy hood on bottom half
      const g = c.createLinearGradient(0, 34, 0, 60);
      g.addColorStop(0, '#3b424b');
      g.addColorStop(1, '#6a7480');
      c.fillStyle = g;
      c.fillRect(3, 36, w - 6, 24);
      c.strokeStyle = '#1d2228';
      c.lineWidth = 2;
      c.strokeRect(3, 36, w - 6, 24);
      // Accent bar & UP arrow exiting tunnel
      c.fillStyle = accentCol;
      c.fillRect(6, 52, w - 12, 5);
      c.fillStyle = accentHi;
      c.beginPath();
      c.moveTo(32, 39);
      c.lineTo(42, 49);
      c.lineTo(22, 49);
      c.closePath();
      c.fill();
    });

    // Splitter (2x1 = 128x64, pointing North)
    alloc(`${prefix}_splitter`, 128, 64, (c, w, h) => {
      // Two underlying belt tracks
      for (const bx of [0, 64]) {
        c.fillStyle = '#474e57';
        c.fillRect(bx + 3, 0, 58, h);
        c.fillStyle = darkTrack;
        c.fillRect(bx + 8, 0, 48, h);
      }
      // Central mechanical bridge housing
      const g = c.createLinearGradient(0, 14, 0, 50);
      g.addColorStop(0, '#727c88');
      g.addColorStop(0.5, '#4c545e');
      g.addColorStop(1, '#31373f');
      c.fillStyle = g;
      c.fillRect(2, 16, w - 4, 32);
      c.strokeStyle = '#1a1e24';
      c.lineWidth = 2.5;
      c.strokeRect(2, 16, w - 4, 32);
      // Accent trim + double arrows
      c.fillStyle = accentCol;
      c.fillRect(6, 20, w - 12, 5);
      c.fillRect(6, 39, w - 12, 5);
      c.fillStyle = accentHi;
      for (const ax of [32, 96]) {
        c.beginPath();
        c.moveTo(ax, 24);
        c.lineTo(ax + 10, 36);
        c.lineTo(ax - 10, 36);
        c.closePath();
        c.fill();
      }
      // Center equalizer emblem
      c.fillStyle = '#252a30';
      c.fillRect(54, 24, 20, 16);
      c.fillStyle = accentHi;
      c.fillRect(57, 29, 14, 2);
      c.fillRect(57, 33, 14, 2);
    });
  }

  drawBeltSet('belt1', '#e0a82e', '#ffd966', '#23272d');
  drawBeltSet('belt2', '#d9483b', '#ff8577', '#262124');

  // --- 4. Inserters (Base + Articulated Arm + Claw, Yellow T1 & Blue Fast T2) ---
  function drawInserterSet(prefix, bodyCol, hiCol) {
    alloc(`${prefix}_base`, 64, 64, (c) => {
      // Square mounting plate
      c.fillStyle = '#2b3038';
      c.fillRect(14, 14, 36, 36);
      c.strokeStyle = '#14171c';
      c.lineWidth = 2;
      c.strokeRect(14, 14, 36, 36);
      // Pivot ring
      c.fillStyle = bodyCol;
      c.beginPath();
      c.arc(32, 32, 13, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = hiCol;
      c.beginPath();
      c.arc(32, 32, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1d2228';
      c.beginPath();
      c.arc(32, 32, 3.5, 0, Math.PI * 2);
      c.fill();
    });

    // Arm points UP (-Y) from center (32, 52) to claw at (32, 8)
    alloc(`${prefix}_arm`, 64, 64, (c) => {
      c.fillStyle = '#1a1e24';
      c.fillRect(27, 14, 10, 40);
      c.fillStyle = bodyCol;
      c.fillRect(28.5, 16, 7, 36);
      c.fillStyle = hiCol;
      c.fillRect(30.5, 18, 3, 30);
      // Claw prongs at top
      c.strokeStyle = '#d2dae2';
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(27, 18); c.lineTo(22, 10); c.lineTo(26, 5);
      c.moveTo(37, 18); c.lineTo(42, 10); c.lineTo(38, 5);
      c.stroke();
    });
  }

  drawInserterSet('ins1', '#d9a12b', '#ffdb70');
  drawInserterSet('ins2', '#2c84d4', '#70beff');

  // --- 5. Storage Chest (1x1) ---
  alloc('chest', 64, 64, (c) => {
    c.fillStyle = '#20242a';
    c.fillRect(6, 6, 52, 52);
    const g = c.createLinearGradient(8, 8, 8, 56);
    g.addColorStop(0, '#8d7352');
    g.addColorStop(1, '#5e4b34');
    c.fillStyle = g;
    c.fillRect(8, 8, 48, 48);
    // Steel corner brackets & latch
    c.fillStyle = '#48505a';
    c.fillRect(8, 8, 48, 7);
    c.fillRect(8, 49, 48, 7);
    c.fillRect(8, 28, 48, 5);
    c.fillStyle = '#d9b552';
    c.fillRect(27, 25, 10, 11);
    c.strokeStyle = '#181b20';
    c.lineWidth = 2;
    c.strokeRect(8, 8, 48, 48);
  });

  // --- 6. Electric Mining Drill (2x2 = 128x128, canonical output NORTH) ---
  alloc('miner', 128, 128, (c) => {
    // Heavy base chassis
    c.fillStyle = '#252a30';
    c.fillRect(6, 10, 116, 112);
    // Yellow hazard frame
    c.fillStyle = '#c99324';
    c.fillRect(10, 14, 108, 104);
    c.fillStyle = '#38404a';
    c.fillRect(18, 22, 92, 88);
    // Side trusses & vents
    c.fillStyle = '#535e6b';
    c.fillRect(12, 34, 12, 60);
    c.fillRect(104, 34, 12, 60);
    // Output chute at front-left (top-left, facing North!)
    c.fillStyle = '#4f5966';
    c.fillRect(14, 2, 36, 18);
    c.fillStyle = '#ffcf48';
    c.beginPath();
    c.moveTo(32, 3);
    c.lineTo(42, 15);
    c.lineTo(22, 15);
    c.closePath();
    c.fill();
    // Drill bay pit
    c.fillStyle = '#1a1e23';
    c.beginPath();
    c.arc(64, 66, 30, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6c7785';
    c.lineWidth = 4;
    c.stroke();
    // Outer border
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 10, 116, 112);
  });

  // Rotating drill head overlay
  alloc('miner_drill', 64, 64, (c) => {
    c.translate(32, 32);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#8b99a8';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(22, -7);
      c.lineTo(26, 2);
      c.lineTo(8, 8);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#d4dee8';
    c.beginPath();
    c.arc(0, 0, 8, 0, Math.PI * 2);
    c.fill();
  });

  // --- 7. Electric Furnace (2x2 = 128x128) ---
  alloc('furnace', 128, 128, (c) => {
    c.fillStyle = '#252a30';
    c.fillRect(6, 6, 116, 116);
    const g = c.createLinearGradient(0, 6, 0, 122);
    g.addColorStop(0, '#6a727d');
    g.addColorStop(1, '#3d444d');
    c.fillStyle = g;
    c.fillRect(10, 10, 108, 108);
    // Steel bands & chimney vents
    c.fillStyle = '#2a3038';
    c.fillRect(16, 16, 96, 20);
    c.fillStyle = '#1a1e24';
    c.fillRect(26, 20, 22, 12);
    c.fillRect(80, 20, 22, 12);
    // Heating chamber
    c.fillStyle = '#1c1816';
    c.fillRect(24, 46, 80, 56);
    c.strokeStyle = '#808b99';
    c.lineWidth = 4;
    c.strokeRect(24, 46, 80, 56);
    // Heating coils inside
    c.fillStyle = '#47332b';
    for (let cx = 34; cx <= 86; cx += 16) {
      c.fillRect(cx, 54, 8, 40);
    }
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 116, 116);
  });

  alloc('furnace_glow', 96, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,235,140,0.95)');
    g.addColorStop(0.5, 'rgba(255,120,30,0.75)');
    g.addColorStop(1, 'rgba(255,60,10,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

  // --- 8. Assembling Machine (3x3 = 192x192) ---
  alloc('assembler', 192, 192, (c) => {
    c.fillStyle = '#1f252c';
    c.fillRect(6, 6, 180, 180);
    const g = c.createLinearGradient(0, 10, 0, 182);
    g.addColorStop(0, '#4d6f91');
    g.addColorStop(1, '#2d455e');
    c.fillStyle = g;
    c.fillRect(12, 12, 168, 168);
    // Corner heavy bumpers
    c.fillStyle = '#2b333d';
    for (const [bx, by] of [[12, 12], [148, 12], [12, 148], [148, 148]]) {
      c.fillRect(bx, by, 32, 32);
      c.fillStyle = '#c99324';
      c.fillRect(bx + 6, by + 6, 20, 6);
      c.fillStyle = '#2b333d';
    }
    // Inner assembly bay
    c.fillStyle = '#222a33';
    c.fillRect(36, 36, 120, 120);
    c.strokeStyle = '#759ec4';
    c.lineWidth = 4;
    c.strokeRect(36, 36, 120, 120);
    // Metallic outer frame
    c.strokeStyle = '#14191f';
    c.lineWidth = 4;
    c.strokeRect(6, 6, 180, 180);
  });

  alloc('gear_spin', 64, 64, (c) => {
    c.translate(32, 32);
    c.fillStyle = '#8fa4ba';
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillRect(-5, -28, 10, 10);
    }
    c.beginPath();
    c.arc(0, 0, 21, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#33404e';
    c.beginPath();
    c.arc(0, 0, 9, 0, Math.PI * 2);
    c.fill();
  });

  // --- 9. Coal Generator (2x2 = 128x128) & Turbine (3x2 = 192x128) ---
  alloc('generator', 128, 128, (c) => {
    c.fillStyle = '#23282e';
    c.fillRect(6, 6, 116, 116);
    // Boiler tank
    const g = c.createLinearGradient(12, 12, 116, 12);
    g.addColorStop(0, '#5d6773');
    g.addColorStop(0.5, '#8692a1');
    g.addColorStop(1, '#434b54');
    c.fillStyle = g;
    c.fillRect(14, 16, 100, 56);
    // Copper dynamo coils
    c.fillStyle = '#b86332';
    c.fillRect(18, 80, 92, 32);
    c.fillStyle = '#e89658';
    for (let x = 24; x <= 96; x += 14) {
      c.fillRect(x, 83, 8, 26);
    }
    // Exhaust pipe
    c.fillStyle = '#2d333b';
    c.beginPath();
    c.arc(64, 44, 18, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#15181c';
    c.beginPath();
    c.arc(64, 44, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 116, 116);
  });

  alloc('turbine', 192, 128, (c) => {
    c.fillStyle = '#20262e';
    c.fillRect(6, 6, 180, 116);
    const g = c.createLinearGradient(0, 12, 0, 116);
    g.addColorStop(0, '#6e8499');
    g.addColorStop(0.5, '#465869');
    g.addColorStop(1, '#2b3642');
    c.fillStyle = g;
    c.fillRect(12, 14, 168, 100);
    // Twin copper generator rings
    c.fillStyle = '#cc7038';
    for (let x = 26; x <= 146; x += 30) {
      c.fillRect(x, 22, 18, 84);
      c.fillStyle = '#f2a463';
      c.fillRect(x + 4, 26, 6, 76);
      c.fillStyle = '#cc7038';
    }
    // Electric yellow lightning stripe
    c.fillStyle = '#f0c43c';
    c.fillRect(14, 58, 164, 12);
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 180, 116);
  });

  // --- 10. Power Pole (1x1) & Substation (2x2) & Landing Pod (2x2) ---
  alloc('pole', 64, 64, (c) => {
    // Concrete footing
    c.fillStyle = '#4e555e';
    c.fillRect(20, 20, 24, 24);
    // Wooden/steel crossbar
    c.fillStyle = '#8b6844';
    c.fillRect(10, 27, 44, 10);
    c.fillStyle = '#6c5033';
    c.fillRect(27, 10, 10, 44);
    // Ceramic insulators + copper tips
    for (const [ix, iy] of [[14, 32], [50, 32], [32, 14], [32, 50]]) {
      c.fillStyle = '#5bb8d4';
      c.beginPath();
      c.arc(ix, iy, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e89352';
      c.beginPath();
      c.arc(ix, iy, 2.5, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#d4dee8';
    c.beginPath();
    c.arc(32, 32, 6, 0, Math.PI * 2);
    c.fill();
  });

  alloc('substation', 128, 128, (c) => {
    c.fillStyle = '#272d36';
    c.fillRect(8, 8, 112, 112);
    c.fillStyle = '#4c5969';
    c.fillRect(16, 16, 96, 96);
    // Transformer coils
    for (const [cx, cy] of [[40, 40], [88, 40], [40, 88], [88, 88]]) {
      c.fillStyle = '#2d3742';
      c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4db8e8';
      c.beginPath(); c.arc(cx, cy, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f0a25a';
      c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fill();
    }
    // Center high-voltage pylon
    c.fillStyle = '#e0b83d';
    c.fillRect(54, 54, 20, 20);
    c.strokeStyle = '#14171c';
    c.lineWidth = 3;
    c.strokeRect(8, 8, 112, 112);
  });

  alloc('landing_pod', 128, 128, (c) => {
    // Solar wings
    c.fillStyle = '#1d3c63';
    c.fillRect(6, 22, 116, 84);
    c.strokeStyle = '#4888c8';
    c.lineWidth = 2;
    for (let x = 14; x < 120; x += 14) {
      c.beginPath(); c.moveTo(x, 22); c.lineTo(x, 106); c.stroke();
    }
    for (let y = 34; y < 106; y += 16) {
      c.beginPath(); c.moveTo(6, y); c.lineTo(122, y); c.stroke();
    }
    // White aerospace capsule core
    c.fillStyle = '#d4dce6';
    c.beginPath();
    c.arc(64, 64, 34, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#334050';
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = '#f0a22e';
    c.beginPath();
    c.arc(64, 64, 16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#38d9a9';
    c.beginPath();
    c.arc(64, 64, 7, 0, Math.PI * 2);
    c.fill();
  });

  // --- 11. Research Lab (3x3 = 192x192) ---
  alloc('lab', 192, 192, (c) => {
    c.fillStyle = '#20262e';
    c.fillRect(8, 8, 176, 176);
    c.fillStyle = '#475361';
    c.fillRect(16, 16, 160, 160);
    // Dome glass ring
    c.fillStyle = '#1e2c3d';
    c.beginPath();
    c.arc(96, 96, 66, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8fa4b8';
    c.lineWidth = 6;
    c.stroke();
    // Glowing inner dome
    const g = c.createRadialGradient(84, 84, 8, 96, 96, 60);
    g.addColorStop(0, '#99f0ff');
    g.addColorStop(0.5, '#2b8cc4');
    g.addColorStop(1, '#122840');
    c.fillStyle = g;
    c.beginPath();
    c.arc(96, 96, 56, 0, Math.PI * 2);
    c.fill();
    // Specular highlight
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.beginPath();
    c.ellipse(76, 72, 22, 12, -0.6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#14171c';
    c.lineWidth = 4;
    c.strokeRect(8, 8, 176, 176);
  });

  // --- 12. Rocket Silo (5x5 = 256x256) + Rocket Sprite ---
  alloc('silo', 256, 256, (c) => {
    // Concrete pad
    c.fillStyle = '#363d45';
    c.fillRect(4, 4, 248, 248);
    // Yellow/black hazard border
    c.save();
    c.strokeStyle = '#d9a426';
    c.lineWidth = 10;
    c.strokeRect(12, 12, 232, 232);
    c.strokeStyle = '#1b1f24';
    c.lineWidth = 10;
    c.setLineDash([16, 16]);
    c.strokeRect(12, 12, 232, 232);
    c.restore();

    // Inner blast pit
    c.fillStyle = '#11151a';
    c.fillRect(42, 42, 172, 172);
    c.strokeStyle = '#6c7988';
    c.lineWidth = 6;
    c.strokeRect(42, 42, 172, 172);

    // Gantry arms
    c.fillStyle = '#c84b36';
    c.fillRect(28, 110, 26, 36);
    c.fillRect(202, 110, 26, 36);
    c.fillStyle = '#5c6875';
    c.fillRect(108, 28, 40, 20);
    c.fillRect(108, 208, 40, 20);

    // Exhaust trenches
    c.fillStyle = '#1c2229';
    c.fillRect(54, 108, 148, 40);
    c.fillRect(108, 54, 40, 148);
  });

  alloc('rocket', 128, 192, (c) => {
    // Fins
    c.fillStyle = '#d9483b';
    c.beginPath();
    c.moveTo(42, 134); c.lineTo(14, 178); c.lineTo(42, 166); c.closePath();
    c.moveTo(86, 134); c.lineTo(114, 178); c.lineTo(86, 166); c.closePath();
    c.fill();
    // Main fuselage
    const g = c.createLinearGradient(38, 0, 90, 0);
    g.addColorStop(0, '#c0cad4');
    g.addColorStop(0.45, '#f6f9fc');
    g.addColorStop(1, '#8593a3');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(64, 12);
    c.quadraticCurveTo(92, 48, 88, 164);
    c.lineTo(40, 164);
    c.quadraticCurveTo(36, 48, 64, 12);
    c.closePath();
    c.fill();
    c.strokeStyle = '#252d36';
    c.lineWidth = 3;
    c.stroke();
    // Red nose cone & stripe
    c.fillStyle = '#d9483b';
    c.beginPath();
    c.moveTo(64, 12);
    c.quadraticCurveTo(78, 30, 82, 48);
    c.lineTo(46, 48);
    c.quadraticCurveTo(50, 30, 64, 12);
    c.closePath();
    c.fill();
    c.fillRect(42, 118, 44, 12);
    // Viewport window
    c.fillStyle = '#2a4d6e';
    c.beginPath(); c.arc(64, 82, 13, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6ad4ff';
    c.beginPath(); c.arc(64, 82, 9, 0, Math.PI * 2); c.fill();
    // Thruster nozzle
    c.fillStyle = '#333b45';
    c.fillRect(48, 164, 32, 16);
  });

  // --- 13. All 17 Item Icons (48x48 each, super clear & unmistakable even zoomed out!) ---
  function drawItemIcon(c, itemId) {
    // Drop shadow for legibility on dark belts
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath(); c.arc(24, 26, 17, 0, Math.PI * 2); c.fill();

    switch (itemId) {
      case ITEM_IRON_ORE:
        c.fillStyle = '#5c85a8';
        c.beginPath(); c.moveTo(10, 28); c.lineTo(18, 11); c.lineTo(34, 14); c.lineTo(39, 30); c.lineTo(24, 38); c.closePath(); c.fill();
        c.fillStyle = '#9ec7e8';
        c.beginPath(); c.moveTo(16, 22); c.lineTo(20, 14); c.lineTo(31, 17); c.lineTo(27, 25); c.closePath(); c.fill();
        break;
      case ITEM_COPPER_ORE:
        c.fillStyle = '#c86026';
        c.beginPath(); c.moveTo(11, 29); c.lineTo(17, 12); c.lineTo(35, 13); c.lineTo(38, 29); c.lineTo(23, 38); c.closePath(); c.fill();
        c.fillStyle = '#ffaa64';
        c.beginPath(); c.moveTo(17, 23); c.lineTo(21, 15); c.lineTo(32, 17); c.lineTo(28, 26); c.closePath(); c.fill();
        break;
      case ITEM_COAL:
        c.fillStyle = '#1c1f24';
        c.beginPath(); c.moveTo(10, 28); c.lineTo(16, 12); c.lineTo(33, 12); c.lineTo(39, 27); c.lineTo(29, 38); c.lineTo(14, 36); c.closePath(); c.fill();
        c.strokeStyle = '#545d6b'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#404752';
        c.fillRect(18, 17, 10, 7);
        break;
      case ITEM_STONE:
        c.fillStyle = '#a89675';
        c.beginPath(); c.ellipse(24, 25, 15, 12, -0.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#d9ccb2';
        c.beginPath(); c.ellipse(21, 21, 8, 5, -0.2, 0, Math.PI * 2); c.fill();
        break;
      case ITEM_IRON_PLATE:
        c.fillStyle = '#9aa8b8';
        c.fillRect(9, 13, 30, 22);
        c.fillStyle = '#d6e1ec';
        c.fillRect(11, 15, 26, 8);
        c.strokeStyle = '#4a5562'; c.lineWidth = 2; c.strokeRect(9, 13, 30, 22);
        break;
      case ITEM_COPPER_PLATE:
        c.fillStyle = '#d9763c';
        c.fillRect(9, 13, 30, 22);
        c.fillStyle = '#ffb37b';
        c.fillRect(11, 15, 26, 8);
        c.strokeStyle = '#753917'; c.lineWidth = 2; c.strokeRect(9, 13, 30, 22);
        break;
      case ITEM_STONE_BRICK:
        c.fillStyle = '#c4b190';
        c.fillRect(8, 15, 32, 18);
        c.strokeStyle = '#6e624d'; c.lineWidth = 2; c.strokeRect(8, 15, 32, 18);
        c.beginPath(); c.moveTo(8, 24); c.lineTo(40, 24); c.moveTo(24, 15); c.lineTo(24, 24); c.stroke();
        break;
      case ITEM_STEEL_PLATE:
        c.fillStyle = '#5a6878';
        c.fillRect(8, 11, 32, 26);
        c.fillStyle = '#8b9cad';
        c.fillRect(11, 14, 26, 6);
        c.fillRect(11, 24, 26, 6);
        c.strokeStyle = '#262e38'; c.lineWidth = 2; c.strokeRect(8, 11, 32, 26);
        break;
      case ITEM_IRON_GEAR:
        c.save();
        c.translate(24, 24);
        c.fillStyle = '#b4c2d1';
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          c.fillRect(-3.5, -17, 7, 7);
        }
        c.beginPath(); c.arc(0, 0, 12.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#333b45';
        c.beginPath(); c.arc(0, 0, 5.5, 0, Math.PI * 2); c.fill();
        c.restore();
        break;
      case ITEM_COPPER_WIRE:
        c.strokeStyle = '#f09446';
        c.lineWidth = 4;
        c.beginPath(); c.arc(21, 24, 11, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#ffbe7d';
        c.lineWidth = 3;
        c.beginPath(); c.arc(27, 24, 10, 0, Math.PI * 2); c.stroke();
        break;
      case ITEM_CIRCUIT:
        c.fillStyle = '#249449';
        c.fillRect(9, 10, 30, 28);
        c.strokeStyle = '#135429'; c.lineWidth = 2; c.strokeRect(9, 10, 30, 28);
        c.fillStyle = '#f2be42';
        c.fillRect(13, 14, 22, 4);
        c.fillRect(13, 22, 10, 10);
        c.fillStyle = '#242a30';
        c.fillRect(26, 22, 9, 10);
        break;
      case ITEM_RED_SCIENCE:
        // Flask
        c.fillStyle = '#d4e2f0';
        c.fillRect(20, 7, 8, 9);
        c.fillStyle = '#f03e52';
        c.beginPath(); c.arc(24, 28, 13, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ffd1d6'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.arc(19, 24, 4, 0, Math.PI * 2); c.fill();
        break;
      case ITEM_GREEN_SCIENCE:
        c.fillStyle = '#d4e2f0';
        c.fillRect(20, 7, 8, 9);
        c.fillStyle = '#2ed16f';
        c.beginPath(); c.arc(24, 28, 13, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#c8ffd9'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.arc(19, 24, 4, 0, Math.PI * 2); c.fill();
        break;
      case ITEM_ENGINE:
        c.fillStyle = '#b88635';
        c.fillRect(10, 12, 28, 24);
        c.fillStyle = '#e8c166';
        c.fillRect(14, 16, 8, 16);
        c.fillRect(26, 16, 8, 16);
        c.fillStyle = '#4a5562';
        c.fillRect(18, 9, 12, 6);
        c.strokeStyle = '#332510'; c.lineWidth = 2; c.strokeRect(10, 12, 28, 24);
        break;
      case ITEM_ADV_CIRCUIT:
        c.fillStyle = '#cf3452';
        c.fillRect(9, 10, 30, 28);
        c.strokeStyle = '#6b1426'; c.lineWidth = 2; c.strokeRect(9, 10, 30, 28);
        c.fillStyle = '#4ad4ff';
        c.fillRect(13, 14, 10, 10);
        c.fillStyle = '#ffd24d';
        c.fillRect(26, 14, 9, 20);
        c.fillRect(13, 28, 10, 5);
        break;
      case ITEM_ROCKET_FUEL:
        c.fillStyle = '#e0a922';
        c.fillRect(11, 10, 26, 28);
        c.fillStyle = '#fff099';
        c.fillRect(15, 16, 18, 16);
        c.fillStyle = '#d9483b';
        c.beginPath(); c.moveTo(24, 17); c.lineTo(30, 28); c.lineTo(18, 28); c.closePath(); c.fill();
        c.strokeStyle = '#5c4108'; c.lineWidth = 2; c.strokeRect(11, 10, 26, 28);
        break;
      case ITEM_ROCKET_PART:
        c.fillStyle = '#e8eef5';
        c.beginPath(); c.moveTo(24, 8); c.lineTo(36, 36); c.lineTo(12, 36); c.closePath(); c.fill();
        c.fillStyle = '#e0483b';
        c.fillRect(16, 25, 16, 6);
        break;
    }
  }

  for (let id = 1; id <= 17; id++) {
    alloc(`item_${id}`, 48, 48, (c) => drawItemIcon(c, id));
  }

  // --- 14. Status Icons (for "왜 멈췄지?" diagnosis on machines) ---
  alloc('status_power', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffbe2e';
    c.beginPath();
    c.moveTo(27, 7); c.lineTo(14, 26); c.lineTo(23, 26); c.lineTo(20, 41); c.lineTo(34, 21); c.lineTo(25, 21);
    c.closePath();
    c.fill();
  });

  alloc('status_input', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ff5959';
    c.lineWidth = 4;
    c.strokeRect(14, 14, 20, 20);
    c.fillStyle = '#ff5959';
    c.fillRect(22, 18, 4, 8);
    c.fillRect(22, 28, 4, 4);
  });

  alloc('status_output', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d96bff';
    c.beginPath();
    c.moveTo(24, 10); c.lineTo(36, 24); c.lineTo(29, 24); c.lineTo(29, 36); c.lineTo(19, 36); c.lineTo(19, 24); c.lineTo(12, 24);
    c.closePath();
    c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(12, 10); c.lineTo(36, 10); c.stroke();
  });

  alloc('status_question', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5eb0ff';
    c.font = 'bold 28px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', 24, 26);
  });

  alloc('status_fuel', 48, 48, (c) => {
    c.fillStyle = 'rgba(20,20,25,0.75)';
    c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff6b35';
    c.beginPath();
    c.moveTo(24, 9);
    c.quadraticCurveTo(36, 22, 33, 32);
    c.quadraticCurveTo(24, 41, 15, 32);
    c.quadraticCurveTo(12, 22, 24, 9);
    c.fill();
  });

  // Helper to extract crisp data URL of any sprite for HTML toolbar/inspector icons
  const iconCache = new Map();
  function getIconDataURL(spriteName) {
    if (iconCache.has(spriteName)) return iconCache.get(spriteName);
    const sp = sprites[spriteName];
    if (!sp) return '';
    const tmp = document.createElement('canvas');
    tmp.width = 40;
    tmp.height = 40;
    const tctx = tmp.getContext('2d');
    const scale = Math.min(36 / sp.w, 36 / sp.h);
    const dw = sp.w * scale;
    const dh = sp.h * scale;
    tctx.drawImage(canvas, sp.x, sp.y, sp.w, sp.h, (40 - dw) / 2, (40 - dh) / 2, dw, dh);
    const url = tmp.toDataURL();
    iconCache.set(spriteName, url);
    return url;
  }

  return { canvas, sprites, getIconDataURL };
}
