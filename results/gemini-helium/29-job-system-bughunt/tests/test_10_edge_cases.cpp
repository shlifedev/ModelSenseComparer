#include "job_system.hpp"
#include <atomic>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <limits>
#include <memory>
#include <type_traits>
#include <unistd.h>
#include <vector>

static void on_alarm(int) {
    const char msg[] = "TIMEOUT (edge case infinite loop or hang)\n";
    (void)!write(STDERR_FILENO, msg, sizeof(msg) - 1);
    _exit(2);
}

struct alignas(16) MaxPayload {
    // Capture of MaxPayload (96B) + &out_mp (8B) = 112B (with 8B tail padding for alignas(16)),
    // matching sizeof(Job::storage) == 112 and alignof(Fn) == 16 exactly.
    std::byte bytes[96];
    int tag() const { return static_cast<int>(bytes[0]); }
};

int main() {
    std::signal(SIGALRM, on_alarm);
    alarm(6);

    // Public layout/signature checks.
    static_assert(sizeof(js::Job) == 128);
    static_assert(sizeof(js::Job::storage) == 112);
    static_assert(alignof(js::Job) == 64);
    js::Counter agg_init{0, nullptr};
    (void)agg_init;

    js::JobSystem sys(4);

    // 1. parallel_for with count == 0.
    {
        int calls = 0;
        sys.parallel_for(0, 1, [&](size_t) { ++calls; });
        sys.parallel_for(0, 0, [&](size_t) { ++calls; });
        if (calls != 0) {
            std::fprintf(stderr, "parallel_for(0, ...) ran %d times\n", calls);
            return 1;
        }
    }

    // 2. parallel_for with grain == 0 (infinite loop on original).
    {
        constexpr size_t kN = 16;
        std::vector<std::atomic<int>> hits(kN);
        for (auto& h : hits) h.store(0, std::memory_order_relaxed);
        sys.parallel_for(kN, 0, [&](size_t i) {
            hits[i].fetch_add(1, std::memory_order_relaxed);
        });
        for (size_t i = 0; i < kN; ++i) {
            if (hits[i].load() != 1) {
                std::fprintf(stderr, "parallel_for(grain=0) mismatch at %zu\n", i);
                return 1;
            }
        }
    }

    // 3. parallel_for with grain == SIZE_MAX (overflow / infinite loop on original).
    {
        constexpr size_t kN = 10;
        std::vector<std::atomic<int>> hits(kN);
        for (auto& h : hits) h.store(0, std::memory_order_relaxed);
        sys.parallel_for(kN, std::numeric_limits<size_t>::max(), [&](size_t i) {
            hits[i].fetch_add(1, std::memory_order_relaxed);
        });
        for (size_t i = 0; i < kN; ++i) {
            if (hits[i].load() != 1) {
                std::fprintf(stderr, "parallel_for(grain=SIZE_MAX) mismatch at %zu\n", i);
                return 1;
            }
        }
    }

    // 4. Zero-worker JobSystem (caller helps execute everything inside wait).
    {
        js::JobSystem single(0);
        std::atomic<int> sum{0};
        single.parallel_for(50, 7, [&](size_t i) {
            sum.fetch_add(static_cast<int>(i), std::memory_order_relaxed);
        });
        if (sum.load() != 50 * 49 / 2) {
            std::fprintf(stderr, "Zero-worker JobSystem mismatch: got=%d\n", sum.load());
            return 1;
        }
    }

    // 5. Move-only lambda + max-size 16-byte-aligned payload + nested wait().
    {
        js::Counter c;
        auto ptr = std::make_unique<int>(77);
        int out_ptr = 0;
        sys.run(c, [p = std::move(ptr), &out_ptr] { out_ptr = *p; });

        MaxPayload mp{};
        mp.bytes[0] = std::byte{42};
        int out_mp = 0;
        auto fn_max = [mp, &out_mp] { out_mp = mp.tag(); };
        static_assert(sizeof(fn_max) == sizeof(js::Job::storage) && alignof(decltype(fn_max)) == 16);
        sys.run(c, fn_max);

        int nested_out = 0;
        sys.run(c, [&] {
            js::Counter inner;
            sys.run(inner, [&] { nested_out = 123; });
            sys.wait(inner);
        });

        sys.wait(c);
        if (out_ptr != 77 || out_mp != 42 || nested_out != 123) {
            std::fprintf(stderr, "Payload/nested wait failed: %d %d %d\n",
                         out_ptr, out_mp, nested_out);
            return 1;
        }
    }

    // 6. Default constructor sanity check.
    {
        js::JobSystem def;
        std::atomic<int> ok{0};
        def.parallel_for(64, 8, [&](size_t) { ok.fetch_add(1, std::memory_order_relaxed); });
        if (ok.load() != 64) {
            std::fprintf(stderr, "Default ctor test failed\n");
            return 1;
        }
    }

    std::printf("PASS test_10_edge_cases\n");
    return 0;
}
