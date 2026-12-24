export class RNG {
  constructor(seed = 0x9e3779b9) {
    this.state = (seed >>> 0) || 0x12345678;
  }

  seed(s) {
    this.state = (s >>> 0) || 0x12345678;
  }

  nextU32() {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state;
  }

  next() {
    return (this.nextU32() >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + this.next() * (max - min);
  }

  int(min, max) {
    return min + (this.nextU32() % (max - min + 1));
  }

  chance(p) {
    return this.next() < p;
  }

  pick(arr) {
    return arr[this.nextU32() % arr.length];
  }
}

export function hash2D(x, y, seed = 1337) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function valueNoise2D(x, y, seed = 1337) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const n00 = (hash2D(xi, yi, seed) & 0xffff) / 65535;
  const n10 = (hash2D(xi + 1, yi, seed) & 0xffff) / 65535;
  const n01 = (hash2D(xi, yi + 1, seed) & 0xffff) / 65535;
  const n11 = (hash2D(xi + 1, yi + 1, seed) & 0xffff) / 65535;
  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

export function fbm2D(x, y, octaves = 3, seed = 1337) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
