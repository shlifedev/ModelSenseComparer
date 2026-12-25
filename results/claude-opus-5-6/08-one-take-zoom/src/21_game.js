// 모니터 속 픽셀 게임(320x180). 프레임은 시간 w(초)의 함수이고 90초마다 정확히 반복된다.
const GAME_FPS = 8;
const hex = s => s.length === 4 ? hex('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]) : [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const FONT35 = { A: '757 55', I: '72227', S: '74717', N: '65555', Y: '55222', O: '75557', E: '74647', U: '55557', T: '72222', H: '55755', R: '65655', '?': '71202', ' ': '00000', P: '75744', L: '44447', K: '55655', G: '74557', '1': '26227', V: '55552', D: '65556', M: '57755', W: '55775', '.': '00002', B: '65656', C: '74447', F: '74644', X: '55255' };
FONT35.A = '25755';
class PixelGame {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = ART_W; this.c.height = ART_H;
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.bg = this.makeBackground(); this.key = -1;
  }
  makeBackground() {
    const im = this.g.createImageData(ART_W, ART_H), d = im.data, r = RNG(7);
    const put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= ART_W || y >= ART_H) return; const i = (y * ART_W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
    const B = [[0, 2], [3, 1]], sky = ['#0b0e2a', '#10143a', '#17194c', '#22205f', '#33276f', '#4a2f7c', '#6a3a82', '#8f4a84', '#b5617f'].map(hex);
    for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) { const v = y / 128 * 8 + (B[y & 1][x & 1] - 1.5) * 0.22; put(x, y, sky[clamp(Math.floor(v), 0, 8)]); }
    // 은하수 띠: 게임 하늘에도 은하가 떠 있다
    for (let i = 0; i < 1500; i++) { const t = r() * ART_W, o = r.gauss() * 9, x = t - o * 0.4, y = 16 + t * 0.17 + o + Math.sin(t * 0.05) * 5; put(x, y, hex(r.pick(['#3a3a86', '#4b4aa0', '#2c2d70', '#6a62b8', '#2c2d70']))); }
    for (let i = 0; i < 190; i++) put(r() * ART_W, Math.pow(r(), 1.3) * 110, hex(r.pick(['#8f94d8', '#c9ccff', '#5c60a8', '#ffe6b8'])));
    for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) if (x * x + y * y <= 122) { const s = (x + 5) ** 2 + (y - 3) ** 2; put(268 + x, 30 + y, hex(s < 150 ? (r() < 0.07 ? '#d9c9a8' : '#fff1cf') : '#d9b98f')); }
    [[261, 27], [262, 27], [261, 28], [270, 34], [271, 34], [271, 35], [266, 36]].forEach(p => put(p[0], p[1], hex('#cdb48c')));
    const ridge = (base, a, f, ph, c, c2) => { for (let x = 0; x < ART_W; x++) { const h = base - Math.abs(Math.sin(x * f + ph)) * a - Math.abs(Math.sin(x * f * 2.7 + ph * 3)) * a * 0.35; for (let y = Math.floor(h); y < ART_H; y++) put(x, y, hex(y < h + 2 ? c2 : c)); } };
    ridge(122, 34, 0.021, 0.6, '#3a2a66', '#5b3f86'); ridge(131, 22, 0.034, 2.1, '#2a2356', '#413673');
    for (let i = 0; i < 74; i++) { const x = r() * ART_W, h = 10 + r() * 22, b = 141 + r() * 5; if (x > 118 && x < 210 && r() < 0.6) continue; for (let y = 0; y < h; y++) { const w = Math.floor(((y % 5) / 5 + y / h) * h * 0.17); for (let k = -w; k <= w; k++) put(x + k, b - h + y, hex(k < 0 ? '#1d2a4d' : '#142038')); } }
    for (let x = 0; x < ART_W; x++) { const h = 141 + Math.sin(x * 0.027) * 4 + Math.sin(x * 0.11) * 1.3; for (let y = Math.floor(h); y < ART_H; y++) { const e = y - h; put(x, y, hex(e < 1 ? '#5fae6e' : e < 3 ? '#3d8560' : (r() < 0.05 ? '#3d8560' : e < 14 ? '#24584f' : '#173d43'))); } }
    for (let i = 0; i < 260; i++) { const x = r() * ART_W, y = 145 + r() * 34; put(x, y, hex('#4a9a68')); put(x, y - 1, hex('#5fae6e')); if (r() < 0.12) put(x, y - 2, hex(r.pick(['#ffd36e', '#ff8fa3', '#d8e6ff']))); }
    // 텐트와 망원경
    for (let y = 0; y < 26; y++) for (let x = -y; x <= y; x++) put(66 + x * 0.95, 122 + y, hex(Math.abs(x) < y * 0.3 ? (Math.abs(x) < 1 ? '#5a2a2a' : '#ffb35c') : x < 0 ? '#c9503f' : '#8f3540'));
    for (let i = 0; i < 22; i++) for (let k = 0; k < 5; k++) put(232 + i, 128 - i * 0.55 + k, hex(k < 2 ? '#dfe6f5' : k < 4 ? '#8a96bd' : '#4c5480'));
    for (let i = 0; i < 20; i++) { put(243 - i * 0.35, 126 + i, hex('#4c5480')); put(243 + i * 0.35, 126 + i, hex('#6b75a0')); put(243, 126 + i, hex('#3a4168')); }
    this.drawHero(put);
    { const q = RNG(77), F = (x, y) => Math.sin(x * .31 + Math.sin(y * .23) * 2) * Math.cos(y * .37 + x * .11); // 손으로 찍은 듯한 색 흔들림
      for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) { if (Math.abs(x - HL.x - 1) < 5 && Math.abs(y - HL.y - 2) < 6 || Math.abs(x - HL.x + 15) < 5 && Math.abs(y - HL.y - 2) < 6) continue; const i = (y * ART_W + x) * 4, k = (q() - .5) * 9 + ((x + y) & 1 ? 1 : -1) * (F(x, y) > .15 ? 4 : 1); for (let c = 0; c < 3; c++) d[i + c] = clamp(d[i + c] + k, 0, 255); } }
    return im;
  }
  drawHero(put) {
    const C = { hair: hex('#ff9f5a'), hair2: hex('#e06a45'), hair3: hex('#a23f45'), hairL: hex('#ffcf87'), skin: hex('#ffd9b8'), skin2: hex('#f2b08f'), blush: hex('#ff8f8a'), line: hex('#2a1636'), coat: hex('#3b6bc6'), coat2: hex('#28489a'), coatL: hex('#6fa4ee'), sc: hex('#f4555f'), sc2: hex('#b93450'), scL: hex('#ff8a80') };
    const ell = (cx, cy, rx, ry, f) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v <= 1) { const c = f(u, v, x, y); if (c) put(x, y, c); } } };
    const cx = 157;
    // 몸통
    for (let y = 107; y < 152; y++) { const w = 13 + (y - 107) * 0.24; for (let x = -Math.ceil(w); x <= w; x++) put(cx + x, y, Math.abs(x) >= w - 1 ? C.line : Math.abs(x) < 1 ? C.coat2 : (x + ((x + y) & 1) * 2 + Math.sin(y * .35) * 2 < -w * 0.45) ? C.coatL : (x + ((x + y) & 1) * 2 + Math.sin(y * .28 + 1) * 2 > w * 0.4) ? C.coat2 : (y % 9 === 0 && (x & 1)) ? C.coat2 : C.coat); }
    for (let y = 116; y < 146; y += 8) { put(cx + 2, y, hex('#ffe08a')); put(cx + 2, y + 1, hex('#d49a4a')); }
    for (let y = 152; y < 160; y++) for (let x = -10; x <= 10; x++) if (Math.abs(x) > 1) put(cx + x, y, Math.abs(x) > 9 || y > 158 ? C.line : hex('#55382f'));
    // 머리
    ell(cx, 82, 26, 26, () => C.line); ell(cx, 82, 25, 25, (u, v) => u > 0.55 ? C.hair3 : u > 0.2 ? C.hair2 : C.hair);
    ell(cx, 88, 19, 18, (u, v, x, y) => { const s = u * .55 + v * .75 + ((x + y) & 1 ? .07 : -.07); return s > .72 ? C.skin2 : s > .44 && (x & 1) && (y & 1) ? C.skin2 : C.skin; });
    // 앞머리: 눈썹 높이까지 갈래
    for (let x = -21; x <= 21; x++) { const L = 77 + [0, 1, 2, 3, 2, 1, 0, -1][mod(x, 8)] - (Math.abs(x) < 5 ? 1 : 0) + (Math.abs(x) > 16 ? (Math.abs(x) - 16) * 3.2 : 0); for (let y = 62; y < L; y++) put(cx + x, y, y >= L - 1 ? C.hair3 : (mod(x, 8) === 7 ? C.hair2 : (x + y) % 17 === 0 ? C.hairL : x > 9 ? C.hair2 : C.hair)); }
    for (let i = -14; i < 4; i++) { put(cx + i, 63 - Math.round(Math.sqrt(200 - i * i) * 0.12), C.hairL); put(cx + i, 66 - Math.round(Math.sqrt(200 - i * i) * 0.12), C.hairL); }
    [[0, -27], [1, -28], [2, -30], [3, -31], [4, -31], [-1, -27], [2, -28], [3, -29], [1, -26]].forEach(p => { put(cx + p[0], 83 + p[1], C.hair); put(cx + p[0], 84 + p[1], C.hair2); });
    // 볼, 코, 입
    [[-14, 95], [-13, 95], [-12, 95], [-13, 96], [12, 95], [13, 95], [14, 95], [13, 96]].forEach(p => put(cx + p[0], p[1], C.blush));
    put(cx, 94, C.skin2); [[-2, 99], [-1, 100], [0, 100], [1, 100], [2, 99]].forEach(p => put(cx + p[0], p[1], hex('#8a3b45')));
    // 목도리
    for (let y = 104; y < 111; y++) for (let x = -17; x <= 17; x++) if (Math.abs(x) < 18 - Math.abs(y - 107)) put(cx + x, y, y < 105 ? C.scL : y > 109 ? C.sc2 : (x + y) % 6 === 0 ? C.sc2 : C.sc);
    this.eye(put, HL.x - 2, HL.y - 2, false); this.eye(put, HL.x - 18, HL.y - 2, false);
  }
  // 눈 하나는 7x9 아트 픽셀. W 한 점이 이 영상 전체의 시작이자 끝이다.
  eye(put, x0, y0, closed) {
    const M = closed
      ? ['.......', '.......', '.......', '.......', '.......', 'K.....K', 'KKKKKKK', '.K.K.K.', '.......']
      : ['.KKKKKK', 'KKaaaKK', 'SAWPPAS', 'SAPPPAS', 'SBPPPBS', 'SBPPPBS', 'SCBBBCS', '.SCDhS.', '..kkk..'];
    const pal = { K: '#22112f', k: '#b0605a', S: '#f4f0ff', a: '#17405f', A: '#1f6e92', B: '#2ba3ad', C: '#5fd9c0', D: '#a8f5d0', h: '#d8fff0', P: '#0d0b26', W: '#ffffff' };
    for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) { const c = M[y][x]; put(x0 + x, y0 + y, c === '.' ? hex('#ffd9b8') : hex(pal[c])); }
  }
  // w: 0..90. 같은 w면 항상 같은 그림
  frame(w) {
    const k = Math.floor(mod(w, DUR) * GAME_FPS + 1e-6); if (k === this.key) return false; this.key = k;
    const im = new ImageData(new Uint8ClampedArray(this.bg.data), ART_W, ART_H), d = im.data, r = RNG(1000 + (k % 720));
    const put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= ART_W || y >= ART_H) return; const i = (y * ART_W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; };
    const s = RNG(99); // 반짝이는 별: 정수 주기
    for (let i = 0; i < 60; i++) { const x = s() * ART_W, y = s() * 90, per = [9, 15, 18, 30, 45][Math.floor(s() * 5)], ph = Math.floor(s() * per); if (Math.hypot(x - 157, y - 82) < 30) continue; if ((k + ph) % per < 3) { put(x, y, hex('#ffffff')); put(x - 1, y, hex('#8f94d8')); put(x + 1, y, hex('#8f94d8')); put(x, y - 1, hex('#8f94d8')); put(x, y + 1, hex('#8f94d8')); } }
    // 모닥불
    for (let i = 0; i < 46; i++) { const a = r(), h = Math.pow(r(), 1.5) * 17, x = 104 + (a - 0.5) * (12 - h * 0.6) + Math.sin(k * 0.9 + h) * 1.2; put(x, 153 - h, hex(h < 4 ? '#fff3b0' : h < 9 ? '#ffc24a' : h < 13 ? '#ff7a3a' : '#c43a4a')); put(x + 1, 153 - h, hex(h < 6 ? '#ffd76a' : '#ff8a3f')); }
    for (let i = -7; i <= 7; i++) { put(104 + i, 154, hex('#6b3f35')); put(104 + i, 155, hex('#3d2430')); }
    for (let i = 0; i < 7; i++) { const p = ((k * 2 + i * 13) % 48); put(104 + Math.sin(i * 9 + p * 0.2) * 5, 138 - p, hex(p < 20 ? '#ffb35c' : '#8f4a5a')); }
    // 목도리 꼬리
    for (let i = 0; i < 15; i++) { const y = 108 + Math.sin(k * TAU / 16 + i * 0.5) * (i * 0.17) + i * 0.32; for (let j = 0; j < 5; j++) put(174 + i, y + j, hex(j === 0 ? '#ff8a80' : j === 4 ? '#b93450' : '#f4555f')); }
    if ((k >= 60 && k < 62) || (k >= 122 && k < 124) || k === 126) { this.eye(put, HL.x - 2, HL.y - 2, true); this.eye(put, HL.x - 18, HL.y - 2, true); }
    // HUD, 대사창
    for (let h = 0; h < 5; h++) ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'].forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') put(8 + h * 7 + x, 8 + y, hex(h < 4 ? (y < 2 && x < 2 ? '#ffb0b0' : '#f4555f') : '#4a3560')); }));
    for (let y = 0; y < 22; y++) for (let x = 0; x < 126; x++) { const e = x === 0 || y === 0 || x === 125 || y === 21; put(188 + x, 150 + y, hex(e ? '#cfd6ff' : '#12132f')); }
    const text = 'IS ANYONE OUT THERE?', shown = clamp(Math.floor((k % 180) / 2) - 2, 0, text.length);
    this.text(put, text.slice(0, shown), 196, 158, hex('#f4f0ff'));
    if (k % 8 < 4) { put(305, 166, hex('#ffd36e')); put(306, 166, hex('#ffd36e')); put(307, 166, hex('#ffd36e')); put(306, 167, hex('#ffd36e')); }
    this.g.putImageData(im, 0, 0); return true;
  }
  text(put, str, x0, y0, c) { [...str].forEach((ch, i) => { const f = FONT35[ch] || '00000'; for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if ((+f[y]) & (4 >> x)) put(x0 + i * 5 + x, y0 + y, c); }); }
}
