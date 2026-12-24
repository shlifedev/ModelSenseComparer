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
    std::atomic<int> pending{0};
    std::atomic<Job*> next{nullptr};  // pending이 0이 되면 실행할 후속 잡
};

struct alignas(64) Job {
    void (*invoke)(Job&) = nullptr;
    Counter* counter = nullptr;
    alignas(16) std::byte storage[112];
};

// 주인 스레드만 push/pop을 부르고, 다른 스레드는 steal만 불러요.
template <size_t N>
class StealDeque {
    static_assert((N & (N - 1)) == 0);
    std::atomic<int64_t> top_{0};
    std::atomic<int64_t> bottom_{0};
    Job* slots_[N] = {};

public:
    void push(Job* job) {
        int64_t b = bottom_.load(std::memory_order_relaxed);
        slots_[b & (N - 1)] = job;
        bottom_.store(b + 1, std::memory_order_relaxed);
    }

    Job* pop() {
        int64_t b = bottom_.load(std::memory_order_relaxed) - 1;
        bottom_.store(b, std::memory_order_relaxed);
        std::atomic_thread_fence(std::memory_order_acq_rel);
        int64_t t = top_.load(std::memory_order_relaxed);
        if (t > b) {
            bottom_.store(b + 1, std::memory_order_relaxed);
            return nullptr;
        }
        Job* job = slots_[b & (N - 1)];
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
        if (!top_.compare_exchange_strong(t, t + 1, std::memory_order_seq_cst, std::memory_order_relaxed))
            return nullptr;
        return slots_[t & (N - 1)];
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

    static inline thread_local unsigned t_index = 0;  // 0번은 메인 스레드
    static inline thread_local uint32_t t_next = 0;

public:
    explicit JobSystem(unsigned workers = std::max(1u, std::thread::hardware_concurrency() - 1)) {
        for (unsigned i = 0; i <= workers; ++i) {
            queues_.push_back(std::make_unique<StealDeque<kCapacity>>());
            pools_.push_back(std::make_unique<Pool>());
        }
        for (unsigned i = 1; i <= workers; ++i) threads_.emplace_back([this, i] { worker(i); });
    }

    // 소멸 전에 모든 Counter를 wait했다고 가정해요.
    ~JobSystem() {
        running_.store(false);
        wake_.notify_all();
        for (auto& t : threads_) t.join();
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
        if (after.pending.load(std::memory_order_acquire) == 0)
            submit(job);
        else
            after.next.store(job, std::memory_order_release);
    }

    // c에 걸린 잡이 전부 끝날 때까지 다른 잡을 도우면서 기다려요. 돌아온 뒤에는 c를 파괴해도 돼요.
    void wait(Counter& c) {
        while (c.pending.load(std::memory_order_relaxed) != 0) {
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
    template <class F>
    Job* make(Counter& c, F&& fn) {
        using Fn = std::decay_t<F>;
        static_assert(sizeof(Fn) <= sizeof(Job::storage) && alignof(Fn) <= 16);
        Job* job = &pools_[t_index]->jobs[t_next++ & (kCapacity - 1)];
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
        queues_[t_index]->push(job);
        queued_.fetch_add(1, std::memory_order_relaxed);
        wake_.notify_one();
    }

    Job* find() {
        Job* job = queues_[t_index]->pop();
        for (size_t i = 1; !job && i < queues_.size(); ++i)
            job = queues_[(t_index + i) % queues_.size()]->steal();
        if (job) queued_.fetch_sub(1, std::memory_order_relaxed);
        return job;
    }

    void execute(Job* job) {
        job->invoke(*job);
        Counter* c = job->counter;
        if (c->pending.fetch_sub(1, std::memory_order_relaxed) == 1) {
            if (Job* next = c->next.exchange(nullptr, std::memory_order_acquire)) submit(next);
        }
    }

    void worker(unsigned index) {
        t_index = index;
        while (running_.load(std::memory_order_relaxed)) {
            if (Job* job = find()) {
                execute(job);
                continue;
            }
            std::unique_lock lock(sleep_mutex_);
            if (queued_.load(std::memory_order_relaxed) == 0) wake_.wait(lock);
        }
    }
};

}  // namespace js
