// Deterministic, serializable PRNG (Mulberry32)
// Entire RNG state is a single uint32 integer so save/resume is bit-exact.

export function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed ?? '1');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

export function createRng(seed) {
  return { state: normalizeSeed(seed) };
}

export function nextFloat(rng) {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(rng, min, max) {
  if (max <= min) return min;
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

export function pickOne(rng, arr) {
  if (!arr || arr.length === 0) return undefined;
  return arr[Math.floor(nextFloat(rng) * arr.length)];
}

export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(rng) * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function pickWeighted(rng, items, weightFn) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += Math.max(0, weightFn(items[i]));
  }
  if (total <= 0) return items[0];
  let roll = nextFloat(rng) * total;
  for (let i = 0; i < items.length; i++) {
    roll -= Math.max(0, weightFn(items[i]));
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function forkRng(rng, salt) {
  const s = (nextInt(rng, 1, 0x7fffffff) ^ normalizeSeed(salt)) >>> 0;
  return createRng(s);
}
