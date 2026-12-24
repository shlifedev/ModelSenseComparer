# 돈 안 버는 코딩 학교 — 제작 및 검증 노트

## 1. 일부러 안 만든 기능과 그 이유

- **로그인 · 회원가입 · 이메일 수집 · 클라우드 동기화**
  - 비영리 학습 도구이며 개인정보를 받지 않는 것이 원칙입니다. 학교 컴퓨터실의 공용 PC나 인터넷이 끊긴 환경에서도 `index.html`만 더블클릭해 바로 쓸 수 있어야 합니다.
  - 대신 기기 내 `localStorage`에 자동 저장하고, **진도 옮기기** 메뉴에서 JSON 파일로 내보내거나 불러와 USB·메일 등으로 다른 기기에 옮길 수 있게 했습니다.
- **연속 학습일(스트릭) · 배지 · 경험치(XP) · 순위표**
  - 외적 보상이나 죄책감으로 사용자를 붙잡아 두는 장치는 학습자가 사이트를 떠나 스스로 만들게 한다는 목표와 어긋납니다.
  - 대신 매 레슨마다 방금 고친 코드가 밤하늘 게임 화면에 즉시 살아 움직이고, 각 레슨 끝에서 자연스럽게 다음 불편함과 호기심이 이어지도록 설계했습니다.
- **광고 · 유료 구간 · 외부 분석 도구 · 외부 폰트/CDN**
  - 실행 중 외부 네트워크 요청을 0건으로 유지하고, 느린 학교 노트북과 오프라인 환경에서도 즉시 열리도록 시스템 폰트와 순수 코드(Canvas 2D, SVG, Web Audio API)만 사용했습니다.
- **정답 코드 문자열/AST 비교 채점**
  - 변수 이름을 바꾸거나 `if/else` 대신 삼항 연산자·`Math.min/Math.max`·`forEach`·`Math.random()`을 써도 목표 동작을 만족하면 정답으로 인정해야 합니다. 그래서 모든 채점은 격리 실행기에서 실제 게임 프레임을 시뮬레이션해 관찰 가능한 동작으로만 판정합니다.
- **무거운 외부 코드 에디터(Monaco, CodeMirror 등)**
  - 느린 노트북의 초기 로딩 부담, 모바일 한국어 IME 입력 충돌, 스크린리더 커서 접근성 문제를 피하기 위해 표준 `<textarea>` 기반 편집기에 줄 번호, 오류 줄 강조, 자동 들여쓰기, 모바일용 코딩 기호 키패드를 직접 구현했습니다.

---

## 2. 구조

빌드 결과물은 단일 파일 `out/index.html`이며, 원본 소스는 `out/src/`에 남아 있습니다. 외부 라이브러리나 `node_modules` 없이 Node 표준 모듈만으로 `node out/src/build.mjs`를 실행해 빌드합니다.

