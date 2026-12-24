// Deterministic 32-bit XorShift PRNG for simulation & reproducible network/verification runs.

export function createPRNG(seed = 0x1337beef) {
  let state = (seed | 0) || 0x9e3779b9;
  return {
    getState() {
      return state >>> 0;
    },
    setState(s) {
      state = (s | 0) || 0x9e3779b9;
    },
    nextUint32() {
      let x = state | 0;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      state = x | 0;
      return state >>> 0;
    },
    nextFloat() {
      return this.nextUint32() / 4294967296;
    },
    nextInt(min, max) {
      const span = (max - min + 1) | 0;
      if (span <= 1) return min | 0;
      return (min + (this.nextUint32() % span)) | 0;
    },
  };
}

// Pure functional step for embedding directly inside SimState without closures
export function stepSeed(seed) {
  let x = (seed | 0) || 0x9e3779b9;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}
