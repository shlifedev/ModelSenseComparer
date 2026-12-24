# IRON LEGION — 1,000-Unit Deterministic RTS (`NOTES.md`)

## 1. 아키텍처 개요

외부 라이브러리·서버·네트워크 요청 없이 `out/index.html`을 `file://`로 더블클릭하면 바로 실행됩니다. 원본 ES 모듈 소스는 `out/src/`에 보존되어 있으며, 무의존성 번들러(`out/src/build.mjs`)로 `file://` 호환 클래식 스크립트 `out/app.js`를 생성합니다.

### 디렉터리 구조 (`out/`)
- `index.html` — 단일 진입점 (`<script src="app.js">`, 외부 리소스 0건)
- `app.js` — `out/src/`의 19개 모듈을 IIFE 번들로 합친 실행 파일
- `src/build.mjs` — Node 내장 모듈만 사용하는 무의존성 번들러
- `src/sim/` — **정수/고정소수점 전용 20Hz 시뮬레이션 코어** (`Math.random`, `Math.sin/cos/atan2/sqrt`, `Date`, `performance` 호출 0건)
  - `fixed.js` — `FP_SHIFT=8` (`FP_ONE=256`, 1타일=32px=8192 FP) 고정소수점 연산, 256-entry 정수 LUT 기반 `isin/icos/iatan2`, 비트 시프트 정수 `isqrt32`/`ihypot`
  - `rng.js` — 결정론적 32-bit xorshift PRNG (시뮬레이션용과 팀별 AI용을 분리하여 리플레이 시 AI를 꺼도 `sim.rng` 상태가 1비트도 달라지지 않음)
  - `constants.js` — 자원 2종(Crystal, Flux), 건물 6종(Command Nexus, Supply Pylon, Flux Refinery, Barracks, Foundry, Defense Turret), 유닛 6종(Harvester, Trooper, Lancer, Pyro, Railwalker, Artillery) 및 Light/Armored 상성 스펙
  - `map.js` — 대칭 대전 맵(`skirmish`: 강·다리 3개·고지대 본진/중앙 감시 고지대·램프), 500기 다리 테스트 맵(`bridge_test`: 4타일 폭 외다리 1개), 500v500 교전 아레나(`stress_arena`)
  - `flowfield.js` — Dial 버킷 큐 기반 정수 8방향 다익스트라 + 벽/수면 방향 성분을 차단하는 멀티레인 플로우 필드 + LRU 캐시
  - `sim.js` — SoA TypedArray 기반 20Hz 시뮬레이션 (`MAX_UNITS=2048`), 1타일 미세 공간 해시(충돌) + 팀 분리 4타일 거친 공간 해시(타겟 탐색), 타일 밀도 기반 레인 분산/속도 조절 + 2-pass PBD 충돌 해소 + 협동 양보(이동 유닛이 정지 아군을 75:25로 밀어냄), 고지대 시야 차단 및 오르막 피해 30% 감쇠, FNV-1a 전체 상태 해시 및 전체 스냅샷 저장/복원
  - `ai.js` — **노치트 공정 AI**: `sim.fog[team]`에 보이는 적 유닛·건물만 읽고, 플레이어와 동일한 자원 채취·명령 파이프라인(`Command`)으로 행동. 정찰(초반+주기적), 정찰로 확인한 적 조합에 따른 상성 전환(Pyro/Railwalker/Lancer/Artillery), 자연 앞마당/트리플 확장, 국지전 전력 열세 시 후퇴(RETREAT) 및 재정비 수행
  - `replay.js` — 명령(`seed`, `mapId`, `mode`, `totalTicks`, `commands`)만 JSON으로 내보내고 불러오는 리코더/플레이어. 런타임 메모리에 400틱(20초) 간격 키프레임 스냅샷을 캐시해 타임라인 어디든 1초 이내 탐색
