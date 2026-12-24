// Main application orchestrator for NOCTURNE CARILLON (천문 종루: 성명 공명).
// Handles URL review modes (?force=, ?demo=1, ?verify=1), tactile pointer gestures,
// 60fps loop with visibilitychange resilience, 10-pull tapestry UI, and 12-character Codex / Silhouette viewer.

import { createRng, createSeed } from './rng.js';
import { CHARACTERS, POOL_BY_RARITY, getCharacterById } from './characters.js';
import { createInitialGachaState, commitSummonBatch } from './gacha.js';
import { RitualStateMachine, PHASE } from './ritualStateMachine.js';
import { RitualRenderer } from './renderer.js';
import { SoundEngine } from './audio.js';
import { getCharacterSprite } from './illustrations.js';
import { runVerificationSuite } from './verify.js';

function parseQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const forceRaw = (params.get('force') || '').trim().toLowerCase();
  const charRaw = (params.get('char') || '').trim().toLowerCase();
  return {
    force: ['3', '4', '5', '5fake', 'ten'].includes(forceRaw) ? forceRaw : null,
    char: ['solaris', 'nereid', 'vesper'].includes(charRaw) ? charRaw : null,
    demo: params.get('demo') === '1',
    verify: params.get('verify') === '1'
  };
}

