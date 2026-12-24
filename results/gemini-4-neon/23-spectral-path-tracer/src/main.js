// Interactive App Controller: URL routing (?scene=1..5, ?verify=1),
// Orbit/Pan/Zoom/Click-to-Focus camera, real-time Material/Light/Optics UI,
// smooth interactive denoiser -> ground truth convergence loop.

(function (global) {
  'use strict';

  const { v3Sub, v3Add, v3Scale, v3Cross, v3Norm } = global.Geometry;

  function parseParams() {
    const p = new URLSearchParams(window.location.search);
    const sceneParam = parseInt(p.get('scene') || '1', 10);
    const sceneId = (sceneParam >= 1 && sceneParam <= 5) ? sceneParam : 1;
    const verify = p.get('verify') === '1' || p.get('verify') === 'true';
    return { sceneId, verify };
  }

  function main() {
    const canvas = document.getElementById('viewport');
    let renderer;
    try {
      renderer = new global.SpectralRenderer(canvas);
    } catch (err) {
      document.body.innerHTML = `<div style="padding:32px;font-family:sans-serif;color:#ff8080"><h2>WebGL2 Initialization Failed</h2><p>${err.message}</p></div>`;
      return;
    }

    const params = parseParams();

    // App state
    const state = {
      sceneId: params.sceneId,
      scene: null,
      cam: null,
      orbit: { theta: 0, phi: 0, dist: 3.5, target: [0, 1, 0] },
      isMoving: false,
      moveEndTimer: null,
      pickFocusMode: false,
      runningInteractive: !params.verify,

      // Live controls
      lightIntensity: 1.0,
      lightTempK: 5600,
      lightTempCustom: false,
      lightAngle: 0,
      exposure: 0.0,
      samplingMode: 0,
      denoiseMode: 0,
      enableCaustics: true,
      fpsAvg: 60,
      lastFrameTime: performance.now(),
    };

    // Expose debug hook for automated screenshots / inspection
    global.__app = { renderer, state };

    // UI Elements
    const elTitle = document.getElementById('scene-title');
    const elSubtitle = document.getElementById('scene-subtitle');
    const elDot = document.getElementById('status-dot');
    const elState = document.getElementById('stat-state');
    const elSpp = document.getElementById('stat-spp');
    const elTris = document.getElementById('stat-tris');
    const elBvh = document.getElementById('stat-bvh');
    const elFps = document.getElementById('stat-fps');

    const ctrlMatPreset = document.getElementById('ctrl-mat-preset');
    const ctrlRough = document.getElementById('ctrl-rough');
    const valRough = document.getElementById('val-rough');
    const ctrlDispFilm = document.getElementById('ctrl-disp-film');
    const valDispFilm = document.getElementById('val-disp-film');
    const labelDispFilm = document.getElementById('label-disp-film');

    const ctrlLightInt = document.getElementById('ctrl-light-int');
    const valLightInt = document.getElementById('val-light-int');
    const ctrlLightTemp = document.getElementById('ctrl-light-temp');
    const valLightTemp = document.getElementById('val-light-temp');
    const ctrlLightAngle = document.getElementById('ctrl-light-angle');
    const valLightAngle = document.getElementById('val-light-angle');

    const ctrlFocal = document.getElementById('ctrl-focal');
    const valFocal = document.getElementById('val-focal');
    const ctrlAperture = document.getElementById('ctrl-aperture');
    const valAperture = document.getElementById('val-aperture');
    const ctrlExposure = document.getElementById('ctrl-exposure');
    const valExposure = document.getElementById('val-exposure');

    const ctrlSampling = document.getElementById('ctrl-sampling');
    const ctrlDenoise = document.getElementById('ctrl-denoise');
    const btnCaustics = document.getElementById('btn-caustics');
    const btnPickFocus = document.getElementById('btn-pick-focus');
    const btnResetCam = document.getElementById('btn-reset-cam');
    const btnHideHud = document.getElementById('btn-hide-hud');
    const inspector = document.getElementById('inspector');
    const btnClosePanel = document.getElementById('close-panel-btn');
    const btnOpenPanel = document.getElementById('open-panel-btn');

    const sceneButtons = Array.from(document.querySelectorAll('.scene-btn[data-scene]'));

    function syncOrbitFromCam() {
      const d = v3Sub(state.cam.pos, state.cam.target);
      const dist = Math.hypot(d[0], d[1], d[2]);
      state.orbit.dist = dist;
      state.orbit.target = state.cam.target.slice();
      state.orbit.theta = Math.atan2(d[0], d[2]);
      state.orbit.phi = Math.acos(Math.max(-0.999, Math.min(0.999, d[1] / Math.max(dist, 1e-6))));
    }

    function syncCamFromOrbit() {
      const { theta, phi, dist, target } = state.orbit;
      const sinP = Math.sin(phi);
      state.cam.target = target.slice();
      state.cam.pos = [
        target[0] + dist * sinP * Math.sin(theta),
        target[1] + dist * Math.cos(phi),
        target[2] + dist * sinP * Math.cos(theta),
      ];
    }

    function markMoving() {
      state.isMoving = true;
      renderer.resetAccumulation(false);
      clearTimeout(state.moveEndTimer);
      state.moveEndTimer = setTimeout(() => {
        state.isMoving = false;
        renderer.resetAccumulation(false);
      }, 140);
    }

    function applyHeroMaterialUI() {
      if (!state.scene) return;
      const heroIdx = state.scene.heroMatId;
      const m = state.scene.materials[heroIdx];
      const preset = ctrlMatPreset.value;
      const rough = parseFloat(ctrlRough.value);
      const dfVal = parseFloat(ctrlDispFilm.value);

      if (preset === 'sf11') {
        m.A = [2, rough, 0, dfVal]; m.B = [0, 0, 0, 1];
      } else if (preset === 'bk7') {
        m.A = [2, rough, 1, dfVal]; m.B = [0, 0, 0, 1];
      } else if (preset === 'diamond') {
        m.A = [2, rough, 2, dfVal]; m.B = [0, 0, 0, 1];
      } else if (preset === 'gold') {
        m.A = [1, rough, 0, 0]; m.B = [0, 0, 0, 1];
      } else if (preset === 'copper') {
        m.A = [1, rough, 1, 0]; m.B = [0, 0, 0, 1];
      } else if (preset === 'silver') {
        m.A = [1, rough, 2, 0]; m.B = [0, 0, 0, 1];
      } else if (preset === 'platinum') {
        m.A = [1, rough, 3, 0]; m.B = [0, 0, 0, 1];
      } else if (preset === 'soap') {
        m.A = [3, 0.0, 3, dfVal]; m.B = [0, 340, 0, 1];
        if (state.sceneId === 3 && state.scene.materials[0]) {
          // Also adjust oil slick roughness & thickness proportionally on Scene 3
          state.scene.materials[0].A[1] = Math.max(0.01, rough);
          state.scene.materials[0].A[3] = dfVal + 50;
        }
      } else if (preset === 'ceramic') {
        m.A = [0, 1.0, 9, 1.0]; m.B = [0, 0, 0, 1];
      }

      valRough.textContent = rough.toFixed(2);
      valDispFilm.textContent = preset === 'soap' ? `${Math.round(dfVal)} nm` : `${dfVal.toFixed(2)}×`;
      renderer.resetAccumulation(true);
    }

    function configureDispFilmSlider(isSoap) {
      if (isSoap) {
        labelDispFilm.textContent = 'Film Thickness';
        ctrlDispFilm.min = '140';
        ctrlDispFilm.max = '900';
        ctrlDispFilm.step = '10';
      } else {
        labelDispFilm.textContent = 'Dispersion Scale';
        ctrlDispFilm.min = '0';
        ctrlDispFilm.max = '2.5';
        ctrlDispFilm.step = '0.05';
      }
    }

    function loadScene(id, keepCamera = false) {
      state.sceneId = id;
      const sc = global.Scenes.buildSceneById(id, state.lightAngle);
      state.scene = sc;
      const bvh = renderer.loadScene(sc);

      if (!keepCamera) {
        state.cam = {
          pos: sc.camera.pos.slice(),
          target: sc.camera.target.slice(),
          fov: sc.camera.fov,
          focalDist: sc.camera.focalDist,
          aperture: sc.camera.aperture,
        };
        syncOrbitFromCam();

        // Sync UI sliders to scene defaults
        const def = sc.defaults;
        ctrlMatPreset.value = def.materialPreset;
        const isSoap = def.materialPreset === 'soap';
        configureDispFilmSlider(isSoap);
        ctrlRough.value = String(def.roughness);
        valRough.textContent = def.roughness.toFixed(2);
        ctrlDispFilm.value = String(def.dispOrFilm);
        valDispFilm.textContent = isSoap ? `${Math.round(def.dispOrFilm)} nm` : `${def.dispOrFilm.toFixed(2)}×`;

        state.lightIntensity = def.lightIntensity;
        ctrlLightInt.value = String(def.lightIntensity);
        valLightInt.textContent = `${def.lightIntensity.toFixed(2)}×`;

        state.lightTempK = def.lightTempK;
        state.lightTempCustom = false;
        ctrlLightTemp.value = String(def.lightTempK);
        valLightTemp.textContent = `${def.lightTempK} K`;

        state.lightAngle = def.lightAngle;
        ctrlLightAngle.value = String(def.lightAngle);
        valLightAngle.textContent = `${def.lightAngle}°`;

        ctrlFocal.value = String(sc.camera.focalDist);
        valFocal.textContent = `${sc.camera.focalDist.toFixed(2)} m`;
        ctrlAperture.value = String(sc.camera.aperture);
        valAperture.textContent = sc.camera.aperture.toFixed(3);

        state.exposure = sc.exposure;
        ctrlExposure.value = String(sc.exposure);
        valExposure.textContent = `${sc.exposure >= 0 ? '+' : ''}${sc.exposure.toFixed(2)} EV`;

        state.enableCaustics = sc.id !== 3;
        btnCaustics.textContent = `Caustics: ${state.enableCaustics ? 'ON' : 'OFF'}`;
        btnCaustics.classList.toggle('active', state.enableCaustics);
      }

      elTitle.textContent = sc.name;
      elSubtitle.textContent = sc.subtitle;
      elTris.textContent = bvh.triCount.toLocaleString();
      elBvh.textContent = `${bvh.nodeCount.toLocaleString()} (${bvh.buildTimeMs.toFixed(0)}ms)`;

      for (const btn of sceneButtons) {
        btn.classList.toggle('active', parseInt(btn.dataset.scene, 10) === id);
      }

      try {
        const url = new URL(window.location.href);
        url.searchParams.set('scene', String(id));
        url.searchParams.delete('verify');
        window.history.replaceState({}, '', url.toString());
      } catch (_) {}
    }

    function resizeCanvas() {
      if (!state.runningInteractive) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(320, Math.floor(window.innerWidth * dpr));
      const h = Math.max(240, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        renderer.resetAccumulation(true);
      }
    }

    // ---- Camera Pointer Controls ----
    let dragMode = null; // 'orbit' | 'pan'
    let lastX = 0, lastY = 0;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (!state.runningInteractive) return;
      if (state.pickFocusMode || e.altKey) {
        const rect = canvas.getBoundingClientRect();
        const u = (e.clientX - rect.left) / rect.width;
        const v = (e.clientY - rect.top) / rect.height;
        const depth = renderer.pickDepthAtUV(u, v);
        if (depth > 0.1 && depth < 50.0) {
          state.cam.focalDist = depth;
          ctrlFocal.value = String(Math.max(0.5, Math.min(10.0, depth)));
          valFocal.textContent = `${depth.toFixed(2)} m`;
          renderer.resetAccumulation(true);
        }
        state.pickFocusMode = false;
        btnPickFocus.classList.remove('active');
        canvas.classList.remove('focus-picking');
        return;
      }

      dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragMode || !state.runningInteractive) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (dragMode === 'orbit') {
        state.orbit.theta -= dx * 0.0065;
        state.orbit.phi = Math.max(0.08, Math.min(Math.PI - 0.08, state.orbit.phi - dy * 0.0065));
        syncCamFromOrbit();
      } else if (dragMode === 'pan') {
        const fwd = v3Norm(v3Sub(state.cam.target, state.cam.pos));
        const right = v3Norm(v3Cross(fwd, [0, 1, 0]));
        const up = v3Norm(v3Cross(right, fwd));
        const panScale = state.orbit.dist * 0.0014;
        const delta = v3Add(v3Scale(right, -dx * panScale), v3Scale(up, dy * panScale));
        state.orbit.target = v3Add(state.orbit.target, delta);
        syncCamFromOrbit();
      }
      markMoving();
    });

    const endDrag = () => { dragMode = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
      if (!state.runningInteractive) return;
      e.preventDefault();
      const factor = Math.exp(e.deltaY * 0.0012);
      state.orbit.dist = Math.max(0.6, Math.min(18.0, state.orbit.dist * factor));
      syncCamFromOrbit();
      markMoving();
    }, { passive: false });

    // ---- Inspector Bindings ----
    ctrlMatPreset.addEventListener('change', () => {
      const isSoap = ctrlMatPreset.value === 'soap';
      configureDispFilmSlider(isSoap);
      ctrlDispFilm.value = isSoap ? '420' : '1.0';
      applyHeroMaterialUI();
    });
    ctrlRough.addEventListener('input', applyHeroMaterialUI);
    ctrlDispFilm.addEventListener('input', applyHeroMaterialUI);

    ctrlLightInt.addEventListener('input', () => {
      state.lightIntensity = parseFloat(ctrlLightInt.value);
      valLightInt.textContent = `${state.lightIntensity.toFixed(2)}×`;
      renderer.resetAccumulation(true);
    });

    ctrlLightTemp.addEventListener('input', () => {
      state.lightTempK = parseFloat(ctrlLightTemp.value);
      state.lightTempCustom = true;
      valLightTemp.textContent = `${Math.round(state.lightTempK)} K`;
      renderer.resetAccumulation(true);
    });

    ctrlLightAngle.addEventListener('input', () => {
      state.lightAngle = parseFloat(ctrlLightAngle.value);
      valLightAngle.textContent = `${Math.round(state.lightAngle)}°`;
      if (state.sceneId === 2 || state.sceneId === 4 || state.sceneId === 5) {
        loadScene(state.sceneId, true);
        applyHeroMaterialUI();
      }
    });

    ctrlFocal.addEventListener('input', () => {
      state.cam.focalDist = parseFloat(ctrlFocal.value);
      valFocal.textContent = `${state.cam.focalDist.toFixed(2)} m`;
      renderer.resetAccumulation(true);
    });

    ctrlAperture.addEventListener('input', () => {
      state.cam.aperture = parseFloat(ctrlAperture.value);
      valAperture.textContent = state.cam.aperture.toFixed(3);
      renderer.resetAccumulation(true);
    });

    ctrlExposure.addEventListener('input', () => {
      state.exposure = parseFloat(ctrlExposure.value);
      valExposure.textContent = `${state.exposure >= 0 ? '+' : ''}${state.exposure.toFixed(2)} EV`;
    });

    ctrlSampling.addEventListener('change', () => {
      state.samplingMode = parseInt(ctrlSampling.value, 10);
      renderer.resetAccumulation(true);
    });

    ctrlDenoise.addEventListener('change', () => {
      state.denoiseMode = parseInt(ctrlDenoise.value, 10);
    });

    btnCaustics.addEventListener('click', () => {
      state.enableCaustics = !state.enableCaustics;
      btnCaustics.textContent = `Caustics: ${state.enableCaustics ? 'ON' : 'OFF'}`;
      btnCaustics.classList.toggle('active', state.enableCaustics);
      renderer.resetAccumulation(true);
    });

    btnPickFocus.addEventListener('click', () => {
      state.pickFocusMode = !state.pickFocusMode;
      btnPickFocus.classList.toggle('active', state.pickFocusMode);
      canvas.classList.toggle('focus-picking', state.pickFocusMode);
    });

    btnResetCam.addEventListener('click', () => {
      const defCam = state.scene.camera;
      state.cam = {
        pos: defCam.pos.slice(),
        target: defCam.target.slice(),
        fov: defCam.fov,
        focalDist: defCam.focalDist,
        aperture: defCam.aperture,
      };
      syncOrbitFromCam();
      ctrlFocal.value = String(defCam.focalDist);
      valFocal.textContent = `${defCam.focalDist.toFixed(2)} m`;
      ctrlAperture.value = String(defCam.aperture);
      valAperture.textContent = defCam.aperture.toFixed(3);
      renderer.resetAccumulation(true);
    });

    btnClosePanel.addEventListener('click', () => {
      inspector.classList.add('collapsed');
      btnOpenPanel.style.display = 'block';
    });
    btnOpenPanel.addEventListener('click', () => {
      inspector.classList.remove('collapsed');
      btnOpenPanel.style.display = 'none';
    });

    btnHideHud.addEventListener('click', () => {
      document.body.classList.toggle('hud-hidden');
    });

    for (const btn of sceneButtons) {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.dataset.scene, 10);
        state.lightAngle = 0;
        loadScene(id, false);
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.key >= '1' && e.key <= '5' && state.runningInteractive) {
        state.lightAngle = 0;
        loadScene(parseInt(e.key, 10), false);
      } else if (e.key === 'r' || e.key === 'R') {
        btnResetCam.click();
      } else if (e.key === 'h' || e.key === 'H') {
        document.body.classList.toggle('hud-hidden');
      }
    });

    window.addEventListener('resize', resizeCanvas);

    // ---- Verification Suite Overlay (?verify=1) ----
    const verifyOverlay = document.getElementById('verify-overlay');
    const verifyStatus = document.getElementById('verify-status');
    const verifyBadge = document.getElementById('verify-badge');
    const verifyTbody = document.getElementById('verify-tbody');
    const verifyMeta = document.getElementById('verify-meta');

    function renderVerifyTable(checks) {
      verifyTbody.innerHTML = checks.map((c) => `
        <tr>
          <td><span class="${c.pass ? 'pill-pass' : 'pill-fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
          <td class="name-col">${c.name}</td>
          <td>${c.expected}</td>
          <td>${c.measured}</td>
          <td>${c.errorText || ''}</td>
          <td>${c.threshold || ''}</td>
        </tr>
      `).join('');
    }

    async function launchVerification() {
      state.runningInteractive = false;
      verifyOverlay.classList.add('visible');
      verifyBadge.className = 'verify-badge running';
      verifyBadge.textContent = 'RUNNING';
      verifyTbody.innerHTML = '';
      verifyMeta.innerHTML = '';

      const res = await global.VerifySuite.runVerificationSuite(renderer, {
        onProgress(msg, partialChecks) {
          verifyStatus.textContent = msg;
          renderVerifyTable(partialChecks);
        },
        onComplete(result) {
          renderVerifyTable(result.checks);
          const passed = result.checks.filter((c) => c.pass).length;
          verifyBadge.className = `verify-badge ${result.allPass ? 'pass' : 'fail'}`;
          verifyBadge.textContent = result.allPass ? `ALL ${passed}/${result.checks.length} PASSED` : `${passed}/${result.checks.length} PASSED`;
          verifyStatus.textContent = `Completed ${result.checks.length} real GPU physics & BVH checks in ${(result.elapsedMs / 1000).toFixed(2)}s. Exposed on window.__verify.`;

          const b = result.bvhStats;
          verifyMeta.innerHTML = `
            <div class="verify-card"><div class="k">Procedural Model Triangles</div><div class="v">${b.triCount.toLocaleString()}</div></div>
            <div class="verify-card"><div class="k">SAH BVH Nodes / Max Depth</div><div class="v">${b.nodeCount.toLocaleString()} / ${b.maxDepth}</div></div>
            <div class="verify-card"><div class="k">SAH BVH Build Time</div><div class="v">${b.buildTimeMs} ms</div></div>
            <div class="verify-card"><div class="k">10k Rays: BVH vs Brute-Force</div><div class="v">${b.bvhTraceMs}ms vs ${b.bfTraceMs}ms (${b.speedup}×)</div></div>
          `;
        },
      });
      return res;
    }

    document.getElementById('btn-open-verify').addEventListener('click', () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('verify', '1');
        window.history.replaceState({}, '', url.toString());
      } catch (_) {}
      launchVerification();
    });

    document.getElementById('btn-close-verify').addEventListener('click', () => {
      verifyOverlay.classList.remove('visible');
      state.runningInteractive = true;
      resizeCanvas();
      loadScene(state.sceneId, false);
    });

    // ---- Main Animation Loop ----
    function tick() {
      requestAnimationFrame(tick);
      if (!state.runningInteractive || !state.scene) return;

      const now = performance.now();
      const dt = Math.max(1, now - state.lastFrameTime);
      state.lastFrameTime = now;
      state.fpsAvg = state.fpsAvg * 0.9 + (1000 / dt) * 0.1;

      renderer.renderFrame(state.cam, {
        isMoving: state.isMoving,
        movingScale: state.sceneId === 5 ? 0.60 : 0.72,
        sppPerFrame: state.isMoving ? 1 : 1,
        samplingMode: state.samplingMode,
        denoiseMode: state.denoiseMode,
        enableCaustics: state.enableCaustics,
        exposure: state.exposure,
        lightIntensity: state.lightIntensity,
        lightTempK: state.lightTempCustom ? state.lightTempK : undefined,
      });

      elSpp.textContent = String(renderer.sampleCount);
      elFps.textContent = `${state.fpsAvg.toFixed(0)} fps`;
      if (state.isMoving) {
        elDot.className = 'status-dot moving';
        elState.textContent = 'Denoised Preview';
      } else if (renderer.sampleCount < 24 && state.denoiseMode === 0) {
        elDot.className = 'status-dot converging';
        elState.textContent = 'Blending → Ground Truth';
      } else {
        elDot.className = 'status-dot converging';
        elState.textContent = 'Converging (Ground Truth)';
      }
    }

    // Boot!
    if (params.verify) {
      launchVerification();
    } else {
      resizeCanvas();
      loadScene(state.sceneId, false);
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener('DOMContentLoaded', main);
})(window);
