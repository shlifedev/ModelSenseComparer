// 캐릭터를 그리는 붓. 같은 그림 코드로 두 가지를 만든다.
//  color  : 석채로 칠한 완성 그림
//  relief : 비석에 새길 요철 지도 (R 먹이 묻는 정도, G 인물 영역, B 새긴 선)
import { hash } from '../core/rng.js';

export const C = {
  ink: '#1d1a20', bone: '#f4ead8', skin: '#f3dcc4', pale: '#efe7dc', cinn: '#c63d2c', blood: '#8c2420',
  ochre: '#d8993c', straw: '#cfa65a', mala: '#3f8d72', jade: '#8fc4a8', azur: '#2f62a5', indigo: '#26355f',
  plum: '#6b3a5e', gold: '#e6b84f', pink: '#eb9d98', teal: '#2b7d8b', brown: '#6d4229', clay: '#8a5232',
  grey: '#8d8a8c', night: '#23222c', persim: '#e2702b', wood: '#a9743f',
};

const mix = (hex, to, k) => {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const f = (s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
};
const lum = (hex) => {
  const a = parseInt(hex.slice(1), 16);
  return (((a >> 16) & 255) * 0.3 + ((a >> 8) & 255) * 0.59 + (a & 255) * 0.11) / 255;
};

// 점 목록을 부드러운 곡선으로. 세 번째 값이 1이면 그 점은 꺾인다.
export function curve(pts, closed = true, k = 0.5) {
  const n = pts.length, P = new Path2D();
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  P.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const a = p1[2] ? 0 : k / 3 * 2, b = p2[2] ? 0 : k / 3 * 2;
    P.bezierCurveTo(
      p1[0] + ((p2[0] - p0[0]) * a) / 2, p1[1] + ((p2[1] - p0[1]) * a) / 2,
      p2[0] - ((p3[0] - p1[0]) * b) / 2, p2[1] - ((p3[1] - p1[1]) * b) / 2, p2[0], p2[1]);
  }
  if (closed) P.closePath();
  return P;
}
export const svg = (d) => new Path2D(d);
export const oval = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); return p; };

// Catmull-Rom 표본점
function sample(pts, step = 14) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < step; j++) {
      const t = j / step, t2 = t * t, t3 = t2 * t;
      const f = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1].slice(0, 2));
  return out;
}
// 폭이 변하는 띠. prof(0..1)가 폭 비율이다.
export function ribbon(pts, w, prof) {
  const s = sample(pts), L = [], R = [];
  s.forEach((p, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const h = (w * prof(i / (s.length - 1))) / 2;
    L.push([p[0] - dy * h, p[1] + dx * h]); R.push([p[0] + dy * h, p[1] - dx * h]);
  });
  const P = new Path2D();
  L.concat(R.reverse()).forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1])));
  P.closePath();
  return P;
}
export const TAPER = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.7);
export const TAIL = (t) => 1 - t * 0.92;
export const BAND = () => 1;

export class Pen {
  constructor(g, relief = false) { this.g = g; this.relief = relief; }

