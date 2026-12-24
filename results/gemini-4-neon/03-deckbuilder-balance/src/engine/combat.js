// Pure data-driven Combat Engine for Chrono Spire.
// ZERO card, relic, enemy, or power IDs appear anywhere in this file.

import { nextInt, pickOne, shuffle } from './rng.js';
import {
  CRESCENDO_BEAT,
  computeDamage,
  computeBlock,
  computeEnemyIntentPreview,
  getCardSpec,
  getCardCostInfo,
  getScaleValue,
  matchesCondition,
} from './effects.js';
import { createCascadeContext, enqueueEvent, drainCascade } from './cascade.js';

export function wrapBeat(b) {
  return ((((b - 1) % 4) + 4) % 4) + 1;
}

function addStatus(entity, statusId, amount, registry, combat) {
  if (!amount) return 0;
  const def = registry.powers[statusId];
  let finalAmount = amount;

  // Apply relic bonuses for applying specific status tags (purely data-driven via modifiers.statusApplyBonus)
  if (combat && entity !== combat.player && combat.relics) {
    for (let i = 0; i < combat.relics.length; i++) {
      const rDef = registry.relics[combat.relics[i]];
      if (rDef && rDef.modifiers && rDef.modifiers.statusApplyBonus && rDef.modifiers.statusApplyBonus[statusId]) {
        finalAmount += rDef.modifiers.statusApplyBonus[statusId];
      }
    }
  }

  if (!entity.statuses) entity.statuses = {};
  if (!entity.statusOrder) entity.statusOrder = [];
  const prev = entity.statuses[statusId] || 0;
  const next = prev + finalAmount;

  if (next <= 0 && (!def || !def.allowNegative)) {
    delete entity.statuses[statusId];
    const idx = entity.statusOrder.indexOf(statusId);
    if (idx !== -1) entity.statusOrder.splice(idx, 1);
  } else {
    entity.statuses[statusId] = next;
    if (!entity.statusOrder.includes(statusId)) {
      entity.statusOrder.push(statusId);
    }
  }
  return finalAmount;
}

function setStatus(entity, statusId, value) {
  if (!entity.statuses) entity.statuses = {};
  if (!entity.statusOrder) entity.statusOrder = [];
  if (value <= 0) {
    delete entity.statuses[statusId];
    const idx = entity.statusOrder.indexOf(statusId);
    if (idx !== -1) entity.statusOrder.splice(idx, 1);
  } else {
    entity.statuses[statusId] = value;
    if (!entity.statusOrder.includes(statusId)) {
      entity.statusOrder.push(statusId);
    }
  }
}

export function getLivingEnemies(combat) {
  const out = [];
  for (let i = 0; i < combat.enemies.length; i++) {
    if (combat.enemies[i].hp > 0) out.push(combat.enemies[i]);
  }
  return out;
}

function getRelicModSum(combat, registry, prop) {
  let sum = 0;
  for (let i = 0; i < combat.relics.length; i++) {
    const def = registry.relics[combat.relics[i]];
    if (def && def.modifiers && typeof def.modifiers[prop] === 'number') {
      sum += def.modifiers[prop];
    }
  }
  return sum;
}

function instantiateCard(combat, cardId, upgraded = false) {
  return {
    uid: `c_${++combat.nextUid}`,
    cardId,
    upgraded: !!upgraded,
    costDeltaTurn: 0,
    costDeltaCombat: 0,
    costOverrideTurn: null,
  };
}

function instantiateEnemy(combat, enemyDef, registry, actScale = 0) {
  const hpBonus = actScale > 0 && enemyDef.act2HpBonus ? enemyDef.act2HpBonus : 0;
  const maxHp = enemyDef.maxHp + hpBonus;
  const enemy = {
    uid: `e_${++combat.nextUid}`,
    enemyId: enemyDef.id,
    name: enemyDef.name,
    tier: enemyDef.tier,
    role: enemyDef.role || 'striker',
    hp: maxHp,
    maxHp,
    block: 0,
    statuses: {},
    statusOrder: [],
    patternIndex: 0,
    intent: null,
    actScale,
  };

  if (enemyDef.initialStatuses) {
    const keys = Object.keys(enemyDef.initialStatuses);
    for (let i = 0; i < keys.length; i++) {
      addStatus(enemy, keys[i], enemyDef.initialStatuses[keys[i]], registry, null);
    }
  }
  return enemy;
}

