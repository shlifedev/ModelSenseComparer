// job_system.hpp : C++20, 헤더 하나짜리 잡 시스템
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <limits>
#include <memory>
#include <mutex>
#include <new>
#include <thread>
#include <type_traits>
#include <utility>
#include <vector>

namespace js {

struct Job;

struct Counter {
    std::atomic<int> pending{0};
    std::atomic<Job*> next{nullptr};  // pending이 0이 되면 실행할 후속 잡
};

struct alignas(64) Job {
    void (*invoke)(Job&) = nullptr;
    Counter* counter = nullptr;
    alignas(16) std::byte storage[112];
};

// 주인 스레드만 push/pop을 부르고, 다른 스레드는 steal만 불러요.
// Chase-Lev (Lê et al., PPoPP 2013) 기반 동적 크기 work-stealing 덱.
template <size_t N>
class StealDeque {
    static_assert(N > 0 && (N & (N - 1)) == 0, "StealDeque capacity must be a power of two");

    class CircularArray {
        size_t capacity_;
        size_t mask_;
        std::unique_ptr<std::atomic<Job*>[]> slots_;

    public:
        explicit CircularArray(size_t capacity)
            : capacity_(capacity),
              mask_(capacity - 1),
              slots_(std::make_unique<std::atomic<Job*>[]>(capacity)) {}

        size_t capacity() const noexcept { return capacity_; }

        Job* get(int64_t index) const noexcept {
            return slots_[static_cast<size_t>(index) & mask_].load(std::memory_order_relaxed);
        }

        void put(int64_t index, Job* job) noexcept {
            slots_[static_cast<size_t>(index) & mask_].store(job, std::memory_order_relaxed);
        }
    };

    alignas(64) std::atomic<int64_t> top_{0};
    alignas(64) std::atomic<int64_t> bottom_{0};
    alignas(64) std::atomic<CircularArray*> array_{nullptr};
    std::vector<CircularArray*> retired_;

    CircularArray* grow(CircularArray* old_arr, int64_t t, int64_t b) {
        size_t new_cap = old_arr->capacity() * 2;
        auto* new_arr = new CircularArray(new_cap);
        for (int64_t i = t; i < b; ++i) {
            new_arr->put(i, old_arr->get(i));
        }
        retired_.push_back(old_arr);
        array_.store(new_arr, std::memory_order_release);
        return new_arr;
    }

public:
    StealDeque() : array_(new CircularArray(N)) {}

    ~StealDeque() {
        delete array_.load(std::memory_order_relaxed);
        for (CircularArray* old_arr : retired_) {
            delete old_arr;
        }
    }

    StealDeque(const StealDeque&) = delete;
    StealDeque& operator=(const StealDeque&) = delete;

    void push(Job* job) {
        int64_t b = bottom_.load(std::memory_order_relaxed);
        int64_t t = top_.load(std::memory_order_acquire);
        CircularArray* a = array_.load(std::memory_order_relaxed);
        if (b - t > static_cast<int64_t>(a->capacity()) - 1) {
            a = grow(a, t, b);
        }
        a->put(b, job);
        // slots_ 및 Job 내용 기록이 bottom_ 증가보다 먼저 보이도록 release.
        bottom_.store(b + 1, std::memory_order_release);
    }

    Job* pop() {
        int64_t b = bottom_.load(std::memory_order_relaxed) - 1;
        CircularArray* a = array_.load(std::memory_order_relaxed);
        // release: 이전 push가 쓴 앞쪽 슬롯의 가시성을 steal()의 bottom_ acquire로 이어 줌.
        bottom_.store(b, std::memory_order_release);
        // seq_cst: Store(bottom_) - Load(top_) 재정렬 방지 (x86에서도 mfence/동등 배리어 보장).
        std::atomic_thread_fence(std::memory_order_seq_cst);
        int64_t t = top_.load(std::memory_order_relaxed);
        if (t > b) {
            bottom_.store(b + 1, std::memory_order_relaxed);
            return nullptr;
        }
        Job* job = a->get(b);
        if (t == b) {
            if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed)) {
                job = nullptr;
            }
            bottom_.store(b + 1, std::memory_order_relaxed);
        }
        return job;
    }

    Job* steal(bool* contended = nullptr) {
        int64_t t = top_.load(std::memory_order_acquire);
        std::atomic_thread_fence(std::memory_order_seq_cst);
        int64_t b = bottom_.load(std::memory_order_acquire);
        if (t >= b) return nullptr;
        CircularArray* a = array_.load(std::memory_order_acquire);
        // 반드시 CAS 전에 슬롯을 읽음 (CAS 성공 후에는 주인이 슬롯을 덮어쓸 수 있음).
        // slots_가 std::atomic<Job*>이므로 추측성 읽기가 주인의 push와 겹쳐도 UB가 아님.
        Job* job = a->get(t);
        if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed)) {
            if (contended) *contended = true;
            return nullptr;
        }
        return job;
    }
};

