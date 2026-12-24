// Pure data-driven deckbuilder combat & run engine.
// RULE: Zero specific card, relic, or enemy names/IDs may appear in this file.
// All mechanics are read generically from data modules (cards, relics, statuses, enemies, events).

import { SeededRNG } from './rng.js';
import { STATUS_MAP, STATUS_ORDER } from './data/statuses.js';
import {
  CARD_MAP,
  COMMON_CARDS,
  UNCOMMON_CARDS,
  RARE_CARDS,
  STARTER_CARD_IDS,
  getEffectiveCard,
} from './data/cards.js';
import { RELIC_DEFS, RELIC_MAP, OBTAINABLE_RELICS } from './data/relics.js';
import { ENEMY_MAP, ENCOUNTER_POOLS } from './data/enemies.js';
import { EVENT_DEFS, EVENT_MAP } from './data/events.js';
import { generateMap, getAvailableNodes, ACT1_BOSS_FLOOR, ACT2_BOSS_FLOOR } from './map.js';

export const PHASE_MIN = -3;
export const PHASE_MAX = 3;
export const MAX_HAND_SIZE = 10;
export const BASE_CHORD_BLOCK = 4;
export const BASE_CHORD_DAMAGE = 3;
export const BASE_SHATTER_DAMAGE = 7;
export const BASE_SHATTER_RECOIL = 4;

// Trigger resolution safety limits (FIFO breadth-first queue)
export const MAX_EFFECT_STEPS = 120;
export const MAX_TRIGGER_DEPTH = 14;
export const MAX_SOURCE_FIRES = 10;

// === Pure Helpers ===

export function getStatus(actor, id) {
  return actor?.statuses?.[id] || 0;
}

export function setStatusRaw(actor, id, value) {
  if (!actor.statuses) actor.statuses = {};
  const def = STATUS_MAP[id];
  if (value === 0 || (!def?.allowNegative && value < 0)) {
    delete actor.statuses[id];
  } else {
    actor.statuses[id] = value;
  }
}

export function hasRelicModifier(state, key) {
  let sum = 0;
  for (const r of state.relics) {
    const def = RELIC_MAP[r.id];
    if (def?.modifiers && typeof def.modifiers[key] === 'number') {
      sum += def.modifiers[key];
    }
  }
  return sum;
}

export function getCardDef(cardInstance) {
  const base = CARD_MAP[cardInstance.defId];
  return base ? getEffectiveCard(base, !!cardInstance.upgraded) : null;
}

export function createCardInstance(state, defId, upgraded = false) {
  const uid = state.nextUid++;
  return { uid, defId, upgraded: !!upgraded };
}

export function getStarterRelicId() {
  const starter = RELIC_DEFS.find((r) => r.rarity === 'starter');
  return starter ? starter.id : RELIC_DEFS[0].id;
}

function getRng(state) {
  return SeededRNG.fromState(state.rngState);
}

function saveRng(state, rng) {
  state.rngState = rng.getState();
}

function pushEvent(state, evt, opts) {
  if (opts?.recordEvents !== false && state.combat && Array.isArray(state.combat.events)) {
    state.combat.events.push(evt);
  }
}

// === Formula Calculation (Single Source of Truth for Preview & Execution) ===

export function calcAttackDamage({
  base,
  attacker,
  defender,
  isAttack = true,
  extraFlat = 0,
  extraLabel = null,
}) {
  const steps = [];
  let val = base;
  steps.push({ label: '기본', op: '=', value: base, subtotal: val });

  if (isAttack && attacker) {
    const str = getStatus(attacker, 'strength');
    if (str !== 0) {
      val += str;
      steps.push({ label: '힘', op: str >= 0 ? '+' : '-', value: Math.abs(str), subtotal: val });
    }
    const overtone = getStatus(attacker, 'overtone');
    if (overtone > 0) {
      val += overtone;
      steps.push({ label: '배음', op: '+', value: overtone, subtotal: val });
    }
  }

  if (extraFlat !== 0) {
    val += extraFlat;
    steps.push({
      label: extraLabel || '추가',
      op: extraFlat >= 0 ? '+' : '-',
      value: Math.abs(extraFlat),
      subtotal: val,
    });
  }

  if (isAttack && attacker && getStatus(attacker, 'weak') > 0) {
    val = Math.floor(val * 0.75);
    steps.push({ label: '약화', op: '×', factor: 0.75, subtotal: val });
  }

  if (isAttack && defender && getStatus(defender, 'vulnerable') > 0) {
    val = Math.floor(val * 1.5);
    steps.push({ label: '취약', op: '×', factor: 1.5, subtotal: val });
  }

  const final = Math.max(0, Math.floor(val));
  const text = formatFormulaSteps(steps, final);
  return { final, steps, text };
}

export function calcBlock({
  base,
  actor,
  fromCard = true,
  extraFlat = 0,
  extraLabel = null,
}) {
  const steps = [];
  let val = base;
  steps.push({ label: '기본', op: '=', value: base, subtotal: val });

  if (fromCard && actor) {
    const dex = getStatus(actor, 'dexterity');
    if (dex !== 0) {
      val += dex;
      steps.push({ label: '민첩', op: dex >= 0 ? '+' : '-', value: Math.abs(dex), subtotal: val });
    }
  }

  if (extraFlat !== 0) {
    val += extraFlat;
    steps.push({
      label: extraLabel || '추가',
      op: extraFlat >= 0 ? '+' : '-',
      value: Math.abs(extraFlat),
      subtotal: val,
    });
  }

  if (fromCard && actor && getStatus(actor, 'frail') > 0) {
    val = Math.floor(val * 0.75);
    steps.push({ label: '손상', op: '×', factor: 0.75, subtotal: val });
  }

  const final = Math.max(0, Math.floor(val));
  const text = formatFormulaSteps(steps, final);
  return { final, steps, text };
}

export function formatFormulaSteps(steps, final) {
  if (!steps.length) return String(final);
  let out = `${steps[0].value}`;
  for (let i = 1; i < steps.length; i++) {
    const s = steps[i];
    if (s.op === '×') {
      out += `, ${s.label} ×${s.factor} = ${s.subtotal}`;
    } else {
      out += ` ${s.op} ${s.label} ${s.value} = ${s.subtotal}`;
    }
  }
  if (final !== steps[steps.length - 1].subtotal) {
    out += ` → ${final}`;
  }
  return out;
}

export function computePhaseOutcome(currentPhase, delta, mode = 'shift', locked = false) {
  if (locked || (mode === 'shift' && delta === 0)) {
    return { from: currentPhase, to: currentPhase, rawTo: currentPhase, kind: 'none', locked: !!locked };
  }
  let rawTo = currentPhase;
  if (mode === 'shift') {
    rawTo = currentPhase + delta;
  } else if (mode === 'set') {
    rawTo = delta;
  } else if (mode === 'towardZero') {
    const amt = Math.abs(delta);
    if (currentPhase > 0) rawTo = Math.max(0, currentPhase - amt);
    else if (currentPhase < 0) rawTo = Math.min(0, currentPhase + amt);
    else rawTo = 0;
  } else if (mode === 'mirror') {
    rawTo = -currentPhase;
  }

  if (rawTo === currentPhase) {
    return { from: currentPhase, to: currentPhase, rawTo, kind: 'none', locked: false };
  }
  if (rawTo > PHASE_MAX || rawTo < PHASE_MIN) {
    return { from: currentPhase, to: 0, rawTo, kind: 'shatter', locked: false };
  }
  const crossedZero =
    currentPhase !== 0 &&
    (rawTo === 0 || Math.sign(currentPhase) !== Math.sign(rawTo));
  return {
    from: currentPhase,
    to: rawTo,
    rawTo,
    kind: crossedZero ? 'chord' : 'shift',
    locked: false,
  };
}

