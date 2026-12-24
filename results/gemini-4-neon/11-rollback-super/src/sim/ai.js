// Archetype-distinct Fighting Game CPU AI.
// Outputs pure 7-bit fighting-game inputs (including real multi-frame motion inputs
// 236, 623, 214, and 236236+H Super Arts) so CPU inputs travel through the exact same
// motion parser and rollback netcode as human players.

import {
  FP,
  IN_LEFT,
  IN_RIGHT,
  IN_UP,
  IN_DOWN,
  IN_L,
  IN_M,
  IN_H,
  STATE_AIR,
  STATE_ATTACK,
  STATE_HITSTUN,
  STATE_BLOCKSTUN,
  ROUND_FIGHT,
  SUPER_MAX_METER,
} from '../core/constants.js';
import { createPRNG } from '../core/prng.js';

function numpadToBits(dir, facing, btns = 0) {
  let b = btns;
  const fwd = facing >= 0 ? IN_RIGHT : IN_LEFT;
  const back = facing >= 0 ? IN_LEFT : IN_RIGHT;
  if (dir === 1) b |= IN_DOWN | back;
  else if (dir === 2) b |= IN_DOWN;
  else if (dir === 3) b |= IN_DOWN | fwd;
  else if (dir === 4) b |= back;
  else if (dir === 6) b |= fwd;
  else if (dir === 7) b |= IN_UP | back;
  else if (dir === 8) b |= IN_UP;
  else if (dir === 9) b |= IN_UP | fwd;
  return b;
}

export class FighterAI {
  constructor(playerId, seed = 0x51a70001) {
    this.playerId = playerId;
    this.rng = createPRNG(seed + playerId * 7919);
    this.queue = []; // Queued sequence of { dir, btns } steps (resolved with current facing)
    this.holdFrames = 0;
    this.holdBits = 0;
    this.thinkCooldown = 0;
  }

  reset(seed) {
    this.rng = createPRNG((seed ?? 0x51a70001) + this.playerId * 7919);
    this.queue = [];
    this.holdFrames = 0;
    this.holdBits = 0;
    this.thinkCooldown = 0;
  }

  enqueueMotion(dirs, finalBtn) {
    this.queue.length = 0;
    for (let i = 0; i < dirs.length; i++) {
      const isLast = i === dirs.length - 1;
      this.queue.push({ dir: dirs[i], btns: isLast ? finalBtn : 0 });
    }
    // Add one clean neutral frame after button press so next rising edge registers cleanly
    this.queue.push({ dir: 5, btns: 0 });
  }

  enqueueSuper() {
    // Authentic 236236 + H motion!
    this.enqueueMotion([2, 3, 6, 5, 2, 3, 6], IN_H);
  }

