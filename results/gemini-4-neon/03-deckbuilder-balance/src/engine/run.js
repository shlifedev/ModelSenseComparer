// Full Run State Machine (Map -> Combat / Shop / Rest / Event -> Reward -> Victory/Defeat).
// Completely serializable at ANY moment (including mid-combat turn) with exact PRNG continuity.
// ZERO card, relic, enemy, or event IDs appear anywhere in this file.

import { createRng, nextInt, pickOne, pickWeighted } from './rng.js';
import { generateSpireMap, ACT1_BOSS_FLOOR, ACT2_BOSS_FLOOR } from './map.js';
import { createCombat, playCard, endPlayerTurn } from './combat.js';

export const STARTING_HP = 76;
export const STARTING_GOLD = 99;

function getRelicSum(run, registry, prop) {
  let total = 0;
  for (let i = 0; i < run.relics.length; i++) {
    const def = registry.relics[run.relics[i]];
    if (def && def.modifiers && typeof def.modifiers[prop] === 'number') {
      total += def.modifiers[prop];
    }
  }
  return total;
}

export function createRun(seed, registry, opts = {}) {
  const rng = createRng(seed);
  const map = generateSpireMap(rng);

  const deck = [];
  let nextCardUid = 1;
  for (let i = 0; i < registry.starterDeck.length; i++) {
    deck.push({
      uid: `deck_${nextCardUid++}`,
      cardId: registry.starterDeck[i],
      upgraded: false,
    });
  }

  const run = {
    version: 1,
    seed: String(seed),
    rng,
    headless: !!opts.headless,
    trackIntentAudit: !!opts.trackIntentAudit,
    phase: 'map', // map | combat | reward | shop | rest | event | victory | defeat
    floor: 0,
    act: 1,
    currentNodeId: null,
    hp: STARTING_HP,
    maxHp: STARTING_HP,
    gold: STARTING_GOLD,
    nextDeckUid: nextCardUid,
    deck,
    relics: registry.starterRelics.slice(),
    seenEvents: [],
    seenRelics: registry.starterRelics.slice(),
    shopRemovals: 0,
    map,
    combat: null,
    reward: null,
    shop: null,
    rest: null,
    event: null,
    stats: {
      combatsWon: 0,
      elitesWon: 0,
      bossesWon: 0,
      cardsOffered: [], // array of cardIds offered in combat rewards
      cardsPickedFromOffer: [], // array of cardIds picked from combat rewards
      cardsPicked: [],  // array of cardIds picked (rewards + shop + events)
      cardsSkipped: [], // array of cardIds offered & not picked
      floorDied: 0,
      turnsTotal: 0,
      crescendosTotal: 0,
    },
  };

  return run;
}

export function getAccessibleNodes(run) {
  if (run.phase !== 'map') return [];
  if (!run.currentNodeId) {
    return run.map.floors[0];
  }
  const cur = run.map.nodeById[run.currentNodeId];
  if (!cur) return [];
  return cur.next.map((id) => run.map.nodeById[id]).filter(Boolean);
}

export function grantRelic(run, relicId, registry) {
  if (!relicId || run.relics.includes(relicId)) return false;
  const def = registry.relics[relicId];
  if (!def) return false;
  run.relics.push(relicId);
  if (!run.seenRelics.includes(relicId)) run.seenRelics.push(relicId);
  // Instant pickup modifiers (e.g. maxHpBonus)
  if (def.onPickup) {
    if (def.onPickup.maxHp) {
      run.maxHp += def.onPickup.maxHp;
      run.hp = Math.min(run.maxHp, run.hp + def.onPickup.maxHp);
    }
    if (def.onPickup.heal) {
      run.hp = Math.min(run.maxHp, run.hp + def.onPickup.heal);
    }
    if (def.onPickup.gold) {
      run.gold += def.onPickup.gold;
    }
  }
  return true;
}

function pickRandomRelic(run, registry, rarities = ['common', 'uncommon', 'rare']) {
  const pool = registry.relicList.filter(
    (r) => rarities.includes(r.rarity) && !run.relics.includes(r.id)
  );
  if (pool.length === 0) return null;
  const picked = pickOne(run.rng, pool);
  return picked ? picked.id : null;
}

