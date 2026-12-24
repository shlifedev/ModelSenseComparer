// Smart Tactical Lookahead Bot (수를 읽는 봇).
// - Combat: Bounded beam lookahead over card play sequences in hand, explicitly reading
//   4-Beat Crescendo timing, Beat Hazards, Vulnerable/Weak sequencing, lethal kills,
//   exact Block thresholds, and Power setup timing.
// - Macro: Synergy & curve-aware card drafting, HP-aware pathing, smart Shop/Rest/Event choices.
// Used identically by `sim.mjs` and `?demo=1`.

import {
  CRESCENDO_BEAT,
  CRESCENDO_MULTIPLIER,
  getCardSpec,
  getCardCostInfo,
  computeEnemyIntentPreview,
  matchesCondition,
} from '../engine/effects.js';
import { wrapBeat, canPlayCard, getLivingEnemies } from '../engine/combat.js';
import { getAccessibleNodes, handleCombatAction } from '../engine/run.js';
import { applyBotAction } from './randomBot.js';

// ======================== COMBAT LOOKAHEAD ========================

function createFastState(combat, registry) {
  const enemies = [];
  for (let i = 0; i < combat.enemies.length; i++) {
    const e = combat.enemies[i];
    if (e.hp <= 0) continue;
    const prev = computeEnemyIntentPreview(combat, e, registry, true);
    enemies.push({
      uid: e.uid,
      hp: e.hp,
      maxHp: e.maxHp,
      block: e.block || 0,
      str: (e.statuses && e.statuses.strength) || 0,
      weak: (e.statuses && e.statuses.weak) || 0,
      vuln: (e.statuses && e.statuses.vulnerable) || 0,
      poison: (e.statuses && e.statuses.poison) || 0,
      thorns: (e.statuses && e.statuses.thorns) || 0,
      baseDmg: prev && prev.hits > 0 ? (e.intent.effects.find((ef) => ef.op === 'damage')?.amount || 0) : 0,
      hits: prev ? prev.hits : 0,
      previewDmg: prev ? prev.totalDamage : 0,
    });
  }

  return {
    energy: combat.energy,
    beat: combat.beat,
    hp: combat.player.hp,
    maxHp: combat.player.maxHp,
    block: combat.player.block || 0,
    str: (combat.player.statuses && combat.player.statuses.strength) || 0,
    dex: (combat.player.statuses && combat.player.statuses.dexterity) || 0,
    res: (combat.player.statuses && combat.player.statuses.resonance) || 0,
    weak: (combat.player.statuses && combat.player.statuses.weak) || 0,
    vuln: (combat.player.statuses && combat.player.statuses.vulnerable) || 0,
    frail: (combat.player.statuses && combat.player.statuses.frail) || 0,
    retainBlock: !!(combat.player.statuses && combat.player.statuses.retain_block),
    steadyArmor: (combat.player.statuses && combat.player.statuses.steady_armor) || 0,
    shockwave: (combat.player.statuses && combat.player.statuses.shockwave_shell) || 0,
    reactive: (combat.player.statuses && combat.player.statuses.reactive_plating) || 0,
    tempoBarrier: (combat.player.statuses && combat.player.statuses.tempo_barrier) || 0,
    crescEngine: (combat.player.statuses && combat.player.statuses.crescendo_engine) || 0,
    thorns: (combat.player.statuses && combat.player.statuses.thorns) || 0,
    crescendos: combat.stats.crescendos || 0,
    cardsPlayedTurn: combat.turnStats.cardsPlayed || 0,
    hazards: { ...combat.beatHazards },
    enemies,
    powerValue: 0,
    drawValue: 0,
    exhaustPenalty: 0,
    burnPenalty: 0,
    healGain: 0,
  };
}

function cloneFast(s) {
  const enemies = new Array(s.enemies.length);
  for (let i = 0; i < s.enemies.length; i++) {
    enemies[i] = { ...s.enemies[i] };
  }
  return {
    ...s,
    hazards: { ...s.hazards },
    enemies,
  };
}

function computeFastIncoming(s) {
  let total = 0;
  let totalHits = 0;
  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.hp <= 0 || e.hits <= 0) continue;
    let dmg = e.baseDmg + e.str;
    if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (s.vuln > 0) dmg = Math.floor(dmg * 1.5);
    if (dmg < 0) dmg = 0;
    total += dmg * e.hits;
    totalHits += e.hits;
  }
  return { total, totalHits };
}

