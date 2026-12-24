// Entry point: wires WebGL2 renderer, Float64 camera, URL modes (?demo=1, ?shot=1..6, ?debug=0..4), and HUD

import { DEBUG_MODES } from './constants.js';
import { localENU, normalize3, clamp } from './math.js';
import { PlanetRenderer } from './renderer.js';
import { CameraController } from './camera.js';
import { SHOTS, DemoDirector } from './presets.js';
import { HudUI } from './ui.js';

function parseQuery() {
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo') === '1' || params.get('demo') === 'true';
  const shotRaw = params.get('shot');
  const shot = shotRaw ? parseInt(shotRaw, 10) : null;
  const debugRaw = params.get('debug');
  const debug = debugRaw !== null ? parseInt(debugRaw, 10) : null;
  const tRaw = params.get('t');
  const startT = tRaw !== null ? parseFloat(tRaw) : 0.0;
  const hideHud = params.get('hud') === '0';
  return { demo, shot, debug, startT, hideHud };
}

function bootstrap() {
  const canvas = document.getElementById('gl-canvas');
  let renderer;
  try {
    renderer = new PlanetRenderer(canvas);
  } catch (err) {
    document.body.innerHTML = `<div class="fatal-error"><h2>WebGL2 Initialization Error</h2><pre>${err.message}</pre></div>`;
    console.error(err);
    return;
  }

  const demo = new DemoDirector();
  let activeShot = null;
  let needSyncQuadtree = true;

  const camera = new CameraController(
    canvas,
    () => {
      // User took over manual flight
      if (demo.active) {
        demo.stop();
      }
      activeShot = null;
      ui.setActiveShot(null);
    },
    () => {
      renderer.resetTemporal();
    }
  );

  const selectShot = (id) => {
    const preset = SHOTS[id];
    if (!preset) return;
    demo.stop();
    activeShot = id;
    preset.apply(camera);
    needSyncQuadtree = true;
    renderer.resetTemporal();
    ui.setActiveShot(id);
  };

  const setDebugMode = (mode) => {
    const m = clamp(mode, 0, 4);
    renderer.debugMode = m;
    renderer.resetTemporal();
    ui.setActiveDebugMode(m);
  };

  const ui = new HudUI({
    onDebugMode: setDebugMode,
    onSelectShot: selectShot,
    onDemoToggle: () => {
      if (!demo.active) {
        activeShot = null;
        ui.setActiveShot(null);
        demo.start(demo.time >= demo.duration - 0.1 ? 0.0 : demo.time);
        demo.evaluate(demo.time, camera);
        needSyncQuadtree = true;
        renderer.resetTemporal();
      } else {
        demo.paused = !demo.paused;
      }
    },
    onDemoScrub: (tSec) => {
      activeShot = null;
      ui.setActiveShot(null);
      demo.active = true;
      demo.paused = true;
      demo.time = clamp(tSec, 0.0, demo.duration);
      demo.evaluate(demo.time, camera);
      needSyncQuadtree = true;
      renderer.resetTemporal();
    },
    onSetSunLocal: (azimDeg, elevDeg) => {
      const enu = localENU(camera.pos);
      const a = azimDeg * Math.PI / 180.0;
      const e = elevDeg * Math.PI / 180.0;
      const cosE = Math.cos(e);
      const sinE = Math.sin(e);
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      camera.sunDir = normalize3([
        enu.up[0] * sinE + (enu.east[0] * cosA + enu.north[0] * sinA) * cosE,
        enu.up[1] * sinE + (enu.east[1] * cosA + enu.north[1] * sinA) * cosE,
        enu.up[2] * sinE + (enu.east[2] * cosA + enu.north[2] * sinA) * cosE,
      ]);
      renderer.resetTemporal();
    },
    onExposureOffset: (stops) => {
      renderer.exposureOffset = stops;
    },
  });

  // Apply URL parameters (?demo=1, ?shot=1..6, ?debug=0..4, ?t=sec)
  const q = parseQuery();
  if (q.hideHud) {
    ui.visible = false;
    ui.root.style.display = 'none';
  }
  if (q.debug !== null && !Number.isNaN(q.debug)) {
    setDebugMode(q.debug);
  }
  if (q.demo) {
    demo.start(Number.isFinite(q.startT) ? q.startT : 0.0);
    demo.evaluate(demo.time, camera);
    needSyncQuadtree = true;
  } else if (q.shot && SHOTS[q.shot]) {
    selectShot(q.shot);
  } else {
    // Default landing view: Shot 1 (Orbit) ready for immediate exploration
    selectShot(1);
  }

  // Handle crisp canvas sizing (cap DPR to 1.0 when native viewport is already >= 1920px, else min(dpr, 1.5) for 60fps!)
  const handleResize = () => {
    const dpr = window.innerWidth >= 1800 ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    renderer.resize(w, h);
  };
  handleResize();
  window.addEventListener('resize', handleResize);

  // Frame loop with accurate FPS / frame-time / GPU-time telemetry
  let lastPerf = performance.now();
  let simTimeSec = 0.0;
  let smoothFrameMs = 16.67;
  let hudAccum = 0.0;
  let lastStats = null;

  // Lightweight automation/inspection handle for verification scripts
  window.__planetApp = {
    selectShot,
    setDebugMode,
    setDemoTime(tSec, paused = true) {
      demo.active = true;
      demo.paused = paused;
      demo.time = clamp(tSec, 0.0, demo.duration);
      demo.evaluate(demo.time, camera);
      needSyncQuadtree = true;
      renderer.resetTemporal();
    },
    setHudVisible(v) {
      ui.visible = v;
      ui.root.style.display = v ? '' : 'none';
    },
    getState() {
      return {
        fps: 1000.0 / Math.max(0.001, smoothFrameMs),
        frameMs: smoothFrameMs,
        gpuMs: renderer.gpuTimer.smoothGpuMs,
        gpuTimerAvailable: renderer.gpuTimer.available,
        gpuRenderer: renderer.caps.gpuRenderer,
        precomputeMs: renderer.precomputeMs,
        width: renderer.width,
        height: renderer.height,
        altitudeAGL: camera.altitudeAboveGround,
        altitudeASL: camera.altitudeAboveSea,
        pos: [...camera.pos],
        sunDir: [...camera.sunDir],
        debugMode: renderer.debugMode,
        activeShot,
        demoActive: demo.active,
        demoTime: demo.time,
        patchCount: renderer.quadtree.visibleNodes.length,
        maxLod: renderer.quadtree.maxActiveLevel,
        minPatchWidth: renderer.quadtree.minPatchWidth,
        frameCount: renderer.frameIdx,
      };
    },
  };

  function frame(now) {
    const dtMs = Math.max(0.1, Math.min(100.0, now - lastPerf));
    lastPerf = now;
    const dtSec = dtMs * 0.001;
    simTimeSec += dtSec;
    smoothFrameMs = smoothFrameMs * 0.90 + dtMs * 0.10;

    if (demo.active) {
      demo.update(dtSec, camera);
      camera.updateAltitudes();
    } else {
      camera.update(dtSec, true);
    }

    const rStats = renderer.render(camera, camera.sunDir, simTimeSec, needSyncQuadtree);
    needSyncQuadtree = false;

    hudAccum += dtMs;
    if (hudAccum >= 80.0 || !lastStats) {
      hudAccum = 0.0;
      lastStats = {
        fps: 1000.0 / Math.max(0.001, smoothFrameMs),
        frameMs: smoothFrameMs,
        gpuMs: rStats.gpuMs,
        gpuTimerAvailable: rStats.gpuTimerAvailable,
        altitudeAGL: camera.altitudeAboveGround,
        speed: camera.currentSpeed,
        patchCount: rStats.patchCount,
        maxLod: rStats.maxLod,
        minPatchWidth: rStats.minPatchWidth,
        camPos: camera.pos,
        sunDir: camera.sunDir,
        demoActive: demo.active,
        demoPaused: demo.paused,
        demoTime: demo.time,
        demoPhase: demo.phaseLabel,
        activeShot,
      };
      ui.update(lastStats);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', bootstrap);
