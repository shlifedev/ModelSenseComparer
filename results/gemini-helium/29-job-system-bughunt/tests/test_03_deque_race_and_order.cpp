#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <thread>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(10);

    // Small capacity (4) + spinning thieves + tight push/pop bursts of 1..4 items
    // forces constant wraparound and races between push/pop/steal:
    // - push() missing release ordering on bottom_
    // - pop() missing release ordering on bottom_
    // - steal() reading slots_ after CAS
    // - non-atomic slots_ speculative read data race
    constexpr int kJobs = 20000;
    constexpr int kThieves = 4;

    js::StealDeque<4> deque;
    std::vector<js::Job> jobs(kJobs);
    std::vector<std::atomic<int>> seen(kJobs);
    for (int i = 0; i < kJobs; ++i) {
        jobs[i].invoke = nullptr;
        jobs[i].counter = nullptr;
        seen[i].store(0, std::memory_order_relaxed);
    }

    std::atomic<bool> start{false};
    std::atomic<bool> done{false};
    std::atomic<int> consumed{0};
    std::atomic<bool> bad_payload{false};

    auto record = [&](js::Job* j) {
        if (!j) {
            bad_payload.store(true, std::memory_order_relaxed);
            return;
        }
        uintptr_t v = reinterpret_cast<uintptr_t>(j->counter);
        if (v < 1 || v > kJobs) {
            bad_payload.store(true, std::memory_order_relaxed);
            return;
        }
        int idx = static_cast<int>(v - 1);
        seen[idx].fetch_add(1, std::memory_order_relaxed);
        consumed.fetch_add(1, std::memory_order_relaxed);
    };

    std::vector<std::thread> thieves;
    for (int t = 0; t < kThieves; ++t) {
        thieves.emplace_back([&] {
            while (!start.load(std::memory_order_acquire)) {}
            while (!done.load(std::memory_order_acquire) ||
                   consumed.load(std::memory_order_relaxed) < kJobs) {
                if (js::Job* j = deque.steal()) {
                    record(j);
                }
            }
        });
    }

    start.store(true, std::memory_order_release);
    int next_push = 0;
    while (next_push < kJobs) {
        int burst = std::min(4, kJobs - next_push);
        for (int i = 0; i < burst; ++i) {
            // Write payload right before push() to catch missing release/acquire ordering.
            jobs[next_push].counter =
                reinterpret_cast<js::Counter*>(static_cast<uintptr_t>(next_push + 1));
            deque.push(&jobs[next_push]);
            ++next_push;
        }
        while (js::Job* j = deque.pop()) {
            record(j);
        }
    }
    done.store(true, std::memory_order_release);
    for (auto& th : thieves) {
        th.join();
    }

    if (bad_payload.load()) {
        std::fprintf(stderr, "Corrupted job payload detected\n");
        return 1;
    }
    int dups = 0, lost = 0;
    for (int i = 0; i < kJobs; ++i) {
        int c = seen[i].load();
        if (c == 0) ++lost;
        else if (c > 1) ++dups;
    }
    if (dups != 0 || lost != 0) {
        std::fprintf(stderr, "Deque integrity error: lost=%d dups=%d\n", lost, dups);
        return 1;
    }

    std::printf("PASS test_03_deque_race_and_order\n");
    return 0;
}