export function previewCardPhase(state, cardInstance) {
  const combat = state.combat;
  if (!combat) return { from: 0, to: 0, rawTo: 0, kind: 'none', locked: false };
  const def = getCardDef(cardInstance);
  if (!def) return { from: combat.phase, to: combat.phase, rawTo: combat.phase, kind: 'none', locked: false };
  const locked = getStatus(state.player, 'phaseLock') > 0;
  const phaseOp = def.effects.find(
    (e) =>
      e.op === 'shiftPhase' ||
      e.op === 'setPhase' ||
      e.op === 'shiftPhaseTowardZero' ||
      e.op === 'mirrorPhase'
  );
  if (!phaseOp) return { from: combat.phase, to: combat.phase, rawTo: combat.phase, kind: 'none', locked };
  if (phaseOp.op === 'shiftPhase') return computePhaseOutcome(combat.phase, phaseOp.delta, 'shift', locked);
  if (phaseOp.op === 'setPhase') return computePhaseOutcome(combat.phase, phaseOp.value, 'set', locked);
  if (phaseOp.op === 'shiftPhaseTowardZero') return computePhaseOutcome(combat.phase, phaseOp.amount, 'towardZero', locked);
  if (phaseOp.op === 'mirrorPhase') return computePhaseOutcome(combat.phase, 0, 'mirror', locked);
  return { from: combat.phase, to: combat.phase, rawTo: combat.phase, kind: 'none', locked };
}

export function computeCardOpValues(state, op, defender = null) {
  const combat = state.combat;
  const phase = combat ? combat.phase : 0;
  const absP = Math.abs(phase);
  const chords = combat ? combat.chordsThisCombat : 0;

  if (op.op === 'damage') {
    let extraFlat = 0;
    let extraLabel = null;
    if (op.bonusIfAbsPhaseAtLeast && absP >= op.bonusIfAbsPhaseAtLeast.min) {
      extraFlat += op.bonusIfAbsPhaseAtLeast.bonus;
      extraLabel = `공명(|위상|≥${op.bonusIfAbsPhaseAtLeast.min})`;
    }
    if (op.scaleByAbsPhase) {
      extraFlat += op.scaleByAbsPhase * absP;
      extraLabel = `진폭(${op.scaleByAbsPhase}×${absP})`;
    }
    if (op.scaleByChords) {
      extraFlat += op.scaleByChords * chords;
      extraLabel = `화음누적(${op.scaleByChords}×${chords})`;
    }
    let hits = op.hits || 1;
    if (op.hitsIfPhaseEquals && phase === op.hitsIfPhaseEquals.eq) {
      hits = op.hitsIfPhaseEquals.hits;
    }
    if (op.hitsBase) {
      hits = op.hitsBase + (op.hitsScaleByAbsPhase || 0) * absP;
    }
    const calc = calcAttackDamage({
      base: op.amount,
      attacker: state.player,
      defender,
      isAttack: op.isAttack !== false,
      extraFlat,
      extraLabel,
    });
    return { ...calc, hits, base: op.amount, bonusActive: extraFlat > 0 };
  }

  if (op.op === 'block') {
    let extraFlat = 0;
    let extraLabel = null;
    if (op.bonusIfPhaseAtMost && phase <= op.bonusIfPhaseAtMost.max) {
      extraFlat += op.bonusIfPhaseAtMost.bonus;
      extraLabel = `저음(위상≤${op.bonusIfPhaseAtMost.max})`;
    }
    if (op.bonusIfPhaseEquals && phase === op.bonusIfPhaseEquals.eq) {
      extraFlat += op.bonusIfPhaseEquals.bonus;
      extraLabel = `정적(위상=${op.bonusIfPhaseEquals.eq})`;
    }
    if (op.bonusIfAbsPhaseAtLeast && absP >= op.bonusIfAbsPhaseAtLeast.min) {
      extraFlat += op.bonusIfAbsPhaseAtLeast.bonus;
      extraLabel = `공명(|위상|≥${op.bonusIfAbsPhaseAtLeast.min})`;
    }
    if (op.scaleByAbsPhase) {
      extraFlat += op.scaleByAbsPhase * absP;
      extraLabel = `진폭(${op.scaleByAbsPhase}×${absP})`;
    }
    const calc = calcBlock({
      base: op.amount,
      actor: state.player,
      fromCard: op.fromCard !== false,
      extraFlat,
      extraLabel,
    });
    return { ...calc, base: op.amount, bonusActive: extraFlat > 0 };
  }

  return null;
}

export function previewChordValues(state) {
  const harm = getStatus(state.player, 'harmonic');
  const block = calcBlock({ base: BASE_CHORD_BLOCK, actor: state.player, fromCard: false, extraFlat: harm, extraLabel: '화음 증폭' });
  const dmg = calcAttackDamage({ base: BASE_CHORD_DAMAGE, attacker: state.player, defender: null, isAttack: false, extraFlat: harm, extraLabel: '화음 증폭' });
  return { block, dmg, harmonic: harm };
}

export function previewShatterValues(state) {
  const boost = getStatus(state.player, 'shatterBoost');
  const guard = getStatus(state.player, 'shatterGuard');
  const dmg = calcAttackDamage({ base: BASE_SHATTER_DAMAGE, attacker: state.player, defender: null, isAttack: false, extraFlat: boost, extraLabel: '파열 증폭' });
  const recoil = guard > 0 ? 0 : BASE_SHATTER_RECOIL;
  return { dmg, recoil, guardActive: guard > 0, boost };
}

export function previewEnemyIntent(state, enemy) {
  const def = ENEMY_MAP[enemy.defId];
  const move = def.moves[enemy.intentIndex % def.moves.length];
  const hits = [];
  let totalDamage = 0;
  let totalBlock = 0;
  let phaseShift = 0;
  const extras = [];

  for (const op of move.effects) {
    if (op.op === 'damage' && op.target === 'player') {
      const n = op.hits || 1;
      for (let i = 0; i < n; i++) {
        const calc = calcAttackDamage({
          base: op.amount,
          attacker: enemy,
          defender: state.player,
          isAttack: op.isAttack !== false,
        });
        hits.push(calc);
        totalDamage += calc.final;
      }
    } else if (op.op === 'block' && op.target === 'self') {
      const calc = calcBlock({ base: op.amount, actor: enemy, fromCard: false });
      totalBlock += calc.final;
    } else if (op.op === 'shiftPhase') {
      phaseShift += op.delta;
    } else if (op.op === 'addStatus') {
      const st = STATUS_MAP[op.status];
      if (st) extras.push(`${op.target === 'self' ? '' : '플레이어 '}${st.name} ${op.amount >= 0 ? '+' : ''}${op.amount}`);
    } else if (op.op === 'heal' && op.target === 'self') {
      extras.push(`회복 ${op.amount}`);
    }
  }

  return {
    name: move.name,
    kind: move.kind,
    hits,
    hitCount: hits.length,
    hitDamage: hits.length ? hits[0].final : 0,
    totalDamage,
    totalBlock,
    phaseShift,
    extras,
  };
}

// === Run Creation & Transitions ===

export function createRun({ seed = 1, recordEvents = true } = {}) {
  const rng = new SeededRNG(seed);
  const map = generateMap(rng);
  const state = {
    version: 1,
    seed,
    rngState: rng.getState(),
    nextUid: 1,
    screen: 'map', // map | combat | reward | shop | rest | event | victory | defeat
    act: 1,
    floor: 0,
    currentNodeId: null,
    visitedNodeIds: [],
    gold: 100,
    shopRemovals: 0,
    player: {
      hp: 72,
      maxHp: 72,
      block: 0,
      statuses: {},
    },
    deck: [],
    relics: [],
    map,
    combat: null,
    reward: null,
    shop: null,
    rest: null,
    event: null,
    recordEvents,
    metrics: {
      offeredCards: {},
      pickedCards: {},
      chords: 0,
      shatters: 0,
      loopBreaks: 0,
      combatsWon: 0,
      combatsTotal: 0,
      totalTurns: 0,
      damageDealt: 0,
      damageTaken: 0,
      killedBy: null,
      deckAtEnd: [],
    },
  };

  for (const id of STARTER_CARD_IDS) {
    state.deck.push(createCardInstance(state, id, false));
  }
  addRelic(state, getStarterRelicId());
  return state;
}

