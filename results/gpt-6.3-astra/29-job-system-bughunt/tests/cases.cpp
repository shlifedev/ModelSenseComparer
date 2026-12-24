// These cases include the actual, uninstrumented header, including under TSan.
#include "job_system.hpp"
#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <memory>
#include <string_view>
#include <thread>
#include <vector>
using namespace js;
using namespace std::chrono_literals;
#define CHECK(x) do { if (!(x)) { std::fprintf(stderr, "check failed: %s\n", #x); std::_Exit(1); } } while (0)

static void overflow() {
    StealDeque<8> q;
    Job j[21];
    for (auto& item : j) q.push(&item);
    for (int i = 0; i < 10; ++i) CHECK(q.steal() == j + i);
    for (int i = 20; i >= 10; --i) CHECK(q.pop() == j + i);
    CHECK(!q.pop() && !q.steal());
}

// Record functor storage addresses. Queue depth never exceeds two.
struct Address {
    inline static Address* first = nullptr;
    Address() = default;
    Address(Address&&) {
        CHECK(this != first);
        if (!first) first = this;
    }
    void operator()() {}
};

static void pool() {
    JobSystem s(0);
    Counter held, temp;
    s.run(held, Address{});
    for (int i = 0; i < 4096; ++i) {
        s.run(temp, Address{});
        s.wait(temp);
    }
    s.wait(held);
}

static void burst() {
    JobSystem s(0);
    Counter group;
    std::vector<int> hits(20000);
    for (unsigned i = 0; i < hits.size(); ++i)
        s.run(group, [&, i] { CHECK(++hits[i] == 1); });
    s.wait(group);
    for (auto n : hits) CHECK(n == 1);
}

static void external() {
    JobSystem s(0);
    int a = 0, b = 0;
    Counter group;
    s.run(group, [&] { ++a; });
    std::thread loader([&] { s.run(group, [&] { ++b; }); });
    loader.join();
    s.wait(group);
    CHECK(a == 1 && b == 1);
}

static void multi_then() {
    JobSystem s(0);
    Counter a, b;
    int hits = 0;
    s.run(a, []{});
    for (int i = 0; i < 40; ++i) s.then(a, b, [&] { ++hits; });
    s.wait(a);
    s.wait(b);
    CHECK(hits == 40);
}

static void self_then() {
    JobSystem s(0);
    Counter a, b;
    int state = 0;
    s.then(a, a, [&] { CHECK(++state == 1); });
    s.then(a, a, [&] { CHECK(++state == 2); });
    s.then(a, b, [&] { CHECK(++state == 3); });
    s.wait(a);
    s.wait(b);
    CHECK(state == 3);
}

static void cross_then() {
    JobSystem a(0), b(0);
    Counter from, to;
    int result = 0;
    a.run(from, [&] { result = 1; });
    b.then(from, to, [&] { result *= 2; });
    a.wait(from);
    b.wait(to);
    CHECK(result == 2);
}

static void exception() {
    JobSystem s(0);
    Counter c;
    auto token = std::make_shared<int>();
    std::weak_ptr<int> life(token);
    s.run(c, [t = std::move(token)] { throw 37; });
    bool caught = false;
    try { s.wait(c); } catch (int i) { caught = (i == 37); }
    CHECK(caught && life.expired() && c.pending.load() == 0);
    s.run(c, []{});
    s.wait(c);
}

static void worker_throw() {
    JobSystem s(1);
    Counter c;
    std::atomic<bool> entered{false};
    s.run(c, [&] { entered = true; throw 41; });
    while (!entered) std::this_thread::yield();
    try { s.wait(c); } catch (int i) { CHECK(i == 41); return; }
    CHECK(false);
}

// Deliberately relaxed flags constrain scheduling without publishing the data.
static void publish() {
    StealDeque<4> q;
    Job j;
    Counter payload;
    std::atomic<bool> go{false};
    std::thread thief([&] {
        while (!go.load(std::memory_order_relaxed)) std::this_thread::yield();
        Job* x = nullptr;
        while (!(x = q.steal())) std::this_thread::yield();
        CHECK(x == &j && x->counter == &payload);
    });
    j.counter = &payload;
    q.push(&j);
    go.store(true, std::memory_order_relaxed);
    thief.join();
}

static void visibility() {
    JobSystem s(0);
    Counter c;
    int result = 0;
    s.run(c, [&] { result = 7; });
    std::thread helper([&] { s.wait(c); });
    while (c.pending.load(std::memory_order_relaxed)) std::this_thread::yield();
    s.wait(c);
    CHECK(result == 7);
    helper.join();
}

static void then_visibility() {
    JobSystem s(0);
    Counter c, d;
    int result = 0;
    s.run(c, [&] { result = 7; });
    std::thread helper([&] { s.wait(c); });
    while (c.pending.load(std::memory_order_relaxed)) std::this_thread::yield();
    s.then(c, d, [&] { CHECK(result == 7); });
    s.wait(d);
    helper.join();
}

