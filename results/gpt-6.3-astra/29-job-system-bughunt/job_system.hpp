// job_system.hpp : C++20
#pragma once
#include <algorithm>
#include <atomic>
#include <cstddef>
#include <exception>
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
class JobSystem;

namespace detail {

// Only protects a few pointer/count updates. Never run user code under this lock.
class Gate {
    std::atomic_flag held_ = ATOMIC_FLAG_INIT;
public:
    bool try_lock() noexcept {
        return !held_.test(std::memory_order_relaxed) &&
               !held_.test_and_set(std::memory_order_acquire);
    }
    void lock() noexcept {
        for (unsigned n = 0; !try_lock(); ++n)
            if (n >= 32) std::this_thread::yield();
    }
    void unlock() noexcept { held_.clear(std::memory_order_release); }
};

} // namespace detail

struct Counter {
    std::atomic<int> pending{0};
    std::atomic<Job*> next{nullptr};  // pending이 0이 되면 실행할 후속 잡
    detail::Gate gate{};
    std::size_t excess = 0;          // Keep the public int saturated above INT_MAX.
    Job* first_self = nullptr;
    Job* last_self = nullptr;
    std::exception_ptr error{};
};

struct alignas(64) Job {
    void (*invoke)(Job&) = nullptr;
    Counter* counter = nullptr;
    alignas(16) std::byte storage[112];
    Job* prev = nullptr;
    Job* next = nullptr;
    JobSystem* target = nullptr;
    std::atomic<bool> busy{false};
};

// Only the owner changes bottom_. All removal (including the last item)
// is serialized for this deque. The common push does not take the gate.
template <std::size_t N>
class alignas(64) StealDeque {
    static_assert(N && (N & (N - 1)) == 0);
    detail::Gate gate_;
    std::atomic<std::size_t> top_{0};
    std::atomic<bool> spill_{false};
    Job* front_ = nullptr;
    Job* back_ = nullptr;
    alignas(64) std::atomic<std::size_t> bottom_{0};
    Job* slots_[N]{};

public:
    void push(Job* job) noexcept {
        const auto b = bottom_.load(std::memory_order_relaxed);
        if (!spill_.load(std::memory_order_relaxed) &&
            b - top_.load(std::memory_order_acquire) < N) {
            slots_[b % N] = job;
            bottom_.store(b + 1, std::memory_order_release);
        } else inject(job);
    }

    // Also used by arbitrary external producers, who never write bottom_.
    void inject(Job* job) noexcept {
        std::lock_guard lock(gate_);
        job->next = nullptr;
        job->prev = back_;
        if (back_) back_->next = job;
        else front_ = job;
        back_ = job;
        spill_.store(true, std::memory_order_relaxed);
    }

    bool empty_hint() const noexcept {
        return top_.load(std::memory_order_relaxed) == bottom_.load(std::memory_order_relaxed) &&
               !spill_.load(std::memory_order_relaxed);
    }

    Job* pop() noexcept {
        if (empty_hint()) return nullptr;
        std::lock_guard lock(gate_);
        if (Job* job = back_) {
            back_ = job->prev;
            if (back_) back_->next = nullptr;
            else {
                front_ = nullptr;
                spill_.store(false, std::memory_order_relaxed);
            }
            return job;
        }
        const auto b = bottom_.load(std::memory_order_relaxed);
        if (top_.load(std::memory_order_relaxed) == b) return nullptr;
        bottom_.store(b - 1, std::memory_order_relaxed);
        return slots_[(b - 1) % N];
    }

    Job* steal() noexcept {
        if (empty_hint() || !gate_.try_lock()) return nullptr;
        std::lock_guard lock(gate_, std::adopt_lock);
        const auto t = top_.load(std::memory_order_relaxed);
        if (t != bottom_.load(std::memory_order_acquire)) {
            Job* job = slots_[t % N];
            top_.store(t + 1, std::memory_order_release);
            return job;
        }
        Job* job = front_;
        if (!job) return nullptr;
        front_ = job->next;
        if (front_) front_->prev = nullptr;
        else {
            back_ = nullptr;
            spill_.store(false, std::memory_order_relaxed);
        }
        return job;
    }
};