export function addRelic(state, relicId, opts = {}) {
  if (state.relics.some((r) => r.id === relicId)) return false;
  const def = RELIC_MAP[relicId];
  if (!def) return false;
  state.relics.push({
    id: relicId,
    counter: 0,
    usedRun: {},
  });
  if (def.onPickup) {
    for (const op of def.onPickup) {
      executeRunOp(state, op, opts);
    }
  }
  return true;
}

export function addCardToDeck(state, defId, upgraded = false) {
  const card = createCardInstance(state, defId, upgraded);
  state.deck.push(card);
  return card;
}

export function removeCardFromDeck(state, uid) {
  const idx = state.deck.findIndex((c) => c.uid === uid);
  if (idx >= 0) return state.deck.splice(idx, 1)[0];
  return null;
}

export function upgradeCard(state, uid) {
  const card = state.deck.find((c) => c.uid === uid);
  if (!card || card.upgraded) return false;
  card.upgraded = true;
  return true;
}

function executeRunOp(state, op, opts = {}) {
  const rng = getRng(state);
  if (op.op === 'gold') {
    state.gold = Math.max(0, state.gold + op.amount);
  } else if (op.op === 'heal') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + op.amount);
  } else if (op.op === 'healPercent') {
    const amt = Math.max(1, Math.round(state.player.maxHp * op.percent));
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + amt);
  } else if (op.op === 'loseHp') {
    state.player.hp = Math.max(1, state.player.hp - op.amount);
  } else if (op.op === 'addMaxHp') {
    state.player.maxHp += op.amount;
    state.player.hp += op.amount;
  } else if (op.op === 'gainRandomRelic') {
    const pool = OBTAINABLE_RELICS.filter((r) => !state.relics.some((hr) => hr.id === r.id));
    if (pool.length > 0) {
      const picked = rng.pick(pool);
      saveRng(state, rng);
      addRelic(state, picked.id, opts);
      return `유물 획득: ${picked.name}`;
    }
    state.gold += 50;
    saveRng(state, rng);
    return '남은 유물이 없어 골드 +50 획득';
  } else if (op.op === 'gainRandomCard') {
    let pool = COMMON_CARDS;
    if (op.rarity === 'uncommon') pool = UNCOMMON_CARDS;
    else if (op.rarity === 'rare') pool = RARE_CARDS;
    else if (op.rarity === 'uncommonOrRare') pool = [...UNCOMMON_CARDS, ...RARE_CARDS];
    const picked = rng.pick(pool);
    addCardToDeck(state, picked.id, false);
    saveRng(state, rng);
    return `카드 획득: ${picked.name}`;
  } else if (op.op === 'upgradeRandomCards') {
    const candidates = state.deck.filter((c) => !c.upgraded);
    rng.shuffle(candidates);
    const chosen = candidates.slice(0, op.count || 1);
    for (const c of chosen) c.upgraded = true;
    saveRng(state, rng);
    return chosen.length ? `강화: ${chosen.map((c) => getCardDef(c).name).join(', ')}` : '강화할 카드 없음';
  } else if (op.op === 'removeStarterOrWorst') {
    const starters = state.deck.filter((c) => CARD_MAP[c.defId]?.rarity === 'starter' && !c.upgraded);
    const pool = starters.length ? starters : state.deck;
    if (pool.length > 5) {
      const chosen = rng.pick(pool);
      removeCardFromDeck(state, chosen.uid);
      saveRng(state, rng);
      return `제거: ${getCardDef(chosen).name}`;
    }
  } else if (op.op === 'gamble') {
    const won = rng.chance(op.chance);
    saveRng(state, rng);
    const branch = won ? op.win : op.lose;
    const notes = [];
    for (const sub of branch) {
      const res = executeRunOp(state, sub, opts);
      if (res) notes.push(res);
    }
    return `${won ? '성공! ' : '함정! '}${notes.join(' / ')}`;
  }
  saveRng(state, rng);
  return null;
}

export function enterMapNode(state, nodeId, opts = {}) {
  const allowed = getAvailableNodes(state);
  if (!allowed.includes(nodeId)) return false;
  const node = state.map.nodes[nodeId];
  state.currentNodeId = nodeId;
  state.visitedNodeIds.push(nodeId);
  state.floor = node.floor;
  state.act = node.act;
  state.reward = null;
  state.shop = null;
  state.rest = null;
  state.event = null;

  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const pool = chooseEncounterPool(node);
    const rng = getRng(state);
    const encounter = rng.pick(pool);
    saveRng(state, rng);
    startCombat(state, encounter, { nodeType: node.type, ...opts });
  } else if (node.type === 'shop') {
    openShop(state);
  } else if (node.type === 'rest') {
    state.screen = 'rest';
    state.rest = { used: false, healBonus: hasRelicModifier(state, 'restHealBonus') };
  } else if (node.type === 'event') {
    openEvent(state);
  }
  return true;
}

function chooseEncounterPool(node) {
  if (node.type === 'boss') {
    return node.act === 1 ? ENCOUNTER_POOLS.act1Boss : ENCOUNTER_POOLS.act2Boss;
  }
  if (node.type === 'elite') {
    return node.act === 1 ? ENCOUNTER_POOLS.act1Elite : ENCOUNTER_POOLS.act2Elite;
  }
  if (node.floor === 1) return ENCOUNTER_POOLS.act1Easy;
  return node.act === 1 ? ENCOUNTER_POOLS.act1Normal : ENCOUNTER_POOLS.act2Normal;
}

// === Shop ===

function shopPrice(state, base) {
  const disc = Math.min(0.5, hasRelicModifier(state, 'shopDiscount'));
  return Math.max(10, Math.round(base * (1 - disc)));
}

function openShop(state) {
  const rng = getRng(state);
  const cards = [];
  const usedIds = new Set();
  for (let i = 0; i < 5; i++) {
    const roll = rng.next();
    let pool = roll < 0.5 ? COMMON_CARDS : roll < 0.85 ? UNCOMMON_CARDS : RARE_CARDS;
    pool = pool.filter((c) => !usedIds.has(c.id));
    if (!pool.length) pool = COMMON_CARDS;
    const def = rng.pick(pool);
    usedIds.add(def.id);
    const base = def.rarity === 'common' ? 48 : def.rarity === 'uncommon' ? 76 : 132;
    const price = shopPrice(state, base + rng.int(-6, 8));
    cards.push({ defId: def.id, price, sold: false });
  }
  const relicPool = OBTAINABLE_RELICS.filter((r) => !state.relics.some((hr) => hr.id === r.id));
  rng.shuffle(relicPool);
  const relics = relicPool.slice(0, 2).map((r) => {
    const base = r.rarity === 'common' ? 120 : r.rarity === 'uncommon' ? 155 : 195;
    return { id: r.id, price: shopPrice(state, base), sold: false };
  });
  const removePrice = shopPrice(state, 55 + state.shopRemovals * 20);
  const tonicPrice = shopPrice(state, 40);
  saveRng(state, rng);

  state.screen = 'shop';
  state.shop = { cards, relics, removePrice, removed: false, tonicPrice, tonicBought: false };
}

export function buyShopCard(state, index) {
  if (state.screen !== 'shop' || !state.shop) return false;
  const item = state.shop.cards[index];
  if (!item || item.sold || state.gold < item.price) return false;
  state.gold -= item.price;
  item.sold = true;
  addCardToDeck(state, item.defId, false);
  return true;
}

export function buyShopRelic(state, index, opts = {}) {
  if (state.screen !== 'shop' || !state.shop) return false;
  const item = state.shop.relics[index];
  if (!item || item.sold || state.gold < item.price) return false;
  state.gold -= item.price;
  item.sold = true;
  addRelic(state, item.id, opts);
  return true;
}

