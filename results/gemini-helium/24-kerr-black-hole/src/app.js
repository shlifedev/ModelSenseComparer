/* global window, document, requestAnimationFrame, performance, KerrPhysics, KerrRenderer, KerrVerify, KerrUI */
(function () {
  'use strict';

  const P = KerrPhysics;
  const UI = KerrUI;

  const params = new URLSearchParams(window.location.search);
  const shotParam = params.get('shot');
  const demoParam = params.get('demo') === '1';
  const verifyParam = params.get('verify') === '1';

  const state = {
    spin: 0.9,
    diskEnabled: true,
    cinematic: false,
    observerMode: 'free', // 'free' | 'orbit' | 'infall'
    thetaDeg: 81.0,       // polar angle from +z spin axis (90 = equator)
    phiDeg: 0.0,          // azimuth around +z
    camRadius: 28.0,
    fovDeg: 44.0,
    exposure: 0.86,
    rOut: 23.0,
    simTime: 0.0,
    starBoost: 1.0,

    // Orbit observer look angles (relative to inward radial + prograde tangent)
    orbitRadius: 11.5,
    orbitPhi: 0.0,
    orbitYaw: -0.32,      // negative shifts BH right & shows forward-aberrating stars on left/center
    orbitPitch: 0.04,

    // Infalling observer
    infall: null,
    infallYaw: 0.22,
    infallPitch: 0.42,
    infallInitR: 13.5,
    infallInitTheta: 1.24,

    // Auto 60s demo camera work
    demoActive: false,
    demoTime: 0.0,
    demoDuration: 60.0,
    idleSeconds: 0.0,

    // Overlays
    shadowPanelOpen: false,
    shadowOverlay: false,
    isShot: Boolean(shotParam),
  };

  function applyShotPreset(shot) {
    document.body.classList.add('shot-mode');
    const caption = document.getElementById('shot-caption');
    if (shot === '1') {
      // 원반 옆모습 (회전 0)
      state.spin = 0.0;
      state.thetaDeg = 84.0;
      state.phiDeg = 0.0;
      state.camRadius = 28.0;
      state.fovDeg = 44.0;
      state.diskEnabled = true;
      state.cinematic = false;
      state.exposure = 0.86;
      state.rOut = 23.0;
      if (caption) caption.textContent = 'Shot 1 · 원반 옆모습 · 회전 a* = 0.000 (슈바르츠실트) · ISCO = 6.00M · 물리 모드';
    } else if (shot === '2') {
      // 같은 시점 (회전 0.998) — EXACT same camera, FOV, exposure as shot 1!
      state.spin = 0.998;
      state.thetaDeg = 84.0;
      state.phiDeg = 0.0;
      state.camRadius = 28.0;
      state.fovDeg = 44.0;
      state.diskEnabled = true;
      state.cinematic = false;
      state.exposure = 0.86;
      state.rOut = 23.0;
      if (caption) caption.textContent = 'Shot 2 · 동일 시점 · 회전 a* = 0.998 (커) · ISCO = 1.24M · 물리 모드';
    } else if (shot === '3') {
      // 위에서 본 원반
      state.spin = 0.9;
      state.thetaDeg = 4.0;
      state.phiDeg = 0.0;
      state.camRadius = 31.0;
      state.fovDeg = 48.0;
      state.diskEnabled = true;
      state.cinematic = false;
      state.exposure = 0.88;
      state.rOut = 23.0;
      if (caption) caption.textContent = 'Shot 3 · 위에서 본 원반 · 회전 a* = 0.900 · 극점 시점(θ = 4°) · 물리 모드';
    } else if (shot === '4') {
      // 원반 없이 별빛만 휘는 모습
      state.spin = 0.9;
      state.thetaDeg = 88.0;
      state.phiDeg = 0.0;
      state.camRadius = 24.0;
      state.fovDeg = 46.0;
      state.diskEnabled = false;
      state.cinematic = false;
      state.exposure = 1.05;
      state.starBoost = 1.2;
      if (caption) caption.textContent = 'Shot 4 · 중력 렌즈 별빛 (원반 끔) · 회전 a* = 0.900 · 물리 모드';
    }
  }

  function showFatalError(msg) {
    const el = document.createElement('div');
    el.className = 'fatal-error';
    el.innerHTML = `<div><h2>WebGL2 초기화 실패</h2><p>${msg}</p></div>`;
    document.body.appendChild(el);
  }

  let renderer;
  try {
    renderer = new KerrRenderer(document.getElementById('glcanvas'));
  } catch (err) {
    showFatalError(err.message || String(err));
    return;
  }

  if (shotParam) {
    applyShotPreset(shotParam);
  }

  // Build observer position, orthonormal tetrad & inside-horizon flag
  function getCameraState() {
    const a = state.spin;
    const rp = P.rPlus(a);
    const rm = P.rMinus(a);

    if (state.observerMode === 'orbit') {
      const rIsco = P.iscoRadius(a, true);
      const rOrb = Math.max(state.orbitRadius, rIsco + 0.08);
      const obs = P.circularObserverState(rOrb, state.orbitPhi, 0.95, a);
      const pos = obs.pos;
      // Local basis: inward radial, prograde tangent, +z up
      const radLen = Math.hypot(pos[0], pos[1]) || 1.0;
      const inward = [-pos[0] / radLen, -pos[1] / radLen, 0.0];
      const tang = [-pos[1] / radLen, pos[0] / radLen, 0.0];
      const cosP = Math.cos(state.orbitPitch);
      const sinP = Math.sin(state.orbitPitch);
      const cy = Math.cos(state.orbitYaw);
      const sy = Math.sin(state.orbitYaw);
      const fwd = [
        (inward[0] * cy + tang[0] * sy) * cosP,
        (inward[1] * cy + tang[1] * sy) * cosP,
        sinP,
      ];
      const tetrad = P.buildTetrad(pos, obs.uContra, fwd, [0, 0, 1], a);
      return {
        camPos: pos,
        tetrad,
        r: obs.r,
        beta: obs.beta,
        observerInside: false,
        inErgo: obs.r <= P.rErgo(a, Math.abs(pos[2] / obs.r)),
        tau: state.simTime,
        rPlus: rp,
        rMinus: rm,
      };
    }

    if (state.observerMode === 'infall') {
      if (!state.infall || Math.abs(state.infall.a - a) > 1e-4) {
        state.infall = P.createInfallingObserver(state.infallInitR, state.infallInitTheta, 0.0, a);
      }
      const inf = state.infall;
      const pos = [inf.state[0], inf.state[1], inf.state[2]];
      const pLen = Math.hypot(pos[0], pos[1], pos[2]) || 1.0;
      const inward = [-pos[0] / pLen, -pos[1] / pLen, -pos[2] / pLen];
      // Build stable local horizontal tangent for yaw/pitch around inward vector
      const refUp = Math.abs(inward[2]) < 0.92 ? [0, 0, 1] : [0, 1, 0];
      let tx = inward[1] * refUp[2] - inward[2] * refUp[1];
      let ty = inward[2] * refUp[0] - inward[0] * refUp[2];
      let tz = inward[0] * refUp[1] - inward[1] * refUp[0];
      const tLen = Math.hypot(tx, ty, tz) || 1.0;
      tx /= tLen; ty /= tLen; tz /= tLen;
      const ux = ty * inward[2] - tz * inward[1];
      const uy = tz * inward[0] - tx * inward[2];
      const uz = tx * inward[1] - ty * inward[0];

      const cy = Math.cos(state.infallYaw);
      const sy = Math.sin(state.infallYaw);
      const cp = Math.cos(state.infallPitch);
      const sp = Math.sin(state.infallPitch);
      const fwd = [
        (inward[0] * cy + tx * sy) * cp + ux * sp,
        (inward[1] * cy + ty * sy) * cp + uy * sp,
        (inward[2] * cy + tz * sy) * cp + uz * sp,
      ];
      const upHint = [ux, uy, uz];
      const tetrad = P.buildTetrad(pos, inf.uContra, fwd, upHint, a);
      return {
        camPos: pos,
        tetrad,
        r: inf.r,
        beta: inf.beta,
        observerInside: inf.r <= rp * 1.002,
        inErgo: inf.r <= P.rErgo(a, Math.abs(pos[2] / Math.max(inf.r, 1e-4))),
        reachedSingularity: inf.reachedSingularity,
        tau: inf.tau,
        rPlus: rp,
        rMinus: rm,
      };
    }

    // Free observer camera
    const theta = P.clamp((state.thetaDeg * Math.PI) / 180.0, 0.02, Math.PI - 0.02);
    const phi = (state.phiDeg * Math.PI) / 180.0;
    const minR = rp + 0.55;
    const r = Math.max(state.camRadius, minR);
    state.camRadius = r;
    const xyR = Math.sqrt(r * r + a * a) * Math.sin(theta);
    const pos = [xyR * Math.cos(phi), xyR * Math.sin(phi), r * Math.cos(theta)];
    const pLen = Math.hypot(pos[0], pos[1], pos[2]) || 1.0;
    const fwd = [-pos[0] / pLen, -pos[1] / pLen, -pos[2] / pLen];
    const upHint = Math.abs(fwd[2]) < 0.996 ? [0, 0, 1] : [-Math.cos(phi), -Math.sin(phi), 0];
    const uContra = P.freeObserverFourVelocity(pos, a);
    const tetrad = P.buildTetrad(pos, uContra, fwd, upHint, a);
    return {
      camPos: pos,
      tetrad,
      r,
      beta: 0.0,
      observerInside: false,
      inErgo: r <= P.rErgo(a, Math.abs(pos[2] / Math.max(r, 1e-4))),
      tau: state.simTime,
      rPlus: rp,
      rMinus: rm,
    };
  }

  // Smooth 60-second choreographed camera work
  function smoothstep(a, b, x) {
    const t = P.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function applyDemoTimeline(tSec) {
    const t = tSec % state.demoDuration;
    const banner = document.getElementById('demo-banner');
    const fill = document.getElementById('demo-progress-fill');
    const label = document.getElementById('demo-phase-label');
    const timeEl = document.getElementById('demo-time');
    if (banner) banner.classList.add('visible');
    if (fill) fill.style.width = `${(t / state.demoDuration) * 100}%`;
    if (timeEl) timeEl.textContent = `${t.toFixed(0).padStart(2, '0')}s / 60s`;

    state.diskEnabled = true;
    state.cinematic = false;

    if (t < 11.0) {
      // Chapter 1: Equatorial reveal a* 0 -> 0.998
      const k = smoothstep(0.5, 10.0, t);
      state.observerMode = 'free';
      state.spin = lerp(0.0, 0.998, k);
      state.thetaDeg = lerp(84.0, 81.0, k);
      state.phiDeg = lerp(-12.0, 18.0, k);
      state.camRadius = lerp(29.0, 22.0, k);
      state.fovDeg = 44.0;
      if (label) label.textContent = '1/5 · 회전 가속 (a* = 0 → 0.998), D자 그림자 형성';
    } else if (t < 24.0) {
      // Chapter 2: Tight grazing pass over blue-shifted prograde photon ring
      const k = smoothstep(11.0, 24.0, t);
      state.observerMode = 'free';
      state.spin = 0.998;
      state.thetaDeg = lerp(81.0, 74.0, Math.sin(k * Math.PI));
      state.phiDeg = lerp(18.0, 110.0, k);
      state.camRadius = lerp(22.0, 11.5, Math.sin(k * Math.PI * 0.92));
      state.fovDeg = lerp(44.0, 48.0, Math.sin(k * Math.PI));
      if (label) label.textContent = '2/5 · 순행 광자 고리 근접 비행';
    } else if (t < 36.0) {
      // Chapter 3: Polar ascent looking straight down the spin axis
      const k = smoothstep(24.0, 36.0, t);
      state.observerMode = 'free';
      state.spin = 0.92;
      state.thetaDeg = lerp(74.0, 6.0, smoothstep(0.0, 0.65, k));
      state.phiDeg = lerp(110.0, 220.0, k);
      state.camRadius = lerp(16.0, 30.0, k);
      state.fovDeg = 46.0;
      if (label) label.textContent = '3/5 · 회전축 극점 상승 (그림자 원형 복귀)';
    } else if (t < 47.0) {
      // Chapter 4: High-speed circular orbiter showing star aberration
      const k = (t - 36.0) / 11.0;
      state.observerMode = 'orbit';
      state.spin = 0.92;
      state.orbitRadius = 7.5;
      state.orbitPhi = k * 3.8;
      state.orbitYaw = lerp(-0.35, -1.25, Math.sin(k * Math.PI));
      state.orbitPitch = 0.08 * Math.sin(k * Math.PI * 2.0);
      state.fovDeg = 52.0;
      if (label) label.textContent = '4/5 · 원 궤도 고속 관측 (별빛 광행차·도플러)';
    } else {
      // Chapter 5: Horizon-crossing plunge
      if (state.observerMode !== 'infall' || !state.infall) {
        state.observerMode = 'infall';
        state.spin = 0.5;
        state.infall = P.createInfallingObserver(11.0, 1.24, 0.3, state.spin);
      }
      state.fovDeg = 58.0;
      state.infallYaw = 0.25 * Math.sin((t - 47.0) * 0.45);
      state.infallPitch = 0.42;
      if (label) label.textContent = '5/5 · 사건의 지평선 통과 낙하 (커-실드 좌표)';
    }
    if (elSpinSlider) elSpinSlider.value = state.spin.toFixed(3);
    if (elSpinVal) elSpinVal.textContent = state.spin.toFixed(3);
  }

  function exitDemo() {
    if (!state.demoActive) return;
    state.demoActive = false;
    state.idleSeconds = 0.0;
    const banner = document.getElementById('demo-banner');
    if (banner) banner.classList.remove('visible');
    const demoBtn = document.getElementById('btn-demo');
    if (demoBtn) demoBtn.classList.remove('on');
    syncControls();
  }

  // UI elements
  const canvas = document.getElementById('glcanvas');
  const elFps = document.getElementById('m-fps');
  const elSpp = document.getElementById('m-spp');
  const elSpin = document.getElementById('m-spin');
  const elIsco = document.getElementById('m-isco');
  const elRPlus = document.getElementById('m-rplus');
  const elObsChip = document.getElementById('m-obs');
  const elObsBar = document.getElementById('observer-bar');
  const elOrbitGroup = document.getElementById('orbit-radius-group');
  const elInfallReset = document.getElementById('btn-infall-reset');
  const elSpinSlider = document.getElementById('slider-spin');
  const elSpinVal = document.getElementById('val-spin');
  const elOrbitSlider = document.getElementById('slider-orbit');
  const elOrbitVal = document.getElementById('val-orbit');
  const elShadowPanel = document.getElementById('shadow-panel');
  const elShadowBtn = document.getElementById('btn-shadow');
  const elDiskBtn = document.getElementById('btn-disk');
  const elDemoBtn = document.getElementById('btn-demo');
  const elOverlayChk = document.getElementById('chk-shadow-overlay');

  function syncControls() {
    if (elSpinSlider) elSpinSlider.value = state.spin.toFixed(3);
    if (elSpinVal) elSpinVal.textContent = state.spin.toFixed(3);
    if (elOrbitSlider) {
      const minOrb = P.iscoRadius(state.spin, true) + 0.1;
      elOrbitSlider.min = minOrb.toFixed(1);
      if (state.orbitRadius < minOrb) state.orbitRadius = minOrb + 0.5;
      elOrbitSlider.value = state.orbitRadius.toFixed(1);
    }
    if (elOrbitVal) elOrbitVal.textContent = state.orbitRadius.toFixed(1) + 'M';

    document.querySelectorAll('[data-obs]').forEach((b) => {
      b.classList.toggle('active', b.dataset.obs === state.observerMode);
    });
    document.querySelectorAll('[data-shade]').forEach((b) => {
      const isCin = b.dataset.shade === 'cinematic';
      b.classList.toggle('active', !isCin && !state.cinematic);
      b.classList.toggle('active-warm', isCin && state.cinematic);
    });
    if (elDiskBtn) {
      elDiskBtn.classList.toggle('on', state.diskEnabled);
      elDiskBtn.textContent = state.diskEnabled ? '원반 켜짐' : '원반 꺼짐';
    }
    if (elShadowBtn) elShadowBtn.classList.toggle('on', state.shadowPanelOpen);
    if (elShadowPanel) elShadowPanel.classList.toggle('visible', state.shadowPanelOpen);
    if (elDemoBtn) elDemoBtn.classList.toggle('on', state.demoActive);
    if (elOverlayChk) elOverlayChk.checked = state.shadowOverlay;

    if (elObsBar) {
      elObsBar.classList.toggle('visible', state.observerMode !== 'free');
    }
    if (elOrbitGroup) elOrbitGroup.style.display = state.observerMode === 'orbit' ? 'inline-flex' : 'none';
    if (elInfallReset) elInfallReset.style.display = state.observerMode === 'infall' ? 'inline-flex' : 'none';

    UI.updateModeExplainPill(state.cinematic, state.observerMode);
    if (state.shadowPanelOpen) {
      UI.renderShadowDiagram(state.spin, state.thetaDeg);
    }
  }

  function resetInteraction() {
    state.idleSeconds = 0.0;
    if (state.demoActive) exitDemo();
    renderer.resetAccum();
  }

  // Event bindings
  if (elSpinSlider) {
    elSpinSlider.addEventListener('input', () => {
      state.spin = parseFloat(elSpinSlider.value);
      if (state.observerMode === 'infall' && state.infall) {
        state.infall = P.createInfallingObserver(state.infallInitR, state.infallInitTheta, 0.0, state.spin);
      }
      resetInteraction();
      syncControls();
    });
  }

  if (elOrbitSlider) {
    elOrbitSlider.addEventListener('input', () => {
      state.orbitRadius = parseFloat(elOrbitSlider.value);
      resetInteraction();
      syncControls();
    });
  }

  document.querySelectorAll('[data-obs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.observerMode = btn.dataset.obs;
      if (state.observerMode === 'infall') {
        state.infall = P.createInfallingObserver(state.infallInitR, state.infallInitTheta, 0.0, state.spin);
        state.infallYaw = 0.22;
        state.infallPitch = 0.42;
        state.fovDeg = 66.0;
      } else if (state.observerMode === 'orbit') {
        state.orbitRadius = Math.max(P.iscoRadius(state.spin, true) + 1.8, 8.5);
        state.fovDeg = 50.0;
      } else {
        state.fovDeg = 44.0;
      }
      resetInteraction();
      syncControls();
    });
  });

  document.querySelectorAll('[data-shade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cinematic = btn.dataset.shade === 'cinematic';
      resetInteraction();
      syncControls();
    });
  });

  if (elDiskBtn) {
    elDiskBtn.addEventListener('click', () => {
      state.diskEnabled = !state.diskEnabled;
      resetInteraction();
      syncControls();
    });
  }

  if (elShadowBtn) {
    elShadowBtn.addEventListener('click', () => {
      state.shadowPanelOpen = !state.shadowPanelOpen;
      state.idleSeconds = 0.0;
      syncControls();
    });
  }

  const elShadowClose = document.getElementById('shadow-close');
  if (elShadowClose) {
    elShadowClose.addEventListener('click', () => {
      state.shadowPanelOpen = false;
      syncControls();
    });
  }

  if (elOverlayChk) {
    elOverlayChk.addEventListener('change', () => {
      state.shadowOverlay = elOverlayChk.checked;
      state.idleSeconds = 0.0;
    });
  }

  if (elInfallReset) {
    elInfallReset.addEventListener('click', () => {
      state.infall = P.createInfallingObserver(state.infallInitR, state.infallInitTheta, 0.0, state.spin);
      state.infallYaw = 0.0;
      state.infallPitch = 0.14;
      resetInteraction();
    });
  }

  if (elDemoBtn) {
    elDemoBtn.addEventListener('click', () => {
      if (state.demoActive) {
        exitDemo();
      } else {
        state.demoActive = true;
        state.demoTime = 0.0;
        state.idleSeconds = 0.0;
        renderer.resetAccum();
        syncControls();
      }
    });
  }

  const elVerifyBtn = document.getElementById('btn-verify');
  if (elVerifyBtn) {
    elVerifyBtn.addEventListener('click', () => {
      state.idleSeconds = 0.0;
      KerrVerify.runAllVerifications(renderer);
    });
  }

  const elVerifyClose = document.getElementById('verify-close');
  if (elVerifyClose) {
    elVerifyClose.addEventListener('click', () => {
      const ov = document.getElementById('verify-overlay');
      if (ov) ov.classList.remove('visible');
    });
  }

  // Pointer orbit / look controls
  let dragging = false;
  let lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    state.idleSeconds = 0.0;
    if (state.demoActive) exitDemo();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (state.observerMode === 'free') {
      state.phiDeg -= dx * 0.28;
      state.thetaDeg = P.clamp(state.thetaDeg - dy * 0.26, 2.0, 178.0);
    } else if (state.observerMode === 'orbit') {
      state.orbitYaw += dx * 0.0055;
      state.orbitPitch = P.clamp(state.orbitPitch - dy * 0.005, -1.2, 1.2);
    } else if (state.observerMode === 'infall') {
      state.infallYaw += dx * 0.0055;
      state.infallPitch = P.clamp(state.infallPitch - dy * 0.005, -1.35, 1.35);
    }
    resetInteraction();
    if (state.shadowPanelOpen) UI.renderShadowDiagram(state.spin, state.thetaDeg);
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0011);
    if (state.observerMode === 'free') {
      state.camRadius = P.clamp(state.camRadius * factor, P.rPlus(state.spin) + 0.55, 65.0);
    } else if (state.observerMode === 'orbit') {
      const minR = P.iscoRadius(state.spin, true) + 0.1;
      state.orbitRadius = P.clamp(state.orbitRadius * factor, minR, 28.0);
    } else {
      state.fovDeg = P.clamp(state.fovDeg * factor, 30.0, 88.0);
    }
    resetInteraction();
    syncControls();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    state.idleSeconds = 0.0;
    if (e.key === ' ') {
      if (state.demoActive) exitDemo();
      else {
        state.demoActive = true;
        state.demoTime = 0.0;
        syncControls();
      }
    } else if (e.key === 'c' || e.key === 'C') {
      state.cinematic = !state.cinematic;
      resetInteraction();
      syncControls();
    } else if (e.key === 'd' || e.key === 'D') {
      state.diskEnabled = !state.diskEnabled;
      resetInteraction();
      syncControls();
    } else if (e.key === 'r' || e.key === 'R') {
      if (state.observerMode === 'infall') {
        state.infall = P.createInfallingObserver(state.infallInitR, state.infallInitTheta, 0.0, state.spin);
      } else {
        state.thetaDeg = 81.0;
        state.phiDeg = 0.0;
        state.camRadius = 28.0;
      }
      resetInteraction();
      syncControls();
    } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'].includes(e.key)) {
      if (state.demoActive) exitDemo();
      if (state.observerMode === 'free') {
        if (e.key === 'ArrowLeft' || e.key === 'a') state.phiDeg += 3.0;
        if (e.key === 'ArrowRight') state.phiDeg -= 3.0;
        if (e.key === 'ArrowUp' || e.key === 'w') state.thetaDeg = P.clamp(state.thetaDeg - 3.0, 2.0, 178.0);
        if (e.key === 'ArrowDown' || e.key === 's') state.thetaDeg = P.clamp(state.thetaDeg + 3.0, 2.0, 178.0);
      }
      resetInteraction();
    }
  });

  window.addEventListener('resize', () => {
    const dpr = state.isShot ? 1.0 : Math.min(window.devicePixelRatio || 1.0, 1.5);
    renderer.resize(window.innerWidth, window.innerHeight, dpr);
  });

  // Start modes from URL query params
  syncControls();
  if (demoParam && !shotParam && !verifyParam) {
    state.demoActive = true;
    state.demoTime = 0.0;
    syncControls();
  }
  if (verifyParam) {
    // Wait one tick so initial canvas finishes initializing cleanly
    setTimeout(() => {
      KerrVerify.runAllVerifications(renderer);
    }, 60);
  }

  // Initial resize (use exact 1x DPR for crisp native 1080p in shot mode and responsive desktop!)
  const initDpr = state.isShot ? 1.0 : Math.min(window.devicePixelRatio || 1.0, 1.5);
  renderer.resize(window.innerWidth, window.innerHeight, initDpr);

  // Main render loop with FPS tracking & progressive accumulation
  let lastNow = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 0;

  // Expose lightweight runtime telemetry/control hook for verification
  window.__kerrApp = {
    get state() { return state; },
    get fps() { return currentFps; },
    get spp() { return renderer.accumIndex; },
    get resolution() { return [renderer.width, renderer.height]; },
    setObserver(mode, opts) {
      state.observerMode = mode;
      if (mode === 'infall') {
        state.infall = P.createInfallingObserver(
          (opts && opts.r0) || state.infallInitR,
          (opts && opts.theta0) || state.infallInitTheta,
          0.0,
          state.spin
        );
        if (opts && opts.stepTau) {
          P.stepInfallingObserver(state.infall, opts.stepTau);
        }
        state.infallYaw = (opts && opts.yaw) || 0.0;
        state.infallPitch = (opts && opts.pitch !== undefined) ? opts.pitch : 0.14;
        state.fovDeg = (opts && opts.fov) || 58.0;
      } else if (mode === 'orbit') {
        state.orbitRadius = (opts && opts.r) || 11.5;
        state.orbitYaw = (opts && opts.yaw !== undefined) ? opts.yaw : -0.32;
        state.orbitPitch = (opts && opts.pitch !== undefined) ? opts.pitch : 0.04;
        state.fovDeg = (opts && opts.fov) || 54.0;
      }
      resetInteraction();
      syncControls();
    },
    setCinematic(v) {
      state.cinematic = Boolean(v);
      resetInteraction();
      syncControls();
    },
    setShadowPanel(open, overlay) {
      state.shadowPanelOpen = Boolean(open);
      state.shadowOverlay = Boolean(overlay);
      syncControls();
    },
    runVerify() {
      return KerrVerify.runAllVerifications(renderer);
    },
  };

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - lastNow) * 0.001, 0.08);
    lastNow = now;

    // Skip heavy full-screen trace when verify modal is open and static
    if (verifyParam) {
      if (renderer.accumIndex >= 2) return;
    }

    // Idle trigger -> 60s camera work after 12s (never in shot or verify modes)
    if (!state.isShot && !verifyParam && !state.demoActive && !dragging) {
      state.idleSeconds += dt;
      if (state.idleSeconds >= 12.0) {
        state.demoActive = true;
        state.demoTime = 0.0;
        renderer.resetAccum();
        syncControls();
      }
    }

    let dynamicFrame = false;
    if (state.demoActive) {
      state.demoTime = (state.demoTime + dt) % state.demoDuration;
      state.simTime += dt;
      applyDemoTimeline(state.demoTime);
      dynamicFrame = true;
    } else if (state.observerMode === 'orbit') {
      const rIsco = P.iscoRadius(state.spin, true);
      const rOrb = Math.max(state.orbitRadius, rIsco + 0.08);
      const omega = 1.0 / (Math.pow(rOrb, 1.5) + state.spin);
      state.orbitPhi += omega * dt * 2.4;
      state.simTime += dt;
      dynamicFrame = true;
    } else if (state.observerMode === 'infall') {
      if (state.infall && !state.infall.reachedSingularity) {
        // Visually dramatic plunge pace (~1.8 M proper time per real second)
        P.stepInfallingObserver(state.infall, dt * 1.9);
        state.simTime += dt;
        dynamicFrame = true;
      }
    }

    if (dynamicFrame) {
      renderer.resetAccum();
    }

    // Keep progressive accumulation running crisp when stationary (up to 64 SPP)
    const maxAccum = state.isShot ? 24 : 64;
    if (dynamicFrame || renderer.accumIndex < maxAccum) {
      const cam = getCameraState();
      const rIsco = P.iscoRadius(state.spin, true);

      renderer.render({
        spin: state.spin,
        rPlus: cam.rPlus,
        rMinus: cam.rMinus,
        rISCO: rIsco,
        rOut: state.rOut,
        time: state.simTime,
        fovDeg: state.fovDeg,
        exposure: state.exposure,
        diskEnabled: state.diskEnabled,
        cinematic: state.cinematic,
        observerInside: cam.observerInside,
        maxSteps: state.observerMode === 'infall' && cam.observerInside ? 480 : 480,
        camPos: cam.camPos,
        tetrad: cam.tetrad,
        maxAccum,
        starBoost: state.starBoost,
        isShot: state.isShot,
      });

      // Live SVG shadow critical-curve overlay
      UI.updateShadowOverlaySVG(state.shadowOverlay, state, window.innerWidth, window.innerHeight);

      // Telemetry HUD updates
      fpsAccum += dt;
      fpsFrames++;
      if (fpsAccum >= 0.35) {
        currentFps = fpsFrames / fpsAccum;
        fpsAccum = 0;
        fpsFrames = 0;
        if (elFps) elFps.textContent = `${Math.round(currentFps)}`;
      }
      if (elSpp) elSpp.textContent = `${renderer.accumIndex}`;
      if (elSpin) elSpin.textContent = state.spin.toFixed(3);
      if (elIsco) elIsco.textContent = `${rIsco.toFixed(2)}M`;
      if (elRPlus) elRPlus.textContent = `${cam.rPlus.toFixed(2)}M`;

      if (elObsChip) {
        if (state.observerMode === 'infall') {
          elObsChip.style.display = 'inline-flex';
          elObsChip.className = 'metric-chip ' + (cam.observerInside ? 'horizon' : cam.inErgo ? 'ergo' : '');
          const tag = cam.reachedSingularity
            ? '특이점 근접(정지)'
            : cam.observerInside
              ? '사건의 지평선 통과!'
              : cam.inErgo
                ? '에르고스피어 내부'
                : '외부 낙하 중';
          elObsChip.innerHTML = `<span class="k">${tag}</span>r=${cam.r.toFixed(2)}M (r/r₊=${(cam.r / cam.rPlus).toFixed(2)}) · τ=${cam.tau.toFixed(1)}M`;
        } else if (state.observerMode === 'orbit') {
          elObsChip.style.display = 'inline-flex';
          elObsChip.className = 'metric-chip';
          elObsChip.innerHTML = `<span class="k">원 궤도</span>r=${cam.r.toFixed(2)}M · β=${cam.beta.toFixed(3)}c`;
        } else if (cam.inErgo) {
          elObsChip.style.display = 'inline-flex';
          elObsChip.className = 'metric-chip ergo';
          elObsChip.innerHTML = `<span class="k">에르고스피어</span>ZAMO 프레임 드래깅 · r=${cam.r.toFixed(2)}M`;
        } else {
          elObsChip.style.display = 'none';
        }
      }
    }
  }

  requestAnimationFrame(tick);
})();
