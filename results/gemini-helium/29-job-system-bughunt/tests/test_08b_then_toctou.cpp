#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <thread>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (then() TOCTOU lost continuation)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(5);

    // Specifically isolate Bug #11: TOCTOU race with only ONE then() call per Counter.
    js::JobSystem sys(4);
    for (int iter = 0; iter < 15000; ++iter) {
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

    std::printf("PASS test_08b_then_toctou\n");
    return 0;
}
