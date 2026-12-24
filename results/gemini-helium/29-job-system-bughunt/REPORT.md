# 잡 시스템 버그 사냥 보고서

- 원본: [`original/job_system.hpp`](./original/job_system.hpp)
- 수정본: [`job_system.hpp`](./job_system.hpp)
- 테스트 실행기: [`test.sh`](./test.sh) (`./test.sh` 한 번으로 전체 검증, 실측 약 63초)
- 검증 환경: macOS Darwin 27.2.0, Apple M5 Pro (`arm64`, 18코어), Apple clang 21.0.0 (`-std=c++20`)

---

## 요약: 발견한 버그 15건 (제보 6건 + 미제보 9건)

| # | 제보 연결 | 위치 (`original/job_system.hpp`) | 요약 | 검증 방법 / 상태 |
|---|---|---|---|---|
| 1 | 제보 1 | `execute()` 174행, `wait()` 124행 | `Counter::pending`에 release/acquire 누락 (ARM에서 `wait` 직후 이전 프레임 값 관측) | `test_01_wait_visibility` (TSan: 원본 실패, 수정본 통과) |
| 2 | 제보 2 | `StealDeque::pop()` 49행 | `acq_rel` 펜스 사용으로 x86에서 Store-Load 배리어 소실 (중복 실행·멈춤) | `test_02_deque_pop_fence.sh` (`x86_64`/`arm64` 어셈블리 검증; **이 ARM64 맥에서는 런타임 재현 불가**) |
| 3 | 미제보 | `StealDeque::push()` 43행, `pop()` 48행 | `bottom_` 저장이 `relaxed`라 `steal()`의 `acquire`와 synchronizes-with 불성립 (release sequence 단절 포함) | `test_03_deque_race_and_order` (TSan: 원본 실패, 수정본 통과) |
| 4 | 미제보 | `StealDeque::steal()` 69~71행 | `top_` CAS 성공 **이후에** `slots_`를 읽어 덮어쓰기 데이터 레이스/잘못된 잡 탈취 | `test_03_deque_race_and_order` (TSan: 원본 실패, 수정본 통과) |
| 5 | 미제보 | `StealDeque::slots_` 37행 | 비원자 `Job*[]`라 추측성 `steal()` 읽기와 주인 `push()` 쓰기가 겹치면 C++20 UB | `test_03_deque_race_and_order` (TSan: 원본 실패, 수정본 통과) |
| 6 | 제보 3 | `StealDeque::push()` 40~44행 | 고정 크기 4096 초과 시 검사 없이 링 버퍼 덮어쓰기 (잡 유실·중복 실행) | `test_04_overflow_20k` (`-O2`: 원본 `missing=4096 dup=4096`, 수정본 통과) |
| 7 | 제보 3 | `JobSystem::make()` 77, 145행 | 고정 4096 `Pool` 링 버퍼가 큐/실행 중/`Counter::next` 대기 중인 `Job`을 덮어씀 | `test_04b_pool_overwrite` (`-O2`: 원본 TIMEOUT, 수정본 통과) |
| 8 | 제보 4 | `t_index`/`t_next` 87~88, 145, 158, 164행 | 외부 스레드가 모두 `t_index = 0`을 공유해 `queues_[0]`/`pools_[0]` 충돌 + 다중 `JobSystem` 간 `static thread_local` 오염 | `test_05_external_threads` (TSan: 원본 실패, 수정본 통과) |
| 9 | 제보 5 | `~JobSystem()` 100~104행, `worker()` 181~188행 | `sleep_mutex_` 미획득 상태에서 `running_=false` + `notify_all()` 호출, 대기 조건에 `running_` 누락 → 종료 데드락 | `test_06_shutdown_hang` (`-O2`: 원본 TIMEOUT, 수정본 통과) |
| 10 | 제보 6 | `submit()` 157~161행, `find()` 163~169행, `worker()` 186~187행 | `sleep_mutex_` 밖 notify로 lost wakeup + `push` 후 `queued_++` 역전(음수화) + CAS 실패 시 재확인 없이 슬립 | `test_07_lost_wakeup` (`-O2`: 원본 lost wakeup 검출, 수정본 통과) |
| 11 | 미제보 | `then()` 116~119행, `execute()` 174~175행 | `pending==0` 확인과 `after.next.store()` 사이의 TOCTOU 레이스로 후속 잡 영구 유실 | `test_08b_then_toctou` (`-O2`: 원본 TIMEOUT, 수정본 통과) |
| 12 | 미제보 | `then()` 119행 | `after.next.store(job)`가 기존 후속 잡을 덮어씀 ("여러 번 걸어도 돼요" 위반) | `test_08_then_bugs` (`-O2`: 원본 TIMEOUT, 수정본 통과) |
| 13 | 미제보 | `execute()` 174~175행, `wait()` 123~128행 | `pending`이 0이 된 **뒤에** `c->next.exchange()`를 접근 → `wait(c)` 반환 직후 `c` 파괴 시 UAF | `test_09_counter_uaf` (ASan: 원본 `heap-use-after-free` 5/5 재현, 수정본 통과) |
| 14 | 미제보 | `JobSystem` 생성자 91행 | `std::thread::hardware_concurrency()`가 0을 반환하면 `0u - 1` 언더플로 (`UINT_MAX`) | 정적 분석 + 기본 생성자/`JobSystem(0)` 테스트 (**macOS에서 `hardware_concurrency()==0` 모의는 미실행**) |
| 15 | 미제보 | `parallel_for()` 131~138행 | `grain == 0` 무한 루프, `begin + grain` 오버플로 | `test_10_edge_cases` (`-O2`: 원본 TIMEOUT, 수정본 통과) |

