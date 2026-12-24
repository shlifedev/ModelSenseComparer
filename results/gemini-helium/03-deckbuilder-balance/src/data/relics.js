// Exactly 25 relics. All effects are declarative triggers or passive modifiers.

export const RELIC_DEFS = [
  {
    id: 'brass_metronome',
    name: '황동 메트로놈',
    rarity: 'starter',
    icon: 'metronome',
    desc: '전투 시작 시 화음 증폭 +1. 전투당 첫 화음 발동 시 에너지 +1.',
    triggers: [
      {
        event: 'onCombatStart',
        effects: [{ op: 'addStatus', target: 'player', status: 'harmonic', amount: 1 }],
      },
      {
        event: 'onChord',
        perCombatLimit: 1,
        effects: [{ op: 'gainEnergy', amount: 1 }],
      },
    ],
  },
  {
    id: 'tuning_pin',
    name: '조율핀',
    rarity: 'common',
    icon: 'pin',
    desc: '전투 시작 시 힘 +1을 얻습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'player', status: 'strength', amount: 1 }] },
    ],
  },
  {
    id: 'velvet_damper',
    name: '벨벳 감쇠기',
    rarity: 'common',
    icon: 'cushion',
    desc: '전투 시작 시 방진 +2를 얻습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'player', status: 'shatterGuard', amount: 2 }] },
    ],
  },
  {
    id: 'copper_coil',
    name: '구리 코일',
    rarity: 'common',
    icon: 'coil',
    desc: '전투 시작 시 방어도 +6을 얻습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'block', target: 'player', amount: 6, fromCard: false, reason: '구리 코일' }] },
    ],
  },
  {
    id: 'amber_rosin',
    name: '호박 송진',
    rarity: 'common',
    icon: 'amber',
    desc: '매 턴 시작 시 배음 +3을 얻습니다.',
    triggers: [
      { event: 'onPlayerTurnStart', effects: [{ op: 'addStatus', target: 'player', status: 'overtone', amount: 3 }] },
    ],
  },
  {
    id: 'lead_bob',
    name: '납 추',
    rarity: 'common',
    icon: 'anchor',
    desc: '파열 발동 시 방어도 +5를 얻습니다.',
    triggers: [
      { event: 'onShatter', effects: [{ op: 'block', target: 'player', amount: 5, fromCard: false, reason: '납 추' }] },
    ],
  },
  {
    id: 'silver_chime',
    name: '은 종',
    rarity: 'common',
    icon: 'chime',
    desc: '화음 발동 시 무작위 적에게 4 피해를 줍니다.',
    triggers: [
      { event: 'onChord', effects: [{ op: 'damage', target: 'randomEnemy', amount: 4, isAttack: false, reason: '은 종' }] },
    ],
  },
  {
    id: 'oil_can',
    name: '윤활유 병',
    rarity: 'common',
    icon: 'flask',
    desc: '휴식처에서 쉴 때 체력을 추가로 +10 회복합니다.',
    modifiers: { restHealBonus: 10 },
    triggers: [],
  },
  {
    id: 'merchant_scale',
    name: '상인의 저울',
    rarity: 'common',
    icon: 'scale',
    desc: '상점의 모든 가격이 15% 할인됩니다.',
    modifiers: { shopDiscount: 0.15 },
    triggers: [],
  },
  {
    id: 'pocket_score',
    name: '휴대 악보',
    rarity: 'common',
    icon: 'scroll',
    desc: '전투 승리 시 골드를 추가로 +12 얻습니다.',
    modifiers: { combatGoldBonus: 12 },
    triggers: [],
  },
  {
    id: 'jade_pebble',
    name: '옥 자갈',
    rarity: 'common',
    icon: 'gem',
    desc: '뽑을 더미를 섞을 때마다 방어도 +5를 얻습니다.',
    triggers: [
      { event: 'onShuffle', effects: [{ op: 'block', target: 'player', amount: 5, fromCard: false, reason: '옥 자갈' }] },
    ],
  },
  {
    id: 'cracked_lens',
    name: '금 간 렌즈',
    rarity: 'uncommon',
    icon: 'lens',
    desc: '화음 발동 시 턴당 1회 카드를 1장 뽑습니다.',
    triggers: [
      { event: 'onChord', perTurnLimit: 1, effects: [{ op: 'draw', amount: 1 }] },
    ],
  },
  {
    id: 'iron_bell',
    name: '쇠 종',
    rarity: 'uncommon',
    icon: 'bell',
    desc: '전투 시작 시 적 전체에 취약 1을 부여합니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'allEnemies', status: 'vulnerable', amount: 1 }] },
    ],
  },
  {
    id: 'echo_chamber',
    name: '울림통',
    rarity: 'uncommon',
    icon: 'drum',
    desc: '전투 시작 시 철갑 +2를 얻습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'player', status: 'plated', amount: 2 }] },
    ],
  },
  {
    id: 'quartz_prism',
    name: '석영 프리즘',
    rarity: 'uncommon',
    icon: 'prism',
    desc: '턴당 처음 공명(|위상|≥2)에 도달하면 방어도 +4를 얻습니다.',
    triggers: [
      {
        event: 'onPhaseChanged',
        whenAbsPhaseAtLeast: 2,
        perTurnLimit: 1,
        effects: [{ op: 'block', target: 'player', amount: 4, fromCard: false, reason: '석영 프리즘' }],
      },
    ],
  },
  {
    id: 'spike_rim',
    name: '가시 테두리',
    rarity: 'uncommon',
    icon: 'thorn',
    desc: '전투 시작 시 가시 +3을 얻습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'player', status: 'thorns', amount: 3 }] },
    ],
  },
  {
    id: 'spring_spool',
    name: '태엽 실패',
    rarity: 'uncommon',
    icon: 'gear',
    desc: '전투 첫 턴에 카드를 2장 추가로 뽑습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'player', status: 'drawNext', amount: 2 }] },
    ],
  },
  {
    id: 'obsidian_pick',
    name: '흑요석 피크',
    rarity: 'uncommon',
    icon: 'pick',
    desc: '공격 카드를 3장 낼 때마다 배음 +5를 얻습니다.',
    triggers: [
      {
        event: 'onCardPlay',
        whenCardType: 'attack',
        everyCount: 3,
        effects: [{ op: 'addStatus', target: 'player', status: 'overtone', amount: 5 }],
      },
    ],
  },
  {
    id: 'heart_pendulum',
    name: '심장 진자',
    rarity: 'uncommon',
    icon: 'heart',
    desc: '전투 승리 시 체력을 5 회복합니다.',
    triggers: [
      { event: 'onCombatEnd', effects: [{ op: 'heal', target: 'player', amount: 5 }] },
    ],
  },
  {
    id: 'glass_vial',
    name: '유리 약병',
    rarity: 'uncommon',
    icon: 'vial',
    desc: '파워 카드를 낼 때마다 방어도 +6을 얻습니다.',
    triggers: [
      {
        event: 'onCardPlay',
        whenCardType: 'power',
        effects: [{ op: 'block', target: 'player', amount: 6, fromCard: false, reason: '유리 약병' }],
      },
    ],
  },
  {
    id: 'resonance_ring',
    name: '공명 반지',
    rarity: 'rare',
    icon: 'ring',
    desc: '전투 시작 시 방패 공명 +2를 얻습니다.',
    triggers: [
      { event: 'onCombatStart', effects: [{ op: 'addStatus', target: 'player', status: 'shieldEcho', amount: 2 }] },
    ],
  },
  {
    id: 'golden_fork',
    name: '황금 소리굽쇠',
    rarity: 'rare',
    icon: 'fork',
    desc: '전투 1턴과 3턴 시작 시 에너지 +1을 얻습니다.',
    triggers: [
      {
        event: 'onPlayerTurnStart',
        whenTurnIn: [1, 3],
        effects: [{ op: 'gainEnergy', amount: 1 }],
      },
    ],
  },
  {
    id: 'phoenix_string',
    name: '불사조 현',
    rarity: 'rare',
    icon: 'flame',
    desc: '런당 1회, 체력이 0이 되면 최대 체력의 25%로 부활합니다.',
    triggers: [
      {
        event: 'onLethal',
        perRunLimit: 1,
        effects: [{ op: 'revivePercent', percent: 0.25 }],
      },
    ],
  },
  {
    id: 'gilded_anvil',
    name: '도금 모루',
    rarity: 'rare',
    icon: 'anvil',
    desc: '획득 시 덱의 무작위 카드 2장을 강화합니다.',
    onPickup: [{ op: 'upgradeRandomCards', count: 2 }],
    triggers: [],
  },
  {
    id: 'pendulum_crown',
    name: '진자의 왕관',
    rarity: 'rare',
    icon: 'crown',
    desc: '전투 시작 시 화음 증폭 +2, 파열 증폭 +3, 첫 턴 에너지 +1.',
    triggers: [
      {
        event: 'onCombatStart',
        effects: [
          { op: 'addStatus', target: 'player', status: 'harmonic', amount: 2 },
          { op: 'addStatus', target: 'player', status: 'shatterBoost', amount: 3 },
          { op: 'addStatus', target: 'player', status: 'energyNext', amount: 1 },
        ],
      },
    ],
  },
];

export const RELIC_MAP = Object.fromEntries(RELIC_DEFS.map((r) => [r.id, r]));
export const OBTAINABLE_RELICS = RELIC_DEFS.filter((r) => r.rarity !== 'starter');
