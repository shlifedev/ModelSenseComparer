'use strict';
const scenery = [],
  slabs = [],
  orbit = [],
  skyRand = seeded(25);
const horizon = 669,
  OX = 800,
  OY = 470,
  OR = 292;
const drifts = Array.from({ length: 195 }, () => [skyRand(), skyRand(), skyRand(), skyRand()]);
function landscape(draw) {
  return bake(2000, 1220, () => {
    c.translate(200, 160);
    draw();
  });
}
function layer(img, alpha = 1, x = 0, y = 0) {
  if (alpha <= 0) return;
  fade(alpha);
  c.drawImage(img, x - 200, y - 160);
  end();
}

// Low frequency, stretched noise gives the clouds long, wind-cut edges.
function mist(seed, cold) {
  const rnd = seeded(seed),
    table = Array.from({ length: 65536 }, rnd);
  function n(x, y) {
    let i = floor(x),
      j = floor(y),
      a = ease(x - i),
      b = ease(y - j),
      k = i + 256 * j;
    return mix(
      mix(table[k & 65535], table[(k + 1) & 65535], a),
      mix(table[(k + 256) & 65535], table[(k + 257) & 65535], a),
      b
    );
  }
  const tex = bake(1000, 520, () => {
    let im = c.createImageData(1000, 520),
      d = im.data;
    for (let y = 0; y < 520; y++)
      for (let x = 0; x < 1000; x++) {
        let u = x / 142,
          v = y / 42 + abs(x - 440) * 0.0025;
        let f =
          n(u, v) * 0.5 +
          n(u * 2, v * 2) * 0.24 +
          n(u * 5, v * 5) * 0.14 +
          n(u * 12, v * 12) * 0.07 +
          n(u * 27, v * 27) * 0.05;
        let i = 4 * (x + y * 1000),
          e = clamp((f - 0.39) * 6),
          l = clamp(y / 265),
          gr = rnd() * 9;
        d[i] = cold ? 43 + e * 35 : mix(151, 255, l) + gr - 90 * e;
        d[i + 1] = cold ? 132 + e * 41 : mix(157, 205, l) + gr - 60 * e;
        d[i + 2] = cold ? 189 + e * 35 : mix(177, 152, l) + gr - 20 * e;
        d[i + 3] = cold ? clamp((f - 0.32) * 2) * 165 : clamp((f - 0.35) * 8) * clamp(1.7 - l) * 222;
      }
    c.putImageData(im, 0, 0);
  });
  c.drawImage(tex, -200, -160, 2000, 1040);
}
function heavens() {
  rect(-200, -160, 2000, 1220, vert(-70, 780, '#293856', '#637694', '#f6ae83', '#ffe3ad', '#f0b68d', '#68809a'));
  mist(4, false);
  const x = 665,
    y = 344;
  glow(x, y, 596, '#ffcf87ef');
  glow(x, y, 310, '#ffecaffe');
  glow(x, y, 160, '#ffeba6');
  disc(x, y, 100, '#fffce4');
  for (const r of [115, 123, 207, 212, 349]) disc(x, y, r, null, '#fff9d28c', r === 207 ? 2 : 1);
  for (let i = 0; i < 120; i++) {
    group(x, y, (i * TAU) / 120);
    line(0, -209, 0, i % 10 === 0 ? -248 : i % 5 ? -216 : -227, '#fff6cfaa', i % 5 ? 1 : 2);
    if (i % 10 === 0) diamond(0, -262, 5, '#fffacd9f');
    end();
  }
  let r = seeded(5);
  for (let i = 0; i < 105; i++) {
    let a = r() * PI,
      b = 2 + r() ** 4 * 32;
    group(x, y, a);
    poly([110, 0, 1230, -b * 4, 1230, b * 4], grad(90, 0, 1200, 0, '#fff2bf16', '#fff9cc00'));
    end();
  }
  for (let i = 0; i < 53; i++) {
    let x = r() * 1920 - 190,
      y = r() * 340 + 120,
      l = r() * 200;
    poly(
      [x, y, x + l * 0.56, y - 2 - r() * 5, x + l * 0.8, y - 1, x + l, y - 2, x + l * 0.6, y + 1, x - 40, y + 2],
      '#fff0c327'
    );
  }
}
function tower(x, y, w, h, col, lit, r) {
  group(x, y);
  rect(-w * 0.46, 0, w * 0.92, h, col);
  rect(-w * 0.42, 1, w * 0.25, h, '#10162c1c');
  let tip = w * (1.8 + r() * 2.8);
  poly([-w * 0.56, 2, -w * 0.24, -tip * 0.37, 0, -tip, w * 0.22, -tip * 0.42, w * 0.54, 2], col);
  poly([-w * 0.43, 0, 0, -tip, -w * 0.05, -1], '#11192e22');
  rect(-w * 0.55, 0, w * 1.1, w * 0.09, col);
  rect(-w * 0.54, w * 0.85, w * 1.08, w * 0.12, col);
  rect(-0.7, -tip - 12, 1.4, 28, col);
  line(-w * 0.11, -tip - 5, w * 0.11, -tip - 5, col, 1.3);
  if (w > 16) {
    for (let a of [-1, 1]) {
      rect(a * w * 0.48 - w * 0.066, -w * 0.36, w * 0.13, h + w * 0.36, col);
      poly(
        [a * w * 0.48 - w * 0.11, -w * 0.33, a * w * 0.48, -w * 1.46, a * w * 0.48 + w * 0.11, -w * 0.33],
        col
      );
      for (let b of [0, 0.18]) {
        let u = a * (b + 0.1) * w;
        poly([u - 1.4, w * 0.74, u - 1.4, w * 0.34, u, w * 0.21, u + 1.4, w * 0.34, u + 1.4, w * 0.74], lit);
      }
    }
  }
  end();
}
function viaduct(x, y, span, h, count, col) {
  group(x, y);
  for (let i = 0; i < count; i++) {
    group(i * span, 0, 0, span / 100, h / 100);
    ink('M-1 100 L-1 0 H101 V100 H90 V60 Q90 32 50 14 Q10 32 10 60 V100Z', col);
    ink('M12 93 V60 Q12 33 50 17 Q88 33 88 60 V93', null, col, 1.5);
    rect(0, -4, 100, 2, col);
    rect(-14, 43, 28, 4, col);
    for (let k = 0; k < 10; k++) rect(k * 10, -5, 2, 7, col);
    end();
  }
  end();
}
function city() {
  const r = seeded(159);
  for (let i = 0; i < 4; i++) {
    let colors = ['#b88f8b', '#937f86', '#59657b', '#324661'],
      col = colors[i];
    fade([0.49, 0.6, 0.7, 0.84][i]);
    let pts = [-200, 1050],
      base = 495 + i * 63;
    for (let x = -200; x < 1820; x += 12) {
      let y = base + 40 * sin(x / 63 + i * 40) + r() * 26 - abs(x - 715) * 0.18;
      pts.push(x, y);
      if (r() < 0.53) tower(x, y - r() * 70, 4 + r() * 13, 430, col, '#fdd19e64', r);
    }
    poly([...pts, 1830, 1050], col);
    for (let [x, y, w] of [
      [200, 360, 41],
      [490, 458, 23],
      [810, 471, 31],
      [1325, 330, 43],
      [1570, 290, 65],
      [-42, 331, 42],
    ]) {
      x += i * 102 - 103;
      y += i * 54 + (r() - 0.5) * 35;
      for (let k = -3; k <= 3; k++) {
        let a = w * (k === 0 ? 1.2 : 0.28 + r() * 0.48);
        tower(x + w * 0.6 * k, y + abs(k) * 18 + r() * 51, a, 540, col, '#ffdeac95', r);
      }
    }
    viaduct(-200, base + 10, 85 + 38 * i, 230, 24, col);
    end();
    rect(
      -200,
      base - 170,
      2000,
      760,
      vert(base - 170, base + 120, '#ffd6ae00', i < 2 ? '#ffdda963' : '#8da0b1b0')
    );
  }
  glow(653, 507, 411, '#ffdfaa9e');
  glow(643, 380, 275, '#ffefa440');
  for (let i = 0; i < 27; i++) {
    let x = 410 + r() * 512,
      y = 306 + r() * 135,
      k = (0.28 + r() * 0.7) * (abs(x - 666) < 170 ? 0.55 : 1);
    group(x, y, r() * 0.65 - 0.28, k);
    ink('M-11 -5 Q-6 -6 0 0 Q5 -6 12 -4 Q6 -4 0 3 Q-4 -2 -11 -5', '#4a3843ab');
    end();
  }
}
function chain(x, y, X, Y, drop, size, col) {
  let l = hypot(X - x, Y - y),
    steps = Math.ceil(l / (size * 1.47));
  for (let i = 0; i <= steps; i++) {
    let k = i / steps;
    group(mix(x, X, k), mix(y, Y, k) + sin(PI * k) * drop, atan2(Y - y + PI * drop * cos(PI * k), X - x));
    oval(0, 0, size, i % 2 ? size * 0.17 : size * 0.42, null, col, size * 0.27);
    end();
  }
}
function pennant(x, y, s) {
  group(x, y, 0, s);
  ink(
    'M-34 0 H34 V240 L26 219 L16 272 L10 258 L-3 299 L-12 253 L-15 261 L-34 213Z',
    vert(0, 255, '#260f23', '#852331', '#ab4335')
  );
  ink('M-29 2 V203 L-4 260 L28 203 V0 M-25 10 V201 L-4 250 L24 200 V2', null, '#ffce7582', 1.2);
  ink('M0 72 L9 132 L0 193 L-9 132Z M-22 132 L0 121 L22 132 L0 143Z', '#ffc3689e');
  disc(0, 132, 18, null, '#ffc273', 1);
  rect(-48, -4, 96, 6, '#261e2a');
  end();
}
function shrine() {
  const r = seeded(67);
  for (let side of [1, -1]) {
    group(side === 1 ? 0 : 1600, side === 1 ? 0 : -76, 0, side, 1);
    let col = '#1f2b40';
    fade(0.85);
    viaduct(-278, 502, 192, 485, 3, col);
    for (let i = 0; i < 4; i++) tower(i * 51 + 54, 430 + r() * 74, r() * 29 + 22, 325, col, '#ffbf75', r);
    poly([291, 502, 318, 474, 315, 513, 296, 573, 290, 814, 248, 825, 252, 548], col);
    end();
    chain(-80, -56, 410, -78, 212, 7, col);
    chain(-45, 188, 370, -73, 78, 6, col);
    pennant(185, 74, 1.05);
    pennant(261, 93, 0.61);
    ink(
      'M-230 -200 H680 L478 -72 Q125 56 122 352 L122 740 H-230Z',
      vert(0, 676, '#131626', '#2a3147', '#394253')
    );
    ink('M136 728 V346 Q138 41 515 -76 M145 705 V350 Q146 63 487 -56', null, '#292c3c', 5);
    ink('M117 695 V318 Q124 52 483 -76', null, '#e5a36499', 4);
    for (let i = 0; i < 5; i++) {
      let x = i * 25 - 8;
      rect(x, -80, 23, 803, grad(x, 0, x + 24, 0, '#141d2e', '#232c42', '#35364a'));
      rect(x + 23, 0, 1, 695, '#ac766044');
    }
    for (let i = 0; i < 3; i++) {
      let y = 312 + 148 * i;
      poly([-90, y, 148, y, 126, y + 32, -90, y + 32], col);
      rect(-22, y, 166, 4, '#554752');
      rect(-30, y + 11, 169, 2, '#a67255');
    }
    for (let i = 0; i < 78; i++) {
      let x = r() * 148,
        y = 324 + r() * 350;
      rect(x, y, 1 + r() * 2, r() * 37, '#1319285e');
    }
    end();
  }
  rect(-200, 400, 2000, 400, vert(400, 777, '#65748a00', '#72879b88'));
}
function floorArt() {
  const r = seeded(345);
  rect(-200, 627, 2000, 92, vert(627, 716, '#2f3547', '#74646b', '#3e4558', '#272e42'));
  rect(-200, 627, 2000, 4, '#ffc077');
  rect(-200, 636, 2000, 4, '#222a3d');
  for (let i = 0; i < 190; i++) {
    let x = r() * 2000 - 200,
      y = r() * 79 + 630;
    rect(x, y, r() * 88, r() * 3, '#fccc8b26');
  }
  rect(-200, 629, 2000, 84, grad(118, 0, 1399, 0, '#14293d55', '#ffe6b282', '#1a203539'));
  for (let i = -11; i < 12; i++) {
    let x = 800 + i * 110,
      dx = i * 30;
    line(x, 628, x + dx, 713, '#202639bb', 3);
    line(x + 2, 628, x + dx + 2, 713, '#e6b4876b', 1.4);
  }
  for (let i of [644, 683, 688, 704]) {
    rect(-200, i, 2000, 2, '#141c31ad');
    rect(-200, i + 2, 2000, 1, '#ffdf9377');
  }
  for (let rad of [179, 211, 223, 397, 420, 538]) {
    oval(800, 666, rad, rad * 0.074, null, '#eac18c9e', 1.9);
  }
  for (let i = 0; i < 24; i++) {
    let x = i * 87 - 200,
      y = r() * 68 + 631,
      pts = [x, y];
    for (let j = 0; j < 5; j++) {
      x += r() * 30 - 10;
      y += r() * 5;
      pts.push(x, y);
    }
    poly(pts, null, '#272434bd', 1 + r() * 2);
  }
  rect(-200, 710, 2000, 32, vert(710, 742, '#101729', '#464054', '#1a2131'));
  rect(-200, 710, 2000, 2, '#f6bd7594');
  rect(-200, 733, 2000, 2, '#b77c55');
  rect(-200, 738, 2000, 3, '#131828');
  viaduct(-160, 751, 240, 385, 9, '#151c2c');
  for (let x = -220; x < 1820; x += 60) {
    rect(x, 711, 3, 23, '#111727');
    diamond(x + 30, 724, 6, '#1a1d2b', '#957253');
    line(x + 7, 724, x + 20, 724, '#896950');
    line(x + 39, 724, x + 54, 724, '#896950');
  }
  for (let x = -160; x < 1820; x += 240) {
    group(x, 747);
    ink('M-72 -6 H72 L37 33 L22 166 L0 210 L-22 166 L-37 33Z', '#242939', '#0e1522', 4);
    ink('M-48 2 H48 L17 31 L0 111 L-17 31Z', '#171c29', '#947258', 2);
    diamond(0, 29, 18, '#554338', '#cb9052', 2);
    diamond(0, 29, 9, '#efa35b');
    end();
    chain(x, 769, x + 240, 769, 70, 7, '#111728');
  }
  for (let i = 0; i < 235; i++) {
    let x = r() * 2000 - 200,
      y = 708 - r() ** 4 * 13;
    poly([x, y, x + 6, y - 3, x + 9 + r() * 15, y + 3, x + 5, y + 3], '#202333');
  }
  for (let side of [-1, 1]) {
    group(side === 1 ? 0 : 1600, 0, 0, side, 1);
    for (let i = 0; i < 120; i++) {
      let x = r() * 333 - 74,
        y = 634 + r() * 61,
        h = r() * min(72, (272 - x) * 0.38);
      if (h < 0) continue;
      poly(
        [x - 7, y, x - h * r() * 0.9, y - h * 0.63, x, y - h * 0.24, x + h * 0.52, y - h, x + 6, y],
        '#151c28'
      );
    }
    for (let i = 0; i < 43; i++) {
      let x = r() * 210 - 80,
        y = 618 + r() * 106,
        h = r() * (43 - x * 0.15);
      poly([x - h, y, x - h * 0.34, y - h, x + h * 0.64, y - h * 0.64, x + h, y], '#141b26');
      poly([x - h * 0.34, y - h, x + h * 0.56, y - h * 0.68, x + h * 0.35, y - h * 0.4], '#5b4c46');
    }
    end();
  }
}
function abyss() {
  rect(-200, -160, 2000, 1220, vert(-100, 990, '#080c22', '#12335a', '#1a769a', '#71cccd', '#b7eee1'));
  mist(75, true);
  glow(725, 638, 664, '#75d5e5af');
  let r = seeded(62);
  for (let i = 0; i < 280; i++) {
    let x = r() * 2000 - 200,
      y = r() * 891;
    if (i % 11 === 0) star(x, y, r() * 9, '#ccffffaa');
    else disc(x, y, r() * 1.8, '#bddeff95');
  }
  for (let i = 0; i < 41; i++) {
    let x = r() * 2090 - 100;
    poly(
      [x, -160, x + 16 + r() * 75, -160, x - 172, 961, x - 280, 976],
      vert(0, 880, '#89fff800', '#68fbed13', '#00a5fd02')
    );
  }
  for (let s of [-1, 1]) {
    group(s === 1 ? -175 : 1775, 0, 0, s, 1);
    fade(0.55);
    for (let i = 0; i < 12; i++) tower(i * 52, 191 + r() * 540, 48 + r() * 65, 902, '#102c51', '#76dded', r);
    viaduct(0, 500, 197, 575, 4, '#153551');
    end();
    end();
  }
  rect(-200, 546, 2000, 590, vert(546, 997, '#7eeaff00', '#94ede5aa'));
}
function sundown() {
  rect(-200, -160, 2000, 1220, radial(OX, OY, 910, '#46132e', '#ff8b47', '#9c2b37', '#431731', '#110f24'));
  const r = seeded(30);
  for (let i = 0; i < 840; i++) {
    group(OX, OY, r() * TAU);
    let y = 275 + r() * 451,
      k = 3 + r() ** 4 * 60;
    poly([0, y, -k, 1020, k * 2, 1050, 2, y], i % 5 ? '#18142a11' : '#ff965222');
    end();
  }
  glow(OX, OY, 580, '#ffc05ec2');
  disc(OX, OY, 286, '#fff8ac');
  disc(OX, OY, 279, vert(185, 762, '#0e0d23', '#301325', '#7c2830'));
  for (let i = 0; i < 200; i++) {
    group(OX, OY, r() * TAU);
    let rad = 276 + r() * 131;
    arc(0, 0, rad, 0, r() * 0.9, i % 3 ? '#ffb3506e' : '#ffe0708f', r() * 2);
    end();
  }
  for (let s of [-1, 1]) {
    group(s === 1 ? 0 : 1600, 0, 0, s, 1);
    for (let i = 0; i < 48; i++) {
      let x = r() * 478 - 119;
      group(x, r() * 284 + 520 + x * 0.43, r() * 0.48);
      tower(0, 0, 27 + r() * 73, 795, i < 25 ? '#40122da8' : '#170e25', '#ff723d', r);
      end();
    }
    chain(-140, 37, 449, -111, 284, 11, '#29132b');
    end();
  }
}
function prepareWorld() {
  scenery.push(
    landscape(heavens),
    landscape(city),
    landscape(shrine),
    landscape(floorArt),
    landscape(abyss),
    landscape(sundown)
  );
  scenery.push(
    bake(2010, 292, () => {
      c.translate(0, 11);
      viaduct(0, 0, 167, 184, 12, '#0a2946');
      rect(0, 85, 2010, 210, vert(85, 277, '#71c2d500', '#79cee05c', '#89e6fa00'));
      for (let i = 0; i < 13; i++) {
        let x = i * 167;
        poly([x - 17, 179, x, 234 + (i % 3) * 18, x + 17, 179], '#0a2946');
      }
    })
  );
  const r = seeded(47);
  for (let i = 0; i < 14; i++) {
    slabs.push(
      bake(212, 364, () => {
        let p = new Path2D();
        p.moveTo(20, 0);
        p.lineTo(192, 0);
        for (let j = 0; j < 11; j++) p.lineTo(192 + sin((i + 1) * 44 + j * 3) * 17, j * 36);
        for (let j = 10; j >= 0; j--) p.lineTo(20 + sin(i * 44 + j * 3) * 17, j * 36);
        c.clip(p);
        c.drawImage(scenery[3], i * 172 - 2, 771, 212, 364, 0, 0, 212, 364);
      })
    );
  }
  for (let i = 0; i < 36; i++) {
    let len = 24 + r() * 54;
    orbit.push(
      bake(98, 170, () => {
        poly([15, 6, 70, 6, 81, 25, 76, 38 + len, 44, 84 + len, 13, 55 + len, 9, 22], '#160f22', '#a75136', 2);
        poly([15, 6, 70, 6, 81, 25, 56, 37, 10, 25], '#8f3932');
        poly([15, 6, 70, 6, 73, 10, 9, 16], '#ffcd6e');
        line(44, 38, 44, 51 + len, '#793231', 2);
        diamond(44, 48, 8, '#ffc154', '#a44632', 2);
      })
    );
  }
}
