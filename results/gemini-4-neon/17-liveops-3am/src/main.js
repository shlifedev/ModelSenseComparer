// Application bootstrapper, coalesced 60fps rAF loop, FPS telemetry, and live data stream
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function boot() {
    const engine = new LiveOps.DataEngine();
    const state = new LiveOps.AppState(engine);

    const chartEl = document.getElementById('telemetry-canvas');
    let ui = null;

    const chart = new LiveOps.ChartCanvas(chartEl, state, (marker, cx, cy) => {
      if (ui) ui.showMarkerPopover(marker, cx, cy);
    });

    ui = new LiveOps.UIController(state, chart);
    const demo = new LiveOps.DemoController(state, ui);
    ui.setDemoController(demo);

    // Subscribe UI & Canvas to reactive state updates
    state.subscribe((kind, st) => {
      if (kind === 'toast') {
        const last = st.undoStack[st.undoStack.length - 1];
        if (last) ui.showToast(last.label, true);
        return;
      }
      if (kind === 'viewport') {
        chart.invalidate();
        ui.renderToolbar();
        return;
      }
      if (kind === 'brush') {
        chart.invalidate();
        ui.renderToolbar();
        ui.renderDrawer();
        return;
      }
      if (kind === 'alerts' || kind === 'notes' || kind === 'tab') {
        ui.renderHeader();
        ui.renderDrawer();
        return;
      }
      if (kind === 'liveTick') {
        ui.renderHeader();
        ui.renderFleetCanvases();
        ui.renderMainStage();
        ui.renderDrawer();
        ui.renderStatusBar();
        return;
      }
      ui.renderAll();
    });

    // ResizeObserver keeps all canvases razor sharp on any viewport change
    const ro = new ResizeObserver(() => {
      ui.renderFleetCanvases();
      chart.invalidate();
    });
    ro.observe(document.getElementById('chart-stage'));
    ro.observe(document.getElementById('fleet-strip'));

    // Live streaming telemetry clock (adds 1 new minute across 400 servers x 12 metrics every 2.5s)
    setInterval(() => {
      state.advanceLiveTick();
    }, CFG.TIMELINE.LIVE_INTERVAL_MS);

    // Update feed freshness age indicator smoothly
    setInterval(() => {
      if (state.feedMode === 'live' && !state.livePaused) {
        const ageSec = Math.max(0.1, (Date.now() - state.lastTickWallMs) / 1000).toFixed(1);
        const fBtn = document.getElementById('btn-feed');
        if (fBtn) fBtn.textContent = `● 수신 정상 (${ageSec}s) ▾`;
      }
    }, 500);

    // Coalesced 60fps requestAnimationFrame loop with real FPS measurement
    const perfStats = {
      initTimeMs: engine.initTimeMs,
      totalWindowPoints: engine.totalWindowPoints,
      fps: 60,
      lastDrawMs: 0,
      maxDrawMs: 0,
      drawCount: 0,
    };
    global.__LIVEOPS_PERF__ = perfStats;
    global.__LIVEOPS__ = { engine, state, chart, ui, demo };

    let frameCounter = 0;
    let lastFpsCheck = performance.now();

    function frame(now) {
      frameCounter++;
      const didDraw = chart.draw();
      if (didDraw) {
        perfStats.lastDrawMs = chart.lastDrawMs;
        if (chart.lastDrawMs > perfStats.maxDrawMs) perfStats.maxDrawMs = chart.lastDrawMs;
        perfStats.drawCount = chart.drawCount;
      }

      const elapsed = now - lastFpsCheck;
      if (elapsed >= 500) {
        perfStats.fps = (frameCounter * 1000) / elapsed;
        frameCounter = 0;
        lastFpsCheck = now;
        ui.renderStatusBar(perfStats.fps, perfStats.lastDrawMs);
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // Launch guided demo automatically if ?demo=1
    if (state.demoActive) {
      demo.start();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
