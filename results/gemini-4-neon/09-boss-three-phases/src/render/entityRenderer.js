// Articulated Character, 3-Form Boss, Telegraph & VFX Renderer
// Enforces crisp silhouette contrast & unambiguous telegraph grammar:
// - GOLD/WHITE star glint + clean arc = PARRYABLE
// - CRIMSON rune zone + hazard stripes = UNPARRYABLE

const { COLORS, VIEW_W, VIEW_H } = require('../constants');
const { clamp, lerp } = require('../math');

function renderTelegraphs(ctx, boss) {
  ctx.save();
  for (const tg of boss.telegraphs) {
    const p = clamp(tg.progress, 0, 1);
    const fill = tg.parryable
      ? `rgba(255, 227, 138, ${0.09 + p * 0.16})`
      : `rgba(255, 43, 94, ${0.10 + p * 0.20})`;
    const edge = tg.parryable
      ? `rgba(255, 240, 180, ${0.45 + p * 0.55})`
      : `rgba(255, 86, 128, ${0.50 + p * 0.50})`;

    if (tg.kind === 'arc') {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(tg.ox, tg.oy);
      ctx.arc(tg.ox, tg.oy, tg.radius, tg.angle - tg.halfSpread, tg.angle + tg.halfSpread);
      ctx.closePath();
      ctx.fill();

      // Expanding progress arc edge (teaches EXACT parry frame!)
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2.5 + p * 2.5;
      ctx.beginPath();
      ctx.arc(tg.ox, tg.oy, tg.radius * (0.35 + 0.65 * p), tg.angle - tg.halfSpread, tg.angle + tg.halfSpread);
      ctx.stroke();

      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tg.ox, tg.oy, tg.radius, tg.angle - tg.halfSpread, tg.angle + tg.halfSpread);
      ctx.stroke();
    } else if (tg.kind === 'line') {
      const ang = Math.atan2(tg.y2 - tg.y1, tg.x2 - tg.x1);
      const len = Math.hypot(tg.x2 - tg.x1, tg.y2 - tg.y1);
      ctx.save();
      ctx.translate(tg.x1, tg.y1);
      ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.fillRect(0, -tg.width * 0.5, len, tg.width);
      // Center laser sightline tightening toward strike!
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.5 + p * 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0, -tg.width * 0.5, len, tg.width);
      ctx.restore();
    } else if (tg.kind === 'circle') {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2 + p * 2.5;
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.radius * (1 - 0.55 * (1 - p)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tg.kind === 'rect') {
      ctx.fillStyle = fill;
      ctx.fillRect(tg.x, tg.y, tg.w, tg.h);
      // Inner growing charge core
      ctx.fillStyle = tg.parryable ? 'rgba(255,240,180,0.22)' : 'rgba(255,43,94,0.26)';
      if (tg.w < tg.h) {
        const iw = tg.w * p;
        ctx.fillRect(tg.x + (tg.w - iw) * 0.5, tg.y, iw, tg.h);
      } else {
        const ih = tg.h * p;
        ctx.fillRect(tg.x, tg.y + (tg.h - ih) * 0.5, tg.w, ih);
      }
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(tg.x, tg.y, tg.w, tg.h);
    }
  }
  ctx.restore();
}

