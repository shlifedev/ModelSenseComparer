# Lumen — 게임 로직용 정적 타입 언어 & 직접 구현 WebAssembly 컴파일러

외부 코드 생성 라이브러리(LLVM, Binaryen, wabt 등)나 `npm` 의존성 없이 Node.js(확인 환경: `v26.15.1`)만으로 동작하는 **Lumen(`.lum`) → WebAssembly 바이너리** 직접 컴파일러예요. 모든 WASM 섹션(Type, Import, Function, Table, Memory, Global, Export, Element, Code, Data, Custom `name`), LEB128 인코딩, IEEE-754 `f64` 인코딩, 선형 메모리 GC 런타임, WAT 텍스트 출력을 직접 작성했어요.

---

## 1. 언어 소개 (Lumen)

게임 프로그래머가 별도 라이프타임/소유권 표기 없이 바로 읽고 쓸 수 있도록 Rust/TypeScript/Kotlin 스타일의 간결한 문법을 택했어요. 세미콜론(`;`)은 줄바꿈에서 생략할 수 있고, 블록의 마지막 식이 자동으로 반환값이 돼요.

### 빠른 예제 (`examples/hello_game.lum`)

```lum
struct Vec2 {
  x: float,
  y: float,
}

enum EnemyKind {
  Scout,
  Tank(int),
  Boss(int, int),
}

struct Enemy {
  name: str,
  kind: EnemyKind,
  pos: Vec2,
}

fn score_kind(kind: EnemyKind) -> int {
  match kind {
    EnemyKind::Scout => 100,
    Tank(hp) => 200 + hp * 10,
    Boss(hp, phase) => 1000 + hp * phase * 25,
  }
}

fn map<A, B>(items: [A], f: fn(A) -> B) -> [B] {
  let out: [B] = []
  for item in items {
    out.push(f(item))
  }
  out
}

fn sum_ints(xs: [int]) -> int {
  let mut total = 0
  for x in xs {
    total += x
  }
  total
}

fn main() {
  let wave_bonus = 50
  let wave = [
    Enemy { name: "Wing-1", kind: EnemyKind::Scout, pos: Vec2 { x: 10.0, y: 20.0 } },
    Enemy { name: "Ironclad", kind: EnemyKind::Tank(8), pos: Vec2 { x: 40.0, y: 50.0 } },
    Enemy { name: "Dreadnought", kind: EnemyKind::Boss(12, 2), pos: Vec2 { x: 80.0, y: 10.0 } },
  ]

  let scores = map(wave, fn(e) => score_kind(e.kind) + wave_bonus)
  for i in 0..wave.len() {
    let e = wave[i]
    print(e.name + " -> " + int_to_str(scores[i]) + " pts")
  }
  print("Total wave score: " + int_to_str(sum_ints(scores)))
}
```

### 주요 언어 기능