function rollEnemyIntent(combat, enemy, registry) {
  const def = registry.enemies[enemy.enemyId];
  if (!def || !def.moves || def.moves.length === 0) return;

  let move;
  if (def.ai === 'cycle') {
    const idx = enemy.patternIndex % def.moves.length;
    move = def.moves[idx];
    enemy.patternIndex++;
  } else if (def.ai === 'opening_then_cycle') {
    const idx = enemy.patternIndex === 0
      ? 0
      : 1 + ((enemy.patternIndex - 1) % Math.max(1, def.moves.length - 1));
    move = def.moves[idx];
    enemy.patternIndex++;
  } else {
    // Weighted random without repeating moves flagged noRepeat
    const prevId = enemy.intent ? enemy.intent.id : null;
    const pool = def.moves.filter((m) => !(m.noRepeat && m.id === prevId));
    const candidates = pool.length > 0 ? pool : def.moves;
    let totalW = 0;
    for (let i = 0; i < candidates.length; i++) totalW += candidates[i].weight || 1;
    let r = nextInt(combat.rng, 1, Math.max(1, totalW));
    move = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i++) {
      r -= candidates[i].weight || 1;
      if (r <= 0) {
        move = candidates[i];
        break;
      }
    }
    enemy.patternIndex++;
  }

  // Scale Act 2 elite damage slightly if flagged
  const scaledEffects = (move.effects || []).map((eff) => {
    if (enemy.actScale > 0 && eff.op === 'damage' && def.act2DamageBonus) {
      return { ...eff, amount: eff.amount + def.act2DamageBonus };
    }
    return { ...eff };
  });

  enemy.intent = {
    id: move.id,
    type: move.type,
    label: move.label,
    effects: scaledEffects,
  };
}

function logCombat(combat, kind, text, formula = '') {
  if (combat.headless) return;
  combat.log.push({ turn: combat.turn, kind, text, formula });
  if (combat.log.length > 120) combat.log.shift();
}

function pushVisual(combat, ev) {
  if (combat.headless) return;
  combat.visualEvents.push(ev);
}

export function drawCards(combat, count, registry, ctx = null) {
  const maxHand = 10;
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= maxHand) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = combat.discardPile;
      combat.discardPile = [];
      shuffle(combat.rng, combat.drawPile);
      pushVisual(combat, { type: 'shuffle' });
    }
    const card = combat.drawPile.pop();
    combat.hand.push(card);
    drawn++;
    pushVisual(combat, { type: 'draw', cardUid: card.uid, cardId: card.cardId });
    if (ctx) {
      enqueueEvent(ctx, { type: 'card_drawn', source: combat.player, card });
    }
  }
  return drawn;
}

function checkCombatEnd(combat) {
  if (combat.result) return combat.result;
  if (combat.player.hp <= 0) {
    combat.player.hp = 0;
    combat.result = 'defeat';
    return 'defeat';
  }
  const alive = getLivingEnemies(combat);
  if (alive.length === 0) {
    combat.result = 'victory';
    return 'victory';
  }
  return null;
}

function applyDamageInternal(combat, registry, ctx, opts) {
  const {
    attacker,
    defender,
    amount,
    formula = '',
    isAttack = true,
    pierceBlock = false,
    lifestealCap = 0,
    sourceName = '',
  } = opts;

  if (!defender || defender.hp <= 0 || combat.result) return { incoming: 0, blocked: 0, hpLoss: 0 };

  const incoming = Math.max(0, Math.floor(amount));
  const blocked = pierceBlock ? 0 : Math.min(defender.block || 0, incoming);
  const hpLoss = incoming - blocked;

  defender.block = (defender.block || 0) - blocked;
  defender.hp = Math.max(0, defender.hp - hpLoss);

  const targetName = defender === combat.player ? '플레이어' : defender.name;
  const actorName = attacker === combat.player ? '플레이어' : (attacker ? attacker.name : sourceName);

  if (!combat.headless) {
    logCombat(
      combat,
      defender === combat.player ? 'enemy_hit' : 'player_hit',
      `${sourceName || actorName} → ${targetName}: 피해 ${incoming} (방어 ${blocked}, 체력 -${hpLoss})`,
      formula
    );
    pushVisual(combat, {
      type: 'damage',
      targetUid: defender === combat.player ? 'player' : defender.uid,
      attackerUid: attacker === combat.player ? 'player' : (attacker ? attacker.uid : 'system'),
      incoming,
      blocked,
      hpLoss,
      isAttack,
      formula,
    });
  }

  if (lifestealCap > 0 && hpLoss > 0 && attacker && attacker.hp > 0) {
    const healAmt = Math.min(lifestealCap, hpLoss);
    const before = attacker.hp;
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
    const actualHeal = attacker.hp - before;
    if (actualHeal > 0) {
      logCombat(combat, 'heal', `생명 흡수로 체력 +${actualHeal} 회복`, `체력 피해 ${hpLoss} (최대 ${lifestealCap})`);
      pushVisual(combat, { type: 'heal', targetUid: attacker === combat.player ? 'player' : attacker.uid, amount: actualHeal });
    }
  }

  // Emit cascade events
  if (ctx) {
    enqueueEvent(ctx, {
      type: 'damage_dealt',
      source: attacker,
      target: defender,
      incoming,
      blocked,
      hpLoss,
      isAttack,
    });
    enqueueEvent(ctx, {
      type: 'damage_taken',
      source: attacker,
      target: defender,
      incoming,
      blocked,
      hpLoss,
      isAttack,
    });
  }

  if (defender !== combat.player && defender.hp <= 0) {
    logCombat(combat, 'death', `${defender.name} 처치!`);
    pushVisual(combat, { type: 'enemy_died', targetUid: defender.uid });
    if (ctx) {
      enqueueEvent(ctx, { type: 'enemy_died', source: attacker, target: defender });
    }
  }

  checkCombatEnd(combat);
  return { incoming, blocked, hpLoss };
}

