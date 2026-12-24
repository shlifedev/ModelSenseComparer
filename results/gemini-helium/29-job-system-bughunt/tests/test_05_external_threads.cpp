#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <thread>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (external thread race / hang)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(10);

    // 1. Multiple external threads + main thread concurrently calling run/wait/parallel_for.
    {
        js::JobSystem sys(4);
        constexpr int kExtThreads = 4;
        constexpr int kRounds = 50;
        constexpr int kJobsPerRound = 40;
        std::atomic<int> total{0};

        auto workload = [&](int tid) {
            for (int r = 0; r < kRounds; ++r) {
                js::Counter c;
                std::vector<std::atomic<int>> local_hits(kJobsPerRound);
                for (auto& h : local_hits) h.store(0, std::memory_order_relaxed);
                for (int j = 0; j < kJobsPerRound; ++j) {
                    sys.run(c, [&local_hits, &total, j, tid] {
                        (void)tid;
                        local_hits[j].fetch_add(1, std::memory_order_relaxed);
                        total.fetch_add(1, std::memory_order_relaxed);
                    });
                }
                sys.wait(c);
                for (int j = 0; j < kJobsPerRound; ++j) {
                    if (local_hits[j].load(std::memory_order_relaxed) != 1) {
                        std::fprintf(stderr, "External thread job error tid=%d r=%d j=%d val=%d\n",
                                     tid, r, j, local_hits[j].load());
                        _exit(1);
                    }
                }
                sys.parallel_for(20, 4, [&](size_t) {
                    total.fetch_add(1, std::memory_order_relaxed);
                });
            }
        };

        std::vector<std::thread> threads;
        for (int t = 1; t <= kExtThreads; ++t) {
            threads.emplace_back(workload, t);
        }
        workload(0);
        for (auto& th : threads) {
            th.join();
        }

        int expected = (kExtThreads + 1) * kRounds * (kJobsPerRound + 20);
        if (total.load() != expected) {
            std::fprintf(stderr, "Total mismatch: got=%d expected=%d\n", total.load(), expected);
            return 1;
        }
    }

    // 2. Nested JobSystem on worker thread (smaller worker count catches stale static t_index OOB).
    {
        js::JobSystem outer(6);
        std::atomic<int> nested_sum{0};
        js::Counter c;
        for (int i = 0; i < 12; ++i) {
            outer.run(c, [&nested_sum] {
                js::JobSystem inner(1);
                js::Counter ic;
                for (int k = 0; k < 10; ++k) {
                    inner.run(ic, [&nested_sum] {
                        nested_sum.fetch_add(1, std::memory_order_relaxed);
                    });
                }
                inner.wait(ic);
            });
        }
        outer.wait(c);
        if (nested_sum.load() != 120) {
            std::fprintf(stderr, "Nested JobSystem mismatch: got=%d\n", nested_sum.load());
            return 1;
        }
    }

    // 3. Short-lived external threads pushing without calling wait().
    {
        js::JobSystem sys(2);
        js::Counter c;
        std::atomic<int> done{0};
        std::vector<std::thread> threads;
        for (int t = 0; t < 16; ++t) {
            threads.emplace_back([&sys, &c, &done] {
                for (int i = 0; i < 10; ++i) {
                    sys.run(c, [&done] { done.fetch_add(1, std::memory_order_relaxed); });
                }
            });
        }
        for (auto& th : threads) th.join();
        sys.wait(c);
        if (done.load() != 160) {
            std::fprintf(stderr, "Short-lived external threads mismatch: got=%d\n", done.load());
            return 1;
        }
    }

    std::printf("PASS test_05_external_threads\n");
    return 0;
}