class JobSystem {
    static constexpr std::size_t kCapacity = 4096;
    struct Queue : StealDeque<kCapacity> {
        alignas(64) std::size_t cursor = 0;
        Job pool[kCapacity];
        Job* take() {
            Job& j = pool[cursor++ % kCapacity];
            if (!j.busy.load(std::memory_order_acquire)) {
                j.busy.store(true, std::memory_order_relaxed);
                return &j;
            }
            return new Job;
        }
    };
    static constexpr std::size_t stopped = std::numeric_limits<std::size_t>::max();
    static inline thread_local JobSystem* t_system = nullptr;
    static inline thread_local std::size_t t_index = 0;
    // Keep the creator's identity alive even if its OS thread id is reused.
    struct Identity {};
    static inline thread_local std::shared_ptr<Identity> identity_;
    const std::shared_ptr<Identity> owner_ =
        identity_ ? identity_ : (identity_ = std::make_shared<Identity>());
    std::vector<std::unique_ptr<Queue>> queues_;
    std::vector<std::thread> threads_;
    alignas(64) std::atomic<std::size_t> ready_{0};

    static unsigned default_workers() noexcept {
        unsigned n = std::thread::hardware_concurrency();
        return n > 1 ? n - 1 : 1;
    }

    void stop() noexcept {
        ready_.store(stopped, std::memory_order_relaxed);
        ready_.notify_all();
        for (auto& t : threads_) t.join();
    }

public:
    explicit JobSystem(unsigned workers = default_workers()) {
        queues_.push_back(std::make_unique<Queue>());
        for (unsigned i = 0; i < workers; ++i)
            queues_.push_back(std::make_unique<Queue>());
        threads_.reserve(workers);
        try {
            for (unsigned i = 0; i < workers; ++i)
                threads_.emplace_back([this, i] { worker(i + 1); });
        } catch (...) {
            stop();
            throw;
        }
    }

    // 소멸 전에 모든 Counter를 wait했다고 가정해요.
    ~JobSystem() { stop(); }

    // 잡 하나를 넣어요. 어느 스레드에서 불러도 되고, 개수 제한은 없어요.
    template <class F>
    void run(Counter& c, F&& fn) {
        Job* job = make(c, std::forward<F>(fn));
        add(c);
        submit(job);
    }

    // after가 끝나면 fn을 실행해요. 같은 after에 여러 번 걸어도 돼요.
    template <class F>
    void then(Counter& after, Counter& c, F&& fn) {
        Job* job = make(c, std::forward<F>(fn));
        if (&after != &c) add(c);
        {
            std::lock_guard lock(after.gate);
            if (after.pending.load(std::memory_order_relaxed) != 0) {
                if (&after == &c) {
                    // Transfer the final pending token to each self continuation in turn.
                    job->next = nullptr;
                    if (after.last_self) after.last_self->next = job;
                    else after.first_self = job;
                    after.last_self = job;
                } else {
                    job->next = after.next.load(std::memory_order_relaxed);
                    after.next.store(job, std::memory_order_relaxed);
                }
                return;
            }
            if (&after == &c) c.pending.store(1, std::memory_order_relaxed);
        }
        submit(job);
    }

    // c에 걸린 잡이 전부 끝날 때까지 다른 잡을 도우면서 기다려요. 돌아온 뒤에는 c를 파괴해도 돼요.
    void wait(Counter& c) {
        for (;;) {
            if (c.pending.load(std::memory_order_acquire) == 0) {
                // The last finisher must have released the gate before c can die.
                std::exception_ptr error;
                {
                    std::lock_guard lock(c.gate);
                    if (c.pending.load(std::memory_order_relaxed) != 0) continue;
                    error = std::move(c.error);
                }
                if (error) std::rethrow_exception(error);
                return;
            }
            if (Job* job = find()) execute(job);
            else std::this_thread::yield();
        }
    }

