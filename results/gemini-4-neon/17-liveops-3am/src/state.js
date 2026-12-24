// Central application state, file://-safe URL state sync, response notes, and undo manager
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function readUrlParams() {
    const params = new URLSearchParams();
    try {
      const sp = new URLSearchParams(window.location.search || '');
      sp.forEach((v, k) => params.set(k, v));
    } catch (_) {}
    try {
      const hash = (window.location.hash || '').replace(/^#/, '');
      if (hash && hash.indexOf('=') !== -1) {
        const hp = new URLSearchParams(hash);
        hp.forEach((v, k) => params.set(k, v));
      }
    } catch (_) {}
    return params;
  }

  class AppState {
    constructor(engine) {
      this.engine = engine;
      this.listeners = new Set();
      this.undoStack = [];
      this._urlTimer = null;

      // Core state
      this.scenario = 'default';
      this.demoActive = false;
      this.nowTick = CFG.SCENARIOS.default.nowTick;
      this.viewStart = this.nowTick - 90;
      this.viewEnd = this.nowTick;
      this.brushStart = null;
      this.brushEnd = null;
      this.region = 'ALL';
      this.serverIndex = -1; // -1 = none
      this.metrics = ['match_p99']; // lane 0 is primary; up to 4 synchronized lanes
      this.viewMode = 'timeline'; // 'timeline' | 'cohort'
      this.selectedCohort = null; // { verIdx: 1, gpuIdx: 7 } overlaid on client_crash lane
      this.activeTab = 'alerts'; // 'alerts' | 'correlate' | 'notes'
      this.activeAlertId = null;
      this.expandedAlerts = new Set();
      this.alertOverrides = {}; // id -> 'ack' | 'false_positive' | 'active'
      this.interactionMode = 'brush'; // 'brush' | 'pan'
      this.theme = 'dark'; // 'dark' | 'light'
      this.patternBoost = false; // extra hatch/pattern accessibility boost (shapes always on!)
      this.feedMode = 'live'; // 'live' | 'delayed' | 'disconnected'
      this.livePaused = false;
      this.lastTickWallMs = Date.now();
      this.searchQuery = '';

      // Keyboard navigation cursor state
      this.focusZone = 'alerts'; // 'regions' | 'alerts' | 'correlate' | 'notes' | 'chart'
      this.listCursor = 0;

      // Response notes (timestamped investigation timeline)
      this.notes = [];

      // Cached derived outputs
      this.alertGroups = [];
      this.verdict = null;
      this.rangeAnalysis = null;

      // Hover state (transient, never serialized to URL)
      this.hoverTick = -1;
      this.hoverLane = -1;
      this.hoverServerIndex = -1;
      this.hoverMarkerId = null;

      this._initFromUrl();
      this._loadNotesFromStorage();
      this.recomputeDerived();
    }

    get historyStart() {
      return Math.max(0, this.nowTick - CFG.TIMELINE.WINDOW_MINUTES + 1);
    }

    get primaryMetric() {
      return this.metrics[0] || 'match_p99';
    }

    _initFromUrl() {
      const p = readUrlParams();
      const scParam = p.get('scenario');
      const demoParam = p.get('demo');

      if (demoParam === '1' || demoParam === 'true') {
        this.demoActive = true;
        this.applyScenario('1', { silent: true, skipUrl: true });
      } else if (scParam && CFG.SCENARIOS[scParam]) {
        this.applyScenario(scParam, { silent: true, skipUrl: true });
      } else {
        this.applyScenario('default', { silent: true, skipUrl: true });
      }

      // Apply explicit URL overrides (so shared links restore exact state!)
      const nowP = parseInt(p.get('now'), 10);
      if (!Number.isNaN(nowP) && nowP >= CFG.TIMELINE.WINDOW_MINUTES && nowP < CFG.TIMELINE.CAPACITY) {
        this.engine.ensureTick(nowP);
        this.nowTick = nowP;
      }

      const t0 = parseFloat(p.get('t0'));
      const t1 = parseFloat(p.get('t1'));
      if (!Number.isNaN(t0) && !Number.isNaN(t1) && t1 > t0 + 2) {
        this.viewStart = Math.max(this.historyStart, Math.min(this.nowTick - 5, t0));
        this.viewEnd = Math.max(this.viewStart + 5, Math.min(this.nowTick, t1));
      }

      const b0 = parseInt(p.get('b0'), 10);
      const b1 = parseInt(p.get('b1'), 10);
      if (!Number.isNaN(b0) && !Number.isNaN(b1) && Math.abs(b1 - b0) >= 1) {
        this.brushStart = Math.max(this.historyStart, Math.min(b0, b1));
        this.brushEnd = Math.min(this.nowTick, Math.max(b0, b1));
      }

      const regP = p.get('region');
      if (regP === 'ALL' || CFG.REGIONS.some((r) => r.id === regP)) {
        this.region = regP;
      }

      const srvP = p.get('server');
      if (srvP) {
        const sObj = CFG.SERVERS.find((s) => s.id === srvP);
        if (sObj) {
          this.serverIndex = sObj.index;
          this.region = sObj.regionId;
        }
      }

      const metP = p.get('metrics');
      if (metP) {
        const valid = metP
          .split(',')
          .map((id) => id.trim())
          .filter((id) => Boolean(CFG.METRIC_BY_ID[id]))
          .slice(0, 4);
        if (valid.length > 0) this.metrics = valid;
      }

      const viewP = p.get('view');
      if (viewP === 'cohort' || viewP === 'timeline') {
        this.viewMode = viewP;
      }

      const cohortP = p.get('cohort');
      if (cohortP && /^\d+:\d+$/.test(cohortP)) {
        const [vI, gI] = cohortP.split(':').map(Number);
        if (vI >= 0 && vI <= 1 && gI >= 0 && gI < CFG.GPU_COHORTS.length) {
          this.selectedCohort = { verIdx: vI, gpuIdx: gI };
        }
      }

      const tabP = p.get('tab');
      if (tabP === 'alerts' || tabP === 'correlate' || tabP === 'notes') {
        this.activeTab = tabP;
      }

      const alertP = p.get('alert');
      if (alertP) {
        this.activeAlertId = alertP;
        this.expandedAlerts.add(alertP);
      }

      const themeP = p.get('theme');
      if (themeP === 'light' || themeP === 'dark') {
        this.theme = themeP;
      }

      if (p.get('cb') === '1') {
        this.patternBoost = true;
      }

      const feedP = p.get('feed');
      if (feedP === 'delayed' || feedP === 'disconnected' || feedP === 'live') {
        this.feedMode = feedP;
      }

      if (p.get('paused') === '1') {
        this.livePaused = true;
      }
    }

    applyScenario(scId, opts) {
      const options = opts || {};
      const sc = CFG.SCENARIOS[scId] || CFG.SCENARIOS.default;
      this.scenario = sc.id;
      this.engine.ensureTick(sc.nowTick);
      this.nowTick = sc.nowTick;
      this.viewEnd = sc.nowTick;
      this.viewStart = Math.max(this.historyStart, sc.nowTick - sc.viewSpan);
      this.brushStart = null;
      this.brushEnd = null;
      this.region = sc.region;
      this.serverIndex = -1;
      this.metrics = sc.metrics.slice();
      this.viewMode = sc.viewMode;
      this.selectedCohort = null;
      this.activeTab = 'alerts';
      this.activeAlertId = null;
      this.expandedAlerts.clear();
      this.alertOverrides = {};
      this.feedMode = 'live';
      this.livePaused = false;
      this.lastTickWallMs = Date.now();
      this.listCursor = 0;

      if (!options.silent) {
        this._loadNotesFromStorage();
        this.recomputeDerived();
        if (!options.skipUrl) this.syncUrl();
        this.emit('full');
      }
    }

    _storageKey() {
      return `liveops_3am_notes_${this.scenario}`;
    }

    _loadNotesFromStorage() {
      try {
        const raw = window.localStorage.getItem(this._storageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            this.notes = parsed;
            return;
          }
        }
      } catch (_) {}
      this.notes = [];
    }

    _saveNotesToStorage() {
      try {
        window.localStorage.setItem(this._storageKey(), JSON.stringify(this.notes));
      } catch (_) {}
    }

    recomputeDerived() {
      this.alertGroups = LiveOps.Analytics.computeAlertGroups(
        this.engine,
        this.nowTick,
        this.historyStart,
        this.alertOverrides
      );
      this.verdict = LiveOps.Analytics.computeVerdict(
        this.engine,
        this.nowTick,
        this.feedMode,
        this.alertGroups
      );
      if (this.brushStart !== null && this.brushEnd !== null) {
        this.rangeAnalysis = LiveOps.Analytics.analyzeRange(
          this.engine,
          this.primaryMetric,
          this.region,
          this.serverIndex,
          this.brushStart,
          this.brushEnd,
          this.historyStart
        );
      } else {
        this.rangeAnalysis = null;
      }
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit(kind) {
      this.listeners.forEach((fn) => {
        try {
          fn(kind || 'full', this);
        } catch (err) {
          console.error('[LiveOps listener error]', err);
        }
      });
    }

    buildShareParams() {
      const p = new URLSearchParams();
      if (this.scenario && this.scenario !== 'default') p.set('scenario', this.scenario);
      if (this.demoActive) p.set('demo', '1');
      p.set('now', String(this.nowTick));
      p.set('t0', String(Math.round(this.viewStart)));
      p.set('t1', String(Math.round(this.viewEnd)));
      if (this.brushStart !== null && this.brushEnd !== null) {
        p.set('b0', String(Math.round(this.brushStart)));
        p.set('b1', String(Math.round(this.brushEnd)));
      }
      if (this.region !== 'ALL') p.set('region', this.region);
      if (this.serverIndex >= 0) p.set('server', CFG.SERVERS[this.serverIndex].id);
      p.set('metrics', this.metrics.join(','));
      if (this.viewMode !== 'timeline') p.set('view', this.viewMode);
      if (this.selectedCohort) {
        p.set('cohort', `${this.selectedCohort.verIdx}:${this.selectedCohort.gpuIdx}`);
      }
      if (this.activeAlertId) p.set('alert', this.activeAlertId);
      if (this.activeTab !== 'alerts') p.set('tab', this.activeTab);
      p.set('theme', this.theme);
      if (this.patternBoost) p.set('cb', '1');
      if (this.feedMode !== 'live') p.set('feed', this.feedMode);
      if (this.livePaused) p.set('paused', '1');
      return p;
    }

    getShareUrl() {
      const base = window.location.href.split('?')[0].split('#')[0];
      const qs = this.buildShareParams().toString();
      return `${base}?${qs}`;
    }

    syncUrl() {
      if (this._urlTimer) clearTimeout(this._urlTimer);
      this._urlTimer = setTimeout(() => {
        const qs = this.buildShareParams().toString();
        try {
          const base = window.location.href.split('?')[0].split('#')[0];
          window.history.replaceState(null, '', `${base}?${qs}`);
        } catch (_) {
          // Graceful fallback if a strict file:// environment disallows query replaceState
          try {
            window.location.hash = qs;
          } catch (__) {}
        }
      }, 120);
    }

    // --- State mutations ---

    setViewport(start, end) {
      const minT = this.historyStart;
      const maxT = this.nowTick;
      let s = Math.max(minT, start);
      let e = Math.min(maxT, end);
      if (e - s < 8) {
        const mid = (s + e) / 2;
        s = Math.max(minT, mid - 4);
        e = Math.min(maxT, s + 8);
      }
      this.viewStart = s;
      this.viewEnd = e;
      this.syncUrl();
      this.emit('viewport');
    }

    zoomPreset(minutes) {
      const end = Math.min(this.nowTick, Math.max(this.viewEnd, this.historyStart + minutes));
      const start = Math.max(this.historyStart, end - minutes);
      this.setViewport(start, end);
    }

    zoomByFactor(factor, anchorRatio) {
      const span = this.viewEnd - this.viewStart;
      const newSpan = Math.max(10, Math.min(CFG.TIMELINE.WINDOW_MINUTES, span * factor));
      const ratio = typeof anchorRatio === 'number' ? anchorRatio : 0.5;
      const anchor = this.viewStart + span * ratio;
      let s = anchor - newSpan * ratio;
      let e = s + newSpan;
      if (e > this.nowTick) {
        e = this.nowTick;
        s = Math.max(this.historyStart, e - newSpan);
      }
      if (s < this.historyStart) {
        s = this.historyStart;
        e = Math.min(this.nowTick, s + newSpan);
      }
      this.setViewport(s, e);
    }

    panByFraction(frac) {
      const span = this.viewEnd - this.viewStart;
      const delta = span * frac;
      let s = this.viewStart + delta;
      let e = this.viewEnd + delta;
      if (s < this.historyStart) {
        s = this.historyStart;
        e = Math.min(this.nowTick, s + span);
      }
      if (e > this.nowTick) {
        e = this.nowTick;
        s = Math.max(this.historyStart, e - span);
      }
      this.setViewport(s, e);
    }

    setBrush(t0, t1, opts) {
      const options = opts || {};
      if (t0 === null || t1 === null) {
        this.brushStart = null;
        this.brushEnd = null;
        this.rangeAnalysis = null;
        this.syncUrl();
        this.emit('brush');
        return;
      }
      const a = Math.max(this.historyStart, Math.min(this.nowTick, Math.round(Math.min(t0, t1))));
      const b = Math.max(this.historyStart, Math.min(this.nowTick, Math.round(Math.max(t0, t1))));
      if (b - a < 2) {
        this.brushStart = null;
        this.brushEnd = null;
        this.rangeAnalysis = null;
        this.syncUrl();
        this.emit('brush');
        return;
      }
      this.brushStart = a;
      this.brushEnd = b;
      this.rangeAnalysis = LiveOps.Analytics.analyzeRange(
        this.engine,
        this.primaryMetric,
        this.region,
        this.serverIndex,
        a,
        b,
        this.historyStart
      );
      if (!options.keepTab) {
        this.activeTab = 'correlate';
      }
      this.syncUrl();
      this.emit('brush');
    }

    setRegion(regionId) {
      this.region = regionId;
      this.serverIndex = -1;
      this.recomputeDerived();
      this.syncUrl();
      this.emit('scope');
    }

    setServer(serverIndex) {
      if (serverIndex < 0 || serverIndex >= CFG.TOTAL_SERVERS) {
        this.serverIndex = -1;
      } else {
        this.serverIndex = serverIndex;
        this.region = CFG.SERVERS[serverIndex].regionId;
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('scope');
    }

    setPrimaryMetric(metricId) {
      if (!CFG.METRIC_BY_ID[metricId]) return;
      const rest = this.metrics.filter((id) => id !== metricId);
      this.metrics = [metricId, ...rest].slice(0, 4);
      this.recomputeDerived();
      this.syncUrl();
      this.emit('metrics');
    }

    toggleMetricLane(metricId) {
      if (!CFG.METRIC_BY_ID[metricId]) return;
      const idx = this.metrics.indexOf(metricId);
      if (idx === -1) {
        if (this.metrics.length >= 4) {
          this.metrics = [...this.metrics.slice(0, 3), metricId];
        } else {
          this.metrics = [...this.metrics, metricId];
        }
      } else if (this.metrics.length > 1) {
        this.metrics = this.metrics.filter((id) => id !== metricId);
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('metrics');
    }

    setViewMode(mode) {
      this.viewMode = mode === 'cohort' ? 'cohort' : 'timeline';
      this.syncUrl();
      this.emit('viewMode');
    }

    setSelectedCohort(verIdx, gpuIdx) {
      if (verIdx === null || gpuIdx === null) {
        this.selectedCohort = null;
      } else {
        this.selectedCohort = { verIdx, gpuIdx };
        if (!this.metrics.includes('client_crash')) {
          this.metrics = ['client_crash', ...this.metrics].slice(0, 4);
        }
        this.viewMode = 'timeline';
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('cohort');
    }

    setTheme(theme) {
      this.theme = theme === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', this.theme);
      this.syncUrl();
      this.emit('theme');
    }

    toggleTheme() {
      this.setTheme(this.theme === 'dark' ? 'light' : 'dark');
    }

    togglePatternBoost() {
      this.patternBoost = !this.patternBoost;
      document.documentElement.setAttribute('data-cb-boost', this.patternBoost ? '1' : '0');
      this.syncUrl();
      this.emit('theme');
    }

    setFeedMode(mode) {
      this.feedMode = mode;
      this.recomputeDerived();
      this.syncUrl();
      this.emit('feed');
    }

    toggleLivePaused() {
      this.livePaused = !this.livePaused;
      this.lastTickWallMs = Date.now();
      this.syncUrl();
      this.emit('live');
    }

    setActiveTab(tab) {
      this.activeTab = tab;
      this.listCursor = 0;
      this.syncUrl();
      this.emit('tab');
    }

    focusAlertGroup(groupId, opts) {
      const options = opts || {};
      const g = this.alertGroups.find((x) => x.id === groupId);
      if (!g) return;
      this.activeAlertId = g.id;
      this.expandedAlerts.add(g.id);
      this.region = g.region;
      this.serverIndex = -1;
      if (options.loadMetrics !== false) {
        this.metrics = [g.primaryMetric];
      }
      // Zoom smoothly to window around alert
      const span = Math.max(45, (g.brushEnd - g.brushStart) * 2.8);
      const end = Math.min(this.nowTick, Math.max(g.brushEnd + 6, g.brushStart + span));
      const start = Math.max(this.historyStart, Math.min(g.brushStart - 12, end - span));
      this.viewStart = start;
      this.viewEnd = end;
      if (options.autoBrush) {
        this.brushStart = g.brushStart;
        this.brushEnd = g.brushEnd;
      }
      if (g.viewMode === 'cohort' && options.openCohort) {
        this.viewMode = 'cohort';
      } else {
        this.viewMode = 'timeline';
      }
      this.recomputeDerived();
      this.syncUrl();
      this.emit('full');
    }

    // Safe reversible triage action with undo support
    setAlertStatus(groupId, newStatus) {
      const prevStatus = this.alertOverrides[groupId];
      const grp = this.alertGroups.find((g) => g.id === groupId);
      this.alertOverrides[groupId] = newStatus;

      const labelMap = {
        ack: '경보 확인(Ack)',
        false_positive: '오탐 처리(False Positive)',
        active: '활성 복원',
      };
      const undoLabel = `${grp ? grp.title : groupId} · ${labelMap[newStatus] || newStatus}`;

      this.pushUndo({
        label: undoLabel,
        undo: () => {
          if (prevStatus === undefined) delete this.alertOverrides[groupId];
          else this.alertOverrides[groupId] = prevStatus;
          this.recomputeDerived();
          this.emit('alerts');
        },
      });

      this.recomputeDerived();
      this.emit('alerts');
      return undoLabel;
    }

    addNote(text, tag, opts) {
      const clean = (text || '').trim();
      if (!clean) return null;
      const options = opts || {};
      const now = new Date();
      const wallHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const scopeLabel =
        this.serverIndex >= 0
          ? CFG.SERVERS[this.serverIndex].id
          : this.region === 'ALL'
          ? 'Global'
          : this.region;
      const ctxParts = [scopeLabel, CFG.METRIC_BY_ID[this.primaryMetric].short];
      if (this.brushStart !== null && this.brushEnd !== null) {
        ctxParts.push(`${CFG.formatTickHM(this.brushStart)}~${CFG.formatTickHM(this.brushEnd)}`);
      }
      if (this.selectedCohort) {
        ctxParts.push(
          `${CFG.CLIENT_VERSIONS[this.selectedCohort.verIdx].id} ${CFG.GPU_COHORTS[this.selectedCohort.gpuIdx].name}`
        );
      }

      const note = {
        id: 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        simTick: this.nowTick,
        simTime: CFG.formatTickHM(this.nowTick),
        wallTime: wallHM,
        tag: tag || '관찰',
        text: clean,
        context: options.context || ctxParts.join(' · '),
        shareUrl: this.getShareUrl(),
      };
      this.notes.push(note);
      this._saveNotesToStorage();

      if (!options.noUndo) {
        this.pushUndo({
          label: '메모 추가됨',
          undo: () => {
            this.notes = this.notes.filter((n) => n.id !== note.id);
            this._saveNotesToStorage();
            this.emit('notes');
          },
        });
      }
      this.emit('notes');
      return note;
    }

    deleteNote(noteId) {
      const idx = this.notes.findIndex((n) => n.id === noteId);
      if (idx === -1) return;
      const removed = this.notes[idx];
      this.notes.splice(idx, 1);
      this._saveNotesToStorage();
      this.pushUndo({
        label: '메모 삭제됨',
        undo: () => {
          this.notes.splice(idx, 0, removed);
          this._saveNotesToStorage();
          this.emit('notes');
        },
      });
      this.emit('notes');
    }

    clearNotes() {
      if (!this.notes.length) return;
      const backup = this.notes.slice();
      this.notes = [];
      this._saveNotesToStorage();
      this.pushUndo({
        label: `메모 ${backup.length}건 초기화됨`,
        undo: () => {
          this.notes = backup;
          this._saveNotesToStorage();
          this.emit('notes');
        },
      });
      this.emit('notes');
    }

    pushUndo(entry) {
      this.undoStack.push(entry);
      if (this.undoStack.length > 25) this.undoStack.shift();
      this.emit('toast', entry);
    }

    undoLast() {
      const entry = this.undoStack.pop();
      if (!entry) return null;
      entry.undo();
      return entry.label;
    }

    // Advance live simulation by 1 minute bucket
    advanceLiveTick() {
      if (this.livePaused || this.feedMode === 'disconnected') return false;
      if (this.nowTick >= CFG.TIMELINE.CAPACITY - 1) return false;

      const wasAtLiveEdge = Math.abs(this.viewEnd - this.nowTick) <= 1.5;
      const span = this.viewEnd - this.viewStart;

      this.nowTick += 1;
      this.engine.ensureTick(this.nowTick);
      this.lastTickWallMs = Date.now();

      if (wasAtLiveEdge) {
        this.viewEnd = this.nowTick;
        this.viewStart = Math.max(this.historyStart, this.viewEnd - span);
      } else if (this.viewStart < this.historyStart) {
        this.viewStart = this.historyStart;
      }

      this.recomputeDerived();
      this.emit('liveTick');
      return true;
    }
  }

  LiveOps.AppState = AppState;
})(window);
