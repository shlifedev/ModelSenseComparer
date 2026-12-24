(function (S) {
  'use strict';

  const C = S.CONFIG;
  const U = S.utils;

  class Renderer {
    constructor(game) {
      this.g = game;
      this.stars = [];
      this.cloudBands = [];
      this.windStreaks = [];
      this.dust = [];
      this.bgGears = [];
      this.stonePattern = null;
      this.stripePattern = null;

      const rng = U.mulberry32(90210);
      for (let i = 0; i < 110; i++) {
        this.stars.push({
          x: rng() * 1400 - 700,
          y: rng() * 760 - 420,
          r: rng() * 1.8 + 0.4,
          tw: rng() * Math.PI * 2,
          a: rng() * 0.65 + 0.25,
        });
      }
      // Painterly multi-puff storm clouds for Phase II
      for (let i = 0; i < 14; i++) {
        const puffs = [];
        const baseW = rng() * 200 + 140;
        for (let k = 0; k < 5; k++) {
          puffs.push({
            ox: (k - 2) * (baseW * 0.18) + rng() * 22 - 11,
            oy: rng() * 28 - 14,
            rx: baseW * (0.20 + rng() * 0.14),
            ry: rng() * 28 + 24,
          });
        }
        this.cloudBands.push({
          x: rng() * 1240 - 620,
          y: rng() * 940 - 470,
          layer: rng() < 0.5 ? 0 : 1,
          puffs,
        });
      }
      // Upward wind streaks for Phase II
      for (let i = 0; i < 64; i++) {
        this.windStreaks.push({
          x: rng() * 1360 - 680,
          y: rng() * 880 - 440,
          len: rng() * 90 + 50,
          speed: rng() * 520 + 540,
          a: rng() * 0.30 + 0.08,
        });
      }
      // Falling distant clockwork gears for Phase II & III depth
      for (let i = 0; i < 6; i++) {
        this.bgGears.push({
          x: rng() * 980 - 490,
          y: rng() * 900 - 450,
          r: rng() * 55 + 45,
          teeth: Math.floor(rng() * 6) + 8,
          spd: (rng() < 0.5 ? -1 : 1) * (rng() * 0.4 + 0.2),
        });
      }
      // Ambient dust/embers (affected by Phase III gravity vector!)
      for (let i = 0; i < 56; i++) {
        this.dust.push({
          x: rng() * 1200 - 600,
          y: rng() * 720 - 360,
          r: rng() * 2.5 + 0.8,
          spd: rng() * 44 + 28,
          a: rng() * 0.55 + 0.2,
          ph: rng() * Math.PI * 2,
        });
      }
    }

    initStaticTextures() {
      const ctx = this.g.ctx;
      // 1. Procedural limestone/slate ashlar masonry noise pattern
      const sc = document.createElement('canvas');
      sc.width = 96; sc.height = 96;
      const sx = sc.getContext('2d');
      const rng = U.mulberry32(1337);
      for (let i = 0; i < 540; i++) {
        const v = rng() > 0.5 ? 255 : 0;
        sx.fillStyle = `rgba(${v},${v},${v},${(rng() * 0.065).toFixed(3)})`;
        sx.fillRect(rng() * 96, rng() * 96, rng() * 3 + 1, rng() * 2 + 1);
      }
      sx.strokeStyle = 'rgba(0,0,0,0.20)';
      sx.lineWidth = 1;
      sx.beginPath();
      sx.moveTo(0, 32); sx.lineTo(96, 32);
      sx.moveTo(0, 64); sx.lineTo(96, 64);
      sx.moveTo(48, 0); sx.lineTo(48, 32);
      sx.moveTo(24, 32); sx.lineTo(24, 64);
      sx.moveTo(72, 32); sx.lineTo(72, 64);
      sx.moveTo(48, 64); sx.lineTo(48, 96);
      sx.stroke();
      this.stonePattern = ctx.createPattern(sc, 'repeat');

      // 2. Diagonal crimson warning stripe pattern for UNPARRYABLE telegraphs (colorblind-safe!)
      const hc = document.createElement('canvas');
      hc.width = 24; hc.height = 24;
      const hx = hc.getContext('2d');
      hx.fillStyle = 'rgba(255, 59, 94, 0.22)';
      hx.fillRect(0, 0, 24, 24);
      hx.strokeStyle = 'rgba(255, 110, 140, 0.45)';
      hx.lineWidth = 5;
      hx.beginPath();
      hx.moveTo(-6, 24); hx.lineTo(24, -6);
      hx.moveTo(6, 30); hx.lineTo(30, 6);
      hx.stroke();
      this.stripePattern = ctx.createPattern(hc, 'repeat');
    }

    render() {
      const g = this.g;
      const ctx = g.ctx;
      const W = g.screenW;
      const H = g.screenH;
      const dpr = g.dpr;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const baseScale = Math.min(W / C.VIEW_W, H / C.VIEW_H) * 1.02;

      // 1. Sky / Atmosphere Backdrop
      this._renderBackdrop(ctx, W, H);

      // 2. World Camera Transform
      ctx.save();
      ctx.translate(W * 0.5 + g.cam.shakeX, H * 0.5 + g.cam.shakeY);
      const totalZoom = baseScale * (g.cam.zoom + g.cam.zoomPunch);
      ctx.scale(totalZoom, totalZoom);
      ctx.rotate(g.cam.angle);
      ctx.translate(-g.cam.x, -g.cam.y);

      // 3. Stage Architecture & Environment
      if (g.phase === 1) this._renderPhase1Arena(ctx);
      else if (g.phase === 2) this._renderPhase2Arena(ctx);
      else this._renderPhase3Arena(ctx);

      this._renderFallingChunks(ctx);

      // 4. Hazard Telegraphs (under characters for maximum silhouette clarity!)
      this._renderHazards(ctx, false);

      // 5. Afterimages
      this._renderAfterimages(ctx);

      // 6. Grounded Contact Shadows + Articulated Boss & Hero Rigs
      this._renderContactShadows(ctx);
      this._renderBoss(ctx);
      this._renderPlayer(ctx);

      // 7. Active Hazard Impact Geometry, Projectiles & Ring Waves
      this._renderHazards(ctx, true);
      this._renderProjectiles(ctx);
      this._renderRingWaves(ctx);

      // 8. Combat FX
      this._renderSlashArcs(ctx);
      this._renderUltSlashes(ctx);
      this._renderShockwaves(ctx);
      this._renderParticles(ctx);
      this._renderAmbientDust(ctx);
      this._renderFloatingTags(ctx);

      // 9. F3 World-Space Hitboxes
      if (g.debugOverlay) this._renderDebugWorld(ctx);

      ctx.restore();

      // 10. Post-process passes
      if (g.finalRiftProgress > 0.01) {
        this._renderFinalSkyRift(ctx, W, H, g.finalRiftProgress);
      }
      if (g.invertFrames > 0 && !g.reducedFlash) {
        ctx.fillStyle = 'rgba(255, 250, 232, 0.44)';
        ctx.fillRect(0, 0, W, H);
      } else if (g.flashAlpha > 0.01 && !g.reducedFlash) {
        ctx.fillStyle = g.flashColor;
        ctx.globalAlpha = Math.min(0.62, g.flashAlpha);
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      // Soft cinematic vignette
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(6,8,14,0.56)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      ctx.restore();
    }

    _renderBackdrop(ctx, W, H) {
      const g = this.g;
      const pal = C.PALETTE[g.phase] || C.PALETTE[1];
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, pal.skyTop);
      grad.addColorStop(0.54, pal.skyMid);
      grad.addColorStop(1, pal.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Atmospheric spotlight glow
      const glow = ctx.createRadialGradient(W * 0.5, H * (g.phase === 2 ? 0.88 : 0.45), 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.68);
      if (g.phase === 1) {
        glow.addColorStop(0, 'rgba(136, 168, 224, 0.25)');
        glow.addColorStop(1, 'rgba(13, 19, 36, 0)');
      } else if (g.phase === 2) {
        glow.addColorStop(0, 'rgba(248, 158, 86, 0.36)');
        glow.addColorStop(0.45, 'rgba(142, 72, 82, 0.14)');
        glow.addColorStop(1, 'rgba(22, 17, 41, 0)');
      } else {
        glow.addColorStop(0, 'rgba(255, 224, 148, 0.38)');
        glow.addColorStop(1, 'rgba(20, 16, 14, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      if (g.phase <= 2) {
        const starAlpha = g.phase === 1 ? 1 : 0.35;
        ctx.fillStyle = '#edf2fc';
        for (let i = 0; i < this.stars.length; i++) {
          const s = this.stars[i];
          const tw = 0.65 + 0.35 * Math.sin(g.realElapsed * 1.8 + s.tw);
          const sy = g.phase === 2 ? ((s.y - g.fallDepth * 0.08) % H + H) % H : (s.y + 380) / 760 * H;
          const sx = (s.x + 700) / 1400 * W;
          ctx.globalAlpha = s.a * tw * starAlpha;
          ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    _drawGear(ctx, x, y, r, teeth, rot, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      const innerR = r * 0.78;
      ctx.lineWidth = r * 0.16;
      ctx.beginPath(); ctx.arc(0, 0, innerR, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(innerR, -r * 0.07, r * 0.22, r * 0.14);
        ctx.restore();
      }
      ctx.lineWidth = Math.max(2, r * 0.05);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // ==================== PHASE I: CATHEDRAL BRIDGE ====================
    _renderPhase1Arena(ctx) {
      const g = this.g;
      const pal = C.PALETTE[1];
      const gy = C.P1_GROUND_Y;

      // Soft diffused atmospheric moonlight glow descending onto bridge center (no harsh clip edge!)
      ctx.save();
      const rayGrad = ctx.createRadialGradient(0, -100, 10, 20, 40, 390);
      rayGrad.addColorStop(0, 'rgba(205, 224, 255, 0.13)');
      rayGrad.addColorStop(0.6, 'rgba(170, 198, 240, 0.05)');
      rayGrad.addColorStop(1, 'rgba(170, 198, 240, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath(); ctx.arc(10, -20, 390, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Eclipsing pale moon + corona halo
      ctx.save();
      ctx.translate(0, -110);
      const mg = ctx.createRadialGradient(0, 0, 20, 0, 0, 210);
      mg.addColorStop(0, 'rgba(235, 242, 255, 0.28)');
      mg.addColorStop(1, 'rgba(130, 160, 210, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0e7f5';
      ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.skyMid;
      ctx.beginPath(); ctx.arc(22, -8, 50, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Distant gothic spires & buttresses silhouette
      ctx.fillStyle = 'rgba(18, 26, 44, 0.78)';
      const spires = [-580, -455, -310, -165, 175, 325, 465, 585];
      spires.forEach((sx, idx) => {
        const sh = 165 + (idx % 3) * 65;
        ctx.beginPath();
        ctx.moveTo(sx - 30, gy + 120);
        ctx.lineTo(sx - 20, gy - sh);
        ctx.lineTo(sx, gy - sh - 58);
        ctx.lineTo(sx + 20, gy - sh);
        ctx.lineTo(sx + 30, gy + 120);
        ctx.closePath(); ctx.fill();
      });

      // Massive rotating brass Astrolabe rings behind the arena
      ctx.save();
      ctx.translate(0, -18);
      this._drawAstrolabe(ctx, 270, g.elapsed * 0.08, pal.brass, 0.36);
      this._drawAstrolabe(ctx, 195, -g.elapsed * 0.14, pal.brassBright, 0.26);
      ctx.restore();

      // Distant rolling horizon mist bank along bridge edge
      const mist = ctx.createLinearGradient(0, gy - 75, 0, gy + 20);
      mist.addColorStop(0, 'rgba(86, 100, 128, 0)');
      mist.addColorStop(1, 'rgba(86, 100, 128, 0.28)');
      ctx.fillStyle = mist;
      ctx.fillRect(-680, gy - 75, 1360, 95);

      // Bridge underside arches & masonry
      ctx.fillStyle = pal.stoneDark;
      ctx.fillRect(-680, gy, 1360, 290);
      if (this.stonePattern) {
        ctx.fillStyle = this.stonePattern;
        ctx.fillRect(-680, gy, 1360, 290);
      }

      ctx.fillStyle = pal.skyBot;
      for (let ax = -450; ax <= 450; ax += 225) {
        ctx.beginPath();
        ctx.arc(ax, gy + 122, 76, Math.PI, 0);
        ctx.lineTo(ax + 76, gy + 290);
        ctx.lineTo(ax - 76, gy + 290);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(207, 162, 86, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ax, gy + 122, 76, Math.PI, 0); ctx.stroke();
      }

      // Top limestone deck bevel
      const deckGrad = ctx.createLinearGradient(0, gy - 4, 0, gy + 36);
      deckGrad.addColorStop(0, '#8d9bb4');
      deckGrad.addColorStop(0.32, pal.stoneFace);
      deckGrad.addColorStop(1, pal.stoneDark);
      ctx.fillStyle = deckGrad;
      ctx.fillRect(-680, gy, 1360, 36);

      // Decorative brass inlay trim
      ctx.fillStyle = pal.brass;
      ctx.fillRect(-580, gy + 6, 1160, 3);
      ctx.fillStyle = 'rgba(244, 217, 152, 0.45)';
      ctx.fillRect(-580, gy, 1160, 2);

      // Blazing golden fault lines race across keystone near P1 -> P2!
      const p1Prog = U.clamp((C.BOSS_MAX_HP - g.boss.hp) / (C.BOSS_MAX_HP - C.PHASE_2_HP), 0, 1);
      if (p1Prog > 0.55 || g.mode === 'TRANSITION_1_2') {
        const crackAlpha = g.mode === 'TRANSITION_1_2' ? 1.0 : (p1Prog - 0.55) / 0.45;
        ctx.save();
        ctx.shadowColor = '#ffd36b';
        ctx.shadowBlur = 10 * crackAlpha;
        ctx.strokeStyle = `rgba(255, 216, 120, ${crackAlpha.toFixed(2)})`;
        ctx.lineWidth = 2.5 + crackAlpha * 2;
        ctx.beginPath();
        ctx.moveTo(40, gy); ctx.lineTo(14, gy + 48); ctx.lineTo(-32, gy + 98);
        ctx.moveTo(40, gy); ctx.lineTo(96, gy + 32); ctx.lineTo(165, gy + 86);
        ctx.moveTo(-140, gy); ctx.lineTo(-175, gy + 44);
        ctx.moveTo(260, gy); ctx.lineTo(295, gy + 54);
        ctx.stroke();
        ctx.restore();
      }

      // Ornate stone lantern pillars + warm amber braziers
      [-485, -245, 245, 485].forEach((px, i) => {
        const ph = i === 0 || i === 3 ? 116 : 78;
        ctx.fillStyle = '#2d3546';
        ctx.fillRect(px - 14, gy - ph, 28, ph);
        ctx.fillStyle = '#48546b';
        ctx.fillRect(px - 10, gy - ph, 7, ph);
        ctx.fillStyle = pal.stoneTop;
        ctx.fillRect(px - 20, gy - ph - 9, 40, 10);
        ctx.fillStyle = pal.brass;
        ctx.fillRect(px - 16, gy - ph - 2, 32, 2);

        const flick = 0.85 + 0.15 * Math.sin(g.elapsed * 9.2 + i * 2.1);
        const fg = ctx.createRadialGradient(px, gy - ph - 22, 2, px, gy - ph - 22, 56 * flick);
        fg.addColorStop(0, 'rgba(255, 212, 124, 0.78)');
        fg.addColorStop(0.5, 'rgba(255, 148, 56, 0.25)');
        fg.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(px, gy - ph - 22, 56 * flick, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffbf5e';
        ctx.beginPath(); ctx.ellipse(px, gy - ph - 17, 7 * flick, 13 * flick, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5d4';
        ctx.beginPath(); ctx.ellipse(px, gy - ph - 15, 3.8 * flick, 7 * flick, 0, 0, Math.PI * 2); ctx.fill();
      });
    }

    // ==================== PHASE II: ABYSSAL FREE-FALL ====================
    _renderPhase2Arena(ctx) {
      const g = this.g;
      const pal = C.PALETTE[2];

      // Distant falling colossal clockwork gears in the mist
      for (let i = 0; i < this.bgGears.length; i++) {
        const bg = this.bgGears[i];
        const y = ((bg.y - g.fallDepth * 0.28) % 960 + 960) % 960 - 480;
        this._drawGear(ctx, bg.x, y, bg.r, bg.teeth, g.elapsed * bg.spd, '#f2b86d', 0.14);
      }

      // Sculpted multi-puff storm clouds rushing upward
      for (let i = 0; i < this.cloudBands.length; i++) {
        const cb = this.cloudBands[i];
        const y = ((cb.y - g.fallDepth * (cb.layer === 0 ? 0.34 : 0.62)) % 960 + 960) % 960 - 480;
        ctx.save();
        ctx.translate(cb.x, y);
        // Dark storm body
        ctx.fillStyle = cb.layer === 0 ? 'rgba(66, 40, 68, 0.32)' : 'rgba(98, 52, 62, 0.28)';
        for (let k = 0; k < cb.puffs.length; k++) {
          const pf = cb.puffs[k];
          ctx.beginPath(); ctx.ellipse(pf.ox, pf.oy, pf.rx, pf.ry, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Golden stormlight rim along bottom underside (lit from below!)
        ctx.fillStyle = cb.layer === 0 ? 'rgba(242, 168, 102, 0.14)' : 'rgba(255, 194, 118, 0.18)';
        for (let k = 0; k < cb.puffs.length; k++) {
          const pf = cb.puffs[k];
          ctx.beginPath(); ctx.ellipse(pf.ox, pf.oy + pf.ry * 0.38, pf.rx * 0.85, pf.ry * 0.32, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Hollowed ruined clocktower vertical shaft walls
      const wallOffset = (g.fallDepth * 0.92) % 180;
      [-585, 585].forEach((wx) => {
        ctx.fillStyle = pal.stoneDark;
        ctx.fillRect(wx - 90, -480, 180, 960);
        if (this.stonePattern) {
          ctx.save();
          ctx.translate(0, -wallOffset);
          ctx.fillStyle = this.stonePattern;
          ctx.fillRect(wx - 90, -680, 180, 1360);
          ctx.restore();
        }
        for (let wy = -540; wy < 540; wy += 180) {
          const yy = wy - wallOffset;
          const dir = wx < 0 ? 1 : -1;
          ctx.fillStyle = 'rgba(255, 196, 118, 0.28)';
          ctx.fillRect(wx + dir * 70, yy, dir * 20, 76);
          ctx.fillStyle = pal.stoneFace;
          ctx.fillRect(wx - 90, yy + 76, 180, 24);
          ctx.fillStyle = pal.brass;
          ctx.fillRect(wx - 90, yy + 76, 180, 3);
        }
      });

      // Diagonal storm-light shaft slicing down the tower abyss
      const sGrad = ctx.createLinearGradient(0, -420, 0, 420);
      sGrad.addColorStop(0, 'rgba(255, 196, 128, 0)');
      sGrad.addColorStop(0.5, 'rgba(255, 196, 128, 0.08)');
      sGrad.addColorStop(1, 'rgba(255, 170, 96, 0.16)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(-380, -440, 760, 880);

      // High-speed upward wind streaks
      ctx.strokeStyle = 'rgba(255, 232, 192, 0.42)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < this.windStreaks.length; i++) {
        const ws = this.windStreaks[i];
        const y = ((ws.y - g.fallDepth * (ws.speed / C.P2_FALL_SPEED)) % 920 + 920) % 920 - 460;
        ctx.globalAlpha = ws.a;
        ctx.beginPath();
        ctx.moveTo(ws.x, y);
        ctx.lineTo(ws.x, y + ws.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Rotating golden updraft brass rings
      for (let i = 0; i < g.windRings.length; i++) {
        const r = g.windRings[i];
        if (r.used) continue;
        ctx.save();
        ctx.translate(r.x, r.y);
        const rg = ctx.createRadialGradient(0, 0, r.r * 0.5, 0, 0, r.r * 1.4);
        rg.addColorStop(0, 'rgba(255, 224, 150, 0.18)');
        rg.addColorStop(1, 'rgba(255, 224, 150, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(0, 0, r.r * 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 225, 161, 0.78)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, r.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 230, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, r.r * 0.72, g.elapsed * 3.5, g.elapsed * 3.5 + Math.PI * 1.35); ctx.stroke();
        ctx.restore();
      }

      // Steppable rising monolith stone slabs with fractured underside
      for (let i = 0; i < g.slabs.length; i++) {
        const s = g.slabs[i];
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.tilt);
        ctx.fillStyle = pal.stoneDark;
        ctx.beginPath();
        ctx.moveTo(-s.w * 0.5, -s.h * 0.5);
        ctx.lineTo(s.w * 0.5, -s.h * 0.5);
        ctx.lineTo(s.w * 0.44, s.h * 0.6);
        ctx.lineTo(s.w * 0.12, s.h * 0.95);
        ctx.lineTo(-s.w * 0.18, s.h * 0.55);
        ctx.lineTo(-s.w * 0.46, s.h * 0.85);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#9a8c9b';
        ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, 8);
        ctx.fillStyle = s.bounceCd > 0 ? '#7cd4c8' : 'rgba(255, 224, 150, 0.72)';
        ctx.fillRect(-s.w * 0.46, -s.h * 0.5, s.w * 0.92, 2.5);
        ctx.restore();
      }
    }

    // ==================== PHASE III: TILTED-GRAVITY CLOCKFACE ====================
    _renderPhase3Arena(ctx) {
      const g = this.g;
      const pal = C.PALETTE[3];
      const hw = C.P3_HALF_W, hh = C.P3_HALF_H;
      const grav = C.GRAVITIES[g.gravIndex];

      // Giant outer cathedral clockwork cogwheels framing the tilted chamber corners!
      this._drawGear(ctx, -hw - 40, -hh - 30, 195, 16, g.elapsed * 0.10, '#c89e52', 0.22);
      this._drawGear(ctx,  hw + 45,  hh + 35, 210, 18, -g.elapsed * 0.08, '#c89e52', 0.22);
      this._drawGear(ctx, -hw - 55,  hh + 20, 130, 12, g.elapsed * 0.14, '#e7b857', 0.16);
      this._drawGear(ctx,  hw + 55, -hh - 20, 140, 12, -g.elapsed * 0.12, '#e7b857', 0.16);

      // Chamber interior marble floor background
      const chamberGrad = ctx.createRadialGradient(0, 0, 90, 0, 0, 560);
      chamberGrad.addColorStop(0, '#5a412d');
      chamberGrad.addColorStop(0.58, '#2d221c');
      chamberGrad.addColorStop(1, '#191310');
      ctx.fillStyle = chamberGrad;
      ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
      if (this.stonePattern) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = this.stonePattern;
        ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
        ctx.restore();
      }

      // Massive Total Solar Eclipse!
      ctx.save();
      const coronaR = 245 + Math.sin(g.elapsed * 3.1) * 12;
      const eg = ctx.createRadialGradient(0, 0, 88, 0, 0, coronaR);
      eg.addColorStop(0, 'rgba(255, 244, 196, 0.95)');
      eg.addColorStop(0.26, 'rgba(255, 196, 98, 0.52)');
      eg.addColorStop(0.65, 'rgba(180, 120, 58, 0.16)');
      eg.addColorStop(1, 'rgba(60, 42, 33, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(0, 0, coronaR, 0, Math.PI * 2); ctx.fill();

      this._drawAstrolabe(ctx, 218, g.elapsed * 0.14, pal.brassBright, 0.58);
      this._drawAstrolabe(ctx, 165, -g.elapsed * 0.22, pal.brass, 0.44);

      // Roman numerals around the eclipse dial
      ctx.fillStyle = 'rgba(255, 241, 201, 0.52)';
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const romans = ['XII', 'III', 'VI', 'IX'];
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI * 0.5 + (i * Math.PI) / 2;
        ctx.fillText(romans[i], Math.cos(a) * 186, Math.sin(a) * 186);
      }

      // Obsidian eclipsed sun disc
      ctx.fillStyle = '#120e0e';
      ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff3cf';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();

      // Active gravity compass arrow inside eclipse disc
      const gAng = Math.atan2(grav.gy, grav.gx);
      ctx.save();
      ctx.rotate(gAng);
      ctx.strokeStyle = 'rgba(255, 232, 158, 0.85)';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-42, 0); ctx.lineTo(54, 0);
      ctx.moveTo(30, -22); ctx.lineTo(54, 0); ctx.lineTo(30, 22);
      ctx.stroke();
      ctx.restore();

      // Pending Gravity Shift chevron telegraph!
      if (g.boss.gravPendingNext !== null) {
        const ng = C.GRAVITIES[g.boss.gravPendingNext];
        const pulse = 0.5 + 0.5 * Math.sin(g.elapsed * 18);
        ctx.save();
        ctx.rotate(Math.atan2(ng.gy, ng.gx));
        ctx.strokeStyle = `rgba(255, 240, 150, ${(0.58 + pulse * 0.42).toFixed(2)})`;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(118, -32); ctx.lineTo(158, 0); ctx.lineTo(118, 32);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Monumental beveled 4-wall border
      const wt = 64;
      ctx.fillStyle = pal.stoneDark;
      ctx.fillRect(-hw - wt, -hh - wt, hw * 2 + wt * 2, wt);
      ctx.fillRect(-hw - wt, hh, hw * 2 + wt * 2, wt);
      ctx.fillRect(-hw - wt, -hh, wt, hh * 2);
      ctx.fillRect(hw, -hh, wt, hh * 2);
      if (this.stonePattern) {
        ctx.fillStyle = this.stonePattern;
        ctx.fillRect(-hw - wt, -hh - wt, hw * 2 + wt * 2, wt);
        ctx.fillRect(-hw - wt, hh, hw * 2 + wt * 2, wt);
        ctx.fillRect(-hw - wt, -hh, wt, hh * 2);
        ctx.fillRect(hw, -hh, wt, hh * 2);
      }

      // Luminous golden active gravity wall runes!
      const glowAlpha = 0.72 + 0.28 * g.gravShiftFlash;
      ctx.save();
      ctx.shadowColor = '#ffd36b';
      ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(255, 224, 134, ${glowAlpha.toFixed(2)})`;
      if (g.gravIndex === 0) ctx.fillRect(-hw, hh - 4, hw * 2, 10);
      if (g.gravIndex === 2) ctx.fillRect(-hw, -hh - 6, hw * 2, 10);
      if (g.gravIndex === 1) ctx.fillRect(hw - 4, -hh, 10, hh * 2);
      if (g.gravIndex === 3) ctx.fillRect(-hw - 6, -hh, 10, hh * 2);
      ctx.restore();

      if (g.boss.gravPendingNext !== null) {
        const ni = g.boss.gravPendingNext;
        const tPulse = 0.4 + 0.6 * g.boss.gravShiftTelegraph;
        ctx.fillStyle = `rgba(255, 240, 175, ${tPulse.toFixed(2)})`;
        if (ni === 0) ctx.fillRect(-hw, hh - 10, hw * 2, 18);
        if (ni === 2) ctx.fillRect(-hw, -hh - 8, hw * 2, 18);
        if (ni === 1) ctx.fillRect(hw - 10, -hh, 18, hh * 2);
        if (ni === 3) ctx.fillRect(-hw - 8, -hh, 18, hh * 2);
      }

      ctx.strokeStyle = 'rgba(231, 184, 87, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);

      // Ornate hanging chains + bronze censers anchored to opposite walls, swaying INTO the room toward gravity!
      let chainAnchors;
      if (grav.gx === 1) chainAnchors = [[-hw, -135], [-hw, 115], [-265, -hh], [-65, -hh]];
      else if (grav.gx === -1) chainAnchors = [[hw, -135], [hw, 115], [65, -hh], [265, -hh]];
      else if (grav.gy === 1) chainAnchors = [[-295, -hh], [295, -hh], [-100, -hh], [100, -hh]];
      else chainAnchors = [[-295, hh], [295, hh], [-100, hh], [100, hh]];

      chainAnchors.forEach(([ax, ay], idx) => {
        const sway = Math.sin(g.elapsed * 3.1 + idx * 1.6) * 14;
        const len = 82 + (idx % 2) * 28;
        const ex = U.clamp(ax + grav.gx * len, -hw + 16, hw - 16);
        const ey = U.clamp(ay + grav.gy * len, -hh + 16, hh - 16);
        ctx.strokeStyle = 'rgba(222, 182, 108, 0.56)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(U.lerp(ax, ex, 0.5) + sway * grav.gy, U.lerp(ay, ey, 0.5) + sway * grav.gx, ex, ey);
        ctx.stroke();
        ctx.fillStyle = '#ffe5a0';
        ctx.beginPath(); ctx.arc(ex, ey, 5.2, 0, Math.PI * 2); ctx.fill();
      });

      // Directional gravity streaming light-lines across chamber
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.24)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 20; i++) {
        const frac = (i / 20) * 2 - 1;
        const phaseOff = ((g.elapsed * 260 + i * 73) % 440) - 220;
        ctx.beginPath();
        if (grav.gx !== 0) {
          const sx = phaseOff * grav.gx;
          const sy = frac * (hh - 26);
          ctx.moveTo(sx, sy); ctx.lineTo(sx + grav.gx * 54, sy);
        } else {
          const sx = frac * (hw - 26);
          const sy = phaseOff * grav.gy;
          ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + grav.gy * 54);
        }
        ctx.stroke();
      }
    }

    _drawAstrolabe(ctx, r, rot, color, alpha) {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.90, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * (i % 3 === 0 ? 0.85 : 0.91), Math.sin(a) * r * (i % 3 === 0 ? 0.85 : 0.91));
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * 0.34, 0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * 0.34, -0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    _renderContactShadows(ctx) {
      const g = this.g;
      if (g.phase === 1) {
        const gy = C.P1_GROUND_Y;
        const ph = U.clamp(1 - (gy - 21 - g.player.y) / 220, 0.25, 1);
        ctx.fillStyle = `rgba(0,0,0,${(0.45 * ph).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(g.player.x, gy + 1, 20 * ph, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.52)';
        ctx.beginPath(); ctx.ellipse(g.boss.x, gy + 2, 54, 9, 0, 0, Math.PI * 2); ctx.fill();
      } else if (g.phase === 3) {
        const grav = C.GRAVITIES[g.gravIndex];
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        const drawWallShadow = (ex, ey, rad) => {
          let sx = ex, sy = ey, rx = rad, ry = 6;
          if (grav.gx === 1) { sx = C.P3_HALF_W - 2; rx = 6; ry = rad; }
          else if (grav.gx === -1) { sx = -C.P3_HALF_W + 2; rx = 6; ry = rad; }
          else if (grav.gy === 1) { sy = C.P3_HALF_H - 2; }
          else { sy = -C.P3_HALF_H + 2; }
          ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        };
        drawWallShadow(g.player.x, g.player.y, 18);
        drawWallShadow(g.boss.x, g.boss.y, 46);
      }
    }

    _renderFallingChunks(ctx) {
      const chunks = this.g.fallingBridgeChunks;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.ang);
        ctx.globalAlpha = U.clamp(c.life / 0.8, 0, 1);
        ctx.fillStyle = '#384152';
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.fillStyle = '#8d9bb4';
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, 6);
        ctx.fillStyle = '#cfa256';
        ctx.fillRect(-c.w * 0.45, -c.h * 0.5 + 6, c.w * 0.9, 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    // ==================== HAZARDS & TELEGRAPHS ====================
    _renderHazards(ctx, activePass) {
      const hazards = this.g.hazards;
      for (let i = 0; i < hazards.length; i++) {
        const h = hazards[i];
        const isActive = h.time >= h.telegraph && h.time <= h.telegraph + h.active;
        const isTelegraph = h.time < h.telegraph;
        if (activePass && !isActive) continue;
        if (!activePass && !isTelegraph) continue;

        const fillRatio = isTelegraph ? U.clamp(h.time / h.telegraph, 0, 1) : 1;
        const color = h.parryable ? C.COLORS.PARRY : C.COLORS.UNBLOCK;
        const core = h.parryable ? C.COLORS.PARRY_CORE : C.COLORS.UNBLOCK_CORE;
        const sh = h.shape;

        ctx.save();
        if (isTelegraph) {
          if (!h.parryable && this.stripePattern) {
            ctx.globalAlpha = 0.55 + fillRatio * 0.45;
            ctx.fillStyle = this.stripePattern;
            this._fillShape(ctx, sh, 1.0);
          }
          ctx.globalAlpha = 0.18 + fillRatio * 0.30;
          ctx.fillStyle = color;
          this._fillShape(ctx, sh, fillRatio);

          ctx.globalAlpha = 0.72 + fillRatio * 0.28;
          ctx.strokeStyle = fillRatio > 0.80 ? core : color;
          ctx.lineWidth = h.parryable ? 3.2 : 3.6;
          if (!h.parryable) ctx.setLineDash([12, 8]);
          this._strokeShape(ctx, sh);
          ctx.setLineDash([]);

          if (h.parryable && h.telegraph - h.time <= 0.22) {
            const cx = sh.x !== undefined ? sh.x : (sh.x1 + sh.x2) * 0.5;
            const cy = sh.y !== undefined ? sh.y : (sh.y1 + sh.y2) * 0.5;
            ctx.globalAlpha = 0.96;
            this._drawStarburst(ctx, cx, cy, 26 + (1 - (h.telegraph - h.time) / 0.22) * 24, core);
          }
        } else {
          const fade = 1 - U.clamp((h.time - h.telegraph) / h.active, 0, 1);
          ctx.globalAlpha = 0.65 + fade * 0.35;
          ctx.fillStyle = core;
          this._fillShape(ctx, sh, 1.0);
          ctx.strokeStyle = color;
          ctx.lineWidth = 6;
          this._strokeShape(ctx, sh);
        }
        ctx.restore();
      }
    }

    _fillShape(ctx, sh, ratio) {
      if (sh.type === 'rect') {
        ctx.fillRect(sh.x - sh.w * 0.5, sh.y - sh.h * 0.5 * ratio, sh.w, sh.h * ratio);
      } else if (sh.type === 'obb') {
        ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.angle);
        ctx.fillRect(-sh.w * 0.5, -sh.h * 0.5 * ratio, sh.w, sh.h * ratio);
        ctx.restore();
      } else if (sh.type === 'capsule') {
        ctx.lineCap = 'round';
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(4, sh.r * 2 * ratio);
        ctx.beginPath(); ctx.moveTo(sh.x1, sh.y1); ctx.lineTo(sh.x2, sh.y2); ctx.stroke();
      } else if (sh.type === 'circle') {
        ctx.beginPath(); ctx.arc(sh.x, sh.y, sh.r * ratio, 0, Math.PI * 2); ctx.fill();
      }
    }

    _strokeShape(ctx, sh) {
      if (sh.type === 'rect') {
        ctx.strokeRect(sh.x - sh.w * 0.5, sh.y - sh.h * 0.5, sh.w, sh.h);
      } else if (sh.type === 'obb') {
        ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.angle);
        ctx.strokeRect(-sh.w * 0.5, -sh.h * 0.5, sh.w, sh.h);
        ctx.restore();
      } else if (sh.type === 'capsule') {
        const ang = Math.atan2(sh.y2 - sh.y1, sh.x2 - sh.x1);
        const len = Math.hypot(sh.x2 - sh.x1, sh.y2 - sh.y1);
        ctx.save(); ctx.translate(sh.x1, sh.y1); ctx.rotate(ang);
        ctx.strokeRect(0, -sh.r, len, sh.r * 2);
        ctx.restore();
      } else if (sh.type === 'circle') {
        ctx.beginPath(); ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2); ctx.stroke();
      }
    }

    _renderProjectiles(ctx) {
      const list = this.g.projectiles;
      for (let i = 0; i < list.length; i++) {
        const pr = list[i];
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        const col = pr.reflected ? '#8df4ff' : (pr.parryable ? C.COLORS.PARRY : C.COLORS.UNBLOCK);
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.34;
        ctx.lineWidth = pr.r * 0.85;
        ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.globalAlpha = 1;
        if (pr.kind === 'BELL' || pr.kind === 'WAVE') {
          ctx.strokeStyle = col;
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(0, 0, pr.r, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
          ctx.strokeStyle = '#fff9df';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, pr.r * 0.72, -Math.PI * 0.38, Math.PI * 0.38); ctx.stroke();
        } else {
          ctx.rotate(this.g.elapsed * 12);
          ctx.strokeStyle = col;
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(0, 0, pr.r, 0, Math.PI * 1.45); ctx.stroke();
          ctx.fillStyle = '#fff8dc';
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    _renderRingWaves(ctx) {
      const list = this.g.ringWaves;
      for (let i = 0; i < list.length; i++) {
        const rw = list[i];
        ctx.save();
        ctx.translate(rw.x, rw.y);
        const col = rw.parryable ? C.COLORS.PARRY : C.COLORS.UNBLOCK;
        const startA = rw.gapAngle + rw.gapHalf;
        const endA = rw.gapAngle + Math.PI * 2 - rw.gapHalf;
        ctx.strokeStyle = col;
        ctx.lineWidth = rw.thickness * 0.54;
        ctx.globalAlpha = 0.88;
        ctx.beginPath(); ctx.arc(0, 0, rw.r, startA, endA); ctx.stroke();
        ctx.strokeStyle = 'rgba(124, 212, 200, 0.55)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(0, 0, rw.r, rw.gapAngle - rw.gapHalf, rw.gapAngle + rw.gapHalf); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // ==================== ARTICULATED BOSS RIG (TAPERED CAPE + ORNATE ARMOR!) ====================
    _renderBoss(ctx) {
      const b = this.g.boss;
      if (b.state === 'DEAD' && this.g.mode === 'VICTORY') return;

      // Flowing tapered feathered mantle ribbon polygon (no sausage line!)
      const mn = b.mantleNodes;
      if (mn.length >= 2) {
        const left = [], right = [];
        for (let i = 0; i < mn.length; i++) {
          const prev = mn[Math.max(0, i - 1)];
          const next = mn[Math.min(mn.length - 1, i + 1)];
          const dx = next.x - prev.x, dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const t = i / (mn.length - 1);
          const halfW = 14 + t * 28 + Math.sin(this.g.elapsed * 7 + i) * (2.5 * t);
          left.push([mn[i].x + nx * halfW, mn[i].y + ny * halfW]);
          right.push([mn[i].x - nx * halfW, mn[i].y - ny * halfW]);
        }
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(left[0][0], left[0][1]);
        for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
        // Swallowtail notched bottom
        const last = mn[mn.length - 1];
        ctx.lineTo(last.x, last.y - 8);
        for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
        ctx.closePath();
        // Keep mantle dark & moody even during body hitFlash (bright gold rim shows impact!)
        ctx.fillStyle = this.g.phase === 3 ? '#2c181a' : '#211824';
        ctx.fill();
        ctx.strokeStyle = b.hitFlash > 0.35 ? '#fff0c2' : 'rgba(228, 183, 91, 0.78)';
        ctx.lineWidth = b.hitFlash > 0.35 ? 3.2 : 2.4;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.state === 'STAGGER') ctx.translate(0, 14);
      if (b.state === 'DEAD') ctx.globalAlpha = U.clamp(1 - this.g.finalBlowTimer * 0.65, 0, 1);

      // Ornate Astrolabe Halo Crown behind head
      ctx.save();
      ctx.translate(0, -52);
      ctx.rotate(b.haloAngle);
      const haloCol = this.g.phase === 3 ? '#fff3cf' : C.COLORS.BOSS_GOLD;
      ctx.strokeStyle = haloCol;
      ctx.lineWidth = this.g.phase === 3 ? 4.5 : 3.2;
      if (this.g.phase === 1) {
        ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 50, Math.sin(a) * 50); ctx.lineTo(Math.cos(a) * 70, Math.sin(a) * 70); ctx.stroke();
        }
      } else if (this.g.phase === 2) {
        ctx.beginPath(); ctx.arc(0, 0, 66, 0.28, Math.PI - 0.28); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 66, Math.PI + 0.28, Math.PI * 2 - 0.28); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); ctx.lineTo(Math.cos(a) * 76, Math.sin(a) * 76); ctx.stroke();
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(0, 0, 70, a + 0.14, a + 0.85); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(Math.cos(a + 0.5) * 62, Math.sin(a + 0.5) * 62); ctx.lineTo(Math.cos(a + 0.5) * 86, Math.sin(a + 0.5) * 86); ctx.stroke();
        }
      }
      ctx.restore();

      ctx.scale(b.facing, 1);

      const flash = b.hitFlash > 0.35;
      // Layered Gothic waist tassets & lower armored skirt
      ctx.fillStyle = flash ? '#fff4d4' : '#181620';
      ctx.beginPath();
      ctx.moveTo(-26, 20); ctx.lineTo(26, 20); ctx.lineTo(34, 72); ctx.lineTo(10, 62); ctx.lineTo(0, 74); ctx.lineTo(-10, 62); ctx.lineTo(-34, 72);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.COLORS.BOSS_GOLD; ctx.lineWidth = 2.0; ctx.stroke();

      // Armored chest cuirass + flared cathedral pauldrons
      ctx.fillStyle = flash ? '#fff6de' : C.COLORS.BOSS_OBSIDIAN;
      ctx.beginPath();
      ctx.moveTo(-22, 22); ctx.lineTo(-34, -22); ctx.lineTo(-50, -34); ctx.lineTo(-28, -48);
      ctx.lineTo(0, -52); ctx.lineTo(28, -48); ctx.lineTo(50, -34); ctx.lineTo(34, -22); ctx.lineTo(22, 22);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.COLORS.BOSS_GOLD; ctx.lineWidth = 2.6; ctx.stroke();

      // Ribbed brass sternum plates
      ctx.strokeStyle = 'rgba(228, 183, 91, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-24, -12); ctx.lineTo(24, -12);
      ctx.moveTo(-20, 4); ctx.lineTo(20, 4);
      ctx.stroke();

      // Blazing Eclipse Chest Seal
      const sealPulse = b.state === 'STAGGER' || b.state === 'LAST_STAND' ? 1.0 : 0.55 + 0.25 * Math.sin(this.g.elapsed * 5);
      ctx.fillStyle = `rgba(255, 211, 107, ${sealPulse.toFixed(2)})`;
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(13, 0); ctx.lineTo(0, 26); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();

      // Sculpted Ivory Dial Mask + Crown horns
      ctx.fillStyle = flash ? '#ffffff' : C.COLORS.BOSS_IVORY;
      ctx.beginPath();
      ctx.moveTo(-14, -70); ctx.lineTo(-6, -84); ctx.lineTo(0, -72); ctx.lineTo(6, -84); ctx.lineTo(14, -70);
      ctx.lineTo(18, -54); ctx.lineTo(12, -36); ctx.lineTo(0, -30); ctx.lineTo(-12, -36); ctx.lineTo(-18, -54);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#997a3d'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#15121a'; ctx.fillRect(-11, -59, 24, 6);
      ctx.fillStyle = b.state === 'STAGGER' ? '#8df4ff' : (b.eyeFlare > 0.5 ? '#fff6c2' : '#ffb84d');
      ctx.beginPath(); ctx.arc(4, -56, 4.4 + b.eyeFlare * 2.2, 0, Math.PI * 2); ctx.fill();

      // Phase-Specific Iconic Weapon
      ctx.save();
      ctx.translate(22, -16 - b.weaponRaise * 28);
      ctx.rotate(b.weaponAngle * b.facing);
      if (this.g.phase === 1) {
        // Ornate Minute-Hand Halberd
        ctx.fillStyle = '#5a5368'; ctx.fillRect(-14, -5, 165, 8);
        ctx.fillStyle = C.COLORS.BOSS_GOLD;
        ctx.beginPath(); ctx.moveTo(118, -32); ctx.lineTo(185, -1); ctx.lineTo(118, 22); ctx.lineTo(136, -1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff5d4';
        ctx.beginPath(); ctx.moveTo(136, -18); ctx.lineTo(176, -1); ctx.lineTo(136, 12); ctx.closePath(); ctx.fill();
        // Hanging gold pommel tassel
        ctx.strokeStyle = '#d84b5d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(116, 4); ctx.lineTo(106, 26); ctx.stroke();
      } else if (this.g.phase === 2) {
        // Twin Scythe-Pendulum curved blades
        ctx.fillStyle = C.COLORS.BOSS_GOLD;
        ctx.beginPath();
        ctx.arc(48, 0, 62, -1.25, 1.25);
        ctx.arc(38, 0, 50, 1.25, -1.25, true);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fff5d4'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        // Solar Eclipse Greatblade
        ctx.fillStyle = '#191414';
        ctx.beginPath();
        ctx.moveTo(0, -13); ctx.lineTo(154, -9); ctx.lineTo(178, 0); ctx.lineTo(154, 9); ctx.lineTo(0, 13);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffd36b';
        ctx.beginPath(); ctx.arc(16, 0, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#181212';
        ctx.beginPath(); ctx.arc(16, 0, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if (b.state === 'LAST_STAND') {
        ctx.scale(b.facing, 1);
        const pulse = 0.75 + 0.25 * Math.sin(this.g.realElapsed * 12);
        ctx.strokeStyle = `rgba(255, 241, 195, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 66 + pulse * 14, 0, Math.PI * 2); ctx.stroke();
      }

      ctx.restore();
    }

    // ==================== HERO RIG (STRIDE + HOOD + CRESCENT KATANA!) ====================
    _renderPlayer(ctx) {
      const p = this.g.player;

      // Tapered flowing teal-ivory scarf
      const sc = p.scarf;
      if (sc.length >= 2) {
        ctx.save();
        const top = [], bot = [];
        for (let i = 0; i < sc.length; i++) {
          const prev = sc[Math.max(0, i - 1)];
          const next = sc[Math.min(sc.length - 1, i + 1)];
          const dx = next.x - prev.x, dy = next.y - prev.y;
          const d = Math.hypot(dx, dy) || 1;
          const nx = -dy / d, ny = dx / d;
          const hw = 4.5 * (1 - i / sc.length) + 1.1;
          top.push([sc[i].x + nx * hw, sc[i].y + ny * hw]);
          bot.push([sc[i].x - nx * hw, sc[i].y - ny * hw]);
        }
        ctx.beginPath();
        ctx.moveTo(top[0][0], top[0][1]);
        for (let i = 1; i < top.length; i++) ctx.lineTo(top[i][0], top[i][1]);
        for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
        ctx.closePath();
        ctx.fillStyle = p.iframeTimer > 0 && p.state === 'DODGE' ? C.COLORS.HERO_IFRAME : C.COLORS.HERO_SCARF;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      if (p.resolve >= C.PLAYER_MAX_RESOLVE) {
        for (let i = 0; i < 3; i++) {
          const a = this.g.elapsed * 4.5 + (i / 3) * Math.PI * 2;
          ctx.fillStyle = '#fff2be';
          ctx.beginPath(); ctx.arc(Math.cos(a) * 32, Math.sin(a) * 26, 3.8, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (p.iframeTimer > 0 && (p.state === 'DODGE' || p.iframeReason === 'PARRY')) {
        ctx.strokeStyle = p.iframeReason === 'PARRY' ? '#fff4c4' : 'rgba(141, 244, 255, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 30, 0, 0, Math.PI * 2); ctx.stroke();
      }

      if (this.g.phase === 3) {
        ctx.fillStyle = 'rgba(255, 225, 145, 0.72)';
        ctx.beginPath(); ctx.moveTo(-10, 24); ctx.lineTo(10, 24); ctx.lineTo(0, 31); ctx.closePath(); ctx.fill();
      }

      ctx.scale(p.facing, 1);

      // Animated stride legs
      const stride = p.grounded ? Math.sin(p.runCycle) * 7 : 5;
      ctx.strokeStyle = '#18222c';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3 - stride, 21); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, 8); ctx.lineTo(4 + stride, 21); ctx.stroke();

      // Hooded alabaster cloak with dynamic pointed hood
      ctx.fillStyle = p.hurtFlash > 0.4 ? '#ff5f7e' : C.COLORS.HERO_BODY;
      ctx.beginPath();
      ctx.moveTo(-13, 14); ctx.lineTo(-10, -8); ctx.lineTo(-14, -18);
      ctx.lineTo(-1, -28); ctx.lineTo(11, -18); ctx.lineTo(12, 12);
      ctx.lineTo(0, 15);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1b2630'; ctx.lineWidth = 2; ctx.stroke();

      // Shoulder pauldron trim
      ctx.fillStyle = '#5ecfc4';
      ctx.fillRect(-10, -9, 20, 4);

      // Visor glint
      ctx.fillStyle = p.counterReadyTimer > 0 ? '#ffd36b' : '#64e5d8';
      ctx.fillRect(3, -18, 6, 3);

      // Crescent Katana-Greatsword with crossguard
      if (p.state === 'PARRY') {
        ctx.save();
        ctx.translate(16, -2);
        ctx.rotate(-1.3);
        ctx.fillStyle = '#fff5cf'; ctx.fillRect(-20, -2.5, 42, 4.5);
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(-2, -9, 4, 18);
        ctx.restore();
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(17, -6, 22, -Math.PI * 0.48, Math.PI * 0.48); ctx.stroke();
      } else {
        const sw = p.state === 'ATTACK' ? 0.35 : -0.78;
        ctx.save();
        ctx.translate(3, 1);
        ctx.rotate(sw);
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(-2, -6, 4, 12);
        ctx.fillStyle = p.counterReadyTimer > 0 ? '#ffd36b' : '#e6f5f8';
        ctx.beginPath();
        ctx.moveTo(2, -2.5); ctx.lineTo(42, -1.5); ctx.lineTo(46, 0); ctx.lineTo(40, 2.5); ctx.lineTo(2, 2.5);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    _renderAfterimages(ctx) {
      const list = this.g.afterimages;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        const k = U.clamp(a.life / a.maxLife, 0, 1);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.scale(a.facing, 1);
        ctx.globalAlpha = k * 0.52;
        ctx.fillStyle = a.color;
        if (a.isBoss) {
          ctx.fillRect(-30, -56, 60, 118);
        } else {
          ctx.beginPath();
          ctx.moveTo(-12, 18); ctx.lineTo(-10, -18); ctx.lineTo(-1, -28); ctx.lineTo(11, -18); ctx.lineTo(11, 18);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderSlashArcs(ctx) {
      const list = this.g.slashArcs;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const k = U.clamp(s.life / s.maxLife, 0, 1);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = k;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width * k;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-s.r * 0.4, 0, s.r, -0.78, 0.78); ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderUltSlashes(ctx) {
      const list = this.g.ultSlashes;
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        const k = U.clamp(u.life / u.maxLife, 0, 1);
        ctx.save();
        ctx.translate(u.x, u.y);
        ctx.rotate(u.angle);
        ctx.globalAlpha = k;
        ctx.fillStyle = '#fff8dc';
        ctx.fillRect(-u.len * 0.5, -7 * k, u.len, 14 * k);
        ctx.fillStyle = '#ffd36b';
        ctx.fillRect(-u.len * 0.5, -3 * k, u.len, 6 * k);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderShockwaves(ctx) {
      const list = this.g.shockwaves;
      for (let i = 0; i < list.length; i++) {
        const sw = list[i];
        const k = U.clamp(sw.life / sw.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = sw.width * k + 1;
        ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderParticles(ctx) {
      const list = this.g.particles;
      for (let i = 0; i < list.length; i++) {
        const pt = list[i];
        const k = U.clamp(pt.life / pt.maxLife, 0, 1);
        ctx.globalAlpha = k;
        ctx.fillStyle = pt.color;
        if (pt.kind === 'SPARK') {
          ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.atan2(pt.vy, pt.vx));
          ctx.fillRect(-pt.size * 2.2, -pt.size * 0.45, pt.size * 4.4, pt.size * 0.9);
          ctx.restore();
        } else {
          ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
        }
      }
      ctx.globalAlpha = 1;
    }

    _renderAmbientDust(ctx) {
      const g = this.g;
      const col = g.phase === 1 ? '#ffd898' : g.phase === 2 ? '#ffe0b2' : '#fff0be';
      ctx.fillStyle = col;
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        let x = d.x, y = d.y;
        if (g.phase === 1) {
          y = ((d.y - g.elapsed * d.spd * 0.7) % 640 + 640) % 640 - 320;
          x += Math.sin(g.elapsed * 1.1 + d.ph) * 22;
        } else if (g.phase === 2) {
          y = ((d.y - g.fallDepth * 0.5) % 680 + 680) % 680 - 340;
        } else {
          const gr = C.GRAVITIES[g.gravIndex];
          x = ((d.x + g.elapsed * gr.gx * d.spd * 3.5) % 900 + 900) % 900 - 450;
          y = ((d.y + g.elapsed * gr.gy * d.spd * 3.5) % 500 + 500) % 500 - 250;
        }
        ctx.globalAlpha = d.a * 0.65;
        ctx.beginPath(); ctx.arc(x, y, d.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _renderFloatingTags(ctx) {
      const list = this.g.floatingTags;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < list.length; i++) {
        const tg = list[i];
        const k = U.clamp(tg.life / tg.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.font = `700 ${Math.round(18 * tg.scale)}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(12, 12, 18, 0.85)';
        ctx.strokeText(tg.text, tg.x, tg.y);
        ctx.fillStyle = tg.color;
        ctx.fillText(tg.text, tg.x, tg.y);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _drawStarburst(ctx, x, y, r, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const len = i % 2 === 0 ? r : r * 0.24;
        if (i === 0) ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
        else ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    _renderFinalSkyRift(ctx, W, H, progress) {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(this.g.finalRiftAngle);
      const len = Math.max(W, H) * 1.45;
      const thick = 2 + progress * 28;
      ctx.fillStyle = '#fff9e6';
      ctx.fillRect(-len * 0.5, -thick * 0.5, len, thick);
      ctx.fillStyle = 'rgba(255, 211, 107, 0.58)';
      ctx.fillRect(-len * 0.5, -thick * 1.7, len, thick * 3.4);
      ctx.restore();
    }

    // ==================== F3 DEBUG OVERLAY ====================
    _renderDebugWorld(ctx) {
      const g = this.g;
      const p = g.player;
      const bh = g.boss.getHurtbox();

      ctx.save();
      ctx.lineWidth = 2;

      ctx.strokeStyle = p.iframeTimer > 0 ? '#8df4ff' : '#3dff9a';
      ctx.fillStyle = p.iframeTimer > 0 ? 'rgba(141, 244, 255, 0.25)' : 'rgba(61, 255, 154, 0.12)';
      ctx.fillRect(p.x - C.PLAYER_HURT_W * 0.5, p.y - C.PLAYER_HURT_H * 0.5, C.PLAYER_HURT_W, C.PLAYER_HURT_H);
      ctx.strokeRect(p.x - C.PLAYER_HURT_W * 0.5, p.y - C.PLAYER_HURT_H * 0.5, C.PLAYER_HURT_W, C.PLAYER_HURT_H);

      if (p.attackHitbox) {
        const ah = p.attackHitbox;
        ctx.strokeStyle = '#ff9f43';
        ctx.fillStyle = 'rgba(255, 159, 67, 0.2)';
        ctx.fillRect(ah.x - ah.w * 0.5, ah.y - ah.h * 0.5, ah.w, ah.h);
        ctx.strokeRect(ah.x - ah.w * 0.5, ah.y - ah.h * 0.5, ah.w, ah.h);
      }
      if (p.parryActiveTimer > 0) {
        ctx.strokeStyle = '#ffd36b';
        ctx.strokeRect(p.x - (C.PLAYER_HURT_W + 46) * 0.5, p.y - (C.PLAYER_HURT_H + 46) * 0.5, C.PLAYER_HURT_W + 46, C.PLAYER_HURT_H + 46);
      }

      ctx.strokeStyle = '#ffe66d';
      ctx.fillStyle = 'rgba(255, 230, 109, 0.08)';
      ctx.fillRect(bh.x - bh.w * 0.5, bh.y - bh.h * 0.5, bh.w, bh.h);
      ctx.strokeRect(bh.x - bh.w * 0.5, bh.y - bh.h * 0.5, bh.w, bh.h);

      for (let i = 0; i < g.hazards.length; i++) {
        const h = g.hazards[i];
        ctx.strokeStyle = h.parryable ? '#ffd36b' : '#ff3b5e';
        this._strokeShape(ctx, h.shape);
      }
      for (let i = 0; i < g.projectiles.length; i++) {
        const pr = g.projectiles[i];
        ctx.strokeStyle = pr.reflected ? '#8df4ff' : (pr.parryable ? '#ffd36b' : '#ff3b5e');
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  S.Renderer = Renderer;
})(window.Solvex = window.Solvex || {});
