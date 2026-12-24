#include "job_system.hpp"
#include <atomic>
#include <chrono>
#include <csignal>
#include <cstdio>
#include <thread>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (then() lost or overwritten continuation)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(4);

    js::JobSystem sys(4);

    // 1. Multiple then() continuations attached to the same `after` Counter.
    {
        std::atomic<bool> gate{false};
        std::atomic<int> after_done{0};
        constexpr int kConts = 16;
        std::vector<std::atomic<int>> hits(kConts);
        for (auto& h : hits) h.store(0, std::memory_order_relaxed);
        std::atomic<bool> saw_before_after{false};

        js::Counter after, cont_c;
        sys.run(after, [&] {
            while (!gate.load(std::memory_order_acquire)) {
                std::this_thread::yield();
            }
            after_done.store(1, std::memory_order_relaxed);
        });
        for (int i = 0; i < kConts; ++i) {
            sys.then(after, cont_c, [&, i] {
                if (after_done.load(std::memory_order_relaxed) != 1) {
                    saw_before_after.store(true, std::memory_order_relaxed);
                }
                hits[i].fetch_add(1, std::memory_order_relaxed);
            });
        }
        gate.store(true, std::memory_order_release);
        sys.wait(after);
        sys.wait(cont_c);

        if (saw_before_after.load()) {
            std::fprintf(stderr, "Continuation ran before `after` finished (visibility bug)\n");
            return 1;
        }
        for (int i = 0; i < kConts; ++i) {
            if (hits[i].load() != 1) {
                std::fprintf(stderr, "Multiple then() error: cont %d ran %d times\n", i, hits[i].load());
                return 1;
            }
        }
    }

    // 2. TOCTOU race between then() checking after.pending and execute() finishing `after`.
    {
        for (int iter = 0; iter < 4000; ++iter) {
            int data = 0;
            int seen = 0;
            js::Counter after, cont_c;
            sys.run(after, [&data] { data = 42; });
            sys.then(after, cont_c, [&data, &seen] { seen = data; });
            sys.wait(after);
            sys.wait(cont_c);
            if (seen != 42) {
                std::fprintf(stderr, "then() TOCTOU visibility error at iter=%d seen=%d\n", iter, seen);
                return 1;
            }
        }
    }

    // 3. Chained then(): a -> b (x4) -> c, plus Counter reuse across frames.
    {
        js::Counter a, b, c;
        for (int frame = 1; frame <= 20; ++frame) {
            int val = 0;
            std::atomic<int> b_sum{0};
            int c_seen = 0;
            sys.run(a, [&val, frame] { val = frame * 10; });
            for (int k = 0; k < 4; ++k) {
                sys.then(a, b, [&val, &b_sum] {
                    b_sum.fetch_add(val, std::memory_order_relaxed);
                });
            }
            sys.then(b, c, [&b_sum, &c_seen] {
                c_seen = b_sum.load(std::memory_order_relaxed);
            });
            sys.wait(a);
            sys.wait(b);
            sys.wait(c);
            if (c_seen != frame * 40) {
                std::fprintf(stderr, "Chained/reused then() error at frame=%d got=%d expected=%d\n",
                             frame, c_seen, frame * 40);
                return 1;
            }
        }
    }

    // 4. then() called on an already-complete Counter.
    {
        js::Counter done_c, next_c;
        int ran = 0;
        sys.then(done_c, next_c, [&ran] { ran = 1; });
        sys.wait(next_c);
        if (ran != 1) {
            std::fprintf(stderr, "then() on completed Counter did not run\n");
            return 1;
        }
    }

    std::printf("PASS test_08_then_bugs\n");
    return 0;
}
