// Main Browser UI Controller for ARC RELAY.
// Consumes the pure engine's causal event DAG via scheduler.js and renders
// board, Canvas FX, Web Audio, queued inputs, rewind timeline, workshop,
// ?demo=1 showcase mode, and ?verify=1 automated verification mode.

import { createAudioEngine } from './audio.js';
import {
  TIER_META,
  bnCanonical,
  bnCmp,
  bnFrom,
  bnLog10,
  bnOne,
  bnTier,
  bnZero,
  formatBigNum,
  formatBigNumParts,
  formatMult,
  formatRatioProgress,
} from './bignum.js';
import { BOARD_SIZE, FAMILIES, MAX_ROUNDS, PULSES_PER_ROUND, getEffect } from './effects.js';
import {
  DEMO_TRIGGER_CELL,
  cloneState,
  createDemoState,
  createGameState,
  placeWorkshopModule,
  previewTargets,
  resolvePulse,
  skipWorkshopAndNextRound,
  swapCells,
  upgradeNodeWithCoins,
} from './engine.js';
import { UI_ICONS, getEffectIconSvg } from './icons.js';
import { createFxRenderer } from './renderer.js';
import { createPlaybackSession, scheduleEvents } from './scheduler.js';
import { runVerificationSuite } from './verify.js';

const params = new URLSearchParams(window.location.search);
const IS_DEMO = params.get('demo') === '1';
const IS_VERIFY = params.get('verify') === '1';

// ── DOM References ──
const el = {
  modePill: document.getElementById('mode-pill'),
  roundChip: document.getElementById('round-chip'),
  targetDisplay: document.getElementById('target-display'),
  progressPct: document.getElementById('progress-pct'),
  goalBarFill: document.getElementById('goal-bar-fill'),
  goalBarTicks: document.getElementById('goal-bar-ticks'),
  pulseDots: document.getElementById('pulse-dots'),
  coinCount: document.getElementById('coin-count'),
  speedBtns: Array.from(document.querySelectorAll('.speed-btn')),
  btnRewind: document.getElementById('btn-rewind'),
  iconRewind: document.getElementById('icon-rewind'),
  btnMute: document.getElementById('btn-mute'),
  btnRestart: document.getElementById('btn-restart'),
  scoreCore: document.getElementById('score-core'),
  tierBadge: document.getElementById('tier-badge'),
  scoreDisplay: document.getElementById('score-display'),
  scoreSub: document.getElementById('score-sub'),
  tierMeterItems: Array.from(document.querySelectorAll('.tm-item')),
  waveBadge: document.getElementById('wave-badge'),
  chainPool: document.getElementById('chain-pool'),
  chainMult: document.getElementById('chain-mult'),
  chainExp: document.getElementById('chain-exp'),
  chainTotal: document.getElementById('chain-total'),
  statSteps: document.getElementById('stat-steps'),
  statParallel: document.getElementById('stat-parallel'),
  statHeat: document.getElementById('stat-heat'),
  btnClearQueue: document.getElementById('btn-clear-queue'),
  queueList: document.getElementById('queue-list'),
  btnSwapMode: document.getElementById('btn-swap-mode'),
  iconSwap: document.getElementById('icon-swap'),
  btnReplaySkip: document.getElementById('btn-replay-skip'),
  boardFrame: document.getElementById('board-frame'),
  boardGrid: document.getElementById('board-grid'),
  fxCanvas: document.getElementById('fx-canvas'),
  holdBanner: document.getElementById('hold-banner'),
  holdVal: document.getElementById('hold-val'),
  toastBanner: document.getElementById('toast-banner'),
  inspFamily: document.getElementById('insp-family'),
  inspBody: document.getElementById('insp-body'),
  eventLog: document.getElementById('event-log'),
  logMeta: document.getElementById('log-meta'),
  tlTrack: document.getElementById('tl-track'),
  tlMeta: document.getElementById('tl-meta'),
  titleOverlay: document.getElementById('title-overlay'),
  btnStartPlay: document.getElementById('btn-start-play'),
  btnStartDemo: document.getElementById('btn-start-demo'),
  workshopOverlay: document.getElementById('workshop-overlay'),
  wsEyebrow: document.getElementById('ws-eyebrow'),
  wsSummary: document.getElementById('ws-summary'),
  wsChoices: document.getElementById('ws-choices'),
  wsBoard: document.getElementById('ws-board'),
  wsCoins: document.getElementById('ws-coins'),
  btnWsSkip: document.getElementById('btn-ws-skip'),
  endOverlay: document.getElementById('end-overlay'),
  endEyebrow: document.getElementById('end-eyebrow'),
  endTitle: document.getElementById('end-title'),
  endStats: document.getElementById('end-stats'),
  btnEndRestart: document.getElementById('btn-end-restart'),
  btnEndRewind: document.getElementById('btn-end-rewind'),
  verifyOverlay: document.getElementById('verify-overlay'),
  vfStatusPill: document.getElementById('vf-status-pill'),
  vfProgressFill: document.getElementById('vf-progress-fill'),
  vfSub: document.getElementById('vf-sub'),
  vfTbody: document.getElementById('vf-tbody'),
  btnVfPlay: document.getElementById('btn-vf-play'),
  btnVfDemo: document.getElementById('btn-vf-demo'),
};

// Inject static SVG UI icons
el.iconRewind.innerHTML = UI_ICONS.rewind;
el.iconSwap.innerHTML = UI_ICONS.swap;
el.btnMute.innerHTML = UI_ICONS.soundOn;
el.btnRestart.innerHTML = UI_ICONS.reset;

// Populate log progress bar ticks
el.goalBarTicks.innerHTML = '<span></span><span></span><span></span><span></span>';

