// Verification Suite (?verify=1 & CLI tests).
// ZERO hardcoded card, relic, enemy, or power IDs appear in this file.

import { createRng, nextInt, pickOne } from './rng.js';
import {
  createCombat,
  playCard,
  endPlayerTurn,
  canPlayCard,
  getLivingEnemies,
  serializeCombat,
  deserializeCombat,
} from './combat.js';
import { createCascadeContext, enqueueEvent, drainCascade } from './cascade.js';
import { executeEffect } from './combat.js';

function buildRandomCombat(seed, registry, opts = {}) {
  const rng = createRng(seed);
  const deck = [];
  for (let i = 0; i < registry.starterDeck.length; i++) {
    deck.push({ cardId: registry.starterDeck[i], upgraded: nextInt(rng, 0, 99) < 25 });
  }
  const extraCount = nextInt(rng, 5, 14);
  for (let i = 0; i < extraCount; i++) {
    const c = pickOne(rng, registry.collectibleCards);
    deck.push({ cardId: c.id, upgraded: nextInt(rng, 0, 99) < 25 });
  }

  const relics = registry.starterRelics.slice();
  const relicCount = nextInt(rng, 1, 5);
  const nonStarterRelics = registry.relicList.filter((r) => r.rarity !== 'starter');
  for (let i = 0; i < relicCount; i++) {
    const r = pickOne(rng, nonStarterRelics);
    if (r && !relics.includes(r.id)) relics.push(r.id);
  }

  // Pick from all encounters (normal, elite, boss)
  const allEncounters = [
    ...(registry.encounters.act1Easy || []),
    ...(registry.encounters.act1 || []),
    ...(registry.encounters.act2 || []),
    ...(registry.encounters.elite || []),
    ...(registry.encounters.boss1 || []),
    ...(registry.encounters.boss2 || []),
  ];
  const enc = pickOne(rng, allEncounters);

  return createCombat({
    rng,
    registry,
    playerHp: nextInt(rng, 50, 90),
    playerMaxHp: 90,
    deck,
    relics,
    enemyIds: enc.enemies,
    actScale: nextInt(rng, 0, 1),
    headless: true,
    trackIntentAudit: !!opts.trackIntentAudit,
  });
}

function stepRandomCombatAction(combat, actionRng, registry) {
  const playable = [];
  for (let i = 0; i < combat.hand.length; i++) {
    if (canPlayCard(combat, combat.hand[i], registry)) playable.push(i);
  }
  if (playable.length > 0 && nextInt(actionRng, 0, 99) < 88) {
    const idx = pickOne(actionRng, playable);
    const alive = getLivingEnemies(combat);
    const target = alive.length > 0 ? pickOne(actionRng, alive) : null;
    playCard(combat, idx, target ? target.uid : null, registry);
  } else {
    endPlayerTurn(combat, registry);
  }
}

/**
 * Check 1: Run 1,000 random combats and verify enemy previewed intent damage ALWAYS equals actual incoming damage.
 */