function rollCardRewardChoices(run, registry, count = 3, sourceType = 'combat') {
  const collectible = registry.collectibleCards;
  const chosen = [];
  const usedIds = new Set();

  // Rarity weights vary modestly by encounter type; all rarities appear from Floor 1
  const rarityWeights =
    sourceType === 'boss'
      ? { common: 25, uncommon: 40, rare: 35 }
      : sourceType === 'elite'
      ? { common: 45, uncommon: 38, rare: 17 }
      : { common: 58, uncommon: 30, rare: 12 };

  for (let i = 0; i < count; i++) {
    const candidates = collectible.filter((c) => !usedIds.has(c.id));
    if (candidates.length === 0) break;
    const card = pickWeighted(run.rng, candidates, (c) => rarityWeights[c.rarity] || 10);
    usedIds.add(card.id);
    chosen.push({
      cardId: card.id,
      upgraded: false,
    });
    run.stats.cardsOffered.push(card.id);
  }
  return chosen;
}

function pickEncounterEnemies(run, nodeType, registry) {
  const actKey = run.act === 1 ? 'act1' : 'act2';
  if (nodeType === 'boss') {
    const bossPool = registry.encounters[run.floor <= ACT1_BOSS_FLOOR ? 'boss1' : 'boss2'];
    return pickOne(run.rng, bossPool);
  }
  if (nodeType === 'elite') {
    const elitePool = registry.encounters.elite;
    return pickOne(run.rng, elitePool);
  }
  // Early floors (F1, F2) pull from easier Act 1 pool; F3+ from full Act 1 pool; Act 2 from Act 2 pool
  if (run.floor <= 2 && registry.encounters.act1Easy) {
    return pickOne(run.rng, registry.encounters.act1Easy);
  }
  return pickOne(run.rng, registry.encounters[actKey]);
}

export function selectMapNode(run, nodeId, registry) {
  if (run.phase !== 'map') return { ok: false, reason: 'not_on_map' };
  const accessible = getAccessibleNodes(run);
  const node = accessible.find((n) => n.id === nodeId);
  if (!node) return { ok: false, reason: 'node_not_accessible' };

  node.visited = true;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  run.act = node.act;

  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const encounter = pickEncounterEnemies(run, node.type, registry);
    const actScale = node.type === 'elite' && run.act >= 2 ? 1 : 0;
    run.combat = createCombat({
      rng: run.rng,
      registry,
      playerHp: run.hp,
      playerMaxHp: run.maxHp,
      deck: run.deck,
      relics: run.relics,
      enemyIds: encounter.enemies,
      actScale,
      headless: run.headless,
      trackIntentAudit: run.trackIntentAudit,
    });
    run.combat.nodeType = node.type;
    run.combat.encounterName = encounter.name;
    run.phase = 'combat';
    return { ok: true, phase: 'combat' };
  }

  if (node.type === 'shop') {
    enterShop(run, registry);
    return { ok: true, phase: 'shop' };
  }

  if (node.type === 'rest') {
    enterRest(run, registry);
    return { ok: true, phase: 'rest' };
  }

  if (node.type === 'event') {
    enterEvent(run, registry);
    return { ok: true, phase: 'event' };
  }

  return { ok: false, reason: 'unknown_node_type' };
}