class JobSystem {
    static constexpr size_t kCapacity = 4096;
    static constexpr size_t kPoolChunkSize = 256;
    static constexpr size_t kFreeBatchSize = 256;
    static constexpr size_t kLocalFreeLimit = 1024;
    static constexpr size_t kCounterMutexShards = 64;
    static constexpr unsigned kExternal = std::numeric_limits<unsigned>::max();

    // Job이 첫 멤버인 standard-layout 구조체라 Job* <-> JobNode* 변환이 표준상 안전함.
    struct JobNode {
        Job job;
        JobNode* next = nullptr;  // 대기 중일 때는 Counter::next 리스트, 빈 상태일 때는 free 리스트
    };

    static_assert(std::is_standard_layout_v<Job>);
    static_assert(std::is_standard_layout_v<JobNode>);
    static_assert(offsetof(JobNode, job) == 0);

    struct Chunk {
        JobNode nodes[kPoolChunkSize];
    };

    struct Pool {
        std::vector<std::unique_ptr<Chunk>> chunks;
        JobNode* local_free = nullptr;
        size_t local_free_count = 0;

        Pool() { add_chunk(); }

        void add_chunk() {
            auto chunk = std::make_unique<Chunk>();
            for (size_t i = kPoolChunkSize; i > 0; --i) {
                JobNode* node = &chunk->nodes[i - 1];
                node->next = local_free;
                local_free = node;
            }
            local_free_count += kPoolChunkSize;
            chunks.push_back(std::move(chunk));
        }

        void push_local(JobNode* node) noexcept {
            node->next = local_free;
            local_free = node;
            ++local_free_count;
        }

        JobNode* pop_local() noexcept {
            JobNode* node = local_free;
            local_free = node->next;
            --local_free_count;
            node->next = nullptr;
            return node;
        }

        JobNode* detach_batch() noexcept {
            JobNode* head = local_free;
            JobNode* cur = head;
            for (size_t i = 1; i < kFreeBatchSize; ++i) {
                cur = cur->next;
            }
            local_free = cur->next;
            cur->next = nullptr;
            local_free_count -= kFreeBatchSize;
            return head;
        }
    };

    struct alignas(64) ShardMutex {
        std::mutex mutex;
    };

    static unsigned default_workers() noexcept {
        unsigned hw = std::thread::hardware_concurrency();
        return hw > 1 ? hw - 1 : 1u;
    }

    static uint64_t next_instance_id() noexcept {
        static std::atomic<uint64_t> counter{1};
        return counter.fetch_add(1, std::memory_order_relaxed);
    }

    static JobNode* to_node(Job* job) noexcept {
        return reinterpret_cast<JobNode*>(job);
    }

    uint64_t instance_id_;
    uint64_t prev_owner_id_ = 0;
    unsigned prev_index_ = 0;

    std::vector<std::unique_ptr<StealDeque<kCapacity>>> queues_;
    std::vector<std::unique_ptr<Pool>> pools_;
    std::vector<std::thread> threads_;

    std::mutex external_queue_mutex_;
    std::deque<Job*> external_queue_;
    alignas(64) std::atomic<size_t> external_size_{0};

    std::mutex spare_mutex_;
    std::vector<JobNode*> spare_batches_;

    std::mutex external_pool_mutex_;
    std::vector<std::unique_ptr<Chunk>> external_chunks_;
    JobNode* external_local_free_ = nullptr;
    size_t external_local_free_count_ = 0;

    std::array<ShardMutex, kCounterMutexShards> counter_mutexes_;

    alignas(64) std::atomic<bool> running_{true};
    alignas(64) std::atomic<int> sleepers_{0};
    alignas(64) std::atomic<bool> wake_pending_{false};
    alignas(64) std::atomic<uint64_t> epoch_{0};
    std::mutex sleep_mutex_;
    std::condition_variable wake_;

