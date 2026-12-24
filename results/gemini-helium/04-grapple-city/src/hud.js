// Minimal HUD, real-target world reticle, F3 physics telemetry overlay + live Canvas graphs,
// district notification toast, subtle speed vignette, and clean start screen.

import { DISTRICT_NAMES } from './cityData.js';
import { clamp } from './rng.js';

export function createHUD(callbacks) {
  const root = document.createElement('div');
  root.id = 'hud-root';
  root.innerHTML = `
    <style>
      #hud-root {
        position: fixed; inset: 0; pointer-events: none; z-index: 20;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
        color: #f8fafc; user-select: none;
      }
      #speed-vignette {
        position: fixed; inset: 0; pointer-events: none; opacity: 0;
        background: radial-gradient(ellipse at center, transparent 56%, rgba(16, 48, 86, 0.42) 100%);
        transition: opacity 0.12s;
      }
      #reticle {
        position: fixed; width: 28px; height: 28px; margin: -14px 0 0 -14px;
        left: 50%; top: 50%; pointer-events: none; opacity: 0;
        transition: opacity 0.08s;
      }
      #reticle-dot {
        position: absolute; left: 50%; top: 50%; width: 5px; height: 5px;
        margin: -2.5px 0 0 -2.5px; border-radius: 50%; background: #38f2ff;
        box-shadow: 0 0 10px rgba(56, 242, 255, 0.9);
      }
      #reticle-ring {
        position: absolute; inset: 0; border: 1.8px solid rgba(56, 242, 255, 0.9);
        transform: rotate(45deg); border-radius: 3px;
        box-shadow: 0 0 10px rgba(56, 242, 255, 0.45);
      }
      #crosshair-idle {
        position: fixed; left: 50%; top: 50%; width: 4px; height: 4px;
        margin: -2px 0 0 -2px; border-radius: 50%; background: rgba(255,255,255,0.45);
      }
      #top-right {
        position: fixed; top: 16px; right: 16px; display: flex; gap: 6px;
        pointer-events: auto; align-items: center;
      }
      .pill-btn {
        background: rgba(15, 23, 42, 0.56); backdrop-filter: blur(8px);
        color: #e2e8f0; border: 1px solid rgba(255,255,255,0.16);
        border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 600;
        cursor: pointer; transition: all 0.14s;
      }
      .pill-btn:hover { background: rgba(30, 41, 59, 0.85); border-color: rgba(56,242,255,0.5); }
      .pill-btn.active { background: rgba(8, 22, 38, 0.82); border-color: #38f2ff; color: #38f2ff; }

      #speed-box {
        position: fixed; right: 22px; bottom: 20px; text-align: right;
        text-shadow: 0 2px 12px rgba(0,0,0,0.45);
      }
      #speed-val { font-size: 40px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -0.03em; }
      #speed-unit { font-size: 11px; opacity: 0.72; letter-spacing: 0.1em; }
      #state-chip {
        display: inline-block; margin-top: 4px; padding: 2px 8px; border-radius: 999px;
        background: rgba(15, 23, 42, 0.5); font-size: 11px; font-weight: 700; color: #38f2ff;
      }

      #hint-bar {
        position: fixed; left: 20px; bottom: 20px;
        font-size: 11px; color: rgba(241,245,249,0.72);
        background: rgba(15, 23, 42, 0.36); backdrop-filter: blur(6px);
        padding: 6px 12px; border-radius: 8px; letter-spacing: 0.02em;
      }
      #hint-bar kbd {
        background: rgba(255,255,255,0.14); padding: 1px 5px; border-radius: 4px;
        font-family: ui-monospace, monospace; font-size: 10px; margin-right: 2px; color: #f8fafc;
      }

      #district-toast {
        position: fixed; top: 92px; left: 50%; transform: translateX(-50%);
        font-size: 13px; font-weight: 700; letter-spacing: 0.14em;
        padding: 5px 16px; border-radius: 999px;
        background: rgba(15, 23, 42, 0.5); backdrop-filter: blur(6px);
        border: 1px solid rgba(255,255,255,0.18);
        opacity: 0; transition: opacity 0.4s;
      }

      #course-hud {
        position: fixed; top: 18px; left: 50%; transform: translateX(-50%);
        text-align: center; display: none;
        text-shadow: 0 2px 12px rgba(0,0,0,0.55);
      }
      #course-timer { font-size: 28px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
      #course-meta { font-size: 12px; color: #bae6fd; font-weight: 600; }

      #finish-banner {
        position: fixed; top: 34%; left: 50%; transform: translate(-50%, -50%);
        display: none; text-align: center; pointer-events: auto;
        background: rgba(10, 18, 30, 0.85); backdrop-filter: blur(12px);
        border: 1px solid rgba(56, 242, 255, 0.45); border-radius: 16px; padding: 22px 34px;
      }

      /* F3 Telemetry panel */
      #f3-panel {
        position: fixed; top: 16px; left: 16px; width: 320px; display: none;
        background: rgba(10, 16, 28, 0.82); backdrop-filter: blur(8px);
        border: 1px solid rgba(56, 232, 255, 0.35); border-radius: 10px;
        padding: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px;
        color: #cbd5e1;
      }
      #f3-panel canvas { display: block; width: 100%; height: 68px; background: rgba(2, 6, 14, 0.65); border-radius: 6px; margin-top: 4px; border: 1px solid rgba(148,163,184,0.16); }
      .f3-row { display: flex; justify-content: space-between; margin-bottom: 3px; }
      .f3-val { color: #38f2ff; font-weight: 700; }

      #demo-badge {
        position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
        display: none; padding: 5px 14px; border-radius: 999px; font-size: 11px; font-weight: 700;
        background: rgba(15, 23, 42, 0.62); border: 1px solid rgba(56, 242, 255, 0.45); color: #38f2ff;
        letter-spacing: 0.08em;
      }

      /* Start title screen (normal play only) */
      #title-screen {
        position: fixed; inset: 0; display: flex; flex-direction: column;
        align-items: center; justify-content: center; pointer-events: auto;
        background: linear-gradient(180deg, rgba(10,22,40,0.16) 0%, rgba(10,22,40,0.48) 100%);
        z-index: 40;
      }
      #title-screen h1 {
        margin: 0 0 8px; font-size: clamp(36px, 6vw, 62px); font-weight: 900;
        letter-spacing: -0.02em; text-shadow: 0 6px 30px rgba(0,0,0,0.45);
      }
      #title-screen p { margin: 0 0 26px; font-size: 14px; opacity: 0.88; text-shadow: 0 2px 10px rgba(0,0,0,0.4); }
      #btn-play {
        padding: 13px 38px; font-size: 16px; font-weight: 800; border: 0;
        border-radius: 999px; background: linear-gradient(90deg, #38bdf8, #22d3ee);
        color: #061423; cursor: pointer; box-shadow: 0 10px 36px rgba(34,211,238,0.4);
        transition: transform 0.14s, box-shadow 0.14s;
      }
      #btn-play:hover { transform: translateY(-2px); box-shadow: 0 14px 44px rgba(34,211,238,0.58); }
    </style>

    <div id="speed-vignette"></div>
    <div id="crosshair-idle"></div>
    <div id="reticle"><div id="reticle-ring"></div><div id="reticle-dot"></div></div>

    <div id="top-right">
      <button class="pill-btn active" data-mode="free">자유</button>
      <button class="pill-btn" data-mode="0">코스1</button>
      <button class="pill-btn" data-mode="1">코스2</button>
      <button class="pill-btn" data-mode="2">코스3</button>
      <button class="pill-btn" id="btn-mute">음성 ON</button>
    </div>

    <div id="demo-badge">DEMO BOT</div>
    <div id="district-toast">금융가</div>

    <div id="course-hud">
      <div id="course-timer">00:00.00</div>
      <div id="course-meta">게이트 0 / 7</div>
    </div>

    <div id="finish-banner">
      <div id="finish-title" style="font-size:13px;color:#38f2ff;font-weight:700;letter-spacing:0.1em;">완주!</div>
      <div id="finish-time" style="font-size:38px;font-weight:900;margin:4px 0;">00:00.00</div>
      <div id="finish-pb" style="font-size:12px;color:#94a3b8;margin-bottom:14px;">최고 기록 저장됨</div>
      <button class="pill-btn active" id="btn-retry">다시 달리기 (R)</button>
    </div>

    <div id="f3-panel">
      <div style="font-weight:800;color:#38f2ff;margin-bottom:6px;display:flex;justify-content:space-between;">
        <span>PHYSICS F3</span><span id="f3-fps">60 FPS</span>
      </div>
      <div class="f3-row"><span>상태 / 꺾임</span><span class="f3-val" id="f3-state">ground / 0</span></div>
      <div class="f3-row"><span>로프 오차 (현재 / 최대)</span><span class="f3-val" id="f3-err">0.000 / 0.000 cm</span></div>
      <div class="f3-row"><span>총 역학적 에너지 E</span><span class="f3-val" id="f3-energy">0.0 J/kg</span></div>
      <div class="f3-row"><span>스윙 에너지 변화</span><span class="f3-val" id="f3-drift">0.000%</span></div>
      <div style="margin-top:6px;color:#94a3b8;">로프 길이 오차 (cm) — 기준 ±1.0cm</div>
      <canvas id="f3-err-canvas" width="296" height="68"></canvas>
      <div style="margin-top:6px;color:#94a3b8;">총 역학적 에너지 (J/kg) — ½v² + gy</div>
      <canvas id="f3-energy-canvas" width="296" height="68"></canvas>
    </div>

    <div id="speed-box">
      <div id="speed-val">0</div>
      <div id="speed-unit">KM/H</div>
      <div id="state-chip">대기</div>
    </div>

    <div id="hint-bar">
      <kbd>LMB</kbd>/<kbd>E</kbd> 갈고리 · <kbd>Shift</kbd> 감아올리기 · <kbd>Space</kbd> 점프/벽차기 · <kbd>C</kbd>/<kbd>RMB</kbd> 급강하 · <kbd>Q</kbd> 대시 · <kbd>F3</kbd> 그래프 · <kbd>R</kbd> 리셋
    </div>

    <div id="title-screen">
      <h1>그래플 시티</h1>
      <p>금융가 · 재개발 지구 · 항만을 가르는 진자 스윙</p>
      <button id="btn-play">시작하기</button>
    </div>
  `;
  document.body.appendChild(root);

  const speedVal = root.querySelector('#speed-val');
  const stateChip = root.querySelector('#state-chip');
  const vignette = root.querySelector('#speed-vignette');
  const reticle = root.querySelector('#reticle');
  const distToast = root.querySelector('#district-toast');
  const courseHud = root.querySelector('#course-hud');
  const courseTimer = root.querySelector('#course-timer');
  const courseMeta = root.querySelector('#course-meta');
  const finishBanner = root.querySelector('#finish-banner');
  const finishTime = root.querySelector('#finish-time');
  const finishPb = root.querySelector('#finish-pb');
  const demoBadge = root.querySelector('#demo-badge');
  const titleScreen = root.querySelector('#title-screen');
  const btnPlay = root.querySelector('#btn-play');
  const btnMute = root.querySelector('#btn-mute');
  const btnRetry = root.querySelector('#btn-retry');
  const modeBtns = Array.from(root.querySelectorAll('[data-mode]'));

  const f3Panel = root.querySelector('#f3-panel');
  const f3Fps = root.querySelector('#f3-fps');
  const f3State = root.querySelector('#f3-state');
  const f3Err = root.querySelector('#f3-err');
  const f3Energy = root.querySelector('#f3-energy');
  const f3Drift = root.querySelector('#f3-drift');
  const errCtx = root.querySelector('#f3-err-canvas').getContext('2d');
  const eneCtx = root.querySelector('#f3-energy-canvas').getContext('2d');

  let f3Visible = false;
  let lastDistrict = -1;
  let toastTimer = 0;
  const errHist = [];
  const eneHist = [];
  const MAX_HIST = 160;

  btnPlay.addEventListener('click', () => callbacks.onPlay && callbacks.onPlay());
  btnMute.addEventListener('click', () => {
    const m = callbacks.onToggleMute && callbacks.onToggleMute();
    btnMute.textContent = m ? '음성 OFF' : '음성 ON';
  });
  btnRetry.addEventListener('click', () => callbacks.onRetry && callbacks.onRetry());
  modeBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const val = b.dataset.mode;
      modeBtns.forEach((o) => o.classList.toggle('active', o === b));
      callbacks.onSelectMode && callbacks.onSelectMode(val === 'free' ? null : Number(val));
    });
  });

  const STATE_KO = {
    ground: '지상',
    air: '비행',
    swing: '스윙',
    wallrun: '벽 달리기',
    dive: '급강하',
    dash: '대시',
    roll: '구르기',
  };

  function formatTime(s) {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;
  }

  function drawGraph(ctx, hist, lo, hi, refZero = false, color = '#38f2ff') {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (hist.length < 2) return;
    if (refZero) {
      const zy = h - ((0 - lo) / (hi - lo)) * h;
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, zy); ctx.lineTo(w, zy); ctx.stroke();
      // ±1 cm lines
      const yTop = h - ((1 - lo) / (hi - lo)) * h;
      const yBot = h - ((-1 - lo) / (hi - lo)) * h;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(0, yTop); ctx.lineTo(w, yTop); ctx.moveTo(0, yBot); ctx.lineTo(w, yBot); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
      const x = (i / (MAX_HIST - 1)) * w;
      const y = h - clamp((hist[i] - lo) / (hi - lo || 1), 0, 1) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return {
    hideTitle() {
      titleScreen.style.display = 'none';
    },
    showDemoBadge(v) {
      demoBadge.style.display = v ? 'block' : 'none';
    },
    setActiveModeBtn(courseId) {
      modeBtns.forEach((b) => {
        const isMatch = (courseId === null && b.dataset.mode === 'free') || (courseId !== null && Number(b.dataset.mode) === courseId);
        b.classList.toggle('active', isMatch);
      });
    },
    toggleF3() {
      f3Visible = !f3Visible;
      f3Panel.style.display = f3Visible ? 'block' : 'none';
      return f3Visible;
    },
    isF3Visible: () => f3Visible,
    setReticleScreen(sx, sy, visible) {
      if (!visible) {
        reticle.style.opacity = '0';
      } else {
        reticle.style.left = `${sx}px`;
        reticle.style.top = `${sy}px`;
        reticle.style.opacity = '1';
      }
    },
    showCourseFinish(time, pbTime, isNewPb) {
      finishBanner.style.display = 'block';
      finishTime.textContent = formatTime(time);
      finishPb.textContent = isNewPb ? '신기록! 고스트 저장됨' : `최고 기록: ${formatTime(pbTime)}`;
    },
    hideCourseFinish() {
      finishBanner.style.display = 'none';
    },
    update(p, dt, fps, district, courseState) {
      const spdMs = Math.hypot(p.vx, p.vy, p.vz);
      const kmh = Math.round(spdMs * 3.6);
      speedVal.textContent = kmh;
      stateChip.textContent = STATE_KO[p.state] || p.state;
      vignette.style.opacity = String(clamp((spdMs - 24) / 42, 0, 0.85));

      if (district !== lastDistrict) {
        lastDistrict = district;
        distToast.textContent = DISTRICT_NAMES[district] || '';
        distToast.style.opacity = '1';
        toastTimer = 2.4;
      }
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) distToast.style.opacity = '0';
      }

      if (courseState && courseState.course) {
        courseHud.style.display = 'block';
        courseTimer.textContent = formatTime(courseState.elapsed);
        const pbStr = courseState.pbTime ? ` · PB ${formatTime(courseState.pbTime)}` : '';
        courseMeta.textContent = `${courseState.course.name} · 게이트 ${courseState.gateIdx} / ${courseState.course.gates.length}${pbStr}`;
      } else {
        courseHud.style.display = 'none';
      }

      // Collect rolling physics telemetry samples for F3
      const errCm = (p.ropeError || 0) * 100;
      errHist.push(errCm);
      if (errHist.length > MAX_HIST) errHist.shift();
      eneHist.push(p.totalEnergy || 0);
      if (eneHist.length > MAX_HIST) eneHist.shift();

      if (f3Visible) {
        f3Fps.textContent = `${Math.round(fps)} FPS`;
        const wraps = Math.max(0, p.anchors.length - 1);
        f3State.textContent = `${p.state} / ${wraps} wrap`;
        f3Err.textContent = `${errCm.toFixed(4)} / ${(p.ropeMaxError * 100).toFixed(4)} cm`;
        f3Energy.textContent = `${(p.totalEnergy || 0).toFixed(1)} J/kg`;
        f3Drift.textContent = `${(p.ropeEnergyDriftPct || 0).toFixed(4)}%`;
        drawGraph(errCtx, errHist, -1.5, 1.5, true, '#4ade80');
        let emin = Infinity, emax = -Infinity;
        for (let i = 0; i < eneHist.length; i++) {
          if (eneHist[i] < emin) emin = eneHist[i];
          if (eneHist[i] > emax) emax = eneHist[i];
        }
        const pad = Math.max(120, (emax - emin) * 0.25);
        drawGraph(eneCtx, eneHist, emin - pad, emax + pad, false, '#38f2ff');
      }
    },
  };
}
