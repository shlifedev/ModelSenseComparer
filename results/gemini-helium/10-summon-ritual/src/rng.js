/* rng.js — Deterministic PRNG, exact probability/pity rules, and Markov chain solvers */
(function (MK) {
  'use strict';

  const BASE_5_RATE = 0.006;
  const BASE_4_RATE = 0.051;
  const SOFT_PITY_START = 74;
  const SOFT_PITY_STEP = 0.06;
  const HARD_PITY_5 = 90;
  const HARD_PITY_4 = 10;
  const FAKEOUT_CHANCE = 0.30; // 30% of 5★ pulls disguise as 4★ before flipping

  /** Fast seeded PRNG (mulberry32) returning [0, 1). */
  function createPRNG(seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Secure/fresh runtime seed. */
  function makeSeed() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] || 1;
    }
    return ((Date.now() ^ ((Math.random() * 0xffffffff) >>> 0)) >>> 0) || 1;
  }

  /**
   * 5★ probability on pullNumber (1-indexed count since last 5★).
   * Pulls 1..73: 0.6%
   * Pulls 74..89: 0.6% + (pullNumber - 73) * 6%p
   * Pull 90: 100%
   */
  function getFiveStarProb(pullNumber) {
    if (pullNumber >= HARD_PITY_5) return 1;
    if (pullNumber >= SOFT_PITY_START) {
      return Math.min(1, BASE_5_RATE + (pullNumber - (SOFT_PITY_START - 1)) * SOFT_PITY_STEP);
    }
    return BASE_5_RATE;
  }

  /**
   * 4★ unconditional probability on pull (pull5, pull4), both 1-indexed.
   * 5★ has priority and resets both pity5 and pity4 (4★ 이상).
   */
  function getFourStarProb(pull5, pull4) {
    const p5 = getFiveStarProb(pull5);
    const rem = 1 - p5;
    if (rem <= 0) return 0;
    if (pull4 >= HARD_PITY_4) return rem;
    return Math.min(BASE_4_RATE, rem);
  }

  /**
   * Exact 90-state Markov chain stationary distribution for 5★ rate.
   * Uses damped power iteration so the near-periodic cycle converges to <1e-13,
   * and cross-checks against the exact analytical renewal rate 1 / E[T].
   */
  function solveFiveStarMarkov() {
    const N = HARD_PITY_5;
    let dist = new Float64Array(N);
    let next = new Float64Array(N);
    dist.fill(1 / N);

    let converged = false;
    for (let iter = 0; iter < 20000; iter++) {
      next.fill(0);
      for (let s = 0; s < N; s++) {
        const w = dist[s];
        if (w === 0) continue;
        const p5 = getFiveStarProb(s + 1);
        next[0] += w * p5;
        if (s + 1 < N) next[s + 1] += w * (1 - p5);
      }
      // Damped update eliminates oscillation from near-periodic 74..90 cycle
      let diff = 0;
      for (let s = 0; s < N; s++) {
        const v = 0.5 * dist[s] + 0.5 * next[s];
        diff += Math.abs(v - dist[s]);
        dist[s] = v;
      }
      if (diff < 1e-13) {
        converged = true;
        break;
      }
    }

    let rate5 = 0;
    for (let s = 0; s < N; s++) {
      rate5 += dist[s] * getFiveStarProb(s + 1);
    }

    // Analytical expected pulls via survival function
    let survival = 1;
    let expectedPulls = 0;
    for (let k = 1; k <= N; k++) {
      const p5 = getFiveStarProb(k);
      const exact = survival * p5;
      expectedPulls += k * exact;
      survival *= (1 - p5);
    }
    const renewalRate = 1 / expectedPulls;

    return {
      rate5,
      renewalRate,
      expectedPulls,
      converged,
      stationary: dist,
    };
  }

  /**
   * Exact 90x10 (900-state) 2D Markov chain for consolidated 5★, 4★, 3★ rates.
   */
  function solveJointMarkov() {
    const N5 = HARD_PITY_5;
    const N4 = HARD_PITY_4;
    const TOTAL = N5 * N4;
    let dist = new Float64Array(TOTAL);
    let next = new Float64Array(TOTAL);
    dist.fill(1 / TOTAL);

    for (let iter = 0; iter < 20000; iter++) {
      next.fill(0);
      for (let s5 = 0; s5 < N5; s5++) {
        const p5 = getFiveStarProb(s5 + 1);
        const rem = 1 - p5;
        for (let s4 = 0; s4 < N4; s4++) {
          const w = dist[s5 * N4 + s4];
          if (w === 0) continue;
          const p4 = (s4 + 1 >= N4) ? rem : Math.min(BASE_4_RATE, rem);
          const p3 = Math.max(0, 1 - p5 - p4);
          next[0] += w * p5; // (0, 0)
          if (s5 + 1 < N5) {
            if (p4 > 0) next[(s5 + 1) * N4] += w * p4; // (s5+1, 0)
            if (p3 > 0) next[(s5 + 1) * N4 + (s4 + 1)] += w * p3; // (s5+1, s4+1)
          }
        }
      }
      let diff = 0;
      for (let i = 0; i < TOTAL; i++) {
        const v = 0.5 * dist[i] + 0.5 * next[i];
        diff += Math.abs(v - dist[i]);
        dist[i] = v;
      }
      if (diff < 1e-13) break;
    }

    let rate5 = 0;
    let rate4 = 0;
    let rate3 = 0;
    for (let s5 = 0; s5 < N5; s5++) {
      const p5 = getFiveStarProb(s5 + 1);
      const rem = 1 - p5;
      for (let s4 = 0; s4 < N4; s4++) {
        const w = dist[s5 * N4 + s4];
        const p4 = (s4 + 1 >= N4) ? rem : Math.min(BASE_4_RATE, rem);
        const p3 = Math.max(0, 1 - p5 - p4);
        rate5 += w * p5;
        rate4 += w * p4;
        rate3 += w * p3;
      }
    }
    return { rate5, rate4, rate3 };
  }

  /**
   * Single-pull draw function shared by live summoning AND ?verify=1.
   * Mutates `state.pity5` and `state.pity4` strictly here.
   * Returns { rarity, pity5Before, pity4Before, pity5After, pity4After, p5, p4, wasGuaranteed4, wasHardPity5 }.
   */
  function rollRarity(state, rand) {
    const pity5Before = state.pity5;
    const pity4Before = state.pity4;
    const pull5 = pity5Before + 1;
    const pull4 = pity4Before + 1;
    const p5 = getFiveStarProb(pull5);
    const rem = 1 - p5;
    const guaranteed4 = pull4 >= HARD_PITY_4;
    const p4 = guaranteed4 ? rem : Math.min(BASE_4_RATE, rem);
    const u = rand();

    let rarity;
    if (u < p5) {
      rarity = 5;
      state.pity5 = 0;
      state.pity4 = 0;
    } else if (guaranteed4 || u < p5 + p4) {
      rarity = 4;
      state.pity5 = pity5Before + 1;
      state.pity4 = 0;
    } else {
      rarity = 3;
      state.pity5 = pity5Before + 1;
      state.pity4 = pity4Before + 1;
    }

    return {
      rarity,
      pity5Before,
      pity4Before,
      pity5After: state.pity5,
      pity4After: state.pity4,
      p5,
      p4,
      wasGuaranteed4: guaranteed4 && rarity === 4,
      wasHardPity5: pull5 >= HARD_PITY_5 && rarity === 5,
    };
  }

  /**
   * Pick a full character entry for a drawn rarity + optional fakeout flag.
   */
  function pickCharacter(rarity, rand, forcedCharId) {
    const pool = MK.ROSTER_BY_RARITY[rarity];
    if (forcedCharId) {
      const found = MK.ROSTER_BY_ID[forcedCharId];
      if (found && found.rarity === rarity) return found;
    }
    const idx = Math.floor(rand() * pool.length);
    return pool[Math.min(pool.length - 1, idx)];
  }

  /**
   * Pre-roll an entire 1-pull or 10-pull batch.
   * Returns an immutable SummonSession snapshot. Playback never alters pity.
   */
  function createSummonSession(count, livePity, options) {
    const opts = options || {};
    const seed = opts.seed !== undefined ? (opts.seed >>> 0) : makeSeed();
    const rand = createPRNG(seed);
    const state = { pity5: livePity.pity5 | 0, pity4: livePity.pity4 | 0 };
    const startPity5 = state.pity5;
    const startPity4 = state.pity4;
    const results = [];

    if (opts.forceMode) {
      const mode = opts.forceMode;
      if (mode === '3' || mode === '4' || mode === '5' || mode === '5fake') {
        const rarity = mode === '3' ? 3 : mode === '4' ? 4 : 5;
        const p5Before = state.pity5;
        const p4Before = state.pity4;
        if (rarity === 5) {
          state.pity5 = 0;
          state.pity4 = 0;
        } else if (rarity === 4) {
          state.pity5 = p5Before + 1;
          state.pity4 = 0;
        } else {
          state.pity5 = p5Before + 1;
          state.pity4 = p4Before + 1;
        }
        const ch = pickCharacter(rarity, rand, opts.forceCharId);
        const isFakeout = mode === '5fake';
        results.push({
          slot: 0,
          characterId: ch.id,
          rarity,
          isFakeout,
          pity5Before: p5Before,
          pity4Before: p4Before,
          pity5After: state.pity5,
          pity4After: state.pity4,
          crackSeed: (rand() * 0xffffffff) >>> 0,
          wasGuaranteed4: false,
          wasHardPity5: false,
          isForced: true,
        });
      } else if (mode === 'ten') {
        // Guaranteed dramatic 10-pull: slots 1..9 showcase brisk 3★ pace + two crisp 4★ hitches,
        // slot 10 is a 5★ triggering the dedicated final-vessel eclipse finale!
        const scriptRarities = [3, 3, 4, 3, 3, 3, 4, 3, 3, 5];
        const threePool = MK.ROSTER_BY_RARITY[3];
        const fourPool = MK.ROSTER_BY_RARITY[4];
        const threeOrder = [0, 1, 2, 3, 4, 0, 2];
        const fourOrder = [0, 2];
        let tIdx = 0;
        let fIdx = 0;

        for (let i = 0; i < 10; i++) {
          const rarity = scriptRarities[i];
          const p5Before = state.pity5;
          const p4Before = state.pity4;
          if (rarity === 5) {
            state.pity5 = 0;
            state.pity4 = 0;
          } else if (rarity === 4) {
            state.pity5 = p5Before + 1;
            state.pity4 = 0;
          } else {
            state.pity5 = p5Before + 1;
            state.pity4 = p4Before + 1;
          }
          let ch;
          if (rarity === 3) ch = threePool[threeOrder[tIdx++ % threeOrder.length]];
          else if (rarity === 4) ch = fourPool[fourOrder[fIdx++ % fourOrder.length]];
          else ch = pickCharacter(5, rand, opts.forceCharId);

          results.push({
            slot: i,
            characterId: ch.id,
            rarity,
            isFakeout: i === 9 && Boolean(opts.forceLastFake),
            pity5Before: p5Before,
            pity4Before: p4Before,
            pity5After: state.pity5,
            pity4After: state.pity4,
            crackSeed: (rand() * 0xffffffff) >>> 0,
            wasGuaranteed4: false,
            wasHardPity5: false,
            isForced: true,
          });
        }
      }
    } else {
      for (let i = 0; i < count; i++) {
        const draw = rollRarity(state, rand);
        const ch = pickCharacter(draw.rarity, rand, i === 0 ? opts.forceCharId : null);
        const isFakeout = draw.rarity === 5 && rand() < FAKEOUT_CHANCE;
        results.push({
          slot: i,
          characterId: ch.id,
          rarity: draw.rarity,
          isFakeout,
          pity5Before: draw.pity5Before,
          pity4Before: draw.pity4Before,
          pity5After: draw.pity5After,
          pity4After: draw.pity4After,
          crackSeed: (rand() * 0xffffffff) >>> 0,
          wasGuaranteed4: draw.wasGuaranteed4,
          wasHardPity5: draw.wasHardPity5,
          isForced: false,
        });
      }
    }

    // Determine early ritual omen tier (first 1s subtle tell + mid-stage crack glaze).
    // Fakeout 5★ intentionally masks as 4★!
    // On a 10-pull whose only 5★ is in slot 10, keep the early omen at 4★ (if any 4★ exists) or 3★
    // so the final-vessel eclipse feels genuinely explosive!
    let highestNonLast = 3;
    let maxRarity = 3;
    let hasVisibleFive = false;
    const isTen = results.length === 10;

    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.rarity > maxRarity) maxRarity = r.rarity;
      const apparent = r.isFakeout ? 4 : r.rarity;
      if (!isTen) {
        if (apparent > highestNonLast) highestNonLast = apparent;
        if (apparent === 5) hasVisibleFive = true;
      } else if (i < 9) {
        if (apparent > highestNonLast) highestNonLast = apparent;
        if (apparent === 5) hasVisibleFive = true;
      }
    }

    const lastSlotIs5 = isTen && results[9].rarity === 5;
    // Slight subtle glint on 10th-slot-5★ only? Keep omenTier = highestNonLast,
    // and add microMoonGlint boolean for eagle-eyed veterans!
    const omenTier = isTen ? highestNonLast : (results[0].isFakeout ? 4 : results[0].rarity);

    const frozenResults = results.map((item) => Object.freeze(item));
    return Object.freeze({
      id: seed.toString(16) + '-' + results.length,
      seed,
      count: results.length,
      isTen,
      results: Object.freeze(frozenResults),
      pity5Before: startPity5,
      pity4Before: startPity4,
      pity5After: state.pity5,
      pity4After: state.pity4,
      maxRarity,
      omenTier,
      hasVisibleFive,
      lastSlotIs5,
      microMoonGlint: lastSlotIs5 && !results[9].isFakeout,
      isForced: Boolean(opts.forceMode),
      forceMode: opts.forceMode || null,
    });
  }

  MK.RNG = {
    BASE_5_RATE,
    BASE_4_RATE,
    SOFT_PITY_START,
    SOFT_PITY_STEP,
    HARD_PITY_5,
    HARD_PITY_4,
    FAKEOUT_CHANCE,
    createPRNG,
    makeSeed,
    getFiveStarProb,
    getFourStarProb,
    solveFiveStarMarkov,
    solveJointMarkov,
    rollRarity,
    createSummonSession,
  };
})(window.MK = window.MK || {});
