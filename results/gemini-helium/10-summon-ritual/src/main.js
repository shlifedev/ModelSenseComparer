/* main.js — App bootstrap, DPR sizing, URL modes (?force, ?demo, ?verify), Demo Director & DOM sync */
(function (MK) {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const forceParam = params.get('force'); // 3 | 4 | 5 | 5fake | ten
  const charParam = params.get('char');   // optional baekseol | jujakryeon | yunhoeok
  const isDemo = params.get('demo') === '1';
  const isVerify = params.get('verify') === '1';
  const openSilhouettes = params.get('silhouettes') === '1';
  const previewCin = params.get('cinematic'); // optional direct preview for testing
  const previewCt = parseFloat(params.get('ct') || '0');

  // DOM refs
  const stage = document.getElementById('stage');
  const ctx = stage.getContext('2d');
  const pityPill = document.getElementById('pity-pill');
  const btnDex = document.getElementById('btn-dex');
  const btnSpeed = document.getElementById('btn-speed');
  const btnSound = document.getElementById('btn-sound');
  const btnSkip = document.getElementById('btn-skip');
  const idleOverlay = document.getElementById('idle-overlay');
  const forceBadge = document.getElementById('force-badge');
  const resultOverlay = document.getElementById('result-overlay');
  const resultSingle = document.getElementById('result-single');
  const resultSingleCanvas = document.getElementById('result-single-canvas');
  const singleStars = document.getElementById('single-stars');
  const singleName = document.getElementById('single-name');
  const singleTitle = document.getElementById('single-title');
  const singleQuote = document.getElementById('single-quote');
  const singleMeta = document.getElementById('single-meta');
  const resultTen = document.getElementById('result-ten');
  const tenSummary = document.getElementById('ten-summary');
  const tenGrid = document.getElementById('ten-grid');
  const btnReplayCin = document.getElementById('btn-replay-cin');
  const btnPull1 = document.getElementById('btn-pull-1');
  const btnPull10 = document.getElementById('btn-pull-10');
  const btnRes1 = document.getElementById('btn-res-1');
  const btnRes10 = document.getElementById('btn-res-10');
  const btnResHome = document.getElementById('btn-res-home');
  const detailModal = document.getElementById('detail-modal');
  const detailClose = document.getElementById('detail-close');
  const detailCanvas = document.getElementById('detail-canvas');
  const detailStars = document.getElementById('detail-stars');
  const detailName = document.getElementById('detail-name');
  const detailTitle = document.getElementById('detail-title');
  const detailQuote = document.getElementById('detail-quote');
  const detailReplay = document.getElementById('detail-replay');
  const dexModal = document.getElementById('dex-modal');
  const dexClose = document.getElementById('dex-close');
  const dexSilToggle = document.getElementById('dex-sil-toggle');
  const dexGrid = document.getElementById('dex-grid');
  const demoBar = document.getElementById('demo-bar');
  const demoLabel = document.getElementById('demo-label');
  const demoDots = document.getElementById('demo-dots');
  const verifyOverlay = document.getElementById('verify-overlay');
  const verifyBadge = document.getElementById('verify-badge');
  const verifyMeta = document.getElementById('verify-meta');
  const verifyTbody = document.getElementById('verify-tbody');
  const verifyRerun = document.getElementById('verify-rerun');

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let lastFrame = performance.now();
  let dexSilMode = false;
  let lastSingleChar = null;
  let lastDetailChar = null;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    stage.width = Math.round(viewW * dpr);
    stage.height = Math.round(viewH * dpr);
    stage.style.width = viewW + 'px';
    stage.style.height = viewH + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawMiniPortrait(canvas, charId, silMode, bgTint) {
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(96, Math.round((rect.width || 110) * Math.min(2, dpr)));
    const ch = Math.max(114, Math.round((rect.height || 130) * Math.min(2, dpr)));
    canvas.width = cw;
    canvas.height = ch;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, cw, ch);
    const meta = MK.ROSTER_BY_ID[charId];
    if (!meta) return;

    if (!silMode && bgTint) {
      const g = c.createRadialGradient(cw * 0.5, ch * 0.45, 4, cw * 0.5, ch * 0.5, cw * 0.72);
      g.addColorStop(0, meta.rarity === 5 ? 'rgba(240,201,108,0.28)' : meta.rarity === 4 ? 'rgba(66,214,180,0.22)' : 'rgba(212,148,90,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, cw, ch);
    }

    const sc = Math.min(cw / 290, ch / 335);
    MK.Characters.drawCharacter(c, charId, cw * 0.5, ch * 0.53, {
      scale: sc,
      t: 0.4,
      silhouette: Boolean(silMode),
      silhouetteColor: '#12151e',
      compact: cw < 120,
    });
  }

  function formatStars(rarity) {
    return '★'.repeat(rarity).split('').join(' ');
  }

  function renderResultDOM(snap) {
    const session = snap.session;
    if (!session) return;

    if (session.isTen) {
      resultSingle.classList.add('hidden');
      resultTen.classList.remove('hidden');
      btnReplayCin.classList.add('hidden');

      let c5 = 0, c4 = 0, c3 = 0;
      for (const r of session.results) {
        if (r.rarity === 5) c5++;
        else if (r.rarity === 4) c4++;
        else c3++;
      }
      tenSummary.textContent = `5★ ${c5} · 4★ ${c4} · 3★ ${c3}`;
      tenGrid.innerHTML = '';

      session.results.forEach((res, idx) => {
        const ch = MK.ROSTER_BY_ID[res.characterId];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `ten-card r${res.rarity}`;
        card.innerHTML = `
          <span class="ten-card-slot">${idx + 1}</span>
          <canvas></canvas>
          <div class="ten-card-meta">
            <span class="ten-card-stars">${formatStars(res.rarity)}</span>
            <span class="ten-card-name">${ch.name}</span>
            <span class="ten-card-tag">${res.isFakeout ? '페이크 반전' : idx === 9 && res.rarity === 5 ? '마지막 요변' : ch.element}</span>
          </div>
        `;
        card.addEventListener('click', () => openDetail(res));
        tenGrid.appendChild(card);
        const cv = card.querySelector('canvas');
        drawMiniPortrait(cv, ch.id, false, true);
      });
    } else {
      resultTen.classList.add('hidden');
      resultSingle.classList.remove('hidden');
      const res = session.results[0];
      const ch = MK.ROSTER_BY_ID[res.characterId];
      lastSingleChar = ch;

      singleStars.textContent = formatStars(res.rarity);
      singleStars.className = `result-stars r${res.rarity}`;
      singleName.textContent = ch.name;
      singleTitle.textContent = ch.title;
      singleQuote.textContent = `“${ch.quote}”`;
      singleMeta.textContent = res.isFakeout
        ? '4★ 위장 → 5★ 요변 반전 발현!'
        : res.wasHardPity5
        ? '90회 천장 확정 발현'
        : res.wasGuaranteed4
        ? '10회 4★+ 보장 발현'
        : `소성 완료 · 천장 ${session.pity5After}/90`;

      btnReplayCin.classList.toggle('hidden', res.rarity !== 5);
      // Scale up portrait cleanly
      requestAnimationFrame(() => drawMiniPortrait(resultSingleCanvas, ch.id, false, true));
    }
  }

  function openDetail(res) {
    const ch = MK.ROSTER_BY_ID[res.characterId];
    if (!ch) return;
    lastDetailChar = ch;
    detailStars.textContent = formatStars(res.rarity);
    detailStars.className = `result-stars r${res.rarity}`;
    detailName.textContent = ch.name;
    detailTitle.textContent = `${ch.title} · ${ch.element}`;
    detailQuote.textContent = `“${ch.quote}”`;
    detailReplay.classList.toggle('hidden', ch.rarity !== 5);
    detailModal.classList.remove('hidden');
    requestAnimationFrame(() => drawMiniPortrait(detailCanvas, ch.id, false, true));
  }

  function renderDex() {
    dexGrid.innerHTML = '';
    for (const ch of MK.ROSTER) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `dex-cell${dexSilMode ? ' sil' : ''}`;
      cell.innerHTML = `
        <canvas></canvas>
        <div class="dex-cell-name">${ch.name} <span style="opacity:.65;font-size:10px;">${ch.rarity}★</span></div>
        <div class="dex-cell-title">${dexSilMode ? ch.silhouetteNote : ch.title}</div>
      `;
      cell.addEventListener('click', () => {
        dexModal.classList.add('hidden');
        if (ch.rarity === 5) engine.playSoloCinematic(ch.id);
        else openDetail({ characterId: ch.id, rarity: ch.rarity });
      });
      dexGrid.appendChild(cell);
      drawMiniPortrait(cell.querySelector('canvas'), ch.id, dexSilMode, !dexSilMode);
    }
  }

  function syncUI(snap) {
    pityPill.textContent = `천장 ${snap.livePity.pity5}/90 · 4★ ${snap.livePity.pity4}/10`;
    btnSpeed.textContent = `${snap.speed}× 속도`;
    btnSpeed.classList.toggle('active', snap.speed === 2);

    const isIdle = snap.phase === 'IDLE';
    const isResult = snap.phase === 'RESULT';
    idleOverlay.classList.toggle('hidden', !isIdle || isDemo || isVerify || Boolean(previewCin));
    resultOverlay.classList.toggle('hidden', !isResult || isVerify);
    btnSkip.classList.toggle('hidden', isIdle || isResult || isVerify);

    if (isResult && snap.session) {
      renderResultDOM(snap);
    }
  }

  const engine = new MK.RitualEngine({
    onStateChange: syncUI,
    onSoloComplete: () => {
      if (isDemo) demoAdvanceChapter();
    },
  });

  // Expose light inspection handle for debugging without changing runtime logic
  window.__moonKiln = engine;

  // Bind UI buttons
  btnPull1.addEventListener('click', () => {
    MK.Audio.unlock();
    MK.Audio.playUiTap(640);
    engine.startSummon(1);
  });
  btnPull10.addEventListener('click', () => {
    MK.Audio.unlock();
    MK.Audio.playUiTap(720);
    engine.startSummon(10);
  });
  btnRes1.addEventListener('click', () => {
    MK.Audio.unlock();
    engine.startSummon(1);
  });
  btnRes10.addEventListener('click', () => {
    MK.Audio.unlock();
    engine.startSummon(10);
  });
  btnResHome.addEventListener('click', () => {
    MK.Audio.playUiTap(520);
    engine.returnToIdle();
  });
  btnReplayCin.addEventListener('click', () => {
    if (lastSingleChar && lastSingleChar.rarity === 5) {
      MK.Audio.unlock();
      engine.playSoloCinematic(lastSingleChar.id);
    }
  });
  btnSkip.addEventListener('click', () => {
    engine.skip();
  });
  btnSpeed.addEventListener('click', () => {
    engine.setSpeed(engine.speed === 1 ? 2 : 1);
  });
  btnSound.addEventListener('click', () => {
    const nextMute = !MK.Audio.isMuted();
    MK.Audio.setMuted(nextMute);
    btnSound.textContent = nextMute ? '음향 OFF' : '음향 ON';
    btnSound.classList.toggle('active', !nextMute);
  });
  btnDex.addEventListener('click', () => {
    dexModal.classList.remove('hidden');
    renderDex();
  });
  dexClose.addEventListener('click', () => dexModal.classList.add('hidden'));
  dexSilToggle.addEventListener('click', () => {
    dexSilMode = !dexSilMode;
    dexSilToggle.textContent = dexSilMode ? '일러스트 보기' : '실루엣 보기';
    dexSilToggle.classList.toggle('active', dexSilMode);
    renderDex();
  });
  detailClose.addEventListener('click', () => detailModal.classList.add('hidden'));
  detailReplay.addEventListener('click', () => {
    if (lastDetailChar && lastDetailChar.rarity === 5) {
      detailModal.classList.add('hidden');
      engine.playSoloCinematic(lastDetailChar.id);
    }
  });

  // Canvas pointer & keyboard interactions
  function normPos(ev) {
    const rect = stage.getBoundingClientRect();
    return {
      nx: (ev.clientX - rect.left) / Math.max(1, rect.width),
      ny: (ev.clientY - rect.top) / Math.max(1, rect.height),
    };
  }
  stage.addEventListener('pointerdown', (ev) => {
    if (isDemo || isVerify || previewCin) return;
    stage.setPointerCapture(ev.pointerId);
    const { nx, ny } = normPos(ev);
    engine.onPointerDown(nx, ny, viewW, viewH);
  });
  stage.addEventListener('pointermove', (ev) => {
    if (isDemo || isVerify || previewCin) return;
    const { nx, ny } = normPos(ev);
    engine.onPointerMove(nx, ny, viewW, viewH);
  });
  stage.addEventListener('pointerup', (ev) => {
    if (isDemo || isVerify || previewCin) return;
    const { nx, ny } = normPos(ev);
    engine.onPointerUp(nx, ny, viewW, viewH);
  });
  stage.addEventListener('pointercancel', () => engine.onBlur());

  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'ArrowDown') {
      if (dexModal.classList.contains('hidden') && detailModal.classList.contains('hidden')) {
        engine.onKeyConfirm(viewW, viewH);
      }
    } else if (ev.code === 'Escape') {
      dexModal.classList.add('hidden');
      detailModal.classList.add('hidden');
    }
  });

  // Background tab / blur safety: silence audio & drop held drags cleanly
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      engine.onBlur();
      lastFrame = performance.now();
    } else {
      lastFrame = performance.now();
    }
  });
  window.addEventListener('blur', () => engine.onBlur());

  // ==================== DEMO DIRECTOR (?demo=1) ====================
  const DEMO_CHAPTERS = [
    { label: 'DEMO 1/5 · 1회 소환 (4★)', kind: 'pull1' },
    { label: 'DEMO 2/5 · 10회 소환 (마지막 5★)', kind: 'pull10' },
    { label: 'DEMO 3/5 · 5★ 전용 · 백설', kind: 'cin', charId: 'baekseol' },
    { label: 'DEMO 4/5 · 5★ 전용 · 주작련', kind: 'cin', charId: 'jujakryeon' },
    { label: 'DEMO 5/5 · 5★ 전용 · 윤회옥', kind: 'cin', charId: 'yunhoeok' },
  ];
  let demoIdx = 0;
  let demoWait = 0;
  let demoGestureT = 0;

  function buildDemoDots() {
    demoDots.innerHTML = '';
    DEMO_CHAPTERS.forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'demo-dot' + (i === demoIdx ? ' active' : '');
      b.title = DEMO_CHAPTERS[i].label;
      b.addEventListener('click', () => startDemoChapter(i));
      demoDots.appendChild(b);
    });
  }

  function startDemoChapter(i) {
    demoIdx = i % DEMO_CHAPTERS.length;
    demoWait = 0;
    demoGestureT = 0;
    const ch = DEMO_CHAPTERS[demoIdx];
    demoLabel.textContent = ch.label;
    Array.from(demoDots.children).forEach((el, k) => el.classList.toggle('active', k === demoIdx));

    if (ch.kind === 'pull1') {
      engine.startSummon(1, { forceMode: '4', preservePity: true, seed: 0x11223344 });
    } else if (ch.kind === 'pull10') {
      engine.startSummon(10, { forceMode: 'ten', forceCharId: 'baekseol', preservePity: true, seed: 0x44556677 });
    } else {
      engine.playSoloCinematic(ch.charId);
    }
  }

  function demoAdvanceChapter() {
    startDemoChapter((demoIdx + 1) % DEMO_CHAPTERS.length);
  }

  function tickDemo(dt) {
    const ph = engine.phase;
    if (ph === 'BELLOWS') {
      demoGestureT += dt;
      engine.ghost.active = true;
      engine.ghost.alpha = 0.88;
      engine.ghost.pressing = demoGestureT > 0.25;
      engine.ghost.x = 0.5;
      const p = Math.min(1, Math.max(0, (demoGestureT - 0.25) / 1.15));
      engine.ghost.y = 0.70 + p * 0.14;
      if (demoGestureT > 0.25 && !engine.tellTriggered && engine.session) {
        engine.tellTriggered = true;
        MK.Audio.playOmenTell(engine.session.omenTier);
      }
      engine.pullProgress = p;
      if (p >= 1) {
        engine.ghost.active = false;
        engine.completeBellows();
        demoGestureT = 0;
      }
    } else if (ph === 'CRACK') {
      demoGestureT += dt;
      engine.ghost.active = true;
      engine.ghost.alpha = 0.88;
      engine.ghost.pressing = demoGestureT > 0.35;
      const p = Math.min(1, Math.max(0, (demoGestureT - 0.35) / 0.85));
      engine.ghost.x = 0.32 + p * 0.36;
      engine.ghost.y = 0.54 - p * 0.12;
      engine.crackProgress = p;
      if (p >= 1) {
        engine.ghost.active = false;
        engine.triggerOneCrack(viewW, viewH);
        demoGestureT = 0;
      }
    } else if (ph === 'TEN_SHELF' && engine.tenSlotState === 'READY') {
      demoGestureT += dt;
      engine.ghost.active = true;
      engine.ghost.alpha = 0.7;
      engine.ghost.pressing = demoGestureT > 0.18;
      engine.ghost.x = 0.5;
      engine.ghost.y = 0.52;
      if (demoGestureT > 0.26) {
        engine.ghost.active = false;
        engine.triggerCurrentTenSlot(viewW, viewH);
        demoGestureT = 0;
      }
    } else if (ph === 'TEN_FINALE_PRE' && engine.phaseTime > 1.35) {
      demoGestureT += dt;
      engine.ghost.active = true;
      engine.ghost.alpha = 0.9;
      engine.ghost.pressing = demoGestureT > 0.35;
      engine.ghost.x = 0.5;
      engine.ghost.y = 0.45;
      if (demoGestureT > 0.55) {
        engine.ghost.active = false;
        engine.triggerTenFinale(viewW, viewH);
        demoGestureT = 0;
      }
    } else if (ph === 'RESULT') {
      engine.ghost.active = false;
      demoWait += dt;
      const hold = DEMO_CHAPTERS[demoIdx].kind === 'pull10' ? 3.6 : 2.2;
      if (demoWait >= hold) demoAdvanceChapter();
    } else {
      engine.ghost.active = false;
    }
  }

  // ==================== VERIFY MODE (?verify=1) ====================
  function showVerifyScreen() {
    verifyOverlay.classList.remove('hidden');
    verifyBadge.textContent = '측정 중…';
    verifyBadge.className = 'verify-badge';
    verifyTbody.innerHTML = '';

    setTimeout(() => {
      const report = MK.Verify.runVerification();
      verifyBadge.textContent = report.allPass ? 'ALL PASS' : 'CHECK FAIL';
      verifyBadge.className = `verify-badge ${report.allPass ? 'pass' : 'fail'}`;
      verifyMeta.textContent = `실제 추첨 함수 ${report.trials.toLocaleString()}회 · 임의 시점 스킵 ${report.skipTrials}회 · 소요 ${report.elapsedMs}ms`;
      verifyTbody.innerHTML = '';
      for (const c of report.checks) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${c.name}</td>
          <td>${c.measured}</td>
          <td>${c.expected}</td>
          <td><span class="status-pill ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
        `;
        verifyTbody.appendChild(tr);
      }
    }, 30);
  }
  verifyRerun.addEventListener('click', showVerifyScreen);

  // ==================== FORCE MODES (?force=...) ====================
  const FORCE_LABELS = {
    '3': '지정 소환 · 3★',
    '4': '지정 소환 · 4★',
    '5': '지정 소환 · 5★',
    '5fake': '지정 소환 · 5★ 페이크(4★→5★)',
    'ten': '지정 소환 · 10회 (마지막 5★)',
  };

  if (isVerify) {
    showVerifyScreen();
  } else if (isDemo) {
    demoBar.classList.remove('hidden');
    buildDemoDots();
    startDemoChapter(0);
  } else if (forceParam && FORCE_LABELS[forceParam]) {
    forceBadge.textContent = FORCE_LABELS[forceParam];
    forceBadge.classList.remove('hidden');
    const isTenForce = forceParam === 'ten';
    engine.startSummon(isTenForce ? 10 : 1, {
      forceMode: forceParam,
      forceCharId: charParam || undefined,
      preservePity: true,
    });
  } else if (previewCin && MK.ROSTER_BY_ID[previewCin]) {
    engine.playSoloCinematic(previewCin);
    engine.phaseTime = isNaN(previewCt) ? 0 : previewCt;
  } else {
    syncUI(engine.getStateSnapshot());
    if (openSilhouettes) {
      dexSilMode = true;
      dexSilToggle.textContent = '일러스트 보기';
      dexSilToggle.classList.add('active');
      dexModal.classList.remove('hidden');
      renderDex();
    }
  }

  // Main animation loop
  function frame(now) {
    const rawDt = Math.max(0, (now - lastFrame) / 1000);
    lastFrame = now;
    const clampedDt = Math.min(0.05, rawDt);

    if (!document.hidden && !isVerify) {
      if (previewCin && MK.ROSTER_BY_ID[previewCin]) {
        // Static freeze at requested preview timestamp when ?cinematic=...&ct=...
        MK.Cinematics.render(ctx, viewW, viewH, Math.max(0.75, Math.min(1.45, Math.min(viewW / 390, viewH / 844))), previewCin, previewCt);
      } else {
        if (isDemo) tickDemo(clampedDt);
        engine.step(clampedDt, viewW, viewH);
        engine.render(ctx, viewW, viewH);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(window.MK = window.MK || {});
