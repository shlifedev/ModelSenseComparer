# 여정 · 여행 사진 일기 — 구현 및 검증 노트

외부 라이브러리·빌드 도구·네트워크 요청 없이 `index.html`을 `file://`로 더블클릭해 바로 실행되는 모바일 웹앱입니다. 모든 이미지(60장 풍경)와 효과음은 코드로 생성했습니다.

## 1. 파일 구조

`file://` 환경에서 `<script type="module">` CORS 차단을 피하기 위해, 모듈별 IIFE 클래식 스크립트를 `window.Yeojung` 네임스페이스로 연결해 순서대로 로드합니다.

- `index.html` — 모바일 앱 셸(데스크톱 넓은 화면에서는 우측 앱 프레임 + 좌측 조작 안내) 및 3단 바텀 시트·상세 뷰어·오버레이 컨테이너
- `styles.css` — 종이 질감의 라이트 앨범 톤(`#f6f3ed`)과 다크 뷰어(`#0b0c0f`), GPU 합성(`transform`, `opacity`, `clip-path`) 중심 스타일
- `src/physics.js` — 해석적(closed-form) 감쇠 조화 진동자 `Spring`, UIScrollView 방식 `rubberBand`/`unrubberBand`, 가중 최소제곱 `VelocityTracker`, WWDC 감속 투영 `projectMomentum`, `prefers-reduced-motion` 감지
- `src/audio.js` — Web Audio API 기반 절차적 미세 효과음(열기·닫기·틱·디텐트·들기·놓기·삭제·되돌리기·새로고침, 음소거 저장)
- `src/data.js` — 8개 여행지(제주, 교토·나라, 아이슬란드, 스위스 알프스, 아말피, 모로코, 리스본·포르투, 노르웨이 피오르) 총 **60장**의 고유 제목·일기 글·현장 메모·촬영 메타데이터·좌표·태그
- `src/artwork.js` — 시드 PRNG(`mulberry32`) + 1D fBm 노이즈 기반 Canvas 풍경 생성기(장면 유형 14종, 7시간대 팔레트, 6날씨 효과, 5종 화면비, 썸네일/1080px LRU 캐시)
- `src/app.js` — 단일 `requestAnimationFrame` 물리 루프, 통합 제스처 상태 머신, 공유 요소 히어로 전환(실시간 셀 추적 + 화면 밖 가장자리 축소 페이드), 3슬라이드 가상 페이저 + 핀치/더블탭 확대/가장자리 넘기기, 3단 바텀 시트↔안쪽 스크롤 연속 전환, 길게 눌러 순서 바꾸기(FLIP 스프링 + 가장자리 자동 스크롤), 일기 밀어 삭제/되돌리기 토스트, 당겨서 새로고침, 마우스·트랙패드·키보드 대응
- `src/inspect.js` — `?inspect=1` 실시간 제스처 상태, 축/포인터 수, 속도 벡터 SVG, 스프링 값, 프레임 시간 스파크라인, 포인터 궤적
- `src/demo.js` — `?demo=1` 가짜 손가락 2개를 이용한 8단계 자동 시연(열기 전환 도중 낚아채기, 두 번 연속 넘기기, 확대 후 끝에서 넘기기, 두 손가락 핀치, 시트↔안쪽 스크롤 연결, 삭제 및 실행 취소 포함)
- `src/verify.js` — `?verify=1` 합성 `PointerEvent` 10개 시나리오 실행 및 프레임 간 위치/속도 점프·`NaN` 검사, 화면 표 출력 및 `window.__verify` 설정

## 2. 물리 모델과 스프링 값 선택 이유

모든 스프링은 반-암시적 오일러 적분이 아닌 **해석적(closed-form) 감쇠 조화 진동자**로 구현했습니다. 프레임 지연(`dt` 클램프 최대 `0.05s`)이 생겨도 발산하지 않으며, 언제든 `grab()`으로 현재 위치와 속도를 유지한 채 새 목표나 드래그로 전환할 수 있습니다.

질량 `m = 1`, 감쇠비 `ζ = c / (2√(k·m))` 기준입니다.

