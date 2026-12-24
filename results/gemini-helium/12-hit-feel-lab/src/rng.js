(function (HFL) {
  'use strict';

  /**
   * Seeded deterministic PRNG (Mulberry32).
   * Every simulation instance owns its own stream so A/B split compare
   * and ?demo=1 runs replay identically.
   */
  class SeededRNG {
    constructor(seed) {
      this.seed = (seed >>> 0) || 1;
      this.state = this.seed;
    }

    reset(seed) {
      if (seed !== undefined) this.seed = (seed >>> 0) || 1;
      this.state = this.seed;
    }

    cloneState() {
      return this.state >>> 0;
    }

    setState(s) {
      this.state = s >>> 0;
    }

    next() {
      let t = (this.state += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    range(min, max) {
      return min + (max - min) * this.next();
    }

    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    }

    signed() {
      return this.next() * 2 - 1;
    }
  }

  /** Pure deterministic hash in [-1, 1] for scrubbing-safe visual jitter */
  function hashSigned(a, b, c) {
    let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return (h / 4294967295) * 2 - 1;
  }

  HFL.SeededRNG = SeededRNG;
  HFL.hashSigned = hashSigned;
})((window.HFL = window.HFL || {}));
