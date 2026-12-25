// 소품과 비석 요철 지도
import { C, Pen, curve, svg, oval, BAND, TAPER } from './kit.js';
import { tigerHead } from './five.js';
import { CHARS } from './index.js';

export const PAPER = [240, 392];

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function sprite(w, h, s, fn) { const [c, g] = canvas(Math.round(w * s), Math.round(h * s)); g.scale(s, s); fn(new Pen(g), g); return c; }

export function bellArt(p) {
  // 용뉴와 음통
  p.fill(svg('M262 96 C240 40 296 12 330 44 C360 20 372 66 344 84 L352 118 L250 118Z'), '#5d7f74', { lw: 6 });
  p.fill(svg('M286 44 L286 4 L308 4 L308 46Z'), '#5d7f74', { lw: 5 });
  p.ink([[272, 88], [292, 64], [320, 72], [336, 60]], 6);
  const body = svg('M168 122 C200 100 400 100 432 122 C470 230 496 400 494 640 C494 700 484 740 474 760 C400 786 200 786 126 760 C116 740 106 700 106 640 C104 400 130 230 168 122Z');
  p.fill(body, '#6f9a8b', { lw: 8, shade: [180, 200, 500, 700, 0.65], shadeColor: '5,25,45', in: () => {
    for (const [y, b] of [[142, 8], [184, 12], [690, 22], [740, 24]]) p.line(curve([[90, y - 6], [300, y + b], [510, y - 6]], false), 6);
    for (let i = 0; i < 9; i++) { p.line(oval(130 + i * 43, 164 + Math.sin((i / 8) * Math.PI) * 10, 13), 4.5); p.line(oval(112 + i * 47, 720 + Math.sin((i / 8) * Math.PI) * 18, 16), 5); }
    // 유곽과 아홉 꼭지
    for (const s of [-1, 1]) p.at(300, 0, 0, s, () => { p.line(svg('M46 212 L148 204 L164 352 L46 362Z'), 7); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) p.fill(oval(74 + c * (32 + r * 2), 240 + r * 44 - c * 3, 11), '#9fc4b2', { lw: 4 }); });
    // 비천 한 쌍
    for (const s of [-1, 1]) p.at(300, 0, 0, s, () => {
      p.fill(curve([[92, 470], [118, 440], [142, 470], [140, 520], [168, 566], [120, 580], [74, 560], [84, 510]]), '#8fb8a7', { lw: 5 });
      p.fill(oval(112, 424, 17, 20), '#8fb8a7', { lw: 5 });
      p.ink([[92, 474], [64, 456], [44, 470]], 9); p.ink([[70, 560], [40, 600], [90, 620], [160, 600], [176, 540], [160, 460], [130, 396], [90, 390]], 9);
    });
    // 당좌 연꽃
    for (let i = 0; i < 10; i++) p.at(300, 628, i * 0.628, 1, () => p.fill(svg('M0 -18 C-16 -32 -10 -50 0 -56 C10 -50 16 -32 0 -18Z'), '#a8cdb9', { lw: 4 }));
    p.fill(oval(300, 628, 19), '#a8cdb9', { lw: 5 });
    p.ink([[180, 210], [150, 380], [142, 640]], 15, '#b9dccb');
  } });
}

