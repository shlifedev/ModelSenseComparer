#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <memory>
#include <unistd.h>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(10);

    // Use 8 workers and 8 jobs per Counter so worker threads frequently finish
    // the last fetch_sub(1) while the caller returns from wait(*c) and deletes `c`.
    // Original reads/writes c->next.exchange() AFTER c->pending drops to 0 (heap-use-after-free).
    js::JobSystem sys(8);
    constexpr int kJobsPerCounter = 8;
    for (int i = 0; i < 15000; ++i) {
        auto c = std::make_unique<js::Counter>();
        std::atomic<int> v{0};
        for (int j = 0; j < kJobsPerCounter; ++j) {
            sys.run(*c, [&v] { v.fetch_add(1, std::memory_order_relaxed); });
        }
        sys.wait(*c);
        c.reset();
        if (v.load(std::memory_order_relaxed) != kJobsPerCounter) {
            std::fprintf(stderr, "Jobs did not finish before wait() returned\n");
            return 1;
        }
    }

    std::printf("PASS test_09_counter_uaf\n");
    return 0;
}
