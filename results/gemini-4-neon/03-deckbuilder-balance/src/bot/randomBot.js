// Random Bot: plays random legal cards and takes random legal choices.
// Used as the baseline in sim.mjs (target win rate <= 2%).

import { nextInt, pickOne } from '../engine/rng.js';
import { canPlayCard, getLivingEnemies } from '../engine/combat.js';
import {
  getAccessibleNodes,
  selectMapNode,
  handleCombatAction,
  pickRewardCard,
  pickRewardRelic,
  finishReward,
  shopBuyCard,
  shopBuyRelic,
  shopRemoveCard,
  leaveShop,
  restHeal,
  restUpgradeCard,
  chooseEventOption,
  leaveEvent,
} from '../engine/run.js';

export function chooseRandomAction(run, botRng, registry) {
  switch (run.phase) {
    case 'map': {
      const nodes = getAccessibleNodes(run);
      const node = pickOne(botRng, nodes);
      return node ? { kind: 'map', nodeId: node.id } : null;
    }

    case 'combat': {
      const combat = run.combat;
      const playable = [];
      for (let i = 0; i < combat.hand.length; i++) {
        if (canPlayCard(combat, combat.hand[i], registry)) playable.push(i);
      }
      if (playable.length > 0) {
        const handIndex = pickOne(botRng, playable);
        const alive = getLivingEnemies(combat);
        const target = alive.length > 0 ? pickOne(botRng, alive) : null;
        return { kind: 'combat_play', handIndex, targetUid: target ? target.uid : null };
      }
      return { kind: 'combat_end_turn' };
    }

    case 'reward': {
      const r = run.reward;
      if (!r.relicResolved && r.relicChoices.length > 0) {
        return { kind: 'reward_relic', relicId: pickOne(botRng, r.relicChoices) };
      }
      if (!r.cardResolved) {
        // 75% pick random card, 25% skip
        const roll = nextInt(botRng, 0, r.cardChoices.length);
        const idx = roll === r.cardChoices.length ? -1 : roll;
        return { kind: 'reward_card', index: idx };
      }
      return { kind: 'reward_finish' };
    }

    case 'shop': {
      const s = run.shop;
      const actions = [{ kind: 'shop_leave' }];
      for (let i = 0; i < s.cards.length; i++) {
        if (!s.cards[i].sold && run.gold >= s.cards[i].price) {
          actions.push({ kind: 'shop_buy_card', index: i });
        }
      }
      for (let i = 0; i < s.relics.length; i++) {
        if (!s.relics[i].sold && run.gold >= s.relics[i].price) {
          actions.push({ kind: 'shop_buy_relic', index: i });
        }
      }
      if (!s.removedUsed && run.gold >= s.removePrice && run.deck.length > 6) {
        const c = pickOne(botRng, run.deck);
        actions.push({ kind: 'shop_remove', deckUid: c.uid });
      }
      // 50% chance to leave immediately so bot doesn't loop
      if (actions.length === 1 || nextInt(botRng, 0, 99) < 45) {
        return { kind: 'shop_leave' };
      }
      return pickOne(botRng, actions.slice(1));
    }

    case 'rest': {
      const upgradable = run.deck.filter((c) => !c.upgraded);
      if (upgradable.length > 0 && nextInt(botRng, 0, 1) === 1) {
        return { kind: 'rest_upgrade', deckUid: pickOne(botRng, upgradable).uid };
      }
      return { kind: 'rest_heal' };
    }

    case 'event': {
      if (run.event.resolved) return { kind: 'event_leave' };
      const evDef = registry.events[run.event.eventId];
      const valid = [];
      for (let i = 0; i < evDef.options.length; i++) {
        const opt = evDef.options[i];
        if (opt.requireGold && run.gold < opt.requireGold) continue;
        if (opt.requireHp && run.hp <= opt.requireHp) continue;
        valid.push(i);
      }
      return { kind: 'event_choose', index: valid.length > 0 ? pickOne(botRng, valid) : 0 };
    }

    default:
      return null;
  }
}

export function applyBotAction(run, action, registry) {
  if (!action) return false;
  switch (action.kind) {
    case 'map':
      return selectMapNode(run, action.nodeId, registry).ok;
    case 'combat_play':
      return handleCombatAction(
        run,
        { type: 'play_card', handIndex: action.handIndex, targetUid: action.targetUid },
        registry
      ).ok;
    case 'combat_end_turn':
      return handleCombatAction(run, { type: 'end_turn' }, registry).ok;
    case 'reward_relic':
      return pickRewardRelic(run, action.relicId, registry).ok;
    case 'reward_card':
      return pickRewardCard(run, action.index, registry).ok;
    case 'reward_finish':
      return finishReward(run).ok;
    case 'shop_buy_card':
      return shopBuyCard(run, action.index).ok;
    case 'shop_buy_relic':
      return shopBuyRelic(run, action.index, registry).ok;
    case 'shop_remove':
      return shopRemoveCard(run, action.deckUid).ok;
    case 'shop_leave':
      return leaveShop(run).ok;
    case 'rest_heal':
      return restHeal(run).ok;
    case 'rest_upgrade':
      return restUpgradeCard(run, action.deckUid).ok;
    case 'event_choose':
      return chooseEventOption(run, action.index, registry).ok;
    case 'event_leave':
      return leaveEvent(run).ok;
    default:
      return false;
  }
}

export function runRandomBotToCompletion(run, botRng, registry) {
  let guard = 0;
  while (run.phase !== 'victory' && run.phase !== 'defeat' && guard < 3000) {
    // Safety valve for stale combat turns
    if (run.phase === 'combat' && run.combat && run.combat.turn > 50) {
      run.hp = 0;
      run.stats.floorDied = run.floor;
      run.phase = 'defeat';
      break;
    }
    const action = chooseRandomAction(run, botRng, registry);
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
