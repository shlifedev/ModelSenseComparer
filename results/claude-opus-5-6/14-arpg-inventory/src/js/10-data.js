/* 게임 데이터: 스탯, 천 등급, 밑감(베이스), 솜씨(옵션), 한벌(세트), 이름난 물건 */
const RES_CAP = 75;

/* key: [이름, 단위, 짧은 이름] */
const STATS = {
  dmgInc: { name: '피해', unit: '%' },
  ias: { name: '공격 속도', unit: '%' },
  crit: { name: '치명 확률', unit: '%' },
  critD: { name: '치명 피해', unit: '%' },
  fireD: { name: '화염 피해', unit: '' },
  coldD: { name: '냉기 피해', unit: '' },
  ltnD: { name: '번개 피해', unit: '' },
  poiD: { name: '독 피해', unit: '' },
  life: { name: '생명력', unit: '' },
  armor: { name: '방어도', unit: '' },
  block: { name: '막기', unit: '%' },
  rF: { name: '화염 저항', unit: '%' },
  rC: { name: '냉기 저항', unit: '%' },
  rL: { name: '번개 저항', unit: '%' },
  rP: { name: '독 저항', unit: '%' },
  rAll: { name: '모든 저항', unit: '%' },
  ms: { name: '이동 속도', unit: '%' },
  mf: { name: '실마리 찾기', unit: '%' },
};
const RESISTS = ['rF', 'rC', 'rL', 'rP'];
const RES_GLYPH = { rF: 'fire', rC: 'cold', rL: 'ltn', rP: 'poi' };

/* 등급은 천의 이름이다. alias는 다른 게임에서 온 사람을 위한 말. */
const RARITY = {
  cotton: { name: '무명', alias: '일반', rank: 1, stitch: '홈질', ink: '#3d3a31' },
  ramie: { name: '모시', alias: '고급', rank: 2, stitch: '박음질', ink: '#123247' },
  silk: { name: '명주', alias: '희귀', rank: 3, stitch: '감침질', ink: '#4a2c00' },
  brocade: { name: '비단', alias: '전설', rank: 4, stitch: '사슬수', ink: '#fff' },
  suit: { name: '한벌', alias: '세트', rank: 5, stitch: '십자수', ink: '#fff' },
};

/* 장비 칸 12개. x,y,w,h는 재단본 위의 자리(8×8 단위) */
const SLOTS = {
  shoulder: { name: '어깨', x: 0, y: 0, w: 2, h: 2, kinds: ['shoulder'] },
  head: { name: '머리', x: 3, y: 0, w: 2, h: 2, kinds: ['head'] },
  neck: { name: '목', x: 6.5, y: 0.5, w: 1, h: 1, kinds: ['neck'] },
  main: { name: '주손', x: 0, y: 2, w: 2, h: 4, kinds: ['weapon'] },
  chest: { name: '몸', x: 3, y: 2, w: 2, h: 3, kinds: ['chest'] },
  off: { name: '보조손', x: 6, y: 2, w: 2, h: 4, kinds: ['off'] },
  ringL: { name: '왼쪽 반지', x: 2, y: 4.6, w: 1, h: 1, kinds: ['ring'] },
  ringR: { name: '오른쪽 반지', x: 5, y: 4.6, w: 1, h: 1, kinds: ['ring'] },
  belt: { name: '허리', x: 3, y: 5, w: 2, h: 1, kinds: ['belt'] },
  hands: { name: '손', x: 0, y: 6, w: 2, h: 2, kinds: ['hands'] },
  legs: { name: '다리', x: 3, y: 6, w: 2, h: 2, kinds: ['legs'] },
  feet: { name: '발', x: 6, y: 6, w: 2, h: 2, kinds: ['feet'] },
};
const SLOT_IDS = Object.keys(SLOTS);