    static inline thread_local uint64_t t_owner_id = 0;
    static inline thread_local unsigned t_index = 0;
    static inline thread_local size_t t_steal_cursor = 0;

public:
    explicit JobSystem(unsigned workers = default_workers())
        : instance_id_(next_instance_id()) {
        for (unsigned i = 0; i <= workers; ++i) {
            queues_.push_back(std::make_unique<StealDeque<kCapacity>>());
            pools_.push_back(std::make_unique<Pool>());
        }
        prev_owner_id_ = t_owner_id;
        prev_index_ = t_index;
        t_owner_id = instance_id_;
        t_index = 0;
        for (unsigned i = 1; i <= workers; ++i) {
            threads_.emplace_back([this, i] { worker(i); });
        }
    }

    // 소멸 전에 모든 Counter를 wait했다고 가정해요.
    ~JobSystem() {
        {
            std::lock_guard lock(sleep_mutex_);
            running_.store(false, std::memory_order_release);
            epoch_.fetch_add(1, std::memory_order_release);
        }
        wake_.notify_all();
        for (auto& t : threads_) {
            t.join();
        }
        if (t_owner_id == instance_id_) {
            t_owner_id = prev_owner_id_;
            t_index = prev_index_;
        }
    }

    JobSystem(const JobSystem&) = delete;
    JobSystem& operator=(const JobSystem&) = delete;

    // 잡 하나를 넣어요. 어느 스레드에서 불러도 되고, 개수 제한은 없어요.
    template <class F>
    void run(Counter& c, F&& fn) {
        unsigned idx = current_index();
        submit(make(c, std::forward<F>(fn), idx), idx);
    }

    // after가 끝나면 fn을 실행해요. 같은 after에 여러 번 걸어도 돼요.
    template <class F>
    void then(Counter& after, Counter& c, F&& fn) {
        unsigned idx = current_index();
        Job* job = make(c, std::forward<F>(fn), idx);
        JobNode* node = to_node(job);
        bool ready = false;
        {
            std::lock_guard lock(counter_mutex(&after));
            if (after.pending.load(std::memory_order_acquire) == 0) {
                ready = true;
            } else {
                Job* head = after.next.load(std::memory_order_relaxed);
                node->next = head ? to_node(head) : nullptr;
                after.next.store(job, std::memory_order_relaxed);
            }
        }
        if (ready) {
            submit(job, idx);
        }
    }

    // c에 걸린 잡이 전부 끝날 때까지 다른 잡을 도우면서 기다려요. 돌아온 뒤에는 c를 파괴해도 돼요.
    void wait(Counter& c) {
        unsigned idx = current_index();
        while (c.pending.load(std::memory_order_acquire) != 0) {
            if (Job* job = find(idx)) {
                execute(job, idx);
            } else {
                std::this_thread::yield();
            }
        }
        // 마지막 fetch_sub(1)을 수행한 작업자가 counter_mutex(c) 임계 구역(c->next 추출)을
        // 완전히 빠져나온 뒤에만 wait()가 돌아오도록 보장해 반환 직후 c 파괴 시 UAF를 방지함.
        {
            std::lock_guard lock(counter_mutex(&c));
        }
    }

    template <class F>
    void parallel_for(size_t count, size_t grain, F&& fn) {
        if (count == 0) return;
        if (grain == 0) grain = 1;
        Counter c;
        for (size_t begin = 0; begin < count;) {
            size_t end = begin + std::min(grain, count - begin);
            run(c, [begin, end, &fn] {
                for (size_t i = begin; i < end; ++i) fn(i);
            });
            begin = end;
        }
        wait(c);
    }

private:
    unsigned current_index() const noexcept {
        return (t_owner_id == instance_id_) ? t_index : kExternal;
    }

    std::mutex& counter_mutex(const Counter* c) noexcept {
        size_t hash = (reinterpret_cast<uintptr_t>(c) >> 6) ^
                      (reinterpret_cast<uintptr_t>(c) >> 13);
        return counter_mutexes_[hash & (kCounterMutexShards - 1)].mutex;
    }

    JobNode* pop_spare_batch() {
        std::lock_guard lock(spare_mutex_);
        if (spare_batches_.empty()) return nullptr;
        JobNode* batch = spare_batches_.back();
        spare_batches_.pop_back();
        return batch;
    }

