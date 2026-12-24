// Verification mode (?verify=1):
// 1. Runs 1,000,000 real draws using drawSingle() and measures empirical 5★ & 4★ rates.
// 2. Compares 5★ empirical rate against exact 90-state Markov chain theoretical value
//    (and 4★ empirical rate against exact 900-state joint Markov chain theoretical value).
// 3. Runs 500 random-time-skip consistency checks on the real RitualStateMachine vs full playback.
// 4. Verifies speed-change (1x/2x) & background-tab dt-jump invariance across 100 trials.
// 5. Renders an on-screen verification table AND publishes window.__verify = { done: true, checks }.

import { createRng, createSeed } from './rng.js';
import {
  createInitialGachaState,
  drawSingle,
  commitSummonBatch,
  computeMarkovTheoretical
} from './gacha.js';
import { RitualStateMachine, PHASE } from './ritualStateMachine.js';

function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function pct(v) {
  return `${(v * 100).toFixed(4)}%`;
}

/**
 * Steps a RitualStateMachine cleanly to completion (simulating tactile pull/cleave triggers).
 */
function runMachineToCompletion(machine, simulateBackgroundJumps = false) {
  let guard = 0;
  while (machine.phase !== PHASE.RESULT && guard < 8000) {
    guard++;
    if (machine.phase === PHASE.AWAIT_PULL) {
      machine.beginPull();
      machine.updatePull(0.85);
      machine.releasePull();
    } else if (machine.phase === PHASE.AWAIT_CLEAVE) {
      machine.triggerCleave();
    } else if (machine.phase === PHASE.TEN_FINAL_CONVERGENCE && machine.phaseElapsedMs >= 1000) {
      machine.triggerCleave();
    }

    if (simulateBackgroundJumps && guard % 19 === 0) {
      // Simulate switching tab away for 4.5s and returning + toggling speed!
      machine.setSpeed(machine.speed === 1 ? 2 : 1);
      machine.advance(4500);
    } else {
      machine.advance(33.333);
    }
  }
  return machine.getCanonicalOutcomeSnapshot();
}