/* 밑감. slot: 장비 종류, hand: 무기 손 수, wear: "~면"에 들어갈 말 */
const BASES = {
  sword: { kind: 'weapon', hand: 1, w: 1, h: 3, type: '한손검', names: ['환도', '장검', '예도', '직도'], dmg: [109, 164], aps: 1.4, wear: '들면', mat: 'metal' },
  dagger: { kind: 'weapon', hand: 1, w: 1, h: 2, type: '단검', names: ['은장도', '비수', '단도', '장도칼'], dmg: [71, 109], aps: 1.9, wear: '들면', mat: 'metal' },
  axe: { kind: 'weapon', hand: 1, w: 2, h: 2, type: '한손도끼', names: ['손도끼', '자귀', '장작 도끼'], dmg: [101, 206], aps: 1.22, wear: '들면', mat: 'metal' },
  mace: { kind: 'weapon', hand: 1, w: 1, h: 3, type: '철퇴', names: ['철퇴', '가시 철퇴', '쇠방망이'], dmg: [130, 202], aps: 1.1, wear: '들면', mat: 'metal' },
  greatsword: { kind: 'weapon', hand: 2, w: 2, h: 4, type: '양손검', names: ['대검', '참마도', '쌍수도'], dmg: [248, 361], aps: 1.05, wear: '들면', mat: 'metal' },
  greataxe: { kind: 'weapon', hand: 2, w: 2, h: 4, type: '양손도끼', names: ['큰도끼', '쌍날 도끼', '벌목 도끼'], dmg: [227, 449], aps: 0.95, wear: '들면', mat: 'metal' },
  spear: { kind: 'weapon', hand: 2, w: 1, h: 4, type: '창', names: ['장창', '돗바늘창', '기창'], dmg: [193, 281], aps: 1.25, wear: '들면', mat: 'wood' },
  staff: { kind: 'weapon', hand: 2, w: 1, h: 4, type: '지팡이', names: ['지팡이', '물렛대', '주장자'], dmg: [168, 269], aps: 1.2, wear: '들면', mat: 'wood' },
  bow: { kind: 'weapon', hand: 2, w: 2, h: 3, type: '활', names: ['각궁', '장궁', '목궁'], dmg: [160, 277], aps: 1.35, wear: '들면', mat: 'wood' },
  shears: { kind: 'weapon', hand: 2, w: 2, h: 3, type: '큰가위', names: ['큰가위', '마름 가위', '무쇠 가위'], dmg: [168, 244], aps: 1.45, wear: '들면', mat: 'metal' },
  shield: { kind: 'off', w: 2, h: 3, type: '방패', names: ['방패', '등패', '장방패'], imp: { armor: [90, 150], block: [18, 27] }, wear: '들면', mat: 'wood' },
  fan: { kind: 'off', w: 2, h: 2, type: '부채', names: ['부채', '합죽선', '쥘부채'], imp: { dmgInc: [7, 13] }, wear: '들면', mat: 'cloth' },
  helm: { kind: 'head', w: 2, h: 2, type: '투구', names: ['투구', '두정 투구', '가죽 투구'], imp: { armor: [55, 95] }, wear: '쓰면', mat: 'metal' },
  shoulder: { kind: 'shoulder', w: 2, h: 2, type: '어깨받이', names: ['어깨받이', '덧어깨', '견갑'], imp: { armor: [45, 80] }, wear: '얹으면', mat: 'cloth' },
  chest: { kind: 'chest', w: 2, h: 3, type: '갑옷', names: ['누비갑옷', '두정갑', '덧저고리'], imp: { armor: [120, 200] }, wear: '입으면', mat: 'cloth' },
  gloves: { kind: 'hands', w: 2, h: 2, type: '장갑', names: ['장갑', '토시', '손싸개'], imp: { armor: [30, 55] }, wear: '끼면', mat: 'cloth' },
  belt: { kind: 'belt', w: 2, h: 1, type: '허리띠', names: ['허리띠', '전대', '요대'], imp: { life: [30, 60] }, wear: '두르면', mat: 'cloth' },
  pants: { kind: 'legs', w: 2, h: 2, type: '바지', names: ['누비바지', '바지', '행전 바지'], imp: { armor: [60, 110] }, wear: '입으면', mat: 'cloth' },
  boots: { kind: 'feet', w: 2, h: 2, type: '신발', names: ['장화', '목화', '가죽신'], imp: { armor: [30, 55], ms: [6, 12] }, wear: '신으면', mat: 'cloth' },
  ring: { kind: 'ring', w: 1, h: 1, type: '반지', names: ['반지', '가락지', '옥지환'], wear: '끼면', mat: 'small' },
  amulet: { kind: 'neck', w: 1, h: 1, type: '목걸이', names: ['목걸이', '노리개', '향낭'], wear: '걸면', mat: 'small' },
  gem: { kind: 'gem', w: 1, h: 1, type: '보석', names: ['단추'], wear: '박으면', mat: 'small' },
};