    void push_spare_batch(JobNode* batch) {
        std::lock_guard lock(spare_mutex_);
        spare_batches_.push_back(batch);
    }

    JobNode* allocate_local(unsigned idx) {
        Pool& pool = *pools_[idx];
        if (!pool.local_free) {
            if (JobNode* batch = pop_spare_batch()) {
                pool.local_free = batch;
                pool.local_free_count = kFreeBatchSize;
            } else {
                pool.add_chunk();
            }
        }
        return pool.pop_local();
    }

    JobNode* allocate_external() {
        {
            std::lock_guard lock(external_pool_mutex_);
            if (external_local_free_) {
                JobNode* node = external_local_free_;
                external_local_free_ = node->next;
                --external_local_free_count_;
                node->next = nullptr;
                return node;
            }
        }
        // 외부 풀 락을 잡지 않은 채 공용 스페어 배치에서 가져옴 (모든 뮤텍스를 리프 락으로 유지).
        JobNode* batch = pop_spare_batch();
        JobNode* node = nullptr;
        {
            std::lock_guard lock(external_pool_mutex_);
            if (!external_local_free_) {
                if (batch) {
                    external_local_free_ = batch;
                    external_local_free_count_ = kFreeBatchSize;
                    batch = nullptr;
                } else {
                    auto chunk = std::make_unique<Chunk>();
                    for (size_t i = kPoolChunkSize; i > 0; --i) {
                        JobNode* n = &chunk->nodes[i - 1];
                        n->next = external_local_free_;
                        external_local_free_ = n;
                    }
                    external_local_free_count_ += kPoolChunkSize;
                    external_chunks_.push_back(std::move(chunk));
                }
            }
            node = external_local_free_;
            external_local_free_ = node->next;
            --external_local_free_count_;
            node->next = nullptr;
        }
        if (batch) {
            push_spare_batch(batch);
        }
        return node;
    }

    void free_node(JobNode* node, unsigned idx) {
        if (idx != kExternal) {
            Pool& pool = *pools_[idx];
            pool.push_local(node);
            if (pool.local_free_count >= kLocalFreeLimit) {
                push_spare_batch(pool.detach_batch());
            }
            return;
        }
        JobNode* batch_to_return = nullptr;
        {
            std::lock_guard lock(external_pool_mutex_);
            node->next = external_local_free_;
            external_local_free_ = node;
            ++external_local_free_count_;
            if (external_local_free_count_ >= kLocalFreeLimit) {
                JobNode* head = external_local_free_;
                JobNode* cur = head;
                for (size_t i = 1; i < kFreeBatchSize; ++i) {
                    cur = cur->next;
                }
                external_local_free_ = cur->next;
                cur->next = nullptr;
                external_local_free_count_ -= kFreeBatchSize;
                batch_to_return = head;
            }
        }
        if (batch_to_return) {
            push_spare_batch(batch_to_return);
        }
    }

    template <class F>
    Job* make(Counter& c, F&& fn, unsigned idx) {
        using Fn = std::decay_t<F>;
        static_assert(sizeof(Fn) <= sizeof(Job::storage) && alignof(Fn) <= 16);
        JobNode* node = (idx != kExternal) ? allocate_local(idx) : allocate_external();
        Job* job = &node->job;
        new (job->storage) Fn(std::forward<F>(fn));
        job->invoke = [](Job& j) {
            Fn* f = std::launder(reinterpret_cast<Fn*>(j.storage));
            (*f)();
            f->~Fn();
        };
        job->counter = &c;
        c.pending.fetch_add(1, std::memory_order_relaxed);
        return job;
    }

    void notify_one_worker() {
        // Store(queue bottom / external_size) - Load(sleepers_ / wake_pending_) 재정렬 방지.
        // wake_pending_으로 이미 깨우기 진행 중일 때 생산자가 sleep_mutex_와 syscall을 반복 호출하는 것을 방지.
        std::atomic_thread_fence(std::memory_order_seq_cst);
        if (sleepers_.load(std::memory_order_relaxed) > 0 &&
            !wake_pending_.load(std::memory_order_seq_cst) &&
            !wake_pending_.exchange(true, std::memory_order_seq_cst)) {
            {
                std::lock_guard lock(sleep_mutex_);
                epoch_.fetch_add(1, std::memory_order_release);
            }
            wake_.notify_all();
        }
    }

