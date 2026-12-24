// Sleek interactive studio UI: scene switcher, camera orbit/pan/zoom/click-focus,
// live spectral material/light/camera sliders, and ?verify=1 results overlay.

import { SCENES } from '../scenes/scenes.js';

export function createUI(canvas, renderer, onRunVerify) {
  // Title & live stats overlay
  const titleEl = document.createElement('div');
  titleEl.className = 'title-overlay';
  titleEl.innerHTML = `
    <div class="title-eyebrow">SPECTRAL PATH TRACER · 380–720 NM</div>
    <div class="title-main" id="sceneTitle"></div>
    <div class="title-sub" id="sceneSub"></div>
    <div class="status-pill">
      <span class="status-dot" id="statusDot"></span>
      <span id="statusText">0 spp · 0 fps</span>
    </div>
  `;
  document.body.appendChild(titleEl);

  // Scene switcher bar
  const sceneBar = document.createElement('div');
  sceneBar.className = 'scene-bar';
  const sceneBtns = new Map();
  for (const s of SCENES) {
    const b = document.createElement('button');
    b.className = 'scene-btn';
    b.textContent = `${s.id} · ${s.label}`;
    b.addEventListener('click', () => {
      switchScene(s);
    });
    sceneBar.appendChild(b);
    sceneBtns.set(s.id, b);
  }
  const div = document.createElement('div');
  div.className = 'scene-divider';
  sceneBar.appendChild(div);
  const vBtn = document.createElement('button');
  vBtn.className = 'scene-btn verify-btn';
  vBtn.textContent = '검증 (?verify=1)';
  vBtn.addEventListener('click', () => onRunVerify());
  sceneBar.appendChild(vBtn);
  document.body.appendChild(sceneBar);

  // Panel toggle button
  const toggleBtn = document.createElement('button');
  toggleBtn.className = 'panel-toggle';
  toggleBtn.textContent = '조절 패널';
  document.body.appendChild(toggleBtn);

  // Inspector drawer
  const panel = document.createElement('div');
  panel.className = window.innerWidth >= 1024 ? 'controls-panel' : 'controls-panel collapsed';
  panel.innerHTML = `
    <div class="ctrl-group">
      <div class="ctrl-group-title">Material & Optics</div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>재질 프리셋</span></div>
        <select class="ctrl-select" id="ctrlMaterial">
          <option value="0">장면 기본 구성</option>
          <option value="1">거친 금 (Au · Kulla-Conty)</option>
          <option value="4">거친 구리 (Cu · Kulla-Conty)</option>
          <option value="5">거친 은 (Ag · Kulla-Conty)</option>
          <option value="2">분산 유리 (Sellmeier)</option>
          <option value="3">박막 간섭 (Thin Film)</option>
          <option value="6">매트 석고 (Diffuse)</option>
        </select>
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>거칠기 (Roughness)</span><span class="ctrl-val" id="valRough">0.14</span></div>
        <input type="range" id="ctrlRough" min="0" max="1" step="0.01" value="0.14" />
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>광학 유리 (Sellmeier)</span></div>
        <select class="ctrl-select" id="ctrlGlass">
          <option value="0">Schott N-BK7 (n_d=1.517)</option>
          <option value="1">Schott N-SF11 (n_d=1.785)</option>
          <option value="2">Diamond (n_d=2.417)</option>
        </select>
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>분산 강도</span><span class="ctrl-val" id="valDisp">1.00×</span></div>
        <input type="range" id="ctrlDisp" min="0" max="1.6" step="0.05" value="1.0" />
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>박막 두께</span><span class="ctrl-val" id="valFilm">420 nm</span></div>
        <input type="range" id="ctrlFilm" min="120" max="880" step="5" value="420" />
      </div>
    </div>

    <div class="ctrl-group">
      <div class="ctrl-group-title">Spectral Light</div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>광원 세기</span><span class="ctrl-val" id="valLight">16.0</span></div>
        <input type="range" id="ctrlLight" min="2" max="42" step="0.5" value="16" />
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>색온도 (Planck K)</span><span class="ctrl-val" id="valTemp">5200 K</span></div>
        <input type="range" id="ctrlTemp" min="2400" max="10000" step="100" value="5200" />
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>광원 방위각</span><span class="ctrl-val" id="valAz">0°</span></div>
        <input type="range" id="ctrlAz" min="-60" max="60" step="1" value="0" />
      </div>
    </div>

    <div class="ctrl-group">
      <div class="ctrl-group-title">Thin-Lens Camera</div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>조리개 (Aperture)</span><span class="ctrl-val" id="valAp">0.000</span></div>
        <input type="range" id="ctrlAp" min="0" max="0.085" step="0.001" value="0" />
      </div>
      <div class="ctrl-row">
        <div class="ctrl-label"><span>초점 거리 (Focus)</span><span class="ctrl-val" id="valFocus">3.60 m</span></div>
        <input type="range" id="ctrlFocus" min="0.8" max="8.0" step="0.05" value="3.6" />
      </div>
      <div class="btn-row">
        <button class="ctrl-btn" id="btnResetCam">카메라 초기화</button>
        <button class="ctrl-btn" id="btnToggleDenoise" style="flex:0.7">리셋</button>
      </div>
      <div class="hint-line">드래그: 회전 · Shift/우클릭: 이동 · 휠: 줌 · 더블클릭: 초점 맞추기</div>
    </div>
  `;
  document.body.appendChild(panel);

  toggleBtn.addEventListener('click', () => {
    panel.classList.toggle('collapsed');
  });

  // Verify overlay
  const verifyOverlay = document.createElement('div');
  verifyOverlay.className = 'verify-overlay hidden';
  verifyOverlay.innerHTML = `<div class="verify-card" id="verifyCard"></div>`;
  document.body.appendChild(verifyOverlay);

  const $ = (id) => document.getElementById(id);

  function syncUIFromRenderer() {
    const s = renderer.scene;
    const p = renderer.params;
    $('sceneTitle').textContent = s.label;
    $('sceneSub').textContent = s.subtitle;
    for (const [id, btn] of sceneBtns.entries()) {
      btn.classList.toggle('active', id === s.id);
    }
    $('ctrlMaterial').value = String(p.materialMode);
    $('ctrlRough').value = String(p.roughness);
    $('valRough').textContent = p.roughness.toFixed(2);
    $('ctrlGlass').value = String(p.glassType);
    $('ctrlDisp').value = String(p.dispersionScale);
    $('valDisp').textContent = `${p.dispersionScale.toFixed(2)}×`;
    $('ctrlFilm').value = String(p.filmThicknessNm);
    $('valFilm').textContent = `${Math.round(p.filmThicknessNm)} nm`;
    $('ctrlLight').value = String(p.lightIntensity);
    $('valLight').textContent = p.lightIntensity.toFixed(1);
    $('ctrlTemp').value = String(p.lightTempK);
    $('valTemp').textContent = `${Math.round(p.lightTempK)} K`;
    $('ctrlAz').value = String(p.lightAzimuthDeg);
    $('valAz').textContent = `${Math.round(p.lightAzimuthDeg)}°`;
    $('ctrlAp').value = String(renderer.aperture);
    $('valAp').textContent = renderer.aperture.toFixed(3);
    $('ctrlFocus').value = String(renderer.focusDist);
    $('valFocus').textContent = `${renderer.focusDist.toFixed(2)} m`;
  }

  function switchScene(scene) {
    renderer.setScene(scene);
    syncUIFromRenderer();
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('scene', String(scene.id));
      url.searchParams.delete('verify');
      window.history.replaceState({}, '', url.toString());
    } catch (_) {
      // Ignore on restrictive file:// origins
    }
  }

  // Bind control inputs
  $('ctrlMaterial').addEventListener('change', (e) => {
    renderer.setParam('materialMode', parseInt(e.target.value, 10));
  });
  $('ctrlRough').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valRough').textContent = v.toFixed(2);
    renderer.setParam('roughness', v);
  });
  $('ctrlGlass').addEventListener('change', (e) => {
    renderer.setParam('glassType', parseInt(e.target.value, 10));
  });
  $('ctrlDisp').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valDisp').textContent = `${v.toFixed(2)}×`;
    renderer.setParam('dispersionScale', v);
  });
  $('ctrlFilm').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valFilm').textContent = `${Math.round(v)} nm`;
    renderer.setParam('filmThicknessNm', v);
  });
  $('ctrlLight').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valLight').textContent = v.toFixed(1);
    renderer.setParam('lightIntensity', v);
  });
  $('ctrlTemp').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valTemp').textContent = `${Math.round(v)} K`;
    renderer.setParam('lightTempK', v);
  });
  $('ctrlAz').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valAz').textContent = `${Math.round(v)}°`;
    renderer.setParam('lightAzimuthDeg', v);
  });
  $('ctrlAp').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valAp').textContent = v.toFixed(3);
    renderer.aperture = v;
    renderer.resetAccum();
  });
  $('ctrlFocus').addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    $('valFocus').textContent = `${v.toFixed(2)} m`;
    renderer.focusDist = v;
    renderer.resetAccum();
  });
  $('btnResetCam').addEventListener('click', () => {
    renderer.resetCamera();
    syncUIFromRenderer();
  });
  $('btnToggleDenoise').addEventListener('click', () => {
    renderer.resetAccum();
  });

  // Pointer orbit / pan / zoom / click-focus
  let dragging = false;
  let lastX = 0, lastY = 0;
  let panMode = false;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    panMode = e.button === 2 || e.shiftKey;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (panMode || e.shiftKey) {
      renderer.pan(dx, dy);
    } else {
      renderer.orbit(-dx * 0.006, dy * 0.005);
    }
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    renderer.zoom(Math.exp(e.deltaY * 0.0012));
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const d = renderer.readFocusDepthAt(nx, ny);
    renderer.focusDist = d;
    if (renderer.aperture < 0.005) renderer.aperture = 0.018;
    syncUIFromRenderer();
    renderer.resetAccum();
  });

  // Number keys 1..5 switch scenes
  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '5') {
      const target = SCENES[parseInt(e.key, 10) - 1];
      if (target) switchScene(target);
    } else if (e.key === 'r' || e.key === 'R') {
      renderer.resetCamera();
      syncUIFromRenderer();
    }
  });

  syncUIFromRenderer();

  function updateStats() {
    const st = renderer.getInfoStats();
    const dot = $('statusDot');
    const txt = $('statusText');
    dot.classList.toggle('denoise', st.denoising);
    const modeLabel = st.denoising ? 'Denoising' : 'Converging';
    const triInfo = st.triCount > 0 ? ` · ${st.triCount.toLocaleString()} tris` : '';
    txt.textContent = `${st.spp} spp · ${Math.round(st.fps)} fps · ${modeLabel}${triInfo}`;
  }

  function showVerifyProgress(msg) {
    verifyOverlay.classList.remove('hidden');
    $('verifyCard').innerHTML = `
      <div class="verify-header">
        <div>
          <div class="verify-title">물리 검증 모드 (?verify=1)</div>
          <div class="verify-sub">${msg}</div>
        </div>
        <span class="verify-badge running">RUNNING</span>
      </div>
    `;
  }

  function showVerifyResults(result) {
    verifyOverlay.classList.remove('hidden');
    const passCount = result.checks.filter((c) => c.pass).length;
    const total = result.checks.length;
    const rowsHtml = result.checks
      .map(
        (c) => `
      <tr>
        <td>
          <div>${c.name}</div>
          <div class="verify-detail">${c.details || ''}</div>
        </td>
        <td class="num">${c.measured}</td>
        <td class="num">${c.expected}</td>
        <td class="num">${c.error}</td>
        <td class="num">${c.tolerance}</td>
        <td><span class="pill-status ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
      </tr>`
      )
      .join('');

    const thumbsHtml = result.thumbnails?.cornellMIS
      ? `
      <div class="thumb-grid">
        <div class="thumb-card">
          <img src="${result.thumbnails.cornellNEE}" alt="Cornell NEE only" />
          <div class="thumb-label">NEE Only (광원 샘플링만)</div>
        </div>
        <div class="thumb-card">
          <img src="${result.thumbnails.cornellBSDF}" alt="Cornell BSDF only" />
          <div class="thumb-label">BSDF Only (재질 샘플링만)</div>
        </div>
        <div class="thumb-card">
          <img src="${result.thumbnails.cornellMIS}" alt="Cornell MIS" />
          <div class="thumb-label">MIS (NEE + BSDF)</div>
        </div>
      </div>`
      : '';

    $('verifyCard').innerHTML = `
      <div class="verify-header">
        <div>
          <div class="verify-title">물리 검증 결과 (${passCount} / ${total} 통과)</div>
          <div class="verify-sub">WebGL2 실제 셰이더 · LUT · 프리즘 · 131,072 삼각형 BVH에서 직접 측정</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="verify-badge ${result.allPass ? 'pass' : 'fail'}">${result.allPass ? 'ALL PASS' : 'FAILED'}</span>
          <button class="ctrl-btn" id="btnCloseVerify" style="flex:none;padding:6px 12px;">장면으로 돌아가기</button>
        </div>
      </div>
      <table class="verify-table">
        <thead>
          <tr>
            <th>검증 항목</th>
            <th>측정값</th>
            <th>이론/기준값</th>
            <th>오차</th>
            <th>허용 범위</th>
            <th>결과</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${thumbsHtml}
    `;

    $('btnCloseVerify').addEventListener('click', () => {
      verifyOverlay.classList.add('hidden');
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('verify');
        window.history.replaceState({}, '', url.toString());
      } catch (_) {}
    });
  }

  return {
    updateStats,
    syncUIFromRenderer,
    showVerifyProgress,
    showVerifyResults,
  };
}