// ── Build 16 board cells ──
const cellEls = [];
for (let i = 0; i < BOARD_SIZE; i++) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cell-tile empty';
  btn.dataset.cell = String(i);
  btn.setAttribute('aria-label', `칸 ${i + 1}`);
  btn.addEventListener('mouseenter', () => onCellHover(i));
  btn.addEventListener('mouseleave', () => onCellLeave(i));
  btn.addEventListener('click', () => onCellClick(i));
  el.boardGrid.appendChild(btn);
  cellEls.push(btn);
}

const audio = createAudioEngine();
const fx = createFxRenderer(el.fxCanvas, el.boardFrame, cellEls);

// ── App State ──
let engineState = IS_DEMO ? createDemoState(777001) : createGameState(20261224);
let currentSpeed = 1; // 1 | 2 | 4 | 'instant'
let activePlayback = null; // { session, schedule, res, isReplay, onSettled }
let lastChainRecord = null; // { startState, targetCell, res, schedule, engineMs }
let queuedCells = [];
let hoveredCell = -1;
let swapMode = false;
let swapSelectedCell = -1;
let wsSelectedChoice = 0;
let lastEngineMs = 0;
let toastTimer = null;
let lastRafTs = performance.now();
let currentHoldItem = null;
let currentBurstItem = null;
let burstBaseScore = bnZero();
let burstTargetScore = bnZero();
let logCount = 0;
let activeWaveHeat = new Array(BOARD_SIZE).fill(0);
let activeWaveTrig = new Array(BOARD_SIZE).fill(0);
let activeWaveCap = new Array(BOARD_SIZE).fill(0);
let firedCellsInChain = new Set();
let demoPulseTimer = null;
let tlPlayheadEl = null;
let tlSegEls = [];
let currentDisplayedScore = bnZero();

function showToast(msg, ms = 1800) {
  el.toastBanner.textContent = msg;
  el.toastBanner.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toastBanner.classList.add('hidden');
  }, ms);
}

function renderScoreDisplay(bn, bump = false) {
  currentDisplayedScore = bnFrom(bn);
  const parts = formatBigNumParts(currentDisplayedScore);
  const meta = TIER_META[parts.tier];
  el.scoreDisplay.dataset.tier = String(parts.tier);
  el.scoreDisplay.dataset.canonicalScore = bnCanonical(currentDisplayedScore);
  el.scoreDisplay.dataset.displayFull = parts.full;
  el.scoreCore.dataset.tier = String(parts.tier);
  el.tierBadge.dataset.tier = String(parts.tier);
  el.tierBadge.textContent = `T${parts.tier} · ${meta.name}`;

  let html = `<span class="s-main">${parts.main}</span>`;
  if (parts.suffix) html += `<span class="s-suffix">${parts.suffix}</span>`;
  if (parts.exp) html += `<sup class="s-exp">${parts.exp}</sup>`;
  el.scoreDisplay.innerHTML = html;

  el.tierMeterItems.forEach((item) => {
    const t = Number(item.dataset.t);
    item.classList.toggle('reached', t < parts.tier);
    item.classList.toggle('current', t === parts.tier);
  });

  if (bump) {
    el.scoreDisplay.classList.remove('bump');
    void el.scoreDisplay.offsetWidth;
    el.scoreDisplay.classList.add('bump');
  }
}

function renderProgressBar(scoreBn, targetBn) {
  const ratio = formatRatioProgress(scoreBn, targetBn);
  el.goalBarFill.style.width = `${(ratio * 100).toFixed(1)}%`;
  el.progressPct.textContent = `${Math.min(999, Math.round(ratio * 100))}%`;
}

function renderTopBar(stateObj) {
  el.roundChip.textContent = `R${stateObj.round} / ${MAX_ROUNDS}`;
  el.targetDisplay.textContent = formatBigNum(stateObj.target);
  el.coinCount.textContent = String(stateObj.coins);

  el.pulseDots.innerHTML = '';
  for (let i = 0; i < PULSES_PER_ROUND; i++) {
    const dot = document.createElement('span');
    dot.className = 'pulse-dot' + (i >= stateObj.pulsesLeft ? ' used' : '');
    el.pulseDots.appendChild(dot);
  }

  el.btnRewind.disabled = !lastChainRecord;
  el.btnReplaySkip.classList.toggle('hidden', !(activePlayback && activePlayback.isReplay));
}

function renderBoard(board, opts = {}) {
  for (let i = 0; i < BOARD_SIZE; i++) {
    const tile = cellEls[i];
    const node = board[i];
    if (!node) {
      tile.className = 'cell-tile empty';
      tile.dataset.family = '';
      tile.innerHTML = `<span class="cell-coord">${i + 1}</span>`;
      continue;
    }
    const eff = getEffect(node.effectId);
    const fam = FAMILIES[eff.family];
    tile.className = 'cell-tile';
    tile.dataset.family = eff.family;

    if (IS_DEMO && !activePlayback && !lastChainRecord && i === DEMO_TRIGGER_CELL) {
      tile.classList.add('demo-target');
    }
    if (swapMode && swapSelectedCell === i) {
      tile.classList.add('swap-selected');
    }
    const qPos = queuedCells.indexOf(i);
    if (qPos >= 0) tile.classList.add('queued');

    const trigVal = activeWaveTrig[i] || 0;
    const capVal = activeWaveCap[i] || eff.baseCap + Math.max(0, node.level - 1);
    const heatVal = activeWaveHeat[i] || 0;
    const growthTxt = node.growth > 0 ? ` +${node.growth.toFixed(1)}` : '';

    tile.innerHTML = `
      <span class="tile-mk">Mk.${node.level}${growthTxt ? '★' : ''}</span>
      <span class="tile-trig">${activePlayback ? `${trigVal}/${capVal}` : `×${capVal}`}</span>
      ${getEffectIconSvg(node.effectId)}
      <span class="tile-name">${eff.name}</span>
      <span class="tile-rule">${eff.shortRule}</span>
      ${heatVal > 0 ? `<span class="tile-heat">열 ${heatVal}</span>` : ''}
      ${qPos >= 0 ? `<span class="tile-queue-badge">예약 ${qPos + 1}</span>` : ''}
    `;
    tile.setAttribute('aria-label', `${eff.name} (${fam.name}) Mk.${node.level} - ${eff.shortRule}`);
  }
  if (opts.resize) fx.resize();
}

