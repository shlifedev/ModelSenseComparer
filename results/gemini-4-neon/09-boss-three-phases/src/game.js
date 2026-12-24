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
