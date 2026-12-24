/* global window, document, KerrPhysics */
(function (global) {
  'use strict';

  const P = KerrPhysics;

  function renderShadowDiagram(spin, thetaDeg) {
    const svg = document.getElementById('shadow-diagram');
    if (!svg) return;

    const W = 288, H = 170;
    const cx = W * 0.5, cy = H * 0.5;
    const scale = 12.6; // pixels per M

    const schw = P.kerrShadowCurve(0.0, 90.0, 120);
    const kerr = P.kerrShadowCurve(spin, thetaDeg, 180);

    const toPath = (pts) => {
      if (!pts.length) return '';
      return pts.map((p, i) => {
        const x = (cx + p.alpha * scale).toFixed(2);
        const y = (cy - p.beta * scale).toFixed(2);
        return (i === 0 ? 'M' : 'L') + x + ',' + y;
      }).join(' ') + ' Z';
    };

    const schwPath = toPath(schw.points);
    const kerrPath = toPath(kerr.points);

    // Axis ticks
    const gridLines = [];
    for (let m = -8; m <= 8; m += 2) {
      const gx = (cx + m * scale).toFixed(1);
      gridLines.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="rgba(168,200,255,0.06)" />`);
    }
    for (let m = -6; m <= 6; m += 2) {
      const gy = (cy - m * scale).toFixed(1);
      gridLines.push(`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="rgba(168,200,255,0.06)" />`);
    }

    svg.innerHTML = `
      ${gridLines.join('')}
      <line x1="0" y1="${cy}" x2="${W}" y2="${cy}" stroke="rgba(168,200,255,0.2)" stroke-dasharray="3 3" />
      <line x1="${cx}" y1="0" x2="${cx}" y2="${H}" stroke="rgba(168,200,255,0.2)" stroke-dasharray="3 3" />
      <path d="${schwPath}" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.3" stroke-dasharray="4 3" />
      <path d="${kerrPath}" fill="rgba(122,184,255,0.12)" stroke="#7ab8ff" stroke-width="2" />
      <circle cx="${(cx + kerr.centerShift * scale).toFixed(2)}" cy="${cy}" r="3" fill="#ffbe73" />
      <text x="10" y="16" fill="rgba(220,234,255,0.7)" font-size="10" font-family="ui-monospace, monospace">α (좌: 순행 / 우: 역행)</text>
      <text x="10" y="${H - 8}" fill="rgba(255,255,255,0.5)" font-size="9.5" font-family="ui-monospace, monospace">점선: a=0 (√27M) · 실선: 현재 커 곡선</text>
    `;

    // Update numeric stats
    const elShift = document.getElementById('stat-shift');
    const elPro = document.getElementById('stat-rpro');
    const elRetro = document.getElementById('stat-rretro');
    if (elShift) elShift.textContent = (kerr.centerShift >= 0 ? '+' : '') + kerr.centerShift.toFixed(2) + 'M';
    if (elPro) elPro.textContent = kerr.rPhPro.toFixed(2) + 'M';
    if (elRetro) elRetro.textContent = kerr.rPhRetro.toFixed(2) + 'M';

    // Dynamic Korean explanation
    const elText = document.getElementById('shadow-explain-text');
    if (elText) {
      const sinT = Math.sin((thetaDeg * Math.PI) / 180.0);
      if (spin < 0.05) {
        elText.textContent =
          '회전이 거의 없어(a* ≈ 0) 모든 방향의 광자 궤도가 r = 3.00M으로 대칭입니다. 시점을 바꿔도 그림자는 항상 반지름 √27M ≈ 5.20M의 원으로 보입니다.';
      } else if (sinT < 0.28) {
        elText.textContent =
          `회전축 위(${thetaDeg.toFixed(0)}°)에서 보면 순행과 역행이 화면에서 구분되지 않아 그림자가 다시 원형으로 돌아옵니다. 다만 회전 때문에 반지름이 a=0보다 약간 작아집니다.`;
      } else {
        const flatPct = Math.max(0, (1.0 - kerr.widthHeightRatio) * 100);
        elText.textContent =
          `시공간의 프레임 드래깅 때문에 회전과 같은 방향(왼쪽·순행)의 빛은 r = ${kerr.rPhPro.toFixed(2)}M 안쪽까지 버티고, 반대 방향(오른쪽·역행)은 r = ${kerr.rPhRetro.toFixed(2)}M 바깥에서 잡힙니다. 그래서 그림자가 오른쪽으로 ${kerr.centerShift.toFixed(2)}M 밀리고 왼쪽이 D자로 납작해집니다(가로/세로 비 ${kerr.widthHeightRatio.toFixed(2)}${flatPct > 1 ? `, 약 ${flatPct.toFixed(0)}% 압축` : ''}).`;
      }
    }
  }

  // Optional critical-curve overlay aligned directly to the live WebGL camera projection
  function updateShadowOverlaySVG(visible, state, width, height) {
    const svg = document.getElementById('shadow-overlay-svg');
    if (!svg) return;
    if (!visible || state.observerMode !== 'free') {
      svg.classList.remove('visible');
      return;
    }
    svg.classList.add('visible');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const rObs = state.camRadius;
    const fovTan = Math.tan((state.fovDeg * Math.PI) / 360.0);
    // Finite-distance gravitational lensing angular scale factor (exact for Schwarzschild)
    const lapse = Math.sqrt(Math.max(1.0 - 2.0 / Math.max(rObs, 2.05), 0.05));
    const pxPerM = (height * 0.5) / (fovTan * Math.max(rObs / lapse, 1.0));
    const cx = width * 0.5;
    const cy = height * 0.5;

    const schw = P.kerrShadowCurve(0.0, 90.0, 120);
    const kerr = P.kerrShadowCurve(state.spin, state.thetaDeg, 200);
    const toPath = (pts) => pts.map((p, i) =>
      `${i === 0 ? 'M' : 'L'}${(cx + p.alpha * pxPerM).toFixed(1)},${(cy - p.beta * pxPerM).toFixed(1)}`
    ).join(' ') + ' Z';

    svg.innerHTML = `
      <path d="${toPath(schw.points)}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.3" stroke-dasharray="6 5" />
      <path d="${toPath(kerr.points)}" fill="none" stroke="rgba(122,184,255,0.85)" stroke-width="1.8" />
    `;
  }

  function updateModeExplainPill(cinematic, observerMode) {
    const pill = document.getElementById('mode-explain-pill');
    if (!pill) return;
    pill.classList.toggle('cinematic', cinematic);

    if (observerMode === 'infall') {
      pill.innerHTML = `
        <strong>낙하 관측자 <span class="badge">커-실드 좌표</span></strong>
        사건의 지평선(r<sub>+</sub>)에서도 좌표 특이점이 없는 유입 커-실드 좌표계에서 자유낙하 측지선을 따라 떨어집니다. 지평선을 지나도 하늘과 원반이 깨지지 않고 위쪽 원으로 오므라듭니다.
      `;
    } else if (observerMode === 'orbit') {
      pill.innerHTML = `
        <strong>원 궤도 관측자 <span class="badge">광행차·도플러</span></strong>
        적도면 순행 원 궤도를 고속으로 돌며 관측자 사각틀(tetrad)을 직접 로런츠 변환합니다. 진행 방향 별빛이 앞으로 쏠리고(광행차) 푸르고 밝아집니다.
      `;
    } else if (cinematic) {
      pill.innerHTML = `
        <strong>영화 모드 <span class="badge">인터스텔라 방식</span></strong>
        원반의 좌우 도플러 밝기·색온도 비대칭을 제거해 양쪽이 비슷하게 황금빛으로 보입니다. 중력 적색편이·빛의 휨·광자 고리·D자 그림자는 물리 그대로입니다.
      `;
    } else {
      pill.innerHTML = `
        <strong>물리 모드 <span class="badge">GR 전체 효과</span></strong>
        도플러 편이·상대론적 비밍(g³·³⁵)·중력 적색편이를 모두 계산합니다. 다가오는 왼쪽 원반이 눈부시게 밝고 푸르게, 멀어지는 오른쪽이 어둡고 붉게 보입니다.
      `;
    }
  }

  global.KerrUI = {
    renderShadowDiagram,
    updateShadowOverlaySVG,
    updateModeExplainPill,
  };
})(window);
