// Pure gacha probability engine, batch outcome commitment, and exact Markov chain analyzer.
// Rules:
// - 5★ base rate: 0.6% (0.006); starting at 74th pull without 5★, +6%p (+0.06) per pull; 90th pull guaranteed (100%).
// - 4★ base rate: 5.1% (0.051); if 4★ or higher hasn't dropped for 9 consecutive pulls, 10th pull guarantees 4★ or higher.
// - Getting a 5★ resets the 5★ pity counter (and also satisfies "4★ or higher", resetting the 4★+ streak).
// - Fakeout (4★ disguise flipping to 5★) occurs deterministically on a subset (~35%) of 5★ draws.

import { POOL_BY_RARITY, getCharacterById } from './characters.js';

export const BASE_RATE_5 = 0.006;
export const SOFT_PITY_START_5 = 74; // 1-indexed pull count
export const SOFT_PITY_STEP_5 = 0.06;
export const HARD_PITY_5 = 90;

export const BASE_RATE_4 = 0.051;
export const HARD_PITY_4 = 10;

export const FAKEOUT_RATE_ON_5 = 0.35;

export function createInitialGachaState() {
  return Object.freeze({
    pity5: 0,      // consecutive pulls without 5★ (0..89)
    pity4: 0,      // consecutive pulls without 4★+ (0..9)
    totalPulls: 0
  });
}

/**
 * Probability of drawing a 5★ on the `pullIndex5`-th pull since last 5★ (1..90).
 */
export function getFiveStarRate(pullIndex5) {
  if (pullIndex5 >= HARD_PITY_5) return 1.0;
  if (pullIndex5 < SOFT_PITY_START_5) return BASE_RATE_5;
  return Math.min(1.0, BASE_RATE_5 + SOFT_PITY_STEP_5 * (pullIndex5 - (SOFT_PITY_START_5 - 1)));
}

/**
 * Probability of drawing a 4★ (disjoint from 5★) given 1-indexed counters (pullIndex5, pullIndex4).
 */
export function getFourStarRate(pullIndex5, pullIndex4) {
  const p5 = getFiveStarRate(pullIndex5);
  const remaining = Math.max(0, 1.0 - p5);
  if (pullIndex4 >= HARD_PITY_4) {
    return remaining; // guarantees 4★ or higher
  }
  return Math.min(BASE_RATE_4, remaining);
}

/**
 * Pure single-pull roll function. Used directly by both gameplay AND `?verify=1` 1,000,000 simulation.
 */
export function drawSingle(state, rng, force = null) {
  const pullIndex5 = state.pity5 + 1;
  const pullIndex4 = state.pity4 + 1;

  let rarity;
  let isFakeout = false;
  let forcedCharId = null;

  if (force && typeof force.rarity === 'number') {
    rarity = force.rarity;
    isFakeout = rarity === 5 ? Boolean(force.isFakeout) : false;
    forcedCharId = force.characterId || null;
  } else {
    const p5 = getFiveStarRate(pullIndex5);
    const p4 = getFourStarRate(pullIndex5, pullIndex4);
    const u = rng();

    if (u < p5) {
      rarity = 5;
      isFakeout = rng() < FAKEOUT_RATE_ON_5;
    } else if (u < p5 + p4) {
      rarity = 4;
    } else {
      rarity = 3;
    }
  }

  // Pick character uniformly from rarity pool unless explicitly specified
  let character;
  if (forcedCharId) {
    character = getCharacterById(forcedCharId);
  } else {
    const pool = POOL_BY_RARITY[rarity];
    const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    character = pool[idx];
  }

  const nextPity5 = rarity === 5 ? 0 : state.pity5 + 1;
  const nextPity4 = rarity >= 4 ? 0 : state.pity4 + 1;

  const nextState = Object.freeze({
    pity5: nextPity5,
    pity4: nextPity4,
    totalPulls: state.totalPulls + 1
  });

  const item = Object.freeze({
    characterId: character.id,
    rarity,
    isFakeout,
    pity5AtPull: pullIndex5,
    pity4AtPull: pullIndex4,
    pullNumber: nextState.totalPulls
  });

  return { nextState, item };
}

/**
 * Atomically resolves a 1-pull or 10-pull batch at the exact moment a summon starts.
 * The returned SummonOutcome is completely frozen and immutable.
 *
 * forceMode options:
 * - null / undefined: normal RNG draw
 * - { type: 'single', rarity: 3|4|5, isFakeout?: boolean, characterId?: string }
 * - { type: 'ten_final_5', characterId?: string, isFakeout?: boolean }
 */
