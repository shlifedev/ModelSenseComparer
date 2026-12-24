// Automated Verification Mode (?verify=1)
// Scans the entire 90-second loop at 0.1s intervals (900 frames + exact t=90.0 closure check),
// renders an interactive adjacent-frame-difference graph on screen, checks for hidden cuts,
// loop seam continuity, non-empty detail across every frame, scale > 10^20, and 0 external requests,
// and populates `window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }`.
(function (global) {
  'use strict';

  const OZ = (global.OneTakeZoom = global.OneTakeZoom || {});
  const M = OZ.Math;

  function computeMedian(arr) {
    if (!arr.length) return 0;
    const sorted = Array.from(arr).sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
  }

  // Mean Absolute RGB Error [0..255] between two Uint8ClampedArray RGBA buffers
  function computeFrameMAE(bufA, bufB) {
    let sum = 0;
    const len = bufA.length;
    for (let i = 0; i < len; i += 4) {
      sum += Math.abs(bufA[i] - bufB[i])
        + Math.abs(bufA[i + 1] - bufB[i + 1])
        + Math.abs(bufA[i + 2] - bufB[i + 2]);
    }
    return sum / ((len / 4) * 3);
  }

  // Compute spatial detail metrics for a single RGBA frame (detects blackouts, whiteouts, empty/blurry voids)
  function computeFrameDetail(buf, w, h) {
    const pxCount = w * h;
    let sumLuma = 0;
    let sumLumaSq = 0;
    const luma = new Float32Array(pxCount);
    for (let i = 0, p = 0; i < buf.length; i += 4, p++) {
      const y = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
      luma[p] = y;
      sumLuma += y;
      sumLumaSq += y * y;
    }
    const meanLuma = sumLuma / pxCount;
    const lumaStd = Math.sqrt(Math.max(0, sumLumaSq / pxCount - meanLuma * meanLuma));

    // Mean local spatial gradient (edge energy)
    let edgeSum = 0;
    let edgeCount = 0;
    for (let y = 0; y < h - 1; y += 2) {
      const row = y * w;
      for (let x = 0; x < w - 1; x += 2) {
        const c = luma[row + x];
        edgeSum += Math.abs(luma[row + x + 1] - c) + Math.abs(luma[row + w + x] - c);
        edgeCount++;
      }
    }
    return {
      meanLuma,
      lumaStd,
      edgeEnergy: edgeSum / edgeCount,
    };
  }

  function countExternalRequests() {
    if (!global.performance || !global.performance.getEntriesByType) return 0;
    const entries = global.performance.getEntriesByType('resource') || [];
    let ext = 0;
    for (let i = 0; i < entries.length; i++) {
      const name = entries[i].name || '';
      if (/^https?:\/\//i.test(name)) {
        // Ignore localhost only if served locally? No, requirement says 0 external network requests even over file://!
        // Under file://, zero http(s) requests at all. If served via http://127.0.0.1 for dev, check cross-origin too.
        if (global.location && global.location.protocol === 'file:') {
          ext++;
        } else if (global.location && !name.startsWith(global.location.origin)) {
          ext++;
        }
      }
    }
    return ext;
  }

  function drawVerifyGraph(graphCanvas, diffs, seamDiff, medianDiff, maxIdx, onSelectTime) {
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    const cssW = graphCanvas.clientWidth || 760;
    const cssH = graphCanvas.clientHeight || 220;
    graphCanvas.width = Math.round(cssW * dpr);
    graphCanvas.height = Math.round(cssH * dpr);
    const ctx = graphCanvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const padL = 46;
    const padR = 26;
    const padT = 22;
    const padB = 42;
    const pw = cssW - padL - padR;
    const ph = cssH - padT - padB;

    // Background panel
    ctx.fillStyle = '#090d1b';
    ctx.fillRect(0, 0, cssW, cssH);

    // Compute Y scale cleanly above max value
    let maxVal = seamDiff;
    for (let i = 0; i < diffs.length; i++) {
      if (diffs[i] > maxVal) maxVal = diffs[i];
    }
    const yMax = Math.max(12, Math.ceil((maxVal * 1.28) / 5) * 5);

    // Subtle horizontal gridlines
    ctx.strokeStyle = 'rgba(130, 165, 225, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(175, 198, 235, 0.65)';
    for (let g = 0; g <= 4; g++) {
      const val = (yMax * g) / 4;
      const gy = padT + ph - (val / yMax) * ph;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + pw, gy);
      ctx.stroke();
      ctx.fillText(val.toFixed(1), 6, gy + 3);
    }

    // Station vertical ticks along x-axis (0..90s)
    ctx.textAlign = 'center';
    for (let i = 0; i < OZ.STATIONS.length; i++) {
      const st = OZ.STATIONS[i];
      const stT = M.logScaleToTime(st.L);
      const sx = padL + (stT / OZ.DURATION) * pw;
      ctx.strokeStyle = 'rgba(100, 145, 220, 0.14)';
      ctx.beginPath();
      ctx.moveTo(sx, padT);
      ctx.lineTo(sx, padT + ph);
      ctx.stroke();
      if (i % 2 === 0 || cssW > 640) {
        ctx.fillStyle = 'rgba(155, 185, 230, 0.68)';
        ctx.fillText(st.ko.slice(0, 4), sx, padT + ph + 15);
      }
    }
    ctx.fillStyle = 'rgba(140, 165, 210, 0.55)';
    ctx.fillText('0s', padL, padT + ph + 30);
    ctx.fillText('30s', padL + pw / 3, padT + ph + 30);
    ctx.fillText('60s', padL + (pw * 2) / 3, padT + ph + 30);
    ctx.fillText('90s (이음매)', padL + pw - 16, padT + ph + 30);
    ctx.textAlign = 'left';

    // Median baseline dashed line
    const medY = padT + ph - (medianDiff / yMax) * ph;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(110, 235, 195, 0.65)';
    ctx.beginPath();
    ctx.moveTo(padL, medY);
    ctx.lineTo(padL + pw, medY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7bf2ca';
    ctx.fillText(`median ${medianDiff.toFixed(2)}`, padL + 6, medY - 5);

    // Cut-threshold reference line (3.5x median)
    const threshVal = medianDiff * 3.5;
    if (threshVal < yMax) {
      const thY = padT + ph - (threshVal / yMax) * ph;
      ctx.save();
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(255, 115, 145, 0.5)';
      ctx.beginPath();
      ctx.moveTo(padL, thY);
      ctx.lineTo(padL + pw, thY);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 130, 155, 0.8)';
      ctx.fillText(`cut limit ${threshVal.toFixed(2)}`, padL + pw - 110, thY - 4);
    }

    // Area fill under frame-difference curve
    ctx.beginPath();
    for (let i = 0; i < diffs.length; i++) {
      const x = padL + (i / (diffs.length - 1)) * pw;
      const y = padT + ph - (diffs[i] / yMax) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(padL + pw, padT + ph);
    ctx.lineTo(padL, padT + ph);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + ph);
    areaGrad.addColorStop(0, 'rgba(92, 212, 255, 0.36)');
    areaGrad.addColorStop(1, 'rgba(92, 212, 255, 0.02)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Crisp frame-difference line
    ctx.strokeStyle = '#6ce2ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < diffs.length; i++) {
      const x = padL + (i / (diffs.length - 1)) * pw;
      const y = padT + ph - (diffs[i] / yMax) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Highlight Peak point
    const pkX = padL + (maxIdx / (diffs.length - 1)) * pw;
    const pkY = padT + ph - (diffs[maxIdx] / yMax) * ph;
    ctx.fillStyle = '#ffcb6b';
    ctx.beginPath();
    ctx.arc(pkX, pkY, 4, 0, M.TAU);
    ctx.fill();
    ctx.fillText(`peak ${(maxIdx * 0.1).toFixed(1)}s (${diffs[maxIdx].toFixed(2)})`, Math.min(padL + pw - 115, Math.max(padL + 6, pkX - 45)), Math.max(padT + 11, pkY - 7));

    // Highlight Loop Seam point (89.9s -> 0.0s)
    const smX = padL + pw;
    const smY = padT + ph - (seamDiff / yMax) * ph;
    ctx.fillStyle = '#7bf2ca';
    ctx.beginPath();
    ctx.arc(smX, smY, 5, 0, M.TAU);
    ctx.fill();
    ctx.strokeStyle = '#090d1b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Click to inspect any timestamp on the graph
    graphCanvas.onclick = (ev) => {
      const rect = graphCanvas.getBoundingClientRect();
      const rx = ev.clientX - rect.left;
      const frac = M.clamp((rx - padL) / pw, 0, 1);
      if (onSelectTime) onSelectTime(frac * OZ.DURATION);
    };
  }

  function runVerification(onInspectTime) {
    global.__verify = { done: false, checks: [] };

    const overlay = document.getElementById('verify-overlay');
    const progBar = document.getElementById('verify-progress-fill');
    const progText = document.getElementById('verify-progress-text');
    const tableBody = document.getElementById('verify-checks-body');
    const graphCanvas = document.getElementById('verify-graph');
    const summaryEl = document.getElementById('verify-summary');

    overlay.classList.remove('hidden');
    tableBody.innerHTML = '';
    summaryEl.textContent = '0.1초 간격 전체 900프레임 스캔 중...';

    // Fixed deterministic verification canvas (16:9, identical renderer)
    const vw = 384;
    const vh = 216;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = vw;
    offCanvas.height = vh;
    const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

    const totalSteps = 900; // 0.0s, 0.1s, ..., 89.9s
    const diffs = new Float64Array(totalSteps); // diffs[i] = diff(i*0.1, (i+1)*0.1), diffs[899] = seam (89.9 -> 0.0)
    let firstFrameBuf = null;
    let prevFrameBuf = null;

    let minEdge = Infinity;
    let minEdgeT = 0;
    let minStd = Infinity;
    let minStdT = 0;
    let minLuma = Infinity;
    let maxLuma = -Infinity;

    let step = 0;
    const BATCH = 15; // smooth responsive progress chunks

    function processBatch() {
      const end = Math.min(totalSteps, step + BATCH);
      for (; step < end; step++) {
        const t = +(step * 0.1).toFixed(4);
        OZ.Renderer.renderFrame(offCtx, vw, vh, t);
        const img = offCtx.getImageData(0, 0, vw, vh).data;
        const copy = new Uint8ClampedArray(img);

        const detail = computeFrameDetail(copy, vw, vh);
        if (detail.edgeEnergy < minEdge) { minEdge = detail.edgeEnergy; minEdgeT = t; }
        if (detail.lumaStd < minStd) { minStd = detail.lumaStd; minStdT = t; }
        if (detail.meanLuma < minLuma) minLuma = detail.meanLuma;
        if (detail.meanLuma > maxLuma) maxLuma = detail.meanLuma;

        if (step === 0) {
          firstFrameBuf = copy;
        } else {
          diffs[step - 1] = computeFrameMAE(prevFrameBuf, copy);
        }
        prevFrameBuf = copy;
      }

      const pct = Math.round((step / totalSteps) * 100);
      progBar.style.width = `${pct}%`;
      progText.textContent = `${step} / ${totalSteps} 프레임 (${pct}%)`;

      if (step < totalSteps) {
        requestAnimationFrame(processBatch);
        return;
      }

      // Compute loop seam diff: frame(89.9) -> frame(0.0)
      const seamDiff = computeFrameMAE(prevFrameBuf, firstFrameBuf);
      diffs[totalSteps - 1] = seamDiff;

      // Exact loop closure check: frame(90.0) vs frame(0.0)
      OZ.Renderer.renderFrame(offCtx, vw, vh, OZ.DURATION);
      const endBuf = offCtx.getImageData(0, 0, vw, vh).data;
      const exactClosureDiff = computeFrameMAE(endBuf, firstFrameBuf);

      // Compute global stats across the 899 interior adjacent transitions
      const interiorDiffs = Array.from(diffs.subarray(0, totalSteps - 1));
      const medianDiff = computeMedian(interiorDiffs);
      let maxDiff = 0;
      let maxIdx = 0;
      let sumDiff = 0;
      for (let i = 0; i < totalSteps; i++) {
        sumDiff += diffs[i];
        if (diffs[i] > maxDiff) {
          maxDiff = diffs[i];
          maxIdx = i;
        }
      }
      const meanDiff = sumDiff / totalSteps;

      // Local spike ratio (detects sudden 1-frame cuts/pops even in slower or faster regions!)
      let maxLocalSpike = 0;
      let maxLocalSpikeT = 0;
      const winR = 8;
      for (let i = 0; i < totalSteps; i++) {
        const neigh = [];
        for (let k = -winR; k <= winR; k++) {
          if (Math.abs(k) <= 1) continue;
          const idx = (i + k + totalSteps) % totalSteps;
          neigh.push(diffs[idx]);
        }
        const locMed = Math.max(0.25, computeMedian(neigh));
        const ratio = diffs[i] / locMed;
        if (ratio > maxLocalSpike) {
          maxLocalSpike = ratio;
          maxLocalSpikeT = +(i * 0.1).toFixed(1);
        }
      }

      const globalSpikeRatio = medianDiff > 0 ? maxDiff / medianDiff : 0;
      const seamNeighborAvg = (diffs[0] + diffs[totalSteps - 2]) * 0.5;
      const seamVsMedian = medianDiff > 0 ? seamDiff / medianDiff : 0;
      const seamVsNeighbor = seamNeighborAvg > 0 ? seamDiff / seamNeighborAvg : 0;
      const extRequests = countExternalRequests();

      const checks = [
        {
          name: 'no_hidden_cuts_global_ratio',
          pass: globalSpikeRatio <= 3.5,
          measured: `${globalSpikeRatio.toFixed(2)}x (peak ${maxDiff.toFixed(2)} at ${(maxIdx * 0.1).toFixed(1)}s, median ${medianDiff.toFixed(2)})`,
          expected: '<= 3.50x median frame diff',
        },
        {
          name: 'no_hidden_cuts_local_spike',
          pass: maxLocalSpike <= 2.2,
          measured: `${maxLocalSpike.toFixed(2)}x at ${maxLocalSpikeT.toFixed(1)}s`,
          expected: '<= 2.20x local neighborhood median',
        },
        {
          name: 'loop_seam_continuity',
          pass: seamVsMedian <= 2.0 && seamVsNeighbor <= 1.5,
          measured: `seam MAE ${seamDiff.toFixed(2)} (${seamVsMedian.toFixed(2)}x median, ${seamVsNeighbor.toFixed(2)}x neighbors)`,
          expected: '<= 2.00x median & <= 1.50x neighbors',
        },
        {
          name: 'loop_exact_closure',
          pass: exactClosureDiff <= 0.1,
          measured: `MAE(90.0s, 0.0s) = ${exactClosureDiff.toFixed(4)}`,
          expected: '<= 0.1000',
        },
        {
          name: 'continuous_detail_no_blank_frames',
          pass: minEdge >= 1.8 && minStd >= 7.0 && minLuma >= 3.5 && maxLuma <= 245.0,
          measured: `minEdge=${minEdge.toFixed(2)}@${minEdgeT.toFixed(1)}s, minStd=${minStd.toFixed(1)}@${minStdT.toFixed(1)}s, luma=[${minLuma.toFixed(1)}, ${maxLuma.toFixed(1)}]`,
          expected: 'edge>=1.8, std>=7.0, luma in [3.5, 245]',
        },
        {
          name: 'total_scale_exceeds_1e20',
          pass: OZ.U_TOTAL > 20.0,
          measured: `10^${OZ.U_TOTAL.toFixed(1)}x`,
          expected: '> 10^20x',
        },
        {
          name: 'zero_external_network_requests',
          pass: extRequests === 0,
          measured: `${extRequests} requests`,
          expected: '0 requests',
        },
      ];

      // Render check rows to UI
      let allPass = true;
      for (const ch of checks) {
        if (!ch.pass) allPass = false;
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><span class="badge ${ch.pass ? 'pass' : 'fail'}">${ch.pass ? 'PASS' : 'FAIL'}</span></td>
          <td class="mono">${ch.name}</td>
          <td class="mono">${ch.measured}</td>
          <td class="mono dim">${ch.expected}</td>
        `;
        tableBody.appendChild(tr);
      }

      summaryEl.textContent = allPass
        ? `전체 ${checks.length}개 항목 통과 · 평균 MAE ${meanDiff.toFixed(2)} · 이음매 MAE ${seamDiff.toFixed(2)} · 그래프를 클릭하면 해당 시점을 확인할 수 있어요`
        : `일부 항목 기준 초과 · 그래프를 클릭해 튀는 지점을 확인해 주세요`;
      summaryEl.className = `verify-summary ${allPass ? 'ok' : 'warn'}`;

      drawVerifyGraph(graphCanvas, diffs, seamDiff, medianDiff, maxIdx, onInspectTime);

      // Expose exact required global contract
      global.__verify = {
        done: true,
        checks,
        stats: {
          sampleCount: totalSteps,
          intervalSec: 0.1,
          meanDiff: +meanDiff.toFixed(4),
          medianDiff: +medianDiff.toFixed(4),
          maxDiff: +maxDiff.toFixed(4),
          maxDiffTime: +(maxIdx * 0.1).toFixed(1),
          globalSpikeRatio: +globalSpikeRatio.toFixed(4),
          maxLocalSpike: +maxLocalSpike.toFixed(4),
          maxLocalSpikeTime: maxLocalSpikeT,
          seamDiff: +seamDiff.toFixed(4),
          seamVsMedian: +seamVsMedian.toFixed(4),
          seamVsNeighbor: +seamVsNeighbor.toFixed(4),
          exactClosureDiff: +exactClosureDiff.toFixed(4),
          minEdge: +minEdge.toFixed(4),
          minEdgeTime: minEdgeT,
          minStd: +minStd.toFixed(4),
          minLuma: +minLuma.toFixed(2),
          maxLuma: +maxLuma.toFixed(2),
        },
      };
    }

    requestAnimationFrame(processBatch);
  }

  OZ.Verify = {
    runVerification,
  };
})(window);