function renderInspector(cellIdx) {
  const viewBoard = activePlayback && activePlayback.isReplay ? lastChainRecord.startState.board : engineState.board;
  const node = cellIdx >= 0 ? viewBoard[cellIdx] : null;
  if (!node) {
    el.inspFamily.classList.add('hidden');
    el.inspBody.innerHTML = `<div class="insp-empty">보드의 노드에 마우스를 올리면 효과와 전파 경로가 보입니다. 빈 칸이 아닌 아무 노드를 클릭하면 연쇄 임펄스가 발사됩니다.</div>`;
    return;
  }
  const eff = getEffect(node.effectId);
  const fam = FAMILIES[eff.family];
  const targets = previewTargets(viewBoard, cellIdx);
  el.inspFamily.classList.remove('hidden');
  el.inspFamily.textContent = `${fam.name} · ${fam.en}`;
  el.inspFamily.style.background = fam.soft;
  el.inspFamily.style.color = fam.color;
  el.inspFamily.style.border = `1px solid ${fam.color}`;

  const trigMax = eff.baseCap + Math.max(0, node.level - 1);
  el.inspBody.innerHTML = `
    <div class="insp-header">
      <div class="insp-icon-wrap" style="border-color:${fam.color}44;color:${fam.color}">
        ${getEffectIconSvg(node.effectId)}
      </div>
      <div>
        <div class="insp-name">${eff.name} <span style="color:var(--brass);font-family:var(--font-mono);font-size:12px;">Mk.${node.level}</span></div>
        <div class="insp-sub">T${eff.tier} · ${eff.shortRule}</div>
      </div>
    </div>
    <p class="insp-desc">${eff.desc}</p>
    <div class="insp-meta">
      <span class="meta-chip">발동 상한 ${trigMax}회</span>
      <span class="meta-chip">현재 연결 ${targets.length}곳</span>
      ${node.growth > 0 ? `<span class="meta-chip" style="color:var(--prism)">영구 성장 +${node.growth.toFixed(2)}</span>` : ''}
    </div>
  `;
}

function renderQueue() {
  el.btnClearQueue.classList.toggle('hidden', queuedCells.length === 0);
  if (!queuedCells.length) {
    el.queueList.innerHTML = `<span class="muted-hint">연출 중 아무 노드를 누르면 다음 수가 예약되고, 연쇄 종료 즉시 이어서 실행됩니다.</span>`;
    return;
  }
  el.queueList.innerHTML = queuedCells
    .map((cell, idx) => {
      const node = engineState.board[cell];
      const name = node ? getEffect(node.effectId).name : `칸 ${cell + 1}`;
      return `<div class="queue-item"><span><span class="qi-idx">#${idx + 1}</span>${name}</span><span style="font-family:var(--font-mono);color:var(--muted);font-size:10.5px;">칸 ${cell + 1}</span></div>`;
    })
    .join('');
}

function resetChainDisplay() {
  el.chainPool.textContent = '0';
  el.chainMult.textContent = '×1';
  el.chainExp.textContent = '^1.00';
  el.chainTotal.textContent = '0';
  el.statSteps.textContent = '0';
  el.statParallel.textContent = '0';
  el.statHeat.textContent = '0';
  el.waveBadge.textContent = '대기 중';
  el.holdBanner.classList.add('hidden');
  el.boardFrame.classList.remove('holding');
  activeWaveHeat.fill(0);
  activeWaveTrig.fill(0);
  activeWaveCap.fill(0);
  firedCellsInChain.clear();
}

function appendLog(ev) {
  if (logCount === 0) el.eventLog.innerHTML = '';
  logCount += 1;
  el.logMeta.textContent = `${logCount}건`;

  const row = document.createElement('div');
  const famColor = ev.family === 'gold' ? '#e6c170' : (FAMILIES[ev.family]?.color || '#e6c170');
  row.className = 'log-row' + (ev.waveSize >= 2 ? ' wave-parallel' : '');
  row.style.setProperty('--row-color', famColor);

  let title = ev.note || ev.type;
  let badge = `#${ev.stepIndex || 0}`;
  let delta = '';

  if (ev.type === 'node_trigger') {
    const eff = getEffect(ev.effectId);
    title = ev.waveSize >= 2 ? `${eff.name} (동시×${ev.waveSize})` : eff.name;
    delta = ev.note;
  } else if (ev.type === 'pulse_start') {
    badge = '▶';
    title = '임펄스 주입';
    delta = `칸 ${ev.cellIndex + 1}`;
  } else if (ev.type === 'chain_hold') {
    badge = '…';
    title = '숨 멈춤 (결집)';
    delta = ev.note;
  } else if (ev.type === 'chain_burst') {
    badge = '✦';
    title = '최종 폭발';
    delta = ev.note;
  } else if (ev.type === 'tier_shift') {
    badge = '▲';
    title = '숫자 계층 상승';
    delta = `T${ev.fromTier}→T${ev.toTier}`;
  } else if (ev.type === 'round_clear') {
    badge = '★';
    title = '라운드 돌파';
    delta = `+${ev.bonusCoins} 코인`;
  }

  row.innerHTML = `<span class="log-step">${badge}</span><span class="log-name">${title}</span><span class="log-delta">${delta}</span>`;
  el.eventLog.prepend(row);
  while (el.eventLog.children.length > 40) {
    el.eventLog.removeChild(el.eventLog.lastChild);
  }
}

