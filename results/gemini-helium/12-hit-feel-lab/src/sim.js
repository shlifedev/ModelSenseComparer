(function (HFL) {
  'use strict';

  const FIXED_DT = 1 / 60;
  const GRAVITY = 1350;
  const SNAPSHOT_CAP = 200; // 3.33s exact deterministic scrub buffer at 60Hz

  // Strict P0-P4 effect budget caps for 80-enemy crowd readability
  const BUDGET = {
    rings: 6,       // P1
    numbers: 24,    // P2
    particles: 180, // P3
    afterimages: 16,// P4
    decals: 96      // P4
  };

  function emptyEvents() {
    return {
      hitstop: 0,
      cameraShake: 0,
      zoomPunch: 0,
      slowMotion: 0,
      microVibration: 0,
      knockback: 0,
      squashStretch: 0,
      smearFrame: 0,
      afterimage: 0,
      staggerPose: 0,
      attackLunge: 0,
      hitFlash: 0,
      impactRing: 0,
      debris: 0,
      floorDecal: 0,
      damageNumber: 0,
      sfxLayers: 0,
      subPunch: 0,
      toneBrightness: 0,
      pitchVariation: 0,
      inputBuffer: 0,
      aimAssist: 0
    };
  }

  class Simulation {
    constructor(options) {
      options = options || {};
      this.name = options.name || 'A';
      this.seed = options.seed || 20261224;
      this.rng = new HFL.SeededRNG(this.seed);
      this.params = HFL.cloneParams(options.params || HFL.PRESETS.heavy.params);
      this.scenario = options.scenario || 'standard'; // 'standard' | 'brawl80' | 'comboShowcase'
      this.onAudioHit = options.onAudioHit || null;
      this.onAudioWhoosh = options.onAudioWhoosh || null;

      this.worldHalfW = 540;
      this.zMin = -74;
      this.zMax = 74;

      this.snapshots = [];
      this.tick = 0;
      this.elapsed = 0;

      this.reset(this.scenario, this.seed);
    }

    setParams(params) {
      this.params = HFL.cloneParams(params);
    }

    reset(scenario, seed) {
      if (scenario) this.scenario = scenario;
      if (seed !== undefined) this.seed = seed;
      this.rng.reset(this.seed);

      this.worldHalfW = this.scenario === 'brawl80' ? 620 : 440;
      this.tick = 0;
      this.elapsed = 0;
      this.timeScale = 1.0;
      this.slowmoFrames = 0;
      this.slowmoMinScale = 1.0;
      this.slowmoDuration = 1;
      this.hitstopRemaining = 0;
      this.hitstopTotal = 0;
      this.hitstopTickFrac = 0;
      this.swingId = 0;
      this.swingHitstopApplied = false;
      this.swingTraumaHits = 0;
      this.comboChainStep = 0;
      this.comboDecayTimer = 0;
      this.totalDamageDealt = 0;
      this.totalHits = 0;
      this.guardCount = 0;
      this.guardBreakCount = 0;
      this.defeatedCount = 0;
      this.hitsTaken = 0;
      this.droppedParticlesTotal = 0;
      this.droppedThisTick = 0;
      this.mergedHitsTotal = 0;
      this.mergedThisTick = 0;
      this.sameTickHits = [];
      this.lastAudioDesc = null;

      this.player = {
        x: this.scenario === 'brawl80' ? -40 : -110,
        z: 0,
        y: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        facing: 1,
        moveId: null,
        moveFrame: 0,
        hitIds: new Set(),
        squashX: 1,
        squashY: 1,
        squashTargetX: 1,
        squashTargetY: 1,
        lungeRemaining: 0,
        flashFrames: 0,
        invulnFrames: 0,
        bufferedAction: null,
        bufferFrames: 0,
        scarf: [
          { x: -110, y: -44 },
          { x: -124, y: -42 },
          { x: -138, y: -38 },
          { x: -152, y: -34 }
        ],
        bladeAngle: -0.7,
        prevBladeAngle: -0.7,
        runPhase: 0,
        hurtTimer: 0
      };

      // Initialize scarf at player start position
      for (let i = 0; i < this.player.scarf.length; i++) {
        this.player.scarf[i].x = this.player.x - i * 14 * this.player.facing;
        this.player.scarf[i].y = -46 + i * 2;
      }

      this.camera = {
        x: this.scenario === 'brawl80' ? 0 : -10,
        trauma: 0,
        shakeX: 0,
        shakeY: 0,
        shakeDirX: 1,
        shakeDirY: 0,
        zoom: 1.0,
        zoomTarget: 1.0,
        zoomBump: 0
      };

      this.enemies = [];
      this.particles = [];
      this.rings = [];
      this.afterimages = [];
      this.smears = [];
      this.numbers = [];
      this.decals = [];
      this.decalCursor = 0;
      this.nextEnemyId = 1;
      this.events = emptyEvents();

      this._spawnScenario(this.scenario);
      this.snapshots = [];
      this._captureSnapshot();
    }

    _spawnScenario(scenario) {
      if (scenario === 'brawl80') {
        // 80 enemies fitting cleanly inside a single widescreen viewport: 46 light, 16 heavy, 18 shield
        const counts = { light: 46, heavy: 16, shield: 18 };
        const pool = [];
        for (let i = 0; i < counts.light; i++) pool.push('light');
        for (let i = 0; i < counts.heavy; i++) pool.push('heavy');
        for (let i = 0; i < counts.shield; i++) pool.push('shield');
        // Deterministic Fisher-Yates shuffle
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(this.rng.next() * (i + 1));
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }
        for (let i = 0; i < 80; i++) {
          const type = pool[i];
          const side = i % 2 === 0 ? 1 : -1;
          const ring = Math.floor(i / 2);
          const dist = 85 + (ring % 10) * 44 + this.rng.range(-14, 14);
          const z = this.rng.range(-66, 66);
          this._addEnemy(type, side * dist, z, -side);
        }
      } else if (scenario === 'comboShowcase') {
        // Crisp pack placed exactly in strike corridor for identical preset & A/B demo comparison
        this._addEnemy('light', -6, -6, -1);
        this._addEnemy('shield', 56, 12, -1);
        this._addEnemy('light', 110, -18, -1);
        this._addEnemy('heavy', 152, 8, -1);
      } else {
        // Standard playable training pack (varied mix, keeps respawning when cleared)
        this._addEnemy('light', 25, -8, -1);
        this._addEnemy('shield', 88, 16, -1);
        this._addEnemy('light', 135, -26, -1);
        this._addEnemy('heavy', 188, 6, -1);
        this._addEnemy('light', -235, 14, 1);
        this._addEnemy('shield', -290, -16, 1);
      }
    }

    _addEnemy(type, x, z, facing) {
      const def = HFL.ENEMY_TYPES[type];
      this.enemies.push({
        id: this.nextEnemyId++,
        type,
        x,
        z,
        y: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        facing: facing || -1,
        hp: def.hp,
        maxHp: def.hp,
        shieldHp: def.shieldHp,
        maxShieldHp: def.shieldHp,
        broken: false,
        brokenTimer: 0,
        state: 'idle', // 'idle' | 'approach' | 'windup' | 'attack' | 'stagger' | 'dead'
        stateTimer: 0,
        attackCooldown: this.rng.int(40, 120),
        flashFrames: 0,
        flashColor: '#ffffff',
        staggerAngle: 0,
        staggerTimer: 0,
        squashX: 1,
        squashY: 1,
        hitJolt: 0,
        deadTimer: 0,
        animPhase: this.rng.range(0, Math.PI * 2),
        skidTick: 0
      });
    }

    /** Refill pack when cleared in free-play modes */
    _maybeRespawn() {
      const alive = this.enemies.filter((e) => e.state !== 'dead').length;
      if (this.scenario === 'brawl80') {
        if (alive < 52) {
          const needed = 80 - alive;
          for (let i = 0; i < needed; i++) {
            const r = this.rng.next();
            const type = r < 0.58 ? 'light' : r < 0.8 ? 'shield' : 'heavy';
            const side = this.rng.next() < 0.5 ? -1 : 1;
            const x = Math.max(-this.worldHalfW + 25, Math.min(this.worldHalfW - 25, side * this.rng.range(430, 595)));
            const z = this.rng.range(-64, 64);
            this._addEnemy(type, x, z, -side);
          }
        }
      } else if (this.scenario === 'standard') {
        if (alive === 0) {
          this._spawnScenario('standard');
        }
      }
    }

    step(input) {
      input = input || {};
      this.tick++;
      this.events = emptyEvents();
      this.droppedThisTick = 0;
      this.mergedThisTick = 0;
      this.sameTickHits = [];

      const params = this.params;
      const p = this.player;

      // Capture raw button presses into input buffer (even during hitstop!)
      const pressedAction = input.pressedFinisher
        ? 'finisher'
        : input.pressedHeavy
          ? 'heavy'
          : input.pressedDash
            ? 'dash'
            : input.pressedCombo
              ? 'combo'
              : null;

      const bufferMax = Math.round(HFL.eff(params, 'inputBuffer'));
      if (pressedAction) {
        if (bufferMax > 0) {
          p.bufferedAction = pressedAction;
          p.bufferFrames = bufferMax;
          this.events.inputBuffer = bufferMax;
        } else {
          // Without buffer, input only works if immediately actionable right now
          if (this._canAcceptAction(pressedAction)) {
            this._startAction(pressedAction, input);
          }
        }
      } else if (p.bufferFrames > 0) {
        p.bufferFrames--;
        if (p.bufferFrames === 0) p.bufferedAction = null;
      }

      // Compute time scale (slow motion eases smoothly back to 1.0)
      if (this.slowmoFrames > 0) {
        this.slowmoFrames--;
        const t = 1 - this.slowmoFrames / Math.max(1, this.slowmoDuration);
        // Quick dip, eased recovery
        this.timeScale = this.slowmoMinScale + (1 - this.slowmoMinScale) * Math.pow(t, 1.8);
        this.events.slowMotion = Math.round((1 - this.timeScale) * 100);
      } else {
        this.timeScale = 1.0;
      }

      const dt = FIXED_DT * this.timeScale;
      this.elapsed += FIXED_DT;

      // Keep camera shake, zoom punch, micro-vibration, flashes & sparks alive even in hitstop!
      this._updateCamera(FIXED_DT);
      this._updateParticlesAndVFX(dt);

      // Hitstop freezes combat actors (player & enemy motion/frames), preserving tension jitter!
      if (this.hitstopRemaining > 0) {
        this.hitstopRemaining = Math.max(0, this.hitstopRemaining - 1);
        this.events.hitstop = this.hitstopRemaining + 1;
        const micro = HFL.eff(params, 'microVibration');
        if (micro > 0) this.events.microVibration = micro;

        // Tick hit flashes slowly so white silhouette still pulses cleanly during long hitstop
        if (this.tick % 2 === 0 || this.hitstopRemaining === 0) {
          for (const e of this.enemies) {
            if (e.flashFrames > 0) {
              this.events.hitFlash = Math.max(this.events.hitFlash, e.flashFrames);
            }
          }
        }
        // Keep smear visible during hitstop!
        for (const s of this.smears) {
          if (s.life > 0) this.events.smearFrame = Math.max(this.events.smearFrame, s.life);
        }

        // Update buffered action cue during hitstop
        if (p.bufferFrames > 0 && p.bufferedAction) {
          this.events.inputBuffer = Math.max(this.events.inputBuffer, p.bufferFrames);
        }

        this._updateScarf(dt * 0.15);
        this._captureSnapshot();
        return;
      }

      // Tick combo decay timer
      if (this.comboDecayTimer > 0) {
        this.comboDecayTimer--;
        if (this.comboDecayTimer === 0) this.comboChainStep = 0;
      }

      // Consume buffered action on the first legal frame!
      if (p.bufferedAction && this._canAcceptAction(p.bufferedAction)) {
        const act = p.bufferedAction;
        p.bufferedAction = null;
        p.bufferFrames = 0;
        this._startAction(act, input);
        this.events.inputBuffer = Math.max(this.events.inputBuffer, 1);
      }

      // Update player kinematics & move frames
      this._updatePlayer(input, dt);

      // Update enemies & resolve enemy attacks / crowding separation
      this._updateEnemies(dt);

      // Aggregate same-tick hits into readable Damage Numbers (P2) & Impact Rings (P1)
      this._flushSameTickHits();

      // Update scarf ribbon physics
      this._updateScarf(dt);

      // Keep arena populated in standard / brawl80 modes
      this._maybeRespawn();

      // Remove faded dead enemies
      if (this.enemies.length > 96) {
        this.enemies = this.enemies.filter((e) => e.state !== 'dead' || e.deadTimer < 45);
      }

      this._captureSnapshot();
    }

    _canAcceptAction(action) {
      const p = this.player;
      if (!p.moveId) return true;
      const move = HFL.MOVES[p.moveId];
      if (!move) return true;
      // Dash cancels attack recovery or startup early
      if (action === 'dash' && p.moveId !== 'dash' && p.moveFrame >= Math.max(3, move.startup + move.active)) {
        return true;
      }
      if (action === 'dash' && p.moveId === 'dash') return false;
      return p.moveFrame >= move.cancelStart;
    }

    _startAction(action, input) {
      const p = this.player;
      const params = this.params;
      const prevMove = p.moveId ? HFL.MOVES[p.moveId] : null;

      // Movement direction override
      const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveX !== 0) p.facing = moveX;

      let nextId = action;
      if (action === 'combo') {
        if (prevMove && prevMove.nextCombo && p.moveFrame >= prevMove.cancelStart) {
          nextId = prevMove.nextCombo;
        } else if (this.comboChainStep === 1 && this.comboDecayTimer > 0) {
          nextId = 'combo2';
        } else if (this.comboChainStep === 2 && this.comboDecayTimer > 0) {
          nextId = 'combo3';
        } else {
          nextId = 'combo1';
        }
      }

      const move = HFL.MOVES[nextId];
      if (!move) return;

      // Aim assist snaps facing & nudges Z slightly toward closest live threat within range
      if (nextId !== 'dash') {
        const assistRange = HFL.eff(params, 'aimAssist');
        if (assistRange > 0) {
          const target = this._findAimTarget(assistRange, moveX);
          if (target) {
            const dx = target.x - p.x;
            if (Math.abs(dx) > 6) p.facing = dx >= 0 ? 1 : -1;
            const dz = target.z - p.z;
            p.z += Math.max(-18, Math.min(18, dz * 0.35));
            p.z = Math.max(this.zMin, Math.min(this.zMax, p.z));
            this.events.aimAssist = assistRange;
          }
        }
      }

      p.moveId = nextId;
      p.moveFrame = 0;
      p.hitIds = new Set();
      p.lungeRemaining = nextId === 'dash' ? 0 : HFL.eff(params, 'attackLunge') * (move.lungeMult || 1);
      this.swingId++;
      this.swingHitstopApplied = false;
      this.swingTraumaHits = 0;

      if (nextId === 'combo1') {
        this.comboChainStep = 1;
        this.comboDecayTimer = 46;
      } else if (nextId === 'combo2') {
        this.comboChainStep = 2;
        this.comboDecayTimer = 46;
      } else if (nextId === 'combo3') {
        this.comboChainStep = 0;
        this.comboDecayTimer = 0;
      } else {
        this.comboChainStep = 0;
        this.comboDecayTimer = 0;
      }

      // Anticipation squash coil!
      const sq = HFL.eff(params, 'squashStretch');
      if (sq > 0) {
        if (nextId === 'dash') {
          this._applyPlayerSquash(1 + sq * 0.42, 1 / (1 + sq * 0.42));
        } else {
          const coil = nextId === 'finisher' ? 0.52 : nextId === 'heavy' ? 0.42 : 0.28;
          this._applyPlayerSquash(1 + sq * coil, 1 / (1 + sq * coil));
        }
      }

      if (nextId === 'dash') {
        p.invulnFrames = move.startup + move.active;
        if (this.onAudioWhoosh) this.onAudioWhoosh(params, { weight: 0.7, isDash: true });
      } else if (this.onAudioWhoosh) {
        this.onAudioWhoosh(params, { weight: move.weight, isDash: false });
      }
    }

    _findAimTarget(range, inputDirX) {
      const p = this.player;
      let best = null;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const dist = Math.hypot(dx, dz * 1.4);
        if (dist > range) continue;
        // Slightly prefer targets already in front of player or held direction
        const dirPenalty = inputDirX !== 0 && Math.sign(dx) !== Math.sign(inputDirX) ? 45 : 0;
        const behindPenalty = inputDirX === 0 && Math.sign(dx) !== p.facing ? 28 : 0;
        const score = dist + dirPenalty + behindPenalty;
        if (score < bestScore) {
          bestScore = score;
          best = e;
        }
      }
      return best;
    }

    _applyPlayerSquash(sx, sy) {
      this.player.squashX = Math.max(0.55, Math.min(1.65, sx));
      this.player.squashY = Math.max(0.55, Math.min(1.65, sy));
      this.events.squashStretch = Math.max(
        this.events.squashStretch,
        Math.round(Math.abs(sx - 1) * 100) / 100
      );
    }

    _updatePlayer(input, dt) {
      const p = this.player;
      const params = this.params;
      if (p.invulnFrames > 0) p.invulnFrames--;
      if (p.flashFrames > 0) p.flashFrames--;
      if (p.hurtTimer > 0) p.hurtTimer--;

      p.prevBladeAngle = p.bladeAngle;

      // Spring squash back to 1.0
      p.squashX += (1 - p.squashX) * Math.min(1, dt * 16);
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 16);

      if (p.moveId) {
        const move = HFL.MOVES[p.moveId];
        const phase = HFL.getMovePhase(move, p.moveFrame);
        p.moveFrame++;

        if (move.id === 'dash') {
          if (phase === 'dash') {
            p.vx = p.facing * move.speed;
            p.vz = ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * 210;
            this._emitAfterimage('dash');
          } else {
            p.vx *= 0.72;
            p.vz *= 0.72;
          }
          p.bladeAngle = -2.2;
        } else {
          // Attack movement / lunge
          const [lwStart, lwEnd] = move.lungeWindow || [0, 0];
          if (p.moveFrame >= lwStart && p.moveFrame <= lwEnd && p.lungeRemaining > 0.5) {
            const framesLeft = Math.max(1, lwEnd - p.moveFrame + 1);
            const stepDist = Math.min(p.lungeRemaining, p.lungeRemaining / framesLeft * 1.35);
            p.vx = p.facing * (stepDist / Math.max(FIXED_DT, dt));
            p.lungeRemaining -= stepDist;
            this.events.attackLunge = Math.max(this.events.attackLunge, Math.round(stepDist));
            if (p.moveFrame % 2 === 0 && move.weight >= 1.1) {
              this._emitAfterimage('lunge');
            }
          } else {
            p.vx *= 0.68;
          }
          p.vz *= 0.65;

          // Update blade angle across anticipation / active / recovery
          this._updateBladeAngle(move, p.moveFrame, phase);

          // Squash/stretch on active frame transition
          const sq = HFL.eff(params, 'squashStretch');
          if (phase === 'active' && p.moveFrame === move.startup + 1 && sq > 0) {
            const str = move.id === 'finisher' ? 0.58 : move.id === 'heavy' ? 0.45 : 0.3;
            this._applyPlayerSquash(1 / (1 + sq * str), 1 + sq * str);
          }

          // Emit smear ribbon during active frames (aligned directly with blade swing plane!)
          if (phase === 'active') {
            const smearFrames = Math.round(HFL.eff(params, 'smearFrame'));
            if (smearFrames > 0) {
              const t = (p.moveFrame - move.startup) / Math.max(1, move.active);
              const [a0, a1] = move.smearArc;
              const leanOffset = move.id === 'finisher' ? 0.44 : move.id === 'heavy' ? 0.36 : 0.24;
              this.smears.push({
                x: p.x + p.facing * 6,
                z: p.z,
                y: p.y - 42,
                facing: p.facing,
                a0: a0 + leanOffset + (a1 - a0) * Math.max(0, t - 0.65),
                a1: a0 + leanOffset + (a1 - a0) * Math.min(1, t + 0.12),
                radius: move.range * 0.64,
                color: move.smearColor,
                life: smearFrames,
                maxLife: smearFrames,
                thickness: move.id === 'finisher' ? 36 : move.id === 'heavy' ? 28 : 19
              });
              if (this.smears.length > 10) this.smears.shift();
              this.events.smearFrame = smearFrames;
            }
            if (p.moveFrame === move.startup + 1 && (move.id === 'heavy' || move.id === 'finisher')) {
              this._emitAfterimage('attack');
            }
            // Check hit detection!
            this._checkAttackHits(move);
          }
        }

        if (p.moveFrame >= move.total) {
          p.moveId = null;
          p.moveFrame = 0;
        }
      } else {
        // Free movement
        const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const mz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
        const speedX = 275;
        const speedZ = 165;
        if (mx !== 0) p.facing = mx;
        p.vx += (mx * speedX - p.vx) * Math.min(1, dt * 18);
        p.vz += (mz * speedZ - p.vz) * Math.min(1, dt * 18);
        if (Math.hypot(mx, mz) > 0.1) {
          p.runPhase += dt * 14;
        } else {
          p.runPhase += dt * 2.2;
        }
        p.bladeAngle += (-0.65 - p.bladeAngle) * Math.min(1, dt * 10);
      }

      // Apply velocity & clamp bounds
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const limitX = this.worldHalfW - 36;
      if (p.x < -limitX) {
        p.x = -limitX;
        p.vx = Math.max(0, p.vx);
      } else if (p.x > limitX) {
        p.x = limitX;
        p.vx = Math.min(0, p.vx);
      }
      p.z = Math.max(this.zMin, Math.min(this.zMax, p.z));
    }

    _updateBladeAngle(move, frame, phase) {
      const p = this.player;
      const [a0, a1] = move.smearArc;
      if (phase === 'startup') {
        const t = Math.min(1, frame / Math.max(1, move.startup));
        const eased = t * t * (3 - 2 * t);
        // Pull blade decisively back behind shoulder so anticipation reads immediately
        p.bladeAngle = (-0.7) * (1 - eased) + (a0 - 0.35 * Math.sign(a1 - a0)) * eased;
      } else if (phase === 'active') {
        const t = Math.min(1, (frame - move.startup) / Math.max(1, move.active));
        p.bladeAngle = a0 + (a1 - a0) * t;
      } else {
        const t = Math.min(1, (frame - move.startup - move.active) / Math.max(1, move.recovery));
        const overshoot = a1 + 0.18 * Math.sign(a1 - a0) * (1 - t);
        p.bladeAngle = overshoot * (1 - t * 0.45) + (-0.65) * (t * 0.45);
      }
    }

    _checkAttackHits(move) {
      const p = this.player;
      const params = this.params;
      const hitList = [];

      for (const e of this.enemies) {
        if (e.state === 'dead' || p.hitIds.has(e.id)) continue;
        const dx = (e.x - p.x) * p.facing;
        const dz = Math.abs(e.z - p.z);
        const def = HFL.ENEMY_TYPES[e.type];
        if (dx >= -move.backMargin - def.radius && dx <= move.range + def.radius && dz <= move.zRange + def.radius * 0.65) {
          p.hitIds.add(e.id);
          hitList.push(e);
        }
      }

      if (hitList.length === 0) return;

      const hitstopBase = HFL.eff(params, 'hitstop');
      const shakeBase = HFL.eff(params, 'cameraShake');
      const kbBase = HFL.eff(params, 'knockback');
      const flashFramesBase = Math.round(HFL.eff(params, 'hitFlash'));
      const staggerBase = HFL.eff(params, 'staggerPose');
      const sqBase = HFL.eff(params, 'squashStretch');
      const zoomBase = HFL.eff(params, 'zoomPunch');
      const slowmoPct = HFL.eff(params, 'slowMotion');
      const decalPct = HFL.eff(params, 'floorDecal');
      const debrisCount = Math.round(HFL.eff(params, 'debris'));
      const ringSize = HFL.eff(params, 'impactRing');
      const micro = HFL.eff(params, 'microVibration');

      let anyGuardBreak = false;
      let anyNormalHit = false;
      let anyGuard = false;
      const denseCrowd = hitList.length > 8;

      for (let idx = 0; idx < hitList.length; idx++) {
        const e = hitList[idx];
        const def = HFL.ENEMY_TYPES[e.type];
        const attackerFromFront = Math.sign(p.x - e.x || -e.facing) === e.facing;
        const isShieldBlocking = e.type === 'shield' && !e.broken && e.shieldHp > 0 && attackerFromFront;

        let dmg = move.damage;
        let isGuard = false;
        let isGuardBreak = false;

        if (isShieldBlocking) {
          const shieldDmg = move.damage * move.shieldMult;
          e.shieldHp -= shieldDmg;
          if (e.shieldHp <= 0 || move.guardBreak) {
            e.shieldHp = 0;
            e.broken = true;
            e.brokenTimer = 150;
            isGuardBreak = true;
            anyGuardBreak = true;
            this.guardBreakCount++;
            dmg = Math.round(move.damage * 0.85);
          } else {
            isGuard = true;
            anyGuard = true;
            this.guardCount++;
            dmg = Math.round(move.damage * 0.25);
          }
        } else {
          anyNormalHit = true;
        }

        e.hp -= dmg;
        this.totalDamageDealt += dmg;
        this.totalHits++;

        // Knockback direction away from attacker (with slight vertical lift on 3rd/heavy/finisher)
        const rawDir = e.x >= p.x ? 1 : -1;
        const dir = move.id === 'finisher' ? rawDir : p.facing;
        const kbFactor = (isGuard ? 0.45 : isGuardBreak ? 1.15 : 1.0) * move.kbMult / def.mass;
        if (kbBase > 0) {
          e.vx = dir * kbBase * kbFactor;
          e.vz += (e.z - p.z) * 0.85;
          if (move.kbLift > 0 && !isGuard) {
            const lift = (move.kbLift * (kbBase / 500)) / Math.sqrt(def.mass);
            if (lift > 65 || e.hp <= 0) e.vy = Math.min(480, lift);
          }
          this.events.knockback = Math.max(this.events.knockback, Math.round(kbBase));
        } else {
          e.vx = dir * 18;
        }

        // Hit flash (slightly dimmed in dense crowds to prevent solid whiteout)
        if (flashFramesBase > 0) {
          e.flashFrames = denseCrowd ? Math.max(1, Math.round(flashFramesBase * 0.65)) : flashFramesBase;
          e.flashColor = isGuard ? '#dbeafe' : isGuardBreak ? '#fef08a' : move.flashColor;
          this.events.hitFlash = Math.max(this.events.hitFlash, e.flashFrames);
        }

        // Enemy stagger pose & squash compression
        if (staggerBase > 0) {
          const stMult = isGuard ? 0.35 : isGuardBreak ? 1.35 : def.staggerMult;
          e.staggerAngle = dir * staggerBase * stMult;
          e.staggerTimer = isGuardBreak ? 70 : Math.round(14 + move.weight * 8);
          this.events.staggerPose = Math.max(this.events.staggerPose, Math.round(Math.abs(e.staggerAngle)));
        }
        if (sqBase > 0) {
          e.squashX = Math.max(0.55, 1 - sqBase * (isGuard ? 0.22 : 0.45));
          e.squashY = Math.min(1.55, 1 / e.squashX);
          this.events.squashStretch = Math.max(this.events.squashStretch, Math.round(sqBase * 100) / 100);
        }

        e.hitJolt = micro * (isGuard ? 0.65 : 1.0);
        e.state = e.hp <= 0 ? 'dead' : 'stagger';
        e.stateTimer = e.hp <= 0 ? 0 : isGuardBreak ? 95 : Math.round(16 + move.weight * 9);
        if (e.hp <= 0) this.defeatedCount++;

        const contactX = e.x - dir * def.radius * 0.5;
        const contactY = -def.height * 0.55 - e.y;

        // Collect for budget-aware P1 Ring & P2 Damage Number aggregation
        this.sameTickHits.push({
          x: contactX,
          z: e.z,
          y: contactY,
          dir,
          dmg,
          type: e.type,
          isGuard,
          isGuardBreak,
          isFinisher: move.id === 'finisher',
          isHeavy: move.weight >= 1.5,
          moveWeight: move.weight,
          ringSize
        });

        // Debris & Sparks (P3 budget throttled!)
        if (debrisCount > 0) {
          const perTarget = isGuardBreak ? Math.round(debrisCount * 1.45) : debrisCount;
          this._spawnDebris(contactX, e.z, contactY, dir, perTarget, isGuard, isGuardBreak, move);
        }

        // Floor decals (P4 ring buffer, sampled on crowds)
        if (decalPct > 0 && (!denseCrowd || idx % 3 === 0 || isGuardBreak || e.hp <= 0)) {
          if (this.rng.next() * 100 <= decalPct * (isGuardBreak ? 1.4 : 0.85)) {
            this._addDecal(e.x, e.z, dir, isGuardBreak ? 'shatter' : move.id === 'finisher' ? 'scorch' : 'slash');
            this.events.floorDecal = decalPct;
          }
        }
      }

      // Single-swing hitstop dedup (never stack 25x hitstop in 80-enemy brawls!)
      if (!this.swingHitstopApplied && hitstopBase > 0) {
        let hsMult = move.hitstopMult;
        if (anyGuardBreak) hsMult = Math.max(hsMult, 1.55);
        else if (!anyNormalHit && anyGuard) hsMult *= 0.65;
        const hsFrames = Math.max(1, Math.round(hitstopBase * hsMult));
        this.hitstopRemaining = Math.max(this.hitstopRemaining, hsFrames);
        this.hitstopTotal = hsFrames;
        this.swingHitstopApplied = true;
        this.events.hitstop = hsFrames;
        if (micro > 0) this.events.microVibration = micro;
      }

      // Camera trauma with diminishing returns inside the same swing
      if (shakeBase > 0 && this.swingTraumaHits < 3) {
        const gain = (this.swingTraumaHits === 0 ? 0.58 : 0.16) * move.shakeMult;
        this.camera.trauma = Math.min(1.0, this.camera.trauma + gain);
        this.camera.shakeDirX = p.facing;
        this.camera.shakeDirY = move.id === 'combo3' || move.id === 'finisher' ? 0.65 : 0.15;
        this.swingTraumaHits++;
        this.events.cameraShake = Math.round(shakeBase * Math.min(1.4, move.shakeMult));
      }

      // Zoom punch
      if (zoomBase > 0 && (anyGuardBreak || move.zoomMult >= 0.25)) {
        const bump = (zoomBase / 100) * (anyGuardBreak ? Math.max(0.85, move.zoomMult) : move.zoomMult);
        this.camera.zoomBump = Math.max(this.camera.zoomBump, bump);
        this.events.zoomPunch = Math.round(bump * 1000) / 10;
      }

      // Slow motion on heavy / finisher / guard break
      if (slowmoPct > 0 && (move.slowmoTrigger || anyGuardBreak)) {
        const factor = anyGuardBreak && !move.slowmoTrigger ? 0.72 : (move.slowmoFactor || 1.0);
        const minScale = Math.max(0.12, 1 - (slowmoPct / 100) * factor);
        const dur = Math.round(8 + (slowmoPct / 100) * 14 * factor);
        if (minScale < this.slowmoMinScale || this.slowmoFrames === 0) {
          this.slowmoMinScale = minScale;
          this.slowmoDuration = dur;
          this.slowmoFrames = dur;
          this.events.slowMotion = Math.round((1 - minScale) * 100);
        }
      }

      // Audio trigger (1 rich lead event per tick, never 30 stacked clipping voices!)
      const audioDescOpts = {
        weight: anyGuardBreak ? Math.max(move.weight, 2.0) : move.weight,
        comboStep: move.comboStep,
        hitCount: hitList.length,
        isGuard: !anyNormalHit && !anyGuardBreak && anyGuard,
        isGuardBreak: anyGuardBreak,
        rand: this.rng.signed()
      };
      const layersVal = HFL.eff(params, 'sfxLayers');
      if (layersVal > 0) this.events.sfxLayers = layersVal;
      const subVal = HFL.eff(params, 'subPunch');
      if (subVal > 0) this.events.subPunch = subVal;
      const brightVal = HFL.eff(params, 'toneBrightness');
      if (brightVal > 0) this.events.toneBrightness = brightVal;
      const pitchVal = HFL.eff(params, 'pitchVariation');
      if (pitchVal > 0) this.events.pitchVariation = pitchVal;

      if (this.onAudioHit) {
        this.lastAudioDesc = this.onAudioHit(params, audioDescOpts) || null;
      }
    }

    _spawnDebris(x, z, y, dir, requested, isGuard, isGuardBreak, move) {
      const ratio = this.particles.length / BUDGET.particles;
      let count = requested;
      let sparksOnly = false;

      if (ratio >= 0.85) {
        sparksOnly = true;
        count = Math.min(count, 4);
      } else if (ratio >= 0.6) {
        count = Math.max(2, Math.round(count * 0.45));
      }
      if (this.sameTickHits.length > 6) {
        count = Math.max(2, Math.round(count * 0.4));
      }

      const dropped = Math.max(0, requested - count);
      if (dropped > 0) {
        this.droppedParticlesTotal += dropped;
        this.droppedThisTick += dropped;
      }

      let spawned = 0;
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= BUDGET.particles) {
          this.droppedParticlesTotal++;
          this.droppedThisTick++;
          continue;
        }
        const isSpark = sparksOnly || i % 2 === 0;
        const angle = (dir === 1 ? 0 : Math.PI) + this.rng.range(-0.95, 0.95);
        const speed = this.rng.range(isSpark ? 220 : 95, isSpark ? 620 : 320) * (move.weight > 1.5 ? 1.2 : 1);
        const color = isGuardBreak
          ? (isSpark ? '#fef08a' : '#93c5fd')
          : isGuard
            ? (isSpark ? '#e0f2fe' : '#60a5fa')
            : (isSpark ? (move.id === 'finisher' ? '#fda4af' : '#fef08a') : '#cbd5e1');

        this.particles.push({
          x,
          z,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - this.rng.range(60, 180),
          vz: this.rng.range(-45, 45),
          size: isSpark ? this.rng.range(2.2, 4.2) : this.rng.range(3.5, 6.5),
          kind: isSpark ? 'spark' : 'shard',
          color,
          life: this.rng.int(12, isSpark ? 22 : 34),
          maxLife: 34,
          rot: this.rng.range(0, Math.PI * 2),
          vrot: this.rng.range(-12, 12)
        });
        spawned++;
      }
      this.events.debris = Math.max(this.events.debris, spawned);
    }

    /** P1 Rings + P2 Damage Numbers clustering so 80-enemy hits stay crisp and readable */
    _flushSameTickHits() {
      const hits = this.sameTickHits;
      if (hits.length === 0) return;

      const dmgScale = HFL.eff(this.params, 'damageNumber');

      // P1: Impact Rings (max 6 concurrent, merge crowded hits to centroid!)
      const maxRing = hits[0].ringSize;
      if (maxRing > 0) {
        if (hits.length <= 2) {
          for (const h of hits) {
            this._pushRing(h.x, h.z, h.y, maxRing * (h.isGuardBreak ? 1.35 : h.isFinisher ? 1.45 : 1), h.isGuard ? '#93c5fd' : h.isGuardBreak ? '#fde047' : h.isFinisher ? '#fb7185' : '#fef9c3');
          }
        } else {
          // Cluster centroid ring + optional guard-break highlight ring
          let cx = 0, cz = 0, cy = 0;
          let gb = null;
          for (const h of hits) {
            cx += h.x; cz += h.z; cy += h.y;
            if (h.isGuardBreak && !gb) gb = h;
          }
          cx /= hits.length; cz /= hits.length; cy /= hits.length;
          const mult = Math.min(1.8, 1.05 + hits.length * 0.08);
          this._pushRing(cx, cz, cy, maxRing * mult, hits[0].isFinisher ? '#fb7185' : '#fef08a');
          if (gb) {
            this._pushRing(gb.x, gb.z, gb.y, maxRing * 1.25, '#93c5fd');
          }
          this.mergedThisTick += Math.max(0, hits.length - (gb ? 2 : 1));
          this.mergedHitsTotal += Math.max(0, hits.length - (gb ? 2 : 1));
        }
        this.events.impactRing = Math.max(this.events.impactRing, Math.round(maxRing));
      }

      // P2: Damage Numbers (max 24 active, aggregate crowds into crisp summed xN badge!)
      if (dmgScale > 0) {
        if (hits.length <= 3 && this.numbers.length < BUDGET.numbers - 2) {
          for (let i = 0; i < hits.length; i++) {
            const h = hits[i];
            const spreadX = hits.length > 1 ? (i - (hits.length - 1) * 0.5) * 26 * dmgScale * 0.65 : 0;
            const spreadY = i * -16;
            this._pushNumber(h.x + spreadX, h.z, h.y - 26 + spreadY, h.isGuardBreak ? `파쇄 ${h.dmg}` : `${h.dmg}`, h.isGuard ? '#93c5fd' : h.isGuardBreak ? '#fde047' : h.isFinisher ? '#fb7185' : h.isHeavy ? '#fdba74' : '#ffffff', dmgScale * (h.isFinisher ? 1.25 : h.isGuardBreak ? 1.2 : 1), 1, h.dmg);
          }
        } else {
          // Group into crisp readable crowd summary badge!
          let totalDmg = 0, cx = 0, cz = 0, cy = 0, hasGB = false, allGuard = true;
          for (const h of hits) {
            totalDmg += h.dmg;
            cx += h.x; cz += h.z; cy += h.y;
            if (h.isGuardBreak) hasGB = true;
            if (!h.isGuard) allGuard = false;
          }
          cx /= hits.length; cz /= hits.length; cy /= hits.length;
          const label = hits.length > 1 ? `${totalDmg} ×${hits.length}` : `${totalDmg}`;
          this._pushNumber(cx, cz, cy - 34, label, hasGB ? '#fde047' : allGuard ? '#93c5fd' : '#fdba74', dmgScale * (1.15 + Math.min(0.45, hits.length * 0.04)), hits.length, totalDmg);
          this.mergedThisTick += Math.max(0, hits.length - 1);
          this.mergedHitsTotal += Math.max(0, hits.length - 1);
        }
        this.events.damageNumber = dmgScale;
      }
    }

    _pushRing(x, z, y, maxRadius, color) {
      if (this.rings.length >= BUDGET.rings) {
        this.rings.shift();
      }
      this.rings.push({ x, z, y, radius: 10, maxRadius, color, life: 11, maxLife: 11 });
    }

    _pushNumber(x, z, y, text, color, scale, count, dmg) {
      if (this.numbers.length >= BUDGET.numbers) {
        // Evict lowest-priority (oldest non-aggregated) number first
        let evictIdx = 0;
        for (let i = 1; i < this.numbers.length; i++) {
          if (this.numbers[i].count <= this.numbers[evictIdx].count) {
            evictIdx = i;
            break;
          }
        }
        this.numbers.splice(evictIdx, 1);
      }
      const isFlat = scale <= 0.78;
      this.numbers.push({
        x: x + this.rng.range(-10, 10),
        z,
        y,
        vy: isFlat ? -28 : -118 - this.rng.range(0, 38),
        text,
        color,
        scale,
        count: count || 1,
        dmg: dmg || 0,
        life: isFlat ? 32 : 44,
        maxLife: isFlat ? 32 : 44,
        pop: isFlat ? 1 : 1.55
      });
    }

    _emitAfterimage(kind) {
      const limit = Math.round(HFL.eff(this.params, 'afterimage'));
      if (limit <= 0) return;
      const maxCap = Math.min(BUDGET.afterimages, limit);
      while (this.afterimages.length >= maxCap) {
        this.afterimages.shift();
      }
      const p = this.player;
      this.afterimages.push({
        x: p.x,
        z: p.z,
        y: p.y,
        facing: p.facing,
        moveId: p.moveId,
        moveFrame: p.moveFrame,
        bladeAngle: p.bladeAngle,
        squashX: p.squashX,
        squashY: p.squashY,
        kind,
        life: 10 + Math.round(limit * 0.6),
        maxLife: 10 + Math.round(limit * 0.6)
      });
      this.events.afterimage = Math.max(this.events.afterimage, limit);
    }

    _addDecal(x, z, dir, kind) {
      const decal = {
        x,
        z,
        dir,
        kind,
        len: kind === 'scorch' ? 68 : kind === 'shatter' ? 42 : this.rng.range(24, 46),
        alpha: kind === 'scorch' ? 0.55 : 0.42
      };
      if (this.decals.length < BUDGET.decals) {
        this.decals.push(decal);
      } else {
        this.decals[this.decalCursor] = decal;
        this.decalCursor = (this.decalCursor + 1) % BUDGET.decals;
      }
    }

    _updateEnemies(dt) {
      const p = this.player;
      const decalPct = HFL.eff(this.params, 'floorDecal');
      const count = this.enemies.length;

      for (let i = 0; i < count; i++) {
        const e = this.enemies[i];
        const def = HFL.ENEMY_TYPES[e.type];
        if (e.flashFrames > 0) e.flashFrames--;
        if (e.brokenTimer > 0) {
          e.brokenTimer--;
          if (e.brokenTimer === 0 && e.state !== 'dead') {
            e.broken = false;
            e.shieldHp = e.maxShieldHp;
          }
        }
        e.squashX += (1 - e.squashX) * Math.min(1, dt * 14);
        e.squashY += (1 - e.squashY) * Math.min(1, dt * 14);
        e.staggerAngle += (0 - e.staggerAngle) * Math.min(1, dt * 10);
        e.hitJolt *= 0.85;

        // Vertical gravity (launch & ground bounce)
        if (e.y > 0 || e.vy > 0) {
          e.vy -= GRAVITY * dt;
          e.y += e.vy * dt;
          if (e.y <= 0) {
            e.y = 0;
            if (Math.abs(e.vy) > 190) {
              e.vy = -e.vy * 0.3;
              const sq = HFL.eff(this.params, 'squashStretch');
              if (sq > 0) {
                e.squashX = Math.min(1.42, 1 + sq * 0.32);
                e.squashY = 1 / e.squashX;
              }
              if (decalPct > 0 && count <= 20) this._addDecal(e.x, e.z, Math.sign(e.vx) || 1, 'skid');
            } else {
              e.vy = 0;
            }
          }
        }

        // Horizontal friction / skid marks
        const friction = e.y > 1 ? 0.98 : 0.84;
        e.vx *= Math.pow(friction, dt * 60);
        e.vz *= Math.pow(0.84, dt * 60);

        if (Math.abs(e.vx) > 210 && e.y < 2 && decalPct > 0) {
          e.skidTick++;
          if (e.skidTick % (count > 25 ? 8 : 4) === 0 && this.rng.next() * 100 <= decalPct) {
            this._addDecal(e.x, e.z, Math.sign(e.vx), 'skid');
          }
        }

        if (e.state === 'dead') {
          e.deadTimer++;
          e.x += e.vx * dt;
          e.z += e.vz * dt;
          this._clampEnemyBounds(e, def);
          continue;
        }

        if (e.state === 'stagger') {
          e.stateTimer--;
          e.x += e.vx * dt;
          e.z += e.vz * dt;
          this._clampEnemyBounds(e, def);
          if (e.stateTimer <= 0 && e.y < 4) {
            e.state = 'approach';
          }
          continue;
        }

        // Active AI: approach, flank lightly, telegraph attack
        const dx = p.x - e.x;
        const dz = p.z - e.z;
        const dist = Math.hypot(dx, dz * 1.4);
        e.facing = dx >= 0 ? 1 : -1;
        e.animPhase += dt * (e.state === 'approach' ? 9 : 3);
        if (e.attackCooldown > 0) e.attackCooldown--;

        if (e.state === 'windup') {
          e.stateTimer--;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 10;
            // Quick poke if close and player isn't i-framing
            if (dist <= def.attackRange + 14 && Math.abs(dz) < 34 && p.invulnFrames <= 0) {
              p.hurtTimer = 10;
              p.flashFrames = 2;
              this.hitsTaken++;
              p.vx += e.facing * 90;
            }
          }
        } else if (e.state === 'attack') {
          e.stateTimer--;
          if (e.stateTimer <= 0) {
            e.state = 'approach';
            e.attackCooldown = def.attackCooldown + this.rng.int(-15, 25);
          }
        } else {
          // Move toward player in a readable formation
          const desiredX = def.attackRange * 0.86;
          if (Math.abs(dx) > desiredX || Math.abs(dz) > 22) {
            e.state = 'approach';
            const nx = dx / Math.max(1, Math.hypot(dx, dz));
            const nz = dz / Math.max(1, Math.hypot(dx, dz));
            const speedMult = this.scenario === 'comboShowcase' ? 0.25 : 1.0;
            e.vx += (nx * def.speed * speedMult - e.vx) * Math.min(1, dt * 6);
            e.vz += (nz * def.speed * 0.55 * speedMult - e.vz) * Math.min(1, dt * 6);
          } else if (e.attackCooldown <= 0 && this.scenario !== 'comboShowcase') {
            e.state = 'windup';
            e.stateTimer = def.attackWindup;
          }
        }

        e.x += e.vx * dt;
        e.z += e.vz * dt;
        this._clampEnemyBounds(e, def);
      }

      // Soft pairwise separation so 80 enemies form a readable crowd instead of one stack
      for (let i = 0; i < count; i++) {
        const a = this.enemies[i];
        if (a.state === 'dead') continue;
        const radA = HFL.ENEMY_TYPES[a.type].radius;
        for (let j = i + 1; j < count; j++) {
          const b = this.enemies[j];
          if (b.state === 'dead') continue;
          const radB = HFL.ENEMY_TYPES[b.type].radius;
          const dx = b.x - a.x;
          const dz = (b.z - a.z) * 1.45;
          const minDist = (radA + radB) * 0.82;
          const d2 = dx * dx + dz * dz;
          if (d2 < minDist * minDist && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const push = (minDist - d) * 0.18;
            const nx = dx / d;
            const nz = dz / d;
            a.x -= nx * push;
            b.x += nx * push;
            a.z = Math.max(this.zMin, Math.min(this.zMax, a.z - nz * push * 0.45));
            b.z = Math.max(this.zMin, Math.min(this.zMax, b.z + nz * push * 0.45));
          }
        }
      }
    }

    _clampEnemyBounds(e, def) {
      const lim = this.worldHalfW - def.radius - 10;
      if (e.x < -lim) {
        e.x = -lim;
        if (e.vx < -180) {
          e.vx = -e.vx * 0.35; // Wall rebound!
        } else {
          e.vx = 0;
        }
      } else if (e.x > lim) {
        e.x = lim;
        if (e.vx > 180) {
          e.vx = -e.vx * 0.35;
        } else {
          e.vx = 0;
        }
      }
      e.z = Math.max(this.zMin, Math.min(this.zMax, e.z));
    }

    _updateParticlesAndVFX(dt) {
      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life--;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.vy += 880 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        pt.rot += pt.vrot * dt;
        if (pt.y > 0) {
          pt.y = 0;
          pt.vy = -pt.vy * 0.35;
          pt.vx *= 0.65;
        }
      }

      // Rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life--;
        const t = 1 - r.life / r.maxLife;
        r.radius = 12 + (r.maxRadius - 12) * (1 - Math.pow(1 - t, 3));
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      // Smears
      for (let i = this.smears.length - 1; i >= 0; i--) {
        this.smears[i].life--;
        if (this.smears[i].life <= 0) this.smears.splice(i, 1);
      }

      // Afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life--;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }

      // Damage numbers
      for (let i = this.numbers.length - 1; i >= 0; i--) {
        const n = this.numbers[i];
        n.life--;
        n.y += n.vy * dt;
        n.vy += 280 * dt;
        if (n.vy > 18) n.vy = 18;
        n.pop += (1 - n.pop) * 0.28;
        if (n.life <= 0) this.numbers.splice(i, 1);
      }
    }

    _updateCamera(dt) {
      const c = this.camera;
      const p = this.player;
      const targetX = this.scenario === 'brawl80' ? p.x * 0.14 : p.x * 0.68 + p.facing * 42;
      c.x += (targetX - c.x) * Math.min(1, dt * 7);

      // Quadratic trauma falloff
      const shakeMax = HFL.eff(this.params, 'cameraShake');
      if (c.trauma > 0 && shakeMax > 0) {
        const mag = shakeMax * c.trauma * c.trauma;
        const n1 = HFL.hashSigned(this.tick, 17, 3);
        const n2 = HFL.hashSigned(this.tick, 31, 9);
        c.shakeX = n1 * mag + c.shakeDirX * mag * 0.35;
        c.shakeY = n2 * mag * 0.72 + c.shakeDirY * mag * 0.25;
        c.trauma = Math.max(0, c.trauma - dt * 3.8);
      } else {
        c.trauma = Math.max(0, c.trauma - dt * 5);
        c.shakeX = 0;
        c.shakeY = 0;
      }

      // Zoom punch spring back
      c.zoomBump *= Math.pow(0.8, dt * 60);
      c.zoom = 1 + c.zoomBump;
    }

    _updateScarf(dt) {
      const p = this.player;
      const anchorX = p.x - p.facing * 6;
      const anchorY = -46 + p.y;
      const sc = p.scarf;
      sc[0].x = anchorX;
      sc[0].y = anchorY;
      for (let i = 1; i < sc.length; i++) {
        const prev = sc[i - 1];
        const node = sc[i];
        // Subtle inertia + breeze trailing opposite velocity
        node.x += (-p.facing * 18 - p.vx * 0.08) * dt * 2.2;
        node.y += (Math.sin(this.elapsed * 9 + i) * 14 + 18) * dt;
        const dx = node.x - prev.x;
        const dy = node.y - prev.y;
        const dist = Math.hypot(dx, dy) || 1;
        const rest = 13;
        if (dist > rest) {
          node.x = prev.x + (dx / dist) * rest;
          node.y = prev.y + (dy / dist) * rest;
        }
      }
    }

    getBudgetStatus() {
      const aliveEnemies = this.enemies.reduce((acc, e) => acc + (e.state !== 'dead' ? 1 : 0), 0);
      return {
        enemiesAlive: aliveEnemies,
        particles: this.particles.length,
        particleCap: BUDGET.particles,
        numbers: this.numbers.length,
        numberCap: BUDGET.numbers,
        rings: this.rings.length,
        ringCap: BUDGET.rings,
        afterimages: this.afterimages.length,
        afterimageCap: BUDGET.afterimages,
        decals: this.decals.length,
        decalCap: BUDGET.decals,
        droppedThisTick: this.droppedThisTick,
        droppedTotal: this.droppedParticlesTotal,
        mergedThisTick: this.mergedThisTick,
        mergedTotal: this.mergedHitsTotal
      };
    }

    _captureSnapshot() {
      const p = this.player;
      const move = p.moveId ? HFL.MOVES[p.moveId] : null;
      const phase = move ? HFL.getMovePhase(move, Math.max(0, p.moveFrame - 1)) : 'idle';

      const snap = {
        tick: this.tick,
        elapsed: this.elapsed,
        scenario: this.scenario,
        worldHalfW: this.worldHalfW,
        hitstopRemaining: this.hitstopRemaining,
        timeScale: this.timeScale,
        moveId: p.moveId,
        moveFrame: p.moveFrame,
        phase,
        events: Object.assign({}, this.events),
        budget: this.getBudgetStatus(),
        player: {
          x: p.x, z: p.z, y: p.y, vx: p.vx, facing: p.facing,
          moveId: p.moveId, moveFrame: p.moveFrame,
          squashX: p.squashX, squashY: p.squashY,
          flashFrames: p.flashFrames, hurtTimer: p.hurtTimer,
          bladeAngle: p.bladeAngle, runPhase: p.runPhase,
          scarf: p.scarf.map((n) => ({ x: n.x, y: n.y })),
          bufferedAction: p.bufferedAction, bufferFrames: p.bufferFrames
        },
        camera: {
          x: this.camera.x,
          shakeX: this.camera.shakeX,
          shakeY: this.camera.shakeY,
          zoom: this.camera.zoom,
          trauma: this.camera.trauma
        },
        enemies: this.enemies.map((e) => ({
          id: e.id, type: e.type, x: e.x, z: e.z, y: e.y, facing: e.facing,
          hp: e.hp, maxHp: e.maxHp, shieldHp: e.shieldHp, maxShieldHp: e.maxShieldHp,
          broken: e.broken, state: e.state, stateTimer: e.stateTimer,
          flashFrames: e.flashFrames, flashColor: e.flashColor,
          staggerAngle: e.staggerAngle, squashX: e.squashX, squashY: e.squashY,
          hitJolt: e.hitJolt, deadTimer: e.deadTimer, animPhase: e.animPhase
        })),
        particles: this.particles.map((pt) => ({
          x: pt.x, z: pt.z, y: pt.y, vx: pt.vx, vy: pt.vy,
          size: pt.size, kind: pt.kind, color: pt.color, life: pt.life, maxLife: pt.maxLife, rot: pt.rot
        })),
        rings: this.rings.map((r) => ({
          x: r.x, z: r.z, y: r.y, radius: r.radius, maxRadius: r.maxRadius,
          color: r.color, life: r.life, maxLife: r.maxLife
        })),
        afterimages: this.afterimages.map((a) => ({
          x: a.x, z: a.z, y: a.y, facing: a.facing, moveId: a.moveId, moveFrame: a.moveFrame,
          bladeAngle: a.bladeAngle, squashX: a.squashX, squashY: a.squashY,
          kind: a.kind, life: a.life, maxLife: a.maxLife
        })),
        smears: this.smears.map((s) => ({
          x: s.x, z: s.z, y: s.y, facing: s.facing, a0: s.a0, a1: s.a1,
          radius: s.radius, color: s.color, life: s.life, maxLife: s.maxLife, thickness: s.thickness
        })),
        numbers: this.numbers.map((n) => ({
          x: n.x, z: n.z, y: n.y, text: n.text, color: n.color,
          scale: n.scale, count: n.count, life: n.life, maxLife: n.maxLife, pop: n.pop
        })),
        decals: this.decals.map((d) => ({
          x: d.x, z: d.z, dir: d.dir, kind: d.kind, len: d.len, alpha: d.alpha
        })),
        stats: {
          totalDamageDealt: this.totalDamageDealt,
          totalHits: this.totalHits,
          guardCount: this.guardCount,
          guardBreakCount: this.guardBreakCount,
          defeatedCount: this.defeatedCount,
          hitsTaken: this.hitsTaken
        }
      };

      this.snapshots.push(snap);
      if (this.snapshots.length > SNAPSHOT_CAP) {
        this.snapshots.shift();
      }
      this.latestSnapshot = snap;
    }

    getSnapshotAt(index) {
      if (this.snapshots.length === 0) return this.latestSnapshot;
      const clamped = Math.max(0, Math.min(this.snapshots.length - 1, index));
      return this.snapshots[clamped];
    }
  }

  HFL.Simulation = Simulation;
  HFL.FIXED_DT = FIXED_DT;
  HFL.BUDGET = BUDGET;
})((window.HFL = window.HFL || {}));
