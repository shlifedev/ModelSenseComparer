// High-craft 60fps Canvas renderer for the Nocturne Carillon Astral Bell Summon Ritual.
// Renders: Belfry Sanctuary, first 1-second subtle tells, analog pendulum striker physics,
// mid-stage Chladni resonance waves, glowing fracture cleave, fakeout silence reversal,
// 10-chime carillon arc cascade, 10th-slot 5★ convergence finale, 5★ exclusive cinematics,
// interactive parallax single-character reveal, and demo ghost-hand cursor.

import { PHASE, TIMINGS } from './ritualStateMachine.js';
import { getCharacterById } from './characters.js';
import { drawCharacterFitted } from './illustrations.js';
import { renderFiveStarCinematic } from './cinematics.js';

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t) {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function hash(i) {
  const x = Math.sin(i * 91.3 + 47.9) * 43758.5453123;
  return x - Math.floor(x);
}

const RARITY_COLORS = {
  3: { main: '#60a5fa', light: '#e2e8f0', deep: '#1e3a8a', glow: 'rgba(96, 165, 250, 0.55)' },
  4: { main: '#a855f7', light: '#f3e8ff', deep: '#4c1d95', glow: 'rgba(168, 85, 247, 0.72)' },
  5: { main: '#fbbf24', light: '#fffbeb', deep: '#92400e', glow: 'rgba(251, 191, 36, 0.85)' }
};

export class RitualRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 390;
    this.height = 844;
    this.dpr = 1;

    this.ambientTimeMs = 0;
    this.parallaxX = 0; // -1..1
    this.parallaxY = 0; // -1..1
    this.swipeTrail = []; // recent cleave pointer points { x, y, life }
    this.cutsceneBeatsFired = new Set();
    this.lastCutsceneKey = null;
  }

  resize(cssWidth, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(280, Math.round(cssWidth));
    this.height = Math.max(480, Math.round(cssHeight));
    this.dpr = dpr;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
  }

  setParallax(nx, ny) {
    this.parallaxX = Math.max(-1, Math.min(1, nx));
    this.parallaxY = Math.max(-1, Math.min(1, ny));
  }

  addSwipePoint(x, y) {
    this.swipeTrail.push({ x, y, life: 1.0 });
    if (this.swipeTrail.length > 26) this.swipeTrail.shift();
  }

  clearSwipeTrail() {
    this.swipeTrail.length = 0;
  }

  /**
   * Returns normalized interactive hit regions so pointer handlers match drawn geometry precisely.
   */
  getInteractiveZones() {
    const W = this.width;
    const H = this.height;
    return {
      strikerRestX: W * 0.5,
      strikerRestY: H * 0.71,
      strikerMaxDragY: H * 0.16,
      strikerHitRadius: Math.max(44, W * 0.14),
      bellCenterX: W * 0.5,
      bellCenterY: H * 0.40,
      bellHitRadius: Math.max(82, W * 0.27)
    };
  }

  render(machine, dtMs, onCinematicBeat) {
    this.ambientTimeMs += dtMs;
    for (let i = this.swipeTrail.length - 1; i >= 0; i--) {
      this.swipeTrail[i].life -= dtMs / 340;
      if (this.swipeTrail[i].life <= 0) this.swipeTrail.splice(i, 1);
    }

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (machine.phase === PHASE.CINEMATIC_5STAR && machine.activeCutsceneItem) {
      const cutKey = `${machine.outcome.id}_${machine.activeCutsceneItem.slotIndex}_${machine.activeCutsceneItem.characterId}`;
      if (this.lastCutsceneKey !== cutKey) {
        this.lastCutsceneKey = cutKey;
        this.cutsceneBeatsFired.clear();
      }
      renderFiveStarCinematic(
        ctx,
        W,
        H,
        machine.activeCutsceneItem.characterId,
        machine.cutsceneElapsedMs,
        machine.cutsceneDurationMs,
        this.cutsceneBeatsFired,
        onCinematicBeat
      );
      ctx.restore();
      return;
    }

    this.lastCutsceneKey = null;

    if (machine.phase === PHASE.RESULT && machine.outcome) {
      if (machine.outcome.count === 1) {
        this._renderSingleReveal(ctx, W, H, machine.outcome.items[0]);
      } else {
        this._renderTenResultBackdrop(ctx, W, H, machine.outcome.highestRarity);
      }
      ctx.restore();
      return;
    }

    if (machine.phase === PHASE.TEN_CASCADE || machine.phase === PHASE.TEN_FINAL_CONVERGENCE) {
      this._renderTenCascade(ctx, W, H, machine);
      if (machine.demoHand.active) {
        this._renderDemoHand(ctx, W, H, machine.demoHand);
      }
      ctx.restore();
      return;
    }

    // Main Belfry Sanctuary + Interactive Astral Bell Ritual (IDLE, AWAIT_PULL, STRIKE_SWING, RESONANCE_BUILD, AWAIT_CLEAVE, FAKEOUT_TWIST, SHATTER_BURST)
    this._renderBelfryRitual(ctx, W, H, machine);

    // Glowing slash trail when user swipes to cleave
    if (this.swipeTrail.length > 1) {
      this._renderSwipeTrail(ctx, machine.outcome ? machine.outcome.bellPreviewRarity : 3);
    }

    // Demo ghost-hand indicator
    if (machine.demoHand.active) {
      this._renderDemoHand(ctx, W, H, machine.demoHand);
    }

    ctx.restore();
  }

  // ============================================================================
  // BELFRY SANCTUARY & ASTRAL BELL RITUAL
  // ============================================================================
  _renderBelfryRitual(ctx, W, H, machine) {
    const cx = W * 0.5;
    const bellY = H * 0.40;
    const s = this.ambientTimeMs / 1000;
    const outcome = machine.outcome;
    const previewRarity = outcome ? outcome.bellPreviewRarity : 3;
    const isFakeout = outcome ? outcome.bellIsFakeout : false;
    const phase = machine.phase;
    const pMs = machine.phaseElapsedMs;
    const rMs = machine.ritualElapsedMs;

    // Determine active visual rarity color (flips to gold during FAKEOUT_TWIST climax!)
    let activeRarity = previewRarity;
    let fakeoutFreeze = false;
    let fakeoutFlipProgress = 0;
    if (phase === PHASE.FAKEOUT_TWIST) {
      if (pMs >= TIMINGS.FAKEOUT_FREEZE_START_MS && pMs < TIMINGS.FAKEOUT_SHATTER_MS) {
        fakeoutFreeze = true;
      } else if (pMs >= TIMINGS.FAKEOUT_SHATTER_MS) {
        activeRarity = 5;
        fakeoutFlipProgress = clamp01((pMs - TIMINGS.FAKEOUT_SHATTER_MS) / (TIMINGS.FAKEOUT_TWIST_MS - TIMINGS.FAKEOUT_SHATTER_MS));
      }
    }
    const col = RARITY_COLORS[activeRarity] || RARITY_COLORS[3];

    // Impact shake during strike & shatter
    let shakeX = 0;
    let shakeY = 0;
    if (phase === PHASE.STRIKE_SWING && pMs >= TIMINGS.STRIKE_IMPACT_MS) {
      const k = 1 - clamp01((pMs - TIMINGS.STRIKE_IMPACT_MS) / 180);
      shakeX = Math.sin(pMs * 0.25) * 9 * k;
      shakeY = Math.cos(pMs * 0.31) * 7 * k;
    } else if (phase === PHASE.SHATTER_BURST) {
      const k = 1 - clamp01(pMs / 300);
      shakeX = Math.sin(pMs * 0.22) * 10 * k;
      shakeY = Math.cos(pMs * 0.27) * 8 * k;
    } else if (phase === PHASE.FAKEOUT_TWIST && fakeoutFlipProgress > 0 && fakeoutFlipProgress < 0.45) {
      const k = 1 - fakeoutFlipProgress / 0.45;
      shakeX = Math.sin(pMs * 0.28) * 14 * k;
      shakeY = Math.cos(pMs * 0.33) * 11 * k;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Nocturnal Observatory Dome Sky
    const bgGrad = ctx.createRadialGradient(cx, bellY * 0.85, 16, cx, H * 0.5, H * 0.85);
    if (fakeoutFreeze) {
      bgGrad.addColorStop(0, '#140c1f');
      bgGrad.addColorStop(1, '#040307');
    } else if ((phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.SHATTER_BURST) && activeRarity === 5) {
      bgGrad.addColorStop(0, '#451a03');
      bgGrad.addColorStop(0.45, '#17111c');
      bgGrad.addColorStop(1, '#05070e');
    } else if ((phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE) && activeRarity === 4) {
      bgGrad.addColorStop(0, '#2e1065');
      bgGrad.addColorStop(0.5, '#100c22');
      bgGrad.addColorStop(1, '#05070e');
    } else {
      bgGrad.addColorStop(0, '#152038');
      bgGrad.addColorStop(0.52, '#0a0f1d');
      bgGrad.addColorStop(1, '#04060b');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // 2. Mid-stage 5★ Observatory Dome Shutters Opening to Reveal Solar Eclipse!
    if (
      activeRarity === 5 &&
      (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.SHATTER_BURST || fakeoutFlipProgress > 0)
    ) {
      const openT = fakeoutFlipProgress > 0
        ? easeOutCubic(fakeoutFlipProgress * 1.4)
        : phase === PHASE.RESONANCE_BUILD
        ? easeOutCubic(pMs / 850)
        : 1;
      const eclipseGlow = ctx.createRadialGradient(cx, bellY - 36, 12, cx, bellY - 36, W * 0.68);
      eclipseGlow.addColorStop(0, `rgba(255, 251, 235, ${0.85 * openT})`);
      eclipseGlow.addColorStop(0.32, `rgba(251, 191, 36, ${0.52 * openT})`);
      eclipseGlow.addColorStop(0.7, `rgba(234, 88, 12, ${0.18 * openT})`);
      eclipseGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = eclipseGlow;
      ctx.beginPath();
      ctx.arc(cx, bellY - 36, W * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Architectural Gothic Observatory Arches & Degree Arc
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 178, 110, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, H * 0.42, W * 0.46, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, H * 0.42, W * 0.39, Math.PI * 0.95, Math.PI * 2.05);
    ctx.stroke();
    // Subtle vertical dome ribs
    for (const rx of [-0.42, -0.25, 0.25, 0.42]) {
      ctx.beginPath();
      ctx.moveTo(cx + W * rx, 0);
      ctx.quadraticCurveTo(cx + W * rx * 0.85, H * 0.45, cx + W * rx * 1.15, H);
      ctx.stroke();
    }
    ctx.restore();

    // 4. FIRST 1-SECOND SUBTLE TELLS (Dust gravity, upward embers, faint golden comet!)
    const inFirstSecondRitual = phase === PHASE.AWAIT_PULL;
    if (inFirstSecondRitual && previewRarity === 5 && rMs >= 160 && rMs <= 1250) {
      // Subtle Tell (5★): Slender golden comet arcs softly across upper observatory vault!
      const ct = clamp01((rMs - 160) / 860);
      const cometX = W * (0.14 + ct * 0.72);
      const cometY = H * (0.14 - Math.sin(ct * Math.PI) * 0.055);
      const tailX = cometX - 44;
      const tailY = cometY + 10;
      const cometGrad = ctx.createLinearGradient(cometX, cometY, tailX, tailY);
      cometGrad.addColorStop(0, `rgba(255, 251, 235, ${Math.sin(ct * Math.PI) * 0.75})`);
      cometGrad.addColorStop(0.4, `rgba(251, 191, 36, ${Math.sin(ct * Math.PI) * 0.45})`);
      cometGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.strokeStyle = cometGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cometX, cometY);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }

    // Starlight Dust Motes with Rarity-Specific 1st-Second Physics!
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const baseX = hash(i * 3 + 1) * W;
      const baseY = hash(i * 3 + 2) * H;
      const spd = 14 + hash(i * 3 + 3) * 24;
      let y;
      let fillStyle = 'rgba(214, 198, 170, 0.36)';

      if (inFirstSecondRitual && previewRarity === 5 && rMs >= 220) {
        // 5★ Subtle Tell: Gravity reverses after 0.22s — ALL dust pauses then lifts upward!
        const liftSec = Math.max(0, (rMs - 320) / 1000);
        y = ((baseY - liftSec * spd * 1.45) % H + H) % H;
        fillStyle = i % 4 === 0 ? 'rgba(253, 230, 138, 0.62)' : 'rgba(226, 232, 240, 0.42)';
      } else if (inFirstSecondRitual && previewRarity === 4 && i % 6 === 0) {
        // 4★ (and 5★ Fakeout) Subtle Tell: ~16% of motes are lavender-gold embers drifting UPWARD!
        y = ((baseY - s * spd * 1.15) % H + H) % H;
        fillStyle = 'rgba(216, 180, 254, 0.62)';
      } else {
        // Default / 3★: serene downward snowfall drift
        y = (baseY + s * spd) % H;
      }

      // Pull tension subtly draws dust inward toward the bell!
      const pullBias = machine.pullProgress * 0.22;
      const x = baseX + (cx - baseX) * pullBias + Math.sin(s * 1.1 + i) * 7;
      const r = 1 + hash(i * 5) * 1.8;
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Rotating Brass Armillary Celestial Rings surrounding the Bell
    const armillarySpeed = 0.22 + machine.pullProgress * 2.4 + (phase === PHASE.RESONANCE_BUILD ? 1.4 : 0);
    // 4★ 1st-second subtle tell: brief counter-rotation stutter on outer ring at 0.35s–0.65s
    const stutter = inFirstSecondRitual && previewRarity === 4 && rMs > 340 && rMs < 640
      ? -Math.sin(((rMs - 340) / 300) * Math.PI) * 0.22
      : 0;

    ctx.save();
    ctx.translate(cx, bellY);
    const ringScale = phase === PHASE.SHATTER_BURST ? 1 + easeOutCubic(pMs / TIMINGS.SHATTER_BURST_MS) * 0.45 : 1;
    const ringAlpha = phase === PHASE.SHATTER_BURST ? 1 - easeOutCubic(pMs / TIMINGS.SHATTER_BURST_MS) : 1;
    ctx.scale(ringScale, ringScale);
    ctx.globalAlpha = ringAlpha;

    const r1 = Math.min(W * 0.34, 140);
    const r2 = r1 * 0.82;
    const ringTint = (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || fakeoutFlipProgress > 0)
      ? col.main
      : '#c9a66b';

    // Outer engraved brass armillary ring
    ctx.save();
    ctx.rotate(s * armillarySpeed + stutter);
    ctx.strokeStyle = ringTint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r1, 0, Math.PI * 2);
    ctx.stroke();
    for (let t = 0; t < 24; t++) {
      const a = (t / 24) * Math.PI * 2;
      const tickLen = t % 6 === 0 ? 10 : 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r1 - tickLen), Math.sin(a) * (r1 - tickLen));
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Inner counter-rotating elliptical orbital ring
    ctx.save();
    ctx.rotate(-s * armillarySpeed * 0.72 + 0.5);
    ctx.strokeStyle = 'rgba(235, 210, 162, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r2, r2 * 0.42, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r2, r2 * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Mid-Stage Strong Signal: Standing Chladni Resonance Geometry Waves!
    if (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || (phase === PHASE.FAKEOUT_TWIST && !fakeoutFreeze)) {
      const bloomT = phase === PHASE.RESONANCE_BUILD ? easeOutCubic(pMs / 750) : 1;
      const wavePulse = 1 + Math.sin(s * 6) * 0.04;
      const waves = activeRarity === 5 ? 3 : activeRarity === 4 ? 2 : 1;
      for (let w = 0; w < waves; w++) {
        ctx.save();
        ctx.rotate(s * (w % 2 === 0 ? 0.35 : -0.28) + w * 0.5);
        ctx.strokeStyle = w === 0 ? col.light : col.main;
        ctx.globalAlpha = (0.65 - w * 0.16) * bloomT;
        ctx.lineWidth = 2.2 - w * 0.4;
        const rad = r1 * (1.06 + w * 0.22) * bloomT * wavePulse;
        const sides = activeRarity === 5 ? 8 : activeRarity === 4 ? 6 : 3;
        ctx.beginPath();
        for (let k = 0; k <= sides; k++) {
          const ang = (k / sides) * Math.PI * 2;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      // Expanding sonic ring shockwaves from impact
      if (phase === PHASE.RESONANCE_BUILD) {
        const ringT = clamp01(pMs / 950);
        ctx.strokeStyle = col.light;
        ctx.globalAlpha = (1 - ringT) * 0.78;
        ctx.lineWidth = 4 * (1 - ringT);
        ctx.beginPath();
        ctx.arc(0, 0, r1 * (0.4 + ringT * 1.9), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 6. Twin Vertical Brass Suspension Chains from Vault Ceiling
    let bellSwingAngle = Math.sin(s * 0.9) * 0.015;
    if (phase === PHASE.STRIKE_SWING && pMs >= TIMINGS.STRIKE_IMPACT_MS) {
      const impS = (pMs - TIMINGS.STRIKE_IMPACT_MS) / 1000;
      bellSwingAngle = Math.sin(impS * 22) * 0.18 * Math.exp(-impS * 3.5);
    } else if (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE) {
      const dampS = (pMs + 160) / 1000;
      bellSwingAngle = Math.sin(dampS * 14) * 0.1 * Math.exp(-dampS * 1.8);
    }

    if (phase !== PHASE.SHATTER_BURST && fakeoutFlipProgress < 0.35) {
      ctx.save();
      ctx.strokeStyle = '#9c7e4c';
      ctx.lineWidth = 2.5;
      const chainShift = bellSwingAngle * 38;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 0); ctx.lineTo(cx - 14 + chainShift, bellY - 72);
      ctx.moveTo(cx + 18, 0); ctx.lineTo(cx + 14 + chainShift, bellY - 72);
      ctx.stroke();

      // 5★ 1st-second subtle tell: tiny warm amber tension sparks on chain links when pulling!
      if (inFirstSecondRitual && previewRarity === 5 && machine.pullProgress > 0.08) {
        ctx.fillStyle = '#fde68a';
        for (let k = 0; k < 4; k++) {
          const sy = bellY - 82 - ((s * 90 + k * 42) % 130);
          ctx.beginPath();
          ctx.arc(cx + (k % 2 === 0 ? -15 : 15), sy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. THE SEALED ASTRAL BELL (Obsidian Glass + Engraved Antique Brass)
      ctx.translate(cx, bellY - 72);
      ctx.rotate(bellSwingAngle);
      this._drawAstralBell(ctx, 0, 72, {
        phase,
        pMs,
        rMs,
        activeRarity,
        previewRarity,
        isFakeout,
        pullProgress: machine.pullProgress,
        cleaveProgress: machine.cleaveProgress,
        fakeoutFreeze
      });
      ctx.restore();
    }

    // 8. SHATTER BURST OR FAKEOUT REVERSAL SHARDS!
    if (phase === PHASE.SHATTER_BURST || phase === PHASE.FAKEOUT_TWIST) {
      this._renderShatterEffects(ctx, cx, bellY, W, H, phase, pMs, activeRarity, fakeoutFreeze, fakeoutFlipProgress);
    }

    // 9. ANALOG PENDULUM STRIKER (Visible in IDLE, AWAIT_PULL, STRIKE_SWING)
    if (phase === PHASE.IDLE || phase === PHASE.AWAIT_PULL || phase === PHASE.STRIKE_SWING) {
      this._renderPendulumStriker(ctx, W, H, machine, previewRarity);
    }

    // 10. Diegetic Minimal Prompt Cue inside Canvas (Zero clutter!)
    if (phase === PHASE.AWAIT_PULL) {
      const pulse = 0.72 + 0.28 * Math.sin(s * 4.2);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(4, 6, 11, 0.9)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = `rgba(255, 251, 235, ${pulse})`;
      ctx.font = '600 13.5px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      const label = machine.pullProgress > 0.42
        ? '손을 놓아 성명종을 타종하세요'
        : '공명추를 아래로 당겨 타종 (또는 탭)';
      ctx.fillText(label, cx, H * 0.915);
      ctx.restore();
    } else if (phase === PHASE.AWAIT_CLEAVE || (phase === PHASE.RESONANCE_BUILD && pMs >= 550)) {
      const pulse = 0.76 + 0.24 * Math.sin(s * 6);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(4, 6, 11, 0.95)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = col.light;
      ctx.globalAlpha = pulse;
      ctx.font = '700 14.5px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      ctx.fillText('균열선을 그어 봉인 파쇄 (또는 종을 탭)', cx, H * 0.67);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawAstralBell(ctx, x, y, st) {
    const { phase, pMs, rMs, activeRarity, previewRarity, isFakeout, pullProgress, cleaveProgress, fakeoutFreeze } = st;
    const col = RARITY_COLORS[activeRarity] || RARITY_COLORS[3];
    const inResonance = phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.FAKEOUT_TWIST;
    const glowRatio = inResonance
      ? (phase === PHASE.RESONANCE_BUILD ? easeOutCubic(pMs / 750) : 1)
      : pullProgress * 0.35;

    ctx.save();
    ctx.translate(x, y);

    // Subtle interior radiance halo behind bell
    if (glowRatio > 0.04 && !fakeoutFreeze) {
      const aura = ctx.createRadialGradient(0, 6, 12, 0, 6, 118);
      aura.addColorStop(0, col.glow);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 6, 118, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bell silhouette path (classic flared astronomical cathedral bell!)
    ctx.beginPath();
    ctx.moveTo(-24, -68);
    ctx.quadraticCurveTo(0, -84, 24, -68);
    ctx.bezierCurveTo(42, -52, 46, 14, 72, 52);
    ctx.quadraticCurveTo(78, 60, 68, 66);
    ctx.quadraticCurveTo(0, 76, -68, 66);
    ctx.quadraticCurveTo(-78, 60, -72, 52);
    ctx.bezierCurveTo(-46, 14, -42, -52, -24, -68);
    ctx.closePath();

    // Bell surface gradient (obsidian glass transitioning to luminous rarity crystal during mid-stage!)
    const bellGrad = ctx.createLinearGradient(-72, -70, 72, 68);
    if (fakeoutFreeze) {
      bellGrad.addColorStop(0, '#1e132b');
      bellGrad.addColorStop(0.5, '#0d0914');
      bellGrad.addColorStop(1, '#261438');
    } else if (inResonance) {
      bellGrad.addColorStop(0, col.deep);
      bellGrad.addColorStop(0.45, '#111626');
      bellGrad.addColorStop(0.78, col.main);
      bellGrad.addColorStop(1, col.light);
    } else {
      bellGrad.addColorStop(0, '#1e273d');
      bellGrad.addColorStop(0.42, '#0b0f1b');
      bellGrad.addColorStop(0.76, '#1c2438');
      bellGrad.addColorStop(1, '#3b3228');
    }
    ctx.fillStyle = bellGrad;
    ctx.fill();

    // Engraved brass rim & crown
    ctx.strokeStyle = inResonance ? col.light : '#d6b26e';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Crown loop at top of bell
    ctx.strokeStyle = '#d6b26e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -78, 12, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Decorative equatorial engraved astrolabe bands on bell body
    ctx.strokeStyle = inResonance ? col.light : 'rgba(214, 178, 110, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-40, -14); ctx.quadraticCurveTo(0, -6, 40, -14);
    ctx.moveTo(-54, 28); ctx.quadraticCurveTo(0, 38, 54, 28);
    ctx.stroke();

    // Central celestial sigil etched on bell chest
    ctx.beginPath();
    ctx.arc(0, 8, 15, 0, Math.PI * 2);
    ctx.stroke();

    // --- FIRST 1-SECOND SUBTLE VISUAL TELLS ON BELL SURFACE ---
    if (phase === PHASE.AWAIT_PULL) {
      if (previewRarity === 4 && rMs >= 260 && rMs <= 820) {
        // 4★ (and 5★ Fakeout) Subtle Tell: faint double-glint eclipse spark on the bell crown rivet!
        const gt = Math.sin(((rMs - 260) / 560) * Math.PI);
        ctx.save();
        ctx.translate(0, -64);
        ctx.strokeStyle = `rgba(232, 121, 249, ${gt * 0.85})`;
        ctx.lineWidth = 1.8;
        const r = 9 * gt;
        ctx.beginPath();
        ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0);
        ctx.moveTo(0, -r * 1.6); ctx.lineTo(0, r * 1.6);
        ctx.stroke();
        ctx.restore();
      } else if (previewRarity === 5 && rMs >= 180 && rMs <= 1050) {
        // 5★ True Subtle Tell: Prismatic gold-teal double meniscus sheen along bell lip!
        const pt = Math.sin(clamp01((rMs - 180) / 870) * Math.PI);
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${pt * 0.78})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-64, 58); ctx.quadraticCurveTo(0, 68, 64, 58);
        ctx.stroke();
        ctx.strokeStyle = `rgba(103, 232, 249, ${pt * 0.55})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-58, 63); ctx.quadraticCurveTo(0, 73, 58, 63);
        ctx.stroke();
        ctx.restore();
      }
    }

    // --- LUMINOUS FRACTURE CLEAVE LINE (RESONANCE_BUILD -> AWAIT_CLEAVE -> FAKEOUT) ---
    if (phase === PHASE.RESONANCE_BUILD || phase === PHASE.AWAIT_CLEAVE || phase === PHASE.FAKEOUT_TWIST) {
      const crackT = phase === PHASE.RESONANCE_BUILD ? clamp01((pMs - 300) / 650) : 1;
      if (crackT > 0) {
        // Connoisseur Micro-Tell for Fakeout: hairline gold glint inside violet fracture at 720–860ms!
        const isConnoisseurGoldGlint = isFakeout && phase === PHASE.RESONANCE_BUILD && pMs >= 720 && pMs <= 860;
        const crackColor = fakeoutFreeze || isConnoisseurGoldGlint ? '#fbbf24' : col.light;
        const crackGlow = fakeoutFreeze || isConnoisseurGoldGlint ? '#fbbf24' : col.main;

        ctx.save();
        ctx.strokeStyle = crackColor;
        ctx.shadowColor = crackGlow;
        ctx.shadowBlur = fakeoutFreeze ? 24 : 14;
        ctx.lineWidth = fakeoutFreeze ? 3.8 : 2.6 + cleaveProgress * 3;
        ctx.beginPath();
        ctx.moveTo(-58 * crackT, 28 * crackT);
        ctx.lineTo(-18 * crackT, 8 * crackT);
        ctx.lineTo(14 * crackT, -12 * crackT);
        ctx.lineTo(54 * crackT, -26 * crackT);
        ctx.stroke();

        // Extra spiderweb golden fissures during Fakeout Silence Freeze!
        if (fakeoutFreeze) {
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-18, 8); ctx.lineTo(-42, -32);
          ctx.moveTo(14, -12); ctx.lineTo(38, 38);
          ctx.moveTo(0, 0); ctx.lineTo(-10, 56);
          ctx.stroke();
        }
        ctx.restore();

        // Animated glowing swipe cue dot gliding along the crack during AWAIT_CLEAVE
        if (phase === PHASE.AWAIT_CLEAVE) {
          const guideT = (this.ambientTimeMs % 1300) / 1300;
          const gx = -56 + guideT * 110;
          const gy = 28 - guideT * 54;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + Math.sin(guideT * Math.PI) * 0.6})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(-74, 36);
          ctx.lineTo(74, -34);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = col.light;
          ctx.beginPath();
          ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  _renderPendulumStriker(ctx, W, H, machine, previewRarity) {
    const zones = this.getInteractiveZones();
    const cx = zones.strikerRestX;
    const restY = zones.strikerRestY;
    const pull = machine.pullProgress;
    const phase = machine.phase;

    let strikerX = cx;
    let strikerY = restY + pull * zones.strikerMaxDragY;

    if (phase === PHASE.STRIKE_SWING) {
      const t = clamp01(machine.phaseElapsedMs / TIMINGS.STRIKE_IMPACT_MS);
      const easeIn = t * t * t;
      const startY = restY + Math.max(0.45, pull) * zones.strikerMaxDragY;
      const targetY = zones.bellCenterY + 54;
      strikerY = startY + (targetY - startY) * easeIn;
      // After impact, recoil downward smoothly
      if (machine.phaseElapsedMs > TIMINGS.STRIKE_IMPACT_MS) {
        const recT = easeOutCubic((machine.phaseElapsedMs - TIMINGS.STRIKE_IMPACT_MS) / (TIMINGS.STRIKE_SWING_MS - TIMINGS.STRIKE_IMPACT_MS));
        strikerY = targetY + recT * 90;
      }
    }

    ctx.save();
    // Vertical brass guide track & tension arc
    ctx.strokeStyle = 'rgba(214, 178, 110, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, zones.bellCenterY + 72);
    ctx.lineTo(cx, restY + zones.strikerMaxDragY + 12);
    ctx.stroke();

    // Taut pendulum cord from bell core to striker
    ctx.strokeStyle = pull > 0.42 ? '#fde68a' : '#c9a66b';
    ctx.lineWidth = 2 + pull * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, zones.bellCenterY + 62);
    ctx.lineTo(strikerX, strikerY - 22);
    ctx.stroke();

    // Glowing tension gauge ring around striker handle
    const handleR = 26;
    if (phase === PHASE.AWAIT_PULL) {
      const pulse = 1 + Math.sin(this.ambientTimeMs * 0.005) * 0.08;
      ctx.strokeStyle = pull >= 0.42 ? 'rgba(253, 230, 138, 0.72)' : 'rgba(214, 178, 110, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(strikerX, strikerY, (handleR + 12) * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Downward chevron cues when idle waiting for pull
      if (pull < 0.15) {
        for (let k = 0; k < 2; k++) {
          const cy = strikerY + 46 + k * 12 + ((this.ambientTimeMs * 0.025) % 10);
          const alpha = 0.6 - k * 0.22;
          ctx.strokeStyle = `rgba(214, 178, 110, ${alpha})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - 8, cy);
          ctx.lineTo(cx, cy + 7);
          ctx.lineTo(cx + 8, cy);
          ctx.stroke();
        }
      }

      // Active pull tension progress arc
      if (pull > 0.01) {
        const arcColor = pull >= 0.42 ? '#fef3c7' : '#d6b26e';
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(strikerX, strikerY, handleR + 6, -Math.PI / 2, -Math.PI / 2 + pull * Math.PI * 2);
        ctx.stroke();
      }
    }

    // Ornate Brass-and-Obsidian Striker Weight
    const knobGrad = ctx.createRadialGradient(strikerX - 6, strikerY - 6, 3, strikerX, strikerY, handleR);
    knobGrad.addColorStop(0, '#fef3c7');
    knobGrad.addColorStop(0.45, '#c9a66b');
    knobGrad.addColorStop(1, '#453219');
    ctx.fillStyle = knobGrad;
    ctx.beginPath();
    ctx.arc(strikerX, strikerY, handleR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner obsidian jewel core
    ctx.fillStyle = '#0d1324';
    ctx.beginPath();
    ctx.arc(strikerX, strikerY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pull >= 0.42 ? '#fbbf24' : '#d6b26e';
    ctx.beginPath();
    ctx.arc(strikerX, strikerY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // First-second 3★/4★/5★ subtle grab ripple ring when touching striker
    if (phase === PHASE.AWAIT_PULL && machine.isDraggingPull && machine.ritualElapsedMs < 1300) {
      const rippleCount = previewRarity === 5 ? 3 : 2;
      for (let r = 0; r < rippleCount; r++) {
        const rt = ((this.ambientTimeMs * 0.0016 + r / rippleCount) % 1);
        ctx.strokeStyle = previewRarity === 5
          ? `rgba(253, 230, 138, ${(1 - rt) * 0.45})`
          : `rgba(214, 178, 110, ${(1 - rt) * 0.35})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(strikerX, strikerY, handleR + rt * 52, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _renderShatterEffects(ctx, cx, cy, W, H, phase, pMs, activeRarity, fakeoutFreeze, fakeoutFlipProgress) {
    const col = RARITY_COLORS[activeRarity] || RARITY_COLORS[3];
    const isFakeout = phase === PHASE.FAKEOUT_TWIST;
    const t = isFakeout
      ? (fakeoutFlipProgress > 0 ? fakeoutFlipProgress : clamp01(pMs / TIMINGS.FAKEOUT_FREEZE_START_MS) * 0.45)
      : clamp01(pMs / TIMINGS.SHATTER_BURST_MS);

    // Expanding shockwave ring
    ctx.save();
    if (!fakeoutFreeze) {
      ctx.strokeStyle = col.light;
      ctx.lineWidth = (1 - t) * 7 + 1;
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, 30 + easeOutCubic(t) * W * 0.95, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Exploding obsidian & colored glass bell shards
    const shardCount = activeRarity === 5 ? 46 : 32;
    for (let i = 0; i < shardCount; i++) {
      const ang = hash(i * 4 + 1) * Math.PI * 2;
      const dist = (40 + hash(i * 4 + 2) * W * 0.65) * easeOutCubic(t);
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist;
      const sz = 5 + hash(i * 4 + 3) * 14;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang + t * (2 + hash(i) * 5));
      ctx.globalAlpha = fakeoutFreeze ? 0.85 : clamp01(1.15 - t);
      ctx.fillStyle = fakeoutFreeze
        ? (i % 4 === 0 ? '#fbbf24' : '#3b0764')
        : (i % 3 === 0 ? col.light : i % 2 === 0 ? col.main : '#1e293b');
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.65, sz * 0.35);
      ctx.lineTo(-sz * 0.55, sz * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Screen-wide luminous transition flash into reveal / cutscene
    if (!isFakeout && t > 0.45) {
      const f = clamp01((t - 0.45) / 0.55);
      ctx.fillStyle = activeRarity === 5
        ? `rgba(255, 251, 235, ${f * 0.92})`
        : activeRarity === 4
        ? `rgba(243, 232, 255, ${f * 0.85})`
        : `rgba(226, 232, 240, ${f * 0.78})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    } else if (isFakeout && fakeoutFlipProgress > 0.35) {
      const f = clamp01((fakeoutFlipProgress - 0.35) / 0.65);
      ctx.fillStyle = `rgba(255, 251, 235, ${f * 0.96})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
    ctx.restore();
  }

  _renderSwipeTrail(ctx, rarity) {
    const col = RARITY_COLORS[rarity] || RARITY_COLORS[3];
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < this.swipeTrail.length; i++) {
      const p0 = this.swipeTrail[i - 1];
      const p1 = this.swipeTrail[i];
      ctx.strokeStyle = col.light;
      ctx.shadowColor = col.main;
      ctx.shadowBlur = 14;
      ctx.globalAlpha = p1.life;
      ctx.lineWidth = p1.life * 8;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ============================================================================
  // 10-PULL CARILLON CASCADE & SPECIAL 10TH-SLOT 5★ FINALE
  // ============================================================================
  _renderTenCascade(ctx, W, H, machine) {
    const cx = W * 0.5;
    const s = this.ambientTimeMs / 1000;
    const outcome = machine.outcome;
    const isFinalConverge = machine.phase === PHASE.TEN_FINAL_CONVERGENCE;
    const activeIdx = machine.cascadeIndex;
    const activeItem = outcome.items[activeIdx];

    // Deep cathedral nocturnal stage
    const bg = ctx.createRadialGradient(cx, H * 0.45, 20, cx, H * 0.48, H * 0.78);
    if (isFinalConverge) {
      bg.addColorStop(0, '#2e1608');
      bg.addColorStop(0.55, '#090910');
      bg.addColorStop(1, '#030408');
    } else if (activeItem && activeItem.rarity === 4) {
      bg.addColorStop(0, '#2b1055');
      bg.addColorStop(0.58, '#0b0c1c');
      bg.addColorStop(1, '#04060c');
    } else {
      bg.addColorStop(0, '#13203b');
      bg.addColorStop(0.58, '#080d1a');
      bg.addColorStop(1, '#04060c');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 10 Hanging Carillon Chime Slots arranged in a Grand Upper Crescent Arc!
    const arcCenterY = H * 0.28;
    const arcRx = W * 0.41;
    const arcRy = H * 0.135;
    const slotPositions = [];
    for (let i = 0; i < 10; i++) {
      // Slots 0..8 span left-to-right arc; slot 9 crowns the zenith keystone when in finale or right-end in normal arc
      const frac = i / 9;
      const ang = Math.PI * (1.06 - frac * 1.12);
      const sx = cx + Math.cos(ang) * arcRx;
      const sy = arcCenterY - Math.sin(ang) * arcRy;
      slotPositions.push({ x: sx, y: sy });
    }

    // Draw the 10-chime carillon arc
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 178, 110, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      if (i === 0) ctx.moveTo(slotPositions[i].x, slotPositions[i].y);
      else ctx.lineTo(slotPositions[i].x, slotPositions[i].y);
    }
    ctx.stroke();

    for (let i = 0; i < 10; i++) {
      const it = outcome.items[i];
      const pos = slotPositions[i];
      const isRevealed = machine.revealedSlots.includes(i);
      const isCurrent = i === activeIdx;
      const rCol = RARITY_COLORS[it.rarity];

      // During 10th-slot finale, slots 0..8 dim slightly and channel golden beams into the 10th zenith keystone!
      const nodeR = isCurrent ? 13 : isRevealed ? 9.5 : 7.5;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, nodeR, 0, Math.PI * 2);
      if (isRevealed) {
        ctx.fillStyle = isFinalConverge ? 'rgba(251, 191, 36, 0.45)' : rCol.main;
        ctx.fill();
        ctx.strokeStyle = rCol.light;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (isCurrent) {
        ctx.fillStyle = isFinalConverge ? '#fbbf24' : rCol.light;
        ctx.fill();
      } else {
        ctx.fillStyle = '#0e1526';
        ctx.fill();
        ctx.strokeStyle = 'rgba(214, 178, 110, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.restore();

    // --- SPECIAL 10TH-SLOT 5★ FINALE: 제10종 — 종막의 집속 ---
    if (isFinalConverge) {
      const t = clamp01(machine.phaseElapsedMs / TIMINGS.TEN_FINAL_CONVERGE_MS);
      const keystoneY = H * 0.47;

      // 9 starlight convergence beams firing from chimes 1..9 into the 10th keystone bell!
      ctx.save();
      for (let i = 0; i < 9; i++) {
        const beamStart = i * 0.08;
        const bt = clamp01((t - beamStart) / 0.42);
        if (bt <= 0) continue;
        const src = slotPositions[i];
        const ex = src.x + (cx - src.x) * easeOutCubic(bt);
        const ey = src.y + (keystoneY - src.y) * easeOutCubic(bt);

        const bGrad = ctx.createLinearGradient(src.x, src.y, cx, keystoneY);
        bGrad.addColorStop(0, 'rgba(251, 191, 36, 0.15)');
        bGrad.addColorStop(1, 'rgba(255, 251, 235, 0.92)');
        ctx.strokeStyle = bGrad;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(src.x, src.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }

      // Blazing 10th Keystone Bell swelling with eclipse fire!
      const swell = 0.72 + easeOutCubic(t) * 0.42;
      const corona = ctx.createRadialGradient(cx, keystoneY, 10, cx, keystoneY, W * 0.48 * swell);
      corona.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
      corona.addColorStop(0.35, 'rgba(251, 191, 36, 0.65)');
      corona.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, keystoneY, W * 0.48 * swell, 0, Math.PI * 2);
      ctx.fill();

      // Rotating sacred 10-pointed star astrolabe behind keystone
      ctx.translate(cx, keystoneY);
      ctx.rotate(s * (0.8 + t * 2.4));
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 74 * swell, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const r = k % 2 === 0 ? 96 * swell : 48 * swell;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Dramatic Korean title overlay for the 10th-slot finale
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 12px Georgia, serif';
      ctx.fillText('FINAL CHIME · 10 / 10', cx, H * 0.73);
      ctx.fillStyle = '#fffbeb';
      ctx.font = '700 22px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      ctx.fillText('제10성각 집속 · 종막의 역전', cx, H * 0.77);
      if (t >= 0.45) {
        ctx.fillStyle = `rgba(254, 243, 199, ${0.65 + 0.35 * Math.sin(s * 7)})`;
        ctx.font = '600 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText('화면을 탭하여 최후의 성명을 개방하세요', cx, H * 0.83);
      }
      ctx.restore();
      return;
    }

    // --- SEQUENTIAL SLOT SHOWCASE (3★ BRISK PASS vs 4★ HESITATION SPOTLIGHT vs 5★ PRE-BURST) ---
    if (!activeItem) return;
    const ch = getCharacterById(activeItem.characterId);
    const slotMs = machine.cascadeSlotElapsedMs;

    // Counter tag
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(214, 178, 110, 0.75)';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillText(`CHIME  ${activeIdx + 1} / 10`, cx, H * 0.34);
    ctx.restore();

    if (activeItem.rarity === 3) {
      // BRISK 3★ TEMPO (430ms): snappy crisp glass-flash + clear character silhouette-to-portrait!
      const t = clamp01(slotMs / TIMINGS.TEN_SLOT_3_MS);
      const enterT = easeOutCubic(t * 2.8);
      const exitFade = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
      const rCol = RARITY_COLORS[3];

      ctx.save();
      ctx.globalAlpha = exitFade;
      const aura = ctx.createRadialGradient(cx, H * 0.56, 10, cx, H * 0.56, W * 0.42);
      aura.addColorStop(0, rCol.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, H * 0.56, W * 0.42, 0, Math.PI * 2);
      ctx.fill();

      drawCharacterFitted(ctx, ch.id, cx + (1 - enterT) * 28, H * 0.56, Math.min(H * 0.38, 310), {
        mode: 'full',
        alpha: enterT
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#93c5fd';
      ctx.font = '600 12px Georgia, serif';
      ctx.fillText('★★★', cx, H * 0.79);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      ctx.fillText(ch.name, cx, H * 0.83);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
      ctx.font = '500 12px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      ctx.fillText(ch.title, cx, H * 0.86);
      ctx.restore();
    } else if (activeItem.rarity === 4) {
      // 4★ HESITATION SPOTLIGHT (1380ms): noticeable 180ms suspense pause -> violet bloom -> proud spotlight!
      const rCol = RARITY_COLORS[4];
      const suspenseMs = 210;
      if (slotMs < suspenseMs) {
        // Suspense contraction ring (the unmistakable "hitch" in 10-pull tempo!)
        const st = slotMs / suspenseMs;
        ctx.save();
        ctx.strokeStyle = rCol.light;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, H * 0.55, 110 * (1 - st * 0.58), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = rCol.glow;
        ctx.beginPath();
        ctx.arc(cx, H * 0.55, 34 * (0.6 + st * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const bt = clamp01((slotMs - suspenseMs) / 340);
        const rev = easeOutCubic(bt);
        const aura = ctx.createRadialGradient(cx, H * 0.54, 15, cx, H * 0.54, W * 0.56);
        aura.addColorStop(0, 'rgba(233, 213, 255, 0.85)');
        aura.addColorStop(0.4, rCol.glow);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, H * 0.54, W * 0.56, 0, Math.PI * 2);
        ctx.fill();

        // Geometric amethyst diamond halo behind 4★ portrait
        ctx.save();
        ctx.translate(cx, H * 0.54);
        ctx.rotate(s * 0.4);
        ctx.strokeStyle = 'rgba(233, 213, 255, 0.55)';
        ctx.lineWidth = 1.6;
        const d = 112 * rev;
        ctx.strokeRect(-d / 2, -d / 2, d, d);
        ctx.restore();

        drawCharacterFitted(ctx, ch.id, cx, H * 0.54, Math.min(H * 0.45, 360) * (0.92 + rev * 0.08), {
          mode: 'full',
          shadowColor: rCol.main,
          shadowBlur: 24
        });

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e9d5ff';
        ctx.font = '700 13px Georgia, serif';
        ctx.fillText(`★★★★   ${ch.nameEn}`, cx, H * 0.79);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 25px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.name, cx, H * 0.835);
        ctx.fillStyle = '#d8b4fe';
        ctx.font = '500 13px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
        ctx.fillText(ch.title, cx, H * 0.868);
        ctx.restore();
      }
    } else if (activeItem.rarity === 5) {
      // Pre-cutscene burst for 5★ inside slots 0..8 (with amethyst->gold flip if fakeout!)
      const isFakePre = machine.cascadeSubPhase === 'FAKE_PRE';
      const dur = isFakePre ? TIMINGS.TEN_SLOT_5_FAKE_PRE_MS : TIMINGS.TEN_SLOT_5_PRE_MS;
      const t = clamp01(slotMs / dur);
      const flipped = !isFakePre || t >= 0.58;
      const rCol = flipped ? RARITY_COLORS[5] : RARITY_COLORS[4];

      const rad = 40 + easeOutCubic(t) * W * 0.85;
      const g = ctx.createRadialGradient(cx, H * 0.52, 8, cx, H * 0.52, rad);
      g.addColorStop(0, rCol.light);
      g.addColorStop(0.45, rCol.glow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, H * 0.52, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ============================================================================
  // INTERACTIVE PARALLAX SINGLE-CHARACTER REVEAL & 10-PULL RESULT BACKDROP
  // ============================================================================
  _renderSingleReveal(ctx, W, H, item) {
    const ch = getCharacterById(item.characterId);
    const col = RARITY_COLORS[item.rarity];
    const cx = W * 0.5;
    const cy = H * 0.44;
    const s = this.ambientTimeMs / 1000;
    const px = this.parallaxX * 14;
    const py = this.parallaxY * 10;

    // Rarity-tinted nocturnal sanctuary backdrop
    const bg = ctx.createRadialGradient(cx + px * 0.6, cy + py * 0.6, 16, cx, cy, H * 0.82);
    bg.addColorStop(0, ch.palette.dark);
    bg.addColorStop(0.55, '#090d1a');
    bg.addColorStop(1, '#04060b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Character-specific radiant halo behind portrait
    const aura = ctx.createRadialGradient(cx - px * 0.5, cy - py * 0.5, 14, cx, cy, W * 0.62);
    aura.addColorStop(0, ch.palette.glow);
    aura.addColorStop(0.55, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx - px * 0.5, cy - py * 0.5, W * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Rotating astrolabe frame behind character
    ctx.save();
    ctx.translate(cx - px * 0.4, cy - py * 0.4);
    ctx.rotate(s * (item.rarity === 5 ? 0.25 : 0.14));
    ctx.strokeStyle = col.main;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.6;
    const r = Math.min(W * 0.39, 165);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.restore();

    // Floating rarity embers/motes
    ctx.save();
    for (let i = 0; i < 32; i++) {
      const mx = (hash(i * 3 + 1) * W + px * 0.8) % W;
      const my = ((hash(i * 3 + 2) * H - s * (16 + hash(i) * 26)) % H + H) % H;
      ctx.fillStyle = i % 2 === 0 ? col.light : ch.palette.primary;
      ctx.globalAlpha = 0.28 + 0.45 * Math.abs(Math.sin(s * 2 + i));
      ctx.beginPath();
      ctx.arc(mx, my, 1.3 + hash(i * 7) * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Full Layered Procedural Character Illustration with Live Parallax & Breathing!
    const charH = Math.min(H * 0.56, W * 1.05);
    drawCharacterFitted(ctx, ch.id, cx + px, cy + py, charH, {
      mode: 'full',
      breathePhase: s * 2.0,
      shadowColor: ch.palette.glow,
      shadowBlur: item.rarity === 5 ? 34 : 20
    });
  }

  _renderTenResultBackdrop(ctx, W, H, highestRarity) {
    const col = RARITY_COLORS[highestRarity] || RARITY_COLORS[3];
    const cx = W * 0.5;
    const bg = ctx.createRadialGradient(cx, H * 0.24, 20, cx, H * 0.45, H * 0.85);
    bg.addColorStop(0, highestRarity === 5 ? '#2c1707' : highestRarity === 4 ? '#1e0e38' : '#0f1b33');
    bg.addColorStop(1, '#04060b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle astrolabe halo lines
    ctx.save();
    ctx.strokeStyle = col.main;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, H * 0.44, W * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderDemoHand(ctx, W, H, hand) {
    const x = hand.x * W;
    const y = hand.y * H;
    ctx.save();
    ctx.strokeStyle = hand.pressing ? '#fffbeb' : 'rgba(253, 230, 138, 0.85)';
    ctx.fillStyle = hand.pressing ? 'rgba(251, 191, 36, 0.38)' : 'rgba(251, 191, 36, 0.15)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, hand.pressing ? 17 : 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
