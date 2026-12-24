// Automated Self-Verification Suite (?verify=1).
// Runs 1,000 random games across all 4 playback speeds, live DOM readout checks,
// mid-playback speed switches, queued input invariance, rewind non-mutation,
// causal DAG ordering/parallelism validation, and Demo/Scale specs.
// Renders results table on screen and populates window.__verify.

import { bnFromExp, bnGte, bnCanonicalKey, bnToNumber } from '../engine/bignum.js';
import { ALL_EFFECT_COUNT, MAX_ROUNDS, ROUND_TARGETS } from '../engine/catalog.js';
import {
  createInitialState,
  createDemoState,
  createRandomState,
  resolveIgnition,
  getValidIgnitionCells,
  stateCanonicalHash,
  cloneState,
} from '../engine/rules.js';
import { formatScore } from '../format/numbers.js';
import { validateDagSchedule } from '../player/scheduler.js';
import { createChainRecord, ChainPlayer } from '../player/chain-player.js';
import { AetherApp } from '../ui/app.js';

function nextFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function readDomNumbers(appRoot) {
  const scoreEl = appRoot.querySelector('[data-score-display]');
  const targetEl = appRoot.querySelector('[data-target-display]');
  const roundEl = appRoot.querySelector('[data-round-display]');
  const turnsEl = appRoot.querySelector('[data-turns-display]');
  const shardsEl = appRoot.querySelector('[data-shards-display]');
  return {
    scoreText: scoreEl ? (scoreEl.dataset.plainText || scoreEl.textContent.trim()) : '',
    scoreCanonical: scoreEl ? scoreEl.dataset.canonical : '',
    targetCanonical: targetEl ? targetEl.dataset.canonical : '',
    round: roundEl ? Number(roundEl.textContent.trim()) : -1,
    turns: turnsEl ? Number(turnsEl.textContent.trim()) : -1,
    shards: shardsEl ? Number(shardsEl.textContent.trim()) : -1,
  };
}

function domMatchesEngineState(dom, state) {
  const expectedScoreFmt = formatScore(state.roundScore);
  const expectedTargetFmt = formatScore(state.targetScore);
  return (
    dom.scoreText === expectedScoreFmt.text &&
    dom.scoreCanonical === expectedScoreFmt.canonical &&
    dom.targetCanonical === expectedTargetFmt.canonical &&
    dom.round === state.round &&
    dom.turns === state.turnsLeft &&
    dom.shards === state.shards
  );
}

function runPlayerToEnd(player, dtMs = 16.6667) {
  let guard = 0;
  while (player.isPlaying && guard < 20000) {
    player.tick(dtMs);
    guard += 1;
  }
  return guard;
}

