/* Core Launcher Dataset — 48 Original Fictional PC Games, Download Queue, Friends, Patch Notes */
(function () {
  'use strict';

  const GAMES = [
    {
      id: 'g01',
      code: 'AV-001',
      title: '잿빛 선봉대',
      enTitle: 'ASHEN VANGUARD',
      studio: '크레이터 포지',
      year: 2025,
      genre: '전술 RPG',
      status: 'installed',
      sizeGb: 46.8,
      playtimeHrs: 142.5,
      lastPlayed: '오늘',
      version: 'v2.4.1',
      rating: 92,
      achievements: { unlocked: 38, total: 45 },
      tags: ['턴제', '다크 판타지', '부대 편성'],
      tagline: '재가 내리는 요새 도시의 마지막 수비대를 지휘하는 고난도 턴제 전술 RPG.',
      description:
        '화산재로 하늘이 닫힌 북부 성채 아셴하임에서 7인 소대를 편성해 40일간의 포위를 버텨 내야 합니다. 무기의 내구도와 병사들의 피로도, 제한된 등불 연료까지 전술 자원으로 작동하며, 모든 전투 지형은 포격과 붕괴로 영구히 변형됩니다.',
      specs: {
        min: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 50GB',
        rec: 'CPU 8코어 3.8GHz · RAM 32GB · VRAM 12GB · NVMe 50GB'
      }
    },
    {
      id: 'g02',
      code: 'OS-002',
      title: '오르비탈 샐비지 94',
      enTitle: "ORBITAL SALVAGE '94",
      studio: '케플러 공작소',
      year: 2024,
      genre: '시뮬레이션',
      status: 'update',
      sizeGb: 18.4,
      playtimeHrs: 88.0,
      lastPlayed: '어제',
      version: 'v1.9.0',
      rating: 89,
      achievements: { unlocked: 29, total: 36 },
      tags: ['우주', '물리 해체', '하드 SF'],
      tagline: '저궤도 폐기 위성과 낡은 정거장을 절단·회수하는 무중력 해체 시뮬레이터.',
      description:
        '1994년 대체 역사 속 궤도 철거반이 되어 압력 격실을 감압하고, 방사성 냉각 파이프를 분리해 고철을 수익화합니다. 절단 토치의 반동 하나까지 뉴턴 역학으로 계산되어, 작은 실수가 연쇄 회전 사고로 이어집니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 20GB',
        rec: 'CPU 6코어 3.6GHz · RAM 16GB · VRAM 8GB · SSD 20GB'
      }
    },
    {
      id: 'g03',
      code: 'KW-003',
      title: '가마터의 연대기',
      enTitle: 'KILNWORKS 1892',
      studio: '적벽돌 스튜디오',
      year: 2023,
      genre: '경영 전략',
      status: 'installed',
      sizeGb: 9.2,
      playtimeHrs: 64.2,
      lastPlayed: '3일 전',
      version: 'v1.6.4',
      rating: 87,
      achievements: { unlocked: 22, total: 30 },
      tags: ['도시 건설', '산업 혁명', '물류'],
      tagline: '19세기 말 강변 요업 단지를 설계하고 철도와 운하로 제국에 벽돌을 공급하는 경영 게임.',
      description:
        '점토 채굴장부터 원형 가마, 증기선 선착장까지 생산 사슬을 직접 설계합니다. 계절별 강수량과 장인 길드의 임금 협상, 석탄 가격 파동 속에서 품질과 납기를 동시에 지켜내야 합니다.',
      specs: {
        min: 'CPU 4코어 2.5GHz · RAM 8GB · VRAM 2GB · HDD 12GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 12GB'
      }
    },
    {
      id: 'g04',
      code: 'AS-004',
      title: '심해 관측소 K-7',
      enTitle: 'ABYSSAL STATION K-7',
      studio: '마리아나 랩',
      year: 2026,
      genre: '생존 공포',
      status: 'installed',
      sizeGb: 34.5,
      playtimeHrs: 27.4,
      lastPlayed: '2일 전',
      version: 'v1.1.2',
      rating: 91,
      achievements: { unlocked: 14, total: 28 },
      tags: ['심해', '음향 탐색', '미스터리'],
      tagline: '수심 6,400m 해구 기지에서 수중음파탐지기만으로 이상 신호를 추적하는 공포 어드벤처.',
      description:
        '통신 케이블이 끊긴 심해 연구 기지 K-7의 유일한 당직 엔지니어가 됩니다. 외부 카메라는 짙은 부유물로 무용지물이며, 소나 반사파와 선체 삐걱임만으로 수압 누출과 미지의 접촉체를 분별해야 합니다.',
      specs: {
        min: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 38GB',
        rec: 'CPU 8코어 3.6GHz · RAM 16GB · VRAM 8GB · NVMe 38GB'
      }
    },
    {
      id: 'g05',
      code: 'TR-005',
      title: '황혼의 철도청',
      enTitle: 'TWILIGHT RAIL AUTHORITY',
      studio: '간선소프트',
      year: 2022,
      genre: '시뮬레이션',
      status: 'installed',
      sizeGb: 22.1,
      playtimeHrs: 215.8,
      lastPlayed: '오늘',
      version: 'v3.2.0',
      rating: 94,
      achievements: { unlocked: 48, total: 50 },
      tags: ['철도', '신호 제어', '배차'],
      tagline: '산악 단선 노선과 광역 화물망의 분기기·신호기를 초 단위로 조율하는 관제 시뮬레이션.',
      description:
        '1970년대부터 현대까지의 디젤·전기 기관차 60종을 실제 시간표에 맞춰 운행합니다. 폭설로 선로가 얼어붙거나 급행열차가 지연될 때 임시 대피선을 활용해 연쇄 지연을 막아내는 짜릿함이 핵심입니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 25GB',
        rec: 'CPU 6코어 3.5GHz · RAM 16GB · VRAM 8GB · SSD 25GB'
      }
    },
    {
      id: 'g06',
      code: 'BS-006',
      title: '솔라리스 식물도감',
      enTitle: 'BOTANICA SOLARIS',
      studio: '아틀리에 베르데',
      year: 2024,
      genre: '퍼즐',
      status: 'installed',
      sizeGb: 4.8,
      playtimeHrs: 19.3,
      lastPlayed: '1주 전',
      version: 'v1.4.0',
      rating: 88,
      achievements: { unlocked: 18, total: 24 },
      tags: ['추리', '식물학', '도감'],
      tagline: '유리 온실 속 미분류 표본 120종을 교배·관찰하며 잊힌 탐험대의 기록을 복원하는 추리 퍼즐.',
      description:
        '낡은 채집 노트와 햇빛 각도, 토양 산도를 단서로 희귀 식물의 학명과 효능을 밝혀냅니다. 시간 제한이나 전투 없이 차분하게 표본을 압화하고 현미경 스케치를 모으는 느린 호흡의 작품입니다.',
      specs: {
        min: 'CPU 2코어 2.4GHz · RAM 4GB · VRAM 2GB · SSD 6GB',
        rec: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 6GB'
      }
    },
    {
      id: 'g07',
      code: 'PZ-007',
      title: '프로토콜 제로: 빙하',
      enTitle: 'PROTOCOL ZERO: GLACIER',
      studio: '노스월 인터랙티브',
      year: 2025,
      genre: '액션',
      status: 'update',
      sizeGb: 68.4,
      playtimeHrs: 53.0,
      lastPlayed: '4일 전',
      version: 'v1.5.8',
      rating: 86,
      achievements: { unlocked: 24, total: 40 },
      tags: ['잠입', '전술 슈터', '극지'],
      tagline: '영하 45도의 빙하 관측망을 무대로 열화상과 발자국을 숨기며 임무를 수행하는 잠입 액션.',
      description:
        '눈보라가 시야를 덮는 순간에만 이동할 수 있고, 총성보다 빙판 균열음이 더 치명적인 극지 잠입 작전을 다룹니다. 난방 배터리와 소음기 내구도를 분배해 비살상 또는 강행 돌파를 선택할 수 있습니다.',
      specs: {
        min: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 8GB · SSD 75GB',
        rec: 'CPU 8코어 4.0GHz · RAM 32GB · VRAM 12GB · NVMe 75GB'
      }
    },
    {
      id: 'g08',
      code: 'CS-008',
      title: '유리 시계탑의 서기',
      enTitle: 'CLOCKWORK SCRIBE',
      studio: '이스케이프먼트 웍스',
      year: 2021,
      genre: '퍼즐',
      status: 'installed',
      sizeGb: 6.1,
      playtimeHrs: 31.6,
      lastPlayed: '2주 전',
      version: 'v2.0.3',
      rating: 90,
      achievements: { unlocked: 27, total: 30 },
      tags: ['기계 장치', '시간 루프', '서사'],
      tagline: '12시간마다 되감기는 거대 시계탑의 톱니와 종을 수리하며 도시의 비밀을 푸는 퍼즐 어드벤처.',
      description:
        '태엽의 회전비와 추의 무게를 직접 계산해 멈춘 장치를 복구하면, 같은 시간대 속 주민들의 동선이 달라집니다. 수동으로 작성하는 장부 메모가 곧 게임의 핵심 지도가 됩니다.',
      specs: {
        min: 'CPU 4코어 2.4GHz · RAM 8GB · VRAM 2GB · SSD 8GB',
        rec: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 8GB'
      }
    },
    {
      id: 'g09',
      code: 'PF-009',
      title: '네온 없는 느와르: 4번 부두',
      enTitle: 'PIER FOUR NOIR',
      studio: '모노크롬 하버',
      year: 2023,
      genre: '어드벤처',
      status: 'not-installed',
      sizeGb: 14.3,
      playtimeHrs: 12.1,
      lastPlayed: '2개월 전',
      version: 'v1.3.1',
      rating: 85,
      achievements: { unlocked: 9, total: 22 },
      tags: ['하드보일드', '탐정', '분기 서사'],
      tagline: '1954년 안개 낀 항만 창고에서 실종된 세관 서류를 쫓는 흑백 수사 어드벤처.',
      description:
        '화려한 단서 강조 없이 증언의 모순과 선박 입출항 기록부를 대조해 진범을 지목합니다. 비 오는 부두의 앰비언트 사운드와 타자기 보고서 인터페이스가 짙은 몰입을 만듭니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 16GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 16GB'
      }
    },
    {
      id: 'g10',
      code: 'DC-010',
      title: '모래폭풍 행상단',
      enTitle: 'DUNE CARAVAN',
      studio: '시로코 게임즈',
      year: 2024,
      genre: '생존',
      status: 'installed',
      sizeGb: 16.9,
      playtimeHrs: 77.4,
      lastPlayed: '5일 전',
      version: 'v1.8.2',
      rating: 88,
      achievements: { unlocked: 25, total: 35 },
      tags: ['교역', '사막 횡단', '로그라이트'],
      tagline: '소금과 향신료, 식수를 싣고 변하는 사구 지도를 횡단하는 원정 생존 경영.',
      description:
        '모래폭풍이 지나갈 때마다 오아시스와 폐허의 위치가 바뀝니다. 낙타와 증기 화물차의 적재 한계를 저울질하며 도적단과의 협상 또는 우회 경로를 결정해야 합니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 18GB',
        rec: 'CPU 6코어 3.4GHz · RAM 16GB · VRAM 6GB · SSD 18GB'
      }
    },
    {
      id: 'g11',
      code: 'AS-011',
      title: '대성당의 음향학',
      enTitle: 'ACOUSTICS OF STONE',
      studio: '아르크 아카이브',
      year: 2022,
      genre: '퍼즐',
      status: 'not-installed',
      sizeGb: 11.5,
      playtimeHrs: 8.5,
      lastPlayed: '4개월 전',
      version: 'v1.2.0',
      rating: 84,
      achievements: { unlocked: 6, total: 18 },
      tags: ['건축', '음향', '공간 퍼즐'],
      tagline: '고딕 성당의 기둥과 아치 반사각을 조정해 잔향을 설계하는 건축 음향 퍼즐.',
      description:
        '소리의 반사와 공명을 시각화한 입체 공간에서 성가대의 화음이 제단까지 왜곡 없이 도달하도록 석재 벽면과 창호 배치를 조율합니다.',
      specs: {
        min: 'CPU 4코어 2.5GHz · RAM 8GB · VRAM 4GB · SSD 14GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 14GB'
      }
    },
    {
      id: 'g12',
      code: 'CR-012',
      title: '컨베이어 공화국',
      enTitle: 'CONVEYOR REPUBLIC',
      studio: '모듈라 팩토리',
      year: 2025,
      genre: '경영 전략',
      status: 'installed',
      sizeGb: 8.7,
      playtimeHrs: 318.2,
      lastPlayed: '오늘',
      version: 'v2.9.4',
      rating: 96,
      achievements: { unlocked: 44, total: 48 },
      tags: ['자동화', '공장', '최적화'],
      tagline: '초당 1만 개의 부품을 병목 없이 흘려보내는 극한 산업 자동화 샌드박스.',
      description:
        '벨트 속도, 분배기 논리 회로, 전력망 주파수 동기화까지 직접 배선하는 엔지니어링 게임입니다. 청사진 공유 기능과 멀티스레드 시뮬레이션 엔진으로 거대 공장을 60fps로 유지합니다.',
      specs: {
        min: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 2GB · SSD 10GB',
        rec: 'CPU 8코어 4.0GHz · RAM 32GB · VRAM 6GB · SSD 10GB'
      }
    },
    {
      id: 'g13',
      code: 'AI-013',
      title: '북극해 쇄빙선',
      enTitle: 'ARCTIC ICEBREAKER',
      studio: '발틱 마린',
      year: 2023,
      genre: '시뮬레이션',
      status: 'installed',
      sizeGb: 26.0,
      playtimeHrs: 44.1,
      lastPlayed: '6일 전',
      version: 'v1.7.0',
      rating: 86,
      achievements: { unlocked: 19, total: 32 },
      tags: ['항해', '빙해 물리', '구조'],
      tagline: '원자력 쇄빙선의 추진기와 평형수를 조작해 얼어붙은 항로에서 상선단을 호위하는 시뮬레이터.',
      description:
        '다년생 해빙의 두께와 해류 압력을 파악해 충각 각도를 잡아야 합니다. 선체가 얼음에 끼였을 때 좌우 탱크를 번갈아 채워 흔들어 탈출하는 실제 쇄빙 기동이 구현되어 있습니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 16GB · VRAM 4GB · SSD 30GB',
        rec: 'CPU 6코어 3.6GHz · RAM 16GB · VRAM 8GB · SSD 30GB'
      }
    },
    {
      id: 'g14',
      code: 'LS-014',
      title: '미궁의 측량사',
      enTitle: 'LABYRINTH SURVEYOR',
      studio: '오소그래픽',
      year: 2024,
      genre: '어드벤처',
      status: 'installed',
      sizeGb: 5.4,
      playtimeHrs: 28.9,
      lastPlayed: '1주 전',
      version: 'v1.4.3',
      rating: 90,
      achievements: { unlocked: 21, total: 25 },
      tags: ['지도 제작', '던전 크롤러', '탐험'],
      tagline: '자동 지도 없이 직접 방위각과 보폭을 재어 지하 유적 도면을 완성하는 탐사 게임.',
      description:
        '나침반, 줄자, 분필만으로 거대한 지하 석조 미궁을 측량합니다. 정확히 작성한 도면은 지상 길드에 판매해 더 정밀한 측량 장비와 조명탄을 구매할 수 있습니다.',
      specs: {
        min: 'CPU 2코어 2.4GHz · RAM 4GB · VRAM 2GB · SSD 6GB',
        rec: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 6GB'
      }
    },
    {
      id: 'g15',
      code: 'WN-015',
      title: '백야의 무선국',
      enTitle: 'WHITE NIGHT RADIO',
      studio: '피오르드 웨이브',
      year: 2025,
      genre: '어드벤처',
      status: 'installed',
      sizeGb: 12.8,
      playtimeHrs: 16.5,
      lastPlayed: '3일 전',
      version: 'v1.2.1',
      rating: 91,
      achievements: { unlocked: 15, total: 20 },
      tags: ['내러티브', '무선 통신', '북유럽'],
      tagline: '해가 지지 않는 북극권 외딴 섬 기상대에서 교신 상대들의 사연을 잇는 서사 어드벤처.',
      description:
        '안테나 방향을 돌리고 잡음을 걸러내며 어선, 기상 관측선, 조난 등반대의 무전을 중계합니다. 어느 주파수에 응답하느냐에 따라 섬 주변의 한 달이 완전히 달라집니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 15GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 15GB'
      }
    },
    {
      id: 'g16',
      code: 'EF-016',
      title: '적도 화물선단',
      enTitle: 'EQUATORIAL FREIGHT',
      studio: '파나막스 랩',
      year: 2021,
      genre: '경영 전략',
      status: 'not-installed',
      sizeGb: 7.6,
      playtimeHrs: 41.0,
      lastPlayed: '3개월 전',
      version: 'v2.1.5',
      rating: 83,
      achievements: { unlocked: 16, total: 28 },
      tags: ['해운', '컨테이너', '경제'],
      tagline: '태평양과 인도양 40개 항만을 오가는 컨테이너선 선복과 환적 일정을 운영하는 해운 전략.',
      description:
        '선박 무게중심 계산부터 냉동 컨테이너 전력 배분, 운하 통항료와 연료 헤지까지 실제 해운사의 수익 구조를 정밀하게 축소했습니다.',
      specs: {
        min: 'CPU 4코어 2.4GHz · RAM 8GB · VRAM 2GB · SSD 10GB',
        rec: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 4GB · SSD 10GB'
      }
    },
    {
      id: 'g17',
      code: 'BS-017',
      title: '검은 소금의 계곡',
      enTitle: 'VALLEY OF BLACK SALT',
      studio: '수묵 공방',
      year: 2025,
      genre: '액션',
      status: 'installed',
      sizeGb: 29.4,
      playtimeHrs: 62.7,
      lastPlayed: '어제',
      version: 'v1.4.0',
      rating: 93,
      achievements: { unlocked: 31, total: 38 },
      tags: ['검극', '보스 러시', '소울라이크'],
      tagline: '단 한 번의 합으로 승부가 갈리는 고요한 소금 평원의 검객 대결 액션.',
      description:
        '화려한 마법 대신 보폭, 호흡, 검끝의 무게 중심에 집중한 1대1 검극 게임입니다. 안개가 짙게 깔린 계곡의 일곱 수호자와 겨루며 각 문파의 초식을 익힙니다.',
      specs: {
        min: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 32GB',
        rec: 'CPU 8코어 3.8GHz · RAM 16GB · VRAM 8GB · NVMe 32GB'
      }
    },
    {
      id: 'g18',
      code: 'SW-018',
      title: '단파 방송 1978',
      enTitle: 'SHORTWAVE 1978',
      studio: '아날로그 디코더',
      year: 2023,
      genre: '퍼즐',
      status: 'installed',
      sizeGb: 3.9,
      playtimeHrs: 22.0,
      lastPlayed: '9일 전',
      version: 'v1.5.2',
      rating: 89,
      achievements: { unlocked: 20, total: 22 },
      tags: ['암호 해독', '냉전', '오디오'],
      tagline: '냉전기 난수 방송 녹음 테이프에서 패턴을 찾아 첩보망을 추적하는 암호 해독 퍼즐.',
      description:
        '오실로스코프, 릴 테이프 재생기, 일회용 난수표로 구성된 책상 위에서 실제 모르스 부호와 변조 신호를 해독합니다.',
      specs: {
        min: 'CPU 2코어 2.2GHz · RAM 4GB · VRAM 1GB · SSD 5GB',
        rec: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 2GB · SSD 5GB'
      }
    },
    {
      id: 'g19',
      code: 'IL-019',
      title: '철갑 기병대: 북부전선',
      enTitle: 'IRON LANCERS',
      studio: '스틸 배너',
      year: 2020,
      genre: '전술 RPG',
      status: 'not-installed',
      sizeGb: 38.2,
      playtimeHrs: 94.5,
      lastPlayed: '5개월 전',
      version: 'v2.7.1',
      rating: 85,
      achievements: { unlocked: 30, total: 42 },
      tags: ['중세', '용병단', '실시간 전술'],
      tagline: '겨울 전선에서 창기병과 보급 마차를 이끌며 봉건 영주들의 전쟁을 헤쳐 나가는 전술 게임.',
      description:
        '기마 돌격의 관성과 진흙밭의 기동 저하, 병사들의 사기 붕괴를 세밀하게 시뮬레이션합니다. 전투 후 부상병 치료와 말 편자 교체까지 직접 관리합니다.',
      specs: {
        min: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 40GB',
        rec: 'CPU 6코어 3.6GHz · RAM 16GB · VRAM 8GB · SSD 40GB'
      }
    },
    {
      id: 'g20',
      code: 'PP-020',
      title: '종이비행기 우체국',
      enTitle: 'PAPERWING POST',
      studio: '폴드 & 플라이',
      year: 2024,
      genre: '인디',
      status: 'installed',
      sizeGb: 2.6,
      playtimeHrs: 14.8,
      lastPlayed: '5일 전',
      version: 'v1.3.0',
      rating: 87,
      achievements: { unlocked: 15, total: 18 },
      tags: ['비행', '힐링', '물리'],
      tagline: '종이 접기 각도에 따라 양력이 달라지는 종이비행기로 언덕 마을 우편을 배달하는 인디 게임.',
      description:
        '굴뚝에서 피어오르는 상승 기류와 창문 틈 바람을 타고 편지를 전달합니다. 12가지 종이 재질과 접기 설계도를 조합해 장거리 활공 기록에 도전합니다.',
      specs: {
        min: 'CPU 2코어 2.2GHz · RAM 4GB · VRAM 2GB · SSD 4GB',
        rec: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 4GB'
      }
    },
    {
      id: 'g21',
      code: 'CW-021',
      title: '화산 관측선',
      enTitle: 'CALDERA WATCH',
      studio: '지질 관측소',
      year: 2025,
      genre: '생존',
      status: 'installed',
      sizeGb: 24.7,
      playtimeHrs: 36.2,
      lastPlayed: '4일 전',
      version: 'v1.3.4',
      rating: 88,
      achievements: { unlocked: 17, total: 30 },
      tags: ['재난', '과학 탐사', '대피'],
      tagline: '분화 직전의 활화산 섬에 지진계를 설치하고 주민 대피 시점을 판정하는 긴박한 관측 생존.',
      description:
        '너무 일찍 대피령을 내리면 예산과 신뢰를 잃고, 하루만 늦어도 화쇄류에 휩쓸립니다. 헬기와 탐사 차량으로 가스 농도와 지표 융기를 계측하며 결정을 내립니다.',
      specs: {
        min: 'CPU 4코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 28GB',
        rec: 'CPU 6코어 3.6GHz · RAM 16GB · VRAM 8GB · SSD 28GB'
      }
    },
    {
      id: 'g22',
      code: 'SL-022',
      title: '지하철 0호선',
      enTitle: 'SUBWAY LINE ZERO',
      studio: '메트로 다이어그램',
      year: 2023,
      genre: '경영 전략',
      status: 'installed',
      sizeGb: 6.4,
      playtimeHrs: 129.0,
      lastPlayed: '어제',
      version: 'v2.3.0',
      rating: 92,
      achievements: { unlocked: 34, total: 38 },
      tags: ['교통망', '미니멀', '도시 계획'],
      tagline: '출퇴근 시간대 수백만 승객의 환승 동선을 설계하는 초고밀도 지하철 노선 건설 전략.',
      description:
        '급행 대피역, 순환선, 심야 셔틀 편성까지 실제 메트로 공학 원리를 명쾌한 노선도 인터페이스로 풀어냈습니다.',
      specs: {
        min: 'CPU 4코어 2.4GHz · RAM 8GB · VRAM 2GB · SSD 8GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 4GB · SSD 8GB'
      }
    },
    {
      id: 'g23',
      code: 'SB-023',
      title: '별자리 제본소',
      enTitle: "STARBINDER'S PRESS",
      studio: '아스트롤라베',
      year: 2022,
      genre: '인디',
      status: 'not-installed',
      sizeGb: 4.1,
      playtimeHrs: 11.2,
      lastPlayed: '6개월 전',
      version: 'v1.1.9',
      rating: 86,
      achievements: { unlocked: 10, total: 16 },
      tags: ['천문학', '공예', '스토리'],
      tagline: '16세기 천문성도를 금속 활자와 금박으로 인쇄·제본하며 의뢰인의 별자리를 엮는 공예 게임.',
      description:
        '항해사, 점성가, 왕실 수학자가 찾아와 주문하는 천문서를 직접 조판하고 실로 꿰매 제본합니다.',
      specs: {
        min: 'CPU 2코어 2.2GHz · RAM 4GB · VRAM 2GB · SSD 5GB',
        rec: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 5GB'
      }
    },
    {
      id: 'g24',
      code: 'CG-024',
      title: '콘크리트 정원',
      enTitle: 'CONCRETE GARDEN',
      studio: '브루탈 폼',
      year: 2024,
      genre: '시뮬레이션',
      status: 'installed',
      sizeGb: 15.6,
      playtimeHrs: 49.0,
      lastPlayed: '1주 전',
      version: 'v1.5.0',
      rating: 89,
      achievements: { unlocked: 23, total: 28 },
      tags: ['건축', '조경', '샌드박스'],
      tagline: '노출 콘크리트 복합 단지 속에 채광·배수·생태계를 설계하는 브루탈리즘 건축 조경 시뮬레이터.',
      description:
        '계절별 태양 고도에 따른 그림자 길이와 빗물 저류조를 고려해 회색 구조물 위에 이끼와 자작나무 숲을 가꿉니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 18GB',
        rec: 'CPU 6코어 3.5GHz · RAM 16GB · VRAM 8GB · SSD 18GB'
      }
    },
    {
      id: 'g25',
      code: 'WG-025',
      title: '풍차 협곡의 바람',
      enTitle: 'WINDMILL GORGE',
      studio: '에올리안 웍스',
      year: 2023,
      genre: '경영 전략',
      status: 'not-installed',
      sizeGb: 13.4,
      playtimeHrs: 26.8,
      lastPlayed: '2개월 전',
      version: 'v1.4.2',
      rating: 84,
      achievements: { unlocked: 14, total: 26 },
      tags: ['풍력', '전력망', '개척'],
      tagline: '협곡의 국지풍을 분석해 거대 풍력 터빈과 양수 발전소를 연결하는 에너지 개척 전략.',
      description:
        '바람이 멎는 무풍기를 대비해 배터리 타워와 수력 저장소를 균형 있게 배치해야 정전 없이 도시를 확장할 수 있습니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 16GB',
        rec: 'CPU 6코어 3.4GHz · RAM 16GB · VRAM 6GB · SSD 16GB'
      }
    },
    {
      id: 'g26',
      code: 'DM-026',
      title: '기억의 필름 현상소',
      enTitle: 'DARKROOM MEMORIES',
      studio: '실버 할라이드',
      year: 2025,
      genre: '어드벤처',
      status: 'installed',
      sizeGb: 9.8,
      playtimeHrs: 15.4,
      lastPlayed: '5일 전',
      version: 'v1.1.0',
      rating: 90,
      achievements: { unlocked: 16, total: 20 },
      tags: ['사진', '미스터리', '아날로그'],
      tagline: '주인 없는 35mm 필름통을 암실에서 직접 인화하며 감춰진 사건의 순간을 확대해 찾는 추리극.',
      description:
        '노출 시간과 현상액 온도를 조절해 어두운 그림자 속 번호판이나 유리창 반사상을 선명하게 건져 올립니다.',
      specs: {
        min: 'CPU 4코어 2.4GHz · RAM 8GB · VRAM 4GB · SSD 12GB',
        rec: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 12GB'
      }
    },
    {
      id: 'g27',
      code: 'TB-027',
      title: '대양 횡단 기구',
      enTitle: 'TRANSOCEANIC BALLOON',
      studio: '제트스트림',
      year: 2022,
      genre: '생존',
      status: 'not-installed',
      sizeGb: 10.9,
      playtimeHrs: 19.7,
      lastPlayed: '3개월 전',
      version: 'v1.6.1',
      rating: 85,
      achievements: { unlocked: 12, total: 24 },
      tags: ['비행선', '기상', '탐험'],
      tagline: '고도별 편서풍과 제트기류를 갈아타며 열기구로 대서양을 횡단하는 항해 생존 게임.',
      description:
        '모래주머니 밸러스트와 버너 연료, 외피 결빙을 관리하며 적란운을 피해 12일간의 무착륙 비행에 도전합니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 12GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 12GB'
      }
    },
    {
      id: 'g28',
      code: 'DG-028',
      title: '체스판의 외교관',
      enTitle: "DIPLOMAT'S GAMBIT",
      studio: '그랜드마스터 길드',
      year: 2024,
      genre: '전술 RPG',
      status: 'installed',
      sizeGb: 7.2,
      playtimeHrs: 71.3,
      lastPlayed: '3일 전',
      version: 'v1.9.3',
      rating: 91,
      achievements: { unlocked: 28, total: 34 },
      tags: ['외교', '보드 전략', '정치'],
      tagline: '유럽 열강의 비밀 조약과 정보전을 추상 보드게임 규칙으로 압축한 정치 전략.',
      description:
        '모든 말이 서로의 동맹이자 인질로 얽혀 있어, 한 수 앞의 군사 이동보다 두 수 뒤의 조약 파기가 승패를 가릅니다.',
      specs: {
        min: 'CPU 2코어 2.4GHz · RAM 4GB · VRAM 2GB · SSD 8GB',
        rec: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 8GB'
      }
    },
    {
      id: 'g29',
      code: 'WC-029',
      title: '전신주 위의 까마귀',
      enTitle: 'WIRELINE CROW',
      studio: '가을전선',
      year: 2026,
      genre: '인디',
      status: 'installed',
      sizeGb: 3.2,
      playtimeHrs: 9.4,
      lastPlayed: '오늘',
      version: 'v1.0.5',
      rating: 88,
      achievements: { unlocked: 11, total: 15 },
      tags: ['플랫포머', '목판화', '단편'],
      tagline: '전깃줄과 지붕을 타고 가을 들판 마을의 끊긴 통신선을 잇는 목판화풍 플랫포머.',
      description:
        '바람이 불 때 전선이 출렁이는 탄성을 이용해 도약하며, 주민들이 남긴 짧은 음성 메시지를 모아 갑니다.',
      specs: {
        min: 'CPU 2코어 2.0GHz · RAM 4GB · VRAM 1GB · SSD 4GB',
        rec: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 2GB · SSD 4GB'
      }
    },
    {
      id: 'g30',
      code: 'MC-030',
      title: '광산 열차 402',
      enTitle: 'MINE CART 402',
      studio: '딥샤프트',
      year: 2021,
      genre: '생존 공포',
      status: 'not-installed',
      sizeGb: 19.5,
      playtimeHrs: 14.0,
      lastPlayed: '7개월 전',
      version: 'v1.3.8',
      rating: 82,
      achievements: { unlocked: 8, total: 20 },
      tags: ['폐광', '궤도차', '탈출'],
      tagline: '폐쇄된 탄광 지하 14층에서 수동 궤도차를 정비하며 지상으로 올라가는 탈출 공포.',
      description:
        '전조등 배터리와 선로 분기 레버를 조작하며 어둠 속 낙반과 정체불명의 발소리를 피해 탈출합니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 22GB',
        rec: 'CPU 6코어 3.4GHz · RAM 16GB · VRAM 6GB · SSD 22GB'
      }
    },
    {
      id: 'g31',
      code: 'CR-031',
      title: '산호초 수족관',
      enTitle: 'CORAL REEF ARCHIVE',
      studio: '펠라직 스튜디오',
      year: 2024,
      genre: '시뮬레이션',
      status: 'installed',
      sizeGb: 11.2,
      playtimeHrs: 38.6,
      lastPlayed: '6일 전',
      version: 'v1.6.0',
      rating: 87,
      achievements: { unlocked: 20, total: 26 },
      tags: ['생태계', '해양', '복원'],
      tagline: '백화된 산호초 해역에 수온·해류·공생어 균형을 되살리는 해양 생태 복원 시뮬레이션.',
      description:
        '80여 종의 산호와 열대어 개체군이 먹이사슬을 이루며 스스로 번식하는 과정을 실시간으로 관찰할 수 있습니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 14GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 14GB'
      }
    },
    {
      id: 'g32',
      code: 'IC-032',
      title: '빙판 위의 서킷',
      enTitle: 'ICE CIRCUIT GP',
      studio: '아펙스 노르딕',
      year: 2025,
      genre: '레이싱',
      status: 'installed',
      sizeGb: 54.6,
      playtimeHrs: 112.4,
      lastPlayed: '어제',
      version: 'v2.2.0',
      rating: 91,
      achievements: { unlocked: 35, total: 44 },
      tags: ['랠리', '물리 엔진', '타임 어택'],
      tagline: '얼어붙은 호수와 산악 설원 서킷에서 스터드 타이어 접지력을 다투는 정통 동계 레이싱.',
      description:
        '랩이 거듭될수록 빙면이 깎여 노면 마찰 계수가 변하며, 텔레메트리 그래프를 보며 차동 기어와 서스펜션을 세팅할 수 있습니다.',
      specs: {
        min: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 60GB',
        rec: 'CPU 8코어 3.8GHz · RAM 32GB · VRAM 12GB · NVMe 60GB'
      }
    },
    {
      id: 'g33',
      code: 'IL-033',
      title: '도서관의 금서목록',
      enTitle: 'INDEX LIBRORUM',
      studio: '스크립토리움',
      year: 2023,
      genre: '어드벤처',
      status: 'installed',
      sizeGb: 7.9,
      playtimeHrs: 24.5,
      lastPlayed: '10일 전',
      version: 'v1.4.1',
      rating: 89,
      achievements: { unlocked: 19, total: 24 },
      tags: ['서지학', '추리', '도서관'],
      tagline: '화재로 반소된 수도원 도서관의 색인 카드를 맞춰 사라진 필사본의 행방을 밝히는 문헌 추리.',
      description:
        '각주 인용과 장서인, 대출 대장의 필적을 교차 검증해 수백 년 동안 숨겨진 위서 제작자를 찾아냅니다.',
      specs: {
        min: 'CPU 2코어 2.4GHz · RAM 4GB · VRAM 2GB · SSD 10GB',
        rec: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 10GB'
      }
    },
    {
      id: 'g34',
      code: 'SS-034',
      title: '태양풍 범선',
      enTitle: 'SOLAR SAILOR',
      studio: '헬리오스 드래프트',
      year: 2025,
      genre: '시뮬레이션',
      status: 'update',
      sizeGb: 21.3,
      playtimeHrs: 47.9,
      lastPlayed: '2일 전',
      version: 'v1.7.5',
      rating: 90,
      achievements: { unlocked: 22, total: 32 },
      tags: ['궤도 역학', '우주 항해', '경주'],
      tagline: '추진제 없이 오직 태양 복사압과 거대 금박 돛의 각도만으로 내행성계를 항해하는 궤도 레이서.',
      description:
        '금성과 화성 궤도 사이를 스윙바이하며 태양 플레어 경보 시 돛을 접고 자세 제어 휠로 선체를 보호합니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 24GB',
        rec: 'CPU 6코어 3.6GHz · RAM 16GB · VRAM 8GB · SSD 24GB'
      }
    },
    {
      id: 'g35',
      code: 'CP-035',
      title: '구리 파이프 오르간',
      enTitle: 'COPPER PIPE ORGAN',
      studio: '하모닉 브라스',
      year: 2022,
      genre: '퍼즐',
      status: 'not-installed',
      sizeGb: 5.2,
      playtimeHrs: 13.3,
      lastPlayed: '4개월 전',
      version: 'v1.2.4',
      rating: 85,
      achievements: { unlocked: 11, total: 18 },
      tags: ['음악', '기압 논리', '공예'],
      tagline: '풀무 압력과 구리 파이프 길이를 조합해 자동 연주 오르간 회로를 완성하는 음향 논리 퍼즐.',
      description:
        '각 음계가 밸브 신호로 작동해, 화음을 완성할수록 거대한 기계 성당의 문과 엘리베이터가 차례로 열립니다.',
      specs: {
        min: 'CPU 2코어 2.2GHz · RAM 4GB · VRAM 2GB · SSD 6GB',
        rec: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 6GB'
      }
    },
    {
      id: 'g36',
      code: 'FK-036',
      title: '안개 낀 등대지기',
      enTitle: 'FOGHORN KEEPER',
      studio: '케이프 랜턴',
      year: 2024,
      genre: '생존',
      status: 'installed',
      sizeGb: 13.7,
      playtimeHrs: 29.8,
      lastPlayed: '1주 전',
      version: 'v1.5.1',
      rating: 88,
      achievements: { unlocked: 18, total: 25 },
      tags: ['등대', '기상 생존', '고립'],
      tagline: '보급선이 끊긴 암초 섬 등대에서 프레넬 렌즈와 안개 나팔을 지키며 겨울 폭풍을 넘기는 생존극.',
      description:
        '등유 재고, 빗물 집수, 회전 시계장치 정비를 매일 밤 이어가며 해협을 지나는 선박들을 안전하게 유도합니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 16GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 16GB'
      }
    },
    {
      id: 'g37',
      code: 'MK-037',
      title: '분자 요리 연구소',
      enTitle: 'MOLECULAR KITCHEN',
      studio: '비커 & 브로스',
      year: 2023,
      genre: '퍼즐',
      status: 'not-installed',
      sizeGb: 4.5,
      playtimeHrs: 18.2,
      lastPlayed: '2개월 전',
      version: 'v1.4.0',
      rating: 84,
      achievements: { unlocked: 14, total: 22 },
      tags: ['화학', '요리', '최적화'],
      tagline: '원심분리기와 액체질소로 식재료의 물성을 재조합해 미식 평론가의 과제를 푸는 실험실 퍼즐.',
      description:
        '온도·압력·점도 그래프를 맞춰 거품과 젤을 완성하며, 최소 공정 수로 최고 점수를 기록하는 경쟁 리더보드를 지원합니다.',
      specs: {
        min: 'CPU 2코어 2.2GHz · RAM 4GB · VRAM 2GB · SSD 5GB',
        rec: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 5GB'
      }
    },
    {
      id: 'g38',
      code: 'GR-038',
      title: '황금비 건축국',
      enTitle: 'GOLDEN RATIO BUREAU',
      studio: '아틀리에 모듈러',
      year: 2025,
      genre: '퍼즐',
      status: 'installed',
      sizeGb: 6.8,
      playtimeHrs: 25.1,
      lastPlayed: '8일 전',
      version: 'v1.2.3',
      rating: 89,
      achievements: { unlocked: 17, total: 24 },
      tags: ['기하학', '제도', '건축'],
      tagline: '컴퍼스와 눈금 없는 자만으로 고전 파사드와 공공 광장의 비례 도면을 작도하는 기하 퍼즐.',
      description:
        '최소 작도 단계로 하중 균형과 채광 규정을 만족시키는 건축 심사를 통과할 때마다 실제 3D 축척 모형이 완성됩니다.',
      specs: {
        min: 'CPU 2코어 2.4GHz · RAM 4GB · VRAM 2GB · SSD 8GB',
        rec: 'CPU 4코어 3.0GHz · RAM 8GB · VRAM 4GB · SSD 8GB'
      }
    },
    {
      id: 'g39',
      code: 'SS-039',
      title: '석양의 조선소',
      enTitle: 'SUNSET SHIPYARD',
      studio: '독야드 매니지먼트',
      year: 2024,
      genre: '경영 전략',
      status: 'installed',
      sizeGb: 27.9,
      playtimeHrs: 83.5,
      lastPlayed: '3일 전',
      version: 'v1.8.0',
      rating: 88,
      achievements: { unlocked: 26, total: 36 },
      tags: ['조선', '중공업', '설계'],
      tagline: '건조 도크 4기와 골리앗 크레인을 운영해 특수선과 쇄빙 LNG선을 수주·진수하는 중공업 경영.',
      description:
        '선체 블록 용접 일정과 강판 시세, 진수식 조수 간만의 차까지 고려해 초대형 선박을 기한 내 인도합니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 16GB · VRAM 4GB · SSD 30GB',
        rec: 'CPU 6코어 3.6GHz · RAM 16GB · VRAM 8GB · SSD 30GB'
      }
    },
    {
      id: 'g40',
      code: 'CC-040',
      title: '수정 동굴 탐사대',
      enTitle: 'CRYSTAL CAVERN',
      studio: '지오드 익스페디션',
      year: 2023,
      genre: '전술 RPG',
      status: 'not-installed',
      sizeGb: 18.0,
      playtimeHrs: 33.4,
      lastPlayed: '1개월 전',
      version: 'v1.5.6',
      rating: 86,
      achievements: { unlocked: 19, total: 30 },
      tags: ['지하 탐험', '굴절광', '파티 RPG'],
      tagline: '거대 석영 결정이 빛을 굴절시키는 지하 동굴에서 광선 경로를 전술로 쓰는 탐사 RPG.',
      description:
        '탐사대원이 들고 있는 거울 방패와 수정 프리즘으로 빛을 반사해 어둠 속 괴물을 약화시키고 숨겨진 광맥을 찾습니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 20GB',
        rec: 'CPU 6코어 3.4GHz · RAM 16GB · VRAM 6GB · SSD 20GB'
      }
    },
    {
      id: 'g41',
      code: 'NT-041',
      title: '야간 비행 관제탑',
      enTitle: 'NIGHT TOWER ATC',
      studio: '트랜스폰더 랩',
      year: 2025,
      genre: '시뮬레이션',
      status: 'installed',
      sizeGb: 8.3,
      playtimeHrs: 156.0,
      lastPlayed: '오늘',
      version: 'v2.5.0',
      rating: 93,
      achievements: { unlocked: 39, total: 42 },
      tags: ['항공 관제', '레이더', '실시간'],
      tagline: '뇌우가 몰아치는 국제 허브 공항의 야간 이착륙과 체공 패턴을 지휘하는 항공 관제 시뮬레이터.',
      description:
        '실제 항공 관제 용어와 활주로 측풍 제한, 연료 비상 선언 항공기의 우선 착륙까지 숨 막히는 리듬으로 처리합니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 2GB · SSD 10GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 4GB · SSD 10GB'
      }
    },
    {
      id: 'g42',
      code: 'AB-042',
      title: '고대 수로 건설자',
      enTitle: 'AQUEDUCT BUILDER',
      studio: '아치 & 몰타르',
      year: 2021,
      genre: '경영 전략',
      status: 'not-installed',
      sizeGb: 12.1,
      playtimeHrs: 37.5,
      lastPlayed: '4개월 전',
      version: 'v2.0.1',
      rating: 86,
      achievements: { unlocked: 21, total: 28 },
      tags: ['고대 공학', '수리학', '건설'],
      tagline: '1000분의 1 기울기를 유지하며 산악 수원지에서 제국 수도까지 석조 수로교를 잇는 토목 전략.',
      description:
        '경사가 너무 급하면 수로 벽이 깎이고 완만하면 물이 고입니다. 사이펀 관로와 아치 교각으로 협곡을 돌파합니다.',
      specs: {
        min: 'CPU 4코어 2.5GHz · RAM 8GB · VRAM 4GB · SSD 14GB',
        rec: 'CPU 6코어 3.2GHz · RAM 16GB · VRAM 6GB · SSD 14GB'
      }
    },
    {
      id: 'g43',
      code: 'AT-043',
      title: '태엽 인형 극장',
      enTitle: 'AUTOMATON THEATER',
      studio: '벨벳 기어',
      year: 2024,
      genre: '어드벤처',
      status: 'installed',
      sizeGb: 16.4,
      playtimeHrs: 21.0,
      lastPlayed: '12일 전',
      version: 'v1.3.2',
      rating: 87,
      achievements: { unlocked: 15, total: 22 },
      tags: ['연출', '인형극', '미스터리'],
      tagline: '무대 뒤 도르래와 조명, 자동인형의 캠을 교체해 관객 앞의 비극을 다른 결말로 바꾸는 연출극.',
      description:
        '같은 대본이라도 소품 타이밍과 조명 색을 바꾸면 인물들의 반응이 달라지며 극장 지하에 숨은 과거가 드러납니다.',
      specs: {
        min: 'CPU 4코어 2.6GHz · RAM 8GB · VRAM 4GB · SSD 18GB',
        rec: 'CPU 6코어 3.4GHz · RAM 16GB · VRAM 6GB · SSD 18GB'
      }
    },
    {
      id: 'g44',
      code: 'SC-044',
      title: '지진계 기록원',
      enTitle: 'SEISMOGRAPH CLERK',
      studio: '판구조 아카이브',
      year: 2025,
      genre: '인디',
      status: 'installed',
      sizeGb: 3.7,
      playtimeHrs: 17.8,
      lastPlayed: '4일 전',
      version: 'v1.1.4',
      rating: 88,
      achievements: { unlocked: 14, total: 18 },
      tags: ['문서 심사', '데이터 분석', '지진학'],
      tagline: '세 관측소의 P파·S파 도달 시차를 자로 재어 진앙지를 삼각측량하고 경보를 발령하는 분석 게임.',
      description:
        '기차 통과 진동이나 채석장 발파 신호를 가짜 경보에서 걸러내며 거대 단층대의 이상 전조를 추적합니다.',
      specs: {
        min: 'CPU 2코어 2.2GHz · RAM 4GB · VRAM 1GB · SSD 5GB',
        rec: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 2GB · SSD 5GB'
      }
    },
    {
      id: 'g45',
      code: 'HS-045',
      title: '폭풍 전야의 항구',
      enTitle: 'HARBOR BEFORE STORM',
      studio: '타이달 마크',
      year: 2023,
      genre: '생존',
      status: 'not-installed',
      sizeGb: 20.6,
      playtimeHrs: 25.3,
      lastPlayed: '2개월 전',
      version: 'v1.4.7',
      rating: 85,
      achievements: { unlocked: 16, total: 26 },
      tags: ['항만', '태풍', '시간 제한'],
      tagline: '초대형 태풍 상륙까지 남은 18시간 동안 어선 계류, 방파제 수문, 전력 복구를 조율하는 재난 전략.',
      description:
        '시시각각 변하는 기상청 예상 경로에 따라 인력과 예인선을 재배치하며 항구 마을의 피해를 최소화합니다.',
      specs: {
        min: 'CPU 4코어 2.8GHz · RAM 8GB · VRAM 4GB · SSD 24GB',
        rec: 'CPU 6코어 3.4GHz · RAM 16GB · VRAM 6GB · SSD 24GB'
      }
    },
    {
      id: 'g46',
      code: 'QC-046',
      title: '양자 회로 퍼즐',
      enTitle: 'QUANTUM CIRCUIT',
      studio: '실리콘 게이트',
      year: 2026,
      genre: '퍼즐',
      status: 'installed',
      sizeGb: 5.1,
      playtimeHrs: 68.4,
      lastPlayed: '오늘',
      version: 'v1.2.0',
      rating: 94,
      achievements: { unlocked: 30, total: 35 },
      tags: ['회로 설계', '프로그래밍', '하드코어'],
      tagline: '제한된 기판 면적 위에 논리 게이트와 위상 지연 소자를 배선해 목표 파형을 합성하는 공학 퍼즐.',
      description:
        '전력 소모, 게이트 지연 시간, 배선 교차 횟수 세 축의 파레토 최적해를 찾아내는 엔지니어 취향의 두뇌 게임입니다.',
      specs: {
        min: 'CPU 2코어 2.4GHz · RAM 4GB · VRAM 2GB · SSD 6GB',
        rec: 'CPU 4코어 3.2GHz · RAM 8GB · VRAM 4GB · SSD 6GB'
      }
    },
    {
      id: 'g47',
      code: 'WR-047',
      title: '겨울 숲의 순찰대',
      enTitle: 'WINTER RANGER',
      studio: '타이가 파인',
      year: 2024,
      genre: '생존',
      status: 'installed',
      sizeGb: 31.8,
      playtimeHrs: 58.9,
      lastPlayed: '5일 전',
      version: 'v1.6.3',
      rating: 90,
      achievements: { unlocked: 27, total: 34 },
      tags: ['설산', '오픈월드', '순찰'],
      tagline: '광활한 침엽수림 국립공원을 스키와 스노모빌로 순찰하며 조난자 구조와 산장 보급을 맡는 생존극.',
      description:
        '체온 유지와 나침반 독도법, 눈사태 위험 사면 회피가 핵심이며, 고요한 설원의 자연음만으로 계절 변화를 체감합니다.',
      specs: {
        min: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 35GB',
        rec: 'CPU 8코어 3.6GHz · RAM 16GB · VRAM 8GB · NVMe 35GB'
      }
    },
    {
      id: 'g48',
      code: 'LL-048',
      title: '마지막 등대선: 남극점',
      enTitle: 'LAST LIGHTSHIP: SOUTH',
      studio: '메리디안 90',
      year: 2026,
      genre: '전략',
      status: 'installed',
      sizeGb: 42.0,
      playtimeHrs: 91.2,
      lastPlayed: '오늘',
      version: 'v1.0.9',
      rating: 95,
      achievements: { unlocked: 33, total: 40 },
      tags: ['남극 탐험', '물자 보급', '원정'],
      tagline: '극야가 시작되기 전 남극 대륙 횡단 기지망을 구축하고 보급 종대를 지휘하는 극지 원정 전략.',
      description:
        '설상차 호송대의 연료 효율과 통신 중계탑 설치 간격, 대원들의 극야 스트레스까지 통합 관리하며 남위 90도에 도달해야 합니다.',
      specs: {
        min: 'CPU 6코어 3.0GHz · RAM 16GB · VRAM 6GB · SSD 45GB',
        rec: 'CPU 8코어 3.8GHz · RAM 32GB · VRAM 12GB · NVMe 45GB'
      }
    }
  ];

  /* Download Queue — Explicitly includes active (받는 중), paused (멈춤), and error (오류) */
  const DOWNLOADS = [
    {
      id: 'dl-1',
      gameId: 'g02',
      label: '오르비탈 샐비지 94 — v1.9.0 궤도 확장 패치',
      state: 'downloading',
      progress: 68.4,
      downloadedGb: 12.59,
      totalGb: 18.4,
      speedMbps: 64.8,
      diskMbps: 92.1,
      eta: '01분 32초 남음',
      drive: 'D:\\Vault\\Games',
      errorCode: '',
      errorDetail: ''
    },
    {
      id: 'dl-2',
      gameId: 'g07',
      label: '프로토콜 제로: 빙하 — 고해상도 설원 텍스처 팩',
      state: 'downloading',
      progress: 24.7,
      downloadedGb: 5.98,
      totalGb: 24.2,
      speedMbps: 28.4,
      diskMbps: 41.0,
      eta: '10분 55초 남음',
      drive: 'D:\\Vault\\Games',
      errorCode: '',
      errorDetail: ''
    },
    {
      id: 'dl-3',
      gameId: 'g34',
      label: '태양풍 범선 — v1.7.5 스윙바이 물리 업데이트',
      state: 'paused',
      progress: 41.5,
      downloadedGb: 3.15,
      totalGb: 7.6,
      speedMbps: 0,
      diskMbps: 0,
      eta: '일시정지됨 (사용자 요청)',
      drive: 'D:\\Vault\\Games',
      errorCode: '',
      errorDetail: ''
    },
    {
      id: 'dl-4',
      gameId: 'g09',
      label: '네온 없는 느와르: 4번 부두 — 전체 설치 파일',
      state: 'paused',
      progress: 83.0,
      downloadedGb: 11.87,
      totalGb: 14.3,
      speedMbps: 0,
      diskMbps: 0,
      eta: '일시정지됨 (야간 대역폭 예약)',
      drive: 'E:\\Archive\\Games',
      errorCode: '',
      errorDetail: ''
    },
    {
      id: 'dl-5',
      gameId: 'g19',
      label: '철갑 기병대: 북부전선 — 결정판 리마스터',
      state: 'error',
      progress: 57.2,
      downloadedGb: 21.85,
      totalGb: 38.2,
      speedMbps: 0,
      diskMbps: 0,
      eta: '중단됨',
      drive: 'D:\\Vault\\Games',
      errorCode: 'ERR_CHECKSUM_0x4F',
      errorDetail: '312번 데이터 청크의 SHA-256 해시가 일치하지 않습니다. 재시도 시 손상 블록만 다시 받습니다.'
    },
    {
      id: 'dl-6',
      gameId: 'g45',
      label: '폭풍 전야의 항구 — 전체 설치 + 기상 사운드팩',
      state: 'error',
      progress: 12.0,
      downloadedGb: 2.47,
      totalGb: 20.6,
      speedMbps: 0,
      diskMbps: 0,
      eta: '중단됨',
      drive: 'E:\\Archive\\Games',
      errorCode: 'ERR_STORAGE_QUOTA',
      errorDetail: '대상 드라이브(E:) 여유 공간이 부족합니다. 최소 18.2 GB 확보 후 다시 시도해 주세요.'
    }
  ];

  /* Friends List — 12 Fictional Friends across In-Game, Online, Away, Offline */
  const FRIENDS = [
    {
      id: 'f01',
      name: '한서진',
      handle: 'seojin.k',
      status: 'in-game',
      gameId: 'g12',
      activity: '컨베이어 공화국 · 제4구역 철광석 분배 최적화 중',
      session: '2시간 18분',
      since: '2021년부터 친구',
      color: '#C8461E',
      glyph: 'S'
    },
    {
      id: 'f02',
      name: '민도현',
      handle: 'dohyun_atc',
      status: 'in-game',
      gameId: 'g41',
      activity: '야간 비행 관제탑 · 폭풍 경보 활주로 27R 관제',
      session: '1시간 04분',
      since: '2020년부터 친구',
      color: '#1D5E96',
      glyph: 'D'
    },
    {
      id: 'f03',
      name: '윤채원',
      handle: 'chaewon_ash',
      status: 'in-game',
      gameId: 'g01',
      activity: '잿빛 선봉대 · 34일차 북문 방어전 진행 중',
      session: '3시간 42분',
      since: '2022년부터 친구',
      color: '#7B2D26',
      glyph: 'C'
    },
    {
      id: 'f04',
      name: '박태오',
      handle: 'teo_rail',
      status: 'in-game',
      gameId: 'g05',
      activity: '황혼의 철도청 · 태백 단선 화물열차 배차 중',
      session: '48분',
      since: '2019년부터 친구',
      color: '#2F6F4E',
      glyph: 'T'
    },
    {
      id: 'f05',
      name: '이유나',
      handle: 'yuna_polar',
      status: 'in-game',
      gameId: 'g48',
      activity: '마지막 등대선: 남극점 · 남위 84도 보급 기지 건설',
      session: '1시간 51분',
      since: '2023년부터 친구',
      color: '#34527A',
      glyph: 'Y'
    },
    {
      id: 'f06',
      name: '정하준',
      handle: 'hajun_qbit',
      status: 'online',
      gameId: null,
      activity: '런처 접속 중 · 협동 세션 초대 대기',
      session: '방금 접속',
      since: '2021년부터 친구',
      color: '#8A5A12',
      glyph: 'H'
    },
    {
      id: 'f07',
      name: '송지안',
      handle: 'jian_botany',
      status: 'online',
      gameId: null,
      activity: '런처 접속 중 · 패치 노트 열람 중',
      session: '22분 전',
      since: '2024년부터 친구',
      color: '#2B6E63',
      glyph: 'J'
    },
    {
      id: 'f08',
      name: '강민혁',
      handle: 'minhyuk_gp',
      status: 'online',
      gameId: null,
      activity: '런처 접속 중 · 빙판 위의 서킷 타임어택 모집',
      session: '15분 전',
      since: '2020년부터 친구',
      color: '#5C3A82',
      glyph: 'M'
    },
    {
      id: 'f09',
      name: '오수빈',
      handle: 'subin_film',
      status: 'away',
      gameId: null,
      activity: '자리 비움 · 35분 동안 입력 없음',
      session: '자리 비움',
      since: '2022년부터 친구',
      color: '#6C5A4B',
      glyph: 'O'
    },
    {
      id: 'f10',
      name: '최우진',
      handle: 'woojin_k7',
      status: 'away',
      gameId: null,
      activity: '자리 비움 · 다운로드 완료 대기 중',
      session: '자리 비움',
      since: '2023년부터 친구',
      color: '#465A69',
      glyph: 'W'
    },
    {
      id: 'f11',
      name: '배소연',
      handle: 'soyeon_map',
      status: 'offline',
      gameId: null,
      activity: '오프라인 · 마지막 접속 7시간 전',
      session: '7시간 전',
      since: '2021년부터 친구',
      color: '#4F545A',
      glyph: 'B'
    },
    {
      id: 'f12',
      name: '류건우',
      handle: 'gunwoo_salt',
      status: 'offline',
      gameId: null,
      activity: '오프라인 · 마지막 접속 어제',
      session: '어제',
      since: '2022년부터 친구',
      color: '#3F4A46',
      glyph: 'R'
    }
  ];

  /* Patch Notes — 10 Detailed Realistic Changelogs */
  const PATCH_NOTES = [
    {
      id: 'p01',
      gameId: 'g01',
      version: 'v2.4.1',
      title: '재폭풍 시야 보정 및 공성 병기 밸런스 개편',
      date: '2026-12-22',
      build: 'BUILD 88421-RC2',
      size: '1.84 GB',
      category: '밸런스',
      summary: '후반 30일차 이후 화산재 농도가 시야 계산에 과도하게 중첩되던 문제를 수정하고, 박격포 반동 페널티를 재설계했습니다.',
      changes: [
        '화산재 폭풍 구간에서 등불 소지 병사의 최소 시야를 3칸에서 4칸으로 상향했습니다.',
        '중장갑 공병의 방패 전개 시 이동력 소모를 2에서 1로 조정하고 쿨다운을 1턴 추가했습니다.',
        '붕괴된 성벽 타일 위에서 궁수 유닛의 고지대 보정이 사라지던 버그를 해결했습니다.',
        '울트라와이드(21:9, 32:9) 해상도에서 전술 지도 미니맵이 우측 경계를 넘어가던 현상을 수정했습니다.'
      ]
    },
    {
      id: 'p02',
      gameId: 'g12',
      version: 'v2.9.4',
      title: '고속 분배기 멀티스레드 엔진 및 청사진 압축 개선',
      date: '2026-12-20',
      build: 'BUILD 94102',
      size: '412 MB',
      category: '성능 최적화',
      summary: '초대형 공장 세이브 파일에서 100만 개 이상의 아이템이 벨트 위를 이동할 때 프레임 드롭을 최대 38% 줄였습니다.',
      changes: [
        '연속 직선 벨트 구간을 단일 세그먼트로 병합 계산하는 새로운 물류 커널을 적용했습니다.',
        '전력망 과부하 경보가 차단기 복구 이후에도 3초간 잔류하던 동기화 지연을 제거했습니다.',
        '청사진 문자열 내보내기 포맷의 압축률을 개선해 클립보드 용량을 45% 축소했습니다.',
        '키보드 전용 단축키로 배선 방향을 90도씩 즉시 회전하는 옵션을 추가했습니다.'
      ]
    },
    {
      id: 'p03',
      gameId: 'g48',
      version: 'v1.0.9',
      title: '극야 보급 종대 AI 경로 재탐색 및 기상 예보 HUD 개선',
      date: '2026-12-18',
      build: 'BUILD 10945',
      size: '2.35 GB',
      category: '신규 콘텐츠',
      summary: '신규 극지 횡단 시나리오 "로즈 빙붕의 겨울"을 추가하고 설상차 호송대의 크레바스 회피 판단을 고도화했습니다.',
      changes: [
        '신규 시나리오 "로즈 빙붕의 겨울" 및 전용 궤도형 설상차 2종을 추가했습니다.',
        '기압계 급강하 구간에서 6시간 선행 블리자드 경보를 표시하도록 관측 보고서를 보강했습니다.',
        '통신 중계탑 배터리가 15% 이하일 때 자동 절전 모드로 전환되는 정책을 선택할 수 있습니다.',
        '극야 45일차 세이브 로드 시 일부 연료 드럼 재고가 0으로 표시되던 치명적 오류를 수정했습니다.'
      ]
    },
    {
      id: 'p04',
      gameId: 'g02',
      version: 'v1.9.0',
      title: '대형 연료 탱크 감압 물리 및 신규 폐기 위성 6종 추가',
      date: '2026-12-16',
      build: 'BUILD 71904',
      size: '3.10 GB',
      category: '신규 콘텐츠',
      summary: '복합 격실 구조를 가진 대형 정지궤도 통신위성 6종을 추가하고, 잔류 추진제 폭발 연쇄 효과를 리워크했습니다.',
      changes: [
        '신규 4등급 해체 의뢰 "메리디안-6 통신 허브" 등 위성 6종이 계약 게시판에 등록됩니다.',
        '열절단 토치 과열 시 시각·청각 경고 단계를 3단계로 세분화했습니다.',
        '회수 베이 도킹 링에 소형 부품이 끼어 정산이 지연되던 물리 충돌 버그를 수정했습니다.',
        '자이로스코프 안정화 보조 모드에서 키보드 회전 감도를 개별 설정할 수 있습니다.'
      ]
    },
    {
      id: 'p05',
      gameId: 'g41',
      version: 'v2.5.0',
      title: '측풍 경보 레이더 레이어 및 비상 착륙 프로토콜 업데이트',
      date: '2026-12-14',
      build: 'BUILD 50218',
      size: '680 MB',
      category: '신규 콘텐츠',
      summary: '야간 돌풍 시 활주로별 측풍 성분을 실시간 벡터로 표시하며, 유압 계통 이상 항공기 시나리오를 도입했습니다.',
      changes: [
        '레이더 스코프에 활주로 방향 기준 정풍·측풍 노트(kt) 수치를 실시간 표기합니다.',
        '신규 공항 "북해 해상 허브(EKNH)" 야간 교대 4개 챌린지를 추가했습니다.',
        '복행(Go-Around) 지시 직후 고도 할당이 중복 음성으로 출력되던 문제를 고쳤습니다.',
        '색각 이상 사용자를 위한 고대비 단색 레이더 팔레트를 정식 지원합니다.'
      ]
    },
    {
      id: 'p06',
      gameId: 'g17',
      version: 'v1.4.0',
      title: '입력 선입력 판정 정교화 및 4번 수호자 패턴 조정',
      date: '2026-12-11',
      build: 'BUILD 41400',
      size: '1.12 GB',
      category: '밸런스',
      summary: '60fps 및 144fps 환경 간 패링 유효 프레임 차이를 완전히 통일하고, 보스 2페이즈 카메라 전환을 다듬었습니다.',
      changes: [
        '고주사율 모니터에서 간헐적으로 흘리기(패링) 판정이 1프레임 짧아지던 타이밍 오차를 제거했습니다.',
        '네 번째 수호자 "염전 검귀"의 3연속 베기 후 경직 창을 80ms 확대했습니다.',
        '소금 평원 안개 입자 렌더링 비용을 줄여 중급 GPU에서 최소 프레임 방어력을 높였습니다.',
        '보스 재도전 시 로딩 없이 1.5초 이내 즉시 합을 겨루는 빠른 재시작 옵션을 추가했습니다.'
      ]
    },
    {
      id: 'p07',
      gameId: 'g05',
      version: 'v3.2.0',
      title: '겨울철 선로 결빙 이벤트 및 복선 화물 교행 알고리즘',
      date: '2026-12-09',
      build: 'BUILD 32098',
      size: '940 MB',
      category: '신규 콘텐츠',
      summary: '산악 구간 분기기 히터 관리 요소가 추가되어, 한파 주의보 발령 시 제설 기관차를 우선 투입해야 합니다.',
      changes: [
        '강설량 15cm 이상 구간에서 분기기 전환 실패가 발생할 수 있으며 히터 전력 배분으로 예방 가능합니다.',
        '장거리 화물열차의 제동 거리 계산식에 경사도와 궤도 습도를 정밀 반영했습니다.',
        '시간표 편집기에서 열차 번호 일괄 복사 및 공휴일 다이아 전환 기능을 추가했습니다.',
        '300편성 이상 운행 중인 대형 지도에서 스크롤 끊김을 개선했습니다.'
      ]
    },
    {
      id: 'p08',
      gameId: 'g04',
      version: 'v1.1.2',
      title: '수중음파 반사 잔향 패치 및 격실 감압 오류 수정',
      date: '2026-12-06',
      build: 'BUILD 11207',
      size: '520 MB',
      category: '버그 수정',
      summary: '입체 음향 헤드폰 사용 시 저주파 소나 반향음이 특정 벽면을 투과하던 오디오 버그를 잡았습니다.',
      changes: [
        '제3관측실 격벽 폐쇄 이후에도 외부 수류 소음이 줄어들지 않던 음향 차폐 계산을 수정했습니다.',
        '비상 발전기 수동 점화 미니게임에서 키보드 방향키 입력이 두 번 인식되던 오류를 해결했습니다.',
        '수압 경보 UI 문구의 명암비를 높여 어두운 조명 단계에서도 수치가 명확히 보이도록 개선했습니다.',
        '엔딩 분기 3 달성 후 도전과제가 즉시 해금되지 않던 문제를 수정했습니다.'
      ]
    },
    {
      id: 'p09',
      gameId: 'g46',
      version: 'v1.2.0',
      title: '신규 8비트 위상 변조 챕터 및 진리표 검증 도구',
      date: '2026-12-03',
      build: 'BUILD 12041',
      size: '185 MB',
      category: '신규 콘텐츠',
      summary: '12개의 고급 위상 변조 회로 과제와 사용자 정의 테스트 벡터 입력기를 추가했습니다.',
      changes: [
        '제6장 "동기 위상 배열" 12개 퍼즐과 신규 3입력 지연 소자를 추가했습니다.',
        '회로 시뮬레이션 도중 특정 클럭 사이클에서 일시정지하고 노드 전압을 검사하는 스텝 디버거를 도입했습니다.',
        '오실로스코프 비교 창에서 목표 파형과 출력 파형의 차분을 강조 표시합니다.',
        '배선 되돌리기(Ctrl+Z) 히스토리를 50단계에서 200단계로 늘렸습니다.'
      ]
    },
    {
      id: 'p10',
      gameId: 'g32',
      version: 'v2.2.0',
      title: '빙면 마모 물리 리워크 및 노르웨이 야간 스테이지',
      date: '2026-11-29',
      build: 'BUILD 22015',
      size: '4.40 GB',
      category: '성능 최적화',
      summary: '스터드 타이어가 얼음을 긁어내며 생기는 러트(바퀴 자국) 마찰 모델이 차량 중량에 반응하도록 업그레이드되었습니다.',
      changes: [
        '신규 장거리 스테이지 "트롬쇠 피오르드 야간 18km"를 추가했습니다.',
        '후행 차량이 선행 차량의 스터드 자국 위를 주행할 때의 코너링 그립 변화를 정교화했습니다.',
        '텔레메트리 오버레이에 브레이크 온도 및 4륜 슬립 비율 그래프를 추가했습니다.',
        '포스피드백 휠과 키보드 어시스트 전환 시 조향 중앙 보정이 어긋나던 버그를 수정했습니다.'
      ]
    }
  ];

  const THEMES = {
    1: {
      id: 1,
      shortName: '계측기',
      fullName: '90년대 산업용 계측기 패널',
      code: 'TEKTRO-94 // BENCH UNIT',
      modeLabel: 'CH-01 · RACK ANALYZER',
      statusPrefix: 'BUS OK · 60.0Hz SYNC'
    },
    2: {
      id: 2,
      shortName: '신문조판',
      fullName: '신문 조판 (유희일보)',
      code: '유희일보 · 제48호 조간',
      modeLabel: '제2판 · 종합 문화면',
      statusPrefix: '조판 완료 · 48종 수록'
    },
    3: {
      id: 3,
      shortName: '청사진',
      fullName: '건축 청사진 도면',
      code: 'DWG-03 // CYANOTYPE 1:50',
      modeLabel: 'SHEET A1 · ORTHOGRAPHIC',
      statusPrefix: 'SCALE 1:50 · REV.04'
    },
    4: {
      id: 4,
      shortName: '포스터',
      fullName: '스위스 전시 포스터',
      code: 'KUNSTHALLE 04 // ARCHIV',
      modeLabel: 'EXHIBITION CATALOGUE',
      statusPrefix: 'INDEX 01–48 · EDITION IV'
    },
    5: {
      id: 5,
      shortName: '터미널',
      fullName: 'VT-COMMANDER TUI 터미널',
      code: 'VT-CMD v4.8 [80x25 ANSI]',
      modeLabel: '/VAULT/GAMES — TTY0',
      statusPrefix: 'READY · MEM 640K OK'
    }
  };

  window.LauncherData = {
    GAMES: GAMES,
    DOWNLOADS: DOWNLOADS,
    FRIENDS: FRIENDS,
    PATCH_NOTES: PATCH_NOTES,
    THEMES: THEMES
  };
})();
