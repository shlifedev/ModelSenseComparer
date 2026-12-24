#include "job_system.hpp"
#include <atomic>
#include <chrono>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <string_view>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "BENCH TIMEOUT\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

using Clock = std::chrono::steady_clock;

static double ms_since(Clock::time_point t0) {
    return std::chrono::duration<double, std::milli>(Clock::now() - t0).count();
}

static uint64_t work(uint64_t x) {
    for (int i = 0; i < 64; ++i) {
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
    }
    return x;
}

int main(int argc, char** argv) {
    bool skip_fanout = (argc > 1 && std::string_view(argv[1]) == "--no-fanout");
    std::signal(SIGALRM, on_alarm);
    alarm(15);

    constexpr unsigned kWorkers = 8;
    js::JobSystem sys(kWorkers);

    // Warmup
    {
        std::atomic<uint64_t> sink{0};
        sys.parallel_for(10000, 100, [&](size_t i) {
            sink.fetch_add(work(i + 1), std::memory_order_relaxed);
        });
    }

    // 1. parallel_for (200k items, grain 100 -> 2000 jobs/round, within original's 4096 cap)
    {
        constexpr int kRounds = 80;
        std::vector<uint64_t> out(200000);
        auto t0 = Clock::now();
        for (int r = 0; r < kRounds; ++r) {
            sys.parallel_for(out.size(), 100, [&](size_t i) {
                out[i] = work(i + static_cast<size_t>(r));
            });
        }
        double elapsed = ms_since(t0);
        std::printf("parallel_for_200k_g100_x%d: %.2f ms (sink=%llu)\n",
                    kRounds, elapsed, static_cast<unsigned long long>(out[123]));
    }

    // 2. Empty/tiny jobs (scheduling overhead: 2000 jobs/round, 100 rounds)
    {
        constexpr int kRounds = 100;
        constexpr int kJobs = 2000;
        std::atomic<uint64_t> sum{0};
        auto t0 = Clock::now();
        for (int r = 0; r < kRounds; ++r) {
            js::Counter c;
            for (int j = 0; j < kJobs; ++j) {
                sys.run(c, [&sum, j] {
                    sum.fetch_add(static_cast<uint64_t>(j), std::memory_order_relaxed);
                });
            }
            sys.wait(c);
        }
        double elapsed = ms_since(t0);
        std::printf("tiny_jobs_2k_x%d: %.2f ms (%.0f jobs/s, sum=%llu)\n",
                    kRounds, elapsed, (kRounds * kJobs) / (elapsed / 1000.0),
                    static_cast<unsigned long long>(sum.load()));
    }

    // 3. Work-stealing fan-out (256 root jobs each spawning 7 child jobs = 2048 jobs/round)
    if (!skip_fanout) {
        constexpr int kRounds = 60;
        std::atomic<uint64_t> sum{0};
        auto t0 = Clock::now();
        for (int r = 0; r < kRounds; ++r) {
            js::Counter c;
            for (int i = 0; i < 256; ++i) {
                sys.run(c, [&sys, &c, &sum, i] {
                    for (int k = 0; k < 7; ++k) {
                        sys.run(c, [&sum, i, k] {
                            sum.fetch_add(work(static_cast<uint64_t>(i * 7 + k + 1)),
                                          std::memory_order_relaxed);
                        });
                    }
                });
            }
            sys.wait(c);
        }
        double elapsed = ms_since(t0);
        std::printf("fanout_2048_x%d: %.2f ms (sum=%llu)\n",
                    kRounds, elapsed, static_cast<unsigned long long>(sum.load() & 0xffff));
    }

    return 0;
}
