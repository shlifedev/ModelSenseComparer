// Main entry point: handles ?verify=1, ?demo=1, and normal play modes.

import { TPS } from './constants.js';
import { FactoryWorld } from './world.js';
import { stepTick, ensureRebuilt } from './simulation.js';
import { createSpriteAtlas } from './sprites.js';
import { FactoryRenderer } from './renderer.js';
import { SoundEngine } from './audio.js';
import { FactoryEditor } from './editor.js';
import { FactoryUI } from './ui.js';
import { buildDemoMegaFactory } from './demo.js';
import { runVerifyModeUI } from './verify.js';

function boot() {
  const params = new URLSearchParams(window.location.search);
  const isVerify = params.get('verify') === '1';
  const isDemo = params.get('demo') === '1';

  if (isVerify) {
    document.getElementById('game-container').classList.add('hidden');
    runVerifyModeUI();
    return;
  }

  // Initialize World (normal starter world OR ?demo=1 mega-factory)
  let world;
  if (isDemo) {
    world = buildDemoMegaFactory();
  } else {
    world = new FactoryWorld(192, 192, 42069);
    world.generateTerrain(true);
    ensureRebuilt(world);
  }

  const glCanvas = document.getElementById('gl-canvas');
  const overlayCanvas = document.getElementById('overlay-canvas');
  const atlas = createSpriteAtlas();
  const sound = new SoundEngine();

  // Build UI shell first so minimap canvas exists
  const tempMinimap = null;
  const renderer = new FactoryRenderer(glCanvas, overlayCanvas, tempMinimap, atlas);

  let ui = null;
  const editor = new FactoryEditor(world, renderer, sound, {
    onSelect: (ent) => ui && ui.onSelectEntity(ent),
    onToolChange: () => ui && ui.onToolChange(),
    onToast: (msg) => ui && ui.showToast(msg),
    onToggleBottleneck: () => ui && ui.toggleBottleneck(),
    onToggleTech: () => ui && ui.toggleTechModal(),
    onUndoRedoChange: (u, r) => ui && ui.onUndoRedoChange(u, r),
  });

  let simSpeed = 1;
  ui = new FactoryUI(world, renderer, editor, sound, atlas, {
    isDemo,
    onSetSpeed: (sp) => { simSpeed = sp; },
    onLoadWorld: (loadedWorld) => {
      world = loadedWorld;
      editor.setWorld(world);
      ui.setWorld(world);
      renderer._minimapBase = null;
    },
  });

  // Bind minimap canvas created inside HUD
  const mmCanvas = document.getElementById('minimap-canvas');
  renderer.minimapCanvas = mmCanvas;
  renderer.minimapCtx = mmCanvas.getContext('2d');
  // Attach minimap click/drag handlers
  let mmDrag = false;
  const jumpMM = (e) => {
    const rect = mmCanvas.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    editor.jumpTo(fx * world.w, fy * world.h);
  };
  mmCanvas.addEventListener('pointerdown', (e) => { mmDrag = true; jumpMM(e); mmCanvas.setPointerCapture(e.pointerId); });
  mmCanvas.addEventListener('pointermove', (e) => { if (mmDrag) jumpMM(e); });
  mmCanvas.addEventListener('pointerup', () => { mmDrag = false; });

  // Initial Camera Framing
  if (isDemo) {
    // Frame the vibrant Rocket Silo + Smelting + Assembler + Mega Bus center!
    renderer.camX = 96;
    renderer.camY = 104;
    renderer.zoom = 16;
  } else {
    renderer.camX = 96;
    renderer.camY = 96;
    renderer.zoom = 42;
  }

  const handleResize = () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', handleResize);
  handleResize();

  // Expose lightweight runtime telemetry handle for performance inspection
  window.__factory = {
    getWorld: () => world,
    getRenderer: () => renderer,
    getEditor: () => editor,
    fps: 60,
    simMs: 0,
    renderMs: 0,
    frameMs: 0,
    framesRendered: 0,
  };

  // Fixed-timestep 60 TPS simulation loop + display-synced render loop
  const TICK_MS = 1000 / TPS;
  let lastTime = performance.now();
  let accumulator = 0;
  let fpsFrames = 0;
  let fpsTimer = lastTime;
  let currentFps = 60;
  let smoothSimMs = 0;
  let smoothRenderMs = 0;
  let lastHudRefresh = 0;

  function frame(now) {
    const rawDt = now - lastTime;
    lastTime = now;
    const dtMs = Math.min(100, Math.max(0, rawDt));

    editor.updateCamera(dtMs / 1000);

    // Fixed-step simulation (offscreen simulated identically to onscreen!)
    if (simSpeed > 0) {
      accumulator += dtMs * simSpeed;
      const maxSteps = Math.max(4, simSpeed * 2);
      let steps = 0;
      const s0 = performance.now();
      while (accumulator >= TICK_MS && steps < maxSteps) {
        stepTick(world);
        accumulator -= TICK_MS;
        steps++;
      }
      if (steps > 0) {
        const perTick = (performance.now() - s0) / steps;
        smoothSimMs = smoothSimMs * 0.88 + perTick * 0.12;
      }
      if (accumulator > TICK_MS * maxSteps) accumulator = 0;
    }

    const r0 = performance.now();
    renderer.render(world, editor);
    const rMs = performance.now() - r0;
    smoothRenderMs = smoothRenderMs * 0.88 + rMs * 0.12;

    fpsFrames++;
    window.__factory.framesRendered++;
    if (now - fpsTimer >= 500) {
      currentFps = (fpsFrames * 1000) / (now - fpsTimer);
      fpsFrames = 0;
      fpsTimer = now;
      window.__factory.fps = currentFps;
      window.__factory.simMs = smoothSimMs;
      window.__factory.renderMs = smoothRenderMs;
      window.__factory.frameMs = smoothSimMs + smoothRenderMs;
    }

    if (now - lastHudRefresh >= 160) {
      lastHudRefresh = now;
      ui.refreshFast(currentFps, smoothSimMs);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
