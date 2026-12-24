// Auto-generated standalone browser bundle (file:// compatible, zero external dependencies).
// Built from out/src/ via: node build.mjs
(function() {
  'use strict';
  const __factories = {
'data/powers.js': function(exports, __req) {
// Pure data definitions for all Combat Statuses & Powers.
// All stat modifiers and reactive event triggers are declared as data.

const POWERS = {
  strength: {
    id: 'strength',
    name: '힘',
    short: '힘',
    color: '#ef5350',
    outgoingAttackAdd: true,
    allowNegative: true,
    desc: '공격 피해가 중첩만큼 증가합니다.',
  },
  dexterity: {
    id: 'dexterity',
    name: '민첩',
    short: '민첩',
    color: '#4fc3f7',
    blockAdd: true,
    allowNegative: true,
    desc: '카드로 얻는 방어가 중첩만큼 증가합니다.',
  },
  weak: {
    id: 'weak',
    name: '약화',
    short: '약화',
    color: '#ab94ff',
    isDebuff: true,
    outgoingAttackMult: 0.75,
    decayAtRoundEnd: 1,
    desc: '주는 공격 피해가 25% 감소합니다(×0.75). 라운드 종료 시 1 감소.',
  },
  vulnerable: {
    id: 'vulnerable',
    name: '취약',
    short: '취약',
    color: '#ff9800',
    isDebuff: true,
    incomingAttackMult: 1.5,
    decayAtRoundEnd: 1,
    desc: '받는 공격 피해가 50% 증가합니다(×1.5). 라운드 종료 시 1 감소.',
  },
  frail: {
    id: 'frail',
    name: '손상',
    short: '손상',
    color: '#ce93d8',
    isDebuff: true,
    blockMult: 0.75,
    decayAtRoundEnd: 1,
    desc: '카드로 얻는 방어가 25% 감소합니다(×0.75). 라운드 종료 시 1 감소.',
  },
  resonance: {
    id: 'resonance',
    name: '공명',
    short: '공명',
    color: '#ffd54f',
    crescendoBonusAdd: true,
    desc: '4박자(절정) 카드의 공격 피해와 방어가 중첩만큼 추가 증가합니다.',
  },
  retain_block: {
    id: 'retain_block',
    name: '영구 방벽',
    short: '유지',
    color: '#80deea',
    retainBlock: true,
    desc: '턴이 시작되어도 남은 방어가 사라지지 않습니다.',
  },
  poison: {
    id: 'poison',
    name: '부식독',
    short: '독',
    color: '#66bb6a',
    isDebuff: true,
    triggers: [
      {
        on: 'enemy_turn_end',
        priority: 30,
        effects: [{ op: 'trigger_status_damage', status: 'poison', target: 'self', decrement: 1 }],
      },
    ],
    desc: '적 턴 종료 시 방어를 무시하고 중첩만큼 피해를 준 뒤 1 감소합니다.',
  },
  thorns: {
    id: 'thorns',
    name: '가시',
    short: '가시',
    color: '#ffa726',
    triggers: [
      {
        on: 'damage_taken',
        priority: 40,
        scaleByStacks: true,
        filter: { ownerIsTarget: true, attackOnly: true, incomingPositive: true },
        effects: [{ op: 'damage', amount: 1, target: 'attacker', kind: 'thorns' }],
      },
    ],
    desc: '공격을 받을 때마다 공격자에게 중첩만큼 반사 피해를 줍니다.',
  },
  steady_armor: {
    id: 'steady_armor',
    name: '항속 장갑',
    short: '항속',
    color: '#90caf9',
    triggers: [
      {
        on: 'turn_end',
        priority: 45,
        scaleByStacks: true,
        filter: { ownerIsSource: true },
        effects: [{ op: 'block', amount: 1, target: 'self' }],
      },
    ],
    desc: '플레이어 턴 종료 시 중첩만큼 방어를 얻습니다.',
  },
  enemy_plating: {
    id: 'enemy_plating',
    name: '철갑 외피',
    short: '외피',
    color: '#b0bec5',
    triggers: [
      {
        on: 'enemy_turn_end',
        priority: 45,
        scaleByStacks: true,
        effects: [{ op: 'block', amount: 1, target: 'self' }],
      },
    ],
    desc: '적 턴 종료 시 중첩만큼 방어를 얻습니다.',
  },
  reactive_plating: {
    id: 'reactive_plating',
    name: '반사 장갑',
    short: '반사',
    color: '#4dd0e1',
    triggers: [
      {
        on: 'damage_taken',
        priority: 35,
        scaleByStacks: true,
        filter: { ownerIsTarget: true, incomingPositive: true },
        effects: [{ op: 'block', amount: 1, target: 'self' }],
      },
    ],
    desc: '피해를 받을 때마다 중첩만큼 방어를 얻습니다.',
  },
  shockwave_shell: {
    id: 'shockwave_shell',
    name: '충격 파동',
    short: '파동',
    color: '#ffca28',
    triggers: [
      {
        on: 'block_gained',
        priority: 40,
        scaleByStacks: true,
        filter: { ownerIsTarget: true, minAmount: 1 },
        effects: [{ op: 'damage', amount: 1, target: 'front_enemy', kind: 'direct' }],
      },
    ],
    desc: '방어를 얻을 때마다 선두 적에게 중첩만큼 직접 피해를 줍니다.',
  },
  tempo_barrier: {
    id: 'tempo_barrier',
    name: '박자 방어막',
    short: '박자방',
    color: '#64b5f6',
    triggers: [
      {
        on: 'crescendo',
        priority: 40,
        scaleByStacks: true,
        effects: [{ op: 'block', amount: 1, target: 'self' }],
      },
    ],
    desc: '4박자(절정)를 발동할 때마다 중첩만큼 방어를 얻습니다.',
  },
  crescendo_engine: {
    id: 'crescendo_engine',
    name: '절정 기관',
    short: '기관',
    color: '#ff7043',
    triggers: [
      {
        on: 'crescendo',
        priority: 45,
        scaleByStacks: true,
        effects: [{ op: 'damage', amount: 1, target: 'all_enemies', kind: 'direct' }],
      },
    ],
    desc: '4박자(절정)를 발동할 때마다 모든 적에게 중첩만큼 직접 피해를 줍니다.',
  },
  alchemical_core: {
    id: 'alchemical_core',
    name: '연금술 노심',
    short: '노심',
    color: '#ffb74d',
    triggers: [
      {
        on: 'turn_start',
        priority: 30,
        scaleByStacks: true,
        effects: [
          { op: 'energy', amount: 1 },
          { op: 'add_card', cardId: 'status_dazed', to: 'discard', count: 2 },
        ],
      },
    ],
    desc: '턴 시작 시 에너지를 중첩만큼 얻고 버림 더미에 어지럼 2장을 넣습니다.',
  },
};

  exports.POWERS = POWERS;
},

'data/cards.js': function(exports, __req) {
// Pure data definitions for all 60 playable cards + 3 non-collectible status cards.
// Every card effect, beatStep, upgrade, and condition is purely declarative data.

const STATUS_CARDS = [
  {
    id: 'status_dazed',
    name: '어지럼',
    type: 'status',
    rarity: 'status',
    cost: -1,
    unplayable: true,
    ethereal: true,
    targetType: 'none',
    motif: 'spiral',
    desc: '사용 불가. 휘발(턴 종료 시 소멸).',
    effects: [],
  },
  {
    id: 'status_burn',
    name: '화상',
    type: 'status',
    rarity: 'status',
    cost: -1,
    unplayable: true,
    targetType: 'none',
    motif: 'flame',
    desc: '사용 불가. 턴 종료 시 손에 있으면 피해 3을 받습니다.',
    effects: [],
    endOfTurnInHand: [{ op: 'damage', amount: 3, target: 'self', kind: 'direct' }],
  },
  {
    id: 'status_jam',
    name: '톱니 걸림',
    type: 'status',
    rarity: 'status',
    cost: 1,
    exhaust: true,
    beatStep: 0,
    targetType: 'none',
    motif: 'cog_crack',
    desc: '정박. 소멸. 아무 효과 없이 손패를 비웁니다.',
    effects: [],
  },
];

const CARDS = [
  // ===================== STARTER (4) =====================
  {
    id: 'strike',
    name: '태엽 베기',
    type: 'attack',
    rarity: 'starter',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'blade',
    desc: '피해 6.',
    effects: [{ op: 'damage', amount: 6, target: 'selected' }],
    upgraded: {
      desc: '피해 9.',
      effects: [{ op: 'damage', amount: 9, target: 'selected' }],
    },
  },
  {
    id: 'defend',
    name: '황동 방벽',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'shield',
    desc: '방어 5.',
    effects: [{ op: 'block', amount: 5, target: 'self' }],
    upgraded: {
      desc: '방어 8.',
      effects: [{ op: 'block', amount: 8, target: 'self' }],
    },
  },
  {
    id: 'tempo_jab',
    name: '박자 찌르기',
    type: 'attack',
    rarity: 'starter',
    cost: 1,
    beatStep: 2,
    targetType: 'enemy',
    motif: 'leap_arrow',
    desc: '도약(+2박자). 피해 5.',
    effects: [{ op: 'damage', amount: 5, target: 'selected' }],
    upgraded: {
      desc: '도약(+2박자). 피해 8.',
      effects: [{ op: 'damage', amount: 8, target: 'selected' }],
    },
  },
  {
    id: 'pendulum_ward',
    name: '진자의 수호',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'pendulum',
    desc: '방어 6. [절정] 카드 1장 뽑기.',
    effects: [
      { op: 'block', amount: 6, target: 'self' },
      { op: 'draw', amount: 1, when: { crescendo: true } },
    ],
    upgraded: {
      desc: '방어 9. [절정] 카드 1장 뽑기.',
      effects: [
        { op: 'block', amount: 9, target: 'self' },
        { op: 'draw', amount: 1, when: { crescendo: true } },
      ],
    },
  },

  // ===================== COMMON (26) =====================
  {
    id: 'gear_slash',
    name: '톱니 참격',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'saw',
    desc: '피해 9.',
    effects: [{ op: 'damage', amount: 9, target: 'selected' }],
    upgraded: {
      desc: '피해 12.',
      effects: [{ op: 'damage', amount: 12, target: 'selected' }],
    },
  },
  {
    id: 'twin_tick',
    name: '이중 째깍',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'twin_blades',
    desc: '피해 4 × 2회.',
    effects: [{ op: 'damage', amount: 4, times: 2, target: 'selected' }],
    upgraded: {
      desc: '피해 6 × 2회.',
      effects: [{ op: 'damage', amount: 6, times: 2, target: 'selected' }],
    },
  },
  {
    id: 'rust_bolt',
    name: '부식 화살',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'bolt',
    desc: '피해 6. 취약 1 부여.',
    effects: [
      { op: 'damage', amount: 6, target: 'selected' },
      { op: 'status', status: 'vulnerable', amount: 1, target: 'selected' },
    ],
    upgraded: {
      desc: '피해 8. 취약 2 부여.',
      effects: [
        { op: 'damage', amount: 8, target: 'selected' },
        { op: 'status', status: 'vulnerable', amount: 2, target: 'selected' },
      ],
    },
  },
  {
    id: 'dull_chime',
    name: '둔탁한 종소리',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'bell',
    desc: '피해 5. 약화 1 부여.',
    effects: [
      { op: 'damage', amount: 5, target: 'selected' },
      { op: 'status', status: 'weak', amount: 1, target: 'selected' },
    ],
    upgraded: {
      desc: '피해 8. 약화 2 부여.',
      effects: [
        { op: 'damage', amount: 8, target: 'selected' },
        { op: 'status', status: 'weak', amount: 2, target: 'selected' },
      ],
    },
  },
  {
    id: 'sweeping_hand',
    name: '초침 휩쓸기',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'all',
    motif: 'sweep',
    desc: '모든 적에게 피해 7.',
    effects: [{ op: 'damage', amount: 7, target: 'all_enemies' }],
    upgraded: {
      desc: '모든 적에게 피해 10.',
      effects: [{ op: 'damage', amount: 10, target: 'all_enemies' }],
    },
  },
  {
    id: 'spring_strike',
    name: '태엽 탄성타',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'spring',
    desc: '피해 8. 카드 1장 뽑기.',
    effects: [
      { op: 'damage', amount: 8, target: 'selected' },
      { op: 'draw', amount: 1 },
    ],
    upgraded: {
      desc: '피해 11. 카드 1장 뽑기.',
      effects: [
        { op: 'damage', amount: 11, target: 'selected' },
        { op: 'draw', amount: 1 },
      ],
    },
  },
  {
    id: 'iron_cog',
    name: '강철 톱니',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'iron_cog',
    desc: '피해 4. 방어 5.',
    effects: [
      { op: 'damage', amount: 4, target: 'selected' },
      { op: 'block', amount: 5, target: 'self' },
    ],
    upgraded: {
      desc: '피해 6. 방어 7.',
      effects: [
        { op: 'damage', amount: 6, target: 'selected' },
        { op: 'block', amount: 7, target: 'self' },
      ],
    },
  },
  {
    id: 'heavy_chime',
    name: '대종의 일격',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'hammer',
    desc: '피해 16.',
    effects: [{ op: 'damage', amount: 16, target: 'selected' }],
    upgraded: {
      desc: '피해 21.',
      effects: [{ op: 'damage', amount: 21, target: 'selected' }],
    },
  },
  {
    id: 'hold_thrust',
    name: '정박 찌르기',
    type: 'attack',
    rarity: 'common',
    cost: 0,
    beatStep: 0,
    exhaust: true,
    targetType: 'enemy',
    motif: 'anchor_blade',
    desc: '정박(박자 유지). 피해 4. 소멸.',
    effects: [{ op: 'damage', amount: 4, target: 'selected' }],
    upgraded: {
      desc: '정박(박자 유지). 피해 7. 소멸.',
      effects: [{ op: 'damage', amount: 7, target: 'selected' }],
    },
  },
  {
    id: 'skip_slash',
    name: '도약 베기',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 2,
    targetType: 'enemy',
    motif: 'arc_slash',
    desc: '도약(+2박자). 피해 8.',
    effects: [{ op: 'damage', amount: 8, target: 'selected' }],
    upgraded: {
      desc: '도약(+2박자). 피해 11.',
      effects: [{ op: 'damage', amount: 11, target: 'selected' }],
    },
  },
  {
    id: 'rewind_cut',
    name: '역행 베기',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: -1,
    targetType: 'enemy',
    motif: 'rewind',
    desc: '역행(-1박자). 피해 7.',
    effects: [{ op: 'damage', amount: 7, target: 'selected' }],
    upgraded: {
      desc: '역행(-1박자). 피해 10.',
      effects: [{ op: 'damage', amount: 10, target: 'selected' }],
    },
  },
  {
    id: 'brass_plate',
    name: '황동 장갑',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'plate',
    desc: '방어 8.',
    effects: [{ op: 'block', amount: 8, target: 'self' }],
    upgraded: {
      desc: '방어 11.',
      effects: [{ op: 'block', amount: 11, target: 'self' }],
    },
  },
  {
    id: 'brace_gear',
    name: '맞물린 방패',
    type: 'skill',
    rarity: 'common',
    cost: 2,
    beatStep: 1,
    targetType: 'self',
    motif: 'tower_shield',
    desc: '방어 14.',
    effects: [{ op: 'block', amount: 14, target: 'self' }],
    upgraded: {
      desc: '방어 18.',
      effects: [{ op: 'block', amount: 18, target: 'self' }],
    },
  },
  {
    id: 'quick_wind',
    name: '빠른 감기',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    beatStep: 2,
    exhaust: true,
    targetType: 'self',
    motif: 'wind_key',
    desc: '도약(+2박자). 방어 2. 카드 1장 뽑기. 소멸.',
    effects: [
      { op: 'block', amount: 2, target: 'self' },
      { op: 'draw', amount: 1 },
    ],
    upgraded: {
      desc: '도약(+2박자). 방어 5. 카드 1장 뽑기. 소멸.',
      effects: [
        { op: 'block', amount: 5, target: 'self' },
        { op: 'draw', amount: 1 },
      ],
    },
  },
  {
    id: 'hold_guard',
    name: '정박 방어',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    beatStep: 0,
    targetType: 'self',
    motif: 'anchor_shield',
    desc: '정박(박자 유지). 방어 6.',
    effects: [{ op: 'block', amount: 6, target: 'self' }],
    upgraded: {
      desc: '정박(박자 유지). 방어 9.',
      effects: [{ op: 'block', amount: 9, target: 'self' }],
    },
  },
  {
    id: 'rewind_step',
    name: '되감기 스텝',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    beatStep: -1,
    exhaust: true,
    targetType: 'self',
    motif: 'rewind_step',
    desc: '역행(-1박자). 방어 3. 소멸.',
    effects: [{ op: 'block', amount: 3, target: 'self' }],
    upgraded: {
      desc: '역행(-1박자). 방어 6. 소멸.',
      effects: [{ op: 'block', amount: 6, target: 'self' }],
    },
  },
  {
    id: 'acid_oil',
    name: '부식 윤활유',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'flask',
    desc: '방어 3. 부식독 3 부여.',
    effects: [
      { op: 'block', amount: 3, target: 'self' },
      { op: 'status', status: 'poison', amount: 3, target: 'selected' },
    ],
    upgraded: {
      desc: '방어 5. 부식독 4 부여.',
      effects: [
        { op: 'block', amount: 5, target: 'self' },
        { op: 'status', status: 'poison', amount: 4, target: 'selected' },
      ],
    },
  },
  {
    id: 'toxic_mist',
    name: '독안개 분사',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'all',
    motif: 'mist',
    desc: '모든 적에게 직접 피해 3, 부식독 2 부여.',
    effects: [
      { op: 'damage', amount: 3, target: 'all_enemies', kind: 'direct' },
      { op: 'status', status: 'poison', amount: 2, target: 'all_enemies' },
    ],
    upgraded: {
      desc: '모든 적에게 직접 피해 5, 부식독 3 부여.',
      effects: [
        { op: 'damage', amount: 5, target: 'all_enemies', kind: 'direct' },
        { op: 'status', status: 'poison', amount: 3, target: 'all_enemies' },
      ],
    },
  },
  {
    id: 'oil_focus',
    name: '기름칠',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    beatStep: 1,
    exhaust: true,
    targetType: 'self',
    motif: 'oil_drop',
    desc: '체력 피해 2. 에너지 +1. 소멸.',
    effects: [
      { op: 'damage', amount: 2, target: 'self', kind: 'direct', pierceBlock: true },
      { op: 'energy', amount: 1 },
    ],
    upgraded: {
      desc: '에너지 +1. 방어 3. 소멸.',
      effects: [
        { op: 'energy', amount: 1 },
        { op: 'block', amount: 3, target: 'self' },
      ],
    },
  },
  {
    id: 'clockwork_draw',
    name: '태엽 순환',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'cycle',
    desc: '방어 3. 카드 2장 뽑기. [절정] 추가로 1장 뽑기.',
    effects: [
      { op: 'block', amount: 3, target: 'self' },
      { op: 'draw', amount: 2 },
      { op: 'draw', amount: 1, when: { crescendo: true } },
    ],
    upgraded: {
      desc: '방어 5. 카드 3장 뽑기. [절정] 추가로 1장 뽑기.',
      effects: [
        { op: 'block', amount: 5, target: 'self' },
        { op: 'draw', amount: 3 },
        { op: 'draw', amount: 1, when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'shield_bash',
    name: '방패 강타',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'shield_bash',
    desc: '피해 1 (+ 현재 방어).',
    effects: [{ op: 'damage', amount: 1, scaleBy: { stat: 'block', mult: 1 }, target: 'selected' }],
    upgraded: {
      desc: '피해 4 (+ 현재 방어).',
      effects: [{ op: 'damage', amount: 4, scaleBy: { stat: 'block', mult: 1 }, target: 'selected' }],
    },
  },
  {
    id: 'crescendo_spark',
    name: '절정의 불꽃',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'starburst',
    desc: '피해 6. [절정] 추가 피해 3 및 취약 1 부여.',
    effects: [
      { op: 'damage', amount: 6, target: 'selected' },
      { op: 'damage', amount: 3, target: 'selected', when: { crescendo: true }, noCrescendo: true },
      { op: 'status', status: 'vulnerable', amount: 1, target: 'selected', when: { crescendo: true } },
    ],
    upgraded: {
      desc: '피해 8. [절정] 추가 피해 4 및 취약 2 부여.',
      effects: [
        { op: 'damage', amount: 8, target: 'selected' },
        { op: 'damage', amount: 4, target: 'selected', when: { crescendo: true }, noCrescendo: true },
        { op: 'status', status: 'vulnerable', amount: 2, target: 'selected', when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'odd_barrage',
    name: '홀수 박자 연타',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'odd_wave',
    desc: '피해 6. [1·3박자] 방어 5.',
    effects: [
      { op: 'damage', amount: 6, target: 'selected' },
      { op: 'block', amount: 5, target: 'self', when: { beatIn: [1, 3] } },
    ],
    upgraded: {
      desc: '피해 8. [1·3박자] 방어 7.',
      effects: [
        { op: 'damage', amount: 8, target: 'selected' },
        { op: 'block', amount: 7, target: 'self', when: { beatIn: [1, 3] } },
      ],
    },
  },
  {
    id: 'even_ward',
    name: '짝수 박자 장벽',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'even_ward',
    desc: '방어 6. [2·4박자] 추가 방어 3.',
    effects: [
      { op: 'block', amount: 6, target: 'self' },
      { op: 'block', amount: 3, target: 'self', when: { beatIn: [2, 4] }, noCrescendo: true },
    ],
    upgraded: {
      desc: '방어 8. [2·4박자] 추가 방어 4.',
      effects: [
        { op: 'block', amount: 8, target: 'self' },
        { op: 'block', amount: 4, target: 'self', when: { beatIn: [2, 4] }, noCrescendo: true },
      ],
    },
  },
  {
    id: 'spark_shard',
    name: '불꽃 파편',
    type: 'attack',
    rarity: 'common',
    cost: 0,
    beatStep: 1,
    exhaust: true,
    targetType: 'enemy',
    motif: 'shard',
    desc: '피해 4. [절정] 에너지 +1. 소멸.',
    effects: [
      { op: 'damage', amount: 4, target: 'selected' },
      { op: 'energy', amount: 1, when: { crescendo: true } },
    ],
    upgraded: {
      desc: '피해 6. [절정] 에너지 +1. 소멸.',
      effects: [
        { op: 'damage', amount: 6, target: 'selected' },
        { op: 'energy', amount: 1, when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'gear_toss',
    name: '부품 투척',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'toss',
    desc: '피해 11. 무작위 손패 1장 소멸.',
    effects: [
      { op: 'damage', amount: 11, target: 'selected' },
      { op: 'exhaust_hand', count: 1 },
    ],
    upgraded: {
      desc: '피해 15. 무작위 손패 1장 소멸.',
      effects: [
        { op: 'damage', amount: 15, target: 'selected' },
        { op: 'exhaust_hand', count: 1 },
      ],
    },
  },

  // ===================== UNCOMMON (20) =====================
  {
    id: 'grand_pendulum',
    name: '거대 진자',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    beatStep: 1,
    targetType: 'all',
    motif: 'grand_pendulum',
    desc: '모든 적에게 피해 11. [절정] 모든 적에게 약화 1.',
    effects: [
      { op: 'damage', amount: 11, target: 'all_enemies' },
      { op: 'status', status: 'weak', amount: 1, target: 'all_enemies', when: { crescendo: true } },
    ],
    upgraded: {
      desc: '모든 적에게 피해 15. [절정] 모든 적에게 약화 2.',
      effects: [
        { op: 'damage', amount: 15, target: 'all_enemies' },
        { op: 'status', status: 'weak', amount: 2, target: 'all_enemies', when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'triple_escapement',
    name: '삼중 탈진기',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'triple_gear',
    desc: '피해 5 × 3회.',
    effects: [{ op: 'damage', amount: 5, times: 3, target: 'selected' }],
    upgraded: {
      desc: '피해 7 × 3회.',
      effects: [{ op: 'damage', amount: 7, times: 3, target: 'selected' }],
    },
  },
  {
    id: 'venom_needle',
    name: '맹독 초침',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'needle',
    desc: '피해 5. 부식독 3 부여. [절정] 즉시 부식독 발동.',
    effects: [
      { op: 'damage', amount: 5, target: 'selected' },
      { op: 'status', status: 'poison', amount: 3, target: 'selected' },
      { op: 'trigger_status_damage', status: 'poison', target: 'selected', when: { crescendo: true } },
    ],
    upgraded: {
      desc: '피해 7. 부식독 4 부여. [절정] 즉시 부식독 발동.',
      effects: [
        { op: 'damage', amount: 7, target: 'selected' },
        { op: 'status', status: 'poison', amount: 4, target: 'selected' },
        { op: 'trigger_status_damage', status: 'poison', target: 'selected', when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'shatter_blow',
    name: '파쇄 강타',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'shatter',
    desc: '피해 9. 취약 1, 약화 1 부여.',
    effects: [
      { op: 'damage', amount: 9, target: 'selected' },
      { op: 'status', status: 'vulnerable', amount: 1, target: 'selected' },
      { op: 'status', status: 'weak', amount: 1, target: 'selected' },
    ],
    upgraded: {
      desc: '피해 12. 취약 2, 약화 2 부여.',
      effects: [
        { op: 'damage', amount: 12, target: 'selected' },
        { op: 'status', status: 'vulnerable', amount: 2, target: 'selected' },
        { op: 'status', status: 'weak', amount: 2, target: 'selected' },
      ],
    },
  },
  {
    id: 'resonance_blade',
    name: '공명 검격',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'res_blade',
    desc: '피해 4 (+ 이번 전투 절정 횟수 × 1).',
    effects: [
      { op: 'damage', amount: 4, scaleBy: { stat: 'crescendo_count', mult: 1 }, target: 'selected' },
    ],
    upgraded: {
      desc: '피해 6 (+ 이번 전투 절정 횟수 × 2).',
      effects: [
        { op: 'damage', amount: 6, scaleBy: { stat: 'crescendo_count', mult: 2 }, target: 'selected' },
      ],
    },
  },
  {
    id: 'reactive_plating',
    name: '반사 장갑',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'reactive',
    desc: '피해를 받을 때마다 방어 1을 얻습니다.',
    effects: [
      { op: 'status', status: 'reactive_plating', amount: 1, target: 'self' },
    ],
    upgraded: {
      desc: '방어 3. 피해를 받을 때마다 방어 1을 얻습니다.',
      effects: [
        { op: 'block', amount: 3, target: 'self' },
        { op: 'status', status: 'reactive_plating', amount: 1, target: 'self' },
      ],
    },
  },
  {
    id: 'shockwave_shell',
    name: '충격 파동',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'shockwave',
    desc: '방어 2. 방어를 얻을 때마다 선두 적에게 직접 피해 1.',
    effects: [
      { op: 'block', amount: 2, target: 'self' },
      { op: 'status', status: 'shockwave_shell', amount: 1, target: 'self' },
    ],
    upgraded: {
      desc: '방어 3. 방어를 얻을 때마다 선두 적에게 직접 피해 2.',
      effects: [
        { op: 'block', amount: 3, target: 'self' },
        { op: 'status', status: 'shockwave_shell', amount: 2, target: 'self' },
      ],
    },
  },
  {
    id: 'thorn_gear',
    name: '가시 톱니',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'thorns',
    desc: '가시 2를 얻습니다.',
    effects: [{ op: 'status', status: 'thorns', amount: 2, target: 'self' }],
    upgraded: {
      desc: '가시 3을 얻습니다.',
      effects: [{ op: 'status', status: 'thorns', amount: 3, target: 'self' }],
    },
  },
  {
    id: 'steady_spring',
    name: '항속 태엽',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'steady',
    desc: '턴 종료 시 방어 2를 얻습니다.',
    effects: [{ op: 'status', status: 'steady_armor', amount: 2, target: 'self' }],
    upgraded: {
      desc: '턴 종료 시 방어 3을 얻습니다.',
      effects: [{ op: 'status', status: 'steady_armor', amount: 3, target: 'self' }],
    },
  },
  {
    id: 'forge_muscle',
    name: '증기 과압',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'steam',
    desc: '힘 1을 얻습니다.',
    effects: [
      { op: 'status', status: 'strength', amount: 1, target: 'self' },
    ],
    upgraded: {
      desc: '힘 2를 얻습니다.',
      effects: [
        { op: 'status', status: 'strength', amount: 2, target: 'self' },
      ],
    },
  },
  {
    id: 'fine_calibration',
    name: '정밀 교정',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'compass',
    desc: '민첩 1을 얻습니다.',
    effects: [
      { op: 'status', status: 'dexterity', amount: 1, target: 'self' },
    ],
    upgraded: {
      desc: '민첩 2를 얻습니다.',
      effects: [
        { op: 'status', status: 'dexterity', amount: 2, target: 'self' },
      ],
    },
  },
  {
    id: 'harmonic_amp',
    name: '화음 증폭기',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'amp',
    desc: '공명 2를 얻습니다(절정 피해/방어 +2).',
    effects: [{ op: 'status', status: 'resonance', amount: 2, target: 'self' }],
    upgraded: {
      desc: '공명 4를 얻습니다(절정 피해/방어 +4).',
      effects: [{ op: 'status', status: 'resonance', amount: 4, target: 'self' }],
    },
  },
  {
    id: 'tempo_barrier',
    name: '박자 방어막',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'tempo_barrier',
    desc: '4박자(절정) 발동 시 방어 2를 얻습니다.',
    effects: [{ op: 'status', status: 'tempo_barrier', amount: 2, target: 'self' }],
    upgraded: {
      desc: '4박자(절정) 발동 시 방어 4를 얻습니다.',
      effects: [{ op: 'status', status: 'tempo_barrier', amount: 4, target: 'self' }],
    },
  },
  {
    id: 'clear_chime',
    name: '청명한 조율',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 0,
    targetType: 'self',
    motif: 'chime',
    desc: '방어 4. 모든 박자 함정을 해제하고 박자를 4로 맞춥니다.',
    effects: [
      { op: 'block', amount: 4, target: 'self' },
      { op: 'clear_beat_hazards' },
      { op: 'shift_beat', set: 4 },
    ],
    upgraded: {
      desc: '방어 7. 모든 박자 함정을 해제하고 박자를 4로 맞춥니다.',
      effects: [
        { op: 'block', amount: 7, target: 'self' },
        { op: 'clear_beat_hazards' },
        { op: 'shift_beat', set: 4 },
      ],
    },
  },
  {
    id: 'catalyst_gear',
    name: '부식 가속',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    exhaust: true,
    targetType: 'enemy',
    motif: 'catalyst',
    desc: '대상의 부식독을 2배로 늘립니다. 소멸.',
    effects: [{ op: 'double_status', status: 'poison', target: 'selected' }],
    upgraded: {
      cost: 0,
      desc: '대상의 부식독을 2배로 늘립니다. 소멸.',
      effects: [{ op: 'double_status', status: 'poison', target: 'selected' }],
    },
  },
  {
    id: 'overclock',
    name: '오버클럭',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    beatStep: 1,
    exhaust: true,
    targetType: 'self',
    motif: 'overclock',
    desc: '에너지 +2. 버림 더미에 어지럼 2장 추가. 소멸.',
    effects: [
      { op: 'energy', amount: 2 },
      { op: 'add_card', cardId: 'status_dazed', to: 'discard', count: 2 },
    ],
    upgraded: {
      desc: '에너지 +2. 카드 1장 뽑기. 어지럼 2장 추가. 소멸.',
      effects: [
        { op: 'energy', amount: 2 },
        { op: 'draw', amount: 1 },
        { op: 'add_card', cardId: 'status_dazed', to: 'discard', count: 2 },
      ],
    },
  },
  {
    id: 'brass_fortress',
    name: '황동 요새',
    type: 'skill',
    rarity: 'uncommon',
    cost: 2,
    beatStep: 1,
    targetType: 'self',
    motif: 'fortress',
    desc: '방어 12. [절정] 가시 1 획득.',
    effects: [
      { op: 'block', amount: 12, target: 'self' },
      { op: 'status', status: 'thorns', amount: 1, target: 'self', when: { crescendo: true } },
    ],
    upgraded: {
      desc: '방어 15. [절정] 가시 2 획득.',
      effects: [
        { op: 'block', amount: 15, target: 'self' },
        { op: 'status', status: 'thorns', amount: 2, target: 'self', when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'scrap_salvage',
    name: '폐품 회수',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'salvage',
    desc: '방어 8. 카드 2장 뽑기. 무작위 손패 1장 소멸.',
    effects: [
      { op: 'block', amount: 8, target: 'self' },
      { op: 'draw', amount: 2 },
      { op: 'exhaust_hand', count: 1 },
    ],
    upgraded: {
      desc: '방어 11. 카드 2장 뽑기. 무작위 손패 1장 소멸.',
      effects: [
        { op: 'block', amount: 11, target: 'self' },
        { op: 'draw', amount: 2 },
        { op: 'exhaust_hand', count: 1 },
      ],
    },
  },
  {
    id: 'chrono_surge',
    name: '시간 급류',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'surge',
    desc: '카드 2장 뽑기. 손패 1장의 이번 턴 비용 -1.',
    effects: [
      { op: 'draw', amount: 2 },
      { op: 'reduce_hand_cost', count: 1, amount: 1, duration: 'turn' },
    ],
    upgraded: {
      beatStep: 0,
      desc: '정박. 방어 4. 카드 2장 뽑기. 손패 1장 비용 -1.',
      effects: [
        { op: 'block', amount: 4, target: 'self' },
        { op: 'draw', amount: 2 },
        { op: 'reduce_hand_cost', count: 1, amount: 1, duration: 'turn' },
      ],
    },
  },
  {
    id: 'metronome_bash',
    name: '박자 강타',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'metronome',
    desc: '피해 3 (+ 현재 박자 × 2).',
    effects: [
      { op: 'damage', amount: 3, scaleBy: { stat: 'beat', mult: 2 }, target: 'selected' },
    ],
    upgraded: {
      desc: '피해 5 (+ 현재 박자 × 2).',
      effects: [
        { op: 'damage', amount: 5, scaleBy: { stat: 'beat', mult: 2 }, target: 'selected' },
      ],
    },
  },

  // ===================== RARE (10) =====================
  {
    id: 'eternal_clock',
    name: '영원의 시계',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    beatStep: 1,
    targetType: 'self',
    motif: 'eternal',
    desc: '턴이 시작되어도 방어가 사라지지 않습니다.',
    effects: [{ op: 'status', status: 'retain_block', amount: 1, target: 'self' }],
    upgraded: {
      cost: 1,
      desc: '턴이 시작되어도 방어가 사라지지 않습니다.',
      effects: [{ op: 'status', status: 'retain_block', amount: 1, target: 'self' }],
    },
  },
  {
    id: 'symphony_blade',
    name: '교향곡의 칼날',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'symphony',
    desc: '피해 6 × 2회. [절정] 카드 2장 뽑기.',
    effects: [
      { op: 'damage', amount: 6, times: 2, target: 'selected' },
      { op: 'draw', amount: 2, when: { crescendo: true } },
    ],
    upgraded: {
      desc: '피해 8 × 2회. [절정] 카드 2장 뽑기.',
      effects: [
        { op: 'damage', amount: 8, times: 2, target: 'selected' },
        { op: 'draw', amount: 2, when: { crescendo: true } },
      ],
    },
  },
  {
    id: 'crescendo_engine',
    name: '절정 기관',
    type: 'power',
    rarity: 'rare',
    cost: 1,
    beatStep: 1,
    targetType: 'self',
    motif: 'engine',
    desc: '4박자(절정)를 발동할 때마다 모든 적에게 직접 피해 2.',
    effects: [{ op: 'status', status: 'crescendo_engine', amount: 2, target: 'self' }],
    upgraded: {
      desc: '4박자(절정)를 발동할 때마다 모든 적에게 직접 피해 4.',
      effects: [{ op: 'status', status: 'crescendo_engine', amount: 4, target: 'self' }],
    },
  },
  {
    id: 'time_loop',
    name: '시간 회귀',
    type: 'skill',
    rarity: 'rare',
    cost: 0,
    beatStep: 0,
    exhaust: true,
    targetType: 'self',
    motif: 'time_loop',
    desc: '박자를 4로 맞추고 카드 1장 뽑기. 소멸.',
    effects: [
      { op: 'shift_beat', set: 4 },
      { op: 'draw', amount: 1 },
    ],
    upgraded: {
      cost: 0,
      desc: '박자를 4로 맞추고 카드 2장 뽑기. 소멸.',
      effects: [
        { op: 'shift_beat', set: 4 },
        { op: 'draw', amount: 2 },
      ],
    },
  },
  {
    id: 'aegis_pulse',
    name: '이지스 맥동',
    type: 'skill',
    rarity: 'rare',
    cost: 1,
    beatStep: 1,
    exhaust: true,
    targetType: 'self',
    motif: 'aegis',
    desc: '현재 방어를 2배로 늘립니다. 소멸.',
    effects: [{ op: 'double_block', target: 'self' }],
    upgraded: {
      desc: '방어 4 후 현재 방어를 2배로 늘립니다. 소멸.',
      effects: [
        { op: 'block', amount: 4, target: 'self' },
        { op: 'double_block', target: 'self' },
      ],
    },
  },
  {
    id: 'plague_spring',
    name: '역병 태엽',
    type: 'skill',
    rarity: 'rare',
    cost: 2,
    beatStep: 1,
    exhaust: true,
    targetType: 'all',
    motif: 'plague',
    desc: '모든 적에게 부식독 5 부여 후 즉시 발동. 소멸.',
    effects: [
      { op: 'status', status: 'poison', amount: 5, target: 'all_enemies' },
      { op: 'trigger_status_damage', status: 'poison', target: 'all_enemies' },
    ],
    upgraded: {
      desc: '모든 적에게 부식독 7 부여 후 즉시 발동. 소멸.',
      effects: [
        { op: 'status', status: 'poison', amount: 7, target: 'all_enemies' },
        { op: 'trigger_status_damage', status: 'poison', target: 'all_enemies' },
      ],
    },
  },
  {
    id: 'titan_hammer',
    name: '거인의 해머',
    type: 'attack',
    rarity: 'rare',
    cost: 3,
    beatStep: 1,
    targetType: 'enemy',
    motif: 'titan',
    desc: '피해 18. 취약 2 부여.',
    effects: [
      { op: 'damage', amount: 18, target: 'selected' },
      { op: 'status', status: 'vulnerable', amount: 2, target: 'selected' },
    ],
    upgraded: {
      desc: '피해 24. 취약 3 부여.',
      effects: [
        { op: 'damage', amount: 24, target: 'selected' },
        { op: 'status', status: 'vulnerable', amount: 3, target: 'selected' },
      ],
    },
  },
  {
    id: 'clockwork_fury',
    name: '태엽 폭주',
    type: 'attack',
    rarity: 'rare',
    cost: 1,
    beatStep: 1,
    exhaust: true,
    targetType: 'enemy',
    motif: 'fury',
    desc: '피해 4 × (이번 턴 사용한 카드 수 + 1)회 (최대 3회). 소멸.',
    effects: [
      {
        op: 'damage',
        amount: 4,
        timesBase: 1,
        timesScale: { stat: 'cards_played_turn', mult: 1 },
        timesMax: 3,
        target: 'selected',
      },
    ],
    upgraded: {
      desc: '피해 5 × (이번 턴 사용한 카드 수 + 1)회 (최대 4회). 소멸.',
      effects: [
        {
          op: 'damage',
          amount: 5,
          timesBase: 1,
          timesScale: { stat: 'cards_played_turn', mult: 1 },
          timesMax: 4,
          target: 'selected',
        },
      ],
    },
  },
  {
    id: 'alchemical_core',
    name: '연금술 노심',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    beatStep: 1,
    targetType: 'self',
    motif: 'core',
    desc: '매 턴 시작 시 에너지 +1, 버림 더미에 어지럼 2장 추가.',
    effects: [{ op: 'status', status: 'alchemical_core', amount: 1, target: 'self' }],
    upgraded: {
      cost: 1,
      desc: '매 턴 시작 시 에너지 +1, 버림 더미에 어지럼 2장 추가.',
      effects: [{ op: 'status', status: 'alchemical_core', amount: 1, target: 'self' }],
    },
  },
  {
    id: 'siphon_tick',
    name: '생명 흡입',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    beatStep: 1,
    exhaust: true,
    targetType: 'enemy',
    motif: 'siphon',
    desc: '피해 12. 입힌 체력 피해만큼 회복(최대 8). 소멸.',
    effects: [{ op: 'damage', amount: 12, lifestealCap: 8, target: 'selected' }],
    upgraded: {
      desc: '피해 16. 입힌 체력 피해만큼 회복(최대 12). 소멸.',
      effects: [{ op: 'damage', amount: 16, lifestealCap: 12, target: 'selected' }],
    },
  },
];

const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend', 'defend',
  'tempo_jab',
  'pendulum_ward',
];

  exports.STATUS_CARDS = STATUS_CARDS;
  exports.CARDS = CARDS;
  exports.STARTER_DECK = STARTER_DECK;
},

'data/relics.js': function(exports, __req) {
// Pure data definitions for all 25 Relics.

const RELICS = [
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

const STARTER_RELICS = ['brass_metronome'];

  exports.RELICS = RELICS;
  exports.STARTER_RELICS = STARTER_RELICS;
},

'data/enemies.js': function(exports, __req) {
// Pure data definitions for all 17 Enemies (12 Normal + 3 Elite + 2 Boss) & Encounter tables.

const ENEMIES = [
  // ===================== ACT 1 NORMAL (6) =====================
  {
    id: 'scrap_crawler',
    name: '고철 기생충',
    tier: 'normal',
    act: 1,
    maxHp: 34,
    motif: 'crawler',
    ai: 'cycle',
    moves: [
      { id: 'bite', type: 'attack', label: '물어뜯기', effects: [{ op: 'damage', amount: 7, target: 'player' }] },
      {
        id: 'shell_nip',
        type: 'attack_defend',
        label: '갑각 방어타',
        effects: [
          { op: 'damage', amount: 5, target: 'player' },
          { op: 'block', amount: 6, target: 'self' },
        ],
      },
    ],
  },
  {
    id: 'rust_hound',
    name: '녹슨 사냥개',
    tier: 'normal',
    act: 1,
    maxHp: 40,
    motif: 'hound',
    ai: 'weighted',
    moves: [
      { id: 'lunge', type: 'attack', label: '덮치기', weight: 45, effects: [{ op: 'damage', amount: 8, target: 'player' }] },
      { id: 'flurry', type: 'attack', label: '연속 할퀴기', weight: 35, effects: [{ op: 'damage', amount: 4, times: 2, target: 'player' }] },
      { id: 'howl', type: 'buff', label: '금속 포효', weight: 20, noRepeat: true, effects: [{ op: 'status', status: 'strength', amount: 2, target: 'self' }] },
    ],
  },
  {
    id: 'clock_moth',
    name: '태엽 나방',
    tier: 'normal',
    act: 1,
    maxHp: 32,
    motif: 'moth',
    ai: 'cycle',
    moves: [
      {
        id: 'dust_wing',
        type: 'attack_debuff',
        label: '녹가루 날개',
        effects: [
          { op: 'damage', amount: 6, target: 'player' },
          { op: 'status', status: 'weak', amount: 1, target: 'player' },
        ],
      },
      {
        id: 'chime_trap',
        type: 'debuff',
        label: '박자 교란',
        effects: [
          { op: 'block', amount: 7, target: 'self' },
          { op: 'set_beat_hazard', beat: 3, damage: 4, duration: 2 },
        ],
      },
      { id: 'dart', type: 'attack', label: '급강하', effects: [{ op: 'damage', amount: 8, target: 'player' }] },
    ],
  },
  {
    id: 'gear_slime',
    name: '톱니 점액',
    tier: 'normal',
    act: 1,
    maxHp: 46,
    motif: 'slime',
    ai: 'cycle',
    moves: [
      {
        id: 'ooze_slam',
        type: 'attack_debuff',
        label: '점액 강타',
        effects: [
          { op: 'damage', amount: 7, target: 'player' },
          { op: 'status', status: 'frail', amount: 1, target: 'player' },
        ],
      },
      {
        id: 'clog',
        type: 'debuff',
        label: '기름 막힘',
        effects: [
          { op: 'block', amount: 7, target: 'self' },
          { op: 'add_card', cardId: 'status_dazed', to: 'discard', count: 1 },
        ],
      },
      { id: 'crush', type: 'attack', label: '압착', effects: [{ op: 'damage', amount: 10, target: 'player' }] },
    ],
  },
  {
    id: 'brass_sentry',
    name: '황동 초병',
    tier: 'normal',
    act: 1,
    maxHp: 42,
    motif: 'sentry',
    initialStatuses: { thorns: 2 },
    ai: 'cycle',
    moves: [
      { id: 'spear', type: 'attack', label: '황동 창격', effects: [{ op: 'damage', amount: 7, target: 'player' }] },
      { id: 'guard', type: 'defend', label: '방패 경계', effects: [{ op: 'block', amount: 10, target: 'self' }] },
      { id: 'heavy_spear', type: 'attack', label: '관통 찌르기', effects: [{ op: 'damage', amount: 10, target: 'player' }] },
    ],
  },
  {
    id: 'ember_wisp',
    name: '불씨 정령',
    tier: 'normal',
    act: 1,
    maxHp: 34,
    motif: 'wisp',
    ai: 'cycle',
    moves: [
      {
        id: 'scorch',
        type: 'attack_debuff',
        label: '그을림',
        effects: [
          { op: 'damage', amount: 5, target: 'player' },
          { op: 'add_card', cardId: 'status_burn', to: 'discard', count: 1 },
        ],
      },
      { id: 'flare', type: 'attack', label: '불꽃 탄환', effects: [{ op: 'damage', amount: 9, target: 'player' }] },
      {
        id: 'stoke',
        type: 'buff',
        label: '화력 증폭',
        effects: [
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
          { op: 'block', amount: 5, target: 'self' },
        ],
      },
    ],
  },

  // ===================== ACT 2 NORMAL (6) =====================
  {
    id: 'iron_golem',
    name: '철갑 골렘',
    tier: 'normal',
    act: 2,
    maxHp: 80,
    motif: 'golem',
    ai: 'cycle',
    moves: [
      {
        id: 'windup',
        type: 'buff',
        label: '피스톤 충전',
        effects: [
          { op: 'block', amount: 11, target: 'self' },
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
        ],
      },
      { id: 'mega_slam', type: 'attack', label: '강철 분쇄', effects: [{ op: 'damage', amount: 16, target: 'player' }] },
      {
        id: 'fortify_hit',
        type: 'attack_defend',
        label: '압축 타격',
        effects: [
          { op: 'damage', amount: 12, target: 'player' },
          { op: 'block', amount: 8, target: 'self' },
        ],
      },
    ],
  },
  {
    id: 'chrono_assassin',
    name: '시간 암살자',
    tier: 'normal',
    act: 2,
    maxHp: 58,
    motif: 'assassin',
    ai: 'cycle',
    moves: [
      { id: 'twin_cut', type: 'attack', label: '이중 절단', effects: [{ op: 'damage', amount: 6, times: 2, target: 'player' }] },
      {
        id: 'crescendo_snare',
        type: 'debuff',
        label: '절정 봉쇄',
        effects: [
          { op: 'block', amount: 8, target: 'self' },
          { op: 'set_beat_hazard', beat: 4, damage: 5, duration: 2 },
        ],
      },
      {
        id: 'expose_slash',
        type: 'attack_debuff',
        label: '급소 베기',
        effects: [
          { op: 'damage', amount: 6, times: 2, target: 'player' },
          { op: 'status', status: 'vulnerable', amount: 1, target: 'player' },
        ],
      },
    ],
  },
  {
    id: 'acid_automaton',
    name: '산성 자동인형',
    tier: 'normal',
    act: 2,
    maxHp: 70,
    motif: 'automaton',
    ai: 'cycle',
    moves: [
      {
        id: 'corrode_spray',
        type: 'attack_debuff',
        label: '산성 분사',
        effects: [
          { op: 'damage', amount: 11, target: 'player' },
          { op: 'status', status: 'frail', amount: 2, target: 'player' },
        ],
      },
      {
        id: 'weaken_beam',
        type: 'attack_debuff',
        label: '부식 광선',
        effects: [
          { op: 'damage', amount: 12, target: 'player' },
          { op: 'status', status: 'weak', amount: 2, target: 'player' },
        ],
      },
      {
        id: 'overpressure',
        type: 'buff',
        label: '과압 장갑',
        effects: [
          { op: 'block', amount: 12, target: 'self' },
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
        ],
      },
    ],
  },
  {
    id: 'pendulum_knight',
    name: '진자 기사',
    tier: 'normal',
    act: 2,
    maxHp: 74,
    motif: 'knight',
    initialStatuses: { thorns: 2 },
    ai: 'cycle',
    moves: [
      { id: 'cleave', type: 'attack', label: '진자 대검', effects: [{ op: 'damage', amount: 14, target: 'player' }] },
      {
        id: 'aegis_thrust',
        type: 'attack_defend',
        label: '방벽 돌진',
        effects: [
          { op: 'damage', amount: 10, target: 'player' },
          { op: 'block', amount: 10, target: 'self' },
        ],
      },
      {
        id: 'rally',
        type: 'buff',
        label: '태엽 결의',
        effects: [
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
          { op: 'block', amount: 8, target: 'self' },
        ],
      },
    ],
  },
  {
    id: 'void_tick',
    name: '공허 진드기',
    tier: 'normal',
    act: 2,
    maxHp: 60,
    motif: 'tick',
    ai: 'cycle',
    moves: [
      {
        id: 'singe_bite',
        type: 'attack_debuff',
        label: '공허 화상',
        effects: [
          { op: 'damage', amount: 10, target: 'player' },
          { op: 'add_card', cardId: 'status_burn', to: 'discard', count: 1 },
        ],
      },
      { id: 'triple_sting', type: 'attack', label: '삼연 침공', effects: [{ op: 'damage', amount: 5, times: 3, target: 'player' }] },
      {
        id: 'beat_web',
        type: 'debuff',
        label: '박자 덫',
        effects: [
          { op: 'block', amount: 10, target: 'self' },
          { op: 'set_beat_hazard', beat: 2, damage: 5, duration: 2 },
        ],
      },
    ],
  },
  {
    id: 'furnace_drake',
    name: '용광로 비룡',
    tier: 'normal',
    act: 2,
    maxHp: 82,
    motif: 'drake',
    ai: 'cycle',
    moves: [
      { id: 'flame_claw', type: 'attack', label: '화염 발톱', effects: [{ op: 'damage', amount: 15, target: 'player' }] },
      {
        id: 'cinder_breath',
        type: 'attack_debuff',
        label: '재의 숨결',
        effects: [
          { op: 'damage', amount: 10, target: 'player' },
          { op: 'add_card', cardId: 'status_burn', to: 'discard', count: 2 },
        ],
      },
      {
        id: 'furnace_roar',
        type: 'buff',
        label: '노심 가열',
        effects: [
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
          { op: 'block', amount: 8, target: 'self' },
        ],
      },
    ],
  },

  // ===================== ELITES (3) =====================
  {
    id: 'brass_colossus',
    name: '황동 거상',
    tier: 'elite',
    act: 1,
    maxHp: 84,
    act2HpBonus: 32,
    act2DamageBonus: 3,
    motif: 'colossus',
    initialStatuses: { thorns: 2 },
    ai: 'cycle',
    moves: [
      {
        id: 'forge_guard',
        type: 'buff',
        label: '거상 예열',
        effects: [
          { op: 'block', amount: 10, target: 'self' },
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
        ],
      },
      { id: 'colossus_slam', type: 'attack', label: '대지 강타', effects: [{ op: 'damage', amount: 14, target: 'player' }] },
      {
        id: 'twin_crush',
        type: 'attack_debuff',
        label: '양손 압쇄',
        effects: [
          { op: 'damage', amount: 7, times: 2, target: 'player' },
          { op: 'status', status: 'vulnerable', amount: 1, target: 'player' },
        ],
      },
    ],
  },
  {
    id: 'dissonant_chorus',
    name: '불협화음 합창단',
    tier: 'elite',
    act: 1,
    maxHp: 78,
    act2HpBonus: 28,
    act2DamageBonus: 3,
    motif: 'chorus',
    ai: 'cycle',
    moves: [
      {
        id: 'dissonance_wave',
        type: 'attack_debuff',
        label: '불협 파동',
        effects: [
          { op: 'damage', amount: 10, target: 'player' },
          { op: 'set_beat_hazard', beat: 3, damage: 5, duration: 2 },
        ],
      },
      {
        id: 'sonic_shriek',
        type: 'attack_debuff',
        label: '균열의 합창',
        effects: [
          { op: 'damage', amount: 6, times: 2, target: 'player' },
          { op: 'add_card', cardId: 'status_dazed', to: 'discard', count: 1 },
        ],
      },
      {
        id: 'discord_shield',
        type: 'debuff',
        label: '절정 왜곡',
        effects: [
          { op: 'block', amount: 11, target: 'self' },
          { op: 'set_beat_hazard', beat: 4, damage: 5, duration: 2 },
          { op: 'status', status: 'weak', amount: 2, target: 'player' },
        ],
      },
    ],
  },
  {
    id: 'chrono_reaper',
    name: '시간 수확자',
    tier: 'elite',
    act: 1,
    maxHp: 86,
    act2HpBonus: 32,
    act2DamageBonus: 3,
    motif: 'reaper',
    ai: 'cycle',
    moves: [
      { id: 'scythe', type: 'attack', label: '초침 낫질', effects: [{ op: 'damage', amount: 12, target: 'player' }] },
      { id: 'reap_flurry', type: 'attack', label: '삼연 수확', effects: [{ op: 'damage', amount: 5, times: 3, target: 'player' }] },
      {
        id: 'hourglass_curse',
        type: 'buff',
        label: '모래시계 가속',
        effects: [
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
          { op: 'status', status: 'frail', amount: 2, target: 'player' },
        ],
      },
    ],
  },

  // ===================== BOSSES (2) =====================
  {
    id: 'iron_constellation',
    name: '철갑 성좌',
    tier: 'boss',
    act: 1,
    maxHp: 104,
    motif: 'boss_constellation',
    initialStatuses: { thorns: 1, enemy_plating: 2 },
    ai: 'cycle',
    moves: [
      {
        id: 'stellar_shell',
        type: 'buff',
        label: '성좌 기동',
        effects: [
          { op: 'block', amount: 9, target: 'self' },
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
        ],
      },
      { id: 'orbit_beam', type: 'attack', label: '궤도 포격', effects: [{ op: 'damage', amount: 12, target: 'player' }] },
      {
        id: 'eclipse_snare',
        type: 'attack_debuff',
        label: '일식 파동',
        effects: [
          { op: 'damage', amount: 6, times: 2, target: 'player' },
          { op: 'set_beat_hazard', beat: 4, damage: 5, duration: 2 },
        ],
      },
      {
        id: 'gravity_fall',
        type: 'attack_debuff',
        label: '중력 낙하',
        effects: [
          { op: 'damage', amount: 14, target: 'player' },
          { op: 'status', status: 'vulnerable', amount: 1, target: 'player' },
        ],
      },
    ],
  },
  {
    id: 'chrono_sovereign',
    name: '시간의 군주',
    tier: 'boss',
    act: 2,
    maxHp: 144,
    motif: 'boss_sovereign',
    initialStatuses: { thorns: 1 },
    ai: 'cycle',
    moves: [
      {
        id: 'sovereign_edict',
        type: 'buff',
        label: '시간의 칙령',
        effects: [
          { op: 'block', amount: 12, target: 'self' },
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
          { op: 'set_beat_hazard', beat: 3, damage: 5, duration: 2 },
        ],
      },
      { id: 'twin_pendulum', type: 'attack', label: '쌍진자 절단', effects: [{ op: 'damage', amount: 8, times: 2, target: 'player' }] },
      {
        id: 'temporal_crush',
        type: 'attack_debuff',
        label: '시공 붕괴',
        effects: [
          { op: 'damage', amount: 14, target: 'player' },
          { op: 'status', status: 'frail', amount: 2, target: 'player' },
        ],
      },
      {
        id: 'chrono_storm',
        type: 'attack_debuff',
        label: '태엽 폭풍',
        effects: [
          { op: 'damage', amount: 6, times: 3, target: 'player' },
          { op: 'add_card', cardId: 'status_burn', to: 'discard', count: 1 },
        ],
      },
      {
        id: 'grand_overclock',
        type: 'buff',
        label: '영원의 가속',
        effects: [
          { op: 'block', amount: 13, target: 'self' },
          { op: 'status', status: 'strength', amount: 2, target: 'self' },
        ],
      },
    ],
  },
];

const ENCOUNTERS = {
  act1Easy: [
    { name: '고철 기생충', enemies: ['scrap_crawler'] },
    { name: '녹슨 사냥개', enemies: ['rust_hound'] },
    { name: '태엽 나방', enemies: ['clock_moth'] },
    { name: '불씨 정령', enemies: ['ember_wisp'] },
  ],
  act1: [
    { name: '고철 기생충 무리', enemies: ['scrap_crawler', 'scrap_crawler'] },
    { name: '사냥개와 나방', enemies: ['rust_hound', 'clock_moth'] },
    { name: '톱니 점액', enemies: ['gear_slime'] },
    { name: '황동 초병', enemies: ['brass_sentry'] },
    { name: '불씨와 기생충', enemies: ['ember_wisp', 'scrap_crawler'] },
    { name: '초병과 나방', enemies: ['brass_sentry', 'clock_moth'] },
  ],
  act2: [
    { name: '철갑 골렘', enemies: ['iron_golem'] },
    { name: '시간 암살자 둘', enemies: ['chrono_assassin', 'chrono_assassin'] },
    { name: '산성 자동인형', enemies: ['acid_automaton'] },
    { name: '진자 기사', enemies: ['pendulum_knight'] },
    { name: '공허 진드기와 암살자', enemies: ['void_tick', 'chrono_assassin'] },
    { name: '용광로 비룡', enemies: ['furnace_drake'] },
  ],
  elite: [
    { name: '엘리트 · 황동 거상', enemies: ['brass_colossus'] },
    { name: '엘리트 · 불협화음 합창단', enemies: ['dissonant_chorus'] },
    { name: '엘리트 · 시간 수확자', enemies: ['chrono_reaper'] },
  ],
  boss1: [{ name: '1막 보스 · 철갑 성좌', enemies: ['iron_constellation'] }],
  boss2: [{ name: '최종 보스 · 시간의 군주', enemies: ['chrono_sovereign'] }],
};

  exports.ENEMIES = ENEMIES;
  exports.ENCOUNTERS = ENCOUNTERS;
},

'data/events.js': function(exports, __req) {
// Pure data definitions for all 10 Spire Events.

const EVENTS = [
  {
    id: 'broken_orrery',
    name: '부서진 천체의',
    desc: '멈춰 선 거대한 황동 천체의 안에서 미약한 공명이 울립니다. 손을 뻗어 부품을 꺼낼 수 있을 것 같습니다.',
    options: [
      {
        label: '태엽 틈으로 손을 넣는다 (체력 -8, 무작위 유물 1개 획득)',
        requireHp: 9,
        actions: [
          { op: 'lose_hp', amount: 8 },
          { op: 'random_relic' },
        ],
      },
      {
        label: '떨어진 황금 조각만 줍는다 (골드 +55G)',
        actions: [{ op: 'gold', amount: 55 }],
      },
      {
        label: '조용히 지나간다 (체력 +6 회복)',
        actions: [{ op: 'heal', amount: 6 }],
      },
    ],
  },
  {
    id: 'clockmakers_bench',
    name: '시계공의 작업대',
    desc: '정교한 공구들이 놓인 작업대를 발견했습니다. 덱의 카드를 다듬거나 불필요한 부품을 덜어낼 수 있습니다.',
    options: [
      {
        label: '무작위 카드 1장을 정밀 강화한다',
        actions: [{ op: 'upgrade_random', count: 1 }],
      },
      {
        label: '기본 카드 1장을 분해하여 제거한다',
        actions: [{ op: 'remove_starter_or_random' }],
      },
      {
        label: '잠시 눈을 붙인다 (체력 +14 회복)',
        actions: [{ op: 'heal', amount: 14 }],
      },
    ],
  },
  {
    id: 'golden_pendulum',
    name: '황금 진자의 거래',
    desc: '얼굴 없는 수집가가 진자를 흔들며 희귀한 설계도를 내밉니다.',
    options: [
      {
        label: '45G를 지불하고 희귀 카드 1장을 구매한다',
        requireGold: 45,
        actions: [
          { op: 'gold', amount: -45 },
          { op: 'random_card', rarities: ['rare'] },
        ],
      },
      {
        label: '피의 대가를 바친다 (체력 -6, 골드 +75G)',
        requireHp: 7,
        actions: [
          { op: 'lose_hp', amount: 6 },
          { op: 'gold', amount: 75 },
        ],
      },
      {
        label: '거절하고 떠난다',
        actions: [],
      },
    ],
  },
  {
    id: 'alchemist_vat',
    name: '연금술사의 수조',
    desc: '푸른 인광이 일렁이는 수조 옆에 강화 용액이 놓여 있습니다.',
    options: [
      {
        label: '영약을 마신다 (최대 체력 +6)',
        actions: [{ op: 'max_hp', amount: 6 }],
      },
      {
        label: '용액에 카드를 담근다 (체력 -9, 무작위 카드 2장 강화)',
        requireHp: 10,
        actions: [
          { op: 'lose_hp', amount: 9 },
          { op: 'upgrade_random', count: 2 },
        ],
      },
      {
        label: '남은 시약을 팔아 챙긴다 (골드 +45G)',
        actions: [{ op: 'gold', amount: 45 }],
      },
    ],
  },
  {
    id: 'whispering_gears',
    name: '속삭이는 톱니',
    desc: '벽면의 톱니바퀴들이 4박자로 맞물리며 새로운 형태를 제안합니다.',
    options: [
      {
        label: '기본 카드 1장을 고급/희귀 카드로 변환한다',
        actions: [{ op: 'transform_starter' }],
      },
      {
        label: '톱니를 뜯어낸다 (체력 -9, 일반 유물 1개 획득)',
        requireHp: 10,
        actions: [
          { op: 'lose_hp', amount: 9 },
          { op: 'random_relic', rarities: ['common', 'uncommon'] },
        ],
      },
      {
        label: '무시한다',
        actions: [],
      },
    ],
  },
  {
    id: 'abandoned_forge',
    name: '버려진 대장간',
    desc: '꺼져가는 화덕에 아직 온기가 남아 있습니다.',
    options: [
      {
        label: '카드를 벼린다 (무작위 카드 1장 강화 + 25G)',
        actions: [
          { op: 'upgrade_random', count: 1 },
          { op: 'gold', amount: 25 },
        ],
      },
      {
        label: '화덕 옆에서 휴식한다 (체력 +18 회복)',
        actions: [{ op: 'heal', amount: 18 }],
      },
    ],
  },
  {
    id: 'cursed_vault',
    name: '봉인된 금고',
    desc: '날카로운 태엽 덫이 걸린 금고 문이 반쯤 열려 있습니다.',
    options: [
      {
        label: '금화를 낚아챈다 (체력 -9, 골드 +95G)',
        requireHp: 10,
        actions: [
          { op: 'lose_hp', amount: 9 },
          { op: 'gold', amount: 95 },
        ],
      },
      {
        label: '깊숙한 유물함을 연다 (체력 -11, 무작위 유물 1개)',
        requireHp: 12,
        actions: [
          { op: 'lose_hp', amount: 11 },
          { op: 'random_relic' },
        ],
      },
      {
        label: '위험을 피한다',
        actions: [],
      },
    ],
  },
  {
    id: 'wandering_tinker',
    name: '방랑 수리공',
    desc: '등에 시계탑 부품을 진 수리공이 저렴한 수리를 제안합니다.',
    options: [
      {
        label: '50G로 기본 카드 1장 제거',
        requireGold: 50,
        actions: [
          { op: 'gold', amount: -50 },
          { op: 'remove_starter_or_random' },
        ],
      },
      {
        label: '35G로 무작위 카드 1장 강화',
        requireGold: 35,
        actions: [
          { op: 'gold', amount: -35 },
          { op: 'upgrade_random', count: 1 },
        ],
      },
      {
        label: '차만 얻어 마신다 (체력 +10 회복)',
        actions: [{ op: 'heal', amount: 10 }],
      },
    ],
  },
  {
    id: 'echo_mirror',
    name: '잔향의 거울',
    desc: '거울 속에는 당신의 가장 강력한 카드가 한 장 더 비치고 있습니다.',
    options: [
      {
        label: '거울을 깨뜨려 복제한다 (체력 -6, 비기본 카드 1장 복제)',
        requireHp: 7,
        actions: [
          { op: 'lose_hp', amount: 6 },
          { op: 'duplicate_best' },
        ],
      },
      {
        label: '거울의 빛을 쬔다 (체력 +15 회복)',
        actions: [{ op: 'heal', amount: 15 }],
      },
    ],
  },
  {
    id: 'harmonic_shrine',
    name: '화음의 제단',
    desc: '네 개의 종이 완벽한 4박자 화음으로 울리는 고대 제단입니다.',
    options: [
      {
        label: '생명의 축복을 받는다 (최대 체력 +5)',
        actions: [{ op: 'max_hp', amount: 5 }],
      },
      {
        label: '제단의 설계도를 받는다 (고급 카드 1장 + 30G)',
        actions: [
          { op: 'random_card', rarities: ['uncommon'] },
          { op: 'gold', amount: 30 },
        ],
      },
      {
        label: '기도로 상처를 치유한다 (최대 체력의 22% 회복)',
        actions: [{ op: 'heal', pct: 0.22 }],
      },
    ],
  },
];

  exports.EVENTS = EVENTS;
},

'data/registry.js': function(exports, __req) {
// Unified Data Registry combining all pure data modules.

const { POWERS } = __req('data/powers.js');
const { CARDS, STATUS_CARDS, STARTER_DECK } = __req('data/cards.js');
const { RELICS, STARTER_RELICS } = __req('data/relics.js');
const { ENEMIES, ENCOUNTERS } = __req('data/enemies.js');
const { EVENTS } = __req('data/events.js');

function createRegistry() {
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

  exports.createRegistry = createRegistry;
},

'engine/effects.js': function(exports, __req) {
// Data-driven calculation engine with complete human-readable formula explanations.
// ZERO card, relic, enemy, or power IDs appear in this file.

const CRESCENDO_BEAT = 4;
const CRESCENDO_MULTIPLIER = 1.5;

function getStatusValue(entity, statusId) {
  return (entity && entity.statuses && entity.statuses[statusId]) || 0;
}

function getScaleValue(combat, actor, card, scaleBy) {
  if (!scaleBy) return 0;
  const mult = scaleBy.mult ?? 1;
  switch (scaleBy.stat) {
    case 'block':
      return (actor.block || 0) * mult;
    case 'beat':
      return (combat.beat || 1) * mult;
    case 'crescendo_count':
      return (combat.stats.crescendos || 0) * mult;
    case 'cards_played_turn':
      return (combat.turnStats.cardsPlayed || 0) * mult;
    case 'exhaust_count':
      return (combat.exhaustPile ? combat.exhaustPile.length : 0) * mult;
    case 'status':
      return getStatusValue(actor, scaleBy.status) * mult;
    default:
      return 0;
  }
}

function getScaleLabel(scaleBy) {
  if (!scaleBy) return '';
  switch (scaleBy.stat) {
    case 'block': return '현재 방어';
    case 'beat': return '현재 박자';
    case 'crescendo_count': return '절정 횟수';
    case 'cards_played_turn': return '이번 턴 사용 카드';
    case 'exhaust_count': return '소멸 카드 수';
    case 'status': return scaleBy.label || scaleBy.status;
    default: return scaleBy.stat;
  }
}

function collectStatusModifiers(entity, registry, prop) {
  const out = [];
  if (!entity || !entity.statuses) return out;
  const statusIds = Object.keys(entity.statuses);
  for (let i = 0; i < statusIds.length; i++) {
    const id = statusIds[i];
    const stacks = entity.statuses[id];
    if (!stacks) continue;
    const def = registry.powers[id];
    if (!def || def[prop] === undefined) continue;
    out.push({ id, name: def.name, stacks, val: def[prop], def });
  }
  return out;
}

function collectRelicModifiers(combat, registry, prop) {
  const out = [];
  if (!combat || !combat.relics) return out;
  for (let i = 0; i < combat.relics.length; i++) {
    const relicId = combat.relics[i];
    const def = registry.relics[relicId];
    if (!def || !def.modifiers || def.modifiers[prop] === undefined) continue;
    out.push({ id: relicId, name: def.name, val: def.modifiers[prop] });
  }
  return out;
}

function getCardSpec(cardInstance, registry) {
  const def = registry.cards[cardInstance.cardId];
  if (!def) return null;
  if (cardInstance.upgraded && def.upgraded) {
    return {
      ...def,
      ...def.upgraded,
      name: def.name + '+',
      effects: def.upgraded.effects || def.effects,
      cost: def.upgraded.cost !== undefined ? def.upgraded.cost : def.cost,
      beatStep: def.upgraded.beatStep !== undefined ? def.upgraded.beatStep : def.beatStep,
      desc: def.upgraded.desc || def.desc,
    };
  }
  return def;
}

function getCardCostInfo(combat, cardInstance, registry) {
  const spec = getCardSpec(cardInstance, registry);
  const base = spec ? spec.cost : 0;
  if (base < 0) {
    return { cost: -1, base, steps: [{ text: '사용 불가' }], formula: '사용 불가' };
  }
  let cur = base;
  const steps = [{ text: `기본 비용 ${base}` }];
  if (cardInstance.costDeltaCombat) {
    cur += cardInstance.costDeltaCombat;
    const sign = cardInstance.costDeltaCombat >= 0 ? '+' : '';
    steps.push({ text: `전투 조정 ${sign}${cardInstance.costDeltaCombat} = ${cur}` });
  }
  if (cardInstance.costDeltaTurn) {
    cur += cardInstance.costDeltaTurn;
    const sign = cardInstance.costDeltaTurn >= 0 ? '+' : '';
    steps.push({ text: `이번 턴 조정 ${sign}${cardInstance.costDeltaTurn} = ${cur}` });
  }
  if (cardInstance.costOverrideTurn !== undefined && cardInstance.costOverrideTurn !== null) {
    cur = cardInstance.costOverrideTurn;
    steps.push({ text: `이번 턴 고정 = ${cur}` });
  }
  const finalCost = Math.max(0, cur);
  if (finalCost !== cur) {
    steps.push({ text: `최소 0 보정 = ${finalCost}` });
  }
  return {
    cost: finalCost,
    base,
    steps,
    formula: steps.map((s) => s.text).join(', '),
  };
}

function matchesCondition(combat, when) {
  if (!when) return true;
  if (when.beat !== undefined && combat.beat !== when.beat) return false;
  if (when.beatIn && !when.beatIn.includes(combat.beat)) return false;
  if (when.crescendo && combat.beat !== CRESCENDO_BEAT) return false;
  if (when.playerBlockZero && (combat.player.block || 0) !== 0) return false;
  if (when.minBlock !== undefined && (combat.player.block || 0) < when.minBlock) return false;
  return true;
}

/**
 * Compute and explain Attack or Direct damage from `attacker` to `defender`.
 * Used identically by card previews, enemy intent previews, AND actual combat execution.
 */
function computeDamage(combat, registry, opts) {
  const {
    baseAmount = 0,
    scaleBy = null,
    attacker,
    defender = null,
    isAttack = true,
    isCard = false,
    allowCrescendo = false,
    extraFlat = 0,
    extraLabel = null,
    skipFormula = false,
  } = opts;

  let val = baseAmount;
  const parts = skipFormula ? null : [`기본 ${baseAmount}`];

  if (scaleBy) {
    const scaled = getScaleValue(combat, attacker, null, scaleBy);
    if (scaled !== 0) {
      val += scaled;
      if (parts) {
        const sign = scaled >= 0 ? '+' : '';
        parts.push(`${getScaleLabel(scaleBy)} ${sign}${scaled} = ${val}`);
      }
    }
  }

  if (extraFlat) {
    val += extraFlat;
    if (parts) {
      const sign = extraFlat >= 0 ? '+' : '';
      parts.push(`${extraLabel || '보너스'} ${sign}${extraFlat} = ${val}`);
    }
  }

  // Crescendo bonus applies to player cards played on Beat 4 (before multiplicative debuffs)
  const isCrescendo = allowCrescendo && isCard && combat.beat === CRESCENDO_BEAT;
  if (isAttack && attacker) {
    // Additive outgoing attack bonuses (e.g. Strength)
    const adds = collectStatusModifiers(attacker, registry, 'outgoingAttackAdd');
    for (let i = 0; i < adds.length; i++) {
      const m = adds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) {
          const sign = delta >= 0 ? '+' : '';
          parts.push(`${m.name} ${sign}${delta} = ${val}`);
        }
      }
    }

    // Player relic flat attack bonuses
    if (attacker === combat.player) {
      const rAdds = collectRelicModifiers(combat, registry, 'outgoingAttackAdd');
      for (let i = 0; i < rAdds.length; i++) {
        val += rAdds[i].val;
        if (parts) parts.push(`${rAdds[i].name} +${rAdds[i].val} = ${val}`);
      }
    }
  }

  if (isCrescendo) {
    const nextVal = Math.floor(val * CRESCENDO_MULTIPLIER);
    if (parts) parts.push(`4박자 절정 ×${CRESCENDO_MULTIPLIER} = ${nextVal}`);
    val = nextVal;

    // Additive Resonance bonus on Crescendo
    const resAdds = collectStatusModifiers(attacker, registry, 'crescendoBonusAdd');
    for (let i = 0; i < resAdds.length; i++) {
      const m = resAdds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) parts.push(`${m.name} +${delta} = ${val}`);
      }
    }
  }

  if (isAttack && attacker) {
    // Multiplicative outgoing attack modifiers (e.g. Weak ×0.75)
    const mults = collectStatusModifiers(attacker, registry, 'outgoingAttackMult');
    for (let i = 0; i < mults.length; i++) {
      const m = mults[i];
      const nextVal = Math.floor(val * m.val);
      if (parts) parts.push(`${m.name} ×${m.val} = ${nextVal}`);
      val = nextVal;
    }
  }

  if (isAttack && defender) {
    // Multiplicative incoming attack modifiers (e.g. Vulnerable ×1.5)
    const inMults = collectStatusModifiers(defender, registry, 'incomingAttackMult');
    for (let i = 0; i < inMults.length; i++) {
      const m = inMults[i];
      const nextVal = Math.floor(val * m.val);
      if (parts) parts.push(`${m.name} ×${m.val} = ${nextVal}`);
      val = nextVal;
    }
  }

  if (val < 0) {
    val = 0;
    if (parts) parts.push('최소 0 보정 = 0');
  }

  return {
    value: val,
    base: baseAmount,
    isCrescendo,
    formula: parts ? parts.join(', ') : '',
  };
}

/**
 * Compute and explain Block gained by `actor`.
 */
function computeBlock(combat, registry, opts) {
  const {
    baseAmount = 0,
    scaleBy = null,
    actor,
    isCard = false,
    allowCrescendo = false,
    skipFormula = false,
  } = opts;

  let val = baseAmount;
  const parts = skipFormula ? null : [`기본 ${baseAmount}`];

  if (scaleBy) {
    const scaled = getScaleValue(combat, actor, null, scaleBy);
    if (scaled !== 0) {
      val += scaled;
      if (parts) parts.push(`${getScaleLabel(scaleBy)} +${scaled} = ${val}`);
    }
  }

  if (isCard && actor) {
    const adds = collectStatusModifiers(actor, registry, 'blockAdd');
    for (let i = 0; i < adds.length; i++) {
      const m = adds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) {
          const sign = delta >= 0 ? '+' : '';
          parts.push(`${m.name} ${sign}${delta} = ${val}`);
        }
      }
    }
  }

  const isCrescendo = allowCrescendo && isCard && combat.beat === CRESCENDO_BEAT;
  if (isCrescendo) {
    const nextVal = Math.floor(val * CRESCENDO_MULTIPLIER);
    if (parts) parts.push(`4박자 절정 ×${CRESCENDO_MULTIPLIER} = ${nextVal}`);
    val = nextVal;

    const resAdds = collectStatusModifiers(actor, registry, 'crescendoBonusAdd');
    for (let i = 0; i < resAdds.length; i++) {
      const m = resAdds[i];
      const delta = m.stacks * (typeof m.val === 'number' ? m.val : 1);
      if (delta !== 0) {
        val += delta;
        if (parts) parts.push(`${m.name} +${delta} = ${val}`);
      }
    }
  }

  if (isCard && actor) {
    const mults = collectStatusModifiers(actor, registry, 'blockMult');
    for (let i = 0; i < mults.length; i++) {
      const m = mults[i];
      const nextVal = Math.floor(val * m.val);
      if (parts) parts.push(`${m.name} ×${m.val} = ${nextVal}`);
      val = nextVal;
    }
  }

  if (val < 0) {
    val = 0;
    if (parts) parts.push('최소 0 보정 = 0');
  }

  return {
    value: val,
    base: baseAmount,
    isCrescendo,
    formula: parts ? parts.join(', ') : '',
  };
}

/**
 * Single source of truth for previewing AND resolving an enemy's attack intent.
 */
function computeEnemyIntentPreview(combat, enemy, registry, skipFormula = false) {
  const intent = enemy.intent;
  if (!intent) return null;
  const preview = {
    type: intent.type,
    label: intent.label || intent.type,
    damagePerHit: 0,
    hits: 0,
    totalDamage: 0,
    damageFormula: '',
    block: 0,
    blockFormula: '',
    extras: [],
  };

  const effects = intent.effects || [];
  for (let i = 0; i < effects.length; i++) {
    const eff = effects[i];
    if (eff.op === 'damage' && eff.kind !== 'direct') {
      const hits = eff.times || 1;
      const calc = computeDamage(combat, registry, {
        baseAmount: eff.amount,
        attacker: enemy,
        defender: combat.player,
        isAttack: true,
        isCard: false,
        allowCrescendo: false,
        skipFormula,
      });
      preview.damagePerHit = calc.value;
      preview.hits = hits;
      preview.totalDamage = calc.value * hits;
      if (!skipFormula) {
        preview.damageFormula = hits > 1
          ? `${calc.formula} (×${hits}타 = 총 ${preview.totalDamage})`
          : calc.formula;
      }
    } else if (eff.op === 'block') {
      const bCalc = computeBlock(combat, registry, {
        baseAmount: eff.amount,
        actor: enemy,
        isCard: false,
        allowCrescendo: false,
        skipFormula,
      });
      preview.block += bCalc.value;
      if (!skipFormula) preview.blockFormula = bCalc.formula;
    } else if (eff.op === 'status') {
      const pDef = registry.powers[eff.status];
      const name = pDef ? pDef.name : eff.status;
      preview.extras.push(`${name} ${eff.amount}`);
    } else if (eff.op === 'set_beat_hazard') {
      preview.extras.push(`${eff.beat}박자 함정(${eff.damage})`);
    } else if (eff.op === 'add_card') {
      const cDef = registry.cards[eff.cardId] || registry.statusCards[eff.cardId];
      preview.extras.push(`${cDef ? cDef.name : eff.cardId} ×${eff.count || 1}`);
    }
  }
  return preview;
}

/**
 * Preview all dynamic numbers on a player card against an optional target enemy.
 */
function explainCard(combat, cardInstance, registry, targetEnemy = null) {
  const spec = getCardSpec(cardInstance, registry);
  if (!spec) return null;
  const costInfo = getCardCostInfo(combat, cardInstance, registry);
  const effects = [];
  const isCrescendo = combat.beat === CRESCENDO_BEAT;

  for (let i = 0; i < spec.effects.length; i++) {
    const eff = spec.effects[i];
    const active = matchesCondition(combat, eff.when);
    if (eff.op === 'damage') {
      const isAttack = eff.kind !== 'direct';
      let times = eff.times || 1;
      if (eff.timesScale) {
        times = Math.min(
          eff.timesMax || 99,
          (eff.timesBase || 0) + getScaleValue(combat, combat.player, cardInstance, eff.timesScale)
        );
      }
      const calc = computeDamage(combat, registry, {
        baseAmount: eff.amount,
        scaleBy: eff.scaleBy,
        attacker: combat.player,
        defender: targetEnemy,
        isAttack,
        isCard: true,
        allowCrescendo: !eff.noCrescendo,
      });
      effects.push({
        op: 'damage',
        active,
        value: calc.value,
        times,
        total: calc.value * times,
        formula: times > 1 ? `${calc.formula} (×${times}타 = ${calc.value * times})` : calc.formula,
        when: eff.when || null,
        target: eff.target,
      });
    } else if (eff.op === 'block') {
      const calc = computeBlock(combat, registry, {
        baseAmount: eff.amount,
        scaleBy: eff.scaleBy,
        actor: combat.player,
        isCard: true,
        allowCrescendo: !eff.noCrescendo,
      });
      effects.push({
        op: 'block',
        active,
        value: calc.value,
        formula: calc.formula,
        when: eff.when || null,
      });
    } else {
      effects.push({
        op: eff.op,
        active,
        amount: eff.amount,
        status: eff.status,
        when: eff.when || null,
      });
    }
  }

  return {
    spec,
    costInfo,
    isCrescendo,
    effects,
  };
}

  exports.getStatusValue = getStatusValue;
  exports.getScaleValue = getScaleValue;
  exports.getScaleLabel = getScaleLabel;
  exports.getCardSpec = getCardSpec;
  exports.getCardCostInfo = getCardCostInfo;
  exports.matchesCondition = matchesCondition;
  exports.computeDamage = computeDamage;
  exports.computeBlock = computeBlock;
  exports.computeEnemyIntentPreview = computeEnemyIntentPreview;
  exports.explainCard = explainCard;
  exports.CRESCENDO_BEAT = CRESCENDO_BEAT;
  exports.CRESCENDO_MULTIPLIER = CRESCENDO_MULTIPLIER;
},

'engine/rng.js': function(exports, __req) {
// Deterministic, serializable PRNG (Mulberry32)
// Entire RNG state is a single uint32 integer so save/resume is bit-exact.

function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed ?? '1');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

function createRng(seed) {
  return { state: normalizeSeed(seed) };
}

function nextFloat(rng) {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function nextInt(rng, min, max) {
  if (max <= min) return min;
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

function pickOne(rng, arr) {
  if (!arr || arr.length === 0) return undefined;
  return arr[Math.floor(nextFloat(rng) * arr.length)];
}

function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(rng) * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickWeighted(rng, items, weightFn) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += Math.max(0, weightFn(items[i]));
  }
  if (total <= 0) return items[0];
  let roll = nextFloat(rng) * total;
  for (let i = 0; i < items.length; i++) {
    roll -= Math.max(0, weightFn(items[i]));
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

function forkRng(rng, salt) {
  const s = (nextInt(rng, 1, 0x7fffffff) ^ normalizeSeed(salt)) >>> 0;
  return createRng(s);
}

  exports.normalizeSeed = normalizeSeed;
  exports.createRng = createRng;
  exports.nextFloat = nextFloat;
  exports.nextInt = nextInt;
  exports.pickOne = pickOne;
  exports.shuffle = shuffle;
  exports.pickWeighted = pickWeighted;
  exports.forkRng = forkRng;
},

'engine/cascade.js': function(exports, __req) {
// Deterministic FIFO Event Cascade Engine with Priority Ordering & Infinite Loop Guard.
//
// Processing Order Rules:
//   1. FIFO Event Queue: Events emitted by an action or trigger are queued at the tail
//      and processed strictly in arrival order.
//   2. Deterministic Listener Priority within an Event:
//        (a) Explicit trigger.priority ascending (default 50)
//        (b) Source layer: relic (acquisition order) -> player_power -> enemy_power (left-to-right) -> beat_hazard
//        (c) Trigger declaration index on that source
//   3. Infinite Loop Protection:
//        - Hard cap on total cascade events per root action (MAX_CASCADE_EVENTS = 64)
//        - Per-listener repeat cap within one root cascade (MAX_LISTENER_FIRES = 6)
//        - When either limit trips, the cascade halts immediately, flags loopDetected=true,
//          records the exact cycle trace in combat.loopReports and combat.log, and leaves
//          combat state clean and playable.
//
// ZERO card, relic, enemy, or power IDs appear in this file.

const MAX_CASCADE_EVENTS = 64;
const MAX_LISTENER_FIRES = 6;

function createCascadeContext() {
  return {
    queue: [],
    processedCount: 0,
    listenerFireCounts: Object.create(null),
    trace: [],
    loopDetected: false,
    loopReason: null,
  };
}

function enqueueEvent(ctx, event) {
  if (ctx.loopDetected) return;
  ctx.queue.push(event);
}

function collectListeners(combat, registry, event) {
  const listeners = [];

  // Layer 1: Relics (acquisition order)
  const relics = combat.relics || [];
  for (let i = 0; i < relics.length; i++) {
    const rId = relics[i];
    const def = registry.relics[rId];
    if (!def || !def.triggers) continue;
    for (let t = 0; t < def.triggers.length; t++) {
      const trig = def.triggers[t];
      if (trig.on !== event.type) continue;
      listeners.push({
        priority: trig.priority ?? 50,
        layer: 1,
        sourceOrder: i,
        trigIndex: t,
        key: `relic:${i}:${t}:${event.type}`,
        sourceName: def.name,
        sourceType: 'relic',
        owner: combat.player,
        trigger: trig,
        stacks: 1,
      });
    }
  }

  // Layer 2: Player Powers / Statuses (application order)
  const pOrder = combat.player.statusOrder || Object.keys(combat.player.statuses || {});
  for (let i = 0; i < pOrder.length; i++) {
    const sId = pOrder[i];
    const stacks = combat.player.statuses[sId] || 0;
    if (stacks <= 0) continue;
    const def = registry.powers[sId];
    if (!def || !def.triggers) continue;
    for (let t = 0; t < def.triggers.length; t++) {
      const trig = def.triggers[t];
      if (trig.on !== event.type) continue;
      listeners.push({
        priority: trig.priority ?? 50,
        layer: 2,
        sourceOrder: i,
        trigIndex: t,
        key: `player_power:${sId}:${t}:${event.type}`,
        sourceName: def.name,
        sourceType: 'player_power',
        owner: combat.player,
        trigger: trig,
        stacks,
      });
    }
  }

  // Layer 3: Enemy Powers / Statuses (left-to-right enemy index)
  for (let eIdx = 0; eIdx < combat.enemies.length; eIdx++) {
    const enemy = combat.enemies[eIdx];
    if (enemy.hp <= 0) continue;
    const eOrder = enemy.statusOrder || Object.keys(enemy.statuses || {});
    for (let i = 0; i < eOrder.length; i++) {
      const sId = eOrder[i];
      const stacks = enemy.statuses[sId] || 0;
      if (stacks <= 0) continue;
      const def = registry.powers[sId];
      if (!def || !def.triggers) continue;
      for (let t = 0; t < def.triggers.length; t++) {
        const trig = def.triggers[t];
        if (trig.on !== event.type) continue;
        listeners.push({
          priority: trig.priority ?? 50,
          layer: 3,
          sourceOrder: eIdx * 100 + i,
          trigIndex: t,
          key: `enemy_power:${enemy.uid}:${sId}:${t}:${event.type}`,
          sourceName: `${enemy.name}·${def.name}`,
          sourceType: 'enemy_power',
          owner: enemy,
          trigger: trig,
          stacks,
        });
      }
    }
  }

  // Layer 4: Ad-hoc custom triggers registered on combat (e.g. Beat Hazards or test hooks)
  const custom = combat.customTriggers || [];
  for (let i = 0; i < custom.length; i++) {
    const ct = custom[i];
    if (ct.on !== event.type) continue;
    listeners.push({
      priority: ct.priority ?? 60,
      layer: 4,
      sourceOrder: i,
      trigIndex: 0,
      key: `custom:${ct.uid || i}:${event.type}`,
      sourceName: ct.sourceName || '커스텀 트리거',
      sourceType: 'custom',
      owner: ct.owner === 'player' ? combat.player : combat.player,
      trigger: ct,
      stacks: ct.stacks || 1,
    });
  }

  listeners.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.layer !== b.layer) return a.layer - b.layer;
    if (a.sourceOrder !== b.sourceOrder) return a.sourceOrder - b.sourceOrder;
    return a.trigIndex - b.trigIndex;
  });

  return listeners;
}

function matchesTriggerFilter(combat, listener, event) {
  const trig = listener.trigger;
  const f = trig.filter;
  if (!f) return true;

  if (f.ownerIsTarget && event.target !== listener.owner) return false;
  if (f.ownerIsSource && event.source !== listener.owner) return false;
  if (f.targetIsPlayer && event.target !== combat.player) return false;
  if (f.sourceIsPlayer && event.source !== combat.player) return false;
  if (f.targetIsEnemy && event.target === combat.player) return false;
  if (f.attackOnly && !event.isAttack) return false;
  if (f.hpLossOnly && !(event.hpLoss > 0)) return false;
  if (f.incomingPositive && !(event.incoming > 0)) return false;
  if (f.minAmount !== undefined && (event.amount || 0) < f.minAmount) return false;
  if (f.cardType && (!event.cardSpec || event.cardSpec.type !== f.cardType)) return false;
  if (f.beat !== undefined && combat.beat !== f.beat) return false;
  if (f.playerBlockZero && (combat.player.block || 0) !== 0) return false;
  if (f.turn !== undefined && combat.turn !== f.turn) return false;

  // Counter-based triggers (e.g. everyNth: 4, or firstTimeCombat: true)
  if (f.firstTimeCombat) {
    const usedKey = `once_combat:${listener.key}`;
    if (combat.triggerCounters[usedKey]) return false;
  }
  if (f.maxPerTurn !== undefined) {
    const turnKey = `turn:${combat.turn}:${listener.key}`;
    if ((combat.triggerCounters[turnKey] || 0) >= f.maxPerTurn) return false;
  }
  if (f.maxPerCombat !== undefined) {
    const cKey = `combat:${listener.key}`;
    if ((combat.triggerCounters[cKey] || 0) >= f.maxPerCombat) return false;
  }
  if (f.everyN !== undefined) {
    const nKey = `everyN:${listener.key}`;
    const nextCount = (combat.triggerCounters[nKey] || 0) + 1;
    combat.triggerCounters[nKey] = nextCount;
    if (nextCount % f.everyN !== 0) return false;
  }

  return true;
}

function drainCascade(combat, registry, ctx, executeEffectFn) {
  while (ctx.queue.length > 0 && !combat.result) {
    if (ctx.processedCount >= MAX_CASCADE_EVENTS) {
      ctx.loopDetected = true;
      ctx.loopReason = `이벤트 연쇄 한도(${MAX_CASCADE_EVENTS}회) 초과로 무한 루프를 안전하게 차단했습니다.`;
      recordLoopBreak(combat, ctx);
      break;
    }

    const event = ctx.queue.shift();
    ctx.processedCount++;

    const listeners = collectListeners(combat, registry, event);
    for (let i = 0; i < listeners.length; i++) {
      if (combat.result || ctx.loopDetected) break;
      const listener = listeners[i];

      // Check owner alive
      if (listener.owner && listener.owner.hp <= 0) continue;

      if (!matchesTriggerFilter(combat, listener, event)) continue;

      // Loop guard: check how many times this exact listener fired in this single root cascade
      const fireCount = (ctx.listenerFireCounts[listener.key] || 0) + 1;
      ctx.listenerFireCounts[listener.key] = fireCount;

      if (fireCount > MAX_LISTENER_FIRES) {
        ctx.loopDetected = true;
        const recent = ctx.trace.slice(-6).join(' → ');
        ctx.loopReason = `동일 트리거(${listener.sourceName}:${event.type})가 단일 연쇄에서 ${MAX_LISTENER_FIRES}회 초과 반복되어 무한 루프를 차단했습니다. [${recent}]`;
        recordLoopBreak(combat, ctx);
        break;
      }

      // Record per-turn / per-combat counters AFTER guard check
      const f = listener.trigger.filter;
      if (f) {
        if (f.firstTimeCombat) combat.triggerCounters[`once_combat:${listener.key}`] = 1;
        if (f.maxPerTurn !== undefined) {
          const turnKey = `turn:${combat.turn}:${listener.key}`;
          combat.triggerCounters[turnKey] = (combat.triggerCounters[turnKey] || 0) + 1;
        }
        if (f.maxPerCombat !== undefined) {
          const cKey = `combat:${listener.key}`;
          combat.triggerCounters[cKey] = (combat.triggerCounters[cKey] || 0) + 1;
        }
      }

      ctx.trace.push(`${listener.sourceName}(${event.type})`);

      // Execute each declarative effect in trigger.effects
      const effects = listener.trigger.effects || [];
      for (let e = 0; e < effects.length; e++) {
        if (combat.result || ctx.loopDetected) break;
        const rawEff = effects[e];
        const eff = listener.trigger.scaleByStacks
          ? { ...rawEff, amount: (rawEff.amount ?? 1) * listener.stacks }
          : rawEff;
        executeEffectFn(combat, registry, ctx, eff, {
          actor: listener.owner,
          event,
          sourceName: listener.sourceName,
          isTriggered: true,
        });
      }
    }
  }

  return ctx;
}

function recordLoopBreak(combat, ctx) {
  const report = {
    turn: combat.turn,
    processedEvents: ctx.processedCount,
    reason: ctx.loopReason,
    trace: ctx.trace.slice(-10),
  };
  combat.loopReports.push(report);
  if (!combat.headless) {
    combat.log.push({
      kind: 'loop_broken',
      text: `⚠ ${ctx.loopReason}`,
      formula: ctx.trace.slice(-8).join(' → '),
    });
    combat.visualEvents.push({
      type: 'loop_broken',
      reason: ctx.loopReason,
    });
  }
}

  exports.createCascadeContext = createCascadeContext;
  exports.enqueueEvent = enqueueEvent;
  exports.drainCascade = drainCascade;
  exports.MAX_CASCADE_EVENTS = MAX_CASCADE_EVENTS;
  exports.MAX_LISTENER_FIRES = MAX_LISTENER_FIRES;
},

'engine/combat.js': function(exports, __req) {
// Pure data-driven Combat Engine for Chrono Spire.
// ZERO card, relic, enemy, or power IDs appear anywhere in this file.

const { nextInt, pickOne, shuffle } = __req('engine/rng.js');
const { CRESCENDO_BEAT, computeDamage, computeBlock, computeEnemyIntentPreview, getCardSpec, getCardCostInfo, getScaleValue, matchesCondition } = __req('engine/effects.js');
const { createCascadeContext, enqueueEvent, drainCascade } = __req('engine/cascade.js');

function wrapBeat(b) {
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

function getLivingEnemies(combat) {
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

function drawCards(combat, count, registry, ctx = null) {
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

function executeEffect(combat, registry, ctx, eff, meta) {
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

function createCombat(opts) {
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

function canPlayCard(combat, cardInstance, registry) {
  if (combat.result) return false;
  const spec = getCardSpec(cardInstance, registry);
  if (!spec || spec.unplayable || spec.cost < 0) return false;
  const costInfo = getCardCostInfo(combat, cardInstance, registry);
  return combat.energy >= costInfo.cost;
}

function cardNeedsTarget(cardInstance, registry) {
  const spec = getCardSpec(cardInstance, registry);
  if (!spec) return false;
  return spec.targetType === 'enemy';
}

function playCard(combat, handIndex, targetEnemyUid, registry) {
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

function endPlayerTurn(combat, registry) {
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

function serializeCombat(combat) {
  return JSON.parse(JSON.stringify(combat));
}

function deserializeCombat(raw) {
  return JSON.parse(JSON.stringify(raw));
}

  exports.wrapBeat = wrapBeat;
  exports.getLivingEnemies = getLivingEnemies;
  exports.drawCards = drawCards;
  exports.executeEffect = executeEffect;
  exports.createCombat = createCombat;
  exports.canPlayCard = canPlayCard;
  exports.cardNeedsTarget = cardNeedsTarget;
  exports.playCard = playCard;
  exports.endPlayerTurn = endPlayerTurn;
  exports.serializeCombat = serializeCombat;
  exports.deserializeCombat = deserializeCombat;
},

'engine/map.js': function(exports, __req) {
// Seeded Planar Branching Spire Map Generator (2 Acts x 7 Floors = 14 Floors)
// Guarantees connected branching paths with no crossing edges, shops, rests, events, elites, and 2 bosses.

const { nextInt, pickWeighted } = __req('engine/rng.js');

const TOTAL_FLOORS = 14;
const ACT1_BOSS_FLOOR = 7;
const ACT2_BOSS_FLOOR = 14;
const LANES = 4;

function chooseNodeType(rng, floor, usedTypesOnFloor) {
  if (floor === 1) return 'combat';
  if (floor === ACT1_BOSS_FLOOR) return 'boss';
  if (floor === ACT2_BOSS_FLOOR) return 'boss';
  if (floor === 6 || floor === 13) return 'rest';
  if (floor === 8) return 'combat';

  // Guaranteed variety across mid floors
  const weights = {
    combat: 38,
    event: 22,
    elite: floor >= 4 && floor !== 8 ? 16 : 0,
    shop: floor >= 3 ? 13 : 0,
    rest: floor >= 4 ? 11 : 0,
  };

  // Avoid too many identical non-combat nodes on the same floor
  if (usedTypesOnFloor.shop >= 1) weights.shop = 0;
  if (usedTypesOnFloor.rest >= 2) weights.rest = 3;
  if (usedTypesOnFloor.elite >= 2) weights.elite = 4;

  const types = Object.keys(weights).filter((t) => weights[t] > 0);
  return pickWeighted(rng, types, (t) => weights[t]);
}

function generateActNodes(rng, startFloor, endFloor, actNum) {
  const floorMaps = [];
  // Floor 1 (or 8) has 3 starting columns; middle floors have 3-4 active columns; boss floor has 1 centered node
  for (let f = startFloor; f <= endFloor; f++) {
    const isBoss = f === endFloor;
    const isFirst = f === startFloor;
    const isPreBoss = f === endFloor - 1;
    let lanes;
    if (isBoss) {
      lanes = [1.5]; // single center boss node
    } else if (isFirst) {
      lanes = [0, 1, 2];
    } else if (isPreBoss) {
      lanes = [0, 1, 2];
    } else {
      const count = nextInt(rng, 3, LANES);
      if (count === 4) {
        lanes = [0, 1, 2, 3];
      } else {
        // Pick 3 of 4 lanes
        const omit = nextInt(rng, 0, 3);
        lanes = [0, 1, 2, 3].filter((l) => l !== omit);
      }
    }

    const used = { combat: 0, event: 0, elite: 0, shop: 0, rest: 0, boss: 0 };
    const nodes = lanes.map((lane, idx) => {
      const type = chooseNodeType(rng, f, used);
      used[type] = (used[type] || 0) + 1;
      return {
        id: `f${f}_n${idx}`,
        floor: f,
        act: actNum,
        lane,
        type,
        next: [],
        visited: false,
      };
    });

    // Guarantee at least 1 shop and 1 elite exist in each Act on designated mid floors
    if (f === startFloor + 3 && !nodes.some((n) => n.type === 'elite')) {
      nodes[nextInt(rng, 0, nodes.length - 1)].type = 'elite';
    }
    if (f === startFloor + 2 && !nodes.some((n) => n.type === 'shop')) {
      nodes[nextInt(rng, 0, nodes.length - 1)].type = 'shop';
    }
    if (f === startFloor + 1 && !nodes.some((n) => n.type === 'event')) {
      nodes[nextInt(rng, 0, nodes.length - 1)].type = 'event';
    }

    floorMaps.push(nodes);
  }

  // Connect adjacent floors without crossing edges (monotonic planar assignment)
  for (let i = 0; i < floorMaps.length - 1; i++) {
    const cur = floorMaps[i];
    const nxt = floorMaps[i + 1];

    if (nxt.length === 1) {
      for (let a = 0; a < cur.length; a++) {
        cur[a].next.push(nxt[0].id);
      }
      continue;
    }

    // Track incoming edges to ensure every next node is reachable
    const inCount = new Array(nxt.length).fill(0);
    let maxRightUsed = 0;

    for (let a = 0; a < cur.length; a++) {
      // Map index a proportionally into nxt indices
      const ideal = Math.round((a / Math.max(1, cur.length - 1)) * (nxt.length - 1));
      const minTarget = Math.max(0, Math.min(maxRightUsed, ideal));
      const maxTarget = Math.min(nxt.length - 1, ideal + 1);

      const primary = Math.max(minTarget, Math.min(maxTarget, ideal));
      cur[a].next.push(nxt[primary].id);
      inCount[primary]++;
      if (primary > maxRightUsed) maxRightUsed = primary;

      // Branching: occasionally connect to adjacent right node (creating genuine forks without crossings!)
      if (primary + 1 < nxt.length && a < cur.length - 1 && nextInt(rng, 0, 99) < 55) {
        const rightIdx = primary + 1;
        cur[a].next.push(nxt[rightIdx].id);
        inCount[rightIdx]++;
        maxRightUsed = Math.max(maxRightUsed, rightIdx);
      } else if (primary - 1 >= 0 && primary - 1 >= maxRightUsed - 1 && a > 0 && nextInt(rng, 0, 99) < 35) {
        // Only connect left if previous node didn't connect past it (prevents crossing!)
        const prevMax = cur[a - 1].next.reduce((m, id) => {
          const idx = nxt.findIndex((n) => n.id === id);
          return Math.max(m, idx);
        }, 0);
        if (primary - 1 >= prevMax) {
          cur[a].next.push(nxt[primary - 1].id);
          inCount[primary - 1]++;
        }
      }
    }

    // Repair any unreachable node in nxt cleanly from nearest monotonic parent
    for (let b = 0; b < nxt.length; b++) {
      if (inCount[b] > 0) continue;
      const parentIdx = Math.min(cur.length - 1, Math.round((b / Math.max(1, nxt.length - 1)) * (cur.length - 1)));
      if (!cur[parentIdx].next.includes(nxt[b].id)) {
        cur[parentIdx].next.push(nxt[b].id);
      }
    }
  }

  return floorMaps;
}

function generateSpireMap(rng) {
  const act1 = generateActNodes(rng, 1, ACT1_BOSS_FLOOR, 1);
  const act2 = generateActNodes(rng, ACT1_BOSS_FLOOR + 1, ACT2_BOSS_FLOOR, 2);

  // Connect Act 1 Boss to all Act 2 starting nodes
  const act1Boss = act1[act1.length - 1][0];
  for (let i = 0; i < act2[0].length; i++) {
    act1Boss.next.push(act2[0][i].id);
  }

  const floors = [...act1, ...act2];
  const nodeById = {};
  for (let f = 0; f < floors.length; f++) {
    for (let n = 0; n < floors[f].length; n++) {
      nodeById[floors[f][n].id] = floors[f][n];
    }
  }

  return {
    totalFloors: TOTAL_FLOORS,
    floors,
    nodeById,
  };
}

  exports.generateSpireMap = generateSpireMap;
  exports.TOTAL_FLOORS = TOTAL_FLOORS;
  exports.ACT1_BOSS_FLOOR = ACT1_BOSS_FLOOR;
  exports.ACT2_BOSS_FLOOR = ACT2_BOSS_FLOOR;
},

'engine/run.js': function(exports, __req) {
// Full Run State Machine (Map -> Combat / Shop / Rest / Event -> Reward -> Victory/Defeat).
// Completely serializable at ANY moment (including mid-combat turn) with exact PRNG continuity.
// ZERO card, relic, enemy, or event IDs appear anywhere in this file.

const { createRng, nextInt, pickOne, pickWeighted } = __req('engine/rng.js');
const { generateSpireMap, ACT1_BOSS_FLOOR, ACT2_BOSS_FLOOR } = __req('engine/map.js');
const { createCombat, playCard, endPlayerTurn } = __req('engine/combat.js');

const STARTING_HP = 76;
const STARTING_GOLD = 99;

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

function createRun(seed, registry, opts = {}) {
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

function getAccessibleNodes(run) {
  if (run.phase !== 'map') return [];
  if (!run.currentNodeId) {
    return run.map.floors[0];
  }
  const cur = run.map.nodeById[run.currentNodeId];
  if (!cur) return [];
  return cur.next.map((id) => run.map.nodeById[id]).filter(Boolean);
}

function grantRelic(run, relicId, registry) {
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

function selectMapNode(run, nodeId, registry) {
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

function handleCombatAction(run, action, registry) {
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

function pickRewardCard(run, choiceIndex, registry) {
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

function pickRewardRelic(run, relicId, registry) {
  if (run.phase !== 'reward' || !run.reward || run.reward.relicResolved) return { ok: false };
  if (!run.reward.relicChoices.includes(relicId)) return { ok: false };
  grantRelic(run, relicId, registry);
  run.reward.relicResolved = true;
  return { ok: true, relicId };
}

function finishReward(run) {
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

function shopBuyCard(run, index) {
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

function shopBuyRelic(run, index, registry) {
  if (run.phase !== 'shop' || !run.shop) return { ok: false };
  const item = run.shop.relics[index];
  if (!item || item.sold || run.gold < item.price) return { ok: false };
  run.gold -= item.price;
  item.sold = true;
  grantRelic(run, item.relicId, registry);
  return { ok: true, item };
}

function shopRemoveCard(run, deckUid) {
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

function leaveShop(run) {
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

function restHeal(run) {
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

function restUpgradeCard(run, deckUid) {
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

function chooseEventOption(run, optionIndex, registry) {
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

function leaveEvent(run) {
  if (run.phase !== 'event') return { ok: false };
  run.event = null;
  run.phase = 'map';
  return { ok: true };
}

function serializeRun(run) {
  return JSON.stringify(run);
}

function deserializeRun(jsonStr) {
  return JSON.parse(jsonStr);
}

  exports.createRun = createRun;
  exports.getAccessibleNodes = getAccessibleNodes;
  exports.grantRelic = grantRelic;
  exports.selectMapNode = selectMapNode;
  exports.handleCombatAction = handleCombatAction;
  exports.pickRewardCard = pickRewardCard;
  exports.pickRewardRelic = pickRewardRelic;
  exports.finishReward = finishReward;
  exports.shopBuyCard = shopBuyCard;
  exports.shopBuyRelic = shopBuyRelic;
  exports.shopRemoveCard = shopRemoveCard;
  exports.leaveShop = leaveShop;
  exports.restHeal = restHeal;
  exports.restUpgradeCard = restUpgradeCard;
  exports.chooseEventOption = chooseEventOption;
  exports.leaveEvent = leaveEvent;
  exports.serializeRun = serializeRun;
  exports.deserializeRun = deserializeRun;
  exports.STARTING_HP = STARTING_HP;
  exports.STARTING_GOLD = STARTING_GOLD;
},

'ui/art.js': function(exports, __req) {
// Procedural SVG Art Generator for Cards, Relics, Enemies, Player, and Icons.
// 100% generated in code — ZERO external image files or network requests.

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function gearPath(cx, cy, rOuter, rInner, teeth) {
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

const TYPE_PALETTE = {
  attack: { bg1: '#3a141c', bg2: '#1b0a10', fg: '#ff7b6b', accent: '#ffd166', glow: '#ff4d4d' },
  skill: { bg1: '#122c3c', bg2: '#091520', fg: '#5dd9ff', accent: '#a8f0ff', glow: '#38bdf8' },
  power: { bg1: '#322510', bg2: '#191207', fg: '#ffd166', accent: '#fff0a6', glow: '#f59e0b' },
  status: { bg1: '#261b2e', bg2: '#120d17', fg: '#c084fc', accent: '#e9d5ff', glow: '#a855f7' },
};

function renderCardArtSvg(spec) {
  const pal = TYPE_PALETTE[spec.type] || TYPE_PALETTE.skill;
  const h = hashStr(spec.id + (spec.motif || ''));
  const teeth = 6 + (h % 6);
  const rot = (h % 90) - 45;
  const m = spec.motif || spec.type;

  let emblem = '';
  if (m.includes('blade') || m.includes('saw') || m.includes('slash') || m.includes('cut') || m.includes('symphony') || m.includes('fury')) {
    emblem = `
      <g transform="rotate(${rot * 0.25} 60 36)">
        <path d="M 24 58 L 92 14 L 84 26 L 34 62 Z" fill="${pal.fg}" stroke="${pal.accent}" stroke-width="1.5"/>
        <path d="M 32 52 L 88 18" stroke="#fff" stroke-width="1.2" opacity="0.7"/>
        <circle cx="30" cy="56" r="6" fill="none" stroke="${pal.accent}" stroke-width="2"/>
        <path d="M 22 48 L 38 64" stroke="${pal.accent}" stroke-width="2.5" stroke-linecap="round"/>
      </g>`;
  } else if (m.includes('shield') || m.includes('plate') || m.includes('fortress') || m.includes('aegis') || m.includes('ward') || m.includes('barrier') || m.includes('reactive')) {
    emblem = `
      <path d="M 60 10 L 88 22 L 84 48 C 80 58 60 66 60 66 C 60 66 40 58 36 48 L 32 22 Z" fill="${pal.fg}" fill-opacity="0.28" stroke="${pal.fg}" stroke-width="2.2"/>
      <path d="M 60 17 L 80 26 L 77 45 C 74 52 60 58 60 58 C 60 58 46 52 43 45 L 40 26 Z" fill="none" stroke="${pal.accent}" stroke-width="1.2" opacity="0.8"/>
      <circle cx="60" cy="37" r="7" fill="${pal.accent}" opacity="0.9"/>`;
  } else if (m.includes('pendulum') || m.includes('metronome') || m.includes('chime') || m.includes('bell') || m.includes('eternal') || m.includes('time')) {
    emblem = `
      <circle cx="60" cy="14" r="4" fill="${pal.accent}"/>
      <line x1="60" y1="16" x2="76" y2="52" stroke="${pal.accent}" stroke-width="2.5"/>
      <circle cx="76" cy="52" r="10" fill="${pal.fg}" stroke="${pal.accent}" stroke-width="2"/>
      <path d="M 36 52 A 28 28 0 0 0 84 52" fill="none" stroke="${pal.accent}" stroke-width="1.4" stroke-dasharray="3 3"/>
      <circle cx="44" cy="52" r="5" fill="${pal.fg}" opacity="0.35"/>`;
  } else if (m.includes('flask') || m.includes('mist') || m.includes('needle') || m.includes('catalyst') || m.includes('plague')) {
    emblem = `
      <path d="M 52 14 L 68 14 L 66 26 L 80 54 C 82 59 78 63 72 63 L 48 63 C 42 63 38 59 40 54 L 54 26 Z" fill="#22c55e" fill-opacity="0.28" stroke="#4ade80" stroke-width="2"/>
      <path d="M 44 52 Q 60 45 76 52 L 74 60 L 46 60 Z" fill="#4ade80" opacity="0.8"/>
      <circle cx="56" cy="40" r="3" fill="#bbf7d0"/>
      <circle cx="66" cy="34" r="2.2" fill="#bbf7d0"/>`;
  } else if (m.includes('hammer') || m.includes('titan') || m.includes('shatter') || m.includes('bash')) {
    emblem = `
      <rect x="34" y="16" width="52" height="22" rx="4" fill="${pal.fg}" fill-opacity="0.4" stroke="${pal.accent}" stroke-width="2"/>
      <line x1="60" y1="38" x2="60" y2="64" stroke="${pal.accent}" stroke-width="5" stroke-linecap="round"/>
      <path d="M 22 28 L 32 22 M 98 28 L 88 22 M 26 42 L 36 38 M 94 42 L 84 38" stroke="${pal.glow}" stroke-width="2"/>`;
  } else if (m.includes('rewind') || m.includes('leap') || m.includes('cycle') || m.includes('surge') || m.includes('overclock') || m.includes('wind')) {
    emblem = `
      <path d="M 34 38 A 26 26 0 1 1 62 62" fill="none" stroke="${pal.fg}" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="34,26 26,42 42,40" fill="${pal.accent}"/>
      <polygon points="62,54 74,62 60,68" fill="${pal.accent}"/>
      <circle cx="60" cy="37" r="9" fill="none" stroke="${pal.accent}" stroke-width="1.8"/>`;
  } else if (m.includes('flame') || m.includes('star') || m.includes('shard') || m.includes('bolt') || m.includes('shock') || m.includes('engine') || m.includes('core')) {
    emblem = `
      <polygon points="60,8 69,28 90,28 73,41 80,62 60,49 40,62 47,41 30,28 51,28" fill="${pal.fg}" fill-opacity="0.4" stroke="${pal.accent}" stroke-width="1.8"/>
      <circle cx="60" cy="37" r="9" fill="${pal.accent}"/>`;
  } else {
    emblem = `
      <path d="${gearPath(60, 37, 24, 18, teeth)}" fill="${pal.fg}" fill-opacity="0.35" stroke="${pal.accent}" stroke-width="1.8"/>
      <circle cx="60" cy="37" r="9" fill="${pal.bg2}" stroke="${pal.fg}" stroke-width="2"/>
      <circle cx="60" cy="37" r="3" fill="${pal.accent}"/>`;
  }

  return `<svg viewBox="0 0 120 74" class="card-art-svg" aria-hidden="true">
    <defs>
      <radialGradient id="g_${spec.id}" cx="50%" cy="45%" r="65%">
        <stop offset="0%" stop-color="${pal.bg1}"/>
        <stop offset="100%" stop-color="${pal.bg2}"/>
      </radialGradient>
    </defs>
    <rect width="120" height="74" rx="6" fill="url(#g_${spec.id})"/>
    <path d="${gearPath(18, 14, 18, 14, 8)}" fill="none" stroke="${pal.accent}" stroke-width="0.9" opacity="0.16"/>
    <path d="${gearPath(106, 64, 22, 17, 10)}" fill="none" stroke="${pal.fg}" stroke-width="0.9" opacity="0.16"/>
    <circle cx="60" cy="37" r="30" fill="none" stroke="${pal.accent}" stroke-width="0.7" stroke-dasharray="2 4" opacity="0.25"/>
    ${emblem}
  </svg>`;
}

function renderRelicIconSvg(relicDef) {
  const rarityColor =
    relicDef.rarity === 'boss'
      ? '#ff6b6b'
      : relicDef.rarity === 'rare'
      ? '#ffd166'
      : relicDef.rarity === 'uncommon'
      ? '#60a5fa'
      : relicDef.rarity === 'starter'
      ? '#e2b76b'
      : '#cbd5e1';
  const h = hashStr(relicDef.id);
  const teeth = 6 + (h % 5);
  return `<svg viewBox="0 0 36 36" class="relic-svg" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#131926" stroke="${rarityColor}" stroke-width="1.8"/>
    <path d="${gearPath(18, 18, 11, 8, teeth)}" fill="${rarityColor}" fill-opacity="0.25" stroke="${rarityColor}" stroke-width="1.3"/>
    <circle cx="18" cy="18" r="4.2" fill="${rarityColor}"/>
  </svg>`;
}

function renderPlayerSvg() {
  return `<svg viewBox="0 0 130 150" class="actor-svg player-svg" aria-hidden="true">
    <defs>
      <radialGradient id="playerAura" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="#ffd166" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#ffd166" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="65" cy="70" r="56" fill="url(#playerAura)"/>
    <path d="${gearPath(65, 62, 46, 40, 12)}" fill="none" stroke="#d4a259" stroke-width="1.6" opacity="0.45" class="spin-slow"/>
    <ellipse cx="65" cy="138" rx="34" ry="7" fill="#000" opacity="0.45"/>
    <!-- Cloak -->
    <path d="M 38 134 L 46 66 Q 65 56 84 66 L 94 134 Q 65 142 38 134 Z" fill="#1e2d48" stroke="#7dd3fc" stroke-width="1.8"/>
    <path d="M 52 72 L 65 130 L 78 72" fill="#2c3e66" opacity="0.65"/>
    <!-- Brass Mantle & Clockwork Core -->
    <path d="M 41 72 Q 65 56 89 72 L 84 82 Q 65 72 46 82 Z" fill="#b4833e" stroke="#fde68a" stroke-width="1.4"/>
    <circle cx="65" cy="84" r="9" fill="#0c1526" stroke="#ffd166" stroke-width="2"/>
    <line x1="65" y1="84" x2="65" y2="78" stroke="#ffd166" stroke-width="1.8"/>
    <line x1="65" y1="84" x2="70" y2="86" stroke="#7dd3fc" stroke-width="1.6"/>
    <!-- Hood & Visor -->
    <path d="M 47 56 Q 65 26 83 56 Q 81 66 65 68 Q 49 66 47 56 Z" fill="#17243b" stroke="#93c5fd" stroke-width="1.6"/>
    <ellipse cx="65" cy="54" rx="11" ry="7" fill="#070d18"/>
    <circle cx="60" cy="53" r="2.2" fill="#7dd3fc"/>
    <circle cx="70" cy="53" r="2.2" fill="#ffd166"/>
    <!-- Staff / Chronometer Rod -->
    <line x1="97" y1="36" x2="105" y2="132" stroke="#d4a259" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="96" cy="32" r="11" fill="#0f172a" stroke="#ffd166" stroke-width="2.2"/>
    <path d="M 96 24 L 96 32 L 102 35" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

function renderEnemySvg(enemy) {
  const isBoss = enemy.tier === 'boss';
  const isElite = enemy.tier === 'elite';
  const main = isBoss ? '#ff5c5c' : isElite ? '#f59e0b' : '#c084fc';
  const sec = isBoss ? '#ffd166' : isElite ? '#fde68a' : '#7dd3fc';
  const body = isBoss ? '#2c1118' : isElite ? '#2b1d0e' : '#1b1e32';
  const h = hashStr(enemy.enemyId);
  const teeth = isBoss ? 14 : isElite ? 10 : 7 + (h % 4);
  const horns = h % 3;

  return `<svg viewBox="0 0 140 150" class="actor-svg enemy-svg ${isBoss ? 'boss-svg' : ''}" aria-hidden="true">
    <defs>
      <radialGradient id="eg_${enemy.uid}" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="${main}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${main}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="70" cy="70" r="${isBoss ? 62 : 50}" fill="url(#eg_${enemy.uid})"/>
    <ellipse cx="70" cy="138" rx="${isBoss ? 44 : 32}" ry="7" fill="#000" opacity="0.45"/>
    <!-- Rotating Clockwork Halo -->
    <path d="${gearPath(70, 68, isBoss ? 52 : 38, isBoss ? 44 : 32, teeth)}" fill="none" stroke="${main}" stroke-width="${isBoss ? 2.4 : 1.5}" opacity="0.55" class="spin-rev"/>
    ${
      isBoss
        ? `<polygon points="70,12 108,42 100,116 70,132 40,116 32,42" fill="${body}" stroke="${sec}" stroke-width="2.5"/>
           <polygon points="70,26 95,48 90,104 70,116 50,104 45,48" fill="#180a10" stroke="${main}" stroke-width="1.8"/>
           <circle cx="70" cy="68" r="18" fill="${main}" fill-opacity="0.25" stroke="${sec}" stroke-width="2.2"/>
           <circle cx="70" cy="68" r="7" fill="${sec}"/>
           <path d="M 48 48 L 62 56 M 92 48 L 78 56" stroke="${main}" stroke-width="3" stroke-linecap="round"/>
           <circle cx="57" cy="58" r="3.5" fill="#fff"/>
           <circle cx="83" cy="58" r="3.5" fill="#fff"/>`
        : horns === 0
        ? `<path d="M 38 122 L 44 54 L 70 30 L 96 54 L 102 122 Q 70 132 38 122 Z" fill="${body}" stroke="${main}" stroke-width="2.2"/>
           <path d="M 46 48 L 32 24 L 54 38 M 94 48 L 108 24 L 86 38" fill="${body}" stroke="${sec}" stroke-width="2"/>
           <circle cx="58" cy="68" r="4.5" fill="${sec}"/>
           <circle cx="82" cy="68" r="4.5" fill="${sec}"/>
           <path d="M 54 90 L 62 84 L 70 92 L 78 84 L 86 90" fill="none" stroke="${main}" stroke-width="2.4"/>`
        : horns === 1
        ? `<circle cx="70" cy="76" r="34" fill="${body}" stroke="${main}" stroke-width="2.4"/>
           <path d="${gearPath(70, 76, 22, 16, 8)}" fill="${main}" fill-opacity="0.22" stroke="${sec}" stroke-width="1.6"/>
           <ellipse cx="70" cy="72" rx="14" ry="8" fill="#090d16" stroke="${sec}" stroke-width="1.4"/>
           <circle cx="70" cy="72" r="4.8" fill="${main}"/>
           <path d="M 34 76 L 18 62 M 106 76 L 122 62 M 38 96 L 22 108 M 102 96 L 118 108" stroke="${sec}" stroke-width="2.4" stroke-linecap="round"/>`
        : `<polygon points="70,28 104,64 92,122 48,122 36,64" fill="${body}" stroke="${main}" stroke-width="2.2"/>
           <path d="M 48 64 L 92 64" stroke="${sec}" stroke-width="1.6"/>
           <polygon points="56,56 66,64 56,72" fill="${sec}"/>
           <polygon points="84,56 74,64 84,72" fill="${sec}"/>
           <circle cx="70" cy="96" r="10" fill="none" stroke="${main}" stroke-width="2"/>
           <circle cx="70" cy="96" r="4" fill="${sec}"/>`
    }
  </svg>`;
}

function renderNodeIconSvg(type) {
  switch (type) {
    case 'combat':
      return `<svg viewBox="0 0 24 24" class="node-svg"><path d="M5 19L19 5M14 5h5v5M5 5l6 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
    case 'elite':
      return `<svg viewBox="0 0 24 24" class="node-svg"><polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9" fill="currentColor"/></svg>`;
    case 'boss':
      return `<svg viewBox="0 0 24 24" class="node-svg"><path d="M4 17L6 7l6 4 6-4 2 10H4z" fill="currentColor"/><circle cx="12" cy="14" r="2" fill="#0c101b"/></svg>`;
    case 'shop':
      return `<svg viewBox="0 0 24 24" class="node-svg"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="16" text-anchor="middle" font-size="11" fill="currentColor" font-weight="bold">G</text></svg>`;
    case 'rest':
      return `<svg viewBox="0 0 24 24" class="node-svg"><path d="M12 3c2 4 5 6 5 10a5 5 0 1 1-10 0c0-3 2-5 3-7 0 2 1 3 2 3 0-2 0-4 0-6z" fill="currentColor"/></svg>`;
    case 'event':
      return `<svg viewBox="0 0 24 24" class="node-svg"><text x="12" y="18" text-anchor="middle" font-size="17" fill="currentColor" font-weight="bold">?</text></svg>`;
    default:
      return '';
  }
}

  exports.renderCardArtSvg = renderCardArtSvg;
  exports.renderRelicIconSvg = renderRelicIconSvg;
  exports.renderPlayerSvg = renderPlayerSvg;
  exports.renderEnemySvg = renderEnemySvg;
  exports.renderNodeIconSvg = renderNodeIconSvg;
},

'ui/audio.js': function(exports, __req) {
// Procedural Web Audio Synthesizer for tactile card game sound effects.
// Zero external audio files or network requests.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'triangle', gainVal = 0.08, endFreq = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, filterFreq = 1400, gainVal = 0.06) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  cardHover() {
    this.playTone(540, 0.035, 'sine', 0.022, 620);
  }

  cardDraw() {
    this.playNoise(0.065, 2200, 0.035);
    this.playTone(320, 0.04, 'triangle', 0.02, 460);
  }

  beatTick(beat) {
    // Musical 4-beat arpeggio: C5 -> E5 -> G5 -> C6 chord!
    const freqs = { 1: 523.25, 2: 659.25, 3: 783.99, 4: 1046.5 };
    const f = freqs[beat] || 523.25;
    this.playTone(f, 0.09, 'triangle', 0.055);
    if (beat === 4) {
      this.playTone(523.25, 0.24, 'sine', 0.05);
      this.playTone(783.99, 0.24, 'triangle', 0.045);
      this.playTone(1046.5, 0.28, 'triangle', 0.06);
    }
  }

  hit(heavy = false) {
    this.playNoise(heavy ? 0.16 : 0.1, heavy ? 700 : 1200, heavy ? 0.12 : 0.08);
    this.playTone(heavy ? 130 : 190, heavy ? 0.18 : 0.11, 'sawtooth', heavy ? 0.11 : 0.07, 42);
  }

  block() {
    this.playTone(440, 0.11, 'triangle', 0.07, 587);
    this.playTone(880, 0.14, 'sine', 0.045, 660);
  }

  buff() {
    this.playTone(440, 0.1, 'sine', 0.05, 554);
    setTimeout(() => this.playTone(659, 0.14, 'triangle', 0.055, 880), 55);
  }

  debuff() {
    this.playTone(310, 0.15, 'sawtooth', 0.045, 165);
  }

  gold() {
    this.playTone(1174, 0.07, 'sine', 0.05);
    setTimeout(() => this.playTone(1568, 0.12, 'sine', 0.055), 55);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.25, 'triangle', 0.07), i * 95);
    });
  }

  defeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.28, 'sawtooth', 0.05), i * 130);
    });
  }
}

const sound = new SoundEngine();

  exports.sound = sound;
},

'ui/tooltip.js': function(exports, __req) {
// Universal Transparent Number Explanation Popover System.
// Every number on screen (damage, block, cost, enemy intent, HP, gold, shop price,
// beat metronome, status stack, combat log entry) displays its exact step-by-step calculation on hover.

let tooltipEl = null;

function ensureTooltip() {
  if (tooltipEl) return tooltipEl;
  tooltipEl = document.createElement('div');
  tooltipEl.id = 'explain-tooltip';
  tooltipEl.className = 'explain-tooltip hidden';
  tooltipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tooltipEl);
  return tooltipEl;
}

function showTooltip(title, body, x, y, extra = '') {
  const el = ensureTooltip();
  el.innerHTML = `
    ${title ? `<div class="tt-title">${escapeHtml(title)}</div>` : ''}
    <div class="tt-body">${escapeHtml(body)}</div>
    ${extra ? `<div class="tt-extra">${escapeHtml(extra)}</div>` : ''}
  `;
  el.classList.remove('hidden');

  const pad = 14;
  const rect = el.getBoundingClientRect();
  let left = x + 16;
  let top = y - rect.height - 12;
  if (left + rect.width + pad > window.innerWidth) {
    left = Math.max(pad, window.innerWidth - rect.width - pad);
  }
  if (top < pad) {
    top = Math.min(window.innerHeight - rect.height - pad, y + 20);
  }
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function hideTooltip() {
  if (tooltipEl) tooltipEl.classList.add('hidden');
}

function bindGlobalTooltips() {
  document.addEventListener('pointermove', (e) => {
    const target = e.target && e.target.closest ? e.target.closest('[data-explain]') : null;
    if (!target) {
      hideTooltip();
      return;
    }
    const title = target.getAttribute('data-explain-title') || '';
    const body = target.getAttribute('data-explain') || '';
    const extra = target.getAttribute('data-explain-extra') || '';
    if (!body && !title) {
      hideTooltip();
      return;
    }
    showTooltip(title, body, e.clientX, e.clientY, extra);
  });

  document.addEventListener('pointerdown', () => hideTooltip());
  window.addEventListener('scroll', () => hideTooltip(), true);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

  exports.showTooltip = showTooltip;
  exports.hideTooltip = hideTooltip;
  exports.bindGlobalTooltips = bindGlobalTooltips;
  exports.escapeHtml = escapeHtml;
},

'bot/randomBot.js': function(exports, __req) {
// Random Bot: plays random legal cards and takes random legal choices.
// Used as the baseline in sim.mjs (target win rate <= 2%).

const { nextInt, pickOne } = __req('engine/rng.js');
const { canPlayCard, getLivingEnemies } = __req('engine/combat.js');
const { getAccessibleNodes, selectMapNode, handleCombatAction, pickRewardCard, pickRewardRelic, finishReward, shopBuyCard, shopBuyRelic, shopRemoveCard, leaveShop, restHeal, restUpgradeCard, chooseEventOption, leaveEvent } = __req('engine/run.js');

function chooseRandomAction(run, botRng, registry) {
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

function applyBotAction(run, action, registry) {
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

function runRandomBotToCompletion(run, botRng, registry) {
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

  exports.chooseRandomAction = chooseRandomAction;
  exports.applyBotAction = applyBotAction;
  exports.runRandomBotToCompletion = runRandomBotToCompletion;
},

'bot/smartBot.js': function(exports, __req) {
// Smart Tactical Lookahead Bot (수를 읽는 봇).
// - Combat: Bounded beam lookahead over card play sequences in hand, explicitly reading
//   4-Beat Crescendo timing, Beat Hazards, Vulnerable/Weak sequencing, lethal kills,
//   exact Block thresholds, and Power setup timing.
// - Macro: Synergy & curve-aware card drafting, HP-aware pathing, smart Shop/Rest/Event choices.
// Used identically by `sim.mjs` and `?demo=1`.

const { CRESCENDO_BEAT, CRESCENDO_MULTIPLIER, getCardSpec, getCardCostInfo, computeEnemyIntentPreview, matchesCondition } = __req('engine/effects.js');
const { wrapBeat, canPlayCard, getLivingEnemies } = __req('engine/combat.js');
const { getAccessibleNodes, handleCombatAction } = __req('engine/run.js');
const { applyBotAction } = __req('bot/randomBot.js');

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

function chooseSmartAction(run, registry) {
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

function runSmartBotToCompletion(run, registry) {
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

  exports.chooseSmartAction = chooseSmartAction;
  exports.runSmartBotToCompletion = runSmartBotToCompletion;
},

'ui/demo.js': function(exports, __req) {
// ?demo=1 Automated Smart Bot Playback Controller with Speed Controls.

const { chooseSmartAction } = __req('bot/smartBot.js');
const { applyBotAction } = __req('bot/randomBot.js');

class DemoController {
  constructor(app, registry) {
    this.app = app;
    this.registry = registry;
    this.active = false;
    this.paused = false;
    this.speed = 2; // 0.5x, 1x, 2x, 4x, 8x
    this.timer = null;
    this.steps = 0;
    this.lastActionLabel = '준비 중...';
  }

  start() {
    this.active = true;
    this.paused = false;
    this.steps = 0;
    this.scheduleNext();
  }

  stop() {
    this.active = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  setSpeed(mult) {
    this.speed = mult;
    this.app.renderDemoBanner();
  }

  togglePause() {
    this.paused = !this.paused;
    this.app.renderDemoBanner();
    if (!this.paused && this.active && !this.timer) {
      this.scheduleNext();
    }
  }

  getDelayMs(phase) {
    const base =
      phase === 'combat' ? 520 : phase === 'map' ? 650 : phase === 'reward' ? 600 : 520;
    return Math.max(45, Math.round(base / this.speed));
  }

  scheduleNext() {
    if (!this.active || this.paused) return;
    const run = this.app.run;
    if (!run || run.phase === 'victory' || run.phase === 'defeat' || this.steps > 2500) {
      this.active = false;
      this.lastActionLabel =
        run && run.phase === 'victory' ? '승리! 데모 완료' : '패배 · 데모 완료';
      this.app.render();
      return;
    }

    const delay = this.getDelayMs(run.phase);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.tick();
    }, delay);
  }

  tick() {
    if (!this.active || this.paused) return;
    const run = this.app.run;
    if (!run || run.phase === 'victory' || run.phase === 'defeat') {
      this.active = false;
      this.app.render();
      return;
    }

    const action = chooseSmartAction(run, this.registry);
    this.lastActionLabel = this.describeAction(run, action);
    this.steps++;

    if (!action) {
      this.active = false;
      this.app.render();
      return;
    }

    // Highlight chosen card briefly before executing in slower speeds
    if (action.kind === 'combat_play' && this.speed <= 4) {
      this.app.highlightDemoCard(action.handIndex, action.targetUid);
    }

    const prevVisualCheck = run.phase === 'combat';
    applyBotAction(run, action, this.registry);

    if (prevVisualCheck && run.combat && run.combat.visualEvents) {
      this.app.playVisualFeedback(run.combat.visualEvents, this.speed);
    }

    this.app.render();
    this.scheduleNext();
  }

  describeAction(run, action) {
    if (!action) return '대기';
    switch (action.kind) {
      case 'map': {
        const n = run.map.nodeById[action.nodeId];
        return n ? `${n.floor}층 [${n.type}] 이동` : '맵 이동';
      }
      case 'combat_play': {
        const c = run.combat && run.combat.hand[action.handIndex];
        const def = c ? this.registry.cards[c.cardId] : null;
        return def ? `[${run.combat.beat}박자] ${def.name}${c.upgraded ? '+' : ''} 사용` : '카드 사용';
      }
      case 'combat_end_turn':
        return '턴 종료 (적 행동)';
      case 'reward_relic':
        return `유물 [${this.registry.relics[action.relicId]?.name || action.relicId}] 획득`;
      case 'reward_card':
        return action.index === -1
          ? '카드 보상 건너뛰기'
          : `카드 [${this.registry.cards[run.reward.cardChoices[action.index]?.cardId]?.name || ''}] 채택`;
      case 'reward_finish':
        return '다음 층으로 이동';
      case 'shop_buy_relic':
        return '상점 유물 구매';
      case 'shop_buy_card':
        return '상점 카드 구매';
      case 'shop_remove':
        return '상점 카드 제거';
      case 'shop_leave':
        return '상점 퇴장';
      case 'rest_heal':
        return '휴식 (체력 회복)';
      case 'rest_upgrade':
        return '모루 강화';
      case 'event_choose':
        return `이벤트 선택 #${action.index + 1}`;
      case 'event_leave':
        return '이벤트 완료';
      default:
        return action.kind;
    }
  }
}

  exports.DemoController = DemoController;
},

'ui/app.js': function(exports, __req) {
// Main Interactive Browser UI for Chrono Spire.
// Features: Fanned hand, smooth drag-to-target with Bezier arrow, hitstop/shake/particles,
// 4-Beat Chrono Metronome UI, universal number breakdown tooltips, mid-combat localStorage auto-save.

const { CRESCENDO_BEAT, computeEnemyIntentPreview, explainCard, getCardSpec } = __req('engine/effects.js');
const { canPlayCard, cardNeedsTarget, getLivingEnemies } = __req('engine/combat.js');
const { createRun, getAccessibleNodes, selectMapNode, handleCombatAction, pickRewardCard, pickRewardRelic, finishReward, shopBuyCard, shopBuyRelic, shopRemoveCard, leaveShop, restHeal, restUpgradeCard, chooseEventOption, leaveEvent, serializeRun, deserializeRun } = __req('engine/run.js');
const { renderCardArtSvg, renderRelicIconSvg, renderPlayerSvg, renderEnemySvg, renderNodeIconSvg } = __req('ui/art.js');
const { sound } = __req('ui/audio.js');
const { bindGlobalTooltips, escapeHtml, hideTooltip } = __req('ui/tooltip.js');
const { DemoController } = __req('ui/demo.js');

const SAVE_KEY = 'chrono_spire_save_v1';

const NODE_LABELS = {
  combat: '전투',
  elite: '엘리트',
  boss: '보스',
  shop: '상점',
  rest: '휴식',
  event: '이벤트',
};

const TYPE_LABELS = {
  attack: '공격',
  skill: '스킬',
  power: '파워',
  status: '상태이상',
};

const RARITY_LABELS = {
  starter: '기본',
  common: '일반',
  uncommon: '고급',
  rare: '희귀',
  boss: '보스',
  status: '상태',
};

const BEAT_NAMES = {
  1: '1박 · 기',
  2: '2박 · 승',
  3: '3박 · 전',
  4: '4박 · 절정',
};

class ChronoSpireApp {
  constructor(rootEl, registry, opts = {}) {
    this.root = rootEl;
    this.registry = registry;
    this.isDemo = !!opts.isDemo;
    this.initialSeed = opts.seed || null;
    this.run = null;
    this.demo = null;

    // Interaction state
    this.selectedHandIndex = null;
    this.dragState = null;
    this.hoveredEnemyUid = null;
    this.modal = null; // null | { kind: 'pile' | 'upgrade' | 'remove' | 'rules', title, cards }
    this.knownHandUids = new Set();
    this.demoHighlightIdx = -1;

    bindGlobalTooltips();
    this.initRun();
    this.setupGlobalDragHandlers();
  }

  initRun() {
    if (this.isDemo) {
      const seed = this.initialSeed || '11';
      this.run = createRun(seed, this.registry);
      this.demo = new DemoController(this, this.registry);
      this.render();
      this.demo.start();
      return;
    }

    // Attempt auto-resume from localStorage unless explicit seed requested via URL
    if (!this.initialSeed) {
      try {
        const saved = localStorage.getItem(SAVE_KEY);
        if (saved) {
          const parsed = deserializeRun(saved);
          if (parsed && parsed.version === 1 && parsed.map && parsed.phase) {
            this.run = parsed;
            if (this.run.combat) {
              this.knownHandUids = new Set(this.run.combat.hand.map((c) => c.uid));
            }
            this.render();
            return;
          }
        }
      } catch {
        // Ignore corrupted storage and start fresh
      }
    }

    const seed = this.initialSeed || String(Math.floor(Math.random() * 899999 + 100000));
    this.startNewRun(seed);
  }

  startNewRun(seed) {
    if (this.demo) this.demo.stop();
    const cleanSeed = String(seed || Math.floor(Math.random() * 899999 + 100000)).trim();
    this.run = createRun(cleanSeed, this.registry);
    this.selectedHandIndex = null;
    this.dragState = null;
    this.modal = null;
    this.knownHandUids.clear();
    this.saveRun();
    if (this.isDemo) {
      this.demo = new DemoController(this, this.registry);
      this.render();
      this.demo.start();
    } else {
      this.render();
    }
  }

  saveRun() {
    if (this.isDemo || !this.run) return;
    try {
      localStorage.setItem(SAVE_KEY, serializeRun(this.run));
    } catch {
      // Ignore storage quota errors
    }
  }

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore
    }
  }

  // ======================== RENDERING ========================

  render() {
    const run = this.run;
    if (!run) return;

    this.root.innerHTML = `
      <div class="app-shell" id="app-shell">
        ${this.renderHeader()}
        ${this.isDemo ? this.renderDemoBannerHtml() : ''}
        <main class="stage" id="stage">
          ${this.renderStage()}
        </main>
        <div id="fx-layer" class="fx-layer" aria-hidden="true"></div>
        <svg id="target-arrow-svg" class="target-arrow-svg hidden" aria-hidden="true">
          <defs>
            <marker id="arrow-head" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#ffd166"/>
            </marker>
          </defs>
          <path id="target-arrow-path" d="" fill="none" stroke="#ffd166" stroke-width="4" stroke-dasharray="10 6" stroke-linecap="round" marker-end="url(#arrow-head)"/>
        </svg>
        ${this.modal ? this.renderModal() : ''}
      </div>
    `;

    this.bindEvents();

    // Auto-scroll map to active floor
    if (run.phase === 'map') {
      const mapScroll = this.root.querySelector('.map-scroll');
      const activeRow = this.root.querySelector('.map-row-focus');
      if (mapScroll && activeRow) {
        activeRow.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
  }

  renderHeader() {
    const run = this.run;
    const hpPct = Math.round((run.hp / Math.max(1, run.maxHp)) * 100);
    const floorText = run.floor === 0 ? '입구' : `${run.floor} / 14층`;
    const actText = `${run.act}막`;

    const relicsHtml = run.relics
      .map((rId) => {
        const def = this.registry.relics[rId];
        if (!def) return '';
        return `<div class="relic-chip relic-${def.rarity}" data-explain-title="${escapeHtml(def.name)} (${RARITY_LABELS[def.rarity] || def.rarity})" data-explain="${escapeHtml(def.desc)}">
          ${renderRelicIconSvg(def)}
        </div>`;
      })
      .join('');

    return `
      <header class="hud-bar">
        <div class="hud-left">
          <div class="brand" data-explain-title="태엽 첨탑 (Chrono Spire)" data-explain="4박자 태엽 공명 덱빌딩 로그라이크. 매 4번째 카드(절정)의 공격과 방어가 ×1.5 증폭됩니다.">
            <span class="brand-mark">⚙</span>
            <span class="brand-name">CHRONO SPIRE</span>
          </div>
          <div class="hud-stat stat-hp" data-explain-title="체력 (HP)" data-explain="현재 체력 ${run.hp} / 최대 체력 ${run.maxHp} (${hpPct}%). 0이 되면 패배합니다.">
            <span class="stat-icon">♥</span>
            <span class="stat-val">${run.hp}/${run.maxHp}</span>
          </div>
          <div class="hud-stat stat-gold" data-explain-title="골드" data-explain="보유 골드 ${run.gold}G. 상점에서 카드·유물 구매 및 카드 제거에 사용합니다.">
            <span class="stat-icon">◈</span>
            <span class="stat-val">${run.gold}G</span>
          </div>
          <div class="hud-stat stat-floor" data-explain-title="진행 위치" data-explain="${actText} · ${floorText}. 7층은 1막 보스(철갑 성좌), 14층은 최종 보스(시간의 군주)입니다.">
            <span class="stat-val">${actText} · ${floorText}</span>
          </div>
          <button class="hud-btn" id="btn-view-deck" data-explain-title="전체 덱 보기" data-explain="현재 덱에 포함된 카드 ${run.deck.length}장을 확인합니다.">
            덱 <strong class="num-pill">${run.deck.length}</strong>
          </button>
        </div>

        <div class="hud-right">
          <div class="seed-box" data-explain-title="결정론적 시드" data-explain="시드(${escapeHtml(run.seed)})가 같으면 맵, 적, 상점, 이벤트, 카드 뽑기 순서가 모두 동일하게 재현됩니다.">
            <span class="seed-label">SEED</span>
            <input id="seed-input" class="seed-input" value="${escapeHtml(run.seed)}" aria-label="시드 입력" />
            <button class="hud-btn hud-btn-accent" id="btn-new-run" title="이 시드로 새 판 시작">새 판</button>
          </div>
          <button class="hud-btn" id="btn-rules" title="게임 규칙 및 연쇄 처리 순서">규칙</button>
          <button class="hud-btn" id="btn-mute" title="효과음 켜기/끄기">${sound.muted ? '🔇' : '🔊'}</button>
          <a class="hud-link" href="./index.html?demo=1" title="수 읽기 봇 자동 플레이">데모</a>
          <a class="hud-link" href="./index.html?verify=1" title="1,000판 검증 모드">검증</a>
        </div>
      </header>
      <div class="relic-strip">
        <span class="relic-strip-label" data-explain-title="유물 (${run.relics.length}개)" data-explain="유물은 획득 순서대로 이벤트 연쇄 우선순위 1순위로 발동합니다.">유물 ${run.relics.length}</span>
        <div class="relic-list">${relicsHtml}</div>
        ${!this.isDemo ? `<span class="save-badge" data-explain-title="자동 저장 활성" data-explain="매 행동마다 브라우저 localStorage에 전투 상태와 PRNG 시드 상태가 그대로 저장되어 창을 닫아도 이어집니다.">● 자동저장</span>` : ''}
      </div>
    `;
  }

  renderDemoBannerHtml() {
    const d = this.demo;
    const speeds = [0.5, 1, 2, 4, 8];
    return `
      <div class="demo-banner" id="demo-banner">
        <div class="demo-info">
          <span class="demo-pill">DEMO BOT (?demo=1)</span>
          <span class="demo-step">행동 #${d ? d.steps : 0}: <strong>${escapeHtml(d ? d.lastActionLabel : '')}</strong></span>
        </div>
        <div class="demo-controls">
          ${speeds
            .map(
              (s) =>
                `<button class="demo-spd-btn ${d && d.speed === s ? 'active' : ''}" data-speed="${s}">${s}x</button>`
            )
            .join('')}
          <button class="demo-spd-btn" id="btn-demo-pause">${d && d.paused ? '▶ 재개' : '⏸ 일시정지'}</button>
          <button class="demo-spd-btn" id="btn-demo-restart">↻ 새 시드</button>
          <a class="demo-spd-btn" href="./index.html">직접 플레이</a>
        </div>
      </div>
    `;
  }

  renderDemoBanner() {
    const el = document.getElementById('demo-banner');
    if (el) {
      el.outerHTML = this.renderDemoBannerHtml();
      this.bindDemoEvents();
    }
  }

  renderStage() {
    switch (this.run.phase) {
      case 'map': return this.renderMap();
      case 'combat': return this.renderCombat();
      case 'reward': return this.renderReward();
      case 'shop': return this.renderShop();
      case 'rest': return this.renderRest();
      case 'event': return this.renderEvent();
      case 'victory': return this.renderEndScreen(true);
      case 'defeat': return this.renderEndScreen(false);
      default: return '';
    }
  }

  // ======================== MAP SCREEN ========================

  renderMap() {
    const run = this.run;
    const accessible = new Set(getAccessibleNodes(run).map((n) => n.id));
    const floors = run.map.floors;
    const width = 620;
    const rowH = 74;
    const padTop = 44;
    const totalH = padTop * 2 + (floors.length - 1) * rowH;

    const posOf = (node) => {
      const x = 110 + (node.lane / 3) * (width - 220);
      const y = totalH - padTop - (node.floor - 1) * rowH;
      return { x, y };
    };

    const edgeLines = [];
    for (let f = 0; f < floors.length; f++) {
      for (let i = 0; i < floors[f].length; i++) {
        const a = floors[f][i];
        const pa = posOf(a);
        for (let k = 0; k < a.next.length; k++) {
          const b = run.map.nodeById[a.next[k]];
          if (!b) continue;
          const pb = posOf(b);
          const isHot =
            (a.id === run.currentNodeId && accessible.has(b.id)) ||
            (a.visited && b.visited);
          edgeLines.push(
            `<line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" class="map-edge ${isHot ? 'map-edge-hot' : ''}" />`
          );
        }
      }
    }

    const nextFloor = run.floor + 1;
    const nodesHtml = [];
    for (let f = 0; f < floors.length; f++) {
      const floorNum = f + 1;
      const y = totalH - padTop - f * rowH;
      const focusClass = floorNum === nextFloor ? 'map-row-focus' : '';
      nodesHtml.push(
        `<div class="map-floor-label ${focusClass}" style="top:${y - 11}px">F${floorNum}${floorNum === 7 ? ' · 1막 보스' : floorNum === 14 ? ' · 최종 보스' : ''}</div>`
      );
      for (let i = 0; i < floors[f].length; i++) {
        const n = floors[f][i];
        const p = posOf(n);
        const isAcc = accessible.has(n.id);
        const isCur = n.id === run.currentNodeId;
        const cls = [
          'map-node',
          `node-${n.type}`,
          isAcc ? 'node-accessible' : '',
          n.visited ? 'node-visited' : '',
          isCur ? 'node-current' : '',
        ].join(' ');
        const explain = `${n.floor}층 · ${NODE_LABELS[n.type]} (${n.act}막). ${
          isAcc ? '클릭하여 진입할 수 있습니다.' : n.visited ? '이미 통과한 지점입니다.' : '연결된 경로를 따라 이동해야 합니다.'
        }`;
        nodesHtml.push(`
          <button class="${cls}" style="left:${p.x - 24}px;top:${p.y - 24}px" data-node-id="${n.id}" ${isAcc && !this.isDemo ? '' : 'disabled'}
            data-explain-title="${n.floor}층 · ${NODE_LABELS[n.type]}" data-explain="${escapeHtml(explain)}">
            ${renderNodeIconSvg(n.type)}
            <span class="node-tag">${NODE_LABELS[n.type]}</span>
          </button>
        `);
      }
    }

    return `
      <div class="map-container">
        <div class="map-header">
          <h2>첨탑 경로 선택</h2>
          <p>갈림길을 선택해 14층 <strong>시간의 군주</strong>까지 도달하세요. 빛나는 노드가 다음 이동 가능 지점입니다.</p>
        </div>
        <div class="map-scroll">
          <div class="map-canvas" style="width:${width}px;height:${totalH}px">
            <svg class="map-edges-svg" viewBox="0 0 ${width} ${totalH}" width="${width}" height="${totalH}">
              ${edgeLines.join('')}
            </svg>
            ${nodesHtml.join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ======================== COMBAT SCREEN ========================

  renderCombat() {
    const combat = this.run.combat;
    const isCresc = combat.beat === CRESCENDO_BEAT;
    const beatNodes = [1, 2, 3, 4]
      .map((b) => {
        const active = combat.beat === b;
        const hazard = combat.beatHazards[b];
        const explain =
          b === 4
            ? `4박자(절정): 이 박자에 내는 카드의 기본 공격 피해와 방어가 ×1.5 증폭되고 [절정] 보너스가 발동합니다.${
                hazard ? ` ⚠ 함정 활성: 이 박자에 카드를 내면 즉시 피해 ${hazard.damage}!` : ''
              }`
            : `${BEAT_NAMES[b]}: 카드를 낼 때마다 박자가 +1(도약 +2, 정박 0, 역행 -1) 이동합니다.${
                hazard ? ` ⚠ 함정 활성(${hazard.sourceName}): 이 박자에 카드를 내면 즉시 피해 ${hazard.damage} (${hazard.duration}턴 남음)!` : ''
              }`;
        return `
          <div class="beat-node ${active ? 'beat-active' : ''} ${b === 4 ? 'beat-crescendo' : ''} ${hazard ? 'beat-trapped' : ''}"
            data-explain-title="${BEAT_NAMES[b]}${active ? ' (현재 박자)' : ''}"
            data-explain="${escapeHtml(explain)}">
            <div class="beat-num">${b === 4 ? 'IV ★' : b === 1 ? 'I' : b === 2 ? 'II' : 'III'}</div>
            <div class="beat-sub">${b === 4 ? '절정 ×1.5' : BEAT_NAMES[b].split('·')[1].trim()}</div>
            ${hazard ? `<div class="beat-hazard-badge">⚠ -${hazard.damage}</div>` : ''}
          </div>
        `;
      })
      .join('<div class="beat-connector">›</div>');

    const playerStatuses = this.renderStatusPills(combat.player);
    const playerHpPct = Math.round((combat.player.hp / Math.max(1, combat.player.maxHp)) * 100);
    const retainsBlock = Object.keys(combat.player.statuses).some(
      (id) => combat.player.statuses[id] > 0 && this.registry.powers[id]?.retainBlock
    );

    const enemiesHtml = combat.enemies
      .map((enemy) => this.renderEnemyUnit(combat, enemy))
      .join('');

    const handHtml = this.renderFannedHand(combat);

    const recentLogs = combat.log
      .slice(-8)
      .reverse()
      .map(
        (entry) =>
          `<div class="log-line log-${entry.kind}" ${
            entry.formula
              ? `data-explain-title="계산 과정 (턴 ${entry.turn})" data-explain="${escapeHtml(entry.formula)}"`
              : ''
          }>${escapeHtml(entry.text)}</div>`
      )
      .join('');

    return `
      <div class="combat-layout" id="combat-layout">
        <div class="metronome-bar ${isCresc ? 'metronome-crescendo' : ''}">
          <div class="metronome-title" data-explain-title="4박자 태엽 공명" data-explain="현재 턴 ${combat.turn} · 이번 전투 절정 발동 ${combat.stats.crescendos}회. 박자는 턴이 바뀌어도 유지됩니다.">
            <span>⏱ 4박자 메트로놈</span>
            <small>턴 ${combat.turn} · 절정 ${combat.stats.crescendos}회</small>
          </div>
          <div class="beat-track">${beatNodes}</div>
        </div>

        <div class="arena" id="arena">
          <div class="drop-zone hidden" id="drop-zone">여기에 놓아 카드 발동</div>

          <div class="actor-column player-column">
            <div class="actor-card player-actor" id="actor-player" data-actor-uid="player">
              <div class="actor-sprite-wrap">${renderPlayerSvg()}</div>
              <div class="actor-name">시간공</div>
              <div class="hp-bar-wrap" data-explain-title="플레이어 체력" data-explain="현재 체력 ${combat.player.hp} / 최대 체력 ${combat.player.maxHp} (${playerHpPct}%).">
                <div class="hp-bar-fill hp-player" style="width:${playerHpPct}%"></div>
                <span class="hp-text">${combat.player.hp} / ${combat.player.maxHp}</span>
              </div>
              <div class="block-row">
                <span class="block-badge ${combat.player.block > 0 ? 'has-block' : ''}"
                  data-explain-title="플레이어 방어"
                  data-explain="현재 방어 ${combat.player.block}. 들어오는 피해를 체력 대신 흡수합니다. ${
                    retainsBlock ? '영구 방벽 효과로 다음 턴에도 유지됩니다.' : '다음 턴 시작 시 0으로 초기화됩니다.'
                  }">
                  🛡 ${combat.player.block}
                </span>
              </div>
              <div class="status-row">${playerStatuses}</div>
            </div>
          </div>

          <div class="enemies-column">${enemiesHtml}</div>
        </div>

        <div class="combat-bottom">
          <div class="pile-cluster left-cluster">
            <div class="energy-orb"
              data-explain-title="에너지"
              data-explain="현재 에너지 ${combat.energy} / 매 턴 기본 에너지 ${combat.baseEnergy}. 카드를 내는 데 사용합니다.">
              <span class="energy-cur">${combat.energy}</span>
              <span class="energy-sep">/</span>
              <span class="energy-max">${combat.baseEnergy}</span>
            </div>
            <button class="pile-btn" id="btn-draw-pile"
              data-explain-title="뽑을 카드 더미"
              data-explain="남은 카드 ${combat.drawPile.length}장. 비면 버림 더미를 섞어 보충합니다. 클릭하여 목록 보기.">
              <span class="pile-num">${combat.drawPile.length}</span>
              <span class="pile-lbl">뽑기</span>
            </button>
          </div>

          <div class="hand-tray" id="hand-tray">${handHtml}</div>

          <div class="pile-cluster right-cluster">
            <button class="btn-end-turn" id="btn-end-turn" ${this.isDemo ? 'disabled' : ''}
              data-explain-title="턴 종료"
              data-explain="남은 손패를 버리고 적의 예고된 행동을 실행합니다. 현재 박자(${combat.beat}박)는 다음 턴으로 유지됩니다.">
              턴 종료
            </button>
            <div class="small-piles">
              <button class="pile-btn pile-sm" id="btn-discard-pile"
                data-explain-title="버린 카드 더미"
                data-explain="버린 카드 ${combat.discardPile.length}장. 클릭하여 확인.">
                <span class="pile-num">${combat.discardPile.length}</span>
                <span class="pile-lbl">버림</span>
              </button>
              <button class="pile-btn pile-sm" id="btn-exhaust-pile"
                data-explain-title="소멸 더미"
                data-explain="이번 전투에서 소멸한 카드 ${combat.exhaustPile.length}장. 클릭하여 확인.">
                <span class="pile-num">${combat.exhaustPile.length}</span>
                <span class="pile-lbl">소멸</span>
              </button>
            </div>
          </div>
        </div>

        <aside class="combat-log-box">
          <div class="log-head">전투 기록 (숫자에 마우스를 올리면 계산식 표시)</div>
          <div class="log-body">${recentLogs || '<div class="log-line">전투 시작!</div>'}</div>
        </aside>
      </div>
    `;
  }

  renderStatusPills(entity) {
    const order = entity.statusOrder || Object.keys(entity.statuses || {});
    return order
      .map((sId) => {
        const val = entity.statuses[sId];
        if (!val) return '';
        const def = this.registry.powers[sId];
        if (!def) return '';
        return `<span class="status-pill ${def.isDebuff ? 'status-debuff' : 'status-buff'}" style="--st-color:${def.color}"
          data-explain-title="${escapeHtml(def.name)} (${val})"
          data-explain="${escapeHtml(def.desc)}">
          ${escapeHtml(def.short || def.name)} <strong>${val}</strong>
        </span>`;
      })
      .join('');
  }

  renderEnemyUnit(combat, enemy) {
    const dead = enemy.hp <= 0;
    const hpPct = Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100);
    const preview = !dead ? computeEnemyIntentPreview(combat, enemy, this.registry) : null;

    let intentHtml = '';
    if (preview) {
      const parts = [];
      let explainParts = [];
      if (preview.hits > 0) {
        const dmgText =
          preview.hits > 1 ? `${preview.damagePerHit}×${preview.hits}` : `${preview.damagePerHit}`;
        parts.push(`<span class="intent-dmg">⚔ ${dmgText}</span>`);
        explainParts.push(`공격 피해 계산: ${preview.damageFormula}`);
      }
      if (preview.block > 0) {
        parts.push(`<span class="intent-blk">🛡 ${preview.block}</span>`);
        explainParts.push(`방어: ${preview.blockFormula}`);
      }
      if (preview.extras.length > 0) {
        parts.push(`<span class="intent-extra">✦ ${escapeHtml(preview.extras.join(', '))}</span>`);
        explainParts.push(`추가 효과: ${preview.extras.join(', ')}`);
      }
      intentHtml = `
        <div class="intent-badge intent-${preview.type}"
          data-explain-title="${escapeHtml(enemy.name)} 예고 행동 · ${escapeHtml(preview.label)}"
          data-explain="${escapeHtml(explainParts.join(' | '))}"
          data-explain-extra="예고된 공격 피해는 실제 들어오는 피해와 항상 일치합니다.">
          ${parts.join(' ')}
        </div>
      `;
    }

    const isTargeted =
      !dead &&
      (this.hoveredEnemyUid === enemy.uid ||
        (this.selectedHandIndex !== null && !this.hoveredEnemyUid));

    return `
      <div class="actor-card enemy-actor ${dead ? 'actor-dead' : ''} ${enemy.tier === 'boss' ? 'actor-boss' : ''} ${isTargeted ? 'target-highlight' : ''}"
        id="actor-${enemy.uid}" data-enemy-uid="${enemy.uid}">
        ${intentHtml}
        <div class="actor-sprite-wrap">${renderEnemySvg(enemy)}</div>
        <div class="actor-name">${escapeHtml(enemy.name)}</div>
        <div class="hp-bar-wrap" data-explain-title="${escapeHtml(enemy.name)} 체력" data-explain="현재 체력 ${enemy.hp} / 최대 체력 ${enemy.maxHp} (${hpPct}%).">
          <div class="hp-bar-fill hp-enemy" style="width:${hpPct}%"></div>
          <span class="hp-text">${enemy.hp} / ${enemy.maxHp}</span>
        </div>
        <div class="block-row">
          ${
            enemy.block > 0
              ? `<span class="block-badge has-block" data-explain-title="${escapeHtml(enemy.name)} 방어" data-explain="방어 ${enemy.block}: 피해를 체력 대신 흡수합니다.">🛡 ${enemy.block}</span>`
              : ''
          }
        </div>
        <div class="status-row">${this.renderStatusPills(enemy)}</div>
      </div>
    `;
  }

  renderFannedHand(combat) {
    const hand = combat.hand;
    const count = hand.length;
    const targetEnemy =
      (this.hoveredEnemyUid && combat.enemies.find((e) => e.uid === this.hoveredEnemyUid && e.hp > 0)) ||
      null;

    const cardsHtml = hand
      .map((card, idx) => {
        const playable = canPlayCard(combat, card, this.registry);
        const isNew = !this.knownHandUids.has(card.uid);
        const mid = (count - 1) / 2;
        const offset = idx - mid;
        const angle = offset * Math.min(5.2, 26 / Math.max(1, count));
        const archY = Math.abs(offset) * Math.abs(offset) * 3.8;
        const shiftX = offset * Math.min(118, 660 / Math.max(4, count));
        const selected = this.selectedHandIndex === idx;
        const demoHi = this.demoHighlightIdx === idx;

        return this.renderCardEl(card, {
          combat,
          targetEnemy,
          playable,
          selected,
          demoHi,
          handIndex: idx,
          style: `--fan-x:${shiftX.toFixed(1)}px;--fan-y:${archY.toFixed(1)}px;--fan-rot:${angle.toFixed(2)}deg;--draw-delay:${idx * 45}ms;z-index:${10 + idx}`,
          extraClass: `hand-card ${isNew ? 'card-draw-in' : ''}`,
        });
      })
      .join('');

    this.knownHandUids = new Set(hand.map((c) => c.uid));
    return cardsHtml;
  }

  renderCardEl(cardInstance, opts = {}) {
    const {
      combat = null,
      targetEnemy = null,
      playable = true,
      selected = false,
      demoHi = false,
      handIndex = null,
      style = '',
      extraClass = '',
      attrs = '',
    } = opts;

    const spec = getCardSpec(cardInstance, this.registry);
    if (!spec) return '';

    const info = combat ? explainCard(combat, cardInstance, this.registry, targetEnemy) : null;
    const costDisplay = spec.cost < 0 ? '×' : info ? info.costInfo.cost : spec.cost;
    const costExplain = info ? info.costInfo.formula : `기본 비용 ${spec.cost}`;

    // Build dynamic value pills + complete calculation explanation
    const badges = [];
    const explainLines = [];
    let crescendoLit = false;

    if (info) {
      for (let i = 0; i < info.effects.length; i++) {
        const ef = info.effects[i];
        if (ef.when && ef.when.crescendo && info.isCrescendo) crescendoLit = true;
        if (ef.op === 'damage') {
          if (ef.when && !ef.active) continue;
          const label = ef.times > 1 ? `⚔ ${ef.value}×${ef.times}` : `⚔ ${ef.value}`;
          if (info.isCrescendo) crescendoLit = true;
          badges.push(
            `<span class="card-val-badge val-dmg ${info.isCrescendo ? 'val-cresc' : ''}" data-explain-title="${escapeHtml(spec.name)} 피해 계산" data-explain="${escapeHtml(ef.formula)}">${label}</span>`
          );
          explainLines.push(`피해: ${ef.formula}`);
        } else if (ef.op === 'block') {
          if (ef.when && !ef.active) continue;
          if (info.isCrescendo) crescendoLit = true;
          badges.push(
            `<span class="card-val-badge val-blk ${info.isCrescendo ? 'val-cresc' : ''}" data-explain-title="${escapeHtml(spec.name)} 방어 계산" data-explain="${escapeHtml(ef.formula)}">🛡 ${ef.value}</span>`
          );
          explainLines.push(`방어: ${ef.formula}`);
        }
      }
    }

    const step = spec.beatStep !== undefined ? spec.beatStep : 1;
    const beatBadge =
      step === 0
        ? '<span class="beat-tag tag-hold">정박 0</span>'
        : step === 2
        ? '<span class="beat-tag tag-leap">도약 +2</span>'
        : step === -1
        ? '<span class="beat-tag tag-rewind">역행 -1</span>'
        : '';

    const fullExplain =
      explainLines.length > 0
        ? explainLines.join(' | ')
        : `${spec.desc} (박자 이동: ${step >= 0 ? '+' : ''}${step})`;

    const cls = [
      'game-card',
      `card-type-${spec.type}`,
      `card-rarity-${spec.rarity}`,
      playable ? 'is-playable' : 'is-unplayable',
      crescendoLit && playable ? 'is-crescendo-lit' : '',
      selected ? 'is-selected' : '',
      demoHi ? 'is-demo-highlight' : '',
      extraClass,
    ].join(' ');

    return `
      <div class="${cls}" ${handIndex !== null ? `data-hand-index="${handIndex}"` : ''} data-card-uid="${cardInstance.uid || ''}" style="${style}" ${attrs}
        data-explain-title="${escapeHtml(spec.name)} · ${TYPE_LABELS[spec.type] || spec.type} (${RARITY_LABELS[spec.rarity] || spec.rarity})"
        data-explain="${escapeHtml(fullExplain)}"
        data-explain-extra="${escapeHtml(spec.desc)}">
        <div class="card-top">
          <span class="card-cost ${info && info.costInfo.cost < spec.cost ? 'cost-reduced' : ''}"
            data-explain-title="카드 비용" data-explain="${escapeHtml(costExplain)}">${costDisplay}</span>
          <span class="card-title">${escapeHtml(spec.name)}</span>
        </div>
        <div class="card-art">${renderCardArtSvg(spec)}</div>
        <div class="card-meta">
          <span class="card-type-pill">${TYPE_LABELS[spec.type] || spec.type}</span>
          ${beatBadge}
          ${spec.exhaust ? '<span class="beat-tag tag-exhaust">소멸</span>' : ''}
        </div>
        ${badges.length > 0 ? `<div class="card-values">${badges.join('')}</div>` : ''}
        <div class="card-desc">${escapeHtml(spec.desc)}</div>
      </div>
    `;
  }

  // ======================== REWARD / SHOP / REST / EVENT / END ========================

  renderReward() {
    const r = this.run.reward;
    const goldExplain = `기본 보상 ${r.baseGold}G${r.bonusGold > 0 ? ` + 유물 보너스 ${r.bonusGold}G` : ''} = 총 ${r.goldGain}G`;

    const relicHtml =
      !r.relicResolved && r.relicChoices.length > 0
        ? `
        <div class="reward-section">
          <h3>유물 보상 (1개 선택)</h3>
          <div class="relic-choices">
            ${r.relicChoices
              .map((rId) => {
                const def = this.registry.relics[rId];
                return `<button class="relic-offer-btn" data-pick-relic="${rId}">
                  ${renderRelicIconSvg(def)}
                  <div>
                    <div class="offer-name">${escapeHtml(def.name)} <small>(${RARITY_LABELS[def.rarity]})</small></div>
                    <div class="offer-desc">${escapeHtml(def.desc)}</div>
                  </div>
                </button>`;
              })
              .join('')}
          </div>
        </div>`
        : '';

    const cardsHtml = !r.cardResolved
      ? `
      <div class="reward-section">
        <h3>카드 보상 (1장 선택 또는 건너뛰기)</h3>
        <div class="card-choices-row">
          ${r.cardChoices
            .map((ch, idx) =>
              `<div class="choice-card-slot" data-pick-card="${idx}">
                ${this.renderCardEl({ cardId: ch.cardId, upgraded: ch.upgraded }, { extraClass: 'offer-card' })}
              </div>`
            )
            .join('')}
        </div>
        <button class="btn btn-secondary" id="btn-skip-card">카드 건너뛰기</button>
      </div>`
      : '<p class="reward-done-note">카드 보상을 처리했습니다.</p>';

    return `
      <div class="panel-screen">
        <h2>전투 승리!</h2>
        <div class="reward-gold-pill" data-explain-title="획득 골드" data-explain="${escapeHtml(goldExplain)}">
          ◈ +${r.goldGain}G 획득
        </div>
        ${r.bossHeal > 0 ? `<div class="reward-heal-pill">♥ 1막 보스 처치 보너스: 체력 +${r.bossHeal} 회복!</div>` : ''}
        ${relicHtml}
        ${cardsHtml}
        <div class="panel-footer">
          <button class="btn btn-primary" id="btn-finish-reward">첨탑 지도로 이동 →</button>
        </div>
      </div>
    `;
  }

  renderShop() {
    const s = this.run.shop;
    const gold = this.run.gold;

    const cardsHtml = s.cards
      .map((item, idx) => {
        const affordable = !item.sold && gold >= item.price;
        return `
          <div class="shop-item ${item.sold ? 'sold' : ''}">
            ${item.onSale ? '<span class="sale-badge">50% 특가</span>' : ''}
            ${this.renderCardEl({ cardId: item.cardId, upgraded: item.upgraded }, { extraClass: 'shop-card', playable: affordable })}
            <button class="btn btn-shop" data-shop-card="${idx}" ${affordable ? '' : 'disabled'}
              data-explain-title="카드 가격 계산" data-explain="${escapeHtml(item.priceFormula)}">
              ${item.sold ? '판매 완료' : `◈ ${item.price}G 구매`}
            </button>
          </div>
        `;
      })
      .join('');

    const relicsHtml = s.relics
      .map((item, idx) => {
        const def = this.registry.relics[item.relicId];
        const affordable = !item.sold && gold >= item.price;
        return `
          <button class="relic-offer-btn ${item.sold ? 'sold' : ''}" data-shop-relic="${idx}" ${affordable ? '' : 'disabled'}
            data-explain-title="${escapeHtml(def.name)} 가격" data-explain="${escapeHtml(item.priceFormula)}">
            ${renderRelicIconSvg(def)}
            <div>
              <div class="offer-name">${escapeHtml(def.name)} · <strong>${item.sold ? '품절' : item.price + 'G'}</strong></div>
              <div class="offer-desc">${escapeHtml(def.desc)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    const canRemove = !s.removedUsed && gold >= s.removePrice && this.run.deck.length > 5;

    return `
      <div class="panel-screen shop-screen">
        <div class="shop-head">
          <h2>태엽 상점</h2>
          <span class="shop-gold">보유 골드: <strong>${gold}G</strong></span>
        </div>
        <h3>판매 카드</h3>
        <div class="shop-cards-grid">${cardsHtml}</div>
        <h3>판매 유물 & 카드 제거</h3>
        <div class="shop-bottom-row">
          <div class="relic-choices">${relicsHtml}</div>
          <button class="btn btn-warn" id="btn-shop-remove" ${canRemove ? '' : 'disabled'}
            data-explain-title="카드 제거 비용" data-explain="${escapeHtml(s.removeFormula)}">
            ${s.removedUsed ? '제거 완료' : `덱 카드 1장 제거 (${s.removePrice}G)`}
          </button>
        </div>
        <div class="panel-footer">
          <button class="btn btn-primary" id="btn-leave-shop">상점 나가기 →</button>
        </div>
      </div>
    `;
  }

  renderRest() {
    const rest = this.run.rest;
    const upgradable = this.run.deck.filter((c) => !c.upgraded).length;
    return `
      <div class="panel-screen rest-screen">
        <h2>모닥불 휴식처</h2>
        <p>잠시 숨을 고르며 체력을 회복하거나, 모루에서 카드 1장을 정밀 강화할 수 있습니다.</p>
        <div class="rest-choices">
          <button class="rest-card-btn" id="btn-rest-heal"
            data-explain-title="휴식 회복량 계산" data-explain="${escapeHtml(rest.healFormula)}">
            <span class="rest-icon">🔥</span>
            <strong>휴식하기</strong>
            <span>체력 +${rest.healAmount} 회복 (${this.run.hp} → ${Math.min(this.run.maxHp, this.run.hp + rest.healAmount)})</span>
          </button>
          <button class="rest-card-btn" id="btn-rest-smith" ${upgradable > 0 ? '' : 'disabled'}
            data-explain-title="카드 강화" data-explain="강화 가능한 카드 ${upgradable}장 중 1장을 선택해 강화(+)합니다.">
            <span class="rest-icon">⚒</span>
            <strong>제련하기 (강화)</strong>
            <span>덱의 카드 1장을 강화(+) 합니다</span>
          </button>
        </div>
      </div>
    `;
  }

  renderEvent() {
    const ev = this.run.event;
    const def = this.registry.events[ev.eventId];
    return `
      <div class="panel-screen event-screen">
        <div class="event-badge">미지의 사건</div>
        <h2>${escapeHtml(def.name)}</h2>
        <p class="event-desc">${escapeHtml(def.desc)}</p>
        ${
          ev.resolved
            ? `<div class="event-outcome">${escapeHtml(ev.outcomeText)}</div>
               <div class="panel-footer"><button class="btn btn-primary" id="btn-leave-event">계속 나아가기 →</button></div>`
            : `<div class="event-options">
                ${def.options
                  .map((opt, idx) => {
                    const disabled =
                      (opt.requireGold && this.run.gold < opt.requireGold) ||
                      (opt.requireHp && this.run.hp <= opt.requireHp);
                    return `<button class="event-opt-btn" data-event-opt="${idx}" ${disabled ? 'disabled' : ''}>
                      ${escapeHtml(opt.label)}
                    </button>`;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  }

  renderEndScreen(victory) {
    const run = this.run;
    return `
      <div class="panel-screen end-screen ${victory ? 'end-victory' : 'end-defeat'}">
        <h1>${victory ? '★ 태엽 첨탑 정복 완료! ★' : '태엽이 멈추었습니다'}</h1>
        <p>${victory ? '시간의 군주를 쓰러뜨리고 첨탑의 정점에 도달했습니다.' : `${run.floor}층에서 쓰러졌습니다. 다른 전략이나 같은 시드로 다시 도전해 보세요.`}</p>
        <div class="end-stats-grid">
          <div class="end-stat"><span>시드</span><strong>${escapeHtml(run.seed)}</strong></div>
          <div class="end-stat"><span>도달 층</span><strong>${run.floor} / 14층</strong></div>
          <div class="end-stat"><span>전투 승리</span><strong>${run.stats.combatsWon}회 (엘리트 ${run.stats.elitesWon}, 보스 ${run.stats.bossesWon})</strong></div>
          <div class="end-stat"><span>총 절정 발동</span><strong>${run.stats.crescendosTotal}회</strong></div>
          <div class="end-stat"><span>최종 덱 / 유물</span><strong>${run.deck.length}장 / ${run.relics.length}개</strong></div>
        </div>
        <div class="panel-footer">
          <button class="btn btn-primary" id="btn-play-again">새 시드로 다시 도전</button>
          <button class="btn btn-secondary" id="btn-retry-seed">같은 시드(${escapeHtml(run.seed)}) 재도전</button>
        </div>
      </div>
    `;
  }

  renderModal() {
    const m = this.modal;
    if (m.kind === 'rules') {
      return `
        <div class="modal-backdrop" id="modal-backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>게임 메커닉 & 연쇄 처리 규칙</h3>
              <button class="hud-btn" id="btn-close-modal">닫기</button>
            </div>
            <div class="rules-content">
              <h4>1. 고유 메커닉: 4박자 태엽 공명 (Chrono Metronome)</h4>
              <p>카드를 낼 때마다 박자가 <strong>1 → 2 → 3 → 4 → 1</strong>로 진행하며, 박자는 턴이 넘어가도 유지됩니다.</p>
              <ul>
                <li><strong>4박자 (절정 · Crescendo)</strong>: 이 박자에 낸 카드의 기본 공격 피해와 방어가 <strong>×1.5</strong> 증폭되고, 공명(Resonance) 보너스와 카드의 <code>[절정]</code> 효과가 추가 발동합니다.</li>
                <li><strong>정박(0) / 도약(+2) / 역행(-1)</strong>: 박자를 유지하거나 뛰어넘어 적의 <strong>불협화음 함정</strong>을 피하고 핵심 카드를 4박자에 맞출 수 있습니다.</li>
              </ul>
              <h4>2. 연쇄 효과 처리 순서 & 무한 루프 방지</h4>
              <ol>
                <li><strong>FIFO 이벤트 큐</strong>: 피해/방어/절정 등 발생한 이벤트는 선입선출(FIFO) 순서로 처리됩니다.</li>
                <li><strong>리스너 우선순위</strong>: 동일 이벤트 내에서는 <code>priority 오름차순 → 유물(획득순) → 플레이어 파워(적용순) → 적 파워(좌→우)</code> 순으로 결정론적으로 실행됩니다.</li>
                <li><strong>무한 루프 차단</strong>: 단일 연쇄에서 총 이벤트 64회 또는 동일 트리거 6회 초과 시 즉시 루프를 감지하여 안전하게 중단하고 전투 기록에 남깁니다.</li>
              </ol>
              <h4>3. 숫자 투명성 & 예고 일치</h4>
              <p>화면의 모든 피해·방어·비용·상점 가격·적 예고 숫자에 마우스를 올리면 정확한 계산 과정이 표시되며, 적의 예고 피해와 실제 들어오는 피해는 항상 일치합니다.</p>
            </div>
          </div>
        </div>
      `;
    }

    const cardsHtml = (m.cards || [])
      .map((c) => {
        const clickable = m.kind === 'upgrade' || m.kind === 'remove';
        return `<div class="modal-card-slot ${clickable ? 'clickable' : ''}" data-modal-card-uid="${c.uid}">
          ${this.renderCardEl(c, { extraClass: 'modal-card' })}
        </div>`;
      })
      .join('');

    return `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-box modal-wide">
          <div class="modal-head">
            <h3>${escapeHtml(m.title)} (${(m.cards || []).length}장)</h3>
            <button class="hud-btn" id="btn-close-modal">닫기</button>
          </div>
          <div class="modal-cards-grid">${cardsHtml || '<p>카드가 없습니다.</p>'}</div>
        </div>
      </div>
    `;
  }

  // ======================== EVENT BINDING & DRAG-TO-TARGET ========================

  bindEvents() {
    const q = (sel) => this.root.querySelector(sel);
    const qa = (sel) => Array.from(this.root.querySelectorAll(sel));

    // Header actions
    q('#btn-new-run')?.addEventListener('click', () => {
      const inp = q('#seed-input');
      this.startNewRun(inp ? inp.value : '');
    });
    q('#btn-mute')?.addEventListener('click', () => {
      sound.toggleMute();
      this.render();
    });
    q('#btn-rules')?.addEventListener('click', () => {
      this.modal = { kind: 'rules' };
      this.render();
    });
    q('#btn-view-deck')?.addEventListener('click', () => {
      this.modal = { kind: 'pile', title: '전체 덱', cards: this.run.deck };
      this.render();
    });

    if (this.isDemo) this.bindDemoEvents();

    // Modal
    q('#btn-close-modal')?.addEventListener('click', () => {
      this.modal = null;
      this.render();
    });
    q('#modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') {
        this.modal = null;
        this.render();
      }
    });
    if (this.modal && (this.modal.kind === 'upgrade' || this.modal.kind === 'remove')) {
      qa('[data-modal-card-uid]').forEach((el) => {
        el.addEventListener('click', () => {
          const uid = el.getAttribute('data-modal-card-uid');
          if (this.modal.kind === 'upgrade') {
            restUpgradeCard(this.run, uid);
            sound.buff();
          } else if (this.modal.kind === 'remove') {
            shopRemoveCard(this.run, uid);
            sound.gold();
          }
          this.modal = null;
          this.saveRun();
          this.render();
        });
      });
    }

    // Map
    qa('[data-node-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-node-id');
        const res = selectMapNode(this.run, id, this.registry);
        if (res.ok) {
          this.knownHandUids.clear();
          sound.beatTick(this.run.combat ? this.run.combat.beat : 1);
          this.saveRun();
          this.render();
        }
      });
    });

    // Combat
    if (this.run.phase === 'combat' && this.run.combat) {
      const combat = this.run.combat;

      q('#btn-end-turn')?.addEventListener('click', () => {
        if (this.isDemo) return;
        this.selectedHandIndex = null;
        handleCombatAction(this.run, { type: 'end_turn' }, this.registry);
        const vis = this.run.combat ? this.run.combat.visualEvents : [];
        this.saveRun();
        this.render();
        this.playVisualFeedback(vis, 1);
      });

      q('#btn-draw-pile')?.addEventListener('click', () => {
        this.modal = { kind: 'pile', title: '뽑을 카드 더미', cards: combat.drawPile };
        this.render();
      });
      q('#btn-discard-pile')?.addEventListener('click', () => {
        this.modal = { kind: 'pile', title: '버린 카드 더미', cards: combat.discardPile };
        this.render();
      });
      q('#btn-exhaust-pile')?.addEventListener('click', () => {
        this.modal = { kind: 'pile', title: '소멸 더미', cards: combat.exhaustPile };
        this.render();
      });

      // Hand cards: pointerdown for smooth drag OR click
      qa('.hand-card').forEach((el) => {
        const idx = parseInt(el.getAttribute('data-hand-index'), 10);
        el.addEventListener('pointerenter', () => {
          if (!this.dragState) sound.cardHover();
        });
        el.addEventListener('pointerdown', (e) => {
          if (this.isDemo || e.button !== 0) return;
          const card = combat.hand[idx];
          if (!card || !canPlayCard(combat, card, this.registry)) return;
          e.preventDefault();
          hideTooltip();
          const rect = el.getBoundingClientRect();
          this.dragState = {
            handIndex: idx,
            cardEl: el,
            needsTarget: cardNeedsTarget(card, this.registry),
            startX: e.clientX,
            startY: e.clientY,
            originX: rect.left + rect.width / 2,
            originY: rect.top + rect.height / 2,
            dragging: false,
          };
        });
      });

      // Click enemy when a targeted card is selected
      qa('.enemy-actor').forEach((el) => {
        const uid = el.getAttribute('data-enemy-uid');
        el.addEventListener('click', () => {
          if (this.isDemo || this.selectedHandIndex === null) return;
          this.executePlayCard(this.selectedHandIndex, uid);
        });
      });
    }

    // Reward
    qa('[data-pick-relic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickRewardRelic(this.run, btn.getAttribute('data-pick-relic'), this.registry);
        sound.buff();
        this.saveRun();
        this.render();
      });
    });
    qa('[data-pick-card]').forEach((slot) => {
      slot.addEventListener('click', () => {
        pickRewardCard(this.run, parseInt(slot.getAttribute('data-pick-card'), 10), this.registry);
        sound.cardDraw();
        this.saveRun();
        this.render();
      });
    });
    q('#btn-skip-card')?.addEventListener('click', () => {
      pickRewardCard(this.run, -1, this.registry);
      this.saveRun();
      this.render();
    });
    q('#btn-finish-reward')?.addEventListener('click', () => {
      finishReward(this.run);
      this.saveRun();
      this.render();
    });

    // Shop
    qa('[data-shop-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        shopBuyCard(this.run, parseInt(btn.getAttribute('data-shop-card'), 10));
        sound.gold();
        this.saveRun();
        this.render();
      });
    });
    qa('[data-shop-relic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        shopBuyRelic(this.run, parseInt(btn.getAttribute('data-shop-relic'), 10), this.registry);
        sound.gold();
        this.saveRun();
        this.render();
      });
    });
    q('#btn-shop-remove')?.addEventListener('click', () => {
      this.modal = { kind: 'remove', title: '제거할 카드 선택', cards: this.run.deck };
      this.render();
    });
    q('#btn-leave-shop')?.addEventListener('click', () => {
      leaveShop(this.run);
      this.saveRun();
      this.render();
    });

    // Rest
    q('#btn-rest-heal')?.addEventListener('click', () => {
      restHeal(this.run);
      sound.buff();
      this.saveRun();
      this.render();
    });
    q('#btn-rest-smith')?.addEventListener('click', () => {
      const upgradable = this.run.deck.filter((c) => !c.upgraded);
      this.modal = { kind: 'upgrade', title: '강화할 카드 선택', cards: upgradable };
      this.render();
    });

    // Event
    qa('[data-event-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chooseEventOption(this.run, parseInt(btn.getAttribute('data-event-opt'), 10), this.registry);
        sound.buff();
        this.saveRun();
        this.render();
      });
    });
    q('#btn-leave-event')?.addEventListener('click', () => {
      leaveEvent(this.run);
      this.saveRun();
      this.render();
    });

    // End screen
    q('#btn-play-again')?.addEventListener('click', () => {
      this.clearSave();
      this.startNewRun(String(Math.floor(Math.random() * 899999 + 100000)));
    });
    q('#btn-retry-seed')?.addEventListener('click', () => {
      this.startNewRun(this.run.seed);
    });
  }

  bindDemoEvents() {
    const q = (sel) => this.root.querySelector(sel);
    this.root.querySelectorAll('.demo-spd-btn[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.demo.setSpeed(parseFloat(btn.getAttribute('data-speed')));
      });
    });
    q('#btn-demo-pause')?.addEventListener('click', () => this.demo.togglePause());
    q('#btn-demo-restart')?.addEventListener('click', () => {
      this.startNewRun(String(Math.floor(Math.random() * 899999 + 100000)));
    });
  }

  setupGlobalDragHandlers() {
    window.addEventListener('pointermove', (e) => {
      const d = this.dragState;
      if (!d || this.run?.phase !== 'combat') return;

      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (!d.dragging && dist > 10) {
        d.dragging = true;
        d.cardEl.classList.add('is-dragging');
        const dropZone = document.getElementById('drop-zone');
        if (!d.needsTarget && dropZone) dropZone.classList.remove('hidden');
      }
      if (!d.dragging) return;

      if (d.needsTarget) {
        this.drawTargetArrow(d.originX, d.originY - 30, e.clientX, e.clientY);
        const enemyEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.enemy-actor:not(.actor-dead)');
        const nextUid = enemyEl ? enemyEl.getAttribute('data-enemy-uid') : null;
        if (nextUid !== this.hoveredEnemyUid) {
          this.hoveredEnemyUid = nextUid;
          this.updateTargetReticle(nextUid);
        }
      } else {
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        d.cardEl.style.transform = `translate(calc(-50% + var(--fan-x) + ${dx}px), calc(var(--fan-y) + ${dy}px)) scale(1.08)`;
        const dropZone = document.getElementById('drop-zone');
        if (dropZone) {
          dropZone.classList.toggle('drop-zone-hot', e.clientY < window.innerHeight - 255);
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      const d = this.dragState;
      if (!d) return;
      this.dragState = null;
      this.hideTargetArrow();
      const dropZone = document.getElementById('drop-zone');
      if (dropZone) {
        dropZone.classList.add('hidden');
        dropZone.classList.remove('drop-zone-hot');
      }

      if (!d.dragging) {
        // Click behavior
        if (d.needsTarget) {
          const alive = getLivingEnemies(this.run.combat);
          if (alive.length === 1) {
            this.executePlayCard(d.handIndex, alive[0].uid);
          } else {
            this.selectedHandIndex = this.selectedHandIndex === d.handIndex ? null : d.handIndex;
            this.render();
          }
        } else {
          this.executePlayCard(d.handIndex, null);
        }
        return;
      }

      // Drag release behavior
      if (d.needsTarget) {
        const enemyEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.enemy-actor:not(.actor-dead)');
        const targetUid = enemyEl ? enemyEl.getAttribute('data-enemy-uid') : null;
        this.hoveredEnemyUid = null;
        this.updateTargetReticle(null);
        if (targetUid) {
          this.executePlayCard(d.handIndex, targetUid);
        } else {
          this.render();
        }
      } else {
        if (e.clientY < window.innerHeight - 255) {
          this.executePlayCard(d.handIndex, null);
        } else {
          this.render();
        }
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.dragState || this.selectedHandIndex !== null) {
        e.preventDefault();
        this.dragState = null;
        this.selectedHandIndex = null;
        this.hoveredEnemyUid = null;
        this.hideTargetArrow();
        this.render();
      }
    });
  }

  drawTargetArrow(x1, y1, x2, y2) {
    const svg = document.getElementById('target-arrow-svg');
    const path = document.getElementById('target-arrow-path');
    if (!svg || !path) return;
    svg.classList.remove('hidden');
    const cx = (x1 + x2) / 2;
    const cy = Math.min(y1, y2) - Math.max(70, Math.abs(x2 - x1) * 0.25);
    path.setAttribute('d', `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`);
  }

  hideTargetArrow() {
    const svg = document.getElementById('target-arrow-svg');
    if (svg) svg.classList.add('hidden');
  }

  updateTargetReticle(uid) {
    this.root.querySelectorAll('.enemy-actor').forEach((el) => {
      el.classList.toggle('target-highlight', el.getAttribute('data-enemy-uid') === uid);
    });
    // Live-update dragged card damage badge against the hovered enemy (e.g. Vulnerable x1.5)
    if (this.dragState && this.run?.combat) {
      const card = this.run.combat.hand[this.dragState.handIndex];
      const targetEnemy = uid
        ? this.run.combat.enemies.find((e) => e.uid === uid && e.hp > 0) || null
        : null;
      if (card) {
        const info = explainCard(this.run.combat, card, this.registry, targetEnemy);
        const dmgEffs = info ? info.effects.filter((ef) => ef.op === 'damage' && (!ef.when || ef.active)) : [];
        const badges = this.dragState.cardEl.querySelectorAll('.card-val-badge.val-dmg');
        for (let i = 0; i < badges.length && i < dmgEffs.length; i++) {
          const ef = dmgEffs[i];
          badges[i].textContent = ef.times > 1 ? `⚔ ${ef.value}×${ef.times}` : `⚔ ${ef.value}`;
          badges[i].setAttribute('data-explain', ef.formula);
        }
      }
    }
  }

  executePlayCard(handIndex, targetUid) {
    if (this.run.phase !== 'combat' || !this.run.combat) return;
    this.selectedHandIndex = null;
    this.hoveredEnemyUid = null;

    const combatRef = this.run.combat;
    const res = handleCombatAction(
      this.run,
      { type: 'play_card', handIndex, targetUid },
      this.registry
    );
    if (!res.ok) {
      this.render();
      return;
    }

    const vis = combatRef.visualEvents ? combatRef.visualEvents.slice() : [];
    this.saveRun();
    this.render();
    this.playVisualFeedback(vis, 1);

    if (this.run.phase === 'victory') sound.victory();
    else if (this.run.phase === 'defeat') sound.defeat();
  }

  highlightDemoCard(handIndex, targetUid) {
    this.demoHighlightIdx = handIndex;
    const el = this.root.querySelector(`.hand-card[data-hand-index="${handIndex}"]`);
    if (el) el.classList.add('is-demo-highlight');
    if (targetUid) this.updateTargetReticle(targetUid);
  }

  // ======================== HIT JUICE & FEEDBACK ========================

  playVisualFeedback(events, speed = 1) {
    if (!events || events.length === 0) return;
    const fxLayer = document.getElementById('fx-layer');
    const shell = document.getElementById('app-shell');

    let playedHitSound = false;
    let playedBlockSound = false;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'crescendo') {
        sound.beatTick(4);
        this.spawnBannerText(fxLayer, '★ 4박자 절정 ×1.5! ★', 'fx-crescendo');
      } else if (ev.type === 'beat_shift' && speed <= 4) {
        sound.beatTick(ev.to);
      } else if (ev.type === 'damage') {
        const heavy = ev.incoming >= 12;
        if (!playedHitSound) {
          sound.hit(heavy);
          playedHitSound = true;
        }
        const targetEl = document.getElementById(`actor-${ev.targetUid}`);
        if (targetEl) {
          targetEl.classList.remove('fx-shake', 'fx-hit-flash');
          void targetEl.offsetWidth;
          targetEl.classList.add('fx-shake', 'fx-hit-flash');
          const r = targetEl.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height * 0.38;
          this.spawnFloatText(
            fxLayer,
            cx,
            cy,
            ev.hpLoss > 0 ? `-${ev.hpLoss}` : `막힘 (${ev.incoming})`,
            ev.hpLoss > 0 ? (heavy ? 'fx-dmg-heavy' : 'fx-dmg') : 'fx-blocked'
          );
          if (speed <= 4) this.spawnSparks(fxLayer, cx, cy, ev.hpLoss > 0 ? '#ff6b6b' : '#5dd9ff');
        }
        if (heavy && shell && speed <= 2) {
          shell.classList.remove('screen-shake');
          void shell.offsetWidth;
          shell.classList.add('screen-shake');
        }
      } else if (ev.type === 'block') {
        if (!playedBlockSound) {
          sound.block();
          playedBlockSound = true;
        }
        const targetEl = document.getElementById(`actor-${ev.targetUid}`);
        if (targetEl) {
          const r = targetEl.getBoundingClientRect();
          this.spawnFloatText(fxLayer, r.left + r.width / 2, r.top + 28, `+${ev.amount} 🛡`, 'fx-block');
        }
      } else if (ev.type === 'heal') {
        const targetEl = document.getElementById(`actor-${ev.targetUid}`);
        if (targetEl) {
          const r = targetEl.getBoundingClientRect();
          this.spawnFloatText(fxLayer, r.left + r.width / 2, r.top + 22, `+${ev.amount} ♥`, 'fx-heal');
        }
      } else if (ev.type === 'draw' && speed <= 2) {
        sound.cardDraw();
      } else if (ev.type === 'loop_broken') {
        this.spawnBannerText(fxLayer, '⚠ 무한 루프 안전 차단됨', 'fx-loop');
      }
    }
  }

  spawnFloatText(container, x, y, text, cls) {
    if (!container) return;
    const el = document.createElement('div');
    el.className = `fx-float ${cls}`;
    el.textContent = text;
    el.style.left = `${x + (Math.random() * 24 - 12)}px`;
    el.style.top = `${y}px`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  spawnBannerText(container, text, cls) {
    if (!container) return;
    const el = document.createElement('div');
    el.className = `fx-banner ${cls}`;
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  spawnSparks(container, x, y, color) {
    if (!container) return;
    for (let i = 0; i < 8; i++) {
      const sp = document.createElement('div');
      sp.className = 'fx-spark';
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const dist = 26 + Math.random() * 34;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.background = color;
      sp.style.setProperty('--dx', `${Math.cos(a) * dist}px`);
      sp.style.setProperty('--dy', `${Math.sin(a) * dist}px`);
      container.appendChild(sp);
      setTimeout(() => sp.remove(), 460);
    }
  }
}

  exports.ChronoSpireApp = ChronoSpireApp;
},

'engine/verify.js': function(exports, __req) {
// Verification Suite (?verify=1 & CLI tests).
// ZERO hardcoded card, relic, enemy, or power IDs appear in this file.

const { createRng, nextInt, pickOne } = __req('engine/rng.js');
const { createCombat, playCard, endPlayerTurn, canPlayCard, getLivingEnemies, serializeCombat, deserializeCombat } = __req('engine/combat.js');
const { createCascadeContext, enqueueEvent, drainCascade } = __req('engine/cascade.js');
const { executeEffect } = __req('engine/combat.js');

function buildRandomCombat(seed, registry, opts = {}) {
  const rng = createRng(seed);
  const deck = [];
  for (let i = 0; i < registry.starterDeck.length; i++) {
    deck.push({ cardId: registry.starterDeck[i], upgraded: nextInt(rng, 0, 99) < 25 });
  }
  const extraCount = nextInt(rng, 5, 14);
  for (let i = 0; i < extraCount; i++) {
    const c = pickOne(rng, registry.collectibleCards);
    deck.push({ cardId: c.id, upgraded: nextInt(rng, 0, 99) < 25 });
  }

  const relics = registry.starterRelics.slice();
  const relicCount = nextInt(rng, 1, 5);
  const nonStarterRelics = registry.relicList.filter((r) => r.rarity !== 'starter');
  for (let i = 0; i < relicCount; i++) {
    const r = pickOne(rng, nonStarterRelics);
    if (r && !relics.includes(r.id)) relics.push(r.id);
  }

  // Pick from all encounters (normal, elite, boss)
  const allEncounters = [
    ...(registry.encounters.act1Easy || []),
    ...(registry.encounters.act1 || []),
    ...(registry.encounters.act2 || []),
    ...(registry.encounters.elite || []),
    ...(registry.encounters.boss1 || []),
    ...(registry.encounters.boss2 || []),
  ];
  const enc = pickOne(rng, allEncounters);

  return createCombat({
    rng,
    registry,
    playerHp: nextInt(rng, 50, 90),
    playerMaxHp: 90,
    deck,
    relics,
    enemyIds: enc.enemies,
    actScale: nextInt(rng, 0, 1),
    headless: true,
    trackIntentAudit: !!opts.trackIntentAudit,
  });
}

function stepRandomCombatAction(combat, actionRng, registry) {
  const playable = [];
  for (let i = 0; i < combat.hand.length; i++) {
    if (canPlayCard(combat, combat.hand[i], registry)) playable.push(i);
  }
  if (playable.length > 0 && nextInt(actionRng, 0, 99) < 88) {
    const idx = pickOne(actionRng, playable);
    const alive = getLivingEnemies(combat);
    const target = alive.length > 0 ? pickOne(actionRng, alive) : null;
    playCard(combat, idx, target ? target.uid : null, registry);
  } else {
    endPlayerTurn(combat, registry);
  }
}

/**
 * Check 1: Run 1,000 random combats and verify enemy previewed intent damage ALWAYS equals actual incoming damage.
 */
async function runIntentAccuracyCheck(registry, combatCount = 1000, onProgress = null) {
  let totalChecks = 0;
  let totalMismatches = 0;
  let completedCombats = 0;
  const batchSize = 50;

  for (let start = 0; start < combatCount; start += batchSize) {
    const end = Math.min(combatCount, start + batchSize);
    for (let i = start; i < end; i++) {
      const combat = buildRandomCombat(10000 + i, registry, { trackIntentAudit: true });
      const actionRng = createRng(90000 + i);
      let steps = 0;
      while (!combat.result && combat.turn <= 25 && steps < 250) {
        stepRandomCombatAction(combat, actionRng, registry);
        steps++;
      }
      totalChecks += combat.intentAudit.checks;
      totalMismatches += combat.intentAudit.mismatches;
      completedCombats++;
    }
    if (onProgress) {
      onProgress(completedCombats / combatCount);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return {
    name: '적 예고 피해 = 실제 피해 (무작위 전투 1,000판)',
    pass: totalChecks > 0 && totalMismatches === 0,
    measured: `불일치 ${totalMismatches}건 / 공격 판정 ${totalChecks.toLocaleString()}회 (${completedCombats}판)`,
    expected: '불일치 0건',
  };
}

/**
 * Check 2: Save mid-combat (JSON serialize + deserialize) and verify identical outcome & final state vs uninterrupted combat.
 */
async function runSaveResumeCheck(registry, sampleCount = 100, onProgress = null) {
  let matched = 0;
  let diverged = 0;

  for (let i = 0; i < sampleCount; i++) {
    const seed = 50000 + i;
    const baseCombat = buildRandomCombat(seed, registry);
    const actionRngA = createRng(70000 + i);
    const saveAfterSteps = nextInt(createRng(80000 + i), 3, 14);

    let step = 0;
    while (!baseCombat.result && step < saveAfterSteps && baseCombat.turn <= 20) {
      stepRandomCombatAction(baseCombat, actionRngA, registry);
      step++;
    }

    // Snapshot JSON right in the middle of combat!
    const serialized = JSON.stringify(serializeCombat(baseCombat));
    const resumedCombat = deserializeCombat(JSON.parse(serialized));
    const actionRngB = { state: actionRngA.state };

    // Finish both combats with identical action sequences
    let safety = 0;
    while (!baseCombat.result && baseCombat.turn <= 25 && safety < 250) {
      stepRandomCombatAction(baseCombat, actionRngA, registry);
      safety++;
    }
    safety = 0;
    while (!resumedCombat.result && resumedCombat.turn <= 25 && safety < 250) {
      stepRandomCombatAction(resumedCombat, actionRngB, registry);
      safety++;
    }

    const eq = JSON.stringify(baseCombat) === JSON.stringify(resumedCombat);
    if (eq) matched++;
    else diverged++;

    if (onProgress && i % 20 === 0) {
      onProgress((i + 1) / sampleCount);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return {
    name: '전투 중 저장/이어하기 상태 동일성',
    pass: diverged === 0 && matched === sampleCount,
    measured: `${matched}/${sampleCount}판 상태 완전 일치 (불일치 ${diverged}건)`,
    expected: `${sampleCount}/${sampleCount}판 완전 일치`,
  };
}

/**
 * Check 3: Verify infinite loop card/trigger combinations are safely detected and broken.
 * Tests:
 *   (a) Pure non-terminating trigger cycle (block_gained -> direct self damage -> damage_taken -> block)
 *   (b) Data-driven power/trigger cycle discovered dynamically from registry powers
 */
async function runInfiniteLoopCheck(registry) {
  const t0 = performance.now();
  let scenariosPassed = 0;
  const totalScenarios = 2;
  let maxEventsSeen = 0;

  // Scenario A: Pure HP-neutral infinite feedback loop (would hang forever without loop guard)
  {
    const rng = createRng(777);
    const enc = registry.encounters.act1[0];
    const combat = createCombat({
      rng,
      registry,
      playerHp: 80,
      playerMaxHp: 80,
      deck: registry.starterDeck.map((cardId) => ({ cardId, upgraded: false })),
      relics: [],
      enemyIds: enc.enemies,
      headless: false,
    });

    // Attach two mutually recursive triggers:
    // Trigger 1: on block_gained -> deal 2 direct damage to self (absorbed by block -> HP neutral!)
    // Trigger 2: on damage_taken (incoming > 0) -> gain 4 block
    combat.customTriggers.push(
      {
        uid: 'loop_a',
        on: 'block_gained',
        owner: 'player',
        sourceName: '순환 회로 A (방어→자가피해)',
        filter: { ownerIsTarget: true, minAmount: 1 },
        effects: [{ op: 'damage', amount: 2, target: 'self', kind: 'direct' }],
      },
      {
        uid: 'loop_b',
        on: 'damage_taken',
        owner: 'player',
        sourceName: '순환 회로 B (피해→방어)',
        filter: { ownerIsTarget: true, incomingPositive: true },
        effects: [{ op: 'block', amount: 4, target: 'self' }],
      }
    );

    const ctx = createCascadeContext();
    executeEffect(combat, registry, ctx, { op: 'block', amount: 5, target: 'self' }, {
      actor: combat.player,
      sourceName: '무한 루프 검증',
    });
    drainCascade(combat, registry, ctx, executeEffect);
    maxEventsSeen = Math.max(maxEventsSeen, ctx.processedCount);

    if (ctx.loopDetected && combat.loopReports.length >= 1 && combat.player.hp > 0 && !combat.result) {
      scenariosPassed++;
    }
  }

  // Scenario B: Real in-game reactive powers (discovered dynamically by trigger metadata, zero hardcoded IDs!)
  {
    const rng = createRng(888);
    const enc = registry.encounters.boss1[0];
    const combat = createCombat({
      rng,
      registry,
      playerHp: 80,
      playerMaxHp: 80,
      deck: registry.starterDeck.map((cardId) => ({ cardId, upgraded: false })),
      relics: [],
      enemyIds: enc.enemies,
      headless: false,
    });

    // Dynamically locate data-defined powers that listen to damage_taken -> block and block_gained -> damage
    const powerIds = Object.keys(registry.powers);
    const dmgToBlockPower = powerIds.find((id) =>
      (registry.powers[id].triggers || []).some(
        (t) => t.on === 'damage_taken' && (t.effects || []).some((e) => e.op === 'block')
      )
    );
    const blockToDmgPower = powerIds.find((id) =>
      (registry.powers[id].triggers || []).some(
        (t) => t.on === 'block_gained' && (t.effects || []).some((e) => e.op === 'damage')
      )
    );

    if (dmgToBlockPower && blockToDmgPower) {
      combat.player.statuses[dmgToBlockPower] = 4;
      combat.player.statusOrder.push(dmgToBlockPower);
      combat.player.statuses[blockToDmgPower] = 2;
      combat.player.statusOrder.push(blockToDmgPower);
      // Give front enemy a reflective trigger on any damage_taken (even direct) to close the 3-node loop:
      // Player damage_taken -> Reactive Block -> Shockwave Damage -> Enemy Reflect -> Player damage_taken!
      combat.customTriggers.push({
        uid: 'enemy_reflect',
        on: 'damage_taken',
        owner: 'player',
        sourceName: '적 가시 반사',
        filter: { targetIsEnemy: true, incomingPositive: true },
        effects: [{ op: 'damage', amount: 2, target: 'player', kind: 'direct' }],
      });

      const ctx = createCascadeContext();
      executeEffect(combat, registry, ctx, { op: 'damage', amount: 2, target: 'self', kind: 'direct' }, {
        actor: combat.player,
        sourceName: '실전 카드 연쇄 검증',
      });
      drainCascade(combat, registry, ctx, executeEffect);
      maxEventsSeen = Math.max(maxEventsSeen, ctx.processedCount);

      if (ctx.loopDetected && combat.loopReports.length >= 1 && combat.player.hp > 0) {
        scenariosPassed++;
      }
    }
  }

  const elapsedMs = Math.max(0.1, performance.now() - t0).toFixed(1);

  return {
    name: '무한 루프 조합 안전 감지 및 차단',
    pass: scenariosPassed === totalScenarios,
    measured: `${scenariosPassed}/${totalScenarios} 시나리오 안전 차단 (최대 ${maxEventsSeen} 이벤트, ${elapsedMs}ms)`,
    expected: `${totalScenarios}/${totalScenarios} 시나리오 무한 루프 차단 및 정상 상태 유지`,
  };
}

/**
 * Check 4: Content catalog completeness & seed determinism check.
 */
function runCatalogAndSeedCheck(registry) {
  const cardCount = registry.cardList.length;
  const relicCount = registry.relicList.length;
  const normals = registry.enemyList.filter((e) => e.tier === 'normal').length;
  const elites = registry.enemyList.filter((e) => e.tier === 'elite').length;
  const bosses = registry.enemyList.filter((e) => e.tier === 'boss').length;

  // Verify two runs with identical seed produce identical initial combat snapshots
  const c1 = buildRandomCombat(4242, registry);
  const c2 = buildRandomCombat(4242, registry);
  const seedIdentical = JSON.stringify(c1) === JSON.stringify(c2);

  const pass =
    cardCount === 60 &&
    relicCount === 25 &&
    normals === 12 &&
    elites === 3 &&
    bosses === 2 &&
    seedIdentical;

  return {
    name: '콘텐츠 규모 및 동일 시드 재현성',
    pass,
    measured: `카드 ${cardCount}장, 유물 ${relicCount}개, 적 ${normals}/${elites}/${bosses}, 시드 일치=${seedIdentical}`,
    expected: '카드 60장, 유물 25개, 일반12/엘리트3/보스2, 시드 일치=true',
  };
}

async function runAllVerifications(registry, onProgress = null) {
  const checks = [];

  if (onProgress) onProgress('적 예고 피해 1,000판 검증 중...', 0.05);
  checks.push(
    await runIntentAccuracyCheck(registry, 1000, (p) => {
      if (onProgress) onProgress(`적 예고 피해 검증 중... (${Math.round(p * 1000)}/1000판)`, 0.05 + p * 0.65);
    })
  );

  if (onProgress) onProgress('전투 중 저장/이어하기 검증 중...', 0.72);
  checks.push(
    await runSaveResumeCheck(registry, 100, (p) => {
      if (onProgress) onProgress(`저장/이어하기 검증 중... (${Math.round(p * 100)}/100판)`, 0.72 + p * 0.2);
    })
  );

  if (onProgress) onProgress('무한 루프 차단 검증 중...', 0.94);
  checks.push(await runInfiniteLoopCheck(registry));

  checks.push(runCatalogAndSeedCheck(registry));

  if (onProgress) onProgress('검증 완료!', 1);

  return {
    done: true,
    checks,
  };
}

  exports.runIntentAccuracyCheck = runIntentAccuracyCheck;
  exports.runSaveResumeCheck = runSaveResumeCheck;
  exports.runInfiniteLoopCheck = runInfiniteLoopCheck;
  exports.runAllVerifications = runAllVerifications;
  exports.runCatalogAndSeedCheck = runCatalogAndSeedCheck;
},

'ui/verifyView.js': function(exports, __req) {
// ?verify=1 Verification Runner UI & window.__verify publisher.

const { runAllVerifications } = __req('engine/verify.js');
const { escapeHtml } = __req('ui/tooltip.js');

async function mountVerifyMode(rootEl, registry) {
  window.__verify = { done: false, checks: [] };

  rootEl.innerHTML = `
    <div class="verify-shell">
      <header class="verify-header">
        <div>
          <h1>CHRONO SPIRE · 엔진 자동 검증 모드 (?verify=1)</h1>
          <p class="verify-sub">무작위 전투 1,000판 적 예고 피해 일치, 전투 중 저장/이어하기 동일성, 무한 루프 안전 차단을 실시간 검증합니다.</p>
        </div>
        <div class="verify-actions">
          <a class="btn btn-secondary" href="./index.html">일반 게임으로</a>
          <a class="btn btn-secondary" href="./index.html?demo=1">데모 봇 (?demo=1)</a>
        </div>
      </header>

      <div class="verify-progress-wrap">
        <div class="verify-progress-label" id="verify-status">검증 초기화 중...</div>
        <div class="verify-bar-track"><div class="verify-bar-fill" id="verify-bar" style="width: 0%"></div></div>
      </div>

      <div id="verify-table-wrap" class="verify-table-wrap"></div>
      <pre id="verify-json" class="verify-json"></pre>
    </div>
  `;

  const statusEl = document.getElementById('verify-status');
  const barEl = document.getElementById('verify-bar');
  const wrapEl = document.getElementById('verify-table-wrap');
  const jsonEl = document.getElementById('verify-json');

  const result = await runAllVerifications(registry, (msg, ratio) => {
    if (statusEl) statusEl.textContent = msg;
    if (barEl) barEl.style.width = `${Math.round(ratio * 100)}%`;
  });

  window.__verify = {
    done: true,
    checks: result.checks.map((c) => ({
      name: c.name,
      pass: !!c.pass,
      measured: c.measured,
      expected: c.expected,
    })),
  };

  const allPass = window.__verify.checks.every((c) => c.pass);
  if (statusEl) {
    statusEl.innerHTML = allPass
      ? '<span class="badge-pass">ALL CHECKS PASSED</span> 모든 자동 검증 항목을 통과했습니다.'
      : '<span class="badge-fail">SOME CHECKS FAILED</span> 일부 검증 항목이 실패했습니다.';
  }

  wrapEl.innerHTML = `
    <table class="verify-table">
      <thead>
        <tr>
          <th>검사 항목</th>
          <th>판정</th>
          <th>측정값 (measured)</th>
          <th>기대값 (expected)</th>
        </tr>
      </thead>
      <tbody>
        ${window.__verify.checks
          .map(
            (c) => `
          <tr class="${c.pass ? 'row-pass' : 'row-fail'}">
            <td>${escapeHtml(c.name)}</td>
            <td><span class="${c.pass ? 'badge-pass' : 'badge-fail'}">${c.pass ? 'PASS' : 'FAIL'}</span></td>
            <td><code>${escapeHtml(c.measured)}</code></td>
            <td><code>${escapeHtml(c.expected)}</code></td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  jsonEl.textContent = `window.__verify = ${JSON.stringify(window.__verify, null, 2)}`;
}

  exports.mountVerifyMode = mountVerifyMode;
},

'main.js': function(exports, __req) {
// Browser Entry Point: routes Normal Play, ?demo=1, and ?verify=1 cleanly.

const { createRegistry } = __req('data/registry.js');
const { ChronoSpireApp } = __req('ui/app.js');
const { mountVerifyMode } = __req('ui/verifyView.js');

function boot() {
  const root = document.getElementById('app');
  if (!root) return;
  const registry = createRegistry();
  const params = new URLSearchParams(window.location.search);

  if (params.get('verify') === '1') {
    mountVerifyMode(root, registry);
    return;
  }

  const isDemo = params.get('demo') === '1';
  const seed = params.get('seed') || null;
  window.__app = new ChronoSpireApp(root, registry, { isDemo, seed });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}


}
  };
  const __cache = Object.create(null);
  function __req(id) {
    if (__cache[id]) return __cache[id];
    const exports = {};
    __cache[id] = exports;
    if (!__factories[id]) throw new Error('Missing bundled module: ' + id);
    __factories[id](exports, __req);
    return exports;
  }
  __req('main.js');
})();