function calcFastPlayerDmg(s, base, scaleBy, target, isAttack, allowCrescendo) {
  let val = base;
  if (scaleBy) {
    if (scaleBy.stat === 'block') val += s.block * (scaleBy.mult ?? 1);
    else if (scaleBy.stat === 'beat') val += s.beat * (scaleBy.mult ?? 1);
    else if (scaleBy.stat === 'crescendo_count') val += s.crescendos * (scaleBy.mult ?? 1);
  }
  if (isAttack) val += s.str;
  if (allowCrescendo && s.beat === CRESCENDO_BEAT) {
    val = Math.floor(val * CRESCENDO_MULTIPLIER) + s.res;
  }
  if (isAttack && s.weak > 0) val = Math.floor(val * 0.75);
  if (isAttack && target && target.vuln > 0) val = Math.floor(val * 1.5);
  return Math.max(0, val);
}

function calcFastPlayerBlock(s, base, allowCrescendo) {
  let val = base + s.dex;
  if (allowCrescendo && s.beat === CRESCENDO_BEAT) {
    val = Math.floor(val * CRESCENDO_MULTIPLIER) + s.res;
  }
  if (s.frail > 0) val = Math.floor(val * 0.75);
  return Math.max(0, val);
}

function applyFastCard(s, cardInfo, targetIdx) {
  const ns = cloneFast(s);
  const spec = cardInfo.spec;
  ns.energy -= cardInfo.cost;

  const isCresc = ns.beat === CRESCENDO_BEAT;
  const hazard = ns.hazards[ns.beat];
  if (hazard) {
    const blocked = Math.min(ns.block, hazard.damage);
    ns.block -= blocked;
    ns.hp -= hazard.damage - blocked;
  }

  const totalEnemyHpBefore = ns.enemies.reduce((acc, e) => acc + Math.max(0, e.hp), 0);
  const fightLengthFactor = Math.min(2.2, Math.max(0.5, totalEnemyHpBefore / 45));

  const effects = spec.effects || [];
  for (let i = 0; i < effects.length; i++) {
    const eff = effects[i];
    if (eff.when) {
      if (eff.when.crescendo && !isCresc) continue;
      if (eff.when.beat !== undefined && ns.beat !== eff.when.beat) continue;
      if (eff.when.beatIn && !eff.when.beatIn.includes(ns.beat)) continue;
    }

    if (eff.op === 'damage') {
      const isAtk = eff.kind !== 'direct';
      let times = eff.times || 1;
      if (eff.timesScale && eff.timesScale.stat === 'cards_played_turn') {
        times = Math.min(eff.timesMax || 5, (eff.timesBase || 1) + ns.cardsPlayedTurn);
      }
      const targets =
        eff.target === 'all_enemies'
          ? ns.enemies.filter((e) => e.hp > 0)
          : targetIdx >= 0 && ns.enemies[targetIdx] && ns.enemies[targetIdx].hp > 0
          ? [ns.enemies[targetIdx]]
          : ns.enemies.filter((e) => e.hp > 0).slice(0, 1);

      for (let t = 0; t < targets.length; t++) {
        const e = targets[t];
        for (let h = 0; h < times; h++) {
          if (e.hp <= 0) break;
          const dmg = calcFastPlayerDmg(ns, eff.amount || 0, eff.scaleBy, e, isAtk, !eff.noCrescendo);
          const blk = Math.min(e.block, dmg);
          e.block -= blk;
          const hpLoss = dmg - blk;
          e.hp = Math.max(0, e.hp - hpLoss);
          if (eff.lifestealCap && hpLoss > 0) {
            const heal = Math.min(eff.lifestealCap, hpLoss, ns.maxHp - ns.hp);
            ns.hp += heal;
            ns.healGain += heal;
          }
          // Account for enemy thorns!
          if (isAtk && e.thorns > 0) {
            const tb = Math.min(ns.block, e.thorns);
            ns.block -= tb;
            ns.hp -= e.thorns - tb;
          }
        }
      }
    } else if (eff.op === 'block') {
      const b = calcFastPlayerBlock(ns, eff.amount || 0, !eff.noCrescendo);
      ns.block += b;
      if (b > 0 && ns.shockwave > 0) {
        const front = ns.enemies.find((e) => e.hp > 0);
        if (front) {
          const blk = Math.min(front.block, ns.shockwave);
          front.block -= blk;
          front.hp = Math.max(0, front.hp - (ns.shockwave - blk));
        }
      }
    } else if (eff.op === 'double_block') {
      if (ns.block > 0) ns.block *= 2;
    } else if (eff.op === 'energy') {
      ns.energy += eff.amount || 1;
    } else if (eff.op === 'draw') {
      ns.drawValue += (eff.amount || 1) * (ns.energy > 0 ? 5.5 : 2.0);
    } else if (eff.op === 'clear_beat_hazards') {
      ns.hazards = {};
    } else if (eff.op === 'shift_beat') {
      ns.beat = eff.set !== undefined ? wrapBeat(eff.set) : wrapBeat(ns.beat + (eff.delta || 0));
    } else if (eff.op === 'status') {
      if (eff.target === 'self') {
        const amt = eff.amount || 1;
        if (eff.status === 'strength') {
          ns.str += amt;
          ns.powerValue += amt * 7.5 * fightLengthFactor;
        } else if (eff.status === 'dexterity') {
          ns.dex += amt;
          ns.powerValue += amt * 7.5 * fightLengthFactor;
        } else if (eff.status === 'resonance') {
          ns.res += amt;
          ns.powerValue += amt * 4.5 * fightLengthFactor;
        } else if (eff.status === 'steady_armor') {
          ns.steadyArmor += amt;
          ns.powerValue += amt * 4.5 * fightLengthFactor;
        } else if (eff.status === 'thorns') {
          ns.thorns += amt;
          ns.powerValue += amt * 4.2 * fightLengthFactor;
        } else if (eff.status === 'reactive_plating') {
          ns.reactive += amt;
          ns.powerValue += amt * 4.8 * fightLengthFactor;
        } else if (eff.status === 'shockwave_shell') {
          ns.shockwave += amt;
          ns.powerValue += amt * 5.2 * fightLengthFactor;
        } else if (eff.status === 'tempo_barrier') {
          ns.tempoBarrier += amt;
          ns.powerValue += amt * 3.8 * fightLengthFactor;
        } else if (eff.status === 'crescendo_engine') {
          ns.crescEngine += amt;
          ns.powerValue += amt * 3.5 * fightLengthFactor;
        } else if (eff.status === 'retain_block') {
          ns.retainBlock = true;
          ns.powerValue += 14 * fightLengthFactor;
        } else if (eff.status === 'alchemical_core') {
          ns.powerValue += 11 * fightLengthFactor;
        }
      } else {
        const targets =
          eff.target === 'all_enemies'
            ? ns.enemies.filter((e) => e.hp > 0)
            : targetIdx >= 0 && ns.enemies[targetIdx] && ns.enemies[targetIdx].hp > 0
            ? [ns.enemies[targetIdx]]
            : ns.enemies.filter((e) => e.hp > 0).slice(0, 1);
        for (let t = 0; t < targets.length; t++) {
          const e = targets[t];
          if (eff.status === 'vulnerable') e.vuln += eff.amount || 1;
          else if (eff.status === 'weak') e.weak += eff.amount || 1;
          else if (eff.status === 'poison') e.poison += eff.amount || 1;
        }
      }
    } else if (eff.op === 'double_status' && eff.status === 'poison') {
      const e = targetIdx >= 0 ? ns.enemies[targetIdx] : ns.enemies.find((x) => x.hp > 0);
      if (e && e.hp > 0) e.poison *= 2;
    } else if (eff.op === 'trigger_status_damage' && eff.status === 'poison') {
      const targets =
        eff.target === 'all_enemies'
          ? ns.enemies.filter((e) => e.hp > 0)
          : targetIdx >= 0 && ns.enemies[targetIdx]
          ? [ns.enemies[targetIdx]]
          : [];
      for (let t = 0; t < targets.length; t++) {
        targets[t].hp = Math.max(0, targets[t].hp - targets[t].poison);
      }
    } else if (eff.op === 'exhaust_hand') {
      ns.exhaustPenalty += 2.5;
    } else if (eff.op === 'add_card') {
      ns.burnPenalty += 3.0;
    } else if (eff.op === 'reduce_hand_cost') {
      ns.drawValue += 5.0;
    }
  }

  ns.cardsPlayedTurn++;
  if (isCresc) {
    ns.crescendos++;
    if (ns.tempoBarrier > 0) ns.block += ns.tempoBarrier;
    if (ns.crescEngine > 0) {
      for (let i = 0; i < ns.enemies.length; i++) {
        const e = ns.enemies[i];
        if (e.hp <= 0) continue;
        const blk = Math.min(e.block, ns.crescEngine);
        e.block -= blk;
        e.hp = Math.max(0, e.hp - (ns.crescEngine - blk));
      }
    }
  }

  const step = spec.beatStep !== undefined ? spec.beatStep : 1;
  if (step !== 0) ns.beat = wrapBeat(ns.beat + step);

  return ns;
}

