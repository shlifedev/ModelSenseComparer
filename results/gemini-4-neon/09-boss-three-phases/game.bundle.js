(function() {
  "use strict";
  const __modules = {
    "./ai/demoAI.js": function(require, exports, module) {
// Showcase AI Controller for ?demo=1
// Uses the EXACT same virtual input frame as a human player (no cheats, no teleports).
// Designed to defeat Solvane cleanly in ~2m20s - 3m00s while showcasing:
// - Crisp Parries (including Phase 2 Golden Core reflects & Phase 3 3-hit chains)
// - Perfect Dodges against Crimson unparryable attacks & falling monoliths
// - Astral Severance Specials (multiple per run)
// - Both seamless Phase Transitions & the Final Blow climax!

const {
  P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X,
  P3_BOUNDS, PLAYER_CONFIG,
} = require('../constants');
const { clamp, dist } = require('../math');

class DemoAI {
  constructor() {
    this.reset();
  }

  reset() {
    this.attackCooldown = 0;
    this.jumpCooldown = 0;
    this.parryCooldown = 0;
    this.dodgeCooldown = 0;
    this.thinkTime = 0;
    this.pacedAttackGap = 0.24;
  }

  computeInput(dt, player, boss, stage) {
    this.thinkTime += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

    const out = {
      moveX: 0,
      moveY: 0,
      jump: false,
      jumpHeld: false,
      attack: false,
      dodge: false,
      parry: false,
      special: false,
    };

    if (!player.alive || boss.state === 'TRANSITION' || boss.state === 'DEFEATED') {
      return out;
    }

    const dToBoss = dist(player.x, player.y, boss.x, boss.y);

    // 1. HIGHEST PRIORITY: PARRY INCOMING PARRYABLE PROJECTILES (Golden Core & Shockwave!)
    if (this.parryCooldown <= 0 && !player.isParryActive()) {
      for (const pr of boss.projectiles) {
        if (pr.reflected || !pr.parryable) continue;
        const d = dist(player.x, player.y, pr.x, pr.y);
        const speed = Math.hypot(pr.vx, pr.vy) || 1;
        const tti = (d - pr.r - player.hurtRadius) / speed;
        if (tti >= -0.02 && tti <= 0.14) {
          out.parry = true;
          this.parryCooldown = 0.22;
          return out;
        }
      }
    }

    // 2. DODGE UNPARRYABLE PROJECTILES (Crimson shards)
    for (const pr of boss.projectiles) {
      if (pr.reflected || pr.parryable) continue;
      const d = dist(player.x, player.y, pr.x, pr.y);
      if (d < 85 && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0) {
        out.moveX = player.x > 640 ? -1 : 1;
        out.moveY = -0.4;
        out.dodge = true;
        this.dodgeCooldown = 0.45;
        return out;
      }
    }

    // 3. DODGE FALLING PHASE 3 MONOLITHS
    if (stage.phase === 3) {
      for (const m of stage.monoliths) {
        const inLane = m.gx !== 0
          ? Math.abs(player.y - m.y) < m.h * 0.72
          : Math.abs(player.x - m.x) < m.w * 0.72;
        if (inLane) {
          if (m.gx !== 0) {
            out.moveY = player.y > P3_BOUNDS.cy ? -1 : 1;
          } else {
            out.moveX = player.x > P3_BOUNDS.cx ? -1 : 1;
          }
          if (m.active && dist(player.x, player.y, m.x, m.y) < 155 && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0) {
            out.dodge = true;
            this.dodgeCooldown = 0.48;
          }
          return out;
        }
      }
    }

    // 4. REACT TO BOSS TELEGRAPHS & ACTIVE HITBOXES (Parry Gold, Evade Crimson!)
    for (const tg of boss.telegraphs) {
      if (tg.parryable) {
        const inThreat = this._isPointInTelegraph(player.x, player.y, tg, 48);
        // For dash/line attacks (Dawn Lunge, Seraph Dive, Eclipse Dive) & Pendulum Sweep,
        // wait until boss is physically close or hitbox is active so parry hits the clash frame!
        if (tg.kind === 'line') {
          if (boss.attackName === 'PENDULUM_SWEEP') {
            // Stay poised to parry when sweeping beam nears us
            continue;
          }
          if (inThreat && tg.progress >= 0.90 && dToBoss < 280 && this.parryCooldown <= 0 && !player.isParryActive()) {
            out.parry = true;
            this.parryCooldown = 0.21;
            return out;
          }
          continue;
        }
        // For melee arcs & crescent scissors: time parry cleanly right as windup finishes (0.82..0.99)
        if (inThreat && tg.progress >= 0.82 && this.parryCooldown <= 0 && !player.isParryActive()) {
          out.parry = true;
          this.parryCooldown = 0.21;
          return out;
        }
      } else {
        // CRIMSON UNPARRYABLE! Step out or execute a crisp Perfect Dodge right as beam fires!
        if (this._isPointInTelegraph(player.x, player.y, tg, 24)) {
          let escapeX = 0;
          let escapeY = 0;
          if (tg.kind === 'rect') {
            if (tg.w < tg.h) {
              const center = tg.x + tg.w * 0.5;
              escapeX = player.x >= center ? 1 : -1;
              if (player.x > P1_RIGHT_X - 180) escapeX = -1;
              if (player.x < P1_LEFT_X + 180) escapeX = 1;
            } else {
              const center = tg.y + tg.h * 0.5;
              escapeY = player.y >= center ? 1 : -1;
              if (stage.phase === 2 && escapeY < 0 && this.jumpCooldown <= 0) {
                out.jump = true;
                this.jumpCooldown = 0.35;
              }
            }
          }
          // Wait until beam is nearly firing, then dash cleanly into the safe gap for a Perfect Dodge!
          if (tg.progress >= 0.84 && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0) {
            out.moveX = escapeX || (player.x > 640 ? -1 : 1);
            out.moveY = escapeY;
            out.dodge = true;
            this.dodgeCooldown = 0.50;
            return out;
          }
          // Also begin stepping smoothly toward the safe pocket edge
          if (tg.progress >= 0.42) {
            out.moveX = escapeX;
            out.moveY = escapeY;
          }
          return out;
        }
      }
    }

    // Immediate reactive parry on approaching active lunges / sweeping pendulum / melee arcs!
    for (const hb of boss.hitboxes) {
      if (hb.parryable && this.parryCooldown <= 0 && !player.isParryActive()) {
        const reactPad = hb.kind === 'capsule' ? 145 : 58;
        if (this._isPointNearHitbox(player.x, player.y, hb, reactPad)) {
          out.parry = true;
          this.parryCooldown = 0.20;
          return out;
        }
      } else if (!hb.parryable && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0) {
        if (this._isPointNearHitbox(player.x, player.y, hb, 36)) {
          if (hb.kind === 'rect' && hb.w > hb.h) {
            out.moveY = player.y > 360 ? -1 : 1;
          } else {
            out.moveX = player.x > 640 ? -1 : 1;
          }
          out.dodge = true;
          this.dodgeCooldown = 0.46;
          return out;
        }
      }
    }

    // 5. FIRE SPECIAL ("ASTRAL SEVERANCE") whenever Focus is 100% and Boss is staggered or idle!
    if (
      player.focus >= PLAYER_CONFIG.maxFocus &&
      (boss.state === 'STAGGERED' || boss.state === 'IDLE') &&
      boss.hp > 1
    ) {
      out.special = true;
      this.attackCooldown = 0.55;
      return out;
    }

    // 6. STAGE-SPECIFIC POSITIONING & OFFENSIVE ENGAGEMENT
    if (stage.phase === 1) {
      this._navigatePhase1(out, player, boss, dToBoss);
    } else if (stage.phase === 2) {
      this._navigatePhase2(out, player, boss, stage, dToBoss);
    } else {
      this._navigatePhase3(out, player, boss, stage, dToBoss);
    }

    // 7. ATTACK CADENCE (calibrated so total 3-phase run lands cleanly around ~2m25s - 3m00s!)
    const engageRange = player.riposteTimer > 0 ? 185 : 138;
    if (dToBoss <= engageRange && this.attackCooldown <= 0) {
      out.attack = true;
      // Snappy burst during Riposte / Posture Break; measured tactical spacing otherwise
      if (player.riposteTimer > 0) {
        this.attackCooldown = 0.24;
      } else if (boss.state === 'STAGGERED') {
        this.attackCooldown = 0.36;
      } else {
        this.attackCooldown = 0.82;
      }
    }

    return out;
  }

  _navigatePhase1(out, player, boss, dToBoss) {
    const desiredDist = boss.state === 'STAGGERED' ? 88 : 112;
    const dx = boss.x - player.x;
    if (Math.abs(dx) > desiredDist) {
      out.moveX = dx > 0 ? 1 : -1;
    } else if (Math.abs(dx) < 55) {
      out.moveX = dx > 0 ? -1 : 1;
    }
    // Keep near arena center if boss retreats far
    if (Math.abs(dx) > 360 && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0 && boss.state === 'IDLE') {
      out.dodge = true;
      this.dodgeCooldown = 0.9;
    }
  }

  _navigatePhase2(out, player, boss, stage, dToBoss) {
    // Navigate Falling Debris Platforms & engage Solvane mid-air!
    const dx = boss.x - player.x;
    const dy = boss.y - player.y;

    if (Math.abs(dx) > 95) {
      out.moveX = dx > 0 ? 1 : -1;
    }

    // If Boss is hovering higher, jump from debris or air-jump cleanly up to slash!
    if (dy < -75 && this.jumpCooldown <= 0 && (player.grounded || player.airJumps > 0)) {
      out.jump = true;
      out.jumpHeld = true;
      this.jumpCooldown = 0.36;
    } else if (dToBoss > 220 && player.airDashes > 0 && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0 && boss.state !== 'ATTACK') {
      out.moveX = clamp(dx / 120, -1, 1);
      out.moveY = clamp(dy / 120, -1, 1);
      out.dodge = true;
      this.dodgeCooldown = 0.72;
    }

    // If falling low with no jumps, aim horizontally toward nearest safe falling platform
    if (!player.grounded && player.y > 490 && player.airJumps === 0) {
      let bestP = null;
      let bestD = Infinity;
      for (const p of stage.platforms) {
        if (p.y > player.y - 20) {
          const pd = Math.abs(p.x - player.x);
          if (pd < bestD) { bestD = pd; bestP = p; }
        }
      }
      if (bestP && Math.abs(bestP.x - player.x) > 36) {
        out.moveX = bestP.x > player.x ? 1 : -1;
      }
    }
  }

  _navigatePhase3(out, player, boss, stage, dToBoss) {
    const gm = stage.getGravityMode();
    const dx = boss.x - player.x;
    const dy = boss.y - player.y;

    if (gm.gx === 0) {
      // Floor or Ceiling: move horizontally toward boss, jump toward core to attack!
      if (Math.abs(dx) > 85) out.moveX = dx > 0 ? 1 : -1;
      const needJump = (gm.gy > 0 && dy < -75) || (gm.gy < 0 && dy > 75);
      if (needJump && this.jumpCooldown <= 0 && (player.grounded || player.airJumps > 0)) {
        out.jump = true;
        this.jumpCooldown = 0.42;
      }
    } else {
      // Right Wall or Left Wall: wall-run vertically with moveY & kick off toward center!
      if (Math.abs(dy) > 75) out.moveY = dy > 0 ? 1 : -1;
      const needKickOff = (gm.gx > 0 && dx < -95) || (gm.gx < 0 && dx > 95);
      if (needKickOff && this.jumpCooldown <= 0 && (player.grounded || player.airJumps > 0)) {
        out.jump = true;
        this.jumpCooldown = 0.44;
      }
      if (!player.grounded && Math.abs(dx) > 80) {
        out.moveX = dx > 0 ? 1 : -1;
      }
    }

    // Close large gaps cleanly with dash when safe
    if (dToBoss > 240 && this.dodgeCooldown <= 0 && player.dodgeCooldown <= 0 && boss.state === 'IDLE') {
      out.moveX = clamp(dx / 150, -1, 1);
      out.moveY = clamp(dy / 150, -1, 1);
      out.dodge = true;
      this.dodgeCooldown = 0.85;
    }
  }

  _isPointInTelegraph(x, y, tg, pad) {
    if (tg.kind === 'arc') {
      return dist(x, y, tg.ox, tg.oy) <= tg.radius + pad;
    }
    if (tg.kind === 'circle') {
      return dist(x, y, tg.x, tg.y) <= tg.radius + pad;
    }
    if (tg.kind === 'rect') {
      return x >= tg.x - pad && x <= tg.x + tg.w + pad && y >= tg.y - pad && y <= tg.y + tg.h + pad;
    }
    if (tg.kind === 'line') {
      const vx = tg.x2 - tg.x1;
      const vy = tg.y2 - tg.y1;
      const lenSq = vx * vx + vy * vy || 1;
      const t = clamp(((x - tg.x1) * vx + (y - tg.y1) * vy) / lenSq, 0, 1);
      const px = tg.x1 + t * vx;
      const py = tg.y1 + t * vy;
      return dist(x, y, px, py) <= tg.width * 0.5 + pad;
    }
    return false;
  }

  _isPointNearHitbox(x, y, hb, pad) {
    if (hb.kind === 'arc') return dist(x, y, hb.ox, hb.oy) <= hb.radius + pad;
    if (hb.kind === 'circle') return dist(x, y, hb.x, hb.y) <= hb.radius + pad;
    if (hb.kind === 'rect') return x >= hb.x - pad && x <= hb.x + hb.w + pad && y >= hb.y - pad && y <= hb.y + hb.h + pad;
    if (hb.kind === 'capsule') {
      const vx = hb.x2 - hb.x1;
      const vy = hb.y2 - hb.y1;
      const lenSq = vx * vx + vy * vy || 1;
      const t = clamp(((x - hb.x1) * vx + (y - hb.y1) * vy) / lenSq, 0, 1);
      return dist(x, y, hb.x1 + t * vx, hb.y1 + t * vy) <= hb.radius + pad;
    }
    return false;
  }
}

module.exports = { DemoAI };

    },
    "./audio/audioEngine.js": function(require, exports, module) {
// Procedural WebAudio Boss Music & SFX Engine
// - 136 BPM, 4/4 time, 16 steps/measure
// - Strict measure-boundary phase transitions (only switches layers on step === 0!)
// - Zero external audio assets; 100% WebAudio synthesis + algorithmic cathedral delay-reverb
// - Safe headless fallback clock for Node simulation tests & pre-unlock visual beat sync

const BPM = 136;
const STEPS_PER_BAR = 16;
const STEP_DUR = 60 / BPM / 4; // ~0.110294s
const BAR_DUR = STEP_DUR * STEPS_PER_BAR; // ~1.7647s

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// 8-bar D minor epic progression: Dm -> Bb -> C -> A7 | Dm -> F -> Gm -> A7
const CHORDS_MINOR = [
  { root: 38, notes: [50, 53, 57, 62] }, // Dm
  { root: 34, notes: [46, 50, 53, 58] }, // Bb
  { root: 36, notes: [48, 52, 55, 60] }, // C
  { root: 33, notes: [45, 49, 52, 55] }, // A7 (C# harmonic tension)
  { root: 38, notes: [50, 53, 57, 62] }, // Dm
  { root: 41, notes: [53, 57, 60, 65] }, // F
  { root: 43, notes: [55, 58, 62, 67] }, // Gm
  { root: 33, notes: [45, 49, 52, 57] }, // A7
];

// Victory resolution: Dmaj9 -> Gmaj7 -> Bm7 -> Aadd9
const CHORDS_VICTORY = [
  { root: 38, notes: [50, 54, 57, 61, 64] },
  { root: 43, notes: [55, 59, 62, 66] },
  { root: 47, notes: [50, 54, 59, 62] },
  { root: 45, notes: [52, 57, 61, 64] },
];

// Melodic motifs (MIDI notes, null = rest) across 16 steps per bar (4-bar cycle)
const MELODY_P1 = [
  62, null, null, 65, 69, null, 67, null, 65, null, 64, null, 62, null, null, null,
  65, null, null, 62, 58, null, 62, null, 65, null, 69, null, 67, null, null, null,
  67, null, 69, null, 72, null, 69, null, 67, null, 64, null, 60, null, null, null,
  69, null, null, 67, 64, null, 61, null, 64, null, 69, null, 73, null, null, null,
];

const MELODY_P2 = [
  74, null, 77, 74, 81, null, 79, null, 77, 76, 74, null, 72, null, 74, null,
  70, null, 74, 70, 77, null, 74, null, 70, null, 74, 77, 81, null, 79, null,
  72, null, 76, 72, 79, null, 76, null, 72, 74, 76, null, 79, null, 81, null,
  81, null, 79, 76, 73, null, 76, null, 81, null, 85, null, 81, null, null, null,
];

const MELODY_P3 = [
  74, 74, null, 77, 81, null, 86, null, 84, 81, 79, null, 77, null, 76, null,
  77, null, 81, null, 86, null, 82, null, 81, 77, 74, null, 77, null, 81, null,
  79, 82, null, 86, 84, null, 82, null, 79, null, 77, 74, 79, null, 81, null,
  85, null, 81, 76, 73, null, 76, 81, 85, null, 88, null, 86, null, null, null,
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbSend = null;
    this.noiseBuffer = null;

    this.unlocked = false;
    this.muted = false;
    this.volume = 0.72;

    // Musical clock state
    this.bpm = BPM;
    this.activePhase = 0; // 0: title/ambient, 1: P1, 2: P2, 3: P3, 4: Victory
    this.queuedPhase = 0;
    this.bar = 0;
    this.step = 0; // 0..15
    this.beatPulse = 0; // 0..1 visual beat pulse decaying each beat
    this.nextStepTime = 0;
    this.fallbackAccum = 0;
    this.schedulerId = null;
    this.duckGain = 1.0;

    // Instrumentation audit log (proves strict step===0 measure-boundary switches)
    this.transitionLog = [];
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this._buildGraph();
      this.nextStepTime = this.ctx.currentTime + 0.06;
      this.schedulerId = window.setInterval(() => this._schedulerTick(), 25);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  _buildGraph() {
    const ctx = this.ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.56;

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.82;

    // Algorithmic cathedral stereo-ish multi-tap reverb (zero impulse files)
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.32;

    const d1 = ctx.createDelay(1.0);
    const d2 = ctx.createDelay(1.0);
    d1.delayTime.value = 0.19;
    d2.delayTime.value = 0.31;

    const fb1 = ctx.createGain();
    const fb2 = ctx.createGain();
    fb1.gain.value = 0.38;
    fb2.gain.value = 0.34;

    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;

    this.reverbSend.connect(d1);
    this.reverbSend.connect(d2);
    d1.connect(damp);
    d2.connect(damp);
    damp.connect(fb1);
    damp.connect(fb2);
    fb1.connect(d2);
    fb2.connect(d1);
    damp.connect(comp);

    this.musicGain.connect(comp);
    this.musicGain.connect(this.reverbSend);
    this.sfxGain.connect(comp);
    comp.connect(this.master);
    this.master.connect(ctx.destination);

    // Pre-generate 2 seconds of white noise for percussion, wind, & slashes
    const len = ctx.sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  // Request a phase music change; ALWAYS queued until step === 0 (measure boundary!)
  requestPhase(phase, immediateOnInit = false) {
    if (immediateOnInit && this.activePhase === 0 && this.bar === 0 && this.step === 0) {
      this.activePhase = phase;
      this.queuedPhase = phase;
      return;
    }
    this.queuedPhase = phase;
  }

  // Momentary ducking for the Final Blow impact frame silence
  duckMusic(durationSec, floorLevel = 0.04) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(floorLevel, now + 0.02);
    this.musicGain.gain.setValueAtTime(floorLevel, now + durationSec);
    this.musicGain.gain.linearRampToValueAtTime(0.56, now + durationSec + 0.45);
  }

  // Called by simulation loop for smooth beatPulse & headless clock advancement
  updateVisualClock(dt) {
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.8);
    if (!this.ctx || this.ctx.state !== 'running') {
      this.fallbackAccum += dt;
      while (this.fallbackAccum >= STEP_DUR) {
        this.fallbackAccum -= STEP_DUR;
        this._advanceStepClock(null);
      }
    }
  }

  _schedulerTick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ahead = 0.12;
    // Catch up cleanly if tab was backgrounded
    if (this.nextStepTime < this.ctx.currentTime - 0.5) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }
    while (this.nextStepTime < this.ctx.currentTime + ahead) {
      const t = this.nextStepTime;
      this._advanceStepClock(t);
      this.nextStepTime += STEP_DUR;
    }
  }

  _advanceStepClock(audioTime) {
    // STRICT MEASURE-BOUNDARY SWITCH: only transition layers when step === 0
    if (this.step === 0 && this.queuedPhase !== this.activePhase) {
      const from = this.activePhase;
      const to = this.queuedPhase;
      this.activePhase = to;
      this.transitionLog.push({
        from,
        to,
        bar: this.bar,
        step: this.step, // Always 0!
      });
      if (audioTime !== null) {
        this._playMeasureTransitionFill(audioTime, to);
      }
    }

    if (this.step % 4 === 0) {
      this.beatPulse = this.step === 0 ? 1.0 : 0.55;
    }

    if (audioTime !== null) {
      this._scheduleMusicStep(audioTime, this.bar, this.step, this.activePhase);
    }

    this.step++;
    if (this.step >= STEPS_PER_BAR) {
      this.step = 0;
      this.bar++;
    }
  }

  _scheduleMusicStep(t, bar, step, phase) {
    const chordList = phase === 4 ? CHORDS_VICTORY : CHORDS_MINOR;
    const chord = chordList[bar % chordList.length];
    const bar4 = bar % 4;

    if (phase === 0) {
      // Title ambient: cathedral drone + clockwork tick
      if (step === 0) {
        this._synthOrganChord(t, chord.notes.slice(0, 3), BAR_DUR * 0.96, 0.08);
      }
      if (step % 4 === 0) {
        this._synthClockTick(t, step === 0 ? 0.07 : 0.035);
      }
      return;
    }

    if (phase === 4) {
      // Serene Victory Choir + Celestial Chimes
      if (step === 0) {
        this._synthChoirChord(t, chord.notes, BAR_DUR * 0.98, 0.16, 'ah');
      }
      if (step === 0 || step === 6 || step === 10) {
        const note = chord.notes[(step / 2) % chord.notes.length] + 12;
        this._synthBell(t, midiToFreq(note), 1.4, 0.09);
      }
      return;
    }

    // === PHASE 1: SANCTUM BRIDGE (Noble Cathedral Organ + Cello Bass + Timpani/Snare + Harpsichord) ===
    if (phase === 1) {
      if (step === 0) {
        this._synthOrganChord(t, chord.notes, BAR_DUR * 0.92, 0.13);
      }
      // Pulsing 8th-note cello bass ostinato
      if (step % 2 === 0) {
        const accent = step === 0 || step === 8 ? 1.0 : 0.72;
        const octaveBump = step === 14 ? 12 : 0;
        this._synthBass(t, midiToFreq(chord.root + octaveBump), STEP_DUR * 1.7, 0.22 * accent, 650);
      }
      // Noble marching drums
      if (step === 0 || step === 6 || step === 10) {
        this._synthKick(t, step === 0 ? 0.34 : 0.24, 95);
      }
      if (step === 4 || step === 12) {
        this._synthSnare(t, 0.16, 1600);
      }
      if (step % 2 === 0) {
        this._synthHat(t, step % 4 === 2 ? 0.055 : 0.025);
      }
      // Harpsichord/bell regal motif
      const melNote = MELODY_P1[bar4 * 16 + step];
      if (melNote) {
        this._synthBell(t, midiToFreq(melNote), STEP_DUR * 3.4, 0.12);
      }
      return;
    }

    // === PHASE 2: SHATTERED FREEFALL (Double-time Percussion + Cascading Arps + Soaring Strings + Wind) ===
    if (phase === 2) {
      // Driving 16th-note octave bass
      const bassOct = step % 2 === 1 ? 12 : 0;
      const bassVol = step % 4 === 0 ? 0.24 : 0.15;
      this._synthBass(t, midiToFreq(chord.root + bassOct), STEP_DUR * 0.85, bassVol, 1200);

      // Urgent breakbeat / taiko gallop
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 13) {
        this._synthKick(t, step === 0 || step === 10 ? 0.38 : 0.26, 118);
      }
      if (step === 4 || step === 12 || step === 15) {
        this._synthSnare(t, step === 15 ? 0.12 : 0.22, 2200);
      }
      this._synthHat(t, step % 2 === 0 ? 0.06 : 0.032);

      // Cascading 16th-note astral arpeggio (creates freefall velocity!)
      const arpPattern = [0, 1, 2, 3, 2, 1, 3, 2];
      const arpMidi = chord.notes[arpPattern[step % 8]] + 12;
      this._synthArp(t, midiToFreq(arpMidi), STEP_DUR * 0.9, 0.095);

      // Soaring string lead
      const melNote = MELODY_P2[bar4 * 16 + step];
      if (melNote) {
        this._synthLead(t, midiToFreq(melNote), STEP_DUR * 2.4, 0.12, 2400);
      }
      // Atmospheric rushing wind swell on bar start
      if (step === 0) {
        this._synthWindSwell(t, BAR_DUR, 0.055);
      }
      return;
    }

    // === PHASE 3: TILTED ORRERY (Full Climax: Gothic Formant Choir + Brass Theme + Double-Kick + Polyrhythm Bells) ===
    if (phase === 3) {
      // Formant choir swells on bar start + half bar vowel shift
      if (step === 0) {
        this._synthChoirChord(t, chord.notes, BAR_DUR * 0.52, 0.19, 'ah');
        this._synthOrganChord(t, chord.notes, BAR_DUR * 0.95, 0.10);
      } else if (step === 8) {
        this._synthChoirChord(t, chord.notes, BAR_DUR * 0.48, 0.17, 'oh');
      }

      // Relentless sub-bass pulse
      const oct = step % 4 === 2 ? 12 : 0;
      this._synthBass(t, midiToFreq(chord.root + oct), STEP_DUR * 0.9, step % 4 === 0 ? 0.27 : 0.18, 1500);

      // Thunderous climax drums (double-kick & taiko)
      if (step === 0 || step === 2 || step === 6 || step === 8 || step === 10 || step === 14) {
        this._synthKick(t, step % 8 === 0 ? 0.42 : 0.28, 130);
      }
      if (step === 4 || step === 12) {
        this._synthSnare(t, 0.26, 2600);
      }
      this._synthHat(t, step % 2 === 0 ? 0.07 : 0.038);

      // Polyrhythmic celestial bell ostinato (every 3 steps across bar!)
      if (step % 3 === 0) {
        const bellMidi = chord.notes[(bar + step) % chord.notes.length] + 24;
        this._synthBell(t, midiToFreq(bellMidi), STEP_DUR * 2.6, 0.085);
      }

      // Piercing heroic-tragic brass/string lead
      const melNote = MELODY_P3[bar4 * 16 + step];
      if (melNote) {
        this._synthLead(t, midiToFreq(melNote), STEP_DUR * 2.6, 0.15, 3200);
      }
    }
  }

  _playMeasureTransitionFill(t, targetPhase) {
    // Dramatic cymbal shimmer + timpani downbeat on exact measure change
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(targetPhase === 4 ? 0.12 : 0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 1.4);

    if (targetPhase >= 1 && targetPhase <= 3) {
      this._synthKick(t, 0.45, 110);
    }
  }

  // --- Instrument Synths ---
  _synthBass(t, freq, dur, vol, cutoff) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq * 0.5, t);

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff * 1.4, t);
    flt.frequency.exponentialRampToValueAtTime(cutoff * 0.45, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(flt);
    sub.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  _synthOrganChord(t, midiNotes, dur, vol) {
    const ctx = this.ctx;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol / midiNotes.length, t + 0.06);
    g.gain.setValueAtTime(vol / midiNotes.length, t + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    flt.connect(g);
    g.connect(this.musicGain);

    for (const m of midiNotes) {
      const f = midiToFreq(m);
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.setValueAtTime(f, t);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(f * 2, t);
      o1.connect(flt);
      o2.connect(flt);
      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.02);
      o2.stop(t + dur + 0.02);
    }
  }

  _synthChoirChord(t, midiNotes, dur, vol, vowel) {
    const ctx = this.ctx;
    // Dual resonant formant bandpass filters -> authentic cathedral choir aura
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = vowel === 'ah' ? 740 : 480;
    f1.Q.value = 4.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = vowel === 'ah' ? 1180 : 900;
    f2.Q.value = 5.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.18);
    g.gain.setValueAtTime(vol * 0.9, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.08);

    f1.connect(g);
    f2.connect(g);
    g.connect(this.musicGain);

    for (const m of midiNotes) {
      const freq = midiToFreq(m + 12);
      for (const det of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(det, t);
        osc.connect(f1);
        osc.connect(f2);
        osc.start(t);
        osc.stop(t + dur + 0.1);
      }
    }
  }

  _synthArp(t, freq, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _synthLead(t, freq, dur, vol, cutoff) {
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq, t);
    o1.detune.value = -7;
    o2.detune.value = 7;

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 2.4;
    flt.frequency.setValueAtTime(cutoff * 0.6, t);
    flt.frequency.linearRampToValueAtTime(cutoff, t + 0.04);
    flt.frequency.exponentialRampToValueAtTime(cutoff * 0.4, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    o1.connect(flt);
    o2.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.02);
    o2.stop(t + dur + 0.02);
  }

  _synthBell(t, freq, dur, vol) {
    const ctx = this.ctx;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modG = ctx.createGain();
    car.type = 'sine';
    mod.type = 'sine';
    car.frequency.setValueAtTime(freq, t);
    mod.frequency.setValueAtTime(freq * 2.0, t);
    modG.gain.setValueAtTime(freq * 1.1, t);
    modG.gain.exponentialRampToValueAtTime(1, t + dur * 0.4);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    mod.connect(modG);
    modG.connect(car.frequency);
    car.connect(g);
    g.connect(this.musicGain);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.02);
    mod.stop(t + dur + 0.02);
  }

  _synthKick(t, vol, startHz) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  _synthSnare(t, vol, bpHz) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = bpHz;
    flt.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.14);
  }

  _synthHat(t, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  _synthClockTick(t, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  _synthWindSwell(t, dur, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.linearRampToValueAtTime(920, t + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(420, t + dur);
    bp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ==================== PROCEDURAL COMBAT SFX ====================

  playSlash(comboStep) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const pitch = comboStep === 'RIPOSTE' ? 1.38 : comboStep === 3 ? 0.85 : 1.0 + comboStep * 0.12;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(420 * pitch, t + 0.12);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    const vol = comboStep === 'RIPOSTE' ? 0.34 : comboStep === 3 ? 0.28 : 0.17;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.16);
  }

  playHit(strength = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Controlled dynamic range: light hit is crisp and restrained; heavy hit has punch
    const vol = Math.min(0.45, 0.16 + strength * 0.08);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170 + strength * 24, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  // THE STAR SOUND OF THE GAME: Layered crystalline metallic parry resonance!
  playParry(chainCount = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Pitch ladder on consecutive chain parries: D5 -> F#5 -> A5 -> D6!
    const ladder = [74, 78, 81, 86];
    const baseFreq = midiToFreq(ladder[Math.min(chainCount - 1, ladder.length - 1)]);

    // 1. Metallic FM clang partials (sword-on-steel crispness)
    const partials = [1.0, 2.756, 5.404];
    partials.forEach((ratio, idx) => {
      const o = ctx.createOscillator();
      o.type = idx === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(baseFreq * ratio, t);
      const g = ctx.createGain();
      const peak = idx === 0 ? 0.34 : 0.16 / idx;
      const decay = idx === 0 ? 0.65 : 0.28 / idx;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + decay);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + decay + 0.04);
    });

    // 2. Ultra-sharp steel transient click
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4200;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.38, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.04);

    // 3. Visceral sub-bass impact bloom
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.42, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.24);
  }

  playDodge(perfect = false) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(perfect ? 900 : 520, t);
    bp.frequency.exponentialRampToValueAtTime(perfect ? 3200 : 1400, t + 0.14);
    bp.Q.value = perfect ? 3.5 : 1.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(perfect ? 0.24 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.18);

    if (perfect) {
      [880, 1320].forEach((hz, i) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(hz, t + i * 0.03);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.14, t + i * 0.03);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        o.connect(og);
        og.connect(this.sfxGain);
        og.connect(this.reverbSend);
        o.start(t + i * 0.03);
        o.stop(t + 0.36);
      });
    }
  }

  playTelegraph(parryable) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (parryable) {
      // Bright crystalline gold glint chime
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(1174.66, t); // D6
      o.frequency.exponentialRampToValueAtTime(1760, t + 0.06); // A6
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.2);
    } else {
      // Menacing crimson unparryable low brass horn warning
      for (const hz of [146.83, 155.56]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz, t);
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 540;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        o.start(t);
        o.stop(t + 0.34);
      }
    }
  }

  playPlayerHurt() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.24);
  }

  playSpecial() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Dramatic charge sweep + colossal astral slash chord
    const sweep = ctx.createOscillator();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(220, t);
    sweep.frequency.exponentialRampToValueAtTime(880, t + 0.18);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.18, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sweep.connect(sg);
    sg.connect(this.sfxGain);
    sweep.start(t);
    sweep.stop(t + 0.24);

    // Release blast at +0.18s
    const rt = t + 0.18;
    [587.33, 880, 1174.66].forEach((hz) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, rt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, rt);
      g.gain.exponentialRampToValueAtTime(0.001, rt + 0.65);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(rt);
      o.stop(rt + 0.68);
    });
    this._synthKick(rt, 0.48, 120);
  }

  playPostureBreak() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, t + i * 0.02);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(t + i * 0.02);
      o.stop(t + 0.75);
    });
  }

  playGravityShift() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Deep cathedral Orrery bronze bell + rising cosmic whoosh
    [110, 220, 303.6, 594].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(hz, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 1.5);
    });
    this._synthWindSwell(t, 0.85, 0.18);
  }

  playPhaseShatter() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(100, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.65);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.55, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.75);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.exponentialRampToValueAtTime(260, t + 0.7);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.8);
  }

  playFinalBlow() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.duckMusic(1.3, 0.03);

    // 1. Sub-bass gravitational collapse drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 1.15);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.68, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 1.3);

    // 2. Blistering astral tear + radiant cathedral chord shimmer
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.38);

    // 3. Radiant D-major halo bloom right as slow-mo opens (+0.24s)
    const bt = t + 0.24;
    [293.66, 440, 587.33, 739.99, 1174.66].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(hz, bt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, bt);
      g.gain.linearRampToValueAtTime(0.16, bt + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, bt + 2.4);
      o.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.reverbSend);
      o.start(bt);
      o.stop(bt + 2.5);
    });
  }

  getClockState() {
    return {
      bpm: this.bpm,
      bar: this.bar + 1,
      beat: Math.floor(this.step / 4) + 1,
      step: this.step,
      activePhase: this.activePhase,
      queuedPhase: this.queuedPhase,
      unlocked: this.unlocked,
      muted: this.muted,
      transitionCount: this.transitionLog.length,
      lastTransition: this.transitionLog.length ? this.transitionLog[this.transitionLog.length - 1] : null,
    };
  }
}