export function buyShopRemove(state, cardUid) {
  if (state.screen !== 'shop' || !state.shop) return false;
  if (state.shop.removed || state.gold < state.shop.removePrice || state.deck.length <= 5) return false;
  const removed = removeCardFromDeck(state, cardUid);
  if (!removed) return false;
  state.gold -= state.shop.removePrice;
  state.shop.removed = true;
  state.shopRemovals++;
  return true;
}

export function buyShopTonic(state) {
  if (state.screen !== 'shop' || !state.shop) return false;
  if (state.shop.tonicBought || state.gold < state.shop.tonicPrice) return false;
  if (state.player.hp >= state.player.maxHp) return false;
  state.gold -= state.shop.tonicPrice;
  state.shop.tonicBought = true;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + Math.round(state.player.maxHp * 0.35));
  return true;
}

export function leaveSubScreen(state) {
  if (state.screen === 'shop' || state.screen === 'rest' || state.screen === 'event' || state.screen === 'reward') {
    state.shop = null;
    state.rest = null;
    state.event = null;
    state.reward = null;
    state.screen = 'map';
    return true;
  }
  return false;
}

// === Rest ===

export function getRestHealAmount(state) {
  return Math.round(state.player.maxHp * 0.32) + hasRelicModifier(state, 'restHealBonus');
}

export function restHeal(state) {
  if (state.screen !== 'rest' || !state.rest || state.rest.used) return false;
  const amt = getRestHealAmount(state);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + amt);
  state.rest.used = true;
  state.rest.result = `체력을 ${amt} 회복했습니다.`;
  return true;
}

export function restUpgrade(state, cardUid) {
  if (state.screen !== 'rest' || !state.rest || state.rest.used) return false;
  if (!upgradeCard(state, cardUid)) return false;
  const card = state.deck.find((c) => c.uid === cardUid);
  state.rest.used = true;
  state.rest.result = `${getCardDef(card).name} 카드를 강화했습니다.`;
  return true;
}

export function restTuneMaxHp(state) {
  if (state.screen !== 'rest' || !state.rest || state.rest.used) return false;
  state.player.maxHp += 5;
  state.player.hp += 5;
  state.rest.used = true;
  state.rest.result = '진자를 조율해 최대 체력이 +5 증가했습니다.';
  return true;
}

// === Events ===

function openEvent(state) {
  const rng = getRng(state);
  const def = rng.pick(EVENT_DEFS);
  saveRng(state, rng);
  state.screen = 'event';
  state.event = { id: def.id, resolved: false, outcomeText: null };
}

export function chooseEventOption(state, index, opts = {}) {
  if (state.screen !== 'event' || !state.event || state.event.resolved) return false;
  const def = EVENT_MAP[state.event.id];
  const choice = def?.choices?.[index];
  if (!choice) return false;
  if (choice.requiresGold && state.gold < choice.requiresGold) return false;
  const notes = [];
  for (const op of choice.effects) {
    const res = executeRunOp(state, op, opts);
    if (res) notes.push(res);
  }
  state.event.resolved = true;
  state.event.outcomeText = notes.length ? `${choice.outcome} (${notes.join(', ')})` : choice.outcome;
  return true;
}

// === Combat Lifecycle ===

export function startCombat(state, enemyDefIds, opts = {}) {
  const rng = getRng(state);
  const enemies = enemyDefIds.map((defId, slot) => {
    const def = ENEMY_MAP[defId];
    const hp = rng.int(def.hp[0], def.hp[1]);
    return {
      uid: state.nextUid++,
      slot,
      defId,
      hp,
      maxHp: hp,
      block: 0,
      statuses: def.startStatuses ? { ...def.startStatuses } : {},
      intentIndex: rng.int(0, def.moves.length - 1),
      alive: true,
    };
  });

  const drawPile = rng.shuffle(state.deck.map((c) => ({ ...c })));
  saveRng(state, rng);

  state.player.block = 0;
  state.player.statuses = {};
  for (const r of state.relics) {
    r.usedCombat = {};
    r.usedTurn = {};
    r.counter = r.counter || 0;
  }

  state.combat = {
    nodeType: opts.nodeType || 'combat',
    turn: 0,
    phase: 0,
    energy: 3,
    maxEnergy: 3,
    chordsThisCombat: 0,
    shattersThisCombat: 0,
    drawPile,
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies,
    isPlayerTurn: true,
    ended: false,
    outcome: null, // win | loss
    loopBreaks: 0,
    events: opts.recordEvents !== false && state.recordEvents !== false ? [] : [],
    log: [],
    extraTriggers: opts.extraTriggers ? JSON.parse(JSON.stringify(opts.extraTriggers)) : [],
  };
  state.screen = 'combat';
  state.metrics.combatsTotal++;

  // Fire onCombatStart triggers
  const queue = [];
  enqueueEventTriggers(state, queue, 'onCombatStart', { depth: 0 });
  drainQueue(state, queue, opts);

  beginPlayerTurn(state, opts);
}

function beginPlayerTurn(state, opts = {}) {
  const combat = state.combat;
  if (!combat || combat.ended) return;
  combat.turn++;
  combat.isPlayerTurn = true;
  state.metrics.totalTurns++;

  for (const r of state.relics) r.usedTurn = {};
  combat.usedStatusTurn = {};

  if (getStatus(state.player, 'blur') > 0) {
    setStatusRaw(state.player, 'blur', getStatus(state.player, 'blur') - 1);
  } else {
    state.player.block = 0;
  }

  combat.energy = combat.maxEnergy;

  pushEvent(state, { type: 'turn_start', turn: combat.turn }, opts);

  const queue = [];
  enqueueEventTriggers(state, queue, 'onPlayerTurnStart', { depth: 0, turn: combat.turn });
  enqueueEventTriggers(state, queue, 'onActorTurnStart', { depth: 0, actor: 'player' });
  drainQueue(state, queue, opts);

  drawCards(state, 5, opts, { depth: 0 });
}

export function drawCards(state, count, opts = {}, ctx = { depth: 0 }) {
  const combat = state.combat;
  if (!combat || combat.ended || count <= 0) return 0;
  let drawn = 0;
  const rng = getRng(state);

  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= MAX_HAND_SIZE) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = rng.shuffle(combat.discardPile.splice(0));
      saveRng(state, rng);
      pushEvent(state, { type: 'shuffle' }, opts);
      const q = [];
      enqueueEventTriggers(state, q, 'onShuffle', { depth: (ctx.depth || 0) + 1 });
      drainQueue(state, q, opts, ctx.tracker);
    }
    const card = combat.drawPile.pop();
    if (!card) break;
    combat.hand.push(card);
    drawn++;
    pushEvent(state, { type: 'card_draw', uid: card.uid, defId: card.defId }, opts);
    if (ctx.tracker) {
      const q = [];
      enqueueEventTriggers(state, q, 'onCardDrawn', { depth: (ctx.depth || 0) + 1, card });
      drainQueue(state, q, opts, ctx.tracker);
    }
  }
  saveRng(state, rng);
  return drawn;
}

function makeTracker() {
  return { steps: 0, fires: {}, broken: false };
}

function matchesTriggerCondition(state, trig, payload, sourceState) {
  if (trig.perRunLimit && (sourceState.usedRun?.[trig.key] || 0) >= trig.perRunLimit) return false;
  if (trig.perCombatLimit && (sourceState.usedCombat?.[trig.key] || 0) >= trig.perCombatLimit) return false;
  if (trig.perTurnLimit && (sourceState.usedTurn?.[trig.key] || 0) >= trig.perTurnLimit) return false;
  if (trig.whenCardType && payload.cardType !== trig.whenCardType) return false;
  if (trig.whenTurnIn && !trig.whenTurnIn.includes(state.combat.turn)) return false;
  if (trig.whenAbsPhaseAtLeast !== undefined && Math.abs(state.combat.phase) < trig.whenAbsPhaseAtLeast) return false;
  if (trig.onlyWhenPlayer && payload.actor !== 'player') return false;
  return true;
}