function applyBlockInternal(combat, registry, ctx, actor, amount, formula = '', sourceName = '') {
  if (!actor || actor.hp <= 0 || combat.result) return 0;
  const val = Math.max(0, Math.floor(amount));
  if (val <= 0) return 0;
  actor.block = (actor.block || 0) + val;

  const targetName = actor === combat.player ? '플레이어' : actor.name;
  logCombat(combat, 'block', `${sourceName || targetName}: 방어 +${val}`, formula);
  pushVisual(combat, {
    type: 'block',
    targetUid: actor === combat.player ? 'player' : actor.uid,
    amount: val,
    formula,
  });

  if (ctx) {
    enqueueEvent(ctx, {
      type: 'block_gained',
      source: actor,
      target: actor,
      amount: val,
    });
  }
  return val;
}

function resolveTargets(combat, targetSpec, actor, selectedTarget, event) {
  const living = getLivingEnemies(combat);
  switch (targetSpec) {
    case 'selected':
      if (selectedTarget && selectedTarget.hp > 0) return [selectedTarget];
      return living.length > 0 ? [living[0]] : [];
    case 'all_enemies':
      return living;
    case 'front_enemy':
      return living.length > 0 ? [living[0]] : [];
    case 'lowest_hp_enemy': {
      if (living.length === 0) return [];
      let best = living[0];
      for (let i = 1; i < living.length; i++) {
        if (living[i].hp < best.hp) best = living[i];
      }
      return [best];
    }
    case 'random_enemy':
      return living.length > 0 ? [pickOne(combat.rng, living)] : [];
    case 'self':
    case 'actor':
      return actor ? [actor] : [combat.player];
    case 'player':
      return [combat.player];
    case 'attacker':
    case 'event_source':
      if (event && event.source && event.source.hp > 0) return [event.source];
      return [];
    case 'event_target':
      if (event && event.target && event.target.hp > 0) return [event.target];
      return [];
    default:
      return actor ? [actor] : [];
  }
}