  at(x, y, rot, sx, fn, sy = Math.abs(sx)) {
    const g = this.g; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); fn(); g.restore();
  }
  // 면: 안쪽 가장자리에 물감이 고이고, 바깥선은 오른쪽 아래가 두껍다.
  fill(path, color, o = {}) {
    const g = this.g, lw = o.lw ?? 4.5;
    if (this.relief) {
      const r = Math.round(255 * (0.62 + 0.38 * (1 - lum(color))));
      g.fillStyle = `rgb(${r},255,0)`; g.fill(path);
      if (lw) { g.strokeStyle = 'rgb(0,255,255)'; g.lineWidth = lw * 1.15; g.lineJoin = 'round'; g.stroke(path); }
    } else {
      g.fillStyle = color; g.fill(path);
      g.save(); g.clip(path);
      if (o.shade) {
        const [x0, y0, x1, y1, a = 0.4] = o.shade;
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        const c = o.shadeColor ?? '40,16,40';
        gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(1, `rgba(${c},${a})`);
        g.fillStyle = gr; g.fill(path);
      }
      g.lineJoin = 'round';
      g.strokeStyle = mix(color, '#2a1030', 0.55);
      const pool = o.pool ?? 1;
      for (const [w, a] of [[34, 0.1], [20, 0.12], [10, 0.16]]) { g.globalAlpha = a * pool; g.lineWidth = w; g.stroke(path); }
      g.restore();
      if (lw) {
        g.strokeStyle = o.line ?? C.ink; g.lineJoin = 'round'; g.lineWidth = lw; g.stroke(path);
        g.save(); g.translate(lw * 0.28, lw * 0.34); g.lineWidth = lw * 0.6; g.stroke(path); g.restore();
      }
    }
    if (o.in) { g.save(); g.clip(path); o.in(); g.restore(); }
    return path;
  }
  // 붓선
  ink(pts, w = 5, color = C.ink, prof = TAPER) {
    const g = this.g; g.fillStyle = this.relief ? 'rgb(0,255,255)' : color; g.fill(ribbon(pts, this.relief ? w * 1.15 : w, prof));
  }
  // 외곽선 없는 무늬 점, 색면
  dot(path, color) {
    const g = this.g;
    if (this.relief) { const r = Math.round(255 * (0.55 + 0.45 * (1 - lum(color)))); g.fillStyle = `rgb(${r},255,0)`; }
    else g.fillStyle = color;
    g.fill(path);
  }
  line(path, w, color = C.ink) {
    const g = this.g; g.strokeStyle = this.relief ? 'rgb(0,255,255)' : color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(path);
  }
  band(pts, w, color, o = {}) { return this.fill(ribbon(pts, w, o.prof ?? BAND), color, o); }

  // 얼굴. 원점은 미간, 폭은 대략 100.
  face(x, y, s, rot, o = {}) {
    this.at(x, y, rot, s, () => {
      const skin = o.skin ?? C.skin;
      if (!o.noHead) this.fill(svg('M-49 -22 C-52 26 -34 62 0 74 C34 62 52 26 49 -22 C46 -74 -46 -74 -49 -22Z'), skin, { lw: 4, pool: 0.5 });
      const eye = (sx) => this.at(sx * 23, 9, 0, sx, () => {
        const m = o.eyes ?? 'half';
        if (m === 'closed') { this.ink([[-13, 0], [0, 6], [15, -1]], 5.5); this.ink([[11, 1], [17, 4]], 3); return; }
        const h = m === 'open' ? 8.5 : m === 'fierce' ? 6 : 5.5, tilt = m === 'fierce' ? -6 : -2;
        this.dot(svg(`M-14 2 Q0 ${-h * 1.5} 16 ${tilt} Q3 ${h} -14 2Z`), '#fffaf0');
        this.dot(oval(1, -0.5, h * 0.72, h * 0.86), o.iris ?? C.ink);
        if (!this.relief) this.dot(oval(3, -3, 1.9), '#fff');
        this.ink([[-16, 3], [0, -h * 0.95], [19, tilt - 2]], 5.8);
        if (o.lash) this.ink([[14, tilt], [23, tilt - 6]], 4);
      });
      eye(-1); eye(1);
      const b = o.brow ?? -14, bt = o.browTilt ?? -4;
      for (const k of [-1, 1]) this.ink([[k * 9, b + 3 - bt * 0.4], [k * 24, b - 3], [k * 39, b + bt + 5]], o.browW ?? 5);
      this.ink([[2, 8], [-3, 27], [4, 31]], 3);
      if (o.mouth === 'grin') { this.fill(svg('M-16 43 Q0 47 17 41 Q8 60 -4 57 Q-13 54 -16 43Z'), C.blood, { lw: 3 }); this.dot(svg('M-12 45 Q0 48 13 43 L11 48 Q0 51 -10 49Z'), '#fff'); }
      else if (o.mouth === 'o') this.fill(oval(1, 48, 6, 8), C.blood, { lw: 2.5 });
      else { this.dot(svg('M-9 47 Q-4 43 0 45.5 Q4 43 10 46 Q2 54 -9 47Z'), o.lip ?? C.cinn); this.ink([[-12, 46], [0, 48], [13, 45]], 2.6); }
      if (!this.relief && o.blush !== 0) for (const k of [-1, 1]) {
        const gr = this.g.createRadialGradient(k * 31, 29, 1, k * 31, 29, 17);
        gr.addColorStop(0, `rgba(220,80,60,${o.blush ?? 0.38})`); gr.addColorStop(1, 'rgba(220,80,60,0)');
        this.g.fillStyle = gr; this.g.fillRect(k * 31 - 18, 10, 36, 38);
      }
    });
  }
  // 단순한 손
  hand(x, y, s, rot, skin = C.skin) {
    this.at(x, y, rot, s, () => {
      this.fill(svg('M-14 -12 C2 -20 20 -16 30 -8 C36 -2 34 8 24 12 C10 20 -8 18 -15 11Z'), skin, { lw: 3.6, pool: 0.5 });
      this.ink([[14, -4], [30, -1]], 2.6); this.ink([[13, 5], [28, 6]], 2.6);
    });
  }
  // 털, 불꽃처럼 삐죽한 덩어리
  shag(cx, cy, rx, ry, n, depth, color, o = {}) {
    const P = new Path2D(), a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, an = a0 + ((a1 - a0) * (i + 0.5)) / n;
      const j = 1 + (hash(i * 3.3 + (o.seed ?? 0)) - 0.5) * 0.3;
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      if (!i) P.moveTo(x, y);
      if (i === n) break;
      const ex = cx + Math.cos(a0 + ((a1 - a0) * (i + 1)) / n) * rx, ey = cy + Math.sin(a0 + ((a1 - a0) * (i + 1)) / n) * ry;
      const tw = o.twist ?? 0.12;
      const tx = cx + Math.cos(an + tw) * (rx + depth * j), ty = cy + Math.sin(an + tw) * (ry + depth * j) + (o.droop ?? 0) * j;
      P.quadraticCurveTo(cx + Math.cos(a + tw * 0.3) * (rx + depth * 0.6), cy + Math.sin(a + tw * 0.3) * (ry + depth * 0.6), tx, ty);
      P.quadraticCurveTo(cx + Math.cos(an) * (rx + depth * 0.25), cy + Math.sin(an) * (ry + depth * 0.25), ex, ey);
    }
    P.closePath();
    return this.fill(P, color, o);
  }
  flame(x, y, s, col = [C.cinn, C.persim, C.gold]) {
    this.at(x, y, 0, s, () => {
      this.fill(svg('M-60 0 C-90 -50 -40 -70 -52 -120 C-20 -100 -18 -80 -14 -70 C-10 -110 20 -130 10 -180 C50 -150 52 -110 46 -84 C60 -90 64 -104 64 -114 C92 -70 84 -20 56 0Z'), col[0], { lw: 4 });
      this.dot(svg('M-40 -2 C-58 -36 -26 -52 -30 -80 C-8 -62 -8 -50 -4 -42 C2 -76 24 -88 20 -122 C44 -90 40 -66 34 -52 C46 -54 48 -60 50 -66 C62 -36 54 -12 40 -2Z'), col[1]);
      this.dot(svg('M-20 -2 C-30 -24 -10 -32 -8 -48 C6 -34 6 -26 8 -22 C16 -40 24 -46 22 -62 C38 -40 34 -14 22 -2Z'), col[2]);
    });
  }
}

