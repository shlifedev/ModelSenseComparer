// Minimal dark glass HUD: live telemetry, interactive sun-dome drag widget,
// debug views, shot selector, and ?demo=1 progress bar.

import { DEMO_DURATION_SEC } from './camera.js';

function formatAlt(m) {
  if (m >= 1_000_000) return `${(m / 1000).toLocaleString('en-US', { maximumFractionDigits: 0 })} km`;
  if (m >= 10_000) return `${(m / 1000).toFixed(0)} km`;
  if (m >= 1_000) return `${(m / 1000).toFixed(2)} km`;
  return `${m.toFixed(1)} m`;
}

function formatSpeed(mps) {
  if (mps >= 10_000) return `${(mps / 1000).toFixed(0)} km/s`;
  if (mps >= 1_000) return `${(mps / 1000).toFixed(1)} km/s`;
  return `${mps.toFixed(1)} m/s`;
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function createUI(callbacks, options = {}) {
  const root = document.getElementById('hud');

  // --- Telemetry badge (top-left) ---
  const tele = document.createElement('div');
  tele.className = 'hud-panel tele-panel';
  tele.innerHTML = `
    <div class="tele-row"><span class="k">FPS</span><span class="v" id="t-fps">--</span><span class="sep">·</span><span class="v muted" id="t-ft">-- ms</span></div>
    <div class="tele-row"><span class="k">GPU</span><span class="v" id="t-gpu">--</span></div>
    <div class="tele-row"><span class="k">ALT</span><span class="v" id="t-alt">--</span><span class="sep">·</span><span class="v muted" id="t-spd">--</span></div>
    <div class="tele-row"><span class="k">LOD</span><span class="v" id="t-lod">--</span><span class="sep">·</span><span class="v muted" id="t-sun">--</span></div>
    <div class="tele-row"><span class="k">Z</span><span class="v accent" id="t-z">--</span></div>
  `;
  root.appendChild(tele);

  // --- Control drawer toggle + panel (top-right) ---
  const ctrlWrap = document.createElement('div');
  ctrlWrap.className = 'ctrl-wrap';
  const collapsedInit = !!options.startCollapsed;
  ctrlWrap.innerHTML = `
    <button class="hud-toggle" id="btn-toggle-hud" type="button">${collapsedInit ? '제어' : '숨기기'}</button>
    <div class="hud-panel ctrl-panel ${collapsedInit ? 'collapsed' : ''}" id="ctrl-panel">
      <div class="sec-title">태양 위치 (드래그)</div>
      <div class="sun-dome-wrap">
        <canvas id="sun-dome" width="152" height="152"></canvas>
        <div class="sun-readout" id="sun-readout">고도 --° · 방위 --°</div>
      </div>
      <div class="btn-row">
        <button class="pill" data-action="twilight" type="button">황혼 (동쪽 지구그림자)</button>
        <button class="pill" data-action="noon" type="button">정오</button>
      </div>

      <div class="sec-title">디버그 화면</div>
      <div class="btn-grid-2">
        <button class="pill active" data-debug="0" type="button">최종 화면</button>
        <button class="pill" data-debug="1" type="button">지형 조각</button>
        <button class="pill" data-debug="2" type="button">깊이</button>
        <button class="pill" data-debug="3" type="button">대기만</button>
        <button class="pill span-2" data-debug="4" type="button">구름만</button>
      </div>

      <div class="sec-title">시점 프리셋</div>
      <div class="btn-grid-2">
        <button class="pill" data-shot="1" type="button">1 궤도</button>
        <button class="pill" data-shot="2" type="button">2 대기 가장자리</button>
        <button class="pill" data-shot="3" type="button">3 구름 위</button>
        <button class="pill" data-shot="4" type="button">4 구름 아래 산맥</button>
        <button class="pill" data-shot="5" type="button">5 해변의 노을</button>
        <button class="pill" data-shot="6" type="button">6 지표면 2m</button>
      </div>

      <button class="pill demo-btn" id="btn-demo" type="button">90초 자동 비행 (?demo=1)</button>

      <div class="legend">
        WASD 이동 · Q/E 상하 · Shift 3배속<br>
        드래그 시선 · 우클릭/Shift+드래그 태양<br>
        휠 전후 · 1~5 디버그 · H UI 토글
      </div>
    </div>
  `;
  root.appendChild(ctrlWrap);

  // --- Demo progress bar (bottom-center) ---
  const demoBar = document.createElement('div');
  demoBar.className = 'hud-panel demo-bar hidden';
  demoBar.innerHTML = `
    <button class="pill sm" id="btn-demo-pause" type="button">일시정지</button>
    <div class="demo-track">
      <div class="demo-fill" id="demo-fill"></div>
    </div>
    <span class="demo-phase" id="demo-phase">--</span>
    <span class="demo-time" id="demo-time">00:00 / 01:30</span>
    <button class="pill sm" id="btn-demo-exit" type="button">자유 비행</button>
  `;
  root.appendChild(demoBar);

  const elFps = document.getElementById('t-fps');
  const elFt = document.getElementById('t-ft');
  const elGpu = document.getElementById('t-gpu');
  const elAlt = document.getElementById('t-alt');
  const elSpd = document.getElementById('t-spd');
  const elLod = document.getElementById('t-lod');
  const elSun = document.getElementById('t-sun');
  const elZ = document.getElementById('t-z');
  const elCtrl = document.getElementById('ctrl-panel');
  const elToggle = document.getElementById('btn-toggle-hud');
  const elSunCanvas = document.getElementById('sun-dome');
  const elSunCtx = elSunCanvas.getContext('2d');
  const elSunReadout = document.getElementById('sun-readout');
  const elDemoFill = document.getElementById('demo-fill');
  const elDemoPhase = document.getElementById('demo-phase');
  const elDemoTime = document.getElementById('demo-time');
  const elDemoPause = document.getElementById('btn-demo-pause');
  const elDemoExit = document.getElementById('btn-demo-exit');

  // Toggle drawer
  const setCollapsed = (c) => {
    elCtrl.classList.toggle('collapsed', c);
    elToggle.textContent = c ? '제어' : '숨기기';
  };
  elToggle.addEventListener('click', () => {
    setCollapsed(!elCtrl.classList.contains('collapsed'));
  });

  // Debug buttons
  const debugBtns = [...ctrlWrap.querySelectorAll('[data-debug]')];
  const setActiveDebug = (mode) => {
    debugBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.debug) === mode));
  };
  debugBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = Number(btn.dataset.debug);
      setActiveDebug(m);
      callbacks.onDebugMode(m);
    });
  });

  // Shot buttons
  const shotBtns = [...ctrlWrap.querySelectorAll('[data-shot]')];
  const setActiveShot = (id) => {
    shotBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.shot) === id));
  };
  shotBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.shot);
      setActiveShot(id);
      callbacks.onSelectShot(id);
    });
  });

  // Quick sun presets
  ctrlWrap.querySelector('[data-action="twilight"]').addEventListener('click', () => {
    callbacks.onTwilightBeltOfVenus();
  });
  ctrlWrap.querySelector('[data-action="noon"]').addEventListener('click', () => {
    callbacks.onSetSunAzEl(180, 56);
  });

  document.getElementById('btn-demo').addEventListener('click', () => {
    callbacks.onStartDemo();
  });
  elDemoPause.addEventListener('click', () => {
    const paused = callbacks.onToggleDemoPause();
    elDemoPause.textContent = paused ? '계속' : '일시정지';
  });
  elDemoExit.addEventListener('click', () => {
    callbacks.onExitDemo();
  });

  // Interactive Sun Dome Drag Widget
  let draggingSun = false;
  const updateSunFromPointer = (ev) => {
    const rect = elSunCanvas.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.5;
    const maxR = rect.width * 0.41;
    const dx = ev.clientX - rect.left - cx;
    const dy = ev.clientY - rect.top - cy;
    const r = Math.min(maxR * 1.18, Math.hypot(dx, dy));
    // Inside horizon ring: el = 0..90; outside ring: twilight -18..0
    const normR = r / maxR;
    const elDeg = (1.0 - normR) * 90.0;
    let azDeg = Math.atan2(dx, -dy) * (180 / Math.PI);
    if (azDeg < 0) azDeg += 360;
    callbacks.onSetSunAzEl(azDeg, Math.max(-18, Math.min(89, elDeg)));
  };
  elSunCanvas.addEventListener('pointerdown', (ev) => {
    draggingSun = true;
    elSunCanvas.setPointerCapture(ev.pointerId);
    updateSunFromPointer(ev);
  });
  elSunCanvas.addEventListener('pointermove', (ev) => {
    if (draggingSun) updateSunFromPointer(ev);
  });
  elSunCanvas.addEventListener('pointerup', () => { draggingSun = false; });
  elSunCanvas.addEventListener('pointercancel', () => { draggingSun = false; });

  function drawSunDome(azDeg, elDeg) {
    const ctx = elSunCtx;
    const W = elSunCanvas.width, H = elSunCanvas.height;
    const cx = W * 0.5, cy = H * 0.5;
    const R = W * 0.41;
    ctx.clearRect(0, 0, W, H);

    // Sky/twilight radial background
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, R * 1.18);
    g.addColorStop(0, elDeg > 0 ? 'rgba(65,125,215,0.45)' : 'rgba(18,24,48,0.6)');
    g.addColorStop(0.82, elDeg > 5 ? 'rgba(28,55,95,0.35)' : 'rgba(130,68,52,0.4)');
    g.addColorStop(1, 'rgba(12,16,28,0.65)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Elevation rings (horizon = R, 45° = 0.5R)
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cardinal labels
    ctx.fillStyle = 'rgba(235,242,255,0.58)';
    ctx.font = '10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - R - 8);
    ctx.fillText('S', cx, cy + R + 9);
    ctx.fillText('E', cx + R + 9, cy);
    ctx.fillText('W', cx - R - 9, cy);

    // Sun handle position
    const normR = Math.min(1.16, Math.max(0, 1.0 - elDeg / 90.0));
    const azRad = azDeg * (Math.PI / 180);
    const sx = cx + Math.sin(azRad) * R * normR;
    const sy = cy - Math.cos(azRad) * R * normR;

    // Glow
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 14);
    sg.addColorStop(0, elDeg >= 0 ? 'rgba(255,245,195,1)' : 'rgba(255,130,90,0.9)');
    sg.addColorStop(0.45, elDeg >= 0 ? 'rgba(255,180,75,0.7)' : 'rgba(220,75,90,0.45)');
    sg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = elDeg >= 0 ? '#fff6d6' : '#ff9878';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    setCollapsed,
    setActiveDebug,
    setActiveShot,
    setDemoVisible(visible) {
      demoBar.classList.toggle('hidden', !visible);
      if (visible) elDemoPause.textContent = '일시정지';
    },
    updateDemoProgress(tSec, phaseLabel) {
      elDemoFill.style.width = `${Math.min(100, (tSec / DEMO_DURATION_SEC) * 100).toFixed(2)}%`;
      elDemoPhase.textContent = phaseLabel;
      elDemoTime.textContent = `${formatTime(tSec)} / ${formatTime(DEMO_DURATION_SEC)}`;
    },
    updateTelemetry({ fps, frameMs, gpuMs, agl, speed, activePatches, maxLod, sunAz, sunEl, depthMode }) {
      elFps.textContent = fps.toFixed(0);
      elFt.textContent = `${frameMs.toFixed(1)} ms`;
      elGpu.textContent = gpuMs !== null ? `${gpuMs.toFixed(2)} ms` : 'N/A';
      elAlt.textContent = formatAlt(agl);
      elSpd.textContent = formatSpeed(speed);
      elLod.textContent = `${activePatches} / L${maxLod}`;
      elSun.textContent = `☀ ${sunEl.toFixed(1)}°`;
      elZ.textContent = depthMode;
      elSunReadout.textContent = `고도 ${sunEl.toFixed(1)}° · 방위 ${Math.round(sunAz)}°`;
      drawSunDome(sunAz, sunEl);
    },
  };
}
