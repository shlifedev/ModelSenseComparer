// Crisp arcade HUD renderer for each side-by-side client canvas:
// Health bars with smooth red drain trails, Super meter with MAX pulse,
// round pips, timer, combo counter with scaling %, round banners, and netcode status pill.

import {
  VIEW_W,
  VIEW_H,
  SUPER_MAX_METER,
  ROUND_INTRO,
  ROUND_KO_SLOW,
  ROUND_OVER,
} from '../core/constants.js';
import { formatHash } from '../core/hash.js';
import { getCharacter } from '../sim/frameData.js';
import { getComboScalePct } from '../sim/fighter.js';

export class HudTracker {
  constructor() {
    this.drainHp = [1000, 1000];
  }

  reset(simState) {
    this.drainHp = [simState.fighters[0].hp, simState.fighters[1].hp];
  }

  update(simState) {
    for (let i = 0; i < 2; i++) {
      const hp = simState.fighters[i].hp;
      if (this.drainHp[i] < hp) {
        this.drainHp[i] = hp;
      } else if (this.drainHp[i] > hp) {
        this.drainHp[i] = Math.max(hp, this.drainHp[i] - Math.max(2, (this.drainHp[i] - hp) * 0.12));
      }
    }
  }
}

export function renderHud(ctx, simState, hudTracker, telemetry, peerSynced) {
  hudTracker.update(simState);
  const f0 = simState.fighters[0];
  const f1 = simState.fighters[1];
  const c0 = getCharacter(f0.charId);
  const c1 = getCharacter(f1.charId);

  ctx.save();

  // === TOP HEALTH BARS ===
  const barY = 18;
  const barW = 248;
  const barH = 16;
  const p1X = 24;
  const p2X = VIEW_W - 24 - barW;

  // P1 Bar (drains right-to-left toward center)
  drawHealthBar(ctx, p1X, barY, barW, barH, f0.hp / f0.maxHp, hudTracker.drainHp[0] / f0.maxHp, c0.palette.primary, true);
  // P2 Bar (drains left-to-right toward center)
  drawHealthBar(ctx, p2X, barY, barW, barH, f1.hp / f1.maxHp, hudTracker.drainHp[1] / f1.maxHp, c1.palette.primary, false);

  // Center Timer Box
  const secs = Math.min(99, Math.ceil(simState.roundTimer / 60));
  ctx.fillStyle = '#0c1324';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(VIEW_W * 0.5 - 26, 12, 52, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = secs <= 15 ? '#f87171' : '#f8fafc';
  ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs).padStart(2, '0'), VIEW_W * 0.5, 36);

  // Fighter names & round pips
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${c0.name}  `, p1X, barY + barH + 13);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${f0.hp}/${f0.maxHp}`, p1X + 46, barY + barH + 13);
  drawRoundPips(ctx, p1X + barW - 28, barY + barH + 9, simState.scores[0], true);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(c1.name, p2X + barW, barY + barH + 13);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${f1.hp}/${f1.maxHp}`, p2X + barW - 56, barY + barH + 13);
  drawRoundPips(ctx, p2X + 10, barY + barH + 9, simState.scores[1], false);

  // === COMBO COUNTERS ===
  if (f1.comboCount >= 2) {
    drawComboBanner(ctx, 26, 86, f1.comboCount, f1.comboDamage, getComboScalePct(f1), c0.palette.accent, 'left');
  }
  if (f0.comboCount >= 2) {
    drawComboBanner(ctx, VIEW_W - 26, 86, f0.comboCount, f0.comboDamage, getComboScalePct(f0), c1.palette.accent, 'right');
  }

  // === BOTTOM SUPER METER BARS ===
  const meterY = VIEW_H - 28;
  const meterW = 224;
  drawSuperMeter(ctx, 24, meterY, meterW, 12, f0.meter / SUPER_MAX_METER, c0.palette, simState.frame, true);
  drawSuperMeter(ctx, VIEW_W - 24 - meterW, meterY, meterW, 12, f1.meter / SUPER_MAX_METER, c1.palette, simState.frame, false);

  // === CLIENT NETCODE MINI BADGE (bottom center) ===
  ctx.textAlign = 'center';
  const badgeW = 152;
  const badgeX = VIEW_W * 0.5 - badgeW * 0.5;
  const badgeY = VIEW_H - 34;
  ctx.fillStyle = 'rgba(9, 14, 26, 0.84)';
  ctx.strokeStyle = peerSynced ? 'rgba(34, 197, 94, 0.5)' : 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, 26, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = telemetry.id === 0 ? '#f87171' : '#38bdf8';
  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `${telemetry.id === 0 ? 'CLIENT A (P1)' : 'CLIENT B (P2)'}  D:${telemetry.inputDelay}f  RB:${telemetry.lastRollbackDepth}f`,
    VIEW_W * 0.5,
    badgeY + 11
  );
  ctx.fillStyle = peerSynced ? '#4ade80' : '#fbbf24';
  ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `F:${telemetry.confirmedFrame} #${formatHash(telemetry.lastConfirmedHash)}`,
    VIEW_W * 0.5,
    badgeY + 21
  );

  // === ROUND BANNERS ===
  if (simState.roundPhase === ROUND_INTRO) {
    const label = simState.phaseTimer > 16 ? `ROUND ${simState.round}` : 'FIGHT!';
    drawCenterBanner(ctx, label, simState.phaseTimer > 16 ? '#f8fafc' : '#ffb703');
  } else if (simState.roundPhase === ROUND_KO_SLOW) {
    drawCenterBanner(ctx, 'K.O.!', '#ff4d6d');
  } else if (simState.roundPhase === ROUND_OVER) {
    const winLabel =
      simState.winner === 0
        ? `${c0.name} WINS`
        : simState.winner === 1
          ? `${c1.name} WINS`
          : 'DRAW';
    drawCenterBanner(ctx, winLabel, '#64dfdf');
  }

  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, h, ratio, drainRatio, color, fromRight) {
  const r = Math.max(0, Math.min(1, ratio));
  const dr = Math.max(r, Math.min(1, drainRatio));

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x, y, w, h);

  // Red drain trail
  ctx.fillStyle = '#b91c1c';
  const dw = w * dr;
  ctx.fillRect(fromRight ? x + w - dw : x, y + 1, dw, h - 2);

  // Active HP fill
  const hw = w * r;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, r < 0.25 ? '#fbbf24' : '#f8fafc');
  g.addColorStop(0.25, r < 0.25 ? '#ef4444' : color);
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(fromRight ? x + w - hw : x, y + 1, hw, h - 2);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

