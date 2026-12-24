'use strict';
// Pixel atlas. All art is generated here at 32 pixels per tile.
const tile = 32,
  atlas = new Map();
const ink = '#0c1017',
  deep = '#19222d',
  steel = ['#364355', '#627487', '#9aafbd', '#d5e4e6'],
  gold = ['#995020', '#de801c', '#ffb62c', '#ffe781'],
  sky = ['#154a70', '#2577af', '#46ace1', '#9deafa'],
  teal = ['#166363', '#269888', '#3fdab4', '#baffda'],
  red = ['#862d25', '#c44626', '#fc6b31', '#ffaa52'];
const rockColors = [
  ['#27313c', '#37434f', '#515d68', '#6a7981'],
  ['#243f60', '#396495', '#689ed2', '#b0d8ed'],
  ['#6d362d', '#ad5336', '#e37b42', '#ffbc70'],
];
const px = (c, x, y, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
function pic(id, w, h, fn) {
  if (atlas.has(id)) return atlas.get(id);
  const p = document.createElement('canvas');
  p.width = w;
  p.height = h;
  let c = p.getContext('2d');
  c.imageSmoothingEnabled = false;
  fn(c);
  atlas.set(id, p);
  return p;
}
function line(c, x, y, a, b, s, t = 1) {
  const n = Math.max(Math.abs(a - x), Math.abs(b - y), 1);
  for (let i = 0; i <= n; i++) px(c, x + ((a - x) * i) / n, y + ((b - y) * i) / n, t, t, s);
}
function disc(c, x, y, r, s) {
  for (let i = -r; i <= r; i++) {
    let u = Math.round(Math.sqrt(r * r - i * i));
    px(c, x - u, y + i, u * 2 + 1, 1, s);
  }
}
function poly(c, points, s) {
  let min = 999,
    max = -999;
  for (let p of points) {
    min = Math.min(p[1], min);
    max = Math.max(p[1], max);
  }
  for (let y = min; y <= max; y++) {
    let a = [];
    for (let i = 0; i < points.length; i++) {
      let [x1, y1] = points[i],
        [x2, y2] = points[(i + 1) % points.length];
      if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) a.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
    a.sort((a, b) => a - b);
    for (let i = 1; i < a.length; i += 2)
      px(c, Math.round(a[i - 1]), y, Math.round(a[i]) - Math.round(a[i - 1]) + 1, 1, s);
  }
}
function box(c, x, y, w, h, p = steel, z = 3) {
  px(c, x - 1, y, w + 2, h + z, ink);
  px(c, x, y - 1, w, h + z + 2, ink);
  px(c, x, y, w, h + z, p[0]);
  px(c, x, y, w, h, p[1]);
  px(c, x, y, w - 1, h - 1, p[2]);
  px(c, x, y, w - 1, 1, p[3]);
  px(c, x, y, 1, h - 1, p[3]);
}
function rivet(c, x, y) {
  px(c, x, y, 2, 2, ink);
  px(c, x, y, 1, 1, '#a7becb');
}
function vent(c, x, y, w, n) {
  px(c, x - 1, y - 1, w + 2, n * 3 + 1, steel[0]);
  for (let i = 0; i < n; i++) {
    px(c, x, y + i * 3, w, 2, ink);
    px(c, x, y + 2 + i * 3, w, 1, steel[1]);
  }
}
function stripe(c, x, y, w) {
  px(c, x, y, w, 4, deep);
  for (let i = 0; i < w - 5; i += 6)
    for (let h = 0; h < 4; h++) px(c, x + i + 3 - h, y + h, 3, 1, h === 0 ? gold[3] : gold[2]);
}
function gear(c, x, y, r, ang, p = steel) {
  const n = r >= 9 ? 8 : 6;
  for (let i = 0; i < n; i++) {
    let a = ang + (Math.PI * 2 * i) / n;
    const u = Math.cos(a) * r,
      v = Math.sin(a) * r;
    line(c, x + 0.65 * u - 2, y + 0.65 * v - 2, x + u - 2, y + v - 2, ink, 5);
    line(c, x + 0.65 * u - 1, y + 0.65 * v - 1, x + u - 1, y + v - 1, p[2], 3);
  }
  disc(c, x, y, r - 1, ink);
  disc(c, x, y, r - 2, p[1]);
  disc(c, x, y - 1, r - 3, p[3]);
  disc(c, x, y, r - 4, p[2]);
  disc(c, x, y, Math.max(1, Math.floor(r * 0.38)), deep);
}
function pebble(c, x, y, r, p) {
  const a = Math.ceil(r * 0.7);
  poly(
    c,
    [
      [x - r, y],
      [x - a, y - a],
      [x + 1, y - r],
      [x + r, y - 1],
      [x + r - 1, y + a],
      [x - 2, y + a + 1],
    ],
    ink,
  );
  poly(
    c,
    [
      [x - r + 1, y],
      [x - a, y - a + 1],
      [x + 1, y - r + 1],
      [x + r - 1, y - 1],
      [x + r - 2, y + a - 1],
      [x - 1, y + a],
    ],
    p[0],
  );
  poly(
    c,
    [
      [x - r + 1, y],
      [x - a, y - a],
      [x + 1, y - r + 1],
      [x + a, y - 2],
      [x + 1, y + 1],
      [x - 2, y + a - 1],
    ],
    p[1],
  );
  poly(
    c,
    [
      [x - r + 1, y],
      [x - a, y - a],
      [x + 1, y - r + 1],
      [x + a, y - 2],
      [x - 1, y + 1],
    ],
    p[2],
  );
  line(c, x - a, y - a, x + 1, y - r + 1, p[3]);
  px(c, x - a, y - a + 1, 2, 1, p[3]);
}
function item(i) {
  return pic('i' + i, 16, 16, (c) => {
    if (i === 1 || i === 2) {
      pebble(c, 7, 8, 7, rockColors[i]);
      pebble(c, 11, 11, 4, rockColors[i]);
      px(c, 5, 4, 2, 2, '#fffae0');
    } else if (i === 3 || i === 4) {
      const p =
        i === 3 ? ['#435976', '#758fac', '#b4cdeb', '#f1ffff'] : ['#8b3824', '#cf6034', '#ff9053', '#ffe5a7'];
      for (let y of [6, 3]) {
        poly(
          c,
          [
            [0, y + 5],
            [5, y - 1],
            [15, y - 1],
            [15, y + 3],
            [10, y + 8],
            [0, y + 8],
          ],
          ink,
        );
        poly(
          c,
          [
            [1, y + 5],
            [6, y],
            [14, y],
            [14, y + 2],
            [10, y + 7],
            [1, y + 7],
          ],
          p[0],
        );
        px(c, 1, y + 5, 9, 2, p[1]);
        poly(
          c,
          [
            [1, y + 5],
            [6, y],
            [14, y],
            [9, y + 5],
          ],
          p[2],
        );
        line(c, 1, y + 5, 9, y + 5, p[3]);
        line(c, 6, y, 14, y, p[3]);
        line(c, 2, y + 4, 5, y + 1, p[3]);
      }
    } else if (i === 5) gear(c, 8, 8, 6, 0, ['#4a5366', '#758399', '#bac5d0', '#f9fffe']);
    else if (i === 6) {
      box(c, 2, 2, 12, 11, teal, 1);
      for (let y of [4, 7, 10]) px(c, 1, y, 14, 1, '#ffe178');
      box(c, 5, 5, 6, 5, [ink, deep, steel[0], steel[1]], 1);
      px(c, 10, 3, 2, 2, '#efffaa');
    } else if (i === 7) {
      box(c, 2, 5, 12, 6, steel, 2);
      box(c, 3, 3, 5, 9, red);
      vent(c, 9, 5, 5, 2);
      px(c, 1, 7, 2, 4, gold[2]);
    } else if (i === 8) {
      box(c, 2, 2, 12, 10, steel);
      stripe(c, 2, 7, 12);
      px(c, 6, 2, 3, 5, red[1]);
    }
  });
}
function base(c, p) {
  px(c, 4, 5, 58, 58, ink);
  px(c, 2, 8, 62, 51, ink);
  px(c, 6, 3, 53, 60, ink);
  box(c, 4, 5, 56, 51, [deep, steel[0], steel[1], steel[2]], 5);
  px(c, 6, 7, 52, 47, deep);
  px(c, 9, 9, 46, 43, steel[0]);
  for (let x of [3, 53])
    for (let y of [5, 47]) {
      box(c, x, y, 8, 8, p, 4);
      rivet(c, x + 3, y + 3);
    }
  for (let x of [15, 42]) px(c, x, 56, 7, 4, ink);
  stripe(c, 20, 54, 24);
}
function fan(c, x, y, r, f) {
  disc(c, x, y + 1, r + 2, ink);
  disc(c, x, y, r + 1, steel[2]);
  disc(c, x, y, r, steel[0]);
  disc(c, x, y, r - 1, ink);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (i / 3 + f / 24);
    let pts = [
      [2, 0],
      [r - 3, -3],
      [r - 2, 1],
      [4, 3],
    ].map(([u, v]) => [
      Math.round(x + u * Math.cos(a) - v * Math.sin(a)),
      Math.round(y + u * Math.sin(a) + v * Math.cos(a)),
    ]);
    poly(c, pts, steel[1]);
    line(c, ...pts[0], ...pts[1], steel[2]);
  }
  disc(c, x, y, 3, ink);
  disc(c, x, y - 1, 2, steel[2]);
  px(c, x - 1, y - 2, 2, 1, steel[3]);
}
function pipe(c, x, y, w, h, p = steel) {
  px(c, x - 1, y - 1, w + 2, h + 2, ink);
  for (let i = 0; i < w; i++)
    px(c, x + i, y, 1, h, p[i === 0 || i === w - 1 ? 0 : i === 1 ? 2 : i < w * 0.5 ? 3 : i < w * 0.7 ? 2 : 1]);
}
function led(c, x, y, s = '#68fac0') {
  px(c, x - 1, y - 1, 7, 4, ink);
  px(c, x, y, 5, 2, s);
  px(c, x, y, 3, 1, '#e6fff6');
}
function machine(t, f = 0) {
  return pic('m' + t + f, 64, 64, (c) => {
    const p = { miner: gold, furnace: red, assembler: sky, gen: teal, lab: teal, rocket: red }[t] || steel;
    base(c, p);
    if (t === 'miner') {
      for (let x of [10, 46]) {
        box(c, x, 8, 8, 40, gold, 4);
        px(c, x + 2, 15, 4, 28, deep);
        pipe(c, x + 2, 17, 4, 21);
        box(c, x - 1, 34, 10, 10, gold);
        for (let i = 0; i < 3; i++) px(c, x + 1, 36 + 2 * i, 6, 1, deep);
      }
      disc(c, 32, 32, 16, ink);
      for (let i = 0; i < 8; i++) {
        let a = i * 0.7854 + f * 0.19635;
        let x = 31 + Math.cos(a) * 13,
          y = 31 + Math.sin(a) * 13;
        box(c, Math.round(x) - 2, Math.round(y) - 2, 6, 5, steel, 2);
      }
      box(c, 14, 10, 36, 7, gold);
      stripe(c, 20, 12, 24);
      disc(c, 32, 31, 14, ink);
      disc(c, 32, 30, 13, gold[0]);
      disc(c, 32, 28, 12, gold[2]);
      disc(c, 32, 28, 10, deep);
      fan(c, 32, 28, 8, f);
      disc(c, 32, 28, 4, ink);
      disc(c, 32, 27, 3, gold[2]);
      px(c, 30, 25, 3, 1, gold[3]);
      box(c, 12, 45, 40, 6, gold, 2);
      vent(c, 23, 46, 18, 2);
      led(c, 15, 47);
    } else if (t === 'furnace') {
      for (let x of [9, 44]) {
        pipe(c, x + 2, 4, 9, 35);
        box(c, x + 1, 12, 11, 5, red, 1);
        box(c, x, 4, 13, 5, steel, 1);
        px(c, x + 2, 5, 9, 3, ink);
        box(c, x - 1, 24, 14, 19, [deep, steel[0], steel[1], steel[2]]);
        vent(c, x + 2, 28, 8, 4);
      }
      box(c, 17, 17, 30, 33, [deep, steel[0], steel[1], steel[2]], 3);
      disc(c, 32, 26, 15, ink);
      disc(c, 32, 25, 14, steel[1]);
      disc(c, 32, 24, 13, steel[2]);
      disc(c, 32, 24, 11, deep);
      disc(c, 32, 25, 10, '#8c2c14');
      disc(c, 32, 26, 9, '#ff5a12');
      disc(c, 32, 27, 7, '#ff9d16');
      for (let i = 0; i < 9; i++) {
        let a = i * 2.4 + f * 0.56;
        px(c, 31 + Math.cos(a) * i, 26 + Math.sin(a) * i, 2, 2, i % 2 ? '#fffac2' : '#ffd932');
      }
      disc(c, 32, 27, 4, '#ffe46b');
      disc(c, 32, 27, 2, '#ffffcc');
      for (let x of [10, 48]) {
        pipe(c, x, 39, 6, 12);
        box(c, x - 1, 42, 8, 4, red, 1);
      }
      box(c, 19, 39, 26, 12, red, 1);
      px(c, 21, 41, 22, 9, ink);
      for (let i = 0; i < 5; i++) {
        let h = 3 + ((f + i * 3) % 5);
        px(c, 22 + i * 4, 42, 3, 7, '#ff5200');
        px(c, 22 + i * 4, 49 - h, 3, h, '#ffdf45');
      }
    } else if (t === 'assembler') {
      box(c, 10, 9, 44, 39, sky, 5);
      box(c, 14, 13, 36, 31, [ink, deep, steel[0], steel[1]], 3);
      for (let x of [7, 50]) {
        box(c, x, 17, 7, 24, sky, 3);
        pipe(c, x + 1, 19, 5, 13);
        px(c, x + 1, 35, 5, 3, sky[0]);
      }
      gear(c, 27, 31, 11, (f * Math.PI) / 16);
      gear(c, 40, 21, 7, (-f * Math.PI) / 16, gold);
      box(c, 11, 43, 42, 8, sky, 2);
      vent(c, 24, 44, 16, 2);
      led(c, 14, 46);
      px(c, 45, 45, 4, 3, sky[3]);
      for (let x of [14, 47]) rivet(c, x, 10);
    } else if (t === 'gen') {
      box(c, 10, 9, 44, 41, [deep, steel[0], steel[1], steel[2]], 4);
      for (let x of [8, 47]) {
        pipe(c, x, 10, 9, 34, teal);
        for (let y of [11, 24, 38]) box(c, x - 1, y, 11, 4, steel, 1);
      }
      fan(c, 32, 24, 13, f);
      box(c, 18, 39, 28, 11, teal, 2);
      px(c, 20, 41, 24, 7, deep);
      for (let i = 0; i < 6; i++) px(c, 21 + 4 * i, 42, 2, 5, i === f % 6 ? '#ecfff7' : '#50efbb');
      for (let x of [11, 46]) led(c, x, 47);
    } else if (t === 'lab') {
      box(c, 10, 25, 44, 23, sky);
      disc(c, 32, 27, 20, ink);
      disc(c, 32, 26, 18, teal[0]);
      disc(c, 32, 24, 16, teal[1]);
      disc(c, 32, 23, 14, teal[2]);
      disc(c, 34, 26, 12, sky[1]);
      disc(c, 32, 25, 6 + (f % 3), sky[2]);
      disc(c, 32, 24, 4, teal[3]);
      px(c, 22, 15, 4, 6, '#fff');
      px(c, 25, 13, 5, 3, '#fff');
      vent(c, 18, 45, 28, 2);
    } else if (t === 'rocket') {
      box(c, 10, 10, 9, 43, red);
      vent(c, 11, 12, 7, 12);
      if (f !== -1) rocketArt(c);
      led(c, 45, 10);
    }
  });
}
function rocketArt(c) {
  poly(
    c,
    [
      [20, 51],
      [22, 39],
      [26, 31],
      [29, 10],
      [34, 3],
      [40, 10],
      [43, 31],
      [48, 39],
      [50, 51],
    ],
    ink,
  );
  poly(
    c,
    [
      [21, 49],
      [26, 34],
      [43, 34],
      [49, 49],
    ],
    red[2],
  );
  pipe(c, 28, 15, 13, 31);
  poly(
    c,
    [
      [28, 16],
      [34, 4],
      [41, 16],
    ],
    red[1],
  );
  disc(c, 34, 23, 5, ink);
  disc(c, 34, 23, 3, sky[2]);
}
function cube(t, f = 0) {
  return pic('c' + t + f, 32, 32, (c) => {
    if (t === 'box') {
      box(c, 3, 7, 26, 16, ['#633922', '#8f572f', '#b8783b', '#f9ac4e'], 6);
      px(c, 3, 19, 26, 2, ink);
      for (let x of [6, 22]) {
        box(c, x, 7, 4, 14, steel, 6);
        rivet(c, x + 1, 23);
      }
      box(c, 13, 18, 6, 5, gold, 1);
      px(c, 15, 19, 2, 3, ink);
      for (let y of [10, 14]) px(c, 11, y, 10, 1, '#965126');
    } else if (t === 'pole') {
      box(c, 10, 21, 12, 7, steel, 2);
      pipe(c, 13, 4, 6, 21);
      box(c, 5, 8, 22, 4, steel, 2);
      for (let x of [5, 14, 23]) {
        pipe(c, x, 2, 4, 8, sky);
        px(c, x - 1, 3, 6, 2, sky[3]);
        px(c, x - 1, 6, 6, 2, sky[2]);
      }
      box(c, 12, 16, 8, 5, gold, 1);
      px(c, 15, 16, 2, 4, ink);
    } else if (t === 'arm') {
      disc(c, 16, 18, 10, ink);
      disc(c, 16, 17, 9, steel[0]);
      disc(c, 16, 15, 8, steel[1]);
      disc(c, 16, 15, 7, ink);
      disc(c, 16, 15, 6, gold[1]);
      disc(c, 16, 14, 5, gold[2]);
      rivet(c, 15, 13);
    }
  });
}
function armDraw(c, x, y, p, d = 0, held = 0) {
  const a = Math.PI * (1 - p),
    u = 16 + Math.cos(a) * 16,
    v = 14 - Math.sin(a) * 11;
  const elbow = 16 + Math.cos(a + 0.52) * 8,
    height = 9 - Math.sin(a) * 6;
  c.save();
  c.translate(x + 16, y + 16);
  c.rotate((d * Math.PI) / 2);
  c.translate(-16, -16);
  for (let [w, col] of [
    [7, ink],
    [5, gold[0]],
    [3, gold[2]],
    [1, gold[3]],
  ]) {
    let r = Math.floor(w / 2);
    line(c, 16 - r, 14 - r, elbow - r, height - r, col, w);
    line(c, elbow - r, height - r, u - r, v - r, col, w);
  }
  disc(c, elbow, height, 4, ink);
  disc(c, elbow, height, 3, gold[2]);
  disc(c, elbow, height, 1, deep);
  disc(c, u, v, 3, ink);
  disc(c, u, v, 2, steel[2]);
  for (let sign of [-1, 1]) line(c, u - 2, v - 1, u + sign * 5, v + 3, ink, 2);
  if (held) c.drawImage(item(held), Math.round(u) - 6, Math.round(v) - 3, 12, 12);
  c.restore();
}
function belt(d, h, f = 0) {
  return pic('b' + d + ',' + h + ',' + f, 32, 32, (c) => {
    c.translate(16, 16);
    c.rotate((d * Math.PI) / 2);
    c.translate(-16, -16);
    if (h === -1) {
      c.translate(0, 32);
      c.scale(1, -1);
    }
    const run = (u, v) => {
      if (!h) return [u, v];
      let a = (u * Math.PI) / 64;
      return [Math.round(31 - (31 - v) * Math.cos(a)), Math.round((31 - v) * Math.sin(a))];
    };
    for (let u = 0; u < 64; u++)
      for (let v = 0; v < 32; v++) {
        let [x, y] = run(u / 2, v);
        let edge = Math.min(v, 31 - v),
          j = (Math.floor(u / 2) - f + 32) % 8;
        let s =
          edge === 0
            ? ink
            : edge === 1
              ? '#8993a0'
              : edge === 2
                ? '#495463'
                : edge === 3
                  ? deep
                  : j === 0
                    ? '#242932'
                    : j === 1
                      ? '#59616a'
                      : '#414953';
        if (edge > 3 && edge < 14 && j > 1 && j < 7) s = '#363f49';
        if (edge === 1 && j === 4) s = '#252d36';
        if (edge > 12 && edge < 16) s = '#262e38';
        px(c, x, y, h ? 2 : 1, h ? 2 : 1, s);
      }
    for (let j = 0; j < 2; j++) {
      const u = j * 16 + 7,
        a = run(u - 2, 11),
        b = run(u + 3, 15),
        d = run(u - 2, 19);
      for (let shadow of [true, false]) {
        const off = shadow ? -1 : 0,
          w = shadow ? 4 : 2,
          col = shadow ? ink : gold[2];
        line(c, a[0] + off, a[1], b[0] + off, b[1], col, w);
        line(c, b[0] + off, b[1], d[0] + off, d[1], col, w);
      }
    }
  });
}
function special(t, d = 0, flip = false) {
  return pic(t + d + flip, 32, 32, (c) => {
    c.translate(16, 16);
    c.rotate((d * Math.PI) / 2);
    c.translate(-16, -16);
    if (t === 'split') {
      box(c, 2, 3, 26, 24, gold, 2);
      px(c, 5, 6, 20, 19, deep);
      line(c, 5, 13, 20, 13, gold[2], 3);
      line(c, 17, 9, 21, 13, gold[2], 3);
      line(c, 22, 14, 17, 18, gold[2], 2);
      line(c, 10, 14, 10, 24, gold[2], 3);
      line(c, 6, 19, 10, 23, gold[2], 2);
      line(c, 10, 23, 14, 19, gold[2], 2);
    } else {
      if (flip) {
        c.translate(32, 0);
        c.scale(-1, 1);
      }
      box(c, 12, 2, 17, 25, gold, 3);
      px(c, 11, 4, 6, 21, ink);
      stripe(c, 16, 4, 12);
      stripe(c, 16, 22, 12);
      vent(c, 19, 10, 8, 3);
    }
  });
}
function ground(x, y) {
  const n = Math.floor(hash(x + 23, y) * 16),
    o = 0,
    k = hash(x, y + 35);
  const rare = k < 0.028 ? 1 : k < 0.075 ? 2 : k < 0.128 ? 3 : k < 0.16 ? 4 : 0;
  return pic('land' + n + '-' + rare + '-' + o, 32, 32, (c) => {
    const rnd = (i) => hash(n * 234 + i, 31 + i);
    px(c, 0, 0, 32, 32, ['#222b35', '#242d37', '#232c36', '#252e38'][n % 4]);
    for (let i = 0; i < 64; i++) {
      let a = rnd(i);
      px(
        c,
        rnd(84 + i) * 32,
        rnd(i + 170) * 32,
        1 + 3 * a,
        1 + 2 * rnd(i + 42),
        a > 0.5 ? '#2a34406e' : '#171e271f',
      );
    }
    if (!o && rare === 1) {
      let x = 0,
        y = 20;
      for (let j = 1; j <= 8; j++) {
        let a = j * 4,
          b = y + Math.round((rnd(j) - 0.55) * 9);
        line(c, x, y, a, b, '#18202a');
        x = a;
        y = b;
        if (j === 4) line(c, x, y, x - 4, y + 6, '#18202a');
      }
    }
    if (rare === 2) {
      for (let j = 0; j < 4; j++)
        pebble(c, Math.floor(7 + rnd(j) * 18), 8 + j * 5, Math.round(2 + rnd(j + 4) * 4), rockColors[0]);
    } else if (rare === 3 || rare === 4) {
      for (let j = 0; j < 14; j++) {
        let x = 3 + Math.round(rnd(j) * 24),
          y = 9 + Math.round(rnd(j + 53) * 19),
          h = 2 + Math.floor(rnd(j + 23) * 6);
        px(c, x - 2, y, 5, 2, '#171f27');
        line(c, x, y, x - 2, y - h, rare === 3 ? '#47615a' : '#60563e', 2);
        line(c, x + 1, y, x + 3, y - 0.75 * h, rare === 3 ? '#39534a' : '#534736');
        px(c, x - 2, y - h, 2, 2, rare === 3 ? '#5a7760' : '#9d7f46');
      }
    }
    px(c, 0, 0, 32, 1, '#11192291');
    px(c, 0, 0, 1, 32, '#11192291');
  });
}
function iconFor(t) {
  return pic('tool' + t, 64, 64, (c) => {
    if (t === 'belt' || t === 'split' || t === 'tunnel') {
      c.drawImage(belt(0, 0), 2, 5, 60, 56);
      if (t !== 'belt') c.drawImage(special(t), 0, 0, 64, 64);
    } else if (TOOLS[t][1] === 1) {
      c.drawImage(cube(t), 0, 0, 64, 64);
      if (t === 'arm') {
        c.scale(1.9, 1.9);
        armDraw(c, 1, 2, 0.63);
      }
    } else c.drawImage(machine(t), 0, 0);
  });
}
function glow(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// Broken edges extend beyond a grid cell, keeping deposits continuous across tiles.
function orePatch(x, y, i) {
  const k = Math.floor(hash(x + 5, y - 12) * 32);
  return pic('ore' + k + '-' + i, 54, 54, (c) => {
    const rand = (j) => hash(k + 21, j * 3623);
    const p = rockColors[i];
    for (let j = 0; j < 70; j++) {
      let a = rand(j) * 6.283,
        r = rand(j + 80) * 24;
      let u = 27 + Math.cos(a) * r,
        v = 27 + Math.sin(a) * r;
      px(c, u - 2, v, 4, 3, '#121923');
      px(c, u - 1, v - 1, 3, 2, p[j % 3]);
    }
    for (let j = 0; j < 21; j++) {
      let u = 10 + Math.round(rand(j + 170) * 34),
        v = 9 + Math.floor(j * 1.8);
      let r = 3 + Math.floor(rand(j + 222) * 5);
      pebble(c, u, v, r, p);
      if (j % 3 === 0) px(c, u, v - r + 2, 2, 1, i === 1 ? '#d7f0ff' : '#ffdb9a');
    }
  });
}