export function executeEffect(combat, registry, ctx, eff, meta) {
  if (combat.result) return;
  if (eff.when && !matchesCondition(combat, eff.when)) return;

  const {
    actor = combat.player,
    selectedTarget = null,
    event = null,
    isCard = false,
    sourceName = '',
    cardInstance = null,
  } = meta;

  switch (eff.op) {
    case 'damage': {
      const isAttack = eff.kind !== 'direct' && eff.kind !== 'thorns';
      let times = eff.times || 1;
      if (eff.timesScale) {
        times = Math.min(
          eff.timesMax || 99,
          (eff.timesBase || 0) + getScaleValue(combat, actor, cardInstance, eff.timesScale)
        );
      }
      for (let hit = 0; hit < times; hit++) {
        if (combat.result) break;
        const targets = resolveTargets(combat, eff.target || 'selected', actor, selectedTarget, event);
        for (let t = 0; t < targets.length; t++) {
          if (combat.result) break;
          const target = targets[t];
          if (target.hp <= 0) continue;
          const calc = computeDamage(combat, registry, {
            baseAmount: eff.amount || 0,
            scaleBy: eff.scaleBy,
            attacker: actor,
            defender: target,
            isAttack,
            isCard,
            allowCrescendo: isCard && !eff.noCrescendo,
            skipFormula: combat.headless,
          });
          applyDamageInternal(combat, registry, ctx, {
            attacker: actor,
            defender: target,
            amount: calc.value,
            formula: calc.formula,
            isAttack,
            pierceBlock: !!eff.pierceBlock,
            lifestealCap: eff.lifestealCap || 0,
            sourceName,
          });
        }
      }
      break;
    }

    case 'block': {
      const targets = resolveTargets(combat, eff.target || 'self', actor, selectedTarget, event);
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        const calc = computeBlock(combat, registry, {
          baseAmount: eff.amount || 0,
          scaleBy: eff.scaleBy,
          actor: target,
          isCard,
          allowCrescendo: isCard && !eff.noCrescendo,
          skipFormula: combat.headless,
        });
        applyBlockInternal(combat, registry, ctx, target, calc.value, calc.formula, sourceName);
      }
      break;
    }

    case 'double_block': {
      const targets = resolveTargets(combat, eff.target || 'self', actor, selectedTarget, event);
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        const addAmt = target.block || 0;
        if (addAmt > 0) {
          applyBlockInternal(combat, registry, ctx, target, addAmt, `현재 방어 ${addAmt} × 2 = ${addAmt * 2}`, sourceName);
        }
      }
      break;
    }

    case 'status': {
      const targets = resolveTargets(combat, eff.target || 'self', actor, selectedTarget, event);
      const pDef = registry.powers[eff.status];
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        if (target.hp <= 0) continue;
        const applied = addStatus(target, eff.status, eff.amount || 1, registry, combat);
        const tName = target === combat.player ? '플레이어' : target.name;
        logCombat(combat, 'status', `${sourceName}: ${tName}에게 ${pDef ? pDef.name : eff.status} ${applied >= 0 ? '+' : ''}${applied}`);
        pushVisual(combat, {
          type: 'status',
          targetUid: target === combat.player ? 'player' : target.uid,
          status: eff.status,
          amount: applied,
        });
        if (ctx) {
          enqueueEvent(ctx, {
            type: 'status_applied',
            source: actor,
            target,
            status: eff.status,
            amount: applied,
          });
        }
      }
      break;
    }

    case 'double_status': {
      const targets = resolveTargets(combat, eff.target || 'selected', actor, selectedTarget, event);
      const pDef = registry.powers[eff.status];
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        const cur = (target.statuses && target.statuses[eff.status]) || 0;
        if (cur > 0) {
          addStatus(target, eff.status, cur, registry, null);
          logCombat(combat, 'status', `${sourceName}: ${target.name}의 ${pDef ? pDef.name : eff.status} 2배 (${cur} → ${cur * 2})`);
        }
      }
      break;
    }

    case 'trigger_status_damage': {
      // Triggers a stacking DoT status immediately (e.g. Poison) without hardcoding its ID
      const targets = resolveTargets(combat, eff.target || 'selected', actor, selectedTarget, event);
      const pDef = registry.powers[eff.status];
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        if (target.hp <= 0) continue;
        const stacks = (target.statuses && target.statuses[eff.status]) || 0;
        if (stacks <= 0) continue;
        applyDamageInternal(combat, registry, ctx, {
          attacker: actor,
          defender: target,
          amount: stacks,
          formula: `${pDef ? pDef.name : eff.status} 중첩 ${stacks} (방어 무시)`,
          isAttack: false,
          pierceBlock: true,
          sourceName: pDef ? pDef.name : eff.status,
        });
        if (eff.decrement) {
          setStatus(target, eff.status, stacks - eff.decrement);
        }
      }
      break;
    }

    case 'draw': {
      drawCards(combat, eff.amount || 1, registry, ctx);
      break;
    }

    case 'energy': {
      const amt = eff.amount || 1;
      combat.energy = Math.max(0, combat.energy + amt);
      logCombat(combat, 'energy', `${sourceName}: 에너지 +${amt}`);
      pushVisual(combat, { type: 'energy', amount: amt });
      break;
    }

    case 'heal': {
      const targets = resolveTargets(combat, eff.target || 'self', actor, selectedTarget, event);
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        if (target.hp <= 0) continue;
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + (eff.amount || 0));
        const gained = target.hp - before;
        if (gained > 0) {
          logCombat(combat, 'heal', `${sourceName}: 체력 +${gained} 회복`);
          pushVisual(combat, { type: 'heal', targetUid: target === combat.player ? 'player' : target.uid, amount: gained });
        }
      }
      break;
    }

    case 'shift_beat': {
      const prev = combat.beat;
      const next = eff.set !== undefined ? wrapBeat(eff.set) : wrapBeat(combat.beat + (eff.delta || 0));
      combat.beat = next;
      if (next !== prev) {
        logCombat(combat, 'beat', `${sourceName}: 박자 ${prev} → ${next}`);
        pushVisual(combat, { type: 'beat_shift', from: prev, to: next });
        if (ctx) {
          enqueueEvent(ctx, { type: 'beat_changed', source: actor, from: prev, to: next });
        }
      }
      break;
    }

    case 'set_beat_hazard': {
      const beatSlot = wrapBeat(eff.beat || 3);
      combat.beatHazards[beatSlot] = {
        damage: eff.damage || 4,
        duration: eff.duration || 2,
        sourceName: sourceName || (actor ? actor.name : '적'),
      };
      logCombat(combat, 'hazard', `${sourceName}: ${beatSlot}박자에 불협화음 함정 설치 (피해 ${eff.damage || 4})`);
      pushVisual(combat, { type: 'beat_hazard', beat: beatSlot, damage: eff.damage || 4 });
      break;
    }

    case 'clear_beat_hazards': {
      combat.beatHazards = {};
      logCombat(combat, 'beat', `${sourceName}: 모든 박자 불협화음 함정 해제`);
      pushVisual(combat, { type: 'clear_hazards' });
      break;
    }

    case 'exhaust_hand': {
      const count = eff.count || 1;
      for (let i = 0; i < count; i++) {
        if (combat.hand.length === 0) break;
        const idx = nextInt(combat.rng, 0, combat.hand.length - 1);
        const [removed] = combat.hand.splice(idx, 1);
        combat.exhaustPile.push(removed);
        const cSpec = getCardSpec(removed, registry);
        logCombat(combat, 'exhaust', `${sourceName}: ${cSpec ? cSpec.name : removed.cardId} 소멸`);
        pushVisual(combat, { type: 'exhaust', cardUid: removed.uid });
        if (ctx) {
          enqueueEvent(ctx, { type: 'card_exhausted', source: combat.player, card: removed });
        }
      }
      break;
    }

    case 'reduce_hand_cost': {
      const count = eff.count || 1;
      const amt = eff.amount || 1;
      const eligible = combat.hand.filter((c) => {
        const ci = getCardCostInfo(combat, c, registry);
        return ci.cost > 0;
      });
      for (let i = 0; i < count && eligible.length > 0; i++) {
        const pickIdx = nextInt(combat.rng, 0, eligible.length - 1);
        const picked = eligible.splice(pickIdx, 1)[0];
        if (eff.duration === 'combat') {
          picked.costDeltaCombat -= amt;
        } else {
          picked.costDeltaTurn -= amt;
        }
        const cSpec = getCardSpec(picked, registry);
        logCombat(combat, 'buff', `${sourceName}: ${cSpec ? cSpec.name : picked.cardId} 비용 -${amt}`);
      }
      break;
    }

    case 'add_card': {
      const count = eff.count || 1;
      const pileName = eff.to === 'hand' ? 'hand' : eff.to === 'draw' ? 'drawPile' : 'discardPile';
      for (let i = 0; i < count; i++) {
        if (pileName === 'hand' && combat.hand.length >= 10) break;
        const cardInst = instantiateCard(combat, eff.cardId, !!eff.upgraded);
        if (eff.costZeroThisTurn) cardInst.costOverrideTurn = 0;
        if (pileName === 'drawPile') {
          const pos = nextInt(combat.rng, 0, combat.drawPile.length);
          combat.drawPile.splice(pos, 0, cardInst);
        } else {
          combat[pileName].push(cardInst);
        }
      }
      const def = registry.cards[eff.cardId] || registry.statusCards[eff.cardId];
      logCombat(combat, 'card_add', `${sourceName}: ${def ? def.name : eff.cardId} ×${count} 추가`);
      break;
    }

    case 'gain_gold': {
      combat.goldDelta += eff.amount || 0;
      break;
    }

    default:
      break;
  }
}

