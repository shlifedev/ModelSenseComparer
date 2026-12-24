'use strict';
const canvas = document.getElementById('arena'),
  screenCtx = canvas.getContext('2d', { alpha: false });
let c = screenCtx;
const W = 1600,
  H = 900,
  TAU = 2 * Math.PI,
  PI = Math.PI,
  { sin, cos, abs, min, max, floor, sqrt, hypot, atan2 } = Math;
const clamp = (x, l = 0, h = 1) => max(l, min(h, x)),
  mix = (a, b, k) => a + (b - a) * k;
const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  out = (x) => 1 - (1 - clamp(x)) ** 3;
const ang = (a) => atan2(sin(a), cos(a));
function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function group(x = 0, y = 0, a = 0, sx = 1, sy = sx) {
  c.save();
  c.translate(x, y);
  if (a) c.rotate(a);
  if (sx !== 1 || sy !== 1) c.scale(sx, sy);
}
function end() {
  c.restore();
}
function fade(a) {
  c.save();
  c.globalAlpha *= clamp(a);
}
function add() {
  c.save();
  c.globalCompositeOperation = 'lighter';
}
function rect(x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
function path(p, col, edge, w = 1) {
  if (col) {
    c.fillStyle = col;
    c.fill(p);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.stroke(p);
  }
}
const paths = new Map();
function ink(d, col, edge, w) {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  path(p, col, edge, w);
}
function poly(pts, col, edge, w) {
  const p = new Path2D();
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  if (col) p.closePath();
  path(p, col, edge, w);
}
const line = (x, y, a, b, color, w = 1) => poly([x, y, a, b], null, color, w);
function oval(x, y, rx, ry, col, edge, w = 1) {
  if (rx <= 0 || ry <= 0) return;
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, TAU);
  path(p, col, edge, w);
}
const disc = (x, y, r, col, edge, w) => oval(x, y, r, r, col, edge, w);
function arc(x, y, r, start, stop, col, w = 1) {
  const p = new Path2D();
  p.arc(x, y, r, start, stop);
  path(p, null, col, w);
}
function stops(g, cols) {
  cols.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(...s) : g.addColorStop(i / (cols.length - 1), s)));
  return g;
}
const grad = (x, y, u, v, ...cols) => stops(c.createLinearGradient(x, y, u, v), cols);
const vert = (top, bottom, ...cols) => grad(0, top, 0, bottom, ...cols);
const radial = (x, y, r, ...cols) => stops(c.createRadialGradient(x, y, 0, x, y, r), cols);
function glow(x, y, r, col) {
  disc(x, y, r, radial(x, y, r, col, col.slice(0, 7) + '00'));
}
function star(x, y, len, col, width = 0.135) {
  group(x, y, 0, len);
  poly([0, -1, width, -width, 0.68, 0, width, width, 0, 1, -width, width, -0.68, 0, -width, -width], col);
  end();
}
function diamond(x, y, r, col, edge, w = 1) {
  poly([x, y - r, x + r, y, x, y + r, x - r, y], col, edge, w);
}
function bake(w, h, draw, scale = 1) {
  const old = c,
    cv = document.createElement('canvas');
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  c = cv.getContext('2d');
  c.scale(scale, scale);
  draw();
  c = old;
  return cv;
}
const serif = 'Georgia, "Times New Roman", "AppleMyungjo", "Batang", serif';
const sans = '-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
function label(str, x, y, size, col = '#fff', align = 'center', weight = 500, font = sans, space = 0) {
  c.font = weight + ' ' + size + 'px ' + font;
  c.textAlign = align;
  c.textBaseline = 'middle';
  if ('letterSpacing' in c) c.letterSpacing = space + 'px';
  c.fillStyle = col;
  c.fillText(str, x, y);
}
