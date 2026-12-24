(function (S) {
  'use strict';

  const C = S.CONFIG;
  const U = S.utils;

  function parseParams() {
    const q = new URLSearchParams(window.location.search || '');
    const demo = q.get('demo') === '1' || q.get('demo') === 'true';
    const phRaw = parseInt(q.get('phase') || '1', 10);
    const startPhase = phRaw === 2 || phRaw === 3 ? phRaw : 1;
    return { demoMode: demo, startPhase };
  }

  function rankFromStats(t) {
    let score = 0;
    score += Math.min(40, t.stats.parries * 4);
    score += Math.min(20, t.stats.perfectDodges * 4);
    score += t.stats.damageTaken === 0 ? 40 : t.stats.damageTaken <= 40 ? 28 : t.stats.damageTaken <= 90 ? 16 : 6;
    if (score >= 82) return 'S';
    if (score >= 62) return 'A';
    if (score >= 42) return 'B';
    return 'C';
  }

  function boot() {
    const canvas = document.getElementById('game-canvas');
    const params = parseParams();
    const game = new S.BossGame(canvas, params);

    // DOM refs
    const els = {
      titleOverlay: document.getElementById('title-overlay'),
      victoryOverlay: document.getElementById('victory-overlay'),
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossHpGhost: document.getElementById('boss-hp-ghost'),
      bossPostureFill: document.getElementById('boss-posture-fill'),
      bossPhaseLabel: document.getElementById('boss-phase-label'),
      playerHpFill: document.getElementById('player-hp-fill'),
      playerHpText: document.getElementById('player-hp-text'),
      playerResolveFill: document.getElementById('player-resolve-fill'),
      playerResolveTag: document.getElementById('player-resolve-tag'),
      banner: document.getElementById('center-banner'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSub: document.getElementById('banner-sub'),
      skipBtn: document.getElementById('skip-btn'),
      demoBadge: document.getElementById('demo-badge'),
      keyHint: document.getElementById('key-hint'),
      debugPanel: document.getElementById('debug-panel'),
      btnStart: document.getElementById('btn-start'),
      btnStartDemo: document.getElementById('btn-start-demo'),
      btnRetry: document.getElementById('btn-retry'),
      btnShake: document.getElementById('btn-shake'),
      btnFlash: document.getElementById('btn-flash'),
      btnMute: document.getElementById('btn-mute'),
      btnTitleShake: document.getElementById('btn-title-shake'),
      btnTitleFlash: document.getElementById('btn-title-flash'),
      vRank: document.getElementById('v-rank'),
      vTime: document.getElementById('v-time'),
      vParries: document.getElementById('v-parries'),
      vDodges: document.getElementById('v-dodges'),
      vUlts: document.getElementById('v-ults'),
      vDmg: document.getElementById('v-dmg'),
    };

    // Button listeners
    els.btnStart.addEventListener('click', () => game.startBattle(params.startPhase));
    els.btnStartDemo.addEventListener('click', () => {
      game.demoMode = true;
      game.startBattle(1);
    });
    els.btnRetry.addEventListener('click', () => {
      game.demoMode = false;
      game.restartBattle();
    });
    els.skipBtn.addEventListener('click', () => game.skipTransition());

    const syncToggleButtons = (t) => {
      const sText = t.reducedShake ? '흔들림: 낮음' : '흔들림: 기본';
      const fText = t.reducedFlash ? '번쩍임: 낮음' : '번쩍임: 기본';
      els.btnShake.textContent = sText;
      els.btnFlash.textContent = fText;
      els.btnTitleShake.textContent = sText;
      els.btnTitleFlash.textContent = fText;
      els.btnShake.classList.toggle('active', t.reducedShake);
      els.btnFlash.classList.toggle('active', t.reducedFlash);
      els.btnTitleShake.classList.toggle('active', t.reducedShake);
      els.btnTitleFlash.classList.toggle('active', t.reducedFlash);
      els.btnMute.textContent = t.audio.muted ? '소리: 꺼짐' : '소리: 켜짐';
      els.btnMute.classList.toggle('active', t.audio.muted);
    };

    els.btnShake.addEventListener('click', () => game.setReducedShake(!game.reducedShake));
    els.btnTitleShake.addEventListener('click', () => game.setReducedShake(!game.reducedShake));
    els.btnFlash.addEventListener('click', () => game.setReducedFlash(!game.reducedFlash));
    els.btnTitleFlash.addEventListener('click', () => game.setReducedFlash(!game.reducedFlash));
    els.btnMute.addEventListener('click', () => game.toggleMute());

    // Live UI sync (throttled cleanly inside rAF)
    let lastDebugHtml = '';
    game.onUIUpdate = (t) => {
      const inTitle = t.mode === 'TITLE';
      const inVictory = t.mode === 'VICTORY';

      els.titleOverlay.classList.toggle('hidden', !inTitle);
      els.victoryOverlay.classList.toggle('hidden', !inVictory);
      els.hudTop.classList.toggle('hidden', inTitle || inVictory);
      els.hudBottom.classList.toggle('hidden', inTitle || inVictory);

      syncToggleButtons(t);

      // Boss HP & Ghost bar & Posture
      const hpPct = U.clamp((t.boss.hp / t.boss.maxHp) * 100, 0, 100);
      const ghostPct = U.clamp((game.boss.displayHp / t.boss.maxHp) * 100, 0, 100);
      els.bossHpFill.style.width = hpPct.toFixed(2) + '%';
      els.bossHpGhost.style.width = ghostPct.toFixed(2) + '%';
      els.bossPostureFill.style.width = U.clamp((t.boss.posture / C.BOSS_MAX_POSTURE) * 100, 0, 100).toFixed(1) + '%';

      const phaseNames = {
        1: 'I · 침묵의 해시계',
        2: 'II · 추락하는 성좌',
        3: `III · 일식의 톱니 (${t.gravLabel === 'RIGHT' ? '오른벽' : t.gravLabel === 'LEFT' ? '왼벽' : t.gravLabel === 'UP' ? '천장' : '바닥'})`,
      };
      els.bossPhaseLabel.textContent = phaseNames[t.phase] || phaseNames[1];

      // Player bars
      const pHpPct = U.clamp((t.player.hp / t.player.maxHp) * 100, 0, 100);
      els.playerHpFill.style.width = pHpPct.toFixed(1) + '%';
      els.playerHpText.textContent = `${t.player.hp}/${t.player.maxHp}`;
      els.playerResolveFill.style.width = U.clamp(t.player.resolve, 0, 100).toFixed(1) + '%';
      const ultReady = t.player.resolve >= 100;
      els.playerResolveTag.classList.toggle('ready', ultReady);
      els.playerResolveTag.textContent = ultReady ? '필살기 준비! [R / F]' : `결의 ${t.player.resolve}%`;

      // Context-sensitive key hint strip per phase
      if (t.phase === 1) {
        els.keyHint.textContent = 'A/D 이동 · SPACE 도약 · J/좌클릭 공격 · K/우클릭 패링 · SHIFT 회피 · R 필살기';
      } else if (t.phase === 2) {
        els.keyHint.textContent = 'WASD 비행 이동 · SPACE 상승 · J/좌클릭 공격 · K/우클릭 패링 · SHIFT 8방향 회피';
      } else {
        const gInfo = C.GRAVITIES[t.gravIndex];
        els.keyHint.textContent = `${gInfo.hint} · K/우클릭 패링 · SHIFT 회피 · R 필살기`;
      }

      // Skip button (shown when replaying a seen transition)
      els.skipBtn.classList.toggle('hidden', !t.skipAvailable);

      // Demo badge
      els.demoBadge.classList.toggle('hidden', !t.demoMode || inTitle || inVictory);

      // Center banner
      const showBanner = !!t.bannerTitle && !inTitle && !inVictory;
      els.banner.classList.toggle('hidden', !showBanner);
      if (showBanner) {
        els.bannerTitle.textContent = t.bannerTitle;
        els.bannerSub.textContent = t.bannerSub;
      }

      // Victory card stats
      if (inVictory) {
        els.vRank.textContent = rankFromStats(t);
        els.vTime.textContent = U.formatTime(t.combatTime);
        els.vParries.textContent = `${t.stats.parries}회 (최대연속 ${t.stats.maxParryChain})`;
        els.vDodges.textContent = `${t.stats.perfectDodges}회`;
        els.vUlts.textContent = `${t.stats.ultimates}회`;
        els.vDmg.textContent = `${t.stats.damageTaken}`;
      }

      // F3 Debug Telemetry Panel
      els.debugPanel.classList.toggle('hidden', !t.debugOverlay);
      if (t.debugOverlay) {
        const bufStr = t.buffer.length
          ? t.buffer.map((b) => `${b.action}(${b.ms}ms${b.held ? '·HOLD' : ''})`).join(', ')
          : '비어 있음';
        const contStr = t.lastTransitionContinuity
          ? `→P${t.lastTransitionContinuity.toPhase} cam(Δ${t.lastTransitionContinuity.camDx},Δ${t.lastTransitionContinuity.camDy},Δz${t.lastTransitionContinuity.camDZoom}) pl(Δ${t.lastTransitionContinuity.playerDx},Δ${t.lastTransitionContinuity.playerDy})`
          : '대기';
        const html = [
          `<b>[F3 디버그]</b> ${t.mode} · P${t.phase} · ${t.fps} FPS (${t.frameMs}ms)`,
          `timeScale: ${t.timeScale}x · hitstop: ${t.hitstopMs}ms · 중력: ${t.gravLabel}`,
          `플레이어: (${t.player.x}, ${t.player.y}) ${t.player.state} · HP ${t.player.hp} · 결의 ${t.player.resolve}%`,
          `무적 프레임: ${t.player.iframeMs > 0 ? `<span class="dbg-cyan">${t.player.iframeMs}ms (${t.player.iframeReason})</span>` : '0ms'}`,
          `입력 버퍼: <span class="dbg-gold">${bufStr}</span>`,
          `보스: (${t.boss.x}, ${t.boss.y}) ${t.boss.state}/${t.boss.pattern || '-'} · HP ${t.boss.hp} · 자세 ${t.boss.posture}`,
          `음악: ${t.audio.bpm}BPM · Bar ${t.audio.bar}.${t.audio.beat} · Layer P${t.audio.activePhase}${t.audio.queuedPhase ? `→P${t.audio.queuedPhase}` : ''} · Δ${t.audio.lastDeltaMs}ms`,
          `카메라: (${t.cam.x}, ${t.cam.y}) z=${t.cam.zoom} a=${t.cam.angle}`,
          `전환 연속성: ${contStr}`,
          `기시감(건너뛰기): P2=${t.seenTransitions[2]} P3=${t.seenTransitions[3]}`,
        ].join('<br>');
        if (html !== lastDebugHtml) {
          els.debugPanel.innerHTML = html;
          lastDebugHtml = html;
        }
      }
    };

    game.start();
  }

  window.addEventListener('DOMContentLoaded', boot);
})(window.Solvex = window.Solvex || {});
