/* ============================================================================
 * verify.js — ?verify=1 Automated Continuity, Loop Seam, Detail & Scale Checker.
 *
 * Scans the entire 90.0s timeline in 0.1s increments (900 frames + exact t=90.0s)
 * using downsampled 160x90 RGBA buffers, renders an interactive diff & detail
 * graph directly on screen, and publishes:
 *   window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }
 * ============================================================================ */
(function (root) {
  'use strict';

  const Z = (root.ZoomApp = root.ZoomApp || {});
  const { DURATION, LOG_SPAN, STAGES, timeToLog, logToTime } = Z;

  function median(arr) {
    const copy = Array.from(arr).sort((a, b) => a - b);
    const mid = copy.length >> 1;
    return copy.length % 2 ? copy[mid] : 0.5 * (copy[mid - 1] + copy[mid]);
  }

  function percentile(arr, p) {
    const copy = Array.from(arr).sort((a, b) => a - b);
    const idx = Math.min(copy.length - 1, Math.max(0, Math.floor((copy.length - 1) * p)));
    return copy[idx];
  }

  function frameMeanAbsDiff(a, b) {
    let sum = 0;
    const len = a.length;
    // Skip alpha channel (every 4th byte)
    for (let i = 0; i < len; i += 4) {
      sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    }
    return sum / ((len / 4) * 3 * 255);
  }

  // Per-frame luminance mean, std-dev contrast, and Sobel-like edge detail energy
  function frameStats(buf, sw, sh) {
    const count = sw * sh;
    let sumL = 0;
    let sumL2 = 0;
    const lum = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const o = i * 4;
      const y = (0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2]) / 255;
      lum[i] = y;
      sumL += y;
      sumL2 += y * y;
    }
    const meanL = sumL / count;
    const stdL = Math.sqrt(Math.max(0, sumL2 / count - meanL * meanL));

    let edgeSum = 0;
    let edgeCount = 0;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = y * sw + x;
        const gx = Math.abs(lum[idx + 1] - lum[idx - 1]);
        const gy = Math.abs(lum[idx + sw] - lum[idx - sw]);
        edgeSum += gx + gy;
        edgeCount++;
      }
    }
    return { meanL, stdL, edge: edgeSum / edgeCount };
  }

  function runVerification(mainCanvas, renderAtTime, onInspectTime) {
    const SW = 160;
    const SH = 90;
    const TOTAL = 900; // 0.0, 0.1, ..., 89.9
    const DT = 0.1;

    // Scratch sampling canvas
    const samp = document.createElement('canvas');
    samp.width = SW;
    samp.height = SH;
    const sctx = samp.getContext('2d', { willReadFrequently: true });

    // Create live progress banner
    const overlay = document.createElement('div');
    overlay.id = 'verify-overlay';
    overlay.style.cssText = [
      'position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;',
      'align-items:center;justify-content:center;padding:24px;',
      'background:rgba(4,9,20,0.88);backdrop-filter:blur(8px);',
      'color:#e8f2ff;font:13px/1.5 ui-monospace,"SF Mono",Menlo,monospace;overflow:auto;',
    ].join('');
    overlay.innerHTML = `
      <div style="width:min(960px,96vw);background:#0a1326;border:1px solid #24395e;border-radius:10px;padding:18px 22px;box-shadow:0 20px 60px rgba(0,0,0,0.6)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <strong style="font-size:15px;letter-spacing:0.02em;color:#7ef2e8">?verify=1 — 연속성 · 루프 이음매 · 디테일 검사</strong>
          <span id="verify-status" style="color:#9db8dc">초기화 중...</span>
        </div>
        <div style="height:6px;background:#14223d;border-radius:3px;overflow:hidden;margin-bottom:14px">
          <div id="verify-bar" style="height:100%;width:0%;background:linear-gradient(90deg,#38d4be,#5ee8ff)"></div>
        </div>
        <div id="verify-body"></div>
      </div>`;
    document.body.appendChild(overlay);

    const statusEl = overlay.querySelector('#verify-status');
    const barEl = overlay.querySelector('#verify-bar');
    const bodyEl = overlay.querySelector('#verify-body');

    const diffs = new Float32Array(TOTAL - 1); // d[i] = diff(frame(i*0.1), frame((i+1)*0.1))
    const lums = new Float32Array(TOTAL);
    const stds = new Float32Array(TOTAL);
    const edges = new Float32Array(TOTAL);
    const logVals = new Float64Array(TOTAL + 1);

    let firstBuf = null;
    let prevBuf = null;
    let lastBuf = null;
    let i = 0;

    function captureSample(tSec) {
      renderAtTime(tSec, true); // hide HUD during sampling
      sctx.drawImage(mainCanvas, 0, 0, SW, SH);
      return new Uint8ClampedArray(sctx.getImageData(0, 0, SW, SH).data);
    }

    function stepBatch() {
      const batchSize = 18;
      for (let b = 0; b < batchSize && i <= TOTAL; b++, i++) {
        const t = i === TOTAL ? DURATION : i * DT;
        logVals[i] = timeToLog(t);
        const buf = captureSample(t);
        if (i === 0) {
          firstBuf = buf;
        }
        if (i < TOTAL) {
          const st = frameStats(buf, SW, SH);
          lums[i] = st.meanL;
          stds[i] = st.stdL;
          edges[i] = st.edge;
          if (i > 0) {
            diffs[i - 1] = frameMeanAbsDiff(prevBuf, buf);
          }
          prevBuf = buf;
          if (i === TOTAL - 1) lastBuf = buf;
        } else {
          // Exact seam comparison: t = 90.0 vs t = 0.0 AND t = 89.9 vs t = 0.0!
          const seamStepDiff = frameMeanAbsDiff(lastBuf, firstBuf); // 89.9 -> 0.0 (should match normal step!)
          const exactLoopDiff = frameMeanAbsDiff(buf, firstBuf);    // 90.0 -> 0.0 (should be ~0!)
          finish(seamStepDiff, exactLoopDiff);
          return;
        }
      }

      const pct = Math.min(100, (i / TOTAL) * 100);
      barEl.style.width = pct.toFixed(1) + '%';
      statusEl.textContent = `스캔 중... ${Math.min(i, TOTAL)} / ${TOTAL} (${((Math.min(i, TOTAL)) * DT).toFixed(1)}s)`;
      setTimeout(stepBatch, 0);
    }

    function finish(seamStepDiff, exactLoopDiff) {
      barEl.style.width = '100%';
      statusEl.textContent = '완료';

      const medDiff = median(diffs);
      const p95Diff = percentile(diffs, 0.95);
      let maxDiff = 0;
      let maxIdx = 0;
      for (let k = 0; k < diffs.length; k++) {
        if (diffs[k] > maxDiff) { maxDiff = diffs[k]; maxIdx = k; }
      }

      // Local spike ratio relative to immediate neighbors (±5 frames = ±0.5s window)
      let maxLocalSpike = 0;
      let maxSpikeIdx = 0;
      for (let k = 0; k < diffs.length; k++) {
        const neigh = [];
        for (let j = Math.max(0, k - 5); j <= Math.min(diffs.length - 1, k + 5); j++) {
          if (Math.abs(j - k) >= 2) neigh.push(diffs[j]);
        }
        const nMed = Math.max(0.004, median(neigh));
        const ratio = diffs[k] / nMed;
        if (ratio > maxLocalSpike) {
          maxLocalSpike = ratio;
          maxSpikeIdx = k;
        }
      }

      // Luminance / contrast / edge detail checks
      let minLum = 1, maxLum = 0, minLumIdx = 0, maxLumIdx = 0;
      let minStd = 1, minEdge = 1, minEdgeIdx = 0;
      for (let k = 0; k < TOTAL; k++) {
        if (lums[k] < minLum) { minLum = lums[k]; minLumIdx = k; }
        if (lums[k] > maxLum) { maxLum = lums[k]; maxLumIdx = k; }
        if (stds[k] < minStd) minStd = stds[k];
        if (edges[k] < minEdge) { minEdge = edges[k]; minEdgeIdx = k; }
      }

      // Monotonic zoom check
      let minDL = Infinity;
      for (let k = 0; k < TOTAL; k++) {
        const dl = logVals[k + 1] - logVals[k];
        if (dl < minDL) minDL = dl;
      }

      // External network requests check
      let externalCount = 0;
      if (performance && performance.getEntriesByType) {
        const entries = performance.getEntriesByType('resource');
        for (let k = 0; k < entries.length; k++) {
          const name = entries[k].name || '';
          if (/^https?:\/\//i.test(name) || /^wss?:\/\//i.test(name)) {
            externalCount++;
          }
        }
      }

      const globalRatio = medDiff > 0 ? maxDiff / medDiff : 0;
      const seamRatio = medDiff > 0 ? seamStepDiff / medDiff : 0;
      const totalScaleExp = LOG_SPAN;

      const checks = [
        {
          name: 'total_scale_ratio',
          pass: totalScaleExp > 20,
          measured: `10^${totalScaleExp.toFixed(1)}`,
          expected: '> 10^20',
        },
        {
          name: 'monotonic_zoom',
          pass: minDL > 0,
          measured: `min dL = ${minDL.toFixed(4)} dec/0.1s`,
          expected: '> 0',
        },
        {
          name: 'no_hidden_cuts_global',
          pass: globalRatio <= 4.0 && maxDiff <= 0.12,
          measured: `max=${maxDiff.toFixed(4)} @ ${(maxIdx * DT).toFixed(1)}s (${globalRatio.toFixed(2)}× med=${medDiff.toFixed(4)})`,
          expected: 'max/med <= 4.0 and max <= 0.12',
        },
        {
          name: 'no_hidden_cuts_local',
          pass: maxLocalSpike <= 3.0,
          measured: `spike=${maxLocalSpike.toFixed(2)}× @ ${(maxSpikeIdx * DT).toFixed(1)}s`,
          expected: 'local spike <= 3.0×',
        },
        {
          name: 'loop_seam_continuity',
          pass: seamRatio <= 2.5 && exactLoopDiff <= 0.002,
          measured: `89.9→0.0=${seamStepDiff.toFixed(4)} (${seamRatio.toFixed(2)}× med), 90.0→0.0=${exactLoopDiff.toFixed(5)}`,
          expected: 'step <= 2.5× med and exact <= 0.002',
        },
        {
          name: 'no_blackout_whiteout',
          pass: minLum >= 0.03 && maxLum <= 0.92 && minStd >= 0.04,
          measured: `lum=[${minLum.toFixed(3)}@${(minLumIdx * DT).toFixed(1)}s, ${maxLum.toFixed(3)}@${(maxLumIdx * DT).toFixed(1)}s], minStd=${minStd.toFixed(3)}`,
          expected: '0.03 <= lum <= 0.92, std >= 0.04',
        },
        {
          name: 'detail_every_frame',
          pass: minEdge >= 0.010,
          measured: `minEdge=${minEdge.toFixed(4)} @ ${(minEdgeIdx * DT).toFixed(1)}s`,
          expected: '>= 0.010',
        },
        {
          name: 'zero_external_requests',
          pass: externalCount === 0,
          measured: `${externalCount} requests`,
          expected: '0 requests',
        },
      ];

      const allPass = checks.every((c) => c.pass);
      window.__verify = { done: true, allPass, checks };

      // Render clear verification graphs + table
      bodyEl.innerHTML = `
        <div style="margin-bottom:6px;display:flex;justify-content:space-between;color:#9db8dc;font-size:12px">
          <span>인접 프레임 차이 (0.1초 간격, 900프레임) · <span style="color:#38d4be">■ 중앙값 ${medDiff.toFixed(4)}</span> · <span style="color:#ffcf70">■ 루프 이음매(89.9→0.0) ${seamStepDiff.toFixed(4)}</span></span>
          <span style="color:${allPass ? '#4ef0a8' : '#ff7b82'};font-weight:bold">${allPass ? 'ALL PASS' : 'CHECK FAILED'}</span>
        </div>
        <canvas id="verify-diff-graph" width="912" height="190" style="width:100%;height:auto;background:#060c1a;border:1px solid #1d3154;border-radius:6px;margin-bottom:10px;cursor:crosshair"></canvas>
        <div style="margin-bottom:4px;color:#9db8dc;font-size:12px">평균 휘도(<span style="color:#78c8ff">파랑</span>) &amp; 엣지 디테일 에너지(<span style="color:#c89aff">보라</span>) — 블랙아웃/화이트아웃/빈 구간 탐지</div>
        <canvas id="verify-stat-graph" width="912" height="120" style="width:100%;height:auto;background:#060c1a;border:1px solid #1d3154;border-radius:6px;margin-bottom:14px"></canvas>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:12px">
          <thead>
            <tr style="border-bottom:1px solid #24395e;color:#8ba7cc;text-align:left">
              <th style="padding:5px 6px">검사 항목</th>
              <th style="padding:5px 6px">결과</th>
              <th style="padding:5px 6px">측정값</th>
              <th style="padding:5px 6px">기준</th>
            </tr>
          </thead>
          <tbody>
            ${checks.map((c) => `
              <tr style="border-bottom:1px solid #152440">
                <td style="padding:5px 6px;color:#dceaff">${c.name}</td>
                <td style="padding:5px 6px;font-weight:bold;color:${c.pass ? '#4ef0a8' : '#ff7b82'}">${c.pass ? 'PASS' : 'FAIL'}</td>
                <td style="padding:5px 6px;color:#b8d0ec">${c.measured}</td>
                <td style="padding:5px 6px;color:#7d98bc">${c.expected}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;align-items:center;color:#7d98bc;font-size:11px">
          <span>그래프를 클릭하면 해당 시점의 프레임을 확인할 수 있습니다.</span>
          <button id="verify-close" style="background:#1c3154;color:#e8f2ff;border:1px solid #35548a;border-radius:6px;padding:6px 14px;cursor:pointer;font:inherit">대시보드 닫기</button>
        </div>`;

      drawDiffGraph(bodyEl.querySelector('#verify-diff-graph'), diffs, seamStepDiff, medDiff, p95Diff);
      drawStatGraph(bodyEl.querySelector('#verify-stat-graph'), lums, edges);

      // Click graph to jump and inspect any frame
      const diffCanvas = bodyEl.querySelector('#verify-diff-graph');
      diffCanvas.addEventListener('click', (ev) => {
        const rect = diffCanvas.getBoundingClientRect();
        const u = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
        const targetT = u * DURATION;
        overlay.style.display = 'none';
        if (onInspectTime) onInspectTime(targetT);
      });
      bodyEl.querySelector('#verify-close').addEventListener('click', () => {
        overlay.style.display = 'none';
        if (onInspectTime) onInspectTime(0);
      });

      // Restore clean frame 0 behind overlay
      renderAtTime(0, true);
    }

    function drawDiffGraph(cv, diffsArr, seamVal, med, p95) {
      const c = cv.getContext('2d');
      const W = cv.width, H = cv.height;
      const padL = 44, padR = 20, padT = 16, padB = 26;
      const gw = W - padL - padR;
      const gh = H - padT - padB;
      const yMax = Math.max(0.06, Math.max(...diffsArr, seamVal) * 1.25);

      c.fillStyle = '#060c1a';
      c.fillRect(0, 0, W, H);

      // Stage tick lines across timeline
      c.font = '10px ui-monospace, Menlo, monospace';
      c.textAlign = 'center';
      for (let s = 0; s < STAGES.length; s += 2) {
        const st = STAGES[s];
        const stT = logToTime(st.L);
        const x = padL + (stT / DURATION) * gw;
        c.strokeStyle = 'rgba(84,120,170,0.22)';
        c.beginPath();
        c.moveTo(x, padT);
        c.lineTo(x, padT + gh);
        c.stroke();
        c.fillStyle = '#7391b8';
        c.fillText(st.ko.split(' ')[0], x, H - 8);
      }

      // Horizontal reference lines (median, 4x median cut threshold)
      const yMed = padT + gh - (med / yMax) * gh;
      c.strokeStyle = 'rgba(56,212,190,0.55)';
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(padL, yMed);
      c.lineTo(padL + gw, yMed);
      c.stroke();

      const thresh = Math.min(0.12, med * 4.0);
      const yTh = padT + gh - (thresh / yMax) * gh;
      c.strokeStyle = 'rgba(255,115,125,0.48)';
      c.beginPath();
      c.moveTo(padL, yTh);
      c.lineTo(padL + gw, yTh);
      c.stroke();
      c.setLineDash([]);

      // Diff curve
      c.strokeStyle = '#5ee8ff';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let k = 0; k < diffsArr.length; k++) {
        const x = padL + (k / diffsArr.length) * gw;
        const y = padT + gh - (diffsArr[k] / yMax) * gh;
        if (k === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Highlight loop seam point (89.9 -> 0.0)
      const sx = padL + gw;
      const sy = padT + gh - (seamVal / yMax) * gh;
      c.fillStyle = '#ffcf70';
      c.beginPath();
      c.arc(sx, sy, 5, 0, Math.PI * 2);
      c.fill();

      // Y-axis labels
      c.fillStyle = '#7391b8';
      c.textAlign = 'right';
      c.fillText(yMax.toFixed(2), padL - 6, padT + 8);
      c.fillText(med.toFixed(3), padL - 6, yMed + 3);
      c.fillText('0.00', padL - 6, padT + gh);
    }

    function drawStatGraph(cv, lumsArr, edgesArr) {
      const c = cv.getContext('2d');
      const W = cv.width, H = cv.height;
      const padL = 44, padR = 20, padT = 12, padB = 18;
      const gw = W - padL - padR;
      const gh = H - padT - padB;

      c.fillStyle = '#060c1a';
      c.fillRect(0, 0, W, H);

      // Safe luminance band [0.03, 0.92]
      c.fillStyle = 'rgba(72,168,255,0.06)';
      c.fillRect(padL, padT + gh * 0.08, gw, gh * 0.89);

      // Luminance curve (blue)
      c.strokeStyle = '#78c8ff';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let k = 0; k < lumsArr.length; k++) {
        const x = padL + (k / (lumsArr.length - 1)) * gw;
        const y = padT + gh - lumsArr[k] * gh;
        if (k === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Edge detail energy curve (violet, scaled * 4 for visibility)
      c.strokeStyle = '#c89aff';
      c.lineWidth = 1.5;
      c.beginPath();
      for (let k = 0; k < edgesArr.length; k++) {
        const x = padL + (k / (edgesArr.length - 1)) * gw;
        const y = padT + gh - Math.min(1, edgesArr[k] * 4.5) * gh;
        if (k === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      c.fillStyle = '#7391b8';
      c.font = '10px ui-monospace, Menlo, monospace';
      c.textAlign = 'right';
      c.fillText('1.0', padL - 6, padT + 8);
      c.fillText('0.0', padL - 6, padT + gh);
    }

    setTimeout(stepBatch, 20);
  }

  Z.runVerification = runVerification;
})(window);
