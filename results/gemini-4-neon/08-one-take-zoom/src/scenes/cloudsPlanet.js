// Layer 6 (Above the Storm Clouds, L=7.25) & Layer 7 (Planet Earth-like World, L=9.05)
// Physically layered:
// - Planet (L7) sits behind Clouds (L6) & City (L5), with our coastal metropolis right at (0,0) on the night hemisphere.
// - Clouds (L6) part around a natural glowing clearing directly over (0,0) so the city shines through from below,
//   while towering moonlit thunderheads, sheet lightning, and a high-altitude jet surround it!
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;

  // --- Pre-seed Storm Cloud Deck (L6) ---
  // Arranged in a swirling vortex ring leaving a clear natural opening right above our downtown city (r < 0.055)!
  const CLOUD_DATA = (function () {
    const rng = M.mulberry32(66109);
    const puffs = [];

    // 1. Inner golden-lit cloud collar framing the city clearing (r = 0.08 .. 0.36)
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * M.TAU + (rng() - 0.5) * 0.25;
      const dist = 0.095 + rng() * 0.28;
      const rad = 0.048 + dist * 0.36 + rng() * 0.045;
      puffs.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist * 0.86,
        r: rad,
        warm: Math.max(0, 1 - dist / 0.34), // warm golden city light bouncing off cloud undersides!
        layer: 0,
        driftAng: ang,
        phase: rng() * M.TAU,
      });
    }

    // 2. Mid-altitude billowing storm cloud banks (r = 0.28 .. 1.65)
    for (let i = 0; i < 110; i++) {
      const ang = rng() * M.TAU;
      const dist = 0.26 + Math.pow(rng(), 0.72) * 1.45;
      const rad = 0.10 + rng() * 0.24;
      puffs.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist * 0.82,
        r: rad,
        warm: Math.max(0, 0.35 - dist * 0.4),
        layer: 1,
        driftAng: ang,
        phase: rng() * M.TAU,
      });
    }

    // 3. Secondary distant coastal city light clusters glowing softly beneath thinner cloud patches
    const subCities = [
      { x: -0.62, y: 0.28, r: 0.22, int: 0.65 },
      { x: -0.45, y: -0.52, r: 0.18, int: 0.52 },
      { x: 0.38, y: -0.64, r: 0.20, int: 0.58 },
      { x: -1.08, y: -0.18, r: 0.24, int: 0.48 },
      { x: 0.14, y: 0.82, r: 0.16, int: 0.45 },
    ];

    // 4. Thunderhead sheet-lightning cells (soft periodic electrical flashes inside clouds!)
    const lightningCells = [
      { x: -0.34, y: -0.22, r: 0.24, cycles: 9, phase: 0.4 },
      { x: 0.42, y: 0.18, r: 0.28, cycles: 7, phase: 2.1 },
      { x: -0.22, y: 0.44, r: 0.22, cycles: 11, phase: 4.5 },
    ];

    return { puffs, subCities, lightningCells };
  })();

  // --- Pre-seed Planet (L7) Geometry ---
  // Planet sphere centered at (+0.20, +0.11) with radius PLANET_R = 0.70
  // so our coastal metropolis sits right at (0, 0) on the night hemisphere (~0.23 units from globe center)!
  const PLANET_CX = 0.20;
  const PLANET_CY = 0.11;
  const PLANET_R = 0.70;

  const PLANET_DATA = (function () {
    const rng = M.mulberry32(77351);

    // Procedural continent blobs (landmasses on our night-terminator Earth-like world)
    // Primary landmass directly spans (0,0) on its eastern coastal bay!
    const landPolys = [
      // Main coastal continent passing through (0, 0)!
      [
        [-0.36, -0.34], [-0.14, -0.40], [0.08, -0.32], [0.16, -0.15],
        [0.05, -0.02], [0.06, 0.10], [-0.02, 0.24], [-0.16, 0.36],
        [-0.34, 0.30], [-0.46, 0.10], [-0.44, -0.14],
      ],
      // Dawn-side eastern landmass (catches the sunlit cyan-gold dawn terminator!)
      [
        [0.36, -0.42], [0.64, -0.32], [0.82, -0.08], [0.76, 0.24],
        [0.54, 0.38], [0.38, 0.20], [0.42, -0.04], [0.30, -0.22],
      ],
      // Southern archipelago & peninsula
      [
        [-0.08, 0.44], [0.18, 0.42], [0.42, 0.54], [0.30, 0.72],
        [0.02, 0.74], [-0.18, 0.60],
      ],
      // Northern polar continent rim
      [
        [-0.18, -0.52], [0.16, -0.56], [0.44, -0.48], [0.28, -0.38], [-0.06, -0.42],
      ],
    ];

    // Golden city-light hubs & spiderweb highway networks across the dark night continents!
    const cityHubs = [
      { x: 0.0, y: 0.0, r: 0.048, b: 1.0 },     // OUR RAINY METROPOLIS right at (0,0)!
      { x: -0.09, y: -0.11, r: 0.032, b: 0.85 },
      { x: -0.18, y: -0.22, r: 0.036, b: 0.90 },
      { x: -0.28, y: -0.06, r: 0.028, b: 0.75 },
      { x: -0.16, y: 0.14, r: 0.034, b: 0.82 },
      { x: -0.26, y: 0.24, r: 0.026, b: 0.72 },
      { x: -0.06, y: 0.22, r: 0.024, b: 0.70 },
      { x: 0.06, y: -0.20, r: 0.030, b: 0.80 },
      { x: -0.35, y: 0.08, r: 0.024, b: 0.65 },
      { x: 0.04, y: 0.52, r: 0.028, b: 0.75 },
      { x: 0.22, y: 0.56, r: 0.026, b: 0.70 },
      { x: 0.44, y: 0.18, r: 0.025, b: 0.65 },
      { x: 0.46, y: -0.14, r: 0.028, b: 0.60 },
    ];
    const cityLinks = [
      [0, 1], [1, 2], [1, 3], [0, 4], [4, 5], [4, 6], [0, 7], [1, 7], [3, 8], [5, 8], [6, 9], [9, 10],
    ];

    // Fine scattered night-city sparks around hubs
    const sparks = [];
    for (let i = 0; i < 160; i++) {
      const h = cityHubs[Math.floor(rng() * cityHubs.length)];
      const ang = rng() * M.TAU;
      const d = Math.pow(rng(), 0.7) * h.r * 3.1;
      sparks.push({
        x: h.x + Math.cos(ang) * d,
        y: h.y + Math.sin(ang) * d,
        r: 0.002 + rng() * 0.0045,
        a: 0.35 + rng() * 0.6,
      });
    }

    // Sweeping planetary cloud spirals / cyclone bands (avoiding directly smothering (0,0))
    const cloudBands = [];
    for (let i = 0; i < 55; i++) {
      const ang = rng() * M.TAU;
      const rad = Math.sqrt(rng()) * PLANET_R * 0.92;
      const px = PLANET_CX + Math.cos(ang) * rad;
      const py = PLANET_CY + Math.sin(ang) * rad;
      if (Math.hypot(px, py) < 0.065) continue; // keep eye open above our city!
      cloudBands.push({
        x: px,
        y: py,
        rx: 0.06 + rng() * 0.15,
        ry: 0.022 + rng() * 0.048,
        rot: -0.35 + (rng() - 0.5) * 0.55,
        a: 0.08 + rng() * 0.16,
      });
    }

    return { landPolys, cityHubs, cityLinks, sparks, cloudBands };
  })();

  // --- LAYER 6 (UNDER-CLOUD BASE): Regional coastal night horizon below the storm deck ---
  function drawCloudsUnderlay(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL6 = M.wrapSigned(OZ.L.clouds - u, OZ.U_TOTAL);
    if (dL6 > 2.05 || dL6 < -2.2) return;
    const s = R * Math.pow(10, dL6);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const underVis = 1 - M.smoothstep(1.25, 1.98, dL6);
    if (underVis < 0.005) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.globalAlpha = underVis;

    // Secondary neighboring coastal cities glowing amber beneath the regional clouds
    for (let i = 0; i < CLOUD_DATA.subCities.length; i++) {
      const c = CLOUD_DATA.subCities[i];
      const g = ctx.createRadialGradient(c.x, c.y, 0.008, c.x, c.y, c.r);
      g.addColorStop(0, `rgba(255, 224, 145, ${(0.82 * c.int).toFixed(3)})`);
      g.addColorStop(0.38, `rgba(255, 162, 78, ${(0.36 * c.int).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 120, 50, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, M.TAU);
      ctx.fill();
    }

    // Highway light filaments linking our city at (0,0) to neighboring coastal cities!
    ctx.strokeStyle = 'rgba(255, 204, 118, 0.42)';
    ctx.lineWidth = 0.010;
    for (let i = 0; i < CLOUD_DATA.subCities.length; i++) {
      const c = CLOUD_DATA.subCities[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(c.x * 0.5 + 0.06, c.y * 0.5 - 0.05, c.x, c.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  // --- LAYER 6 (OVERHANGING STORM CLOUDS): Drawn OVER Layer 5 City with a clear opening at (0,0)! ---
  function drawStormClouds(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL6 = M.wrapSigned(OZ.L.clouds - u, OZ.U_TOTAL);
    // Smooth altitude entry as camera climbs out of the rainy city (u ~ 5.3 -> 6.3) through clouds (7.25) to Planet (9.05)!
    if (dL6 > 2.05 || dL6 < -2.45) return;
    const cloudVis = 1 - M.smoothstep(0.95, 1.95, dL6);
    if (cloudVis < 0.004) return;
    const s = R * Math.pow(10, dL6);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Gentle periodic wind drift (small amplitude circular orbit so t=0 === t=90!)
    const driftX = 0.014 * M.pCos(t, 1, 0);
    const driftY = 0.010 * M.pSin(t, 1, 0);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.globalAlpha = cloudVis;

    // 1. Storm cloud banks surrounding the clear eye over our golden city!
    // Keep center clearing crisp so the downtown metropolis glows brightly through the cloud break!
    const invS = 1 / s;
    const visHalfX = (w * 0.78) * invS;
    const visHalfY = (h * 0.78) * invS;

    // Subtle deep stormy atmosphere rim strictly OUTSIDE the city clearing (r > 0.16)
    const deckFog = ctx.createRadialGradient(0, 0, 0.16, 0, 0, 1.85);
    deckFog.addColorStop(0, 'rgba(10, 16, 34, 0)');
    deckFog.addColorStop(0.22, 'rgba(18, 26, 52, 0.34)');
    deckFog.addColorStop(0.58, 'rgba(24, 38, 72, 0.44)');
    deckFog.addColorStop(1, 'rgba(12, 20, 42, 0)');
    ctx.fillStyle = deckFog;
    ctx.beginPath();
    ctx.arc(0, 0, 1.85, 0, M.TAU);
    ctx.fill();

    // Warm golden glow radiating upward from the metropolis through the cloud break!
    ctx.globalCompositeOperation = 'lighter';
    const eyeGlow = ctx.createRadialGradient(0, 0, 0.008, 0, 0, 0.36);
    eyeGlow.addColorStop(0, 'rgba(255, 225, 148, 0.68)');
    eyeGlow.addColorStop(0.38, 'rgba(255, 174, 82, 0.30)');
    eyeGlow.addColorStop(1, 'rgba(255, 130, 50, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 0.36, 0, M.TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    for (let i = 0; i < CLOUD_DATA.puffs.length; i++) {
      const p = CLOUD_DATA.puffs[i];
      const px = p.x + driftX * (p.layer === 0 ? 0.6 : 1.2);
      const py = p.y + driftY * (p.layer === 0 ? 0.6 : 1.2);
      const rx = p.r * 1.48;
      const ry = p.r * 0.88;
      if (Math.abs(px) - rx > visHalfX || Math.abs(py) - rx > visHalfY) continue;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.driftAng * 0.25 - 0.18);
      ctx.scale(1.48, 0.88);
      const g = ctx.createRadialGradient(p.r * 0.16, -p.r * 0.18, p.r * 0.05, 0, 0, p.r);
      if (p.warm > 0.12) {
        // Inner collar clouds warmly illuminated golden-amber from underneath by the metropolis!
        const wMix = p.warm;
        const cr = Math.round(M.lerp(115, 245, wMix));
        const cg = Math.round(M.lerp(142, 182, wMix));
        const cb = Math.round(M.lerp(195, 118, wMix));
        g.addColorStop(0, `rgba(${cr},${cg},${cb},0.72)`);
        g.addColorStop(0.48, `rgba(${Math.round(cr * 0.56)},${Math.round(cg * 0.60)},${Math.round(cb * 0.76)},0.42)`);
        g.addColorStop(1, 'rgba(16, 26, 52, 0)');
      } else {
        // Moonlit luminous silver-blue high-altitude cumulonimbus ridges!
        g.addColorStop(0, 'rgba(195, 222, 252, 0.58)');
        g.addColorStop(0.40, 'rgba(92, 126, 182, 0.40)');
        g.addColorStop(0.76, 'rgba(28, 44, 82, 0.18)');
        g.addColorStop(1, 'rgba(12, 20, 42, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, M.TAU);
      ctx.fill();
      ctx.restore();
    }

    // 2. Soft periodic sheet-lightning glows pulsing inside distant thunderheads!
    // Uses smooth raised power-of-sine pulse (strictly smooth so it never creates a sudden cut spike!)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < CLOUD_DATA.lightningCells.length; i++) {
      const lc = CLOUD_DATA.lightningCells[i];
      const wave = Math.max(0, M.pSin(t, lc.cycles, lc.phase));
      const flash = Math.pow(wave, 8) * 0.52;
      if (flash < 0.02) continue;
      const lg = ctx.createRadialGradient(lc.x, lc.y, 0.01, lc.x, lc.y, lc.r);
      lg.addColorStop(0, `rgba(210, 238, 255, ${flash.toFixed(3)})`);
      lg.addColorStop(0.45, `rgba(120, 175, 255, ${(flash * 0.45).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(70, 120, 220, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lc.x, lc.y, lc.r, 0, M.TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // 3. High-altitude jet cruising smoothly across the moonlit cloud deck with blinking nav strobe!
    const jetCyc = M.pCycle(t, 2, 0.35);
    const jx = -1.2 + jetCyc * 2.4;
    const jy = -0.34 + jetCyc * 0.24;
    // Faint silvery contrail fading behind aircraft
    const cGrad = ctx.createLinearGradient(jx - 0.36, jy - 0.036, jx, jy);
    cGrad.addColorStop(0, 'rgba(180, 210, 250, 0)');
    cGrad.addColorStop(1, 'rgba(195, 222, 255, 0.32)');
    ctx.strokeStyle = cGrad;
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.moveTo(jx - 0.36, jy - 0.036);
    ctx.lineTo(jx, jy);
    ctx.stroke();
    // Tiny aircraft glint + periodic wingtip strobe
    const strobe = 0.35 + 0.65 * Math.pow(Math.max(0, M.pSin(t, 45, 0)), 4);
    ctx.fillStyle = `rgba(255, 245, 225, ${strobe.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(jx, jy, 0.009, 0, M.TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 75, 95, 0.85)';
    ctx.beginPath();
    ctx.arc(jx - 0.011, jy + 0.009, 0.005, 0, M.TAU);
    ctx.fill();

    ctx.restore();
  }

  // --- LAYER 7: Night-Terminator Planet Viewed From Space (L = 9.05) ---
  function drawPlanet(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL7 = M.wrapSigned(OZ.L.planet - u, OZ.U_TOTAL);
    // Visible from u ~ 6.4 (curved surface under clouds) all the way out to u ~ 12.2 (glowing blue marble in star system!)
    if (dL7 > 2.75 || dL7 < -3.2) return;
    const s = R * Math.pow(10, dL7);
    const cx = w * 0.5;
    const cy = h * 0.5;

    const px = cx + PLANET_CX * s;
    const py = cy + PLANET_CY * s;
    const pr = PLANET_R * s;

    // When shrunk to a tiny orb (< 3px) inside Inner Star System, draw a crisp luminous blue planet dot!
    if (pr < 3.5) {
      if (pr < 0.35) return;
      ctx.save();
      const glowR = Math.max(2.5, pr * 3.8);
      const pg = ctx.createRadialGradient(px, py, 0, px, py, glowR);
      pg.addColorStop(0, 'rgba(190, 240, 255, 0.95)');
      pg.addColorStop(0.35, 'rgba(72, 178, 255, 0.65)');
      pg.addColorStop(1, 'rgba(40, 120, 255, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, glowR, 0, M.TAU);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // 1. Outer Atmospheric Rayleigh Cyan Halo (strictly concentric for butter-smooth falloff!)
    const atmoOuter = ctx.createRadialGradient(
      PLANET_CX, PLANET_CY, PLANET_R * 0.94,
      PLANET_CX, PLANET_CY, PLANET_R * 1.24
    );
    atmoOuter.addColorStop(0, 'rgba(98, 215, 255, 0.56)');
    atmoOuter.addColorStop(0.28, 'rgba(56, 158, 255, 0.24)');
    atmoOuter.addColorStop(0.66, 'rgba(32, 92, 210, 0.06)');
    atmoOuter.addColorStop(1, 'rgba(15, 45, 130, 0)');
    ctx.fillStyle = atmoOuter;
    ctx.beginPath();
    ctx.arc(PLANET_CX, PLANET_CY, PLANET_R * 1.24, 0, M.TAU);
    ctx.fill();

    // Soft sunlit cyan bloom along the upper-right dawn limb
    ctx.globalCompositeOperation = 'lighter';
    const dawnGlow = ctx.createRadialGradient(
      PLANET_CX + PLANET_R * 0.62, PLANET_CY - PLANET_R * 0.36, PLANET_R * 0.05,
      PLANET_CX + PLANET_R * 0.62, PLANET_CY - PLANET_R * 0.36, PLANET_R * 0.68
    );
    dawnGlow.addColorStop(0, 'rgba(130, 232, 255, 0.36)');
    dawnGlow.addColorStop(0.5, 'rgba(62, 168, 255, 0.12)');
    dawnGlow.addColorStop(1, 'rgba(40, 120, 255, 0)');
    ctx.fillStyle = dawnGlow;
    ctx.beginPath();
    ctx.arc(PLANET_CX + PLANET_R * 0.62, PLANET_CY - PLANET_R * 0.36, PLANET_R * 0.68, 0, M.TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // 2. Clip to the planet sphere disk!
    ctx.save();
    ctx.beginPath();
    ctx.arc(PLANET_CX, PLANET_CY, PLANET_R, 0, M.TAU);
    ctx.clip();

    // Base nocturnal deep ocean sphere gradient (circle 0 strictly inside circle 1 so Canvas2D never inverts!)
    const oceanGrad = ctx.createRadialGradient(
      PLANET_CX + PLANET_R * 0.52, PLANET_CY - PLANET_R * 0.30, PLANET_R * 0.05,
      PLANET_CX, PLANET_CY, PLANET_R * 1.12
    );
    oceanGrad.addColorStop(0, '#44b4ec');   // sunlit dawn ocean limb!
    oceanGrad.addColorStop(0.22, '#16528c');
    oceanGrad.addColorStop(0.45, '#0b2147');
    oceanGrad.addColorStop(0.70, '#071128');
    oceanGrad.addColorStop(1, '#040917');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(PLANET_CX - PLANET_R - 0.02, PLANET_CY - PLANET_R - 0.02, PLANET_R * 2.04, PLANET_R * 2.04);

    // Continental landmasses
    for (let i = 0; i < PLANET_DATA.landPolys.length; i++) {
      const poly = PLANET_DATA.landPolys[i];
      ctx.beginPath();
      for (let k = 0; k < poly.length; k++) {
        const [lx, ly] = poly[k];
        if (k === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.closePath();
      // Dawn-side landmass catches cool sunlit teal-olive tint; night side stays deep nocturnal indigo-slate
      const isDawn = (i === 1);
      ctx.fillStyle = isDawn ? 'rgba(32, 86, 102, 0.72)' : 'rgba(14, 24, 46, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isDawn ? 'rgba(110, 215, 225, 0.25)' : 'rgba(42, 72, 118, 0.35)';
      ctx.lineWidth = 0.005;
      ctx.stroke();
    }

    // Golden Spiderweb City-Light Highways & Hubs on Night Hemisphere!
    // Fade highways smoothly when zoomed deep inside Clouds (dL7 > 0.7) so thick lines never streak behind storm clouds!
    const linksVis = 1 - M.smoothstep(0.60, 1.35, dL7);
    if (linksVis > 0.01) {
      ctx.strokeStyle = `rgba(255, 182, 88, ${(0.45 * linksVis).toFixed(3)})`;
      ctx.lineWidth = 0.005;
      for (let i = 0; i < PLANET_DATA.cityLinks.length; i++) {
        const [a, b] = PLANET_DATA.cityLinks[i];
        const ha = PLANET_DATA.cityHubs[a];
        const hb = PLANET_DATA.cityHubs[b];
        ctx.beginPath();
        ctx.moveTo(ha.x, ha.y);
        ctx.quadraticCurveTo(
          (ha.x + hb.x) * 0.5 + 0.015,
          (ha.y + hb.y) * 0.5 - 0.015,
          hb.x,
          hb.y
        );
        ctx.stroke();
      }
    }

    // Center golden metropolis proxy ONLY visible once zoomed out from L6 clouds (never washes L6!)
    const hubProxyVis = 1 - M.smoothstep(0.45, 1.35, dL7);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < PLANET_DATA.cityHubs.length; i++) {
      const h = PLANET_DATA.cityHubs[i];
      const mul = i === 0 ? hubProxyVis : 1.0;
      if (mul < 0.01) continue;
      const hg = ctx.createRadialGradient(h.x, h.y, 0.002, h.x, h.y, h.r);
      hg.addColorStop(0, `rgba(255, 232, 165, ${(0.9 * h.b * mul).toFixed(3)})`);
      hg.addColorStop(0.4, `rgba(255, 168, 72, ${(0.45 * h.b * mul).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(255, 130, 40, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, M.TAU);
      ctx.fill();
    }
    for (let i = 0; i < PLANET_DATA.sparks.length; i++) {
      const sp = PLANET_DATA.sparks[i];
      ctx.fillStyle = `rgba(255, 206, 120, ${sp.a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, M.TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // Sweeping soft planetary cloud spirals & weather systems (soft radial wisps, zero hard oval seams!)
    const cDrift = 0.015 * M.pSin(t, 1, 0);
    for (let i = 0; i < PLANET_DATA.cloudBands.length; i++) {
      const cb = PLANET_DATA.cloudBands[i];
      ctx.save();
      ctx.translate(cb.x + cDrift, cb.y);
      ctx.rotate(cb.rot);
      ctx.scale(1, cb.ry / cb.rx);
      const dawnness = M.smoothstep(0.08, 0.68, cb.x);
      const cg = ctx.createRadialGradient(0, 0, cb.rx * 0.05, 0, 0, cb.rx * 1.15);
      if (dawnness > 0.30) {
        const a = cb.a * (1.2 + dawnness * 1.35);
        cg.addColorStop(0, `rgba(228, 246, 255, ${a.toFixed(3)})`);
        cg.addColorStop(0.55, `rgba(185, 224, 250, ${(a * 0.42).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(140, 195, 240, 0)');
      } else {
        const a = cb.a * 0.75;
        cg.addColorStop(0, `rgba(142, 178, 230, ${a.toFixed(3)})`);
        cg.addColorStop(0.55, `rgba(92, 128, 185, ${(a * 0.35).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(40, 68, 120, 0)');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, cb.rx * 1.15, 0, M.TAU);
      ctx.fill();
      ctx.restore();
    }

    // Shimmering Emerald & Violet Aurora Borealis dancing near the northern polar rim!
    ctx.globalCompositeOperation = 'lighter';
    const aurShift = 0.025 * M.pSin(t, 3, 0);
    for (let k = 0; k < 2; k++) {
      const aGrad = ctx.createLinearGradient(0.0, -0.56, 0.45, -0.44);
      aGrad.addColorStop(0, 'rgba(60, 255, 185, 0)');
      aGrad.addColorStop(0.35, k === 0 ? 'rgba(65, 255, 185, 0.42)' : 'rgba(165, 95, 255, 0.32)');
      aGrad.addColorStop(0.68, k === 0 ? 'rgba(80, 235, 255, 0.35)' : 'rgba(75, 255, 175, 0.25)');
      aGrad.addColorStop(1, 'rgba(90, 140, 255, 0)');
      ctx.strokeStyle = aGrad;
      ctx.lineWidth = k === 0 ? 0.036 : 0.022;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-0.08, -0.46 + k * 0.025);
      ctx.bezierCurveTo(
        0.08 + aurShift, -0.55 - k * 0.015,
        0.26 - aurShift, -0.53 + k * 0.02,
        0.44, -0.42 + k * 0.018
      );
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    // Crisp sunlit atmospheric dawn crescent rim strictly inside the sphere edge!
    // Inner circle (offset 0.14*R, r0 = 0.76*R -> max extent 0.90*R < 1.0*R!) guarantees valid non-inverted Canvas2D gradient!
    const rimGrad = ctx.createRadialGradient(
      PLANET_CX - PLANET_R * 0.12, PLANET_CY + PLANET_R * 0.08, PLANET_R * 0.72,
      PLANET_CX, PLANET_CY, PLANET_R
    );
    rimGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rimGrad.addColorStop(0.62, 'rgba(55, 165, 245, 0.06)');
    rimGrad.addColorStop(0.88, 'rgba(115, 222, 255, 0.48)');
    rimGrad.addColorStop(1, 'rgba(215, 248, 255, 0.88)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(PLANET_CX, PLANET_CY, PLANET_R, 0, M.TAU);
    ctx.fill();

    // Subtle dark shadow terminator over lower-left night limb for rich 3D spherical volume
    const nightLimb = ctx.createRadialGradient(
      PLANET_CX + PLANET_R * 0.34, PLANET_CY - PLANET_R * 0.20, PLANET_R * 0.18,
      PLANET_CX, PLANET_CY, PLANET_R * 1.05
    );
    nightLimb.addColorStop(0, 'rgba(0, 0, 0, 0)');
    nightLimb.addColorStop(0.65, 'rgba(4, 8, 22, 0.14)');
    nightLimb.addColorStop(1, 'rgba(3, 6, 16, 0.56)');
    ctx.fillStyle = nightLimb;
    ctx.beginPath();
    ctx.arc(PLANET_CX, PLANET_CY, PLANET_R, 0, M.TAU);
    ctx.fill();

    ctx.restore(); // end sphere clip

    // 3. Orbiting Space Station tiny glint gliding across upper orbital arc (periodic!)
    const issAng = -2.2 + M.pCycle(t, 2, 0.1) * M.TAU;
    const issX = PLANET_CX + Math.cos(issAng) * (PLANET_R * 1.10);
    const issY = PLANET_CY + Math.sin(issAng) * (PLANET_R * 1.10);
    ctx.fillStyle = '#e8f8ff';
    ctx.beginPath();
    ctx.arc(issX, issY, 0.0085, 0, M.TAU);
    ctx.fill();

    // 4. Silvery Crescent Moon orbiting further out (periodic subtle orbital progression!)
    const moonAng = -0.68 + M.pSin(t, 1, 0) * 0.08;
    const moonDist = PLANET_R * 1.72;
    const mx = PLANET_CX + Math.cos(moonAng) * moonDist;
    const my = PLANET_CY + Math.sin(moonAng) * moonDist;
    const mr = 0.095;
    // Moon shadow sphere
    ctx.fillStyle = '#151c2e';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, M.TAU);
    ctx.fill();
    // Lit sunlit moon crescent
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, M.TAU);
    ctx.clip();
    const mGrad = ctx.createRadialGradient(mx + mr * 0.55, my - mr * 0.35, mr * 0.1, mx, my, mr * 1.25);
    mGrad.addColorStop(0, '#eef4ff');
    mGrad.addColorStop(0.55, '#a6b7d4');
    mGrad.addColorStop(0.82, '#2c3954');
    mGrad.addColorStop(1, '#101626');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, M.TAU);
    ctx.fill();
    // Subtle moon craters
    ctx.fillStyle = 'rgba(40, 52, 78, 0.28)';
    ctx.beginPath();
    ctx.arc(mx + 0.025, my - 0.02, 0.018, 0, M.TAU);
    ctx.arc(mx + 0.045, my + 0.024, 0.012, 0, M.TAU);
    ctx.arc(mx - 0.01, my + 0.032, 0.015, 0, M.TAU);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  OZ.Scenes = OZ.Scenes || {};
  OZ.Scenes.CloudsPlanet = {
    drawCloudsUnderlay,
    drawStormClouds,
    drawPlanet,
  };
})(window);
