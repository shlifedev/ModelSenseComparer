// Full UI controller: DOM rendering, keyboard navigation (j/k, /, Cmd+K, shortcuts),
// command palette, quick search, modals, marker popover, undo toast, and accessibility.
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSparkSvg(values, baseMean) {
    if (!values || values.length < 2) return '';
    const valid = values.filter((v) => !Number.isNaN(v));
    if (valid.length < 2) return '';
    let mn = Math.min(...valid, Number.isNaN(baseMean) ? Infinity : baseMean);
    let mx = Math.max(...valid, Number.isNaN(baseMean) ? -Infinity : baseMean);
    const rng = Math.max(1e-6, mx - mn);
    const W = 82, H = 22, pad = 2;
    const pts = [];
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (Number.isNaN(v)) continue;
      const x = pad + (i / (values.length - 1)) * (W - pad * 2);
      const y = H - pad - ((v - mn) / rng) * (H - pad * 2);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const baseY = Number.isNaN(baseMean)
      ? -10
      : H - pad - ((baseMean - mn) / rng) * (H - pad * 2);
    return `
      <svg class="corr-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true">
        ${
          baseY >= 0 && baseY <= H
            ? `<line x1="0" y1="${baseY.toFixed(1)}" x2="${W}" y2="${baseY.toFixed(1)}" stroke="var(--border-strong)" stroke-dasharray="2 2" stroke-width="1"/>`
            : ''
        }
        <polyline fill="none" stroke="var(--accent)" stroke-width="1.6" points="${pts.join(' ')}" />
      </svg>
    `;
  }

  class UIController {
    constructor(state, chartCanvas) {
      this.state = state;
      this.chartCanvas = chartCanvas;
      this.demo = null;
      this.activeNoteTag = '관찰';
      this.paletteOpen = false;
      this.paletteItems = [];
      this.paletteIdx = 0;
      this.searchItems = [];
      this.searchIdx = 0;
      this.toastTimer = null;

      this.regionCanvases = [];
      this.cohortSparkCanvas = null;

      this._buildStaticSkeleton();
      this._bindGlobalEvents();
      this._bindKeyboard();

      document.documentElement.setAttribute('data-theme', state.theme);
      document.documentElement.setAttribute('data-cb-boost', state.patternBoost ? '1' : '0');

      this.renderAll();
    }

    setDemoController(demo) {
      this.demo = demo;
    }

    _buildStaticSkeleton() {
      // Build 5 Region cards + 1 Client Cohort mini card in fleet-strip
      const strip = document.getElementById('fleet-strip');
      strip.innerHTML =
        CFG.REGIONS.map(
          (reg, idx) => `
          <div class="region-card" data-region-card="${reg.id}" tabindex="0" role="button" aria-label="${reg.id} 리전 80대 서버 상태">
            <div class="region-head">
              <span class="region-name">
                <span class="reg-shape" id="reg-shape-${idx}">●</span>
                <span class="mono">${reg.id}</span>
              </span>
              <span class="region-badge mono" id="reg-badge-${idx}">80/80</span>
            </div>
            <canvas class="region-canvas" id="reg-canvas-${idx}" data-region-idx="${idx}"></canvas>
            <div class="region-foot">
              <span>${reg.label} · 80대</span>
              <span class="mono" id="reg-foot-${idx}">CCU -</span>
            </div>
          </div>
        `
        ).join('') +
        `
          <button type="button" class="cohort-mini-card" id="cohort-mini-card" aria-label="클라이언트 GPU 코호트 크래시 편차 보기">
            <div class="region-head">
              <span class="region-name">
                <span id="cohort-mini-shape">●</span>
                <span>클라이언트</span>
              </span>
              <span class="region-badge mono" id="cohort-mini-badge">1.0×</span>
            </div>
            <canvas class="cohort-spark-canvas" id="cohort-spark-canvas"></canvas>
            <div class="region-foot">
              <span>GPU × 빌드</span>
              <span class="mono" id="cohort-mini-foot">평균 -</span>
            </div>
          </button>
        `;

      this.regionCanvases = CFG.REGIONS.map((_, idx) => document.getElementById(`reg-canvas-${idx}`));
      this.cohortSparkCanvas = document.getElementById('cohort-spark-canvas');

      // Populate metric dropdown
      const mSel = document.getElementById('metric-select');
      mSel.innerHTML = CFG.METRICS.map(
        (m) => `<option value="${m.id}">${m.name} (${m.unit})</option>`
      ).join('');
    }

    _bindGlobalEvents() {
      const st = this.state;

      // Region cards & 400-server cell hover/click
      const hud = document.getElementById('server-hud');
      this.regionCanvases.forEach((cv, rIdx) => {
        const reg = CFG.REGIONS[rIdx];
        cv.addEventListener('pointermove', (e) => {
          const sIdx = LiveOps.FleetCanvas.hitTestRegionMatrix(cv, e.clientX, e.clientY);
          if (sIdx !== st.hoverServerIndex) {
            st.hoverServerIndex = sIdx;
            this.renderFleetCanvases();
          }
          if (sIdx >= 0) {
            const srv = CFG.SERVERS[sIdx];
            const t = st.nowTick;
            const status = st.engine.getServerStatus(sIdx, t, st.feedMode);
            const stText =
              status === 2 ? '◆ 긴급' : status === 1 ? '▲ 주의' : status === -1 ? '⊘ 미수신' : '● 정상';
            const dbv = st.engine.getServerValue(sIdx, 1, t);
            const mp = st.engine.getServerValue(sIdx, 0, t);
            const dq = st.engine.getServerValue(sIdx, 3, t);
            const ccu = st.engine.getServerValue(sIdx, 2, t);
            hud.innerHTML = `
              <div class="server-hud-title">
                <span class="mono">${srv.id}</span>
                <span>${stText}</span>
              </div>
              <div class="server-hud-grid mono">
                <span>역할</span><strong>${srv.roleLabel} (${srv.roleName})</strong>
                <span>DB 커넥션</span><strong>${Number.isNaN(dbv) ? '누락' : dbv.toFixed(1) + '%'}</strong>
                <span>매치 p99</span><strong>${Number.isNaN(mp) ? '누락' : Math.round(mp) + 'ms'}</strong>
                <span>DB 대기열</span><strong>${Number.isNaN(dq) ? '누락' : Math.round(dq) + ' req'}</strong>
                <span>CCU</span><strong>${Number.isNaN(ccu) ? '누락' : Math.round(ccu) + '명'}</strong>
              </div>
            `;
            hud.classList.add('is-visible');
            const hx = Math.min(window.innerWidth - 220, e.clientX + 14);
            const hy = Math.min(window.innerHeight - 140, e.clientY + 14);
            hud.style.left = hx + 'px';
            hud.style.top = hy + 'px';
          } else {
            hud.classList.remove('is-visible');
          }
        });

        cv.addEventListener('pointerleave', () => {
          if (st.hoverServerIndex !== -1) {
            st.hoverServerIndex = -1;
            this.renderFleetCanvases();
          }
          hud.classList.remove('is-visible');
        });

        cv.addEventListener('click', (e) => {
          e.stopPropagation();
          const sIdx = LiveOps.FleetCanvas.hitTestRegionMatrix(cv, e.clientX, e.clientY);
          if (sIdx >= 0) {
            if (st.serverIndex === sIdx) st.setServer(-1);
            else st.setServer(sIdx);
          } else {
            st.setRegion(st.region === reg.id && st.serverIndex < 0 ? 'ALL' : reg.id);
          }
        });
      });

      document.querySelectorAll('[data-region-card]').forEach((card) => {
        const regId = card.getAttribute('data-region-card');
        card.addEventListener('click', () => {
          if (st.region === regId && st.serverIndex < 0) st.setRegion('ALL');
          else st.setRegion(regId);
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (st.region === regId && st.serverIndex < 0) st.setRegion('ALL');
            else st.setRegion(regId);
          }
        });
      });

      document.getElementById('cohort-mini-card').addEventListener('click', () => {
        st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort');
      });

      // Top bar controls
      document.getElementById('scenario-select').addEventListener('change', (e) => {
        const v = e.target.value;
        if (v === 'demo') {
          if (this.demo) this.demo.start();
        } else {
          if (this.demo && st.demoActive) this.demo.stop();
          st.applyScenario(v);
        }
      });

      document.getElementById('btn-theme').addEventListener('click', () => st.toggleTheme());
      document.getElementById('btn-cb-boost').addEventListener('click', () => st.togglePatternBoost());
      document.getElementById('btn-palette').addEventListener('click', () => this.openPalette());
      document.getElementById('btn-help').addEventListener('click', () => this.openHelpModal());
      document.getElementById('btn-share').addEventListener('click', () => this.copyShareLink());

      // Feed dropdown
      const feedBtn = document.getElementById('btn-feed');
      const feedMenu = document.getElementById('feed-menu');
      feedBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        feedMenu.classList.toggle('is-open');
      });
      feedMenu.addEventListener('click', (e) => {
        const item = e.target.closest('[data-feed-mode]');
        if (!item) return;
        st.setFeedMode(item.getAttribute('data-feed-mode'));
        feedMenu.classList.remove('is-open');
      });
      document.getElementById('btn-feed-recover').addEventListener('click', () => {
        st.setFeedMode('live');
      });

      // Chart toolbar controls
      document.getElementById('metric-select').addEventListener('change', (e) => {
        st.setPrimaryMetric(e.target.value);
      });
      document.querySelectorAll('[data-zoom-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.zoomPreset(parseInt(btn.getAttribute('data-zoom-min'), 10));
        });
      });
      document.getElementById('btn-mode-brush').addEventListener('click', () => {
        st.interactionMode = 'brush';
        this.renderToolbar();
      });
      document.getElementById('btn-mode-pan').addEventListener('click', () => {
        st.interactionMode = 'pan';
        this.renderToolbar();
      });
      document.getElementById('btn-toggle-cohort').addEventListener('click', () => {
        st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort');
      });
      document.getElementById('btn-live-toggle').addEventListener('click', () => {
        st.toggleLivePaused();
      });

      // Drawer tabs
      document.querySelectorAll('[data-drawer-tab]').forEach((tab) => {
        tab.addEventListener('click', () => {
          st.setActiveTab(tab.getAttribute('data-drawer-tab'));
        });
      });

      // Cohort Matrix cell clicks (delegated)
      document.getElementById('cohort-stage').addEventListener('click', (e) => {
        if (e.target.closest('#btn-back-timeline')) {
          st.setViewMode('timeline');
          return;
        }
        const cell = e.target.closest('[data-cohort-ver]');
        if (cell) {
          const v = parseInt(cell.getAttribute('data-cohort-ver'), 10);
          const g = parseInt(cell.getAttribute('data-cohort-gpu'), 10);
          st.setSelectedCohort(v, g);
        }
      });

      // Quick Search '/' dropdown
      const sInput = document.getElementById('quick-search');
      const sDrop = document.getElementById('search-dropdown');
      sInput.addEventListener('input', () => this.updateQuickSearch(sInput.value));
      sInput.addEventListener('focus', () => this.updateQuickSearch(sInput.value));
      sInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (e.key === 'j' && e.ctrlKey)) {
          e.preventDefault();
          this.searchIdx = Math.min(this.searchItems.length - 1, this.searchIdx + 1);
          this._renderSearchDrop();
        } else if (e.key === 'ArrowUp' || (e.key === 'k' && e.ctrlKey)) {
          e.preventDefault();
          this.searchIdx = Math.max(0, this.searchIdx - 1);
          this._renderSearchDrop();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = this.searchItems[this.searchIdx];
          if (chosen) {
            chosen.action();
            sDrop.classList.remove('is-open');
            sInput.value = '';
            sInput.blur();
          }
        } else if (e.key === 'Escape') {
          sDrop.classList.remove('is-open');
          sInput.blur();
        }
      });

      // Command Palette input
      const palInput = document.getElementById('palette-input');
      palInput.addEventListener('input', () => this.updatePalette(palInput.value));
      palInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (e.key === 'j' && e.ctrlKey)) {
          e.preventDefault();
          this.paletteIdx = Math.min(this.paletteItems.length - 1, this.paletteIdx + 1);
          this._renderPaletteList();
        } else if (e.key === 'ArrowUp' || (e.key === 'k' && e.ctrlKey)) {
          e.preventDefault();
          this.paletteIdx = Math.max(0, this.paletteIdx - 1);
          this._renderPaletteList();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const item = this.paletteItems[this.paletteIdx];
          if (item) {
            this.closePalette();
            item.action();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.closePalette();
        }
      });

      // Modal backdrop close clicks
      document.querySelectorAll('.modal-backdrop').forEach((bd) => {
        bd.addEventListener('click', (e) => {
          if (e.target === bd) this.closeAllModals();
        });
      });
      document.getElementById('btn-close-pm').addEventListener('click', () => this.closeAllModals());
      document.getElementById('btn-close-help').addEventListener('click', () => this.closeAllModals());
      document.getElementById('btn-copy-pm').addEventListener('click', () => this.copyPostmortem());
      document.getElementById('btn-dl-pm').addEventListener('click', () => this.downloadPostmortem());

      // Toast Undo
      document.getElementById('toast-undo').addEventListener('click', () => {
        const undone = st.undoLast();
        if (undone) this.showToast(`되돌림: ${undone}`, false);
      });

      // Close popovers on outside click
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.feed-wrap')) feedMenu.classList.remove('is-open');
        if (!e.target.closest('.search-wrap')) sDrop.classList.remove('is-open');
        if (!e.target.closest('#marker-popover') && e.target.id !== 'telemetry-canvas') {
          document.getElementById('marker-popover').classList.remove('is-open');
        }
      });
    }

    _bindKeyboard() {
      const st = this.state;
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

        // Cmd+K / Ctrl+K always opens Command Palette
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (this.paletteOpen) this.closePalette();
          else this.openPalette();
          return;
        }

        // Ctrl+Z / Cmd+Z undo (when not typing)
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isTyping) {
          e.preventDefault();
          const undone = st.undoLast();
          if (undone) this.showToast(`되돌림: ${undone}`, false);
          return;
        }

        if (e.key === 'Escape') {
          const anyModal = document.querySelector('.modal-backdrop.is-open');
          if (anyModal) {
            this.closeAllModals();
            return;
          }
          document.getElementById('marker-popover').classList.remove('is-open');
          if (isTyping) {
            e.target.blur();
            return;
          }
          if (st.brushStart !== null) {
            st.setBrush(null, null);
          } else if (st.serverIndex >= 0) {
            st.setServer(-1);
          } else if (st.region !== 'ALL') {
            st.setRegion('ALL');
          }
          return;
        }

        if (isTyping) return;
        if (document.querySelector('.modal-backdrop.is-open')) return;

        switch (e.key) {
          case '/':
            e.preventDefault();
            document.getElementById('quick-search').focus();
            break;
          case ':':
            e.preventDefault();
            this.openPalette();
            break;
          case '?':
            e.preventDefault();
            this.openHelpModal();
            break;
          case 'j':
            e.preventDefault();
            this._moveCursor(1);
            break;
          case 'k':
            e.preventDefault();
            this._moveCursor(-1);
            break;
          case 'Enter':
            if (document.activeElement === document.body || document.activeElement.closest('.right-drawer')) {
              e.preventDefault();
              this._activateCursor();
            }
            break;
          case 'ArrowLeft':
          case 'h':
            e.preventDefault();
            st.panByFraction(-0.2);
            break;
          case 'ArrowRight':
          case 'l':
            e.preventDefault();
            st.panByFraction(0.2);
            break;
          case '+':
          case '=':
            e.preventDefault();
            st.zoomByFactor(0.7, 0.5);
            break;
          case '-':
            e.preventDefault();
            st.zoomByFactor(1.4, 0.5);
            break;
          case '[':
            e.preventDefault();
            this._nudgeBrush(-1);
            break;
          case ']':
            e.preventDefault();
            this._nudgeBrush(1);
            break;
          case ' ':
            e.preventDefault();
            st.toggleLivePaused();
            break;
          case 'g':
            e.preventDefault();
            st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort');
            break;
          case 't':
            e.preventDefault();
            st.toggleTheme();
            break;
          case 'b':
            e.preventDefault();
            st.interactionMode = 'brush';
            this.renderToolbar();
            break;
          case 'm':
            e.preventDefault();
            st.interactionMode = 'pan';
            this.renderToolbar();
            break;
          case 'n':
            e.preventDefault();
            st.setActiveTab('notes');
            setTimeout(() => {
              const inp = document.getElementById('note-input');
              if (inp) inp.focus();
            }, 10);
            break;
          case 'e':
            e.preventDefault();
            this.openPostmortemModal();
            break;
          case 'a':
            e.preventDefault();
            st.setActiveTab('alerts');
            break;
          case 'c':
            e.preventDefault();
            st.setActiveTab('correlate');
            break;
          case 'u': {
            e.preventDefault();
            const undone = st.undoLast();
            if (undone) this.showToast(`되돌림: ${undone}`, false);
            break;
          }
          case '0':
            st.setRegion('ALL');
            break;
          case '1':
          case '2':
          case '3':
          case '4':
          case '5': {
            const rIdx = parseInt(e.key, 10) - 1;
            if (CFG.REGIONS[rIdx]) st.setRegion(CFG.REGIONS[rIdx].id);
            break;
          }
        }
      });
    }

    _moveCursor(delta) {
      const st = this.state;
      let maxLen = 0;
      if (st.activeTab === 'alerts') maxLen = st.alertGroups.length;
      else if (st.activeTab === 'correlate') maxLen = st.rangeAnalysis ? st.rangeAnalysis.items.length : 0;
      else if (st.activeTab === 'notes') maxLen = st.notes.length;
      if (maxLen === 0) return;

      st.listCursor = Math.max(0, Math.min(maxLen - 1, st.listCursor + delta));
      this.renderDrawer();
      const curEl = document.querySelector('.drawer-body .is-cursor');
      if (curEl) curEl.scrollIntoView({ block: 'nearest' });
    }

    _activateCursor() {
      const st = this.state;
      if (st.activeTab === 'alerts') {
        const g = st.alertGroups[st.listCursor];
        if (g) st.focusAlertGroup(g.id, { autoBrush: true, openCohort: g.viewMode === 'cohort' });
      } else if (st.activeTab === 'correlate' && st.rangeAnalysis) {
        const it = st.rangeAnalysis.items[st.listCursor];
        if (it) st.toggleMetricLane(it.metric.id);
      }
    }

    _nudgeBrush(dir) {
      const st = this.state;
      if (st.brushStart === null || st.brushEnd === null) {
        // Create initial brush centered in current viewport (25% width)
        const mid = (st.viewStart + st.viewEnd) * 0.5;
        const half = Math.max(4, Math.round((st.viewEnd - st.viewStart) * 0.14));
        st.setBrush(mid - half, mid + half);
      } else {
        const step = Math.max(2, Math.round((st.viewEnd - st.viewStart) * 0.05));
        st.setBrush(st.brushStart + dir * step, st.brushEnd + dir * step);
      }
    }

    // --- Render methods ---

    renderAll() {
      this.renderHeader();
      this.renderFleetCanvases();
      this.renderToolbar();
      this.renderMainStage();
      this.renderDrawer();
      this.renderStatusBar();
      if (this.demo) this.demo.renderDock();
    }

    renderHeader() {
      const st = this.state;
      const v = st.verdict;

      document.getElementById('sim-clock').textContent = CFG.formatTickFull(st.nowTick);

      const dot = document.getElementById('brand-dot');
      dot.className = 'brand-dot' + (st.feedMode !== 'live' ? ' is-stale' : st.livePaused ? ' is-paused' : '');

      const vPill = document.getElementById('verdict-pill');
      vPill.className = `verdict-pill level-${v.level}`;
      document.getElementById('verdict-shape').textContent = v.shape;
      document.getElementById('verdict-main').textContent = v.headline;
      document.getElementById('verdict-sub').textContent = v.detail;

      // Feed status pill & hazard banner
      const fBtn = document.getElementById('btn-feed');
      const fBanner = document.getElementById('feed-hazard-banner');
      const fBannerText = document.getElementById('feed-hazard-text');

      if (st.feedMode === 'disconnected') {
        fBtn.className = 'feed-btn is-disconnected';
        fBtn.textContent = '⊘ 연결 끊김 ▾';
        fBanner.className = 'feed-hazard-banner is-visible is-disconnected';
        fBannerText.textContent = `⊘ 텔레메트리 수집 스트림이 끊겼습니다 (마지막 유효 시각 ${CFG.formatTickHM(st.nowTick)}). 표시된 수치는 최신 상태가 아니며 정상으로 판독하면 안 됩니다.`;
      } else if (st.feedMode === 'delayed') {
        fBtn.className = 'feed-btn is-delayed';
        fBtn.textContent = '▲ 지연 +45s ▾';
        fBanner.className = 'feed-hazard-banner is-visible';
        fBannerText.textContent = `▲ 수집 파이프라인 지연(+45초)이 감지되었습니다. 우측 빗금 구간은 미확정 데이터입니다.`;
      } else {
        const ageSec = Math.max(0.1, (Date.now() - st.lastTickWallMs) / 1000).toFixed(1);
        fBtn.className = 'feed-btn';
        fBtn.textContent = st.livePaused ? '❚❚ 일시정지 ▾' : `● 수신 정상 (${ageSec}s) ▾`;
        fBanner.className = 'feed-hazard-banner';
      }

      document.querySelectorAll('#feed-menu [data-feed-mode]').forEach((el) => {
        el.classList.toggle('is-active', el.getAttribute('data-feed-mode') === st.feedMode);
      });

      const scSel = document.getElementById('scenario-select');
      scSel.value = st.demoActive ? 'demo' : st.scenario;

      document.getElementById('btn-theme').textContent = st.theme === 'dark' ? '☀ 밝게' : '☾ 어둡게';
      const cbBtn = document.getElementById('btn-cb-boost');
      cbBtn.classList.toggle('is-active', st.patternBoost);
    }

    renderFleetCanvases() {
      const st = this.state;

      CFG.REGIONS.forEach((reg, rIdx) => {
        const cv = this.regionCanvases[rIdx];
        const counts = LiveOps.FleetCanvas.drawRegionMatrix(cv, rIdx, st);
        const card = document.querySelector(`[data-region-card="${reg.id}"]`);
        const shapeEl = document.getElementById(`reg-shape-${rIdx}`);
        const badgeEl = document.getElementById(`reg-badge-${rIdx}`);
        const footEl = document.getElementById(`reg-foot-${rIdx}`);

        let level = 'ok';
        let shape = '●';
        let badgeText = `${counts.ok}/80`;
        if (counts.stale >= 80) {
          level = 'stale';
          shape = '⊘';
          badgeText = `미수신 ${counts.stale}`;
        } else if (counts.crit > 0) {
          level = 'crit';
          shape = '◆';
          badgeText = `긴급 ${counts.crit}`;
        } else if (counts.warn > 0) {
          level = 'warn';
          shape = '▲';
          badgeText = `주의 ${counts.warn}`;
        } else if (counts.stale > 0) {
          level = 'stale';
          shape = '⊘';
          badgeText = `누락 ${counts.stale}`;
        }

        card.className =
          'region-card' +
          (level !== 'ok' ? ` is-${level}` : '') +
          (st.region === reg.id ? ' is-selected' : '');
        shapeEl.textContent = shape;
        badgeEl.className = `region-badge mono st-${level}`;
        badgeEl.textContent = badgeText;

        const ccu = st.engine.regSum[2 * 5 + rIdx][st.nowTick];
        footEl.textContent = Number.isNaN(ccu) ? '⊘ 누락' : `CCU ${(ccu / 1000).toFixed(1)}k`;
      });

      // Client Cohort mini sparkbar
      const cm = LiveOps.FleetCanvas.drawCohortSparkbar(this.cohortSparkCanvas, st);
      if (cm) {
        const card = document.getElementById('cohort-mini-card');
        const shapeEl = document.getElementById('cohort-mini-shape');
        const badgeEl = document.getElementById('cohort-mini-badge');
        const footEl = document.getElementById('cohort-mini-foot');
        const skew = cm.skew;
        const avg = st.engine.globMean[5][st.nowTick];

        let cls = 'cohort-mini-card';
        let stCls = 'st-ok';
        let shp = '●';
        if (skew >= 12) {
          cls += ' is-crit';
          stCls = 'st-crit';
          shp = '◆';
        } else if (skew >= 4) {
          cls += ' is-anomaly';
          stCls = 'st-warn';
          shp = '▲';
        }
        if (st.viewMode === 'cohort') cls += ' is-selected';

        card.className = cls;
        shapeEl.textContent = shp;
        badgeEl.className = `region-badge mono ${stCls}`;
        badgeEl.textContent = skew >= 4 ? `편차 ${skew.toFixed(0)}×` : `정상 ${skew.toFixed(1)}×`;
        footEl.textContent = `평균 ${Number.isNaN(avg) ? '-' : avg.toFixed(2) + '%'}`;
      }
    }

    renderToolbar() {
      const st = this.state;

      // Scope breadcrumb
      const crumb = document.getElementById('scope-crumb');
      if (st.serverIndex >= 0) {
        const srv = CFG.SERVERS[st.serverIndex];
        crumb.innerHTML = `
          <button type="button" class="crumb-link" data-scope-all>전체 400대</button>
          <span>›</span>
          <button type="button" class="crumb-link" data-scope-reg="${srv.regionId}">${srv.regionId}</button>
          <span>›</span>
          <span class="mono">${srv.id}</span>
        `;
      } else if (st.region !== 'ALL') {
        crumb.innerHTML = `
          <button type="button" class="crumb-link" data-scope-all>전체 400대</button>
          <span>›</span>
          <span class="mono">${st.region} (80대)</span>
        `;
      } else {
        crumb.innerHTML = `<span>전체 5개 리전 · 400대</span>`;
      }

      const allBtn = crumb.querySelector('[data-scope-all]');
      if (allBtn) allBtn.onclick = () => st.setRegion('ALL');
      const regBtn = crumb.querySelector('[data-scope-reg]');
      if (regBtn) regBtn.onclick = () => st.setRegion(regBtn.getAttribute('data-scope-reg'));

      document.getElementById('metric-select').value = st.primaryMetric;

      // Active zoom preset highlight
      const span = Math.round(st.viewEnd - st.viewStart);
      document.querySelectorAll('[data-zoom-min]').forEach((b) => {
        const m = parseInt(b.getAttribute('data-zoom-min'), 10);
        b.classList.toggle('is-active', Math.abs(span - m) <= Math.max(2, m * 0.08));
      });

      document.getElementById('btn-mode-brush').classList.toggle('is-active', st.interactionMode === 'brush');
      document.getElementById('btn-mode-pan').classList.toggle('is-active', st.interactionMode === 'pan');
      document.getElementById('btn-toggle-cohort').classList.toggle('is-active', st.viewMode === 'cohort');

      // Brush pill
      const bSlot = document.getElementById('brush-slot');
      if (st.brushStart !== null && st.brushEnd !== null) {
        bSlot.innerHTML = `
          <span class="brush-pill mono">
            구간 ${CFG.formatTickHM(st.brushStart)}–${CFG.formatTickHM(st.brushEnd)}
            <button type="button" id="btn-clear-brush" title="선택 해제 (Esc)">✕</button>
          </span>
        `;
        document.getElementById('btn-clear-brush').onclick = () => st.setBrush(null, null);
      } else if (st.selectedCohort) {
        const ver = CFG.CLIENT_VERSIONS[st.selectedCohort.verIdx].id;
        const gpu = CFG.GPU_COHORTS[st.selectedCohort.gpuIdx].name;
        bSlot.innerHTML = `
          <span class="brush-pill mono">
            코호트 ${ver} · ${gpu}
            <button type="button" id="btn-clear-cohort" title="코호트 오버레이 해제">✕</button>
          </span>
        `;
        document.getElementById('btn-clear-cohort').onclick = () => st.setSelectedCohort(null, null);
      } else {
        bSlot.innerHTML = '';
      }
    }

    renderMainStage() {
      const stage = document.getElementById('chart-stage');
      if (this.state.viewMode === 'cohort') {
        stage.classList.add('mode-cohort');
        LiveOps.CohortView.renderCohortView(document.getElementById('cohort-stage'), this.state);
      } else {
        stage.classList.remove('mode-cohort');
        this.chartCanvas.invalidate();
      }
    }

    renderDrawer() {
      const st = this.state;
      const activeCount = st.alertGroups.filter((g) => g.status === 'active').length;
      const hasCrit = st.alertGroups.some((g) => g.status === 'active' && g.severity === 'crit');

      document.querySelectorAll('[data-drawer-tab]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.getAttribute('data-drawer-tab') === st.activeTab);
      });

      const aBadge = document.getElementById('badge-alerts');
      aBadge.textContent = String(activeCount);
      aBadge.className = 'tab-badge mono' + (hasCrit ? ' has-crit' : '');

      document.getElementById('badge-corr').textContent = st.rangeAnalysis ? '12' : '—';
      document.getElementById('badge-notes').textContent = String(st.notes.length);

      const body = document.getElementById('drawer-body');
      if (st.activeTab === 'alerts') this._renderAlertsTab(body);
      else if (st.activeTab === 'correlate') this._renderCorrelateTab(body);
      else this._renderNotesTab(body);
    }

    _renderAlertsTab(body) {
      const st = this.state;
      if (st.alertGroups.length === 0) {
        body.innerHTML = `<div class="corr-empty"><p>현재 병합 경보가 없습니다.</p></div>`;
        return;
      }

      const sevShape = { crit: '◆', warn: '▲', stale: '⊘', info: '●' };
      const stName = { active: '활성', ack: '확인됨', false_positive: '오탐', resolved: '종료' };

      body.innerHTML = st.alertGroups
        .map((g, idx) => {
          const isExp = st.expandedAlerts.has(g.id);
          const isCur = st.listCursor === idx;
          const isMuted = g.status === 'false_positive' || g.status === 'resolved';
          return `
            <div class="alert-card sev-${g.severity} ${isCur ? 'is-cursor' : ''} ${
            st.activeAlertId === g.id ? 'is-focused' : ''
          } ${isMuted ? 'is-muted' : ''}" data-alert-idx="${idx}">
              <div class="alert-top">
                <div class="alert-title">
                  <span>${sevShape[g.severity] || '●'}</span>
                  <span>${escapeHtml(g.title)}</span>
                </div>
                <span class="alert-count mono">${g.count}건 병합</span>
              </div>
              <div class="alert-meta">
                <span>${escapeHtml(g.scope)} · ${CFG.formatTickHM(g.startTick)} 시작</span>
                <span class="alert-status-tag st-${g.status}">${stName[g.status] || g.status}</span>
              </div>
              <div style="font-size:11px;color:var(--text-secondary);margin-bottom:7px;">${escapeHtml(g.subtitle)}</div>
              <div class="alert-actions">
                <button type="button" class="btn btn-xs btn-primary" data-al-focus="${g.id}">포커스 & 구간 선택</button>
                <button type="button" class="btn btn-xs" data-al-expand="${g.id}">${isExp ? '접기 ▴' : '세부 ' + g.count + '건 ▾'}</button>
                ${
                  g.status === 'active'
                    ? `<button type="button" class="btn btn-xs" data-al-status="${g.id}:ack">확인(Ack)</button>
                       <button type="button" class="btn btn-xs" data-al-status="${g.id}:false_positive">오탐</button>`
                    : `<button type="button" class="btn btn-xs" data-al-status="${g.id}:active">복원</button>`
                }
              </div>
              ${
                isExp
                  ? `<div class="alert-children">
                      ${g.children
                        .map(
                          (ch) => `
                        <div class="alert-child">
                          <div>
                            <div style="font-weight:600;">${sevShape[ch.severity] || '●'} ${escapeHtml(ch.title)}</div>
                            <div class="alert-child-detail">${escapeHtml(ch.detail)}</div>
                          </div>
                          <span class="mono" style="color:var(--text-muted);flex-shrink:0;">${CFG.formatTickHM(ch.startTick)}</span>
                        </div>
                      `
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');

      body.querySelectorAll('[data-al-focus]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-al-focus');
          const g = st.alertGroups.find((x) => x.id === id);
          st.focusAlertGroup(id, { autoBrush: true, openCohort: g && g.viewMode === 'cohort' });
        };
      });
      body.querySelectorAll('[data-al-expand]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-al-expand');
          if (st.expandedAlerts.has(id)) st.expandedAlerts.delete(id);
          else st.expandedAlerts.add(id);
          this.renderDrawer();
        };
      });
      body.querySelectorAll('[data-al-status]').forEach((btn) => {
        btn.onclick = () => {
          const [id, newSt] = btn.getAttribute('data-al-status').split(':');
          st.setAlertStatus(id, newSt);
        };
      });
    }

    _renderCorrelateTab(body) {
      const st = this.state;
      const ra = st.rangeAnalysis;
      if (!ra) {
        body.innerHTML = `
          <div class="corr-empty">
            <p>차트에서 마우스를 드래그하거나 <span class="kbd">[</span> <span class="kbd">]</span> 키로 구간을 선택하면<br/>같은 시간에 함께 튄 지표를 선행·후행 시각과 함께 순위별로 분석합니다.</p>
            <button type="button" class="btn btn-primary" id="btn-auto-brush">최근 15분 구간 바로 분석</button>
          </div>
        `;
        document.getElementById('btn-auto-brush').onclick = () => {
          st.setBrush(Math.max(st.historyStart, st.nowTick - 15), st.nowTick);
        };
        return;
      }

      let html = `
        <div class="corr-banner">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>선택 구간 <span class="mono">${CFG.formatTickHM(ra.start)}–${CFG.formatTickHM(ra.end)}</span> (${ra.durationMin}분)</strong>
            <button type="button" class="btn btn-xs" id="btn-corr-clear">해제</button>
          </div>
          ${
            ra.relatedMarkers.length
              ? `<div style="margin-top:5px;color:var(--text-secondary);font-size:11px;">
                  인접 기록: ${ra.relatedMarkers
                    .map((mk) => `<span class="mono">${mk.type === 'deploy' ? '◆' : '★'} ${CFG.formatTickHM(mk.tick)} ${escapeHtml(mk.title)}</span>`)
                    .join(' · ')}
                </div>`
              : ''
          }
          ${
            ra.regionContrib.length
              ? `<div class="reg-contrib-bars">
                  <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">리전별 이탈 집중도 (클릭해 드릴다운)</div>
                  ${ra.regionContrib
                    .slice(0, 3)
                    .map(
                      (rc) => `
                    <button type="button" class="reg-contrib-row" data-drill-reg="${rc.region.id}">
                      <span class="mono" style="width:94px;">${rc.region.id}</span>
                      <span class="reg-bar-track"><span class="reg-bar-fill ${rc.share > 0.55 ? 'is-hot' : ''}" style="width:${Math.round(rc.share * 100)}%"></span></span>
                      <span class="mono" style="width:36px;text-align:right;">${Math.round(rc.share * 100)}%</span>
                    </button>
                  `
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `;

      if (ra.cohortSkew > 5) {
        html += `
          <div class="corr-banner is-cohort-alert">
            <div>
              <strong>▲ 클라이언트 코호트 편차 ${ra.cohortSkew.toFixed(1)}×</strong>
              <div style="font-size:11px;opacity:0.9;">전체 평균과 달리 특정 세그먼트에 편중됨</div>
            </div>
            <button type="button" class="btn btn-xs btn-primary" id="btn-corr-cohort">매트릭스 보기</button>
          </div>
        `;
      }

      html += ra.items
        .map((it, idx) => {
          const onChart = st.metrics.includes(it.metric.id);
          const isCur = st.listCursor === idx;
          const lagCls = it.isPrimary
            ? 'lag-sync'
            : it.lag < 0
            ? 'lag-lead'
            : it.lag > 0
            ? 'lag-follow'
            : 'lag-sync';
          const lagTxt = it.isPrimary
            ? '기준 지표'
            : Math.abs(it.peakZ) < 1.5
            ? '변동 미미'
            : it.lag < 0
            ? `${it.lag}m 선행`
            : it.lag > 0
            ? `+${it.lag}m 후행`
            : '동시 발생';
          const pctStr = `${it.pctChange >= 0 ? '+' : ''}${it.pctChange.toFixed(1)}%`;

          return `
            <div class="corr-item ${isCur ? 'is-cursor' : ''} ${onChart ? 'is-on-chart' : ''}">
              <div class="corr-row-top">
                <span class="corr-name">
                  <span class="mono" style="color:var(--text-muted);font-size:11px;">#${idx + 1}</span>
                  <span>${escapeHtml(it.metric.name)}</span>
                </span>
                <span class="lag-chip mono ${lagCls}">${lagTxt}</span>
              </div>
              <div class="corr-row-mid">
                <div class="corr-vals mono">
                  <div>기준 ${Number.isNaN(it.baseMean) ? '-' : it.metric.fmt(it.baseMean)} → <strong>${
            Number.isNaN(it.winPeak) ? '-' : it.metric.fmt(it.winPeak)
          }</strong></div>
                  <div style="font-size:10.5px;">변화 ${pctStr} · z=${it.peakZ.toFixed(1)} · r=${it.r.toFixed(2)}</div>
                </div>
                ${renderSparkSvg(it.spark, it.baseMean)}
              </div>
              <div class="corr-row-bot">
                <span class="mono">관련도 ${it.score}/100</span>
                <button type="button" class="btn btn-xs ${onChart ? 'is-active' : ''}" data-toggle-lane="${it.metric.id}">
                  ${onChart ? (it.isPrimary ? '주 지표' : '레인 제거 ✕') : '+ 비교 레인'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');

      body.innerHTML = html;

      document.getElementById('btn-corr-clear').onclick = () => st.setBrush(null, null);
      const cohBtn = document.getElementById('btn-corr-cohort');
      if (cohBtn) cohBtn.onclick = () => st.setViewMode('cohort');
      body.querySelectorAll('[data-drill-reg]').forEach((b) => {
        b.onclick = () => st.setRegion(b.getAttribute('data-drill-reg'));
      });
      body.querySelectorAll('[data-toggle-lane]').forEach((b) => {
        b.onclick = () => st.toggleMetricLane(b.getAttribute('data-toggle-lane'));
      });
    }

    _renderNotesTab(body) {
      const st = this.state;
      const tags = ['관찰', '가설', '조치', '오탐 확인'];

      body.innerHTML = `
        <div class="note-composer">
          <div class="note-tags">
            ${tags
              .map(
                (tg) =>
                  `<button type="button" class="note-tag-btn ${this.activeNoteTag === tg ? 'is-active' : ''}" data-note-tag="${tg}">${tg}</button>`
              )
              .join('')}
          </div>
          <div class="note-input-row">
            <input type="text" id="note-input" class="note-input" placeholder="대응 메모 입력 후 Enter (시각·화면 자동 첨부)..." autocomplete="off" />
            <button type="button" class="btn btn-primary btn-sm" id="btn-add-note">추가</button>
          </div>
        </div>

        <div class="note-list">
          ${
            st.notes.length === 0
              ? `<div class="corr-empty"><p>아직 기록된 대응 메모가 없습니다.<br/><span class="kbd">n</span> 키를 눌러 바로 기록하세요.</p></div>`
              : st.notes
                  .slice()
                  .reverse()
                  .map(
                    (n) => `
                  <div class="note-item">
                    <div class="note-item-head">
                      <span><span class="note-tag-pill">${escapeHtml(n.tag)}</span> <span class="mono">${n.simTime}</span> (실시각 ${n.wallTime})</span>
                      <button type="button" class="btn btn-xs" data-del-note="${n.id}" title="삭제 (되돌리기 가능)">✕</button>
                    </div>
                    <div class="note-text">${escapeHtml(n.text)}</div>
                    <div class="note-ctx mono">${escapeHtml(n.context)}</div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>

        <div class="postmortem-cta">
          <button type="button" class="btn btn-primary" style="flex:1;justify-content:center;" id="btn-open-pm">
            사후 보고서 초안 내보내기 (Markdown · e)
          </button>
          ${
            st.notes.length > 0
              ? `<button type="button" class="btn btn-danger btn-sm" id="btn-clear-notes" title="모두 지우기 (되돌리기 가능)">비우기</button>`
              : ''
          }
        </div>
      `;

      body.querySelectorAll('[data-note-tag]').forEach((b) => {
        b.onclick = () => {
          this.activeNoteTag = b.getAttribute('data-note-tag');
          this._renderNotesTab(body);
        };
      });

      const inp = document.getElementById('note-input');
      const submitNote = () => {
        if (!inp.value.trim()) return;
        st.addNote(inp.value, this.activeNoteTag);
        setTimeout(() => {
          const nextInp = document.getElementById('note-input');
          if (nextInp) nextInp.focus();
        }, 10);
      };
      document.getElementById('btn-add-note').onclick = submitNote;
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNote();
        } else if (e.key === 'Escape') {
          inp.blur();
        }
      });

      body.querySelectorAll('[data-del-note]').forEach((b) => {
        b.onclick = () => st.deleteNote(b.getAttribute('data-del-note'));
      });
      document.getElementById('btn-open-pm').onclick = () => this.openPostmortemModal();
      const clrBtn = document.getElementById('btn-clear-notes');
      if (clrBtn) clrBtn.onclick = () => st.clearNotes();
    }

    renderStatusBar(fps, frameMs) {
      const st = this.state;
      const pts = st.engine.totalWindowPoints.toLocaleString('ko-KR');
      document.getElementById('status-data').textContent = `${pts} pts (5리전 · 400대 · 12지표 · 24h)`;
      if (typeof fps === 'number') {
        document.getElementById('status-fps').textContent = `${Math.round(fps)} fps · draw ${frameMs.toFixed(1)}ms`;
      }
      const liveBtn = document.getElementById('btn-live-toggle');
      liveBtn.textContent = st.livePaused ? '▶ 실시간 재개 (Space)' : '❚❚ 실시간 일시정지 (Space)';
    }

    // --- Marker Popover ---
    showMarkerPopover(marker, clientX, clientY) {
      const pop = document.getElementById('marker-popover');
      const isDep = marker.type === 'deploy';
      pop.innerHTML = `
        <div class="marker-pop-head">
          <span>${isDep ? '◆ 배포' : '★ 예정 이벤트'} · ${CFG.formatTickHM(marker.tick)}</span>
          <button type="button" class="btn btn-xs" id="mp-close">✕</button>
        </div>
        <div style="font-weight:700;margin-bottom:4px;">${escapeHtml(marker.title)}</div>
        <div class="marker-pop-detail">${escapeHtml(marker.detail)}</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-xs btn-primary" id="mp-brush">이후 20분 구간 선택</button>
          ${
            marker.id === 'dep-client-1421'
              ? `<button type="button" class="btn btn-xs" id="mp-cohort">코호트 매트릭스</button>`
              : ''
          }
        </div>
      `;
      pop.style.left = Math.min(window.innerWidth - 290, Math.max(12, clientX - 40)) + 'px';
      pop.style.top = Math.min(window.innerHeight - 160, clientY + 12) + 'px';
      pop.classList.add('is-open');

      document.getElementById('mp-close').onclick = () => pop.classList.remove('is-open');
      document.getElementById('mp-brush').onclick = () => {
        const end = Math.min(this.state.nowTick, marker.tick + 20);
        this.state.setBrush(Math.max(this.state.historyStart, marker.tick - 2), end);
        pop.classList.remove('is-open');
      };
      const coh = document.getElementById('mp-cohort');
      if (coh) {
        coh.onclick = () => {
          this.state.setViewMode('cohort');
          pop.classList.remove('is-open');
        };
      }
    }

    // --- Quick Search (/) ---
    updateQuickSearch(query) {
      const q = (query || '').trim().toLowerCase();
      const items = [];
      const st = this.state;

      // Regions
      CFG.REGIONS.forEach((r) => {
        if (!q || r.id.toLowerCase().includes(q) || r.label.includes(q)) {
          items.push({
            cat: '리전',
            label: `${r.id} (${r.label})`,
            action: () => st.setRegion(r.id),
          });
        }
      });

      // Metrics
      CFG.METRICS.forEach((m) => {
        if (!q || m.name.toLowerCase().includes(q) || m.id.includes(q) || m.short.toLowerCase().includes(q)) {
          items.push({
            cat: '지표',
            label: `${m.name} (${m.unit})`,
            action: () => st.setPrimaryMetric(m.id),
          });
        }
      });

      // Alerts
      st.alertGroups.forEach((g) => {
        if (!q || g.title.toLowerCase().includes(q) || g.scope.toLowerCase().includes(q)) {
          items.push({
            cat: '경보',
            label: `${g.title} · ${g.scope}`,
            action: () => st.focusAlertGroup(g.id, { autoBrush: true }),
          });
        }
      });

      // Markers
      CFG.MARKERS.forEach((mk) => {
        if (mk.tick <= st.nowTick && (!q || mk.title.toLowerCase().includes(q) || mk.detail.toLowerCase().includes(q))) {
          items.push({
            cat: mk.type === 'deploy' ? '배포' : '이벤트',
            label: `${CFG.formatTickHM(mk.tick)} · ${mk.title}`,
            action: () => {
              st.setViewport(Math.max(st.historyStart, mk.tick - 15), Math.min(st.nowTick, mk.tick + 45));
              st.setBrush(mk.tick, Math.min(st.nowTick, mk.tick + 20));
            },
          });
        }
      });

      // GPU Cohorts
      CFG.GPU_COHORTS.forEach((g, idx) => {
        if (q && (g.name.toLowerCase().includes(q) || g.vendor.toLowerCase().includes(q) || 'gpu'.includes(q))) {
          items.push({
            cat: 'GPU',
            label: `${g.name} (v1.42.1 오버레이)`,
            action: () => st.setSelectedCohort(1, idx),
          });
        }
      });

      // 400 Servers (match up to 12)
      let srvMatched = 0;
      for (let i = 0; i < CFG.SERVERS.length && srvMatched < 12; i++) {
        const s = CFG.SERVERS[i];
        if (q && (s.id.includes(q) || s.roleName.includes(q))) {
          items.push({
            cat: '서버',
            label: `${s.id} (${s.regionId} · ${s.roleLabel})`,
            action: () => st.setServer(s.index),
          });
          srvMatched++;
        }
      }

      this.searchItems = items.slice(0, 14);
      this.searchIdx = 0;
      this._renderSearchDrop();
    }

    _renderSearchDrop() {
      const drop = document.getElementById('search-dropdown');
      if (this.searchItems.length === 0) {
        drop.innerHTML = `<div style="padding:10px;color:var(--text-muted);font-size:12px;">일치하는 서버·지표·리전이 없습니다.</div>`;
        drop.classList.add('is-open');
        return;
      }
      drop.innerHTML = this.searchItems
        .map(
          (it, i) => `
        <button type="button" class="palette-item ${i === this.searchIdx ? 'is-selected' : ''}" data-sr-idx="${i}">
          <span><span class="palette-cat">${it.cat}</span>${escapeHtml(it.label)}</span>
        </button>
      `
        )
        .join('');
      drop.classList.add('is-open');
      drop.querySelectorAll('[data-sr-idx]').forEach((b) => {
        b.onclick = () => {
          const item = this.searchItems[parseInt(b.getAttribute('data-sr-idx'), 10)];
          if (item) item.action();
          drop.classList.remove('is-open');
          document.getElementById('quick-search').value = '';
        };
      });
    }

    // --- Command Palette (Cmd+K / :) ---
    openPalette() {
      this.closeAllModals();
      this.paletteOpen = true;
      const bd = document.getElementById('modal-palette');
      const inp = document.getElementById('palette-input');
      bd.classList.add('is-open');
      inp.value = '';
      this.updatePalette('');
      setTimeout(() => inp.focus(), 10);
    }

    closePalette() {
      this.paletteOpen = false;
      document.getElementById('modal-palette').classList.remove('is-open');
    }

    updatePalette(query) {
      const q = (query || '').trim().toLowerCase();
      const st = this.state;
      const all = [
        { cat: '보기', label: '클라이언트 GPU × 빌드 코호트 매트릭스 열기/닫기', kbd: 'g', action: () => st.setViewMode(st.viewMode === 'cohort' ? 'timeline' : 'cohort') },
        { cat: '보고서', label: '사후 보고서 초안 내보내기 (Markdown)', kbd: 'e', action: () => this.openPostmortemModal() },
        { cat: '메모', label: '대응 메모 바로 입력하기', kbd: 'n', action: () => { st.setActiveTab('notes'); setTimeout(() => { const i = document.getElementById('note-input'); if (i) i.focus(); }, 20); } },
        { cat: '공유', label: '현재 화면 상태 URL 복사', kbd: '', action: () => this.copyShareLink() },
        { cat: '테마', label: `테마 전환 (${st.theme === 'dark' ? '밝은 테마로' : '어두운 테마로'})`, kbd: 't', action: () => st.toggleTheme() },
        { cat: '접근성', label: `색각 보정 패턴 강화 ${st.patternBoost ? '끄기' : '켜기'}`, kbd: '', action: () => st.togglePatternBoost() },
        { cat: '피드', label: '데이터 수신 정상 복구', kbd: '', action: () => st.setFeedMode('live') },
        { cat: '피드', label: '데이터 수신 지연 (+45s) 시뮬레이션', kbd: '', action: () => st.setFeedMode('delayed') },
        { cat: '피드', label: '데이터 연결 끊김 시뮬레이션', kbd: '', action: () => st.setFeedMode('disconnected') },
        { cat: '누락', label: 'EU-FRANKFURT 메트릭 수집 끊김 구간(01:22)으로 이동', kbd: '', action: () => { st.setRegion('EU-FRANKFURT'); st.setViewport(1800, 1850); } },
        { cat: '줌', label: '전체 24시간 보기 (691만 포인트)', kbd: '', action: () => st.zoomPreset(1440) },
        { cat: '줌', label: '최근 1시간 확대', kbd: '', action: () => st.zoomPreset(60) },
        { cat: '범위', label: '전체 5개 리전 (400대) 보기', kbd: '0', action: () => st.setRegion('ALL') },
        { cat: '시나리오', label: '시나리오 1 열기', kbd: '', action: () => { if (this.demo && st.demoActive) this.demo.stop(); st.applyScenario('1'); } },
        { cat: '시나리오', label: '시나리오 2 열기', kbd: '', action: () => { if (this.demo && st.demoActive) this.demo.stop(); st.applyScenario('2'); } },
        { cat: '시나리오', label: '시나리오 3 열기', kbd: '', action: () => { if (this.demo && st.demoActive) this.demo.stop(); st.applyScenario('3'); } },
        { cat: '데모', label: '데모 투어 시작 (?demo=1)', kbd: '', action: () => { if (this.demo) this.demo.start(); } },
        { cat: '도움말', label: '키보드 단축키 전체 보기', kbd: '?', action: () => this.openHelpModal() },
      ];

      CFG.REGIONS.forEach((r, idx) => {
        all.push({ cat: '리전', label: `${r.id} (${r.label}) 리전 선택`, kbd: String(idx + 1), action: () => st.setRegion(r.id) });
      });
      CFG.METRICS.forEach((m) => {
        all.push({ cat: '지표', label: `주 지표 변경: ${m.name}`, kbd: '', action: () => st.setPrimaryMetric(m.id) });
        all.push({ cat: '레인', label: `비교 레인 추가/제거: ${m.name}`, kbd: '', action: () => st.toggleMetricLane(m.id) });
      });

      // Include servers when typing
      if (q.length >= 2) {
        let cnt = 0;
        for (let i = 0; i < CFG.SERVERS.length && cnt < 10; i++) {
          const s = CFG.SERVERS[i];
          if (s.id.includes(q) || s.regionId.toLowerCase().includes(q)) {
            all.push({ cat: '서버', label: `서버 드릴다운: ${s.id} (${s.roleName})`, kbd: '', action: () => st.setServer(s.index) });
            cnt++;
          }
        }
      }

      this.paletteItems = all.filter((it) => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)).slice(0, 18);
      this.paletteIdx = 0;
      this._renderPaletteList();
    }

    _renderPaletteList() {
      const list = document.getElementById('palette-list');
      list.innerHTML = this.paletteItems
        .map(
          (it, idx) => `
        <button type="button" class="palette-item ${idx === this.paletteIdx ? 'is-selected' : ''}" data-pal-idx="${idx}">
          <span><span class="palette-cat">${it.cat}</span>${escapeHtml(it.label)}</span>
          ${it.kbd ? `<span class="kbd">${it.kbd}</span>` : ''}
        </button>
      `
        )
        .join('');
      list.querySelectorAll('[data-pal-idx]').forEach((b) => {
        b.onclick = () => {
          const item = this.paletteItems[parseInt(b.getAttribute('data-pal-idx'), 10)];
          this.closePalette();
          if (item) item.action();
        };
      });
    }

    // --- Postmortem & Help Modals ---
    openPostmortemModal() {
      this.closeAllModals();
      const md = LiveOps.Postmortem.buildPostmortemMarkdown(this.state);
      document.getElementById('pm-textarea').value = md;
      document.getElementById('modal-postmortem').classList.add('is-open');
    }

    copyPostmortem() {
      const text = document.getElementById('pm-textarea').value;
      this._copyText(text, '사후 보고서 마크다운이 클립보드에 복사되었습니다.');
    }

    downloadPostmortem() {
      const text = document.getElementById('pm-textarea').value;
      const stamp = CFG.formatTickFull(this.state.nowTick).replace(/[:\s]/g, '-');
      LiveOps.Postmortem.downloadMarkdown(`postmortem-${stamp}.md`, text);
      this.showToast(`postmortem-${stamp}.md 다운로드 시작`, false);
    }

    copyShareLink() {
      const url = this.state.getShareUrl();
      this._copyText(url, '현재 화면 상태 URL이 복사되었습니다.');
    }

    _copyText(text, msg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => this.showToast(msg, false),
          () => this._fallbackCopy(text, msg)
        );
      } else {
        this._fallbackCopy(text, msg);
      }
    }

    _fallbackCopy(text, msg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
      this.showToast(msg, false);
    }

    openHelpModal() {
      this.closeAllModals();
      document.getElementById('modal-help').classList.add('is-open');
    }

    closeAllModals() {
      this.paletteOpen = false;
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('is-open'));
    }

    showToast(text, showUndo) {
      const toast = document.getElementById('toast');
      document.getElementById('toast-text').textContent = text;
      document.getElementById('toast-undo').style.display = showUndo ? 'inline-flex' : 'none';
      toast.classList.add('is-visible');
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 4200);
    }
  }

  LiveOps.UIController = UIController;
})(window);