function drawRoundPips(ctx, x, y, score, isP1) {
  for (let i = 0; i < 2; i++) {
    const px = isP1 ? x + i * 14 : x + i * 14;
    ctx.beginPath();
    ctx.arc(px, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = i < score ? '#ffb703' : '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawSuperMeter(ctx, x, y, w, h, ratio, pal, frame, isP1) {
  const r = Math.max(0, Math.min(1, ratio));
  const full = r >= 0.999;

  ctx.fillStyle = '#0b1120';
  ctx.fillRect(x, y, w, h);

  const fw = w * r;
  const pulse = full ? 0.72 + Math.sin(frame * 0.25) * 0.28 : 1;
  ctx.fillStyle = full ? pal.accent : pal.primary;
  ctx.globalAlpha = pulse;
  ctx.fillRect(isP1 ? x : x + w - fw, y + 1, fw, h - 2);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = full ? '#fef08a' : '#475569';
  ctx.lineWidth = full ? 1.8 : 1.2;
  ctx.strokeRect(x, y, w, h);

  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = isP1 ? 'left' : 'right';
  ctx.fillStyle = full ? '#fef08a' : '#cbd5e1';
  const txt = full ? 'SUPER MAX // 236236+H' : `SUPER ${Math.floor(r * 100)}%`;
  ctx.fillText(txt, isP1 ? x + 4 : x + w - 4, y - 3);
}

function drawComboBanner(ctx, x, y, hits, dmg, scalePct, accent, align) {
  ctx.save();
  ctx.textAlign = align;
  ctx.fillStyle = accent;
  ctx.font = '900 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${hits} HITS!`, x, y);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${dmg} DMG (Scale ${scalePct}%)`, x, y + 14);
  ctx.restore();
}

function drawCenterBanner(ctx, text, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
  ctx.fillRect(0, VIEW_H * 0.5 - 32, VIEW_W, 56);
  ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#000000';
  ctx.fillText(text, VIEW_W * 0.5 + 2, VIEW_H * 0.5 + 9);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W * 0.5, VIEW_H * 0.5 + 7);
  ctx.restore();
}
