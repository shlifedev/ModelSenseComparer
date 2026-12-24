(function () {
  'use strict';

  const RAW_GAMES = [
    ['g01','BRK-04','빙하 관제선','Northbound Signal','시뮬레이션','installed',true,142.5,'오늘',28.4,'2.4.1','2025-11-14','북극성 스튜디오','오르비트 배급',94,41,48,['극지','무전','생존'],
     '얼어붙은 해협 위의 관측 기지 7곳을 잇는 야간 해빙·무선 관제 시뮬레이션.',
     '폭설과 지자기 폭풍이 몰아치는 바렌츠 해협에서 당신은 단파 무전과 기상 레이더만으로 화물선과 쇄빙선을 유도합니다. 각 항로의 얼음 두께는 매 시간 변하며, 배터리 잔량과 선단 연료 사이에서 냉정한 결정을 내려야 합니다.',
     '세 번째 겨울 캠페인에서는 소실된 탐사 부표의 암호를 해독해 옛 연구 선단의 항적을 되살릴 수 있습니다. 물리적으로 구현된 릴레이 스위치와 기압계 패널이 모든 위기를 손끝으로 전달합니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','GTX 1660 / RX 590','32 GB SSD'],
     { archetype:'radar', palette:['#0f242c','#275c6e','#8cc4cc','#f2b84b','#e8f3f4'], seed:101, texture:'grid', layout:'band-bottom', emblem:'compass' }],

    ['g02','SOL-19','재의 수도원','Ashen Cloister','RPG','installed',true,89.2,'어제',46.8,'1.8.0','2025-09-22','흑요석 공방','서광 인터랙티브',92,33,52,['다크판타지','전술','분기도'],
     '종소리가 멈춘 고딕 대성당의 지하 서고를 탐사하며 금서를 재편하는 턴제 RPG.',
     '왕국의 연대기가 하루아침에 재로 변한 뒤, 수도원의 마지막 필사자들은 기억의 파편을 주문으로 엮어 어둠 속으로 내려갑니다. 전투는 위치와 조명 반경, 촛불의 잔여 시간을 자원으로 쓰는 정밀한 격자 전술로 진행됩니다.',
     '동료 6명의 신념은 플레이어의 선택에 따라 분열하거나 결합하며, 성당의 스테인드글라스 회랑을 복원할 때마다 새로운 엔딩 분기가 열립니다.',
     ['Windows 10/11 64-bit','Intel i5-11400 / Ryzen 5 5600','16 GB RAM','RTX 2060 / RX 6600','50 GB SSD'],
     { archetype:'cathedral', palette:['#1f1419','#592732','#c9a67a','#e5584a','#f7eee2'], seed:203, texture:'hatch', layout:'center-seal', emblem:'cross' }],

    ['g03','VLT-08','궤도 파편 청소부','Orbit Scavenger 08','액션','update',false,34.7,'4일 전',19.2,'3.1.2','2024-06-18','청동궤도 게임즈','청동궤도 게임즈',88,24,36,['우주','물리','무중력'],
     '저궤도에 흩어진 인공위성 잔해를 와이어와 추진기로 견인해 분해하는 무중력 액션.',
     '관성을 끄는 순간 모든 공구가 치명적인 투사체가 됩니다. 케이블 장력과 반동 추진을 계산해 태양광 패널을 회수하고, 대기권 재진입 타이머가 울리기 전 작업 도크로 귀환하세요.',
     '총 28개의 폐기 정거장 임무와 4인 협동 구조 모드를 포함하며, 모든 잔해 조각은 독립된 강체 물리로 충돌합니다.',
     ['Windows 10/11 64-bit','Intel i5-9400F / Ryzen 5 2600','8 GB RAM','GTX 1060 6GB','22 GB SSD'],
     { archetype:'eclipse', palette:['#111521','#26365c','#d96b38','#f5d061','#eef2fa'], seed:307, texture:'dots', layout:'top-bar', emblem:'orbit' }],

    ['g04','TRM-12','종점 없는 4호선','Line 4: Endless','퍼즐','installed',true,61.0,'오늘',6.4,'1.5.4','2026-02-09','철도공작소','인디프레스 코리아',95,29,30,['노선','최적화','미니멀'],
     '잠들지 않는 메가시티의 심야 지하철 배선과 환승 신호를 재설계하는 퍼즐.',
     '단선 복구, 급행 우회, 막차 합류까지 겹치는 복잡한 시간표 속에서 승객 정체를 0으로 유지해야 합니다. 한 번 잘못 전환한 분기기는 12분 뒤 도심 전체의 연쇄 지연으로 돌아옵니다.',
     '서울, 프라하, 오사카에서 영감을 얻은 14개 가상 노선과 커뮤니티 시간표 에디터를 제공합니다.',
     ['Windows 10/11 64-bit','Intel i3-8100 / Ryzen 3 3200G','8 GB RAM','Intel Iris Xe / GTX 750','8 GB SSD'],
     { archetype:'transit', palette:['#f2efe6','#183254','#d1422e','#2f8f5b','#15191f'], seed:419, texture:'clean', layout:'split-left', emblem:'node' }],

    ['g05','MRN-21','안개 항구 레코드','Foghorn Harbor','어드벤처','downloading',false,12.4,'1주 전',33.6,'1.2.0','2026-05-03','소금바람 팀','항만 출판사',90,15,28,['미스터리','녹음','탐험'],
     '폐쇄된 등대 마을의 카세트테이프를 복원하며 1978년의 실종 사건을 쫓는 추리 어드벤처.',
     '지향성 마이크를 들고 부두, 조선소, 방파제를 걸으며 바람에 묻힌 단서와 파형 흔적을 모읍니다. 주파수를 걸러내면 서로 모순되는 증언 사이의 진짜 타임라인이 드러납니다.',
     '2시간 동안 마을 전체의 조수 간만이 변하고, 간조 때만 열리는 해저 창고에 결정적인 필름 릴이 숨겨져 있습니다.',
     ['Windows 10/11 64-bit','Intel i5-9600 / Ryzen 5 3500','16 GB RAM','GTX 1650 Super','36 GB SSD'],
     { archetype:'wave', palette:['#d7e2e4','#1d4654','#3d737f','#d9843b','#10242c'], seed:521, texture:'lines', layout:'band-bottom', emblem:'beacon' }],

    ['g06','BRS-77','황동 요새 전선','Brass Bastion','전략','installed',false,218.9,'2일 전',24.1,'4.0.3','2023-10-12','철갑 아틀리에','메리디안 인터랙티브',91,48,60,['실시간전략','디젤펑크','공성'],
     '증기 기관 열차와 야전 포대를 조합해 산악 요새를 돌파하는 실시간 전략 게임.',
     '지형 고저차와 포탄 풍향이 탄착군을 결정하므로, 정찰 기구의 높이를 확보하지 못한 포격은 아군 참호로 떨어질 수 있습니다. 보급 철도가 끊기면 전선의 전차가 그대로 멈춰 섭니다.',
     '멀티플레이어 3v3 지형 점령전과 리플레이 궤적 분석기를 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-10600 / Ryzen 5 3600X','16 GB RAM','RTX 2060 / RX 5700','28 GB SSD'],
     { archetype:'monolith', palette:['#23201b','#6b5839','#c49f59','#8a2f22','#f4ebd9'], seed:613, texture:'hatch', layout:'corner-stamp', emblem:'chevron' }],

    ['g07','RED-03','레드라인 1989','Redline 1989','레이싱','installed',true,73.8,'어제',41.5,'2.1.0','2025-03-27','터보노트 랩','오버드라이브 배급',89,22,40,['아케이드','야간도로','드리프트'],
     '빗길 고속도로와 해안 고가도로를 누비는 로우-그립 나이트 레이싱.',
     '과장된 부스트 대신 변속 타이밍, 타이어 온도, 노면 배수량으로 코너 진입 속도가 갈립니다. 80년대 후반 랠리 사양 세단 18종을 직접 세팅해 새벽 타임어택 기록에 도전하세요.',
     '고스트 차량 비교와 수동 클러치·H쉬프터 입력을 완벽히 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-11600K / Ryzen 5 5600X','16 GB RAM','RTX 3060 / RX 6600 XT','45 GB SSD'],
     { archetype:'speed', palette:['#191112','#8f1f24','#f2a33a','#f4f1ea','#fff8ed'], seed:709, texture:'scan', layout:'diag-band', emblem:'arrow' }],

    ['g08','SND-42','모래시계 유목단','Dunes of Meridian','전략','not_installed',false,0,'미플레이',18.9,'1.0.8','2026-08-19','사막나침반','오르비트 배급',87,0,44,['생존전략','카라반','경제'],
     '계절풍을 따라 오아시스 도시 사이를 오가는 대규모 대상단 경영·탐험 전략.',
     '물주머니와 낙타의 체력, 염분과 향신료 시세의 변동을 읽어 200km 사막을 횡단해야 합니다. 모래폭풍이 불면 모든 지도가 어긋나 별자리를 기준으로 새 항로를 개척해야 합니다.',
     '교역로가 번영할수록 도시의 세율이 변하고 경쟁 길드가 우물을 선점합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400 / Ryzen 5 2600','8 GB RAM','GTX 1050 Ti','20 GB SSD'],
     { archetype:'dune', palette:['#edd6ad','#ba5a2c','#6b2e1f','#1c4c59','#26140c'], seed:811, texture:'dots', layout:'top-bar', emblem:'sun' }],

    ['g09','DGN-15','철창과 주사위','Cages & Dice','로그라이크','installed',true,156.3,'오늘',2.8,'1.9.7','2024-11-30','오각형 스튜디오','인디프레스 코리아',96,51,55,['덱빌딩','던전','고난도'],
     '6면체 주사위의 눈을 직접 깎아 개조하는 턴제 지하 감옥 로그라이크.',
     '매 층마다 대장장이와 도박사가 나타나 당신의 주사위 면을 지우거나 독침·반사·재굴림 각인을 새깁니다. 한 번의 굴림이 14연속 콤보를 부르기도 하고, 욕심부린 과부하가 모든 방어도를 깨트리기도 합니다.',
     '일일 시드 도전과 12단계 죄수 수칙 모드로 무한에 가까운 반복 플레이를 보장합니다.',
     ['Windows 10/11 64-bit','Dual Core 2.4 GHz','4 GB RAM','DirectX 11 GPU','4 GB SSD'],
     { archetype:'dungeon', palette:['#1c1f24','#4a535e','#d8c593','#c9473a','#f3efe6'], seed:907, texture:'grid', layout:'split-right', emblem:'die' }],

    ['g10','KLR-09','백야의 총구','Whiteout Corridor','슈터','update',false,49.6,'5일 전',58.3,'1.4.5','2025-12-04','빙원 인터랙티브','서광 인터랙티브',84,18,45,['전술FPS','설원','협동'],
     '가시거리 15m 눈보라 속에서 발자국과 탄피 소리로 승부하는 전술 분대 슈터.',
     '체력 자동 회복은 없으며, 탄창을 갈아 끼울 때 남은 탄약이 그대로 저장됩니다. 열화상 광학은 배터리가 짧고 총성은 300m 밖의 순찰대까지 불러모읍니다.',
     '6개의 비선형 산악 기지 침투 작전과 2~4인 코옵 브리칭 시나리오가 수록되어 있습니다.',
     ['Windows 10/11 64-bit','Intel i7-10700 / Ryzen 7 3700X','16 GB RAM','RTX 3060 Ti / RX 6700 XT','62 GB SSD'],
     { archetype:'mountain', palette:['#e6edf2','#253c4f','#708fa6','#d44732','#101d29'], seed:1013, texture:'clean', layout:'band-top', emblem:'reticle' }],

    ['g11','NOI-06','비 오는 골목의 증인','Rain Alley Witness','어드벤처','installed',false,21.4,'9일 전',14.7,'1.1.3','2025-07-11','네온필름 공작소','항만 출판사',91,19,24,['누아르','심문','단편'],
     '하루 밤 새벽 4시까지 5명의 용의자를 교차 심문하는 하드보일드 누아르 어드벤처.',
     '재떨이 위에 남은 담배 길이, 젖은 코트 자락, 공중전화 통화료 영수증을 조합해 알리바이의 허점을 파고듭니다. 압박의 수위를 높이면 증인은 거짓말을 하거나 입을 닫아버립니다.',
     '실제 흑백 필름의 콘트라스트와 재즈 트리오 라이브 녹음을 바탕으로 한 몰입형 연출이 돋보입니다.',
     ['Windows 10/11 64-bit','Intel i3-9100 / Ryzen 3 3100','8 GB RAM','GTX 960 / RX 560','16 GB SSD'],
     { archetype:'noir', palette:['#121316','#3a3d45','#c9c3b6','#c43d2b','#f7f4ec'], seed:1109, texture:'lines', layout:'vertical-spine', emblem:'blinds' }],

    ['g12','MCH-55','발키리 중공업 55','Valkyrie Works 55','액션','installed',true,112.0,'어제',64.2,'2.7.0','2024-08-29','하늘강철 스튜디오','메리디안 인터랙티브',93,37,50,['메카','커스터마이징','보스전'],
     '유압 출력과 열역학 한계를 조율하며 40톤 보행 병기를 모는 고속 메카 액션.',
     '부품 180여 종을 조합하면 관절 회전 속도와 냉각팬 소음까지 달라집니다. 방패 대신 장갑 각도로 도탄을 유도하는 근접 공방전이 보스전의 핵심입니다.',
     '아레나 랭킹전과 격납고 데칼 편집기, 비행 시험장 샌드박스를 제공합니다.',
     ['Windows 10/11 64-bit','Intel i7-11700 / Ryzen 7 5800X','16 GB RAM','RTX 3070 / RX 6800','68 GB SSD'],
     { archetype:'mecha', palette:['#2b302e','#526352','#e08a24','#d7ddd5','#f4f7f2'], seed:1217, texture:'grid', layout:'corner-stamp', emblem:'hex' }],

    ['g13','PRZ-02','유리 정원의 굴절','Prism Conservatory','퍼즐','installed',false,18.9,'12일 전',9.1,'1.3.1','2026-01-16','분광 연구소','인디프레스 코리아',89,21,25,['광학','건축','잔잔함'],
     '식물원 천장의 태양광을 크리스탈 거울로 분할해 희귀 꽃을 깨우는 광학 퍼즐.',
     '파장별로 다른 잎사귀가 반응하며, 두 색이 겹칠 때만 열리는 온실 격벽이 나타납니다. 계절에 따라 태양 고도가 바뀌어 같은 퍼즐도 전혀 다른 해법을 요구합니다.',
     '90개 수작업 온실 방과 어쿠스틱 첼로 사운드트랙이 함께합니다.',
     ['Windows 10/11 64-bit','Intel i5-7400 / Ryzen 3 2200G','8 GB RAM','GTX 1050','10 GB SSD'],
     { archetype:'crystal', palette:['#f0f5f4','#1c5f63','#49a69d','#e5a04d','#0d2f31'], seed:1303, texture:'clean', layout:'center-seal', emblem:'prism' }],

    ['g14','SYN-84','카세트 오디세이 84','Cassette Odyssey 84','리듬','installed',true,43.2,'오늘',11.6,'2.0.5','2025-04-08','테이프데크 게임즈','오버드라이브 배급',92,31,38,['리듬','신스','드라이브'],
     '아날로그 테이프의 늘어진 피치와 드럼 머신 비트에 맞춰 주행하는 리듬 드라이빙.',
     '3개 차선과 테이프 감기 스위치를 동시에 조작해 구간별 템포 변화를 타넘습니다. 40곡 이상의 오리지널 일렉트로닉·시티팝 트랙이 BPM 86부터 174까지 수록되어 있습니다.',
     '외부 MIDI 컨트롤러 매핑과 레이턴시 1ms 단위 보정 툴을 내장합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400 / Ryzen 5 2600','8 GB RAM','GTX 1060','13 GB SSD'],
     { archetype:'synthgrid', palette:['#1a1420','#52242c','#e85c41','#f2c14e','#faf3e8'], seed:1423, texture:'scan', layout:'band-bottom', emblem:'cassette' }],

    ['g15','HRD-14','청동 왕관의 서약','Oath of Bronze','전략','paused',false,5.2,'3주 전',38.4,'1.6.2','2024-05-21','서사전략실','메리디안 인터랙티브',86,4,56,['대전략','외교','고대'],
     '철기가 퍼지기 직전의 청동 도시국가들을 통합하거나 붕괴시키는 턴제 대전략.',
     '전쟁보다 구리 광산 독점과 혼인 동맹, 곡물 비축량이 제국의 수명을 좌우합니다. 가뭄이 3년 지속되면 동맹국들이 먼저 성문을 닫아버립니다.',
     '600년 연대기 시나리오와 8인 동시 턴 멀티플레이를 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-9400 / Ryzen 5 3600','16 GB RAM','GTX 1650','40 GB SSD'],
     { archetype:'heraldic', palette:['#233329','#4d6b47','#d1a954','#9b362b','#f2ecdc'], seed:1511, texture:'hatch', layout:'top-bar', emblem:'shield' }],

    ['g16','GEO-31','등고선 수색대','Contour Search','시뮬레이션','installed',false,28.7,'6일 전',15.3,'1.4.0','2025-10-05','지형측량소','북극성 배급',88,16,32,['구조','지도','산악'],
     '지형도와 나침반만으로 조난자의 좌표를 삼각 측량해 구조하는 산악 수색대 게임.',
     'GPS가 먹통인 협곡에서는 능선의 기울기와 계곡 물소리만으로 현재 위치를 추론해야 합니다. 일몰 전에 임시 텐트를 치지 못하면 대원들의 체온이 급격히 떨어집니다.',
     '실제 수색 교범을 기반으로 제작된 무전 보고 절차가 긴장감을 더합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400 / Ryzen 5 2600','8 GB RAM','GTX 1060','18 GB SSD'],
     { archetype:'contour', palette:['#e8e4d4','#385e46','#8a6337','#cc4426','#1c261d'], seed:1607, texture:'dots', layout:'split-left', emblem:'peak' }],

    ['g17','KRN-05','고철 도크의 연금술사','Scrapdock Alchemist','시뮬레이션','installed',false,67.5,'3일 전',21.8,'2.2.1','2025-02-14','항구공작소','인디프레스 코리아',87,25,40,['제작','공장','해양'],
     '좌초한 화물선에서 부품을 건져 올려 수상 정제소를 조립하는 자동화 시뮬레이션.',
     '조류 세기가 6시간 주기로 반전되어 컨베이어와 수차 발전의 효율을 계속 재배치해야 합니다. 녹슨 강판을 용해해 합금 파이프로 이어 붙이는 손맛이 뛰어납니다.',
     '3단계 수압 펌프 설계와 청사진 공유 코드를 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','GTX 1660','24 GB SSD'],
     { archetype:'monolith', palette:['#1f3038','#3e6370','#d97834','#d8ccb8','#eff4f5'], seed:1709, texture:'grid', layout:'band-bottom', emblem:'gear' }],

    ['g18','BLD-90','유성우의 맹세','Meteor Oath','RPG','not_installed',false,0,'미플레이',52.1,'1.0.4','2026-10-08','별빛서재','서광 인터랙티브',90,0,50,['액션RPG','탐험','오픈월드'],
     '70년 주기의 혜성이 돌아온 대륙을 횡단하며 봉인된 탑을 깨우는 액션 RPG.',
     '밤하늘의 유성 위치에 따라 몬스터의 속성과 고대 문양이 실시간으로 바뀝니다. 검과 천체 관측기, 밧줄 갈고리를 활용해 절벽 위 천문대에 오르세요.',
     '120종 이상의 야생 동식물 도감과 캠프 요리 버프 시스템을 담았습니다.',
     ['Windows 10/11 64-bit','Intel i7-10700 / Ryzen 5 5600X','16 GB RAM','RTX 3060 / RX 6700 XT','56 GB SSD'],
     { archetype:'eclipse', palette:['#0e1b29','#1f4566','#c7522a','#f0cf7b','#eef4fa'], seed:1811, texture:'dots', layout:'center-seal', emblem:'star' }],

    ['g19','TNL-11','환승 구역 B3','Transfer Zone B3','공포','installed',false,9.8,'15일 전',17.5,'1.2.4','2025-10-31','지하철 3번 출구','항만 출판사',86,11,22,['심리공포','1인칭','청각'],
     '마지막 열차가 지나간 뒤 20분 동안 닫히지 않는 지하 환승 통로를 탈출하는 심리 공포.',
     '천장 형광등의 깜빡임 주기와 비상 안내 방송의 미세한 음정 왜곡만이 위험을 알려줍니다. 되돌아보면 방금 지나온 계단의 칸 수가 달라져 있습니다.',
     '총 5가지 결말과 무작위 이상 현상 조합으로 짧은 시간 안에 강한 긴장을 남깁니다.',
     ['Windows 10/11 64-bit','Intel i5-9400 / Ryzen 5 2600','8 GB RAM','GTX 1650','20 GB SSD'],
     { archetype:'noir', palette:['#101514','#2a3b34','#9fb09c','#c94a38','#ebf2ea'], seed:1901, texture:'scan', layout:'diag-band', emblem:'door' }],

    ['g20','FRL-26','바람개비 택배','Pinwheel Express','어드벤처','installed',true,16.2,'5일 전',7.8,'1.7.0','2025-06-02','초원우체국','인디프레스 코리아',93,20,24,['힐링','비행','배달'],
     '경비행기를 몰아 섬마을 22곳에 편지와 과일 상자를 배달하는 온기 있는 비행 어드벤처.',
     '상승기류와 구름 그림자를 읽어 연료를 아끼고, 해질녘 등대 불빛에 맞춰 간이 활주로에 착륙합니다. 마을 주민들의 답장을 읽다 보면 섬 전체의 계절 이야기가 이어집니다.',
     '자유 비행 모드와 포토 필름 카메라 기능이 포함되어 있습니다.',
     ['Windows 10/11 64-bit','Intel i3-10100 / Ryzen 3 3200G','8 GB RAM','GTX 1050 Ti','9 GB SSD'],
     { archetype:'wave', palette:['#f4eedc','#d96c4a','#3c7894','#2e5c4a','#1a252c'], seed:2003, texture:'clean', layout:'top-bar', emblem:'wing' }],

    ['g21','VRS-44','암호 해독실 44','Cipher Desk 44','퍼즐','installed',false,39.4,'2일 전',4.2,'1.4.2','2025-01-23','문자조합','북극성 배급',94,28,32,['암호','논리','타이핑'],
     '냉전기 외교 전문과 위성 사진 캡션을 대조해 암호 체계를 깨트리는 문서 퍼즐.',
     '종이 사전과 투명 필름 자를 겹쳐 글자 빈도수를 추적하고, 수작업 메모지에 가설을 적어 검증합니다. 힌트 시스템 대신 동료 암호관의 논리적인 반문을 제공합니다.',
     '48개의 역사적·가상 전문과 사용자 제작 암호 챌린지를 지원합니다.',
     ['Windows 10/11 64-bit','Dual Core 2.0 GHz','4 GB RAM','Integrated GPU','5 GB SSD'],
     { archetype:'radar', palette:['#e8e2cf','#2e3a2b','#803828','#c7963e','#161c15'], seed:2111, texture:'grid', layout:'split-right', emblem:'key' }],

    ['g22','RCH-60','철의 합창','Iron Chorus','슈터','downloading',false,8.6,'10일 전',71.4,'0.9.8','2026-09-12','강철악보','메리디안 인터랙티브',85,7,48,['협동슈터','생존','사운드'],
     '지하 터널로 쏟아지는 기계 군단을 공명 스피커와 레일건으로 막는 4인 협동 슈터.',
     '탄약 상자를 옮기는 동안 팀원들은 펄스 방벽의 주파수를 맞춰야 합니다. 음악 템포가 올라갈수록 적들의 파형도 동기화되어 전장이 거대한 악기가 됩니다.',
     '9개의 방어 거점과 무기 공진 개조 트리를 포함합니다.',
     ['Windows 10/11 64-bit','Intel i7-10700K / Ryzen 7 3700X','16 GB RAM','RTX 3070 / RX 6800','75 GB SSD'],
     { archetype:'synthgrid', palette:['#121619','#32424d','#cf452a','#78c4b0','#f2f6f5'], seed:2207, texture:'scan', layout:'band-top', emblem:'wave' }],

    ['g23','PLR-16','소금 사막 그랑프리','Saltflat Grand Prix','레이싱','installed',false,26.1,'8일 전',29.3,'1.3.8','2025-05-17','백사장 모터스','오버드라이브 배급',87,14,34,['고속레이싱','타임트라이얼','직선'],
     '시속 480km 제트 터빈 머신으로 끝없는 소금 평원을 가르는 초고속 레이싱.',
     '미세한 조향 하나가 공기역학 자세를 무너뜨립니다. 바람 방향에 맞춰 공기 흡입구를 열고, 열팽창이 한계에 달하기 전 결승선을 통과하세요.',
     '전 세계 랭킹 100위 리플레이 다운로드와 차체 무게중심 튜닝을 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-11400 / Ryzen 5 5600','16 GB RAM','RTX 2070 / RX 6600 XT','32 GB SSD'],
     { archetype:'speed', palette:['#eef1f2','#22303c','#e06324','#1f6b8f','#101920'], seed:2309, texture:'lines', layout:'split-left', emblem:'arrow' }],

    ['g24','ARC-07','가을 성벽 연대기','Autumn Ramparts','로그라이크','update',false,54.8,'어제',8.9,'1.6.1','2025-11-02','붉은잎 공작소','인디프레스 코리아',91,34,42,['타워디펜스','로그라이크','계절'],
     '성벽의 높이와 숲의 그림자를 활용해 매해 가을 침공을 막는 로그라이크 방어전.',
     '단풍나무를 베어 투석기를 만들면 시야가 넓어지지만, 방풍림이 사라져 바람 방향 공격에 취약해집니다. 해마다 무작위로 주어지는 석공·목수 유물이 방어선의 구조를 바꿉니다.',
     '20년 수성 캠페인과 끝없는 겨울 모드가 탑재되어 있습니다.',
     ['Windows 10/11 64-bit','Intel i5-8400 / Ryzen 5 2400G','8 GB RAM','GTX 1050 Ti','10 GB SSD'],
     { archetype:'heraldic', palette:['#efe6d6','#a63d28','#495e3a','#d49238','#241914'], seed:2417, texture:'hatch', layout:'corner-stamp', emblem:'shield' }],

    ['g25','HZN-33','심해 시추선 케플러','Kepler Trench','공포','not_installed',false,0,'미플레이',36.2,'1.0.2','2026-11-06','심해공방','북극성 배급',89,0,30,['심해','생존공포','수압'],
     '수심 6,400m 시추선에서 누수 격벽을 잠그며 원인을 추적하는 밀폐 생존 공포.',
     '해수면과의 유일한 통신선인 광케이블이 끊어지고, 산소 탱크와 비상 조명 중 하나에만 전력을 배정해야 합니다. 선체 외부 음파 탐지기에 잡히는 물체는 일정한 주기로 선체를 두드립니다.',
     '실제 수압 밸브 조작과 3D 입체 수중 음향으로 극한의 폐쇄감을 구현했습니다.',
     ['Windows 10/11 64-bit','Intel i5-11400 / Ryzen 5 5600','16 GB RAM','RTX 2060 Super','40 GB SSD'],
     { archetype:'contour', palette:['#0a1a24','#184054','#458496','#e88c38','#e6f4f7'], seed:2503, texture:'lines', layout:'band-bottom', emblem:'sonar' }],

    ['g26','MTX-88','마천루 택배 88','Skyline Courier 88','액션','installed',false,24.3,'4일 전',16.4,'1.5.0','2025-08-12','수직도시 팀','오버드라이브 배급',88,18,35,['파쿠르','스피드런','도시'],
     '비 오는 고층 빌딩 옥상과 옥외 광고판을 건너뛰며 기밀 서류를 배달하는 파쿠르 액션.',
     '점프 타이밍과 착지 구르기, 빗물 배수관 슬라이딩을 연결해 가속도를 잃지 않는 것이 핵심입니다. 옥상마다 3가지 이상 다른 단축 경로가 숨어 있습니다.',
     '고스트 경쟁 모드와 스테이지 타임라인 에디터를 제공합니다.',
     ['Windows 10/11 64-bit','Intel i5-9600K / Ryzen 5 3600','16 GB RAM','GTX 1660 Super','19 GB SSD'],
     { archetype:'monolith', palette:['#f0ece1','#19202b','#e34b2b','#3063a6','#11151b'], seed:2609, texture:'clean', layout:'vertical-spine', emblem:'box' }],

    ['g27','GLX-10','성좌 정원사','Constellation Gardener','퍼즐','installed',true,31.0,'6일 전',5.5,'1.2.9','2026-03-14','천문정원','인디프레스 코리아',93,26,28,['우주','연결','편안함'],
     '죽어가는 성단 사이에 중력 덩굴을 심어 새로운 별자리를 피워내는 공간 퍼즐.',
     '각 별의 질량이 빛줄기를 휘게 만드므로, 궤도를 비틀어 두 개의 쌍성을 정확히 공명시켜야 합니다. 제한 시간 없이 별자리 도감 120종을 천천히 채울 수 있습니다.',
     '직접 만든 별자리를 PNG 포스터로 내보내는 기능도 들어 있습니다.',
     ['Windows 10/11 64-bit','Intel i3-8100','8 GB RAM','Intel UHD 630','6 GB SSD'],
     { archetype:'eclipse', palette:['#101d1c','#26594f','#e3b85b','#d96a4e','#f2efe3'], seed:2713, texture:'dots', layout:'center-seal', emblem:'star' }],

    ['g28','BTL-29','붉은 철길 29','Crimson Rail 29','RPG','installed',false,78.4,'2일 전',44.0,'1.9.1','2024-12-19','기차역 스튜디오','서광 인터랙티브',91,29,48,['서부','턴제','열차'],
     '무법지대를 가로지르는 무장 증기 열차를 이끌며 정거장마다 동료를 영입하는 턴제 RPG.',
     '열차 객차를 의료칸·포탑칸·화물칸으로 자유롭게 연결하면 전투 중 엄폐 위치와 지원 스킬이 달라집니다. 연료 석탄과 물자가 떨어지면 강도단과의 협상이 불가피합니다.',
     '4명의 주역 열차장이 각기 다른 종착역 서사를 지닙니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','GTX 1660 / RX 5600 XT','48 GB SSD'],
     { archetype:'transit', palette:['#2b1815','#7a2e22','#e0a64b','#d9cfc1','#fbf3e6'], seed:2801, texture:'hatch', layout:'band-bottom', emblem:'node' }],

    ['g29','RTM-04','타자기와 메트로놈','Typewriter & Metronome','리듬','installed',false,19.7,'1주 전',3.1,'1.4.8','2025-09-09','활자공방','인디프레스 코리아',90,17,24,['리듬','타이핑','스윙'],
     '재즈 스윙 리듬에 맞춰 타자기 캐리지를 리턴하며 기사를 완성하는 리듬 타이핑 게임.',
     '강세 박자에 정확히 키를 두드리면 활자가 굵게 찍히며 보너스 점수가 붙습니다. 잉크 리본이 닳아갈 때 한 박자 쉬어 갈아 끼우는 리듬 브레이크가 묘미입니다.',
     '한글·영문 자판 모드를 모두 지원하며, 오리지널 빅밴드 26곡이 수록됩니다.',
     ['Windows 10/11 64-bit','Dual Core 2.4 GHz','4 GB RAM','Integrated GPU','4 GB SSD'],
     { archetype:'dungeon', palette:['#efe8da','#1f1d1b','#a33022','#385c75','#161413'], seed:2903, texture:'clean', layout:'top-bar', emblem:'die' }],

    ['g30','CYS-52','동토의 굴삭기','Permafrost Rig','시뮬레이션','not_installed',false,0,'미플레이',27.6,'1.1.0','2026-06-25','중장비 연구소','메리디안 인터랙티브',83,0,36,['중장비','채굴','경영'],
     '영구 동토층 아래의 고대 광맥을 시추하고 지반 붕괴를 막는 중장비 운용 시뮬레이션.',
     '얼음층이 녹아내리기 전에 배수관을 묻고 굴삭기 버킷 각도를 미세하게 제어해야 합니다. 겨울이 길어질수록 디젤 발전기의 소음이 작업장의 긴장을 키웁니다.',
     '4인 협동 시추 현장에서 굴삭·운반·측량 역할을 나눌 수 있습니다.',
     ['Windows 10/11 64-bit','Intel i5-10600 / Ryzen 5 3600','16 GB RAM','RTX 2060','30 GB SSD'],
     { archetype:'mountain', palette:['#2b3338','#657a85','#e09b2d','#dfe8ec','#f7fafb'], seed:3011, texture:'grid', layout:'split-right', emblem:'peak' }],

    ['g31','WSP-18','안개 속 정원사들','Mistkeepers','전략','installed',false,42.0,'5일 전',14.2,'1.5.2','2025-07-30','이끼스튜디오','북극성 배급',88,21,34,['전술','생태','턴제'],
     '독성 안개가 번지는 계곡에 풍차와 수로를 세워 마을을 지키는 생태 전술 전략.',
     '바람이 부는 방향마다 안개가 흘러가므로, 단단한 성벽보다 공기를 돌리는 숲과 둑의 배치가 중요합니다. 계절이 끝날 때마다 희귀 식물의 씨앗을 보상받습니다.',
     '6개 기후대와 시나리오 생성기를 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400 / Ryzen 5 2600','8 GB RAM','GTX 1060','16 GB SSD'],
     { archetype:'contour', palette:['#1f3328','#4f7556','#c4d19f','#d97f36','#eff5e6'], seed:3109, texture:'dots', layout:'band-top', emblem:'leaf' }],

    ['g32','SGN-66','66번 기지 방화벽','Outpost 66 Firewall','슈터','paused',false,14.5,'2주 전',48.9,'1.3.4','2025-04-28','볼트코어 게임즈','오버드라이브 배급',86,9,40,['아레나FPS','웨이브','하이스코어'],
     '사막 레이더 기지로 밀려오는 드론 편대를 90년대식 고속 이동으로 격추하는 아레나 슈터.',
     '로켓 점프와 가드 패링을 섞으면 짧은 무적 프레임과 함께 체력이 회복됩니다. 각 무기의 보조 사격이 다른 무기와 시너지를 일으켜 끊임없는 무기 교체를 유도합니다.',
     '무한 챌린지 랩과 데모 리플레이 공유 기능이 기본 탑재되어 있습니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','RTX 2060 / RX 6600','52 GB SSD'],
     { archetype:'mecha', palette:['#1c1a17','#b84824','#e6b84c','#3d4f49','#f8f3e8'], seed:3203, texture:'scan', layout:'diag-band', emblem:'reticle' }],

    ['g33','NBL-01','성당의 천문학자','Astronomer of St. Jude','어드벤처','installed',false,23.9,'11일 전',19.0,'1.0.9','2026-04-11','황금컴퍼스','항만 출판사',92,22,26,['역사','퍼즐어드벤처','천문'],
     '1612년 북부 대성당의 종탑에서 망원경 렌즈를 갈아 금단의 일식을 관측하는 어드벤처.',
     '황동 사분의와 촛불 시계를 직접 맞춰 관측 일지를 채우다 보면, 수도원의 권력 다툼과 얽힌 오래된 밀서가 드러납니다. 사실적인 고문서 텍스처와 합창 선율이 분위기를 압도합니다.',
     '모든 천문 계산은 실제 행성 궤도 공식의 근사치를 바탕으로 작동합니다.',
     ['Windows 10/11 64-bit','Intel i5-9400 / Ryzen 5 2600','8 GB RAM','GTX 1650','22 GB SSD'],
     { archetype:'cathedral', palette:['#172338','#2e4e73','#d9b65c','#b04132','#f5efe0'], seed:3307, texture:'hatch', layout:'center-seal', emblem:'sun' }],

    ['g34','DSR-72','열사의 편지','Letters in Heat','어드벤처','installed',false,11.3,'3주 전',8.2,'1.1.7','2025-08-24','붉은모래','인디프레스 코리아',89,14,18,['내러티브','여행','우편'],
     '폐선된 철길 위 사막 역들을 횡단하며 주인 잃은 엽서를 전달하는 짧은 서사 여행.',
     '낮에는 체온을 피해 그늘에서 쉬고, 해가 진 뒤 은하수 아래를 걸으며 지나간 시대의 목소리를 기록합니다. 플레이어가 쓴 한 줄의 감상이 다음 정거장의 비석에 새겨집니다.',
     '4시간 분량의 압축된 스토리와 12곡의 기타 독주곡이 담겼습니다.',
     ['Windows 10/11 64-bit','Intel i3-8100','8 GB RAM','GTX 750 Ti','9 GB SSD'],
     { archetype:'dune', palette:['#38211b','#9e432e','#e89c4f','#f0e2c8','#fff6e6'], seed:3413, texture:'lines', layout:'band-bottom', emblem:'sun' }],

    ['g35','CRY-24','빙결 석영 실험실','Cryo Quartz Lab','퍼즐','installed',false,27.4,'4일 전',6.7,'1.4.6','2026-01-29','극저온 게임즈','북극성 배급',90,23,28,['물리퍼즐','얼음','실험'],
     '온도 구역을 분할해 물·수증기·얼음 결정을 바꿔가며 시험실을 돌파하는 퍼즐.',
     '단 1도의 차이로 발판이 깨지거나 도체가 절연체로 바뀝니다. 열교환 파이프 하나를 어디에 연결하느냐에 따라 방 전체의 상태가 연쇄적으로 달라집니다.',
     '본편 72개 챔버와 2인 협력 실험 모드를 제공합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400','8 GB RAM','GTX 1050','8 GB SSD'],
     { archetype:'crystal', palette:['#102233','#265980','#78b6db','#f0f7fc','#ffffff'], seed:3511, texture:'grid', layout:'split-left', emblem:'prism' }],

    ['g36','HBR-17','수평선 17노트','17 Knots Horizon','시뮬레이션','not_installed',false,0,'미플레이',22.5,'1.0.5','2026-07-04','항해일지 팀','오르비트 배급',87,0,34,['요트','기상','모험'],
     '무풍 지대와 폭풍대를 뚫고 남반구 회항 기록에 도전하는 정통 범선 항해 시뮬레이션.',
     '돛의 각도, 해류 방향, 밧줄 장력을 수동으로 조정해 선속 17노트를 지켜냅니다. 육분의로 위도를 측정하고, 저녁마다 항해 일지를 적어 후원사의 신뢰를 유지하세요.',
     '동적 파고 모델과 전 세계 8개의 실제 해협 풍향 프리셋을 담았습니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','GTX 1660','25 GB SSD'],
     { archetype:'wave', palette:['#102c40','#245c7d','#5a9db5','#e86f38','#edf5f7'], seed:3607, texture:'lines', layout:'top-bar', emblem:'compass' }],

    ['g37','TWR-09','제9시계탑 정비공','Clocktower Tech 09','액션','installed',false,37.1,'3일 전',15.8,'1.8.3','2025-05-03','톱니공방','인디프레스 코리아',91,27,36,['플랫포머','타이밍','기계'],
     '거대한 도시 시계탑의 태엽이 풀리기 전 톱니 사이를 질주해 수리하는 정밀 플랫포머.',
     '매초 정확히 울리는 초침 박자에 맞춰 철문이 열리고 추가 흔들립니다. 스패너를 꽂아 톱니를 잠깐 멈추는 기술이 콤보 이동의 열쇠입니다.',
     '초당 120프레임 고정 물리 엔진과 스피드런 분할 타이머를 지원합니다.',
     ['Windows 10/11 64-bit','Intel i5-7500','8 GB RAM','GTX 1050 Ti','17 GB SSD'],
     { archetype:'cathedral', palette:['#efe4cf','#382e24','#a67229','#2a5966','#1a1410'], seed:3719, texture:'hatch', layout:'corner-stamp', emblem:'gear' }],

    ['g38','GRV-61','자갈길 랠리 61','Gravel Rally 61','레이싱','installed',false,52.6,'어제',34.2,'2.0.1','2025-09-18','먼지바람 랩','오버드라이브 배급',93,30,40,['랠리','시뮬레이션','비포장'],
     '협곡 비포장 도로와 숲속 흙길에서 코드라이버의 음성 안내만 믿고 달리는 랠리 게임.',
     '자갈이 깊을수록 제동 거리가 늘어나고, 물웅덩이를 밟으면 한쪽 바퀴가 꺾입니다. 구간마다 수리 시간이 제한되어 있어 야간 헤드램프와 서스펜션 중 하나를 포기해야 할 때가 옵니다.',
     '실제 기상 데이터 연동과 24개 스테이지 챔피언십을 제공합니다.',
     ['Windows 10/11 64-bit','Intel i5-11400 / Ryzen 5 5600','16 GB RAM','RTX 3060 / RX 6600 XT','38 GB SSD'],
     { archetype:'speed', palette:['#2e3326','#5a6645','#d9842b','#e8e2d0','#f7f5ee'], seed:3803, texture:'dots', layout:'band-bottom', emblem:'arrow' }],

    ['g39','FLX-13','네온 없는 도쿄 13','Silent Sector 13','로그라이크','installed',true,84.5,'오늘',12.9,'2.3.0','2025-12-22','회색전선','서광 인터랙티브',94,40,46,['사이버펑크','잠입','턴제'],
     '전력이 끊긴 구시가지 빌딩을 손전등과 케이블 절단기로 오가는 턴제 잠입 로그라이크.',
     '적 경비원의 시야각뿐 아니라 콘크리트 바닥의 유리 파편 소리까지 계산해야 합니다. 해킹은 3턴 안에 끝내야 역추적을 피할 수 있습니다.',
     '층마다 달라지는 전력망 구조도와 8종의 요원 장비 트리를 갖췄습니다.',
     ['Windows 10/11 64-bit','Intel i5-8400 / Ryzen 5 2600','8 GB RAM','GTX 1060','14 GB SSD'],
     { archetype:'dungeon', palette:['#0f1417','#2f4048','#d6b347','#d44732','#eef2f0'], seed:3911, texture:'grid', layout:'split-left', emblem:'door' }],

    ['g40','MTH-47','화산 지진계 47','Caldera Log 47','시뮬레이션','installed',false,15.8,'9일 전',11.0,'1.2.1','2026-02-28','지각관측소','북극성 배급',86,12,26,['재난','관측','시뮬레이션'],
     '활성 화산 분화구 주변의 지진파와 가스 농도를 판독해 대피 경보를 발령하는 관측 시뮬레이션.',
     '섣부른 경보는 관광·물류 마비로 신뢰도를 떨어뜨리고, 늦은 경보는 마을 전체를 위험에 빠뜨립니다. 아날로그 드럼 지진계의 바늘 진폭에서 작은 전조를 읽어내세요.',
     '총 10회의 분화 시나리오와 자유 관측 샌드박스를 제공합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400','8 GB RAM','GTX 1050','12 GB SSD'],
     { archetype:'mountain', palette:['#241614','#66281d','#e06324','#f2b84b','#faefe8'], seed:4007, texture:'hatch', layout:'band-top', emblem:'wave' }],

    ['g41','VCT-22','하드보드 체스 클럽','Hardboard Chess Club','퍼즐','installed',false,46.9,'오늘',1.8,'1.5.5','2024-09-10','목재보드 팀','인디프레스 코리아',92,28,30,['보드','변형체스','로컬'],
     '공중전화 박스 옆 지하 동아리에서 12가지 변형 규칙의 체스 퍼즐을 푸는 게임.',
     '말이 한 번 이동한 칸이 부서지거나, 3턴마다 보드 절반이 회전하는 기발한 하우스 룰이 펼쳐집니다. 가볍게 즐길 수 있는 데일리 퍼즐과 깊이 있는 AI 대국을 모두 제공합니다.',
     '깔끔한 목재 질감과 즉각적인 기보 복기 기능이 돋보입니다.',
     ['Windows 10/11 64-bit','Dual Core 2.0 GHz','4 GB RAM','Integrated GPU','2 GB SSD'],
     { archetype:'transit', palette:['#efe8d8','#2b362b','#9c2d20','#d49e42','#171d17'], seed:4111, texture:'clean', layout:'center-seal', emblem:'box' }],

    ['g42','ASH-91','잿빛 여단 91','Ash Brigade 91','전략','installed',false,134.2,'2일 전',31.7,'3.0.4','2024-04-15','철조망 인터랙티브','메리디안 인터랙티브',90,39,54,['전술전략','참호','캠페인'],
     '무너진 도시 교량과 철로를 두고 소대 단위로 치열하게 교전하는 턴제 분대 전략.',
     '건물 외벽이 포탄에 깎여 나갈 때마다 엄폐선과 사선이 매 턴 재구성됩니다. 병사마다 기록되는 짧은 전투 일지가 전선의 무게를 고스란히 전달합니다.',
     '22개의 수작업 시가전 미션과 맵 에디터를 포함합니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','GTX 1660 / RX 580','34 GB SSD'],
     { archetype:'radar', palette:['#2e2f29','#636658','#c7522a','#d9d4c2','#f5f2e6'], seed:4201, texture:'hatch', layout:'corner-stamp', emblem:'reticle' }],

    ['g43','ORB-12','위성 통신탑 12','Relay Tower 12','리듬','not_installed',false,0,'미플레이',6.2,'1.0.3','2026-09-29','주파수 공방','인디프레스 코리아',85,0,22,['모스','리듬','인디'],
     '고원 송신탑에서 모스 부호와 전자 펄스를 음악적으로 엮어 지구 반대편과 교신하는 리듬 게임.',
     '짧은 점과 긴 선의 조합이 그대로 멜로디가 되며, 잡음이 끼어들면 수동 필터 노브를 돌려 신호를 되살려야 합니다. 실제 단파 무전 녹음을 샘플링한 사운드가 일품입니다.',
     '자유 송신 모드와 20개 챕터 스토리 트랙을 지원합니다.',
     ['Windows 10/11 64-bit','Dual Core 2.4 GHz','4 GB RAM','GTX 750','7 GB SSD'],
     { archetype:'synthgrid', palette:['#101d2b','#2a4c70','#f0a63a','#75c9c2','#edf4fa'], seed:4309, texture:'lines', layout:'split-right', emblem:'sonar' }],

    ['g44','KNG-38','석조 정원의 기사','Knight of Stone Garden','RPG','installed',false,63.7,'1주 전',39.6,'1.7.2','2025-03-04','석공 길드','서광 인터랙티브',89,26,44,['소울라이크','절제','탐험'],
     '거대한 고성 대신 고요한 석조 정원과 수로를 거닐며 7명의 수호 기사와 겨루는 액션 RPG.',
     '잡몹 구간 없이 7번의 결투와 그 사이의 정적만으로 이야기를 쌓아 올립니다. 정원의 빗물이 고이는 돌바닥과 칼날이 부딪치는 짧은 메아리가 깊은 인상을 남깁니다.',
     '보스 러시 모드와 난이도 보조 옵션을 함께 제공합니다.',
     ['Windows 10/11 64-bit','Intel i5-11600 / Ryzen 5 5600X','16 GB RAM','RTX 3060 / RX 6600 XT','42 GB SSD'],
     { archetype:'heraldic', palette:['#d9dfd6','#2d3b32','#737f70','#a83a2c','#171e19'], seed:4403, texture:'clean', layout:'vertical-spine', emblem:'sword' }],

    ['g45','DRN-06','밤안개 드론 레이스','Nightfog Drone League','레이싱','installed',false,21.5,'7일 전',18.1,'1.4.1','2025-11-26','프로펠러 랩','오버드라이브 배급',88,16,32,['FPV','실내','경쟁'],
     '폐공장 굴뚝과 컨테이너 미로를 초속 40m로 빠져나가는 FPV 쿼드콥터 레이싱.',
     '실제 기체 무게와 배터리 전압 강하를 반영해 아크로바틱 비행의 손맛을 살렸습니다. 1인칭 아날로그 노이즈 필터는 옵션에서 끄고 켤 수 있습니다.',
     '조종기(USB Radio) 직결 지원과 32개 트랙 랭킹을 제공합니다.',
     ['Windows 10/11 64-bit','Intel i5-10400 / Ryzen 5 3600','16 GB RAM','GTX 1660 Super','20 GB SSD'],
     { archetype:'mecha', palette:['#14181e','#344759','#f27a24','#c7dbe6','#f2f7fa'], seed:4507, texture:'scan', layout:'diag-band', emblem:'hex' }],

    ['g46','BKS-50','도서관 50번 서가','Stack No. 50','공포','installed',false,14.1,'13일 전',12.3,'1.2.6','2025-10-14','종이달 스튜디오','항만 출판사',87,13,20,['미스터리','공포','도서관'],
     '야간 폐관 뒤 사라진 청구기호 50번대 책을 찾아 끝없는 서가를 걷는 정적 공포.',
     '책장을 밀고 나갈 때마다 다른 연도의 열람실이 이어집니다. 촛불이 흔들리는 방향을 읽고 반납 기한이 지난 책을 제자리에 꽂아야만 출구가 열립니다.',
     '시끄러운 점프 스케어 없이 공간의 비대칭과 종이 넘기는 소리로 공포를 조율합니다.',
     ['Windows 10/11 64-bit','Intel i5-8400','8 GB RAM','GTX 1050 Ti','14 GB SSD'],
     { archetype:'noir', palette:['#231b16','#5e4332','#d4ad6a','#9c2b22','#f7efe2'], seed:4603, texture:'hatch', layout:'split-left', emblem:'book' }],

    ['g47','LTH-82','해안선 등대 일지','Coastline Ledger 82','로그라이크','installed',false,33.9,'3일 전',7.4,'1.5.8','2026-03-29','붉은등대','인디프레스 코리아',91,24,30,['경영로그','해안','카드'],
     '매달 달라지는 해무 속에서 등대의 기름·렌즈·인력을 배분하는 카드형 생존 로그라이크.',
     '어선을 구할 것인지, 등탑의 균열을 먼저 수리할 것인지 매 턴 제한된 4장의 일지로 결정해야 합니다. 폭풍우를 견뎌낼 때마다 해안 지도가 한 칸씩 확장됩니다.',
     '19개 계절 이벤트와 140장의 일지 카드를 수록합니다.',
     ['Windows 10/11 64-bit','Dual Core 2.4 GHz','4 GB RAM','Integrated GPU','8 GB SSD'],
     { archetype:'crystal', palette:['#e8dfd1','#1a3a4a','#d1512d','#2b6e66','#13222b'], seed:4709, texture:'dots', layout:'band-bottom', emblem:'beacon' }],

    ['g48','MTR-99','마지막 정류장 99','Last Stop 99','어드벤처','installed',true,41.6,'어제',26.9,'1.3.0','2026-05-28','종점공작소','서광 인터랙티브',95,29,34,['로드트립','버스','서사'],
     '폐선 직전의 야간 시외버스를 타고 99개 간이 정류장을 도는 로드트립 어드벤처.',
     '승객들의 짐칸을 정리하고, 라디오 주파수를 맞춰 지역 뉴스를 들으며 목적지까지 데려다줍니다. 비가 그친 새벽 휴게소에서 마주친 짧은 대화가 잊지 못할 여운을 남깁니다.',
     '자유 시간대 설정과 30개 이상의 짧은 승객 단편집이 포함되어 있습니다.',
     ['Windows 10/11 64-bit','Intel i5-9400 / Ryzen 5 2600','8 GB RAM','GTX 1650','28 GB SSD'],
     { archetype:'dune', palette:['#132230','#2a4c63','#e88c38','#f2cf7e','#f5f2ea'], seed:4813, texture:'lines', layout:'top-bar', emblem:'bus' }]
  ];

  const GAMES = RAW_GAMES.map((r, i) => ({
    id: r[0],
    index: i + 1,
    code: r[1],
    title: r[2],
    subtitle: r[3],
    genre: r[4],
    status: r[5],
    favorite: r[6],
    playtimeHours: r[7],
    lastPlayed: r[8],
    sizeGb: r[9],
    version: r[10],
    releaseDate: r[11],
    developer: r[12],
    publisher: r[13],
    rating: r[14],
    achievements: { unlocked: r[15], total: r[16] },
    tags: r[17],
    summary: r[18],
    description: [r[19], r[20]],
    systemReq: {
      os: r[21][0],
      cpu: r[21][1],
      ram: r[21][2],
      gpu: r[21][3],
      storage: r[21][4]
    },
    cover: r[22]
  }));

  const INITIAL_DOWNLOADS = [
    {
      id: 'dl-1',
      gameId: 'g05',
      title: '안개 항구 레코드',
      taskLabel: '본편 설치',
      version: 'v1.2.0',
      state: 'downloading',
      progress: 67.4,
      downloadedGb: 22.6,
      totalGb: 33.6,
      speedMbps: 68.4,
      etaSec: 162,
      errorCode: null,
      errorMessage: null,
      startedAt: '10:12'
    },
    {
      id: 'dl-2',
      gameId: 'g22',
      title: '철의 합창',
      taskLabel: '대형 콘텐츠 패치',
      version: 'v0.9.8',
      state: 'downloading',
      progress: 29.8,
      downloadedGb: 21.3,
      totalGb: 71.4,
      speedMbps: 41.2,
      etaSec: 1218,
      errorCode: null,
      errorMessage: null,
      startedAt: '10:16'
    },
    {
      id: 'dl-3',
      gameId: 'g15',
      title: '청동 왕관의 서약',
      taskLabel: '캠페인 확장팩',
      version: 'v1.6.2',
      state: 'paused',
      progress: 64.0,
      downloadedGb: 24.6,
      totalGb: 38.4,
      speedMbps: 0,
      etaSec: null,
      errorCode: null,
      errorMessage: null,
      startedAt: '09:44'
    },
    {
      id: 'dl-4',
      gameId: 'g32',
      title: '66번 기지 방화벽',
      taskLabel: '본편 설치',
      version: 'v1.3.4',
      state: 'paused',
      progress: 21.5,
      downloadedGb: 10.5,
      totalGb: 48.9,
      speedMbps: 0,
      etaSec: null,
      errorCode: null,
      errorMessage: null,
      startedAt: '어제 23:18'
    },
    {
      id: 'dl-5',
      gameId: 'g03',
      title: '궤도 파편 청소부',
      taskLabel: '핫픽스 업데이트',
      version: 'v3.1.3',
      state: 'error',
      progress: 82.0,
      downloadedGb: 1.5,
      totalGb: 1.8,
      speedMbps: 0,
      etaSec: null,
      errorCode: 'E-HASH-212',
      errorMessage: '패치 패키지 체크섬이 일치하지 않습니다. 파일 무결성 검사 또는 재시도가 필요합니다.',
      startedAt: '09:58'
    },
    {
      id: 'dl-6',
      gameId: 'g10',
      title: '백야의 총구',
      taskLabel: '셰이더·텍스처 팩',
      version: 'v1.4.6',
      state: 'error',
      progress: 48.2,
      downloadedGb: 6.9,
      totalGb: 14.3,
      speedMbps: 0,
      etaSec: null,
      errorCode: 'E-DISK-409',
      errorMessage: '설치 드라이브(D:)의 여유 공간이 부족합니다. 최소 10.2 GB를 확보한 뒤 다시 시도하세요.',
      startedAt: '09:31'
    },
    {
      id: 'dl-7',
      gameId: 'g01',
      title: '빙하 관제선',
      taskLabel: '무선 계기판 리마스터 패치',
      version: 'v2.4.1',
      state: 'completed',
      progress: 100,
      downloadedGb: 1.2,
      totalGb: 1.2,
      speedMbps: 0,
      etaSec: 0,
      errorCode: null,
      errorMessage: null,
      startedAt: '08:40'
    }
  ];

  const FRIENDS = [
    { id: 'f01', name: '북쪽바람', handle: '@northwind_88', status: 'ingame', gameId: 'g01', activity: '3번째 겨울 관제 · 42분째', ping: '14ms', note: '야간 해협 협동 방 열어뒀어요' },
    { id: 'f02', name: '유리손목', handle: '@glasswrist', status: 'ingame', gameId: 'g12', activity: '아레나 랭킹전 · 1시간 18분째', ping: '22ms', note: '열역학 밸런스 패치 대박' },
    { id: 'f03', name: '체리필름', handle: '@cherryreel', status: 'ingame', gameId: 'g14', activity: 'BPM 152 트랙 S랭크 도전', ping: '18ms', note: 'MIDI 패드 세팅 공유 가능' },
    { id: 'f04', name: '도서관고양이', handle: '@stackcat', status: 'ingame', gameId: 'g09', activity: '지하 9층 · 12수칙 진행 중', ping: '16ms', note: '독침 주사위 콤보 성공' },
    { id: 'f05', name: '황동너트', handle: '@brassnut', status: 'online', gameId: null, activity: '파티 대기 중', ping: '11ms', note: '오늘 저녁 철의 합창 4인 구해요' },
    { id: 'f06', name: '회색우산', handle: '@greyumbrella', status: 'online', gameId: null, activity: '라이브러리 탐색 중', ping: '29ms', note: '안개 항구 레코드 엔딩 스포 금지' },
    { id: 'f07', name: '종점버스', handle: '@lastbus99', status: 'online', gameId: null, activity: '스토어 메모 작성 중', ping: '19ms', note: '마지막 정류장 99 soundtrack 최고' },
    { id: 'f08', name: '소금물고기', handle: '@saltfish', status: 'away', gameId: 'g04', activity: '18분째 자리 비움', ping: '24ms', note: '4호선 급행 우회 막힘' },
    { id: 'f09', name: '기압계', handle: '@barometer', status: 'away', gameId: null, activity: '34분째 자리 비움', ping: '15ms', note: '잠시 커피' },
    { id: 'f10', name: '타자소리', handle: '@clickclack', status: 'offline', gameId: null, activity: '3시간 전 접속', ping: '-', note: '다음 주에 랠리 타임어택' },
    { id: 'f11', name: '붉은잉크', handle: '@redink', status: 'offline', gameId: null, activity: '어제 접속', ping: '-', note: '암호 해독실 44 27번 전문 막힘' },
    { id: 'f12', name: '심야관측', handle: '@nightscope', status: 'offline', gameId: null, activity: '4일 전 접속', ping: '-', note: '등대 일지 19계절 클리어' }
  ];

  const PATCH_NOTES = [
    {
      id: 'pn-01', gameId: 'g01', version: 'v2.4.1', date: '2026-12-21', category: '밸런스',
      title: '폭설 시간대 단파 감쇠 완화 및 계기판 폰트 가독성 개선',
      summary: '북극해 야간 임무에서 무전 잡음이 지나치게 겹치던 현상을 조정하고, 아날로그 바늘 떨림을 부드럽게 다듬었습니다.',
      changes: [
        ['신규', '기상 레이더에 20분 뒤 돌풍 방향을 예측하는 점선 벡터가 추가되었습니다.'],
        ['밸런스', '폭설 강도 4단계에서 쇄빙선 배터리 소모량을 12% 낮췄습니다.'],
        ['버그 수정', '특정 해상도에서 릴레이 스위치 툴팁이 경계 밖으로 밀리던 문제를 수정했습니다.'],
        ['성능', '다중 부표 음파 시뮬레이션의 CPU 점유율을 약 18% 줄였습니다.']
      ]
    },
    {
      id: 'pn-02', gameId: 'g04', version: 'v1.5.4', date: '2026-12-19', category: '신규',
      title: '프라하 야간 지선 추가 및 시간표 복구 되돌리기 기능',
      summary: '강변 단선 구간이 포함된 15번째 신규 노선과 마지막 분기 변경을 3단계까지 되돌리는 기능을 더했습니다.',
      changes: [
        ['신규', '신규 노선 「몰다우 심야 환승선」과 6개의 시간표 과제가 추가되었습니다.'],
        ['신규', '색약 사용자를 위한 노선 패턴 구분 옵션(실선·파선·이중선)을 지원합니다.'],
        ['버그 수정', '막차 합류 직전 정차 시간을 0초로 설정할 때 승객 수가 음수로 보이던 오류를 고쳤습니다.']
      ]
    },
    {
      id: 'pn-03', gameId: 'g12', version: 'v2.7.0', date: '2026-12-17', category: '신규',
      title: '중장갑 도탄 시스템 개편 및 신규 부품 14종 배포',
      summary: '장갑 기울기 각도에 따른 도탄 판정을 더 명확한 시각·음향 피드백으로 재설계했습니다.',
      changes: [
        ['신규', '냉각팬 일체형 어깨 장갑 6종과 저중량 유압 관절 8종이 격납고에 입고되었습니다.'],
        ['밸런스', '연속 회피 시 열 축적량이 10% 증가하는 대신 자연 냉각 속도가 8% 빨라집니다.'],
        ['성능', '파편 스파크 물리 계산을 GPU 인스턴싱으로 이전했습니다.']
      ]
    },
    {
      id: 'pn-04', gameId: 'g09', version: 'v1.9.7', date: '2026-12-15', category: '버그 수정',
      title: '독침 각인 연쇄 발동 안정화 및 일일 시드 아카이브',
      summary: '14연속 콤보 이상에서 프레임이 떨어지던 문제와 일부 유물의 중복 적용 오류를 바로잡았습니다.',
      changes: [
        ['버그 수정', '반사 각인과 재굴림이 동시에 터질 때 턴 종료 버튼이 비활성화되던 문제를 해결했습니다.'],
        ['신규', '지난 30일간의 일일 시드 기록을 다시 열어 연습할 수 있는 아카이브 탭을 추가했습니다.'],
        ['밸런스', '9층 도박사의 주사위 지우기 비용이 15에서 12로 낮아졌습니다.']
      ]
    },
    {
      id: 'pn-05', gameId: 'g07', version: 'v2.1.0', date: '2026-12-12', category: '성능',
      title: '빗길 수막 물리 재조정 및 와이드 모니터 HUD 지원',
      summary: '32:9 울트라와이드 화면에서 백미러와 속도계가 정상 비율로 표시되며, 빗방울 반사가 최적화됩니다.',
      changes: [
        ['성능', '야간 해안 고가도로 구간의 평균 프레임이 14~22% 향상되었습니다.'],
        ['밸런스', '젖은 아스팔트에서 타이어 예열 구간이 더 직관적으로 전달되도록 노면음을 보강했습니다.'],
        ['신규', '타임어택 고스트 투명도 슬라이더를 추가했습니다.']
      ]
    },
    {
      id: 'pn-06', gameId: 'g14', version: 'v2.0.5', date: '2026-12-09', category: '신규',
      title: '겨울 카세트 EP 4곡 무료 추가 및 MIDI 보정 개선',
      summary: '저온 테이프 히스 질감이 살아있는 오리지널 4트랙이 기본 사운드트랙에 포함됩니다.',
      changes: [
        ['신규', '신규 트랙 4곡(BPM 108, 126, 144, 168)과 전용 테이프 라벨 아트가 추가되었습니다.'],
        ['성능', '오디오 버퍼 크기 자동 감지 기능으로 입력 지연 편차를 ±1.2ms 이내로 줄였습니다.']
      ]
    },
    {
      id: 'pn-07', gameId: 'g02', version: 'v1.8.0', date: '2026-12-05', category: '밸런스',
      title: '지하 서고 3층 조명 경제 리밸런스',
      summary: '촛불 잔여 시간이 극단적으로 부족하던 3층 초반 구간을 다듬고 새 금서 조합 5종을 추가했습니다.',
      changes: [
        ['밸런스', '수도사 기본 등불의 반경이 1칸 넓어졌으며, 성냥 드롭 확률이 소폭 상향되었습니다.'],
        ['신규', '스테인드글라스 회랑 복원 시 감상할 수 있는 연대기 삽화 5장이 추가되었습니다.'],
        ['버그 수정', '특정 분기 대화 뒤 동료 호감도 문구가 누락되던 문제를 수정했습니다.']
      ]
    },
    {
      id: 'pn-08', gameId: 'g39', version: 'v2.3.0', date: '2026-12-02', category: '신규',
      title: '구시가지 옥상 연결 통로 및 소리 시각화 옵션',
      summary: '유리 파편과 빗물 소리의 전파 거리를 원형 파동으로 표시하는 접근성 모드를 추가했습니다.',
      changes: [
        ['신규', '청각 정보 시각화(음파 링) 토글을 접근성 메뉴에 추가했습니다.'],
        ['밸런스', '케이블 절단기의 소음 반경이 4칸에서 3칸으로 줄었습니다.']
      ]
    },
    {
      id: 'pn-09', gameId: 'g48', version: 'v1.3.0', date: '2026-11-28', category: '신규',
      title: '겨울 새벽 라디오 채널 2개 개통 및 승객 단편 5편 추가',
      summary: '심야 고속도로 휴게소에서 들을 수 있는 지역 라디오 방송과 신규 단편 이야기를 수록했습니다.',
      changes: [
        ['신규', '심야 FM 주파수 94.3 / 101.7 두 채널이 추가되었습니다.'],
        ['버그 수정', '73번 간이 정류장에서 짐칸 문이 열리지 않던 현상을 수정했습니다.']
      ]
    },
    {
      id: 'pn-10', gameId: 'g03', version: 'v3.1.2', date: '2026-11-24', category: '버그 수정',
      title: '케이블 장력 계산 오류 수정 및 도킹 보조등 추가',
      summary: '4인 협동 모드에서 두 명이 같은 위성 파편을 당길 때 속도가 폭주하던 버그를 해결했습니다.',
      changes: [
        ['버그 수정', '다중 와이어 연결 시 강체 각속도가 초기화되던 문제를 수정했습니다.'],
        ['신규', '재진입 90초 전 도킹 해치 주변에 호박색 유도등이 점등됩니다.']
      ]
    },
    {
      id: 'pn-11', gameId: 'g38', version: 'v2.0.1', date: '2026-11-19', category: '성능',
      title: '비포장 먼지 파티클 최적화 및 수동 기어비 프리셋',
      summary: '안개 숲 구간 프레임 저하를 개선하고, 차량별 추천 기어비 프리셋 3종을 제공합니다.',
      changes: [
        ['성능', '차량 후방 먼지 입자 렌더 패스를 통합해 GPU 부담을 24% 낮췄습니다.'],
        ['신규', '자갈/진흙/야간 아스팔트용 기본 세팅을 원클릭으로 불러올 수 있습니다.']
      ]
    },
    {
      id: 'pn-12', gameId: 'g21', version: 'v1.4.2', date: '2026-11-14', category: '버그 수정',
      title: '메모지 인쇄 내보내기 및 27번 전문 오타 수정',
      summary: '사용자들이 제보한 27번 외교 전문의 오탈자를 교정하고 가설 노트를 이미지로 저장하는 기능을 넣었습니다.',
      changes: [
        ['버그 수정', '27번 전문 4행의 암호 부호 한 글자가 잘못 기입되어 있던 문제를 바로잡았습니다.'],
        ['신규', '작성한 투명 필름 메모를 로컬 PNG 파일로 저장할 수 있습니다.']
      ]
    }
  ];

  const THEMES = [
    { id: 1, key: 'instrument', name: '계측기 패널', short: 'LAB-94', sub: '90년대 산업용 계측 패널', code: 'CH-01' },
    { id: 2, key: 'newspaper', name: '신문 조판', short: '게임신보', sub: '조간 활판 다단 조판', code: 'ED-02' },
    { id: 3, key: 'swiss', name: '스위스 포스터', short: 'KATALOG', sub: '국제 타이포그래피 그리드', code: 'KT-03' },
    { id: 4, key: 'cinema', name: '심야 극장', short: 'REEL 04', sub: '필름 아카이브·하단 독', code: 'RL-04' },
    { id: 5, key: 'blueprint', name: '청사진 제도판', short: 'DWG-26', sub: '건축 청사진·타이틀 블록', code: 'BP-05' }
  ];

  window.LAUNCHER_DATA = {
    games: GAMES,
    initialDownloads: INITIAL_DOWNLOADS,
    friends: FRIENDS,
    patchNotes: PATCH_NOTES,
    themes: THEMES
  };
})();
