// Pure data definitions for all 17 Enemies (12 Normal + 3 Elite + 2 Boss) & Encounter tables.

export const ENEMIES = [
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

export const ENCOUNTERS = {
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
