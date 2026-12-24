(function (root) {
  'use strict';

  /**
   * 60 distinct travel photo diary entries across 8 destinations.
   * Each entry defines:
   * - id, index, trip, location, region, date, weekday, timeOfDay, weather, temp, mood
   * - scene (one of 14 procedural canvas painters), palette, ar (natural aspect ratio)
   * - title, excerpt, story (array of paragraphs), notes, tags, camera, coords, seed
   */
  var RAW_ENTRIES = [
    // --- 1. 제주도 (Jeju, Spring 2026) : 8 photos ---
    {
      trip: '제주도 봄바람', location: '협재 해변', region: '제주 한림', date: '2026-04-18',
      timeOfDay: 'morning', weather: 'clear', temp: '16°C', mood: '상쾌함',
      scene: 'volcanicCoast', ar: 4 / 3, seed: 101,
      title: '에메랄드빛이 깨어나는 7시',
      story: [
        '아침 7시가 조금 넘자 발목까지 차오르던 썰물이 투명한 비취색을 드러냈다. 현무암 바위 틈마다 밤새 고여 있던 바닷물이 햇살을 받아 유리처럼 반짝였다.',
        '신발을 벗어 바위 위에 올려놓고 한참을 서 있었다. 멀리 비양도 위로 흰 구름이 천천히 걸리고, 파도 소리 외엔 아무것도 들리지 않는 시간이었다.'
      ],
      notes: '해안 산책로 입구 작은 빵집에서 소금빵 구입 · 모래가 아직 서늘함',
      camera: '28mm · f/4.0 · 1/640s · ISO 100', coords: '33.3942° N, 126.2397° E',
      tags: ['바다', '아침산책', '협재']
    },
    {
      trip: '제주도 봄바람', location: '산방산 아래 유채밭', region: '제주 안덕', date: '2026-04-18',
      timeOfDay: 'midday', weather: 'clear', temp: '19°C', mood: '설렘',
      scene: 'flowerField', ar: 3 / 2, seed: 102,
      title: '바람에 물결치는 노란 능선',
      story: [
        '돌담 너머로 눈이 시리도록 짙은 유채꽃이 끝없이 펼쳐졌다. 바람이 한 번 지나갈 때마다 노란 꽃밭 전체가 숨을 쉬듯 낮게 눕고 다시 일어섰다.',
        '산방산의 묵직한 암벽 아래로 펼쳐진 꽃물결이 너무 생생해서, 카메라 셔터를 누르는 대신 한참 동안 멍하니 냄새를 맡았다. 달큰한 풀내음이 코끝을 간지럽혔다.'
      ],
      notes: '오전 11시 반쯤 빛이 가장 또렷함 · 꽃밭 사잇길은 흙이 살짝 무름',
      camera: '50mm · f/2.8 · 1/1000s · ISO 100', coords: '33.2414° N, 126.3132° E',
      tags: ['유채꽃', '봄', '산방산']
    },
    {
      trip: '제주도 봄바람', location: '성산 일출봉 전망대', region: '제주 서귀포', date: '2026-04-19',
      timeOfDay: 'dawn', weather: 'mist', temp: '11°C', mood: '경외감',
      scene: 'dawnSummit', ar: 16 / 10, seed: 103,
      title: '구름 틈으로 번진 첫 번째 빛',
      story: [
        '새벽 네 시 반에 일어나 숨을 몰아쉬며 계단을 올랐다. 아직 어두운 수평선 위로 옅은 살구빛이 스며들자 주변에서 낮은 탄성이 조용히 번졌다.',
        '해는 둥근 모습 대신 수평선 위 낮은 해무를 먼저 데웠다. 차가운 바닷바람 때문에 손끝이 시렸지만 보온병에 담아 온 따뜻한 보리차 한 모금이 온몸에 퍼졌다.'
      ],
      notes: '새벽 5시 52분 일출 · 바람막이와 장갑 필수',
      camera: '35mm · f/5.6 · 1/125s · ISO 400', coords: '33.4581° N, 126.9425° E',
      tags: ['일출', '새벽', '오름']
    },
    {
      trip: '제주도 봄바람', location: '월정리 돌담 골목', region: '제주 구좌', date: '2026-04-19',
      timeOfDay: 'golden', weather: 'wind', temp: '17°C', mood: '평온함',
      scene: 'stoneHarbor', ar: 4 / 5, seed: 104,
      title: '낮은 햇살과 기울어진 돛대',
      story: [
        '바람이 세차게 부는 오후, 마을 안쪽 까만 돌담을 따라 걷다가 작은 포구로 빠져나왔다. 방파제 안쪽에는 파란 배 두 척이 조용히 물결에 흔들리고 있었다.',
        '오후 네 시 반의 비스듬한 빛이 등대와 하얀 벽면에 긴 그림자를 드리웠다. 동네 할머니 한 분이 벤치에 앉아 미역을 말리시다 고개를 끄덕여 주셨다.'
      ],
      notes: '포구 끝 카페에서 감귤 에이드 · 돌담 사이 바람 소리가 큼',
      camera: '35mm · f/2.8 · 1/800s · ISO 100', coords: '33.5561° N, 126.7959° E',
      tags: ['돌담', '포구', '골목']
    },
    {
      trip: '제주도 봄바람', location: '사려니 숲길', region: '제주 조천', date: '2026-04-20',
      timeOfDay: 'morning', weather: 'rain', temp: '14°C', mood: '차분함',
      scene: 'mistyForest', ar: 4 / 5, seed: 105,
      title: '비에 젖어 짙어진 삼나무 향',
      story: [
        '아침부터 부슬비가 내려 일정을 바꿨는데 오히려 이번 여행에서 가장 좋은 선택이 되었다. 삼나무가 빼곡히 들어선 길에 안개가 낮게 깔리며 모든 소리를 삼켜 주었다.',
        '우산 위로 떨어지는 빗소리와 젖은 화산송이를 밟는 바스락거림이 리듬처럼 이어졌다. 이따금 고개를 들면 하늘이 나무 기둥 사이로 가늘게 열려 있었다.'
      ],
      notes: '붉은오름 입구 쪽이 한산함 · 방수 신발 챙겨서 다행',
      camera: '28mm · f/2.8 · 1/160s · ISO 640', coords: '33.4079° N, 126.6426° E',
      tags: ['숲길', '비오는날', '삼나무']
    },
    {
      trip: '제주도 봄바람', location: '애월 해안도로', region: '제주 애월', date: '2026-04-20',
      timeOfDay: 'sunset', weather: 'cloudy', temp: '15°C', mood: '아련함',
      scene: 'volcanicCoast', ar: 16 / 10, seed: 106,
      title: '먹구름을 태우는 10분의 노을',
      story: [
        '종일 흐려서 포기했던 하늘이 해 질 녘 갑자기 붉은빛을 머금었다. 두꺼운 구름 가장자리부터 진홍색과 보랏빛이 번져 바다 전체가 물감 통처럼 변했다.',
        '차를 길가에 잠깐 세우고 창문을 열었다. 습한 밤공기와 파도 내음이 한꺼번에 들어왔다. 불과 십 분 뒤 하늘은 금세 짙은 남색으로 식었다.'
      ],
      notes: '곽지까지 걸으며 노을 감상 · 6시 58분경 가장 붉었음',
      camera: '35mm · f/4.0 · 1/200s · ISO 200', coords: '33.4628° N, 126.3106° E',
      tags: ['노을', '애월', '드라이브']
    },
    {
      trip: '제주도 봄바람', location: '우도 서빈백사', region: '제주 우도', date: '2026-04-21',
      timeOfDay: 'midday', weather: 'clear', temp: '18°C', mood: '자유로움',
      scene: 'coastalTerrace', ar: 3 / 2, seed: 107,
      title: '유리 조각 같은 하얀 모래',
      story: [
        '배에서 내리자마자 자전거 페달을 밟았다. 바닷가가 보일 때마다 브레이크를 잡고 멈춰 서서 멍하니 수평선을 바라봤다.',
        '햇볕을 받은 산호 모래가 눈을 감아도 잔상으로 남을 만큼 희었다. 테라스 자리에 앉아 마신 땅콩 아이스크림이 입안에서 사르르 녹았다.'
      ],
      notes: '성산항 10시 배 탑승 · 전기자전거 반납 오후 4시',
      camera: '24mm · f/5.6 · 1/1250s · ISO 100', coords: '33.5059° N, 126.9428° E',
      tags: ['우도', '자전거', '바다']
    },
    {
      trip: '제주도 봄바람', location: '제주행 창가 좌석', region: '김포 상공', date: '2026-04-21',
      timeOfDay: 'golden', weather: 'cloudy', temp: '—', mood: '여운',
      scene: 'cloudWindow', ar: 1 / 1, seed: 108,
      title: '구름 위에서 접어 넣은 사흘',
      story: [
        '비행기가 구름층을 뚫고 올라서자 아래쪽 세상은 솜사탕처럼 둥글고 부드러워졌다. 날개 끝으로 기울어지는 오후의 햇빛이 황금빛 테두리를 그렸다.',
        '사흘 전과 똑같은 가방이지만 왠지 더 무거워진 느낌이다. 돌아가면 며칠 동안은 귓가에서 파도 소리가 맴돌 것 같다.'
      ],
      notes: '21A 창가석 · 메모장에 적은 문장 세 줄 정리',
      camera: '35mm · f/2.8 · 1/1600s · ISO 100', coords: '35.1200° N, 126.7100° E',
      tags: ['귀가', '비행기', '구름']
    },

    // --- 2. 교토·나라 (Kyoto & Nara, Autumn 2025) : 8 photos ---
    {
      trip: '교토 늦가을', location: '아라시야마 도게츠교', region: '교토 우쿄', date: '2025-11-15',
      timeOfDay: 'morning', weather: 'mist', temp: '11°C', mood: '고요함',
      scene: 'mapleBridge', ar: 4 / 3, seed: 201,
      title: '물안개 너머 단풍 다리',
      story: [
        '관광객이 몰리기 전인 6시 40분, 가쓰라강 위로 얇은 안개가 흘러내리고 있었다. 붉고 주황으로 물든 산자락이 다리 너머에서 흐릿하게 겹쳐졌다.',
        '강변 자판기에서 따뜻한 캔 커피를 하나 뽑아 두 손에 쥐었다. 노를 저어 가는 작은 배 한 척이 수면 위에 긴 V자 물결을 남기며 지나갔다.'
      ],
      notes: '강변 벤치가 최고의 자리 · 오전 8시 이후 인파 급증',
      camera: '50mm · f/2.8 · 1/320s · ISO 200', coords: '35.0129° N, 135.6777° E',
      tags: ['아라시야마', '단풍', '강']
    },
    {
      trip: '교토 늦가을', location: '후시미 이나리 뒷산', region: '교토 후시미', date: '2025-11-15',
      timeOfDay: 'golden', weather: 'clear', temp: '13°C', mood: '신비로움',
      scene: 'toriiGate', ar: 4 / 5, seed: 202,
      title: '주홍빛 그림자가 겹치는 길',
      story: [
        '아래쪽의 붐비는 구간을 지나 중턱 갈림길로 접어들자 놀라울 만큼 조용해졌다. 주홍색 기둥 사이로 오후 햇빛이 잘게 썰려 바닥에 떨어졌다.',
        '이따금 낙엽이 기둥 위에서 툭 떨어져 흙길을 굴렀다. 한 걸음 걸을 때마다 다른 계절로 넘어가는 기분이 들었다.'
      ],
      notes: '요츠츠지 전망대까지 45분 소요 · 편한 운동화 필수',
      camera: '35mm · f/2.0 · 1/250s · ISO 400', coords: '34.9671° N, 135.7727° E',
      tags: ['도리이', '산책', '오후빛']
    },
    {
      trip: '교토 늦가을', location: '폰토초 골목', region: '교토 나카교', date: '2025-11-15',
      timeOfDay: 'night', weather: 'rain', temp: '9°C', mood: '아늑함',
      scene: 'lanternAlley', ar: 4 / 5, seed: 203,
      title: '젖은 돌바닥에 번진 종이 등불',
      story: [
        '밤비가 가늘게 내리자 골목 바닥이 거울처럼 변했다. 처마 밑에서 흔들리는 미색 등불들이 빗방울을 머금은 돌 위에 길고 따뜻한 빛을 흘렸다.',
        '작은 우동 가게 미닫이문을 열자 구수한 다시마 육수 냄새와 김이 안경 위로 확 올라왔다. 빗소리를 들으며 국물을 마지막 한 방울까지 마셨다.'
      ],
      notes: '골목 안쪽 8석짜리 우동집 · 현금만 가능',
      camera: '35mm · f/1.8 · 1/60s · ISO 1600', coords: '35.0063° N, 135.7711° E',
      tags: ['야경', '비', '등불']
    },
    {
      trip: '교토 늦가을', location: '난젠지 수로각 부근', region: '교토 사쿄', date: '2025-11-16',
      timeOfDay: 'midday', weather: 'clear', temp: '15°C', mood: '따스함',
      scene: 'mapleBridge', ar: 3 / 2, seed: 204,
      title: '붉은 잎이 얹힌 이끼 정원',
      story: [
        '비 온 다음 날이라 이끼 색깔이 유독 깊고 선명했다. 짙은 초록빛 융단 위에 떨어져 내린 붉은 단풍잎이 누가 일부러 놓아둔 것처럼 정갈했다.',
        '철학의 길 쪽으로 천천히 걸으며 오래된 찻집 처마 아래 앉았다. 호지차의 고소한 향이 가을 공기랑 참 잘 어울렸다.'
      ],
      notes: '정오 햇빛에 단풍잎이 가장 투명하게 빛남',
      camera: '50mm · f/2.0 · 1/500s · ISO 100', coords: '35.0112° N, 135.7939° E',
      tags: ['정원', '이끼', '가을']
    },
    {
      trip: '교토 늦가을', location: '아라시야마 대나무 숲', region: '교토 우쿄', date: '2025-11-16',
      timeOfDay: 'morning', weather: 'wind', temp: '10°C', mood: '맑음',
      scene: 'mistyForest', ar: 4 / 5, seed: 205,
      title: '초록 기둥들이 부딪히는 소리',
      story: [
        '눈으로 보는 풍경보다 귀로 듣는 풍경이 더 오래 기억에 남는 곳. 바람이 불면 키 큰 대나무 줄기가 서로 가볍게 부딪히며 속삭이는 듯한 소리를 낸다.',
        '눈을 잠깐 감고 서 있었다. 도시의 소음이 사라진 자리에 대나무 숲의 낮고 맑은 울림만 가득 찼다.'
      ],
      notes: '텐류지 북문으로 나가면 바로 이어짐',
      camera: '28mm · f/2.8 · 1/125s · ISO 400', coords: '35.0170° N, 135.6713° E',
      tags: ['대나무숲', '소리', '산책']
    },
    {
      trip: '교토 늦가을', location: '기요미즈데라 언덕', region: '교토 히가시야마', date: '2025-11-17',
      timeOfDay: 'sunset', weather: 'clear', temp: '12°C', mood: '벅참',
      scene: 'toriiGate', ar: 16 / 10, seed: 206,
      title: '기와지붕 너머 내려앉은 저녁',
      story: [
        '언덕을 내려오는 골목마다 노을이 정면으로 쏟아졌다. 먼 산 능선 위로 겹쳐진 오층탑의 실루엣이 짙은 남빛으로 또렷해졌다.',
        '손잡이가 따뜻한 말차 라떼를 들고 골목 끝 계단에 잠깐 걸터앉았다. 하루가 저물어 가는 속도가 평소보다 두 배쯤 느린 것처럼 느껴졌다.'
      ],
      notes: '야사카 탑 방향 포토 스팟은 해 진 뒤 15분이 한산함',
      camera: '35mm · f/4.0 · 1/160s · ISO 400', coords: '34.9985° N, 135.7792° E',
      tags: ['노을', '탑', '히가시야마']
    },
    {
      trip: '교토 늦가을', location: '나라 공원 연못가', region: '나라현', date: '2025-11-18',
      timeOfDay: 'golden', weather: 'cloudy', temp: '14°C', mood: '느긋함',
      scene: 'mapleBridge', ar: 1 / 1, seed: 207,
      title: '연못에 비친 붉은 구름',
      story: [
        '교토에서 전철로 45분. 사슴보다 먼저 연못 위에 거꾸로 비친 단풍나무가 나를 반겼다. 수면이 잔잔해서 어느 쪽이 위인지 잠깐 헷갈렸다.',
        '벤치에서 책을 조금 읽다가 눈을 드니 멀리 종소리가 낮게 울려 퍼졌다. 오래된 도시는 시간이 고여 있는 게 아니라 천천히 침전되는 것 같다.'
      ],
      notes: '긴테쓰 나라역에서 걸어서 15분 · 16시 30분 범종',
      camera: '50mm · f/2.8 · 1/320s · ISO 200', coords: '34.6851° N, 135.8430° E',
      tags: ['나라', '연못', '반영']
    },
    {
      trip: '교토 늦가을', location: '가모강 밤 산책', region: '교토 시모교', date: '2025-11-18',
      timeOfDay: 'bluehour', weather: 'clear', temp: '8°C', mood: '정적',
      scene: 'lanternAlley', ar: 16 / 10, seed: 208,
      title: '푸른 저녁과 건너편 불빛들',
      story: [
        '징검다리를 건너 강가에 앉았다. 하늘이 완전히 깜깜해지기 전, 깊은 청색으로 물든 십오 분이 이번 교토 여행의 마지막 장면이 되었다.',
        '강 건너편 식당 창문마다 따뜻한 빛이 켜지고, 자전거 전조등이 길게 미끄러져 갔다. 다음에 다시 올 땐 벚꽃이 흐드러지는 봄이면 좋겠다.'
      ],
      notes: '산조 대교 아래 벤치 · 담요 대신 머플러로 무릎 덮음',
      camera: '35mm · f/2.0 · 1/80s · ISO 800', coords: '35.0091° N, 135.7717° E',
      tags: ['블루아워', '가모강', '밤']
    },

    // --- 3. 아이슬란드 (Iceland, Winter 2026) : 8 photos ---
    {
      trip: '아이슬란드 오로라', location: '싱벨리어 근처 들판', region: '아이슬란드 남부', date: '2026-02-04',
      timeOfDay: 'night', weather: 'clear', temp: '-7°C', mood: '경이로움',
      scene: 'auroraLake', ar: 16 / 10, seed: 301,
      title: '하늘이 초록빛으로 물결치던 밤',
      story: [
        '차 밖으로 나오자 영하 7도의 공기가 코끝을 찔렀다. 처음에는 옅은 구름처럼 보이던 띠가 불과 1분 만에 하늘 전체를 가로지르는 초록 커튼으로 바뀌었다.',
        '숨을 쉴 때마다 입김이 별빛 사이로 흩어졌다. 너무 추워서 삼각대 다리를 펴는 손이 떨렸지만, 카메라를 내려놓고 두 눈으로 올려다본 순간을 절대 잊지 못할 것이다.'
      ],
      notes: 'KP 지수 4.7 · 22시 40분부터 약 25분간 가장 선명함',
      camera: '16mm · f/1.8 · 4s · ISO 1600', coords: '64.2559° N, 21.1295° W',
      tags: ['오로라', '밤하늘', '별']
    },
    {
      trip: '아이슬란드 오로라', location: '비크 검은 모래 해변', region: '레이니스피아라', date: '2026-02-05',
      timeOfDay: 'bluehour', weather: 'wind', temp: '-2°C', mood: '웅장함',
      scene: 'fjordCliff', ar: 3 / 2, seed: 302,
      title: '거친 파도와 검은 기둥들',
      story: [
        '북대서양의 파도는 소리가 아니라 진동으로 먼저 다가왔다. 까만 화산 모래와 부서지는 흰 포말의 대비가 흑백 사진처럼 강렬했다.',
        '하늘과 바다가 경계를 잃어가던 블루아워, 바다 한가운데 솟은 바위 기둥들이 오래된 성채처럼 버티고 서 있었다.'
      ],
      notes: '스니커 웨이브 주의 · 안전선 뒤에서만 촬영',
      camera: '24mm · f/5.6 · 1/160s · ISO 400', coords: '63.4041° N, 19.0446° W',
      tags: ['검은모래', '파도', '북대서양']
    },
    {
      trip: '아이슬란드 오로라', location: '스코가포스 폭포', region: '아이슬란드 남부', date: '2026-02-05',
      timeOfDay: 'midday', weather: 'mist', temp: '-1°C', mood: '시원함',
      scene: 'fjordCliff', ar: 4 / 5, seed: 303,
      title: '물보라 속에 갇힌 짧은 겨울 해',
      story: [
        '거대한 물줄기가 절벽 아래로 떨어지며 만들어내는 안개가 옷깃을 금세 얼렸다. 카메라 렌즈 앞을 닦아도 3초 만에 다시 물방울이 맺혔다.',
        '잠시 구름이 걷히자 낮은 겨울 태양이 폭포 밑동에 희미한 무지개를 걸어 주었다.'
      ],
      notes: '방수 재킷 후드 필수 · 렌즈 천 두 장 챙김',
      camera: '28mm · f/8.0 · 1/250s · ISO 200', coords: '63.5321° N, 19.5114° W',
      tags: ['폭포', '물보라', '남부']
    },
    {
      trip: '아이슬란드 오로라', location: '요쿨살론 빙하 호수', region: '바트나요쿨', date: '2026-02-06',
      timeOfDay: 'dawn', weather: 'clear', temp: '-5°C', mood: '초현실적',
      scene: 'alpineLake', ar: 16 / 10, seed: 304,
      title: '분홍빛으로 녹아내린 빙산의 아침',
      story: [
        '새벽 열 시가 다 되어서야 해가 지평선을 스치듯 떠올랐다. 푸르스름한 얼음 덩어리들이 수면 위에서 느리게 떠돌다가 동쪽 모서리부터 옅은 분홍빛을 입었다.',
        '어디선가 얼음이 갈라지는 묵직한 소리가 들렸다. 시간의 단위가 인간의 시계와는 전혀 다르게 흐르는 땅이다.'
      ],
      notes: '겨울 일출 10시 08분 · 호수 옆 카페 핫초코 추천',
      camera: '35mm · f/5.6 · 1/320s · ISO 200', coords: '64.0784° N, 16.2306° W',
      tags: ['빙하', '호수', '새벽']
    },
    {
      trip: '아이슬란드 오로라', location: '다이아몬드 비치', region: '아이슬란드 동남부', date: '2026-02-06',
      timeOfDay: 'golden', weather: 'cloudy', temp: '-3°C', mood: '투명함',
      scene: 'volcanicCoast', ar: 4 / 3, seed: 305,
      title: '검은 모래 위에 흩어진 얼음 조각',
      story: [
        '호수에서 흘러나온 얼음 덩어리들이 파도에 밀려 까만 해변 위에 보석처럼 흩어져 있었다. 두꺼운 조각은 차가운 코발트빛, 얇은 조각은 순수한 유리 같았다.',
        '손바닥만 한 얼음 하나를 들어 역광에 비추어 보니 안쪽에 수백 년 전 갇힌 기포들이 촘촘하게 반짝였다.'
      ],
      notes: '장갑 벗고 만지다 손 얼 뻔함 · 오후 3시쯤 황금빛',
      camera: '50mm · f/2.8 · 1/640s · ISO 100', coords: '64.0443° N, 16.1777° W',
      tags: ['얼음', '해변', '빛']
    },
    {
      trip: '아이슬란드 오로라', location: '키르큐펠산 설원', region: '스나이펠스네스', date: '2026-02-07',
      timeOfDay: 'sunset', weather: 'snow', temp: '-6°C', mood: '포근한 쓸쓸함',
      scene: 'snowPeak', ar: 3 / 2, seed: 306,
      title: '눈송이 속으로 번지는 노을',
      story: [
        '하늘에서 굵은 눈송이가 쏟아지기 시작했다. 고깔 모양의 산이 금세 흐려졌다가 잠깐 맑아지기를 반복했다.',
        '바람이 불 때마다 눈가루가 수평으로 날려 세상이 온통 하얀 잉크로 그린 수채화처럼 변했다.'
      ],
      notes: '도로 결빙 구간 확인 후 천천히 이동 · 스파이크 착용',
      camera: '35mm · f/4.0 · 1/250s · ISO 400', coords: '64.9417° N, 23.3069° W',
      tags: ['설산', '눈', '겨울']
    },
    {
      trip: '아이슬란드 오로라', location: '호픈 외곽 오두막', region: '아이슬란드 동부', date: '2026-02-07',
      timeOfDay: 'night', weather: 'clear', temp: '-9°C', mood: '따뜻함',
      scene: 'auroraLake', ar: 4 / 3, seed: 307,
      title: '작은 창문과 두 번째 오로라',
      story: [
        '잠자리에 들기 전 커튼을 살짝 젖혔다가 소리도 없이 얼어붙었다. 숙소 지붕 위로 또 한 번 연두빛 파동이 조용히 흐르고 있었다.',
        '노란 전구가 켜진 오두막 창문과 하늘의 초록빛이 한 장면에 담겼다. 세상에서 가장 외로운 곳인데 이상하게 전혀 외롭지 않은 밤이었다.'
      ],
      notes: '실내 난방 덕분에 바로 몸 녹임 · 양고기 수프 최고',
      camera: '24mm · f/2.0 · 5s · ISO 1250', coords: '64.2539° N, 15.2082° W',
      tags: ['오두막', '오로라', '숙소']
    },
    {
      trip: '아이슬란드 오로라', location: '링로드 눈길', region: '아이슬란드 서부', date: '2026-02-08',
      timeOfDay: 'dawn', weather: 'snow', temp: '-4°C', mood: '집중',
      scene: 'trainWindow', ar: 16 / 10, seed: 308,
      title: '차창 밖으로 지나간 흰 여백',
      story: [
        '하늘과 들판이 같은 색으로 이어져 오직 길가의 노란 말뚝들만 방향을 알려 주었다. 라디오에서는 느린 아이슬란드 인디 포크가 잔잔히 흘렀다.',
        '말을 많이 하지 않아도 어색하지 않은 침묵을 좋아하게 된 여행이었다.'
      ],
      notes: '공항으로 돌아가는 2시간 드라이브 · 주유 완료',
      camera: '35mm · f/4.0 · 1/500s · ISO 200', coords: '64.1466° N, 21.9426° W',
      tags: ['드라이브', '설원', '여백']
    },

    // --- 4. 스위스 알프스 (Swiss Alps, Summer 2025) : 7 photos ---
    {
      trip: '알프스 능선', location: '그린델발트 피르스트', region: '스위스 베르너 오버란트', date: '2025-07-11',
      timeOfDay: 'morning', weather: 'clear', temp: '15°C', mood: '통쾌함',
      scene: 'snowPeak', ar: 16 / 10, seed: 401,
      title: '만년설을 마주 본 아침의 초원',
      story: [
        '곤돌라 문을 열고 나서자 도시에서 가져온 걱정이 통째로 증발하는 기분이었다. 짙푸른 하늘 아래 칼날 같은 설산이 눈앞에 거짓말처럼 펼쳐졌다.',
        '초록 풀밭 사이로 야생화가 알알이 피어 있고, 멀리서 소 목걸이 종소리가 바람을 타고 느긋하게 굴러왔다.'
      ],
      notes: '오전 8시 첫 곤돌라 탑승 · 자외선 차단제 수시로 덧바름',
      camera: '24mm · f/8.0 · 1/1000s · ISO 100', coords: '46.6606° N, 8.0537° E',
      tags: ['알프스', '초원', '하이킹']
    },
    {
      trip: '알프스 능선', location: '외시넨 호수', region: '스위스 칸더슈테크', date: '2025-07-12',
      timeOfDay: 'midday', weather: 'clear', temp: '17°C', mood: '청량함',
      scene: 'alpineLake', ar: 3 / 2, seed: 402,
      title: '잉크를 풀어 둔 듯한 빙하수',
      story: [
        '나무 사이로 첫 번째 물빛이 보였을 때 발걸음을 멈출 수밖에 없었다. 필터를 쓴 것처럼 맑은 옥색 물이 수직 절벽을 거울처럼 비추고 있었다.',
        '신발을 벗고 발끝만 담가 보았다. 3초 만에 얼얼해졌지만 햇살에 데워진 바위 위에 앉아 말리니 온몸이 가뿐했다.'
      ],
      notes: '왕복 3시간 트레일 · 물병은 산장 수도에서 리필',
      camera: '35mm · f/5.6 · 1/800s · ISO 100', coords: '46.4989° N, 7.7294° E',
      tags: ['호수', '빙하수', '트레킹']
    },
    {
      trip: '알프스 능선', location: '라우터브루넨 계곡', region: '스위스 인터라켄', date: '2025-07-12',
      timeOfDay: 'golden', weather: 'cloudy', temp: '16°C', mood: '동화 같은',
      scene: 'alpineLake', ar: 4 / 5, seed: 403,
      title: '절벽에서 흩어지는 72개의 폭포',
      story: [
        '양옆으로 수직 암벽이 솟아 있는 계곡에 들어서자, 위쪽에서 떨어진 물줄기가 바람에 흩날려 바닥에 닿기 전에 안개가 되었다.',
        '오후 늦은 햇빛이 절벽 틈으로 들어와 나무 지붕이 얹힌 샬레들과 초록 들판을 금빛으로 감싸 안았다.'
      ],
      notes: '마을에서 슈테헬베르크까지 평지 산책로 최고',
      camera: '50mm · f/4.0 · 1/400s · ISO 100', coords: '46.5935° N, 7.9091° E',
      tags: ['계곡', '샬레', '오후']
    },
    {
      trip: '알프스 능선', location: '체르마트 리펠제', region: '스위스 발레', date: '2025-07-13',
      timeOfDay: 'dawn', weather: 'clear', temp: '7°C', mood: '숙연함',
      scene: 'snowPeak', ar: 4 / 3, seed: 404,
      title: '붉게 타오른 마테호른의 꼭대기',
      story: [
        '첫 기차를 타고 올라온 보람이 있었다. 어둠이 아직 걷히지 않은 계곡 위로 마테호른의 동쪽 벽면만 먼저 불꽃처럼 붉어졌다.',
        '주변에 모여 있던 서너 명의 하이커들이 아무 말 없이 셔터 소리만 나눴다. 5분 뒤 그 붉은빛은 다시 은빛과 흰빛으로 식어갔다.'
      ],
      notes: '알펜글로우 5시 42분 · 얇은 경량 패딩 챙겨서 다행',
      camera: '50mm · f/5.6 · 1/250s · ISO 200', coords: '45.9830° N, 7.7623° E',
      tags: ['마테호른', '일출', '반영']
    },
    {
      trip: '알프스 능선', location: '파노라마 열차 창가', region: '스위스 베르니나', date: '2025-07-14',
      timeOfDay: 'midday', weather: 'rain', temp: '12°C', mood: '사색',
      scene: 'trainWindow', ar: 16 / 10, seed: 405,
      title: '빗방울이 그려 준 풍경 액자',
      story: [
        '갑작스러운 소나기에 산행 대신 빨간 기차에 올랐다. 둥근 터널을 빠져나올 때마다 젖은 전나무 숲과 구름 걸린 산허리가 번갈아 흘러갔다.',
        '유리창에 붙은 빗방울 너머로 아코디언 같은 산맥이 펼쳐졌다. 목적지보다 이동 자체가 더 좋아질 때가 분명 있다.'
      ],
      notes: '오른쪽 좌석이 호수 전망 · 텀블러에 따뜻한 홍차',
      camera: '35mm · f/2.8 · 1/320s · ISO 400', coords: '46.4086° N, 10.0258° E',
      tags: ['기차여행', '비', '창가']
    },
    {
      trip: '알프스 능선', location: '뮈렌 마을 벤치', region: '스위스 융프라우', date: '2025-07-14',
      timeOfDay: 'sunset', weather: 'mist', temp: '11°C', mood: '포근함',
      scene: 'snowPeak', ar: 1 / 1, seed: 406,
      title: '구름을 목에 두른 작은 산골 마을',
      story: [
        '차가 다니지 않는 조용한 마을. 비가 그친 뒤 계곡 아래에서 흰 구름이 천천히 기어 올라와 나무 발코니 난간에 걸렸다.',
        '창문마다 제라늄 꽃 화분이 줄지어 놓여 있고, 어디선가 버터 냄새와 장작 타는 향이 섞여 풍겨 왔다.'
      ],
      notes: '해 질 무렵 7시 40분 · 동네 마트에서 치즈와 바게트',
      camera: '35mm · f/2.8 · 1/200s · ISO 400', coords: '46.5594° N, 7.8920° E',
      tags: ['산골마을', '안개', '저녁']
    },
    {
      trip: '알프스 능선', location: '브렌츠 호수 캠프', region: '스위스 브리엔츠', date: '2025-07-15',
      timeOfDay: 'night', weather: 'clear', temp: '13°C', mood: '행복함',
      scene: 'campfireNight', ar: 4 / 3, seed: 407,
      title: '호수 옆 작은 모닥불과 별자리',
      story: [
        '여행의 마지막 밤, 장작이 타닥거리는 소리를 들으며 호숫가에 앉았다. 구름 한 점 없는 하늘에 별들이 너무 촘촘해서 오히려 낯설었다.',
        '불꽃이 꺼져 갈 즈음 하늘을 향해 고개를 젖혔다. 올해 중에 가장 크게 웃고 가장 깊게 숨을 쉰 일주일이었다.'
      ],
      notes: '잔불 완전히 정리 · 밤공기 선선함',
      camera: '24mm · f/2.0 · 2.5s · ISO 1600', coords: '46.7276° N, 7.9813° E',
      tags: ['캠핑', '모닥불', '별']
    },

    // --- 5. 아말피 해안 (Amalfi Coast, Spring 2025) : 7 photos ---
    {
      trip: '아말피와 레몬빛', location: '포지타노 언덕길', region: '이탈리아 캄파니아', date: '2025-05-03',
      timeOfDay: 'golden', weather: 'clear', temp: '22°C', mood: '낭만적',
      scene: 'coastalTerrace', ar: 4 / 5, seed: 501,
      title: '절벽에 기대어 쌓은 파스텔 집들',
      story: [
        '가파른 계단을 오르다 숨을 고르며 뒤를 돌아보았다. 살구색, 테라코타, 레몬색 지붕들이 바다를 향해 계단처럼 쏟아져 내리고 있었다.',
        '오후 다섯 시의 햇살이 지중해 수면 위에 수천 개의 은빛 조각을 띄웠다. 담벼락마다 부겐빌레아 꽃이 바람에 흔들렸다.'
      ],
      notes: '해변에서 위로 올라가는 계단 약 30분 · 레몬 샤베트 최고',
      camera: '35mm · f/5.6 · 1/640s · ISO 100', coords: '40.6281° N, 14.4850° E',
      tags: ['포지타노', '절벽마을', '지중해']
    },
    {
      trip: '아말피와 레몬빛', location: '라벨로 빌라 테라스', region: '이탈리아 라벨로', date: '2025-05-04',
      timeOfDay: 'morning', weather: 'clear', temp: '20°C', mood: '우아함',
      scene: 'coastalTerrace', ar: 16 / 10, seed: 502,
      title: '하늘과 바다가 맞닿은 무한의 난간',
      story: [
        '아침 햇살이 번지는 테라스에 기대어 아래를 내려다보니 레몬 과수원과 짙푸른 만이 한 폭의 그림처럼 펼쳐져 있었다.',
        '어디서나 멀리 교회의 종소리와 에스프레소 머신 스팀 소리가 어우러져 들렸다. 아무것도 하지 않고 한 시간을 앉아 있었다.'
      ],
      notes: '오전 9시 입장 직후가 가장 고요함',
      camera: '28mm · f/8.0 · 1/800s · ISO 100', coords: '40.6489° N, 14.6119° E',
      tags: ['테라스', '아침', '레몬']
    },
    {
      trip: '아말피와 레몬빛', location: '아말피 작은 항구', region: '이탈리아 아말피', date: '2025-05-04',
      timeOfDay: 'midday', weather: 'clear', temp: '24°C', mood: '활기참',
      scene: 'stoneHarbor', ar: 3 / 2, seed: 503,
      title: '정오의 햇볕 아래 매인 흰 요트들',
      story: [
        '항구 방파제 끝까지 걸어 나가니 물빛이 짙은 코발트색으로 바뀌었다. 크고 작은 배들이 정박한 채 햇살에 반짝이는 물결 위에서 춤을 추었다.',
        '옆 벤치의 현지 노인 두 분이 큰 손짓을 하며 웃고 계셨다. 말은 알아듣지 못했지만 그 리듬만 들어도 기분이 좋아졌다.'
      ],
      notes: '젤라토(피스타치오+레몬) 한 컵 · 선글라스 필수',
      camera: '50mm · f/4.0 · 1/1250s · ISO 100', coords: '40.6340° N, 14.6027° E',
      tags: ['항구', '요트', '여름날씨']
    },
    {
      trip: '아말피와 레몬빛', location: '아트라니 아치 아래', region: '이탈리아 아트라니', date: '2025-05-05',
      timeOfDay: 'sunset', weather: 'clear', temp: '21°C', mood: '친밀함',
      scene: 'coffeeTerrace', ar: 4 / 3, seed: 504,
      title: '작은 광장 카페의 늦은 에스프레소',
      story: [
        '아말피 바로 옆, 걸어서 십 분이면 닿는 작은 마을 아트라니. 분수대 옆 철제 테이블에 앉아 노을이 벽돌색 벽을 적시는 걸 지켜보았다.',
        '찻잔 아래에 놓인 종이 냅킨이 바닷바람에 팔랑거렸다. 이 순간을 병에 담아 갈 수 있다면 얼마나 좋을까.'
      ],
      notes: '관광객이 적고 조용함 · 식전 아페리티보 최고',
      camera: '35mm · f/2.8 · 1/400s · ISO 200', coords: '40.6368° N, 14.6087° E',
      tags: ['광장', '카페', '노을']
    },
    {
      trip: '아말피와 레몬빛', location: '신들의 길 능선', region: '이탈리아 프라이아노', date: '2025-05-06',
      timeOfDay: 'morning', weather: 'wind', temp: '19°C', mood: '시원함',
      scene: 'flowerField', ar: 16 / 10, seed: 505,
      title: '바다 위 500미터의 들꽃 산책로',
      story: [
        '발아래로 까마득한 수평선을 두고 산허리를 따라 걷는 기분은 말로 설명하기 어렵다. 로즈마리와 들꽃 향이 바람에 실려 코끝을 스쳤다.',
        '길모퉁이를 돌 때마다 카프리섬의 실루엣이 안개 너머로 조금씩 더 또렷해졌다.'
      ],
      notes: '보메라노 출발 약 3시간 코스 · 물 1.5L 지참',
      camera: '24mm · f/8.0 · 1/800s · ISO 100', coords: '40.6256° N, 14.5446° E',
      tags: ['트레킹', '들꽃', '해안선']
    },
    {
      trip: '아말피와 레몬빛', location: '카프리섬 페리 갑판', region: '티레니아해', date: '2025-05-06',
      timeOfDay: 'bluehour', weather: 'clear', temp: '18°C', mood: '설렘',
      scene: 'volcanicCoast', ar: 1 / 1, seed: 506,
      title: '배 뒤로 멀어지는 불빛의 띠',
      story: [
        '마지막 페리 갑판 난간에 기대어 서니 아말피의 절벽 불빛들이 목걸이처럼 수평선 위에 길게 걸렸다.',
        '바람은 조금 찼지만 파도 소리와 엔진 울림이 묘하게 마음을 편안하게 해 주었다.'
      ],
      notes: '18시 35분 마지막 배 · 얇은 니트 가디건 필수',
      camera: '35mm · f/2.0 · 1/100s · ISO 800', coords: '40.5532° N, 14.2222° E',
      tags: ['페리', '블루아워', '야경']
    },
    {
      trip: '아말피와 레몬빛', location: '소렌토 밤 골목', region: '이탈리아 소렌토', date: '2025-05-07',
      timeOfDay: 'night', weather: 'clear', temp: '17°C', mood: '달콤함',
      scene: 'lanternAlley', ar: 4 / 5, seed: 507,
      title: '오렌지빛 가로등 아래 레몬 향',
      story: [
        '식사를 마치고 천천히 숙소로 걸어가는 길. 가게 셔터가 반쯤 내려간 조용한 골목에 레몬 리큐어와 구운 마늘 향이 희미하게 남아 있었다.',
        '바닥에 비친 따뜻한 불빛을 밟으며 이번 여행에서 찍은 사진들을 한 장씩 다시 넘겨 보았다.'
      ],
      notes: '골목 끝 빵집에서 내일 아침 크루아상 예약',
      camera: '35mm · f/1.8 · 1/60s · ISO 1250', coords: '40.6263° N, 14.3758° E',
      tags: ['밤산책', '골목', '소렌토']
    },

    // --- 6. 모로코 사막 (Morocco, Autumn 2024) : 7 photos ---
    {
      trip: '모로코 모래언덕', location: '메르주가 에르그 셰비', region: '사하라 사막', date: '2024-10-12',
      timeOfDay: 'sunset', weather: 'clear', temp: '27°C', mood: '아득함',
      scene: 'desertDune', ar: 16 / 10, seed: 601,
      title: '칼날처럼 갈라진 빛과 그림자의 능선',
      story: [
        '해가 기울기 시작하자 모래의 색깔이 금빛에서 주황빛으로, 다시 짙은 구릿빛으로 변해 갔다. 능선 하나를 경계로 한쪽은 뜨겁고 반대쪽은 차가운 보랏빛 그림자가 졌다.',
        '발을 디딜 때마다 푹신한 모래가 발목까지 파고들며 아무런 소리도 내지 않고 나를 받아 주었다.'
      ],
      notes: '맨발로 모래 능선 오르기 · 카메라 틈새 모래 방어 필수',
      camera: '50mm · f/8.0 · 1/500s · ISO 100', coords: '31.1489° N, 3.9721° W',
      tags: ['사하라', '사막', '노을']
    },
    {
      trip: '모로코 모래언덕', location: '사막 캠프 밤하늘', region: '메르주가', date: '2024-10-12',
      timeOfDay: 'night', weather: 'clear', temp: '14°C', mood: '무한함',
      scene: 'desertNight', ar: 3 / 2, seed: 602,
      title: '은하수가 모래에 닿을 것 같은 밤',
      story: [
        '저녁 식사 뒤 모닥불이 잦아들자 누군가 캠프의 모든 전등을 껐다. 순간 숨이 멎을 만큼 방대한 별무리가 머리 위를 덮었다.',
        '모래 위에 담요를 깔고 누워 두 시간 넘게 하늘만 올려다봤다. 별똥별 세 개를 보았지만 소원은 끝내 하나만 빌었다.'
      ],
      notes: '일교차가 커서 밤엔 기온 급강하 · 플리스 착용',
      camera: '20mm · f/1.8 · 10s · ISO 1600', coords: '31.1320° N, 3.9610° W',
      tags: ['은하수', '캠프', '밤']
    },
    {
      trip: '모로코 모래언덕', location: '에르그 셰비 일출', region: '사하라 동부', date: '2024-10-13',
      timeOfDay: 'dawn', weather: 'wind', temp: '12°C', mood: '고요함',
      scene: 'desertDune', ar: 4 / 3, seed: 603,
      title: '바람이 새로 그려 놓은 아침 무늬',
      story: [
        '어제 찍었던 발자국이 밤새 바람에 말끔히 지워져 있었다. 누구도 지나지 않은 모래 물결 위로 첫 햇살이 가늘게 내려앉았다.',
        '사막의 아침은 기묘할 정도로 조용하다. 귀가 먹먹할 만큼 깊은 정적 속에서 멀리 낙타 방울 소리만 한 번 울렸다.'
      ],
      notes: '오전 6시 50분 일출 · 민트티가 따뜻한 아침',
      camera: '35mm · f/5.6 · 1/320s · ISO 100', coords: '31.1495° N, 3.9748° W',
      tags: ['일출', '모래무늬', '바람']
    },
    {
      trip: '모로코 모래언덕', location: '마라케시 리아드 중정', region: '모로코 마라케시', date: '2024-10-14',
      timeOfDay: 'midday', weather: 'clear', temp: '29°C', mood: '시원한 휴식',
      scene: 'medinaArch', ar: 4 / 5, seed: 604,
      title: '아치 사이로 떨어진 한 줌의 오후 빛',
      story: [
        '시끌벅적한 메디나 골목에서 무거운 나무 문을 닫는 순간, 다른 세계로 건너왔다. 물소리가 잔잔한 작은 분수와 타일 벽, 그리고 높은 하늘로 열린 네모난 창.',
        '오렌지 나무 그늘 아래에 앉아 달콤한 민트티를 따랐다. 높은 주전자에서 떨어지는 차 줄기가 햇빛에 반짝였다.'
      ],
      notes: '체크인 후 2시간 낮잠 · 젤리지 타일 색감이 예술',
      camera: '28mm · f/4.0 · 1/500s · ISO 100', coords: '31.6295° N, 7.9811° W',
      tags: ['리아드', '아치', '민트티']
    },
    {
      trip: '모로코 모래언덕', location: '다데스 협곡 전망대', region: '아틀라스 산맥', date: '2024-10-15',
      timeOfDay: 'golden', weather: 'cloudy', temp: '21°C', mood: '웅장함',
      scene: 'desertDune', ar: 16 / 10, seed: 605,
      title: '붉은 바위 사이로 굽이치는 길',
      story: [
        '사막을 지나 산맥으로 향하는 길은 매 커브마다 영화 장면 같았다. 붉은 흙빛 절벽과 초록 야자수 오아시스의 대비가 믿어지지 않을 만큼 강렬했다.',
        '도로 옆 찻집 테라스에서 잠시 쉬어가며 굽이진 아래쪽 길을 오래 내려다보았다.'
      ],
      notes: '구불구불한 도로 멀미약 대비 · 16시 빛이 최고',
      camera: '35mm · f/8.0 · 1/640s · ISO 100', coords: '31.4718° N, 5.9592° W',
      tags: ['협곡', '오아시스', '아틀라스']
    },
    {
      trip: '모로코 모래언덕', location: '페스 메디나 옥상', region: '모로코 페스', date: '2024-10-16',
      timeOfDay: 'sunset', weather: 'mist', temp: '23°C', mood: '이국적',
      scene: 'medinaArch', ar: 1 / 1, seed: 606,
      title: '천 개의 지붕 위로 번진 저녁의 기도 소리',
      story: [
        '미로 같은 골목을 지나 옥상으로 올라오니, 연분홍 안개 속에 수천 개의 흙빛 옥상과 첨탑들이 끝없이 이어져 있었다.',
        '해가 넘어가는 순간 도시 곳곳에서 아잔 소리가 겹겹이 울려 퍼지며 공기를 떨게 했다. 이상하리만큼 마음이 차분해졌다.'
      ],
      notes: '구글 지도보다 골목 표지판과 눈썰미가 정확함',
      camera: '50mm · f/4.0 · 1/250s · ISO 200', coords: '34.0639° N, 4.9778° W',
      tags: ['페스', '옥상', '해질녘']
    },
    {
      trip: '모로코 모래언덕', location: '쉐프샤우엔 파란 계단', region: '모로코 리프 산맥', date: '2024-10-17',
      timeOfDay: 'morning', weather: 'clear', temp: '19°C', mood: '맑고 가벼움',
      scene: 'medinaArch', ar: 4 / 5, seed: 607,
      title: '고양이와 하늘색 골목의 아침',
      story: [
        '온 동네가 하늘색, 남색, 코발트빛으로 칠해져 있어 걸음걸음이 바닷속을 유영하는 기분이었다.',
        '햇빛이 닿는 계단 한 켠에 웅크리고 자는 삼색 고양이 옆을 발소리 죽여 지나갔다. 벽에 걸린 작은 화분마다 선홍빛 꽃이 피어 있었다.'
      ],
      notes: '오전 8시 이전 촬영이 가장 자연스러움',
      camera: '35mm · f/2.8 · 1/800s · ISO 100', coords: '35.1688° N, 5.2636° W',
      tags: ['파란골목', '아침', '고양이']
    },

    // --- 7. 리스본·포르투 (Lisbon & Porto, Spring 2024) : 8 photos ---
    {
      trip: '포르투갈 노란 트램', location: '알파마 28번 트램길', region: '포르투갈 리스본', date: '2024-05-20',
      timeOfDay: 'morning', weather: 'clear', temp: '19°C', mood: '경쾌함',
      scene: 'lisbonTram', ar: 4 / 5, seed: 701,
      title: '종소리를 울리며 올라오는 노란 전차',
      story: [
        '돌바닥 언덕길에 전깃줄 그림자가 길게 늘어졌다. 모퉁이 저쪽에서 익숙한 땡땡거리는 종소리가 들리더니 낡은 노란 트램이 천천히 고개를 내밀었다.',
        '타일 벽면을 스칠 듯 지나가는 속도가 어찌나 다정한지, 나도 모르게 걸음을 멈추고 손을 흔들 뻔했다.'
      ],
      notes: '포르타스 두 솔 전망대 근처 언덕 · 아침 일찍 탑승',
      camera: '35mm · f/4.0 · 1/500s · ISO 100', coords: '38.7117° N, 9.1303° W',
      tags: ['트램', '리스본', '골목']
    },
    {
      trip: '포르투갈 노란 트램', location: '포르타스 두 솔 전망대', region: '리스본 알파마', date: '2024-05-20',
      timeOfDay: 'golden', weather: 'clear', temp: '22°C', mood: '느긋함',
      scene: 'lisbonTram', ar: 16 / 10, seed: 702,
      title: '붉은 기와지붕과 타구스강의 오후',
      story: [
        '온통 테라코타빛 지붕들이 강물을 향해 물결치듯 내려가고 있었다. 멀리 25 de Abril 다리 아래로 흰 요트 한 척이 느리게 미끄러졌다.',
        '에그타르트 두 개를 종이봉투에 담아 계단에 앉았다. 계피 가루가 바삭한 껍질 위에 흩어지며 따뜻한 커피와 완벽하게 어울렸다.'
      ],
      notes: '파스텔 데 나타는 갓 구운 걸로 구입 · 17시 빛 최고',
      camera: '28mm · f/5.6 · 1/800s · ISO 100', coords: '38.7124° N, 9.1286° W',
      tags: ['전망대', '지붕', '에그타르트']
    },
    {
      trip: '포르투갈 노란 트램', location: '포르투 동 루이스 다리', region: '포르투갈 포르투', date: '2024-05-21',
      timeOfDay: 'sunset', weather: 'cloudy', temp: '18°C', mood: '벅찬 낭만',
      scene: 'stoneHarbor', ar: 3 / 2, seed: 703,
      title: '강물 위 철교를 적시는 구릿빛 해',
      story: [
        '다리 위층에 서서 두오로강 양안의 알록달록한 집들을 바라보았다. 해가 대서양 쪽으로 내려앉자 강물이 통째로 황금빛 띠가 되었다.',
        '기타를 치는 버스커의 선율이 바람에 실려 왔다. 옆에 서 있던 낯선 여행자와 말없이 미소를 나눴다.'
      ],
      notes: '모루 정원 잔디밭에서 일몰 감상 · 바람막이 필수',
      camera: '35mm · f/4.0 · 1/320s · ISO 200', coords: '41.1399° N, 8.6095° W',
      tags: ['포르투', '일몰', '강변']
    },
    {
      trip: '포르투갈 노란 트램', location: '리베이라 강변 카페', region: '포르투갈 포르투', date: '2024-05-22',
      timeOfDay: 'morning', weather: 'rain', temp: '16°C', mood: '차분함',
      scene: 'coffeeTerrace', ar: 4 / 3, seed: 704,
      title: '차양 아래 빗소리와 갈랑 한 잔',
      story: [
        '아침부터 부슬비가 내려 천막 아래 작은 테이블에 자리를 잡았다. 젖은 화강암 바닥이 회색빛으로 반짝이고 강 위로 갈매기들이 낮게 날았다.',
        '유리잔에 담긴 따뜻한 밀크커피를 한 모금 마시니 비 오는 날의 포르투가 맑은 날보다 오히려 더 깊게 다가왔다.'
      ],
      notes: '노란 유리컵 갈랑과 토스타 미스타 주문',
      camera: '50mm · f/2.0 · 1/200s · ISO 400', coords: '41.1408° N, 8.6130° W',
      tags: ['카페', '비', '강변']
    },
    {
      trip: '포르투갈 노란 트램', location: '상벤투역 앞 광장', region: '포르투갈 포르투', date: '2024-05-22',
      timeOfDay: 'bluehour', weather: 'rain', temp: '15°C', mood: '영화 같은',
      scene: 'lanternAlley', ar: 4 / 5, seed: 705,
      title: '푸른 타일과 빗길의 자동차 전조등',
      story: [
        '하늘은 짙은 남색으로 식어 가고, 역사 내부의 아줄레주 타일은 따뜻한 조명 아래 더욱 선명한 코발트빛을 띠었다.',
        '우산을 접고 서서 건너편 오래된 건물 창문마다 하나씩 불이 들어오는 순간을 가만히 기다렸다.'
      ],
      notes: '19시 50분쯤 가장 아름다운 블루아워',
      camera: '35mm · f/2.0 · 1/80s · ISO 800', coords: '41.1456° N, 8.6105° W',
      tags: ['아줄레주', '블루아워', '역']
    },
    {
      trip: '포르투갈 노란 트램', location: '신트라 숲속 언덕', region: '포르투갈 신트라', date: '2024-05-23',
      timeOfDay: 'dawn', weather: 'mist', temp: '13°C', mood: '몽환적',
      scene: 'mistyForest', ar: 4 / 3, seed: 706,
      title: '안개가 삼킨 이끼 낀 돌계단',
      story: [
        '아침 기차에서 내리자마자 짙은 해무가 숲을 감싸고 있었다. 앞이 십 미터도 잘 보이지 않는 계단을 오르는데 오래된 동화책 속으로 들어온 기분이었다.',
        '나뭇잎 끝에서 떨어진 물방울이 이마를 톡 건드리고 지나갔다.'
      ],
      notes: '리스본 로시우역에서 40분 · 아침이 압도적으로 고요',
      camera: '35mm · f/2.8 · 1/125s · ISO 640', coords: '38.7979° N, 9.3906° W',
      tags: ['신트라', '안개', '숲']
    },
    {
      trip: '포르투갈 노란 트램', location: '호카 곶 등대', region: '포르투갈 대서양', date: '2024-05-23',
      timeOfDay: 'golden', weather: 'wind', temp: '16°C', mood: '시원한 해방감',
      scene: 'volcanicCoast', ar: 16 / 10, seed: 707,
      title: '땅이 끝나고 바다가 시작되는 곳',
      story: [
        '유라시아 대륙의 맨 서쪽 끝. 머리카락이 정신없이 흩날릴 만큼 세찬 바람 속에서 끝없는 대서양 수평선을 바라봤다.',
        '붉은 지붕의 등대 뒤로 펼쳐진 구름과 파도가 왠지 모르게 마음속 묵은 먼지를 깨끗이 씻어 주었다.'
      ],
      notes: '체감온도 낮음 · 바람막이 지퍼 꼭 올리기',
      camera: '24mm · f/5.6 · 1/1000s · ISO 100', coords: '38.7804° N, 9.4989° W',
      tags: ['대서양', '등대', '바람']
    },
    {
      trip: '포르투갈 노란 트램', location: '바이샤 야간 테라스', region: '포르투갈 리스본', date: '2024-05-24',
      timeOfDay: 'night', weather: 'clear', temp: '16°C', mood: '여운',
      scene: 'coffeeTerrace', ar: 1 / 1, seed: 708,
      title: '마지막 포트와인과 골목의 전구들',
      story: [
        '여행의 마지막 밤을 그냥 보내기 아쉬워 작은 골목 테라스에 자리를 잡았다. 진하고 달콤한 루비 포트와인 한 잔에 긴 하루가 천천히 녹아내렸다.',
        '머리 위로 매달린 작은 전구들이 바람에 흔들리며 내 그림자를 돌바닥에 살짝 흔들어 놓았다.'
      ],
      notes: '10년 숙성 타우니 포트 한 잔 · 공항행 07:30 버스 예약',
      camera: '35mm · f/1.8 · 1/50s · ISO 1600', coords: '38.7107° N, 9.1369° W',
      tags: ['와인', '밤', '리스본']
    },

    // --- 8. 노르웨이 피오르 (Norway Fjords, Summer 2024) : 7 photos ---
    {
      trip: '노르웨이 피오르', location: '게이랑에르 피오르', region: '노르웨이 뫼레오그롬스달', date: '2024-06-21',
      timeOfDay: 'dawn', weather: 'mist', temp: '10°C', mood: '압도적 고요',
      scene: 'fjordCliff', ar: 16 / 10, seed: 801,
      title: '백야의 안개가 내려앉은 깊은 물길',
      story: [
        '새벽 세 시 반인데도 하늘은 이미 연한 푸른빛이었다. 유람선이나 관광객이 전혀 없는 피오르 수면이 거대한 검은 유리처럼 가만히 누워 있었다.',
        '양쪽 절벽을 타고 흘러내리는 실 같은 폭포들이 밤새 바람과 함께 노래하고 있었다.'
      ],
      notes: '하지 백야 기간 · 새벽 4시 전후가 가장 비현실적',
      camera: '24mm · f/5.6 · 1/200s · ISO 200', coords: '62.1008° N, 7.2059° E',
      tags: ['피오르', '백야', '안개']
    },
    {
      trip: '노르웨이 피오르', location: '로포텐 레이네 마을', region: '노르웨이 북부', date: '2024-06-22',
      timeOfDay: 'golden', weather: 'clear', temp: '13°C', mood: '꿈결 같은',
      scene: 'stoneHarbor', ar: 3 / 2, seed: 802,
      title: '밤 11시에 아직 지지 않은 햇살',
      story: [
        '손목시계는 밤 열한 시를 가리키는데 바깥은 오후 다섯 시처럼 눈부셨다. 뾰족한 화강암 봉우리 아래 붉은 목조 집(로르부)들이 맑은 물 위에 두 배로 비쳤다.',
        '잠이 오지 않아 부두 끝까지 걸어 나가 두 시간 넘게 수평선이 주황빛에서 분홍빛으로 스치는 걸 바라봤다.'
      ],
      notes: '자정 해가 산 뒤로 잠깐 숨음 · 안대 필수',
      camera: '35mm · f/5.6 · 1/400s · ISO 100', coords: '67.9324° N, 13.0897° E',
      tags: ['로포텐', '자정태양', '마을']
    },
    {
      trip: '노르웨이 피오르', location: '프레이케스톨렌 절벽', region: '노르웨이 로갈란', date: '2024-06-23',
      timeOfDay: 'midday', weather: 'cloudy', temp: '14°C', mood: '아찔함',
      scene: 'fjordCliff', ar: 4 / 5, seed: 803,
      title: '604미터 아래로 열린 파란 심연',
      story: [
        '바위 모서리에 바짝 다가가 앉으니 다리 끝이 찌릿했다. 발아래 뤼세피오르의 짙은 물길 위로 장난감처럼 작은 배 한 척이 흰 꼬리를 끌고 지나갔다.',
        '두꺼운 구름이 느리게 걷히며 수면 한가운데 동그란 햇빛 얼룩을 선물해 주었다.'
      ],
      notes: '왕복 4시간 산행 · 샌드위치 도시락 지참',
      camera: '24mm · f/8.0 · 1/640s · ISO 100', coords: '58.9864° N, 6.1904° E',
      tags: ['절벽', '하이킹', '피오르']
    },
    {
      trip: '노르웨이 피오르', location: '플롬 산악열차 구간', region: '노르웨이 아우르란', date: '2024-06-24',
      timeOfDay: 'morning', weather: 'rain', temp: '11°C', mood: '모험심',
      scene: 'trainWindow', ar: 16 / 10, seed: 804,
      title: '안개와 폭포 사이로 오르는 초록 기차',
      story: [
        '창문을 조금 내리니 얼음처럼 차가운 물보라가 얼굴을 적셨다. 철길 바로 옆으로 하얀 계곡물이 굉음을 내며 쏟아져 내리고 있었다.',
        '고도가 올라갈수록 나무는 작아지고 잔설이 남은 산봉우리가 구름 사이에서 고개를 내밀었다.'
      ],
      notes: '좌석 왼쪽/오른쪽 모두 멋진 풍경 · 우비 챙김',
      camera: '35mm · f/4.0 · 1/250s · ISO 400', coords: '60.8629° N, 7.1144° E',
      tags: ['기차', '폭포', '플롬']
    },
    {
      trip: '노르웨이 피오르', location: '함뇌이 다리 위', region: '노르웨이 로포텐', date: '2024-06-24',
      timeOfDay: 'bluehour', weather: 'clear', temp: '9°C', mood: '순수함',
      scene: 'dawnSummit', ar: 3 / 2, seed: 805,
      title: '분홍 하늘을 안고 잠든 북극의 봉우리',
      story: [
        '새벽 한 시. 밤이라고 부르기엔 너무 밝고 아침이라고 부르기엔 너무 고요한 시간이었다.',
        '바닷물 냄새가 깨끗했고, 멀리 갈매기 두 마리가 나란히 하늘을 가르며 날아갔다.'
      ],
      notes: '셔터를 천천히 열면 파도가 비단처럼 번짐',
      camera: '50mm · f/5.6 · 1/125s · ISO 200', coords: '67.9437° N, 13.1288° E',
      tags: ['북극권', '새벽', '바다']
    },
    {
      trip: '노르웨이 피오르', location: '베르겐 브뤼겐 목조 골목', region: '노르웨이 베르겐', date: '2024-06-25',
      timeOfDay: 'sunset', weather: 'rain', temp: '13°C', mood: '정겨움',
      scene: 'lisbonTram', ar: 4 / 3, seed: 806,
      title: '비 개인 뒤 기울어진 나무집의 색깔',
      story: [
        '일 년에 이백 일이 넘게 비가 온다는 항구 도시. 막 비가 그친 직후라 붉고 노란 목조 벽면이 젖어 유난히 생생했다.',
        '좁은 나무 판자 골목 안으로 들어서니 오래된 나무 냄새와 갓 구운 시나몬 롤 냄새가 섞여 났다.'
      ],
      notes: '시장 안쪽 카페에서 따뜻한 어묵 수프 · 우산 상시 휴대',
      camera: '35mm · f/2.8 · 1/200s · ISO 400', coords: '60.3976° N, 5.3245° E',
      tags: ['베르겐', '목조건물', '항구']
    },
    {
      trip: '노르웨이 피오르', location: '피오르 호숫가 귀가 전', region: '노르웨이 오슬로 근교', date: '2024-06-26',
      timeOfDay: 'night', weather: 'clear', temp: '12°C', mood: '충만함',
      scene: 'campfireNight', ar: 1 / 1, seed: 807,
      title: '여름의 끝자락에서 접은 지도',
      story: [
        '여행 내내 들고 다닌 낡은 종이 지도를 펼쳐 모서리를 다시 접었다. 젖었다 마른 자국과 볼펜으로 동그라미 친 카페 이름들이 얼룩처럼 남아 있었다.',
        '장작불이 작게 타오르는 동안 다음 여행은 어느 계절, 어느 하늘 아래가 될지 혼자 즐겁게 상상해 보았다.'
      ],
      notes: '사진 정리 및 일기 마무리 · 다음 계절을 기대하며',
      camera: '35mm · f/2.0 · 1/60s · ISO 800', coords: '59.9139° N, 10.7522° E',
      tags: ['모닥불', '여행기록', '마무리']
    }
  ];

  // Expand RAW_ENTRIES into 60 complete records with clean metadata and IDs
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var TIME_LABELS = {
    dawn: '새벽',
    morning: '아침',
    midday: '한낮',
    golden: '황금시간',
    sunset: '노을',
    bluehour: '블루아워',
    night: '밤'
  };
  var WEATHER_LABELS = {
    clear: '맑음',
    cloudy: '구름 조금',
    mist: '안개',
    rain: '비',
    snow: '눈',
    wind: '바람'
  };

  function formatKoreanDate(iso) {
    var parts = iso.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    var dt = new Date(y, m - 1, d);
    return y + '년 ' + m + '월 ' + d + '일 (' + WEEKDAYS[dt.getDay()] + ')';
  }

  function formatShortDate(iso) {
    var parts = iso.split('-');
    return parseInt(parts[1], 10) + '.' + parseInt(parts[2], 10);
  }

  var ENTRIES = RAW_ENTRIES.map(function (item, idx) {
    return {
      id: 'p' + String(idx + 1).padStart(2, '0'),
      originalIndex: idx,
      trip: item.trip,
      location: item.location,
      region: item.region,
      date: item.date,
      dateLabel: formatKoreanDate(item.date),
      shortDate: formatShortDate(item.date),
      timeOfDay: item.timeOfDay,
      timeLabel: TIME_LABELS[item.timeOfDay] || item.timeOfDay,
      weather: item.weather,
      weatherLabel: WEATHER_LABELS[item.weather] || item.weather,
      temp: item.temp,
      mood: item.mood,
      scene: item.scene,
      ar: item.ar,
      seed: item.seed,
      title: item.title,
      excerpt: item.story[0],
      story: item.story,
      notes: item.notes,
      camera: item.camera,
      coords: item.coords,
      tags: item.tags,
      liked: idx % 9 === 0 || idx === 2 || idx === 16 || idx === 38
    };
  });

  // Sort helper for diary chronological view (most recent first)
  var DIARY_ORDER = ENTRIES.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.originalIndex - a.originalIndex;
  }).map(function (e) { return e.id; });

  root.Yeojung = root.Yeojung || {};
  root.Yeojung.data = {
    ENTRIES: ENTRIES,
    DIARY_ORDER: DIARY_ORDER,
    TIME_LABELS: TIME_LABELS,
    WEATHER_LABELS: WEATHER_LABELS
  };
})(window);
