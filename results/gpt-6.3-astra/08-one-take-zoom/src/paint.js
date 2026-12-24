'use strict';
// Draw in the native units of each nested object. A stop doubles the visible width.
const TAU = Math.PI * 2,
  { sin, cos, sqrt, abs, floor, ceil, pow, exp, log2, min, max, round, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) {
  let t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function makeCanvas(w, h) {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  let a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  return a;
}
let c, W, H, t, z, anchorX, anchorY;
function bake(w, h, f) {
  const old = c,
    a = makeCanvas(w, h);
  c = a.getContext('2d');
  f();
  c = old;
  return a;
}
function local(stop, units = 1, x = 0, y = 0) {
  const s = (W * pow(2, stop - z)) / units;
  c.setTransform(s, 0, 0, s, anchorX - x * s, anchorY - y * s);
  return s;
}
function rect(x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
function oval(x, y, rx, ry, col, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  c.fillStyle = col;
  c.fill();
}
function dot(x, y, r, col) {
  oval(x, y, r, r, col);
}
function line(x, y, u, v, col, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function poly(p, col, stroke, w = 1) {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  }
}
function path(d, col, stroke, w = 1) {
  let p = new Path2D(d);
  if (col) {
    c.fillStyle = col;
    c.fill(p);
  }
  if (stroke) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
  return p;
}
function box(x, y, w, h, r, col, stroke, lw = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = col;
  c.fill();
  if (stroke) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function grad(g, colors) {
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function lin(x, y, u, v, ...colors) {
  return grad(c.createLinearGradient(x, y, u, v), colors);
}
function vert(y, h, ...colors) {
  return lin(0, y, 0, y + h, ...colors);
}
function radial(x, y, r, ...colors) {
  return grad(c.createRadialGradient(x, y, 0, x, y, r), colors);
}
function glow(x, y, r, col, amount = 1) {
  const a = c.globalAlpha;
  c.globalAlpha *= amount;
  rect(x - r, y - r, 2 * r, 2 * r, radial(x, y, r, col, col + '54', col + '12', col + '00'));
  c.globalAlpha = a;
}
function star(x, y, r, col, w = 0.72) {
  poly(
    [
      x,
      y - r,
      x + r * 0.16 * w,
      y - r * 0.16,
      x + r * w,
      y,
      x + r * 0.16 * w,
      y + r * 0.16,
      x,
      y + r,
      x - r * 0.16 * w,
      y + r * 0.16,
      x - r * w,
      y,
      x - r * 0.16 * w,
      y - r * 0.16,
    ],
    col,
  );
}
function label(str, x, y, size, col, align = 'left', font = 'monospace', weight = 'bold') {
  c.textAlign = align;
  c.font = weight + ' ' + size + 'px ' + font;
  c.fillStyle = col;
  c.fillText(str, x, y);
}
function speckle(w, h, amount, seed = 512) {
  const r = rng(seed),
    im = c.getImageData(0, 0, w, h),
    d = im.data;
  for (let j = 0; j < d.length; j += 4) {
    let v = (r() - 0.5) * amount;
    d[j] += v;
    d[j + 1] += v;
    d[j + 2] += v;
  }
  c.putImageData(im, 0, 0);
}
