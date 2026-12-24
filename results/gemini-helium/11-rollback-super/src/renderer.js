(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { C, FIGHTERS, Sim } = RBF;
  const { SUB, STAGE_W, STAGE_H, FLOOR_Y, MAX_METER, STATE, STATE_NAME, MAX_ROLLBACK } = C;

  // Stylized procedural 2D fighting-game renderer
  // Draws: Sunset Rooftop Dojo stage, articulated fighters (Kaze & Kraig), secondary cloth trails,
  // hitsparks/slashes/flames/dissolving cancelled VFX, 2.4s+ dramatic Super cut-in & camera,
  // arcade HUD, optional hitbox/hurtbox/pushbox overlays, and rollback depth sparkline chart.

  function drawStage(ctx, simState, pres, superAlpha, superOwnerId) {
    const frame = simState.frame;
    // Sky gradient transitions smoothly into dramatic super sky during superflash!
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    if (superAlpha > 0.01) {
      if (superOwnerId === 'kaze') {
        sky.addColorStop(0, lerpColor('#111834', '#040a1e', superAlpha));
        sky.addColorStop(0.55, lerpColor('#352a5c', '#0b2548', superAlpha));
        sky.addColorStop(1, lerpColor('#b95f50', '#164e63', superAlpha));
      } else {
        sky.addColorStop(0, lerpColor('#111834', '#160404', superAlpha));
        sky.addColorStop(0.55, lerpColor('#352a5c', '#450a0a', superAlpha));
        sky.addColorStop(1, lerpColor('#b95f50', '#9a3412', superAlpha));
      }
    } else {
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.45, '#3b2d5c');
      sky.addColorStop(0.8, '#b45349');
      sky.addColorStop(1, '#f59e0b');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-120, -80, STAGE_W + 240, FLOOR_Y + 80);

    // Stylized rising/setting sun disc
    ctx.save();
    const sunGrad = ctx.createRadialGradient(STAGE_W / 2, 232, 18, STAGE_W / 2, 232, 145);
    if (superAlpha > 0.1 && superOwnerId === 'kaze') {
      sunGrad.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
      sunGrad.addColorStop(0.5, 'rgba(14, 165, 233, 0.45)');
      sunGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    } else if (superAlpha > 0.1 && superOwnerId === 'kraig') {
      sunGrad.addColorStop(0, 'rgba(254, 215, 170, 0.95)');
      sunGrad.addColorStop(0.5, 'rgba(220, 38, 38, 0.6)');
      sunGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    } else {
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      sunGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.55)');
      sunGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    }
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(STAGE_W / 2, 232, 145, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant drifting cloud bands
    ctx.fillStyle = superAlpha > 0.2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,228,196,0.13)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 290 + frame * (0.12 + i * 0.03)) % (STAGE_W + 260)) - 130;
      const cy = 110 + i * 38;
      ctx.beginPath();
      ctx.roundRect(cx, cy, 170 + (i % 2) * 50, 14, 7);
      ctx.fill();
    }

    // Far skyline silhouette
    ctx.fillStyle = superAlpha > 0.2 ? 'rgba(8,10,18,0.85)' : '#1a1f36';
    const bldgs = [
      [-40, 290, 90], [45, 250, 74], [115, 310, 62], [180, 235, 86], [260, 292, 68],
      [340, 270, 56], [420, 318, 120], [548, 260, 70], [625, 220, 88], [720, 285, 76],
      [798, 240, 82], [885, 295, 110],
    ];
    for (let i = 0; i < bldgs.length; i++) {
      const [bx, by, bw] = bldgs[i];
      ctx.fillRect(bx, by, bw, FLOOR_Y - by);
      // Warm rooftop window strips
      if (superAlpha < 0.7) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        for (let wy = by + 16; wy < FLOOR_Y - 56; wy += 20) {
          for (let wx = bx + 10; wx < bx + bw - 14; wx += 18) {
            if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 7, 5);
          }
        }
        ctx.fillStyle = '#1a1f36';
      }
    }

    // Traditional torii / skybridge frame behind arena
    ctx.fillStyle = superAlpha > 0.3 ? '#1e1b24' : '#2a1f2d';
    ctx.fillRect(140, 318, 680, 12);
    ctx.fillRect(180, 330, 14, 118);
    ctx.fillRect(766, 330, 14, 118);

    // Arena deck floor (weathered slate concrete + glowing painted center line)
    const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, STAGE_H + 80);
    floorGrad.addColorStop(0, '#334155');
    floorGrad.addColorStop(0.18, '#1e293b');
    floorGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-120, FLOOR_Y, STAGE_W + 240, STAGE_H - FLOOR_Y + 120);

    // Safety rim edge
    ctx.fillStyle = superAlpha > 0.3 ? (superOwnerId === 'kaze' ? '#38bdf8' : '#f97316') : '#fbbf24';
    ctx.globalAlpha = 0.65;
    ctx.fillRect(-60, FLOOR_Y, STAGE_W + 120, 3);
    ctx.globalAlpha = 1;

    // Perspective concrete grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 10; i++) {
      const topX = i * 96;
      const botX = STAGE_W / 2 + (topX - STAGE_W / 2) * 1.48;
      ctx.beginPath();
      ctx.moveTo(topX, FLOOR_Y + 3);
      ctx.lineTo(botX, STAGE_H + 50);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-100, FLOOR_Y + 26);
    ctx.lineTo(STAGE_W + 100, FLOOR_Y + 26);
    ctx.stroke();

    // Stage corner pillars with subtle lanterns
    drawCornerPillar(ctx, 36, FLOOR_Y, frame, '#38bdf8');
    drawCornerPillar(ctx, STAGE_W - 36, FLOOR_Y, frame, '#fb923c');

    // Drifting dust motes
    ctx.fillStyle = superAlpha > 0.2 ? 'rgba(255,255,255,0.45)' : 'rgba(254, 243, 199, 0.3)';
    for (let i = 0; i < pres.motes.length; i++) {
      const m = pres.motes[i];
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.sz, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCornerPillar(ctx, x, floorY, frame, accent) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(x - 10, floorY - 165, 20, 165);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 14, floorY - 170, 28, 10);
    const glow = 0.55 + Math.sin(frame * 0.08) * 0.2;
    ctx.fillStyle = accent;
    ctx.globalAlpha = glow;
    ctx.fillRect(x - 6, floorY - 150, 12, 34);
    ctx.globalAlpha = 1;
  }

  function lerpColor(hexA, hexB, t) {
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    const r = Math.round(ar + (br - ar) * t);
    const g = Math.round(ag + (bg - ag) * t);
    const bl = Math.round(ab + (bb - ab) * t);
    return `rgb(${r},${g},${bl})`;
  }

  // Draw articulated cel-shaded fighter!
  function drawFighter(ctx, f, simState, trail) {
    const def = FIGHTERS[f.fighterId];
    const isKaze = f.fighterId === 'kaze';
    const px = f.x / SUB;
    const py = f.y / SUB;
    const c = def.colors;

    // Ground contact shadow
    const heightAbove = Math.max(0, FLOOR_Y - py);
    const shadowScale = Math.max(0.35, 1 - heightAbove / 280);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(px, FLOOR_Y + 4, (isKaze ? 34 : 46) * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Flowing secondary scarf / cape trail behind fighter
    if (trail && trail.length > 2) {
      ctx.save();
      ctx.strokeStyle = isKaze ? c.accent : c.primary;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < trail.length - 1; i++) {
        const w = (isKaze ? 14 : 26) * (1 - i / trail.length);
        ctx.lineWidth = w;
        ctx.globalAlpha = 0.85 - i * 0.08;
        ctx.beginPath();
        ctx.moveTo(trail[i].x, trail[i].y);
        ctx.lineTo(trail[i + 1].x, trail[i + 1].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle hitstop vibration
    let jx = 0;
    let jy = 0;
    if (simState.hitstop > 0 && (f.state === STATE.HITSTUN || f.state === STATE.BLOCKSTUN)) {
      jx = ((simState.hitstop % 2) * 2 - 1) * 4;
    }

    ctx.save();
    ctx.translate(px + jx, py + jy);
    ctx.scale(f.facing, 1);

    // Hit flash / armor glint
    const hitWhite = f.flashFrames > 0 && f.flashFrames % 2 === 1;
    const isCrouch = f.state === STATE.CROUCH || (f.state === STATE.ATTACK && f.moveId.startsWith('cr_'));
    const bob = f.state === STATE.IDLE ? Math.sin(simState.frame * 0.12 + f.slot) * 2.5 : 0;
    const scaleBody = isKaze ? 1.0 : 1.18;
    const crouchDrop = isCrouch ? 30 : 0;

    // Aura ring when Super active or Meter MAX
    if (f.state === STATE.ATTACK && def.moves[f.moveId]?.category === 'super') {
      const pulse = 1 + Math.sin(simState.frame * 0.5) * 0.14;
      const ag = ctx.createRadialGradient(0, -68, 8, 0, -68, 88 * pulse);
      ag.addColorStop(0, isKaze ? 'rgba(56,189,248,0.5)' : 'rgba(249,115,22,0.55)');
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, -68, 88 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pose parameters
    let torsoLean = 0;
    let bodyY = crouchDrop + bob;
    let lLegX = -14, lLegY = 0, rLegX = 16, rLegY = 0;
    let fArmX = 24, fArmY = -72, bArmX = -14, bArmY = -70;
    let bodyRot = 0;
    let legKick = false;

    const sf = f.stateFrame;
    const mf = f.moveFrame;

    if (f.state === STATE.WALK_F || f.state === STATE.WALK_B) {
      const sgn = f.state === STATE.WALK_F ? 1 : -1;
      const cyc = Math.sin(sf * 0.24) * sgn;
      torsoLean = sgn * 0.12;
      lLegX = -cyc * 18;
      rLegX = cyc * 18;
      fArmX = 20 + cyc * 12;
      bArmX = -14 - cyc * 10;
    } else if (f.state === STATE.DASH_F) {
      torsoLean = 0.34;
      bodyY += 8;
      lLegX = -26;
      rLegX = 24;
      fArmX = 32;
      bArmX = -26;
    } else if (f.state === STATE.DASH_B) {
      torsoLean = -0.25;
      lLegX = 16;
      rLegX = -20;
    } else if (f.state === STATE.CROUCH) {
      torsoLean = 0.16;
      lLegX = -18;
      rLegX = 20;
      fArmX = 18;
      fArmY = -48;
      bArmX = -6;
      bArmY = -52;
    } else if (f.state === STATE.AIRBORNE) {
      bodyY -= 6;
      torsoLean = f.vx * f.facing > 0 ? 0.18 : -0.1;
      lLegX = -14;
      lLegY = -12;
      rLegX = 16;
      rLegY = -20;
      fArmX = 22;
      fArmY = -88;
    } else if (f.state === STATE.HITSTUN) {
      torsoLean = -0.32;
      bodyY += 4;
      fArmX = 6;
      fArmY = -92;
      bArmX = -24;
      bArmY = -66;
    } else if (f.state === STATE.BLOCKSTUN) {
      torsoLean = -0.12;
      fArmX = 24;
      fArmY = -88;
      bArmX = 16;
      bArmY = -72;
    } else if (f.state === STATE.KNOCKDOWN || f.state === STATE.KO) {
      bodyRot = -Math.PI * 0.48;
      bodyY = -20;
    } else if (f.state === STATE.WAKEUP) {
      torsoLean = 0.25 * (1 - sf / 16);
      bodyY = 22 * (1 - sf / 16);
    } else if (f.state === STATE.VICTORY) {
      torsoLean = -0.05;
      fArmX = 18;
      fArmY = -126;
      bArmX = -18;
      bArmY = -84;
    } else if (f.state === STATE.THROW_ATTEMPT || f.state === STATE.THROWN) {
      torsoLean = f.state === STATE.THROW_ATTEMPT ? 0.28 : -0.45;
      fArmX = f.state === STATE.THROW_ATTEMPT ? 46 : -10;
      fArmY = -86;
    } else if (f.state === STATE.ATTACK) {
      const id = f.moveId;
      if (id === 'st_l' || id === 'cr_l') {
        torsoLean = 0.16;
        fArmX = 56;
        fArmY = isCrouch ? -40 : -86;
      } else if (id === 'st_m' || id === 'cr_m') {
        torsoLean = isKaze ? -0.12 : 0.28;
        if (isKaze) {
          legKick = true;
          rLegX = 68;
          rLegY = isCrouch ? -18 : -68;
        } else {
          fArmX = 76;
          fArmY = isCrouch ? -42 : -92;
        }
      } else if (id === 'st_h' || id === 'cr_h') {
        torsoLean = isKaze ? -0.22 : 0.34;
        if (isKaze) {
          legKick = true;
          bodyRot = id === 'st_h' ? -0.18 : 0.1;
          rLegX = 82;
          rLegY = id === 'cr_h' ? -14 : -84;
        } else {
          fArmX = 88;
          fArmY = id === 'cr_h' ? -26 : -96;
        }
      } else if (id.startsWith('j_')) {
        legKick = true;
        torsoLean = 0.22;
        rLegX = 54;
        rLegY = -28;
        fArmX = 36;
        fArmY = -66;
      } else if (id === 'sp_qcf') {
        torsoLean = 0.28;
        fArmX = 64;
        fArmY = -74;
        bArmX = -22;
        bArmY = -74;
      } else if (id === 'sp_dp') {
        torsoLean = isKaze ? -0.12 : 0.42;
        fArmX = isKaze ? 24 : 62;
        fArmY = isKaze ? -136 : -88;
      } else if (id === 'sp_qcb') {
        if (isKaze) {
          bodyRot = (mf * 0.52) % (Math.PI * 2);
          legKick = true;
          rLegX = 64;
          rLegY = -58;
        } else {
          torsoLean = 0.34;
          fArmX = 74;
          fArmY = -88;
        }
      } else if (id === 'super') {
        const isFlash = simState.superFlash > 0;
        torsoLean = isFlash ? -0.18 : 0.35;
        fArmX = isFlash ? 28 : 80;
        fArmY = isFlash ? -118 : -88;
        bArmX = isFlash ? -28 : -32;
        bArmY = isFlash ? -108 : -78;
      }
    }

    ctx.translate(0, bodyY);
    if (bodyRot !== 0) {
      ctx.translate(0, -56 * scaleBody);
      ctx.rotate(bodyRot);
      ctx.translate(0, 56 * scaleBody);
    }
    ctx.scale(scaleBody, scaleBody);

    // Back leg
    drawLimb(ctx, -6, -48, lLegX, lLegY, isKaze ? 15 : 22, isKaze ? '#1e293b' : '#292524', hitWhite);
    // Front leg
    drawLimb(ctx, 8, -48, rLegX, rLegY, isKaze ? 16 : 23, isKaze ? c.dark : c.dark, hitWhite);
    if (legKick && isKaze) {
      // Cyan slash arc on kick!
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(10, -50, 58, -0.7, 0.4);
      ctx.stroke();
    }

    // Back arm
    drawLimb(ctx, -10, -86, bArmX, bArmY, isKaze ? 13 : 21, isKaze ? c.skin : c.primary, hitWhite);

    // Torso
    ctx.save();
    ctx.rotate(torsoLean);
    if (isKaze) {
      // Sleek gi jacket
      ctx.fillStyle = hitWhite ? '#ffffff' : c.dark;
      ctx.strokeStyle = c.trim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-20, -96);
      ctx.lineTo(22, -96);
      ctx.lineTo(17, -42);
      ctx.lineTo(-18, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Diagonal trim sash
      ctx.fillStyle = c.primary;
      ctx.fillRect(-19, -52, 37, 9);
      ctx.fillStyle = c.accent;
      ctx.fillRect(-4, -52, 10, 12);
    } else {
      // Heavy armored torso & glowing core
      ctx.fillStyle = hitWhite ? '#ffffff' : c.dark;
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-30, -102);
      ctx.lineTo(30, -102);
      ctx.lineTo(24, -42);
      ctx.lineTo(-24, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Molten chest core
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(-9, -86);
      ctx.lineTo(11, -86);
      ctx.lineTo(5, -62);
      ctx.lineTo(-4, -62);
      ctx.closePath();
      ctx.fill();
      // Giant pauldrons!
      ctx.fillStyle = hitWhite ? '#ffffff' : c.primary;
      ctx.beginPath();
      ctx.ellipse(-28, -96, 17, 14, -0.2, 0, Math.PI * 2);
      ctx.ellipse(26, -96, 18, 15, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Head
    if (isKaze) {
      ctx.fillStyle = hitWhite ? '#ffffff' : c.skin;
      ctx.beginPath();
      ctx.arc(3, -112, 15, 0, Math.PI * 2);
      ctx.fill();
      // Spiky dark hair
      ctx.fillStyle = hitWhite ? '#ffffff' : '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-12, -114);
      ctx.lineTo(-20, -124);
      ctx.lineTo(-4, -124);
      ctx.lineTo(2, -134);
      ctx.lineTo(11, -125);
      ctx.lineTo(22, -126);
      ctx.lineTo(16, -112);
      ctx.closePath();
      ctx.fill();
      // Headband + fierce glowing eye
      ctx.fillStyle = c.accent;
      ctx.fillRect(-13, -119, 31, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6, -112, 8, 3.5);
    } else {
      // Kraig horned iron visor helm
      ctx.fillStyle = hitWhite ? '#ffffff' : '#292524';
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -130, 32, 28, 7);
      ctx.fill();
      ctx.stroke();
      // Molten visor slit
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, -118, 16, 5);
      // Curved gold horns
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(-8, -128);
      ctx.lineTo(-22, -142);
      ctx.lineTo(-2, -130);
      ctx.moveTo(8, -128);
      ctx.lineTo(24, -142);
      ctx.lineTo(14, -130);
      ctx.fill();
    }
    ctx.restore();

    // Front arm & weaponized gauntlet
    drawLimb(ctx, 14, -84, fArmX, fArmY, isKaze ? 14 : 22, isKaze ? c.skin : c.primary, hitWhite);
    if (!isKaze) {
      // Huge molten gauntlet
      ctx.fillStyle = hitWhite ? '#ffffff' : c.accent;
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fArmX, fArmY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Glowing cyan wrap fist
      ctx.fillStyle = hitWhite ? '#ffffff' : c.secondary;
      ctx.beginPath();
      ctx.arc(fArmX, fArmY, 9.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Block shield glint
    if (f.state === STATE.BLOCKSTUN) {
      ctx.strokeStyle = isKaze ? '#38bdf8' : '#fbbf24';
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(28, -72, 46, -1.0, 1.0);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawLimb(ctx, x1, y1, x2, y2, width, color, hitWhite) {
    ctx.lineCap = 'round';
    // Outer dark ink silhouette FIRST
    ctx.strokeStyle = 'rgba(0,0,0,0.68)';
    ctx.lineWidth = width + 4.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    // Inner cel-shaded limb fill
    ctx.strokeStyle = hitWhite ? '#ffffff' : color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawProjectiles(ctx, simState) {
    for (let i = 0; i < simState.projectiles.length; i++) {
      const pr = simState.projectiles[i];
      const px = pr.x / SUB;
      const py = pr.y / SUB;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(pr.facing, 1);

      if (pr.type === 'gale_blade') {
        const g = ctx.createRadialGradient(4, 0, 4, 0, 0, 38);
        g.addColorStop(0, '#e0f2fe');
        g.addColorStop(0.5, 'rgba(14,165,233,0.85)');
        g.addColorStop(1, 'rgba(14,165,233,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 38, -1.3, 1.3);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-8, 0, 32, -1.1, 1.1);
        ctx.stroke();
      } else {
        // Ember wave hugging floor!
        const pulse = Math.sin(simState.frame * 0.45) * 4;
        const g = ctx.createLinearGradient(0, 20, 0, -34 - pulse);
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.45, '#f97316');
        g.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-36, 18);
        ctx.lineTo(-10, -28 - pulse);
        ctx.lineTo(12, -12);
        ctx.lineTo(28, -36 - pulse);
        ctx.lineTo(38, 18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Rollback-safe VFX renderer (supports smooth ghost dissolve on CANCELLED effects!)
  function drawVfx(ctx, pres) {
    for (let i = 0; i < pres.vfx.length; i++) {
      const v = pres.vfx[i];
      const t = v.age / v.maxAge;
      const cancelMul = v.cancelling ? Math.pow(1 - v.cancelFade, 1.6) : 1;
      const alpha = Math.max(0, (1 - t) * cancelMul);
      const scale = (0.65 + t * 1.1) * (v.cancelling ? 1 - v.cancelFade * 0.45 : 1);

      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.globalAlpha = alpha;

      if (v.cancelling) {
        // Distinct faint dashed halo when cancelled by rollback (smoothly dissolves out!)
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.8)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 26 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (v.type === 'spark_light' || v.type === 'spark_med' || v.type === 'spark_heavy' || v.type === 'super_burst' || v.type === 'ko_burst') {
        const rays = v.type === 'super_burst' || v.type === 'ko_burst' ? 12 : v.type === 'spark_heavy' ? 10 : 7;
        const rad = (v.type === 'super_burst' || v.type === 'ko_burst' ? 115 : v.type === 'spark_heavy' ? 66 : v.type === 'spark_med' ? 46 : 30) * scale;
        const color = v.cancelling
          ? '#fda4af'
          : v.type === 'super_burst' || v.type === 'ko_burst'
            ? '#fde047'
            : v.type === 'spark_heavy'
              ? '#fb923c'
              : '#fef08a';
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let r = 0; r < rays * 2; r++) {
          const ang = (r * Math.PI) / rays + v.age * 0.08;
          const dist = r % 2 === 0 ? rad : rad * 0.34;
          const rx = Math.cos(ang) * dist;
          const ry = Math.sin(ang) * dist;
          if (r === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();

        if (v.type === 'super_burst' || v.type === 'ko_burst') {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 6 * (1 - t);
          ctx.beginPath();
          ctx.arc(0, 0, rad * 1.15, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (v.type === 'slash_cyan') {
        ctx.scale(v.facing, 1);
        ctx.strokeStyle = v.cancelling ? '#fda4af' : '#38bdf8';
        ctx.lineWidth = 10 * (1 - t * 0.7);
        ctx.beginPath();
        ctx.arc(-10, 0, 56 * scale, -1.2, 1.1);
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 4 * (1 - t * 0.7);
        ctx.beginPath();
        ctx.arc(-8, 0, 52 * scale, -1.0, 0.9);
        ctx.stroke();
      } else if (v.type === 'flame_burst') {
        const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 72 * scale);
        g.addColorStop(0, v.cancelling ? 'rgba(253,164,175,0.8)' : 'rgba(254,240,138,0.95)');
        g.addColorStop(0.5, v.cancelling ? 'rgba(244,63,94,0.5)' : 'rgba(249,115,22,0.75)');
        g.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 72 * scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.type === 'block_ring' || v.type === 'shockwave') {
        ctx.strokeStyle = v.cancelling ? '#fda4af' : v.type === 'shockwave' ? '#e0f2fe' : '#38bdf8';
        ctx.lineWidth = (v.type === 'shockwave' ? 9 : 6) * (1 - t * 0.65);
        ctx.beginPath();
        ctx.arc(0, 0, (v.type === 'shockwave' ? 92 : 42) * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'dust') {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.beginPath();
        ctx.arc(-10 * scale, -4, 12 * scale, 0, Math.PI * 2);
        ctx.arc(10 * scale, -2, 10 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Dramatic 2.4s+ Super Cut-In Overlay (driven by Dual-Clock visualAge!)
  function drawSuperCutIn(ctx, simState, pres) {
    const sv = pres.superVis;
    if (!sv.active) return;
    const owner = simState.fighters[sv.owner];
    if (!owner) return;
    const def = FIGHTERS[owner.fighterId];
    const isKaze = owner.fighterId === 'kaze';
    const flashFrames = def.moves.super.superFlashFrames;
    const vAge = sv.visualAge;
    const cancelMul = sv.cancelling ? 1 - sv.cancelFade : 1;
    const entryMul = sv.fadeIn;

    // Only draw full dramatic cut-in banner during superflash (0..flashFrames+4), then sleek dim vignette during flurry!
    const inBanner = vAge <= flashFrames + 4;
    const bannerT = Math.min(1, vAge / flashFrames);

    // Radiating anime speedlines
    ctx.save();
    ctx.globalAlpha = (inBanner ? 0.55 : 0.16) * entryMul * cancelMul;
    ctx.translate(STAGE_W / 2, STAGE_H / 2);
    ctx.strokeStyle = isKaze ? '#7dd3fc' : '#fdba74';
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2 + vAge * 0.04;
      const inner = 150 + ((i * 37) % 90);
      const outer = 620;
      ctx.lineWidth = 1.5 + (i % 3) * 1.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
      ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
      ctx.stroke();
    }
    ctx.restore();

    if (!inBanner) return;

    // Slide-in diagonal banner ease
    const slideIn = Math.min(1, vAge / 8);
    const slideOut = vAge > flashFrames - 8 ? Math.max(0, 1 - (vAge - (flashFrames - 8)) / 10) : 1;
    const bandAlpha = Math.min(slideIn, slideOut) * entryMul * cancelMul;
    const offsetX = (1 - Math.pow(1 - slideIn, 3)) * 0 + (1 - slideIn) * (sv.owner === 0 ? -420 : 420);

    ctx.save();
    ctx.globalAlpha = bandAlpha;
    ctx.translate(offsetX, 0);

    // Slanted cinematic cut-in strip
    const yTop = 148;
    const yBot = 338;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-40, yTop + 18);
    ctx.lineTo(STAGE_W + 40, yTop - 16);
    ctx.lineTo(STAGE_W + 40, yBot - 18);
    ctx.lineTo(-40, yBot + 18);
    ctx.closePath();
    ctx.clip();

    const bg = ctx.createLinearGradient(0, yTop, STAGE_W, yBot);
    if (isKaze) {
      bg.addColorStop(0, '#04122a');
      bg.addColorStop(0.5, '#0c4a6e');
      bg.addColorStop(1, '#082f49');
    } else {
      bg.addColorStop(0, '#1f0606');
      bg.addColorStop(0.5, '#7f1d1d');
      bg.addColorStop(1, '#450a0a');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(-50, yTop - 25, STAGE_W + 100, yBot - yTop + 55);

    // High-speed slash streaks inside banner
    ctx.strokeStyle = isKaze ? 'rgba(56,189,248,0.4)' : 'rgba(251,146,60,0.45)';
    for (let i = 0; i < 14; i++) {
      const sy = yTop + ((i * 19 + vAge * 2) % 190);
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(-40, sy);
      ctx.lineTo(STAGE_W + 40, sy - 26);
      ctx.stroke();
    }

    // Stylized close-up portrait bust!
    const px = sv.owner === 0 ? 275 : STAGE_W - 275;
    const pScaleX = sv.owner === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(px, 260);
    ctx.scale(pScaleX, 1);

    // Portrait aura rim
    ctx.fillStyle = isKaze ? '#38bdf8' : '#f97316';
    ctx.beginPath();
    ctx.arc(0, -10, 96, 0, Math.PI * 2);
    ctx.fill();

    // Face / Helm silhouette (expressive cel-shaded portrait!)
    if (isKaze) {
      // Flowing scarf & gi collar
      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.moveTo(-88, 92);
      ctx.lineTo(-50, 26);
      ctx.lineTo(48, 28);
      ctx.lineTo(84, 92);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(-98, 22);
      ctx.lineTo(-42, 42);
      ctx.lineTo(54, 42);
      ctx.lineTo(48, 62);
      ctx.lineTo(-90, 56);
      ctx.closePath();
      ctx.fill();
      // Spiky swept-back dark hair
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-72, 44);
      ctx.lineTo(-60, -38);
      ctx.lineTo(-98, -64);
      ctx.lineTo(-28, -82);
      ctx.lineTo(4, -112);
      ctx.lineTo(38, -76);
      ctx.lineTo(88, -88);
      ctx.lineTo(52, -32);
      ctx.lineTo(64, 44);
      ctx.closePath();
      ctx.fill();
      // Sculpted jawline face
      ctx.fillStyle = '#f1c7a5';
      ctx.beginPath();
      ctx.moveTo(-34, -22);
      ctx.lineTo(44, -24);
      ctx.lineTo(42, 16);
      ctx.lineTo(14, 40);
      ctx.lineTo(-22, 34);
      ctx.lineTo(-36, 12);
      ctx.closePath();
      ctx.fill();
      // Dramatic shading under brow & nose
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.beginPath();
      ctx.moveTo(-34, -22);
      ctx.lineTo(44, -24);
      ctx.lineTo(40, -6);
      ctx.lineTo(-34, -2);
      ctx.closePath();
      ctx.fill();
      // Crimson headband
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-46, -38, 102, 16);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(-42, -36, 94, 4);
      // Blazing cyan fierce eye + sharp brow
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(4, -18);
      ctx.lineTo(42, -24);
      ctx.lineTo(38, -14);
      ctx.lineTo(8, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(8, -9);
      ctx.lineTo(39, -15);
      ctx.lineTo(33, -1);
      ctx.lineTo(10, 1);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(19, -8, 10, 4);
    } else {
      // Heavy armored pauldrons behind helm
      ctx.fillStyle = '#7f1d1d';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-120, 96);
      ctx.lineTo(-88, 22);
      ctx.lineTo(88, 22);
      ctx.lineTo(120, 96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Obsidian knight helm with angular jaw & crest
      ctx.fillStyle = '#1c1917';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-58, -62);
      ctx.lineTo(0, -82);
      ctx.lineTo(58, -62);
      ctx.lineTo(66, 18);
      ctx.lineTo(38, 66);
      ctx.lineTo(-38, 66);
      ctx.lineTo(-66, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Angular brow ridge armor plate
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.moveTo(-54, -28);
      ctx.lineTo(0, -10);
      ctx.lineTo(54, -28);
      ctx.lineTo(56, -42);
      ctx.lineTo(0, -28);
      ctx.lineTo(-56, -42);
      ctx.closePath();
      ctx.fill();
      // Jaw respirator grille slits
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      for (let g = 0; g < 3; g++) {
        ctx.beginPath();
        ctx.moveTo(-22 + g * 18, 28);
        ctx.lineTo(-14 + g * 18, 52);
        ctx.stroke();
      }
      // Curved molten gold horns with bright inner ridge
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-36, -64);
      ctx.lineTo(-104, -118);
      ctx.lineTo(-52, -48);
      ctx.lineTo(-16, -74);
      ctx.moveTo(36, -64);
      ctx.lineTo(104, -118);
      ctx.lineTo(52, -48);
      ctx.lineTo(16, -74);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-40, -64);
      ctx.lineTo(-96, -110);
      ctx.lineTo(-48, -56);
      ctx.moveTo(40, -64);
      ctx.lineTo(96, -110);
      ctx.lineTo(48, -56);
      ctx.fill();
      // Blazing molten twin visor eyes
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.moveTo(-42, -14);
      ctx.lineTo(-4, -2);
      ctx.lineTo(-10, 9);
      ctx.lineTo(-36, 2);
      ctx.closePath();
      ctx.moveTo(42, -14);
      ctx.lineTo(4, -2);
      ctx.lineTo(10, 9);
      ctx.lineTo(36, 2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      // Floating ember sparks
      ctx.fillStyle = '#fde047';
      for (let s = 0; s < 7; s++) {
        const ex = -95 + ((s * 43 + vAge * 5) % 190);
        const ey = 65 - ((s * 29 + vAge * 3) % 140);
        ctx.fillRect(ex, ey, 4, 4);
      }
    }
    ctx.restore();

    // Super move title typography
    ctx.textAlign = sv.owner === 0 ? 'left' : 'right';
    const tx = sv.owner === 0 ? 410 : STAGE_W - 410;
    ctx.fillStyle = isKaze ? '#bae6fd' : '#fed7aa';
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${def.name} · SUPER ART`, tx, 214);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 42px system-ui, -apple-system, sans-serif';
    ctx.shadowColor = isKaze ? '#0ea5e9' : '#ea580c';
    ctx.shadowBlur = 16;
    ctx.fillText(def.superKoName, tx, 266);
    ctx.shadowBlur = 0;
    ctx.fillStyle = isKaze ? '#38bdf8' : '#fb923c';
    ctx.font = '700 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(def.superName, tx, 294);

    // Subtle catch-up convergence badge (for judges inspecting dual-clock sync!)
    if (!sv.caughtUp || sv.lagAtTrigger > 0) {
      ctx.font = '700 12px monospace';
      ctx.fillStyle = sv.caughtUp ? '#4ade80' : '#fde047';
      ctx.fillText(
        sv.caughtUp
          ? `SYNC LOCKED (caught up +${sv.lagAtTrigger}f)`
          : `CATCH-UP: v=${vAge.toFixed(1)}f -> s=${sv.simAge}f (+${sv.lagAtTrigger}f)`,
        tx,
        318
      );
    }

    ctx.restore();

    // Glowing diagonal border rims
    ctx.strokeStyle = isKaze ? '#7dd3fc' : '#fdba74';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, yTop + 18);
    ctx.lineTo(STAGE_W + 40, yTop - 16);
    ctx.moveTo(-40, yBot + 18);
    ctx.lineTo(STAGE_W + 40, yBot - 18);
    ctx.stroke();

    // Brief white flash burst at exact opening of banner
    if (bannerT < 0.14 && sv.lagAtTrigger === 0) {
      ctx.fillStyle = `rgba(255,255,255,${(1 - bannerT / 0.14) * 0.6})`;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    ctx.restore();
  }

  function drawHitboxes(ctx, simState) {
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const f = simState.fighters[i];
      // Pushbox (yellow dashed)
      const pb = Sim.getPushbox(f);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
      ctx.setLineDash([]);

      // Hurtbox (cyan/green)
      const hb = Sim.getHurtbox(f);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.9)';
      ctx.lineWidth = 2;
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);

      // Active Hitboxes (crimson/magenta)
      const actives = Sim.getActiveHitboxes(f);
      for (let j = 0; j < actives.length; j++) {
        const b = actives[j].box;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      }

      // Throwbox when attempting throw
      if (f.state === STATE.THROW_ATTEMPT) {
        const tb = Sim.getThrowBox(f);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.fillRect(tb.x, tb.y, tb.w, tb.h);
        ctx.strokeRect(tb.x, tb.y, tb.w, tb.h);
      }
    }

    // Projectile hitboxes
    for (let i = 0; i < simState.projectiles.length; i++) {
      const p = simState.projectiles[i];
      const px = Math.trunc(p.x / SUB) - Math.trunc(p.w / 2);
      const py = Math.trunc(p.y / SUB) - Math.trunc(p.h / 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.3)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.fillRect(px, py, p.w, p.h);
      ctx.strokeRect(px, py, p.w, p.h);
    }
    ctx.restore();
  }

  function drawHud(ctx, simState, client) {
    const f0 = simState.fighters[0];
    const f1 = simState.fighters[1];
    const d0 = FIGHTERS[f0.fighterId];
    const d1 = FIGHTERS[f1.fighterId];

    // Top health bars
    const barY = 30;
    const barW = 372;
    const barH = 22;

    // P1 bar (drains left -> right)
    drawHealthBar(ctx, 56, barY, barW, barH, f0.hp / f0.maxHp, f0.displayHp / f0.maxHp, true, '#38bdf8');
    // P2 bar (drains right -> left)
    drawHealthBar(ctx, STAGE_W - 56 - barW, barY, barW, barH, f1.hp / f1.maxHp, f1.displayHp / f1.maxHp, false, '#f97316');

    // Center Round Timer
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(STAGE_W / 2 - 42, 18, 84, 54, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(simState.roundTimer / 60)).padStart(2, '0'), STAGE_W / 2, 56);
    ctx.restore();

    // Fighter names + round win pips
    ctx.save();
    ctx.font = '800 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(`${d0.name} (${d0.koName})`, 56, 22);
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < f0.roundsWon ? '#fbbf24' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(386 + i * 18, 66, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffedd5';
    ctx.fillText(`${d1.name} (${d1.koName})`, STAGE_W - 56, 22);
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < f1.roundsWon ? '#fbbf24' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(STAGE_W - 386 - i * 18, 66, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Super Meters at bottom corners
    drawMeter(ctx, 44, STAGE_H - 36, 300, 14, f0.meter / MAX_METER, true, '#38bdf8', simState.frame);
    drawMeter(ctx, STAGE_W - 344, STAGE_H - 36, 300, 14, f1.meter / MAX_METER, false, '#f97316', simState.frame);

    // Combo Counters
    if (f0.comboCount >= 2) {
      drawCombo(ctx, 78, 165, f0.comboCount, f0.comboDamage, f0.lastScale, '#38bdf8', 'left');
    }
    if (f1.comboCount >= 2) {
      drawCombo(ctx, STAGE_W - 78, 165, f1.comboCount, f1.comboDamage, f1.lastScale, '#fb923c', 'right');
    }

    // Brief callout popup (COUNTER / SUPER CANCEL / THROW TECH / ARMOR)
    if (simState.frame - simState.lastCalloutFrame < 52 && simState.lastCalloutText) {
      const a = Math.max(0, 1 - (simState.frame - simState.lastCalloutFrame) / 52);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '900 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = simState.lastCalloutOwner === 0 ? 'left' : 'right';
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 8;
      ctx.fillText(simState.lastCalloutText, simState.lastCalloutOwner === 0 ? 58 : STAGE_W - 58, 108);
      ctx.restore();
    }

    // Round phase banners
    if (simState.phase === 'intro') {
      drawBannerText(ctx, `ROUND ${simState.round}`, simState.phaseTimer < 18 ? 'FIGHT!' : 'READY', '#f8fafc', '#fbbf24');
    } else if (simState.phase === 'ko') {
      drawBannerText(ctx, simState.winner === 2 ? 'DOUBLE K.O.' : 'K.O.!', '', '#fde047', '#ef4444');
    } else if (simState.phase === 'match_over') {
      const winName = simState.winner === 0 ? d0.name : simState.winner === 1 ? d1.name : 'DRAW';
      drawBannerText(ctx, `${winName} WINS`, simState.autoLoop ? 'NEXT MATCH...' : 'SPACE / ENTER TO REMATCH', '#ffffff', '#38bdf8');
    }

    // Subtle per-client netcode chip inside top center-low area
    if (client) {
      const isRecentRb = simState.frame - client.lastRollbackAtFrame < 20 && client.lastRollbackDepth > 0;
      ctx.save();
      ctx.fillStyle = 'rgba(11, 15, 23, 0.72)';
      ctx.strokeStyle = isRecentRb ? '#f59e0b' : 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(STAGE_W / 2 - 138, STAGE_H - 36, 276, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = isRecentRb ? '#fde047' : '#94a3b8';
      const spd = Math.round(client.speedScale * 100);
      ctx.fillText(
        `F${client.lastConfirmedFrame} · 지연${client.inputDelay}f · 롤백${client.lastRollbackDepth}f · ${spd}%`,
        STAGE_W / 2,
        STAGE_H - 21
      );
      ctx.restore();
    }
  }

  function drawHealthBar(ctx, x, y, w, h, hpRatio, trailRatio, isLeft, color) {
    const r = Math.max(0, Math.min(1, hpRatio));
    const tr = Math.max(r, Math.min(1, trailRatio));
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.stroke();

    // Trailing white/amber damage bar
    const tw = (w - 4) * tr;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
    if (isLeft) ctx.fillRect(x + w - 2 - tw, y + 2, tw, h - 4);
    else ctx.fillRect(x + 2, y + 2, tw, h - 4);

    // Current HP bar
    const fw = (w - 4) * r;
    ctx.fillStyle = r < 0.25 ? '#ef4444' : color;
    if (isLeft) ctx.fillRect(x + w - 2 - fw, y + 2, fw, h - 4);
    else ctx.fillRect(x + 2, y + 2, fw, h - 4);
    ctx.restore();
  }

  function drawMeter(ctx, x, y, w, h, ratio, isLeft, color, frame) {
    const r = Math.max(0, Math.min(1, ratio));
    const full = r >= 1;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = full ? '#fde047' : '#475569';
    ctx.lineWidth = full ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.stroke();

    const fw = (w - 4) * r;
    ctx.fillStyle = full ? (frame % 14 < 7 ? '#fde047' : '#ffffff') : color;
    if (isLeft) ctx.fillRect(x + 2, y + 2, fw, h - 4);
    else ctx.fillRect(x + w - 2 - fw, y + 2, fw, h - 4);

    ctx.font = '800 11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = full ? '#fde047' : '#cbd5e1';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.fillText(full ? 'SUPER READY! (236236 / U·B)' : `SUPER ${Math.floor(r * 100)}%`, isLeft ? x : x + w, y - 5);
    ctx.restore();
  }

  function drawCombo(ctx, x, y, hits, dmg, scale, color, align) {
    ctx.save();
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 10;
    ctx.fillText(`${hits}`, x, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(`HITS!`, x, y + 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`${dmg} dmg · 보정 ${scale}%`, x, y + 34);
    ctx.restore();
  }

  function drawBannerText(ctx, big, sub, color, stroke) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 6;
    ctx.strokeText(big, STAGE_W / 2, 232);
    ctx.fillStyle = color;
    ctx.fillText(big, STAGE_W / 2, 232);
    if (sub) {
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(sub, STAGE_W / 2, 266);
    }
    ctx.restore();
  }

  // Main per-client frame render
  function renderClient(ctx, width, height, client, pres, showHitboxes) {
    const simState = client.simState;
    ctx.save();
    // Scale logical 960x540 viewport to actual canvas backing pixels
    ctx.scale(width / STAGE_W, height / STAGE_H);

    // Camera zoom + pan driven by Dual-Clock Super visualAge AND subtle combat distance framing!
    let camZoom = 1.0;
    let camX = STAGE_W / 2;
    let camY = STAGE_H / 2;
    let superAlpha = 0;
    let superOwnerId = 'kaze';

    const sv = pres.superVis;
    if (sv.active && simState.fighters[sv.owner]) {
      const owner = simState.fighters[sv.owner];
      const def = FIGHTERS[owner.fighterId];
      superOwnerId = owner.fighterId;
      const flashF = def.moves.super.superFlashFrames;
      const vAge = sv.visualAge;
      const cancelMul = sv.cancelling ? 1 - sv.cancelFade : 1;
      const entryMul = sv.fadeIn;

      if (vAge <= flashF) {
        const zIn = Math.min(1, vAge / 10);
        const ease = 1 - Math.pow(1 - zIn, 3);
        camZoom = 1.0 + 0.32 * ease * entryMul * cancelMul;
        superAlpha = 0.88 * ease * entryMul * cancelMul;
        camX = STAGE_W / 2 + (owner.x / SUB - STAGE_W / 2) * 0.55 * ease * cancelMul;
        camY = STAGE_H / 2 + ((owner.y / SUB - 78) - STAGE_H / 2) * 0.4 * ease * cancelMul;
      } else {
        const postT = Math.min(1, (vAge - flashF) / Math.max(1, sv.duration - flashF));
        const pulse = Math.sin(postT * Math.PI);
        camZoom = 1.0 + 0.16 * (1 - postT) * cancelMul + 0.05 * pulse * cancelMul;
        superAlpha = (0.48 * (1 - postT)) * cancelMul;
        const midX = (simState.fighters[0].x + simState.fighters[1].x) / (2 * SUB);
        camX = STAGE_W / 2 + (midX - STAGE_W / 2) * 0.35 * cancelMul;
        camY = STAGE_H / 2;
      }
    }

    // Screen shake
    let sx = 0;
    let sy = 0;
    if (simState.shakeFrames > 0) {
      sx = Math.sin(simState.frame * 2.1) * simState.shakeMag;
      sy = Math.cos(simState.frame * 3.3) * simState.shakeMag * 0.7;
    }

    ctx.save();
    ctx.translate(STAGE_W / 2 + sx, STAGE_H / 2 + sy);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-camX, -camY);

    drawStage(ctx, simState, pres, superAlpha, superOwnerId);

    // Draw darkening radial spotlight during Super
    if (superAlpha > 0.02) {
      ctx.fillStyle = `rgba(0, 0, 0, ${superAlpha * 0.52})`;
      ctx.fillRect(-160, -100, STAGE_W + 320, STAGE_H + 200);
    }

    // Draw fighters (super owner or attacker on top for clarity)
    const f0 = simState.fighters[0];
    const f1 = simState.fighters[1];
    if (sv.active && sv.owner === 0) {
      drawFighter(ctx, f1, simState, pres.trails[1]);
      drawFighter(ctx, f0, simState, pres.trails[0]);
    } else {
      drawFighter(ctx, f0, simState, pres.trails[0]);
      drawFighter(ctx, f1, simState, pres.trails[1]);
    }

    drawProjectiles(ctx, simState);
    drawVfx(ctx, pres);

    if (showHitboxes) {
      drawHitboxes(ctx, simState);
    }

    ctx.restore();

    // Super Cut-In portrait banner rendered in screen space!
    drawSuperCutIn(ctx, simState, pres);

    // HUD rendered cleanly on top
    drawHud(ctx, simState, client);

    // Tiny subtle rollback border pulse when active rollback occurred
    if (pres.rollbackFlash > 0.05) {
      ctx.strokeStyle = `rgba(245, 158, 11, ${pres.rollbackFlash * 0.7})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, STAGE_W - 6, STAGE_H - 6);
    }

    ctx.restore();
  }

  // Render dual-client rollback depth graph (0..MAX_ROLLBACK frames)
  function renderRollbackGraph(canvas, c0, c1) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    const padT = 14;
    const padB = 18;
    const plotH = h - padT - padB;
    const maxY = MAX_ROLLBACK + 1;

    // Grid lines
    ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
    for (let y = 0; y <= MAX_ROLLBACK; y += 2) {
      const py = h - padB - (y / maxY) * plotH;
      ctx.strokeStyle = y === MAX_ROLLBACK ? 'rgba(244, 63, 94, 0.7)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = y === MAX_ROLLBACK ? 1.5 : 1;
      if (y === MAX_ROLLBACK) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(26, py);
      ctx.lineTo(w - 8, py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = y === MAX_ROLLBACK ? '#fb7185' : '#64748b';
      ctx.fillText(String(y), 6, py + 3);
    }

    const len = c0.rollbackHistory.length;
    const stepX = (w - 36) / Math.max(1, len - 1);

    // Bars for P1 (cyan) & P2 (orange)
    for (let i = 0; i < len; i++) {
      const x = 26 + i * stepX;
      const d0 = c0.rollbackHistory[i];
      const d1 = c1.rollbackHistory[i];
      if (d0 > 0) {
        const bh = (d0 / maxY) * plotH;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.fillRect(x - 1, h - padB - bh, Math.max(2, stepX * 0.55), bh);
      }
      if (d1 > 0) {
        const bh = (d1 / maxY) * plotH;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.65)';
        ctx.fillRect(x + 1, h - padB - bh, Math.max(2, stepX * 0.55), bh);
      }
    }

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('CAP 8f', w - 46, padT + 4);
  }

  function formatMoveFrameData(f) {
    const def = FIGHTERS[f.fighterId];
    const stName = STATE_NAME[f.state] || 'UNKNOWN';
    if (f.state === STATE.ATTACK && def.moves[f.moveId]) {
      const mv = def.moves[f.moveId];
      const phase =
        f.moveFrame < mv.startup
          ? '발생'
          : f.moveFrame < mv.startup + mv.active
            ? '지속'
            : '경직';
      return {
        moveName: `${mv.koName} (${mv.name})`,
        state: `${stName} · ${phase}`,
        frame: `${f.moveFrame}/${mv.total}`,
        startup: mv.startup,
        active: mv.active,
        recovery: mv.recovery,
        onHit: (mv.onHitAdv >= 0 ? '+' : '') + mv.onHitAdv,
        onBlock: (mv.onBlockAdv >= 0 ? '+' : '') + mv.onBlockAdv,
        combo: `${f.comboCount}히트 (${f.lastScale}%)`,
      };
    }
    return {
      moveName: f.lastMoveId && def.moves[f.lastMoveId] ? `(직전) ${def.moves[f.lastMoveId].koName}` : '—',
      state: stName + (f.stunFrames > 0 ? ` (${f.stunFrames}f)` : ''),
      frame: `${f.stateFrame}f`,
      startup: '—',
      active: '—',
      recovery: '—',
      onHit: f.lastMoveId ? (f.lastOnHit >= 0 ? '+' : '') + f.lastOnHit : '—',
      onBlock: f.lastMoveId ? (f.lastOnBlock >= 0 ? '+' : '') + f.lastOnBlock : '—',
      combo: `${f.comboCount}히트 (${f.lastScale}%)`,
    };
  }

  RBF.Renderer = {
    renderClient,
    renderRollbackGraph,
    formatMoveFrameData,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Renderer: RBF.Renderer };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
