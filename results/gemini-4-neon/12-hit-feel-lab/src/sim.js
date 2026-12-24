(function (App) {
  'use strict';

  const WORLD_WIDTH = 1600;
  const LANE_MIN_Y = 250;
  const LANE_MAX_Y = 560;
  const FIXED_DT = 1 / 60;
  const MAX_HISTORY = 180;

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function angleDiff(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /**
   * Player Move Definitions (frame counts at 60fps).
   * Distinct Anticipation (startup), Hit (active), and Recovery phases.
   */
  const MOVES = {
    combo1: {
      id: 'combo1',
      name: '1타 가로 베기',
      shortName: '1타',
      comboIndex: 0,
      startup: 5,
      active: 3,
      recovery: 9,
      cancelAt: 4,
      damage: 18,
      reach: 112,
      arcDeg: 115,
      kbScale: 0.62,
      hitstopScale: 0.72,
      shakeScale: 0.65,
      zoomScale: 0.35,
      lungeScale: 0.78,
      weight: 0.95,
      launchZ: 45,
      guardBreak: false,
      slowMoTrigger: 0,
      sweepDir: 1,
      smearColor: '#f8fafc',
      smearAccent: '#ff9466',
    },
    combo2: {
      id: 'combo2',
      name: '2타 올려 베기',
      shortName: '2타',
      comboIndex: 1,
      startup: 6,
      active: 3,
      recovery: 10,
      cancelAt: 4,
      damage: 25,
      reach: 122,
      arcDeg: 130,
      kbScale: 0.85,
      hitstopScale: 0.9,
      shakeScale: 0.85,
      zoomScale: 0.5,
      lungeScale: 0.95,
      weight: 1.15,
      launchZ: 105,
      guardBreak: false,
      slowMoTrigger: 0,
      sweepDir: -1,
      smearColor: '#fff7ed',
      smearAccent: '#fb923c',
    },
    combo3: {
      id: 'combo3',
      name: '3타 내려찍기',
      shortName: '3타 피니시',
      comboIndex: 2,
      startup: 9,
      active: 4,
      recovery: 15,
      cancelAt: 8,
      damage: 44,
      reach: 146,
      arcDeg: 165,
      kbScale: 1.35,
      hitstopScale: 1.32,
      shakeScale: 1.3,
      zoomScale: 0.88,
      lungeScale: 1.15,
      weight: 1.55,
      launchZ: 190,
      guardBreak: true,
      slowMoTrigger: 0.45,
      sweepDir: 1,
      smearColor: '#fef3c7',
      smearAccent: '#ff5e3a',
    },
    heavy: {
      id: 'heavy',
      name: '강공격 가르기',
      shortName: '강공격',
      comboIndex: 2,
      startup: 13,
      active: 5,
      recovery: 18,
      cancelAt: 11,
      damage: 62,
      reach: 164,
      arcDeg: 175,
      kbScale: 1.62,
      hitstopScale: 1.55,
      shakeScale: 1.55,
      zoomScale: 1.1,
      lungeScale: 1.32,
      weight: 1.85,
      launchZ: 215,
      guardBreak: true,
      slowMoTrigger: 0.72,
      sweepDir: 1,
      smearColor: '#fde68a',
      smearAccent: '#f97316',
    },
    finisher: {
      id: 'finisher',
      name: '마무리 일격',
      shortName: '마무리 일격',
      comboIndex: 3,
      startup: 11,
      active: 5,
      recovery: 21,
      cancelAt: 14,
      damage: 98,
      reach: 210,
      arcDeg: 360,
      kbScale: 1.9,
      hitstopScale: 1.9,
      shakeScale: 1.85,
      zoomScale: 1.35,
      lungeScale: 1.55,
      weight: 2.25,
      launchZ: 280,
      guardBreak: true,
      slowMoTrigger: 1.0,
      sweepDir: 1,
      smearColor: '#ffffff',
      smearAccent: '#ff3b5c',
    },
    dash: {
      id: 'dash',
      name: '대시',
      shortName: '대시',
      comboIndex: 0,
      startup: 2,
      active: 8,
      recovery: 5,
      cancelAt: 2,
      speed: 780,
    },
  };

  /**
   * 3 Enemy Archetypes: Light, Heavy, Shielded.
   */
  const ENEMY_TYPES = {
    light: {
      kind: 'light',
      label: '경량형',
      radius: 16,
      height: 36,
      maxHp: 42,
      speed: 132,
      kbMult: 1.48,
      staggerMult: 1.15,
      extraHitstop: 0,
      attackRange: 54,
      windupFrames: 24,
      activeFrames: 6,
      recoveryFrames: 28,
      primaryColor: '#38bdf8',
      darkColor: '#0c4a6e',
      accentColor: '#7dd3fc',
    },
    heavy: {
      kind: 'heavy',
      label: '중량형',
      radius: 26,
      height: 54,
      maxHp: 160,
      speed: 66,
      kbMult: 0.42,
      staggerMult: 0.8,
      extraHitstop: 1.6,
      attackRange: 76,
      windupFrames: 38,
      activeFrames: 8,
      recoveryFrames: 36,
      primaryColor: '#f97316',
      darkColor: '#7c2d12',
      accentColor: '#fdba74',
    },
    shield: {
      kind: 'shield',
      label: '방패병',
      radius: 21,
      height: 44,
      maxHp: 96,
      speed: 82,
      kbMult: 0.72,
      staggerMult: 0.95,
      extraHitstop: 0.7,
      attackRange: 64,
      windupFrames: 30,
      activeFrames: 6,
      recoveryFrames: 32,
      primaryColor: '#a78bfa',
      darkColor: '#3b0764',
      accentColor: '#cbd5e1',
    },
  };

  class CombatWorld {
    constructor(options) {
      const opts = options || {};
      this.id = opts.id || 'A';
      this.config = opts.config || App.Config.createConfigFromPreset('heavy');
      this.audio = opts.audio || null;
      this.audioPan = opts.audioPan || 0;
      this.audioEnabled = opts.audioEnabled !== undefined ? opts.audioEnabled : true;
      this.budgetEnabled = opts.budgetEnabled !== undefined ? opts.budgetEnabled : true;
      this.targetEnemyCount = opts.enemyCount || 6;
      this.autoRespawn = opts.autoRespawn !== undefined ? opts.autoRespawn : true;
      this.seed = opts.seed || 20261224;

      this.reset(this.seed, this.targetEnemyCount, this.autoRespawn);
    }

    reset(seed, enemyCount, autoRespawn) {
      this.seed = seed !== undefined ? seed : this.seed;
      if (enemyCount !== undefined) this.targetEnemyCount = enemyCount;
      if (autoRespawn !== undefined) this.autoRespawn = autoRespawn;
      this.rng = createRng(this.seed);

      this.frame = 0;
      this.nextEntityId = 1;

      // Player state
      this.player = {
        x: 620,
        y: 410,
        z: 0,
        vx: 0,
        vy: 0,
        facing: 1,
        aimAngle: 0,
        state: 'idle', // idle | move | attack | dash
        moveId: null,
        phase: 'idle', // idle | anticipation | active | recovery | dash
        phaseFrame: 0,
        phaseDuration: 1,
        moveFrame: 0,
        comboStep: 0,
        comboWindow: 0,
        hitEnemyIds: new Set(),
        lungeApplied: false,
        whooshPlayed: false,
        swingHitCount: 0,
        // Squash & stretch
        scaleX: 1,
        scaleY: 1,
        // Scarf trail nodes
        scarf: [
          { x: 620, y: 382 },
          { x: 608, y: 384 },
          { x: 596, y: 386 },
          { x: 584, y: 389 },
        ],
        walkCycle: 0,
        invulnFrames: 0,
        hurtFlash: 0,
        finisherCooldown: 0,
        // Buffer queue
        bufferedInput: null, // { action, frame, moveX, moveY }
        // Assist debug visualization
        lastAssist: null, // { fromAngle, toAngle, deg, targetX, targetY, ttl }
        lastHitbox: null, // { x, y, reach, angle, arcRad, ttl }
      };

      // Camera state
      this.camera = {
        x: 680,
        y: 405,
        zoom: 1,
        zoomVel: 0,
        shakeAmp: 0,
        shakeDirX: 1,
        shakeDirY: 0,
        shakeX: 0,
        shakeY: 0,
        shakePhase: 0,
      };

      // Time modulation state
      this.hitstopFrames = 0;
      this.hitstopTotal = 0;
      this.slowMoFrames = 0;
      this.slowMoTotal = 0;
      this.slowMoDepth = 0;
      this.currentTimeScale = 1;

      // World pools
      this.enemies = [];
      this.particles = [];
      this.decals = [];
      this.smears = [];
      this.afterimages = [];
      this.rings = [];
      this.damageNumbers = [];
      this.pendingRespawns = [];

      // Combat HUD metrics
      this.comboCount = 0;
      this.comboDecayTimer = 0;
      this.totalHits = 0;
      this.totalKills = 0;

      // VFX Priority Budget telemetry
      this.budgetStats = {
        droppedParticles: 0,
        mergedDamageNumbers: 0,
        droppedDecals: 0,
        droppedRings: 0,
        coalescedAudio: 0,
      };

      // Active pulse timestamps for sidebar visual feedback
      this.elementPulses = {};

      // History ring buffer for frame stepping & timeline scrubbing
      this.history = [];

      // Spawn initial enemies deterministically
      this.spawnInitialFormation(this.targetEnemyCount);
      this.recordFrame(this.createEmptyFrameEvent());
    }

    createEmptyFrameEvent() {
      return {
        frame: this.frame,
        phase: this.player.phase,
        moveId: this.player.moveId,
        moveFrame: Math.floor(this.player.moveFrame),
        phaseFrame: Math.floor(this.player.phaseFrame),
        phaseDuration: this.player.phaseDuration,
        hitstop: false,
        hitstopRemaining: 0,
        hitstopTotal: 0,
        shakePx: 0,
        zoomDelta: 0,
        timeScale: 1,
        hitFlash: false,
        squash: false,
        smear: false,
        afterimage: false,
        debrisCount: 0,
        groundMark: false,
        impactRing: false,
        damagePop: false,
        audioTriggered: false,
        audioSubBass: false,
        audioPitchSt: 0,
        enemyStagger: false,
        hitVibrate: false,
        lunge: false,
        knockback: false,
        bufferConsumed: false,
        directionAssistDeg: 0,
        hitsThisFrame: 0,
        blockedThisFrame: false,
        guardBrokenThisFrame: false,
      };
    }

    pulseElement(key) {
      this.elementPulses[key] = this.frame;
    }

    val(key) {
      return App.Config.getEffectiveValue(this.config, key);
    }

    spawnInitialFormation(count) {
      if (count <= 6) {
        // Textbook studio formation for crisp 1vFew & 4-preset comparison
        const slots = [
          { kind: 'light', x: 718, y: 384 },
          { kind: 'light', x: 734, y: 438 },
          { kind: 'shield', x: 786, y: 410 },
          { kind: 'heavy', x: 848, y: 392 },
          { kind: 'light', x: 822, y: 446 },
          { kind: 'light', x: 884, y: 422 },
        ];
        for (let i = 0; i < Math.min(count, slots.length); i++) {
          const s = slots[i];
          this.spawnEnemy(s.kind, s.x, s.y, -1);
        }
        return;
      }

      // Larger formations (20 / 50 / 80 enemies) distributed cleanly around arena
      for (let i = 0; i < count; i++) {
        const r = this.rng();
        let kind = 'light';
        if (r > 0.84) kind = 'heavy';
        else if (r > 0.64) kind = 'shield';

        const ring = Math.floor(i / 14);
        const angle = (i / Math.min(count, 24)) * Math.PI * 2 + this.rng() * 0.6;
        const distX = 115 + ring * 78 + this.rng() * 140;
        const distY = (this.rng() - 0.5) * 260;
        const side = i % 3 === 0 ? -1 : 1;
        const x = clamp(this.player.x + side * distX * (0.65 + 0.45 * Math.abs(Math.cos(angle))), 90, WORLD_WIDTH - 90);
        const y = clamp(405 + distY, LANE_MIN_Y + 14, LANE_MAX_Y - 14);
        this.spawnEnemy(kind, x, y, x > this.player.x ? -1 : 1);
      }
    }

    spawnEnemy(kind, x, y, facing) {
      const def = ENEMY_TYPES[kind] || ENEMY_TYPES.light;
      const e = {
        id: this.nextEntityId++,
        kind: def.kind,
        x,
        y,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: facing || -1,
        hp: def.maxHp,
        maxHp: def.maxHp,
        radius: def.radius,
        height: def.height,
        alive: true,
        // Combat & feel states
        hitFlashFrames: 0,
        staggerFrames: 0,
        staggerMax: 1,
        staggerDir: 1,
        hitVibrateFrames: 0,
        hitVibrateAmp: 0,
        scaleX: 1,
        scaleY: 1,
        spinAngle: 0,
        // Shield mechanics
        shieldIntact: def.kind === 'shield',
        guardBrokenFrames: 0,
        shieldFlashFrames: 0,
        // AI state
        aiState: 'approach', // approach | windup | strike | recover
        aiTimer: Math.floor(this.rng() * 45) + 25,
        attackCooldown: Math.floor(this.rng() * 75) + 45,
        walkCycle: this.rng() * Math.PI * 2,
        skidCooldown: 0,
        preferredOffset: (this.rng() - 0.5) * 56,
      };
      this.enemies.push(e);
      return e;
    }

    /**
     * Step simulation by 1 fixed frame (1/60s).
     * `input`: { moveX, moveY, attackPressed, heavyPressed, dashPressed, finisherPressed }
     */
    step(input) {
      const inp = input || {};
      this.frame++;

      const evt = this.createEmptyFrameEvent();
      const p = this.player;

      // Decay combo counter
      if (this.comboDecayTimer > 0) {
        this.comboDecayTimer--;
        if (this.comboDecayTimer === 0) this.comboCount = 0;
      }

      if (p.finisherCooldown > 0) p.finisherCooldown--;
      if (p.invulnFrames > 0) p.invulnFrames--;
      if (p.hurtFlash > 0) p.hurtFlash--;
      if (p.lastAssist) {
        p.lastAssist.ttl--;
        if (p.lastAssist.ttl <= 0) p.lastAssist = null;
      }
      if (p.lastHitbox) {
        p.lastHitbox.ttl--;
        if (p.lastHitbox.ttl <= 0) p.lastHitbox = null;
      }

      // Capture inputs into input buffer even during hitstop!
      this.captureInput(inp);

      // Update camera shake & zoom EVERY frame (even during hitstop) so hit feel stays alive
      this.updateCamera(evt);

      // ---- HITSTOP FREEZE HANDLING ----
      if (this.hitstopFrames > 0) {
        this.hitstopFrames--;
        evt.hitstop = true;
        evt.hitstopRemaining = this.hitstopFrames;
        evt.hitstopTotal = this.hitstopTotal;
        this.pulseElement('hitstop');

        // Keep hitFlash and hitVibrate ticking visibly during hitstop
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (e.hitVibrateFrames > 0) {
            evt.hitVibrate = true;
            this.pulseElement('hitVibrate');
          }
          if (e.hitFlashFrames > 0) {
            evt.hitFlash = true;
          }
        }
        if (this.smears.length > 0) evt.smear = true;
        if (this.rings.length > 0) evt.impactRing = true;

        evt.phase = p.phase;
        evt.moveId = p.moveId;
        evt.moveFrame = Math.floor(p.moveFrame);
        evt.phaseFrame = Math.floor(p.phaseFrame);
        evt.phaseDuration = p.phaseDuration;
        evt.timeScale = 0;

        this.recordFrame(evt);
        return evt;
      }

      // ---- SLOW-MOTION TIME SCALE ----
      let timeScale = 1.0;
      if (this.slowMoFrames > 0) {
        const t = this.slowMoFrames / Math.max(1, this.slowMoTotal);
        // Smooth ease-out curve from slowest peak back toward 1.0
        const depth = this.slowMoDepth * Math.pow(t, 0.72);
        timeScale = clamp(1 - depth, 0.14, 1.0);
        this.slowMoFrames--;
        evt.timeScale = Number(timeScale.toFixed(2));
        if (timeScale < 0.96) this.pulseElement('slowMo');
      } else {
        this.currentTimeScale = 1.0;
        evt.timeScale = 1.0;
      }
      this.currentTimeScale = timeScale;

      const dt = FIXED_DT * timeScale;

      // ---- UPDATE PLAYER ----
      this.updatePlayer(inp, dt, timeScale, evt);

      // ---- UPDATE ENEMIES ----
      this.updateEnemies(dt, timeScale, evt);

      // ---- UPDATE VFX POOLS ----
      this.updateVFX(dt, timeScale, evt);

      // ---- RESPAWN QUEUE ----
      if (this.autoRespawn) {
        this.updateRespawns();
      }

      evt.phase = p.phase;
      evt.moveId = p.moveId;
      evt.moveFrame = Math.floor(p.moveFrame);
      evt.phaseFrame = Math.floor(p.phaseFrame);
      evt.phaseDuration = p.phaseDuration;

      this.recordFrame(evt);
      return evt;
    }

    captureInput(inp) {
      let action = null;
      if (inp.finisherPressed) action = 'finisher';
      else if (inp.dashPressed) action = 'dash';
      else if (inp.heavyPressed) action = 'heavy';
      else if (inp.attackPressed) action = 'attack';

      if (action) {
        this.player.bufferedInput = {
          action,
          frame: this.frame,
          moveX: inp.moveX || 0,
          moveY: inp.moveY || 0,
        };
      }
    }

    consumeBufferedInput(evt) {
      const p = this.player;
      if (!p.bufferedInput) return null;
      const bufWindow = Math.round(this.val('inputBuffer'));
      const age = this.frame - p.bufferedInput.frame;
      if (age > bufWindow) {
        p.bufferedInput = null;
        return null;
      }
      const item = p.bufferedInput;
      p.bufferedInput = null;
      if (age > 0 && bufWindow > 0) {
        evt.bufferConsumed = true;
        this.pulseElement('inputBuffer');
      }
      return item;
    }

    startAction(action, moveX, moveY, evt) {
      const p = this.player;

      if (action === 'finisher' && p.finisherCooldown > 0) {
        action = 'heavy';
      }

      if (action === 'dash') {
        const dx = moveX || p.facing;
        const dy = moveY || 0;
        const len = Math.hypot(dx, dy) || 1;
        p.state = 'dash';
        p.moveId = 'dash';
        p.moveFrame = 0;
        p.phase = 'anticipation';
        p.phaseFrame = 0;
        p.phaseDuration = MOVES.dash.startup;
        p.aimAngle = Math.atan2(dy / len, dx / len);
        if (Math.abs(dx) > 0.1) p.facing = dx >= 0 ? 1 : -1;
        p.invulnFrames = MOVES.dash.startup + MOVES.dash.active + 2;
        p.whooshPlayed = false;

        const sq = this.val('squashStretch');
        if (sq > 0) {
          p.scaleX = 1 - sq * 0.45;
          p.scaleY = 1 + sq * 0.35;
          evt.squash = true;
          this.pulseElement('squashStretch');
        }
        return;
      }

      let moveId = 'combo1';
      if (action === 'attack') {
        if (p.comboWindow > 0 && p.comboStep === 1) moveId = 'combo2';
        else if (p.comboWindow > 0 && p.comboStep === 2) moveId = 'combo3';
        else moveId = 'combo1';
      } else if (action === 'heavy') {
        moveId = 'heavy';
      } else if (action === 'finisher') {
        moveId = 'finisher';
        p.finisherCooldown = 75;
      }

      const move = MOVES[moveId];
      p.state = 'attack';
      p.moveId = moveId;
      p.moveFrame = 0;
      p.phase = 'anticipation';
      p.phaseFrame = 0;
      p.phaseDuration = move.startup;
      p.hitEnemyIds.clear();
      p.lungeApplied = false;
      p.whooshPlayed = false;
      p.swingHitCount = 0;

      if (moveId === 'combo1') p.comboStep = 1;
      else if (moveId === 'combo2') p.comboStep = 2;
      else p.comboStep = 0;
      p.comboWindow = 0;

      // Determine base aim direction from input or facing
      let baseAngle = p.facing >= 0 ? 0 : Math.PI;
      if (Math.abs(moveX) > 0.1 || Math.abs(moveY) > 0.1) {
        baseAngle = Math.atan2(moveY * 0.65, moveX);
        if (Math.abs(moveX) > 0.1) p.facing = moveX >= 0 ? 1 : -1;
      }

      // ---- ATTACK DIRECTION ASSIST ----
      const assistDeg = this.val('directionAssist');
      if (assistDeg > 0 && this.enemies.length > 0) {
        const assistRad = (assistDeg * Math.PI) / 180;
        const maxDist = move.reach * 1.95;
        let bestEnemy = null;
        let bestScore = Infinity;
        let bestAngle = baseAngle;

        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e.alive) continue;
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > maxDist || dist < 4) continue;
          const ang = Math.atan2(dy, dx);
          const diff = Math.abs(angleDiff(baseAngle, ang));
          if (diff <= assistRad) {
            const score = dist + diff * 110;
            if (score < bestScore) {
              bestScore = score;
              bestEnemy = e;
              bestAngle = ang;
            }
          }
        }

        if (bestEnemy) {
          const appliedDeg = Math.abs((angleDiff(baseAngle, bestAngle) * 180) / Math.PI);
          p.aimAngle = bestAngle;
          if (Math.abs(Math.cos(bestAngle)) > 0.08) {
            p.facing = Math.cos(bestAngle) >= 0 ? 1 : -1;
          }
          if (appliedDeg > 1.5) {
            evt.directionAssistDeg = Math.round(appliedDeg);
            this.pulseElement('directionAssist');
            p.lastAssist = {
              fromAngle: baseAngle,
              toAngle: bestAngle,
              deg: Math.round(appliedDeg),
              targetX: bestEnemy.x,
              targetY: bestEnemy.y,
              ttl: 18,
            };
          }
        } else {
          p.aimAngle = baseAngle;
        }
      } else {
        p.aimAngle = baseAngle;
      }

      // Anticipation squash crouch
      const sq = this.val('squashStretch');
      if (sq > 0) {
        p.scaleX = 1 + sq * 0.35;
        p.scaleY = 1 - sq * 0.42;
        evt.squash = true;
        this.pulseElement('squashStretch');
      }
    }

    updatePlayer(inp, dt, timeScale, evt) {
      const p = this.player;

      // Elastic spring back of squash & stretch
      const spring = 1 - Math.pow(0.72, timeScale);
      p.scaleX += (1 - p.scaleX) * spring;
      p.scaleY += (1 - p.scaleY) * spring;

      if (p.comboWindow > 0) p.comboWindow -= timeScale;

      if (p.state === 'idle' || p.state === 'move') {
        const act = this.consumeBufferedInput(evt);
        if (act) {
          this.startAction(act.action, act.moveX, act.moveY, evt);
        } else {
          const mx = inp.moveX || 0;
          const my = inp.moveY || 0;
          const len = Math.hypot(mx, my);
          if (len > 0.05) {
            const speed = 295;
            p.vx = (mx / len) * speed;
            p.vy = (my / len) * speed * 0.72;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
            p.aimAngle = p.facing >= 0 ? 0 : Math.PI;
            p.state = 'move';
            p.phase = 'idle';
            p.walkCycle += dt * 13;
          } else {
            p.vx *= 0.7;
            p.vy *= 0.7;
            p.state = 'idle';
            p.phase = 'idle';
          }
        }
      } else if (p.state === 'dash') {
        const m = MOVES.dash;
        p.moveFrame += timeScale;
        const f = p.moveFrame;

        if (f < m.startup) {
          p.phase = 'anticipation';
          p.phaseFrame = f;
          p.phaseDuration = m.startup;
        } else if (f < m.startup + m.active) {
          p.phase = 'dash';
          p.phaseFrame = f - m.startup;
          p.phaseDuration = m.active;
          if (!p.whooshPlayed) {
            p.whooshPlayed = true;
            if (this.audio && this.audioEnabled) {
              this.audio.playDash(this.config, this.audioPan);
            }
            const sq = this.val('squashStretch');
            if (sq > 0) {
              p.scaleX = 1 + sq * 0.72;
              p.scaleY = 1 - sq * 0.45;
              evt.squash = true;
            }
          }
          p.vx = Math.cos(p.aimAngle) * m.speed;
          p.vy = Math.sin(p.aimAngle) * m.speed * 0.75;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Spawn dash afterimage
          const aiLife = Math.round(this.val('afterimage'));
          if (aiLife > 0 && Math.floor(f) % 2 === 0) {
            this.spawnAfterimage(aiLife, '#38bdf8');
            evt.afterimage = true;
            this.pulseElement('afterimage');
          }
          // Subtle dash scuff mark
          const gm = this.val('groundMarks');
          if (gm > 0 && Math.floor(f) % 3 === 0) {
            this.spawnDecal('scuff', p.x, p.y, p.aimAngle, 0.55 * gm);
            evt.groundMark = true;
          }
        } else if (f < m.startup + m.active + m.recovery) {
          p.phase = 'recovery';
          p.phaseFrame = f - m.startup - m.active;
          p.phaseDuration = m.recovery;
          p.vx *= Math.pow(0.74, timeScale);
          p.vy *= Math.pow(0.74, timeScale);
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          if (p.phaseFrame >= m.cancelAt) {
            const act = this.consumeBufferedInput(evt);
            if (act) this.startAction(act.action, act.moveX, act.moveY, evt);
          }
        } else {
          p.state = 'idle';
          p.phase = 'idle';
          p.moveId = null;
        }
      } else if (p.state === 'attack') {
        const m = MOVES[p.moveId];
        p.moveFrame += timeScale;
        const f = p.moveFrame;

        if (f < m.startup) {
          p.phase = 'anticipation';
          p.phaseFrame = f;
          p.phaseDuration = m.startup;

          // Slight backward pull during windup, then forward lunge right before active
          if (f >= m.startup - 2 && !p.lungeApplied) {
            p.lungeApplied = true;
            const lungePx = this.val('attackLunge') * m.lungeScale;
            if (lungePx > 0.5) {
              // Convert target distance into damped impulse over ~7 frames
              const speed = (lungePx / (7 * FIXED_DT));
              p.vx = Math.cos(p.aimAngle) * speed;
              p.vy = Math.sin(p.aimAngle) * speed * 0.72;
              evt.lunge = true;
              this.pulseElement('attackLunge');
            }
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.82, timeScale);
          p.vy *= Math.pow(0.82, timeScale);
        } else if (f < m.startup + m.active) {
          p.phase = 'active';
          p.phaseFrame = f - m.startup;
          p.phaseDuration = m.active;

          if (!p.whooshPlayed) {
            p.whooshPlayed = true;
            if (this.audio && this.audioEnabled) {
              this.audio.playSwing(this.config, m.weight, m.comboIndex, this.audioPan);
            }
            // Active stretch
            const sq = this.val('squashStretch');
            if (sq > 0) {
              p.scaleX = 1 + sq * 0.65;
              p.scaleY = 1 - sq * 0.35;
              evt.squash = true;
              this.pulseElement('squashStretch');
            }
            // Spawn smear frame arc!
            const smearScale = this.val('smearFrame');
            if (smearScale > 0.01) {
              this.smears.push({
                x: p.x,
                y: p.y - 24,
                angle: p.aimAngle,
                arcRad: (m.arcDeg * Math.PI) / 180,
                radius: m.reach * (0.94 + smearScale * 0.08),
                thickness: (18 + m.weight * 10) * smearScale,
                sweepDir: m.sweepDir,
                color: m.smearColor,
                accent: m.smearAccent,
                age: 0,
                maxAge: Math.max(3, Math.round(4 + smearScale * 2.8)),
                alphaScale: Math.min(1.35, 0.55 + smearScale * 0.45),
              });
              evt.smear = true;
              this.pulseElement('smearFrame');
            }
            // Heavy / Finisher afterimage
            const aiLife = Math.round(this.val('afterimage'));
            if (aiLife > 0 && (m.weight >= 1.1 || aiLife >= 7)) {
              this.spawnAfterimage(aiLife, m.smearAccent);
              evt.afterimage = true;
              this.pulseElement('afterimage');
            }
          }

          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.76, timeScale);
          p.vy *= Math.pow(0.76, timeScale);

          // Check weapon hit detection on active frames
          this.performAttackHits(m, evt);
        } else if (f < m.startup + m.active + m.recovery) {
          p.phase = 'recovery';
          p.phaseFrame = f - m.startup - m.active;
          p.phaseDuration = m.recovery;
          p.vx *= Math.pow(0.72, timeScale);
          p.vy *= Math.pow(0.72, timeScale);
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Combo chain window
          if (m.id === 'combo1' || m.id === 'combo2') {
            p.comboWindow = 22;
          }

          if (p.phaseFrame >= m.cancelAt) {
            const act = this.consumeBufferedInput(evt);
            if (act) {
              this.startAction(act.action, act.moveX, act.moveY, evt);
            }
          }
        } else {
          p.state = 'idle';
          p.phase = 'idle';
          p.moveId = null;
        }
      }

      // Clamp player to arena bounds
      p.x = clamp(p.x, 56, WORLD_WIDTH - 56);
      p.y = clamp(p.y, LANE_MIN_Y + 10, LANE_MAX_Y - 10);

      // Update scarf physics chain
      const anchorX = p.x - p.facing * 8;
      const anchorY = p.y - 34;
      p.scarf[0].x = anchorX;
      p.scarf[0].y = anchorY;
      for (let i = 1; i < p.scarf.length; i++) {
        const prev = p.scarf[i - 1];
        const cur = p.scarf[i];
        const targetX = prev.x - p.facing * 10 - p.vx * 0.015;
        const targetY = prev.y + 2 + Math.sin(this.frame * 0.18 + i) * 1.6;
        cur.x += (targetX - cur.x) * 0.42;
        cur.y += (targetY - cur.y) * 0.42;
      }
    }

    performAttackHits(move, evt) {
      const p = this.player;
      const halfArc = ((move.arcDeg * Math.PI) / 180) * 0.5;
      p.lastHitbox = {
        x: p.x,
        y: p.y,
        reach: move.reach,
        angle: p.aimAngle,
        arcRad: (move.arcDeg * Math.PI) / 180,
        ttl: 6,
      };

      const hits = [];
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive || p.hitEnemyIds.has(e.id)) continue;

        const dx = e.x - p.x;
        const dy = e.y - p.y;
        // 2.5D depth leniency (Y depth compressed slightly so hits feel generous & readable)
        const dist = Math.hypot(dx, dy * 1.12);
        if (dist > move.reach + e.radius) continue;

        if (move.arcDeg < 350 && dist > 18) {
          const ang = Math.atan2(dy, dx);
          if (Math.abs(angleDiff(p.aimAngle, ang)) > halfArc + 0.14) continue;
        }

        p.hitEnemyIds.add(e.id);
        hits.push(e);
      }

      if (hits.length === 0) return;

      p.swingHitCount += hits.length;
      evt.hitsThisFrame += hits.length;

      // ---- P1 COALESCING: Aggregate swing-level impacts (hitstop, shake, zoom, ring, audio) ----
      let sumX = 0;
      let sumY = 0;
      let anyBlocked = false;
      let anyGuardBroken = false;
      let anyDirectHit = false;
      let maxExtraHitstop = 0;
      let primaryKind = 'light';
      let totalNormalDmg = 0;
      let normalDmgCount = 0;

      const kbBase = this.val('knockback');
      const flashF = Math.round(this.val('hitFlash'));
      const sqVal = this.val('squashStretch');
      const stagBase = Math.round(this.val('enemyStagger'));
      const vibAmp = this.val('hitVibrate');
      const debrisScale = this.val('debris');
      const markScale = this.val('groundMarks');
      const dmgScale = this.val('damageNumbers');
      const caps = App.Config.VFX_BUDGET_POLICY.caps;

      // Budget: divide per-swing particles fairly across hits
      const swingParticleBudget = this.budgetEnabled
        ? caps.maxParticlesPerSwing
        : Math.max(120, hits.length * 16);
      const particlesPerEnemy = Math.max(
        1,
        Math.floor((swingParticleBudget / Math.min(hits.length, this.budgetEnabled ? 6 : hits.length)) * Math.max(0.25, debrisScale))
      );

      for (let i = 0; i < hits.length; i++) {
        const e = hits[i];
        const def = ENEMY_TYPES[e.kind];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const dirX = dx / len;
        const dirY = dy / len;

        // Check frontal shield block: shield intact AND player is in front of enemy's facing
        const attackingFront = (p.x - e.x) * e.facing > -6;
        const blockedByShield = e.kind === 'shield' && e.shieldIntact && attackingFront && !move.guardBreak;
        const breaksShield = e.kind === 'shield' && e.shieldIntact && attackingFront && move.guardBreak;

        sumX += e.x;
        sumY += e.y;

        if (e.kind === 'heavy') primaryKind = 'heavy';
        else if (e.kind === 'shield' && primaryKind !== 'heavy') primaryKind = 'shield';
        maxExtraHitstop = Math.max(maxExtraHitstop, def.extraHitstop);

        if (blockedByShield) {
          anyBlocked = true;
          evt.blockedThisFrame = true;
          e.shieldFlashFrames = Math.max(4, flashF + 2);
          e.staggerFrames = Math.max(e.staggerFrames, Math.round(stagBase * 0.35));
          e.staggerMax = Math.max(1, e.staggerFrames);
          e.staggerDir = dirX >= 0 ? 1 : -1;

          // Recoil attacker slightly on blocked strike
          p.vx -= dirX * 95;
          if (kbBase > 0) {
            e.vx += dirX * kbBase * 0.22;
            e.vy += dirY * kbBase * 0.14;
            evt.knockback = true;
          }
          if (vibAmp > 0) {
            e.hitVibrateFrames = Math.max(3, Math.round(this.val('hitstop') * 0.7));
            e.hitVibrateAmp = vibAmp * 0.65;
          }
          if (dmgScale > 0) {
            this.spawnDamageNumber(e.x, e.y - e.height - 8, 'GUARD', 'guard', dmgScale, evt);
          }
          if (debrisScale > 0 && (!this.budgetEnabled || i < 6)) {
            this.spawnSparks(e.x - e.facing * 12, e.y - 24, -dirX, dirY, Math.max(3, Math.round(5 * debrisScale)), '#93c5fd', true, evt);
          }
          continue;
        }

        anyDirectHit = true;
        if (breaksShield) {
          anyGuardBroken = true;
          evt.guardBrokenThisFrame = true;
          e.shieldIntact = false;
          e.guardBrokenFrames = 150;
          e.shieldFlashFrames = 8;
        }

        // Apply damage (bonus damage when guard broken or backstabbing shielded enemy)
        const flanked = e.kind === 'shield' && e.shieldIntact && !attackingFront;
        const dmgMult = breaksShield ? 1.25 : flanked ? 1.35 : 1.0;
        const dmg = Math.round(move.damage * dmgMult);
        e.hp -= dmg;
        this.totalHits++;
        this.comboCount++;
        this.comboDecayTimer = 115;

        // Hit flash
        if (flashF > 0) {
          e.hitFlashFrames = flashF;
          evt.hitFlash = true;
          this.pulseElement('hitFlash');
        }

        // Squash & stretch
        if (sqVal > 0) {
          e.scaleX = 1 - sqVal * 0.58;
          e.scaleY = 1 + sqVal * 0.68;
          evt.squash = true;
          this.pulseElement('squashStretch');
        }

        // Enemy stagger pose
        if (stagBase > 0) {
          const sf = Math.max(2, Math.round(stagBase * def.staggerMult * (0.75 + move.weight * 0.28) + (breaksShield ? 14 : 0)));
          e.staggerFrames = Math.max(e.staggerFrames, sf);
          e.staggerMax = Math.max(1, e.staggerFrames);
          e.staggerDir = dirX >= 0 ? 1 : -1;
          e.aiState = 'approach';
          evt.enemyStagger = true;
          this.pulseElement('enemyStagger');
        }

        // Hitstop micro-vibration
        if (vibAmp > 0) {
          e.hitVibrateFrames = Math.max(2, Math.round(this.val('hitstop') * move.hitstopScale + def.extraHitstop));
          e.hitVibrateAmp = vibAmp * (0.7 + move.weight * 0.25);
          evt.hitVibrate = true;
          this.pulseElement('hitVibrate');
        }

        // Directional knockback + Z launch!
        if (kbBase > 0) {
          const speed = kbBase * move.kbScale * def.kbMult;
          e.vx = dirX * speed;
          e.vy = dirY * speed * 0.62;
          if (move.launchZ > 0 && def.kbMult > 0.55) {
            e.vz = Math.max(e.vz, move.launchZ * Math.min(1.6, kbBase / 320) * def.kbMult * 0.72);
          } else if (move.weight >= 1.6 && def.kind === 'heavy') {
            e.vz = Math.max(e.vz, 75 * Math.min(1.5, kbBase / 380));
          }
          evt.knockback = true;
          this.pulseElement('knockback');
        }

        // Debris & Sparks (P3 capped per swing when budget enabled)
        if (debrisScale > 0) {
          if (!this.budgetEnabled || i < 6) {
            const sparkColor = breaksShield ? '#fbbf24' : move.smearAccent;
            this.spawnSparks(e.x, e.y - e.height * 0.52, dirX, dirY, particlesPerEnemy, sparkColor, false, evt);
          } else {
            this.budgetStats.droppedParticles += particlesPerEnemy;
          }
        }

        // Ground Marks (P4 capped & fast-faded under crowd load)
        if (markScale > 0 && (!this.budgetEnabled || i < 3)) {
          const decalType = move.weight >= 1.5 ? 'crater' : 'slash';
          this.spawnDecal(decalType, e.x + dirX * 10, e.y, Math.atan2(dirY, dirX), markScale * (0.7 + move.weight * 0.22));
          evt.groundMark = true;
          this.pulseElement('groundMarks');
        } else if (markScale > 0) {
          this.budgetStats.droppedDecals++;
        }

        // Damage Numbers (P2: prioritize breaks/crits/heavy, cluster normal hits under load)
        if (dmgScale > 0) {
          const isSpecial = breaksShield || move.id === 'finisher' || move.id === 'heavy' || move.id === 'combo3';
          const shouldAggregate =
            this.budgetEnabled &&
            !isSpecial &&
            (hits.length > 4 || this.damageNumbers.length >= caps.maxDamageNumbers - 4);
          if (shouldAggregate) {
            totalNormalDmg += dmg;
            normalDmgCount++;
            this.budgetStats.mergedDamageNumbers++;
          } else {
            const tag = breaksShield ? `BREAK ${dmg}` : String(dmg);
            const style = breaksShield ? 'break' : move.id === 'finisher' ? 'finisher' : move.weight >= 1.45 ? 'heavy' : 'normal';
            this.spawnDamageNumber(e.x + (this.rng() - 0.5) * 14, e.y - e.height - 6, tag, style, dmgScale, evt);
          }
        }

        // Death check
        if (e.hp <= 0) {
          e.alive = false;
          this.totalKills++;
          if (debrisScale > 0 && (!this.budgetEnabled || i < 6)) {
            this.spawnSparks(e.x, e.y - 18, dirX, dirY, Math.round(7 * debrisScale), def.primaryColor, false, evt);
          }
          if (this.autoRespawn) {
            this.pendingRespawns.push({
              kind: e.kind,
              timer: this.targetEnemyCount >= 40 ? 18 : 55,
            });
          }
        }
      }

      const cx = sumX / hits.length;
      const cy = sumY / hits.length;

      // Spawn aggregated damage summary pop when P2 merged hits
      if (normalDmgCount > 0 && dmgScale > 0) {
        this.spawnDamageNumber(cx, cy - 52, `${totalNormalDmg} (×${normalDmgCount})`, 'cluster', dmgScale, evt);
      }

      // ---- P1 COALESCED HITSTOP ----
      const hsBase = this.val('hitstop');
      if (hsBase > 0) {
        const hsMult = anyDirectHit ? move.hitstopScale : 0.45;
        const crowdBonus = hits.length >= 4 ? 1 : 0;
        const hsFrames = Math.max(1, Math.round(hsBase * hsMult + (anyDirectHit ? maxExtraHitstop * 0.45 : 0) + crowdBonus));
        const cappedHs = this.budgetEnabled ? Math.min(18, hsFrames) : hsFrames;
        if (cappedHs > this.hitstopFrames) {
          this.hitstopFrames = cappedHs;
          this.hitstopTotal = cappedHs;
          evt.hitstop = true;
          evt.hitstopRemaining = cappedHs;
          evt.hitstopTotal = cappedHs;
          this.pulseElement('hitstop');
        }
      }

      // ---- P1 COALESCED CAMERA SHAKE ----
      const shakeBase = this.val('cameraShake');
      if (shakeBase > 0) {
        const amp = shakeBase * (anyDirectHit ? move.shakeScale : 0.42) * (1 + Math.min(0.35, Math.log2(hits.length) * 0.14));
        const finalAmp = this.budgetEnabled ? Math.min(34, amp) : amp;
        if (finalAmp > this.camera.shakeAmp * 0.8) {
          this.camera.shakeAmp = finalAmp;
          this.camera.shakeDirX = Math.cos(p.aimAngle);
          this.camera.shakeDirY = Math.sin(p.aimAngle);
          this.camera.shakePhase = 0;
        }
        evt.shakePx = Number(this.camera.shakeAmp.toFixed(1));
        this.pulseElement('cameraShake');
      }

      // ---- P1 COALESCED ZOOM PUNCH ----
      const zoomBase = this.val('zoomPunch');
      if (zoomBase > 0 && anyDirectHit) {
        const targetBoost = zoomBase * move.zoomScale * (anyGuardBroken ? 1.2 : 1.0);
        this.camera.zoom = Math.max(this.camera.zoom, 1 + Math.min(0.28, targetBoost));
        evt.zoomDelta = Number((this.camera.zoom - 1).toFixed(3));
        this.pulseElement('zoomPunch');
      }

      // ---- P1 COALESCED SLOW MOTION ----
      const slowBase = this.val('slowMo');
      if (slowBase > 0 && anyDirectHit && (move.slowMoTrigger > 0 || anyGuardBroken)) {
        const trig = Math.max(move.slowMoTrigger, anyGuardBroken ? 0.6 : 0);
        const dur = Math.max(6, Math.round(10 + slowBase * 18 * trig));
        this.slowMoFrames = Math.max(this.slowMoFrames, dur);
        this.slowMoTotal = Math.max(this.slowMoTotal, dur);
        this.slowMoDepth = Math.max(this.slowMoDepth, slowBase * (0.55 + trig * 0.45));
        this.pulseElement('slowMo');
      }

      // ---- P1 COALESCED IMPACT RING (1 centroid ring per swing!) ----
      const ringScale = this.val('impactRing');
      if (ringScale > 0) {
        const ringColor = anyGuardBroken ? '#fbbf24' : anyDirectHit ? move.smearAccent : '#93c5fd';
        this.spawnRing(cx, cy - 26, (28 + move.weight * 22) * ringScale, ringColor, move.weight >= 1.5, evt);
      }

      // ---- P1 COALESCED IMPACT AUDIO ----
      if (this.audio && this.audioEnabled) {
        const aRes = this.audio.playImpact({
          cfg: this.config,
          moveWeight: move.weight,
          comboIndex: move.comboIndex,
          hitCount: hits.length,
          enemyKind: primaryKind,
          blocked: !anyDirectHit && anyBlocked,
          guardBroken: anyGuardBroken,
          pan: this.audioPan,
          rngVal: this.rng(),
          simFrame: this.frame,
        });
        if (aRes.coalesced) this.budgetStats.coalescedAudio++;
        if (aRes.triggered) {
          evt.audioTriggered = true;
          evt.audioSubBass = this.val('subBass') > 0.05;
          evt.audioPitchSt = Number(aRes.pitchSt.toFixed(2));
          if (this.val('impactAudio') > 0.01) this.pulseElement('impactAudio');
          if (evt.audioSubBass) this.pulseElement('subBass');
          if (this.val('pitchVar') > 0.01) this.pulseElement('pitchVar');
        }
      } else {
        // Still record logical audio trigger for Side A/B timeline inspection when muted/unfocused
        if (this.val('impactAudio') > 0.01 || this.val('subBass') > 0.01) {
          evt.audioTriggered = true;
          evt.audioSubBass = this.val('subBass') > 0.05;
          evt.audioPitchSt = Number((move.comboIndex * this.val('pitchVar') * 0.58).toFixed(2));
        }
      }

      // Remove dead enemies
      if (hits.some((e) => !e.alive)) {
        this.enemies = this.enemies.filter((e) => e.alive);
      }
    }

    updateEnemies(dt, timeScale, evt) {
      const p = this.player;
      const enemies = this.enemies;
      const n = enemies.length;

      // Fast O(N) spatial hash for 80-enemy crowd separation
      const cellSize = 48;
      const grid = new Map();
      for (let i = 0; i < n; i++) {
        const e = enemies[i];
        const cx = Math.floor(e.x / cellSize);
        const cy = Math.floor(e.y / cellSize);
        const key = (cx << 8) ^ cy;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(e);
      }

      const markScale = this.val('groundMarks');

      for (let i = 0; i < n; i++) {
        const e = enemies[i];
        const def = ENEMY_TYPES[e.kind];

        // Elastic squash recovery
        const spring = 1 - Math.pow(0.75, timeScale);
        e.scaleX += (1 - e.scaleX) * spring;
        e.scaleY += (1 - e.scaleY) * spring;

        if (e.hitFlashFrames > 0) {
          e.hitFlashFrames = Math.max(0, e.hitFlashFrames - timeScale);
          evt.hitFlash = true;
        }
        if (e.shieldFlashFrames > 0) e.shieldFlashFrames = Math.max(0, e.shieldFlashFrames - timeScale);
        if (e.hitVibrateFrames > 0) {
          e.hitVibrateFrames = Math.max(0, e.hitVibrateFrames - timeScale);
          evt.hitVibrate = true;
        }
        if (e.guardBrokenFrames > 0) {
          e.guardBrokenFrames -= timeScale;
          if (e.guardBrokenFrames <= 0 && e.kind === 'shield') {
            e.shieldIntact = true;
          }
        }
        if (e.skidCooldown > 0) e.skidCooldown -= timeScale;

        // Z-axis gravity & bounce
        if (e.z > 0 || e.vz > 0) {
          e.z += e.vz * dt;
          e.vz -= 760 * dt;
          e.spinAngle += e.staggerDir * dt * 8.5;
          if (e.z <= 0) {
            e.z = 0;
            if (Math.abs(e.vz) > 105) {
              e.vz = -e.vz * 0.34;
              const sq = this.val('squashStretch');
              if (sq > 0) {
                e.scaleX = 1 + sq * 0.5;
                e.scaleY = 1 - sq * 0.4;
              }
              if (markScale > 0) {
                this.spawnDecal('scuff', e.x, e.y, 0, markScale * 0.65);
              }
            } else {
              e.vz = 0;
              e.spinAngle = 0;
            }
          }
        } else {
          e.spinAngle *= 0.7;
        }

        // Knockback velocity integration + heavy ground skid gouges
        const speedSq = e.vx * e.vx + e.vy * e.vy;
        if (speedSq > 25) {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          const drag = e.z > 2 ? 0.94 : def.kind === 'heavy' ? 0.8 : 0.85;
          e.vx *= Math.pow(drag, timeScale);
          e.vy *= Math.pow(drag, timeScale);

          if (e.z <= 1 && speedSq > 14000 && markScale > 0 && e.skidCooldown <= 0) {
            e.skidCooldown = 4;
            this.spawnDecal('skid', e.x, e.y, Math.atan2(e.vy, e.vx), markScale * (def.kind === 'heavy' ? 1.15 : 0.7));
          }
        } else {
          e.vx = 0;
          e.vy = 0;
        }

        // Stagger hold vs AI movement
        if (e.staggerFrames > 0) {
          e.staggerFrames = Math.max(0, e.staggerFrames - timeScale);
          evt.enemyStagger = true;
        } else if (e.guardBrokenFrames > 0) {
          // Dazed post-guard-break
          e.walkCycle += dt * 4;
        } else {
          const dx = p.x - e.x;
          const dy = p.y + e.preferredOffset * 0.35 - e.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (Math.abs(dx) > 6) e.facing = dx >= 0 ? 1 : -1;

          if (e.aiState === 'approach') {
            if (e.attackCooldown > 0) e.attackCooldown -= timeScale;
            const desiredDist = def.attackRange * 0.86;
            if (dist > desiredDist) {
              const spd = def.speed * (n > 35 ? 0.86 : 1.0);
              e.x += (dx / dist) * spd * dt;
              e.y += (dy / dist) * spd * 0.75 * dt;
              e.walkCycle += dt * (def.speed * 0.085);
            } else if (e.attackCooldown <= 0) {
              e.aiState = 'windup';
              e.aiTimer = def.windupFrames;
            }
          } else if (e.aiState === 'windup') {
            e.aiTimer -= timeScale;
            if (e.aiTimer <= 0) {
              e.aiState = 'strike';
              e.aiTimer = def.activeFrames;
              // Check player proximity (non-lethal lab flinch flash so tester never dies)
              if (p.invulnFrames <= 0 && dist < def.attackRange + 20) {
                p.hurtFlash = 8;
              }
            }
          } else if (e.aiState === 'strike') {
            e.aiTimer -= timeScale;
            if (e.aiTimer <= 0) {
              e.aiState = 'recover';
              e.aiTimer = def.recoveryFrames;
              e.attackCooldown = 65 + Math.floor(this.rng() * 55);
            }
          } else if (e.aiState === 'recover') {
            e.aiTimer -= timeScale;
            if (e.aiTimer <= 0) e.aiState = 'approach';
          }
        }

        // Soft separation with nearby spatial grid cells
        const cx = Math.floor(e.x / cellSize);
        const cy = Math.floor(e.y / cellSize);
        let pushX = 0;
        let pushY = 0;
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = grid.get(((cx + ox) << 8) ^ (cy + oy));
            if (!bucket) continue;
            for (let j = 0; j < bucket.length; j++) {
              const other = bucket[j];
              if (other === e) continue;
              const sdx = e.x - other.x;
              const sdy = e.y - other.y;
              const minSep = (e.radius + other.radius) * 0.82;
              const dSq = sdx * sdx + sdy * sdy;
              if (dSq > 0.01 && dSq < minSep * minSep) {
                const d = Math.sqrt(dSq);
                const push = (minSep - d) * 0.18;
                pushX += (sdx / d) * push;
                pushY += (sdy / d) * push;
              }
            }
          }
        }
        e.x = clamp(e.x + pushX, 46, WORLD_WIDTH - 46);
        e.y = clamp(e.y + pushY, LANE_MIN_Y + 8, LANE_MAX_Y - 8);
      }
    }

    updateCamera(evt) {
      const cam = this.camera;
      const p = this.player;

      // Smooth camera tracking slightly ahead of player facing
      const targetX = clamp(p.x + p.facing * 52, 320, WORLD_WIDTH - 320);
      const targetY = 405 + (p.y - 405) * 0.16;
      cam.x += (targetX - cam.x) * 0.14;
      cam.y += (targetY - cam.y) * 0.14;

      // Zoom punch decay
      if (Math.abs(cam.zoom - 1) > 0.001) {
        cam.zoom += (1 - cam.zoom) * 0.19;
        if (Math.abs(cam.zoom - 1) < 0.002) cam.zoom = 1;
        evt.zoomDelta = Number((cam.zoom - 1).toFixed(3));
      }

      // Directional damped camera shake
      if (cam.shakeAmp > 0.2) {
        cam.shakePhase += 1.65;
        const primary = Math.cos(cam.shakePhase) * cam.shakeAmp;
        const ortho = Math.sin(cam.shakePhase * 1.43) * cam.shakeAmp * 0.42;
        cam.shakeX = cam.shakeDirX * primary - cam.shakeDirY * ortho;
        cam.shakeY = cam.shakeDirY * primary + cam.shakeDirX * ortho;
        // Decay slightly slower when shake is large (so Overcooked genuinely feels nauseating!)
        const decay = cam.shakeAmp > 16 ? 0.87 : 0.77;
        cam.shakeAmp *= decay;
        evt.shakePx = Number(cam.shakeAmp.toFixed(1));
      } else {
        cam.shakeAmp = 0;
        cam.shakeX = 0;
        cam.shakeY = 0;
      }
    }

    spawnSparks(x, y, dirX, dirY, count, color, isGuard, evt) {
      const caps = App.Config.VFX_BUDGET_POLICY.caps;
      const debrisScale = Math.max(0.2, this.val('debris'));
      const baseAngle = Math.atan2(dirY, dirX);

      for (let i = 0; i < count; i++) {
        if (this.budgetEnabled && this.particles.length >= caps.maxParticles) {
          // P3 Ring-buffer cull oldest particle
          this.particles.shift();
          this.budgetStats.droppedParticles++;
        }
        const spread = (this.rng() - 0.5) * (isGuard ? 1.5 : 1.35);
        const ang = baseAngle + spread;
        const spd = (170 + this.rng() * 340) * (0.75 + debrisScale * 0.28);
        const isChunk = !isGuard && i % 3 === 0;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (isChunk ? 90 + this.rng() * 80 : 30),
          gravity: isChunk ? 540 : 160,
          size: (isChunk ? 4.2 : 2.6) * (0.75 + debrisScale * 0.42),
          color: i % 4 === 0 ? '#ffffff' : color,
          age: 0,
          maxAge: Math.round((isChunk ? 22 : 14) + this.rng() * 10),
          isChunk,
          rot: this.rng() * Math.PI * 2,
          vrot: (this.rng() - 0.5) * 14,
        });
        evt.debrisCount++;
      }
      if (count > 0) this.pulseElement('debris');
    }

    spawnDecal(type, x, y, angle, scale) {
      const caps = App.Config.VFX_BUDGET_POLICY.caps;
      if (this.budgetEnabled && this.decals.length >= caps.maxGroundDecals) {
        this.decals.shift();
        this.budgetStats.droppedDecals++;
      }
      this.decals.push({
        type, // slash | crater | skid | scuff
        x,
        y,
        angle,
        scale: Math.max(0.3, scale),
        age: 0,
        maxAge: type === 'crater' ? 320 : 210,
      });
    }

    spawnAfterimage(lifeFrames, tint) {
      const caps = App.Config.VFX_BUDGET_POLICY.caps;
      if (this.budgetEnabled && this.afterimages.length >= caps.maxAfterimages) {
        this.afterimages.shift();
      }
      const p = this.player;
      this.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        phase: p.phase,
        moveId: p.moveId,
        aimAngle: p.aimAngle,
        scaleX: p.scaleX,
        scaleY: p.scaleY,
        tint: tint || '#38bdf8',
        age: 0,
        maxAge: Math.max(3, lifeFrames),
      });
    }

    spawnRing(x, y, maxRadius, color, heavy, evt) {
      const caps = App.Config.VFX_BUDGET_POLICY.caps;
      if (this.budgetEnabled && this.rings.length >= caps.maxImpactRings) {
        this.rings.shift();
        this.budgetStats.droppedRings++;
      }
      this.rings.push({
        x,
        y,
        maxRadius,
        color,
        heavy: Boolean(heavy),
        age: 0,
        maxAge: heavy ? 13 : 9,
      });
      evt.impactRing = true;
      this.pulseElement('impactRing');
    }

    spawnDamageNumber(x, y, text, style, scale, evt) {
      const caps = App.Config.VFX_BUDGET_POLICY.caps;
      if (this.budgetEnabled && this.damageNumbers.length >= caps.maxDamageNumbers) {
        // P2: drop oldest non-special number first
        const idx = this.damageNumbers.findIndex((d) => d.style === 'normal');
        this.damageNumbers.splice(idx >= 0 ? idx : 0, 1);
      }
      this.damageNumbers.push({
        x,
        y,
        vx: (this.rng() - 0.5) * 48,
        vy: style === 'finisher' ? -155 : style === 'heavy' || style === 'break' ? -135 : -105,
        text,
        style, // normal | heavy | finisher | guard | break | cluster
        scale,
        age: 0,
        maxAge: style === 'finisher' || style === 'break' ? 42 : 30,
      });
      evt.damagePop = true;
      this.pulseElement('damageNumbers');
    }

    updateVFX(dt, timeScale, evt) {
      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.age += timeScale;
        if (pt.age >= pt.maxAge) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.gravity * dt;
        pt.vx *= Math.pow(0.92, timeScale);
        pt.rot += pt.vrot * dt;
      }

      // Smears
      for (let i = this.smears.length - 1; i >= 0; i--) {
        const sm = this.smears[i];
        sm.age += timeScale;
        if (sm.age >= sm.maxAge) this.smears.splice(i, 1);
        else evt.smear = true;
      }

      // Afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        const ai = this.afterimages[i];
        ai.age += timeScale;
        if (ai.age >= ai.maxAge) this.afterimages.splice(i, 1);
        else evt.afterimage = true;
      }

      // Impact rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.age += timeScale;
        if (rg.age >= rg.maxAge) this.rings.splice(i, 1);
        else evt.impactRing = true;
      }

      // Ground decals (P4: accelerate fade 3x when crowd >= 30 and budget ON)
      const decalFadeRate = this.budgetEnabled && this.enemies.length >= 30 ? 3.2 : 1.0;
      for (let i = this.decals.length - 1; i >= 0; i--) {
        const dc = this.decals[i];
        dc.age += timeScale * decalFadeRate;
        if (dc.age >= dc.maxAge) this.decals.splice(i, 1);
      }

      // Damage numbers
      for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
        const dn = this.damageNumbers[i];
        dn.age += timeScale;
        if (dn.age >= dn.maxAge) {
          this.damageNumbers.splice(i, 1);
          continue;
        }
        dn.x += dn.vx * dt;
        dn.y += dn.vy * dt;
        dn.vy += 320 * dt;
      }
    }

    updateRespawns() {
      for (let i = this.pendingRespawns.length - 1; i >= 0; i--) {
        this.pendingRespawns[i].timer--;
        if (this.pendingRespawns[i].timer <= 0) {
          const item = this.pendingRespawns.splice(i, 1)[0];
          if (this.enemies.length < this.targetEnemyCount) {
            const side = this.rng() < 0.5 ? -1 : 1;
            const spawnX = clamp(this.player.x + side * (360 + this.rng() * 190), 60, WORLD_WIDTH - 60);
            const spawnY = LANE_MIN_Y + 20 + this.rng() * (LANE_MAX_Y - LANE_MIN_Y - 40);
            this.spawnEnemy(item.kind, spawnX, spawnY, -side);
          }
        }
      }
    }

    /**
     * Capture compact render snapshot for frame-by-frame timeline scrubbing (-1f / +1f).
     */
    captureSnapshot(evt) {
      const p = this.player;
      return {
        frame: this.frame,
        event: Object.assign({}, evt),
        camera: Object.assign({}, this.camera),
        hitstopFrames: this.hitstopFrames,
        hitstopTotal: this.hitstopTotal,
        currentTimeScale: this.currentTimeScale,
        comboCount: this.comboCount,
        enemyCount: this.enemies.length,
        player: {
          x: p.x,
          y: p.y,
          z: p.z,
          facing: p.facing,
          aimAngle: p.aimAngle,
          state: p.state,
          moveId: p.moveId,
          phase: p.phase,
          phaseFrame: p.phaseFrame,
          phaseDuration: p.phaseDuration,
          moveFrame: p.moveFrame,
          scaleX: p.scaleX,
          scaleY: p.scaleY,
          walkCycle: p.walkCycle,
          hurtFlash: p.hurtFlash,
          scarf: p.scarf.map((pt) => ({ x: pt.x, y: pt.y })),
          lastAssist: p.lastAssist ? Object.assign({}, p.lastAssist) : null,
          lastHitbox: p.lastHitbox ? Object.assign({}, p.lastHitbox) : null,
        },
        enemies: this.enemies.map((e) => ({
          id: e.id,
          kind: e.kind,
          x: e.x,
          y: e.y,
          z: e.z,
          facing: e.facing,
          hp: e.hp,
          maxHp: e.maxHp,
          radius: e.radius,
          height: e.height,
          hitFlashFrames: e.hitFlashFrames,
          staggerFrames: e.staggerFrames,
          staggerMax: e.staggerMax,
          staggerDir: e.staggerDir,
          hitVibrateFrames: e.hitVibrateFrames,
          hitVibrateAmp: e.hitVibrateAmp,
          scaleX: e.scaleX,
          scaleY: e.scaleY,
          spinAngle: e.spinAngle,
          shieldIntact: e.shieldIntact,
          guardBrokenFrames: e.guardBrokenFrames,
          shieldFlashFrames: e.shieldFlashFrames,
          aiState: e.aiState,
          aiTimer: e.aiTimer,
          walkCycle: e.walkCycle,
        })),
        particles: this.particles.map((pt) => Object.assign({}, pt)),
        decals: this.decals.map((dc) => Object.assign({}, dc)),
        smears: this.smears.map((sm) => Object.assign({}, sm)),
        afterimages: this.afterimages.map((ai) => Object.assign({}, ai)),
        rings: this.rings.map((rg) => Object.assign({}, rg)),
        damageNumbers: this.damageNumbers.map((dn) => Object.assign({}, dn)),
      };
    }

    recordFrame(evt) {
      this.history.push(this.captureSnapshot(evt));
      if (this.history.length > MAX_HISTORY) {
        this.history.shift();
      }
    }

    getLiveSnapshot() {
      return this.history[this.history.length - 1];
    }

    getVFXCounts() {
      return {
        particles: this.particles.length,
        damageNumbers: this.damageNumbers.length,
        decals: this.decals.length,
        rings: this.rings.length,
        afterimages: this.afterimages.length,
        enemies: this.enemies.length,
      };
    }
  }

  App.Sim = {
    WORLD_WIDTH,
    LANE_MIN_Y,
    LANE_MAX_Y,
    FIXED_DT,
    MAX_HISTORY,
    MOVES,
    ENEMY_TYPES,
    CombatWorld,
  };
})(window.HitFeelLab = window.HitFeelLab || {});
