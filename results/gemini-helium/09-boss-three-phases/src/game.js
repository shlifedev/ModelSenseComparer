(function (S) {
  'use strict';

  const C = S.CONFIG;
  const U = S.utils;

  class BossGame {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts || {};
      this.input = new S.InputSystem();
      this.audio = new S.AudioEngine();
      this.renderer = new S.Renderer(this);
      this.boss = new S.BossController(this);
      this.ai = new S.DemoAI(this);

      // Accessibility options
      this.reducedShake = U.storeGet('reducedShake', false);
      this.reducedFlash = U.storeGet('reducedFlash', false);

      // Seen phase transition flags (short version + skip enabled once seen)
      this.seenTransitions = {
        2: U.storeGet('seen_p2', false),
        3: U.storeGet('seen_p3', false),
      };

      // Mode state
      this.demoMode = !!this.opts.demoMode;
      this.startPhaseArg = this.opts.startPhase || 1;
      this.debugOverlay = false;

      // Global simulation state
      // 'TITLE' | 'COMBAT' | 'TRANSITION_1_2' | 'TRANSITION_2_3' | 'LAST_STAND' | 'FINAL_BLOW' | 'VICTORY' | 'DEAD'
      this.mode = 'TITLE';
      this.phase = 1;
      this.elapsed = 0;
      this.combatTime = 0;
      this.battleWallTime = 0;
      this.realElapsed = 0;
      this.hitstopTimer = 0;
      this.slowMoTimer = 0;
      this.slowMoScale = 1.0;
      this.timeScale = 1.0;
      this.flashAlpha = 0;
      this.flashColor = '#ffffff';
      this.invertFrames = 0;
      this.chromaticTimer = 0;
      this.finalRiftProgress = 0;
      this.finalRiftAngle = -0.34;
      this.finalBlowTimer = 0;
      this.lastStandTimer = 0;
      this.deathTimer = 0;
      this.bannerTimer = 0;
      this.bannerTitle = '';
      this.bannerSub = '';

      // Phase II continuous fall state
      this.fallDepth = 0;
      this.fallSpeed = C.P2_FALL_SPEED;
      this.slabs = [];
      this.windRings = [];
      this.fallingBridgeChunks = [];

      // Phase III Gravity state
      this.gravIndex = 0; // 0: DOWN, 1: RIGHT, 2: UP, 3: LEFT
      this.gravVisualAngle = 0;
      this.gravShiftFlash = 0;

      // Seamless transition state
      this.transTimer = 0;
      this.transDuration = C.TRANS_12_FULL;
      this.transTarget = 2;
      this.transIsShort = false;
      this.transStartP = { x: 0, y: 0 };
      this.transStartB = { x: 0, y: 0 };
      this.transStartCam = { x: 0, y: 0, zoom: 1, angle: 0 };
      this.transFlags = Object.create(null);
      this.lastTransitionContinuity = null;
      this._pendingContinuityCheck = null;

      // Camera state
      this.cam = {
        x: 0, y: 40, zoom: 1.0, angle: 0,
        shakeAmp: 0, shakeX: 0, shakeY: 0, shakeDirX: 0, shakeDirY: 0,
        zoomPunch: 0, focusX: 0, focusY: 0, focusWeight: 0,
      };

      // World FX lists
      this.hazards = [];
      this.projectiles = [];
      this.ringWaves = [];
      this.particles = [];
      this.shockwaves = [];
      this.afterimages = [];
      this.slashArcs = [];
      this.floatingTags = [];
      this.ultSlashes = [];

      // Stats
      this.stats = {
        parries: 0,
        justParries: 0,
        maxParryChain: 0,
        parryChain: 0,
        parryChainTimer: 0,
        perfectDodges: 0,
        ultimates: 0,
        damageTaken: 0,
        hitsLanded: 0,
        slabBounces: 0,
        gravityShifts: 0,
      };

      // Player state
      this.player = this._createPlayer();

      // Perf metrics
      this.fps = 60;
      this.frameMs = 16.7;
      this._fpsFrames = 0;
      this._fpsAccum = 0;
      this._accumulator = 0;
      this._lastTs = 0;
      this._rafId = null;

      // Wire input callbacks
      this.input.onDebugToggle = () => {
        this.debugOverlay = !this.debugOverlay;
        this._syncUI();
      };
      this.input.onAnyHumanInput = () => {
        if (this.demoMode && this.mode !== 'TITLE' && this.mode !== 'VICTORY') {
          // Pressing a key lets the reviewer take over seamlessly!
          this.demoMode = false;
          this.input.clearVirtualMove();
          this.spawnFloatingTag(this.player.x, this.player.y - 68, '직접 조작 전환', '#8df4ff', 1.0);
          this._syncUI();
        }
      };
      this.input.onSkipRequest = () => {
        if ((this.mode === 'TRANSITION_1_2' || this.mode === 'TRANSITION_2_3') && this.seenTransitions[this.transTarget]) {
          this.skipTransition();
          return true;
        }
        if (this.mode === 'DEAD') {
          this.restartBattle();
          return true;
        }
        if (this.mode === 'TITLE') {
          this.startBattle(this.startPhaseArg);
          return true;
        }
        return false;
      };
      this.input.onAudioUnlock = () => this.audio.init();
      this.input.attach(canvas);

      // Expose read-only diagnostic hook for automated verification
      window.__BOSS_DEBUG__ = () => this.getTelemetry();

      // Seed ambient backdrop
      this.renderer.initStaticTextures();
      this._initBackgroundEntities();
      this._resize();
      window.addEventListener('resize', () => this._resize());
    }

    _createPlayer() {
      const scarf = [];
      for (let i = 0; i < 10; i++) scarf.push({ x: -240 - i * 8, y: C.P1_GROUND_Y - 40 });
      return {
        x: -240, y: C.P1_GROUND_Y - 21,
        vx: 0, vy: 0,
        facing: 1,
        angle: 0,
        hp: C.PLAYER_MAX_HP,
        displayHp: C.PLAYER_MAX_HP,
        resolve: 0,
        grounded: true,
        jumpsLeft: 2,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        iframeTimer: 0,
        iframeReason: '',
        hurtFlash: 0,
        // Combat states: 'IDLE' | 'ATTACK' | 'PARRY' | 'DODGE' | 'ULT' | 'FINAL' | 'HURT'
        state: 'IDLE',
        stateTimer: 0,
        comboStep: 0,
        comboWindow: 0,
        attackDidHit: false,
        attackHitbox: null,
        counterReadyTimer: 0,
        // Parry timers
        parryActiveTimer: 0,
        parryJustTimer: 0,
        parryLockout: 0,
        parryDidDeflect: false,
        // Dodge timers
        dodgeCooldown: 0,
        dodgeDirX: 1,
        dodgeDirY: 0,
        dodgeGrazed: false,
        // Ultimate timers
        ultTimer: 0,
        ultHitsDone: 0,
        scarf,
        runCycle: 0,
      };
    }

    _initBackgroundEntities() {
      this.slabs.length = 0;
      this.windRings.length = 0;
      for (let i = 0; i < 6; i++) {
        this.slabs.push({
          x: U.rand(-380, 380),
          y: -260 + i * 130,
          w: U.rand(120, 195),
          h: 26,
          speed: U.rand(155, 235),
          tilt: U.rand(-0.08, 0.08),
          bounceCd: 0,
        });
      }
      for (let i = 0; i < 3; i++) {
        this.windRings.push({
          x: U.rand(-300, 300),
          y: -180 + i * 240,
          r: 44,
          speed: 250,
          used: false,
        });
      }
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.dpr = dpr;
      this.screenW = w;
      this.screenH = h;
    }

    start() {
      // Auto-launch immediately if ?demo=1 or ?phase=2/3!
      if (this.demoMode || this.startPhaseArg > 1) {
        this.startBattle(this.startPhaseArg);
      } else {
        this.mode = 'TITLE';
        this.phase = 1;
        this.boss.reset(1);
        this.player.x = -215;
        this.player.y = C.P1_GROUND_Y - 21;
        this.boss.x = 205;
        this.boss.y = C.P1_GROUND_Y - 78;
        this.cam.x = 0; this.cam.y = -18; this.cam.zoom = 0.96; this.cam.angle = 0;
        this._syncUI();
      }
      this._lastTs = performance.now();
      const loop = (ts) => {
        const rawDt = Math.min(C.MAX_DT, Math.max(0, (ts - this._lastTs) / 1000));
        this._lastTs = ts;
        this._tickFrame(rawDt);
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    startBattle(targetPhaseArg) {
      this.audio.init();
      const pArg = targetPhaseArg || 1;
      this.phase = 1;
      this.elapsed = 0;
      this.combatTime = 0;
      this.battleWallTime = 0;
      this.hitstopTimer = 0;
      this.slowMoTimer = 0;
      this.slowMoScale = 1.0;
      this.flashAlpha = 0;
      this.invertFrames = 0;
      this.chromaticTimer = 0;
      this.finalRiftProgress = 0;
      this.finalBlowTimer = 0;
      this.lastStandTimer = 0;
      this.deathTimer = 0;
      this.gravIndex = 0;
      this.gravVisualAngle = 0;
      this.gravShiftFlash = 0;
      this.fallDepth = 0;
      this.fallingBridgeChunks.length = 0;
      this.hazards.length = 0;
      this.projectiles.length = 0;
      this.ringWaves.length = 0;
      this.particles.length = 0;
      this.shockwaves.length = 0;
      this.afterimages.length = 0;
      this.slashArcs.length = 0;
      this.floatingTags.length = 0;
      this.ultSlashes.length = 0;
      this.input.clearBuffer();
      this.ai.reset();

      this.stats = {
        parries: 0, justParries: 0, maxParryChain: 0, parryChain: 0, parryChainTimer: 0,
        perfectDodges: 0, ultimates: 0, damageTaken: 0, hitsLanded: 0, slabBounces: 0, gravityShifts: 0,
      };

      this.player = this._createPlayer();
      this.boss.reset(1);
      this._initBackgroundEntities();
      this.mode = 'COMBAT';

      // ?phase=2 and ?phase=3: start right BEFORE the transition trigger (1 hit away from seamless cutscene!)
      if (pArg === 2) {
        this.phase = 1;
        this.boss.phase = 1;
        this.boss.hp = C.PHASE_2_HP + 14;
        this.boss.displayHp = this.boss.hp;
        this.player.x = 65;
        this.player.y = C.P1_GROUND_Y - 21;
        this.boss.x = 185;
        this.boss.y = C.P1_GROUND_Y - 78;
        this.player.facing = 1;
        this.boss.facing = -1;
        this.player.resolve = 65;
        this.boss.state = 'IDLE';
        this.boss.stateTimer = 2.4;
        this.audio.resetMusic(1);
        this.showBanner('1페이즈 막바지 · 전환 직전', '일격으로 성소 붕괴 연출을 여세요 [J / 클릭]', 2.6);
      } else if (pArg === 3) {
        this.phase = 2;
        this.boss.phase = 2;
        this.boss.hp = C.PHASE_3_HP + 14;
        this.boss.displayHp = this.boss.hp;
        this.player.x = -75;
        this.player.y = -20;
        this.player.grounded = false;
        this.boss.x = 65;
        this.boss.y = -20;
        this.player.facing = 1;
        this.boss.facing = -1;
        this.player.resolve = 80;
        this.boss.state = 'IDLE';
        this.boss.stateTimer = 2.4;
        this.audio.resetMusic(2);
        this.showBanner('2페이즈 막바지 · 전환 직전', '일격으로 중력 전복 연출을 여세요 [J / 클릭]', 2.6);
      } else {
        this.audio.resetMusic(1);
        this.showBanner('제1장 · 침묵의 해시계', 'SOLVEX, 일식의 파수꾼', 2.4);
      }

      this.cam.x = (this.player.x + this.boss.x) * 0.28;
      this.cam.y = this.phase === 2 ? -20 : 25;
      this.cam.zoom = 1.0;
      this.cam.angle = 0;
      this.cam.shakeAmp = 0;
      this._syncUI();
    }

    restartBattle() {
      // Strictly preserves instant snappy restart (< 2s after death)
      this.startBattle(1);
    }

    showBanner(title, sub, dur) {
      this.bannerTitle = title;
      this.bannerSub = sub || '';
      this.bannerTimer = dur || 2.2;
    }

    setReducedShake(v) {
      this.reducedShake = !!v;
      U.storeSet('reducedShake', this.reducedShake);
      this._syncUI();
    }

    setReducedFlash(v) {
      this.reducedFlash = !!v;
      U.storeSet('reducedFlash', this.reducedFlash);
      this._syncUI();
    }

    toggleMute() {
      const m = this.audio.toggleMute();
      this._syncUI();
      return m;
    }

    // ==================== 5-TIER IMPACT SYSTEM ====================
    applyImpact(tierName, fxX, fxY) {
      const tier = C.IMPACT[tierName] || C.IMPACT.LIGHT;
      const shakeMult = this.reducedShake ? 0.2 : 1.0;
      const flashMult = this.reducedFlash ? 0.0 : 1.0;

      this.hitstopTimer = Math.max(this.hitstopTimer, tier.hitstop);
      this.cam.shakeAmp = Math.max(this.cam.shakeAmp, tier.shake * shakeMult);
      if (fxX !== undefined && fxY !== undefined) {
        const dx = this.cam.x - fxX, dy = this.cam.y - fxY;
        const d = Math.hypot(dx, dy) || 1;
        this.cam.shakeDirX = dx / d;
        this.cam.shakeDirY = dy / d;
        this.cam.focusX = fxX;
        this.cam.focusY = fxY;
        this.cam.focusWeight = tierName === 'PARRY' || tierName === 'FINAL' ? 0.35 : 0.14;
      }
      this.cam.zoomPunch = Math.max(this.cam.zoomPunch, tier.zoomPunch * (this.reducedShake ? 0.35 : 1.0));

      if (tier.slowDur > 0) {
        this.slowMoScale = Math.min(this.slowMoScale, tier.slowScale);
        this.slowMoTimer = Math.max(this.slowMoTimer, tier.slowDur);
      }
      if (tier.flash > 0 && flashMult > 0) {
        this.flashAlpha = Math.max(this.flashAlpha, tier.flash * flashMult);
        this.flashColor = tierName === 'HURT' ? '#ff3b5e' : '#fff8e1';
      }
      if (tierName === 'PARRY' && !this.reducedFlash) {
        this.invertFrames = 1;
        this.chromaticTimer = 0.16;
      } else if (tierName === 'FINAL' && !this.reducedFlash) {
        this.invertFrames = 2;
        this.chromaticTimer = 0.48;
      }
    }

    // ==================== MAIN LOOP ====================
    _tickFrame(realDt) {
      this.realElapsed += realDt;

      // FPS counter
      this._fpsFrames++;
      this._fpsAccum += realDt;
      if (this._fpsAccum >= 0.4) {
        this.fps = Math.round(this._fpsFrames / this._fpsAccum);
        this.frameMs = Math.round((this._fpsAccum / this._fpsFrames) * 100) / 10;
        this._fpsFrames = 0;
        this._fpsAccum = 0;
      }

      // Always advance music software bar clock AND honest wall-clock battle timer with real unscaled dt!
      this.audio.update(realDt);
      if (this.mode === 'COMBAT' || this.mode === 'TRANSITION_1_2' || this.mode === 'TRANSITION_2_3' || this.mode === 'LAST_STAND' || this.mode === 'FINAL_BLOW') {
        this.battleWallTime += realDt;
      }
      // Guarantee strict < 2.0s restart regardless of hitstop / slow-motion!
      if (this.mode === 'DEAD') {
        this.deathTimer -= realDt;
        if (this.deathTimer <= 0) {
          this.restartBattle();
          return;
        }
      }

      // Update input buffer (freezes/holds inputs during phase transition cutscenes!)
      const inCutscene = this.mode === 'TRANSITION_1_2' || this.mode === 'TRANSITION_2_3' || this.mode === 'FINAL_BLOW';
      this.input.tick(realDt, inCutscene);

      // Hitstop freezes simulation while keeping camera shake buzzing!
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - realDt);
        this._updateCameraShakeOnly(realDt);
        this.renderer.render();
        return;
      }

      if (this.invertFrames > 0) this.invertFrames--;

      // Slow-motion scaling
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - realDt);
        this.timeScale = this.slowMoTimer > 0 ? this.slowMoScale : 1.0;
        if (this.slowMoTimer <= 0) this.slowMoScale = 1.0;
      } else {
        this.timeScale = 1.0;
      }

      const scaledDt = realDt * this.timeScale;
      this._accumulator += scaledDt;
      const step = C.FIXED_DT;
      let steps = 0;
      while (this._accumulator >= step && steps < 4) {
        this._updateFixed(step, realDt / Math.max(1, Math.ceil(this._accumulator / step)));
        this._accumulator -= step;
        steps++;
      }

      this.renderer.render();
      this._syncUI();
    }

    _updateCameraShakeOnly(realDt) {
      if (this.cam.shakeAmp > 0.1) {
        const a = Math.random() * Math.PI * 2;
        this.cam.shakeX = Math.cos(a) * this.cam.shakeAmp + this.cam.shakeDirX * this.cam.shakeAmp * 0.35;
        this.cam.shakeY = Math.sin(a) * this.cam.shakeAmp + this.cam.shakeDirY * this.cam.shakeAmp * 0.35;
        this.cam.shakeAmp *= Math.pow(0.08, realDt);
      } else {
        this.cam.shakeAmp = 0; this.cam.shakeX = 0; this.cam.shakeY = 0;
      }
      this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 2.8);
    }

    _updateFixed(dt, realSliceDt) {
      this.elapsed += dt;
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.8);
      this.chromaticTimer = Math.max(0, this.chromaticTimer - dt);
      this.gravShiftFlash = Math.max(0, this.gravShiftFlash - dt * 1.9);
      this.bannerTimer = Math.max(0, this.bannerTimer - realSliceDt);

      if (this.stats.parryChainTimer > 0) {
        this.stats.parryChainTimer -= dt;
        if (this.stats.parryChainTimer <= 0) this.stats.parryChain = 0;
      }

      // Autonomous ?demo=1 AI
      if (this.demoMode && (this.mode === 'COMBAT' || this.mode === 'LAST_STAND')) {
        this.ai.update(dt);
      }

      if (this.mode === 'TITLE') {
        this.boss.haloAngle += dt * 0.45;
        this.boss.cloakPhase += dt * 2.8;
        this.boss._updateMantle(dt);
        this._updateScarf(dt);
        this._updateParticles(dt);
        this._updateCamera(dt);
        return;
      }

      if (this.mode === 'COMBAT') {
        this.combatTime += dt;
        if (this._pendingContinuityCheck) {
          const pc = this._pendingContinuityCheck;
          this.lastTransitionContinuity = {
            toPhase: pc.toPhase,
            camDx: Math.round((this.cam.x - pc.camX) * 100) / 100,
            camDy: Math.round((this.cam.y - pc.camY) * 100) / 100,
            camDZoom: Math.round((this.cam.zoom - pc.camZoom) * 1000) / 1000,
            playerDx: Math.round((this.player.x - pc.px) * 100) / 100,
            playerDy: Math.round((this.player.y - pc.py) * 100) / 100,
            bufferedConsumed: this.input.buffer.map((b) => b.action),
          };
          this._pendingContinuityCheck = null;
        }
        this._updatePlayer(dt);
        this.boss.update(dt);
        this._updateHazards(dt);
        this._updateProjectiles(dt);
        this._updateRingWaves(dt);
        if (this.phase === 2) this._updateFreeFallEnvironment(dt);
      } else if (this.mode === 'TRANSITION_1_2') {
        this._updateTransition12(realSliceDt);
        this._updateScarf(dt);
        this.boss._updateMantle(dt);
      } else if (this.mode === 'TRANSITION_2_3') {
        this._updateTransition23(realSliceDt);
        this._updateScarf(dt);
        this.boss._updateMantle(dt);
      } else if (this.mode === 'LAST_STAND') {
        this.combatTime += dt;
        this._updateLastStand(dt);
        this._updateScarf(dt);
        this.boss._updateMantle(dt);
      } else if (this.mode === 'FINAL_BLOW') {
        this._updateFinalBlow(realSliceDt);
        this._updateScarf(dt);
        this.boss._updateMantle(dt);
      } else if (this.mode === 'DEAD') {
        // Handled with unscaled wall-clock dt in _tickFrame for guaranteed < 2.0s restart!
      } else if (this.mode === 'VICTORY') {
        this._updateScarf(dt);
      }

      // Common visual updates
      this._updateFallingChunks(dt);
      this._updateParticles(dt);
      this._updateShockwaves(dt);
      this._updateAfterimages(dt);
      this._updateSlashArcs(dt);
      this._updateFloatingTags(dt);
      this._updateUltSlashes(dt);
      this._updateCamera(dt);
    }

    // ==================== SEAMLESS PHASE TRANSITIONS ====================
    beginPhaseTransition(targetPhase) {
      this.hazards.length = 0;
      this.projectiles.length = 0;
      this.ringWaves.length = 0;
      this.ultSlashes.length = 0;
      this.boss.state = 'TRANSITION';
      this.boss.pattern = null;
      this.player.state = 'IDLE';
      this.player.attackHitbox = null;
      this.player.iframeTimer = Math.max(this.player.iframeTimer, 0.5);

      const isShort = !!this.seenTransitions[targetPhase];
      this.transTarget = targetPhase;
      this.transIsShort = isShort;
      this.transTimer = 0;
      this.transDuration = targetPhase === 2
        ? (isShort ? C.TRANS_12_SHORT : C.TRANS_12_FULL)
        : (isShort ? C.TRANS_23_SHORT : C.TRANS_23_FULL);
      this.transStartP = { x: this.player.x, y: this.player.y };
      this.transStartB = { x: this.boss.x, y: this.boss.y };
      this.transStartCam = { x: this.cam.x, y: this.cam.y, zoom: this.cam.zoom, angle: this.cam.angle };
      this.transFlags = Object.create(null);

      // Queue music layer shift on the EXACT next bar boundary!
      this.audio.queuePhase(targetPhase);
      this.applyImpact('ULT', this.boss.x, this.boss.y);
      this.spawnShockwave(this.boss.x, this.boss.y, 20, 340, C.COLORS.PARRY, 0.65, 8);
      // Clear any lingering pre-transition prompt banner so titles never overlap!
      this.bannerTimer = 0;
      this.bannerTitle = '';
      this.bannerSub = '';

      // Heal reward on phase break
      this.player.hp = Math.min(C.PLAYER_MAX_HP, this.player.hp + C.PHASE_HEAL_AMOUNT);

      this.mode = targetPhase === 2 ? 'TRANSITION_1_2' : 'TRANSITION_2_3';
      this._syncUI();
    }

    _tOnce(k) {
      if (this.transFlags[k]) return false;
      this.transFlags[k] = true;
      return true;
    }

    _updateTransition12(dt) {
      this.transTimer += dt;
      const u = U.clamp(this.transTimer / this.transDuration, 0, 1);

      // Phase I -> II: Bridge keystone strike -> floor shatters -> seamless plunge into sky-shaft!
      if (u < 0.35) {
        const k = U.easeInOutCubic(u / 0.35);
        this.boss.x = U.lerp(this.transStartB.x, 40, k);
        this.boss.y = U.lerp(this.transStartB.y, C.P1_GROUND_Y - 78, k);
        this.player.x = U.lerp(this.transStartP.x, -210, k);
        this.player.y = U.lerp(this.transStartP.y, C.P1_GROUND_Y - 21, k);
        this.cam.zoom = U.lerp(this.transStartCam.zoom, 1.08, k);
        this.cam.x = U.lerp(this.transStartCam.x, -20, k);
        this.cam.y = U.lerp(this.transStartCam.y, 20, k);
      } else if (u < 0.68) {
        if (this._tOnce('shatter')) {
          this.phase = 2;
          this.boss.phase = 2;
          this.audio.sfxShatter();
          this.cam.shakeAmp = Math.max(this.cam.shakeAmp, this.reducedShake ? 4 : 20);
          this._spawnFallingBridgeChunks();
          this.spawnShockwave(40, C.P1_GROUND_Y, 30, 520, '#ffd36b', 0.85, 8);
          this.spawnDebris(0, C.P1_GROUND_Y, 45, '#768299');
          this.showBanner('제2장 · 추락하는 성좌', '무너진 석판을 딛고 추락하며 싸우세요', 2.8);
        }
        const k = U.easeInOutCubic((u - 0.35) / 0.33);
        this.fallDepth += dt * C.P2_FALL_SPEED * k;
        this.player.x = U.lerp(-210, -230, k);
        this.player.y = U.lerp(C.P1_GROUND_Y - 21, 15, k);
        this.boss.x = U.lerp(40, 210, k);
        this.boss.y = U.lerp(C.P1_GROUND_Y - 78, -55, k);
        this.cam.zoom = U.lerp(1.08, 0.86, k);
        this.cam.y = U.lerp(20, -10, k);
        this.cam.angle = U.lerp(0, -0.055, k);
        this._updateFreeFallEnvironment(dt * (0.4 + k * 0.6));
      } else {
        const k = U.easeOutCubic((u - 0.68) / 0.32);
        this.fallDepth += dt * C.P2_FALL_SPEED;
        const endCam = this._computeTargetCamera(2);
        this.cam.zoom = U.lerp(0.86, endCam.zoom, k);
        this.cam.x = U.lerp(-20, endCam.x, k);
        this.cam.y = U.lerp(-10, endCam.y, k);
        this.cam.angle = U.lerp(-0.055, endCam.angle, k);
        this._updateFreeFallEnvironment(dt);
      }

      if (u >= 1) this._finishTransitionTo(2);
    }

    _updateTransition23(dt) {
      this.transTimer += dt;
      const u = U.clamp(this.transTimer / this.transDuration, 0, 1);

      // Phase II -> III: Eclipse Clockface locks fall -> gravity smoothly bends 90 deg to RIGHT WALL!
      if (u < 0.32) {
        const k = U.easeOutCubic(u / 0.32);
        this.fallDepth += dt * C.P2_FALL_SPEED * (1 - k * 0.92);
        this.player.x = U.lerp(this.transStartP.x, -120, k);
        this.player.y = U.lerp(this.transStartP.y, -40, k);
        this.boss.x = U.lerp(this.transStartB.x, 80, k);
        this.boss.y = U.lerp(this.transStartB.y, -30, k);
        this.cam.zoom = U.lerp(this.transStartCam.zoom, 0.84, k);
        this.cam.x = U.lerp(this.transStartCam.x, 0, k);
        this.cam.y = U.lerp(this.transStartCam.y, 0, k);
      } else if (u < 0.78) {
        if (this._tOnce('lock')) {
          this.phase = 3;
          this.boss.phase = 3;
          this.gravIndex = 1; // RIGHT WALL!!
          this.audio.sfxGravityShift();
          this.gravShiftFlash = 1.0;
          this.spawnShockwave(0, 0, 24, 620, '#ffcf6b', 0.9, 8);
          this.showBanner('제3장 · 일식의 톱니', '중력이 오른벽으로 기울었습니다 · W/S 이동', 3.0);
        }
        const k = U.easeInOutCubic((u - 0.32) / 0.46);
        this.gravVisualAngle = U.lerp(0, -Math.PI / 2, k);
        // Both hero and boss literally FALL SIDEWAYS onto the massive right monolith wall!
        this.player.x = U.lerp(-120, C.P3_HALF_W - 22, k * k);
        this.player.y = U.lerp(-40, 125, k);
        this.player.angle = U.lerp(0, -Math.PI / 2, k);
        this.boss.x = U.lerp(80, C.P3_HALF_W - 76, k * k);
        this.boss.y = U.lerp(-30, -110, k);
        this.boss.angle = U.lerp(0, -Math.PI / 2, k);
        this.cam.angle = U.lerp(0, 0.085, k); // subtle readable bank toward the wall!
        this.cam.zoom = U.lerp(0.84, 0.96, k);
      } else {
        if (this._tOnce('slam')) {
          this.cam.shakeAmp = Math.max(this.cam.shakeAmp, this.reducedShake ? 3 : 16);
          this.spawnDebris(C.P3_HALF_W - 8, 125, 20, '#d7cab4');
          this.spawnDebris(C.P3_HALF_W - 12, -110, 24, '#d7cab4');
        }
        const k = U.easeOutCubic((u - 0.78) / 0.22);
        this.gravVisualAngle = -Math.PI / 2;
        const endCam = this._computeTargetCamera(3);
        this.cam.x = U.lerp(0, endCam.x, k);
        this.cam.y = U.lerp(0, endCam.y, k);
        this.cam.angle = U.lerp(0.085, endCam.angle, k);
        this.cam.zoom = U.lerp(0.96, endCam.zoom, k);
      }

      if (u >= 1) this._finishTransitionTo(3);
    }

    skipTransition() {
      const target = this.transTarget;
      if (target === 2) {
        this.phase = 2;
        this.boss.phase = 2;
        this.player.x = -230; this.player.y = 15;
        this.boss.x = 210; this.boss.y = -55;
        this.cam.x = 0; this.cam.y = -15; this.cam.zoom = 0.96; this.cam.angle = 0;
        this.fallingBridgeChunks.length = 0;
      } else if (target === 3) {
        this.phase = 3;
        this.boss.phase = 3;
        this.gravIndex = 1;
        this.gravVisualAngle = -Math.PI / 2;
        this.player.x = C.P3_HALF_W - 22; this.player.y = 125; this.player.angle = -Math.PI / 2;
        this.boss.x = C.P3_HALF_W - 76; this.boss.y = -110; this.boss.angle = -Math.PI / 2;
        this.cam.x = 0; this.cam.y = 0; this.cam.zoom = 1.0; this.cam.angle = 0.055;
      }
      this._finishTransitionTo(target);
    }

    _finishTransitionTo(targetPhase) {
      // Mark seen so future replays get the short skippable version!
      this.seenTransitions[targetPhase] = true;
      U.storeSet(targetPhase === 2 ? 'seen_p2' : 'seen_p3', true);

      this.player.vx = 0; this.player.vy = 0;
      this.player.state = 'IDLE';
      this.player.grounded = targetPhase === 3;
      this.player.jumpsLeft = 2;
      this.player.iframeTimer = Math.max(this.player.iframeTimer, 0.35);

      this.boss.vx = 0; this.boss.vy = 0;
      this.boss.state = 'IDLE';
      this.boss.stateTimer = 0.72;
      this.boss.attackCount = 0;
      this.boss.posture = 0;
      this.boss.gravShiftTimer = 9.0;

      // Record exact end-of-transition coordinates to measure 0px continuity!
      this._pendingContinuityCheck = {
        toPhase: targetPhase,
        camX: this.cam.x, camY: this.cam.y, camZoom: this.cam.zoom,
        px: this.player.x, py: this.player.y,
      };

      this.mode = 'COMBAT';
      this._syncUI();
    }

    shiftGravityTo(nextIndex) {
      this.gravIndex = nextIndex;
      this.gravShiftFlash = 0.9;
      this.stats.gravityShifts++;
      this.hazards.length = 0;
      this.projectiles.length = 0;
      this.audio.sfxGravityShift();
      this.applyImpact('HEAVY', 0, 0);
      this.spawnShockwave(0, 0, 30, 520, '#ffcf6b', 0.6, 6);
      const label = C.GRAVITIES[nextIndex].label;
      const kr = label === 'RIGHT' ? '오른벽 중력' : label === 'LEFT' ? '왼벽 중력' : label === 'UP' ? '천장 중력' : '바닥 중력';
      this.spawnFloatingTag(0, -40, `${kr} 전환!`, '#fff0be', 1.35);
      // Slight air pop so transition feels exhilarating!
      this.player.grounded = false;
      this.player.jumpsLeft = 2;
      this.player.vx *= 0.25; this.player.vy *= 0.25;
      this.boss.vx *= 0.2; this.boss.vy *= 0.2;
    }

    // ==================== LAST STAND & FINAL BLOW ====================
    beginLastStand() {
      this.hazards.length = 0;
      this.projectiles.length = 0;
      this.ringWaves.length = 0;
      this.mode = 'LAST_STAND';
      this.lastStandTimer = 0;
      this.boss.state = 'LAST_STAND';
      this.boss.vx = 0; this.boss.vy = 0;
      this.audio.sfxStaggerBreak();
      this.applyImpact('ULT', this.boss.x, this.boss.y);
      this.spawnFloatingTag(0, -135, '일식 봉인 붕괴! 마지막 일격!', '#fff1c9', 1.38);
      this.showBanner('마지막 일격', '[J / 클릭 / R] 심판을 내리세요', 3.2);
      this.player.iframeTimer = 10;
    }

    _updateLastStand(dt) {
      this.lastStandTimer += dt;
      // Gently suspend boss in center eclipse core
      this.boss.x = U.damp(this.boss.x, 0, 3.5, dt);
      this.boss.y = U.damp(this.boss.y, -10, 3.5, dt);
      this.boss.angle = U.angleLerp(this.boss.angle, 0, 1 - Math.exp(-3 * dt));
      this.boss.haloAngle += dt * 0.22;

      this._updatePlayerMovementOnly(dt);
      const act = this.input.consumeAny(['ATTACK', 'PARRY', 'ULT']);
      if (act || this.lastStandTimer > 5.0) {
        this.beginFinalBlow();
      }
    }

    beginFinalBlow() {
      this.mode = 'FINAL_BLOW';
      this.finalBlowTimer = 0;
      this.finalRiftProgress = 0;
      this.player.state = 'FINAL';
      this.player.iframeTimer = 10;
      this.boss.state = 'DEAD';
      this.boss.hp = 0;
      this.boss.displayHp = 0;
      this.input.clearBuffer();
      this.startFinalP = { x: this.player.x, y: this.player.y };
      this.audio.sfxFinalBlow();
      this.applyImpact('FINAL', this.boss.x, this.boss.y);
      this.showBanner('일식 양단', 'SOLVEX 격파', 2.4);
    }

    _updateFinalBlow(dt) {
      this.finalBlowTimer += dt;
      const t = this.finalBlowTimer;

      // Dash through the boss leaving 14 radiant ivory-gold afterimages!
      if (t < 0.36) {
        const k = U.easeOutExpo(t / 0.36);
        this.player.x = U.lerp(this.startFinalP.x, 220, k);
        this.player.y = U.lerp(this.startFinalP.y, -25, k);
        this.player.facing = 1;
        this.player.angle = 0;
        if (Math.random() < 0.85) {
          this.spawnAfterimage(this.player.x, this.player.y, 1, 0, '#fff4cf', false);
        }
        this.finalRiftProgress = k;
        this.cam.zoom = U.lerp(this.cam.zoom, 1.16, 0.14);
        this.cam.angle = U.lerp(this.cam.angle, -0.06, 0.14);
      } else if (t < 1.1) {
        if (!this._finalBurstDone) {
          this._finalBurstDone = true;
          this.spawnShockwave(0, -10, 20, 920, '#fff4cf', 1.1, 12);
          this.spawnShockwave(0, -10, 10, 640, '#ffd36b', 0.85, 8);
          this.spawnDebris(0, -10, 85, '#ffd978');
          this.spawnDebris(0, -10, 55, '#fff5dc');
          this.spawnSlashArc(0, -10, -0.34, 620, '#fff7dc', 0.85, 16);
        }
        this.finalRiftProgress = Math.max(0, 1 - (t - 0.36) / 0.74);
        this.cam.zoom = U.damp(this.cam.zoom, 0.94, 2.5, dt);
        this.cam.angle = U.damp(this.cam.angle, 0, 2.5, dt);
      } else if (t >= 2.2) {
        this._finalBurstDone = false;
        this.mode = 'VICTORY';
        this.cam.zoom = 0.92;
        this.cam.angle = 0;
        this._syncUI();
      }
    }

    // ==================== PLAYER CONTROLLER ====================
    _updatePlayer(dt) {
      const p = this.player;
      p.displayHp = U.damp(p.displayHp, p.hp, 8, dt);
      p.hurtFlash = Math.max(0, p.hurtFlash - dt * 5);
      p.iframeTimer = Math.max(0, p.iframeTimer - dt);
      if (p.iframeTimer <= 0) p.iframeReason = '';
      p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
      p.parryLockout = Math.max(0, p.parryLockout - dt);
      p.parryActiveTimer = Math.max(0, p.parryActiveTimer - dt);
      p.parryJustTimer = Math.max(0, p.parryJustTimer - dt);
      p.comboWindow = Math.max(0, p.comboWindow - dt);
      p.counterReadyTimer = Math.max(0, p.counterReadyTimer - dt);
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

      if (this.input.has('JUMP')) p.jumpBufferTimer = C.PLAYER_JUMP_BUFFER_MS / 1000;

      // Consume buffered actions according to state cancellability (Sekiro-grade snappy cancel!)
      const canCancelIntoDefense = p.state === 'IDLE' || (p.state === 'ATTACK' && p.stateTimer < 0.25);
      const canStartUlt = p.resolve >= C.PLAYER_MAX_RESOLVE && p.state !== 'ULT' && p.state !== 'HURT';

      if (canStartUlt && this.input.consume('ULT')) {
        this._startUltimate();
        return;
      }

      if (canCancelIntoDefense) {
        if (p.parryLockout <= 0 && this.input.consume('PARRY')) {
          this._startParry();
        } else if (p.dodgeCooldown <= 0 && this.input.consume('DODGE')) {
          this._startDodge();
        }
      }

      if ((p.state === 'IDLE' || (p.state === 'ATTACK' && p.stateTimer < 0.10 && p.comboStep < 3)) && this.input.consume('ATTACK')) {
        this._startAttack();
      }

      // Update active state machine
      if (p.state === 'ULT') {
        this._updateUltimate(dt);
        this._updateScarf(dt);
        return;
      }

      if (p.state === 'PARRY') {
        p.stateTimer -= dt;
        // Brief check against active parryable hazards/projectiles!
        this._checkParryContacts();
        if (p.stateTimer <= 0) {
          if (!p.parryDidDeflect) {
            p.parryLockout = C.PARRY_SPAM_LOCKOUT;
          }
          p.state = 'IDLE';
        }
      } else if (p.state === 'DODGE') {
        p.stateTimer -= dt;
        if (Math.random() < 0.72) {
          this.spawnAfterimage(p.x, p.y, p.facing, p.angle, C.COLORS.HERO_IFRAME, false);
        }
        if (p.stateTimer <= 0) {
          p.state = 'IDLE';
          p.vx *= 0.45;
          p.vy *= 0.45;
        }
      } else if (p.state === 'ATTACK') {
        p.stateTimer -= dt;
        this._checkPlayerAttackHit();
        if (p.stateTimer <= 0) {
          p.state = 'IDLE';
          p.attackHitbox = null;
        }
      } else if (p.state === 'HURT') {
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) p.state = 'IDLE';
      }

      this._updatePlayerMovementOnly(dt);
      this._updateScarf(dt);
    }

    _updatePlayerMovementOnly(dt) {
      const p = this.player;
      const axis = this.input.getMoveAxis();

      if (this.phase === 1 || this.mode === 'LAST_STAND' && this.phase === 1) {
        p.angle = U.angleLerp(p.angle, 0, 1 - Math.exp(-14 * dt));
        if (p.state === 'IDLE' || p.state === 'PARRY') {
          const speed = p.state === 'PARRY' ? 95 : C.PLAYER_SPEED_GROUND;
          p.vx = U.damp(p.vx, axis.x * speed, 18, dt);
          if (axis.x !== 0 && p.state === 'IDLE') p.facing = axis.x > 0 ? 1 : -1;
        } else if (p.state === 'DODGE') {
          p.vx = p.dodgeDirX * C.DODGE_SPEED;
          p.vy = 0;
        } else if (p.state === 'ATTACK') {
          p.vx *= Math.pow(0.08, dt);
        } else if (p.state === 'HURT') {
          p.vx *= Math.pow(0.18, dt);
        }

        // Coyote & Jump buffer
        if (p.grounded) p.coyoteTimer = C.PLAYER_COYOTE_MS / 1000;
        else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

        if ((p.jumpBufferTimer > 0 || axis.y < -0.5 && p.grounded) && (p.coyoteTimer > 0 || p.jumpsLeft > 0) && p.state !== 'HURT') {
          if (p.coyoteTimer > 0 || p.jumpsLeft > 0) {
            this.input.consume('JUMP');
            p.jumpBufferTimer = 0;
            p.vy = -C.PLAYER_JUMP_VEL * (p.coyoteTimer > 0 ? 1.0 : 0.90);
            if (p.coyoteTimer <= 0) p.jumpsLeft = Math.max(0, p.jumpsLeft - 1);
            else { p.coyoteTimer = 0; p.jumpsLeft = 1; }
            p.grounded = false;
            this.audio.sfxJump(false);
            this.spawnDebris(p.x, p.y + 21, 5, '#b8c4d8');
          }
        }

        p.vy += C.PLAYER_GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.x = U.clamp(p.x, C.P1_MIN_X + 24, C.P1_MAX_X - 24);
        const floorY = C.P1_GROUND_Y - 21;
        if (p.y >= floorY) {
          p.y = floorY;
          p.vy = 0;
          p.grounded = true;
          p.jumpsLeft = 2;
        }
        p.runCycle += Math.abs(p.vx) * dt * 0.04;
      } else if (this.phase === 2) {
        // Free-fall 8-way aerial combat!
        p.angle = U.angleLerp(p.angle, U.clamp(p.vx * 0.00055, -0.35, 0.35), 1 - Math.exp(-10 * dt));
        p.grounded = false;
        if (p.state === 'DODGE') {
          p.vx = p.dodgeDirX * C.P2_DASH_SPEED;
          p.vy = p.dodgeDirY * C.P2_DASH_SPEED;
        } else if (p.state !== 'HURT') {
          p.vx = U.damp(p.vx, axis.x * C.P2_MOVE_SPEED, C.P2_DRAG, dt);
          p.vy = U.damp(p.vy, axis.y * C.P2_MOVE_SPEED + 22, C.P2_DRAG, dt);
          if (axis.x !== 0 && p.state === 'IDLE') p.facing = axis.x > 0 ? 1 : -1;
          else if (p.state === 'IDLE') p.facing = this.boss.x >= p.x ? 1 : -1;
          if (this.input.consume('JUMP')) {
            p.vy = -440;
            this.audio.sfxJump(true);
            this.spawnShockwave(p.x, p.y + 18, 6, 46, '#f2b86d', 0.25, 2.5);
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.x = U.clamp(p.x, C.P2_MIN_X + 20, C.P2_MAX_X - 20);
        p.y = U.clamp(p.y, C.P2_MIN_Y + 20, C.P2_MAX_Y - 20);
        p.runCycle += dt * 7;

        // Kick/bounce off rising monolith slabs!
        for (let i = 0; i < this.slabs.length; i++) {
          const s = this.slabs[i];
          if (s.bounceCd > 0) continue;
          if (p.vy > -180 && Math.abs(p.x - s.x) < s.w * 0.52 && Math.abs((p.y + 20) - (s.y - s.h * 0.5)) < 20) {
            p.vy = -510;
            p.dodgeCooldown = Math.min(p.dodgeCooldown, 0.08);
            s.bounceCd = 0.45;
            this.stats.slabBounces++;
            this.audio.sfxJump(true);
            this.spawnDebris(p.x, s.y - s.h * 0.5, 8, '#f2b86d');
          }
        }
        // Brass updraft rings boost player & grant Resolve!
        for (let i = 0; i < this.windRings.length; i++) {
          const r = this.windRings[i];
          if (!r.used && U.dist(p.x, p.y, r.x, r.y) < r.r + 16) {
            r.used = true;
            p.vy -= 260;
            p.resolve = Math.min(C.PLAYER_MAX_RESOLVE, p.resolve + 10);
            this.spawnShockwave(r.x, r.y, 20, 110, '#ffe1a1', 0.35, 3);
            this.audio.sfxDodge(true);
          }
        }
      } else if (this.phase === 3) {
        // TILTED-GRAVITY 4-WALL SANCTUARY!
        const grav = C.GRAVITIES[this.gravIndex];
        p.angle = U.angleLerp(p.angle, grav.angle, 1 - Math.exp(-12 * dt));
        const tx = Math.cos(grav.angle), ty = Math.sin(grav.angle);
        const ux = grav.ux, uy = grav.uy;

        // Intuitive screen-aligned tangent input!
        let tangentInput = 0;
        let awayInput = false;
        if (this.gravIndex === 0) { tangentInput = axis.x; awayInput = axis.y < -0.5; }
        else if (this.gravIndex === 2) { tangentInput = -axis.x; awayInput = axis.y > 0.5; }
        else if (this.gravIndex === 1) { tangentInput = -axis.y; awayInput = axis.x < -0.5; } // RIGHT wall: W=up(-y), S=down(+y), A=jump left!
        else if (this.gravIndex === 3) { tangentInput = axis.y; awayInput = axis.x > 0.5; }  // LEFT wall: W=up(-y), S=down(+y), D=jump right!

        if (p.state === 'DODGE') {
          p.vx = p.dodgeDirX * C.DODGE_SPEED;
          p.vy = p.dodgeDirY * C.DODGE_SPEED;
        } else {
          const vNorm = p.vx * grav.gx + p.vy * grav.gy;
          const speed = p.state === 'PARRY' ? 95 : p.state === 'ATTACK' ? 80 : C.PLAYER_SPEED_GROUND + 20;
          let targetVt = tangentInput * speed;
          if (p.state === 'HURT') targetVt = (p.vx * tx + p.vy * ty) * 0.92;
          const curVt = p.vx * tx + p.vy * ty;
          const newVt = U.damp(curVt, targetVt, 16, dt);
          if (tangentInput !== 0 && p.state === 'IDLE') p.facing = tangentInput > 0 ? 1 : -1;

          let newVn = vNorm;
          if (p.grounded) p.coyoteTimer = C.PLAYER_COYOTE_MS / 1000;
          else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

          if ((p.jumpBufferTimer > 0 || (awayInput && p.grounded)) && (p.coyoteTimer > 0 || p.jumpsLeft > 0) && p.state !== 'HURT') {
            this.input.consume('JUMP');
            p.jumpBufferTimer = 0;
            newVn = -C.PLAYER_JUMP_VEL * (p.coyoteTimer > 0 ? 1.0 : 0.88);
            if (p.coyoteTimer <= 0) p.jumpsLeft = Math.max(0, p.jumpsLeft - 1);
            else { p.coyoteTimer = 0; p.jumpsLeft = 1; }
            p.grounded = false;
            this.audio.sfxJump(false);
          }

          if (this.mode !== 'LAST_STAND') {
            newVn += C.PLAYER_GRAVITY * 0.92 * dt;
          } else {
            newVn *= Math.pow(0.25, dt);
          }

          p.vx = tx * newVt + grav.gx * newVn;
          p.vy = ty * newVt + grav.gy * newVn;
          p.runCycle += Math.abs(newVt) * dt * 0.04;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const minX = -C.P3_HALF_W + 22, maxX = C.P3_HALF_W - 22;
        const minY = -C.P3_HALF_H + 22, maxY = C.P3_HALF_H - 22;
        p.grounded = false;
        if (p.x <= minX) { p.x = minX; if (p.vx < 0) p.vx = 0; if (grav.gx === -1) { p.grounded = true; p.jumpsLeft = 2; } }
        if (p.x >= maxX) { p.x = maxX; if (p.vx > 0) p.vx = 0; if (grav.gx ===  1) { p.grounded = true; p.jumpsLeft = 2; } }
        if (p.y <= minY) { p.y = minY; if (p.vy < 0) p.vy = 0; if (grav.gy === -1) { p.grounded = true; p.jumpsLeft = 2; } }
        if (p.y >= maxY) { p.y = maxY; if (p.vy > 0) p.vy = 0; if (grav.gy ===  1) { p.grounded = true; p.jumpsLeft = 2; } }
      }
    }

    _startAttack() {
      const p = this.player;
      const isCounter = p.counterReadyTimer > 0;
      p.counterReadyTimer = 0;
      p.comboStep = p.comboWindow > 0 ? ((p.comboStep % 3) + 1) : 1;
      if (isCounter) p.comboStep = 3;
      p.comboWindow = 0.62;
      p.state = 'ATTACK';
      p.attackDidHit = false;
      p.stateTimer = p.comboStep === 3 ? 0.28 : 0.21;

      // Auto-orient toward boss on close engagement
      const tx = Math.cos(p.angle), ty = Math.sin(p.angle);
      const rel = (this.boss.x - p.x) * tx + (this.boss.y - p.y) * ty;
      if (Math.abs(rel) > 6 && this.phase !== 2) p.facing = rel >= 0 ? 1 : -1;
      else if (this.phase === 2) p.facing = this.boss.x >= p.x ? 1 : -1;

      const reach = isCounter ? 128 : p.comboStep === 3 ? 112 : 92;
      const hSize = p.comboStep === 3 ? 96 : 78;
      // Forward lunge!
      const lunge = isCounter ? 520 : p.comboStep === 3 ? 320 : 185;
      if (this.phase === 2) {
        const ang = Math.atan2(this.boss.y - p.y, this.boss.x - p.x);
        p.vx += Math.cos(ang) * lunge * 0.72;
        p.vy += Math.sin(ang) * lunge * 0.72;
        p.attackHitbox = { x: p.x + Math.cos(ang) * 58, y: p.y + Math.sin(ang) * 58, w: reach, h: hSize };
        this.spawnSlashArc(p.x + Math.cos(ang) * 35, p.y + Math.sin(ang) * 35, ang, reach * 0.9, isCounter ? '#fff1b8' : '#e6f5f2', 0.20, p.comboStep === 3 ? 8 : 5);
      } else {
        p.vx += tx * p.facing * lunge * 0.65;
        p.vy += ty * p.facing * lunge * 0.65;
        const hx = p.x + tx * p.facing * 58;
        const hy = p.y + ty * p.facing * 58;
        p.attackHitbox = { x: hx, y: hy, w: this.phase === 3 && Math.abs(ty) > 0.5 ? hSize : reach, h: this.phase === 3 && Math.abs(ty) > 0.5 ? reach : hSize };
        const slashAng = p.angle + (p.facing > 0 ? 0 : Math.PI) + (p.comboStep === 2 ? -0.45 : p.comboStep === 1 ? 0.25 : 0);
        this.spawnSlashArc(p.x + tx * p.facing * 32, p.y + ty * p.facing * 32, slashAng, reach * 0.95, isCounter ? '#ffe082' : p.comboStep === 3 ? '#fff5dc' : '#dceff0', 0.20, p.comboStep === 3 ? 9 : 5);
      }
      p._attackIsCounter = isCounter;
      this.audio.sfxSlash(p.comboStep);
    }

    _checkPlayerAttackHit() {
      const p = this.player;
      if (p.attackDidHit || !p.attackHitbox) return;
      const hb = p.attackHitbox;
      const bh = this.boss.getHurtbox();
      if (U.boxesOverlap(hb.x, hb.y, hb.w, hb.h, bh.x, bh.y, bh.w, bh.h)) {
        p.attackDidHit = true;
        this.stats.hitsLanded++;
        const isCounter = p._attackIsCounter;
        const isHeavy = p.comboStep === 3 || isCounter;
        const staggerBonus = this.boss.state === 'STAGGER' ? 1.45 : 1.0;
        const baseDmg = isCounter ? 78 : p.comboStep === 3 ? 42 : p.comboStep === 2 ? 26 : 20;
        const dmg = Math.round(baseDmg * staggerBonus);
        const posture = isCounter ? 18 : p.comboStep === 3 ? 9 : 4.5;
        this.boss.takeDamage(dmg, posture, isHeavy);
        p.resolve = Math.min(C.PLAYER_MAX_RESOLVE, p.resolve + (isCounter ? 6 : isHeavy ? 4 : 2));

        const mx = (hb.x + bh.x) * 0.5, my = (hb.y + bh.y) * 0.5;
        this.applyImpact(isHeavy ? 'HEAVY' : 'LIGHT', mx, my);
        this.audio.sfxHit(isHeavy);
        this.spawnSparks(mx, my, isHeavy ? 14 : 6, isCounter ? '#ffd36b' : '#ffffff', isHeavy ? 420 : 240);
        if (isCounter) this.spawnFloatingTag(mx, my - 42, '반격 일섬!', '#ffd36b', 1.2);
      }
    }

    _startParry() {
      const p = this.player;
      p.state = 'PARRY';
      p.stateTimer = C.PARRY_WINDOW + C.PARRY_RECOVERY * 0.55;
      p.parryActiveTimer = C.PARRY_WINDOW;
      p.parryJustTimer = C.PARRY_JUST_WINDOW;
      p.parryDidDeflect = false;
      p.attackHitbox = null;
      this.spawnShockwave(p.x + Math.cos(p.angle) * p.facing * 24, p.y + Math.sin(p.angle) * p.facing * 24, 6, 44, '#ffd36b', 0.16, 2.5);
    }

    _checkParryContacts() {
      const p = this.player;
      if (p.parryActiveTimer <= 0) return;

      // 1. Check parryable active OR imminent (< 0.14s) hazards for ultra-responsive feel!
      for (let i = 0; i < this.hazards.length; i++) {
        const h = this.hazards[i];
        if (!h.parryable || h.parried) continue;
        const imminent = h.time < h.telegraph && (h.telegraph - h.time) <= 0.13;
        const active = h.time >= h.telegraph && h.time <= h.telegraph + h.active;
        if (!imminent && !active) continue;
        if (U.shapeHitsBox(h.shape, p.x, p.y, C.PLAYER_HURT_W + 46, C.PLAYER_HURT_H + 46, 1.08)) {
          h.parried = true;
          h.done = true;
          this._onParrySuccess(p.x + Math.cos(p.angle) * p.facing * 22, p.y, !!h.heavyParry);
          return;
        }
      }

      // 2. Check parryable projectiles (deflects them right back at the boss!)
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        if (!pr.parryable || pr.reflected) continue;
        if (U.dist(p.x, p.y, pr.x, pr.y) < pr.r + 56) {
          pr.reflected = true;
          pr.life = 1.8;
          const ang = Math.atan2(this.boss.y - pr.y, this.boss.x - pr.x);
          const spd = Math.max(680, Math.hypot(pr.vx, pr.vy) * 1.45);
          pr.vx = Math.cos(ang) * spd;
          pr.vy = Math.sin(ang) * spd;
          this._onParrySuccess(pr.x, pr.y, false);
          return;
        }
      }
    }

    // THE PEAK FEEL MOMENT: PARRY CLANG!
    _onParrySuccess(hitX, hitY, isHeavy) {
      const p = this.player;
      const isJust = p.parryJustTimer > 0;
      p.parryDidDeflect = true;
      p.parryActiveTimer = 0;
      p.parryLockout = 0; // Instant chain-parry ready!
      p.dodgeCooldown = 0;
      p.state = 'IDLE';
      p.iframeTimer = Math.max(p.iframeTimer, C.PARRY_SUCCESS_GRACE);
      p.iframeReason = 'PARRY';
      p.counterReadyTimer = C.PARRY_COUNTER_WINDOW;
      p.resolve = Math.min(C.PLAYER_MAX_RESOLVE, p.resolve + (isJust ? 16 : 13));

      this.stats.parries++;
      if (isJust) this.stats.justParries++;
      this.stats.parryChain++;
      this.stats.parryChainTimer = 2.6;
      if (this.stats.parryChain > this.stats.maxParryChain) this.stats.maxParryChain = this.stats.parryChain;

      this.applyImpact('PARRY', hitX, hitY);
      this.audio.sfxParry(this.stats.parryChain, isJust);

      // Iconic golden starburst + concentric brass shock-rings!
      this.spawnSparks(hitX, hitY, 34, '#fff7d6', 620);
      this.spawnSparks(hitX, hitY, 18, '#ffd36b', 420);
      this.spawnShockwave(hitX, hitY, 10, 260, '#fff4cf', 0.42, 6);
      this.spawnShockwave(hitX, hitY, 18, 170, '#ffd36b', 0.28, 3.5);
      this.spawnSlashArc(hitX, hitY, -0.35, 160, '#ffffff', 0.14, 10);
      this.spawnSlashArc(hitX, hitY, Math.PI * 0.5 - 0.35, 130, '#ffd36b', 0.14, 6);

      const label = this.stats.parryChain >= 3 ? `완벽 패링 ×${this.stats.parryChain}!` : isJust ? 'JUST 패링!' : '패링!';
      this.spawnFloatingTag(hitX, hitY - 58, label, '#fff1b8', this.stats.parryChain >= 2 ? 1.45 : 1.28);

      this.boss.onParried(hitX, hitY, isHeavy || this.stats.parryChain >= 3);
    }

    _startDodge() {
      const p = this.player;
      const axis = this.input.getMoveAxis();
      p.state = 'DODGE';
      p.stateTimer = C.DODGE_DURATION;
      p.dodgeCooldown = C.DODGE_COOLDOWN;
      p.iframeTimer = Math.max(p.iframeTimer, C.DODGE_IFRAMES);
      p.iframeReason = 'DODGE';
      p.dodgeGrazed = false;
      p.attackHitbox = null;

      if (this.phase === 2) {
        let dx = axis.x, dy = axis.y;
        if (dx === 0 && dy === 0) { dx = p.facing; dy = 0; }
        const d = Math.hypot(dx, dy) || 1;
        p.dodgeDirX = dx / d;
        p.dodgeDirY = dy / d;
      } else if (this.phase === 3) {
        const grav = C.GRAVITIES[this.gravIndex];
        const tx = Math.cos(grav.angle), ty = Math.sin(grav.angle);
        let tIn = 0;
        if (this.gravIndex === 0) tIn = axis.x;
        else if (this.gravIndex === 2) tIn = -axis.x;
        else if (this.gravIndex === 1) tIn = -axis.y;
        else if (this.gravIndex === 3) tIn = axis.y;
        const dir = tIn !== 0 ? tIn : p.facing;
        p.dodgeDirX = tx * dir;
        p.dodgeDirY = ty * dir;
      } else {
        p.dodgeDirX = axis.x !== 0 ? axis.x : p.facing;
        p.dodgeDirY = 0;
      }
      this.audio.sfxDodge(false);
    }

    _startUltimate() {
      const p = this.player;
      p.resolve = 0;
      p.state = 'ULT';
      p.ultTimer = 0;
      p.ultHitsDone = 0;
      p.iframeTimer = 1.15;
      p.iframeReason = 'ULT';
      this.stats.ultimates++;
      this.audio.sfxUltimate();
      this.applyImpact('ULT', p.x, p.y);
      this.spawnShockwave(p.x, p.y, 16, 310, '#ffd978', 0.52, 7);
      this.spawnFloatingTag(p.x, p.y - 72, '월식 일섬!', '#fff4cf', 1.48);
    }

    _updateUltimate(dt) {
      const p = this.player;
      p.ultTimer += dt;
      const t = p.ultTimer;
      // Seamless dash straight across boss + 5 rapid echo cuts!
      if (t < 0.24) {
        const k = U.easeOutExpo(t / 0.24);
        p.x = U.lerp(p.x, this.boss.x, k * 0.45);
        p.y = U.lerp(p.y, this.boss.y, k * 0.45);
        this.spawnAfterimage(p.x, p.y, p.facing, p.angle, '#ffd978', false);
      } else {
        const hitTimes = [0.24, 0.34, 0.44, 0.54, 0.66];
        while (p.ultHitsDone < hitTimes.length && t >= hitTimes[p.ultHitsDone]) {
          const i = p.ultHitsDone++;
          const ang = -0.5 + i * 0.68;
          this.ultSlashes.push({
            x: this.boss.x + U.rand(-30, 30),
            y: this.boss.y + U.rand(-30, 30),
            angle: ang,
            len: 460 + i * 40,
            life: 0.48,
            maxLife: 0.48,
          });
          const dmg = i === 4 ? 122 : 42;
          this.boss.takeDamage(dmg, i === 4 ? 22 : 6, i === 4);
          this.spawnSparks(this.boss.x, this.boss.y, i === 4 ? 28 : 10, '#fff4cf', 480);
          if (i === 4) {
            this.applyImpact('HEAVY', this.boss.x, this.boss.y);
            this.spawnShockwave(this.boss.x, this.boss.y, 20, 320, '#ffd36b', 0.45, 7);
          }
          if (this.mode !== 'COMBAT') return; // Transition triggered mid-ult seamlessly!
        }
        if (t > 0.88) {
          p.state = 'IDLE';
        }
      }
    }

    _damagePlayer(dmg, srcX, srcY, label) {
      const p = this.player;
      // Perfect dodge detection during i-frames!
      if (p.iframeTimer > 0) {
        if (p.state === 'DODGE' && !p.dodgeGrazed) {
          p.dodgeGrazed = true;
          this.stats.perfectDodges++;
          p.dodgeCooldown = 0; // Reward perfect dodge with instant chain-dodge!
          p.resolve = Math.min(C.PLAYER_MAX_RESOLVE, p.resolve + 12);
          this.slowMoScale = 0.42;
          this.slowMoTimer = Math.max(this.slowMoTimer, 0.13);
          this.audio.sfxDodge(true);
          this.spawnSparks(p.x, p.y, 12, '#8df4ff', 300);
          this.spawnFloatingTag(p.x, p.y - 52, '완벽 회피!', '#8df4ff', 1.15);
        }
        return false;
      }
      if (this.mode !== 'COMBAT') return false;

      p.hp = Math.max(0, p.hp - dmg);
      p.hurtFlash = 1.0;
      p.iframeTimer = 0.72;
      p.iframeReason = 'HURT';
      p.state = 'HURT';
      p.stateTimer = 0.24;
      p.attackHitbox = null;
      this.stats.damageTaken += dmg;
      this.stats.parryChain = 0;

      const push = p.x >= srcX ? 1 : -1;
      if (this.phase === 1) { p.vx = push * 320; p.vy = -190; }
      else if (this.phase === 2) {
        const ang = Math.atan2(p.y - srcY, p.x - srcX);
        p.vx += Math.cos(ang) * 340; p.vy += Math.sin(ang) * 340;
      }

      this.applyImpact('HURT', p.x, p.y);
      this.audio.sfxPlayerHurt();
      this.spawnSparks(p.x, p.y, 16, '#ff3b5e', 340);

      if (p.hp <= 0) {
        this.mode = 'DEAD';
        this.deathTimer = C.DEATH_RESTART_DELAY;
        this.showBanner('쓰러졌습니다', '잠시 후 즉시 재도전합니다...', C.DEATH_RESTART_DELAY);
        this.audio.sfxShatter();
        this._syncUI();
      }
      return true;
    }

    // ==================== HAZARDS / PROJECTILES / RINGS ====================
    addHazard(h) {
      this.hazards.push(Object.assign({
        time: 0,
        telegraph: 0.6,
        active: 0.16,
        parryable: true,
        damage: 16,
        hitPlayer: false,
        parried: false,
        done: false,
        heavyParry: false,
        label: '',
      }, h));
    }

    addProjectile(pr) {
      this.projectiles.push(Object.assign({
        life: 2.0,
        parryable: true,
        reflected: false,
        damage: 14,
        hitPlayer: false,
        kind: 'BELL',
      }, pr));
    }

    addRingWave(x, y, startR, maxR, duration, thickness, gapAngle, gapHalf, parryable, damage) {
      this.ringWaves.push({
        x, y, r: startR, startR, maxR, time: 0, duration, thickness, gapAngle, gapHalf, parryable, damage, hitPlayer: false,
      });
    }

    _updateHazards(dt) {
      const p = this.player;
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        if (this.mode !== 'COMBAT') break;
        const h = this.hazards[i];
        if (!h) continue;
        h.time += dt;
        if (h.done) { this.hazards.splice(i, 1); continue; }
        if (h.time >= h.telegraph && h.time <= h.telegraph + h.active) {
          if (!h.hitPlayer && !h.parried) {
            if (U.shapeHitsBox(h.shape, p.x, p.y, C.PLAYER_HURT_W, C.PLAYER_HURT_H, 0.90)) {
              const hx = h.shape.x !== undefined ? h.shape.x : h.shape.x1;
              const hy = h.shape.y !== undefined ? h.shape.y : h.shape.y1;
              if (this._damagePlayer(h.damage, hx, hy, h.label)) h.hitPlayer = true;
            }
          }
        }
        if (h.time > h.telegraph + h.active + 0.18) {
          this.hazards.splice(i, 1);
        }
      }
    }

    _updateProjectiles(dt) {
      const p = this.player;
      const bh = this.boss.getHurtbox();
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if (this.mode !== 'COMBAT') break;
        const pr = this.projectiles[i];
        if (!pr) continue;
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (pr.reflected) {
          if (U.circleIntersectsRect(pr.x, pr.y, pr.r + 12, bh.x, bh.y, bh.w, bh.h)) {
            this.boss.takeDamage(95, 24, true);
            this.applyImpact('HEAVY', pr.x, pr.y);
            this.audio.sfxHit(true);
            this.spawnSparks(pr.x, pr.y, 18, '#ffd36b', 420);
            if (this.mode !== 'COMBAT') break;
            this.projectiles.splice(i, 1);
            continue;
          }
        } else if (!pr.hitPlayer) {
          if (U.circleIntersectsRect(pr.x, pr.y, pr.r * 0.88, p.x, p.y, C.PLAYER_HURT_W, C.PLAYER_HURT_H)) {
            if (this._damagePlayer(pr.damage, pr.x, pr.y, '투사체')) {
              pr.hitPlayer = true;
              if (this.mode !== 'COMBAT') break;
              this.projectiles.splice(i, 1);
              continue;
            }
          }
        }
        if (pr.life <= 0 || Math.abs(pr.x) > 760 || Math.abs(pr.y) > 520) {
          this.projectiles.splice(i, 1);
        }
      }
    }

    _updateRingWaves(dt) {
      const p = this.player;
      for (let i = this.ringWaves.length - 1; i >= 0; i--) {
        if (this.mode !== 'COMBAT') break;
        const rw = this.ringWaves[i];
        if (!rw) continue;
        rw.time += dt;
        const k = U.clamp(rw.time / rw.duration, 0, 1);
        rw.r = U.lerp(rw.startR, rw.maxR, k);
        if (!rw.hitPlayer && rw.time > 0.14) {
          const shape = { type: 'ring', x: rw.x, y: rw.y, r: rw.r, thickness: rw.thickness, gapAngle: rw.gapAngle, gapHalf: rw.gapHalf };
          if (U.shapeHitsBox(shape, p.x, p.y, C.PLAYER_HURT_W, C.PLAYER_HURT_H, 0.88)) {
            if (this._damagePlayer(rw.damage, rw.x, rw.y, '공명환')) rw.hitPlayer = true;
          }
        }
        if (k >= 1) this.ringWaves.splice(i, 1);
      }
    }

    _updateFreeFallEnvironment(dt) {
      this.fallDepth += this.fallSpeed * dt;
      for (let i = 0; i < this.slabs.length; i++) {
        const s = this.slabs[i];
        s.y -= s.speed * dt;
        s.bounceCd = Math.max(0, s.bounceCd - dt);
        if (s.y < -420) {
          s.y = 420 + U.rand(0, 80);
          s.x = U.rand(-380, 380);
          s.w = U.rand(120, 195);
        }
      }
      for (let i = 0; i < this.windRings.length; i++) {
        const r = this.windRings[i];
        r.y -= r.speed * dt;
        if (r.y < -400) {
          r.y = 400 + U.rand(0, 120);
          r.x = U.rand(-320, 320);
          r.used = false;
        }
      }
    }

    _spawnFallingBridgeChunks() {
      this.fallingBridgeChunks.length = 0;
      for (let i = 0; i < 16; i++) {
        this.fallingBridgeChunks.push({
          x: -500 + i * 66 + U.rand(-12, 12),
          y: C.P1_GROUND_Y + U.rand(0, 28),
          w: U.rand(48, 86),
          h: U.rand(26, 48),
          vx: U.rand(-160, 160),
          vy: U.rand(-240, 120),
          ang: U.rand(-0.2, 0.2),
          vAng: U.rand(-3.2, 3.2),
          life: 2.6,
        });
      }
    }

    _updateFallingChunks(dt) {
      for (let i = this.fallingBridgeChunks.length - 1; i >= 0; i--) {
        const c = this.fallingBridgeChunks[i];
        c.life -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 420 * dt;
        c.ang += c.vAng * dt;
        if (c.life <= 0) this.fallingBridgeChunks.splice(i, 1);
      }
    }

    _updateScarf(dt) {
      const p = this.player;
      const sc = p.scarf;
      const cos = Math.cos(p.angle), sin = Math.sin(p.angle);
      const ax = p.x + (-sin) * (-10) + cos * (-p.facing * 6);
      const ay = p.y + (cos) * (-10) + sin * (-p.facing * 6);
      sc[0].x = ax; sc[0].y = ay;
      const gx = this.phase === 3 ? C.GRAVITIES[this.gravIndex].gx * 160 : 0;
      const gy = this.phase === 2 ? -340 : this.phase === 3 ? C.GRAVITIES[this.gravIndex].gy * 160 : 120;
      for (let i = 1; i < sc.length; i++) {
        const n = sc[i], prev = sc[i - 1];
        n.x += (-p.facing * 120 + gx + Math.sin(this.elapsed * 9 + i * 0.7) * 55) * dt;
        n.y += (gy + Math.cos(this.elapsed * 8 + i * 0.5) * 35) * dt;
        const dx = n.x - prev.x, dy = n.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        const seg = 6.5;
        if (d > seg) { n.x = prev.x + (dx / d) * seg; n.y = prev.y + (dy / d) * seg; }
      }
    }

    _computeTargetCamera(phaseOverride) {
      const ph = phaseOverride || this.phase;
      const mx = (this.player.x + this.boss.x) * 0.5;
      const my = (this.player.y + this.boss.y) * 0.5;
      const dist = U.dist(this.player.x, this.player.y, this.boss.x, this.boss.y);
      const x = U.clamp(mx * 0.36, -155, 155);
      const y = ph === 1 ? U.clamp(my * 0.25 + 15, -20, 60) : ph === 2 ? U.clamp(my * 0.28, -55, 40) : U.clamp(my * 0.22, -45, 45);
      let zoom = U.clamp(1.06 - dist * 0.00028, 0.88, 1.05);
      if (ph === 3) zoom = Math.min(zoom, 0.98);
      const angle = ph === 3
        ? (this.gravIndex === 1 ? 0.055 : this.gravIndex === 3 ? -0.055 : 0.0)
        : (ph === 2 ? U.clamp(this.player.vx * -0.00009, -0.055, 0.055) : 0);
      return { x, y, zoom, angle };
    }

    _updateCamera(dt) {
      const cam = this.cam;
      if (this.mode === 'COMBAT' || this.mode === 'LAST_STAND') {
        const tgt = this._computeTargetCamera(this.phase);
        let targetX = tgt.x;
        let targetY = tgt.y;
        let targetZoom = tgt.zoom;
        if (this.mode === 'LAST_STAND') { targetX = 0; targetY = -10; targetZoom = 1.12; }

        if (cam.focusWeight > 0.01) {
          targetX = U.lerp(targetX, cam.focusX * 0.45, cam.focusWeight);
          targetY = U.lerp(targetY, cam.focusY * 0.45, cam.focusWeight);
          cam.focusWeight = U.damp(cam.focusWeight, 0, 5.5, dt);
        }

        const targetAngle = tgt.angle;

        cam.x = U.damp(cam.x, targetX, 5.5, dt);
        cam.y = U.damp(cam.y, targetY, 5.5, dt);
        cam.zoom = U.damp(cam.zoom, targetZoom, 5.0, dt);
        cam.angle = U.angleLerp(cam.angle, targetAngle, 1 - Math.exp(-3.6 * dt));
      }

      cam.zoomPunch = U.damp(cam.zoomPunch, 0, 9.5, dt);
      if (cam.shakeAmp > 0.1) {
        const a = Math.random() * Math.PI * 2;
        cam.shakeX = Math.cos(a) * cam.shakeAmp + cam.shakeDirX * cam.shakeAmp * 0.3;
        cam.shakeY = Math.sin(a) * cam.shakeAmp + cam.shakeDirY * cam.shakeAmp * 0.3;
        cam.shakeAmp *= Math.pow(0.05, dt);
      } else {
        cam.shakeAmp = 0; cam.shakeX = 0; cam.shakeY = 0;
      }
    }

    // ==================== FX SPAWNERS ====================
    spawnSparks(x, y, count, color, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (speed || 320) * U.rand(0.35, 1.15);
        this.particles.push({
          x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          life: U.rand(0.18, 0.52), maxLife: 0.52,
          size: U.rand(2, 4.5), color, kind: 'SPARK',
        });
      }
    }

    spawnDebris(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        const a = U.rand(-Math.PI, 0.2);
        const spd = U.rand(120, 460);
        this.particles.push({
          x: x + U.rand(-28, 28), y: y + U.rand(-10, 10),
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          life: U.rand(0.45, 1.05), maxLife: 1.05,
          size: U.rand(3, 8), color, kind: 'DEBRIS',
        });
      }
    }

    spawnShockwave(x, y, r0, r1, color, dur, width) {
      this.shockwaves.push({ x, y, r: r0, r0, r1, color, life: dur, maxLife: dur, width: width || 4 });
    }

    spawnAfterimage(x, y, facing, angle, color, isBoss) {
      this.afterimages.push({ x, y, facing, angle, color, isBoss: !!isBoss, life: 0.24, maxLife: 0.24 });
    }

    spawnSlashArc(x, y, angle, r, color, dur, width) {
      this.slashArcs.push({ x, y, angle, r, color, life: dur, maxLife: dur, width: width || 6 });
    }

    spawnFloatingTag(x, y, text, color, scale) {
      const cy = U.clamp(y, -210, 210);
      const cx = U.clamp(x, -420, 420);
      this.floatingTags.push({ x: cx, y: cy, text, color, scale: scale || 1, life: 0.95, maxLife: 0.95, vy: -44 });
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'DEBRIS') { pt.vy += 520 * dt; pt.vx *= 0.985; }
        else { pt.vx *= 0.94; pt.vy *= 0.94; }
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
    }
    _updateShockwaves(dt) {
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const k = 1 - U.clamp(sw.life / sw.maxLife, 0, 1);
        sw.r = U.lerp(sw.r0, sw.r1, U.easeOutCubic(k));
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
    }
    _updateAfterimages(dt) {
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
    }
    _updateSlashArcs(dt) {
      for (let i = this.slashArcs.length - 1; i >= 0; i--) {
        this.slashArcs[i].life -= dt;
        if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
      }
    }
    _updateFloatingTags(dt) {
      for (let i = this.floatingTags.length - 1; i >= 0; i--) {
        const tg = this.floatingTags[i];
        tg.life -= dt;
        tg.y += tg.vy * dt;
        tg.vy *= 0.95;
        if (tg.life <= 0) this.floatingTags.splice(i, 1);
      }
    }
    _updateUltSlashes(dt) {
      for (let i = this.ultSlashes.length - 1; i >= 0; i--) {
        this.ultSlashes[i].life -= dt;
        if (this.ultSlashes[i].life <= 0) this.ultSlashes.splice(i, 1);
      }
    }

    _syncUI() {
      if (this.onUIUpdate) this.onUIUpdate(this.getTelemetry());
    }

    getTelemetry() {
      const p = this.player;
      const b = this.boss;
      return {
        mode: this.mode,
        phase: this.phase,
        gravIndex: this.gravIndex,
        gravLabel: C.GRAVITIES[this.gravIndex].label,
        demoMode: this.demoMode,
        debugOverlay: this.debugOverlay,
        combatTime: Math.round((this.battleWallTime || this.combatTime) * 100) / 100,
        simCombatTime: Math.round(this.combatTime * 100) / 100,
        fps: this.fps,
        frameMs: this.frameMs,
        timeScale: Math.round(this.timeScale * 100) / 100,
        hitstopMs: Math.round(this.hitstopTimer * 1000),
        player: {
          x: Math.round(p.x * 10) / 10,
          y: Math.round(p.y * 10) / 10,
          hp: Math.round(p.hp),
          maxHp: C.PLAYER_MAX_HP,
          resolve: Math.round(p.resolve),
          state: p.state,
          iframeMs: Math.round(p.iframeTimer * 1000),
          iframeReason: p.iframeReason,
          counterReady: p.counterReadyTimer > 0,
        },
        boss: {
          x: Math.round(b.x * 10) / 10,
          y: Math.round(b.y * 10) / 10,
          hp: Math.round(b.hp),
          maxHp: C.BOSS_MAX_HP,
          posture: Math.round(b.posture),
          state: b.state,
          pattern: b.pattern,
          gravPendingNext: b.gravPendingNext,
          gravShiftTelegraph: Math.round(b.gravShiftTelegraph * 100) / 100,
        },
        cam: {
          x: Math.round(this.cam.x * 10) / 10,
          y: Math.round(this.cam.y * 10) / 10,
          zoom: Math.round(this.cam.zoom * 1000) / 1000,
          angle: Math.round(this.cam.angle * 1000) / 1000,
        },
        buffer: this.input.snapshot(),
        audio: this.audio.snapshot(),
        stats: Object.assign({}, this.stats),
        seenTransitions: Object.assign({}, this.seenTransitions),
        skipAvailable: (this.mode === 'TRANSITION_1_2' || this.mode === 'TRANSITION_2_3') && !!this.seenTransitions[this.transTarget],
        lastTransitionContinuity: this.lastTransitionContinuity,
        reducedShake: this.reducedShake,
        reducedFlash: this.reducedFlash,
        bannerTitle: this.bannerTimer > 0 ? this.bannerTitle : '',
        bannerSub: this.bannerTimer > 0 ? this.bannerSub : '',
      };
    }
  }

  S.BossGame = BossGame;
})(window.Solvex = window.Solvex || {});