export function handleCombatAction(run, action, registry) {
  if (run.phase !== 'combat' || !run.combat) return { ok: false, reason: 'not_in_combat' };

  let res;
  if (action.type === 'play_card') {
    res = playCard(run.combat, action.handIndex, action.targetUid, registry);
  } else if (action.type === 'end_turn') {
    res = endPlayerTurn(run.combat, registry);
  } else {
    return { ok: false, reason: 'unknown_action' };
  }

  // Sync player HP continuously for HUD & mid-combat saves
  run.hp = run.combat.player.hp;

  if (run.combat.result === 'defeat') {
    run.stats.turnsTotal += run.combat.turn;
    run.stats.crescendosTotal += run.combat.stats.crescendos;
    run.stats.floorDied = run.floor;
    run.phase = 'defeat';
    return { ...res, combatEnded: 'defeat' };
  }

  if (run.combat.result === 'victory') {
    run.stats.turnsTotal += run.combat.turn;
    run.stats.crescendosTotal += run.combat.stats.crescendos;
    run.stats.combatsWon++;
    const nodeType = run.combat.nodeType || 'combat';
    if (nodeType === 'elite') run.stats.elitesWon++;
    if (nodeType === 'boss') run.stats.bossesWon++;

    // Final boss defeated -> Victory!
    if (run.floor >= ACT2_BOSS_FLOOR) {
      run.hp = run.combat.player.hp;
      run.gold += run.combat.goldDelta || 0;
      run.phase = 'victory';
      return { ...res, combatEnded: 'victory_run' };
    }

    // Build post-combat rewards
    const baseGold =
      nodeType === 'boss'
        ? nextInt(run.rng, 75, 95)
        : nodeType === 'elite'
        ? nextInt(run.rng, 32, 46)
        : nextInt(run.rng, 16, 26);
    const bonusGold = getRelicSum(run, registry, 'combatGoldBonus');
    const goldGain = baseGold + bonusGold + (run.combat.goldDelta || 0);
    run.gold += goldGain;

    // Act 1 Boss also heals 65% of missing HP before Act 2
    let bossHeal = 0;
    if (nodeType === 'boss' && run.floor === ACT1_BOSS_FLOOR) {
      const missing = run.maxHp - run.hp;
      bossHeal = Math.floor(missing * 0.65);
      run.hp = Math.min(run.maxHp, run.hp + bossHeal);
    }

    const cardChoices = rollCardRewardChoices(run, registry, 3, nodeType);
    let relicChoices = [];
    if (nodeType === 'elite') {
      const rId = pickRandomRelic(run, registry, ['common', 'uncommon', 'rare']);
      if (rId) relicChoices = [rId];
    } else if (nodeType === 'boss') {
      const bossPool = registry.relicList.filter((r) => r.rarity === 'boss' && !run.relics.includes(r.id));
      if (bossPool.length > 0) {
        relicChoices = bossPool.slice(0, 2).map((r) => r.id);
      } else {
        const fallback = pickRandomRelic(run, registry, ['rare', 'uncommon']);
        if (fallback) relicChoices = [fallback];
      }
    }

    run.reward = {
      nodeType,
      goldGain,
      baseGold,
      bonusGold,
      bossHeal,
      cardChoices,
      cardResolved: false,
      relicChoices,
      relicResolved: relicChoices.length === 0,
    };
    run.combat = null;
    run.phase = 'reward';
    return { ...res, combatEnded: 'victory_combat' };
  }

  return res;
}

export function pickRewardCard(run, choiceIndex, registry) {
  if (run.phase !== 'reward' || !run.reward || run.reward.cardResolved) return { ok: false };
  const choices = run.reward.cardChoices;
  if (choiceIndex === -1 || choiceIndex === null || choiceIndex === undefined) {
    // Skip card reward
    for (let i = 0; i < choices.length; i++) {
      run.stats.cardsSkipped.push(choices[i].cardId);
    }
    run.reward.cardResolved = true;
    return { ok: true, skipped: true };
  }
  if (choiceIndex < 0 || choiceIndex >= choices.length) return { ok: false };
  const picked = choices[choiceIndex];
  run.deck.push({
    uid: `deck_${run.nextDeckUid++}`,
    cardId: picked.cardId,
    upgraded: !!picked.upgraded,
  });
  run.stats.cardsPicked.push(picked.cardId);
  run.stats.cardsPickedFromOffer.push(picked.cardId);
  for (let i = 0; i < choices.length; i++) {
    if (i !== choiceIndex) run.stats.cardsSkipped.push(choices[i].cardId);
  }
  run.reward.cardResolved = true;
  return { ok: true, picked };
}

export function pickRewardRelic(run, relicId, registry) {
  if (run.phase !== 'reward' || !run.reward || run.reward.relicResolved) return { ok: false };
  if (!run.reward.relicChoices.includes(relicId)) return { ok: false };
  grantRelic(run, relicId, registry);
  run.reward.relicResolved = true;
  return { ok: true, relicId };
}