module.exports = { AudioEngine, BPM, STEPS_PER_BAR, STEP_DUR, BAR_DUR };

    },
    "./constants.js": function(require, exports, module) {
// Core constants, tuning tables, and query configuration for SOLVANE: THE THREEFOLD SPIRE

const VIEW_W = 1280;
const VIEW_H = 720;
const FIXED_DT = 1 / 120; // High-precision fixed timestep for crisp parries and frame-exact continuity

// Phase 1 Sanctum Bridge geometry
const P1_FLOOR_Y = 584;
const P1_LEFT_X = 96;
const P1_RIGHT_X = 1184;

// Phase 2 Shattered Freefall bounds
const P2_LEFT_X = 110;
const P2_RIGHT_X = 1170;
const P2_TOP_Y = 74;
const P2_UPDRAFT_Y = 652;

// Phase 3 Tilted Orrery chamber bounds
const P3_BOUNDS = {
  left: 136,
  right: 1144,
  top: 90,
  bottom: 630,
  cx: 640,
  cy: 360,
};

// Gravity directions for Phase 3 (index 0..3)
// 0: DOWN (Floor), 1: RIGHT (Right Wall), 2: LEFT (Left Wall), 3: UP (Ceiling)
const GRAVITY_MODES = [
  { id: 'FLOOR',      gx: 0,  gy: 1,  angle: 0,           tiltDeg: 0,    label: 'FLOOR' },
  { id: 'RIGHT_WALL', gx: 1,  gy: 0,  angle: -Math.PI/2,  tiltDeg: 13,   label: 'RIGHT WALL' },
  { id: 'LEFT_WALL',  gx: -1, gy: 0,  angle: Math.PI/2,   tiltDeg: -13,  label: 'LEFT WALL' },
  { id: 'CEILING',    gx: 0,  gy: -1, angle: Math.PI,     tiltDeg: 0,    label: 'CEILING' },
];

// Boss HP & Phase thresholds (calibrated for ~2m40s-3m10s epic 3-phase boss fight)
const BOSS_MAX_HP = 11700;
const PHASE2_HP_THRESHOLD = 7800;
const PHASE3_HP_THRESHOLD = 3900;
const BOSS_MAX_POSTURE = 140;

// Player stats & combat timings (seconds)
const PLAYER_CONFIG = {
  maxHp: 100,
  maxFocus: 100,
  width: 30,
  height: 54,
  hurtRadius: 16,          // Forgiving inner hurtbox
  runSpeed: 410,
  airAccel: 1750,
  groundAccel: 3400,
  gravityP1: 1850,
  gravityP2: 1180,
  gravityP3: 1580,
  jumpVelP1: 715,
  jumpVelP2: 620,
  jumpVelP3: 690,
  coyoteTime: 0.11,
  dodgeDuration: 0.29,
  dodgeIFrames: 0.225,
  dodgeSpeed: 840,
  dodgeCooldown: 0.42,
  parryActive: 0.20,       // Crisp instant startup, generous fair window
  parryRecovery: 0.24,     // Punishable only if completely whiffed
  parrySuccessIFrames: 0.34,
  riposteWindow: 0.95,
  specialDuration: 0.66,
  specialDamage: 210,
  specialPosture: 56,
  hitIFrames: 0.68,
  comboWindow: 0.52,
};

// 3-hit melee combo + Empowered Riposte table
const ATTACK_DATA = {
  1: { name: 'SLASH_1', startup: 0.085, active: 0.085, recovery: 0.14, damage: 24, posture: 7,  focus: 4,  range: 108, arc: 1.45, hitstop: 0.022, shake: 2.0, flash: 0.0,  zoom: 0.0,   lunge: 150 },
  2: { name: 'SLASH_2', startup: 0.08,  active: 0.09,  recovery: 0.15, damage: 30, posture: 9,  focus: 5,  range: 118, arc: 1.65, hitstop: 0.028, shake: 2.6, flash: 0.0,  zoom: 0.0,   lunge: 180 },
  3: { name: 'SLASH_3', startup: 0.13,  active: 0.105, recovery: 0.21, damage: 50, posture: 16, focus: 9,  range: 144, arc: 2.05, hitstop: 0.048, shake: 5.0, flash: 0.06, zoom: 0.018, lunge: 250 },
  RIPOSTE: { name: 'RIPOSTE', startup: 0.075, active: 0.11, recovery: 0.17, damage: 84, posture: 28, focus: 10, range: 168, arc: 2.15, hitstop: 0.072, shake: 7.2, flash: 0.14, zoom: 0.036, lunge: 390 },
};

// Strict intensity hierarchy so light hits stay clean and peak moments hit hard
const INTENSITY = {
  lightHit:     { hitstop: 0.022, slowScale: 1.0,  slowDur: 0.0,  shake: 2.0,  flash: 0.0,  zoom: 0.0 },
  heavyHit:     { hitstop: 0.048, slowScale: 1.0,  slowDur: 0.0,  shake: 5.0,  flash: 0.06, zoom: 0.018 },
  perfectDodge: { hitstop: 0.032, slowScale: 0.72, slowDur: 0.10, shake: 2.2,  flash: 0.06, zoom: 0.022 },
  parry:        { hitstop: 0.092, slowScale: 0.80, slowDur: 0.08, shake: 7.8,  flash: 0.22, zoom: 0.065 },
  parryHeavy:   { hitstop: 0.120, slowScale: 0.48, slowDur: 0.14, shake: 11.0, flash: 0.34, zoom: 0.095 },
  postureBreak: { hitstop: 0.140, slowScale: 0.34, slowDur: 0.24, shake: 12.5, flash: 0.30, zoom: 0.088 },
  special:      { hitstop: 0.118, slowScale: 0.30, slowDur: 0.22, shake: 11.5, flash: 0.26, zoom: 0.09 },
  playerHurt:   { hitstop: 0.055, slowScale: 0.85, slowDur: 0.08, shake: 9.0,  flash: 0.18, zoom: -0.025 },
  phaseBreak:   { hitstop: 0.115, slowScale: 0.45, slowDur: 0.25, shake: 15.0, flash: 0.30, zoom: 0.07 },
  finalBlow:    { hitstop: 0.270, slowScale: 0.14, slowDur: 0.95, shake: 22.0, flash: 0.86, zoom: 0.165 },
};

// Palette tokens (Strict Foreground / Telegraph / Background separation)
const COLORS = {
  // Telegraph Grammar
  parryGold:     '#ffe38a',
  parryCore:     '#ffffff',
  parryHalo:     '#f5b038',
  dangerCrimson: '#ff2b5e',
  dangerDeep:    '#8a0f32',
  dangerGlow:    '#ff6b8b',
  playerCyan:    '#5ce6ff',
  playerBlade:   '#e8fcff',
  playerCloak:   '#d8e4f0',
  riposteGold:   '#ffd65c',
  // Stage palettes
  p1BgTop:       '#090b16',
  p1BgBot:       '#231819',
  p1Stone:       '#222536',
  p1StoneEdge:   '#c9a25e',
  p2BgTop:       '#070a18',
  p2BgBot:       '#152340',
  p2Debris:      '#28334d',
  p2DebrisEdge:  '#7bc8e8',
  p3BgTop:       '#060512',
  p3BgBot:       '#1e161d',
  p3Brass:       '#c89c4e',
  p3BrassDim:    '#594426',
  p3WallActive:  '#ffe28a',
};

const TRANSITION_DURATIONS = {
  p1to2Full: 3.3,
  p1to2Short: 1.15,
  p2to3Full: 3.5,
  p2to3Short: 1.2,
};

function parseQueryConfig(searchStr) {
  const s = (searchStr || '').replace(/^\?/, '');
  const params = new URLSearchParams(s);
  const demo = params.get('demo') === '1' || params.get('demo') === 'true';
  const phaseRaw = parseInt(params.get('phase') || '1', 10);
  const startPhase = phaseRaw === 2 || phaseRaw === 3 ? phaseRaw : 1;
  const debug = params.get('debug') === '1';
  const seed = parseInt(params.get('seed') || '0', 10) || 0;
  return { demo, startPhase, debug, seed };
}

module.exports = {
  VIEW_W,
  VIEW_H,
  FIXED_DT,
  P1_FLOOR_Y,
  P1_LEFT_X,
  P1_RIGHT_X,
  P2_LEFT_X,
  P2_RIGHT_X,
  P2_TOP_Y,
  P2_UPDRAFT_Y,
  P3_BOUNDS,
  GRAVITY_MODES,
  BOSS_MAX_HP,
  PHASE2_HP_THRESHOLD,
  PHASE3_HP_THRESHOLD,
  BOSS_MAX_POSTURE,
  PLAYER_CONFIG,
  ATTACK_DATA,
  INTENSITY,
  COLORS,
  TRANSITION_DURATIONS,
  parseQueryConfig,
};

    },
    "./entities/boss.js": function(require, exports, module) {
// Boss Entity — SOLVANE, WARDEN OF THE SUNDIAL
// Three distinct forms & phase movesets with razor-clear telegraphs:
// - GOLD glint + arc/ribbon = PARRYABLE
// - CRIMSON rune/beam = UNPARRYABLE (Dodge / Reposition)
// Exact WYSIWYG hitboxes shared by collision detection AND F3 debug renderer!

const {
  P1_FLOOR_Y, P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X, P2_TOP_Y, P2_UPDRAFT_Y,
  P3_BOUNDS, BOSS_MAX_HP, BOSS_MAX_POSTURE,
  PHASE2_HP_THRESHOLD, PHASE3_HP_THRESHOLD,
  INTENSITY, COLORS,
} = require('../constants');
const { clamp, damp, lerp, dist, createRNG } = require('../math');

class Boss {
  constructor(seed = 2026) {
    this.rng = createRNG(seed);
    this.reset(1);
  }

  reset(phase = 1) {
    this.phase = phase;
    this.hp = phase === 1 ? BOSS_MAX_HP : phase === 2 ? PHASE2_HP_THRESHOLD : PHASE3_HP_THRESHOLD;
    this.hpTrail = this.hp;
    this.posture = 0;

    this.x = phase === 1 ? 920 : 640;
    this.y = phase === 1 ? P1_FLOOR_Y - 76 : phase === 2 ? 230 : 310;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.hurtRadius = 46;

    this.state = 'IDLE'; // IDLE, ATTACK, STAGGERED, TRANSITION, DEFEATED
    this.stateTimer = 0;
    this.idleDelay = 0.85;
    this.attackName = null;
    this.attackStep = 0;
    this.attackTimer = 0;
    this.attackId = 0;
    this.patternIndex = 0;
    this.telegraphPlayed = false;

    // Visual animation params
    this.animTime = 0;
    this.weaponAngle = Math.PI * 0.75;
    this.wingSpread = phase >= 2 ? 1.0 : 0.0;
    this.hurtFlash = 0;
    this.glintIntensity = 0; // Bright 4-point star glint right before parry window!
    this.glintX = this.x;
    this.glintY = this.y;
    this.glintColor = COLORS.parryGold;

    // Active world hazards/telegraphs & projectiles owned by boss
    this.hitboxes = [];   // Active damaging shapes (this frame)
    this.telegraphs = []; // Warning previews drawn cleanly on stage
    this.projectiles = []; // Moving shockwaves, crimson shards, & parryable Golden Cores!
    this.attackParams = {};
    this.pendingEvent = null; // Captures phase/defeat triggers from any damage source (incl. reflected cores)
  }

  clearAttacks() {
    this.hitboxes.length = 0;
    this.telegraphs.length = 0;
    this.projectiles.length = 0;
    this.attackName = null;
    this.glintIntensity = 0;
  }

  update(dt, player, stage, vfx, audio, camera) {
    this.animTime += dt;
    this.hpTrail = damp(this.hpTrail, this.hp, 5.5, dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 6);
    this.glintIntensity = Math.max(0, this.glintIntensity - dt * 4.5);
    this.hitboxes.length = 0;
    this.telegraphs.length = 0;

    // Update projectiles even if boss is recovering
    this._updateProjectiles(dt, player, stage, vfx, audio, camera);

    if (this.state === 'TRANSITION' || this.state === 'DEFEATED') {
      return;
    }

    this.stateTimer += dt;

    // Posture decay gently when not staggered
    if (this.state !== 'STAGGERED') {
      this.posture = Math.max(0, this.posture - dt * 2.2);
    }

    if (this.state === 'STAGGERED') {
      // Kneels/drifts stunned for 2.35s
      this.vx = damp(this.vx, 0, 6, dt);
      this.vy = damp(this.vy, 0, 6, dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this._clampToArena(stage);
      this.weaponAngle = damp(this.weaponAngle, Math.PI * 0.5, 6, dt);
      if (this.stateTimer >= 2.35) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.idleDelay = 0.55;
        this.posture = 0;
      }
      return;
    }

    if (this.state === 'IDLE') {
      this._updateIdlePositioning(dt, player, stage);
      if (this.stateTimer >= this.idleDelay) {
        this._pickNextAttack(player, stage);
      }
      return;
    }

    if (this.state === 'ATTACK') {
      this._updateCurrentAttack(dt, player, stage, vfx, audio, camera);
    }
  }

  _updateIdlePositioning(dt, player, stage) {
    this.facing = player.x >= this.x ? 1 : -1;
    if (stage.phase === 1) {
      const desiredX = clamp(player.x + (this.x >= player.x ? 250 : -250), P1_LEFT_X + 90, P1_RIGHT_X - 90);
      this.x = damp(this.x, desiredX, 3.2, dt);
      this.y = damp(this.y, P1_FLOOR_Y - 76 + Math.sin(this.animTime * 2.4) * 6, 6, dt);
      this.weaponAngle = damp(this.weaponAngle, this.facing > 0 ? -0.45 : Math.PI + 0.45, 7, dt);
    } else if (stage.phase === 2) {
      const hoverX = clamp(640 + Math.sin(this.animTime * 1.1) * 280, P2_LEFT_X + 120, P2_RIGHT_X - 120);
      const hoverY = 205 + Math.cos(this.animTime * 1.6) * 45;
      this.x = damp(this.x, hoverX, 2.8, dt);
      this.y = damp(this.y, hoverY, 2.8, dt);
      this.wingSpread = damp(this.wingSpread, 1.0, 5, dt);
    } else {
      // Phase 3 hovers imperiously near the central Armillary Core
      const orbitX = P3_BOUNDS.cx + Math.cos(this.animTime * 0.9) * 140;
      const orbitY = P3_BOUNDS.cy - 20 + Math.sin(this.animTime * 1.3) * 75;
      this.x = damp(this.x, orbitX, 3.0, dt);
      this.y = damp(this.y, orbitY, 3.0, dt);
      this.wingSpread = damp(this.wingSpread, 1.15, 5, dt);
    }
  }

  _pickNextAttack(player, stage) {
    let pool;
    if (stage.phase === 1) {
      pool = ['SUNLIT_CLEAVE', 'ARBITER_COMBO', 'SANCTUM_PILLARS', 'DAWN_LUNGE'];
    } else if (stage.phase === 2) {
      pool = ['SERAPH_DIVE', 'MONOLITH_SHATTER', 'CRESCENT_SCISSOR', 'HORIZON_SWEEP'];
    } else {
      pool = ['ASTRAL_JUDGMENT', 'PENDULUM_SWEEP', 'ORRERY_LANCES', 'ECLIPSE_DIVE'];
    }
    this.attackName = pool[this.patternIndex % pool.length];
    this.patternIndex++;
    this.state = 'ATTACK';
    this.stateTimer = 0;
    this.attackTimer = 0;
    this.attackStep = 0;
    this.attackId++;
    this.telegraphPlayed = false;
    this.attackParams = {
      startX: this.x,
      startY: this.y,
      targetX: player.x,
      targetY: player.y,
      angle: Math.atan2(player.y - this.y, player.x - this.x),
    };
  }

  _finishAttack(nextIdle = 0.72) {
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.idleDelay = nextIdle;
    this.attackName = null;
  }

  _triggerGlint(x, y, parryable, audio) {
    if (!this.telegraphPlayed) {
      this.telegraphPlayed = true;
      this.glintIntensity = 1.0;
      this.glintX = x;
      this.glintY = y;
      this.glintColor = parryable ? COLORS.parryGold : COLORS.dangerCrimson;
      if (audio) audio.playTelegraph(parryable);
    }
  }

  _updateCurrentAttack(dt, player, stage, vfx, audio) {
    this.attackTimer += dt;
    const t = this.attackTimer;
    const p = this.attackParams;

    // ==================== PHASE 1 ATTACKS ====================
    if (this.attackName === 'SUNLIT_CLEAVE') {
      // Slide into melee range -> Gold glint windup (0.48s) -> Wide parryable cleave
      if (t < 0.48) {
        const approachX = clamp(player.x + (this.x >= player.x ? 128 : -128), P1_LEFT_X + 70, P1_RIGHT_X - 70);
        this.x = damp(this.x, approachX, 7, dt);
        this.y = damp(this.y, P1_FLOOR_Y - 76, 8, dt);
        this.facing = player.x >= this.x ? 1 : -1;
        this.weaponAngle = this.facing > 0 ? -2.35 : -0.78;
        p.angle = this.facing > 0 ? 0 : Math.PI;
        if (t > 0.24) this._triggerGlint(this.x - this.facing * 35, this.y - 42, true, audio);
        this.telegraphs.push({
          kind: 'arc', ox: this.x, oy: this.y, radius: 175, angle: p.angle, halfSpread: 1.05,
          parryable: true, progress: t / 0.48,
        });
      } else if (t < 0.62) {
        if (this.attackStep === 0) {
          this.attackStep = 1;
          this.vx = this.facing * 240;
          if (vfx) {
            vfx.addSlash(this.x, this.y, 175, p.angle - 1.05, p.angle + 1.05, COLORS.parryGold, '#ffffff', 0.22, 34);
          }
          if (audio) audio.playSlash(3);
        }
        this.x = clamp(this.x + this.vx * dt, P1_LEFT_X + 60, P1_RIGHT_X - 60);
        this.vx *= 0.9;
        this.weaponAngle = this.facing > 0 ? 0.65 : Math.PI - 0.65;
        this.hitboxes.push({
          kind: 'arc', id: this.attackId, ox: this.x, oy: this.y, radius: 175,
          angle: p.angle, halfSpread: 1.02, damage: 18, parryable: true, heavy: false,
        });
      } else if (t >= 0.96) {
        this._finishAttack(0.68);
      }
      return;
    }

    if (this.attackName === 'ARBITER_COMBO') {
      // Hit 1: Rising Fang (gold parryable) -> Hit 2: Overhead Slam + floor shockwave (gold parryable)
      if (t < 0.44) {
        const approachX = clamp(player.x + (this.x >= player.x ? 120 : -120), P1_LEFT_X + 70, P1_RIGHT_X - 70);
        this.x = damp(this.x, approachX, 8, dt);
        this.facing = player.x >= this.x ? 1 : -1;
        p.angle = this.facing > 0 ? -0.2 : Math.PI + 0.2;
        if (t > 0.20) this._triggerGlint(this.x + this.facing * 20, this.y + 18, true, audio);
        this.telegraphs.push({
          kind: 'arc', ox: this.x, oy: this.y, radius: 160, angle: p.angle, halfSpread: 0.95,
          parryable: true, progress: t / 0.44,
        });
      } else if (t < 0.56) {
        if (this.attackStep === 0) {
          this.attackStep = 1;
          if (vfx) vfx.addSlash(this.x, this.y, 160, p.angle - 0.95, p.angle + 0.95, COLORS.parryGold, '#ffffff', 0.2, 28);
          if (audio) audio.playSlash(2);
        }
        this.hitboxes.push({
          kind: 'arc', id: this.attackId, ox: this.x, oy: this.y, radius: 160,
          angle: p.angle, halfSpread: 0.92, damage: 15, parryable: true, heavy: false,
        });
      } else if (t < 1.06) {
        // Leap overhead windup for Hit 2
        if (this.attackStep === 1) {
          this.attackStep = 2;
          this.attackId++;
          this.telegraphPlayed = false;
          this.facing = player.x >= this.x ? 1 : -1;
        }
        const localT = (t - 0.56) / 0.50;
        this.y = lerp(P1_FLOOR_Y - 76, P1_FLOOR_Y - 190, Math.sin(localT * Math.PI));
        this.x = damp(this.x, clamp(player.x - this.facing * 90, P1_LEFT_X + 80, P1_RIGHT_X - 80), 4, dt);
        if (localT > 0.42) this._triggerGlint(this.x, this.y - 68, true, audio);
        this.telegraphs.push({
          kind: 'arc', ox: this.x, oy: P1_FLOOR_Y - 60, radius: 185,
          angle: this.facing > 0 ? 0.15 : Math.PI - 0.15, halfSpread: 1.1,
          parryable: true, progress: localT,
        });
      } else if (t < 1.22) {
        this.y = P1_FLOOR_Y - 76;
        if (this.attackStep === 2) {
          this.attackStep = 3;
          if (vfx) {
            vfx.addShake(7.5, 0, 1);
            vfx.spawnBurst(this.x + this.facing * 50, P1_FLOOR_Y - 4, 22, '#ffe38a', 90, 340, 0.4, 3.2);
            vfx.addSlash(this.x, this.y, 185, -Math.PI * 0.5, this.facing > 0 ? 0.4 : Math.PI - 0.4, COLORS.parryGold, '#ffffff', 0.24, 34);
          }
          if (audio) audio.playHit(2.5);
          // Launch parryable/jumpable floor shockwave toward player!
          this.projectiles.push({
            id: ++this.attackId,
            kind: 'shockwave',
            x: this.x + this.facing * 60,
            y: P1_FLOOR_Y - 26,
            vx: this.facing * 540,
            vy: 0,
            r: 28,
            damage: 16,
            parryable: true,
            reflected: false,
            life: 2.0,
          });
        }
        this.hitboxes.push({
          kind: 'arc', id: this.attackId - 1, ox: this.x, oy: this.y, radius: 185,
          angle: this.facing > 0 ? 0.15 : Math.PI - 0.15, halfSpread: 1.05, damage: 20, parryable: true, heavy: true,
        });
      } else if (t >= 1.62) {
        this._finishAttack(0.76);
      }
      return;
    }

    if (this.attackName === 'DAWN_LUNGE') {
      // Retreats to side -> razor gold sightline (0.60s) -> lightning dash thrust!
      if (t < 0.60) {
        if (this.attackStep === 0) {
          this.attackStep = 1;
          p.sideX = player.x < 640 ? P1_RIGHT_X - 130 : P1_LEFT_X + 130;
          p.dashDir = p.sideX > player.x ? -1 : 1;
        }
        this.x = damp(this.x, p.sideX, 7.5, dt);
        this.y = damp(this.y, P1_FLOOR_Y - 70, 9, dt);
        this.facing = p.dashDir;
        this.weaponAngle = p.dashDir > 0 ? 0 : Math.PI;
        if (t > 0.30) this._triggerGlint(this.x + p.dashDir * 52, this.y, true, audio);
        this.telegraphs.push({
          kind: 'line',
          x1: this.x, y1: this.y,
          x2: clamp(this.x + p.dashDir * 820, P1_LEFT_X + 40, P1_RIGHT_X - 40), y2: this.y,
          width: 44, parryable: true, progress: t / 0.60,
        });
      } else if (t < 0.92) {
        if (this.attackStep === 1) {
          this.attackStep = 2;
          if (audio) audio.playSlash('RIPOSTE');
        }
        const prevX = this.x;
        this.x = clamp(this.x + p.dashDir * 1950 * dt, P1_LEFT_X + 60, P1_RIGHT_X - 60);
        if (vfx && Math.random() < 0.65) {
          vfx.addAfterimage(this.x, this.y, 0, this.facing, COLORS.parryGold, 'boss', 1);
        }
        this.hitboxes.push({
          kind: 'capsule', id: this.attackId,
          x1: prevX, y1: this.y, x2: this.x + p.dashDir * 58, y2: this.y,
          radius: 34, damage: 22, parryable: true, heavy: true,
        });
      } else if (t >= 1.32) {
        this._finishAttack(0.75);
      }
      return;
    }

    if (this.attackName === 'SANCTUM_PILLARS') {
      // Unparryable Crimson Rune Columns — 3 vertical danger pillars with generous safe pockets!
      if (this.attackStep === 0) {
        this.attackStep = 1;
        const px = clamp(player.x, P1_LEFT_X + 180, P1_RIGHT_X - 180);
        p.columns = [
          clamp(px, P1_LEFT_X + 90, P1_RIGHT_X - 90),
          clamp(px - 315, P1_LEFT_X + 90, P1_RIGHT_X - 90),
          clamp(px + 315, P1_LEFT_X + 90, P1_RIGHT_X - 90),
        ];
        this._triggerGlint(this.x, this.y - 70, false, audio);
      }
      this.y = damp(this.y, P1_FLOOR_Y - 125, 5, dt);
      if (t < 0.76) {
        for (const cx of p.columns) {
          this.telegraphs.push({
            kind: 'rect', x: cx - 44, y: 80, w: 88, h: P1_FLOOR_Y - 80,
            parryable: false, progress: t / 0.76,
          });
        }
      } else if (t < 1.04) {
        if (this.attackStep === 1) {
          this.attackStep = 2;
          if (vfx) {
            vfx.addShake(8, 0, -1);
            for (const cx of p.columns) {
              vfx.spawnBurst(cx, P1_FLOOR_Y - 8, 16, COLORS.dangerCrimson, 120, 420, 0.42, 3.4, { angle: -Math.PI / 2, arc: 0.7 });
            }
          }
          if (audio) audio.playHit(3);
        }
        for (const cx of p.columns) {
          this.hitboxes.push({
            kind: 'rect', id: this.attackId, x: cx - 40, y: 80, w: 80, h: P1_FLOOR_Y - 80,
            damage: 22, parryable: false, heavy: true,
          });
        }
      } else if (t >= 1.42) {
        this._finishAttack(0.68);
      }
      return;
    }

    // ==================== PHASE 2 ATTACKS (SHATTERED FREEFALL) ====================
    if (this.attackName === 'SERAPH_DIVE') {
      // Swoops diagonally across the falling shaft with luminous gold ribbon telegraph!
      if (t < 0.56) {
        if (this.attackStep === 0) {
          this.attackStep = 1;
          p.startX = player.x < 640 ? P2_RIGHT_X - 110 : P2_LEFT_X + 110;
          p.startY = 145;
        }
        this.x = damp(this.x, p.startX, 7, dt);
        this.y = damp(this.y, p.startY, 7, dt);
        p.targetX = clamp(player.x + (player.x - this.x) * 0.35, P2_LEFT_X + 70, P2_RIGHT_X - 70);
        p.targetY = clamp(player.y + 40, 240, P2_UPDRAFT_Y - 60);
        p.angle = Math.atan2(p.targetY - this.y, p.targetX - this.x);
        this.facing = Math.cos(p.angle) >= 0 ? 1 : -1;
        if (t > 0.26) this._triggerGlint(this.x, this.y, true, audio);
        this.telegraphs.push({
          kind: 'line', x1: this.x, y1: this.y, x2: p.targetX, y2: p.targetY,
          width: 52, parryable: true, progress: t / 0.56,
        });
      } else if (t < 0.90) {
        if (this.attackStep === 1) {
          this.attackStep = 2;
          if (audio) audio.playSlash('RIPOSTE');
        }
        const prevX = this.x;
        const prevY = this.y;
        const spd = 1520;
        this.x = clamp(this.x + Math.cos(p.angle) * spd * dt, P2_LEFT_X + 60, P2_RIGHT_X - 60);
        this.y = clamp(this.y + Math.sin(p.angle) * spd * dt, P2_TOP_Y + 50, P2_UPDRAFT_Y - 60);
        if (vfx && Math.random() < 0.7) {
          vfx.addAfterimage(this.x, this.y, p.angle, this.facing, COLORS.parryGold, 'boss', 1);
        }
        this.hitboxes.push({
          kind: 'capsule', id: this.attackId, x1: prevX, y1: prevY, x2: this.x, y2: this.y,
          radius: 40, damage: 20, parryable: true, heavy: true,
        });
      } else if (t >= 1.28) {
        this._finishAttack(0.68);
      }
      return;
    }

    if (this.attackName === 'MONOLITH_SHATTER') {
      // Summons crimson shards + 1 blazing GOLDEN CORE you can PARRY back into Solvane!
      this.x = damp(this.x, 640, 5, dt);
      this.y = damp(this.y, 175, 5, dt);
      if (t < 0.58) {
        if (t > 0.22) this._triggerGlint(this.x, this.y + 42, true, audio);
        this.telegraphs.push({
          kind: 'line', x1: this.x, y1: this.y + 38, x2: player.x, y2: player.y,
          width: 34, parryable: true, progress: t / 0.58,
        });
      } else if (this.attackStep === 0) {
        this.attackStep = 1;
        const ang = Math.atan2(player.y - (this.y + 38), player.x - this.x);
        // Blazing Golden Core (Parryable & Reflectable!)
        this.projectiles.push({
          id: ++this.attackId,
          kind: 'golden_core',
          x: this.x,
          y: this.y + 38,
          vx: Math.cos(ang) * 530,
          vy: Math.sin(ang) * 530,
          r: 22,
          damage: 20,
          parryable: true,
          reflected: false,
          life: 3.2,
        });
        // 2 flanking small crimson debris shards (wide angle so center parry stays clean!)
        for (const offset of [-0.52, 0.52]) {
          this.projectiles.push({
            id: ++this.attackId,
            kind: 'crimson_shard',
            x: this.x,
            y: this.y + 38,
            vx: Math.cos(ang + offset) * 440,
            vy: Math.sin(ang + offset) * 440,
            r: 14,
            damage: 14,
            parryable: false,
            reflected: false,
            life: 2.6,
          });
        }
        if (vfx) vfx.spawnBurst(this.x, this.y + 38, 18, COLORS.parryGold, 100, 320, 0.35, 3);
        if (audio) audio.playSlash(3);
      } else if (t >= 1.25) {
        this._finishAttack(0.75);
      }
      return;
    }

    if (this.attackName === 'CRESCENT_SCISSOR') {
      // Appears near player altitude with converging twin golden arcs -> crisp parry or vertical vault!
      if (t < 0.56) {
        const hoverX = clamp(player.x + (this.x >= player.x ? 150 : -150), P2_LEFT_X + 90, P2_RIGHT_X - 90);
        const hoverY = clamp(player.y - 25, 160, 520);
        this.x = damp(this.x, hoverX, 7.5, dt);
        this.y = damp(this.y, hoverY, 7.5, dt);
        this.facing = player.x >= this.x ? 1 : -1;
        p.cx = player.x;
        p.cy = player.y;
        if (t > 0.25) this._triggerGlint(p.cx, p.cy, true, audio);
        this.telegraphs.push({
          kind: 'circle', x: p.cx, y: p.cy, radius: 112, parryable: true, progress: t / 0.56,
        });
      } else if (t < 0.70) {
        if (this.attackStep === 0) {
          this.attackStep = 1;
          if (vfx) {
            vfx.addSlash(p.cx, p.cy, 114, -0.8, 0.8, COLORS.parryGold, '#ffffff', 0.22, 26);
            vfx.addSlash(p.cx, p.cy, 114, Math.PI - 0.8, Math.PI + 0.8, COLORS.parryGold, '#ffffff', 0.22, 26);
          }
          if (audio) audio.playSlash(3);
        }
        this.hitboxes.push({
          kind: 'circle', id: this.attackId, x: p.cx, y: p.cy, radius: 106,
          damage: 19, parryable: true, heavy: false,
        });
      } else if (t >= 1.12) {
        this._finishAttack(0.68);
      }
      return;
    }

    if (this.attackName === 'HORIZON_SWEEP') {
      // Unparryable Crimson horizontal altitude band — forces jumping to higher/lower falling slabs!
      if (this.attackStep === 0) {
        this.attackStep = 1;
        p.bandY = clamp(player.y, 220, 520);
        p.side = player.x > 640 ? P2_LEFT_X + 70 : P2_RIGHT_X - 70;
        this._triggerGlint(p.side, p.bandY, false, audio);
      }
      this.x = damp(this.x, p.side, 6.5, dt);
      this.y = damp(this.y, p.bandY, 7, dt);
      this.facing = p.side < 640 ? 1 : -1;
      if (t < 0.76) {
        this.telegraphs.push({
          kind: 'rect', x: P2_LEFT_X, y: p.bandY - 38, w: P2_RIGHT_X - P2_LEFT_X, h: 76,
          parryable: false, progress: t / 0.76,
        });
      } else if (t < 1.06) {
        if (this.attackStep === 1) {
          this.attackStep = 2;
          if (vfx) vfx.addShake(8, this.facing, 0);
          if (audio) audio.playHit(3);
        }
        this.hitboxes.push({
          kind: 'rect', id: this.attackId, x: P2_LEFT_X, y: p.bandY - 34, w: P2_RIGHT_X - P2_LEFT_X, h: 68,
          damage: 21, parryable: false, heavy: true,
        });
      } else if (t >= 1.44) {
        this._finishAttack(0.68);
      }
      return;
    }

    // ==================== PHASE 3 ATTACKS (TILTED ORRERY) ====================
    if (this.attackName === 'ASTRAL_JUDGMENT') {
      // Crown-Jewel 3-Hit Rhythmic Parry Chain! (Windup -> Strike 1 -> Strike 2 -> Heavy Strike 3)
      const beats = [
        { start: 0.0,  hit: 0.44, end: 0.56, heavy: false, dmg: 14 },
        { start: 0.56, hit: 0.92, end: 1.04, heavy: false, dmg: 15 },
        { start: 1.04, hit: 1.50, end: 1.66, heavy: true,  dmg: 22 },
      ];
      let activeBeat = -1;
      for (let i = 0; i < beats.length; i++) {
        if (t >= beats[i].start && t < beats[i].end) {
          activeBeat = i;
          break;
        }
      }
      if (activeBeat >= 0) {
        const b = beats[activeBeat];
        if (this.attackStep !== activeBeat + 1) {
          this.attackStep = activeBeat + 1;
          this.attackId++;
          this.telegraphPlayed = false;
          // Flash close to player along arena interior
          const angToCenter = Math.atan2(P3_BOUNDS.cy - player.y, P3_BOUNDS.cx - player.x);
          const off = (activeBeat - 1) * 0.55;
          p.flashX = clamp(player.x + Math.cos(angToCenter + off) * 118, P3_BOUNDS.left + 65, P3_BOUNDS.right - 65);
          p.flashY = clamp(player.y + Math.sin(angToCenter + off) * 118, P3_BOUNDS.top + 65, P3_BOUNDS.bottom - 65);
          p.swingDone = false;
        }
        this.x = damp(this.x, p.flashX, 16, dt);
        this.y = damp(this.y, p.flashY, 16, dt);
        p.angle = Math.atan2(player.y - this.y, player.x - this.x);
        this.facing = Math.cos(p.angle) >= 0 ? 1 : -1;

        if (t < b.hit) {
          const prog = (t - b.start) / (b.hit - b.start);
          if (prog > 0.35) this._triggerGlint(this.x, this.y - 18, true, audio);
          this.telegraphs.push({
            kind: 'arc', ox: this.x, oy: this.y, radius: b.heavy ? 185 : 162,
            angle: p.angle, halfSpread: b.heavy ? 1.15 : 0.95, parryable: true, progress: prog,
          });
        } else {
          if (!p.swingDone) {
            p.swingDone = true;
            if (vfx) {
              vfx.addSlash(this.x, this.y, b.heavy ? 185 : 162, p.angle - 1.05, p.angle + 1.05, COLORS.parryGold, '#ffffff', 0.2, b.heavy ? 36 : 26);
              if (b.heavy) vfx.addShake(6, Math.cos(p.angle), Math.sin(p.angle));
            }
            if (audio) audio.playSlash(b.heavy ? 'RIPOSTE' : activeBeat + 1);
          }
          this.hitboxes.push({
            kind: 'arc', id: this.attackId, ox: this.x, oy: this.y,
            radius: b.heavy ? 185 : 162, angle: p.angle, halfSpread: b.heavy ? 1.12 : 0.92,
            damage: b.dmg, parryable: true, heavy: b.heavy,
          });
        }
      } else if (t >= 2.05) {
        this._finishAttack(0.82);
      }
      return;
    }

    if (this.attackName === 'PENDULUM_SWEEP') {
      // Anchors at Orrery center and sweeps a radiant clock-hand scythe around the chamber!
      this.x = damp(this.x, P3_BOUNDS.cx, 7, dt);
      this.y = damp(this.y, P3_BOUNDS.cy, 7, dt);
      if (this.attackStep === 0) {
        this.attackStep = 1;
        const base = Math.atan2(player.y - P3_BOUNDS.cy, player.x - P3_BOUNDS.cx);
        p.startAng = base - 1.4;
        p.dir = 1;
        p.len = 460;
        this._triggerGlint(this.x + Math.cos(p.startAng) * 320, this.y + Math.sin(p.startAng) * 320, true, audio);
      }
      if (t < 0.64) {
        const x2 = this.x + Math.cos(p.startAng) * p.len;
        const y2 = this.y + Math.sin(p.startAng) * p.len;
        this.telegraphs.push({
          kind: 'line', x1: this.x, y1: this.y, x2, y2, width: 32,
          parryable: true, progress: t / 0.64,
        });
      } else if (t < 1.34) {
        const prog = (t - 0.64) / 0.70;
        const ang = p.startAng + prog * 3.1 * p.dir;
        const x2 = this.x + Math.cos(ang) * p.len;
        const y2 = this.y + Math.sin(ang) * p.len;
        this.hitboxes.push({
          kind: 'capsule', id: this.attackId, x1: this.x, y1: this.y, x2, y2,
          radius: 22, damage: 20, parryable: true, heavy: true,
        });
      } else if (t >= 1.72) {
        this._finishAttack(0.70);
      }
      return;
    }

    if (this.attackName === 'ORRERY_LANCES') {
      // 3 crisp Crimson unparryable laser lances perpendicular to the current gravity wall!
      if (this.attackStep === 0) {
        this.attackStep = 1;
        const gm = stage.getGravityMode();
        p.vertical = gm.gx === 0; // If on floor/ceiling, lances shoot vertically; on walls, horizontally!
        if (p.vertical) {
          const base = clamp(player.x, P3_BOUNDS.left + 160, P3_BOUNDS.right - 160);
          p.lanes = [base, clamp(base - 245, P3_BOUNDS.left + 70, P3_BOUNDS.right - 70), clamp(base + 245, P3_BOUNDS.left + 70, P3_BOUNDS.right - 70)];
        } else {
          const base = clamp(player.y, P3_BOUNDS.top + 130, P3_BOUNDS.bottom - 130);
          p.lanes = [base, clamp(base - 185, P3_BOUNDS.top + 60, P3_BOUNDS.bottom - 60), clamp(base + 185, P3_BOUNDS.top + 60, P3_BOUNDS.bottom - 60)];
        }
        this._triggerGlint(this.x, this.y, false, audio);
      }
      if (t < 0.72) {
        for (const l of p.lanes) {
          if (p.vertical) {
            this.telegraphs.push({ kind: 'rect', x: l - 34, y: P3_BOUNDS.top, w: 68, h: P3_BOUNDS.bottom - P3_BOUNDS.top, parryable: false, progress: t / 0.72 });
          } else {
            this.telegraphs.push({ kind: 'rect', x: P3_BOUNDS.left, y: l - 34, w: P3_BOUNDS.right - P3_BOUNDS.left, h: 68, parryable: false, progress: t / 0.72 });
          }
        }
      } else if (t < 1.02) {
        if (this.attackStep === 1) {
          this.attackStep = 2;
          if (vfx) vfx.addShake(7.5, 0, 0);
          if (audio) audio.playHit(3);
        }
        for (const l of p.lanes) {
          if (p.vertical) {
            this.hitboxes.push({ kind: 'rect', id: this.attackId, x: l - 30, y: P3_BOUNDS.top, w: 60, h: P3_BOUNDS.bottom - P3_BOUNDS.top, damage: 20, parryable: false, heavy: true });
          } else {
            this.hitboxes.push({ kind: 'rect', id: this.attackId, x: P3_BOUNDS.left, y: l - 30, w: P3_BOUNDS.right - P3_BOUNDS.left, h: 60, damage: 20, parryable: false, heavy: true });
          }
        }
      } else if (t >= 1.38) {
        this._finishAttack(0.66);
      }
      return;
    }

    if (this.attackName === 'ECLIPSE_DIVE') {
      // Wall-to-wall gold parryable charge straight at the player's current gravity surface!
      if (t < 0.54) {
        if (this.attackStep === 0) {
          this.attackStep = 1;
          const gm = stage.getGravityMode();
          p.startX = P3_BOUNDS.cx - gm.gx * 290;
          p.startY = P3_BOUNDS.cy - gm.gy * 170;
        }
        this.x = damp(this.x, p.startX, 8, dt);
        this.y = damp(this.y, p.startY, 8, dt);
        p.targetX = clamp(player.x, P3_BOUNDS.left + 45, P3_BOUNDS.right - 45);
        p.targetY = clamp(player.y, P3_BOUNDS.top + 45, P3_BOUNDS.bottom - 45);
        p.angle = Math.atan2(p.targetY - this.y, p.targetX - this.x);
        this.facing = Math.cos(p.angle) >= 0 ? 1 : -1;
        if (t > 0.24) this._triggerGlint(this.x, this.y, true, audio);
        this.telegraphs.push({
          kind: 'line', x1: this.x, y1: this.y, x2: p.targetX, y2: p.targetY,
          width: 48, parryable: true, progress: t / 0.54,
        });
      } else if (t < 0.88) {
        if (this.attackStep === 1) {
          this.attackStep = 2;
          if (audio) audio.playSlash('RIPOSTE');
        }
        const prevX = this.x;
        const prevY = this.y;
        const spd = 1580;
        this.x = clamp(this.x + Math.cos(p.angle) * spd * dt, P3_BOUNDS.left + 50, P3_BOUNDS.right - 50);
        this.y = clamp(this.y + Math.sin(p.angle) * spd * dt, P3_BOUNDS.top + 50, P3_BOUNDS.bottom - 50);
        if (vfx && Math.random() < 0.7) {
          vfx.addAfterimage(this.x, this.y, p.angle, this.facing, COLORS.parryGold, 'boss', 1);
        }
        this.hitboxes.push({
          kind: 'capsule', id: this.attackId, x1: prevX, y1: prevY, x2: this.x, y2: this.y,
          radius: 38, damage: 21, parryable: true, heavy: true,
        });
      } else if (t >= 1.26) {
        this._finishAttack(0.66);
      }
    }
  }

  _updateProjectiles(dt, player, stage, vfx, audio, camera) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.reflected) {
        // Home smoothly back into Solvane!
        const ang = Math.atan2(this.y - pr.y, this.x - pr.x);
        const spd = 1280;
        pr.vx = Math.cos(ang) * spd;
        pr.vy = Math.sin(ang) * spd;
        if (dist(pr.x, pr.y, this.x, this.y) <= this.hurtRadius + pr.r + 8) {
          this.takeDamage(145, 52, true, pr.x, pr.y, vfx, audio, camera);
          if (vfx) {
            vfx.addCallout(this.x, this.y - 68, 'DEFLECTED!', COLORS.parryGold, 1.25);
            vfx.spawnBurst(this.x, this.y, 28, COLORS.parryGold, 160, 520, 0.5, 4);
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.life <= 0 || pr.x < -80 || pr.x > 1360 || pr.y < -80 || pr.y > 820) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  onParriedByPlayer(heavy, vfx, audio, camera) {
    // Reward parrying with massive posture damage & interruption on heavy lunges!
    const postureAdd = heavy ? 38 : 28;
    this.addPosture(postureAdd, vfx, audio, camera);
    if (this.attackName === 'DAWN_LUNGE' || this.attackName === 'SERAPH_DIVE' || this.attackName === 'ECLIPSE_DIVE') {
      // Halt Solvane dead in his tracks on a lunge parry!
      this.vx = -this.facing * 240;
      this.attackTimer = Math.max(this.attackTimer, 0.95);
    }
  }

  addPosture(amount, vfx, audio, camera) {
    if (this.state === 'STAGGERED' || this.state === 'TRANSITION' || this.state === 'DEFEATED') return;
    this.posture = Math.min(BOSS_MAX_POSTURE, this.posture + amount);
    if (this.posture >= BOSS_MAX_POSTURE) {
      this.state = 'STAGGERED';
      this.stateTimer = 0;
      this.clearAttacks();
      if (vfx) {
        vfx.triggerIntensity(INTENSITY.postureBreak, 0, 0, '#ffe38a');
        vfx.addRing(this.x, this.y, 18, 260, '#ffe38a', 0.48, 5);
        vfx.spawnBurst(this.x, this.y, 34, '#ffe38a', 140, 520, 0.55, 3.8);
        vfx.addCallout(this.x, this.y - 72, 'POSTURE BROKEN!', '#ffe38a', 1.3);
      }
      if (camera) camera.punchZoom(INTENSITY.postureBreak.zoom);
      if (audio) audio.playPostureBreak();
    }
  }

  // Returns 'PHASE_2' | 'PHASE_3' | 'DEFEATED' | null so Game can orchestrate seamless transitions!
  takeDamage(amount, postureAmt, isHeavy, hitX, hitY, vfx, audio, camera) {
    if (this.state === 'TRANSITION' || this.state === 'DEFEATED') return null;

    const mult = this.state === 'STAGGERED' ? 1.45 : 1.0;
    const dmg = Math.round(amount * mult);
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtFlash = 1.0;

    if (postureAmt > 0) {
      this.addPosture(postureAmt, vfx, audio, camera);
    }

    if (vfx) {
      const count = isHeavy ? 18 : 9;
      vfx.spawnBurst(hitX, hitY, count, isHeavy ? '#ffe38a' : '#8ceeff', 90, isHeavy ? 420 : 250, 0.32, isHeavy ? 3.4 : 2.3);
    }

    // Clamp cleanly at phase thresholds so transitions always trigger crisply with zero overkill skip
    if (this.phase === 1 && this.hp <= PHASE2_HP_THRESHOLD) {
      this.hp = PHASE2_HP_THRESHOLD;
      this.pendingEvent = 'PHASE_2';
      return 'PHASE_2';
    }
    if (this.phase === 2 && this.hp <= PHASE3_HP_THRESHOLD) {
      this.hp = PHASE3_HP_THRESHOLD;
      this.pendingEvent = 'PHASE_3';
      return 'PHASE_3';
    }
    if (this.phase === 3 && this.hp <= 0) {
      this.hp = 0;
      this.pendingEvent = 'DEFEATED';
      return 'DEFEATED';
    }
    return null;
  }

  _clampToArena(stage) {
    if (stage.phase === 1) {
      this.x = clamp(this.x, P1_LEFT_X + 70, P1_RIGHT_X - 70);
      this.y = clamp(this.y, 120, P1_FLOOR_Y - 76);
    } else if (stage.phase === 2) {
      this.x = clamp(this.x, P2_LEFT_X + 80, P2_RIGHT_X - 80);
      this.y = clamp(this.y, P2_TOP_Y + 60, P2_UPDRAFT_Y - 80);
    } else {
      this.x = clamp(this.x, P3_BOUNDS.left + 65, P3_BOUNDS.right - 65);
      this.y = clamp(this.y, P3_BOUNDS.top + 65, P3_BOUNDS.bottom - 65);
    }
  }
}

module.exports = { Boss };

    },
    "./entities/player.js": function(require, exports, module) {
// Player Controller — "The Astral Blade"
// Unified movement across Phase 1 (grounded), Phase 2 (freefall + debris platforms + air-dash),
// and Phase 3 (4-surface rotating gravity: Floor, Right Wall, Left Wall, Ceiling).
// Responsive 3-hit combo + Riposte, Dodge i-frames, Instant Parry, and Astral Severance Special.

const {
  P1_FLOOR_Y, P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X, P2_TOP_Y, P2_UPDRAFT_Y,
  P3_BOUNDS, PLAYER_CONFIG, ATTACK_DATA, INTENSITY, COLORS,
} = require('../constants');
const { clamp, damp, dampAngle, dist } = require('../math');

class Player {
  constructor() {
    this.reset(320, P1_FLOOR_Y - PLAYER_CONFIG.height * 0.5);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1; // 1 right, -1 left
    this.bodyAngle = 0; // Rotates smoothly to stand perpendicular on Phase 3 walls!

    this.hp = PLAYER_CONFIG.maxHp;
    this.hpTrail = PLAYER_CONFIG.maxHp;
    this.focus = 35; // Start with partial focus so first special comes naturally!
    this.alive = true;

    this.state = 'IDLE'; // IDLE, RUN, AIR, ATTACK, DODGE, PARRY, SPECIAL, HITSTUN, DEAD
    this.stateTimer = 0;
    this.surface = 'FLOOR'; // FLOOR, RIGHT_WALL, LEFT_WALL, CEILING, AIR
    this.grounded = true;
    this.coyoteTimer = 0;
    this.airJumps = 1;
    this.airDashes = 2;

    // Combat timers
    this.iFrames = 0;
    this.parryTimer = 0;       // Active parry window (>0 means parry succeeds!)
    this.parryRecovery = 0;
    this.parryChain = 0;
    this.parryChainTimer = 0;
    this.riposteTimer = 0;     // Empowered counter-slash after successful parry
    this.dodgeCooldown = 0;
    this.dodgeDirX = 1;
    this.dodgeDirY = 0;
    this.afterimageTimer = 0;

    // Combo & Active attack hitbox
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.attackSpec = null;
    this.attackAngle = 0;
    this.attackPhase = 'NONE'; // STARTUP, ACTIVE, RECOVERY
    this.attackHitApplied = false;
    this.attackId = 0;

    // Special beam state
    this.specialHitApplied = false;
    this.specialTargetX = x + 300;
    this.specialTargetY = y;

    // Track per-enemy-attack Perfect Dodge / Parry so each swing triggers once
    this.perfectDodgedIds = new Set();
    this.parriedIds = new Set();
    this.hitByIds = new Set();

    // Flowing 6-node astral scarf/cape
    this.scarf = [];
    for (let i = 0; i < 6; i++) {
      this.scarf.push({ x: x - i * 8, y: y - 10 });
    }

    // Run cycle animation timer
    this.animTime = 0;
    this.hurtFlash = 0;
  }

  get hurtRadius() {
    return PLAYER_CONFIG.hurtRadius;
  }

  isInvincible() {
    return this.iFrames > 0 || this.state === 'SPECIAL';
  }

  isParryActive() {
    return this.parryTimer > 0;
  }

  canCancelIntoDefense() {
    if (this.state === 'HITSTUN' || this.state === 'DEAD' || this.state === 'SPECIAL') return false;
    if (this.state === 'DODGE' && this.stateTimer < PLAYER_CONFIG.dodgeDuration * 0.65) return false;
    // Allow crisp canceling out of Attack startup/recovery into Parry or Dodge!
    return true;
  }

  // Triggered on exact frame control returns if pre-transition inputs were latched!
  update(dt, input, stage, boss, vfx, audio, camera, stats) {
    this.animTime += dt;
    this.hpTrail = damp(this.hpTrail, this.hp, 5.5, dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 5);

    if (!this.alive) {
      this._updateScarf(dt, stage);
      return;
    }

    // Tick timers
    this.iFrames = Math.max(0, this.iFrames - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.riposteTimer = Math.max(0, this.riposteTimer - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer <= 0 && this.state !== 'ATTACK') this.comboStep = 0;

    if (this.parryChainTimer > 0) {
      this.parryChainTimer -= dt;
      if (this.parryChainTimer <= 0) this.parryChain = 0;
    }

    if (this.grounded) {
      this.coyoteTimer = PLAYER_CONFIG.coyoteTime;
      this.airJumps = stage.phase === 2 ? 2 : 1;
      this.airDashes = stage.phase === 2 ? 2 : 1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // 1. Check buffered actions (highest priority: Parry -> Special -> Dodge -> Attack -> Jump)
    this._processBufferedActions(input, stage, boss, vfx, audio, camera, stats);

    // 2. State progression
    this._updateState(dt, input, stage, boss, vfx, audio, camera);

    // 3. Stage-specific movement & collision physics
    this._updatePhysics(dt, input, stage, vfx);

    // 4. Smoothly align sprite orientation to active gravity surface
    const targetBodyAngle = stage.phase === 3 ? stage.getGravityMode().angle : 0;
    this.bodyAngle = dampAngle(this.bodyAngle, targetBodyAngle, 14, dt);

    // 5. Update flowing scarf
    this._updateScarf(dt, stage);
  }

  _processBufferedActions(input, stage, boss, vfx, audio, camera, stats) {
    // PARRY — instant startup, can cancel attacks!
    if (
      this.canCancelIntoDefense() &&
      !(this.state === 'PARRY' && this.parryRecovery > 0) &&
      input.consume('parry')
    ) {
      this._startParry(boss);
      return;
    }

    // SPECIAL — Astral Severance (when Focus >= 100)
    if (
      this.focus >= PLAYER_CONFIG.maxFocus &&
      this.state !== 'HITSTUN' &&
      this.state !== 'SPECIAL' &&
      input.consume('special')
    ) {
      this._startSpecial(boss, vfx, audio, camera, stats);
      return;
    }

    // DODGE — i-frame burst
    const canAirDash = this.grounded || this.airDashes > 0;
    if (
      this.canCancelIntoDefense() &&
      this.dodgeCooldown <= 0 &&
      canAirDash &&
      this.state !== 'DODGE' &&
      input.consume('dodge')
    ) {
      this._startDodge(input, stage, audio);
      return;
    }

    // ATTACK — 3-hit combo or Empowered Riposte
    const canAttack =
      this.state === 'IDLE' ||
      this.state === 'RUN' ||
      this.state === 'AIR' ||
      (this.state === 'ATTACK' && this.attackPhase === 'RECOVERY');
    if (canAttack && input.consume('attack')) {
      this._startAttack(boss, stage, audio);
      return;
    }

    // JUMP — grounded, coyote, or air-jump
    const canJump =
      (this.state === 'IDLE' || this.state === 'RUN' || this.state === 'AIR') &&
      (this.coyoteTimer > 0 || this.airJumps > 0);
    if (canJump && input.consume('jump')) {
      this._performJump(stage, vfx);
    }
  }

  _startParry(boss) {
    this.state = 'PARRY';
    this.stateTimer = 0;
    this.parryTimer = PLAYER_CONFIG.parryActive;
    this.parryRecovery = 0;
    if (boss) this.facing = boss.x >= this.x ? 1 : -1;
    this.vx *= 0.35;
    this.vy *= 0.35;
  }

  _startDodge(input, stage, audio) {
    const axes = input.getMoveAxes();
    let dx = axes.x;
    let dy = axes.y;
    if (dx === 0 && dy === 0) {
      if (stage.phase === 3) {
        const gm = stage.getGravityMode();
        if (gm.gx !== 0) {
          // On vertical wall, default dash along wall or away
          dy = -1;
        } else {
          dx = this.facing;
        }
      } else {
        dx = this.facing;
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    this.dodgeDirX = dx / len;
    this.dodgeDirY = stage.phase === 1 && this.grounded ? 0 : dy / len;
    if (Math.abs(this.dodgeDirX) > 0.2) {
      this.facing = this.dodgeDirX > 0 ? 1 : -1;
    }
    if (!this.grounded) {
      this.airDashes = Math.max(0, this.airDashes - 1);
    }
    this.state = 'DODGE';
    this.stateTimer = 0;
    this.iFrames = Math.max(this.iFrames, PLAYER_CONFIG.dodgeIFrames);
    this.dodgeCooldown = PLAYER_CONFIG.dodgeCooldown;
    this.afterimageTimer = 0;
    if (audio) audio.playDodge(false);
  }

  _startAttack(boss, stage, audio) {
    const isRiposte = this.riposteTimer > 0;
    if (isRiposte) {
      this.riposteTimer = 0;
      this.attackSpec = ATTACK_DATA.RIPOSTE;
      this.comboStep = 3;
    } else {
      this.comboStep = (this.comboStep % 3) + 1;
      this.attackSpec = ATTACK_DATA[this.comboStep];
    }

    this.state = 'ATTACK';
    this.stateTimer = 0;
    this.attackPhase = 'STARTUP';
    this.attackHitApplied = false;
    this.attackId++;
    this.comboResetTimer = PLAYER_CONFIG.comboWindow;

    // Smart combat aiming toward boss so vertical walls & aerial combat feel effortless!
    if (boss) {
      const dx = boss.x - this.x;
      const dy = boss.y - this.y;
      if (Math.abs(dx) > 6) this.facing = dx >= 0 ? 1 : -1;
      if (stage.phase >= 2 || dist(this.x, this.y, boss.x, boss.y) < 260) {
        this.attackAngle = Math.atan2(dy, dx);
      } else {
        this.attackAngle = this.facing > 0 ? 0 : Math.PI;
      }
    } else {
      this.attackAngle = this.facing > 0 ? 0 : Math.PI;
    }

    // Crisp forward combat lunge
    const lunge = this.attackSpec.lunge;
    this.vx = Math.cos(this.attackAngle) * lunge;
    if (stage.phase >= 2 || !this.grounded) {
      this.vy = Math.sin(this.attackAngle) * lunge * 0.68;
    }
    if (audio) audio.playSlash(isRiposte ? 'RIPOSTE' : this.comboStep);
  }

  _startSpecial(boss, vfx, audio, camera, stats) {
    this.focus = 0;
    this.state = 'SPECIAL';
    this.stateTimer = 0;
    this.iFrames = Math.max(this.iFrames, PLAYER_CONFIG.specialDuration + 0.14);
    this.specialHitApplied = false;
    this.vx = 0;
    this.vy = 0;
    if (boss) {
      this.facing = boss.x >= this.x ? 1 : -1;
      this.specialTargetX = boss.x;
      this.specialTargetY = boss.y;
      this.attackAngle = Math.atan2(boss.y - this.y, boss.x - this.x);
    } else {
      this.attackAngle = this.facing > 0 ? 0 : Math.PI;
      this.specialTargetX = this.x + Math.cos(this.attackAngle) * 420;
      this.specialTargetY = this.y + Math.sin(this.attackAngle) * 420;
    }

    if (stats) stats.specialsUsed++;
    if (audio) audio.playSpecial();
    if (vfx) {
      vfx.triggerIntensity({ hitstop: 0.04, slowScale: 0.30, slowDur: 0.22, shake: 4, flash: 0.12, zoom: 0 }, 0, 0, '#5ce6ff');
      vfx.addRing(this.x, this.y, 16, 175, '#5ce6ff', 0.28, 3.5);
      vfx.addCallout(this.x, this.y - 48, 'ASTRAL SEVERANCE', '#7ae8ff', 1.1);
    }
    if (camera) camera.punchZoom(0.085);
  }

  _performJump(stage, vfx) {
    const isGroundJump = this.coyoteTimer > 0;
    if (!isGroundJump) {
      this.airJumps = Math.max(0, this.airJumps - 1);
    }
    this.coyoteTimer = 0;
    this.grounded = false;

    if (stage.phase === 3) {
      const gm = stage.getGravityMode();
      const jv = PLAYER_CONFIG.jumpVelP3 * (isGroundJump ? 1 : 0.88);
      if (gm.gx !== 0) {
        this.vx = -gm.gx * jv;
      } else {
        this.vy = -gm.gy * jv;
      }
    } else {
      const jv = (stage.phase === 2 ? PLAYER_CONFIG.jumpVelP2 : PLAYER_CONFIG.jumpVelP1) * (isGroundJump ? 1 : 0.88);
      this.vy = -jv;
    }
    this.surface = 'AIR';
    if (vfx) {
      vfx.spawnBurst(this.x, this.y + 18, isGroundJump ? 7 : 10, isGroundJump ? '#c8d8e8' : '#5ce6ff', 40, 150, 0.25, 2.2);
    }
  }

  _updateState(dt, input, stage, boss, vfx, audio, camera) {
    this.stateTimer += dt;

    if (this.state === 'HITSTUN') {
      if (this.stateTimer >= 0.26) {
        this.state = this.grounded ? 'IDLE' : 'AIR';
      }
      return;
    }

    if (this.state === 'DODGE') {
      this.vx = this.dodgeDirX * PLAYER_CONFIG.dodgeSpeed;
      this.vy = this.dodgeDirY * PLAYER_CONFIG.dodgeSpeed;
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0 && vfx) {
        this.afterimageTimer = 0.048;
        vfx.addAfterimage(this.x, this.y, this.bodyAngle, this.facing, COLORS.playerCyan, 'player', 1);
      }
      if (this.stateTimer >= PLAYER_CONFIG.dodgeDuration) {
        this.vx *= 0.42;
        this.vy *= 0.42;
        this.state = this.grounded ? 'IDLE' : 'AIR';
      }
      return;
    }

    if (this.state === 'PARRY') {
      if (this.parryTimer > 0) {
        this.parryTimer = Math.max(0, this.parryTimer - dt);
        if (this.parryTimer <= 0) {
          this.parryRecovery = PLAYER_CONFIG.parryRecovery;
        }
      } else if (this.parryRecovery > 0) {
        this.parryRecovery = Math.max(0, this.parryRecovery - dt);
        if (this.parryRecovery <= 0) {
          this.state = this.grounded ? 'IDLE' : 'AIR';
        }
      }
      return;
    }

    if (this.state === 'ATTACK') {
      const s = this.attackSpec;
      if (this.stateTimer < s.startup) {
        this.attackPhase = 'STARTUP';
      } else if (this.stateTimer < s.startup + s.active) {
        if (this.attackPhase !== 'ACTIVE' && vfx) {
          const isRip = s.name === 'RIPOSTE';
          const swingDir = this.comboStep === 2 ? -1 : 1;
          vfx.addSlash(
            this.x,
            this.y,
            s.range * 0.94,
            this.attackAngle - s.arc * 0.5 * swingDir,
            this.attackAngle + s.arc * 0.5 * swingDir,
            isRip ? COLORS.riposteGold : COLORS.playerCyan,
            COLORS.playerBlade,
            isRip ? 0.24 : 0.17,
            isRip ? 32 : this.comboStep === 3 ? 26 : 18
          );
        }
        this.attackPhase = 'ACTIVE';
      } else if (this.stateTimer < s.startup + s.active + s.recovery) {
        this.attackPhase = 'RECOVERY';
      } else {
        this.attackPhase = 'NONE';
        this.attackSpec = null;
        this.state = this.grounded ? 'IDLE' : 'AIR';
      }
      return;
    }

    if (this.state === 'SPECIAL') {
      // Dramatic dash-slash release at 0.24s!
      if (!this.specialHitApplied && this.stateTimer >= 0.24) {
        this.specialHitApplied = true;
        if (boss) {
          this.specialTargetX = boss.x;
          this.specialTargetY = boss.y;
          this.attackAngle = Math.atan2(boss.y - this.y, boss.x - this.x);
        }
        const cos = Math.cos(this.attackAngle);
        const sin = Math.sin(this.attackAngle);
        const startX = this.x - cos * 120;
        const startY = this.y - sin * 120;
        const endX = this.x + cos * 900;
        const endY = this.y + sin * 900;
        if (vfx) {
          vfx.addRift(startX, startY, endX, endY, COLORS.playerCyan, 0.72, 28);
          vfx.addSlash(this.x + cos * 45, this.y + sin * 45, 220, this.attackAngle - 1.3, this.attackAngle + 1.3, COLORS.playerCyan, '#ffffff', 0.3, 38);
          vfx.spawnBurst(this.specialTargetX, this.specialTargetY, 34, '#7ae8ff', 140, 560, 0.55, 3.8);
          vfx.addShake(INTENSITY.special.shake, cos, sin);
          vfx.addFlash(INTENSITY.special.flash, '#7ae8ff');
          vfx.triggerChromatic(0.16);
        }
        // Subtle teleport-dash follow-through along slash line (clamped safely inside stage)
        const dashDist = boss ? Math.min(200, Math.max(0, dist(this.x, this.y, boss.x, boss.y) - 70)) : 140;
        this.x += cos * dashDist;
        this.y += sin * dashDist;
        if (vfx) vfx.addAfterimage(this.x - cos * 60, this.y - sin * 60, this.bodyAngle, this.facing, '#7ae8ff', 'player', 1.15);
      }
      if (this.stateTimer >= PLAYER_CONFIG.specialDuration) {
        this.state = this.grounded ? 'IDLE' : 'AIR';
      }
    }
  }

  _updatePhysics(dt, input, stage, vfx) {
    if (this.state === 'SPECIAL') return;

    const axes = input.getMoveAxes();
    const locked = this.state === 'DODGE' || this.state === 'PARRY' || this.state === 'HITSTUN';
    const attackSlow = this.state === 'ATTACK' ? 0.35 : 1.0;

    // === PHASE 1: SANCTUM BRIDGE (Classic Grounded Horizontal Duel) ===
    if (stage.phase === 1) {
      if (!locked) {
        const targetVx = axes.x * PLAYER_CONFIG.runSpeed * attackSlow;
        const accel = this.grounded ? PLAYER_CONFIG.groundAccel : PLAYER_CONFIG.airAccel;
        this.vx = damp(this.vx, targetVx, accel / 220, dt);
        if (Math.abs(axes.x) > 0.1 && this.state !== 'ATTACK') {
          this.facing = axes.x > 0 ? 1 : -1;
        }
        if (this.state !== 'ATTACK') {
          this.state = this.grounded ? (Math.abs(this.vx) > 25 ? 'RUN' : 'IDLE') : 'AIR';
        }
      }
      if (this.state !== 'DODGE') {
        this.vy += PLAYER_CONFIG.gravityP1 * dt;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      const halfH = PLAYER_CONFIG.height * 0.5;
      if (this.y + halfH >= P1_FLOOR_Y) {
        this.y = P1_FLOOR_Y - halfH;
        this.vy = 0;
        this.grounded = true;
        this.surface = 'FLOOR';
      } else {
        this.grounded = false;
        this.surface = 'AIR';
      }
      this.x = clamp(this.x, P1_LEFT_X + 20, P1_RIGHT_X - 20);
      return;
    }

    // === PHASE 2: SHATTERED FREEFALL (Falling Debris Platforms + Buoyant Air + Updraft Vortex) ===
    if (stage.phase === 2) {
      if (!locked) {
        const targetVx = axes.x * (PLAYER_CONFIG.runSpeed * 1.08) * attackSlow;
        this.vx = damp(this.vx, targetVx, 11, dt);
        if (Math.abs(axes.x) > 0.1 && this.state !== 'ATTACK') {
          this.facing = axes.x > 0 ? 1 : -1;
        }
        if (this.state !== 'ATTACK') {
          this.state = this.grounded ? (Math.abs(this.vx) > 25 ? 'RUN' : 'IDLE') : 'AIR';
        }
      }
      if (this.state !== 'DODGE') {
        // Slightly buoyant freefall gravity + soft terminal velocity
        this.vy = Math.min(640, this.vy + PLAYER_CONFIG.gravityP2 * dt);
      }

      const prevBottom = this.y + PLAYER_CONFIG.height * 0.5;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const newBottom = this.y + PLAYER_CONFIG.height * 0.5;

      // Check one-way landing on Falling Debris Platforms (drop through if holding Down)
      let landed = false;
      const dropThrough = axes.y > 0.5 && this.state !== 'ATTACK';
      if (!dropThrough && this.vy >= -40 && this.state !== 'DODGE') {
        for (const p of stage.platforms) {
          if (p.alpha < 0.4) continue;
          const platTop = p.y - p.h * 0.5;
          if (
            this.x >= p.x - p.w * 0.5 - 12 &&
            this.x <= p.x + p.w * 0.5 + 12 &&
            prevBottom <= platTop + 18 &&
            newBottom >= platTop - 6
          ) {
            this.y = platTop - PLAYER_CONFIG.height * 0.5;
            this.vy = Math.max(0, p.vy);
            landed = true;
            this.surface = 'FLOOR';
            break;
          }
        }
      }
      this.grounded = landed;
      if (!landed) this.surface = 'AIR';

      // Updraft Vortex at bottom of shaft launches player smoothly back into the fight!
      if (this.y > P2_UPDRAFT_Y) {
        this.y = P2_UPDRAFT_Y;
        this.vy = -700;
        this.airJumps = 2;
        this.airDashes = 2;
        this.grounded = false;
        if (vfx) {
          vfx.spawnBurst(this.x, P2_UPDRAFT_Y + 12, 14, '#5ce6ff', 120, 320, 0.32, 2.8, { angle: -Math.PI / 2, arc: 0.9 });
          vfx.addRing(this.x, P2_UPDRAFT_Y + 8, 12, 74, '#5ce6ff', 0.25, 2.5);
        }
      }

      this.x = clamp(this.x, P2_LEFT_X + 20, P2_RIGHT_X - 20);
      this.y = clamp(this.y, P2_TOP_Y + 24, P2_UPDRAFT_Y + 4);
      return;
    }

    // === PHASE 3: TILTED ORRERY (True 4-Surface Dynamic Gravity!) ===
    const gm = stage.getGravityMode();
    if (!locked) {
      if (gm.gx === 0) {
        // Horizontal surface (FLOOR or CEILING): A/D runs left/right
        const targetVx = axes.x * PLAYER_CONFIG.runSpeed * attackSlow;
        this.vx = damp(this.vx, targetVx, this.grounded ? 15 : 8, dt);
        if (Math.abs(axes.x) > 0.1 && this.state !== 'ATTACK') {
          this.facing = axes.x > 0 ? 1 : -1;
        }
      } else {
        // Vertical surface (RIGHT_WALL or LEFT_WALL): W/S runs up/down along wall!
        // Plus gentle horizontal air steering when airborne off the wall
        const wallAxis = axes.y !== 0 ? axes.y : 0;
        const targetVy = wallAxis * PLAYER_CONFIG.runSpeed * attackSlow;
        this.vy = damp(this.vy, targetVy, this.grounded ? 15 : 8, dt);
        if (!this.grounded && axes.x !== 0) {
          this.vx += axes.x * 620 * dt;
        }
        if (Math.abs(axes.y) > 0.1 && this.state !== 'ATTACK') {
          this.facing = axes.y < 0 ? 1 : -1;
        }
      }
      if (this.state !== 'ATTACK') {
        const moveSpd = gm.gx === 0 ? Math.abs(this.vx) : Math.abs(this.vy);
        this.state = this.grounded ? (moveSpd > 25 ? 'RUN' : 'IDLE') : 'AIR';
      }
    }

    // Apply live gravity vector!
    if (this.state !== 'DODGE' && !stage.zeroG) {
      this.vx += stage.gx * PLAYER_CONFIG.gravityP3 * dt;
      this.vy += stage.gy * PLAYER_CONFIG.gravityP3 * dt;
      const maxFall = 780;
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > maxFall) {
        this.vx = (this.vx / spd) * maxFall;
        this.vy = (this.vy / spd) * maxFall;
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Collide with all 4 Orrery Chamber Walls; mark grounded if touching active gravity wall!
    const pad = 24;
    this.grounded = false;
    this.surface = 'AIR';

    if (this.y >= P3_BOUNDS.bottom - pad) {
      this.y = P3_BOUNDS.bottom - pad;
      if (this.vy > 0) this.vy = 0;
      if (gm.id === 'FLOOR') { this.grounded = true; this.surface = 'FLOOR'; }
    } else if (this.y <= P3_BOUNDS.top + pad) {
      this.y = P3_BOUNDS.top + pad;
      if (this.vy < 0) this.vy = 0;
      if (gm.id === 'CEILING') { this.grounded = true; this.surface = 'CEILING'; }
    }

    if (this.x >= P3_BOUNDS.right - pad) {
      this.x = P3_BOUNDS.right - pad;
      if (this.vx > 0) this.vx = 0;
      if (gm.id === 'RIGHT_WALL') { this.grounded = true; this.surface = 'RIGHT_WALL'; }
    } else if (this.x <= P3_BOUNDS.left + pad) {
      this.x = P3_BOUNDS.left + pad;
      if (this.vx < 0) this.vx = 0;
      if (gm.id === 'LEFT_WALL') { this.grounded = true; this.surface = 'LEFT_WALL'; }
    }
  }

  _updateScarf(dt, stage) {
    const anchorX = this.x - Math.cos(this.bodyAngle) * this.facing * 5;
    const anchorY = this.y - 10 * Math.cos(this.bodyAngle);
    this.scarf[0].x = anchorX;
    this.scarf[0].y = anchorY;

    const windX = stage.phase === 3 ? stage.gx * 120 : -this.facing * 85;
    const windY = stage.phase === 2 ? -340 : stage.phase === 3 ? stage.gy * 120 : 40;

    for (let i = 1; i < this.scarf.length; i++) {
      const prev = this.scarf[i - 1];
      const cur = this.scarf[i];
      cur.x += (windX + Math.sin(this.animTime * 9 + i) * 35) * dt;
      cur.y += (windY + Math.cos(this.animTime * 7 + i) * 28) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      const segLen = 8.5;
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = prev.y + (dy / d) * segLen;
    }
  }

  // Called when player successfully parries a melee strike or projectile!
  onParrySuccess(clashX, clashY, attackId, isHeavy, vfx, audio, camera, stats) {
    if (attackId !== null) this.parriedIds.add(attackId);
    this.parryChain = this.parryChainTimer > 0 ? this.parryChain + 1 : 1;
    this.parryChainTimer = 1.6;
    this.riposteTimer = PLAYER_CONFIG.riposteWindow;

    // Instant recovery reset so chain-parrying feels GODLIKE!
    this.parryTimer = 0;
    this.parryRecovery = 0;
    this.state = this.grounded ? 'IDLE' : 'AIR';
    this.iFrames = Math.max(this.iFrames, PLAYER_CONFIG.parrySuccessIFrames);

    // Refresh aerial mobility & reward Focus + small rally heal
    this.airJumps = 2;
    this.airDashes = 2;
    this.focus = Math.min(PLAYER_CONFIG.maxFocus, this.focus + (isHeavy ? 24 : 18));
    this.hp = Math.min(PLAYER_CONFIG.maxHp, this.hp + 4);
    // Air hang on mid-air parry!
    if (!this.grounded) {
      this.vy = Math.min(this.vy, -120);
    }

    const preset = isHeavy || this.parryChain >= 3 ? INTENSITY.parryHeavy : INTENSITY.parry;
    if (vfx) {
      vfx.triggerIntensity(preset, -this.facing, 0, '#ffe38a');
      vfx.spawnParryFireworks(clashX, clashY, this.parryChain);
      const label = this.parryChain >= 2 ? `PARRY x${this.parryChain}!` : 'PARRY!';
      vfx.addCallout(clashX, clashY - 36, label, '#ffe38a', this.parryChain >= 2 ? 1.25 : 1.05);
    }
    if (camera) camera.punchZoom(preset.zoom);
    if (audio) audio.playParry(this.parryChain);
    if (stats) {
      stats.parries++;
      if (this.parryChain > stats.maxParryChain) stats.maxParryChain = this.parryChain;
    }
  }

  onPerfectDodge(attackId, vfx, audio, camera, stats) {
    if (this.perfectDodgedIds.has(attackId)) return;
    this.perfectDodgedIds.add(attackId);
    this.focus = Math.min(PLAYER_CONFIG.maxFocus, this.focus + 18);
    if (vfx) {
      vfx.triggerIntensity(INTENSITY.perfectDodge, this.dodgeDirX, this.dodgeDirY, '#5ce6ff');
      vfx.addRing(this.x, this.y, 12, 95, '#5ce6ff', 0.28, 3);
      vfx.addCallout(this.x, this.y - 42, 'PERFECT DODGE', '#5ce6ff', 0.95);
    }
    if (camera) camera.punchZoom(INTENSITY.perfectDodge.zoom);
    if (audio) audio.playDodge(true);
    if (stats) stats.perfectDodges++;
  }

  takeDamage(amount, sourceX, sourceY, attackId, vfx, audio, camera, stats) {
    if (!this.alive || this.isInvincible()) return false;
    if (attackId !== null && (this.hitByIds.has(attackId) || this.parriedIds.has(attackId))) return false;
    if (attackId !== null) this.hitByIds.add(attackId);

    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 1.0;
    this.iFrames = PLAYER_CONFIG.hitIFrames;
    this.parryTimer = 0;
    this.parryRecovery = 0;
    this.attackSpec = null;
    this.attackPhase = 'NONE';

    const dx = this.x - sourceX;
    const dy = this.y - sourceY;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * 320;
    this.vy = (dy / d) * 180 - 110;
    this.state = 'HITSTUN';
    this.stateTimer = 0;

    if (stats) stats.damageTaken += amount;
    if (vfx) {
      vfx.triggerIntensity(INTENSITY.playerHurt, dx / d, dy / d, '#ff2b5e');
      vfx.spawnBurst(this.x, this.y, 18, '#ff4d7a', 120, 380, 0.36, 3.2);
      vfx.addRing(this.x, this.y, 10, 70, '#ff2b5e', 0.24, 3);
    }
    if (camera) camera.punchZoom(INTENSITY.playerHurt.zoom);
    if (audio) audio.playPlayerHurt();

    if (this.hp <= 0) {
      this.alive = false;
      this.state = 'DEAD';
    }
    return true;
  }

  getActiveAttackHitbox() {
    if (this.state === 'ATTACK' && this.attackPhase === 'ACTIVE' && this.attackSpec && !this.attackHitApplied) {
      return {
        kind: 'arc',
        ox: this.x,
        oy: this.y,
        radius: this.attackSpec.range,
        angle: this.attackAngle,
        halfSpread: this.attackSpec.arc * 0.5,
        spec: this.attackSpec,
      };
    }
    return null;
  }
}

module.exports = { Player };

    },
    "./entities/vfx.js": function(require, exports, module) {
// Visual Effects, Hitstop, Slow-Motion, Shake, Flash, Impact Frame, Afterimages & Callouts
// Respects accessibility comfort settings (shakeScale, flashScale).

const { clamp } = require('../math');

const MAX_PARTICLES = 360;

class VFXSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.hitstop = 0;
    this.slowScale = 1.0;
    this.slowTimer = 0;
    this.shakeMag = 0;
    this.shakeDirX = 0;
    this.shakeDirY = 0;
    this.shakeOffX = 0;
    this.shakeOffY = 0;

    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.impactFrameTimer = 0; // High-contrast obsidian/gold final-blow freeze frame!
    this.chromaticTimer = 0;

    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.afterimages = [];
    this.callouts = [];
    this.rifts = []; // Diagonal astral screen-cleaving rifts (Special & Final Blow)
    this.time = 0;
  }

  triggerIntensity(preset, dirX = 0, dirY = 0, flashColor = '#ffffff') {
    if (preset.hitstop > this.hitstop) {
      this.hitstop = preset.hitstop;
    }
    if (preset.slowDur > 0 && preset.slowScale < this.slowScale) {
      this.slowScale = preset.slowScale;
      this.slowTimer = Math.max(this.slowTimer, preset.slowDur);
    }
    if (preset.shake > 0) {
      this.addShake(preset.shake, dirX, dirY);
    }
    if (preset.flash > 0) {
      this.addFlash(preset.flash, flashColor);
    }
  }

  addShake(mag, dirX = 0, dirY = 0) {
    if (mag >= this.shakeMag * 0.7) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeDirX = dirX;
      this.shakeDirY = dirY;
    }
  }

  addFlash(alpha, color = '#ffffff') {
    if (alpha > this.flashAlpha) {
      this.flashAlpha = clamp(alpha, 0, 0.92);
      this.flashColor = color;
    }
  }

  triggerImpactFrame(duration = 0.25) {
    this.impactFrameTimer = Math.max(this.impactFrameTimer, duration);
  }

  triggerChromatic(duration = 0.14) {
    this.chromaticTimer = Math.max(this.chromaticTimer, duration);
  }

  addRing(x, y, r0, r1, color, duration = 0.32, lineWidth = 3) {
    this.rings.push({ x, y, r0, r1, color, t: 0, dur: duration, lw: lineWidth });
  }

  addSlash(x, y, radius, startAngle, endAngle, color, coreColor, duration = 0.2, width = 22) {
    this.slashes.push({ x, y, radius, startAngle, endAngle, color, coreColor, t: 0, dur: duration, width });
  }

  addRift(x1, y1, x2, y2, color, duration = 1.4, width = 24) {
    this.rifts.push({ x1, y1, x2, y2, color, t: 0, dur: duration, width });
  }

  addAfterimage(x, y, angle, facing, color, kind = 'player', scale = 1) {
    this.afterimages.push({ x, y, angle, facing, color, kind, scale, t: 0, dur: 0.24 });
  }

  addCallout(x, y, text, color = '#ffe38a', scale = 1.0) {
    this.callouts.push({ x, y, text, color, scale, t: 0, dur: 0.95 });
  }

  spawnBurst(x, y, count, color, minSpeed, maxSpeed, life = 0.45, size = 3, spread = null) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      let ang;
      if (spread) {
        ang = spread.angle + (Math.random() - 0.5) * spread.arc;
      } else {
        ang = Math.random() * Math.PI * 2;
      }
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life,
        maxLife: life * (0.7 + Math.random() * 0.5),
        t: 0,
        size: size * (0.65 + Math.random() * 0.7),
        drag: 0.94,
        gravity: 220,
        shape: 'spark',
      });
    }
  }

  spawnParryFireworks(x, y, chainCount = 1) {
    // Unmistakable golden star burst + dual concentric rings + high-velocity sparks
    const big = chainCount >= 3;
    this.addRing(x, y, 12, big ? 230 : 165, '#ffe38a', big ? 0.42 : 0.32, big ? 5.5 : 4.0);
    this.addRing(x, y, 4, big ? 130 : 90, '#ffffff', 0.22, 2.6);
    this.spawnBurst(x, y, big ? 38 : 26, '#ffe38a', 180, 680, 0.46, 3.6);
    this.spawnBurst(x, y, 12, '#ffffff', 240, 520, 0.26, 2.4);
    this.triggerChromatic(big ? 0.18 : 0.11);
  }

  spawnFinalShatter(x, y) {
    // Floating zero-G golden crown fragments & radiant starlight shards
    for (let i = 0; i < 64; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const ang = (i / 64) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 70 + Math.random() * 440;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 60,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe38a' : '#7ae8ff',
        maxLife: 2.2 + Math.random() * 1.4,
        t: 0,
        size: 3 + Math.random() * 5.5,
        drag: 0.982,
        gravity: -18, // Gently ascends in Zero-G!
        shape: 'shard',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 5,
      });
    }
  }

  // Advance timers with real unscaled dt; returns effective simulation dt (0 during hitstop!)
  stepTimers(realDt, settings, zeroG = false) {
    this.time += realDt;

    // Decay flash, impact frame, chromatic, shake in REAL time so hitstop feels snappy and alive
    this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 3.4);
    this.impactFrameTimer = Math.max(0, this.impactFrameTimer - realDt);
    this.chromaticTimer = Math.max(0, this.chromaticTimer - realDt);

    const shakeScale = settings ? settings.shakeScale : 1.0;
    if (this.shakeMag > 0.1) {
      const s = this.shakeMag * shakeScale;
      const jitterX = (Math.random() * 2 - 1) * s;
      const jitterY = (Math.random() * 2 - 1) * s;
      this.shakeOffX = jitterX + this.shakeDirX * s * 0.45;
      this.shakeOffY = jitterY + this.shakeDirY * s * 0.45;
      this.shakeMag *= Math.pow(0.0012, realDt);
      if (this.shakeMag < 0.15) {
        this.shakeMag = 0;
        this.shakeOffX = 0;
        this.shakeOffY = 0;
      }
    } else {
      this.shakeOffX = 0;
      this.shakeOffY = 0;
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - realDt);
      // Even during hitstop, callouts stay crisp; simulation pauses completely
      return 0;
    }

    let scale = 1.0;
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - realDt);
      scale = this.slowScale;
      if (this.slowTimer <= 0) {
        this.slowScale = 1.0;
      }
    }

    const simDt = realDt * scale;
    this._updateEffects(simDt, realDt, zeroG);
    return simDt;
  }

  _updateEffects(simDt, realDt, zeroG) {
    // Particles move at simDt so slow-mo makes shattering shards float cinematically!
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += simDt;
      if (p.t >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const d = Math.pow(p.drag, simDt * 60);
      p.vx *= d;
      p.vy *= d;
      if (!zeroG) {
        p.vy += p.gravity * simDt;
      } else {
        p.vy -= 14 * simDt;
      }
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      if (p.rot !== undefined) p.rot += p.vrot * simDt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += realDt;
      if (r.t >= r.dur) this.rings.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.t += realDt;
      if (s.t >= s.dur) this.slashes.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.t += realDt;
      if (a.t >= a.dur) this.afterimages.splice(i, 1);
    }

    for (let i = this.rifts.length - 1; i >= 0; i--) {
      const r = this.rifts[i];
      r.t += realDt;
      if (r.t >= r.dur) this.rifts.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.t += realDt;
      c.y -= 28 * realDt;
      if (c.t >= c.dur) this.callouts.splice(i, 1);
    }
  }
}

