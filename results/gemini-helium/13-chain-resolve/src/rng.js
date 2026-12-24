// Pure deterministic PRNG (mulberry32). Zero globals, zero Math.random.

export function nextRand(state) {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: s >>> 0 };
}

export function randInt(state, min, maxInclusive) {
  const r = nextRand(state);
  const span = maxInclusive - min + 1;
  return { value: min + Math.floor(r.value * span), state: r.state };
}

export function pickOne(state, arr) {
  if (!arr.length) return { value: undefined, state };
  const r = randInt(state, 0, arr.length - 1);
  return { value: arr[r.value], state: r.state };
}

export function shuffleWithRng(state, arr) {
  const out = arr.slice();
  let s = state >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    const r = randInt(s, 0, i);
    s = r.state;
    const tmp = out[i];
    out[i] = out[r.value];
    out[r.value] = tmp;
  }
  return { value: out, state: s };
}
