// Main interactive loop controller:
// - Continuous 90-second seamless infinite zoom playback
// - Smooth scroll (wheel + touch + timeline drag) with inertia & gentle auto-resume on release
// - `?t=40` opens frozen at exact timestamp t=40.000s
// - `?verify=1` runs the 0.1s-interval 900-frame continuity & loop-seam verification suite
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;

  function boot() {
    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d', { alpha: false });

    const hudEl = document.getElementById('hud');
    const stKoEl = document.getElementById('hud-station-ko');
    const stEnEl = document.getElementById('hud-station-en');
    const scalePowEl = document.getElementById('hud-scale-pow');
    const scalePhysEl = document.getElementById('hud-scale-phys');
    const timeEl = document.getElementById('hud-time');
    const fillEl = document.getElementById('hud-timeline-fill');
    const knobEl = document.getElementById('hud-timeline-knob');
    const timelineEl = document.getElementById('hud-timeline');
    const playBtn = document.getElementById('btn-play');
    const soundBtn = document.getElementById('btn-sound');
    const verifyBtn = document.getElementById('btn-verify');
    const closeVerifyBtn = document.getElementById('btn-verify-close');
    const verifyOverlay = document.getElementById('verify-overlay');

    // Parse query parameters (?t=40, ?verify=1)
    const params = new URLSearchParams(global.location.search || '');
    const verifyMode = params.get('verify') === '1' || params.get('verify') === 'true';
    const tParamRaw = params.get('t');
    const hasTParam = tParamRaw !== null && tParamRaw !== '' && !Number.isNaN(parseFloat(tParamRaw));

    let currentT = hasTParam ? M.mod(parseFloat(tParamRaw), OZ.DURATION) : 0.0;
    let paused = hasTParam || verifyMode;
    let manualFrozen = hasTParam || verifyMode; // user clicked pause or opened with ?t=
    let scrollVelocity = 0.0; // seconds of timeline per second
    let timeSinceInput = 99.0; // seconds since last wheel/touch interaction
    let autoBlend = paused ? 0.0 : 1.0; // smoothly blends 0 -> 1 when hands leave scroll!
    let isDraggingTimeline = false;
    let touchLastY = null;
    let audioAutoTried = false;

    let viewW = global.innerWidth || 1280;
    let viewH = global.innerHeight || 720;

    function resize() {
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      viewW = Math.max(320, global.innerWidth || 1280);
      viewH = Math.max(200, global.innerHeight || 720);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    global.addEventListener('resize', () => {
      resize();
      renderNow();
    });

    function formatTime(tSec) {
      const m = Math.floor(tSec / 60);
      const s = tSec - m * 60;
      const sStr = s < 10 ? `0${s.toFixed(1)}` : s.toFixed(1);
      return `0${m}:${sStr}`;
    }

    function updateHUD() {
      const u = M.timeToLogScale(currentT);
      const st = M.getActiveStation(u);
      stKoEl.textContent = st.ko;
      stEnEl.textContent = st.en;
      scalePowEl.textContent = `10^${u.toFixed(2)}×`;
      scalePhysEl.textContent = M.formatPhysicalScale(u);
      timeEl.textContent = `${formatTime(currentT)} / 01:30.0`;
      const pct = (currentT / OZ.DURATION) * 100;
      fillEl.style.width = `${pct.toFixed(3)}%`;
      knobEl.style.left = `${pct.toFixed(3)}%`;
      playBtn.textContent = paused ? '▶ 재생' : '⏸ 정지';
      playBtn.classList.toggle('active', !paused);
      soundBtn.textContent = OZ.Audio.enabled ? '🔊 소리 켬' : '🔇 소리 끔';
      soundBtn.classList.toggle('active', OZ.Audio.enabled);
    }

    function renderNow() {
      OZ.Renderer.renderFrame(ctx, viewW, viewH, currentT);
      updateHUD();
      const u = M.timeToLogScale(currentT);
      OZ.Audio.update(currentT, u, paused && Math.abs(scrollVelocity) < 0.05);
      // Expose live state for inspection / debugging
      global.__oneTakeState = {
        t: +currentT.toFixed(4),
        u: +u.toFixed(4),
        scale: `10^${u.toFixed(2)}`,
        paused,
        autoBlend: +autoBlend.toFixed(3),
        scrollVelocity: +scrollVelocity.toFixed(3),
      };
    }

    function tryUnlockAudioOnce() {
      if (audioAutoTried || verifyMode) return;
      audioAutoTried = true;
      if (!OZ.Audio.enabled) {
        OZ.Audio.setEnabled(true);
        updateHUD();
      }
    }

    // --- Wheel Scroll: direct forward/backward navigation with smooth inertia & auto-resume ---
    global.addEventListener('wheel', (ev) => {
      // Allow scrolling inside verify report panel when open
      if (!verifyOverlay.classList.contains('hidden') && verifyOverlay.contains(ev.target)) {
        return;
      }
      ev.preventDefault();
      tryUnlockAudioOnce();

      let dy = ev.deltaY;
      if (ev.deltaMode === 1) dy *= 18;
      else if (ev.deltaMode === 2) dy *= 320;

      // Responsive direct scrubbing impulse + inertial glide
      const impulse = M.clamp(dy * 0.0085, -3.5, 3.5);
      currentT = M.mod(currentT + impulse * 0.25, OZ.DURATION);
      scrollVelocity = M.clamp(scrollVelocity * 0.55 + impulse * 3.8, -18, 18);
      timeSinceInput = 0.0;
      autoBlend = 0.0;

      if (paused && !manualFrozen) {
        paused = false;
      }
      renderNow();
    }, { passive: false });

    // --- Touch vertical swipe scrubbing ---
    canvas.addEventListener('touchstart', (ev) => {
      if (ev.touches.length === 1) {
        tryUnlockAudioOnce();
        touchLastY = ev.touches[0].clientY;
        timeSinceInput = 0;
        autoBlend = 0;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (ev) => {
      if (ev.touches.length === 1 && touchLastY !== null) {
        ev.preventDefault();
        const y = ev.touches[0].clientY;
        const dy = touchLastY - y;
        touchLastY = y;
        const deltaT = dy * 0.032;
        currentT = M.mod(currentT + deltaT, OZ.DURATION);
        scrollVelocity = M.clamp(deltaT * 20, -14, 14);
        timeSinceInput = 0;
        autoBlend = 0;
        renderNow();
      }
    }, { passive: false });

    canvas.addEventListener('touchend', () => {
      touchLastY = null;
    });

    // --- Timeline Scrubber ---
    function scrubFromClientX(clientX) {
      const rect = timelineEl.getBoundingClientRect();
      const frac = M.clamp((clientX - rect.left) / rect.width, 0, 1);
      currentT = M.mod(frac * OZ.DURATION, OZ.DURATION);
      scrollVelocity = 0;
      timeSinceInput = 0;
      autoBlend = 0;
      renderNow();
    }

    timelineEl.addEventListener('pointerdown', (ev) => {
      tryUnlockAudioOnce();
      isDraggingTimeline = true;
      timelineEl.setPointerCapture(ev.pointerId);
      scrubFromClientX(ev.clientX);
    });
    timelineEl.addEventListener('pointermove', (ev) => {
      if (!isDraggingTimeline) return;
      scrubFromClientX(ev.clientX);
    });
    timelineEl.addEventListener('pointerup', (ev) => {
      if (!isDraggingTimeline) return;
      isDraggingTimeline = false;
      try { timelineEl.releasePointerCapture(ev.pointerId); } catch (_) {}
      timeSinceInput = 0;
    });

    // --- Buttons & Keyboard Shortcuts ---
    playBtn.addEventListener('click', () => {
      tryUnlockAudioOnce();
      paused = !paused;
      manualFrozen = paused;
      if (!paused) {
        autoBlend = 0.2;
        timeSinceInput = 0.5;
      }
      renderNow();
    });

    soundBtn.addEventListener('click', () => {
      audioAutoTried = true;
      OZ.Audio.toggle();
      updateHUD();
    });

    verifyBtn.addEventListener('click', () => {
      paused = true;
      manualFrozen = true;
      OZ.Verify.runVerification((tSel) => {
        currentT = M.mod(tSel, OZ.DURATION);
        renderNow();
      });
    });

    closeVerifyBtn.addEventListener('click', () => {
      verifyOverlay.classList.add('hidden');
    });

    global.addEventListener('keydown', (ev) => {
      if (ev.code === 'Space') {
        ev.preventDefault();
        tryUnlockAudioOnce();
        paused = !paused;
        manualFrozen = paused;
        if (!paused) {
          autoBlend = 0.25;
          timeSinceInput = 0.5;
        }
        renderNow();
      } else if (ev.code === 'ArrowRight') {
        ev.preventDefault();
        currentT = M.mod(currentT + 0.5, OZ.DURATION);
        scrollVelocity = 0;
        timeSinceInput = 0;
        autoBlend = 0;
        renderNow();
      } else if (ev.code === 'ArrowLeft') {
        ev.preventDefault();
        currentT = M.mod(currentT - 0.5, OZ.DURATION);
        scrollVelocity = 0;
        timeSinceInput = 0;
        autoBlend = 0;
        renderNow();
      } else if (ev.key === 'm' || ev.key === 'M') {
        audioAutoTried = true;
        OZ.Audio.toggle();
        updateHUD();
      } else if (ev.key === 'h' || ev.key === 'H') {
        hudEl.classList.toggle('hud-hidden');
      } else if (ev.key === 'v' || ev.key === 'V') {
        paused = true;
        manualFrozen = true;
        OZ.Verify.runVerification((tSel) => {
          currentT = M.mod(tSel, OZ.DURATION);
          renderNow();
        });
      }
    });

    // --- Animation Loop ---
    let lastPerf = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.0, (now - lastPerf) * 0.001));
      lastPerf = now;

      let needsRender = false;

      if (!isDraggingTimeline) {
        timeSinceInput += dt;

        // Exponential decay of user scroll inertia
        if (Math.abs(scrollVelocity) > 0.004) {
          currentT = M.mod(currentT + scrollVelocity * dt, OZ.DURATION);
          scrollVelocity *= Math.exp(-dt * 4.8);
          needsRender = true;
        } else {
          scrollVelocity = 0;
        }

        // Smooth return to autoplay once hands leave scroll!
        if (!paused) {
          if (timeSinceInput > 0.22) {
            const ramp = M.smoothstep(0.22, 1.35, timeSinceInput);
            autoBlend = Math.max(autoBlend, ramp);
          }
          const autoStep = dt * autoBlend;
          if (autoStep > 0) {
            currentT = M.mod(currentT + autoStep, OZ.DURATION);
            needsRender = true;
          }
        }
      }

      if (needsRender) {
        renderNow();
      } else {
        // Keep Web Audio smoothly aligned even when paused
        OZ.Audio.update(currentT, M.timeToLogScale(currentT), true);
      }

      requestAnimationFrame(tick);
    }

    // Synchronous initial frame render (ensures ?t=40 is immediately visible on load!)
    renderNow();

    if (verifyMode) {
      OZ.Verify.runVerification((tSel) => {
        currentT = M.mod(tSel, OZ.DURATION);
        renderNow();
      });
    }

    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