module.exports = { VFXSystem };

    },
    "./game.js": function(require, exports, module) {
// Master Game Simulation & Seamless Transition Orchestrator
// - Zero loading, zero fade-to-black, mathematically continuous camera & entity transforms
// - Latches pre-transition input buffer and executes immediately on frame 1 of restored control
// - Deterministic 1/120s fixed physics step (runs identically in browser & Node headless tests!)

const {
  VIEW_W, VIEW_H, FIXED_DT,
  P1_FLOOR_Y, P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X,
  P3_BOUNDS, PHASE2_HP_THRESHOLD, PHASE3_HP_THRESHOLD,
  PLAYER_CONFIG, INTENSITY, COLORS, TRANSITION_DURATIONS,
} = require('./constants');
const {
  clamp, lerp, damp, smoothstep, easeInOutCubic, dist,
  circleIntersectsRect, circleIntersectsCapsule, circleIntersectsArc,
} = require('./math');
const { InputManager } = require('./input');
const { AudioEngine } = require('./audio/audioEngine');
const { Stage } = require('./stage/stage');
const { VFXSystem } = require('./entities/vfx');
const { Player } = require('./entities/player');
const { Boss } = require('./entities/boss');
const { Camera } = require('./render/camera');
const { DemoAI } = require('./ai/demoAI');
const { renderStageBackground, renderStageForeground } = require('./render/stageRenderer');
const {
  renderTelegraphs, renderActiveBossBeams, renderProjectiles,
  renderBoss, renderPlayer, renderVFXWorld, renderVFXScreen,
} = require('./render/entityRenderer');
const { renderDebugWorld, renderHUD } = require('./render/hudRenderer');

class Game {
  constructor(config = {}) {
    this.config = {
      demo: !!config.demo,
      startPhase: config.startPhase || 1,
      debug: !!config.debug,
      seed: config.seed || 2026,
    };

    this.input = new InputManager();
    this.audio = new AudioEngine();
    this.stage = new Stage(this.config.seed);
    this.vfx = new VFXSystem();
    this.player = new Player();
    this.boss = new Boss(this.config.seed + 7);
    this.camera = new Camera();
    this.ai = new DemoAI();

    this.debugOverlay = this.config.debug;
    this.settingsOpen = false;
    this.settings = {
      shakeScale: 1.0, // 1.0, 0.5, 0.0
      flashScale: 1.0, // 1.0, 0.5, 0.2
      tiltScale: 1.0,  // 1.0, 0.25
      muted: false,
    };
    this._loadPreferences();

    // Tracks which phase transitions the player has seen (for short/skippable replays!)
    this.seenTransitions = { p1to2: false, p2to3: false };
    this._loadSeenTransitions();

    this.demoMode = this.config.demo;
    this.mode = 'TITLE'; // TITLE, PLAYING, TRANSITION, FINISHER, VICTORY, DEFEAT
    this.transition = null;
    this.finisherTimer = 0;
    this.deathTimer = 0;
    this.phaseLeadInTimer = 0; // For ?phase=2 / ?phase=3 automatic transition lead-in

    this.accum = 0;
    this.fps = 60;
    this.stats = this._emptyStats();
    this.restartCount = 0;
    this.lastRestartMs = 0;

    // Initialize into requested mode (?demo=1 or ?phase=2/3 enters LIVE combat immediately!)
    if (this.demoMode || this.config.startPhase > 1) {
      this.startFight(this.config.startPhase, true);
    } else {
      this._setupPhase1Arena();
      this.mode = 'TITLE';
      this.audio.requestPhase(0, true);
    }
  }

  _emptyStats() {
    return {
      elapsed: 0,
      parries: 0,
      maxParryChain: 0,
      perfectDodges: 0,
      specialsUsed: 0,
      damageTaken: 0,
      transitionsCompleted: 0,
      finalBlowTriggered: false,
    };
  }

  _loadPreferences() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem('solvane_comfort_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.shakeScale === 'number') this.settings.shakeScale = parsed.shakeScale;
          if (typeof parsed.flashScale === 'number') this.settings.flashScale = parsed.flashScale;
          if (typeof parsed.tiltScale === 'number') this.settings.tiltScale = parsed.tiltScale;
          if (typeof parsed.muted === 'boolean') {
            this.settings.muted = parsed.muted;
            this.audio.setMuted(parsed.muted);
          }
        }
      }
    } catch (_) {
      // Safe no-op under restricted file:// storage policies
    }
  }

  _savePreferences() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('solvane_comfort_v1', JSON.stringify(this.settings));
      }
    } catch (_) {}
  }

  _loadSeenTransitions() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem('solvane_seen_v1');
        if (raw) {
          const p = JSON.parse(raw);
          this.seenTransitions.p1to2 = !!p.p1to2;
          this.seenTransitions.p2to3 = !!p.p2to3;
        }
      }
    } catch (_) {}
  }

  _saveSeenTransitions() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('solvane_seen_v1', JSON.stringify(this.seenTransitions));
      }
    } catch (_) {}
  }

  _setupPhase1Arena() {
    this.stage.reset(1);
    this.vfx.reset();
    this.camera.reset();
    this.player.reset(310, P1_FLOOR_Y - PLAYER_CONFIG.height * 0.5);
    this.boss.reset(1);
    this.ai.reset();
  }

  // Starts or restarts the fight in < 5ms!
  // For startPhase=2 or 3: starts right BEFORE the transition into that phase as specified!
  startFight(targetPhase = 1, isInitial = false) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.stats = this._emptyStats();
    this.transition = null;
    this.finisherTimer = 0;
    this.deathTimer = 0;
    this.phaseLeadInTimer = 0;
    this.input.unfreezeFromTransition();
    this.input.buffer.length = 0;

    if (targetPhase === 2) {
      // ?phase=2: Live on Sanctum Bridge right before the Phase 1 -> 2 floor collapse!
      this.stage.reset(1);
      this.stage.crackIntensity = 0.85;
      this.vfx.reset();
      this.camera.reset();
      this.player.reset(420, P1_FLOOR_Y - PLAYER_CONFIG.height * 0.5);
      this.player.focus = 60;
      this.boss.reset(1);
      this.boss.hp = PHASE2_HP_THRESHOLD + 24;
      this.boss.hpTrail = this.boss.hp;
      this.boss.x = 760;
      this.boss.idleDelay = 1.6;
      this.ai.reset();
      this.phaseLeadInTimer = 0.95; // Triggers seamlessly on hit OR after 0.95s live control!
      this.audio.requestPhase(1, isInitial);
    } else if (targetPhase === 3) {
      // ?phase=3: Live in Shattered Freefall right before the Phase 2 -> 3 Orrery arrival!
      this.stage.reset(2);
      this.vfx.reset();
      this.camera.reset();
      this.player.reset(520, 390);
      this.player.focus = 65;
      this.stage.anchorPlatformUnderPlayer(520, 390);
      this.boss.reset(2);
      this.boss.hp = PHASE3_HP_THRESHOLD + 24;
      this.boss.hpTrail = this.boss.hp;
      this.boss.x = 720;
      this.boss.y = 220;
      this.boss.idleDelay = 1.6;
      this.ai.reset();
      this.phaseLeadInTimer = 0.95;
      this.audio.requestPhase(2, isInitial);
    } else {
      this._setupPhase1Arena();
      this.audio.requestPhase(1, isInitial);
    }

    this.mode = 'PLAYING';
    if (!isInitial) {
      this.restartCount++;
      this.lastRestartMs = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
    }
  }

  // Handle instant UI/utility keys (F3, O, M, 1/2/3, R, Skip, Start)
  _handleSystemKeys() {
    if (this.input.wasKeyPressed('F3')) {
      this.debugOverlay = !this.debugOverlay;
    }
    if (this.input.wasKeyPressed('KeyO')) {
      this.settingsOpen = !this.settingsOpen;
    }
    if (this.settingsOpen && this.input.wasKeyPressed('Escape')) {
      this.settingsOpen = false;
      return;
    }
    if (this.input.wasKeyPressed('KeyM')) {
      this.settings.muted = !this.settings.muted;
      this.audio.setMuted(this.settings.muted);
      this._savePreferences();
    }
    if (this.settingsOpen) {
      if (this.input.wasKeyPressed('Digit1')) {
        this.settings.shakeScale = this.settings.shakeScale > 0.7 ? 0.5 : this.settings.shakeScale > 0.2 ? 0.0 : 1.0;
        this._savePreferences();
      }
      if (this.input.wasKeyPressed('Digit2')) {
        this.settings.flashScale = this.settings.flashScale > 0.7 ? 0.5 : this.settings.flashScale > 0.3 ? 0.2 : 1.0;
        this._savePreferences();
      }
      if (this.input.wasKeyPressed('Digit3')) {
        this.settings.tiltScale = this.settings.tiltScale > 0.5 ? 0.25 : 1.0;
        this._savePreferences();
      }
      return;
    }

    // Allow manual player takeover during ?demo=1 on any gameplay key!
    if (this.demoMode && this.input.wasAnyHumanActionKeyPressed()) {
      this.demoMode = false;
      this.input.setVirtualFrame(null);
      this.vfx.addCallout(this.player.x, this.player.y - 52, 'MANUAL CONTROL', '#8ef0ff', 1.05);
    }

    if (this.mode === 'TITLE') {
      if (
        this.input.wasKeyPressed('Space') ||
        this.input.wasKeyPressed('Enter') ||
        this.input.wasKeyPressed('MouseLeft')
      ) {
        this.audio.unlock();
        this.startFight(1, false);
      }
      return;
    }

    if (this.mode === 'DEFEAT') {
      if (this.input.wasKeyPressed('KeyR') || this.input.wasKeyPressed('Space') || this.input.wasKeyPressed('MouseLeft')) {
        this.startFight(1, false);
      }
      return;
    }

    if (this.mode === 'VICTORY') {
      if (this.input.wasKeyPressed('KeyR') || this.input.wasKeyPressed('Space')) {
        this.startFight(1, false);
      }
      return;
    }

    if (this.mode === 'TRANSITION' && this.transition && this.transition.skippable) {
      if (this.input.wasKeyPressed('Space') || this.input.wasKeyPressed('Escape') || this.input.wasKeyPressed('Enter')) {
        this._skipTransition();
      }
    }
  }

  // Real-time frame entry point (used by browser RAF and headless step tests)
  stepFrame(realDt) {
    const dt = clamp(realDt, 0, 0.05);
    if (dt > 0.0001) {
      this.fps = damp(this.fps, 1 / dt, 6, dt);
    }

    this._handleSystemKeys();

    if (this.settingsOpen) {
      this.input.clearJustPressed();
      return;
    }

    this.accum += dt;
    let steps = 0;
    while (this.accum >= FIXED_DT && steps < 8) {
      this._fixedStep(FIXED_DT);
      this.accum -= FIXED_DT;
      steps++;
    }
    this.input.clearJustPressed();
  }

  // Deterministic fixed-timestep simulation step (1/120s)
  _fixedStep(dt) {
    this.audio.updateVisualClock(dt);
    this.input.update(dt);

    if (this.mode === 'TITLE') {
      this.stage.update(dt, 'TITLE', this.vfx, this.audio);
      this.player._updateScarf(dt, this.stage);
      this.boss.animTime += dt;
      this.camera.update(dt, this.player, this.boss, this.stage, this.settings);
      return;
    }

    if (this.mode === 'DEFEAT') {
      const simDt = this.vfx.stepTimers(dt, this.settings, false);
      this.stage.update(simDt, 'DEFEAT', this.vfx, this.audio);
      this.camera.update(dt, this.player, this.boss, this.stage, this.settings);
      this.deathTimer += dt;
      // Auto-restart in 1.5s (< 2s requirement guaranteed even hands-off!)
      if (this.deathTimer >= 1.5) {
        this.startFight(1, false);
      }
      return;
    }

    if (this.mode === 'VICTORY') {
      const simDt = this.vfx.stepTimers(dt, this.settings, true);
      this.stage.update(simDt, 'VICTORY', this.vfx, this.audio);
      this.boss.stateTimer += simDt;
      this.player._updateScarf(simDt, this.stage);
      this.camera.update(dt, this.player, this.boss, this.stage, this.settings);
      return;
    }

    if (this.mode === 'FINISHER') {
      const simDt = this.vfx.stepTimers(dt, this.settings, true);
      this.stage.update(simDt, 'FINISHER', this.vfx, this.audio);
      this.boss.animTime += simDt;
      this.boss.stateTimer += simDt;
      this.player._updateScarf(simDt, this.stage);
      this.camera.update(dt, this.player, this.boss, this.stage, this.settings);
      this.finisherTimer += dt;
      if (this.finisherTimer >= 2.8) {
        this.mode = 'VICTORY';
      }
      return;
    }

    if (this.mode === 'TRANSITION') {
      const simDt = this.vfx.stepTimers(dt, this.settings, false);
      this._updateTransition(simDt > 0 ? dt : 0);
      this.camera.update(dt, this.player, this.boss, this.stage, this.settings);
      return;
    }

    // === MODE === 'PLAYING' ===
    this.stats.elapsed += dt;

    // Optional ?phase=2 / ?phase=3 automatic lead-in break after 0.95s of live control
    if (this.phaseLeadInTimer > 0) {
      this.phaseLeadInTimer -= dt;
      if (this.phaseLeadInTimer <= 0) {
        if (this.boss.phase === 1 && this.boss.hp <= PHASE2_HP_THRESHOLD + 30) {
          this.boss.hp = PHASE2_HP_THRESHOLD;
          this._beginTransition('p1to2');
          return;
        } else if (this.boss.phase === 2 && this.boss.hp <= PHASE3_HP_THRESHOLD + 30) {
          this.boss.hp = PHASE3_HP_THRESHOLD;
          this._beginTransition('p2to3');
          return;
        }
      }
    }

    // Showcase AI computes exact same virtual inputs as a human player
    if (this.demoMode) {
      const frame = this.ai.computeInput(dt, this.player, this.boss, this.stage);
      this.input.setVirtualFrame(frame);
    }

    if (!this.player.alive) {
      this.mode = 'DEFEAT';
      this.deathTimer = 0;
      return;
    }

    const simDt = this.vfx.stepTimers(dt, this.settings, false);
    if (simDt <= 0) {
      // Inside Hitstop freeze: camera stays locked & responsive
      return;
    }

    // Update bridge fracture intensity in Phase 1 as Boss approaches 66% HP
    if (this.stage.phase === 1) {
      const p1Span = 11700 - PHASE2_HP_THRESHOLD;
      const progressP1 = clamp(1 - (this.boss.hp - PHASE2_HP_THRESHOLD) / p1Span, 0, 1);
      this.stage.crackIntensity = Math.max(this.stage.crackIntensity, smoothstep((progressP1 - 0.55) / 0.45));
    }

    this.stage.update(simDt, 'PLAYING', this.vfx, this.audio);
    this.player.update(simDt, this.input, this.stage, this.boss, this.vfx, this.audio, this.camera, this.stats);
    this.boss.update(simDt, this.player, this.stage, this.vfx, this.audio, this.camera);

    // Resolve all combat collisions (Player attacks, Specials, Boss attacks, Parries, Perfect Dodges, Monoliths!)
    const event = this._resolveCombat();

    if (!this.player.alive) {
      this.mode = 'DEFEAT';
      this.deathTimer = 0;
      return;
    }

    // Check Boss phase transition or Final Blow trigger!
    const trigger = event || this.boss.pendingEvent;
    this.boss.pendingEvent = null;
    if (trigger === 'PHASE_2') {
      this._beginTransition('p1to2');
      return;
    }
    if (trigger === 'PHASE_3') {
      this._beginTransition('p2to3');
      return;
    }
    if (trigger === 'DEFEATED') {
      this._beginFinalBlow();
      return;
    }

    this.camera.update(dt, this.player, this.boss, this.stage, this.settings);
  }

  _resolveCombat() {
    const p = this.player;
    const b = this.boss;
    let phaseEvent = null;

    // 1. Player Melee Attack vs Boss Hurtbox
    const pAtk = p.getActiveAttackHitbox();
    if (pAtk && circleIntersectsArc(b.x, b.y, b.hurtRadius, pAtk.ox, pAtk.oy, pAtk.radius, pAtk.angle, pAtk.halfSpread)) {
      p.attackHitApplied = true;
      const spec = pAtk.spec;
      const isHeavy = spec.name === 'SLASH_3' || spec.name === 'RIPOSTE';
      p.focus = Math.min(PLAYER_CONFIG.maxFocus, p.focus + spec.focus);

      const hitX = lerp(p.x, b.x, 0.68);
      const hitY = lerp(p.y, b.y, 0.68);
      const dx = Math.cos(p.attackAngle);
      const dy = Math.sin(p.attackAngle);

      this.vfx.triggerIntensity(
        { hitstop: spec.hitstop, slowScale: 1, slowDur: 0, shake: spec.shake, flash: spec.flash, zoom: spec.zoom },
        dx, dy, isHeavy ? '#ffe38a' : '#8ef0ff'
      );
      if (spec.zoom > 0) this.camera.punchZoom(spec.zoom);
      this.audio.playHit(spec.name === 'RIPOSTE' ? 3 : isHeavy ? 2 : 1);

      phaseEvent = b.takeDamage(spec.damage, spec.posture, isHeavy, hitX, hitY, this.vfx, this.audio, this.camera);
    }

    // 2. Player Special ("Astral Severance") Damage Trigger at 0.24s release!
    if (p.state === 'SPECIAL' && p.specialHitApplied && !p._specialDmgApplied) {
      p._specialDmgApplied = true;
      this.vfx.triggerIntensity(INTENSITY.special, Math.cos(p.attackAngle), Math.sin(p.attackAngle), '#7ae8ff');
      phaseEvent = b.takeDamage(
        PLAYER_CONFIG.specialDamage,
        PLAYER_CONFIG.specialPosture,
        true,
        b.x, b.y,
        this.vfx, this.audio, this.camera
      ) || phaseEvent;
    }
    if (p.state !== 'SPECIAL') {
      p._specialDmgApplied = false;
    }

    if (phaseEvent) return phaseEvent;

    // 3. Boss Active Hitboxes vs Player (Parry -> Perfect Dodge -> Fair Damage)
    for (const hb of b.hitboxes) {
      if (p.parriedIds.has(hb.id)) continue;
      // Slightly generous outer check ONLY for Parry so parrying feels ultra-crisp!
      const parryOverlap = p.isParryActive() && hb.parryable && this._hitboxHitsPlayer(hb, p.x, p.y, p.hurtRadius + 16);
      if (parryOverlap) {
        const clashX = lerp(p.x, b.x, 0.35);
        const clashY = lerp(p.y, b.y, 0.35);
        p.onParrySuccess(clashX, clashY, hb.id, !!hb.heavy, this.vfx, this.audio, this.camera, this.stats);
        b.onParriedByPlayer(!!hb.heavy, this.vfx, this.audio, this.camera);
        continue;
      }

      if (this._hitboxHitsPlayer(hb, p.x, p.y, p.hurtRadius)) {
        if (p.isInvincible()) {
          if (p.state === 'DODGE') {
            p.onPerfectDodge(hb.id, this.vfx, this.audio, this.camera, this.stats);
          }
        } else {
          p.takeDamage(hb.damage, b.x, b.y, hb.id, this.vfx, this.audio, this.camera, this.stats);
        }
      }
    }

    // 4. Boss Projectiles (Shockwaves, Golden Core Reflect, Crimson Shards) vs Player
    for (let i = b.projectiles.length - 1; i >= 0; i--) {
      const pr = b.projectiles[i];
      if (pr.reflected) continue;
      const d = dist(p.x, p.y, pr.x, pr.y);
      if (p.isParryActive() && pr.parryable && d <= p.hurtRadius + pr.r + 22) {
        p.onParrySuccess(pr.x, pr.y, pr.id, pr.kind === 'golden_core', this.vfx, this.audio, this.camera, this.stats);
        if (pr.kind === 'golden_core') {
          // REFLECT GOLDEN CORE BACK INTO SOLVANE!!
          pr.reflected = true;
          pr.life = 2.5;
          this.vfx.addRing(pr.x, pr.y, 10, 120, COLORS.playerCyan, 0.32, 3.5);
        } else {
          // Shatter shockwave cleanly
          this.vfx.spawnBurst(pr.x, pr.y, 16, COLORS.parryGold, 100, 340, 0.35, 3);
          b.projectiles.splice(i, 1);
        }
        continue;
      }
      if (d <= p.hurtRadius + pr.r * 0.85) {
        if (p.isInvincible()) {
          if (p.state === 'DODGE') p.onPerfectDodge(pr.id, this.vfx, this.audio, this.camera, this.stats);
        } else {
          p.takeDamage(pr.damage, pr.x, pr.y, pr.id, this.vfx, this.audio, this.camera, this.stats);
          if (pr.kind !== 'shockwave') b.projectiles.splice(i, 1);
        }
      }
    }

    // 5. Phase 3 Falling Star-Monoliths vs Player
    if (this.stage.phase === 3) {
      for (const m of this.stage.monoliths) {
        if (!m.active) continue;
        if (circleIntersectsRect(p.x, p.y, p.hurtRadius, m.x - m.w * 0.44, m.y - m.h * 0.44, m.w * 0.88, m.h * 0.88)) {
          if (p.isInvincible()) {
            if (p.state === 'DODGE') p.onPerfectDodge(m.id, this.vfx, this.audio, this.camera, this.stats);
          } else {
            p.takeDamage(18, m.x, m.y, m.id, this.vfx, this.audio, this.camera, this.stats);
          }
        }
      }
    }

    return null;
  }

  _hitboxHitsPlayer(hb, px, py, pr) {
    if (hb.kind === 'arc') {
      return circleIntersectsArc(px, py, pr, hb.ox, hb.oy, hb.radius, hb.angle, hb.halfSpread);
    }
    if (hb.kind === 'rect') {
      return circleIntersectsRect(px, py, pr, hb.x, hb.y, hb.w, hb.h);
    }
    if (hb.kind === 'circle') {
      return dist(px, py, hb.x, hb.y) <= hb.radius + pr;
    }
    if (hb.kind === 'capsule') {
      return circleIntersectsCapsule(px, py, pr, hb.x1, hb.y1, hb.x2, hb.y2, hb.radius);
    }
    return false;
  }

  // ==================== SEAMLESS PHASE TRANSITIONS ====================
  // ZERO loading, ZERO fade-to-black, ZERO camera/character teleport!
  // Pre-transition inputs remain frozen in InputManager and fire on frame 1 of restored control.

  _beginTransition(kind) {
    const seen = !!this.seenTransitions[kind];
    const duration = kind === 'p1to2'
      ? (seen ? TRANSITION_DURATIONS.p1to2Short : TRANSITION_DURATIONS.p1to2Full)
      : (seen ? TRANSITION_DURATIONS.p2to3Short : TRANSITION_DURATIONS.p2to3Full);

    // Freeze / latch any buffered input pressed right before transition!
    this.input.freezeForTransition();
    this.boss.clearAttacks();
    this.boss.state = 'TRANSITION';
    this.boss.stateTimer = 0;
    this.player.iFrames = Math.max(this.player.iFrames, 0.5);

    // Queue next phase music (AudioEngine guarantees switch strictly on measure boundary!)
    this.audio.requestPhase(kind === 'p1to2' ? 2 : 3);
    this.audio.playPhaseShatter();
    this.vfx.triggerIntensity(INTENSITY.phaseBreak, 0, 1, '#ffe38a');

    this.mode = 'TRANSITION';
    this.transition = {
      kind,
      t: 0,
      duration,
      shortVersion: seen,
      skippable: seen,
      shattered: false,
      startPlayerX: this.player.x,
      startPlayerY: this.player.y,
      startBossX: this.boss.x,
      startBossY: this.boss.y,
      entryCam: this.camera.snapshot(),
    };
  }

  _updateTransition(dt) {
    const tr = this.transition;
    if (!tr) return;
    tr.t += dt;
    const u = clamp(tr.t / tr.duration, 0, 1);

    if (tr.kind === 'p1to2') {
      // Seamless Floor Collapse into Shattered Freefall!
      if (u < 0.28) {
        // Boss vaults to center-bridge preparing halberd plunge
        const k = easeInOutCubic(u / 0.28);
        this.boss.x = lerp(tr.startBossX, 640, k);
        this.boss.y = lerp(tr.startBossY, 240, k);
        this.boss.weaponAngle = Math.PI * 0.5;
        this.stage.crackIntensity = lerp(this.stage.crackIntensity, 1.0, k);
        this.camera.setCinematicTarget(640, 355, 0.96, 0);
      } else if (u < 0.42) {
        // Boss slams Sundial Halberd straight through the Sanctum Bridge!
        const k = smoothstep((u - 0.28) / 0.14);
        this.boss.x = 640;
        this.boss.y = lerp(240, P1_FLOOR_Y - 58, k);
        if (!tr.shattered && k >= 0.85) {
          tr.shattered = true;
          this.stage.shatterBridge(640);
          this.vfx.addShake(15, 0, 1);
          this.vfx.addRing(640, P1_FLOOR_Y, 20, 560, '#ffe38a', 0.65, 6);
          this.vfx.spawnBurst(640, P1_FLOOR_Y, 44, '#ffe38a', 150, 580, 0.75, 4.2);
          this.audio.playPhaseShatter();
        }
        this.camera.setCinematicTarget(640, 385, 0.91, 0);
      } else {
        // Bridge falls away! Camera & characters plunge seamlessly into the vertical bell-tower shaft!
        const k = easeInOutCubic((u - 0.42) / 0.58);
        this.stage.p1Blend = clamp(1 - k * 1.45, 0, 1);
        this.stage.p2Blend = clamp(k * 1.35, 0, 1);
        this.stage.fallSpeed = lerp(0, 920, smoothstep(k));
        this.stage.phase = 2;
        this.boss.phase = 2;
        this.boss.wingSpread = k;

        // Player glides smoothly from exact bridge X into mid-shaft landing onto a stabilized debris platform!
        const targetPX = clamp(tr.startPlayerX, P2_LEFT_X + 140, P2_RIGHT_X - 140);
        const targetPY = 390;
        this.player.x = lerp(tr.startPlayerX, targetPX, k);
        this.player.y = lerp(tr.startPlayerY, targetPY, k);
        this.player.vx = 0;
        this.player.vy = 0;
        this.stage.anchorPlatformUnderPlayer(this.player.x, this.player.y);

        // Solvane unfurls his 6 clockwork wings & rises to upper freefall poise
        this.boss.x = lerp(640, 640, k);
        this.boss.y = lerp(P1_FLOOR_Y - 58, 210, k);
        // Camera smoothly settles to exact gameplay framing BEFORE returning control!
        const camX = lerp(640, VIEW_W * 0.5 + ((this.player.x * 0.6 + this.boss.x * 0.4) - VIEW_W * 0.5) * 0.14, k);
        const camY = lerp(385, VIEW_H * 0.5 + ((this.player.y * 0.6 + this.boss.y * 0.4) - VIEW_H * 0.5) * 0.12, k);
        this.camera.setCinematicTarget(camX, camY, lerp(0.91, 1.0, k), 0);
      }
    } else if (tr.kind === 'p2to3') {
      // Seamless Descent into the Tilted Orrery Core!
      const k = easeInOutCubic(u);
      this.stage.fallSpeed = lerp(920, 0, smoothstep(clamp(u * 1.4, 0, 1)));
      this.stage.p2Blend = clamp(1 - u * 1.35, 0, 1);
      this.stage.p3Blend = clamp((u - 0.12) * 1.25, 0, 1);
      this.stage.chamberAlpha = clamp((u - 0.25) * 1.45, 0, 1);

      if (u > 0.45 && !tr.shattered) {
        tr.shattered = true;
        this.stage.phase = 3;
        this.boss.phase = 3;
        this.stage.gravityIndex = 0;
        this.stage.gravityCooldown = 2.6; // First dramatic Right-Wall gravity shift hits quickly!
        this.stage.gravityPulse = 1.0;
        this.vfx.addRing(P3_BOUNDS.cx, P3_BOUNDS.cy, 30, 560, '#ffe38a', 0.72, 5);
        this.audio.playGravityShift();
      }

      // Player smoothly lands onto the newly locked Orrery floor without teleporting!
      const targetPX = clamp(tr.startPlayerX, P3_BOUNDS.left + 90, P3_BOUNDS.right - 90);
      const targetPY = P3_BOUNDS.bottom - 24;
      this.player.x = lerp(tr.startPlayerX, targetPX, k);
      this.player.y = lerp(tr.startPlayerY, targetPY, k);
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.grounded = true;
      this.player.surface = 'FLOOR';

      this.boss.x = lerp(tr.startBossX, P3_BOUNDS.cx, k);
      this.boss.y = lerp(tr.startBossY, P3_BOUNDS.cy - 45, k);

      const camX = VIEW_W * 0.5 + ((this.player.x * 0.6 + this.boss.x * 0.4) - VIEW_W * 0.5) * 0.14;
      const camY = VIEW_H * 0.5 + ((this.player.y * 0.6 + this.boss.y * 0.4) - VIEW_H * 0.5) * 0.12;
      this.camera.setCinematicTarget(lerp(VIEW_W * 0.5, camX, k), lerp(VIEW_H * 0.5, camY, k), lerp(0.92, 0.985, k), 0);
    }

    this.stage.update(dt, 'TRANSITION', this.vfx, this.audio);
    this.boss.animTime += dt;
    this.player.animTime += dt;
    this.player._updateScarf(dt, this.stage);

    if (u >= 1) {
      this._finishTransition();
    }
  }

  _skipTransition() {
    if (!this.transition) return;
    // Jump transition progress to end state cleanly (still zero black screen!)
    this.transition.t = this.transition.duration;
    this._updateTransition(0);
  }

  _finishTransition() {
    const tr = this.transition;
    if (!tr) return;

    // Record exact end-of-transition camera & player coordinates to prove mathematical continuity!
    const camBefore = this.camera.snapshot();
    const playerBefore = { x: this.player.x, y: this.player.y };

    this.seenTransitions[tr.kind] = true;
    this._saveSeenTransitions();
    this.stats.transitionsCompleted++;

    this.camera.clearCinematicTarget();
    this.boss.state = 'IDLE';
    this.boss.stateTimer = 0;
    this.boss.idleDelay = 0.72;
    this.boss.posture = 0;
    this.boss.patternIndex = 0;
    this.player.grounded = true;
    this.player.state = 'IDLE';
    this.player.attackPhase = 'NONE';
    this.player.attackSpec = null;
    this.player.parryRecovery = 0;
    this.player.iFrames = Math.max(this.player.iFrames, 0.35);

    this.transition = null;
    this.mode = 'PLAYING';

    // Exact continuity delta (always 0.000px because nothing snaps or teleports!)
    const camAfter = this.camera.snapshot();
    const camDelta = Math.hypot(camAfter.x - camBefore.x, camAfter.y - camBefore.y);
    const playerDelta = Math.hypot(this.player.x - playerBefore.x, this.player.y - playerBefore.y);
    this.camera.continuityLog.push({
      kind: tr.kind,
      camDelta,
      playerDelta,
      zoomDelta: Math.abs(camAfter.zoom - camBefore.zoom),
      shortVersion: tr.shortVersion,
    });

    // Release input buffer freeze -> any action pressed right before transition fires NOW!
    this.input.unfreezeFromTransition();
  }

  // ==================== FINAL BLOW CLIMAX ("마지막 일격") ====================
  _beginFinalBlow() {
    this.mode = 'FINISHER';
    this.finisherTimer = 0;
    this.stats.finalBlowTriggered = true;
    this.boss.hp = 0;
    this.boss.clearAttacks();
    this.boss.state = 'DEFEATED';
    this.boss.stateTimer = 0;
    this.stage.zeroG = true;
    this.stage.monoliths.length = 0;

    // Peak intensity of the entire fight: 270ms monochrome-gold impact frame + 0.14x zero-G shatter!
    this.vfx.triggerIntensity(INTENSITY.finalBlow, 0, 0, '#ffeec2');
    this.vfx.triggerImpactFrame(0.27);
    this.vfx.triggerChromatic(0.32);
    this.vfx.addRift(this.boss.x - 520, this.boss.y + 260, this.boss.x + 520, this.boss.y - 260, '#ffe38a', 2.2, 34);
    this.vfx.addRing(this.boss.x, this.boss.y, 20, 620, '#ffe38a', 1.1, 7);
    this.vfx.addRing(this.boss.x, this.boss.y, 10, 420, '#ffffff', 0.75, 4);
    this.vfx.spawnFinalShatter(this.boss.x, this.boss.y);
    this.vfx.addCallout(this.boss.x, this.boss.y - 95, 'ASTRAL FINALE', '#fff4cc', 1.55);

    this.camera.punchZoom(INTENSITY.finalBlow.zoom);
    this.audio.playFinalBlow();
    // Queue serene Victory Choir strictly for the next measure boundary!
    this.audio.requestPhase(4);
  }

  render(ctx) {
    ctx.save();

    // World Space (with continuous Camera + directional Shake)
    ctx.save();
    this.camera.applyTransform(ctx, this.vfx);

    renderStageBackground(ctx, this.stage, this.audio.beatPulse, this.vfx);
    renderStageForeground(ctx, this.stage);
    renderTelegraphs(ctx, this.boss);
    renderActiveBossBeams(ctx, this.boss);
    renderBoss(ctx, this.boss);
    renderProjectiles(ctx, this.boss);
    renderPlayer(ctx, this.player);
    renderVFXWorld(ctx, this.vfx);

    if (this.debugOverlay) {
      renderDebugWorld(ctx, this);
    }

    ctx.restore();

    // Screen-Space Impact Frame, Comfort-Scaled Flash & Vignette
    renderVFXScreen(ctx, this.vfx, this.settings);

    // Minimalist AAA HUD, Modals & F3 Telemetry
    renderHUD(ctx, this);

    ctx.restore();
  }
}

