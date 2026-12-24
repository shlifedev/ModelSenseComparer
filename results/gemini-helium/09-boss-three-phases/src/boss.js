(function (S) {
  'use strict';

  const C = S.CONFIG;
  const U = S.utils;

  class BossController {
    constructor(game) {
      this.g = game;
      this.reset(1);
    }

    reset(phase) {
      this.phase = phase || 1;
      this.x = 220;
      this.y = C.P1_GROUND_Y - 78;
      this.vx = 0;
      this.vy = 0;
      this.facing = -1;
      this.angle = 0; // visual tilt / Phase III wall orientation
      this.targetAngle = 0;
      this.hp = C.BOSS_MAX_HP;
      this.displayHp = C.BOSS_MAX_HP;
      this.posture = 0;
      this.hurtW = 66;
      this.hurtH = 148;

      this.state = 'IDLE'; // IDLE, CHASE, ATTACK, RECOIL, STAGGER, TRANSITION, LAST_STAND, DEAD
      this.stateTimer = 0.8;
      this.pattern = null;
      this.patternStep = 0;
      this.patternTime = 0;
      this.patternCooldown = 0.7;
      this.lastPatternName = '';
      this.attackCount = 0;
      this.hitFlash = 0;
      this.weaponAngle = -0.6;
      this.weaponRaise = 0;
      this.cloakPhase = 0;
      this.haloAngle = 0;
      this.eyeFlare = 0;
      this.attackFiredFlags = Object.create(null);

      // Phase III gravity shift scheduler
      this.gravShiftTimer = 9.0;
      this.gravPendingNext = null;
      this.gravShiftTelegraph = 0; // 0..1 countdown before flip

      // Mantle Verlet-style chain
      this.mantleNodes = [];
      for (let i = 0; i < 8; i++) this.mantleNodes.push({ x: this.x, y: this.y + i * 16 });
    }

    getHurtbox() {
      // Slightly rotated hurtbox center approximated for Phase III wall orientation
      const isSide = this.phase === 3 && (this.g.gravIndex === 1 || this.g.gravIndex === 3);
      return {
        x: this.x,
        y: this.y,
        w: isSide ? this.hurtH : this.hurtW,
        h: isSide ? this.hurtW : this.hurtH,
      };
    }

    takeDamage(amount, postureAmt, isHeavy) {
      if (this.state === 'TRANSITION' || this.state === 'DEAD') return 0;
      if (this.state === 'LAST_STAND') return 0;

      // Phase-threshold clamp so HP lands cleanly for seamless transitions!
      let nextHp = this.hp - amount;
      if (this.phase === 1 && nextHp <= C.PHASE_2_HP) {
        this.hp = C.PHASE_2_HP;
        this.hitFlash = 1.0;
        this.g.beginPhaseTransition(2);
        return amount;
      }
      if (this.phase === 2 && nextHp <= C.PHASE_3_HP) {
        this.hp = C.PHASE_3_HP;
        this.hitFlash = 1.0;
        this.g.beginPhaseTransition(3);
        return amount;
      }
      if (this.phase === 3 && nextHp <= 0) {
        this.hp = 1; // Trigger Last Stand seal break for the glorious Final Blow!
        this.hitFlash = 1.0;
        this.g.beginLastStand();
        return amount;
      }

      this.hp = Math.max(1, nextHp);
      this.hitFlash = Math.max(this.hitFlash, isHeavy ? 0.9 : 0.45);
      this.posture = Math.min(C.BOSS_MAX_POSTURE, this.posture + (postureAmt || 0));

      if (this.posture >= C.BOSS_MAX_POSTURE && this.state !== 'STAGGER') {
        this.triggerStagger();
      }
      return amount;
    }

    triggerStagger() {
      this.state = 'STAGGER';
      this.stateTimer = 2.35;
      this.pattern = null;
      this.posture = 0;
      this.vx *= 0.25;
      this.vy *= 0.25;
      this.g.hazards.length = 0;
      this.g.audio.sfxStaggerBreak();
      this.g.applyImpact('HEAVY', this.x, this.y);
      this.g.spawnFloatingTag(this.x, this.y - 95, '자세 붕괴!', '#ffd36b', 1.35);
      this.g.spawnShockwave(this.x, this.y, 18, 220, '#ffd36b', 0.48, 5);
    }

    onParried(parryHitX, parryHitY, isHeavyRecoil) {
      const postureGain = isHeavyRecoil ? 36 : 26;
      this.posture = Math.min(C.BOSS_MAX_POSTURE, this.posture + postureGain);
      this.hitFlash = 0.85;

      // Visibly recoil the boss backward away from the player!
      if (this.phase === 1) {
        const pushDir = this.x >= this.g.player.x ? 1 : -1;
        this.vx = pushDir * (isHeavyRecoil ? 280 : 185);
      } else if (this.phase === 2) {
        const ang = Math.atan2(this.y - this.g.player.y, this.x - this.g.player.x);
        this.vx += Math.cos(ang) * 260;
        this.vy += Math.sin(ang) * 220;
      } else if (this.phase === 3) {
        const basis = C.GRAVITIES[this.g.gravIndex];
        const tx = -basis.uy, ty = basis.ux;
        const proj = (this.x - this.g.player.x) * tx + (this.y - this.g.player.y) * ty;
        const dir = proj >= 0 ? 1 : -1;
        this.vx += tx * dir * 240;
        this.vy += ty * dir * 240;
      }

      if (this.posture >= C.BOSS_MAX_POSTURE) {
        this.triggerStagger();
      } else if (isHeavyRecoil) {
        this.state = 'RECOIL';
        this.stateTimer = 0.52;
        this.pattern = null;
      }
    }

    update(dt) {
      this.displayHp = U.damp(this.displayHp, this.hp, 6.5, dt);
      this.hitFlash = Math.max(0, this.hitFlash - dt * 5.2);
      this.haloAngle += dt * (this.phase === 1 ? 0.55 : this.phase === 2 ? 1.45 : 2.1);
      this.cloakPhase += dt * (this.phase === 2 ? 9.5 : 4.2);
      this.eyeFlare = U.damp(this.eyeFlare, this.state === 'ATTACK' ? 1 : 0.3, 8, dt);

      if (this.state === 'TRANSITION' || this.state === 'DEAD' || this.state === 'LAST_STAND') {
        this._updateMantle(dt);
        return;
      }

      const p = this.g.player;
      // Face player along active tangent
      if (this.phase === 3) {
        const grav = C.GRAVITIES[this.g.gravIndex];
        this.targetAngle = grav.angle;
        this.angle = U.angleLerp(this.angle, this.targetAngle, 1 - Math.exp(-8 * dt));
        const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
        const rel = (p.x - this.x) * tx + (p.y - this.y) * ty;
        if (Math.abs(rel) > 10 && this.state !== 'ATTACK') this.facing = rel >= 0 ? 1 : -1;
      } else {
        this.angle = U.angleLerp(this.angle, this.phase === 2 ? U.clamp(this.vx * 0.0005, -0.32, 0.32) : 0, 1 - Math.exp(-8 * dt));
        if (this.state !== 'ATTACK' && Math.abs(p.x - this.x) > 8) {
          this.facing = p.x >= this.x ? 1 : -1;
        }
      }

      if (this.state === 'RECOIL') {
        this.stateTimer -= dt;
        this.weaponAngle = U.damp(this.weaponAngle, -1.6 * this.facing, 12, dt);
        this._applyPhysics(dt);
        if (this.stateTimer <= 0) {
          this.state = 'IDLE';
          this.stateTimer = 0.25;
        }
        this._updateMantle(dt);
        return;
      }

      if (this.state === 'STAGGER') {
        this.stateTimer -= dt;
        this.weaponAngle = U.damp(this.weaponAngle, 1.3 * this.facing, 10, dt);
        this.posture = Math.max(0, this.posture - dt * 10);
        this._applyPhysics(dt);
        if (this.stateTimer <= 0) {
          this.state = 'IDLE';
          this.stateTimer = 0.35;
        }
        this._updateMantle(dt);
        return;
      }

      // Passive posture decay slightly during long idle
      if (this.state !== 'ATTACK') {
        this.posture = Math.max(0, this.posture - dt * 2.2);
      }

      // Phase III periodic Gravity Shift scheduler (always counts down so player experiences all 4 walls!)
      if (this.phase === 3) {
        this.gravShiftTimer -= dt;
        if (this.gravShiftTimer <= 1.35 && this.gravPendingNext === null) {
          this.gravPendingNext = (this.g.gravIndex + 1) % 4;
          this.g.audio.sfxTelegraphUnblock();
          this.g.spawnFloatingTag(0, -145, '중력 전복 예고!', '#ffcf6b', 1.25);
        }
        if (this.gravPendingNext !== null) {
          this.gravShiftTelegraph = U.clamp(1 - this.gravShiftTimer / 1.35, 0, 1);
          if (this.gravShiftTimer <= 0 && this.state !== 'ATTACK') {
            this.g.shiftGravityTo(this.gravPendingNext);
            this.gravPendingNext = null;
            this.gravShiftTelegraph = 0;
            this.gravShiftTimer = U.rand(9.5, 11.5);
          }
        }
      }

      if (this.state === 'IDLE' || this.state === 'CHASE') {
        this.stateTimer -= dt;
        this.weaponAngle = U.damp(this.weaponAngle, -0.45 + Math.sin(this.g.elapsed * 2.4) * 0.1, 8, dt);
        this.weaponRaise = U.damp(this.weaponRaise, 0, 8, dt);
        this._moveIdle(dt);
        if (this.stateTimer <= 0) {
          this._pickAndStartAttack();
        }
      } else if (this.state === 'ATTACK') {
        this.patternTime += dt;
        this._updateAttack(dt);
      }

      this._applyPhysics(dt);
      this._updateMantle(dt);
    }

    _moveIdle(dt) {
      const p = this.g.player;
      if (this.phase === 1) {
        const dx = p.x - this.x;
        const desiredDist = 175;
        const move = Math.abs(dx) > desiredDist ? U.sign(dx) * 145 : Math.abs(dx) < 95 ? -U.sign(dx) * 90 : 0;
        this.vx = U.damp(this.vx, move, 6, dt);
      } else if (this.phase === 2) {
        // Graceful aerial circling in the wind shaft
        const tx = U.clamp(p.x + Math.sin(this.g.elapsed * 1.1) * 260, -390, 390);
        const ty = U.clamp(-90 + Math.cos(this.g.elapsed * 1.4) * 105, -200, 120);
        this.vx = U.damp(this.vx, (tx - this.x) * 2.3, 4.5, dt);
        this.vy = U.damp(this.vy, (ty - this.y) * 2.3, 4.5, dt);
      } else if (this.phase === 3) {
        const grav = C.GRAVITIES[this.g.gravIndex];
        const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
        const rel = (p.x - this.x) * tx + (p.y - this.y) * ty;
        const targetSpeed = Math.abs(rel) > 190 ? U.sign(rel) * 165 : Math.abs(rel) < 90 ? -U.sign(rel) * 95 : 0;
        const vNorm = this.vx * grav.gx + this.vy * grav.gy;
        this.vx = tx * targetSpeed + grav.gx * vNorm;
        this.vy = ty * targetSpeed + grav.gy * vNorm;
      }
    }

    _applyPhysics(dt) {
      if (this.phase === 1) {
        this.vx *= Math.pow(0.06, dt);
        this.x += this.vx * dt;
        this.x = U.clamp(this.x, C.P1_MIN_X + 55, C.P1_MAX_X - 55);
        this.vy += C.PLAYER_GRAVITY * 0.85 * dt;
        this.y += this.vy * dt;
        const floorY = C.P1_GROUND_Y - 78;
        if (this.y > floorY) { this.y = floorY; this.vy = 0; }
      } else if (this.phase === 2) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= Math.pow(0.28, dt);
        this.vy *= Math.pow(0.28, dt);
        this.x = U.clamp(this.x, C.P2_MIN_X + 45, C.P2_MAX_X - 45);
        this.y = U.clamp(this.y, C.P2_MIN_Y + 45, C.P2_MAX_Y - 45);
      } else if (this.phase === 3) {
        const grav = C.GRAVITIES[this.g.gravIndex];
        const hover = this.pattern === 'CORONA_BEAM' || this.pattern === 'CLOCK_BARRAGE';
        if (!hover) {
          this.vx += grav.gx * 1250 * dt;
          this.vy += grav.gy * 1250 * dt;
        }
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        const padX = 56, padY = 56;
        const minX = -C.P3_HALF_W + (grav.gx === -1 ? 76 : padX);
        const maxX =  C.P3_HALF_W - (grav.gx ===  1 ? 76 : padX);
        const minY = -C.P3_HALF_H + (grav.gy === -1 ? 76 : padY);
        const maxY =  C.P3_HALF_H - (grav.gy ===  1 ? 76 : padY);
        if (this.x < minX) { this.x = minX; if (this.vx < 0) this.vx = 0; }
        if (this.x > maxX) { this.x = maxX; if (this.vx > 0) this.vx = 0; }
        if (this.y < minY) { this.y = minY; if (this.vy < 0) this.vy = 0; }
        if (this.y > maxY) { this.y = maxY; if (this.vy > 0) this.vy = 0; }
        // friction along tangent
        const dampF = Math.pow(0.22, dt);
        if (grav.gx !== 0) this.vy *= dampF;
        else this.vx *= dampF;
      }
    }

    _updateMantle(dt) {
      const grav = this.phase === 3 ? C.GRAVITIES[this.g.gravIndex] : { gx: 0, gy: this.phase === 2 ? -1.4 : 1 };
      let ax = this.x - this.facing * 12;
      let ay = this.y - 36;
      if (this.phase === 3) {
        // Anchor cleanly at shoulder facing away from floor, fluttering inward along wall
        ax = this.x + grav.ux * 10 - Math.cos(this.angle) * this.facing * 14;
        ay = this.y + grav.uy * 10 - Math.sin(this.angle) * this.facing * 14;
      }
      this.mantleNodes[0].x = ax;
      this.mantleNodes[0].y = ay;
      for (let i = 1; i < this.mantleNodes.length; i++) {
        const n = this.mantleNodes[i];
        const prev = this.mantleNodes[i - 1];
        const flutter = Math.sin(this.cloakPhase + i * 0.75) * (this.phase === 2 ? 120 : 32);
        if (this.phase === 3) {
          // Drift gently inward/behind shoulder rather than piercing straight into the stone wall
          n.x += (-Math.cos(this.angle) * this.facing * 95 + grav.ux * 22 + flutter * grav.gy) * dt;
          n.y += (-Math.sin(this.angle) * this.facing * 95 + grav.uy * 22 + flutter * grav.gx) * dt;
        } else {
          n.x += (grav.gx * 240 - this.facing * 65 + (this.phase === 2 ? flutter : flutter * 0.4)) * dt;
          n.y += (grav.gy * 260 + (this.phase === 2 ? -220 : flutter * 0.15)) * dt;
        }
        const dx = n.x - prev.x, dy = n.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        const seg = 18;
        if (d > seg) {
          n.x = prev.x + (dx / d) * seg;
          n.y = prev.y + (dy / d) * seg;
        }
        if (this.phase === 3) {
          n.x = U.clamp(n.x, -C.P3_HALF_W + 10, C.P3_HALF_W - 10);
          n.y = U.clamp(n.y, -C.P3_HALF_H + 10, C.P3_HALF_H - 10);
        }
      }
    }

    _pickAndStartAttack() {
      const pools = {
        1: ['HALBERD_SWEEP', 'OVERHEAD_SLAM', 'TRIPLE_THRUST', 'BELL_WAVE', 'PILLAR_SHATTER'],
        2: ['TWIN_PENDULUM', 'DIVING_TALON', 'SPIRAL_HALO', 'METEOR_PILLARS', 'ABYSS_RING'],
        3: ['ECLIPSE_CLEAVE', 'CLOCK_BARRAGE', 'PENDULUM_EXEC', 'CORONA_BEAM'],
      };
      const pool = pools[this.phase] || pools[1];
      let candidates = pool.filter((name) => name !== this.lastPatternName);
      // Guarantee varied parryable rhythm early in each phase!
      if (this.attackCount === 0) {
        candidates = [pool[0]];
      }
      const next = U.pick(candidates);
      this.startPattern(next);
    }

    startPattern(name) {
      this.pattern = name;
      this.lastPatternName = name;
      this.patternStep = 0;
      this.patternTime = 0;
      this.attackFiredFlags = Object.create(null);
      this.state = 'ATTACK';
      this.attackCount++;
      this.facing = this.g.player.x >= this.x ? 1 : -1;
      if (this.phase === 3) {
        const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
        const rel = (this.g.player.x - this.x) * tx + (this.g.player.y - this.y) * ty;
        this.facing = rel >= 0 ? 1 : -1;
      }
    }

    _once(key) {
      if (this.attackFiredFlags[key]) return false;
      this.attackFiredFlags[key] = true;
      return true;
    }

    _finishAttack(cooldown) {
      this.pattern = null;
      this.state = 'IDLE';
      this.stateTimer = cooldown || 0.72;
    }

    _updateAttack(dt) {
      const t = this.patternTime;
      const p = this.g.player;
      const g = this.g;

      switch (this.pattern) {
        // ==================== PHASE I: GROUNDED BRIDGE ====================
        case 'HALBERD_SWEEP': {
          // Crisp single wide parryable sweep with clear amber arc telegraph
          if (this._once('tel')) {
            this.facing = p.x >= this.x ? 1 : -1;
            g.audio.sfxTelegraphParry();
            const hx = this.x + this.facing * 120;
            g.addHazard({
              id: 'sweep',
              shape: { type: 'obb', x: hx, y: C.P1_GROUND_Y - 58, w: 235, h: 92, angle: -0.05 * this.facing },
              parryable: true, damage: 16, telegraph: 0.62, active: 0.16,
              ownerAttack: 'HALBERD_SWEEP', label: '횡베기',
            });
          }
          if (t < 0.62) {
            this.weaponAngle = U.lerp(-0.4, -2.35 * this.facing, U.easeOutCubic(t / 0.62));
            if (t > 0.35) this.vx = this.facing * 160;
          } else if (t < 0.80) {
            const k = (t - 0.62) / 0.18;
            this.weaponAngle = U.lerp(-2.35 * this.facing, 0.95 * this.facing, U.easeOutExpo(k));
            if (this._once('sw')) g.audio.sfxSlash(3);
          } else if (t > 1.32) {
            this._finishAttack(0.68);
          }
          break;
        }

        case 'OVERHEAD_SLAM': {
          if (this._once('tel')) {
            this.facing = p.x >= this.x ? 1 : -1;
            g.audio.sfxTelegraphParry();
            this.vy = -460;
            this.targetSlamX = U.clamp(p.x, C.P1_MIN_X + 110, C.P1_MAX_X - 110);
          }
          if (t < 0.72) {
            this.x = U.damp(this.x, this.targetSlamX - this.facing * 75, 5.5, dt);
            this.weaponAngle = U.lerp(0, -Math.PI * 0.55, U.easeOutCubic(t / 0.72));
            this.weaponRaise = U.clamp(t / 0.5, 0, 1);
            if (t > 0.12 && this._once('haz')) {
              g.addHazard({
                shape: { type: 'rect', x: this.targetSlamX, y: C.P1_GROUND_Y - 125, w: 120, h: 250 },
                parryable: true, damage: 20, telegraph: 0.62, active: 0.16,
                label: '수직 강타',
              });
            }
          } else if (t >= 0.72 && this._once('hit')) {
            this.vy = 980;
            this.weaponAngle = 0.25 * this.facing;
            this.weaponRaise = 0;
            g.applyImpact('HEAVY', this.targetSlamX, C.P1_GROUND_Y - 10);
            g.audio.sfxShatter();
            g.spawnShockwave(this.targetSlamX, C.P1_GROUND_Y - 4, 24, 185, C.COLORS.PARRY, 0.36, 5);
            g.spawnDebris(this.targetSlamX, C.P1_GROUND_Y, 16, '#8b95a8');
            // Dual traveling low rings (jumpable or parryable!)
            [-1, 1].forEach((dir) => {
              g.addProjectile({
                x: this.targetSlamX + dir * 28, y: C.P1_GROUND_Y - 26,
                vx: dir * 420, vy: 0, r: 22, parryable: true, damage: 14, life: 1.6, kind: 'WAVE',
              });
            });
          } else if (t > 1.38) {
            this._finishAttack(0.76);
          }
          break;
        }

        case 'TRIPLE_THRUST': {
          // Signature Sekiro-style rhythmic 3-hit chain parry!! D5 -> F5 -> A5!
          const times = [0.58, 1.08, 1.58];
          if (this._once('init')) this.facing = p.x >= this.x ? 1 : -1;
          for (let i = 0; i < 3; i++) {
            const st = times[i];
            if (t >= st - 0.44 && this._once('t' + i)) {
              this.facing = p.x >= this.x ? 1 : -1;
              g.audio.sfxTelegraphParry();
              const reach = i === 2 ? 270 : 210;
              g.addHazard({
                shape: { type: 'capsule', x1: this.x + this.facing * 24, y1: C.P1_GROUND_Y - 56, x2: this.x + this.facing * reach, y2: C.P1_GROUND_Y - 56, r: i === 2 ? 32 : 24 },
                parryable: true, damage: i === 2 ? 18 : 13, telegraph: 0.44, active: 0.14,
                heavyParry: i === 2, label: `연격 ${i + 1}`,
              });
            }
            if (t >= st && this._once('s' + i)) {
              this.vx = this.facing * (i === 2 ? 420 : 280);
              this.weaponAngle = 0.0;
              g.audio.sfxSlash(i + 1);
            }
          }
          if (t < 1.9) {
            const phase = Math.sin(t * 14);
            this.weaponAngle = -0.22 * this.facing + phase * 0.12;
          }
          if (t > 2.25) this._finishAttack(0.84);
          break;
        }

        case 'BELL_WAVE': {
          if (this._once('tel')) {
            this.facing = p.x >= this.x ? 1 : -1;
            g.audio.sfxTelegraphParry();
          }
          this.weaponAngle = U.lerp(-0.4, -1.6, U.clamp(t / 0.55, 0, 1));
          if (t >= 0.58 && this._once('wave1')) {
            g.audio.sfxSlash(2);
            g.spawnShockwave(this.x + this.facing * 50, C.P1_GROUND_Y - 70, 16, 130, C.COLORS.PARRY, 0.35, 4);
            g.addProjectile({
              x: this.x + this.facing * 55, y: C.P1_GROUND_Y - 40,
              vx: this.facing * 500, vy: 0, r: 30, parryable: true, damage: 15, life: 2.2, kind: 'BELL',
            });
          }
          if (t >= 1.05 && this._once('wave2')) {
            g.audio.sfxTelegraphParry();
            g.addProjectile({
              x: this.x + this.facing * 55, y: C.P1_GROUND_Y - 40,
              vx: this.facing * 600, vy: 0, r: 30, parryable: true, damage: 15, life: 2.2, kind: 'BELL',
            });
          }
          if (t > 1.72) this._finishAttack(0.72);
          break;
        }

        case 'PILLAR_SHATTER': {
          // UNPARRYABLE crimson ground eruption -> forces jump/dodge!
          if (this._once('tel')) {
            g.audio.sfxTelegraphUnblock();
            this.weaponRaise = 1;
            const px = p.x;
            const offsets = [-190, 0, 190];
            offsets.forEach((off, idx) => {
              const rx = U.clamp(px + off, C.P1_MIN_X + 60, C.P1_MAX_X - 60);
              g.addHazard({
                shape: { type: 'rect', x: rx, y: C.P1_GROUND_Y - 120, w: 68, h: 240 },
                parryable: false, damage: 19, telegraph: 0.72 + idx * 0.14, active: 0.24,
                label: '붕괴파 (회피)',
              });
            });
          }
          if (t >= 0.72 && this._once('boom')) {
            g.applyImpact('HEAVY', this.x, C.P1_GROUND_Y);
            g.spawnDebris(p.x, C.P1_GROUND_Y, 24, '#ff5274');
          }
          if (t > 1.55) {
            this.weaponRaise = 0;
            this._finishAttack(0.78);
          }
          break;
        }

        // ==================== PHASE II: ABYSSAL FREE-FALL ====================
        case 'TWIN_PENDULUM': {
          if (this._once('tel')) {
            g.audio.sfxTelegraphParry();
            const side = p.x >= 0 ? -1 : 1;
            this.x = side * 430;
            this.y = U.clamp(p.y, -190, 150);
            this.facing = -side;
            this.slashY = this.y;
            g.addHazard({
              shape: { type: 'capsule', x1: -480, y1: this.slashY, x2: 480, y2: this.slashY, r: 30 },
              parryable: true, damage: 16, telegraph: 0.68, active: 0.16, heavyParry: true,
              label: '쌍진자 교차',
            });
          }
          if (t >= 0.68 && this._once('dash')) {
            this.vx = this.facing * 1350;
            g.audio.sfxSlash(3);
            g.spawnAfterimage(this.x, this.y, this.facing, this.angle, C.COLORS.PARRY, true);
          }
          if (t > 1.38) this._finishAttack(0.66);
          break;
        }

        case 'DIVING_TALON': {
          if (this._once('tel')) {
            g.audio.sfxTelegraphParry();
            const ang = Math.atan2(p.y - this.y, p.x - this.x);
            this.diveAngle = ang;
            this.x = U.clamp(p.x - Math.cos(ang) * 320, C.P2_MIN_X + 60, C.P2_MAX_X - 60);
            this.y = U.clamp(p.y - Math.sin(ang) * 260, C.P2_MIN_Y + 60, C.P2_MAX_Y - 60);
            const x2 = this.x + Math.cos(ang) * 680;
            const y2 = this.y + Math.sin(ang) * 680;
            g.addHazard({
              shape: { type: 'capsule', x1: this.x, y1: this.y, x2, y2, r: 32 },
              parryable: true, damage: 18, telegraph: 0.62, active: 0.18, heavyParry: true,
              label: '강하섬',
            });
          }
          if (t >= 0.62 && t < 0.88) {
            this.vx = Math.cos(this.diveAngle) * 1120;
            this.vy = Math.sin(this.diveAngle) * 1120;
            if (this._once('dsfx')) g.audio.sfxSlash(3);
            if (Math.random() < 0.6) g.spawnAfterimage(this.x, this.y, this.facing, this.angle, C.COLORS.PARRY, true);
          }
          if (t > 1.35) this._finishAttack(0.70);
          break;
        }

        case 'SPIRAL_HALO': {
          if (this._once('tel')) {
            g.audio.sfxTelegraphParry();
          }
          this.x = U.damp(this.x, 0, 4, dt);
          this.y = U.damp(this.y, -45, 4, dt);
          if (t >= 0.52 && this._once('fire1')) {
            const count = 6;
            const base = Math.atan2(p.y - this.y, p.x - this.x);
            for (let i = 0; i < count; i++) {
              const a = base + (i / count) * Math.PI * 2;
              g.addProjectile({
                x: this.x + Math.cos(a) * 44, y: this.y + Math.sin(a) * 44,
                vx: Math.cos(a) * 390, vy: Math.sin(a) * 390,
                r: 22, parryable: true, damage: 14, life: 2.6, kind: 'HALO',
              });
            }
            g.audio.sfxSlash(2);
          }
          if (t >= 1.15 && this._once('fire2')) {
            const base = Math.atan2(p.y - this.y, p.x - this.x) + 0.25;
            for (let i = 0; i < 6; i++) {
              const a = base + (i / 6) * Math.PI * 2;
              g.addProjectile({
                x: this.x + Math.cos(a) * 44, y: this.y + Math.sin(a) * 44,
                vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
                r: 22, parryable: true, damage: 14, life: 2.6, kind: 'HALO',
              });
            }
            g.audio.sfxTelegraphParry();
          }
          if (t > 1.85) this._finishAttack(0.75);
          break;
        }

        case 'METEOR_PILLARS': {
          // UNPARRYABLE crimson vertical danger lanes!
          if (this._once('tel')) {
            g.audio.sfxTelegraphUnblock();
            const safeSlot = U.randInt(0, 3);
            const xs = [-360, -120, 120, 360];
            xs.forEach((laneX, idx) => {
              if (idx === safeSlot) return;
              g.addHazard({
                shape: { type: 'rect', x: laneX, y: -15, w: 92, h: 520 },
                parryable: false, damage: 20, telegraph: 0.85, active: 0.26,
                label: '추락 석주',
              });
            });
          }
          if (t >= 0.85 && this._once('fall')) {
            g.applyImpact('HEAVY', 0, 0);
            g.audio.sfxShatter();
            g.spawnDebris(0, 240, 26, '#c87e52');
          }
          if (t > 1.55) this._finishAttack(0.74);
          break;
        }

        case 'ABYSS_RING': {
          // Expanding ring with clear bright safe gap toward player flank
          if (this._once('tel')) {
            g.audio.sfxTelegraphUnblock();
            this.ringGapAngle = Math.atan2(p.y - this.y, p.x - this.x) + U.rand(-0.55, 0.55);
            g.addRingWave(this.x, this.y, 40, 560, 0.72, 34, this.ringGapAngle, 0.62, false, 18);
          }
          if (t > 1.45) this._finishAttack(0.70);
          break;
        }

        // ==================== PHASE III: TILTED-GRAVITY CLOCKFACE ====================
        case 'ECLIPSE_CLEAVE': {
          // Wide golden parryable sweep aligned perpendicular to the active wall!
          if (this._once('tel')) {
            g.audio.sfxTelegraphParry();
            const grav = C.GRAVITIES[g.gravIndex];
            const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
            const rel = (p.x - this.x) * tx + (p.y - this.y) * ty;
            this.facing = rel >= 0 ? 1 : -1;
            const cx = this.x + tx * this.facing * 125;
            const cy = this.y + ty * this.facing * 125;
            g.addHazard({
              shape: { type: 'obb', x: cx, y: cy, w: 250, h: 108, angle: this.angle },
              parryable: true, damage: 18, telegraph: 0.58, active: 0.16, heavyParry: true,
              label: '일식 대검참',
            });
          }
          if (t < 0.58) {
            this.weaponAngle = U.lerp(-0.4, -2.5 * this.facing, U.easeOutCubic(t / 0.58));
          } else if (t >= 0.58 && this._once('sw')) {
            g.audio.sfxSlash(3);
            this.weaponAngle = 1.0 * this.facing;
          }
          if (t > 1.28) this._finishAttack(0.62);
          break;
        }

        case 'CLOCK_BARRAGE': {
          // 3 detached floating brass clock-hands fire directly at player on beat (chain parry!)
          const fireTimes = [0.58, 1.06, 1.54];
          this.x = U.damp(this.x, 0, 3.2, dt);
          this.y = U.damp(this.y, 0, 3.2, dt);
          for (let i = 0; i < 3; i++) {
            const ft = fireTimes[i];
            if (t >= ft - 0.45 && this._once('cb_tel_' + i)) {
              g.audio.sfxTelegraphParry();
              const ox = U.rand(-240, 240), oy = U.rand(-160, 160);
              const sx = ox, sy = oy;
              const ang = Math.atan2(p.y - sy, p.x - sx);
              g.addHazard({
                shape: { type: 'capsule', x1: sx, y1: sy, x2: sx + Math.cos(ang) * 900, y2: sy + Math.sin(ang) * 900, r: 22 },
                parryable: true, damage: 15, telegraph: 0.45, active: 0.14,
                label: `시침 ${i + 1}`,
              });
              this['_cb_' + i] = { sx, sy, ang };
            }
            if (t >= ft && this._once('cb_go_' + i)) {
              g.audio.sfxSlash(i + 1);
            }
          }
          if (t > 2.15) this._finishAttack(0.70);
          break;
        }

        case 'PENDULUM_EXEC': {
          // Signature Phase III combo: parryable dash cleave -> parryable shock ring!
          if (this._once('tel1')) {
            g.audio.sfxTelegraphParry();
            const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
            const rel = (p.x - this.x) * tx + (p.y - this.y) * ty;
            this.facing = rel >= 0 ? 1 : -1;
            const cx = this.x + tx * this.facing * 145;
            const cy = this.y + ty * this.facing * 145;
            g.addHazard({
              shape: { type: 'obb', x: cx, y: cy, w: 280, h: 96, angle: this.angle },
              parryable: true, damage: 17, telegraph: 0.56, active: 0.15,
              label: '종말 1타',
            });
          }
          if (t >= 0.56 && this._once('go1')) {
            const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
            this.vx += tx * this.facing * 320;
            this.vy += ty * this.facing * 320;
            g.audio.sfxSlash(3);
          }
          if (t >= 0.96 && this._once('tel2')) {
            g.audio.sfxTelegraphParry();
            const grav = C.GRAVITIES[g.gravIndex];
            const tx = Math.cos(this.angle), ty = Math.sin(this.angle);
            [-1, 1].forEach((dir) => {
              g.addProjectile({
                x: this.x + tx * dir * 34, y: this.y + ty * dir * 34,
                vx: tx * dir * 480, vy: ty * dir * 480,
                r: 28, parryable: true, damage: 16, life: 1.9, kind: 'WAVE',
              });
            });
            g.spawnShockwave(this.x, this.y, 18, 175, C.COLORS.PARRY, 0.36, 5);
          }
          if (t > 1.72) this._finishAttack(0.82);
          break;
        }

        case 'CORONA_BEAM': {
          // Colossal UNPARRYABLE eclipse laser beam sweeping the active surface!
          if (this._once('tel')) {
            g.audio.sfxTelegraphUnblock();
            const grav = C.GRAVITIES[g.gravIndex];
            const horiz = grav.gy !== 0; // floor/ceiling -> horizontal sweep near wall
            const bx = horiz ? 0 : (grav.gx === 1 ? C.P3_HALF_W - 60 : -C.P3_HALF_W + 60);
            const by = horiz ? (grav.gy === 1 ? C.P3_HALF_H - 60 : -C.P3_HALF_H + 60) : 0;
            const bw = horiz ? C.P3_HALF_W * 2 : 96;
            const bh = horiz ? 96 : C.P3_HALF_H * 2;
            g.addHazard({
              shape: { type: 'rect', x: bx, y: by, w: bw, h: bh },
              parryable: false, damage: 22, telegraph: 0.88, active: 0.28,
              label: '흑일 광선 (도약!)',
            });
          }
          this.x = U.damp(this.x, 0, 5, dt);
          this.y = U.damp(this.y, 0, 5, dt);
          if (t >= 0.88 && this._once('fire')) {
            g.applyImpact('HEAVY', 0, 0);
            g.audio.sfxShatter();
          }
          if (t > 1.65) this._finishAttack(0.80);
          break;
        }
      }
    }
  }

  S.BossController = BossController;
})(window.Solvex = window.Solvex || {});
