/* ============================================================================
 * layers/city.js — Rainy Apartment Window Facade, True 3D Projected Night City
 *   (smooth camera pitch arc 0° -> 90°), flickering apartment windows turning
 *   ON and OFF, wet streets with animated headlight/taillight streams, river
 *   bridge reflections, layered parallax rain, and drifting Cloud Deck above!
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});
  const {
    ANCHORS, TWO_PI, mulberry32, clamp, lerp, smoothstep,
    periodicPhase, periodicLightOn, relLogOf, rgba, createCamera3D,
  } = Z;

  // World coordinate unit for our central apartment tower:
  // Hero window centered at (0, 0, 0) on the front facade (z = 0).
  // Hero window dimensions in tower-local units: WIN_W x WIN_H (aspect 16:9 matching monitor & room!)
  const WIN_W = 1.0;
  const WIN_H = 0.5625;

  const heroFacadeWins = [];
  const buildings = [];
  const streets = [];
  const cars = [];
  const clouds = [];
  const raindrops = [];

  (function buildCityData() {
    const r = mulberry32(8842);

    // 1. Neighboring windows on our central apartment building (columns -5..5, rows -6..4)
    //    Center (0, 0) is our warm developer room window!
    for (let gy = -6; gy <= 4; gy++) {
      for (let gx = -5; gx <= 5; gx++) {
        if (gx === 0 && gy === 0) continue; // hero window rendered separately with real room!
        const kindRand = r();
        let kind = 'off';
        if (kindRand < 0.24) kind = 'warm';       // tungsten living room / kitchen
        else if (kindRand < 0.36) kind = 'amber'; // cozy desk / bedroom
        else if (kindRand < 0.45) kind = 'tv';    // flickering blue TV room
        else if (kindRand < 0.52) kind = 'mint';  // fluorescent kitchen/balcony
        else if (kindRand < 0.60) kind = 'peach'; // rose-warm curtained room
        else kind = 'dark';

        heroFacadeWins.push({
          gx, gy,
          x: gx * 1.48,
          y: gy * 0.96,
          kind,
          hasAC: r() > 0.58,
          hasCurtain: r() > 0.45,
          curtainSide: r() > 0.5 ? 1 : -1,
          hasPlant: r() > 0.72,
          // Deterministic periodic ON/OFF schedule so window lights visibly switch!
          toggleCycles: 1 + Math.floor(r() * 4),
          togglePhase: r() * TWO_PI,
          duty: kind === 'dark' ? 0.14 + r() * 0.18 : 0.52 + r() * 0.34,
          tvCycles: 5 + Math.floor(r() * 7),
        });
      }
    }

    // 2. Surrounding 3D City Buildings (normalized to CITY local space where hero block is at (0,0))
    //    Units: hero building width ≈ 18, height ≈ 13 in tower units; we scale city grid around it!
    const gridSpan = 7;
    for (let bz = -gridSpan; bz <= gridSpan; bz++) {
      for (let bx = -gridSpan; bx <= gridSpan; bx++) {
        // Leave river channel winding east-south (along bx ≈ 3.2 + sin)
        const riverCenter = 3.6 + Math.sin(bz * 0.55) * 0.9;
        if (Math.abs(bx - riverCenter) < 0.85) continue;
        // Leave hero apartment tower footprint at (0, 0) + avenue clearance
        if (bx === 0 && bz === 0) continue;

        const dist = Math.hypot(bx, bz);
        if (dist > gridSpan + 0.6) continue;

        // Avoid placing a giant tower right behind our camera (+Z near (0, 1)) blocking the facade at low pitch!
        if (bx === 0 && bz > 0 && bz <= 2) continue;

        const cellX = bx * 26.0 + (r() - 0.5) * 3.0;
        const cellZ = bz * 26.0 + (r() - 0.5) * 3.0;
        const bw = 12.0 + r() * 8.5;
        const bd = 12.0 + r() * 8.5;
        const hBase = 10.0 + Math.pow(r(), 1.2) * (dist < 3.5 ? 36.0 : 22.0);
        // Shift building base to ground y = -6.5 (hero window sits mid-tower ~y=0!)
        const tint = r();
        const colSide = tint < 0.45 ? [19, 30, 52] : tint < 0.78 ? [24, 34, 58] : [16, 26, 44];
        const colRoof = [colSide[0] + 8, colSide[1] + 10, colSide[2] + 14];
        buildings.push({
          x: cellX, z: cellZ, w: bw, d: bd, h: hBase,
          colSide, colRoof,
          beacon: hBase > 28 && r() > 0.35,
          beaconPhase: r() * TWO_PI,
          winSeed: Math.floor(r() * 9999),
          winCols: Math.max(2, Math.floor(bw / 3.4)),
          winRows: Math.max(2, Math.floor(hBase / 3.8)),
          roofUnit: r() > 0.3,
          signColor: r() > 0.55 ? [255, 118, 128] : r() > 0.3 ? [72, 224, 255] : [255, 202, 108],
          hasSign: hBase > 18 && r() > 0.62,
        });
      }
    }

    // 3. Major avenues & arterial streets (glowing sodium-gold & cyan rain reflections)
    for (let i = -gridSpan; i <= gridSpan; i++) {
      streets.push({ axis: 'x', pos: i * 26.0 + 13.0, major: Math.abs(i) % 2 === 0 });
      streets.push({ axis: 'z', pos: i * 26.0 + 13.0, major: Math.abs(i) % 2 === 0 });
    }

    // 4. Animated traffic cars (periodic integer cycles over 90s!)
    for (let i = 0; i < 120; i++) {
      const axis = r() > 0.5 ? 'x' : 'z';
      const laneIdx = Math.floor(r() * (gridSpan * 2 + 1)) - gridSpan;
      const dir = r() > 0.5 ? 1 : -1;
      const pos = laneIdx * 26.0 + 13.0 + dir * 1.15;
      cars.push({
        axis, pos, dir,
        offset: r(),
        cycles: 2 + Math.floor(r() * 3), // completes integer loops in 90s!
        len: 2.2 + r() * 2.0,
        head: dir > 0,
      });
    }

    // 5. Layered Cloud Banks ABOVE the city (richer coverage, warm city glow in gaps!)
    const rc = mulberry32(9917);
    for (let i = 0; i < 86; i++) {
      const ang = (i / 86) * TWO_PI + (rc() - 0.5) * 0.34;
      const ring = i < 30 ? 0.14 + rc() * 0.18 : 0.32 + rc() * 0.50;
      clouds.push({
        x: Math.cos(ang) * ring * 1.38,
        y: Math.sin(ang) * ring * 1.02,
        rx: 0.13 + rc() * 0.18,
        ry: 0.08 + rc() * 0.12,
        rot: rc() * Math.PI,
        driftCycles: 1,
        driftAmp: 0.014 + rc() * 0.022,
        driftPhase: rc() * TWO_PI,
        warmth: clamp(1 - ring * 1.15, 0.22, 0.96),
      });
    }

    // 6. Parallax rain streaks (integer vertical cycle counts over 90s!)
    const rr = mulberry32(6213);
    for (let i = 0; i < 110; i++) {
      raindrops.push({
        x: rr(),
        y0: rr(),
        cycles: 28 + Math.floor(rr() * 24),
        len: 0.022 + rr() * 0.048,
        alpha: 0.12 + rr() * 0.28,
        w: 0.6 + rr() * 1.1,
      });
    }
  })();

  function getWindowColor(kind, lit, tvPhase) {
    if (lit <= 0.02) return [12, 22, 38];
    let base;
    if (kind === 'warm') base = [255, 206, 128];
    else if (kind === 'amber') base = [255, 178, 96];
    else if (kind === 'tv') {
      const fl = 0.72 + 0.28 * Math.sin(tvPhase);
      base = [110 * fl + 25, 198 * fl + 20, 255];
    } else if (kind === 'mint') base = [156, 238, 212];
    else if (kind === 'peach') base = [255, 168, 146];
    else base = [245, 208, 148]; // dark room switching briefly on!

    return [
      lerp(14, base[0], lit),
      lerp(24, base[1], lit),
      lerp(42, base[2], lit),
    ];
  }

  // Helper: draw projected quad
  function fillQuad(ctx, p0, p1, p2, p3, fillStyle, strokeStyle, lineWidth) {
    if (!p0 || !p1 || !p2 || !p3) return false;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth || 1;
      ctx.stroke();
    }
    return true;
  }

  // Draw crisp layered rain overlay during Window & City stages
  function drawRainStreaks(ctx, w, h, t, strength) {
    if (strength <= 0.01) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < raindrops.length; i++) {
      const d = raindrops[i];
      // Periodic fall wraps seamlessly over 90s!
      const prog = (d.y0 + (d.cycles * t) / 90.0) % 1.0;
      const sx = ((d.x - prog * 0.14 + 2.0) % 1.0) * w;
      const sy = prog * (h + 80) - 40;
      const dx = -d.len * h * 0.16;
      const dy = d.len * h;
      ctx.strokeStyle = rgba(168, 212, 255, d.alpha * strength);
      ctx.lineWidth = d.w;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx, sy + dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Return projected screen bounding rect of our Hero Apartment Window (0,0,0)
  // so room.js clips & fits the real developer room INSIDE the window with ZERO seam!
  function getHeroWindowGeometry(w, h, camL) {
    const relWin = relLogOf(camL, ANCHORS.WINDOW);
    // Smooth 3D camera pitch arc: 0° facing facade up to L=3.35 -> 86° aerial city by L=5.65 -> 90° by L=6.6
    const pitch = smoothstep(3.30, 5.75, camL) * 1.44 + smoothstep(5.75, 6.70, camL) * (Math.PI * 0.5 - 1.44);
    const fovY = 0.85;
    // Camera distance chosen so hero window width matches room viewport width at ANCHORS.ROOM/WINDOW
    // At rel = 0 (ANCHORS.WINDOW = 2.75), scale = 1.0 -> window fills ~14.5% of screen width
    // At camL = ANCHORS.ROOM = 2.48, window fills ~27% -> wait: let's match EXACT room aperture!
    const roomScale = Math.pow(10, -relLogOf(camL, ANCHORS.ROOM));
    const roomW = w * 0.90 * roomScale;
    const roomH = roomW * (WIN_H / WIN_W);
    const f = (h * 0.5) / Math.tan(fovY * 0.5);
    const camDist = (f * WIN_W) / Math.max(1e-4, roomW);
    const cam = createCamera3D(pitch, fovY, camDist, w, h);
    return { cam, pitch, roomW, roomH, camDist, relWin };
  }

  // Draw the full 3D Apartment Complex + Night Metropolis (smoothly dissolves into Earth's surface!)
  function drawCityAndBuilding(ctx, w, h, t, camL) {
    if (camL < 1.95 || camL > 7.85) return;

    const geom = getHeroWindowGeometry(w, h, camL);
    const { cam, pitch, roomW, roomH } = geom;
    // Ultra-gentle exit fade so Earth seamlessly takes over with ZERO cutoff spike!
    const cityVis = smoothstep(1.95, 2.55, camL) * smoothstep(7.85, 6.15, camL);
    if (cityVis <= 0.005) return;

    // 1. Night city atmospheric sky backdrop (deep rainy midnight slate-blue -> fades to reveal Earth + Stars!)
    if (camL >= 2.25) {
      const skyVis = smoothstep(2.25, 2.65, camL) * smoothstep(7.45, 5.85, camL);
      if (skyVis > 0.005) {
        ctx.save();
        ctx.globalAlpha = skyVis;
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0.0, '#070f21');
        sky.addColorStop(0.48, '#0c1a36');
        sky.addColorStop(1.0, '#142442');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        const haze = ctx.createRadialGradient(w * 0.5, h * 0.58, 0, w * 0.5, h * 0.58, Math.max(w, h) * 0.65);
        haze.addColorStop(0.0, rgba(255, 168, 86, 0.16 * (1 - pitch / 1.6)));
        haze.addColorStop(0.55, rgba(46, 98, 168, 0.14));
        haze.addColorStop(1.0, rgba(8, 16, 36, 0));
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }

    // 2. Ground plane, Soft Suburban Light Web (NO hard floating dark square!), River, Wet Streets & Traffic
    const groundVis = smoothstep(2.95, 3.65, camL) * cityVis;
    const gY = -6.5;
    if (groundVis > 0.01) {
      const ext = 210;
      const g0 = cam.project(-ext, gY, -ext);
      const g1 = cam.project(ext, gY, -ext);
      const g2 = cam.project(ext, gY, ext);
      const g3 = cam.project(-ext, gY, ext);
      // Match ground alpha smoothly so city patch blends invisibly into Earth's dark ocean!
      const coreGroundAlpha = groundVis * smoothstep(6.75, 5.45, camL);
      if (coreGroundAlpha > 0.01) {
        fillQuad(ctx, g0, g1, g2, g3, rgba(10, 18, 32, coreGroundAlpha));
      }

      // Expansive golden/cyan coastal metropolitan glow radiating far beyond the 3D block!
      const outerFade = smoothstep(4.2, 5.1, camL) * cityVis;
      if (outerFade > 0.01) {
        const orig = cam.project(0, gY, 0);
        if (orig) {
          const rad = clamp(orig.s * 420, 48, Math.max(w, h) * 0.95);
          if (Z.drawSoftEllipse) {
            Z.drawSoftEllipse(
              ctx, orig.x, orig.y, rad, rad * 0.92, 0,
              rgba(255, 198, 118, 0.34 * outerFade),
              rgba(104, 168, 224, 0.16 * outerFade),
              rgba(8, 18, 38, 0)
            );
          }
        }
        // Expansive organic coastal/suburban light web stretching across the horizon!
        for (let i = 0; i < 420; i++) {
          const a = (i * 2.39996) % TWO_PI;
          const dist = 145 + Math.pow((i % 131) / 131, 0.78) * 1450;
          const p = cam.project(Math.cos(a) * dist, gY + 0.1, Math.sin(a) * dist);
          if (!p || p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue;
          const col = i % 4 === 0 ? [126, 214, 255] : [255, 204, 124];
          const sz = clamp(p.s * 5.0, 1.3, 4.0);
          ctx.fillStyle = rgba(col[0], col[1], col[2], 0.72 * outerFade * clamp(1 - dist / 1850, 0.16, 1));
          ctx.fillRect(p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        }
      }

      // Winding midnight river with shimmering amber/cyan reflections
      ctx.save();
      ctx.beginPath();
      let started = false;
      for (let z = -ext; z <= ext; z += 18) {
        const rx = (3.6 + Math.sin((z / 26.0) * 0.55) * 0.9) * 26.0 - 11.0;
        const p = cam.project(rx, gY + 0.05, z);
        if (p) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else ctx.lineTo(p.x, p.y);
        }
      }
      for (let z = ext; z >= -ext; z -= 18) {
        const rx = (3.6 + Math.sin((z / 26.0) * 0.55) * 0.9) * 26.0 + 11.0;
        const p = cam.project(rx, gY + 0.05, z);
        if (p) ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(12, 34, 62, 0.95 * groundVis);
      ctx.fill();
      ctx.strokeStyle = rgba(68, 152, 206, 0.30 * groundVis);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Streets grid
      for (let i = 0; i < streets.length; i++) {
        const st = streets[i];
        let a, b;
        if (st.axis === 'x') {
          a = cam.project(-ext, gY + 0.08, st.pos);
          b = cam.project(ext, gY + 0.08, st.pos);
        } else {
          a = cam.project(st.pos, gY + 0.08, -ext);
          b = cam.project(st.pos, gY + 0.08, ext);
        }
        if (!a || !b) continue;
        // Asphalt avenue
        ctx.strokeStyle = st.major ? rgba(36, 54, 82, 0.9 * groundVis) : rgba(24, 38, 60, 0.72 * groundVis);
        ctx.lineWidth = clamp((st.major ? 4.4 : 2.6) * ((a.s + b.s) * 0.5), 1.0, 26);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        // Glowing golden/cyan center reflection line
        ctx.strokeStyle = st.major ? rgba(255, 198, 118, 0.42 * groundVis) : rgba(102, 188, 240, 0.24 * groundVis);
        ctx.lineWidth = clamp((st.major ? 1.0 : 0.6) * ((a.s + b.s) * 0.5), 0.5, 4.0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Golden illuminated bridge spanning the river along major street z = 13
      const bA = cam.project(62, gY + 0.4, 13);
      const bB = cam.project(122, gY + 0.4, 13);
      if (bA && bB) {
        ctx.strokeStyle = rgba(255, 206, 128, 0.78 * groundVis);
        ctx.lineWidth = clamp(2.8 * ((bA.s + bB.s) * 0.5), 1.2, 10);
        ctx.beginPath();
        ctx.moveTo(bA.x, bA.y);
        ctx.lineTo(bB.x, bB.y);
        ctx.stroke();
      }

      // Animated traffic car lights (white headlights / crimson taillights)
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        const u = (c.offset + (c.cycles * t) / 90.0) % 1.0;
        const travel = lerp(-ext, ext, c.dir > 0 ? u : 1 - u);
        let p0, p1;
        if (c.axis === 'x') {
          p0 = cam.project(travel, gY + 0.25, c.pos);
          p1 = cam.project(travel - c.dir * c.len, gY + 0.25, c.pos);
        } else {
          p0 = cam.project(c.pos, gY + 0.25, travel);
          p1 = cam.project(c.pos, gY + 0.25, travel - c.dir * c.len);
        }
        if (!p0 || !p1) continue;
        ctx.strokeStyle = c.head ? rgba(255, 240, 198, 0.9 * groundVis) : rgba(255, 86, 98, 0.85 * groundVis);
        ctx.lineWidth = clamp(1.3 * p0.s, 0.9, 3.2);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // 3. Surrounding 3D City Towers (sorted back-to-front by camera depth!)
    const towerVis = smoothstep(3.05, 3.70, camL) * cityVis;
    if (towerVis > 0.01) {
      const sorted = [];
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        const cp = cam.project(b.x, gY + b.h * 0.5, b.z);
        if (!cp) continue;
        sorted.push({ b, depth: cp.d });
      }
      sorted.sort((a, b) => b.depth - a.depth);

      for (let i = 0; i < sorted.length; i++) {
        const b = sorted[i].b;
        const hw = b.w * 0.5;
        const hd = b.d * 0.5;
        const y0 = gY;
        const y1 = gY + b.h;
        const p000 = cam.project(b.x - hw, y0, b.z - hd);
        const p100 = cam.project(b.x + hw, y0, b.z - hd);
        const p101 = cam.project(b.x + hw, y0, b.z + hd);
        const p001 = cam.project(b.x - hw, y0, b.z + hd);
        const p010 = cam.project(b.x - hw, y1, b.z - hd);
        const p110 = cam.project(b.x + hw, y1, b.z - hd);
        const p111 = cam.project(b.x + hw, y1, b.z + hd);
        const p011 = cam.project(b.x - hw, y1, b.z + hd);

        const sCol = rgba(b.colSide[0], b.colSide[1], b.colSide[2], towerVis);
        const sDark = rgba(b.colSide[0] * 0.78, b.colSide[1] * 0.78, b.colSide[2] * 0.85, towerVis);
        const rCol = rgba(b.colRoof[0], b.colRoof[1], b.colRoof[2], towerVis);
        const edgeCol = rgba(78, 118, 168, 0.25 * towerVis);

        // Front (+Z) wall
        if (fillQuad(ctx, p001, p101, p111, p011, sCol, edgeCol, 0.7)) {
          // Draw lit flickering city windows on front wall
          if (p111 && p011 && Math.hypot(p111.x - p011.x, p111.y - p011.y) > 9) {
            for (let wy = 0; wy < b.winRows; wy++) {
              for (let wx = 0; wx < b.winCols; wx++) {
                const h = ((b.winSeed + wx * 37 + wy * 91) % 97) / 97;
                if (h < 0.34) continue;
                const lit = periodicLightOn(t, 1 + ((wx + wy) % 3), h * TWO_PI, 0.56);
                if (lit < 0.08) continue;
                const fx = lerp(b.x - hw + 0.9, b.x + hw - 0.9, (wx + 0.5) / b.winCols);
                const fy = lerp(y0 + 1.6, y1 - 1.2, (wy + 0.5) / b.winRows);
                const wp = cam.project(fx, fy, b.z + hd + 0.05);
                if (!wp) continue;
                const sz = clamp(wp.s * 1.4, 1.0, 4.8);
                const warm = h > 0.72 ? [126, 218, 255] : [255, 206, 132];
                ctx.fillStyle = rgba(warm[0], warm[1], warm[2], 0.85 * lit * towerVis);
                ctx.fillRect(wp.x - sz * 0.5, wp.y - sz * 0.35, sz, sz * 0.65);
              }
            }
          }
        }
        // Left/Right side walls toward center X=0
        if (b.x > 0) fillQuad(ctx, p000, p001, p011, p010, sDark, edgeCol, 0.6);
        else fillQuad(ctx, p101, p100, p110, p111, sDark, edgeCol, 0.6);
        // Back wall if visible at steep angle
        if (b.z > 0) fillQuad(ctx, p100, p000, p010, p110, sDark);
        // Roof
        fillQuad(ctx, p010, p110, p111, p011, rCol, rgba(102, 148, 202, 0.28 * towerVis), 0.7);

        // Glowing neon rooftop sign / HVAC outline on selected skyscrapers
        if (b.hasSign && p011 && p111) {
          ctx.strokeStyle = rgba(b.signColor[0], b.signColor[1], b.signColor[2], 0.72 * towerVis);
          ctx.lineWidth = clamp(1.2 * p011.s, 0.8, 3.0);
          ctx.beginPath();
          ctx.moveTo(p011.x, p011.y);
          ctx.lineTo(p111.x, p111.y);
          ctx.stroke();
        }

        // Blinking red aviation beacon on tall skyscrapers
        if (b.beacon) {
          const bp = cam.project(b.x, y1 + 1.0, b.z);
          if (bp) {
            const blink = smoothstep(0.5, 0.92, Math.sin(periodicPhase(t, 15, b.beaconPhase)));
            if (blink > 0.05) {
              const br = clamp(2.4 * Math.pow(bp.s, 0.35), 1.4, 5.2);
              const g = ctx.createRadialGradient(bp.x, bp.y, 0, bp.x, bp.y, br * 2.5);
              g.addColorStop(0.0, rgba(255, 86, 92, 0.95 * blink * towerVis));
              g.addColorStop(1.0, rgba(255, 42, 52, 0));
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(bp.x, bp.y, br * 2.5, 0, TWO_PI);
              ctx.fill();
            }
          }
        }
      }
    }

    // 4. Our Hero Apartment Tower (concrete midnight facade surrounding the real developer room window!)
    //    Bounds in tower units: width 16.5, height 10.6 (y from -6.5 to +4.1), depth 8.0 behind z=0
    const bHW = 8.4;
    const bTop = 4.2;
    const bBot = gY;
    const bDepth = -7.6;

    // Tower side & roof (visible when pitch tilts upward!)
    if (pitch > 0.03) {
      fillQuad(ctx,
        cam.project(-bHW, bTop, bDepth), cam.project(bHW, bTop, bDepth),
        cam.project(bHW, bTop, 0), cam.project(-bHW, bTop, 0),
        rgba(30, 44, 68, cityVis), rgba(92, 138, 192, 0.35 * cityVis), 1.0
      );
      fillQuad(ctx,
        cam.project(-bHW, bBot, bDepth), cam.project(-bHW, bBot, 0),
        cam.project(-bHW, bTop, 0), cam.project(-bHW, bTop, bDepth),
        rgba(18, 28, 48, cityVis)
      );
      fillQuad(ctx,
        cam.project(bHW, bBot, 0), cam.project(bHW, bBot, bDepth),
        cam.project(bHW, bTop, bDepth), cam.project(bHW, bTop, 0),
        rgba(18, 28, 48, cityVis)
      );
    }

    // Front facade concrete wall with pierced hole for our hero window (0, 0)
    const fTL = cam.project(-bHW, bTop, 0);
    const fTR = cam.project(bHW, bTop, 0);
    const fBR = cam.project(bHW, bBot, 0);
    const fBL = cam.project(-bHW, bBot, 0);
    const wTL = cam.project(-WIN_W * 0.5, WIN_H * 0.5, 0);
    const wTR = cam.project(WIN_W * 0.5, WIN_H * 0.5, 0);
    const wBR = cam.project(WIN_W * 0.5, -WIN_H * 0.5, 0);
    const wBL = cam.project(-WIN_W * 0.5, -WIN_H * 0.5, 0);

    if (fTL && fTR && fBR && fBL && wTL && wTR && wBR && wBL) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fTL.x, fTL.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.lineTo(fBR.x, fBR.y);
      ctx.lineTo(fBL.x, fBL.y);
      ctx.closePath();
      // Cut out exact hero window hole (even-odd) so real room shows seamlessly behind it!
      ctx.moveTo(wTL.x, wTL.y);
      ctx.lineTo(wBL.x, wBL.y);
      ctx.lineTo(wBR.x, wBR.y);
      ctx.lineTo(wTR.x, wTR.y);
      ctx.closePath();
      ctx.fillStyle = rgba(22, 34, 56, cityVis);
      ctx.fill('evenodd');

      // Concrete panel expansion lines for crisp architectural texture
      if (roomW > 10) {
        ctx.strokeStyle = rgba(12, 20, 36, 0.55 * cityVis);
        ctx.lineWidth = clamp(roomW * 0.008, 0.6, 2.0);
        for (let gy = -5; gy <= 4; gy++) {
          const ly = gy * 0.96 - 0.48;
          const a = cam.project(-bHW, ly, 0);
          const b = cam.project(bHW, ly, 0);
          if (a && b) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Warm golden light spill on concrete ledge directly around our hero window!
      if (roomW > 4) {
        const spill = ctx.createRadialGradient(
          (wTL.x + wBR.x) * 0.5, (wTL.y + wBR.y) * 0.5, Math.min(roomW, roomH) * 0.35,
          (wTL.x + wBR.x) * 0.5, (wTL.y + wBR.y) * 0.5, Math.max(roomW, roomH) * 0.95
        );
        spill.addColorStop(0.0, rgba(255, 196, 118, 0.28 * cityVis));
        spill.addColorStop(1.0, rgba(255, 168, 86, 0.0));
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.arc((wTL.x + wBR.x) * 0.5, (wTL.y + wBR.y) * 0.5, Math.max(roomW, roomH) * 0.95, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Neighboring apartment windows (rich interior hints + ON/OFF switching lights!)
    for (let i = 0; i < heroFacadeWins.length; i++) {
      const wn = heroFacadeWins[i];
      const x0 = wn.x - WIN_W * 0.48;
      const x1 = wn.x + WIN_W * 0.48;
      const y0 = wn.y - WIN_H * 0.48;
      const y1 = wn.y + WIN_H * 0.48;
      const p0 = cam.project(x0, y1, 0.02);
      const p1 = cam.project(x1, y1, 0.02);
      const p2 = cam.project(x1, y0, 0.02);
      const p3 = cam.project(x0, y0, 0.02);
      if (!p0 || !p1 || !p2 || !p3) continue;
      // Cull windows far outside screen
      const minX = Math.min(p0.x, p1.x, p2.x, p3.x);
      const maxX = Math.max(p0.x, p1.x, p2.x, p3.x);
      const minY = Math.min(p0.y, p1.y, p2.y, p3.y);
      const maxY = Math.max(p0.y, p1.y, p2.y, p3.y);
      if (maxX < -10 || minX > w + 10 || maxY < -10 || minY > h + 10) continue;

      const lit = periodicLightOn(t, wn.toggleCycles, wn.togglePhase, wn.duty);
      const tvPhase = periodicPhase(t, wn.tvCycles, wn.togglePhase);
      const rgb = getWindowColor(wn.kind, lit, tvPhase);
      fillQuad(ctx, p0, p1, p2, p3, rgba(rgb[0], rgb[1], rgb[2], cityVis), rgba(10, 18, 32, 0.9 * cityVis), 1.0);

      // Subtle interior story details when window is large enough to inspect
      const ww = maxX - minX;
      const wh = maxY - minY;
      if (ww > 18 && wh > 10) {
        // Window mullion divider bar
        ctx.strokeStyle = rgba(20, 30, 48, 0.85 * cityVis);
        ctx.lineWidth = clamp(ww * 0.03, 0.8, 3.0);
        ctx.beginPath();
        ctx.moveTo((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
        ctx.lineTo((p3.x + p2.x) * 0.5, (p3.y + p2.y) * 0.5);
        ctx.stroke();

        // Curtains silhouette
        if (wn.hasCurtain) {
          ctx.fillStyle = rgba(18, 26, 42, 0.52 * cityVis);
          const cw = ww * 0.24;
          if (wn.curtainSide > 0) ctx.fillRect(p1.x - cw, p1.y, cw, wh);
          else ctx.fillRect(p0.x, p0.y, cw, wh);
        }

        // AC outdoor unit mounted beneath ledge
        if (wn.hasAC) {
          const acW = ww * 0.34;
          const acH = wh * 0.32;
          const acX = p3.x + ww * 0.08;
          const acY = p3.y + wh * 0.10;
          ctx.fillStyle = rgba(38, 48, 66, cityVis);
          ctx.fillRect(acX, acY, acW, acH);
          ctx.strokeStyle = rgba(68, 86, 114, 0.65 * cityVis);
          ctx.lineWidth = 0.8;
          ctx.strokeRect(acX, acY, acW, acH);
          // Fan grill circle
          ctx.fillStyle = rgba(18, 26, 40, cityVis);
          ctx.beginPath();
          ctx.arc(acX + acW * 0.34, acY + acH * 0.5, acH * 0.32, 0, TWO_PI);
          ctx.fill();
        }
      }
    }

    // Subtle glowing frame outline on our hero window so it reads crisply from mid-distance
    if (wTL && wTR && wBR && wBL && roomW > 3) {
      ctx.strokeStyle = rgba(120, 152, 188, 0.55 * cityVis);
      ctx.lineWidth = clamp(roomW * 0.015, 0.8, 3.5);
      ctx.beginPath();
      ctx.moveTo(wTL.x, wTL.y);
      ctx.lineTo(wTR.x, wTR.y);
      ctx.lineTo(wBR.x, wBR.y);
      ctx.lineTo(wBL.x, wBL.y);
      ctx.closePath();
      ctx.stroke();
    }

    // 6. Layered Diagonal Rain Streaks across Window & City!
    const rainStrength = smoothstep(2.35, 2.75, camL) * smoothstep(6.25, 5.15, camL);
    drawRainStreaks(ctx, w, h, t, rainStrength);
  }

  // Drifting Silky Cloud Deck above the night city (unit-transformed puffs — ZERO hard arcs or whiteout!)
  function drawCloudDeck(ctx, w, h, t, camL) {
    const rel = relLogOf(camL, ANCHORS.CLOUDS);
    if (rel < -2.3 || rel > 1.85) return;
    const scale = Math.pow(10, -rel);
    const unit = Math.max(w, h) * 1.15 * scale;
    const vis = smoothstep(-2.3, -1.25, rel) * smoothstep(1.85, 0.75, rel);
    if (vis <= 0.005) return;

    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.save();
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const dx = Math.sin(periodicPhase(t, c.driftCycles, c.driftPhase)) * c.driftAmp;
      const x = cx + (c.x + dx) * unit;
      const y = cy + c.y * unit;
      const rx = c.rx * unit;
      const ry = c.ry * unit;
      if (Math.abs(x - cx) - rx > w * 0.65 || Math.abs(y - cy) - ry > h * 0.65) continue;
      if (rx < 3) continue;

      const rMid = lerp(42, 168, c.warmth * 0.52);
      const gMid = lerp(66, 148, c.warmth * 0.44);
      const bMid = lerp(108, 134, c.warmth * 0.25);
      if (Z.drawSoftEllipse) {
        Z.drawSoftEllipse(
          ctx, x, y, rx, ry, c.rot,
          rgba(rMid + 42, gMid + 40, bMid + 46, 0.52 * vis),
          rgba(rMid * 0.76, gMid * 0.80, bMid * 0.94, 0.28 * vis),
          rgba(16, 28, 52, 0.0)
        );
        // Subtle sunlit/moonlit highlight offset puff
        Z.drawSoftEllipse(
          ctx, x - rx * 0.14, y - ry * 0.12, rx * 0.58, ry * 0.54, c.rot,
          rgba(208, 228, 252, 0.28 * vis),
          rgba(138, 178, 224, 0.11 * vis),
          rgba(16, 28, 52, 0.0)
        );
      }
    }
    // Delicate regional coastal highway lights visible right through cloud gaps (aerial ISS aesthetic!)
    const gapFade = smoothstep(-1.4, -0.5, rel) * smoothstep(1.3, 0.35, rel) * vis;
    if (gapFade > 0.01) {
      for (let i = 0; i < 120; i++) {
        const a = (i * 2.39996) % TWO_PI;
        const rad = 0.05 + Math.pow((i % 67) / 67, 0.72) * 0.56;
        const px = cx + Math.cos(a) * rad * unit * 1.15;
        const py = cy + Math.sin(a) * rad * unit * 0.85;
        if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
        const col = i % 4 === 0 ? [126, 220, 255] : [255, 206, 128];
        const rr = clamp(0.0022 * unit, 1.0, 2.8);
        ctx.fillStyle = rgba(col[0], col[1], col[2], 0.72 * gapFade);
        ctx.fillRect(px - rr * 0.5, py - rr * 0.5, rr, rr);
      }
    }
    ctx.restore();
  }

  function drawCityLayer(ctx, w, h, t, camL) {
    drawCityAndBuilding(ctx, w, h, t, camL);
    drawCloudDeck(ctx, w, h, t, camL);
  }

  Z.drawCityLayer = drawCityLayer;
  Z.getHeroWindowGeometry = getHeroWindowGeometry;
})(window);
