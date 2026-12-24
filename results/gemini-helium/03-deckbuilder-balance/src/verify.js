// Shared verification suite for both CLI sanity checks and browser ?verify=1.
// Runs 1,000 random battles testing:
//   1. Predicted enemy intent damage === actual incoming damage dealt (hpLoss + blocked)
//   2. Save/resume mid-combat JSON round-trip === uninterrupted combat exact outcome
//   3. Infinite trigger loop card/status combos safely break without hang/crash/NaN
//   4. Data-driven content counts & same-seed determinism

import { SeededRNG } from './rng.js';
import { CARD_DEFS, OBTAINABLE_CARDS } from './data/cards.js';
import { RELIC_DEFS, OBTAINABLE_RELICS } from './data/relics.js';
import { ENEMY_DEFS, ENCOUNTER_POOLS } from './data/enemies.js';
import {
  createRun,
  startCombat,
  playCard,
  endPlayerTurn,
  addCardToDeck,
  addRelic,
  previewEnemyIntent,
  serializeState,
  deserializeState,
  drainCombatEvents,
} from './engine.js';
import { chooseCombatAction } from './bot.js';

function makeRandomCombatState(seed, rng) {
  const state = createRun({ seed, recordEvents: true });
  // Randomize deck with extra cards & upgrades
  const extraCount = rng.int(2, 10);
  for (let i = 0; i < extraCount; i++) {
    const c = rng.pick(OBTAINABLE_CARDS);
    addCardToDeck(state, c.id, rng.chance(0.25));
  }
  // Randomize relics (0 to 5 extra)
  const relPool = rng.shuffle(OBTAINABLE_RELICS.slice());
  const relCount = rng.int(0, 5);
  for (let i = 0; i < relCount; i++) {
    addRelic(state, relPool[i].id);
  }
  // Vary HP slightly
  state.player.maxHp = rng.int(60, 95);
  state.player.hp = rng.int(35, state.player.maxHp);

  const poolKeys = Object.keys(ENCOUNTER_POOLS);
  const enc = rng.pick(ENCOUNTER_POOLS[rng.pick(poolKeys)]);
  startCombat(state, enc, { recordEvents: true, skipRewards: true });
  return state;
}

function stepToEndOfTurnCheckIntent(state, intentMismatchOut, battleIdx) {
  // Record predicted intent right before executing endPlayerTurn.
  // Because endPlayerTurn triggers onActorTurnEnd (e.g. player echo/plated) then each enemy acts:
  // Any enemy that dies BEFORE acting deals 0; any surviving enemy deals exact previewed hits!
  const combat = state.combat;
  const preds = {};
  for (const e of combat.enemies) {
    if (!e.alive) continue;
    preds[e.uid] = previewEnemyIntent(state, e);
  }
  drainCombatEvents(state);

  const ok = endPlayerTurn(state, { recordEvents: true, skipRewards: true });
  if (!ok) return;

  const events = drainCombatEvents(state);
  // Group actual enemy attack damage events fired during each enemyMove step
  let currentEnemyUid = null;
  const actualByEnemy = {};
  for (const ev of events) {
    if (ev.type === 'enemy_action') {
      currentEnemyUid = ev.uid;
      actualByEnemy[currentEnemyUid] = { hits: [], total: 0 };
    } else if (ev.type === 'damage' && ev.target === 'player' && ev.isAttack && currentEnemyUid !== null) {
      actualByEnemy[currentEnemyUid].hits.push(ev.amount);
      actualByEnemy[currentEnemyUid].total += ev.amount;
    } else if (ev.type === 'enemy_death') {
      // Enemy killed mid-action (e.g. by player thorns) may not complete remaining hits
      if (currentEnemyUid === ev.uid) currentEnemyUid = null;
    }
  }

  for (const [uidStr, act] of Object.entries(actualByEnemy)) {
    const pred = preds[uidStr];
    if (!pred) continue;
    const partialDeath = combat.enemies.some((e) => String(e.uid) === uidStr && !e.alive);
    if (partialDeath) {
      // Enemy died mid multi-hit (e.g. Thorns); every hit that landed must match predicted per-hit damage
      for (let i = 0; i < act.hits.length; i++) {
        if (act.hits[i] !== pred.hits[i]?.final) {
          intentMismatchOut.push({
            battle: battleIdx,
            enemy: uidStr,
            pred: pred.hits[i]?.final,
            actual: act.hits[i],
            reason: 'mid-action hit mismatch',
          });
        }
      }
      continue;
    }
    // Check if player revived or died mid-enemy-turn (ending combat early before remaining hits landed)
    if (combat.ended || events.some((ev) => ev.type === 'revive')) {
      for (let i = 0; i < act.hits.length; i++) {
        if (act.hits[i] !== pred.hits[i]?.final) {
          intentMismatchOut.push({
            battle: battleIdx,
            enemy: uidStr,
            pred: pred.hits[i]?.final,
            actual: act.hits[i],
            reason: 'lethal/revive hit mismatch',
          });
        }
      }
      continue;
    }
    if (act.total !== pred.totalDamage) {
      intentMismatchOut.push({
        battle: battleIdx,
        enemy: uidStr,
        pred: pred.totalDamage,
        actual: act.total,
        predHits: pred.hits.map((h) => h.final),
        actualHits: act.hits,
      });
    }
  }
}