export function createCombat(opts) {
  const {
    rng,
    registry,
    playerHp,
    playerMaxHp,
    deck,
    relics = [],
    enemyIds = [],
    actScale = 0,
    headless = false,
    trackIntentAudit = false,
  } = opts;

  const combat = {
    rng,
    headless: !!headless,
    trackIntentAudit: !!trackIntentAudit,
    nextUid: 1,
    turn: 1,
    beat: 1,
    beatHazards: {},
    baseEnergy: 3,
    energy: 3,
    baseDraw: 5,
    player: {
      uid: 'player',
      name: '시간공',
      hp: playerHp,
      maxHp: playerMaxHp,
      block: 0,
      statuses: {},
      statusOrder: [],
    },
    relics: relics.slice(),
    enemies: [],
    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    customTriggers: [],
    triggerCounters: {},
    stats: {
      crescendos: 0,
      cardsPlayed: 0,
      damageDealt: 0,
      damageTaken: 0,
    },
    turnStats: {
      cardsPlayed: 0,
    },
    goldDelta: 0,
    result: null, // null | 'victory' | 'defeat'
    log: [],
    visualEvents: [],
    loopReports: [],
    intentAudit: {
      checks: 0,
      mismatches: 0,
      mismatchDetails: [],
    },
  };

  // Instantiate enemies
  for (let i = 0; i < enemyIds.length; i++) {
    const eDef = registry.enemies[enemyIds[i]];
    if (eDef) {
      combat.enemies.push(instantiateEnemy(combat, eDef, registry, actScale));
    }
  }

  // Instantiate deck into draw pile and shuffle
  for (let i = 0; i < deck.length; i++) {
    combat.drawPile.push(instantiateCard(combat, deck[i].cardId, deck[i].upgraded));
  }
  shuffle(combat.rng, combat.drawPile);

  // Apply combat-start relic passive modifiers (e.g. +1 max energy, +1 draw, enemy initial strength)
  combat.baseEnergy = 3 + getRelicModSum(combat, registry, 'maxEnergyBonus');
  combat.baseDraw = 5 + getRelicModSum(combat, registry, 'drawPerTurnBonus');
  const enemyStrBonus = getRelicModSum(combat, registry, 'enemyStartStrength');
  if (enemyStrBonus !== 0) {
    // Find the additive attack status from powers registry purely by property (zero hardcoded ID!)
    const strStatusId = Object.keys(registry.powers).find((k) => registry.powers[k].outgoingAttackAdd === true);
    if (strStatusId) {
      for (let i = 0; i < combat.enemies.length; i++) {
        addStatus(combat.enemies[i], strStatusId, enemyStrBonus, registry, null);
      }
    }
  }

  // Roll Turn 1 enemy intents
  for (let i = 0; i < combat.enemies.length; i++) {
    rollEnemyIntent(combat, combat.enemies[i], registry);
  }

  // Run combat_start and turn_start triggers
  combat.energy = combat.baseEnergy;
  const ctx = createCascadeContext();
  enqueueEvent(ctx, { type: 'combat_start', source: combat.player });
  drainCascade(combat, registry, ctx, executeEffect);

  drawCards(combat, combat.baseDraw, registry, null);

  const turnCtx = createCascadeContext();
  enqueueEvent(turnCtx, { type: 'turn_start', source: combat.player, turn: 1 });
  drainCascade(combat, registry, turnCtx, executeEffect);

  return combat;
}