- `src/render/` — 절차적 그래픽 & 보간 렌더러
  - `atlas.js` — 시작 시 Canvas2D로 1024×1024 벡터 스프라이트 아틀라스 절차적 생성(유닛 6종+독립 포탑, 건물 6종, 자원 2종, 그림자, 선택 링, 발사체, 폭발 글로우)
  - `terrain.js` — 2048×2048 지형 텍스처 + 미니맵 베이스 절차적 생성(수면 해안선, 고지대 절벽 음영, 램프, 강철 다리 가드레일)
  - `webgl.js` — WebGL2 인스턴스 렌더러(지형 1드로우 + 유닛/건물/포탑/체력바/투사체/파티클 단일 `drawArraysInstanced` + `R8` 바이리니어 전장의 안개 1드로우). 이전 틱(`prevX/Y/Angle`)과 현재 틱 사이를 `alpha`로 보간
  - `canvas2d.js` — WebGL2 미지원 환경용 Canvas2D 폴백 렌더러
  - `overlay.js` — 드래그 선택 박스, Shift 예약 웨이포인트 선/점, 랠리 포인트 깃발, 건설 고스트, 클릭 핑, 상호작용 미니맵
- `src/audio/sfx.js` — Web Audio API 절차적 효과음(무기별/폭발/UI, 동시 발음·쿨다운 제한)
- `src/ui/` — `input.js`(스타크래프트 조작 일체), `hud.js`(자원/보급/부대 탭/생산 큐 취소/명령 카드/리플레이 바), `autocam.js`(`?demo=1` 교전 추적 카메라)
- `src/modes/verify.js` & `src/main.js` — `?demo=1`, `?stress=1`, `?verify=1` 모드 라우터 및 20Hz 고정 틱 누산 루프

---

## 2. 직접 확인한 방법과 측정값

### A. 시뮬레이션 정적 검사 (Node)
- 방법: `out/src/sim/*.js` 전체를 정규식으로 스캔해 주석 제외 코드에서 `Math.random`, `Math.sin/cos/tan/atan/atan2/sqrt/hypot/pow`, `Date.now`, `new Date`, `performance.now` 호출 검사.
- 측정값: **0건 위반 (`LINT issues: 0`)**.

### B. 실제 Google Chrome (`--headless=new`, `file://` 경로 직접 로드) 통합 검증
Chrome DevTools Protocol(CDP)로 `file:///.../out/index.html` 및 각 쿼리 모드를 열고 콘솔 에러, 외부 네트워크 요청, 실행 결과, 스크린샷을 확인했습니다.

