// 8 branching narrative events. Purely data-driven choices & outcomes.

export const EVENT_DEFS = [
  {
    id: 'broken_musicbox',
    title: '깨진 오르골',
    text: '먼지 쌓인 선반 위에서 태엽이 풀린 오르골이 희미하게 윙윙거립니다. 누군가 고쳐 주길 기다리는 듯합니다.',
    choices: [
      {
        label: '수리한다 (-25 골드, 무작위 유물)',
        requiresGold: 25,
        effects: [{ op: 'gold', amount: -25 }, { op: 'gainRandomRelic' }],
        outcome: '태엽이 맞물리며 맑은 선율이 흘러나옵니다. 유물을 손에 넣었습니다.',
      },
      {
        label: '억지로 뜯어낸다 (-8 체력, 희귀 카드 1장)',
        effects: [{ op: 'loseHp', amount: 8 }, { op: 'gainRandomCard', rarity: 'rare' }],
        outcome: '날카로운 파편에 베였지만 빛나는 악보 조각을 얻었습니다.',
      },
      {
        label: '부품만 챙긴다 (+28 골드)',
        effects: [{ op: 'gold', amount: 28 }],
        outcome: '황동 톱니를 몇 개 챙겨 발걸음을 옮깁니다.',
      },
    ],
  },
  {
    id: 'silent_belfry',
    title: '침묵의 종루',
    text: '천장이 트인 작은 종루입니다. 공기가 정적에 잠겨 마음을 가라앉혀 줍니다.',
    choices: [
      {
        label: '숨을 고른다 (체력 +18 회복)',
        effects: [{ op: 'heal', amount: 18 }],
        outcome: '고요한 정적 속에서 상처가 아물었습니다.',
      },
      {
        label: '종을 울린다 (-10 체력, 카드 2장 강화)',
        effects: [{ op: 'loseHp', amount: 10 }, { op: 'upgradeRandomCards', count: 2 }],
        outcome: '울림이 뼛속까지 스며들며 덱의 선율이 날카로워졌습니다.',
      },
      {
        label: '잡음을 비운다 (덱에서 카드 1장 제거)',
        effects: [{ op: 'removeStarterOrWorst' }],
        outcome: '불필요한 악보 한 장을 바람에 흘려보냈습니다.',
      },
    ],
  },
  {
    id: 'wandering_tuner',
    title: '떠돌이 조율사',
    text: '낡은 망토를 두른 노인이 소리굽쇠를 돌리며 거래를 제안합니다.',
    choices: [
      {
        label: '피로 대가를 치른다 (-12 체력, +65 골드)',
        effects: [{ op: 'loseHp', amount: 12 }, { op: 'gold', amount: 65 }],
        outcome: '노인이 기묘한 금화 주머니를 건네고 사라집니다.',
      },
      {
        label: '조율을 맡긴다 (카드 1장 강화)',
        effects: [{ op: 'upgradeRandomCards', count: 1 }],
        outcome: '한 장의 카드가 훨씬 매끄럽게 다듬어졌습니다.',
      },
      {
        label: '악보를 구매한다 (-35 골드, 고급 카드 + 체력 10 회복)',
        requiresGold: 35,
        effects: [{ op: 'gold', amount: -35 }, { op: 'gainRandomCard', rarity: 'uncommon' }, { op: 'heal', amount: 10 }],
        outcome: '따뜻한 차와 쓸 만한 악보를 건네받았습니다.',
      },
    ],
  },
  {
    id: 'resonant_spring',
    title: '공명 샘물',
    text: '천장의 종유석에서 떨어지는 물방울이 완벽한 5도 화음을 만들며 수면에 파문을 그립니다.',
    choices: [
      {
        label: '깊이 마신다 (최대 체력의 30% 회복)',
        effects: [{ op: 'healPercent', percent: 0.3 }],
        outcome: '시원한 공명이 온몸에 퍼집니다.',
      },
      {
        label: '물병에 담는다 (최대 체력 +6)',
        effects: [{ op: 'addMaxHp', amount: 6 }],
        outcome: '활력이 오래도록 몸 안에 머뭅니다.',
      },
      {
        label: '동전을 던진다 (-30 골드, 무작위 유물)',
        requiresGold: 30,
        effects: [{ op: 'gold', amount: -30 }, { op: 'gainRandomRelic' }],
        outcome: '물속에서 반짝이는 유물이 떠올랐습니다.',
      },
    ],
  },
  {
    id: 'cracked_mirror',
    title: '균열된 거울',
    text: '황동 틀의 거울에 당신의 진자가 반대 방향으로 비치고 있습니다.',
    choices: [
      {
        label: '거울을 깨뜨린다 (-9 체력, 희귀 카드 1장)',
        effects: [{ op: 'loseHp', amount: 9 }, { op: 'gainRandomCard', rarity: 'rare' }],
        outcome: '유리 너머에서 숨겨진 악보를 꺼냈습니다.',
      },
      {
        label: '비친 그림을 지운다 (-5 체력, 카드 1장 제거)',
        effects: [{ op: 'loseHp', amount: 5 }, { op: 'removeStarterOrWorst' }],
        outcome: '묵은 선율 하나가 거울 속으로 빨려 들어갔습니다.',
      },
      {
        label: '등을 돌린다 (+22 골드)',
        effects: [{ op: 'gold', amount: 22 }],
        outcome: '떨어진 금화를 줍고 조용히 떠납니다.',
      },
    ],
  },
  {
    id: 'brass_chest',
    title: '황동 상자의 유혹',
    text: '자물쇠가 굳게 닫힌 작은 황동 상자입니다. 안에서 미세한 진동이 느껴집니다.',
    choices: [
      {
        label: '조심히 연다 (+45 골드)',
        effects: [{ op: 'gold', amount: 45 }],
        outcome: '겉칸에 들어 있던 금화를 안전하게 챙겼습니다.',
      },
      {
        label: '억지로 비튼다 (50%: 유물 / 50%: -12 체력, +55 골드)',
        effects: [{ op: 'gamble', chance: 0.5, win: [{ op: 'gainRandomRelic' }], lose: [{ op: 'loseHp', amount: 12 }, { op: 'gold', amount: 55 }] }],
        outcome: '상자가 굉음과 함께 열렸습니다.',
      },
      {
        label: '지나친다 (체력 +8 회복)',
        effects: [{ op: 'heal', amount: 8 }],
        outcome: '잠시 숨을 고르고 지나칩니다.',
      },
    ],
  },
  {
    id: 'ancient_score',
    title: '고대 악보',
    text: '촛불 아래 낡은 양피지 악보가 펼쳐져 있습니다. 음표 사이로 황금 가루가 감돕니다.',
    choices: [
      {
        label: '베껴 적는다 (고급/희귀 카드 1장)',
        effects: [{ op: 'gainRandomCard', rarity: 'uncommonOrRare' }],
        outcome: '희미한 선율을 당신의 덱에 옮겨 적었습니다.',
      },
      {
        label: '태워 온기를 쐰다 (체력 +18 회복)',
        effects: [{ op: 'heal', amount: 18 }],
        outcome: '타오르는 악보의 온기가 피로를 녹여줍니다.',
      },
      {
        label: '여백을 찢는다 (-5 체력, 카드 1장 제거)',
        effects: [{ op: 'loseHp', amount: 5 }, { op: 'removeStarterOrWorst' }],
        outcome: '군더더기를 덜어내어 덱이 한결 가벼워졌습니다.',
      },
    ],
  },
  {
    id: 'clockwork_gear',
    title: '시계탑의 톱니',
    text: '거대한 톱니바퀴 하나가 바닥에 떨어져 아직 천천히 회전하고 있습니다.',
    choices: [
      {
        label: '고철로 챙긴다 (+50 골드)',
        effects: [{ op: 'gold', amount: 50 }],
        outcome: '상인들이 탐낼 만한 묵직한 황동 톱니입니다.',
      },
      {
        label: '기체에 연결한다 (-6 체력, 최대 체력 +7)',
        effects: [{ op: 'loseHp', amount: 6 }, { op: 'addMaxHp', amount: 7 }],
        outcome: '진자의 프레임이 한층 견고해졌습니다.',
      },
      {
        label: '칼날을 갈아낸다 (카드 1장 강화)',
        effects: [{ op: 'upgradeRandomCards', count: 1 }],
        outcome: '회전하는 톱니로 카드 한 장의 끝을 날카롭게 갈았습니다.',
      },
    ],
  },
];

export const EVENT_MAP = Object.fromEntries(EVENT_DEFS.map((e) => [e.id, e]));