function markTriggerUsed(trig, sourceState) {
  if (trig.perRunLimit) {
    sourceState.usedRun = sourceState.usedRun || {};
    sourceState.usedRun[trig.key] = (sourceState.usedRun[trig.key] || 0) + 1;
  }
  if (trig.perCombatLimit) {
    sourceState.usedCombat = sourceState.usedCombat || {};
    sourceState.usedCombat[trig.key] = (sourceState.usedCombat[trig.key] || 0) + 1;
  }
  if (trig.perTurnLimit) {
    sourceState.usedTurn = sourceState.usedTurn || {};
    sourceState.usedTurn[trig.key] = (sourceState.usedTurn[trig.key] || 0) + 1;
  }
}

function enqueueEventTriggers(state, queue, eventType, payload = {}) {
  const combat = state.combat;
  if (!combat || (combat.ended && eventType !== 'onCombatEnd')) return;
  const depth = (payload.depth || 0) + 1;

  // Priority 1: Player relics (in acquisition order)
  for (const r of state.relics) {
    const def = RELIC_MAP[r.id];
    if (!def?.triggers) continue;
    for (let idx = 0; idx < def.triggers.length; idx++) {
      const trig = def.triggers[idx];
      if (trig.event !== eventType) continue;
      const keyed = { ...trig, key: `${r.id}:${idx}` };
      if (!matchesTriggerCondition(state, keyed, payload, r)) continue;
      if (trig.everyCount) {
        r.counter = (r.counter || 0) + 1;
        if (r.counter % trig.everyCount !== 0) continue;
      }
      markTriggerUsed(keyed, r);
      queue.push({
        sourceKey: `relic:${r.id}:${idx}`,
        sourceLabel: def.name,
        eventType,
        owner: 'player',
        sourceActor: payload.sourceActor || null,
        effects: trig.effects,
        depth,
      });
    }
  }

  // Priority 2: Player statuses (in canonical STATUS_ORDER)
  const isActorScopedEvent =
    eventType === 'onActorTurnStart' ||
    eventType === 'onActorTurnEnd' ||
    eventType === 'onAttackHitTaken' ||
    eventType === 'onBlockGained' ||
    eventType === 'onHpLost';
  if (!isActorScopedEvent || payload.actor === 'player') {
    for (const statusId of STATUS_ORDER) {
      const stacks = getStatus(state.player, statusId);
      if (!stacks) continue;
      const def = STATUS_MAP[statusId];
      if (!def?.triggers) continue;
      for (let idx = 0; idx < def.triggers.length; idx++) {
        const trig = def.triggers[idx];
        if (trig.event !== eventType) continue;
        const keyed = { ...trig, key: `p:${statusId}:${idx}` };
        combat.usedStatusTurn = combat.usedStatusTurn || {};
        const pseudoState = { usedTurn: combat.usedStatusTurn };
        if (!matchesTriggerCondition(state, keyed, payload, pseudoState)) continue;
        markTriggerUsed(keyed, pseudoState);
        queue.push({
          sourceKey: `pStatus:${statusId}:${idx}`,
          sourceLabel: def.name,
          eventType,
          owner: 'player',
          ownerStatus: statusId,
          sourceActor: payload.sourceActor || null,
          effects: trig.effects,
          depth,
        });
      }
    }
  }

  // Priority 3: Enemy statuses (in enemy slot order, canonical STATUS_ORDER)
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    if (isActorScopedEvent && payload.actor !== enemy.uid) continue;

    for (const statusId of STATUS_ORDER) {
      const stacks = getStatus(enemy, statusId);
      if (!stacks) continue;
      const def = STATUS_MAP[statusId];
      if (!def?.triggers) continue;
      for (let idx = 0; idx < def.triggers.length; idx++) {
        const trig = def.triggers[idx];
        if (trig.event !== eventType) continue;
        queue.push({
          sourceKey: `eStatus:${enemy.uid}:${statusId}:${idx}`,
          sourceLabel: `${ENEMY_MAP[enemy.defId].name}·${def.name}`,
          eventType,
          owner: enemy.uid,
          ownerStatus: statusId,
          sourceActor: payload.sourceActor || null,
          effects: trig.effects,
          depth,
        });
      }
    }
  }

  // Priority 4: Extra data-driven triggers (used by sandbox / loop verification tests)
  if (combat.extraTriggers && combat.extraTriggers.length > 0) {
    for (let idx = 0; idx < combat.extraTriggers.length; idx++) {
      const trig = combat.extraTriggers[idx];
      if (trig.event !== eventType) continue;
      if (trig.actor && payload.actor !== trig.actor) continue;
      queue.push({
        sourceKey: `extra:${trig.id || idx}`,
        sourceLabel: trig.label || '특수 규칙',
        eventType,
        owner: trig.owner || 'player',
        sourceActor: payload.sourceActor || null,
        effects: trig.effects,
        depth,
      });
    }
  }
}

function drainQueue(state, queue, opts = {}, existingTracker = null) {
  const combat = state.combat;
  if (!combat) return;
  const tracker = existingTracker || makeTracker();
  const allowEnded = !!opts.allowEnded;

  while (queue.length > 0 && (!combat.ended || allowEnded)) {
    const item = queue.shift();

    if (tracker.broken) break;
    tracker.steps++;
    const fireKey = `${item.sourceKey}::${item.eventType}`;
    tracker.fires[fireKey] = (tracker.fires[fireKey] || 0) + 1;

    if (
      tracker.steps > MAX_EFFECT_STEPS ||
      (item.depth || 0) > MAX_TRIGGER_DEPTH ||
      tracker.fires[fireKey] > MAX_SOURCE_FIRES
    ) {
      tracker.broken = true;
      combat.loopBreaks++;
      state.metrics.loopBreaks++;
      pushEvent(
        state,
        {
          type: 'loop_broken',
          source: item.sourceLabel,
          event: item.eventType,
          steps: tracker.steps,
          depth: item.depth || 0,
        },
        opts
      );
      queue.length = 0;
      break;
    }

    if (item.kind === 'op') {
      executeOp(state, item.op, item, queue, opts, tracker);
    } else if (item.effects) {
      for (const op of item.effects) {
        if ((combat.ended && !allowEnded) || tracker.broken) break;
        executeOp(state, op, item, queue, opts, tracker);
      }
    }

    if (!allowEnded) {
      const hasPendingLethal = queue.some((q) => q.eventType === 'onLethal');
      if (!hasPendingLethal) checkCombatEnd(state, opts);
    }
  }
}

function resolveActor(state, ref) {
  if (ref === 'player') return { kind: 'player', actor: state.player };
  const e = state.combat?.enemies.find((x) => x.uid === ref && x.alive);
  if (e) return { kind: 'enemy', actor: e };
  return null;
}

function resolveTargets(state, targetSpec, item) {
  const combat = state.combat;
  if (targetSpec === 'player') return [{ kind: 'player', actor: state.player }];
  if (targetSpec === 'owner') return resolveActor(state, item.owner) ? [resolveActor(state, item.owner)] : [];
  if (targetSpec === 'self') return resolveActor(state, item.owner) ? [resolveActor(state, item.owner)] : [];
  if (targetSpec === 'source') {
    if (!item.sourceActor) return [];
    const r = resolveActor(state, item.sourceActor);
    return r ? [r] : [];
  }
  if (targetSpec === 'target') {
    const t = combat.enemies.find((e) => e.uid === item.targetUid && e.alive);
    if (t) return [{ kind: 'enemy', actor: t }];
    const first = combat.enemies.find((e) => e.alive);
    return first ? [{ kind: 'enemy', actor: first }] : [];
  }
  if (targetSpec === 'allEnemies') {
    return combat.enemies.filter((e) => e.alive).map((e) => ({ kind: 'enemy', actor: e }));
  }
  if (targetSpec === 'randomEnemy') {
    const alive = combat.enemies.filter((e) => e.alive);
    if (!alive.length) return [];
    const rng = getRng(state);
    const chosen = rng.pick(alive);
    saveRng(state, rng);
    return [{ kind: 'enemy', actor: chosen }];
  }
  return [];
}

