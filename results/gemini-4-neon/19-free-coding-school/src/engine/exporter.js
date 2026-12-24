// out/src/engine/exporter.js
// Generates a single, 100% self-contained offline-playable HTML file containing
// the learner's own game code + compact canvas & Web Audio engine.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeClosingScript(code) {
    // Prevent accidental `</script>` inside user strings/comments from breaking HTML
    return String(code || '').replace(/<\/script/gi, '<\\/script');
  }

  function buildStandaloneHtml(userCode, options) {
    const opts = options || {};
    const title = (opts.title || '내가 만든 밤하늘 별빛 모으기').trim();
    const author = (opts.author || '').trim();
    const safeTitle = escapeHtml(title);
    const safeAuthor = author ? escapeHtml(author) : '';
    const safeUserCode = escapeClosingScript(userCode);

    return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    background: #0F172A;
    color: #F8FAFC;
    font-family: "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", -apple-system, sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 16px;
    gap: 12px;
  }
  header { text-align: center; }
  h1 { margin: 0 0 4px; font-size: 1.35rem; color: #FFE8A3; }
  .meta { margin: 0; font-size: 0.9rem; color: #CBD5E1; }
  .stage-wrap {
    width: 100%;
    max-width: 520px;
    background: #1E293B;
    border: 1px solid #334155;
    border-radius: 14px;
    padding: 10px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.42);
  }
  canvas {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
    border-radius: 8px;
    background: #0B1228;
    touch-action: none;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
  }
  .btn {
    background: #334155;
    color: #F8FAFC;
    border: 1px solid #475569;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    touch-action: manipulation;
  }
  .btn:hover { background: #475569; }
  .btn:focus-visible { outline: 3px solid #FFD166; outline-offset: 2px; }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 52px) 1fr;
    gap: 6px;
    align-items: center;
    margin-top: 10px;
  }
  .pad-btn {
    height: 46px;
    font-size: 1.05rem;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .pad-actions {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-left: 8px;
  }
  .hint {
    font-size: 0.84rem;
    color: #94A3B8;
    text-align: center;
    max-width: 520px;
    line-height: 1.5;
  }
</style>
</head>
<body>
  <header>
    <h1>${safeTitle}</h1>
    <p class="meta">${safeAuthor ? safeAuthor + ' 제작 · ' : ''}방향키(또는 WASD) 이동 · 스페이스바 부스트 · R 다시 시작</p>
  </header>

  <main class="stage-wrap">
    <canvas id="gameCanvas" width="480" height="360" aria-label="${safeTitle} 게임 화면"></canvas>
    <div class="bar">
      <button class="btn" id="btnMute" type="button">🔊 소리 켜짐</button>
      <button class="btn" id="btnRestart" type="button">↺ 처음부터 다시 시작 (R)</button>
    </div>
    <div class="pad" aria-label="화면 조작 버튼">
      <div></div>
      <button class="btn pad-btn" data-key="up" type="button" aria-label="위로 이동">▲</button>
      <div></div>
      <div class="pad-actions">
        <button class="btn" data-key="space" type="button">⚡ 부스트 (Space)</button>
      </div>
      <button class="btn pad-btn" data-key="left" type="button" aria-label="왼쪽으로 이동">◀</button>
      <button class="btn pad-btn" data-key="down" type="button" aria-label="아래로 이동">▼</button>
      <button class="btn pad-btn" data-key="right" type="button" aria-label="오른쪽으로 이동">▶</button>
      <div class="pad-actions">
        <button class="btn" data-key="restart" type="button">↻ 다시 시작</button>
      </div>
    </div>
  </main>

  <p class="hint">
    이 파일은 인터넷 없이 혼자 돌아가는 완전한 HTML 게임이에요.<br>
    메모장이나 코드 편집기로 이 파일을 열어 아래 "내가 직접 쓴 게임 코드" 부분을 고치면 나만의 규칙을 계속 더할 수 있어요!
  </p>

<script>
// ============================================================
// 1. 미니 게임 엔진 (그림 그리기 · 소리 · 키보드 입력)
// ============================================================
const WIDTH = 480;
const HEIGHT = 360;
const keys = { left: false, right: false, up: false, down: false, space: false, restart: false };

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let __tick = 0;
let __muted = false;
let __audioCtx = null;
let __lastPlayer = null;
let __tilt = 0;
let __particles = [];

const __bgStars = (function () {
  const arr = [];
  let s = 4219;
  for (let i = 0; i < 42; i++) {
    s = (s * 16807) % 2147483647;
    const rx = (s - 1) / 2147483646;
    s = (s * 16807) % 2147483647;
    const ry = (s - 1) / 2147483646;
    arr.push({ x: rx * WIDTH, y: ry * HEIGHT * 0.78, r: 0.8 + (i % 3) * 0.45, p: i * 0.7 });
  }
  return arr;
})();

function random(min, max) {
  if (max === undefined) { max = min === undefined ? 1 : min; min = 0; }
  return min + Math.random() * (max - min);
}
function distance(x1, y1, x2, y2) {
  return Math.hypot(x1 - x2, y1 - y2);
}
function log() { console.log.apply(console, arguments); }

function __spawnBurst(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    const sp = 1.4 + Math.random() * 2.2;
    __particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 22, color });
  }
}

