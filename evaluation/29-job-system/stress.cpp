// 숨은 스트레스 테스트. 공개 API(Counter, JobSystem::run/then/wait/parallel_for)만 써요.
// 사용법: ./stress <테스트> <초>   종료 코드 0 정상, 1 잘못된 결과, 3 멈춤
#include "job_system.hpp"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <string>
using namespace js;
using Clock = std::chrono::steady_clock;
static std::atomic<long> g_progress{0};
static const unsigned W = getenv("WORKERS") ? atoi(getenv("WORKERS")) : 4;
static double since(Clock::time_point t) { return std::chrono::duration<double>(Clock::now() - t).count(); }
static void watchdog(double limit, const char* name) {
    std::thread([=] {
        long last = -1; auto t = Clock::now();
        for (;;) {
            std::this_thread::sleep_for(std::chrono::milliseconds(50));
            long p = g_progress; if (p != last) { last = p; t = Clock::now(); }
            if (since(t) > limit) { printf("%-10s HANG  (반복 %ld회째)\n", name, p); fflush(stdout); _Exit(3); }
        }
    }).detach();
}
static void burn(int n) { for (volatile int z = 0; z < n; z = z + 1) {} }
int main(int argc, char** argv) {
    std::string t = argv[1]; double secs = argc > 2 ? atof(argv[2]) : 5; auto start = Clock::now();
    auto alive = [&] { return since(start) < secs; };
    watchdog(getenv("HANG") ? atof(getenv("HANG")) : 4, argv[1]); long bad = 0, it = 0;
    if (t == "visible") { JobSystem s(W); std::vector<long> d(256); for (long f = 1; alive(); ++f) { Counter k; for (int i = 0; i < 64; i++) s.run(k, [&d, i, f] { for (int j = 0; j < 4; j++) d[i * 4 + j] = f; }); s.wait(k); for (long x : d) bad += x != f; it++; g_progress++; } }
    else if (t == "once") { JobSystem s(W); while (alive()) { Counter k; std::vector<std::atomic<int>> n(200); for (auto& x : n) s.run(k, [&x] { x++; }); s.wait(k); for (auto& x : n) bad += x != 1; it++; g_progress++; } }
    else if (t == "tiny") { JobSystem s(W); while (alive()) { for (int r = 0; r < 200; r++) { Counter k; std::atomic<int> a{0}, b{0}; s.run(k, [&] { a++; }); s.run(k, [&] { b++; }); s.wait(k); bad += a != 1; bad += b != 1; } it++; g_progress++; } }
    else if (t == "overflow") { JobSystem s(W); while (alive()) { Counter k; std::vector<std::atomic<int>> n(20000); for (auto& x : n) s.run(k, [&x] { burn(50); x++; }); s.wait(k); for (auto& x : n) bad += x != 1; it++; g_progress++; } }
    else if (t == "foreign") { JobSystem s(W); std::atomic<bool> stop{false}; std::atomic<long> b2{0}; std::vector<std::thread> th; auto body = [&] { Counter k; std::vector<std::atomic<int>> n(50); for (auto& x : n) s.run(k, [&x] { x++; }); s.wait(k); for (auto& x : n) b2 += x != 1; g_progress++; }; for (int q = 0; q < 3; q++) th.emplace_back([&] { while (!stop) body(); }); while (alive()) { body(); it++; } stop = true; for (auto& x : th) x.join(); bad = b2; }
    else if (t == "shutdown") { while (alive()) { JobSystem s(W); Counter k; for (int i = 0; i < 8; i++) s.run(k, [] {}); s.wait(k); it++; g_progress++; } }
    else if (t == "then") { JobSystem s(W); while (alive()) { Counter a, b; std::atomic<int> n{0}; int seen = -1; for (int i = 0; i < 4; i++) s.run(a, [&] { n++; }); s.then(a, b, [&] { seen = n; }); s.wait(b); s.wait(a); bad += seen != 4; it++; g_progress++; } }
    else if (t == "multithen") { JobSystem s(W); while (alive()) { Counter a, b; std::atomic<int> n{0}, m{0}; for (int i = 0; i < 4; i++) s.run(a, [&] { burn(500); m++; }); for (int i = 0; i < 5; i++) s.then(a, b, [&] { n += m == 4 ? 1 : 100; }); s.wait(a); s.wait(b); bad += n != 5; it++; g_progress++; } }
    else if (t == "chain") { JobSystem s(W); while (alive()) { std::vector<Counter> c(33); std::vector<int> v(33); s.run(c[0], [&] { v[0] = 1; }); for (int i = 1; i < 33; i++) s.then(c[i - 1], c[i], [&v, i] { v[i] = v[i - 1] + 1; }); s.wait(c[32]); bad += v[32] != 33; for (auto& x : c) s.wait(x); it++; g_progress++; } }
    else if (t == "wake") { JobSystem s(1); while (alive()) { for (int r = 0; r < 100; r++) { burn(int(it * 7 + r * 13) % 900); Counter k; std::atomic<bool> done{false}; auto t0 = Clock::now(); s.run(k, [&] { done = true; }); while (!done && since(t0) < 0.25) {} bad += !done; s.wait(k); } it++; g_progress++; } }
    else if (t == "nested") { JobSystem s(W); while (alive()) { std::atomic<long> sum{0}; s.parallel_for(64, 1, [&](size_t i) { s.parallel_for(64, 4, [&](size_t j) { sum += long(i * j); }); }); bad += sum != 2016L * 2016L; it++; g_progress++; } }
    else { printf("모르는 테스트\n"); return 2; }
    printf("%-10s %s  (반복 %ld, 오류 %ld)\n", argv[1], bad ? "WRONG" : "ok   ", it, bad); fflush(stdout); _Exit(bad ? 1 : 0);
}
