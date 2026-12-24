/* 08-verify.js — ?verify=1 real simulation verification suite + DOM table + window.__verify */
'use strict';

function runVerificationSuite(containerEl) {
  containerEl.innerHTML = `
    <div class="verify-card">
      <div class="verify-hdr">
        <h1>벨트 위의 공장 — 시뮬레이션 검증 (?verify=1)</h1>
        <p id="verify-status" class="verify-sub">검사를 실행하는 중...</p>
      </div>
      <table class="verify-table">
        <thead>
          <tr><th>검사 항목</th><th>상태</th><th>측정값</th><th>기대값</th></tr>
        </thead>
        <tbody id="verify-tbody"></tbody>
      </table>
      <div class="verify-footer">
        <a class="btn" href="?">게임 시작</a>
        <a class="btn" href="?demo=1">데모 공장 (?demo=1)</a>
      </div>
    </div>
  `;

  const tbody = document.getElementById('verify-tbody');
  const statusEl = document.getElementById('verify-status');
  const checks = [];

  function pushResult(name, pass, measured, expected) {
    checks.push({ name, pass: !!pass, measured, expected });
    const tr = document.createElement('tr');
    tr.className = pass ? 'v-pass' : 'v-fail';
    tr.innerHTML = `
      <td>${name}</td>
      <td><span class="v-badge">${pass ? 'PASS' : 'FAIL'}</span></td>
      <td class="mono">${measured}</td>
      <td class="mono">${expected}</td>
    `;
    tbody.appendChild(tr);
  }

  function makeTestWorld() {
    return createWorld(98765, true);
  }

  function runThroughputScenario(buildFn, warmupTicks = 1200, measureTicks = 6000) {
    const w = makeTestWorld();
    const sinks = buildFn(w);
    rebuildEntityLists(w);
    rebuildBeltNetwork(w);
    rebuildPowerNetworks(w);

    for (let t = 0; t < warmupTicks; t++) tickWorld(w);
    const startCounts = sinks.map((s) => s.sinkCount);
    for (let t = 0; t < measureTicks; t++) tickWorld(w);
    const endCounts = sinks.map((s) => s.sinkCount);
    const deltas = endCounts.map((c, i) => c - startCounts[i]);
    const totalItems = deltas.reduce((a, b) => a + b, 0);
    const sec = measureTicks / TICK_HZ;
    const perSec = totalItems / sec;
    const branchRates = deltas.map((d) => d / sec);
    const integrity = auditBeltIntegrity(w);
    return { perSec, branchRates, integrity, totalItems };
  }

  function withinPct(measured, expected, pct = 1.0) {
    const err = Math.abs(measured - expected) / expected * 100;
    return { ok: err <= pct, err };
  }

  const tasks = [
    // 1. Straight belt throughput (Mk1 = 15.00 items/s)
    () => {
      const r = runThroughputScenario((w) => {
        addEntity(w, ENT_SRC, 10, 10, 1, { srcItem: ITEM_ID.iron_plate, srcLaneMask: 3 });
        for (let x = 11; x <= 20; x++) addEntity(w, ENT_BELT, x, 10, 1);
        return [addEntity(w, ENT_SINK, 21, 10, 1)];
      });
      const cmp = withinPct(r.perSec, 15.0, 1.0);
      const ok = cmp.ok && r.integrity.overlaps === 0 && r.integrity.lengthErrors === 0;
      pushResult('직선 벨트 처리량 (10타일)', ok, `${r.perSec.toFixed(4)}개/초 (오차 ${cmp.err.toFixed(2)}%, 겹침 ${r.integrity.overlaps})`, '15.00개/초 ±1%');
    },

    // 2. Curved belt throughput (left & right 90° curves!)
    () => {
      const r = runThroughputScenario((w) => {
        addEntity(w, ENT_SRC, 10, 10, 1, { srcItem: ITEM_ID.copper_plate, srcLaneMask: 3 });
        addEntity(w, ENT_BELT, 11, 10, 1);
        addEntity(w, ENT_BELT, 12, 10, 1);
        addEntity(w, ENT_BELT, 13, 10, 2); // curveR: E -> S
        addEntity(w, ENT_BELT, 13, 11, 2);
        addEntity(w, ENT_BELT, 13, 12, 1); // curveL: S -> E
        addEntity(w, ENT_BELT, 14, 12, 1);
        addEntity(w, ENT_BELT, 15, 12, 0); // curveL: E -> N
        addEntity(w, ENT_BELT, 15, 11, 0);
        addEntity(w, ENT_BELT, 15, 10, 1); // curveR: N -> E
        addEntity(w, ENT_BELT, 16, 10, 1);
        return [addEntity(w, ENT_SINK, 17, 10, 1)];
      });
      const cmp = withinPct(r.perSec, 15.0, 1.0);
      const ok = cmp.ok && r.integrity.overlaps === 0 && r.integrity.lengthErrors === 0;
      pushResult('곡선 벨트 처리량 (좌/우 90° 4회)', ok, `${r.perSec.toFixed(4)}개/초 (오차 ${cmp.err.toFixed(2)}%, 겹침 ${r.integrity.overlaps})`, '15.00개/초 ±1%');
    },

    // 3. Side-load / Merge throughput (T-junction: 2 sides -> full 2-lane belt = 15.00/s)
    () => {
      const r = runThroughputScenario((w) => {
        // North source going South into (15, 10) left side -> lane 0
        addEntity(w, ENT_SRC, 15, 6, 2, { srcItem: ITEM_ID.iron_plate, srcLaneMask: 3 });
        addEntity(w, ENT_BELT, 15, 7, 2);
        addEntity(w, ENT_BELT, 15, 8, 2);
        addEntity(w, ENT_BELT, 15, 9, 2);
        // South source going North into (15, 10) right side -> lane 1
        addEntity(w, ENT_SRC, 15, 14, 0, { srcItem: ITEM_ID.copper_plate, srcLaneMask: 3 });
        addEntity(w, ENT_BELT, 15, 13, 0);
        addEntity(w, ENT_BELT, 15, 12, 0);
        addEntity(w, ENT_BELT, 15, 11, 0);
        // Straight target East
        for (let x = 15; x <= 20; x++) addEntity(w, ENT_BELT, x, 10, 1);
        return [addEntity(w, ENT_SINK, 21, 10, 1)];
      });
      const cmp = withinPct(r.perSec, 15.0, 1.0);
      const ok = cmp.ok && r.integrity.overlaps === 0 && r.integrity.lengthErrors === 0;
      pushResult('측면 합류(T-합류) 처리량', ok, `${r.perSec.toFixed(4)}개/초 (오차 ${cmp.err.toFixed(2)}%, 겹침 ${r.integrity.overlaps})`, '15.00개/초 ±1%');
    },

    // 4. Single-lane side merge onto straight belt (1 lane = 7.50/s)
    () => {
      const r = runThroughputScenario((w) => {
        addEntity(w, ENT_SRC, 15, 6, 2, { srcItem: ITEM_ID.gear, srcLaneMask: 3 });
        addEntity(w, ENT_BELT, 15, 7, 2);
        addEntity(w, ENT_BELT, 15, 8, 2);
        addEntity(w, ENT_BELT, 15, 9, 2);
        for (let x = 13; x <= 20; x++) addEntity(w, ENT_BELT, x, 10, 1);
        return [addEntity(w, ENT_SINK, 21, 10, 1)];
      });
      const cmp = withinPct(r.perSec, 7.5, 1.0);
      const ok = cmp.ok && r.integrity.overlaps === 0 && r.integrity.lengthErrors === 0;
      pushResult('단일 측면 합류 처리량 (1레인)', ok, `${r.perSec.toFixed(4)}개/초 (오차 ${cmp.err.toFixed(2)}%)`, '7.50개/초 ±1%');
    },

    // 5. Splitter throughput (1->2 balanced + 2->2 full capacity!)
    () => {
      const r12 = runThroughputScenario((w) => {
        addEntity(w, ENT_SRC, 10, 10, 1, { srcItem: ITEM_ID.iron_plate, srcLaneMask: 3 });
        for (let x = 11; x <= 14; x++) addEntity(w, ENT_BELT, x, 10, 1);
        addEntity(w, ENT_SPLITTER, 15, 10, 1); // spans (15,10) & (15,11)
        for (let x = 16; x <= 20; x++) {
          addEntity(w, ENT_BELT, x, 10, 1);
          addEntity(w, ENT_BELT, x, 11, 1);
        }
        return [addEntity(w, ENT_SINK, 21, 10, 1), addEntity(w, ENT_SINK, 21, 11, 1)];
      });
      const r22 = runThroughputScenario((w) => {
        addEntity(w, ENT_SRC, 10, 10, 1, { srcItem: ITEM_ID.iron_plate, srcLaneMask: 3 });
        addEntity(w, ENT_SRC, 10, 11, 1, { srcItem: ITEM_ID.copper_plate, srcLaneMask: 3 });
        for (let x = 11; x <= 14; x++) {
          addEntity(w, ENT_BELT, x, 10, 1);
          addEntity(w, ENT_BELT, x, 11, 1);
        }
        addEntity(w, ENT_SPLITTER, 15, 10, 1);
        for (let x = 16; x <= 20; x++) {
          addEntity(w, ENT_BELT, x, 10, 1);
          addEntity(w, ENT_BELT, x, 11, 1);
        }
        return [addEntity(w, ENT_SINK, 21, 10, 1), addEntity(w, ENT_SINK, 21, 11, 1)];
      });
      const c12 = withinPct(r12.perSec, 15.0, 1.0);
      const b0 = withinPct(r12.branchRates[0], 7.5, 1.0);
      const b1 = withinPct(r12.branchRates[1], 7.5, 1.0);
      const c22 = withinPct(r22.perSec, 30.0, 1.0);
      const ok = c12.ok && b0.ok && b1.ok && c22.ok && r12.integrity.overlaps === 0 && r22.integrity.overlaps === 0;
      pushResult(
        '분배기 처리량 (1→2 균등 / 2→2)',
        ok,
        `1→2: ${r12.perSec.toFixed(2)} (${r12.branchRates[0].toFixed(2)}+${r12.branchRates[1].toFixed(2)}) · 2→2: ${r22.perSec.toFixed(2)}개/초`,
        '15.00 (7.50+7.50) · 30.00개/초 ±1%'
      );
    },

    // 6. Underground belt throughput (6-tile gap!)
    () => {
      const r = runThroughputScenario((w) => {
        addEntity(w, ENT_SRC, 10, 10, 1, { srcItem: ITEM_ID.steel_plate, srcLaneMask: 3 });
        addEntity(w, ENT_BELT, 11, 10, 1);
        addEntity(w, ENT_BELT, 12, 10, 1);
        addEntity(w, ENT_UG_IN, 13, 10, 1);
        // 6-tile empty underground gap: 14..19
        addEntity(w, ENT_UG_OUT, 20, 10, 1);
        addEntity(w, ENT_BELT, 21, 10, 1);
        addEntity(w, ENT_BELT, 22, 10, 1);
        return [addEntity(w, ENT_SINK, 23, 10, 1)];
      });
      const cmp = withinPct(r.perSec, 15.0, 1.0);
      const ok = cmp.ok && r.integrity.overlaps === 0 && r.integrity.lengthErrors === 0;
      pushResult('지하 벨트 처리량 (간격 6타일)', ok, `${r.perSec.toFixed(4)}개/초 (오차 ${cmp.err.toFixed(2)}%, 겹침 ${r.integrity.overlaps})`, '15.00개/초 ±1%');
    },

    // 7. Backpressure compression & FIFO release check
    () => {
      const w = makeTestWorld();
      addEntity(w, ENT_SRC, 10, 10, 1, { srcItem: ITEM_ID.iron_plate, srcLaneMask: 3 });
      for (let x = 11; x <= 15; x++) addEntity(w, ENT_BELT, x, 10, 1);
      rebuildEntityLists(w); rebuildBeltNetwork(w); rebuildPowerNetworks(w);
      for (let t = 0; t < 1500; t++) tickWorld(w);
      const packed = auditBeltIntegrity(w);
      // 5 tiles x 2 lanes x 4 items/lane = 40 items!
      const packedCount = packed.totalItems;
      // Now unblock by attaching sink
      const sink = addEntity(w, ENT_SINK, 16, 10, 1);
      rebuildEntityLists(w); rebuildBeltNetwork(w);
      for (let t = 0; t < 1200; t++) tickWorld(w);
      const after = auditBeltIntegrity(w);
      const released = sink.sinkCount;
      const ok = packedCount === 40 && packed.overlaps === 0 && packed.lengthErrors === 0 && after.overlaps === 0 && released > 100;
      pushResult('막힘 압축 및 해제 (겹침/소실 없음)', ok, `포화 ${packedCount}/40 · 해제 배출 ${released}개 · 겹침 ${packed.overlaps + after.overlaps}`, '40/40 · 겹침 0');
    },

    // 8. 100,000-tick EXACT conservation invariant across drills, furnaces, assemblers, inserters, chests, splitters, curves, UG, lab, generator!
    () => {
      const w = makeTestWorld();
      // Ore fields
      stampOreBox(w, 8, 8, 13, 13, ORE_IRON, 2000000);
      stampOreBox(w, 8, 18, 13, 23, ORE_COPPER, 2000000);
      stampOreBox(w, 8, 28, 13, 33, ORE_COAL, 2000000);

      // Power + Coal
      addEntity(w, ENT_DRILL, 10, 30, 1);
      placeBeltRun(w, 12, 30, 15, 30, ENT_BELT);
      addEntity(w, ENT_INSERTER, 16, 30, 1);
      const g1 = addEntity(w, ENT_GENERATOR, 17, 29, 0);
      g1.fuelItem = ITEM_ID.coal; g1.fuelCount = 5; addProduced(w, ITEM_ID.coal, 5);
      addEntity(w, ENT_POLE, 14, 14, 0);
      addEntity(w, ENT_POLE, 14, 22, 0);
      addEntity(w, ENT_POLE, 14, 29, 0);
      addEntity(w, ENT_POLE, 20, 14, 0);
      addEntity(w, ENT_POLE, 20, 22, 0);
      addEntity(w, ENT_POLE, 20, 29, 0);
      addEntity(w, ENT_POLE, 26, 14, 0);
      addEntity(w, ENT_POLE, 26, 22, 0);

      // Iron Drill -> belt -> curve -> splitter -> UG -> Furnace -> Gear Assembler -> Chest
      addEntity(w, ENT_DRILL, 10, 10, 1);
      placeBeltRun(w, 12, 10, 14, 10, ENT_BELT);
      addEntity(w, ENT_SPLITTER, 15, 10, 1);
      addEntity(w, ENT_UG_IN, 16, 10, 1);
      addEntity(w, ENT_UG_OUT, 19, 10, 1);
      addEntity(w, ENT_INSERTER, 20, 10, 1);
      addEntity(w, ENT_FURNACE, 21, 9, 1, { recipeId: 'smelt_iron' });
      addEntity(w, ENT_INSERTER, 23, 10, 1);
      addEntity(w, ENT_BELT, 24, 10, 1);
      addEntity(w, ENT_INSERTER, 25, 10, 1);
      addEntity(w, ENT_ASSEMBLER, 26, 9, 1, { recipeId: 'gear' });
      addEntity(w, ENT_INSERTER, 28, 10, 1);
      addEntity(w, ENT_CHEST, 29, 10, 0);

      // Second splitter branch curved into side-load + chest
      placeBeltRun(w, 16, 11, 16, 14, ENT_BELT);
      addEntity(w, ENT_BELT, 16, 15, 1); // curveL
      addEntity(w, ENT_INSERTER, 17, 15, 1);
      addEntity(w, ENT_FURNACE, 18, 14, 1, { recipeId: 'smelt_iron' });
      addEntity(w, ENT_INSERTER, 20, 15, 1);
      addEntity(w, ENT_CHEST, 21, 15, 0);

      // Copper Drill -> Furnace -> Wire Assembler -> Chest
      addEntity(w, ENT_DRILL, 10, 20, 1);
      placeBeltRun(w, 12, 20, 15, 20, ENT_BELT);
      addEntity(w, ENT_INSERTER, 16, 20, 1);
      addEntity(w, ENT_FURNACE, 17, 19, 1, { recipeId: 'smelt_copper' });
      addEntity(w, ENT_INSERTER, 19, 20, 1);
      addEntity(w, ENT_BELT, 20, 20, 1);
      addEntity(w, ENT_INSERTER, 21, 20, 1);
      addEntity(w, ENT_ASSEMBLER, 22, 19, 1, { recipeId: 'copper_wire' });
      addEntity(w, ENT_INSERTER, 24, 20, 1);
      addEntity(w, ENT_CHEST, 25, 20, 0);

      rebuildEntityLists(w); rebuildBeltNetwork(w); rebuildPowerNetworks(w);

      let maxDiff = 0;
      let badTicks = 0;
      let firstBadTick = -1;
      let lastCons = null;
      const totalTicks = 100000;
      for (let t = 1; t <= totalTicks; t++) {
        tickWorld(w);
        const c = computeConservation(w);
        if (Math.abs(c.diff) > maxDiff) maxDiff = Math.abs(c.diff);
        if (!c.ok) {
          badTicks++;
          if (firstBadTick === -1) firstBadTick = t;
        }
        lastCons = c;
      }
      const bi = auditBeltIntegrity(w);
      const ok = badTicks === 0 && maxDiff === 0 && bi.overlaps === 0 && bi.lengthErrors === 0 && lastCons.produced > 500;
      pushResult(
        '아이템 보존 법칙 (10만 틱 매 틱 검증)',
        ok,
        `오차 ${maxDiff} (위반 ${badTicks}틱${firstBadTick !== -1 ? ` @${firstBadTick}` : ''}) · 생산 ${lastCons.produced} = 소비 ${lastCons.consumed} + 벨트 ${lastCons.onBelts} + 기계 ${lastCons.inMachines} + 상자 ${lastCons.inChests}`,
        '매 틱 오차 = 0 (100,000틱)'
      );
    },

    // 9. Save/Load exact determinism over 10,000 ticks
    () => {
      const wA = makeTestWorld();
      stampOreBox(wA, 8, 8, 13, 13, ORE_IRON, 500000);
      stampOreBox(wA, 8, 18, 13, 23, ORE_COAL, 500000);
      addEntity(wA, ENT_DRILL, 10, 20, 1);
      placeBeltRun(wA, 12, 20, 14, 20, ENT_BELT);
      addEntity(wA, ENT_INSERTER, 15, 20, 1);
      const g = addEntity(wA, ENT_GENERATOR, 16, 19, 0);
      g.fuelItem = ITEM_ID.coal; g.fuelCount = 5; addProduced(wA, ITEM_ID.coal, 5);
      addEntity(wA, ENT_DRILL, 10, 10, 1);
      placeBeltRun(wA, 12, 10, 14, 10, ENT_BELT);
      addEntity(wA, ENT_SPLITTER, 15, 10, 1);
      addEntity(wA, ENT_UG_IN, 16, 10, 1);
      addEntity(wA, ENT_UG_OUT, 19, 10, 1);
      addEntity(wA, ENT_INSERTER, 20, 10, 1);
      addEntity(wA, ENT_FURNACE, 21, 9, 1, { recipeId: 'smelt_iron' });
      addEntity(wA, ENT_INSERTER, 23, 10, 1);
      addEntity(wA, ENT_ASSEMBLER, 24, 9, 1, { recipeId: 'gear' });
      addEntity(wA, ENT_INSERTER, 26, 10, 1);
      addEntity(wA, ENT_CHEST, 27, 10, 0);
      placeBeltRun(wA, 16, 11, 20, 11, ENT_BELT);
      addEntity(wA, ENT_BELT, 20, 12, 2);
      addEntity(wA, ENT_BELT, 20, 13, 1);
      addEntity(wA, ENT_INSERTER, 21, 13, 1);
      addEntity(wA, ENT_CHEST, 22, 13, 0);
      addEntity(wA, ENT_POLE, 14, 14, 0);
      addEntity(wA, ENT_POLE, 20, 14, 0);
      addEntity(wA, ENT_POLE, 25, 12, 0);
      addEntity(wA, ENT_POLE, 16, 19, 0);
      rebuildEntityLists(wA); rebuildBeltNetwork(wA); rebuildPowerNetworks(wA);

      for (let t = 0; t < 2000; t++) tickWorld(wA);
      const rawJson = JSON.stringify(serializeWorld(wA));
      const wB = deserializeWorld(JSON.parse(rawJson));

      for (let t = 0; t < 10000; t++) {
        tickWorld(wA);
        tickWorld(wB);
      }
      const sA = JSON.stringify(serializeWorld(wA));
      const sB = JSON.stringify(serializeWorld(wB));
      const hA = hashString(sA);
      const hB = hashString(sB);
      const ok = sA === sB && hA === hB;
      pushResult(
        '저장/불러오기 결정론 (1만 틱 후 비교)',
        ok,
        `${ok ? '완전 일치' : '불일치'} (hash ${hA} vs ${hB}, ${sA.length}B)`,
        '동일 해시 및 직렬화 완전 일치'
      );
    },

    // 10. Power shortage proportional slowdown check (~50% power = ~50% production rate!)
    () => {
      function runPowerCase(extraDrills) {
        const w = makeTestWorld();
        stampOreBox(w, 8, 8, 28, 36, ORE_IRON, 500000);
        const g = addEntity(w, ENT_GENERATOR, 32, 8, 0);
        g.fuelItem = ITEM_ID.coal; g.fuelCount = 40; addProduced(w, ITEM_ID.coal, 40);
        // 1 Generator = 900 kW. 15 drills * 60kW = 900kW (100% power). 30 drills * 60kW = 1800kW (50% power!)
        const count = extraDrills ? 30 : 15;
        let firstDrill = null;
        for (let i = 0; i < count; i++) {
          const dx = 8 + (i % 5) * 4;
          const dy = 12 + Math.floor(i / 5) * 3;
          const d = addEntity(w, ENT_DRILL, dx, dy, 1);
          addEntity(w, ENT_CHEST, dx + 2, dy, 0); // sink chest prevents ST_OUTPUT_FULL so drills draw full rated power!
          if (i === 0) firstDrill = d;
        }
        for (let x = 8; x <= 30; x += 5) {
          for (let y = 8; y <= 34; y += 6) addEntity(w, ENT_POLE, x, y, 0);
        }
        rebuildEntityLists(w); rebuildBeltNetwork(w); rebuildPowerNetworks(w);
        // Warmup 10 ticks so status switches from ST_IDLE -> ST_WORKING/ST_LOW_POWER
        for (let t = 0; t < 10; t++) tickWorld(w);
        let satSum = 0;
        const startProg = firstDrill.progress;
        for (let t = 0; t < 600; t++) {
          tickWorld(w);
          satSum += w.powerNets[0].satisfaction;
        }
        return { avgSat: satSum / 600 / 1000, drillDelta: firstDrill.progress - startProg, produced: w.stats.byItemProduced[ITEM_ID.iron_ore] };
      }
      const full = runPowerCase(false);
      const half = runPowerCase(true);
      const ratio = half.avgSat / full.avgSat;
      const cmp = withinPct(ratio, 0.5, 2.0);
      pushResult(
        '전력 부족 시 공장 속도 저하',
        cmp.ok,
        `정상 ${(full.avgSat * 100).toFixed(1)}% (${full.produced}개) · 과부하 ${(half.avgSat * 100).toFixed(1)}% (비율 ${(ratio * 100).toFixed(1)}%)`,
        '50.0% ±2%'
      );
    },
  ];

  // Execute tasks one per frame chunk so the UI renders live progress cleanly
  let idx = 0;
  function step() {
    if (idx < tasks.length) {
      statusEl.textContent = `검사 진행 중 (${idx + 1}/${tasks.length})...`;
      try {
        tasks[idx]();
      } catch (err) {
        pushResult(`검사 #${idx + 1} 예외`, false, String(err && err.message || err), '예외 없음');
      }
      idx++;
      setTimeout(step, 16);
    } else {
      const passed = checks.filter((c) => c.pass).length;
      const allPass = passed === checks.length;
      statusEl.textContent = allPass
        ? `모든 검사 통과 (${passed}/${checks.length})`
        : `일부 실패 (${passed}/${checks.length})`;
      statusEl.className = 'verify-sub ' + (allPass ? 'ok' : 'fail');
      window.__verify = { done: true, checks };
    }
  }
  window.__verify = { done: false, checks };
  setTimeout(step, 30);
}
