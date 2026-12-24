#include "job_system.hpp"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <algorithm>
#include <vector>

using Clock = std::chrono::steady_clock;

static std::uint64_t mix(std::uint64_t x, unsigned iterations) {
    for (unsigned i = 0; i < iterations; ++i) {
        x ^= x >> 17;
        x *= 0xd6e8feb86659fd93ULL;
        x ^= x << 11;
    }
    return x;
}

int main(int argc, char** argv) {
    if (argc != 5) return 2;
    const unsigned workers = std::atoi(argv[1]), iters = std::atoi(argv[2]);
    const unsigned count = std::atoi(argv[3]), frames = std::atoi(argv[4]);
    js::JobSystem sys(workers);
    js::Counter done;
    std::vector<std::uint64_t> results(count);
    std::vector<double> timings;
    for (unsigned frame = 1; frame <= frames + 8; ++frame) {
        const auto t = Clock::now();
        for (unsigned i = 0; i < count; ++i) {
            sys.run(done, [&, i, frame] { results[i] = mix(i + frame, iters); });
        }
        sys.wait(done);
        if (frame > 8)
            timings.push_back(std::chrono::duration<double, std::nano>(Clock::now() - t).count() / count);
        for (unsigned i = 0; i < count; ++i) {
            if (results[i] != mix(i + frame, iters)) return 3;
        }
    }
    std::sort(timings.begin(), timings.end());
    std::printf("%.2f\n", timings[timings.size()/2]);
    std::fflush(stdout);
}
