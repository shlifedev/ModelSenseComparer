#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <limits>
#include <mutex>
#include <random>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

using namespace std;
using Clock = chrono::steady_clock;
static const auto startTime = Clock::now();
static double elapsed() { return chrono::duration<double>(Clock::now() - startTime).count(); }

using Mask = vector<string>;
struct Input {
    int id;
    Mask rows;
};
// Minimal reader for the generator's schema. Object keys may appear in any order.
struct Reader {
    string s;
    size_t p = 0;
    char peek() {
        p = s.find_first_not_of(" \r\n\t", p);
        return s.at(p);
    }
    bool take(char c) {
        if (peek() != c) return false;
        ++p;
        return true;
    }
    void need(char c) {
        if (!take(c)) throw runtime_error("Invalid JSON");
    }
    string str() {
        need('"');
        size_t q = s.find('"', p);
        string v = s.substr(p, q - p);
        p = q + 1;
        return v;
    }
    int number() {
        peek();
        char *end;
        long n = strtol(s.c_str() + p, &end, 10);
        p = end - s.c_str();
        return int(n);
    }
    void skip() {
        if (peek() == '"') {
            str();
            return;
        }
        if (take('[')) {
            if (!take(']')) {
                do {
                    skip();
                } while (take(','));
                need(']');
            }
        } else if (take('{')) {
            if (!take('}')) {
                do {
                    str();
                    need(':');
                    skip();
                } while (take(','));
                need('}');
            }
        } else
            p = s.find_first_of(",]} \r\n\t", p);
    }
    vector<Input> read(int &w) {
        vector<Input> items;
        need('{');
        do {
            string k = str();
            need(':');
            if (k == "width")
                w = number();
            else if (k == "sprites") {
                need('[');
                if (take(']')) continue;
                do {
                    Input t{};
                    need('{');
                    do {
                        string key = str();
                        need(':');
                        if (key == "id")
                            t.id = number();
                        else if (key == "rows") {
                            need('[');
                            do {
                                t.rows.push_back(str());
                            } while (take(','));
                            need(']');
                        } else
                            skip();
                    } while (take(','));
                    need('}');
                    items.push_back(std::move(t));
                } while (take(','));
                need(']');
            } else
                skip();
        } while (take(','));
        need('}');
        return items;
    }
};

struct Pos {
    int x = 0, y = 0, r = 0;
};
using Layout = vector<Pos>;
struct Run {
    int y, l, r;
}; // [l, r)
struct Edge {
    int x, y, dx, dy;
};
struct Shape {
    int w, h;
    double cy;
    vector<Run> rows, probe;
    vector<Edge> edge;
    explicit Shape(const Mask &m) {
        w = (int)m[0].size() + 1;
        h = (int)m.size() + 1;
        // A pixel covers a 2x2 square. Two masks intersect iff original
        // pixels have Chebyshev distance <= 1. Extra row/column at atlas rim.
        Mask a(h, string(w, '.'));
        int count = 0;
        cy = 0;
        for (int y = 0; y < h - 1; y++)
            for (int x = 0; x < w - 1; x++)
                if (m[y][x] == '#') {
                    ++count;
                    cy += y + 1;
                    a[y][x] = a[y + 1][x] = a[y][x + 1] = a[y + 1][x + 1] = '#';
                }
        cy /= count;
        vector<Edge> edges;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w;) {
                if (a[y][x] == '.') {
                    ++x;
                    continue;
                }
                int l = x;
                while (x < w && a[y][x] == '#') {
                    if (y == 0 || a[y - 1][x] == '.') edges.push_back({x, y, 0, -1});
                    if (y == h - 1 || a[y + 1][x] == '.') edges.push_back({x, y, 0, 1});
                    x++;
                }
                rows.push_back({y, l, x});
                edges.push_back({l, y, -1, 0});
                edges.push_back({x - 1, y, 1, 0});
            }
        }
        int n = min(100, (int)edges.size());
        for (int i = 0; i < n; i++) edge.push_back(edges[(2 * i + 1) * edges.size() / (2 * n)]);
        // Longest span first, then widely separated spans so most collisions
        // skip a large horizontal interval before the full test.
        vector<int> d(rows.size(), 100000000);
        auto longest =
            max_element(rows.begin(), rows.end(), [](Run a, Run b) { return a.r - a.l < b.r - b.l; });
        int at = int(longest - rows.begin());
        for (int i = 0; i < min(20, (int)rows.size()); i++) {
            Run a = rows[at];
            probe.push_back(a);
            d[at] = -1;
            int best = -1;
            for (int j = 0; j < (int)rows.size(); j++)
                if (d[j] >= 0) {
                    Run b = rows[j];
                    int dx = a.l - b.l, dr = a.r - b.r, dy = a.y - b.y;
                    d[j] = min(d[j], dx * dx + dr * dr + 2 * dy * dy);
                    if (d[j] > best) {
                        best = d[j];
                        at = j;
                    }
                }
        }
        for (int j = 0; j < (int)rows.size(); j++)
            if (d[j] >= 0) probe.push_back(rows[j]);
    }
};

