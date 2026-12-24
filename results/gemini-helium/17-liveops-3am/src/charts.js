/* High-DPI 60fps Canvas Renderers
 * - Dual-layer base/overlay canvases per swimlane
 * - MIP-pyramid accelerated rendering for 6.91M points
 * - Hatched NaN gaps & dashed delayed tails (never confused with healthy!)
 * - 400-server × time ImageData raster matrix
 * - GPU cohort multi-line breakdown chart
 * - 5-region × 80-server micro-heatmap tiles
 */
(function (global) {
  'use strict';

  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const get = (k, fb) => (cs.getPropertyValue(k) || '').trim() || fb;
    return {
      isLight: document.documentElement.getAttribute('data-theme') === 'light',
      isCB: document.documentElement.getAttribute('data-cb') === '1',
      bgCanvas: get('--bg-canvas', '#0C1118'),
      bgPanel: get('--bg-panel', '#10161F'),
      textPrimary: get('--text-primary', '#E7EDF4'),
      textSecondary: get('--text-secondary', '#A9B8CA'),
      textMuted: get('--text-muted', '#7C8FA6'),
      border: get('--border', '#202B3A'),
      borderStrong: get('--border-strong', '#324358'),
      gridLine: get('--grid-line', 'rgba(148,163,184,0.08)'),
      gridMajor: get('--grid-major', 'rgba(148,163,184,0.16)'),
      accent: get('--accent', '#4CC9F0'),
      accentSoft: get('--accent-soft', 'rgba(76,201,240,0.14)'),
      ok: get('--ok', '#3EB49B'),
      warn: get('--warn', '#F0A32A'),
      crit: get('--crit', '#F15454'),
      delay: get('--delay', '#D89432'),
      gapBg: get('--gap-bg', '#1B2431'),
      gapStripe: get('--gap-stripe', '#3A4B63'),
      gapText: get('--gap-text', '#A9BACF'),
      deploy: get('--deploy', '#38BDF8'),
      event: get('--event', '#B088F9'),
      batch: get('--batch', '#E09F5A'),
      chartBase: get('--chart-base', '#4FA397'),
      chartBaseFill: get('--chart-base-fill', 'rgba(79,163,151,0.10)'),
      chartThreshold: get('--chart-threshold', 'rgba(241,84,84,0.55)'),
      brushFill: get('--brush-fill', 'rgba(76,201,240,0.14)'),
      brushEdge: get('--brush-edge', '#4CC9F0'),
    };
  }

  let cachedThemeKey = '';
  let gapPattern = null;
  let delayPattern = null;

  function ensurePatterns(ctx, pal) {
    const key = `${pal.isLight ? 'L' : 'D'}-${pal.isCB ? 'CB' : 'N'}`;
    if (key !== cachedThemeKey || !gapPattern) {
      cachedThemeKey = key;
      const gCan = document.createElement('canvas');
      gCan.width = 10;
      gCan.height = 10;
      const gctx = gCan.getContext('2d');
      gctx.fillStyle = pal.gapBg;
      gctx.fillRect(0, 0, 10, 10);
      gctx.strokeStyle = pal.gapStripe;
      gctx.lineWidth = 1.6;
      gctx.beginPath();
      gctx.moveTo(-2, 10); gctx.lineTo(10, -2);
      gctx.moveTo(0, 12); gctx.lineTo(12, 0);
      gctx.stroke();
      gapPattern = ctx.createPattern(gCan, 'repeat');

      const dCan = document.createElement('canvas');
      dCan.width = 8;
      dCan.height = 8;
      const dctx = dCan.getContext('2d');
      dctx.fillStyle = pal.isLight ? 'rgba(153,88,0,0.08)' : 'rgba(216,148,50,0.11)';
      dctx.fillRect(0, 0, 8, 8);
      dctx.strokeStyle = pal.isLight ? 'rgba(153,88,0,0.28)' : 'rgba(216,148,50,0.28)';
      dctx.lineWidth = 1;
      dctx.beginPath();
      dctx.moveTo(2, 0); dctx.lineTo(2, 8);
      dctx.stroke();
      delayPattern = ctx.createPattern(dCan, 'repeat');
    }
    return { gapPattern, delayPattern };
  }

  function fitCanvas(canvas) {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(10, Math.floor(rect.width));
    const h = Math.max(10, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.floor(w * dpr);
    const ph = Math.floor(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
  }

  // Pick optimal time-axis tick step (in minutes) so labels stay crisp
  function pickTickStep(spanMin, pxWidth) {
    const candidates = [5, 10, 15, 30, 60, 120, 180, 240, 360];
    const targetCount = Math.max(3, Math.floor(pxWidth / 115));
    for (const s of candidates) {
      if (spanMin / s <= targetCount) return s;
    }
    return 360;
  }

  // Parse hex color to [r,g,b] for ImageData matrix
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16),
      ];
    }
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Draw 80-server micro-heatmap tile (20×4) for a region
  function drawRegionMiniCanvas(canvas, serverLevels, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const cols = 20;
    const rows = 4;
    const gap = 1;
    const cw = (w - gap * (cols - 1)) / cols;
    const ch = (h - gap * (rows - 1)) / rows;

    for (let i = 0; i < 80; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = c * (cw + gap);
      const y = r * (ch + gap);
      const lvl = serverLevels[i];
      if (lvl === 0) {
        ctx.fillStyle = pal.ok;
        ctx.globalAlpha = pal.isLight ? 0.55 : 0.45;
        ctx.fillRect(x, y, cw, ch);
        ctx.globalAlpha = 1;
      } else if (lvl === 1) {
        ctx.fillStyle = pal.warn;
        ctx.fillRect(x, y, cw, ch);
        // Diagonal dark pip for shape distinction
        ctx.strokeStyle = pal.bgCanvas;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + ch - 1);
        ctx.lineTo(x + cw - 1, y + 1);
        ctx.stroke();
      } else if (lvl === 2) {
        ctx.fillStyle = pal.crit;
        ctx.fillRect(x, y, cw, ch);
        // Bright center dot for CVD safety
        ctx.fillStyle = '#FFFFFF';
        const px = x + cw * 0.5;
        const py = y + ch * 0.5;
        ctx.fillRect(px - 1, py - 1, 2, 2);
      } else if (lvl === 3) {
        // Gap / offline
        ctx.fillStyle = pal.gapStripe;
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeStyle = pal.gapBg;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + cw, y + ch);
        ctx.stroke();
      } else {
        // Delayed
        ctx.strokeStyle = pal.delay;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
      }
    }
  }

  // Draw Deploy / Event / Batch Overlay Pin Track
  function drawPinTrack(canvas, store, state, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const { v0, v1 } = state;
    const span = Math.max(1, v1 - v0);
    const xOf = (t) => ((t - v0) / span) * w;

    // Time ticks
    const step = pickTickStep(span, w);
    const first = Math.ceil(v0 / step) * step;
    ctx.font = '10px "SF Mono", ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
    for (let t = first; t <= v1; t += step) {
      const x = xOf(t);
      ctx.strokeStyle = pal.gridMajor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
      ctx.fillStyle = pal.textMuted;
      ctx.fillText(store.formatTime(t), x + 4, 8);
    }

    // Marker pins — stems first, then badges + label pills on top so stems never cross text
    ctx.font = '600 10.5px "Pretendard", system-ui, sans-serif';
    const compactLabels = span > 600;
    const shortMap = {
      'server v1.42.0': 'v1.42.0',
      'eu-c 수집기 점검': 'eu-c 점검',
      'client v1.42.1': 'v1.42.1',
      '시즌 7 오픈 이벤트': '시즌7 오픈',
      '정산 배치 #88': '배치 #88',
    };

    const visiblePins = [];
    for (const mk of store.MARKERS) {
      if (mk.t < v0 - 2 || mk.t > v1 + 2) continue;
      const x = xOf(mk.t);
      const col = mk.kind === 'deploy' ? pal.deploy : mk.kind === 'event' ? pal.event : pal.batch;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x, h);
      ctx.stroke();
      visiblePins.push({ mk, x, col });
    }

    let lastRight = -999;
    for (const { mk, x, col } of visiblePins) {
      ctx.fillStyle = col;
      const cy = h - 9;
      ctx.beginPath();
      if (mk.kind === 'deploy') {
        ctx.moveTo(x, cy + 5);
        ctx.lineTo(x - 5, cy - 4);
        ctx.lineTo(x + 5, cy - 4);
      } else if (mk.kind === 'event') {
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const rad = i % 2 === 0 ? 5.5 : 2.5;
          const px = x + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      } else {
        ctx.moveTo(x, cy - 5);
        ctx.lineTo(x + 5, cy);
        ctx.lineTo(x, cy + 5);
        ctx.lineTo(x - 5, cy);
      }
      ctx.closePath();
      ctx.fill();

      const label = compactLabels ? (shortMap[mk.label] || mk.label) : mk.label;
      const tw = ctx.measureText(label).width + 8;
      if (x + 7 > lastRight && x + tw + 8 < w + 12) {
        ctx.fillStyle = pal.bgPanel;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.fillRect(x + 7, cy - 8, tw, 15);
        ctx.strokeRect(x + 7, cy - 8, tw, 15);
        ctx.fillStyle = pal.textPrimary;
        ctx.fillText(label, x + 11, cy - 0.5);
        lastRight = x + 7 + tw + 5;
      }
    }

    // Hover crosshair
    if (state.hoverT !== null && state.hoverT >= v0 && state.hoverT <= v1) {
      const hx = xOf(state.hoverT);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Brush indicator strip
    if (state.b0 !== null && state.b1 !== null) {
      const bx0 = Math.max(0, xOf(Math.min(state.b0, state.b1)));
      const bx1 = Math.min(w, xOf(Math.max(state.b0, state.b1)));
      ctx.fillStyle = pal.brushFill;
      ctx.fillRect(bx0, 0, Math.max(1, bx1 - bx0), h);
      ctx.fillStyle = pal.brushEdge;
      ctx.fillRect(bx0, h - 2.5, Math.max(1, bx1 - bx0), 2.5);
    }
  }

  // Draw Single Synchronized Metric Swimlane (Base layer: data, MIP envelope, thresholds, gaps, delays)
  function drawLaneBase(canvas, store, mIdx, state, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const { gapPattern: gPat, delayPattern: dPat } = ensurePatterns(ctx, pal);

    const metric = store.METRICS[mIdx];
    const { v0, v1, regionIdx, serverIdx, expanded } = state;
    const span = Math.max(1, v1 - v0);
    const xOf = (t) => ((t - v0) / span) * w;
    const padT = expanded ? 12 : 6;
    const padB = expanded ? 14 : 6;
    const plotH = Math.max(8, h - padT - padB);

    // Determine Y scale dynamically from visible data + threshold awareness
    const isSum = metric.agg === 'sum' && serverIdx < 0;
    const warnThr = serverIdx >= 0 ? metric.warn : store.getThreshold(mIdx, regionIdx, 'warn');
    const critThr = serverIdx >= 0 ? metric.crit : store.getThreshold(mIdx, regionIdx, 'crit');

    const i0 = Math.max(0, Math.floor(v0));
    const i1 = Math.min(store.tLen, Math.ceil(v1) + 1);
    const useServer = serverIdx >= 0;

    // Pick MIP level based on pixels per sample
    const pxPerMin = w / span;
    let pyr = null;
    if (!useServer) {
      const pyrSet = regionIdx < 0 ? store.globalPyr[mIdx] : store.regionPyr[regionIdx][mIdx];
      if (pxPerMin < 0.08) pyr = pyrSet[3];
      else if (pxPerMin < 0.28) pyr = pyrSet[2];
      else if (pxPerMin < 0.72) pyr = pyrSet[1];
      else pyr = pyrSet[0];
    }

    let yMin = Infinity;
    let yMax = -Infinity;
    if (useServer) {
      const arr = store.raw[mIdx];
      const base = serverIdx * store.T_CAP;
      for (let t = i0; t < i1; t++) {
        const v = arr[base + t];
        if (!Number.isFinite(v)) continue;
        if (v < yMin) yMin = v;
        if (v > yMax) yMax = v;
      }
    } else {
      const f = pyr.factor;
      const b0 = Math.max(0, Math.floor(i0 / f));
      const b1 = Math.min(pyr.len, Math.ceil(i1 / f));
      for (let b = b0; b < b1; b++) {
        if (pyr.valid[b] === 0) continue;
        const avg = isSum ? pyr.sum[b] / Math.max(1, Math.min(f, store.tLen - b * f)) : pyr.sum[b] / pyr.valid[b];
        if (avg < yMin) yMin = avg;
        if (avg > yMax) yMax = avg;
      }
      // Include per-region peak when viewing all regions on non-sum health metrics so single-region outages never hide!
      if (!isSum && regionIdx < 0 && mIdx !== 6) {
        for (let r = 0; r < store.REGIONS.length; r++) {
          const rp = store.regionPyr[r][mIdx][0];
          for (let t = i0; t < i1; t++) {
            if (rp.valid[t] === 0) continue;
            const rv = rp.sum[t] / rp.valid[t];
            if (rv > yMax) yMax = rv;
          }
        }
      }
    }

    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      yMin = 0;
      yMax = warnThr * 1.2;
    }

    // Keep baseline anchored honestly & show threshold when close
    if (metric.id === 'db_conn_util' || metric.id === 'cpu_util' || metric.id === 'mem_util') {
      yMin = 0;
      yMax = Math.max(100, yMax);
    } else {
      const pad = Math.max((yMax - yMin) * 0.22, warnThr * 0.14, 0.05);
      yMin = Math.max(0, yMin - pad * 0.55);
      yMax = yMax + pad;
      if (yMax < warnThr * 1.12 && (yMax > warnThr * 0.45 || mIdx === 6)) {
        yMax = warnThr * 1.15;
      }
    }
    if (yMax <= yMin + 1e-6) yMax = yMin + 1;

    const yOf = (v) => padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;

    // 1. Vertical time gridlines
    const step = pickTickStep(span, w);
    const firstTick = Math.ceil(v0 / step) * step;
    ctx.strokeStyle = pal.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let t = firstTick; t <= v1; t += step) {
      const x = Math.round(xOf(t)) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    ctx.stroke();

    // 2. Vertical deploy/event/batch guide lines across ALL lanes
    for (const mk of store.MARKERS) {
      if (mk.t < v0 || mk.t > v1) continue;
      const mx = Math.round(xOf(mk.t)) + 0.5;
      ctx.strokeStyle = mk.kind === 'deploy' ? pal.deploy : mk.kind === 'event' ? pal.event : pal.batch;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.setLineDash(mk.kind === 'event' ? [4, 3] : mk.kind === 'batch' ? [2, 3] : []);
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // 3. Warn & Crit horizontal threshold guides
    if (critThr > yMin && critThr < yMax) {
      const cy = Math.round(yOf(critThr)) + 0.5;
      ctx.strokeStyle = pal.chartThreshold;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (warnThr > yMin && warnThr < yMax && expanded) {
      const wy = Math.round(yOf(warnThr)) + 0.5;
      ctx.strokeStyle = pal.warn;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(0, wy);
      ctx.lineTo(w, wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // 4. Collect sampled series & identify NaN gap spans + delayed spans
    const ptsT = [];
    const ptsV = [];
    const ptsDelay = [];
    const gapSpans = [];
    const delaySpans = [];
    let gapOpen = null;
    let delayOpen = null;

    if (useServer) {
      const arr = store.raw[mIdx];
      const base = serverIdx * store.T_CAP;
      const sr = store.servers[serverIdx].regionIdx;
      for (let t = i0; t < i1; t++) {
        const v = arr[base + t];
        const del = store.isDelayed[sr][mIdx][t] === 1 || (state.simulatedFreshness === 'delayed' && t >= store.tLen - 5);
        if (!Number.isFinite(v)) {
          if (gapOpen === null) gapOpen = t;
          ptsT.push(t); ptsV.push(NaN); ptsDelay.push(false);
        } else {
          if (gapOpen !== null) { gapSpans.push([gapOpen, t]); gapOpen = null; }
          ptsT.push(t); ptsV.push(v); ptsDelay.push(del);
          if (del && delayOpen === null) delayOpen = t;
          if (!del && delayOpen !== null) { delaySpans.push([delayOpen, t]); delayOpen = null; }
        }
      }
      if (gapOpen !== null) gapSpans.push([gapOpen, i1]);
      if (delayOpen !== null) delaySpans.push([delayOpen, i1]);
    } else {
      const f = pyr.factor;
      const b0 = Math.max(0, Math.floor(i0 / f));
      const b1 = Math.min(pyr.len, Math.ceil(i1 / f));
      for (let b = b0; b < b1; b++) {
        const tMid = b * f + (f > 1 ? f * 0.5 : 0);
        if (b * f >= store.tLen) break;
        if (pyr.valid[b] === 0) {
          if (gapOpen === null) gapOpen = b * f;
          ptsT.push(tMid); ptsV.push(NaN); ptsDelay.push(false);
        } else {
          if (gapOpen !== null) { gapSpans.push([gapOpen, b * f]); gapOpen = null; }
          const v = isSum
            ? pyr.sum[b] / Math.max(1, Math.min(f, store.tLen - b * f))
            : pyr.sum[b] / pyr.valid[b];
          const tCheck = Math.min(store.tLen - 1, Math.floor(tMid));
          const del = (regionIdx >= 0 && store.isDelayed[regionIdx][mIdx][tCheck] === 1)
            || (regionIdx < 0 && mIdx === 9 && tCheck >= 1436 && tCheck < 1440)
            || (state.simulatedFreshness === 'delayed' && tCheck >= store.tLen - 5);
          ptsT.push(tMid); ptsV.push(v); ptsDelay.push(del);
          if (del && delayOpen === null) delayOpen = b * f;
          if (!del && delayOpen !== null) { delaySpans.push([delayOpen, b * f]); delayOpen = null; }
        }
      }
      if (gapOpen !== null) gapSpans.push([gapOpen, Math.min(store.tLen, b1 * f)]);
      if (delayOpen !== null) delaySpans.push([delayOpen, Math.min(store.tLen, b1 * f)]);
    }

    // Also render simulated live-offline void band on right edge
    if (state.simulatedFreshness === 'offline' && v1 >= store.tLen - 8) {
      const gx0 = Math.max(0, xOf(store.tLen - 6));
      const gx1 = Math.min(w, xOf(v1));
      if (gx1 > gx0) {
        ctx.fillStyle = gPat;
        ctx.fillRect(gx0, 0, gx1 - gx0, h);
        ctx.strokeStyle = pal.crit;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(gx0, 0); ctx.lineTo(gx0, h);
        ctx.stroke();
        ctx.setLineDash([]);
        if (gx1 - gx0 > 64) {
          ctx.fillStyle = pal.bgPanel;
          ctx.fillRect(gx0 + 5, h * 0.5 - 8, 78, 16);
          ctx.fillStyle = pal.gapText;
          ctx.font = '700 9.5px "SF Mono", ui-monospace, monospace';
          ctx.textBaseline = 'middle';
          ctx.fillText('⊘ 수신 끊김', gx0 + 9, h * 0.5);
        }
      }
    }

    // 5. Render NaN gap spans with diagonal hatch (NEVER flatline/zero!)
    for (const [gt0, gt1] of gapSpans) {
      const gx0 = Math.max(0, xOf(gt0));
      const gx1 = Math.min(w, xOf(gt1));
      const gw = Math.max(3, gx1 - gx0);
      ctx.fillStyle = gPat;
      ctx.fillRect(gx0, 0, gw, h);
      ctx.strokeStyle = pal.gapStripe;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(gx0 + 0.5, 0); ctx.lineTo(gx0 + 0.5, h);
      ctx.moveTo(gx0 + gw - 0.5, 0); ctx.lineTo(gx0 + gw - 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);
      if (gw >= 54) {
        const lbl = `⊘ 끊김 ${Math.round(gt1 - gt0)}m`;
        ctx.font = '700 9.5px "SF Mono", ui-monospace, monospace';
        const lw = ctx.measureText(lbl).width + 8;
        ctx.fillStyle = pal.bgPanel;
        ctx.fillRect(gx0 + (gw - lw) * 0.5, h * 0.5 - 8, lw, 16);
        ctx.strokeStyle = pal.gapStripe;
        ctx.strokeRect(gx0 + (gw - lw) * 0.5, h * 0.5 - 8, lw, 16);
        ctx.fillStyle = pal.gapText;
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, gx0 + (gw - lw) * 0.5 + 4, h * 0.5);
      }
    }

    // 5b. Partial-region gap hatch overlay in global view (e.g. eu-cent 18m collector outage!)
    if (!useServer && regionIdx < 0) {
      for (const g of store.DATA_GAPS) {
        if (!g.metrics.includes(mIdx)) continue;
        if (g.t1 < v0 || g.t0 > v1) continue;
        const gx0 = Math.max(0, xOf(g.t0));
        const gx1 = Math.min(w, xOf(g.t1));
        const gw = Math.max(6, gx1 - gx0);
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = gPat;
        ctx.fillRect(gx0, 0, gw, h);
        ctx.restore();
        ctx.strokeStyle = pal.gapStripe;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(gx0 + 0.5, 0); ctx.lineTo(gx0 + 0.5, h);
        ctx.moveTo(gx0 + gw - 0.5, 0); ctx.lineTo(gx0 + gw - 0.5, h);
        ctx.stroke();
        ctx.setLineDash([]);
        if (v1 - v0 > 40) {
          const lbl = `⊘ ${store.REGIONS[g.regionIdx].short} ${g.t1 - g.t0}m`;
          ctx.font = '700 9px "SF Mono", ui-monospace, monospace';
          const lw = ctx.measureText(lbl).width + 6;
          const lx = Math.min(w - lw - 4, Math.max(2, gx0 + (gw - lw) * 0.5));
          ctx.fillStyle = pal.bgPanel;
          ctx.fillRect(lx, h * 0.5 - 7, lw, 14);
          ctx.strokeStyle = pal.gapStripe;
          ctx.strokeRect(lx, h * 0.5 - 7, lw, 14);
          ctx.fillStyle = pal.gapText;
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, lx + 3, h * 0.5);
        }
      }
    }

    // 6. Render delayed-data tint backing
    for (const [dt0, dt1] of delaySpans) {
      const dx0 = Math.max(0, xOf(dt0));
      const dx1 = Math.min(w, xOf(dt1));
      const dw = Math.max(4, dx1 - dx0);
      ctx.fillStyle = dPat;
      ctx.fillRect(dx0, 0, dw, h);
      ctx.strokeStyle = pal.delay;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(dx0 + 0.5, 0); ctx.lineTo(dx0 + 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 7. Subtle area fill + crisp base series line (broken cleanly at NaN)
    const n = ptsT.length;
    if (n > 0) {
      // Area fill under non-gap segments
      ctx.fillStyle = pal.chartBaseFill;
      ctx.beginPath();
      let started = false;
      let startX = 0;
      let lastX = 0;
      for (let i = 0; i < n; i++) {
        const v = ptsV[i];
        if (!Number.isFinite(v)) {
          if (started) {
            ctx.lineTo(lastX, h - padB);
            ctx.lineTo(startX, h - padB);
            ctx.closePath();
            started = false;
          }
          continue;
        }
        const x = xOf(ptsT[i]);
        const y = yOf(v);
        if (!started) {
          ctx.moveTo(x, h - padB);
          ctx.lineTo(x, y);
          startX = x;
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
        lastX = x;
      }
      if (started) {
        ctx.lineTo(lastX, h - padB);
        ctx.lineTo(startX, h - padB);
        ctx.closePath();
      }
      ctx.fill();

      // Base line
      ctx.strokeStyle = pal.chartBase;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      started = false;
      for (let i = 0; i < n; i++) {
        const v = ptsV[i];
        if (!Number.isFinite(v) || ptsDelay[i]) {
          started = false;
          continue;
        }
        const x = xOf(ptsT[i]);
        const y = yOf(v);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Delayed tail dashed amber line
      ctx.strokeStyle = pal.delay;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      started = false;
      for (let i = 0; i < n; i++) {
        const v = ptsV[i];
        if (!Number.isFinite(v) || !ptsDelay[i]) {
          started = false;
          continue;
        }
        if (i > 0 && !ptsDelay[i - 1] && Number.isFinite(ptsV[i - 1])) {
          ctx.moveTo(xOf(ptsT[i - 1]), yOf(ptsV[i - 1]));
          started = true;
        }
        const x = xOf(ptsT[i]);
        const y = yOf(v);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Severity highlight overlay: WARN dashed amber segment
      ctx.strokeStyle = pal.warn;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      started = false;
      for (let i = 0; i < n; i++) {
        const v = ptsV[i];
        if (!Number.isFinite(v) || v < warnThr || v >= critThr) {
          started = false;
          continue;
        }
        const x = xOf(ptsT[i]);
        const y = yOf(v);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Severity highlight overlay: CRIT heavy solid crimson/magenta segment
      ctx.strokeStyle = pal.crit;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      started = false;
      for (let i = 0; i < n; i++) {
        const v = ptsV[i];
        if (!Number.isFinite(v) || v < critThr) {
          started = false;
          continue;
        }
        const x = xOf(ptsT[i]);
        const y = yOf(v);
        if (!started) {
          if (i > 0 && Number.isFinite(ptsV[i - 1])) {
            ctx.moveTo(xOf(ptsT[i - 1]), yOf(ptsV[i - 1]));
            ctx.lineTo(x, y);
          } else {
            ctx.moveTo(x, y);
          }
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // If viewing all regions on non-sum health metrics, overlay worst-region line when a region deviates into warn/crit
      if (!useServer && regionIdx < 0 && !isSum && mIdx !== 6) {
        const regMaxT = [];
        const regMaxV = [];
        let hasExcursion = false;
        const stepM = Math.max(1, Math.ceil((i1 - i0) / Math.max(120, Math.floor(w * 0.6))));
        for (let t = i0; t < i1; t += stepM) {
          let rMax = -Infinity;
          for (let r = 0; r < store.REGIONS.length; r++) {
            const rp = store.regionPyr[r][mIdx][0];
            if (rp.valid[t] === 0) continue;
            const rv = rp.sum[t] / rp.valid[t];
            if (rv > rMax) rMax = rv;
          }
          regMaxT.push(t);
          regMaxV.push(Number.isFinite(rMax) ? rMax : NaN);
          if (rMax >= warnThr) hasExcursion = true;
        }
        if (hasExcursion) {
          ctx.save();
          ctx.strokeStyle = pal.crit;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 2.5]);
          ctx.beginPath();
          let s2 = false;
          for (let i = 0; i < regMaxT.length; i++) {
            const rv = regMaxV[i];
            if (!Number.isFinite(rv) || rv < warnThr * 0.85) { s2 = false; continue; }
            const x = xOf(regMaxT[i]);
            const y = yOf(rv);
            if (!s2) { ctx.moveTo(x, y); s2 = true; } else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          // Compact peak tag
          const lastPeak = regMaxV[regMaxV.length - 1];
          if (Number.isFinite(lastPeak) && lastPeak >= warnThr && !state.simulatedFreshness) {
            const pl = `최대리전 ${store.formatMetricValue(metric, lastPeak)}`;
            ctx.font = '700 9px "SF Mono", ui-monospace, monospace';
            const pw = ctx.measureText(pl).width + 6;
            const px = w - pw - 6;
            const py = Math.max(2, Math.min(h - 14, yOf(lastPeak) - 13));
            ctx.fillStyle = pal.bgPanel;
            ctx.fillRect(px, py, pw, 12);
            ctx.fillStyle = lastPeak >= critThr ? pal.crit : pal.warn;
            ctx.textBaseline = 'middle';
            ctx.fillText(pl, px + 3, py + 6);
          }
          ctx.restore();
        }
      }

      // If live edge visible, draw crisp beacon dot on latest valid sample
      if (v1 >= store.tLen - 2 && !state.simulatedFreshness) {
        for (let i = n - 1; i >= 0; i--) {
          if (Number.isFinite(ptsV[i])) {
            const lx = xOf(ptsT[i]);
            const ly = yOf(ptsV[i]);
            ctx.fillStyle = ptsV[i] >= critThr ? pal.crit : ptsV[i] >= warnThr ? pal.warn : pal.chartBase;
            ctx.beginPath();
            ctx.arc(lx, ly, 3, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
        }
      }
    }

    // 8. Expanded lane extra context: GPU cohort preview on client_crash_rate
    if (expanded && mIdx === 6) {
      const hotCurve = store.curves.gpuCrash[5]; // RX 7600
      ctx.strokeStyle = pal.event;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      for (let t = i0; t < i1; t++) {
        const v = hotCurve[t];
        const x = xOf(t);
        const y = padT + (1 - Math.min(1, v / 9)) * plotH;
        if (t === i0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const expLbl = '점선: 최상위 GPU 코호트 스케일(0~9%)';
      ctx.font = '700 9.5px "SF Mono", ui-monospace, monospace';
      const elw = ctx.measureText(expLbl).width + 8;
      ctx.fillStyle = pal.bgPanel;
      ctx.fillRect(54, 3, elw, 14);
      ctx.strokeStyle = pal.event;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(54, 3, elw, 14);
      ctx.fillStyle = pal.event;
      ctx.textBaseline = 'middle';
      ctx.fillText(expLbl, 58, 10);
    }

    // 9. Compact Y-axis range labels (left edge)
    ctx.font = '600 9.5px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = pal.textMuted;
    ctx.textBaseline = 'top';
    ctx.fillText(store.formatMetricValue(metric, yMax), 4, 2);
    ctx.textBaseline = 'bottom';
    ctx.fillText(store.formatMetricValue(metric, yMin), 4, h - 1);

    // 10. Delayed tag if any delayed span visible (hide when full-offline banner covers edge)
    if (delaySpans.length > 0 && state.simulatedFreshness !== 'offline') {
      ctx.font = '700 9.5px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = pal.delay;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'right';
      ctx.fillText('◷ 지연 수신', w - 6, 3);
      ctx.textAlign = 'left';
    }
  }

  // Ultra-fast overlay redraw (< 0.25ms): brush selection + crosshair
  function drawLaneOverlay(canvas, store, mIdx, state, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const { v0, v1, b0, b1, hoverT, regionIdx, serverIdx } = state;
    const span = Math.max(1, v1 - v0);
    const xOf = (t) => ((t - v0) / span) * w;

    if (b0 !== null && b1 !== null) {
      const x0 = Math.max(0, xOf(Math.min(b0, b1)));
      const x1 = Math.min(w, xOf(Math.max(b0, b1)));
      ctx.fillStyle = pal.brushFill;
      ctx.fillRect(x0, 0, Math.max(1, x1 - x0), h);
      ctx.strokeStyle = pal.brushEdge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0 + 0.5, 0); ctx.lineTo(x0 + 0.5, h);
      ctx.moveTo(x1 - 0.5, 0); ctx.lineTo(x1 - 0.5, h);
      ctx.stroke();
    }

    if (hoverT !== null && hoverT >= v0 && hoverT <= v1) {
      const hx = Math.round(xOf(hoverT)) + 0.5;
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, 0); ctx.lineTo(hx, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Show gap warning dot or active ring on hover line
      const ti = Math.max(0, Math.min(store.tLen - 1, Math.round(hoverT)));
      let v;
      if (serverIdx >= 0) {
        v = store.raw[mIdx][serverIdx * store.T_CAP + ti];
      } else {
        const pyr0 = regionIdx < 0 ? store.globalPyr[mIdx][0] : store.regionPyr[regionIdx][mIdx][0];
        v = pyr0.valid[ti] === 0 ? NaN : (store.METRICS[mIdx].agg === 'sum' ? pyr0.sum[ti] : pyr0.sum[ti] / pyr0.valid[ti]);
      }
      ctx.fillStyle = Number.isFinite(v) ? pal.accent : pal.gapStripe;
      ctx.beginPath();
      ctx.arc(hx, h * 0.5, Number.isFinite(v) ? 2.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw 24h Minimap Scrubber with envelope, incident bands, gaps, pins & viewport frame
  function drawMinimap(canvas, store, state, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const { gapPattern: gPat } = ensurePatterns(ctx, pal);

    const maxT = Math.max(store.tLen, 1440);
    const xOf = (t) => (t / maxT) * w;

    // 1. Data gap bands across 24h
    for (const g of store.DATA_GAPS) {
      const gx0 = xOf(g.t0);
      const gw = Math.max(4, xOf(g.t1) - gx0);
      ctx.fillStyle = gPat;
      ctx.fillRect(gx0, 0, gw, h);
    }

    // 2. Incident highlight bands
    for (const inc of store.incidents) {
      const ix0 = xOf(inc.tBrush0);
      const iw = Math.max(6, xOf(inc.tBrush1) - ix0);
      ctx.fillStyle = inc.level === 'crit' ? pal.crit : inc.level === 'div' ? pal.event : pal.warn;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(ix0, 0, iw, h);
      ctx.globalAlpha = 1;
      ctx.fillRect(ix0, h - 4, iw, 4);
    }

    // 3. Global CCU silhouette (MIP level 1: 4m buckets)
    const ccuPyr = store.globalPyr[0][1];
    ctx.fillStyle = pal.chartBaseFill;
    ctx.strokeStyle = pal.chartBase;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, h - 5);
    const maxCcu = 220000;
    for (let b = 0; b < ccuPyr.len; b++) {
      const t = b * ccuPyr.factor;
      if (t >= store.tLen) break;
      if (ccuPyr.valid[b] === 0) continue;
      const val = ccuPyr.sum[b] / Math.max(1, Math.min(ccuPyr.factor, store.tLen - t));
      const x = xOf(t);
      const y = h - 6 - (Math.min(maxCcu, val) / maxCcu) * (h - 18);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(xOf(store.tLen - 1), h - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4. db_conn_util AP-NE peak overlay (makes Incident 1 pop right on minimap!)
    const dbPyr = store.regionPyr[0][1][1];
    ctx.strokeStyle = pal.crit;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let started = false;
    for (let b = 0; b < dbPyr.len; b++) {
      const t = b * dbPyr.factor;
      if (t >= store.tLen || dbPyr.valid[b] === 0) { started = false; continue; }
      const val = dbPyr.sum[b] / dbPyr.valid[b];
      if (val < 78) { started = false; continue; }
      const x = xOf(t);
      const y = h - 6 - ((val - 50) / 55) * (h - 16);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 5. Markers ticks
    for (const mk of store.MARKERS) {
      const x = xOf(mk.t);
      ctx.strokeStyle = mk.kind === 'deploy' ? pal.deploy : mk.kind === 'event' ? pal.event : pal.batch;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x, 9);
      ctx.stroke();
    }

    // 6. Time labels
    ctx.font = '9.5px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = pal.textMuted;
    ctx.textBaseline = 'top';
    for (let t = 0; t < maxT; t += 240) {
      const x = xOf(t);
      ctx.fillText(store.formatTime(t), x + 3, 2);
    }

    // 7. Brushed selection
    if (state.b0 !== null && state.b1 !== null) {
      const bx0 = xOf(Math.min(state.b0, state.b1));
      const bx1 = xOf(Math.max(state.b0, state.b1));
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(bx0, 0, Math.max(2, bx1 - bx0), h);
      ctx.globalAlpha = 1;
    }

    // 8. Active viewport window & shade outside
    const vx0 = Math.max(0, xOf(state.v0));
    const vx1 = Math.min(w, xOf(state.v1));
    ctx.fillStyle = pal.isLight ? 'rgba(23,28,34,0.12)' : 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, 0, vx0, h);
    ctx.fillRect(vx1, 0, Math.max(0, w - vx1), h);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(vx0 + 1, 1, Math.max(6, vx1 - vx0 - 2), h - 2);
    // Resize grips
    ctx.fillStyle = pal.accent;
    ctx.fillRect(vx0, h * 0.3, 4, h * 0.4);
    ctx.fillRect(Math.max(vx0 + 2, vx1 - 4), h * 0.3, 4, h * 0.4);
  }

  // Draw 400-Server × Time High-Density Raster Matrix using ImageData
  function drawMatrixRaster(canvas, store, mIdx, roleFilter, state, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    const padL = 66;
    const padB = 22;
    const padT = 8;
    const plotW = Math.max(20, Math.floor(w - padL - 6));
    const plotH = Math.max(40, Math.floor(h - padT - padB));

    const servers = roleFilter === 'all'
      ? store.servers
      : store.servers.filter((s) => s.role === roleFilter);
    const numRows = servers.length;
    const { v0, v1 } = state;
    const span = Math.max(1, v1 - v0);

    // Offscreen raster at native server count × pixel columns (capped for super fast blitting)
    const imgW = Math.min(plotW, 480);
    const imgH = numRows;
    const off = document.createElement('canvas');
    off.width = imgW;
    off.height = imgH;
    const octx = off.getContext('2d');
    const img = octx.createImageData(imgW, imgH);
    const data = img.data;

    const okRgb = hexToRgb(pal.ok);
    const baseRgb = hexToRgb(pal.isLight ? '#E2E9E6' : '#16242A');
    const warnRgb = hexToRgb(pal.warn);
    const critRgb = hexToRgb(pal.crit);
    const gapBgRgb = hexToRgb(pal.gapBg);
    const gapStRgb = hexToRgb(pal.gapStripe);

    const metric = store.METRICS[mIdx];
    const arr = store.raw[mIdx];
    const warn = metric.warn;
    const crit = metric.crit;
    const low = metric.min;

    for (let r = 0; r < numRows; r++) {
      const sBase = servers[r].idx * store.T_CAP;
      for (let x = 0; x < imgW; x++) {
        const t = Math.min(store.tLen - 1, Math.max(0, Math.floor(v0 + (x / imgW) * span)));
        const v = arr[sBase + t];
        const pi = (r * imgW + x) * 4;
        if (!Number.isFinite(v)) {
          const stripe = ((x + r) & 3) < 2;
          const c = stripe ? gapStRgb : gapBgRgb;
          data[pi] = c[0]; data[pi + 1] = c[1]; data[pi + 2] = c[2]; data[pi + 3] = 255;
        } else if (v >= crit) {
          data[pi] = critRgb[0]; data[pi + 1] = critRgb[1]; data[pi + 2] = critRgb[2]; data[pi + 3] = 255;
        } else if (v >= warn) {
          const f = Math.min(1, (v - warn) / Math.max(0.01, crit - warn));
          data[pi] = warnRgb[0] + (critRgb[0] - warnRgb[0]) * f * 0.45;
          data[pi + 1] = warnRgb[1] + (critRgb[1] - warnRgb[1]) * f * 0.45;
          data[pi + 2] = warnRgb[2] + (critRgb[2] - warnRgb[2]) * f * 0.45;
          data[pi + 3] = 255;
        } else {
          const f = Math.min(1, Math.max(0, (v - low) / Math.max(0.01, warn - low)));
          data[pi] = baseRgb[0] + (okRgb[0] - baseRgb[0]) * f;
          data[pi + 1] = baseRgb[1] + (okRgb[1] - baseRgb[1]) * f;
          data[pi + 2] = baseRgb[2] + (okRgb[2] - baseRgb[2]) * f;
          data[pi + 3] = 255;
        }
      }
    }
    octx.putImageData(img, 0, 0);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, padL, padT, plotW, plotH);
    ctx.imageSmoothingEnabled = true;

    // Region divider bands & labels
    ctx.font = '700 10.5px "SF Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    const perReg = numRows / 5;
    for (let r = 0; r < 5; r++) {
      const yTop = padT + (r / 5) * plotH;
      const yMid = yTop + (perReg / numRows) * plotH * 0.5;
      ctx.fillStyle = pal.textSecondary;
      ctx.fillText(store.REGIONS[r].short, 8, yMid - 5);
      ctx.fillStyle = pal.textMuted;
      ctx.font = '9px "SF Mono", ui-monospace, monospace';
      ctx.fillText(`${perReg}대`, 8, yMid + 7);
      ctx.font = '700 10.5px "SF Mono", ui-monospace, monospace';
      if (r > 0) {
        ctx.strokeStyle = pal.borderStrong;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(yTop) + 0.5);
        ctx.lineTo(padL + plotW, Math.round(yTop) + 0.5);
        ctx.stroke();
      }
    }

    // Time axis
    const step = pickTickStep(span, plotW);
    const first = Math.ceil(v0 / step) * step;
    ctx.font = '10px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = pal.textMuted;
    ctx.textBaseline = 'top';
    for (let t = first; t <= v1; t += step) {
      const x = padL + ((t - v0) / span) * plotW;
      ctx.fillText(store.formatTime(t), x - 14, padT + plotH + 5);
    }

    // Marker overlay lines
    for (const mk of store.MARKERS) {
      if (mk.t < v0 || mk.t > v1) continue;
      const mx = padL + ((mk.t - v0) / span) * plotW;
      ctx.strokeStyle = mk.kind === 'deploy' ? pal.deploy : mk.kind === 'event' ? pal.event : pal.batch;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx, padT); ctx.lineTo(mx, padT + plotH);
      ctx.stroke();
    }

    return { servers, padL, padT, plotW, plotH };
  }

  // Draw GPU Cohort Multi-line Chart (Incident 2 visual revelation!)
  function drawGpuCohortChart(canvas, store, state, pal) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    const padL = 42, padR = 14, padT = 18, padB = 26;
    const plotW = Math.max(20, w - padL - padR);
    const plotH = Math.max(20, h - padT - padB);
    const { v0, v1, selectedGpu } = state;
    const span = Math.max(1, v1 - v0);
    const i0 = Math.max(0, Math.floor(v0));
    const i1 = Math.min(store.tLen, Math.ceil(v1));
    const xOf = (t) => padL + ((t - v0) / span) * plotW;

    // Max Y across cohorts in view
    let maxY = 1.8;
    for (let g = 0; g < store.GPU_COHORTS.length; g++) {
      const c = store.curves.gpuCrash[g];
      for (let t = i0; t < i1; t++) if (c[t] > maxY) maxY = c[t];
    }
    maxY = Math.ceil(maxY * 1.15);
    const yOf = (v) => padT + (1 - Math.min(1, v / maxY)) * plotH;

    // Grid
    ctx.font = '10px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = pal.textMuted;
    ctx.textBaseline = 'middle';
    const yTicks = 4;
    for (let i = 0; i <= yTicks; i++) {
      const val = (maxY / yTicks) * i;
      const y = yOf(val);
      ctx.strokeStyle = pal.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y); ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(`${val.toFixed(1)}%`, 4, y);
    }

    // X ticks
    const step = pickTickStep(span, plotW);
    const first = Math.ceil(v0 / step) * step;
    ctx.textBaseline = 'top';
    for (let t = first; t <= v1; t += step) {
      ctx.fillText(store.formatTime(t), xOf(t) - 14, h - 18);
    }

    // Rollout area shading for client v1.42.1 (bottom band)
    ctx.fillStyle = pal.isLight ? 'rgba(3,105,161,0.10)' : 'rgba(56,189,248,0.10)';
    ctx.beginPath();
    ctx.moveTo(xOf(i0), padT + plotH);
    for (let t = i0; t < i1; t++) {
      const share = store.curves.clientV1421Share[t];
      ctx.lineTo(xOf(t), padT + plotH - share * 28);
    }
    ctx.lineTo(xOf(i1 - 1), padT + plotH);
    ctx.closePath();
    ctx.fill();

    // Deploy marker pin (v1.42.1)
    if (950 >= v0 && 950 <= v1) {
      const mx = xOf(950);
      ctx.strokeStyle = pal.deploy;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, padT); ctx.lineTo(mx, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pal.deploy;
      ctx.font = '700 10px "SF Mono", ui-monospace, monospace';
      ctx.fillText('▼ client v1.42.1 배포', mx + 4, padT - 12);
    }

    // Distinct CVD-safe palette for 6 GPU cohorts
    const colors = pal.isLight
      ? ['#64748B', '#475569', '#0369A1', '#1E6F64', '#6D28D9', '#C11E1E']
      : ['#7C8FA6', '#64748B', '#38BDF8', '#3EB49B', '#B088F9', '#F15454'];
    const dashes = [[], [3, 3], [6, 3], [2, 2], [5, 2, 1, 2], []];

    for (let g = 0; g < store.GPU_COHORTS.length; g++) {
      const coh = store.GPU_COHORTS[g];
      const curve = store.curves.gpuCrash[g];
      const isHot = coh.hot;
      const isSel = selectedGpu === coh.id;
      ctx.strokeStyle = isSel ? pal.accent : (pal.isCB && isHot ? pal.crit : colors[g]);
      ctx.lineWidth = isHot || isSel ? 2.6 : 1.3;
      ctx.globalAlpha = selectedGpu && !isSel && !isHot ? 0.35 : (isHot || isSel ? 1 : 0.78);
      ctx.setLineDash(isHot ? [] : dashes[g]);
      ctx.beginPath();
      for (let t = i0; t < i1; t++) {
        const x = xOf(t);
        const y = yOf(curve[t]);
        if (t === i0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      if (isHot || isSel) {
        const lastT = i1 - 1;
        ctx.fillStyle = isSel ? pal.accent : pal.crit;
        ctx.font = '700 10.5px "SF Mono", ui-monospace, monospace';
        const tx = Math.min(w - padR - 86, xOf(lastT) - 76);
        ctx.fillText(`◆ ${coh.name}`, tx, Math.max(padT + 4, yOf(curve[lastT]) - 14));
      }
    }

    // Overall blended average line (thick dotted contrast to show it barely moves!)
    const globalCrash = store.getMetricSeries(6, -1, i0, i1);
    ctx.strokeStyle = pal.textPrimary;
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    for (let i = 0; i < globalCrash.length; i++) {
      if (!Number.isFinite(globalCrash[i])) continue;
      const x = xOf(i0 + i);
      const y = yOf(globalCrash[i]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const avgLbl = '··· 전체 평균 (거의 변화 없음)';
    ctx.font = '600 9.5px "SF Mono", ui-monospace, monospace';
    const aw = ctx.measureText(avgLbl).width + 8;
    const ay = Math.max(padT + 2, yOf(globalCrash[globalCrash.length - 1] || 0.6) - 24);
    ctx.fillStyle = pal.bgPanel;
    ctx.fillRect(padL + 8, ay, aw, 15);
    ctx.strokeStyle = pal.borderStrong;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(padL + 8, ay, aw, 15);
    ctx.fillStyle = pal.textPrimary;
    ctx.textBaseline = 'middle';
    ctx.fillText(avgLbl, padL + 12, ay + 7.5);
  }

  global.LiveOpsCharts = {
    readPalette,
    drawRegionMiniCanvas,
    drawPinTrack,
    drawLaneBase,
    drawLaneOverlay,
    drawMinimap,
    drawMatrixRaster,
    drawGpuCohortChart,
  };
})(window);