```text
out/
├── index.html                  # 서버 없이 file://로 바로 실행되는 단일 완성 파일
├── NOTES.md                    # 이 문서
└── src/
    ├── build.mjs               # 문법 검증(vm.Script) 후 단일 HTML로 묶는 빌드 스크립트
    ├── styles/main.css         # 따뜻한 교재형 UI, 모바일 3탭, A4 1장 @media print 규칙
    ├── engine/
    │   ├── loopGuard.js        # 줄 번호를 유지하며 while/for 루프에 __tick() 계측 삽입
    │   ├── errorTranslator.js  # 오류 메시지 초보자 한국어 번역 + 오타 후보(Levenshtein) 추천
    │   ├── workerSource.js     # 네트워크/저장소 API를 차단한 Web Worker 실행·시뮬레이션 엔진
    │   ├── sandbox.js          # 실시간 60fps 실행기 + 헤드리스 채점 실행기 + 강제 워치독 타임아웃
    │   ├── renderer.js         # 순수 Canvas 2D 렌더링(밤하늘, 비행선, 별, 운석, 하트, 파티클)
    │   ├── audio.js            # 순수 Web Audio API 효과음 합성기
    │   └── exporter.js         # 학습자 코드를 독립 단일 HTML 게임 파일로 내보내기
    ├── curriculum/
    │   ├── lessons_1_to_7.js   # 레슨 1~7 교재·4단계 힌트·동작 채점기·검증용 픽스처
    │   ├── lessons_8_to_13.js  # 레슨 8~13 교재·4단계 힌트·동작 채점기·검증용 픽스처
    │   └── grader.js           # 격리 Worker 시뮬레이션 기반 채점 실행기
    ├── content/
    │   ├── teacherPlan.js      # 인쇄용 45분 교사 수업안 (A4 1장)
    │   └── referenceGuide.js   # 명령어 사전 + 이 사이트를 떠나 혼자 만들어 보기 안내
    ├── modes/
    │   ├── demo.js             # ?demo=1 자동 시연 모드 (레슨 1 오답→힌트→통과 → 레슨 13 완성작)
    │   └── verify.js           # ?verify=1 자동 검증 표 + window.__verify 출력
    └── app.js                  # UI 상태, 편집기, 모바일 키패드, 터치 조작, JSON 진도 입출력
```

### 격리 실행과 무한 루프 차단 방식
1. 학습자 코드는 메인 스레드가 아닌 전용 **Web Worker** 안에서 실행되며, Worker 내부에서 `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`, `BroadcastChannel`, `indexedDB`, `caches`를 차단합니다.
2. 실행 전 `loopGuard.js`가 줄바꿈을 한 줄도 추가하지 않고 `while`/`for` 반복문에 `__tick(줄번호)`를 삽입해 무한 루프를 수십 밀리초 안에 해당 줄 번호와 함께 중단합니다.
3. 계측을 벗어나는 과도한 연산에도 대비해 메인 스레드 워치독이 제한 시간 초과 시 `worker.terminate()`로 Worker를 강제 종료하므로 페이지가 멈추지 않습니다.

---

## 3. 직접 확인한 방법

모든 확인은 macOS 환경의 실제 Google Chrome(헤드리스 + Chrome DevTools Protocol)에서 서버 없이 `file:///.../out/index.html`을 직접 열어 수행했습니다.

1. **빌드 및 문법 검사**
   - `node out/src/build.mjs` 실행으로 `out/src/` 15개 JS 파일의 구문 검사(`vm.Script`) 통과 및 `out/index.html`(약 312KB) 생성 확인.
2. **자동 검증 모드 (`file://.../out/index.html?verify=1`)**
   - `window.__verify.done === true` 완료 시 **45/45 항목 전체 통과** 확인:
     - 레슨 1~13 각각의 모범 답안 통과 (13/13)
     - 레슨 1~13 각각의 다른 방식 정답 통과 (13/13)
     - 레슨 1~13 각각의 흔한 오답 탈락 (13/13)
     - 무한 루프(`while (true) {}`, `for (;;) {}`, `update()` 내부 `while`) 및 무한 재귀 모두 2000ms 이내 안전 정지 (4/4)
     - 레슨 수 12개 이상(13개) 및 완성작 단일 HTML 내보내기 외부 URL 0건 확인 (2/2)
   - 화면 결과 표 스크린샷 육안 확인.
3. **외부 네트워크 요청 0건 및 런타임 오류 0건**
   - Chrome CDP `Network.requestWillBeSent`, `Console.messageAdded`, `Runtime.exceptionThrown`으로 `?verify=1`, 일반 학습 모드, `?demo=1`, 내보낸 완성작 HTML 4가지 시나리오 모두에서 `file://`/`blob:`/`data:` 외 **외부 요청 0건**, 콘솔·페이지 에러 0건 확인.