function renderTimeline(schedule) {
  tlSegEls = [];
  if (!schedule || !schedule.totalDurationMs) {
    el.tlTrack.innerHTML = `<div class="tl-empty">연쇄가 시작되면 각 파동의 동시 발동 수와 가속 템포가 여기에 표시됩니다.</div>`;
    el.tlMeta.textContent = '0ms · 1× 기준';
    return;
  }
  const total = schedule.totalDurationMs;
  const maxC = Math.max(1, schedule.maxConcurrent);
  el.tlTrack.innerHTML = '';

  const segs = [];
  for (const w of schedule.waves) {
    segs.push({
      kind: 'wave',
      startMs: w.startMs,
      endMs: w.endMs,
      count: w.count,
      color: (FAMILIES[w.families[0]] && FAMILIES[w.families[0]].color) || '#2dd4cf',
    });
  }
  const holdIt = schedule.items.find((i) => i.event.type === 'chain_hold');
  if (holdIt) segs.push({ kind: 'hold', startMs: holdIt.startMs, endMs: holdIt.endMs, count: maxC });
  const burstIt = schedule.items.find((i) => i.event.type === 'chain_burst');
  if (burstIt) segs.push({ kind: 'burst', startMs: burstIt.startMs, endMs: burstIt.endMs, count: maxC });

  for (const seg of segs) {
    const pctW = Math.max(1.2, ((seg.endMs - seg.startMs) / total) * 100);
    const heightPct = seg.kind === 'wave' ? Math.max(24, (seg.count / maxC) * 100) : seg.kind === 'hold' ? 58 : 100;
    const div = document.createElement('div');
    div.className = `tl-seg ${seg.kind}`;
    div.style.width = `${pctW}%`;
    div.style.setProperty('--seg-color', seg.color || '#e6c170');
    const bar = document.createElement('div');
    bar.className = 'tl-bar';
    bar.style.height = `${heightPct}%`;
    div.appendChild(bar);
    div.title = seg.kind === 'wave'
      ? `파동 ${Math.round(seg.endMs - seg.startMs)}ms · 동시 ${seg.count}개 (클릭: 이동)`
      : seg.kind === 'hold' ? '숨 멈춤 (결집)' : '폭발';
    div.addEventListener('click', () => {
      if (activePlayback && activePlayback.isReplay) {
        activePlayback.session.seekTo(seg.startMs);
        updateTimelineProgress(seg.startMs, total);
      } else if (lastChainRecord && !activePlayback) {
        startPlayback(lastChainRecord, true);
        if (activePlayback) {
          activePlayback.session.seekTo(seg.startMs);
          updateTimelineProgress(seg.startMs, total);
        }
      }
    });
    el.tlTrack.appendChild(div);
    tlSegEls.push({ el: div, startMs: seg.startMs, endMs: seg.endMs });
  }

  tlPlayheadEl = document.createElement('div');
  tlPlayheadEl.className = 'tl-playhead';
  el.tlTrack.appendChild(tlPlayheadEl);

  el.tlMeta.textContent = `${(total / 1000).toFixed(2)}s · 1× (${schedule.waves.length}파동 · 최대 동시 ${maxC})`;
}

function updateTimelineProgress(virtualMs, totalMs) {
  if (!tlPlayheadEl || !totalMs) return;
  const pct = Math.min(100, Math.max(0, (virtualMs / totalMs) * 100));
  tlPlayheadEl.style.left = `${pct}%`;
  for (const s of tlSegEls) {
    s.el.classList.toggle('active', virtualMs >= s.startMs);
  }
}

function applyWaveSnapshot(snap, maxPar = null) {
  if (!snap) return;
  el.chainPool.textContent = formatBigNum(snap.pool);
  el.chainMult.textContent = formatMult(snap.mult);
  el.chainExp.textContent = `^${Number(snap.exp || 1).toFixed(2)}`;
  el.chainTotal.textContent = formatBigNum(snap.chainTotal);
  el.statSteps.textContent = String(snap.stepCount || 0);
  if (maxPar != null) el.statParallel.textContent = String(maxPar);
  if (snap.boardHeat != null) el.statHeat.textContent = String(snap.boardHeat);
}

