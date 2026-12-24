// Unified Data Registry combining all pure data modules.

import { POWERS } from './powers.js';
import { CARDS, STATUS_CARDS, STARTER_DECK } from './cards.js';
import { RELICS, STARTER_RELICS } from './relics.js';
import { ENEMIES, ENCOUNTERS } from './enemies.js';
import { EVENTS } from './events.js';

export function createRegistry() {
  const cards = {};
  for (let i = 0; i < CARDS.length; i++) {
    cards[CARDS[i].id] = CARDS[i];
  }
  const statusCards = {};
  for (let i = 0; i < STATUS_CARDS.length; i++) {
    statusCards[STATUS_CARDS[i].id] = STATUS_CARDS[i];
    cards[STATUS_CARDS[i].id] = STATUS_CARDS[i];
  }

  const relics = {};
  for (let i = 0; i < RELICS.length; i++) {
    relics[RELICS[i].id] = RELICS[i];
  }

  const enemies = {};
  for (let i = 0; i < ENEMIES.length; i++) {
    enemies[ENEMIES[i].id] = ENEMIES[i];
  }

  const events = {};
  for (let i = 0; i < EVENTS.length; i++) {
    events[EVENTS[i].id] = EVENTS[i];
  }

  return {
    powers: POWERS,
    cards,
    statusCards,
    cardList: CARDS, // Exactly 60 playable cards
    collectibleCards: CARDS.filter((c) => c.rarity !== 'starter'), // 56 collectible cards
    starterDeck: STARTER_DECK,
    relics,
    relicList: RELICS, // Exactly 25 relics
    starterRelics: STARTER_RELICS,
    enemies,
    enemyList: ENEMIES, // 12 normal + 3 elite + 2 boss = 17
    encounters: ENCOUNTERS,
    events,
    eventList: EVENTS, // 10 events
  };
}