---

## 버그별 상세 분석

### 버그 1 (제보 1): `Counter::pending` release/acquire 동기화 누락

- **위치**: `original/job_system.hpp` 124행 (`wait`), 174행 (`execute`)
- **문제가 되는 실행 순서**:
  1. 작업자 1: `job->invoke(*job)` 실행 (프레임 `N`의 비원자 결과 버퍼에 쓰기)
  2. 작업자 1: `c->pending.fetch_sub(1, relaxed)` → `0`으로 감소 (release 없음)
  3. 메인 스레드: `wait(c)`에서 `c.pending.load(relaxed)` → `0` 관측 (acquire 없음)
  4. 메인 스레드: 결과 버퍼 읽기 → C++20상 happens-before 미성립(데이터 레이스), ARM64에서 이전 프레임 값이 남거나 찢어진 값 관측 가능
- **전 / 후**:
  ```cpp
  // 전
  // execute()
  if (c->pending.fetch_sub(1, std::memory_order_relaxed) == 1) ...
  // wait()
  while (c.pending.load(std::memory_order_relaxed) != 0) ...

  // 후
  // execute(): pending > 1 빠른 경로
  while (cur > 1) {
      if (c->pending.compare_exchange_weak(
              cur, cur - 1, std::memory_order_acq_rel, std::memory_order_relaxed))
          return;
  }
  // execute(): 마지막(1 -> 0) 구간 (counter_mutex 내부)
  if (c->pending.fetch_sub(1, std::memory_order_acq_rel) == 1) ...
  // wait()
  while (c.pending.load(std::memory_order_acquire) != 0) ...
  ```
- **메모리 오더 근거**:
  - `pending`을 0으로 떨어뜨리는 모든 RMW가 `acq_rel`(성공 시)을 쓰므로, C++20 `[intro.races]/6`의 release sequence 규칙에 따라 마지막 `fetch_sub(1, acq_rel)`은 앞선 모든 작업자의 쓰기를 이어받습니다.
  - `wait()`의 `acquire` 로드가 `0`을 읽으면 마지막 `fetch_sub`와 synchronizes-with가 성립해, **모든** 선행 잡의 쓰기가 `wait()` 반환 이후 읽기에 happens-before 됩니다.
  - `CAS` 실패 경로는 값을 소비하지 않으므로 `relaxed`로 충분합니다. `seq_cst`까지는 불필요합니다.
- **검증**: `test_01_wait_visibility`를 TSan으로 실행했을 때 원본에서 `test_01_wait_visibility.cpp:45 in main` (`wait()` 직후 읽기) 및 `execute()`의 데이터 레이스가 보고되었고, 수정본은 `-O2`, TSan, ASan/UBSan 모두 통과했습니다.

---

### 버그 2 (제보 2): `StealDeque::pop()`의 `acq_rel` 펜스 → x86에서 Store-Load 배리어 소실

- **위치**: `original/job_system.hpp` 49행 (`StealDeque::pop`)
- **문제가 되는 실행 순서** (초기 `top_ = 0, bottom_ = 2`, 슬롯 `0 = J0, 1 = J1`):
  1. 주인(`pop`): `b = 1`, `bottom_.store(1, relaxed)` (x86 store buffer에 머무름)
  2. 주인(`pop`): `atomic_thread_fence(acq_rel)` — **x86에서 아무 명령도 생성되지 않음**
  3. 주인(`pop`): 스토어 버퍼가 비워지기 전에 `top_.load(relaxed)` → `0` 읽음 (`t < b`이므로 CAS 없이 `J1` 반환 예정)
  4. 도둑 1(`steal`): `top_ = 0`, `seq_cst` 펜스, `bottom_ = 2` → `CAS(0 → 1)` 성공, `J0` 가져감
  5. 도둑 2(`steal`): `top_ = 1`, `seq_cst` 펜스, `bottom_ = 2` (주인의 `bottom_ = 1`이 아직 store buffer 안!) → `CAS(1 → 2)` 성공, **`J1` 가져감**
  6. 주인과 도둑 2가 **같은 잡 `J1`을 두 번 실행** → `f->~Fn()` 이중 호출(UB), `pending`이 2번 감소해 음수가 되면 `wait()` 영구 정지.
