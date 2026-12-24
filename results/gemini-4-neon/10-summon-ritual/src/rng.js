// Deterministic, seedable PRNG (Mulberry32) with safe fallback seed generation.

export function createSeed() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] >>> 0;
  }
  return ((Date.now() ^ (Math.random() * 0x100000000)) >>> 0);
}

export function createRng(seed = createSeed()) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const rng = function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.seed = seed >>> 0;
  rng.getState = () => state >>> 0;
  return rng;
}