    void submit(Job* job, unsigned idx) {
        if (idx != kExternal) {
            queues_[idx]->push(job);
        } else {
            std::lock_guard lock(external_queue_mutex_);
            external_queue_.push_back(job);
            external_size_.store(external_queue_.size(), std::memory_order_release);
        }
        notify_one_worker();
    }

    void submit_list(Job* list, unsigned idx) {
        while (list) {
            JobNode* node = to_node(list);
            JobNode* next_node = node->next;
            node->next = nullptr;
            submit(&node->job, idx);
            list = next_node ? &next_node->job : nullptr;
        }
    }

    Job* try_pop_external() {
        if (external_size_.load(std::memory_order_acquire) == 0) {
            return nullptr;
        }
        std::lock_guard lock(external_queue_mutex_);
        if (external_queue_.empty()) {
            return nullptr;
        }
        Job* job = external_queue_.front();
        external_queue_.pop_front();
        external_size_.store(external_queue_.size(), std::memory_order_release);
        return job;
    }

    Job* find(unsigned idx, bool* contended = nullptr) {
        size_t n = queues_.size();
        Job* job = nullptr;
        if (idx != kExternal) {
            job = queues_[idx]->pop();
            for (size_t i = 1; !job && i < n; ++i) {
                job = queues_[(idx + i) % n]->steal(contended);
            }
        } else {
            size_t start = t_steal_cursor++;
            for (size_t i = 0; !job && i < n; ++i) {
                job = queues_[(start + i) % n]->steal(contended);
            }
        }
        if (!job) {
            job = try_pop_external();
        }
        return job;
    }

    void execute(Job* job, unsigned idx) {
        Counter* c = job->counter;
        job->invoke(*job);
        free_node(to_node(job), idx);

        // pending > 1인 동안은 락 없이 감소. 모든 선행 작업자의 쓰기를 이어 주기 위해 acq_rel 사용.
        int cur = c->pending.load(std::memory_order_relaxed);
        while (cur > 1) {
            if (c->pending.compare_exchange_weak(
                    cur, cur - 1, std::memory_order_acq_rel, std::memory_order_relaxed)) {
                return;
            }
        }

        Job* next_list = nullptr;
        {
            std::lock_guard lock(counter_mutex(c));
            if (c->pending.fetch_sub(1, std::memory_order_acq_rel) == 1) {
                next_list = c->next.exchange(nullptr, std::memory_order_relaxed);
            }
        }
        // counter_mutex(c) 해제 이후에는 c를 절대 다시 역참조하지 않음.
        submit_list(next_list, idx);
    }

    void worker(unsigned index) {
        static constexpr int kIdleSpins = 64;
        t_owner_id = instance_id_;
        t_index = index;
        int idle_spins = 0;
        while (running_.load(std::memory_order_acquire)) {
            if (Job* job = find(index)) {
                idle_spins = 0;
                execute(job, index);
                continue;
            }
            // 짧은 적응형 스핀으로 버스트 간 불필요한 커널 슬립/웨이크 스래싱을 방지.
            if (++idle_spins <= kIdleSpins) {
                if ((idle_spins & 15) == 0) {
                    std::this_thread::yield();
                }
                continue;
            }
            idle_spins = 0;
            // EventCount + wake_pending_ 패턴: 큐 재확인을 sleep_mutex_ 밖에서 수행하고 중복 notify/lock을 방지.
            uint64_t seen = epoch_.load(std::memory_order_acquire);
            wake_pending_.store(false, std::memory_order_seq_cst);
            sleepers_.fetch_add(1, std::memory_order_relaxed);
            // Store(sleepers_) - Load(queue bottom / external_size) 재정렬 방지.
            std::atomic_thread_fence(std::memory_order_seq_cst);
            bool contended = false;
            Job* stolen = find(index, &contended);
            if (stolen || contended || !running_.load(std::memory_order_acquire)) {
                sleepers_.fetch_sub(1, std::memory_order_relaxed);
                if (stolen) {
                    execute(stolen, index);
                }
                continue;
            }
            {
                std::unique_lock lock(sleep_mutex_);
                if (running_.load(std::memory_order_acquire) &&
                    epoch_.load(std::memory_order_acquire) == seen) {
                    wake_.wait(lock);
                }
            }
            sleepers_.fetch_sub(1, std::memory_order_relaxed);
        }
    }
};

}  // namespace js
