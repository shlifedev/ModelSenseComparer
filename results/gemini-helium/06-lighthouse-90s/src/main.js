/* Main entry & playback controller.
 * Supports: play/pause, timeline scrub (with shot boundary ticks), 0.25x-2x speed,
 * H key HUD hide, ?t=47.3 paused frame jump, and ?verify=1 automated check mode.
 */
(function (root) {
  'use strict';

  const T = root.LH.Timeline;
  const Renderer = root.LH.Renderer;
  const AudioEngine = root.LH.Audio;
  const Verify = root.LH.Verify;

  function fmtTime(sec) {
    const s = T.clamp(sec, 0, T.DURATION);
    const mins = Math.floor(s / 60);
    const rem = s - mins * 60;
    return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
  }

  function showError(msg) {
    const el = document.getElementById('errorBanner');
    if (el) {
      el.textContent = msg;
      el.style.display = 'block';
    }
    console.error(msg);
  }

  function boot() {
    const params = new URLSearchParams(window.location.search);
    const hasTParam = params.has('t');
    const verifyMode = params.get('verify') === '1';
    const initialT = hasTParam ? T.clamp(parseFloat(params.get('t')) || 0, 0, T.DURATION) : 0.0;

    const canvas = document.getElementById('glCanvas');
    const btnPlay = document.getElementById('btnPlay');
    const btnMute = document.getElementById('btnMute');
    const btnHide = document.getElementById('btnHide');
    const timeNow = document.getElementById('timeNow');
    const shotTitle = document.getElementById('shotTitle');
    const shotLens = document.getElementById('shotLens');
    const emotionPill = document.getElementById('emotionPill');
    const timelineWrap = document.getElementById('timelineWrap');
    const timelineFill = document.getElementById('timelineFill');
    const timelineThumb = document.getElementById('timelineThumb');
    const timelineMarkers = document.getElementById('timelineMarkers');
    const timelineHover = document.getElementById('timelineHover');
    const speedBtns = Array.from(document.querySelectorAll('[data-speed]'));
    const verifyOverlay = document.getElementById('verifyOverlay');

    let renderer;
    try {
      renderer = new Renderer(canvas);
    } catch (e) {
      showError(String(e && e.message ? e.message : e));
      if (verifyMode) {
        window.__verify = {
          done: true,
          checks: [{ name: 'WebGL2 초기화', pass: false, measured: String(e), expected: 'WebGL2 지원' }]
        };
      }
      return;
    }

    const audio = new AudioEngine();
    root.__lh = { renderer, timeline: T, audio }; // lightweight inspection hook

    // Build shot boundary markers along timeline
    for (let i = 1; i < T.SHOTS.length; i++) {
      const sh = T.SHOTS[i];
      const tick = document.createElement('div');
      tick.className = 'shot-tick' + (sh.id === 7 ? ' ignition' : '');
      tick.style.left = `${(sh.start / T.DURATION) * 100}%`;
      tick.title = `Shot ${sh.id} (${sh.start}s): ${sh.title}`;
      timelineMarkers.appendChild(tick);
    }

    // Responsive 16:9 canvas sizing capped at crisp 1920x1080
    function fitCanvas() {
      if (verifyMode) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetAspect = 16 / 9;
      let cw = vw * dpr;
      let ch = vh * dpr;
      // Preserve clean viewport aspect up to 1920x1080 pixels
      if (cw > 1920) { const s = 1920 / cw; cw *= s; ch *= s; }
      if (ch > 1080) { const s = 1080 / ch; cw *= s; ch *= s; }
      // Avoid tiny blurry canvas on weird windows while keeping exact aspect
      if (Math.abs(vw / vh - targetAspect) < 0.01) {
        canvas.style.width = '100vw';
        canvas.style.height = '100vh';
      } else {
        canvas.style.width = '100vw';
        canvas.style.height = '100vh';
      }
      renderer.resize(Math.round(cw), Math.round(ch));
    }

    let currentT = initialT;
    let playing = !hasTParam && !verifyMode;
    let speed = 1.0;
    let lastNow = performance.now();
    let scrubbing = false;
    let hudHidden = false;

    function updateHUD(frame) {
      const pct = (currentT / T.DURATION) * 100;
      timelineFill.style.width = `${pct}%`;
      timelineThumb.style.left = `${pct}%`;
      timeNow.textContent = fmtTime(currentT);
      const sh = frame.cam.shot;
      shotTitle.textContent = `S${sh.id} · ${sh.title}`;
      shotLens.textContent = `${sh.lensMm}mm`;
      emotionPill.textContent = sh.emotion;
      emotionPill.dataset.emotion = sh.emotionKey;
      btnPlay.textContent = playing ? '정지' : '재생';
      btnMute.textContent = audio.muted ? '음소거' : '소리';
    }

    function renderAt(t) {
      currentT = T.clamp(t, 0, T.DURATION);
      const frame = renderer.render(currentT);
      updateHUD(frame);
      if (playing) audio.update(currentT);
      return frame;
    }

    function setPlaying(next) {
      playing = Boolean(next);
      lastNow = performance.now();
      if (playing) {
        if (currentT >= T.DURATION - 0.01) currentT = 0.0;
        audio.start(currentT, speed);
      } else {
        audio.stop();
      }
      updateHUD(T.evaluateFrame(currentT));
    }

    function setSpeed(next) {
      speed = next;
      for (const b of speedBtns) {
        b.classList.toggle('active', Number(b.dataset.speed) === speed);
      }
      if (playing) audio.start(currentT, speed);
    }

    function setHudHidden(hidden) {
      hudHidden = Boolean(hidden);
      document.body.classList.toggle('hud-hidden', hudHidden);
    }

    function seekFromClientX(clientX) {
      const rect = timelineWrap.getBoundingClientRect();
      const frac = T.clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      const nextT = frac * T.DURATION;
      renderAt(nextT);
      if (playing && !scrubbing) audio.start(currentT, speed);
    }

    // Event bindings
    btnPlay.addEventListener('click', () => setPlaying(!playing));
    btnMute.addEventListener('click', () => {
      audio.ensureContext();
      audio.setMuted(!audio.muted);
      if (playing && !audio.active) audio.start(currentT, speed);
      updateHUD(T.evaluateFrame(currentT));
    });
    btnHide.addEventListener('click', () => setHudHidden(!hudHidden));

    for (const b of speedBtns) {
      b.addEventListener('click', () => setSpeed(Number(b.dataset.speed)));
    }

    timelineWrap.addEventListener('pointerdown', (e) => {
      scrubbing = true;
      timelineWrap.setPointerCapture(e.pointerId);
      audio.stop();
      seekFromClientX(e.clientX);
    });
    timelineWrap.addEventListener('pointermove', (e) => {
      const rect = timelineWrap.getBoundingClientRect();
      const frac = T.clamp((e.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      const hT = frac * T.DURATION;
      const sh = T.getShotAt(hT).shot;
      timelineHover.style.left = `${frac * 100}%`;
      timelineHover.textContent = `${fmtTime(hT)} · S${sh.id} ${sh.emotion} · ${sh.title}`;
      if (scrubbing) seekFromClientX(e.clientX);
    });
    const endScrub = () => {
      if (!scrubbing) return;
      scrubbing = false;
      if (playing) audio.start(currentT, speed);
    };
    timelineWrap.addEventListener('pointerup', endScrub);
    timelineWrap.addEventListener('pointercancel', endScrub);

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying(!playing);
      } else if (e.key === 'h' || e.key === 'H') {
        setHudHidden(!hudHidden);
      } else if (e.code === 'ArrowRight') {
        renderAt(currentT + 1.5);
        if (playing) audio.start(currentT, speed);
      } else if (e.code === 'ArrowLeft') {
        renderAt(currentT - 1.5);
        if (playing) audio.start(currentT, speed);
      }
    });

    window.addEventListener('resize', () => {
      fitCanvas();
      renderAt(currentT);
    });

    // Expose deterministic jump hook for automated inspection
    root.__lh.renderAt = renderAt;

    // Kick off!
    if (verifyMode) {
      setHudHidden(true);
      Verify.runVerify(renderer, verifyOverlay).catch(err => {
        showError('Verify failed: ' + (err && err.stack ? err.stack : err));
        window.__verify = {
          done: true,
          checks: [{ name: '검증 실행 오류', pass: false, measured: String(err), expected: '정상 완료' }]
        };
      });
      return;
    }

    fitCanvas();
    renderAt(currentT);

    // Note: WebAudio requires user gesture in browsers; clicking Play or anywhere on canvas starts audio gracefully
    const unlockOnce = () => {
      if (playing && !audio.active) {
        audio.start(currentT, speed);
      }
      window.removeEventListener('pointerdown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });

    function tick(now) {
      const dt = Math.min((now - lastNow) * 0.001, 0.1);
      lastNow = now;
      if (playing && !scrubbing) {
        currentT += dt * speed;
        if (currentT >= T.DURATION) {
          currentT = T.DURATION;
          playing = false;
          audio.stop();
        }
        renderAt(currentT);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener('DOMContentLoaded', boot);
})(window);
