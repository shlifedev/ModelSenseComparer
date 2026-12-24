(function (App) {
  'use strict';

  const { WORLD_WIDTH, LANE_MIN_Y, LANE_MAX_Y, ENEMY_TYPES, MOVES } = App.Sim;

  const PHASE_META = {
    idle: { label: '대기', color: '#94a3b8' },
    anticipation: { label: '예비동작', color: '#f5b841' },
    active: { label: '타격', color: '#ff5e3a' },
    recovery: { label: '회복', color: '#64748b' },
    dash: { label: '대시', color: '#38bdf8' },
  };

  function drawArenaFloor(ctx, cam, viewW, viewH) {
    // Background studio dojo gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    bgGrad.addColorStop(0, '#0c1017');
    bgGrad.addColorStop(0.36, '#121824');
    bgGrad.addColorStop(1, '#171e2b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle training dojo wall horizon (world space)
    ctx.save();
    applyCameraTransform(ctx, cam, viewW, viewH);

    // Back wall silhouette panels
    ctx.fillStyle = '#0f141e';
    ctx.fillRect(-200, 0, WORLD_WIDTH + 400, LANE_MIN_Y);

    // Subtle distance ruler pillars on back wall (every 200px)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    for (let x = 0; x <= WORLD_WIDTH; x += 200) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, LANE_MIN_Y);
      ctx.stroke();
      ctx.fillText(`${x}px`, x + 6, LANE_MIN_Y - 10);
    }

    // Combat gym floor band
    const floorGrad = ctx.createLinearGradient(0, LANE_MIN_Y, 0, LANE_MAX_Y + 40);
    floorGrad.addColorStop(0, '#18202e');
    floorGrad.addColorStop(0.5, '#1d2636');
    floorGrad.addColorStop(1, '#141b27');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, LANE_MIN_Y, WORLD_WIDTH, LANE_MAX_Y - LANE_MIN_Y + 60);

    // Horizon line & arena side bounds
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, LANE_MIN_Y);
    ctx.lineTo(WORLD_WIDTH, LANE_MIN_Y);
    ctx.stroke();

    // Floor perspective calibration grid (100px X, 75px Y)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_WIDTH; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, LANE_MIN_Y);
      ctx.lineTo(x, LANE_MAX_Y);
      ctx.stroke();
    }
    for (let y = LANE_MIN_Y + 62; y <= LANE_MAX_Y; y += 62) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }

    // Center dojo training ring marker
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(800, 405, 175, 58, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Arena left/right boundary markers
    ctx.fillStyle = 'rgba(255, 107, 61, 0.18)';
    ctx.fillRect(40, LANE_MIN_Y, 4, LANE_MAX_Y - LANE_MIN_Y);
    ctx.fillRect(WORLD_WIDTH - 44, LANE_MIN_Y, 4, LANE_MAX_Y - LANE_MIN_Y);

    ctx.restore();
  }

  function applyCameraTransform(ctx, cam, viewW, viewH) {
    const baseScale = Math.min(viewW / 740, viewH / 485);
    const scale = Math.max(0.72, Math.min(1.36, baseScale)) * (cam.zoom || 1);
    ctx.translate(viewW * 0.5 + (cam.shakeX || 0), viewH * 0.56 + (cam.shakeY || 0));
    ctx.scale(scale, scale);
    ctx.translate(-(cam.x || 700), -(cam.y || 405));
  }

  /**
   * P4 Layer: Ground Marks (Decals) — calm low-contrast floor marks below shadows.
   */
  function drawDecals(ctx, decals) {
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      const life = 1 - d.age / d.maxAge;
      if (life <= 0) continue;
      const alpha = Math.min(1, life * 1.4) * 0.48;

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle * 0.25);

      if (d.type === 'crater') {
        const rx = 24 * d.scale;
        const ry = 10 * d.scale;
        ctx.fillStyle = `rgba(7, 10, 16, ${alpha * 0.9})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 120, 70, ${alpha * 0.6})`;
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + d.angle;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * rx * 0.25, Math.sin(a) * ry * 0.25);
          ctx.lineTo(Math.cos(a) * rx * 1.15, Math.sin(a) * ry * 1.15);
          ctx.stroke();
        }
      } else if (d.type === 'slash') {
        const len = 30 * d.scale;
        ctx.strokeStyle = `rgba(6, 9, 14, ${alpha * 1.1})`;
        ctx.lineWidth = 4.2 * Math.min(1.6, d.scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.lineTo(len * 0.5, 0);
        ctx.stroke();

        ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.45})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-len * 0.4, 0);
        ctx.lineTo(len * 0.4, 0);
        ctx.stroke();
      } else if (d.type === 'skid') {
        const len = 22 * d.scale;
        ctx.strokeStyle = `rgba(9, 13, 20, ${alpha * 0.95})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, -3);
        ctx.lineTo(len * 0.5, -3);
        ctx.moveTo(-len * 0.5, 3);
        ctx.lineTo(len * 0.5, 3);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(148, 163, 184, ${alpha * 0.32})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12 * d.scale, 5 * d.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function drawShadow(ctx, x, y, radius, z) {
    const zScale = Math.max(0.45, 1 - (z || 0) / 260);
    ctx.fillStyle = `rgba(4, 7, 12, ${0.46 * zScale})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, radius * 1.05 * zScale, radius * 0.36 * zScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Procedural articulated player with unmistakable Anticipation / Active / Recovery poses.
   */
  function drawPlayer(ctx, p, frame, isGhost, ghostAlpha, ghostTint) {
    const facing = p.facing || 1;
    const phase = p.phase || 'idle';
    const progress = Math.min(1, (p.phaseFrame || 0) / Math.max(1, p.phaseDuration || 1));
    const move = p.moveId ? MOVES[p.moveId] : null;

    // Determine pose kinematics from phase
    let torsoLean = 0; // radians (+ leans forward in facing dir)
    let crouchY = 0;
    let stride = 0;
    let swordAngle = -0.35; // local angle in facing space
    let swordReach = 14;
    let armLift = 0;

    if (phase === 'idle') {
      const moving = p.state === 'move';
      const bob = moving ? Math.abs(Math.sin(p.walkCycle)) * 3.5 : Math.sin(frame * 0.08) * 1.4;
      crouchY = -bob;
      stride = moving ? Math.sin(p.walkCycle) * 10 : 5;
      torsoLean = moving ? 0.16 : 0.05;
      swordAngle = moving ? -0.6 : -0.42 + Math.sin(frame * 0.08) * 0.04;
      swordReach = 13;
    } else if (phase === 'dash') {
      torsoLean = 0.52;
      crouchY = 7;
      stride = 16;
      swordAngle = -2.45;
      swordReach = 10;
    } else if (phase === 'anticipation') {
      // Unmistakable pull-back windup!
      const coil = Math.sin(progress * Math.PI * 0.5);
      const heavyMove = move && (move.id === 'heavy' || move.id === 'combo3' || move.id === 'finisher');
      torsoLean = -(heavyMove ? 0.44 : 0.3) * coil;
      crouchY = (heavyMove ? 10 : 6) * coil;
      stride = -8 * coil;
      if (move && move.id === 'combo2') {
        // Low coiled upward cut windup
        swordAngle = 2.45;
        armLift = 6;
      } else if (move && move.id === 'combo3') {
        // High overhead windup
        swordAngle = -2.25 - coil * 0.35;
        armLift = -14;
      } else if (move && move.id === 'finisher') {
        // Deep iaijutsu draw crouch
        crouchY = 13 * coil;
        torsoLean = -0.36 * coil;
        swordAngle = -2.7;
        armLift = 4;
      } else {
        // Classic shoulder pull-back
        swordAngle = -2.35 - coil * 0.25;
        armLift = -6;
      }
      swordReach = 6;
    } else if (phase === 'active') {
      // Full explosive strike extension!
      torsoLean = 0.42;
      crouchY = 3;
      stride = 17;
      if (move && move.id === 'combo2') {
        swordAngle = -0.85 + progress * 0.4;
        armLift = -10;
      } else if (move && move.id === 'combo3') {
        swordAngle = 0.65 + progress * 0.35;
        armLift = 4;
      } else {
        swordAngle = -0.05 + progress * 0.35;
        armLift = -2;
      }
      swordReach = 24;
    } else if (phase === 'recovery') {
      // Heavy follow-through settling back into stance
      const ease = 1 - Math.pow(1 - progress, 2);
      torsoLean = 0.34 * (1 - ease) + 0.05 * ease;
      crouchY = 5 * (1 - ease);
      stride = 14 * (1 - ease) + 5 * ease;
      const followAngle = move && move.id === 'combo2' ? -1.15 : 0.85;
      swordAngle = followAngle * (1 - ease) + -0.42 * ease;
      swordReach = 18 * (1 - ease) + 13 * ease;
    }

    ctx.save();
    if (isGhost) {
      ctx.globalAlpha = ghostAlpha;
    }

    // Draw scarf behind body (skip on ghosts for clarity)
    if (!isGhost && p.scarf && p.scarf.length > 1) {
      ctx.strokeStyle = phase === 'dash' ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarf[0].x, p.scarf[0].y);
      for (let i = 1; i < p.scarf.length; i++) {
        ctx.lineTo(p.scarf[i].x, p.scarf[i].y);
      }
      ctx.stroke();
    }

    ctx.translate(p.x, p.y - (p.z || 0));

    // P0 Silhouette Separation Halo (always keeps player readable inside 80 enemies)
    if (!isGhost) {
      ctx.fillStyle = 'rgba(7, 10, 16, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, -24, 24, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(facing * (p.scaleX || 1), p.scaleY || 1);

    const bodyColor = isGhost
      ? ghostTint || '#38bdf8'
      : p.hurtFlash > 0
      ? '#fda4af'
      : '#e2e8f0';
    const armorColor = isGhost ? ghostTint || '#38bdf8' : '#1e293b';
    const accentColor = isGhost
      ? ghostTint || '#38bdf8'
      : phase === 'anticipation'
      ? '#f5b841'
      : phase === 'active'
      ? '#ff6b3d'
      : phase === 'dash'
      ? '#38bdf8'
      : '#38bdf8';

    // Back leg
    ctx.strokeStyle = isGhost ? bodyColor : '#475569';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, -18 + crouchY);
    ctx.lineTo(-stride - 3, -9 + crouchY * 0.4);
    ctx.lineTo(-stride - 6, 0);
    ctx.stroke();

    // Front leg
    ctx.strokeStyle = isGhost ? bodyColor : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(3, -18 + crouchY);
    ctx.lineTo(stride + 4, -9 + crouchY * 0.4);
    ctx.lineTo(stride + 5, 0);
    ctx.stroke();

    // Torso pivot
    ctx.save();
    ctx.translate(0, -19 + crouchY);
    ctx.rotate(torsoLean);

    // Armored jacket torso
    ctx.fillStyle = armorColor;
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(-11, -18);
    ctx.lineTo(10, -18);
    ctx.lineTo(8, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chest sash accent
    ctx.fillStyle = accentColor;
    ctx.fillRect(-3, -16, 6, 13);

    // Head
    ctx.fillStyle = armorColor;
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(1, -27, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing combat visor (clear facing cue)
    if (!isGhost) {
      ctx.fillStyle = accentColor;
      ctx.fillRect(2, -29.5, 7.5, 3.6);
    }

    // Sword arm + stylized broad blade
    ctx.save();
    ctx.translate(4, -14 + armLift);
    ctx.rotate(swordAngle);

    // Forearm
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(swordReach, 0);
    ctx.stroke();

    // Blade hilt & guard
    const bx = swordReach;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx - 3, -6, 3.5, 12);

    // Broad energy-edged sword blade
    const bladeLen = move && move.id === 'finisher' ? 68 : move && move.id === 'heavy' ? 60 : 50;
    ctx.fillStyle = isGhost
      ? bodyColor
      : phase === 'active'
      ? '#ffffff'
      : '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(bx + 1, -3.5);
    ctx.lineTo(bx + bladeLen - 8, -5.2);
    ctx.lineTo(bx + bladeLen + 3, -1);
    ctx.lineTo(bx + bladeLen - 10, 3.4);
    ctx.lineTo(bx + 1, 2.5);
    ctx.closePath();
    ctx.fill();

    // Luminous edge spine
    if (!isGhost) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = phase === 'active' ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.moveTo(bx + 2, -2.8);
      ctx.lineTo(bx + bladeLen, -1);
      ctx.stroke();

      // Anticipation charge glint star (unmistakable windup cue!)
      if (phase === 'anticipation') {
        const glintR = 7 + Math.sin(progress * Math.PI) * 9;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(bx + 4, -glintR);
        ctx.lineTo(bx + 6.5, -2.5);
        ctx.lineTo(bx + 4 + glintR, 0);
        ctx.lineTo(bx + 6.5, 2.5);
        ctx.lineTo(bx + 4, glintR);
        ctx.lineTo(bx + 1.5, 2.5);
        ctx.lineTo(bx + 4 - glintR, 0);
        ctx.lineTo(bx + 1.5, -2.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore(); // arm
    ctx.restore(); // torso
    ctx.restore(); // root
  }

  /**
   * Procedural 3 Enemy Archetypes with unmistakable silhouettes, hit flash, hit-vibrate, and stagger poses.
   */
  function drawEnemy(ctx, e, frame) {
    const def = ENEMY_TYPES[e.kind];
    const isFlash = e.hitFlashFrames > 0;
    const isStagger = e.staggerFrames > 0;
    const isWindup = e.aiState === 'windup';

    // Hitstop micro-vibration offset
    let vibX = 0;
    let vibY = 0;
    if (e.hitVibrateFrames > 0 && e.hitVibrateAmp > 0) {
      const sign = frame % 2 === 0 ? 1 : -1;
      vibX = sign * e.hitVibrateAmp;
      vibY = ((frame % 3) - 1) * e.hitVibrateAmp * 0.4;
    }

    // Stagger recoil angle (leans sharply away from impact!)
    const staggerRatio = isStagger ? Math.min(1, e.staggerFrames / Math.max(1, e.staggerMax)) : 0;
    const recoilTilt = isStagger ? e.staggerDir * (0.34 + staggerRatio * 0.24) : 0;

    ctx.save();
    ctx.translate(e.x + vibX, e.y - (e.z || 0) + vibY);
    if (Math.abs(e.spinAngle) > 0.02) {
      ctx.translate(0, -e.height * 0.5);
      ctx.rotate(e.spinAngle);
      ctx.translate(0, e.height * 0.5);
    } else if (Math.abs(recoilTilt) > 0.01) {
      ctx.rotate(recoilTilt);
    }

    ctx.scale(e.facing * (e.scaleX || 1), e.scaleY || 1);

    const fill = isFlash ? '#ffffff' : def.darkColor;
    const stroke = isFlash ? '#ffffff' : def.primaryColor;
    const accent = isFlash ? '#fef08a' : def.accentColor;
    const bob = isStagger ? 0 : Math.abs(Math.sin(e.walkCycle)) * 2.5;

    if (e.kind === 'light') {
      // Agile triangular striker
      // Legs
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      const st = isStagger ? -6 : Math.sin(e.walkCycle) * 7;
      ctx.beginPath();
      ctx.moveTo(-2, -13);
      ctx.lineTo(-st - 3, 0);
      ctx.moveTo(2, -13);
      ctx.lineTo(st + 3, 0);
      ctx.stroke();

      // Sleek diamond body
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -12 - bob);
      ctx.lineTo(-4, -30 - bob);
      ctx.lineTo(12, -23 - bob);
      ctx.lineTo(8, -10 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Head & eye slit
      ctx.fillStyle = isFlash ? '#ffffff' : '#0f172a';
      ctx.beginPath();
      ctx.arc(3, -32 - bob, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isWindup ? '#ef4444' : accent;
      ctx.fillRect(3, -34 - bob, 6, 2.5);

      // Claw blade arm
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      const armAng = isWindup ? -1.4 : isStagger ? -2.2 : 0.25;
      ctx.beginPath();
      ctx.moveTo(5, -21 - bob);
      ctx.lineTo(5 + Math.cos(armAng) * 16, -21 - bob + Math.sin(armAng) * 16);
      ctx.stroke();
    } else if (e.kind === 'heavy') {
      // Bulky armored juggernaut
      const st = isStagger ? -5 : Math.sin(e.walkCycle) * 5;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -18);
      ctx.lineTo(-7 - st, 0);
      ctx.moveTo(7, -18);
      ctx.lineTo(7 + st, 0);
      ctx.stroke();

      // Broad armored torso + pauldrons
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, -14 - bob);
      ctx.lineTo(-22, -40 - bob);
      ctx.lineTo(-6, -46 - bob);
      ctx.lineTo(12, -46 - bob);
      ctx.lineTo(20, -37 - bob);
      ctx.lineTo(16, -14 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shoulder plates
      ctx.fillStyle = isFlash ? '#ffffff' : stroke;
      ctx.fillRect(-21, -43 - bob, 11, 10);
      ctx.fillRect(10, -43 - bob, 10, 10);

      // Helmet & glowing angry visor
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.rect(-6, -55 - bob, 16, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isWindup ? '#ef4444' : '#fde047';
      ctx.fillRect(1, -51 - bob, 9, 3.5);

      // Heavy maul weapon
      ctx.save();
      ctx.translate(12, -32 - bob);
      ctx.rotate(isWindup ? -1.85 : isStagger ? -2.3 : -0.4);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();
      ctx.fillStyle = isFlash ? '#ffffff' : '#ea580c';
      ctx.fillRect(20, -9, 13, 18);
      ctx.restore();
    } else {
      // Shielded Vanguard
      const st = isStagger ? -4 : Math.sin(e.walkCycle) * 5;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -16);
      ctx.lineTo(-5 - st, 0);
      ctx.moveTo(5, -16);
      ctx.lineTo(5 + st, 0);
      ctx.stroke();

      // Armored torso
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -36 - bob, 24, 22, 4);
      ctx.fill();
      ctx.stroke();

      // Helmet
      ctx.beginPath();
      ctx.arc(0, -43 - bob, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.guardBrokenFrames > 0 ? '#f59e0b' : accent;
      ctx.fillRect(1, -45 - bob, 7, 3);

      // Prominent front tower shield!
      if (e.shieldIntact) {
        const sFlash = e.shieldFlashFrames > 0;
        ctx.fillStyle = sFlash ? '#ffffff' : '#334155';
        ctx.strokeStyle = sFlash ? '#38bdf8' : '#e2e8f0';
        ctx.lineWidth = sFlash ? 3 : 2.2;
        ctx.beginPath();
        ctx.moveTo(11, -42 - bob);
        ctx.lineTo(21, -37 - bob);
        ctx.lineTo(20, -6 - bob);
        ctx.lineTo(11, -3 - bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Shield energy stripe
        ctx.fillStyle = sFlash ? '#ffffff' : '#38bdf8';
        ctx.fillRect(14, -34 - bob, 3.5, 22);
      }
    }

    ctx.restore();

    // Guard-broken dizzy stars above head (world space, unflipped)
    if (e.guardBrokenFrames > 0) {
      ctx.save();
      ctx.translate(e.x, e.y - e.height - 14 - (e.z || 0));
      ctx.fillStyle = '#fbbf24';
      for (let k = 0; k < 3; k++) {
        const a = frame * 0.16 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 12, Math.sin(a) * 4, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Compact HP bar (only when damaged so idle crowds stay clean)
    if (e.hp < e.maxHp && e.hp > 0) {
      const bw = e.kind === 'heavy' ? 36 : 24;
      const bx = e.x - bw * 0.5;
      const by = e.y - e.height - 10 - (e.z || 0);
      ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = def.primaryColor;
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 3);
    }
  }

  /**
   * P0 Layer: Enemy Attack Telegraphs (always visible above crowded 80-enemy piles!)
   */
  function drawEnemyTelegraphs(ctx, enemies, frame) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.aiState !== 'windup') continue;
      const pulse = 0.65 + 0.35 * Math.sin(frame * 0.5);
      ctx.save();
      ctx.translate(e.x, e.y - e.height - 18 - (e.z || 0));

      // Crisp warning badge
      ctx.fillStyle = `rgba(239, 68, 68, ${0.9 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 0.5);
      ctx.restore();

      // Floor strike zone arc
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.facing * 24, 0, e.radius + 16, (e.radius + 16) * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Razor-sharp tapered crescent Smear Frame Slash Arcs.
   */
  function drawSmears(ctx, smears) {
    for (let i = 0; i < smears.length; i++) {
      const s = smears[i];
      const t = s.age / s.maxAge;
      const alpha = Math.max(0, (1 - t * t) * s.alphaScale);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      if (s.sweepDir < 0) ctx.scale(1, -1);

      const half = s.arcRad * 0.5;
      const rOuter = s.radius;
      const maxThick = Math.min(rOuter * 0.58, s.thickness * (1 - t * 0.35));
      const steps = 18;

      // Build tapered crescent polygon (needle-sharp tail & leading tip, fattest at 72% sweep)
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const a = -half + u * s.arcRad;
        const r = rOuter * (0.94 + 0.06 * Math.sin(u * Math.PI));
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let k = steps; k >= 0; k--) {
        const u = k / steps;
        const a = -half + u * s.arcRad;
        // Asymmetric blade taper: sharp start -> peak near leading edge -> sharp tip
        const taper = Math.pow(Math.sin(u * Math.PI), 0.78) * (0.35 + 0.75 * u);
        const rIn = Math.max(14, rOuter - maxThick * taper);
        ctx.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      ctx.closePath();

      // Luminous outer sweep body
      ctx.fillStyle = s.accent;
      ctx.globalAlpha = Math.min(0.84, alpha * 0.68);
      ctx.fill();

      // Crisp inner hot core ribbon along leading half
      ctx.beginPath();
      for (let k = Math.floor(steps * 0.25); k <= steps; k++) {
        const u = k / steps;
        const a = -half + u * s.arcRad;
        const px = Math.cos(a) * (rOuter - 1.5);
        const py = Math.sin(a) * (rOuter - 1.5);
        if (k === Math.floor(steps * 0.25)) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.min(1, alpha * 0.96);
      ctx.lineWidth = Math.max(2, maxThick * 0.19);
      ctx.lineCap = 'round';
      ctx.stroke();

      // Secondary razor speed-line inside arc
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(18, rOuter - maxThick * 0.55), -half * 0.45, half * 0.82, false);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = Math.min(0.7, alpha * 0.45);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * P1 Impact Rings + 4-point Impact Flare.
   */
  function drawRings(ctx, rings) {
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const t = r.age / r.maxAge;
      const ease = 1 - Math.pow(1 - t, 3);
      const rad = 8 + r.maxRadius * ease;
      const alpha = Math.max(0, 1 - t);

      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = (r.heavy ? 5.5 : 3.2) * (1 - t * 0.7);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      // Sharp star flare on first 3 frames
      if (r.age < 3.5) {
        const star = r.maxRadius * 0.65 * (1 - r.age / 4);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(0, -star);
        ctx.lineTo(star * 0.16, -star * 0.16);
        ctx.lineTo(star, 0);
        ctx.lineTo(star * 0.16, star * 0.16);
        ctx.lineTo(0, star);
        ctx.lineTo(-star * 0.16, star * 0.16);
        ctx.lineTo(-star, 0);
        ctx.lineTo(-star * 0.16, -star * 0.16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * P3 Sparks & Angular Debris.
   */
  function drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);

      if (pt.isChunk) {
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        const s = pt.size;
        ctx.fillRect(-s * 0.6, -s * 0.45, s * 1.2, s * 0.9);
      } else {
        // Velocity-aligned sharp spark streak
        const ang = Math.atan2(pt.vy, pt.vx);
        const len = Math.min(26, Math.max(5, Math.hypot(pt.vx, pt.vy) * 0.036));
        ctx.rotate(ang);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.4, pt.size * 0.75);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * P2 Damage Numbers (with priority hierarchy & cluster badge).
   */
  function drawDamageNumbers(ctx, numbers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < numbers.length; i++) {
      const dn = numbers[i];
      const t = dn.age / dn.maxAge;
      const alpha = t > 0.65 ? Math.max(0, (1 - t) / 0.35) : 1;
      const pop = dn.age < 5 ? 0.8 + (dn.age / 5) * 0.55 : dn.age < 10 ? 1.35 - ((dn.age - 5) / 5) * 0.35 : 1;

      let baseSize = 14;
      let fill = '#f8fafc';
      if (dn.style === 'heavy') {
        baseSize = 19;
        fill = '#fbbf24';
      } else if (dn.style === 'finisher') {
        baseSize = 24;
        fill = '#ff5e3a';
      } else if (dn.style === 'break') {
        baseSize = 20;
        fill = '#fde047';
      } else if (dn.style === 'guard') {
        baseSize = 13;
        fill = '#93c5fd';
      } else if (dn.style === 'cluster') {
        baseSize = 16;
        fill = '#38bdf8';
      }

      const fontSize = Math.round(baseSize * Math.max(0.55, dn.scale) * pop);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;

      if (dn.style === 'cluster') {
        const w = ctx.measureText(dn.text).width + 12;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(dn.x - w * 0.5, dn.y - fontSize * 0.65, w, fontSize * 1.3, 5);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(7, 10, 16, 0.92)';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeText(dn.text, dn.x, dn.y);
      }

      ctx.fillStyle = fill;
      ctx.fillText(dn.text, dn.x, dn.y);
    }
    ctx.restore();
  }

  /**
   * Optional Frame/Hitbox/Assist Anatomy Overlay.
   */
  function drawDebugOverlay(ctx, snap) {
    const p = snap.player;
    ctx.save();

    // Attack sector hitbox
    if (p.lastHitbox) {
      const hb = p.lastHitbox;
      ctx.fillStyle = 'rgba(255, 94, 58, 0.14)';
      ctx.strokeStyle = 'rgba(255, 94, 58, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hb.x, hb.y);
      ctx.arc(hb.x, hb.y, hb.reach, hb.angle - hb.arcRad * 0.5, hb.angle + hb.arcRad * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Direction assist snap line
    if (p.lastAssist) {
      const a = p.lastAssist;
      ctx.strokeStyle = '#22c55e';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 20);
      ctx.lineTo(a.targetX, a.targetY - 20);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Enemy hit radii
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < snap.enemies.length; i++) {
      const e = snap.enemies[i];
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Live animation phase pill directly above player
    const pm = PHASE_META[p.phase] || PHASE_META.idle;
    const text = p.phase === 'idle'
      ? 'IDLE'
      : `${pm.label} ${Math.floor(p.phaseFrame) + 1}/${Math.max(1, p.phaseDuration)}f`;
    ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
    const w = ctx.measureText(text).width + 12;
    const bx = p.x - w * 0.5;
    const by = p.y - 74;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.strokeStyle = pm.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pm.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, p.x, by + 9.5);

    ctx.restore();
  }

  /**
   * Render a complete world snapshot into a rectangular canvas viewport.
   */
  function renderWorldViewport(ctx, snap, rect, opts) {
    const options = opts || {};
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.translate(rect.x, rect.y);

    drawArenaFloor(ctx, snap.camera, rect.w, rect.h);

    ctx.save();
    applyCameraTransform(ctx, snap.camera, rect.w, rect.h);

    // 1. P4 Ground marks (always beneath shadows)
    drawDecals(ctx, snap.decals);

    // 2. Ground contact shadows
    for (let i = 0; i < snap.enemies.length; i++) {
      const e = snap.enemies[i];
      drawShadow(ctx, e.x, e.y, e.radius, e.z);
    }
    drawShadow(ctx, snap.player.x, snap.player.y, 17, snap.player.z);

    // 3. Player Afterimages (P2)
    for (let i = 0; i < snap.afterimages.length; i++) {
      const ai = snap.afterimages[i];
      const alpha = Math.max(0, (1 - ai.age / ai.maxAge) * 0.42);
      drawPlayer(ctx, ai, snap.frame, true, alpha, ai.tint);
    }

    // 4. Y-Sorted Actors (Enemies + Player)
    const renderList = [];
    for (let i = 0; i < snap.enemies.length; i++) {
      renderList.push({ y: snap.enemies[i].y, isPlayer: false, entity: snap.enemies[i] });
    }
    renderList.push({ y: snap.player.y + 0.5, isPlayer: true, entity: snap.player });
    renderList.sort((a, b) => a.y - b.y);

    for (let i = 0; i < renderList.length; i++) {
      const item = renderList[i];
      if (item.isPlayer) {
        drawPlayer(ctx, item.entity, snap.frame, false, 1, null);
      } else {
        drawEnemy(ctx, item.entity, snap.frame);
      }
    }

    // 5. P0 Enemy Attack Telegraphs (always punches through 80-enemy piles)
    drawEnemyTelegraphs(ctx, snap.enemies, snap.frame);

    // 6. P0 Player Smear Frames
    drawSmears(ctx, snap.smears);

    // 7. P1 Impact Rings
    drawRings(ctx, snap.rings);

    // 8. P3 Particles & Debris
    drawParticles(ctx, snap.particles);

    // 9. P2 Damage Numbers
    drawDamageNumbers(ctx, snap.damageNumbers);

    // 10. Optional Debug / Frame-Data Overlay
    if (options.showDebug) {
      drawDebugOverlay(ctx, snap);
    }

    ctx.restore(); // camera transform

    // Subtle slow-motion edge vignette (visual cue when time slows down)
    if (snap.currentTimeScale < 0.85) {
      const intensity = Math.min(0.45, (1 - snap.currentTimeScale) * 0.55);
      const vig = ctx.createRadialGradient(
        rect.w * 0.5, rect.h * 0.5, rect.w * 0.25,
        rect.w * 0.5, rect.h * 0.5, rect.w * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(12, 18, 34, ${intensity})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, rect.w, rect.h);
    }

    // Viewport Corner Telemetry Overlay (for Split-Screen or Single inspection)
    if (options.badgeLabel) {
      ctx.save();
      const padX = 12;
      const padY = 12;
      const label = options.badgeLabel;
      ctx.font = '700 12px ui-sans-serif, system-ui, sans-serif';
      const lw = ctx.measureText(label).width;

      const meta = [];
      if (snap.hitstopFrames > 0) meta.push(`HS ${snap.hitstopFrames}f`);
      if (snap.event.shakePx > 0.5) meta.push(`SHK ${snap.event.shakePx}px`);
      if (snap.currentTimeScale < 0.95) meta.push(`${snap.currentTimeScale.toFixed(2)}x`);
      const metaStr = meta.join(' · ');

      const boxW = Math.max(lw + 28, metaStr ? lw + ctx.measureText(metaStr).width + 44 : lw + 28);
      ctx.fillStyle = options.isSelected ? 'rgba(20, 27, 40, 0.92)' : 'rgba(13, 17, 25, 0.82)';
      ctx.strokeStyle = options.isSelected ? (options.badgeColor || '#38bdf8') : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = options.isSelected ? 1.8 : 1;
      ctx.beginPath();
      ctx.roundRect(padX, padY, boxW, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = options.badgeColor || '#38bdf8';
      ctx.beginPath();
      ctx.arc(padX + 12, padY + 14, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f1f5f9';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, padX + 22, padY + 14.5);

      if (metaStr) {
        ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(metaStr, padX + lw + 34, padY + 14.5);
      }
      ctx.restore();
    }

    // Combo counter badge (top right of viewport)
    if (snap.comboCount >= 2) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.font = '900 22px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = '#ff6b3d';
      ctx.fillText(`${snap.comboCount} HIT`, rect.w - 14, 30);
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillText(`적 ${snap.enemyCount}마리`, rect.w - 14, 46);
      ctx.restore();
    }

    ctx.restore();
  }

  App.Render = {
    PHASE_META,
    renderWorldViewport,
  };
})(window.HitFeelLab = window.HitFeelLab || {});