function playSound(name) {
  if (name === 'star' && __lastPlayer) __spawnBurst(__lastPlayer.x, __lastPlayer.y, '#FFD166');
  if (name === 'hit' && __lastPlayer) __spawnBurst(__lastPlayer.x, __lastPlayer.y, '#EF476F');
  if (__muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!__audioCtx) __audioCtx = new AC();
    if (__audioCtx.state === 'suspended') __audioCtx.resume();
    const tone = (f, off, dur, type, endF) => {
      const now = __audioCtx.currentTime + off;
      const o = __audioCtx.createOscillator();
      const g = __audioCtx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, now);
      if (endF) o.frequency.exponentialRampToValueAtTime(endF, now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(__audioCtx.destination);
      o.start(now); o.stop(now + dur + 0.02);
    };
    if (name === 'star') { tone(784, 0, 0.09, 'triangle'); tone(1046, 0.06, 0.14, 'sine'); }
    else if (name === 'hit') { tone(180, 0, 0.18, 'sawtooth', 60); }
    else if (name === 'gameover') { tone(392, 0, 0.15, 'triangle'); tone(311, 0.16, 0.16, 'triangle'); tone(261, 0.34, 0.28, 'sine'); }
    else { tone(523, 0, 0.09, 'triangle'); tone(784, 0.08, 0.15, 'sine'); }
  } catch (_) {}
}

