#include "job_system.hpp"
#include <atomic>
#include <chrono>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <thread>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (lost wakeup: workers sleeping with queued job)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

static void spin_delay(int iters) {
    for (int k = 0; k < iters; ++k) {
#if defined(__GNUC__) || defined(__clang__)
        asm volatile("" : "+r"(k));
#endif
    }
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(10);

    // 1. Exercise constructing-thread (StealDeque owner 0) -> genuinely sleeping worker wakeup.
    {
        js::JobSystem sys(1);
        std::vector<std::unique_ptr<js::Counter>> counters;
        counters.reserve(60);
        for (int r = 0; r < 60; ++r) {
            std::this_thread::sleep_for(std::chrono::microseconds(250));
            auto c = std::make_unique<js::Counter>();
            std::atomic<bool> done{false};
            sys.run(*c, [&] { done.store(true, std::memory_order_release); });
            auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(300);
            while (!done.load(std::memory_order_acquire)) {
                if (std::chrono::steady_clock::now() > deadline) {
                    std::fprintf(stderr, "Lost wakeup on owner-0 path at round %d\n", r);
                    _exit(1);
                }
                std::this_thread::yield();
            }
            counters.push_back(std::move(c));
        }
        for (auto& c : counters) sys.wait(*c);
    }

    // 2. Keep all Counters alive across the test so Bug #13 (Counter UAF) does not mask Bug #10.
    //    Wait on an atomic flag (NOT sys.wait) so ONLY the worker thread can execute the job.
    //    Each instance has 1 producer thread and 1 worker thread (no Bug #8 collision).
    constexpr int kInstances = 16;
#if defined(__has_feature)
#if __has_feature(thread_sanitizer) || __has_feature(address_sanitizer)
    constexpr int kRounds = 2000;
#else
    constexpr int kRounds = 20000;
#endif
#else
    constexpr int kRounds = 20000;
#endif

    std::atomic<bool> failed{false};
    auto run_one = [&](int id) {
        std::vector<std::unique_ptr<js::Counter>> counters;
        counters.reserve(kRounds);
        js::JobSystem sys(1);

        for (int r = 0; r < kRounds && !failed.load(std::memory_order_relaxed); ++r) {
            auto c = std::make_unique<js::Counter>();
            std::atomic<bool> done{false};
            int delay = 200 + ((r * 19 + id * 37) % 1000);
            spin_delay(delay);
            sys.run(*c, [&] { done.store(true, std::memory_order_release); });
            auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(150);
            int spin = 0;
            while (!done.load(std::memory_order_acquire)) {
                if (++spin > 200) {
                    if (std::chrono::steady_clock::now() > deadline) {
                        failed.store(true, std::memory_order_relaxed);
                        std::fprintf(stderr, "Lost wakeup in instance %d at round %d (delay=%d)\n",
                                     id, r, delay);
                        _exit(1);
                    }
                    std::this_thread::yield();
                }
            }
            counters.push_back(std::move(c));
        }
        for (auto& c : counters) sys.wait(*c);
    };

    std::vector<std::thread> ts;
    for (int i = 0; i < kInstances; ++i) {
        ts.emplace_back(run_one, i);
    }
    for (auto& t : ts) {
        t.join();
    }

    std::printf("PASS test_07_lost_wakeup\n");
    return 0;
}
