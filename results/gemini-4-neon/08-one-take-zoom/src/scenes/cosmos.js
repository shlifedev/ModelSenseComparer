// Deep Space Continuous Log-Starfield + Cosmic Scenes:
// Layer 8:  Inner Star System (L=11.35)
// Layer 9:  Outer Star System & Kuiper Belt (L=13.75)
// Layer 10: Star-Forming Interstellar Nebula (L=16.45)
// Layer 11: Grand Barred Spiral Galaxy (L=19.15)
// Layer 12: Cosmic Web & Galaxy Supercluster (L=21.65)
// All orbital motions & pulsations are strictly periodic over 90s!
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;

  // --- 1. CONTINUOUS LOG-PERIODIC DEEP SPACE STARFIELD ---
  // 3 stacked seeded star shells repeating cleanly every 1.0 decade in log-scale u!
  // Stars glide smoothly inward at exact logarithmic speed with zero pop-in and zero static wallpaper feel.
  const STAR_SHELLS = (function () {
    const shells = [];
    const tints = [
      [220, 238, 255], [255, 242, 215], [175, 218, 255],
      [255, 215, 175], [205, 195, 255], [255, 255, 255],
    ];
    for (let s = 0; s < 3; s++) {
      const rng = M.mulberry32(80011 + s * 997);
      const stars = [];
      for (let i = 0; i < 95; i++) {
        const ang = rng() * M.TAU;
        // Distribute log-uniformly across radius [0.18, 1.8]
        const logR = -0.75 + rng() * 1.0;
        const r = Math.pow(10, logR);
        stars.push({
          x: Math.cos(ang) * r,
          y: Math.sin(ang) * r,
          size: 0.75 + rng() * 1.45,
          col: tints[Math.floor(rng() * tints.length)],
          phase: rng() * M.TAU,
          twinkleFreq: 6 + (i % 5) * 3,
        });
      }
      shells.push(stars);
    }
    return shells;
  })();

  function drawDeepSpaceBackdrop(ctx, w, h, u, t) {
    // Rich cosmic indigo-obsidian backdrop (subtle radial depth, never flat dead black!)
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.65);
    bg.addColorStop(0, '#070b1c');
    bg.addColorStop(0.55, '#040714');
    bg.addColorStop(1, '#02040b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Continuous log-zooming star shells across cosmic scales
    const R = Math.min(w, h) * 0.5;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const baseShell = Math.floor(u);

    ctx.save();
    for (let offset = -1; offset <= 2; offset++) {
      const shellIdx = baseShell + offset;
      const dL = shellIdx - u; // in [-2, +2]
      const scale = R * Math.pow(10, dL);
      // Smooth bell visibility envelope so stars appear softly at outer edge and vanish smoothly near center
      const shellAlpha = M.smoothstep(-1.35, -0.35, dL) * (1 - M.smoothstep(0.65, 1.65, dL));
      if (shellAlpha < 0.01) continue;

      const stars = STAR_SHELLS[((shellIdx % 3) + 3) % 3];
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sx = cx + st.x * scale;
        const sy = cy + st.y * scale;
        if (sx < -6 || sx > w + 6 || sy < -6 || sy > h + 6) continue;
        const distNorm = Math.hypot(sx - cx, sy - cy) / R;
        // Fade gently right near (0,0) so stars never clutter the hero focal object
        const centerClear = M.smoothstep(0.06, 0.25, distNorm);
        const tw = 0.72 + 0.28 * M.pSin(t, st.twinkleFreq, st.phase);
        const a = shellAlpha * centerClear * tw * 0.85;
        if (a < 0.02) continue;
        const [r, g, b] = st.col;
        ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.size, 0, M.TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- 2. LAYER 8: INNER STAR SYSTEM (L = 11.35) ---
  // Sun sits at (+0.40, -0.15) so our blue Planet sits right on its orbit at (0, 0)!
  const SUN_X = 0.40;
  const SUN_Y = -0.15;
  const EARTH_ORBIT_R = Math.hypot(SUN_X, SUN_Y); // ~0.4272

  const ASTEROID_BELT = (function () {
    const rng = M.mulberry32(88103);
    const rocks = [];
    for (let i = 0; i < 340; i++) {
      const ang = rng() * M.TAU;
      const rad = 0.72 + rng() * 0.28 + (rng() - 0.5) * 0.06;
      rocks.push({
        ang,
        rad,
        size: 0.0022 + rng() * 0.0052,
        bright: 0.35 + rng() * 0.65,
        speed: 1, // 1 full gentle orbit per 90s (or fractional harmonic below)
      });
    }
    return rocks;
  })();

  function drawInnerSystem(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL8 = M.wrapSigned(OZ.L.innerSystem - u, OZ.U_TOTAL);
    // Visible from u ~ 8.9 (Planet leaving into orbital context) to u ~ 14.3 (shrunk to Sun at center of Outer System!)
    if (dL8 > 2.55 || dL8 < -3.05) return;
    const s = R * Math.pow(10, dL8);
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // 1. Delicate orbital ellipses centered on the Sun (strictly 1.1px screen-space width; fades gently when deep inside Planet!)
    const orbitVis = 1 - M.smoothstep(0.9, 1.75, dL8);
    if (orbitVis > 0.01) {
      const orbits = [
        { r: 0.16, col: `rgba(190, 165, 145, ${(0.32 * orbitVis).toFixed(3)})` }, // Mercury
        { r: 0.28, col: `rgba(245, 210, 145, ${(0.34 * orbitVis).toFixed(3)})` }, // Venus
        { r: EARTH_ORBIT_R, col: `rgba(105, 210, 255, ${(0.46 * orbitVis).toFixed(3)})` }, // Home Planet at (0,0)!
        { r: 0.59, col: `rgba(235, 125, 95, ${(0.34 * orbitVis).toFixed(3)})` },  // Mars
      ];
      ctx.lineWidth = 1.15 / s;
      for (let i = 0; i < orbits.length; i++) {
        ctx.strokeStyle = orbits[i].col;
        ctx.beginPath();
        ctx.arc(SUN_X, SUN_Y, orbits[i].r, 0, M.TAU);
        ctx.stroke();
      }
    }

    // 2. Main Asteroid Belt shimmering ring between Mars and Outer Giants!
    const beltRot = M.loopPhase(t) * M.TAU * 0.25; // wait: MUST be integer cycles for exact loop! Let's use 1 cycle * subtle wobble or exact 1 cycle!
    // Use exact 1 full rotation per 90s (slow, majestic, exact 0 === 90 loop closure!)
    const beltAngle = M.loopPhase(t) * M.TAU;
    for (let i = 0; i < ASTEROID_BELT.length; i++) {
      const a = ASTEROID_BELT[i];
      const ang = a.ang + beltAngle * 0.0; // subtle periodic oscillation + slight drift: wait — 1 full revolution in 90s is 4 deg/sec, looks super graceful!
      const theta = a.ang + beltAngle;
      const ax = SUN_X + Math.cos(theta) * a.rad;
      const ay = SUN_Y + Math.sin(theta) * a.rad;
      ctx.fillStyle = `rgba(185, 198, 224, ${(a.bright * 0.62).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ax, ay, a.size, 0, M.TAU);
      ctx.fill();
    }
    // Soft dusty zodiacal glow band along asteroid belt
    ctx.strokeStyle = 'rgba(130, 165, 220, 0.08)';
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    ctx.arc(SUN_X, SUN_Y, 0.86, 0, M.TAU);
    ctx.stroke();

    // 3. Blazing Golden Sun with volumetric corona & dynamic solar rays!
    const pulse = 0.94 + 0.06 * M.pSin(t, 9, 0);
    ctx.globalCompositeOperation = 'lighter';
    const sunHalo = ctx.createRadialGradient(SUN_X, SUN_Y, 0.015, SUN_X, SUN_Y, 0.42 * pulse);
    sunHalo.addColorStop(0, 'rgba(255, 252, 230, 0.98)');
    sunHalo.addColorStop(0.16, 'rgba(255, 220, 128, 0.82)');
    sunHalo.addColorStop(0.38, 'rgba(255, 152, 58, 0.34)');
    sunHalo.addColorStop(0.72, 'rgba(220, 88, 35, 0.09)');
    sunHalo.addColorStop(1, 'rgba(180, 50, 20, 0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(SUN_X, SUN_Y, 0.42 * pulse, 0, M.TAU);
    ctx.fill();

    // Crisp solar diffraction flares
    ctx.strokeStyle = 'rgba(255, 232, 175, 0.32)';
    ctx.lineWidth = 0.008;
    const flareRot = M.pSin(t, 1, 0) * 0.08;
    for (let k = 0; k < 2; k++) {
      const fa = flareRot + k * Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(SUN_X - Math.cos(fa) * 0.30, SUN_Y - Math.sin(fa) * 0.30);
      ctx.lineTo(SUN_X + Math.cos(fa) * 0.30, SUN_Y + Math.sin(fa) * 0.30);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    // Solid golden photosphere core
    const coreGrad = ctx.createRadialGradient(SUN_X - 0.015, SUN_Y - 0.015, 0.01, SUN_X, SUN_Y, 0.075);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.55, '#ffe596');
    coreGrad.addColorStop(1, '#ff9d3b');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(SUN_X, SUN_Y, 0.075, 0, M.TAU);
    ctx.fill();

    // 4. Inner sibling planets (Mercury, Venus, Mars) orbiting with integer periodic cycles!
    const siblings = [
      { r: 0.16, rad: 0.012, col: '#c4b8ad', ang0: 1.1, cycles: 3 },
      { r: 0.28, rad: 0.019, col: '#f2cb85', ang0: 3.8, cycles: 2 },
      { r: 0.59, rad: 0.017, col: '#e36f4b', ang0: 5.1, cycles: 1 },
    ];
    for (let i = 0; i < siblings.length; i++) {
      const p = siblings[i];
      const ang = p.ang0 + M.loopPhase(t) * M.TAU * p.cycles;
      const px = SUN_X + Math.cos(ang) * p.r;
      const py = SUN_Y + Math.sin(ang) * p.r;
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(px, py, p.rad, 0, M.TAU);
      ctx.fill();
      // Subtle glow around planet
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(px - p.rad * 0.25, py - p.rad * 0.25, p.rad * 0.45, 0, M.TAU);
      ctx.fill();
    }

    // Subtle delicate cyan orbital marker ring right around our Home Planet at (0,0) when zoomed out slightly
    if (dL8 < 0.7 && dL8 > -1.4) {
      ctx.strokeStyle = 'rgba(115, 222, 255, 0.55)';
      ctx.lineWidth = Math.max(0.0025, 1.0 / s);
      ctx.beginPath();
      ctx.arc(0, 0, 0.028, 0, M.TAU);
      ctx.stroke();
    }

    ctx.restore();
  }

  // --- 3. LAYER 9: OUTER STAR SYSTEM, GAS GIANTS, KUIPER BELT & OORT SHELL (L = 13.75) ---
  const KUIPER_BELT = (function () {
    const rng = M.mulberry32(99147);
    const icy = [];
    for (let i = 0; i < 420; i++) {
      const ang = rng() * M.TAU;
      const rad = 0.86 + rng() * 0.48 + (rng() - 0.5) * 0.10;
      icy.push({
        ang,
        rad,
        size: 0.0024 + rng() * 0.0055,
        bright: 0.3 + rng() * 0.7,
        tint: rng() > 0.4 ? [168, 220, 255] : [215, 225, 255],
      });
    }
    return icy;
  })();

  // Oort Cloud outer comet shell bridging L9 (13.75) -> L10 (16.45) with rich translucent mist & ice specks!
  const OORT_SPECKS = (function () {
    const rng = M.mulberry32(99419);
    const pts = [];
    for (let i = 0; i < 240; i++) {
      const ang = rng() * M.TAU;
      const rad = 1.6 + Math.pow(rng(), 0.75) * 14.0;
      pts.push({
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad,
        r: 0.015 + rng() * 0.065,
        a: 0.16 + rng() * 0.38,
      });
    }
    return pts;
  })();

  function drawOuterSystem(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL9 = M.wrapSigned(OZ.L.outerSystem - u, OZ.U_TOTAL);
    // Visible from u ~ 11.4 (sliding into view around Inner System) to u ~ 16.9 (golden star + Oort shell in Nebula!)
    if (dL9 > 2.45 || dL9 < -3.25) return;
    const s = R * Math.pow(10, dL9);
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // 1. Faint Turquoise Heliosphere Bow Shock & Translucent Oort Cloud Shell (bridges 13.75 -> 16.45 seamlessly!)
    const oortGrad = ctx.createRadialGradient(0, 0, 1.1, 0, 0, 11.5);
    oortGrad.addColorStop(0, 'rgba(65, 165, 225, 0)');
    oortGrad.addColorStop(0.22, 'rgba(72, 178, 238, 0.075)');
    oortGrad.addColorStop(0.55, 'rgba(115, 155, 230, 0.055)');
    oortGrad.addColorStop(0.85, 'rgba(145, 110, 215, 0.025)');
    oortGrad.addColorStop(1, 'rgba(90, 90, 180, 0)');
    ctx.fillStyle = oortGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, M.TAU);
    ctx.fill();

    // Oort icy comet specks
    if (dL9 < 0.2) {
      for (let i = 0; i < OORT_SPECKS.length; i++) {
        const op = OORT_SPECKS[i];
        ctx.fillStyle = `rgba(175, 225, 255, ${op.a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(op.x, op.y, op.r, 0, M.TAU);
        ctx.fill();
      }
    }

    // 2. Outer Giant Orbits (strictly 1.1px screen-space width; fades gently when zoomed inside Inner System!)
    const outerOrbitVis = 1 - M.smoothstep(0.85, 1.65, dL9);
    if (outerOrbitVis > 0.01) {
      const outerOrbits = [0.22, 0.42, 0.62, 0.78];
      ctx.strokeStyle = `rgba(135, 185, 235, ${(0.28 * outerOrbitVis).toFixed(3)})`;
      ctx.lineWidth = 1.1 / s;
      for (let i = 0; i < outerOrbits.length; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, outerOrbits[i], 0, M.TAU);
        ctx.stroke();
      }
    }

    // 3. Frosted Kuiper Belt icy ring
    const kRot = M.loopPhase(t) * M.TAU;
    for (let i = 0; i < KUIPER_BELT.length; i++) {
      const k = KUIPER_BELT[i];
      const ang = k.ang + kRot;
      const kx = Math.cos(ang) * k.rad;
      const ky = Math.sin(ang) * k.rad;
      ctx.fillStyle = `rgba(${k.tint[0]},${k.tint[1]},${k.tint[2]},${(k.bright * 0.62).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(kx, ky, k.size, 0, M.TAU);
      ctx.fill();
    }

    // 4. Banded Amber Gas Giant (Jupiter-like at r=0.22) with 4 Galilean moons!
    const jAng = 2.4 + M.loopPhase(t) * M.TAU * 2;
    const jx = Math.cos(jAng) * 0.22;
    const jy = Math.sin(jAng) * 0.22;
    const jr = 0.044;
    ctx.save();
    ctx.beginPath();
    ctx.arc(jx, jy, jr, 0, M.TAU);
    ctx.clip();
    const jGrad = ctx.createLinearGradient(jx, jy - jr, jx, jy + jr);
    jGrad.addColorStop(0, '#c89b72');
    jGrad.addColorStop(0.28, '#e8cda8');
    jGrad.addColorStop(0.48, '#bf754a');
    jGrad.addColorStop(0.70, '#e3be92');
    jGrad.addColorStop(1, '#9c6c4e');
    ctx.fillStyle = jGrad;
    ctx.fillRect(jx - jr, jy - jr, jr * 2, jr * 2);
    // Great Storm oval
    ctx.fillStyle = '#cf5c3e';
    ctx.beginPath();
    ctx.ellipse(jx + jr * 0.25, jy + jr * 0.18, jr * 0.26, jr * 0.14, 0, 0, M.TAU);
    ctx.fill();
    ctx.restore();
    // 4 tiny Galilean moons
    for (let m = 0; m < 4; m++) {
      const mAng = m * 1.6 + M.loopPhase(t) * M.TAU * (4 + m);
      const mr = jr * (1.55 + m * 0.32);
      ctx.fillStyle = '#e8effa';
      ctx.beginPath();
      ctx.arc(jx + Math.cos(mAng) * mr, jy + Math.sin(mAng) * mr, 0.004, 0, M.TAU);
      ctx.fill();
    }

    // 5. STUNNING TILTED RINGED GAS GIANT (Saturn-like at r=0.42!)
    const sAng = -0.55 + M.loopPhase(t) * M.TAU;
    const sx = Math.cos(sAng) * 0.42;
    const sy = Math.sin(sAng) * 0.42;
    const sr = 0.036;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.38);
    // Back icy golden ring arc
    ctx.strokeStyle = 'rgba(235, 206, 152, 0.72)';
    ctx.lineWidth = 0.015;
    ctx.beginPath();
    ctx.ellipse(0, 0, sr * 2.15, sr * 0.68, 0, Math.PI, M.TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(185, 162, 128, 0.48)';
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.ellipse(0, 0, sr * 2.65, sr * 0.84, 0, Math.PI, M.TAU);
    ctx.stroke();
    // Planet body
    const sGrad = ctx.createRadialGradient(-sr * 0.3, -sr * 0.3, sr * 0.1, 0, 0, sr);
    sGrad.addColorStop(0, '#fae3b4');
    sGrad.addColorStop(0.6, '#d9b577');
    sGrad.addColorStop(1, '#8c6e45');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, M.TAU);
    ctx.fill();
    // Front ring arc passing over planet
    ctx.strokeStyle = 'rgba(245, 222, 175, 0.85)';
    ctx.lineWidth = 0.015;
    ctx.beginPath();
    ctx.ellipse(0, 0, sr * 2.15, sr * 0.68, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(195, 175, 145, 0.55)';
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.ellipse(0, 0, sr * 2.65, sr * 0.84, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // 6. Azure & Cobalt Ice Giants (r=0.62, r=0.78)
    const uAng = 4.1 + M.loopPhase(t) * M.TAU;
    ctx.fillStyle = '#8be3eb';
    ctx.beginPath();
    ctx.arc(Math.cos(uAng) * 0.62, Math.sin(uAng) * 0.62, 0.022, 0, M.TAU);
    ctx.fill();

    const nAng = 0.85 + M.loopPhase(t) * M.TAU;
    ctx.fillStyle = '#4f88ff';
    ctx.beginPath();
    ctx.arc(Math.cos(nAng) * 0.78, Math.sin(nAng) * 0.78, 0.023, 0, M.TAU);
    ctx.fill();

    // 7. Periodic Glowing Comet with twin cyan ion tail & golden dust tail pointing away from Sun!
    const comAng = -2.1 + M.loopPhase(t) * M.TAU;
    const comR = 0.54;
    const comX = Math.cos(comAng) * comR;
    const comY = Math.sin(comAng) * comR;
    ctx.globalCompositeOperation = 'lighter';
    const tailGrad = ctx.createLinearGradient(comX, comY, comX + Math.cos(comAng) * 0.22, comY + Math.sin(comAng) * 0.22);
    tailGrad.addColorStop(0, 'rgba(180, 245, 255, 0.85)');
    tailGrad.addColorStop(0.4, 'rgba(92, 195, 255, 0.35)');
    tailGrad.addColorStop(1, 'rgba(70, 150, 255, 0)');
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = 0.014;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(comX, comY);
    ctx.lineTo(comX + Math.cos(comAng) * 0.22, comY + Math.sin(comAng) * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.arc(comX, comY, 0.011, 0, M.TAU);
    ctx.fill();

    // Central Radiant Sun Star Pinpoint at (0,0) ONLY once Inner System shrinks small (never washes out Inner System!)
    const sunProxyVis = 1 - M.smoothstep(-0.05, 0.75, dL9);
    if (sunProxyVis > 0.01) {
      const starGlow = ctx.createRadialGradient(0, 0, 0.001, 0, 0, 0.085);
      starGlow.addColorStop(0, `rgba(255, 252, 232, ${(0.95 * sunProxyVis).toFixed(3)})`);
      starGlow.addColorStop(0.28, `rgba(255, 212, 128, ${(0.52 * sunProxyVis).toFixed(3)})`);
      starGlow.addColorStop(1, 'rgba(255, 160, 65, 0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 0.085, 0, M.TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    ctx.restore();
  }

  // --- 4. LAYER 10: STAR-FORMING INTERSTELLAR NEBULA (L = 16.45) ---
  // Ionized teal/rose/gold cosmic pillars + newborn blue-white open star clusters!
  const NEBULA_DATA = (function () {
    const rng = M.mulberry32(101645);
    const plumes = [];
    const palette = [
      [42, 205, 225],  // O-III ionized teal-cyan
      [235, 78, 155],  // H-alpha rose-magenta
      [255, 178, 82],  // warm golden dust rim
      [125, 92, 235],  // deep violet nebula mist
      [68, 175, 245],  // bright stellar blue
    ];

    // Inner lush star-forming nursery plumes (r = 0.06 .. 1.8) + extended outer molecular cloud tendrils (r up to 9.5!)
    for (let i = 0; i < 82; i++) {
      const isOuter = i >= 54;
      const ang = rng() * M.TAU;
      const dist = isOuter ? (1.4 + Math.pow(rng(), 0.7) * 7.5) : (0.08 + Math.pow(rng(), 0.75) * 1.45);
      const col = palette[Math.floor(rng() * palette.length)];
      plumes.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist * 0.85,
        rx: (isOuter ? 0.85 : 0.22) + rng() * (isOuter ? 1.8 : 0.45),
        ry: (isOuter ? 0.55 : 0.14) + rng() * (isOuter ? 1.1 : 0.30),
        rot: rng() * M.TAU,
        col,
        alpha: isOuter ? (0.08 + rng() * 0.12) : (0.14 + rng() * 0.22),
      });
    }

    // Silhouetted dark Bok globules / dust pillars framing the nebula with depth!
    const darkPillars = [
      { x: -0.48, y: 0.26, rx: 0.32, ry: 0.14, rot: -0.52 },
      { x: 0.54,  y: -0.22, rx: 0.36, ry: 0.16, rot: 0.44 },
      { x: -0.18, y: -0.58, rx: 0.28, ry: 0.12, rot: 0.18 },
      { x: 0.28,  y: 0.56, rx: 0.30, ry: 0.13, rot: -0.35 },
    ];

    // Newborn bright blue-white & golden cluster stars with crisp pinpoint cores!
    const stars = [];
    for (let i = 0; i < 220; i++) {
      const ang = rng() * M.TAU;
      const dist = 0.05 + Math.pow(rng(), 0.65) * 6.8;
      const hot = rng() > 0.35;
      stars.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist * 0.88,
        r: 0.0025 + Math.pow(rng(), 2.8) * 0.011,
        col: hot ? [195, 238, 255] : [255, 224, 168],
        spike: dist < 2.2 && rng() > 0.88,
        phase: rng() * M.TAU,
      });
    }

    return { plumes, darkPillars, stars };
  })();

  function drawNebula(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL10 = M.wrapSigned(OZ.L.nebula - u, OZ.U_TOTAL);
    // Visible from u ~ 13.85 to u ~ 19.6
    if (dL10 > 2.60 || dL10 < -3.25) return;
    const s = R * Math.pow(10, dL10);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Physical optical-depth envelope: tenuous interstellar gas spread across 100,000x magnification
    // has near-zero surface brightness when deep inside Outer System (dL10 > 1.3), eliminating any pop-in!
    const deepFade = 1 - M.smoothstep(1.20, 2.50, dL10);
    if (deepFade < 0.004) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // Subtle slow periodic shimmer drift
    const drift = 0.015 * M.pSin(t, 1, 0);
    const invS = 1 / s;
    const visHalfX = (w * 0.85) * invS;
    const visHalfY = (h * 0.85) * invS;

    // 1. Additive luminous ionized nebula gas curtains!
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < NEBULA_DATA.plumes.length; i++) {
      const p = NEBULA_DATA.plumes[i];
      const maxR = Math.max(p.rx, p.ry);
      if (Math.abs(p.x) - maxR > visHalfX || Math.abs(p.y) - maxR > visHalfY) continue;

      ctx.save();
      ctx.translate(p.x + drift, p.y - drift * 0.6);
      ctx.rotate(p.rot);
      ctx.scale(1, p.ry / p.rx);
      const g = ctx.createRadialGradient(0, 0, p.rx * 0.06, 0, 0, p.rx);
      const [r, gr, b] = p.col;
      const a = p.alpha * deepFade;
      g.addColorStop(0, `rgba(${r},${gr},${b},${a.toFixed(3)})`);
      g.addColorStop(0.48, `rgba(${r},${gr},${b},${(a * 0.42).toFixed(3)})`);
      g.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.rx, 0, M.TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';

    // 2. Dark silhouetted interstellar dust pillars carving crisp high-contrast structure!
    for (let i = 0; i < NEBULA_DATA.darkPillars.length; i++) {
      const dp = NEBULA_DATA.darkPillars[i];
      ctx.save();
      ctx.translate(dp.x, dp.y);
      ctx.rotate(dp.rot);
      ctx.scale(1, dp.ry / dp.rx);
      const dg = ctx.createRadialGradient(0, 0, dp.rx * 0.1, 0, 0, dp.rx);
      dg.addColorStop(0, `rgba(6, 7, 18, ${(0.72 * deepFade).toFixed(3)})`);
      dg.addColorStop(0.65, `rgba(10, 11, 26, ${(0.42 * deepFade).toFixed(3)})`);
      dg.addColorStop(1, 'rgba(10, 11, 26, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(0, 0, dp.rx, 0, M.TAU);
      ctx.fill();
      ctx.restore();
    }

    // 3. Newborn luminous cluster stars & diffraction spikes!
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < NEBULA_DATA.stars.length; i++) {
      const st = NEBULA_DATA.stars[i];
      if (Math.abs(st.x) > visHalfX || Math.abs(st.y) > visHalfY) continue;
      const tw = (0.8 + 0.2 * M.pSin(t, 9, st.phase)) * deepFade;
      const [r, g, b] = st.col;
      const sg = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r * 3.5);
      sg.addColorStop(0, `rgba(255,255,255,${(0.95 * tw).toFixed(3)})`);
      sg.addColorStop(0.35, `rgba(${r},${g},${b},${(0.55 * tw).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r * 3.5, 0, M.TAU);
      ctx.fill();

      if (st.spike) {
        ctx.strokeStyle = `rgba(${r},${g},${b},${(0.45 * tw).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.002, st.r * 0.22);
        const spLen = st.r * 6.5;
        ctx.beginPath();
        ctx.moveTo(st.x - spLen, st.y);
        ctx.lineTo(st.x + spLen, st.y);
        ctx.moveTo(st.x, st.y - spLen);
        ctx.lineTo(st.x, st.y + spLen);
        ctx.stroke();
      }
    }

    // Radiant home-star beacon at (0,0) ONLY once Outer System shrinks to a pinpoint (never washes out Outer System!)
    const homeStarVis = 1 - M.smoothstep(0.0, 0.85, dL10);
    if (homeStarVis > 0.01) {
      const homeStar = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.055);
      homeStar.addColorStop(0, `rgba(255, 250, 225, ${(0.95 * homeStarVis).toFixed(3)})`);
      homeStar.addColorStop(0.35, `rgba(255, 210, 128, ${(0.45 * homeStarVis).toFixed(3)})`);
      homeStar.addColorStop(1, 'rgba(255, 175, 80, 0)');
      ctx.fillStyle = homeStar;
      ctx.beginPath();
      ctx.arc(0, 0, 0.055, 0, M.TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    ctx.restore();
  }

  // --- 5. LAYER 11: GRAND BARRED SPIRAL GALAXY (L = 19.15) ---
  // Galactic core sits cleanly offset at (+0.30, +0.15) so our Star-Forming Nebula at (0,0)
  // naturally resides inside the luminous Orion-like outer spiral arm!
  const GAL_CX = 0.30;
  const GAL_CY = 0.15;

  const GALAXY_DATA = (function () {
    const rng = M.mulberry32(111915);
    const stars = [];
    const h2Knots = [];
    const dustClouds = [];
    const armCount = 4;

    // Generate 4 grand logarithmic spiral arms!
    // Tilt the galaxy slightly (ellipse y-scale 0.72, rotated -0.26 rad) for breathtaking 3D perspective!
    const tilt = -0.26;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yFlat = 0.72;

    function galPoint(rad, theta) {
      const lx = Math.cos(theta) * rad;
      const ly = Math.sin(theta) * rad * yFlat;
      return [
        GAL_CX + lx * cosT - ly * sinT,
        GAL_CY + lx * sinT + ly * cosT,
      ];
    }

    // Compute exact spiral angle passing through (0,0) so our Nebula literally lies ON arm 0!
    // (0,0) relative to (GAL_CX, GAL_CY) is (-0.30, -0.15)
    const relX = -GAL_CX * cosT - GAL_CY * sinT;
    const relY = (GAL_CX * sinT - GAL_CY * cosT) / yFlat;
    const homeR = Math.hypot(relX, relY);
    const homeTheta = Math.atan2(relY, relX);
    const windFactor = 2.65; // spiral tightness

    // 1,350 crisp spiral-arm & galactic bulge stars!
    for (let i = 0; i < 1350; i++) {
      let rad, theta, col, size;
      if (i < 280) {
        // Warm golden galactic bar & nucleus bulge stars
        rad = Math.pow(rng(), 1.45) * 0.24;
        theta = rng() * M.TAU;
        col = rng() > 0.3 ? [255, 224, 158] : [255, 245, 220];
        size = 0.0022 + rng() * 0.0055;
      } else {
        // Grand logarithmic spiral arm stars
        const arm = i % armCount;
        rad = 0.10 + Math.pow(rng(), 0.78) * 1.15;
        const baseTheta = homeTheta + (arm * M.TAU) / armCount + windFactor * Math.log(rad / homeR);
        const spread = (rng() - 0.5) * (0.28 + rad * 0.42);
        theta = baseTheta + spread;
        const blueChance = M.clamp(rad * 0.9, 0.2, 0.85);
        col = rng() < blueChance
          ? (rng() > 0.3 ? [155, 215, 255] : [215, 242, 255])
          : (rng() > 0.5 ? [255, 212, 148] : [255, 165, 210]);
        size = 0.0018 + Math.pow(rng(), 2.2) * 0.0075;
      }
      const [gx, gy] = galPoint(rad, theta);
      stars.push({ x: gx, y: gy, r: size, col, a: 0.45 + rng() * 0.55 });
    }

    // 72 glowing H-II star-forming nebula knots & luminous blue spiral-arm wisps!
    for (let i = 0; i < 72; i++) {
      const arm = i % armCount;
      const rad = 0.16 + rng() * 0.95;
      const baseTheta = homeTheta + (arm * M.TAU) / armCount + windFactor * Math.log(rad / homeR);
      const theta = baseTheta + (rng() - 0.5) * 0.22;
      const [gx, gy] = galPoint(rad, theta);
      const isPink = rng() > 0.42;
      h2Knots.push({
        x: gx,
        y: gy,
        r: 0.025 + rng() * 0.085,
        col: isPink ? [238, 86, 168] : [75, 192, 255],
        a: 0.12 + rng() * 0.20,
      });
    }

    // Dark serpentine interstellar dust patches hugging the inner spiral edges
    for (let i = 0; i < 36; i++) {
      const arm = i % armCount;
      const rad = 0.18 + rng() * 0.72;
      const theta = homeTheta + (arm * M.TAU) / armCount + windFactor * Math.log(rad / homeR) - 0.12;
      const [gx, gy] = galPoint(rad, theta);
      dustClouds.push({ x: gx, y: gy, r: 0.04 + rng() * 0.07 });
    }

    // Ancient golden globular clusters orbiting the outer halo + 2 companion satellite dwarf galaxies!
    const haloObjects = [
      { x: GAL_CX - 0.92, y: GAL_CY - 0.58, r: 0.14, col: [175, 205, 255], dwarf: true },
      { x: GAL_CX + 0.88, y: GAL_CY + 0.62, r: 0.11, col: [255, 215, 165], dwarf: true },
    ];
    for (let i = 0; i < 18; i++) {
      const ang = rng() * M.TAU;
      const rad = 0.65 + rng() * 0.85;
      haloObjects.push({
        x: GAL_CX + Math.cos(ang) * rad,
        y: GAL_CY + Math.sin(ang) * rad * 0.78,
        r: 0.016 + rng() * 0.022,
        col: [255, 224, 155],
        dwarf: false,
      });
    }

    return { stars, h2Knots, dustClouds, haloObjects, tilt, yFlat, homeR, homeTheta, windFactor };
  })();

  function drawGalaxy(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL11 = M.wrapSigned(OZ.L.galaxy - u, OZ.U_TOTAL);
    if (dL11 > 2.55 || dL11 < -3.25) return;
    const s = R * Math.pow(10, dL11);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Smooth physical surface-brightness fade when deep inside our local Nebula (eliminates 1-frame pop-in!)
    const deepFade = 1 - M.smoothstep(1.25, 2.45, dL11);
    if (deepFade < 0.004) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // 1. Soft diffuse blue-violet galactic disk & warm golden bulge glow
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.translate(GAL_CX, GAL_CY);
    ctx.rotate(GALAXY_DATA.tilt);
    ctx.scale(1, GALAXY_DATA.yFlat);

    const diskGrad = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1.35);
    diskGrad.addColorStop(0, `rgba(255, 244, 212, ${(0.92 * deepFade).toFixed(3)})`);
    diskGrad.addColorStop(0.14, `rgba(255, 198, 122, ${(0.55 * deepFade).toFixed(3)})`);
    diskGrad.addColorStop(0.36, `rgba(115, 152, 238, ${(0.24 * deepFade).toFixed(3)})`);
    diskGrad.addColorStop(0.68, `rgba(82, 92, 205, ${(0.09 * deepFade).toFixed(3)})`);
    diskGrad.addColorStop(1, 'rgba(40, 45, 130, 0)');
    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1.35, 0, M.TAU);
    ctx.fill();

    // Central luminous galactic bar! (Scaled radial arc so falloff is butter-smooth with zero ellipse clip edge!)
    ctx.rotate(0.42);
    ctx.scale(1, 0.36);
    const barGrad = ctx.createRadialGradient(0, 0, 0.01, 0, 0, 0.38);
    barGrad.addColorStop(0, `rgba(255, 252, 236, ${(0.88 * deepFade).toFixed(3)})`);
    barGrad.addColorStop(0.45, `rgba(255, 212, 138, ${(0.38 * deepFade).toFixed(3)})`);
    barGrad.addColorStop(1, 'rgba(255, 175, 90, 0)');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 0.38, 0, M.TAU);
    ctx.fill();
    ctx.restore();

    // 1.5. Organic tapered soft-glow logarithmic spiral-arm clouds (no hard pipe caps!)
    ctx.save();
    ctx.translate(GAL_CX, GAL_CY);
    ctx.rotate(GALAXY_DATA.tilt);
    ctx.scale(1, GALAXY_DATA.yFlat);
    for (let arm = 0; arm < 4; arm++) {
      for (let step = 0; step < 26; step++) {
        const frac = step / 25;
        const rad = 0.14 + frac * 0.98;
        const theta = GALAXY_DATA.homeTheta + (arm * M.TAU) / 4 + GALAXY_DATA.windFactor * Math.log(rad / GALAXY_DATA.homeR);
        const ax = Math.cos(theta) * rad;
        const ay = Math.sin(theta) * rad;
        const wispR = (0.14 - frac * 0.075) * (arm % 2 === 0 ? 1.05 : 0.85);
        const wispA = (0.11 * (1 - frac * 0.72)) * deepFade;
        const wg = ctx.createRadialGradient(ax, ay, 0, ax, ay, wispR);
        const col = arm % 2 === 0 ? '115, 185, 255' : '168, 135, 250';
        wg.addColorStop(0, `rgba(${col}, ${wispA.toFixed(3)})`);
        wg.addColorStop(0.55, `rgba(${col}, ${(wispA * 0.35).toFixed(3)})`);
        wg.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(ax, ay, wispR, 0, M.TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. Glowing pink & cyan H-II nebular spiral-arm clouds
    for (let i = 0; i < GALAXY_DATA.h2Knots.length; i++) {
      const k = GALAXY_DATA.h2Knots[i];
      const kg = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, k.r);
      const [r, g, b] = k.col;
      const a = k.a * deepFade;
      kg.addColorStop(0, `rgba(${r},${g},${b},${a.toFixed(3)})`);
      kg.addColorStop(0.55, `rgba(${r},${g},${b},${(a * 0.35).toFixed(3)})`);
      kg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.arc(k.x, k.y, k.r, 0, M.TAU);
      ctx.fill();
    }

    // 3. Subtle dark dust lanes (temporarily switch to source-over!)
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < GALAXY_DATA.dustClouds.length; i++) {
      const dc = GALAXY_DATA.dustClouds[i];
      const dg = ctx.createRadialGradient(dc.x, dc.y, 0, dc.x, dc.y, dc.r);
      dg.addColorStop(0, `rgba(5, 6, 16, ${(0.22 * deepFade).toFixed(3)})`);
      dg.addColorStop(1, 'rgba(5, 6, 16, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(dc.x, dc.y, dc.r, 0, M.TAU);
      ctx.fill();
    }

    // 4. 1,350 crisp spiral-arm & bulge stars!
    ctx.globalCompositeOperation = 'lighter';
    const invS = 1 / s;
    const visHalfX = (w * 0.65) * invS;
    const visHalfY = (h * 0.65) * invS;
    for (let i = 0; i < GALAXY_DATA.stars.length; i++) {
      const st = GALAXY_DATA.stars[i];
      if (Math.abs(st.x) > visHalfX || Math.abs(st.y) > visHalfY) continue;
      const [r, g, b] = st.col;
      ctx.fillStyle = `rgba(${r},${g},${b},${(st.a * deepFade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, M.TAU);
      ctx.fill();
    }

    // 5. Companion dwarf satellite galaxies & halo globular clusters
    for (let i = 0; i < GALAXY_DATA.haloObjects.length; i++) {
      const ho = GALAXY_DATA.haloObjects[i];
      const [r, g, b] = ho.col;
      const hg = ctx.createRadialGradient(ho.x, ho.y, 0, ho.x, ho.y, ho.r);
      hg.addColorStop(0, `rgba(255,250,238,${((ho.dwarf ? 0.65 : 0.78) * deepFade).toFixed(3)})`);
      hg.addColorStop(0.4, `rgba(${r},${g},${b},${((ho.dwarf ? 0.25 : 0.35) * deepFade).toFixed(3)})`);
      hg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(ho.x, ho.y, ho.r, 0, M.TAU);
      ctx.fill();
    }

    // Luminous H-II signature right at (0,0) ONLY once Nebula shrinks down (never washes out Nebula!)
    const homeKnotVis = 1 - M.smoothstep(0.0, 0.85, dL11);
    if (homeKnotVis > 0.01) {
      const homeKnot = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.048);
      homeKnot.addColorStop(0, `rgba(255, 220, 245, ${(0.72 * homeKnotVis).toFixed(3)})`);
      homeKnot.addColorStop(0.4, `rgba(92, 215, 255, ${(0.35 * homeKnotVis).toFixed(3)})`);
      homeKnot.addColorStop(1, 'rgba(92, 215, 255, 0)');
      ctx.fillStyle = homeKnot;
      ctx.beginPath();
      ctx.arc(0, 0, 0.048, 0, M.TAU);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  // --- 6. LAYER 12: COSMIC WEB & GALAXY SUPERCLUSTER (L = 21.65) ---
  // Extends generously vertically ([-5.4, +5.4] x [-14.2, +14.2]) so it fills 100% of the tall
  // central Starlight Phosphor Subpixel Chamber (L = 22.80) edge-to-edge with ZERO empty gap!
  const COSMIC_WEB = (function () {
    const rng = M.mulberry32(122165);
    const nodes = [];
    // Node 0 = our Local Group / Home Spiral Galaxy right at (0,0)!
    nodes.push({ x: 0, y: 0, r: 0.052, col: [255, 238, 192], halo: [120, 215, 255], core: true });

    // Inner supercluster dense filaments around (0,0) (r < 2.2)
    for (let i = 0; i < 120; i++) {
      const ang = rng() * M.TAU;
      const rad = 0.14 + Math.pow(rng(), 0.78) * 2.1;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      // Carve 2 subtle dark cosmic voids for iconic web structure!
      if (Math.hypot(x + 0.55, y - 0.38) < 0.32) continue;
      if (Math.hypot(x - 0.62, y + 0.44) < 0.34) continue;
      const tint = rng();
      nodes.push({
        x,
        y,
        r: 0.018 + Math.pow(rng(), 1.8) * 0.055,
        col: tint > 0.62 ? [255, 224, 155] : tint > 0.28 ? [145, 218, 255] : [205, 165, 255],
        halo: tint > 0.5 ? [115, 175, 255] : [178, 115, 255],
        core: false,
      });
    }

    // Extended cosmic web supercluster lattice filling the tall vertical phosphor subpixel well!
    for (let i = 0; i < 165; i++) {
      const x = (rng() - 0.5) * 10.6;
      const y = (rng() - 0.5) * 28.0;
      if (Math.hypot(x, y) < 1.9) continue;
      const tint = rng();
      nodes.push({
        x,
        y,
        r: 0.065 + rng() * 0.16,
        col: tint > 0.55 ? [255, 232, 180] : tint > 0.22 ? [155, 232, 255] : [215, 175, 255],
        halo: tint > 0.5 ? [100, 195, 255] : [175, 125, 255],
        core: false,
      });
    }

    // Build organic cosmic-web filament edges connecting nearby cluster nodes
    const edges = [];
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const maxD = Math.hypot(a.x, a.y) < 2.1 ? 0.56 : 2.55;
      let links = 0;
      for (let j = i + 1; j < nodes.length && links < 4; j++) {
        const b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < maxD) {
          edges.push({
            a: i,
            b: j,
            mx: (a.x + b.x) * 0.5 + (rng() - 0.5) * d * 0.24,
            my: (a.y + b.y) * 0.5 + (rng() - 0.5) * d * 0.24,
            str: 1 - d / maxD,
            col: rng() > 0.45 ? [125, 195, 255] : [188, 132, 255],
            width: Math.hypot(a.x, a.y) < 2.1 ? 0.016 : 0.055,
          });
          links++;
        }
      }
    }

    return { nodes, edges };
  })();

  function drawCosmicWeb(ctx, w, h, u, t) {
    const R = Math.min(w, h) * 0.5;
    const dL12 = M.wrapSigned(OZ.L.cosmicWeb - u, OZ.U_TOTAL);
    if (dL12 > 2.55 || dL12 < -3.3) return;
    const s = R * Math.pow(10, dL12);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Intergalactic filament surface brightness gently fades when zoomed deep inside our single Spiral Galaxy!
    const deepFade = 1 - M.smoothstep(1.15, 2.35, dL12);
    if (deepFade < 0.004) return;
    // Filaments touching nodes[0] at (0,0) soften earlier so giant stroke caps never wash over Spiral Galaxy!
    const homeEdgeFade = 1 - M.smoothstep(0.45, 1.35, dL12);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.globalCompositeOperation = 'lighter';

    const invS = 1 / s;
    const visHalfX = (w * 0.72) * invS;
    const visHalfY = (h * 0.72) * invS;
    const pulse = 0.90 + 0.10 * M.pSin(t, 6, 0.2);

    // 1. Shimmering curved cosmic-web filaments (baryonic gas & dark matter strands!)
    ctx.lineCap = 'round';
    for (let i = 0; i < COSMIC_WEB.edges.length; i++) {
      const e = COSMIC_WEB.edges[i];
      const na = COSMIC_WEB.nodes[e.a];
      const nb = COSMIC_WEB.nodes[e.b];
      if (
        Math.min(na.x, nb.x) > visHalfX || Math.max(na.x, nb.x) < -visHalfX ||
        Math.min(na.y, nb.y) > visHalfY || Math.max(na.y, nb.y) < -visHalfY
      ) continue;

      const edgeVis = (e.a === 0 || e.b === 0) ? (deepFade * homeEdgeFade) : deepFade;
      if (edgeVis < 0.005) continue;

      const [r, g, b] = e.col;
      // Soft outer filament haze
      ctx.strokeStyle = `rgba(${r},${g},${b},${(0.16 * e.str * pulse * edgeVis).toFixed(3)})`;
      ctx.lineWidth = e.width * 3.2;
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.quadraticCurveTo(e.mx, e.my, nb.x, nb.y);
      ctx.stroke();

      // Crisp luminous inner filament core
      ctx.strokeStyle = `rgba(${Math.min(255, r + 55)},${Math.min(255, g + 45)},255,${(0.38 * e.str * pulse * edgeVis).toFixed(3)})`;
      ctx.lineWidth = e.width * 0.75;
      ctx.stroke();
    }

    // 2. Supercluster Galaxy Nodes (hundreds of shimmering golden/cyan/violet galaxy clusters!)
    const homeGalProxyVis = (1 - M.smoothstep(0.05, 0.85, dL12)) * deepFade;
    for (let i = 0; i < COSMIC_WEB.nodes.length; i++) {
      const n = COSMIC_WEB.nodes[i];
      if (Math.abs(n.x) - n.r * 4 > visHalfX || Math.abs(n.y) - n.r * 4 > visHalfY) continue;
      const nodeVis = n.core ? homeGalProxyVis : deepFade;
      if (nodeVis < 0.005) continue;

      const [r, g, b] = n.col;
      const [hr, hg, hb] = n.halo;
      const rad = n.r * 3.8;
      const ng = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, rad);
      ng.addColorStop(0, `rgba(255, 253, 245, ${((n.core ? 0.92 : 0.85 * pulse) * nodeVis).toFixed(3)})`);
      ng.addColorStop(0.24, `rgba(${r},${g},${b},${(0.58 * pulse * nodeVis).toFixed(3)})`);
      ng.addColorStop(0.58, `rgba(${hr},${hg},${hb},${(0.22 * pulse * nodeVis).toFixed(3)})`);
      ng.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(n.x, n.y, rad, 0, M.TAU);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  OZ.Scenes = OZ.Scenes || {};
  OZ.Scenes.Cosmos = {
    drawDeepSpaceBackdrop,
    drawInnerSystem,
    drawOuterSystem,
    drawNebula,
    drawGalaxy,
    drawCosmicWeb,
  };
})(window);
