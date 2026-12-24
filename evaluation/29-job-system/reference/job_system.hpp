// job_system.hpp : C++20, 헤더 하나짜리 잡 시스템
#pragma once
#include <algorithm>
#include <atomic>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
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
    static constexpr int kLock = 1 << 30;
    std::atomic<int> pending{0};  // 최상위 쪽 비트 하나를 next 목록의 락으로 같이 써요
    Job* next = nullptr;
};

struct alignas(64) Job {
    void (*invoke)(Job&) = nullptr;
    Counter* counter = nullptr;
    Job* link = nullptr;
    std::atomic<bool> busy{false};
    bool heap = false;
    alignas(16) std::byte storage[80];
};

// 주인 스레드만 push/pop을 부르고, 다른 스레드는 steal만 불러요.
template <size_t N>
class StealDeque {
    static_assert((N & (N - 1)) == 0);
    std::atomic<int64_t> top_{0};
    std::atomic<int64_t> bottom_{0};
    std::atomic<Job*> slots_[N] = {};

public:
    bool push(Job* job) {
        int64_t b = bottom_.load(std::memory_order_relaxed);
        if (b - top_.load(std::memory_order_acquire) >= int64_t(N)) return false;
        slots_[b & (N - 1)].store(job, std::memory_order_relaxed);
        bottom_.store(b + 1, std::memory_order_release);
        return true;
    }

    Job* pop() {
        int64_t b = bottom_.load(std::memory_order_relaxed) - 1;
        bottom_.store(b, std::memory_order_relaxed);
        std::atomic_thread_fence(std::memory_order_seq_cst);
        int64_t t = top_.load(std::memory_order_relaxed);
        if (t > b) {
            bottom_.store(b + 1, std::memory_order_relaxed);
            return nullptr;
        }
        Job* job = slots_[b & (N - 1)].load(std::memory_order_relaxed);
        if (t == b) {
            if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed))
                job = nullptr;
            bottom_.store(b + 1, std::memory_order_relaxed);
        }
        return job;
    }

    Job* steal() {
        int64_t t = top_.load(std::memory_order_acquire);
        std::atomic_thread_fence(std::memory_order_seq_cst);
        int64_t b = bottom_.load(std::memory_order_acquire);
        if (t >= b) return nullptr;
        Job* job = slots_[t & (N - 1)].load(std::memory_order_relaxed);
        if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed))
            return nullptr;
        return job;
    }
};

class JobSystem {
    static constexpr size_t kCapacity = 4096;
    struct Pool { Job jobs[kCapacity]; };

    std::vector<std::unique_ptr<StealDeque<kCapacity>>> queues_;
    std::vector<std::unique_ptr<Pool>> pools_;
    std::vector<std::thread> threads_;
    std::atomic<bool> running_{true};
    std::atomic<int> queued_{0};
    std::mutex sleep_mutex_;
    std::condition_variable wake_;

    std::mutex inject_mutex_;
    std::vector<Job*> inject_;  // 등록 안 된 스레드에서 넣은 잡과 덱이 꽉 찼을 때 넘친 잡
    std::atomic<int> injected_{0};

    static inline thread_local JobSystem* t_owner = nullptr;
    static inline thread_local unsigned t_index = 0;
    static inline thread_local uint32_t t_next = 0;
    bool registered() const { return t_owner == this; }

public:
    explicit JobSystem(unsigned workers = std::max(1u, std::thread::hardware_concurrency() - 1)) {
        for (unsigned i = 0; i <= workers; ++i) {
            queues_.push_back(std::make_unique<StealDeque<kCapacity>>());
            pools_.push_back(std::make_unique<Pool>());
        }
        t_owner = this; t_index = 0;
        for (unsigned i = 1; i <= workers; ++i) threads_.emplace_back([this, i] { worker(i); });
    }

    // 소멸 전에 모든 Counter를 wait했다고 가정해요.
    ~JobSystem() {
        { std::lock_guard lock(sleep_mutex_); running_.store(false); }
        wake_.notify_all();
        for (auto& t : threads_) t.join();
        if (t_owner == this) t_owner = nullptr;
    }

    // 잡 하나를 넣어요. 어느 스레드에서 불러도 되고, 개수 제한은 없어요.
    template <class F>
    void run(Counter& c, F&& fn) {
        submit(make(c, std::forward<F>(fn)));
    }