- **기본 타입**: `int`(i32), `float`(f64), `bool`, `str`(UTF-8), `()`(유닛). `int`/`float` 간 암묵적 변환을 금지하고 `as float` / `as int` 명시 캐스트를 요구해요.
- **지역 변수 타입 추론 & 양방향 추론**: `let x = 1`, `let mut v = ...`, 빈 배열 `let xs: [int] = []`, 제네릭 고차 함수의 클로저 매개변수(`map(wave, fn(e) => ...)`) 추론.
- **가변성 규칙**: `let`은 변수 바인딩 재할당을 막고 `let mut`만 재할당을 허용해요. 구조체 필드와 배열 원소는 힙 참조 위에서 직접 변경할 수 있어요.
- **제네릭**: 함수(`fn map<A, B>`), 구조체(`struct Pair<A, B>`), 열거형(`enum Option<T>`). 호출/리터럴 인자로부터 타입 인자를 추론하고 필요하면 `id::<int>(99)` / `id<str>("hi")` 형태도 지원해요.
- **클로저 & 일급 함수**: `fn(x) => x + 1`, `fn(x: int) -> int { ... }`. 불변 캡처는 환경 구조체에 값 복사, **가변 캡처는 힙 셀(`Cell<T>`)로 박싱**해 여러 클로저·중첩 클로저·반복문 캡처(`for` 매 반복마다 새 셀)를 정확히 공유/격리해요. 구조체 함수 필드 호출(`p.get()`)과 일반 함수 값 전달(트램펄린 자동 생성)도 지원해요.
- **합 타입(`enum`) & 패턴 매칭(`match`)**: 유닛/튜플 페이로드, 중첩 패턴, 리터럴(`int`/`bool`/`str`), or-패턴(`A | B`). Maranget 행렬 알고리즘으로 **누락된 패턴(구체적인 예시 witness 포함)**과 **도달 불가능한 분기(W001 경고)**를 컴파일 타임에 잡아요.
- **문자열(`str`)**: 리터럴(이스케이프 `\n`, `\t`, `\r`, `\\`, `\"`, `\0`, `\xNN`), `+` 연결, 내용 비교 `==`/`!=`/`<`/`<=`/`>`/`>=`, `.len()`(UTF-8 바이트 길이), `.slice()`, `.contains()`, `.starts_with()`, `.byte_at()`, `int_to_str`/`float_to_str`/`bool_to_str`/`str_from_byte`.
- **늘어나는 배열(`[T]`)**: `[1, 2, 3]`, 인덱싱/대입(런타임 범위 검사 트랩), `.len()`, `.push()`, `.pop()`(빈 배열 트랩), `.swap_remove()`, `.clear()`, `.reserve()`, `for x in arr`. 동적 리사이징과 pop/clear 시 참조 슬롯 제로화를 수행해요.
- **호스트 연동**: `import fn name(...)`으로 `"env"` 모듈 함수를 가져오고, `export fn name(...)`으로 WASM 함수를 내보내요.

---

## 2. 컴파일러 구조

```
소스(.lum)
  → src/lexer.js        토큰화 + 스팬(줄/칸) + 에러 복구
  → src/parser.js       재귀 하강 + Pratt 파싱 + 에러 복구 + src/ast.js AST 출력
  → src/checker.js      선언 수집 → 양방향 타입 검사 → 클로저 캡처 분석 → Maranget 매치 완전성 검사 → 모노모르피제이션
  → src/lower.js        3-주소 구조화 IR 생성 (객체 레이아웃·디스크립터·셀·트램펄린·단락 평가)
  → src/optimizer.js    constFold / inline / dce / licm (각각 독립 on/off 가능, 최대 5라운드 고정점)
  → src/codegen.js      선형 메모리 레이아웃 + 정밀 Mark-and-Sweep GC + 런타임 + Shadow Stack 코드 생성
  → src/wasm-encoder.js WASM 바이너리 직접 인코딩 + Name 섹션 + 소스 줄이 연결된 WAT 생성
```

### 에러 진단 및 복구

- `src/diagnostics.js`에서 `파일:줄:칸`, 원문 줄, `^` 위치 표시, `= hint:` 수정 방법을 함께 출력해요.
- 렉서는 잘못된 문자·닫히지 않은 문자열을 기록하고 계속 진행해요.
- 파서는 선언/문장 경계에서 동기화해 여러 문법 오류를 수집해요.
- 타입 체커는 오류 식에 `T_ERROR` 포이즌 타입을 반환해 연쇄 오탐을 억제하면서 나머지 선언·함수의 독립적인 오류를 모두 찾아요(`tests/fail/028_multi_error_recovery.lum`에서 `T061`, `T024`, `T010`, `T019` 4개 오류 동시 검출 확인).

### 최적화 패스 (각각 개별 및 전체 on/off 가능)

