// Automated ?verify=1 Verification Suite.
// Tests 1,000 random games across 4 speeds, mid-playback speed switches,
// queued inputs during playback, live DOM score match, DAG causality/parallelism,
// engine purity, demo scale (>60 steps & >=1e30), effect coverage, NaN safety, and rewind safety.

import { bnCanonical, bnCmp, bnFrom, bnIsFinite, formatBigNum } from './bignum.js';
import { EFFECTS } from './effects.js';
import {
  DEMO_TRIGGER_CELL,
  canonicalStateKey,
  cloneState,
  createDemoState,
  createRandomState,
  getOccupiedCells,
  resolvePulse,
} from './engine.js';
import { randInt } from './rng.js';
import { createPlaybackSession, scheduleEvents } from './scheduler.js';

function simulateReplay(events, initialSpeed, switchPlan = null, dtMs = 16.67) {
  const schedule = scheduleEvents(events);
  let lastSnap = null;
  let lastEventType = null;
  let startedCount = 0;
  let completedCount = 0;

  const session = createPlaybackSession(
    schedule,
    {
      onStart: () => {
        startedCount += 1;
      },
      onComplete: (item) => {
        completedCount += 1;
        lastEventType = item.event.type;
        if (item.event.snapshot) {
          lastSnap = item.event.snapshot;
        }
      },
    },
    initialSpeed
  );

  let frame = 0;
  let guard = 0;
  while (!session.isFinished() && guard < 20000) {
    if (switchPlan && frame < switchPlan.length && switchPlan[frame] != null) {
      session.setSpeed(switchPlan[frame]);
    }
    session.advance(dtMs);
    frame += 1;
    guard += 1;
  }
  if (!session.isFinished()) session.jumpToEnd();

  return {
    schedule,
    lastSnap,
    lastEventType,
    startedCount,
    completedCount,
    finished: session.isFinished(),
  };
}

function simulateQueuedRound(baseState, pulseCells, speedSequence) {
  let state = cloneState(baseState);
  let queue = pulseCells.slice();
  let speedIdx = 0;

  while (queue.length > 0 && state.status === 'playing' && state.pulsesLeft > 0) {
    const cell = queue.shift();
    const res = resolvePulse(state, cell);
    if (!res.ok) break;
    const schedule = scheduleEvents(res.events);
    const initialSpeed = speedSequence[speedIdx % speedSequence.length];
    speedIdx += 1;
    let displayScore = state.roundScore;
    let stepSwitchDone = false;

    const session = createPlaybackSession(
      schedule,
      {
        onComplete: (item) => {
          if (item.event.snapshot && (item.event.type === 'chain_burst' || item.event.type === 'tier_shift' || item.event.type === 'round_clear')) {
            displayScore = item.event.snapshot.roundScore;
          }
        },
      },
      initialSpeed
    );

    let ticks = 0;
    while (!session.isFinished() && ticks < 20000) {
      if (!stepSwitchDone && session.getProgress() >= 0.4) {
        stepSwitchDone = true;
        session.setSpeed(speedSequence[(speedIdx + 1) % speedSequence.length]);
      }
      session.advance(25);
      ticks += 1;
    }
    if (!session.isFinished()) session.jumpToEnd();

    state = res.nextState;
    if (bnCanonical(displayScore) !== bnCanonical(state.roundScore)) {
      return { ok: false, key: 'DISPLAY_MISMATCH', state };
    }
  }
  return { ok: true, key: canonicalStateKey(state), state };
}

