/*
 * Main runtime shell for 「낱자로 내리는 밤」
 * Supports:
 *   - ?t=23.5           (opens paused at exact timestamp, deterministic frame!)
 *   - ?specimen=1       (opens custom typeface specimen view)
 *   - ?aspect=9x16|16x9 (force aspect staging for judging)
 *   - Play / Pause / Timeline scrubbing / Mute / Aspect switch / Specimen link
 *   - Zero external requests, runs cleanly over file:// double-click!
 */

import { DURATION, BEAT_SEC, NocturnalAudio } from './audio.js';
import { PALETTE, renderFrame } from './scenes.js';
import { drawText } from './font-engine.js';
import { mountSpecimen } from './specimen.js';

function formatTime(sec) {
  const s = Math.max(0, Math.min(DURATION, sec));
  const whole = Math.floor(s);
  const tenths = Math.floor((s - whole) * 10);
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}.${tenths}`;
}

function mountPlayer(root, params) {
  const rawT = params.get('t');
  const hasExplicitT = rawT !== null && rawT !== '' && Number.isFinite(parseFloat(rawT));
  let currentT = hasExplicitT ? Math.max(0, Math.min(DURATION, parseFloat(rawT))) : 0;
  let playing = !hasExplicitT;
  let rafId = null;
  let lastPerf = 0;

  const aspParam = params.get('aspect');
  let aspectMode = aspParam === '9x16' ? 'portrait' : aspParam === '16x9' ? 'landscape' : 'auto';

  const audio = new NocturnalAudio();
  // Start silent-pending until first user gesture unlocks AudioContext; unmuted by default!
  let muted = false;

  root.innerHTML = '';
  root.className = 'player-root';

  const stage = document.createElement('div');
  stage.className = 'stage';
  const canvas = document.createElement('canvas');
  canvas.id = 'film-canvas';
  stage.appendChild(canvas);
  root.appendChild(stage);

  // Minimal hairline HUD (uses SVG icons + custom stroke timecode canvas — zero system fonts!)
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.className = 'hud';

  const playBtn = document.createElement('button');
  playBtn.id = 'btn-play';
  playBtn.type = 'button';
  playBtn.className = 'hud-btn';
  playBtn.setAttribute('aria-label', 'Play or Pause');

  const timeCanvas = document.createElement('canvas');
  timeCanvas.className = 'hud-time-canvas';
  timeCanvas.width = 188;
  timeCanvas.height = 36;
  timeCanvas.style.width = '94px';
  timeCanvas.style.height = '18px';

  const trackWrap = document.createElement('div');
  trackWrap.className = 'hud-track-wrap';
  const scrub = document.createElement('input');
  scrub.id = 'timeline-scrub';
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = String(DURATION);
  scrub.step = '0.02';
  scrub.value = String(currentT);
  scrub.setAttribute('aria-label', 'Timeline');
  // Subtle scene marker ticks along timeline (10s, 19.6s, 22.5s, 33.3s, 46.7s)
  const ticks = document.createElement('div');
  ticks.className = 'hud-ticks';
  [10.0, 19.55, 22.5, 33.333, 46.667].forEach((ts) => {
    const m = document.createElement('span');
    m.className = 'hud-tick';
    m.style.left = `${(ts / DURATION) * 100}%`;
    ticks.appendChild(m);
  });
  trackWrap.appendChild(ticks);
  trackWrap.appendChild(scrub);

  const audioBtn = document.createElement('button');
  audioBtn.id = 'btn-audio';
  audioBtn.type = 'button';
  audioBtn.className = 'hud-btn';
  audioBtn.setAttribute('aria-label', 'Toggle Audio');

  const aspectBtn = document.createElement('button');
  aspectBtn.id = 'btn-aspect';
  aspectBtn.type = 'button';
  aspectBtn.className = 'hud-btn hud-aspect';
  aspectBtn.setAttribute('aria-label', 'Aspect Ratio');

  const specLink = document.createElement('a');
  specLink.id = 'btn-specimen';
  specLink.href = '?specimen=1';
  specLink.className = 'hud-btn hud-spec';
  specLink.setAttribute('aria-label', 'Specimen');
  specLink.innerHTML = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5"/><rect x="9" y="2" width="5" height="5"/><rect x="2" y="9" width="5" height="5"/><path d="M9 11.5h5M11.5 9v5"/></svg>`;

  hud.appendChild(playBtn);
  hud.appendChild(timeCanvas);
  hud.appendChild(trackWrap);
  hud.appendChild(audioBtn);
  hud.appendChild(aspectBtn);
  hud.appendChild(specLink);
  root.appendChild(hud);

  const ctx = canvas.getContext('2d');
  const tCtx = timeCanvas.getContext('2d');
  tCtx.setTransform(2, 0, 0, 2, 0, 0);

  let cssW = 1280;
  let cssH = 720;

  function updateIcons() {
    playBtn.innerHTML = playing
      ? `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2.5" width="3.5" height="11"/><rect x="9.5" y="2.5" width="3.5" height="11"/></svg>`
      : `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><polygon points="3.5,2 13.5,8 3.5,14"/></svg>`;

    audioBtn.innerHTML = muted
      ? `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2.5 6h3l4-3.5v11l-4-3.5h-3z"/><path d="M12 5.5l3 5M15 5.5l-3 5"/></svg>`
      : `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2.5 6h3l4-3.5v11l-4-3.5h-3z"/><path d="M12 5.5c1 1.5 1 3.5 0 5M14 3.5c2 2.5 2 6.5 0 9"/></svg>`;

    aspectBtn.textContent = aspectMode === 'portrait' ? '9:16' : aspectMode === 'landscape' ? '16:9' : 'AUTO';
  }

  function resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (aspectMode === 'portrait') {
      const targetR = 9 / 16;
      if (vw / vh > targetR) {
        cssH = vh;
        cssW = Math.round(vh * targetR);
      } else {
        cssW = vw;
        cssH = Math.round(vw / targetR);
      }
    } else if (aspectMode === 'landscape') {
      const targetR = 16 / 9;
      if (vw / vh > targetR) {
        cssH = vh;
        cssW = Math.round(vh * targetR);
      } else {
        cssW = vw;
        cssH = Math.round(vw / targetR);
      }
    } else {
      cssW = vw;
      cssH = vh;
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function updateHudTheme() {
    const isDawn = currentT >= 47.0;
    hud.classList.toggle('hud-light', isDawn);
    root.style.background = isDawn ? PALETTE.HANJI : PALETTE.INK;
  }

  function drawTimecode() {
    tCtx.clearRect(0, 0, 94, 18);
    const col = currentT >= 47.0 ? PALETTE.INK : PALETTE.HANJI;
    drawText(tCtx, formatTime(currentT), 2, 3, 12.2, col, { tracking: 0.14, thicknessRatio: 0.105 });
  }

  function draw() {
    renderFrame(ctx, cssW, cssH, currentT, aspectMode);
    scrub.value = String(currentT);
    const pct = (currentT / DURATION) * 100;
    scrub.style.setProperty('--pct', `${pct}%`);
    drawTimecode();
    updateHudTheme();
    window.__BAMNATCHE_STATE__ = {
      t: Number(currentT.toFixed(4)),
      beat: Number((currentT / BEAT_SEC).toFixed(3)),
      playing,
      aspectMode,
      width: cssW,
      height: cssH,
    };
  }

  function setPlaying(next) {
    playing = next;
    if (playing) {
      if (currentT >= DURATION - 0.01) currentT = 0;
      lastPerf = performance.now();
      if (!muted) audio.start(currentT);
      scheduleLoop();
    } else {
      audio.pause();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
    updateIcons();
    draw();
  }

  function seekTo(sec) {
    currentT = Math.max(0, Math.min(DURATION, sec));
    if (playing && !muted) audio.seek(currentT);
    draw();
  }

  function scheduleLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    const step = (now) => {
      if (!playing) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.1, (now - lastPerf) / 1000);
      lastPerf = now;
      currentT += dt;
      if (currentT >= DURATION) {
        currentT = DURATION;
        draw();
        setPlaying(false);
        return;
      }
      audio.syncTime(currentT);
      draw();
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  // Events
  playBtn.addEventListener('click', () => setPlaying(!playing));
  canvas.addEventListener('click', () => setPlaying(!playing));

  let dragging = false;
  scrub.addEventListener('input', () => {
    dragging = true;
    seekTo(parseFloat(scrub.value));
  });
  scrub.addEventListener('change', () => {
    dragging = false;
    if (playing && !muted) audio.seek(currentT);
  });

  audioBtn.addEventListener('click', () => {
    muted = !muted;
    audio.setMuted(muted);
    if (!muted && playing) audio.start(currentT);
    updateIcons();
  });

  aspectBtn.addEventListener('click', () => {
    aspectMode = aspectMode === 'auto' ? 'landscape' : aspectMode === 'landscape' ? 'portrait' : 'auto';
    updateIcons();
    resize();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!playing);
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      seekTo(currentT - (e.shiftKey ? 1.0 : 0.1));
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      seekTo(currentT + (e.shiftKey ? 1.0 : 0.1));
    } else if (e.key === 'm' || e.key === 'M') {
      muted = !muted;
      audio.setMuted(muted);
      updateIcons();
    }
  });

  // Unlock audio cleanly on first gesture when playing without explicit ?t=
  const unlock = () => {
    if (playing && !muted && !audio.ctx) {
      audio.start(currentT);
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  window.addEventListener('resize', resize);
  window.__BAMNATCHE_SEEK__ = (t) => {
    setPlaying(false);
    seekTo(t);
  };
  window.__BAMNATCHE_PLAY__ = () => setPlaying(true);

  updateIcons();
  resize();
  if (playing && !dragging) {
    lastPerf = performance.now();
    scheduleLoop();
  }
}

export function bootstrap() {
  const root = document.getElementById('app');
  const params = new URLSearchParams(window.location.search);
  if (params.get('specimen') === '1') {
    mountSpecimen(root);
  } else {
    mountPlayer(root, params);
  }
}
