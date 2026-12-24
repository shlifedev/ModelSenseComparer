(function (global) {
  'use strict';

  const KILN = (global.KILN = global.KILN || {});

  const STASH_TABS = [
    { id: 0, name: '무구고', desc: '검·창·방패', seal: '武', accent: '#a32f22' },
    { id: 1, name: '갑주고', desc: '방어구·세트', seal: '甲', accent: '#155c4f' },
    { id: 2, name: '옥패고', desc: '반지·목걸이·보석', seal: '玉', accent: '#224a82' },
    { id: 3, name: '잔재고', desc: '예비 표본·재료', seal: '灰', accent: '#8f5508' },
  ];

  const ITEM_SETS = {
    celadon_warden: {
      id: 'celadon_warden',
      name: '청자 파수병',
      seal: '青',
      lore: '잿빛 가마의 입구를 지키던 도공 수호대의 제식 유물.',
      pieces: ['cw_helm', 'cw_chest', 'cw_offhand', 'cw_gloves'],
      bonuses: [
        { count: 2, label: '방어도 +140 · 화염 저항 +14%', stats: { armor: 140, fireRes: 14 } },
        { count: 3, label: '막기 확률 +8% · 생명력 +220 · 냉기 저항 +12%', stats: { blockChance: 8, hp: 220, coldRes: 12 } },
        { count: 4, label: '원소 피해 +16% · 치명타 확률 +6%', stats: { elemDmg: 16, critChance: 6 } },
      ],
    },
    kiln_smith: {
      id: 'kiln_smith',
      name: '화염 가마장인',
      seal: '窯',
      lore: '천삼백 도의 불길을 다루던 장인이 두드리던 담금질 도구.',
      pieces: ['ks_shoulders', 'ks_belt', 'ks_mainhand', 'ks_boots'],
      bonuses: [
        { count: 2, label: '공격 속도 +10% · 근력 +35', stats: { attackSpeed: 10, str: 35 } },
        { count: 3, label: '추가 무기 피해 +18 · 치명타 피해 +35%', stats: { flatDmg: 18, critDmg: 35 } },
        { count: 4, label: '화염 저항 +20% · 원소 피해 +22%', stats: { fireRes: 20, elemDmg: 22 } },
      ],
    },
    ink_scholar: {
      id: 'ink_scholar',
      name: '먹빛 기록관',
      seal: '墨',
      lore: '유실된 유약 비법을 두루마리에 옮기던 산중 서기의 의복.',
      pieces: ['is_amulet', 'is_legs', 'is_ring', 'is_staff'],
      bonuses: [
        { count: 2, label: '조율 +45 · 재사용 단축 +8%', stats: { int: 45, cooldown: 8 } },
        { count: 3, label: '번개 저항 +18% · 치명타 확률 +9%', stats: { lightRes: 18, critChance: 9 } },
        { count: 4, label: '원소 피해 +28% · 생명력 +180', stats: { elemDmg: 28, hp: 180 } },
      ],
    },
    iron_bone: {
      id: 'iron_bone',
      name: '무쇠 뼈대',
      seal: '鐵',
      lore: '가마가 무너지던 날 산채를 버틴 보초병의 중장 갑주.',
      pieces: ['ib_helm', 'ib_chest', 'ib_boots', 'ib_gloves'],
      bonuses: [
        { count: 2, label: '생명력 +240 · 잿독 저항 +16%', stats: { hp: 240, ashRes: 16 } },
        { count: 3, label: '방어도 +220 · 기백 +45', stats: { armor: 220, vit: 45 } },
        { count: 4, label: '화염·냉기·번개 저항 +12%', stats: { fireRes: 12, coldRes: 12, lightRes: 12 } },
      ],
    },
  };

  const GEM_TYPES = [
    {
      id: 'gem_cinnabar',
      name: '주사옥',
      krName: '주사 화염옥',
      cut: 'round',
      color: '#b83c2c',
      accent: '#f08a72',
      label: '화염',
      effects: {
        weapon: { flatDmg: 10 },
        armor: { fireRes: 14 },
        jewelry: { fireRes: 12, elemDmg: 4 },
      },
      tierBonus: [1, 1.45, 2.0],
    },
    {
      id: 'gem_celadon',
      name: '청자옥',
      krName: '청자 비취',
      cut: 'emerald',
      color: '#1e7566',
      accent: '#7cd0be',
      label: '생명',
      effects: {
        weapon: { lifeOnHit: 22 },
        armor: { hp: 85 },
        jewelry: { coldRes: 14, hp: 35 },
      },
      tierBonus: [1, 1.45, 2.0],
    },
    {
      id: 'gem_indigo',
      name: '쪽빛수정',
      krName: '쪽빛 냉정석',
      cut: 'marquise',
      color: '#2a528c',
      accent: '#8cb3ec',
      label: '냉기',
      effects: {
        weapon: { critChance: 4 },
        armor: { coldRes: 14 },
        jewelry: { int: 18, cooldown: 3 },
      },
      tierBonus: [1, 1.45, 2.0],
    },
    {
      id: 'gem_ochre',
      name: '황토호박',
      krName: '황토 호박석',
      cut: 'triangle',
      color: '#b07216',
      accent: '#f0c36d',
      label: '번개',
      effects: {
        weapon: { attackSpeed: 6 },
        armor: { lightRes: 14 },
        jewelry: { lightRes: 12, attackSpeed: 3 },
      },
      tierBonus: [1, 1.45, 2.0],
    },
    {
      id: 'gem_plum',
      name: '오배자석',
      krName: '자줏빛 회석',
      cut: 'cabochon',
      color: '#733862',
      accent: '#cf8db9',
      label: '잿독',
      effects: {
        weapon: { critDmg: 16 },
        armor: { ashRes: 16 },
        jewelry: { ashRes: 14, dex: 16 },
      },
      tierBonus: [1, 1.45, 2.0],
    },
    {
      id: 'gem_bone',
      name: '백자진주',
      krName: '백자 분청옥',
      cut: 'prism',
      color: '#7c7568',
      accent: '#dfd8c8',
      label: '방호',
      effects: {
        weapon: { flatDmg: 6, critChance: 2 },
        armor: { armor: 65 },
        jewelry: { fireRes: 6, coldRes: 6, lightRes: 6 },
      },
      tierBonus: [1, 1.45, 2.0],
    },
  ];

  const GEM_TIERS = ['파편', '연마', '완전'];

  const ITEM_BASES = [
    // 1H Weapons
    { id: 'dagger_bone', name: '뼈칼', icon: 'dagger', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 1, h: 2, dmg: [18, 32], aps: 1.55, tags: ['단검', '한손', '무기'] },
    { id: 'sword_kiln', name: '연철 직도', icon: 'sword', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 1, h: 3, dmg: [28, 52], aps: 1.32, tags: ['검', '한손', '무기'] },
    { id: 'sword_curved', name: '반월 환도', icon: 'saber', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 1, h: 3, dmg: [25, 48], aps: 1.4, tags: ['검', '환도', '한손', '무기'] },
    { id: 'axe_hand', name: '장작 도끼', icon: 'axe', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 2, h: 2, dmg: [34, 56], aps: 1.18, tags: ['도끼', '한손', '무기'] },
    { id: 'mace_pestle', name: '무쇠 절구공이', icon: 'mace', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 1, h: 3, dmg: [32, 54], aps: 1.15, tags: ['둔기', '한손', '무기'] },
    { id: 'wand_celadon', name: '유약 산가지', icon: 'wand', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 1, h: 2, dmg: [22, 44], aps: 1.45, tags: ['마법봉', '지팡이', '한손', '무기'] },
    { id: 'spear_short', name: '짧은 대창', icon: 'spear', category: 'weapon', slotType: 'weapon1h', hands: 1, w: 1, h: 3, dmg: [29, 55], aps: 1.24, tags: ['창', '한손', '무기'] },

    // 2H Weapons (2x3 and 2x4)
    { id: 'greatsword', name: '대장간 대검', icon: 'greatsword', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 2, h: 4, dmg: [72, 118], aps: 1.05, tags: ['대검', '검', '양손', '무기'] },
    { id: 'greataxe', name: '가마깨기 대형도끼', icon: 'greataxe', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 2, h: 4, dmg: [80, 126], aps: 0.96, tags: ['도끼', '양손', '무기'] },
    { id: 'halberd', name: '청동 미늘창', icon: 'halberd', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 2, h: 4, dmg: [68, 122], aps: 1.02, tags: ['미늘창', '창', '양손', '무기'] },
    { id: 'warhammer', name: '분쇄 공이망치', icon: 'warhammer', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 2, h: 3, dmg: [84, 116], aps: 0.92, tags: ['망치', '둔기', '양손', '무기'] },
    { id: 'staff_kiln', name: '재빛 긴 지팡이', icon: 'staff', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 1, h: 4, dmg: [58, 96], aps: 1.18, tags: ['지팡이', '양손', '무기'] },
    { id: 'bow_horn', name: '각궁 장궁', icon: 'bow', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 2, h: 3, dmg: [56, 98], aps: 1.28, tags: ['활', '양손', '무기'] },
    { id: 'crossbow', name: '노기 쇠뇌', icon: 'crossbow', category: 'weapon', slotType: 'weapon2h', hands: 2, w: 2, h: 3, dmg: [66, 108], aps: 1.08, tags: ['쇠뇌', '양손', '무기'] },

    // Offhands (shields & catalysts)
    { id: 'shield_round', name: '둥근 청동방패', icon: 'shield_round', category: 'offhand', slotType: 'offhand', w: 2, h: 2, armor: [110, 155], block: [18, 24], tags: ['방패', '보조', '보조무기', '방어구'] },
    { id: 'shield_kite', name: '도자기 방패', icon: 'shield_kite', category: 'offhand', slotType: 'offhand', w: 2, h: 3, armor: [155, 225], block: [22, 30], tags: ['방패', '보조', '보조무기', '방어구'] },
    { id: 'shield_tower', name: '담장 큰방패', icon: 'shield_tower', category: 'offhand', slotType: 'offhand', w: 2, h: 3, armor: [185, 260], block: [26, 34], tags: ['방패', '보조', '보조무기', '방어구'] },
    { id: 'lantern', name: '잉걸불 등불', icon: 'lantern', category: 'offhand', slotType: 'offhand', w: 1, h: 2, armor: [45, 75], block: [0, 0], tags: ['등불', '촉매', '보조', '보조무기'] },
    { id: 'incense', name: '백자 향로', icon: 'catalyst', category: 'offhand', slotType: 'offhand', w: 2, h: 2, armor: [58, 88], block: [0, 0], tags: ['향로', '촉매', '보조', '보조무기'] },

    // Armor
    { id: 'helm_kettle', name: '삿갓 철투구', icon: 'helm_kettle', category: 'armor', slotType: 'helm', w: 2, h: 2, armor: [95, 145], tags: ['투구', '방어구'] },
    { id: 'helm_crown', name: '청자 관모', icon: 'helm_crown', category: 'armor', slotType: 'helm', w: 2, h: 2, armor: [75, 118], tags: ['투구', '관모', '방어구'] },
    { id: 'helm_hood', name: '재막이 두건', icon: 'helm_hood', category: 'armor', slotType: 'helm', w: 2, h: 2, armor: [65, 105], tags: ['투구', '두건', '방어구'] },
    { id: 'shoulders_plate', name: '기왓장 견갑', icon: 'shoulders', category: 'armor', slotType: 'shoulders', w: 2, h: 2, armor: [82, 128], tags: ['어깨', '견갑', '방어구'] },
    { id: 'chest_brig', name: '비늘 도포갑', icon: 'chest_brig', category: 'armor', slotType: 'chest', w: 2, h: 3, armor: [195, 290], tags: ['갑옷', '방어구'] },
    { id: 'chest_cuirass', name: '백자 흉갑', icon: 'chest_cuirass', category: 'armor', slotType: 'chest', w: 2, h: 3, armor: [230, 325], tags: ['갑옷', '흉갑', '방어구'] },
    { id: 'chest_coat', name: '먹물 장삼', icon: 'chest_coat', category: 'armor', slotType: 'chest', w: 2, h: 3, armor: [145, 210], tags: ['갑옷', '장삼', '방어구'] },
    { id: 'gloves_heavy', name: '가마꾼 장갑', icon: 'gloves', category: 'armor', slotType: 'gloves', w: 2, h: 2, armor: [65, 105], tags: ['장갑', '방어구'] },
    { id: 'belt_sash', name: '매듭 허리띠', icon: 'belt', category: 'armor', slotType: 'belt', w: 2, h: 1, armor: [45, 82], tags: ['허리띠', '방어구'] },
    { id: 'legs_greaves', name: '도자 각반바지', icon: 'legs', category: 'armor', slotType: 'legs', w: 2, h: 3, armor: [130, 195], tags: ['바지', '방어구'] },
    { id: 'legs_wrap', name: '무명 행전', icon: 'legs_light', category: 'armor', slotType: 'legs', w: 2, h: 2, armor: [95, 145], tags: ['바지', '방어구'] },
    { id: 'boots_iron', name: '징박이 장화', icon: 'boots', category: 'armor', slotType: 'boots', w: 2, h: 2, armor: [72, 118], tags: ['장화', '신발', '방어구'] },

    // Jewelry (1x1)
    { id: 'ring_signet', name: '인장 반지', icon: 'ring_signet', category: 'jewelry', slotType: 'ring', w: 1, h: 1, tags: ['반지', '장신구'] },
    { id: 'ring_jade', name: '옥가락지', icon: 'ring_jade', category: 'jewelry', slotType: 'ring', w: 1, h: 1, tags: ['반지', '가락지', '장신구'] },
    { id: 'ring_band', name: '연철 띠반지', icon: 'ring_band', category: 'jewelry', slotType: 'ring', w: 1, h: 1, tags: ['반지', '장신구'] },
    { id: 'amulet_seal', name: '낙관 목걸이', icon: 'amulet_seal', category: 'jewelry', slotType: 'amulet', w: 1, h: 1, tags: ['목걸이', '장신구'] },
    { id: 'amulet_bead', name: '구운구슬 목걸이', icon: 'amulet_bead', category: 'jewelry', slotType: 'amulet', w: 1, h: 1, tags: ['목걸이', '장신구'] },
  ];

  const PREFIXES = [
    { name: '그을린', stat: 'fireRes', range: [12, 26] },
    { name: '가마불의', stat: 'flatDmg', range: [6, 18], slots: ['weapon', 'jewelry'] },
    { name: '서리맞은', stat: 'coldRes', range: [12, 25] },
    { name: '청자의', stat: 'armor', range: [32, 95], slots: ['armor', 'offhand'] },
    { name: '벼락맞은', stat: 'lightRes', range: [12, 25] },
    { name: '재묻은', stat: 'ashRes', range: [12, 26] },
    { name: '날랜', stat: 'attackSpeed', range: [5, 13], slots: ['weapon', 'gloves', 'jewelry'] },
    { name: '날카로운', stat: 'critChance', range: [4, 10], slots: ['weapon', 'helm', 'gloves', 'jewelry'] },
    { name: '단단한', stat: 'hp', range: [45, 145] },
    { name: '담금질한', stat: 'str', range: [14, 38] },
    { name: '매끄러운', stat: 'dex', range: [14, 38] },
    { name: '깊은유약', stat: 'int', range: [14, 38] },
    { name: '거친', stat: 'vit', range: [14, 38] },
    { name: '가벼운', stat: 'moveSpeed', range: [6, 16], slots: ['boots', 'legs', 'belt'] },
    { name: '성난', stat: 'elemDmg', range: [6, 16], slots: ['weapon', 'offhand', 'jewelry'] },
  ];

  const SUFFIXES = [
    { name: '불씨', stat: 'fireRes', range: [8, 22] },
    { name: '빗물', stat: 'coldRes', range: [8, 22] },
    { name: '천둥', stat: 'lightRes', range: [8, 22] },
    { name: '독연', stat: 'ashRes', range: [8, 22] },
    { name: '활력', stat: 'hp', range: [40, 130] },
    { name: '파쇄', stat: 'critDmg', range: [12, 34] },
    { name: '매듭', stat: 'cooldown', range: [4, 10] },
    { name: '수양', stat: 'lifeOnHit', range: [14, 42] },
    { name: '버팀', stat: 'armor', range: [28, 82] },
    { name: '가속', stat: 'attackSpeed', range: [4, 10] },
    { name: '정밀', stat: 'critChance', range: [3, 8] },
    { name: '집념', stat: 'str', range: [10, 28] },
    { name: '손놀림', stat: 'dex', range: [10, 28] },
    { name: '안목', stat: 'int', range: [10, 28] },
    { name: '끈기', stat: 'vit', range: [10, 28] },
  ];

  const RELIC_NAMES = [
    '재가 된 백자의 서약',
    '천삼백도 가마의 심장',
    '마지막 도공의 꺾인 정',
    '분청 균열의 울림',
    '산중 망대의 불침번',
    '유약항아리 수호인의 증표',
    '꺼지지 않는 송진 등잔',
    '부서진 굴뚝의 파수꾼',
    '붉은 인주의 계시',
    '고령토 비탈의 잔영',
    '소성 실패작의 복수',
    '푸른 도료의 노래',
    '잿빛 비탈의 쐐기',
    '쇠불리 모루의 파편',
    '달항아리 파편의 가호',
    '매듭 장인의 유품',
    '도자병정 대장의 인장',
    '연기 먹는 짐승의 이빨',
  ];

  const FLAVOR_LINES = [
    '두드리면 오래전 가마의 맑은 종소리가 아직 울린다.',
    '유약 사이로 머리카락 같은 빙열이 촘촘히 번져 있다.',
    '손잡이에 마른 고령토 가루와 땀자국이 굳어 붙었다.',
    '뒷면에 희미한 공방 낙관이 반쯤 지워진 채 남아 있다.',
    '불길 속을 세 번 드나들고도 형태를 잃지 않았다.',
    '겨울 새벽 장작더미 아래서 발견된 도공의 유품이다.',
    '어디선가 송진 타는 냄새가 은은하게 배어 나온다.',
    '무게중심이 손끝 쪽에 잡혀 휘두를 때 군더더기가 없다.',
  ];

  KILN.data = {
    STASH_TABS,
    ITEM_SETS,
    GEM_TYPES,
    GEM_TIERS,
    ITEM_BASES,
    PREFIXES,
    SUFFIXES,
    RELIC_NAMES,
    FLAVOR_LINES,
  };
})(window);