/* "~면"과 짝이 되는 "~고" */
const WORN = { 들면: '들고', 쓰면: '쓰고', 얹으면: '얹고', 입으면: '입고', 끼면: '끼고', 두르면: '두르고', 신으면: '신고', 걸면: '걸고' };
/* 솜씨. roll: [최소, 최대], where: 붙을 수 있는 종류, adj: 모시 등급 이름 앞말 */
const W = 'weapon', ARMORS = ['head', 'shoulder', 'chest', 'hands', 'legs', 'feet', 'off', 'belt'];
const AFFIXES = [
  { k: 'dmgInc', roll: [6, 24], where: [W, 'ring', 'neck', 'hands'], adj: '벼린', wt: 10 },
  { k: 'ias', roll: [4, 14], where: [W, 'hands', 'ring', 'neck'], adj: '재바른', wt: 8 },
  { k: 'crit', roll: [2, 8], where: [W, 'ring', 'neck', 'hands', 'head'], adj: '바늘귀 꿰는', wt: 8 },
  { k: 'critD', roll: [10, 42], where: [W, 'ring', 'neck', 'hands'], adj: '깊이 찌르는', wt: 7 },
  { k: 'fireD', roll: [8, 30], where: [W, 'ring', 'neck'], adj: '불씨 먹은', wt: 7 },
  { k: 'coldD', roll: [8, 28], where: [W, 'ring', 'neck'], adj: '서리 밴', wt: 7 },
  { k: 'ltnD', roll: [6, 34], where: [W, 'ring', 'neck'], adj: '번개 스민', wt: 7 },
  { k: 'poiD', roll: [8, 26], where: [W, 'ring'], adj: '독초 물들인', wt: 5 },
  { k: 'life', roll: [35, 130], where: ['ring', 'neck', ...ARMORS], adj: '속 든든한', wt: 12 },
  { k: 'armor', roll: [30, 95], where: ARMORS, adj: '겹겹이 누빈', wt: 9 },
  { k: 'rF', roll: [9, 34], where: ['ring', 'neck', ...ARMORS], adj: '잿물 먹인', wt: 9 },
  { k: 'rC', roll: [9, 34], where: ['ring', 'neck', ...ARMORS], adj: '솜 둔', wt: 9 },
  { k: 'rL', roll: [9, 34], where: ['ring', 'neck', ...ARMORS], adj: '밀랍 먹인', wt: 9 },
  { k: 'rP', roll: [9, 34], where: ['ring', 'neck', ...ARMORS], adj: '쑥물 들인', wt: 9 },
  { k: 'rAll', roll: [5, 14], where: ['neck', 'off', 'chest'], adj: '오방색', wt: 4 },
  { k: 'ms', roll: [5, 14], where: ['feet', 'legs'], adj: '바람 든', wt: 9 },
  { k: 'mf', roll: [6, 26], where: ['ring', 'neck', 'belt', 'head', 'feet'], adj: '눈 밝은', wt: 6 },
];

const POEMS = ['까마귀 울음', '여우비', '그믐달', '서낭당', '물안개', '늦서리', '소금바람', '첫닭', '메아리', '돌개바람', '여울목', '마른번개', '해넘이', '살얼음', '보름사리', '솔바람', '이끼 낀', '파수꾼의', '도깨비불', '가시덤불', '장마 끝', '빈 나루', '쇠똥구리', '은하수', '묵은해', '우물가', '산그늘', '벼랑 끝', '갈까마귀', '새벽시장', '두 번 꿰맨', '길 잃은', '짝 잃은', '늑대 물린'];
const PLAIN = ['수수한', '손때 묻은', '빛바랜', '평범한', '시장통', '물려받은', '튼튼한'];