function summarizeCombatState(state) {
  return {
    outcome: state.combat?.outcome ?? null,
    ended: !!state.combat?.ended,
    turn: state.combat?.turn ?? 0,
    phase: state.combat?.phase ?? 0,
    energy: state.combat?.energy ?? 0,
    playerHp: state.player.hp,
    playerBlock: state.player.block,
    playerStatuses: state.player.statuses,
    rngState: state.rngState,
    chords: state.combat?.chordsThisCombat ?? 0,
    shatters: state.combat?.shattersThisCombat ?? 0,
    enemies: (state.combat?.enemies || []).map((e) => ({
      uid: e.uid,
      hp: e.hp,
      block: e.block,
      alive: e.alive,
      statuses: e.statuses,
    })),
    hand: (state.combat?.hand || []).map((c) => c.uid),
    draw: (state.combat?.drawPile || []).map((c) => c.uid),
    discard: (state.combat?.discardPile || []).map((c) => c.uid),
  };
}

function runInfiniteLoopTests() {
  const cases = [
    {
      name: '피해→방어 ↔ 방어→피해',
      extraTriggers: [
        {
          id: 'loop_hp_to_blk',
          label: '테스트: 피격방어',
          event: 'onHpLost',
          actor: 'player',
          owner: 'player',
          effects: [{ op: 'block', target: 'player', amount: 3, fromCard: false }],
        },
        {
          id: 'loop_blk_to_hp',
          label: '테스트: 방어자해',
          event: 'onBlockGained',
          actor: 'player',
          owner: 'player',
          effects: [{ op: 'damage', target: 'player', amount: 6, isAttack: false }],
        },
      ],
      trigger: (st) => {
        st.player.hp = 999;
        st.player.maxHp = 999;
        st.player.block = 0;
        const defendCard = st.combat.hand.find((c) => c.defId === 'defend') || st.combat.hand[0];
        if (!defendCard) return;
        st.combat.energy = 10;
        playCard(st, defendCard.uid, null, { recordEvents: true, skipRewards: true });
      },
      setupHand: ['defend'],
    },
    {
      name: '화음→위상이동 ↔ 위상이동→화음',
      extraTriggers: [
        {
          id: 'loop_chord_shift',
          label: '테스트: 화음반동',
          event: 'onChord',
          owner: 'player',
          effects: [{ op: 'shiftPhase', delta: 2 }],
        },
        {
          id: 'loop_phase_chord',
          label: '테스트: 위상역전',
          event: 'onPhaseChanged',
          owner: 'player',
          effects: [{ op: 'shiftPhase', delta: -2 }],
        },
      ],
      trigger: (st) => {
        st.combat.phase = 2;
        const card = st.combat.hand.find((c) => c.defId === 'falling_hum');
        st.combat.energy = 10;
        playCard(st, card.uid, null, { recordEvents: true, skipRewards: true });
      },
      setupHand: ['falling_hum'],
    },
    {
      name: '드로우→버림+드로우 무한 인출',
      extraTriggers: [
        {
          id: 'loop_draw',
          label: '테스트: 무한인출',
          event: 'onCardDrawn',
          owner: 'player',
          effects: [
            { op: 'discardRandom' },
            { op: 'draw', amount: 1 },
          ],
        },
      ],
      trigger: (st) => {
        const card = st.combat.hand.find((c) => c.defId === 'resonant_draw');
        st.combat.energy = 10;
        playCard(st, card.uid, null, { recordEvents: true, skipRewards: true });
      },
      setupHand: ['resonant_draw'],
    },
  ];

  const results = [];
  for (const tc of cases) {
    const st = createRun({ seed: 777, recordEvents: true });
    st.player.hp = 100;
    st.player.maxHp = 100;
    for (const defId of tc.setupHand) addCardToDeck(st, defId, false);
    startCombat(st, ['tuning_golem'], { recordEvents: true, skipRewards: true, extraTriggers: tc.extraTriggers });
    // Guarantee setup cards are in hand
    for (const defId of tc.setupHand) {
      if (!st.combat.hand.some((c) => c.defId === defId)) {
        const idx = st.combat.drawPile.findIndex((c) => c.defId === defId);
        if (idx >= 0) st.combat.hand.push(st.combat.drawPile.splice(idx, 1)[0]);
      }
    }
    let threw = false;
    try {
      tc.trigger(st);
    } catch (e) {
      threw = true;
    }
    const validNums =
      Number.isFinite(st.player.hp) &&
      Number.isFinite(st.player.block) &&
      st.combat.enemies.every((e) => Number.isFinite(e.hp) && Number.isFinite(e.block));
    const broke = st.combat.loopBreaks >= 1;
    results.push({ name: tc.name, pass: !threw && validNums && broke, breaks: st.combat.loopBreaks, validNums, threw });
  }
  return results;
}