- **전 / 후**:
  ```cpp
  // 전
  bottom_.store(b, std::memory_order_relaxed);
  std::atomic_thread_fence(std::memory_order_acq_rel);
  int64_t t = top_.load(std::memory_order_relaxed);

  // 후
  bottom_.store(b, std::memory_order_release);
  std::atomic_thread_fence(std::memory_order_seq_cst);
  int64_t t = top_.load(std::memory_order_relaxed);
  ```
- **메모리 오더 근거**:
  - `acq_rel` 펜스는 Store-Store/Load-Load/Load-Store만 막고 Store-Load 재정렬은 막지 못하며, C++20의 `seq_cst` 단일 전순서 `S`에도 참여하지 않습니다.
  - `pop()`의 `F1 = fence(seq_cst)`, `steal()`의 `F2 = fence(seq_cst)`, `top_`의 `CAS(seq_cst)` 조합으로 위 2원소 인터리빙에서 `F1 <S CAS1 <S F2 <S F1` 모순이 발생해 이중 실행이 C++20 표준상 불가능해집니다(Lê et al., PPoPP 2013).
  - `seq_cst`는 필요 최소한입니다(단, `bottom_`의 `release`는 버그 3 참조).
- **왜 이 맥(ARM64)에서 재현되지 않는지 & 대신 어떻게 확인했는지**:
  - Apple clang으로 교차 컴파일해 확인한 결과(`test_02_deque_pop_fence.sh`):
    - **원본 `arm64`**: `str x10, [x0, #8]` → **`dmb ish`** → `ldr x11, [x0]` (`acq_rel` 펜스가 ARM64에서는 우연히 전체 배리어인 `dmb ish`로 내려가 Store-Load 재정렬을 막음)
    - **원본 `x86_64`**: `movq %rcx, 8(%rdi)` → **(배리어 없음)** → `movq (%rdi), %rsi`
    - **수정본 `x86_64`**: `movq %rcx, 64(%rdi)` → **`lock orl $0, -64(%rsp)`** → `movq (%rdi), %rsi`
    - **수정본 `arm64`**: `stlr x10, [x11]` → `dmb ish` → `ldr x11, [x0]`
  - 이 컴퓨터는 ARM64라 x86 Store-Load 재정렬 자체는 런타임 재현할 수 없었고, `x86_64`/`arm64` 어셈블리 검사와 C++20 메모리 모델 증명으로 확인했습니다. **실제 x86/Windows 하드웨어 실행 검증은 하지 않았습니다.**

---

### 버그 3: `StealDeque::push()`/`pop()`의 `bottom_`에 `release` 누락

- **위치**: `original/job_system.hpp` 43행 (`push`), 48행 (`pop`)
- **문제가 되는 실행 순서**:
  - **(a) `push()`**: 주인이 `slots_[0] = J0` 기록 후 `bottom_.store(1, relaxed)`. 도둑이 `bottom_.load(acquire)`로 `1`을 읽어도 happens-before가 성립하지 않아 미초기화 `slots_[0]` 또는 `J0` 내부 필드를 읽음(데이터 레이스).
  - **(b) `pop()` (release sequence 단절)**: 주인이 `push(J0)` (`bottom=1, release`), `push(J1)` (`bottom=2, release`) 후 `pop()`에서 `bottom_.store(1, relaxed)`로 내리면, 이 저장은 RMW가 아닌 `relaxed` 저장이므로 앞선 `release`의 release sequence를 끊습니다. 이후 도둑이 `bottom_.load(acquire)`로 `1`을 읽어도 `push(J0)`와 synchronizes-with가 성립하지 않습니다.
- **전 / 후**:
  ```cpp
  // 전
  // push(): bottom_.store(b + 1, std::memory_order_relaxed);
  // pop():  bottom_.store(b, std::memory_order_relaxed);

  // 후
  // push(): bottom_.store(b + 1, std::memory_order_release);
  // pop():  bottom_.store(b, std::memory_order_release);
  ```
- **메모리 오더 근거**: `steal()`이 `bottom_.load(acquire)`를 하므로 `push()`와 `pop()`의 `bottom_` 저장이 `release`면 C++20상 앞선 `slots_`/잡 본문 기록과 synchronizes-with가 성립합니다. `seq_cst`까지 올릴 필요는 없습니다(`pop()`의 Store-Load는 뒤이은 `fence(seq_cst)`가 담당).
- **검증**: `test_03_deque_race_and_order` (TSan: 원본 실패, 수정본 통과).

---

### 버그 4 & 버그 5: `StealDeque::steal()`의 CAS 이후 슬롯 읽기 및 비원자 `slots_`

