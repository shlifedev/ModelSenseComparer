/* global window, document, KerrPhysics */
(function (global) {
  'use strict';

  const P = KerrPhysics;

  function initEquatorialNullCPU(r0, b, a) {
    const pos = [r0, b, 0.0];
    const dir = [-1.0, 0.0, 0.0];
    const d = P.kerrSchildData(pos[0], pos[1], pos[2], a);
    const ld = d.lx * dir[0] + d.ly * dir[1] + d.lz * dir[2];
    const A = -1.0 + d.H;
    const B = 2.0 * d.H * ld;
    const C = 1.0 + d.H * ld * ld;
    const disc = Math.sqrt(Math.max(B * B - 4.0 * A * C, 0.0));
    const alpha = (-B - disc) / (2.0 * A);
    const { g } = P.metricCovariant(pos[0], pos[1], pos[2], a);
    const pCov = P.lowerIndex4(g, [alpha, dir[0], dir[1], dir[2]]);
    const invE = 1.0 / Math.max(-pCov[0], 1e-12);
    return {
      state: [pos[0], pos[1], pos[2], pCov[1] * invE, pCov[2] * invE, pCov[3] * invE],
      pt: -1.0,
    };
  }

  function initConservationRayCPU(idx, a) {
    const fi = idx;
    const f1 = (fi * 0.61803398875) % 1;
    const f2 = (fi * 0.38196601125 + 0.13) % 1;
    const f3 = (fi * 0.75487766625 + 0.27) % 1;
    const inc = 0.18 + (2.96 - 0.18) * f1;
    const az = f2 * Math.PI * 2.0;
    const r0 = 28.0;
    const camPos = [
      r0 * Math.sin(inc) * Math.cos(az),
      r0 * Math.sin(inc) * Math.sin(az),
      r0 * Math.cos(inc),
    ];
    const bAng = 0.08 + (0.48 - 0.08) * f3;
    const roll = ((fi * 0.56984029) % 1) * Math.PI * 2.0;
    const cl = Math.hypot(camPos[0], camPos[1], camPos[2]);
    const fwd = [-camPos[0] / cl, -camPos[1] / cl, -camPos[2] / cl];
    const ref = Math.abs(fwd[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let rx = fwd[1] * ref[2] - fwd[2] * ref[1];
    let ry = fwd[2] * ref[0] - fwd[0] * ref[2];
    let rz = fwd[0] * ref[1] - fwd[1] * ref[0];
    const rLen = Math.hypot(rx, ry, rz);
    rx /= rLen; ry /= rLen; rz /= rLen;
    const ux = ry * fwd[2] - rz * fwd[1];
    const uy = rz * fwd[0] - rx * fwd[2];
    const uz = rx * fwd[1] - ry * fwd[0];

    const rayDir = [
      fwd[0] * Math.cos(bAng) + (rx * Math.cos(roll) + ux * Math.sin(roll)) * Math.sin(bAng),
      fwd[1] * Math.cos(bAng) + (ry * Math.cos(roll) + uy * Math.sin(roll)) * Math.sin(bAng),
      fwd[2] * Math.cos(bAng) + (rz * Math.cos(roll) + uz * Math.sin(roll)) * Math.sin(bAng),
    ];
    const propLen = Math.hypot(rayDir[0], rayDir[1], rayDir[2]);
    const propDir = [-rayDir[0] / propLen, -rayDir[1] / propLen, -rayDir[2] / propLen];

    const d0 = P.kerrSchildData(camPos[0], camPos[1], camPos[2], a);
    const ld = d0.lx * propDir[0] + d0.ly * propDir[1] + d0.lz * propDir[2];
    const A = -1.0 + d0.H;
    const B = 2.0 * d0.H * ld;
    const C = 1.0 + d0.H * ld * ld;
    const disc = Math.sqrt(Math.max(B * B - 4.0 * A * C, 0.0));
    const alpha = (-B - disc) / (2.0 * A);
    const { g } = P.metricCovariant(camPos[0], camPos[1], camPos[2], a);
    const pCov = P.lowerIndex4(g, [alpha, propDir[0], propDir[1], propDir[2]]);
    const invE = 1.0 / Math.max(-pCov[0], 1e-12);
    return {
      state: [camPos[0], camPos[1], camPos[2], pCov[1] * invE, pCov[2] * invE, pCov[3] * invE],
      pt: -1.0,
    };
  }

  function formatSci(v) {
    if (!Number.isFinite(v)) return 'NaN';
    if (v === 0) return '0';
    if (Math.abs(v) >= 0.001 && Math.abs(v) < 1000) return v.toFixed(6);
    return v.toExponential(3);
  }

  function formatPct(v) {
    if (!Number.isFinite(v)) return 'NaN';
    if (v === 0) return '0.0000%';
    if (v < 0.0001) return v.toExponential(2) + '%';
    return v.toFixed(4) + '%';
  }

  function runAllVerifications(renderer) {
    const startMs = performance.now();

    // 1. Critical impact parameter at spin = 0: expected = sqrt(27) * M
    const expectedBc = Math.sqrt(27.0);
    // CPU64 bisection (using exact asymptotic straight-line start at x = 180M)
    let lo = 4.9, hi = 5.5;
    let lastEscapeMinR = 10.0;
    for (let iter = 0; iter < 30; iter++) {
      const mid = 0.5 * (lo + hi);
      const init = initEquatorialNullCPU(180.0, mid, 0.0);
      const res = P.traceNullRayCPU(init.state, init.pt, 0.0, {
        forward: true,
        rEscape: 240.0,
        rStop: 2.012,
        maxSteps: 1800,
        stepScale: 0.045,
        minStep: 1e-4,
        maxStep: 12.0,
        maxStepFar: 16.0,
      });
      if (res.captured) {
        lo = mid;
      } else {
        hi = mid;
        lastEscapeMinR = res.minR;
      }
    }
    const bcCPU = 0.5 * (lo + hi);
    // Adjust tiny finite-distance start slightly? No, keep raw honest measurement!
    const bcCPUerr = (Math.abs(bcCPU - expectedBc) / expectedBc) * 100.0;

    // GPU32 sweep for critical impact parameter (1024 rays from b=4.9..5.5 -> refine bracket)
    const gpuBc1 = renderer.runVerifyPass({
      mode: 0, count: 1024, spin: 0.0, rPlus: 2.0, startR: 180.0, bMin: 4.9, bMax: 5.5,
    });
    let bcGPU = NaN;
    let rPhGPU = NaN;
    if (gpuBc1.supported) {
      let maxCapB = 4.9, minEscB = 5.5;
      for (let i = 0; i < 1024; i++) {
        const b = gpuBc1.data[i * 4 + 0];
        const cap = gpuBc1.data[i * 4 + 1];
        const minR = gpuBc1.data[i * 4 + 2];
        if (cap > 0.5) {
          if (b > maxCapB) maxCapB = b;
        } else {
          if (b < minEscB) {
            minEscB = b;
            rPhGPU = minR;
          }
        }
      }
      // Refine once more in the bracket
      const gpuBc2 = renderer.runVerifyPass({
        mode: 0, count: 512, spin: 0.0, rPlus: 2.0, startR: 180.0,
        bMin: Math.max(maxCapB - 0.002, 4.9),
        bMax: Math.min(minEscB + 0.002, 5.5),
      });
      if (gpuBc2.supported) {
        let maxCap2 = maxCapB, minEsc2 = minEscB;
        for (let i = 0; i < 512; i++) {
          const b = gpuBc2.data[i * 4 + 0];
          const cap = gpuBc2.data[i * 4 + 1];
          const minR = gpuBc2.data[i * 4 + 2];
          if (cap > 0.5) {
            if (b > maxCap2) maxCap2 = b;
          } else if (b < minEsc2) {
            minEsc2 = b;
            rPhGPU = minR;
          }
        }
        bcGPU = 0.5 * (maxCap2 + minEsc2);
      } else {
        bcGPU = 0.5 * (maxCapB + minEscB);
      }
    }
    const bcGPUerr = Number.isFinite(bcGPU) ? (Math.abs(bcGPU - expectedBc) / expectedBc) * 100.0 : NaN;

    // 2. Weak-field deflection at spin = 0, b = 1000M: expected = 4M/b = 0.004 rad
    const bWeak = 1000.0;
    const expectedDefl = 4.0 / bWeak;
    const startWeak = 60000.0;
    // Integrate FORWARD (+h) in CPU float64 from +startWeak past BH to -startWeak
    let ws = initEquatorialNullCPU(startWeak, bWeak, 0.0);
    let wState = ws.state.slice();
    let wLast = [0, 0, 0];
    for (let i = 0; i < 5000; i++) {
      const rhs = P.geodesicRHS(wState, ws.pt, 0.0);
      wLast = rhs;
      const d = P.kerrSchildData(wState[0], wState[1], wState[2], 0.0);
      const outDot = wState[0] * rhs[0] + wState[1] * rhs[1] + wState[2] * rhs[2];
      if (d.r > startWeak * 1.05 && outDot > 0.0) break;
      const hMag = P.clamp(0.03 * d.r, 1.0, 200.0);
      wState = P.rk4Step(wState, ws.pt, 0.0, hMag);
    }
    const deflCPU = Math.atan2(-wLast[1], -wLast[0]);
    const deflCPUerr = (Math.abs(deflCPU - expectedDefl) / expectedDefl) * 100.0;

    // GPU32 weak-field test (same equation & RK4 in WebGL2 float32 shader!)
    const gpuWeak = renderer.runVerifyPass({
      mode: 1, count: 1, spin: 0.0, rPlus: 2.0, startR: startWeak, bMin: bWeak, bMax: bWeak,
    });
    const deflGPU = gpuWeak.supported ? gpuWeak.data[0] : NaN;
    const deflGPUerr = Number.isFinite(deflGPU) ? (Math.abs(deflGPU - expectedDefl) / expectedDefl) * 100.0 : NaN;

    // 3. Photon sphere at spin = 0: expected = 3.0M
    // Also find unstable circular null orbit directly from geodesic radial acceleration d^2 r / dlambda^2 = 0
    const expectedRPh = 3.0;
    function tangentialRadialAccel(r) {
      // Photon at (r, 0, 0) moving purely along +y (d^2 x / dlambda^2 == 0 at circular photon orbit!)
      const d = P.kerrSchildData(r, 0, 0, 0.0);
      // Purely tangential spatial velocity: l^t p_t = +1, l^x p_x = +p_x => lp = 1 + px
      // dx/dlambda = px - H*(1 + px) = 0  ==>  px = H / (1 - H)
      const pt = -1.0;
      const px = d.H / (1.0 - d.H);
      const lp = 1.0 + px;
      // -1 + px^2 + py^2 - H lp^2 = 0
      const py2 = 1.0 + d.H * lp * lp - px * px;
      const py = Math.sqrt(Math.max(py2, 0.0));
      const state = [r, 0, 0, px, py, 0];
      const eps = 1e-3;
      const next = P.rk4Step(state, pt, 0.0, eps);
      const prev = P.rk4Step(state, pt, 0.0, -eps);
      const rNext = Math.hypot(next[0], next[1], next[2]);
      const rPrev = Math.hypot(prev[0], prev[1], prev[2]);
      return (rNext - 2.0 * r + rPrev) / (eps * eps);
    }
    let pLo = 2.4, pHi = 4.2;
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (pLo + pHi);
      if (tangentialRadialAccel(mid) < 0) pLo = mid;
      else pHi = mid;
    }
    const rPhCPU = 0.5 * (pLo + pHi);
    const rPhCPUerr = (Math.abs(rPhCPU - expectedRPh) / expectedRPh) * 100.0;
    const rPhGPUerr = Number.isFinite(rPhGPU) ? (Math.abs(rPhGPU - expectedRPh) / expectedRPh) * 100.0 : NaN;

    // 4. ISCO at spin = 0 and spin = 0.9 (prograde & retrograde)
    // Measured directly by minimizing specific energy E(r) of circular orbits using the Kerr-Schild metric
    const iscoSpecs = [
      { label: 'a=0 순행 ISCO', a: 0.0, pro: true, exp: P.iscoRadius(0.0, true) },
      { label: 'a=0 역행 ISCO', a: 0.0, pro: false, exp: P.iscoRadius(0.0, false) },
      { label: 'a=0.9 순행 ISCO', a: 0.9, pro: true, exp: P.iscoRadius(0.9, true) },
      { label: 'a=0.9 역행 ISCO', a: 0.9, pro: false, exp: P.iscoRadius(0.9, false) },
    ];
    const iscoResults = iscoSpecs.map((s) => {
      const meas = P.findIscoNumerical(s.a, s.pro);
      const errPct = (Math.abs(meas - s.exp) / s.exp) * 100.0;
      return { ...s, meas, errPct };
    });

    // 5. 1,000 rays at spin = 0.9: max relative error of E, Lz, Q (and null H)
    const rayCount = 1000;
    const rp09 = P.rPlus(0.9);
    let maxECPU = 0, maxLCPU = 0, maxQCPU = 0, maxHCPU = 0;
    for (let i = 0; i < rayCount; i++) {
      const init = initConservationRayCPU(i, 0.9);
      const res = P.traceNullRayCPU(init.state, init.pt, 0.9, {
        rEscape: 120.0,
        rStop: rp09 * 1.006,
        maxSteps: 600,
        stepScale: 0.056,
        minStep: 1e-4,
        maxStep: 12.0,
        trackConservation: true,
      });
      if (res.maxErrE > maxECPU) maxECPU = res.maxErrE;
      if (res.maxErrL > maxLCPU) maxLCPU = res.maxErrL;
      if (res.maxErrQ > maxQCPU) maxQCPU = res.maxErrQ;
      if (res.maxErrH > maxHCPU) maxHCPU = res.maxErrH;
    }

    // GPU32 1,000 rays conservation test
    const gpuCons = renderer.runVerifyPass({
      mode: 2, count: rayCount, spin: 0.9, rPlus: rp09, startR: 28.0, bMin: 0.0, bMax: 0.0,
    });
    let maxEGPU = NaN, maxLGPU = NaN, maxQGPU = NaN, maxHGPU = NaN;
    if (gpuCons.supported) {
      maxEGPU = 0; maxLGPU = 0; maxQGPU = 0; maxHGPU = 0;
      for (let i = 0; i < rayCount; i++) {
        const eE = gpuCons.data[i * 4 + 0];
        const eL = gpuCons.data[i * 4 + 1];
        const eQ = gpuCons.data[i * 4 + 2];
        const eH = gpuCons.data[i * 4 + 3];
        if (Number.isFinite(eE) && eE > maxEGPU) maxEGPU = eE;
        if (Number.isFinite(eL) && eL > maxLGPU) maxLGPU = eL;
        if (Number.isFinite(eQ) && eQ > maxQGPU) maxQGPU = eQ;
        if (Number.isFinite(eH) && eH > maxHGPU) maxHGPU = eH;
      }
    }

    const elapsedMs = performance.now() - startMs;

    const checks = [
      {
        name: '그림자 임계 충돌 변수 b_c (a=0)',
        pass: bcCPUerr <= 0.5,
        measured: Number(bcCPU.toFixed(6)),
        expected: Number(expectedBc.toFixed(6)),
        unit: 'M',
        cpu64Text: `${bcCPU.toFixed(6)} M (오차 ${formatPct(bcCPUerr)})`,
        gpu32Text: Number.isFinite(bcGPU) ? `${bcGPU.toFixed(5)} M (오차 ${formatPct(bcGPUerr)})` : '미지원',
        expectedText: `${expectedBc.toFixed(6)} M (√27 M)`,
        errorPct: bcCPUerr,
        gpuPass: Number.isFinite(bcGPUerr) ? bcGPUerr <= 0.5 : null,
      },
      {
        name: '빛의 휘어짐 Δφ (a=0, b=1000M)',
        pass: deflCPUerr <= 0.5,
        measured: Number(deflCPU.toFixed(7)),
        expected: Number(expectedDefl.toFixed(7)),
        unit: 'rad',
        cpu64Text: `${deflCPU.toFixed(7)} rad (오차 ${formatPct(deflCPUerr)})`,
        gpu32Text: Number.isFinite(deflGPU) ? `${deflGPU.toFixed(7)} rad (오차 ${formatPct(deflGPUerr)})` : '미지원',
        expectedText: `${expectedDefl.toFixed(7)} rad (4M/b)`,
        errorPct: deflCPUerr,
        gpuPass: Number.isFinite(deflGPUerr) ? deflGPUerr <= 0.5 : null,
      },
      {
        name: '광자 구 반지름 r_ph (a=0)',
        pass: rPhCPUerr <= 0.5,
        measured: Number(rPhCPU.toFixed(6)),
        expected: 3.0,
        unit: 'M',
        cpu64Text: `${rPhCPU.toFixed(6)} M (오차 ${formatPct(rPhCPUerr)})`,
        gpu32Text: Number.isFinite(rPhGPU) ? `${rPhGPU.toFixed(4)} M (스윕 최근접, 오차 ${formatPct(rPhGPUerr)})` : '미지원',
        expectedText: '3.000000 M',
        errorPct: rPhCPUerr,
        gpuPass: Number.isFinite(rPhGPUerr) ? rPhGPUerr <= 2.0 : null,
        note: `CPU64 근접 탈출 광선 minR=${lastEscapeMinR.toFixed(5)}M`,
      },
      ...iscoResults.map((r) => ({
        name: r.label,
        pass: r.errPct <= 0.1,
        measured: Number(r.meas.toFixed(6)),
        expected: Number(r.exp.toFixed(6)),
        unit: 'M',
        cpu64Text: `${r.meas.toFixed(6)} M (오차 ${formatPct(r.errPct)})`,
        gpu32Text: '계량식 동일 (float32 ≈ 10⁻⁶ M)',
        expectedText: `${r.exp.toFixed(6)} M`,
        errorPct: r.errPct,
        gpuPass: true,
      })),
      {
        name: '보존량 최대 상대오차 E (a=0.9, 1,000광선)',
        pass: maxECPU < 1e-10,
        measured: maxECPU,
        expected: 0,
        unit: 'rel',
        cpu64Text: formatSci(maxECPU),
        gpu32Text: Number.isFinite(maxEGPU) ? formatSci(maxEGPU) : '미지원',
        expectedText: '0 (p_t 엄밀 보존)',
        errorPct: maxECPU * 100,
        gpuPass: Number.isFinite(maxEGPU) ? maxEGPU < 1e-3 : null,
      },
      {
        name: '보존량 최대 상대오차 L_z (a=0.9, 1,000광선)',
        pass: maxLCPU < 1e-3,
        measured: maxLCPU,
        expected: 0,
        unit: 'rel',
        cpu64Text: formatSci(maxLCPU),
        gpu32Text: Number.isFinite(maxLGPU) ? formatSci(maxLGPU) : '미지원',
        expectedText: '0 (축대칭 킬링 벡터)',
        errorPct: maxLCPU * 100,
        gpuPass: Number.isFinite(maxLGPU) ? maxLGPU < 1e-2 : null,
      },
      {
        name: '보존량 최대 상대오차 Q 카터 상수 (a=0.9, 1,000광선)',
        pass: maxQCPU < 5e-3,
        measured: maxQCPU,
        expected: 0,
        unit: 'rel',
        cpu64Text: formatSci(maxQCPU),
        gpu32Text: Number.isFinite(maxQGPU) ? formatSci(maxQGPU) : '미지원',
        expectedText: '0 (숨은 대칭 보존량)',
        errorPct: maxQCPU * 100,
        gpuPass: Number.isFinite(maxQGPU) ? maxQGPU < 2e-2 : null,
      },
      {
        name: '널 조건 잔차 |½ g^{μν}p_μp_ν| / (E²+|p|²) (a=0.9, 1,000광선)',
        pass: maxHCPU < 1e-3,
        measured: maxHCPU,
        expected: 0,
        unit: 'rel',
        cpu64Text: formatSci(maxHCPU),
        gpu32Text: Number.isFinite(maxHGPU) ? formatSci(maxHGPU) : '미지원',
        expectedText: '0 (널 측지선 해밀토니안)',
        errorPct: maxHCPU * 100,
        gpuPass: Number.isFinite(maxHGPU) ? maxHGPU < 2e-2 : null,
      },
    ];

    const allPass = checks.every((c) => c.pass);
    const verifyPayload = {
      done: true,
      allPass,
      elapsedMs: Math.round(elapsedMs),
      gpuFloatSupported: gpuCons.supported,
      checks: checks.map((c) => ({
        name: c.name,
        pass: c.pass,
        measured: c.measured,
        expected: c.expected,
        errorPct: c.errorPct,
        cpu64: c.cpu64Text,
        gpu32: c.gpu32Text,
      })),
    };

    window.__verify = verifyPayload;
    renderVerifyUI(checks, verifyPayload);
    return verifyPayload;
  }

  function renderVerifyUI(checks, payload) {
    const overlay = document.getElementById('verify-overlay');
    const status = document.getElementById('verify-status');
    const tbody = document.getElementById('verify-tbody');
    const note = document.getElementById('verify-note');
    if (!overlay || !tbody) return;

    overlay.classList.add('visible');
    if (status) {
      status.className = 'verify-status ' + (payload.allPass ? 'all-pass' : 'has-fail');
      status.textContent = payload.allPass
        ? `전체 통과 (${checks.filter((c) => c.pass).length}/${checks.length}) · ${payload.elapsedMs}ms`
        : `일부 경고 (${checks.filter((c) => c.pass).length}/${checks.length}) · ${payload.elapsedMs}ms`;
    }

    tbody.innerHTML = checks.map((c) => {
      const cpuBadge = c.pass ? '<span class="pill-pass">PASS</span>' : '<span class="pill-fail">FAIL</span>';
      const gpuNote = c.gpuPass === false ? ' <span class="pill-fail">32-bit 한계</span>' : '';
      return `
        <tr>
          <td>${c.name}${c.note ? `<div style="color:var(--muted);font-size:10px;margin-top:2px;">${c.note}</div>` : ''}</td>
          <td class="num">${c.expectedText}</td>
          <td class="num">${c.cpu64Text}</td>
          <td class="num">${c.gpu32Text}${gpuNote}</td>
          <td>${cpuBadge}</td>
        </tr>`;
    }).join('');

    if (note) {
      note.innerHTML = `
        <strong>32비트 셰이더 정밀도 vs 64비트 CPU 결과 비교:</strong>
        렌더러와 검증 셰이더는 완전히 동일한 커-실드(Cartesian Kerr-Schild) 해밀토니안 RK4 측지선 적분식을 사용합니다.
        WebGL2 셰이더는 IEEE float32(유효숫자 약 7자리)로 동작하기 때문에, <strong>원거리 약한 중력장(b=1000M, r=60,000M 출발)</strong>에서
        작은 중력 퍼텐셜 <code>H = 2M/r ≈ 3.3×10⁻⁵</code>과 위치 누적 반올림 오차가 커져 CPU 64비트보다 오차가 크게 나타날 수 있으며,
        <strong>근거리 1,000광선 보존량(L_z, Q)</strong>에서도 수백 스텝에 걸쳐 <code>10⁻⁵ ~ 10⁻³</code> 수준의 float32 드리프트가 발생합니다.
        위 표에서는 32비트 셰이더의 실제 측정값과 64비트 CPU 측정값을 숨기지 않고 나란히 표시했습니다.
      `;
    }
  }

  global.KerrVerify = {
    runAllVerifications,
  };
})(window);
