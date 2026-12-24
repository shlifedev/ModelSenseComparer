/* ============================================================================
 * layers/solar.js — Organic Planet Earth (smooth spline continents, coastal
 *   city light dots, swirling cyclones, vivid Rayleigh atmosphere, crescent
 *   dawn terminator, orbiting satellites), Earth-Moon System, and densely
 *   populated Solar System seamlessly visible from Earth all the way to Oort!
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});
  const {
    ANCHORS, TWO_PI, mulberry32, clamp, lerp, smoothstep,
    periodicPhase, relLogOf, rgba,
  } = Z;

  const asteroids = [];
  const kuiper = [];
  const continents = [];
  const cityClusters = [];
  const earthCyclones = [];

  // Build organic smooth closed continent polygon from base shape + deterministic wobble
  function makeOrganicCont(cx, cy, rx, ry, seed, count) {
    const r = mulberry32(seed);
    const pts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TWO_PI;
      const wobble = 0.78 + 0.28 * Math.sin(a * 3 + seed) + 0.16 * Math.cos(a * 5 - seed * 0.5) + (r() - 0.5) * 0.20;
      pts.push([cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]);
    }
    return pts;
  }

  function traceClosedSpline(ctx, pts, cx, cy, R) {
    const n = pts.length;
    ctx.beginPath();
    const pLast = pts[n - 1];
    const p0 = pts[0];
    ctx.moveTo(cx + (pLast[0] + p0[0]) * 0.5 * R, cy + (pLast[1] + p0[1]) * 0.5 * R);
    for (let i = 0; i < n; i++) {
      const cur = pts[i];
      const nxt = pts[(i + 1) % n];
      ctx.quadraticCurveTo(
        cx + cur[0] * R, cy + cur[1] * R,
        cx + (cur[0] + nxt[0]) * 0.5 * R, cy + (cur[1] + nxt[1]) * 0.5 * R
      );
    }
    ctx.closePath();
  }

  (function buildSolarData() {
    const r = mulberry32(7731);

    // Smooth organic coastlines around our night-hemisphere metropolis at (0, 0)
    continents.push(
      makeOrganicCont(0.02, -0.02, 0.22, 0.30, 11, 20),   // Central peninsula
      makeOrganicCont(0.36, 0.10, 0.10, 0.20, 23, 14),    // Eastern island arc
      makeOrganicCont(-0.52, 0.08, 0.28, 0.34, 37, 22),   // Western landmass
      makeOrganicCont(-0.08, -0.60, 0.34, 0.17, 53, 18),  // Northern shelf
      makeOrganicCont(0.14, 0.58, 0.24, 0.14, 71, 16)     // Southern islands
    );

    // Dense pinpoint golden metropolitan light clusters (NO giant blurry spheres!)
    cityClusters.push({ x: 0, y: 0, r: 0.011, core: 1.0, warm: true });
    for (let i = 0; i < 360; i++) {
      const a = r() * TWO_PI;
      const d = 0.022 + Math.pow(r(), 0.72) * 0.78;
      const cx = Math.cos(a) * d;
      const cy = Math.sin(a) * d;
      if (cx > 0.58 && r() > 0.28) continue;
      cityClusters.push({
        x: cx, y: cy,
        r: 0.0022 + Math.pow(r(), 3.0) * 0.0085,
        core: 0.42 + r() * 0.58,
        warm: r() > 0.22,
      });
    }

    earthCyclones.push(
      { x: -0.34, y: -0.22, r: 0.24, rot: 0.3, arms: 3 },
      { x: 0.38, y: 0.34, r: 0.22, rot: -0.6, arms: 3 },
      { x: 0.06, y: -0.56, r: 0.18, rot: 1.1, arms: 2 },
      { x: -0.50, y: 0.38, r: 0.20, rot: -1.4, arms: 2 }
    );

    // Dense Asteroid Belt
    for (let i = 0; i < 460; i++) {
      asteroids.push({
        a: r() * TWO_PI,
        rad: 0.142 + r() * 0.048,
        r: 0.6 + r() * 1.5,
        alpha: 0.34 + r() * 0.52,
      });
    }
    // Dense Kuiper Belt
    for (let i = 0; i < 480; i++) {
      kuiper.push({
        a: r() * TWO_PI,
        rad: 0.39 + r() * 0.16,
        r: 0.55 + r() * 1.7,
        alpha: 0.24 + r() * 0.48,
        tint: r(),
      });
    }
  })();

  function drawCyclone(ctx, x, y, r, rot, arms, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    for (let a = 0; a < arms; a++) {
      ctx.beginPath();
      for (let s = 0; s <= 18; s++) {
        const tt = s / 18;
        const ang = (a / arms) * TWO_PI + tt * 2.55;
        const rad = r * (0.14 + tt * 0.86);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad * 0.78;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = rgba(210, 232, 255, alpha);
      ctx.lineWidth = Math.max(1.0, r * 0.13);
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = rgba(242, 248, 255, alpha * 0.48);
      ctx.lineWidth = Math.max(0.6, r * 0.045);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlanetEarth(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.PLANET);
    if (rel < -2.35 || rel > 2.45) return;
    const scale = Math.pow(10, -rel);
    const earthR = Math.min(w, h) * 0.28 * scale;
    // Overlap gently with Cloud Deck so clouds dissolve seamlessly onto Earth's night hemisphere!
    const vis = smoothstep(-2.35, -1.15, rel) * smoothstep(2.45, 1.45, rel);
    if (vis <= 0.005) return;

    const cx = w * 0.5;
    const cy = h * 0.5;

    // 1. Vivid Rayleigh outer atmosphere glow (smooth fade!)
    const haloFade = smoothstep(3, 12, earthR) * smoothstep(w * 4.5, w * 2.4, earthR);
    if (haloFade > 0.005) {
      const halo = ctx.createRadialGradient(cx, cy, earthR * 0.88, cx, cy, earthR * 1.24);
      halo.addColorStop(0.0, rgba(96, 206, 255, 0.65 * vis * haloFade));
      halo.addColorStop(0.35, rgba(44, 146, 255, 0.28 * vis * haloFade));
      halo.addColorStop(0.70, rgba(22, 82, 198, 0.10 * vis * haloFade));
      halo.addColorStop(1.0, rgba(12, 28, 72, 0.0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, earthR * 1.26, 0, TWO_PI);
      ctx.fill();
    }

    // 2. Clipped Earth Sphere (properly multiplied by vis so ZERO opaque pop at rel = -2.35!)
    ctx.save();
    ctx.globalAlpha = vis;
    ctx.beginPath();
    ctx.arc(cx, cy, earthR, 0, TWO_PI);
    ctx.clip();

    const ocean = ctx.createRadialGradient(
      cx + earthR * 0.62, cy - earthR * 0.36, earthR * 0.08,
      cx, cy, earthR * 1.15
    );
    ocean.addColorStop(0.0, '#1e5e9c');
    ocean.addColorStop(0.42, '#0d2b57');
    ocean.addColorStop(0.75, '#071733');
    ocean.addColorStop(1.0, '#040b1b');
    ctx.fillStyle = ocean;
    ctx.fillRect(cx - earthR, cy - earthR, earthR * 2, earthR * 2);

    // Smooth organic coastlines with soft coastal shelf
    const landAlpha = smoothstep(-1.4, -0.4, rel) * vis;
    if (landAlpha > 0.02) {
      for (let i = 0; i < continents.length; i++) {
        traceClosedSpline(ctx, continents[i], cx, cy, earthR);
        ctx.fillStyle = rgba(16, 42, 64, 0.90 * landAlpha);
        ctx.fill();
        ctx.strokeStyle = rgba(52, 128, 168, 0.22 * landAlpha);
        ctx.lineWidth = clamp(earthR * 0.005, 0.6, 2.0);
        ctx.stroke();
      }
    }

    // Crisp pinpoint city light web across night hemisphere (smoothly matches city below!)
    const webAlpha = vis * smoothstep(2.4, 0.85, rel);
    if (webAlpha > 0.01 && earthR > 10) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < cityClusters.length; i++) {
        const c = cityClusters[i];
        const px = cx + c.x * earthR;
        const py = cy + c.y * earthR;
        if (Math.abs(px - cx) > w * 0.65 || Math.abs(py - cy) > h * 0.65) continue;
        // Clamp dot size in screen pixels so zoomed-in Earth shows crisp lights, NOT blurry orbs!
        const rr = clamp(c.r * earthR, 0.8, 3.6);
        const col = c.warm ? [255, 204, 122] : [118, 220, 255];
        ctx.fillStyle = rgba(col[0], col[1], col[2], 0.82 * c.core * webAlpha);
        ctx.beginPath();
        ctx.arc(px, py, rr, 0, TWO_PI);
        ctx.fill();
        // Delicate tiny warm halo only for major metropolitan hubs
        if (rr > 1.8 && i < 65) {
          ctx.fillStyle = rgba(col[0], col[1], col[2], 0.16 * c.core * webAlpha);
          ctx.beginPath();
          ctx.arc(px, py, rr * 2.8, 0, TWO_PI);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Swirl cyclones
    const cycFade = smoothstep(-0.75, 0.0, rel) * smoothstep(1.9, 0.5, rel) * vis;
    if (cycFade > 0.01) {
      const drift = Math.sin(periodicPhase(t, 1, 0.2)) * 0.03;
      for (let i = 0; i < earthCyclones.length; i++) {
        const cyc = earthCyclones[i];
        drawCyclone(ctx, cx + (cyc.x + drift) * earthR, cy + cyc.y * earthR, cyc.r * earthR, cyc.rot + drift * 2, cyc.arms, 0.24 * cycFade);
      }
    }

    // Sunlit dawn crescent terminator rim
    const dawn = ctx.createRadialGradient(
      cx + earthR * 0.86, cy - earthR * 0.42, earthR * 0.06,
      cx + earthR * 0.65, cy - earthR * 0.30, earthR * 0.72
    );
    dawn.addColorStop(0.0, rgba(255, 246, 222, 0.72 * vis));
    dawn.addColorStop(0.28, rgba(162, 224, 255, 0.36 * vis));
    dawn.addColorStop(0.60, rgba(48, 128, 220, 0.12 * vis));
    dawn.addColorStop(1.0, rgba(8, 20, 48, 0.0));
    ctx.fillStyle = dawn;
    ctx.fillRect(cx - earthR, cy - earthR, earthR * 2, earthR * 2);

    ctx.restore();

    const rimFade = smoothstep(10, 24, earthR) * smoothstep(w * 2.8, w * 1.4, earthR);
    if (rimFade > 0.01) {
      ctx.strokeStyle = rgba(168, 232, 255, 0.58 * vis * rimFade);
      ctx.lineWidth = clamp(earthR * 0.012, 1.0, 3.6);
      ctx.beginPath();
      ctx.arc(cx, cy, earthR, -1.25, 0.55);
      ctx.stroke();
    }

    // Orbiting LEO satellite glints
    const satFade = smoothstep(20, 42, earthR) * smoothstep(w * 1.6, w * 0.9, earthR);
    if (satFade > 0.01) {
      for (let i = 0; i < 2; i++) {
        const ang = periodicPhase(t, 2, i * 2.4 + 0.6);
        const rx = earthR * (1.16 + i * 0.10);
        const ry = earthR * (0.42 + i * 0.08);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(i === 0 ? -0.35 : 0.42);
        ctx.strokeStyle = rgba(145, 206, 255, 0.16 * vis * satFade);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
        ctx.stroke();
        ctx.fillStyle = rgba(235, 248, 255, 0.92 * vis * satFade);
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rx, Math.sin(ang) * ry, clamp(earthR * 0.014, 1.4, 3.0), 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawMoonSystem(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.MOON_SYS);
    if (rel < -2.2 || rel > 2.3) return;
    const scale = Math.pow(10, -rel);
    const orbitR = Math.min(w, h) * 0.36 * scale;
    const vis = smoothstep(-2.2, -1.25, rel) * smoothstep(2.3, 1.25, rel);
    if (vis <= 0.005 || orbitR < 4) return;

    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.save();
    ctx.globalAlpha = vis;
    ctx.strokeStyle = rgba(142, 194, 240, 0.28);
    ctx.lineWidth = clamp(1.2, 0.8, 1.6);
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, orbitR, orbitR * 0.72, -0.22, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);

    const ang = periodicPhase(t, 1, -0.65);
    const mx = cx + Math.cos(ang) * orbitR * Math.cos(-0.22) - Math.sin(ang) * orbitR * 0.72 * Math.sin(-0.22);
    const my = cy + Math.cos(ang) * orbitR * Math.sin(-0.22) + Math.sin(ang) * orbitR * 0.72 * Math.cos(-0.22);
    const mr = clamp(orbitR * 0.072, 2.2, 28);

    const mg = ctx.createRadialGradient(mx + mr * 0.35, my - mr * 0.25, mr * 0.1, mx, my, mr * 1.1);
    mg.addColorStop(0.0, '#eef2f8');
    mg.addColorStop(0.55, '#a8b2c4');
    mg.addColorStop(1.0, '#363d4d');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, TWO_PI);
    ctx.fill();

    if (mr > 5) {
      ctx.fillStyle = rgba(68, 76, 94, 0.45 * vis);
      ctx.beginPath();
      ctx.arc(mx - mr * 0.25, my + mr * 0.18, mr * 0.18, 0, TWO_PI);
      ctx.arc(mx + mr * 0.18, my + mr * 0.28, mr * 0.13, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSolarSystem(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.SOLAR_OUT);
    if (rel < -3.8 || rel > 2.4) return;
    const scale = Math.pow(10, -rel);
    const unit = Math.min(w, h) * 1.05 * scale;
    // Smooth wide entrance so the golden Sun & inner planets glide into view cleanly around 50-54s!
    const vis = smoothstep(-3.8, -1.85, rel) * smoothstep(2.4, 1.3, rel);
    if (vis <= 0.005) return;

    const sunShift = smoothstep(-2.95, -1.05, rel);
    const earthOrb = 0.095 * unit;
    const earthAng = -0.58;
    const sunX = w * 0.5 - Math.cos(earthAng) * earthOrb * (1 - sunShift);
    const sunY = h * 0.5 - Math.sin(earthAng) * earthOrb * 0.72 * (1 - sunShift);

    ctx.save();
    ctx.translate(sunX, sunY);
    const tilt = 0.72;

    const planets = [
      { name: 'Mercury', rOrb: 0.040, r: 0.0044, ang: 0.85, cyc: 3, col: ['#c9c2b8', '#7d7770'] },
      { name: 'Venus',   rOrb: 0.066, r: 0.0070, ang: 2.35, cyc: 2, col: ['#f2dfba', '#b8945e'] },
      { name: 'Earth',   rOrb: 0.095, r: 0.0076, ang: earthAng, cyc: 0, col: ['#7cd0ff', '#1c5ea8'], isHome: true },
      { name: 'Mars',    rOrb: 0.128, r: 0.0056, ang: 4.10, cyc: 1, col: ['#e89066', '#8f442a'] },
      { name: 'Jupiter', rOrb: 0.228, r: 0.0220, ang: 0.42, cyc: 1, col: ['#ebd2b2', '#a87854'], bands: true },
      { name: 'Saturn',  rOrb: 0.302, r: 0.0180, ang: 3.12, cyc: 1, col: ['#f0dfb2', '#9e8858'], ring: true },
      { name: 'Uranus',  rOrb: 0.358, r: 0.0112, ang: 5.05, cyc: 0, col: ['#9be8f2', '#4c99a8'] },
      { name: 'Neptune', rOrb: 0.402, r: 0.0110, ang: 1.72, cyc: 0, col: ['#6da4ff', '#284a9c'] },
    ];

    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const rx = p.rOrb * unit;
      const ry = rx * tilt;
      const orbFade = smoothstep(4, 14, rx) * smoothstep(w * 7.5, w * 3.8, rx);
      if (orbFade <= 0.005) continue;
      ctx.strokeStyle = p.isHome ? rgba(102, 214, 255, 0.46 * vis * orbFade) : rgba(148, 184, 232, 0.28 * vis * orbFade);
      ctx.lineWidth = p.isHome ? 1.4 : 1.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
      ctx.stroke();
    }

    // Smoothly faded Asteroid Belt (ZERO hard unit > 28 pop!)
    const astFade = smoothstep(14, 48, unit) * smoothstep(w * 12, w * 7, unit);
    if (astFade > 0.01) {
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        const ang = a.a + Math.sin(periodicPhase(t, 1, 0)) * 0.02;
        const ax = Math.cos(ang) * a.rad * unit;
        const ay = Math.sin(ang) * a.rad * tilt * unit;
        if (Math.abs(ax) > w * 0.9 || Math.abs(ay) > h * 0.9) continue;
        const sz = clamp(a.r * Math.pow(scale, 0.18), 0.9, 2.3);
        ctx.fillStyle = rgba(212, 198, 178, a.alpha * vis * astFade);
        ctx.fillRect(ax, ay, sz, sz);
      }
    }
    // Smoothly faded Kuiper Belt (ZERO hard unit > 18 pop!)
    const kuiFade = smoothstep(10, 36, unit) * smoothstep(w * 6.5, w * 3.5, unit);
    if (kuiFade > 0.01) {
      for (let i = 0; i < kuiper.length; i++) {
        const k = kuiper[i];
        const ang = k.a + Math.sin(periodicPhase(t, 1, 0)) * 0.015;
        const kx = Math.cos(ang) * k.rad * unit;
        const ky = Math.sin(ang) * k.rad * tilt * unit;
        if (Math.abs(kx) > w * 0.85 || Math.abs(ky) > h * 0.85) continue;
        const col = k.tint < 0.5 ? [142, 212, 255] : [214, 232, 252];
        ctx.fillStyle = rgba(col[0], col[1], col[2], k.alpha * vis * kuiFade);
        ctx.beginPath();
        ctx.arc(kx, ky, clamp(k.r * Math.pow(scale, 0.18), 0.75, 2.5), 0, TWO_PI);
        ctx.fill();
      }
    }

    // Golden Sun corona
    const sunR = clamp(0.022 * unit, 2.6, 48);
    const sunGlow = ctx.createRadialGradient(0, 0, sunR * 0.2, 0, 0, sunR * 4.8);
    sunGlow.addColorStop(0.0, rgba(255, 248, 214, 0.96 * vis));
    sunGlow.addColorStop(0.24, rgba(255, 198, 92, 0.70 * vis));
    sunGlow.addColorStop(0.54, rgba(255, 128, 42, 0.24 * vis));
    sunGlow.addColorStop(1.0, rgba(16, 24, 48, 0.0));
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(0, 0, sunR * 4.8, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = rgba(255, 240, 192, vis);
    ctx.beginPath();
    ctx.arc(0, 0, sunR, 0, TWO_PI);
    ctx.fill();

    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const ang = p.ang + Math.sin(periodicPhase(t, Math.max(1, p.cyc), 0)) * (p.cyc > 0 ? 0.045 : 0);
      const px = Math.cos(ang) * p.rOrb * unit;
      const py = Math.sin(ang) * p.rOrb * tilt * unit;
      if (Math.abs(px) > w * 0.9 || Math.abs(py) > h * 0.9) continue;
      if (p.isHome && rel < -2.65) continue;

      const pr = clamp(p.r * unit, 1.8, 28);

      if (p.ring && pr > 2.2) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.32);
        ctx.strokeStyle = rgba(226, 206, 162, 0.56 * vis);
        ctx.lineWidth = Math.max(1.2, pr * 0.42);
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.15, pr * 0.58, 0, Math.PI, TWO_PI);
        ctx.stroke();
        ctx.restore();
      }

      const ldx = -px / (Math.hypot(px, py) || 1);
      const ldy = -py / (Math.hypot(px, py) || 1);
      const pg = ctx.createRadialGradient(px + ldx * pr * 0.42, py + ldy * pr * 0.42, pr * 0.05, px, py, pr);
      pg.addColorStop(0.0, p.col[0]);
      pg.addColorStop(1.0, p.col[1]);
      ctx.save();
      ctx.globalAlpha = vis;
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      if (p.bands && pr > 4.5) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TWO_PI);
        ctx.clip();
        ctx.fillStyle = rgba(164, 110, 74, 0.48 * vis);
        ctx.fillRect(px - pr, py - pr * 0.42, pr * 2, pr * 0.18);
        ctx.fillRect(px - pr, py + pr * 0.12, pr * 2, pr * 0.20);
        ctx.fillStyle = rgba(212, 92, 68, 0.78 * vis);
        ctx.beginPath();
        ctx.ellipse(px + pr * 0.24, py + pr * 0.22, pr * 0.24, pr * 0.13, 0, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      if (p.ring && pr > 2.2) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.32);
        ctx.strokeStyle = rgba(242, 224, 180, 0.80 * vis);
        ctx.lineWidth = Math.max(1.2, pr * 0.42);
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.15, pr * 0.58, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      if (p.isHome && rel > -2.65 && rel < -0.5) {
        ctx.strokeStyle = rgba(102, 224, 255, 0.58 * vis);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(px, py, pr + 4.5, 0, TWO_PI);
        ctx.stroke();
      }
    }

    // Comet arcing cleanly in outer system (smooth fade!)
    const cAng = 2.48 + Math.sin(periodicPhase(t, 1, 0.8)) * 0.06;
    const cRad = 0.275 * unit;
    const cometFade = smoothstep(18, 48, cRad);
    const cx = Math.cos(cAng) * cRad;
    const cy = Math.sin(cAng) * cRad * tilt;
    if (cometFade > 0.01 && Math.abs(cx) < w * 0.7 && Math.abs(cy) < h * 0.7) {
      const len = Math.hypot(cx, cy) || 1;
      const tx = (cx / len) * clamp(unit * 0.085, 12, 74);
      const ty = (cy / len) * clamp(unit * 0.085, 12, 74);
      const tg = ctx.createLinearGradient(cx, cy, cx + tx, cy + ty);
      tg.addColorStop(0.0, rgba(168, 232, 255, 0.82 * vis * cometFade));
      tg.addColorStop(1.0, rgba(96, 178, 255, 0.0));
      ctx.strokeStyle = tg;
      ctx.lineWidth = clamp(unit * 0.009, 1.5, 5.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + tx, cy + ty);
      ctx.stroke();
      ctx.fillStyle = rgba(232, 250, 255, 0.95 * vis * cometFade);
      ctx.beginPath();
      ctx.arc(cx, cy, clamp(unit * 0.0045, 1.5, 3.4), 0, TWO_PI);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawSolar(ctx, w, h, t, camL) {
    drawSolarSystem(ctx, w, h, t, camL);
    drawMoonSystem(ctx, w, h, t, camL);
    drawPlanetEarth(ctx, w, h, t, camL);
  }

  Z.drawSolar = drawSolar;
})(window);