- **위치**: `original/job_system.hpp` 37행 (`slots_`), 69~71행 (`steal`)
- **문제가 되는 실행 순서**:
  - **(버그 4 — CAS 이후 읽기)**: 도둑 1이 `CAS(top_, 0, 1)`에 성공한 직후 선점됩니다. 주인이 큐를 비운 뒤 4096개를 더 밀어 넣어 `slots_[0]`을 `J4096`으로 덮어쓰면, 도둑 1이 깨어나 `slots_[0]`을 읽어 **잘못된 잡 `J4096`**을 반환하고 `J0`는 유실됩니다.
  - **(버그 5 — 비원자 `slots_`)**: 읽기를 CAS 앞으로 옮겨도, 도둑 1이 `t < b` 확인 후 선점된 사이 주인이 슬롯 `t`를 꺼내고 한 바퀴 돌아 같은 슬롯에 쓰면, 도둑 1의 추측성 읽기(어차피 CAS 실패로 버려짐)가 비원자 `Job*`에 대한 쓰기와 겹쳐 C++20 데이터 레이스(UB)입니다.
- **전 / 후**:
  ```cpp
  // 전
  Job* slots_[N] = {};
  ...
  if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed))
      return nullptr;
  return slots_[t & (N - 1)];

  // 후 (CircularArray 내부 std::atomic<Job*>[] 사용)
  CircularArray* a = array_.load(std::memory_order_acquire);
  Job* job = a->get(t); // relaxed 원자 로드 (CAS 이전!)
  if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed)) {
      if (contended) *contended = true;
      return nullptr;
  }
  return job;
  ```
- **메모리 오더 근거**: `slots_` 원소는 `relaxed` 원자 연산으로 충분합니다. `job` 포인터가 가리키는 내용의 가시성은 `bottom_`의 `release`/`acquire`가 이미 보장하며, `job` 역참조는 CAS 성공 이후에만 일어납니다. `array_`는 `grow()`의 `release` 저장과 짝을 이뤄 `acquire`로 읽습니다.
- **검증**: `test_03_deque_race_and_order` (TSan: 원본 `steal()` 71행 데이터 레이스로 즉시 실패, 수정본 통과).

---

### 버그 6 (제보 3a): `StealDeque` 고정 용량(4096) 초과 덮어쓰기

- **위치**: `original/job_system.hpp` 40~44행
- **문제가 되는 실행 순서**: 메인 스레드가 작업자들이 비우기 전에 잡 2만 개를 연속 `push`하면 `b = 4096`에서 `b & 4095 == 0`이 되어 실행되지 않은 `slots_[0]` 포인터를 덮어씁니다. 앞 잡은 유실되고(`pending`이 영원히 0이 안 됨) 뒤 잡은 두 번 실행됩니다.
- **전 / 후**: 고정 배열 `slots_[N]`을 동적 2의 거듭제곱 `CircularArray`로 바꾸고 `b - t > capacity - 1`일 때 2배 크기로 `grow()`합니다. 이전 배열은 `retired_`에 보관했다가 `~StealDeque()`에서 해제하므로 진행 중인 도둑의 추측성 읽기와 UAF가 발생하지 않습니다.
- **메모리 오더 근거**: `grow()`는 `[t, b)` 복사 후 `array_.store(new_arr, release)`를 수행하고, `push()` 끝의 `bottom_.store(b + 1, release)`가 그 뒤에 오므로 `steal()`이 `bottom_.load(acquire)`로 새 인덱스를 보면 `array_.load(acquire)`는 반드시 `new_arr` 이상을 관측합니다.
- **검증**: `test_04_overflow_20k` (`-O2`: 원본 `Burst 20k failed: missing=4096 dup=4096` 실패, 수정본 통과).

---

### 버그 7 (제보 3b): `JobSystem::make()` 고정 `Pool` 링 버퍼 덮어쓰기

- **위치**: `original/job_system.hpp` 77행, 145행
- **문제가 되는 실행 순서**: 덱 크기를 늘려도 `pools_[t_index]->jobs[t_next++ & 4095]`가 4096개 할당마다 무조건 슬롯을 재사용합니다. 특히 `then(after, cont_c, fn)`으로 등록된 후속 잡이 `after.next`에 대기 중일 때 무관한 잡 4096개를 실행하면, `then` 잡의 `Job::storage`/`invoke`/`counter`가 덮어씌워집니다.
- **전 / 후**: 청크 기반 풀(`kPoolChunkSize = 256`) + 정확한 수명 기반 free list로 교체했습니다. `invoke()` 종료 후 `free_node()`로 현재 스레드의 `local_free`에 반납하고, `local_free_count >= 1024`일 때만 256개 배치 단위로 공용 `spare_batches_`(`spare_mutex_`)에 반환해 경합과 메모리 증가를 동시에 억제했습니다.
- **메모리 오더 근거**: 같은 스레드의 `local_free`는 단일 소유라 비원자이며, 배치 이동은 `spare_mutex_`의 unlock(release) → lock(acquire)으로 동기화됩니다.
- **검증**: `test_04b_pool_overwrite` (덱을 넘기지 않고 64개씩 100배치만 돌려 `Pool` 덮어쓰기만 분리 재현: 원본 TIMEOUT, 수정본 통과).