export function canPlayCard(combat, cardInstance, registry) {
  if (combat.result) return false;
  const spec = getCardSpec(cardInstance, registry);
  if (!spec || spec.unplayable || spec.cost < 0) return false;
  const costInfo = getCardCostInfo(combat, cardInstance, registry);
  return combat.energy >= costInfo.cost;
}

export function cardNeedsTarget(cardInstance, registry) {
  const spec = getCardSpec(cardInstance, registry);
  if (!spec) return false;
  return spec.targetType === 'enemy';
}

export function playCard(combat, handIndex, targetEnemyUid, registry) {
  if (combat.result) return { ok: false, reason: 'combat_ended' };
  if (handIndex < 0 || handIndex >= combat.hand.length) return { ok: false, reason: 'invalid_index' };

  const card = combat.hand[handIndex];
  const spec = getCardSpec(card, registry);
  if (!spec || spec.unplayable || spec.cost < 0) return { ok: false, reason: 'unplayable' };

  const costInfo = getCardCostInfo(combat, card, registry);
  if (combat.energy < costInfo.cost) return { ok: false, reason: 'not_enough_energy' };

  let selectedTarget = null;
  if (spec.targetType === 'enemy') {
    if (targetEnemyUid) {
      selectedTarget = combat.enemies.find((e) => e.uid === targetEnemyUid && e.hp > 0) || null;
    }
    if (!selectedTarget) {
      const alive = getLivingEnemies(combat);
      selectedTarget = alive[0] || null;
    }
    if (!selectedTarget) return { ok: false, reason: 'no_target' };
  }

  combat.visualEvents = [];
  combat.energy -= costInfo.cost;
  combat.hand.splice(handIndex, 1);

  const playedBeat = combat.beat;
  const isCrescendo = playedBeat === CRESCENDO_BEAT;
  combat.stats.cardsPlayed++;
  combat.turnStats.cardsPlayed++;

  logCombat(
    combat,
    'card',
    `[${playedBeat}박자${isCrescendo ? ' 절정!' : ''}] ${spec.name} 사용 (비용 ${costInfo.cost})`,
    costInfo.formula
  );
  pushVisual(combat, {
    type: 'card_played',
    cardUid: card.uid,
    cardId: card.cardId,
    cardType: spec.type,
    beat: playedBeat,
    isCrescendo,
    targetUid: selectedTarget ? selectedTarget.uid : null,
  });

  const ctx = createCascadeContext();

  // Check Beat Hazard on current beat (triggers immediately when landing a card on a trapped beat)
  const hazard = combat.beatHazards[playedBeat];
  if (hazard && !combat.result) {
    applyDamageInternal(combat, registry, ctx, {
      attacker: null,
      defender: combat.player,
      amount: hazard.damage,
      formula: `${playedBeat}박자 불협화음 함정 (${hazard.sourceName}) = ${hazard.damage}`,
      isAttack: false,
      pierceBlock: false,
      sourceName: `${playedBeat}박자 불협화음`,
    });
  }

  // Execute card's declarative effects
  const cardEffects = spec.effects || [];
  for (let i = 0; i < cardEffects.length; i++) {
    if (combat.result) break;
    executeEffect(combat, registry, ctx, cardEffects[i], {
      actor: combat.player,
      selectedTarget,
      isCard: true,
      sourceName: spec.name,
      cardInstance: card,
    });
  }

  // Move played card to proper pile (Power vanishes for combat; Exhaust goes to exhaustPile; else discardPile)
  card.costDeltaTurn = 0;
  card.costOverrideTurn = null;
  if (spec.type === 'power') {
    // Powers stay active on player, not recycled
  } else if (spec.exhaust) {
    combat.exhaustPile.push(card);
    enqueueEvent(ctx, { type: 'card_exhausted', source: combat.player, card });
  } else {
    combat.discardPile.push(card);
  }

  // Emit card_played and crescendo events
  enqueueEvent(ctx, {
    type: 'card_played',
    source: combat.player,
    card,
    cardSpec: spec,
    beat: playedBeat,
    isCrescendo,
  });

  if (isCrescendo && !combat.result) {
    combat.stats.crescendos++;
    pushVisual(combat, { type: 'crescendo', beat: playedBeat });
    enqueueEvent(ctx, {
      type: 'crescendo',
      source: combat.player,
      card,
      cardSpec: spec,
      beat: playedBeat,
    });
  }

  // Advance Metronome Beat by spec.beatStep (default +1)
  const step = spec.beatStep !== undefined ? spec.beatStep : 1;
  if (step !== 0 && !combat.result) {
    const prevBeat = combat.beat;
    const nextBeat = wrapBeat(combat.beat + step);
    combat.beat = nextBeat;
    pushVisual(combat, { type: 'beat_shift', from: prevBeat, to: nextBeat, step });
    enqueueEvent(ctx, { type: 'beat_changed', source: combat.player, from: prevBeat, to: nextBeat });
  }

  // Drain all cascading triggers deterministically with loop protection
  drainCascade(combat, registry, ctx, executeEffect);

  // If combat ended in victory, fire combat_end triggers (e.g., starter relic heal)
  if (combat.result === 'victory') {
    finishCombatTriggers(combat, registry);
  }

  return { ok: true, loopDetected: ctx.loopDetected, loopReason: ctx.loopReason };
}

