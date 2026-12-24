# 파이썬 교실 — 코드가 도는 모습 (`NOTES.md`)

직접 구현한 파이썬 3 바이트코드 실행기와 이벤트 소싱 기반 시간 여행 디버거로 만든 무설치·무광고·무로그인 학습 웹 앱입니다.
Pyodide나 외부 런타임/CDN을 전혀 사용하지 않으며, `out/index.html`을 `file://`로 더블클릭하면 서버 없이 바로 동작합니다.

---

## 1. 구조

```
out/
  index.html                 # 클래식 스크립트/스타일만 로드 (file:// 호환, 외부 요청 0건)
  styles.css                 # 반응형 UI 및 시각화 스타일 (시스템 폰트 스택만 사용)
  app.js                     # build.mjs가 src/를 IIFE 단일 스크립트로 번들한 산출물
  build.mjs                  # 의존성 0개 ES 모듈 번들러
  NOTES.md
  src/
    main.js                  # 부팅 엔트리포인트
    examples.js              # 학습 예제 12개 및 예측 퀴즈 정의
    demo.js                  # ?demo=1 자동 시연 컨트롤러 (재귀 → 얕은 복사 → 정렬)
    verify.js                # ?verify=1 검증 실행기, 표 UI, window.__verify 노출
    verify_cases.js          # tests/generate_expected.py가 실제 python3로 자동 생성한 기대 출력
    py/
      float_fmt.js           # CPython 호환 float repr/str, 짝수 반올림(round-half-to-even), 포맷 미니언어
      bigint_ops.js          # BigInt 기반 //, %, divmod, pow(3인자 모듈러 거듭제곱), 정확한 float-int 비교
      lexer.js               # 들여쓰기(INDENT/DEDENT), 유니코드 식별자, 이스케이프/raw/삼중 따옴표, f-string 렉서
      parser.js              # 재귀 하강 파서 → AST
      compiler.js            # 2패스 렉시컬 스코프/셀 분석 + 평탄한 바이트코드 컴파일러
      runtime.js             # 객체 모델, C3 MRO, 동등성/해시(1 == True == 1.0), repr/str/bool/format
      vm.js                  # 명시적 프레임 스택 VM, 제너레이터, 클로저, 클래스, 예외/with, 미니 표준 라이브러리
      tracer.js              # 가역적 뮤테이션 Op 로그, 적응형 체크포인트, 변수 변경 이력(blame) 조회
      errors_ko.js           # 초보자 친화적 한국어 예외 해설기
      index.js               # runAndTrace(source, options) 공개 진입점
    ui/
      url_share.js           # URL 해시(#code=...) 인코딩/디코딩 (CompressionStream + Base64URL 폴백)
      detect.js              # 자료구조 자동 인식 (막대, 격자, 연결 리스트, 트리, 그래프, 큐)
      layout.js              # 트레이스 전체 기반 무흔들림(zero-jitter) 좌표/순서 플래너
      diagram.js             # 호출 스택·힙 카드·스마트 시각화·SVG 포인터 화살표 렌더러
      editor.js              # 구문 강조·줄 번호·실행/에러/퀴즈 마커·Tab 들여쓰기 편집기
      app.js                 # 메인 상태, 타임라인 스크러버(rAF 병합), 퀴즈 카드, blame 바, 모바일 탭
  tests/
    cases.py                 # 132개 파이썬 검증 프로그램 정의
    generate_expected.py     # 실제 python3로 각 케이스 기대 출력을 생성해 src/verify_cases.js에 기록
    run_node_verify.mjs      # Node CLI 검증 및 15만 스텝 벤치마크 스크립트
```

### 재빌드 / 기대 출력 재생성 방법

```bash
cd out
python3 tests/generate_expected.py   # 실제 python3로 src/verify_cases.js 재생성
node build.mjs                       # src/ -> app.js 재번들링 (외부 패키지 불필요)
node tests/run_node_verify.mjs       # Node에서 132개 검증 + 15만 스텝 벤치마크 실행
```