function getOpAmount(state, op, item) {
  let amt = op.amount ?? 0;
  if (op.amountFromStatus) {
    const ownerRef = resolveActor(state, item.owner);
    amt = ownerRef ? getStatus(ownerRef.actor, op.amountFromStatus) : 0;
  }
  if (op.scale) amt *= op.scale;
  return amt;
}

function executeOp(state, op, item, queue, opts, tracker) {
  const combat = state.combat;
  if (!combat || (combat.ended && !opts?.allowEnded)) return;

  const ownerRef = resolveActor(state, item.owner);
  const attackerActor = ownerRef?.actor || null;
  const attackerKind = ownerRef?.kind || 'player';
  const depth = item.depth || 0;

  if (op.op === 'damage') {
    const targets = resolveTargets(state, op.target, item);
    if (!targets.length) return;
    let computed = null;
    if (attackerKind === 'player' && op.fromCard) {
      computed = computeCardOpValues(state, op, null);
    }
    const baseHits = computed ? computed.hits : op.hits || 1;
    const baseAmt = op.amountFromStatus ? getOpAmount(state, op, item) : op.amount;
    if (baseAmt <= 0 && op.amountFromStatus) return;

    for (let h = 0; h < baseHits; h++) {
      for (const tgt of targets) {
        if (combat.ended) return;
        if (tgt.kind === 'enemy' && !tgt.actor.alive) continue;

        let extraFlat = 0;
        let extraLabel = null;
        if (attackerKind === 'player' && op.fromCard) {
          const phase = combat.phase;
          const absP = Math.abs(phase);
          if (op.bonusIfAbsPhaseAtLeast && absP >= op.bonusIfAbsPhaseAtLeast.min) {
            extraFlat += op.bonusIfAbsPhaseAtLeast.bonus;
            extraLabel = `공명(|위상|≥${op.bonusIfAbsPhaseAtLeast.min})`;
          }
          if (op.scaleByAbsPhase) {
            extraFlat += op.scaleByAbsPhase * absP;
            extraLabel = `진폭(${op.scaleByAbsPhase}×${absP})`;
          }
          if (op.scaleByChords) {
            extraFlat += op.scaleByChords * combat.chordsThisCombat;
            extraLabel = `화음누적(${op.scaleByChords}×${combat.chordsThisCombat})`;
          }
        }
        const calc = calcAttackDamage({
          base: baseAmt,
          attacker: attackerActor,
          defender: tgt.actor,
          isAttack: op.isAttack !== false,
          extraFlat,
          extraLabel,
        });

        applyDamage(
          state,
          tgt,
          calc.final,
          {
            isAttack: op.isAttack !== false,
            sourceActor: item.owner,
            reason: op.reason || item.sourceLabel || '피해',
            formula: calc.text,
            depth,
            queue,
          },
          opts
        );
      }
    }

    // Consume overtone once after an attack card op completes all its hits
    if (op.isAttack !== false && attackerKind === 'player' && op.fromCard && getStatus(state.player, 'overtone') > 0) {
      setStatusRaw(state.player, 'overtone', 0);
    }
    return;
  }

  if (op.op === 'block') {
    const targets = resolveTargets(state, op.target, item);
    const amt = op.amountFromStatus ? getOpAmount(state, op, item) : op.amount;
    if (amt <= 0 && op.amountFromStatus) return;

    for (const tgt of targets) {
      let calc;
      if (tgt.kind === 'player' && op.fromCard) {
        calc = computeCardOpValues(state, op, null);
      } else {
        calc = calcBlock({ base: amt, actor: tgt.actor, fromCard: !!op.fromCard });
      }
      if (calc.final <= 0) continue;
      tgt.actor.block += calc.final;
      pushEvent(
        state,
        {
          type: 'block',
          target: tgt.kind === 'player' ? 'player' : tgt.actor.uid,
          amount: calc.final,
          formula: calc.text,
          reason: op.reason || item.sourceLabel || '방어',
        },
        opts
      );
      enqueueEventTriggers(state, queue, 'onBlockGained', {
        actor: tgt.kind === 'player' ? 'player' : tgt.actor.uid,
        amount: calc.final,
        fromCard: !!op.fromCard,
        depth,
      });
    }
    return;
  }

  if (op.op === 'addStatus') {
    const targets = resolveTargets(state, op.target, item);
    const amt = op.amountFromStatus ? getOpAmount(state, op, item) : op.amount;
    if (amt === 0) return;
    for (const tgt of targets) {
      applyStatus(state, tgt, op.status, amt, opts, item.sourceLabel);
    }
    return;
  }

  if (op.op === 'clearStatus') {
    const targets = resolveTargets(state, op.target, item);
    for (const tgt of targets) {
      setStatusRaw(tgt.actor, op.status, 0);
    }
    return;
  }

  if (op.op === 'cleanseDebuffs') {
    const targets = resolveTargets(state, op.target, item);
    for (const tgt of targets) {
      for (const sId of ['vulnerable', 'weak', 'frail']) {
        setStatusRaw(tgt.actor, sId, 0);
      }
    }
    return;
  }

  if (op.op === 'heal') {
    const targets = resolveTargets(state, op.target, item);
    for (const tgt of targets) {
      const gained = Math.min(tgt.actor.maxHp - tgt.actor.hp, op.amount);
      if (gained > 0) {
        tgt.actor.hp += gained;
        pushEvent(state, { type: 'heal', target: tgt.kind === 'player' ? 'player' : tgt.actor.uid, amount: gained }, opts);
      }
    }
    return;
  }

  if (op.op === 'revivePercent') {
    const healTo = Math.max(1, Math.round(state.player.maxHp * op.percent));
    state.player.hp = healTo;
    combat.ended = false;
    combat.outcome = null;
    pushEvent(state, { type: 'revive', amount: healTo, reason: item.sourceLabel }, opts);
    return;
  }

  if (op.op === 'draw') {
    const amt = op.amountFromStatus ? getOpAmount(state, op, item) : op.amount;
    drawCards(state, amt, opts, { depth, tracker });
    return;
  }

  if (op.op === 'drawIfAbsPhaseAtLeast') {
    if (Math.abs(combat.phase) >= op.min) {
      drawCards(state, op.amount, opts, { depth, tracker });
    }
    return;
  }

  if (op.op === 'gainEnergy') {
    const amt = op.amountFromStatus ? getOpAmount(state, op, item) : op.amount;
    combat.energy += amt;
    pushEvent(state, { type: 'energy', amount: amt, reason: item.sourceLabel }, opts);
    return;
  }

  if (op.op === 'gainEnergyIfAbsPhaseAtMost') {
    if (Math.abs(combat.phase) <= op.max) {
      combat.energy += op.amount;
      pushEvent(state, { type: 'energy', amount: op.amount, reason: item.sourceLabel }, opts);
    }
    return;
  }

  if (op.op === 'gainEnergyIfAbsPhaseAtLeast') {
    if (Math.abs(combat.phase) >= op.min) {
      combat.energy += op.amount;
      pushEvent(state, { type: 'energy', amount: op.amount, reason: item.sourceLabel }, opts);
    }
    return;
  }

  if (op.op === 'shiftPhase') {
    applyPhaseChange(state, op.delta, 'shift', queue, opts, depth);
    return;
  }
  if (op.op === 'setPhase') {
    applyPhaseChange(state, op.value, 'set', queue, opts, depth);
    return;
  }
  if (op.op === 'shiftPhaseTowardZero') {
    applyPhaseChange(state, op.amount, 'towardZero', queue, opts, depth);
    return;
  }
  if (op.op === 'mirrorPhase') {
    applyPhaseChange(state, 0, 'mirror', queue, opts, depth);
    return;
  }
  if (op.op === 'triggerChord') {
    const times = op.times || 1;
    for (let i = 0; i < times; i++) {
      triggerChord(state, queue, opts, depth);
    }
    return;
  }
  if (op.op === 'discardRandom') {
    if (combat.hand.length > 0) {
      const rng = getRng(state);
      const idx = rng.int(0, combat.hand.length - 1);
      saveRng(state, rng);
      const [card] = combat.hand.splice(idx, 1);
      combat.discardPile.push(card);
      pushEvent(state, { type: 'card_discard', uid: card.uid }, opts);
    }
  }
}