// ── Launch Playback (Normal OR Replay) ──
function startPlayback(record, isReplay = false) {
  if (activePlayback) {
    activePlayback.session.jumpToEnd();
  }
  fx.clearFx();
  fx.setPreview(-1, [], null);
  resetChainDisplay();
  logCount = 0;
  el.eventLog.innerHTML = '';
  currentHoldItem = null;
  currentBurstItem = null;

  const { startState, res, schedule, engineMs } = record;
  renderTopBar(isReplay ? startState : startState);
  renderBoard(startState.board);
  renderScoreDisplay(startState.roundScore, false);
  renderProgressBar(startState.roundScore, startState.target);
  renderTimeline(schedule);
  el.scoreSub.textContent = isReplay
    ? `되감기 재생 중 · 엔진 ${engineMs.toFixed(2)}ms`
    : `엔진 ${engineMs.toFixed(2)}ms · 연출 ${(schedule.totalDurationMs / 1000).toFixed(1)}s(1×)`;

  const waveCellsMap = new Map();
  let runningMaxPar = 0;

  if (isReplay) {
    audio.playRewind();
    el.modePill.textContent = '되감기 재생 중';
    el.modePill.classList.remove('hidden');
  } else if (IS_DEMO) {
    el.modePill.textContent = `데모 · ${res.summary.steps}단계 · 1클릭`;
    el.modePill.classList.remove('hidden');
  } else {
    el.modePill.classList.add('hidden');
  }

  const callbacks = {
    onStart: (item) => {
      const ev = item.event;
      const isInstant = activePlayback && activePlayback.session.getSpeed() === 'instant';

      if (ev.type === 'pulse_start') {
        fx.spawnRipple(ev.cellIndex, ev.family, 1.3);
        if (!isInstant) audio.playUiTick(520);
        appendLog(ev);
      } else if (ev.type === 'node_trigger') {
        firedCellsInChain.add(ev.cellIndex);
        activeWaveTrig[ev.cellIndex] = ev.triggerCount;
        activeWaveCap[ev.cellIndex] = ev.triggerCap;
        if (ev.heatAdds) {
          for (const h of ev.heatAdds) {
            activeWaveHeat[h.cell] = Math.min(12, (activeWaveHeat[h.cell] || 0) + h.amount);
          }
        }
        const tile = cellEls[ev.cellIndex];
        if (tile) tile.classList.add('firing');
        // Update small trig/heat labels cleanly without rebuilding all buttons
        const trigEl = tile?.querySelector('.tile-trig');
        if (trigEl) trigEl.textContent = `${ev.triggerCount}/${ev.triggerCap}`;

        if (!isInstant) {
          if (ev.parentCell >= 0) {
            fx.spawnBeam(ev.parentCell, ev.cellIndex, ev.family, Math.max(180, item.durationMs * 1.1));
          }
          fx.spawnRipple(ev.cellIndex, ev.family, ev.waveSize >= 3 ? 1.15 : 0.95);
          fx.spawnPopup(ev.cellIndex, ev.note, ev.family, ev.waveIndex + ev.cellIndex, Math.max(420, item.durationMs * 1.45));

          if (ev.waveSize >= 2) {
            if (!waveCellsMap.has(ev.waveIndex)) waveCellsMap.set(ev.waveIndex, []);
            const arr = waveCellsMap.get(ev.waveIndex);
            arr.push(ev.cellIndex);
            if (arr.length === ev.waveSize) {
              fx.spawnSyncLink(arr, ev.family);
            }
          }
          audio.playNote(ev.family, ev.stepIndex, ev.waveSize || 1, ev.waveIndex);
        }

        runningMaxPar = Math.max(runningMaxPar, ev.waveSize || 1);
        el.waveBadge.textContent = ev.waveSize >= 2
          ? `파동 ${ev.waveIndex + 1} · 동시 ${ev.waveSize}`
          : `파동 ${ev.waveIndex + 1}`;
        appendLog(ev);
      } else if (ev.type === 'chain_hold') {
        currentHoldItem = item;
        el.boardFrame.classList.add('holding');
        el.holdVal.textContent = formatBigNum(ev.snapshot.chainTotal);
        el.holdBanner.classList.remove('hidden');
        el.waveBadge.textContent = '숨 멈춤';
        if (!isInstant) audio.playHold(item.durationMs / 1000 / Math.max(1, Number(currentSpeed) || 1));
        appendLog(ev);
      } else if (ev.type === 'chain_burst') {
        currentHoldItem = null;
        currentBurstItem = item;
        burstBaseScore = startState.roundScore;
        burstTargetScore = ev.snapshot.roundScore;
        el.boardFrame.classList.remove('holding');
        el.holdBanner.classList.add('hidden');
        el.waveBadge.textContent = '폭발!';
        if (!isInstant) {
          fx.triggerBurst(ev.snapshot.tier, ev.note);
          audio.playBurst(ev.snapshot.tier);
        }
        appendLog(ev);
      } else if (ev.type === 'tier_shift') {
        if (!isInstant) showToast(`숫자 표시 계층 상승! T${ev.fromTier} → T${ev.toTier}`, 1600);
        appendLog(ev);
      } else if (ev.type === 'round_clear') {
        if (!isInstant) audio.playRoundClear();
        appendLog(ev);
      }
    },
    onComplete: (item) => {
      const ev = item.event;
      if (ev.type === 'node_trigger') {
        const tile = cellEls[ev.cellIndex];
        if (tile) tile.classList.remove('firing');
        applyWaveSnapshot(ev.snapshot, runningMaxPar);
      } else if (ev.type === 'chain_burst') {
        currentBurstItem = null;
        renderScoreDisplay(ev.snapshot.roundScore, true);
        renderProgressBar(ev.snapshot.roundScore, startState.target);
      } else if (ev.type === 'tier_shift' || ev.type === 'round_clear') {
        renderScoreDisplay(ev.snapshot.roundScore, false);
        renderProgressBar(ev.snapshot.roundScore, startState.target);
      }
    },
    onFinish: () => {
      currentHoldItem = null;
      currentBurstItem = null;
      el.boardFrame.classList.remove('holding');
      el.holdBanner.classList.add('hidden');
      fx.triggerHold(false);
      cellEls.forEach((t) => t.classList.remove('firing'));

      const finishedReplay = activePlayback ? activePlayback.isReplay : isReplay;
      activePlayback = null;
      updateTimelineProgress(schedule.totalDurationMs, schedule.totalDurationMs);

      // Always snap rendered HUD strictly to committed engineState!
      syncDomToCommittedState();

      if (finishedReplay) {
        showToast('되감기 종료 · 현재 상태로 복귀');
        return;
      }

      // Auto-execute queued input if round continues!
      if (queuedCells.length > 0) {
        if (engineState.status === 'playing' && engineState.pulsesLeft > 0) {
          const nextCell = queuedCells.shift();
          renderQueue();
          if (engineState.board[nextCell]) {
            executePulse(nextCell);
            return;
          }
        } else {
          queuedCells = [];
          renderQueue();
          showToast('라운드 종료 · 예약 입력 취소');
        }
      }

      if (engineState.status === 'workshop') {
        openWorkshop();
      } else if (engineState.status === 'victory' || engineState.status === 'gameover') {
        openEndModal();
      }
    },
  };

  const session = createPlaybackSession(schedule, callbacks, currentSpeed);
  activePlayback = { session, schedule, res, isReplay };
  renderTopBar(startState);
  if (currentSpeed === 'instant') {
    session.jumpToEnd();
  }
}