  decide(simState) {
    if (!simState || simState.roundPhase !== ROUND_FIGHT) {
      this.queue.length = 0;
      this.holdFrames = 0;
      return 0;
    }

    const me = simState.fighters[this.playerId];
    const opp = simState.fighters[1 - this.playerId];
    const facing = me.facing;

    // Drain active motion queue frame-by-frame
    if (this.queue.length > 0) {
      const step = this.queue.shift();
      return numpadToBits(step.dir, facing, step.btns);
    }

    // Drain hold action
    if (this.holdFrames > 0) {
      this.holdFrames--;
      return this.holdBits;
    }

    const dist = Math.abs(opp.x - me.x) / FP;
    const isKaze = me.charId === 'kaze';
    const r = this.rng.nextFloat();

    // 1. Reactive Guard when opponent is attacking close or projectile is approaching!
    const incomingProj = simState.projectiles.some(
      (p) => p.owner !== this.playerId && Math.abs(p.x - me.x) / FP < 155
    );
    const oppAttacking = opp.state === STATE_ATTACK && dist < (opp.charId === 'tetsuo' ? 175 : 135);
    if ((oppAttacking || incomingProj) && me.y === 0 && r < 0.62) {
      // High guard vs jumping opponent, low guard vs grounded lows
      const guardDir = opp.y > 0 ? 4 : r < 0.36 ? 1 : 4;
      this.holdBits = numpadToBits(guardDir, facing, 0);
      this.holdFrames = 10 + this.rng.nextInt(0, 8);
      return this.holdBits;
    }

    // 2. Super Art Priority! Trigger aggressively when meter is 1000 so Supers happen frequently!
    const superRangeOk = isKaze ? dist < 340 : dist < 520;
    if (
      me.meter >= SUPER_MAX_METER &&
      me.y === 0 &&
      me.state !== STATE_HITSTUN &&
      me.state !== STATE_BLOCKSTUN &&
      superRangeOk
    ) {
      // Cancel on hit/block OR raw super activation!
      const canCancelSuper = me.state === STATE_ATTACK && (me.moveConnected || me.moveBlocked);
      if (canCancelSuper || r < 0.24) {
        this.enqueueSuper();
        const step = this.queue.shift();
        return numpadToBits(step.dir, facing, step.btns);
      }
    }

    // 3. Airborne attack during jump-in
    if (me.state === STATE_AIR) {
      if (dist < 130 && me.vy < 4 * FP && r < 0.45) {
        return numpadToBits(5, facing, r < 0.25 ? IN_H : IN_M);
      }
      return 0;
    }

    // 4. Combo Cancel! If we just connected a normal, cancel into a Special (or Super)!
    if (me.state === STATE_ATTACK && me.moveConnected && r < 0.68) {
      if (isKaze) {
        if (r < 0.35) this.enqueueMotion([2, 3, 6], IN_H);
        else this.enqueueMotion([2, 1, 4], IN_M);
      } else {
        if (dist < 150) this.enqueueMotion([2, 1, 4], IN_M);
        else this.enqueueMotion([2, 3, 6], IN_H);
      }
      const step = this.queue.shift();
      return numpadToBits(step.dir, facing, step.btns);
    }

    // 5. Anti-Air! Punish jumping opponents with 623 DP / Aegis Pillar!
    if (opp.y > 40 * FP && dist < 150 && r < 0.32) {
      this.enqueueMotion([6, 2, 3], isKaze ? IN_H : IN_M);
      const step = this.queue.shift();
      return numpadToBits(step.dir, facing, step.btns);
    }

    if (this.thinkCooldown > 0) {
      this.thinkCooldown--;
      return this.holdBits;
    }
    this.thinkCooldown = 5 + this.rng.nextInt(0, 6);

    // 6. Archetype-Distinct Gameplans!
    if (isKaze) {
      // === KAZE: Aggressive Rushdown Striker ===
      if (dist > 220) {
        if (r < 0.22) {
          this.enqueueMotion([2, 3, 6], IN_M); // Gale Wave approach cover
        } else if (r < 0.42) {
          this.enqueueMotion([2, 1, 4], IN_H); // Tempest Whirl gap closer!
        } else if (r < 0.6) {
          this.holdBits = numpadToBits(9, facing, 0); // Forward jump-in!
          this.holdFrames = 6;
          return this.holdBits;
        } else {
          this.holdBits = numpadToBits(6, facing, 0); // Fast rush forward
          this.holdFrames = 14 + this.rng.nextInt(0, 10);
          return this.holdBits;
        }
      } else if (dist > 95) {
        if (r < 0.24) {
          this.enqueueMotion([2, 3, 6], IN_H); // Gale Flash Rush
        } else if (r < 0.44) {
          return numpadToBits(2, facing, IN_M); // Low poke 2M
        } else if (r < 0.62) {
          return numpadToBits(5, facing, IN_H); // 5H Crimson Fang
        } else if (r < 0.78) {
          this.holdBits = numpadToBits(9, facing, 0); // Jump-in mixup
          this.holdFrames = 5;
          return this.holdBits;
        } else {
          this.holdBits = numpadToBits(6, facing, 0);
          this.holdFrames = 10;
          return this.holdBits;
        }
      } else {
        // Close range pressure & throw mixup!
        if (r < 0.2) {
          return numpadToBits(5, facing, IN_L | IN_M); // Throw!
        } else if (r < 0.48) {
          return numpadToBits(2, facing, IN_L); // Fast 4f Low
        } else if (r < 0.72) {
          return numpadToBits(5, facing, IN_M); // 5M frametrap
        } else if (r < 0.86) {
          return numpadToBits(2, facing, IN_H); // Low sweep
        } else {
          this.enqueueMotion([6, 2, 3], IN_L); // Reversal DP
        }
      }
    } else {
      // === TETSUO: Heavy Armored Zoner ===
      if (dist > 230) {
        if (r < 0.44) {
          this.enqueueMotion([2, 3, 6], r < 0.18 ? IN_L : r < 0.32 ? IN_M : IN_H); // Plasma zoning!
        } else if (r < 0.66) {
          this.enqueueMotion([2, 1, 4], IN_H); // Armored Titan Charge!
        } else if (r < 0.82) {
          this.holdBits = numpadToBits(6, facing, 0); // Walk into mid-zone
          this.holdFrames = 12;
          return this.holdBits;
        } else {
          this.holdBits = numpadToBits(4, facing, 0); // Maintain spacing
          this.holdFrames = 10;
          return this.holdBits;
        }
      } else if (dist > 110) {
        if (r < 0.26) {
          this.enqueueMotion([2, 3, 6], IN_H); // Fast Rail Bolt
        } else if (r < 0.46) {
          return numpadToBits(5, facing, IN_M); // Long hydraulic palm poke
        } else if (r < 0.64) {
          return numpadToBits(2, facing, IN_M); // Low Shock Piston
        } else if (r < 0.78) {
          this.enqueueMotion([2, 1, 4], IN_M); // Armored Charge!
        } else if (r < 0.9) {
          return numpadToBits(5, facing, IN_H); // Plasma Hammer
        } else {
          this.holdBits = numpadToBits(4, facing, 0); // Back off to zone
          this.holdFrames = 12;
          return this.holdBits;
        }
      } else {
        // Close quarters heavy brawler!
        if (r < 0.24) {
          return numpadToBits(5, facing, IN_L | IN_M); // Heavy Core Piledriver Throw!
        } else if (r < 0.46) {
          this.enqueueMotion([6, 2, 3], IN_H); // Armored Aegis Surge!
        } else if (r < 0.68) {
          return numpadToBits(5, facing, IN_L); // 6f Piston Jab
        } else if (r < 0.85) {
          return numpadToBits(2, facing, IN_H); // Seismic Crush
        } else {
          this.holdBits = numpadToBits(4, facing, 0);
          this.holdFrames = 10;
          return this.holdBits;
        }
      }
    }

    if (this.queue.length > 0) {
      const step = this.queue.shift();
      return numpadToBits(step.dir, facing, step.btns);
    }
    return 0;
  }
}