export function commitSummonBatch(stateBefore, count, rng, ownedSet, forceMode = null) {
  let cursor = stateBefore;
  const items = [];

  if (forceMode && forceMode.type === 'ten_final_5') {
    // 10-pull where slots 1..9 are realistic 3★/4★ mix (at least one 4★ for tempo contrast, no 5★ before slot 10)
    // and slot 10 is a guaranteed 5★ triggering the special 10th-slot finale!
    const scriptedRarities = [3, 3, 4, 3, 3, 3, 4, 3, 3, 5];
    for (let i = 0; i < 10; i++) {
      const r = scriptedRarities[i];
      const f = i === 9
        ? {
            rarity: 5,
            isFakeout: Boolean(forceMode.isFakeout),
            characterId: forceMode.characterId || null
          }
        : { rarity: r, isFakeout: false };
      const res = drawSingle(cursor, rng, f);
      cursor = res.nextState;
      items.push(res.item);
    }
  } else {
    for (let i = 0; i < count; i++) {
      const f = forceMode && forceMode.type === 'single' && i === 0
        ? {
            rarity: forceMode.rarity,
            isFakeout: Boolean(forceMode.isFakeout),
            characterId: forceMode.characterId || null
          }
        : null;
      const res = drawSingle(cursor, rng, f);
      cursor = res.nextState;
      items.push(res.item);
    }
  }

  let highestRarity = 3;
  for (let i = 0; i < items.length; i++) {
    if (items[i].rarity > highestRarity) highestRarity = items[i].rarity;
  }

  const hasTenthFiveStarFinale = items.length === 10 && items[9].rarity === 5;
  const onlyTenthIsFiveStar = hasTenthFiveStarFinale && items.slice(0, 9).every((it) => it.rarity < 5);

  // Determine what the initial Altar Bell ritual previews:
  // - Single pull: reflects the pull's rarity, or 4★ disguise if isFakeout is true!
  // - 10-pull:
  //   - If ONLY the 10th slot is 5★ and it is a dramatic finale, signal 4★ on initial bell if fakeout,
  //     or signal subtle 5★ anticipation (or 4★ disguise so 10th chime hits even harder when fakeout).
  //     Specifically: for `ten_final_5` or natural 10th-only 5★, preview 4★ on initial strike if fakeout,
  //     otherwise preview 5★ unless onlyTenthIsFiveStar has fakeout; wait—making onlyTenthIsFiveStar
  //     with `bellPreviewRarity = 4` when `items[9].isFakeout` and `5` otherwise keeps the tell rules 100% consistent!
  let bellPreviewRarity = highestRarity;
  let bellIsFakeout = false;

  if (items.length === 1) {
    bellIsFakeout = items[0].rarity === 5 && items[0].isFakeout;
    bellPreviewRarity = bellIsFakeout ? 4 : items[0].rarity;
  } else {
    // 10-pull: if there is a 5★ and ALL 5★ pulls in the batch are fakeouts (or the sole 10th-slot 5★ is fakeout),
    // disguise the opening bell as 4★ so the 10th-slot convergence / fakeout twist stays hidden!
    const fiveStars = items.filter((it) => it.rarity === 5);
    if (fiveStars.length > 0 && fiveStars.every((it) => it.isFakeout)) {
      bellPreviewRarity = 4;
      bellIsFakeout = false; // Twist happens during the 10-chime cascade on that slot!
    } else if (onlyTenthIsFiveStar && items[9].isFakeout) {
      bellPreviewRarity = 4;
      bellIsFakeout = false;
    } else {
      bellPreviewRarity = highestRarity;
      bellIsFakeout = false;
    }
  }

  // Track which items are newly discovered relative to ownedSet BEFORE this summon
  const seen = new Set(ownedSet || []);
  const newFlags = items.map((it) => {
    if (!seen.has(it.characterId)) {
      seen.add(it.characterId);
      return true;
    }
    return false;
  });

  const annotatedItems = Object.freeze(
    items.map((it, idx) =>
      Object.freeze({
        ...it,
        slotIndex: idx,
        isNew: newFlags[idx]
      })
    )
  );

  return Object.freeze({
    id: `summon_${cursor.totalPulls}_${items.length}`,
    count: items.length,
    items: annotatedItems,
    highestRarity,
    hasTenthFiveStarFinale,
    bellPreviewRarity,
    bellIsFakeout,
    stateBefore: Object.freeze({ ...stateBefore }),
    stateAfter: cursor,
    ownedAfter: Object.freeze(Array.from(seen))
  });
}

/**
 * Computes exact theoretical stationary rates via Markov chain analysis:
 * 1) 90-state exact Markov chain for 5★ (verified both via closed-form renewal AND matrix power iteration).
 * 2) 900-state joint Markov chain (pity5 in 0..89, pity4 in 0..9) for exact 5★, 4★, and 3★ rates.
 */
