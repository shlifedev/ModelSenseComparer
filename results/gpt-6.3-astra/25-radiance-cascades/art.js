'use strict';
// Pixel art is painted at the same resolution as the distance field.
function bitmap() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c.getContext('2d', { willReadFrequently: false });
}
const rock = bitmap(),
  decor = bitmap(),
  fx = bitmap();
function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
let rand = randomStream(1),
  g = decor;
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
function rect(x, y, w, h, c) {
  g.fillStyle = c;
  g.fillRect(Math.floor(x), Math.floor(y), w, h);
}
function line(x, y, x2, y2, c) {
  x = Math.round(x);
  y = Math.round(y);
  x2 = Math.round(x2);
  y2 = Math.round(y2);
  const n = Math.max(Math.abs(x2 - x), Math.abs(y2 - y), 1);
  g.fillStyle = c;
  for (let i = 0; i <= n; i++)
    g.fillRect(Math.round(x + ((x2 - x) * i) / n), Math.round(y + ((y2 - y) * i) / n), 1, 1);
}
function disc(x, y, r, c, sy = 1) {
  for (let i = -Math.floor(r * sy); i <= r * sy; i++) {
    const t = Math.floor(Math.sqrt(Math.max(0, r * r - (i * i) / (sy * sy))));
    rect(x - t, y + i, 2 * t + 1, 1, c);
  }
}
function ring(x, y, r, c, sy = 1) {
  for (let i = 0; i < r * 7; i++) {
    const a = (i * Math.PI * 2) / (r * 7);
    rect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * sy), 1, 1, c);
  }
}
function diamond(x, y, r, c, fill = false) {
  for (let i = -r; i <= r; i++) {
    const k = r - Math.abs(i);
    if (fill) rect(x - k, y + i, 1 + k * 2, 1, c);
    else {
      rect(x - k, y + i, 1, 1, c);
      rect(x + k, y + i, 1, 1, c);
    }
  }
}
function star(x, y, r, c) {
  rect(x - r, y, 1 + r * 2, 1, c);
  rect(x, y - r, 1, 1 + r * 2, c);
}
function gray(v) {
  return 'rgb(' + v + ',' + (v - 2) + ',' + (v + 5) + ')';
}
function halo(x, y, r, c, alpha) {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, c);
  s.addColorStop(0.36, c + '7c');
  s.addColorStop(1, c + '00');
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = alpha;
  rect(x - r, y - r, r * 2, r * 2, s);
  g.restore();
}
function tile(x, y, w, h, v, wall = false) {
  const cut = ri(1, 3);
  rect(x + 1, y, w - 2, h - 1, gray(v - 15));
  rect(x, y + 1, w - 1, h - 3, gray(v - 15));
  rect(x + 1, y + 1, w - 2, h - 3, gray(v));
  rect(x + cut, y, w - cut - 2, 1, gray(v + (wall ? 31 : 14)));
  rect(x, y + cut, 1, h - cut - 3, gray(v + 9));
  rect(x + 1, y + h - 2, w - 3, 1, gray(v - 21));
  if (wall) {
    rect(x + 2, y + 1, w - 4, 1, gray(v + 13));
    rect(x + w - 2, y + 3, 1, h - 5, gray(v - 12));
  }
  for (let i = 0; i < w * h * 0.031; i++) {
    rect(ri(x + 1, x + w - 3), ri(y + 1, y + h - 3), ri(1, 3), 1, gray(v + ri(-16, 10)));
  }
  if (rand() < 0.18) {
    let xx = ri(x + 3, x + w - 4);
    for (let i = 0; i < ri(2, h - 2); i++) {
      xx += ri(-1, 1);
      rect(xx, y + i, 1, 1, gray(v - 33));
      rect(xx + 1, y + i, 1, 1, gray(v + 12));
    }
  }
}
function stoneWall(x, y, w, h, cell = 18) {
  rect(x, y, w, h, '#292735');
  const rows = Math.max(1, Math.round(h / 11));
  for (let j = 0; j < rows; j++) {
    let dx = 0;
    while (dx < w) {
      let a = j % 2 && dx === 0 ? Math.floor(cell * 0.54) : ri(cell - 3, cell + 3);
      if (w - dx - a < 8) a = w - dx;
      const top = Math.round((j * h) / rows);
      tile(x + dx, y + top, a, Math.round(((j + 1) * h) / rows) - top, ri(78, 123), true);
      dx += a;
    }
  }
}
function slab(x, y, w, h, level = 118) {
  rect(x, y, w, h, '#282637');
  rect(x + 1, y + 1, w - 2, h - 2, gray(level - 28));
  rect(x + 1, y + 1, w - 2, h - 4, gray(level));
  rect(x + 2, y + 1, w - 4, 1, gray(level + 50));
  rect(x + 1, y + 2, 1, h - 5, gray(level + 25));
  rect(x + w - 2, y + 2, 1, h - 5, gray(level - 11));
  for (let i = 0; i < (w * h) / 26; i++)
    rect(ri(x + 2, x + w - 4), ri(y + 2, y + h - 4), ri(1, 2), 1, gray(level + ri(-20, 16)));
}
function chain(x, y, n) {
  for (let i = 0; i < n; i++) {
    rect(x - 1, y + 4 * i, 3, 5, '#272435');
    rect(x - 1, y + 4 * i, 1, 3, '#878196');
    rect(x + 1, y + 4 * i + 1, 1, 3, '#514e5e');
    rect(x, y + 4 * i + 3, 1, 2, '#aba2a3');
  }
}
function flag(x, y, n) {
  const velvet = ['#99324e', '#455bb0', '#ba572d', '#308f80', '#864f9d'][n];
  rect(x - 10, y + 1, 21, 28, '#1c142978');
  rect(x - 9, y, 19, 24, '#462137');
  for (let i = -8; i <= 8; i++) {
    const h = 29 - Math.floor(Math.abs(i) * 0.72) - ri(0, 2);
    rect(x + i, y, 1, h, velvet);
    if (i === 6 || i === -6) rect(x + i, y + 2, 1, h - 4, '#cd854d');
    if (i % 4 === 0) rect(x + i, y + 2, 1, h - 2, '#2e132d48');
  }
  diamond(x, y + 13, 5, '#f59a58');
  diamond(x, y + 13, 2, '#f5aa66', true);
  rect(x, y + 4, 1, 18, '#f5aa66');
  rect(x - 11, y, 23, 2, '#382838');
  rect(x - 10, y, 21, 1, '#dc9762');
  rect(x - 11, y - 1, 2, 3, '#d3a267');
  rect(x + 10, y - 1, 2, 3, '#d3a267');
}
function vines(x, y, n) {
  for (let i = 0; i < n; i++) {
    let a = x + ri(-6, 6);
    const end = y + ri(4, 23);
    for (let b = y; b <= end; b++) {
      if (rand() < 0.33) a += ri(-1, 1);
      rect(a, b, 1, 1, '#434747');
      if (rand() < 0.4) rect(a + ri(-1, 0), b, 2, 2, ['#455848', '#566357', '#75805a', '#808e63'][ri(0, 3)]);
    }
  }
}
function grass(x, y) {
  for (let k = 0; k < 8; k++) {
    const a = x + ri(-5, 5);
    line(a, y, a + ri(-3, 3), y - ri(2, 6), ['#595f53', '#829067', '#454a4c', '#989667'][ri(0, 3)]);
  }
}
function rubble(x, y, r = 8) {
  for (let i = 0; i < ri(4, 10); i++) {
    const a = x + ri(-r, r),
      b = y + ri(-5, 5),
      w = ri(1, 4);
    rect(a, b, w + 1, 2, '#2f2b38');
    rect(a, b - 1, w, 2, gray(ri(80, 133)));
    rect(a, b - 1, w, 1, gray(ri(120, 180)));
  }
}
function floorEmblem(x, y) {
  const dk = '#413e51',
    hi = '#898296',
    hot = '#ac8d65';
  disc(x, y + 1, 53, dk, 0.83);
  disc(x, y, 51, '#716c79', 0.83);
  disc(x, y, 49, dk, 0.83);
  disc(x, y, 47, '#625f70', 0.83);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16,
      dx = Math.cos(a),
      dy = Math.sin(a) * 0.83;
    line(x + dx * 48, y + dy * 48, x + dx * 52, y + dy * 52, dk);
    if (i % 4 === 0) {
      diamond(Math.round(x + dx * 44), Math.round(y + dy * 44), 4, hot);
      diamond(Math.round(x + dx * 44), Math.round(y + dy * 44), 2, dk, true);
    } else {
      line(x + dx * 42, y + dy * 42, x + dx * 46, y + dy * 46, hi);
    }
  }
  ring(x, y, 40, dk, 0.83);
  ring(x, y, 38, hi, 0.83);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    for (const s of [-1, 1]) {
      const b = a + (s * Math.PI) / 8;
      const outer = i % 2 ? 29 : 39;
      line(
        x + Math.cos(a) * outer,
        y + Math.sin(a) * outer * 0.83,
        x + Math.cos(b) * 15,
        y + Math.sin(b) * 12,
        hot
      );
      line(
        x + Math.cos(a) * (outer - 3),
        y + Math.sin(a) * (outer - 3) * 0.83,
        x + Math.cos(b) * 14,
        y + Math.sin(b) * 11,
        dk
      );
    }
  }
  disc(x, y, 15, dk, 0.83);
  ring(x, y, 13, hi, 0.83);
  diamond(x, y, 10, hot);
  diamond(x, y, 7, dk);
  diamond(x, y, 3, hot, true);
  for (let i = 0; i < 1600; i++) {
    const a = ri(-53, 53),
      b = ri(-45, 45);
    if (a * a + 1.45 * b * b < 2500)
      rect(x + a, y + b, ri(1, 2), 1, rand() < 0.5 ? '#18162429' : '#d5cce41b');
  }
}
function pillar(x, y, w, h, variant = 0) {
  const cx = x + Math.floor(w / 2);
  rect(x - 4, y - 9, w + 8, h + 14, '#17152460');
  rect(x - 1, y - 8, w + 2, h + 10, '#181824b0');
  slab(x - 2, y + h - 8, w + 4, 9, 112);
  stoneWall(x + 1, y - 11, w - 2, h + 3, 15);
  if (w <= 34 && variant === 0) {
    rect(x + 5, y - 10, w - 10, h + 1, '#312f40');
    rect(x + 6, y - 9, w - 12, h - 1, '#4c495c');
    for (const xx of [x + 2, x + w - 5]) {
      rect(xx, y - 9, 3, h, '#6c6973');
      rect(xx, y - 9, 1, h, '#9b9499');
    }
    diamond(cx, y + Math.floor(h / 2) - 4, 5, '#ac8757');
    diamond(cx, y + Math.floor(h / 2) - 4, 3, '#272336', true);
    rect(cx, y + Math.floor(h / 2) - 5, 1, 3, '#c4a576');
  }
  slab(x - 2, y - 16, w + 4, 9, 125);
  slab(x - 1, y - 24, w + 2, 13, 112);
  if (w <= 34 && variant === 0) {
    rect(x + 3, y - 21, w - 6, 6, '#474453');
    rect(x + 4, y - 20, w - 8, 4, '#646172');
    diamond(cx, y - 18, 3, '#bfa97c');
    rect(cx, y - 18, 1, 1, '#d1bc95');
  } else stoneWall(x + 1, y - 23, w - 2, 9);
  if (rand() < 0.8) vines(x + 3, y - 20, 3);
  rubble(x + w, y + h);
  if (rand() < 0.7) grass(x, y + h);
}
function arch(x, y, scale = 1) {
  // y is the threshold at the foot of the gate.
  const r = 17 * scale;
  rect(x - r - 5, y - 41, 2 * r + 10, 43, '#161525');
  for (let i = -r - 3; i <= r + 3; i++) {
    const d = Math.abs(i),
      q = Math.max(0, d - 5);
    const top = y - 55 + Math.floor(q * 0.95);
    rect(x + i, top, 1, y - top, '#171427');
    rect(x + i, top, 1, 5, '#938d96');
    rect(x + i, top + 5, 1, 2, '#494351');
    rect(x + i, top, 1, 1, '#c9b59c');
    if (i % 6 === 0) rect(x + i, top, 1, 6, '#433c4c');
  }
  for (const sign of [-1, 1]) {
    const a = x + sign * (r + 2) - 4;
    stoneWall(a, y - 36, 9, 35, 12);
    slab(a - 2, y - 41, 13, 8);
    slab(a - 2, y - 7, 13, 9);
  }
  for (let i = 0; i < 3; i++) slab(x - r + i * 2 - 4, y + i * 4, 2 * r + 9 - i * 4, 6, 112 - i * 8);
  diamond(x, y - 55, 6, '#3e3342', true);
  diamond(x, y - 55, 5, '#c4a067');
  diamond(x, y - 55, 2, '#d0a76d', true);
}
function gateLight(level) {
  g = rock;
  const next = level.seals.find((s) => !s.lit);
  if (next) disc(431, 124, 4, next.color);
  else rect(420, 112, 23, 36, '#b996ff');
}
function relic(x, y) {
  disc(x, y + 1, 7, '#252332a2', 0.39);
  disc(x, y - 3, 5, '#403642', 0.92);
  disc(x, y - 4, 4, '#cec0a5', 0.92);
  rect(x - 2, y - 1, 5, 3, '#aa9a86');
  for (const i of [-1, 1]) {
    rect(x + i * 2 - 1, y - 5, 2, 3, '#352d35');
    rect(x + i, y, 1, 2, '#605551');
  }
  rect(x - 1, y - 7, 3, 1, '#ffebc2');
  rect(x, y - 2, 1, 1, '#605551');
  line(x - 6, y + 3, x - 14, y + 6, '#b9ab91');
  rect(x - 15, y + 5, 2, 3, '#cab999');
  rect(x - 6, y + 2, 2, 3, '#cab999');
}
function jars(x, y) {
  for (let [dx, h] of [
    [0, 8],
    [9, 5],
  ]) {
    const a = x + dx,
      b = y + Math.floor(dx * 0.6);
    disc(a, b, 7, '#2b202c90', 0.42);
    disc(a, b - h, h, '#4e3038', 1.1);
    disc(a, b - h - 1, h - 1, '#a76246');
    rect(a - 4, b - 2 * h, 9, 3, '#593536');
    rect(a - 5, b - 2 * h - 2, 11, 3, '#bb835a');
    rect(a - 4, b - 2 * h - 2, 9, 1, '#432c39');
    rect(a - h + 1, b - h, 2 * h - 2, 2, '#e1a95b');
    rect(a - h + 2, b - h - 3, 2, 5, '#f7ae6d');
    rect(a + 2, b - h + 2, 3, 2, '#754035');
  }
}
function paintDungeon(level) {
  const { walls, lamps } = level;
  rand = randomStream(883 + level.index * 107);
  g = rock;
  g.clearRect(0, 0, W, H);
  for (const [x, y, w, h, c] of walls) rect(x, y, w, h, c || '#625978');
  for (const o of lamps) disc(o.x, o.y, o.r, o.color);
  gateLight(level);
  if (level.index === 0) {
    rect(224, 43, 33, 5, '#8875ff');
    for (let x = 223; x <= 255; x += 8) rect(x, 44, 3, 10, '#574960');
  }
  g = decor;
  rect(0, 0, W, H, '#383544');
  for (let y = 0; y < H; y += 16) {
    let x = y % 32 ? -11 : 0;
    while (x < W) {
      const w = ri(19, 30);
      tile(x, y, w, 16, ri(83, 111));
      x += w;
    }
  }
  for (let i = 0; i < 140; i++) {
    const x = ri(10, W - 10),
      y = ri(10, H - 10);
    for (let j = 0; j < 8; j++) rect(x + ri(-6, 6), y + ri(-3, 3), ri(1, 3), 1, gray(ri(55, 139)));
  }
  floorEmblem(240, 139);
  for (let i = 0; i < 32; i++) {
    const x = ri(28, W - 32),
      y = rand() < 0.5 ? ri(43, 66) : ri(214, 235);
    if (i % 3 === 0) grass(x, y);
    else rubble(x, y);
  }
  // Dark joints and dressed edges around the outer masonry.
  rect(0, 0, W, 53, '#1312204d');
  rect(0, 0, 37, H, '#13122044');
  rect(W - 37, 0, 37, H, '#13122044');
  stoneWall(0, 0, W, 45, 22);
  stoneWall(0, 0, 27, H);
  stoneWall(W - 27, 0, 27, H);
  for (const x of [0, 455]) {
    for (let y = 1; y < H; y += 22) slab(x, y, 24, 23, 84);
    for (let y = 0; y < H; y += 16) slab(x === 0 ? 18 : 452, y, 10, 17, 109);
  }
  for (let x = 0; x < W; x += 24) {
    slab(x, 0, 24, 14, 75);
    slab(x, 39, 24, 7, 104);
    if (rand() < 0.35) vines(x + 7, 10, 5);
  }
  for (const x of [31, 116, 177, 283, 344, 427]) {
    stoneWall(x, 0, 21, 46);
    slab(x - 2, 9, 25, 8);
    slab(x - 2, 38, 25, 10);
  }
  arch(240, 40, 1);
  for (let x = 228; x <= 253; x += 5) {
    rect(x, 0, 3, 40, '#393345');
    rect(x, 0, 1, 40, '#795b5f');
  }
  for (const y of [13, 33]) rect(227, y, 27, 3, '#484250');
  for (const x of [204, 276, 76, 397]) flag(x, 11, level.index);
  for (const x of [58, 105, 162, 310, 371, 419]) chain(x, -2, ri(4, 10));
  for (let i = 0; i < 18; i++) vines(ri(0, W), ri(-7, 2), ri(2, 6));
  for (let i = 0; i < 14; i++) grass(rand() < 0.5 ? ri(26, 34) : ri(444, 454), ri(60, 227));
  for (let i = 0; i < 6; i++) slab(27 + i * 4, 119 + i, 6, 44 - i * 2, 85 + i * 5);
  for (const box of walls.slice(4)) pillar(...box.slice(0, 4), box[3] > 31 ? 1 : 0);
  jars(40, 87);
  jars(399, 76);
  relic(95, 217);
  relic(370, 59);
  arch(431, 148);
  stoneWall(0, 231, W, 39);
  for (let x = 0; x < W; x += 22) {
    slab(x, 226, 22, 13, 108);
    slab(x, 239, 22, 9, 80);
  }
  for (const x of [16, 112, 181, 282, 351, 441]) {
    stoneWall(x, 225, 24, 45);
    slab(x - 2, 220, 28, 14, 98);
    slab(x - 3, 229, 30, 9, 114);
    if (rand() < 0.6) vines(x + 4, 231, 5);
  }
  for (let i = 0; i < 12; i++) vines(ri(0, W), 231, ri(2, 6));
  for (const o of lamps) {
    if (o.kind === 'crystal') {
      rubble(o.x, o.y + 5, 10);
      grass(o.x - 7, o.y + 5);
    } else {
      const { x, y } = o;
      rect(x - 3, y + 2, 7, 10, '#3c2431');
      rect(x - 1, y + 5, 3, 9, '#a06440');
      rect(x - 5, y + 3, 11, 4, '#49253b');
      rect(x - 5, y + 3, 11, 1, '#ffb44a');
      rect(x - 3, y + 7, 7, 1, '#dc8646');
    }
  }
  for (let i = 0; i < 18; i++) {
    rect(0, i, W, 1, 'rgba(6,5,14,' + (0.85 - i * 0.047) + ')');
    rect(0, H - 1 - i, W, 1, 'rgba(6,5,14,' + (0.88 - i * 0.047) + ')');
    rect(i, 0, 1, H, 'rgba(6,5,14,' + (0.75 - i * 0.041) + ')');
    rect(W - 1 - i, 0, 1, H, 'rgba(6,5,14,' + (0.75 - i * 0.041) + ')');
  }
}
const fireColors = ['#ff5732', '#30ff9d', '#508aff'];
const fireRGB = [
  [1, 0.118, 0.018],
  [0.012, 1, 0.135],
  [0.042, 0.205, 1],
];
function flame(x, y, c, t) {
  const a = ~~(Math.sin(t * 8 + x) * 1.6),
    b = ~~(Math.sin(t * 13 + y) * 1.5);
  halo(x, y, 18, c, 0.52);
  rect(x - 3, y - 2, 7, 5, c);
  rect(x - 2, y - 5, 5, 8, c);
  rect(x + a, y - 8 + b, 2, 6, c);
  rect(x - 4, y - 4 - b, 2, 5, c);
  rect(x + 3, y - 4 + a, 1, 6, c);
  rect(x - 2, y - 2, 5, 4, '#fff2ba');
  rect(x - 1, y - 4 + a, 3, 6, '#fff2ba');
  rect(x, y - 2, 1, 4, '#ffffff');
  rect(x - 1, y + 1, 3, 1, '#ffffff');
  for (let i = 0; i < 3; i++) {
    const j = (t * 9 + x * 1.7 + i * 4.7) % 14;
    rect(x + Math.sin(i * 2 + j * 0.4) * 4, y - 5 - j, 1, 1, j < 7 ? '#fff4ac' : c);
  }
}
function crystal(o, t) {
  const { x, y, color: c } = o;
  halo(x, y, 19, c, 0.35);
  for (const [dx, h, lean, w] of [
    [-6, 10, -4, 3],
    [6, 12, 4, 3],
    [1, 19, 1, 4],
    [-2, 7, -2, 3],
    [4, 6, 2, 2],
  ]) {
    for (let i = 0; i < h; i++) {
      const a = x + dx + Math.round(lean * (i / h)),
        b = y + 5 - i;
      const s = Math.min(w, h - i - 1, Math.floor(i * 0.5) + 1);
      rect(a - s, b, s * 2 + 1, 1, c);
      rect(a - s, b, s, 1, '#17104866');
      rect(a + 1, b, s, 1, '#d9ffff7a');
      if (i >= h - 4) rect(a + s, b, 1, 1, '#e2ffff');
    }
  }
  const q = Math.sin(x + t * 2.4);
  if (q > 0) star(x - 4, y - 5, Math.round(q * 2), '#eeffff');
}
const cloak = [
  '........ooooo........',
  '......oowwwwwoo......',
  '.....owwwwwwwwwwo....',
  '....owwwwwwwwwwwwo...',
  '...owwwwwwwwwwwwwwo..',
  '...owwwwwwwwwwssssso.',
  '..owwwwwwwssscccccco.',
  '..owwwwwsccooooooooco',
  '..owwwwscoooooooooooo',
  '..owwwscooooyyooyyooo',
  '..oswwscooooyyooyyooo',
  '...oswwscooooooooooo.',
  '....osssscooooooooo..',
  '.....orrrrrrrrrrro...',
  '....orrrrrttttrro....',
  '....ossswwwwwwsso....',
  '...ossswwwwwwwwsso...',
  '...oswwwwwwwwwwsso...',
  '..oswwwsswwwwwwssso..',
  '..ossccsswwwwwsccso..',
  '.occccccsssssssccco..',
  '.oooooooccccccooooo..',
  '.....obbooooobbo.....',
  '.....oooo...oooo.....',
];
const palette = {
  o: '#160f21',
  w: '#fff2d8',
  s: '#c6b8cb',
  c: '#706685',
  y: '#ffdf73',
  r: '#b61c38',
  t: '#ff5a38',
  b: '#553342',
};
function hero(player, t) {
  const { x: xx, y: yy, face, on, channel, moving } = player;
  const x = Math.round(xx),
    y = Math.round(yy),
    bob = moving ? Math.round(Math.sin(t * 17)) : Math.round(0.6 * Math.sin(t * 3));
  disc(x, y + 1, 12, '#0c081ac4', 0.32);
  for (let i = 0; i < 14; i++) {
    const dy = Math.round(Math.sin(t * 6 + i * 0.4) * 1.5);
    rect(x - (5 + i) * face, y - 10 + dy, 2, i < 10 ? 4 : 3, '#8e192f');
    rect(x - (5 + i) * face, y - 10 + dy, 2, 1, '#ff633a');
  }
  for (let j = 0; j < cloak.length; j++) {
    const row = cloak[j];
    for (let i = 0; i < row.length; i++) {
      const col = palette[row[i]];
      if (col) rect(x + face * (i - 10), y - 23 + j + (j < 22 ? bob : 0), 1, 1, col);
    }
  }
  const a = x + face * 12;
  line(a, y - 9, a + face * 2, y - 3, '#1d1320');
  rect(a - 1, y - 15, 3, 12, '#5b3428');
  rect(a - 2, y - 12, 5, 2, '#efa04b');
  rect(a - 3, y - 8, 5, 4, '#301e2f');
  rect(a - 3, y - 8, 4, 3, '#f0be84');
  if (on) flame(a, y - 15, fireColors[channel], t);
}
function gate(level, t) {
  const x = 431,
    y = 148,
    open = level.unlocked;
  for (let i = -13; i <= 13; i++) {
    const top = y - 47 + Math.max(0, Math.abs(i) - 5);
    rect(x + i, top, 1, y - top, open ? '#443466' : '#171224');
    if (open) {
      rect(x + i, y - 37, 1, 37, '#b693ff');
      rect(x + i, y - 30, 1, 30, '#dfdbff');
    }
  }
  if (!open) {
    for (let i = -12; i <= 12; i += 4) {
      const top = y - 46 + Math.max(0, Math.abs(i) - 5);
      rect(x + i, top, 2, y - top, '#514052');
      rect(x + i, top, 1, y - top, '#957174');
    }
    for (const u of [y - 36, y - 13]) {
      rect(x - 13, u, 27, 4, '#39293a');
      rect(x - 13, u, 27, 1, '#825660');
      for (let a = -12; a <= 12; a += 6) rect(x + a, u + 1, 1, 1, '#f1b07a');
    }
    const seal = level.seals.find((s) => !s.lit),
      c = seal ? seal.color : '#78ffba';
    halo(x, y - 24, 19, c, 0.31);
    diamond(x, y - 24, 10, '#170f1d', true);
    diamond(x, y - 24, 9, '#aa7952');
    diamond(x, y - 24, 6, c);
    diamond(x, y - 24, 3, c, true);
    rect(x, y - 26, 1, 2, '#fff6d3');
  } else {
    halo(x, y - 16, 41, '#bb94ff', 0.76);
    for (let j = 0; j < 14; j++)
      rect(x + Math.sin(j * 65) * 14, y - ((t * 16 + j * 5.75) % 40), 1, 3, '#ffffff');
  }
}
function sealStone(s, t) {
  const x = s.x,
    y = s.y,
    c = s.lit ? '#7dffc6' : s.color;
  disc(x, y + 3, 17, '#0c0819a3', 0.67);
  disc(x, y + 1, 16, '#20192c', 0.65);
  disc(x, y - 1, 16, '#5c4655', 0.65);
  disc(x, y, 14, '#34263a', 0.65);
  ring(x, y, 15, '#b89574', 0.65);
  ring(x, y, 12, c, 0.65);
  for (const side of [-1, 1]) diamond(x + side * 15, y, 2, c, true);
  halo(x, y, 24, c, 0.3);
  diamond(x, y, 5, '#150e1e', true);
  diamond(x, y, 5, '#aa8a7b');
  const yy = y - 15 + Math.round(Math.sin(t * 2) * 1.5);
  diamond(x, yy, 8, '#281229', true);
  diamond(x, yy, 8, c);
  diamond(x, yy, 5, c, true);
  if (s.lit) {
    line(x - 3, yy, x - 1, yy + 2, '#142b26');
    line(x - 1, yy + 2, x + 3, yy - 3, '#142b26');
  } else {
    line(x - 3, yy, x, yy - 4, '#fff0eb');
    rect(x, yy - 3, 1, 4, '#ffddd9');
    if (s.channels.length === 2) {
      for (let i = 0; i < 2; i++) diamond(x + 5 * (i ? 1 : -1), yy - 12, 2, fireColors[s.channels[i]], true);
    }
    rect(x - 13, y + 13, 27, 5, '#160e20');
    rect(x - 12, y + 14, 25, 3, '#574052');
    rect(x - 12, y + 14, Math.round(25 * s.charge), 3, c);
    for (let j = 1; j < 5; j++) rect(x - 12 + j * 5, y + 14, 1, 3, '#20112473');
  }
}
function shadeEnemy(e, t) {
  const x = Math.round(e.x),
    y = Math.round(e.y),
    k = e.frozen ? '#66567d' : '#120e21';
  disc(x, y, 10, '#110e1f90', 0.37);
  disc(x, y - 8, 7, k, 1.14);
  for (let i = -7; i <= 7; i += 3) rect(x + i, y - 7, 2, 6 + Math.round(2 * Math.sin(t * 7 + i)), k);
  rect(x - 6, y - 18, 2, 7, k);
  rect(x + 5, y - 18, 2, 7, k);
  rect(x - 3, y - 1, 7, 3, '#292139');
  rect(x - 2, y - 2, 5, 5, '#292139');
  rect(x - 4, y - 11, 3, 2, e.frozen ? '#90fff9' : '#ff2961');
  rect(x + 2, y - 11, 3, 2, e.frozen ? '#90fff9' : '#ff2961');
  if (e.frozen) star(x + 6, y - 14, 2, '#fffaff');
}
function paintActors(level, player, t) {
  g = fx;
  g.clearRect(0, 0, W, H);
  for (const o of level.lamps) {
    if (o.kind === 'crystal') crystal(o, t);
    else {
      halo(o.x, o.y - 6, 34, o.color, 0.18);
      flame(o.x, o.y, o.color, t);
    }
  }
  if (level.index === 0) {
    halo(240, 33, 50, '#7865ff', 0.46);
    for (let x = 225; x < 256; x += 8) {
      rect(x, 12, 5, 30, '#5344a3a0');
      rect(x, 24, 5, 18, '#866cff90');
      rect(x, 36, 5, 6, '#c1a2ffe0');
    }
    rect(223, 41, 35, 2, '#c9bbff');
    rect(225, 45, 31, 1, '#ac99ff');
    for (let j = 0; j < 12; j++) rect(225 + ((j * 13) % 32), 51 - ((j * 17 + t * 7) % 47), 1, 2, '#ebeaff');
  }
  gate(level, t);
  for (const s of level.seals) sealStone(s, t);
  for (const e of level.enemies) shadeEnemy(e, t);
  for (let i = 0; i < 75; i++) {
    const a = (i * 37.14 + Math.sin(i + t * 0.4) * 8 + W) % W,
      b = (H * 4 + i * 13.84 - (t % 180) * (1 + (i % 5))) % H;
    if (Math.sin(i * 5 + t) > 0.38) rect(a, b, 1, 1, i % 3 ? '#edc6fc77' : '#ffc45cbd');
  }
  hero(player, t);
}
