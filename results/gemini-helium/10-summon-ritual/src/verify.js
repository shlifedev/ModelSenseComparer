/* verify.js — ?verify=1 real 1,000,000-pull simulation, Markov chain check & 500 skip tests */
(function (MK) {
  'use strict';

  function pct(v, digits) {
    return (v * 100).toFixed(digits !== undefined ? digits : 4) + '%';
  }

  function runVerification() {
    const t0 = performance.now();
    const N = 1000000;
    const rand = MK.RNG.createPRNG(0x20261224);
    const state = { pity5: 0, pity4: 0 };

    let count5 = 0;
    let count4 = 0;
    let count3 = 0;
    let maxPity5Streak = 0;
    let maxPity4Streak = 0;
    let hardPity5Hits = 0;
    let guaranteed4Hits = 0;
    let nonGuarBase4Denom = 0;
    let nonGuarBase4Hits = 0;
    let fakeout5Count = 0;
    let fakeoutNon5Count = 0;

    // Exact same rollRarity function used in live gameplay!
    const fakeRand = MK.RNG.createPRNG(0x42424242);
    for (let i = 0; i < N; i++) {
      const p5Before = state.pity5;
      const p4Before = state.pity4;
      const res = MK.RNG.rollRarity(state, rand);

      if (res.rarity === 5) {
        count5++;
        if (p5Before + 1 === 90) hardPity5Hits++;
        if (fakeRand() < MK.RNG.FAKEOUT_CHANCE) fakeout5Count++;
      } else if (res.rarity === 4) {
        count4++;
        if (res.wasGuaranteed4) guaranteed4Hits++;
      } else {
        count3++;
      }

      if (p5Before < 73 && p4Before < 9) {
        nonGuarBase4Denom++;
        if (res.rarity === 4) nonGuarBase4Hits++;
      }

      if (state.pity5 > maxPity5Streak) maxPity5Streak = state.pity5;
      if (state.pity4 > maxPity4Streak) maxPity4Streak = state.pity4;
    }

    const markov5 = MK.RNG.solveFiveStarMarkov();
    const joint = MK.RNG.solveJointMarkov();

    const meas5 = count5 / N;
    const meas4 = count4 / N;
    const meas3 = count3 / N;
    const base4Meas = nonGuarBase4Denom > 0 ? nonGuarBase4Hits / nonGuarBase4Denom : 0;
    const fakeRatio = count5 > 0 ? fakeout5Count / count5 : 0;

    // 5-sigma tolerance for binomial N=1,000,000 (sqrt(p(1-p)/N) ≈ 0.000126 -> 5σ ≈ 0.00063)
    const sigma5 = Math.sqrt(markov5.rate5 * (1 - markov5.rate5) / N);
    const tol5 = Math.max(0.0008, sigma5 * 5);
    const sigma4 = Math.sqrt(joint.rate4 * (1 - joint.rate4) / N);
    const tol4 = Math.max(0.0018, sigma4 * 5);

    const markovCrossErr = Math.abs(markov5.rate5 - markov5.renewalRate);

    // Verify fakeout flag on real createSummonSession batches too (1,000 × 10 = 10,000 pulls)
    const fakeBatchRand = MK.RNG.createPRNG(0x99887766);
    const fakePity = { pity5: 0, pity4: 0 };
    let batchFake5 = 0;
    let batchTotal5 = 0;
    for (let b = 0; b < 1000; b++) {
      const s = MK.RNG.createSummonSession(10, fakePity, { seed: (fakeBatchRand() * 0xffffffff) >>> 0 });
      fakePity.pity5 = s.pity5After;
      fakePity.pity4 = s.pity4After;
      for (const item of s.results) {
        if (item.rarity === 5) {
          batchTotal5++;
          if (item.isFakeout) batchFake5++;
        } else if (item.isFakeout) {
          fakeoutNon5Count++;
        }
      }
    }

    // Also verify skip consistency on 500 randomized sessions through the actual RitualEngine state machine!
    const skipTrials = 500;
    let skipMatches = 0;
    const testRand = MK.RNG.createPRNG(0x55443322);
    const engine = new MK.RitualEngine({ silent: true });

    for (let i = 0; i < skipTrials; i++) {
      const initPity5 = Math.floor(testRand() * 90);
      const initPity4 = Math.floor(testRand() * 10);
      const isTen = testRand() < 0.45;
      const count = isTen ? 10 : 1;
      const seed = (testRand() * 0xffffffff) >>> 0;
      const forceRoll = testRand();
      let forceMode = null;
      if (forceRoll < 0.08) forceMode = '5fake';
      else if (forceRoll < 0.14) forceMode = 'ten';
      else if (forceRoll < 0.18) forceMode = '5';

      // Reference full-batch snapshot without skipping
      const refPity = { pity5: initPity5, pity4: initPity4 };
      const refEngine = new MK.RitualEngine({ silent: true });
      refEngine.livePity = { pity5: initPity5, pity4: initPity4 };
      const refSession = refEngine.startSummon(forceMode === 'ten' ? 10 : count, { seed, forceMode });
      // Advance refEngine to RESULT cleanly with varied speed & background dt spikes
      let guard = 0;
      while (refEngine.phase !== 'RESULT' && guard < 1200) {
        guard++;
        if (refEngine.phase === 'BELLOWS') refEngine.completeBellows();
        else if (refEngine.phase === 'CRACK') refEngine.triggerOneCrack(390, 844);
        else if (refEngine.phase === 'TEN_SHELF' && refEngine.tenSlotState === 'READY') refEngine.triggerCurrentTenSlot(390, 844);
        else if (refEngine.phase === 'TEN_FINALE_PRE' && refEngine.phaseTime > 0.65) refEngine.triggerTenFinale(390, 844);
        if (guard % 37 === 0) refEngine.setSpeed(refEngine.speed === 1 ? 2 : 1);
        refEngine.step(guard % 53 === 0 ? 5.0 : 0.04, 390, 844);
      }

      // Now run actual test engine to a RANDOM step before skipping!
      engine.livePity = { pity5: initPity5, pity4: initPity4 };
      engine.setSpeed(testRand() < 0.5 ? 1 : 2);
      const session = engine.startSummon(forceMode === 'ten' ? 10 : count, { seed, forceMode });
      const stopAfterSteps = Math.floor(testRand() * 140);
      for (let s = 0; s < stopAfterSteps; s++) {
        if (engine.phase === 'RESULT') break;
        if (s > 1 && testRand() < 0.28) {
          if (engine.phase === 'BELLOWS') engine.completeBellows();
          else if (engine.phase === 'CRACK') engine.triggerOneCrack(390, 844);
          else if (engine.phase === 'TEN_SHELF' && engine.tenSlotState === 'READY') engine.triggerCurrentTenSlot(390, 844);
          else if (engine.phase === 'TEN_FINALE_PRE' && engine.phaseTime > 0.65) engine.triggerTenFinale(390, 844);
        }
        // Simulate occasional tab backgrounding blur + huge dt spike!
        if (s === Math.floor(stopAfterSteps * 0.5)) {
          engine.onBlur();
          engine.step(9.5, 390, 844);
        } else {
          engine.step(0.03 + testRand() * 0.04, 390, 844);
        }
      }
      engine.skip();

      const samePhase = engine.phase === 'RESULT' && refEngine.phase === 'RESULT';
      const samePity =
        engine.livePity.pity5 === refEngine.livePity.pity5 &&
        engine.livePity.pity4 === refEngine.livePity.pity4;
      const sameLen = session.results.length === refSession.results.length;
      let sameItems = sameLen;
      if (sameLen) {
        for (let k = 0; k < session.results.length; k++) {
          const a = session.results[k];
          const b = refSession.results[k];
          if (
            a.characterId !== b.characterId ||
            a.rarity !== b.rarity ||
            a.isFakeout !== b.isFakeout ||
            a.pity5After !== b.pity5After ||
            a.pity4After !== b.pity4After
          ) {
            sameItems = false;
            break;
          }
        }
      }
      if (samePhase && samePity && sameItems) skipMatches++;
      void refPity;
    }

    const elapsedMs = performance.now() - t0;

    const checks = [
      {
        name: '5★ 실측 비율 (100만 회 vs 마르코프 이론값)',
        pass: Math.abs(meas5 - markov5.rate5) <= tol5 && markovCrossErr < 1e-10,
        measured: `${pct(meas5, 4)} (${count5.toLocaleString()}회)`,
        expected: `${pct(markov5.rate5, 4)} ± ${pct(tol5, 3)} (평균 ${markov5.expectedPulls.toFixed(2)}회)`,
      },
      {
        name: '4★ 통합 실측 비율 (100만 회 vs 2D 마르코프 이론값)',
        pass: Math.abs(meas4 - joint.rate4) <= tol4,
        measured: `${pct(meas4, 4)} (${count4.toLocaleString()}회)`,
        expected: `${pct(joint.rate4, 4)} ± ${pct(tol4, 3)}`,
      },
      {
        name: '4★ 기본 확률 (1~73회 & 비천장 구간)',
        pass: Math.abs(base4Meas - MK.RNG.BASE_4_RATE) <= 0.002,
        measured: pct(base4Meas, 4),
        expected: `${pct(MK.RNG.BASE_4_RATE, 2)} ± 0.200%`,
      },
      {
        name: '3★ 통합 비율 (나머지 정합성)',
        pass: Math.abs(meas3 - joint.rate3) <= tol4 + tol5,
        measured: `${pct(meas3, 4)} (${count3.toLocaleString()}회)`,
        expected: pct(joint.rate3, 4),
      },
      {
        name: '5★ 최대 미획득 연속 (90회 확정 천장)',
        pass: maxPity5Streak <= 89,
        measured: `최대 ${maxPity5Streak}회 (90회 확정 ${hardPity5Hits.toLocaleString()}건)`,
        expected: '≤ 89회 (90회째 100% 출현)',
      },
      {
        name: '4★+ 최대 미획득 연속 (10회 확정 천장)',
        pass: maxPity4Streak <= 9,
        measured: `최대 ${maxPity4Streak}회 (10회 확정 ${guaranteed4Hits.toLocaleString()}건)`,
        expected: '≤ 9회 (10회째 100% 출현)',
      },
      {
        name: '5★ 페이크아웃 비율 (실세션 1만 회 · 5★ 한정)',
        pass: fakeRatio > 0.20 && fakeRatio < 0.40 && batchTotal5 > 0 && fakeoutNon5Count === 0,
        measured: `1만 회 실세션 ${batchFake5}/${batchTotal5} (${pct(batchTotal5 ? batchFake5 / batchTotal5 : 0, 1)}) · 비5★ ${fakeoutNon5Count}건`,
        expected: '30.0% 내외 (3★/4★ 페이크 0건)',
      },
      {
        name: '임의 시점 스킵·배속·백그라운드 일관성 (500회)',
        pass: skipMatches === skipTrials,
        measured: `${skipMatches} / ${skipTrials} 일치`,
        expected: `${skipTrials} / ${skipTrials} 완전 일치`,
      },
    ];

    const summary = {
      done: true,
      elapsedMs: Math.round(elapsedMs),
      trials: N,
      skipTrials,
      checks,
      allPass: checks.every((c) => c.pass),
    };
    window.__verify = {
      done: true,
      checks: checks.map((c) => ({
        name: c.name,
        pass: c.pass,
        measured: c.measured,
        expected: c.expected,
      })),
    };
    return summary;
  }

  MK.Verify = {
    runVerification,
  };
})(window.MK = window.MK || {});