---

### 버그 8 (제보 4): 외부 스레드 `t_index = 0` 충돌 및 다중 `JobSystem` TLS 오염

- **위치**: `original/job_system.hpp` 87~88, 145, 158, 164행
- **문제가 되는 실행 순서**:
  - **(a) 외부 스레드 충돌**: 로딩 스레드 같은 비작업자 스레드도 `t_index` 기본값이 `0`, `t_next` 기본값이 `0`입니다. 메인 스레드와 로딩 스레드가 동시에 `pools_[0]->jobs[0]`에 쓰고 `queues_[0]->push()`/`pop()`을 호출해 단일 소유 불변식을 깨뜨립니다.
  - **(b) 다중 `JobSystem` 오염**: `t_index`가 `static thread_local`이라 작업자 6번 스레드가 더 작은 `JobSystem(1)`을 만들거나 접근하면 `queues_[6]`/`pools_[6]` 범위 밖 접근이 발생합니다.
- **전 / 후**: `JobSystem`마다 전역 단조 증가 `instance_id_`를 부여해 `t_owner_id == instance_id_`일 때만 등록된 인덱스(`0..workers`)를 쓰고, 그렇지 않은 외부 스레드는 `kExternal`로 판정해 뮤텍스 기반 `external_queue_`와 `external_pool_`을 사용하도록 분리했습니다. 작업자들과 `wait()`는 `external_queue_`도 함께 소비합니다.
- **메모리 오더 근거**: `external_queue_`와 `external_pool_` 접근은 각각 리프 락(`external_queue_mutex_`, `external_pool_mutex_`)으로 직렬화하고, `external_size_`는 `release`/`acquire`로 fast-path 검사 및 슬립 Dekker 쌍(버그 10)에 참여시킵니다.
- **검증**: `test_05_external_threads` (메인+외부 4스레드 동시 호출, 중첩 `JobSystem(6) → JobSystem(1)`, 단명 외부 16스레드: TSan에서 원본 실패, 수정본 통과).

---

### 버그 9 (제보 5): `~JobSystem()` 종료 시 lost wakeup 데드락

- **위치**: `original/job_system.hpp` 100~104, 181~188행
- **문제가 되는 실행 순서**:
  1. 작업자: `running_.load(relaxed)` → `true`, `find()` → `nullptr`, `sleep_mutex_` 획득 직전 선점
  2. 메인(`~JobSystem`): `running_.store(false)` (락 미획득), `wake_.notify_all()` (대기자 없어 유실), `t.join()` 대기
  3. 작업자: `sleep_mutex_` 획득, `queued_ == 0` 확인(`running_` 미확인), `wake_.wait(lock)` → **영구 대기(프로세스 미종료)**
- **전 / 후**:
  ```cpp
  // 전
  running_.store(false);
  wake_.notify_all();
  for (auto& t : threads_) t.join();

  // 후
  {
      std::lock_guard lock(sleep_mutex_);
      running_.store(false, std::memory_order_release);
      epoch_.fetch_add(1, std::memory_order_release);
  }
  wake_.notify_all();
  for (auto& t : threads_) t.join();
  ```
  `worker()`는 `sleep_mutex_` 안에서 `running_.load(acquire)`와 `epoch_.load(acquire) == seen`을 모두 확인한 뒤에만 `wake_.wait(lock)`에 진입합니다.
- **메모리 오더 근거**: `sleep_mutex_`의 잠금/해제와 `running_`/`epoch_`의 `release`/`acquire`로 소멸자 설정이 대기 진입 전 검사에 반드시 관측되거나, 이미 대기 중인 경우 `notify_all()`로 반드시 깨어납니다.
- **검증**: `test_06_shutdown_hang` (`-O2`: 원본 TIMEOUT, 수정본 통과).

---

### 버그 10 (제보 6): 작업자 전체 슬립 상태에서 큐에 잡이 남는 현상 (lost wakeup / `queued_` 역전 / CAS 실패)

- **위치**: `original/job_system.hpp` 157~169, 186~187행
- **문제가 되는 실행 순서**:
  - **(a) lost wakeup**: 작업자가 `queued_.load() == 0`을 확인하고 `wake_.wait(lock)`에 들어가기 직전 선점된 사이, `submit()`이 `sleep_mutex_` 없이 `queued_++` + `notify_one()`을 호출해 알림이 유실됩니다.
  - **(b) `queued_` 역전/음수화**: 생산자 1이 `push(J1)` 후 `queued_++` 전 선점 → 작업자 1이 `J1`을 훔쳐 `queued_--` (`-1`) → 생산자 2가 `push(J2)`, `queued_++` (`0`), `notify_one()` → 작업자 2가 `queued_ == 0`을 보고 그대로 슬립합니다.
  - **(c) CAS 실패**: 다른 작업자와 스틸 CAS가 충돌해 `steal()`이 `nullptr`을 반환해도 큐에 남은 잡을 모른 채 슬립할 수 있습니다.
