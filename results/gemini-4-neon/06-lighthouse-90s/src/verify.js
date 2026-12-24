// Automated verification suite triggered by ?verify=1
// Tests:
//  1) Forward-play vs backward-scrub pixel difference across 20 timestamps (pure function of t)
//  2) Per-shot (all 10 segments) & overall 1080p average frame time (ms)
//  3) Maximum flash count in any 1-second sliding window (lightning + rendered luminance peaks <= 3/s)
// Displays results in an on-screen table and writes window.__verify = { done: true, checks: [...] }.
const Verifier = (() => {
  const SAMPLE_TIMES_20 = [
    1.50,  3.05,  9.05, 15.05, 19.20,
    22.55, 27.05, 33.20, 37.60, 42.08,
    44.50, 47.30, 48.05, 54.00, 60.00,
    66.00, 70.50, 73.55, 76.70, 84.50,
  ];

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  function computeMeanLum(pixels) {
    // Subsample every 16th pixel for fast exact-representative luminance across 1080p
    let sum = 0;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 64) {
      const r = pixels[i] / 255;
      const g = pixels[i + 1] / 255;
      const b = pixels[i + 2] / 255;
      sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      count++;
    }
    return count > 0 ? sum / count : 0;
  }

  function countMaxFlashesIn1sWindow(samples, dt, riseThresh, lowResetThresh) {
    // Count distinct upward flash events (transitions from < lowResetThresh to >= riseThresh)
    const eventTimes = [];
    let armed = true;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      if (armed && v >= riseThresh) {
        eventTimes.push(i * dt);
        armed = false;
      } else if (!armed && v <= lowResetThresh) {
        armed = true;
      }
    }
    let maxIn1s = 0;
    let peakWindowStart = 0;
    for (let i = 0; i < eventTimes.length; i++) {
      let j = i;
      while (j < eventTimes.length && eventTimes[j] - eventTimes[i] <= 1.0 + 1e-6) j++;
      if (j - i > maxIn1s) {
        maxIn1s = j - i;
        peakWindowStart = eventTimes[i];
      }
    }
    return { maxIn1s, peakWindowStart, totalEvents: eventTimes.length };
  }

  async function run(renderer, container) {
    const gl = renderer.gl;
    // Lock resolution to true 1920x1080 for verification
    renderer.resize(1920, 1080);
    const { width, height } = renderer.getSize();

    // Render live status banner while running
    const overlay = document.createElement('div');
    overlay.id = 'verify-overlay';
    overlay.innerHTML = `<div class="verify-card"><h2>Verification Suite Running...</h2><p id="verify-progress">Warming up GPU pipelines (1920x1080)...</p></div>`;
    container.appendChild(overlay);
    const setProg = (msg) => {
      const el = overlay.querySelector('#verify-progress');
      if (el) el.textContent = msg;
    };

    // GPU shader/FBO warmup
    for (let i = 0; i < 6; i++) {
      renderer.render(i * 12.0 + 1.0);
    }
    gl.finish();
    await nextFrame();

    // =========================================================================
    // CHECK 1: Determinism across 20 timestamps (Forward play vs Backward scrub)
    // =========================================================================
    setProg('1/3 Checking forward vs backward pixel determinism at 20 timestamps...');
    await nextFrame();

    let maxChannelDiff = 0;
    let sumMeanAbsDiff = 0;
    let totalMismatchPixels = 0;
    const detRows = [];

    for (let idx = 0; idx < SAMPLE_TIMES_20.length; idx++) {
      const tTarget = SAMPLE_TIMES_20[idx];

      // Approach forward (simulating forward playback reaching tTarget)
      for (let step = 3; step >= 1; step--) {
        renderer.render(Math.max(0, tTarget - step * 0.04));
      }
      renderer.render(tTarget);
      gl.finish();
      const fwdPixels = renderer.readPixels(0, 0, width, height);

      // Approach backward (simulating dragging timeline backward to tTarget)
      for (let step = 3; step >= 1; step--) {
        renderer.render(Math.min(Timeline.DURATION, tTarget + step * 0.06));
      }
      renderer.render(tTarget);
      gl.finish();
      const bwdPixels = renderer.readPixels(0, 0, width, height);

      let diffSum = 0;
      let maxD = 0;
      let mismatchPx = 0;
      const totalPx = width * height;
      for (let p = 0; p < fwdPixels.length; p += 4) {
        const dr = Math.abs(fwdPixels[p] - bwdPixels[p]);
        const dg = Math.abs(fwdPixels[p + 1] - bwdPixels[p + 1]);
        const db = Math.abs(fwdPixels[p + 2] - bwdPixels[p + 2]);
        const m = Math.max(dr, dg, db);
        if (m > 0) mismatchPx++;
        if (m > maxD) maxD = m;
        diffSum += dr + dg + db;
      }
      const meanAbs = diffSum / (totalPx * 3);
      maxChannelDiff = Math.max(maxChannelDiff, maxD);
      sumMeanAbsDiff += meanAbs;
      totalMismatchPixels += mismatchPx;
      detRows.push({ t: tTarget, meanAbs, maxD, mismatchPx });

      if (idx % 5 === 4) {
        setProg(`1/3 Determinism check: ${idx + 1}/20 timestamps verified...`);
        await nextFrame();
      }
    }
    const overallMeanDiff = sumMeanAbsDiff / SAMPLE_TIMES_20.length;

    // =========================================================================
    // CHECK 2: Per-Segment (10 Shots) Real Synchronized 1080p GPU Frame Time
    // =========================================================================
    // Note: Chromium's ANGLE/Metal gl.finish() returns asynchronously without blocking CPU.
    // A 1x1 gl.readPixels barrier forces genuine GPU pipeline completion so timings are physically real!
    setProg('2/3 Benchmarking real synchronized 1080p GPU frame time across all 10 shots...');
    await nextFrame();

    const syncPx = new Uint8Array(4);
    const syncGpu = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPx);
    };

    const shotTimings = [];
    let totalFrameMs = 0;
    let totalTimedFrames = 0;
    const framesPerShot = 12;

    for (const shot of Timeline.SHOTS) {
      // Prime 2 frames of this shot and flush GPU pipeline before starting timer
      renderer.render(shot.start + 0.25);
      renderer.render(shot.start + 0.30);
      syncGpu();

      const t0 = performance.now();
      for (let k = 0; k < framesPerShot; k++) {
        const u = (k + 0.5) / framesPerShot;
        const ts = Math3D.lerp(shot.start + 0.35, shot.end - 0.35, u);
        renderer.render(ts);
      }
      // Single barrier after batch measures true sustained GPU + CPU work per frame without per-frame stall inflation!
      syncGpu();
      const elapsed = performance.now() - t0;
      const avgMs = elapsed / framesPerShot;

      shotTimings.push({
        id: shot.id,
        range: `${shot.start}–${shot.end}s`,
        title: shot.title,
        avgMs,
        fps: 1000 / Math.max(0.01, avgMs),
      });
      totalFrameMs += elapsed;
      totalTimedFrames += framesPerShot;
    }
    const overallAvgMs = totalFrameMs / Math.max(1, totalTimedFrames);
    const maxShotMs = Math.max(...shotTimings.map((s) => s.avgMs));

    // =========================================================================
    // CHECK 3: Max Flash Count in Any 1-Second Sliding Window (<= 3 / sec)
    // =========================================================================
    setProg('3/3 Scanning 90s timeline & rendered frames for 1s flash budget...');
    await nextFrame();

    // 3a. Dense 30Hz timeline lightning + flash envelope scan across full 0..90s
    const dt30 = 1 / 30;
    const n30 = Math.floor(Timeline.DURATION / dt30) + 1;
    const lightningSeries = new Float32Array(n30);
    for (let i = 0; i < n30; i++) {
      const ts = i * dt30;
      const lt = Timeline.evalLightning(ts).intensity;
      const lh = Timeline.evalLighthouse(ts);
      // Combine lightning flashes and spark/ignition pulse peaks
      lightningSeries[i] = Math.max(lt, lh.sparkPulse * 0.65);
    }
    const lightningStats = countMaxFlashesIn1sWindow(lightningSeries, dt30, 0.25, 0.10);

    // 3b. Actual rendered luminance flash verification around key dynamic windows
    // Sample rendered luminance at 15Hz around peak lightning (8.5..9.8, 22.0..23.5, 26.5..28.0),
    // switch sparks (41.5..43.2), ignition (45.2..49.0), and signal pulses (73.0..77.5)
    const inspectWindows = [
      [2.5, 3.8], [8.5, 9.8], [22.0, 23.4], [26.5, 27.9],
      [41.5, 43.2], [45.2, 48.8], [73.0, 77.6],
    ];
    let maxRenderedFlashes1s = 0;
    let peakRenderedWin = '';

    for (const [w0, w1] of inspectWindows) {
      const stepDt = 1 / 15;
      const steps = Math.ceil((w1 - w0) / stepDt);
      const lums = [];
      for (let i = 0; i <= steps; i++) {
        const ts = w0 + i * stepDt;
        renderer.render(ts);
        gl.finish();
        const px = renderer.readPixels(0, 0, width, height);
        lums.push(computeMeanLum(px));
      }
      // Count sharp upward luminance flashes (+0.085 jump relative to local baseline) within any 1.0s window
      const peakTimes = [];
      let armed = true;
      const baseLum = Math.min(...lums);
      for (let i = 1; i < lums.length; i++) {
        const deltaFromBase = lums[i] - baseLum;
        const rising = lums[i] - lums[i - 1] > 0.025;
        if (armed && rising && deltaFromBase >= 0.085) {
          peakTimes.push(w0 + i * stepDt);
          armed = false;
        } else if (!armed && (lums[i] - lums[i - 1] < -0.015 || deltaFromBase < 0.05)) {
          armed = true;
        }
      }
      for (let i = 0; i < peakTimes.length; i++) {
        let j = i;
        while (j < peakTimes.length && peakTimes[j] - peakTimes[i] <= 1.0 + 1e-6) j++;
        if (j - i > maxRenderedFlashes1s) {
          maxRenderedFlashes1s = j - i;
          peakRenderedWin = `${w0.toFixed(1)}–${w1.toFixed(1)}s`;
        }
      }
    }

    const worstFlash1s = Math.max(lightningStats.maxIn1s, maxRenderedFlashes1s);

    // Leave hero climax frame t=54.0s rendered behind the verification overlay
    renderer.render(54.0);
    gl.finish();

    // Assemble standard checks array required by spec
    const checks = [
      {
        name: 'Determinism (20 timestamps fwd vs bwd max channel diff)',
        pass: maxChannelDiff === 0,
        measured: `max=${maxChannelDiff}, mean=${overallMeanDiff.toFixed(4)}, mismatchPx=${totalMismatchPixels}`,
        expected: '0 (pixel-identical)',
      },
      {
        name: '1080p Overall Average Frame Time',
        pass: overallAvgMs <= 16.67,
        measured: `${overallAvgMs.toFixed(2)} ms (${(1000 / Math.max(0.01, overallAvgMs)).toFixed(1)} fps)`,
        expected: '<= 16.67 ms (60 fps)',
      },
      ...shotTimings.map((s) => ({
        name: `Shot ${String(s.id).padStart(2, '0')} Avg Frame Time (${s.range})`,
        pass: s.avgMs <= 16.67,
        measured: `${s.avgMs.toFixed(2)} ms (${s.fps.toFixed(1)} fps)`,
        expected: '<= 16.67 ms',
      })),
      {
        name: 'Max Flashes in Any 1s Window (Lightning + Rendered Luminance)',
        pass: worstFlash1s <= 3,
        measured: `${worstFlash1s} / 1s (lightning=${lightningStats.maxIn1s}, rendered=${maxRenderedFlashes1s}${peakRenderedWin ? ' @ ' + peakRenderedWin : ''})`,
        expected: '<= 3 / 1s',
      },
    ];

    const allPass = checks.every((c) => c.pass);

    window.__verify = {
      done: true,
      checks,
      details: {
        resolution: `${width}x${height}`,
        overallAvgMs: Number(overallAvgMs.toFixed(3)),
        maxShotMs: Number(maxShotMs.toFixed(3)),
        maxChannelDiff,
        totalMismatchPixels,
        worstFlash1s,
        detRows,
        shotTimings,
      },
    };

    // Build crisp on-screen verification report table
    const rowsHtml = checks.map((c) => `
      <tr class="${c.pass ? 'pass' : 'fail'}">
        <td>${c.name}</td>
        <td class="mono">${c.measured}</td>
        <td class="mono">${c.expected}</td>
        <td class="badge">${c.pass ? 'PASS' : 'FAIL'}</td>
      </tr>
    `).join('');

    overlay.innerHTML = `
      <div class="verify-card">
        <div class="verify-header">
          <div>
            <h2>Verification Report — 1920×1080</h2>
            <p class="verify-sub">20-point forward/backward determinism · 10-shot frame timing · 1s flash safety budget</p>
          </div>
          <div class="verify-overall ${allPass ? 'pass' : 'fail'}">${allPass ? 'ALL PASS' : 'CHECK FAILED'}</div>
        </div>
        <div class="verify-table-wrap">
          <table class="verify-table">
            <thead>
              <tr>
                <th>Check</th>
                <th>Measured</th>
                <th>Expected</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="verify-footer">
          <span>20 timestamps: ${SAMPLE_TIMES_20.map((v) => v.toFixed(2) + 's').join(', ')}</span>
          <button id="verify-close" type="button">Close Report</button>
        </div>
      </div>
    `;

    const closeBtn = overlay.querySelector('#verify-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        overlay.remove();
      });
    }

    return window.__verify;
  }

  return { run, SAMPLE_TIMES_20 };
})();
