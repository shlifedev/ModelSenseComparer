/* ============================================================================
 * layers/cosmic.js — Deep Space + Milky Way band, Oort Cloud & Heliopause,
 *   Silky Hubble-grade Interstellar Nebula (proper unit-transformed gradients,
 *   zero hard clipping seams!), Grand-Design Spiral Galaxy (4,200 crisp stars +
 *   layered soft arm clouds + tight photon-ringed singularity), Cosmic Web
 *   Supercluster (organic tapered filaments + unit-gradient galaxies),
 *   and the Einstein-Ring Glass Cornea (final loop link into the pupil!).
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});
  const {
    ANCHORS, TWO_PI, mulberry32, clamp, lerp, smoothstep,
    periodicPhase, periodicPulse, relLogOf, rgba,
  } = Z;

  const bgStars = [];
  const bgDust = [];
  const oortPoints = [];
  const oortRings = [];
  const nebulaBlobs = [];
  const nebulaStars = [];
  const nebulaFilaments = [];
  const galaxyArmPuffs = [];
  const galaxyStars = [];
  const galaxyDustPuffs = [];
  const galaxyKnots = [];
  const dwarfGalaxies = [];
  const webNodes = [];
  const webEdges = [];
  const webDust = [];
  const webFaintGalaxies = [];
  const corneaSpecks = [];

  // Helper: silky elliptical radial gradient with ZERO hard bounding-edge clipping!
  function drawSoftEllipse(ctx, x, y, rx, ry, rot, innerRgba, midRgba, outerRgba) {
    if (rx < 0.8 || ry < 0.8) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.0, innerRgba);
    g.addColorStop(0.45, midRgba);
    g.addColorStop(1.0, outerRgba);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  (function buildCosmicData() {
    // 1. Rich multi-color deep space starfield + diagonal Milky Way dust glow
    const r0 = mulberry32(1013);
    for (let i = 0; i < 680; i++) {
      // Mix 60% uniform sky + 40% clustered along subtle diagonal Milky Way band
      const inBand = i > 400;
      let sx, sy;
      if (inBand) {
        const u = (r0() - 0.5) * 1.3;
        const v = (r0() - 0.5 + (r0() - 0.5)) * 0.28;
        sx = u * 0.86 - v * 0.50;
        sy = u * 0.50 + v * 0.86;
      } else {
        sx = (r0() - 0.5) * 1.15;
        sy = (r0() - 0.5) * 1.15;
      }
      const temp = r0();
      let col;
      if (temp < 0.24) col = [142, 206, 255];
      else if (temp < 0.62) col = [238, 244, 255];
      else if (temp < 0.86) col = [255, 224, 174];
      else col = [255, 168, 162];
      bgStars.push({
        x: sx, y: sy,
        size: inBand ? 0.55 + Math.pow(r0(), 2.6) * 1.9 : 0.7 + Math.pow(r0(), 2.6) * 2.5,
        alpha: 0.35 + r0() * 0.65,
        phase: r0() * TWO_PI,
        cycles: 2 + Math.floor(r0() * 5),
        col,
        spike: r0() > 0.90,
      });
    }
    // Diagonal Milky Way glow puffs (always provides subtle luminous contrast across deep space!)
    for (let i = 0; i < 16; i++) {
      const u = (i / 15 - 0.5) * 1.15;
      const col = i % 3 === 0 ? [58, 128, 205] : i % 3 === 1 ? [118, 86, 185] : [48, 152, 188];
      bgDust.push({
        x: u * 0.84, y: u * 0.48 + (r0() - 0.5) * 0.14,
        rx: 0.18 + r0() * 0.14, ry: 0.08 + r0() * 0.08,
        rot: 0.52 + (r0() - 0.5) * 0.18, col,
        alpha: 0.11 + r0() * 0.07,
      });
    }

    // 2. Oort Cloud & Heliopause icy shell + concentric faint arcs
    const r1 = mulberry32(2047);
    for (let i = 0; i < 720; i++) {
      const a = r1() * TWO_PI;
      const d = 0.06 + Math.pow(r1(), 0.72) * 0.78;
      oortPoints.push({
        x: Math.cos(a) * d * 1.15,
        y: Math.sin(a) * d * 0.88,
        r: 0.65 + r1() * 2.1,
        alpha: 0.24 + r1() * 0.62,
        tint: r1(),
        phase: r1() * TWO_PI,
      });
    }
    for (let i = 0; i < 5; i++) {
      oortRings.push({
        rad: 0.18 + i * 0.125,
        start: r1() * TWO_PI,
        span: 1.4 + r1() * 1.8,
        col: i % 2 === 0 ? [84, 212, 245] : [146, 122, 240],
      });
    }

    // 3. Silky Hubble-like Interstellar Nebula (using unit-scaled ellipses — ZERO clipping lines!)
    const r2 = mulberry32(3091);
    const nebPalette = [
      [38, 168, 224],  // O-III teal
      [76, 94, 214],   // cosmic indigo
      [216, 76, 146],  // H-alpha rose
      [242, 152, 74],  // warm golden dust
      [56, 214, 188],  // emerald-cyan
    ];
    for (let i = 0; i < 64; i++) {
      const a = r2() * TWO_PI;
      const d = Math.pow(r2(), 0.68) * 0.64;
      nebulaBlobs.push({
        x: Math.cos(a) * d * 1.25,
        y: Math.sin(a) * d * 0.85,
        rx: 0.12 + r2() * 0.22,
        ry: 0.08 + r2() * 0.14,
        rot: r2() * Math.PI,
        col: nebPalette[Math.floor(r2() * nebPalette.length)],
        alpha: 0.09 + r2() * 0.11,
      });
    }
    // Bright thin glowing nebula ridges (tapered wisps, crisp detail when paused)
    for (let i = 0; i < 48; i++) {
      const a0 = r2() * TWO_PI;
      const d0 = 0.05 + r2() * 0.56;
      const len = 0.10 + r2() * 0.24;
      const x0 = Math.cos(a0) * d0 * 1.2;
      const y0 = Math.sin(a0) * d0 * 0.85;
      const dir = a0 + 1.0 + (r2() - 0.5) * 0.7;
      nebulaFilaments.push({
        x0, y0,
        cx: x0 + Math.cos(dir + 0.38) * len * 0.55,
        cy: y0 + Math.sin(dir + 0.38) * len * 0.55,
        x1: x0 + Math.cos(dir) * len,
        y1: y0 + Math.sin(dir) * len,
        w: 0.002 + r2() * 0.005,
        col: nebPalette[Math.floor(r2() * nebPalette.length)],
        alpha: 0.28 + r2() * 0.34,
      });
    }
    for (let i = 0; i < 420; i++) {
      const a = r2() * TWO_PI;
      const d = Math.pow(r2(), 0.78) * 0.76;
      nebulaStars.push({
        x: Math.cos(a) * d * 1.32,
        y: Math.sin(a) * d * 0.92,
        size: 0.6 + Math.pow(r2(), 2.4) * 2.5,
        alpha: 0.38 + r2() * 0.62,
        tint: r2(),
        phase: r2() * TWO_PI,
        cycles: 2 + Math.floor(r2() * 5),
      });
    }

    // 4. Grand-Design Spiral Galaxy — soft cloudy overlapping puffs along logarithmic arms
    //    + 3,800 crisp stars + subtle dust lane puffs (ZERO jagged thick polylines!)
    const r3 = mulberry32(4177);
    const numArms = 4;
    for (let arm = 0; arm < 2; arm++) {
      const baseA = arm * Math.PI;
      for (let s = 0; s < 58; s++) {
        const u = s / 57;
        const rad = 0.025 + Math.pow(u, 1.05) * 0.42;
        const ang = baseA + 3.25 * Math.log(1 + rad * 15.0);
        const coreMix = smoothstep(0.18, 0.02, rad);
        const col = coreMix > 0.5 ? [255, 206, 138] : u > 0.68 ? [82, 168, 255] : [88, 212, 245];
        galaxyArmPuffs.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad * 0.90,
          rx: 0.026 + u * 0.068,
          ry: 0.018 + u * 0.044,
          rot: ang + 1.15,
          col,
          alpha: (0.14 - u * 0.065) * (0.85 + r3() * 0.3),
        });
        // Inner dark sepia-indigo dust lane puff chain
        if (s > 3 && s < 48 && s % 2 === 0) {
          const da = ang - 0.17;
          galaxyDustPuffs.push({
            x: Math.cos(da) * rad,
            y: Math.sin(da) * rad * 0.90,
            rx: 0.016 + u * 0.032,
            ry: 0.008 + u * 0.015,
            rot: da + 1.15,
          });
        }
      }
    }
    for (let i = 0; i < 3800; i++) {
      const isBulge = i < 650;
      let rad, ang;
      if (isBulge) {
        rad = Math.pow(r3(), 1.65) * 0.13 + 0.012;
        ang = r3() * TWO_PI;
      } else {
        const isMajor = i < 2900;
        const arm = isMajor ? (i % 2) * 2 : ((i % 2) * 2 + 1);
        const t = Math.pow(r3(), isMajor ? 0.80 : 0.92);
        rad = 0.022 + t * 0.45;
        const twist = 3.25 * Math.log(1 + rad * 15.0);
        const spread = ((r3() - 0.5) + (r3() - 0.5)) * (0.16 + t * 0.34);
        ang = (arm / numArms) * TWO_PI + twist + spread;
      }
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad * 0.90;
      const coreW = smoothstep(0.18, 0.025, rad);
      const roseW = !isBulge && r3() > 0.89 && rad > 0.09;
      let col;
      if (roseW) col = [255, 118, 178];
      else if (coreW > 0.55) col = [255, 218, 152];
      else if (coreW > 0.25) col = [206, 232, 255];
      else col = r3() > 0.35 ? [96, 206, 255] : [132, 246, 224];
      galaxyStars.push({
        x, y,
        size: 0.55 + Math.pow(r3(), 2.8) * (coreW > 0.4 ? 2.4 : 1.75),
        alpha: (0.34 + r3() * 0.64) * (1 - smoothstep(0.39, 0.48, rad) * 0.65),
        col,
        phase: r3() * TWO_PI,
        cycles: 2 + Math.floor(r3() * 4),
      });
    }
    // Luminous H-II star-forming knots
    for (let i = 0; i < 64; i++) {
      const arm = i % 2 === 0 ? 0 : 2;
      const t = 0.14 + r3() * 0.78;
      const rad = 0.045 + t * 0.37;
      const ang = (arm / numArms) * TWO_PI + 3.25 * Math.log(1 + rad * 15.0) + (r3() - 0.5) * 0.18;
      galaxyKnots.push({
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad * 0.90,
        r: 0.014 + r3() * 0.030,
        col: r3() > 0.52 ? [255, 128, 184] : [82, 234, 255],
        alpha: 0.20 + r3() * 0.20,
      });
    }
    dwarfGalaxies.push(
      { x: 0.38, y: 0.27, rx: 0.056, ry: 0.032, rot: 0.4, col: [148, 212, 255] },
      { x: -0.41, y: 0.23, rx: 0.042, ry: 0.025, rot: -0.8, col: [255, 206, 148] },
      { x: 0.14, y: -0.40, rx: 0.034, ry: 0.020, rot: 1.1, col: [168, 240, 224] },
      { x: -0.28, y: -0.34, rx: 0.048, ry: 0.028, rot: 2.0, col: [195, 226, 255] }
    );

    // 5. Cosmic Web Supercluster (fits cleanly inside the Einstein-Ring Cornea!)
    const r4 = mulberry32(5521);
    webNodes.push({
      x: 0, y: 0, r: 0.042, type: 'spiral', rot: 0, col: [120, 225, 255], core: [255, 220, 150], isHome: true,
    });
    const ringCounts = [10, 18, 26, 36, 44];
    const ringRadii  = [0.105, 0.185, 0.268, 0.348, 0.422];
    for (let ri = 0; ri < ringCounts.length; ri++) {
      const cnt = ringCounts[ri];
      const baseR = ringRadii[ri];
      for (let j = 0; j < cnt; j++) {
        const ang = (j / cnt) * TWO_PI + (r4() - 0.5) * (TWO_PI / cnt) * 0.55 + ri * 0.27;
        const rad = baseR + (r4() - 0.5) * 0.042;
        const p = r4();
        let col, core;
        if (p < 0.42) { col = [64, 228, 220]; core = [215, 255, 248]; }
        else if (p < 0.72) { col = [98, 174, 255]; core = [235, 244, 255]; }
        else if (p < 0.88) { col = [174, 128, 255]; core = [242, 225, 255]; }
        else { col = [255, 194, 118]; core = [255, 240, 200]; }
        webNodes.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          r: 0.008 + Math.pow(r4(), 2.2) * 0.020,
          type: r4() > 0.38 ? 'spiral' : 'elliptical',
          rot: r4() * Math.PI,
          col, core,
          phase: r4() * TWO_PI,
        });
      }
    }
    for (let i = 0; i < webNodes.length; i++) {
      const a = webNodes[i];
      for (let j = i + 1; j < webNodes.length; j++) {
        const b = webNodes[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d < 0.126) {
          const alignBoost = Math.abs(Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x)) < 0.38;
          if (alignBoost || d < 0.095 || r4() > 0.62) {
            webEdges.push({
              a: i, b: j,
              strength: clamp(1 - d / 0.135, 0.18, 1.0) * (alignBoost ? 1.15 : 0.72),
              tint: r4(),
              phase: r4() * TWO_PI,
            });
          }
        }
      }
    }
    // Smooth tapered radial filaments curving softly inside the Einstein-ring cornea (no blunt line ends!)
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * TWO_PI + (r4() - 0.5) * 0.05;
      webDust.push({
        a,
        rIn: 0.048 + r4() * 0.05,
        rOut: 0.44 + r4() * 0.04,
        curve: (r4() - 0.5) * 0.24,
        w: 0.0016 + r4() * 0.0032,
        tint: r4(),
      });
    }
    // Faint pinpoint distant galaxies filling voids inside the web
    for (let i = 0; i < 240; i++) {
      const a = r4() * TWO_PI;
      const d = Math.sqrt(r4()) * 0.46;
      webFaintGalaxies.push({
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        r: 0.0018 + r4() * 0.0038,
        tint: r4(),
      });
    }
    for (let i = 0; i < 90; i++) {
      const a = r4() * TWO_PI;
      corneaSpecks.push({
        a, rad: 0.44 + r4() * 0.075,
        size: 0.7 + r4() * 1.8,
        alpha: 0.24 + r4() * 0.65,
        phase: r4() * TWO_PI,
      });
    }
  })();

  function drawStar(ctx, x, y, r, col, alpha, spike) {
    if (alpha <= 0.01 || r <= 0.15) return;
    ctx.fillStyle = rgba(col[0], col[1], col[2], alpha);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
    if (spike && r > 1.0) {
      const len = r * 4.5;
      ctx.strokeStyle = rgba(col[0], col[1], col[2], alpha * 0.58);
      ctx.lineWidth = Math.max(0.6, r * 0.3);
      ctx.beginPath();
      ctx.moveTo(x - len, y);
      ctx.lineTo(x + len, y);
      ctx.moveTo(x, y - len);
      ctx.lineTo(x, y + len);
      ctx.stroke();
    }
  }

  // Deep starfield + diagonal Milky Way luminous dust band (always richly textured!)
  function drawStarfield(ctx, w, h, t, camL, strength) {
    if (strength <= 0.005) return;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const s = Math.max(w, h);
    ctx.save();
    ctx.globalAlpha = strength;

    const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.68);
    bgGrad.addColorStop(0.0, '#10244c');
    bgGrad.addColorStop(0.50, '#07122c');
    bgGrad.addColorStop(1.0, '#020611');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Rich diagonal Milky Way dust clouds (high contrast & detail in every space frame)
    for (let i = 0; i < bgDust.length; i++) {
      const d = bgDust[i];
      drawSoftEllipse(
        ctx, cx + d.x * w, cy + d.y * h, d.rx * s, d.ry * s, d.rot,
        rgba(d.col[0], d.col[1], d.col[2], d.alpha * 1.75),
        rgba(d.col[0], d.col[1], d.col[2], d.alpha * 0.72),
        rgba(d.col[0], d.col[1], d.col[2], 0)
      );
    }

    const drift = periodicPhase(t, 1, 0);
    for (let i = 0; i < bgStars.length; i++) {
      const st = bgStars[i];
      const tw = 0.72 + 0.28 * Math.sin(periodicPhase(t, st.cycles, st.phase));
      const sx = cx + st.x * w + Math.cos(drift + i * 0.3) * 1.8;
      const sy = cy + st.y * h + Math.sin(drift + i * 0.3) * 1.8;
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
      drawStar(ctx, sx, sy, st.size * 1.15, st.col, clamp(st.alpha * 1.25 * tw * strength, 0, 1), st.spike);
    }
    ctx.restore();
  }

  // Oort Cloud & Heliopause bow shock (L ~ 16.30)
  function drawOortAndHeliopause(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.OORT);
    if (rel < -2.6 || rel > 2.4) return;
    const scale = Math.pow(10, -rel);
    const unit = Math.min(w, h) * 1.12 * scale;
    const vis = smoothstep(-2.6, -1.5, rel) * smoothstep(2.4, 1.2, rel);
    if (vis <= 0.005) return;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(Math.sin(periodicPhase(t, 1, 0)) * 0.06);

    // Smoothly faded Heliopause glow & concentric shell arcs (ZERO hard unit < w*9 pop at 60.3s!)
    const oortShellFade = smoothstep(8, 34, unit) * smoothstep(w * 12, w * 4.5, unit);
    if (oortShellFade > 0.005) {
      drawSoftEllipse(
        ctx, 0, 0, unit * 0.60, unit * 0.52, 0,
        rgba(46, 152, 224, 0.16 * vis * oortShellFade),
        rgba(92, 98, 214, 0.12 * vis * oortShellFade),
        rgba(12, 24, 58, 0.0)
      );
      for (let i = 0; i < oortRings.length; i++) {
        const rg = oortRings[i];
        const rr = rg.rad * unit;
        const ringFade = smoothstep(6, 22, rr) * smoothstep(w * 2.8, w * 1.25, rr);
        if (ringFade <= 0.005) continue;
        ctx.strokeStyle = rgba(rg.col[0], rg.col[1], rg.col[2], 0.24 * vis * oortShellFade * ringFade);
        ctx.lineWidth = clamp(unit * 0.003, 0.8, 2.2);
        ctx.beginPath();
        ctx.arc(0, 0, rr, rg.start, rg.start + rg.span);
        ctx.stroke();
      }
    }

    for (let i = 0; i < oortPoints.length; i++) {
      const p = oortPoints[i];
      const px = p.x * unit;
      const py = p.y * unit;
      if (Math.abs(px) > w * 0.6 || Math.abs(py) > h * 0.6) continue;
      const r = clamp(p.r * Math.pow(scale, 0.20), 0.75, 2.8);
      const col = p.tint < 0.45 ? [148, 224, 255] : p.tint < 0.8 ? [225, 240, 255] : [255, 216, 168];
      const tw = 0.76 + 0.24 * Math.sin(periodicPhase(t, 2, p.phase));
      ctx.fillStyle = rgba(col[0], col[1], col[2], p.alpha * vis * tw);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  // Silky Interstellar Nebula (L ~ 19.15) — zero clipping seams!
  function drawNebula(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.NEBULA);
    if (rel < -2.6 || rel > 2.4) return;
    const scale = Math.pow(10, -rel);
    const unit = Math.max(w, h) * 0.96 * scale;
    const vis = smoothstep(-2.6, -1.5, rel) * smoothstep(2.4, 1.1, rel);
    if (vis <= 0.005) return;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(Math.sin(periodicPhase(t, 1, 0.4)) * 0.035);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < nebulaBlobs.length; i++) {
      const b = nebulaBlobs[i];
      const bx = b.x * unit;
      const by = b.y * unit;
      const rx = b.rx * unit;
      const ry = b.ry * unit;
      if (Math.abs(bx) - rx > w * 0.65 || Math.abs(by) - ry > h * 0.65) continue;
      if (rx < 2.5) continue;
      drawSoftEllipse(
        ctx, bx, by, rx, ry, b.rot,
        rgba(b.col[0], b.col[1], b.col[2], b.alpha * vis),
        rgba(b.col[0], b.col[1], b.col[2], b.alpha * vis * 0.34),
        rgba(b.col[0], b.col[1], b.col[2], 0)
      );
    }

    // Crisp tapered filament wisps
    ctx.lineCap = 'round';
    for (let i = 0; i < nebulaFilaments.length; i++) {
      const f = nebulaFilaments[i];
      const x0 = f.x0 * unit, y0 = f.y0 * unit;
      const x1 = f.x1 * unit, y1 = f.y1 * unit;
      if (Math.abs(x0) > w && Math.abs(x1) > w) continue;
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0.0, rgba(f.col[0], f.col[1], f.col[2], 0));
      grad.addColorStop(0.5, rgba(f.col[0], f.col[1], f.col[2], f.alpha * vis));
      grad.addColorStop(1.0, rgba(f.col[0], f.col[1], f.col[2], 0));
      ctx.strokeStyle = grad;
      ctx.lineWidth = clamp(f.w * unit, 0.7, 5.5);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(f.cx * unit, f.cy * unit, x1, y1);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    for (let i = 0; i < nebulaStars.length; i++) {
      const st = nebulaStars[i];
      const sx = st.x * unit;
      const sy = st.y * unit;
      if (Math.abs(sx) > w * 0.6 || Math.abs(sy) > h * 0.6) continue;
      const r = clamp(st.size * Math.pow(scale, 0.16), 0.65, 3.0);
      const col = st.tint < 0.45 ? [148, 224, 255] : st.tint < 0.8 ? [245, 248, 255] : [255, 206, 152];
      const tw = 0.74 + 0.26 * Math.sin(periodicPhase(t, st.cycles, st.phase));
      drawStar(ctx, sx, sy, r, col, st.alpha * vis * tw, r > 1.9);
    }
    ctx.restore();
  }

  function galaxyAnchorOffset(camL, unit) {
    const rel = relLogOf(camL, ANCHORS.GALAXY);
    const armShift = smoothstep(-0.32, -1.45, rel);
    return {
      ox: 0.21 * armShift * unit,
      oy: 0.13 * armShift * unit,
    };
  }

  // Grand-Design Spiral Galaxy — Hubble-quality overlapping arm puffs + 3,800 crisp stars!
  function drawSpiralGalaxy(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.GALAXY);
    if (rel < -2.4 || rel > 2.95) return;
    const scale = Math.pow(10, -rel);
    const unit = Math.min(w, h) * 1.15 * scale;
    const vis = smoothstep(-2.4, -1.4, rel) * smoothstep(2.95, 2.0, rel);
    if (vis <= 0.005 || unit < 2.2) return;

    const off = galaxyAnchorOffset(camL, unit);
    const rot = Math.sin(periodicPhase(t, 1, 0)) * 0.08;

    ctx.save();
    ctx.translate(w * 0.5 + off.ox, h * 0.5 + off.oy);
    ctx.rotate(rot);

    // 1. Soft golden bulge + sapphire disk halo (calibrated brightness — no washed-out white!)
    drawSoftEllipse(
      ctx, 0, 0, unit * 0.48, unit * 0.43, 0,
      rgba(255, 212, 144, 0.52 * vis),
      rgba(86, 152, 224, 0.20 * vis),
      rgba(8, 16, 42, 0.0)
    );

    // 2. Smooth overlapping cloud puffs tracing both grand spiral arms
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < galaxyArmPuffs.length; i++) {
      const p = galaxyArmPuffs[i];
      const px = p.x * unit, py = p.y * unit;
      const rx = p.rx * unit, ry = p.ry * unit;
      if (rx < 1.2 || Math.abs(px) - rx > w * 0.78 || Math.abs(py) - rx > h * 0.78) continue;
      drawSoftEllipse(
        ctx, px, py, rx, ry, p.rot,
        rgba(p.col[0], p.col[1], p.col[2], p.alpha * vis),
        rgba(p.col[0], p.col[1], p.col[2], p.alpha * vis * 0.42),
        rgba(p.col[0], p.col[1], p.col[2], 0)
      );
    }

    // H-II ruby & cyan star-forming knots
    for (let i = 0; i < galaxyKnots.length; i++) {
      const k = galaxyKnots[i];
      const kx = k.x * unit, ky = k.y * unit, kr = k.r * unit;
      if (kr < 0.8 || Math.abs(kx) - kr > w * 0.78) continue;
      drawSoftEllipse(
        ctx, kx, ky, kr, kr, 0,
        rgba(k.col[0], k.col[1], k.col[2], k.alpha * vis),
        rgba(k.col[0], k.col[1], k.col[2], k.alpha * vis * 0.35),
        rgba(k.col[0], k.col[1], k.col[2], 0)
      );
    }
    ctx.restore();

    // 3. Soft dark dust-lane puffs along inner edge of spiral arms (smoothly faded — ZERO pop!)
    const dustFade = smoothstep(22, 60, unit);
    if (dustFade > 0.01) {
      for (let i = 0; i < galaxyDustPuffs.length; i++) {
        const d = galaxyDustPuffs[i];
        const rx = d.rx * unit;
        if (rx < 1.2 || Math.abs(d.x * unit) - rx > w * 0.75) continue;
        drawSoftEllipse(
          ctx, d.x * unit, d.y * unit, rx, d.ry * unit, d.rot,
          rgba(5, 9, 24, 0.46 * vis * dustFade),
          rgba(5, 9, 24, 0.22 * vis * dustFade),
          rgba(5, 9, 24, 0)
        );
      }
    }

    // 4. 3,800 crisp spiral stars (smooth density LOD — ZERO hard skip-count pop!)
    const denseMid = smoothstep(32, 68, unit);
    const denseFine = smoothstep(80, 145, unit);
    for (let i = 0; i < galaxyStars.length; i++) {
      const m = i & 3;
      let lodAlpha = 1.0;
      if (m === 2) lodAlpha = denseMid;
      else if (m === 1 || m === 3) lodAlpha = denseFine;
      if (lodAlpha <= 0.02) continue;
      const st = galaxyStars[i];
      const sx = st.x * unit, sy = st.y * unit;
      if (Math.abs(sx) > w * 0.72 || Math.abs(sy) > h * 0.72) continue;
      const r = clamp(st.size * Math.pow(scale, 0.22), 0.52, 2.5);
      const tw = 0.8 + 0.2 * Math.sin(periodicPhase(t, st.cycles, st.phase));
      ctx.fillStyle = rgba(st.col[0], st.col[1], st.col[2], st.alpha * vis * tw * lodAlpha);
      ctx.fillRect(sx - r * 0.5, sy - r * 0.5, r, r);
    }

    // 5. Companion dwarf galaxies (silky unit-transformed gradients!)
    for (let i = 0; i < dwarfGalaxies.length; i++) {
      const d = dwarfGalaxies[i];
      const dx = d.x * unit, dy = d.y * unit, rx = d.rx * unit;
      if (rx < 1.5 || Math.abs(dx) > w * 0.75) continue;
      drawSoftEllipse(
        ctx, dx, dy, rx, d.ry * unit, d.rot,
        rgba(255, 242, 224, 0.62 * vis),
        rgba(d.col[0], d.col[1], d.col[2], 0.30 * vis),
        rgba(d.col[0], d.col[1], d.col[2], 0)
      );
    }

    // 6. Refined Supermassive Black Hole Singularity & golden Photon Ring
    const bhR = Math.max(1.2, unit * 0.0115);
    drawSoftEllipse(
      ctx, 0, 0, bhR * 3.8, bhR * 3.5, 0,
      rgba(255, 232, 168, 0.92 * vis),
      rgba(255, 168, 84, 0.42 * vis),
      rgba(18, 32, 68, 0)
    );
    ctx.strokeStyle = rgba(255, 232, 168, 0.88 * vis);
    ctx.lineWidth = clamp(bhR * 0.16, 0.7, 2.8);
    ctx.beginPath();
    ctx.arc(0, 0, bhR * 1.12, 0, TWO_PI);
    ctx.stroke();

    ctx.fillStyle = '#03060f';
    ctx.beginPath();
    ctx.arc(0, 0, bhR, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  // Cosmic Web Supercluster + Einstein-Ring Glass Cornea (ZERO hard ellipse clipping!)
  function drawCosmicWebAndOrb(ctx, cx, cy, unit, t, visibility, showGlassRim) {
    if (visibility <= 0.005 || unit < 6) return;
    const pulse = periodicPulse(t, 3, 0.2);

    ctx.save();
    ctx.translate(cx, cy);

    const bgR = unit * 0.50;
    const bg = ctx.createRadialGradient(-unit * 0.11, -unit * 0.12, unit * 0.02, 0, 0, bgR);
    bg.addColorStop(0.0, rgba(15, 32, 66, visibility));
    bg.addColorStop(0.45, rgba(8, 20, 48, visibility));
    bg.addColorStop(0.84, rgba(5, 20, 40, visibility));
    bg.addColorStop(0.95, rgba(10, 51, 78, visibility));
    bg.addColorStop(1.0, rgba(4, 9, 22, visibility));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, bgR, 0, TWO_PI);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, bgR * 0.96, 0, TWO_PI);
    ctx.clip();

    ctx.globalCompositeOperation = 'lighter';

    // Faint pinpoint distant galaxies (capped screen radius so they stay delicate stars, never flat giant circles!)
    for (let i = 0; i < webFaintGalaxies.length; i++) {
      const fg = webFaintGalaxies[i];
      const fx = fg.x * unit, fy = fg.y * unit;
      const fr = clamp(fg.r * unit, 0.6, 2.4);
      const col = fg.tint < 0.5 ? [118, 224, 240] : [188, 168, 255];
      ctx.fillStyle = rgba(col[0], col[1], col[2], 0.36 * visibility);
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, TWO_PI);
      ctx.fill();
    }

    // Smooth tapered radial filaments curving from central galaxy to Einstein ring
    for (let i = 0; i < webDust.length; i++) {
      const f = webDust[i];
      const ang = f.a + Math.sin(periodicPhase(t, 1, 0)) * 0.015;
      const x0 = Math.cos(ang) * f.rIn * unit;
      const y0 = Math.sin(ang) * f.rIn * unit;
      const midR = (f.rIn + f.rOut) * 0.5 * unit;
      const mx = Math.cos(ang + f.curve) * midR;
      const my = Math.sin(ang + f.curve) * midR;
      const x1 = Math.cos(ang + f.curve * 0.4) * f.rOut * unit;
      const y1 = Math.sin(ang + f.curve * 0.4) * f.rOut * unit;
      const col = f.tint < 0.55 ? [56, 224, 212] : f.tint < 0.82 ? [112, 168, 255] : [188, 128, 255];
      const lg = ctx.createLinearGradient(x0, y0, x1, y1);
      lg.addColorStop(0.0, rgba(col[0], col[1], col[2], 0));
      lg.addColorStop(0.35, rgba(col[0], col[1], col[2], (0.14 + 0.05 * pulse) * visibility));
      lg.addColorStop(0.85, rgba(col[0], col[1], col[2], (0.18 + 0.05 * pulse) * visibility));
      lg.addColorStop(1.0, rgba(col[0], col[1], col[2], 0));
      ctx.strokeStyle = lg;
      ctx.lineWidth = clamp(f.w * unit, 0.5, 3.0);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mx, my, x1, y1);
      ctx.stroke();
    }

    // Interconnected cosmic web strands
    for (let i = 0; i < webEdges.length; i++) {
      const e = webEdges[i];
      const a = webNodes[e.a];
      const b = webNodes[e.b];
      const shimmer = 0.78 + 0.22 * Math.sin(periodicPhase(t, 2, e.phase));
      const col = e.tint < 0.5 ? [72, 232, 228] : e.tint < 0.78 ? [136, 148, 255] : [255, 198, 134];
      ctx.strokeStyle = rgba(col[0], col[1], col[2], e.strength * 0.26 * shimmer * visibility);
      ctx.lineWidth = clamp(unit * 0.0020 * e.strength, 0.45, 2.2);
      ctx.beginPath();
      ctx.moveTo(a.x * unit, a.y * unit);
      ctx.lineTo(b.x * unit, b.y * unit);
      ctx.stroke();
    }

    // Silky unit-transformed galaxies (zero oval cut edges!)
    for (let i = 1; i < webNodes.length; i++) {
      const n = webNodes[i];
      const nx = n.x * unit, ny = n.y * unit;
      const nr = Math.max(1.0, n.r * unit * 1.45);
      const tw = 0.8 + 0.2 * Math.sin(periodicPhase(t, 3, n.phase));
      const rx = n.type === 'spiral' ? nr * 1.38 : nr * 1.05;
      const ry = n.type === 'spiral' ? nr * 0.72 : nr * 0.92;
      drawSoftEllipse(
        ctx, nx, ny, rx, ry, n.rot,
        rgba(n.core[0], n.core[1], n.core[2], 0.88 * clamp(visibility, 0, 1) * tw),
        rgba(n.col[0], n.col[1], n.col[2], 0.44 * visibility * tw),
        rgba(n.col[0], n.col[1], n.col[2], 0)
      );
    }

    // Home central jewel galaxy glow (capped screen radius so it NEVER blows out into fog!)
    const hcR = clamp(unit * 0.056, 2.0, 54);
    drawSoftEllipse(
      ctx, 0, 0, hcR * 1.4, hcR * 1.3, 0,
      rgba(255, 224, 152, 0.56 * visibility),
      rgba(96, 198, 255, 0.22 * visibility),
      rgba(24, 68, 152, 0)
    );

    // Upper-left specular cornea reflection (gentle & capped so deep space stays crisp!)
    const glR = clamp(unit * 0.115, 3, 140);
    drawSoftEllipse(
      ctx, -unit * 0.14, -unit * 0.14, glR, glR * 0.85, -0.4,
      rgba(220, 252, 255, 0.24 * visibility),
      rgba(124, 224, 255, 0.08 * visibility),
      rgba(124, 224, 255, 0)
    );

    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();

    if (showGlassRim) {
      const ringW = clamp(unit * 0.022, 1.0, 18);
      const rim = ctx.createRadialGradient(0, 0, bgR * 0.88, 0, 0, bgR * 1.08);
      rim.addColorStop(0.0, rgba(64, 240, 232, 0.0));
      rim.addColorStop(0.42, rgba(72, 236, 224, 0.54 * visibility));
      rim.addColorStop(0.68, rgba(140, 188, 255, 0.26 * visibility));
      rim.addColorStop(1.0, rgba(12, 34, 62, 0.0));
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(0, 0, bgR * 1.08, 0, TWO_PI);
      ctx.fill();

      ctx.strokeStyle = rgba(132, 252, 246, 0.76 * visibility);
      ctx.lineWidth = Math.max(1.0, ringW * 0.26);
      ctx.beginPath();
      ctx.arc(0, 0, bgR * 0.96, 0, TWO_PI);
      ctx.stroke();

      for (let i = 0; i < corneaSpecks.length; i++) {
        const sp = corneaSpecks[i];
        const ang = sp.a + Math.sin(periodicPhase(t, 1, 0)) * 0.025;
        const tw = 0.7 + 0.3 * Math.sin(periodicPhase(t, 4, sp.phase));
        ctx.fillStyle = rgba(168, 252, 250, sp.alpha * tw * visibility);
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * sp.rad * unit, Math.sin(ang) * sp.rad * unit, clamp(sp.size * unit / 420, 0.5, 2.6), 0, TWO_PI);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawCosmic(ctx, w, h, t, camL) {
    let spaceStrength = 0;
    if (camL >= 6.4 && camL <= 25.0) {
      spaceStrength = smoothstep(6.4, 7.8, camL);
    }
    if (spaceStrength > 0.005) {
      drawStarfield(ctx, w, h, t, camL, spaceStrength);
    }

    drawOortAndHeliopause(ctx, w, h, t, camL);
    drawNebula(ctx, w, h, t, camL);

    const orbRel = relLogOf(camL, ANCHORS.ORB);
    if (orbRel > -1.55 && orbRel < 1.95) {
      const orbScale = Math.pow(10, -orbRel);
      const orbUnit = Math.min(w, h) * 1.05 * orbScale;
      // Clean fade around Spiral Galaxy -> Local Group -> Cosmic Web (NO featureless haze at 78.3s!)
      const orbVis = smoothstep(-1.55, -0.45, orbRel) * smoothstep(1.95, 1.25, orbRel);
      drawCosmicWebAndOrb(ctx, w * 0.5, h * 0.5, orbUnit, t, orbVis, orbRel > -1.05);
    }

    drawSpiralGalaxy(ctx, w, h, t, camL);
  }

  Z.drawCosmic = drawCosmic;
  Z.drawCosmicWebAndOrb = drawCosmicWebAndOrb;
  Z.drawStarfield = drawStarfield;
  Z.drawSoftEllipse = drawSoftEllipse;
})(window);
