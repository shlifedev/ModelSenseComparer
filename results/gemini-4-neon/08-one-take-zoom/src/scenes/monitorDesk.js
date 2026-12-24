// Layer 1 (Pixel Game Monitor, L=1.00) & Layer 2 (Messy Developer's Desk & Room, L=1.80)
// Exact geometric nesting:
// - The 160x100 pixel game canvas fills G.SCREEN_L1 inside Layer 1's monitor bezel.
// - Layer 1's monitor sits inside Layer 2's desk at exact scale ratio 10^(L1 - L2) = 10^-0.80.
// - Layer 2's warm lit developer room extends generously so Layer 3's rainy apartment window frames it seamlessly!
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;
  const G = OZ.GEOM;

  // Pre-seeded deterministic code lines for the vertical secondary code monitor on the desk
  const CODE_LINES = [
    [{ c: '#89b4fa', w: 0.18 }, { c: '#cdd6f4', w: 0.34 }, { c: '#f9e2af', w: 0.16 }],
    [{ c: '#cba6f7', w: 0.14 }, { c: '#89dceb', w: 0.28 }, { c: '#a6e3a1', w: 0.26 }],
    [{ c: '#6c7086', w: 0.56 }],
    [{ c: '#f38ba8', w: 0.16 }, { c: '#cdd6f4', w: 0.22 }, { c: '#fab387', w: 0.28 }],
    [{ c: '#89dceb', w: 0.24 }, { c: '#a6e3a1', w: 0.38 }],
    [{ c: '#cba6f7', w: 0.12 }, { c: '#f9e2af', w: 0.32 }, { c: '#89b4fa', w: 0.20 }],
    [{ c: '#94e2d5', w: 0.30 }, { c: '#cdd6f4', w: 0.24 }],
    [{ c: '#6c7086', w: 0.44 }],
    [{ c: '#f38ba8', w: 0.18 }, { c: '#89b4fa', w: 0.25 }, { c: '#a6e3a1', w: 0.22 }],
    [{ c: '#f9e2af', w: 0.22 }, { c: '#cdd6f4', w: 0.36 }],
    [{ c: '#cba6f7', w: 0.15 }, { c: '#94e2d5', w: 0.34 }],
    [{ c: '#89dceb', w: 0.26 }, { c: '#fab387', w: 0.30 }],
    [{ c: '#a6e3a1', w: 0.42 }, { c: '#89b4fa', w: 0.18 }],
    [{ c: '#6c7086', w: 0.48 }],
    [{ c: '#f38ba8', w: 0.20 }, { c: '#cdd6f4', w: 0.34 }],
    [{ c: '#89b4fa', w: 0.16 }, { c: '#f9e2af', w: 0.28 }, { c: '#a6e3a1', w: 0.22 }],
  ];

  // Bookshelf books pre-generated deterministically
  const SHELF_BOOKS = (function () {
    const rng = M.mulberry32(42019);
    const colors = ['#c85a53', '#3b738f', '#d49a4c', '#587856', '#7b5a8a', '#b86c4b', '#38547a', '#9e4765'];
    const books = [];
    let x = 0;
    while (x < 0.92) {
      const bw = 0.032 + rng() * 0.036;
      const bh = 0.12 + rng() * 0.08;
      books.push({ x, w: bw, h: bh, col: colors[Math.floor(rng() * colors.length)], tilt: rng() > 0.86 ? 0.08 : 0 });
      x += bw + 0.006;
    }
    return books;
  })();

  // Get exact screen rectangle of the pixel game display in canvas screen pixels
  function getMonitorScreenRect(u, w, h) {
    const R = Math.min(w, h) * 0.5;
    const dL1 = M.wrapSigned(OZ.L.monitor - u, OZ.U_TOTAL);
    if (dL1 > 2.4 || dL1 < -2.6) return null;
    const s = R * Math.pow(10, dL1);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const sc = G.SCREEN_L1;
    return {
      x: cx + sc.x0 * s,
      y: cy + sc.y0 * s,
      w: sc.w * s,
      h: sc.h * s,
      scale: s,
    };
  }

  // --- LAYER 1: Pixel Game Screen + Monitor Bezel (L = 1.00) ---
  function drawMonitor(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL1 = M.wrapSigned(OZ.L.monitor - u, OZ.U_TOTAL);
    if (dL1 > 2.0 || dL1 < -2.6) return;
    const s = R * Math.pow(10, dL1);
    const cx = w * 0.5;
    const cy = h * 0.5;

    const sc = G.SCREEN_L1;
    const sx = cx + sc.x0 * s;
    const sy = cy + sc.y0 * s;
    const sw = sc.w * s;
    const sh = sc.h * s;

    if (sw < 1.0 && sh < 1.0) return;

    // 1. Draw sleek monitor casing & bezel around the screen opening (only when bezel edges are on screen!)
    const padX = 0.075 * s;
    const padTop = 0.075 * s;
    const padBot = 0.165 * s;
    const bx = sx - padX;
    const by = sy - padTop;
    const bw = sw + padX * 2;
    const bh = sh + padTop + padBot;

    const bezelVisible = (sx > 0 || sy > 0 || sx + sw < w || sy + sh < h);
    if (bezelVisible && bw > 2.5) {
      // Soft ambient cyan/indigo glow spilled by monitor onto desk & wall behind bezel
      const glowR = Math.max(bw, bh) * 0.72;
      const spill = ctx.createRadialGradient(sx + sw * 0.5, sy + sh * 0.5, sw * 0.35, sx + sw * 0.5, sy + sh * 0.5, glowR);
      spill.addColorStop(0, 'rgba(65, 170, 230, 0.20)');
      spill.addColorStop(0.55, 'rgba(35, 95, 175, 0.09)');
      spill.addColorStop(1, 'rgba(15, 25, 55, 0)');
      ctx.fillStyle = spill;
      ctx.beginPath();
      ctx.arc(sx + sw * 0.5, sy + sh * 0.5, glowR, 0, M.TAU);
      ctx.fill();

      // Monitor outer matte charcoal chassis
      const br = Math.max(1.5, 0.045 * s);
      M.roundRectPath(ctx, bx, by, bw, bh, br);
      const chassisGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
      chassisGrad.addColorStop(0, '#272c3a');
      chassisGrad.addColorStop(0.08, '#1a1e29');
      chassisGrad.addColorStop(0.88, '#151822');
      chassisGrad.addColorStop(1, '#222634');
      ctx.fillStyle = chassisGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 155, 195, 0.25)';
      ctx.lineWidth = Math.max(0.8, 0.008 * s);
      ctx.stroke();

      // Inner dark recessed bezel lip
      ctx.fillStyle = '#090b12';
      ctx.fillRect(sx - 0.012 * s, sy - 0.012 * s, sw + 0.024 * s, sh + 0.024 * s);

      // Top webcam lens & tiny green privacy LED
      if (s > 18) {
        const camX = sx + sw * 0.5;
        const camY = by + padTop * 0.46;
        ctx.fillStyle = '#0c0e16';
        ctx.beginPath();
        ctx.arc(camX, camY, 0.019 * s, 0, M.TAU);
        ctx.fill();
        ctx.fillStyle = '#25395e';
        ctx.beginPath();
        ctx.arc(camX, camY, 0.009 * s, 0, M.TAU);
        ctx.fill();
        // Tiny blinking green LED right next to webcam
        const camLed = 0.55 + 0.45 * M.pSin(t, 12, 0.3);
        ctx.fillStyle = `rgba(95, 245, 175, ${camLed.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(camX + 0.038 * s, camY, 0.006 * s, 0, M.TAU);
        ctx.fill();

        // Bottom chin power LED + subtle brand bar
        const chinY = sy + sh + padBot * 0.52;
        ctx.fillStyle = 'rgba(155, 175, 210, 0.35)';
        ctx.fillRect(camX - 0.08 * s, chinY - 0.008 * s, 0.16 * s, 0.016 * s);

        const pwrPulse = 0.7 + 0.3 * M.pSin(t, 18, 0);
        ctx.fillStyle = `rgba(82, 238, 255, ${pwrPulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx + bw - 0.14 * s, chinY, 0.011 * s, 0, M.TAU);
        ctx.fill();

        // Sticky note stuck to bottom-left corner of the monitor bezel!
        const noteX = bx + 0.06 * s;
        const noteY = sy + sh + padBot * 0.18;
        const noteW = 0.24 * s;
        const noteH = 0.22 * s;
        ctx.save();
        ctx.translate(noteX + noteW * 0.5, noteY + noteH * 0.5);
        ctx.rotate(-0.07);
        ctx.fillStyle = '#f6dc7a';
        ctx.fillRect(-noteW * 0.5, -noteH * 0.5, noteW, noteH);
        ctx.fillStyle = '#e3c356';
        ctx.fillRect(-noteW * 0.5, -noteH * 0.5, noteW, noteH * 0.16);
        // Tiny handwritten doodle lines on sticky note
        ctx.fillStyle = 'rgba(55, 45, 30, 0.55)';
        ctx.fillRect(-noteW * 0.36, -noteH * 0.12, noteW * 0.7, noteH * 0.08);
        ctx.fillRect(-noteW * 0.36, noteH * 0.08, noteW * 0.52, noteH * 0.08);
        ctx.fillRect(-noteW * 0.36, noteH * 0.26, noteW * 0.62, noteH * 0.07);
        ctx.restore();

        // Second small pink sticky note on upper-right bezel edge
        const n2x = bx + bw - 0.14 * s;
        const n2y = by + 0.18 * s;
        ctx.save();
        ctx.translate(n2x, n2y);
        ctx.rotate(0.08);
        ctx.fillStyle = '#f78fb3';
        ctx.fillRect(0, 0, 0.19 * s, 0.17 * s);
        ctx.fillStyle = 'rgba(70, 24, 42, 0.45)';
        ctx.fillRect(0.03 * s, 0.05 * s, 0.12 * s, 0.015 * s);
        ctx.fillRect(0.03 * s, 0.09 * s, 0.09 * s, 0.015 * s);
        ctx.restore();
      }
    }

    // 2. Blit the razor-sharp 160x100 live pixel game canvas into exact screen rect
    const gameCanvas = OZ.PixelArt.updateGameScreenCanvas(t);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(gameCanvas, sx, sy, sw, sh);

    // Subtle crisp CRT/OLED glass reflection band across the monitor screen (only noticeable at monitor/desk distance)
    const sheenVis = M.smoothstep(0.6, 1.35, -dL1 + 0.9) * (1 - M.smoothstep(1.9, 2.5, -dL1 + 0.9));
    if (sheenVis > 0.01 && sw > 12) {
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);
      ctx.clip();
      const sg = ctx.createLinearGradient(sx, sy, sx + sw * 0.65, sy + sh * 0.85);
      sg.addColorStop(0, `rgba(210, 238, 255, ${(0.08 * sheenVis).toFixed(3)})`);
      sg.addColorStop(0.32, `rgba(210, 238, 255, ${(0.02 * sheenVis).toFixed(3)})`);
      sg.addColorStop(0.36, 'rgba(255, 255, 255, 0)');
      sg.addColorStop(1, 'rgba(255, 210, 140, 0.03)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, sy, sw, sh);
    }
    ctx.restore();
  }

  // --- LAYER 2: Messy Developer's Desk & Cozy Late-Night Room (L = 1.80) ---
  // Note: Everything is drawn in local coordinates where (0,0) is the exact catchlight pixel on the main monitor!
  function drawDeskRoom(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL2 = M.wrapSigned(OZ.L.desk - u, OZ.U_TOTAL);
    // Visible from u ~ 0.95 (monitor filling screen) out to u ~ 4.4 (tiny warm room inside apartment tower!)
    if (dL2 > 1.05 || dL2 < -2.7) return;
    const s = R * Math.pow(10, dL2);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // If main monitor screen itself completely covers the viewport, skip room drawing!
    const monRatio = OZ.RATIO.L1_IN_L2;
    const mSc = G.SCREEN_L1;
    const mX0 = cx + mSc.x0 * monRatio * s;
    const mY0 = cy + mSc.y0 * monRatio * s;
    const mX1 = cx + mSc.x1 * monRatio * s;
    const mY1 = cy + mSc.y1 * monRatio * s;
    if (mX0 <= -4 && mY0 <= -4 && mX1 >= w + 4 && mY1 >= h + 4) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // Room bounds extend generously to [-2.6, +2.6] x [-1.9, +1.9] to fill Layer 3's window opening completely!
    // 1. Cozy late-night room backdrop wall with warm lamp glow + cool monitor ambiance
    const wallGrad = ctx.createRadialGradient(0.68, -0.35, 0.12, 0.1, -0.1, 2.8);
    wallGrad.addColorStop(0, '#4f3a28');
    wallGrad.addColorStop(0.28, '#2d2432');
    wallGrad.addColorStop(0.65, '#191b2b');
    wallGrad.addColorStop(1, '#0e1120');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-2.8, -2.2, 5.6, 4.4);

    // Subtle vertical wallpaper/plaster ribbing & wainscoting molding
    ctx.fillStyle = '#141726';
    ctx.fillRect(-2.8, 0.42, 5.6, 1.8);
    ctx.fillStyle = '#25293e';
    ctx.fillRect(-2.8, 0.39, 5.6, 0.035);

    // Ceiling & upper cornice shadow
    ctx.fillStyle = '#0d101d';
    ctx.fillRect(-2.8, -2.2, 5.6, 0.72);
    ctx.fillStyle = '#1d2236';
    ctx.fillRect(-2.8, -1.50, 5.6, 0.04);

    // Warm string of fairy lights draped across the top wall!
    ctx.strokeStyle = 'rgba(45, 48, 68, 0.8)';
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.moveTo(-2.3, -1.35);
    ctx.quadraticCurveTo(-1.1, -0.96, 0.0, -1.24);
    ctx.quadraticCurveTo(1.1, -0.92, 2.3, -1.34);
    ctx.stroke();

    const fairyPts = [
      [-1.95, -1.21], [-1.52, -1.11], [-1.08, -1.07], [-0.62, -1.11], [-0.18, -1.20],
      [0.24, -1.19], [0.68, -1.10], [1.14, -1.06], [1.62, -1.12], [2.02, -1.24],
    ];
    for (let i = 0; i < fairyPts.length; i++) {
      const [fx, fy] = fairyPts[i];
      const twinkle = 0.78 + 0.22 * M.pSin(t, 9, i * 0.9);
      const fg = ctx.createRadialGradient(fx, fy, 0.005, fx, fy, 0.14);
      fg.addColorStop(0, `rgba(255, 224, 150, ${(0.85 * twinkle).toFixed(3)})`);
      fg.addColorStop(0.35, `rgba(255, 180, 90, ${(0.28 * twinkle).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(255, 160, 70, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, 0.14, 0, M.TAU);
      ctx.fill();
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(fx, fy, 0.016, 0, M.TAU);
      ctx.fill();
    }

    // 2. Left Wall: Developer Pegboard + Framed Retro Pixel Poster + Floating Shelf
    // Floating wooden shelf (top-left)
    ctx.fillStyle = '#3d2a20';
    ctx.fillRect(-1.75, -0.78, 0.95, 0.048);
    ctx.fillStyle = '#5c4030';
    ctx.fillRect(-1.75, -0.78, 0.95, 0.014);
    // Books on shelf
    for (let i = 0; i < SHELF_BOOKS.length; i++) {
      const b = SHELF_BOOKS[i];
      ctx.save();
      ctx.translate(-1.72 + b.x, -0.78);
      if (b.tilt) ctx.rotate(b.tilt);
      ctx.fillStyle = b.col;
      ctx.fillRect(0, -b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(b.w * 0.2, -b.h * 0.8, b.w * 0.6, 0.012);
      ctx.restore();
    }

    // Wall pegboard right behind monitors
    M.roundRectPath(ctx, -0.62, -0.92, 0.88, 0.56, 0.025);
    ctx.fillStyle = '#202436';
    ctx.fill();
    ctx.strokeStyle = '#333a52';
    ctx.lineWidth = 0.012;
    ctx.stroke();
    // Pegboard holes
    ctx.fillStyle = '#111421';
    for (let py = -0.85; py <= -0.43; py += 0.085) {
      for (let px = -0.55; px <= 0.20; px += 0.085) {
        ctx.beginPath();
        ctx.arc(px, py, 0.01, 0, M.TAU);
        ctx.fill();
      }
    }
    // Pinned Polaroid + notes on pegboard
    ctx.save();
    ctx.translate(-0.42, -0.70);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#e8edf5';
    ctx.fillRect(-0.08, -0.10, 0.16, 0.20);
    ctx.fillStyle = '#203b66';
    ctx.fillRect(-0.065, -0.085, 0.13, 0.13);
    ctx.fillStyle = '#62d9ff';
    ctx.beginPath();
    ctx.arc(0, -0.02, 0.032, 0, M.TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(0.02, -0.64);
    ctx.rotate(0.06);
    ctx.fillStyle = '#ffe07a';
    ctx.fillRect(-0.075, -0.075, 0.15, 0.15);
    ctx.fillStyle = 'rgba(60,40,20,0.45)';
    ctx.fillRect(-0.05, -0.03, 0.10, 0.014);
    ctx.fillRect(-0.05, 0.005, 0.08, 0.014);
    ctx.restore();

    // Right Wall: Framed Cosmic Star Map Poster
    ctx.fillStyle = '#141724';
    ctx.fillRect(0.68, -0.96, 0.56, 0.72);
    ctx.strokeStyle = '#474f6b';
    ctx.lineWidth = 0.022;
    ctx.strokeRect(0.68, -0.96, 0.56, 0.72);
    const pGrad = ctx.createRadialGradient(0.96, -0.62, 0.02, 0.96, -0.62, 0.34);
    pGrad.addColorStop(0, '#5a3a82');
    pGrad.addColorStop(0.45, '#1d2452');
    pGrad.addColorStop(1, '#0c1026');
    ctx.fillStyle = pGrad;
    ctx.fillRect(0.71, -0.93, 0.50, 0.66);
    // Tiny spiral galaxy emblem printed on the poster (subtle foreshadowing!)
    ctx.strokeStyle = 'rgba(145, 225, 255, 0.55)';
    ctx.lineWidth = 0.012;
    ctx.beginPath();
    for (let a = 0; a < 10; a += 0.25) {
      const rr = a * 0.016;
      const gx = 0.96 + Math.cos(a) * rr;
      const gy = -0.62 + Math.sin(a) * rr * 0.72;
      if (a === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();

    // Tall dark wooden bookshelf on far right of room
    ctx.fillStyle = '#241a18';
    ctx.fillRect(1.52, -1.25, 0.78, 2.2);
    ctx.fillStyle = '#342521';
    for (let sy = -0.95; sy <= 0.65; sy += 0.38) {
      ctx.fillRect(1.55, sy, 0.72, 0.035);
      // mini stacked books
      ctx.fillStyle = '#5c3c45';
      ctx.fillRect(1.60, sy - 0.18, 0.08, 0.18);
      ctx.fillStyle = '#3d637d';
      ctx.fillRect(1.70, sy - 0.22, 0.07, 0.22);
      ctx.fillStyle = '#b58446';
      ctx.fillRect(1.79, sy - 0.16, 0.09, 0.16);
      ctx.fillStyle = '#4c6e58';
      ctx.fillRect(1.90, sy - 0.20, 0.08, 0.20);
      ctx.fillStyle = '#342521';
    }

    // Cozy bed/couch silhouette on far left of room
    ctx.fillStyle = '#1b1d30';
    M.roundRectPath(ctx, -2.55, 0.22, 0.92, 0.85, 0.06);
    ctx.fill();
    ctx.fillStyle = '#2c3554';
    M.roundRectPath(ctx, -2.48, 0.12, 0.42, 0.22, 0.08);
    ctx.fill();

    // 3. ARCHITECT DESK LAMP (Upper-Right overhanging desk, casting warm amber pool!)
    // Lamp base & articulated brass arm
    ctx.strokeStyle = '#c29252';
    ctx.lineWidth = 0.026;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(1.06, 0.48);
    ctx.lineTo(1.24, -0.18);
    ctx.lineTo(0.86, -0.44);
    ctx.stroke();
    // Brass joint bolts
    ctx.fillStyle = '#e6b873';
    ctx.beginPath();
    ctx.arc(1.24, -0.18, 0.026, 0, M.TAU);
    ctx.arc(0.86, -0.44, 0.022, 0, M.TAU);
    ctx.fill();
    // Lamp shade cone
    ctx.save();
    ctx.translate(0.82, -0.40);
    ctx.rotate(0.45);
    ctx.fillStyle = '#2b3242';
    ctx.beginPath();
    ctx.moveTo(-0.04, -0.05);
    ctx.lineTo(0.05, -0.05);
    ctx.lineTo(0.14, 0.12);
    ctx.lineTo(-0.14, 0.12);
    ctx.closePath();
    ctx.fill();
    // Warm glowing bulb underside
    ctx.fillStyle = '#fff0bf';
    ctx.beginPath();
    ctx.ellipse(0, 0.12, 0.12, 0.032, 0, 0, M.TAU);
    ctx.fill();
    ctx.restore();

    // 4. WOODEN DEVELOPER DESK SURFACE (y = 0.24 .. 1.05)
    const deskGrad = ctx.createLinearGradient(-1.5, 0.24, 1.5, 0.95);
    deskGrad.addColorStop(0, '#30221d');
    deskGrad.addColorStop(0.45, '#473026');
    deskGrad.addColorStop(0.78, '#5e3f2d');
    deskGrad.addColorStop(1, '#34231c');
    ctx.fillStyle = deskGrad;
    ctx.beginPath();
    ctx.moveTo(-1.62, 0.24);
    ctx.lineTo(1.58, 0.24);
    ctx.lineTo(1.88, 0.98);
    ctx.lineTo(-1.92, 0.98);
    ctx.closePath();
    ctx.fill();

    // Front bevel edge of desk
    ctx.fillStyle = '#241814';
    ctx.fillRect(-1.92, 0.98, 3.80, 0.085);
    // Desk legs & under-desk shadow
    ctx.fillStyle = '#0d0f18';
    ctx.fillRect(-1.82, 1.065, 3.64, 0.85);
    ctx.fillStyle = '#1b1f2b';
    ctx.fillRect(-1.64, 1.065, 0.09, 0.82);
    ctx.fillRect(1.52, 1.065, 0.09, 0.82);

    // Subtle wood grain streaks
    ctx.strokeStyle = 'rgba(20, 11, 7, 0.25)';
    ctx.lineWidth = 0.008;
    for (let gy = 0.30; gy < 0.94; gy += 0.08) {
      ctx.beginPath();
      ctx.moveTo(-1.6, gy);
      ctx.bezierCurveTo(-0.5, gy + 0.015, 0.5, gy - 0.015, 1.55, gy);
      ctx.stroke();
    }

    // Warm golden light cone cast by architect lamp onto right side of desk!
    const lampCone = ctx.createRadialGradient(0.74, 0.42, 0.06, 0.74, 0.46, 0.95);
    lampCone.addColorStop(0, 'rgba(255, 205, 115, 0.36)');
    lampCone.addColorStop(0.45, 'rgba(255, 175, 82, 0.15)');
    lampCone.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = lampCone;
    ctx.beginPath();
    ctx.ellipse(0.74, 0.48, 0.92, 0.58, 0, 0, M.TAU);
    ctx.fill();

    // Lamp base plate on desk
    ctx.fillStyle = '#242936';
    ctx.beginPath();
    ctx.ellipse(1.06, 0.49, 0.12, 0.048, 0, 0, M.TAU);
    ctx.fill();

    // 5. MAIN MONITOR STAND (right underneath L1 monitor!)
    const monCx = mSc.cx * monRatio;
    const monBotY = (mSc.y1 + 0.165) * monRatio;
    ctx.fillStyle = '#1c202c';
    ctx.fillRect(monCx - 0.042, monBotY - 0.02, 0.084, 0.18);
    ctx.fillStyle = '#272c3b';
    ctx.beginPath();
    ctx.ellipse(monCx, monBotY + 0.15, 0.19, 0.042, 0, 0, M.TAU);
    ctx.fill();

    // Classic yellow rubber debugging duck sitting right beside the monitor stand!
    const duckX = monCx + 0.25;
    const duckY = monBotY + 0.12;
    ctx.fillStyle = '#f5c73d';
    ctx.beginPath();
    ctx.ellipse(duckX, duckY, 0.046, 0.032, 0, 0, M.TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(duckX - 0.025, duckY - 0.034, 0.026, 0, M.TAU);
    ctx.fill();
    ctx.fillStyle = '#e8762c'; // orange beak
    ctx.beginPath();
    ctx.ellipse(duckX - 0.052, duckY - 0.032, 0.015, 0.008, 0, 0, M.TAU);
    ctx.fill();
    ctx.fillStyle = '#141622';
    ctx.beginPath();
    ctx.arc(duckX - 0.034, duckY - 0.040, 0.0045, 0, M.TAU);
    ctx.fill();

    // 6. SECONDARY VERTICAL CODE MONITOR (left of main monitor!)
    ctx.save();
    ctx.translate(-0.56, -0.02);
    ctx.rotate(-0.04);
    // Stand
    ctx.fillStyle = '#191d28';
    ctx.fillRect(-0.028, 0.22, 0.056, 0.14);
    ctx.fillRect(-0.11, 0.34, 0.22, 0.032);
    // Outer bezel
    M.roundRectPath(ctx, -0.22, -0.32, 0.44, 0.56, 0.022);
    ctx.fillStyle = '#1a1f2c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 150, 195, 0.25)';
    ctx.lineWidth = 0.008;
    ctx.stroke();
    // Dark IDE screen interior
    ctx.fillStyle = '#0f1322';
    ctx.fillRect(-0.195, -0.295, 0.39, 0.50);
    // Top tab bar
    ctx.fillStyle = '#192038';
    ctx.fillRect(-0.195, -0.295, 0.39, 0.035);
    ctx.fillStyle = '#5ec8ff';
    ctx.fillRect(-0.185, -0.264, 0.11, 0.005);
    // Live periodically scrolling syntax-highlighted code lines!
    ctx.save();
    ctx.beginPath();
    ctx.rect(-0.19, -0.255, 0.38, 0.455);
    ctx.clip();
    const scrollOff = M.pCycle(t, 6, 0) * CODE_LINES.length;
    for (let row = -1; row < 16; row++) {
      const idx = ((Math.floor(scrollOff) + row) % CODE_LINES.length + CODE_LINES.length) % CODE_LINES.length;
      const frac = scrollOff - Math.floor(scrollOff);
      const ly = -0.24 + (row - frac) * 0.030;
      const tokens = CODE_LINES[idx];
      let lx = -0.165 + ((idx % 3) * 0.022);
      // line number
      ctx.fillStyle = 'rgba(110, 125, 165, 0.4)';
      ctx.fillRect(-0.185, ly, 0.012, 0.012);
      for (let k = 0; k < tokens.length; k++) {
        ctx.fillStyle = tokens[k].c;
        ctx.fillRect(lx, ly, tokens[k].w * 0.36, 0.012);
        lx += tokens[k].w * 0.36 + 0.012;
      }
    }
    // Blinking cursor line
    if (M.pSin(t, 36, 0) > 0) {
      ctx.fillStyle = '#80eeff';
      ctx.fillRect(-0.02, -0.06, 0.008, 0.018);
    }
    ctx.restore();
    ctx.restore();

    // 7. STITCHED DESKMAT + MECHANICAL KEYBOARD + COILED CABLE + MOUSE
    M.roundRectPath(ctx, -0.58, 0.37, 1.18, 0.46, 0.03);
    ctx.fillStyle = '#181c2b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 145, 195, 0.22)';
    ctx.lineWidth = 0.006;
    ctx.stroke();

    // Coiled aviator cable snaking from keyboard toward monitor base
    ctx.strokeStyle = '#3da5c4';
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.moveTo(-0.08, 0.48);
    ctx.bezierCurveTo(-0.08, 0.41, -0.22, 0.43, -0.26, 0.38);
    ctx.lineTo(-0.26, 0.30);
    ctx.stroke();

    // Custom 65% Mechanical Keyboard
    const kbX = -0.36;
    const kbY = 0.48;
    const kbW = 0.64;
    const kbH = 0.24;
    // Soft RGB underglow
    const kbGlow = ctx.createRadialGradient(kbX + kbW * 0.5, kbY + kbH * 0.5, 0.05, kbX + kbW * 0.5, kbY + kbH * 0.5, 0.42);
    kbGlow.addColorStop(0, 'rgba(72, 200, 255, 0.22)');
    kbGlow.addColorStop(1, 'rgba(72, 200, 255, 0)');
    ctx.fillStyle = kbGlow;
    ctx.fillRect(kbX - 0.08, kbY - 0.06, kbW + 0.16, kbH + 0.12);

    M.roundRectPath(ctx, kbX, kbY, kbW, kbH, 0.022);
    ctx.fillStyle = '#252a38';
    ctx.fill();
    ctx.strokeStyle = '#3d4760';
    ctx.lineWidth = 0.008;
    ctx.stroke();

    // Crisp rows of keycaps with cyan ESC, warm amber ENTER, and subtle periodic key press light!
    const rows = 5;
    const cols = 14;
    const kw = (kbW - 0.05) / cols;
    const kh = (kbH - 0.05) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Spacebar span on bottom row
        if (r === 4 && c >= 4 && c <= 9) {
          if (c === 4) {
            ctx.fillStyle = '#363d52';
            M.roundRectPath(ctx, kbX + 0.025 + c * kw + 0.004, kbY + 0.025 + r * kh + 0.004, kw * 6 - 0.008, kh - 0.008, 0.006);
            ctx.fill();
          }
          continue;
        }
        let col = '#32384c';
        if (r === 0 && c === 0) col = '#4cd6f0';       // cyan ESC
        else if (r === 2 && c === cols - 1) col = '#f0a64c'; // amber ENTER
        else if (c === 0 || c === cols - 1) col = '#2a3042';
        ctx.fillStyle = col;
        M.roundRectPath(ctx, kbX + 0.025 + c * kw + 0.004, kbY + 0.025 + r * kh + 0.004, kw - 0.008, kh - 0.008, 0.006);
        ctx.fill();
      }
    }

    // Ergonomic Wireless Mouse right of keyboard
    ctx.save();
    ctx.translate(0.42, 0.59);
    ctx.fillStyle = '#282d3d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.068, 0.105, 0, 0, M.TAU);
    ctx.fill();
    ctx.strokeStyle = '#404963';
    ctx.lineWidth = 0.008;
    ctx.stroke();
    ctx.fillStyle = '#5ee8ff'; // scroll wheel glow
    ctx.fillRect(-0.008, -0.062, 0.016, 0.032);
    ctx.restore();

    // 8. OPEN SPIRAL NOTEBOOK (right of deskmat, lit by architect lamp!)
    ctx.save();
    ctx.translate(0.88, 0.66);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#ece3d0';
    M.roundRectPath(ctx, -0.18, -0.14, 0.36, 0.28, 0.012);
    ctx.fill();
    // Center crease + spiral rings
    ctx.strokeStyle = '#b8ad96';
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    ctx.moveTo(0, -0.14);
    ctx.lineTo(0, 0.14);
    ctx.stroke();
    // Left page sketch: logarithmic spiral!
    ctx.strokeStyle = '#334d7a';
    ctx.lineWidth = 0.007;
    ctx.beginPath();
    for (let a = 0; a < 9.5; a += 0.22) {
      const rr = a * 0.0072;
      const px = -0.09 + Math.cos(a) * rr;
      const py = -0.01 + Math.sin(a) * rr;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // Right page handwritten notes
    ctx.strokeStyle = 'rgba(55, 58, 74, 0.65)';
    ctx.lineWidth = 0.006;
    for (let nl = -0.09; nl <= 0.09; nl += 0.036) {
      ctx.beginPath();
      ctx.moveTo(0.025, nl);
      ctx.lineTo(0.145, nl);
      ctx.stroke();
    }
    // Resting pen
    ctx.strokeStyle = '#202636';
    ctx.lineWidth = 0.013;
    ctx.beginPath();
    ctx.moveTo(0.13, -0.13);
    ctx.lineTo(0.20, 0.11);
    ctx.stroke();
    ctx.restore();

    // 9. STEAMING CERAMIC COFFEE MUG (right side of desk, warm & alive!)
    const mugX = 0.66;
    const mugY = 0.38;
    // Mug shadow
    ctx.fillStyle = 'rgba(10, 8, 12, 0.42)';
    ctx.beginPath();
    ctx.ellipse(mugX + 0.015, mugY + 0.068, 0.09, 0.032, 0, 0, M.TAU);
    ctx.fill();
    // Handle
    ctx.strokeStyle = '#2f5c78';
    ctx.lineWidth = 0.022;
    ctx.beginPath();
    ctx.arc(mugX + 0.072, mugY, 0.042, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    // Cup body
    M.roundRectPath(ctx, mugX - 0.072, mugY - 0.072, 0.144, 0.148, 0.024);
    const mugGrad = ctx.createLinearGradient(mugX - 0.07, mugY, mugX + 0.07, mugY);
    mugGrad.addColorStop(0, '#22455e');
    mugGrad.addColorStop(0.65, '#3b7396');
    mugGrad.addColorStop(1, '#1d394d');
    ctx.fillStyle = mugGrad;
    ctx.fill();
    // Coffee liquid rim
    ctx.fillStyle = '#3b2013';
    ctx.beginPath();
    ctx.ellipse(mugX, mugY - 0.068, 0.066, 0.022, 0, 0, M.TAU);
    ctx.fill();
    ctx.strokeStyle = '#89b9d6';
    ctx.lineWidth = 0.008;
    ctx.stroke();

    // Animated periodic rising steam curls from coffee mug!
    for (let st = 0; st < 3; st++) {
      const cyc = M.pCycle(t, 12, st * 0.333);
      const fade = Math.sin(cyc * Math.PI);
      const baseY = mugY - 0.09 - cyc * 0.24;
      const sx0 = mugX - 0.025 + st * 0.025;
      ctx.strokeStyle = `rgba(240, 232, 220, ${(0.34 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.014;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx0, baseY + 0.07);
      ctx.quadraticCurveTo(
        sx0 + Math.sin(cyc * M.TAU + st) * 0.032,
        baseY + 0.02,
        sx0 - Math.sin(cyc * M.TAU + st) * 0.024,
        baseY - 0.04
      );
      ctx.stroke();
    }

    // 10. TERRACOTTA SUCCULENT POT & STUDIO HEADPHONES (left side of desk)
    // Potted succulent
    const potX = -0.98;
    const potY = 0.42;
    ctx.fillStyle = '#a85a3d';
    ctx.beginPath();
    ctx.moveTo(potX - 0.065, potY - 0.03);
    ctx.lineTo(potX + 0.065, potY - 0.03);
    ctx.lineTo(potX + 0.050, potY + 0.08);
    ctx.lineTo(potX - 0.050, potY + 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c46c4b';
    ctx.fillRect(potX - 0.072, potY - 0.048, 0.144, 0.024);
    // Succulent rosette leaves
    const leafColors = ['#458a62', '#5aa677', '#6ec48c'];
    for (let a = 0; a < 7; a++) {
      const ang = -Math.PI + (a / 6) * Math.PI;
      ctx.save();
      ctx.translate(potX, potY - 0.048);
      ctx.rotate(ang + Math.PI * 0.5);
      ctx.fillStyle = leafColors[a % leafColors.length];
      ctx.beginPath();
      ctx.ellipse(0, -0.048, 0.022, 0.052, 0, 0, M.TAU);
      ctx.fill();
      ctx.restore();
    }

    // Headphones resting on far-left desk
    ctx.strokeStyle = '#333d54';
    ctx.lineWidth = 0.024;
    ctx.beginPath();
    ctx.arc(-0.84, 0.72, 0.105, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
    ctx.fillStyle = '#202636';
    ctx.beginPath();
    ctx.ellipse(-0.94, 0.75, 0.035, 0.055, 0.2, 0, M.TAU);
    ctx.ellipse(-0.74, 0.75, 0.035, 0.055, -0.2, 0, M.TAU);
    ctx.fill();

    // Cozy warm room vignette framing interior edges right up to the apartment window curtains
    ctx.fillStyle = '#141728';
    ctx.fillRect(-2.65, -2.0, 0.45, 4.0);
    ctx.fillRect(2.20, -2.0, 0.45, 4.0);
    // Soft curtain folds along far left & right inside window
    ctx.fillStyle = '#1f253c';
    ctx.fillRect(-2.32, -2.0, 0.18, 4.0);
    ctx.fillRect(2.14, -2.0, 0.18, 4.0);

    ctx.restore();
  }

  OZ.Scenes = OZ.Scenes || {};
  OZ.Scenes.MonitorDesk = {
    getMonitorScreenRect,
    drawMonitor,
    drawDeskRoom,
  };
})(window);