export function finishReward(run) {
  if (run.phase !== 'reward' || !run.reward) return { ok: false };
  if (!run.reward.cardResolved) {
    // Auto-skip remaining card reward if user clicks Continue
    for (let i = 0; i < run.reward.cardChoices.length; i++) {
      run.stats.cardsSkipped.push(run.reward.cardChoices[i].cardId);
    }
  }
  run.reward = null;
  run.phase = 'map';
  return { ok: true };
}

function enterShop(run, registry) {
  const discountRate = Math.min(0.5, getRelicSum(run, registry, 'shopDiscount'));
  const saleIndex = nextInt(run.rng, 0, 4);
  const collectible = registry.collectibleCards;
  const used = new Set();
  const cards = [];

  for (let i = 0; i < 5; i++) {
    const pool = collectible.filter((c) => !used.has(c.id));
    if (pool.length === 0) break;
    const card = pickWeighted(run.rng, pool, (c) =>
      c.rarity === 'common' ? 50 : c.rarity === 'uncommon' ? 35 : 15
    );
    used.add(card.id);
    const basePrice =
      card.rarity === 'common'
        ? nextInt(run.rng, 45, 55)
        : card.rarity === 'uncommon'
        ? nextInt(run.rng, 70, 85)
        : nextInt(run.rng, 115, 135);
    const onSale = i === saleIndex;
    let price = basePrice;
    const parts = [`기본 ${basePrice}G`];
    if (onSale) {
      price = Math.floor(price * 0.5);
      parts.push(`특가 ×0.5 = ${price}G`);
    }
    if (discountRate > 0) {
      price = Math.floor(price * (1 - discountRate));
      parts.push(`유물 할인 -${Math.round(discountRate * 100)}% = ${price}G`);
    }
    cards.push({
      cardId: card.id,
      upgraded: false,
      basePrice,
      price,
      onSale,
      priceFormula: parts.join(', '),
      sold: false,
    });
  }

  const relics = [];
  const usedR = new Set(run.relics);
  for (let i = 0; i < 2; i++) {
    const pool = registry.relicList.filter(
      (r) => (r.rarity === 'common' || r.rarity === 'uncommon' || r.rarity === 'rare') && !usedR.has(r.id)
    );
    if (pool.length === 0) break;
    const rel = pickOne(run.rng, pool);
    usedR.add(rel.id);
    const basePrice =
      rel.rarity === 'common' ? 125 : rel.rarity === 'uncommon' ? 165 : 210;
    let price = basePrice;
    const parts = [`기본 ${basePrice}G`];
    if (discountRate > 0) {
      price = Math.floor(price * (1 - discountRate));
      parts.push(`유물 할인 -${Math.round(discountRate * 100)}% = ${price}G`);
    }
    relics.push({
      relicId: rel.id,
      basePrice,
      price,
      priceFormula: parts.join(', '),
      sold: false,
    });
  }

  const removeBase = 75 + run.shopRemovals * 25;
  const removePrice = discountRate > 0 ? Math.floor(removeBase * (1 - discountRate)) : removeBase;
  const removeFormula =
    `기본 75G${run.shopRemovals > 0 ? ` + 이전 제거 ${run.shopRemovals}회 × 25G = ${removeBase}G` : ''}` +
    (discountRate > 0 ? `, 유물 할인 -${Math.round(discountRate * 100)}% = ${removePrice}G` : '');

  run.shop = {
    cards,
    relics,
    removePrice,
    removeFormula,
    removedUsed: false,
  };
  run.phase = 'shop';
}

export function shopBuyCard(run, index) {
  if (run.phase !== 'shop' || !run.shop) return { ok: false };
  const item = run.shop.cards[index];
  if (!item || item.sold || run.gold < item.price) return { ok: false };
  run.gold -= item.price;
  item.sold = true;
  run.deck.push({
    uid: `deck_${run.nextDeckUid++}`,
    cardId: item.cardId,
    upgraded: item.upgraded,
  });
  run.stats.cardsPicked.push(item.cardId);
  return { ok: true, item };
}