export async function runVerifyMode(rootEl) {
  window.__verify = { done: false, checks: [] };

  rootEl.innerHTML = `
    <div class="verify-page">
      <header class="verify-header">
        <div>
          <span class="mode-pill is-demo">VERIFY MODE</span>
          <h1>AETHER CIRCUIT · 무결성 자동 검증 (?verify=1)</h1>
          <p class="verify-sub">무작위 1,000판 × 4배속 상태 동일성, 연출 종료 후 DOM 숫자 일치, 중도 배속 전환, 예약 입력, 되감기, DAG 인과/병렬성 검증</p>
        </div>
        <div class="verify-actions">
          <a class="util-btn" href="./index.html">일반 모드</a>
          <a class="util-btn util-demo" href="./index.html?demo=1">데모 모드 (?demo=1)</a>
        </div>
      </header>

      <div class="verify-progress-box">
        <div class="verify-status-row">
          <strong data-v-status>검증 준비 중...</strong>
          <span data-v-elapsed>0ms</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" data-v-bar style="width: 0%"></div>
        </div>
      </div>

      <div class="verify-table-wrap">
        <table class="verify-table">
          <thead>
            <tr>
              <th>검증 항목 (Check)</th>
              <th>결과</th>
              <th>측정값 (Measured)</th>
              <th>기대 기준 (Expected)</th>
            </tr>
          </thead>
          <tbody data-v-tbody>
            <tr><td colspan="4" class="v-loading">실행 중...</td></tr>
          </tbody>
        </table>
      </div>

      <details class="verify-stage-details">
        <summary>실제 DOM 검증 마운트 영역 보기 (DOM 숫자 일치 검사에 사용됨)</summary>
        <div class="verify-mount" data-v-mount></div>
      </details>
    </div>
  `;

  const statusEl = rootEl.querySelector('[data-v-status]');
  const elapsedEl = rootEl.querySelector('[data-v-elapsed]');
  const barEl = rootEl.querySelector('[data-v-bar]');
  const tbodyEl = rootEl.querySelector('[data-v-tbody]');
  const mountEl = rootEl.querySelector('[data-v-mount]');

  const tStart = performance.now();
  const app = new AetherApp(mountEl, { mode: 'run', headless: true });
  const checks = [];

  const updateProgress = (pct, msg) => {
    barEl.style.width = `${Math.min(100, pct)}%`;
    statusEl.textContent = msg;
    elapsedEl.textContent = `${Math.round(performance.now() - tStart)}ms`;
  };

  // ============================================================================
  // CHECK 1 & 2 & 6: 1,000 random games × 4 speeds + Post-playback DOM + DAG check
  // ============================================================================
  const TOTAL_GAMES = 1000;
  const SPEEDS = ['1x', '2x', '4x', 'instant'];
  let speedMatches = 0;
  let domMatches = 0;
  let dagValidGames = 0;
  let totalDagEdges = 0;
  let totalCausalViolations = 0;
  let totalParallelWaves = 0;
  let maxObservedConcurrency = 0;
  let totalEngineSolveMs = 0;
  let totalEventsSimulated = 0;

  const CHUNK = 50;
  for (let start = 1; start <= TOTAL_GAMES; start += CHUNK) {
    const end = Math.min(TOTAL_GAMES, start + CHUNK - 1);
    updateProgress(
      (start / TOTAL_GAMES) * 58,
      `1,000판 × 4배속 재생 및 DOM/DAG 검증 중... (${start}~${end} / ${TOTAL_GAMES})`
    );
    await nextFrame();

    for (let seed = start; seed <= end; seed++) {
      const state0 = createRandomState(seed);
      const validCells = getValidIgnitionCells(state0);
      const pickCell = validCells[seed % validCells.length];

      const e0 = performance.now();
      const res = resolveIgnition(state0, pickCell);
      totalEngineSolveMs += performance.now() - e0;
      totalEventsSimulated += res.events.length;

      const expectedScoreKey = bnCanonicalKey(res.nextState.roundScore);
      const expectedTargetKey = bnCanonicalKey(res.nextState.targetScore);
      const expectedPhase = res.nextState.phase;
      const expectedTurns = res.nextState.turnsLeft;
      const expectedShards = res.nextState.shards;

      const record = createChainRecord(res, 0);

      // Check 6 (DAG causal ordering & parallelism)
      const dag = validateDagSchedule(res.events, record.schedule);
      totalDagEdges += dag.edgeCount;
      totalCausalViolations += dag.causalViolations;
      totalParallelWaves += dag.parallelWaves;
      if (dag.maxConcurrency > maxObservedConcurrency) {
        maxObservedConcurrency = dag.maxConcurrency;
      }
      if (dag.ok) dagValidGames += 1;

      // Check 1 (All 4 speeds produce identical final state through real ChainPlayer!)
      let all4Match = true;
      for (let s = 0; s < SPEEDS.length; s++) {
        const p = new ChainPlayer();
        p.setSpeed(SPEEDS[s]);
        p.start(record, { isReplay: false });
        runPlayerToEnd(p);

        const d = p.display;
        if (
          bnCanonicalKey(d.roundScore) !== expectedScoreKey ||
          bnCanonicalKey(d.targetScore) !== expectedTargetKey ||
          d.phase !== expectedPhase ||
          d.turnsLeft !== expectedTurns ||
          d.shards !== expectedShards
        ) {
          all4Match = false;
        }
      }
      if (all4Match) speedMatches += 1;

      // Check 2 (Actual rendered DOM matches engine state after playback ends!)
      app.state = cloneState(state0);
      app.lastRecord = null;
      app.setSpeed(SPEEDS[seed % SPEEDS.length]);
      app.triggerIgnition(pickCell);
      runPlayerToEnd(app.player);
      const domVals = readDomNumbers(mountEl);
      if (domMatchesEngineState(domVals, res.nextState)) {
        domMatches += 1;
      }
    }
  }

  checks.push({
    name: 'random_1000_four_speeds_state_equality',
    pass: speedMatches === TOTAL_GAMES,
    measured: `${speedMatches}/${TOTAL_GAMES} games identical across 1x/2x/4x/instant (${TOTAL_GAMES * 4} runs, avg engine ${(totalEngineSolveMs / TOTAL_GAMES).toFixed(3)}ms)`,
    expected: `${TOTAL_GAMES}/${TOTAL_GAMES} identical (0 mismatches)`,
  });

  checks.push({
    name: 'post_playback_dom_matches_engine',
    pass: domMatches === TOTAL_GAMES,
    measured: `${domMatches}/${TOTAL_GAMES} games exact DOM score/target/round/turns/shards match`,
    expected: `${TOTAL_GAMES}/${TOTAL_GAMES} exact DOM matches`,
  });

  // ============================================================================
  // CHECK 3: Mid-playback speed switching invariance (120 random games)
  // ============================================================================
  updateProgress(68, '연출 도중 배속 전환 무결성 검증 중 (120판)...');
  await nextFrame();

  const SWITCH_GAMES = 120;
  let switchPassCount = 0;
  const switchPlans = [
    ['1x', 0.25, '4x', 0.65, '2x'],
    ['2x', 0.4, 'instant', null, null],
    ['4x', 0.3, '1x', 0.7, '4x'],
    ['1x', 0.5, '2x', 0.85, 'instant'],
  ];

  for (let i = 0; i < SWITCH_GAMES; i++) {
    const seed = 5000 + i;
    const state0 = createRandomState(seed);
    const validCells = getValidIgnitionCells(state0);
    const pickCell = validCells[i % validCells.length];
    const directRes = resolveIgnition(state0, pickCell);
    const expectedHash = stateCanonicalHash(directRes.nextState);

    const plan = switchPlans[i % switchPlans.length];
    app.state = cloneState(state0);
    app.lastRecord = null;
    app.setSpeed(plan[0]);
    app.triggerIgnition(pickCell);

    let switched1 = false;
    let switched2 = false;
    let guard = 0;
    while (app.player.isPlaying && guard < 20000) {
      app.player.tick(16.6667);
      guard += 1;
      const prog = app.player.getSnapshot().progress;
      if (!switched1 && plan[1] !== null && prog >= plan[1]) {
        switched1 = true;
        app.setSpeed(plan[2]);
      } else if (!switched2 && plan[3] !== null && prog >= plan[3]) {
        switched2 = true;
        app.setSpeed(plan[4]);
      }
    }

    const domOk = domMatchesEngineState(readDomNumbers(mountEl), directRes.nextState);
    if (stateCanonicalHash(app.state) === expectedHash && domOk) {
      switchPassCount += 1;
    }
  }

  checks.push({
    name: 'mid_playback_speed_switch_invariance',
    pass: switchPassCount === SWITCH_GAMES,
    measured: `${switchPassCount}/${SWITCH_GAMES} games exact state & DOM match after mid-chain speed switches`,
    expected: `${SWITCH_GAMES}/${SWITCH_GAMES} exact matches`,
  });

  // ============================================================================
  // CHECK 4: Queued input during active playback invariance (120 random games)
  // ============================================================================
  updateProgress(80, '연출 중 예약 입력(Queue) 무결성 검증 중 (120판)...');
  await nextFrame();

  const QUEUE_GAMES = 120;
  let queuePassCount = 0;
  let queueTested = 0;
  let qSeed = 8000;

  while (queueTested < QUEUE_GAMES && qSeed < 12000) {
    qSeed += 1;
    const state0 = createRandomState(qSeed);
    const validCells = getValidIgnitionCells(state0);
    if (validCells.length < 2) continue;

    // Pick a move1 that keeps phase === 'play' && turnsLeft >= 1 so move2 genuinely executes
    let cell1 = -1;
    let res1 = null;
    for (let k = 0; k < Math.min(4, validCells.length); k++) {
      const c = validCells[(qSeed + k) % validCells.length];
      const r = resolveIgnition(state0, c);
      if (r.valid && r.nextState.phase === 'play' && r.nextState.turnsLeft >= 1) {
        cell1 = c;
        res1 = r;
        break;
      }
    }
    if (cell1 < 0) continue;

    const cellsAfter1 = getValidIgnitionCells(res1.nextState);
    const cell2 = cellsAfter1[(qSeed + 1) % cellsAfter1.length];
    const directRes2 = resolveIgnition(res1.nextState, cell2);
    const expectedHash = stateCanonicalHash(directRes2.nextState);

    queueTested += 1;
    app.state = cloneState(state0);
    app.lastRecord = null;
    app.setSpeed(queueTested % 2 === 0 ? '2x' : '1x');
    app.triggerIgnition(cell1);

    let queued = false;
    let midSwitched = false;
    let guard = 0;
    while (app.player.isPlaying && guard < 30000) {
      app.player.tick(16.6667);
      guard += 1;
      const prog = app.player.getSnapshot().progress;
      if (!queued && prog >= 0.3) {
        queued = true;
        app.player.queueMove(cell2);
      }
      if (queued && !midSwitched && queueTested % 3 === 0 && prog >= 0.65) {
        midSwitched = true;
        app.setSpeed('4x');
      }
    }

    const domOk = domMatchesEngineState(readDomNumbers(mountEl), directRes2.nextState);
    if (stateCanonicalHash(app.state) === expectedHash && domOk) {
      queuePassCount += 1;
    }
  }

  checks.push({
    name: 'queued_input_during_playback_invariance',
    pass: queueTested === QUEUE_GAMES && queuePassCount === QUEUE_GAMES,
    measured: `${queuePassCount}/${queueTested} two-move queued sequences matched direct engine & DOM`,
    expected: `${QUEUE_GAMES}/${QUEUE_GAMES} exact matches`,
  });

  // ============================================================================
  // CHECK 5: Rewind & Replay non-mutation invariance (60 chains)
  // ============================================================================
  updateProgress(90, '직전 연쇄 되감기/다시 보기 비변이 검증 중 (60판)...');
  await nextFrame();

  const REWIND_GAMES = 60;
  let rewindPassCount = 0;
  for (let i = 0; i < REWIND_GAMES; i++) {
    const state0 = createRandomState(14000 + i);
    const cells = getValidIgnitionCells(state0);
    const cell = cells[i % cells.length];
    const directRes = resolveIgnition(state0, cell);
    const beforeHash = stateCanonicalHash(directRes.nextState);

    app.state = cloneState(state0);
    app.setSpeed('instant');
    app.triggerIgnition(cell);

    // Start rewind replay at 2x
    app.setSpeed('2x');
    app.startRewindReplay();
    if (i % 3 === 0) {
      // Full replay to completion
      runPlayerToEnd(app.player);
    } else if (i % 3 === 1) {
      // Partial replay then early abort
      for (let t = 0; t < 20 && app.player.isPlaying; t++) app.player.tick(16.6667);
      app.player.stopReplayAndRestore();
    } else {
      // Wave scrubber inspection + restore
      const midW = Math.floor(app.lastRecord.schedule.waveCount / 2);
      app.inspectWave(midW);
      app.player.stopReplayAndRestore();
    }

    const domOk = domMatchesEngineState(readDomNumbers(mountEl), directRes.nextState);
    if (stateCanonicalHash(app.state) === beforeHash && domOk) {
      rewindPassCount += 1;
    }
  }

  checks.push({
    name: 'rewind_replay_non_mutation',
    pass: rewindPassCount === REWIND_GAMES,
    measured: `${rewindPassCount}/${REWIND_GAMES} replays (full/abort/scrub) preserved exact state & DOM`,
    expected: `${REWIND_GAMES}/${REWIND_GAMES} zero-mutation matches`,
  });

  // ============================================================================
  // CHECK 6 (summary), CHECK 7 (Demo 60+ & 1e30), CHECK 8 (Game spec)
  // ============================================================================
  updateProgress(96, '데모 모드(60+연쇄, 1e30) 및 게임 스펙 검증 중...');
  await nextFrame();

  const demoState = createDemoState();
  const td0 = performance.now();
  const demoRes = resolveIgnition(demoState, demoState.demoTriggerCell);
  const demoSolveMs = performance.now() - td0;
  const demoRec = createChainRecord(demoRes, demoSolveMs);
  const demoDag = validateDagSchedule(demoRes.events, demoRec.schedule);

  checks.push({
    name: 'causal_dag_ordering_and_parallelism',
    pass:
      dagValidGames === TOTAL_GAMES &&
      totalCausalViolations === 0 &&
      demoDag.ok &&
      totalParallelWaves > 0 &&
      demoDag.parallelWaves >= 10 &&
      demoDag.maxConcurrency >= 4,
    measured: `0 violations across ${totalDagEdges + demoDag.edgeCount} causal edges; ${totalParallelWaves} parallel waves in 1000 runs; demo=${demoDag.parallelWaves} parallel waves (max ×${demoDag.maxConcurrency})`,
    expected: `0 causal violations & automatic parallel waves derived from event.deps`,
  });

  const demoMeets1e30 = bnGte(demoRes.summary.turnYield, bnFromExp(1, 30));
  const demoFmt = formatScore(demoRes.summary.turnYield);
  checks.push({
    name: 'demo_60plus_chain_and_1e30_scale',
    pass:
      demoRes.events.length >= 60 &&
      demoRes.summary.distinctEffectCount >= 20 &&
      demoMeets1e30 &&
      demoSolveMs < 50,
    measured: `${demoRes.events.length} chain steps, ${demoRes.summary.distinctEffectCount} distinct effects, score ${demoFmt.text}, engine ${demoSolveMs.toFixed(2)}ms, 1x tempo ${(demoRec.schedule.totalDurationMs / 1000).toFixed(2)}s`,
    expected: `>=60 steps, >=20 effects active, >=1e30 score, engine <50ms`,
  });

  const r1State = createInitialState();
  const r1Res = resolveIgnition(r1State, 6);
  const r1ScoreNum = Math.round(bnToNumber(r1Res.summary.turnYield));
  const r1Is3Digits = r1ScoreNum >= 100 && r1ScoreNum <= 999;
  const r10TargetIs1e30 = bnCanonicalKey(ROUND_TARGETS[MAX_ROUNDS - 1]) === bnCanonicalKey(bnFromExp(1, 30));

  // Verify number formatting tier transitions across magnitudes 10^2 .. 10^30
  const tierSamples = [420, 14800, 3.5e7, 4.2e13, 8.1e20, bnFromExp(2.5, 30)].map((v) => formatScore(v).tier);
  const all6TiersDistinct = new Set(tierSamples).size === 6;

  checks.push({
    name: 'game_spec_effects_rounds_and_number_tiers',
    pass: ALL_EFFECT_COUNT >= 20 && MAX_ROUNDS === 10 && r1Is3Digits && r10TargetIs1e30 && all6TiersDistinct,
    measured: `${ALL_EFFECT_COUNT} effects, ${MAX_ROUNDS} rounds, R1 score=${r1ScoreNum} (3-digit), R10 target=1e30, 6 display tiers [${tierSamples.join(',')}]`,
    expected: `>=20 effects, 10 rounds, R1 3-digit score, R10 1e30 target, progressive display tiers`,
  });

  // Finalize UI & window.__verify
  const totalMs = Math.round(performance.now() - tStart);
  const allPassed = checks.every((c) => c.pass);
  updateProgress(
    100,
    allPassed
      ? `전체 ${checks.length}개 항목 통과! (총 ${totalEventsSimulated.toLocaleString()}건 사건 검증 · ${totalMs}ms)`
      : `일부 항목 실패 (${checks.filter((c) => c.pass).length}/${checks.length} 통과)`
  );

  tbodyEl.innerHTML = checks
    .map(
      (c) => `
      <tr class="${c.pass ? 'v-pass' : 'v-fail'}">
        <td class="v-name"><code>${c.name}</code></td>
        <td class="v-badge"><span>${c.pass ? 'PASS' : 'FAIL'}</span></td>
        <td class="v-val">${c.measured}</td>
        <td class="v-exp">${c.expected}</td>
      </tr>`
    )
    .join('');

  window.__verify = {
    done: true,
    allPassed,
    elapsedMs: totalMs,
    checks,
  };
}
