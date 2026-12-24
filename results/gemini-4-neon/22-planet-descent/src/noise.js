// Fast deterministic Float64 3D Simplex & Gradient Noise for planet terrain synthesis

// Permutation table (seeded deterministically, zero external dependencies)
const PERM = new Uint8Array(512);
const PERM_MOD12 = new Uint8Array(512);

(function initPerm() {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 13374291;
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) {
    PERM[i] = p[i & 255];
    PERM_MOD12[i] = PERM[i] % 12;
  }
})();

const GRAD3 = new Int8Array([
   1, 1, 0,  -1, 1, 0,   1,-1, 0,  -1,-1, 0,
   1, 0, 1,  -1, 0, 1,   1, 0,-1,  -1, 0,-1,
   0, 1, 1,   0,-1, 1,   0, 1,-1,   0,-1,-1,
]);

const F3 = 1.0 / 3.0;
const G3 = 1.0 / 6.0;

// 3D Simplex noise in Float64, returns roughly [-1, 1]
export function simplex3D(xin, yin, zin) {
  let n0 = 0, n1 = 0, n2 = 0, n3 = 0;

  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const X0 = i - t;
  const Y0 = j - t;
  const Z0 = k - t;
  const x0 = xin - X0;
  const y0 = yin - Y0;
  const z0 = zin - Z0;

  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0)      { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else               { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0)       { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0)  { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else               { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }

  const x1 = x0 - i1 + G3;
  const y1 = y0 - j1 + G3;
  const z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2.0 * G3;
  const y2 = y0 - j2 + 2.0 * G3;
  const z2 = z0 - k2 + 2.0 * G3;
  const x3 = x0 - 1.0 + 3.0 * G3;
  const y3 = y0 - 1.0 + 3.0 * G3;
  const z3 = z0 - 1.0 + 3.0 * G3;

  const ii = i & 255;
  const jj = j & 255;
  const kk = k & 255;

  let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0) {
    const gi0 = PERM_MOD12[ii + PERM[jj + PERM[kk]]] * 3;
    t0 *= t0;
    n0 = t0 * t0 * (GRAD3[gi0] * x0 + GRAD3[gi0 + 1] * y0 + GRAD3[gi0 + 2] * z0);
  }

  let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0) {
    const gi1 = PERM_MOD12[ii + i1 + PERM[jj + j1 + PERM[kk + k1]]] * 3;
    t1 *= t1;
    n1 = t1 * t1 * (GRAD3[gi1] * x1 + GRAD3[gi1 + 1] * y1 + GRAD3[gi1 + 2] * z1);
  }

  let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0) {
    const gi2 = PERM_MOD12[ii + i2 + PERM[jj + j2 + PERM[kk + k2]]] * 3;
    t2 *= t2;
    n2 = t2 * t2 * (GRAD3[gi2] * x2 + GRAD3[gi2 + 1] * y2 + GRAD3[gi2 + 2] * z2);
  }

  let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0) {
    const gi3 = PERM_MOD12[ii + 1 + PERM[jj + 1 + PERM[kk + 1]]] * 3;
    t3 *= t3;
    n3 = t3 * t3 * (GRAD3[gi3] * x3 + GRAD3[gi3 + 1] * y3 + GRAD3[gi3 + 2] * z3);
  }

  return 32.0 * (n0 + n1 + n2 + n3);
}

// Band-limited FBM: smoothly attenuates octaves approaching Nyquist frequency (maxFreq)
export function fbm3D(x, y, z, octaves, lacunarity, gain, baseFreq, maxFreq) {
  let sum = 0.0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0.0;
  for (let i = 0; i < octaves; i++) {
    if (freq > maxFreq) break;
    // Smooth Nyquist roll-off over the top octave so detail morphs in continuously
    let weight = 1.0;
    if (freq > maxFreq * 0.45) {
      const t = (maxFreq - freq) / (maxFreq * 0.55);
      weight = t * t * (3.0 - 2.0 * t);
    }
    sum += simplex3D(x * freq, y * freq, z * freq) * amp * weight;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

// Band-limited Ridged Multifractal for sharp alpine mountain ranges
export function ridged3D(x, y, z, octaves, lacunarity, gain, baseFreq, maxFreq) {
  let sum = 0.0;
  let amp = 0.5;
  let freq = baseFreq;
  let prev = 1.0;
  let norm = 0.0;
  for (let i = 0; i < octaves; i++) {
    if (freq > maxFreq) break;
    let weight = 1.0;
    if (freq > maxFreq * 0.45) {
      const t = (maxFreq - freq) / (maxFreq * 0.55);
      weight = t * t * (3.0 - 2.0 * t);
    }
    let n = 1.0 - Math.abs(simplex3D(x * freq, y * freq, z * freq));
    n = n * n;
    n *= prev;
    prev = Math.min(1.0, Math.max(0.2, n * 1.8));
    sum += n * amp * weight;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}
