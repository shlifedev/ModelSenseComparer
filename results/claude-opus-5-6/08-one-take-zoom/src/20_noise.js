// 반복 가능한 노이즈 텍스처를 CPU에서 굽는다. 이미지 파일은 하나도 쓰지 않는다.
function perm(seed) { const r = RNG(seed), p = new Uint8Array(512), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) p[i] = a[i & 255]; return p; }
function fbm2(size, period, oct, seed) {
  const P = perm(seed), out = new Float32Array(size * size), gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) { gx[i] = Math.cos(i / 256 * TAU); gy[i] = Math.sin(i / 256 * TAU); }
  let amp = 1;
  for (let o = 0; o < oct; o++, period *= 2, amp *= 0.5) {
    const k = period / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10), y1 = (iy + 1) % period;
      for (let x = 0; x < size; x++) {
        const fx = x * k, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * tx * (tx * (tx * 6 - 15) + 10), x1 = (ix + 1) % period;
        const h = (X, Y) => P[P[(X + o * 37) & 255] + (Y & 255)];
        const a = h(ix, iy), b = h(x1, iy), c = h(ix, y1), d = h(x1, y1);
        const n0 = gx[a] * tx + gy[a] * ty, n1 = gx[b] * (tx - 1) + gy[b] * ty, n2 = gx[c] * tx + gy[c] * (ty - 1), n3 = gx[d] * (tx - 1) + gy[d] * (ty - 1);
        out[y * size + x] += amp * (n0 + (n1 - n0) * sx + (n2 - n0 + (n0 - n1 - n2 + n3) * sx) * sy);
      }
    }
  }
  return out;
}
function normalizeField(a, k = 2.4) { let m = 0, s = 0; for (const v of a) m += v; m /= a.length; for (const v of a) s += (v - m) ** 2; s = Math.sqrt(s / a.length); for (let i = 0; i < a.length; i++) a[i] = clamp(0.5 + (a[i] - m) / (2 * k * s), 0, 1); return a; }
function cells2(size, n, seed, cb) {
  const r = RNG(seed), px = new Float32Array(n * n), py = new Float32Array(n * n), id = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { px[i] = 0.08 + 0.84 * r(); py[i] = 0.08 + 0.84 * r(); id[i] = r(); }
  return (u, v) => { // u,v: 0..1 반복
    const x = u * n, y = v * n, ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9, f3 = 9, i1 = 0, i2 = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = mod(iy + j, n) * n + mod(ix + i, n), dx = ix + i + px[c] - x, dy = iy + j + py[c] - y, d = dx * dx + dy * dy;
      if (d < f1) { f3 = f2; f2 = f1; f1 = d; i2 = i1; i1 = id[c]; } else if (d < f2) { f3 = f2; f2 = d; i2 = id[c]; } else if (d < f3) f3 = d;
    }
    cb[0] = Math.sqrt(f1); cb[1] = Math.sqrt(f2); cb[2] = Math.sqrt(f3); cb[3] = (Math.abs(Math.sin((i1 + i2) * 91.7)) * 43.7) % 1; return cb;
  };
}
function bakeNoise2D() {
  const S = 512, a = normalizeField(fbm2(S, 4, 7, 11)), b = normalizeField(fbm2(S, 8, 6, 23)), w = fbm2(S, 32, 3, 5);
  normalizeField(w, 2.0);
  const cb = [0, 0, 0, 0], cell = cells2(S, 10, 77, cb), out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x; cell(x / S, y / S);
    out[i * 4] = a[i] * 255; out[i * 4 + 1] = b[i] * 255; out[i * 4 + 2] = clamp(1 - cb[0] * 1.1, 0, 1) * 255; out[i * 4 + 3] = w[i] * 255;
  }
  return { size: S, data: out };
}
// 우주 거대구조(보로노이 경계 = 필라멘트). 지상의 도로망에도 같은 텍스처를 쓴다.
function bakeWeb() {
  const S = 1024, cb = [0, 0, 0, 0], cell = cells2(S, 11, 4242, cb), wx = fbm2(S, 6, 5, 91), wy = fbm2(S, 6, 5, 92), cl = fbm2(S, 24, 5, 93), v = new Float32Array(S * S);
  normalizeField(cl, 2);
  let sum = 0, best = -1, bi = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x; cell(mod(x / S + wx[i] * 0.045, 1), mod(y / S + wy[i] * 0.045, 1));
    const e = cb[1] - cb[0], n = cb[2] - cb[0];
    const st = 0.10 + 1.5 * Math.pow(cb[3], 2); let f = 0.05 + st * 0.8 * Math.exp(-e / (0.035 + 0.03 * cb[3])) * (0.2 + 1.5 * cl[i]) + st * 0.20 * Math.exp(-e / 0.2) + 2.4 * Math.exp(-n / 0.10) * (0.4 + 1.1 * cl[i]);
    v[i] = f; sum += f;
    if (Math.exp(-n / 0.05) > best) { best = Math.exp(-n / 0.05); bi = i; }
  }
  const mean = sum / v.length, out = new Uint8Array(S * S); // 평균이 1/6이 되게 저장
  let m2 = 0; for (let i = 0; i < v.length; i++) { out[i] = clamp(v[i] / mean / 6, 0, 1) * 255; m2 += out[i] / 255; }
  return { size: S, data: out, mean: m2 / v.length, node: [(bi % S + 0.5) / S, (Math.floor(bi / S) + 0.5) / S] };
}
function bakeNoise3D() {
  const S = 64, out = new Uint8Array(S * S * S), P = perm(301), f = new Float32Array(S * S * S);
  const G = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
  let amp = 1;
  for (let o = 0, n = 4; o < 4; o++, n *= 2, amp *= 0.52) {
    const k = n / S;
    const g = (X, Y, Z, x, y, z) => { const q = G[P[P[P[(X % n + o * 17) & 255] + (Y % n)] + (Z % n)] % 12]; return q[0] * x + q[1] * y + q[2] * z; };
    for (let z = 0, i = 0; z < S; z++) { const fz = z * k, iz = fz | 0, tz = fz - iz, sz = tz * tz * (3 - 2 * tz);
      for (let y = 0; y < S; y++) { const fy = y * k, iy = fy | 0, ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < S; x++, i++) { const fx = x * k, ix = fx | 0, tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
          const a = lerp(lerp(g(ix, iy, iz, tx, ty, tz), g(ix + 1, iy, iz, tx - 1, ty, tz), sx), lerp(g(ix, iy + 1, iz, tx, ty - 1, tz), g(ix + 1, iy + 1, iz, tx - 1, ty - 1, tz), sx), sy);
          const b = lerp(lerp(g(ix, iy, iz + 1, tx, ty, tz - 1), g(ix + 1, iy, iz + 1, tx - 1, ty, tz - 1), sx), lerp(g(ix, iy + 1, iz + 1, tx, ty - 1, tz - 1), g(ix + 1, iy + 1, iz + 1, tx - 1, ty - 1, tz - 1), sx), sy);
          f[i] += amp * lerp(a, b, sz);
        } } }
  }
  normalizeField(f, 2.3); for (let i = 0; i < f.length; i++) out[i] = f[i] * 255;
  return { size: S, data: out };
}