- **전 / 후**:
  - `queued_`를 제거하고 `sleepers_` + `wake_pending_` + `epoch_` 기반 EventCount 프로토콜 + 짧은 적응형 스핀(`kIdleSpins = 64`, 16회마다 `yield`)을 도입했습니다.
  - `submit()` / `external_push()`: 큐에 잡 발행(`release`) → `fence(seq_cst)` → `sleepers_.load(relaxed) > 0 && !wake_pending_.load(seq_cst) && !wake_pending_.exchange(true, seq_cst)`이면 `sleep_mutex_` 아래 `epoch_++` 후 `wake_.notify_all()`.
  - `worker()` 슬립 진입 전: `seen = epoch_.load(acquire)` → `wake_pending_.store(false, seq_cst)` → `sleepers_.fetch_add(1, relaxed)` → `fence(seq_cst)` → `find(index, &contended)` 재확인(`stolen`이 있거나 `contended`면 슬립 취소) → `sleep_mutex_` 아래 `running_ && epoch_ == seen` 확인 후 `wake_.wait(lock)`.
- **메모리 오더 근거**:
  - 생산자의 `W_q <sb F_p <sb R_sl`와 작업자의 `W_sl <sb F_w <sb find()`가 `seq_cst` fence-fence 쌍을 이루어 둘 다 상대의 쓰기를 놓칠 수 없습니다.
  - `wake_pending_`을 건너뛸 때도 `F_p <S load(true)/exchange(true) <S store(false) <S F_w`가 `seq_cst` 전순서 `S`에서 성립하므로, 작업자의 재확인 `find()`가 반드시 해당 잡을 봅니다.
  - `find()`를 `sleep_mutex_` 밖에서 수행하고 `wake_pending_`으로 중복 `notify`를 억제해 성능 저하를 막았습니다.
- **검증**: `test_07_lost_wakeup` (`sys.wait` 대신 원자 플래그로만 완료 대기해 작업자만 잡을 꺼낼 수 있게 구성, 모든 `Counter`를 테스트 끝까지 살려 버그 13과 분리: `-O2`에서 원본 `Lost wakeup in instance ...` 재현, 수정본 통과).

---

### 버그 11 & 버그 12: `then()` TOCTOU 유실 및 다중 `then()` 덮어쓰기

- **위치**: `original/job_system.hpp` 114~120, 174~175행
- **문제가 되는 실행 순서**:
  - **(버그 11 — TOCTOU)**: 스레드 A가 `then()`에서 `after.pending.load(acquire) == 0` → `false`(1) 확인 후 선점 → 작업자 B가 `after`의 마지막 잡을 끝내 `pending`을 `0`으로 내리고 `after.next.exchange(nullptr)` → `nullptr` → 스레드 A가 `after.next.store(job)` → 영구 유실.
  - **(버그 12 — 덮어쓰기)**: 같은 `after`에 `then()`을 두 번 부르면 두 번째 `after.next.store(job2)`가 `job1`을 덮어써 `job1`이 유실되고 `wait(c)`가 영구 정지합니다.
- **전 / 후**: `JobSystem` 내부에 `alignas(64)` 샤드 뮤텍스 64개(`counter_mutex(c)`)를 두고, `then()`은 `counter_mutex(&after)` 아래 `pending == 0`을 확인하거나 `Counter::next` 단일 연결 리스트(`JobNode::next`)에 연결합니다. `pending == 0`이었으면 락 해제 후 `submit(job)`합니다.
- **메모리 오더 근거**: `counter_mutex`의 unlock/lock이 `then()`과 마지막 `fetch_sub(1)` 간 직렬화를 보장하고, `execute()`의 `fetch_sub(1, acq_rel)`과 `then()`의 `pending.load(acquire)`가 `after`의 모든 쓰기를 후속 잡으로 전달합니다.
- **검증**: `test_08_then_bugs`(다중 16개 `then`, 체인, `Counter` 재사용, 완료된 `Counter` 대상 `then`), `test_08b_then_toctou`(단일 `then` TOCTOU 분리) — 원본 모두 TIMEOUT, 수정본 모두 통과.

---

### 버그 13: `wait(c)` 반환 직후 `Counter` 파괴 시 `execute()`의 Use-After-Free

- **위치**: `original/job_system.hpp` 123~128행 (`wait`), 174~175행 (`execute`)
- **문제가 되는 실행 순서**:
  1. 작업자: `c->pending.fetch_sub(1)` → `0`으로 감소 후 `c->next.exchange(...)` 직전에 선점
  2. 메인: `wait(c)`가 `c.pending == 0`을 보고 즉시 반환 → `c`를 `delete`(또는 스택 프레임 해제)
  3. 작업자: 해제된 `c->next.exchange(...)` 실행 → **heap/stack use-after-free**
