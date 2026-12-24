// Minimalist AAA Boss HUD, Replay Overlays, Comfort Settings, & F3 Hitbox/Buffer Debug Renderer

const {
  VIEW_W, VIEW_H,
  BOSS_MAX_HP, BOSS_MAX_POSTURE,
  PHASE2_HP_THRESHOLD, PHASE3_HP_THRESHOLD,
  PLAYER_CONFIG, COLORS,
} = require('../constants');
const { clamp } = require('../math');

const PHASE_TITLES = {
  1: 'I · THE SANCTUM BRIDGE',
  2: 'II · THE SHATTERED FREEFALL',
  3: 'III · THE TILTED ORRERY',
};

// Draws World-Space Hitboxes & Hurtboxes when F3 Debug is toggled ON
function renderDebugWorld(ctx, game) {
  const { player, boss, stage } = game;
  ctx.save();
  ctx.lineWidth = 2;

  // Player Hurtbox (Bright Cyan when iFrames active, Green otherwise)
  const inv = player.isInvincible();
  ctx.strokeStyle = inv ? '#00f6ff' : '#3dff7c';
  ctx.fillStyle = inv ? 'rgba(0, 246, 255, 0.22)' : 'rgba(61, 255, 124, 0.14)';
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.hurtRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Player Active Parry Window Ring (Bright Gold)
  if (player.isParryActive()) {
    ctx.strokeStyle = '#ffe38a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.hurtRadius + 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Player Active Attack Hitbox
  const pAtk = player.getActiveAttackHitbox();
  if (pAtk) {
    ctx.strokeStyle = '#5ce6ff';
    ctx.fillStyle = 'rgba(92, 230, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(pAtk.ox, pAtk.oy);
    ctx.arc(pAtk.ox, pAtk.oy, pAtk.radius, pAtk.angle - pAtk.halfSpread, pAtk.angle + pAtk.halfSpread);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Boss Hurtbox (Yellow)
  ctx.strokeStyle = '#ffdf5e';
  ctx.fillStyle = 'rgba(255, 223, 94, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.hurtRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Boss Active Attack Hitboxes (Gold = Parryable, Red = Unparryable)
  for (const hb of boss.hitboxes) {
    ctx.strokeStyle = hb.parryable ? '#ffd75e' : '#ff2b5e';
    ctx.fillStyle = hb.parryable ? 'rgba(255, 215, 94, 0.22)' : 'rgba(255, 43, 94, 0.24)';
    ctx.lineWidth = 2.5;
    if (hb.kind === 'arc') {
      ctx.beginPath();
      ctx.moveTo(hb.ox, hb.oy);
      ctx.arc(hb.ox, hb.oy, hb.radius, hb.angle - hb.halfSpread, hb.angle + hb.halfSpread);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hb.kind === 'rect') {
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
    } else if (hb.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(hb.x, hb.y, hb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hb.kind === 'capsule') {
      ctx.lineCap = 'round';
      ctx.lineWidth = hb.radius * 2;
      ctx.strokeStyle = hb.parryable ? 'rgba(255, 215, 94, 0.25)' : 'rgba(255, 43, 94, 0.25)';
      ctx.beginPath();
      ctx.moveTo(hb.x1, hb.y1);
      ctx.lineTo(hb.x2, hb.y2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = hb.parryable ? '#ffd75e' : '#ff2b5e';
      ctx.beginPath();
      ctx.moveTo(hb.x1, hb.y1);
      ctx.lineTo(hb.x2, hb.y2);
      ctx.stroke();
    }
  }

  // Boss Projectiles & Stage Monoliths
  for (const pr of boss.projectiles) {
    ctx.strokeStyle = pr.reflected ? '#5ce6ff' : pr.parryable ? '#ffd75e' : '#ff2b5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const m of stage.monoliths) {
    if (!m.active) continue;
    ctx.strokeStyle = '#ff2b5e';
    ctx.strokeRect(m.x - m.w * 0.45, m.y - m.h * 0.45, m.w * 0.9, m.h * 0.9);
  }

  ctx.restore();
}

function renderHUD(ctx, game) {
  const { player, boss, stage, mode, demoMode, transition, deathTimer, stats } = game;
  ctx.save();

  // Hide combat HUD bars on the clean theatrical Title screen!
  if (mode !== 'TITLE') {
  // === TOP CENTER: BOSS NAME, PHASE SUBTITLE, HP & POSTURE ===
  const barW = 640;
  const barX = (VIEW_W - barW) * 0.5;
  const barY = 38;

  ctx.textAlign = 'center';
  ctx.font = '700 15px "Palatino Linotype", "Book Antiqua", Georgia, serif';
  ctx.fillStyle = '#f6dfab';
  ctx.fillText('SOLVANE, WARDEN OF THE SUNDIAL', VIEW_W * 0.5, 20);

  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(218, 200, 165, 0.78)';
  ctx.fillText(PHASE_TITLES[stage.phase] || PHASE_TITLES[1], VIEW_W * 0.5, 33);

  // Boss HP track
  ctx.fillStyle = 'rgba(8, 9, 18, 0.82)';
  ctx.fillRect(barX, barY, barW, 13);

  // Delayed white damage trail
  const trailPct = clamp(boss.hpTrail / BOSS_MAX_HP, 0, 1);
  ctx.fillStyle = 'rgba(255, 244, 214, 0.72)';
  ctx.fillRect(barX, barY, barW * trailPct, 13);

  // Actual HP gradient
  const hpPct = clamp(boss.hp / BOSS_MAX_HP, 0, 1);
  const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  if (stage.phase === 3) {
    hpGrad.addColorStop(0, '#c02d6e');
    hpGrad.addColorStop(0.5, '#ff477e');
    hpGrad.addColorStop(1, '#ffd470');
  } else if (stage.phase === 2) {
    hpGrad.addColorStop(0, '#2768b0');
    hpGrad.addColorStop(0.6, '#58b4ff');
    hpGrad.addColorStop(1, '#ffe38a');
  } else {
    hpGrad.addColorStop(0, '#8f2438');
    hpGrad.addColorStop(0.65, '#d64550');
    hpGrad.addColorStop(1, '#f0b85c');
  }
  ctx.fillStyle = hpGrad;
  ctx.fillRect(barX, barY, barW * hpPct, 13);

  // Phase threshold notches (66.7% & 33.3%)
  ctx.strokeStyle = 'rgba(255, 232, 175, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(barX, barY, barW, 13);
  for (const th of [PHASE3_HP_THRESHOLD, PHASE2_HP_THRESHOLD]) {
    const nx = barX + (th / BOSS_MAX_HP) * barW;
    ctx.fillStyle = '#ffe9b2';
    ctx.beginPath();
    ctx.moveTo(nx, barY - 3);
    ctx.lineTo(nx + 4, barY + 6.5);
    ctx.lineTo(nx, barY + 16);
    ctx.lineTo(nx - 4, barY + 6.5);
    ctx.closePath();
    ctx.fill();
  }

  // Boss Posture / Break Bar directly beneath HP
  const postW = 340;
  const postX = (VIEW_W - postW) * 0.5;
  const postY = barY + 17;
  ctx.fillStyle = 'rgba(8, 9, 18, 0.72)';
  ctx.fillRect(postX, postY, postW, 5);
  const postPct = clamp(boss.posture / BOSS_MAX_POSTURE, 0, 1);
  ctx.fillStyle = boss.state === 'STAGGERED' ? '#ffffff' : '#ffd86b';
  ctx.fillRect(postX + postW * 0.5 * (1 - postPct), postY, postW * postPct, 5);

  // === BOTTOM LEFT: PLAYER HP, FOCUS GAUGE & PHASE STATUS ===
  const px = 32;
  const py = VIEW_H - 64;
  const pw = 250;

  ctx.textAlign = 'left';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(210, 230, 245, 0.85)';
  ctx.fillText(`HP  ${Math.ceil(player.hp)} / ${PLAYER_CONFIG.maxHp}`, px, py - 6);

  // HP Bar
  ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
  ctx.fillRect(px, py, pw, 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillRect(px, py, pw * clamp(player.hpTrail / PLAYER_CONFIG.maxHp, 0, 1), 12);
  ctx.fillStyle = player.hp <= 25 ? '#ff3d68' : '#4ce0b3';
  ctx.fillRect(px, py, pw * clamp(player.hp / PLAYER_CONFIG.maxHp, 0, 1), 12);
  ctx.strokeStyle = 'rgba(180, 225, 240, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(px, py, pw, 12);

  // Focus / Special Gauge
  const fy = py + 18;
  const focusPct = clamp(player.focus / PLAYER_CONFIG.maxFocus, 0, 1);
  const ready = focusPct >= 1;
  ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
  ctx.fillRect(px, fy, pw, 9);
  ctx.fillStyle = ready ? '#9ef6ff' : '#3fb4e8';
  ctx.fillRect(px, fy, pw * focusPct, 9);
  ctx.strokeStyle = ready ? '#ffffff' : 'rgba(120, 200, 235, 0.5)';
  ctx.strokeRect(px, fy, pw, 9);

  ctx.fillStyle = ready ? '#ffe38a' : 'rgba(165, 215, 240, 0.78)';
  ctx.fillText(
    ready ? 'ASTRAL SEVERANCE READY  [U / E]' : `FOCUS  ${Math.floor(player.focus)}%`,
    px,
    fy + 22
  );

  // Phase 2 Air-Dash Pips / Phase 3 Gravity Indicator
  if (stage.phase === 2) {
    ctx.fillStyle = 'rgba(160, 232, 255, 0.85)';
    ctx.fillText(`AIR DASH`, px + pw + 18, py + 9);
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < player.airDashes ? '#5ce6ff' : 'rgba(92, 230, 255, 0.2)';
      ctx.fillRect(px + pw + 82 + i * 20, py + 1, 14, 9);
    }
  } else if (stage.phase === 3) {
    const gm = stage.getGravityMode();
    ctx.fillStyle = '#ffe38a';
    ctx.fillText(`GRAVITY: ${gm.label}`, px + pw + 18, py + 9);
    ctx.fillStyle = 'rgba(215, 230, 245, 0.72)';
    const hint = gm.gx !== 0 ? '[W/S] Wall Run · [Space] Kick Off' : '[A/D] Run · [Space] Jump';
    ctx.fillText(hint, px + pw + 18, fy + 8);
  }

  // === TOP RIGHT: MODE BADGE & QUICK BUTTON HINTS ===
  ctx.textAlign = 'right';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  if (demoMode) {
    const badgeW = 248;
    ctx.fillStyle = 'rgba(14, 24, 42, 0.84)';
    ctx.fillRect(VIEW_W - badgeW - 22, 16, badgeW, 28);
    ctx.strokeStyle = COLORS.playerCyan;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(VIEW_W - badgeW - 22, 16, badgeW, 28);
    ctx.fillStyle = '#8ef0ff';
    ctx.fillText('DEMO AI ACTIVE · [KEY] TAKE OVER', VIEW_W - 32, 34);
  }

  ctx.fillStyle = 'rgba(198, 212, 232, 0.65)';
  const muteLabel = game.audio.muted ? 'MUTED' : 'SFX/BGM';
  ctx.fillText(`[O] COMFORT  [M] ${muteLabel}  [F3] DEBUG`, VIEW_W - 24, demoMode ? 60 : 28);

  // Subtle controls legend at bottom right during play
  if (mode === 'PLAYING') {
    ctx.fillStyle = 'rgba(186, 204, 224, 0.56)';
    ctx.fillText('WASD Move · SPACE Jump · J/LMB Combo · L/RMB Parry (Gold) · SHIFT Dodge (Crimson) · U/E Special', VIEW_W - 24, VIEW_H - 18);
  }
  } // end if (mode !== 'TITLE')

  // === TRANSITION CINEMATIC SUBTITLE & SKIP PROMPT ===
  if (mode === 'TRANSITION' && transition) {
    ctx.textAlign = 'center';
    const title = transition.kind === 'p1to2' ? 'THE SANCTUM SHATTERS' : 'THE ORRERY AWAKENS';
    const sub = transition.kind === 'p1to2'
      ? 'Phase II — Shattered Freefall'
      : 'Phase III — The Tilted Orrery';
    ctx.font = '700 22px "Palatino Linotype", Georgia, serif';
    ctx.fillStyle = 'rgba(255, 232, 175, 0.92)';
    ctx.fillText(title, VIEW_W * 0.5, VIEW_H - 72);
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(170, 225, 250, 0.82)';
    ctx.fillText(sub, VIEW_W * 0.5, VIEW_H - 48);

    if (transition.skippable) {
      ctx.fillStyle = 'rgba(255, 227, 138, 0.92)';
      ctx.fillText('[SPACE / ESC] SKIP (SEEN SHORT VERSION)', VIEW_W * 0.5, VIEW_H - 22);
    }
  }

  // === DEATH OVERLAY (< 2s AUTO-RESTART + INSTANT [R / SPACE]) ===
  if (mode === 'DEFEAT') {
    ctx.fillStyle = 'rgba(12, 4, 10, 0.55)';
    ctx.fillRect(0, VIEW_H * 0.36, VIEW_W, 146);
    ctx.textAlign = 'center';
    ctx.font = '700 34px "Palatino Linotype", Georgia, serif';
    ctx.fillStyle = '#ff547a';
    ctx.fillText('FALLEN', VIEW_W * 0.5, VIEW_H * 0.36 + 52);

    const rem = Math.max(0, 1.5 - deathTimer);
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#f5dce4';
    ctx.fillText(`RESTARTING IN ${rem.toFixed(1)}s  ·  [R / SPACE] INSTANT RETRY`, VIEW_W * 0.5, VIEW_H * 0.36 + 88);

    const prog = clamp(deathTimer / 1.5, 0, 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(VIEW_W * 0.5 - 160, VIEW_H * 0.36 + 106, 320, 6);
    ctx.fillStyle = '#ffe38a';
    ctx.fillRect(VIEW_W * 0.5 - 160, VIEW_H * 0.36 + 106, 320 * (1 - prog), 6);
  }

  // === VICTORY SUMMARY OVERLAY (Transparent over peaceful Zero-G Orrery) ===
  if (mode === 'VICTORY') {
    const cx = VIEW_W * 0.5;
    const cy = VIEW_H * 0.5;
    ctx.fillStyle = 'rgba(8, 10, 22, 0.78)';
    ctx.fillRect(cx - 260, cy - 162, 520, 316);
    ctx.strokeStyle = COLORS.parryGold;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 260, cy - 162, 520, 316);

    ctx.textAlign = 'center';
    ctx.font = '700 32px "Palatino Linotype", Georgia, serif';
    ctx.fillStyle = '#ffe7a6';
    ctx.fillText('SOLVANE VANQUISHED', cx, cy - 112);

    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#8ef0ff';
    ctx.fillText('THE THREEFOLD SPIRE FALLS SILENT', cx, cy - 84);

    const mins = Math.floor(stats.elapsed / 60);
    const secs = (stats.elapsed % 60).toFixed(1).padStart(4, '0');
    const rows = [
      ['CLEAR TIME', `${mins}:${secs}`],
      ['PARRIES LANDED', `${stats.parries}  (MAX CHAIN x${stats.maxParryChain})`],
      ['PERFECT DODGES', `${stats.perfectDodges}`],
      ['SPECIALS USED', `${stats.specialsUsed}`],
      ['DAMAGE TAKEN', `${Math.round(stats.damageTaken)}`],
    ];
    ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    rows.forEach(([k, v], i) => {
      const ry = cy - 42 + i * 28;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(205, 220, 240, 0.78)';
      ctx.fillText(k, cx - 200, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff1c8';
      ctx.fillText(v, cx + 200, ry);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe38a';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('[R / SPACE] FIGHT AGAIN', cx, cy + 126);
  }

  // === TITLE OVERLAY (Only on manual fresh start before first input; ?demo=1 & ?phase=2/3 enter live!) ===
  if (mode === 'TITLE') {
    const cx = VIEW_W * 0.5;
    ctx.fillStyle = 'rgba(6, 8, 18, 0.54)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.textAlign = 'center';
    ctx.font = '700 48px "Palatino Linotype", "Book Antiqua", Georgia, serif';
    ctx.fillStyle = '#ffe8ae';
    ctx.fillText('SOLVANE', cx, 244);

    ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#8ceeff';
    ctx.fillText('THE THREEFOLD SPIRE  ·  THREE-PHASE BOSS ENCOUNTER', cx, 282);

    ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(232, 238, 248, 0.9)';
    ctx.fillText('GOLD GLINT = PARRY [L / RMB]    ·    CRIMSON RUNE = DODGE [SHIFT / K]', cx, 356);
    ctx.fillText('WASD / ARROWS Move   ·   SPACE Jump   ·   J / LMB Combo   ·   U / E Special', cx, 386);

    const pulse = 0.65 + 0.35 * Math.sin(stage.time * 4.5);
    ctx.globalAlpha = pulse;
    ctx.font = '700 18px "Palatino Linotype", Georgia, serif';
    ctx.fillStyle = '#ffe38a';
    ctx.fillText('PRESS SPACE OR CLICK TO BEGIN', cx, 464);
    ctx.globalAlpha = 1;
  }

  // === COMFORT / ACCESSIBILITY MODAL ([O]) ===
  if (game.settingsOpen) {
    _renderSettingsModal(ctx, game.settings);
  }

  // === F3 DEBUG TELEMETRY PANEL ===
  if (game.debugOverlay) {
    _renderDebugPanel(ctx, game);
  }

  ctx.restore();
}

function _renderSettingsModal(ctx, settings) {
  const cx = VIEW_W * 0.5;
  const cy = VIEW_H * 0.5;
  ctx.fillStyle = 'rgba(7, 10, 22, 0.90)';
  ctx.fillRect(cx - 240, cy - 140, 480, 280);
  ctx.strokeStyle = COLORS.parryGold;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 240, cy - 140, 480, 280);

  ctx.textAlign = 'center';
  ctx.font = '700 18px "Palatino Linotype", Georgia, serif';
  ctx.fillStyle = '#ffe38a';
  ctx.fillText('COMFORT & ACCESSIBILITY [O / ESC]', cx, cy - 102);

  const items = [
    [`[1] Screen Shake Intensity`, `${Math.round(settings.shakeScale * 100)}%`],
    [`[2] Flash & Impact Frame`, `${Math.round(settings.flashScale * 100)}%`],
    [`[3] Phase 3 Camera Tilt`, settings.tiltScale >= 0.9 ? 'FULL' : 'REDUCED'],
    [`[M] Sound & Music`, settings.muted ? 'MUTED' : 'ON'],
  ];
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  items.forEach(([label, val], i) => {
    const y = cy - 48 + i * 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#dce7f5';
    ctx.fillText(label, cx - 196, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7ae8ff';
    ctx.fillText(val, cx + 196, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200, 215, 232, 0.72)';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('Press 1 / 2 / 3 / M to toggle · Press O or ESC to close', cx, cy + 112);
}

function _renderDebugPanel(ctx, game) {
  const { player, boss, stage, camera, input, audio, vfx, mode, fps } = game;
  const buf = input.getDebugSnapshot();
  const clk = audio.getClockState();
  const lastCont = camera.continuityLog.length ? camera.continuityLog[camera.continuityLog.length - 1] : null;

  const x = 14;
  const y = 78;
  const w = 368;
  const h = 302;

  ctx.fillStyle = 'rgba(5, 8, 16, 0.84)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(92, 230, 255, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);

  ctx.textAlign = 'left';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  let ly = y + 18;
  const line = (text, color = '#d8ebff') => {
    ctx.fillStyle = color;
    ctx.fillText(text, x + 10, ly);
    ly += 15;
  };

  line(`[F3] DEBUG TELEMETRY   FPS: ${Math.round(fps)}   MODE: ${mode}`, '#7ae8ff');
  line(`PHASE: ${stage.phase}   GRAVITY: ${stage.getGravityMode().label} (${stage.gx.toFixed(2)}, ${stage.gy.toFixed(2)})`, '#ffe38a');
  line(`PLAYER: ${player.state} [${player.surface}] pos=(${Math.round(player.x)},${Math.round(player.y)}) v=(${Math.round(player.vx)},${Math.round(player.vy)})`);
  line(`BOSS:   ${boss.state} ${boss.attackName || '-'} HP=${Math.round(boss.hp)} POST=${Math.round(boss.posture)} pos=(${Math.round(boss.x)},${Math.round(boss.y)})`);

  // iFrames bar
  const ifMs = Math.round(player.iFrames * 1000);
  line(`iFRAMES: ${ifMs} ms ${player.isInvincible() ? '[ACTIVE]' : ''}`, player.isInvincible() ? '#00f6ff' : '#8ea2b8');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 10, ly - 10, 200, 5);
  ctx.fillStyle = '#00f6ff';
  ctx.fillRect(x + 10, ly - 10, 200 * clamp(player.iFrames / 0.35, 0, 1), 5);
  ly += 4;

  // Parry window bar
  const pMs = Math.round(player.parryTimer * 1000);
  line(`PARRY:   ${pMs} ms ${player.isParryActive() ? '[ACTIVE]' : ''}  RIPOSTE: ${Math.round(player.riposteTimer * 1000)}ms`, player.isParryActive() ? '#ffe38a' : '#8ea2b8');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 10, ly - 10, 200, 5);
  ctx.fillStyle = '#ffe38a';
  ctx.fillRect(x + 10, ly - 10, 200 * clamp(player.parryTimer / PLAYER_CONFIG.parryActive, 0, 1), 5);
  ly += 4;

  // Input Buffer queue + transition latch indicator
  const bufStr = buf.items.length
    ? buf.items.map((b) => `${b.action}(${b.ttlMs}ms${b.latched ? ':LATCH' : ''})`).join(', ')
    : '(empty)';
  line(`BUFFER${buf.frozen ? ' [FROZEN]' : ''}: ${bufStr}`, buf.frozen ? '#ffe38a' : '#a6f2c2');
  if (buf.lastConsumed) {
    line(`LAST CONSUMED: ${buf.lastConsumed.action}${buf.lastConsumed.wasLatched ? ' (FROM PRE-TRANSITION!)' : ''}`, '#7ae8ff');
  }

  // Camera & Continuity Delta
  line(`CAM: (${camera.x.toFixed(1)},${camera.y.toFixed(1)}) z=${camera.getEffectiveZoom().toFixed(2)} rot=${camera.angleDeg.toFixed(1)}°`);
  if (lastCont) {
    line(`TRANSITION Δ: cam=${lastCont.camDelta.toFixed(3)}px player=${lastCont.playerDelta.toFixed(3)}px`, '#5effa8');
  }

  // WebAudio measure-boundary clock
  line(`AUDIO: ${clk.bpm}BPM Bar ${clk.bar}:${clk.beat} (step ${clk.step}) P${clk.activePhase}->P${clk.queuedPhase}`, '#ffd599');
  line(`HITSTOP: ${Math.round(vfx.hitstop * 1000)}ms  SLOW: ${vfx.slowScale.toFixed(2)}x  HITBOXES: ${boss.hitboxes.length}`, '#b4c6dc');
  line(`LEGEND: Green=Hurt Cyan=iFrame Gold=Parry Red=Unparry`, '#9ab0c8');
}

module.exports = { renderDebugWorld, renderHUD };
