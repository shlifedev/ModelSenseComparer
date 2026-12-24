(function () {
  'use strict';

  const { C, Input, AI, Net, Rollback, Audio, Presentation, Renderer, Verify } = window.RBF;
  const { FIXED_DT_MS, FPS } = C;

  // Query parameters
  const params = new URLSearchParams(window.location.search);
  const isDemoQuery = params.get('demo') === '1';
  const isVerifyQuery = params.get('verify') === '1';

  // DOM references
  const canvasP1 = document.getElementById('canvas-p1');
  const canvasP2 = document.getElementById('canvas-p2');
  const ctxP1 = canvasP1.getContext('2d');
  const ctxP2 = canvasP2.getContext('2d');
  const graphCanvas = document.getElementById('rollback-graph');

  const sliderLatency = document.getElementById('slider-latency');
  const sliderJitter = document.getElementById('slider-jitter');
  const sliderLoss = document.getElementById('slider-loss');
  const valLatency = document.getElementById('val-latency');
  const valJitter = document.getElementById('val-jitter');
  const valLoss = document.getElementById('val-loss');
  const netTelemetry = document.getElementById('net-telemetry');

  const btnModeDemo = document.getElementById('mode-demo');
  const btnModePvc = document.getElementById('mode-pvc');
  const btnModePvp = document.getElementById('mode-pvp');
  const btnModeVerify = document.getElementById('mode-verify');
  const btnToggleDebug = document.getElementById('btn-debug');
  const btnToggleHitbox = document.getElementById('btn-hitbox');
  const btnMute = document.getElementById('btn-mute');
  const btnReset = document.getElementById('btn-reset');
  const btnCloseVerify = document.getElementById('btn-close-verify');

  const debugDrawer = document.getElementById('debug-drawer');
  const arenaGrid = document.querySelector('.arena-grid');
  const controlsBar = document.querySelector('.controls-bar');
  const netBar = document.querySelector('.netbar');
  const frameTableBody = document.getElementById('frame-table-body');
  const eventLogBody = document.getElementById('event-log-body');
  const statCounters = document.getElementById('stat-counters');
  const syncStatus = document.getElementById('sync-status');
  const superSyncInfo = document.getElementById('super-sync-info');

  const verifyPanel = document.getElementById('verify-panel');
  const verifyProgressBar = document.getElementById('verify-progress-bar');
  const verifyProgressText = document.getElementById('verify-progress-text');
  const verifyTableBody = document.getElementById('verify-table-body');
  const verifySummary = document.getElementById('verify-summary');

  const statusBadge = document.getElementById('status-badge');
  const p1Chip = document.getElementById('p1-chip');
  const p2Chip = document.getElementById('p2-chip');

  // Shared state
  let mode = isVerifyQuery ? 'verify' : isDemoQuery ? 'demo' : 'pvc';
  let debugVisible = isDemoQuery;
  let showHitboxes = isDemoQuery;

  const audioEngine = Audio.createAudioEngine();
  const keyboard = Input.createKeyboardTracker();

  let net = null;
  let c0 = null;
  let c1 = null;
  let p0 = null;
  let p1 = null;
  let ai0 = null;
  let ai1 = null;
  let nowNetMs = 0;
  let acc0 = 0;
  let acc1 = 0;
  let lastWallMs = performance.now();
  let uiTick = 0;
  let verifyTimer = null;
  let rafId = 0;

  // Expose live inspection telemetry for automated verification (non-intrusive)
  window.__appStats = {
    getMode: () => mode,
    getSnapshot: () => ({
      mode,
      frame0: c0 ? c0.frame : 0,
      frame1: c1 ? c1.frame : 0,
      confirmed0: c0 ? c0.lastConfirmedFrame : -1,
      confirmed1: c1 ? c1.lastConfirmedFrame : -1,
      hash0: c0 ? c0.lastConfirmedHash : '',
      hash1: c1 ? c1.lastConfirmedHash : '',
      maxRb0: c0 ? c0.maxRollbackDepth : 0,
      maxRb1: c1 ? c1.maxRollbackDepth : 0,
      rollbacks0: c0 ? c0.rollbackCount : 0,
      rollbacks1: c1 ? c1.rollbackCount : 0,
      delay0: c0 ? c0.inputDelay : 0,
      delay1: c1 ? c1.inputDelay : 0,
      speed0: c0 ? c0.speedScale : 1,
      speed1: c1 ? c1.speedScale : 1,
      supersP1: p0 ? p0.stats.superActivations : 0,
      supersP2: p1 ? p1.stats.superActivations : 0,
      lateCaughtUp0: p0 ? p0.stats.superLateCaughtUp : 0,
      lateCaughtUp1: p1 ? p1.stats.superLateCaughtUp : 0,
      dupsBlocked: p0 && p1 ? p0.stats.audioDuplicatesBlocked + p1.stats.audioDuplicatesBlocked : 0,
      cancelled: p0 && p1 ? p0.stats.cancelled + p1.stats.cancelled : 0,
      packetsSent: net ? net.stats.sent : 0,
      packetsDropped: net ? net.stats.dropped : 0,
      latencyMs: net ? net.latencyMs : 0,
      jitterMs: net ? net.jitterMs : 0,
      lossPct: net ? net.lossPct : 0,
      superActive0: p0 ? p0.superVis.active : false,
      superActive1: p1 ? p1.superVis.active : false,
      superCaughtUp0: p0 ? p0.superVis.caughtUp : true,
      superCaughtUp1: p1 ? p1.superVis.caughtUp : true,
      meter0: c0 ? c0.simState.fighters[0].meter : 0,
      meter1: c0 ? c0.simState.fighters[1].meter : 0,
    }),
  };

  function updateNetworkLabels() {
    const lat = Number(sliderLatency.value);
    const jit = Number(sliderJitter.value);
    const loss = Number(sliderLoss.value);
    const oneWayF = (lat * FPS / 1000).toFixed(1);
    valLatency.textContent = `${lat}ms (왕복 ${lat * 2}ms · ~${oneWayF}f)`;
    valJitter.textContent = `±${jit}ms`;
    valLoss.textContent = `${loss}%`;
    if (net) Net.setParams(net, lat, jit, loss);
  }

  function applyModeButtons() {
    [btnModeDemo, btnModePvc, btnModePvp, btnModeVerify].forEach((b) => b.classList.remove('active'));
    if (mode === 'demo') btnModeDemo.classList.add('active');
    else if (mode === 'pvc') btnModePvc.classList.add('active');
    else if (mode === 'pvp') btnModePvp.classList.add('active');
    else if (mode === 'verify') btnModeVerify.classList.add('active');

    const isVer = mode === 'verify';
    debugDrawer.classList.toggle('hidden', isVer || !debugVisible);
    arenaGrid.classList.toggle('hidden', isVer);
    controlsBar.classList.toggle('hidden', isVer);
    netBar.classList.toggle('hidden', isVer);
    btnToggleDebug.classList.toggle('active', debugVisible);
    btnToggleHitbox.classList.toggle('active', showHitboxes);
    verifyPanel.classList.toggle('hidden', !isVer);
  }

  function initMatch(nextMode) {
    if (verifyTimer) {
      clearTimeout(verifyTimer);
      verifyTimer = null;
    }
    mode = nextMode;

    if (mode === 'demo' || mode === 'verify') {
      sliderLatency.value = 120;
      sliderJitter.value = 30;
      sliderLoss.value = 5;
      if (mode === 'demo') {
        debugVisible = true;
        showHitboxes = true;
      }
    } else if (mode === 'pvc' || mode === 'pvp') {
      if (isDemoQuery && nextMode === 'pvc') {
        sliderLatency.value = 60;
        sliderJitter.value = 15;
        sliderLoss.value = 2;
      }
    }
    updateNetworkLabels();
    applyModeButtons();

    const lat = Number(sliderLatency.value);
    const jit = Number(sliderJitter.value);
    const loss = Number(sliderLoss.value);

    const simOpts = {
      p1Id: 'kaze',
      p2Id: 'kraig',
      autoLoop: true,
      startImmediately: false,
    };

    net = Net.createFakeNetwork({ latencyMs: lat, jitterMs: jit, lossPct: loss, seed: 0x55aa3377 });
    const initialDelay = lat >= 110 ? 2 : lat >= 60 ? 1 : 0;

    c0 = Rollback.createClientSession(0, { simOpts, initialDelay, adaptiveDelay: true });
    c1 = Rollback.createClientSession(1, { simOpts, initialDelay, adaptiveDelay: true });
    // P1 plays live audio cleanly (both clients still run full dedup/cancel tracking internally!)
    p0 = Presentation.createPresentation(0, audioEngine, { liveAudio: true });
    p1 = Presentation.createPresentation(1, null, { liveAudio: false });
    Presentation.attachToClient(p0, c0);
    Presentation.attachToClient(p1, c1);

    ai0 = AI.createAI(0, 0x91e10da5);
    ai1 = AI.createAI(1, 0x2f6e2b1d);
    nowNetMs = 0;
    acc0 = 0;
    acc1 = 0;
    lastWallMs = performance.now();

    if (mode === 'demo') {
      statusBadge.textContent = 'DEMO · CPU vs CPU (120ms / 30ms / 5%)';
      p1Chip.textContent = 'P1 CLIENT · KAZE (CPU)';
      p2Chip.textContent = 'P2 CLIENT · KRAIG (CPU)';
    } else if (mode === 'pvc') {
      statusBadge.textContent = '1P vs CPU (WASD + J/K/L/I/U)';
      p1Chip.textContent = 'P1 CLIENT · KAZE (PLAYER)';
      p2Chip.textContent = 'P2 CLIENT · KRAIG (CPU)';
    } else if (mode === 'pvp') {
      statusBadge.textContent = '2P 로컬 (WASD+JKLUI / ←→↑↓+ZXCVB)';
      p1Chip.textContent = 'P1 CLIENT · KAZE (P1)';
      p2Chip.textContent = 'P2 CLIENT · KRAIG (P2)';
    }

    if (mode === 'verify') {
      statusBadge.textContent = 'VERIFY · 10,000f 결정론 검증 중';
      startVerify();
    }
  }

  function startVerify() {
    window.__verify = { done: false, checks: [] };
    verifyTableBody.innerHTML = '';
    verifyProgressBar.style.width = '0%';
    verifyProgressText.textContent = '검증 준비 중...';
    verifySummary.textContent = '';

    const runner = Verify.createVerifyRunner({
      totalFrames: 10000,
      latencyMs: 120,
      jitterMs: 30,
      lossPct: 5,
    });

    function pump() {
      if (mode !== 'verify') return;
      const res = runner.stepChunk(260);
      const pct = Math.round(runner.getProgress() * 100);
      verifyProgressBar.style.width = `${pct}%`;
      verifyProgressText.textContent = `확정 프레임 ${runner.getCurrentConfirmed()} / 10,000 (${pct}%)`;

      if (res && res.done) {
        window.__verify = { done: true, checks: res.checks };
        renderVerifyResult(res);
        statusBadge.textContent = res.allPass ? 'VERIFY PASS (모든 검사 통과)' : 'VERIFY FAIL (실패 항목 있음)';
        return;
      }
      verifyTimer = setTimeout(pump, 0);
    }
    pump();
  }

  function renderVerifyResult(res) {
    verifyProgressBar.style.width = '100%';
    verifyProgressText.textContent = `완료 (${res.meta.totalFrames.toLocaleString()}f · ${res.meta.elapsedMs}ms 소요)`;
    const m = res.meta;
    verifySummary.innerHTML =
      `조건: 편도 지연 <b>${m.latencyMs}ms</b> / 지터 <b>±${m.jitterMs}ms</b> / 손실 <b>${m.lossPct}%</b> · ` +
      `패킷 전송 <b>${m.packetsSent.toLocaleString()}</b> (손실 <b>${m.packetsDropped.toLocaleString()}</b>) · ` +
      `롤백 P1 <b>${m.rollbacksP1}</b>회 / P2 <b>${m.rollbacksP2}</b>회 · ` +
      `중복차단 <b>${m.audioDuplicatesBlocked}</b>건 · 취소 <b>${m.cancelledEvents}</b>건 · ` +
      `초필살기 P1 <b>${m.supersP1}</b> / P2 <b>${m.supersP2}</b>회`;

    verifyTableBody.innerHTML = res.checks
      .map(
        (ch) => `
      <tr class="${ch.pass ? 'v-pass' : 'v-fail'}">
        <td>${ch.name}</td>
        <td><span class="badge ${ch.pass ? 'badge-ok' : 'badge-cancel'}">${ch.pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="mono">${ch.measured}</td>
        <td class="mono">${ch.expected}</td>
      </tr>`
      )
      .join('');
  }

  function readLiveInputs() {
    let i0 = 0;
    let i1 = 0;
    if (mode === 'demo') {
      i0 = AI.stepAI(ai0, c0.simState, true);
      i1 = AI.stepAI(ai1, c1.simState, true);
    } else if (mode === 'pvc') {
      i0 = keyboard.readP1();
      i1 = AI.stepAI(ai1, c1.simState, false);
    } else if (mode === 'pvp') {
      i0 = keyboard.readP1();
      i1 = keyboard.readP2();
    }
    return [i0, i1];
  }

  function stepSimulation(dtWallMs) {
    if (mode === 'verify' || !c0 || !c1) return;

    const clamped = Math.min(50, Math.max(0, dtWallMs));
    nowNetMs += clamped;

    // Receive any newly arrived packets immediately on both clients
    const recv0 = Net.advanceAndReceive(net, 0, nowNetMs);
    if (recv0.length > 0) Rollback.receivePackets(c0, recv0);
    const recv1 = Net.advanceAndReceive(net, 1, nowNetMs);
    if (recv1.length > 0) Rollback.receivePackets(c1, recv1);

    // Independent per-client time-dilation pacing!
    // When gap is 5..7f, speedScale gently eases (0.90 -> 0.78 -> 0.55) instead of hard-freezing.
    const eff0 = c0.speedScale === 0 ? 1.0 : c0.speedScale;
    const eff1 = c1.speedScale === 0 ? 1.0 : c1.speedScale;
    acc0 += clamped * eff0;
    acc1 += clamped * eff1;

    let steppedAny = false;
    let guard = 0;
    while ((acc0 >= FIXED_DT_MS || acc1 >= FIXED_DT_MS) && guard < 4) {
      guard++;
      const [in0, in1] = readLiveInputs();

      const advance0 = acc0 >= FIXED_DT_MS;
      const advance1 = acc1 >= FIXED_DT_MS;

      if (advance0) {
        acc0 -= FIXED_DT_MS;
        Rollback.sampleLiveLocalInput(c0, in0);
        const pkt0 = Rollback.buildOutgoingPacket(c0);
        if (pkt0) Net.sendPacket(net, 0, pkt0);
        Rollback.stepClientTick(c0, net, true);
        Presentation.stepPresentation(p0, c0.simState);
        steppedAny = true;
      }

      if (advance1) {
        acc1 -= FIXED_DT_MS;
        Rollback.sampleLiveLocalInput(c1, in1);
        const pkt1 = Rollback.buildOutgoingPacket(c1);
        if (pkt1) Net.sendPacket(net, 1, pkt1);
        Rollback.stepClientTick(c1, net, true);
        Presentation.stepPresentation(p1, c1.simState);
        steppedAny = true;
      }
    }

    if (!steppedAny) {
      // Keep network pumping & rollback processing responsive even when waiting on ceiling!
      const pkt0 = Rollback.buildOutgoingPacket(c0);
      if (pkt0) Net.sendPacket(net, 0, pkt0);
      const pkt1 = Rollback.buildOutgoingPacket(c1);
      if (pkt1) Net.sendPacket(net, 1, pkt1);
      Rollback.stepClientTick(c0, net, false);
      Rollback.stepClientTick(c1, net, false);
    }
  }

  function updateDebugDom() {
    if (!c0 || !c1) return;

    const dropRate = net.stats.sent > 0 ? ((net.stats.dropped / net.stats.sent) * 100).toFixed(1) : '0.0';
    netTelemetry.textContent =
      `전송 ${net.stats.sent} · 손실 ${net.stats.dropped} (${dropRate}%) · 지연지표 P1 ${c0.inputDelay}f / P2 ${c1.inputDelay}f`;

    if (!debugVisible) return;

    // Frame data table
    const fd0 = Renderer.formatMoveFrameData(c0.simState.fighters[0]);
    const fd1 = Renderer.formatMoveFrameData(c0.simState.fighters[1]);
    frameTableBody.innerHTML = `
      <tr>
        <td><b class="c-p1">KAZE (P1)</b></td>
        <td>${fd0.moveName}</td>
        <td class="mono">${fd0.state}</td>
        <td class="mono">${fd0.frame}</td>
        <td class="mono">${fd0.startup}/${fd0.active}/${fd0.recovery}</td>
        <td class="mono">${fd0.onHit} / ${fd0.onBlock}</td>
        <td class="mono">${fd0.combo}</td>
      </tr>
      <tr>
        <td><b class="c-p2">KRAIG (P2)</b></td>
        <td>${fd1.moveName}</td>
        <td class="mono">${fd1.state}</td>
        <td class="mono">${fd1.frame}</td>
        <td class="mono">${fd1.startup}/${fd1.active}/${fd1.recovery}</td>
        <td class="mono">${fd1.onHit} / ${fd1.onBlock}</td>
        <td class="mono">${fd1.combo}</td>
      </tr>
    `;

    // Sync hash & super dual-clock telemetry — compare exact COMMON confirmed frame hash!
    const commonFrame = Math.min(c0.lastConfirmedFrame, c1.lastConfirmedFrame);
    const h0 = commonFrame >= 0 ? (c0.confirmedHashes.get(commonFrame) || '') : '';
    const h1 = commonFrame >= 0 ? (c1.confirmedHashes.get(commonFrame) || '') : '';
    const exactMatch = h0 !== '' && h0 === h1;
    syncStatus.innerHTML =
      `<span class="badge ${exactMatch ? 'badge-ok' : 'badge-warn'}">${exactMatch ? 'SYNC OK' : 'CHECKING'}</span> ` +
      `<span class="mono">공통확정 F${commonFrame} · P1:${h0.slice(0, 8)} ${exactMatch ? '==' : '!='} P2:${h1.slice(0, 8)}</span>`;

    const sv0 = p0.superVis;
    const sv1 = p1.superVis;
    superSyncInfo.textContent =
      `초필살기 수렴 — P1: ${sv0.active ? `v=${sv0.visualAge.toFixed(1)}/s=${sv0.simAge} (+${sv0.lagAtTrigger}f)` : '대기'} (${p0.stats.superActivations}회, 지연수렴 ${p0.stats.superLateCaughtUp}회) | ` +
      `P2: ${sv1.active ? `v=${sv1.visualAge.toFixed(1)}/s=${sv1.simAge} (+${sv1.lagAtTrigger}f)` : '대기'} (${p1.stats.superActivations}회, 지연수렴 ${p1.stats.superLateCaughtUp}회)`;

    statCounters.innerHTML =
      `<span>예측 <b class="c-pred">${p0.stats.predicted + p1.stats.predicted}</b></span>` +
      `<span>확정 <b class="c-conf">${p0.stats.confirmed + p1.stats.confirmed}</b></span>` +
      `<span>취소 <b class="c-canc">${p0.stats.cancelled + p1.stats.cancelled}</b></span>` +
      `<span>중복음 차단 <b class="c-p1">${p0.stats.audioDuplicatesBlocked + p1.stats.audioDuplicatesBlocked}</b></span>` +
      `<span>최대롤백 <b class="c-p2">P1:${c0.maxRollbackDepth}f / P2:${c1.maxRollbackDepth}f</b></span>`;

    // Interleaved recent event lifecycle log (P1 + P2)
    const combined = p0.eventLog.slice(0, 14).concat(p1.eventLog.slice(0, 14));
    combined.sort((a, b) => b.frame - a.frame);
    eventLogBody.innerHTML = combined
      .slice(0, 20)
      .map((e) => {
        const badgeCls =
          e.status === 'CONFIRMED' ? 'badge-ok' : e.status === 'CANCELLED' ? 'badge-cancel' : 'badge-pred';
        const badgeTxt = e.status === 'CONFIRMED' ? '확정' : e.status === 'CANCELLED' ? '취소' : '예측';
        const rowCls = e.status === 'CANCELLED' ? 'log-cancelled' : '';
        const tags = `${e.hasSfx ? 'SFX' : ''}${e.hasSfx && e.hasVfx ? '+' : ''}${e.hasVfx ? 'VFX' : ''}`;
        return `<tr class="${rowCls}">
          <td class="mono">${e.frame}</td>
          <td class="mono ${e.client === 'P1' ? 'c-p1' : 'c-p2'}">${e.client}</td>
          <td><span class="badge ${badgeCls}">${badgeTxt}</span></td>
          <td class="mono">${tags || e.kind}</td>
          <td>${e.label}</td>
        </tr>`;
      })
      .join('');

    Renderer.renderRollbackGraph(graphCanvas, c0, c1);
  }

  function frameLoop(now) {
    const dt = now - lastWallMs;
    lastWallMs = now;

    if (mode !== 'verify') {
      stepSimulation(dt);
      Renderer.renderClient(ctxP1, canvasP1.width, canvasP1.height, c0, p0, showHitboxes);
      Renderer.renderClient(ctxP2, canvasP2.width, canvasP2.height, c1, p1, showHitboxes);

      uiTick++;
      if (uiTick % 4 === 0) updateDebugDom();
    }

    rafId = requestAnimationFrame(frameLoop);
  }

  // Event bindings
  window.addEventListener('keydown', (e) => {
    audioEngine.unlock();
    keyboard.onKeyDown(e);
    if (e.code === 'KeyH') {
      showHitboxes = !showHitboxes;
      applyModeButtons();
    } else if (e.code === 'F3' || (e.code === 'Backquote')) {
      debugVisible = !debugVisible;
      applyModeButtons();
    } else if ((e.code === 'Space' || e.code === 'Enter') && mode !== 'verify' && c0 && c0.simState.phase === 'match_over') {
      initMatch(mode);
    }
  });
  window.addEventListener('keyup', (e) => keyboard.onKeyUp(e));
  window.addEventListener('blur', () => keyboard.clear());
  window.addEventListener('pointerdown', () => audioEngine.unlock());

  [sliderLatency, sliderJitter, sliderLoss].forEach((el) => {
    el.addEventListener('input', updateNetworkLabels);
  });

  btnModeDemo.addEventListener('click', () => initMatch('demo'));
  btnModePvc.addEventListener('click', () => initMatch('pvc'));
  btnModePvp.addEventListener('click', () => initMatch('pvp'));
  btnModeVerify.addEventListener('click', () => initMatch('verify'));
  btnCloseVerify.addEventListener('click', () => initMatch(isDemoQuery ? 'demo' : 'pvc'));

  btnToggleDebug.addEventListener('click', () => {
    debugVisible = !debugVisible;
    applyModeButtons();
    updateDebugDom();
  });

  btnToggleHitbox.addEventListener('click', () => {
    showHitboxes = !showHitboxes;
    applyModeButtons();
  });

  btnMute.addEventListener('click', () => {
    const next = !audioEngine.isMuted();
    audioEngine.setMuted(next);
    btnMute.textContent = next ? '음소거됨' : '소리 켜짐';
    btnMute.classList.toggle('active', !next);
  });

  btnReset.addEventListener('click', () => {
    if (mode === 'verify') startVerify();
    else initMatch(mode);
  });

  // Boot!
  initMatch(mode);
  rafId = requestAnimationFrame(frameLoop);
  window.__stopLoop = () => cancelAnimationFrame(rafId);
})();