export function shopBuyRelic(run, index, registry) {
  if (run.phase !== 'shop' || !run.shop) return { ok: false };
  const item = run.shop.relics[index];
  if (!item || item.sold || run.gold < item.price) return { ok: false };
  run.gold -= item.price;
  item.sold = true;
  grantRelic(run, item.relicId, registry);
  return { ok: true, item };
}

export function shopRemoveCard(run, deckUid) {
  if (run.phase !== 'shop' || !run.shop || run.shop.removedUsed) return { ok: false };
  if (run.gold < run.shop.removePrice || run.deck.length <= 5) return { ok: false };
  const idx = run.deck.findIndex((c) => c.uid === deckUid);
  if (idx === -1) return { ok: false };
  run.gold -= run.shop.removePrice;
  run.deck.splice(idx, 1);
  run.shopRemovals++;
  run.shop.removedUsed = true;
  return { ok: true };
}

export function leaveShop(run) {
  if (run.phase !== 'shop') return { ok: false };
  run.shop = null;
  run.phase = 'map';
  return { ok: true };
}

function enterRest(run, registry) {
  const baseHeal = Math.floor(run.maxHp * 0.3);
  const bonusHeal = getRelicSum(run, registry, 'restHealBonus');
  const healAmount = baseHeal + bonusHeal;
  const healFormula =
    `최대 체력 ${run.maxHp} × 30% = ${baseHeal}` +
    (bonusHeal > 0 ? `, 유물 보너스 +${bonusHeal} = ${healAmount}` : '');

  run.rest = {
    healAmount,
    healFormula,
    used: false,
    resultText: '',
  };
  run.phase = 'rest';
}

export function restHeal(run) {
  if (run.phase !== 'rest' || !run.rest || run.rest.used) return { ok: false };
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + run.rest.healAmount);
  const gained = run.hp - before;
  run.rest.used = true;
  run.rest.resultText = `휴식으로 체력 ${gained} 회복 (${before} → ${run.hp})`;
  run.phase = 'map';
  run.rest = null;
  return { ok: true, gained };
}

export function restUpgradeCard(run, deckUid) {
  if (run.phase !== 'rest' || !run.rest || run.rest.used) return { ok: false };
  const card = run.deck.find((c) => c.uid === deckUid && !c.upgraded);
  if (!card) return { ok: false };
  card.upgraded = true;
  run.rest.used = true;
  run.phase = 'map';
  run.rest = null;
  return { ok: true, card };
}

function enterEvent(run, registry) {
  const unseen = registry.eventList.filter((e) => !run.seenEvents.includes(e.id));
  const pool = unseen.length > 0 ? unseen : registry.eventList;
  const ev = pickOne(run.rng, pool);
  run.seenEvents.push(ev.id);
  run.event = {
    eventId: ev.id,
    resolved: false,
    outcomeText: '',
  };
  run.phase = 'event';
}