function renderSpriteToCanvas(targetCanvas, characterId, silhouetteMode = false) {
  const ctx = targetCanvas.getContext('2d');
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  ctx.clearRect(0, 0, w, h);
  const sprite = getCharacterSprite(characterId, silhouetteMode ? 'silhouette' : 'full', silhouetteMode ? '#090d16' : null);
  const scale = Math.min((w * 0.92) / sprite.width, (h * 0.94) / sprite.height);
  const dw = sprite.width * scale;
  const dh = sprite.height * scale;
  ctx.drawImage(sprite, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export function bootApp() {
  const query = parseQueryParams();
  const appEl = document.getElementById('app');
  const verifyRoot = document.getElementById('verify-root');

  // --- VERIFY MODE (?verify=1) ---
  if (query.verify) {
    appEl.hidden = true;
    verifyRoot.hidden = false;
    runVerificationSuite(verifyRoot);
    return;
  }

  verifyRoot.hidden = true;
  appEl.hidden = false;

  // Core instances
  const canvas = document.getElementById('ritual-canvas');
  const stageEl = document.getElementById('stage');
  const machine = new RitualStateMachine();
  const renderer = new RitualRenderer(canvas);
  const sound = new SoundEngine();
  const rng = createRng(createSeed());

  // Persistent canonical session state (NEVER mutated by playback/skip)
  let gachaState = createInitialGachaState();
  const ownedIds = new Set();
  let forceFiveStarCycle = 0;

  // Demo controller state
  const demoState = {
    active: query.demo,
    stepIndex: 0,
    resultHoldMs: 0,
    completed: false,
    steps: [
      {
        label: 'DEMO 1/3 · 1회 소환 (페이크 5★ · 솔라리스)',
        count: 1,
        forceMode: { type: 'single', rarity: 5, isFakeout: true, characterId: 'solaris' },
        holdResultMs: 2400
      },
      {
        label: 'DEMO 2/3 · 10회 소환 (마지막 장 5★ · 네레이드)',
        count: 10,
        forceMode: { type: 'ten_final_5', isFakeout: false, characterId: 'nereid' },
        holdResultMs: 3200
      },
      {
        label: 'DEMO 3/3 · 5★ 진정 전조 & 전용 연출 (베스퍼)',
        count: 1,
        forceMode: { type: 'single', rarity: 5, isFakeout: false, characterId: 'vesper' },
        holdResultMs: 2800
      }
    ]
  };

  if (demoState.active) {
    window.__demo = { done: false, currentAct: 0, totalActs: demoState.steps.length };
  }

  // DOM Elements
  const uiTopPity5 = document.getElementById('pity5-val');
  const uiTopPity4 = document.getElementById('pity4-val');
  const uiCodexCount = document.getElementById('codex-count');
  const pityCluster = document.querySelector('.pity-cluster');
  const btnSpeed = document.getElementById('btn-speed');
  const btnMute = document.getElementById('btn-mute');
  const btnSkip = document.getElementById('btn-skip');
  const btnCodex = document.getElementById('btn-codex');

  const idleHud = document.getElementById('idle-hud');
  const btnSummon1 = document.getElementById('btn-summon-1');
  const btnSummon10 = document.getElementById('btn-summon-10');

  const bannerBar = document.getElementById('mode-banner');
  const bannerText = document.getElementById('mode-banner-text');
  const bannerAction = document.getElementById('mode-banner-action');

  const singleResultOverlay = document.getElementById('single-result-overlay');
  const singleStars = document.getElementById('single-stars');
  const singleNewBadge = document.getElementById('single-new-badge');
  const singleNameEn = document.getElementById('single-name-en');
  const singleNameKo = document.getElementById('single-name-ko');
  const singleTitle = document.getElementById('single-title');
  const singleQuote = document.getElementById('single-quote');
  const btnSingleReplayCut = document.getElementById('btn-single-replay-cut');
  const btnSingleAgain = document.getElementById('btn-single-again');
  const btnSingleHome = document.getElementById('btn-single-home');

  const tenResultOverlay = document.getElementById('ten-result-overlay');
  const tenGrid = document.getElementById('ten-grid');
  const tenSummaryLine = document.getElementById('ten-summary-line');
  const btnTenAgain = document.getElementById('btn-ten-again');
  const btnTenHome = document.getElementById('btn-ten-home');

  const codexModal = document.getElementById('codex-modal');
  const codexGrid = document.getElementById('codex-grid');
  const btnCodexClose = document.getElementById('btn-codex-close');
  const btnSilhouetteToggle = document.getElementById('btn-silhouette-toggle');

  const inspectModal = document.getElementById('inspect-modal');
  const inspectCanvas = document.getElementById('inspect-canvas');
  const inspectStars = document.getElementById('inspect-stars');
  const inspectName = document.getElementById('inspect-name');
  const inspectTitle = document.getElementById('inspect-title');
  const inspectQuote = document.getElementById('inspect-quote');
  const inspectSilhouetteTag = document.getElementById('inspect-silhouette-tag');
  const btnInspectCutscene = document.getElementById('btn-inspect-cutscene');
  const btnInspectClose = document.getElementById('btn-inspect-close');

  let activeForce = query.force;
  let lastCount = 1;
  let codexSilhouetteMode = false;
  let inspectingCharId = null;

  // --- Helpers ---

  function pickNextFiveStarId() {
    if (query.char) return query.char;
    const pool = POOL_BY_RARITY[5];
    const id = pool[forceFiveStarCycle % pool.length].id;
    forceFiveStarCycle++;
    return id;
  }

  function buildForceModeFromKey(forceKey) {
    if (!forceKey) return { count: 1, forceMode: null };
    if (forceKey === '3') return { count: 1, forceMode: { type: 'single', rarity: 3 } };
    if (forceKey === '4') return { count: 1, forceMode: { type: 'single', rarity: 4 } };
    if (forceKey === '5') {
      return { count: 1, forceMode: { type: 'single', rarity: 5, isFakeout: false, characterId: pickNextFiveStarId() } };
    }
    if (forceKey === '5fake') {
      return { count: 1, forceMode: { type: 'single', rarity: 5, isFakeout: true, characterId: pickNextFiveStarId() } };
    }
    if (forceKey === 'ten') {
      return { count: 10, forceMode: { type: 'ten_final_5', isFakeout: false, characterId: pickNextFiveStarId() } };
    }
    return { count: 1, forceMode: null };
  }

  function updatePityHud() {
    uiTopPity5.textContent = `${gachaState.pity5}/90`;
    uiTopPity4.textContent = `${gachaState.pity4}/10`;
    uiCodexCount.textContent = `${ownedIds.size}/12`;
  }

  function updateModeBanner() {
    if (demoState.active) {
      bannerBar.hidden = false;
      if (demoState.completed) {
        bannerText.textContent = 'DEMO 완료 · 1회 · 10회 · 5★ 3인 전용 연출 재생 완료';
        bannerAction.textContent = '다시 재생';
      } else {
        const st = demoState.steps[demoState.stepIndex];
        bannerText.textContent = st ? st.label : 'DEMO 진행 중';
        bannerAction.textContent = '자유 모드';
      }
    } else if (activeForce) {
      bannerBar.hidden = false;
      const labels = {
        '3': '심사 모드 · ?force=3 (3★ 확정)',
        '4': '심사 모드 · ?force=4 (4★ 확정)',
        '5': '심사 모드 · ?force=5 (5★ 확정)',
        '5fake': '심사 모드 · ?force=5fake (4★→5★ 페이크 확정)',
        'ten': '심사 모드 · ?force=ten (10번째 5★ 확정 10회)'
      };
      bannerText.textContent = labels[activeForce] || `심사 모드 · ${activeForce}`;
      bannerAction.textContent = '자유 전환';
    } else {
      bannerBar.hidden = true;
    }
    stageEl.classList.toggle('has-banner', !bannerBar.hidden);
  }

  function syncOverlaysToPhase() {
    const phase = machine.phase;
    const isIdle = phase === PHASE.IDLE;
    const isResult = phase === PHASE.RESULT;
    const isCinematic = phase === PHASE.CINEMATIC_5STAR;
    const isSingleResult = isResult && machine.outcome && machine.outcome.count === 1;
    const isTenResult = isResult && machine.outcome && machine.outcome.count === 10;

    idleHud.hidden = !isIdle;
    btnSkip.hidden = isIdle || isResult;
    // Keep top bar spacious on 390px: hide Codex button during active rituals, and hide pity counter during 5★ cinematics!
    btnCodex.hidden = !(isIdle || isResult);
    if (pityCluster) pityCluster.hidden = isCinematic;
    singleResultOverlay.hidden = !isSingleResult;
    tenResultOverlay.hidden = !isTenResult;

    if (isSingleResult) {
      populateSingleResult(machine.outcome.items[0]);
      updatePityHud();
    } else if (isTenResult) {
      populateTenResult(machine.outcome);
      updatePityHud();
    }
  }

  function populateSingleResult(item) {
    const ch = getCharacterById(item.characterId);
    singleStars.textContent = '★'.repeat(item.rarity);
    singleStars.className = `result-stars rarity-${item.rarity}`;
    singleNewBadge.hidden = !item.isNew;
    singleNameEn.textContent = ch.nameEn;
    singleNameKo.textContent = ch.name;
    singleTitle.textContent = `${ch.title} · ${ch.aspect}`;
    singleQuote.textContent = ch.quote;
    btnSingleReplayCut.hidden = item.rarity !== 5;
    btnSingleAgain.textContent = activeForce ? '같은 조건 다시 소환' : '1회 다시 공명';
  }

  function populateTenResult(outcome) {
    const count5 = outcome.items.filter((i) => i.rarity === 5).length;
    const count4 = outcome.items.filter((i) => i.rarity === 4).length;
    const count3 = outcome.items.filter((i) => i.rarity === 3).length;
    tenSummaryLine.textContent = `5★ ${count5}  ·  4★ ${count4}  ·  3★ ${count3}`;

    tenGrid.innerHTML = '';
    outcome.items.forEach((item, idx) => {
      const ch = getCharacterById(item.characterId);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ten-card rarity-${item.rarity}${idx === 9 && item.rarity === 5 ? ' finale-card' : ''}`;
      card.innerHTML = `
        <canvas class="ten-thumb" width="128" height="160"></canvas>
        <div class="ten-card-info">
          <div class="ten-card-top">
            <span class="ten-slot-num">#${idx + 1}</span>
            ${item.isNew ? '<span class="ten-new">NEW</span>' : ''}
          </div>
          <div class="ten-card-stars">${'★'.repeat(item.rarity)}</div>
          <div class="ten-card-name">${ch.name}</div>
          <div class="ten-card-sub">${ch.title}</div>
        </div>
      `;
      const thumb = card.querySelector('.ten-thumb');
      renderSpriteToCanvas(thumb, ch.id, false);
      card.addEventListener('click', () => openInspectModal(ch.id));
      tenGrid.appendChild(card);
    });
  }

  /**
   * Commits a summon outcome atomically BEFORE starting playback.
   * From this moment on, outcome + stateAfter + ownedAfter are 100% locked.
   */
  function startSummon(count, forceMode = null, options = {}) {
    sound.unlock();
    sound.stopAllVoices();
    lastCount = count;

    const outcome = commitSummonBatch(gachaState, count, rng, ownedIds, forceMode);
    // Commit canonical state immediately so skipping/backgrounding can never desync!
    gachaState = outcome.stateAfter;
    for (const id of outcome.ownedAfter) ownedIds.add(id);

    renderer.clearSwipeTrail();
    machine.startRitual(outcome, {
      autoGuide: Boolean(options.autoGuide),
      startDirectlyInCutscene: Boolean(options.startDirectlyInCutscene)
    });
    syncOverlaysToPhase();
  }

  function replayFiveStarCutscene(characterId) {
    sound.unlock();
    sound.stopAllVoices();
    const outcome = commitSummonBatch(
      gachaState,
      1,
      rng,
      ownedIds,
      { type: 'single', rarity: 5, isFakeout: false, characterId }
    );
    // Keep pity counters untouched during pure Codex/Result cutscene replay!
    machine.startRitual(outcome, { startDirectlyInCutscene: true });
    syncOverlaysToPhase();
  }

  // --- Demo Sequence Director (?demo=1) ---

  function startDemoAct(idx) {
    if (idx >= demoState.steps.length) {
      demoState.completed = true;
      window.__demo = { done: true, currentAct: demoState.steps.length, totalActs: demoState.steps.length };
      updateModeBanner();
      return;
    }
    demoState.stepIndex = idx;
    demoState.resultHoldMs = 0;
    demoState.completed = false;
    window.__demo = { done: false, currentAct: idx + 1, totalActs: demoState.steps.length };
    updateModeBanner();

    const step = demoState.steps[idx];
    startSummon(step.count, step.forceMode, { autoGuide: true });
  }

  // --- Codex & Inspect Modals ---

  function renderCodexGrid() {
    codexGrid.innerHTML = '';
    for (const ch of CHARACTERS) {
      const unlocked = ownedIds.has(ch.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `codex-card rarity-${ch.rarity}${unlocked ? ' unlocked' : ''}`;
      card.innerHTML = `
        <div class="codex-thumb-wrap${codexSilhouetteMode ? ' silhouette-bg' : ''}">
          <canvas class="codex-thumb" width="160" height="200"></canvas>
        </div>
        <div class="codex-meta">
          <span class="codex-stars">${'★'.repeat(ch.rarity)}</span>
          <span class="codex-name">${ch.name}</span>
          <span class="codex-sub">${ch.title}</span>
        </div>
      `;
      const c = card.querySelector('.codex-thumb');
      renderSpriteToCanvas(c, ch.id, codexSilhouetteMode);
      card.addEventListener('click', () => openInspectModal(ch.id));
      codexGrid.appendChild(card);
    }
  }

  function openInspectModal(characterId) {
    inspectingCharId = characterId;
    const ch = getCharacterById(characterId);
    inspectStars.textContent = '★'.repeat(ch.rarity);
    inspectStars.className = `result-stars rarity-${ch.rarity}`;
    inspectName.textContent = `${ch.name} · ${ch.nameEn}`;
    inspectTitle.textContent = `${ch.title} (${ch.aspect})`;
    inspectQuote.textContent = ch.quote;
    inspectSilhouetteTag.textContent = `실루엣 특징: ${ch.silhouetteTag}`;
    btnInspectCutscene.hidden = ch.rarity !== 5;
    renderSpriteToCanvas(inspectCanvas, ch.id, false);
    inspectModal.hidden = false;
  }

  // --- Tactile Pointer Interaction (Unified Mouse + Touch via Pointer Events) ---

  const pointer = {
    active: false,
    id: null,
    mode: null, // 'PULL' | 'CLEAVE' | 'PARALLAX'
    startX: 0,
    startY: 0,
    startTs: 0,
    maxDist: 0
  };

  function getCanvasLocalPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top
    };
  }

  canvas.addEventListener('pointerdown', (ev) => {
    sound.unlock();
    const pos = getCanvasLocalPos(ev);
    const zones = renderer.getInteractiveZones();

    // Direct pull on the altar striker even from IDLE!
    if (machine.phase === PHASE.IDLE) {
      const distStriker = Math.hypot(pos.x - zones.strikerRestX, pos.y - zones.strikerRestY);
      if (distStriker <= zones.strikerHitRadius * 1.45) {
        const spec = activeForce ? buildForceModeFromKey(activeForce) : { count: 1, forceMode: null };
        startSummon(spec.count, spec.forceMode, { autoGuide: false });
        machine.beginPull();
        pointer.active = true;
        pointer.id = ev.pointerId;
        pointer.mode = 'PULL';
        pointer.startX = pos.x;
        pointer.startY = pos.y;
        pointer.startTs = performance.now();
        pointer.maxDist = 0;
        try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
      }
      return;
    }

    if (machine.phase === PHASE.AWAIT_PULL) {
      // Allow grabbing striker (or anywhere in lower half to pull!)
      pointer.active = true;
      pointer.id = ev.pointerId;
      pointer.mode = 'PULL';
      pointer.startX = pos.x;
      pointer.startY = pos.y;
      pointer.startTs = performance.now();
      pointer.maxDist = 0;
      machine.beginPull();
      try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
      return;
    }

    if (machine.phase === PHASE.AWAIT_CLEAVE || (machine.phase === PHASE.RESONANCE_BUILD && machine.phaseElapsedMs >= 550)) {
      pointer.active = true;
      pointer.id = ev.pointerId;
      pointer.mode = 'CLEAVE';
      pointer.startX = pos.x;
      pointer.startY = pos.y;
      pointer.startTs = performance.now();
      pointer.maxDist = 0;
      renderer.addSwipePoint(pos.x, pos.y);
      try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
      return;
    }

    if (machine.phase === PHASE.TEN_FINAL_CONVERGENCE || machine.phase === PHASE.TEN_CASCADE) {
      machine.triggerCleave();
      return;
    }

    if (machine.phase === PHASE.RESULT && machine.outcome && machine.outcome.count === 1) {
      pointer.active = true;
      pointer.id = ev.pointerId;
      pointer.mode = 'PARALLAX';
      try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    const pos = getCanvasLocalPos(ev);

    // Subtle live parallax on hover or drag during Single Result!
    if (machine.phase === PHASE.RESULT && machine.outcome && machine.outcome.count === 1) {
      const nx = (pos.x / renderer.width - 0.5) * 2;
      const ny = (pos.y / renderer.height - 0.5) * 2;
      renderer.setParallax(nx, ny);
    }

    if (!pointer.active || ev.pointerId !== pointer.id) return;

    const dx = pos.x - pointer.startX;
    const dy = pos.y - pointer.startY;
    const dist = Math.hypot(dx, dy);
    if (dist > pointer.maxDist) pointer.maxDist = dist;

    if (pointer.mode === 'PULL' && machine.phase === PHASE.AWAIT_PULL) {
      const zones = renderer.getInteractiveZones();
      const progress = Math.max(0, dy / zones.strikerMaxDragY);
      machine.updatePull(progress);
    } else if (pointer.mode === 'CLEAVE') {
      renderer.addSwipePoint(pos.x, pos.y);
      const swipeProgress = dist / Math.max(70, renderer.width * 0.28);
      machine.updateCleave(swipeProgress);
    }
  });

  function finishPointer(ev) {
    if (!pointer.active || ev.pointerId !== pointer.id) return;
    const elapsed = performance.now() - pointer.startTs;
    const wasQuickTap = elapsed < 260 && pointer.maxDist < 16;

    if (pointer.mode === 'PULL' && machine.phase === PHASE.AWAIT_PULL) {
      if (wasQuickTap) {
        machine.triggerQuickPull();
      } else {
        machine.releasePull();
      }
    } else if (pointer.mode === 'CLEAVE') {
      if (wasQuickTap || pointer.maxDist >= 42) {
        machine.triggerCleave();
      }
    }

    pointer.active = false;
    pointer.id = null;
    pointer.mode = null;
  }

  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);

  // --- UI Button Bindings ---

  btnSummon1.addEventListener('click', () => {
    demoState.active = false;
    updateModeBanner();
    const spec = activeForce ? buildForceModeFromKey(activeForce) : { count: 1, forceMode: null };
    startSummon(spec.count, spec.forceMode);
  });

  btnSummon10.addEventListener('click', () => {
    demoState.active = false;
    updateModeBanner();
    const spec = activeForce === 'ten'
      ? buildForceModeFromKey('ten')
      : { count: 10, forceMode: null };
    startSummon(spec.count, spec.forceMode);
  });

  btnSpeed.addEventListener('click', () => {
    sound.unlock();
    const next = machine.speed === 1 ? 2 : 1;
    machine.setSpeed(next);
    btnSpeed.textContent = `${next}×`;
    btnSpeed.classList.toggle('active', next === 2);
  });

  btnMute.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    btnMute.textContent = sound.muted ? '음소거' : '소리';
    btnMute.classList.toggle('active', sound.muted);
  });

  btnSkip.addEventListener('click', () => {
    sound.unlock();
    sound.stopAllVoices();
    machine.skip();
    syncOverlaysToPhase();
  });

  btnSingleAgain.addEventListener('click', () => {
    demoState.active = false;
    updateModeBanner();
    if (activeForce) {
      const spec = buildForceModeFromKey(activeForce);
      startSummon(spec.count, spec.forceMode);
    } else {
      startSummon(1, null);
    }
  });

  btnSingleHome.addEventListener('click', () => {
    demoState.active = false;
    sound.stopAllVoices();
    machine.resetToIdle();
    updateModeBanner();
    syncOverlaysToPhase();
  });

  btnSingleReplayCut.addEventListener('click', () => {
    if (machine.outcome && machine.outcome.items[0] && machine.outcome.items[0].rarity === 5) {
      replayFiveStarCutscene(machine.outcome.items[0].characterId);
    }
  });

  btnTenAgain.addEventListener('click', () => {
    demoState.active = false;
    updateModeBanner();
    if (activeForce === 'ten') {
      const spec = buildForceModeFromKey('ten');
      startSummon(spec.count, spec.forceMode);
    } else {
      startSummon(10, null);
    }
  });

  btnTenHome.addEventListener('click', () => {
    demoState.active = false;
    sound.stopAllVoices();
    machine.resetToIdle();
    updateModeBanner();
    syncOverlaysToPhase();
  });

  bannerAction.addEventListener('click', () => {
    if (demoState.active && demoState.completed) {
      startDemoAct(0);
    } else {
      demoState.active = false;
      activeForce = null;
      sound.stopAllVoices();
      machine.resetToIdle();
      updateModeBanner();
      syncOverlaysToPhase();
    }
  });

  btnCodex.addEventListener('click', () => {
    sound.unlock();
    renderCodexGrid();
    codexModal.hidden = false;
  });

  btnCodexClose.addEventListener('click', () => {
    codexModal.hidden = true;
  });

  btnSilhouetteToggle.addEventListener('click', () => {
    codexSilhouetteMode = !codexSilhouetteMode;
    btnSilhouetteToggle.textContent = codexSilhouetteMode ? '일러스트 보기' : '실루엣 확인';
    btnSilhouetteToggle.classList.toggle('active', codexSilhouetteMode);
    renderCodexGrid();
  });

  btnInspectClose.addEventListener('click', () => {
    inspectModal.hidden = true;
  });

  btnInspectCutscene.addEventListener('click', () => {
    if (!inspectingCharId) return;
    inspectModal.hidden = true;
    codexModal.hidden = true;
    replayFiveStarCutscene(inspectingCharId);
  });

  // --- Event Dispatch from Pure State Machine -> Procedural Sound Engine ---

  function processMachineEvents() {
    const events = machine.drainEvents();
    let phaseChanged = false;
    for (const ev of events) {
      switch (ev.type) {
        case 'PULL_GRAB':
          sound.playGrabTell(ev.rarity);
          break;
        case 'PULL_TENSION':
          sound.updateTension(ev.progress);
          break;
        case 'PULL_CANCEL':
          sound.stopTension();
          break;
        case 'BELL_IMPACT':
          sound.playBellStrike(ev.rarity);
          break;
        case 'BELL_CLEAVE':
          sound.playCleaveShatter(ev.rarity);
          break;
        case 'FAKEOUT_SILENCE_FREEZE':
          sound.playFakeoutSilence();
          break;
        case 'FAKEOUT_GOLD_REVERSAL':
          sound.playFakeoutReversal();
          break;
        case 'TEN_SLOT_CHIME':
          sound.playTenChime(ev.slotIndex, ev.rarity);
          break;
        case 'TEN_FINAL_CONVERGENCE_START':
          sound.playTenFinalConvergence();
          break;
        case 'TEN_FINAL_SHATTER':
          sound.playTenFinalShatter();
          break;
        case 'RESULT_READY':
        case 'SKIP_TO_RESULT':
          sound.playResultChime(ev.highestRarity);
          phaseChanged = true;
          break;
        case 'RITUAL_START':
        case 'RETURN_IDLE':
        case 'CINEMATIC_START':
          phaseChanged = true;
          break;
        default:
          break;
      }
    }
    if (phaseChanged) {
      syncOverlaysToPhase();
    }
  }

  // --- Resize & Visibility Resilience ---

  function handleResize() {
    const rect = stageEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      renderer.resize(rect.width, rect.height);
    }
  }

  handleResize();
  window.addEventListener('resize', handleResize);

  let isHidden = Boolean(document.hidden);
  let lastFrameTs = performance.now();

  document.addEventListener('visibilitychange', () => {
    isHidden = Boolean(document.hidden);
    sound.handleVisibilityChange(isHidden);
    if (!isHidden) {
      // Reset frame timestamp cleanly so returning from background never spikes dt or corrupts physics!
      lastFrameTs = performance.now();
    }
  });

  // Expose lightweight diagnostic handle for automated tests (read-only view)
  window.__appDebug = {
    getPhase: () => machine.phase,
    getOutcome: () => machine.outcome,
    getGachaState: () => gachaState,
    skip: () => {
      machine.skip();
      processMachineEvents();
      syncOverlaysToPhase();
    },
    quickTrigger: () => {
      if (machine.phase === PHASE.AWAIT_PULL) machine.triggerQuickPull();
      else if (machine.phase === PHASE.AWAIT_CLEAVE || machine.phase === PHASE.RESONANCE_BUILD || machine.phase === PHASE.TEN_FINAL_CONVERGENCE) {
        machine.triggerCleave();
      }
    }
  };

  // --- Main 60fps Animation Loop ---

  let lastKnownPhase = machine.phase;

  function frame(now) {
    const rawDt = Math.max(0, now - lastFrameTs);
    lastFrameTs = now;

    if (!isHidden) {
      // Bound visual dt to 50ms for silky animations; deterministic state machine still handles arbitrary dt safely.
      const dt = Math.min(rawDt, 50);
      machine.advance(dt);
      processMachineEvents();

      if (machine.phase !== lastKnownPhase) {
        lastKnownPhase = machine.phase;
        syncOverlaysToPhase();
      }

      // Demo director advances smoothly between acts when settled on RESULT!
      if (demoState.active && !demoState.completed && machine.phase === PHASE.RESULT) {
        demoState.resultHoldMs += dt * machine.speed;
        const step = demoState.steps[demoState.stepIndex];
        if (step && demoState.resultHoldMs >= step.holdResultMs) {
          startDemoAct(demoState.stepIndex + 1);
        }
      }

      renderer.render(machine, dt, (charId, beat) => {
        sound.playCinematicCue(charId, beat);
      });
    }

    requestAnimationFrame(frame);
  }

  // --- Initial Boot State ---
  updatePityHud();
  updateModeBanner();

  if (demoState.active) {
    startDemoAct(0);
  } else if (activeForce) {
    const spec = buildForceModeFromKey(activeForce);
    startSummon(spec.count, spec.forceMode, { autoGuide: false });
  } else {
    syncOverlaysToPhase();
  }

  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootApp);
  } else {
    bootApp();
  }
}
