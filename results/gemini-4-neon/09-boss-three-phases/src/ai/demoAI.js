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