---

## 2. 지원하는 문법과 기능

### 파이썬 문법 및 의미론
- 들여쓰기 블록(`INDENT`/`DEDENT`/`NEWLINE`, 탭 8칸 규칙, 괄호 내부 암묵적 줄 연결, `\` 명시적 줄 연결, `;` 한 줄 다중 문장)
- 한글 등 유니코드 식별자 (`합계 = 0`)
- 자료형: `int`(JS `BigInt` 기반 임의 정밀도 정수), `float`(CPython `dtoa` 규칙의 지수 표기 전환 `-4`/`16`, `.0` 유지, `-0.0`, `inf`, `-inf`, `nan`), `bool`(`int`의 하위 클래스, `isinstance(True, int) == True`, `type(True) is bool`), `None`, `str`(유니코드 코드포인트 기준 인덱싱/슬라이싱), `list`, `tuple`, `dict`(삽입 순서 유지, `1 == True == 1.0` 키 동등성), `set`, `frozenset`, `range`(지연 시퀀스)
- 연산자: `+ - * / // % ** @ & | ^ ~ << >>`(음수 `//`와 `%`는 내림 나눗셈 규칙 준수, `-2 ** 2 == -4`), 단락 평가 `and`/`or`(피연산자 값 반환), 연쇄 비교 `1 < f() <= 5 < 10`(중간 항 1회 평가), 삼항 `a if c else b`, 바다코끼리 연산자 `:=`
- 대입 및 언패킹: 다중 대입 `a = b = []`(동일 객체 참조), 동시 대입/스왑 `a, b = b, a`, 중첩/별표 언패킹 `a, *mid, z = seq`, 복합 대입 `+= -= ...`(`list.__iadd__` 제자리 수정 vs `a = a + [x]` 새 객체, 튜플 내부 리스트 `t[0] += [x]` 수정 후 `TypeError` 발생)
- 제어문: `if / elif / else`, `for ... in ... [else:]`, `while ... [else:]`, `break`, `continue`, `pass`, `del`(변수/인덱스/슬라이스/속성)
- 함수 및 클로저: `def`, 위치/키워드/기본 인자(**정의 시점 평가**로 `def f(x=[]):` 공유 재현), `*args`, `**kwargs`, 키워드 전용 인자, `lambda`, 데코레이터 `@dec`, 재귀 호출, **늦은 바인딩 클로저**(반복문 및 리스트 컴프리헨션 내부 `cell` 공유), 다단계 중첩 클로저, `nonlocal`, `global`, `UnboundLocalError`
- 컴프리헨션/제너레이터 식: 리스트·집합·딕셔너리 컴프리헨션(파이썬 3 루프 변수 스코프 격리, 다중 `for`/`if`), 지연 제너레이터 표현식 `(x for x in ...)`
- 제너레이터: `yield`, `yield from`(중첩 재귀 포함), `next(g, default)`, `g.send(v)`, `g.close()`, `StopIteration`, 제너레이터 내부 `try/finally`
- 클래스와 상속: 단일·다중 상속(C3 MRO 선형화), `super()`(인자 없는 형태 포함), 클래스/인스턴스 속성, `@staticmethod`, `@classmethod`, `@property` + `.setter`, 주요 던더 메서드(`__init__`, `__repr__`, `__str__`, `__eq__`, `__ne__`, `__lt__`, `__le__`, `__gt__`, `__ge__`, `__add__`, `__sub__`, `__mul__`, `__truediv__`, `__floordiv__`, `__mod__`, `__pow__`, `__neg__`, `__pos__`, `__abs__`, `__len__`, `__bool__`, `__getitem__`, `__setitem__`, `__delitem__`, `__contains__`, `__iter__`, `__next__`, `__call__`, `__enter__`, `__exit__`, `__getattr__`, `__hash__`)
- 예외 및 컨텍스트 관리자: `BaseException`/`Exception` 계층, `try / except [E [as e]] / else / finally`(`try` 안 `return`/`break` 시 `finally` 선행 실행 및 `finally`의 `return` 덮어쓰기), 튜플 예외 매칭, 빈 `except:`, `raise`, 재발생(`raise`), `assert`, 사용자 정의 예외, `with ... as ...:`
- f-string 및 문자열 포맷팅: 표현식, 중첩 중괄호, `{{`/`}}`, 디버그 문법 `f"{x=}"`, `!r`/`!s`/`!a`, 포맷 명세(`:.2f`, `:05d`, `:,.2f`, `:b`, `:o`, `:x`, `:X`, `:%`, `:e`, `<`/`>`/`^` 정렬, 동적 폭/정밀도 `f"{v:{w}.{p}f}"`), `str.format()`, `%` 포맷팅
- 내장 함수 및 메서드: `print`(`sep`/`end`), `len`, `range`, `int`(진법 변환), `float`, `bool`, `str`, `repr`, `list`, `tuple`, `dict`, `set`, `frozenset`, `abs`, `round`(짝수 반올림, 정밀한 IEEE-754 이진→십진 변환), `divmod`, `pow`(2/3인자), `sum`, `min`/`max`(`key`, `default`), `sorted`(안정 정렬, `key`, `reverse`), `reversed`, `enumerate`(`start`), `zip`(`strict`), `map`, `filter`, `any`, `all`, `chr`, `ord`, `bin`, `oct`, `hex`, `id`, `hash`, `type`, `isinstance`, `issubclass`, `callable`, `getattr`/`setattr`/`hasattr`/`delattr`, `iter`, `next`, `format`, `slice`, `staticmethod`, `classmethod`, `property`, `super`, `dir`, `vars`
- 문자열·리스트·딕셔너리·집합·튜플·`deque` 주요 메서드
- 내장 미니 표준 라이브러리: `math`, `collections`(`deque`, `Counter`, `defaultdict`), `copy`(`copy`, `deepcopy`), `heapq`

### 학습 UI 및 시각화
- 호출 스택(`<전역>` + 활성 프레임), 힙 객체, 변수/슬롯에서 객체로의 SVG 곡선 화살표, `공유 ×N` 배지
- 자료구조 자동 인식 및 수동 전환 토글: 숫자 리스트 → 막대(`막대`/`배열`/`스택`), 2차원 리스트 → 격자(`격자`/`배열`/`스택`, 공유 행 경고 포함), 노드 포인터 연결 → 연결 리스트 / 트리(`연결 리스트`/`트리`/`객체 카드`), 인접 리스트 딕셔너리 → 그래프(`그래프`/`딕셔너리`, `visited`/`q` 자동 색상 강조), `deque` → 큐(`큐`/`배열`)
- 변경 하이라이트(`방금 바뀜` 주황, `새 객체` 초록, `이전 → 지금` 배지) + 변수 클릭 시 마지막 변경 순간으로 즉시 점프("이 값이 언제부터 이랬지?") 및 `이전 변경`/`다음 변경`/`원래 위치` 버튼
- 12개 학습 예제(재귀, 얕은 복사, 버블 정렬, BFS, 클로저, 제너레이터, 기본 인자 리스트, 음수 `//`/`%`, 부동소수점/짝수 반올림, 연결 리스트 뒤집기, 이진 탐색 트리, 예외·`finally`·큰 정수) + 각 예제마다 예측 퀴즈 멈춤 지점
- `?demo=1`(재귀 → 얕은 복사 → 정렬 순차 자동 시연), `?verify=1`(132개 검증 표 + `window.__verify`), URL 해시 코드 공유, 반응형 모바일 탭 UI(`그림`/`코드`/`출력`), 초보자용 한국어 에러 설명

---

## 3. 지원하지 않는 문법 / 제한 사항

- `async` / `await` / 비동기 제너레이터 (파서에서 미지원 안내 `SyntaxError` 발생)
- `match` / `case` 구조적 패턴 매칭
- 복소수 리터럴(`1+2j`), `bytes` / `bytearray`
- `itertools`, `re`, `json`, `random`, `os`, `sys` 등 위에 명시한 4개(`math`, `collections`, `copy`, `heapq`) 외 표준 라이브러리 및 서드파티 패키지
- `input()` 표준 입력 대기
- 메타클래스, `__slots__`, `__new__` 커스터마이징, 디스크립터 프로토콜 일반형(`__get__`/`__set__` 사용자 구현)
- `generator.throw()` 및 복잡한 제너레이터 예외 전달
- `float`의 `10**100000` 같은 극단 지수 거듭제곱(학습 환경 보호를 위해 `OverflowError` 제한)
- 실행 기록 한도: 최대 `150,000` 스텝(초과 시 `truncated = true`), 재귀 한도 `200`, 단일 `eval` 명령어 한도 `maxSteps * 40`

---

## 4. 직접 확인한 방법과 측정값

확인 환경: macOS, Node `v26.15.1`, Python `3.15.3`, Google Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` 헤드리스 CDP).

### (1) 실제 `python3` 대조 검증 (`tests/generate_expected.py` + `tests/run_node_verify.mjs` + `?verify=1`)
- `python3 tests/generate_expected.py`로 **Python 3.15.3** 실제 실행 결과를 `src/verify_cases.js`에 132개 저장했습니다.
- **Node 실행 결과** (`node tests/run_node_verify.mjs`):
  - `132 / 132 passed in 147.5 ms`
- **실제 Chrome `file://.../out/index.html?verify=1` 결과**:
  - `window.__verify`: `{ done: true, total: 132, passed: 132, failed: [], totalMs: 29.2, py: "Python 3.15.3" }` (다른 회차 실행 시 `33.5 ms`, `31.4 ms`)
- **12개 학습 예제 전체 vs 실제 `python3` 대조**:
  - `12 / 12` 바이트 단위 출력 일치

### (2) 10만+ 스텝 성능 측정 (`total = 0; for i in range(50000): total += i; print(total)`)
- **Node 측정** (`steps=150000`, `ops=200007`, `checkpoints=63`, stdout=`1249975000`):
  - 기록 + 체크포인트 생성: `173.5 ms`
  - 임의 위치 탐색 10회(`0`, `99999`, `12345`, `87654`, `50000`, `1`, `75000`, `25000`, `149999`, `0`): 평균 `0.112 ms`, 최대 `0.252 ms`
- **실제 Chrome `file://` 측정**:
  - 실행 버튼 클릭 → 트레이스 완료(`150000 스텝`): `32.6 ms` (외부 호출 포함 `runMs: 35.5 ms`)
  - 슬라이더 `input` 이벤트 8회 디스패치 평균 시간(`rAF` 병합): `0.012 ms`, 최종 표시 `90000 / 150000`

### (3) 화면·동작·네트워크 검증 (Chrome CDP 스크린샷 직접 열람)
- **콘솔 에러**: `0`건
- **외부 네트워크 요청(`http://` / `https://`)**: `0`건
- **무흔들림(zero-jitter) 좌표 확인** (버블 정렬 `sorting` 예제의 10%, 30%, 50%, 70%, 90% 스텝에서 `.heap-card.view-bars`의 `getBoundingClientRect()` 비교):
  - `maxDx = 0px, maxDy = 0px` (`x=867, y=135, w=183, h=173` 고정)
- **시각화 및 기능 확인** (데스크톱 `1440×900` 및 모바일 `390×844` 스크린샷 열람):
  - `verify.png`: `132 / 132 (100.0%)` 검증 표 정상 렌더
  - `01_shallow_copy_quiz.png` / `01b_quiz_answered.png` / `01c_shallow_copy_end.png`: 퀴즈 오버레이 자동 멈춤(`true`), 정답 선택 및 해설, `list #128`/`#129`에 `공유 ×2` 배지, `list #130`/`#132` 격자, 화살표 연결 확인
  - 변수 클릭 blame 점프(`a`): `"a는 Step 1 (2줄)에서 처음 만들어졌어요 · 원래 위치 (Step 7)"` 배너 표시 확인
  - `02_sorting_bars.png`: 임시 `range`/`tuple` 노이즈 제거 후 깔끔한 막대 그래프 및 `j: 1 → 0` 하이라이트 확인
  - `03_bfs_graph.png`: `graph` 원형 그래프(`visited` 초록 / `q` 주황 강조), `set #135`, `deque #137` 큐 튜브, `order` 리스트, `deque (내장)` 표시 확인
  - `04_closure_cells.png`: `closure cell c1 (i = 2)`로 향하는 세 람다의 보라색 점선 화살표와 `fixed` 람다의 기본값(`0`, `1`, `2`) 대조 확인
  - `05_linked_list.png`: 연결 리스트 자동 인식, `curr, nxt`/`prev`/`head` 포인터 라벨, 역방향 연결 및 스텝 화살표 확인
  - `06_binary_tree.png`: BST 트리 자동 인식(`root` 라벨) 및 중위 순회 결과 막대 그래프 확인
  - `07_error_ko.png`: `IndexError` 발생 시 한국어 초보자 해설 카드 및 에러 줄 `!` 마커 표시 확인
  - `08_demo_mode.png`: `?demo=1` 진입 시 `자동 시연 · 1/3 재귀 함수` 배너 및 호출 스택 진행 확인
  - `09_mobile_diagram.png`: `390×844`에서 탭 UI(`그림`/`코드`/`출력`), 세로 단일 열 배치로 막대 5개 잘림 없이 표시 확인
- **URL 공유 인코딩**: Node에서 한글 포함 문자열의 `encodeCodeSync` → `decodeCodeSync` 왕복 일치(`true`) 확인

---

## 5. 덜 됐거나 못 만든 부분 / 미확인 항목

- Safari 및 Firefox에서의 `file://` 직접 더블클릭 동작은 이 환경에서 직접 확인하지 못했습니다(헤드리스 Google Chrome에서만 확인).
- `?demo=1` 모드는 진입과 `1/3 재귀 함수` 자동 진행 화면까지 확인했으며, 3개 예제(`재귀 → 얕은 복사 → 정렬`) 전체 완주 루프까지는 긴 대기 시간 때문에 끝까지 관찰하지 않았습니다.
- URL 공유 버튼의 실제 클립보드 복사와 긴 코드의 `CompressionStream('deflate-raw')` 압축 해시 경로는 브라우저 UI로 직접 왕복 클릭 검증하지 못했습니다(UTF-8 Base64URL 동기 왕복만 Node에서 확인).
- 힙 화면에서 클로저 예제처럼 카드 수가 많을 때 일부 곡선 화살표(`z-index: 7`)가 이웃 카드 헤더 글자 위를 지나갈 수 있습니다.
- 2차원 리스트 격자에서 행 객체(`#128`, `#129`)로 가는 개별 행 단위 SVG 화살표까지는 그리지 않고, 행 헤더에 `#id`와 공유 경고/배지로 표시합니다.
- `100,000` 스텝 실행 중 거대한 리스트(예: 원소 100,000개 추가)가 생기는 경우 체크포인트는 메모리 보호를 위해 간격을 늘리거나 생략하며, 리스트 렌더링은 앞 16개 + 변경 구간 + 뒤 6개만 요약 표시합니다.
- `file://`에서 Chrome `rAF` 병합 후 실제 마우스 드래그 체감 60fps 프레임 드롭 여부까지는 별도 프레임 타임라인 프로파일링하지 않았습니다(Node 임의 탐색 최대 `0.252 ms`, Chrome `input` 디스패치 평균 `0.012 ms`까지만 실측).