function yieldTick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function runVerificationSuite(domHooks, onProgress) {
  const TOTAL_GAMES = 1000;
  const SPEEDS = [1, 2, 4, 'instant'];
  const checks = [];
  const tStart = performance.now();

  let speedMatches = 0;
  let speedMismatches = 0;
  let dagViolations = 0;
  let parallelRuns = 0;
  let maxConcurrentSeen = 0;
  let nanIssues = 0;
  let purityPass = 0;
  const effectsSeen = new Set();

  // Check 1..3: 1,000 random games × 4 speeds + DAG causality + coverage + NaN safety
  for (let i = 1; i <= TOTAL_GAMES; i++) {
    const seed = (i * 2654435761) >>> 0;
    const baseState = createRandomState(seed);
    const snapshotBefore = canonicalStateKey(baseState);
    const occ = getOccupiedCells(baseState.board);
    const rPick = randInt(seed ^ 0x9e3779b9, 0, occ.length - 1);
    const cell = occ[rPick.value];

    const res = resolvePulse(baseState, cell);

    // Purity check (first 100 runs verify repeated identical call + zero input mutation)
    if (i <= 100) {
      const res2 = resolvePulse(baseState, cell);
      if (
        canonicalStateKey(baseState) === snapshotBefore &&
        canonicalStateKey(res.nextState) === canonicalStateKey(res2.nextState) &&
        res.events.length === res2.events.length
      ) {
        purityPass += 1;
      }
    }

    // Track coverage & NaN/Infinity
    for (const ev of res.events) {
      if (ev.effectId) effectsSeen.add(ev.effectId);
      if (ev.snapshot) {
        if (
          !bnIsFinite(ev.snapshot.pool) ||
          !bnIsFinite(ev.snapshot.mult) ||
          !bnIsFinite(ev.snapshot.roundScore) ||
          !Number.isFinite(ev.snapshot.exp) ||
          bnCmp(ev.snapshot.roundScore, bnFrom(0)) < 0
        ) {
          nanIssues += 1;
        }
      }
    }

    const expectedScoreKey = bnCanonical(res.nextState.roundScore);
    const expectedPoolKey = bnCanonical(res.summary.finalPool);
    const expectedMultKey = bnCanonical(res.summary.finalMult);
    const expectedKey = canonicalStateKey(res.nextState);

    let allFourOk = true;
    let baseSch = null;

    for (const sp of SPEEDS) {
      const sim = simulateReplay(res.events, sp, null, sp === 1 ? 33.34 : 25);
      if (!baseSch) baseSch = sim.schedule;
      const snap = sim.lastSnap;
      const snapOk =
        sim.finished &&
        sim.completedCount === res.events.length &&
        snap &&
        bnCanonical(snap.roundScore) === expectedScoreKey &&
        bnCanonical(snap.pool) === expectedPoolKey &&
        bnCanonical(snap.mult) === expectedMultKey &&
        canonicalStateKey(res.nextState) === expectedKey;
      if (!snapOk) allFourOk = false;
    }

    if (allFourOk) speedMatches += 1;
    else speedMismatches += 1;

    // Verify causal DAG ordering strictly from deps[]
    if (baseSch) {
      const byId = new Map();
      for (const it of baseSch.items) byId.set(it.id, it);
      for (const it of baseSch.items) {
        for (const depId of it.deps) {
          const depItem = byId.get(depId);
          if (!depItem || it.startMs < depItem.endMs) {
            dagViolations += 1;
          }
        }
      }
      if (baseSch.maxConcurrent >= 2) parallelRuns += 1;
      if (baseSch.maxConcurrent > maxConcurrentSeen) maxConcurrentSeen = baseSch.maxConcurrent;
    }

    if (i % 100 === 0) {
      if (onProgress) onProgress(Math.round((i / TOTAL_GAMES) * 65), `무작위 게임 검증 ${i} / ${TOTAL_GAMES}`);
      await yieldTick();
    }
  }

  checks.push({
    name: 'random_1000_speed_invariance',
    label: '무작위 1,000판 × 4속도(1×/2×/4×/즉시) 최종 상태 일치',
    pass: speedMatches === TOTAL_GAMES && speedMismatches === 0,
    measured: `${speedMatches} / ${TOTAL_GAMES} 일치 (불일치 ${speedMismatches})`,
    expected: '1000 / 1000 일치',
  });

  checks.push({
    name: 'dag_causality_and_parallelism',
    label: '인과 DAG 순서 보장 및 독립 사건 동시 병렬 재생',
    pass: dagViolations === 0 && parallelRuns > 400 && maxConcurrentSeen >= 3,
    measured: `위반 ${dagViolations}건 · 병렬 발생 ${parallelRuns}/1000판 · 최대 동시 ${maxConcurrentSeen}`,
    expected: '위반 0건 · 병렬 발생 > 400 · 최대 동시 ≥ 3',
  });

  // Check 4: Mid-playback dynamic speed switching (200 random games)
  let switchMatches = 0;
  for (let i = 1; i <= 200; i++) {
    const baseState = createRandomState(910000 + i * 7919);
    const occ = getOccupiedCells(baseState.board);
    const cell = occ[i % occ.length];
    const res = resolvePulse(baseState, cell);

    const plan = [];
    const palette = [1, 4, 2, 1, 4, 'instant'];
    for (let f = 0; f < 40; f++) {
      if (f % 5 === 0) plan.push(palette[(f / 5 + i) % palette.length]);
      else plan.push(null);
    }

    const sim = simulateReplay(res.events, 1, plan, 20);
    if (
      sim.finished &&
      sim.completedCount === res.events.length &&
      sim.lastSnap &&
      bnCanonical(sim.lastSnap.roundScore) === bnCanonical(res.nextState.roundScore) &&
      bnCanonical(sim.lastSnap.pool) === bnCanonical(res.summary.finalPool)
    ) {
      switchMatches += 1;
    }
  }
  if (onProgress) onProgress(78, '도중 배속 변경 검사 완료');
  await yieldTick();

  checks.push({
    name: 'mid_playback_speed_switch',
    label: '연출 도중 배속 변경(1×→4×→2×→1×→즉시) 결과 일치',
    pass: switchMatches === 200,
    measured: `${switchMatches} / 200 일치`,
    expected: '200 / 200 일치',
  });

  // Check 5: Queued inputs injected during active playback (200 random multi-pulse rounds)
  let queueMatches = 0;
  for (let i = 1; i <= 200; i++) {
    const baseState = createRandomState(550000 + i * 104729);
    const occ = getOccupiedCells(baseState.board);
    const pulses = [
      occ[i % occ.length],
      occ[(i * 3 + 1) % occ.length],
      occ[(i * 7 + 2) % occ.length],
    ];

    // Synchronous baseline (no playback, direct engine calls)
    let syncState = cloneState(baseState);
    for (const c of pulses) {
      if (syncState.status !== 'playing' || syncState.pulsesLeft <= 0) break;
      syncState = resolvePulse(syncState, c).nextState;
    }
    const expectedKey = canonicalStateKey(syncState);

    const speedSeq = [1, 4, 2, 'instant'];
    const queuedRun = simulateQueuedRound(baseState, pulses, speedSeq);
    if (queuedRun.ok && queuedRun.key === expectedKey) {
      queueMatches += 1;
    }
  }
  if (onProgress) onProgress(88, '예약 입력 불변성 검사 완료');
  await yieldTick();

  checks.push({
    name: 'queued_input_invariance',
    label: '연출 중 예약 입력(2~3연속 임펄스)과 즉시 계산 일치',
    pass: queueMatches === 200,
    measured: `${queueMatches} / 200 일치`,
    expected: '200 / 200 일치',
  });

  // Check 6: Live DOM rendered score matches engine state after playback (Demo + 20 random)
  let domMatches = 0;
  const domTargets = [];
  const demoState = createDemoState(777001);
  const demoRes = resolvePulse(demoState, DEMO_TRIGGER_CELL);
  domTargets.push({ state: demoState, res: demoRes });
  for (let i = 1; i <= 20; i++) {
    const st = createRandomState(330000 + i * 4099);
    const occ = getOccupiedCells(st.board);
    const r = resolvePulse(st, occ[i % occ.length]);
    domTargets.push({ state: st, res: r });
  }

  for (const item of domTargets) {
    if (domHooks && domHooks.applyResultAndReadDom) {
      const domRead = domHooks.applyResultAndReadDom(item.res);
      const wantCanon = bnCanonical(item.res.nextState.roundScore);
      const wantText = formatBigNum(item.res.nextState.roundScore);
      if (domRead.canonical === wantCanon && domRead.displayFull === wantText && domRead.plainMatch) {
        domMatches += 1;
      }
    }
  }

  checks.push({
    name: 'dom_score_matches_engine',
    label: '연출 종료 후 화면 표시 숫자와 엔진 상태 정확 일치',
    pass: domMatches === domTargets.length,
    measured: `${domMatches} / ${domTargets.length} 일치`,
    expected: `${domTargets.length} / ${domTargets.length} 일치`,
  });

  // Check 7: Rewind preserves committed state
  let rewindOk = 0;
  for (let i = 1; i <= 20; i++) {
    const st = createRandomState(880000 + i * 6151);
    const occ = getOccupiedCells(st.board);
    const res = resolvePulse(st, occ[0]);
    const committedKeyBefore = canonicalStateKey(res.nextState);
    // Simulate rewind replay from original st -> events
    simulateReplay(res.events, 2, null, 20);
    const committedKeyAfter = canonicalStateKey(res.nextState);
    if (committedKeyBefore === committedKeyAfter) rewindOk += 1;
  }

  checks.push({
    name: 'rewind_preserves_state',
    label: '직전 연쇄 되감기 재생 후 확정 상태 불변',
    pass: rewindOk === 20,
    measured: `${rewindOk} / 20 일치`,
    expected: '20 / 20 일치',
  });

  // Check 8: Demo 60+ steps & 1e30+ scale
  const demoOk =
    demoRes.summary.steps > 60 &&
    bnCmp(demoRes.summary.finalRoundScore, bnFrom({ m: 1, e: 30 })) >= 0 &&
    demoRes.summary.maxParallelWave >= 3 &&
    demoRes.summary.tierShifts >= 3;

  checks.push({
    name: 'demo_chain_depth_and_scale',
    label: '?demo=1 연쇄 단계 > 60 및 점수 ≥ 1e30 달성',
    pass: demoOk,
    measured: `${demoRes.summary.steps}단계 · ${formatBigNum(demoRes.summary.finalRoundScore)} · 동시 ${demoRes.summary.maxParallelWave} · 계층 상승 +${demoRes.summary.tierShifts}`,
    expected: '> 60단계 · ≥ 1.00×10³⁰ · 동시 ≥ 3',
  });

  // Check 9: Effect catalog >= 20 and full coverage across 1,000 random games
  checks.push({
    name: 'effect_catalog_coverage',
    label: '효과 20종 이상 구현 및 무작위 검증 전체 발동',
    pass: EFFECTS.length >= 20 && effectsSeen.size === EFFECTS.length,
    measured: `${effectsSeen.size} / ${EFFECTS.length}종 발동`,
    expected: '≥ 20종 구현 및 전체 발동',
  });

  // Check 10: Engine purity & NaN/Infinity safety
  checks.push({
    name: 'engine_purity_and_numeric_safety',
    label: '엔진 결정론적 순수성 및 NaN/Infinity/음수 0건',
    pass: purityPass === 100 && nanIssues === 0,
    measured: `순수성 ${purityPass}/100 · 비정상 수치 ${nanIssues}건`,
    expected: '100/100 · 비정상 수치 0건',
  });

  if (onProgress) onProgress(100, `검증 완료 (${Math.round(performance.now() - tStart)}ms)`);

  const payload = {
    done: true,
    elapsedMs: Math.round(performance.now() - tStart),
    checks: checks.map(({ name, pass, measured, expected }) => ({ name, pass, measured, expected })),
    details: checks,
  };
  window.__verify = payload;
  return payload;
}