/* 비단: 이름난 물건 */
const UNIQUES = [
  { base: 'sword', name: '첫눈 벤 칼', note: '벤 자리에 아직 눈이 내려요.', aff: { coldD: 34, dmgInc: 26, crit: 7, critD: 30 }, sock: 2 },
  { base: 'greatsword', name: '하늘 솔기 가른 칼', note: '하늘이 뜯어진 날, 뜯은 쪽이 남긴 칼이에요.', aff: { dmgInc: 34, critD: 48, ltnD: 30, ias: 8 }, sock: 3 },
  { base: 'bow', name: '기러기 부르는 활', note: '시위를 놓으면 북쪽 하늘이 먼저 울어요.', aff: { ias: 18, crit: 9, coldD: 26, ms: 6 }, sock: 2 },
  { base: 'shears', name: '밤을 마름질한 가위', note: '자른 밤은 이불이 됐어요. 남은 밤은 아직 돌아다녀요.', aff: { crit: 11, critD: 40, dmgInc: 22, poiD: 24 }, sock: 2 },
  { base: 'dagger', name: '거짓말 따는 은장도', note: '거짓말에는 꼭 매듭이 있대요.', aff: { crit: 10, critD: 55, ias: 12, poiD: 20 }, sock: 1 },
  { base: 'spear', name: '별 꿰던 바늘', note: '북두칠성은 이 바늘이 지나간 자리예요.', aff: { ltnD: 44, ias: 14, dmgInc: 20, crit: 6 }, sock: 2 },
  { base: 'greataxe', name: '벼락 맞은 대추나무', note: '날보다 자루가 더 무섭대요.', aff: { ltnD: 52, dmgInc: 30, life: 90, rL: 28 }, sock: 2 },
  { base: 'staff', name: '할머니의 물렛가락', note: '실이 끊긴 적은 없어요. 사람만 바뀌었어요.', aff: { fireD: 30, coldD: 30, ltnD: 30, dmgInc: 18 }, sock: 3 },
  { base: 'mace', name: '도깨비 다듬이', note: '밤새 두드린 천은 비를 맞지 않아요.', aff: { dmgInc: 32, life: 110, fireD: 22 }, sock: 1 },
  { base: 'axe', name: '겨울 첫 장작', note: '팬 자리가 식지 않아요.', aff: { fireD: 42, dmgInc: 20, rF: 22, life: 70 }, sock: 2 },
  { base: 'shield', name: '장독대 뚜껑', note: '간장은 지켰어요.', aff: { life: 140, armor: 90, rAll: 12, rP: 20 }, sock: 2 },
  { base: 'fan', name: '태풍의 눈', note: '접으면 고요하고, 펴면 난리예요.', aff: { ias: 12, ltnD: 30, crit: 7, rL: 24 }, sock: 1 },
  { base: 'helm', name: '천 년 묵은 생각', note: '쓰면 남의 기억이 조금 떠올라요.', aff: { crit: 7, life: 90, rAll: 11, mf: 18 }, sock: 2 },
  { base: 'chest', name: '아홉 겹 누비', note: '아홉째 겹은 아무도 못 봤어요.', aff: { armor: 160, life: 150, rC: 30, rF: 22 }, sock: 3 },
  { base: 'gloves', name: '얼음물 빨래 장갑', note: '손끝이 곱아도 칼은 안 놓쳐요.', aff: { ias: 14, critD: 34, coldD: 0, rC: 32 }, sock: 1 },
  { base: 'boots', name: '축지법 짚신', note: '한 켤레에 백 리예요. 두 켤레는 필요 없어요.', aff: { ms: 22, life: 80, rL: 24, mf: 16 }, sock: 1 },
  { base: 'ring', name: '엮은 약속', note: '빼면 손가락이 허전해요. 꼭 뭘 잊은 것처럼.', aff: { dmgInc: 22, critD: 32, life: 60 }, sock: 0 },
  { base: 'ring', name: '끊어진 인연', note: '한쪽 끝은 아직 누가 쥐고 있어요.', aff: { ias: 12, crit: 7, rP: 24, coldD: 18 }, sock: 0 },
  { base: 'amulet', name: '모란 단추', note: '꽃이 지지 않아서 오히려 무서워요.', aff: { dmgInc: 18, rAll: 13, life: 80, crit: 5 }, sock: 0 },
  { base: 'belt', name: '용 묶었던 끈', note: '용은 풀려났고, 끈은 남았어요.', aff: { life: 160, armor: 70, rF: 30 }, sock: 0 },
  { base: 'pants', name: '호랑이 물었던 바지', note: '물린 자리를 세 번 기웠어요.', aff: { armor: 110, life: 120, ms: 9, rP: 22 }, sock: 2 },
];