function evaluateFastState(s, startState) {
  let aliveCount = 0;
  let totalEnemyHp = 0;
  let totalPoisonValue = 0;
  let totalDebuffValue = 0;

  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.hp > 0) {
      // Account for end-of-turn poison tick!
      const postPoisonHp = Math.max(0, e.hp - e.poison);
      if (postPoisonHp > 0) {
        aliveCount++;
        totalEnemyHp += postPoisonHp;
        // Future poison value over next ~3 turns
        const remainingP = Math.max(0, e.poison - 1);
        totalPoisonValue += Math.min(postPoisonHp, remainingP * 2.2);
        totalDebuffValue += Math.min(3, e.vuln) * 2.6 + Math.min(3, e.weak) * 2.0;
      }
    }
  }

  // Immediate victory is king — still prefer higher remaining HP!
  if (aliveCount === 0) {
    return 10000 + s.hp * 20;
  }

  const startHp = startState.enemies.reduce((a, e) => a + e.hp, 0);
  const startAlive = startState.enemies.length;
  const dmgDone = startHp - totalEnemyHp;
  const kills = startAlive - aliveCount;

  // Estimate end-of-turn incoming damage vs player effective block
  const { total: incoming, totalHits } = computeFastIncoming(s);
  const reactiveEst = totalHits > 0 && s.reactive > 0 ? Math.min(incoming, totalHits * s.reactive) : 0;
  const effBlock = s.block + s.steadyArmor + reactiveEst;
  const expectedHpLoss = Math.max(0, incoming - effBlock);
  const projectedHp = s.hp - expectedHpLoss;

  // Heavy penalty for dying or taking severe HP damage
  const hpWeight = s.hp < s.maxHp * 0.45 ? 5.2 : 3.4;
  let score = 0;
  if (projectedHp <= 0) {
    score -= 6000 + Math.abs(projectedHp) * 40;
  } else {
    score -= expectedHpLoss * hpWeight;
    score += (s.hp - startState.hp) * hpWeight;
  }

  // Offense & kills
  score += dmgDone * 2.15;
  score += kills * 24;
  score += totalPoisonValue * 1.45;
  score += totalDebuffValue;

  // Scaling powers & card draw
  score += s.powerValue;
  score += s.drawValue;
  score += s.healGain * 3.8;
  score -= s.exhaustPenalty + s.burnPenalty;

  // Excess block only valuable if retainBlock is active
  if (s.retainBlock && effBlock > incoming) {
    score += Math.min(25, effBlock - incoming) * 1.1;
  }

  // Slight bonus for ending the turn poised on Beat 4 (next turn opens with Crescendo!)
  if (s.beat === CRESCENDO_BEAT && !s.hazards[CRESCENDO_BEAT]) {
    score += 3.2;
  }

  // Thorns retaliation value against multi-hit enemies
  if (s.thorns > 0 && totalHits > 0) {
    score += Math.min(totalEnemyHp, s.thorns * totalHits) * 1.2;
  }

  return score;
}