function flowerArt(p) {
  const cols = [C.cinn, C.gold, C.azur, C.bone, C.mala];
  for (const [n, r, s, k] of [[16, 226, 1.25, 0], [12, 158, 1.1, 1], [8, 92, 0.95, 2]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k * 0.2;
    p.at(300 + Math.cos(a) * r, 400 + Math.sin(a) * r, a + Math.PI / 2, s, () => { p.fill(svg('M0 58 C-46 26 -44 -34 0 -62 C44 -34 46 26 0 58Z'), cols[(i + k) % 5], { lw: 6 }); p.ink([[0, 48], [0, -30]], 5); p.ink([[-16, 14], [-14, -22]], 4); p.ink([[16, 14], [14, -22]], 4); });
  }
  p.fill(oval(300, 400, 44), C.gold, { lw: 7 }); for (let i = 0; i < 6; i++) p.dot(oval(300 + Math.cos(i * 1.047) * 22, 400 + Math.sin(i * 1.047) * 22, 6), C.cinn);
}

const EMBLEM = {
  seori: (p) => p.at(300, 380, 0, 1.75, () => tigerHead(p, false)),
  yeoul: (p) => bellArt(p),
  bari: (p) => flowerArt(p),
};

// 종이 크기와 같은 비율의 요철 지도. key: 캐릭터 id, 'e:'+5성 id, 'title', 'blank'
export function reliefCanvas(key) {
  const W = 480, H = 784, [c, g] = canvas(W, H);
  g.fillStyle = 'rgb(46,0,0)'; g.fillRect(0, 0, W, H);
  const p = new Pen(g, true);
  if (key === 'title') {
    g.font = '236px "Song Myung"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.fillStyle = 'rgb(0,190,255)';
    g.fillText('묵', W / 2, 258); g.fillText('비', W / 2, 512);
    return c;
  }
  if (key === 'blank') return c;
  // 테두리: 겹줄과 번개무늬
  g.strokeStyle = 'rgb(210,255,0)'; g.lineWidth = 26; g.strokeRect(35, 35, W - 70, H - 70);
  g.strokeStyle = 'rgb(0,255,255)'; g.lineWidth = 3.4; g.strokeRect(22, 22, W - 44, H - 44); g.strokeRect(48, 48, W - 96, H - 96);
  g.lineWidth = 3;
  const key_ = (x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.moveTo(-9, 6); g.lineTo(-9, -6); g.lineTo(8, -6); g.lineTo(8, 3); g.lineTo(-2, 3); g.lineTo(-2, -1); g.stroke(); g.restore(); };
  for (let x = 60; x < W - 40; x += 24) { key_(x, 35, 0); key_(x, H - 35, Math.PI); }
  for (let y = 62; y < H - 40; y += 24) { key_(35, y, -Math.PI / 2); key_(W - 35, y, Math.PI / 2); }
  const em = key.startsWith('e:'), ch = em ? { size: [600, 800], layers: [{ draw: EMBLEM[key.slice(2)] }] } : CHARS[key];
  const [w, h] = ch.size, s = Math.min((W - 104) / w, (H - 116) / h) * (em ? 1.0 : 1.02);
  g.save(); g.beginPath(); g.rect(50, 50, W - 100, H - 100); g.clip();
  g.translate((W - w * s) / 2, (H - h * s) / 2 + (em ? 0 : 14)); g.scale(s, s);
  if (ch.origin) g.translate(...ch.origin);
  for (const l of ch.layers) l.draw(p);
  g.restore();
  return c;
}

export const PROPS = {
  bell: () => sprite(600, 800, 1.1, (p) => bellArt(p)),
  pad: () => sprite(200, 200, 1.4, (p) => {
    p.fill(svg('M118 78 C128 44 150 20 178 12 C194 20 192 36 182 46 C168 62 150 82 138 98Z'), '#cbb489', { lw: 5, shade: [120, 40, 180, 80, 0.4] });
    p.ink([[132, 76], [152, 46], [172, 28]], 4); p.ink([[142, 84], [160, 58], [180, 38]], 4);
    p.fill(oval(88, 116, 76, 70), '#2a2830', { lw: 6, shade: [60, 60, 120, 190, 0.5], shadeColor: '0,0,10' });
    p.fill(svg('M96 52 C122 48 158 70 164 104 C140 98 112 80 96 52Z'), '#e4d3ad', { lw: 4.5 });
    for (const [a, b] of [[[128, 76], [92, 92]], [[138, 92], [120, 128]], [[118, 66], [76, 68]]]) p.ink([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 4], b], 5, '#5a5666');
    p.band([[112, 66], [130, 84], [148, 98]], 11, C.cinn, { lw: 3.6 });
  }),
  sheet: () => sprite(220, 260, 1.4, (p) => {
    p.fill(svg('M22 26 L190 14 L204 226 L30 244Z'), '#d9c8a4', { lw: 0 });
    p.fill(svg('M16 18 L186 10 L198 218 L24 234Z'), '#f4ead2', { lw: 3.4, line: '#5a4632', pool: 0.35 });
    p.fill(svg('M186 10 L150 12 C158 40 176 52 189 56Z'), '#d8c49a', { lw: 3, line: '#5a4632' });
    p.ink([[40, 90], [90, 86], [172, 82]], 1.6, '#cdb98f'); p.ink([[30, 160], [100, 154], [190, 150]], 1.6, '#cdb98f');
    p.fill(svg('M92 104 L122 102 L124 134 L94 136Z'), C.cinn, { lw: 0, pool: 0.4 });
    p.ink([[108, 109], [109, 130]], 4.4, '#f4ead2', BAND);
  }),
  roll: () => sprite(260, 260, 1.4, (p) => {
    for (const [y, k] of [[178, 0.86], [128, 0.94], [78, 1]]) {
      p.fill(svg(`M34 ${y - 25} L220 ${y - 32} C236 ${y - 30} 236 ${y + 24} 220 ${y + 26} L34 ${y + 32} C18 ${y + 30} 18 ${y - 24} 34 ${y - 25}Z`), '#f1e6cb', { lw: 3.4, line: '#5a4632', shade: [120, y - 26, 124, y + 34, 0.45], shadeColor: '90,60,20', pool: 0.4 });
      p.fill(oval(221, y - 3, 12, 28), '#dcc99f', { lw: 3, line: '#5a4632' }); p.line(oval(221, y - 3, 6, 15), 2.4, '#5a4632');
      p.band([[118, y - 30], [122, y], [120, y + 31]], 15, C.cinn, { lw: 2.6 });
    }
    p.fill(svg('M112 116 L132 112 L140 196 L120 202Z'), C.cinn, { lw: 3 });
  }),
  candle: () => sprite(120, 180, 1.4, (p) => {
    p.fill(svg('M12 150 C12 132 108 132 108 150 C108 172 12 172 12 150Z'), '#5a4a35', { lw: 4 });
    p.fill(svg('M40 26 C44 18 76 18 80 26 L84 146 C76 154 44 154 36 146Z'), '#efe2c6', { lw: 4, shade: [60, 40, 60, 160, 0.45], shadeColor: '120,50,20' });
    p.fill(svg('M40 26 C44 36 48 30 50 58 C54 66 58 40 62 34 C68 30 72 48 80 26 C76 18 44 18 40 26Z'), '#fff4d8', { lw: 3 });
    p.ink([[60, 26], [61, 14], [58, 6]], 5, C.ink, BAND);
  }),
  plinth: () => sprite(420, 130, 1.4, (p) => {
    const st = '#4d5054';
    p.fill(svg('M20 86 L400 86 L412 124 L8 124Z'), '#3f4246', { lw: 5, shade: [200, 80, 200, 126, 0.4], shadeColor: '0,0,10' });
    for (let i = 0; i < 9; i++) p.fill(svg(`M${28 + i * 41} 88 C${22 + i * 41} 56 ${34 + i * 41} 40 ${48 + i * 41} 34 C${62 + i * 41} 40 ${74 + i * 41} 56 ${68 + i * 41} 88Z`), st, { lw: 4.5, shade: [0, 34, 0, 90, 0.35], shadeColor: '0,0,10' });
    p.fill(svg('M36 14 L384 14 L394 42 L26 42Z'), '#5a5d61', { lw: 5 });
  }),
  palm: () => sprite(200, 220, 1.2, (p) => {
    const s = '#ffffff';
    p.dot(curve([[60, 130], [54, 170], [78, 206], [122, 206], [148, 172], [146, 126], [100, 112]]), s);
    for (const [x0, y0, x1, y1, w] of [[72, 124, 56, 40, 25], [98, 116, 94, 16, 26], [122, 120, 132, 30, 25], [142, 134, 168, 64, 22], [66, 166, 20, 118, 26]]) { const g = p.g; g.strokeStyle = s; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  }),
};

export function textCanvas(text, px, { vertical = false, color = '#fff', gap = 1.04, font = 'Song Myung', space = 0 } = {}) {
  const ch = [...text], n = ch.length;
  const [c, g] = vertical ? canvas(px * 1.2, px * gap * n + px * 0.2) : canvas(px * (n * 1.02 + space * (n - 1)) + px * 0.2, px * 1.25);
  g.font = `${px}px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  ch.forEach((t, i) => (vertical ? g.fillText(t, px * 0.6, px * (0.6 + i * gap)) : g.fillText(t, px * (0.6 + i * (1.02 + space)), px * 0.62)));
  return c;
}
