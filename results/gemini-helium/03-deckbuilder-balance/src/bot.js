// Two bots using the exact same engine API:
// 1. randomBot: picks legal playable cards, targets, paths, and choices uniformly at random.
// 2. smartBot: evaluates exact incoming intent damage, lethal kills, phase resonance, Chord, Shatter, and deck synergy.
// Bots accept a separate botRng so they never mutate state.rngState (keeps save/resume parity trivial).

import { SeededRNG } from './rng.js';
import { CARD_MAP } from './data/cards.js';
import { RELIC_MAP } from './data/relics.js';
import { EVENT_MAP } from './data/events.js';
import { getAvailableNodes } from './map.js';
import {
  getStatus,
  getCardDef,
  canPlayCard,
  playCard,
  endPlayerTurn,
  enterMapNode,
  pickRewardCard,
  takeRewardRelic,
  leaveSubScreen,
  buyShopCard,
  buyShopRelic,
  buyShopRemove,
  buyShopTonic,
  restHeal,
  restUpgrade,
  restTuneMaxHp,
  getRestHealAmount,
  chooseEventOption,
  computeCardOpValues,
  previewCardPhase,
  previewChordValues,
  previewShatterValues,
  previewEnemyIntent,
  createRun,
} from './engine.js';

// === Card Valuation for Deckbuilding ===

const CARD_TIER_SCORE = {
  // Base intrinsic value adjusted via simulation measurements
  strike: 1,
  defend: 1,
  rising_pendulum: 4,
  falling_hum: 4,
  quick_chime: 14,
  low_tap: 13,
  treble_jab: 13,
  bass_wall: 13,
  double_beat: 13,
  sweeping_arc: 13,
  dampen_strike: 14,
  crack_bell: 13,
  counter_swing: 12,
  resonant_draw: 14,
  calm_center: 14,
  reverberate: 13,
  iron_chord: 13,
  flare_note: 13,
  anchor_drop: 13,
  brass_shield: 12,
  crescendo_slice: 13,
  tuning_fork: 15,
  muffled_bash: 12,
  shatter_spark: 11,
  steady_tempo: 12,
  echo_bell: 12,
  pendulum_step: 14,
  heavy_strike: 10,
  harmonic_guard: 16,
  brass_plating: 17,
  thorn_frame: 14,
  shield_resonance: 16,
  impact_absorber: 14,
  overtone_pulse: 16,
  mirror_osc: 16,
  shatter_valve: 15,
  triple_chime: 15,
  bass_quake: 15,
  treble_lance: 12,
  chord_surge: 16,
  blur_cadence: 16,
  echo_cascade: 14,
  tempo_shift: 14,
  tuned_strike: 13,
  resonance_drain: 15,
  shatter_temper: 13,
  bell_barrage: 14,
  phase_battery: 15,
  grand_pendulum: 18,
  maestro_form: 19,
  zero_point: 18,
  symphony_finale: 18,
  overdrive_core: 15,
  cathedral_bell: 18,
  eternal_metronome: 18,
  absolute_silence: 17,
  harmonic_flurry: 17,
  glass_requiem: 15,
  clockwork_heart: 18,
  resonance_aegis: 18,
};

function scoreCardForDeck(state, defId) {
  const def = CARD_MAP[defId];
  if (!def) return 0;
  let score = CARD_TIER_SCORE[defId] ?? 10;

  // Duplicate diminishing returns
  const copies = state.deck.filter((c) => c.defId === defId).length;
  score -= copies * 4.5;

  // Balance attacks vs skills
  const attackCount = state.deck.filter((c) => CARD_MAP[c.defId]?.type === 'attack').length;
  const skillCount = state.deck.filter((c) => CARD_MAP[c.defId]?.type === 'skill').length;
  if (def.type === 'attack' && attackCount < skillCount) score += 3;
  if (def.type === 'skill' && skillCount < attackCount) score += 3;
  if (def.type === 'power' && state.deck.filter((c) => CARD_MAP[c.defId]?.type === 'power').length >= 4) score -= 5;

  // Deck bloat discipline
  if (state.deck.length >= 22) score -= 6;
  else if (state.deck.length >= 18) score -= 3;

  // Slight phase balance preference
  const plusCount = state.deck.filter((c) => (CARD_MAP[c.defId]?.phaseShift || 0) > 0).length;
  const minusCount = state.deck.filter((c) => (CARD_MAP[c.defId]?.phaseShift || 0) < 0).length;
  if (def.phaseShift > 0 && plusCount < minusCount) score += 2.5;
  if (def.phaseShift < 0 && minusCount < plusCount) score += 2.5;

  return score;
}

