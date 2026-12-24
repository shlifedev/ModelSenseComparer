#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (pool overwrite hung or lost continuation)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(4);

    // Specifically isolate Pool slot overwrite (Bug #7) WITHOUT overflowing StealDeque.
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
        std::fprintf(stderr, "Pool overwrite failed: filler=%d cont=%d\n",
                     filler_sum.load(), cont_ran.load());
        return 1;
    }

    std::printf("PASS test_04b_pool_overwrite\n");
    return 0;
}
