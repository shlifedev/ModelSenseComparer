// Pure deterministic PRNG (Mulberry32) with explicit state passing.
// Zero side effects, zero Date/Math.random usage.

export function nextRand(rngState) {
  let t = (rngState + 0x6D2B79F5) >>> 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: nextState };
}

export function randInt(rngState, min, maxInclusive) {
  const { value, state } = nextRand(rngState);
  const span = maxInclusive - min + 1;
  return { value: min + Math.floor(value * span), state };
}

export function randPick(rngState, list) {
  if (!list || list.length === 0) return { value: null, state: rngState };
  const { value: idx, state } = randInt(rngState, 0, list.length - 1);
  return { value: list[idx], state };
}

export function randShuffle(rngState, list) {
  const arr = list.slice();
  let s = rngState;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = randInt(s, 0, i);
    s = r.state;
    const tmp = arr[i];
    arr[i] = arr[r.value];
    arr[r.value] = tmp;
  }
  return { value: arr, state: s };
}