    template <class F>
    void parallel_for(std::size_t count, std::size_t grain, F&& fn) {
        Counter c;
        if (grain == 0) grain = 1;
        try {
            for (std::size_t begin = 0; begin < count;) {
                const std::size_t end = begin + std::min(grain, count - begin);
                run(c, [begin, end, &fn] { for (std::size_t i = begin; i < end; ++i) fn(i); });
                begin = end;
            }
        } catch (...) {
            wait(c);
            throw;
        }
        wait(c);
    }

private:
    template <class F>
    Job* make(Counter& c, F&& fn) {
        using Fn = std::decay_t<F>;
        static_assert(sizeof(Fn) <= sizeof(Job::storage) && alignof(Fn) <= 16);
        const auto i = index();
        Job* job = i < queues_.size() ? queues_[i]->take() : new Job;
        try {
            ::new (static_cast<void*>(job->storage)) Fn(std::forward<F>(fn));
        } catch (...) {
            recycle(job);
            throw;
        }
        job->invoke = [](Job& j) {
            Fn* f = std::launder(reinterpret_cast<Fn*>(j.storage));
            struct Destroy {
                Fn* fn;
                ~Destroy() { fn->~Fn(); }
            } cleanup{f};
            (*f)();
        };
        job->counter = &c;
        job->target = this;
        return job;
    }

    static void recycle(Job* job) noexcept {
        if (job->busy.load(std::memory_order_relaxed))
            job->busy.store(false, std::memory_order_release);
        else delete job;
    }

    static void add(Counter& c) noexcept {
        std::lock_guard lock(c.gate);
        const int n = c.pending.load(std::memory_order_relaxed);
        if (n == std::numeric_limits<int>::max()) ++c.excess;
        else c.pending.store(n + 1, std::memory_order_relaxed);
    }

    std::size_t index() const noexcept {
        if (t_system == this) return t_index;
        return owner_ == identity_ ? 0 : queues_.size();
    }

    void submit(Job* job) noexcept {
        auto i = index();
        // Reserve before publication. A woken worker retries until the node is visible.
        auto n = ready_.fetch_add(1, std::memory_order_relaxed);
        if (n < threads_.size()) ready_.notify_one();
        if (i == queues_.size()) queues_[0]->inject(job);
        else queues_[i]->push(job);
    }

    Job* find() noexcept {
        const auto i = index();
        const bool external = i == queues_.size();
        Job* job = external ? nullptr : queues_[i]->pop();
        for (std::size_t n = external ? 0 : 1; !job && n < queues_.size(); ++n)
            job = queues_[(i + n) % queues_.size()]->steal();
        if (job) ready_.fetch_sub(1, std::memory_order_relaxed);
        return job;
    }

    static Job* complete(Counter& c) noexcept {
        std::lock_guard lock(c.gate);
        if (c.excess) {
            --c.excess;
            return nullptr;
        }
        const int n = c.pending.load(std::memory_order_relaxed);
        if (n > 1) {
            c.pending.store(n - 1, std::memory_order_relaxed);
            return nullptr;
        }
        if (Job* job = c.first_self) {
            c.first_self = job->next;
            if (!c.first_self) c.last_self = nullptr;
            job->next = nullptr;
            return job;
        }
        Job* list = c.next.exchange(nullptr, std::memory_order_relaxed);
        c.pending.store(0, std::memory_order_release);
        return list;
    }

    static void execute(Job* job) noexcept {
        Counter& c = *job->counter;
        try {
            job->invoke(*job);
        } catch (...) {
            std::lock_guard lock(c.gate);
            if (!c.error) c.error = std::current_exception();
        }
        recycle(job);
        Job* next = complete(c);
        while (next) {
            Job* following = next->next;
            next->target->submit(next);
            next = following;
        }
    }

    void worker(std::size_t i) noexcept {
        t_system = this;
        t_index = i;
        for (;;) {
            const auto n = ready_.load(std::memory_order_relaxed);
            if (n == stopped) break;
            if (n == 0) ready_.wait(0, std::memory_order_relaxed);
            else if (Job* job = find()) execute(job);
        }
    }
};

} // namespace js
