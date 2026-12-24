(function (S) {
  'use strict';

  const C = S.CONFIG;
  const U = S.utils;

  // Smart autonomous AI for `?demo=1`.
  // Plays strictly through real virtual movement & the exact same InputSystem buffer!
  // Aims to clear the full 3-phase battle in ~2:15 - 2:55 while showcasing:
  //   - Multi-hit combos & counter-slashes
  //   - Rhythmic parries in ALL 3 phases (including chain-parries!)
  //   - Dodges / jumps against unblockable crimson threats
  //   - Ultimates (at least 2-3 times across the fight)
  //   - Both seamless phase transitions & Final Blow!
  class DemoAI {
    constructor(game) {
      this.g = game;
      this.attackCd = 0;
      this.actionCd = 0;
    }

    reset() {
      this.attackCd = 0;
      this.actionCd = 0;
    }

    update(dt) {
      const g = this.g;
      const p = g.player;
      const b = g.boss;
      const inp = g.input;

      this.attackCd = Math.max(0, this.attackCd - dt);
      this.actionCd = Math.max(0, this.actionCd - dt);

      if (g.mode === 'LAST_STAND') {
        inp.setVirtualMove(U.sign(b.x - p.x), U.sign(b.y - p.y));
        if (this.attackCd <= 0) {
          inp.push('ATTACK', 'ai');
          this.attackCd = 0.28;
        }
        return;
      }

      // 1. Check incoming hazards -> PARRY amber, DODGE/JUMP crimson!
      for (let i = 0; i < g.hazards.length; i++) {
        const h = g.hazards[i];
        if (h.done || h.parried) continue;
        const remain = h.telegraph - h.time;
        const inThreat = U.shapeHitsBox(h.shape, p.x, p.y, C.PLAYER_HURT_W + 72, C.PLAYER_HURT_H + 72, 1.08);
        if (!inThreat) continue;

        if (h.parryable && remain <= 0.16 && remain >= -0.09) {
          if (p.parryLockout <= 0) {
            inp.push('PARRY', 'ai');
            this.actionCd = 0.05;
            return;
          } else if (p.dodgeCooldown <= 0) {
            inp.push('DODGE', 'ai');
            this.actionCd = 0.05;
            return;
          }
        } else if (!h.parryable && remain <= 0.18 && remain >= -0.08) {
          if (p.dodgeCooldown <= 0) {
            const hx = h.shape.x !== undefined ? h.shape.x : h.shape.x1;
            const hy = h.shape.y !== undefined ? h.shape.y : h.shape.y1;
            const mx = p.x >= hx ? 1 : -1;
            const my = p.y >= hy ? 1 : -1;
            inp.setVirtualMove(mx, g.phase === 2 ? my : 0);
            inp.push('DODGE', 'ai');
            this.actionCd = 0.05;
            return;
          } else if ((g.phase === 1 || g.phase === 3) && remain <= 0.30) {
            inp.push('JUMP', 'ai');
            this.actionCd = 0.10;
            return;
          }
        }
      }

      // Also dodge projectiles cleanly if parry is locked out!
      for (let i = 0; i < g.projectiles.length; i++) {
        const pr = g.projectiles[i];
        if (pr.reflected) continue;
        const d = U.dist(p.x, p.y, pr.x, pr.y);
        if (pr.parryable && d < pr.r + 92 && p.parryLockout <= 0) {
          inp.push('PARRY', 'ai');
          this.actionCd = 0.05;
          return;
        } else if (d < pr.r + 56 && p.dodgeCooldown <= 0) {
          inp.push('DODGE', 'ai');
          this.actionCd = 0.05;
          return;
        }
      }

      // 3. Check expanding Abyss Ring in Phase II (dash through with i-frames!)
      for (let i = 0; i < g.ringWaves.length; i++) {
        const rw = g.ringWaves[i];
        const d = U.dist(p.x, p.y, rw.x, rw.y);
        if (Math.abs(d - rw.r) < 38 && p.dodgeCooldown <= 0 && this.actionCd <= 0) {
          const ang = Math.atan2(p.y - rw.y, p.x - rw.x);
          inp.setVirtualMove(-Math.cos(ang), -Math.sin(ang));
          inp.push('DODGE', 'ai');
          this.actionCd = 0.24;
          return;
        }
      }

      // 4. Unleash Ultimate whenever ready & within range (showcase big moments!)
      if (p.resolve >= C.PLAYER_MAX_RESOLVE && this.actionCd <= 0 && b.state !== 'TRANSITION') {
        inp.push('ULT', 'ai');
        this.actionCd = 0.6;
        return;
      }

      // 5. Phase-specific spacing & crisp combo engagement (human-paced rhythm!)
      const dist = U.dist(p.x, p.y, b.x, b.y);
      const bossAttacking = b.state === 'ATTACK' && g.hazards.some((h) => !h.done && !h.parried);
      const atkDelay = p.counterReadyTimer > 0 ? 0.18 : (b.state === 'STAGGER' ? 0.32 : 0.85);
      if (g.phase === 1) {
        const dx = b.x - p.x;
        const desired = bossAttacking ? 110 : 82;
        if (Math.abs(dx) > desired) inp.setVirtualMove(dx > 0 ? 1 : -1, 0);
        else inp.setVirtualMove(0, 0);

        if (!bossAttacking && Math.abs(dx) < 120 && this.attackCd <= 0) {
          inp.push('ATTACK', 'ai');
          this.attackCd = atkDelay;
        }
      } else if (g.phase === 2) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const moveX = Math.abs(dx) > 70 ? U.sign(dx) : 0;
        const moveY = Math.abs(dy) > 60 ? U.sign(dy) : 0;
        inp.setVirtualMove(moveX, moveY);

        if (dist > 260 && p.dodgeCooldown <= 0 && this.actionCd <= 0) {
          inp.push('DODGE', 'ai');
          this.actionCd = 0.65;
        } else if (!bossAttacking && dist < 130 && this.attackCd <= 0) {
          inp.push('ATTACK', 'ai');
          this.attackCd = atkDelay;
        }
      } else if (g.phase === 3) {
        const grav = C.GRAVITIES[g.gravIndex];
        const tx = Math.cos(grav.angle), ty = Math.sin(grav.angle);
        const rel = (b.x - p.x) * tx + (b.y - p.y) * ty;
        let tDir = Math.abs(rel) > 80 ? U.sign(rel) : 0;
        let mx = 0, my = 0;
        if (g.gravIndex === 0) mx = tDir;
        else if (g.gravIndex === 2) mx = -tDir;
        else if (g.gravIndex === 1) my = -tDir;
        else if (g.gravIndex === 3) my = tDir;

        inp.setVirtualMove(mx, my);
        if (!bossAttacking && dist < 142 && this.attackCd <= 0) {
          inp.push('ATTACK', 'ai');
          this.attackCd = atkDelay;
        }
      }
    }
  }

  S.DemoAI = DemoAI;
})(window.Solvex = window.Solvex || {});