- **전 / 후**:
  - `execute()`: `pending > 1`일 때는 락 없이 CAS로 감소하고, `cur == 1`일 때만 `counter_mutex(c)` 아래 `fetch_sub(1, acq_rel)` + `c->next.exchange(nullptr, relaxed)`를 수행한 뒤 락을 풀고 나서 `submit_list(next_list)`를 호출합니다(락 해제 후 `c` 절대 미참조).
  - `wait(c)`: `c.pending.load(acquire) == 0`을 확인한 뒤 `std::lock_guard lock(counter_mutex(&c));`를 한 번 획득·해제하고 반환합니다.
- **메모리 오더 근거**: `wait(c)`가 `counter_mutex(&c)`를 얻으려면 마지막 `fetch_sub(1)`을 수행한 작업자가 `c->next` 추출을 끝내고 락을 놓아야 하므로, `wait(c)` 반환 이후 `c`를 파괴해도 어떠한 작업자도 `c`를 다시 접근하지 않습니다. 또한 `submit_list()`에서 `node->next`는 `submit(&node->job)` 전에 미리 지역 변수에 저장해 반납된 노드 접근을 방지합니다.
- **검증**: `test_09_counter_uaf` (`std::make_unique<Counter>` + `wait` 직후 `reset()` 반복, 8작업자/8잡): ASan에서 원본 5/5 `heap-use-after-free` 재현(`c11.h:109 __cxx_atomic_exchange`), 수정본 `-O2`/TSan/ASan 모두 통과.

---

### 버그 14: `std::thread::hardware_concurrency() - 1` 부호 없는 정수 언더플로

- **위치**: `original/job_system.hpp` 91행
- **설명**: C++ 표준상 `hardware_concurrency()`는 값을 알 수 없을 때 `0`을 반환할 수 있습니다. `unsigned(0) - 1`은 `4294967295u`로 언더플로되어 `std::max(1u, ...)`를 통과합니다.
- **수정**: `default_workers()` 헬퍼에서 `hw > 1 ? hw - 1 : 1u`로 계산합니다.
- **검증 상태**: 이 환경(macOS)에서는 `hardware_concurrency()`가 18을 반환해 런타임 `0` 경로를 직접 재현하지는 않았습니다. 정적 코드 확인과 `JobSystem()` 기본 생성자 및 `JobSystem(0)` 테스트(`test_10_edge_cases`)만 실행했습니다.

---

### 버그 15: `parallel_for()`의 `grain == 0` 무한 루프 및 `begin + grain` 오버플로

- **위치**: `original/job_system.hpp` 131~138행
- **문제가 되는 실행 순서**: `count > 0, grain == 0`이면 `begin += 0`으로 무한 루프, `grain == SIZE_MAX`이면 `begin + grain`이 오버플로해 잘못된 범위 또는 무한 루프가 발생합니다.
- **수정**: `if (count == 0) return; if (grain == 0) grain = 1;` 및 `size_t end = begin + std::min(grain, count - begin); begin = end;`로 변경했습니다.
- **검증**: `test_10_edge_cases` (`-O2`: 원본 TIMEOUT, 수정본 통과).

---

## 의심했지만 버그가 아니었던 부분

- **`StealDeque::steal()`의 `top_.load(acquire) → fence(seq_cst) → bottom_.load(acquire)`**: `push()`/`pop()`의 `release`/`seq_cst`와 CAS 전 `slots_` 원자 로드만 갖추어지면 C++20 표준과 Lê et al. (PPoPP 2013) 증명상 올바릅니다.
- **`StealDeque`의 `int64_t` 인덱스 오버플로**: 부호 있는 64비트 정수라 초당 100억 회 연산에도 약 29년이 걸리며, 빈 큐에서 `pop()`의 `b = 0 - 1 = -1`도 부호 있는 정수라 잘 정의됩니다.
- **`StealDeque::pop()`에서 `t > b` 또는 `t == b`일 때 `bottom_.store(b + 1, relaxed)`**: 두 경우 모두 `top_ >= b + 1` 상태이므로 복구된 `bottom_`을 읽은 도둑은 `t < b`를 통과하거나 `CAS(t, t + 1)`에 성공할 수 없고, 추측성 `a->get(t)`도 `std::atomic<Job*>`라 안전합니다.
- **`make()`의 `c.pending.fetch_add(1, relaxed)`**: 호출자가 `run(c, ...)`을 `wait(c)` 완료 전에 호출하는 계약이고, 실행 중인 잡 안에서 `run(c, ...)`을 추가 호출해도 부모 잡이 `pending >= 1`을 들고 있으므로 문제가 없습니다.
- **`make()`의 placement new, `std::launder`, 명시적 소멸자 호출**: `Job`이 `alignas(64)`, `storage`가 `alignas(16) std::byte[112]`이고 `static_assert(sizeof(Fn) <= 112 && alignof(Fn) <= 16)`으로 검사하므로 C++20 `[basic.life]`상 유효합니다.
- **`parallel_for()`의 `&fn` 참조 캡처**: `wait(c)`가 끝나야 `parallel_for()`가 반환되므로 `fn` 수명이 모든 자식 잡보다 깁니다(단, `fn` 내부의 사용자 공유 상태 동기화는 호출자 책임).
- **생성자에서 `queues_`/`pools_` 초기화 후 스레드 시작**: `std::thread` 생성이 스레드 함수 시작과 synchronizes-with 되므로 작업자가 초기 벡터 원소를 안전하게 읽습니다.
- **참고(성능 이슈)**: 원본 `StealDeque`의 `top_`과 `bottom_`이 같은 캐시 라인에 있어 false sharing이 있었으나 정확성 버그는 아닙니다(수정본에서는 `alignas(64)`로 분리).

