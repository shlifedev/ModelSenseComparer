/* 3 AM LiveOps Control Room — Main Application Controller
 * Zero external requests. Fully keyboard operable. URL-synced state. file:// ready.
 */
(function () {
  'use strict';

  const D = window.LiveOpsData;
  const A = window.LiveOpsAnalytics;
  const C = window.LiveOpsCharts;

  // Build 6,912,000-point Float32Array telemetry store once on startup
  const store = D.buildTelemetry();

  // Application State
  const state = {
    view: 'timeline',       // timeline | matrix | segment
    railTab: 'combo',       // combo | alarms | corr | log
    regionId: 'all',        // all | ap-ne | ap-se | us-west | us-east | eu-cent
    serverHostname: null,   // optional single hostname drilldown
    v0: 1380,               // viewport start minute
    v1: 1439,               // viewport end minute
    b0: 1412,               // brushed range start (or null)
    b1: 1430,               // brushed range end (or null)
    hoverT: null,           // crosshair minute
    focusedMetricIdx: 1,    // j/k metric cursor
    expandedMetricIdx: -1,  // Enter to expand lane
    selectedIncId: 'INC-301',
    expandedIncId: null,
    selectedGpu: null,
    matrixMetricIdx: 1,
    matrixRole: 'all',
    theme: 'dark',          // dark | light
    cb: false,              // enhanced colorblind-safe mode
    livePlaying: true,
    simulatedFreshness: null, // null (live) | 'delayed' | 'offline'
    scenario: null,         // '1' | '2' | '3' | null
    demoActive: false,
    demoStep: 0,
    demoPaused: false,
    searchQuery: '',
    lastFollowLive: true,
    notes: [],
  };

  // Initial factual system notes (no root-cause spoilers!)
  function defaultNotes() {
    return [
      { id: 'n-0', ts: '02:55', wall: '02:55:12', kind: 'sys', author: '알람 엔진', text: 'INC-301 생성 — ap-ne 원본 알람 14건을 1개 그룹으로 묶음', incId: 'INC-301' },
      { id: 'n-1', ts: '19:08', wall: '19:08:40', kind: 'sys', author: '알람 엔진', text: 'INC-302 생성 — client_crash_rate 세그먼트 분산 임계 초과 (3건 묶음)', incId: 'INC-302' },
      { id: 'n-2', ts: '21:05', wall: '21:05:19', kind: 'sys', author: '알람 엔진', text: 'INC-303 생성 — 전 리전 ccu / login_qps 임계 초과 (6건 묶음)', incId: 'INC-303' },
    ];
  }

  function loadNotes() {
    try {
      const saved = localStorage.getItem('liveops3am_notes_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) { /* file:// storage may be restricted */ }
    return defaultNotes();
  }

  function saveNotes() {
    try {
      localStorage.setItem('liveops3am_notes_v1', JSON.stringify(state.notes.slice(-120)));
    } catch (_) { /* degrade gracefully in memory */ }
  }

  state.notes = loadNotes();

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const el = {
    liveClock: $('live-clock'),
    freshBtn: $('fresh-btn'),
    freshLabel: $('fresh-label'),
    freshLag: $('fresh-lag'),
    freshBanner: $('fresh-banner'),
    freshBannerIcon: $('fresh-banner-icon'),
    freshBannerText: $('fresh-banner-text'),
    freshBannerMeta: $('fresh-banner-meta'),
    freshRestoreBtn: $('fresh-restore-btn'),
    searchInput: $('search-input'),
    searchDropdown: $('search-dropdown'),
    paletteBtn: $('palette-btn'),
    playBtn: $('play-btn'),
    playIcon: $('play-icon'),
    playLabel: $('play-label'),
    cbBtn: $('cb-btn'),
    themeBtn: $('theme-btn'),
    themeLabel: $('theme-label'),
    helpBtn: $('help-btn'),
    verdictCard: $('verdict-card'),
    verdictSigil: $('verdict-sigil'),
    verdictHeadline: $('verdict-headline'),
    verdictCode: $('verdict-code'),
    verdictSub: $('verdict-sub'),
    verdictFocusBtn: $('verdict-focus-btn'),
    fleetStrip: $('fleet-strip'),
    activeFilters: $('active-filters'),
    brushReadout: $('brush-readout'),
    clearBrushBtn: $('clear-brush-btn'),
    zoomOutBtn: $('zoom-out-btn'),
    zoomInBtn: $('zoom-in-btn'),
    zoom24hBtn: $('zoom-24h-btn'),
    zoomLiveBtn: $('zoom-live-btn'),
    zoomSpanLabel: $('zoom-span-label'),
    pinCanvas: $('pin-canvas'),
    lanesScroll: $('lanes-scroll'),
    minimapCanvas: $('minimap-canvas'),
    minimapRangeTxt: $('minimap-range-txt'),
    matrixMetricSel: $('matrix-metric-sel'),
    matrixRoleSel: $('matrix-role-sel'),
    matrixRaster: $('matrix-raster-canvas'),
    matrixCaption: $('matrix-caption'),
    gpuLineCanvas: $('gpu-line-canvas'),
    gpuCohortTable: $('gpu-cohort-table'),
    segGpuWindow: $('seg-gpu-window'),
    segRegionTitle: $('seg-region-title'),
    segRegionMetric: $('seg-region-metric'),
    segRegionBars: $('seg-region-bars'),
    segTopMetric: $('seg-top-metric'),
    topServersTable: $('top-servers-table'),
    railBody: $('rail-body'),
    tabAlarmCnt: $('tab-alarm-cnt'),
    tabLogCnt: $('tab-log-cnt'),
    memoInput: $('memo-input'),
    memoAddBtn: $('memo-add-btn'),
    shareUrlBtn: $('share-url-btn'),
    postmortemBtn: $('postmortem-btn'),
    footerPoints: $('footer-points'),
    footerFps: $('footer-fps'),
    footerGen: $('footer-gen'),
    chartTooltip: $('chart-tooltip'),
    demoBar: $('demo-bar'),
    demoKicker: $('demo-kicker'),
    demoText: $('demo-text'),
    demoPrev: $('demo-prev'),
    demoToggle: $('demo-toggle'),
    demoNext: $('demo-next'),
    demoExit: $('demo-exit'),
    paletteModal: $('palette-modal'),
    paletteInput: $('palette-input'),
    paletteList: $('palette-list'),
    confirmModal: $('confirm-modal'),
    confirmTitle: $('confirm-title'),
    confirmScope: $('confirm-scope'),
    confirmDesc: $('confirm-desc'),
    confirmCodeInput: $('confirm-code-input'),
    confirmHoldBtn: $('confirm-hold-btn'),
    confirmHoldFill: $('confirm-hold-fill'),
    confirmHoldLabel: $('confirm-hold-label'),
    confirmCancel: $('confirm-cancel'),
    confirmClose: $('confirm-close'),
    postmortemModal: $('postmortem-modal'),
    pmTextarea: $('pm-textarea'),
    pmCopy: $('pm-copy'),
    pmDownload: $('pm-download'),
    pmClose: $('pm-close'),
    helpModal: $('help-modal'),
    helpClose: $('help-close'),
    toastHost: $('toast-host'),
  };

  let laneNodes = [];
  let fleetNodes = [];
  let lastMatrixMeta = null;
  let lastCorrelations = [];
  let toastTimer = null;

  // Frame time & FPS tracking
  let fpsCount = 0;
  let fpsLastT = performance.now();
  let lastMeasuredFps = 60;
  let lastDrawMs = 0;

  function rafTick(now) {
    fpsCount++;
    if (now - fpsLastT >= 1000) {
      lastMeasuredFps = Math.round((fpsCount * 1000) / (now - fpsLastT));
      el.footerFps.textContent = `${lastMeasuredFps} fps`;
      fpsCount = 0;
      fpsLastT = now;
    }
    requestAnimationFrame(rafTick);
  }
  requestAnimationFrame(rafTick);

  // Toast helper
  function toast(msg) {
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = msg;
    el.toastHost.innerHTML = '';
    el.toastHost.appendChild(div);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (div.parentNode) div.remove(); }, 2400);
  }

  function currentWallClock() {
    return `${store.formatTime(store.tLen - 1)}:00 KST`;
  }

  function addNote(text, kind, incId) {
    const trimmed = (text || '').trim();
    if (!trimmed) return;
    state.notes.push({
      id: `n-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      ts: store.formatTime(Math.round(state.b0 !== null ? state.b0 : store.tLen - 1)),
      wall: `${store.formatTime(store.tLen - 1)}:${String(new Date().getSeconds()).padStart(2, '0')}`,
      kind: kind || 'note',
      author: kind === 'sys' ? '알람 엔진' : kind === 'action' ? '조치 기록' : '온콜 담당자',
      text: trimmed,
      incId: incId || state.selectedIncId,
      brush: state.b0 !== null && state.b1 !== null ? `${store.formatTime(state.b0)}~${store.formatTime(state.b1)}` : null,
      scope: state.serverHostname || state.regionId,
    });
    saveNotes();
    renderRail();
  }

  // URL State Read / Write (works reliably on file:// via hash + initial search query)
  function parseInitialParams() {
    const q = new URLSearchParams(window.location.search);
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const get = (k) => h.get(k) ?? q.get(k);

    const scen = get('scenario');
    if (scen === '1' || scen === '2' || scen === '3') {
      applyScenarioPreset(scen, true);
    }

    if (get('theme') === 'light') state.theme = 'light';
    if (get('cb') === '1') state.cb = true;

    const view = get('view');
    if (view === 'timeline' || view === 'matrix' || view === 'segment') state.view = view;

    const rail = get('tab');
    if (rail === 'combo' || rail === 'alarms' || rail === 'corr' || rail === 'log') state.railTab = rail;

    const reg = get('region');
    if (reg === 'all' || store.REGIONS.some((r) => r.id === reg)) state.regionId = reg;

    const srv = get('server');
    if (srv && store.servers.some((s) => s.hostname === srv)) state.serverHostname = srv;

    const t0 = parseFloat(get('t0'));
    const t1 = parseFloat(get('t1'));
    if (Number.isFinite(t0) && Number.isFinite(t1) && t1 - t0 >= 8) {
      state.v0 = Math.max(0, t0);
      state.v1 = Math.min(store.T_CAP, t1);
      state.lastFollowLive = state.v1 >= store.tLen - 3;
    }

    const b0 = parseFloat(get('b0'));
    const b1 = parseFloat(get('b1'));
    if (Number.isFinite(b0) && Number.isFinite(b1) && b1 > b0) {
      state.b0 = Math.max(0, b0);
      state.b1 = Math.min(store.T_CAP, b1);
    }

    const metric = get('metric');
    if (metric) {
      const idx = store.METRICS.findIndex((m) => m.id === metric);
      if (idx >= 0) state.focusedMetricIdx = idx;
    }

    const gpu = get('gpu');
    if (gpu && store.GPU_COHORTS.some((g) => g.id === gpu)) state.selectedGpu = gpu;

    const inc = get('inc');
    if (inc && store.incidents.some((x) => x.id === inc)) state.selectedIncId = inc;

    const fresh = get('fresh');
    if (fresh === 'delayed' || fresh === 'offline') state.simulatedFreshness = fresh;

    const search = get('q');
    if (search) state.searchQuery = search;

    if (get('demo') === '1') {
      state.demoActive = true;
      state.demoStep = 0;
      state.demoPaused = false;
    }
  }

  function syncUrl() {
    const p = new URLSearchParams();
    if (state.scenario) p.set('scenario', state.scenario);
    if (state.demoActive) p.set('demo', '1');
    if (state.view !== 'timeline') p.set('view', state.view);
    if (state.railTab !== 'combo') p.set('tab', state.railTab);
    if (state.regionId !== 'all') p.set('region', state.regionId);
    if (state.serverHostname) p.set('server', state.serverHostname);
    p.set('t0', String(Math.round(state.v0)));
    p.set('t1', String(Math.round(state.v1)));
    if (state.b0 !== null && state.b1 !== null) {
      p.set('b0', String(Math.round(Math.min(state.b0, state.b1))));
      p.set('b1', String(Math.round(Math.max(state.b0, state.b1))));
    }
    p.set('metric', store.METRICS[state.focusedMetricIdx].id);
    if (state.selectedGpu) p.set('gpu', state.selectedGpu);
    if (state.selectedIncId) p.set('inc', state.selectedIncId);
    if (state.theme !== 'dark') p.set('theme', state.theme);
    if (state.cb) p.set('cb', '1');
    if (state.simulatedFreshness) p.set('fresh', state.simulatedFreshness);
    if (state.searchQuery) p.set('q', state.searchQuery);

    const hash = '#' + p.toString();
    try {
      history.replaceState(null, '', hash);
    } catch (_) {
      window.location.hash = hash;
    }
  }

  function applyScenarioPreset(scen, silent) {
    state.scenario = scen;
    state.serverHostname = null;
    state.selectedGpu = null;
    state.simulatedFreshness = null;
    if (scen === '1') {
      state.regionId = 'all';
      state.selectedIncId = 'INC-301';
      state.v0 = 1400; state.v1 = 1436;
      state.b0 = 1412; state.b1 = 1430;
      state.focusedMetricIdx = 1; // db_conn_util
      state.expandedMetricIdx = -1;
      state.view = 'timeline';
      state.railTab = 'combo';
      state.lastFollowLive = false;
    } else if (scen === '2') {
      state.regionId = 'all';
      state.selectedIncId = 'INC-302';
      state.v0 = 938; state.v1 = 1005;
      state.b0 = 948; state.b1 = 995;
      state.focusedMetricIdx = 6; // client_crash_rate
      state.expandedMetricIdx = 6;
      state.view = 'timeline';
      state.railTab = 'combo';
      state.lastFollowLive = false;
    } else if (scen === '3') {
      state.regionId = 'all';
      state.selectedIncId = 'INC-303';
      state.v0 = 1050; state.v1 = 1120;
      state.b0 = 1060; state.b1 = 1105;
      state.focusedMetricIdx = 0; // ccu
      state.expandedMetricIdx = -1;
      state.view = 'timeline';
      state.railTab = 'combo';
      state.lastFollowLive = false;
    } else if (scen === '24h') {
      state.scenario = null;
      state.regionId = 'all';
      state.v0 = 0; state.v1 = store.tLen - 1;
      state.b0 = null; state.b1 = null;
      state.expandedMetricIdx = -1;
      state.lastFollowLive = false;
    }
    if (!silent) {
      renderAll();
      syncUrl();
      toast(scen === '24h' ? '24시간 전체 구간 표시' : `사건 ${scen} 시작 시점으로 이동`);
    }
  }

  function getScopeIndices() {
    const serverIdx = state.serverHostname
      ? store.servers.findIndex((s) => s.hostname === state.serverHostname)
      : -1;
    const regionIdx = serverIdx >= 0
      ? store.servers[serverIdx].regionIdx
      : store.getRegionIdToIndex(state.regionId);
    return { serverIdx, regionIdx };
  }

  function clampViewport() {
    const minSpan = 10;
    const maxT = store.tLen;
    let span = Math.max(minSpan, Math.min(maxT, state.v1 - state.v0));
    if (state.v0 < 0) { state.v0 = 0; state.v1 = span; }
    if (state.v1 > maxT) { state.v1 = maxT; state.v0 = Math.max(0, maxT - span); }
  }

  // ==================== BUILD STATIC DOM STRUCTURES ====================
  function buildFleetStrip() {
    el.fleetStrip.innerHTML = '';
    fleetNodes = store.REGIONS.map((reg, r) => {
      const btn = document.createElement('button');
      btn.className = 'region-chip';
      btn.dataset.region = reg.id;
      btn.title = `${reg.name} (${reg.id}) · 80대 서버 · 클릭: 필터 (${r + 1})`;
      btn.innerHTML = `
        <div class="region-chip-head">
          <span class="region-chip-name"><span class="glyph" data-role="glyph">●</span>${reg.short}</span>
          <span class="region-chip-meta" data-role="meta">80대</span>
        </div>
        <canvas class="region-mini-canvas"></canvas>
      `;
      btn.addEventListener('click', () => {
        state.serverHostname = null;
        state.regionId = state.regionId === reg.id ? 'all' : reg.id;
        renderAll();
        syncUrl();
      });
      el.fleetStrip.appendChild(btn);
      return { btn, glyph: btn.querySelector('[data-role="glyph"]'), meta: btn.querySelector('[data-role="meta"]'), canvas: btn.querySelector('canvas') };
    });
  }

  function buildLaneRows() {
    el.lanesScroll.innerHTML = '';
    laneNodes = store.METRICS.map((metric, mIdx) => {
      const row = document.createElement('div');
      row.className = 'lane-row';
      row.dataset.m = String(mIdx);

      const meta = document.createElement('div');
      meta.className = 'lane-meta';
      meta.title = `${metric.label} (${metric.id}) · 클릭: 기준 지표 선택 · 더블클릭: 펼침`;
      meta.innerHTML = `
        <div class="lane-top">
          <span class="lane-name"><span class="glyph" data-role="glyph">●</span><span data-role="title">${metric.label}</span></span>
          <span class="lane-val" data-role="val">—</span>
        </div>
        <div class="lane-bottom">
          <span data-role="sub">${metric.id}</span>
          <span data-role="badges" style="display:inline-flex;gap:3px;"></span>
        </div>
      `;
      meta.addEventListener('click', () => {
        state.focusedMetricIdx = mIdx;
        if (mIdx === 6 && state.expandedMetricIdx !== 6) {
          state.expandedMetricIdx = 6;
        }
        renderAll();
        syncUrl();
      });
      meta.addEventListener('dblclick', () => {
        state.expandedMetricIdx = state.expandedMetricIdx === mIdx ? -1 : mIdx;
        renderAll();
      });

      const wrap = document.createElement('div');
      wrap.className = 'lane-chart-wrap';
      const base = document.createElement('canvas');
      base.className = 'lane-canvas';
      const overlay = document.createElement('canvas');
      overlay.className = 'lane-overlay';
      wrap.appendChild(base);
      wrap.appendChild(overlay);

      attachChartPointerEvents(wrap, mIdx);

      row.appendChild(meta);
      row.appendChild(wrap);
      el.lanesScroll.appendChild(row);

      return {
        row,
        glyph: meta.querySelector('[data-role="glyph"]'),
        val: meta.querySelector('[data-role="val"]'),
        sub: meta.querySelector('[data-role="sub"]'),
        badges: meta.querySelector('[data-role="badges"]'),
        base,
        overlay,
      };
    });
  }

  function populateMatrixSelect() {
    el.matrixMetricSel.innerHTML = store.METRICS
      .map((m, i) => `<option value="${i}">${m.label} (${m.id})</option>`)
      .join('');
    el.matrixMetricSel.value = String(state.matrixMetricIdx);
  }

  // ==================== POINTER INTERACTIONS (BRUSH, CROSSHAIR, ZOOM, PAN) ====================
  let dragState = null;

  function xToTime(wrap, clientX) {
    const rect = wrap.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return state.v0 + frac * (state.v1 - state.v0);
  }

  function attachChartPointerEvents(wrap, mIdx) {
    wrap.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      wrap.setPointerCapture(e.pointerId);
      const t = xToTime(wrap, e.clientX);
      dragState = { mode: 'brush', startT: t, curT: t, wrap, mIdx };
      state.focusedMetricIdx = mIdx;
      state.b0 = t;
      state.b1 = t;
      renderOverlaysAndTooltip(e.clientX, e.clientY);
    });

    wrap.addEventListener('pointermove', (e) => {
      const t = xToTime(wrap, e.clientX);
      state.hoverT = t;
      if (dragState && dragState.mode === 'brush') {
        dragState.curT = t;
        state.b0 = dragState.startT;
        state.b1 = t;
      }
      renderOverlaysAndTooltip(e.clientX, e.clientY);
    });

    wrap.addEventListener('pointerup', (e) => {
      if (!dragState || dragState.mode !== 'brush') return;
      const dt = Math.abs(dragState.curT - dragState.startT);
      if (dt < 1.5) {
        // Simple click: keep existing brush or jump focus
        state.b0 = null;
        state.b1 = null;
      } else {
        const a = Math.min(dragState.startT, dragState.curT);
        const b = Math.max(dragState.startT, dragState.curT);
        state.b0 = Math.max(0, Math.round(a));
        state.b1 = Math.min(store.tLen, Math.round(b));
      }
      dragState = null;
      renderAll();
      syncUrl();
    });

    wrap.addEventListener('pointerleave', () => {
      if (!dragState) {
        state.hoverT = null;
        el.chartTooltip.classList.remove('show');
        drawOverlaysOnly();
      }
    });

    wrap.addEventListener('wheel', (e) => {
      // Wheel zoom on timeline horizontally, or Shift+wheel pan
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault();
        const panDelta = ((e.deltaX || e.deltaY) / 300) * (state.v1 - state.v0) * 0.45;
        state.v0 += panDelta;
        state.v1 += panDelta;
        state.lastFollowLive = state.v1 >= store.tLen - 3;
        clampViewport();
        renderTimeline();
        syncUrl();
      } else if (e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
        const anchor = xToTime(wrap, e.clientX);
        zoomAt(anchor, e.deltaY > 0 ? 1.25 : 0.8);
      }
    }, { passive: false });
  }

  function attachMinimapEvents() {
    const wrap = el.minimapCanvas.parentElement;
    let mDrag = null;

    function clientToT(cx) {
      const rect = wrap.getBoundingClientRect();
      const maxT = Math.max(store.tLen, 1440);
      return Math.max(0, Math.min(maxT, ((cx - rect.left) / Math.max(1, rect.width)) * maxT));
    }

    wrap.addEventListener('pointerdown', (e) => {
      wrap.setPointerCapture(e.pointerId);
      const t = clientToT(e.clientX);
      const tol = Math.max(14, store.tLen * 0.015);
      if (Math.abs(t - state.v0) < tol) mDrag = { mode: 'left', orig0: state.v0, orig1: state.v1, startT: t };
      else if (Math.abs(t - state.v1) < tol) mDrag = { mode: 'right', orig0: state.v0, orig1: state.v1, startT: t };
      else if (t >= state.v0 && t <= state.v1) mDrag = { mode: 'pan', orig0: state.v0, orig1: state.v1, startT: t };
      else {
        const half = (state.v1 - state.v0) * 0.5;
        state.v0 = t - half;
        state.v1 = t + half;
        clampViewport();
        mDrag = { mode: 'pan', orig0: state.v0, orig1: state.v1, startT: t };
        renderTimeline();
      }
    });

    wrap.addEventListener('pointermove', (e) => {
      if (!mDrag) return;
      const t = clientToT(e.clientX);
      const dt = t - mDrag.startT;
      if (mDrag.mode === 'pan') {
        state.v0 = mDrag.orig0 + dt;
        state.v1 = mDrag.orig1 + dt;
      } else if (mDrag.mode === 'left') {
        state.v0 = Math.min(mDrag.orig1 - 12, Math.max(0, mDrag.orig0 + dt));
      } else if (mDrag.mode === 'right') {
        state.v1 = Math.max(mDrag.orig0 + 12, Math.min(store.tLen, mDrag.orig1 + dt));
      }
      state.lastFollowLive = state.v1 >= store.tLen - 3;
      clampViewport();
      renderTimeline();
    });

    wrap.addEventListener('pointerup', () => {
      mDrag = null;
      syncUrl();
    });
  }

  function attachPinEvents() {
    el.pinCanvas.addEventListener('pointermove', (e) => {
      const wrap = el.pinCanvas.parentElement;
      const t = xToTime(wrap, e.clientX);
      state.hoverT = t;
      renderOverlaysAndTooltip(e.clientX, e.clientY, true);
    });
    el.pinCanvas.addEventListener('pointerleave', () => {
      state.hoverT = null;
      el.chartTooltip.classList.remove('show');
      drawOverlaysOnly();
    });
    el.pinCanvas.addEventListener('click', (e) => {
      const t = xToTime(el.pinCanvas.parentElement, e.clientX);
      // Snap to nearest marker within 4% of viewport span
      const tol = Math.max(3, (state.v1 - state.v0) * 0.04);
      let hit = null;
      for (const mk of store.MARKERS) {
        if (Math.abs(mk.t - t) < tol) { hit = mk; break; }
      }
      if (hit) {
        state.b0 = Math.max(0, hit.t - 5);
        state.b1 = Math.min(store.tLen, hit.t + 25);
        toast(`${hit.label}: ${hit.detail}`);
        renderAll();
        syncUrl();
      }
    });
  }

  function zoomAt(anchorT, factor) {
    const span = state.v1 - state.v0;
    const nextSpan = Math.max(12, Math.min(store.tLen, span * factor));
    const frac = (anchorT - state.v0) / Math.max(1, span);
    state.v0 = anchorT - frac * nextSpan;
    state.v1 = state.v0 + nextSpan;
    state.lastFollowLive = state.v1 >= store.tLen - 3;
    clampViewport();
    renderTimeline();
    syncUrl();
  }

  function panBy(frac) {
    const delta = (state.v1 - state.v0) * frac;
    state.v0 += delta;
    state.v1 += delta;
    state.lastFollowLive = state.v1 >= store.tLen - 3;
    clampViewport();
    renderTimeline();
    syncUrl();
  }

  // ==================== RENDERING PIPELINE ====================
  function drawOverlaysOnly() {
    const pal = C.readPalette();
    const { regionIdx, serverIdx } = getScopeIndices();
    const oState = { v0: state.v0, v1: state.v1, b0: state.b0, b1: state.b1, hoverT: state.hoverT, regionIdx, serverIdx };
    C.drawPinTrack(el.pinCanvas, store, oState, pal);
    for (let i = 0; i < laneNodes.length; i++) {
      C.drawLaneOverlay(laneNodes[i].overlay, store, i, oState, pal);
    }
  }

  function renderOverlaysAndTooltip(clientX, clientY, preferMarkers) {
    drawOverlaysOnly();
    if (state.hoverT === null) {
      el.chartTooltip.classList.remove('show');
      return;
    }
    const ti = Math.max(0, Math.min(store.tLen - 1, Math.round(state.hoverT)));
    const { regionIdx, serverIdx } = getScopeIndices();
    const nearbyMarker = store.MARKERS.find((mk) => Math.abs(mk.t - ti) <= Math.max(2, (state.v1 - state.v0) * 0.025));

    let html = `<div class="tt-time"><span>${store.formatTime(ti)} KST</span><span>${serverIdx >= 0 ? store.servers[serverIdx].hostname : (regionIdx >= 0 ? store.REGIONS[regionIdx].short : '전 리전 (400대)')}</span></div>`;
    if (nearbyMarker) {
      html += `<div style="margin-bottom:4px;padding:3px 6px;border-radius:3px;border:1px solid var(--accent-border);background:var(--accent-soft);font-size:10.5px;"><strong>${nearbyMarker.label}</strong><br><span style="color:var(--text-secondary);">${nearbyMarker.detail}</span></div>`;
    }
    if (!preferMarkers) {
      const topShow = [state.focusedMetricIdx, 0, 1, 2, 3, 5, 6].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 6);
      for (const mIdx of topShow) {
        const m = store.METRICS[mIdx];
        let v;
        if (serverIdx >= 0) v = store.raw[mIdx][serverIdx * store.T_CAP + ti];
        else {
          const pyr0 = regionIdx < 0 ? store.globalPyr[mIdx][0] : store.regionPyr[regionIdx][mIdx][0];
          v = pyr0.valid[ti] === 0 ? NaN : (m.agg === 'sum' ? pyr0.sum[ti] : pyr0.sum[ti] / pyr0.valid[ti]);
        }
        const txt = Number.isFinite(v) ? store.formatMetricValue(m, v) : '⊘ 수신 끊김';
        html += `<div class="tt-row"><span style="color:${mIdx === state.focusedMetricIdx ? 'var(--accent)' : 'var(--text-secondary)'};">${m.label}</span><span class="tt-val">${txt}</span></div>`;
      }
    }
    el.chartTooltip.innerHTML = html;
    el.chartTooltip.classList.add('show');
    const pad = 14;
    const tx = Math.min(window.innerWidth - 260, clientX + pad);
    const ty = Math.min(window.innerHeight - 190, clientY + pad);
    el.chartTooltip.style.left = `${Math.max(8, tx)}px`;
    el.chartTooltip.style.top = `${Math.max(8, ty)}px`;
  }

  function renderTopAndVerdict() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-cb', state.cb ? '1' : '0');
    el.themeLabel.textContent = state.theme === 'dark' ? '◐ 어둡게' : '◑ 밝게';
    el.cbBtn.classList.toggle('active', state.cb);
    el.cbBtn.setAttribute('aria-pressed', state.cb ? 'true' : 'false');
    el.playBtn.classList.toggle('active', state.livePlaying);
    el.playIcon.textContent = state.livePlaying ? '❚❚' : '▶';
    el.playLabel.textContent = state.livePlaying ? '수신 중' : '일시정지';
    el.liveClock.textContent = currentWallClock();
    el.footerPoints.textContent = `${store.totalPoints.toLocaleString()} pts`;
    el.footerGen.textContent = `생성 ${store.genMs}ms`;

    // Scenario buttons active state
    document.querySelectorAll('.scen-btn').forEach((btn) => {
      const s = btn.dataset.scen;
      btn.classList.toggle('active', (s === 'demo' && state.demoActive) || (s === state.scenario && !state.demoActive));
    });

    // Freshness Beacon & Banner
    const fsState = state.simulatedFreshness || 'live';
    el.freshBtn.dataset.state = fsState;
    el.freshBanner.dataset.state = fsState;
    if (fsState === 'live') {
      el.freshLabel.textContent = '● 실시간';
      el.freshLag.textContent = '0.4s';
      el.freshBanner.classList.remove('show');
    } else if (fsState === 'delayed') {
      el.freshLabel.textContent = '◷ 수신 지연';
      el.freshLag.textContent = '+4분';
      el.freshBannerIcon.textContent = '◷';
      el.freshBannerText.textContent = '데이터 수신 지연 중 — 최근 4분 값이 늦게 도착하고 있습니다 (정상 아님)';
      el.freshBannerMeta.textContent = `마지막 확정: ${store.formatTime(store.tLen - 5)} KST`;
      el.freshBanner.classList.add('show');
    } else {
      el.freshLabel.textContent = '⊘ 수신 끊김';
      el.freshLag.textContent = '+6분';
      el.freshBannerIcon.textContent = '⊘';
      el.freshBannerText.textContent = '데이터 수집 중단 — 그래프 공백은 정상이 아닌 측정 누락입니다!';
      el.freshBannerMeta.textContent = `마지막 수신: ${store.formatTime(store.tLen - 7)} KST`;
      el.freshBanner.classList.add('show');
    }

    // Evaluate 5 regions × 400 servers at current viewport end cursor
    const pal = C.readPalette();
    const evalT = Math.min(store.tLen - 1, Math.round(state.v1));
    const regHealth = A.evaluateRegionHealth(store, evalT, state.simulatedFreshness);

    let critRegions = 0, warnRegions = 0, delayRegions = 0;
    for (let r = 0; r < regHealth.length; r++) {
      const h = regHealth[r];
      const node = fleetNodes[r];
      node.btn.dataset.level = h.level;
      node.btn.classList.toggle('selected', state.regionId === h.region.id);
      if (h.level === 'crit') {
        critRegions++;
        node.glyph.className = 'glyph glyph-crit';
        node.glyph.textContent = '◆';
        node.meta.textContent = `이탈 ${h.critMetrics}종`;
      } else if (h.level === 'warn') {
        warnRegions++;
        node.glyph.className = 'glyph glyph-warn';
        node.glyph.textContent = '▲';
        node.meta.textContent = `주의 ${h.warnMetrics}종`;
      } else if (h.level === 'delay') {
        delayRegions++;
        node.glyph.className = 'glyph glyph-delay';
        node.glyph.textContent = '◷';
        node.meta.textContent = '지연';
      } else if (h.level === 'gap') {
        node.glyph.className = 'glyph glyph-gap';
        node.glyph.textContent = '⊘';
        node.meta.textContent = '끊김';
      } else {
        node.glyph.className = 'glyph glyph-ok';
        node.glyph.textContent = '●';
        node.meta.textContent = '정상';
      }
      C.drawRegionMiniCanvas(node.canvas, h.serverLevels, pal);
    }

    // 3-Second Triage Verdict (strictly factual, ZERO root-cause prose spoilers!)
    const activeInc = store.incidents.find((x) => x.id === state.selectedIncId);
    const gpuCheckT0 = Math.max(0, Math.round(state.v0));
    const gpuCheckT1 = Math.max(gpuCheckT0 + 1, Math.round(state.v1));
    const gpuBrk = A.computeGpuBreakdown(store, gpuCheckT0, gpuCheckT1);
    const hasGpuDiv = gpuBrk.ratio >= 4.0;

    if (fsState === 'offline') {
      el.verdictCard.dataset.level = 'gap';
      el.verdictSigil.textContent = '⊘';
      el.verdictHeadline.textContent = '데이터 수집 중단 — 상태 판정 불가';
      el.verdictCode.textContent = 'NO-DATA';
      el.verdictSub.innerHTML = '<span>모든 리전 빗금 공백을 정상으로 오인하지 마세요</span>';
      el.verdictFocusBtn.hidden = true;
    } else if (critRegions > 0) {
      const target = regHealth.find((x) => x.level === 'crit');
      el.verdictCard.dataset.level = 'crit';
      el.verdictSigil.textContent = '◆';
      el.verdictHeadline.textContent = `${target.region.short} (${target.region.name}) · ${target.critMetrics}개 지표 임계 초과`;
      el.verdictCode.textContent = activeInc ? activeInc.id : 'CRIT';
      el.verdictSub.innerHTML = `
        <span class="mono">시각 ${store.formatTime(evalT)}</span>
        <span>정상 리전: ${5 - critRegions - warnRegions}/5</span>
        <span>묶인 원본 경보: 14건 → 1그룹</span>
      `;
      el.verdictFocusBtn.hidden = state.regionId === target.region.id;
      el.verdictFocusBtn.onclick = () => {
        state.regionId = target.region.id;
        state.serverHostname = null;
        renderAll();
        syncUrl();
      };
    } else if (state.scenario === '2' || (hasGpuDiv && warnRegions === 0)) {
      el.verdictCard.dataset.level = 'warn';
      el.verdictSigil.textContent = '▲';
      el.verdictHeadline.textContent = `전체 평균 정상 범위 · 세그먼트 편차 ${gpuBrk.ratio.toFixed(1)}× 감지`;
      el.verdictCode.textContent = 'INC-302';
      el.verdictSub.innerHTML = `
        <span class="mono">client_crash_rate</span>
        <span>전체 5개 리전 서버 지표 정상</span>
        <span>코호트 분석으로 확인 필요</span>
      `;
      el.verdictFocusBtn.hidden = state.view === 'segment';
      el.verdictFocusBtn.textContent = '세그먼트 보기';
      el.verdictFocusBtn.onclick = () => {
        state.view = 'segment';
        renderAll();
        syncUrl();
      };
    } else if (warnRegions > 0) {
      el.verdictCard.dataset.level = 'warn';
      el.verdictSigil.textContent = '▲';
      el.verdictHeadline.textContent = `전 리전 트래픽 임계 초과 · 오류/지연 지표 확인`;
      el.verdictCode.textContent = activeInc ? activeInc.id : 'WARN';
      el.verdictSub.innerHTML = `
        <span class="mono">시각 ${store.formatTime(evalT)}</span>
        <span>영향 리전: ${warnRegions}/5</span>
        <span>묶인 경보: 6건 → 1그룹</span>
      `;
      el.verdictFocusBtn.hidden = true;
    } else {
      el.verdictCard.dataset.level = delayRegions > 0 ? 'gap' : 'ok';
      el.verdictSigil.textContent = delayRegions > 0 ? '◷' : '●';
      el.verdictHeadline.textContent = delayRegions > 0 ? `대부분 정상 · 일부 리전 수신 지연` : `전 리전 정상 범위 (400/400대)`;
      el.verdictCode.textContent = delayRegions > 0 ? 'DELAY' : 'OK';
      el.verdictSub.innerHTML = `<span class="mono">시각 ${store.formatTime(evalT)}</span><span>미해결 알람 그룹 ${store.incidents.filter((i) => i.status === 'open').length}건</span>`;
      el.verdictFocusBtn.hidden = true;
    }
    if (critRegions > 0) el.verdictFocusBtn.textContent = '영향 리전 집중';

    // Active filter chips
    const chips = [];
    if (state.regionId !== 'all') {
      chips.push(`<span class="filter-tag">리전: ${state.regionId}<button data-clear="region" aria-label="리전 필터 해제">×</button></span>`);
    }
    if (state.serverHostname) {
      chips.push(`<span class="filter-tag">서버: ${state.serverHostname}<button data-clear="server" aria-label="서버 필터 해제">×</button></span>`);
    }
    if (state.selectedGpu) {
      chips.push(`<span class="filter-tag">GPU: ${state.selectedGpu}<button data-clear="gpu" aria-label="GPU 필터 해제">×</button></span>`);
    }
    el.activeFilters.innerHTML = chips.join('');
    el.activeFilters.querySelectorAll('button[data-clear]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.clear;
        if (k === 'region') state.regionId = 'all';
        if (k === 'server') state.serverHostname = null;
        if (k === 'gpu') state.selectedGpu = null;
        renderAll();
        syncUrl();
      });
    });

    // Brush & zoom readout
    const span = Math.round(state.v1 - state.v0);
    el.zoomSpanLabel.textContent = span >= 120 ? `${(span / 60).toFixed(1)}h` : `${span}m`;
    if (state.b0 !== null && state.b1 !== null) {
      const a = Math.min(state.b0, state.b1);
      const b = Math.max(state.b0, state.b1);
      el.brushReadout.hidden = false;
      el.clearBrushBtn.hidden = false;
      el.brushReadout.textContent = `선택 ${store.formatTime(a)}~${store.formatTime(b)} (${Math.round(b - a)}m)`;
    } else {
      el.brushReadout.hidden = true;
      el.clearBrushBtn.hidden = true;
    }

    // View tabs
    document.querySelectorAll('.view-tab').forEach((t) => {
      const act = t.dataset.view === state.view;
      t.classList.toggle('active', act);
      t.setAttribute('aria-selected', act ? 'true' : 'false');
    });
    document.querySelectorAll('.view-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `view-${state.view}`);
    });
  }

  function renderTimeline() {
    if (state.view !== 'timeline') return;
    const t0 = performance.now();
    const pal = C.readPalette();
    const { regionIdx, serverIdx } = getScopeIndices();

    // Update correlation map first so lanes can show lead/lag chips
    const corrT0 = state.b0 !== null ? Math.min(state.b0, state.b1) : state.v0;
    const corrT1 = state.b0 !== null ? Math.max(state.b0, state.b1) : state.v1;
    const lagByMetric = new Map();
    if (state.b0 !== null && state.b1 !== null) {
      for (const item of lastCorrelations) {
        if (item.absR >= 0.55) lagByMetric.set(item.metricIdx, item);
      }
    }

    const gpuBrk = A.computeGpuBreakdown(store, corrT0, corrT1);

    const drawState = {
      v0: state.v0,
      v1: state.v1,
      b0: state.b0,
      b1: state.b1,
      hoverT: state.hoverT,
      regionIdx,
      serverIdx,
      simulatedFreshness: state.simulatedFreshness,
    };

    C.drawPinTrack(el.pinCanvas, store, drawState, pal);
    C.drawMinimap(el.minimapCanvas, store, drawState, pal);
    el.minimapRangeTxt.textContent = `${store.formatTime(0)} ~ ${store.formatTime(store.tLen - 1)}`;

    for (let m = 0; m < laneNodes.length; m++) {
      const node = laneNodes[m];
      const metric = store.METRICS[m];
      const st = A.evaluateMetricStatus(store, m, regionIdx, state.v0, state.v1, serverIdx);
      const isExpanded = state.expandedMetricIdx === m;
      const isFocused = state.focusedMetricIdx === m;

      node.row.className = `lane-row status-${st.level}${isFocused ? ' focused' : ''}${isExpanded ? ' expanded' : ''}`;
      node.glyph.className = `glyph glyph-${st.level === 'ok' ? 'ok' : st.level}`;
      node.glyph.textContent = st.level === 'crit' ? '◆' : st.level === 'warn' ? '▲' : st.level === 'delay' ? '◷' : '●';
      node.val.textContent = Number.isFinite(st.lastVal) ? store.formatMetricValue(metric, st.lastVal) : '—';
      node.val.style.color = st.level === 'crit' ? 'var(--crit-text)' : st.level === 'warn' ? 'var(--warn-text)' : 'var(--text-primary)';

      const badges = [];
      if (st.gaps > 0) badges.push(`<span class="lane-badge gap">끊김${st.gaps}m</span>`);
      else if (regionIdx < 0 && store.DATA_GAPS.some((g) => g.metrics.includes(m) && g.t1 > state.v0 && g.t0 < state.v1)) {
        badges.push(`<span class="lane-badge gap">eu끊김</span>`);
      }
      if (m === 6 && gpuBrk.ratio >= 4) badges.push(`<span class="lane-badge div">${gpuBrk.ratio.toFixed(0)}×편차</span>`);
      const corrInfo = lagByMetric.get(m);
      if (corrInfo && !corrInfo.isAnchor && corrInfo.lag < 0) {
        badges.push(`<span class="lane-badge lag">선행${corrInfo.lag}m</span>`);
      } else if (corrInfo && !corrInfo.isAnchor && corrInfo.lag > 0) {
        badges.push(`<span class="lane-badge lag">후행+${corrInfo.lag}m</span>`);
      }
      node.badges.innerHTML = badges.slice(0, 2).join('');

      C.drawLaneBase(node.base, store, m, { ...drawState, expanded: isExpanded }, pal);
      C.drawLaneOverlay(node.overlay, store, m, drawState, pal);
    }

    lastDrawMs = performance.now() - t0;
  }

  function renderMatrixView() {
    if (state.view !== 'matrix') return;
    const pal = C.readPalette();
    lastMatrixMeta = C.drawMatrixRaster(
      el.matrixRaster,
      store,
      state.matrixMetricIdx,
      state.matrixRole,
      { v0: state.v0, v1: state.v1 },
      pal
    );
    const m = store.METRICS[state.matrixMetricIdx];
    el.matrixCaption.textContent = `${lastMatrixMeta.servers.length}대 서버 × ${Math.round(state.v1 - state.v0)}분 구간 · 지표: ${m.label} (${m.id}) · 원시 Float32Array 직접 렌더링`;
  }

  function renderSegmentView() {
    if (state.view !== 'segment') return;
    const pal = C.readPalette();
    const t0 = state.b0 !== null ? Math.min(state.b0, state.b1) : state.v0;
    const t1 = state.b0 !== null ? Math.max(state.b0, state.b1) : state.v1;
    el.segGpuWindow.textContent = `${store.formatTime(t0)}~${store.formatTime(t1)} · 전체 평균 vs 6개 GPU`;

    C.drawGpuCohortChart(el.gpuLineCanvas, store, { v0: state.v0, v1: state.v1, selectedGpu: state.selectedGpu }, pal);

    // GPU × Version table
    const gpuBrk = A.computeGpuBreakdown(store, t0, t1);
    const tbody = el.gpuCohortTable.querySelector('tbody');
    tbody.innerHTML = gpuBrk.rows.map((r) => {
      const hot = r.v1Crash >= 2.0;
      const sel = state.selectedGpu === r.cohort.id;
      return `
        <tr class="${hot ? 'hot' : ''}${sel ? ' selected' : ''}" data-gpu="${r.cohort.id}">
          <td style="font-family:var(--font-sans);font-weight:700;">${hot ? '◆ ' : ''}${r.cohort.name}</td>
          <td style="text-align:right;">${(r.cohort.share * 100).toFixed(1)}%</td>
          <td style="text-align:right;">${r.v0Crash.toFixed(2)}%</td>
          <td style="text-align:right;">
            <span class="heat-cell" style="background:${hot ? 'var(--crit-soft)' : 'var(--ok-soft)'};color:${hot ? 'var(--crit-text)' : 'var(--ok-text)'};border:1px solid ${hot ? 'var(--crit-border)' : 'var(--ok-border)'};">${r.v1Crash.toFixed(2)}%</span>
          </td>
        </tr>
      `;
    }).join('');
    tbody.querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        const g = tr.dataset.gpu;
        state.selectedGpu = state.selectedGpu === g ? null : g;
        renderAll();
        syncUrl();
      });
    });

    // Region comparison bars
    const mIdx = state.focusedMetricIdx;
    const metric = store.METRICS[mIdx];
    el.segRegionMetric.textContent = metric.id;
    const regBrk = A.computeRegionBreakdown(store, mIdx, t0, t1);
    const maxReg = Math.max(metric.crit * 1.05, ...regBrk.map((x) => Number.isFinite(x.max) ? x.max : 0), 0.1);
    el.segRegionBars.innerHTML = regBrk.map((rb) => {
      const pct = Number.isFinite(rb.max) ? Math.min(100, (rb.max / maxReg) * 100) : 0;
      const col = rb.level === 'crit' ? 'var(--crit)' : rb.level === 'warn' ? 'var(--warn)' : rb.level === 'gap' ? 'var(--gap-stripe)' : 'var(--ok)';
      return `
        <button data-reg="${rb.region.id}" style="display:grid;grid-template-columns:64px minmax(0,1fr) 82px;align-items:center;gap:8px;padding:3px 4px;border-radius:4px;text-align:left;">
          <span class="mono" style="font-weight:700;font-size:11px;">${rb.region.short}</span>
          <span class="div-bar-track" style="height:12px;"><span style="display:block;height:100%;width:${pct.toFixed(1)}%;background:${col};"></span></span>
          <span class="mono" style="font-size:11px;text-align:right;font-weight:700;color:${rb.level === 'crit' ? 'var(--crit-text)' : 'var(--text-primary)'};">${rb.level === 'gap' ? '⊘ 끊김' : store.formatMetricValue(metric, rb.max)}</span>
        </button>
      `;
    }).join('');
    el.segRegionBars.querySelectorAll('button[data-reg]').forEach((b) => {
      b.addEventListener('click', () => {
        state.regionId = b.dataset.reg;
        state.view = 'timeline';
        renderAll();
        syncUrl();
      });
    });

    // Top outlier servers
    const { regionIdx } = getScopeIndices();
    const topSrvs = A.computeTopServers(store, mIdx, regionIdx, t0, t1, 8);
    el.segTopMetric.textContent = `${metric.id} · ${state.regionId}`;
    const sbody = el.topServersTable.querySelector('tbody');
    sbody.innerHTML = topSrvs.map((item) => `
      <tr data-host="${item.server.hostname}">
        <td style="font-weight:700;">${item.server.hostname}</td>
        <td style="font-family:var(--font-sans);color:var(--text-muted);">${item.server.roleLabel}</td>
        <td style="text-align:right;">${store.formatMetricValue(metric, item.mean)}</td>
        <td style="text-align:right;font-weight:700;color:${item.max >= metric.crit ? 'var(--crit-text)' : 'var(--text-primary)'};">${store.formatMetricValue(metric, item.max)}</td>
      </tr>
    `).join('');
    sbody.querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        state.serverHostname = tr.dataset.host;
        state.view = 'timeline';
        renderAll();
        syncUrl();
        toast(`단일 서버 필터: ${state.serverHostname}`);
      });
    });
  }

  function renderAlarmCardsHtml() {
    return store.incidents.map((inc) => {
      const sel = state.selectedIncId === inc.id;
      const exp = state.expandedIncId === inc.id;
      const members = store.rawAlerts.filter((a) => a.groupId === inc.id);
      const statusBadge = inc.status === 'ack'
        ? '<span class="status-chip ack">인지됨</span>'
        : inc.status === 'fp'
        ? '<span class="status-chip fp">오탐 분류</span>'
        : inc.status === 'muted'
        ? '<span class="status-chip mute">15분 음소거</span>'
        : inc.status === 'resolved'
        ? '<span class="status-chip fp">해결됨</span>'
        : '';

      return `
        <div class="alarm-card${sel ? ' selected' : ''}${inc.status === 'ack' ? ' acked' : ''}${inc.status === 'resolved' || inc.status === 'fp' ? ' resolved' : ''}" data-level="${inc.level}" data-inc="${inc.id}">
          <div class="alarm-head">
            <span class="alarm-id">
              <span class="glyph glyph-${inc.level === 'crit' ? 'crit' : inc.level === 'warn' ? 'warn' : 'ok'}" style="${inc.level === 'div' ? 'color:var(--event);' : ''}">${inc.level === 'crit' ? '◆' : inc.level === 'warn' ? '▲' : '◈'}</span>
              <span class="title-txt">${inc.id}</span>
              ${statusBadge}
            </span>
            <span class="mono" style="font-size:10px;color:var(--text-muted);">${store.formatTime(inc.tStart)}</span>
          </div>
          <div style="font-size:11.5px;font-weight:600;">${inc.title}</div>
          <div class="alarm-meta">
            <span>묶음 규칙: ${inc.groupRule}</span>
          </div>
          <div class="alarm-actions">
            <button class="mini-btn primary" data-act="jump" data-inc="${inc.id}">시점 이동</button>
            <button class="mini-btn" data-act="ack" data-inc="${inc.id}">${inc.status === 'ack' ? '인지 해제' : '인지'}</button>
            <button class="mini-btn" data-act="fp" data-inc="${inc.id}">오탐</button>
            <button class="mini-btn" data-act="expand" data-inc="${inc.id}">${exp ? '접기' : `원본 ${members.length}건`}</button>
            <button class="mini-btn danger" data-act="safe" data-inc="${inc.id}">안전조치</button>
          </div>
          ${exp ? `
            <div class="alarm-members">
              ${members.map((al) => `<div class="member-row"><span>${al.host} · ${al.metric}</span><span>${al.val} (${store.formatTime(al.t)})</span></div>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  function renderGpuCalloutHtml(t0, t1) {
    const brk = A.computeGpuBreakdown(store, t0, t1);
    if (brk.ratio < 4.0) return '';
    const maxV = Math.max(1, brk.maxVal);
    return `
      <div class="div-callout">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:11.5px;font-weight:700;color:var(--event);">◈ 세그먼트 편차 감지 (client_crash_rate)</span>
          <button class="mini-btn primary" data-open-seg="1">상세 분석</button>
        </div>
        <div style="font-size:10.5px;color:var(--text-muted);font-family:var(--font-mono);">전체 평균 0.61% · 상위/중앙 비율 ${brk.ratio.toFixed(1)}×</div>
        ${brk.rows.slice(0, 6).map((r) => `
          <div class="div-bar-row">
            <span style="font-weight:${r.v1Crash >= 2 ? 700 : 500};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.cohort.name}</span>
            <span class="div-bar-track"><span class="div-bar-fill${r.v1Crash >= 2 ? ' hot' : ''}" style="display:block;width:${Math.min(100, (r.v1Crash / maxV) * 100).toFixed(1)}%;"></span></span>
            <span style="text-align:right;font-weight:700;color:${r.v1Crash >= 2 ? 'var(--crit-text)' : 'var(--text-secondary)'};">${r.v1Crash.toFixed(2)}%</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderCorrHtml(t0, t1) {
    const { regionIdx, serverIdx } = getScopeIndices();
    const anchorIdx = state.focusedMetricIdx;
    lastCorrelations = A.computeCorrelations(store, anchorIdx, regionIdx, t0, t1, serverIdx);
    const label = state.b0 !== null ? `브러시 ${store.formatTime(t0)}~${store.formatTime(t1)}` : `현재 화면 ${store.formatTime(t0)}~${store.formatTime(t1)}`;

    return `
      <div class="section-hd">
        <span>연관 지표 순위 (기준: ${store.METRICS[anchorIdx].label})</span>
        <span class="mono">${label}</span>
      </div>
      <div class="corr-list">
        ${lastCorrelations.slice(0, state.railTab === 'corr' ? 12 : 7).map((item) => {
          const wPct = Math.round(item.absR * 100);
          const barCls = item.absR < 0.3 ? 'flat' : item.r < 0 ? 'neg' : '';
          const lagCls = item.lag < 0 ? 'lead' : '';
          const lagTxt = item.isAnchor ? '기준' : item.lag < 0 ? `선행 ${item.lag}m` : item.lag > 0 ? `후행 +${item.lag}m` : '동시 0m';
          const deltaTxt = `${item.deltaPct >= 0 ? '+' : ''}${Math.round(item.deltaPct)}%`;
          return `
            <button class="corr-row${item.absR >= 0.7 ? ' strong' : ''}" data-m="${item.metricIdx}" title="클릭: 기준 지표 변경">
              <div class="corr-name-col">
                <div class="corr-name">${item.metric.label} <span class="mono" style="font-size:9.5px;color:var(--text-muted);font-weight:500;">${deltaTxt}</span></div>
                <div class="corr-bar"><span class="${barCls}" style="width:${wPct}%;"></span></div>
              </div>
              <span class="corr-r" style="color:${item.absR < 0.3 ? 'var(--text-muted)' : item.r < 0 ? 'var(--warn-text)' : 'var(--accent)'};">${item.r >= 0 ? '+' : ''}${item.r.toFixed(2)}</span>
              <span class="corr-lag ${lagCls}">${lagTxt}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderLogHtml() {
    const items = [...state.notes].reverse();
    return `
      <div class="section-hd">
        <span>대응 메모 · 타임라인 기록 (${items.length})</span>
        <button class="mini-btn" data-open-pm="1">.md 초안</button>
      </div>
      <div class="log-list">
        ${items.map((n) => `
          <div class="log-item ${n.kind}">
            <div class="log-item-head">
              <span>${n.author}${n.incId ? ` · ${n.incId}` : ''}</span>
              <span>${n.ts}${n.brush ? ` [${n.brush}]` : ''}</span>
            </div>
            <div>${escapeHtml(n.text)}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderRail() {
    const openCount = store.incidents.filter((i) => i.status === 'open').length;
    el.tabAlarmCnt.textContent = String(openCount);
    el.tabAlarmCnt.classList.toggle('crit', openCount > 0);
    el.tabLogCnt.textContent = String(state.notes.length);

    document.querySelectorAll('.rail-tab').forEach((t) => {
      const act = t.dataset.rail === state.railTab;
      t.classList.toggle('active', act);
      t.setAttribute('aria-selected', act ? 'true' : 'false');
    });

    const t0 = state.b0 !== null ? Math.min(state.b0, state.b1) : state.v0;
    const t1 = state.b0 !== null ? Math.max(state.b0, state.b1) : state.v1;

    // Always refresh correlations before rendering lanes too
    const { regionIdx, serverIdx } = getScopeIndices();
    lastCorrelations = A.computeCorrelations(store, state.focusedMetricIdx, regionIdx, t0, t1, serverIdx);

    if (state.railTab === 'combo') {
      const showGpuCallout = state.scenario === '2' || state.selectedIncId === 'INC-302' || state.focusedMetricIdx === 6;
      el.railBody.innerHTML = `
        <div class="section-hd"><span>묶인 알람 (${store.incidents.length}그룹 / 원본 ${store.rawAlerts.length}건)</span></div>
        ${renderAlarmCardsHtml()}
        ${showGpuCallout ? renderGpuCalloutHtml(t0, t1) : ''}
        ${renderCorrHtml(t0, t1)}
      `;
    } else if (state.railTab === 'alarms') {
      el.railBody.innerHTML = `
        <div class="section-hd"><span>원인 기반 묶음 알람</span><span class="mono">${store.rawAlerts.length} → ${store.incidents.length}</span></div>
        ${renderAlarmCardsHtml()}
      `;
    } else if (state.railTab === 'corr') {
      el.railBody.innerHTML = `
        ${renderGpuCalloutHtml(t0, t1)}
        ${renderCorrHtml(t0, t1)}
      `;
    } else {
      el.railBody.innerHTML = renderLogHtml();
    }

    // Bind dynamic handlers
    el.railBody.querySelectorAll('.alarm-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        selectIncident(card.dataset.inc, false);
      });
    });
    el.railBody.querySelectorAll('button[data-act]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const incId = btn.dataset.inc;
        const act = btn.dataset.act;
        if (act === 'jump') selectIncident(incId, true);
        else if (act === 'ack') toggleAckIncident(incId);
        else if (act === 'fp') markFalsePositive(incId);
        else if (act === 'expand') {
          state.expandedIncId = state.expandedIncId === incId ? null : incId;
          renderRail();
        } else if (act === 'safe') openSafeActionForIncident(incId);
      });
    });
    el.railBody.querySelectorAll('.corr-row').forEach((row) => {
      row.addEventListener('click', () => {
        state.focusedMetricIdx = Number(row.dataset.m);
        if (state.focusedMetricIdx === 6) state.expandedMetricIdx = 6;
        renderAll();
        syncUrl();
      });
    });
    const segBtn = el.railBody.querySelector('[data-open-seg]');
    if (segBtn) {
      segBtn.addEventListener('click', () => {
        state.view = 'segment';
        renderAll();
        syncUrl();
      });
    }
    const pmBtn = el.railBody.querySelector('[data-open-pm]');
    if (pmBtn) pmBtn.addEventListener('click', openPostmortemModal);
  }

  function renderAll() {
    clampViewport();
    renderRail();
    renderTopAndVerdict();
    renderTimeline();
    renderMatrixView();
    renderSegmentView();
    renderDemoBar();
  }

  // ==================== INCIDENT ACTIONS & 3 AM SAFETY CONFIRM ====================
  function selectIncident(incId, jump) {
    const inc = store.incidents.find((x) => x.id === incId);
    if (!inc) return;
    state.selectedIncId = incId;
    if (jump) {
      state.v0 = inc.view0;
      state.v1 = inc.view1;
      state.b0 = inc.tBrush0;
      state.b1 = inc.tBrush1;
      state.regionId = inc.regionId;
      state.serverHostname = null;
      state.focusedMetricIdx = store.METRICS.findIndex((m) => m.id === inc.focusMetric);
      state.expandedMetricIdx = inc.id === 'INC-302' ? 6 : -1;
      state.lastFollowLive = false;
      state.view = 'timeline';
      toast(`${inc.id} 구간으로 이동 (${store.formatTime(inc.tBrush0)}~${store.formatTime(inc.tBrush1)})`);
    }
    renderAll();
    syncUrl();
  }

  function toggleAckIncident(incId) {
    const inc = store.incidents.find((x) => x.id === incId);
    if (!inc) return;
    inc.status = inc.status === 'ack' ? 'open' : 'ack';
    addNote(`${inc.id} ${inc.status === 'ack' ? '인지(Ack) 완료' : '인지 해제'}`, 'action', inc.id);
    toast(`${inc.id} ${inc.status === 'ack' ? '인지 완료' : '인지 해제'}`);
    renderAll();
  }

  function markFalsePositive(incId) {
    const inc = store.incidents.find((x) => x.id === incId);
    if (!inc) return;
    inc.status = 'fp';
    addNote(`${inc.id} 오탐(False Positive)으로 분류`, 'action', inc.id);
    toast(`${inc.id} 오탐으로 분류되었습니다`);
    renderAll();
  }

  let confirmCallback = null;
  let confirmToken = 'YES';
  let holdTimer = null;
  let holdStart = 0;

  function openConfirmModal(opts) {
    confirmCallback = opts.onConfirm;
    confirmToken = (opts.token || 'YES').toUpperCase();
    el.confirmTitle.textContent = opts.title || '안전 확인 (오조작 방지)';
    el.confirmScope.textContent = opts.scope;
    el.confirmDesc.textContent = opts.desc;
    el.confirmCodeInput.value = '';
    el.confirmCodeInput.placeholder = `확인 코드 입력: ${confirmToken} 후 Enter`;
    el.confirmHoldFill.style.width = '0%';
    el.confirmHoldLabel.textContent = '1.2초 길게 눌러 실행';
    el.confirmModal.classList.add('show');
    setTimeout(() => el.confirmCodeInput.focus(), 30);
  }

  function closeConfirmModal() {
    clearInterval(holdTimer);
    holdTimer = null;
    confirmCallback = null;
    el.confirmModal.classList.remove('show');
  }

  function executeConfirm() {
    const fn = confirmCallback;
    closeConfirmModal();
    if (fn) fn();
  }

  function openSafeActionForIncident(incId) {
    const inc = store.incidents.find((x) => x.id === incId);
    if (!inc || !inc.relatedAction) return;
    const ra = inc.relatedAction;
    openConfirmModal({
      title: `안전 잠금 · ${ra.label}`,
      scope: ra.scope,
      desc: ra.desc,
      token: ra.token,
      onConfirm: () => {
        inc.status = inc.id === 'INC-303' ? 'muted' : 'ack';
        addNote(`[시뮬레이션 조치] ${ra.label} 실행 완료 (${ra.scope})`, 'action', inc.id);
        toast(`안전 조치 실행됨 (시뮬레이션): ${ra.label}`);
        renderAll();
      },
    });
  }

  // ==================== POSTMORTEM MARKDOWN EXPORT ====================
  function generatePostmortemMarkdown() {
    const inc = store.incidents.find((x) => x.id === state.selectedIncId) || store.incidents[0];
    const t0 = state.b0 !== null ? Math.min(state.b0, state.b1) : inc.tBrush0;
    const t1 = state.b0 !== null ? Math.max(state.b0, state.b1) : inc.tBrush1;
    const { regionIdx, serverIdx } = getScopeIndices();
    const corrs = A.computeCorrelations(store, state.focusedMetricIdx, regionIdx, t0, t1, serverIdx);
    const gpuBrk = A.computeGpuBreakdown(store, t0, t1);
    const relatedNotes = state.notes.filter((n) => !n.incId || n.incId === inc.id);
    const markers = store.MARKERS.filter((m) => m.t >= t0 - 15 && m.t <= t1 + 15);

    const statusMap = { open: '진행 중 (Open)', ack: '인지됨 (Ack)', muted: '15분 음소거', fp: '오탐 분류 (False Positive)', resolved: '해결됨' };

    const lines = [
      `# 사후 보고서 초안 — ${inc.id}`,
      '',
      `- **요약 제목**: ${inc.title}`,
      `- **현재 상태**: ${statusMap[inc.status] || inc.status}`,
      `- **탐지 시각**: ${store.formatTime(inc.tStart)} KST`,
      `- **분석 구간**: ${store.formatTime(t0)} ~ ${store.formatTime(t1)} KST (${Math.round(t1 - t0)}분)`,
      `- **영향 범위**: ${state.serverHostname || (inc.regionId === 'all' ? '전 리전 (5개 / 400대)' : inc.regionId)}`,
      `- **묶인 원본 알람 수**: ${inc.memberCount}건 (${inc.groupRule})`,
      `- **작성 시각**: ${currentWallClock()}`,
      '',
      '## 1. 관찰된 타임라인 (마커 · 대응 메모)',
      '',
      '| 시각 (KST) | 구분 | 내용 |',
      '|---|---|---|',
      ...markers.map((m) => `| ${store.formatTime(m.t)} | ${m.kind.toUpperCase()} | ${m.label} — ${m.detail} |`),
      ...relatedNotes.map((n) => `| ${n.ts} | ${n.author} | ${n.text} |`),
      '',
      `## 2. 선택 구간 상관 지표 (${store.formatTime(t0)}~${store.formatTime(t1)})`,
      '',
      '| 지표 | 변화율 | 상관계수 (r) | 선행/후행 지연 | 구간 최대 |',
      '|---|---:|---:|---:|---:|',
      ...corrs.slice(0, 8).map((c) => {
        const lag = c.isAnchor ? '기준 (0m)' : c.lag < 0 ? `선행 ${c.lag}m` : c.lag > 0 ? `후행 +${c.lag}m` : '동시 0m';
        return `| ${c.metric.label} (\`${c.metric.id}\`) | ${c.deltaPct >= 0 ? '+' : ''}${Math.round(c.deltaPct)}% | ${c.r >= 0 ? '+' : ''}${c.r.toFixed(2)} | ${lag} | ${store.formatMetricValue(c.metric, c.max)} |`;
      }),
      '',
      '## 3. 세그먼트 편차 확인 (클라이언트 GPU)',
      '',
      '| GPU | 이용자 비중 | v1.42.0 크래시율 | v1.42.1 크래시율 |',
      '|---|---:|---:|---:|',
      ...gpuBrk.rows.map((r) => `| ${r.cohort.name} | ${(r.cohort.share * 100).toFixed(1)}% | ${r.v0Crash.toFixed(2)}% | ${r.v1Crash.toFixed(2)}% |`),
      '',
      '## 4. 원인 가설 및 후속 과제',
      '',
      '- [ ] 확정 근본 원인 기재',
      '- [ ] 재발 방지 임계치 / 알람 묶음 규칙 점검',
      '- [ ] 런북 및 배포 전 카나리 체크리스트 업데이트',
      '',
    ];
    return lines.join('\n');
  }

  function openPostmortemModal() {
    el.pmTextarea.value = generatePostmortemMarkdown();
    el.postmortemModal.classList.add('show');
    el.pmTextarea.scrollTop = 0;
    try { el.pmTextarea.setSelectionRange(0, 0); } catch (_) {}
    el.pmTextarea.focus();
  }

  function closePostmortemModal() {
    el.postmortemModal.classList.remove('show');
  }

  // ==================== COMMAND PALETTE & SEARCH ====================
  function buildCommands() {
    return [
      { group: '시나리오', label: '사건 1 시점 열기 (?scenario=1)', hint: 'INC-301', run: () => applyScenarioPreset('1') },
      { group: '시나리오', label: '사건 2 시점 열기 (?scenario=2)', hint: 'INC-302', run: () => applyScenarioPreset('2') },
      { group: '시나리오', label: '사건 3 시점 열기 (?scenario=3)', hint: 'INC-303', run: () => applyScenarioPreset('3') },
      { group: '시나리오', label: '24시간 전체 타임라인 보기', hint: '24h', run: () => applyScenarioPreset('24h') },
      { group: '시나리오', label: '자동 데모 워크스루 시작 (?demo=1)', hint: 'DEMO', run: () => startDemo() },
      { group: '화면 보기', label: '동기화 지표 타임라인', hint: 'g', run: () => { state.view = 'timeline'; renderAll(); syncUrl(); } },
      { group: '화면 보기', label: '400 서버 래스터 매트릭스', hint: 'g', run: () => { state.view = 'matrix'; renderAll(); syncUrl(); } },
      { group: '화면 보기', label: '세그먼트 분석 (GPU / 리전 / TOP 서버)', hint: 'g', run: () => { state.view = 'segment'; renderAll(); syncUrl(); } },
      { group: '리전 필터', label: '전체 리전 (400대)', hint: '0', run: () => { state.regionId = 'all'; state.serverHostname = null; renderAll(); syncUrl(); } },
      ...store.REGIONS.map((r, i) => ({
        group: '리전 필터',
        label: `${r.short} · ${r.name} (${r.id})`,
        hint: String(i + 1),
        run: () => { state.regionId = r.id; state.serverHostname = null; renderAll(); syncUrl(); },
      })),
      { group: '접근성 · 테마', label: '테마 전환 (어두운 / 밝은 테마)', hint: 't', run: () => toggleTheme() },
      { group: '접근성 · 테마', label: '색각 보조 고대비 패턴 강화 토글', hint: 'c', run: () => toggleCB() },
      { group: '데이터 품질 시뮬레이션', label: '실시간 수신 정상 복구', hint: 'LIVE', run: () => setFreshness(null) },
      { group: '데이터 품질 시뮬레이션', label: '데이터 지연 (+4분) 시뮬레이션', hint: 'DELAY', run: () => setFreshness('delayed') },
      { group: '데이터 품질 시뮬레이션', label: '데이터 수신 끊김 시뮬레이션', hint: 'GAP', run: () => setFreshness('offline') },
      { group: '대응 · 보고서', label: '활성 알람 인지 (Ack)', hint: 'a', run: () => toggleAckIncident(state.selectedIncId) },
      { group: '대응 · 보고서', label: '활성 알람 안전조치 (잠금 확인)', hint: 'SAFE', run: () => openSafeActionForIncident(state.selectedIncId) },
      { group: '대응 · 보고서', label: '관찰 메모 추가', hint: 'm', run: () => el.memoInput.focus() },
      { group: '대응 · 보고서', label: '사후 보고서 초안 (.md) 내보내기', hint: 'e', run: () => openPostmortemModal() },
      { group: '대응 · 보고서', label: '현재 화면 상태 URL 복사', hint: 'LINK', run: () => copyShareUrl() },
      ...store.METRICS.map((m, i) => ({
        group: '지표 포커스',
        label: `${m.label} (${m.id})`,
        hint: m.unit,
        run: () => { state.focusedMetricIdx = i; if (i === 6) state.expandedMetricIdx = 6; state.view = 'timeline'; renderAll(); syncUrl(); },
      })),
    ];
  }

  let paletteItems = [];
  let paletteIdx = 0;

  function openPalette() {
    el.paletteInput.value = '';
    paletteIdx = 0;
    renderPaletteList('');
    el.paletteModal.classList.add('show');
    el.paletteInput.focus();
  }

  function closePalette() {
    el.paletteModal.classList.remove('show');
  }

  function renderPaletteList(query) {
    const q = query.trim().toLowerCase();
    const all = buildCommands();
    paletteItems = q ? all.filter((c) => `${c.group} ${c.label} ${c.hint}`.toLowerCase().includes(q)) : all;
    if (paletteIdx >= paletteItems.length) paletteIdx = 0;
    let lastG = '';
    el.paletteList.innerHTML = paletteItems.map((c, i) => {
      const gh = !q && c.group !== lastG ? `<div class="palette-group">${c.group}</div>` : '';
      lastG = c.group;
      return `${gh}<button class="palette-item${i === paletteIdx ? ' active' : ''}" data-pi="${i}"><span>${escapeHtml(c.label)}</span><kbd>${escapeHtml(c.hint)}</kbd></button>`;
    }).join('') || `<div style="padding:18px;text-align:center;color:var(--text-muted);">일치하는 명령이 없습니다.</div>`;
    el.paletteList.querySelectorAll('.palette-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = paletteItems[Number(btn.dataset.pi)];
        closePalette();
        if (it) it.run();
      });
    });
  }

  function runSearchDropdown(query) {
    const q = query.trim().toLowerCase();
    state.searchQuery = query;
    if (!q) {
      el.searchDropdown.hidden = true;
      return;
    }
    const hits = [];
    store.REGIONS.forEach((r) => {
      if (`${r.id} ${r.name} ${r.short}`.toLowerCase().includes(q)) {
        hits.push({ label: `리전 · ${r.short} (${r.name})`, meta: '80대', run: () => { state.regionId = r.id; state.serverHostname = null; renderAll(); syncUrl(); } });
      }
    });
    store.METRICS.forEach((m, i) => {
      if (`${m.id} ${m.label}`.toLowerCase().includes(q)) {
        hits.push({ label: `지표 · ${m.label}`, meta: m.id, run: () => { state.focusedMetricIdx = i; state.view = 'timeline'; renderAll(); syncUrl(); } });
      }
    });
    store.MARKERS.forEach((mk) => {
      if (`${mk.label} ${mk.detail}`.toLowerCase().includes(q)) {
        hits.push({ label: `마커 · ${mk.label}`, meta: store.formatTime(mk.t), run: () => { state.v0 = Math.max(0, mk.t - 15); state.v1 = Math.min(store.tLen, mk.t + 40); state.b0 = Math.max(0, mk.t - 5); state.b1 = Math.min(store.tLen, mk.t + 25); state.view = 'timeline'; renderAll(); syncUrl(); } });
      }
    });
    store.GPU_COHORTS.forEach((g) => {
      if (g.name.toLowerCase().includes(q)) {
        hits.push({ label: `GPU · ${g.name}`, meta: `${(g.share * 100).toFixed(1)}%`, run: () => { state.selectedGpu = g.id; state.view = 'segment'; state.v0 = 938; state.v1 = 1005; renderAll(); syncUrl(); } });
      }
    });
    store.servers.forEach((s) => {
      if (hits.length >= 16) return;
      if (`${s.hostname} ${s.role} ${s.roleLabel}`.toLowerCase().includes(q)) {
        hits.push({ label: `서버 · ${s.hostname}`, meta: `${s.regionId} · ${s.roleLabel}`, run: () => { state.serverHostname = s.hostname; state.regionId = s.regionId; state.view = 'timeline'; renderAll(); syncUrl(); } });
      }
    });

    el.searchDropdown.innerHTML = hits.slice(0, 14).map((h, i) => `
      <button class="search-item${i === 0 ? ' active' : ''}" data-si="${i}">
        <span>${escapeHtml(h.label)}</span>
        <span class="search-item-meta">${escapeHtml(h.meta)}</span>
      </button>
    `).join('') || `<div style="padding:10px;color:var(--text-muted);font-size:11.5px;">결과 없음</div>`;
    el.searchDropdown.hidden = false;
    el.searchDropdown.querySelectorAll('.search-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hit = hits[Number(btn.dataset.si)];
        el.searchDropdown.hidden = true;
        el.searchInput.blur();
        if (hit) hit.run();
      });
    });
  }

  // ==================== DEMO WALKTHROUGH (?demo=1) ====================
  const DEMO_STEPS = [
    {
      kicker: 'DEMO 1 / 6 · 알람 수신 (03:00)',
      text: '원본 알람 14건이 1개 그룹(INC-301)으로 묶여 있습니다. 5개 리전 중 AP-NE만 붉게 이탈했습니다.',
      apply() {
        applyScenarioPreset('1', true);
        state.regionId = 'all';
        state.b0 = null; state.b1 = null;
        renderAll();
      },
    },
    {
      kicker: 'DEMO 2 / 6 · 영향 범위 좁히기',
      text: 'AP-NE 리전을 필터링해 80대 서버만 분리합니다. 다른 4개 리전은 정상입니다.',
      apply() {
        state.regionId = 'ap-ne';
        state.view = 'timeline';
        state.v0 = 1400; state.v1 = 1436;
        renderAll();
      },
    },
    {
      kicker: 'DEMO 3 / 6 · 구간 선택 및 상관·선행 분석',
      text: '02:47~03:05 구간을 선택하면 db_conn_util이 먼저 선행 상승하고, 매치 대기·실패와 CCU 감소가 뒤따릅니다.',
      apply() {
        state.b0 = 1412; state.b1 = 1430;
        state.focusedMetricIdx = 2; // mm_wait_p95 as anchor so db_conn_util shows as 선행!
        state.railTab = 'combo';
        renderAll();
      },
    },
    {
      kicker: 'DEMO 4 / 6 · 400 서버 매트릭스 확인',
      text: '매트릭스 뷰에서 AP-NE의 DB 노드들만 수평 줄로 강하게 포화된 것을 한눈에 확인합니다.',
      apply() {
        state.view = 'matrix';
        state.matrixMetricIdx = 1; // db_conn_util
        state.matrixRole = 'db';
        renderAll();
      },
    },
    {
      kicker: 'DEMO 5 / 6 · 관찰 메모 기록 및 알람 인지',
      text: '타임스탬프와 함께 조사 내용을 메모로 남기고, 알람 그룹을 인지(Ack) 상태로 전환합니다.',
      apply() {
        state.view = 'timeline';
        const inc = store.incidents[0];
        if (inc.status === 'open') inc.status = 'ack';
        if (!state.notes.some((n) => n.text.includes('데모 기록'))) {
          addNote('[데모 기록] ap-ne 정산 배치 #88 직후 db_conn_util 선행 상승 및 매치 지연 연쇄 확인', 'note', 'INC-301');
        }
        renderAll();
      },
    },
    {
      kicker: 'DEMO 6 / 6 · 사후 보고서 마크다운 초안',
      text: '대응 메모, 마커, 선택 구간 상관 지표 표가 담긴 사후 보고서 초안을 마크다운으로 바로 내보냅니다.',
      apply() {
        openPostmortemModal();
      },
    },
  ];

  let demoTimer = null;

  function renderDemoBar() {
    el.demoBar.classList.toggle('show', state.demoActive);
    if (!state.demoActive) return;
    const step = DEMO_STEPS[state.demoStep];
    el.demoKicker.textContent = step.kicker;
    el.demoText.textContent = step.text;
    el.demoToggle.textContent = state.demoPaused ? '재개' : '일시정지';
  }

  function scheduleDemoNext() {
    clearTimeout(demoTimer);
    if (!state.demoActive || state.demoPaused) return;
    if (state.demoStep >= DEMO_STEPS.length - 1) return;
    demoTimer = setTimeout(() => {
      goDemoStep(state.demoStep + 1);
    }, 4500);
  }

  function goDemoStep(idx) {
    state.demoStep = Math.max(0, Math.min(DEMO_STEPS.length - 1, idx));
    DEMO_STEPS[state.demoStep].apply();
    renderDemoBar();
    scheduleDemoNext();
  }

  function startDemo() {
    state.demoActive = true;
    state.demoPaused = false;
    closePostmortemModal();
    goDemoStep(0);
    syncUrl();
  }

  function stopDemo() {
    clearTimeout(demoTimer);
    state.demoActive = false;
    renderDemoBar();
    syncUrl();
  }

  // ==================== HELPERS & SHORTCUTS ====================
  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    renderAll();
    syncUrl();
    toast(state.theme === 'dark' ? '어두운 관제 테마' : '밝은 주간 테마');
  }

  function toggleCB() {
    state.cb = !state.cb;
    renderAll();
    syncUrl();
    toast(state.cb ? '색각 보조 고대비 패턴 강화 ON' : '색각 보조 기본 모드');
  }

  function setFreshness(val) {
    state.simulatedFreshness = val;
    renderAll();
    syncUrl();
    toast(val === null ? '실시간 수신 정상' : val === 'delayed' ? '수신 지연 (+4분) 시뮬레이션' : '수신 끊김 시뮬레이션');
  }

  function cycleFreshness() {
    if (state.simulatedFreshness === null) setFreshness('delayed');
    else if (state.simulatedFreshness === 'delayed') setFreshness('offline');
    else setFreshness(null);
  }

  function copyShareUrl() {
    syncUrl();
    const url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => toast('현재 화면 상태 URL 복사됨')).catch(() => fallbackCopy(url));
    } else {
      fallbackCopy(url);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('클립보드에 복사되었습니다'); } catch (_) { toast('복사 권한 없음 — 주소창을 직접 복사하세요'); }
    ta.remove();
  }

  function cycleView() {
    const order = ['timeline', 'matrix', 'segment'];
    state.view = order[(order.indexOf(state.view) + 1) % order.length];
    renderAll();
    syncUrl();
  }

  // Global keyboard handler (full keyboard-only operability)
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    // Cmd/Ctrl + K always opens command palette
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (el.paletteModal.classList.contains('show')) closePalette();
      else openPalette();
      return;
    }

    // Escape closes modals / search / clears brush
    if (e.key === 'Escape') {
      if (el.paletteModal.classList.contains('show')) { closePalette(); return; }
      if (el.confirmModal.classList.contains('show')) { closeConfirmModal(); return; }
      if (el.postmortemModal.classList.contains('show')) { closePostmortemModal(); return; }
      if (el.helpModal.classList.contains('show')) { el.helpModal.classList.remove('show'); return; }
      if (!el.searchDropdown.hidden) { el.searchDropdown.hidden = true; el.searchInput.blur(); return; }
      if (typing) { e.target.blur(); return; }
      if (state.demoActive) { stopDemo(); return; }
      if (state.b0 !== null) { state.b0 = null; state.b1 = null; renderAll(); syncUrl(); return; }
      return;
    }

    // Palette navigation
    if (el.paletteModal.classList.contains('show')) {
      if (e.key === 'ArrowDown' || (e.key === 'j' && e.ctrlKey)) {
        e.preventDefault();
        paletteIdx = Math.min(paletteItems.length - 1, paletteIdx + 1);
        renderPaletteList(el.paletteInput.value);
      } else if (e.key === 'ArrowUp' || (e.key === 'k' && e.ctrlKey)) {
        e.preventDefault();
        paletteIdx = Math.max(0, paletteIdx - 1);
        renderPaletteList(el.paletteInput.value);
      } else if (e.key === 'Enter' && paletteItems[paletteIdx]) {
        e.preventDefault();
        const it = paletteItems[paletteIdx];
        closePalette();
        it.run();
      }
      return;
    }

    if (typing) return;

    // Shift + Arrows = Keyboard-only Brush Range Selection!
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      if (state.b0 === null || state.b1 === null) {
        const mid = (state.v0 + state.v1) * 0.5;
        state.b0 = Math.round(mid - 6);
        state.b1 = Math.round(mid + 6);
      } else {
        const step = Math.max(2, Math.round((state.v1 - state.v0) * 0.08));
        if (e.key === 'ArrowRight') state.b1 = Math.min(store.tLen, state.b1 + step);
        else state.b0 = Math.max(0, state.b0 - step);
      }
      renderAll();
      syncUrl();
      return;
    }

    if (e.key === '/') {
      e.preventDefault();
      el.searchInput.focus();
      el.searchInput.select();
    } else if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      state.focusedMetricIdx = (state.focusedMetricIdx + 1) % store.METRICS.length;
      laneNodes[state.focusedMetricIdx]?.row.scrollIntoView({ block: 'nearest' });
      renderAll();
      syncUrl();
    } else if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      state.focusedMetricIdx = (state.focusedMetricIdx - 1 + store.METRICS.length) % store.METRICS.length;
      laneNodes[state.focusedMetricIdx]?.row.scrollIntoView({ block: 'nearest' });
      renderAll();
      syncUrl();
    } else if (e.key === ']') {
      const idx = store.incidents.findIndex((x) => x.id === state.selectedIncId);
      selectIncident(store.incidents[(idx + 1) % store.incidents.length].id, true);
    } else if (e.key === '[') {
      const idx = store.incidents.findIndex((x) => x.id === state.selectedIncId);
      selectIncident(store.incidents[(idx - 1 + store.incidents.length) % store.incidents.length].id, true);
    } else if (e.key === 'h' || e.key === 'ArrowLeft') {
      if (state.demoActive && e.key === 'ArrowLeft') { goDemoStep(state.demoStep - 1); return; }
      panBy(-0.2);
    } else if (e.key === 'l' || e.key === 'ArrowRight') {
      if (state.demoActive && e.key === 'ArrowRight') { goDemoStep(state.demoStep + 1); return; }
      panBy(0.2);
    } else if (e.key === '+' || e.key === '=') {
      zoomAt((state.v0 + state.v1) * 0.5, 0.72);
    } else if (e.key === '-' || e.key === '_') {
      zoomAt((state.v0 + state.v1) * 0.5, 1.38);
    } else if (e.key >= '0' && e.key <= '5') {
      const n = Number(e.key);
      state.serverHostname = null;
      state.regionId = n === 0 ? 'all' : store.REGIONS[n - 1].id;
      renderAll();
      syncUrl();
    } else if (e.key === 'm') {
      e.preventDefault();
      el.memoInput.focus();
    } else if (e.key === 'a') {
      toggleAckIncident(state.selectedIncId);
    } else if (e.key === 'e') {
      openPostmortemModal();
    } else if (e.key === 't') {
      toggleTheme();
    } else if (e.key === 'c') {
      toggleCB();
    } else if (e.key === 'g') {
      cycleView();
    } else if (e.key === ' ') {
      e.preventDefault();
      if (state.demoActive) {
        state.demoPaused = !state.demoPaused;
        renderDemoBar();
        if (!state.demoPaused) scheduleDemoNext();
      } else {
        state.livePlaying = !state.livePlaying;
        renderTopAndVerdict();
      }
    } else if (e.key === 'Enter') {
      state.expandedMetricIdx = state.expandedMetricIdx === state.focusedMetricIdx ? -1 : state.focusedMetricIdx;
      renderTimeline();
    } else if (e.key === '?') {
      el.helpModal.classList.add('show');
    }
  });

  // ==================== WIRE UP STATIC CONTROLS ====================
  function bindEvents() {
    el.freshBtn.addEventListener('click', cycleFreshness);
    el.freshRestoreBtn.addEventListener('click', () => setFreshness(null));

    document.querySelectorAll('.scen-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = btn.dataset.scen;
        if (s === 'demo') startDemo();
        else { stopDemo(); applyScenarioPreset(s); }
      });
    });

    el.searchInput.addEventListener('input', (e) => runSearchDropdown(e.target.value));
    el.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = el.searchDropdown.querySelector('.search-item');
        if (first) first.click();
      }
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) el.searchDropdown.hidden = true;
    });

    el.paletteBtn.addEventListener('click', openPalette);
    el.paletteInput.addEventListener('input', (e) => { paletteIdx = 0; renderPaletteList(e.target.value); });
    el.paletteModal.addEventListener('click', (e) => { if (e.target === el.paletteModal) closePalette(); });

    el.playBtn.addEventListener('click', () => { state.livePlaying = !state.livePlaying; renderTopAndVerdict(); });
    el.cbBtn.addEventListener('click', toggleCB);
    el.themeBtn.addEventListener('click', toggleTheme);
    el.helpBtn.addEventListener('click', () => el.helpModal.classList.add('show'));
    el.helpClose.addEventListener('click', () => el.helpModal.classList.remove('show'));
    el.helpModal.addEventListener('click', (e) => { if (e.target === el.helpModal) el.helpModal.classList.remove('show'); });

    document.querySelectorAll('.view-tab').forEach((t) => {
      t.addEventListener('click', () => {
        state.view = t.dataset.view;
        renderAll();
        syncUrl();
      });
    });

    document.querySelectorAll('.rail-tab').forEach((t) => {
      t.addEventListener('click', () => {
        state.railTab = t.dataset.rail;
        renderRail();
        syncUrl();
      });
    });

    el.clearBrushBtn.addEventListener('click', () => { state.b0 = null; state.b1 = null; renderAll(); syncUrl(); });
    el.zoomOutBtn.addEventListener('click', () => zoomAt((state.v0 + state.v1) * 0.5, 1.5));
    el.zoomInBtn.addEventListener('click', () => zoomAt((state.v0 + state.v1) * 0.5, 0.65));
    el.zoom24hBtn.addEventListener('click', () => { state.v0 = 0; state.v1 = store.tLen - 1; state.lastFollowLive = false; renderAll(); syncUrl(); });
    el.zoomLiveBtn.addEventListener('click', () => { state.v1 = store.tLen - 1; state.v0 = Math.max(0, state.v1 - 60); state.lastFollowLive = true; renderAll(); syncUrl(); });

    el.matrixMetricSel.addEventListener('change', (e) => { state.matrixMetricIdx = Number(e.target.value); renderMatrixView(); });
    el.matrixRoleSel.addEventListener('change', (e) => { state.matrixRole = e.target.value; renderMatrixView(); });
    el.matrixRaster.addEventListener('click', (e) => {
      if (!lastMatrixMeta) return;
      const rect = el.matrixRaster.getBoundingClientRect();
      const y = e.clientY - rect.top - lastMatrixMeta.padT;
      const rowIdx = Math.floor((y / lastMatrixMeta.plotH) * lastMatrixMeta.servers.length);
      const srv = lastMatrixMeta.servers[rowIdx];
      if (srv) {
        state.serverHostname = srv.hostname;
        state.regionId = srv.regionId;
        state.view = 'timeline';
        renderAll();
        syncUrl();
        toast(`서버 드릴다운: ${srv.hostname}`);
      }
    });

    // Memo dock
    function submitMemo() {
      const val = el.memoInput.value.trim();
      if (!val) return;
      addNote(val, 'note', state.selectedIncId);
      el.memoInput.value = '';
      toast('관찰 메모가 기록되었습니다');
    }
    el.memoAddBtn.addEventListener('click', submitMemo);
    el.memoInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitMemo(); });

    el.shareUrlBtn.addEventListener('click', copyShareUrl);
    el.postmortemBtn.addEventListener('click', openPostmortemModal);
    el.pmClose.addEventListener('click', closePostmortemModal);
    el.postmortemModal.addEventListener('click', (e) => { if (e.target === el.postmortemModal) closePostmortemModal(); });
    el.pmCopy.addEventListener('click', () => {
      const txt = el.pmTextarea.value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => toast('사후 보고서 마크다운 복사됨')).catch(() => fallbackCopy(txt));
      } else fallbackCopy(txt);
    });
    el.pmDownload.addEventListener('click', () => {
      const blob = new Blob([el.pmTextarea.value], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `postmortem-${state.selectedIncId || 'incident'}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`다운로드: postmortem-${state.selectedIncId || 'incident'}.md`);
    });

    // Safe hold-to-confirm handlers
    function startHold() {
      if (holdTimer) return;
      holdStart = performance.now();
      holdTimer = setInterval(() => {
        const pct = Math.min(100, ((performance.now() - holdStart) / 1200) * 100);
        el.confirmHoldFill.style.width = `${pct}%`;
        el.confirmHoldLabel.textContent = pct >= 100 ? '실행!' : `유지 중… ${Math.round(pct)}%`;
        if (pct >= 100) executeConfirm();
      }, 30);
    }
    function stopHold() {
      clearInterval(holdTimer);
      holdTimer = null;
      el.confirmHoldFill.style.width = '0%';
      el.confirmHoldLabel.textContent = '1.2초 길게 눌러 실행';
    }
    el.confirmHoldBtn.addEventListener('pointerdown', startHold);
    el.confirmHoldBtn.addEventListener('pointerup', stopHold);
    el.confirmHoldBtn.addEventListener('pointerleave', stopHold);
    el.confirmCancel.addEventListener('click', closeConfirmModal);
    el.confirmClose.addEventListener('click', closeConfirmModal);
    el.confirmModal.addEventListener('click', (e) => { if (e.target === el.confirmModal) closeConfirmModal(); });
    el.confirmCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && el.confirmCodeInput.value.trim().toUpperCase() === confirmToken) {
        executeConfirm();
      }
    });

    // Demo bar controls
    el.demoPrev.addEventListener('click', () => goDemoStep(state.demoStep - 1));
    el.demoNext.addEventListener('click', () => goDemoStep(state.demoStep + 1));
    el.demoToggle.addEventListener('click', () => {
      state.demoPaused = !state.demoPaused;
      renderDemoBar();
      if (!state.demoPaused) scheduleDemoNext();
    });
    el.demoExit.addEventListener('click', stopDemo);

    attachMinimapEvents();
    attachPinEvents();

    window.addEventListener('resize', () => {
      renderTopAndVerdict();
      renderTimeline();
      renderMatrixView();
      renderSegmentView();
    });
  }

  // Live streaming simulation: appends 4,800 real Float32 points (400 servers × 12 metrics) every 2.2s
  setInterval(() => {
    if (!state.livePlaying) return;
    if (store.tickLive(state.simulatedFreshness === 'offline')) {
      if (state.lastFollowLive) {
        const span = state.v1 - state.v0;
        state.v1 = store.tLen - 1;
        state.v0 = Math.max(0, state.v1 - span);
      }
      renderTopAndVerdict();
      renderTimeline();
      renderMatrixView();
      renderSegmentView();
    }
  }, 2200);

  // Expose lightweight diagnostics hook for automated verification
  window.__liveops = {
    getStats: () => ({
      totalPoints: store.totalPoints,
      tLen: store.tLen,
      genMs: store.genMs,
      lastDrawMs: Number(lastDrawMs.toFixed(2)),
      fps: lastMeasuredFps,
      view: state.view,
      theme: state.theme,
      cb: state.cb,
      scenario: state.scenario,
      demoActive: state.demoActive,
      demoStep: state.demoStep,
      regionId: state.regionId,
      v0: Math.round(state.v0),
      v1: Math.round(state.v1),
      b0: state.b0 !== null ? Math.round(state.b0) : null,
      b1: state.b1 !== null ? Math.round(state.b1) : null,
      freshness: state.simulatedFreshness || 'live',
      correlations: lastCorrelations.slice(0, 5).map((c) => ({ id: c.metric.id, r: Number(c.r.toFixed(2)), lag: c.lag })),
    }),
    setViewport: (v0, v1) => { state.v0 = v0; state.v1 = v1; state.lastFollowLive = false; renderTimeline(); },
    setBrush: (b0, b1) => { state.b0 = b0; state.b1 = b1; renderAll(); },
    setView: (v) => { state.view = v; renderAll(); },
    setFreshness,
    toggleTheme,
    toggleCB,
    openPalette,
    openPostmortemModal,
    openSafeActionForIncident,
    goDemoStep,
  };

  // ==================== BOOTSTRAP ====================
  buildFleetStrip();
  buildLaneRows();
  populateMatrixSelect();
  parseInitialParams();
  if (state.searchQuery) el.searchInput.value = state.searchQuery;
  bindEvents();
  renderAll();
  syncUrl();

  if (state.demoActive) {
    goDemoStep(0);
  }
})();
