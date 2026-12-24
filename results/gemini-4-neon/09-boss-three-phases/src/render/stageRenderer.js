// Procedural 2.5D Stage Renderer
// Renders all 3 distinct transforming stages with zero-cut continuous morphing:
// 1. Sanctum Bridge (Gothic Cathedral, Stained Glass Rose Window, Volumetric Sunbeams, Cracking Stone Slabs)
// 2. Shattered Freefall (3D Perspective Rushing Bell-Tower Rings, Wind Streaks, Falling Stone Platforms, Updraft)
// 3. Tilted Orrery (3D-Projected Rotating Brass Armillary Sphere, 4 Glowing Gravity Walls, Compass & Monoliths)

const {
  VIEW_W, VIEW_H,
  P1_FLOOR_Y, P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X, P2_UPDRAFT_Y,
  P3_BOUNDS, GRAVITY_MODES, COLORS,
} = require('../constants');
const { clamp } = require('../math');

function renderStageBackground(ctx, stage, beatPulse, vfx) {
  // Base atmospheric gradient blending smoothly across phases
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (stage.p3Blend > 0.5) {
    grad.addColorStop(0, '#050410');
    grad.addColorStop(0.52, '#130e22');
    grad.addColorStop(1, '#241819');
  } else if (stage.p2Blend > 0.5) {
    grad.addColorStop(0, '#050814');
    grad.addColorStop(0.55, '#0e1933');
    grad.addColorStop(1, '#192c4e');
  } else {
    grad.addColorStop(0, '#080a16');
    grad.addColorStop(0.55, '#191421');
    grad.addColorStop(1, '#2d1c1c');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-260, -260, VIEW_W + 520, VIEW_H + 520);

  // Subtle starfield in Phase 3 (and high vault)
  if (stage.p3Blend > 0.02) {
    ctx.save();
    ctx.globalAlpha = stage.p3Blend * 0.72;
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197.3) % (VIEW_W + 300)) - 150;
      const sy = ((i * 113.7) % (VIEW_H + 260)) - 130;
      const tw = 0.45 + 0.55 * Math.sin(stage.time * 2.1 + i * 1.7);
      ctx.fillStyle = i % 5 === 0 ? '#ffe6a8' : '#b7d4ff';
      ctx.globalAlpha = stage.p3Blend * tw * 0.7;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 2.4 : 1.5, i % 4 === 0 ? 2.4 : 1.5);
    }
    ctx.restore();
  }

  // === PHASE 1 LAYER: GOTHIC CATHEDRAL NAVE ===
  if (stage.p1Blend > 0.01) {
    ctx.save();
    ctx.globalAlpha = stage.p1Blend;
    _drawCathedralNave(ctx, stage, beatPulse);
    ctx.restore();
  }

  // === PHASE 2 LAYER: RUSHING ABYSSAL BELL-TOWER SHAFT ===
  if (stage.p2Blend > 0.01 || stage.fallSpeed > 40) {
    ctx.save();
    ctx.globalAlpha = clamp(Math.max(stage.p2Blend, stage.fallSpeed / 500), 0, 1);
    _drawFreefallShaft(ctx, stage, beatPulse);
    ctx.restore();
  }

  // === PHASE 3 LAYER: 3D-PROJECTED ROTATING BRASS ARMILLARY SPHERE ===
  if (stage.p3Blend > 0.01) {
    ctx.save();
    ctx.globalAlpha = stage.p3Blend;
    _drawArmillarySphere(ctx, stage, beatPulse);
    ctx.restore();
  }

  // Ambient dust / speed-streaks / gravity streamlines (low-contrast behind gameplay)
  _drawAmbientMotes(ctx, stage);

  ctx.restore();
}

