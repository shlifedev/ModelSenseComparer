'use strict';
const EX = 220.5,
  EY = 108.5;
let gameArt,
  gameLights = [];
function pixelStar(x, y, r, col) {
  rect(x - r, y, 2 * r + 1, 1, col);
  rect(x, y - r, 1, r * 2 + 1, col);
  if (r >= 3) rect(x - 1, y - 1, 3, 3, col);
}
function paintGame() {
  const rand = rng(712),
    ink = '#171332',
    cream = '#fff6d7',
    gold = '#ffbc50';
  rect(0, 0, 480, 270, vert(0, 188, '#161746', '#453584', '#a45395', '#fa817d', '#ffda90'));
  for (let i = 0; i < 215; i++) {
    let x = floor(rand() * 480),
      y = floor(rand() * 135);
    if (i % 8 === 0) gameLights.push([x, y, 1 + (i % 3)]);
    else rect(x, y, 1, 1, i % 3 ? '#ffffff88' : '#ffdf88');
  }
  glow(344, 75, 96, '#ffc698', 0.5);
  for (let i = -40; i <= 40; i++) {
    let l = round(sqrt(40 * 40 - i * i));
    rect(344 - l, 75 + i, 2 * l, 1, vert(40, 75, '#fffbcd', '#ffebb0', '#ff9e82'));
  }
  for (let j = 0; j < 38; j++) {
    let x = floor(rand() * 500 - 45),
      y = floor(rand() * 81 + 60);
    for (let i = 0; i < 8; i++) {
      let h = 1 + floor(rand() * 4),
        u = x + floor(rand() * 60),
        v = y + floor(rand() * 8);
      rect(u, v, floor(5 + rand() * 51), h, '#ffc5a85c');
      rect(u, v, 14, 1, '#fff0a886');
    }
  }
  for (let k = 0; k < 3; k++) {
    const color = ['#925189', '#543b80', '#2a2860'][k];
    for (let x = 0; x < 480; x += 2) {
      let y = floor(143 + 16 * k + sin(x * 0.048 + k * 3) * 19 + sin(0.137 * x) * 4 + sin(x * 0.4) * 1.5);
      rect(x, y, 2, 240 - y, color);
      if (rand() < 0.15) {
        let h = floor(7 + rand() * 19);
        rect(x, y - h, 2, h, color);
        for (let i = 0; i < 5; i++) rect(x - i, y - h + 2 * i, i * 2 + 2, 2, color);
      }
    }
  }
  for (let [x, y, w] of [
    [20, 92, 29],
    [62, 76, 19],
    [112, 127, 18],
    [393, 115, 26],
    [425, 86, 23],
    [458, 65, 29],
  ]) {
    rect(x, y, w, 130, '#332964');
    rect(x, y, 3, 105, '#62407e');
    rect(x - 3, y, w + 6, 4, '#785088');
    for (let i = 0; i < 7; i++) rect(x + 2 + i * 2, y - 3 - i * 2, w - 4 - i * 4, 3, '#332964');
    for (let i = 0; i < 3; i++) rect(x + 6, y + 11 + i * 16, 3, 7, i % 2 ? '#ff996c' : '#a45e8f');
    rect(x + 7, y - 32, 1, 22, '#332964');
    rect(x + 8, y - 31, 12, 4, '#f57062');
  }
  for (let x = 0; x < 480; x++) {
    let y = 189 + floor(3 * sin(x * 0.055) + 5 * sin(x * 0.015) + rand() * 4);
    rect(x, y, 1, 100, '#161734');
    rect(x, y, 1, 9, '#256178');
    rect(x, y, 1, 3, '#48c6ad');
    rect(x, y, 1, 1, '#c0f39d');
  }
  for (let i = 0; i < 640; i++) {
    let x = floor(rand() * 480),
      y = floor(202 + rand() * 68),
      w = 1 + floor(rand() * 12);
    rect(x, y, w, 2 + floor(rand() * 5), ['#221e47', '#352453', '#231b3d', '#121630'][i % 4]);
  }
  for (let i = 0; i < 180; i++) {
    let x = floor(rand() * 480),
      y = 193 - floor(rand() * 17);
    if (x > 192 && x < 279) continue;
    rect(x, y, 1, 22, '#197075');
    rect(x + 1, y + 2, 2, 3, '#41c9a6');
    if (i % 4 == 0) pixelStar(x, y, 2, i % 3 ? '#ffd167' : '#fff2be');
  }
  for (let i = 0; i < 4; i++) {
    let x = 16 + 16 * i;
    ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].forEach((row, y) => {
      for (let j = 0; j < 7; j++)
        if (row[j] === '1') rect(x + j * 2, 15 + y * 2, 2, 2, y < 3 ? '#ff6258' : '#ec3153');
    });
    rect(x + 2, 17, 4, 2, cream);
  }
  rect(16, 31, 60, 3, ink);
  rect(16, 31, 51, 2, '#4cfde1');
  pixelStar(416, 22, 6, gold);
  pixelStar(416, 22, 3, cream);
  ['11110110111', '10100110001', '10111110111', '10100110100', '11100110111'].forEach((row, y) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '1') rect(432 + i * 3, 15 + y * 3, 3, 3, cream);
  });
  // A small courier with a windblown scarf, built one scan line at a time.
  c.save();
  c.translate(234, 120);
  function shape(p, col) {
    for (let y = -70; y < 85; y++) {
      let xs = [];
      for (let j = 0, k = p.length - 2; j < p.length; k = j, j += 2) {
        let a = p[k + 1],
          b = p[j + 1];
        if ((a <= y && y < b) || (b <= y && y < a)) xs.push(round(mix(p[k], p[j], (y - a) / (b - a))));
      }
      xs.sort((a, b) => a - b);
      for (let j = 0; j < xs.length; j += 2) rect(xs[j], y, xs[j + 1] - xs[j], 1, col);
    }
  }
  oval(0, 70, 44, 5, '#0a1031ad');
  shape([10, 35, 42, 42, 53, 32, 52, 20, 61, 10, 71, 13, 75, 25, 68, 47, 49, 60, 14, 61], ink);
  shape([21, 39, 44, 45, 56, 33, 55, 21, 63, 14, 69, 17, 71, 26, 65, 45, 49, 56, 21, 57], '#eba675');
  shape([55, 31, 55, 22, 62, 14, 69, 16, 71, 27, 68, 34, 61, 30, 59, 34], cream);
  shape(
    [
      -18, 15, 18, 15, 26, 46, 19, 54, 20, 63, 25, 66, 24, 71, 4, 71, 0, 54, -4, 70, -25, 70, -25, 64, -20, 60, -21,
      54, -28, 49,
    ],
    ink,
  );
  rect(-16, 28, 32, 20, '#38517c');
  rect(-9, 29, 18, 19, '#5493ae');
  rect(-19, 43, 39, 5, '#894044');
  rect(-5, 42, 10, 8, gold);
  for (let s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    rect(7, 58, 10, 7, '#b1503d');
    rect(5, 54, 14, 5, '#fe9f59');
    rect(5, 54, 13, 2, '#ffe18d');
    rect(19, 29, 11, 18, ink);
    rect(19, 34, 8, 10, '#f1aa76');
    rect(19, 34, 8, 6, cream);
    c.restore();
  }
  shape([-16, 15, -46, 23, -68, 12, -92, 19, -80, 24, -88, 33, -63, 30, -40, 39, -9, 28], ink);
  shape([-16, 18, -47, 26, -67, 15, -85, 19, -76, 24, -82, 30, -63, 27, -40, 35, -9, 25], '#e43749');
  shape([-16, 18, -47, 26, -67, 15, -85, 19, -77, 22, -66, 20, -46, 31, -15, 24], '#ff8048');
  shape([-28, 9, 26, 10, 24, 24, 0, 36, -26, 25], ink);
  shape([-25, 12, 23, 13, 21, 23, 0, 32, -23, 23], '#eb3547');
  shape([-24, 15, 20, 15, 8, 21, -20, 22], '#ff844d');
  pixelStar(0, 29, 7, gold);
  pixelStar(0, 29, 3, cream);
  // Ears, tufts and patches
  for (let s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    shape([7, -28, 26, -50, 31, -51, 36, -41, 37, -8, 25, 7], ink);
    shape([10, -26, 28, -47, 33, -39, 34, -17, 20, -8], cream);
    shape([16, -26, 28, -41, 31, -28, 30, -16], '#ff927b');
    shape([20, -26, 28, -37, 27, -29, 24, -26], '#c85458');
    c.restore();
  }
  shape(
    [
      -34, -21, -25, -29, -11, -32, -6, -37, -4, -33, 4, -39, 4, -34, 21, -31, 32, -24, 36, -10, 35, -3, 39, 0, 34, 2,
      38, 7, 28, 8, 24, 14, 12, 19, -11, 19, -24, 14, -30, 9, -39, 8, -35, 3, -40, 1, -35, -3,
    ],
    ink,
  );
  shape(
    [
      -31, -20, -24, -27, -9, -29, -5, -32, -5, -29, 2, -34, 1, -30, 20, -28, 30, -21, 33, -10, 32, -2, 35, 0, 30, 2,
      34, 6, 26, 6, 22, 12, 10, 16, -11, 16, -23, 11, -28, 6, -34, 6, -31, 2, -36, 1, -32, -3,
    ],
    '#e99a6b',
  );
  shape(
    [
      -31, -20, -24, -27, -9, -29, -5, -32, -5, -29, 2, -34, 1, -30, 20, -28, 30, -21, 32, -10, 30, -1, 32, 3, 24, 5,
      20, 10, 7, 14, -9, 14, -23, 9, -27, 5, -33, 3, -31, 0,
    ],
    cream,
  );
  shape([0, -29, 20, -28, 30, -21, 32, -9, 27, -6, 9, -12], '#ffab53');
  shape([-6, -28, -2, -29, 0, -21, 2, -28, 6, -28, 4, -19, -2, -18], '#ffad54');
  for (let s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    rect(19, 2, 8, 3, '#ff997f');
    rect(22, 2, 1, 2, '#ffcf9e');
    rect(25, 2, 1, 2, '#ffcf9e');
    rect(28, -2, 12, 2, ink);
    rect(31, 3, 10, 2, ink);
    c.restore();
  }
  rect(-2, 2, 4, 2, '#8b4247');
  rect(-1, 4, 2, 2, ink);
  rect(-4, 6, 3, 1, ink);
  rect(1, 6, 3, 1, ink);
  rect(-5, 5, 1, 1, ink);
  rect(4, 5, 1, 1, ink);
  for (let x of [-12, 12]) {
    c.save();
    c.translate(x, -8);
    rect(-5, -13, 8, 2, '#853d42');
    shape([-9, -6, -6, -9, 5, -9, 8, -6, 8, 5, 5, 9, -5, 9, -8, 6, -8, -4, -11, -7], ink);
    rect(-5, -6, 10, 13, '#156296');
    rect(-6, -4, 12, 9, '#11648e');
    rect(-5, 1, 10, 5, '#1ec9c3');
    rect(-4, 5, 8, 2, '#89ffe0');
    rect(-5, 2, 2, 3, '#4cf6cf');
    rect(-4, -6, 8, 8, '#141735');
    rect(-3, 2, 6, 2, '#1d3157');
    rect(-4, -6, 4, 4, '#c5fdf3');
    rect(-3, -5, 3, 3, '#f9fff5');
    rect(-4, -6, 1, 1, '#4e96ae');
    rect(2, -2, 2, 2, '#ffffff');
    rect(-3, 5, 1, 1, cream);
    rect(4, 2, 1, 2, cream);
    c.restore();
  }
  c.restore();
}
function game() {
  if (!gameArt) gameArt = bake(480, 270, paintGame);
  const s = local(0, 32, EX, EY);
  if (z < -3.8) {
    // This close, only the catchlight fits in the viewport.
    catchlight();
    return;
  }
  c.imageSmoothingEnabled = s < 1;
  c.drawImage(gameArt, 0, 0);
  c.imageSmoothingEnabled = true;
  for (let [x, y, r] of gameLights) {
    c.globalAlpha = 0.6 + 0.4 * sin(x + y + t * 3);
    pixelStar(x, y, r, '#fffdce');
  }
  c.globalAlpha = 1;
  // The same little insect leads the way in the game.
  let x = 295 + round(4 * sin(t * 1.7)),
    y = 87 + round(5 * sin(t * 2.4)),
    f = round(3 * sin(t * 7));
  glow(x, y, 29, '#64ffdf', 0.7);
  for (let i of [-1, 1]) {
    for (let j = 1; j <= 10; j++) {
      let v = round(y - j * (0.6 + f * 0.15)),
        h = round(2 + j * 0.52);
      rect(x + i * j, v - h, 1, h + 1, '#65f2e5');
      rect(x + i * j, v - h, 1, 2, '#fffdba');
      if (j < 7) rect(x + i * j, y, 1, 7 - j, '#69b8dd');
    }
    rect(x + i * 7, y - 6 - f, 2, 2, '#ffffff');
  }
  rect(x - 1, y - 4, 3, 9, '#ffdf79');
  if (z < 2.8) {
    let a = smooth(2.8, 0.8, z);
    c.globalAlpha = a * 0.13;
    for (let x = 135; x <= 307; x++) rect(x - 0.016, 60, 0.032, 112, '#17204a');
    for (let y = 60; y < 172; y++) rect(135, y - 0.016, 172, 0.032, '#17204a');
    c.globalAlpha = 1;
  }
  if (z < 4.8) catchlight();
}
function catchlight() {
  // Magnified light from the catchlight falls on adjacent pixels.
  c.save();
  c.translate(EX, EY);
  if (z > -4.1) {
    const pulse = 0.5 + 0.5 * sin((t * TAU) / 3);
    glow(1.54, 8.7, 5.3, '#00efd1', 0.22);
    glow(3.3, 3, 2.3, '#9bdcfa', 0.26);
    const r = rng(203);
    for (let j = 0; j < 46; j++) {
      const x = -3.3 + r() * 9.5,
        y = -1.2 + r() * 10.4;
      const light = 0.48 + 0.52 * sin(j + (t * TAU) / 3);
      if ((x < 1.5 && y < 1.5) || (x > 3.1 && y < 3.5)) continue;
      let radius = (j % 11 ? 0.055 : 0.28) * (0.82 + light * 0.33);
      c.globalAlpha = 0.28 + 0.43 * light;
      star(x, y, radius, '#defff6');
    }
    c.globalAlpha = 1;
    star(4.52, 3.46, 0.54 + pulse * 0.34, '#fffef2');
    star(-0.51, 8.05, 0.69 - pulse * 0.35, '#fffed1');
    glow(0, 0, 4.4, '#45eede', 0.48);
  }
  c.beginPath();
  c.rect(-1.5, -1.5, 3, 3);
  c.clip();
  rect(-1.5, -1.5, 3, 3, radial(0, 0, 2.1, '#182c58', '#245877', '#75e1d8', '#f6ffdd', '#f6fffe'));
  let r = rng(417);
  for (let i = 0; i < 115; i++) {
    let a = r() * TAU,
      d = 0.53 + r() * 0.97;
    star(cos(a) * d, sin(a) * d, 0.012 + r() ** 4 * 0.09, '#fffde4');
  }
  c.restore();
}
