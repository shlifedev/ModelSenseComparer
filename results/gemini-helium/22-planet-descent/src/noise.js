// Fast, zero-allocation Float64 3D Value/Gradient Noise for procedural planet generation.
// Uses precomputed permutation table and smooth quintic interpolation so analytic
// gradients are C2-continuous across cell boundaries and across patch/cube-face seams.

const PERM = new Uint8Array(512);
const GRAD = new Float64Array(256 * 3);

function initTables(seed = 20261224) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];

  // Uniform unit gradient vectors on the sphere
  for (let i = 0; i < 256; i++) {
    const z = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const r = Math.sqrt(Math.max(0, 1 - z * z));
    GRAD[i * 3] = r * Math.cos(phi);
    GRAD[i * 3 + 1] = z;
    GRAD[i * 3 + 2] = r * Math.sin(phi);
  }
}

initTables();

// Scratch output for analytic gradient noise (avoid heap allocs in hot loops)
export const gGrad = new Float64Array(4); // [val, dx, dy, dz]

// C2 quintic gradient noise returning value in approx [-1, 1]
export function gradNoise3(x, y, z) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);

  const fx = x - X;
  const fy = y - Y;
  const fz = z - Z;

  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

  const xi = X & 255;
  const yi = Y & 255;
  const zi = Z & 255;

  const p0 = PERM[xi] + yi;
  const p1 = PERM[xi + 1] + yi;
  const p00 = PERM[p0] + zi;
  const p01 = PERM[p0 + 1] + zi;
  const p10 = PERM[p1] + zi;
  const p11 = PERM[p1 + 1] + zi;

  const g000 = PERM[p00] * 3;
  const g001 = PERM[p00 + 1] * 3;
  const g010 = PERM[p01] * 3;
  const g011 = PERM[p01 + 1] * 3;
  const g100 = PERM[p10] * 3;
  const g101 = PERM[p10 + 1] * 3;
  const g110 = PERM[p11] * 3;
  const g111 = PERM[p11 + 1] * 3;

  const n000 = GRAD[g000] * fx + GRAD[g000 + 1] * fy + GRAD[g000 + 2] * fz;
  const n100 = GRAD[g100] * (fx - 1) + GRAD[g100 + 1] * fy + GRAD[g100 + 2] * fz;
  const n010 = GRAD[g010] * fx + GRAD[g010 + 1] * (fy - 1) + GRAD[g010 + 2] * fz;
  const n110 = GRAD[g110] * (fx - 1) + GRAD[g110 + 1] * (fy - 1) + GRAD[g110 + 2] * fz;
  const n001 = GRAD[g001] * fx + GRAD[g001 + 1] * fy + GRAD[g001 + 2] * (fz - 1);
  const n101 = GRAD[g101] * (fx - 1) + GRAD[g101 + 1] * fy + GRAD[g101 + 2] * (fz - 1);
  const n011 = GRAD[g011] * fx + GRAD[g011 + 1] * (fy - 1) + GRAD[g011 + 2] * (fz - 1);
  const n111 = GRAD[g111] * (fx - 1) + GRAD[g111 + 1] * (fy - 1) + GRAD[g111 + 2] * (fz - 1);

  const nx00 = n000 + ux * (n100 - n000);
  const nx10 = n010 + ux * (n110 - n010);
  const nx01 = n001 + ux * (n101 - n001);
  const nx11 = n011 + ux * (n111 - n011);

  const nxy0 = nx00 + uy * (nx10 - nx00);
  const nxy1 = nx01 + uy * (nx11 - nx01);

  return (nxy0 + uz * (nxy1 - nxy0)) * 1.15;
}

// Fast seeded 2D value noise for surface micro-hummocks & dunes (zero alloc)
export function hash2(ix, iz) {
  let n = Math.imul(ix & 0x7fff, 374761393) + Math.imul(iz & 0x7fff, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function fbm3(x, y, z, octaves, lacunarity = 2.03, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * gradNoise3(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
    // Slight axis shift to avoid lattice alignment across octaves
    const tx = x + 13.7;
    const ty = y - 7.3;
    const tz = z + 5.1;
    x = tx; y = ty; z = tz;
  }
  return sum / norm;
}

// Ridged multifractal for alpine mountain spines (returns [0, 1])
export function ridged3(x, y, z, octaves, lacunarity = 2.12, gain = 0.52) {
  let sum = 0;
  let amp = 0.55;
  let weight = 1.0;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(gradNoise3(x * freq, y * freq, z * freq));
    if (n < 0) n = 0;
    n *= n * weight;
    weight = Math.min(1, Math.max(0.15, n * 1.85));
    sum += n * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
    x += 17.3; y += 9.1; z -= 11.7;
  }
  return sum / norm;
}

// Deterministic hash in [0, 1] for scattered boulders / pebbles
export function hash3i(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
