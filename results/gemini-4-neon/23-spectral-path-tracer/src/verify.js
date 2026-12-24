// Automated GPU Verification Suite (?verify=1)
// Executes all 4 physical & algorithmic checks directly on the WebGL2 GPU,
// renders a structured results table, and exposes window.__verify.

(function (global) {
  'use strict';

  function sleepFrame() {
    return new Promise((r) => requestAnimationFrame(r));
  }

  async function runVerificationSuite(renderer, uiHooks) {
    const checks = [];
    const details = [];
    const tStart = performance.now();

    const setStatus = (msg) => {
      if (uiHooks && uiHooks.onProgress) uiHooks.onProgress(msg, checks);
    };

    // Helper: accumulate N batches on GPU at given resolution and return raw linear CIE XYZ average
    async function accumulateMeanY(scene, cam, resW, resH, totalSpp, opts) {
      renderer.canvas.width = resW;
      renderer.canvas.height = resH;
      renderer.loadScene(scene);
      renderer.resizeRenderTargets(resW, resH);
      renderer.resetAccumulation(true);

      const sppPerCall = 4;
      const calls = Math.ceil(totalSpp / sppPerCall);
      for (let i = 0; i < calls; i++) {
        renderer.renderFrame(cam, {
          ...opts,
          sppPerFrame: sppPerCall,
          isMoving: false,
          denoiseMode: 2, // Raw unbiased!
          enableCaustics: false,
          skipDisplay: i < calls - 1,
        });
        if (i % 8 === 7) await sleepFrame();
      }
      renderer.gl.finish();

      const buf = renderer.readAccumBuffer();
      const ndBuf = opts.hitOnly ? renderer.readNormDepthBuffer() : null;
      const d = buf.data;
      const nd = ndBuf ? ndBuf.data : null;
      let sumY = 0;
      let sumY2 = 0;
      let count = 0;
      for (let i = 0; i < buf.width * buf.height; i++) {
        if (nd && nd[i * 4 + 3] <= 0.0) continue; // Only pixels hitting the test material!
        const w = d[i * 4 + 3];
        if (w > 0) {
          const y = d[i * 4 + 1] / w;
          sumY += y;
          sumY2 += y * y;
          count++;
        }
      }
      const meanY = sumY / Math.max(1, count);
      const variance = Math.max(0, sumY2 / Math.max(1, count) - meanY * meanY);
      return { meanY, stdDev: Math.sqrt(variance), count };
    }

    // =========================================================================
    // CHECK 1: White Furnace Energy Conservation (< 1% error per material)
    // =========================================================================
    const furnaceTests = [
      {
        name: 'White Furnace: Lambertian Diffuse (ρ=1.0)',
        mat: global.Scenes.matDiffuse(0, [1, 1, 1], 1.0),
        spp: 64,
      },
      {
        name: 'White Furnace: Rough Metal (α_r=0.25, Kulla-Conty)',
        mat: global.Scenes.matMetal(5, 0.25, [1, 1, 1]), // metalId 5 = ideal F===1
        spp: 128,
      },
      {
        name: 'White Furnace: Rough Metal (α_r=0.85, Kulla-Conty)',
        mat: global.Scenes.matMetal(5, 0.85, [1, 1, 1]),
        spp: 192,
      },
      {
        name: 'White Furnace: Rough Glass (α_r=0.25, n=BK7, Kulla-Conty)',
        mat: global.Scenes.matGlass(1, 0.25, 1.0, 0.0),
        spp: 192,
      },
      {
        name: 'White Furnace: Rough Glass (α_r=0.85, n=BK7, Kulla-Conty)',
        mat: global.Scenes.matGlass(1, 0.85, 1.0, 0.0),
        spp: 256,
      },
      {
        name: 'White Furnace: Thin-Film Soap Bubble (Airy R+T=1)',
        mat: global.Scenes.matSoapBubble(420.0, 260.0),
        spp: 128,
      },
    ];

    for (const ft of furnaceTests) {
      setStatus(`Running ${ft.name}...`);
      const wfScene = global.Scenes.buildWhiteFurnaceScene(ft.mat);
      const res = await accumulateMeanY(wfScene, wfScene.camera, 96, 96, ft.spp, {
        whiteFurnace: true,
        hitOnly: true,
        maxBounces: 32,
        samplingMode: 2,
      });
      const expected = 1.0;
      const measured = Number(res.meanY.toFixed(5));
      const errPct = Math.abs(res.meanY - expected) * 100.0;
      const pass = errPct <= 1.0;
      checks.push({
        name: ft.name,
        pass,
        measured,
        expected,
        errorText: `${errPct.toFixed(3)}%`,
        threshold: '≤ 1.00%',
        category: 'White Furnace',
      });
      setStatus(`Completed ${ft.name}: ${measured.toFixed(4)} (${errPct.toFixed(3)}%)`);
    }

    // =========================================================================
    // CHECK 2: Cornell Box NEE-only vs BSDF-only vs MIS (< 1% mean luminance diff)
    // =========================================================================
    setStatus('Running Cornell Box MIS / NEE / BSDF unbiased comparison...');
    const cbScene = global.Scenes.buildSceneById(1);
    const cbCam = { ...cbScene.camera, aperture: 0.0 };

    setStatus('Cornell Box (1/3): Rendering MIS...');
    const cbMIS = await accumulateMeanY(cbScene, cbCam, 128, 128, 256, {
      whiteFurnace: false,
      maxBounces: 10,
      samplingMode: 0, // MIS
    });

    setStatus('Cornell Box (2/3): Rendering NEE-only...');
    const cbNEE = await accumulateMeanY(cbScene, cbCam, 128, 128, 256, {
      whiteFurnace: false,
      maxBounces: 10,
      samplingMode: 1, // NEE-only
    });

    setStatus('Cornell Box (3/3): Rendering BSDF-only...');
    const cbBSDF = await accumulateMeanY(cbScene, cbCam, 128, 128, 512, {
      whiteFurnace: false,
      maxBounces: 10,
      samplingMode: 2, // BSDF-only (more samples to keep variance low)
    });

    const relNeeVsMis = (Math.abs(cbNEE.meanY - cbMIS.meanY) / Math.max(cbMIS.meanY, 1e-6)) * 100.0;
    const relBsdfVsMis = (Math.abs(cbBSDF.meanY - cbMIS.meanY) / Math.max(cbMIS.meanY, 1e-6)) * 100.0;
    const relNeeVsBsdf = (Math.abs(cbNEE.meanY - cbBSDF.meanY) / Math.max(cbBSDF.meanY, 1e-6)) * 100.0;

    checks.push({
      name: 'Cornell Box: NEE-only vs MIS Mean Luminance',
      pass: relNeeVsMis <= 1.0,
      measured: Number(cbNEE.meanY.toFixed(5)),
      expected: Number(cbMIS.meanY.toFixed(5)),
      errorText: `${relNeeVsMis.toFixed(3)}%`,
      threshold: '≤ 1.00%',
      category: 'Sampling Consistency',
    });
    checks.push({
      name: 'Cornell Box: BSDF-only vs MIS Mean Luminance',
      pass: relBsdfVsMis <= 1.0,
      measured: Number(cbBSDF.meanY.toFixed(5)),
      expected: Number(cbMIS.meanY.toFixed(5)),
      errorText: `${relBsdfVsMis.toFixed(3)}%`,
      threshold: '≤ 1.00%',
      category: 'Sampling Consistency',
    });
    checks.push({
      name: 'Cornell Box: NEE-only vs BSDF-only Mean Luminance',
      pass: relNeeVsBsdf <= 1.0,
      measured: Number(cbNEE.meanY.toFixed(5)),
      expected: Number(cbBSDF.meanY.toFixed(5)),
      errorText: `${relNeeVsBsdf.toFixed(3)}%`,
      threshold: '≤ 1.00%',
      category: 'Sampling Consistency',
    });

    details.push({
      label: 'Cornell Box Mean Luminance (CIE Y)',
      mis: cbMIS.meanY,
      nee: cbNEE.meanY,
      bsdf: cbBSDF.meanY,
    });

    // =========================================================================
    // CHECK 3: Prism Deviation Angle (450nm, 550nm, 650nm vs analytic <= 0.05 deg)
    // =========================================================================
    setStatus('Running Schott SF11 60° Prism Sellmeier Deviation Angle GPU Test...');
    const prismScene = global.Scenes.buildSceneById(2);
    renderer.loadScene(prismScene);
    await sleepFrame();

    const wavelengths = [450, 550, 650];
    for (const lam of wavelengths) {
      const expectedDeg = global.SpectralData.analyticPrismDeviationDeg(
        0, // Schott SF11
        lam,
        60.0,
        prismScene.prismMeta.thetaIncDeg
      );
      const gpuRes = renderer.runPrismDeviationGPU(prismScene, lam);
      const errDeg = Math.abs(gpuRes.meanDeg - expectedDeg);
      const pass = gpuRes.validRays === 64 && errDeg <= 0.05;
      checks.push({
        name: `Prism Deviation Angle (${lam}nm, SF11, A=60°, θ₁=${prismScene.prismMeta.thetaIncDeg}°)`,
        pass,
        measured: Number(gpuRes.meanDeg.toFixed(5)),
        expected: Number(expectedDeg.toFixed(5)),
        errorText: `${errDeg.toFixed(5)}°`,
        threshold: '≤ 0.050°',
        category: 'Sellmeier Dispersion',
      });
    }

    // =========================================================================
    // CHECK 4: Custom SAH BVH vs Brute-Force (10,000 rays on 131k+ triangle mesh)
    // =========================================================================
    setStatus('Building 131,000+ triangle mesh & SAH BVH for 10,000-ray verification...');
    const meshScene = global.Scenes.buildSceneById(5);
    const bvhStats = renderer.loadScene(meshScene);
    await sleepFrame();

    setStatus(`Tracing 10,000 rays (BVH vs Brute-Force over ${bvhStats.triCount.toLocaleString()} triangles)...`);
    const bvhRes = renderer.runBvhVsBruteForceGPU(meshScene.camera, 100);
    checks.push({
      name: `BVH vs Brute-Force (10,000 rays on ${bvhRes.triCount.toLocaleString()} triangles)`,
      pass: bvhRes.matches === bvhRes.totalRays,
      measured: bvhRes.matches,
      expected: bvhRes.totalRays,
      errorText: `${bvhRes.totalRays - bvhRes.matches} mismatch (max |Δt|=${bvhRes.maxDt.toExponential(2)})`,
      threshold: '10,000 / 10,000 exact',
      category: 'Acceleration Structure',
    });

    const elapsedMs = performance.now() - tStart;
    const allPass = checks.every((c) => c.pass);

    const result = {
      done: true,
      allPass,
      elapsedMs: Math.round(elapsedMs),
      bvhStats: {
        triCount: bvhStats.triCount,
        nodeCount: bvhStats.nodeCount,
        maxDepth: bvhStats.maxDepth,
        buildTimeMs: Number(bvhStats.buildTimeMs.toFixed(1)),
        bvhTraceMs: Number(bvhRes.bvhMs.toFixed(2)),
        bfTraceMs: Number(bvhRes.bfMs.toFixed(2)),
        speedup: Number((bvhRes.bfMs / Math.max(bvhRes.bvhMs, 0.01)).toFixed(1)),
      },
      checks: checks.map((c) => ({
        name: c.name,
        pass: c.pass,
        measured: c.measured,
        expected: c.expected,
        errorText: c.errorText,
        threshold: c.threshold,
        category: c.category,
      })),
    };

    // Expose exact required global verification object
    global.__verify = result;
    if (uiHooks && uiHooks.onComplete) uiHooks.onComplete(result);
    return result;
  }

  global.VerifySuite = {
    runVerificationSuite,
  };
})(window);