function chooseBestCombatAction(combat, registry) {
  const handCards = [];
  for (let i = 0; i < combat.hand.length; i++) {
    const c = combat.hand[i];
    if (!canPlayCard(combat, c, registry)) continue;
    const spec = getCardSpec(c, registry);
    const costInfo = getCardCostInfo(combat, c, registry);
    handCards.push({ handIndex: i, card: c, spec, cost: costInfo.cost });
  }

  if (handCards.length === 0) return { kind: 'combat_end_turn' };

  const startState = createFastState(combat, registry);

  // Pick smart priority target ordering for single-target cards (at most 2 candidate targets to keep search fast)
  const targetCandidates = [];
  if (startState.enemies.length > 0) {
    // 1) Lowest HP enemy (fastest kill)
    let lowestIdx = 0;
    let highestThreatIdx = 0;
    for (let i = 1; i < startState.enemies.length; i++) {
      if (startState.enemies[i].hp < startState.enemies[lowestIdx].hp) lowestIdx = i;
      if (startState.enemies[i].previewDmg > startState.enemies[highestThreatIdx].previewDmg) {
        highestThreatIdx = i;
      }
    }
    targetCandidates.push(lowestIdx);
    if (highestThreatIdx !== lowestIdx) targetCandidates.push(highestThreatIdx);
  }

  // Bounded Beam Search up to depth 4 over card play sequences in current hand
  const baseEndScore = evaluateFastState(startState, startState);
  let bestScore = baseEndScore;
  let bestFirstMove = null; // { handIndex, targetUid }

  let beam = [
    {
      state: startState,
      usedMask: 0,
      firstMove: null,
      score: baseEndScore,
    },
  ];

  const MAX_DEPTH = 4;
  const BEAM_WIDTH = 10;

  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    const nextBeam = [];
    const seen = new Set();

    for (let b = 0; b < beam.length; b++) {
      const node = beam[b];
      if (node.state.enemies.every((e) => e.hp <= 0)) continue;

      for (let ci = 0; ci < handCards.length; ci++) {
        const bit = 1 << ci;
        if (node.usedMask & bit) continue;
        const cardInfo = handCards[ci];
        if (node.state.energy < cardInfo.cost) continue;

        const targets = cardInfo.spec.targetType === 'enemy' ? targetCandidates : [-1];
        for (let ti = 0; ti < targets.length; ti++) {
          const tIdx = targets[ti];
          if (tIdx >= 0 && (!node.state.enemies[tIdx] || node.state.enemies[tIdx].hp <= 0)) {
            continue;
          }

          const ns = applyFastCard(node.state, cardInfo, tIdx);
          const sc = evaluateFastState(ns, startState);
          const firstMove = node.firstMove || {
            handIndex: cardInfo.handIndex,
            targetUid: tIdx >= 0 ? startState.enemies[tIdx].uid : null,
          };

          if (sc > bestScore + 0.01) {
            bestScore = sc;
            bestFirstMove = firstMove;
          }

          // Deduplicate similar beam states (same used cards + beat + energy)
          const sig = `${node.usedMask | bit}:${ns.beat}:${ns.energy}:${tIdx}`;
          if (!seen.has(sig)) {
            seen.add(sig);
            nextBeam.push({
              state: ns,
              usedMask: node.usedMask | bit,
              firstMove,
              score: sc,
            });
          }
        }
      }
    }

    if (nextBeam.length === 0) break;
    nextBeam.sort((a, b) => b.score - a.score);
    beam = nextBeam.slice(0, BEAM_WIDTH);
  }

  if (!bestFirstMove) {
    return { kind: 'combat_end_turn' };
  }

  return {
    kind: 'combat_play',
    handIndex: bestFirstMove.handIndex,
    targetUid: bestFirstMove.targetUid,
  };
}