function applyStatus(state, tgt, statusId, delta, opts, reason = '') {
  const def = STATUS_MAP[statusId];
  if (!def) return;
  if (delta > 0 && def.kind === 'debuff') {
    const art = getStatus(tgt.actor, 'artifact');
    if (art > 0) {
      setStatusRaw(tgt.actor, 'artifact', art - 1);
      pushEvent(
        state,
        { type: 'artifact_block', target: tgt.kind === 'player' ? 'player' : tgt.actor.uid, status: statusId },
        opts
      );
      return;
    }
  }
  const prev = getStatus(tgt.actor, statusId);
  setStatusRaw(tgt.actor, statusId, prev + delta);
  pushEvent(
    state,
    {
      type: 'status',
      target: tgt.kind === 'player' ? 'player' : tgt.actor.uid,
      status: statusId,
      delta,
      total: getStatus(tgt.actor, statusId),
      reason,
    },
    opts
  );
}

function applyDamage(state, tgt, amount, meta, opts) {
  const combat = state.combat;
  const actor = tgt.actor;
  const blocked = Math.min(actor.block, amount);
  const hpLoss = Math.max(0, amount - blocked);
  actor.block -= blocked;
  actor.hp = Math.max(0, actor.hp - hpLoss);

  if (tgt.kind === 'enemy') {
    state.metrics.damageDealt += amount;
  } else {
    state.metrics.damageTaken += hpLoss;
  }

  pushEvent(
    state,
    {
      type: 'damage',
      target: tgt.kind === 'player' ? 'player' : actor.uid,
      amount,
      blocked,
      hpLoss,
      formula: meta.formula,
      reason: meta.reason,
      isAttack: !!meta.isAttack,
    },
    opts
  );

  if (meta.isAttack && meta.sourceActor && meta.queue) {
    enqueueEventTriggers(state, meta.queue, 'onAttackHitTaken', {
      actor: tgt.kind === 'player' ? 'player' : actor.uid,
      sourceActor: meta.sourceActor,
      amount,
      hpLoss,
      depth: meta.depth,
    });
  }

  if (hpLoss > 0 && meta.queue) {
    enqueueEventTriggers(state, meta.queue, 'onHpLost', {
      actor: tgt.kind === 'player' ? 'player' : actor.uid,
      sourceActor: meta.sourceActor,
      amount: hpLoss,
      depth: meta.depth,
    });
  }

  if (tgt.kind === 'enemy' && actor.hp <= 0 && actor.alive) {
    actor.alive = false;
    pushEvent(state, { type: 'enemy_death', uid: actor.uid, defId: actor.defId }, opts);
  }

  if (tgt.kind === 'player' && actor.hp <= 0 && meta.queue) {
    enqueueEventTriggers(state, meta.queue, 'onLethal', { actor: 'player', depth: meta.depth });
  }
}

function applyPhaseChange(state, delta, mode, queue, opts, depth) {
  const combat = state.combat;
  const locked = getStatus(state.player, 'phaseLock') > 0;
  const outcome = computePhaseOutcome(combat.phase, delta, mode, locked);
  if (outcome.locked) {
    pushEvent(state, { type: 'phase_locked', phase: combat.phase }, opts);
    return;
  }
  if (outcome.kind === 'none') return;

  combat.phase = outcome.to;
  pushEvent(
    state,
    {
      type: 'phase',
      from: outcome.from,
      to: outcome.to,
      rawTo: outcome.rawTo,
      kind: outcome.kind,
    },
    opts
  );

  enqueueEventTriggers(state, queue, 'onPhaseChanged', {
    actor: 'player',
    from: outcome.from,
    to: outcome.to,
    depth,
  });

  if (outcome.kind === 'chord') {
    triggerChord(state, queue, opts, depth);
  } else if (outcome.kind === 'shatter') {
    triggerShatter(state, queue, opts, depth);
  }
}

function triggerChord(state, queue, opts, depth) {
  const combat = state.combat;
  combat.chordsThisCombat++;
  state.metrics.chords++;

  const { block, dmg } = previewChordValues(state);
  pushEvent(state, { type: 'chord', block: block.final, damage: dmg.final }, opts);

  state.player.block += block.final;
  pushEvent(
    state,
    { type: 'block', target: 'player', amount: block.final, formula: block.text, reason: '화음' },
    opts
  );
  enqueueEventTriggers(state, queue, 'onBlockGained', { actor: 'player', amount: block.final, fromCard: false, depth });

  for (const e of combat.enemies) {
    if (!e.alive) continue;
    applyDamage(
      state,
      { kind: 'enemy', actor: e },
      dmg.final,
      { isAttack: false, sourceActor: 'player', reason: '화음', formula: dmg.text, depth, queue },
      opts
    );
  }

  enqueueEventTriggers(state, queue, 'onChord', { actor: 'player', depth });
}

function triggerShatter(state, queue, opts, depth) {
  const combat = state.combat;
  combat.shattersThisCombat++;
  state.metrics.shatters++;

  const { dmg, guardActive } = previewShatterValues(state);
  pushEvent(state, { type: 'shatter', damage: dmg.final, recoil: guardActive ? 0 : BASE_SHATTER_RECOIL }, opts);

  for (const e of combat.enemies) {
    if (!e.alive) continue;
    applyDamage(
      state,
      { kind: 'enemy', actor: e },
      dmg.final,
      { isAttack: false, sourceActor: 'player', reason: '파열', formula: dmg.text, depth, queue },
      opts
    );
  }

  if (guardActive) {
    setStatusRaw(state.player, 'shatterGuard', getStatus(state.player, 'shatterGuard') - 1);
    pushEvent(state, { type: 'shatter_guarded' }, opts);
  } else {
    applyDamage(
      state,
      { kind: 'player', actor: state.player },
      BASE_SHATTER_RECOIL,
      { isAttack: false, sourceActor: 'player', reason: '파열 반동', formula: `${BASE_SHATTER_RECOIL}`, depth, queue },
      opts
    );
  }

  enqueueEventTriggers(state, queue, 'onShatter', { actor: 'player', depth });
}

// === Player Actions ===

export function canPlayCard(state, cardUid) {
  const combat = state.combat;
  if (!combat || combat.ended || !combat.isPlayerTurn) return false;
  const card = combat.hand.find((c) => c.uid === cardUid);
  if (!card) return false;
  const def = getCardDef(card);
  return def && combat.energy >= def.cost;
}

export function playCard(state, cardUid, targetUid = null, opts = {}) {
  const combat = state.combat;
  if (!combat || combat.ended || !combat.isPlayerTurn) return false;
  const idx = combat.hand.findIndex((c) => c.uid === cardUid);
  if (idx < 0) return false;
  const card = combat.hand[idx];
  const def = getCardDef(card);
  if (!def || combat.energy < def.cost) return false;

  // Validate single-enemy target
  let resolvedTargetUid = targetUid;
  if (def.target === 'enemy') {
    const alive = combat.enemies.filter((e) => e.alive);
    if (!alive.length) return false;
    if (!resolvedTargetUid || !alive.some((e) => e.uid === resolvedTargetUid)) {
      resolvedTargetUid = alive[0].uid;
    }
  }

  combat.energy -= def.cost;
  combat.hand.splice(idx, 1);

  pushEvent(
    state,
    { type: 'card_play', uid: card.uid, defId: card.defId, upgraded: card.upgraded, targetUid: resolvedTargetUid },
    opts
  );

  const queue = [];
  const cardOps = def.effects.map((e) => ({ ...e, fromCard: true }));
  queue.push({
    sourceKey: `card:${def.id}`,
    sourceLabel: def.name,
    eventType: 'onCardPlay',
    owner: 'player',
    targetUid: resolvedTargetUid,
    effects: cardOps,
    depth: 0,
  });
  enqueueEventTriggers(state, queue, 'onCardPlay', {
    actor: 'player',
    cardType: def.type,
    depth: 0,
  });

  drainQueue(state, queue, opts);

  if (def.exhaust) {
    combat.exhaustPile.push(card);
    pushEvent(state, { type: 'card_exhaust', uid: card.uid, defId: card.defId }, opts);
  } else if (def.type === 'power') {
    combat.exhaustPile.push({ ...card, isPowerPlayed: true });
  } else {
    combat.discardPile.push(card);
  }

  checkCombatEnd(state, opts);
  return true;
}