static void producers() {
    JobSystem s(0);
    Counter c;
    std::atomic<int> hits{0};
    std::vector<std::thread> loaders;
    for (int p = 0; p < 4; ++p) loaders.emplace_back([&] {
        for (int i = 0; i < 128; ++i) s.run(c, [&] { ++hits; });
    });
    for (auto& t : loaders) t.join();
    s.wait(c);
    CHECK(hits == 512);
}

static void steal_race() {
    // Persistent contenders race over the final two jobs; no slot wrap within a round.
    StealDeque<8> q;
    Job jobs[2];
    std::atomic<int> phase{0}, ack{0};
    constexpr int rounds = 20000;
    std::atomic<int> hits[2]{};
    auto record = [&](Job* j) {
        if (j) {
            CHECK(j == jobs || j == jobs+1);
            CHECK(hits[j-jobs].fetch_add(1) == 0);
        }
    };
    auto thief = [&] {
        for (int k = 1; k <= rounds; ++k) {
            while (phase.load() < k) {}
            record(q.steal());
            ack.fetch_add(1);
        }
    };
    std::thread a(thief), b(thief);
    for (int k = 1; k <= rounds; ++k) {
        q.push(jobs);
        q.push(jobs+1);
        phase = k;
        record(q.pop());
        while (ack.load() < 2*k) {}
        while (auto* job = q.pop()) record(job);
        CHECK(hits[0].exchange(0) == 1 && hits[1].exchange(0) == 1);
    }
    a.join();
    b.join();
}

static void stress() {
    JobSystem s(4);
    Counter start, other;
    constexpr unsigned size = 24000;
    std::vector<std::atomic<int>> hits(size);
    std::vector<int> data(size);
    std::vector<std::thread> loaders;
    // A single pending source prevents transient zero as producers arrive.
    std::atomic<bool> release{false}, active{false};
    s.run(start, [&] {
        active = true;
        while (!release) std::this_thread::yield();
    });
    while (!active) std::this_thread::yield();
    for (unsigned p = 0; p < 4; ++p) loaders.emplace_back([&, p] {
        for (unsigned i = p; i < size; i += 4) {
            auto fn = [&, i, ptr = std::make_unique<int>(i)] {
                CHECK(++hits[i] == 1);
                data[i] = *ptr + 19;
            };
            if (i % 3) s.run(start, std::move(fn));
            else s.then(start, other, std::move(fn));
        }
    });
    for (auto& t : loaders) t.join();
    release = true;
    std::thread waiter([&] { s.wait(other); });
    s.wait(start);
    s.wait(other);
    waiter.join();
    for (unsigned i = 0; i < size; ++i) CHECK(hits[i] == 1 && data[i] == int(i + 19));
    for (int f = 0; f < 30; ++f) {
        s.parallel_for(size, 13, [&](std::size_t i) { data[i] += 1; });
        for (unsigned i = 0; i < size; ++i) CHECK(data[i] == int(i+20)+f);
    }
    std::atomic<int> nested{0};
    s.parallel_for(20, 1, [&](auto) {
        s.parallel_for(301, 7, [&](auto) { ++nested; });
    });
    CHECK(nested == 6020);
    s.parallel_for(0, 0, [](auto) { CHECK(false); });
    s.parallel_for(9, std::numeric_limits<std::size_t>::max(), [&](auto) { ++nested; });
    CHECK(nested == 6029);
    for (int i = 0; i < 3000; ++i) {
        auto a = std::make_unique<Counter>();
        s.run(*a, [] {});
        s.then(*a, other, [&] { ++nested; });
        s.wait(*a);
        a.reset();
    }
    s.wait(other);
    CHECK(nested == 9029);
}

static void idle() {
    for (int k = 0; k < 40; ++k) {
        JobSystem s(3);
        Counter done;
        for (int j = 0; j < 6; ++j) {
            std::this_thread::sleep_for(100us);
            std::atomic<bool> hit{false};
            s.run(done, [&] { hit = true; });
            while (!hit) std::this_thread::yield();
            s.wait(done);
        }
    }
}

int main(int argc, char** argv) {
    if (argc != 2) return 2;
    std::string_view name = argv[1];
    std::set_terminate([] { std::fputs("uncaught exception\n", stderr); std::_Exit(42); });
#define CASE(n) if (name == #n) { n(); return 0; }
    CASE(overflow) CASE(pool) CASE(burst) CASE(external) CASE(multi_then)
    CASE(self_then) CASE(cross_then) CASE(exception) CASE(worker_throw)
    CASE(publish) CASE(visibility) CASE(then_visibility) CASE(producers)
    CASE(steal_race) CASE(stress) CASE(idle)
    return 2;
}