function syncDomToCommittedState() {
  renderScoreDisplay(engineState.roundScore, false);
  renderProgressBar(engineState.roundScore, engineState.target);
  renderTopBar(engineState);
  renderBoard(engineState.board);
  renderQueue();
  el.waveBadge.textContent = engineState.status === 'playing' ? '대기 중' : engineState.status === 'workshop' ? '라운드 돌파' : '종료';
  el.scoreSub.textContent = lastChainRecord
    ? `직전 계산 ${lastChainRecord.engineMs.toFixed(2)}ms · ${lastChainRecord.res.summary.steps}단계`
    : '계산 0ms · 1클릭 연쇄 대기';
  if (IS_DEMO) {
    el.modePill.textContent = lastChainRecord
      ? `데모 · ${lastChainRecord.res.summary.steps}단계 완료`
      : '데모 모드 (?demo=1)';
    el.modePill.classList.remove('hidden');
  } else {
    el.modePill.classList.add('hidden');
  }
}

function executePulse(cellIdx) {
  audio.unlock();
  if (engineState.status !== 'playing') return;
  if (engineState.pulsesLeft <= 0 || !engineState.board[cellIdx]) return;

  const startState = cloneState(engineState);
  const t0 = performance.now();
  const res = resolvePulse(startState, cellIdx);
  const engineMs = performance.now() - t0;
  if (!res.ok) return;

  const schedule = scheduleEvents(res.events);
  engineState = res.nextState;
  lastEngineMs = engineMs;
  lastChainRecord = { startState, targetCell: cellIdx, res, schedule, engineMs };

  startPlayback(lastChainRecord, false);
}

// ── Interactions ──
function onCellHover(idx) {
  hoveredCell = idx;
  renderInspector(idx);
  if (!activePlayback && engineState.board[idx]) {
    const eff = getEffect(engineState.board[idx].effectId);
    fx.setPreview(idx, previewTargets(engineState.board, idx), eff.family);
  }
}

function onCellLeave(idx) {
  if (hoveredCell === idx) {
    hoveredCell = -1;
    fx.setPreview(-1, [], null);
  }
}

function onCellClick(idx) {
  audio.unlock();
  if (IS_VERIFY) return;

  // Replay mode click hint
  if (activePlayback && activePlayback.isReplay) {
    showToast('되감기 중에는 복귀 버튼을 눌러 돌아갈 수 있습니다.');
    return;
  }

  // While animating: Queue next move!
  if (activePlayback) {
    if (!engineState.board[idx]) return;
    if (engineState.status !== 'playing' || engineState.pulsesLeft <= queuedCells.length) {
      showToast('예약 가능한 임펄스가 없습니다.');
      return;
    }
    queuedCells.push(idx);
    renderQueue();
    renderBoard(engineState.board);
    audio.playUiTick(660);
    showToast(`예약 #${queuedCells.length}: ${getEffect(engineState.board[idx].effectId).name}`, 1200);
    return;
  }

  // Swap mode during planning
  if (swapMode) {
    if (swapSelectedCell < 0) {
      if (!engineState.board[idx]) return;
      swapSelectedCell = idx;
      renderBoard(engineState.board);
      audio.playUiTick(420);
    } else {
      engineState = swapCells(engineState, swapSelectedCell, idx);
      swapSelectedCell = -1;
      swapMode = false;
      el.btnSwapMode.classList.remove('active');
      renderBoard(engineState.board);
      audio.playUiTick(580);
      showToast('노드 위치 교체 완료');
    }
    return;
  }

  if (engineState.board[idx] && engineState.status === 'playing') {
    executePulse(idx);
  }
}

// Speed Buttons (safe mid-playback!)
el.speedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    const raw = btn.dataset.speed;
    currentSpeed = raw === 'instant' ? 'instant' : Number(raw);
    el.speedBtns.forEach((b) => b.classList.toggle('active', b === btn));
    if (activePlayback) {
      activePlayback.session.setSpeed(currentSpeed);
      if (currentSpeed === 'instant') activePlayback.session.jumpToEnd();
    }
    audio.playUiTick(currentSpeed === 'instant' ? 740 : 440 + Number(currentSpeed) * 60);
  });
});

// Rewind Button
function triggerRewind() {
  if (!lastChainRecord) return;
  audio.unlock();
  el.workshopOverlay.classList.add('hidden');
  el.endOverlay.classList.add('hidden');
  startPlayback(lastChainRecord, true);
}

el.btnRewind.addEventListener('click', triggerRewind);
el.btnEndRewind.addEventListener('click', triggerRewind);
el.btnReplaySkip.addEventListener('click', () => {
  if (activePlayback && activePlayback.isReplay) {
    activePlayback.session.jumpToEnd();
  }
});

// Mute / Restart / Swap / Clear Queue
el.btnMute.addEventListener('click', () => {
  const m = audio.setMuted(!audio.isMuted());
  el.btnMute.innerHTML = m ? UI_ICONS.soundOff : UI_ICONS.soundOn;
});

function restartGame(demoMode = false) {
  if (demoPulseTimer) clearTimeout(demoPulseTimer);
  if (activePlayback) {
    activePlayback.session.jumpToEnd();
    activePlayback = null;
  }
  queuedCells = [];
  swapMode = false;
  swapSelectedCell = -1;
  lastChainRecord = null;
  el.btnSwapMode.classList.remove('active');
  el.workshopOverlay.classList.add('hidden');
  el.endOverlay.classList.add('hidden');
  fx.clearFx();
  resetChainDisplay();
  el.eventLog.innerHTML = `<div class="log-empty">아직 실행된 연쇄가 없습니다.</div>`;
  logCount = 0;
  el.logMeta.textContent = '0건';
  renderTimeline(null);

  engineState = demoMode ? createDemoState(777001) : createGameState(Math.floor(Date.now()) >>> 0);
  syncDomToCommittedState();
  renderInspector(demoMode ? DEMO_TRIGGER_CELL : 5);
  if (demoMode) {
    demoPulseTimer = setTimeout(() => {
      if (!activePlayback && engineState.status === 'playing' && engineState.totalChains === 0) {
        executePulse(DEMO_TRIGGER_CELL);
      }
    }, 650);
  }
}