---

## 성능 비교 (전 vs 후, 단독 실행 5회 중앙값)

`out/tests/bench.cpp`, `-std=c++20 -O2 -pthread`, 8 워커, Apple M5 Pro (arm64). 원본의 4096 용량 제한을 넘지 않는 정상 범위 시나리오로 측정했습니다.

| 벤치마크 | 원본 (5회 값) | 원본 중앙값 | 수정본 (5회 값) | 수정본 중앙값 | 변화 |
|---|---|---|---|---|---|
| `parallel_for_200k_g100_x80` (1,600만 원소, 16만 잡) | 113.21, 114.25, 116.70, 116.81, 117.93 ms | **116.70 ms** | 114.23, 115.68, 116.86, 117.18, 118.66 ms | **116.86 ms** | **+0.14%** |
| `tiny_jobs_2k_x100` (초경량 잡 20만 개) | 42.15*, 50.40, 50.69, 52.84, 65.46 ms | **50.69 ms** (3.95M/s) | 67.17, 67.48, 67.96, 68.58, 68.68 ms | **67.96 ms** (2.94M/s) | **+34% (+86 ns/잡)** |
| `fanout_2048_x60` (재귀 스폰 122,880 잡) | 15초 내 TIMEOUT (hang) | 측정 불가 | 17.23, 17.70, 17.83, 18.05, 24.44 ms | **17.83 ms** | 정상 동작 |

- `*` 원본 `orig 3`은 `tiny_jobs_2k_x100`에서 잘못된 합계(`199901971`, 정답 `199900000`)를 출력했고, `orig 2`는 종료 시 `BENCH TIMEOUT`(15초 초과)이 발생했습니다.
- 수정본은 5회 모두 정확한 합계(`199900000`)와 `sink` 값(`2814018815773415426`)을 출력했습니다.
- 최적화 과정: 초기 수정본(EventCount 도입 전, `sleep_mutex_` 안에서 `find()` 수행 + 모든 잡을 원래 `remote_free_head`로 CAS 반납)에서는 `tiny_jobs_2k_x100`이 **272~306 ms**까지 느려졌으나, EventCount + `wake_pending_` + `kIdleSpins = 64` + 256개 배치 반납(`spare_batches_`)을 적용해 **68 ms**로 줄였습니다.
- 초경량 잡의 +86 ns/잡 차이는 `StealDeque::push/pop`의 `release`/`seq_cst`, `Counter` 마지막 감소 구간의 `counter_mutex`, 풀 free list 관리, EventCount `seq_cst` 펜스 등 정확성 보장에 필요한 비용이며, 실제 연산이 조금이라도 있는 `parallel_for`에서는 **0.14%** 차이입니다.

---

## 남은 한계 / 미검증 사항

- **실제 x86-64 / Windows 하드웨어 실행 미검증**: 이 환경이 Apple Silicon(ARM64)이므로 버그 2의 런타임 중복 실행/멈춤은 직접 재현하지 못했고, `x86_64-apple-macos` 교차 컴파일 어셈블리와 C++20 메모리 모델 증명으로만 확인했습니다.
- **`hardware_concurrency() == 0` 런타임 미검증**: macOS에서 `hardware_concurrency()`가 18을 반환해 버그 14의 언더플로 경로를 런타임에 직접 실행하지 않았습니다.
- **잡 내부 예외 처리**: 원본과 동일하게 잡 람다가 예외를 던지는 경우는 처리하지 않습니다(`worker`에서 미포착 예외 시 `std::terminate`).
- **`then(after, ...)` 반환 전 `after` 파괴**: `wait(after)`가 반환되었더라도 다른 스레드에서 아직 진행 중인 `then(after, ...)` 호출이 남아 있으면 호출자 측 수명 위반입니다.
