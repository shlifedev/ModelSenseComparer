/* ============================================================================
 * layers/room.js — Pixel Character's Eye (exact pierced pupil opening framing
 *   the live Einstein-Ring Cosmic Web!), charming full-face Pixel Hero on a
 *   rainy neon rooftop, RGB LCD subpixel matrix, and unified Room + Desk +
 *   Monitor geometry where the MONITOR ALWAYS RESTS PHYSICALLY ON THE DESK!
 *
 * All Room/Desk/Monitor coordinates live in one shared room-local coordinate
 * space (`roomX, roomY, roomW, roomH`) so the monitor never floats or drifts!
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});
  const {
    ANCHORS, TWO_PI, mulberry32, clamp, lerp, smoothstep,
    periodicPhase, relLogOf, rgba, roundRectPath,
  } = Z;

  // Shared physical proportions in room-local [0..1] coordinates!
  // Monitor sits dead-center on the desk surface (y = 0.68).
  const MON_CENTER_X = 0.50;
  const MON_CENTER_Y = 0.50; // Keeps hero's right eye locked on screen center (0.5, 0.5)!
  const MON_W_FRAC = 0.275;  // Monitor screen width = 27.5% of room window width!
  const MON_H_FRAC = MON_W_FRAC * (9 / 16) * (16 / 9); // wait: keep exact 16:9 inside 16:9 room -> same fraction!
  // Room aspect is 16:9, so monitor width fraction = monitor height fraction = 0.275!

  const bookSpines = [];
  const glassDrops = [];
  const pixelRain = [];
  const pixelTowers = [];

  (function buildRoomData() {
    const r = mulberry32(4419);
    const bookCols = ['#c85c5c', '#5b8fa8', '#d9a456', '#5e9678', '#8c6aa8', '#d47c58', '#466a8c', '#c9b48a'];
    for (let shelf = 0; shelf < 3; shelf++) {
      let x = 0;
      while (x < 0.92) {
        const bw = 0.042 + r() * 0.046;
        const bh = 0.56 + r() * 0.34;
        bookSpines.push({
          shelf, x, w: bw, h: bh,
          col: bookCols[Math.floor(r() * bookCols.length)],
          stripe: r() > 0.35,
        });
        x += bw + 0.008;
      }
    }

    for (let i = 0; i < 46; i++) {
      glassDrops.push({
        x: r(),
        y0: r(),
        cycles: 3 + Math.floor(r() * 5),
        r: 0.0022 + r() * 0.0026,
        trail: 0.035 + r() * 0.095,
      });
    }

    for (let i = 0; i < 40; i++) {
      pixelRain.push({
        x: Math.floor(r() * 64),
        y0: r(),
        cycles: 14 + Math.floor(r() * 10),
        len: 2 + Math.floor(r() * 3),
      });
    }

    for (let i = 0; i < 12; i++) {
      const tw = 4 + Math.floor(r() * 5);
      const th = 8 + Math.floor(r() * 14);
      const wins = [];
      for (let wy = 1; wy < th - 1; wy += 2) {
        for (let wx = 1; wx < tw - 1; wx += 2) {
          if (r() > 0.42) {
            wins.push({ wx, wy, col: r() > 0.65 ? '#5ae8ff' : r() > 0.35 ? '#ffd078' : '#ff7b8d' });
          }
        }
      }
      pixelTowers.push({ x: i * 5.6 - 1, w: tw, h: th, wins });
    }
  })();

  // Compute exact unified Room rect (matches city.js hero window cutout 1:1!)
  function getRoomRect(w, h, camL) {
    const roomScale = Math.pow(10, -relLogOf(camL, ANCHORS.ROOM));
    const roomW = w * 0.90 * roomScale;
    const roomH = roomW * (9 / 16);
    const rx = w * 0.5 - roomW * 0.5;
    const ry = h * 0.5 - roomH * 0.5;
    return { rx, ry, roomW, roomH };
  }

  // --------------------------------------------------------------------------
  // 1. Messy Developer's Desk & Cozy Room (behind Monitor, inside Window!)
  // --------------------------------------------------------------------------
  function drawRoomAndDesk(ctx, w, h, t, camL, winQuad) {
    if (camL < 1.15 || camL > 4.05) return;
    const vis = smoothstep(1.15, 1.48, camL) * smoothstep(4.05, 3.25, camL);
    if (vis <= 0.005) return;

    const { rx, ry, roomW, roomH } = getRoomRect(w, h, camL);

    ctx.save();
    ctx.globalAlpha = vis;

    // Clip to exact 3D projected window quad when pulling outside & pitching upward!
    if (winQuad && camL > 2.22) {
      ctx.beginPath();
      ctx.moveTo(winQuad[0].x, winQuad[0].y);
      ctx.lineTo(winQuad[1].x, winQuad[1].y);
      ctx.lineTo(winQuad[2].x, winQuad[2].y);
      ctx.lineTo(winQuad[3].x, winQuad[3].y);
      ctx.closePath();
      ctx.clip();
    } else if (camL > 2.22) {
      ctx.beginPath();
      ctx.rect(rx, ry, roomW, roomH);
      ctx.clip();
    }

    // Back interior wall of cozy late-night studio
    const wall = ctx.createLinearGradient(rx, ry, rx, ry + roomH);
    wall.addColorStop(0.0, '#1e2536');
    wall.addColorStop(0.55, '#2d2e40');
    wall.addColorStop(1.0, '#3e2d26');
    ctx.fillStyle = wall;
    ctx.fillRect(rx, ry, roomW, roomH);

    // Subtle vertical wooden paneling lines
    if (roomW > 80) {
      ctx.fillStyle = 'rgba(255, 188, 108, 0.045)';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(rx + roomW * (i / 6), ry, roomW * 0.004, roomH * 0.70);
      }
    }

    // Warm tungsten desk lamp glow filling room cleanly (bright enough to stand out from apartment facade!)
    const lampX = rx + roomW * 0.295;
    const lampY = ry + roomH * 0.36;
    const lampCone = ctx.createRadialGradient(lampX, lampY, roomW * 0.01, lampX + roomW * 0.14, lampY + roomH * 0.22, roomW * 0.50);
    lampCone.addColorStop(0.0, 'rgba(255, 228, 158, 0.62)');
    lampCone.addColorStop(0.35, 'rgba(255, 174, 82, 0.28)');
    lampCone.addColorStop(1.0, 'rgba(255, 140, 48, 0)');
    ctx.fillStyle = lampCone;
    ctx.fillRect(rx, ry, roomW, roomH);

    // Bookshelf (left wall)
    const bsX = rx + roomW * 0.03;
    const bsY = ry + roomH * 0.14;
    const bsW = roomW * 0.20;
    const bsH = roomH * 0.53;
    ctx.fillStyle = '#241a18';
    ctx.fillRect(bsX, bsY, bsW, bsH);
    for (let s = 0; s < 3; s++) {
      ctx.fillStyle = '#4d3428';
      ctx.fillRect(bsX, bsY + bsH * ((s + 1) / 3) - bsH * 0.025, bsW, bsH * 0.028);
    }
    for (let i = 0; i < bookSpines.length; i++) {
      const bk = bookSpines[i];
      const shH = bsH / 3;
      const bx = bsX + bsW * 0.04 + bk.x * bsW * 0.92;
      const by = bsY + (bk.shelf + 1) * shH - bsH * 0.025 - bk.h * shH * 0.85;
      ctx.fillStyle = bk.col;
      ctx.fillRect(bx, by, bk.w * bsW * 0.92, bk.h * shH * 0.85);
      if (bk.stripe && bsW > 28) {
        ctx.fillStyle = 'rgba(255,248,228,0.48)';
        ctx.fillRect(bx + 1, by + bk.h * shH * 0.18, bk.w * bsW * 0.92 - 2, 1.5);
      }
    }

    // Poster & Corkboard (right wall)
    const poX = rx + roomW * 0.74;
    const poY = ry + roomH * 0.14;
    const poW = roomW * 0.14;
    const poH = roomH * 0.26;
    ctx.fillStyle = '#182b42';
    ctx.fillRect(poX, poY, poW, poH);
    ctx.strokeStyle = '#607694';
    ctx.lineWidth = Math.max(0.8, roomW * 0.002);
    ctx.strokeRect(poX, poY, poW, poH);
    ctx.fillStyle = '#ffcb6b';
    ctx.beginPath();
    ctx.arc(poX + poW * 0.65, poY + poH * 0.28, poW * 0.14, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#38d4be';
    ctx.beginPath();
    ctx.moveTo(poX, poY + poH);
    ctx.lineTo(poX + poW * 0.42, poY + poH * 0.52);
    ctx.lineTo(poX + poW, poY + poH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#825d3e';
    ctx.fillRect(poX - roomW * 0.01, poY + poH + roomH * 0.04, poW * 1.15, roomH * 0.18);
    ctx.fillStyle = '#f8e28c';
    ctx.fillRect(poX + poW * 0.08, poY + poH + roomH * 0.06, poW * 0.28, roomH * 0.055);
    ctx.fillStyle = '#a8e6ff';
    ctx.fillRect(poX + poW * 0.44, poY + poH + roomH * 0.075, poW * 0.34, roomH * 0.055);
    ctx.fillStyle = '#ffb0b8';
    ctx.fillRect(poX + poW * 0.22, poY + poH + roomH * 0.135, poW * 0.30, roomH * 0.055);

    // Desk Surface — sits RIGHT beneath the monitor stand base (`y = 0.695`)!
    const deskY = ry + roomH * 0.695;
    const deskH = roomH * 0.305;
    const deskGrad = ctx.createLinearGradient(0, deskY, 0, deskY + deskH);
    deskGrad.addColorStop(0.0, '#6a452e');
    deskGrad.addColorStop(0.28, '#523421');
    deskGrad.addColorStop(1.0, '#2e1d14');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(rx, deskY, roomW, deskH);
    ctx.fillStyle = 'rgba(255, 206, 134, 0.28)';
    ctx.fillRect(rx, deskY, roomW, Math.max(1.5, roomH * 0.005));

    // Desk Lamp (arm resting firmly on desk surface!)
    ctx.strokeStyle = '#dca462';
    ctx.lineWidth = Math.max(1.2, roomW * 0.007);
    ctx.beginPath();
    ctx.moveTo(rx + roomW * 0.255, deskY + deskH * 0.06);
    ctx.lineTo(rx + roomW * 0.235, ry + roomH * 0.47);
    ctx.lineTo(lampX, lampY);
    ctx.stroke();
    ctx.fillStyle = '#2d3544';
    ctx.fillRect(rx + roomW * 0.235, deskY + deskH * 0.03, roomW * 0.042, deskH * 0.05);
    ctx.fillStyle = '#e08e45';
    ctx.beginPath();
    ctx.arc(lampX, lampY, roomW * 0.024, Math.PI, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#fff2c2';
    ctx.beginPath();
    ctx.arc(lampX, lampY + roomW * 0.004, roomW * 0.014, 0, TWO_PI);
    ctx.fill();

    // Desk Mat directly under Monitor + Keyboard + Mouse
    roundRectPath(ctx, rx + roomW * 0.30, deskY + deskH * 0.08, roomW * 0.40, deskH * 0.46, roomW * 0.012);
    ctx.fillStyle = '#181f2b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 168, 208, 0.28)';
    ctx.lineWidth = Math.max(0.7, roomW * 0.0016);
    ctx.stroke();

    // Mechanical Keyboard (coral ESC, teal ENTER!)
    const kbX = rx + roomW * 0.355;
    const kbY = deskY + deskH * 0.17;
    const kbW = roomW * 0.22;
    const kbH = deskH * 0.22;
    roundRectPath(ctx, kbX, kbY, kbW, kbH, kbH * 0.12);
    ctx.fillStyle = '#262d3d';
    ctx.fill();
    for (let kr = 0; kr < 4; kr++) {
      for (let kc = 0; kc < 12; kc++) {
        const kx = kbX + kbW * (0.04 + kc * 0.077);
        const ky = kbY + kbH * (0.14 + kr * 0.20);
        const kw = kbW * (kr === 3 && kc === 4 ? 0.23 : 0.064);
        if (kr === 3 && kc > 4 && kc < 8) continue;
        if (kr === 0 && kc === 0) ctx.fillStyle = '#ff6e78';
        else if (kr === 2 && kc === 11) ctx.fillStyle = '#38d4be';
        else ctx.fillStyle = '#53607c';
        ctx.fillRect(kx, ky, kw, kbH * 0.14);
      }
    }

    // Wireless Mouse
    roundRectPath(ctx, rx + roomW * 0.615, deskY + deskH * 0.23, roomW * 0.036, deskH * 0.16, roomW * 0.015);
    ctx.fillStyle = '#363f54';
    ctx.fill();
    ctx.fillStyle = '#5ee8ff';
    ctx.fillRect(rx + roomW * 0.631, deskY + deskH * 0.255, roomW * 0.004, deskH * 0.032);

    // Side Open Laptop with syntax-highlighted code
    const lapX = rx + roomW * 0.72;
    const lapY = deskY - roomH * 0.105;
    const lapW = roomW * 0.165;
    const lapH = roomH * 0.145;
    roundRectPath(ctx, lapX, lapY, lapW, lapH, lapW * 0.04);
    ctx.fillStyle = '#1b2230';
    ctx.fill();
    ctx.strokeStyle = '#485878';
    ctx.lineWidth = Math.max(0.8, roomW * 0.002);
    ctx.stroke();
    const codeCols = ['#5ee8ff', '#ffcb6b', '#c792ea', '#82aaff', '#c3e88d'];
    for (let li = 0; li < 6; li++) {
      ctx.fillStyle = codeCols[li % codeCols.length];
      ctx.fillRect(lapX + lapW * (0.09 + (li % 2) * 0.07), lapY + lapH * (0.14 + li * 0.13), lapW * (0.34 + (li % 3) * 0.14), lapH * 0.055);
    }
    ctx.fillStyle = '#2d374c';
    ctx.fillRect(lapX - lapW * 0.06, lapY + lapH, lapW * 1.12, deskH * 0.08);

    // Coffee Mug + curling animated Steam
    const mugX = rx + roomW * 0.295;
    const mugY = deskY + deskH * 0.06;
    const mugW = roomW * 0.042;
    const mugH = deskH * 0.21;
    ctx.fillStyle = '#ece2d6';
    roundRectPath(ctx, mugX, mugY, mugW, mugH, mugW * 0.14);
    ctx.fill();
    ctx.strokeStyle = '#ece2d6';
    ctx.lineWidth = Math.max(1.2, mugW * 0.18);
    ctx.beginPath();
    ctx.arc(mugX + mugW, mugY + mugH * 0.48, mugH * 0.26, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    if (roomW > 40) {
      ctx.strokeStyle = 'rgba(255, 244, 224, 0.40)';
      ctx.lineWidth = Math.max(1, mugW * 0.08);
      ctx.lineCap = 'round';
      for (let si = 0; si < 2; si++) {
        const ph = periodicPhase(t, 12, si * Math.PI);
        const wave = Math.sin(ph) * mugW * 0.22;
        ctx.beginPath();
        ctx.moveTo(mugX + mugW * (0.35 + si * 0.3), mugY - mugH * 0.08);
        ctx.quadraticCurveTo(
          mugX + mugW * (0.35 + si * 0.3) + wave, mugY - mugH * 0.48,
          mugX + mugW * (0.35 + si * 0.3) - wave * 0.7, mugY - mugH * 0.90
        );
        ctx.stroke();
      }
    }

    // Ramen Cup + Wooden Chopsticks
    const ramX = rx + roomW * 0.185;
    const ramY = deskY + deskH * 0.09;
    const ramW = roomW * 0.056;
    const ramH = deskH * 0.22;
    ctx.fillStyle = '#e45850';
    ctx.beginPath();
    ctx.moveTo(ramX, ramY);
    ctx.lineTo(ramX + ramW, ramY);
    ctx.lineTo(ramX + ramW * 0.86, ramY + ramH);
    ctx.lineTo(ramX + ramW * 0.14, ramY + ramH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f0dc';
    ctx.fillRect(ramX + ramW * 0.04, ramY + ramH * 0.25, ramW * 0.92, ramH * 0.22);
    ctx.strokeStyle = '#d9b482';
    ctx.lineWidth = Math.max(1, ramW * 0.06);
    ctx.beginPath();
    ctx.moveTo(ramX - ramW * 0.15, ramY - ramH * 0.26);
    ctx.lineTo(ramX + ramW * 1.15, ramY + ramH * 0.08);
    ctx.stroke();

    // Small Succulent Plant
    const potX = rx + roomW * 0.095;
    const potY = deskY + deskH * 0.11;
    ctx.fillStyle = '#b86848';
    ctx.fillRect(potX, potY, roomW * 0.040, deskH * 0.16);
    ctx.fillStyle = '#52b886';
    ctx.beginPath();
    ctx.ellipse(potX + roomW * 0.020, potY - deskH * 0.03, roomW * 0.025, deskH * 0.075, -0.35, 0, TWO_PI);
    ctx.ellipse(potX + roomW * 0.024, potY - deskH * 0.04, roomW * 0.023, deskH * 0.07, 0.45, 0, TWO_PI);
    ctx.fill();

    // Sketchpad with doodle of the pixel character's eye
    const skX = rx + roomW * 0.665;
    const skY = deskY + deskH * 0.34;
    ctx.save();
    ctx.translate(skX, skY);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#ede6d8';
    ctx.fillRect(0, 0, roomW * 0.082, deskH * 0.22);
    ctx.strokeStyle = '#385878';
    ctx.lineWidth = Math.max(0.8, roomW * 0.002);
    ctx.strokeRect(roomW * 0.017, deskH * 0.05, roomW * 0.046, deskH * 0.10);
    ctx.fillStyle = '#24b8b0';
    ctx.beginPath();
    ctx.arc(roomW * 0.040, deskH * 0.10, roomW * 0.011, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Headphones on desk right
    const hpX = rx + roomW * 0.885;
    const hpY = deskY + deskH * 0.15;
    ctx.strokeStyle = '#263042';
    ctx.lineWidth = Math.max(1.5, roomW * 0.007);
    ctx.beginPath();
    ctx.arc(hpX, hpY, roomW * 0.025, Math.PI, TWO_PI);
    ctx.stroke();
    ctx.fillStyle = '#384660';
    ctx.fillRect(hpX - roomW * 0.031, hpY - 2, roomW * 0.014, deskH * 0.14);
    ctx.fillRect(hpX + roomW * 0.017, hpY - 2, roomW * 0.014, deskH * 0.14);

    // Sleeping Tabby Cat curled on interior windowsill ledge
    const catX = rx + roomW * 0.785;
    const catY = ry + roomH * 0.915;
    const breath = 1.0 + Math.sin(periodicPhase(t, 12, 0.2)) * 0.045;
    ctx.fillStyle = '#c88c56';
    ctx.beginPath();
    ctx.ellipse(catX, catY, roomW * 0.054, roomH * 0.052 * breath, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#82522d';
    ctx.fillRect(catX - roomW * 0.02, catY - roomH * 0.04, roomW * 0.01, roomH * 0.042);
    ctx.fillRect(catX + roomW * 0.004, catY - roomH * 0.042, roomW * 0.01, roomH * 0.044);
    ctx.fillStyle = '#d49a62';
    ctx.beginPath();
    ctx.arc(catX - roomW * 0.046, catY - roomH * 0.01, roomW * 0.021, 0, TWO_PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(catX - roomW * 0.062, catY - roomH * 0.025);
    ctx.lineTo(catX - roomW * 0.056, catY - roomH * 0.062);
    ctx.lineTo(catX - roomW * 0.042, catY - roomH * 0.032);
    ctx.fill();
    const tailWag = Math.sin(periodicPhase(t, 6, 0.7)) * roomW * 0.01;
    ctx.strokeStyle = '#9e683a';
    ctx.lineWidth = Math.max(1.2, roomW * 0.010);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(catX + roomW * 0.044, catY + roomH * 0.015);
    ctx.quadraticCurveTo(catX + roomW * 0.075, catY + roomH * 0.03 + tailWag, catX + roomW * 0.062, catY - roomH * 0.02);
    ctx.stroke();

    // Foreground chair hoodie corner (left)
    ctx.fillStyle = '#202b40';
    roundRectPath(ctx, rx + roomW * 0.07, ry + roomH * 0.80, roomW * 0.16, roomH * 0.24, roomW * 0.04);
    ctx.fill();

    // ------------------------------------------------------------------------
    // Sliding Rain-Streaked Glass (sleek translucent raindrops, NO lollipops!)
    // ------------------------------------------------------------------------
    if (camL > 2.04) {
      const glassVis = smoothstep(2.04, 2.38, camL);
      ctx.fillStyle = rgba(132, 186, 232, 0.06 * glassVis);
      ctx.fillRect(rx, ry, roomW, roomH);

      for (let i = 0; i < glassDrops.length; i++) {
        const d = glassDrops[i];
        const py = ((d.y0 + (d.cycles * t) / 90.0) % 1.0) * roomH + ry;
        const px = rx + d.x * roomW;
        const tTop = Math.max(ry, py - d.trail * roomH);
        const sg = ctx.createLinearGradient(px, tTop, px, py);
        sg.addColorStop(0.0, rgba(188, 226, 255, 0));
        sg.addColorStop(1.0, rgba(208, 236, 255, 0.34 * glassVis));
        ctx.strokeStyle = sg;
        ctx.lineWidth = clamp(roomW * 0.0014, 0.55, 1.3);
        ctx.beginPath();
        ctx.moveTo(px, tTop);
        ctx.lineTo(px, py);
        ctx.stroke();

        // Sleek elongated translucent teardrop bead
        const dr = clamp(d.r * roomW, 0.7, 2.6);
        ctx.fillStyle = rgba(218, 240, 255, 0.36 * glassVis);
        ctx.beginPath();
        ctx.ellipse(px, py, dr * 0.55, dr * 1.15, 0, 0, TWO_PI);
        ctx.fill();
      }

      // Vertical sliding aluminum mullion + balcony safety bar + outer frame
      ctx.strokeStyle = rgba(30, 42, 62, 0.90 * glassVis);
      ctx.lineWidth = clamp(roomW * 0.015, 1.0, 10);
      ctx.beginPath();
      ctx.moveTo(rx + roomW * 0.695, ry);
      ctx.lineTo(rx + roomW * 0.695, ry + roomH);
      ctx.stroke();

      ctx.strokeStyle = rgba(26, 36, 52, 0.85 * glassVis);
      ctx.lineWidth = clamp(roomH * 0.020, 1.0, 7);
      ctx.beginPath();
      ctx.moveTo(rx, ry + roomH * 0.89);
      ctx.lineTo(rx + roomW, ry + roomH * 0.89);
      ctx.stroke();

      ctx.strokeStyle = rgba(48, 64, 92, 0.95 * glassVis);
      ctx.lineWidth = clamp(roomW * 0.024, 1.2, 14);
      ctx.strokeRect(rx, ry, roomW, roomH);
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 2. Monitor + Pixel Rooftop Game + Pierced Pixel Eye (glued to room rect!)
  // --------------------------------------------------------------------------
  function drawPixelGameAndEye(ctx, w, h, t, camL, winQuad) {
    const nearLoopEnd = camL > 23.6;
    const relEye = relLogOf(camL, ANCHORS.EYE);
    const effectiveRel = nearLoopEnd ? camL - Z.LOG_SPAN : relEye;

    const minDim = Math.min(w, h);
    // Exact pupil hole radius matching cosmic.js drawCosmicWebAndOrb (orbUnit * 0.48 at t=0!)
    const basePupilR = minDim * 1.05 * Math.pow(10, -0.45) * 0.48;
    const s = Math.pow(10, -effectiveRel);
    const pR = basePupilR * s;
    const px = pR * 0.5;
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Unified Monitor screen rect locked directly to ROOM geometry!
    const { rx, ry, roomW, roomH } = getRoomRect(w, h, camL);
    const vpW = nearLoopEnd ? w : roomW * MON_W_FRAC;
    const vpH = nearLoopEnd ? h : roomH * MON_H_FRAC;
    const vpX = nearLoopEnd ? 0 : rx + roomW * MON_CENTER_X - vpW * 0.5;
    const vpY = nearLoopEnd ? 0 : ry + roomH * MON_CENTER_Y - vpH * 0.5;

    if (camL > 3.9 && !nearLoopEnd) return;

    // Draw Monitor Bezel & Stand (stand base ALWAYS sits right on deskY = ry + roomH * 0.695!)
    const monVis = (!nearLoopEnd) ? smoothstep(1.18, 1.48, camL) * smoothstep(3.85, 3.15, camL) : 0;
    if (monVis > 0.01) {
      drawMonitorHousing(ctx, vpX, vpY, vpW, vpH, ry + roomH * 0.695, roomH * 0.305, monVis, t);
    }

    // Clip game world to monitor screen (or full screen when zoomed tightly inside eye)
    ctx.save();
    ctx.beginPath();
    if (!nearLoopEnd && camL >= 1.15) {
      ctx.rect(vpX, vpY, vpW, vpH);
    } else {
      ctx.rect(0, 0, w, h);
    }
    const holeVis = (nearLoopEnd || camL < 1.25);
    if (holeVis && pR > 1.0) {
      ctx.moveTo(cx + pR, cy);
      ctx.arc(cx, cy, pR, 0, TWO_PI, true);
    }
    ctx.clip('evenodd');

    // Deep slate pixel night sky inside monitor
    const skyGrad = ctx.createLinearGradient(vpX, vpY, vpX, vpY + vpH);
    skyGrad.addColorStop(0.0, '#0a1428');
    skyGrad.addColorStop(0.55, '#132440');
    skyGrad.addColorStop(1.0, '#1d324d');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(vpX, vpY, vpW, vpH);

    // Smoothly fade the hero rooftop game IN right behind the shrinking eye (zero ghostly scarf slabs!)
    const sceneVis = nearLoopEnd ? 0 : smoothstep(0.68, 1.02, camL);
    if (sceneVis > 0.01) {
      ctx.save();
      ctx.globalAlpha = sceneVis;
      const gPx = Math.max(0.18, vpW / 92);
      // Wait until the opening eye shrinks near hero scale before fading rooftop actors in
      const heroBodyVis = smoothstep(0.92, 1.24, camL);
      const roofY = cy + vpH * 0.14;

      // Pixel rooftop towers & glowing windows (smoothly fade in as eye pulls back!)
      ctx.save();
      ctx.globalAlpha = sceneVis * heroBodyVis;
      // Pixel crescent moon
      ctx.fillStyle = '#e8f4ff';
      ctx.fillRect(vpX + vpW * 0.76, vpY + vpH * 0.16, gPx * 6, gPx * 6);
      ctx.fillStyle = '#101f38';
      ctx.fillRect(vpX + vpW * 0.76 + gPx * 2.2, vpY + vpH * 0.16, gPx * 4, gPx * 4);

      for (let i = 0; i < pixelTowers.length; i++) {
        const tw = pixelTowers[i];
        const tx = vpX + (tw.x + 12) * gPx * 1.15;
        const ty = roofY - tw.h * gPx;
        ctx.fillStyle = i % 2 === 0 ? '#0f1c34' : '#142642';
        ctx.fillRect(tx, ty, tw.w * gPx * 1.15, tw.h * gPx);
        for (let j = 0; j < tw.wins.length; j++) {
          const wn = tw.wins[j];
          ctx.fillStyle = wn.col;
          ctx.fillRect(tx + wn.wx * gPx, ty + wn.wy * gPx, gPx, gPx);
        }
      }
      ctx.restore();

      // Wet rooftop tiles & neon puddle reflections
      ctx.fillStyle = '#1a2b42';
      ctx.fillRect(vpX, roofY, vpW, Math.max(0, vpY + vpH - roofY));
      ctx.fillStyle = '#2d4b6e';
      ctx.fillRect(vpX, roofY, vpW, Math.max(1.2, gPx * 1.2));

      const glowPulse = 0.78 + 0.22 * Math.sin(periodicPhase(t, 4, 0.3));
      const sway = Math.sin(periodicPhase(t, 9, 0.2)) * gPx * 0.5;

      // Pixel Hero silhouette standing cleanly on rooftop (smoothly emerges as eye zooms into hero's head!)
      if (heroBodyVis > 0.01) {
        ctx.save();
        ctx.globalAlpha = sceneVis * heroBodyVis;
        const hx = cx;
        const hy = roofY;
        ctx.fillStyle = rgba(255, 200, 102, 0.34 * glowPulse);
        ctx.fillRect(hx + gPx * 2, hy + gPx * 2.2, gPx * 8, gPx * 1.5);
        ctx.fillStyle = rgba(92, 232, 255, 0.26);
        ctx.fillRect(hx - gPx * 18, hy + gPx * 3.0, gPx * 9, gPx * 1.2);

        ctx.fillStyle = '#152036';
        ctx.fillRect(hx - gPx * 3.2, hy - gPx * 4.5, gPx * 6.4, gPx * 4.5);
        ctx.fillStyle = '#213454';
        ctx.fillRect(hx - gPx * 4.0, hy - gPx * 9.5, gPx * 8.0, gPx * 5.8);
        ctx.fillStyle = '#38d4be';
        ctx.fillRect(hx - gPx * 4.2, hy - gPx * 10.6, gPx * 8.4, gPx * 2.0);
        ctx.fillStyle = '#24a89c';
        ctx.fillRect(hx + gPx * 2.8 + sway, hy - gPx * 9.6, gPx * 2.2, gPx * 4.8);
        ctx.fillStyle = '#ff7b82';
        ctx.fillRect(hx + gPx * 2.8 + sway, hy - gPx * 5.6, gPx * 2.2, gPx * 1.0);
        ctx.fillStyle = '#131d32';
        ctx.fillRect(hx - gPx * 4.4, hy - gPx * 16.5, gPx * 8.8, gPx * 6.4);
        ctx.fillStyle = '#1e2f4f';
        ctx.fillRect(hx - gPx * 3.2, hy - gPx * 15.0, gPx * 6.4, gPx * 4.6);
        ctx.fillStyle = '#38d4be';
        ctx.fillRect(hx - gPx * 2.1, hy - gPx * 13.6, gPx * 1.4, gPx * 1.4);
        ctx.fillRect(hx + gPx * 0.7, hy - gPx * 13.6, gPx * 1.4, gPx * 1.4);
        ctx.fillStyle = '#e8fbff';
        ctx.fillRect(hx - gPx * 2.0, hy - gPx * 13.6, gPx * 0.6, gPx * 0.6);
        ctx.fillRect(hx + gPx * 0.8, hy - gPx * 13.6, gPx * 0.6, gPx * 0.6);

        const lx = hx + gPx * 6.2;
        const ly = hy - gPx * 6.0;
        const lg = ctx.createRadialGradient(lx, ly, gPx * 0.4, lx, ly, gPx * 8.0);
        lg.addColorStop(0.0, rgba(255, 224, 132, 0.76 * glowPulse));
        lg.addColorStop(0.45, rgba(255, 168, 72, 0.24 * glowPulse));
        lg.addColorStop(1.0, rgba(255, 168, 72, 0));
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, gPx * 8.0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffdf88';
        ctx.fillRect(lx - gPx * 1.1, ly - gPx * 1.1, gPx * 2.2, gPx * 2.4);
        ctx.restore();
      }

      // Rooftop neon sign
      if (heroBodyVis > 0.01) {
        ctx.save();
        ctx.globalAlpha = sceneVis * heroBodyVis;
        const nx = vpX + vpW * 0.16;
        const ny = roofY - gPx * 14;
        ctx.fillStyle = '#0d1b30';
        ctx.fillRect(nx, ny, gPx * 10, gPx * 5.8);
        ctx.fillStyle = '#ff7588';
        ctx.fillRect(nx + gPx, ny + gPx, gPx * 8, gPx * 1.1);
        ctx.fillStyle = '#5ee8ff';
        ctx.fillRect(nx + gPx, ny + gPx * 3.2, gPx * 5.5, gPx * 1.0);
        ctx.restore();
      }

      // Pixel rain inside monitor game (clamped pixel dimensions so NO giant bars near Eye scale!)
      if (heroBodyVis > 0.01) {
        ctx.fillStyle = rgba(162, 224, 255, 0.56 * heroBodyVis);
        for (let i = 0; i < pixelRain.length; i++) {
          const d = pixelRain[i];
          const py = ((d.y0 + (d.cycles * t) / 90.0) % 1.0) * vpH + vpY;
          const pxx = vpX + ((d.x * 1.15 - (py - vpY) / Math.max(1, vpH) * 0.1) % 1.0 + 1.0) % 1.0 * vpW;
          ctx.fillRect(pxx, py, clamp(gPx * 0.32, 0.8, 3.0), clamp(d.len * gPx, 2.0, 22.0));
        }
      }

      // Game HUD inside monitor
      const hudVis = smoothstep(0.95, 1.35, camL);
      if (hudVis > 0.05 && vpW > 110) {
        ctx.globalAlpha = sceneVis * hudVis * 0.9;
        for (let hi = 0; hi < 3; hi++) {
          ctx.fillStyle = hi < 2 ? '#ff6f80' : '#4a3044';
          ctx.fillRect(vpX + vpW * 0.03 + hi * vpW * 0.032, vpY + vpH * 0.05, vpW * 0.022, vpW * 0.022);
        }
        ctx.fillStyle = '#182c48';
        ctx.fillRect(vpX + vpW * 0.03, vpY + vpH * 0.105, vpW * 0.16, vpH * 0.025);
        ctx.fillStyle = '#ffcb6b';
        ctx.fillRect(vpX + vpW * 0.032, vpY + vpH * 0.109, vpW * 0.115, vpH * 0.017);

        ctx.fillStyle = 'rgba(206, 238, 255, 0.78)';
        ctx.font = 'bold ' + Math.max(8, Math.round(vpW * 0.022)) + 'px ui-monospace, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillText('CH.04  RAINY ROOF   60 FPS', vpX + vpW * 0.97, vpY + vpH * 0.085);
        ctx.textAlign = 'left';

        if (vpW > 160) {
          ctx.fillStyle = 'rgba(8, 16, 32, 0.76)';
          ctx.fillRect(vpX + vpW * 0.14, vpY + vpH * 0.83, vpW * 0.72, vpH * 0.115);
          ctx.strokeStyle = 'rgba(104, 214, 240, 0.55)';
          ctx.lineWidth = Math.max(1, vpW * 0.004);
          ctx.strokeRect(vpX + vpW * 0.14, vpY + vpH * 0.83, vpW * 0.72, vpH * 0.115);
          ctx.fillStyle = '#d8f2ff';
          ctx.font = Math.max(8, Math.round(vpW * 0.023)) + 'px ui-monospace, Menlo, monospace';
          ctx.fillText('> "...하늘이 눈동자 속에 담겨 있었다."', vpX + vpW * 0.165, vpY + vpH * 0.905);
        }
      }
      ctx.restore();
    }

    // Crisp Stepped PIXEL CHARACTER EYE (stays rich until camL ~ 0.92 so seamless handoff into full pixel rooftop!)
    const eyeFade = nearLoopEnd
      ? smoothstep(23.75, 24.55, camL)
      : smoothstep(1.04, 0.56, camL);
    if (eyeFade > 0.01 && px > 0.35) {
      ctx.save();
      ctx.globalAlpha = eyeFade;
      const tile = px * 0.55;
      const halfCols = 14;
      const halfRows = 9;
      for (let gy = -halfRows; gy <= halfRows; gy++) {
        for (let gx = -halfCols; gx <= halfCols; gx++) {
          const x = cx + gx * tile - tile * 0.5;
          const y = cy + gy * tile - tile * 0.5;
          const tx = gx * tile;
          const ty = gy * tile;
          const dist = Math.hypot(tx, ty);
          const ell = Math.hypot(tx / (tile * 13.5), ty / (tile * 8.2));
          if (dist < pR * 0.96) continue;

          let col = null;
          if (ell > 1.15) {
            col = (gy < -6 || Math.abs(gx) > 12) ? '#142038' : '#1e2c4a';
          } else if (ell > 0.96 || (gy <= -6 && Math.abs(gx) < 11)) {
            col = gy < 0 ? '#0d1428' : '#263858';
          } else if (dist > pR * 1.98) {
            col = gy < -2 ? '#b8d0e6' : '#d8eaf8';
          } else {
            const norm = (dist - pR) / (pR * 0.98);
            const ang = Math.atan2(ty, tx);
            const fiber = Math.sin(ang * 14 + gx * 0.4) * 0.5 + 0.5;
            if (norm > 0.84) col = '#0d324c';
            else if (norm > 0.62) col = fiber > 0.45 ? '#187c8f' : '#14627c';
            else if (norm > 0.34) col = fiber > 0.5 ? '#34d4c6' : '#22a8a8';
            else col = fiber > 0.45 ? '#6ef2e2' : '#40d8cc';
            if (gy > 2 && norm < 0.52 && norm > 0.12) {
              col = fiber > 0.4 ? '#9ae8cf' : '#58d8bd';
            }
          }
          if (col) {
            ctx.fillStyle = col;
            ctx.fillRect(x - 0.3, y - 0.3, tile + 0.6, tile + 0.6);
            if (tile > 10) {
              ctx.strokeStyle = 'rgba(4, 10, 24, 0.22)';
              ctx.lineWidth = Math.max(0.7, tile * 0.03);
              ctx.strokeRect(x, y, tile, tile);
            }
          }
        }
      }

      // Glossy catchlight pixels
      const clX = cx - pR * 0.62;
      const clY = cy - pR * 0.56;
      const clS = tile * 2.15;
      ctx.fillStyle = '#e8fbff';
      ctx.fillRect(clX - clS * 0.5, clY - clS * 0.5, clS, clS * 0.88);
      ctx.fillStyle = '#9ef4ff';
      ctx.fillRect(clX + clS * 0.52, clY - clS * 0.15, clS * 0.45, clS * 0.45);
      ctx.fillStyle = 'rgba(255, 224, 152, 0.85)';
      ctx.fillRect(cx + pR * 0.72, cy + pR * 0.52, tile * 1.15, tile * 1.15);
      ctx.restore();
    }

    // Subtle LCD/CRT RGB subpixel matrix while transitioning from Eye to Monitor
    const subVis = (!nearLoopEnd)
      ? smoothstep(0.65, 1.05, camL) * smoothstep(1.78, 1.35, camL)
      : 0;
    if (subVis > 0.02 && vpW > 120) {
      ctx.save();
      ctx.globalAlpha = subVis * 0.16;
      const pitchX = clamp(vpW / 120, 4, 22);
      for (let x = vpX; x < vpX + vpW; x += pitchX) {
        ctx.fillStyle = 'rgba(255,70,70,0.45)';
        ctx.fillRect(x, vpY, pitchX * 0.28, vpH);
        ctx.fillStyle = 'rgba(70,255,130,0.45)';
        ctx.fillRect(x + pitchX * 0.3, vpY, pitchX * 0.28, vpH);
        ctx.fillStyle = 'rgba(70,150,255,0.45)';
        ctx.fillRect(x + pitchX * 0.6, vpY, pitchX * 0.28, vpH);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      for (let y = vpY; y < vpY + vpH; y += Math.max(3, pitchX * 0.85)) {
        ctx.fillRect(vpX, y, vpW, Math.max(1, pitchX * 0.18));
      }
      ctx.restore();
    }

    ctx.restore();

    if (monVis > 0.05) {
      ctx.save();
      ctx.globalAlpha = monVis * 0.12;
      const sheen = ctx.createLinearGradient(vpX, vpY, vpX + vpW * 0.65, vpY + vpH * 0.85);
      sheen.addColorStop(0.0, 'rgba(255, 224, 178, 0.45)');
      sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.05)');
      sheen.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(vpX, vpY, vpW, vpH);
      ctx.restore();
    }
  }

  // Monitor housing whose stand base reaches EXACTLY onto deskY + tiny depth pad!
  function drawMonitorHousing(ctx, vx, vy, vw, vh, deskY, deskH, alpha, t) {
    const pad = vw * 0.04;
    const chin = vw * 0.068;
    const bx = vx - pad;
    const by = vy - pad;
    const bw = vw + pad * 2;
    const bh = vh + pad + chin;
    const baseBottom = Math.max(by + bh + chin * 0.9, deskY + deskH * 0.09);

    ctx.save();
    ctx.globalAlpha = alpha;
    const amb = ctx.createRadialGradient(vx + vw * 0.5, vy + vh * 0.5, vw * 0.25, vx + vw * 0.5, vy + vh * 0.5, vw * 0.9);
    amb.addColorStop(0.0, 'rgba(72, 198, 240, 0.26)');
    amb.addColorStop(1.0, 'rgba(20, 48, 86, 0)');
    ctx.fillStyle = amb;
    ctx.fillRect(bx - vw * 0.5, by - vh * 0.5, bw + vw, bh + vh);

    // Stand neck stretches cleanly from monitor chin directly into base on the desk surface!
    const neckTop = by + bh - 2;
    const neckH = Math.max(4, baseBottom - neckTop);
    ctx.fillStyle = '#1e2432';
    ctx.fillRect(vx + vw * 0.445, neckTop, vw * 0.11, neckH);
    roundRectPath(ctx, vx + vw * 0.29, baseBottom - chin * 0.28, vw * 0.42, chin * 0.36, chin * 0.14);
    ctx.fillStyle = '#2a3244';
    ctx.fill();

    // Outer matte bezel
    roundRectPath(ctx, bx, by, bw, bh, vw * 0.022);
    ctx.fillStyle = '#181c26';
    ctx.fill();
    ctx.strokeStyle = '#323c52';
    ctx.lineWidth = Math.max(1, vw * 0.005);
    ctx.stroke();

    // Power LED
    const ledPulse = 0.72 + 0.28 * Math.sin(periodicPhase(t, 6, 0.4));
    ctx.fillStyle = rgba(88, 245, 178, ledPulse);
    ctx.beginPath();
    ctx.arc(bx + bw - pad * 1.1, by + bh - chin * 0.48, Math.max(1.2, vw * 0.008), 0, TWO_PI);
    ctx.fill();

    // Yellow sticky note taped to bezel right edge
    if (vw > 40) {
      ctx.save();
      ctx.translate(bx + bw - pad * 0.2, vy + vh * 0.22);
      ctx.rotate(0.08);
      ctx.fillStyle = '#f6df7d';
      ctx.fillRect(0, 0, vw * 0.105, vw * 0.105);
      ctx.fillStyle = 'rgba(54, 42, 24, 0.65)';
      ctx.fillRect(vw * 0.015, vw * 0.022, vw * 0.072, vw * 0.009);
      ctx.fillRect(vw * 0.015, vw * 0.044, vw * 0.056, vw * 0.009);
      ctx.fillRect(vw * 0.015, vw * 0.066, vw * 0.068, vw * 0.009);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRoomAndEye(ctx, w, h, t, camL) {
    // Obtain exact 3D projected window quad when pulling out past building facade
    let winQuad = null;
    if (camL > 2.22 && camL < 4.05 && Z.getHeroWindowGeometry) {
      const geom = Z.getHeroWindowGeometry(w, h, camL);
      const { cam } = geom;
      const p0 = cam.project(-0.5, 0.28125, 0);
      const p1 = cam.project(0.5, 0.28125, 0);
      const p2 = cam.project(0.5, -0.28125, 0);
      const p3 = cam.project(-0.5, -0.28125, 0);
      if (p0 && p1 && p2 && p3) winQuad = [p0, p1, p2, p3];
    }

    drawRoomAndDesk(ctx, w, h, t, camL, winQuad);
    drawPixelGameAndEye(ctx, w, h, t, camL, winQuad);
  }

  Z.drawRoomAndEye = drawRoomAndEye;
})(window);
