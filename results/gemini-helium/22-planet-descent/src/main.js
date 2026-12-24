// Main application bootstrap, input handling, ?demo=1 / ?shot=1..6 modes, render loop.

import { PlanetCamera, getShotPreset, sampleDemoFlight, localAzElToDir, DEMO_DURATION_SEC } from './camera.js';
import { PlanetRenderer } from './renderer.js';
import { createUI } from './ui.js';
import { beachLocalToDir, LANDMARKS, sampleGroundHeightAtDir, R_PLANET } from './terrain.js';
import { v3Len, v3Scale } from './math64.js';

function showError(err) {
  const el = document.getElementById('error-banner');
  el.style.display = 'block';
  el.textContent = String(err && err.stack ? err.stack : err);
  console.error(err);
}

function main() {
  const canvas = document.getElementById('glcanvas');
  const params = new URLSearchParams(window.location.search);
  const demoParam = params.get('demo') === '1';
  const shotParam = params.get('shot') ? parseInt(params.get('shot'), 10) : 0;
  const debugParam = params.get('debug') ? parseInt(params.get('debug'), 10) : 0;
  const timeParam = params.get('t') ? parseFloat(params.get('t')) : null;
  const hudHiddenParam = params.get('hud') === '0';
  const twilightParam = params.get('twilight') === '1';

  let renderer;
  try {
    renderer = new PlanetRenderer(canvas);
  } catch (err) {
    showError(err);
    return;
  }

  const camera = new PlanetCamera();
  let demoActive = false;
  let demoPaused = false;
  let demoTimeSec = 0;
  let instantLoadNext = true;
  let simTime = 12.0;

  if (debugParam >= 0 && debugParam <= 4) {
    renderer.debugMode = debugParam;
  }

  // UI setup (collapse panel neatly for ?shot= or ?demo=1 so vistas stay crisp)
  const ui = createUI({
    onDebugMode(mode) {
      renderer.debugMode = mode;
    },
    onSelectShot(id) {
      demoActive = false;
      ui.setDemoVisible(false);
      camera.applyPreset(getShotPreset(id));
      instantLoadNext = true;
    },
    onSetSunAzEl(azDeg, elDeg) {
      demoActive = false;
      ui.setDemoVisible(false);
      camera.setSunLocalAzEl(azDeg, elDeg);
    },
    onTwilightBeltOfVenus() {
      // Unobstructed view looking EAST right after sunset (-1.7°) across the ocean -> crisp Earth's shadow & rose-pink Belt of Venus!
      demoActive = false;
      ui.setDemoVisible(false);
      const camDir = beachLocalToDir(-12_000, -10_000);
      camera.applyPreset({
        pos: v3Scale([0, 0, 0], camDir, R_PLANET + 240.0),
        forward: localAzElToDir(camDir, 90.0, 7.5),
        upHint: camDir,
        sunDir: localAzElToDir(camDir, 270.0, -1.7),
        fovDeg: 58,
      });
      instantLoadNext = true;
    },
    onStartDemo() {
      demoActive = true;
      demoPaused = false;
      demoTimeSec = 0;
      ui.setDemoVisible(true);
      ui.setActiveShot(0);
      instantLoadNext = true;
    },
    onToggleDemoPause() {
      demoPaused = !demoPaused;
      return demoPaused;
    },
    onExitDemo() {
      demoActive = false;
      ui.setDemoVisible(false);
    },
  }, { startCollapsed: demoParam || shotParam > 0 || twilightParam });

  if (hudHiddenParam) {
    document.getElementById('hud').style.display = 'none';
  }
  ui.setActiveDebug(renderer.debugMode);

  // Apply initial URL state
  if (twilightParam) {
    const camDir = beachLocalToDir(-12_000, -10_000);
    camera.applyPreset({
      pos: v3Scale([0, 0, 0], camDir, R_PLANET + 240.0),
      forward: localAzElToDir(camDir, 90.0, 7.5),
      upHint: camDir,
      sunDir: localAzElToDir(camDir, 270.0, -1.7),
      fovDeg: 58,
    });
  } else if (demoParam) {
    demoActive = true;
    demoTimeSec = timeParam !== null && !Number.isNaN(timeParam) ? Math.max(0, Math.min(DEMO_DURATION_SEC, timeParam)) : 0;
    const state = sampleDemoFlight(demoTimeSec);
    camera.applyPreset(state);
    ui.setDemoVisible(true);
    ui.updateDemoProgress(demoTimeSec, state.phaseLabel);
  } else if (shotParam >= 1 && shotParam <= 6) {
    camera.applyPreset(getShotPreset(shotParam));
    ui.setActiveShot(shotParam);
  } else {
    camera.applyPreset(getShotPreset(1));
    ui.setActiveShot(1);
  }

  // Expose tiny debug hook for automated browser inspection & measurement
  window.__PLANET_DEBUG__ = {
    camera,
    renderer,
    setShot(id) {
      demoActive = false;
      ui.setDemoVisible(false);
      camera.applyPreset(getShotPreset(id));
      ui.setActiveShot(id);
      instantLoadNext = true;
    },
    setDebug(mode) {
      renderer.debugMode = mode;
      ui.setActiveDebug(mode);
    },
    setDemoTime(t) {
      demoActive = true;
      demoPaused = true;
      demoTimeSec = Math.max(0, Math.min(DEMO_DURATION_SEC, t));
      const state = sampleDemoFlight(demoTimeSec);
      camera.applyPreset(state);
      ui.setDemoVisible(true);
      ui.updateDemoProgress(demoTimeSec, state.phaseLabel);
      instantLoadNext = true;
    },
    setTwilight() {
      const camDir = beachLocalToDir(-12_000, -10_000);
      camera.applyPreset({
        pos: v3Scale([0, 0, 0], camDir, R_PLANET + 240.0),
        forward: localAzElToDir(camDir, 90.0, 7.5),
        upHint: camDir,
        sunDir: localAzElToDir(camDir, 270.0, -1.7),
        fovDeg: 58,
      });
      instantLoadNext = true;
    },
    getStats() {
      const sun = camera.getSunLocalAzEl();
      return {
        agl: camera.agl,
        speed: camera.currentSpeed,
        patches: renderer.quadtree.stats.activePatches,
        maxLod: renderer.quadtree.stats.maxLod,
        triangles: renderer.quadtree.stats.triangles,
        depthMode: renderer.depthModeName,
        gpuTimeMs: renderer.gpuTimeMs,
        sunAz: sun.azDeg,
        sunEl: sun.elDeg,
        camR: v3Len(camera.pos),
        boulders: renderer.boulderCount,
      };
    },
  };

  // --- Input handling ---
  let dragMode = null; // 'look' | 'sun'
  let lastX = 0, lastY = 0;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    lastX = e.clientX;
    lastY = e.clientY;
    dragMode = (e.button === 2 || e.shiftKey) ? 'sun' : 'look';
    if (demoActive) {
      demoActive = false;
      ui.setDemoVisible(false);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragMode) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (dragMode === 'sun') {
      camera.dragSun(dx * 0.006, -dy * 0.006);
    } else {
      camera.lookDelta(dx * 0.0042, dy * 0.0042);
    }
  });
  canvas.addEventListener('pointerup', () => { dragMode = null; });
  canvas.addEventListener('pointercancel', () => { dragMode = null; });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (demoActive) {
      demoActive = false;
      ui.setDemoVisible(false);
    }
    const sign = Math.sign(e.deltaY);
    camera.dolly(-sign * Math.min(2.0, Math.abs(e.deltaY) / 90));
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Digit1') { renderer.debugMode = 0; ui.setActiveDebug(0); return; }
    if (e.code === 'Digit2') { renderer.debugMode = 1; ui.setActiveDebug(1); return; }
    if (e.code === 'Digit3') { renderer.debugMode = 2; ui.setActiveDebug(2); return; }
    if (e.code === 'Digit4') { renderer.debugMode = 3; ui.setActiveDebug(3); return; }
    if (e.code === 'Digit5') { renderer.debugMode = 4; ui.setActiveDebug(4); return; }
    if (e.code === 'KeyH') {
      const panel = document.getElementById('ctrl-panel');
      ui.setCollapsed(!panel.classList.contains('collapsed'));
      return;
    }
    if (e.code === 'BracketLeft') { camera.speedMultiplier = Math.max(0.1, camera.speedMultiplier * 0.7); return; }
    if (e.code === 'BracketRight') { camera.speedMultiplier = Math.min(10.0, camera.speedMultiplier * 1.4); return; }
    if (demoActive && e.code === 'Space') {
      demoPaused = !demoPaused;
      return;
    }
    if (demoActive && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
      demoActive = false;
      ui.setDemoVisible(false);
    }
    camera.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    camera.keys.delete(e.code);
  });
  window.addEventListener('blur', () => camera.keys.clear());

  // --- Main render loop ---
  let lastTs = performance.now();
  let smoothFrameMs = 16.6;
  let lastUiUpdate = 0;

  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) * 0.001));
    const rawFrameMs = ts - lastTs;
    lastTs = ts;
    smoothFrameMs = smoothFrameMs * 0.9 + rawFrameMs * 0.1;
    simTime += dt;

    if (demoActive) {
      if (!demoPaused) {
        demoTimeSec += dt;
        if (demoTimeSec >= DEMO_DURATION_SEC) {
          demoTimeSec = DEMO_DURATION_SEC;
          demoPaused = true;
        }
      }
      const st = sampleDemoFlight(demoTimeSec);
      camera.applyPreset(st);
      ui.updateDemoProgress(demoTimeSec, st.phaseLabel);
    } else {
      camera.update(dt);
    }

    renderer.render(camera, simTime, instantLoadNext);
    instantLoadNext = false;

    if (ts - lastUiUpdate > 80) {
      lastUiUpdate = ts;
      const sun = camera.getSunLocalAzEl();
      ui.updateTelemetry({
        fps: 1000 / Math.max(0.5, smoothFrameMs),
        frameMs: smoothFrameMs,
        gpuMs: renderer.gpuTimeMs,
        agl: camera.agl,
        speed: camera.currentSpeed,
        activePatches: renderer.quadtree.stats.activePatches,
        maxLod: renderer.quadtree.stats.maxLod,
        sunAz: sun.azDeg,
        sunEl: sun.elDeg,
        depthMode: renderer.depthModeName,
      });
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

try {
  main();
} catch (err) {
  showError(err);
}