export async function runVerificationSuite({
  battles = 1000,
  seed = 2026,
  onProgress = null,
  chunkSize = 50,
} = {}) {
  const rng = new SeededRNG(seed);
  const intentMismatches = [];
  let totalIntentChecks = 0;
  let resumeMismatches = 0;
  let nanFailures = 0;

  for (let i = 0; i < battles; i++) {
    const battleSeed = rng.int(1, 1_000_000_000);
    const bRng = new SeededRNG(battleSeed);
    const stateA = makeRandomCombatState(battleSeed, bRng);
    const botRngA = new SeededRNG((battleSeed ^ 0xabcdef) >>> 0);

    let stateB = null;
    let botRngB = null;
    const splitTurn = rng.int(1, 3);
    let turnsRun = 0;

    while (!stateA.combat.ended && turnsRun < 40) {
      // Capture mid-combat save snapshot right after playing 1-2 cards on splitTurn
      let actionsThisTurn = 0;
      const maxActions = 25;
      while (!stateA.combat.ended && stateA.combat.isPlayerTurn && actionsThisTurn < maxActions) {
        if (!stateB && stateA.combat.turn === splitTurn && actionsThisTurn === 1) {
          const json = serializeState(stateA);
          stateB = deserializeState(json);
          botRngB = SeededRNG.fromState(botRngA.getState());
          // Also verify localStorage round-trip on first 5 battles when available
          if (i < 5 && typeof localStorage !== 'undefined') {
            try {
              localStorage.setItem('__rs_verify_tmp', json);
              const readBack = localStorage.getItem('__rs_verify_tmp');
              localStorage.removeItem('__rs_verify_tmp');
              if (readBack !== json) resumeMismatches++;
            } catch {
              // ignore restricted storage
            }
          }
        }
        const act = chooseCombatAction(stateA, 'smart', botRngA);
        if (act.kind === 'play') {
          playCard(stateA, act.cardUid, act.targetUid, { recordEvents: true, skipRewards: true });
        } else {
          break;
        }
        actionsThisTurn++;
      }

      if (!stateA.combat.ended && stateA.combat.isPlayerTurn) {
        totalIntentChecks += stateA.combat.enemies.filter((e) => e.alive).length;
        stepToEndOfTurnCheckIntent(stateA, intentMismatches, i);
      }
      turnsRun++;
    }

    // If combat ended before splitTurn, snapshot on turn 1 end (still verify determinism)
    if (!stateB) {
      const json = serializeState(stateA);
      stateB = deserializeState(json);
      if (JSON.stringify(summarizeCombatState(stateA)) !== JSON.stringify(summarizeCombatState(stateB))) {
        resumeMismatches++;
      }
    } else {
      // Finish resumed battle B with identical bot decisions
      let bTurns = 0;
      while (!stateB.combat.ended && bTurns < 40) {
        let bActions = 0;
        while (!stateB.combat.ended && stateB.combat.isPlayerTurn && bActions < 25) {
          const act = chooseCombatAction(stateB, 'smart', botRngB);
          if (act.kind === 'play') {
            playCard(stateB, act.cardUid, act.targetUid, { recordEvents: true, skipRewards: true });
          } else {
            break;
          }
          bActions++;
        }
        if (!stateB.combat.ended && stateB.combat.isPlayerTurn) {
          endPlayerTurn(stateB, { recordEvents: true, skipRewards: true });
        }
        bTurns++;
      }
      const sumA = JSON.stringify(summarizeCombatState(stateA));
      const sumB = JSON.stringify(summarizeCombatState(stateB));
      if (sumA !== sumB) resumeMismatches++;
    }

    if (
      !Number.isFinite(stateA.player.hp) ||
      !Number.isFinite(stateA.player.block) ||
      !Number.isFinite(stateA.combat.phase) ||
      stateA.combat.enemies.some((e) => !Number.isFinite(e.hp) || !Number.isFinite(e.block))
    ) {
      nanFailures++;
    }

    if (onProgress && (i + 1) % chunkSize === 0) {
      onProgress(i + 1, battles);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  // Loop breaker tests
  const loopResults = runInfiniteLoopTests();
  const loopPassCount = loopResults.filter((r) => r.pass).length;

  // Same-seed determinism check (20 seeds)
  let seedMismatches = 0;
  for (let s = 1; s <= 20; s++) {
    const r1 = makeRandomCombatState(s * 1337, new SeededRNG(s * 1337));
    const r2 = makeRandomCombatState(s * 1337, new SeededRNG(s * 1337));
    if (JSON.stringify(summarizeCombatState(r1)) !== JSON.stringify(summarizeCombatState(r2))) {
      seedMismatches++;
    }
  }

  // Content counts check
  const normalCount = ENEMY_DEFS.filter((e) => e.tier === 'normal').length;
  const eliteCount = ENEMY_DEFS.filter((e) => e.tier === 'elite').length;
  const bossCount = ENEMY_DEFS.filter((e) => e.tier === 'boss').length;
  const countsOk =
    CARD_DEFS.length >= 60 &&
    RELIC_DEFS.length >= 25 &&
    normalCount >= 12 &&
    eliteCount >= 3 &&
    bossCount >= 2;

  const checks = [
    {
      name: `적 예고 피해 = 실제 피해 (${battles}판, ${totalIntentChecks}회 행동)`,
      pass: intentMismatches.length === 0,
      measured: `불일치 ${intentMismatches.length}건`,
      expected: '불일치 0건',
      detail: intentMismatches.slice(0, 3),
    },
    {
      name: `전투 중 저장 후 이어하기 결과 동일 (${battles}판)`,
      pass: resumeMismatches === 0,
      measured: `불일치 ${resumeMismatches}건`,
      expected: '불일치 0건',
    },
    {
      name: '무한 루프 카드·트리거 조합 안전 차단',
      pass: loopPassCount === loopResults.length,
      measured: `${loopPassCount}/${loopResults.length} 통과 (${loopResults.map((r) => `${r.name}:${r.breaks}회차단`).join(', ')})`,
      expected: `${loopResults.length}/${loopResults.length} 통과`,
    },
    {
      name: '동일 시드 결정론 검증 (20개 시드)',
      pass: seedMismatches === 0,
      measured: `불일치 ${seedMismatches}건`,
      expected: '불일치 0건',
    },
    {
      name: '수치 무결성 (NaN/Infinity 없음)',
      pass: nanFailures === 0,
      measured: `오류 ${nanFailures}건`,
      expected: '오류 0건',
    },
    {
      name: '콘텐츠 수량 충족 (카드/유물/적/엘리트/보스)',
      pass: countsOk,
      measured: `카드 ${CARD_DEFS.length} / 유물 ${RELIC_DEFS.length} / 일반 ${normalCount} / 정예 ${eliteCount} / 보스 ${bossCount}`,
      expected: '카드 ≥60 / 유물 ≥25 / 일반 ≥12 / 정예 ≥3 / 보스 ≥2',
    },
  ];

  return {
    done: true,
    allPass: checks.every((c) => c.pass),
    checks,
  };
}