struct Sprite {
    int area = 0, size;
    vector<Shape> rot;
    explicit Sprite(Input &t, int width) {
        auto &m = t.rows;
        for (auto &r : m) area += count(r.begin(), r.end(), '#');
        if (area == 0) throw runtime_error("Empty mask");
        size = max(m.size(), m[0].size());
        Mask orig = m;
        for (int i = 0; i < 4; i++) {
            if (i && m == orig) break;
            rot.emplace_back(m);
            if (rot.back().w > width + 1 && i == 1 && rot.front().w > width + 1)
                throw runtime_error("No orientation fits the atlas");
            Mask next(m[0].size(), string(m.size(), '.'));
            for (int y = 0; y < (int)m.size(); y++)
                for (int x = 0; x < (int)m[0].size(); x++) next[x][m.size() - 1 - y] = m[y][x];
            m.swap(next);
        }
    }
};
static int width = 0, N;
static vector<Sprite> items;
static double deadline;
static atomic<bool> optimal{false};
static int lowerBound;
static bool greedy = false;
static bool done() { return optimal.load(memory_order_relaxed) || elapsed() >= deadline; }
static const Shape &shape(int id, Pos p) { return items[id].rot[p.r]; }

struct Board {
    int w = width + 1, height = 0;
    // Each bit indexes a group of x positions. Occupancy can rule out a
    // whole group, but every surviving placement still gets an exact test.
    int shift = 0;
    Board() {
        while ((64 << shift) < w) ++shift;
    }
    struct Row {
        // Positive: end of free run. Negative: negated end of blocked run.
        // The sentinel at w lets the same jump rule handle the right wall.
        vector<int> stop;
        int longest = -1;
        uint64_t spaces[4]{};
        explicit Row(int w) : stop(w + 1, w) { stop[w] = -w; }
        void erase(int l, int r, int w) {
            int begin = l;
            if (l > 0 && stop[l - 1] < 0) {
                int i = l;
                while (i && stop[i - 1] < 0) --i;
                fill(stop.begin() + i, stop.begin() + l, -l);
            } else {
                while (begin && stop[begin - 1] > 0) --begin;
            }
            int end = (r < w && stop[r] > 0) ? stop[r] : r;
            fill(stop.begin() + begin, stop.begin() + r, end);
            longest = -1;
        }
        void mark(int l, int r) {
            int a = l, b = r;
            while (a && stop[a - 1] < 0) --a;
            if (stop[b] < 0) b = -stop[b];
            int i = a;
            while (i && stop[i - 1] > 0) --i;
            fill(stop.begin() + i, stop.begin() + a, a);
            fill(stop.begin() + a, stop.begin() + b, -b);
            longest = -1;
        }
        void index(int w, int shift) {
            longest = 0;
            spaces[0] = spaces[1] = spaces[2] = spaces[3] = 0;
            for (int i = 0; i < w;) {
                int j = stop[i];
                if (j > 0) {
                    longest = max(longest, j - i);
                    for (int k = 0; k < 4; k++) {
                        int last = j - (1 << (2 + k));
                        if (last < i) break;
                        spaces[k] |=
                            (~uint64_t(0) << (i >> shift)) & (~uint64_t(0) >> (63 - (last >> shift)));
                    }
                    i = j;
                } else
                    i = -j;
            }
        }
    };
    vector<Row> grid;
    void grow(int h) {
        while ((int)grid.size() < h) grid.emplace_back(w);
    }
    void put(const Shape &s, int x, int y) {
        grow(y + s.h);
        for (auto a : s.rows) grid[y + a.y].mark(x + a.l, x + a.r);
        height = max(height, y + s.h);
    }
    inline bool occupied(int x, int y) const {
        return (unsigned)x >= (unsigned)w || y < 0 || (y < height && grid[y].stop[x] < 0);
    }
    double near(const Shape &s, int x, int y) const {
        int total = 0;
        for (auto a : s.edge) {
            int u = x + a.x + a.dx, v = y + a.y + a.dy;
            if (occupied(u, v))
                total += 10;
            else if (occupied(u + 2 * a.dx, v + 2 * a.dy))
                total += 5;
            else if (occupied(u + 5 * a.dx, v + 5 * a.dy))
                total += 2;
        }
        return double(total) / (10 * s.edge.size());
    }
};
struct Params {
    double contact = 0.95, center = 0.55, priority = 1.1, noise = 0.14, area = 0.15;
    int pool = 1;
    double penalty = 0;
    int target = 0;
};
struct Fit {
    Pos p;
    int id = -1;
    double score = 1e20;
};
struct Interval {
    int l, r;
};
struct Worker {
    mt19937 rng;
    Board board;
    vector<Interval> prev, cur;
    Params cfg;
    explicit Worker(int seed) : rng(seed) {}
    double rand01() { return rng() * (1.0 / 4294967296.0); }
    double uniform(double a, double b) { return a + (b - a) * rand01(); }
    void search(int id, double priority, Fit &best) {
        auto &sprite = items[id];
        int w = board.w;
        for (int r = 0; r < (int)sprite.rot.size(); r++) {
            const auto &s = sprite.rot[r];
            int end = w - s.w;
            if (end < 0) continue;
            double bonus = cfg.contact * sprite.size;
            double base = cfg.center * s.cy + (1 - cfg.center) * s.h - priority;
            int ymax = board.height;
            auto test = [&](int x, int y) {
                double score = y + base + cfg.penalty * max(0, y + s.h - cfg.target);
                if (bonus > 0) score -= bonus * min(0.52, board.near(s, x, y));
                if (score < best.score) {
                    best = {{x, y, r}, id, score};
                    ymax = min(ymax, int(score - base + bonus * .52 + 1e-7));
                }
            };
            ymax = min(ymax, (int)min(1e8, best.score - base + bonus * .52 + 1e-7));
            if (ymax < 0) continue;
            board.grow(ymax + s.h);
            auto &g = board.grid;

            prev.clear();
            int checks = min(7, (int)s.probe.size());
            int sh = board.shift;
            struct Filter {
                int row, len, k, q;
                bool rem;
            };
            Filter filter[7];
            for (int i = 0; i < checks; i++) {
                auto a = s.probe[i];
                int n = a.r - a.l;
                filter[i] = {a.y, n,
                             n >= 32   ? 3
                             : n >= 16 ? 2
                             : n >= 8  ? 1
                             : n >= 4  ? 0
                                       : -1,
                             a.l >> sh, ((a.l >> sh) << sh) != a.l};
            }
            for (int y = 0; y <= ymax; y++) {
                if ((y & 255) == 255 && done()) return;
                uint64_t allowed = ~uint64_t(0) >> (63 - (end >> sh));
                for (int k = 0; k < checks; k++) {
                    auto a = filter[k];
                    auto &row = g[y + a.row];
                    if (row.longest < 0) row.index(w, sh);
                    if (row.longest < a.len) {
                        allowed = 0;
                        break;
                    }
                    if (a.k >= 0) {
                        auto m = row.spaces[a.k] >> a.q;
                        if (a.rem) m |= m >> 1;
                        allowed &= m;
                        if (!allowed) break;
                    }
                }
                if (!allowed) {
                    prev.clear();
                    continue;
                }
                int last = 0;
                cur.clear();
                // Test the endpoints of each valid interval if they cannot
                // slide up one pixel. This also finds corners inside holes.
                auto corner = [&](int x) {
                    while (last < (int)prev.size() && prev[last].r < x) ++last;
                    if (last == (int)prev.size() || prev[last].l > x) test(x, y);
                };
                for (int x = 0; x <= end;) {
                    auto bits = allowed >> (x >> sh);
                    if (!(bits & 1)) {
                        if (!bits) break;
                        x = ((x >> sh) + __builtin_ctzll(bits)) << sh;
                    }
                    int right = end;
                    int jump = -1;
                    for (auto a : s.probe) {
                        const int *line = g[y + a.y].stop.data();
                        int stop = line[x + a.l];
                        if (stop < x + a.r) {
                            jump = -(stop < 0 ? stop : line[stop]) - a.l;
                            break;
                        }
                        right = min(right, stop - a.r);
                    }
                    if (jump >= 0) {
                        x = jump;
                        continue;
                    }
                    cur.push_back({x, right});
                    corner(x);
                    if (right != x) corner(right);
                    if (bonus == 0) break;
                    x = right + 1;
                }
                prev.swap(cur);
            }
        }
    }
    Layout drawn = Layout(N, Pos{-1, 0, 0});
    void draw(int id, Pos p) {
        board.put(shape(id, p), p.x, p.y);
        drawn[id] = p;
    }
    void clear() {
        board = Board();
        for (auto &v : drawn) v.x = -1;
    }
    // Keep identical placements between nearby trials. The board may still
    // represent a rejected trial, so compare against drawn, not the parent.
    void rebuild(const Layout &p, const vector<int> &ids, int skip) {
        vector<bool> keep(N);
        for (int j = skip; j < (int)ids.size(); j++) keep[ids[j]] = true;
        int remove = 0;
        for (int i = 0; i < N; i++)
            if (drawn[i].x >= 0) {
                Pos a = drawn[i], b = p[i];
                if (keep[i] && a.x == b.x && a.y == b.y && a.r == b.r) continue;
                ++remove;
            }
        if (remove * 3 > N) clear();
        board.height = 0;
        for (int i = 0; i < N; i++)
            if (drawn[i].x >= 0) {
                Pos a = drawn[i], b = p[i];
                if (keep[i] && a.x == b.x && a.y == b.y && a.r == b.r) {
                    board.height = max(board.height, a.y + shape(i, a).h);
                    continue;
                }
                for (auto u : shape(i, a).rows)
                    board.grid[a.y + u.y].erase(a.x + u.l, a.x + u.r, board.w);
                drawn[i].x = -1;
            }
        for (int j = skip; j < (int)ids.size(); j++)
            if (drawn[ids[j]].x < 0) draw(ids[j], p[ids[j]]);
    }
    bool pack(Layout &out, vector<int> order) {
        vector<double> key(N);
        for (int i : order) {
            auto &s = items[i];
            key[i] = (s.size * (1 - cfg.area) + 1.7 * sqrt(s.area) * cfg.area) *
                     uniform(1 - cfg.noise, 1 + cfg.noise);
        }
        sort(order.begin(), order.end(), [&](int a, int b) { return key[a] > key[b]; });
        for (int i = 0; i < (int)order.size(); i++) {
            Fit best;
            for (int j = i; j < min(i + cfg.pool, (int)order.size()); j++) {
                int id = order[j];
                search(id, cfg.priority * key[id], best);
                if (done()) return false;
            }
            auto at = find(order.begin() + i, order.end(), best.id);
            rotate(order.begin() + i, at, at + 1);
            out[best.id] = best.p;
            draw(best.id, best.p);
        }
        return true;
    }
};
static int bestHeight = numeric_limits<int>::max();
static mutex resultMutex;
static ofstream history;
static Layout best;
static int runs = 0;
struct Member {
    Layout p;
    int h;
};
static vector<Member> elite;
static void reward(int h, const Layout &p) {
    lock_guard<mutex> lock(resultMutex);
    auto it = lower_bound(elite.begin(), elite.end(), h, [](const Member &m, int v) { return m.h < v; });
    if (it != elite.end() && it->h == h) {
        it->p = p;
    } else if (it != elite.end() || elite.size() < 24) {
        elite.insert(it, {p, h});
        if (elite.size() > 24) elite.pop_back();
    }
}
static void submit(int height, const Layout &p) {
    lock_guard<mutex> lock(resultMutex);
    ++runs;
    if (height >= bestHeight) return;
    bestHeight = height;
    best = p;
    if (height <= lowerBound) optimal.store(true, memory_order_relaxed);
    if (history.is_open()) {
        history << "[" << elapsed() << "," << height << ",[";
        for (int i = 0; i < N; i++) {
            if (i) history << ',';
            history << p[i].x << ',' << p[i].y << ',' << p[i].r;
        }
        history << "]]\n" << flush;
    }
    cerr << elapsed() << "s  h=" << height << "  run=" << runs << "\n";
}
static vector<int> big, small, all;
static int maxSize = 0;
static double area = 0;
static void init() {
    for (auto &s : items) {
        maxSize = max(maxSize, s.size);
        area += s.area;
    }
    long long expanded = 0;
    for (int i = 0; i < N; i++) {
        int minHeight = items[i].size;
        for (auto &s : items[i].rot)
            if (s.w <= width + 1) minHeight = min(minHeight, s.h - 1);
        lowerBound = max(lowerBound, minHeight);
        for (auto u : items[i].rot.front().rows) expanded += u.r - u.l;
        all.push_back(i);
        (items[i].size >= .245 * maxSize ? big : small).push_back(i);
    }
    lowerBound = max(lowerBound, int((expanded + width) / (width + 1) - 1));
}
static int edge(int id, Pos p) { return p.y + shape(id, p).h - 1; }
static void turn(Layout &p, const vector<int> &active, int h) {
    for (int i : active) {
        Pos &a = p[i];
        const Shape &s = shape(i, a);
        a = {width + 1 - a.x - s.w, h + 1 - a.y - s.h, (a.r + 2) % (int)items[i].rot.size()};
    }
}
static double cost(const Layout &p, const vector<int> &active, int h) {
    double reach = 0.0;
    for (int i : active) {
        double gap = h - edge(i, p[i]);
        double v = max(0., 1 - gap / (active.size() == all.size() ? 42. : 110.));
        reach += v * v * items[i].size;
    }
    return h + reach / width * (active.size() == all.size() ? 8. : 18.);
}
struct State {
    Layout p;
    int h = 0;
};
struct Solver : Worker {
    explicit Solver(int t) : Worker(817315 + t) {}
    int choose(int bound) { return rng() % bound; }
    // Preserve the order of the filled runs on each scanline. For adjacent
    // pieces i,j with a gap g, upward shifts must satisfy d[j] <= d[i]+g.
    // Relax these bounds to move even interlocked shapes together.
    struct Span {
        int l, r, id;
    };
    struct Arc {
        int i, j, gap;
    };
    vector<vector<Span>> lines;
    vector<Arc> arcs;
    vector<int> dist;
    int slide(Layout &p, const vector<int> &ids, int h, bool vertical, bool reverse, double random) {
        int n = vertical ? width + 1 : h + 1;
        if ((int)lines.size() < n) lines.resize(n);
        for (int i = 0; i < n; i++) lines[i].clear();
        dist.resize(N);
        for (int i : ids) {
            Pos a = p[i];
            auto &s = shape(i, a);
            int offset = vertical ? a.y : a.x;
            if (vertical) {
                const auto &t = items[i].rot[(a.r + 3) % items[i].rot.size()];
                for (auto u : t.rows) lines[a.x + s.w - 1 - u.y].push_back({a.y + u.l, a.y + u.r, i});
            } else {
                for (auto u : s.rows) lines[a.y + u.y].push_back({a.x + u.l, a.x + u.r, i});
            }
            int bound = reverse ? (vertical ? h + 1 - s.h : width + 1 - s.w) - offset : offset;
            if (random > 0 && rand01() < random) bound = choose(min(bound + 1, 13));
            dist[i] = bound;
        }
        arcs.clear();
        for (int i = 0; i < n; i++) {
            auto &v = lines[i];
            sort(v.begin(), v.end(), [](Span a, Span b) { return a.l < b.l; });
            for (int j = 1; j < (int)v.size(); j++) {
                auto a = v[j - 1], b = v[j];
                if (a.id == b.id) continue;
                Arc e{a.id, b.id, b.l - a.r};
                if (reverse) swap(e.i, e.j);
                if (!arcs.empty() && arcs.back().i == e.i && arcs.back().j == e.j)
                    arcs.back().gap = min(arcs.back().gap, e.gap);
                else
                    arcs.push_back(e);
            }
        }
        bool changed;
        do {
            changed = false;
            for (auto a : arcs)
                if (dist[a.j] > dist[a.i] + a.gap) {
                    dist[a.j] = dist[a.i] + a.gap;
                    changed = true;
                }
        } while (changed);
        int height = 0;
        for (int i : ids) {
            (vertical ? p[i].y : p[i].x) += reverse ? dist[i] : -dist[i];
            height = max(height, edge(i, p[i]));
        }
        return height;
    }
    void compact(State &st, const vector<int> &ids, int count) {
        auto &p = st.p;
        for (int j = 0; j < count && !done(); j++) {
            if (j) slide(p, ids, st.h, true, true, uniform(.1, .95));
            slide(p, ids, st.h, false, choose(2), uniform(.1, .95));
            st.h = slide(p, ids, st.h, true, false, 0);
        }
    }
    Params settings(bool large, bool fresh) {
        if (large)
            return {uniform(1.25, 3.0), uniform(.74, 1.22),
                    uniform(1.92, 3.4), uniform(0, fresh ? .095 : .24),
                    uniform(-.24, .32), fresh ? 4 + choose(16) : 1 + choose(5)};
        return {uniform(1.45, 5.8), uniform(.2, 1.2),   uniform(1.4, 2.7),
                uniform(0, .19),    uniform(-.15, .58), 1};
    }
    // Remove a cluster, a strip near the lower edge, or scattered sprites.
    // Repack only that subset. A new parent can accept a single uphill move.
    bool refine(State &st, const vector<int> &active, bool large, bool perturb = false) {
        int h = st.h;
        Layout p = st.p;
        if (rand01() < (large ? .20 : .02)) turn(p, active, h);
        vector<int> ids = active;
        int mode = choose(large ? 4 : 7);
        double noise = uniform(.02, .5) * (large ? maxSize : 50);
        vector<double> rank(N);
        int peak = *max_element(ids.begin(), ids.end(),
                                [&](int i, int j) { return edge(i, p[i]) < edge(j, p[j]); });
        int pivot = (mode == 0 || mode == 4 ? ids[choose(ids.size())] : peak);
        double px = p[pivot].x + shape(pivot, p[pivot]).w * .5;
        double py = p[pivot].y + shape(pivot, p[pivot]).h * .5;
        for (int i : ids) {
            auto a = p[i];
            auto &s = shape(i, a);
            double d = h - edge(i, a);
            if (mode < 2 || mode == 4) d = hypot(a.x + s.w * .5 - px, a.y + s.h * .5 - py);
            if (mode == 5) d = uniform(0., h);
            if (mode == 6 && rand01() < .15) d = uniform(0., 50.);
            if (!large && items[i].size > .25 * maxSize && rand01() < .91) d += 2 * h;
            rank[i] = d + uniform(0, noise);
        }
        if (mode != 0 || !large) rank[peak] = -1;
        int k = min((int)ids.size(), (large ? 2 + choose(14) : 2 + choose(17)));
        if (mode == 3 && large) k = min((int)ids.size(), k + choose(20));
        if (perturb) k = min((int)ids.size(), (int)(2 + choose(4) + ids.size() * uniform(0., .18)));
        partial_sort(ids.begin(), ids.begin() + k, ids.end(),
                     [&](int i, int j) { return rank[i] < rank[j]; });
        rebuild(p, ids, k);
        ids.resize(k);
        cfg = settings(large, false);
        cfg.pool = large ? 1 + choose(3) : 1;
        cfg.penalty = uniform(.2, large ? 4. : 14.);
        cfg.target = h + 1 - choose(large ? 20 : 8);
        if (!pack(p, ids)) return false;
        int newh = board.height - 1;
        if (large && newh < h + uniform(0., 30.) && rand01() < .42) {
            State temp{std::move(p), newh};
            compact(temp, active, 1 + choose(4));
            p = std::move(temp.p);
            newh = temp.h;
        }
        if (!large) submit(newh, p);
        double before = cost(st.p, active, h);
        double after = cost(p, active, newh);
        if (perturb || (newh <= h && after <= before + .02) || newh < h) {
            st = {std::move(p), newh};
            return true;
        }
        return false;
    }
    void run(int t) {
        int iter = 0;
        // Start with diverse large-piece layouts and fill each with small
        // pieces. Reserve the final third for repairing complete solutions.
        double switchTime = .68 * deadline;
        do {
            State st{Layout(N)};
            bool parent = iter > 1 && rand01() < .54;
            if (parent) {
                lock_guard<mutex> lock(resultMutex);
                int index = (int)(pow(rand01(), 2.) * elite.size());
                st.p = elite[index].p;
                for (int i : big) st.h = max(st.h, edge(i, st.p[i]));
            } else {
                cfg = settings(true, true);
                if (iter == 0 && t == 0) cfg = {0, 0, 0, 0, 0, 1};
                if (iter == 0 && t == 1) cfg = {2., 1., 2.3, .05, .04, 4};
                clear();
                if (!pack(st.p, big)) return;
                st.h = board.height - 1;
            }
            if (iter) {
                if (parent && rand01() < .7) refine(st, big, true, true);
                if (rand01() < .42) compact(st, big, 1 + choose(5));
                int attempts = 3 + choose(22);
                for (int j = 0; j < attempts && elapsed() < switchTime; j++) refine(st, big, true);
                if (rand01() < .28) compact(st, big, 1 + choose(5));
                if (rand01() < .5) turn(st.p, big, st.h);
                rebuild(st.p, big, 0);
            }
            cfg = settings(false, true);
            cfg.target = max(st.h, int(area / width / .815)) + 1;
            cfg.penalty = uniform(.8, 4.);
            if (iter == 0 && t == 0) cfg = {0, 0, 0, 0, 0, 1};
            if (!pack(st.p, small)) return;
            submit(board.height - 1, st.p);
            if (greedy || done()) return;
            reward(board.height - 1, st.p);
            ++iter;
        } while (elapsed() < switchTime && !done());
        State st;
        for (int j = 0; !done(); j++) {
            if (j % 70 == 0) {
                lock_guard<mutex> lock(resultMutex);
                if (st.p.empty() || st.h > bestHeight + 1 || rand01() < .08) st = {best, bestHeight};
                if (rand01() < .1) {
                    auto &b = elite[choose(min(5, (int)elite.size()))];
                    st = {b.p, b.h};
                }
            }
            if (j % 55 == 0) {
                compact(st, all, 1 + choose(3));
                submit(st.h, st.p);
            }
            refine(st, all, false);
        }
    }
};
static void loop(int t) { Solver(t).run(t); }
int main(int argc, char **argv) {
    if (argc != 4) return 2;
    double seconds = stod(argv[3]);
    // Leave time for in-flight work, process startup, joins and JSON output.
    // On short budgets, fixed costs can exceed a percentage-based margin.
    double reserve = max(min(.15, seconds * .65), min(.65, seconds * .12));
    deadline = seconds - reserve;
    ifstream f(argv[1]);
    if (!f) return 2;
    Reader reader{string(istreambuf_iterator<char>(f), {})};
    auto input = reader.read(width);
    N = input.size();
    if (auto file = getenv("ATLAS_TRACE")) history.open(file);
    Layout p(N);
    int x = 0, y = 0, bottom = 0;
    for (int i = 0; i < N; i++) {
        int w = input[i].rows[0].size(), h = input[i].rows.size();
        int r = w > width;
        if (r) swap(w, h);
        if (w > width) throw runtime_error("Infeasible sprite");
        if (x + w > width) {
            y = bottom + 1;
            x = 0;
        }
        p[i] = {x, y, r};
        x += w + 1;
        bottom = max(bottom, y + h);
    }
    submit(bottom, p);
    for (auto &t : input) {
        if (elapsed() >= deadline) break;
        items.emplace_back(t, width);
    }
    if (elapsed() < deadline && N) {
        init();
        vector<thread> threads;
        greedy = getenv("ATLAS_GREEDY") != nullptr;
        int nt = greedy ? 1 : 8;
        for (int t = 1; t < nt; t++) threads.emplace_back(loop, t);
        loop(0);
        for (auto &a : threads) a.join();
    }
    ofstream sol(argv[2]);
    sol << "{\"placements\":[";
    for (int i = 0; i < N; i++) {
        Pos a = best[i];
        if (i) sol << ",";
        sol << "{\"id\":" << input[i].id << ",\"x\":" << a.x << ",\"y\":" << a.y << ",\"rot\":" << a.r
            << "}";
    }
    sol << "]}\n";
    cerr << "Done in " << elapsed() << "s, " << runs << " layouts\n";
    return !sol;
}
