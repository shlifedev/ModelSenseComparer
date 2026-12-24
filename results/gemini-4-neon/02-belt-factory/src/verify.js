// Automated verification suite for ?verify=1 (also runnable directly in Node).
// Tests:
// 1-5. Straight, Curved, Side-load/Merge, Splitter, Underground belt throughput within 1% of theory
// 6. 100,000-tick per-tick exact conservation (produced = consumed + onBelts + inMachines + inChests) & zero overlaps
// 7. Save -> Load -> 10,000-tick byte-for-byte equivalence

import {
  TPS, DIR_N, DIR_E, DIR_S, DIR_W,
  ORE_IRON, ORE_COPPER, ORE_COAL, ORE_STONE,
  ITEM_IRON_ORE, ITEM_COPPER_ORE, ITEM_IRON_PLATE,
  CURVE_STRAIGHT,
  ENT_BELT, ENT_UG_IN, ENT_UG_OUT, ENT_SPLITTER,
  ENT_INSERTER, ENT_FAST_INSERTER, ENT_CHEST,
  ENT_MINER, ENT_FURNACE, ENT_ASSEMBLER, ENT_GENERATOR, ENT_POLE, ENT_LAB,
  RECIPE_BY_KEY,
} from './constants.js';
import { FactoryWorld } from './world.js';
import {
  ensureRebuilt, stepTick, auditConservation,
  serializeWorld, deserializeWorld, computeStateDigest,
} from './simulation.js';

function yieldFrame() {
  if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
    return new Promise(r => setTimeout(r, 0));
  }
  return Promise.resolve();
}

function measureThroughput(setupFn, warmupTicks = 900, measureTicks = 3600) {
  const world = new FactoryWorld(32, 32, 1234);
  const info = setupFn(world);
  ensureRebuilt(world);

  for (let t = 0; t < warmupTicks; t++) stepTick(world);

  // Snapshot & reset sink counts after steady-state warmup
  for (const s of world.testSinks) {
    s.collected = 0;
    s.collectedL0 = 0;
    s.collectedL1 = 0;
  }

  let anyViolation = false;
  for (let t = 0; t < measureTicks; t++) {
    stepTick(world);
    if (t % 600 === 0) {
      const a = auditConservation(world);
      if (!a.ok) anyViolation = true;
    }
  }
  const finalAudit = auditConservation(world);
  if (!finalAudit.ok) anyViolation = true;

  const seconds = measureTicks / TPS;
  const totalCollected = world.testSinks.reduce((acc, s) => acc + s.collected, 0);
  const perSink = world.testSinks.map(s => ({
    total: s.collected,
    rate: s.collected / seconds,
    l0Rate: s.collectedL0 / seconds,
    l1Rate: s.collectedL1 / seconds,
  }));

  return {
    world,
    info,
    seconds,
    totalCollected,
    rate: totalCollected / seconds,
    perSink,
    anyViolation,
  };
}

