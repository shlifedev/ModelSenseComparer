'use strict';
const GAL = 59.25,
  MOTH = 62.95;
let whirl, luna, gasBall, solar;
const fogs = {},
  fields = {},
  gasStops = [30.4, 33.28, 36.65, 39.8, 42.84, 45.95, 49.07, 52.12, 55.45, 58.2];
const spaceInk = '#080d24';
function nebula(i) {
  const r = rng(125 + i),
    rot = i * 2.1,
    cs = cos(rot),
    sn = sin(rot),
    base = 4 + i * 16;
  const colors = [
    [48, 82, 162],
    [37, 123, 158],
    [100, 58, 140],
    [146, 50, 81],
    [42, 94, 182],
    [157, 60, 95],
    [77, 68, 161],
    [31, 136, 180],
    [160, 57, 99],
    [61, 116, 181],
  ];
  let [red, green, blue] = colors[i];
  return raster(640, (u, v, d, k) => {
    let radius = hypot(u, v);
    if (radius > 0.496 || radius < 0.022) return;
    let x = u * cs - v * sn,
      y = u * sn + v * cs;
    let warp = fractal(5 * x + base, 5 * y + 12, 4),
      a = fractal(6 * x + base + warp * 0.91, 12 * y + warp * 0.79 + 20, 7, 0.59);
    let cloud = clamp(0.33 + 0.38 * a + 0.18 * warp - abs(y + 0.13 * x + 0.028 * warp) * 1.01);
    let mist = clamp(1 - abs(y + 0.087 * warp) * 2.56);
    let dense = clamp(1 - abs(a + 0.21) * 3);
    let b = 0.2 + 0.7 * cloud + 0.36 * dense * cloud;
    d[k] = red * b + cloud ** 4 * 95;
    d[k + 1] = green * b + cloud ** 3 * 71;
    d[k + 2] = blue * b + cloud * 43;
    d[k + 3] = (21 + 154 * cloud + 27 * mist + r() * 6) * smooth(0.49, 0.287, radius) * smooth(0.023, 0.111, radius);
  });
}
function galaxyArt() {
  let r = rng(20043);
  const w = 1800;
  const disk = raster(w, (u, v, d, k) => {
    let x = u * 2.22,
      y = v * 2.22;
    let X = 0.943 * x - 0.333 * y,
      Y = (0.333 * x + 0.943 * y) * 1.63;
    let dist = hypot(X, Y);
    if (dist > 1.32 || hypot(x, y) > 1.07) return;
    let phase = Math.atan2(Y, X) * 2 + 7.6 * Math.log(0.045 + dist);
    let dust = fractal(21 * x + 3, 28 * y + 4, 6, 0.62);
    let fine = fractal(112 * X, 121 * Y, 4, 0.62);
    let f = cos(phase + dust * 0.59 + 0.18 * sin(5 * X));
    let arm = clamp(0.35 + 0.42 * f + 0.17 * cos(2 * phase + 1.4) + 0.23 * dust + 0.18 * fine + r() * 0.16);
    let band = (0.15 + arm ** 1.45 * 1.33) * exp(-1.7 * dist);
    let hot = exp(-dist * 8.1),
      nucleus = exp(-dist * 28);
    let veil = 1 - 0.72 * clamp((dust + 0.32 * fine - 0.19) * 1.24) * smooth(0.03, 0.25, dist);
    let amber = clamp(1.12 - 2 * dist + 0.19 * fine),
      pink = clamp((fine - 0.75) * 1.5);
    let a = 0.91 + 1.67 * r() ** 6;
    d[k] = a * ((81 + amber * 198 + pink * 180) * band + 417 * hot) * veil + 253 * nucleus;
    d[k + 1] = a * ((131 + amber * 125) * band + 260 * hot) * veil + 244 * nucleus;
    d[k + 2] = a * ((265 - amber * 119) * band + 133 * hot) * veil + 219 * nucleus;
    d[k + 3] = 255 * smooth(1.06, 0.75, hypot(x, y)) * smooth(1.31, 0.85, dist);
  });
  return bake(w, w, () => {
    c.drawImage(disk, 0, 0);
    c.translate(w / 2, w / 2);
    c.rotate(-0.34);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 38000; i++) {
      let a = r() ** 0.85 * 770,
        phase = -(Math.log(0.045 + a / 811) * 3.8) + Math.PI * (i % 2) + (r() + r() + r() - 1.5) * 0.84;
      let x = a * cos(phase),
        y = a * sin(phase) * 0.614;
      let color = i % 18 === 0 ? '#ff837c' : i % 4 ? '#93c8ff' : '#fff0be';
      c.globalAlpha = 0.16 + 0.74 * r();
      if (i % 79 === 0) glow(x, y, 4 + r() ** 3 * 26, color, 0.61);
      if (i % 547 === 0) star(x, y, r() * 11 + 3, '#effdff');
      dot(x, y, 0.33 + 1.18 * r() ** 5, color);
    }
    c.globalAlpha = 0.86;
    glow(0, 0, 109, '#ffd28d');
    glow(0, 0, 48, '#ffedbc');
    // A low-density pocket within the arm surrounds the local cluster.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 1;
    let x = w * (0.5 + 0.208 / 2.22),
      y = w * (0.5 - 0.065 / 2.22);
    dot(x, y, 157, radial(x, y, 157, '#000', '#000000f4', '#0000009a', '#0000002a', '#00000000'));
    dot(x, y, 23, '#000');
    c.globalCompositeOperation = 'source-over';
  });
}
function drawGalaxy() {
  const s = local(GAL);
  if (!whirl) whirl = galaxyArt();
  c.save();
  c.beginPath();
  c.arc(-0.208, 0.065, 1.084, 0, TAU);
  c.clip();
  rect(-1.3, -1.03, 2.2, 2.2, spaceInk);
  c.globalCompositeOperation = 'lighter';
  c.drawImage(whirl, -1.318, -1.045, 2.22, 2.22);
  c.globalCompositeOperation = 'source-over';
  c.restore();
}
function starField() {
  // Micro-stars, diffraction rays and gas occupy rings at successive scales.
  c.globalCompositeOperation = 'lighter';
  for (let i = gasStops.length - 1; i >= 0; i--) {
    let a = gasStops[i];
    if (z < a - 5.65 || z > a + 6) continue;
    if (!fogs[i]) fogs[i] = nebula(i);
    local(a);
    c.drawImage(fogs[i], -0.5, -0.5, 1, 1);
  }
  for (let j = min(59, ceil(z + 2.33)); j >= max(26, floor(z - 6)); j--) {
    if (!fields[j]) {
      let r = rng(117 + j * 23741),
        f = (fields[j] = []);
      for (let i = 0; i < 420; i++) {
        let a = r() * TAU,
          b = 0.143 + 0.341 * r(),
          size = r() ** 5;
        f.push([
          b * cos(a),
          b * sin(a),
          0.00047 + size * 0.00113,
          r() * TAU,
          ['#87baff', '#edeaff', '#ffc27d', '#78f6ff', '#ffffff'][i % 5],
        ]);
      }
    }
    let scale = local(j);
    c.setTransform(1, 0, 0, 1, anchorX, anchorY);
    for (let [u, v, r, p, col] of fields[j]) {
      let x = u * scale,
        y = v * scale;
      if (abs(x) > W * 0.746 || abs(y) > H * 0.94) continue;
      let h = r * scale;
      c.globalAlpha = (0.72 + 0.25 * sin(p + 1.82 * t)) * min(1, 0.21 + h * 1.4) * smooth(0.013, 0.184, scale / W);
      if (h > 2.2) {
        glow(x, y, h * 4.9, col, 0.4);
        if (p > 4.3) star(x, y, h * 3.57, col);
      }
      dot(x, y, max(0.68, h), col);
    }
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
}
function ball(type) {
  const rand = rng(524);
  return raster(640, (u, v, d, k) => {
    let x = u * 2,
      y = v * 2,
      h = x * x + y * y;
    if (h > 1) return;
    let z = sqrt(1 - h),
      a = clamp(0.24 - 0.78 * x - 0.54 * y + 0.26 * z),
      e = (1 - z) ** 3;
    if (type === 1) {
      let b = fractal(x * 6, y * 6, 6, 0.64),
        f = fractal(x * 34, y * 34, 4, 0.55);
      let v = (0.2 + 0.8 * a) * clamp(0.71 + 0.21 * b + 0.11 * f + 0.041 * rand());
      d[k] = 197 * v + 65 * e;
      d[k + 1] = 212 * v + 76 * e;
      d[k + 2] = 241 * v + 91 * e;
    } else if (type === 2) {
      let n = fractal(x * 6 + 41, y * 5, 6, 0.55);
      let y1 = y + z * 0.067 + 0.023 * n;
      let val = 0.5 + 0.2 * sin(y1 * 27) + 0.06 * sin(y1 * 127) + 0.15 * n;
      d[k] = 32 + 232 * val * a + 45 * e;
      d[k + 1] = 25 + 164 * val * a + 61 * e;
      d[k + 2] = 53 + 93 * val * a + 57 * e;
    } else {
      let n = fractal(x * 10, y * 10, 7, 0.68);
      d[k] = 255;
      d[k + 1] = 167 + 56 * z + 32 * n;
      d[k + 2] = 39 + 89 * z + 34 * n;
    }
    d[k + 3] = 255;
  });
}
function comet(x, y, s, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  for (let j = 0; j < 13; j++) {
    let l = 3 + 12 * abs(sin(j * 823.53)),
      h = 0.16 + j * 0.23;
    path(
      'M0 0 Q' + l * 0.5 + ' ' + h * 0.18 + ' ' + l + ' ' + h + ' Q' + l * 0.43 + ' ' + (h * 0.19 + 0.51) + ' 0 .18',
      lin(0, 0, l, 0, '#baffff94', '#55c5ff00'),
    );
  }
  glow(0, 0, 2.2, '#73caff');
  star(0, 0, 0.76, '#e9fffa');
  dot(0, 0, 0.239, 'white');
  c.restore();
}
function ringPlanet(x, y, r) {
  if (!gasBall) gasBall = ball(2);
  c.save();
  c.translate(x, y);
  c.rotate(-0.31);
  c.scale(r, r);
  function rings(b) {
    for (let j = 0; j < 33; j++) {
      if (j === 17 || j === 18 || j === 5) continue;
      let w = 1.26 + 0.031 * j;
      c.beginPath();
      c.ellipse(0, 0, w, w * 0.26, 0, b, b + Math.PI);
      c.strokeStyle = ['#f8d0a7b0', '#df927caa', '#9ea1d8ac', '#f7cc99bd'][j % 4];
      c.lineWidth = 0.016;
      c.stroke();
    }
  }
  glow(0, 0, 3.2, '#98485c', 0.5);
  rings(Math.PI);
  c.drawImage(gasBall, -1, -1, 2, 2);
  rings(0);
  c.restore();
}
function craft() {
  local(30, 1000);
  c.save();
  c.translate(-378, 119);
  c.rotate(0.47);
  for (let side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    rect(0, -2, 42, 4, '#f6c58d');
    rect(20, -18, 73, 36, '#9bcbd8');
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) rect(21 + 12 * i, -17 + j * 12, 10, 10, j % 2 ? '#2d5495' : '#446bb6');
    c.restore();
  }
  rect(-14, -24, 28, 48, '#df994d');
  rect(-9, -25, 19, 50, '#ffe9b2');
  rect(-5, -42, 5, 23, '#e7d396');
  path('M-23 -40 Q0 -4 23 -40Z', '#b4c8dc');
  dot(0, -47, 4, '#ffb76c');
  glow(0, 26, 19, '#47edff');
  c.restore();
}
function system() {
  if (z < 34.94) {
    if (!luna) luna = ball(1);
    local(27);
    c.drawImage(luna, 2.3, -0.949, 0.444, 0.444);
    craft();
    if (z > 29.4) {
      local(33);
      comet(0.187, 0.122, 0.009, -0.87);
    }
  }
  if (z > 30.3 && z < 42) {
    local(34, 1000);
    ringPlanet(-246, -86, 51);
    let r = rng(892);
    for (let i = 0; i < 230; i++) {
      let x = (r() - 0.5) * 1640,
        y = 174 - 0.4 * x + sin(x * 0.006) * 61 + (r() + r() - 1) * 72;
      oval(x, y, r() ** 4 * 5 + 0.23, r() * 2.4 + 0.41, i % 3 ? '#9e7e76' : '#766586', x);
    }
  }
  if (z >= 28.85 && z < 48.6) {
    const s = local(37, 1000);
    let sx = -402,
      sy = 24;
    c.save();
    c.translate(sx, sy);
    c.rotate(-0.124);
    const radii = [141, 257, 404, 608, 979, 1511, 2070, 2980, 3920];
    for (let j = 0; j < radii.length; j++) {
      let w = radii[j],
        h = w * 0.619;
      if (z < 32.3 && j !== 2) continue;
      c.beginPath();
      c.ellipse(0, 0, w, h, 0, 0, TAU);
      c.globalAlpha = smooth(28.85, 32.37, z);
      c.lineWidth = clamp(0.84 / s, 0.018, 4.3);
      c.strokeStyle = '#e6cda268';
      c.stroke();
      c.globalAlpha = 1;
      let a = [2.3, -0.82, 0.102, 4.37, 0.63, 3.74, 2.5, -0.59, 1.43][j];
      let x = cos(a) * w,
        y = sin(a) * h,
        rad = [10, 18, 0, 32, 61, 106, 78, 112, 83][j];
      if (j === 2) continue;
      if (j === 5 || j === 7) ringPlanet(x, y, rad);
      else {
        let color = ['#ff9c57', '#f4dfb1', '', '#fd6b37', '#8bc8eb', '', '#7ce9d7', '', '#9f88ed'][j];
        glow(x, y, rad * 2.3, color, 0.4);
        dot(
          x,
          y,
          rad,
          radial(x - 0.47 * rad * cos(a), y - 0.47 * rad * sin(a), rad * 1.3, '#ffeec6', color, '#422f59', '#171c39'),
        );
      }
    }
    c.restore();
    if (z < 31.32) return;
    if (!solar) solar = ball(0);
    glow(sx, sy, 381, '#f04a14', 0.54);
    glow(sx, sy, 218, '#fc7424', 0.91);
    glow(sx, sy, 125, '#ffbe42', 0.9);
    let r = rng(1048);
    c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 115; j++) {
      let a = r() * TAU,
        l = 86 + 56 * r() ** 3;
      line(sx, sy, sx + l * cos(a), sy + l * sin(a), '#ff9c2626', r() * 2.48);
    }
    c.drawImage(solar, sx - 73, sy - 73, 146, 146);
    c.globalCompositeOperation = 'source-over';
    if (z > 36) {
      comet(817, -463, 38, -0.32);
    }
  }
}
function clusters() {
  for (let [stop, x0, y0, seed, num, col] of [
    [42, -0.236, 0.06, 817, 120, '#ffbf70'],
    [45, 0.077, -0.135, 982, 530, '#67dfff'],
    [48, -0.21, -0.061, 963, 156, '#ff9663'],
    [50.5, 0.12, 0.064, 972, 816, '#a6ceff'],
    [53.8, 0.074, -0.12, 231, 452, '#ff87b5'],
    [56.24, -0.145, 0.052, 753, 905, '#84ddff'],
  ]) {
    if (z < stop - 4.8 || z > stop + 6) continue;
    let s = local(stop),
      r = rng(seed);
    c.save();
    c.translate(x0, y0);
    c.rotate(-0.62);
    c.globalCompositeOperation = 'lighter';
    glow(0, 0, 0.315, col, 0.22);
    glow(0, 0, 0.111, col, 0.39);
    for (let j = 0; j < num; j++) {
      let a = r() * TAU,
        d = 0.198 * r() ** 1.8,
        x = d * cos(a),
        y = d * sin(a) * 0.67,
        h = r() ** 7 * 0.0021 + 0.00053;
      h *= 0.68;
      if (j % 13 === 0 || h * s > 1.15) glow(x, y, h * 7, col, j % 13 === 0 ? 0.52 : 0.52 * smooth(1.15, 3, h * s));
      if (j % 13 === 0) star(x, y, h * 3.14, '#fff0e5');
      dot(x, y, h, j % 3 ? col : '#fff');
    }
    if (num < 200) {
      for (let dx of [-0.015, 0.045]) {
        glow(dx, 0, 0.125, col, 0.7);
        glow(dx, 0, 0.047, col, 0.8);
        dot(dx, 0, dx < 0 ? 0.018 : 0.008, '#ffeed3');
        star(dx, 0, 0.043, '#fffdd7', 0.46);
      }
    }
    c.restore();
  }
}
function space() {
  if (z > 53.75) drawGalaxy();
  if (z <= 65.4) {
    c.save();
    if (z > 58.6) {
      local(GAL);
      c.beginPath();
      c.arc(-0.208, 0.065, 1.081, 0, TAU);
      c.clip();
    }
    starField();
    c.restore();
  }
  if (z > 37) clusters();
  if (z < 48.7) system();
}