// ======================== MACRO STRATEGY ========================

function analyzeDeck(deck, registry) {
  let attacks = 0;
  let skills = 0;
  let powers = 0;
  let poisonCards = 0;
  let beatControlCards = 0;
  let aoeCards = 0;
  let blockCards = 0;
  let crescendoCards = 0;

  for (let i = 0; i < deck.length; i++) {
    const def = registry.cards[deck[i].cardId];
    if (!def) continue;
    if (def.type === 'attack') attacks++;
    else if (def.type === 'skill') skills++;
    else if (def.type === 'power') powers++;

    if (def.beatStep !== undefined && def.beatStep !== 1) beatControlCards++;
    const effs = def.effects || [];
    for (let e = 0; e < effs.length; e++) {
      const ef = effs[e];
      if (ef.status === 'poison') poisonCards++;
      if (ef.target === 'all_enemies') aoeCards++;
      if (ef.op === 'block' || ef.op === 'double_block') blockCards++;
      if (ef.when && ef.when.crescendo) crescendoCards++;
    }
  }

  return {
    size: deck.length,
    attacks,
    skills,
    powers,
    poisonCards,
    beatControlCards,
    aoeCards,
    blockCards,
    crescendoCards,
  };
}

function scoreCardForDraft(cardId, upgraded, run, registry) {
  const def = registry.cards[cardId];
  if (!def) return -99;
  const spec = upgraded && def.upgraded ? { ...def, ...def.upgraded } : def;
  const deckInfo = analyzeDeck(run.deck, registry);
  const cost = Math.max(0.65, spec.cost);
  let score = 0;

  const effs = spec.effects || [];
  let hasPoison = false;
  let hasBlock = false;
  let hasAoe = false;

  for (let i = 0; i < effs.length; i++) {
    const ef = effs[i];
    const condMult = ef.when ? 0.45 : 1.0;
    if (ef.op === 'damage') {
      const hits = ef.times || (ef.timesScale ? 2.5 : 1);
      const base = (ef.amount || 0) + (ef.scaleBy ? 6 : 0);
      const aoeMult = ef.target === 'all_enemies' ? 1.15 : 1.0;
      if (ef.target === 'all_enemies') hasAoe = true;
      score += ((base * hits * aoeMult) / cost) * 0.85 * condMult;
      if (ef.lifestealCap) score += ef.lifestealCap * 0.45;
    } else if (ef.op === 'block') {
      hasBlock = true;
      score += ((ef.amount || 0) / cost) * 0.9 * condMult;
    } else if (ef.op === 'double_block') {
      score += deckInfo.blockCards >= 5 ? 8.5 : 5;
    } else if (ef.op === 'draw') {
      score += (ef.amount || 1) * (spec.cost === 0 ? 4.2 : 3.2) * condMult;
    } else if (ef.op === 'energy') {
      score += (ef.amount || 1) * 6.5 * condMult;
    } else if (ef.op === 'status') {
      if (ef.target === 'self') {
        const powerDiminish = deckInfo.powers >= 4 ? 0.5 : 1.0;
        const statW =
          ef.status === 'strength' || ef.status === 'dexterity'
            ? 8.2
            : ef.status === 'reactive_plating'
            ? 7.3
            : ef.status === 'shockwave_shell'
            ? 5.8
            : ef.status === 'thorns' || ef.status === 'steady_armor'
            ? 3.8
            : ef.status === 'tempo_barrier' || ef.status === 'crescendo_engine'
            ? 3.8
            : ef.status === 'resonance'
            ? 3.6
            : 2.8;
        score += ((ef.amount || 1) * statW / cost) * powerDiminish;
        if (ef.status === 'retain_block' || ef.status === 'alchemical_core') score += 7.5 * powerDiminish;
      } else {
        if (ef.status === 'poison') {
          hasPoison = true;
          score += (ef.amount || 1) * (deckInfo.poisonCards >= 1 ? 1.75 : 1.55) * condMult;
        } else if (ef.status === 'vulnerable' || ef.status === 'weak') {
          score += (ef.amount || 1) * 2.1 * condMult;
        }
      }
    } else if (ef.op === 'double_status' && ef.status === 'poison') {
      score += deckInfo.poisonCards >= 1 ? 9.5 : 2.5;
    } else if (ef.op === 'clear_beat_hazards') {
      score += 1.5;
    } else if (ef.op === 'shift_beat') {
      score += 2.8;
    } else if (ef.op === 'reduce_hand_cost') {
      score += 2.2;
    } else if (ef.op === 'exhaust_hand') {
      score -= 3.6;
    } else if (ef.op === 'add_card') {
      score -= 2.4;
    }
  }

  // Beat manipulation synergy
  if (spec.beatStep !== undefined && spec.beatStep !== 1 && deckInfo.beatControlCards < 4) {
    score += 1.8;
  }
  if (hasAoe && deckInfo.aoeCards === 0) score += 2.2;
  if (hasBlock && deckInfo.skills < deckInfo.attacks) score += 1.6;
  if (spec.type === 'attack' && deckInfo.attacks < 6) score += 1.8;
  if (hasPoison && deckInfo.poisonCards >= 1) score += 1.5;
  if (upgraded) score += 2.0;

  // Duplicate diminishing returns
  const copies = run.deck.filter((c) => c.cardId === cardId).length;
  score -= copies * 2.5;

  // Deck bloat penalty so bot builds compact 15-17 card decks early and sharpens in Act 2
  if (deckInfo.size >= 15) score -= (deckInfo.size - 14) * 1.7;

  // High-cost penalty when deck has 3 base energy
  if (spec.cost >= 3) score -= 2.0;

  return score;
}