- `constFold`: `int`/`float` 상수 접기(`int` 0 나누기 및 `INT_MIN / -1` 트랩 보존), 상수 문자열 연결/길이, 상수 `if` 분기 제거, 정수 항등식(`x + 0`, `x * 1`, `x * 0`, 비트 항등식 등 — IEEE-754 `NaN`/`-0` 때문에 실수 항등식은 제외), 지역 상수/복사 전파.
- `inline`: 크기 42 이하 비재귀 직접 호출 인라이닝(함수당 최대 12회). 인라이닝된 블록 종료 시 참조 지역변수를 `0`으로 초기화해 직전 호출의 객체가 호출자 프레임에 남아 메모리 누수(false retention)가 생기는 문제를 방지했어요.
- `dce`: `return`/`br_block` 이후 도달 불가능 코드 제거, 불필요한 빈 블록/말단 점프 제거, 미사용 `block` 언래핑, 순수 미사용 정의 반복 제거, 호출 불가능한 함수 제거.
- `licm`: 반복문 외부에 정의·참조되지 않는 내부 임시/지역변수 중 순수·비트랩(div/rem/역참조 제외) 연산을 반복문 프리헤더로 이동.

### CLI (`bin/lum.js`)

```bash
node bin/lum.js run examples/hello_game.lum --stats
node bin/lum.js run examples/hello_game.lum --gc-stress
node bin/lum.js compile examples/hello_game.lum -o hello.wasm --no-opt
node bin/lum.js check tests/fail/028_multi_error_recovery.lum
node bin/lum.js ast|ir|wat examples/hello_game.lum
# 개별 패스 제어: --opt-passes=constFold,inline,dce,licm
```

### 놀이터 (`playground/index.html`)

- `tools/build-playground.js`가 `src/*.js` 전체와 프리셋 6개(게임 `examples/star_drift.lum` 포함)를 단일 HTML 파일(**377.6 KiB**)에 인라인 번들링해요.
- 외부 URL과 ES module(`type="module"`)을 쓰지 않아 서버 없이 더블클릭(`file://`)으로 열 수 있어요.
- **소스 / AST / IR / WAT / 실행 결과**를 나란히 보여주고, 어느 패널에서든 한 줄을 누르면 `sourceLine` 매핑으로 나머지 패널의 대응 줄이 함께 강조·스크롤돼요.
- 오른쪽 하단 캔버스에서 Lumen으로 작성된 **Star Drift**(이동/조준/발사/대시, 적 3종 `enum EnemyKind` AI, 제네릭 `count_if`+클로저, 동적 배열, HUD 문자열)가 컴파일된 WASM으로 실행돼요. 에디터에서 코드를 고쳐 `Reload from Editor`로 다시 올릴 수 있어요.

---

## 3. 메모리 관리 방식 (선형 메모리 위 정밀 Tracing GC)

WASM GC 확장을 쓰지 않고 선형 메모리 위에 **정밀 그림자 스택 기반 Mark-and-Sweep GC**를 직접 구현했어요.

### 메모리 배치

| 영역 | 설명 |
|---|---|
| `0..16` | Null 가드 (`0`은 항상 null) |
| 정적 데이터 | 문자열 리터럴(영구 `MARK` 플래그, `ptr < heapStart`로 마크 생략) 및 트랩 메시지 |
| 디스크립터 테이블 | `struct`, `enum` 변형, 클로저 `env`, `arr_header`, `arr_buf_ref`, `cell_ref`별 정확한 포인터 오프셋 목록 |
| 전역 루트 영역 | 전역 참조 변수를 위한 고정 슬롯 (`numGlobalRefs * 4` B) |
| 마크 워크리스트 | 64 KiB (16,384 엔트리) 반복형 마크 스택 — 넘칠 경우 `FLAG_GRAY` 비트 기반 힙 재스캔으로 폴백해 깊은 그래프에서도 WASM 호출 스택이 터지지 않아요 |
| 그림자 스택(Shadow Stack) | 64 KiB (16,384 루트 슬롯). 참조 지역/매개변수/임시값을 가진 함수 프롤로그에서 슬롯을 0으로 초기화하고, 저장 시 미러링, 반환 시 복원해요 |
| 힙 아레나 | `heapStart`부터 시작하는 연속 블록 아레나. 부족 시 `memory.grow`로 확장 |

