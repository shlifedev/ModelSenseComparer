// High-DPI 60fps Multi-Lane Time-Series Canvas Engine + 24h Overview Minimap Scrubber
// Supports wheel zoom, drag brush selection, drag pan, deploy/event markers,
// NaN diagonal hatch gaps, stale/disconnected feed warning zones, colorblind-safe styles,
// and zero-DOM-reflow hover crosshairs.
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  const MONO = '"SF Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
  const SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Segoe UI", sans-serif';

  function getChartColors(theme) {
    if (theme === 'light') {
      return {
        bg: '#FFFFFF',
        laneBg: '#FAFCFE',
        grid: '#E2E8F0',
        axisText: '#475569',
        titleText: '#0F172A',
        subText: '#64748B',
        divider: '#CBD5E1',
        // Colorblind-safe Okabe-Ito-inspired distinct hues for light mode
        lanes: ['#0284C7', '#D97706', '#BE123C', '#7C3AED'],
        laneFills: ['rgba(2,132,199,0.10)', 'rgba(217,119,6,0.10)', 'rgba(190,18,60,0.09)', 'rgba(124,58,237,0.09)'],
        envelope: 'rgba(100,116,139,0.13)',
        warnLine: 'rgba(217,119,6,0.55)',
        critLine: 'rgba(190,18,60,0.65)',
        deployColor: '#4F46E5',
        eventColor: '#0F766E',
        eventBand: 'rgba(15,118,110,0.08)',
        brushFill: 'rgba(2,132,199,0.14)',
        brushStroke: '#0284C7',
        gapBg: 'rgba(109,40,217,0.09)',
        gapStripe: 'rgba(109,40,217,0.34)',
        gapText: '#5B21B6',
        staleBg: 'rgba(217,119,6,0.13)',
        staleStripe: 'rgba(217,119,6,0.38)',
        discBg: 'rgba(190,18,60,0.12)',
        discStripe: 'rgba(190,18,60,0.38)',
        crosshair: '#334155',
        tooltipBg: 'rgba(15,23,42,0.95)',
        tooltipBorder: '#334155',
        tooltipText: '#F8FAFC',
        tooltipMuted: '#94A3B8',
        cohortColor: '#BE123C',
        miniBg: '#F1F5F9',
        miniShade: 'rgba(15,23,42,0.14)',
        miniWinBorder: '#0284C7',
      };
    }
    return {
      bg: '#0D131B',
      laneBg: '#101721',
      grid: '#1D2938',
      axisText: '#8B9BB0',
      titleText: '#E6EDF5',
      subText: '#7E90A6',
      divider: '#233143',
      // Colorblind-safe Okabe-Ito-inspired high-separation hues for 3AM dark mode
      lanes: ['#38BDF8', '#F59E0B', '#F43F5E', '#A78BFA'],
      laneFills: ['rgba(56,189,248,0.12)', 'rgba(245,158,11,0.11)', 'rgba(244,63,94,0.11)', 'rgba(167,139,250,0.11)'],
      envelope: 'rgba(148,163,184,0.12)',
      warnLine: 'rgba(245,158,11,0.50)',
      critLine: 'rgba(244,63,94,0.62)',
      deployColor: '#818CF8',
      eventColor: '#2DD4BF',
      eventBand: 'rgba(45,212,191,0.075)',
      brushFill: 'rgba(56,189,248,0.15)',
      brushStroke: '#38BDF8',
      gapBg: 'rgba(139,92,246,0.13)',
      gapStripe: 'rgba(167,139,250,0.40)',
      gapText: '#C4B5FD',
      staleBg: 'rgba(245,158,11,0.14)',
      staleStripe: 'rgba(245,158,11,0.40)',
      discBg: 'rgba(244,63,94,0.14)',
      discStripe: 'rgba(244,63,94,0.42)',
      crosshair: '#CBD5E1',
      tooltipBg: 'rgba(11,16,24,0.95)',
      tooltipBorder: '#33465E',
      tooltipText: '#F1F5F9',
      tooltipMuted: '#94A3B8',
      cohortColor: '#FB7185',
      miniBg: '#0A0F16',
      miniShade: 'rgba(0,0,0,0.48)',
      miniWinBorder: '#38BDF8',
    };
  }

  function makeHatchPattern(ctx, bgColor, stripeColor) {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 10;
    pCanvas.height = 10;
    const pCtx = pCanvas.getContext('2d');
    pCtx.fillStyle = bgColor;
    pCtx.fillRect(0, 0, 10, 10);
    pCtx.strokeStyle = stripeColor;
    pCtx.lineWidth = 1.5;
    pCtx.beginPath();
    pCtx.moveTo(-2, 10);
    pCtx.lineTo(10, -2);
    pCtx.moveTo(4, 12);
    pCtx.lineTo(12, 4);
    pCtx.stroke();
    return ctx.createPattern(pCanvas, 'repeat');
  }

  class ChartCanvas {
    constructor(canvas, state, onMarkerClick) {
      this.canvas = canvas;
      this.state = state;
      this.onMarkerClick = onMarkerClick;
      this.dirty = true;

      // Layout constants
      this.padLeft = 58;
      this.padRight = 18;
      this.markerTrackH = 26;
      this.axisH = 22;
      this.minimapH = 38;
      this.minimapGap = 8;

      // Interaction state
      this.dragAction = null; // null | 'brush' | 'pan' | 'mini-move' | 'mini-left' | 'mini-right'
      this.dragStartX = 0;
      this.dragStartT = 0;
      this.dragOrigViewStart = 0;
      this.dragOrigViewEnd = 0;
      this.hoverX = -1;
      this.hoverY = -1;

      // Hit boxes updated every draw
      this.markerHits = [];
      this.removeLaneHits = [];
      this.layout = null;

      // Hatch pattern cache keyed by theme
      this._patternTheme = null;
      this._gapPattern = null;
      this._stalePattern = null;
      this._discPattern = null;

      // Real frame timing instrumentation
      this.lastDrawMs = 0;
      this.drawCount = 0;

      this._bindEvents();
    }

    invalidate() {
      this.dirty = true;
    }

    _ensurePatterns(ctx, theme, colors) {
      if (this._patternTheme === theme && this._gapPattern) return;
      this._patternTheme = theme;
      this._gapPattern = makeHatchPattern(ctx, colors.gapBg, colors.gapStripe);
      this._stalePattern = makeHatchPattern(ctx, colors.staleBg, colors.staleStripe);
      this._discPattern = makeHatchPattern(ctx, colors.discBg, colors.discStripe);
    }

    _xToTick(x, plotX, plotW, viewStart, viewEnd) {
      const ratio = (x - plotX) / Math.max(1, plotW);
      return viewStart + ratio * (viewEnd - viewStart);
    }

    _tickToX(t, plotX, plotW, viewStart, viewEnd) {
      return plotX + ((t - viewStart) / Math.max(0.001, viewEnd - viewStart)) * plotW;
    }

    _bindEvents() {
      const el = this.canvas;

      el.addEventListener('pointerdown', (e) => {
        if (!this.layout) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const L = this.layout;

        // Check lane remove [x] buttons
        for (let i = 0; i < this.removeLaneHits.length; i++) {
          const hb = this.removeLaneHits[i];
          if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
            this.state.toggleMetricLane(hb.metricId);
            return;
          }
        }

        // Check deploy/event marker clicks
        for (let i = 0; i < this.markerHits.length; i++) {
          const mh = this.markerHits[i];
          if (x >= mh.x && x <= mh.x + mh.w && y >= mh.y && y <= mh.y + mh.h) {
            if (this.onMarkerClick) this.onMarkerClick(mh.marker, e.clientX, e.clientY);
            return;
          }
        }

        // Check Minimap interaction
        if (y >= L.miniY && y <= L.miniY + L.miniH && x >= L.plotX && x <= L.plotX + L.plotW) {
          const hStart = this.state.historyStart;
          const hEnd = this.state.nowTick;
          const winX0 = this._tickToX(this.state.viewStart, L.plotX, L.plotW, hStart, hEnd);
          const winX1 = this._tickToX(this.state.viewEnd, L.plotX, L.plotW, hStart, hEnd);

          this.dragStartX = x;
          this.dragOrigViewStart = this.state.viewStart;
          this.dragOrigViewEnd = this.state.viewEnd;

          if (Math.abs(x - winX0) <= 8) {
            this.dragAction = 'mini-left';
          } else if (Math.abs(x - winX1) <= 8) {
            this.dragAction = 'mini-right';
          } else if (x >= winX0 && x <= winX1) {
            this.dragAction = 'mini-move';
          } else {
            // Jump viewport centered on clicked tick
            const clickT = this._xToTick(x, L.plotX, L.plotW, hStart, hEnd);
            const half = (this.state.viewEnd - this.state.viewStart) * 0.5;
            this.state.setViewport(clickT - half, clickT + half);
            this.dragAction = 'mini-move';
            this.dragOrigViewStart = this.state.viewStart;
            this.dragOrigViewEnd = this.state.viewEnd;
          }
          el.setPointerCapture(e.pointerId);
          return;
        }

        // Main plot interaction (Brush vs Pan)
        if (y >= L.lanesTop && y <= L.lanesBottom && x >= L.plotX && x <= L.plotX + L.plotW) {
          const t = this._xToTick(x, L.plotX, L.plotW, this.state.viewStart, this.state.viewEnd);
          const wantsPan = e.button === 1 || e.shiftKey || this.state.interactionMode === 'pan';
          this.dragStartX = x;
          this.dragStartT = t;
          this.dragOrigViewStart = this.state.viewStart;
          this.dragOrigViewEnd = this.state.viewEnd;
          this.dragAction = wantsPan ? 'pan' : 'brush';
          el.setPointerCapture(e.pointerId);
        }
      });

      el.addEventListener('pointermove', (e) => {
        if (!this.layout) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const L = this.layout;

        this.hoverX = x;
        this.hoverY = y;

        if (this.dragAction === 'pan') {
          const dx = x - this.dragStartX;
          const span = this.dragOrigViewEnd - this.dragOrigViewStart;
          const dt = -(dx / Math.max(1, L.plotW)) * span;
          let ns = this.dragOrigViewStart + dt;
          let ne = this.dragOrigViewEnd + dt;
          const hStart = this.state.historyStart;
          const hEnd = this.state.nowTick;
          if (ns < hStart) { ns = hStart; ne = Math.min(hEnd, ns + span); }
          if (ne > hEnd) { ne = hEnd; ns = Math.max(hStart, ne - span); }
          this.state.viewStart = ns;
          this.state.viewEnd = ne;
          this.dirty = true;
          return;
        }

        if (this.dragAction === 'brush') {
          const curT = this._xToTick(
            Math.max(L.plotX, Math.min(L.plotX + L.plotW, x)),
            L.plotX,
            L.plotW,
            this.state.viewStart,
            this.state.viewEnd
          );
          const a = Math.max(this.state.historyStart, Math.min(this.state.nowTick, Math.round(Math.min(this.dragStartT, curT))));
          const b = Math.max(this.state.historyStart, Math.min(this.state.nowTick, Math.round(Math.max(this.dragStartT, curT))));
          this.state.brushStart = a;
          this.state.brushEnd = b;
          this.dirty = true;
          return;
        }

        if (this.dragAction && this.dragAction.startsWith('mini-')) {
          const hStart = this.state.historyStart;
          const hEnd = this.state.nowTick;
          const fullSpan = Math.max(1, hEnd - hStart);
          const dt = ((x - this.dragStartX) / Math.max(1, L.plotW)) * fullSpan;

          if (this.dragAction === 'mini-move') {
            const span = this.dragOrigViewEnd - this.dragOrigViewStart;
            let ns = this.dragOrigViewStart + dt;
            let ne = this.dragOrigViewEnd + dt;
            if (ns < hStart) { ns = hStart; ne = Math.min(hEnd, ns + span); }
            if (ne > hEnd) { ne = hEnd; ns = Math.max(hStart, ne - span); }
            this.state.viewStart = ns;
            this.state.viewEnd = ne;
          } else if (this.dragAction === 'mini-left') {
            const ns = Math.max(hStart, Math.min(this.dragOrigViewEnd - 10, this.dragOrigViewStart + dt));
            this.state.viewStart = ns;
          } else if (this.dragAction === 'mini-right') {
            const ne = Math.min(hEnd, Math.max(this.dragOrigViewStart + 10, this.dragOrigViewEnd + dt));
            this.state.viewEnd = ne;
          }
          this.dirty = true;
          return;
        }

        // Update hover cursor & hovered tick/marker
        let hoveringHit = false;
        let hitMarkerId = null;
        for (let i = 0; i < this.markerHits.length; i++) {
          const mh = this.markerHits[i];
          if (x >= mh.x && x <= mh.x + mh.w && y >= mh.y && y <= mh.y + mh.h) {
            hoveringHit = true;
            hitMarkerId = mh.marker.id;
            break;
          }
        }
        for (let i = 0; i < this.removeLaneHits.length; i++) {
          const hb = this.removeLaneHits[i];
          if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
            hoveringHit = true;
            break;
          }
        }

        this.state.hoverMarkerId = hitMarkerId;
        if (y >= L.lanesTop && y <= L.lanesBottom && x >= L.plotX && x <= L.plotX + L.plotW) {
          this.state.hoverTick = Math.round(
            this._xToTick(x, L.plotX, L.plotW, this.state.viewStart, this.state.viewEnd)
          );
          el.style.cursor = hoveringHit ? 'pointer' : this.state.interactionMode === 'pan' ? 'grab' : 'crosshair';
        } else if (y >= L.miniY && y <= L.miniY + L.miniH) {
          this.state.hoverTick = -1;
          el.style.cursor = 'ew-resize';
        } else {
          this.state.hoverTick = -1;
          el.style.cursor = hoveringHit ? 'pointer' : 'default';
        }
        this.dirty = true;
      });

      const endDrag = (e) => {
        if (!this.dragAction) return;
        const action = this.dragAction;
        this.dragAction = null;
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}

        if (action === 'brush') {
          if (
            this.state.brushStart !== null &&
            this.state.brushEnd !== null &&
            this.state.brushEnd - this.state.brushStart >= 2
          ) {
            this.state.setBrush(this.state.brushStart, this.state.brushEnd);
          } else {
            this.state.setBrush(null, null);
          }
        } else {
          this.state.setViewport(this.state.viewStart, this.state.viewEnd);
        }
      };

      el.addEventListener('pointerup', endDrag);
      el.addEventListener('pointercancel', endDrag);

      el.addEventListener('pointerleave', () => {
        if (this.dragAction) return;
        this.hoverX = -1;
        this.hoverY = -1;
        this.state.hoverTick = -1;
        this.state.hoverMarkerId = null;
        this.dirty = true;
      });

      // Smooth wheel zoom (centered on cursor) and horizontal trackpad pan
      el.addEventListener(
        'wheel',
        (e) => {
          if (!this.layout) return;
          e.preventDefault();
          const rect = el.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const L = this.layout;
          const ratio = Math.max(0, Math.min(1, (x - L.plotX) / Math.max(1, L.plotW)));

          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
            const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            this.state.panByFraction((delta / 500) * 0.45);
          } else {
            const factor = e.deltaY > 0 ? 1.18 : 1 / 1.18;
            this.state.zoomByFactor(factor, ratio);
          }
        },
        { passive: false }
      );

      // Double-click clears brush or resets zoom to 90m
      el.addEventListener('dblclick', () => {
        if (this.state.brushStart !== null) {
          this.state.setBrush(null, null);
        } else {
          this.state.zoomPreset(90);
        }
      });
    }

    draw() {
      if (!this.dirty) return false;
      const t0 = performance.now();
      this.dirty = false;

      const canvas = this.canvas;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 50 || rect.height < 50) return false;

      const dpr = window.devicePixelRatio || 1;
      const W = Math.floor(rect.width);
      const H = Math.floor(rect.height);

      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);

      const st = this.state;
      const colors = getChartColors(st.theme);
      this._ensurePatterns(ctx, st.theme, colors);

      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, W, H);

      const plotX = this.padLeft;
      const plotW = Math.max(100, W - this.padLeft - this.padRight);
      const markerY = 4;
      const lanesTop = markerY + this.markerTrackH;
      const miniH = this.minimapH;
      const miniY = H - miniH - 6;
      const axisY = miniY - this.minimapGap - this.axisH;
      const lanesBottom = axisY;
      const totalLanesH = Math.max(80, lanesBottom - lanesTop);

      this.layout = { plotX, plotW, markerY, lanesTop, lanesBottom, axisY, miniY, miniH, W, H };
      this.markerHits = [];
      this.removeLaneHits = [];

      const viewStart = st.viewStart;
      const viewEnd = st.viewEnd;
      const metrics = st.metrics;
      const laneCount = metrics.length;
      const laneGap = 8;
      const laneH = (totalLanesH - laneGap * (laneCount - 1)) / laneCount;

      // 1. Draw vertical time gridlines + Scheduled Event duration bands across all lanes
      this._drawTimeGridAndBands(ctx, colors, plotX, plotW, lanesTop, lanesBottom, axisY, viewStart, viewEnd);

      // 2. Draw each synchronized metric lane
      const laneBounds = [];
      for (let li = 0; li < laneCount; li++) {
        const ly = lanesTop + li * (laneH + laneGap);
        const bounds = this._drawLane(ctx, colors, li, metrics[li], plotX, ly, plotW, laneH, viewStart, viewEnd);
        laneBounds.push(bounds);
      }

      // 3. Draw Brush Selection overlay across all lanes
      if (st.brushStart !== null && st.brushEnd !== null && st.brushEnd > st.brushStart) {
        const bx0 = Math.max(plotX, this._tickToX(st.brushStart, plotX, plotW, viewStart, viewEnd));
        const bx1 = Math.min(plotX + plotW, this._tickToX(st.brushEnd, plotX, plotW, viewStart, viewEnd));
        if (bx1 > bx0 + 1) {
          ctx.fillStyle = colors.brushFill;
          ctx.fillRect(bx0, lanesTop, bx1 - bx0, lanesBottom - lanesTop);
          ctx.strokeStyle = colors.brushStroke;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx0, lanesTop);
          ctx.lineTo(bx0, lanesBottom);
          ctx.moveTo(bx1, lanesTop);
          ctx.lineTo(bx1, lanesBottom);
          ctx.stroke();

          // Brush duration pill at top (keep clear of right-aligned live value readout)
          const pillText = `${CFG.formatTickHM(st.brushStart)}–${CFG.formatTickHM(st.brushEnd)} (${st.brushEnd - st.brushStart}m)`;
          ctx.font = `600 10.5px ${MONO}`;
          const tw = ctx.measureText(pillText).width + 12;
          const px = Math.max(plotX + 4, Math.min(plotX + plotW - tw - 78, (bx0 + bx1) * 0.5 - tw * 0.5));
          ctx.fillStyle = colors.brushStroke;
          ctx.beginPath();
          ctx.roundRect(px, lanesTop + 3, tw, 17, 4);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(pillText, px + 6, lanesTop + 11.5);
        }
      }

      // 4. Draw Live Feed Delay / Disconnection overlay on right trailing edge
      if (st.feedMode === 'delayed' || st.feedMode === 'disconnected') {
        const edgeX = Math.min(plotX + plotW, this._tickToX(st.nowTick, plotX, plotW, viewStart, viewEnd));
        const zoneW = Math.max(58, Math.min(130, plotW * 0.14));
        const zx = Math.max(plotX, edgeX - zoneW * 0.35);
        const zw = Math.min(plotX + plotW - zx, zoneW);
        if (zw > 12) {
          ctx.fillStyle = st.feedMode === 'disconnected' ? this._discPattern : this._stalePattern;
          ctx.fillRect(zx, lanesTop, zw, lanesBottom - lanesTop);
          ctx.strokeStyle = st.feedMode === 'disconnected' ? colors.critLine : colors.warnLine;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(zx, lanesTop);
          ctx.lineTo(zx, lanesBottom);
          ctx.stroke();
          ctx.setLineDash([]);

          const badge = st.feedMode === 'disconnected' ? '⊘ 연결 끊김 (최신 미수신)' : '▲ 수신 지연 (+45s)';
          ctx.font = `600 10.5px ${SANS}`;
          const bw = ctx.measureText(badge).width + 12;
          const bx = Math.max(plotX + 4, plotX + plotW - bw - 4);
          ctx.fillStyle = st.feedMode === 'disconnected' ? colors.lanes[2] : colors.lanes[1];
          ctx.beginPath();
          ctx.roundRect(bx, lanesTop + 4, bw, 18, 4);
          ctx.fill();
          ctx.fillStyle = st.feedMode === 'disconnected' ? '#FFFFFF' : '#111827';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(badge, bx + 6, lanesTop + 13);
        }
      }

      // 5. Draw Top Marker Track (Deploys & Scheduled Events)
      this._drawMarkerTrack(ctx, colors, plotX, markerY, plotW, this.markerTrackH, lanesTop, lanesBottom, viewStart, viewEnd);

      // 6. Draw 24h Overview Minimap Scrubber
      this._drawMinimap(ctx, colors, plotX, miniY, plotW, miniH);

      // 7. Draw Hover Crosshair & Canvas-native Multi-Lane Tooltip (zero DOM reflow!)
      if (st.hoverTick >= 0 && st.hoverTick >= viewStart - 1 && st.hoverTick <= viewEnd + 1 && !this.dragAction) {
        this._drawCrosshair(ctx, colors, plotX, plotW, lanesTop, lanesBottom, viewStart, viewEnd, laneBounds);
      }

      ctx.restore();

      this.lastDrawMs = performance.now() - t0;
      this.drawCount++;
      return true;
    }

    _drawTimeGridAndBands(ctx, colors, plotX, plotW, lanesTop, lanesBottom, axisY, viewStart, viewEnd) {
      const span = viewEnd - viewStart;
      // Pick clean human-readable minute intervals
      const steps = [2, 5, 10, 15, 30, 60, 120, 180, 240];
      let step = 60;
      for (let i = 0; i < steps.length; i++) {
        if (span / steps[i] <= Math.max(5, Math.floor(plotW / 86))) {
          step = steps[i];
          break;
        }
      }

      // Draw scheduled event duration bands behind data
      for (let i = 0; i < CFG.MARKERS.length; i++) {
        const mk = CFG.MARKERS[i];
        if (mk.type === 'event' && mk.endTick && mk.endTick >= viewStart && mk.tick <= viewEnd) {
          const x0 = Math.max(plotX, this._tickToX(mk.tick, plotX, plotW, viewStart, viewEnd));
          const x1 = Math.min(plotX + plotW, this._tickToX(mk.endTick, plotX, plotW, viewStart, viewEnd));
          if (x1 > x0) {
            ctx.fillStyle = colors.eventBand;
            ctx.fillRect(x0, lanesTop, x1 - x0, lanesBottom - lanesTop);
          }
        }
      }

      // Grid lines & X-axis labels
      const firstTick = Math.ceil(viewStart / step) * step;
      ctx.font = `500 10.5px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (let t = firstTick; t <= viewEnd; t += step) {
        const x = Math.round(this._tickToX(t, plotX, plotW, viewStart, viewEnd)) + 0.5;
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, lanesTop);
        ctx.lineTo(x, lanesBottom);
        ctx.stroke();

        ctx.fillStyle = colors.axisText;
        ctx.fillText(CFG.formatTickHM(t), x, axisY + 5);
      }

      // NOW marker if visible
      if (this.state.nowTick >= viewStart && this.state.nowTick <= viewEnd) {
        const nx = Math.round(this._tickToX(this.state.nowTick, plotX, plotW, viewStart, viewEnd)) + 0.5;
        ctx.strokeStyle = colors.lanes[0];
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(nx, lanesTop);
        ctx.lineTo(nx, lanesBottom);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    _drawLane(ctx, colors, laneIdx, metricId, plotX, ly, plotW, laneH, viewStart, viewEnd) {
      const st = this.state;
      const mCfg = CFG.METRIC_BY_ID[metricId];
      const ser = st.engine.getSeries(metricId, st.region, st.serverIndex);
      const vals = ser.values;
      const headerH = 22;
      const yTop = ly + headerH;
      const yBot = ly + laneH - 6;
      const innerH = Math.max(24, yBot - yTop);

      // Lane card background & subtle border
      ctx.fillStyle = colors.laneBg;
      ctx.fillRect(plotX, ly, plotW, laneH);
      ctx.strokeStyle = colors.divider;
      ctx.lineWidth = 1;
      ctx.strokeRect(plotX + 0.5, ly + 0.5, plotW - 1, laneH - 1);

      const tStart = Math.max(0, Math.floor(viewStart));
      const tEnd = Math.min(st.nowTick, Math.ceil(viewEnd));

      // Compute dynamic Y scale for visible window (including cohort overlay if applicable)
      let yMin = Infinity;
      let yMax = -Infinity;
      for (let t = tStart; t <= tEnd; t++) {
        const v = vals[t];
        if (!Number.isNaN(v)) {
          if (v < yMin) yMin = v;
          if (v > yMax) yMax = v;
        }
        if (ser.max && !Number.isNaN(ser.max[t])) {
          if (ser.max[t] > yMax) yMax = ser.max[t];
        }
        if (ser.min && !Number.isNaN(ser.min[t])) {
          if (ser.min[t] < yMin) yMin = ser.min[t];
        }
      }

      // Include selected GPU cohort series in Y-scale when showing client_crash
      let cohortArr = null;
      if (metricId === 'client_crash' && st.selectedCohort) {
        cohortArr = st.engine.getCohortSeries(st.selectedCohort.verIdx, st.selectedCohort.gpuIdx);
        for (let t = tStart; t <= tEnd; t++) {
          const cv = cohortArr[t];
          if (!Number.isNaN(cv)) {
            if (cv < yMin) yMin = cv;
            if (cv > yMax) yMax = cv;
          }
        }
      }

      if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
        yMin = 0;
        yMax = mCfg.base * 2 || 100;
      }

      // Sensible padding & floor so flat metrics (like global crash 0.18% -> 0.42%) don't look artificially giant!
      if (metricId === 'client_crash' && !cohortArr) {
        yMin = 0;
        yMax = Math.max(yMax * 1.25, 2.5); // Keep 0..2.5% scale so 0.18%->0.42% truly looks subtle!
      } else if (metricId === 'db_conn_pct' || metricId === 'cpu_pct' || metricId === 'mem_pct') {
        yMin = Math.max(0, Math.min(yMin - 5, 20));
        yMax = Math.min(100, Math.max(yMax + 5, 85));
      } else if (metricId === 'match_success') {
        yMin = Math.max(50, Math.min(yMin - 2, 95));
        yMax = 100.5;
      } else {
        const range = Math.max(yMax - yMin, mCfg.minSigma * 3);
        yMin = Math.max(0, yMin - range * 0.12);
        yMax = yMax + range * 0.14;
      }

      const valToY = (v) => yBot - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * innerH;

      // Horizontal Y ticks (3 lines)
      ctx.font = `500 10px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const yTicks = [yMin, (yMin + yMax) * 0.5, yMax];
      for (let i = 0; i < yTicks.length; i++) {
        const tv = yTicks[i];
        const yy = Math.round(valToY(tv)) + 0.5;
        if (i === 1) {
          ctx.strokeStyle = colors.grid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(plotX, yy);
          ctx.lineTo(plotX + plotW, yy);
          ctx.stroke();
        }
        ctx.fillStyle = colors.axisText;
        ctx.fillText(mCfg.fmt(tv), plotX - 6, yy);
      }

      // Optional warning/critical threshold dashed guide when inside Y range
      if (mCfg.dir === 'high' && mCfg.warn < yMax && mCfg.warn > yMin) {
        const wy = Math.round(valToY(mCfg.warn)) + 0.5;
        ctx.strokeStyle = colors.warnLine;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(plotX, wy);
        ctx.lineTo(plotX + plotW, wy);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (mCfg.dir === 'low' && mCfg.warn > yMin && mCfg.warn < yMax) {
        const wy = Math.round(valToY(mCfg.warn)) + 0.5;
        ctx.strokeStyle = colors.warnLine;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(plotX, wy);
        ctx.lineTo(plotX + plotW, wy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Clip plotting area
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotX + 1, yTop - 2, plotW - 2, innerH + 4);
      ctx.clip();

      // Detect and shade NaN / partial-missing telemetry gaps FIRST (never draw as 0!)
      let gapStart = -1;
      const gapSpans = [];
      for (let t = tStart; t <= tEnd + 1; t++) {
        const isMissing =
          t <= tEnd &&
          (Number.isNaN(vals[t]) || (ser.valid && ser.valid[t] < 0.96));
        if (isMissing && gapStart === -1) {
          gapStart = t;
        } else if (!isMissing && gapStart !== -1) {
          gapSpans.push([gapStart, t - 1]);
          gapStart = -1;
        }
      }

      for (let g = 0; g < gapSpans.length; g++) {
        const [gs, ge] = gapSpans[g];
        const gx0 = this._tickToX(gs - 0.5, plotX, plotW, viewStart, viewEnd);
        const gx1 = this._tickToX(ge + 0.5, plotX, plotW, viewStart, viewEnd);
        const gw = Math.max(4, gx1 - gx0);
        ctx.fillStyle = this._gapPattern;
        ctx.fillRect(gx0, yTop, gw, innerH);
        ctx.strokeStyle = colors.gapStripe;
        ctx.lineWidth = 1;
        ctx.strokeRect(gx0, yTop, gw, innerH);

        if (gw >= 42 && laneIdx === 0) {
          const isFullNaN = Number.isNaN(vals[gs]);
          const lbl = isFullNaN ? `⊘ 누락 ${ge - gs + 1}m` : `⊘ 일부누락 ${ge - gs + 1}m`;
          ctx.font = `600 9.5px ${SANS}`;
          ctx.fillStyle = colors.gapText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, gx0 + gw * 0.5, yTop + 12);
        }
      }

      // Draw min..max server spread envelope (if region or global)
      if (ser.min && ser.max) {
        ctx.fillStyle = colors.envelope;
        let segStart = -1;
        for (let t = tStart; t <= tEnd + 1; t++) {
          const ok = t <= tEnd && !Number.isNaN(ser.min[t]) && !Number.isNaN(ser.max[t]);
          if (ok && segStart === -1) segStart = t;
          else if (!ok && segStart !== -1) {
            const segEnd = t - 1;
            ctx.beginPath();
            for (let k = segStart; k <= segEnd; k++) {
              const x = this._tickToX(k, plotX, plotW, viewStart, viewEnd);
              const y = valToY(ser.max[k]);
              if (k === segStart) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            for (let k = segEnd; k >= segStart; k--) {
              const x = this._tickToX(k, plotX, plotW, viewStart, viewEnd);
              const y = valToY(ser.min[k]);
              ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
            segStart = -1;
          }
        }
      }

      // Draw main metric series line (breaking cleanly across NaN!)
      const lineColor = colors.lanes[laneIdx % colors.lanes.length];
      const fillColor = colors.laneFills[laneIdx % colors.laneFills.length];

      // Area fill under primary line
      ctx.fillStyle = fillColor;
      let segStart = -1;
      for (let t = tStart; t <= tEnd + 1; t++) {
        const ok = t <= tEnd && !Number.isNaN(vals[t]);
        if (ok && segStart === -1) segStart = t;
        else if (!ok && segStart !== -1) {
          const segEnd = t - 1;
          ctx.beginPath();
          const xFirst = this._tickToX(segStart, plotX, plotW, viewStart, viewEnd);
          const xLast = this._tickToX(segEnd, plotX, plotW, viewStart, viewEnd);
          ctx.moveTo(xFirst, yBot);
          for (let k = segStart; k <= segEnd; k++) {
            ctx.lineTo(this._tickToX(k, plotX, plotW, viewStart, viewEnd), valToY(vals[k]));
          }
          ctx.lineTo(xLast, yBot);
          ctx.closePath();
          ctx.fill();
          segStart = -1;
        }
      }

      // Stroke primary line (with distinct dash style for secondary lanes / colorblind clarity)
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = laneIdx === 0 ? 2 : 1.75;
      if (st.patternBoost && laneIdx === 1) ctx.setLineDash([7, 3]);
      else if (st.patternBoost && laneIdx === 2) ctx.setLineDash([3, 3]);
      else if (st.patternBoost && laneIdx === 3) ctx.setLineDash([8, 3, 2, 3]);
      else ctx.setLineDash([]);

      ctx.beginPath();
      let penDown = false;
      for (let t = tStart; t <= tEnd; t++) {
        const v = vals[t];
        if (Number.isNaN(v)) {
          penDown = false;
          continue;
        }
        const x = this._tickToX(t, plotX, plotW, viewStart, viewEnd);
        const y = valToY(v);
        if (!penDown) {
          ctx.moveTo(x, y);
          penDown = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw selected GPU cohort comparison overlay on client_crash lane
      if (cohortArr) {
        ctx.strokeStyle = colors.cohortColor;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 3]);
        ctx.beginPath();
        let cPen = false;
        for (let t = tStart; t <= tEnd; t++) {
          const cv = cohortArr[t];
          if (Number.isNaN(cv)) { cPen = false; continue; }
          const x = this._tickToX(t, plotX, plotW, viewStart, viewEnd);
          const y = valToY(cv);
          if (!cPen) { ctx.moveTo(x, y); cPen = true; }
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();

      // Lane header strip (metric title, scope, latest value, remove button)
      const latestVal = vals[st.nowTick];
      const latestStr =
        st.feedMode === 'disconnected'
          ? `마지막 ${Number.isNaN(latestVal) ? '누락' : mCfg.fmt(latestVal)}`
          : Number.isNaN(latestVal)
          ? '⊘ 데이터 누락'
          : mCfg.fmt(latestVal);

      // Shape + color legend dot for lane
      ctx.fillStyle = lineColor;
      if (laneIdx === 0) {
        ctx.beginPath();
        ctx.arc(plotX + 11, ly + 11, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (laneIdx === 1) {
        ctx.fillRect(plotX + 8, ly + 8, 6.5, 6.5);
      } else if (laneIdx === 2) {
        ctx.beginPath();
        ctx.moveTo(plotX + 11, ly + 7);
        ctx.lineTo(plotX + 15, ly + 14.5);
        ctx.lineTo(plotX + 7, ly + 14.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(plotX + 11, ly + 7);
        ctx.lineTo(plotX + 15, ly + 11);
        ctx.lineTo(plotX + 11, ly + 15);
        ctx.lineTo(plotX + 7, ly + 11);
        ctx.closePath();
        ctx.fill();
      }

      const scopeTag =
        st.serverIndex >= 0
          ? CFG.SERVERS[st.serverIndex].id
          : st.region === 'ALL'
          ? `전체 400대 (${mCfg.agg === 'sum' ? '합계' : mCfg.agg === 'p95' ? 'p95 + min/max' : '평균'})`
          : `${st.region} 80대 (${mCfg.agg === 'sum' ? '합계' : mCfg.agg === 'p95' ? 'p95' : '평균'})`;

      ctx.font = `600 11.5px ${SANS}`;
      ctx.fillStyle = colors.titleText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(mCfg.name, plotX + 20, ly + 11.5);
      const nameW = ctx.measureText(mCfg.name).width;

      ctx.font = `500 10.5px ${SANS}`;
      ctx.fillStyle = colors.subText;
      ctx.fillText(`· ${scopeTag}`, plotX + 26 + nameW, ly + 11.5);

      if (cohortArr) {
        const cLabel = `vs ${CFG.CLIENT_VERSIONS[st.selectedCohort.verIdx].id} ${CFG.GPU_COHORTS[st.selectedCohort.gpuIdx].name}`;
        const scopeW = ctx.measureText(`· ${scopeTag}`).width;
        ctx.fillStyle = colors.cohortColor;
        ctx.font = `600 10.5px ${MONO}`;
        ctx.fillText(cLabel, plotX + 36 + nameW + scopeW, ly + 11.5);
      }

      // Right-aligned live numeric readout + optional remove button
      const rightPad = laneIdx > 0 ? 28 : 10;
      ctx.font = `700 12px ${MONO}`;
      ctx.fillStyle = Number.isNaN(latestVal) ? colors.gapText : lineColor;
      ctx.textAlign = 'right';
      ctx.fillText(latestStr, plotX + plotW - rightPad, ly + 11.5);

      if (laneIdx > 0) {
        const rx = plotX + plotW - 22;
        const ry = ly + 3;
        ctx.fillStyle = colors.subText;
        ctx.font = `600 11px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.fillText('✕', rx + 8, ry + 8.5);
        this.removeLaneHits.push({ x: rx, y: ry, w: 18, h: 17, metricId });
      }

      return { metricId, mCfg, ser, cohortArr, ly, yTop, yBot, yMin, yMax, valToY, lineColor };
    }

    _drawMarkerTrack(ctx, colors, plotX, markerY, plotW, trackH, lanesTop, lanesBottom, viewStart, viewEnd) {
      const visible = CFG.MARKERS.filter((mk) => mk.tick >= viewStart - 1 && mk.tick <= viewEnd + 1);
      ctx.font = `600 10px ${SANS}`;

      let lastLabelRight = -Infinity;
      for (let i = 0; i < visible.length; i++) {
        const mk = visible[i];
        const x = Math.round(this._tickToX(mk.tick, plotX, plotW, viewStart, viewEnd)) + 0.5;
        const isDeploy = mk.type === 'deploy';
        const col = isDeploy ? colors.deployColor : colors.eventColor;
        const isHover = this.state.hoverMarkerId === mk.id;

        // Vertical dashed line down across all lanes
        ctx.strokeStyle = col;
        ctx.globalAlpha = isHover ? 0.95 : 0.52;
        ctx.lineWidth = isHover ? 1.8 : 1.1;
        ctx.setLineDash(isDeploy ? [4, 3] : [2, 2]);
        ctx.beginPath();
        ctx.moveTo(x, markerY + trackH - 2);
        ctx.lineTo(x, lanesBottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Top marker pill
        const icon = isDeploy ? '◆' : '★';
        const shortTitle = `${icon} ${mk.title}`;
        const tw = ctx.measureText(shortTitle).width + 12;
        let px = x - 8;
        if (px < lastLabelRight + 4) px = lastLabelRight + 4;
        if (px + tw > plotX + plotW) px = Math.max(plotX, plotX + plotW - tw);

        ctx.fillStyle = isHover ? col : colors.laneBg;
        ctx.strokeStyle = col;
        ctx.lineWidth = isHover ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(px, markerY + 2, tw, 19, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHover ? '#FFFFFF' : col;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(shortTitle, px + 6, markerY + 11.5);

        this.markerHits.push({ x: px, y: markerY + 2, w: tw, h: 19, marker: mk });
        lastLabelRight = px + tw;
      }
    }

    _drawMinimap(ctx, colors, plotX, miniY, plotW, miniH) {
      const st = this.state;
      const hStart = st.historyStart;
      const hEnd = st.nowTick;
      const ser = st.engine.getSeries(st.primaryMetric, st.region, st.serverIndex);
      const vals = ser.values;

      ctx.fillStyle = colors.miniBg;
      ctx.fillRect(plotX, miniY, plotW, miniH);
      ctx.strokeStyle = colors.divider;
      ctx.lineWidth = 1;
      ctx.strokeRect(plotX + 0.5, miniY + 0.5, plotW - 1, miniH - 1);

      // Compute full 24h min/max
      let mn = Infinity, mx = -Infinity;
      for (let t = hStart; t <= hEnd; t++) {
        const v = vals[t];
        if (!Number.isNaN(v)) {
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
      if (!Number.isFinite(mn)) { mn = 0; mx = 1; }
      const rng = Math.max(1e-6, mx - mn);

      // Draw 24h sparkline (pixel-decimated for blazing speed)
      ctx.strokeStyle = colors.lanes[0];
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let pen = false;
      const step = Math.max(1, Math.floor((hEnd - hStart) / plotW));
      for (let t = hStart; t <= hEnd; t += step) {
        const v = vals[t];
        if (Number.isNaN(v)) { pen = false; continue; }
        const x = this._tickToX(t, plotX, plotW, hStart, hEnd);
        const y = miniY + miniH - 4 - ((v - mn) / rng) * (miniH - 10);
        if (!pen) { ctx.moveTo(x, y); pen = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Tiny marker ticks on minimap
      for (let i = 0; i < CFG.MARKERS.length; i++) {
        const mk = CFG.MARKERS[i];
        if (mk.tick >= hStart && mk.tick <= hEnd) {
          const mxPos = this._tickToX(mk.tick, plotX, plotW, hStart, hEnd);
          ctx.fillStyle = mk.type === 'deploy' ? colors.deployColor : colors.eventColor;
          ctx.fillRect(mxPos - 1, miniY + 1, 2.5, 6);
        }
      }

      // Shade regions outside current viewport
      const wx0 = Math.max(plotX, this._tickToX(st.viewStart, plotX, plotW, hStart, hEnd));
      const wx1 = Math.min(plotX + plotW, this._tickToX(st.viewEnd, plotX, plotW, hStart, hEnd));
      ctx.fillStyle = colors.miniShade;
      if (wx0 > plotX) ctx.fillRect(plotX, miniY, wx0 - plotX, miniH);
      if (wx1 < plotX + plotW) ctx.fillRect(wx1, miniY, plotX + plotW - wx1, miniH);

      // Active viewport frame & handles
      ctx.strokeStyle = colors.miniWinBorder;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx0, miniY + 0.5, Math.max(6, wx1 - wx0), miniH - 1);

      // Left/right grab handles
      ctx.fillStyle = colors.miniWinBorder;
      ctx.fillRect(wx0 - 2, miniY + miniH * 0.25, 4, miniH * 0.5);
      ctx.fillRect(wx1 - 2, miniY + miniH * 0.25, 4, miniH * 0.5);

      // 24h label on left of minimap
      ctx.font = `600 9.5px ${MONO}`;
      ctx.fillStyle = colors.axisText;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('24h', plotX - 8, miniY + miniH * 0.5);
    }

    _drawCrosshair(ctx, colors, plotX, plotW, lanesTop, lanesBottom, viewStart, viewEnd, laneBounds) {
      const t = this.state.hoverTick;
      if (t < 0 || t > this.state.nowTick) return;
      const x = Math.round(this._tickToX(t, plotX, plotW, viewStart, viewEnd)) + 0.5;
      if (x < plotX || x > plotX + plotW) return;

      ctx.strokeStyle = colors.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, lanesTop);
      ctx.lineTo(x, lanesBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Highlight dots on each lane & prepare tooltip rows
      const rows = [];
      for (let i = 0; i < laneBounds.length; i++) {
        const lb = laneBounds[i];
        const v = lb.ser.values[t];
        if (!Number.isNaN(v)) {
          const y = lb.valToY(v);
          ctx.fillStyle = lb.lineColor;
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = colors.bg;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        rows.push({
          color: lb.lineColor,
          label: lb.mCfg.short,
          val: Number.isNaN(v) ? '⊘ 누락' : lb.mCfg.fmt(v),
        });
        if (lb.cohortArr && !Number.isNaN(lb.cohortArr[t])) {
          const cv = lb.cohortArr[t];
          ctx.fillStyle = colors.cohortColor;
          ctx.beginPath();
          ctx.arc(x, lb.valToY(cv), 4, 0, Math.PI * 2);
          ctx.fill();
          rows.push({
            color: colors.cohortColor,
            label: CFG.GPU_COHORTS[this.state.selectedCohort.gpuIdx].name.replace(/^(NVIDIA|AMD|Intel)\s+/, ''),
            val: cv.toFixed(2) + '%',
          });
        }
      }

      // Floating canvas tooltip box
      const boxW = 196;
      const boxH = 26 + rows.length * 17 + 6;
      let bx = x + 12;
      if (bx + boxW > plotX + plotW) bx = x - boxW - 12;
      const by = Math.max(lanesTop + 6, Math.min(lanesBottom - boxH - 6, this.hoverY - 14));

      ctx.fillStyle = colors.tooltipBg;
      ctx.strokeStyle = colors.tooltipBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = `700 11px ${MONO}`;
      ctx.fillStyle = colors.tooltipText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(CFG.formatTickFull(t), bx + 10, by + 7);

      for (let i = 0; i < rows.length; i++) {
        const ry = by + 26 + i * 17;
        ctx.fillStyle = rows[i].color;
        ctx.fillRect(bx + 10, ry + 3, 7, 7);
        ctx.font = `500 10.5px ${SANS}`;
        ctx.fillStyle = colors.tooltipMuted;
        ctx.textAlign = 'left';
        ctx.fillText(rows[i].label, bx + 22, ry);
        ctx.font = `700 10.5px ${MONO}`;
        ctx.fillStyle = colors.tooltipText;
        ctx.textAlign = 'right';
        ctx.fillText(rows[i].val, bx + boxW - 10, ry);
      }
    }
  }

  LiveOps.ChartCanvas = ChartCanvas;
})(window);
