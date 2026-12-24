// Main application bootstrap, input handling, URL query routing (?shot, ?demo, ?verify),
// adaptive 1080p performance governor, and animation loop.

(function (global) {
  'use strict';

  function parseQuery() {
    const params = new URLSearchParams(window.location.search);
    return {
      shot: params.has('shot') ? parseInt(params.get('shot'), 10) : 0,
      demo: params.get('demo') === '1' || params.get('demo') === 'true',
      verify: params.get('verify') === '1' || params.get('verify') === 'true',
      mode: params.get('mode') || '',
      cinematic: params.get('cinematic') === '1',
    };
  }

  function showFatalError(err) {
    const el = document.getElementById('fatal-error');
    if (el) {
      el.classList.remove('hidden');
      el.innerHTML = `<div><h2>초기화 오류</h2><p style="margin-top:8px;color:#b8c7dc;max-width:560px">${String(err && err.message ? err.message : err)}</p></div>`;
    }
    console.error(err);
  }

  function init() {
    const query = parseQuery();
    const canvas = document.getElementById('gl-canvas');
    let renderer;
    try {
      renderer = new global.KerrRenderer(canvas);
    } catch (err) {
      showFatalError(err);
      return;
    }

    const controller = new global.ObserverController();

    // Apply URL query modes
    if (query.shot >= 1 && query.shot <= 4) {
      controller.applyShotPreset(query.shot);
    }
    if (query.cinematic) {
      controller.cinematicMode = true;
    }
    if (query.mode === 'orbit' || query.mode === 'infall' || query.mode === 'free') {
      controller.setMode(query.mode);
    }
    if (query.demo) {
      controller.startTour();
    }

    const verifyOverlay = document.getElementById('verify-overlay');
    const openVerify = () => {
      verifyOverlay.classList.remove('hidden');
      verifyOverlay.innerHTML = '<div class="verify-card"><h2>수치 검증 실행 중...</h2><p class="verify-sub">GPU 32비트 셰이더와 CPU 64비트 적분기에서 1,000개 커 측지선 및 이론 기준치를 계산하고 있습니다.</p></div>';
      // Yield one frame so overlay paints before synchronous GPU+CPU verification
      requestAnimationFrame(() => {
        const result = global.KerrVerify.runAllChecks(renderer);
        global.KerrVerify.renderVerifyTable(verifyOverlay, result);
        const closeBtn = document.getElementById('verify-close-btn');
        if (closeBtn) {
          closeBtn.addEventListener('click', () => {
            verifyOverlay.classList.add('hidden');
          });
        }
      });
    };

    const startCollapsed = (query.shot >= 1 && query.shot <= 4) || query.demo;
    const ui = new global.KerrUI(controller, renderer, {
      startCollapsed,
      onRunVerify: openVerify,
    });

    // Backing store sizing: native 1080p at 1920x1080, capped cleanly at 1920x1080 pixel budget on HiDPI
    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      let w = Math.round(window.innerWidth * dpr);
      let h = Math.round(window.innerHeight * dpr);
      const maxPixels = 1920 * 1080;
      if (w * h > maxPixels) {
        const scale = Math.sqrt(maxPixels / (w * h));
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      renderer.resize(w, h);
      controller.markDirty();
      ui.updateShadowGuide();
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Pointer drag & wheel interactions on canvas
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      controller.noteUserInteraction();
      ui.syncFromController();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      controller.onDrag(dx, dy);
    });

    const endDrag = () => { dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      controller.onWheel(e.deltaY);
      ui.syncFromController();
    }, { passive: false });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
        controller.keys.add(e.code);
      } else if (e.code === 'Space' && controller.mode === 'infall') {
        e.preventDefault();
        controller.infallPaused = !controller.infallPaused;
        ui.syncFromController();
      }
    });
    window.addEventListener('keyup', (e) => {
      controller.keys.delete(e.code);
    });

    // If ?verify=1, run verification immediately!
    if (query.verify) {
      controller.allowIdleTour = false;
      openVerify();
    }

    // FPS measurement & light interactive performance governor
    let lastTime = performance.now();
    let fpsSmooth = 60.0;
    let frameTimes = [];
    let interactiveStepScale = 1.0;
    let interactiveMaxSteps = 180;
    let hudTimer = 0;

    // Expose inspectable handle for automated verification & debugging
    global.__kerrApp = {
      controller,
      renderer,
      ui,
      getStats: () => ({
        fps: Number(fpsSmooth.toFixed(1)),
        width: renderer.width,
        height: renderer.height,
        sampleCount: renderer.sampleCount,
        maxRefineSamples: renderer.maxRefineSamples,
        spin: controller.spin,
        mode: controller.mode,
        r: controller.telemetry.r,
        rPlus: controller.telemetry.rPlus,
        insideHorizon: controller.telemetry.insideHorizon,
        tourActive: controller.tourActive,
        tourTime: controller.tourTime,
        cinematicMode: controller.cinematicMode,
        showDisk: controller.showDisk,
      }),
    };

    function loop(now) {
      const dtMs = Math.max(1, now - lastTime);
      lastTime = now;
      const dt = dtMs * 0.001;

      // Rolling FPS average over last 24 frames
      frameTimes.push(dtMs);
      if (frameTimes.length > 24) frameTimes.shift();
      const avgMs = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      fpsSmooth = 1000 / Math.max(1, avgMs);

      const renderParams = controller.update(dt);
      if (renderParams.isMoving) {
        // Keep interactive movement >= 30fps at 1080p while preserving full quality when still
        if (fpsSmooth < 31) {
          interactiveStepScale = Math.min(1.35, interactiveStepScale + 0.04);
          interactiveMaxSteps = Math.max(135, interactiveMaxSteps - 4);
        } else if (fpsSmooth > 48) {
          interactiveStepScale = Math.max(0.95, interactiveStepScale - 0.02);
          interactiveMaxSteps = Math.min(190, interactiveMaxSteps + 2);
        }
      }

      renderParams.interactiveStepScale = interactiveStepScale;
      renderParams.interactiveMaxSteps = interactiveMaxSteps;

      renderer.render(renderParams);

      hudTimer += dt;
      if (hudTimer >= 0.1 || renderParams.isMoving) {
        hudTimer = 0;
        ui.updateFrameHUD(fpsSmooth);
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