// Check 1: Straight Belt (expected 15.00 items/s)
function testStraightBelt() {
  const res = measureThroughput((w) => {
    for (let x = 4; x <= 23; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 23, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const pass = errPct <= 1.0 && !res.anyViolation;
  return {
    name: '직선 벨트 처리량',
    pass,
    measured: `${res.rate.toFixed(2)}/s (좌 ${res.perSink[0].l0Rate.toFixed(2)} + 우 ${res.perSink[0].l1Rate.toFixed(2)}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (±1%)',
  };
}

// Check 2: Curved Belt (both L-turns & R-turns, expected 15.00 items/s)
function testCurvedBelt() {
  const curveTiles = [];
  const res = measureThroughput((w) => {
    // S-curve exercising BOTH right turns and left turns
    w.placeEntity(ENT_BELT, 4, 10, DIR_E);
    w.placeEntity(ENT_BELT, 5, 10, DIR_E);
    w.placeEntity(ENT_BELT, 6, 10, DIR_E);
    w.placeEntity(ENT_BELT, 7, 10, DIR_S); // Right turn (E -> S)
    w.placeEntity(ENT_BELT, 7, 11, DIR_S);
    w.placeEntity(ENT_BELT, 7, 12, DIR_E); // Left turn (S -> E)
    w.placeEntity(ENT_BELT, 8, 12, DIR_E);
    w.placeEntity(ENT_BELT, 9, 12, DIR_N); // Left turn (E -> N)
    w.placeEntity(ENT_BELT, 9, 11, DIR_N);
    w.placeEntity(ENT_BELT, 9, 10, DIR_E); // Right turn (N -> E)
    w.placeEntity(ENT_BELT, 10, 10, DIR_E);
    w.placeEntity(ENT_BELT, 11, 10, DIR_E);
    curveTiles.push([7, 10], [7, 12], [9, 12], [9, 10]);

    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 11, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const allCurved = curveTiles.every(([x, y]) => res.world.tileCurve[res.world.idx(x, y)] !== CURVE_STRAIGHT);
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const pass = allCurved && errPct <= 1.0 && !res.anyViolation;
  return {
    name: '곡선 벨트 처리량 (좌/우회전)',
    pass,
    measured: `${res.rate.toFixed(2)}/s (좌 ${res.perSink[0].l0Rate.toFixed(2)} + 우 ${res.perSink[0].l1Rate.toFixed(2)}, 곡선 ${allCurved ? '4/4' : '불일치'}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (±1%)',
  };
}

// Check 3: Side-Load / Merge (Left side-load into Lane 0 + Right side-load into Lane 1 = 15.00 items/s)
function testSideLoadMerge() {
  const res = measureThroughput((w) => {
    // Central main belt East
    for (let x = 8; x <= 18; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    // Left side feeder (from North going South -> feeds Lane 0 of (10,10))
    for (let y = 5; y <= 9; y++) w.placeEntity(ENT_BELT, 10, y, DIR_S);
    // Right side feeder (from South going North -> feeds Lane 1 of (12,10))
    for (let y = 11; y <= 15; y++) w.placeEntity(ENT_BELT, 12, y, DIR_N);

    w.testSources.push({ x: 10, y: 5, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSources.push({ x: 12, y: 15, lanes: [0, 1], itemType: ITEM_COPPER_ORE, spawned: 0 });
    w.testSinks.push({ x: 18, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const sideLoaderOk = res.world.sideLoaders.length === 4;
  const laneErr0 = Math.abs(res.perSink[0].l0Rate - 7.5) / 7.5 * 100;
  const laneErr1 = Math.abs(res.perSink[0].l1Rate - 7.5) / 7.5 * 100;
  const pass = sideLoaderOk && errPct <= 1.0 && laneErr0 <= 1.0 && laneErr1 <= 1.0 && !res.anyViolation;
  return {
    name: '옆에서 합류 처리량',
    pass,
    measured: `${res.rate.toFixed(2)}/s (좌합류 ${res.perSink[0].l0Rate.toFixed(2)} + 우합류 ${res.perSink[0].l1Rate.toFixed(2)}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (각 레인 7.50/s, ±1%)',
  };
}

// Check 4: Splitter (1-to-2 split 15/s -> 7.5+7.5 AND 2-to-2 pass-through 30/s)
function testSplitter() {
  // 1-to-2 split
  const split12 = measureThroughput((w) => {
    for (let x = 4; x <= 9; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    w.placeEntity(ENT_SPLITTER, 10, 10, DIR_E); // occupies (10,10) and (10,11)
    for (let x = 11; x <= 16; x++) {
      w.placeEntity(ENT_BELT, x, 10, DIR_E);
      w.placeEntity(ENT_BELT, x, 11, DIR_E);
    }
    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 16, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
    w.testSinks.push({ x: 16, y: 11, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });

  // 2-to-2 pass-through
  const split22 = measureThroughput((w) => {
    for (let x = 4; x <= 9; x++) {
      w.placeEntity(ENT_BELT, x, 10, DIR_E);
      w.placeEntity(ENT_BELT, x, 11, DIR_E);
    }
    w.placeEntity(ENT_SPLITTER, 10, 10, DIR_E);
    for (let x = 11; x <= 16; x++) {
      w.placeEntity(ENT_BELT, x, 10, DIR_E);
      w.placeEntity(ENT_BELT, x, 11, DIR_E);
    }
    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSources.push({ x: 4, y: 11, lanes: [0, 1], itemType: ITEM_COPPER_ORE, spawned: 0 });
    w.testSinks.push({ x: 16, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
    w.testSinks.push({ x: 16, y: 11, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });

  const rA = split12.perSink[0].rate;
  const rB = split12.perSink[1].rate;
  const err12 = Math.abs(split12.rate - 15.0) / 15.0 * 100;
  const errA = Math.abs(rA - 7.5) / 7.5 * 100;
  const errB = Math.abs(rB - 7.5) / 7.5 * 100;
  const err22 = Math.abs(split22.rate - 30.0) / 30.0 * 100;
  const pass = err12 <= 1.0 && errA <= 1.0 && errB <= 1.0 && err22 <= 1.0 && !split12.anyViolation && !split22.anyViolation;

  return {
    name: '분배기 처리량 (1→2 및 2→2)',
    pass,
    measured: `1→2: ${split12.rate.toFixed(2)}/s (${rA.toFixed(2)}+${rB.toFixed(2)}), 2→2: ${split22.rate.toFixed(2)}/s`,
    expected: '1→2: 15.00/s (7.50+7.50), 2→2: 30.00/s (±1%)',
  };
}

// Check 5: Underground Belt (expected 15.00 items/s)
function testUndergroundBelt() {
  let ugInId = -1;
  let ugOutId = -1;
  const res = measureThroughput((w) => {
    for (let x = 4; x <= 7; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    const ugIn = w.placeEntity(ENT_UG_IN, 8, 10, DIR_E);
    // 4-tile underground gap across x=9..12 (even put an obstacle belt perpendicular on x=10!)
    for (let y = 8; y <= 12; y++) w.placeEntity(ENT_BELT, 10, y, DIR_S);
    const ugOut = w.placeEntity(ENT_UG_OUT, 13, 10, DIR_E);
    for (let x = 14; x <= 18; x++) w.placeEntity(ENT_BELT, x, 10, DIR_E);
    ugInId = ugIn.id;
    ugOutId = ugOut.id;

    w.testSources.push({ x: 4, y: 10, lanes: [0, 1], itemType: ITEM_IRON_ORE, spawned: 0 });
    w.testSinks.push({ x: 18, y: 10, lanes: [0, 1], collected: 0, collectedL0: 0, collectedL1: 0 });
  });
  const paired = res.world.ugPair.get(ugInId) === ugOutId;
  const expected = 15.0;
  const errPct = Math.abs(res.rate - expected) / expected * 100;
  const pass = paired && errPct <= 1.0 && !res.anyViolation;
  return {
    name: '지하 벨트 처리량',
    pass,
    measured: `${res.rate.toFixed(2)}/s (터널 연결 ${paired ? '정상' : '실패'}, 오차 ${errPct.toFixed(2)}%)`,
    expected: '15.00/s (±1%)',
  };
}

// Build a complete, real, self-sustaining multi-tier mini-factory exercising ALL mechanics:
// Miners, Coal Generator, Power Poles, Straight/Curved/Underground/Splitter/Side-Load belts,
// Furnaces, Assemblers (gears, wires, circuits, red_science), Lab, Chests, and backpressure!
export function buildVerificationFactory() {
  const w = new FactoryWorld(48, 48, 777);
  w.ore.fill(0);
  w.unlockAllTechs();
  // Re-enable logistics & steel as active research targets so Lab actively consumes red science packs!
  w.unlockedTechs.delete('logistics');
  w.unlockedTechs.delete('steel');
  w.activeTech = 'logistics';
  w.techProgress['logistics'] = 0;
  w.techProgress['steel'] = 0;

  // Paint clean ore beds
  const fillOre = (x0, y0, x1, y1, oreType) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        w.ore[w.idx(x, y)] = oreType;
      }
    }
  };
  fillOre(2, 2, 8, 6, ORE_COAL);
  fillOre(2, 12, 8, 18, ORE_IRON);
  fillOre(2, 24, 8, 30, ORE_COPPER);
  fillOre(2, 34, 8, 38, ORE_STONE);

  // --- 1. COAL POWER LINE (self-bootstrapped with 3 coal generators burning continuously) ---
  w.placeEntity(ENT_MINER, 2, 3, DIR_E);
  for (let x = 4; x <= 20; x++) w.placeEntity(ENT_BELT, x, 3, DIR_E);
  const gen1 = w.placeEntity(ENT_GENERATOR, 11, 5, 0);
  const gen2 = w.placeEntity(ENT_GENERATOR, 14, 5, 0);
  const gen3 = w.placeEntity(ENT_GENERATOR, 17, 5, 0);
  w.placeEntity(ENT_INSERTER, 11, 4, DIR_S);
  w.placeEntity(ENT_INSERTER, 14, 4, DIR_S);
  w.placeEntity(ENT_INSERTER, 17, 4, DIR_S);
  gen1.fuelEnergy = 240000;
  gen2.fuelEnergy = 240000;
  gen3.fuelEnergy = 240000;
  w.placeEntity(ENT_INSERTER, 21, 3, DIR_E);
  w.placeEntity(ENT_CHEST, 22, 3, 0);

  // --- 2. IRON ORE -> SPLITTER + UNDERGROUND + CURVES -> FURNACES -> GEARS & CHEST ---
  w.placeEntity(ENT_MINER, 2, 13, DIR_E);
  w.placeEntity(ENT_MINER, 2, 16, DIR_E);
  w.placeEntity(ENT_BELT, 4, 13, DIR_E);
  w.placeEntity(ENT_BELT, 5, 13, DIR_E);
  w.placeEntity(ENT_BELT, 6, 13, DIR_E);
  w.placeEntity(ENT_BELT, 7, 13, DIR_E);
  w.placeEntity(ENT_BELT, 4, 16, DIR_E);
  w.placeEntity(ENT_BELT, 5, 16, DIR_E);
  w.placeEntity(ENT_BELT, 6, 16, DIR_N);
  w.placeEntity(ENT_BELT, 6, 15, DIR_N);
  w.placeEntity(ENT_BELT, 6, 14, DIR_N);

  w.placeEntity(ENT_SPLITTER, 8, 13, DIR_E);
  w.placeEntity(ENT_BELT, 9, 13, DIR_E);
  w.placeEntity(ENT_UG_IN, 10, 13, DIR_E);
  w.placeEntity(ENT_UG_OUT, 14, 13, DIR_E);
  for (let x = 15; x <= 20; x++) w.placeEntity(ENT_BELT, x, 13, DIR_E);
  for (let x = 9; x <= 17; x++) w.placeEntity(ENT_BELT, x, 14, DIR_E);

  w.placeEntity(ENT_FURNACE, 15, 10, 0);
  w.placeEntity(ENT_INSERTER, 15, 12, DIR_N);
  w.placeEntity(ENT_FURNACE, 18, 10, 0);
  w.placeEntity(ENT_INSERTER, 18, 12, DIR_N);

  w.placeEntity(ENT_INSERTER, 15, 9, DIR_N);
  w.placeEntity(ENT_INSERTER, 18, 9, DIR_N);
  for (let x = 15; x <= 28; x++) w.placeEntity(ENT_BELT, x, 8, DIR_E);

  w.placeEntity(ENT_INSERTER, 21, 9, DIR_S);
  w.placeEntity(ENT_ASSEMBLER, 21, 10, 0, { recipeId: RECIPE_BY_KEY.iron_gear.id });
  w.placeEntity(ENT_INSERTER, 24, 11, DIR_E);
  for (let y = 11; y <= 20; y++) w.placeEntity(ENT_BELT, 25, y, DIR_S);

  w.placeEntity(ENT_INSERTER, 29, 8, DIR_E);
  w.placeEntity(ENT_CHEST, 30, 8, 0);

  // --- 3. COPPER ORE -> FURNACES -> COPPER PLATES -> RED SCIENCE -> LAB ---
  w.placeEntity(ENT_MINER, 2, 25, DIR_E);
  for (let x = 4; x <= 14; x++) w.placeEntity(ENT_BELT, x, 25, DIR_E);
  w.placeEntity(ENT_FURNACE, 11, 22, 0);
  w.placeEntity(ENT_INSERTER, 11, 24, DIR_N);
  w.placeEntity(ENT_FURNACE, 14, 22, 0);
  w.placeEntity(ENT_INSERTER, 14, 24, DIR_N);
  w.placeEntity(ENT_INSERTER, 11, 21, DIR_N);
  w.placeEntity(ENT_INSERTER, 14, 21, DIR_N);
  for (let x = 11; x <= 24; x++) w.placeEntity(ENT_BELT, x, 20, DIR_E);
  for (let y = 21; y <= 24; y++) w.placeEntity(ENT_BELT, 25, y, DIR_S);

  w.placeEntity(ENT_FAST_INSERTER, 26, 22, DIR_E);
  w.placeEntity(ENT_ASSEMBLER, 27, 21, 0, { recipeId: RECIPE_BY_KEY.red_science.id });

  w.placeEntity(ENT_INSERTER, 30, 22, DIR_E);
  for (let x = 31; x <= 36; x++) w.placeEntity(ENT_BELT, x, 22, DIR_E);
  w.placeEntity(ENT_INSERTER, 33, 21, DIR_N);
  w.placeEntity(ENT_LAB, 32, 18, 0);
  w.placeEntity(ENT_INSERTER, 37, 22, DIR_E);
  w.placeEntity(ENT_CHEST, 38, 22, 0);

  // Stone miner -> direct furnace -> chest
  w.placeEntity(ENT_MINER, 2, 35, DIR_E);
  w.placeEntity(ENT_FURNACE, 4, 35, 0);
  w.placeEntity(ENT_INSERTER, 6, 35, DIR_E);
  w.placeEntity(ENT_CHEST, 7, 35, 0);

  // Place Power Poles AFTER buildings on open tiles (with slight fallback search) so every machine is powered!
  for (let gy = 5; gy <= 37; gy += 6) {
    for (let gx = 5; gx <= 39; gx += 6) {
      let placed = false;
      for (let r = 0; r <= 2 && !placed; r++) {
        for (let dy = -r; dy <= r && !placed; dy++) {
          for (let dx = -r; dx <= r && !placed; dx++) {
            if (w.canPlace(ENT_POLE, gx + dx, gy + dy, 0)) {
              w.placeEntity(ENT_POLE, gx + dx, gy + dy, 0);
              placed = true;
            }
          }
        }
      }
    }
  }

  ensureRebuilt(w);
  return w;
}

// Check 6: 100,000-Tick Per-Tick Conservation Law + Zero Overlap
async function testConservation100k(onProgress) {
  const world = buildVerificationFactory();
  const TOTAL_TICKS = 100000;
  let failedTicks = 0;
  let firstFailTick = -1;
  let maxDelta = 0;
  let totalOverlapViolations = 0;
  let totalBoundsViolations = 0;
  let lastAudit = null;

  for (let t = 1; t <= TOTAL_TICKS; t++) {
    stepTick(world);
    const a = auditConservation(world);
    lastAudit = a;
    if (!a.ok) {
      failedTicks++;
      if (firstFailTick === -1) firstFailTick = t;
      if (a.maxDelta > maxDelta) maxDelta = a.maxDelta;
      totalOverlapViolations += a.overlapViolations;
      totalBoundsViolations += a.boundsViolations;
    }
    if (t % 5000 === 0) {
      if (onProgress) onProgress(`보존 법칙 검증 중... (${(t / 1000).toFixed(0)}k / 100k 틱)`);
      await yieldFrame();
    }
  }

  // Ensure meaningful activity happened across all categories
  const activeEnough =
    lastAudit.totalProduced > 2000 &&
    lastAudit.totalConsumed > 500 &&
    lastAudit.totalBelts > 0 &&
    lastAudit.totalMachines > 0 &&
    lastAudit.totalChests > 0;

  const pass = failedTicks === 0 && totalOverlapViolations === 0 && totalBoundsViolations === 0 && activeEnough;
  return {
    name: '10만 틱 매 틱 보존 법칙 & 비겹침',
    pass,
    measured: `위반 ${failedTicks}회/100,000틱 (겹침 ${totalOverlapViolations}, 생산=${lastAudit.totalProduced}, 소비=${lastAudit.totalConsumed}, 벨트=${lastAudit.totalBelts}, 기계=${lastAudit.totalMachines}, 상자=${lastAudit.totalChests})`,
    expected: '위반 0회/100,000틱 (매 틱 생산=소비+벨트+기계+상자)',
  };
}

// Check 7: Save -> Load -> 10,000-Tick Bit-for-Bit Equivalence
async function testSaveLoad10k(onProgress) {
  const orig = buildVerificationFactory();
  // Warm up 1,500 ticks so all belts, inserters, splitters, machines are mid-cycle
  for (let t = 0; t < 1500; t++) stepTick(orig);

  const savedJson = serializeWorld(orig);
  const loaded = deserializeWorld(savedJson);

  // Immediately verify tick-0 equivalence after load
  const d0Orig = computeStateDigest(orig);
  const d0Load = computeStateDigest(loaded);
  const immediateMatch = d0Orig.raw === d0Load.raw;

  const RUN_TICKS = 10000;
  for (let t = 1; t <= RUN_TICKS; t++) {
    stepTick(orig);
    stepTick(loaded);
    if (t % 2500 === 0) {
      if (onProgress) onProgress(`저장/불러오기 동등성 검증 중... (${t} / ${RUN_TICKS} 틱)`);
      await yieldFrame();
    }
  }

  const d1Orig = computeStateDigest(orig);
  const d1Load = computeStateDigest(loaded);
  const exactMatch = immediateMatch && d1Orig.raw === d1Load.raw;

  // Count first difference if any (for clear debugging)
  let diffDetail = '차이 0건';
  if (!exactMatch) {
    for (let i = 0; i < Math.max(d1Orig.raw.length, d1Load.raw.length); i++) {
      if (d1Orig.raw[i] !== d1Load.raw[i]) {
        diffDetail = `offset ${i}: orig='${d1Orig.raw.slice(i, i + 24)}' vs load='${d1Load.raw.slice(i, i + 24)}'`;
        break;
      }
    }
  }

  return {
    name: '저장 후 불러오기 1만 틱 동등성',
    pass: exactMatch,
    measured: `원본 #${d1Orig.hash} vs 복원 #${d1Load.hash} (${diffDetail}, 총 ${orig.tick}틱)`,
    expected: '10,000틱 후 상태 해시 및 전체 상태 100% 일치',
  };
}

export async function runAllVerificationChecks(onProgress = null) {
  const checks = [];
  const tStart = performance.now();

  if (onProgress) onProgress('직선 벨트 처리량 검증 중...');
  await yieldFrame();
  checks.push(testStraightBelt());

  if (onProgress) onProgress('곡선 벨트 처리량 검증 중...');
  await yieldFrame();
  checks.push(testCurvedBelt());

  if (onProgress) onProgress('합류(사이드로딩) 처리량 검증 중...');
  await yieldFrame();
  checks.push(testSideLoadMerge());

  if (onProgress) onProgress('분배기 처리량 검증 중...');
  await yieldFrame();
  checks.push(testSplitter());

  if (onProgress) onProgress('지하 벨트 처리량 검증 중...');
  await yieldFrame();
  checks.push(testUndergroundBelt());

  checks.push(await testConservation100k(onProgress));
  checks.push(await testSaveLoad10k(onProgress));

  const elapsedMs = Math.round(performance.now() - tStart);
  return {
    done: true,
    allPass: checks.every(c => c.pass),
    elapsedMs,
    checks,
  };
}

// Render verification report overlay on screen & set window.__verify
export async function runVerifyModeUI() {
  window.__verify = { done: false, checks: [] };

  const root = document.createElement('div');
  root.id = 'verify-screen';
  root.innerHTML = `
    <div class="verify-card">
      <div class="verify-header">
        <h1>벨트 위의 공장 — 자동 검증 모드 (<code>?verify=1</code>)</h1>
        <p id="verify-status">검사를 준비하는 중...</p>
      </div>
      <table class="verify-table">
        <thead>
          <tr>
            <th>검증 항목</th>
            <th>결과</th>
            <th>측정값</th>
            <th>기대값</th>
          </tr>
        </thead>
        <tbody id="verify-tbody">
          <tr><td colspan="4" class="verify-loading">시뮬레이션 실행 중...</td></tr>
        </tbody>
      </table>
      <div class="verify-footer">
        <span id="verify-summary"></span>
        <div class="verify-actions">
          <button id="verify-btn-play" class="btn">새 게임 시작</button>
          <button id="verify-btn-demo" class="btn btn-primary">대형 데모 공장 (?demo=1)</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  document.getElementById('verify-btn-play').onclick = () => {
    window.location.search = '';
  };
  document.getElementById('verify-btn-demo').onclick = () => {
    window.location.search = '?demo=1';
  };

  const statusEl = document.getElementById('verify-status');
  const tbody = document.getElementById('verify-tbody');
  const summaryEl = document.getElementById('verify-summary');

  const result = await runAllVerificationChecks((msg) => {
    statusEl.textContent = msg;
  });

  tbody.innerHTML = '';
  for (const c of result.checks) {
    const tr = document.createElement('tr');
    tr.className = c.pass ? 'row-pass' : 'row-fail';
    tr.innerHTML = `
      <td><strong>${c.name}</strong></td>
      <td><span class="badge ${c.pass ? 'badge-pass' : 'badge-fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
      <td><code>${c.measured}</code></td>
      <td><code>${c.expected}</code></td>
    `;
    tbody.appendChild(tr);
  }

  const passCount = result.checks.filter(c => c.pass).length;
  statusEl.textContent = result.allPass
    ? `모든 검증 통과! (${passCount}/${result.checks.length}, 소요 ${(result.elapsedMs / 1000).toFixed(2)}초)`
    : `일부 검증 실패 (${passCount}/${result.checks.length})`;
  summaryEl.textContent = `window.__verify 설정 완료 · 총 ${(result.elapsedMs / 1000).toFixed(2)}초`;

  window.__verify = {
    done: true,
    checks: result.checks.map(({ name, pass, measured, expected }) => ({
      name, pass, measured, expected,
    })),
  };
}