export async function runVerificationSuite(containerEl) {
  const seed = createSeed();
  const rng = createRng(seed);

  window.__verify = { done: false, checks: [] };

  containerEl.innerHTML = `
    <div class="verify-card">
      <div class="verify-eyebrow">NOCTURNE CARILLON · VERIFICATION SUITE</div>
      <h1 class="verify-title">확률 · 마르코프 연쇄 · 결정론 검증</h1>
      <p class="verify-sub" id="verify-progress">1,000,000회 실제 추첨 시뮬레이션 준비 중...</p>
      <div class="verify-bar"><div class="verify-bar-fill" id="verify-bar-fill" style="width:4%"></div></div>
      <div id="verify-table-wrap"></div>
    </div>
  `;

  const progressEl = containerEl.querySelector('#verify-progress');
  const barEl = containerEl.querySelector('#verify-bar-fill');
  const tableWrap = containerEl.querySelector('#verify-table-wrap');

  const markov = computeMarkovTheoretical();

  // --- 1. 1,000,000 Real Pull Simulation (chunked to keep UI responsive) ---
  const TOTAL_DRAWS = 1_000_000;
  const CHUNK_SIZE = 100_000;
  let state = createInitialGachaState();
  let count5 = 0;
  let count4 = 0;
  let count3 = 0;
  let fakeoutCount5 = 0;
  let maxPity5Observed = 0;
  let maxPity4Observed = 0;
  let hardPity5Violations = 0;
  let hardPity4Violations = 0;

  const t0 = performance.now();
  for (let done = 0; done < TOTAL_DRAWS; done += CHUNK_SIZE) {
    for (let i = 0; i < CHUNK_SIZE; i++) {
      const { nextState, item } = drawSingle(state, rng);
      if (item.pity5AtPull > maxPity5Observed) maxPity5Observed = item.pity5AtPull;
      if (item.pity4AtPull > maxPity4Observed) maxPity4Observed = item.pity4AtPull;
      if (item.pity5AtPull === 90 && item.rarity !== 5) hardPity5Violations++;
      if (item.pity4AtPull === 10 && item.rarity < 4) hardPity4Violations++;

      if (item.rarity === 5) {
        count5++;
        if (item.isFakeout) fakeoutCount5++;
      } else if (item.rarity === 4) {
        count4++;
      } else {
        count3++;
      }
      state = nextState;
    }
    const pctDone = Math.round(((done + CHUNK_SIZE) / TOTAL_DRAWS) * 70);
    barEl.style.width = `${pctDone}%`;
    progressEl.textContent = `실제 추첨 함수 시뮬레이션 중... ${(done + CHUNK_SIZE).toLocaleString()} / ${TOTAL_DRAWS.toLocaleString()}회`;
    await yieldFrame();
  }

  const empirical5 = count5 / TOTAL_DRAWS;
  const empirical4 = count4 / TOTAL_DRAWS;
  const empiricalFakeShare = count5 > 0 ? fakeoutCount5 / count5 : 0;

  // --- 2. 500 Random-Time Skip Determinism Checks ---
  progressEl.textContent = '임의 시점 건너뛰기 일관성 검사 중... (0 / 500회)';
  barEl.style.width = '78%';
  await yieldFrame();

  const SKIP_TRIALS = 500;
  let skipMatches = 0;
  const skipRng = createRng(seed ^ 0x51a7f319);
  let simState = createInitialGachaState();
  let simOwned = new Set();

  for (let trial = 0; trial < SKIP_TRIALS; trial++) {
    const isTen = trial % 3 === 0;
    let forceMode = null;
    if (trial % 15 === 1) forceMode = { type: 'single', rarity: 5, isFakeout: true };
    else if (trial % 15 === 2) forceMode = { type: 'single', rarity: 5, isFakeout: false };
    else if (trial % 15 === 3) forceMode = { type: 'ten_final_5', isFakeout: trial % 2 === 0 };

    const outcome = commitSummonBatch(
      simState,
      isTen ? 10 : 1,
      skipRng,
      simOwned,
      forceMode
    );
    simState = outcome.stateAfter;
    simOwned = new Set(outcome.ownedAfter);

    // Path A: Full playback to RESULT
    const fullMachine = new RitualStateMachine();
    fullMachine.setSpeed(trial % 2 === 0 ? 1 : 2);
    fullMachine.startRitual(outcome, { autoGuide: false });
    const fullSnap = runMachineToCompletion(fullMachine, false);

    // Path B: Advance to random timestamp (covering EVERY possible ritual moment), then skip()!
    const skipMachine = new RitualStateMachine();
    skipMachine.setSpeed(trial % 2 === 0 ? 1 : 2);
    skipMachine.startRitual(outcome, { autoGuide: false });
    const targetMs = Math.floor(skipRng() * (isTen ? 16000 : 11000));
    let elapsed = 0;
    let guard = 0;
    while (elapsed < targetMs && skipMachine.phase !== PHASE.RESULT && guard < 1200) {
      guard++;
      if (skipMachine.phase === PHASE.AWAIT_PULL && elapsed >= 120) {
        skipMachine.beginPull();
        skipMachine.updatePull(0.9);
        skipMachine.releasePull();
      } else if (skipMachine.phase === PHASE.AWAIT_CLEAVE && skipMachine.phaseElapsedMs >= 80) {
        skipMachine.triggerCleave();
      } else if (skipMachine.phase === PHASE.TEN_FINAL_CONVERGENCE && skipMachine.phaseElapsedMs >= 1000) {
        skipMachine.triggerCleave();
      }
      const step = 40;
      skipMachine.advance(step);
      elapsed += step;
    }
    skipMachine.skip();
    const skipSnap = skipMachine.getCanonicalOutcomeSnapshot();

    if (
      fullSnap.phase === PHASE.RESULT &&
      skipSnap.phase === PHASE.RESULT &&
      JSON.stringify(fullSnap) === JSON.stringify(skipSnap)
    ) {
      skipMatches++;
    }

    if ((trial + 1) % 100 === 0) {
      barEl.style.width = `${78 + Math.round(((trial + 1) / SKIP_TRIALS) * 14)}%`;
      progressEl.textContent = `임의 시점 건너뛰기 일관성 검사 중... (${trial + 1} / ${SKIP_TRIALS}회)`;
      await yieldFrame();
    }
  }

  // --- 3. 100 Speed Toggle (1x/2x) & Background-Tab dt-Spike Invariance Checks ---
  const BG_TRIALS = 100;
  let bgMatches = 0;
  for (let trial = 0; trial < BG_TRIALS; trial++) {
    const isTen = trial % 2 === 0;
    const outcome = commitSummonBatch(
      createInitialGachaState(),
      isTen ? 10 : 1,
      skipRng,
      new Set(),
      trial % 4 === 0 ? { type: 'ten_final_5', isFakeout: false } : null
    );

    const mNormal = new RitualStateMachine();
    mNormal.startRitual(outcome);
    const snapNormal = runMachineToCompletion(mNormal, false);

    const mStress = new RitualStateMachine();
    mStress.startRitual(outcome);
    const snapStress = runMachineToCompletion(mStress, true);

    if (
      snapNormal.phase === PHASE.RESULT &&
      snapStress.phase === PHASE.RESULT &&
      JSON.stringify(snapNormal) === JSON.stringify(snapStress)
    ) {
      bgMatches++;
    }
  }

  const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);

  // Tolerance: 1,000,000 draws -> 5★ std error ~0.0085%p; ±0.05%p tolerance is >5.5 sigma!
  // 4★ std error ~0.032%p; ±0.15%p tolerance is >4.5 sigma!
  const diff5 = Math.abs(empirical5 - markov.rate5);
  const diff4 = Math.abs(empirical4 - markov.rate4);

  const checks = [
    {
      name: '5★ 실측 비율 vs 90상태 마르코프 연쇄 이론값 (100만 회)',
      pass: diff5 <= 0.0005,
      measured: `${pct(empirical5)} (${count5.toLocaleString()}회)`,
      expected: `${pct(markov.rate5)} (±0.0500%p, E[L]=${markov.expectedPulls5.toFixed(2)}회)`
    },
    {
      name: '4★ 실측 비율 vs 900상태 결합 마르코프 연쇄 이론값 (100만 회)',
      pass: diff4 <= 0.0015,
      measured: `${pct(empirical4)} (${count4.toLocaleString()}회)`,
      expected: `${pct(markov.rate4)} (±0.1500%p)`
    },
    {
      name: '마르코프 연쇄 해석해 vs 전이행렬 거듭제곱 수렴 일치',
      pass: markov.matrixDelta < 1e-12,
      measured: `오차 ${markov.matrixDelta.toExponential(2)}`,
      expected: '< 1.00e-12'
    },
    {
      name: '천장 확정 불변성 (5★ 90회 / 4★+ 10회 위반 0건)',
      pass: hardPity5Violations === 0 && hardPity4Violations === 0 && maxPity5Observed <= 90 && maxPity4Observed <= 10,
      measured: `최대 간격 5★=${maxPity5Observed}회, 4★+=${maxPity4Observed}회 (위반 ${hardPity5Violations + hardPity4Violations}건)`,
      expected: '5★ ≤ 90회, 4★+ ≤ 10회 (위반 0건)'
    },
    {
      name: '5★ 중 페이크 연출(4★→5★ 역전) 부분 비율',
      pass: empiricalFakeShare >= 0.30 && empiricalFakeShare <= 0.40,
      measured: `${pct(empiricalFakeShare)} (${fakeoutCount5.toLocaleString()} / ${count5.toLocaleString()})`,
      expected: '35.0000% (±5.0%p)'
    },
    {
      name: '임의 시점 건너뛰기 vs 끝까지 재생 결과 일치 (500회)',
      pass: skipMatches === SKIP_TRIALS,
      measured: `${skipMatches} / ${SKIP_TRIALS}`,
      expected: `${SKIP_TRIALS} / ${SKIP_TRIALS}`
    },
    {
      name: '배속(1×↔2×) 및 백그라운드 탭 복귀(dt 점프) 불변성 (100회)',
      pass: bgMatches === BG_TRIALS,
      measured: `${bgMatches} / ${BG_TRIALS}`,
      expected: `${BG_TRIALS} / ${BG_TRIALS}`
    }
  ];

  const allPass = checks.every((c) => c.pass);
  barEl.style.width = '100%';
  barEl.classList.toggle('pass', allPass);
  barEl.classList.toggle('fail', !allPass);
  progressEl.textContent = allPass
    ? `모든 검증 항목 통과 (${checks.length}/${checks.length}) · 소요 시간 ${elapsedSec}s · Seed 0x${seed.toString(16)}`
    : `일부 항목 실패 — 표를 확인해 주세요 · Seed 0x${seed.toString(16)}`;

  const rowsHtml = checks
    .map(
      (c) => `
      <tr>
        <td class="v-name">${c.name}</td>
        <td class="v-val">${c.measured}</td>
        <td class="v-val">${c.expected}</td>
        <td class="v-status"><span class="v-badge ${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
      </tr>
    `
    )
    .join('');

  tableWrap.innerHTML = `
    <div class="verify-table-scroll">
      <table class="verify-table">
        <thead>
          <tr>
            <th>검증 항목</th>
            <th>실측값 (Measured)</th>
            <th>기대값 / 이론값 (Expected)</th>
            <th>판정</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    <div class="verify-foot">
      <span>3★ 실측: ${pct(count3 / TOTAL_DRAWS)} (${count3.toLocaleString()}회) · 이론: ${pct(markov.rate3)}</span>
      <button class="btn-ghost" id="btn-verify-exit">소환 제단으로 돌아가기</button>
    </div>
  `;

  const exitBtn = tableWrap.querySelector('#btn-verify-exit');
  if (exitBtn) {
    exitBtn.addEventListener('click', () => {
      const cleanUrl = window.location.href.split('?')[0];
      window.location.href = cleanUrl;
    });
  }

  window.__verify = {
    done: true,
    checks
  };

  return window.__verify;
}
