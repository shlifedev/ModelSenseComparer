import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');

const jsOrder = [
  'config.js',
  'utils.js',
  'input.js',
  'audio.js',
  'boss.js',
  'ai.js',
  'renderer.js',
  'game.js',
  'main.js',
];

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const bundledJs = jsOrder
  .map((f) => `/* === src/${f} === */\n` + fs.readFileSync(path.join(srcDir, f), 'utf8'))
  .join('\n\n');

const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>일식의 파수꾼 · SOLVEX</title>
  <style>
${css}
  </style>
</head>
<body>
  <canvas id="game-canvas"></canvas>

  <div class="hud-controls">
    <button id="btn-shake" class="ctrl-btn" type="button">흔들림: 기본</button>
    <button id="btn-flash" class="ctrl-btn" type="button">번쩍임: 기본</button>
    <button id="btn-mute" class="ctrl-btn" type="button">소리: 켜짐</button>
  </div>

  <div id="demo-badge" class="hidden">DEMO AI · 자동 플레이 중 (아무 키나 누르면 직접 조작)</div>
  <div id="debug-panel" class="hidden"></div>

  <div id="hud-top" class="hidden">
    <div class="boss-header">
      <div class="boss-name">SOLVEX · 일식의 파수꾼</div>
      <div id="boss-phase-label">I · 침묵의 해시계</div>
    </div>
    <div class="bar-frame">
      <div id="boss-hp-ghost"></div>
      <div id="boss-hp-fill"></div>
      <div class="phase-notch n1"></div>
      <div class="phase-notch n2"></div>
    </div>
    <div class="posture-frame">
      <div id="boss-posture-fill"></div>
    </div>
  </div>

  <div id="center-banner" class="hidden">
    <div id="banner-title"></div>
    <div id="banner-sub"></div>
  </div>

  <button id="skip-btn" class="hidden" type="button">연출 건너뛰기 [SPACE / ESC]</button>

  <div id="hud-bottom" class="hidden">
    <div class="player-bars">
      <div class="pbar-group">
        <div class="pbar-label"><span>생명</span><span id="player-hp-text">100/100</span></div>
        <div class="pbar-frame"><div id="player-hp-fill"></div></div>
      </div>
      <div class="pbar-group">
        <div class="pbar-label"><span>월식의 결의</span><span id="player-resolve-tag">결의 0%</span></div>
        <div class="pbar-frame resolve"><div id="player-resolve-fill"></div></div>
      </div>
    </div>
    <div id="key-hint">A/D 이동 · SPACE 도약 · J/좌클릭 공격 · K/우클릭 패링 · SHIFT 회피 · R 필살기</div>
  </div>

  <div id="title-overlay" class="overlay">
    <div class="overlay-card">
      <div class="eyebrow">THREE-PHASE BOSS ENCOUNTER</div>
      <h1 class="title-main">SOLVEX</h1>
      <div class="title-sub">일식의 파수꾼 · 무너지는 해시계, 추락하는 성좌, 기울어진 중력</div>
      <div class="btn-row">
        <button id="btn-start" class="btn-primary" type="button">결투 시작</button>
        <button id="btn-start-demo" class="btn-secondary" type="button">AI 시연 보기</button>
      </div>
      <div class="a11y-row">
        <button id="btn-title-shake" class="ctrl-btn" type="button">흔들림: 기본</button>
        <button id="btn-title-flash" class="ctrl-btn" type="button">번쩍임: 기본</button>
      </div>
      <div class="controls-legend">
        이동: WASD / 화살표 · 도약/상승: SPACE · 공격: J / Z / 좌클릭<br>
        패링(금빛 예고): K / X / 우클릭 · 회피(적색 예고): SHIFT / L / C · 필살기: R / F<br>
        디버그 오버레이(히트박스 · 무적 · 버퍼): F3
      </div>
    </div>
  </div>

  <div id="victory-overlay" class="overlay hidden">
    <div class="overlay-card">
      <div class="eyebrow">ECLIPSE SEVERED · 전투 종료</div>
      <h2 class="title-main">승리</h2>
      <div id="v-rank" class="v-rank-box">S</div>
      <div class="stats-grid">
        <div>전투 시간</div><span id="v-time">00:00.0</span>
        <div>패링 성공</div><span id="v-parries">0회</span>
        <div>완벽 회피</div><span id="v-dodges">0회</span>
        <div>필살기 발동</div><span id="v-ults">0회</span>
        <div>받은 피해</div><span id="v-dmg">0</span>
      </div>
      <div class="btn-row">
        <button id="btn-retry" class="btn-primary" type="button">다시 도전</button>
      </div>
    </div>
  </div>

  <script>
${bundledJs}
  </script>
</body>
</html>
`;

const outFile = path.join(__dirname, 'index.html');
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Built ${outFile} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
