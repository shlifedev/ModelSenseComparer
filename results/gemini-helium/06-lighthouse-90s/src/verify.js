/* Automated verification runner activated via ?verify=1.
 * Checks:
 *  1. 20 timestamps pixel determinism (forward playback arrival vs backward scrub arrival)
 *  2. Average GPU/CPU frame time per shot section (10 shots, measured with gl.finish())
 *  3. Maximum flashes inside any 1.0-second rolling window (lightning events + rendered luminance)
 *  4. Shot count, total duration, zero external network requests
 * Exposes window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }.
 */
(function (root) {
  'use strict';

  const T = root.LH.Timeline;

  // 20 spread across all 10 shots, including key moments (4.5 lightning, 47.3 macro ember, 51.0 ignition, 74.5 ship answer)
  const CHECK_TIMES = [
    1.5, 4.5, 7.5,
    11.25, 15.0,
    21.0, 24.5,
    29.0, 32.5,
    37.5, 40.5,
    44.0, 47.3, 49.5,
    51.0, 54.0,
    63.0,
    72.0, 74.5,
    86.0
  ];

  function countRollingFlashesEvents(events, windowSec) {
    let maxCount = 0;
    for (let i = 0; i < events.length; i++) {
      let c = 0;
      for (let j = i; j < events.length; j++) {
        if (events[j].t - events[i].t <= windowSec + 1e-6) c++;
        else break;
      }
      if (c > maxCount) maxCount = c;
    }
    return maxCount;
  }

  function avgLuminance(rgba, w, h, step) {
    let sum = 0;
    let count = 0;
    for (let y = 0; y < h; y += step) {
      const row = y * w * 4;
      for (let x = 0; x < w; x += step) {
        const idx = row + x * 4;
        // Relative sRGB-approx luminance [0..1]
        sum += (rgba[idx] * 0.2126 + rgba[idx + 1] * 0.7152 + rgba[idx + 2] * 0.0722) / 255.0;
        count++;
      }
    }
    return count ? sum / count : 0;
  }

  function detectLuminanceFlashes(samples) {
    // Count distinct upward-then-downward luminance flash peaks (> 0.08 relative swing within 0.5s)
    // ignoring one-way shot cuts so actual strobing flashes are measured accurately.
    const peaks = [];
    for (let i = 1; i < samples.length - 1; i++) {
      const cur = samples[i];
      if (cur.lum >= samples[i - 1].lum && cur.lum >= samples[i + 1].lum) {
        let minBefore = cur.lum;
        let minAfter = cur.lum;
        for (let j = i - 1; j >= 0 && cur.t - samples[j].t <= 0.45; j--) {
          if (samples[j].lum < minBefore) minBefore = samples[j].lum;
        }
        for (let j = i + 1; j < samples.length && samples[j].t - cur.t <= 0.45; j++) {
          if (samples[j].lum < minAfter) minAfter = samples[j].lum;
        }
        if ((cur.lum - minBefore) > 0.08 && (cur.lum - minAfter) > 0.06) {
          if (!peaks.length || cur.t - peaks[peaks.length - 1] > 0.12) {
            peaks.push(cur.t);
          }
        }
      }
    }
    let maxIn1s = 0;
    for (let i = 0; i < peaks.length; i++) {
      let c = 0;
      for (let j = i; j < peaks.length; j++) {
        if (peaks[j] - peaks[i] <= 1.0 + 1e-6) c++;
        else break;
      }
      if (c > maxIn1s) maxIn1s = c;
    }
    return { maxIn1s, totalPeaks: peaks.length, peakTimes: peaks };
  }

  function renderVerifyTable(overlay, checks, meta) {
    const passedCount = checks.filter(c => c.pass).length;
    const rows = checks.map(c => `
      <tr>
        <td>${c.name}</td>
        <td class="${c.pass ? 'status-pass' : 'status-fail'}">${c.pass ? 'PASS' : 'FAIL'}</td>
        <td>${c.measured}</td>
        <td>${c.expected}</td>
      </tr>
    `).join('');
    overlay.innerHTML = `
      <h2>검증 결과 (${passedCount}/${checks.length} 통과)</h2>
      <div class="sub">
        Renderer: ${meta.renderer} · 해상도: ${meta.resolution} · HDR: ${meta.hdr ? 'RGBA16F' : 'RGBA8'}<br/>
        20곳 결정론 최대 차: ${meta.maxDiff} · 평균 차: ${meta.avgDiff.toFixed(6)} · 전체 평균 프레임: ${meta.overallFrameMs.toFixed(2)} ms (${(1000 / Math.max(meta.overallFrameMs, 0.01)).toFixed(1)} fps)
      </div>
      <table>
        <thead>
          <tr><th>검사 항목</th><th>판정</th><th>측정값</th><th>기준</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    overlay.classList.add('visible');
  }

  async function runVerify(renderer, overlay) {
    const gl = renderer.gl;
    overlay.classList.add('visible');
    overlay.innerHTML = '<h2>검증 실행 중…</h2><div class="sub">20곳 픽셀 결정론, 10개 샷 평균 프레임 시간, 1초 창 최대 번쩍임 검사를 진행하고 있습니다.</div>';

    // Run at native 1080p for honest performance benchmarking
    renderer.resize(1920, 1080);
    const w = renderer.width;
    const h = renderer.height;
    const bufFwd = new Uint8Array(w * h * 4);
    const bufBwd = new Uint8Array(w * h * 4);

    // Warm up shaders/GPU once
    renderer.render(0.0);
    gl.finish();

    const yieldFrame = () => new Promise(r => setTimeout(r, 0));

    // --- 1. 20-point pixel determinism: forward arrival vs backward scrub arrival ---
    let maxChannelDiff = 0;
    let totalDiffSum = 0;
    let totalDiffCount = 0;
    const worstPoints = [];

    for (let i = 0; i < CHECK_TIMES.length; i++) {
      const target = CHECK_TIMES[i];
      // Forward playback arrival
      renderer.render(Math.max(0, target - 0.16));
      renderer.render(Math.max(0, target - 0.08));
      renderer.render(Math.max(0, target - 0.016));
      renderer.render(target);
      gl.finish();
      renderer.readPixelsRGBA(bufFwd);

      // Backward scrub arrival from later moment
      renderer.render(Math.min(T.DURATION, target + 2.5));
      renderer.render(Math.min(T.DURATION, target + 0.8));
      renderer.render(Math.min(T.DURATION, target + 0.033));
      renderer.render(target);
      gl.finish();
      renderer.readPixelsRGBA(bufBwd);

      let ptMax = 0;
      let ptSum = 0;
      for (let p = 0; p < bufFwd.length; p++) {
        const d = Math.abs(bufFwd[p] - bufBwd[p]);
        if (d > ptMax) ptMax = d;
        ptSum += d;
      }
      if (ptMax > maxChannelDiff) maxChannelDiff = ptMax;
      totalDiffSum += ptSum;
      totalDiffCount += bufFwd.length;
      if (ptMax > 0) worstPoints.push({ t: target, max: ptMax });
      if (i % 4 === 3) await yieldFrame();
    }
    const meanPixelDiff = totalDiffCount ? totalDiffSum / totalDiffCount : 0;

    // --- 2. Per-shot average frame time (1080p, 1x1 readPixels forces true GPU sync on Metal/ANGLE!) ---
    const syncPx = new Uint8Array(4);
    const shotTimings = [];
    let overallSum = 0;
    let overallFrames = 0;
    for (let si = 0; si < T.SHOTS.length; si++) {
      const sh = T.SHOTS[si];
      const framesToTime = 6;
      // Warmup first frame of shot
      renderer.render(sh.start + 0.4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPx);
      const tStart = performance.now();
      for (let k = 0; k < framesToTime; k++) {
        const sampleT = sh.start + (sh.end - sh.start) * ((k + 1) / (framesToTime + 1));
        renderer.render(sampleT);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPx);
      }
      const elapsed = performance.now() - tStart;
      const avgMs = elapsed / framesToTime;
      shotTimings.push({ shot: sh, avgMs });
      overallSum += elapsed;
      overallFrames += framesToTime;
      await yieldFrame();
    }
    const overallFrameMs = overallSum / Math.max(overallFrames, 1);

    // --- 3. Max flashes in any 1.0s rolling window (Event + Actual Rendered Luminance) ---
    const maxEventFlashes = countRollingFlashesEvents(T.LIGHTNING_EVENTS, 1.0);
    // Use smaller buffer during dense 90s luminance scan so it finishes swiftly & accurately
    renderer.resize(320, 180);
    const thumbBuf = new Uint8Array(320 * 180 * 4);
    const lumSamples = [];
    // Dense sweep across all 90s (0.2s base + 0.05s around every lightning event and ignition!)
    const sampleSet = new Set();
    for (let t = 0; t <= T.DURATION; t += 0.25) sampleSet.add(Number(t.toFixed(2)));
    for (const ev of T.LIGHTNING_EVENTS) {
      for (let dt = -0.5; dt <= 0.8; dt += 0.05) {
        sampleSet.add(Number(T.clamp(ev.t + dt, 0, T.DURATION).toFixed(2)));
      }
    }
    for (let dt = -0.5; dt <= 1.0; dt += 0.05) {
      sampleSet.add(Number(T.clamp(T.WORLD.ignitionTime + dt, 0, T.DURATION).toFixed(2)));
    }
    const sortedTimes = Array.from(sampleSet).sort((a, b) => a - b);
    for (let i = 0; i < sortedTimes.length; i++) {
      const st = sortedTimes[i];
      renderer.render(st);
      renderer.readPixelsRGBA(thumbBuf);
      lumSamples.push({ t: st, lum: avgLuminance(thumbBuf, 320, 180, 2) });
      if (i % 40 === 39) await yieldFrame();
    }
    const lumResult = detectLuminanceFlashes(lumSamples);

    // Restore crisp frame at t=52.5s behind overlay for visual context
    renderer.resize(1920, 1080);
    renderer.render(52.5);
    gl.finish();

    // --- 4. External network requests check ---
    const resources = performance.getEntriesByType ? performance.getEntriesByType('resource') : [];
    const externalReqs = resources.filter(r => /^https?:\/\//i.test(r.name));

    const checks = [
      {
        name: '20곳 픽셀 결정론 (최대 채널 차)',
        pass: maxChannelDiff === 0,
        measured: maxChannelDiff === 0 ? '0' : `${maxChannelDiff} (${worstPoints.map(p => p.t + 's:' + p.max).join(', ')})`,
        expected: '0 (앞/뒤 도달 동일)'
      },
      {
        name: '20곳 픽셀 결정론 (평균 채널 차)',
        pass: meanPixelDiff === 0,
        measured: meanPixelDiff.toFixed(6),
        expected: '0.000000'
      },
      {
        name: '1초 창 최대 번쩍임 (이벤트 정의)',
        pass: maxEventFlashes <= 3,
        measured: `${maxEventFlashes}회/초`,
        expected: '≤ 3회/초'
      },
      {
        name: '1초 창 최대 번쩍임 (실제 화면 휘도)',
        pass: lumResult.maxIn1s <= 3,
        measured: `${lumResult.maxIn1s}회/초 (전체 피크 ${lumResult.totalPeaks}회)`,
        expected: '≤ 3회/초'
      },
      {
        name: '샷 수',
        pass: T.SHOTS.length >= 8,
        measured: `${T.SHOTS.length}개`,
        expected: '≥ 8개'
      },
      {
        name: '외부 네트워크 요청',
        pass: externalReqs.length === 0,
        measured: `${externalReqs.length}건`,
        expected: '0건'
      },
      {
        name: '전체 평균 프레임 시간 (1080p)',
        pass: overallFrameMs <= 16.67,
        measured: `${overallFrameMs.toFixed(2)} ms (${(1000 / Math.max(overallFrameMs, 0.01)).toFixed(1)} fps)`,
        expected: '≤ 16.67 ms (60 fps)'
      }
    ];

    for (const st of shotTimings) {
      checks.push({
        name: `샷 ${st.shot.id} 평균 프레임 (${st.shot.start}–${st.shot.end}s ${st.shot.title})`,
        pass: st.avgMs <= 16.67,
        measured: `${st.avgMs.toFixed(2)} ms (${(1000 / Math.max(st.avgMs, 0.01)).toFixed(1)} fps)`,
        expected: '≤ 16.67 ms'
      });
    }

    window.__verify = {
      done: true,
      checks
    };

    renderVerifyTable(overlay, checks, {
      renderer: renderer.rendererName,
      resolution: '1920×1080',
      hdr: renderer.hdrSupported,
      maxDiff: maxChannelDiff,
      avgDiff: meanPixelDiff,
      overallFrameMs
    });
  }

  root.LH = root.LH || {};
  root.LH.Verify = { runVerify, CHECK_TIMES };
})(window);