    // after가 끝나면 fn을 실행해요. 같은 after에 여러 번 걸어도 돼요.
    template <class F>
    void then(Counter& after, Counter& c, F&& fn) {
        Job* job = make(c, std::forward<F>(fn));
        if (lock(after) == 0) {
            unlock(after, 0);
            submit(job);
        } else {
            job->link = after.next;
            after.next = job;
            unlock(after, 0);
        }
    }

    // c에 걸린 잡이 전부 끝날 때까지 다른 잡을 도우면서 기다려요. 돌아온 뒤에는 c를 파괴해도 돼요.
    void wait(Counter& c) {
        while (c.pending.load(std::memory_order_acquire) != 0) {
            if (Job* job = find()) execute(job);
            else std::this_thread::yield();
        }
    }

    template <class F>
    void parallel_for(size_t count, size_t grain, F&& fn) {
        Counter c;
        for (size_t begin = 0; begin < count; begin += grain) {
            size_t end = std::min(count, begin + grain);
            run(c, [begin, end, &fn] { for (size_t i = begin; i < end; ++i) fn(i); });
        }
        wait(c);
    }

private:
    static int lock(Counter& c) {
        int v = c.pending.load(std::memory_order_relaxed);
        for (;;) {
            if (v & Counter::kLock) { std::this_thread::yield(); v = c.pending.load(std::memory_order_relaxed); continue; }
            if (c.pending.compare_exchange_weak(v, v | Counter::kLock, std::memory_order_acquire, std::memory_order_relaxed)) return v;
        }
    }
    static void unlock(Counter& c, int done) { c.pending.fetch_sub(Counter::kLock + done, std::memory_order_acq_rel); }

    Job* allocate() {
        if (registered())
            for (int tries = 0; tries < 8; ++tries) {
                Job* job = &pools_[t_index]->jobs[t_next++ & (kCapacity - 1)];
                if (!job->busy.load(std::memory_order_acquire)) { job->busy.store(true, std::memory_order_relaxed); return job; }
            }
        Job* job = new Job;
        job->heap = true;
        return job;
    }

    template <class F>
    Job* make(Counter& c, F&& fn) {
        using Fn = std::decay_t<F>;
        static_assert(sizeof(Fn) <= sizeof(Job::storage) && alignof(Fn) <= 16);
        Job* job = allocate();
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

    void submit(Job* job) {
        if (!registered() || !queues_[t_index]->push(job)) {
            std::lock_guard lock(inject_mutex_);
            inject_.push_back(job);
            injected_.fetch_add(1, std::memory_order_relaxed);
        }
        { std::lock_guard lock(sleep_mutex_); queued_.fetch_add(1, std::memory_order_relaxed); }
        wake_.notify_one();
    }

    Job* find() {
        bool mine = registered();
        Job* job = mine ? queues_[t_index]->pop() : nullptr;
        if (!job && injected_.load(std::memory_order_relaxed) > 0) {
            std::lock_guard lock(inject_mutex_);
            if (!inject_.empty()) { job = inject_.back(); inject_.pop_back(); injected_.fetch_sub(1, std::memory_order_relaxed); }
        }
        for (size_t i = mine ? 1 : 0; !job && i < queues_.size(); ++i)
            job = queues_[((mine ? t_index : 0) + i) % queues_.size()]->steal();
        if (job) queued_.fetch_sub(1, std::memory_order_relaxed);
        return job;
    }

    void execute(Job* job) {
        job->invoke(*job);
        Counter& c = *job->counter;
        if (job->heap) delete job;
        else job->busy.store(false, std::memory_order_release);
        Job* list = nullptr;
        if (lock(c) == 1) list = std::exchange(c.next, nullptr);
        unlock(c, 1);  // 여기가 c를 만지는 마지막 줄이에요
        while (list) { Job* rest = list->link; list->link = nullptr; submit(list); list = rest; }
    }

    void worker(unsigned index) {
        t_owner = this;
        t_index = index;
        while (running_.load(std::memory_order_relaxed)) {
            if (Job* job = find()) {
                execute(job);
                continue;
            }
            std::unique_lock lock(sleep_mutex_);
            wake_.wait(lock, [this] { return !running_.load(std::memory_order_relaxed) || queued_.load(std::memory_order_relaxed) > 0; });
        }
    }
};

}  // namespace js
