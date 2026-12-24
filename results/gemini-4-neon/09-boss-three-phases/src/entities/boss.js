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
