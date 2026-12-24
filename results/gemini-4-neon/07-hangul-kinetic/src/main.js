// Main entry point for "낱자로 내리는 밤"
// Supports:
//   - ?t=23.5 (opens paused at exact deterministic timestamp t)
//   - ?specimen=1 (opens full Hangul typeface specimen & 11,172-syllable live tester)
//   - ?aspect=16:9 | 9:16 | auto (switches native landscape/portrait direction)
//   - Play / Pause, timeline drag scrubbing, mute, aspect switcher, keyboard shortcuts
//   - Zero system fonts in main player (timecode digits drawn with custom Natja-che strokes!)

import { PALETTE } from './palette.js';
import { renderScene } from './choreography.js';
import { NightAudioEngine, DURATION } from './audio-engine.js';
import { drawTextLine } from './stroke-renderer.js';
import { mountSpecimenView } from './specimen.js';

function parseParams() {
  const params = new URLSearchParams(window.location.search);
  const specimen = params.get('specimen') === '1';
  const tRaw = params.get('t');
  const hasT = tRaw !== null && tRaw !== '' && !Number.isNaN(Number(tRaw));
  const initialT = hasT ? Math.max(0, Math.min(DURATION, Number(tRaw))) : 0;
  const aspectParam = params.get('aspect');
  const aspectMode = aspectParam === '16:9' || aspectParam === '9:16' ? aspectParam : 'auto';
  const hideHud = params.get('hud') === '0';
  return { specimen, hasT, initialT, aspectMode, hideHud };
}

function drawVectorTimecode(canvas, tSec, isLight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = 114;
  const h = 22;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const curStr = tSec.toFixed(1).padStart(4, '0');
  const label = `${curStr} / 60.0`;
  drawTextLine(ctx, label, w * 0.5, h * 0.5, 12.5, {
    color: isLight ? PALETTE.NIGHT : PALETTE.PAPER,
    align: 'center',
    baseline: 'middle',
    tracking: 0.08,
    colorFn: (ch, i) => (i < 4 ? PALETTE.DAWN : (isLight ? PALETTE.NIGHT : PALETTE.PAPER)),
  });
}

function drawAspectBadge(canvas, mode, isLight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = 44;
  const h = 22;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const fg = isLight ? PALETTE.NIGHT : PALETTE.PAPER;
  if (mode === '16:9') {
    drawTextLine(ctx, '16:9', w * 0.5, h * 0.5, 11.5, { color: PALETTE.DAWN, align: 'center', baseline: 'middle', tracking: 0.06 });
  } else if (mode === '9:16') {
    drawTextLine(ctx, '9:16', w * 0.5, h * 0.5, 11.5, { color: PALETTE.DAWN, align: 'center', baseline: 'middle', tracking: 0.06 });
  } else {
    // Draw subtle dual-frame icon for Auto
    ctx.strokeStyle = fg;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(8, 5, 18, 11);
    ctx.strokeStyle = PALETTE.DAWN;
    ctx.strokeRect(29, 3, 9, 15);
  }
}

function drawSpecimenBtnCanvas(canvas, isLight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = 42;
  const h = 22;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  drawTextLine(ctx, '견본', w * 0.5, h * 0.5, 12.5, {
    color: isLight ? PALETTE.NIGHT : PALETTE.PAPER,
    align: 'center',
    baseline: 'middle',
    tracking: 0.08,
  });
}