export function chooseEventOption(run, optionIndex, registry) {
  if (run.phase !== 'event' || !run.event || run.event.resolved) return { ok: false };
  const evDef = registry.events[run.event.eventId];
  if (!evDef || optionIndex < 0 || optionIndex >= evDef.options.length) return { ok: false };
  const opt = evDef.options[optionIndex];

  // Check affordability
  if (opt.requireGold && run.gold < opt.requireGold) return { ok: false, reason: 'not_enough_gold' };
  if (opt.requireHp && run.hp <= opt.requireHp) return { ok: false, reason: 'not_enough_hp' };

  const notes = [];
  const actions = opt.actions || [];
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    switch (a.op) {
      case 'lose_hp': {
        const dmg = a.amount || 0;
        run.hp = Math.max(1, run.hp - dmg);
        notes.push(`체력 -${dmg}`);
        break;
      }
      case 'heal': {
        const amt = a.pct ? Math.floor(run.maxHp * a.pct) : (a.amount || 0);
        const before = run.hp;
        run.hp = Math.min(run.maxHp, run.hp + amt);
        notes.push(`체력 +${run.hp - before}`);
        break;
      }
      case 'max_hp': {
        const amt = a.amount || 0;
        run.maxHp += amt;
        run.hp = Math.min(run.maxHp, run.hp + amt);
        notes.push(`최대 체력 +${amt}`);
        break;
      }
      case 'gold': {
        run.gold = Math.max(0, run.gold + (a.amount || 0));
        notes.push(`골드 ${a.amount >= 0 ? '+' : ''}${a.amount}G`);
        break;
      }
      case 'random_relic': {
        const rId = pickRandomRelic(run, registry, a.rarities || ['common', 'uncommon', 'rare']);
        if (rId) {
          grantRelic(run, rId, registry);
          notes.push(`유물 [${registry.relics[rId].name}] 획득`);
        } else {
          run.gold += 50;
          notes.push('보유 유물 포화로 50G 대체 획득');
        }
        break;
      }
      case 'random_card': {
        const rarities = a.rarities || ['common', 'uncommon', 'rare'];
        const pool = registry.collectibleCards.filter((c) => rarities.includes(c.rarity));
        const picked = pickOne(run.rng, pool.length > 0 ? pool : registry.collectibleCards);
        if (picked) {
          run.deck.push({
            uid: `deck_${run.nextDeckUid++}`,
            cardId: picked.id,
            upgraded: !!a.upgraded,
          });
          run.stats.cardsPicked.push(picked.id);
          notes.push(`카드 [${picked.name}] 획득`);
        }
        break;
      }
      case 'upgrade_random': {
        const count = a.count || 1;
        for (let k = 0; k < count; k++) {
          const pool = run.deck.filter((c) => !c.upgraded);
          if (pool.length === 0) break;
          const c = pickOne(run.rng, pool);
          c.upgraded = true;
          const def = registry.cards[c.cardId];
          notes.push(`[${def ? def.name : c.cardId}+] 강화`);
        }
        break;
      }
      case 'remove_starter_or_random': {
        if (run.deck.length <= 5) break;
        const starters = run.deck.filter((c) => registry.cards[c.cardId] && registry.cards[c.cardId].rarity === 'starter');
        const target = starters.length > 0 ? pickOne(run.rng, starters) : pickOne(run.rng, run.deck);
        const idx = run.deck.indexOf(target);
        if (idx !== -1) {
          run.deck.splice(idx, 1);
          const def = registry.cards[target.cardId];
          notes.push(`[${def ? def.name : target.cardId}] 제거`);
        }
        break;
      }
      case 'transform_starter': {
        const starters = run.deck.filter((c) => registry.cards[c.cardId] && registry.cards[c.cardId].rarity === 'starter');
        const target = starters.length > 0 ? pickOne(run.rng, starters) : pickOne(run.rng, run.deck);
        if (target) {
          const oldDef = registry.cards[target.cardId];
          const pool = registry.collectibleCards.filter((c) => c.rarity === 'uncommon' || c.rarity === 'rare');
          const replacement = pickOne(run.rng, pool);
          if (replacement) {
            target.cardId = replacement.id;
            run.stats.cardsPicked.push(replacement.id);
            notes.push(`[${oldDef ? oldDef.name : ''}] → [${replacement.name}] 변환`);
          }
        }
        break;
      }
      case 'duplicate_best': {
        const nonStarters = run.deck.filter((c) => registry.cards[c.cardId] && registry.cards[c.cardId].rarity !== 'starter');
        const target = nonStarters.length > 0 ? pickOne(run.rng, nonStarters) : pickOne(run.rng, run.deck);
        if (target) {
          run.deck.push({
            uid: `deck_${run.nextDeckUid++}`,
            cardId: target.cardId,
            upgraded: target.upgraded,
          });
          const def = registry.cards[target.cardId];
          notes.push(`[${def ? def.name : target.cardId}] 복제`);
        }
        break;
      }
      default:
        break;
    }
  }

  run.event.resolved = true;
  run.event.outcomeText = notes.length > 0 ? notes.join(' · ') : '아무 일도 일어나지 않았다.';
  return { ok: true, outcomeText: run.event.outcomeText };
}

export function leaveEvent(run) {
  if (run.phase !== 'event') return { ok: false };
  run.event = null;
  run.phase = 'map';
  return { ok: true };
}

export function serializeRun(run) {
  return JSON.stringify(run);
}

export function deserializeRun(jsonStr) {
  return JSON.parse(jsonStr);
}