### 객체 헤더 (16 B, 8 B 정렬)

`[block_size: i32 @0][desc_id: i32 @4][flags: i32 @8][magic: i32 @12]`
- `flags`: `0`=WHITE, `1`=BLACK(MARK), `2`=FREE, `4`=GRAY
- `magic`: 살아있음 `0x4C554D31`, 해제됨 `0xDEADFEED`
- 페이로드는 할당 시 `memory.fill`로 0 초기화돼 중간 할당으로 GC가 돌아도 미초기화 포인터가 없어요.

### 순환 참조 & 스트레스 모드

- **순환 참조 회수**: Tracing Mark-and-Sweep이므로 도달 불가능한 2-노드 순환, 자기 순환, 배열 기반 상호 순환을 자동으로 모두 회수해요(`tests/pass/093_gc_cycle_2.lum`, `094_gc_cycle_self.lum`, `095_gc_cycle_arr.lum`에서 누수 `0` 확인).
- **스윕 & 병합**: 연속 힙 스캔으로 인접 빈 블록을 병합하고, 힙 끝에 닿는 빈 구간은 `heap_bump`를 직접 줄여요. 빈 블록 분할 없이 통째로 재사용할 때는 원래 블록 크기를 보존해요.
- **GC 스트레스 모드(`--gc-stress` / `gcStress: true`)**: **모든 할당 직전에 전체 GC를 강제로 실행**하고, 회수된 객체 페이로드를 `0xDD`로 덮어써요(포이즈닝). 누락된 루트가 하나라도 있으면 즉시 오염/트랩으로 드러나게 했어요.

---

## 4. 실제로 돌린 테스트 결과 및 벤치마크

### `./out/test.sh` 전체 실행 결과

- `[1/5]` 놀이터 빌드: `out/playground/index.html` (**377.6 KiB**) 생성 완료
- `[2/5]` 컴파일러 테스트 스위트 (`302 ms`):
  - 통과 테스트(`tests/pass/*.lum`): **opt=100/100, no-opt=100/100, gc-stress=100/100** (전부 `WebAssembly.validate()` 통과)
  - 실패 테스트(`tests/fail/*.lum`): **28/28** (오류 코드, `파일:줄:칸`, `^` 표시, `hint:` 및 다중 오류 복구 포함)
  - 심층 GC 테스트: **20,000노드 연결 리스트**(`Node`+`Opt::Some` 40,000+ 객체로 16,384 엔트리 마크 스택 오버플로 유발) 생존 확인 후 해제 시 `live=0`, 배열 범위 초과/빈 `pop()` 트랩, 4개 최적화 패스 단독 on/off 정합성 통과
- `[3/5]` 최적화 동치 퍼징 (`tests/fuzz.js 5000`, `12.24s`):
  - 시드 기반 무작위 유효 프로그램 **5,000/5,000**개에서 `opt=false`와 `opt=true` 실행 결과 동일
  - 누적 변환 수: `constFold=34227, inline=20559, dce=232206, licm=13006`
- `[4/5]` 벤치마크 (`tests/bench.js`, 워밍업 후 5회 중앙값):

| 벤치마크 | `opt=off` | `opt=on` | 속도 향상 | IR 명령 수 | WASM 바이트 | 적용 변환 |
|---|---:|---:|---:|---:|---:|---|
| Particle Physics Step | 1.71 ms | 0.98 ms | **1.75x** | 69 → 56 | 4358 → 4234 | fold:0, inl:4, dce:31, licm:16 |
| Raymarch Distance Loop | 2.02 ms | 1.98 ms | **1.02x** | 77 → 147 | 4422 → 4715 | fold:5, inl:7, dce:165, licm:24 |
| 2D Tile Grid Relaxation | 1.76 ms | 1.58 ms | **1.12x** | 93 → 74 | 4614 → 4475 | fold:0, inl:2, dce:28, licm:8 |
| Combat AI Scoring Loop | 1.44 ms | 1.00 ms | **1.44x** | 66 → 50 | 4350 → 4192 | fold:0, inl:3, dce:40, licm:18 |

