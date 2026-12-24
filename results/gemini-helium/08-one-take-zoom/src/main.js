/* ============================================================================
 * main.js — Master 90s One-Take Infinite Zoom Orchestrator.
 * Handles:
 *   - HiDPI canvas resizing (capped <= 2x DPR, smooth crisp output)
 *   - Exact periodic rendering at any time t (including t=90.0 === t=0.0)
 *   - Smooth scroll/touch scrubbing with automatic gentle resume after release
 *   - URL parameters: ?t=40 (starts paused at 40s), ?verify=1 (runs checks)
 *   - Minimalist hairline telemetry HUD & Web Audio sound toggle
 * ============================================================================ */
(function () {
  'use strict';

  const Z = window.ZoomApp;
  const {
    DURATION, LOG_SPAN, mod, smoothstep,
    timeToLog, timeToLogWrapped, timeToVelocity, fovMeters, formatDistance, stageForLog,
    drawCosmic, drawSolar, drawCityLayer, drawRoomAndEye,
    runVerification, Soundscape,
  } = Z;

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const hudScaleEl = document.getElementById('hud-scale');
  const hudExpEl = document.getElementById('hud-exp');
  const hudStageKo = document.getElementById('hud-stage-ko');
  const hudStageEn = document.getElementById('hud-stage-en');
  const hudTimeEl = document.getElementById('hud-time');
  const hudProgBar = document.getElementById('hud-progress-fill');
  const hudWrap = document.getElementById('hud');
  const btnPlay = document.getElementById('btn-play');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');
  const hintEl = document.getElementById('hint');

  const params = new URLSearchParams(window.location.search);
  const isVerify = params.get('verify') === '1';
  const tParamRaw = params.get('t');
  const hasTParam = tParamRaw !== null && tParamRaw !== '' && isFinite(Number(tParamRaw));

  let width = 1280;
  let height = 720;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(320, window.innerWidth);
    height = Math.max(240, window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', () => {
    resize();
    if (!isVerify) renderAtTime(currentTime, false);
  });
  resize();

  // Playback & interaction state
  let currentTime = hasTParam ? mod(Number(tParamRaw), DURATION) : 0.0;
  let paused = hasTParam || isVerify;
  let scrubVel = 0.0;        // manual scroll velocity (sec/sec)
  let lastInteractMs = -1e9; // timestamp of last wheel/touch interaction
  let lastFrameMs = performance.now();
  let autoResumeWeight = paused ? 0 : 1;

  const sound = new Soundscape();

  const SVG_PLAY = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
  const SVG_PAUSE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
  const SVG_MUTE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';
  const SVG_SOUND = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
  let lastPausedIcon = null;

  // Core pure render function for any exact timestamp t (seconds)
  function renderAtTime(tRaw, hideHud) {
    // Wrap time purely for periodic state, preserving exact mathematical equivalence at 0 & 90
    const t = mod(tRaw, DURATION);
    const camL = timeToLogWrapped(t);

    // Base deep indigo-navy canvas clear (never flat #000 blackout!)
    ctx.fillStyle = '#040914';
    ctx.fillRect(0, 0, width, height);

    // Paint back-to-front in physical nesting order:
    // 1. Deep Cosmos -> Oort -> Nebula -> Cosmic Web & Orb -> Spiral Galaxy
    //    (When camL near 0 or 25, Cosmic Web shines straight through the Eye's pierced pupil!)
    drawCosmic(ctx, width, height, t, camL);

    // 2. Solar System -> Moon System -> Planet Earth
    drawSolar(ctx, width, height, t, camL);

    // 3. 3D Apartment Facade & Night City -> Layered Rain -> Cloud Deck
    drawCityLayer(ctx, width, height, t, camL);

    // 4. Developer Room & Desk -> Monitor -> Pixel Rooftop Game -> Pierced Pixel Eye
    drawRoomAndEye(ctx, width, height, t, camL);

    // Subtle cinematic edge vignette (keeps center crisp and never blanks the frame)
    const vig = ctx.createRadialGradient(
      width * 0.5, height * 0.5, Math.min(width, height) * 0.34,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    vig.addColorStop(0.0, 'rgba(0,0,0,0)');
    vig.addColorStop(1.0, 'rgba(2,5,14,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // Update minimal hairline HUD
    if (hideHud) {
      hudWrap.style.opacity = '0';
    } else {
      hudWrap.style.opacity = '1';
      const st = stageForLog(camL);
      const meters = fovMeters(camL);
      hudStageKo.textContent = st.ko;
      hudStageEn.textContent = st.en;
      hudScaleEl.textContent = formatDistance(meters);
      hudExpEl.textContent = '10^' + camL.toFixed(2);
      hudTimeEl.textContent = t.toFixed(1).padStart(4, '0') + 's / ' + DURATION.toFixed(0) + 's';
      hudProgBar.style.width = ((t / DURATION) * 100).toFixed(2) + '%';
      if (lastPausedIcon !== paused) {
        lastPausedIcon = paused;
        btnPlay.innerHTML = paused ? SVG_PLAY : SVG_PAUSE;
        btnPlay.title = paused ? '재생 (Space)' : '일시정지 (Space)';
      }
    }
  }

  // Expose tiny debug hook for manual inspection (does not affect normal playback)
  window.__zoomDebug = {
    getTime: () => currentTime,
    setTime: (t) => {
      currentTime = mod(Number(t), DURATION);
      paused = true;
      renderAtTime(currentTime, false);
    },
    getLog: (t) => timeToLog(t === undefined ? currentTime : t),
    logSpan: LOG_SPAN,
    duration: DURATION,
  };

  // Scroll wheel scrubs forward/backward seamlessly, then smoothly returns to auto-play!
  function onScrubDelta(secDelta) {
    lastInteractMs = performance.now();
    scrubVel = Z.clamp(scrubVel + secDelta, -18, 18);
    // Resume auto-play cleanly once user releases wheel even if opened via ?t=...
    if (paused && hasTParam) {
      paused = false;
    }
    if (!sound.unlocked && sound.enabled) {
      sound.init();
    }
    if (hintEl) hintEl.style.opacity = '0';
  }

  window.addEventListener('wheel', (e) => {
    if (isVerify && document.getElementById('verify-overlay')?.style.display !== 'none') return;
    e.preventDefault();
    const delta = e.deltaY || e.deltaX;
    onScrubDelta(delta * 0.012);
  }, { passive: false });

  // Touch drag scrubbing for trackpads/touchscreens
  let lastTouchY = null;
  window.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) lastTouchY = e.touches[0].clientY;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1 && lastTouchY !== null) {
      const dy = lastTouchY - e.touches[0].clientY;
      lastTouchY = e.touches[0].clientY;
      onScrubDelta(dy * 0.04);
    }
  }, { passive: true });
  window.addEventListener('touchend', () => { lastTouchY = null; });

  // Minimalist buttons & keyboard shortcuts
  btnPlay.addEventListener('click', () => {
    paused = !paused;
    autoResumeWeight = paused ? 0 : 1;
    lastInteractMs = -1e9;
    renderAtTime(currentTime, false);
  });

  btnSound.addEventListener('click', () => {
    const on = sound.toggle();
    btnSound.innerHTML = on ? SVG_SOUND : SVG_MUTE;
    btnSound.title = on ? '소리 끄기 (M)' : '소리 켜기 (M)';
    btnSound.style.color = on ? '#7ef2e8' : '';
  });

  btnReset.addEventListener('click', () => {
    currentTime = 0;
    scrubVel = 0;
    paused = false;
    autoResumeWeight = 1;
    renderAtTime(currentTime, false);
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      btnPlay.click();
    } else if (e.code === 'KeyM') {
      btnSound.click();
    } else if (e.code === 'ArrowRight') {
      onScrubDelta(1.8);
    } else if (e.code === 'ArrowLeft') {
      onScrubDelta(-1.8);
    }
  });

  // Main animation loop
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;

    if (!paused) {
      const idleSec = (now - lastInteractMs) / 1000;
      // After user stops scrolling (~0.9s), smoothly blend auto-play velocity back from 0 -> 1!
      const targetAuto = idleSec > 0.9 ? smoothstep(0.9, 2.0, idleSec) : 0.0;
      if (idleSec > 100) autoResumeWeight = 1.0;
      else autoResumeWeight += (targetAuto - autoResumeWeight) * Math.min(1, dt * 4.0);

      // Exponentially damp manual scroll velocity for silky inertia
      const totalRate = autoResumeWeight + scrubVel;
      currentTime = mod(currentTime + totalRate * dt, DURATION);
      scrubVel *= Math.exp(-dt * 4.2);
      if (Math.abs(scrubVel) < 0.002) scrubVel = 0;

      const camL = timeToLogWrapped(currentTime);
      const logVel = Math.abs(totalRate) * timeToVelocity(currentTime);
      sound.update(currentTime, camL, logVel);
    }

    renderAtTime(currentTime, false);
    requestAnimationFrame(tick);
  }

  // Launch mode selection
  if (isVerify) {
    renderAtTime(0, true);
    runVerification(canvas, renderAtTime, (jumpT) => {
      currentTime = mod(jumpT, DURATION);
      paused = true;
      renderAtTime(currentTime, false);
      requestAnimationFrame(tick);
    });
  } else {
    renderAtTime(currentTime, false);
    requestAnimationFrame(tick);
  }
})();
