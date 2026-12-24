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
