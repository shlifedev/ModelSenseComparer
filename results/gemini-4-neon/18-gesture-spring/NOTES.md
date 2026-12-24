# 여정 (여행 사진 일기) — 설계 및 검증 노트

외부 라이브러리·이미지·오디오 파일·네트워크 요청 없이 `file://`에서 바로 실행되는 네이티브 감각의 모바일 여행 사진 일기 웹앱입니다.

---

## 1. 구조 (Architecture)

원본 모듈은 `out/src/`에 역할별로 분리되어 있으며, 의존성이 없는 Node 스크립트(`out/src/build.mjs`)가 이를 단일 `out/index.html`로 번들링합니다. (`file://` 환경에서 `<script type="module">`의 CORS 차단을 피하기 위해 인라인 IIFE 번들을 사용했습니다.)

```text
out/
├── index.html                    # 서버 없이 file:// 더블클릭으로 실행되는 최종 결과물 (348.8 KB)
├── NOTES.md                      # 본 문서
└── src/
    ├── build.mjs                 # 0-dependency 번들러 (node src/build.mjs)
    ├── template.html             # 시맨틱 HTML 셸 + 인라인 SVG 파비콘
    ├── styles.css                # 모바일 우선 UI, 데스크톱 스튜디오 프레임, 심사 모드 UI
    ├── physics/
    │   ├── spring.js             # 해석해 기반 Spring1D/Spring2D, rubberBand/invRubberBand, projectVelocity, stepDeceleration
    │   └── velocityTracker.js    # 최근 95ms 슬라이딩 윈도우 가중 속도 추정기 + 두 손가락 핀치 기하 계산
    ├── audio/
    │   └── soundEngine.js        # Web Audio API 순수 합성 효과음 (tick, pop, whoosh, deleteChime, refreshComplete)
    ├── gestures/
    │   └── gestureArbitrator.js  # 제스처 잠금 상태 머신 (slop 8px, 방향비 1.15, 2핑거 핀치 즉시 승격)
    ├── data/
    │   └── travelData.js         # 10개 지역 × 6장 = 60장 여행 사진 메타데이터 및 한국어 4단락 일기
    ├── art/
    │   └── landscapeRenderer.js  # 시드 PRNG + fBM 노이즈 기반 10종 풍경 아키타입 절차적 Canvas2D 렌더러 + LRU 캐시
    ├── ui/
    │   ├── scroller.js           # 커스텀 물리 스크롤러 (관성 감속, 고무줄 오버스크롤, 당겨서 새로고침, 자동 스크롤)
    │   ├── gridView.js           # 3열 사진 격자, 길게 눌러 Spring2D FLIP 순서 변경 + 가장자리 자동 스크롤
    │   ├── diaryListView.js      # 일기 목록, 중간 캐치 가능한 밀어 지우기 + 높이 스프링 접힘 + 되돌리기 스택
    │   ├── bottomSheet.js        # 3단 바텀 시트(Peek/Half/Expanded) ↔ 안쪽 스크롤 단일 제스처 연속 경계
    │   ├── detailView.js         # 공유 요소 히어로 열기/닫기(화면 내·화면 밖 분기), 연속 좌표 캐러셀, 핀치/더블탭 확대, 확대 끝단 밀기
    │   └── app.js                # 단일 rAF 루프, 탭/Undo 관리, 키보드·트랙패드 대응, prefers-reduced-motion 전환
    └── modes/
        ├── inspectHud.js         # ?inspect=1 실시간 제스처 상태·속도 벡터 화살표·스프링 값·프레임 스파크라인
        ├── demoPlayer.js         # ?demo=1 가짜 손가락(1~2개)으로 9단계 시연 (열다 중간에 잡아채기 포함)
        └── verifyRunner.js       # ?verify=1 합성 PointerEvent 10개 시나리오 자동 검증 + window.__verify 기록
```

### 핵심 설계 포인트

