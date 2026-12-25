// 모니터 바탕(에디터 UI)과 방 소품용 그림을 Canvas2D로 그린다.
const MONO = 'Menlo, Consolas, "DejaVu Sans Mono", monospace', SANS = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return [c, g]; }
const CODE = [
  ['k', 'class', 'w', ' Player ', 'k', 'extends', 'w', ' Actor {'], ['w', '  drawEye(g, x, y) {'], ['w', '    g.', 'f', 'sprite', 'w', '(', 's', "'iris'", 'w', ', x, y);'],
  ['w', '    g.', 'f', 'sprite', 'w', '(', 's', "'pupil'", 'w', ', x + 2, y + 2);'], ['c', '    // 눈이 죽어 보인다. 빛이 필요해'],
  ['w', '    g.', 'f', 'pixel', 'w', '(x + 2, y + 2, ', 'n', '0xFFFFFF', 'w', ');'], ['w', '  }'], ['w', '  update(dt) {'], ['w', '    ', 'k', 'this', 'w', '.breath += dt * ', 'n', '0.8', 'w', ';'],
  ['w', '    ', 'k', 'if', 'w', ' (sky.', 'f', 'isClear', 'w', '()) ', 'k', 'this', 'w', '.', 'f', 'lookUp', 'w', '();'], ['w', '  }'], ['w', '}']
];
const CCOL = { k: '#c58af9', w: '#cdd3ea', f: '#7cc7ff', s: '#a5e075', c: '#6b7599', n: '#ffb86b' };
function drawCode(g, x, y, size, lines, hl, start = 1) {
  g.textBaseline = 'alphabetic';
  lines.forEach((L, i) => { const yy = y + i * size * 1.5; if (i === hl) { g.fillStyle = 'rgba(255,220,120,.13)'; g.fillRect(x - size * 3.2, yy - size * 1.1, size * 36, size * 1.5); } g.font = `${size}px ${MONO}`; g.fillStyle = '#4b5273'; g.fillText(String(start + i).padStart(3), x - size * 2.6, yy); let xx = x; for (let k = 0; k < L.length; k += 2) { g.fillStyle = CCOL[L[k]]; g.fillText(L[k + 1], xx, yy); xx += g.measureText(L[k + 1]).width; } });
}
function drawUI(game) {
  const [c, g] = mkCanvas(FB_W, FB_H), R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, T = (s, x, y, sz, f, font = SANS, wt = '') => { g.font = `${wt} ${sz}px ${font}`; g.fillStyle = f; g.fillText(s, x, y); };
  R(0, 0, FB_W, FB_H, '#171a2b'); R(0, 0, FB_W, 44, '#22263c'); R(0, 44, FB_W, 46, '#1c2034');
  ['#ff6b61', '#ffc14d', '#54d06a'].forEach((k, i) => { g.fillStyle = k; g.beginPath(); g.arc(24 + i * 26, 22, 8, 0, TAU); g.fill(); });
  T('별 보는 아이  /  scene_03_campfire', 130, 30, 20, '#aab2d8'); ['파일', '편집', '보기', '스프라이트', '실행'].forEach((s, i) => T(s, 960 + i * 110, 30, 19, '#7f88b0'));
  T('02:47', 2470, 30, 20, '#cdd3ea', MONO);
  R(400, 44, 220, 46, '#2b3150'); T('▶ 게임 화면', 424, 75, 20, '#eef1ff'); T('hero.png', 650, 75, 20, '#7f88b0'); T('player.js', 790, 75, 20, '#7f88b0'); g.fillStyle = '#54d06a'; g.fillRect(1870, 58, 110, 22); T('실행 중', 1893, 75, 17, '#0e2414', SANS, 'bold');
  // 왼쪽: 씬 트리
  R(0, 90, 398, 900, '#1a1e31'); T('씬', 24, 128, 21, '#8f98c2', SANS, 'bold');
  ['▾ 밤하늘', '    은하수', '    별 (190)', '    달', '▾ 언덕', '    텐트', '    모닥불', '    망원경', '▾ 주인공', '    몸', '    목도리', '  ▾ 얼굴', '      왼쪽 눈', '    ▾ 오른쪽 눈', '        홍채', '        동공', '        빛 (1px)', '▸ 대사', '▸ 소리', '▸ 카메라'].forEach((s, i) => { const y = 172 + i * 39; if (i === 16) R(0, y - 27, 398, 38, '#3a4a8c'); T(s, 26, y, 21, i === 16 ? '#ffffff' : s[0] === '▾' || s[0] === '▸' ? '#c3caea' : '#8d95bb'); });
  // 오른쪽: 확대된 눈 스프라이트와 속성
  R(2002, 90, 558, 900, '#1a1e31'); T('빛 (1px)', 2030, 130, 23, '#eef1ff', SANS, 'bold');
  const ez = 44; for (let y = 0; y < 10; y++) for (let x = 0; x < 11; x++) { const p = game.g.getImageData(HL.x - 4 + x, HL.y - 2 + y, 1, 1).data; R(2030 + x * ez, 156 + y * ez, ez - 1, ez - 1, `rgb(${p[0]},${p[1]},${p[2]})`); }
  g.strokeStyle = '#ffd36e'; g.lineWidth = 5; g.strokeRect(2030 + 4 * ez - 2, 156 + 2 * ez - 2, ez + 3, ez + 3);
  [['위치', `${HL.x}, ${HL.y}`], ['크기', '1 × 1'], ['색', '#FFFFFF'], ['레이어', '눈 / 맨 위'], ['메모', '여기 빛 한 점']].forEach((r, i) => { const y = 652 + i * 50; T(r[0], 2030, y, 21, '#7f88b0'); R(2150, y - 27, 366, 38, '#242a45'); T(r[1], 2166, y, 21, '#dfe4ff', i < 3 ? MONO : SANS); });
  ['#ffffff', '#0d0b26', '#1f6e92', '#2ba3ad', '#5fd9c0', '#a8f5d0', '#ff9f5a', '#e06a45', '#f4555f', '#3b6bc6', '#ffd9b8'].forEach((k, i) => R(2030 + i * 45, 916, 39, 39, k));
  // 아래: 코드, 커밋 로그, 파형
  R(0, 992, FB_W, 408, '#141728'); R(0, 992, FB_W, 2, '#2f3654'); R(1240, 992, 2, 408, '#2f3654'); R(2000, 992, 2, 408, '#2f3654');
  drawCode(g, 96, 1034, 21, CODE, 5, 212);
  T('커밋', 1270, 1034, 21, '#8f98c2', SANS, 'bold');
  [['a91f03c', '눈에 빛 1px 추가', '방금'], ['77c2e10', '모닥불 불티가 땅을 뚫던 문제 수정', '1시간 전'], ['5b0d9aa', '은하수 색 다시 칠함', '3시간 전'], ['e2f4471', '하늘을 올려다보는 동작', '어제'], ['0c88d1b', '별 190개. 더 넣으면 과함', '어제'], ['19ab6fe', '첫 언덕', '6개월 전']].forEach((r, i) => { const y = 1084 + i * 50; T(r[0], 1270, y, 20, i ? '#6b7599' : '#ffd36e', MONO); T(r[1], 1384, y, 21, i ? '#b9c0e2' : '#ffffff'); T(r[2], 1870, y, 18, '#6b7599'); });
  T('campfire_loop.wav', 2030, 1034, 21, '#8f98c2', SANS, 'bold'); const r = RNG(5); for (let i = 0; i < 124; i++) { const h = 12 + Math.abs(Math.sin(i * 0.21) * Math.sin(i * 0.047)) * 90 + r() * 30; R(2030 + i * 4, 1190 - h, 3, h * 2, i < 47 ? '#ffb35c' : '#4b5a94'); }
  ['낙엽 밟는 소리', '밤벌레', '장작'].forEach((s, i) => { T(s, 2030, 1330 + i * 32 - 10, 19, '#7f88b0'); R(2200, 1312 + i * 32 - 6, 320, 8, '#2a3050'); R(2200, 1312 + i * 32 - 6, 120 + i * 70, 8, '#7cc7ff'); });
  R(0, 1400, FB_W, 40, '#2b3f86'); T('main ●   오류 0   경고 3   60 fps', 24, 1427, 19, '#e8ecff'); T('줄 217, 열 34', 2380, 1427, 19, '#e8ecff');
  // 패널의 고운 줄무늬: 빈 면도 가까이서 보면 결이 있다
  g.fillStyle = 'rgba(150,170,255,.035)'; for (let y = 0; y < FB_H; y += 6) g.fillRect(0, y, FB_W, 3);
  R(VIEW_X, VIEW_Y, ART_W * ART_S, ART_H * ART_S, '#000');
  return c;
}
// 방 소품 그림 모음(2048x2048). ATLAS에 있는 사각형을 메시가 uv로 쓴다.
const ATLAS = { poster1: [0, 0, 512, 720], poster2: [512, 0, 512, 720], note: [1024, 0, 640, 440], laptop: [1024, 440, 640, 400], sticky: [1664, 0, 128, 128], side: [0, 720, 560, 940], rug: [560, 720, 464, 464], mat: [1024, 840, 640, 280], cal: [1664, 840, 360, 440], pola: [1664, 640, 180, 200], can1: [560, 1184, 256, 256], can2: [816, 1184, 256, 256], ramen: [1072, 1184, 512, 200], book: [1072, 1400, 512, 128], blanket: [560, 1440, 400, 400], paper: [1600, 1300, 440, 600], box: [1072, 1540, 400, 300] };
function drawAtlas(game) {
  const [c, g] = mkCanvas(2048, 2048), r = RNG(31), at = (k, f, dx = 0, dy = 0) => { const a = ATLAS[k]; g.save(); g.translate(a[0] + dx, a[1] + dy); g.beginPath(); g.rect(0, 0, a[2], a[3]); g.clip(); f(a[2], a[3]); g.restore(); };
  const T = (s, x, y, sz, f, font = SANS, wt = '', al = 'left') => { g.textAlign = al; g.font = `${wt} ${sz}px ${font}`; g.fillStyle = f; g.fillText(s, x, y); g.textAlign = 'left'; }, R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, O = (x, y, q, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); };
  const eye = (x, y, s) => { const fr = game.g.getImageData(HL.x - 2, HL.y - 2, 7, 9).data; for (let j = 0; j < 9; j++) for (let i = 0; i < 7; i++) { const k = (j * 7 + i) * 4; R(x + i * s, y + j * s, s, s, `rgb(${fr[k]},${fr[k + 1]},${fr[k + 2]})`); } };
  at('poster1', (w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0a1138'); l.addColorStop(.6, '#5b2b72'); l.addColorStop(1, '#ff8a5c'); R(0, 0, w, h, l); for (let i = 0; i < 240; i++) O(r() * w, r() * h * .8, r() * 2 + .4, '#fff'); O(260, 330, 130, '#ffcf87'); O(300, 310, 126, '#b5476a'); g.strokeStyle = '#ffe7c0'; g.lineWidth = 9; g.beginPath(); g.ellipse(262, 335, 220, 42, -.35, 0, TAU); g.stroke(); T('아주 먼 곳', w / 2, 610, 74, '#fff4de', SANS, 'bold', 'center'); T('왕복 90초', w / 2, 662, 30, '#ffe0b8', SANS, '', 'center'); });
  at('poster2', (w, h) => { R(0, 0, w, h, '#f1e6cf'); g.imageSmoothingEnabled = false; g.drawImage(game.c, 112, 48, 92, 116, 40, 50, 432, 545); T('별 보는 아이', w / 2, 668, 60, '#2a1636', SANS, 'bold', 'center'); });
  at('note', (w, h) => { R(0, 0, w, h, '#f4efe2'); for (let i = 0; i < 14; i++) R(0, 30 + i * 30, w, 1, '#c3cfe0'); R(w / 2 - 2, 0, 4, h, '#cfc6b2'); g.strokeStyle = '#3b3f55'; g.lineWidth = 3; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(95 + k * 88, 110, 34, 44, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(95 + k * 88, 114, 16, 24, 0, 0, TAU); g.fillStyle = '#3b3f55'; g.fill(); if (k) O(88 + k * 88, 102, k * 3, '#f4efe2'); } T('빛이 없음', 58, 190, 20, '#3b3f55'); T('너무 큼 →', 200, 190, 20, '#c0403a'); eye(110, 220, 20); T('1px 이면 된다!', 60, 428, 27, '#c0403a', SANS, 'bold'); T('할 일', 350, 60, 30, '#3b3f55', SANS, 'bold'); ['점프 느낌', '모닥불 소리', '엔딩...', '눈에 빛', '잠자기'].forEach((s, i) => { T((i < 4 && i !== 2 ? '☑ ' : '☐ ') + s, 350, 112 + i * 48, 27, '#4a4f6a'); }); });
  at('laptop', (w, h) => { R(0, 0, w, h, '#101420'); drawCode(g, 60, 40, 17, CODE.concat(CODE.slice(0, 3)), 5, 212); });
  ['#ffe169', '#ff9ec4', '#8ee6c8', '#ffe169', '#a9d2ff', '#ffb86b'].forEach((k, i) => at('sticky', (w, h) => { R(0, 0, w, h, k); R(0, 0, w, 16, 'rgba(0,0,0,.07)'); const s = [['눈에', '빛 1px!'], ['엄마', '전화'], ['세이브', '버그'], ['비 오면', '창문'], ['월세', '25일'], ['잘 자']][i]; s.forEach((q, j) => T(q, w / 2, 58 + j * 38, 32, '#33304a', SANS, 'bold', 'center')); }, (i % 3) * 128, Math.floor(i / 3) * 128));
  at('side', (w, h) => { R(0, 0, w, h, '#12141f'); R(0, 0, w, 40, '#262b44'); T('hero_sheet.png', 20, 28, 20, '#aab2d8'); g.imageSmoothingEnabled = false; for (let i = 0; i < 6; i++) { R(20 + (i % 2) * 265, 60 + Math.floor(i / 2) * 210, 250, 196, i === 1 ? '#34407a' : '#1d2136'); g.drawImage(game.c, 128, 52, 60, 48, 20 + (i % 2) * 265 + (i === 3 ? 8 : 0), 66 + Math.floor(i / 2) * 210, 245, 185); } R(20, 700, 520, 220, '#1d2136');['지훈: 눈 바꿨네? 살아났다', '나: 점 하나 찍었어', '지훈: 하나로 이렇게 달라져?', '나: 응 거기 다 들어 있어'].forEach((s, i) => T(s, 38, 744 + i * 48, 25, i % 2 ? '#ffd36e' : '#cdd3ea')); });
  at('rug', (w, h) => { R(0, 0, w, h, '#6d2f45'); for (let i = 0; i < 9; i++) { g.strokeStyle = ['#c98a5a', '#2f3d66', '#d9b98f'][i % 3]; g.lineWidth = 9; g.strokeRect(12 + i * 22, 12 + i * 22, w - 24 - i * 44, h - 24 - i * 44); } });
  at('mat', (w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#131a3a'); l.addColorStop(1, '#3b2a66'); R(0, 0, w, h, l); for (let i = 0; i < 300; i++) O(r() * w, r() * h, r() * 1.6, '#8f94d8'); g.strokeStyle = '#7cc7ff'; g.lineWidth = 2; for (let i = 1; i < 7; i++) { g.beginPath(); g.ellipse(470, 140, i * 34, i * 15, -.3, 0, TAU); g.stroke(); } O(470, 140, 11, '#ffd36e'); });
  at('cal', (w, h) => { R(0, 0, w, h, '#f7f3ea'); R(0, 0, w, 84, '#d8564b'); T('12', w / 2, 66, 64, '#fff', SANS, 'bold', 'center'); for (let i = 0; i < 31; i++) { const x = 30 + ((i + 1) % 7) * 46, y = 134 + Math.floor((i + 1) / 7) * 58; T(String(i + 1), x + 10, y, 23, (i + 1) % 7 ? '#3b3f55' : '#d8564b', SANS, '', 'center'); if (i < 24) { g.strokeStyle = '#d8564b'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 8, y - 22); g.lineTo(x + 26, y + 6); g.stroke(); } } });
  at('pola', (w, h) => { R(0, 0, w, h, '#f7f3ea'); const l = g.createLinearGradient(0, 0, 0, 150); l.addColorStop(0, '#3f6fae'); l.addColorStop(1, '#ffcf87'); R(14, 14, w - 28, 136, l); R(14, 110, w - 28, 40, '#2f5a4a'); O(70, 92, 20, '#2a1f33'); O(112, 96, 17, '#4a2f33'); });
  at('can1', (w, h) => { R(0, 0, w, h, '#143b8f'); g.fillStyle = '#e8ff5a'; g.beginPath(); g.moveTo(140, 20); g.lineTo(80, 140); g.lineTo(125, 140); g.lineTo(100, 240); g.lineTo(180, 105); g.lineTo(132, 105); g.fill(); });
  at('can2', (w, h) => { R(0, 0, w, h, '#1d1d22'); R(0, 90, w, 76, '#e4553d'); T('밤샘', w / 2, 146, 54, '#fff', SANS, 'bold', 'center'); });
  at('ramen', (w, h) => { R(0, 0, w, h, '#d8402f'); R(0, 0, w, 26, '#ffd36e'); R(0, h - 20, w, 20, '#ffd36e'); T('매운 별라면', w / 2, 124, 72, '#fff7dd', SANS, 'bold', 'center'); });
  at('box', (w, h) => { R(0, 0, w, h, '#a87a4a'); R(w / 2 - 22, 0, 44, h, '#c9a878'); T('겨울옷', 40, 180, 46, '#4a2f1d', SANS, 'bold'); });
  at('blanket', (w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) R(x * 50, y * 50, 50, 50, ['#31507f', '#d9c9a8', '#8f3f4a', '#416b6b'][(x * 3 + y * 5 + x * y) % 4]); });
  at('paper', (w, h) => { R(0, 0, w, h, '#efeadc'); for (let i = 0; i < 24; i++) R(34, 60 + i * 21, 150 + r() * 220, 5, '#9a96a0'); });
  at('book', (w, h) => { for (let i = 0; i < 16; i++) { R(i * 32, 0, 32, h, r.pick(['#b8443a', '#2f5d8a', '#d9a441', '#3d7a5a', '#6a4a86', '#d8d0bc', '#26304d', '#c9703f'])); R(i * 32 + 6, 16, 20, 40, 'rgba(255,255,255,.55)'); R(i * 32, 100, 32, 4, 'rgba(0,0,0,.3)'); } });
  return c;
}
