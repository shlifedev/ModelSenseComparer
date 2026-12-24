// Automated verification suite for ?verify=1.
// Populates window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }
// and renders an interactive results table + clickable scene inspection buttons.

const Verifier = (() => {
  function fmt(n, digits = 4) {
    return Number.isFinite(n) ? n.toFixed(digits) : String(n);
  }

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  // Measure real hardware GPU frame time via EXT_disjoint_timer_query_webgl2
  // (falls back to 1x1 readPixels sync barrier if timer queries are unavailable).
  async function measureFrameTime(engine, walls, lights, warmup = 6, frames = 14) {
    const gl = engine.gl;
    const tq = engine.extTimerQuery;
    const fw = RadianceEngine.flipShapesY(walls);
    const fl = RadianceEngine.flipShapesY(lights);
    engine.settleLighting(fw, fl, warmup);
    // Flush any queued work from previous benchmark so queries start completely clean
    const syncPx = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPx);

    const samples = [];
    if (tq) {
      for (let i = 0; i < frames; i++) {
        const q = gl.createQuery();
        gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
        engine.renderLighting(fw, fl);
        engine.composite({ viewMode: 0, isGame: false, hasOverlay: false, time: i * 0.016 });
        gl.endQuery(tq.TIME_ELAPSED_EXT);
        gl.flush();
        let ready = false;
        for (let w = 0; w < 400; w++) {
          if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
            ready = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 2));
        }
        if (ready && !gl.getParameter(tq.GPU_DISJOINT_EXT)) {
          samples.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        }
        gl.deleteQuery(q);
      }
    }
    if (samples.length === 0) {
      for (let i = 0; i < frames; i++) {
        const t0 = performance.now();
        engine.renderLighting(fw, fl);
        engine.composite({ viewMode: 0, isGame: false, hasOverlay: false, time: i * 0.016 });
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPx);
        samples.push(performance.now() - t0);
      }
    }
    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 2)];
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    return { medianMs: median, meanMs: mean, minMs: samples[0], maxMs: samples[samples.length - 1], method: tq ? 'GPU timer query' : 'readPixels sync' };
  }

  async function runSuite(engine, hooks = {}) {
    const checks = [];
    const sceneResults = [];
    const tbody = document.getElementById('verify-tbody');
    const overallEl = document.getElementById('verify-overall');
    const summaryEl = document.getElementById('verify-summary');
    const sceneBtns = document.getElementById('verify-scene-btns');

    if (tbody) tbody.innerHTML = '';
    if (sceneBtns) sceneBtns.innerHTML = '';
    if (overallEl) {
      overallEl.textContent = '측정 중...';
      overallEl.className = 'verify-status';
    }
    window.__verify = { done: false, checks: [] };

    const savedBounce = engine.bounceStrength;
    engine.bounceStrength = 0.78;
    engine.useBilinearFix = true;

    const addRow = (check) => {
      checks.push(check);
      if (!tbody) return;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${check.name}</td>
        <td class="${check.pass ? 'badge-pass' : 'badge-fail'}">${check.pass ? 'PASS' : 'FAIL'}</td>
        <td class="mono">${check.measured}</td>
        <td class="mono">${check.expected}</td>
      `;
      tbody.appendChild(tr);
    };

    // --- 1..3. Compare RC against Brute-Force Ground Truth on 3 canonical scenes ---
    let consistencyAllProbes = 0;
    let consistencyMaxErr = 0;
    let consistencyStateAgree = 0;
    let sealedLeakInfo = null;

    for (let i = 0; i < Levels.VERIFY_SCENES.length; i++) {
      const sc = Levels.VERIFY_SCENES[i];
      if (summaryEl) summaryEl.textContent = `[${i + 1}/3] ${sc.name} 기준 화면(1,024 rays/px) 계산 중...`;
      await nextFrame();

      const fw = RadianceEngine.flipShapesY(sc.walls);
      const fl = RadianceEngine.flipShapesY(sc.lights);

      // Settle RC multi-bounce GI
      engine.settleLighting(fw, fl, 14);
      // Show live scene while computing
      engine.composite({ viewMode: 0, isGame: false, hasOverlay: false, time: 0 });

      // Compute independent brute-force reference (256 x 4 stratified = 1,024 rays/px, 12 bounce iters)
      const metrics = engine.computeGroundTruth(fw, fl, 256, 4, 12);

      sceneResults.push({ scene: sc, metrics });

      addRow({
        name: `${sc.name} — 기준 화면 오차`,
        pass: metrics.rmse <= 0.045 && metrics.mae <= 0.030,
        measured: `RMSE ${fmt(metrics.rmse)}, MAE ${fmt(metrics.mae)}, PSNR ${metrics.psnr.toFixed(1)} dB`,
        expected: 'RMSE <= 0.045, MAE <= 0.030',
      });

      // Sealed room light leak check on scene 3
      if (sc.sealedRect) {
        const leak = engine.measureRectIrradiance(
          sc.sealedRect.x0,
          sc.sealedRect.y0,
          sc.sealedRect.x1,
          sc.sealedRect.y1
        );
        sealedLeakInfo = leak;
        addRow({
          name: '완전 밀실 빛샘량 (최대 / 평균 선형 조도)',
          pass: leak.maxChannel <= 0.005,
          measured: `max ${fmt(leak.maxChannel, 5)}, mean ${fmt(leak.meanLum, 5)} (${leak.pixels}px)`,
          expected: 'max <= 0.00500',
        });
      }

      // Consistency check: GPU gameplay sensor readback vs actual rendered canvas pixel RGB!
      engine.composite({ viewMode: 0, isGame: false, hasOverlay: false, time: 0 });
      engine.gl.finish();
      const probeSensors = sc.probes.map((p) => ({ x: p.x, y: p.y, r: 0 }));
      const sensorArr = engine.readSensorsSync(probeSensors);
      for (let pi = 0; pi < sc.probes.length; pi++) {
        const p = sc.probes[pi];
        const sRgb = [sensorArr[pi * 4 + 0], sensorArr[pi * 4 + 1], sensorArr[pi * 4 + 2]];
        const sLum = sensorArr[pi * 4 + 3];
        const expectedDisp = engine.tonemapCPU(sRgb);
        const actualDisp = engine.sampleCanvasPixel(p.x, p.y);
        const err = Math.max(
          Math.abs(expectedDisp[0] - actualDisp[0]),
          Math.abs(expectedDisp[1] - actualDisp[1]),
          Math.abs(expectedDisp[2] - actualDisp[2])
        );
        if (err > consistencyMaxErr) consistencyMaxErr = err;

        // Check dark/lit binary state agreement matches visible screen brightness (same max-channel metric as enemies!)
        const actualMax = Math.max(actualDisp[0], actualDisp[1], actualDisp[2]);
        const gameBright = Math.max(expectedDisp[0], expectedDisp[1], expectedDisp[2]);
        const gameLit = gameBright >= ENEMY_DARK_DISPLAY_THRESH;
        const screenLit = actualMax >= ENEMY_DARK_DISPLAY_THRESH;
        if (gameLit === screenLit || Math.abs(actualMax - ENEMY_DARK_DISPLAY_THRESH) < 0.02) {
          consistencyStateAgree++;
        }
        consistencyAllProbes++;
      }
    }

    // --- 4. Light Count Scaling: 1 Light vs 1,000 Instanced Lights ---
    if (summaryEl) summaryEl.textContent = '광원 1개 vs 1,000개 프레임 시간 측정 중 (1920x1080)...';
    await nextFrame();

    const stressWalls = Levels.SANDBOX_PRESETS.find((p) => p.id === 'fireflies').walls;
    const oneLight = [Levels.disk(512, 288, 16, [5.5, 4.0, 2.2])];
    const flies = Levels.createFireflies(1000, 1234).map((f) =>
      Levels.disk(f.bx, f.by, f.r, f.color)
    );

    const t1 = await measureFrameTime(engine, stressWalls, oneLight, 6, 14);
    const t1000 = await measureFrameTime(engine, stressWalls, flies, 6, 14);
    const diffMs = Math.abs(t1000.medianMs - t1.medianMs);
    const ratio = t1000.medianMs / Math.max(0.01, t1.medianMs);

    addRow({
      name: `광원 1개 vs 1,000개 프레임 시간 (${t1.method})`,
      pass: ratio <= 1.35 || diffMs <= 2.5,
      measured: `1개 ${t1.medianMs.toFixed(2)} ms / 1,000개 ${t1000.medianMs.toFixed(2)} ms (차이 ${diffMs.toFixed(2)} ms, ${ratio.toFixed(2)}x)`,
      expected: '비율 <= 1.35x 또는 차이 <= 2.5 ms',
    });

    // --- 5. Gameplay Sensor <-> Visible Screen Brightness Consistency ---
    addRow({
      name: '게임 판정 센서 ↔ 화면 픽셀 밝기 일치',
      pass: consistencyMaxErr <= 0.035 && consistencyStateAgree === consistencyAllProbes,
      measured: `최대 오차 ${fmt(consistencyMaxErr, 4)}, 상태 일치 ${consistencyStateAgree}/${consistencyAllProbes}`,
      expected: '최대 오차 <= 0.035, 전원 일치',
    });

    // --- 6. Zero-Stall Async PBO Readback Check ---
    const testSensors = [{ x: 512, y: 288, r: 10 }, { x: 256, y: 288, r: 10 }];
    let maxAsyncMs = 0;
    for (let i = 0; i < 6; i++) {
      engine.updateSensorsAsync(testSensors);
      if (engine.lastReadbackMs > maxAsyncMs) maxAsyncMs = engine.lastReadbackMs;
    }
    addRow({
      name: '비동기 PBO+fence 읽기 호출 비용 (CPU 무정지)',
      pass: maxAsyncMs <= 1.5,
      measured: `최대 ${maxAsyncMs.toFixed(3)} ms (gl.clientWaitSync timeout=0)`,
      expected: '<= 1.500 ms',
    });

    // Restore scene 3 (or scene 1) in split comparison view so user sees visual proof right away!
    engine.bounceStrength = savedBounce;
    if (sceneBtns && hooks.onSelectVerifyScene) {
      sceneResults.forEach((sr, idx) => {
        const b = document.createElement('button');
        b.className = 'btn small' + (idx === 0 ? ' active' : '');
        b.textContent = sr.scene.name;
        b.addEventListener('click', () => {
          Array.from(sceneBtns.children).forEach((el) => el.classList.remove('active'));
          b.classList.add('active');
          hooks.onSelectVerifyScene(sr.scene, idx);
        });
        sceneBtns.appendChild(b);
      });
      hooks.onSelectVerifyScene(sceneResults[0].scene, 0);
    }

    const allPass = checks.every((c) => c.pass);
    const passCount = checks.filter((c) => c.pass).length;
    if (overallEl) {
      overallEl.textContent = allPass ? `전체 통과 (${passCount}/${checks.length})` : `일부 미달 (${passCount}/${checks.length})`;
      overallEl.className = 'verify-status ' + (allPass ? 'pass' : 'fail');
    }
    if (summaryEl) {
      summaryEl.textContent = `GPU: ${engine.gpuRenderer} · RC ${engine.RC_W}×${engine.RC_H} (L0 간격 ${engine.BASE_SPACING}px, ${engine.NUM_CASCADES}단계, Bilinear Fix)`;
    }

    window.__verify = {
      done: true,
      allPass,
      gpu: engine.gpuRenderer,
      timing1LightMs: t1.medianMs,
      timing1000LightsMs: t1000.medianMs,
      sealedLeak: sealedLeakInfo,
      checks,
    };
    return window.__verify;
  }

  return { runSuite };
})();
