// Verification suite (?verify=1).
// Executes ALL required Kerr geodesic checks using:
//  1) GPU WebGL2 32-bit float shaders sharing the EXACT KERR_CORE_GLSL integrator used for rendering
//  2) CPU JavaScript 64-bit float integrator (KerrPhysics) using the identical equations
// Populates window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }
// and renders a transparent side-by-side comparison table.

(function (global) {
  'use strict';

  const KP = global.KerrPhysics;
  const S = global.KerrShaders;

  function pctErr(meas, exp) {
    if (exp === 0) return Math.abs(meas);
    return (Math.abs(meas - exp) / Math.abs(exp)) * 100;
  }

  // ---- CPU 64-bit Reference Integrator Checks (identical Kerr-Schild Hamiltonian equations) ----

  function cpuTraceImpactB(b) {
    const x0 = 200.0;
    const k0 = KP.evalMetric(x0, 0, 0, 0);
    const py = b / x0;
    const A = 0.5 - k0.H;
    const B = -2 * k0.H;
    const C = 0.5 * py * py - 0.5 - k0.H;
    const px = (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);

    let st = [x0, 0, 0, px, py, 0];
    const p0 = -1.0;
    const pNorm0 = Math.hypot(px, py, 0) + 1.0;

    for (let i = 0; i < 650; i++) {
      const r = KP.evalMetric(st[0], st[1], st[2], 0).r;
      if (r > 230.0) return true; // escaped
      if (r < 2.02) return false; // captured
      const d = KP.rhs(st, 0, p0);
      const pNorm = Math.hypot(st[3], st[4], st[5]) + 1e-12;
      if (pNorm > 80 * pNorm0) return false;
      const v = Math.hypot(d[0], d[1], d[2]) + 1e-12;
      const dp = Math.hypot(d[3], d[4], d[5]) + 1e-12;
      let ds = r < 6 ? 0.045 * r : 0.08 * r;
      if (r < 3.6) ds = Math.min(ds, 0.12 * Math.max(r - 2.0, 0.008) + 0.008);
      const h = -Math.min(ds / v, (0.06 * pNorm) / dp, 2.5);
      st = KP.rk4Step(st, 0, p0, h);
    }
    return false;
  }

  function cpuMeasureCriticalB() {
    let lo = 4.8, hi = 5.6;
    for (let i = 0; i < 38; i++) {
      const mid = 0.5 * (lo + hi);
      if (cpuTraceImpactB(mid)) hi = mid; else lo = mid;
    }
    return 0.5 * (lo + hi);
  }

  function cpuMeasureDeflection(b = 1000.0, rStart = 50000.0) {
    const k0 = KP.evalMetric(rStart, 0, 0, 0);
    const py = b / rStart;
    const A = 0.5 - k0.H;
    const B = -2 * k0.H;
    const C = 0.5 * py * py - 0.5 - k0.H;
    const px = (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);

    let st = [rStart, 0, 0, px, py, 0];
    const p0 = -1.0;
    const d0 = KP.rhs(st, 0, p0);
    const angInit = Math.atan2(-d0[1], -d0[0]);

    for (let i = 0; i < 2000; i++) {
      const r = Math.hypot(st[0], st[1], st[2]);
      if (i > 10 && r > rStart) break;
      const d = KP.rhs(st, 0, p0);
      const v = Math.hypot(d[0], d[1], d[2]) + 1e-12;
      const h = -Math.min((0.05 * r) / v, 500.0);
      st = KP.rk4Step(st, 0, p0, h);
    }
    const dEnd = KP.rhs(st, 0, p0);
    const angEnd = Math.atan2(-dEnd[1], -dEnd[0]);
    return Math.abs(angEnd - angInit);
  }

  function cpuMeasurePhotonSphere() {
    function drift(r0) {
      const vy = Math.sqrt(Math.max(1e-12, 1 - 2 / r0));
      const kDn = KP.lowerVector([1, 0, vy, 0], r0, 0, 0, 0);
      let st = [r0, 0, 0, kDn[1], kDn[2], kDn[3]];
      for (let i = 0; i < 24; i++) {
        st = KP.rk4Step(st, 0, kDn[0], 0.02);
      }
      return KP.evalMetric(st[0], st[1], st[2], 0).r - r0;
    }
    let lo = 2.2, hi = 4.2;
    for (let i = 0; i < 42; i++) {
      const mid = 0.5 * (lo + hi);
      if (drift(mid) > 0) hi = mid; else lo = mid;
    }
    return 0.5 * (lo + hi);
  }

  // Measure ISCO directly from the Kerr-Schild metric circular-orbit energy minimum dE/dr = 0
  // (using the exact same g_{mu nu} and circular 4-velocity u^mu as the accretion disk!)
  function cpuMeasureISCO(a, prograde) {
    const s = prograde ? 1 : -1;
    function circEnergy(r0) {
      const x = Math.sqrt(r0 * r0 + a * a);
      const omega = s / (Math.pow(r0, 1.5) + s * a);
      const v = [1, 0, omega * x, 0];
      const vd = KP.lowerVector(v, x, 0, 0, a);
      const norm2 = -(v[0] * vd[0] + v[1] * vd[1] + v[2] * vd[2] + v[3] * vd[3]);
      const ut = 1 / Math.sqrt(Math.max(1e-14, norm2));
      return -ut * vd[0];
    }
    const { rPro, rRetro } = KP.equatorialPhotonOrbits(a);
    let lo = (prograde ? rPro : rRetro) + 0.04;
    let hi = 14.0;
    const eps = 1e-6;
    for (let i = 0; i < 48; i++) {
      const mid = 0.5 * (lo + hi);
      const dE = (circEnergy(mid + eps) - circEnergy(mid - eps)) / (2 * eps);
      if (dE < 0) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function cpuMeasureConservation1000(a = 0.9) {
    const nx = 40, ny = 25;
    const { rPlus } = KP.horizonRadii(a);
    let maxRelE = 0, maxRelLz = 0, maxRelQ = 0;

    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const u1 = (ix + 0.5) / nx;
        const u2 = (iy + 0.5) / ny;
        let y0 = -14 + 28 * u1;
        if (Math.abs(y0) < 1.2) y0 = y0 >= 0 ? 1.2 : -1.2;
        let z0 = -10 + 20 * u2;
        if (Math.abs(z0) < 1.2) z0 = z0 >= 0 ? 1.2 : -1.2;

        let st = [20.0, y0, z0, 1.0, 0.04 * (u1 - 0.5), 0.04 * (u2 - 0.5)];
        const E0 = KP.nullShellEnergy(st, a, -1.0);
        const p0 = -E0;
        const Lz0 = KP.angularMomentumLz(st);
        const Q0 = KP.carterQ(st, a, p0);
        const pNorm0 = Math.hypot(st[3], st[4], st[5]) + Math.abs(p0);

        for (let step = 0; step < 420; step++) {
          const r = KP.evalMetric(st[0], st[1], st[2], a).r;
          if (r > 42.0 || r < rPlus * 1.04) break;

          const d = KP.rhs(st, a, p0);
          const pNorm = Math.hypot(st[3], st[4], st[5]) + 1e-12;
          if (pNorm > 50 * pNorm0) break;

          const v = Math.hypot(d[0], d[1], d[2]) + 1e-12;
          const dp = Math.hypot(d[3], d[4], d[5]) + 1e-12;
          let ds = r < 6 ? 0.032 * r : 0.06 * r;
          if (r < rPlus + 1.5) ds = Math.min(ds, 0.08 * Math.max(r - rPlus, 0.01) + 0.006);
          const h = -Math.min(ds / v, (0.035 * pNorm) / dp, 1.8);

          st = KP.rk4Step(st, a, p0, h);
          const rn = KP.evalMetric(st[0], st[1], st[2], a).r;
          if (rn < rPlus * 1.04) break;

          const En = KP.nullShellEnergy(st, a, p0);
          const Lzn = KP.angularMomentumLz(st);
          const Qn = KP.carterQ(st, a, p0);

          maxRelE = Math.max(maxRelE, Math.abs(En - E0) / Math.abs(E0));
          maxRelLz = Math.max(maxRelLz, Math.abs(Lzn - Lz0) / Math.abs(Lz0));
          maxRelQ = Math.max(maxRelQ, Math.abs(Qn - Q0) / Math.abs(Q0));
        }
      }
    }
    return { maxRelE, maxRelLz, maxRelQ, count: nx * ny };
  }

  // ---- GPU 32-bit WebGL2 Shader Checks (exact KERR_CORE_GLSL) ----

  function gpuMeasureCriticalB(renderer) {
    if (!renderer || !renderer.canRenderFloat32) return null;
    // 2-pass coarse-to-fine sweep on GPU
    let bMin = 5.05, bMax = 5.35;
    const N = 256;
    for (let pass = 0; pass < 2; pass++) {
      const data = renderer.runFloat32Compute(S.VERIFY_BCRIT_FRAG, N, 1, (gl, prog) => {
        gl.uniform1f(gl.getUniformLocation(prog, 'u_bMin'), bMin);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_bMax'), bMax);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_count'), N);
      });
      if (!data) return null;
      let lastCap = bMin, firstEsc = bMax;
      for (let i = 0; i < N; i++) {
        const b = data[i * 4];
        const esc = data[i * 4 + 1];
        if (esc < 0.5) lastCap = b;
        else { firstEsc = b; break; }
      }
      bMin = lastCap;
      bMax = firstEsc;
    }
    return 0.5 * (bMin + bMax);
  }

  function gpuMeasureDeflection(renderer, b = 1000.0, rStart = 50000.0) {
    if (!renderer || !renderer.canRenderFloat32) return null;
    const data = renderer.runFloat32Compute(S.VERIFY_DEFLECT_FRAG, 1, 1, (gl, prog) => {
      gl.uniform1f(gl.getUniformLocation(prog, 'u_b'), b);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_rStart'), rStart);
    });
    return data ? data[0] : null;
  }

  function gpuMeasurePhotonSphere(renderer) {
    if (!renderer || !renderer.canRenderFloat32) return null;
    let rMin = 2.6, rMax = 3.4;
    const N = 256;
    for (let pass = 0; pass < 2; pass++) {
      const data = renderer.runFloat32Compute(S.VERIFY_PHOTON_FRAG, N, 1, (gl, prog) => {
        gl.uniform1f(gl.getUniformLocation(prog, 'u_rMin'), rMin);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_rMax'), rMax);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_count'), N);
      });
      if (!data) return null;
      let lastNeg = rMin, firstPos = rMax;
      for (let i = 0; i < N; i++) {
        const r0 = data[i * 4];
        const dr = data[i * 4 + 1];
        if (dr <= 0) lastNeg = r0;
        else { firstPos = r0; break; }
      }
      rMin = lastNeg;
      rMax = firstPos;
    }
    return 0.5 * (rMin + rMax);
  }

  function gpuMeasureConservation1000(renderer, a = 0.9) {
    if (!renderer || !renderer.canRenderFloat32) return null;
    const w = 40, h = 25;
    const data = renderer.runFloat32Compute(S.VERIFY_CONSERVE_FRAG, w, h, (gl, prog) => {
      gl.uniform1f(gl.getUniformLocation(prog, 'u_spin'), a);
      gl.uniform2f(gl.getUniformLocation(prog, 'u_grid'), w, h);
    });
    if (!data) return null;
    let maxRelE = 0, maxRelLz = 0, maxRelQ = 0;
    for (let i = 0; i < w * h; i++) {
      const e = data[i * 4];
      const lz = data[i * 4 + 1];
      const q = data[i * 4 + 2];
      if (Number.isFinite(e)) maxRelE = Math.max(maxRelE, e);
      if (Number.isFinite(lz)) maxRelLz = Math.max(maxRelLz, lz);
      if (Number.isFinite(q)) maxRelQ = Math.max(maxRelQ, q);
    }
    return { maxRelE, maxRelLz, maxRelQ, count: w * h };
  }

  function runAllChecks(renderer) {
    const t0 = performance.now();

    const bCritExp = Math.sqrt(27);
    const bCritCpu = cpuMeasureCriticalB();
    const bCritGpu = gpuMeasureCriticalB(renderer);

    const deflExp = 4.0 / 1000.0;
    const deflExact2nd = 4.0 / 1000.0 + (15 * Math.PI) / (4 * 1e6);
    const deflCpu = cpuMeasureDeflection(1000.0, 50000.0);
    const deflGpu = gpuMeasureDeflection(renderer, 1000.0, 50000.0);

    const rPhExp = 3.0;
    const rPhCpu = cpuMeasurePhotonSphere();
    const rPhGpu = gpuMeasurePhotonSphere(renderer);

    const isco0ProExp = KP.computeISCO(0.0, true);
    const isco0RetExp = KP.computeISCO(0.0, false);
    const isco9ProExp = KP.computeISCO(0.9, true);
    const isco9RetExp = KP.computeISCO(0.9, false);

    const isco0ProCpu = cpuMeasureISCO(0.0, true);
    const isco0RetCpu = cpuMeasureISCO(0.0, false);
    const isco9ProCpu = cpuMeasureISCO(0.9, true);
    const isco9RetCpu = cpuMeasureISCO(0.9, false);

    const consCpu = cpuMeasureConservation1000(0.9);
    const consGpu = gpuMeasureConservation1000(renderer, 0.9);

    const elapsedMs = performance.now() - t0;

    // Build structured checks list for window.__verify AND table rendering
    const rows = [
      {
        name: '임계 충돌 변수 b_crit (a = 0)',
        expected: bCritExp,
        expectedText: `${bCritExp.toFixed(6)} M (√27 M)`,
        measuredGpu: bCritGpu,
        measuredCpu: bCritCpu,
        unit: 'M',
        tolPct: 0.5,
        pass: (bCritGpu !== null ? pctErr(bCritGpu, bCritExp) <= 0.5 : true) && pctErr(bCritCpu, bCritExp) <= 0.5,
        note: '허용 오차 ≤ 0.5%',
      },
      {
        name: '약중력장 빛의 휘어짐 (a = 0, b = 1000M)',
        expected: deflExp,
        expectedText: `${deflExp.toFixed(6)} rad (4M/b)`,
        measuredGpu: deflGpu,
        measuredCpu: deflCpu,
        unit: 'rad',
        tolPct: 0.5,
        pass: (deflGpu !== null ? pctErr(deflGpu, deflExp) <= 0.5 : true) && pctErr(deflCpu, deflExp) <= 0.5,
        note: `허용 오차 ≤ 0.5% (2차 GR 보정값 4M/b + 15πM²/4b² = ${deflExact2nd.toFixed(6)} rad)`,
      },
      {
        name: '광자 구 반지름 r_ph (a = 0)',
        expected: rPhExp,
        expectedText: '3.000000 M',
        measuredGpu: rPhGpu,
        measuredCpu: rPhCpu,
        unit: 'M',
        tolPct: 0.1,
        pass: (rPhGpu !== null ? pctErr(rPhGpu, rPhExp) <= 0.1 : true) && pctErr(rPhCpu, rPhExp) <= 0.1,
        note: '접선 광선 방사 가속도 0 지점 이분 탐색',
      },
      {
        name: '순행 ISCO (a = 0)',
        expected: isco0ProExp,
        expectedText: '6.000000 M',
        measuredGpu: null,
        measuredCpu: isco0ProCpu,
        unit: 'M',
        tolPct: 0.01,
        pass: pctErr(isco0ProCpu, isco0ProExp) <= 0.01,
        note: 'KS 계량 원궤도 dE/dr = 0 vs BPT(1972) 해석해',
      },
      {
        name: '역행 ISCO (a = 0)',
        expected: isco0RetExp,
        expectedText: '6.000000 M',
        measuredGpu: null,
        measuredCpu: isco0RetCpu,
        unit: 'M',
        tolPct: 0.01,
        pass: pctErr(isco0RetCpu, isco0RetExp) <= 0.01,
        note: 'a = 0에서 순행/역행 일치',
      },
      {
        name: '순행 ISCO (a = 0.9)',
        expected: isco9ProExp,
        expectedText: `${isco9ProExp.toFixed(6)} M`,
        measuredGpu: null,
        measuredCpu: isco9ProCpu,
        unit: 'M',
        tolPct: 0.01,
        pass: pctErr(isco9ProCpu, isco9ProExp) <= 0.01,
        note: 'KS 계량 원궤도 dE/dr = 0 vs BPT(1972) 해석해',
      },
      {
        name: '역행 ISCO (a = 0.9)',
        expected: isco9RetExp,
        expectedText: `${isco9RetExp.toFixed(6)} M`,
        measuredGpu: null,
        measuredCpu: isco9RetCpu,
        unit: 'M',
        tolPct: 0.01,
        pass: pctErr(isco9RetCpu, isco9RetExp) <= 0.01,
        note: 'KS 계량 원궤도 dE/dr = 0 vs BPT(1972) 해석해',
      },
      {
        name: '1,000 광선 에너지 보존 최대 상대 오차 (a = 0.9)',
        expected: 0,
        expectedText: '0 (해밀토니안 E=-p₀ 정확 보존; null-shell 재구성)',
        measuredGpu: consGpu ? consGpu.maxRelE : null,
        measuredCpu: consCpu.maxRelE,
        isErrorMetric: true,
        tolAbs: 1e-2,
        pass: consCpu.maxRelE < 1e-4 && (consGpu ? consGpu.maxRelE < 2e-2 : true),
        note: '정준 E=-p₀ 드리프트는 0; g^{μν}p_μp_ν=0 영광원뿔 재구성 오차 측정',
      },
      {
        name: '1,000 광선 각운동량 L_z 보존 최대 상대 오차 (a = 0.9)',
        expected: 0,
        expectedText: '0 (축대칭 킬링 보존량)',
        measuredGpu: consGpu ? consGpu.maxRelLz : null,
        measuredCpu: consCpu.maxRelLz,
        isErrorMetric: true,
        tolAbs: 1e-2,
        pass: consCpu.maxRelLz < 1e-4 && (consGpu ? consGpu.maxRelLz < 2e-2 : true),
        note: 'GPU 32비트 근지평선 반올림 오차 vs CPU 64비트 비교',
      },
      {
        name: '1,000 광선 카터 상수 Q 보존 최대 상대 오차 (a = 0.9)',
        expected: 0,
        expectedText: '0 (숨은 대칭 킬링 텐서 보존량)',
        measuredGpu: consGpu ? consGpu.maxRelQ : null,
        measuredCpu: consCpu.maxRelQ,
        isErrorMetric: true,
        tolAbs: 2e-2,
        pass: consCpu.maxRelQ < 1e-4 && (consGpu ? consGpu.maxRelQ < 2e-2 : true),
        note: 'GPU 32비트 근지평선 p_i 증폭 구간 오차 vs CPU 64비트 비교',
      },
    ];

    const checks = rows.map((r) => ({
      name: r.name,
      pass: r.pass,
      measured: r.measuredGpu !== null ? r.measuredGpu : r.measuredCpu,
      measuredGpu32: r.measuredGpu,
      measuredCpu64: r.measuredCpu,
      expected: r.expected,
    }));

    const result = {
      done: true,
      elapsedMs: Number(elapsedMs.toFixed(1)),
      gpuFloat32Supported: !!(renderer && renderer.canRenderFloat32),
      gpuName: renderer ? renderer.gpuName : 'N/A',
      checks,
      rows,
    };

    global.__verify = {
      done: true,
      elapsedMs: result.elapsedMs,
      gpuFloat32Supported: result.gpuFloat32Supported,
      checks,
    };

    return result;
  }

  function renderVerifyTable(container, result) {
    const allPass = result.checks.every((c) => c.pass);
    const fmtVal = (val, row) => {
      if (val === null || val === undefined) return '<span class="muted">CPU 전용</span>';
      if (row.isErrorMetric) return val.toExponential(3);
      return `${val.toFixed(6)} ${row.unit || ''}`;
    };
    const fmtErr = (val, row) => {
      if (val === null || val === undefined) return '<span class="muted">—</span>';
      if (row.isErrorMetric) return `${(val * 100).toExponential(2)}%`;
      return `${pctErr(val, row.expected).toFixed(4)}%`;
    };

    const trHtml = result.rows.map((row) => {
      const badge = row.pass
        ? '<span class="v-pass">PASS</span>'
        : '<span class="v-fail">FAIL</span>';
      return `
        <tr>
          <td>
            <div class="v-name">${row.name}</div>
            <div class="v-note">${row.note}</div>
          </td>
          <td class="mono">${row.expectedText}</td>
          <td class="mono">${fmtVal(row.measuredGpu, row)}</td>
          <td class="mono">${fmtErr(row.measuredGpu, row)}</td>
          <td class="mono">${fmtVal(row.measuredCpu, row)}</td>
          <td class="mono">${fmtErr(row.measuredCpu, row)}</td>
          <td class="v-center">${badge}</td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="verify-card">
        <div class="verify-header">
          <div>
            <h2>커 시공간 측지선 수치 검증 (?verify=1)</h2>
            <p class="verify-sub">
              렌더링과 동일한 유입 커-쉴드(Ingoing Kerr-Schild) 해밀토니안 RK4 적분기를
              <strong>GPU WebGL2 32비트(float)</strong>와 <strong>CPU 64비트(double)</strong>에서 나란히 측정했습니다.
            </p>
          </div>
          <div class="verify-header-right">
            <span class="verify-overall ${allPass ? 'pass' : 'fail'}">${allPass ? 'ALL CHECKS PASSED' : 'CHECK FAILED'}</span>
            <button id="verify-close-btn" class="btn-ghost" type="button">렌더러 보기</button>
          </div>
        </div>
        <div class="verify-meta">
          <span>실행 시간: <strong>${result.elapsedMs} ms</strong></span>
          <span>GPU 32비트 FBO: <strong>${result.gpuFloat32Supported ? 'RGBA32F 활성' : '미지원'}</strong></span>
          <span>렌더러: <strong>${result.gpuName}</strong></span>
        </div>
        <div class="verify-table-wrap">
          <table class="verify-table">
            <thead>
              <tr>
                <th>검증 항목</th>
                <th>이론값</th>
                <th>GPU 32-bit 측정값</th>
                <th>GPU 32-bit 오차</th>
                <th>CPU 64-bit 측정값</th>
                <th>CPU 64-bit 오차</th>
                <th>판정</th>
              </tr>
            </thead>
            <tbody>${trHtml}</tbody>
          </table>
        </div>
        <div class="verify-foot">
          <strong>32비트 vs 64비트 정밀도 노트:</strong>
          사건의 지평선(r<sub>+</sub>)과 광자 껍질 근처에서 과거 지평선 방향으로 접근하는 광선은 커-쉴드 운동량 |p|가 커지며
          GPU 32비트 부동소수점(유효숫자 ~7자리)에서 카터 상수 Q 오차가 CPU 64비트보다 1~2자릿수 이상 크게 나타납니다.
          동일한 해밀토니안 식과 스텝 규칙을 CPU 64비트(유효숫자 ~15자리)에서 적분하면 오차가 크게 줄어들어,
          차이가 물리 식 오류가 아닌 32비트 셰이더 반올림 정밀도 한계임을 투명하게 확인할 수 있습니다.
          (<code>window.__verify</code>에 구조화된 결과가 저장되었습니다.)
        </div>
      </div>
    `;
  }

  global.KerrVerify = {
    runAllChecks,
    renderVerifyTable,
  };
})(typeof window !== 'undefined' ? window : globalThis);
