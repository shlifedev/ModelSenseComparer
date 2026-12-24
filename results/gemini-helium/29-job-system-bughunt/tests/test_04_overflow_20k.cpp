#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (lost jobs / hang from deque or pool overflow)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(4);

    // 1. Push 20,000 jobs in a tight burst on main thread (exceeds kCapacity = 4096).
    {
        js::JobSystem sys(4);
        constexpr int kCount = 20000;
        std::vector<std::atomic<int>> hits(kCount);
        for (auto& h : hits) h.store(0, std::memory_order_relaxed);

        js::Counter c;
        for (int i = 0; i < kCount; ++i) {
            sys.run(c, [&hits, i] {
                hits[i].fetch_add(1, std::memory_order_relaxed);
            });
        }
        sys.wait(c);

        int missing = 0, dup = 0;
        for (int i = 0; i < kCount; ++i) {
            int h = hits[i].load(std::memory_order_relaxed);
            if (h == 0) ++missing;
            else if (h > 1) ++dup;
        }
        if (missing || dup) {
            std::fprintf(stderr, "Burst 20k failed: missing=%d dup=%d\n", missing, dup);
            return 1;
        }
    }

    // 2. Pool overwrite test WITHOUT overflowing the deque:
    //    Attach a `then` continuation on `after` (while gated), then run 6,000 filler jobs
    //    in small batches of 64. Original reuses the continuation's Pool slot and corrupts it!
    {
        js::JobSystem sys(2);
        std::atomic<bool> gate{false};
        std::atomic<int> cont_ran{0};

        js::Counter after, cont_c;
        sys.run(after, [&gate] {
            while (!gate.load(std::memory_order_acquire)) {
                std::this_thread::yield();
            }
        });
        int magic = 0x5A17BEEF;
        sys.then(after, cont_c, [&cont_ran, magic] {
            if (magic == 0x5A17BEEF) {
                cont_ran.fetch_add(1, std::memory_order_relaxed);
            }
        });

        std::atomic<int> filler_sum{0};
        for (int batch = 0; batch < 100; ++batch) {
            js::Counter fc;
            for (int i = 0; i < 64; ++i) {
                sys.run(fc, [&filler_sum] {
                    filler_sum.fetch_add(1, std::memory_order_relaxed);
                });
            }
            sys.wait(fc);
        }
        gate.store(true, std::memory_order_release);
        sys.wait(after);
        sys.wait(cont_c);

        if (filler_sum.load() != 6400 || cont_ran.load() != 1) {
            std::fprintf(stderr, "Pool overwrite test failed: filler=%d cont=%d\n",
                         filler_sum.load(), cont_ran.load());
            return 1;
        }
    }

    // 3. StealDeque direct overflow (push 10,000 before popping).
    {
        js::StealDeque<16> dq;
        constexpr int kN = 10000;
        std::vector<js::Job> jobs(kN);
        for (int i = 0; i < kN; ++i) {
            jobs[i].counter = reinterpret_cast<js::Counter*>(static_cast<uintptr_t>(i + 1));
            dq.push(&jobs[i]);
        }
        for (int i = kN - 1; i >= 0; --i) {
            js::Job* j = dq.pop();
            if (!j || reinterpret_cast<uintptr_t>(j->counter) != static_cast<uintptr_t>(i + 1)) {
                std::fprintf(stderr, "StealDeque direct grow mismatch at %d\n", i);
                return 1;
            }
        }
        if (dq.pop() != nullptr) {
            std::fprintf(stderr, "StealDeque not empty after popping all\n");
            return 1;
        }
    }

    std::printf("PASS test_04_overflow_20k\n");
    return 0;
}