| 검증 대상 | 확인 방법 | 측정값 |
|---|---|---|
| 외부 네트워크 요청 & 콘솔 에러 | CDP `Network.requestWillBeSent`, `Runtime.exceptionThrown`, `Log.entryAdded` 감시 (전 모드) | **외부 요청 0건**, **에러 0건** (4개 모드 모두) |
| `?verify=1` 10분 결정론 | `seed=4242` AI vs AI 12,000틱(10분) 2회 실행 후 매 틱 전체 상태 해시 비교 | **0 mismatches / 12,000 ticks** (최종 해시 `0x91189309`) |
| `?verify=1` 리플레이 중간 점프 일치 | Run 1 명령 전용 JSON(`815 cmds`, `50.3 KB`, 스냅샷 미포함)을 AI 끈 새 플레이어로 로드 후 틱 `3000`, `6000`, `9000`, `12000` 점프 해시 비교 | **전 시점 비트 단위 일치** (중간 `0x54cff4b7 == 0x54cff4b7`) |
| `?verify=1` 리플레이 탐색 속도 | 콜드 점프(`0 -> 6000`) 및 스냅샷 웜 점프(`9000 -> 3000`) 소요 시간 측정 | **콜드 514.3 ms**, **웜 23.0 ms** (기준 `< 1000 ms` 충족) |
| `?verify=1` 500기 좁은 다리 건너기 | 4타일(128px) 폭 외다리 1개로 500기 일괄 이동 명령 | **낀 유닛 0기 (500/500 통과, 514틱 / 25.7초)**, **4/4 레인 동시 활용**, **평균 다리 점유 폭 105.1px / 128px**, **심각한 겹침(<반지름 합 50%) 최대 8 / 124,750쌍** |
| `?verify=1` 동일 자원 상성 역전 | 동일 가치(1000 자원) 6개 매치업 자동 교전 | **6/6 전부 역전 확인**: `Trooper>Lancer`, `Pyro>Trooper`, `Railwalker>Pyro`, `Trooper>Railwalker`, `Lancer>Artillery`, `Artillery>Pyro` |
| `?stress=1` 500 vs 500 성능 | Chrome WebGL2에서 500 vs 500(1,000기) 교전 화면 실행 후 `window.__stressMetrics` 및 화면 HUD 확인 | **2.2초 시점**: **60.0 FPS**, **Sim 1.11 ms/tick**, **Render 0.18 ms/frame**, 활성 977기 (`489 vs 488`, WebGL2)<br>**3.7초 시점**: **60.0 FPS**, **Sim 1.80 ms/tick**, **Render 0.15 ms/frame**, 활성 838기 (`418 vs 420`) |
| `?demo=1` AI vs AI 5분 안팎 승부 | Node 12,000틱 완주 테스트 + Chrome 4x 라이브 화면/오토캠 확인 | 기본 시드 `2026`: **4.33분(5,200틱) Team 0 승리** (`84 vs 22 kills`)<br>시드 `1001`: **5.57분(6,680틱) Team 0 승리** (`140 vs 41 kills`)<br>시드 `4242`: **9.83분(11,800틱) Team 1 승리** (`134 vs 133 kills`) |
| 조작 및 리플레이 라운드트립 | Chrome Skirmish에서 선택·Ctrl+1 부대 지정/복원·Shift 2단 예약·순찰·홀드·생산 큐/취소 전액 환불·건설·리플레이 Export/Import/Seek 실행 확인 | 부대 복원 6기, Shift 예약 `uOrderCount=2`, 순찰(`4`)/홀드(`5`) 적용, 생산 큐 2->취소 후 1 및 50M 정확 환불, 리플레이 `seek(30)` **7.4 ms** |

---

## 3. 덜 됐거나 못 만든 부분 / 한계

- **오디오 실제 청음 미확인**: `src/audio/sfx.js`의 Web Audio API 합성 코드는 에러 없이 초기화·로드되지만, 헤드리스 Chrome 환경에서 실제 스피커 출력 음질/밸런스는 직접 귀로 듣지 못했습니다.
- **사람 손으로 전체 한 판(10분) 플레이테스트 미수행**: 마우스/키보드 주요 입력(부대 지정, Shift 예약, 순찰, 홀드, 생산 큐/취소, 건설, 리플레이 점프)은 Chrome에서 프로그래밍적으로 검증했고 각 모드 스크린샷을 육안 확인했으나, 사람이 처음부터 끝까지 직접 플레이하며 미세한 조작감(예: 더블클릭 감도, 고지대 전투 시야 체감)을 장시간 튜닝하지는 못했습니다.
- **단축키 WASD 카메라 팬 제한**: `A`(어택땅), `S`(정지)가 스타크래프트 단축키와 겹치므로, 유닛/건물이 선택된 상태에서는 카메라 이동을 방향키·가운데 버튼 드래그·미니맵 클릭으로 처리하고 선택이 없을 때만 WASD 팬을 허용했습니다.
- **AI 경기 시간 편차**: `?demo=1` 기본 시드(`2026`)는 4.33분, `1001`은 5.57분에 승부가 나지만, 두 AI가 팽팽하게 대치하는 시드(`4242`)에서는 9.83분까지 길어질 수 있습니다.
- **다리 건너기 미세 겹침**: 500기 병목 순간에 전체 124,750쌍 중 최대 8쌍(0.006%)에서 순간적으로 반지름 합 50% 미만 근접이 발생합니다(직후 PBD 해소로 풀리며 겹쳐 뭉개지거나 끼는 유닛은 0기입니다).
- **Canvas2D 폴백 경로**: 실제 테스트 환경에서 WebGL2가 정상 동작했기 때문에, WebGL2가 완전히 비활성화된 브라우저에서의 Canvas2D 폴백 렌더링 프레임률은 별도 측정하지 않았습니다.
