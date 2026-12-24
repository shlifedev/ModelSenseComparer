// Pure data definitions for all 10 Spire Events.

export const EVENTS = [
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
