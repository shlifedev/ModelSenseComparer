// Deterministic 32-bit xorshift PRNG (zero Math.random).

export class DeterministicRNG {
  constructor(seed) {
    this.state = (seed | 0) || 0x12345678;
    // Mix initial seed thoroughly
    this.nextU32();
    this.nextU32();
  }

  nextU32() {
    let x = this.state | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x | 0;
    return x >>> 0;
  }

  // Returns integer in [0, maxExclusive - 1]
  nextInt(maxExclusive) {
    maxExclusive = maxExclusive | 0;
    if (maxExclusive <= 1) return 0;
    return (this.nextU32() % (maxExclusive >>> 0)) | 0;
  }

  // Returns integer in [minInclusive, maxInclusive]
  nextRange(minInclusive, maxInclusive) {
    minInclusive = minInclusive | 0;
    maxInclusive = maxInclusive | 0;
    if (maxInclusive <= minInclusive) return minInclusive;
    return (minInclusive + this.nextInt((maxInclusive - minInclusive + 1) | 0)) | 0;
  }

  clone() {
    const r = new DeterministicRNG(1);
    r.state = this.state | 0;
    return r;
  }
}