1. **해석해(Analytical) 스프링 적분기 (`src/physics/spring.js`)**
   - 오일러 근사 대신 감쇠 조화 진동자($m\ddot{x} + c\dot{x} + k(x - x_{\text{target}}) = 0$)의 저감쇠($\zeta<1$)·임계감쇠($\zeta=1$)·과감쇠($\zeta>1$) 닫힌 해를 직접 계산합니다. 프레임 드랍이나 큰 `dt`에서도 발산하지 않으며, 임의의 시점에 현재 위치·속도를 정확히 보존합니다.
2. **역 고무줄 함수(`invRubberBand`)로 중간 잡기 점프 제거**
   - `rubberBand(d, dim, c) = (d * dim * c) / (dim + c * |d|)`의 정확 역함수를 구현해, 오버스크롤이나 당겨서 새로고침이 복귀하는 도중에 손가락으로 다시 잡아도 0px 점프 없이 이어집니다.
3. **연속 월드 좌표 캐러셀 (`carouselX`)**
   - 페이지 전환 끝마다 `offsetX`를 0으로 리셋하는 대신 `[0, (N-1)*pageStride]` 단일 축에 5슬롯 가상화 캐러셀을 올려 두었습니다. 덕분에 빠르게 두 번 이상 연속 스와이프해도 좌표 재기준화 점프 없이 속도가 이어집니다.
4. **바텀 시트 ↔ 안쪽 스크롤 단일 델타 분할**
   - 커스텀 스크롤러를 사용해 한 프레임의 수직 이동량 `dy`가 `expandedY` 또는 `innerScrollY === 0` 경계를 지날 때 남은 `overflow`를 같은 프레임에서 즉시 반대쪽 축으로 넘깁니다. 릴리즈 프레임에서 `pointermove`와 관성 첫 스텝이 중복 합산되는 현상(`_skipNextMomentumFrame`)을 제거해 경계 최대 스텝을 54.7px에서 27.7px로 줄였습니다.
5. **화면 밖 원본 칸으로 닫기 (`_closingOffscreen`)**
   - 닫기 시작 시 `gridView.getCellViewportRect(id)`로 원본 칸의 가시 여부를 확인합니다. 화면 안이면 정확한 썸네일 사각형으로 히어로 모핑하고, 화면 밖이면 원거리로 폭주하거나 격자를 갑자기 점프시키지 않고 원본 칸 방향을 향해 크기를 줄이며 부드럽게 페이드아웃합니다(페이드 도중 다시 잡으면 즉시 복원됩니다).
6. **움직임 줄이기(`prefers-reduced-motion: reduce`)**
   - 시스템 설정 감지 + 상단 토글 버튼 + `?reducedMotion=1`을 지원하며, 활성화 시 공간 이동형 히어로 모핑과 고무줄 과신장을 끄고 차분한 투명도 크로스페이드(`SPRING_PRESETS.REDUCED`)로 전환합니다.

---

## 2. 스프링 파라미터 선정 이유

모든 스프링은 질량 $m=1$을 기준으로 감쇠비 $\zeta = \frac{c}{2\sqrt{km}}$를 의도적으로 설계했습니다.

