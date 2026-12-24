// Layer 3 (Rainy Night Apartment Window, L=2.65),
// Layer 4 (Rainy Apartment Tower & Street, L=3.95),
// Layer 5 (Rainy Night City Skyline, L=5.55)
// Every building, window, street, and raindrop is deterministically periodic over 90s!
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;
  const G = OZ.GEOM;

  // Exact architectural grid parameters matching L3 -> L4 seamlessly
  const BAY_W_L4 = 0.068;
  const FLOOR_H_L4 = 0.053;
  const WIN_W_L4 = G.WIN_HALF_W * 2 * OZ.RATIO.L3_IN_L4; // ~0.03408
  const WIN_H_L4 = G.WIN_HALF_H * 2 * OZ.RATIO.L3_IN_L4; // ~0.02506

  // Pre-seed raindrops sliding on the apartment window glass (L3)
  const GLASS_DROPS = (function () {
    const rng = M.mulberry32(30319);
    const arr = [];
    for (let i = 0; i < 65; i++) {
      arr.push({
        x: (rng() - 0.5) * G.WIN_HALF_W * 1.92,
        yOff: rng(),
        r: 0.0045 + rng() * 0.009,
        cycles: 4 + Math.floor(rng() * 6), // integer cycles per 90s
        streak: rng() > 0.45 ? 0.035 + rng() * 0.09 : 0,
        wobble: rng() * M.TAU,
      });
    }
    return arr;
  })();

  // Pre-seed falling slanted rain streaks (used across L3/L4)
  const FALLING_RAIN = (function () {
    const rng = M.mulberry32(44091);
    const arr = [];
    for (let i = 0; i < 110; i++) {
      arr.push({
        x: (rng() - 0.5) * 2.6,
        yOff: rng(),
        len: 0.055 + rng() * 0.095,
        cycles: 18 + Math.floor(rng() * 14),
        alpha: 0.14 + rng() * 0.24,
      });
    }
    return arr;
  })();

  // Pre-seed neighboring apartment rooms for Layer 4 hero tower (11 cols x 22 floors centered at (0,0))
  const TOWER_WINDOWS = (function () {
    const rng = M.mulberry32(41411);
    const list = [];
    const cols = 5; // -5..+5 -> 11 bays
    const floorsUp = 10;
    const floorsDn = 11;
    const warmPalette = ['#ffbe68', '#ffad52', '#ffd38c', '#ffe2ab'];
    const coolPalette = ['#6cc8ff', '#8be0ff', '#a8b8ff', '#ff8cb8'];

    for (let fy = -floorsUp; fy <= floorsDn; fy++) {
      for (let fx = -cols; fx <= cols; fx++) {
        if (fx === 0 && fy === 0) continue; // Developer's live window sits here!
        const litProb = rng();
        const isDynamic = rng() > 0.42; // 58% of windows actively turn ON/OFF!
        const baseLit = litProb > 0.38 ? 1 : 0;
        const isCool = rng() > 0.72;
        const col = isCool
          ? coolPalette[Math.floor(rng() * coolPalette.length)]
          : warmPalette[Math.floor(rng() * warmPalette.length)];
        list.push({
          fx,
          fy,
          x: fx * BAY_W_L4,
          y: fy * FLOOR_H_L4,
          col,
          isDynamic,
          baseLit,
          cycles: 2 + Math.floor(rng() * 5), // 2..6 ON/OFF cycles per 90s -> visible changes during city/apt dwell!
          phase: rng() * M.TAU,
          thresh: -0.25 + rng() * 0.65,
          curtain: rng() > 0.52,
          hasAC: rng() > 0.35,
          silhouette: Math.floor(rng() * 4), // 0: none, 1: bookshelf, 2: lamp, 3: plant
        });
      }
    }
    return list;
  })();

  // Pre-seed flanking neighborhood buildings in Layer 4
  const L4_FLANK_TOWERS = (function () {
    const rng = M.mulberry32(49903);
    const defs = [
      { x: -0.84, y: -0.45, w: 0.40, h: 1.25, col: '#13192c', rows: 18, cols: 5 },
      { x: -1.32, y: -0.20, w: 0.44, h: 1.05, col: '#0f1426', rows: 14, cols: 5 },
      { x: 0.46,  y: -0.52, w: 0.42, h: 1.32, col: '#141b30', rows: 19, cols: 5 },
      { x: 0.94,  y: -0.26, w: 0.46, h: 1.08, col: '#101628', rows: 15, cols: 6 },
    ];
    for (const d of defs) {
      d.wins = [];
      for (let r = 0; r < d.rows; r++) {
        for (let c = 0; c < d.cols; c++) {
          if (rng() > 0.25) {
            d.wins.push({
              r,
              c,
              col: rng() > 0.74 ? '#75d5ff' : rng() > 0.90 ? '#ff82b8' : '#ffc26e',
              dynamic: rng() > 0.4,
              cycles: 2 + Math.floor(rng() * 5),
              phase: rng() * M.TAU,
              thresh: -0.15 + rng() * 0.65,
              baseLit: rng() > 0.45 ? 1 : 0,
            });
          }
        }
      }
    }
    return defs;
  })();

  // Pre-seed Layer 5 (Rainy Night City) sprawling steep-oblique metropolis!
  // Includes: curved river, glowing avenues, hundreds of high-rise blocks with switching windows,
  // neon districts, elevated commuter bridge & moving traffic streams!
  const CITY_DATA = (function () {
    const rng = M.mulberry32(55217);
    const blocks = [];

    // Generate dense city skyscraper blocks around (0,0), leaving exact plot at (0,0) for our L4 hero tower!
    // Grid covers [-2.6, +2.6] x [-2.2, +2.2] so it merges organically into L6 regional coastline!
    const gridN = 20;
    for (let gy = -gridN; gy <= gridN; gy++) {
      for (let gx = -gridN; gx <= gridN; gx++) {
        const bx = gx * 0.115 + (rng() - 0.5) * 0.025;
        const by = gy * 0.095 + (rng() - 0.5) * 0.022;
        const dist = Math.hypot(bx, by);

        // Leave central downtown hero plaza + flanking towers clear right around (0,0)
        // L4 hero tower + flanking buildings span roughly [-0.036, +0.036] x [-0.024, +0.028] in L5 units!
        if (Math.abs(bx) < 0.088 && Math.abs(by) < 0.088) continue;

        // Curved dark river sweeping across lower-right quadrant!
        const riverCenterY = 0.46 + 0.24 * Math.sin(bx * 1.45 - 0.4) - bx * 0.22;
        if (Math.abs(by - riverCenterY) < 0.145) continue;

        // Coastal harbor open water on far lower-right & right edge
        if (bx > 1.35 + 0.35 * Math.sin(by * 2.1)) continue;

        // Density naturally tapers into suburban light clusters far out
        if (dist > 1.75 && rng() > 0.32) continue;
        if (dist > 2.35 && rng() > 0.18) continue;

        // Downtown density peaks near center
        const urbanFactor = Math.max(0.15, 1 - dist / 1.85);
        const bw = (0.040 + rng() * 0.048) * (0.7 + 0.5 * urbanFactor);
        const bh = (0.036 + rng() * 0.068) * (0.45 + 1.15 * urbanFactor);

        // Assign district color mood (warm residential amber, downtown cyan-gold, neon magenta pockets)
        let accent = '#ffbe68';
        if (dist < 0.55 && rng() > 0.58) accent = '#6cd6ff';
        else if (dist < 0.85 && rng() > 0.84) accent = '#ff6fa8';
        else if (rng() > 0.78) accent = '#ffd994';

        // Generate 3..10 crisp window lights per building that toggle ON/OFF!
        const winCount = dist < 0.75 ? 6 + Math.floor(rng() * 7) : 2 + Math.floor(rng() * 4);
        const wins = [];
        for (let k = 0; k < winCount; k++) {
          wins.push({
            rx: 0.14 + rng() * 0.72,
            ry: 0.14 + rng() * 0.72,
            col: rng() > 0.75 ? accent : (rng() > 0.35 ? '#ffc46e' : '#80dcff'),
            cycles: 3 + Math.floor(rng() * 6), // 3..8 blinks per 90s -> clearly visible turning on/off in city view!
            phase: rng() * M.TAU,
            thresh: -0.2 + rng() * 0.7,
            dynamic: rng() > 0.28, // 72% dynamically switch on/off!
            baseLit: rng() > 0.35 ? 1 : 0,
          });
        }

        blocks.push({
          x: bx,
          y: by,
          w: bw,
          h: bh,
          roofTone: 14 + Math.floor(rng() * 14),
          facadeTone: 18 + Math.floor(rng() * 16),
          hasBeacon: dist < 0.8 && bh > 0.078 && rng() > 0.5,
          neonStrip: dist < 0.75 && rng() > 0.72 ? accent : null,
          wins,
        });
      }
    }
    // Sort back-to-front by Y for crisp oblique overlap
    blocks.sort((a, b) => a.y - b.y);

    // Major glowing arterial avenues with animated headlight/taillight cars!
    const roads = [
      { x0: -2.2, y0: -0.055, x1: 1.4, y1: -0.055, dir: 1, count: 18 },
      { x0: -2.2, y0: 0.145,  x1: 1.4, y1: 0.145,  dir: -1, count: 16 },
      { x0: -2.2, y0: -0.34,  x1: 1.3, y1: -0.34,  dir: 1, count: 14 },
      { x0: -0.06, y0: -1.9,  x1: -0.06, y1: 1.6,  dir: 1, count: 18 },
      { x0: 0.28,  y0: -1.9,  x1: 0.28,  y1: 1.5,  dir: -1, count: 15 },
      { x0: -0.46, y0: -1.8,  x1: -0.46, y1: 1.6,  dir: 1, count: 14 },
      { x0: 0.72,  y0: -1.6,  x1: 0.72,  y1: 1.3,  dir: -1, count: 12 },
    ];
    for (const rd of roads) {
      rd.cars = [];
      for (let i = 0; i < rd.count; i++) {
        rd.cars.push({
          off: rng(),
          cycles: 4 + Math.floor(rng() * 4),
          lane: rng() > 0.5 ? 1 : -1,
        });
      }
    }

    return { blocks, roads };
  })();

  // Helper: smooth filament-warm window ON/OFF brightness in [0, 1]
  function windowBrightness(win, t) {
    if (!win.dynamic && !win.isDynamic) return win.baseLit ? 0.92 : 0.0;
    const wave = M.pSin(t, win.cycles, win.phase);
    return M.smoothstep(win.thresh - 0.14, win.thresh + 0.14, wave);
  }

  // Exact screen rect of Layer 3's apartment window opening (used by renderer.js to clip Layer 2!)
  function getWindowOpeningRect(u, w, h) {
    const R = Math.min(w, h) * 0.5;
    const dL3 = M.wrapSigned(OZ.L.window - u, OZ.U_TOTAL);
    if (dL3 > 2.2 || dL3 < -2.6) return null;
    const s = R * Math.pow(10, dL3);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const hw = G.WIN_HALF_W * s;
    const hh = G.WIN_HALF_H * s;
    return {
      x: cx - hw,
      y: cy - hh,
      w: hw * 2,
      h: hh * 2,
      scale: s,
    };
  }

  // --- LAYER 3 (BASE): Concrete exterior frame & recess surrounding the window opening ---
  // Drawn BEFORE clipped Layer 2 (Desk/Room) so Layer 2 sits cleanly inside the window cutout!
  function drawWindowWall(ctx, w, h, u, t) {
    const rect = getWindowOpeningRect(u, w, h);
    if (!rect) return;
    const { x, y, w: ww, h: wh, scale: s } = rect;
    // If window opening completely covers the viewport, exterior frame is off-screen!
    if (x <= -4 && y <= -4 && x + ww >= w + 4 && y + wh >= h + 4) return;
    if (ww < 1.5) return;

    const frameT = 0.032 * s;
    ctx.save();
    // Outer wet concrete recess surround matching Layer 4 apartment tower wall seamlessly
    const bayW = BAY_W_L4 / OZ.RATIO.L3_IN_L4 * s;
    const floorH = FLOOR_H_L4 / OZ.RATIO.L3_IN_L4 * s;
    const bx = w * 0.5 - bayW * 0.5;
    const by = h * 0.5 - floorH * 0.5;

    // Draw concrete bay around our window (using evenodd path so window cutout stays open!)
    ctx.beginPath();
    ctx.rect(bx, by, bayW, floorH);
    ctx.rect(x, y, ww, wh);
    ctx.fillStyle = '#192136';
    ctx.fill('evenodd');

    // Subtle rain-damp concrete horizontal groove & warm spill from our room onto the concrete recess
    const spill = ctx.createRadialGradient(w * 0.5, h * 0.5, ww * 0.35, w * 0.5, h * 0.5, Math.max(ww, wh) * 0.95);
    spill.addColorStop(0, 'rgba(255, 188, 102, 0.28)');
    spill.addColorStop(0.55, 'rgba(255, 155, 72, 0.09)');
    spill.addColorStop(1, 'rgba(20, 28, 48, 0)');
    ctx.beginPath();
    ctx.rect(bx, by, bayW, floorH);
    ctx.rect(x, y, ww, wh);
    ctx.fillStyle = spill;
    ctx.fill('evenodd');

    // Deep dark window frame casing border
    ctx.strokeStyle = '#0d111d';
    ctx.lineWidth = Math.max(1.0, frameT);
    ctx.strokeRect(x - frameT * 0.5, y - frameT * 0.5, ww + frameT, wh + frameT);

    // Wet concrete windowsill ledge beneath window
    if (s > 18) {
      const sillH = 0.044 * s;
      ctx.fillStyle = '#25304a';
      ctx.fillRect(x - frameT * 1.4, y + wh + frameT * 0.3, ww + frameT * 2.8, sillH);
      // Wet specular highlight along top lip of sill
      ctx.fillStyle = 'rgba(170, 215, 255, 0.25)';
      ctx.fillRect(x - frameT * 1.3, y + wh + frameT * 0.3, ww + frameT * 2.6, Math.max(1, 0.007 * s));
      // Small weathered flower box / terracotta pot on right windowsill corner
      const px = x + ww - 0.08 * s;
      const py = y + wh + frameT * 0.3;
      ctx.fillStyle = '#5c3128';
      ctx.fillRect(px - 0.045 * s, py - 0.055 * s, 0.09 * s, 0.055 * s);
      ctx.fillStyle = '#244d3c';
      ctx.beginPath();
      ctx.arc(px - 0.015 * s, py - 0.068 * s, 0.032 * s, 0, M.TAU);
      ctx.arc(px + 0.02 * s, py - 0.062 * s, 0.026 * s, 0, M.TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- LAYER 3 (OVERLAY): Window glass sheen, mullions, raindrops & sliding water rivulets ---
  // Drawn AFTER clipped Layer 2 so the camera literally pulls backwards THROUGH the wet glass pane!
  function drawWindowGlassOverlay(ctx, w, h, u, t) {
    const rect = getWindowOpeningRect(u, w, h);
    if (!rect) return;
    const { x, y, w: ww, h: wh, scale: s } = rect;
    const dL3 = M.wrapSigned(OZ.L.window - u, OZ.U_TOTAL);
    // Raindrops on glass only appear naturally as the camera approaches/passes through the glass plane!
    if (dL3 > 0.72 || dL3 < -1.9) return;
    if (ww < 4) return;

    // Physical optical proximity: invisible when still deep inside the room behind the glass (u < 2.05),
    // cleanly crisp as we pull right outside the glass pane!
    const glassVis = M.smoothstep(2.00, 2.38, u) * (1 - M.smoothstep(4.0, 4.5, u));
    if (glassVis < 0.01) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, ww, wh);
    ctx.clip();

    // Subtle cool nocturnal glass reflection diagonal
    const rGrad = ctx.createLinearGradient(x, y, x + ww, y + wh);
    rGrad.addColorStop(0, `rgba(115, 175, 240, ${(0.11 * glassVis).toFixed(3)})`);
    rGrad.addColorStop(0.42, `rgba(90, 145, 220, ${(0.03 * glassVis).toFixed(3)})`);
    rGrad.addColorStop(0.50, 'rgba(20, 35, 65, 0)');
    rGrad.addColorStop(1, `rgba(255, 195, 120, ${(0.05 * glassVis).toFixed(3)})`);
    ctx.fillStyle = rGrad;
    ctx.fillRect(x, y, ww, wh);

    // Sleek dark window sash mullion offset slightly right of center (so monitor at (0,0) stays unobstructed!)
    const mulX = x + ww * 0.64;
    const mulW = Math.max(1.2, 0.016 * s);
    ctx.fillStyle = `rgba(16, 20, 32, ${(0.92 * glassVis).toFixed(3)})`;
    ctx.fillRect(mulX - mulW * 0.5, y, mulW, wh);
    // Thin horizontal transom bar near top of window
    const transY = y + wh * 0.20;
    ctx.fillRect(x, transY - mulW * 0.4, ww, mulW * 0.8);

    // Glistening raindrops & sliding periodic rivulets on the glass!
    if (s > 24) {
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let i = 0; i < GLASS_DROPS.length; i++) {
        const d = GLASS_DROPS[i];
        const cyc = M.pCycle(t, d.cycles, d.yOff);
        const dy = (cyc - 0.5) * G.WIN_HALF_H * 2.15;
        const dx = d.x + Math.sin(cyc * M.TAU * 2 + d.wobble) * 0.004;
        const gx = cx + dx * s;
        const gy = cy + dy * s;
        const gr = Math.max(0.8, d.r * s);

        // Water rivulet trail above sliding droplet
        if (d.streak > 0) {
          ctx.strokeStyle = `rgba(175, 218, 255, ${(0.24 * glassVis).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.6, gr * 0.45);
          ctx.beginPath();
          ctx.moveTo(gx, gy - d.streak * s);
          ctx.lineTo(gx, gy);
          ctx.stroke();
        }

        // Droplet bead catching warm room + cool neon specular highlight
        ctx.fillStyle = `rgba(190, 228, 255, ${(0.42 * glassVis).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, gr * 0.72, gr * 1.12, 0, 0, M.TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 245, 220, ${(0.65 * glassVis).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(gx - gr * 0.22, gy - gr * 0.35, gr * 0.28, 0, M.TAU);
        ctx.fill();
      }
    }

    // Exterior metal balcony guardrail bars across lower 18% of window view
    if (s > 16) {
      const railTop = y + wh * 0.84;
      ctx.fillStyle = `rgba(12, 16, 28, ${(0.9 * glassVis).toFixed(3)})`;
      ctx.fillRect(x, railTop, ww, Math.max(1.2, 0.015 * s));
      const postStep = 0.075 * s;
      for (let px = x + postStep * 0.5; px < x + ww; px += postStep) {
        ctx.fillRect(px, railTop, Math.max(0.8, 0.006 * s), y + wh - railTop);
      }
    }

    ctx.restore();
  }

  // --- LAYER 4: Rainy Night Apartment Tower & Street Block (L = 3.95) ---
  function drawApartmentTower(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL4 = M.wrapSigned(OZ.L.apartment - u, OZ.U_TOTAL);
    // Visible from u ~ 2.25 (just outside our window!) to u ~ 6.6 (tiny downtown tower inside city!)
    if (dL4 > 1.75 || dL4 < -2.75) return;
    const s = R * Math.pow(10, dL4);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Skip if developer's single window bay completely fills the viewport
    const devW = WIN_W_L4 * s;
    const devH = WIN_H_L4 * s;
    if (devW > w * 1.15 && devH > h * 1.15) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // 1. Flanking neighborhood apartment towers (giving rich canyon depth before L5 city takes over!)
    for (let i = 0; i < L4_FLANK_TOWERS.length; i++) {
      const b = L4_FLANK_TOWERS[i];
      ctx.fillStyle = b.col;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(72, 95, 138, 0.22)';
      ctx.lineWidth = 0.004;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      const cw = b.w / (b.cols + 1);
      const rh = (b.h * 0.86) / (b.rows + 1);
      for (let k = 0; k < b.wins.length; k++) {
        const wn = b.wins[k];
        const br = windowBrightness(wn, t);
        if (br < 0.04) continue;
        const wx = b.x + (wn.c + 0.5) * cw + cw * 0.12;
        const wy = b.y + (wn.r + 0.6) * rh;
        ctx.fillStyle = wn.col;
        ctx.globalAlpha = br * 0.78;
        ctx.fillRect(wx, wy, cw * 0.56, rh * 0.52);
      }
      ctx.globalAlpha = 1;
    }

    // 2. HERO 22-STORY APARTMENT TOWER (centered around our developer's window at (0,0)!)
    const towerW = 11.4 * BAY_W_L4; // ~0.775
    const towerTop = -10.8 * FLOOR_H_L4; // ~-0.572
    const towerBot = 12.1 * FLOOR_H_L4;  // ~+0.641
    const towerH = towerBot - towerTop;
    const towerX = -towerW * 0.5;

    // Tower drop shadow against rainy canyon
    ctx.fillStyle = 'rgba(5, 8, 18, 0.58)';
    ctx.fillRect(towerX + 0.025, towerTop + 0.015, towerW + 0.03, towerH + 0.04);

    // Tower wet concrete facade (leaving an exact cutout at (0,0) for our developer's live room!)
    const facGrad = ctx.createLinearGradient(towerX, towerTop, towerX + towerW, towerBot);
    facGrad.addColorStop(0, '#171f33');
    facGrad.addColorStop(0.5, '#1d273f');
    facGrad.addColorStop(1, '#13192b');
    ctx.fillStyle = facGrad;
    ctx.beginPath();
    ctx.rect(towerX, towerTop, towerW, towerH);
    ctx.rect(-WIN_W_L4 * 0.5, -WIN_H_L4 * 0.5, WIN_W_L4, WIN_H_L4);
    ctx.fill('evenodd');

    // Architectural concrete floor ledges & vertical structural pilasters
    ctx.fillStyle = 'rgba(9, 13, 24, 0.55)';
    for (let fy = -10; fy <= 11; fy++) {
      ctx.fillRect(towerX, fy * FLOOR_H_L4 + FLOOR_H_L4 * 0.44, towerW, 0.0055);
    }
    ctx.fillStyle = 'rgba(95, 122, 168, 0.14)';
    for (let fx = -5; fx <= 5; fx++) {
      ctx.fillRect(fx * BAY_W_L4 - BAY_W_L4 * 0.5, towerTop, 0.004, towerH);
    }

    // Rooftop details: penthouse stairwell, water tank, blinking red aviation warning beacons!
    ctx.fillStyle = '#121828';
    ctx.fillRect(towerX - 0.012, towerTop - 0.022, towerW + 0.024, 0.026);
    ctx.fillStyle = '#1d263d';
    ctx.fillRect(-0.18, towerTop - 0.082, 0.22, 0.062); // stairwell housing
    ctx.fillRect(0.10, towerTop - 0.072, 0.12, 0.052);  // water tank
    // Tall rooftop antenna mast + blinking red beacon (periodic!)
    ctx.strokeStyle = '#53658a';
    ctx.lineWidth = 0.004;
    ctx.beginPath();
    ctx.moveTo(0.26, towerTop - 0.02);
    ctx.lineTo(0.26, towerTop - 0.15);
    ctx.stroke();
    const beacon = 0.25 + 0.75 * Math.max(0, M.pSin(t, 30, 0));
    const bg = ctx.createRadialGradient(0.26, towerTop - 0.15, 0.002, 0.26, towerTop - 0.15, 0.045);
    bg.addColorStop(0, `rgba(255, 65, 92, ${beacon.toFixed(3)})`);
    bg.addColorStop(1, 'rgba(255, 40, 70, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0.26, towerTop - 0.15, 0.045, 0, M.TAU);
    ctx.fill();

    // Glowing cyan/pink neon rooftop sign on left edge ("24H" geometric motif)
    ctx.strokeStyle = 'rgba(84, 224, 255, 0.78)';
    ctx.lineWidth = 0.006;
    ctx.strokeRect(-0.34, towerTop - 0.075, 0.12, 0.045);
    ctx.fillStyle = 'rgba(84, 224, 255, 0.18)';
    ctx.fillRect(-0.34, towerTop - 0.075, 0.12, 0.045);

    // 3. ALL 240+ NEIGHBORING APARTMENT WINDOWS (smoothly switching ON & OFF!)
    for (let i = 0; i < TOWER_WINDOWS.length; i++) {
      const wn = TOWER_WINDOWS[i];
      const wx = wn.x - WIN_W_L4 * 0.5;
      const wy = wn.y - WIN_H_L4 * 0.5;

      // Dark window recess
      ctx.fillStyle = '#0c101e';
      ctx.fillRect(wx, wy, WIN_W_L4, WIN_H_L4);

      const br = windowBrightness(wn, t);
      if (br > 0.02) {
        // Warm/cool glowing room interior
        ctx.globalAlpha = br * 0.92;
        ctx.fillStyle = wn.col;
        ctx.fillRect(wx + 0.0015, wy + 0.0015, WIN_W_L4 - 0.003, WIN_H_L4 - 0.003);

        // Interior silhouette detail (only drawn when close enough to see!)
        if (s > 110) {
          ctx.fillStyle = 'rgba(18, 22, 38, 0.45)';
          if (wn.curtain) {
            ctx.fillRect(wx + 0.0015, wy + 0.0015, WIN_W_L4 * 0.22, WIN_H_L4 - 0.003);
          }
          if (wn.silhouette === 1) {
            ctx.fillRect(wx + WIN_W_L4 * 0.62, wy + WIN_H_L4 * 0.28, WIN_W_L4 * 0.28, WIN_H_L4 * 0.68);
          } else if (wn.silhouette === 2) {
            ctx.beginPath();
            ctx.arc(wx + WIN_W_L4 * 0.5, wy + WIN_H_L4 * 0.45, WIN_H_L4 * 0.22, 0, M.TAU);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        // Subtle warm light halo spilling below lit window onto concrete balcony
        if (s > 60) {
          ctx.fillStyle = wn.col;
          ctx.globalAlpha = br * 0.14;
          ctx.fillRect(wx - 0.003, wy + WIN_H_L4, WIN_W_L4 + 0.006, 0.011);
          ctx.globalAlpha = 1;
        }
      }

      // Window frame mullion + tiny AC unit box on ledge
      if (s > 90) {
        ctx.fillStyle = '#121726';
        ctx.fillRect(wx + WIN_W_L4 * 0.58, wy, 0.0018, WIN_H_L4);
        if (wn.hasAC) {
          ctx.fillStyle = '#2a354d';
          ctx.fillRect(wx + WIN_W_L4 + 0.004, wy + WIN_H_L4 * 0.35, 0.012, 0.013);
        }
      }
    }

    // 4. GROUND FLOOR: Glowing 24h Convenience Store + Wet Reflective Rainy Street!
    const streetY = towerBot;
    ctx.fillStyle = '#090d19';
    ctx.fillRect(-1.4, streetY, 2.8, 0.36);

    // 24h Convenience Store glowing storefront at tower base
    ctx.fillStyle = '#132a3e';
    ctx.fillRect(towerX + 0.05, streetY - 0.058, 0.28, 0.058);
    ctx.fillStyle = '#8ef0ff';
    ctx.fillRect(towerX + 0.05, streetY - 0.064, 0.28, 0.008);
    ctx.fillStyle = '#ff6b98';
    ctx.fillRect(towerX + 0.05, streetY - 0.056, 0.28, 0.005);
    ctx.fillStyle = 'rgba(225, 250, 255, 0.78)';
    ctx.fillRect(towerX + 0.07, streetY - 0.044, 0.24, 0.036);

    // Warm streetlamps & wet asphalt reflection streaks
    const lamps = [-0.52, -0.12, 0.26, 0.62];
    for (let i = 0; i < lamps.length; i++) {
      const lx = lamps[i];
      const lg = ctx.createRadialGradient(lx, streetY - 0.04, 0.005, lx, streetY - 0.04, 0.13);
      lg.addColorStop(0, 'rgba(255, 206, 128, 0.55)');
      lg.addColorStop(0.45, 'rgba(255, 168, 84, 0.16)');
      lg.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, streetY - 0.04, 0.13, 0, M.TAU);
      ctx.fill();
      // Shimmering wet street reflection beneath lamp
      ctx.fillStyle = 'rgba(255, 195, 115, 0.16)';
      ctx.fillRect(lx - 0.02, streetY + 0.01, 0.04, 0.14);
    }

    // Periodic moving car headlights gliding along the wet apartment avenue!
    for (let c = 0; c < 4; c++) {
      const cyc = M.pCycle(t, 6, c * 0.25);
      const cxCar = -1.3 + cyc * 2.6;
      const carY = streetY + (c % 2 === 0 ? 0.08 : 0.14);
      const isRight = (c % 2 === 0);
      const actualX = isRight ? cxCar : -cxCar;
      ctx.fillStyle = isRight ? '#fff2c2' : '#ff4d6d';
      ctx.fillRect(actualX, carY, 0.025, 0.009);
      ctx.fillStyle = isRight ? 'rgba(255,240,180,0.22)' : 'rgba(255,70,100,0.20)';
      ctx.fillRect(isRight ? actualX + 0.025 : actualX - 0.06, carY - 0.004, 0.06, 0.017);
    }

    ctx.restore();
  }

  // --- Atmospheric Slanted Rain Overlay (spans L3 Window -> L4 Tower -> close L5 City smoothly!) ---
  function drawFallingRainOverlay(ctx, w, h, u, t) {
    // Rain is physically outside the window (u > 2.35) and fades cleanly as we ascend into the cloud deck (u ~ 6.1)!
    const rainVis = M.smoothstep(2.32, 2.75, u) * (1 - M.smoothstep(5.45, 6.25, u));
    if (rainVis < 0.01) return;

    ctx.save();
    ctx.lineCap = 'round';
    // Scale streak speed & thickness smoothly with altitude
    const altScale = M.lerp(1.0, 0.45, M.smoothstep(3.0, 5.8, u));
    for (let i = 0; i < FALLING_RAIN.length; i++) {
      const d = FALLING_RAIN[i];
      const cyc = M.pCycle(t, d.cycles, d.yOff);
      const rx = (0.5 + d.x * 0.55) * w - cyc * w * 0.14;
      const ry = (cyc * 1.25 - 0.12) * h;
      const len = d.len * h * altScale;
      ctx.strokeStyle = `rgba(175, 212, 255, ${(d.alpha * rainVis * altScale).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.7, 1.3 * altScale);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.16, ry + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- LAYER 5: Sprawling Rainy Night Metropolis (L = 5.55) ---
  function drawNightCity(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL5 = M.wrapSigned(OZ.L.city - u, OZ.U_TOTAL);
    // Visible from u ~ 3.6 (background skyline behind apartment tower) to u ~ 8.3 (golden city hub under clouds!)
    if (dL5 > 2.05 || dL5 < -2.85) return;
    const s = R * Math.pow(10, dL5);
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // 1. Nocturnal city metropolitan base glow & wet urban ground plane
    // Soft radial metropolitan glow blends organically into Layer 6 coastal darkness with zero box edge!
    const metroGlow = ctx.createRadialGradient(0, 0, 0.04, 0, 0, 2.35);
    metroGlow.addColorStop(0, 'rgba(14, 19, 36, 0.96)');
    metroGlow.addColorStop(0.32, 'rgba(11, 15, 30, 0.95)');
    metroGlow.addColorStop(0.68, 'rgba(8, 12, 26, 0.85)');
    metroGlow.addColorStop(1, 'rgba(6, 9, 20, 0)');
    ctx.fillStyle = metroGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 2.35, 0, M.TAU);
    ctx.fill();

    // Warm golden ambient city smog/light-dome glow (only visible once pulled above street altitude so L4 sky stays crisp navy!)
    const domeVis = 1 - M.smoothstep(0.45, 1.25, dL5);
    if (domeVis > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      const lightDome = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1.45);
      lightDome.addColorStop(0, `rgba(255, 192, 98, ${(0.44 * domeVis).toFixed(3)})`);
      lightDome.addColorStop(0.32, `rgba(255, 152, 72, ${(0.22 * domeVis).toFixed(3)})`);
      lightDome.addColorStop(0.68, `rgba(75, 145, 230, ${(0.09 * domeVis).toFixed(3)})`);
      lightDome.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lightDome;
      ctx.beginPath();
      ctx.arc(0, 0, 1.45, 0, M.TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    // 2. Curved Midnight River winding across the metropolis (reflecting city lights!)
    ctx.strokeStyle = '#070c1c';
    ctx.lineWidth = 0.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let rx = -2.4; rx <= 2.0; rx += 0.12) {
      const ry = 0.46 + 0.24 * Math.sin(rx * 1.45 - 0.4) - rx * 0.22;
      if (rx === -2.4) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Shimmering golden & cyan water reflections along river center
    ctx.strokeStyle = 'rgba(255, 185, 95, 0.16)';
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    for (let rx = -1.6; rx <= 1.2; rx += 0.12) {
      const ry = 0.46 + 0.24 * Math.sin(rx * 1.45 - 0.4) - rx * 0.22 + Math.sin(rx * 9) * 0.012;
      if (rx === -1.6) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // 3. Illuminated Arterial Avenues & Moving Headlight / Taillight Streams!
    for (let i = 0; i < CITY_DATA.roads.length; i++) {
      const rd = CITY_DATA.roads[i];
      // Street sodium-vapor amber glow strip (bright & crisp over the night metropolis!)
      ctx.strokeStyle = 'rgba(255, 188, 98, 0.44)';
      ctx.lineWidth = 0.028;
      ctx.beginPath();
      ctx.moveTo(rd.x0, rd.y0);
      ctx.lineTo(rd.x1, rd.y1);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 236, 175, 0.78)';
      ctx.lineWidth = 0.0075;
      ctx.beginPath();
      ctx.moveTo(rd.x0, rd.y0);
      ctx.lineTo(rd.x1, rd.y1);
      ctx.stroke();

      // Animated traffic streams (warm white headlights + crimson taillights!)
      if (s > 18) {
        const dx = rd.x1 - rd.x0;
        const dy = rd.y1 - rd.y0;
        const isHoriz = Math.abs(dx) > Math.abs(dy);
        for (let c = 0; c < rd.cars.length; c++) {
          const car = rd.cars[c];
          const cyc = M.pCycle(t, car.cycles, car.off);
          const pos = car.lane > 0 ? cyc : 1 - cyc;
          const px = rd.x0 + dx * pos + (isHoriz ? 0 : car.lane * 0.006);
          const py = rd.y0 + dy * pos + (isHoriz ? car.lane * 0.006 : 0);
          ctx.fillStyle = car.lane > 0 ? '#fff2cc' : '#ff4d6d';
          ctx.fillRect(px - 0.004, py - 0.004, isHoriz ? 0.013 : 0.006, isHoriz ? 0.006 : 0.013);
        }
      }
    }

    // 4. Elevated Transit Bridge crossing the river with a gliding lit Commuter Train!
    const brX0 = -0.35, brY0 = 0.34, brX1 = 0.42, brY1 = 0.72;
    ctx.strokeStyle = '#384b70';
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.moveTo(brX0, brY0);
    ctx.lineTo(brX1, brY1);
    ctx.stroke();
    // Suspension cables / pylons
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath();
    ctx.arc(-0.08, 0.47, 0.011, 0, M.TAU);
    ctx.arc(0.18, 0.60, 0.011, 0, M.TAU);
    ctx.fill();

    // Animated glowing 5-car commuter train gliding across the bridge periodically!
    const trainCyc = M.pCycle(t, 5, 0.15);
    const trainPos = -0.2 + trainCyc * 1.4;
    if (trainPos > -0.1 && trainPos < 1.1) {
      const tx = brX0 + (brX1 - brX0) * trainPos;
      const ty = brY0 + (brY1 - brY0) * trainPos;
      const ang = Math.atan2(brY1 - brY0, brX1 - brX0);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(ang);
      ctx.fillStyle = '#8ef0ff';
      for (let car = -2; car <= 2; car++) {
        ctx.fillRect(car * 0.026 - 0.011, -0.005, 0.021, 0.010);
      }
      ctx.restore();
    }

    // 5. HUNDREDS OF STEEP-OBLIQUE SKYSCRAPER BLOCKS WITH TOGGLING WINDOW LIGHTS!
    const invS = 1 / s;
    const visHalfX = (w * 0.62) * invS;
    const visHalfY = (h * 0.62) * invS;

    for (let i = 0; i < CITY_DATA.blocks.length; i++) {
      const b = CITY_DATA.blocks[i];
      // Fast frustum cull so zoomed-in frames stay blazing fast
      if (Math.abs(b.x) - b.w > visHalfX || Math.abs(b.y) - b.h > visHalfY) continue;

      const x0 = b.x - b.w * 0.5;
      const y0 = b.y - b.h * 0.5;

      // Oblique rooftop + glowing vertical facade
      ctx.fillStyle = `rgb(${b.facadeTone},${b.facadeTone + 5},${b.facadeTone + 18})`;
      ctx.fillRect(x0, y0, b.w, b.h);
      // Darker rooftop cap
      ctx.fillStyle = `rgb(${b.roofTone},${b.roofTone + 4},${b.roofTone + 14})`;
      ctx.fillRect(x0, y0, b.w, b.h * 0.24);

      // Neon crown accent strip
      if (b.neonStrip) {
        ctx.fillStyle = b.neonStrip;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(x0 + b.w * 0.08, y0 + b.h * 0.22, b.w * 0.84, Math.max(0.0025, b.h * 0.045));
        ctx.globalAlpha = 1;
      }

      // Dynamically switching window lights!
      const ww = Math.max(0.0058, b.w * 0.21);
      const wh = Math.max(0.0046, b.h * 0.14);
      for (let k = 0; k < b.wins.length; k++) {
        const wn = b.wins[k];
        const br = windowBrightness(wn, t);
        if (br < 0.05) continue;
        ctx.fillStyle = wn.col;
        ctx.globalAlpha = Math.min(1, br * 1.05);
        ctx.fillRect(x0 + wn.rx * b.w - ww * 0.5, y0 + b.h * 0.22 + wn.ry * b.h * 0.72, ww, wh);
      }
      ctx.globalAlpha = 1;

      // Blinking red skyscraper rooftop aviation beacons
      if (b.hasBeacon) {
        const bp = 0.2 + 0.8 * Math.max(0, M.pSin(t, 24, b.x * 12));
        ctx.fillStyle = `rgba(255, 68, 96, ${bp.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x, y0 + b.h * 0.08, 0.0045, 0, M.TAU);
        ctx.fill();
      }
    }

    // Subtle warm pinpoint glow right at (0,0) ONLY once pulled out past L4 tower scale (never washes L4 sky!)
    const coreProxyVis = 1 - M.smoothstep(0.15, 0.95, dL5);
    if (coreProxyVis > 0.01) {
      const coreGlow = ctx.createRadialGradient(0, 0, 0.002, 0, 0, 0.065);
      coreGlow.addColorStop(0, `rgba(255, 224, 145, ${(0.82 * coreProxyVis).toFixed(3)})`);
      coreGlow.addColorStop(0.45, `rgba(255, 172, 84, ${(0.34 * coreProxyVis).toFixed(3)})`);
      coreGlow.addColorStop(1, 'rgba(255, 150, 70, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 0.065, 0, M.TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  OZ.Scenes = OZ.Scenes || {};
  OZ.Scenes.WindowCity = {
    getWindowOpeningRect,
    drawWindowWall,
    drawWindowGlassOverlay,
    drawApartmentTower,
    drawFallingRainOverlay,
    drawNightCity,
  };
})(window);
