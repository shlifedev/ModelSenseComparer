// Pure data definitions for all 25 Relics.

export const RELICS = [
  // Starter (1)
  {
    id: 'brass_metronome',
    name: '황동 메트로놈',
    rarity: 'starter',
    icon: 'metronome',
    desc: '전투 시작 시 2박자에서 시작하고, 전투 승리 시 체력을 4 회복합니다.',
    triggers: [
      { on: 'combat_start', priority: 10, effects: [{ op: 'shift_beat', set: 2 }] },
      { on: 'combat_end', priority: 20, effects: [{ op: 'heal', amount: 4, target: 'self' }] },
    ],
  },

  // Common (10)
  {
    id: 'oiled_gears',
    name: '기름칠한 톱니',
    rarity: 'common',
    icon: 'gear',
    desc: '전투 시작 시 방어 7을 얻습니다.',
    triggers: [
      { on: 'combat_start', priority: 20, effects: [{ op: 'block', amount: 7, target: 'self' }] },
    ],
  },
  {
    id: 'sharp_pendulum',
    name: '날카로운 진자',
    rarity: 'common',
    icon: 'pendulum',
    desc: '전투 시작 시 힘 1을 얻습니다.',
    triggers: [
      { on: 'combat_start', priority: 20, effects: [{ op: 'status', status: 'strength', amount: 1, target: 'self' }] },
    ],
  },
  {
    id: 'steady_compass',
    name: '안정된 나침반',
    rarity: 'common',
    icon: 'compass',
    desc: '전투 시작 시 민첩 1을 얻습니다.',
    triggers: [
      { on: 'combat_start', priority: 20, effects: [{ op: 'status', status: 'dexterity', amount: 1, target: 'self' }] },
    ],
  },
  {
    id: 'copper_bell',
    name: '구리 종',
    rarity: 'common',
    icon: 'bell',
    desc: '4박자(절정)를 발동할 때마다 방어 3을 얻습니다.',
    triggers: [
      { on: 'crescendo', priority: 30, effects: [{ op: 'block', amount: 3, target: 'self' }] },
    ],
  },
  {
    id: 'spark_flint',
    name: '부싯돌 톱니',
    rarity: 'common',
    icon: 'flint',
    desc: '전투당 첫 번째 절정 발동 시 모든 적에게 직접 피해 7.',
    triggers: [
      {
        on: 'crescendo',
        priority: 35,
        filter: { firstTimeCombat: true },
        effects: [{ op: 'damage', amount: 7, target: 'all_enemies', kind: 'direct' }],
      },
    ],
  },
  {
    id: 'venom_vial',
    name: '독액 약병',
    rarity: 'common',
    icon: 'vial',
    desc: '전투 시작 시 모든 적에게 부식독 3 부여.',
    triggers: [
      { on: 'combat_start', priority: 25, effects: [{ op: 'status', status: 'poison', amount: 3, target: 'all_enemies' }] },
    ],
  },
  {
    id: 'merchant_token',
    name: '상인의 증표',
    rarity: 'common',
    icon: 'token',
    desc: '상점의 모든 가격이 20% 할인됩니다.',
    modifiers: { shopDiscount: 0.2 },
  },
  {
    id: 'traveler_flask',
    name: '여행자의 물통',
    rarity: 'common',
    icon: 'flask',
    desc: '휴식 시 체력을 추가로 8 회복합니다.',
    modifiers: { restHealBonus: 8 },
  },
  {
    id: 'lucky_coin',
    name: '행운의 금화',
    rarity: 'common',
    icon: 'coin',
    desc: '전투 승리 시 골드를 14G 추가로 얻습니다.',
    modifiers: { combatGoldBonus: 14 },
  },
  {
    id: 'thorn_brooch',
    name: '가시 브로치',
    rarity: 'common',
    icon: 'brooch',
    desc: '전투 시작 시 가시 2를 얻습니다.',
    triggers: [
      { on: 'combat_start', priority: 20, effects: [{ op: 'status', status: 'thorns', amount: 2, target: 'self' }] },
    ],
  },

  // Uncommon (8)
  {
    id: 'tuning_fork',
    name: '소리굽쇠',
    rarity: 'uncommon',
    icon: 'fork',
    desc: '전투 시작 시 공명 2를 얻습니다(절정 피해/방어 +2).',
    triggers: [
      { on: 'combat_start', priority: 20, effects: [{ op: 'status', status: 'resonance', amount: 2, target: 'self' }] },
    ],
  },
  {
    id: 'pocket_watch',
    name: '회중시계',
    rarity: 'uncommon',
    icon: 'watch',
    desc: '1턴 시작 시 카드를 2장 추가로 뽑습니다.',
    triggers: [
      { on: 'turn_start', priority: 20, filter: { turn: 1 }, effects: [{ op: 'draw', amount: 2 }] },
    ],
  },
  {
    id: 'amber_capacitor',
    name: '호박 축전기',
    rarity: 'uncommon',
    icon: 'capacitor',
    desc: '1턴 시작 시 에너지 +1.',
    triggers: [
      { on: 'turn_start', priority: 20, filter: { turn: 1 }, effects: [{ op: 'energy', amount: 1 }] },
    ],
  },
  {
    id: 'iron_spring',
    name: '강철 용수철',
    rarity: 'uncommon',
    icon: 'spring',
    desc: '체력 피해를 입을 때마다 방어 4를 얻습니다.',
    triggers: [
      {
        on: 'damage_taken',
        priority: 30,
        filter: { ownerIsTarget: true, hpLossOnly: true },
        effects: [{ op: 'block', amount: 4, target: 'self' }],
      },
    ],
  },
  {
    id: 'echo_prism',
    name: '잔향 프리즘',
    rarity: 'uncommon',
    icon: 'prism',
    desc: '카드를 4장 사용할 때마다 모든 적에게 직접 피해 5.',
    triggers: [
      {
        on: 'card_played',
        priority: 45,
        filter: { everyN: 4 },
        effects: [{ op: 'damage', amount: 5, target: 'all_enemies', kind: 'direct' }],
      },
    ],
  },
  {
    id: 'vampire_gear',
    name: '흡혈 톱니',
    rarity: 'uncommon',
    icon: 'vampire',
    desc: '적을 처치할 때마다 체력 3 회복.',
    triggers: [
      {
        on: 'enemy_died',
        priority: 40,
        effects: [{ op: 'heal', amount: 3, target: 'self' }],
      },
    ],
  },
  {
    id: 'steel_clasp',
    name: '강철 잠금쇠',
    rarity: 'uncommon',
    icon: 'clasp',
    desc: '턴 종료 시 방어가 0이면 방어 5를 얻습니다.',
    triggers: [
      {
        on: 'turn_end',
        priority: 55,
        filter: { ownerIsSource: true, playerBlockZero: true },
        effects: [{ op: 'block', amount: 5, target: 'self' }],
      },
    ],
  },
  {
    id: 'corrosive_lens',
    name: '부식 렌즈',
    rarity: 'uncommon',
    icon: 'lens',
    desc: '적에게 부식독을 부여할 때마다 +1 추가 부여.',
    modifiers: { statusApplyBonus: { poison: 1 } },
  },

  // Rare (4)
  {
    id: 'obsidian_pendulum',
    name: '흑요석 진자',
    rarity: 'rare',
    icon: 'obsidian',
    desc: '전투 시작 시 박자를 4(절정)로 맞춥니다.',
    triggers: [
      { on: 'combat_start', priority: 15, effects: [{ op: 'shift_beat', set: 4 }] },
    ],
  },
  {
    id: 'aegis_core',
    name: '이지스 코어',
    rarity: 'rare',
    icon: 'aegis_core',
    desc: '방어를 얻을 때마다 선두 적에게 직접 피해 2.',
    triggers: [
      {
        on: 'block_gained',
        priority: 35,
        filter: { ownerIsTarget: true, minAmount: 1 },
        effects: [{ op: 'damage', amount: 2, target: 'front_enemy', kind: 'direct' }],
      },
    ],
  },
  {
    id: 'chrono_battery',
    name: '시간 전지',
    rarity: 'rare',
    icon: 'battery',
    desc: '절정을 2회 발동할 때마다 에너지 +1 (턴당 최대 2회).',
    triggers: [
      {
        on: 'crescendo',
        priority: 35,
        filter: { everyN: 2, maxPerTurn: 2 },
        effects: [{ op: 'energy', amount: 1 }],
      },
    ],
  },
  {
    id: 'golden_caliper',
    name: '황금 캘리퍼',
    rarity: 'rare',
    icon: 'caliper',
    desc: '획득 시 최대 체력 +12 및 체력 12 회복.',
    onPickup: { maxHp: 12, heal: 12 },
  },

  // Boss (2)
  {
    id: 'masters_chronometer',
    name: '거장의 크로노미터',
    rarity: 'boss',
    icon: 'chronometer',
    desc: '매 턴 에너지 +1. 단, 모든 적이 힘 1을 가지고 전투를 시작합니다.',
    modifiers: { maxEnergyBonus: 1, enemyStartStrength: 1 },
  },
  {
    id: 'astral_escapement',
    name: '성좌 탈진기',
    rarity: 'boss',
    icon: 'escapement',
    desc: '매 턴 카드 +1장 뽑기. 전투 시작 시 공명 2를 얻습니다.',
    modifiers: { drawPerTurnBonus: 1 },
    triggers: [
      { on: 'combat_start', priority: 20, effects: [{ op: 'status', status: 'resonance', amount: 2, target: 'self' }] },
    ],
  },
];

export const STARTER_RELICS = ['brass_metronome'];