- `[5/5]` 놀이터 스모크 테스트 (`tests/test-playground.js`):
  - 외부 URL 없음, ES module 없음, 인라인 `<script>` 3개 구문 검사 통과
  - Node `vm` 샌드박스에서 번들 `window.Lumen`으로 프리셋 6개 컴파일(에러 데모 4개 이상 오류 검출 포함) 및 `lineMap`(AST/IR/WAT) 매핑 확인
  - 번들된 `star_drift.lum` 600프레임 실행: `57503` draw calls, `score=1890`, `live=958`, `cols=12`
- 별도 실행 확인(`examples/star_drift.lum`, Node에서 mock 그래픽 임포트 600프레임):
  - `opt=false`: `7.45 ms` (`0.0124 ms/frame`), `32020 B`, `score=1205`, `allocs=9542`, `freed=8902`, `cols=2`
  - `opt=true`: `4.51 ms` (`0.0075 ms/frame`, **1.65x**), `47538 B`, `score=1205`, `allocs=9542`, `freed=8902`, `cols=2`
  - `opt=true, gcStress=true` (120프레임): `2.59 ms`, `1871`회 할당 / `1871`회 GC / `1690`회 회수, `live=181`

*(참고: 위 `star_drift` 600프레임 수치는 최적화 패스 중 `passDce`의 미사용 블록 정리 추가 직전 측정치이며, 이후 `./out/test.sh`의 `[5/5]`에서 동일하게 600프레임 통과를 확인했어요.)*

---

## 5. 덜 됐거나 못 만든 부분 · 확인하지 못한 부분

- **실제 브라우저 UI 검증 미수행**: `playground/index.html`은 정적 검사(외부 URL/ES module 부재, 스크립트 구문)와 Node `vm` 샌드박스 실행 + mock 2D 캔버스 600프레임으로 검증했어요. 실제 Chrome/Safari에서 더블클릭해 열었을 때의 DOM 렌더링, 스크롤/강조 UX, 키보드/마우스 조작감, 실제 60fps 주사율 유지 여부는 직접 눈으로 확인하지 못했어요.
- **인라이닝 코드 크기 증가**: `Raymarch Distance Loop`는 다단계 인라이닝(`sd_box`가 `scene_sdf` 안팎으로 중복 전개)으로 IR이 `77 → 147`, WASM이 `4422 → 4715 B`로 커졌고 속도 향상도 `1.02x`에 그쳤어요. `Star Drift`도 인라이닝으로 WASM이 `32020 → 47538 B`로 커졌어요(대신 속도는 향상). 호출자/인라인 깊이 예산 제어가 있으면 더 나아질 거예요.
- **언어/런타임 제약**:
  - `float`용 `%`(나머지) 연산자와 구조체 페이로드 열거형 변형(`Boss { hp: int }`), 제네릭 타입 제약(트레이트/인터페이스)은 미구현이에요.
  - 지역 클로저의 직접 자기 재귀 편의 문법(예: `let mut f = fn() => 0; f = fn() => f()` 같은 식의 초기값 없는 선언)은 미지원이에요.
  - `int_to_str` 등은 WASM 내부 구현이지만 `sin`/`cos`/`atan2`/`pow`와 `float_to_str_len`은 호스트 `env` 임포트에 의존해요.
  - `str.byte_at()` / `str.slice()`는 유니코드 코드포인트 단위가 아니라 UTF-8 바이트 단위예요.
  - 그림자 스택(64 KiB, 16,384 루트 슬롯)은 고정 크기이며 런타임 오버플로 시 자동 확장·검사를 하지 않아요.
  - `closure` 간접 호출의 디버추얼라이제이션이나 힙 구조체 스칼라 치환(SROA)은 없어요.
  - `playground/index.html`의 AST/IR/WAT 패널은 UI 성능을 위해 최대 각각 `5000`/`6000`/`8000`줄까지만 표시해요.
