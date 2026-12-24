/* Fast Range Correlation, Lag Scan, Segment Divergence & Outlier Analytics */
(function (global) {
  'use strict';

  function pearson(a, b, offsetB) {
    const n = a.length;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, cnt = 0;
    for (let i = 0; i < n; i++) {
      const j = i + offsetB;
      if (j < 0 || j >= b.length) continue;
      const x = a[i];
      const y = b[j];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      sx += x;
      sy += y;
      sxx += x * x;
      syy += y * y;
      sxy += x * y;
      cnt++;
    }
    if (cnt < 4) return 0;
    const mx = sx / cnt;
    const my = sy / cnt;
    const vx = sxx - cnt * mx * mx;
    const vy = syy - cnt * my * my;
    if (vx <= 1e-12 || vy <= 1e-12) return 0;
    return (sxy - cnt * mx * my) / Math.sqrt(vx * vy);
  }

  function seriesStats(arr) {
    let min = Infinity, max = -Infinity, sum = 0, cnt = 0;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (!Number.isFinite(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
      sum += v;
      cnt++;
    }
    return {
      min: cnt ? min : NaN,
      max: cnt ? max : NaN,
      mean: cnt ? sum / cnt : NaN,
      cnt,
    };
  }

  // Compute correlated metrics ranked by |r| with lag scan (-8m .. +8m) relative to anchor metric
  // Note: negative lag means the candidate metric moved BEFORE anchor (선행!).
  function computeCorrelations(store, anchorIdx, regionIdx, t0, t1, serverIdx) {
    const a0 = Math.max(0, Math.floor(t0));
    const a1 = Math.min(store.tLen, Math.ceil(t1));
    if (a1 - a0 < 4) return [];

    // Include padding for cross-correlation lag search
    const PAD = 8;
    const p0 = Math.max(0, a0 - PAD);
    const p1 = Math.min(store.tLen, a1 + PAD);

    function extract(mIdx, sIdx) {
      if (serverIdx >= 0) {
        const out = new Float32Array(p1 - p0);
        const arr = store.raw[mIdx];
        const base = serverIdx * store.T_CAP;
        for (let t = p0; t < p1; t++) out[t - p0] = arr[base + t];
        return out;
      }
      return store.getMetricSeries(mIdx, regionIdx, p0, p1);
    }

    const anchorPadded = extract(anchorIdx, serverIdx);
    const sliceOffset = a0 - p0;
    const sliceLen = a1 - a0;
    const anchor = anchorPadded.subarray(sliceOffset, sliceOffset + sliceLen);

    // Baseline window (60 min right before brush, clamped)
    const b1 = Math.max(10, a0 - 5);
    const b0 = Math.max(0, b1 - 60);

    const results = [];
    for (let m = 0; m < store.METRICS.length; m++) {
      const candPadded = extract(m, serverIdx);
      const candSlice = candPadded.subarray(sliceOffset, sliceOffset + sliceLen);
      const st = seriesStats(candSlice);

      // Compute baseline mean for delta%
      const baseArr = serverIdx >= 0
        ? store.raw[m].subarray(serverIdx * store.T_CAP + b0, serverIdx * store.T_CAP + b1)
        : store.getMetricSeries(m, regionIdx, b0, b1);
      const bst = seriesStats(baseArr);
      const deltaPct = (Number.isFinite(bst.mean) && bst.mean > 1e-6 && Number.isFinite(st.mean))
        ? ((st.mean - bst.mean) / bst.mean) * 100
        : 0;

      // Cross-correlation lag scan: offset = candTime - anchorTime
      // If cand at (t - 2) matches anchor at t, bestLag = -2 (cand leads anchor by 2m!)
      let bestR = pearson(anchor, candPadded, sliceOffset);
      let bestLag = 0;
      if (m !== anchorIdx) {
        const zeroAbs = Math.abs(bestR);
        for (let lag = -8; lag <= 8; lag++) {
          if (lag === 0) continue;
          const r = pearson(anchor, candPadded, sliceOffset + lag);
          // Slight tie-breaker favoring smaller lag so genuine shifts stand out
          if (Math.abs(r) > Math.abs(bestR) + 0.025 && Math.abs(r) > zeroAbs + 0.025) {
            bestR = r;
            bestLag = lag;
          }
        }
      } else {
        bestR = 1;
        bestLag = 0;
      }

      // Compute onset time (minute of steepest normalized upward or downward excursion in brush)
      let peakT = a0;
      let maxDev = -1;
      for (let i = 0; i < candSlice.length; i++) {
        const v = candSlice[i];
        if (!Number.isFinite(v) || !Number.isFinite(bst.mean)) continue;
        const dev = Math.abs(v - bst.mean);
        if (dev > maxDev) {
          maxDev = dev;
          peakT = a0 + i;
        }
      }

      results.push({
        metricIdx: m,
        metric: store.METRICS[m],
        r: bestR,
        absR: Math.abs(bestR),
        lag: bestLag,
        mean: st.mean,
        max: st.max,
        baseMean: bst.mean,
        deltaPct,
        peakT,
        isAnchor: m === anchorIdx,
      });
    }

    // Sort by |r| descending (keeping anchor clearly marked near top)
    results.sort((x, y) => {
      if (y.absR !== x.absR) return y.absR - x.absR;
      return Math.abs(y.deltaPct) - Math.abs(x.deltaPct);
    });
    return results;
  }

  // GPU Cohort stats over [t0, t1]
  function computeGpuBreakdown(store, t0, t1) {
    const a0 = Math.max(0, Math.floor(t0));
    const a1 = Math.min(store.tLen, Math.ceil(t1));
    const n = Math.max(1, a1 - a0);

    const rows = store.GPU_COHORTS.map((coh, g) => {
      let sumAll = 0, sumV0 = 0, sumV1 = 0, peak = 0;
      for (let t = a0; t < a1; t++) {
        const va = store.curves.gpuCrash[g][t];
        const v0 = store.curves.gpuV1420[g][t];
        const v1 = store.curves.gpuV1421[g][t];
        sumAll += va;
        sumV0 += v0;
        sumV1 += v1;
        if (va > peak) peak = va;
      }
      return {
        idx: g,
        cohort: coh,
        avgCrash: sumAll / n,
        v0Crash: sumV0 / n,
        v1Crash: sumV1 / n,
        peakCrash: peak,
      };
    });

    const sortedVals = rows.map((x) => x.avgCrash).sort((a, b) => a - b);
    const median = sortedVals[Math.floor(sortedVals.length / 2)] || 0.34;
    const maxVal = Math.max(...sortedVals);
    const ratio = median > 0.01 ? maxVal / median : 1;

    rows.sort((a, b) => b.avgCrash - a.avgCrash);
    return { rows, median, maxVal, ratio };
  }

  // Per-region stats for a given metric over [t0, t1]
  function computeRegionBreakdown(store, metricIdx, t0, t1) {
    const a0 = Math.max(0, Math.floor(t0));
    const a1 = Math.min(store.tLen, Math.ceil(t1));
    const metric = store.METRICS[metricIdx];
    const isSum = metric.agg === 'sum';

    return store.REGIONS.map((reg, r) => {
      const pyr0 = store.regionPyr[r][metricIdx][0];
      let sum = 0, max = -Infinity, cnt = 0, gaps = 0;
      for (let t = a0; t < a1; t++) {
        if (pyr0.valid[t] === 0) {
          gaps++;
          continue;
        }
        const v = isSum ? pyr0.sum[t] : pyr0.sum[t] / pyr0.valid[t];
        sum += v;
        if (v > max) max = v;
        cnt++;
      }
      const mean = cnt ? sum / cnt : NaN;
      const warn = store.getThreshold(metricIdx, r, 'warn');
      const crit = store.getThreshold(metricIdx, r, 'crit');
      let level = 'ok';
      if (gaps > 0 && cnt === 0) level = 'gap';
      else if (max >= crit) level = 'crit';
      else if (max >= warn) level = 'warn';
      return { regionIdx: r, region: reg, mean, max, gaps, level };
    });
  }

  // Top outlier servers for metric over [t0, t1] (reads directly from 6.91M-point raw Float32Arrays!)
  function computeTopServers(store, metricIdx, regionIdx, t0, t1, limit) {
    const a0 = Math.max(0, Math.floor(t0));
    const a1 = Math.min(store.tLen, Math.ceil(t1));
    const arr = store.raw[metricIdx];
    const s0 = regionIdx >= 0 ? regionIdx * 80 : 0;
    const s1 = regionIdx >= 0 ? s0 + 80 : store.servers.length;
    const out = [];

    for (let s = s0; s < s1; s++) {
      const base = s * store.T_CAP;
      let sum = 0, max = -Infinity, cnt = 0;
      for (let t = a0; t < a1; t++) {
        const v = arr[base + t];
        if (!Number.isFinite(v)) continue;
        sum += v;
        if (v > max) max = v;
        cnt++;
      }
      if (cnt === 0) continue;
      out.push({
        server: store.servers[s],
        mean: sum / cnt,
        max,
      });
    }

    out.sort((a, b) => b.max - a.max);
    return out.slice(0, limit || 8);
  }

  // Evaluate overall instantaneous status of each region at time cursor t
  function evaluateRegionHealth(store, tEnd, simulatedFreshness) {
    const t0 = Math.max(0, tEnd - 4);
    const t1 = Math.min(store.tLen, tEnd + 1);
    const results = [];

    for (let r = 0; r < store.REGIONS.length; r++) {
      let level = 'ok';
      let critMetrics = 0;
      let warnMetrics = 0;
      let delayedFlag = false;
      let gapFlag = false;
      const serverLevels = new Uint8Array(80); // 0=ok, 1=warn, 2=crit, 3=gap, 4=delay

      // Check recent delay flags
      for (let m = 0; m < store.METRICS.length; m++) {
        if (tEnd > 0 && store.isDelayed[r][m][Math.min(store.tLen - 1, tEnd - 1)]) {
          delayedFlag = true;
        }
        const pyr0 = store.regionPyr[r][m][0];
        let valSum = 0, cnt = 0, hasGap = false;
        for (let t = t0; t < t1; t++) {
          if (pyr0.valid[t] === 0) { hasGap = true; continue; }
          const v = store.METRICS[m].agg === 'sum' ? pyr0.sum[t] : pyr0.sum[t] / pyr0.valid[t];
          valSum += v;
          cnt++;
        }
        if (hasGap && cnt === 0) {
          gapFlag = true;
          continue;
        }
        if (cnt === 0) continue;
        const avg = valSum / cnt;
        const crit = store.getThreshold(m, r, 'crit');
        const warn = store.getThreshold(m, r, 'warn');
        // Exclude ccu/login_qps from marking server-level critical outage if no error/latency issue
        const isTraffic = m === 0 || m === 11;
        if (avg >= crit) {
          if (!isTraffic) critMetrics++;
          else warnMetrics++;
        } else if (avg >= warn) {
          warnMetrics++;
        }
      }

      if (simulatedFreshness === 'offline') {
        level = 'gap';
      } else if (critMetrics >= 1) {
        level = 'crit';
      } else if (warnMetrics >= 1) {
        level = 'warn';
      } else if (simulatedFreshness === 'delayed' || delayedFlag) {
        level = 'delay';
      }

      // Compute individual 80-server tile health from worst of key health metrics (db, mm_wait, mm_fail, api, err5xx)
      const checkMetrics = [1, 2, 3, 4, 5, 7, 8];
      const checkT = Math.max(0, Math.min(store.tLen - 1, tEnd));
      for (let k = 0; k < 80; k++) {
        const s = r * 80 + k;
        const base = s * store.T_CAP + checkT;
        if (simulatedFreshness === 'offline') {
          serverLevels[k] = 3;
          continue;
        }
        let sLvl = 0;
        for (let ci = 0; ci < checkMetrics.length; ci++) {
          const m = checkMetrics[ci];
          const v = store.raw[m][base];
          if (!Number.isFinite(v)) { sLvl = Math.max(sLvl, 3); continue; }
          if (v >= store.METRICS[m].crit) sLvl = 2;
          else if (v >= store.METRICS[m].warn && sLvl < 2) sLvl = 1;
        }
        if (sLvl === 0 && (simulatedFreshness === 'delayed' || (delayedFlag && k >= 72))) {
          sLvl = 4;
        }
        serverLevels[k] = sLvl;
      }

      results.push({
        regionIdx: r,
        region: store.REGIONS[r],
        level,
        critMetrics,
        warnMetrics,
        delayedFlag,
        gapFlag,
        serverLevels,
      });
    }
    return results;
  }

  // Metric lane status inside visible window or trailing window
  function evaluateMetricStatus(store, mIdx, regionIdx, t0, t1, serverIdx) {
    const metric = store.METRICS[mIdx];
    const a0 = Math.max(0, Math.floor(t0));
    const a1 = Math.min(store.tLen, Math.ceil(t1));
    let maxVal = -Infinity;
    let lastVal = NaN;
    let gaps = 0;
    let delayed = false;

    for (let t = a0; t < a1; t++) {
      let v;
      if (serverIdx >= 0) {
        v = store.raw[mIdx][serverIdx * store.T_CAP + t];
      } else {
        const pyr0 = regionIdx < 0 ? store.globalPyr[mIdx][0] : store.regionPyr[regionIdx][mIdx][0];
        v = pyr0.valid[t] === 0 ? NaN : (metric.agg === 'sum' ? pyr0.sum[t] : pyr0.sum[t] / pyr0.valid[t]);
      }
      if (!Number.isFinite(v)) {
        gaps++;
        continue;
      }
      if (v > maxVal) maxVal = v;
      lastVal = v;
      if (regionIdx >= 0 && store.isDelayed[regionIdx][mIdx][t]) delayed = true;
      else if (regionIdx < 0 && mIdx === 9 && t >= 1436 && t < 1440) delayed = true;
    }

    const crit = serverIdx >= 0 ? metric.crit : store.getThreshold(mIdx, regionIdx, 'crit');
    const warn = serverIdx >= 0 ? metric.warn : store.getThreshold(mIdx, regionIdx, 'warn');

    let level = 'ok';
    if (Number.isFinite(maxVal)) {
      if (maxVal >= crit) level = 'crit';
      else if (maxVal >= warn) level = 'warn';
    }
    if (level === 'ok' && delayed) level = 'delay';

    return { level, maxVal, lastVal, gaps, delayed };
  }

  global.LiveOpsAnalytics = {
    pearson,
    seriesStats,
    computeCorrelations,
    computeGpuBreakdown,
    computeRegionBreakdown,
    computeTopServers,
    evaluateRegionHealth,
    evaluateMetricStatus,
  };
})(window);
