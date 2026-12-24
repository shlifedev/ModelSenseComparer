'use strict';
let towerArt, cityArt, streetArt, nearArt;
const windows = [],
  cityLamps = [];
const warm = ['#fc9a65', '#ffca7a', '#ffc699', '#e57760', '#ffc159'],
  cool = ['#6ebdcf', '#4f74be', '#8da7ec', '#5269aa'];
function makeTower() {
  c.scale(400, 400);
  c.translate(1.8, 3.4);
  const r = rng(345);
  rect(-1.79, -3.18, 3.58, 6.7, lin(-1.8, 0, 1.8, 0, '#173761', '#192450', '#332651', '#311f48'));
  rect(-1.78, -3.2, 3.55, 0.04, '#638baf');
  for (let i = 0; i < 1300; i++)
    rect(r() * 3.54 - 1.77, r() * 6.65 - 3.16, 0.004 + r() * 0.01, 0.19 * r(), '#090d2822');
  for (let j = -4; j <= 5; j++) {
    const y = j * 0.633;
    rect(-1.8, y + 0.238, 3.6, 0.107, '#0b1230');
    rect(-1.8, y + 0.229, 3.6, 0.013, '#495483');
    for (let k = -2; k <= 2; k++) {
      let x = k * 0.704;
      if (!j && !k) continue;
      let col = r() > 0.47 ? warm[floor(5 * r())] : cool[floor(4 * r())],
        w = 0.527,
        h = 0.348;
      rect(x - w / 2 - 0.022, y - h / 2 - 0.02, w + 0.044, h + 0.04, '#4a4670');
      rect(x - w / 2 - 0.012, y - h / 2 - 0.02, w + 0.024, h + 0.025, '#0c142e');
      rect(x - w / 2, y - h / 2, w, h, vert(y - h / 2, h, col, col + 'a3', '#462b4b'));
      let q = 0;
      for (let i = 0; i < 8; i++) {
        let xx = x - w / 2 + (i * w) / 8;
        q = 0.022 + r() * 0.083;
        rect(xx, y + h / 2 - q, w / 8, q, '#251c3feb');
      }
      if (r() < 0.4) {
        dot(x + 0.08, y - 0.088, 0.033, '#f8c991');
        line(x + 0.08, y - 0.176, x + 0.08, y - 0.09, night, 0.006);
      }
      for (let side of [-1, 1]) {
        let u = x + w * 0.5 * side;
        poly(
          [
            u,
            y - h / 2,
            u - side * (0.06 + r() * 0.13),
            y - h / 2,
            u - side * 0.032,
            y + 0.04,
            u - side * 0.064,
            y + h / 2,
            u,
            y + h / 2,
          ],
          '#311e49a8',
        );
      }
      rect(x - 0.008, y - h / 2, 0.019, h, '#16162f');
      rect(x - w / 2, y - 0.1, w, 0.018, '#16162f');
      rect(x - 0.302, y + 0.17, 0.604, 0.025, '#463656');
      if (r() > 0.41) windows.push([x, y, col, r() * 6.28, r() > 0.36]);
      if (r() > 0.71) {
        rect(x - 0.22, y + 0.17, 0.275, 0.152, '#5b5576');
        rect(x - 0.214, y + 0.173, 0.254, 0.134, '#343255');
        dot(x - 0.086, y + 0.24, 0.058, '#151a3b');
        for (let i = 0; i < 8; i++) rect(x - 0.202, y + 0.18 + i * 0.016, 0.23, 0.004, '#535275');
      }
    }
  }
  for (let x of [-1.762, -1.07, 1.06, 1.755]) {
    rect(x, -3.17, 0.044, 6.63, '#0c102c');
    rect(x + 0.003, -3.17, 0.01, 6.63, '#4a4a75');
    for (let i = 0; i < 15; i++) rect(x - 0.01, i * 0.44 - 3.12, 0.063, 0.036, '#262346');
  }
  for (let j = -1; j <= 1; j++)
    for (let k = -1; k <= 1; k++) {
      if (!j && !k) continue;
      let x = k * 0.704,
        y = j * 0.633;
      if (r() < 0.4) continue;
      for (let n = 0; n <= 14; n++) rect(x - 0.288 + n * 0.041, y + 0.043, 0.007, 0.178, '#0d122f');
      rect(x - 0.293, y + 0.041, 0.593, 0.017, '#0d122f');
    }
}
function rainWindow() {
  const r = rng(797);
  local(0, 32, EX, EY);
  let x = -1160,
    y = -690;
  // Mullions sit beyond the camera's line of sight to the game.
  rect(x - 46, y - 54, 2892, 54, '#131633');
  rect(x - 46, 910, 2892, 54, '#11132c');
  for (let dx of [x - 46, 1640]) rect(dx, y, 46, 1600, '#11122b');
  for (let dx of [-658, 1122]) {
    rect(dx, -690, 47, 1600, '#10132b');
    rect(dx, -690, 7, 1600, '#475277');
  }
  rect(x, y, 2800, 113, '#141329');
  rect(x, y + 116, 2800, 12, '#33355c');
  rect(x, 876, 2800, 34, '#161630');
  rect(x - 89, 938, 2978, 88, '#33375d');
  rect(x - 89, 939, 2978, 15, '#5c638b');
  let a = smooth(5.73, 7.64, z);
  if (!a) return;
  c.globalAlpha = a;
  rect(x, y, 2800, 1600, lin(-860, 800, 395, -245, '#5085d852', '#4460b52e', '#4176d024', '#ffe4d124'));
  for (let j = 0; j < 4; j++) {
    let dx = 930 - j * 234;
    poly([dx, y, dx + 97 + (j % 2) * 117, y, dx - 502, 910, dx - 614, 910], '#a8cffa11');
  }
  if (z < 9.9)
    for (let i = 0; i < 310; i++) {
      let dx = x + 57 + r() * 2670,
        dy = y + 143 + ((r() * 1402 + t * (i % 6 ? 0 : 41)) % 1402);
      let rad = 2 + 7 * r() ** 3;
      oval(dx, dy, rad, rad * 1.48, '#111d4794', 0.14);
      oval(dx - 1, dy + rad * 0.75, rad * 0.75, rad * 0.52, '#a9b9dd8a');
      dot(dx + rad * 0.3, dy - rad * 0.65, rad * 0.33, '#fffce1da');
    }
  c.globalAlpha = 1;
}
function streetMap() {
  let r = rng(119);
  c.translate(1024, 1024);
  c.scale(3, 3);
  // A broken coastline with rivers of sodium light
  for (let i = 0; i < 215; i++) {
    let a = r() * TAU,
      d = r() ** 1.3 * 243,
      x = d * cos(a),
      y = d * sin(a) * 0.72;
    if (y > 64 + 36 * sin(x * 0.023)) continue;
    glow(x, y, 10 + r() * 47, i % 4 ? '#2d3a6c' : '#76345d', 0.83);
    for (let j = 0; j < 178; j++) {
      let u = x + (r() - 0.5) * 36,
        v = y + (r() - 0.5) * 29;
      if (v > 63 + 36 * sin(u * 0.023) || r() < 0.23) continue;
      rect(u, v, 0.1 + r() * 0.97, 0.2 + r() * 0.41, ['#db813e', '#ffb550', '#f8d69c', '#5899cd', '#895363'][j % 5]);
    }
  }
  for (let i = 0; i < 86; i++) {
    let x = (r() - 0.5) * 305,
      y = (r() - 0.61) * 179;
    if (y > 48) continue;
    let a = r() * TAU;
    let d = 'M' + x + ' ' + y;
    for (let j = 0; j < 20; j++) {
      x += cos(a) * 4;
      y += sin(a) * 4;
      a += (r() - 0.5) * 0.66;
      d += ' L' + x + ' ' + y;
      if (y > 62 || abs(x) > 190) break;
    }
    path(d, null, '#ee884642', 1.24);
    path(d, null, '#fec175b8', 0.26);
  }
  // Low residential blocks fan out along both banks.
  for (let i = 0; i < 149; i++) {
    let a = r() * TAU,
      b = 34 + r() ** 2 * 98,
      x = b * cos(a),
      y = b * sin(a) * 0.67;
    if (y > 54) continue;
    c.save();
    c.translate(x, y);
    c.rotate(0.18 + sin(i * 7) * 0.29);
    for (let j = -7; j < 7; j++) {
      for (let k = -6; k < 6; k++) {
        if (r() < 0.18) continue;
        let u = k * 1.7,
          v = j * 1.19;
        rect(u, v, 1.51, 1.02, r() > 0.53 ? '#111936' : '#141f42');
        for (let l = 0; l < 6; l++) {
          rect(u + r() * 1.28, v + r() * 0.92, 0.14 + r() * 0.21, 0.15, r() < 0.4 ? '#5a7bcc' : '#e69554');
        }
      }
      if (j % 4 === 0) line(-10, j * 1.19, 10, j * 1.19, '#ffb469aa', 0.16);
    }
    c.restore();
  }
}
function buildCity(near = false) {
  const r = rng(93432);
  if (near) {
    c.translate(1152, 896);
    c.scale(160, 160);
  } else {
    c.translate(1376, 1170);
    c.scale(32, 32);
  }
  function building(x, y, w, h, lod) {
    let edge = r(),
      lit = edge < 0.4;
    let bc = ['#0e1836', '#111736', '#182453', '#171735', '#1c2657', '#173c69'][floor(r() * 6)];
    rect(x, y - h, w, h, vert(y - h, h, bc, '#0c1230'));
    poly([x + w, y - h, x + w * 0.83, y - h - w * 0.16, x - w * 0.17, y - h - w * 0.16, x, y - h], '#364778');
    poly([x - w * 0.17, y - w * 0.16, x - w * 0.17, y - h - w * 0.16, x, y - h, x, y], lit ? '#15153a' : '#0b102c');
    rect(x, y - h, w, 0.035, lit ? '#7a86a9' : '#325187');
    let cols = ceil(w / (lod ? 0.18 : 0.32)),
      rows = ceil(h / (lod ? 0.23 : 0.37));
    for (let j = 0; j < rows - 1; j++) {
      let color = r() < 0.4 ? warm[floor(r() * 5)] : cool[floor(r() * 4)];
      for (let k = 0; k < cols; k++) {
        let u = x + (w * (0.18 + k)) / cols,
          v = y - h + (h * (0.35 + j)) / rows;
        if (r() > 0.62) continue;
        if (lod && r() < 0.054) {
          const phase = r() * TAU;
          if (!near) cityLamps.push([u, v, phase, color]);
        }
        rect(u, v, (w * 0.58) / cols, (h * 0.34) / rows, r() < 0.48 ? color : '#2b4377');
      }
    }
    if (r() < 0.29) {
      let col = lit ? '#f66684' : '#4ecded';
      rect(x + w * 0.07, y - h, 0.052, h * 0.88, col);
      glow(x, y - h, w * 0.5, col, 0.36);
    }
    if (h > 2.8 && r() < 0.5) {
      rect(x + 0.36 * w, y - h - 0.32, 0.47 * w, 0.32, bc);
      rect(x + 0.5 * w, y - h - 1.24, 0.057, 1.23, '#18203b');
      dot(x + 0.53 * w, y - h - 1.24, 0.063, '#f9838b');
      glow(x + 0.53 * w, y - h - 1.24, 0.3, '#ff4466', 0.81);
    }
  }
  for (let y = -26; y <= 28; y += 1.26) {
    let left = 34 - abs(y) * 0.36;
    for (let x = -left - r(); x < left;) {
      let d = hypot(x, y),
        w = 0.38 + r() * 1.71;
      if (d < 26 || r() < 0.37) building(x, y, w, 0.63 + r() ** 2 * (d < 17 ? 5.1 : 2.3), d < 15);
      x += w + 0.24;
    }
  }
  // Canal and reflections
  const river = (x) => 10.4 + 3 * sin(x * 0.135) + 1.62 * sin(x * 0.34);
  for (let i = -350; i < 340; i++) {
    let x = i * 0.1,
      y = river(x);
    rect(x, y, 0.13, 4.18, '#0b1a40');
    rect(x, y, 0.13, 0.16, '#e68665');
    rect(x, y + 4.1, 0.13, 0.12, '#60a5cf');
    for (let j = 0; j < 15; j++)
      rect(x, y + r() * 4, 0.12 + r() * 0.26, r() * 0.086, i % 5 ? '#336594ad' : '#e7965d87');
  }
  function highway(d) {
    for (let [w, color] of [
      [1.11, '#0e1232'],
      [0.81, '#935463'],
      [0.71, '#f4974f'],
      [0.61, '#412340'],
      [0.42, '#1a1840'],
      [0.06, '#ffc991'],
    ])
      path(d, null, color, w);
  }
  highway('M-34 4 C-18 -2 -13 15 -2 9 S13 -7 32 -17');
  highway('M-18 -24 Q-10 -9 -12 0 T-7 25');
  highway('M-27 -12 C-11 -7 -1 -10 8 -6 S6 19 27 26');
  for (let i = 0; i < 300; i++) {
    let a = r() * TAU,
      d = r() * 11 + 7,
      x = d * cos(a),
      y = d * sin(a) * 0.6;
    if (y < river(x)) glow(x, y, r() * 2 + 0.21, ['#ff5731', '#f33690', '#2199fe'][i % 3], 0.42);
  }
  for (let y = -6; y < 7; y += 2.65)
    for (let x = -12; x < 12;) {
      let w = 1 + r() * 2.25;
      if (y < river(x) && !(x < 1.94 && x + w > -1.85 && y > -3.21)) building(x, y, w, 2.23 + r() * 5.21, true);
      x += w + 0.74;
    }
}
function neonSigns() {
  // Neon's light on the rain-soaked roofs
  for (let [x, y, col, words] of [
    [2.44, -2.1, '#ff5874', '달빛호텔'],
    [-4.73, -0.87, '#5be8ed', '은하다방'],
    [6.68, 0.86, '#feaf48', '별밤'],
  ]) {
    glow(x + 0.44, y + 1.42, 2.34, col, 0.46);
    box(x, y, 0.94, 3.7, 0.08, '#25173a', col, 0.061);
    c.save();
    c.translate(x, y);
    c.scale(0.01, 0.01);
    [...words].forEach((ch, j) => label(ch, 47, 81 + j * 82, 65, col, 'center', 'sans-serif'));
    c.restore();
  }
}
function city() {
  let s = local(7);
  if (z >= 7.65) {
    if (!streetArt) streetArt = bake(2048, 2048, streetMap);
    c.drawImage(streetArt, -1024 / 3, -1024 / 3, 2048 / 3, 2048 / 3);
  }
  if (z < 20) {
    if (!cityArt) cityArt = bake(2752, 2240, buildCity);
    c.drawImage(cityArt, -43, -1170 / 32, 86, 70);
    if (z < 15.5) {
      if (!nearArt) nearArt = bake(2304, 1792, () => buildCity(true));
      c.drawImage(nearArt, -7.2, -5.6, 14.4, 11.2);
    }
    if (z < 14.4)
      for (let [x, y, a, col] of cityLamps) {
        if (abs(x) * s > W * 0.67 || abs(y) * s > H * 0.73) continue;
        c.globalAlpha = smooth(-0.1, 0.2, sin(t * 1.7 + a + x)) * smooth(14.4, 13, z);
        rect(x, y, 0.13, 0.111, col);
        glow(x, y, 0.43, col, 0.66);
      }
    c.globalAlpha = 1;
    neonSigns();
  }
  if (z < 16.6) {
    if (!towerArt) towerArt = bake(1440, 2800, makeTower);
    c.drawImage(towerArt, -1.8, -3.4, 3.6, 7);
    for (let [x, y, col, a, on] of windows) {
      let active = smooth(-0.09, 0.08, sin(0.86 * t + a + sin(t * 0.72 + x * 2)));
      if (!on) active = 0;
      rect(x - 0.269, y - 0.176, 0.539, 0.35, 'rgba(8,15,41,' + (1 - active) * 0.925 + ')');
      if (active) glow(x, y, 0.58, col, 0.22 * active);
    }
    for (let i = 0; i < 8; i++) {
      let x = -1.4 + i * 0.4;
      if (i % 3 === 1) rect(x, -3.48, 0.38, 0.292, '#111733');
      else {
        line(x, -3.19, x, -3.74, night, 0.031);
        dot(x, -3.74, 0.044, '#ff8471');
        glow(x, -3.74, 0.28, '#ff4869', 0.8);
      }
    }
  }
}
function rain() {
  let a = smooth(6, 7.2, z) * smooth(13.27, 10.21, z);
  if (!a) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = a;
  let r = rng(844),
    sz = (clamp(pow(2, 7.95 - z), 0.3, 1.5) * W) / 1500;
  for (let i = 0; i < 900; i++) {
    let d = 0.18 + r() ** 2 * 0.91;
    let y = ((r() + t * d * 0.98) % 1) * 1.2 - 0.1,
      x = (r() - y * 0.162 + t * 0.012 + 1) % 1;
    let h = d * sz * 94;
    line(x * W, y * H, x * W - h * 0.262, y * H + h, '#b5dbff41', max(0.38, sz * d * 1.84));
  }
  c.globalAlpha = 1;
}