function clear(color) {
  if (color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    g.addColorStop(0, '#0B1228'); g.addColorStop(0.62, '#172548'); g.addColorStop(1, '#263861');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  for (let i = 0; i < __bgStars.length; i++) {
    const st = __bgStars[i];
    ctx.fillStyle = 'rgba(248,250,252,' + (0.28 + 0.5 * (0.5 + 0.5 * Math.sin(__tick * 0.03 + st.p))).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(11,18,38,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT); ctx.lineTo(0, HEIGHT - 34);
  ctx.quadraticCurveTo(130, HEIGHT - 62, 240, HEIGHT - 34);
  ctx.quadraticCurveTo(365, HEIGHT - 66, WIDTH, HEIGHT - 28);
  ctx.lineTo(WIDTH, HEIGHT); ctx.closePath(); ctx.fill();
}

function drawPlayer(x, y, size, extra) {
  const s = Math.max(8, size || 22);
  if (__lastPlayer) __tilt += (Math.max(-0.26, Math.min(0.26, (x - __lastPlayer.x) * 0.045)) - __tilt) * 0.25;
  __lastPlayer = { x, y };
  ctx.save();
  ctx.translate(x, y); ctx.rotate(__tilt);
  if ((extra === true || extra === 'blink') && Math.floor(__tick / 4) % 2 === 0) ctx.globalAlpha = 0.42;
  const fl = s * (0.45 + 0.16 * Math.sin(__tick * 0.5));
  ctx.fillStyle = '#FFB703';
  ctx.beginPath(); ctx.moveTo(-s * 0.24, s * 0.55); ctx.lineTo(0, s * 0.65 + fl); ctx.lineTo(s * 0.24, s * 0.55); ctx.fill();
  ctx.fillStyle = '#2A9D8F';
  ctx.beginPath(); ctx.moveTo(-s * 0.88, s * 0.42); ctx.lineTo(-s * 0.34, -s * 0.15); ctx.lineTo(-s * 0.32, s * 0.52); ctx.fill();
  ctx.beginPath(); ctx.moveTo(s * 0.88, s * 0.42); ctx.lineTo(s * 0.34, -s * 0.15); ctx.lineTo(s * 0.32, s * 0.52); ctx.fill();
  ctx.fillStyle = (typeof extra === 'string' && extra !== 'blink') ? extra : '#F4F1EA';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.92); ctx.quadraticCurveTo(s * 0.56, -s * 0.18, s * 0.42, s * 0.62);
  ctx.lineTo(-s * 0.42, s * 0.62); ctx.quadraticCurveTo(-s * 0.56, -s * 0.18, 0, -s * 0.92); ctx.fill();
  ctx.fillStyle = '#56CFE1'; ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStar(x, y, size, color) {
  const r = Math.max(6, size || 14);
  ctx.save(); ctx.translate(x, y); ctx.rotate(__tick * 0.025);
  ctx.fillStyle = color || '#FFD166';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFFDF0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMeteor(x, y, size, color) {
  const r = Math.max(7, size || 16);
  ctx.save(); ctx.translate(x, y);
  const tg = ctx.createLinearGradient(0, -r * 2.4, 0, r * 0.3);
  tg.addColorStop(0, 'rgba(255,107,107,0)'); tg.addColorStop(1, 'rgba(255,183,3,0.68)');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-r * 0.7, 0); ctx.lineTo(0, -r * 2.4); ctx.lineTo(r * 0.7, 0); ctx.fill();
  ctx.fillStyle = color || '#E76F51';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFB703'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function drawHeart(x, y, size) {
  const s = Math.max(6, size || 12);
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#EF476F';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.72);
  ctx.bezierCurveTo(-s * 1.2, -s * 0.1, -s * 0.92, -s * 0.98, 0, -s * 0.34);
  ctx.bezierCurveTo(s * 0.92, -s * 0.98, s * 1.2, -s * 0.1, 0, s * 0.72);
  ctx.fill(); ctx.restore();
}

function drawText(text, x, y, size, color, align) {
  ctx.save();
  ctx.font = '700 ' + (size || 18) + 'px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(11,18,38,0.8)'; ctx.fillText(String(text), x + 1.5, y + 1.5);
  ctx.fillStyle = color || '#F8FAFC'; ctx.fillText(String(text), x, y);
  ctx.restore();
}
function drawCircle(x, y, radius, color) {
  ctx.fillStyle = color || '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
}
function drawRect(x, y, w, h, color) {
  ctx.fillStyle = color || '#FFFFFF'; ctx.fillRect(x, y, w, h);
}

// ============================================================
// 2. 여기부터 내가 직접 쓴 게임 코드예요!
//    숫자나 규칙을 자유롭게 바꿔 보며 나만의 게임으로 확장해 보세요.
// ============================================================
${safeUserCode}

// ============================================================
// 3. 입력 연결과 60fps 실행 루프
// ============================================================
const keyMap = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'space', KeyR: 'restart'
};
window.addEventListener('keydown', (e) => {
  const k = keyMap[e.code];
  if (k) { keys[k] = true; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); }
});
window.addEventListener('keyup', (e) => {
  const k = keyMap[e.code];
  if (k) keys[k] = false;
});
document.querySelectorAll('[data-key]').forEach((btn) => {
  const k = btn.getAttribute('data-key');
  const on = (e) => { e.preventDefault(); keys[k] = true; };
  const off = (e) => { e.preventDefault(); keys[k] = false; };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
});
document.getElementById('btnMute').addEventListener('click', (e) => {
  __muted = !__muted;
  e.target.textContent = __muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
});
document.getElementById('btnRestart').addEventListener('click', () => {
  keys.restart = true;
  setTimeout(() => { keys.restart = false; }, 120);
});

(function loop() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== WIDTH * dpr) { canvas.width = WIDTH * dpr; canvas.height = HEIGHT * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  __tick++;
  if (typeof update === 'function') update();
  if (typeof draw === 'function') draw();
  for (let i = __particles.length - 1; i >= 0; i--) {
    const p = __particles[i];
    p.x += p.vx; p.y += p.vy; p.life--;
    if (p.life <= 0) { __particles.splice(i, 1); continue; }
    ctx.globalAlpha = p.life / 22; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
  }

  function downloadStandaloneHtml(userCode, options) {
    const html = buildStandaloneHtml(userCode, options);
    const filename = (options && options.filename) || 'my-starlight-game.html';
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return html;
  }

  School.exporter = {
    buildStandaloneHtml,
    downloadStandaloneHtml
  };
})(typeof self !== 'undefined' ? self : window);