| 프리셋 | $k$ (stiffness) | $c$ (damping) | $\zeta$ (damping ratio) | 선정 이유 |
|---|---:|---:|---:|---|
| `HERO` | 340 | 32 | 0.868 | 격자↔상세 전환. ~350ms 내 빠르고 선명하게 안착하되 1% 미만의 미세한 쿠션감으로 네이티브 사진 앱 같은 탄력 유지. |
| `CAROUSEL` | 300 | 31 | 0.895 | 좌우 페이지 전환. 빠른 연속 플릭 시 반대쪽으로 출렁이지 않도록 임계감쇠에 가깝게 억제. |
| `ZOOM` | 380 | 36 | 0.923 | 더블탭 확대 및 배율 범위(`[1, 4]`) 복귀. 과도한 오버슈트 없이 정확히 목표 배율에 멈춤. |
| `PAN` | 340 | 34 | 0.922 | 확대 상태 이동 경계 복귀. 이미지 가장자리에 닿았을 때 단단하고 안정적으로 고정. |
| `SHEET` | 320 | 30 | 0.838 | 3단 바텀 시트. 카드 시트 특유의 물리적 무게감과 스냅 쾌감을 위해 `HERO`보다 감쇠비를 약간 낮춤. |
| `REORDER` | 420 | 34 | 0.830 | 격자 순서 변경 시 이웃 타일 FLIP 이동. 드래그 중인 손가락을 피해 주변 타일이 민첩하게 비켜나야 하므로 강성을 가장 높게 설정. |
| `DROP` | 360 | 31 | 0.817 | 들고 있던 타일을 슬롯에 내려놓을 때 살짝 안착하는 촉감 제공. |
| `SWIPE` | 340 | 33 | 0.895 | 일기 목록 밀어 지우기 복귀/이탈. 흔들림 없이 결정적으로 원위치 또는 삭제 완료. |
| `COLLAPSE` | 280 | 30 | 0.896 | 삭제된 행의 높이 접힘 및 Undo 복원 펼침. 아래 목록이 급격히 튀지 않도록 완만하게 이동. |
| `OVERSCROLL` | 240 | 28 | 0.904 | 당겨서 새로고침 및 스크롤 끝단 고무줄 복귀. 액체처럼 차분하게 원점으로 복귀. |
| `REDUCED` | 620 | 52 | 1.044 | 움직임 줄이기 모드(과감쇠). 오버슈트 0%의 단정하고 짧은 크로스페이드. |

- **도착 지점 예측 (`projectVelocity`)**: `decelerationRate = 0.996`(상세 닫기/캐러셀)과 `0.995`(시트 3단/밀어 지우기)를 사용해 놓는 순간의 속도를 기반으로 ~200~250ms 앞의 정지 지점을 예측합니다.

---

## 3. 직접 확인한 방법과 측정값

macOS 환경에서 로컬 Google Chrome(Headless, CDP 제어, `430×860 @2x` 모바일 에뮬레이션 및 `1280×840 @2x` 데스크톱 뷰포트)으로 `file:///.../out/index.html`을 직접 열어 검증했습니다.

### A. `?verify=1` 합성 포인터 10개 시나리오 측정 결과 (`window.__verify`)

최종 빌드(`out/index.html`, 348.8 KB)에서 **10 / 10 통과**, 콘솔 오류 **0건**, 외부 네트워크 요청 **0건**을 확인했습니다.

| # | 시나리오 | 결과 | 실제 측정값 | 통과 기준 |
|---:|---|:---:|---|---|
| 1 | 열다가 중간에 잡아 닫기 | PASS | `catchJump=0.00px, maxStep=20.9px, closed=true` | `catchJump<4px, maxStep<58px, closed=true` |
| 2 | 빠르게 두 번 넘기기 | PASS | `idx=2, catchJump=0.00px, maxStep=73.9px` | `idx=2, catchJump<3px, maxStep<78px` |
| 3 | 시트를 끌다가 안쪽 스크롤로 넘어가기 | PASS | `detent=2, innerScroll=211.0px, maxStep=27.7px` | `detent=2, innerScroll>45px, maxStep<48px` |
| 4 | 안쪽 스크롤에서 시트 끌기로 되돌아가기 | PASS | `innerScroll=0.0px, detent=0, maxStep=42.5px, jerk=22.1px` | `innerScroll=0, detent<2, maxStep<62px, jerk<36px` |
| 5 | 확대 후 끝까지 밀어 다음 사진으로 넘기기 | PASS | `zoomed=2.24x -> idx=2, settledZoom=1.00x` | `zoomed>2x, idx=2, settledZoom≈1.0x` |
| 6 | 두 손가락 확대와 이동 (수평 밀기 미오인) | PASS | `state=pinch(true), maxZoom=3.43x, idx 2→2` | `pinch=true, maxZoom>1.8x, idx unchanged` |
| 7 | 화면 밖 원본 칸으로 자연스럽게 닫기 | PASS | `originVisible=false, closed=true, maxStep=30.4px` | `originVisible=false, closed=true, maxStep<52px` |
| 8 | 길게 눌러 순서 바꾸기 + 가장자리 자동 스크롤 | PASS | `reordered=true, autoScroll=84.0px` | `reordered=true, autoScroll>18px` |
| 9 | 일기 밀어 지우기 및 되돌리기 | PASS | `count 60→59→60, scrollDrift=0.0px` | `delete -1, undo restored, scrollDrift<2px` |
| 10 | 당겨서 새로고침 + 고무줄 저항 | PASS | `raw=230px → rubberPeak=103.6px, refreshed=true, maxStep=8.3px` | `68<=peak<170px, refreshed=true, maxStep<42px` |