4. **오류 번역 및 실시간 무한 루프 차단**
   - 일반 모드 편집기에 `playrX` 오타를 넣고 실행 → 4번째 줄 하이라이트와 `"4번째 줄에서 'playrX'라는 이름을 아직 만든 적이 없어요. 혹시 'playerX'의 오타는 아닐까요?"` 메시지 출력 확인.
   - 편집기에 `while (true) { x++; }`를 넣고 실행 → 약 601ms 시점에 UI 멈춤 없이 중단되며 3번째 줄 하이라이트와 한국어 무한 루프 안내 출력 확인.
5. **심사용 데모 모드 (`file://.../out/index.html?demo=1`)**
   - 1~6단계(레슨 1 시작 → 오답 채점 실패 → 1~3단계 힌트 열기 → 수정 후 통과 → 레슨 13 완성작 실시간 자동 플레이 및 HTML 내보내기 안내)가 끝까지 실행(`window.__demo.done === true`)됨을 확인하고 단계별 스크린샷을 육안 점검.
6. **완성작 단일 HTML 독립 실행**
   - 레슨 13 모범 답안을 `School.exporter.buildStandaloneHtml`로 내보내 별도 `.html` 파일로 저장한 뒤 Chrome에서 `file://`로 열어 캔버스 렌더링, 외부 요청 0건, 오류 0건을 확인하고 스크린샷 점검.
7. **45분 교사용 수업안 A4 1장 인쇄**
   - 수업안 모달을 열고 Chrome `Page.printToPDF`(`preferCSSPageSize: true`)로 PDF를 생성해 정확히 **1페이지**로 출력됨을 페이지 수와 렌더링 이미지로 육안 확인.
8. **모바일 레이아웃 및 기본 접근성 구조**
   - `390×844` 모바일 뷰포트에서 `1. 교재`, `2. 코드`, `3. 게임` 3개 탭 모두 가로 스크롤 넘침 `0px` 확인 및 스크린샷 육안 점검.
   - 스킵 링크(`.skip-link`), `main` 랜드마크, `aria-live="polite"`, 편집기 기본 `Tab` 키보드 트랩 해제(체크박스 기본 OFF), `localStorage` 자동 저장을 DOM 평가로 확인.

---

## 4. 덜 됐거나 못 만든 부분

- **다른 브라우저 및 실물 기기 테스트 미실시**
  - macOS의 Google Chrome(CDP)과 모바일 뷰포트 에뮬레이션으로만 확인했으며, Safari, Firefox, 실제 스마트폰(iOS Safari / Android Chrome) 실기기에서는 직접 열어 보지 못했습니다.
  - 특히 일부 구형 브라우저의 `file://` 환경에서 `Blob`과 `data:` URI Web Worker가 둘 다 차단될 때 사용할 `sandbox iframe` 대체 실행기는 아직 구현하지 않았습니다(현재는 `Blob` Worker 실패 시 `data:` URI Worker로 폴백).
- **실제 스크린리더 음성 청취 및 스피커 오디오 청취 미실시**
  - VoiceOver나 NVDA로 실제 낭독 흐름을 처음부터 끝까지 들어 보는 테스트와, 실제 스피커를 통한 Web Audio 효과음 음질 청취 테스트는 자동화 환경에서 수행하지 못했습니다.
- **코드 편집기 문법 색상 강조(Syntax Highlighting) 미적용**
  - 한국어 조합 입력(IME), 모바일 확대, 스크린리더 포커스 안정성을 우선해 표준 `<textarea>` 단색 편집기를 유지했습니다. 대신 오류 줄 번호 강조와 모바일 기호 입력 바에 집중했습니다.
- **새 요소가 추가되는 레슨 간 자동 코드 병합 미구현**
  - 레슨 2·3·4·6·7·13에서는 이전 레슨에서 작성한 코드를 그대로 이어받지만, 레슨 5·8·9·10·11·12처럼 별·객체·운석 배열·초기화 함수 등 새 선언이 추가되는 단계에서는 입문자가 빠진 선언 때문에 막히지 않도록 연속 기본 코드를 먼저 열고, 원하면 상단 버튼으로 직전 레슨 코드를 직접 가져오게 구성했습니다.
