// Deterministic PRNG (mulberry32) and exact IEEE-754 FNV-1a state hasher.

export class SeededRNG {
  constructor(seed = 0x12345678) {
    this.state = seed >>> 0;
  }

  nextU32() {
    let t = (this.state += 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  next() {
    return this.nextU32() / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }

  int(min, maxInclusive) {
    return min + (this.nextU32() % (maxInclusive - min + 1));
  }
}

// Bit-exact IEEE-754 FNV-1a 32-bit hasher for deterministic world verification
const _f64 = new Float64Array(1);
const _u32 = new Uint32Array(_f64.buffer);

export class StateHasher {
  constructor() {
    this.h = 0x811c9dc5;
  }

  reset() {
    this.h = 0x811c9dc5;
  }

  addU32(v) {
    let h = this.h;
    v >>>= 0;
    h ^= v & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (v >>> 8) & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (v >>> 16) & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (v >>> 24) & 0xff; h = Math.imul(h, 0x01000193);
    this.h = h >>> 0;
  }

  addF64(x) {
    // Normalize -0.0 to +0.0 so sign of zero never causes spurious hash diffs
    _f64[0] = x === 0 ? 0 : x;
    this.addU32(_u32[0]);
    this.addU32(_u32[1]);
  }

  hex() {
    return (this.h >>> 0).toString(16).padStart(8, '0');
  }
}