export async function runIntentAccuracyCheck(registry, combatCount = 1000, onProgress = null) {
  let totalChecks = 0;
  let totalMismatches = 0;
  let completedCombats = 0;
  const batchSize = 50;

  for (let start = 0; start < combatCount; start += batchSize) {
    const end = Math.min(combatCount, start + batchSize);
    for (let i = start; i < end; i++) {
      const combat = buildRandomCombat(10000 + i, registry, { trackIntentAudit: true });
      const actionRng = createRng(90000 + i);
      let steps = 0;
      while (!combat.result && combat.turn <= 25 && steps < 250) {
        stepRandomCombatAction(combat, actionRng, registry);
        steps++;
      }
      totalChecks += combat.intentAudit.checks;
      totalMismatches += combat.intentAudit.mismatches;
      completedCombats++;
    }
    if (onProgress) {
      onProgress(completedCombats / combatCount);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return {
    name: '적 예고 피해 = 실제 피해 (무작위 전투 1,000판)',
    pass: totalChecks > 0 && totalMismatches === 0,
    measured: `불일치 ${totalMismatches}건 / 공격 판정 ${totalChecks.toLocaleString()}회 (${completedCombats}판)`,
    expected: '불일치 0건',
  };
}

/**
 * Check 2: Save mid-combat (JSON serialize + deserialize) and verify identical outcome & final state vs uninterrupted combat.
 */
export async function runSaveResumeCheck(registry, sampleCount = 100, onProgress = null) {
  let matched = 0;
  let diverged = 0;

  for (let i = 0; i < sampleCount; i++) {
    const seed = 50000 + i;
    const baseCombat = buildRandomCombat(seed, registry);
    const actionRngA = createRng(70000 + i);
    const saveAfterSteps = nextInt(createRng(80000 + i), 3, 14);

    let step = 0;
    while (!baseCombat.result && step < saveAfterSteps && baseCombat.turn <= 20) {
      stepRandomCombatAction(baseCombat, actionRngA, registry);
      step++;
    }

    // Snapshot JSON right in the middle of combat!
    const serialized = JSON.stringify(serializeCombat(baseCombat));
    const resumedCombat = deserializeCombat(JSON.parse(serialized));
    const actionRngB = { state: actionRngA.state };

    // Finish both combats with identical action sequences
    let safety = 0;
    while (!baseCombat.result && baseCombat.turn <= 25 && safety < 250) {
      stepRandomCombatAction(baseCombat, actionRngA, registry);
      safety++;
    }
    safety = 0;
    while (!resumedCombat.result && resumedCombat.turn <= 25 && safety < 250) {
      stepRandomCombatAction(resumedCombat, actionRngB, registry);
      safety++;
    }

    const eq = JSON.stringify(baseCombat) === JSON.stringify(resumedCombat);
    if (eq) matched++;
    else diverged++;

    if (onProgress && i % 20 === 0) {
      onProgress((i + 1) / sampleCount);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return {
    name: '전투 중 저장/이어하기 상태 동일성',
    pass: diverged === 0 && matched === sampleCount,
    measured: `${matched}/${sampleCount}판 상태 완전 일치 (불일치 ${diverged}건)`,
    expected: `${sampleCount}/${sampleCount}판 완전 일치`,
  };
}

/**
 * Check 3: Verify infinite loop card/trigger combinations are safely detected and broken.
 * Tests:
 *   (a) Pure non-terminating trigger cycle (block_gained -> direct self damage -> damage_taken -> block)
 *   (b) Data-driven power/trigger cycle discovered dynamically from registry powers
 */
export async function runInfiniteLoopCheck(registry) {
  const t0 = performance.now();
  let scenariosPassed = 0;
  const totalScenarios = 2;
  let maxEventsSeen = 0;

  // Scenario A: Pure HP-neutral infinite feedback loop (would hang forever without loop guard)
  {
    const rng = createRng(777);
    const enc = registry.encounters.act1[0];
    const combat = createCombat({
      rng,
      registry,
      playerHp: 80,
      playerMaxHp: 80,
      deck: registry.starterDeck.map((cardId) => ({ cardId, upgraded: false })),
      relics: [],
      enemyIds: enc.enemies,
      headless: false,
    });

    // Attach two mutually recursive triggers:
    // Trigger 1: on block_gained -> deal 2 direct damage to self (absorbed by block -> HP neutral!)
    // Trigger 2: on damage_taken (incoming > 0) -> gain 4 block
    combat.customTriggers.push(
      {
        uid: 'loop_a',
        on: 'block_gained',
        owner: 'player',
        sourceName: '순환 회로 A (방어→자가피해)',
        filter: { ownerIsTarget: true, minAmount: 1 },
        effects: [{ op: 'damage', amount: 2, target: 'self', kind: 'direct' }],
      },
      {
        uid: 'loop_b',
        on: 'damage_taken',
        owner: 'player',
        sourceName: '순환 회로 B (피해→방어)',
        filter: { ownerIsTarget: true, incomingPositive: true },
        effects: [{ op: 'block', amount: 4, target: 'self' }],
      }
    );

    const ctx = createCascadeContext();
    executeEffect(combat, registry, ctx, { op: 'block', amount: 5, target: 'self' }, {
      actor: combat.player,
      sourceName: '무한 루프 검증',
    });
    drainCascade(combat, registry, ctx, executeEffect);
    maxEventsSeen = Math.max(maxEventsSeen, ctx.processedCount);

    if (ctx.loopDetected && combat.loopReports.length >= 1 && combat.player.hp > 0 && !combat.result) {
      scenariosPassed++;
    }
  }

  // Scenario B: Real in-game reactive powers (discovered dynamically by trigger metadata, zero hardcoded IDs!)
  {
    const rng = createRng(888);
    const enc = registry.encounters.boss1[0];
    const combat = createCombat({
      rng,
      registry,
      playerHp: 80,
      playerMaxHp: 80,
      deck: registry.starterDeck.map((cardId) => ({ cardId, upgraded: false })),
      relics: [],
      enemyIds: enc.enemies,
      headless: false,
    });

    // Dynamically locate data-defined powers that listen to damage_taken -> block and block_gained -> damage
    const powerIds = Object.keys(registry.powers);
    const dmgToBlockPower = powerIds.find((id) =>
      (registry.powers[id].triggers || []).some(
        (t) => t.on === 'damage_taken' && (t.effects || []).some((e) => e.op === 'block')
      )
    );
    const blockToDmgPower = powerIds.find((id) =>
      (registry.powers[id].triggers || []).some(
        (t) => t.on === 'block_gained' && (t.effects || []).some((e) => e.op === 'damage')
      )
    );

    if (dmgToBlockPower && blockToDmgPower) {
      combat.player.statuses[dmgToBlockPower] = 4;
      combat.player.statusOrder.push(dmgToBlockPower);
      combat.player.statuses[blockToDmgPower] = 2;
      combat.player.statusOrder.push(blockToDmgPower);
      // Give front enemy a reflective trigger on any damage_taken (even direct) to close the 3-node loop:
      // Player damage_taken -> Reactive Block -> Shockwave Damage -> Enemy Reflect -> Player damage_taken!
      combat.customTriggers.push({
        uid: 'enemy_reflect',
        on: 'damage_taken',
        owner: 'player',
        sourceName: '적 가시 반사',
        filter: { targetIsEnemy: true, incomingPositive: true },
        effects: [{ op: 'damage', amount: 2, target: 'player', kind: 'direct' }],
      });

      const ctx = createCascadeContext();
      executeEffect(combat, registry, ctx, { op: 'damage', amount: 2, target: 'self', kind: 'direct' }, {
        actor: combat.player,
        sourceName: '실전 카드 연쇄 검증',
      });
      drainCascade(combat, registry, ctx, executeEffect);
      maxEventsSeen = Math.max(maxEventsSeen, ctx.processedCount);

      if (ctx.loopDetected && combat.loopReports.length >= 1 && combat.player.hp > 0) {
        scenariosPassed++;
      }
    }
  }

  const elapsedMs = Math.max(0.1, performance.now() - t0).toFixed(1);

  return {
    name: '무한 루프 조합 안전 감지 및 차단',
    pass: scenariosPassed === totalScenarios,
    measured: `${scenariosPassed}/${totalScenarios} 시나리오 안전 차단 (최대 ${maxEventsSeen} 이벤트, ${elapsedMs}ms)`,
    expected: `${totalScenarios}/${totalScenarios} 시나리오 무한 루프 차단 및 정상 상태 유지`,
  };
}

/**
 * Check 4: Content catalog completeness & seed determinism check.
 */
export function runCatalogAndSeedCheck(registry) {
  const cardCount = registry.cardList.length;
  const relicCount = registry.relicList.length;
  const normals = registry.enemyList.filter((e) => e.tier === 'normal').length;
  const elites = registry.enemyList.filter((e) => e.tier === 'elite').length;
  const bosses = registry.enemyList.filter((e) => e.tier === 'boss').length;

  // Verify two runs with identical seed produce identical initial combat snapshots
  const c1 = buildRandomCombat(4242, registry);
  const c2 = buildRandomCombat(4242, registry);
  const seedIdentical = JSON.stringify(c1) === JSON.stringify(c2);

  const pass =
    cardCount === 60 &&
    relicCount === 25 &&
    normals === 12 &&
    elites === 3 &&
    bosses === 2 &&
    seedIdentical;

  return {
    name: '콘텐츠 규모 및 동일 시드 재현성',
    pass,
    measured: `카드 ${cardCount}장, 유물 ${relicCount}개, 적 ${normals}/${elites}/${bosses}, 시드 일치=${seedIdentical}`,
    expected: '카드 60장, 유물 25개, 일반12/엘리트3/보스2, 시드 일치=true',
  };
}

export async function runAllVerifications(registry, onProgress = null) {
  const checks = [];

  if (onProgress) onProgress('적 예고 피해 1,000판 검증 중...', 0.05);
  checks.push(
    await runIntentAccuracyCheck(registry, 1000, (p) => {
      if (onProgress) onProgress(`적 예고 피해 검증 중... (${Math.round(p * 1000)}/1000판)`, 0.05 + p * 0.65);
    })
  );

  if (onProgress) onProgress('전투 중 저장/이어하기 검증 중...', 0.72);
  checks.push(
    await runSaveResumeCheck(registry, 100, (p) => {
      if (onProgress) onProgress(`저장/이어하기 검증 중... (${Math.round(p * 100)}/100판)`, 0.72 + p * 0.2);
    })
  );

  if (onProgress) onProgress('무한 루프 차단 검증 중...', 0.94);
  checks.push(await runInfiniteLoopCheck(registry));

  checks.push(runCatalogAndSeedCheck(registry));

  if (onProgress) onProgress('검증 완료!', 1);

  return {
    done: true,
    checks,
  };
}