| 용도 | `k` | `c` | `ζ` | 선택 이유 |
| --- | ---: | ---: | ---: | --- |
| `heroOpen` | 340 | 34.0 | 0.922 | 빠르게 펼쳐지되 화면 밖으로 크게 튀지 않는 안정적인 안착 |
| `heroClose` | 420 | 36.2 | 0.883 | 놓는 속도를 실어 원래 격자 칸으로 경쾌하게 복귀 |
| `pager` | 310 | 33.4 | 0.948 | 연속 스와이프에서 불필요한 흔들림 없이 매끄럽게 정지 |
| `zoom` / `zoomPan` | 380 / 360 | 38.0 / 36.2 | 0.975 / 0.954 | 확대 초점이 흔들리지 않도록 거의 임계 감쇠로 설정 |
| `sheet` | 290 | 30.8 | 0.904 | 3단 디텐트(요약/절반/전체)에 부드럽고 촉각적으로 걸림 |
| `sheetScroll` | 340 | 37.0 | 1.003 | 시트 내부 스크롤 경계 복귀 시 바운스 없는 임계 감쇠 |
| `reorder` | 420 | 34.2 | 0.834 | 길게 눌러 들기·놓기 시 살짝 탄력 있는 손맛 부여 |
| `slotShift` | 340 | 33.2 | 0.900 | 밀려나는 주변 타일이 겹침 없이 파도처럼 자리 이동 |
| `swipe` | 360 | 35.0 | 0.922 | 삭제 버튼 노출/닫힘이 깔끔하게 떨어짐 |
| `collapse` | 320 | 36.0 | 1.006 | 삭제/복구 시 행 높이가 음수로 튀지 않는 임계 감쇠 |
| `ptr` | 260 | 29.0 | 0.899 | 당겨서 새로고침 시 가벼운 탄성으로 복귀 |
| `toast` | 360 | 31.0 | 0.817 | 실행 취소 토스트가 눈에 잘 띄도록 약간의 생동감 부여 |

- **고무줄 저항**: `sign(x) * (1 - 1 / (|x| * 0.55 / d + 1)) * d` 및 역함수 `unrubberBand`를 구현해, 탄성 한계를 잡은 상태에서 다시 끌 때 위치가 튀지 않습니다.
- **관성 투영**: `(v / 1000) * d / (1 - d)` (`d = 0.990–0.992` 스냅용, `0.998` 스크롤용)로 놓는 속도를 반영해 도착 지점을 결정합니다.
- **움직임 줄이기(`prefers-reduced-motion: reduce`)**: 상단 버튼 또는 OS 설정을 켜면 히어로 이동·확대 대신 투명도 페이드 전환으로 동작하며, 시트/탭/토스트의 큰 스프링 이동을 생략합니다.

## 3. 직접 확인한 방법과 측정값

macOS의 Google Chrome 헤드리스 모드(CDP WebSocket 직접 연결, `file:///.../out/index.html`)에서 실행하고, PNG 스크린샷을 직접 눈으로 확인했습니다.

- 문법 검사: `node --check out/src/*.js` 전체 8개 파일 통과
- 데이터 확인: 사진 `60`장, 고유 제목 `60`개, 여행지 `8`곳, 시간대 `7`종, 날씨 `6`종, 화면비 `5`종
- 외부 네트워크 요청: **`0`건** (`Network.requestWillBeSent` 기준 `http://`, `https://` 요청 0건)
- 콘솔/런타임 오류: **`0`건** (`console.error` 0건, `Runtime.exceptionThrown` 0건)
- `prefers-reduced-motion: reduce` 에뮬레이션: 자동 감지(`true`) 및 `REDUCED` 배지, 페이드 전환 동작 확인
- 시각 스크린샷 확인: 모바일(`390×844` @2x) 격자, 상세+인스펙터(시트 절반), 오로라(가로 사진+시트 요약), 일기 목록, 자동 시연 중간 잡아채기(`demo_mid`), 검증 결과 표(`verify`), 데스크톱(`1280×800`), 움직임 줄이기 화면

### `?verify=1` 측정 결과 (10 / 10 PASS)

