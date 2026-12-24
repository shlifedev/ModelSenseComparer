// Complete 12-character roster for NOCTURNE CARILLON (천문 종루: 성명 공명).
// Every character is engineered for unmistakable silhouette readability and procedural code rendering.

export const CHARACTERS = Object.freeze([
  // ===================== 5-STAR (3) =====================
  Object.freeze({
    id: 'solaris',
    name: '솔라리스',
    nameEn: 'SOLARIS',
    title: '백야의 일식 대사제',
    rarity: 5,
    order: 1,
    aspect: '일식 · 백열',
    quote: '“빛이 가려질 때 비로소 별의 뼈대가 드러난다.”',
    silhouetteTag: '거대 일식 후광 · 6개의 방사형 광창 · 태양을 받든 부유 자세',
    cutsceneDurationMs: 8600,
    palette: Object.freeze({
      primary: '#fbbf24',
      secondary: '#fffbeb',
      dark: '#140c08',
      accent: '#ea580c',
      glow: 'rgba(251, 191, 36, 0.72)'
    })
  }),
  Object.freeze({
    id: 'nereid',
    name: '네레이드',
    nameEn: 'NEREID',
    title: '심해 성좌의 선율사',
    rarity: 5,
    order: 2,
    aspect: '심해 · 조류',
    quote: '“가라앉은 별들은 모두 물결 아래에서 노래하지.”',
    silhouetteTag: 'S자 부유 실루엣 · 대형 초승달 하프 · 8자형 비단 베일',
    cutsceneDurationMs: 8600,
    palette: Object.freeze({
      primary: '#22d3ee',
      secondary: '#e0f2fe',
      dark: '#031224',
      accent: '#2dd4bf',
      glow: 'rgba(34, 211, 238, 0.72)'
    })
  }),
  Object.freeze({
    id: 'vesper',
    name: '베스퍼',
    nameEn: 'VESPER',
    title: '붉은 시계탑의 참수기사',
    rarity: 5,
    order: 3,
    aspect: '시각 · 참격',
    quote: '“멈춘 자정의 바늘이 네 운명을 둘로 가를 것이다.”',
    silhouetteTag: '낮은 돌진 자세 · 거대 시곗바늘 대검 · 찢긴 망토와 외뿔 투구',
    cutsceneDurationMs: 8800,
    palette: Object.freeze({
      primary: '#ef4444',
      secondary: '#fafafa',
      dark: '#16090c',
      accent: '#fb7185',
      glow: 'rgba(239, 68, 68, 0.75)'
    })
  }),

  // ===================== 4-STAR (4) =====================
  Object.freeze({
    id: 'myrrh',
    name: '미르',
    nameEn: 'MYRRH',
    title: '자수정의 모래시계 점성술사',
    rarity: 4,
    order: 4,
    aspect: '성좌 · 모래',
    quote: '“모래가 떨어지기 전에 별자리의 틈을 읽어야 해요.”',
    silhouetteTag: '거대한 기울어진 마녀 챙모자 · 옆에 떠 있는 대형 수정 모래시계',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#a855f7',
      secondary: '#f3e8ff',
      dark: '#160b29',
      accent: '#e2b874',
      glow: 'rgba(168, 85, 247, 0.65)'
    })
  }),
  Object.freeze({
    id: 'chiron',
    name: '카이론',
    nameEn: 'CHIRON',
    title: '성곽의 거대 방패수',
    rarity: 4,
    order: 5,
    aspect: '성벽 · 수호',
    quote: '“종루가 무너지기 전엔 내 방패가 먼저 부서질 뿐이다.”',
    silhouetteTag: '육각형 거대 성벽 방패 · 가시 돋친 중갑 견갑 · 직립 장창',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#818cf8',
      secondary: '#e2e8f0',
      dark: '#0f1329',
      accent: '#6366f1',
      glow: 'rgba(129, 140, 248, 0.65)'
    })
  }),
  Object.freeze({
    id: 'sylvia',
    name: '실비아',
    nameEn: 'SYLVIA',
    title: '밤올빼미의 사냥꾼',
    rarity: 4,
    order: 6,
    aspect: '월광 · 추적',
    quote: '“날갯짓 소리 없는 화살만이 어둠을 꿰뚫어.”',
    silhouetteTag: '길게 휘어진 초승달 장궁 · 어깨 위 날개 편 뿔올빼미 · 긴 스카프',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#c084fc',
      secondary: '#ecfdf5',
      dark: '#140c24',
      accent: '#10b981',
      glow: 'rgba(192, 132, 252, 0.65)'
    })
  }),
  Object.freeze({
    id: 'orpheo',
    name: '오르페오',
    nameEn: 'ORPHEO',
    title: '인형극장의 태엽 악사',
    rarity: 4,
    order: 7,
    aspect: '태엽 · 꼭두각시',
    quote: '“자, 태엽이 감겼으니 마지막 막을 올려 볼까요.”',
    silhouetteTag: '높은 실크햇 · 등 뒤 거대 황동 태엽 열쇠 · 매달린 인형 십자봉',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#e879f9',
      secondary: '#fef3c7',
      dark: '#1d0d2b',
      accent: '#f59e0b',
      glow: 'rgba(232, 121, 249, 0.65)'
    })
  }),

  // ===================== 3-STAR (5) =====================
  Object.freeze({
    id: 'rowan',
    name: '로완',
    nameEn: 'ROWAN',
    title: '종루의 등불지기',
    rarity: 3,
    order: 8,
    aspect: '등화 · 순찰',
    quote: '“안개가 짙은 밤일수록 종루의 등불은 꺼지면 안 되지.”',
    silhouetteTag: '종 모양 후드 우비 · 앞으로 뻗은 갈고리 지팡이와 매달린 등불',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#60a5fa',
      secondary: '#e2e8f0',
      dark: '#0f172a',
      accent: '#f59e0b',
      glow: 'rgba(96, 165, 250, 0.55)'
    })
  }),
  Object.freeze({
    id: 'tessa',
    name: '테사',
    nameEn: 'TESSA',
    title: '쌍단검의 지붕 곡예사',
    rarity: 3,
    order: 9,
    aspect: '질풍 · 기습',
    quote: '“첨탑 위에서 내려다보면 길은 다 이어져 있거든!”',
    silhouetteTag: '공중 도약 자세 · 솟구친 양갈래 머리 · 좌우로 펼친 쌍곡단검',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#38bdf8',
      secondary: '#e0f2fe',
      dark: '#0c1829',
      accent: '#7dd3fc',
      glow: 'rgba(56, 189, 248, 0.55)'
    })
  }),
  Object.freeze({
    id: 'bram',
    name: '브람',
    nameEn: 'BRAM',
    title: '청동 망치의 대장장이',
    rarity: 3,
    order: 10,
    aspect: '화덕 · 주조',
    quote: '“맑게 울리는 종은 언제나 뜨거운 망치질에서 태어나지.”',
    silhouetteTag: '다부진 광폭 자세 · 어깨에 걸친 거대 원통형 대장간 망치 · 네모 수염',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#7dd3fc',
      secondary: '#fed7aa',
      dark: '#171316',
      accent: '#fb923c',
      glow: 'rgba(125, 211, 252, 0.55)'
    })
  }),
  Object.freeze({
    id: 'iris',
    name: '이리스',
    nameEn: 'IRIS',
    title: '도서관의 부유 서기',
    rarity: 3,
    order: 11,
    aspect: '기록 · 성문',
    quote: '“울림이 멎기 전에 성명 기록부에 적어 두겠습니다.”',
    silhouetteTag: '단정한 사서 로브 · 펼친 대서적 · 어깨 위 날개처럼 떠 있는 책 2권',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#5eead4',
      secondary: '#fef3c7',
      dark: '#0b1e24',
      accent: '#93c5fd',
      glow: 'rgba(94, 234, 212, 0.55)'
    })
  }),
  Object.freeze({
    id: 'garen',
    name: '가렌',
    nameEn: 'GAREN',
    title: '초소의 창기병',
    rarity: 3,
    order: 12,
    aspect: '규율 · 성창',
    quote: '“종루 입구는 이상 무. 공명 의식을 시작하십시오.”',
    silhouetteTag: '곧은 수직 자세 · 높게 솟은 깃발 달린 장창 · 깃털 장식 투구',
    cutsceneDurationMs: 0,
    palette: Object.freeze({
      primary: '#93c5fd',
      secondary: '#f1f5f9',
      dark: '#0d152b',
      accent: '#60a5fa',
      glow: 'rgba(147, 197, 253, 0.55)'
    })
  })
]);

export const CHARACTERS_BY_ID = Object.freeze(
  Object.fromEntries(CHARACTERS.map((c) => [c.id, c]))
);

export const POOL_BY_RARITY = Object.freeze({
  5: Object.freeze(CHARACTERS.filter((c) => c.rarity === 5)),
  4: Object.freeze(CHARACTERS.filter((c) => c.rarity === 4)),
  3: Object.freeze(CHARACTERS.filter((c) => c.rarity === 3))
});

export function getCharacterById(id) {
  return CHARACTERS_BY_ID[id] || CHARACTERS[0];
}