function finishCombatTriggers(combat, registry) {
  if (combat._combatEndFired) return;
  combat._combatEndFired = true;
  const ctx = createCascadeContext();
  // Temporarily allow combat_end healing triggers even though combat.result === 'victory'
  const savedResult = combat.result;
  combat.result = null;
  enqueueEvent(ctx, { type: 'combat_end', source: combat.player, outcome: savedResult });
  drainCascade(combat, registry, ctx, executeEffect);
  combat.result = savedResult;
}

export function endPlayerTurn(combat, registry) {
  if (combat.result) return { ok: false };
  combat.visualEvents = [];

  // 1. Player end-of-turn card effects in hand (e.g. Burn status cards) & Ethereal exhaust
  const endCtx = createCascadeContext();
  for (let i = combat.hand.length - 1; i >= 0; i--) {
    if (combat.result) break;
    const card = combat.hand[i];
    const spec = getCardSpec(card, registry);
    if (spec && spec.endOfTurnInHand) {
      for (let e = 0; e < spec.endOfTurnInHand.length; e++) {
        executeEffect(combat, registry, endCtx, spec.endOfTurnInHand[e], {
          actor: combat.player,
          sourceName: spec.name,
          isCard: false,
        });
      }
    }
  }

  // Trigger player turn_end listeners (e.g. Metallicize / Steady Spring / Steel Clasp)
  enqueueEvent(endCtx, { type: 'turn_end', source: combat.player, turn: combat.turn });
  drainCascade(combat, registry, endCtx, executeEffect);

  // Discard remaining hand (Ethereal exhausts)
  while (combat.hand.length > 0) {
    const card = combat.hand.pop();
    const spec = getCardSpec(card, registry);
    card.costDeltaTurn = 0;
    card.costOverrideTurn = null;
    if (spec && spec.ethereal) {
      combat.exhaustPile.push(card);
    } else {
      combat.discardPile.push(card);
    }
  }

  if (combat.result) {
    if (combat.result === 'victory') finishCombatTriggers(combat, registry);
    return { ok: true };
  }

  // 2. SNAPSHOT every living enemy's previewed attack damage BEFORE Enemy Turn executes!
  //    Because Phase A executes all enemy attacks before Phase B applies any enemy buffs/debuffs,
  //    previewed intent damage is mathematically guaranteed to equal actual incoming attack damage.
  const livingAtStart = getLivingEnemies(combat);
  const snapshots = new Map();
  for (let i = 0; i < livingAtStart.length; i++) {
    const enemy = livingAtStart[i];
    snapshots.set(enemy.uid, computeEnemyIntentPreview(combat, enemy, registry, combat.headless));
  }

  // Clear enemy blocks at start of enemy turn
  for (let i = 0; i < livingAtStart.length; i++) {
    livingAtStart[i].block = 0;
  }

  // 3. Enemy Phase A — Execute all Enemy ATTACK intents first
  const deferredPostEffects = [];
  for (let i = 0; i < livingAtStart.length; i++) {
    if (combat.result) break;
    const enemy = livingAtStart[i];
    if (enemy.hp <= 0 || !enemy.intent) continue;

    const preview = snapshots.get(enemy.uid);
    const effects = enemy.intent.effects || [];
    const postForEnemy = [];

    for (let e = 0; e < effects.length; e++) {
      if (combat.result || enemy.hp <= 0) break;
      const eff = effects[e];
      if (eff.op === 'damage' && eff.kind !== 'direct') {
        const hits = eff.times || 1;
        for (let h = 0; h < hits; h++) {
          if (combat.result || enemy.hp <= 0) break;
          const calc = computeDamage(combat, registry, {
            baseAmount: eff.amount,
            attacker: enemy,
            defender: combat.player,
            isAttack: true,
            isCard: false,
            allowCrescendo: false,
            skipFormula: combat.headless,
          });

          // Audit: verify actual incoming damage matches previewed damage per hit!
          if (combat.trackIntentAudit && preview) {
            combat.intentAudit.checks++;
            if (calc.value !== preview.damagePerHit) {
              combat.intentAudit.mismatches++;
              if (combat.intentAudit.mismatchDetails.length < 10) {
                combat.intentAudit.mismatchDetails.push({
                  turn: combat.turn,
                  enemy: enemy.name,
                  previewed: preview.damagePerHit,
                  actual: calc.value,
                });
              }
            }
          }

          const atkCtx = createCascadeContext();
          applyDamageInternal(combat, registry, atkCtx, {
            attacker: enemy,
            defender: combat.player,
            amount: calc.value,
            formula: calc.formula,
            isAttack: true,
            sourceName: `${enemy.name} (${enemy.intent.label})`,
          });
          drainCascade(combat, registry, atkCtx, executeEffect);
        }
      } else {
        postForEnemy.push(eff);
      }
    }

    if (postForEnemy.length > 0) {
      deferredPostEffects.push({ enemy, effects: postForEnemy });
    }
  }

  // 4. Enemy Phase B — Execute all Enemy non-attack effects (Block, Buffs, Debuffs, Hazards, Status Cards)
  for (let i = 0; i < deferredPostEffects.length; i++) {
    if (combat.result) break;
    const { enemy, effects } = deferredPostEffects[i];
    if (enemy.hp <= 0) continue;
    const postCtx = createCascadeContext();
    for (let e = 0; e < effects.length; e++) {
      if (combat.result || enemy.hp <= 0) break;
      executeEffect(combat, registry, postCtx, effects[e], {
        actor: enemy,
        selectedTarget: combat.player,
        isCard: false,
        sourceName: `${enemy.name} (${enemy.intent.label})`,
      });
    }
    drainCascade(combat, registry, postCtx, executeEffect);
  }

  // 5. Enemy end-of-turn power triggers (e.g. Poison ticks, Enemy Metallicize/Ritual)
  if (!combat.result) {
    const eEndCtx = createCascadeContext();
    enqueueEvent(eEndCtx, { type: 'enemy_turn_end', source: null, turn: combat.turn });
    drainCascade(combat, registry, eEndCtx, executeEffect);
  }

  if (combat.result) {
    if (combat.result === 'victory') finishCombatTriggers(combat, registry);
    return { ok: true };
  }

  // 6. Round-end Status Decay (Weak, Vulnerable, Frail, etc. via powerDef.decayAtRoundEnd)
  decayRoundStatuses(combat.player, registry);
  for (let i = 0; i < combat.enemies.length; i++) {
    if (combat.enemies[i].hp > 0) decayRoundStatuses(combat.enemies[i], registry);
  }

  // Decay Beat Hazards
  const hBeats = Object.keys(combat.beatHazards);
  for (let i = 0; i < hBeats.length; i++) {
    const b = hBeats[i];
    combat.beatHazards[b].duration--;
    if (combat.beatHazards[b].duration <= 0) {
      delete combat.beatHazards[b];
    }
  }

  // 7. Start Next Player Turn
  combat.turn++;
  combat.turnStats.cardsPlayed = 0;
  combat.energy = combat.baseEnergy;

  // Reset player Block unless player holds a status with powerDef.retainBlock === true
  const retainsBlock = Object.keys(combat.player.statuses).some(
    (sId) => combat.player.statuses[sId] > 0 && registry.powers[sId] && registry.powers[sId].retainBlock
  );
  if (!retainsBlock) {
    combat.player.block = 0;
  }

  // Roll next intents for living enemies
  for (let i = 0; i < combat.enemies.length; i++) {
    if (combat.enemies[i].hp > 0) {
      rollEnemyIntent(combat, combat.enemies[i], registry);
    }
  }

  // Draw hand
  drawCards(combat, combat.baseDraw, registry, null);

  // Fire turn_start triggers
  const startCtx = createCascadeContext();
  enqueueEvent(startCtx, { type: 'turn_start', source: combat.player, turn: combat.turn });
  drainCascade(combat, registry, startCtx, executeEffect);

  if (combat.result === 'victory') {
    finishCombatTriggers(combat, registry);
  }

  return { ok: true };
}

function decayRoundStatuses(entity, registry) {
  const keys = Object.keys(entity.statuses || {});
  for (let i = 0; i < keys.length; i++) {
    const sId = keys[i];
    const def = registry.powers[sId];
    if (!def || !def.decayAtRoundEnd) continue;
    const cur = entity.statuses[sId] || 0;
    if (cur > 0) {
      setStatus(entity, sId, cur - def.decayAtRoundEnd);
    }
  }
}

export function serializeCombat(combat) {
  return JSON.parse(JSON.stringify(combat));
}

export function deserializeCombat(raw) {
  return JSON.parse(JSON.stringify(raw));
}
