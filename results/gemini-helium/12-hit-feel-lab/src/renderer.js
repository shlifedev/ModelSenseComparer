(function (HFL) {
  'use strict';

  /**
   * High-craft procedural Canvas 2D renderer for Hit-Feel Lab.
   * Zero external images — every surface, character joint, weapon smear,
   * shield fracture, shockwave, and lab telemetry overlay is drawn in code.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = 1;
      this.width = 960;
      this.height = 540;
    }

    resize(cssW, cssH) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.dpr = dpr;
      this.width = Math.max(320, Math.floor(cssW));
      this.height = Math.max(240, Math.floor(cssH));
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
    }

    renderSingle(snap, opts) {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._renderViewport(ctx, 0, 0, this.width, this.height, snap, opts || {});
    }

    renderSplit(snapA, snapB, optsA, optsB, splitRatio) {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const ratio = splitRatio !== undefined ? Math.max(0.2, Math.min(0.8, splitRatio)) : 0.5;
      const splitX = Math.round(this.width * ratio);

      // Left viewport (A)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, this.height);
      ctx.clip();
      this._renderViewport(ctx, 0, 0, splitX, this.height, snapA, Object.assign({ isSplit: true, side: 'A' }, optsA));
      ctx.restore();

      // Right viewport (B)
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, this.width - splitX, this.height);
      ctx.clip();
      this._renderViewport(ctx, splitX, 0, this.width - splitX, this.height, snapB, Object.assign({ isSplit: true, side: 'B' }, optsB));
      ctx.restore();

      // Crisp split divider
      ctx.fillStyle = '#0f1318';
      ctx.fillRect(splitX - 2, 0, 4, this.height);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.fillRect(splitX - 0.5, 0, 1, this.height);

      // Center drag pill
      const midY = this.height * 0.5;
      ctx.fillStyle = '#1e2633';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, splitX - 11, midY - 22, 22, 44, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(splitX - 3, midY - 7, 1.5, 14);
      ctx.fillRect(splitX + 1.5, midY - 7, 1.5, 14);
    }

    _renderViewport(ctx, vx, vy, vw, vh, snap, opts) {
      if (!snap) return;

      const isBrawl = snap.scenario === 'brawl80';
      const cam = snap.camera;

      // Compute clean framing zoom so 80 enemies fit inside ONE viewport simultaneously!
      let baseZoom = 1.0;
      if (isBrawl) {
        const neededW = snap.worldHalfW * 2 + 115;
        baseZoom = Math.min(0.95, vw / neededW);
        baseZoom = Math.max(0.42, baseZoom);
      } else if (opts.isSplit) {
        baseZoom = Math.max(0.62, Math.min(0.94, vw / 620));
      } else {
        baseZoom = Math.max(0.78, Math.min(1.12, vw / 920));
      }

      const zoom = baseZoom * cam.zoom;
      const groundBaseY = vy + vh * (isBrawl ? 0.68 : 0.69);
      const centerX = vx + vw * 0.5;

      // Backdrop & studio training lab wall
      this._drawBackdrop(ctx, vx, vy, vw, vh, groundBaseY, cam.x, zoom, snap);

      // Apply camera transform (world origin at (0,0) -> (centerX, groundBaseY))
      ctx.save();
      ctx.translate(centerX + cam.shakeX, groundBaseY + cam.shakeY);
      ctx.scale(zoom, zoom);
      ctx.translate(-cam.x, 0);

      // Floor strip & distance markings (world px ruler for reading knockback!)
      this._drawFloorAndBounds(ctx, snap.worldHalfW, isBrawl, cam.x, vw / zoom);

      // Layer P4: Floor decals (skid streaks, scorch, shatter scraps)
      this._drawDecals(ctx, snap.decals);

      // Layer P4: Player afterimages
      for (const a of snap.afterimages) {
        this._drawAfterimage(ctx, a, snap.tick);
      }

      // Compute dense-crowd flash softener so >8 simultaneous flashes never blind the screen
      let flashingCount = 0;
      for (const e of snap.enemies) {
        if (e.flashFrames > 0) flashingCount++;
      }
      const flashAlpha = flashingCount > 8 ? 0.68 : 0.94;
      const microAmp = snap.hitstopRemaining > 0 ? (snap.events.microVibration || 0) : 0;

      // Build depth-sorted actor queue (enemies + player sorted by z)
      const actors = [];
      for (const e of snap.enemies) {
        if (e.state === 'dead' && e.deadTimer > 40) continue;
        actors.push({ kind: 'enemy', z: e.z, ref: e });
      }
      actors.push({ kind: 'player', z: snap.player.z, ref: snap.player });
      actors.sort((a, b) => a.z - b.z);

      for (const item of actors) {
        if (item.kind === 'enemy') {
          this._drawEnemy(ctx, item.ref, snap.tick, microAmp, flashAlpha, isBrawl);
        } else {
          this._drawPlayer(ctx, item.ref, snap.tick, microAmp, snap.hitstopRemaining > 0);
        }
      }

      // Layer P0: Weapon smear ribbons
      for (const s of snap.smears) {
        this._drawSmear(ctx, s);
      }

      // Layer P1: Expanding impact shockwave rings + radial lines
      for (const r of snap.rings) {
        this._drawImpactRing(ctx, r);
      }

      // Layer P3: Sparks & debris shards
      this._drawParticles(ctx, snap.particles);

      // Layer P2: Damage numbers
      this._drawNumbers(ctx, snap.numbers);

      ctx.restore();

      // Subtle slowmo vignette tint (reads time-dilation immediately!)
      if (snap.timeScale < 0.95) {
        const strength = Math.min(0.45, (1 - snap.timeScale) * 0.52);
        const grad = ctx.createRadialGradient(centerX, vy + vh * 0.52, Math.min(vw, vh) * 0.25, centerX, vy + vh * 0.52, Math.max(vw, vh) * 0.7);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(124, 58, 237, ${strength.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(vx, vy, vw, vh);
      }

      // Subtle hitstop crisp rim highlight (signals active hit-freeze without muddying frame)
      if (snap.hitstopRemaining > 0 && !opts.isSplit) {
        ctx.strokeStyle = 'rgba(255, 107, 74, 0.35)';
        ctx.lineWidth = 4;
        ctx.strokeRect(vx + 2, vy + 2, vw - 4, vh - 4);
      }

      // Viewport HUD overlays (minimal, studio telemetry aesthetic)
      this._drawViewportHUD(ctx, vx, vy, vw, vh, snap, opts);
    }

    _drawBackdrop(ctx, vx, vy, vw, vh, groundBaseY, camX, zoom, snap) {
      // Wall gradient
      const wallGrad = ctx.createLinearGradient(0, vy, 0, groundBaseY + 60);
      wallGrad.addColorStop(0, '#13161c');
      wallGrad.addColorStop(0.55, '#191d26');
      wallGrad.addColorStop(1, '#202632');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(vx, vy, vw, vh);

      // Overhead warm tungsten key-light cone (gives strong figure-ground separation)
      const lightGrad = ctx.createRadialGradient(
        vx + vw * 0.5,
        vy + vh * 0.14,
        10,
        vx + vw * 0.5,
        groundBaseY - 40,
        Math.max(vw, vh) * 0.62
      );
      lightGrad.addColorStop(0, 'rgba(255, 224, 178, 0.085)');
      lightGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.035)');
      lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lightGrad;
      ctx.fillRect(vx, vy, vw, vh);

      // Subtle parallax architectural steel ribs & studio grid lines
      const ribSpacing = 140 * Math.max(0.65, zoom);
      const offset = ((-camX * 0.25 * zoom) % ribSpacing + ribSpacing) % ribSpacing;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let x = vx + offset - ribSpacing; x < vx + vw + ribSpacing; x += ribSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, vy);
        ctx.lineTo(x, groundBaseY - 66 * zoom);
        ctx.stroke();

        // Steel column strip
        ctx.fillStyle = 'rgba(15, 19, 25, 0.42)';
        ctx.fillRect(x - 10, vy, 20, groundBaseY - 66 * zoom);
      }

      // Faint datum lines (height reference for launch/squash-stretch study!)
      const datumY = [groundBaseY - 120 * zoom, groundBaseY - 210 * zoom];
      ctx.setLineDash([4, 8]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      for (const dy of datumY) {
        if (dy > vy + 40 && dy < groundBaseY - 40) {
          ctx.beginPath();
          ctx.moveTo(vx, dy);
          ctx.lineTo(vx + vw, dy);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);

      // Ground below combat lane
      const floorGrad = ctx.createLinearGradient(0, groundBaseY - 76 * zoom, 0, vy + vh);
      floorGrad.addColorStop(0, '#232934');
      floorGrad.addColorStop(0.32, '#1d222c');
      floorGrad.addColorStop(1, '#14171d');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(vx, groundBaseY - 76 * zoom, vw, vy + vh - (groundBaseY - 76 * zoom));

      // Subtle watermark label in wall center for lab identity
      if (!snap.scenario || snap.scenario !== 'brawl80') {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.045)';
        ctx.font = '700 42px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('타격감 해부실', vx + vw * 0.5, groundBaseY - 122 * zoom);
        ctx.restore();
      }
    }

    _drawFloorAndBounds(ctx, worldHalfW, isBrawl, camX, visW) {
      const topZ = -78 * 0.86;
      const botZ = 82 * 0.86;

      // Subtle steel lane border
      ctx.fillStyle = '#2a313e';
      ctx.fillRect(-worldHalfW, topZ - 6, worldHalfW * 2, 6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(-worldHalfW, topZ, worldHalfW * 2, 1.5);

      // Lane grid horizontal guides
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 1;
      for (let z = -60; z <= 60; z += 40) {
        ctx.beginPath();
        ctx.moveTo(-worldHalfW, z * 0.86);
        ctx.lineTo(worldHalfW, z * 0.86);
        ctx.stroke();
      }

      // Vertical distance ruler ticks every 100px so knockback distance is visibly measurable!
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      const step = isBrawl ? 150 : 100;
      for (let wx = -Math.floor(worldHalfW / step) * step; wx <= worldHalfW; wx += step) {
        if (Math.abs(wx - camX) > visW * 0.72) continue;
        ctx.strokeStyle = wx === 0 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(148, 163, 184, 0.14)';
        ctx.beginPath();
        ctx.moveTo(wx, topZ);
        ctx.lineTo(wx, botZ);
        ctx.stroke();
        ctx.fillStyle = wx === 0 ? 'rgba(56, 189, 248, 0.48)' : 'rgba(148, 163, 184, 0.32)';
        ctx.fillText(`${wx}px`, wx, botZ + 14);
      }

      // Front floor edge bevel
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fillRect(-worldHalfW, botZ, worldHalfW * 2, 4);

      // Padded training arena end walls
      for (const side of [-1, 1]) {
        const wx = side * worldHalfW;
        ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
        ctx.fillRect(wx - (side === 1 ? 0 : 10), topZ - 135, 10, botZ - topZ + 135);
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx, topZ - 135);
        ctx.lineTo(wx, botZ);
        ctx.stroke();
      }
    }

    _drawDecals(ctx, decals) {
      for (const d of decals) {
        const sy = d.z * 0.86;
        ctx.save();
        ctx.translate(d.x, sy);
        if (d.kind === 'scorch') {
          ctx.fillStyle = `rgba(10, 12, 16, ${d.alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, d.len * 0.55, 8.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(251, 113, 133, ${d.alpha * 0.32})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, d.len * 0.42, 6, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (d.kind === 'shatter') {
          ctx.fillStyle = `rgba(147, 197, 253, ${d.alpha * 0.7})`;
          for (let i = -2; i <= 2; i++) {
            ctx.fillRect(i * 7 - 2, (i % 2) * 3 - 2, 4, 2.5);
          }
        } else if (d.kind === 'skid') {
          ctx.strokeStyle = `rgba(15, 20, 28, ${d.alpha})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(-d.len * 0.4 * d.dir, -2);
          ctx.lineTo(d.len * 0.4 * d.dir, -2);
          ctx.moveTo(-d.len * 0.35 * d.dir, 3);
          ctx.lineTo(d.len * 0.35 * d.dir, 3);
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(8, 10, 14, ${d.alpha})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-d.len * 0.45, -2.5 * d.dir);
          ctx.lineTo(d.len * 0.45, 2.5 * d.dir);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawAfterimage(ctx, a, tick) {
      const alpha = (a.life / a.maxLife) * (a.kind === 'dash' ? 0.38 : 0.28);
      ctx.save();
      ctx.globalAlpha = alpha;
      const tint = a.kind === 'dash' ? '#38bdf8' : '#fde68a';
      this._drawPlayerBody(ctx, a, tick, 0, false, tint);
      ctx.restore();
    }

    _drawPlayer(ctx, p, tick, microAmp, inHitstop) {
      // Ground shadow
      const sy = p.z * 0.86;
      const shadowScale = Math.max(0.55, 1 - p.y / 220);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(p.x, sy + 2, 22 * shadowScale, 6.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic teal scarf drawn in world coordinates behind torso
      if (p.scarf && p.scarf.length > 1) {
        ctx.save();
        ctx.strokeStyle = p.moveId === 'finisher' ? '#fb7185' : '#38bdf8';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < p.scarf.length - 1; i++) {
          ctx.lineWidth = 7.5 - i * 1.4;
          ctx.beginPath();
          ctx.moveTo(p.scarf[i].x, sy + p.scarf[i].y);
          ctx.lineTo(p.scarf[i + 1].x, sy + p.scarf[i + 1].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const jitterX = inHitstop && microAmp > 0 ? HFL.hashSigned(tick, 991, 5) * microAmp * 0.72 : 0;
      this._drawPlayerBody(ctx, p, tick, jitterX, p.flashFrames > 0, null);
    }

    _drawPlayerBody(ctx, p, tick, jitterX, isFlashing, solidTint) {
      const move = p.moveId ? HFL.MOVES[p.moveId] : null;
      const phase = move ? HFL.getMovePhase(move, Math.max(0, p.moveFrame - 1)) : 'idle';
      const sy = p.z * 0.86;

      // Pose parameters for unmistakable anticipation / active / recovery readability
      let torsoLean = 0.08;
      let crouch = 0;
      let stride = Math.sin(p.runPhase) * (Math.abs(p.vx) > 25 ? 11 : 1.5);
      let backFootLift = Math.max(0, -Math.sin(p.runPhase)) * (Math.abs(p.vx) > 25 ? 5 : 0);

      if (phase === 'startup') {
        const t = Math.min(1, p.moveFrame / Math.max(1, move.startup));
        torsoLean = move.id === 'finisher' ? -0.52 * t : move.id === 'heavy' ? -0.42 * t : -0.26 * t;
        crouch = move.id === 'finisher' ? 12 * t : move.id === 'heavy' ? 8 * t : 4 * t;
        stride = 10 * t;
      } else if (phase === 'active') {
        torsoLean = move.id === 'finisher' ? 0.56 : move.id === 'heavy' ? 0.48 : 0.34;
        crouch = 4;
        stride = 16;
      } else if (phase === 'recovery') {
        const t = Math.min(1, (p.moveFrame - move.startup - move.active) / Math.max(1, move.recovery));
        torsoLean = (0.36) * (1 - t) + 0.08 * t;
        crouch = 5 * (1 - t);
        stride = 13 * (1 - t) + 2 * t;
      } else if (phase === 'dash') {
        torsoLean = 0.62;
        crouch = 9;
        stride = 14;
      }

      ctx.save();
      ctx.translate(p.x + jitterX, sy - p.y);
      ctx.scale(p.facing * p.squashX, p.squashY);

      const primary = solidTint || (isFlashing ? '#fca5a5' : '#edf2f7');
      const secondary = solidTint || (isFlashing ? '#fecaca' : '#334155');
      const accent = solidTint || (move && move.id === 'finisher' ? '#fb7185' : '#38bdf8');
      const darkJoint = solidTint || '#1e293b';

      // Legs (back leg then front leg)
      const hipY = -23 + crouch;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Back leg
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(-4, hipY);
      ctx.lineTo(-9 - stride * 0.5, -11 - backFootLift * 0.4);
      ctx.lineTo(-10 - stride, -2 - backFootLift);
      ctx.stroke();

      // Front leg
      ctx.strokeStyle = primary;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(4, hipY);
      ctx.lineTo(10 + stride * 0.5, -12 + crouch * 0.3);
      ctx.lineTo(9 + stride, -2);
      ctx.stroke();

      // Upper body pivots at waist
      ctx.save();
      ctx.translate(0, hipY);
      ctx.rotate(torsoLean);

      // Torso armor wedge
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.lineTo(13, -24);
      ctx.lineTo(-12, -24);
      ctx.closePath();
      ctx.fill();

      // Chest core stripe
      ctx.fillStyle = darkJoint;
      ctx.fillRect(-5, -21, 13, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(0, -18, 7, 4);

      // Belt trim
      ctx.fillStyle = accent;
      ctx.fillRect(-10, -2, 20, 3.5);

      // Head & tactical visor
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(1, -34, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = darkJoint;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(1, -38, 11, 7, 2) : ctx.rect(1, -38, 11, 7);
      ctx.fill();
      if (!solidTint) {
        ctx.fillStyle = accent;
        ctx.fillRect(4, -36, 7, 2.8);
      }

      // Shoulder & weapon arm + greatsword
      ctx.save();
      ctx.translate(4, -19);
      ctx.rotate(p.bladeAngle);

      // Arm
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();

      // Greatsword
      const bladeLen = move && move.id === 'finisher' ? 88 : move && move.id === 'heavy' ? 76 : 64;
      const bladeW = move && move.id === 'finisher' ? 12 : move && move.id === 'heavy' ? 10 : 8;

      // Handle & crossguard
      ctx.fillStyle = darkJoint;
      ctx.fillRect(10, -3, 14, 6);
      ctx.fillStyle = accent;
      ctx.fillRect(22, -9, 5, 18);

      // Broad tapered steel blade
      ctx.fillStyle = solidTint || (phase === 'active' ? '#f8fafc' : '#cbd5e1');
      ctx.beginPath();
      ctx.moveTo(27, -bladeW * 0.5);
      ctx.lineTo(27 + bladeLen * 0.82, -bladeW * 0.42);
      ctx.lineTo(27 + bladeLen, 0);
      ctx.lineTo(27 + bladeLen * 0.82, bladeW * 0.52);
      ctx.lineTo(27, bladeW * 0.5);
      ctx.closePath();
      ctx.fill();

      // Glowing cutting edge
      if (!solidTint) {
        ctx.fillStyle = phase === 'active' ? '#ffffff' : accent;
        ctx.fillRect(27, bladeW * 0.28, bladeLen * 0.8, 2.2);
        // Fuller groove
        ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
        ctx.fillRect(32, -1.2, bladeLen * 0.58, 2.4);

        // Telegraph glint star on blade tip during anticipation startup!
        if (phase === 'startup' && (move.id === 'heavy' || move.id === 'finisher' || move.id === 'combo3')) {
          const pulse = 0.7 + 0.3 * Math.sin(tick * 1.4);
          const gx = 27 + bladeLen;
          ctx.save();
          ctx.translate(gx, 0);
          ctx.fillStyle = move.id === 'finisher' ? '#fb7185' : '#fde047';
          const r = (move.id === 'finisher' ? 14 : 9) * pulse;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.24, -r * 0.24);
          ctx.lineTo(r, 0);
          ctx.lineTo(r * 0.24, r * 0.24);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.24, r * 0.24);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-r * 0.24, -r * 0.24);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore(); // blade
      ctx.restore(); // torso
      ctx.restore(); // root
    }

    _drawEnemy(ctx, e, tick, microAmp, flashAlpha, isBrawl) {
      const def = HFL.ENEMY_TYPES[e.type];
      const sy = e.z * 0.86;
      const isDead = e.state === 'dead';
      const fadeAlpha = isDead ? Math.max(0, 1 - e.deadTimer / 40) : 1;

      // Ground shadow
      const shScale = Math.max(0.45, 1 - e.y / 220);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.36 * fadeAlpha).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(e.x, sy + 2, def.radius * 1.05 * shScale, 5.5 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const jitterX = (microAmp > 0 && e.flashFrames > 0) || e.hitJolt > 0.25
        ? HFL.hashSigned(tick, e.id, 13) * Math.max(e.hitJolt, microAmp * (e.flashFrames > 0 ? 1 : 0))
        : 0;

      ctx.save();
      ctx.globalAlpha = fadeAlpha;
      ctx.translate(e.x + jitterX, sy - e.y);

      // Dead tumble rotation
      if (isDead) {
        ctx.rotate((e.deadTimer * 0.08 + 0.6) * (-e.facing));
      }

      const sx = e.facing * e.squashX;
      ctx.scale(sx, e.squashY);

      const isFlashing = e.flashFrames > 0;
      const bodyCol = isFlashing ? e.flashColor : def.color;
      const darkCol = isFlashing ? e.flashColor : def.dark;
      const trimCol = isFlashing ? '#ffffff' : def.trim;
      const bob = e.state === 'approach' ? Math.abs(Math.sin(e.animPhase)) * 3.5 : Math.sin(e.animPhase) * 1.2;
      const windup = e.state === 'windup';

      // Apply stagger pose tilt (angle around feet/waist!)
      ctx.save();
      ctx.rotate((e.staggerAngle * e.facing * Math.PI) / 180);

      if (e.type === 'light') {
        // Agile hunched skirmisher silhouette
        ctx.strokeStyle = darkCol;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        const kick = e.y > 6 ? 9 : Math.sin(e.animPhase) * 7;
        ctx.beginPath();
        ctx.moveTo(-4, -18 + bob);
        ctx.lineTo(-9 - kick, -2);
        ctx.moveTo(4, -18 + bob);
        ctx.lineTo(8 + kick, -2);
        ctx.stroke();

        // Body
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(-11, -17 + bob);
        ctx.lineTo(11, -17 + bob);
        ctx.lineTo(8, -37 + bob);
        ctx.lineTo(-9, -35 + bob);
        ctx.closePath();
        ctx.fill();

        // Hooded head
        ctx.beginPath();
        ctx.moveTo(-10, -35 + bob);
        ctx.lineTo(10, -35 + bob);
        ctx.lineTo(6, -50 + bob);
        ctx.lineTo(-12, -45 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = darkCol;
        ctx.fillRect(0, -44 + bob, 9, 5);
        ctx.fillStyle = windup ? '#fef08a' : trimCol;
        ctx.fillRect(4, -43 + bob, 4, 2.5);

        // Twin dagger
        ctx.fillStyle = windup ? '#fde047' : '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(9, -28 + bob);
        ctx.lineTo(windup ? 2 : 24, windup ? -44 + bob : -24 + bob);
        ctx.lineTo(10, -23 + bob);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'heavy') {
        // Towering armored brute silhouette
        ctx.fillStyle = darkCol;
        ctx.fillRect(-16, -24 + bob * 0.5, 11, 22);
        ctx.fillRect(5, -24 + bob * 0.5, 11, 22);

        // Broad armored torso
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(-21, -22 + bob * 0.5);
        ctx.lineTo(21, -22 + bob * 0.5);
        ctx.lineTo(26, -57 + bob * 0.5);
        ctx.lineTo(-24, -57 + bob * 0.5);
        ctx.closePath();
        ctx.fill();

        // Heavy pauldrons
        ctx.fillStyle = darkCol;
        ctx.beginPath();
        ctx.arc(-20, -52 + bob * 0.5, 11, 0, Math.PI * 2);
        ctx.arc(20, -52 + bob * 0.5, 11, 0, Math.PI * 2);
        ctx.fill();

        // Horned helm
        ctx.fillStyle = darkCol;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-11, -74 + bob * 0.5, 22, 19, 5) : ctx.rect(-11, -74 + bob * 0.5, 22, 19);
        ctx.fill();
        ctx.fillStyle = trimCol;
        ctx.fillRect(-4, -67 + bob * 0.5, 12, 4);
        // Horns
        ctx.fillStyle = trimCol;
        ctx.beginPath();
        ctx.moveTo(-10, -68 + bob * 0.5);
        ctx.lineTo(-19, -81 + bob * 0.5);
        ctx.lineTo(-6, -73 + bob * 0.5);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(10, -68 + bob * 0.5);
        ctx.lineTo(19, -81 + bob * 0.5);
        ctx.lineTo(6, -73 + bob * 0.5);
        ctx.fill();

        // Iron maul
        ctx.save();
        ctx.translate(18, -42 + bob * 0.5);
        ctx.rotate(windup ? -1.4 : e.state === 'attack' ? 0.9 : 0.2);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-2, -3, 28, 5);
        ctx.fillStyle = windup ? '#fde047' : '#94a3b8';
        ctx.fillRect(20, -10, 14, 20);
        ctx.restore();
      } else {
        // Shield guard knight silhouette
        ctx.fillStyle = darkCol;
        ctx.fillRect(-10, -21 + bob * 0.6, 8, 20);
        ctx.fillRect(3, -21 + bob * 0.6, 8, 20);

        // Armor torso
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(-14, -20 + bob * 0.6);
        ctx.lineTo(13, -20 + bob * 0.6);
        ctx.lineTo(15, -48 + bob * 0.6);
        ctx.lineTo(-15, -48 + bob * 0.6);
        ctx.closePath();
        ctx.fill();

        // Helmet & plume
        ctx.fillStyle = darkCol;
        ctx.beginPath();
        ctx.arc(0, -56 + bob * 0.6, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = trimCol;
        ctx.fillRect(2, -59 + bob * 0.6, 8, 3.5);
        // Crest plume
        ctx.fillStyle = e.broken ? '#94a3b8' : '#fde047';
        ctx.beginPath();
        ctx.moveTo(-4, -64 + bob * 0.6);
        ctx.lineTo(-14, -71 + bob * 0.6);
        ctx.lineTo(-2, -69 + bob * 0.6);
        ctx.fill();

        // Prominent front-facing tower shield (with live crack lines!)
        if (!e.broken && e.shieldHp > 0) {
          ctx.save();
          ctx.translate(15, -32 + bob * 0.6);
          ctx.fillStyle = isFlashing ? '#e0f2fe' : '#334155';
          ctx.strokeStyle = isFlashing ? '#ffffff' : '#93c5fd';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-5, -26);
          ctx.lineTo(7, -21);
          ctx.lineTo(9, 10);
          ctx.lineTo(1, 25);
          ctx.lineTo(-6, 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Warning rivet chevron
          ctx.fillStyle = '#fde047';
          ctx.fillRect(1, -11, 4, 4);
          ctx.fillRect(1, 4, 4, 4);

          // Damage fracture cracks
          const ratio = e.shieldHp / e.maxShieldHp;
          if (ratio < 0.72) {
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(6, -12);
            ctx.lineTo(0, -4);
            ctx.lineTo(5, 2);
            ctx.stroke();
          }
          if (ratio < 0.38) {
            ctx.beginPath();
            ctx.moveTo(-2, -16);
            ctx.lineTo(3, 6);
            ctx.lineTo(-3, 15);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Solid soft hit-flash veil in dense crowds to protect silhouettes
      if (isFlashing && flashAlpha < 0.9) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(flashAlpha * 0.25).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(0, -def.height * 0.5, def.radius * 0.95, def.height * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // stagger

      // Attack telegraph glint
      if (windup && !isDead) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -def.height - 10, 4 + Math.sin(tick * 1.2) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dizzy stars on guard break!
      if (e.broken && !isDead) {
        for (let i = 0; i < 3; i++) {
          const ang = tick * 0.22 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 12, -def.height - 10 + Math.sin(ang) * 3.5, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore(); // root (world space upright for HP bars)

      // Compact readable HP bar (+ Shield bar for shield guards)
      if (!isDead && (e.hp < e.maxHp || e.shieldHp < e.maxShieldHp || !isBrawl)) {
        const bw = e.type === 'heavy' ? 40 : isBrawl ? 22 : 30;
        const bx = e.x - bw * 0.5;
        const by = sy - e.y - def.height - (isBrawl ? 10 : 16);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, isBrawl ? 4 : 5.5);
        ctx.fillStyle = def.color;
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), isBrawl ? 2 : 3.5);
        if (e.type === 'shield' && e.maxShieldHp > 0 && !e.broken) {
          ctx.fillStyle = '#93c5fd';
          ctx.fillRect(bx, by - 3.5, bw * Math.max(0, e.shieldHp / e.maxShieldHp), 2.2);
        }
      }
    }

    _drawSmear(ctx, s) {
      const t = s.life / s.maxLife;
      const sy = s.z * 0.86;
      ctx.save();
      ctx.translate(s.x, sy + s.y);
      ctx.scale(s.facing, 1);
      ctx.globalAlpha = Math.max(0, Math.pow(t, 0.75) * 0.86);

      const dir = s.a1 >= s.a0 ? 1 : -1;
      const steps = 14;
      const outer = [];
      const inner = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ang = s.a0 + (s.a1 - s.a0) * u;
        const taper = Math.sin(u * Math.PI * 0.88 + 0.1) * s.thickness * (0.45 + 0.65 * u);
        outer.push([Math.cos(ang) * (s.radius + taper * 0.35), Math.sin(ang) * (s.radius + taper * 0.35) * 0.78]);
        inner.push([Math.cos(ang) * Math.max(12, s.radius - taper * 1.15), Math.sin(ang) * Math.max(10, s.radius - taper * 1.15) * 0.78]);
      }

      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(outer[0][0], outer[0][1]);
      for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i][0], outer[i][1]);
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();
      ctx.fill();

      // Hot white leading crescent edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, 4.5 * t);
      ctx.beginPath();
      const start = dir >= 0 ? Math.floor(steps * 0.3) : Math.floor(steps * 0.3);
      ctx.moveTo(outer[start][0], outer[start][1]);
      for (let i = start + 1; i < outer.length; i++) ctx.lineTo(outer[i][0], outer[i][1]);
      ctx.stroke();

      ctx.restore();
    }

    _drawImpactRing(ctx, r) {
      const t = r.life / r.maxLife;
      const sy = r.z * 0.86;
      ctx.save();
      ctx.translate(r.x, sy + r.y);
      ctx.globalAlpha = t * 0.92;

      // Crisp shockwave ellipse ring
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1.2, 6 * t);
      ctx.beginPath();
      ctx.ellipse(0, 0, r.radius, r.radius * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Radial speed spikes
      const spikes = 8;
      ctx.lineWidth = Math.max(1, 2.5 * t);
      for (let i = 0; i < spikes; i++) {
        const ang = (i / spikes) * Math.PI * 2 + 0.25;
        const r0 = r.radius * 0.65;
        const r1 = r.radius * (1.1 + 0.25 * (1 - t));
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0 * 0.76);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1 * 0.76);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      for (const pt of particles) {
        const t = pt.life / pt.maxLife;
        const sy = pt.z * 0.86 + pt.y;
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 1.4);
        ctx.translate(pt.x, sy);
        if (pt.kind === 'spark') {
          const ang = Math.atan2(pt.vy, pt.vx);
          ctx.rotate(ang);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.size * 2.1, -pt.size * 0.32, pt.size * 4.2, pt.size * 0.64);
        } else {
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.moveTo(-pt.size, -pt.size * 0.5);
          ctx.lineTo(pt.size * 0.9, -pt.size * 0.2);
          ctx.lineTo(0, pt.size * 0.9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawNumbers(ctx, numbers) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const n of numbers) {
        const t = n.life / n.maxLife;
        const alpha = Math.min(1, t * 2.2);
        const sy = n.z * 0.86 + n.y;
        const px = Math.round(16 * n.scale * n.pop);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${Math.max(11, Math.min(54, px))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.lineWidth = Math.max(2.5, px * 0.19);
        ctx.strokeStyle = 'rgba(10, 12, 16, 0.92)';
        ctx.strokeText(n.text, n.x, sy);
        ctx.fillStyle = n.color;
        ctx.fillText(n.text, n.x, sy);
        ctx.restore();
      }
    }

    _drawViewportHUD(ctx, vx, vy, vw, vh, snap, opts) {
      const pad = 12;

      // Split screen header pill (A / B preset & live numeric deltas)
      if (opts.isSplit) {
        const tag = opts.side === 'A' ? 'A' : 'B';
        const label = opts.presetLabel || tag;
        const activeAudio = !!opts.isAudioTarget;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 20, 28, 0.84)';
        ctx.strokeStyle = activeAudio ? (opts.accent || '#38bdf8') : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = activeAudio ? 1.8 : 1;
        this._roundRect(ctx, vx + pad, vy + pad, Math.min(vw - 24, 248), 52, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = opts.accent || '#38bdf8';
        ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
        ctx.fillText(`${tag} · ${label}${activeAudio ? '  🔊' : ''}`, vx + pad + 10, vy + pad + 19);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        const p = opts.params;
        const hs = p ? HFL.eff(p, 'hitstop') : 0;
        const sh = p ? HFL.eff(p, 'cameraShake') : 0;
        const sub = p ? HFL.eff(p, 'subPunch') : 0;
        const br = p ? HFL.eff(p, 'toneBrightness') : 0;
        ctx.fillText(`HS ${hs}f · SHK ${sh}px · SUB ${sub}% · BRT ${br}%`, vx + pad + 10, vy + pad + 38);
        ctx.restore();
      }

      // Live Attack Phase Indicator (bottom-left of viewport!)
      const move = snap.moveId ? HFL.MOVES[snap.moveId] : null;
      const phaseLabels = {
        idle: '대기',
        startup: '예비',
        active: '타격',
        recovery: '회복',
        dash: '대시'
      };
      const phaseColors = {
        idle: '#64748b',
        startup: '#f59e0b',
        active: '#ef4444',
        recovery: '#60a5fa',
        dash: '#22d3ee'
      };
      const barW = opts.isSplit ? Math.min(200, vw - 24) : 228;
      const barY = vy + vh - 46;

      ctx.save();
      ctx.fillStyle = 'rgba(13, 17, 23, 0.82)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, vx + pad, barY, barW, 34, 7);
      ctx.fill();
      ctx.stroke();

      const phColor = snap.hitstopRemaining > 0 ? '#ff6b4a' : phaseColors[snap.phase] || '#64748b';
      const title = snap.hitstopRemaining > 0
        ? `히트스톱 ${snap.hitstopRemaining}f`
        : move
          ? `${move.shortLabel} · ${phaseLabels[snap.phase]} ${snap.moveFrame}/${move.total}f`
          : `대기 · 배속 ${snap.timeScale.toFixed(2)}×`;

      ctx.fillStyle = phColor;
      ctx.beginPath();
      ctx.arc(vx + pad + 12, barY + 13, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(title, vx + pad + 21, barY + 16.5);

      // Segmented startup / active / recovery bar
      const progX = vx + pad + 10;
      const progY = barY + 23;
      const progW = barW - 20;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(progX, progY, progW, 5);
      if (move) {
        const sW = (move.startup / move.total) * progW;
        const aW = (move.active / move.total) * progW;
        const rW = progW - sW - aW;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.fillRect(progX, progY, sW, 5);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.fillRect(progX + sW, progY, aW, 5);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.45)';
        ctx.fillRect(progX + sW + aW, progY, rW, 5);
        const curX = progX + Math.min(1, snap.moveFrame / move.total) * progW;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(curX - 1.5, progY - 2, 3, 9);
      }
      ctx.restore();

      // Effect Budget Telemetry Pill (bottom-right of viewport — shows P1–P4 live caps & shedding!)
      if (!opts.isSplit || vw > 430) {
        const b = snap.budget;
        const boxW = opts.isSplit ? Math.min(206, Math.max(155, vw - barW - 36)) : 268;
        const boxX = vx + vw - pad - boxW;
        const boxY = vy + vh - 46;
        const crowding = b.particles / b.particleCap > 0.6 || b.droppedTotal > 0 || b.mergedTotal > 0;

        ctx.save();
        ctx.fillStyle = 'rgba(13, 17, 23, 0.82)';
        ctx.strokeStyle = crowding && b.particles / b.particleCap > 0.8 ? 'rgba(251, 146, 60, 0.65)' : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1;
        this._roundRect(ctx, boxX, boxY, boxW, 34, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
        const line1 = opts.isSplit
          ? `적 ${b.enemiesAlive} · 입자 ${b.particles}/${b.particleCap}`
          : `적 ${b.enemiesAlive} · P3입자 ${b.particles}/${b.particleCap} · P2숫자 ${b.numbers}/${b.numberCap}`;
        ctx.fillText(line1, boxX + 9, boxY + 13.5);
        ctx.fillStyle = (b.droppedThisTick > 0 || b.mergedThisTick > 0) ? '#fbbf24' : '#cbd5e1';
        ctx.fillText(`P1링 ${b.rings}/${b.ringCap} · 병합 ${b.mergedTotal} · 생략 ${b.droppedTotal}`, boxX + 9, boxY + 27);
        ctx.restore();
      }

      // Live combo / damage chip (top-right inside viewport)
      if (!opts.isSplit && snap.stats) {
        const cw = 152;
        const cx = vx + vw - pad - cw;
        ctx.save();
        ctx.fillStyle = 'rgba(13, 17, 23, 0.72)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        this._roundRect(ctx, cx, vy + pad, cw, 38, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`타격 ${snap.stats.totalHits} · 가드파쇄 ${snap.stats.guardBreakCount}`, cx + 10, vy + pad + 16);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`누적 피해 ${snap.stats.totalDamageDealt} · 처치 ${snap.stats.defeatedCount}`, cx + 10, vy + pad + 30);
        ctx.restore();
      }

      // Subtle input buffer indicator dot if buffered action is queued
      if (snap.player.bufferedAction && snap.player.bufferFrames > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.9)';
        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`버퍼 대기: ${snap.player.bufferedAction} (${snap.player.bufferFrames}f)`, vx + pad + 4, barY - 8);
        ctx.restore();
      }

      // Subtle key legend in single non-demo mode
      if (!opts.isSplit && !opts.hideHint) {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
        ctx.fillText('WASD/방향키 이동 · J/Z/좌클릭 3타 콤보 · K/X/우클릭 강공격 · L/Shift 대시 · U/C 마무리 · Space 정지 · [/] 프레임', vx + pad, vy + 22);
        ctx.restore();
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  HFL.Renderer = Renderer;
})((window.HFL = window.HFL || {}));
