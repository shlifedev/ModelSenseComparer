"use strict";
// 픽셀 단위로 다각형의 가로줄을 채운다. 배경은 한 번만 구워 둔다.
const Art = (() => {
  let g,
    seed = 657;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const R = (n) => Math.floor(rnd() * n);
  function rect(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function line(x, y, a, b, c, w = 1) {
    let n = Math.max(Math.abs(a - x), Math.abs(b - y), 1);
    for (let j = 0; j <= n; j++) rect(x + ((a - x) * j) / n, y + ((b - y) * j) / n, w, w, c);
  }
  function poly(c, ...p) {
    let ys = p.filter((_, i) => i % 2),
      bottom = Math.max(...ys),
      n = p.length;
    g.fillStyle = c;
    for (let y = Math.floor(Math.min(...ys)); y < bottom; y++) {
      let cross = [];
      for (let i = 0, k = n - 2; i < n; k = i, i += 2) {
        if (p[i + 1] > y != p[k + 1] > y)
          cross.push(p[i] + ((p[k] - p[i]) * (y - p[i + 1])) / (p[k + 1] - p[i + 1]));
      }
      cross.sort((a, b) => a - b);
      for (let j = 1; j < cross.length; j += 2)
        g.fillRect(Math.round(cross[j - 1]), y, Math.round(cross[j]) - Math.round(cross[j - 1]), 1);
    }
  }
  function disc(x, y, r, c, aspect = 1) {
    for (let j = -r; j <= r; j++) {
      let a = Math.round(Math.sqrt(r * r - j * j) * aspect);
      rect(x - a, y + j, 2 * a + 1, 1, c);
    }
  }
  function glow(x, y, r, c) {
    let a = g.createRadialGradient(x, y, 1, x, y, r);
    a.addColorStop(0, c);
    a.addColorStop(1, c.slice(0, 7) + "00");
    rect(x - r, y - r, r * 2, r * 2, a);
  }
  function surface(w, h) {
    let c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  const bg = surface(560, 284);
  function mountain(y, variation, shade, lit, trees) {
    let h = y,
      goal = y;
    for (let x = -42; x < 524; x++) {
      if (x % 17 === 0) goal = y + R(variation) - Math.abs(225 - x) * 0.15;
      h += (goal - h) * 0.15 + rnd() * 3 - 1.5;
      let top = Math.round(h);
      rect(x, top, 1, 230 - top, shade);
      if (R(5) === 0)
        line(x, top, x + (x < 225 ? -1 : 1) * (3 + R(7)), top + 5 + R(11), lit + "80", 1 + R(3));
      if (trees && R(6) === 0) pine(x, top + 2, 4 + R(trees), shade);
    }
  }
  function pine(x, y, h, c) {
    rect(x, y - h, 1, h, c);
    for (let i = 2; i < h * 0.95; i += 2) {
      let w = Math.max(1, i * 0.22);
      rect(x - w, y - h + i, 2 * w, 2, c);
      rect(x - w - R(2), y - h + i + 1, 2 * w + R(3), 1, c);
    }
  }
  function castle(x, y, s, n, c, l) {
    const box = (a, b, w, h, k = c) => rect(x + a * s, y + b * s, w * s, h * s, k);
    box(-11, -5, 22, 8);
    for (let i = 0; i < n; i++) {
      let a = -9 * i,
        w = 20 - i * 2;
      box(-w * 0.6, a - 7, w * 1.2, 9);
      box(-w * 0.6, a - 4, 3, 6, l);
      for (let b = -w * 0.5; b < w * 0.5; b += 4) box(b, a - 4, 2, 2, l);
      for (let j = 0; j < 6; j++) {
        let d = w - j * 2;
        box(-d, a - 5 - j, 2 * d, 1.4);
        box(-d, a - 6 - j, 3, 1, l);
      }
      box(-w - 1, a - 8, 3, 2);
      box(w - 2, a - 8, 3, 2);
      box(-w + 1, a - 7, 3, 2);
      box(w - 4, a - 7, 3, 2);
    }
    let t = -n * 9 - 1;
    poly(c, x - 9 * s, y + t * s, x, y + (t - 8) * s, x + 9 * s, y + t * s);
    box(0, t - 17, 1, 17);
    box(-1, t - 13, 3, 2);
  }
  function cloud(x, y, w, h, c, edge) {
    let parts = [];
    for (let i = 0; i < 13; i++) {
      let p = rnd(),
        z = h * (1 - Math.abs(p - 0.5) * 1.6) * (0.35 + rnd() * 0.65);
      parts.push([x + w * p, y - R(h * 0.3), Math.ceil(z), 1 + rnd()]);
    }
    for (let [a, b, r, d] of parts) disc(a, b + 2, r, edge, d);
    for (let [a, b, r, d] of parts) disc(a, b, r, c, d);
    for (let i = 0; i < 10; i++) rect(x + R(w), y + R(h) + 2, R(30) + 4, 1 + R(2), c);
  }
  function rope(x, y, a, b, dip, count) {
    let path = (k) => Math.round(y + (b - y) * k + 4 * dip * k * (1 - k));
    for (let i = x; i <= a; i++) rect(i, path((i - x) / (a - x)), 1, 2, "#341e32");
    for (let j = 1; j < count; j++) {
      let k = j / count,
        u = x + (a - x) * k,
        v = path(k) + 2;
      rect(u, v, 2, 5, "#5e2d34");
      if (j % 2) {
        for (let i = 0; i < 3; i++) rect(u - 2 - i * 2, v + i * 3, 3, 4, "#ffcc94");
      } else {
        rect(u - 2, v + 4, 5, 6, "#852a31");
        rect(u, v + 4, 2, 8, "#e4502d");
      }
    }
  }
  function gate(x, y) {
    g.save();
    g.translate(x, y);
    for (let a of [0, 76]) {
      rect(a - 3, 5, 17, 152, "#261b2b");
      rect(a, 14, 12, 140, "#772437");
      rect(a, 15, 6, 142, "#471f30");
      rect(a + 12, 17, 2, 140, "#cf4530");
      rect(a + 13, 28, 1, 68, "#f1753a");
      for (let j = 0; j < 22; j++) rect(a + R(13), 28 + R(110), 1, 3 + R(19), "#401f304d");
      rect(a - 6, 10, 23, 8, "#211c2c");
      rect(a - 5, 18, 21, 3, "#b64130");
      rect(a - 5, 125, 20, 20, "#2a1a2c");
    }
    rect(-17, 30, 123, 8, "#391b2b");
    rect(-16, 31, 120, 3, "#8c3031");
    rect(-18, 29, 124, 2, "#e55d32");
    rect(105, 29, 2, 10, "#341b29");
    rect(38, 10, 12, 22, "#491d2b");
    rect(35, 14, 18, 20, "#922f28");
    rect(37, 15, 14, 17, "#2a1a29");
    for (let j = 0; j < 3; j++) rect(41, 18 + j * 4, 4 + R(3), 2, "#bf6737");
    poly("#381c29", -32, -7, 0, 1, 82, 1, 120, -7, 113, 7, 81, 13, 12, 13, -28, 6);
    for (let i = -32; i < 121; i++) {
      let y = 1 - Math.floor(Math.pow((i - 44) / 26, 4) * 0.12);
      rect(i, y - 4, 1, 7, "#1c1929");
      rect(i, y - 5, 1, 1, "#8b3939");
      rect(i, y + 3, 1, 3, "#ae302a");
      rect(i, y + 6, 1, 1, "#fb6432");
    }
    rope(12, 38, 77, 38, 10, 6);
    g.restore();
  }
  function maple(x, y, w, h, light) {
    const cs = light
      ? ["#612035", "#9d2530", "#cd3527", "#fa5a2a", "#ff8736"]
      : ["#161727", "#27182b", "#421c31", "#722032", "#ae2c29"];
    for (let j = 0; j < 100; j++) {
      let u = x + (rnd() - 0.5) * w,
        v = y + (rnd() - 0.5) * h * (1 - Math.abs(u - x) / w),
        k = R(4),
        ww = 3 + R(9);
      rect(u, v, ww, 2 + R(4), cs[k]);
      rect(u - 2, v + 2, ww, 2, cs[k]);
      for (let i = 0; i < 5; i++) rect(u + R(ww + 6) - 4, v + R(9) - 3, 1 + R(4), 1 + R(2), cs[k + R(2)]);
    }
  }
  function lantern(x, y) {
    rect(x, y - 17, 1, 18, "#312036");
    glow(x, y + 6, 17, "#ff7f2999");
    rect(x - 4, y, 9, 13, "#632133");
    rect(x - 5, y + 2, 11, 9, "#c53327");
    rect(x - 4, y + 2, 9, 8, "#ff7528");
    rect(x - 3, y + 3, 6, 6, "#ffd268");
    for (let i = 0; i < 4; i++) rect(x - 4, y + 1 + 3 * i, 9, 1, "#d2392766");
    rect(x - 3, y - 1, 7, 2, "#271826");
    rect(x - 3, y + 12, 7, 2, "#271826");
    rect(x - 1, y + 14, 3, 6, "#c5362a");
  }
  function background() {
    g = bg.getContext("2d");
    g.translate(40, 18);
    let sky = g.createLinearGradient(0, -12, 0, 168);
    for (let [t, c] of [
      [0, "#694375"],
      [0.24, "#ce5361"],
      [0.46, "#ff8249"],
      [0.73, "#ffba62"],
      [1, "#ffda8b"],
    ])
      sky.addColorStop(t, c);
    rect(-40, -18, 560, 285, sky);
    glow(214, 91, 130, "#ffdc728c");
    for (let i = 0; i < 26; i++) {
      let x = R(540) - 25,
        y = 12 + R(108);
      rect(x, y, R(58) + 9, 1 + R(3), "#ffbb7260");
    }
    cloud(46, 15, 116, 13, "#a7445c", "#fc7450");
    cloud(231, 6, 203, 18, "#944260", "#e75550");
    cloud(-32, 41, 146, 15, "#b84755", "#fe8051");
    cloud(320, 40, 156, 14, "#b84353", "#fe8051");
    cloud(86, 62, 83, 7, "#f67148", "#ffa452");
    cloud(259, 57, 82, 7, "#ec5d47", "#ff9251");
    glow(211, 88, 66, "#fff18cbd");
    disc(211, 88, 39, "#fff4be");
    for (let i = 0; i < 21; i++) {
      let y = 58 + R(60),
        x = R(2) ? 110 + R(60) : 223 + R(62);
      rect(x, y, 10 + R(43), 1 + R(2), "#ffb353b0");
      rect(x - 7, y + 2, 11 + R(17), 1, "#ffe18c");
    }
    mountain(114, 14, "#f38754", "#ffbb68", 0);
    mountain(124, 23, "#ca5c55", "#f18157", 0);
    castle(135, 114, 0.64, 3, "#ba5450", "#f58955");
    mountain(136, 18, "#a04a56", "#df6a56", 8);
    let wall = "#773654",
      sun = "#cc5650";
    poly(wall, 225, 165, 254, 120, 277, 111, 285, 98, 313, 95, 322, 81, 368, 83, 403, 136, 430, 158);
    castle(287, 115, 0.78, 3, wall, sun);
    castle(363, 100, 0.88, 3, wall, sun);
    castle(326, 91, 1.04, 5, wall, sun);
    castle(309, 99, 0.66, 2, wall, sun);
    for (let j = 0; j < 24; j++) {
      let x = 250 + R(137);
      pine(x, 104 + Math.abs(321 - x) * 0.42, 7 + R(16), wall);
    }
    for (let j = 0; j < 24; j++) {
      let x = 279 + R(93);
      rect(x, 100 + R(34), R(16) + 2, 1 + R(2), "#eb655344");
    }
    mountain(158, 21, "#713650", "#aa4850", 13);
    for (let j = 0; j < 42; j++) rect(R(530) - 30, 115 + R(64), R(100) + 12, 1 + R(3), "#ffad6a38");
    mountain(176, 22, "#462b47", "#71344f", 23);
    // 두 절벽 사이의 안개와 숲
    for (let j = 0; j < 38; j++) rect(R(500), 169 + R(23), R(75) + 6, 1 + R(3), "#f6705438");
    for (let [x, w, h] of [
      [-25, 105, 114],
      [385, 135, 109],
    ]) {
      for (let i = 0; i < w; i++) {
        let y = h + Math.round(Math.min(114, Math.max(0, 240 - Math.abs(x + i - 230))) * 0.45) + R(8);
        rect(x + i, y, 1, 85, "#282037");
        if (R(6) === 0) pine(x + i, y + 4, 12 + R(36), "#352038");
      }
    }
    gate(4, 21);
    // 오른쪽 단풍나무, 밧줄과 등
    poly(
      "#211826",
      449,
      198,
      459,
      142,
      457,
      110,
      438,
      81,
      408,
      67,
      448,
      72,
      470,
      94,
      467,
      52,
      482,
      -5,
      520,
      -10,
      515,
      200,
    );
    poly("#481d2b", 463, 144, 466, 106, 447, 80, 471, 99, 475, 82, 482, 112);
    poly("#211826", 472, 89, 443, 48, 403, 34, 365, 36, 409, 25, 449, 34, 483, 58);
    poly("#291729", 454, 77, 419, 76, 396, 91, 407, 82, 386, 79, 422, 73);
    for (let [x, y, w, h] of [
      [397, 29, 100, 32],
      [459, 46, 93, 33],
      [438, 10, 135, 54],
      [476, 0, 106, 59],
      [400, 72, 57, 19],
      [109, 0, 93, 13],
      [4, 20, 94, 35],
      [4, 126, 72, 26],
    ]) {
      maple(x, y + 6, w, h, true);
      maple(x + 9, y - 2, w * 0.91, h, false);
    }
    rope(391, 37, 474, 49, 15, 7);
    lantern(429, 72);
    lantern(458, 78);
    lantern(70, 79);
    for (let i = 0; i < 45; i++) {
      let x = R(2) ? R(120) - 38 : 410 + R(106);
      pine(x, 201, 8 + R(18), "#1c192b");
    }
    // 석교 상판과 깨어진 축대
    rect(-40, 197, 560, 80, "#121525");
    for (let row = 0; row < 4; row++) {
      let y = 197 + row * 13,
        x = -42;
      while (x < 520) {
        let w = 19 + R(31),
          a = R(4),
          b = R(5) + 1;
        poly(
          ["#53313e", "#322536", "#232033", "#1b1a2b"][row],
          x,
          y,
          x + w - 2,
          y,
          x + w,
          y + 10,
          x + w - b,
          y + 13,
          x + a,
          y + 12,
          x,
          y + 8,
        );
        rect(x + 1, y, w - 3, 1, ["#ff994e", "#613439", "#392537", "#282031"][row]);
        rect(x + 3, y + 1, w - 8, 2, ["#a74a39", "#442c3a", "#2b2334", "#221e2d"][row]);
        for (let i = 0; i < 6; i++)
          rect(x + R(w - 9), y + 3 + R(8), R(7) + 1, 1 + R(2), row === 0 ? "#341f2e" : "#161627aa");
        x += w;
      }
    }
    for (let i = 0; i < 270; i++) {
      let x = R(560) - 40;
      rect(x, 195 + R(4), 2 + R(8), 1, ["#f47737", "#ffbf5a", "#e85026", "#853132", "#612736"][R(5)]);
      if (i % 3 === 0) {
        let y = R(14);
        rect(x, 203, 2, y, "#291f30");
        rect(x + 1, 202, 1, y * 0.55, "#783034");
      }
    }
    for (let i = 0; i < 130; i++) {
      let x = R(2) ? R(86) - 38 : 431 + R(92);
      line(x, 197, x - 6 + R(13), 181 + R(16), R(3) ? "#281a2c" : "#a92d2a", 1 + R(2));
    }
    maple(-18, 233, 171, 43, false);
    maple(483, 236, 167, 47, false);
    for (let i = 0; i < 160; i++) {
      let x = R(522) - 25,
        y = 229 + R(22);
      line(x, y + 20, x + R(26) - 13, y, "#111320", 2);
    }
  }
  background();
  const ink = "#100f20",
    blue = "#24243c",
    edge = "#545171",
    metal = "#aca7bf",
    gold = "#ffac43",
    fire = "#fe4722",
    red = "#b51e2c",
    white = "#fffbee";
  function limb(x, y, a, b, w, c, hi) {
    line(x - w / 2, y - w / 2, a - w / 2, b - w / 2, ink, w + 2);
    line(x - w / 2 + 1, y - w / 2 + 1, a - w / 2 + 1, b - w / 2 + 1, c, w);
    if (hi) line(x - w / 2 + 1, y - w / 2 + 1, a - w / 2 + 1, b - w / 2 + 1, hi, 2);
  }
  function leg(x, y, k, h, f, armor, hi) {
    limb(x, y, k, h, 10, blue, edge);
    poly(ink, x - 6, y - 7, x + 5, y - 6, k + 8, h - 1, k + 4, h + 4, k - 6, h + 2);
    poly(blue, x - 3, y - 6, x + 4, y - 6, k + 6, h - 1, k + 3, h + 1, k - 5, h);
    limb(k, h, f, -4, 6, armor, hi);
    rect(k - 4, h - 2, 10, 4, ink);
    rect(k - 3, h - 2, 8, 2, armor);
    rect(k - 3, h - 2, 4, 1, hi);
    rect(f - 5, -5, 12, 6, ink);
    rect(f + 4, -3, 7, 4, ink);
    rect(f - 4, -5, 8, 2, armor);
    rect(f + 4, -3, 5, 1, hi);
    rect(f - 4, 0, 14, 1, edge);
  }
  function plate(x, y, w, c, h, trim) {
    poly(ink, x - 2, y - 1, x + w, y - 2, x + w + 2, y + 6, x - 3, y + 7);
    poly(c, x, y, x + w - 1, y - 1, x + w, y + 4, x - 1, y + 5);
    rect(x, y, w - 1, 1, h);
    rect(x + 1, y + 1, w / 3, 2, h);
    rect(x, y + 4, w - 1, 1, trim);
    rect(x + 2, y + 2, 1, 1, gold);
    rect(x + w - 4, y + 2, 1, 1, gold);
  }
  function sword(hx, hy, ang, l) {
    const pt = (d, w) => [
      hx + Math.cos(ang) * d - Math.sin(ang) * w,
      hy + Math.sin(ang) * d + Math.cos(ang) * w,
    ];
    line(...pt(-13, 0), ...pt(7, 0), ink, 4);
    line(...pt(-12, 1), ...pt(6, 1), "#9f4536", 2);
    for (let i = -11; i <= 6; i += 4) line(...pt(i, 0), ...pt(i - 1, 2), gold);
    line(...pt(6, -5), ...pt(6, 6), ink, 3);
    line(...pt(7, -5), ...pt(7, 6), gold, 2);
    poly(
      ink,
      ...pt(8, -3),
      ...pt(l * 0.75, -3),
      ...pt(l + 3, -6),
      ...pt(l - 4, 1),
      ...pt(l * 0.65, 3),
      ...pt(8, 3),
    );
    poly(
      "#76cedc",
      ...pt(8, -2),
      ...pt(l * 0.7, -2),
      ...pt(l + 1, -5),
      ...pt(l - 6, 0),
      ...pt(l * 0.7, 2),
      ...pt(8, 2),
    );
    line(...pt(9, 0), ...pt(l * 0.7, 0), white, 2);
    line(...pt(l * 0.7, 0), ...pt(l, -5), white, 2);
  }
  function banner(t) {
    rect(54, 102, 3, 94, "#1b1928");
    rect(55, 103, 1, 46, "#b04434");
    rect(31, 105, 31, 2, "#241b2e");
    rect(54, 98, 3, 5, "#4c2737");
    for (let i = 0; i < 56; i++) {
      let x = 32 + Math.sin(i * 0.12 - t * 0.062) * (1 + i * 0.04) - i * 0.07;
      let left = Math.max(0, i - 43) * 0.72;
      rect(x + left, 108 + i, 20 - left, 1, "#741b32");
      rect(x + 4 + left, 108 + i, 4, 1, "#912030");
      rect(x + 18, 108 + i, 2, 1, "#cb3827");
      if (i < 42) rect(x + 2, 108 + i, 1, 1, "#c44834");
      let j = Math.abs(i - 18);
      if (j < 8) {
        rect(x + 4 + j * 0.77, 108 + i, 13 - j * 1.5, 1, "#ffae58");
        if (j < 6) rect(x + 6 + j * 0.77, 108 + i, 9 - j * 1.5, 1, "#8c2330");
        if (j < 4) rect(x + 8 + j * 0.6, 108 + i, 5 - j * 1.2, 1, "#ffae58");
      }
      if (i >= 28 && i < 38) rect(x + 10, 108 + i, 1, 1, "#ffae58");
    }
  }
  function hero(p, t, fade) {
    let a = p.act,
      m = moves[a],
      f = p.age,
      q = m ? Math.min(1, f / m.prep) : 0;
    const idle = Math.round(Math.sin(t * 0.105)),
      run = p.run ? Math.sin(t * 0.43) : 0;
    let hip = 0,
      lift = idle + Math.abs(run) * 2,
      lean = 2 + Math.abs(run) * 6,
      bent = 0,
      kick = 0,
      hx = 14,
      hy = -29,
      ang = -0.4,
      len = 51;
    let cut = 0,
      reverse = a === "z2",
      heavy = a === "x" || a === "v";
    if (a === "c") {
      let d = Math.min(1, q, (14 - f) / 5);
      lean = 2 + 18 * d;
      lift = 11 * d;
      hx = 16;
      hy = -16;
      ang = 2.95;
      kick = d * 6;
    } else if (m) {
      let up = f < m.prep ? q : 0,
        active = f >= m.prep && f < m.prep + m.active,
        down = active ? 1 : Math.max(0, 1 - (f - m.prep - m.active) / m.recover);
      if (f < m.prep) down = 0;
      cut = down;
      let slash = Math.min(1, Math.max(0, (f - m.prep) / m.active));
      lean = 2 - (heavy ? 10 : 7) * up + (heavy ? 16 : 11) * down;
      lift = (heavy ? 8 : 4) * up + down * (reverse ? 1 : 7);
      hx = 14 - (heavy ? 24 : 16) * up + down * (heavy ? 16 : 12);
      hy = -29 - (reverse ? -13 : 18) * up + down * (reverse ? -17 : 5 + 10 * slash);
      ang += up * (reverse ? 2.84 : -2.32) + down * (reverse ? -0.12 - 0.52 * slash : 0.36 + 0.16 * slash);
      kick = down * 8 + up * 3;
      len += heavy ? 15 * down : 0;
    }

    let y = -27 + lift,
      neck = y - 15,
      bx = lean,
      headX = lean + 3,
      headY = neck - 8;
    let sq = p.squish / 100;
    g.save();
    g.scale(1 + sq, 1 - sq * 0.78);
    // 뒷다리, 칼집, 바람을 받는 옷자락
    leg(hip - 3, y, -11 - run * 7, -13 + lift * 0.3, -16 + run * 15 - kick, blue, edge);
    limb(-2, y - 2, -42, y + 15, 3, blue, edge);
    rect(-42, y + 12, 3, 5, gold);
    leg(3, y, 14 + kick - run * 7, -15 + lift * 0.4, 14 + kick - run * 14, "#36324a", metal);
    poly(ink, -8, y - 6, 7, y - 5, 10, y + 8, 3, y + 15, -4, y + 10, -16, y + 17, -13, y + 10, -29, y + 13);
    poly("#303356", -8, y - 4, 3, y, -4, y + 7, -14, y + 14, -10, y + 7, -24, y + 11);
    poly(edge, -9, y - 5, -5, y - 1, -21, y + 9, -26, y + 10);
    poly("#17172d", -8, y - 4, 2, y - 5, 1, y + 6, -4, y + 8, -13, y + 10);
    poly(ink, bx - 11, neck - 2, bx + 9, neck - 2, 9, y + 4, -11, y + 5);
    poly("#323853", bx - 9, neck, bx + 8, neck, 6, y - 1, -8, y + 1);
    poly("#15162c", bx - 9, neck + 1, bx - 4, neck + 1, 7, y, -7, y);
    for (let i = 0; i < 3; i++) line(bx + 2, neck + 4 + i * 3, bx + 7 - i, neck + 3 + i * 3, metal);
    rect(-10, y - 3, 20, 5, ink);
    rect(-10, y - 2, 19, 2, "#d03b24");
    rect(3, y - 3, 4, 4, gold);
    // 머리와 머리끈
    let x = Math.round(headX),
      h = Math.round(headY),
      wave = Math.round(3 * Math.sin(t * 0.19));
    poly(
      ink,
      x - 12,
      h - 6,
      x - 17,
      h - 14,
      x - 11,
      h - 12,
      x - 10,
      h - 17,
      x,
      h - 12,
      x + 6,
      h - 14,
      x + 12,
      h - 8,
      x + 14,
      h - 4,
      x + 10,
      h - 3,
      x + 10,
      h + 7,
      x + 3,
      h + 11,
      x - 8,
      h + 8,
      x - 13,
      h + 4,
      x - 10,
      h,
    );
    poly(
      "#e2dbed",
      x - 8,
      h - 4,
      x - 22,
      h - 12,
      x - 26,
      h - 11,
      x - 32,
      h - 4 + wave,
      x - 37,
      h - 4 + wave,
      x - 30,
      h - 3 + wave,
      x - 21,
      h - 7,
      x - 12,
      h,
    );
    rect(x - 14, h - 8, 4, 7, red);
    rect(x - 3, h - 3, 13, 10, "#ffa070");
    rect(x + 1, h, 8, 4, "#ffdb9e");
    rect(x + 5, h, 4, 3, ink);
    rect(x + 5, h - 1, 5, 1, ink);
    poly(ink, x - 4, h + 1, x + 3, h + 4, x + 11, h + 3, x + 9, h + 9, x, h + 10, x - 6, h + 7);
    poly(
      "#b6b6d5",
      x - 11,
      h - 5,
      x - 14,
      h - 12,
      x - 7,
      h - 9,
      x - 8,
      h - 14,
      x + 1,
      h - 10,
      x + 5,
      h - 12,
      x + 11,
      h - 6,
      x + 7,
      h - 6,
      x + 11,
      h - 3,
      x + 5,
      h - 4,
      x,
      h + 2,
      x - 1,
      h - 2,
      x - 5,
      h + 6,
      x - 7,
      h + 3,
      x - 11,
      h + 3,
    );
    poly(
      white,
      x - 13,
      h - 11,
      x - 5,
      h - 8,
      x - 7,
      h - 13,
      x + 1,
      h - 9,
      x + 5,
      h - 11,
      x + 10,
      h - 6,
      x + 4,
      h - 6,
      x + 6,
      h - 4,
      x + 2,
      h - 4,
      x - 3,
      h - 1,
      x - 1,
      h - 5,
      x - 10,
      h - 2,
      x - 7,
      h - 5,
    );
    rect(x - 11, h - 2, 4, 2, "#737f9d");
    let tail = 48 + cut * 12 + Math.abs(run) * 8;
    poly(
      "#831932",
      x - 3,
      h + 7,
      x - 20,
      h + 3,
      x - 33,
      h + 6 + wave,
      x - tail,
      h + 1 - wave,
      x - tail + 7,
      h + 10 - wave,
      x - 30,
      h + 13 + wave,
      x - 17,
      h + 9,
      x,
      h + 14,
    );
    poly(
      fire,
      x - 4,
      h + 6,
      x - 20,
      h + 2,
      x - 34,
      h + 5 + wave,
      x - tail - 4,
      h - wave,
      x - tail + 6,
      h + 6 - wave,
      x - 32,
      h + 10 + wave,
      x - 19,
      h + 6,
      x,
      h + 13,
    );
    poly(red, x - 6, h + 8, x - 26, h + 15, x - tail + 8, h + 13 - wave, x - 24, h + 19, x - 3, h + 13);
    poly("#ff7530", x - 18, h + 3, x - 35, h + 7 + wave, x - tail, h + 2 - wave, x - 33, h + 5 + wave);
    poly(red, x - 9, h + 6, x + 10, h + 7, x + 5, h + 15, x - 8, h + 12);
    rect(x - 7, h + 7, 17, 3, fire);
    rect(x + 2, h + 9, 6, 1, gold);
    let elbow = bx - 6 + cut * 12;
    limb(bx - 6, neck + 4, elbow, neck + 13, 7, blue, edge);
    limb(elbow, neck + 13, hx, hy, 6, blue, metal);
    plate(bx - 10, neck + 3, 10, "#383856", metal, "#796078");
    plate(bx - 11, neck + 7, 11, "#282744", edge, gold);
    if (!fade || p.act === "c") sword(hx, hy, ang, len);
    rect(hx - 4, hy - 3, 8, 8, ink);
    rect(hx - 3, hy - 2, 6, 4, "#55536b");
    rect(hx - 2, hy - 2, 5, 1, "#ffc074");
    g.restore();
  }
  function oni(type, broken, bob, stride) {
    const big = type === 1,
      shield = type === 2,
      w = big ? 17 : 10,
      hh = big ? -60 : shield ? -45 : -39,
      y = hh + bob;
    let main = big ? "#96313e" : shield ? "#49487d" : "#aa2338",
      mid = big ? "#642338" : shield ? "#313459" : "#741a32",
      hi = shield ? "#a696cd" : "#ed5836";
    leg(-6, -23, -11, -12, -13 - stride, mid, hi);
    leg(6, -23, 13, -13, 13 + stride, mid, hi);
    if (big) {
      limb(-12, y + 13, -29, y - 24, 5, "#774337", gold);
      poly(ink, -29, y - 8, -40, y - 30, -24, y - 36, -16, y - 13);
      for (let i = 0; i < 3; i++) {
        let x = -31 + i * 3,
          h = y - 29 + i * 7;
        limb(x - 5, h + 3, x + 6, h - 2, 5, blue, edge);
        poly(metal, x - 5, h + 4, x - 11, h + 3, x - 6, h);
        poly(metal, x + 6, h, x + 10, h - 6, x + 4, h - 3);
      }
    }
    poly(ink, -w - 4, y + 4, w + 5, y + 5, w - 1, -26, w + 5, -12, -w - 4, -14, -w + 1, -24);
    poly(mid, -w, y + 4, w, y + 3, w - 4, -18, -w + 1, -18);
    for (let i = 0; i < 3; i++) plate(-w + 2 + i, y + 7 + i * 5, w * 2 - 4 - i, mid, main, ink);
    if (big) {
      for (let i = 0; i < 3; i++) plate(-13 + i, -39 + i * 5, 26 - i * 2, "#482039", "#b83930", ink);
      poly(ink, -8, -46, 9, -46, 5, -30, -2, -27, -8, -32);
      poly("#b75033", -6, -43, 6, -43, 3, -33, -1, -30, -5, -34);
      poly(gold, -4, -42, 4, -42, 1, -36, -1, -34);
      rect(-11, -29, 24, 3, ink);
      rect(-8, -29, 18, 1, hi);
    }
    rect(-12, -25, 25, 4, ink);
    rect(-2, -25, 6, 4, gold);
    for (let i = 0; i < 2; i++) {
      plate(-13 - i, -21 + i * 4, 10, main, hi, ink);
      plate(4 + i, -21 + i * 4, 10, main, hi, ink);
    }
    limb(-w + 1, y + 7, -w - 6, y + 19, 8, blue, main);
    limb(-w - 6, y + 19, -w + 1, y + 24, 7, mid, hi);
    for (let i = 0; i < (big ? 3 : 2); i++) plate(-w - 6 - i, y + 3 + i * 5, big ? 17 : 11, main, hi, ink);
    plate(w - 6, y + 5, 10, main, hi, ink);
    // 투구와 가면
    g.save();
    g.translate(big ? 5 : 3, y);
    if (big) g.scale(1.25, 1.25);
    poly(ink, -12, -9, -9, -14, 4, -16, 12, -9, 15, 1, 10, 10, 0, 12, -13, 7, -17, 2, -13, 2);
    poly(blue, -10, -8, -7, -13, 4, -14, 10, -8, 12, -3, 0, -1, -12, -1);
    poly(main, -9, -9, -6, -13, 3, -14, -2, -11, -6, -4, -12, -3);
    rect(-9, -5, 20, 3, mid);
    rect(-5, -5, 16, 1, hi);
    for (let i of [-1, 1]) {
      let x = 2 + i * 7;
      poly(ink, x - i * 4, -6, x + i * 3, -12, x + i * 4, -21, x + i * 7, -12, x + i * 4, -5, x, -2);
      poly("#ec772f", x - i * 2, -6, x + i * 4, -11, x + i * 4, -18, x + i * 5, -11, x + i * 3, -6, x, -4);
      poly("#ffe398", x, -6, x + i * 4, -16, x + i * 4, -10);
    }
    rect(-8, -3, 22, 2, ink);
    rect(-2, -2, 15, 1, hi);
    poly("#c72927", -3, 1, 11, 1, 12, 7, 6, 10, 0, 8);
    poly(ink, -5, -1, 5, 1, 13, -1, 11, 3, 6, 5, -2, 3);
    line(0, 1, 4, 2, "#ff5723", 2);
    rect(1, 1, 4, 1, "#fff37a");
    rect(9, 1, 3, 2, "#ffb627");
    rect(2, 6, 8, 2, ink);
    poly(white, 1, 5, 4, 6, 4, 9);
    poly(white, 8, 6, 11, 5, 9, 9);
    rect(-11, -1, 6, 8, mid);
    rect(-10, 0, 4, 1, hi);
    rect(-10, 4, 4, 1, hi);
    g.restore();
    limb(w - 4, y + 12, w + 9, y + 17, 6, blue, edge);
    if (shield && !broken) {
      let x = 16,
        h = -27;
      poly(ink, x - 10, h - 16, x + 4, h - 23, x + 17, h - 16, x + 16, h + 13, x + 5, h + 23, x - 9, h + 15);
      poly(
        "#a49bc2",
        x - 8,
        h - 15,
        x + 4,
        h - 21,
        x + 15,
        h - 15,
        x + 14,
        h + 12,
        x + 5,
        h + 20,
        x - 7,
        h + 14,
      );
      poly(
        "#35325b",
        x - 6,
        h - 13,
        x + 4,
        h - 18,
        x + 13,
        h - 13,
        x + 12,
        h + 11,
        x + 5,
        h + 17,
        x - 5,
        h + 12,
      );
      poly("#504877", x + 4, h - 17, x + 12, h - 13, x + 12, h + 11, x + 5, h + 16);
      poly(gold, x + 4, h - 11, x + 11, h, x + 4, h + 10, x - 3, h);
      poly(ink, x + 4, h - 6, x + 8, h, x + 4, h + 6, x, h);
      rect(x + 3, h - 2, 3, 5, "#fff6b1");
      for (let u of [-5, 10]) for (let v of [-11, 10]) rect(x + u, h + v, 2, 2, metal);
    } else if (!big) {
      let x = w + 6,
        h = y + 17;
      poly(ink, x - 3, h + 3, x + 3, h - 5, x + 28, h - 20, x + 21, h - 5, x + 4, h + 2);
      poly("#9b89a5", x + 3, h - 4, x + 26, h - 18, x + 20, h - 7, x + 5, h);
      line(x + 4, h - 4, x + 24, h - 16, "#f8c995");
      line(x, h - 6, x + 5, h + 2, gold, 2);
      rect(x - 4, h - 3, 6, 6, ink);
    }
  }
  const sprites = new Map();
  function enemySprite(type, broken, bob, stride, flash) {
    let key = [type, broken, bob, stride, flash].join();
    if (sprites.has(key)) return sprites.get(key);
    let hold = g,
      c = surface(112, 106);
    g = c.getContext("2d");
    g.translate(56, 103);
    oni(type, broken, bob, stride);
    if (flash) {
      g.globalCompositeOperation = "source-atop";
      rect(-56, -103, 112, 106, "#fff6daeb");
    }
    g = hold;
    sprites.set(key, c);
    return c;
  }
  const frame = surface(480, 248);
  function blade(p, k) {
    const m = moves[p.act],
      age = p.age - m.prep,
      heavy = p.act === "x",
      fin = p.act === "v";
    let t = age / k.smear,
      r = fin ? 224 : m.reach,
      dir = p.dir;
    const cx = p.x + dir * 9,
      y = 164;
    g.save();
    g.translate(cx, y);
    g.scale(dir, p.act === "z2" ? -1 : 1);
    g.globalAlpha = Math.min(1, 2 * (1 - t));
    // 넓이가 다른 곡선을 겹쳐 검을 따라가는 초승달을 만든다.
    let phase = Math.min(1, age / (m.active - 1)),
      tilt = fin ? -0.045 : 0.17 + phase * 0.22;
    for (let [c, z, w, start] of [
      ["#ff40209f", 0, 24, 0.08],
      ["#ff8c34", 1, 13, 0.17],
      ["#ffdd75", 1, 9, 0.26],
      [white, 0, 5, 0.29],
      ["#ffda77", 8, 1, 0.47],
    ]) {
      for (let i = Math.floor(start * r); i < r; i++) {
        let u = i / r,
          d = (u - 0.7) * 2;
        let x = Math.sin((u - 0.35) * 2.38) * (r - 6) + z,
          yh = (Math.cos((u - 0.36) * 2.75) - 0.3) * -(fin ? 41 : heavy ? 72 : 55) + tilt * x;
        let thick = Math.max(1, w * (1 - Math.abs(d)) * Math.min(1, (1 - u) * 16) * (1 - t * 0.55));
        rect(x, yh + z * 0.6, 4, thick, c);
      }
    }
    if (fin) {
      poly("#fa4825aa", -250, 5, -72, -8, 225, -18, 40, 4);
      poly(white, -240, 5, -60, -3, 245, -13, 92, -4);
      rect(-160, 8, 235, 2, gold);
    }
    g.restore();
  }
  function impact(a, n) {
    let { x, y, dir } = a;
    y += 197;
    if (n < 14 && a.ring) {
      let r = a.ring * (0.2 + Math.sqrt(n / 14) * 0.8);
      g.globalAlpha = (1 - n / 14) * 0.82;
      for (let j = 0; j < 180; j++) {
        let v = (Math.PI * j) / 90;
        if (j % 43 < 35)
          rect(x + Math.cos(v) * r, y + Math.sin(v) * r, n < 5 ? 2 : 1, n < 4 ? 3 : 2, "#ffefad");
      }
      g.globalAlpha = 1;
    }
    if (n < 22 && a.chips) {
      seed = a.fxid * 3121 + 123;
      if (n < 7) {
        g.globalAlpha = 1 - n / 7;
        glow(x, y, 36, "#ff9228cc");
        for (let j = 0; j < 8; j++) {
          let u = ((j + 0.2) * Math.PI) / 4,
            r = (j % 2 ? 10 : 26) * a.pow * (1 - n / 10);
          poly(
            j % 2 ? gold : white,
            x - 5,
            y - 5,
            x + r * Math.cos(u),
            y + r * Math.sin(u),
            x + 4,
            y + 2,
            x - 5,
            y + 5,
          );
        }
        g.globalAlpha = 1;
      }
      for (let j = 0; j < a.chips; j++) {
        let u = (rnd() - 0.5) * 4.2,
          b = rnd() * 3 + 1,
          l = rnd() * 10 + 3;
        let vx = Math.cos(u) * b * dir,
          vy = Math.sin(u) * b - 1;
        let tx = x + vx * (n + l * 0.48),
          ty = y + vy * (n + l * 0.48) + n * n * 0.096;
        let v = (1 - n / 22) * l * 0.39;
        if (ty > 198 || n > 15 + (j % 7)) continue;
        line(tx, ty, tx + vx * v, ty + (vy + n * 0.18) * v, j % 3 ? "#ffae26" : "#ff4728", j % 2 ? 2 : 1);
        rect(tx + vx * v, ty + (vy + n * 0.18) * v, 2, 2, white);
      }
    }
  }
  function label(c, str, x, y, size, color, align = "center", italic = false) {
    c.save();
    c.textAlign = align;
    c.lineJoin = "round";
    c.lineWidth = 2.5;
    c.font = (italic ? "italic " : "") + "900 " + size + "px Arial, sans-serif";
    c.strokeStyle = "#1e1019b0";
    c.strokeText(str, x, y);
    c.fillStyle = color;
    c.fillText(str, x, y);
    c.restore();
  }
  function draw(canvas, s, split) {
    g = frame.getContext("2d");
    g.imageSmoothingEnabled = false;
    let { p, t } = s;
    let width = split ? 240 : 480,
      mid = split ? s.camera : 240;
    let eye = 240,
      dx = 0,
      dy = 0,
      zoom = 1;
    for (let a of s.fx) {
      let n = t - a.t;
      if (a.main && n < 16) {
        let sh = a.shake * Math.max(0, 1 - n / 13) ** 2 * a.pow;
        dx = sh * Math.cos(n * 2.45) * a.dir;
        dy = sh * Math.sin(n * 4 + 0.8) * 0.55;
        zoom = 1 + a.zoom * 0.01 * (1 - n / 16) ** 2;
        eye = clamp((a.x + p.x) * 0.5, mid - width * 0.45, mid + width * 0.45);
      }
    }
    let ox = Math.round(width / 2 - mid + dx + (1 - zoom) * eye),
      oy = Math.round(dy + (1 - zoom) * 160);
    ox = clamp(ox, Math.round(16 - p.x * zoom), Math.round(width - 16 - p.x * zoom));
    g.save();
    g.translate(ox, oy);
    g.scale(zoom, zoom);
    g.drawImage(bg, -40, -18);
    banner(t);
    seed = 678;
    for (let i = 0; i < 44; i++) {
      let x = ((R(540) + 540 - ((t * (0.24 + rnd() * 0.45)) % 540) + Math.sin(i + t * 0.04) * 4) % 540) - 25;
      let y = (R(218) + t * (0.14 + rnd() * 0.31)) % 210;
      rect(x, y, 1 + R(3), 1, i % 3 ? "#ffbf49" : "#fb3c17");
      if (i % 3 === 0) rect(x - 1, y + 1, 3, 1, "#c43025");
    }
    for (let a of s.fx) {
      if (t - a.t >= a.mark) continue;
      g.globalAlpha = 1 - (t - a.t) / a.mark;
      for (let j = 0; j < 4; j++)
        line(a.x - j * 5, 197 + j, a.x + 22 * a.dir - j * 7, 200 + j, j % 2 ? "#ff7027" : ink, 2);
      g.globalAlpha = 1;
    }
    let pack = s.foes.length > 10;
    disc(p.x, 198, 3, "#110e20d9", 8);
    for (let e of s.foes) if (!e.dead) disc(e.x, 198 + e.y, 3, "#190e1d99", e.type === 1 ? 8 : 6);
    let count = 0;
    for (let e of s.foes) {
      if (e.dead > 17) continue;
      let large = e.type === 1,
        depth = pack ? (e.y + 22) / 35 : 1;
      let st = e.stun / 12,
        bob = Math.round(Math.sin(s.motion * 0.092 + e.i)),
        stride = e.walk ? Math.round(Math.sin(s.motion * 0.35) * 4) : 0;
      let surface = enemySprite(e.type, e.broken, bob, stride, !!e.flash);
      let fall = e.dead ? Math.min(1, (e.dead - 1) / 16) : 0,
        sc = pack ? 0.57 + depth * 0.23 : 1;
      let squash = ((st > 0.68 ? st : -st * 0.46) * e.sq) / 100;
      g.save();
      g.globalAlpha = (1 - fall) * (pack ? 0.4 + 0.6 * depth : 1);
      g.translate(Math.round(e.x), 197 + e.y);
      g.rotate(e.tilt * st * 0.01745 + fall * 1.4 * -e.dir);
      g.scale(e.dir * (1 + squash) * sc, sc * (1 - squash));
      g.drawImage(surface, -56, -103);
      g.restore();
      if (!e.dead && (!pack || (e.y > 7 && count < 4))) {
        count++;
        let x = Math.round(e.x),
          y = 197 + e.y - Math.round(sc * (large ? 109 : e.type === 2 ? 79 : 73)),
          w = large ? 38 : 28;
        rect(x - w / 2 - 1, y, w + 2, 5, ink);
        rect(x - w / 2, y + 1, w, 2, "#472234");
        rect(x - w / 2, y + 1, Math.ceil((w * e.hp) / e.max), 2, "#ff5343");
        if (e.type === 2 && !e.broken) rect(x - w / 2, y - 2, w, 1, "#b6b0fc");
      }
    }
    for (let a of s.trail) {
      g.save();
      g.globalAlpha = 0.32 * (1 - (t - a.t) / a.life);
      g.translate(Math.round(a.p.x), 197);
      g.scale(a.p.dir, 1);
      hero(a.p, s.motion, true);
      g.restore();
    }
    g.save();
    g.translate(Math.round(p.x), 197);
    g.scale(p.dir, 1);
    hero(p, s.motion, false);
    g.restore();
    if (s.events.includes("smear")) blade(p, { smear: s.smear });
    for (let a of s.fx) impact(a, t - a.t);
    g.restore();
    let c = canvas.getContext("2d");
    if (canvas.width !== width * 2) canvas.width = width * 2;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.imageSmoothingEnabled = false;
    c.drawImage(frame, 0, 0, width, 248, 0, 0, width, 248);
    let px = Math.round(ox + p.x * zoom),
      py = Math.round(oy + 113 * zoom);
    label(c, "P1", px, py - 2, 8, "#91fff5");
    c.fillStyle = "#76fff2";
    for (let j = 0; j < 5; j++) c.fillRect(px - 4 + j, py + 1 + j, 9 - j * 2, 1);
    const labels = [];
    for (let a of s.fx) {
      let n = t - a.t;
      if (!a.digits || n >= 40) continue;
      let anchor = ox + a.x * zoom;
      if (anchor < 0 || anchor > width) continue;
      let str = a.count ? "Σ " + a.dmg : String(a.dmg);
      let scale = a.digits * 0.01 * (1 + 0.32 * Math.max(0, 1 - n / 8));
      let size = Math.min(split ? 29 : 40, (a.blocked ? 12 : a.pow > 1.35 ? 20 : 16) * scale);
      let margin = Math.max(18, Math.ceil(str.length * size * 0.32 + 5));
      let x = clamp(anchor + n * 0.38 * a.dir, margin, width - margin);
      let y = oy + (197 + a.y - 27 + Math.pow(n - 18, 2) * 0.058 - (a.stagger % 2) * 12) * zoom;
      if (Math.abs(x - px) < margin + 8 && Math.abs(y - py) < 22) y = py - 16;
      for (let b of labels)
        if (Math.abs(x - b.x) < margin + b.margin && Math.abs(y - b.y) < size + 6) y = b.y - size - 5;
      // 우측 상단의 누적 히트 수와 숫자가 겹치면 다음 열로 옮긴다.
      if (y - size < 62 && x + margin > width - 52) {
        x = Math.max(margin, width - 55 - margin);
        y = Math.max(63 + size, y);
        for (let b of labels)
          if (Math.abs(x - b.x) < margin + b.margin && Math.abs(y - b.y) < size + 6) y = b.y - size - 5;
      }
      y = Math.max(29 + size, y);
      labels.push({ x, y, margin });
      c.globalAlpha = Math.min(1, (40 - n) / 12);
      label(c, str, x, y, size, a.blocked ? "#b5ccff" : a.pow > 1.35 ? "#ffda51" : "#fffdea", "center", true);
      if (a.count || a.blocked || a.broken)
        label(c, a.count ? a.count + " HIT" : a.blocked ? "GUARD" : "BREAK", x, y + 10, 8, "#ffdc9c");
      c.globalAlpha = 1;
    }
  }
  return { draw };
})();