export function computeMarkovTheoretical() {
  // --- 1. Exact 90-state 5★ Markov chain ---
  // Closed-form renewal calculation: E[L] = sum_{k=0..89} prod_{j=1..k}(1 - p5(j))
  let survival = 1.0;
  let expectedPulls5 = 0.0;
  const closedDist5 = new Float64Array(HARD_PITY_5);
  for (let s = 0; s < HARD_PITY_5; s++) {
    closedDist5[s] = survival;
    expectedPulls5 += survival;
    survival *= 1.0 - getFiveStarRate(s + 1);
  }
  const exactRate5Closed = 1.0 / expectedPulls5;
  for (let s = 0; s < HARD_PITY_5; s++) {
    closedDist5[s] *= exactRate5Closed;
  }

  // Lazy power iteration (0.5 * pi + 0.5 * pi*T) from uniform start eliminates near-periodic
  // oscillations while preserving the exact stationary distribution pi * T = pi.
  let pi5 = new Float64Array(HARD_PITY_5);
  pi5.fill(1.0 / HARD_PITY_5);
  let next5 = new Float64Array(HARD_PITY_5);
  for (let iter = 0; iter < 8000; iter++) {
    next5.fill(0);
    for (let s = 0; s < HARD_PITY_5; s++) {
      const prob = pi5[s];
      if (prob === 0) continue;
      const p5 = getFiveStarRate(s + 1);
      next5[s] += 0.5 * prob;
      next5[0] += 0.5 * prob * p5;
      if (s + 1 < HARD_PITY_5) {
        next5[s + 1] += 0.5 * prob * (1.0 - p5);
      }
    }
    let diff = 0;
    for (let s = 0; s < HARD_PITY_5; s++) {
      diff += Math.abs(next5[s] - pi5[s]);
    }
    const tmp = pi5;
    pi5 = next5;
    next5 = tmp;
    if (diff < 1e-15) break;
  }
  let rate5Matrix = 0;
  for (let s = 0; s < HARD_PITY_5; s++) {
    rate5Matrix += pi5[s] * getFiveStarRate(s + 1);
  }

  // --- 2. Exact 900-state Joint (pity5, pity4) Markov chain ---
  const N = HARD_PITY_5 * HARD_PITY_4;
  let piJoint = new Float64Array(N);
  piJoint.fill(1.0 / N);
  let nextJoint = new Float64Array(N);

  for (let iter = 0; iter < 8000; iter++) {
    nextJoint.fill(0);
    for (let s5 = 0; s5 < HARD_PITY_5; s5++) {
      const p5 = getFiveStarRate(s5 + 1);
      const baseIdx = s5 * HARD_PITY_4;
      for (let s4 = 0; s4 < HARD_PITY_4; s4++) {
        const prob = piJoint[baseIdx + s4];
        if (prob === 0) continue;
        const p4 = getFourStarRate(s5 + 1, s4 + 1);
        const p3 = Math.max(0, 1.0 - p5 - p4);

        nextJoint[baseIdx + s4] += 0.5 * prob;
        // 5★ -> (0, 0)
        nextJoint[0] += 0.5 * prob * p5;
        // 4★ -> (s5 + 1, 0)
        if (p4 > 0 && s5 + 1 < HARD_PITY_5) {
          nextJoint[(s5 + 1) * HARD_PITY_4] += 0.5 * prob * p4;
        }
        // 3★ -> (s5 + 1, s4 + 1)
        if (p3 > 0 && s5 + 1 < HARD_PITY_5 && s4 + 1 < HARD_PITY_4) {
          nextJoint[(s5 + 1) * HARD_PITY_4 + (s4 + 1)] += 0.5 * prob * p3;
        }
      }
    }
    let diff = 0;
    for (let i = 0; i < N; i++) {
      diff += Math.abs(nextJoint[i] - piJoint[i]);
    }
    const tmp = piJoint;
    piJoint = nextJoint;
    nextJoint = tmp;
    if (diff < 1e-15) break;
  }

  let rate5Joint = 0;
  let rate4Joint = 0;
  let rate3Joint = 0;
  for (let s5 = 0; s5 < HARD_PITY_5; s5++) {
    const p5 = getFiveStarRate(s5 + 1);
    const baseIdx = s5 * HARD_PITY_4;
    for (let s4 = 0; s4 < HARD_PITY_4; s4++) {
      const prob = piJoint[baseIdx + s4];
      const p4 = getFourStarRate(s5 + 1, s4 + 1);
      const p3 = Math.max(0, 1.0 - p5 - p4);
      rate5Joint += prob * p5;
      rate4Joint += prob * p4;
      rate3Joint += prob * p3;
    }
  }

  return Object.freeze({
    expectedPulls5,
    rate5: exactRate5Closed,
    rate5Matrix,
    rate5Joint,
    rate4: rate4Joint,
    rate3: rate3Joint,
    matrixDelta: Math.abs(exactRate5Closed - rate5Matrix)
  });
}