function renderActiveBossBeams(ctx, boss) {
  ctx.save();
  for (const hb of boss.hitboxes) {
    if (hb.kind === 'rect') {
      // Searing crimson pillar or laser beam
      const grad = hb.w < hb.h
        ? ctx.createLinearGradient(hb.x, 0, hb.x + hb.w, 0)
        : ctx.createLinearGradient(0, hb.y, 0, hb.y + hb.h);
      grad.addColorStop(0, 'rgba(255, 43, 94, 0.25)');
      grad.addColorStop(0.35, COLORS.dangerCrimson);
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(0.65, COLORS.dangerCrimson);
      grad.addColorStop(1, 'rgba(255, 43, 94, 0.25)');
      ctx.fillStyle = grad;
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
    } else if (hb.kind === 'capsule' && boss.attackName === 'PENDULUM_SWEEP') {
      // Sweeping golden Orrery clock-hand scythe!
      ctx.strokeStyle = 'rgba(255, 227, 138, 0.45)';
      ctx.lineWidth = hb.radius * 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hb.x1, hb.y1);
      ctx.lineTo(hb.x2, hb.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(hb.x1, hb.y1);
      ctx.lineTo(hb.x2, hb.y2);
      ctx.stroke();

      // Golden scythe tip crest
      ctx.fillStyle = COLORS.parryGold;
      ctx.beginPath();
      ctx.arc(hb.x2, hb.y2, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function renderProjectiles(ctx, boss) {
  ctx.save();
  for (const pr of boss.projectiles) {
    if (pr.kind === 'shockwave') {
      // Ground golden energy wave
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const dir = pr.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, pr.r * 1.6);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, COLORS.parryGold);
      g.addColorStop(1, 'rgba(255, 210, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(pr.r * 1.4, 24);
      ctx.quadraticCurveTo(pr.r * 0.4, -pr.r * 1.8, -pr.r * 1.2, 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (pr.kind === 'golden_core') {
      // Blazing Parryable / Reflectable Golden Astral Core!
      const col = pr.reflected ? COLORS.playerCyan : COLORS.parryGold;
      const g = ctx.createRadialGradient(pr.x, pr.y, 4, pr.x, pr.y, pr.r * 2.1);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.42, col);
      g.addColorStop(1, 'rgba(255, 227, 138, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp inner star ring so player instantly reads PARRYABLE!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      _drawStarGlint(ctx, pr.x, pr.y, pr.r * 1.45, col, 0.9);
    } else {
      // Crimson unparryable shard
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(ang);
      ctx.fillStyle = COLORS.dangerCrimson;
      ctx.beginPath();
      ctx.moveTo(pr.r * 1.5, 0);
      ctx.lineTo(-pr.r, -pr.r * 0.75);
      ctx.lineTo(-pr.r * 0.5, 0);
      ctx.lineTo(-pr.r, pr.r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff9bb4';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function renderBoss(ctx, boss) {
  if (boss.state === 'DEFEATED' && boss.hurtFlash <= 0 && boss.animTime > 99999) return;
  ctx.save();
  ctx.translate(boss.x, boss.y);

  const bob = Math.sin(boss.animTime * 3.1) * 4;
  const isStaggered = boss.state === 'STAGGERED';
  const dissolveAlpha = boss.state === 'DEFEATED' ? clamp(1 - boss.stateTimer * 0.55, 0, 1) : 1;
  ctx.globalAlpha = dissolveAlpha;

  if (isStaggered) {
    ctx.translate(Math.sin(boss.animTime * 38) * 2.5, 14);
  } else {
    ctx.translate(0, bob);
  }

  // Radiant Aura behind Solvane
  const auraR = boss.phase === 3 ? 115 : boss.phase === 2 ? 98 : 84;
  const aura = ctx.createRadialGradient(0, -10, 10, 0, -10, auraR);
  if (isStaggered) {
    aura.addColorStop(0, 'rgba(255, 227, 138, 0.42)');
    aura.addColorStop(1, 'rgba(255, 227, 138, 0)');
  } else if (boss.phase === 3) {
    aura.addColorStop(0, 'rgba(255, 210, 120, 0.34)');
    aura.addColorStop(0.55, 'rgba(136, 98, 255, 0.16)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (boss.phase === 2) {
    aura.addColorStop(0, 'rgba(120, 215, 255, 0.30)');
    aura.addColorStop(0.6, 'rgba(255, 212, 120, 0.12)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    aura.addColorStop(0, 'rgba(255, 180, 90, 0.24)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -10, auraR, 0, Math.PI * 2);
  ctx.fill();

  // === HALO / CROWN (Evolves per phase!) ===
  ctx.save();
  ctx.translate(0, -34);
  if (boss.phase === 1) {
    // Sun-dial spiked halo
    ctx.strokeStyle = '#e8bf68';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + boss.animTime * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
      ctx.lineTo(Math.cos(a) * 53, Math.sin(a) * 53);
      ctx.stroke();
    }
  } else if (boss.phase === 2) {
    // 6 Symmetrical Articulated Clockwork Seraph Wings (fanning left & right!)
    const spread = clamp(boss.wingSpread, 0.2, 1.25);
    for (let side of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        // Wing geometry extends upward (-Y), so rotating by side*(0.42 + w*0.44) fans symmetrically L & R!
        const baseA = side * (0.42 + w * 0.44) * spread + Math.sin(boss.animTime * 5.2 + w * 0.9) * 0.08 * side;
        const len = 132 - w * 18;
        ctx.save();
        ctx.rotate(baseA);
        // Outer luminous cerulean-gold energy wing blade
        ctx.fillStyle = w === 0 ? 'rgba(255, 227, 138, 0.72)' : 'rgba(104, 214, 255, 0.56)';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(side * 24, -len * 0.58);
        ctx.lineTo(0, -len - 16);
        ctx.lineTo(-side * 9, -len * 0.46);
        ctx.closePath();
        ctx.fill();
        // Ornate gilded mechanical feather rib + cross-bar
        ctx.strokeStyle = '#f8d278';
        ctx.lineWidth = 3.8 - w * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -len);
        ctx.moveTo(-side * 6, -len * 0.42);
        ctx.lineTo(side * 16, -len * 0.52);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else {
    // Phase 3: Spinning Astrolabe Sovereign Crown + 6 Symmetrical Starlight Wings!
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.rotate(boss.animTime * (i === 0 ? 1.25 : -1.75));
      ctx.scale(1, i === 0 ? 0.50 : 0.76);
      ctx.strokeStyle = i === 0 ? '#ffe38a' : '#85e6ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 74 - i * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (let side of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const baseA = side * (0.48 + w * 0.44) + Math.sin(boss.animTime * 6.2 + w) * 0.07 * side;
        const len = 136 - w * 16;
        ctx.save();
        ctx.rotate(baseA);
        ctx.fillStyle = w % 2 === 0 ? 'rgba(255, 224, 130, 0.78)' : 'rgba(165, 128, 255, 0.62)';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(side * 22, -len * 0.58);
        ctx.lineTo(0, -len - 14);
        ctx.lineTo(-side * 8, -len * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fff0be';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(0, -len);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();

  // === FLOWING ROYAL MANTLE / ROBES ===
  const f = boss.facing;
  const flashWhite = boss.hurtFlash > 0.35;
  ctx.fillStyle = flashWhite ? '#ffffff' : boss.phase === 3 ? '#1e1333' : boss.phase === 2 ? '#15223d' : '#4a1426';
  ctx.beginPath();
  ctx.moveTo(-22, -26);
  ctx.lineTo(22, -26);
  ctx.lineTo(36 - f * 12, 56 + Math.sin(boss.animTime * 5) * 4);
  ctx.lineTo(-36 - f * 12, 56 - Math.sin(boss.animTime * 5) * 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8c166';
  ctx.lineWidth = 2;
  ctx.stroke();

  // === ARMORED TORSO & PAULDRONS ===
  ctx.fillStyle = flashWhite ? '#ffffff' : '#1b1f30';
  ctx.beginPath();
  ctx.moveTo(-24, -30);
  ctx.lineTo(24, -30);
  ctx.lineTo(15, 22);
  ctx.lineTo(-15, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f2cc72';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Chest solar core emblem
  ctx.fillStyle = boss.phase === 3 ? '#8ef0ff' : '#ffe38a';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(9, -2);
  ctx.lineTo(0, 12);
  ctx.lineTo(-9, -2);
  ctx.closePath();
  ctx.fill();

  // Phase 1 Heavy Floating Pauldrons (shed in Phase 2+)
  if (boss.phase === 1) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = flashWhite ? '#ffffff' : '#2c2f44';
      ctx.beginPath();
      ctx.moveTo(side * 22, -36);
      ctx.lineTo(side * 46, -24);
      ctx.lineTo(side * 34, -8);
      ctx.lineTo(side * 18, -14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e8bf68';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // === HELM / CROWNED HEAD ===
  ctx.fillStyle = flashWhite ? '#ffffff' : '#23283c';
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(15, -48);
  ctx.lineTo(12, -30);
  ctx.lineTo(-12, -30);
  ctx.lineTo(-15, -48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f6d27a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing golden-white visor eyes
  ctx.fillStyle = boss.phase === 3 ? '#9bf4ff' : '#fff0b2';
  ctx.fillRect(f * 3 - 6, -45, 12, 3.5);

  // === SUNDIAL HALBERD / ECLIPSE SCYTHE ===
  ctx.save();
  ctx.rotate(boss.weaponAngle);
  ctx.strokeStyle = '#d9b15f';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-54, 0);
  ctx.lineTo(96, 0);
  ctx.stroke();

  // Ornate crescent sun-guard collar
  ctx.strokeStyle = COLORS.parryGold;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(70, 0, 14, -Math.PI * 0.65, Math.PI * 0.65);
  ctx.stroke();

  // Radiant golden blade head
  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.moveTo(74, -15);
  ctx.lineTo(124, 0);
  ctx.lineTo(74, 15);
  ctx.lineTo(86, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.parryGold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Crisp 4-point telegraph star glint (drawn in world coordinates so it NEVER clips!)
  if (boss.glintIntensity > 0.02) {
    _drawStarGlint(ctx, boss.glintX, boss.glintY, 44 * (0.6 + boss.glintIntensity * 0.7), boss.glintColor, boss.glintIntensity);
  }
}

function renderPlayer(ctx, player) {
  ctx.save();

  // 1. Flowing 6-node Astral Scarf Ribbon (drawn in world coordinates!)
  if (player.scarf.length > 1) {
    ctx.strokeStyle = player.riposteTimer > 0 ? COLORS.riposteGold : COLORS.playerCyan;
    ctx.lineCap = 'round';
    for (let i = 0; i < player.scarf.length - 1; i++) {
      ctx.lineWidth = 7 - i * 0.9;
      ctx.globalAlpha = 0.88 - i * 0.12;
      ctx.beginPath();
      ctx.moveTo(player.scarf[i].x, player.scarf[i].y);
      ctx.lineTo(player.scarf[i + 1].x, player.scarf[i + 1].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  ctx.translate(player.x, player.y);
  ctx.rotate(player.bodyAngle);

  const f = player.facing;
  const flash = player.hurtFlash > 0.35;
  const invinc = player.isInvincible();

  // Subtle i-frame astral phase silhouette shimmer
  if (invinc) {
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 230, 255, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Animated armored boots/legs
  const runAmp = player.state === 'RUN' ? Math.sin(player.animTime * 18) * 10 : 0;
  ctx.strokeStyle = flash ? '#ffffff' : '#9eb8cf';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 10);
  ctx.lineTo(-6 - runAmp, 25);
  ctx.moveTo(4, 10);
  ctx.lineTo(6 + runAmp, 25);
  ctx.stroke();

  // Crisp Stylized Silver-Obsidian Cloak & Layered Tunic
  ctx.fillStyle = flash ? '#ffffff' : invinc ? '#7beeff' : '#182133';
  ctx.beginPath();
  ctx.moveTo(-12, -13);
  ctx.lineTo(12, -13);
  ctx.lineTo(16 - f * 5, 17);
  ctx.lineTo(4 - f * 4, 13);
  ctx.lineTo(-4 - f * 4, 18);
  ctx.lineTo(-16 - f * 5, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.playerCloak;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Shoulder mantle trim
  ctx.fillStyle = flash ? '#ffffff' : '#324461';
  ctx.beginPath();
  ctx.moveTo(-13, -12);
  ctx.lineTo(13, -12);
  ctx.lineTo(9, -3);
  ctx.lineTo(-9, -3);
  ctx.closePath();
  ctx.fill();

  // Angular Sculpted Knight-Assassin Visor Helm + Swept Crest Wings
  ctx.fillStyle = flash ? '#ffffff' : '#dbe9f8';
  ctx.beginPath();
  ctx.moveTo(f * 3, -29);
  ctx.lineTo(f * 10, -20);
  ctx.lineTo(f * 7, -11);
  ctx.lineTo(-f * 9, -12);
  ctx.lineTo(-f * 10, -21);
  ctx.closePath();
  ctx.fill();

  // Swept-back silver knight crest plumes (sleek, aerodynamic!)
  ctx.fillStyle = flash ? '#ffffff' : '#b7d3eb';
  ctx.beginPath();
  ctx.moveTo(-f * 3, -26);
  ctx.lineTo(-f * 17, -33);
  ctx.lineTo(-f * 9, -22);
  ctx.closePath();
  ctx.fill();

  // Glowing narrow visor slit
  ctx.fillStyle = player.riposteTimer > 0 ? COLORS.riposteGold : COLORS.playerCyan;
  ctx.beginPath();
  ctx.moveTo(f * 2, -21);
  ctx.lineTo(f * 10, -19.5);
  ctx.lineTo(f * 2, -17.5);
  ctx.closePath();
  ctx.fill();

  // Astral Katana / Longsword with crossguard
  ctx.save();
  let bladeRot = f > 0 ? -0.45 : Math.PI + 0.45;
  if (player.state === 'PARRY') {
    bladeRot = f > 0 ? -1.35 : Math.PI + 1.35;
  } else if (player.state === 'ATTACK') {
    bladeRot = player.attackAngle - player.bodyAngle + (player.attackPhase === 'ACTIVE' ? 0.55 : -0.75) * f;
  }
  ctx.rotate(bladeRot);
  // Blade aura glow
  ctx.strokeStyle = player.riposteTimer > 0 ? 'rgba(255, 214, 92, 0.55)' : 'rgba(92, 230, 255, 0.45)';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(44, 0);
  ctx.stroke();
  // Tapered luminous blade
  ctx.fillStyle = player.riposteTimer > 0 ? COLORS.riposteGold : COLORS.playerBlade;
  ctx.beginPath();
  ctx.moveTo(4, -2.6);
  ctx.lineTo(47, 0);
  ctx.lineTo(4, 2.2);
  ctx.closePath();
  ctx.fill();
  // Tsuba guard & hilt
  ctx.strokeStyle = '#d4e6f5';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(4, 0);
  ctx.moveTo(4, -6);
  ctx.lineTo(4, 6);
  ctx.stroke();
  ctx.restore();

  // Crisp Hexagonal Golden-White Parry Ward Shield when PARRY is active!
  if (player.parryTimer > 0) {
    const pAlpha = clamp(player.parryTimer / 0.14, 0.35, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 234, 156, ${pAlpha})`;
    ctx.fillStyle = `rgba(255, 227, 138, ${pAlpha * 0.20})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + player.animTime * 3;
      const rx = Math.cos(a) * 34;
      const ry = Math.sin(a) * 34;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function renderVFXWorld(ctx, vfx) {
  ctx.save();

  // 1. Afterimages (crisp translucent ghost silhouettes)
  for (const a of vfx.afterimages) {
    const alpha = (1 - a.t / a.dur) * 0.48;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = a.color;
    if (a.kind === 'player') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 * a.scale, 25 * a.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -6, 30 * a.scale, 48 * a.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Luminous Tapered Slash Arcs
  for (const s of vfx.slashes) {
    const prog = s.t / s.dur;
    const alpha = 1 - prog;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalAlpha = alpha;
    const ccw = s.endAngle < s.startAngle;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width * (1 - prog * 0.65);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle, ccw);
    ctx.stroke();

    ctx.strokeStyle = s.coreColor;
    ctx.lineWidth = Math.max(2, s.width * 0.36 * (1 - prog * 0.65));
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle, ccw);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Concentric Shockwave Rings
  for (const r of vfx.rings) {
    const prog = r.t / r.dur;
    const rad = lerp(r.r0, r.r1, 1 - Math.pow(1 - prog, 3));
    ctx.save();
    ctx.globalAlpha = 1 - prog;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(1, r.lw * (1 - prog * 0.6));
    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Razor-Sharp Diamond-Tapered Screen-Cleaving Astral Rifts (Special & Final Blow!)
  for (const rf of vfx.rifts) {
    const prog = rf.t / rf.dur;
    const alpha = prog < 0.22 ? 1 : clamp(1 - (prog - 0.22) / 0.78, 0, 1);
    const halfW = rf.width * (1 - prog * 0.65);
    const dx = rf.x2 - rf.x1;
    const dy = rf.y2 - rf.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (rf.x1 + rf.x2) * 0.5;
    const my = (rf.y1 + rf.y2) * 0.5;

    ctx.save();
    ctx.globalAlpha = alpha;
    // Outer luminous tapered aura diamond
    ctx.fillStyle = rf.color;
    ctx.beginPath();
    ctx.moveTo(rf.x1, rf.y1);
    ctx.quadraticCurveTo(mx + nx * halfW * 1.45, my + ny * halfW * 1.45, rf.x2, rf.y2);
    ctx.quadraticCurveTo(mx - nx * halfW * 1.45, my - ny * halfW * 1.45, rf.x1, rf.y1);
    ctx.closePath();
    ctx.fill();

    // Incandescent razor white core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(rf.x1, rf.y1);
    ctx.quadraticCurveTo(mx + nx * halfW * 0.42, my + ny * halfW * 0.42, rf.x2, rf.y2);
    ctx.quadraticCurveTo(mx - nx * halfW * 0.42, my - ny * halfW * 0.42, rf.x1, rf.y1);
    ctx.closePath();
    ctx.fill();

    // Central celestial burst star along rift center
    _drawStarGlint(ctx, mx, my, halfW * 2.2, '#ffffff', alpha * 0.85);
    ctx.restore();
  }

  // 5. Sparks & Shattering Shards
  for (const p of vfx.particles) {
    const alpha = clamp(1 - p.t / p.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.shape === 'shard') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.7, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 0.7, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Floating Callouts (PARRY!, PERFECT DODGE, POSTURE BROKEN!, GRAVITY SHIFT)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of vfx.callouts) {
    const prog = c.t / c.dur;
    const alpha = prog < 0.15 ? prog / 0.15 : clamp(1 - (prog - 0.35) / 0.65, 0, 1);
    const pop = prog < 0.12 ? 0.78 + (prog / 0.12) * 0.32 : 1.0;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(17 * c.scale * pop)}px "Palatino Linotype", Georgia, serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8, 10, 20, 0.9)';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  ctx.restore();
}

// Post-camera screen-space impact frame & flash (strictly honors settings.flashScale!)
function renderVFXScreen(ctx, vfx, settings) {
  const flashScale = settings ? settings.flashScale : 1.0;

  // Iconic High-Contrast Impact Frame during Final Blow freeze!
  if (vfx.impactFrameTimer > 0 && flashScale >= 0.35) {
    const alpha = clamp(vfx.impactFrameTimer / 0.22, 0, 1) * flashScale;
    ctx.save();
    ctx.fillStyle = `rgba(4, 4, 12, ${0.78 * alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Razor-sharp diagonal anime/action impact-frame dimension cut!
    const x1 = -40, y1 = VIEW_H * 0.82, x2 = VIEW_W + 40, y2 = VIEW_H * 0.14;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    const mx = VIEW_W * 0.5, my = VIEW_H * 0.48;
    const w = 34 * alpha;

    ctx.fillStyle = `rgba(255, 227, 138, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx + nx * w, my + ny * w, x2, y2);
    ctx.quadraticCurveTo(mx - nx * w, my - ny * w, x1, y1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx + nx * w * 0.35, my + ny * w * 0.35, x2, y2);
    ctx.quadraticCurveTo(mx - nx * w * 0.35, my - ny * w * 0.35, x1, y1);
    ctx.closePath();
    ctx.fill();

    _drawStarGlint(ctx, mx, my, 120 * alpha, '#ffffff', alpha);
    ctx.restore();
  }

  // Subtle screen flash scaled by Comfort Setting
  if (vfx.flashAlpha > 0.01 && flashScale > 0.01) {
    ctx.save();
    ctx.globalAlpha = clamp(vfx.flashAlpha * flashScale * 0.55, 0, 0.65);
    ctx.fillStyle = vfx.flashColor;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  // Subtle vignette framing for cinematic depth
  const vig = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.5, VIEW_H * 0.42, VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3,4,10,0.44)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function _drawStarGlint(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.18;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

module.exports = {
  renderTelegraphs,
  renderActiveBossBeams,
  renderProjectiles,
  renderBoss,
  renderPlayer,
  renderVFXWorld,
  renderVFXScreen,
};