el.btnRestart.addEventListener('click', () => {
  audio.unlock();
  restartGame(IS_DEMO);
});
el.btnEndRestart.addEventListener('click', () => {
  audio.unlock();
  if (IS_DEMO) {
    window.location.href = window.location.pathname;
  } else {
    restartGame(false);
  }
});

el.btnSwapMode.addEventListener('click', () => {
  if (activePlayback) return;
  swapMode = !swapMode;
  swapSelectedCell = -1;
  el.btnSwapMode.classList.toggle('active', swapMode);
  renderBoard(engineState.board);
  showToast(swapMode ? '교체할 첫 번째 노드를 클릭하세요.' : '배치 교체 취소');
});

el.btnClearQueue.addEventListener('click', () => {
  queuedCells = [];
  renderQueue();
  renderBoard(engineState.board);
});

// Title buttons
el.btnStartPlay.addEventListener('click', () => {
  audio.unlock();
  audio.playUiTick(520);
  el.titleOverlay.classList.add('hidden');
  fx.resize();
});
el.btnStartDemo.addEventListener('click', () => {
  window.location.search = '?demo=1';
});

// ── Workshop Modal ──
function openWorkshop() {
  wsSelectedChoice = 0;
  renderWorkshop();
  el.workshopOverlay.classList.remove('hidden');
}

function renderWorkshop() {
  const s = lastChainRecord?.res.summary;
  el.wsEyebrow.textContent = `라운드 ${engineState.round} 돌파! · 목표 ${formatBigNum(engineState.target)}`;
  el.wsCoins.textContent = String(engineState.coins);
  el.wsSummary.innerHTML = s
    ? `<span>${s.steps}단계</span><span>최대 동시 ${s.maxParallelWave}</span><span>폭발 ${formatBigNum(s.burstScore)}</span>`
    : '';

  const pickedId = engineState.workshopChoices[wsSelectedChoice]?.effectId;
  el.wsChoices.innerHTML = '';
  engineState.workshopChoices.forEach((ch, idx) => {
    const eff = getEffect(ch.effectId);
    const fam = FAMILIES[eff.family];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ws-choice-card' + (idx === wsSelectedChoice ? ' selected' : '');
    card.style.color = fam.color;
    card.innerHTML = `
      <div class="ws-choice-top">
        ${getEffectIconSvg(eff.id)}
        <div>
          <div class="ws-choice-name" style="color:var(--ivory)">${eff.name}</div>
          <div style="font-size:10px;color:${fam.color};font-family:var(--font-mono)">${fam.name} · T${eff.tier}</div>
        </div>
      </div>
      <div class="ws-choice-rule">${eff.shortRule}</div>
      <div class="ws-choice-desc">${eff.desc}</div>
    `;
    card.addEventListener('click', () => {
      wsSelectedChoice = idx;
      audio.playUiTick(500);
      renderWorkshop();
    });
    el.wsChoices.appendChild(card);
  });

  el.wsBoard.innerHTML = '';
  engineState.board.forEach((node, i) => {
    const slot = document.createElement('div');
    const canFuse = node && node.effectId === pickedId && node.level < 4;
    slot.className = 'ws-slot' + (!node ? ' empty' : '') + (canFuse ? ' fuse-ready' : '');
    if (!node) {
      slot.innerHTML = `<span>+ 배치 (${i + 1})</span>`;
    } else {
      const eff = getEffect(node.effectId);
      slot.innerHTML = `
        <strong>${eff.name}</strong>
        <span class="ws-slot-sub">Mk.${node.level}${canFuse ? ' → 융합!' : ''}</span>
      `;
      if (engineState.coins >= 5 && node.level < 4) {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'ws-slot-up';
        upBtn.textContent = '강화 -5';
        upBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const up = upgradeNodeWithCoins(engineState, i, 5);
          if (up.ok) {
            engineState = up.state;
            audio.playUiTick(700);
            renderWorkshop();
          }
        });
        slot.appendChild(upBtn);
      }
    }
    slot.addEventListener('click', () => {
      const placed = placeWorkshopModule(engineState, wsSelectedChoice, i, true);
      if (placed.ok) {
        engineState = placed.state;
        el.workshopOverlay.classList.add('hidden');
        audio.playUiTick(620);
        fx.clearFx();
        resetChainDisplay();
        syncDomToCommittedState();
        showToast(`라운드 ${engineState.round} 시작 · 목표 ${formatBigNum(engineState.target)}`);
      }
    });
    el.wsBoard.appendChild(slot);
  });
}

el.btnWsSkip.addEventListener('click', () => {
  engineState = skipWorkshopAndNextRound(engineState);
  el.workshopOverlay.classList.add('hidden');
  audio.playUiTick(560);
  fx.clearFx();
  resetChainDisplay();
  syncDomToCommittedState();
  showToast(`라운드 ${engineState.round} 시작 · 무작위 모듈 +1강`);
});

// ── End Modal ──
function openEndModal() {
  const isWin = engineState.status === 'victory';
  el.endEyebrow.textContent = IS_DEMO
    ? 'DEMO COMPLETE · 1클릭 연쇄 완료'
    : isWin ? 'VICTORY · 10라운드 완주!' : 'RUN ENDED · 임펄스 소진';
  el.endTitle.textContent = IS_DEMO
    ? `${lastChainRecord?.res.summary.steps || 0}단계 폭발 완료`
    : isWin ? '공명 마스터 달성' : `라운드 ${engineState.round} 종료`;

  el.endStats.innerHTML = `
    <div class="end-stat"><span>최종 점수</span><strong>${formatBigNum(engineState.roundScore)}</strong></div>
    <div class="end-stat"><span>최장 연쇄</span><strong>${engineState.bestChainSteps}단계</strong></div>
    <div class="end-stat"><span>최고 폭발</span><strong>${formatBigNum(engineState.bestBurst)}</strong></div>
    <div class="end-stat"><span>누적 연쇄</span><strong>${engineState.totalChains}회</strong></div>
  `;
  el.btnEndRestart.textContent = IS_DEMO ? '일반 게임 플레이' : '다시 플레이';
  el.endOverlay.classList.remove('hidden');
}

