'use strict';
const lattice = new Float32Array(65536);
{
  let r = rng(3228);
  for (let i = 0; i < lattice.length; i++) lattice[i] = r() * 2 - 1;
}
function noise(x, y) {
  let ix = floor(x),
    iy = floor(y),
    v = (iy & 255) << 8,
    u = (v + 256) & 65535,
    X = ix & 255,
    U = (ix + 1) & 255;
  x -= ix;
  y -= iy;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  let a = lattice[v + X],
    b = lattice[u + X];
  return mix(a + x * (lattice[v + U] - a), b + x * (lattice[u + U] - b), y);
}
function fractal(x, y, count = 6, persist = 0.52) {
  let s = 0,
    a = 1;
  for (let j = 0; j < count; j++) {
    s += a * noise(x, y);
    let u = 1.69 * x + 1.21 * y;
    y = 1.69 * y - 1.21 * x - 33.12;
    x = u + 71.53;
    a *= persist;
  }
  return s;
}
const planetTiles = [],
  stormTiles = [];
function raster(n, fn) {
  let a = makeCanvas(n, n),
    ctx = a.getContext('2d'),
    im = ctx.createImageData(n, n),
    d = im.data;
  for (let y = 0, k = 0; y < n; y++)
    for (let x = 0; x < n; x++, k += 4) fn((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5, d, k);
  ctx.putImageData(im, 0, 0);
  return a;
}
const globeLevels = [
  [1.49, 1792],
  [-0.54, 1216],
  [-2.29, 1152],
  [-4, 1152],
  [-5.77, 1152],
  [-7.43, 1152],
  [-9.19, 1088],
  [-10.94, 1088],
  [-12.7, 1024],
  [-14.44, 1024],
  [-16.11, 1024],
  [-17.84, 896],
  [-19.5, 896],
];
const coastBase = fractal(14.1, 5.6, 10, 0.56);
function globeTile(i) {
  let [level, n] = globeLevels[i],
    size = 2 ** level,
    coarse = i === 0;
  let random = rng(831 + i);
  return raster(n, (u, v, d, k) => {
    let x = u * size,
      y = v * size,
      X = x + 0.256,
      Y = y - 0.198,
      R = X * X + Y * Y;
    if (R > 1) {
      if (R > 1.39) return;
      let b = exp(-17 * (R - 1)),
        light = clamp(0.48 + 0.68 * X - 0.29 * Y);
      d[k] = 85 + 148 * b ** 5;
      d[k + 1] = 136 + 117 * b ** 3;
      d[k + 2] = 255;
      d[k + 3] = (192 * b + 59 * b ** 0.18) * light;
      return;
    }
    let Z = sqrt(1 - R);
    let sx = x + X * (1 - Z) * 0.59 - 0.0082,
      sy = y + Y * (1 - Z) * 0.59 + 0.0063;
    let solar = 0.853 * X - 0.423 * Y - 0.435 * Z;
    let day = smooth(-0.16, 0.37, solar),
      light = clamp(solar * 1.47 + 0.26),
      rim = (1 - Z) ** 3;
    let land = fractal(sx * 5 + 14.1, sy * 5 + 5.6, 11, 0.56) - coastBase + 0.081;
    let gulf = fractal(x * 72 + 36, y * 72 + 17, 7, 0.55);
    land += gulf * 0.043;
    let elevation = clamp(0.35 * land + gulf * 0.13 + 0.32),
      ice = smooth(0.65, 0.95, abs(Y) + gulf * 0.065);
    let red, green, blue;
    if (land > 0) {
      red = 15 + light * (47 + 98 * elevation + ice * 65);
      green = 27 + light * (89 + 58 * elevation + ice * 78);
      blue = 49 + light * (93 - 4 * elevation + ice * 97);
    } else {
      let shallows = exp(land * 13);
      red = 7 + day * 12;
      green = 19 + light * (59 + 88 * shallows);
      blue = 44 + light * (119 + 58 * shallows);
    }
    let clouds = 0;
    if (i < 8 || Math.max(abs(x), abs(y)) > 0.0001) {
      // Two storm systems curl the same cloud field around their cores.
      let ax = sx - 0.31,
        ay = sy + 0.12;
      let a = 3.8 * exp(-10 * hypot(ax, ay)),
        cs = cos(a),
        sn = sin(a);
      let cx = cs * ax - sn * ay + 0.31,
        cy = sn * ax + cs * ay - 0.12;
      let q = fractal(cx * 10 + 21, cy * 13 + 12, 4);
      clouds = fractal(cx * 17 + q * 0.57 + 8, cy * 29 + q * 0.62 + 45, 8, 0.58);
      clouds = smooth(-0.06, 1.08, clouds + q * 0.25) * smooth(0.0002, 0.032, hypot(x, y));
    }
    if (day < 0.82) {
      let density = fractal(sx * 228 + 22.7, sy * 228 + 9.9, 5, 0.62);
      let dist = hypot(x, y);
      // Nested road networks. Small towns resolve into individual blocks.
      let speed = dist < 0.001 ? 948000 : dist < 0.006 ? 176000 : dist < 0.059 ? 32600 : 8520;
      let street = noise(x * speed + 139, y * speed + 86);
      let block = fractal(x * 1330 + 19, y * 1330 + 41, 5, 0.65);
      let b = exp(-abs(land) * 11),
        near = exp(-hypot(x, y) * 1831);
      let glow =
        clamp(0.19 + density * 0.69 + b * 0.87 + block * 0.26 + near * 1.47) *
        clamp(b + 0.52 + density * 0.49 + near);
      let wires = abs(fractal(x * speed * 0.108 + 18, y * speed * 0.108 + 57, 4, 0.46));
      let lights = glow * (0.17 + 0.14 * block + 1.67 * clamp(street + 0.16) ** 5 + 0.84 * exp(-wires * 20));
      if (dist < 0.007) {
        let town = fractal(x * 13151 + 7, y * 13151 + 25, 5, 0.6);
        let building = noise(x * 427550 + 41, y * 427550 + 35);
        let suburbs = clamp(0.3 + 0.67 * town + 0.32 * block + 0.14 * street);
        lights =
          glow *
          (0.075 +
            (0.24 + 1.29 * random() ** 4 + 0.93 * clamp(building + 0.22) ** 3) * suburbs +
            0.68 * exp(-wires * 21) * (0.23 + suburbs));
      }
      if (coarse) lights = glow * (0.31 + random() ** 5 * 1.53);
      if (dist < 0.00064) lights *= smooth(0.00009, 0.00059, dist);
      lights *= smooth(-0.032, 0.006, land) * (1 - day) * (1 - clouds * 0.92);
      red += lights * 247;
      green += lights * (153 + clamp(lights - 1) * 40);
      blue += lights * 51;
    }
    let dusk = exp(-abs(solar + 0.017) * 12),
      edge = exp(-Z * 11);
    let white = light * 142;
    red = mix(red, 46 + white * 1.35, clouds) + rim * 67 + dusk * 17 + edge * 169;
    green = mix(green, 63 + white * 1.26, clouds) + rim * 132 + dusk * 12 + edge * 163;
    blue = mix(blue, 100 + white * 1.07, clouds) + rim * 191 + dusk * 22 + edge * 148;
    let dust = random() * 4;
    d[k] = red + dust;
    d[k + 1] = green + dust;
    d[k + 2] = blue + dust;
    // Spatial border of a terrain inset. It never changes with playback time.
    d[k + 3] = coarse ? 255 : 255 * smooth(0.5, 0.354, hypot(u, v));
  });
}
function planet() {
  local(27);
  for (let i = 0; i < globeLevels.length; i++) {
    const level = globeLevels[i][0] + 27,
      w = 2 ** (level - 27);
    // Each inset has its own sampling grid, but shared world coordinates.
    if (i < globeLevels.length - 1 && z < 27 + globeLevels[i + 1][0] - 1.6) continue;
    if (i && z > level + 8) continue;
    if (!planetTiles[i]) planetTiles[i] = globeTile(i);
    c.drawImage(planetTiles[i], -w / 2, -w / 2, w, w);
  }
}
function stormTile(i) {
  const seed = 12 + i * 57;
  return raster(970, (u, v, d, k) => {
    let r = hypot(u, v);
    if (r > 0.5 || r < 0.025) return;
    let x = u * 8 + seed,
      y = v * 10 + 8.03;
    let bend = fractal(x * 0.55, y * 0.55, 4);
    let a = fractal(x + bend * 0.78, y + bend * 0.41, 8, 0.58);
    let b = fractal(x * 1.83 + 7, y * 1.83, 5, 0.58);
    let density = smooth(-0.58, 1.06, a + 0.22 * b + 0.09) * smooth(0.5, 0.31, r) * smooth(0.023, 0.136, r);
    let lit = clamp(0.38 + 0.33 * a + 0.22 * b + u * 0.42 - v * 0.39);
    let amber = clamp(bend + 0.23);
    d[k] = 29 + lit * 114 + amber * 43;
    d[k + 1] = 38 + lit * 132 + amber * 18;
    d[k + 2] = 74 + lit * 135;
    d[k + 3] = 231 * density;
  });
}
function storms() {
  [15.8, 18.25, 20.75, 23.2].forEach((stop, i) => {
    if (z < stop - 5.43 || z > stop + 6.6) return;
    if (!stormTiles[i]) stormTiles[i] = stormTile(i);
    local(stop);
    c.drawImage(stormTiles[i], -0.5, -0.5, 1, 1);
  });
}