// === Combat Action Selection ===

export function getIncomingEnemyDamage(state) {
  const combat = state.combat;
  if (!combat) return 0;
  let total = 0;
  for (const e of combat.enemies) {
    if (!e.alive) continue;
    total += previewEnemyIntent(state, e).totalDamage;
  }
  return total;
}

function getEnemyIncoming(state, enemy) {
  return previewEnemyIntent(state, enemy).totalDamage;
}

export function chooseCombatAction(state, botType, botRng) {
  const combat = state.combat;
  if (!combat || combat.ended || !combat.isPlayerTurn) return { kind: 'none' };

  const playable = combat.hand.filter((c) => canPlayCard(state, c.uid));
  if (playable.length === 0) return { kind: 'endTurn' };

  const aliveEnemies = combat.enemies.filter((e) => e.alive);
  if (aliveEnemies.length === 0) return { kind: 'endTurn' };

  if (botType === 'random') {
    const card = botRng.pick(playable);
    const def = getCardDef(card);
    const targetUid = def.target === 'enemy' ? botRng.pick(aliveEnemies).uid : null;
    return { kind: 'play', cardUid: card.uid, targetUid };
  }

  // Smart bot evaluation
  const incoming = getIncomingEnemyDamage(state);
  const blockNeeded = Math.max(0, incoming - state.player.block);
  const hpRatio = state.player.hp / Math.max(1, state.player.maxHp);
  const threatUrgency =
    incoming >= state.player.hp + state.player.block
      ? 3.2
      : hpRatio < 0.45
        ? 1.85
        : hpRatio < 0.7
          ? 1.4
          : 1.15;

  const chordVals = previewChordValues(state);
  const shatterVals = previewShatterValues(state);
  const hasHarmonicSynergy =
    getStatus(state.player, 'chordBattery') > 0 ||
    state.relics.some((r) => r.id === 'cracked_lens' || r.id === 'silver_chime');
  const hasShatterSynergy =
    getStatus(state.player, 'shatterSurge') > 0 ||
    state.relics.some((r) => r.id === 'lead_bob');

  const phasePayoffInHand = combat.hand.some((c) => {
    const d = getCardDef(c);
    return d.effects.some(
      (op) =>
        op.bonusIfAbsPhaseAtLeast ||
        op.scaleByAbsPhase ||
        op.gainEnergyIfAbsPhaseAtLeast ||
        op.hitsScaleByAbsPhase
    );
  });
  const zeroPayoffInHand = combat.hand.some((c) => {
    const d = getCardDef(c);
    return d.effects.some(
      (op) =>
        op.bonusIfPhaseEquals?.eq === 0 ||
        op.hitsIfPhaseEquals?.eq === 0 ||
        op.gainEnergyIfAbsPhaseAtMost
    );
  });

  let best = null;
  let bestScore = -1e9;

  for (const card of playable) {
    const def = getCardDef(card);
    const targets = def.target === 'enemy' ? aliveEnemies : [null];
    const phaseOut = previewCardPhase(state, card);

    for (const enemy of targets) {
      let score = 0;
      let expectedBlockGain = 0;
      let cardDamageKillsTarget = false;

      for (const op of def.effects) {
        if (op.op === 'damage') {
          const opTargets = op.target === 'allEnemies' ? aliveEnemies : enemy ? [enemy] : [];
          for (const t of opTargets) {
            const calc = computeCardOpValues(state, op, t);
            const total = calc.final * calc.hits;
            const effective = Math.min(t.hp + t.block, total);
            score += effective * 1.45;
            if (total >= t.hp + t.block) {
              const saved = getEnemyIncoming(state, t);
              score += 18 + saved * threatUrgency * 1.35;
              if (op.target === 'target') cardDamageKillsTarget = true;
            } else if (getStatus(t, 'vulnerable') > 0) {
              score += 3;
            }
          }
          if (op.isAttack !== false && getStatus(state.player, 'overtone') > 0) {
            score += 4;
          }
        } else if (op.op === 'block') {
          const calc = computeCardOpValues(state, op, null);
          const useful = Math.min(Math.max(0, blockNeeded - expectedBlockGain), calc.final);
          const wasted = Math.max(0, calc.final - useful);
          expectedBlockGain += calc.final;
          score += useful * 1.85 * threatUrgency - wasted * 0.45;
          if (getStatus(state.player, 'shieldEcho') > 0) {
            score += getStatus(state.player, 'shieldEcho') * 1.3;
          }
        } else if (op.op === 'addStatus') {
          if (op.target === 'player') {
            if (op.status === 'strength' || op.status === 'dexterity') score += op.amount * (combat.turn <= 2 ? 12 : 7);
            else if (op.status === 'harmonic') score += op.amount * 8;
            else if (op.status === 'plated') score += op.amount * (combat.turn <= 2 ? 6.5 : 3.5);
            else if (op.status === 'thorns') score += op.amount * 3.5 * aliveEnemies.length;
            else if (op.status === 'shieldEcho') score += op.amount * (combat.turn <= 2 ? 7 : 3.5);
            else if (op.status === 'painGuard') score += op.amount * 3.5;
            else if (op.status === 'overtone') score += op.amount * 1.35;
            else if (op.status === 'shatterGuard') score += op.amount * (phaseOut.kind === 'shatter' ? 7 : 3.5);
            else if (op.status === 'shatterBoost') score += op.amount * 1.8;
            else if (op.status === 'shatterSurge') score += op.amount * 13;
            else if (op.status === 'chordBattery') score += op.amount * 18;
            else if (op.status === 'metronomeAura') score += op.amount * 20;
            else if (op.status === 'blur') score += op.amount * (state.player.block > 6 ? 10 : 4);
            else if (op.status === 'artifact') score += op.amount * 8;
            else if (op.status === 'drawNext') score += op.amount * 5.5;
            else if (op.status === 'energyNext') score += op.amount * 8;
          } else {
            const list = op.target === 'allEnemies' ? aliveEnemies : enemy ? [enemy] : [];
            for (const t of list) {
              if (cardDamageKillsTarget && op.target === 'target') continue;
              if (getStatus(t, 'artifact') > 0 && ['weak', 'vulnerable', 'echo'].includes(op.status)) {
                score += 4;
                continue;
              }
              if (op.status === 'weak') {
                const eIn = getEnemyIncoming(state, t);
                score += Math.max(4, eIn * 0.45 * op.amount);
              } else if (op.status === 'vulnerable') {
                score += (combat.energy > def.cost ? 8 : 4) * Math.min(2, op.amount);
              } else if (op.status === 'echo') {
                const turnsLeft = Math.min(op.amount, Math.ceil(t.hp / Math.max(1, op.amount)));
                score += Math.min(t.hp, op.amount * 1.6) * (0.9 + turnsLeft * 0.15);
              }
            }
          }
        } else if (op.op === 'draw') {
          const room = 10 - combat.hand.length;
          score += Math.min(room, op.amount) * (combat.energy > def.cost ? 7.5 : 1.5);
        } else if (op.op === 'drawIfAbsPhaseAtLeast' && Math.abs(combat.phase) >= op.min) {
          score += op.amount * 7;
        } else if (op.op === 'gainEnergy') {
          score += op.amount * 14;
        } else if (op.op === 'gainEnergyIfAbsPhaseAtMost' && Math.abs(combat.phase) <= op.max) {
          score += op.amount * 14;
        } else if (op.op === 'gainEnergyIfAbsPhaseAtLeast' && Math.abs(combat.phase) >= op.min) {
          score += op.amount * 14;
        } else if (op.op === 'triggerChord') {
          score += op.times * (chordVals.block.final * 1.4 + chordVals.dmg.final * aliveEnemies.length * 1.5 + (hasHarmonicSynergy ? 9 : 2));
        } else if (op.op === 'cleanseDebuffs') {
          const debuffCount = ['vulnerable', 'weak', 'frail'].filter((s) => getStatus(state.player, s) > 0).length;
          score += debuffCount * 10;
        }
      }

      // Evaluate Phase Transition!
      if (phaseOut.kind === 'chord') {
        const usableBlock = Math.min(Math.max(0, blockNeeded - expectedBlockGain), chordVals.block.final);
        score += usableBlock * 1.7 * threatUrgency + (chordVals.block.final - usableBlock) * 0.6;
        let chordKills = 0;
        for (const t of aliveEnemies) {
          score += Math.min(t.hp + t.block, chordVals.dmg.final) * 1.5;
          if (t.hp + t.block <= chordVals.dmg.final) chordKills++;
        }
        score += chordKills * 16 + (hasHarmonicSynergy ? 10 : 4);
      } else if (phaseOut.kind === 'shatter') {
        let shatterKillsAll = true;
        let dmgVal = 0;
        for (const t of aliveEnemies) {
          dmgVal += Math.min(t.hp + t.block, shatterVals.dmg.final) * 1.5;
          if (t.hp + t.block > shatterVals.dmg.final) shatterKillsAll = false;
          else dmgVal += 14;
        }
        const netRecoil = shatterKillsAll ? 0 : Math.max(0, shatterVals.recoil - Math.max(0, state.player.block + expectedBlockGain - incoming));
        const furyPenalty = aliveEnemies.some((e) => getStatus(e, 'shatterFury') > 0) ? 10 : 0;
        const recoilPenalty = netRecoil * 3.8 + (shatterVals.recoil > 0 && state.player.hp <= shatterVals.recoil ? 500 : 0);
        score += dmgVal + (hasShatterSynergy ? 12 : 0) - recoilPenalty - furyPenalty;
      } else if (phaseOut.kind === 'shift') {
        if (Math.abs(phaseOut.to) >= 2 && phasePayoffInHand) score += 4.5;
        if (phaseOut.to === 0 && zeroPayoffInHand) score += 5;
      }

      // Cost efficiency preference: slightly prefer 0-cost and powers on early turns
      if (def.cost === 0 && phaseOut.kind !== 'shatter') score += 5;
      if (def.type === 'power' && combat.turn <= 3 && blockNeeded < state.player.hp * 0.5) score += 6;
      if (def.type === 'power' && blockNeeded >= state.player.hp) score -= 40;

      // Tiny tie-breaker from botRng for non-degeneracy
      score += (botRng ? botRng.next() : 0) * 0.05;

      if (score > bestScore) {
        bestScore = score;
        best = { kind: 'play', cardUid: card.uid, targetUid: enemy ? enemy.uid : null };
      }
    }
  }

  return best || { kind: 'endTurn' };
}