// ── Main Animation Loop ──
function frame(ts) {
  const dt = Math.min(80, Math.max(0, ts - lastRafTs));
  lastRafTs = ts;

  if (activePlayback) {
    const sess = activePlayback.session;
    const sched = activePlayback.schedule;
    sess.advance(dt);

    if (activePlayback) {
      const vm = sess.getVirtualMs();
      updateTimelineProgress(vm, sched.totalDurationMs);

      if (currentHoldItem) {
        const hp = (vm - currentHoldItem.startMs) / Math.max(1, currentHoldItem.durationMs);
        fx.triggerHold(true, hp, Array.from(firedCellsInChain));
      } else {
        fx.triggerHold(false);
      }

      if (currentBurstItem) {
        const bp = Math.min(1, Math.max(0, (vm - currentBurstItem.startMs) / Math.max(1, currentBurstItem.durationMs * 0.72)));
        // Visually interpolate in log-space for dramatic huge-number roll-up!
        if (bp >= 0.99) {
          renderScoreDisplay(burstTargetScore, false);
          renderProgressBar(burstTargetScore, activePlayback.res.nextState.target);
        } else if (bnCmp(burstTargetScore, bnZero()) > 0) {
          const ease = 1 - Math.pow(1 - bp, 3);
          const curLog = bnCmp(burstBaseScore, bnZero()) > 0 ? Math.max(0, bnLog10(burstBaseScore)) : 0;
          const tgtLog = Math.max(0, bnLog10(burstTargetScore));
          const interpLog = curLog + (tgtLog - curLog) * ease;
          const interpE = Math.floor(interpLog);
          const interpM = Math.pow(10, interpLog - interpE);
          renderScoreDisplay({ m: interpM, e: interpE }, false);
          renderProgressBar({ m: interpM, e: interpE }, activePlayback.res.nextState.target);
        }
      }
    }
  }

  fx.render(dt, ts);
  requestAnimationFrame(frame);
}

// ── Resize & Init ──
window.addEventListener('resize', () => fx.resize());
renderBoard(engineState.board);
syncDomToCommittedState();
renderInspector(IS_DEMO ? DEMO_TRIGGER_CELL : 5);
fx.resize();
requestAnimationFrame(frame);

// Expose lightweight read-only state hook for debugging/inspection
window.__arcRelay = {
  getState: () => cloneState(engineState),
  getLastSummary: () => lastChainRecord?.res.summary || null,
  getMode: () => (IS_VERIFY ? 'verify' : IS_DEMO ? 'demo' : 'play'),
};

// ── Mode Bootstrapping ──
if (IS_VERIFY) {
  el.titleOverlay.classList.add('hidden');
  el.verifyOverlay.classList.remove('hidden');
  el.btnVfPlay.addEventListener('click', () => {
    window.location.href = window.location.pathname;
  });
  el.btnVfDemo.addEventListener('click', () => {
    window.location.href = `${window.location.pathname}?demo=1`;
  });

  // Real DOM verification hook used by ?verify=1
  const domHooks = {
    applyResultAndReadDom: (res) => {
      renderScoreDisplay(res.nextState.roundScore, false);
      const parts = formatBigNumParts(res.nextState.roundScore);
      const mainText = el.scoreDisplay.querySelector('.s-main')?.textContent || '';
      const suffixText = el.scoreDisplay.querySelector('.s-suffix')?.textContent || '';
      const expText = el.scoreDisplay.querySelector('.s-exp')?.textContent || '';
      const plainMatch =
        mainText === parts.main &&
        suffixText === parts.suffix &&
        expText === parts.exp;
      return {
        canonical: el.scoreDisplay.dataset.canonicalScore,
        displayFull: el.scoreDisplay.dataset.displayFull,
        plainMatch,
      };
    },
  };

  runVerificationSuite(domHooks, (pct, msg) => {
    el.vfProgressFill.style.width = `${pct}%`;
    el.vfSub.textContent = msg;
  }).then((report) => {
    const allPass = report.checks.every((c) => c.pass);
    el.vfStatusPill.textContent = allPass ? `전체 통과 (${report.checks.length}/${report.checks.length})` : '일부 실패';
    el.vfStatusPill.classList.add(allPass ? 'pass' : 'fail');
    el.vfSub.textContent = `총 ${report.elapsedMs}ms 소요 · window.__verify 에 결과 기록 완료`;
    el.vfTbody.innerHTML = report.details
      .map(
        (c) => `
        <tr>
          <td><strong>${c.label}</strong><div style="font-family:var(--font-mono);font-size:10px;color:var(--muted)">${c.name}</div></td>
          <td class="${c.pass ? 'vf-pass' : 'vf-fail'}">${c.pass ? 'PASS' : 'FAIL'}</td>
          <td class="mono">${c.measured}</td>
          <td class="mono" style="color:var(--muted)">${c.expected}</td>
        </tr>`
      )
      .join('');
    // Reset score display cleanly to initial state
    syncDomToCommittedState();
  });
} else if (IS_DEMO) {
  el.titleOverlay.classList.add('hidden');
  el.modePill.textContent = '데모 모드 (?demo=1)';
  el.modePill.classList.remove('hidden');
  demoPulseTimer = setTimeout(() => {
    executePulse(DEMO_TRIGGER_CELL);
  }, 650);
}
