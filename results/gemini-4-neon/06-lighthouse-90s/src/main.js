// Entry point: player state, timeline scrubbing with shot boundaries, 0.25x-2x speed,
// H to toggle UI, ?t=<sec> frozen timestamp mode, and ?verify=1 automated verification.
(() => {
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('glcanvas');
  const btnPlay = document.getElementById('btn-play');
  const btnMute = document.getElementById('btn-mute');
  const btnHide = document.getElementById('btn-hide');
  const speedSlider = document.getElementById('speed-slider');
  const speedVal = document.getElementById('speed-val');
  const timeReadout = document.getElementById('time-readout');
  const shotPill = document.getElementById('shot-pill');
  const timelineWrap = document.getElementById('timeline-wrap');
  const timelineTrack = document.getElementById('timeline-track');
  const timelineFill = document.getElementById('timeline-fill');
  const timelineThumb = document.getElementById('timeline-thumb');

  const params = new URLSearchParams(window.location.search);
  const verifyMode = params.get('verify') === '1';
  const tParamRaw = params.get('t');
  const hasExplicitT = tParamRaw !== null && tParamRaw !== '' && !Number.isNaN(Number(tParamRaw));
  const initialT = hasExplicitT ? Math3D.clamp(Number(tParamRaw), 0, Timeline.DURATION) : 0.0;

  let renderer;
  try {
    renderer = Renderer.create(canvas);
  } catch (err) {
    stage.innerHTML = `<div style="padding:24px;color:#fca5a5;font-family:monospace;">WebGL2 Error: ${err.message}</div>`;
    return;
  }

  // Render at true 1920x1080 backing buffer (16:9 full HD) for sharp cinema quality and exact 1080p verification
  function syncCanvasResolution() {
    renderer.resize(1920, 1080);
  }
  syncCanvasResolution();

  const audio = AudioEngine.create();

  // Populate shot boundary ticks along the timeline track
  for (let i = 1; i < Timeline.SHOTS.length; i++) {
    const shot = Timeline.SHOTS[i];
    const tick = document.createElement('div');
    tick.className = 'shot-tick';
    tick.style.left = `${(shot.start / Timeline.DURATION) * 100}%`;
    tick.title = `Shot ${shot.id} (${shot.start}s) · ${shot.lensMm}mm`;
    timelineTrack.appendChild(tick);
  }

  let currentT = initialT;
  // Auto-play by default unless ?t=... (paused exact freeze frame!) or ?verify=1
  let playing = !hasExplicitT && !verifyMode;
  let playbackRate = 1.0;
  let dragging = false;
  let lastRafMs = null;

  function formatTime(sec) {
    const s = Math3D.clamp(sec, 0, Timeline.DURATION);
    const totalTenths = Math.round(s * 10);
    const m = Math.floor(totalTenths / 600);
    const remTenths = totalTenths - m * 600;
    const whole = Math.floor(remTenths / 10);
    const tenths = remTenths % 10;
    return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
  }

  function updateUI(state) {
    const pct = (state.t / Timeline.DURATION) * 100;
    timelineFill.style.width = `${pct}%`;
    timelineThumb.style.left = `${pct}%`;
    timeReadout.textContent = `${formatTime(state.t)} / 01:30.0`;
    shotPill.textContent = `S${String(state.camera.shot.id).padStart(2, '0')} · ${state.camera.shot.lensMm}mm`;
    btnPlay.textContent = playing ? 'Pause' : 'Play';
    btnMute.textContent = audio.isMuted() ? 'Muted' : 'Sound';
    speedVal.textContent = `${playbackRate.toFixed(2)}×`;
  }

  function seekTo(t) {
    currentT = Math3D.clamp(t, 0, Timeline.DURATION);
    audio.onSeek(currentT);
    const state = renderer.render(currentT);
    updateUI(state);
    audio.update(currentT, playing, playbackRate, state);
  }

  function togglePlay() {
    audio.unlock();
    if (!playing && currentT >= Timeline.DURATION - 0.05) {
      currentT = 0;
      audio.onSeek(0);
    }
    playing = !playing;
    lastRafMs = null;
    const state = renderer.render(currentT);
    updateUI(state);
    audio.update(currentT, playing, playbackRate, state);
  }

  function toggleUI() {
    document.body.classList.toggle('ui-hidden');
  }

  // Event bindings
  btnPlay.addEventListener('click', togglePlay);
  canvas.addEventListener('click', () => {
    if (!verifyMode) togglePlay();
  });

  btnMute.addEventListener('click', () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    btnMute.textContent = audio.isMuted() ? 'Muted' : 'Sound';
  });

  btnHide.addEventListener('click', toggleUI);

  speedSlider.addEventListener('input', () => {
    playbackRate = Math3D.clamp(parseFloat(speedSlider.value) || 1.0, 0.25, 2.0);
    speedVal.textContent = `${playbackRate.toFixed(2)}×`;
    audio.onSeek(currentT);
  });

  function pointerToTime(e) {
    const rect = timelineTrack.getBoundingClientRect();
    const ratio = Math3D.clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    return ratio * Timeline.DURATION;
  }

  timelineWrap.addEventListener('pointerdown', (e) => {
    audio.unlock();
    dragging = true;
    timelineWrap.setPointerCapture(e.pointerId);
    seekTo(pointerToTime(e));
  });

  timelineWrap.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    seekTo(pointerToTime(e));
  });

  timelineWrap.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    try { timelineWrap.releasePointerCapture(e.pointerId); } catch (_) {}
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      toggleUI();
    } else if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekTo(currentT - (e.shiftKey ? 3.0 : 0.75));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekTo(currentT + (e.shiftKey ? 3.0 : 0.75));
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      btnMute.textContent = audio.isMuted() ? 'Muted' : 'Sound';
    }
  });

  // Expose minimal clean debug handle for automated checks & external inspection
  window.__lighthouse = {
    renderAt: (t) => {
      playing = false;
      currentT = Math3D.clamp(t, 0, Timeline.DURATION);
      const st = renderer.render(currentT);
      updateUI(st);
      return st;
    },
    getTime: () => currentT,
    isPlaying: () => playing,
    getShots: () => Timeline.SHOTS,
    setSpeed: (s) => {
      playbackRate = Math3D.clamp(s, 0.25, 2.0);
      speedSlider.value = String(playbackRate);
      speedVal.textContent = `${playbackRate.toFixed(2)}×`;
    },
  };

  // Initial render (immediate crisp frame for ?t=47.3 or t=0)
  const initState = renderer.render(currentT);
  updateUI(initState);

  if (verifyMode) {
    document.body.classList.add('ui-hidden');
    Verifier.run(renderer, stage);
    return;
  }

  // Main deterministic animation loop
  function frame(nowMs) {
    if (playing && !dragging) {
      if (lastRafMs !== null) {
        const dt = Math.min(0.1, Math.max(0, (nowMs - lastRafMs) / 1000)) * playbackRate;
        currentT += dt;
        if (currentT >= Timeline.DURATION) {
          currentT = Timeline.DURATION;
          playing = false;
        }
      }
      lastRafMs = nowMs;
      const st = renderer.render(currentT);
      updateUI(st);
      audio.update(currentT, playing, playbackRate, st);
    } else {
      lastRafMs = null;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