### B. 추가 실브라우저 확인 항목 및 측정값

- **초기 로딩 및 60장 렌더링 (`file://`)**: 격자 타일 60개 생성, 60/60 캔버스 렌더링 완료, 10개 지역 · 10종 날씨 · 6종 시간대 확인. 외부 네트워크 요청 `0건`, 페이지/콘솔 오류 `0건`.
- **`?inspect=1` 텔레메트리**: HUD 및 벡터 캔버스 마운트 확인, 유휴/조작 시 측정 프레임 시간 **`16.7ms · 60fps · p95 16.8ms`**.
- **`?demo=1` 전체 시연**: 데스크톱 `1280×840`에서 `?demo=1&inspect=1` 동시 실행 시 1/9(당겨서 새로고침) ~ 9/9(일기 밀어 지우기 및 되돌리기) 전 구간 완주, 3/9 열기 도중 잡아채기 장면 스크린샷 육안 확인, 오류 0건.
- **데스크톱 키보드·휠·트랙패드**:
  - `Enter` 열기 → `ArrowRight` 다음 사진(`idx=1`) → `S` 시트 2단(`detent=1`) → `+` 확대(`1.40x`) 동작 확인.
  - `WheelEvent` 격자 스크롤(`scrollY=220px`), `Ctrl+Wheel` 트랙패드 핀치 확대(`zoom=2.94x`, 열기 도중 즉시 응답) 동작 확인.
- **움직임 줄이기 (`?reducedMotion=1`)**: 열기 중간 시점(`60ms`)에서 히어로 너비 변화 없이 투명도 크로스페이드(`midOpacity=0.48`, `usesCrossfadeNotMorph=true`) 후 정상 오픈(`state='open'`) 확인.

---

## 4. 덜 됐거나 못 만든 부분 (한계 및 미검증 영역)

1. **실제 모바일 단말(iOS Safari / Android Chrome) 실기 터치 미검증**: 검증은 macOS의 Headless Chrome(CDP 모바일 뷰포트 에뮬레이션 및 합성 `PointerEvent`)으로만 수행했으며, 실제 아이폰/안드로이드 물리 터치스크린의 120Hz ProMotion 디스플레이나 사파리 주소창 수축 동작은 실기 테스트하지 못했습니다.
2. **Web Audio 청감 검증 한계**: `SoundEngine`의 합성 경로와 오류 없는 실행은 확인했으나, 헤드리스 브라우저 환경에서는 실제 스피커 출력의 음량·음색 밸런스를 귀로 직접 청음하지 못했습니다.
3. **영구 저장소 미적용**: 사진 순서 변경 및 일기 삭제 상태는 메모리 내에 유지되며, 페이지를 새로고침하면 60장 초기 상태로 돌아갑니다(`file://` 환경의 브라우저별 `localStorage` 격리 차이를 피하고 심사용 반복 테스트를 일관되게 유지하기 위한 선택입니다).
4. **절차적 풍경의 표현 한계**: 60장은 10종 아키타입과 60종 팔레트/시드/날씨 레이어 조합으로 그린 스타일라이즈드 일러스트 풍경이며, 실제 사진 수준의 세밀한 피사체 묘사까지는 구현하지 않았습니다.
