#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

struct alignas(64) Slot {
    uint64_t a = 0;
    uint64_t b = 0;
    uint64_t c = 0;
    uint64_t d = 0;
};

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(10);

    js::JobSystem sys(4);
    constexpr int kSlots = 64;
    constexpr int kFrames = 400;
    std::vector<Slot> slots(kSlots);

    for (uint64_t frame = 1; frame <= kFrames; ++frame) {
        js::Counter c;
        for (int i = 0; i < kSlots; ++i) {
            sys.run(c, [&slots, i, frame] {
                uint64_t v = frame * 1000 + static_cast<uint64_t>(i);
                slots[i].a = v;
                slots[i].b = v ^ 0xA5A5A5A5A5A5A5A5ULL;
                slots[i].c = v * 3 + 7;
                slots[i].d = ~v;
            });
        }
        sys.wait(c);
        for (int i = 0; i < kSlots; ++i) {
            uint64_t v = frame * 1000 + static_cast<uint64_t>(i);
            if (slots[i].a != v ||
                slots[i].b != (v ^ 0xA5A5A5A5A5A5A5A5ULL) ||
                slots[i].c != (v * 3 + 7) ||
                slots[i].d != ~v) {
                std::fprintf(stderr, "Stale/torn read at frame=%llu slot=%d\n",
                             static_cast<unsigned long long>(frame), i);
                return 1;
            }
        }
    }

    std::printf("PASS test_01_wait_visibility\n");
    return 0;
}