function _drawCathedralNave(ctx, stage, beatPulse) {
  const scrollY = -stage.fallScroll * 0.45;
  ctx.save();
  ctx.translate(0, scrollY);

  // Giant Gothic Stained Glass Rose Window centered behind Sanctum Bridge
  const rx = VIEW_W * 0.5;
  const ry = 248;
  const radius = 178;

  const halo = ctx.createRadialGradient(rx, ry, 20, rx, ry, radius * 1.8);
  halo.addColorStop(0, `rgba(255, 198, 112, ${0.20 + beatPulse * 0.09})`);
  halo.addColorStop(0.55, 'rgba(176, 82, 54, 0.08)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(rx, ry, radius * 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Rose window tracery
  ctx.strokeStyle = 'rgba(206, 162, 96, 0.34)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(rx, ry, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry, radius * 0.25, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + stage.time * 0.025;
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(a) * radius * 0.25, ry + Math.sin(a) * radius * 0.25);
    ctx.lineTo(rx + Math.cos(a) * radius, ry + Math.sin(a) * radius);
    ctx.stroke();
  }

  // Receding 2.5D cathedral arches & fluted pillars
  const pillarXs = [110, 310, 970, 1170];
  for (const px of pillarXs) {
    const isOuter = px < 200 || px > 1080;
    const pw = isOuter ? 68 : 44;
    const pGrad = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
    pGrad.addColorStop(0, '#0d101c');
    pGrad.addColorStop(0.5, isOuter ? '#1c2033' : '#161a2b');
    pGrad.addColorStop(1, '#090b14');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px - pw / 2, 0, pw, P1_FLOOR_Y + 260);
    // Warm gilded rim light facing center
    ctx.fillStyle = 'rgba(220, 174, 102, 0.24)';
    ctx.fillRect(px < 640 ? px + pw / 2 - 3 : px - pw / 2, 0, 3, P1_FLOOR_Y + 200);
  }

  // Pointed gothic ceiling ribs
  ctx.strokeStyle = 'rgba(72, 62, 82, 0.45)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const span = 290 + i * 195;
    ctx.beginPath();
    ctx.moveTo(rx - span, 580);
    ctx.quadraticCurveTo(rx - span * 0.72, 95 - i * 40, rx, -25 - i * 35);
    ctx.quadraticCurveTo(rx + span * 0.72, 95 - i * 40, rx + span, 580);
    ctx.stroke();
  }

  // Volumetric amber sunbeams slanting across the bridge
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = -1; i <= 1; i++) {
    const bx = rx + i * 250;
    const beam = ctx.createLinearGradient(bx - 60, 0, bx + 110, P1_FLOOR_Y);
    beam.addColorStop(0, `rgba(255, 206, 128, ${0.065 + beatPulse * 0.025})`);
    beam.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(bx - 55, 0);
    ctx.lineTo(bx + 40, 0);
    ctx.lineTo(bx + 185, P1_FLOOR_Y);
    ctx.lineTo(bx + 25, P1_FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function _drawFreefallShaft(ctx, stage, beatPulse) {
  // Distant vertical stone walls framing the plummeting spire
  const leftWallGrad = ctx.createLinearGradient(0, 0, 145, 0);
  leftWallGrad.addColorStop(0, '#050812');
  leftWallGrad.addColorStop(0.75, '#121b30');
  leftWallGrad.addColorStop(1, 'rgba(18, 27, 48, 0)');
  ctx.fillStyle = leftWallGrad;
  ctx.fillRect(-100, -100, 250, VIEW_H + 200);

  const rightWallGrad = ctx.createLinearGradient(VIEW_W - 145, 0, VIEW_W, 0);
  rightWallGrad.addColorStop(0, 'rgba(18, 27, 48, 0)');
  rightWallGrad.addColorStop(0.25, '#121b30');
  rightWallGrad.addColorStop(1, '#050812');
  ctx.fillStyle = rightWallGrad;
  ctx.fillRect(VIEW_W - 150, -100, 250, VIEW_H + 200);

  // Rushing gothic spire rings flying UPWARD in 2.5D depth parallax!
  for (const ring of stage.bgRings) {
    const alpha = 0.14 + ring.depth * 0.24;
    ctx.strokeStyle = `rgba(110, 165, 224, ${alpha})`;
    ctx.lineWidth = 2 + ring.depth * 4;
    ctx.beginPath();
    const inset = 105 - ring.depth * 48;
    ctx.moveTo(inset, ring.y);
    ctx.quadraticCurveTo(VIEW_W * 0.5, ring.y + 34 * ring.depth, VIEW_W - inset, ring.y);
    ctx.stroke();

    // Side buttress teeth rushing upward
    ctx.fillStyle = `rgba(22, 34, 58, ${alpha + 0.18})`;
    ctx.fillRect(inset - 22, ring.y - 16, 32, 32);
    ctx.fillRect(VIEW_W - inset - 10, ring.y - 16, 32, 32);
  }

  // High-velocity vertical wind speed-lines
  const speedRatio = clamp(stage.fallSpeed / 920, 0, 1);
  if (speedRatio > 0.05) {
    ctx.strokeStyle = `rgba(142, 220, 255, ${0.14 * speedRatio})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) {
      const lx = P2_LEFT_X + ((i * 97.5) % (P2_RIGHT_X - P2_LEFT_X));
      const ly = ((stage.fallScroll * (1.05 + (i % 3) * 0.35) + i * 163) % (VIEW_H + 260));
      const drawY = VIEW_H + 100 - ly;
      const len = (55 + (i % 4) * 35) * speedRatio;
      ctx.beginPath();
      ctx.moveTo(lx, drawY);
      ctx.lineTo(lx, drawY + len);
      ctx.stroke();
    }
  }

  // Bottom Updraft Vortex glow band (clearly teaches players the bottom bounces them safely!)
  if (stage.p2Blend > 0.3) {
    const ug = ctx.createLinearGradient(0, P2_UPDRAFT_Y - 50, 0, VIEW_H + 20);
    ug.addColorStop(0, 'rgba(92, 230, 255, 0)');
    ug.addColorStop(0.65, `rgba(92, 230, 255, ${(0.18 + beatPulse * 0.07) * stage.p2Blend})`);
    ug.addColorStop(1, `rgba(150, 245, 255, ${0.42 * stage.p2Blend})`);
    ctx.fillStyle = ug;
    ctx.fillRect(P2_LEFT_X - 40, P2_UPDRAFT_Y - 50, P2_RIGHT_X - P2_LEFT_X + 80, VIEW_H - P2_UPDRAFT_Y + 80);

    // Rising updraft chevron ribbons
    ctx.strokeStyle = `rgba(145, 242, 255, ${0.42 * stage.p2Blend})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const ux = P2_LEFT_X + 60 + i * 118;
      const phase = ((stage.time * 1.9 + i * 0.37) % 1);
      const uy = VIEW_H - 12 - phase * 92;
      ctx.globalAlpha = (1 - phase) * 0.65 * stage.p2Blend;
      ctx.beginPath();
      ctx.moveTo(ux - 14, uy + 8);
      ctx.lineTo(ux, uy - 5);
      ctx.lineTo(ux + 14, uy + 8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function _drawArmillarySphere(ctx, stage, beatPulse) {
  const cx = P3_BOUNDS.cx;
  const cy = P3_BOUNDS.cy;

  // Deep golden core nebula behind the Armillary rings
  const neb = ctx.createRadialGradient(cx, cy, 30, cx, cy, 420);
  neb.addColorStop(0, `rgba(255, 212, 128, ${0.15 + beatPulse * 0.07 + stage.gravityPulse * 0.16})`);
  neb.addColorStop(0.55, 'rgba(130, 90, 175, 0.08)');
  neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = neb;
  ctx.beginPath();
  ctx.arc(cx, cy, 420, 0, Math.PI * 2);
  ctx.fill();

  // 3 nested 3D-projected brass Armillary Rings!
  const rings = [
    { r: 295, rx: stage.armillaryRot[0], ry: stage.armillaryRot[1] * 0.6, col: 'rgba(218, 174, 96, 0.34)', w: 3.0 },
    { r: 230, rx: -stage.armillaryRot[1] * 0.7, ry: stage.armillaryRot[2], col: 'rgba(130, 212, 255, 0.25)', w: 2.2 },
    { r: 162, rx: stage.armillaryRot[2] * 1.1, ry: -stage.armillaryRot[0], col: 'rgba(255, 224, 140, 0.36)', w: 2.0 },
  ];

  const fov = 720;
  for (const ring of rings) {
    const cosX = Math.cos(ring.rx);
    const sinX = Math.sin(ring.rx);
    const cosY = Math.cos(ring.ry);
    const sinY = Math.sin(ring.ry);

    ctx.strokeStyle = ring.col;
    ctx.lineWidth = ring.w;
    ctx.beginPath();
    const segs = 48;
    for (let i = 0; i <= segs; i++) {
      const theta = (i / segs) * Math.PI * 2;
      const px = Math.cos(theta) * ring.r;
      const py = Math.sin(theta) * ring.r;
      const pz = 0;
      // Rotate around X then Y
      const y1 = py * cosX - pz * sinX;
      const z1 = py * sinX + pz * cosX;
      const x2 = px * cosY + z1 * sinY;
      const z2 = -px * sinY + z1 * cosY;
      const persp = fov / (fov + z2 + 120);
      const sx = cx + x2 * persp;
      const sy = cy + y1 * persp;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Degree tick nodes around ring
    ctx.fillStyle = ring.col;
    for (let i = 0; i < 8; i++) {
      const theta = (i / 8) * Math.PI * 2;
      const px = Math.cos(theta) * ring.r;
      const py = Math.sin(theta) * ring.r;
      const y1 = py * cosX;
      const z1 = py * sinX;
      const x2 = px * cosY + z1 * sinY;
      const z2 = -px * sinY + z1 * cosY;
      const persp = fov / (fov + z2 + 120);
      ctx.beginPath();
      ctx.arc(cx + x2 * persp, cy + y1 * persp, 3.2 * persp, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Diegetic Gravity Compass in center of chamber!
  const activeMode = stage.gravityTelegraph > 0 ? stage.getNextGravityMode() : stage.getGravityMode();
  const compassAlpha = stage.gravityTelegraph > 0 ? 0.85 : 0.28 + stage.gravityPulse * 0.45;
  const arrowAngle = Math.atan2(activeMode.gy, activeMode.gx);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(arrowAngle);
  ctx.strokeStyle = stage.gravityTelegraph > 0
    ? `rgba(255, 227, 138, ${compassAlpha})`
    : `rgba(145, 225, 255, ${compassAlpha})`;
  ctx.lineWidth = stage.gravityTelegraph > 0 ? 4 : 2;

  // Bold directional gravity chevron needle
  const pulse = stage.gravityTelegraph > 0 ? Math.sin(stage.time * 24) * 8 : 0;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(54 + pulse, 0);
  ctx.moveTo(32 + pulse, -22);
  ctx.lineTo(58 + pulse, 0);
  ctx.lineTo(32 + pulse, 22);
  ctx.stroke();
  ctx.restore();
}

function _drawAmbientMotes(ctx, stage) {
  ctx.save();
  for (const m of stage.ambientMotes) {
    if (stage.fallSpeed > 180) {
      ctx.strokeStyle = 'rgba(155, 218, 255, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x, m.y + 18);
      ctx.stroke();
    } else if (stage.phase === 3) {
      ctx.strokeStyle = 'rgba(255, 226, 148, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - stage.gx * 16, m.y - stage.gy * 16);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 218, 152, 0.30)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Playable foreground stage geometry: Bridge slabs (P1), Falling Platforms (P2), Chamber Walls & Monoliths (P3)
function renderStageForeground(ctx, stage) {
  ctx.save();

  // === PHASE 1 SANCTUM BRIDGE SLABS (physically crack & plummet in T1->2!) ===
  if (stage.p1Blend > 0.01 || stage.bridgeSlabs.some((s) => s.broken && s.y < VIEW_H + 220)) {
    for (const s of stage.bridgeSlabs) {
      if (s.broken && s.y > VIEW_H + 220) continue;
      ctx.save();
      ctx.translate(s.x + s.w * 0.5, s.y + s.h * 0.5);
      ctx.rotate(s.rot);
      const hw = s.w * 0.5;
      const hh = s.h * 0.5;

      // Stone slab body
      const sg = ctx.createLinearGradient(0, -hh, 0, hh + 90);
      sg.addColorStop(0, '#2a2e42');
      sg.addColorStop(0.35, '#191c2b');
      sg.addColorStop(1, '#0c0e18');
      ctx.fillStyle = sg;
      ctx.fillRect(-hw + 1, -hh, s.w - 2, s.broken ? s.h : s.h + 120);

      // Crisp warm gilded floor top rim (high legibility ground line)
      ctx.fillStyle = COLORS.p1StoneEdge;
      ctx.fillRect(-hw + 1, -hh, s.w - 2, 4);

      // Glowing golden fracture cracks intensify as Boss HP nears 66% or during shatter!
      const crack = Math.max(stage.crackIntensity, s.cracked);
      if (crack > 0.05) {
        ctx.strokeStyle = `rgba(255, 214, 110, ${crack * 0.9})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-hw * 0.35, -hh);
        ctx.lineTo(-hw * 0.1, 0);
        ctx.lineTo(hw * 0.2, hh * 0.8);
        ctx.moveTo(hw * 0.25, -hh);
        ctx.lineTo(hw * 0.05, hh * 0.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // === PHASE 2 FALLING DEBRIS PLATFORMS ===
  if (stage.phase === 2 || stage.p2Blend > 0.05) {
    for (const p of stage.platforms) {
      if (p.alpha < 0.03) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      const x = p.x - p.w * 0.5;
      const y = p.y - p.h * 0.5;

      // Subtle trailing wind wake beneath falling slab
      const wake = ctx.createLinearGradient(p.x, y - 28, p.x, y);
      wake.addColorStop(0, 'rgba(120, 215, 255, 0)');
      wake.addColorStop(1, 'rgba(120, 215, 255, 0.16)');
      ctx.fillStyle = wake;
      ctx.fillRect(x + 8, y - 28, p.w - 16, 28);

      // Carved stone debris block (chiseled bottom silhouette)
      ctx.fillStyle = COLORS.p2Debris;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + p.w, y);
      ctx.lineTo(x + p.w - 10, y + p.h);
      ctx.lineTo(x + p.w * 0.65, y + p.h + 7);
      ctx.lineTo(x + p.w * 0.32, y + p.h + 3);
      ctx.lineTo(x + 12, y + p.h);
      ctx.closePath();
      ctx.fill();

      // Bright cyan-silver top landing ledge (instant platforming readability!)
      ctx.fillStyle = '#9be8ff';
      ctx.fillRect(x + 2, y, p.w - 4, 4);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y, p.w - 4, 4);
      ctx.restore();
    }
  }

  // === PHASE 3 TILTED ORRERY CHAMBER WALLS & FALLING MONOLITHS ===
  if (stage.chamberAlpha > 0.02 || stage.phase === 3) {
    const a = stage.phase === 3 ? 1 : stage.chamberAlpha;
    const b = P3_BOUNDS;
    const gm = stage.getGravityMode();
    const teleMode = stage.gravityTelegraph > 0 ? stage.getNextGravityMode() : null;

    ctx.save();
    ctx.globalAlpha = a;

    // Outer dark chamber frame masking cleanly outside chamber
    ctx.strokeStyle = COLORS.p3BrassDim;
    ctx.lineWidth = 10;
    ctx.strokeRect(b.left - 5, b.top - 5, b.right - b.left + 10, b.bottom - b.top + 10);

    // Draw each of the 4 chamber rails; highlight the ACTIVE gravity wall unmistakably!
    const walls = [
      { id: 'FLOOR',      x1: b.left,  y1: b.bottom, x2: b.right, y2: b.bottom },
      { id: 'CEILING',    x1: b.left,  y1: b.top,    x2: b.right, y2: b.top },
      { id: 'RIGHT_WALL', x1: b.right, y1: b.top,    x2: b.right, y2: b.bottom },
      { id: 'LEFT_WALL',  x1: b.left,  y1: b.top,    x2: b.left,  y2: b.bottom },
    ];

    for (const w of walls) {
      const isActive = gm.id === w.id;
      const isNext = teleMode && teleMode.id === w.id;

      ctx.strokeStyle = isActive
        ? COLORS.p3WallActive
        : isNext
          ? `rgba(255, 227, 138, ${0.45 + 0.45 * Math.sin(stage.time * 22)})`
          : 'rgba(168, 134, 78, 0.48)';
      ctx.lineWidth = isActive ? 6 : isNext ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();

      if (isActive) {
        // Luminous inner glow bar along the active floor/wall
        ctx.strokeStyle = 'rgba(255, 232, 150, 0.25)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }
    }

    // Corner brass anchors
    for (const [cx, cy] of [[b.left, b.top], [b.right, b.top], [b.left, b.bottom], [b.right, b.bottom]]) {
      ctx.fillStyle = COLORS.p3Brass;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0c4';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Falling Star-Monoliths & their Crimson Landing Lanes!
    for (const m of stage.monoliths) {
      if (m.windup > 0) {
        // Crisp crimson warning lane across chamber along gravity vector
        const prog = 1 - m.windup / 0.72;
        ctx.fillStyle = `rgba(255, 43, 94, ${0.10 + prog * 0.14})`;
        if (m.gx !== 0) {
          ctx.fillRect(b.left, m.y - m.h * 0.48, b.right - b.left, m.h * 0.96);
        } else {
          ctx.fillRect(m.x - m.w * 0.48, b.top, m.w * 0.96, b.bottom - b.top);
        }
        ctx.strokeStyle = `rgba(255, 107, 139, ${0.4 + prog * 0.55})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        if (m.gx !== 0) {
          ctx.moveTo(b.left, m.y);
          ctx.lineTo(b.right, m.y);
        } else {
          ctx.moveTo(m.x, b.top);
          ctx.lineTo(m.x, b.bottom);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Monolith rune block
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.fillStyle = m.active ? '#361428' : '#26182c';
      ctx.fillRect(-m.w * 0.5, -m.h * 0.5, m.w, m.h);
      ctx.strokeStyle = m.active ? COLORS.dangerCrimson : COLORS.dangerGlow;
      ctx.lineWidth = 3;
      ctx.strokeRect(-m.w * 0.5, -m.h * 0.5, m.w, m.h);
      // Inner crimson diamond glyph
      ctx.fillStyle = COLORS.dangerCrimson;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore();
}

module.exports = { renderStageBackground, renderStageForeground };