function chooseBestMapNode(run) {
  const nodes = getAccessibleNodes(run);
  if (nodes.length === 0) return null;
  if (nodes.length === 1) return nodes[0].id;

  const hpRatio = run.hp / run.maxHp;
  let best = nodes[0];
  let bestScore = -999;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    let s = 0;
    if (n.type === 'rest') {
      s = hpRatio < 0.6 ? 40 : 20;
    } else if (n.type === 'shop') {
      s = run.gold >= 135 ? 32 : run.gold >= 80 ? 22 : 8;
    } else if (n.type === 'elite') {
      s = hpRatio >= 0.72 && run.deck.length >= 12 ? 30 : hpRatio >= 0.58 ? 16 : -15;
    } else if (n.type === 'event') {
      s = hpRatio >= 0.55 ? 24 : 18;
    } else if (n.type === 'combat') {
      s = 19;
    } else if (n.type === 'boss') {
      s = 50;
    }

    // Look 1 floor ahead to prefer nodes leading to Rest when injured or Shop when rich
    const nextIds = n.next || [];
    for (let k = 0; k < nextIds.length; k++) {
      const nxt = run.map.nodeById[nextIds[k]];
      if (!nxt) continue;
      if (nxt.type === 'rest' && hpRatio < 0.65) s += 6;
      if (nxt.type === 'shop' && run.gold >= 140) s += 4;
    }

    if (s > bestScore) {
      bestScore = s;
      best = n;
    }
  }
  return best.id;
}

