(function (root) {
  'use strict';

  const RBF = (root.RBF = root.RBF || {});
  const { C, nextRand } = RBF;
  const { BTN, SUB, STATE, MAX_METER } = C;

  // Deterministic archetype-aware AI. Produces raw bitmask input for fighter `slot`.
  // Accepts an external rng seed holder `{ rng }` so it never mutates sim state!
  function createAI(slot, seed) {
    return {
      slot,
      rng: (seed >>> 0) || (slot === 0 ? 0xa53f1291 : 0x5c81be47),
      decisionTimer: 0,
      holdMask: 0,
      motionQueue: [], // queued frame-by-frame directional+button inputs for realistic motions
    };
  }

  function dirBit(facing, rel) {
    if (rel === 'F') return facing === 1 ? BTN.RIGHT : BTN.LEFT;
    if (rel === 'B') return facing === 1 ? BTN.LEFT : BTN.RIGHT;
    return 0;
  }

  function queueMotion(ai, facing, steps) {
    ai.motionQueue = steps.map((st) => {
      let m = 0;
      if (st.f) m |= dirBit(facing, 'F');
      if (st.b) m |= dirBit(facing, 'B');
      if (st.d) m |= BTN.DOWN;
      if (st.u) m |= BTN.UP;
      if (st.atk) m |= st.atk;
      return m;
    });
  }

  function stepAI(ai, state, aggroBoost) {
    const f = state.fighters[ai.slot];
    const opp = state.fighters[1 - ai.slot];
    if (state.phase !== 'fight') {
      ai.motionQueue.length = 0;
      return 0;
    }

    if (ai.motionQueue.length > 0) {
      return ai.motionQueue.shift();
    }

    // Advance deterministic PRNG
    ai.rng = nextRand(ai.rng);
    const r = ai.rng % 1000;
    const dist = Math.abs(Math.trunc((f.x - opp.x) / SUB));
    const isKaze = f.fighterId === 'kaze';
    const boost = aggroBoost ? 1 : 0;

    // 1. Eagerly spend Super when meter >= 100%!
    if (f.meter >= MAX_METER) {
      // Cancel out of a hit/block OR trigger at mid-range punish for exciting demos!
      const canSuper =
        f.state === STATE.IDLE ||
        f.state === STATE.WALK_F ||
        f.state === STATE.CROUCH ||
        (f.state === STATE.ATTACK && f.moveHasHit > 0);
      if (canSuper && (dist < 280 || boost) && r < (boost ? 140 : 65)) {
        return BTN.SUPER;
      }
    }

    // 2. Chain combos when hitting!
    if (f.state === STATE.ATTACK && f.moveHasHit > 0) {
      if (f.moveId === 'st_l' || f.moveId === 'cr_l') {
        if (r < 680) return BTN.MEDIUM;
      } else if (f.moveId === 'st_m' || f.moveId === 'cr_m') {
        if (f.meter >= MAX_METER && r < 450) return BTN.SUPER;
        if (r < 620) return BTN.HEAVY;
        queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, f: 1 }, { f: 1, atk: BTN.MEDIUM }]);
        return ai.motionQueue.shift();
      } else if (f.moveId === 'st_h' || f.moveId === 'cr_h') {
        if (f.meter >= MAX_METER && r < 720) return BTN.SUPER;
        if (r < 520) {
          queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, f: 1 }, { f: 1, atk: BTN.HEAVY }]);
          return ai.motionQueue.shift();
        }
      }
    }

    // 3. Reactive block against incoming attack or projectile
    const oppThreat =
      (opp.state === STATE.ATTACK && dist < 175) ||
      state.projectiles.some((p) => p.owner !== ai.slot && Math.abs(Math.trunc((p.x - f.x) / SUB)) < 170);
    if (oppThreat && r < (isKaze ? 360 : 420) && f.state !== STATE.ATTACK) {
      const oppLow =
        (opp.state === STATE.ATTACK && opp.moveId.startsWith('cr_')) ||
        state.projectiles.some((p) => p.owner !== ai.slot && p.type === 'ember_wave');
      const blockMask = dirBit(f.facing, 'B') | (oppLow ? BTN.DOWN : 0);
      ai.holdMask = blockMask;
      ai.decisionTimer = 10;
      return blockMask;
    }

    // Anti-air reaction!
    if (opp.state === STATE.AIRBORNE && dist < 145 && isKaze && r < 110) {
      queueMotion(ai, f.facing, [{ f: 1 }, { d: 1 }, { d: 1, f: 1, atk: BTN.HEAVY }]);
      return ai.motionQueue.shift();
    }

    if (ai.decisionTimer > 0) {
      ai.decisionTimer--;
      return ai.holdMask;
    }

    // Pick next neutral action by archetype
    ai.rng = nextRand(ai.rng);
    const p = ai.rng % 100;

    if (dist > 280) {
      // Far range
      if (p < (isKaze ? 24 : 26)) {
        // Projectile!
        queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, f: 1 }, { f: 1, atk: BTN.MEDIUM }]);
        return ai.motionQueue.shift();
      }
      if (p < (isKaze ? 44 : 40)) {
        // Forward dash
        queueMotion(ai, f.facing, [{ f: 1 }, {}, { f: 1 }]);
        return ai.motionQueue.shift();
      }
      if (p < 56) {
        // Jump in
        ai.holdMask = dirBit(f.facing, 'F') | BTN.UP;
        ai.decisionTimer = 16;
        return ai.holdMask;
      }
      ai.holdMask = dirBit(f.facing, 'F');
      ai.decisionTimer = 16;
      return ai.holdMask;
    }

    if (dist > 140) {
      // Mid range footsies
      if (isKaze) {
        if (p < 18) {
          queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, b: 1 }, { b: 1, atk: BTN.MEDIUM }]); // Cyclone kick
          return ai.motionQueue.shift();
        }
        if (p < 32) {
          queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, f: 1 }, { f: 1, atk: BTN.LIGHT }]); // Gale blade
          return ai.motionQueue.shift();
        }
        if (p < 46) return BTN.MEDIUM;
        if (p < 56) return BTN.DOWN | BTN.MEDIUM;
        if (p < 68) return BTN.HEAVY;
        if (p < 82) {
          ai.holdMask = dirBit(f.facing, 'F') | BTN.UP;
          ai.decisionTimer = 10;
          return ai.holdMask;
        }
        ai.holdMask = dirBit(f.facing, 'F');
        ai.decisionTimer = 10;
        return ai.holdMask;
      } else {
        // Kraig heavy zoning/armor pressure
        if (p < 22) {
          queueMotion(ai, f.facing, [{ f: 1 }, { d: 1 }, { d: 1, f: 1, atk: BTN.HEAVY }]); // Tectonic Crush armor!
          return ai.motionQueue.shift();
        }
        if (p < 38) {
          queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, f: 1 }, { f: 1, atk: BTN.HEAVY }]); // Ember wave low!
          return ai.motionQueue.shift();
        }
        if (p < 52) return BTN.MEDIUM;
        if (p < 64) return BTN.HEAVY;
        if (p < 72) return BTN.DOWN | BTN.HEAVY;
        ai.holdMask = dirBit(f.facing, 'F');
        ai.decisionTimer = 14;
        return ai.holdMask;
      }
    }

    // Close range scramble / pressure / grabs!
    if (p < (isKaze ? 24 : 20)) return BTN.LIGHT;
    if (p < (isKaze ? 40 : 32)) return BTN.DOWN | BTN.LIGHT;
    if (p < (isKaze ? 54 : 44)) return BTN.MEDIUM;
    if (p < (isKaze ? 64 : 58)) return BTN.DOWN | BTN.MEDIUM;
    if (p < 72) return BTN.THROW;
    if (!isKaze && p < 86) {
      // Kraig command grab!
      queueMotion(ai, f.facing, [{ d: 1 }, { d: 1, b: 1 }, { b: 1, atk: BTN.HEAVY }]);
      return ai.motionQueue.shift();
    }
    if (isKaze && p < 82) {
      // Kaze DP
      queueMotion(ai, f.facing, [{ f: 1 }, { d: 1 }, { d: 1, f: 1, atk: BTN.MEDIUM }]);
      return ai.motionQueue.shift();
    }
    if (p < 92) {
      // Backdash shimmy
      queueMotion(ai, f.facing, [{ b: 1 }, {}, { b: 1 }]);
      return ai.motionQueue.shift();
    }
    ai.holdMask = dirBit(f.facing, 'B');
    ai.decisionTimer = 10;
    return ai.holdMask;
  }

  RBF.AI = { createAI, stepAI };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AI: RBF.AI };
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
