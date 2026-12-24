#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <thread>
#include <unistd.h>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (~JobSystem() deadlocked on lost wakeup)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(4);

    // Rapidly construct and destroy JobSystem while workers race to sleep.
    // On original, ~JobSystem sets running_=false without holding sleep_mutex_,
    // causing workers between find() and wake_.wait() to sleep forever.
    for (int i = 0; i < 500; ++i) {
        js::JobSystem sys(8);
        if (i % 2 == 0) {
            js::Counter c;
            std::atomic<int> x{0};
            sys.run(c, [&x] { x.fetch_add(1, std::memory_order_relaxed); });
            sys.wait(c);
        }
        // Destructor joins all 8 workers.
    }

    std::printf("PASS test_06_shutdown_hang\n");
    return 0;
}