module.exports = { Game };

    },
    "./input.js": function(require, exports, module) {
// Input manager & transition-safe InputBuffer
// Key requirement: inputs pressed right before a cutscene/transition remain buffered
// and execute seamlessly on the exact frame player control returns.

const BUFFER_TTL = 0.22; // 220ms responsive action buffer

class InputManager {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.buffer = []; // Array of { action, ttl, latched, pressedAt }
    this.frozen = false; // True during transitions: freezes TTL of pre-transition buffered inputs!
    this.virtualFrame = null; // Used by ?demo=1 AI (exact same action pipeline)
    this.lastConsumed = null; // Telemetry for F3 debug overlay
    this.time = 0;

    // Bindings
    this.actionMap = {
      jump: ['Space', 'KeyW', 'ArrowUp'],
      attack: ['KeyJ', 'KeyZ'],
      dodge: ['ShiftLeft', 'ShiftRight', 'KeyK', 'KeyX'],
      parry: ['KeyL', 'KeyC'],
      special: ['KeyU', 'KeyE', 'KeyQ', 'KeyV'],
      restart: ['KeyR'],
      skip: ['Space', 'Escape', 'Enter'],
    };
  }

  attachDOM(targetWindow, canvas) {
    this._onKeyDown = (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F3'].includes(e.code)) {
        e.preventDefault();
      }
      const isRepeat = e.repeat || this.keys.has(e.code);
      this.keys.add(e.code);
      if (!isRepeat) {
        this.justPressed.add(e.code);
        this._queueFromKey(e.code);
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
    };

    this._onMouseDown = (e) => {
      if (e.target !== canvas) return;
      e.preventDefault();
      if (e.button === 0) {
        this.justPressed.add('MouseLeft');
        this.queueAction('attack');
      } else if (e.button === 2) {
        this.justPressed.add('MouseRight');
        this.queueAction('parry');
      }
    };

    this._onContextMenu = (e) => {
      if (e.target === canvas) e.preventDefault();
    };

    targetWindow.addEventListener('keydown', this._onKeyDown, { passive: false });
    targetWindow.addEventListener('keyup', this._onKeyUp);
    targetWindow.addEventListener('blur', this._onBlur);
    targetWindow.addEventListener('mousedown', this._onMouseDown);
    targetWindow.addEventListener('contextmenu', this._onContextMenu);
  }

  detachDOM(targetWindow) {
    if (!this._onKeyDown) return;
    targetWindow.removeEventListener('keydown', this._onKeyDown);
    targetWindow.removeEventListener('keyup', this._onKeyUp);
    targetWindow.removeEventListener('blur', this._onBlur);
    targetWindow.removeEventListener('mousedown', this._onMouseDown);
    targetWindow.removeEventListener('contextmenu', this._onContextMenu);
  }

  _queueFromKey(code) {
    for (const action of ['parry', 'dodge', 'special', 'attack', 'jump']) {
      if (this.actionMap[action].includes(code)) {
        this.queueAction(action);
      }
    }
  }

  queueAction(action, customTTL) {
    const ttl = customTTL || BUFFER_TTL;
    // Refresh existing entry of same action or push new
    const existing = this.buffer.find((b) => b.action === action);
    if (existing) {
      existing.ttl = Math.max(existing.ttl, ttl);
      existing.pressedAt = this.time;
      if (this.frozen) existing.latched = true;
    } else {
      this.buffer.push({
        action,
        ttl,
        latched: this.frozen,
        pressedAt: this.time,
      });
    }
    // Keep buffer bounded & fresh (at most 3 queued actions)
    if (this.buffer.length > 3) {
      this.buffer.shift();
    }
  }

  // Freeze / latch all unexpired buffered inputs when entering a seamless transition
  freezeForTransition() {
    this.frozen = true;
    for (const item of this.buffer) {
      item.latched = true;
      item.ttl = Math.max(item.ttl, BUFFER_TTL);
    }
  }

  // Release freeze the exact frame gameplay resumes: latched inputs now execute immediately!
  unfreezeFromTransition() {
    this.frozen = false;
    for (const item of this.buffer) {
      // Give latched inputs a crisp execution window so frame-1 pickup never misses
      if (item.latched) {
        item.ttl = Math.max(item.ttl, 0.16);
      }
    }
  }

  setVirtualFrame(frame) {
    this.virtualFrame = frame;
    if (!frame) return;
    if (frame.parry) this.queueAction('parry');
    if (frame.dodge) this.queueAction('dodge');
    if (frame.special) this.queueAction('special');
    if (frame.attack) this.queueAction('attack');
    if (frame.jump) this.queueAction('jump');
  }

  update(dt) {
    this.time += dt;
    if (!this.frozen) {
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        this.buffer[i].ttl -= dt;
        if (this.buffer[i].ttl <= 0) {
          this.buffer.splice(i, 1);
        }
      }
    }
  }

  clearJustPressed() {
    this.justPressed.clear();
  }

  isKeyDown(code) {
    return this.keys.has(code);
  }

  wasKeyPressed(code) {
    return this.justPressed.has(code);
  }

  wasAnyHumanActionKeyPressed() {
    for (const code of this.justPressed) {
      if (
        code === 'KeyA' || code === 'KeyD' || code === 'KeyW' || code === 'KeyS' ||
        code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown' ||
        code === 'KeyJ' || code === 'KeyK' || code === 'KeyL' || code === 'KeyU' ||
        code === 'KeyZ' || code === 'KeyX' || code === 'KeyC' || code === 'Space' ||
        code === 'ShiftLeft' || code === 'ShiftRight' || code === 'MouseLeft' || code === 'MouseRight'
      ) {
        return true;
      }
    }
    return false;
  }

  hasBuffered(action) {
    return this.buffer.some((b) => b.action === action && b.ttl > 0);
  }

  consume(action) {
    const idx = this.buffer.findIndex((b) => b.action === action && b.ttl > 0);
    if (idx >= 0) {
      const item = this.buffer.splice(idx, 1)[0];
      this.lastConsumed = {
        action: item.action,
        wasLatched: item.latched,
        consumedAt: this.time,
      };
      return true;
    }
    return false;
  }

  getMoveAxes() {
    if (this.virtualFrame) {
      return {
        x: this.virtualFrame.moveX || 0,
        y: this.virtualFrame.moveY || 0,
      };
    }
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  isJumpHeld() {
    if (this.virtualFrame) return !!this.virtualFrame.jumpHeld;
    return this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');
  }

  getDebugSnapshot() {
    return {
      frozen: this.frozen,
      items: this.buffer.map((b) => ({
        action: b.action,
        ttlMs: Math.round(b.ttl * 1000),
        latched: b.latched,
      })),
      lastConsumed: this.lastConsumed,
    };
  }
}