export function endPlayerTurn(state, opts = {}) {
  const combat = state.combat;
  if (!combat || combat.ended || !combat.isPlayerTurn) return false;
  combat.isPlayerTurn = false;

  // Discard remaining hand
  while (combat.hand.length > 0) {
    combat.discardPile.push(combat.hand.pop());
  }

  // Player end-of-turn status triggers (e.g. plated, echo)
  const pQueue = [];
  enqueueEventTriggers(state, pQueue, 'onActorTurnEnd', { actor: 'player', depth: 0 });
  drainQueue(state, pQueue, opts);

  if (checkCombatEnd(state, opts)) return true;

  // Enemies act in slot order
  for (const enemy of combat.enemies) {
    if (!enemy.alive || combat.ended) continue;
    enemy.block = 0;

    const eStartQ = [];
    enqueueEventTriggers(state, eStartQ, 'onActorTurnStart', { actor: enemy.uid, depth: 0 });
    drainQueue(state, eStartQ, opts);
    if (!enemy.alive || combat.ended) continue;

    const def = ENEMY_MAP[enemy.defId];
    const move = def.moves[enemy.intentIndex % def.moves.length];
    pushEvent(
      state,
      { type: 'enemy_action', uid: enemy.uid, defId: enemy.defId, moveName: move.name, kind: move.kind },
      opts
    );

    const eq = [
      {
        sourceKey: `enemy:${enemy.uid}:${enemy.intentIndex}`,
        sourceLabel: `${def.name}·${move.name}`,
        eventType: 'enemyMove',
        owner: enemy.uid,
        effects: move.effects,
        depth: 0,
      },
    ];
    drainQueue(state, eq, opts);

    if (enemy.alive && !combat.ended) {
      const eEndQ = [];
      enqueueEventTriggers(state, eEndQ, 'onActorTurnEnd', { actor: enemy.uid, depth: 0 });
      drainQueue(state, eEndQ, opts);
      enemy.intentIndex = (enemy.intentIndex + 1) % def.moves.length;
    }

    if (checkCombatEnd(state, opts)) return true;
  }

  // Decay roundEnd debuffs AFTER all enemies have acted so previews stay 100% exact
  decayRoundEndStatuses(state.player);
  for (const enemy of combat.enemies) {
    if (enemy.alive) decayRoundEndStatuses(enemy);
  }

  beginPlayerTurn(state, opts);
  return true;
}

function decayRoundEndStatuses(actor) {
  for (const id of STATUS_ORDER) {
    const def = STATUS_MAP[id];
    if (def?.decay !== 'roundEnd') continue;
    const v = getStatus(actor, id);
    if (v > 0) setStatusRaw(actor, id, v - 1);
  }
}

function checkCombatEnd(state, opts = {}) {
  const combat = state.combat;
  if (!combat || combat.ended) return !!combat?.ended;

  if (state.player.hp <= 0) {
    combat.ended = true;
    combat.outcome = 'loss';
    const lastEnemy = combat.enemies.find((e) => e.alive);
    state.metrics.killedBy = lastEnemy ? lastEnemy.defId : 'recoil';
    state.metrics.deckAtEnd = state.deck.map((c) => c.defId);
    state.screen = 'defeat';
    pushEvent(state, { type: 'combat_end', outcome: 'loss' }, opts);
    return true;
  }

  if (combat.enemies.every((e) => !e.alive)) {
    combat.ended = true;
    combat.outcome = 'win';
    state.metrics.combatsWon++;

    const endQ = [];
    enqueueEventTriggers(state, endQ, 'onCombatEnd', { actor: 'player', depth: 0 });
    drainQueue(state, endQ, { ...opts, allowEnded: true });

    pushEvent(state, { type: 'combat_end', outcome: 'win' }, opts);

    if (opts.skipRewards) return true;

    if (state.floor >= ACT2_BOSS_FLOOR && combat.nodeType === 'boss') {
      state.metrics.deckAtEnd = state.deck.map((c) => c.defId);
      state.screen = 'victory';
      return true;
    }

    buildCombatReward(state, combat.nodeType);
    return true;
  }
  return false;
}

function buildCombatReward(state, nodeType) {
  const rng = getRng(state);
  const goldBase = nodeType === 'boss' ? 65 : nodeType === 'elite' ? 42 : 22;
  const gold = goldBase + rng.int(-4, 8) + hasRelicModifier(state, 'combatGoldBonus');
  state.gold += gold;

  const cards = [];
  const used = new Set();
  for (let i = 0; i < 3; i++) {
    let pool;
    if (nodeType === 'boss') {
      pool = RARE_CARDS;
    } else if (nodeType === 'elite') {
      const r = rng.next();
      pool = r < 0.25 ? COMMON_CARDS : r < 0.72 ? UNCOMMON_CARDS : RARE_CARDS;
    } else {
      const r = rng.next();
      const rareChance = state.act === 1 ? 0.08 : 0.14;
      const uncommonChance = state.act === 1 ? 0.34 : 0.42;
      pool = r < rareChance ? RARE_CARDS : r < rareChance + uncommonChance ? UNCOMMON_CARDS : COMMON_CARDS;
    }
    const avail = pool.filter((c) => !used.has(c.id));
    const chosen = rng.pick(avail.length ? avail : pool);
    used.add(chosen.id);
    cards.push(chosen.id);
    state.metrics.offeredCards[chosen.id] = (state.metrics.offeredCards[chosen.id] || 0) + 1;
  }

  let relicId = null;
  if (nodeType === 'elite' || nodeType === 'boss') {
    const rPool = OBTAINABLE_RELICS.filter((r) => !state.relics.some((hr) => hr.id === r.id));
    if (rPool.length > 0) relicId = rng.pick(rPool).id;
  }

  let actHeal = 0;
  if (nodeType === 'boss' && state.floor === ACT1_BOSS_FLOOR) {
    actHeal = Math.round(state.player.maxHp * 0.35);
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + actHeal);
  }

  saveRng(state, rng);
  state.screen = 'reward';
  state.reward = {
    gold,
    cards,
    cardPicked: false,
    relicId,
    relicTaken: false,
    actHeal,
  };
}

export function pickRewardCard(state, index) {
  if (state.screen !== 'reward' || !state.reward || state.reward.cardPicked) return false;
  const defId = state.reward.cards[index];
  if (!defId) return false;
  addCardToDeck(state, defId, false);
  state.metrics.pickedCards[defId] = (state.metrics.pickedCards[defId] || 0) + 1;
  state.reward.cardPicked = true;
  return true;
}

export function takeRewardRelic(state, opts = {}) {
  if (state.screen !== 'reward' || !state.reward || !state.reward.relicId || state.reward.relicTaken) return false;
  addRelic(state, state.reward.relicId, opts);
  state.reward.relicTaken = true;
  return true;
}

export function serializeState(state) {
  return JSON.stringify(state);
}

export function deserializeState(json) {
  return JSON.parse(json);
}

export function drainCombatEvents(state) {
  if (!state.combat?.events) return [];
  return state.combat.events.splice(0);
}
