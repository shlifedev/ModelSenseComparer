// UI controller: minimalist floating studio HUD, scene selector, debug toggles, demo bar, verify table.

import { SCENES } from '../scenes/registry.js';

export function buildUI(callbacks) {
  const root = document.getElementById('ui');
  root.innerHTML = `
    <div class="demo-bar" id="demo-bar"><div class="demo-bar-fill" id="demo-bar-fill"></div></div>
    <div class="hud-top">
      <div class="brand">
        <div class="brand-row">
          <span class="brand-dot"></span>
          <h1 id="scene-title">무너지지 않는 탑</h1>
        </div>
        <div class="sub" id="scene-sub">자체 제작 3D 강체 물리 엔진</div>
      </div>
      <div class="scene-bar" id="scene-bar"></div>
    </div>

    <div class="stats-card" id="stats-card">
      <div class="stats-row"><span class="stats-label">시간</span><span id="st-time">0.0s</span></div>
      <div class="stats-row"><span class="stats-label">스텝</span><span id="st-ms">0.0 ms</span></div>
      <div class="stats-row"><span class="stats-label">강체 (활성/잠듦)</span><span id="st-bodies">0</span></div>
      <div class="stats-row"><span class="stats-label">접촉점</span><span id="st-contacts">0</span></div>
      <div class="stats-metric" id="st-metric">준비 중…</div>
    </div>

    <div class="hud-bottom">
      <button class="ctrl-btn primary" id="btn-action">액션</button>
      <div class="ctrl-sep"></div>
      <button class="ctrl-btn" id="btn-pause" title="Space">일시정지</button>
      <button class="ctrl-btn" id="btn-step" title="N">한 스텝</button>
      <button class="ctrl-btn" id="btn-slow">0.25×</button>
      <button class="ctrl-btn" id="btn-reset" title="R">초기화</button>
      <div class="ctrl-sep"></div>
      <button class="ctrl-btn on" id="btn-mode-grab">잡기</button>
      <button class="ctrl-btn" id="btn-mode-shoot" title="F로 즉시 발사">쏘기</button>
      <div class="ctrl-sep"></div>
      <button class="ctrl-btn" id="btn-dbg-contacts">접촉·법선</button>
      <button class="ctrl-btn" id="btn-dbg-sleep">잠듦</button>
      <button class="ctrl-btn" id="btn-dbg-joints">관절</button>
      <div class="ctrl-sep"></div>
      <button class="ctrl-btn on" id="btn-sound">소리</button>
      <button class="ctrl-btn" id="btn-verify">검증</button>
    </div>

    <div class="hint-pill">좌클릭: 잡기/회전 · 휠: 줌 · 우드래그/Shift: 이동 · F: 포탄 발사 · Space: 정지</div>

    <div class="verify-overlay" id="verify-overlay">
      <div class="verify-card">
        <div class="verify-header">
          <h2>물리 엔진 자동 검증 리포트</h2>
          <button class="ctrl-btn" id="btn-verify-close">닫기</button>
        </div>
        <div class="verify-status" id="verify-status">검증 실행 대기 중…</div>
        <table class="verify-table">
          <thead>
            <tr>
              <th>검증 항목</th>
              <th>결과</th>
              <th>측정값</th>
              <th>기준</th>
            </tr>
          </thead>
          <tbody id="verify-tbody"></tbody>
        </table>
      </div>
    </div>
  `;

  // Populate 8 scene pills
  const sceneBar = document.getElementById('scene-bar');
  const sceneBtns = new Map();
  for (const sc of SCENES) {
    const btn = document.createElement('button');
    btn.className = 'scene-btn';
    btn.textContent = `${sc.id}. ${sc.short}`;
    btn.addEventListener('click', () => callbacks.onSelectScene(sc.id));
    sceneBar.appendChild(btn);
    sceneBtns.set(sc.id, btn);
  }

  const els = {
    title: document.getElementById('scene-title'),
    sub: document.getElementById('scene-sub'),
    demoBar: document.getElementById('demo-bar'),
    demoFill: document.getElementById('demo-bar-fill'),
    stTime: document.getElementById('st-time'),
    stMs: document.getElementById('st-ms'),
    stBodies: document.getElementById('st-bodies'),
    stContacts: document.getElementById('st-contacts'),
    stMetric: document.getElementById('st-metric'),
    btnAction: document.getElementById('btn-action'),
    btnPause: document.getElementById('btn-pause'),
    btnStep: document.getElementById('btn-step'),
    btnSlow: document.getElementById('btn-slow'),
    btnReset: document.getElementById('btn-reset'),
    btnGrab: document.getElementById('btn-mode-grab'),
    btnShoot: document.getElementById('btn-mode-shoot'),
    btnContacts: document.getElementById('btn-dbg-contacts'),
    btnSleep: document.getElementById('btn-dbg-sleep'),
    btnJoints: document.getElementById('btn-dbg-joints'),
    btnSound: document.getElementById('btn-sound'),
    btnVerify: document.getElementById('btn-verify'),
    verifyOverlay: document.getElementById('verify-overlay'),
    verifyStatus: document.getElementById('verify-status'),
    verifyTbody: document.getElementById('verify-tbody'),
    verifyClose: document.getElementById('btn-verify-close'),
  };

  els.btnAction.addEventListener('click', () => callbacks.onAction());
  els.btnPause.addEventListener('click', () => callbacks.onTogglePause());
  els.btnStep.addEventListener('click', () => callbacks.onStepOnce());
  els.btnSlow.addEventListener('click', () => callbacks.onToggleSlow());
  els.btnReset.addEventListener('click', () => callbacks.onReset());
  els.btnGrab.addEventListener('click', () => callbacks.onSetMode('grab'));
  els.btnShoot.addEventListener('click', () => callbacks.onSetMode('shoot'));
  els.btnContacts.addEventListener('click', () => callbacks.onToggleDebug('contacts'));
  els.btnSleep.addEventListener('click', () => callbacks.onToggleDebug('sleep'));
  els.btnJoints.addEventListener('click', () => callbacks.onToggleDebug('joints'));
  els.btnSound.addEventListener('click', () => callbacks.onToggleSound());
  els.btnVerify.addEventListener('click', () => callbacks.onRunVerify());
  els.verifyClose.addEventListener('click', () => els.verifyOverlay.classList.remove('visible'));

  return {
    setScene(scene) {
      els.title.textContent = `${scene.id}. ${scene.title}`;
      els.sub.textContent = scene.subtitle;
      els.btnAction.textContent = scene.actionLabel || '액션';
      document.body.classList.toggle('mood-space', scene.mood === 'space');
      for (const [id, b] of sceneBtns) b.classList.toggle('active', id === scene.id);
    },
    setPaused(p) {
      els.btnPause.textContent = p ? '재생' : '일시정지';
      els.btnPause.classList.toggle('on', p);
    },
    setSlow(s) {
      els.btnSlow.classList.toggle('on', s);
    },
    setMode(mode) {
      els.btnGrab.classList.toggle('on', mode === 'grab');
      els.btnShoot.classList.toggle('on', mode === 'shoot');
    },
    setDebug(dbg) {
      els.btnContacts.classList.toggle('on', dbg.contacts);
      els.btnSleep.classList.toggle('on', dbg.sleep);
      els.btnJoints.classList.toggle('on', dbg.joints);
    },
    setSound(on) {
      els.btnSound.classList.toggle('on', on);
      els.btnSound.textContent = on ? '소리' : '음소거';
    },
    setDemoProgress(visible, frac) {
      els.demoBar.classList.toggle('visible', visible);
      els.demoFill.style.width = `${Math.max(0, Math.min(100, frac * 100)).toFixed(1)}%`;
    },
    updateStats(world, sceneMetric) {
      const s = world.stats;
      els.stTime.textContent = `${world.simTime.toFixed(1)}s`;
      els.stMs.textContent = `${s.stepMs.toFixed(2)} ms`;
      els.stBodies.textContent = `${s.awake} / ${s.sleeping}`;
      els.stContacts.textContent = `${s.contacts}`;
      els.stMetric.textContent = sceneMetric;
    },
    showVerifyModal(show) {
      els.verifyOverlay.classList.toggle('visible', show);
    },
    setVerifyProgress(msg) {
      els.verifyStatus.textContent = msg;
    },
    renderVerifyResults(result) {
      els.verifyTbody.innerHTML = '';
      for (const c of result.checks) {
        const tr = document.createElement('tr');
        const tdName = document.createElement('td');
        tdName.textContent = c.name;
        const tdPass = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `badge ${c.pass ? 'pass' : 'fail'}`;
        badge.textContent = c.pass ? '통과' : '실패';
        tdPass.appendChild(badge);
        const tdMeas = document.createElement('td');
        tdMeas.className = 'mono';
        tdMeas.textContent = c.measured;
        const tdExp = document.createElement('td');
        tdExp.className = 'mono';
        tdExp.textContent = c.expected;
        tr.append(tdName, tdPass, tdMeas, tdExp);
        els.verifyTbody.appendChild(tr);
      }
      const passed = result.checks.filter((c) => c.pass).length;
      els.verifyStatus.textContent = `완료: ${passed} / ${result.checks.length} 항목 통과 (window.__verify.done = true)`;
    },
  };
}
