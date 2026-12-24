// High-DPI 60fps Canvas renderers for the 5-Region x 80-Server (400 servers) Fleet Map
// and the Client Cohort Skew mini sparkbar (3-second triage overview strip)
(function (global) {
  'use strict';

  const LiveOps = (global.LiveOps = global.LiveOps || {});
  const CFG = LiveOps.CONFIG;

  function getThemePalette(theme, cbBoost) {
    if (theme === 'light') {
      return {
        bg: '#FFFFFF',
        cellOk: '#DCE8E6',
        cellOkStroke: '#B7D3CE',
        cellWarn: '#D97706',
        cellWarnMark: '#FEF3C7',
        cellCrit: '#BE123C',
        cellCritMark: '#FFFFFF',
        cellStaleBg: '#EDE9FE',
        cellStaleStroke: '#6D28D9',
        selectedStroke: '#0F172A',
        hoverStroke: '#1D4ED8',
        tierDivider: '#CBD5E1',
        barOk: '#0F766E',
        barWarn: '#D97706',
        barCrit: '#BE123C',
        barBg: '#E2E8F0',
        baseLine: '#64748B',
        cbBoost,
      };
    }
    return {
      bg: '#121923',
      cellOk: '#1B2D36',
      cellOkStroke: '#24414E',
      cellWarn: '#F59E0B',
      cellWarnMark: '#111827',
      cellCrit: '#F43F5E',
      cellCritMark: '#FFFFFF',
      cellStaleBg: '#271E3E',
      cellStaleStroke: '#A78BFA',
      selectedStroke: '#F8FAFC',
      hoverStroke: '#38BDF8',
      tierDivider: '#263547',
      barOk: '#14B8A6',
      barWarn: '#F59E0B',
      barCrit: '#F43F5E',
      barBg: '#1E293B',
      baseLine: '#64748B',
      cbBoost,
    };
  }

  // Draw one region's 80 servers (16 cols x 5 rows) with colorblind-safe redundant glyphs
  function drawRegionMatrix(canvas, regionIndex, state) {
    if (!canvas) return { crit: 0, warn: 0, stale: 0, ok: 0 };
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.floor(rect.width));
    const cssH = Math.max(46, Math.floor(rect.height));

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const pal = getThemePalette(state.theme, state.patternBoost);
    ctx.clearRect(0, 0, cssW, cssH);

    const cols = 16;
    const rows = 5;
    const padX = 2;
    const padY = 2;
    const gap = 2;
    // Slight extra gap between GAME(0..2), MATCH(3), DB/GW(4) tiers so spatial cluster pops
    const tierExtra = 2;
    const cellW = Math.floor((cssW - padX * 2 - gap * (cols - 1)) / cols);
    const cellH = Math.floor((cssH - padY * 2 - gap * (rows - 1) - tierExtra * 2) / rows);
    const actualW = cellW * cols + gap * (cols - 1);
    const offsetX = Math.floor((cssW - actualW) / 2);

    const engine = state.engine;
    const tick = state.nowTick;
    const baseSrv = regionIndex * CFG.SERVERS_PER_REGION;

    let crit = 0, warn = 0, stale = 0, ok = 0;

    for (let ls = 0; ls < CFG.SERVERS_PER_REGION; ls++) {
      const sIdx = baseSrv + ls;
      const row = Math.floor(ls / cols);
      const col = ls % cols;
      const extraY = row >= 4 ? tierExtra * 2 : row >= 3 ? tierExtra : 0;
      const x = offsetX + col * (cellW + gap);
      const y = padY + row * (cellH + gap) + extraY;

      const st = engine.getServerStatus(sIdx, tick, state.feedMode);
      if (st === 2) crit++;
      else if (st === 1) warn++;
      else if (st === -1) stale++;
      else ok++;

      if (st === 0) {
        ctx.fillStyle = pal.cellOk;
        ctx.fillRect(x, y, cellW, cellH);
        if (pal.cbBoost) {
          ctx.strokeStyle = pal.cellOkStroke;
          ctx.lineWidth = 0.75;
          ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
        }
      } else if (st === 1) {
        // WARN: Amber + internal triangle glyph for colorblind recognition
        ctx.fillStyle = pal.cellWarn;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.fillStyle = pal.cellWarnMark;
        ctx.beginPath();
        ctx.moveTo(x + cellW * 0.5, y + 1.5);
        ctx.lineTo(x + cellW - 1.5, y + cellH - 1.5);
        ctx.lineTo(x + 1.5, y + cellH - 1.5);
        ctx.closePath();
        ctx.fill();
      } else if (st === 2) {
        // CRIT: Vermilion + crisp centered diamond/cross glyph for unmistakable contrast
        ctx.fillStyle = pal.cellCrit;
        ctx.fillRect(x, y, cellW, cellH);
        const cx = x + cellW * 0.5;
        const cy = y + cellH * 0.5;
        const r = Math.max(1.8, Math.min(cellW, cellH) * 0.28);
        ctx.fillStyle = pal.cellCritMark;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        // STALE / MISSING: Hollow violet-bordered box + diagonal slash (never looks green!)
        ctx.fillStyle = pal.cellStaleBg;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeStyle = pal.cellStaleStroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
        ctx.beginPath();
        ctx.moveTo(x + 1, y + cellH - 1);
        ctx.lineTo(x + cellW - 1, y + 1);
        ctx.stroke();
      }

      // Highlight selected or hovered server
      if (sIdx === state.serverIndex) {
        ctx.strokeStyle = pal.selectedStroke;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(x - 0.5, y - 0.5, cellW + 1, cellH + 1);
      } else if (sIdx === state.hoverServerIndex) {
        ctx.strokeStyle = pal.hoverStroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 0.5, y - 0.5, cellW + 1, cellH + 1);
      }
    }

    // Subtle divider in Row 4 between DB-PX (cols 0..7) and GW (cols 8..15)
    const row4Y = padY + 4 * (cellH + gap) + tierExtra * 2;
    const midX = offsetX + 8 * (cellW + gap) - gap * 0.5;
    ctx.strokeStyle = pal.tierDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, row4Y - 1);
    ctx.lineTo(midX, row4Y + cellH + 1);
    ctx.stroke();

    ctx.restore();

    // Save geometry metadata for fast hit-testing
    canvas._gridMeta = { offsetX, padY, cellW, cellH, gap, tierExtra, cols, rows, baseSrv };
    return { crit, warn, stale, ok };
  }

  function hitTestRegionMatrix(canvas, clientX, clientY) {
    const meta = canvas && canvas._gridMeta;
    if (!meta) return -1;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;

    for (let row = 0; row < meta.rows; row++) {
      const extraY = row >= 4 ? meta.tierExtra * 2 : row >= 3 ? meta.tierExtra : 0;
      const y0 = meta.padY + row * (meta.cellH + meta.gap) + extraY;
      if (my >= y0 - 1 && my <= y0 + meta.cellH + 1) {
        const col = Math.floor((mx - meta.offsetX) / (meta.cellW + meta.gap));
        if (col >= 0 && col < meta.cols) {
          return meta.baseSrv + row * meta.cols + col;
        }
      }
    }
    return -1;
  }

  // Draw the 8-GPU Cohort Divergence sparkbar in the 3-second Overview Strip
  function drawCohortSparkbar(canvas, state) {
    if (!canvas) return null;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(90, Math.floor(rect.width));
    const cssH = Math.max(44, Math.floor(rect.height));

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const pal = getThemePalette(state.theme, state.patternBoost);
    ctx.clearRect(0, 0, cssW, cssH);

    const cm = state.engine.getCohortMatrix(Math.max(0, state.nowTick - 4), state.nowTick);
    const n = cm.rows.length;
    const gap = 4;
    const padX = 4;
    const padTop = 6;
    const padBot = 4;
    const barW = Math.max(4, Math.floor((cssW - padX * 2 - gap * (n - 1)) / n));
    const totalW = barW * n + gap * (n - 1);
    const startX = Math.floor((cssW - totalW) / 2);
    const plotH = cssH - padTop - padBot;

    // Max rate across active versions for each GPU
    const rates = cm.rows.map((r) => {
      if (cm.hasV1421 && !Number.isNaN(r.v1421)) return Math.max(r.v1420 || 0, r.v1421);
      return r.v1420 || 0;
    });
    const maxScale = Math.max(2.0, Math.max(...rates) * 1.12);

    // Baseline 0.2% reference line
    const baseY = padTop + plotH - (0.2 / maxScale) * plotH;
    ctx.strokeStyle = pal.baseLine;
    ctx.setLineDash([2, 2]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, baseY);
    ctx.lineTo(cssW - padX, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < n; i++) {
      const val = rates[i];
      const x = startX + i * (barW + gap);
      const h = Math.max(3, (val / maxScale) * plotH);
      const y = padTop + plotH - h;

      // Subtle background track
      ctx.fillStyle = pal.barBg;
      ctx.fillRect(x, padTop, barW, plotH);

      const isCrit = val >= 3.0;
      const isWarn = val >= 1.0;
      ctx.fillStyle = isCrit ? pal.barCrit : isWarn ? pal.barWarn : pal.barOk;
      ctx.fillRect(x, y, barW, h);

      // Diagonal hatch on outlier bar for colorblind visibility
      if (isCrit || isWarn) {
        ctx.strokeStyle = pal.cellCritMark;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let sy = y + 3; sy < padTop + plotH; sy += 5) {
          ctx.moveTo(x + 1, sy);
          ctx.lineTo(x + barW - 1, Math.min(padTop + plotH, sy - 3));
        }
        ctx.stroke();
      }
    }

    ctx.restore();
    return cm;
  }

  LiveOps.FleetCanvas = {
    drawRegionMatrix,
    hitTestRegionMatrix,
    drawCohortSparkbar,
  };
})(window);
