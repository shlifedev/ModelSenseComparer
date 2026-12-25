export const ROSTER = [
  { id: 'seori', rarity: 5, name: '서리', title: '산의 주인', line: '눈이 그치면 산은 다시 내 것이다.' },
  { id: 'yeoul', rarity: 5, name: '여울', title: '가라앉은 종의 비천', line: '종은 물 밑에서도 울었어요. 아무도 듣지 않았을 뿐.' },
  { id: 'bari', rarity: 5, name: '바리', title: '꽃길을 여는 무당', line: '자, 문 열어라. 꽃이 앞장선다.' },
  { id: 'mukhyeon', rarity: 4, name: '묵현', title: '저승 장부지기', line: '장부에 이름이 없군. 그럼 아직 살아 있는 거야.' },
  { id: 'manbok', rarity: 4, name: '만복', title: '북청 사자', line: '크게 벌릴 테니 액운은 다 들어와.' },
  { id: 'harang', rarity: 4, name: '하랑', title: '살별 궁수', line: '저 별, 내가 쏜 거야.' },
  { id: 'bidan', rarity: 4, name: '비단', title: '베틀 거미', line: '움직이지 마. 치수 재는 중이니까.' },
  { id: 'ongi', rarity: 3, name: '옹이', title: '독 속의 아이', line: '여기 시원한데, 들어올래?' },
  { id: 'beoksu', rarity: 3, name: '벅수', title: '마을 어귀 장승', line: '삼백 년째 서 있다. 허리는 괜찮다.' },
  { id: 'sora', rarity: 3, name: '소라', title: '새벽 물질꾼', line: '숨은 아껴 써야 해. 바다가 깊거든.' },
  { id: 'eoreum', rarity: 3, name: '어름', title: '줄 위의 광대', line: '밑을 보면 떨어지고, 앞을 보면 놀이지.' },
  { id: 'hwatot', rarity: 3, name: '화톳', title: '봉수대 짐꾼', line: '불씨는 내 등에 있어. 걱정 말고 자.' },
];

export const BY_ID = Object.fromEntries(ROSTER.map((c) => [c.id, c]));
export const POOL = {
  3: ROSTER.filter((c) => c.rarity === 3).map((c) => c.id),
  4: ROSTER.filter((c) => c.rarity === 4).map((c) => c.id),
  5: ROSTER.filter((c) => c.rarity === 5).map((c) => c.id),
};