export function chooseSmartAction(run, registry) {
  switch (run.phase) {
    case 'map': {
      const nodeId = chooseBestMapNode(run);
      return nodeId ? { kind: 'map', nodeId } : null;
    }

    case 'combat': {
      return chooseBestCombatAction(run.combat, registry);
    }

    case 'reward': {
      const r = run.reward;
      if (!r.relicResolved && r.relicChoices.length > 0) {
        // Prefer +1 draw/resonance boss relic if deck is light, or +1 energy if deck has heavy costs
        let bestR = r.relicChoices[0];
        if (r.relicChoices.length > 1) {
          const avgCost =
            run.deck.reduce((a, c) => a + Math.max(0, registry.cards[c.cardId]?.cost || 1), 0) /
            Math.max(1, run.deck.length);
          const pickEnergy = avgCost >= 1.25;
          const energyRelic = r.relicChoices.find(
            (id) => registry.relics[id]?.modifiers?.maxEnergyBonus > 0
          );
          const otherRelic = r.relicChoices.find((id) => id !== energyRelic);
          bestR = pickEnergy && energyRelic ? energyRelic : (otherRelic || r.relicChoices[0]);
        }
        return { kind: 'reward_relic', relicId: bestR };
      }

      if (!r.cardResolved) {
        let bestIdx = -1;
        let bestScore = run.deck.length >= 19 ? 8.8 : 6.2; // skip threshold scales with deck size
        for (let i = 0; i < r.cardChoices.length; i++) {
          const ch = r.cardChoices[i];
          const sc = scoreCardForDraft(ch.cardId, ch.upgraded, run, registry);
          if (sc > bestScore) {
            bestScore = sc;
            bestIdx = i;
          }
        }
        return { kind: 'reward_card', index: bestIdx };
      }
      return { kind: 'reward_finish' };
    }

    case 'shop': {
      const s = run.shop;
      // 1) Buy an affordable relic first
      for (let i = 0; i < s.relics.length; i++) {
        if (!s.relics[i].sold && run.gold >= s.relics[i].price) {
          return { kind: 'shop_buy_relic', index: i };
        }
      }
      // 2) Remove a starter card if affordable and deck has extra cards
      if (!s.removedUsed && run.gold >= s.removePrice && run.deck.length >= 12) {
        const starter = run.deck.find(
          (c) => !c.upgraded && registry.cards[c.cardId]?.rarity === 'starter'
        );
        if (starter) return { kind: 'shop_remove', deckUid: starter.uid };
      }
      // 3) Buy a strong or on-sale card
      let bestCardIdx = -1;
      let bestVal = 9.5;
      for (let i = 0; i < s.cards.length; i++) {
        const item = s.cards[i];
        if (item.sold || run.gold < item.price) continue;
        const sc = scoreCardForDraft(item.cardId, item.upgraded, run, registry) + (item.onSale ? 2.5 : 0);
        if (sc > bestVal) {
          bestVal = sc;
          bestCardIdx = i;
        }
      }
      if (bestCardIdx !== -1) {
        return { kind: 'shop_buy_card', index: bestCardIdx };
      }
      return { kind: 'shop_leave' };
    }

    case 'rest': {
      const hpRatio = run.hp / run.maxHp;
      const preBoss = run.floor === 6 || run.floor === 13;
      if (hpRatio < (preBoss ? 0.76 : 0.62)) {
        return { kind: 'rest_heal' };
      }
      // Upgrade highest-impact non-upgraded card
      const upgradable = run.deck.filter((c) => !c.upgraded);
      if (upgradable.length === 0) return { kind: 'rest_heal' };
      let best = upgradable[0];
      let bestScore = -999;
      for (let i = 0; i < upgradable.length; i++) {
        const c = upgradable[i];
        const def = registry.cards[c.cardId];
        const rarityBonus =
          def.rarity === 'rare' ? 8 : def.rarity === 'uncommon' ? 5 : def.rarity === 'common' ? 2 : 0;
        const sc = rarityBonus + (def.type === 'power' ? 3 : 0) + (def.cost >= 2 ? 2 : 0);
        if (sc > bestScore) {
          bestScore = sc;
          best = c;
        }
      }
      return { kind: 'rest_upgrade', deckUid: best.uid };
    }

    case 'event': {
      if (run.event.resolved) return { kind: 'event_leave' };
      const evDef = registry.events[run.event.eventId];
      const hpRatio = run.hp / run.maxHp;
      let bestIdx = 0;
      let bestVal = -999;

      for (let i = 0; i < evDef.options.length; i++) {
        const opt = evDef.options[i];
        if (opt.requireGold && run.gold < opt.requireGold) continue;
        if (opt.requireHp && run.hp <= opt.requireHp) continue;
        let val = 0;
        const acts = opt.actions || [];
        for (let a = 0; a < acts.length; a++) {
          const act = acts[a];
          if (act.op === 'lose_hp') val -= (act.amount || 0) * (hpRatio < 0.55 ? 4.5 : 1.8);
          else if (act.op === 'heal') {
            const amt = act.pct ? run.maxHp * act.pct : (act.amount || 0);
            const useful = Math.min(amt, run.maxHp - run.hp);
            val += useful * (hpRatio < 0.6 ? 2.4 : 1.1);
          } else if (act.op === 'max_hp') val += (act.amount || 0) * 3.0;
          else if (act.op === 'gold') val += (act.amount || 0) * 0.25;
          else if (act.op === 'random_relic') val += 26;
          else if (act.op === 'upgrade_random') val += (act.count || 1) * 14;
          else if (act.op === 'remove_starter_or_random') val += 15;
          else if (act.op === 'transform_starter') val += 14;
          else if (act.op === 'random_card') val += 12;
          else if (act.op === 'duplicate_best') val += 11;
        }
        if (val > bestVal) {
          bestVal = val;
          bestIdx = i;
        }
      }
      return { kind: 'event_choose', index: bestIdx };
    }

    default:
      return null;
  }
}

export function runSmartBotToCompletion(run, registry) {
  let guard = 0;
  while (run.phase !== 'victory' && run.phase !== 'defeat' && guard < 3000) {
    if (run.phase === 'combat' && run.combat && run.combat.turn > 50) {
      run.hp = 0;
      run.stats.floorDied = run.floor;
      run.phase = 'defeat';
      break;
    }
    const action = chooseSmartAction(run, registry);
    if (!action || !applyBotAction(run, action, registry)) {
      if (run.phase === 'combat') {
        handleCombatAction(run, { type: 'end_turn' }, registry);
      } else {
        break;
      }
    }
    guard++;
  }
  return run;
}