// === Non-Combat Decisions ===

export function stepRun(state, botType, botRng, opts = {}) {
  if (state.screen === 'victory' || state.screen === 'defeat') return false;

  if (state.screen === 'map') {
    const avail = getAvailableNodes(state);
    if (!avail.length) return false;
    if (botType === 'random') {
      return enterMapNode(state, botRng.pick(avail), opts);
    }
    const hpRatio = state.player.hp / Math.max(1, state.player.maxHp);
    let bestId = avail[0];
    let bestScore = -1e9;
    for (const id of avail) {
      const n = state.map.nodes[id];
      let s = 0;
      if (n.type === 'boss') s = 100;
      else if (n.type === 'rest') s = hpRatio < 0.58 ? 45 : 14;
      else if (n.type === 'shop') s = state.gold >= 130 ? 32 : state.gold >= 60 ? 20 : 8;
      else if (n.type === 'elite') s = hpRatio >= 0.68 && state.deck.length >= 12 ? 28 : hpRatio >= 0.78 ? 20 : 2;
      else if (n.type === 'event') s = 22;
      else if (n.type === 'combat') s = 18;
      s += botRng.next() * 2;
      if (s > bestScore) {
        bestScore = s;
        bestId = id;
      }
    }
    return enterMapNode(state, bestId, opts);
  }

  if (state.screen === 'combat') {
    const action = chooseCombatAction(state, botType, botRng);
    if (action.kind === 'play') return playCard(state, action.cardUid, action.targetUid, opts);
    if (action.kind === 'endTurn') return endPlayerTurn(state, opts);
    return false;
  }

  if (state.screen === 'reward') {
    if (state.reward.relicId && !state.reward.relicTaken) {
      return takeRewardRelic(state, opts);
    }
    if (!state.reward.cardPicked) {
      if (botType === 'random') {
        if (botRng.chance(0.75)) {
          pickRewardCard(state, botRng.int(0, state.reward.cards.length - 1));
        } else {
          state.reward.cardPicked = true;
        }
        return true;
      }
      let bestIdx = -1;
      let bestScore = state.deck.length >= 19 ? 9.5 : 5.5;
      for (let i = 0; i < state.reward.cards.length; i++) {
        const s = scoreCardForDeck(state, state.reward.cards[i]);
        if (s > bestScore) {
          bestScore = s;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) pickRewardCard(state, bestIdx);
      else state.reward.cardPicked = true;
      return true;
    }
    return leaveSubScreen(state);
  }

  if (state.screen === 'rest') {
    if (state.rest.used) return leaveSubScreen(state);
    if (botType === 'random') {
      const r = botRng.next();
      const unup = state.deck.filter((c) => !c.upgraded);
      if (r < 0.5) return restHeal(state);
      if (r < 0.85 && unup.length) return restUpgrade(state, botRng.pick(unup).uid);
      return restTuneMaxHp(state);
    }
    const hpRatio = state.player.hp / Math.max(1, state.player.maxHp);
    const healAmt = getRestHealAmount(state);
    if (hpRatio < 0.62 || state.player.hp + healAmt * 0.5 < state.player.maxHp * 0.65) {
      return restHeal(state);
    }
    const unup = state.deck.filter((c) => !c.upgraded);
    if (unup.length > 0) {
      unup.sort((a, b) => (CARD_TIER_SCORE[b.defId] || 0) - (CARD_TIER_SCORE[a.defId] || 0));
      return restUpgrade(state, unup[0].uid);
    }
    return restTuneMaxHp(state);
  }

  if (state.screen === 'shop') {
    if (botType === 'random') {
      if (botRng.chance(0.5)) {
        const idx = state.shop.cards.findIndex((c) => !c.sold && state.gold >= c.price);
        if (idx >= 0) return buyShopCard(state, idx);
      }
      return leaveSubScreen(state);
    }
    // Smart shop priority: heal if critical -> good relic -> remove starter -> strong card
    if (!state.shop.tonicBought && state.player.hp < state.player.maxHp * 0.45 && state.gold >= state.shop.tonicPrice) {
      return buyShopTonic(state);
    }
    const availRelicIdx = state.shop.relics.findIndex((r) => !r.sold && state.gold >= r.price);
    if (availRelicIdx >= 0) {
      return buyShopRelic(state, availRelicIdx, opts);
    }
    if (!state.shop.removed && state.gold >= state.shop.removePrice && state.deck.length > 8) {
      const starter = state.deck.find((c) => c.defId === 'strike' && !c.upgraded)
        || state.deck.find((c) => c.defId === 'defend' && !c.upgraded);
      if (starter) return buyShopRemove(state, starter.uid);
    }
    let bestCardIdx = -1;
    let bestCardScore = 12;
    for (let i = 0; i < state.shop.cards.length; i++) {
      const item = state.shop.cards[i];
      if (item.sold || state.gold < item.price) continue;
      const s = scoreCardForDeck(state, item.defId);
      if (s > bestCardScore) {
        bestCardScore = s;
        bestCardIdx = i;
      }
    }
    if (bestCardIdx >= 0) return buyShopCard(state, bestCardIdx);
    return leaveSubScreen(state);
  }

  if (state.screen === 'event') {
    if (state.event.resolved) return leaveSubScreen(state);
    const def = EVENT_MAP[state.event.id];
    const valid = [];
    for (let i = 0; i < def.choices.length; i++) {
      if (!def.choices[i].requiresGold || state.gold >= def.choices[i].requiresGold) valid.push(i);
    }
    if (!valid.length) return leaveSubScreen(state);
    if (botType === 'random') {
      return chooseEventOption(state, botRng.pick(valid), opts);
    }
    // Smart event choice heuristic
    const hpRatio = state.player.hp / Math.max(1, state.player.maxHp);
    let bestIdx = valid[0];
    let bestVal = -1e9;
    for (const i of valid) {
      const ch = def.choices[i];
      let val = 0;
      for (const op of ch.effects) {
        if (op.op === 'gainRandomRelic') val += 30;
        else if (op.op === 'upgradeRandomCards') val += 16 * (op.count || 1);
        else if (op.op === 'removeStarterOrWorst') val += 15;
        else if (op.op === 'gainRandomCard') val += op.rarity === 'rare' ? 20 : 12;
        else if (op.op === 'heal') val += hpRatio < 0.7 ? op.amount * 1.4 : op.amount * 0.4;
        else if (op.op === 'healPercent') val += hpRatio < 0.7 ? state.player.maxHp * op.percent * 1.4 : 6;
        else if (op.op === 'addMaxHp') val += op.amount * 2.2;
        else if (op.op === 'gold') val += op.amount * (op.amount > 0 ? 0.35 : 0.25);
        else if (op.op === 'loseHp') val -= op.amount * (hpRatio < 0.45 ? 3.5 : 1.3);
        else if (op.op === 'gamble') val += hpRatio > 0.65 ? 16 : -4;
      }
      if (val > bestVal) {
        bestVal = val;
        bestIdx = i;
      }
    }
    return chooseEventOption(state, bestIdx, opts);
  }

  return false;
}

export function playFullRun({ seed = 1, botType = 'smart', maxSteps = 2500 } = {}) {
  const state = createRun({ seed, recordEvents: false });
  const botRng = new SeededRNG((seed * 2654435761) >>> 0 ^ (botType === 'smart' ? 0x9e3779b9 : 0x517cc1b7));
  let steps = 0;
  while (state.screen !== 'victory' && state.screen !== 'defeat' && steps < maxSteps) {
    const ok = stepRun(state, botType, botRng, { recordEvents: false });
    if (!ok) break;
    steps++;
  }
  return state;
}

export { RELIC_MAP };