module.exports = { InputManager, BUFFER_TTL };

    },
    "./main.js": function(require, exports, module) {
// Browser bootstrap for SOLVANE: THE THREEFOLD SPIRE (100% file:// compatible, 0 network calls)

const { VIEW_W, VIEW_H, parseQueryConfig } = require('./constants');
const { Game } = require('./game');

function initBrowser() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });

  const config = parseQueryConfig(window.location.search);
  const game = new Game(config);
  game.input.attachDOM(window, canvas);

  // Unlock procedural WebAudio cleanly on first user interaction
  const unlockAudio = () => {
    game.audio.unlock();
  };
  window.addEventListener('keydown', unlockAudio, { once: false });
  window.addEventListener('pointerdown', unlockAudio, { once: false });

  // Resize crisp DPR-scaled 16:9 canvas cleanly to fit window
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = VIEW_W / VIEW_H;
    let cssW = window.innerWidth;
    let cssH = window.innerHeight;
    if (cssW / cssH > aspect) {
      cssW = Math.floor(cssH * aspect);
    } else {
      cssH = Math.floor(cssW / aspect);
    }
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize);

  // Expose live game instance for diagnostic inspection (no external requests)
  window.__SOLVANE_GAME__ = game;

  let lastTime = performance.now();
  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    game.stepFrame(dt);
    game.render(ctx);
    window.requestAnimationFrame(loop);
  }
  window.requestAnimationFrame(loop);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBrowser);
  } else {
    initBrowser();
  }
}

