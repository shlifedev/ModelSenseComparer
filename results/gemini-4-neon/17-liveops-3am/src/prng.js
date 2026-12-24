// Deterministic PRNG (mulberry32) and fast precomputed Gaussian-like noise LUT
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 65,536 precomputed standard-normal-ish samples (sum of 3 uniforms, zero-mean, std ~1)
  const LUT_SIZE = 65536;
  const LUT_MASK = LUT_SIZE - 1;
  const NOISE_LUT = new Float32Array(LUT_SIZE);

  (function initLUT() {
    const rng = mulberry32(0x3a401105);
    for (let i = 0; i < LUT_SIZE; i++) {
      // Bates/Irwin-Hall approximation to N(0, 1)
      const g = (rng() + rng() + rng() - 1.5) * 2.0;
      NOISE_LUT[i] = g;
    }
  })();

  // Smooth deterministic drift wave
  function smoothWave(t, period, phase) {
    return Math.sin(((t + phase) / period) * Math.PI * 2);
  }

  LiveOps.PRNG = {
    mulberry32,
    NOISE_LUT,
    LUT_MASK,
    smoothWave,
  };
})(window);