// 층 하나를 캔버스에 굽는다.
export function bake(char, layer, scale, relief = false) {
  const [w, h] = char.size;
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  if (relief) { g.fillStyle = 'rgb(46,0,0)'; g.fillRect(0, 0, w, h); }
  if (char.origin) g.translate(char.origin[0], char.origin[1]);
  const layers = layer ? [layer] : char.layers;
  for (const l of layers) l.draw(new Pen(g, relief));
  if (!relief) { g.setTransform(scale, 0, 0, scale, 0, 0); grain(g, w, h); }
  return c;
}

let noiseTile = null;
function grain(g, w, h) {
  if (!noiseTile) {
    noiseTile = document.createElement('canvas'); noiseTile.width = noiseTile.height = 256;
    const n = noiseTile.getContext('2d'), im = n.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const x = i & 255, y = i >> 8;
      const f = hash(x * 0.37 + y * 57.3) * 0.6 + hash(((x >> 2) + (y >> 1) * 71) * 1.7) * 0.4;
      const v = f > 0.5 ? 255 : 0;
      im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = Math.abs(f - 0.5) * 60;
    }
    n.putImageData(im, 0, 0);
  }
  g.save(); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = g.createPattern(noiseTile, 'repeat'); g.fillRect(0, 0, w, h);
  g.restore();
}