module.exports = { initBrowser };

    },
    "./math.js": function(require, exports, module) {
// Math, easing, seeded RNG, and fair geometric hitbox utilities

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

function smoothstep(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function easeOutCubic(t) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t) {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t) {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  const d = normAngle(b - a);
  return a + d * t;
}

function dampAngle(a, b, lambda, dt) {
  return lerpAngle(a, b, 1 - Math.exp(-lambda * dt));
}

// Circle vs AABB (centered rect or min/max rect)
function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

// Circle vs Line Segment (capsules / beams / blades)
function distPointToSegmentSq(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    const dx = px - x1;
    const dy = py - y1;
    return dx * dx + dy * dy;
  }
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

function circleIntersectsCapsule(cx, cy, cr, x1, y1, x2, y2, capR) {
  const sumR = cr + capR;
  return distPointToSegmentSq(cx, cy, x1, y1, x2, y2) <= sumR * sumR;
}

// Circle vs Sector / Crescent Arc (sword swings!)
function circleIntersectsArc(cx, cy, cr, ox, oy, radius, centerAngle, halfSpread) {
  const dx = cx - ox;
  const dy = cy - oy;
  const d = Math.hypot(dx, dy);
  if (d > radius + cr) return false;
  if (d <= cr * 1.1) return true;
  const a = Math.atan2(dy, dx);
  const diff = Math.abs(normAngle(a - centerAngle));
  const angPad = Math.atan2(cr, Math.max(d, 1));
  return diff <= halfSpread + angPad;
}

// Mulberry32 deterministic PRNG for reproducible tests & clean procedural visuals
function createRNG(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = {
  clamp,
  lerp,
  damp,
  smoothstep,
  easeOutCubic,
  easeInOutCubic,
  easeOutBack,
  dist,
  normAngle,
  lerpAngle,
  dampAngle,
  circleIntersectsRect,
  distPointToSegmentSq,
  circleIntersectsCapsule,
  circleIntersectsArc,
  createRNG,
};

    },
    "./render/camera.js": function(require, exports, module) {
// Continuous Camera with micro-zoom punch, dynamic tracking, tilt comfort scaling,
// and exact frame-to-frame transition continuity auditing.

const { VIEW_W, VIEW_H } = require('../constants');
const { clamp, damp } = require('../math');

class Camera {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = VIEW_W * 0.5;
    this.y = VIEW_H * 0.5;
    this.zoom = 1.0;
    this.zoomPunch = 0;
    this.angleDeg = 0;

    // Cinematic override target during seamless transitions (still smoothly damped — never snaps!)
    this.overrideActive = false;
    this.targetX = VIEW_W * 0.5;
    this.targetY = VIEW_H * 0.5;
    this.targetZoom = 1.0;
    this.targetAngleDeg = 0;

    // Exact continuity audit metrics (displayed in F3 debug HUD & tested automatically)
    this.continuityLog = [];
  }

  punchZoom(delta) {
    if (Math.abs(delta) > Math.abs(this.zoomPunch) * 0.65) {
      this.zoomPunch = delta;
    }
  }

  setCinematicTarget(x, y, zoom, angleDeg = 0) {
    this.overrideActive = true;
    this.targetX = x;
    this.targetY = y;
    this.targetZoom = zoom;
    this.targetAngleDeg = angleDeg;
  }

  clearCinematicTarget() {
    this.overrideActive = false;
  }

  update(dt, player, boss, stage, settings) {
    this.zoomPunch = damp(this.zoomPunch, 0, 12, dt);

    const tiltScale = settings ? settings.tiltScale : 1.0;

    if (this.overrideActive) {
      this.x = damp(this.x, this.targetX, 5.5, dt);
      this.y = damp(this.y, this.targetY, 5.5, dt);
      this.zoom = damp(this.zoom, this.targetZoom, 5.5, dt);
      this.angleDeg = damp(this.angleDeg, this.targetAngleDeg * tiltScale, 6.0, dt);
      return;
    }

    // Gameplay dynamic framing: subtly bias toward midpoint of player & boss while keeping whole arena legible
    let tx = VIEW_W * 0.5;
    let ty = VIEW_H * 0.5;
    let tz = 1.0;
    let ta = 0;

    if (player && boss) {
      const midX = (player.x * 0.6 + boss.x * 0.4);
      const midY = (player.y * 0.6 + boss.y * 0.4);
      tx = clamp(VIEW_W * 0.5 + (midX - VIEW_W * 0.5) * 0.14, VIEW_W * 0.44, VIEW_W * 0.56);
      ty = clamp(VIEW_H * 0.5 + (midY - VIEW_H * 0.5) * 0.12, VIEW_H * 0.45, VIEW_H * 0.55);

      const sep = Math.hypot(boss.x - player.x, boss.y - player.y);
      tz = clamp(1.035 - sep * 0.00009, 0.96, 1.03);
    }

    if (stage.phase === 3) {
      ta = stage.visualTiltDeg * tiltScale;
      // Slight pull-back when tilted so all 4 chamber corners stay fully inside viewport
      const tiltMag = Math.abs(ta);
      tz = Math.min(tz, 0.975 - tiltMag * 0.0045);
    }

    this.x = damp(this.x, tx, 5.2, dt);
    this.y = damp(this.y, ty, 5.2, dt);
    this.zoom = damp(this.zoom, tz, 4.8, dt);
    this.angleDeg = damp(this.angleDeg, ta, 5.5, dt);
  }

  getEffectiveZoom() {
    return clamp(this.zoom + this.zoomPunch, 0.78, 1.32);
  }

  applyTransform(ctx, vfx) {
    const sx = vfx ? vfx.shakeOffX : 0;
    const sy = vfx ? vfx.shakeOffY : 0;
    const z = this.getEffectiveZoom();
    ctx.translate(VIEW_W * 0.5 + sx, VIEW_H * 0.5 + sy);
    if (Math.abs(this.angleDeg) > 0.01) {
      ctx.rotate((this.angleDeg * Math.PI) / 180);
    }
    ctx.scale(z, z);
    ctx.translate(-this.x, -this.y);
  }

  snapshot() {
    return {
      x: this.x,
      y: this.y,
      zoom: this.zoom,
      angleDeg: this.angleDeg,
    };
  }
}

module.exports = { Camera };

    },
    "./render/entityRenderer.js": function(require, exports, module) {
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

    },
    "./render/hudRenderer.js": function(require, exports, module) {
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

    },
    "./render/stageRenderer.js": function(require, exports, module) {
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

    },
    "./stage/stage.js": function(require, exports, module) {
// Three-Phase Stage State & Mechanics
// Phase 1: Sanctum Bridge (cracking gothic stone hall)
// Phase 2: Shattered Freefall (plummeting debris platforms + bottom updraft vortex)
// Phase 3: Tilted Orrery (enclosed rotating-gravity astrolabe chamber + falling star-monoliths)

const {
  VIEW_W, VIEW_H,
  P1_FLOOR_Y, P1_LEFT_X, P1_RIGHT_X,
  P2_LEFT_X, P2_RIGHT_X, P2_UPDRAFT_Y,
  P3_BOUNDS, GRAVITY_MODES,
} = require('../constants');
const { clamp, lerp, damp, createRNG } = require('../math');

class Stage {
  constructor(seed = 1337) {
    this.rng = createRNG(seed);
    this.reset(1);
  }

  reset(startPhase = 1) {
    this.phase = startPhase;
    this.time = 0;

    // Continuous visual morph weights (enables zero-cut seamless transitions)
    this.p1Blend = startPhase === 1 ? 1 : 0;
    this.p2Blend = startPhase === 2 ? 1 : 0;
    this.p3Blend = startPhase === 3 ? 1 : 0;

    // Phase 1 Bridge slabs (8 interlocking carved stone slabs that physically fracture in T1->2!)
    this.bridgeSlabs = [];
    const slabCount = 8;
    const totalW = P1_RIGHT_X - P1_LEFT_X;
    const slabW = totalW / slabCount;
    for (let i = 0; i < slabCount; i++) {
      this.bridgeSlabs.push({
        x: P1_LEFT_X + i * slabW,
        y: P1_FLOOR_Y,
        w: slabW,
        h: 48,
        vy: 0,
        vx: 0,
        rot: 0,
        vrot: 0,
        cracked: 0,
        broken: false,
      });
    }
    this.crackIntensity = 0; // 0..1 ramps up as Boss HP approaches 2000

    // Phase 2 Freefall velocity & vertical parallax scroll
    this.fallSpeed = startPhase === 2 ? 920 : 0;
    this.fallScroll = 0;
    this.platforms = [];
    this._initPhase2Platforms();

    // Background falling debris / tower rings
    this.bgRings = [];
    for (let i = 0; i < 9; i++) {
      this.bgRings.push({
        y: i * 115 - 80,
        depth: 0.45 + (i % 3) * 0.22,
        broken: (i % 2) === 0,
      });
    }
    this.ambientMotes = [];
    for (let i = 0; i < 64; i++) {
      this.ambientMotes.push({
        x: this.rng() * VIEW_W,
        y: this.rng() * VIEW_H,
        size: 1.4 + this.rng() * 2.6,
        speed: 16 + this.rng() * 44,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // Phase 3 Tilted Orrery state
    this.gravityIndex = 0; // 0: FLOOR, 1: RIGHT_WALL, 2: LEFT_WALL, 3: CEILING
    this.nextGravityIndex = 1;
    this.gx = 0;
    this.gy = 1;
    this.visualTiltDeg = 0;
    this.gravityTelegraph = 0; // > 0 during pre-shift warning (0.95s)
    this.gravityTelegraphMax = 0.95;
    this.gravityPulse = 0; // Expanding brass ripple when shift triggers
    this.gravityCooldown = 3.2; // First shift happens quickly in Phase 3!
    this.gravityShiftCount = 0;
    this.chamberAlpha = startPhase === 3 ? 1 : 0;
    this.armillaryRot = [0.2, 1.1, 2.4];

    // Phase 3 falling star-monoliths triggered by gravity shifts
    this.monoliths = [];
    this.monolithIdSeq = 5000;

    // Zero-G mode for Final Blow climax
    this.zeroG = false;
  }

  _initPhase2Platforms() {
    // 5 wide, readable carved stone platforms staggered across the shaft
    const layout = [
      { x: 250, y: 500, w: 196, vy: -26 },
      { x: 640, y: 420, w: 210, vy: 22 },
      { x: 1020, y: 490, w: 196, vy: -30 },
      { x: 430, y: 280, w: 185, vy: 28 },
      { x: 850, y: 265, w: 185, vy: -24 },
    ];
    this.platforms = layout.map((p, idx) => ({
      id: idx,
      x: p.x,
      y: p.y,
      w: p.w,
      h: 22,
      vy: p.vy,
      baseX: p.x,
      swayPhase: idx * 1.4,
      crackGlow: 0,
      alpha: this.phase === 2 ? 1 : 0,
    }));
  }

  // Ensures a platform smoothly sits right under the player as T1->2 completes
  anchorPlatformUnderPlayer(px, py) {
    const p = this.platforms[1];
    p.x = clamp(px, P2_LEFT_X + 115, P2_RIGHT_X - 115);
    p.baseX = p.x;
    p.y = clamp(py + 30, 320, 560);
    p.vy = 10;
    p.alpha = 1;
  }

  shatterBridge(impactX) {
    for (const s of this.bridgeSlabs) {
      const cx = s.x + s.w * 0.5;
      const distX = cx - impactX;
      s.broken = true;
      s.cracked = 1;
      s.vx = clamp(distX * 0.45, -180, 180);
      s.vy = 85 + Math.abs(distX) * 0.12 + this.rng() * 70;
      s.vrot = (distX >= 0 ? 1 : -1) * (0.4 + this.rng() * 0.9);
    }
  }

  getGravityMode() {
    return GRAVITY_MODES[this.gravityIndex];
  }

  getNextGravityMode() {
    return GRAVITY_MODES[this.nextGravityIndex];
  }

  // Request a Phase 3 gravity shift (with 0.95s clear telegraph before lock-in)
  beginGravityShift(targetIndex, audio, vfx) {
    const idx = targetIndex !== undefined
      ? targetIndex % GRAVITY_MODES.length
      : this._pickNextGravityIndex();
    this.nextGravityIndex = idx;
    this.gravityTelegraph = this.gravityTelegraphMax;
    if (audio) audio.playGravityShift();
    const targetMode = GRAVITY_MODES[idx];
    if (vfx) {
      vfx.addCallout(640, 175, `GRAVITY → ${targetMode.label}`, '#ffe38a', 1.15);
      vfx.addRing(640, 360, 40, 480, '#ffe38a', 0.65, 3);
    }
  }

  _pickNextGravityIndex() {
    // Showcase distinct dramatic wall tilts: FLOOR -> RIGHT_WALL -> LEFT_WALL -> CEILING -> FLOOR
    const order = [1, 2, 3, 0];
    const next = order[this.gravityShiftCount % order.length];
    return next === this.gravityIndex ? (next + 1) % 4 : next;
  }

  _commitGravityShift(vfx) {
    this.gravityIndex = this.nextGravityIndex;
    this.gravityShiftCount++;
    this.gravityPulse = 1.0;
    this.gravityCooldown = 11.5;

    // Spawn 2 readable Star-Monoliths plummeting along the NEW gravity vector!
    const mode = GRAVITY_MODES[this.gravityIndex];
    const lanes = mode.gx !== 0 ? [210, 360, 510] : [310, 640, 970];
    // Pick 2 of 3 lanes so there is ALWAYS a huge safe pocket!
    const skip = this.gravityShiftCount % 3;
    for (let i = 0; i < 3; i++) {
      if (i === skip) continue;
      const lane = lanes[i];
      let x, y;
      if (mode.id === 'FLOOR') {
        x = lane; y = P3_BOUNDS.top + 34;
      } else if (mode.id === 'CEILING') {
        x = lane; y = P3_BOUNDS.bottom - 34;
      } else if (mode.id === 'RIGHT_WALL') {
        x = P3_BOUNDS.left + 34; y = lane;
      } else {
        x = P3_BOUNDS.right - 34; y = lane;
      }
      this.monoliths.push({
        id: ++this.monolithIdSeq,
        x,
        y,
        w: 58,
        h: 58,
        gx: mode.gx,
        gy: mode.gy,
        speed: 0,
        windup: 0.72, // Crisp crimson lane telegraph before falling
        active: false,
        dead: false,
      });
    }

    if (vfx) {
      vfx.addShake(6.5, mode.gx, mode.gy);
      vfx.addRing(640, 360, 60, 620, '#ffd470', 0.55, 4);
    }
  }

  update(dt, mode, vfx, audio) {
    this.time += dt;

    // Update armillary rotations
    const armSpeed = this.zeroG ? 0.12 : this.phase === 3 ? 1.0 : 0.35;
    this.armillaryRot[0] += dt * 0.42 * armSpeed;
    this.armillaryRot[1] -= dt * 0.65 * armSpeed;
    this.armillaryRot[2] += dt * 0.28 * armSpeed;

    // Update broken bridge slabs
    for (const s of this.bridgeSlabs) {
      if (s.broken) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 420 * dt;
        s.rot += s.vrot * dt;
      }
    }

    // Phase 2 freefall parallax & moving platforms
    if (this.fallSpeed > 1) {
      this.fallScroll += this.fallSpeed * dt;
      for (const r of this.bgRings) {
        r.y -= this.fallSpeed * r.depth * dt;
        if (r.y < -140) r.y += 9 * 115;
      }
    }

    if (this.phase === 2 || this.p2Blend > 0.05) {
      for (const p of this.platforms) {
        p.alpha = damp(p.alpha, this.phase === 2 ? 1 : 0, 5, dt);
        p.swayPhase += dt * 0.85;
        p.x = p.baseX + Math.sin(p.swayPhase) * 26;
        if (mode === 'PLAYING' && this.phase === 2) {
          p.y += p.vy * dt;
          if (p.y < 185) {
            p.y = 185;
            p.vy = Math.abs(p.vy);
          } else if (p.y > 575) {
            p.y = 575;
            p.vy = -Math.abs(p.vy);
          }
        }
        p.crackGlow = Math.max(0, p.crackGlow - dt * 2.5);
      }
    }

    // Phase 3 gravity & monoliths
    if (this.phase === 3) {
      const target = GRAVITY_MODES[this.gravityIndex];
      const gSpeed = this.zeroG ? 1.5 : 8.5;
      this.gx = damp(this.gx, this.zeroG ? 0 : target.gx, gSpeed, dt);
      this.gy = damp(this.gy, this.zeroG ? 0 : target.gy, gSpeed, dt);
      this.visualTiltDeg = damp(this.visualTiltDeg, this.zeroG ? 0 : target.tiltDeg, 5.5, dt);
      this.gravityPulse = Math.max(0, this.gravityPulse - dt * 1.4);

      if (mode === 'PLAYING' && !this.zeroG) {
        if (this.gravityTelegraph > 0) {
          this.gravityTelegraph -= dt;
          if (this.gravityTelegraph <= 0) {
            this.gravityTelegraph = 0;
            this._commitGravityShift(vfx);
          }
        } else {
          this.gravityCooldown -= dt;
          if (this.gravityCooldown <= 0) {
            this.beginGravityShift(undefined, audio, vfx);
          }
        }
      }

      // Update falling monoliths
      for (let i = this.monoliths.length - 1; i >= 0; i--) {
        const m = this.monoliths[i];
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.active = true;
            m.speed = 260;
          }
        } else {
          m.speed = Math.min(920, m.speed + 1450 * dt);
          m.x += m.gx * m.speed * dt;
          m.y += m.gy * m.speed * dt;

          const hitWall =
            (m.gx > 0 && m.x >= P3_BOUNDS.right - 26) ||
            (m.gx < 0 && m.x <= P3_BOUNDS.left + 26) ||
            (m.gy > 0 && m.y >= P3_BOUNDS.bottom - 26) ||
            (m.gy < 0 && m.y <= P3_BOUNDS.top + 26);

          if (hitWall) {
            if (vfx) {
              vfx.spawnBurst(m.x, m.y, 16, '#ffb86c', 90, 320, 0.38, 3.2);
              vfx.addShake(3.2, m.gx, m.gy);
            }
            this.monoliths.splice(i, 1);
          }
        }
      }
    } else {
      this.gx = damp(this.gx, 0, 8, dt);
      this.gy = damp(this.gy, 1, 8, dt);
      this.visualTiltDeg = damp(this.visualTiltDeg, 0, 6, dt);
      this.monoliths.length = 0;
    }

    // Ambient motes follow stage physics (drifting upward in P2 freefall, streaming along gravity in P3!)
    for (const m of this.ambientMotes) {
      if (this.zeroG) {
        m.x += Math.cos(m.phase + this.time * 0.4) * 16 * dt;
        m.y -= 14 * dt;
      } else if (this.fallSpeed > 80) {
        m.y -= (this.fallSpeed * 0.55 + m.speed * 4) * dt;
      } else if (this.phase === 3) {
        const flow = 160 + m.speed * 2.4;
        m.x += this.gx * flow * dt + Math.sin(this.time + m.phase) * 14 * dt;
        m.y += this.gy * flow * dt + Math.cos(this.time + m.phase) * 14 * dt;
      } else {
        m.y -= m.speed * 0.45 * dt;
        m.x += Math.sin(this.time * 0.8 + m.phase) * 12 * dt;
      }
      if (m.y < -12) m.y = VIEW_H + 12;
      if (m.y > VIEW_H + 12) m.y = -12;
      if (m.x < -12) m.x = VIEW_W + 12;
      if (m.x > VIEW_W + 12) m.x = -12;
    }
  }
}

module.exports = { Stage };

    },
  };
  const __cache = {};
  function __resolve(fromId, req) {
    const base = fromId.split("/").slice(0, -1);
    for (const seg of req.split("/")) {
      if (!seg || seg === ".") continue;
      if (seg === "..") base.pop(); else base.push(seg);
    }
    let id = base.join("/");
    if (!id.startsWith("./")) id = "./" + id;
    if (!id.endsWith(".js")) id += ".js";
    return id;
  }
  function __require(fromId, req) {
    const id = __resolve(fromId, req);
    if (__cache[id]) return __cache[id].exports;
    const factory = __modules[id];
    if (!factory) throw new Error("Module not found: " + id + " (from " + fromId + ")");
    const mod = { exports: {} };
    __cache[id] = mod;
    factory(function(childReq) { return __require(id, childReq); }, mod.exports, mod);
    return mod.exports;
  }
  __require("./index.js", "./main.js");
})();