| # | 시나리오 | 결과 | 측정값 | 기대값 |
| --- | --- | --- | --- | --- |
| 1 | 열다가 중간에 잡아 닫기 | PASS | `mid=opening(-117px), end=closed, maxΔ=186px` | `mid=opening, end=closed, Δ<240px` |
| 2 | 빠르게 두 번 넘기기 | PASS | `idx 0→3, maxΔ=76px` | `Δidx≥2, 연속 이동, Δ<312px` |
| 3 | 시트 끌다가 안쪽 스크롤 전환 | PASS | `sheetY 736→84, inner=75px, maxΔ=72px` | `full 도달 + inner>20px, Δ<160px` |
| 4 | 안쪽 스크롤 끝에서 시트 하강 | PASS | `inner 75→0px, sheetY→736, maxΔ=73px` | `inner→0 + 시트 하강, Δ<180px` |
| 5 | 놓는 속도 기반 복귀·닫기 분기 | PASS | `느림=open(mid:opening,75), 빠름=closed` | `느림=open, 빠름=closed` |
| 6 | 화면 밖 칸으로 자연스럽게 닫기 | PASS | `offscreen=true, end=closed, maxΔ=219px` | `offscreen=true, end=closed, Δ<220px` |
| 7 | 확대 후 끝까지 밀어 다음 사진 | PASS | `scale=2.60×, idx 4→6` | `scale>2.0×, 다음 사진 이동` |
| 8 | 두 손가락 확대 중 오인 방지 | PASS | `state=photo-pinch, scale=3.05×, idx유지=true, mode=open` | `photo-pinch, scale>1.3×, 페이지·닫힘 없음` |
| 9 | 길게 눌러 순서 바꾸기·자동 스크롤 | PASS | `lift=true, 순서변경=true, scroll 0→150` | `lift=true, 순서 변경, scrollTop 증가` |
| 10 | 일기 밀어 지우기 및 되돌리기 | PASS | `삭제=1, toast=true, 복구후=0` | `삭제=1, toast=true, 복구후=0` |

### 검증 중 발견해 수정한 버그

1. `artwork.js`: 날씨 보정이 `rgb(...)` 문자열을 반환한 뒤 `mixHex()`가 `#rrggbb` 파싱을 시도해 `NaN` 색상 예외가 발생하던 문제 수정
2. `styles.css`: `.verify-root`의 `display: flex`가 HTML `hidden` 속성을 덮어써 기본 화면을 어둡게 가리고 있던 문제 수정(`[hidden] { display: none !important; }`)
3. `app.js`: `Spring.grab()`이 `value`가 아니라 `velocity`를 반환하는데 `beginHeroCatch`와 일기 행 스와이프에서 반환값을 위치로 대입해 잡는 순간 스케일/오프셋이 튀던 문제 수정
4. `app.js`: 움직임 줄이기 모드에서 `heroMode = 'open'`을 즉시 설정해 페이드 스프링이 스텝되지 않던 문제 수정
5. `app.js`: 시트를 `peek` 상태에서 위로 끝까지 끌 때 `sheetForceDrag`가 안쪽 스크롤 전환을 막던 문제 수정 및 `frameHooks` 활성 시 직접 드래그 중에도 `rAF` 훅이 유지되도록 개선

## 4. 덜 됐거나 확인하지 못한 부분

- **실제 모바일 터치 기기(iOS Safari, Android Chrome)**: 이 환경에서는 헤드리스 Chrome과 합성 `PointerEvent`로 검증했습니다. 실제 손가락 멀티터치, iOS Safari의 주소창 축소/확장·`100dvh` 변화, 120Hz ProMotion 디스플레이 체감, 진동(`navigator.vibrate`)과 실제 Web Audio 출력은 확인하지 못했습니다.
- **절차적 사진의 표현 한계**: 14종 풍경 페인터가 60장의 시간대·날씨·구성을 다르게 그리지만, 같은 페인터를 공유하는 일부 사진(예: 교토의 `mapleBridge` 3장, `toriiGate` 2장)은 구도 유사성이 있습니다.
- **트랙패드 핀치(`ctrlKey + wheel`) 및 Safari/Firefox 브라우저**: 데스크톱 Chrome 헤드리스에서 동작 코드는 작성했으나 실제 물리 트랙패드 제스처와 Safari/Firefox의 `file://` 렌더링은 직접 확인하지 못했습니다.
- **접근성 및 키보드 세부 흐름**: 기본 포커스, `Enter`/`Esc`/화살표/`1·2·3`/`Z`/`Space`/`Delete`/`⌘Z` 단축키를 구현했으나 스크린 리더(VoiceOver) 낭독 검증은 수행하지 않았습니다.
- **인스펙터 패널 위치**: 모바일 `390px` 화면에서 `?inspect=1` 패널을 헤더 아래 우측에 축소 배치했으나, 일부 사진 우측 상단과 일기 목록 우측 제목 일부를 가립니다.