/* 한벌: tiers[n]은 n벌을 갖췄을 때 더해진다(누적) */
const SETS = {
  dew: {
    name: '이슬받이', thread: '#8fe0d2', note: '새벽 풀숲을 앞장서 걷던 사람의 옷',
    pieces: { helm: ['이슬받이 두건', { life: 60, rC: 16, crit: 3 }], chest: ['이슬받이 덧저고리', { life: 80, rF: 18, armor: 50 }], gloves: ['이슬받이 토시', { ias: 6, rL: 14, crit: 3 }], boots: ['이슬받이 짚신', { ms: 9, rC: 14, life: 45 }], amulet: ['이슬받이 향낭', { coldD: 16, rP: 14, life: 40 }] },
    tiers: { 2: { rC: 12 }, 3: { ias: 14, coldD: 12 }, 4: { dmgInc: 24 }, 5: { critD: 60, rAll: 10 } },
  },
  ember: {
    name: '불티막이', thread: '#f2b05e', note: '대장간 문을 지키던 사람의 옷',
    pieces: { helm: ['불티막이 투구', { rF: 20, armor: 40, life: 50 }], shoulder: ['불티막이 어깨받이', { rF: 14, armor: 45 }], chest: ['불티막이 두정갑', { rF: 22, armor: 80, life: 70 }], shield: ['불티막이 등패', { rF: 18, armor: 60, life: 60 }], belt: ['불티막이 전대', { life: 80, rF: 12 }] },
    tiers: { 2: { armor: 120 }, 3: { life: 160 }, 4: { fireD: 40, block: 8 }, 5: { rAll: 15, dmgInc: 20 } },
  },
  thunder: {
    name: '우레지기', thread: '#d9c8ff', note: '비 오는 날에만 문을 여는 활터의 옷',
    pieces: { bow: ['우레지기 각궁', { ltnD: 28, ias: 9, crit: 4 }], gloves: ['우레지기 깍지 장갑', { ias: 8, critD: 20, rL: 16 }], ring: ['우레지기 깍지', { ltnD: 18, crit: 4, rL: 12 }], boots: ['우레지기 목화', { ms: 10, rL: 18, life: 40 }], pants: ['우레지기 행전 바지', { armor: 40, life: 60, rF: 14 }] },
    tiers: { 2: { ltnD: 24 }, 3: { crit: 10 }, 4: { ias: 20 }, 5: { dmgInc: 40 } },
  },
  peddler: {
    name: '먼길 보부상', thread: '#ffd1dc', note: '해진 길도 세 번 걸으면 기워진대요',
    pieces: { amulet: ['먼길 엽전 목걸이', { mf: 18, life: 50, rP: 12 }], belt: ['먼길 전대', { mf: 14, life: 60 }], boots: ['먼길 가죽신', { ms: 12, mf: 10, rC: 12 }], pants: ['먼길 누비바지', { life: 70, rL: 14, armor: 40 }], ring: ['먼길 가락지', { mf: 16, rF: 14, life: 30 }] },
    tiers: { 2: { mf: 20 }, 3: { ms: 12 }, 4: { rAll: 12 }, 5: { mf: 40, life: 200 } },
  },
};

/* 보석 단추. 박는 곳에 따라 다른 솜씨가 된다. 모양도 서로 다르다. */
const GEMS = {
  ruby: { name: '홍옥', shape: 'drop', color: '#d8344b', dark: '#8d1328', weapon: ['fireD', 12, 24], armor: ['rF', 8, 15] },
  sapphire: { name: '청옥', shape: 'square', color: '#3c74d6', dark: '#173f8f', weapon: ['coldD', 11, 22], armor: ['rC', 8, 15] },
  topaz: { name: '황옥', shape: 'tri', color: '#f0b41f', dark: '#9b6a00', weapon: ['ltnD', 11, 25], armor: ['rL', 8, 15] },
  jade: { name: '비취', shape: 'hex', color: '#35a06a', dark: '#125c37', weapon: ['critD', 10, 24], armor: ['rP', 8, 15] },
  amethyst: { name: '자수정', shape: 'diamond', color: '#9a5bcb', dark: '#54257d', weapon: ['ias', 4, 8], armor: ['life', 40, 85] },
  pearl: { name: '진주', shape: 'round', color: '#f3efe6', dark: '#8f8a7e', weapon: ['dmgInc', 6, 13], armor: ['armor', 45, 95] },
};
const GEM_GRADES = [['흠집 난', 0], ['고운', 0.5], ['맑은', 1]];

const BAG = { cols: 10, rows: 8 };
const STASH = { cols: 10, rows: 12 };
const STASH_TABS = [
  { id: 's0', name: '무기함', kinds: ['weapon', 'off'] },
  { id: 's1', name: '옷함', kinds: ['head', 'chest', 'shoulder', 'hands', 'legs', 'feet'] },
  { id: 's2', name: '패물함', kinds: ['ring', 'neck', 'gem', 'belt'] },
  { id: 's3', name: '자투리함', kinds: [] },
];
const GRID_IDS = ['bag', 's0', 's1', 's2', 's3'];
const gridSize = (c) => c === 'bag' ? BAG : STASH;
const gridName = (c) => c === 'bag' ? '보따리' : STASH_TABS[+c[1]].name;
