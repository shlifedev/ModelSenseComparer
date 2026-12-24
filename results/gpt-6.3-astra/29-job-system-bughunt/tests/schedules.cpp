#include <atomic>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <exception>
#include <limits>
#include <memory>
#include <string_view>
#include <thread>
using namespace std::literals;
#define CHECK(x) do { if (!(x)) { std::fprintf(stderr, "check failed: %s\n", #x); std::_Exit(1); } } while (0)

namespace probe {
std::string_view name;
std::atomic<bool> entered{}, resume{};
int starts = 0, ranges = 0;
void await(std::atomic<bool>& flag) {
    while (!flag.load()) std::this_thread::yield();
}
void pause(std::string_view point) {
    if (name != point || entered.exchange(true)) return;
    std::fprintf(stderr, "paused %s\n", point.data());
    await(resume);
}
void park() {
    pause("wake");
    pause("stop");
}
void notified() {
    if (name == "stop") resume = true;
}
unsigned hardware() { return 0; }
void workers(unsigned n) {
    if (name == "hardware") CHECK(n == 1);
}
void starting() {
    if (name == "startup" && ++starts == 2) throw 61;
}
template<class T> void count(T before) {
    if (name == "ready") CHECK(before > 0);
}
void range(std::size_t begin, std::size_t end) {
    if (name == "zero") CHECK(end > begin);
    if (name == "bounds") {
        constexpr auto max = std::numeric_limits<std::size_t>::max();
        if (++ranges == 1) CHECK(begin == 0 && end == max - 1);
        else {
            CHECK(begin == max - 1 && end == max);
            std::_Exit(0); // Check the split, do not iterate SIZE_MAX times.
        }
    }
    if (name == "partial" && ++ranges == 2) throw std::bad_alloc();
}
} // namespace probe

#include "job_system.hpp"
using namespace js;
using probe::name;
using probe::entered;
using probe::resume;
using probe::await;

int main(int argc, char** argv) {
    if (argc != 2) return 2;
    name = argv[1];
    std::set_terminate([] { std::fputs("terminate in startup\n", stderr); std::_Exit(42); });
    if (name == "wrap") {
        Job j[3];
        StealDeque<2> q;
        q.push(j);
        q.push(j+1);
        std::thread t([&] { CHECK(q.steal() == j); });
        await(entered);
        q.push(j+2);
        resume = true;
        t.join();
        CHECK(q.steal() == j+1 && q.pop() == j+2);
    } else if (name == "register" || name == "pop" || name == "ready") {
        JobSystem s(0);
        Counter a, b;
        int first = 0, second = 0;
        std::thread helper([&] {
            await(entered);
            s.wait(a);
            resume = true;
        });
        s.run(a, [&] { CHECK(++first == 1); });
        if (name == "pop") s.run(a, [&] { CHECK(++second == 1); });
        if (name == "register") s.then(a, b, [&] { CHECK(++second == 1); });
        s.wait(a);
        s.wait(b);
        helper.join();
        CHECK(first == 1 && (name == "ready" || second == 1));
    } else if (name == "lifetime") {
        JobSystem s(1);
        auto a = std::make_unique<Counter>();
        s.run(*a, []{});
        await(entered);
        s.wait(*a);
        a.reset();
        resume = true;
    } else if (name == "wake") {
        JobSystem s(1);
        Counter c;
        std::atomic<bool> ran{false};
        await(entered);
        s.run(c, [&] { ran = true; });
        resume = true;
        await(ran); // main must not help the worker
        s.wait(c);
    } else if (name == "stop") {
        JobSystem s(1);
        await(entered); // destructor notifies while the worker is paused
    } else if (name == "foreign") {
        JobSystem a(1), b(0);
        Counter source, target;
        std::atomic<bool> published{false};
        int result = 0;
        a.run(source, [&] {
            b.run(target, [&] { ++result; });
            published = true;
        });
        await(published);
        a.wait(source);
        b.wait(target);
        CHECK(result == 1);
    } else if (name == "hardware") {
        JobSystem s;
    } else if (name == "startup") {
        try { JobSystem s(2); CHECK(false); }
        catch (int i) { CHECK(i == 61); }
    } else if (name == "zero") {
        JobSystem s(0);
        unsigned calls = 0;
        s.parallel_for(17, 0, [&](auto) { ++calls; });
        CHECK(calls == 17);
    } else if (name == "bounds") {
        JobSystem s(0);
        constexpr auto max = std::numeric_limits<std::size_t>::max();
        s.parallel_for(max, max-1, [](auto) {});
        CHECK(false);
    } else if (name == "partial") {
        JobSystem s(0);
        int hits = 0;
        try { s.parallel_for(8, 2, [&](auto) { ++hits; }); CHECK(false); }
        catch (const std::bad_alloc&) { CHECK(hits == 2); }
    } else return 2;
}