function mountFilmView(rootEl, params, onOpenSpecimen) {
  document.body.style.background = PALETTE.NIGHT;

  rootEl.innerHTML = `
    <div class="stage-root" id="stage-root">
      <div class="canvas-shell" id="canvas-shell">
        <canvas id="stage-canvas"></canvas>
      </div>
      <div class="hud ${params.hideHud ? 'is-hidden' : ''}" id="hud" role="region" aria-label="재생 제어">
        <button class="hud-btn" id="play-btn" type="button" aria-label="재생 또는 정지">
          <svg class="hud-icon" id="play-icon" viewBox="0 0 24 24" aria-hidden="true">
            <polygon points="7,4 20,12 7,20"></polygon>
          </svg>
          <svg class="hud-icon is-hidden" id="pause-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="4" width="4.2" height="16"></rect>
            <rect x="13.8" y="4" width="4.2" height="16"></rect>
          </svg>
        </button>

        <div class="timeline-wrap" id="timeline-wrap" role="slider" aria-label="타임라인" aria-valuemin="0" aria-valuemax="60" aria-valuenow="${params.initialT.toFixed(1)}" tabindex="0">
          <div class="timeline-track">
            <div class="timeline-fill" id="timeline-fill"></div>
            <div class="timeline-ticks">
              <span style="left: 20%"></span>
              <span style="left: 40%"></span>
              <span style="left: 60%"></span>
              <span style="left: 80%"></span>
            </div>
            <div class="timeline-thumb" id="timeline-thumb"></div>
          </div>
        </div>

        <canvas id="timecode-canvas" class="hud-timecode" aria-hidden="true"></canvas>

        <button class="hud-btn hud-btn-wide" id="aspect-btn" type="button" aria-label="화면 비율 전환 (자동 / 16:9 / 9:16)">
          <canvas id="aspect-canvas"></canvas>
        </button>

        <button class="hud-btn" id="mute-btn" type="button" aria-label="음소거 전환">
          <svg class="hud-icon" id="sound-on-icon" viewBox="0 0 24 24" aria-hidden="true">
            <polygon points="4,9 9,9 14,4.5 14,19.5 9,15 4,15"></polygon>
            <path d="M17.5 8.5 C19.4 10.4 19.4 13.6 17.5 15.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
          </svg>
          <svg class="hud-icon is-hidden" id="sound-off-icon" viewBox="0 0 24 24" aria-hidden="true">
            <polygon points="4,9 9,9 14,4.5 14,19.5 9,15 4,15"></polygon>
            <line x1="17" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"></line>
            <line x1="22" y1="9" x2="17" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"></line>
          </svg>
        </button>

        <button class="hud-btn hud-btn-wide" id="specimen-btn" type="button" aria-label="글자체 견본 보기">
          <canvas id="specimen-btn-canvas"></canvas>
        </button>
      </div>
    </div>
  `;

  const stageCanvas = rootEl.querySelector('#stage-canvas');
  const canvasShell = rootEl.querySelector('#canvas-shell');
  const hudEl = rootEl.querySelector('#hud');
  const playBtn = rootEl.querySelector('#play-btn');
  const playIcon = rootEl.querySelector('#play-icon');
  const pauseIcon = rootEl.querySelector('#pause-icon');
  const timelineWrap = rootEl.querySelector('#timeline-wrap');
  const timelineFill = rootEl.querySelector('#timeline-fill');
  const timelineThumb = rootEl.querySelector('#timeline-thumb');
  const timecodeCanvas = rootEl.querySelector('#timecode-canvas');
  const aspectBtn = rootEl.querySelector('#aspect-btn');
  const aspectCanvas = rootEl.querySelector('#aspect-canvas');
  const muteBtn = rootEl.querySelector('#mute-btn');
  const soundOnIcon = rootEl.querySelector('#sound-on-icon');
  const soundOffIcon = rootEl.querySelector('#sound-off-icon');
  const specimenBtn = rootEl.querySelector('#specimen-btn');
  const specimenBtnCanvas = rootEl.querySelector('#specimen-btn-canvas');

  const audio = new NightAudioEngine();
  const ctx = stageCanvas.getContext('2d');

  let currentT = params.initialT;
  let isPlaying = !params.hasT; // ?t=... opens paused at that exact moment!
  let aspectMode = params.aspectMode;
  let isScrubbing = false;
  let lastWallTime = performance.now();
  let rafId = null;
  let viewW = 1280;
  let viewH = 720;
  let isPortrait = false;
  let lastHudLight = null;
  let lastTimecodeTen = -1;

  function computeCanvasSize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let cw = vw;
    let ch = vh;

    if (aspectMode === '16:9') {
      const target = 16 / 9;
      if (vw / vh > target) {
        ch = vh;
        cw = Math.round(vh * target);
      } else {
        cw = vw;
        ch = Math.round(vw / target);
      }
      isPortrait = false;
    } else if (aspectMode === '9:16') {
      const target = 9 / 16;
      if (vw / vh > target) {
        ch = vh;
        cw = Math.round(vh * target);
      } else {
        cw = vw;
        ch = Math.round(vw / target);
      }
      isPortrait = true;
    } else {
      cw = vw;
      ch = vh;
      isPortrait = vh > vw;
    }

    viewW = Math.max(240, cw);
    viewH = Math.max(240, ch);

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    stageCanvas.width = Math.round(viewW * dpr);
    stageCanvas.height = Math.round(viewH * dpr);
    stageCanvas.style.width = `${viewW}px`;
    stageCanvas.style.height = `${viewH}px`;
    canvasShell.style.width = `${viewW}px`;
    canvasShell.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateHud(force = false) {
    const pct = (currentT / DURATION) * 100;
    timelineFill.style.width = `${pct.toFixed(3)}%`;
    timelineThumb.style.left = `${pct.toFixed(3)}%`;
    timelineWrap.setAttribute('aria-valuenow', currentT.toFixed(1));

    playIcon.classList.toggle('is-hidden', isPlaying);
    pauseIcon.classList.toggle('is-hidden', !isPlaying);

    const isLight = currentT >= 51.8;
    const ten = Math.round(currentT * 10);
    if (force || isLight !== lastHudLight) {
      hudEl.classList.toggle('is-light', isLight);
      document.body.style.background = isLight ? PALETTE.PAPER : PALETTE.NIGHT;
      drawAspectBadge(aspectCanvas, aspectMode, isLight);
      drawSpecimenBtnCanvas(specimenBtnCanvas, isLight);
      lastHudLight = isLight;
      lastTimecodeTen = -1;
    }
    if (force || ten !== lastTimecodeTen) {
      drawVectorTimecode(timecodeCanvas, currentT, isLight);
      lastTimecodeTen = ten;
    }
  }

  function renderCurrentFrame() {
    renderScene(ctx, currentT, viewW, viewH, isPortrait);
    updateHud();
  }

  function setPlaying(nextPlaying) {
    if (nextPlaying && currentT >= DURATION - 0.02) {
      currentT = 0;
    }
    isPlaying = nextPlaying;
    lastWallTime = performance.now();
    if (isPlaying) {
      audio.start(currentT);
    } else {
      audio.pause();
    }
    updateHud(true);
  }

  function seekTo(newT, fromScrub = false) {
    currentT = Math.max(0, Math.min(DURATION, newT));
    if (!fromScrub && isPlaying) {
      audio.seek(currentT);
    }
    renderCurrentFrame();
  }

  function tick(now) {
    if (isPlaying && !isScrubbing) {
      const dt = Math.min(0.1, (now - lastWallTime) / 1000);
      currentT += dt;
      if (currentT >= DURATION) {
        currentT = DURATION;
        isPlaying = false;
        audio.pause();
      }
      renderCurrentFrame();
    }
    lastWallTime = now;
    rafId = requestAnimationFrame(tick);
  }

  // Controls event listeners
  playBtn.addEventListener('click', () => {
    setPlaying(!isPlaying);
  });

  // Also unlock WebAudio cleanly on first user interaction anywhere if auto-playing
  const unlockAudioOnce = () => {
    if (isPlaying && !audio.isPlaying) {
      audio.start(currentT);
    }
    window.removeEventListener('pointerdown', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce);

  // Scrubber pointer drag
  function clientXToTime(clientX) {
    const rect = timelineWrap.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return frac * DURATION;
  }

  timelineWrap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    isScrubbing = true;
    timelineWrap.setPointerCapture(e.pointerId);
    if (isPlaying) audio.pause();
    seekTo(clientXToTime(e.clientX), true);
  });

  timelineWrap.addEventListener('pointermove', (e) => {
    if (!isScrubbing) return;
    seekTo(clientXToTime(e.clientX), true);
  });

  const endScrub = () => {
    if (!isScrubbing) return;
    isScrubbing = false;
    lastWallTime = performance.now();
    if (isPlaying) {
      audio.start(currentT);
    }
  };
  timelineWrap.addEventListener('pointerup', endScrub);
  timelineWrap.addEventListener('pointercancel', endScrub);

  aspectBtn.addEventListener('click', () => {
    aspectMode = aspectMode === 'auto' ? '16:9' : aspectMode === '16:9' ? '9:16' : 'auto';
    computeCanvasSize();
    updateHud(true);
    renderCurrentFrame();
  });

  muteBtn.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    soundOnIcon.classList.toggle('is-hidden', audio.muted);
    soundOffIcon.classList.toggle('is-hidden', !audio.muted);
  });

  specimenBtn.addEventListener('click', () => {
    audio.pause();
    onOpenSpecimen();
  });

  // Keyboard shortcuts
  const onKeyDown = (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!isPlaying);
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      seekTo(currentT - (e.shiftKey ? 3.0 : 0.5));
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      seekTo(currentT + (e.shiftKey ? 3.0 : 0.5));
    } else if (e.code === 'Digit0') {
      seekTo(0);
    } else if (e.code === 'KeyM') {
      muteBtn.click();
    } else if (e.code === 'KeyR') {
      aspectBtn.click();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const onResize = () => {
    computeCanvasSize();
    renderCurrentFrame();
  };
  window.addEventListener('resize', onResize);

  // Expose deterministic inspection API on window for automated verification
  window.__NATJA__ = {
    seek: (sec) => {
      isPlaying = false;
      audio.pause();
      seekTo(sec, true);
    },
    setAspect: (mode) => {
      aspectMode = mode;
      computeCanvasSize();
      updateHud(true);
      renderCurrentFrame();
    },
    getState: () => ({ t: currentT, isPlaying, aspectMode, isPortrait, viewW, viewH }),
  };

  computeCanvasSize();
  renderCurrentFrame();
  updateHud(true);
  rafId = requestAnimationFrame(tick);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    audio.pause();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointerdown', unlockAudioOnce);
  };
}

function bootstrap() {
  const rootEl = document.getElementById('app');
  const params = parseParams();
  let cleanup = null;

  function openSpecimen() {
    if (cleanup) cleanup();
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('specimen', '1');
      url.searchParams.delete('t');
      window.history.replaceState({}, '', url.toString());
    } catch (_) {}
    cleanup = mountSpecimenView(rootEl, openFilm);
  }

  function openFilm(overrideParams) {
    if (cleanup) cleanup();
    const p = overrideParams || { ...parseParams(), specimen: false };
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('specimen');
      window.history.replaceState({}, '', url.toString());
    } catch (_) {}
    cleanup = mountFilmView(rootEl, p, openSpecimen);
  }

  if (params.specimen) {
    cleanup = mountSpecimenView(rootEl, () => openFilm({ specimen: false, hasT: false, initialT: 0, aspectMode: 'auto', hideHud: false }));
  } else {
    cleanup = mountFilmView(rootEl, params, openSpecimen);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
