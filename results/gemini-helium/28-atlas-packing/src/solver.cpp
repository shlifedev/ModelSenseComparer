#include <algorithm>
#include <atomic>
#include <bit>
#include <cctype>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <functional>
#include <iostream>
#include <limits>
#include <mutex>
#include <numeric>
#include <sstream>
#include <string>
#include <thread>
#include <tuple>
#include <unistd.h>
#include <vector>

using namespace std;

// ---------- Fast deterministic PRNG (xoshiro256**) ----------
struct Rng {
    uint64_t s[4];
    explicit Rng(uint64_t seed = 0x9E3779B97F4A7C15ULL) {
        auto sm = [&]() {
            seed += 0x9E3779B97F4A7C15ULL;
            uint64_t z = seed;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
            return z ^ (z >> 31);
        };
        s[0] = sm(); s[1] = sm(); s[2] = sm(); s[3] = sm();
    }
    static inline uint64_t rotl(uint64_t x, int k) { return (x << k) | (x >> (64 - k)); }
    inline uint64_t next() {
        uint64_t res = rotl(s[1] * 5, 7) * 9;
        uint64_t t = s[1] << 17;
        s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3];
        s[2] ^= t; s[3] = rotl(s[3], 45);
        return res;
    }
    inline int range(int lo, int hi) {
        if (hi <= lo) return lo;
        return lo + int(next() % uint64_t(hi - lo + 1));
    }
    inline double uniform() { return (next() >> 11) * (1.0 / 9007199254740992.0); }
    inline bool chance(double p) { return uniform() < p; }
};

// ---------- Minimal JSON Parser ----------
struct RawSprite { int id = 0; vector<string> rows; };
struct Instance { int seed = 0; int width = 0; vector<RawSprite> sprites; };

struct JsonParser {
    const string& s;
    size_t p = 0;
    void ws() { while (p < s.size() && (s[p] == ' ' || s[p] == '\n' || s[p] == '\r' || s[p] == '\t')) ++p; }
    void expect(char c) { ws(); if (p >= s.size() || s[p] != c) { fprintf(stderr, "JSON parse error at %zu expected '%c'\n", p, c); exit(2); } ++p; }
    string parse_string() {
        ws(); expect('"'); string out;
        while (p < s.size() && s[p] != '"') {
            if (s[p] == '\\') { ++p; if (p < s.size()) out.push_back(s[p++]); }
            else out.push_back(s[p++]);
        }
        expect('"'); return out;
    }
    int64_t parse_int() {
        ws(); bool neg = false;
        if (p < s.size() && s[p] == '-') { neg = true; ++p; }
        int64_t v = 0;
        while (p < s.size() && isdigit((unsigned char)s[p])) v = v * 10 + (s[p++] - '0');
        return neg ? -v : v;
    }
    void skip_value() {
        ws(); if (p >= s.size()) return;
        if (s[p] == '"') parse_string();
        else if (s[p] == '{') {
            ++p; ws(); if (p < s.size() && s[p] == '}') { ++p; return; }
            while (true) { parse_string(); expect(':'); skip_value(); ws(); if (p < s.size() && s[p] == ',') { ++p; continue; } expect('}'); break; }
        } else if (s[p] == '[') {
            ++p; ws(); if (p < s.size() && s[p] == ']') { ++p; return; }
            while (true) { skip_value(); ws(); if (p < s.size() && s[p] == ',') { ++p; continue; } expect(']'); break; }
        } else {
            while (p < s.size() && s[p] != ',' && s[p] != '}' && s[p] != ']' && !isspace((unsigned char)s[p])) ++p;
        }
    }
};

Instance load_instance(const string& path) {
    ifstream ifs(path, ios::binary);
    if (!ifs) { fprintf(stderr, "Failed to open input: %s\n", path.c_str()); exit(2); }
    stringstream ss; ss << ifs.rdbuf(); string data = ss.str();
    JsonParser jp{data, 0}; Instance inst;
    jp.expect('{'); jp.ws();
    if (jp.p < data.size() && data[jp.p] != '}') {
        while (true) {
            string key = jp.parse_string(); jp.expect(':');
            if (key == "seed") inst.seed = (int)jp.parse_int();
            else if (key == "width") inst.width = (int)jp.parse_int();
            else if (key == "sprites") {
                jp.expect('['); jp.ws();
                if (jp.p < data.size() && data[jp.p] != ']') {
                    while (true) {
                        RawSprite sp; jp.expect('{'); jp.ws();
                        if (jp.p < data.size() && data[jp.p] != '}') {
                            while (true) {
                                string sk = jp.parse_string(); jp.expect(':');
                                if (sk == "id") sp.id = (int)jp.parse_int();
                                else if (sk == "rows") {
                                    jp.expect('['); jp.ws();
                                    if (jp.p < data.size() && data[jp.p] != ']') {
                                        while (true) {
                                            sp.rows.push_back(jp.parse_string()); jp.ws();
                                            if (jp.p < data.size() && data[jp.p] == ',') { ++jp.p; continue; }
                                            jp.expect(']'); break;
                                        }
                                    } else jp.expect(']');
                                } else jp.skip_value();
                                jp.ws(); if (jp.p < data.size() && data[jp.p] == ',') { ++jp.p; continue; }
                                jp.expect('}'); break;
                            }
                        } else jp.expect('}');
                        inst.sprites.push_back(std::move(sp));
                        jp.ws(); if (jp.p < data.size() && data[jp.p] == ',') { ++jp.p; continue; }
                        jp.expect(']'); break;
                    }
                } else jp.expect(']');
            } else jp.skip_value();
            jp.ws(); if (jp.p < data.size() && data[jp.p] == ',') { ++jp.p; continue; }
            jp.expect('}'); break;
        }
    } else jp.expect('}');
    return inst;
}

// ---------- Sprite Bitmask & Run Representations ----------
struct Run { uint16_t dy, l, r, r2; uint8_t k, two; };
struct RowSpan { uint16_t l, r; };
struct Cell { uint16_t dy, dx, wt; };

struct SpriteRot {
    int rot = 0, w = 0, h = 0, orig_w = 0, orig_h = 0, ox = 0, oy = 0;
    int area = 0, dil_area = 0, dil_gap_area = 0;
    double cy = 0.0, cx = 0.0;
    int top_touch = 0, bot_touch = 0, left_touch = 0, right_touch = 0;
    int max_run_len = 0, max_run_dy = 0, max_row_px = 0, max_row_px_dy = 0;
    int nw_m = 0, nw_d = 0;
    vector<uint64_t> mask, dil_mask, dil_mask_s1;
    vector<Run> runs_sorted;
    vector<vector<RowSpan>> row_spans;
    vector<Cell> cells, cells_top;
    vector<uint16_t> sample_rows;
};

struct Sprite {
    int id = 0, idx = 0;
    int area = 0, max_dim = 0, min_dim = 0, bbox_area = 0, dil_area = 0;
    double fill = 0.0, gap_est = 0.0;
    bool is_big = false;
    bool is_med = false; // core_med tier (top ~93% of area, catches chunky 35..46px pebbles!)
    vector<SpriteRot> rots;
    int rot_map[4] = {0, 0, 0, 0};
};

static vector<string> rotate_rows_cw(const vector<string>& rows) {
    int h = (int)rows.size(), w = h ? (int)rows[0].size() : 0;
    vector<string> out(w, string(h, '.'));
    for (int y = 0; y < h; ++y)
        for (int x = 0; x < w; ++x)
            out[x][h - 1 - y] = rows[y][x];
    return out;
}

static SpriteRot build_rot(const vector<string>& rows, int rot, int cell_shift) {
    SpriteRot sr; sr.rot = rot;
    sr.orig_h = (int)rows.size(); sr.orig_w = sr.orig_h ? (int)rows[0].size() : 0;
    int x0 = sr.orig_w, y0 = sr.orig_h, x1 = -1, y1 = -1;
    for (int y = 0; y < sr.orig_h; ++y)
        for (int x = 0; x < sr.orig_w; ++x)
            if (rows[y][x] == '#') { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    if (x1 < x0) return sr;
    sr.ox = x0; sr.oy = y0; sr.w = x1 - x0 + 1; sr.h = y1 - y0 + 1;
    sr.nw_m = (sr.w + 63) >> 6; sr.nw_d = (sr.w + 2 + 63) >> 6;
    sr.mask.assign(size_t(sr.h) * sr.nw_m, 0ULL);
    sr.dil_mask.assign(size_t(sr.h + 2) * sr.nw_d, 0ULL);
    sr.dil_mask_s1.assign(size_t(sr.h + 2) * sr.nw_d, 0ULL);
    sr.row_spans.resize(sr.h);
    int cs = 1 << cell_shift;
    int cw = (sr.w + cs - 1) >> cell_shift;
    int ch = (sr.h + cs - 1) >> cell_shift;
    vector<uint16_t> cgrid(size_t(cw) * ch, 0);

    double sumx = 0, sumy = 0;
    for (int dy = 0; dy < sr.h; ++dy) {
        int in_run = 0, l = 0, row_px = 0;
        for (int dx = 0; dx < sr.w; ++dx) {
            if (rows[y0 + dy][x0 + dx] == '#') {
                sr.mask[size_t(dy) * sr.nw_m + (dx >> 6)] |= (1ULL << (dx & 63));
                cgrid[size_t(dy >> cell_shift) * cw + (dx >> cell_shift)]++;
                sr.area++; row_px++; sumx += dx; sumy += dy;
                if (dy == 0) sr.top_touch++; if (dy == sr.h - 1) sr.bot_touch++;
                if (dx == 0) sr.left_touch++; if (dx == sr.w - 1) sr.right_touch++;
                if (!in_run) { in_run = 1; l = dx; }
            } else if (in_run) { sr.row_spans[dy].push_back({(uint16_t)l, (uint16_t)(dx - 1)}); in_run = 0; }
        }
        if (in_run) sr.row_spans[dy].push_back({(uint16_t)l, (uint16_t)(sr.w - 1)});
        if (row_px > sr.max_row_px) { sr.max_row_px = row_px; sr.max_row_px_dy = dy; }
        for (auto& sp : sr.row_spans[dy]) {
            int L = sp.r - sp.l + 1;
            if (L > sr.max_run_len) { sr.max_run_len = L; sr.max_run_dy = dy; }
            int k = std::bit_width(unsigned(L)) - 1; int len = 1 << k;
            sr.runs_sorted.push_back({(uint16_t)dy, sp.l, sp.r, (uint16_t)(sp.r - len + 1), (uint8_t)k, (uint8_t)(len < L ? 1 : 0)});
        }
    }
    for (int cy = 0; cy < ch; ++cy)
        for (int cx = 0; cx < cw; ++cx) {
            uint16_t w = cgrid[size_t(cy) * cw + cx];
            if (w) sr.cells.push_back({(uint16_t)cy, (uint16_t)cx, w});
        }
    sort(sr.cells.begin(), sr.cells.end(), [](const Cell& a, const Cell& b) { return a.wt > b.wt; });
    sr.cells_top.assign(sr.cells.begin(), sr.cells.begin() + min((int)sr.cells.size(), 32));

    vector<uint64_t> hdil(size_t(sr.h) * sr.nw_d, 0ULL);
    for (int dy = 0; dy < sr.h; ++dy) {
        const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m];
        uint64_t* h = &hdil[size_t(dy) * sr.nw_d];
        for (int j = 0; j < sr.nw_m; ++j) {
            uint64_t v = m[j]; if (!v) continue;
            h[j] |= v | (v << 1) | (v << 2);
            if (j + 1 < sr.nw_d) h[j + 1] |= (v >> 63) | (v >> 62);
        }
    }
    for (int dy = 0; dy < sr.h; ++dy) {
        const uint64_t* h = &hdil[size_t(dy) * sr.nw_d];
        for (int ay = dy; ay <= dy + 2; ++ay) {
            uint64_t* dm = &sr.dil_mask[size_t(ay) * sr.nw_d];
            for (int j = 0; j < sr.nw_d; ++j) dm[j] |= h[j];
        }
    }
    sr.cx = sr.area ? sumx / sr.area : 0.0; sr.cy = sr.area ? sumy / sr.area : 0.0;
    for (int ay = 0; ay < sr.h + 2; ++ay) {
        const uint64_t* src = &sr.dil_mask[size_t(ay) * sr.nw_d];
        uint64_t* dst = &sr.dil_mask_s1[size_t(ay) * sr.nw_d];
        for (int j = 0; j < sr.nw_d; ++j) {
            sr.dil_area += std::popcount(src[j]);
            uint64_t v = src[j] >> 1;
            if (j + 1 < sr.nw_d) v |= (src[j + 1] << 63);
            dst[j] = v;
        }
    }
    sr.dil_gap_area = sr.dil_area - sr.area;
    sort(sr.runs_sorted.begin(), sr.runs_sorted.end(), [](const Run& a, const Run& b) {
        int la = a.r - a.l + 1, lb = b.r - b.l + 1;
        return la != lb ? la > lb : a.dy < b.dy;
    });
    int step = max(1, sr.h / 12);
    for (int dy = 0; dy < sr.h; dy += step) sr.sample_rows.push_back((uint16_t)dy);
    if (!sr.sample_rows.empty() && sr.sample_rows.back() != sr.h - 1) sr.sample_rows.push_back((uint16_t)(sr.h - 1));
    return sr;
}

static bool same_rot(const SpriteRot& a, const SpriteRot& b) {
    return a.w == b.w && a.h == b.h && a.area == b.area && a.mask == b.mask;
}

static inline int overlap_count_directed(const SpriteRot& A, int ax, int ay, const SpriteRot& B, int bx, int by) {
    int y0 = max(ay, by - 1), y1 = min(ay + A.h - 1, by + B.h);
    if (y0 > y1) return 0;
    int off = ax - (bx - 1);
    int sum = 0;
    if (off >= 0) {
        int ws = off >> 6, bs = off & 63;
        if (bs == 0) {
            int lim = min(A.nw_m, B.nw_d - ws);
            if (lim <= 0) return 0;
            for (int gy = y0; gy <= y1; ++gy) {
                const uint64_t* ra = &A.mask[size_t(gy - ay) * A.nw_m];
                const uint64_t* rb = &B.dil_mask[size_t(gy - (by - 1)) * B.nw_d + ws];
                for (int j = 0; j < lim; ++j) sum += std::popcount(ra[j] & rb[j]);
            }
        } else {
            int rs = 64 - bs;
            for (int gy = y0; gy <= y1; ++gy) {
                const uint64_t* ra = &A.mask[size_t(gy - ay) * A.nw_m];
                const uint64_t* rb = &B.dil_mask[size_t(gy - (by - 1)) * B.nw_d];
                for (int j = 0; j < A.nw_m; ++j) {
                    uint64_t va = ra[j]; if (!va) continue;
                    int idx = j + ws; if (idx >= B.nw_d) break;
                    uint64_t vb = rb[idx] >> bs;
                    if (idx + 1 < B.nw_d) vb |= (rb[idx + 1] << rs);
                    sum += std::popcount(va & vb);
                }
            }
        }
    } else {
        int dx = -off, ws = dx >> 6, bs = dx & 63;
        if (bs == 0) {
            int lim = min(B.nw_d, A.nw_m - ws);
            if (lim <= 0) return 0;
            for (int gy = y0; gy <= y1; ++gy) {
                const uint64_t* ra = &A.mask[size_t(gy - ay) * A.nw_m + ws];
                const uint64_t* rb = &B.dil_mask[size_t(gy - (by - 1)) * B.nw_d];
                for (int j = 0; j < lim; ++j) sum += std::popcount(ra[j] & rb[j]);
            }
        } else {
            int rs = 64 - bs;
            for (int gy = y0; gy <= y1; ++gy) {
                const uint64_t* ra = &A.mask[size_t(gy - ay) * A.nw_m];
                const uint64_t* rb = &B.dil_mask[size_t(gy - (by - 1)) * B.nw_d];
                for (int j = 0; j < B.nw_d; ++j) {
                    uint64_t vb = rb[j]; if (!vb) continue;
                    int idx = j + ws; if (idx >= A.nw_m) break;
                    uint64_t va = ra[idx] >> bs;
                    if (idx + 1 < A.nw_m) va |= (ra[idx + 1] << rs);
                    sum += std::popcount(va & vb);
                }
            }
        }
    }
    return sum;
}

static inline bool sprites_conflict(const SpriteRot& A, int ax, int ay, const SpriteRot& B, int bx, int by) {
    if (ax + A.w + 1 <= bx || bx + B.w + 1 <= ax || ay + A.h + 1 <= by || by + B.h + 1 <= ay) return false;
    return (A.h <= B.h ? overlap_count_directed(A, ax, ay, B, bx, by)
                       : overlap_count_directed(B, bx, by, A, ax, ay)) > 0;
}

static inline int sprites_ov_exact(const SpriteRot& A, int ax, int ay, const SpriteRot& B, int bx, int by) {
    if (ax + A.w + 1 <= bx || bx + B.w + 1 <= ax || ay + A.h + 1 <= by || by + B.h + 1 <= ay) return 0;
    if (A.h <= B.h) return overlap_count_directed(A, ax, ay, B, bx, by);
    return overlap_count_directed(B, bx, by, A, ax, ay);
}

struct Problem {
    int W = 0, seed = 0, N = 0, total_area = 0;
    int cell_shift = 4, max_run_len = 1, K = 1;
    int max_sprite_w = 0, max_sprite_h = 0, min_sprite_dim = 1e9;
    double total_gap_est = 0.0;
    vector<Sprite> sprites;
    vector<int> big_ids, small_ids;
    vector<int> med_ids, dust_ids; // core_med (~92% area) + dust (~8% area)
};

Problem build_problem(const Instance& inst) {
    Problem pr;
    pr.W = inst.width; pr.seed = inst.seed; pr.N = (int)inst.sprites.size();
    pr.cell_shift = (pr.W <= 512) ? 3 : 4;
    if (pr.W <= 128) pr.cell_shift = 2;
    pr.sprites.reserve(pr.N);
    for (int i = 0; i < pr.N; ++i) {
        const auto& raw = inst.sprites[i];
        Sprite sp; sp.id = raw.id; sp.idx = i;
        vector<string> cur = raw.rows;
        for (int r = 0; r < 4; ++r) {
            SpriteRot sr = build_rot(cur, r, pr.cell_shift);
            if (sr.w <= pr.W && sr.h > 0) {
                bool dup = false;
                for (int j = 0; j < (int)sp.rots.size(); ++j) {
                    if (same_rot(sp.rots[j], sr)) { sp.rot_map[r] = j; dup = true; break; }
                }
                if (!dup) {
                    sp.rot_map[r] = (int)sp.rots.size();
                    pr.max_run_len = max(pr.max_run_len, sr.max_run_len);
                    pr.max_sprite_w = max(pr.max_sprite_w, sr.w);
                    pr.max_sprite_h = max(pr.max_sprite_h, sr.h);
                    sp.rots.push_back(std::move(sr));
                }
            }
            cur = rotate_rows_cw(cur);
        }
        if (sp.rots.empty()) { fprintf(stderr, "Error: sprite id=%d cannot fit in width=%d!\n", sp.id, pr.W); exit(2); }
        const auto& r0 = sp.rots[0];
        sp.area = r0.area; sp.max_dim = max(r0.w, r0.h); sp.min_dim = min(r0.w, r0.h);
        sp.bbox_area = r0.w * r0.h; sp.dil_area = r0.dil_area;
        sp.fill = double(sp.area) / double(sp.bbox_area);
        double ge = 0.0;
        auto get_px = [&](int x, int y) -> bool {
            if (x < 0 || x >= r0.w || y < 0 || y >= r0.h) return false;
            return (r0.mask[size_t(y) * r0.nw_m + (x >> 6)] >> (x & 63)) & 1ULL;
        };
        for (int y = 0; y < r0.h; ++y)
            for (int x = 0; x < r0.w; ++x) {
                if (!get_px(x, y)) continue;
                ge += 1.0;
                bool l = get_px(x - 1, y), r = get_px(x + 1, y), u = get_px(x, y - 1), d = get_px(x, y + 1);
                ge += 0.5 * ((!l) + (!r) + (!u) + (!d));
                if (!l && !u && !get_px(x - 1, y - 1)) ge += 0.25;
                if (!r && !u && !get_px(x + 1, y - 1)) ge += 0.25;
                if (!l && !d && !get_px(x - 1, y + 1)) ge += 0.25;
                if (!r && !d && !get_px(x + 1, y + 1)) ge += 0.25;
            }
        sp.gap_est = ge;
        pr.total_area += sp.area; pr.total_gap_est += ge;
        pr.min_sprite_dim = min(pr.min_sprite_dim, sp.min_dim);
        pr.sprites.push_back(std::move(sp));
    }
    pr.K = max(1, (int)std::bit_width(unsigned(pr.max_run_len)));

    // Tier 1: Otsu bimodal split on log(max_dim)
    vector<double> ldims; ldims.reserve(pr.N);
    for (auto& s : pr.sprites) ldims.push_back(log(double(s.max_dim)));
    sort(ldims.begin(), ldims.end());
    double mean = 0.0; for (double v : ldims) mean += v; mean /= max(1, pr.N);
    double var = 0.0; for (double v : ldims) var += (v - mean) * (v - mean);
    double best_bv = 0.0, best_thr = mean, pref = 0.0;
    for (int i = 0; i < pr.N - 1; ++i) {
        pref += ldims[i]; int c0 = i + 1, c1 = pr.N - c0;
        double m0 = pref / c0, m1 = (mean * pr.N - pref) / c1;
        double bv = double(c0) * double(c1) * (m0 - m1) * (m0 - m1) / pr.N;
        if (bv > best_bv) { best_bv = bv; best_thr = 0.5 * (ldims[i] + ldims[i + 1]); }
    }
    double thr = (var > 1e-9 && best_bv / var >= 0.5) ? exp(best_thr) : double(exp(ldims[pr.N * 3 / 4]));
    for (auto& s : pr.sprites) {
        if (double(s.max_dim) >= thr) { s.is_big = true; pr.big_ids.push_back(s.idx); }
        else { s.is_big = false; pr.small_ids.push_back(s.idx); }
    }
    if (pr.big_ids.empty()) for (auto& s : pr.sprites) { s.is_big = true; pr.big_ids.push_back(s.idx); }

    // Tier 2: General area-percentile split (top 92% of total area, keeping all big_ids!)
    vector<int> by_dim(pr.N); iota(by_dim.begin(), by_dim.end(), 0);
    sort(by_dim.begin(), by_dim.end(), [&](int a, int b) {
        if (pr.sprites[a].is_big != pr.sprites[b].is_big) return pr.sprites[a].is_big > pr.sprites[b].is_big;
        return pr.sprites[a].bbox_area > pr.sprites[b].bbox_area;
    });
    int64_t acc = 0, target = int64_t(pr.total_area * 0.92);
    for (int idx : by_dim) {
        if (pr.sprites[idx].is_big || acc < target) {
            pr.sprites[idx].is_med = true;
            pr.med_ids.push_back(idx);
        } else {
            pr.sprites[idx].is_med = false;
            pr.dust_ids.push_back(idx);
        }
        acc += pr.sprites[idx].area;
    }
    return pr;
}

struct Placement { int px = 0, py = 0, ridx = 0; bool placed = false; };
struct Solution {
    int H = 1e9;
    vector<Placement> pl;
    double density(const Problem& pr) const { return H > 0 ? double(pr.total_area) / (double(pr.W) * double(H)) : 0.0; }
};

bool verify_solution(const Problem& pr, const Solution& sol, string* err = nullptr) {
    if ((int)sol.pl.size() != pr.N) { if (err) *err = "size mismatch"; return false; }
    int nw = (pr.W + 63) >> 6, max_h = 0;
    for (int i = 0; i < pr.N; ++i) {
        const auto& p = sol.pl[i];
        if (!p.placed) { if (err) *err = "unplaced " + to_string(i); return false; }
        if (p.ridx < 0 || p.ridx >= (int)pr.sprites[i].rots.size()) { if (err) *err = "bad rot"; return false; }
        const auto& sr = pr.sprites[i].rots[p.ridx];
        if (p.px < 0 || p.px + sr.w > pr.W || p.py < 0) { if (err) *err = "oob " + to_string(i); return false; }
        max_h = max(max_h, p.py + sr.h);
    }
    vector<uint64_t> grid(size_t(max_h + 2) * nw, 0ULL);
    for (int i = 0; i < pr.N; ++i) {
        const auto& sr = pr.sprites[i].rots[sol.pl[i].ridx];
        int px = sol.pl[i].px, py = sol.pl[i].py, ws = px >> 6, bs = px & 63, rs = 64 - bs;
        for (int dy = 0; dy < sr.h; ++dy) {
            int gy = py + dy; const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m];
            for (int ny = max(0, gy - 1); ny <= gy + 1; ++ny) {
                const uint64_t* g = &grid[size_t(ny) * nw];
                for (int j = 0; j < sr.nw_m; ++j) {
                    uint64_t w = m[j]; if (!w) continue;
                    uint64_t lo = w << bs, hi = bs ? (w >> rs) : 0ULL;
                    auto chk = [&](int idx, uint64_t bits) -> bool {
                        uint64_t f = g[idx] | (g[idx] << 1) | (g[idx] >> 1);
                        if (idx > 0) f |= (g[idx - 1] >> 63);
                        if (idx + 1 < nw) f |= (g[idx + 1] << 63);
                        return (bits & f) != 0ULL;
                    };
                    if (chk(ws + j, lo) || (hi && chk(ws + j + 1, hi))) {
                        if (err) *err = "collision at " + to_string(i);
                        return false;
                    }
                }
            }
        }
        for (int dy = 0; dy < sr.h; ++dy) {
            uint64_t* g = &grid[size_t(py + dy) * nw];
            const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m];
            for (int j = 0; j < sr.nw_m; ++j) {
                uint64_t w = m[j]; if (!w) continue;
                g[ws + j] |= (w << bs);
                if (bs && (w >> rs)) g[ws + j + 1] |= (w >> rs);
            }
        }
    }
    return max_h == sol.H;
}

// ---------- Exact Bitboard Atlas ----------
struct Atlas {
    const Problem& pr;
    int W, nw, K, H_cap;
    uint64_t last_mask;
    vector<uint64_t> occ, pow2;
    vector<int> row_occ_cnt, row_dil_cnt, row_dil_free;
    vector<Placement> pl;
    vector<int> placed_list, placed_pos;
    int cur_H = 0;
    vector<uint64_t> valid_buf, prev_valid_buf;

    Atlas(const Problem& p, int init_h = 256) : pr(p), W(p.W), nw((p.W + 63) >> 6), K(p.K), H_cap(0) {
        int rem = W & 63; last_mask = rem ? ((1ULL << rem) - 1ULL) : ~0ULL;
        pl.resize(pr.N); placed_pos.assign(pr.N, -1);
        valid_buf.resize(nw); prev_valid_buf.resize(nw);
        ensure_rows(max(init_h, pr.max_sprite_h + 16));
    }
    inline uint64_t* p2_row(int k, int y) { return &pow2[(size_t(k) * H_cap + y) * nw]; }
    inline const uint64_t* p2_row(int k, int y) const { return &pow2[(size_t(k) * H_cap + y) * nw]; }
    inline uint64_t* occ_row(int y) { return &occ[size_t(y) * nw]; }
    inline const uint64_t* occ_row(int y) const { return &occ[size_t(y) * nw]; }

    void ensure_rows(int need_h) {
        if (need_h <= H_cap) return;
        int new_cap = max(need_h + 64, H_cap ? H_cap * 2 : 256);
        vector<uint64_t> new_occ(size_t(new_cap) * nw, 0ULL);
        vector<uint64_t> new_pow2(size_t(K) * new_cap * nw, 0ULL);
        if (H_cap > 0) {
            memcpy(new_occ.data(), occ.data(), size_t(H_cap) * nw * sizeof(uint64_t));
            for (int k = 0; k < K; ++k) memcpy(&new_pow2[size_t(k) * new_cap * nw], &pow2[size_t(k) * H_cap * nw], size_t(H_cap) * nw * sizeof(uint64_t));
        }
        occ.swap(new_occ); pow2.swap(new_pow2);
        row_occ_cnt.resize(new_cap, 0); row_dil_cnt.resize(new_cap, 0); row_dil_free.resize(new_cap, W);
        H_cap = new_cap;
    }
    void clear() {
        int clear_h = min(H_cap, max(cur_H + 4, 1));
        memset(occ.data(), 0, size_t(clear_h) * nw * sizeof(uint64_t));
        for (int k = 0; k < K; ++k) memset(p2_row(k, 0), 0, size_t(clear_h) * nw * sizeof(uint64_t));
        fill(row_occ_cnt.begin(), row_occ_cnt.begin() + clear_h, 0);
        fill(row_dil_cnt.begin(), row_dil_cnt.begin() + clear_h, 0);
        fill(row_dil_free.begin(), row_dil_free.begin() + clear_h, W);
        for (int id : placed_list) { pl[id].placed = false; placed_pos[id] = -1; }
        placed_list.clear(); cur_H = 0;
    }
    void load_solution(const Solution& sol, int max_H_keep = 0, bool big_only = false) {
        clear(); ensure_rows(max(sol.H, max_H_keep) + pr.max_sprite_h + 32);
        for (int i = 0; i < pr.N; ++i) {
            if (!sol.pl[i].placed) continue;
            if (big_only && !pr.sprites[i].is_big) continue;
            const auto& sr = pr.sprites[i].rots[sol.pl[i].ridx];
            if (max_H_keep > 0 && sol.pl[i].py + sr.h > max_H_keep) continue;
            place(i, sol.pl[i].ridx, sol.pl[i].px, sol.pl[i].py);
        }
    }
    void rebuild_pow2_row(int y) {
        const uint64_t* src0 = p2_row(0, y);
        int nz = 0, used = 0;
        for (int j = 0; j < nw; ++j) { uint64_t v = src0[j]; if (v) { ++nz; used += std::popcount(v); } }
        row_dil_cnt[y] = nz; row_dil_free[y] = W - used;
        if (!nz) { for (int k = 1; k < K; ++k) memset(p2_row(k, y), 0, size_t(nw) * sizeof(uint64_t)); return; }
        for (int k = 1; k < K; ++k) {
            const uint64_t* src = p2_row(k - 1, y); uint64_t* dst = p2_row(k, y);
            int s = 1 << (k - 1);
            if (s < 64) {
                int rs = 64 - s;
                for (int j = 0; j < nw - 1; ++j) dst[j] = src[j] | (src[j] >> s) | (src[j + 1] << rs);
                dst[nw - 1] = src[nw - 1] | (src[nw - 1] >> s);
            } else {
                int ws = s >> 6;
                for (int j = 0; j < nw; ++j) dst[j] = src[j] | (j + ws < nw ? src[j + ws] : 0ULL);
            }
        }
    }
    void recompute_dil_and_pow2_row(int y) {
        uint64_t* dst = p2_row(0, y);
        const uint64_t* r_prev = (y > 0) ? occ_row(y - 1) : nullptr;
        const uint64_t* r_cur = occ_row(y);
        const uint64_t* r_next = (y + 1 < H_cap) ? occ_row(y + 1) : nullptr;
        auto h_dil = [&](const uint64_t* r, int j) -> uint64_t {
            if (!r) return 0ULL;
            uint64_t c = r[j], l = (j > 0) ? (r[j - 1] >> 63) : 0ULL, ri = (j + 1 < nw) ? (r[j + 1] << 63) : 0ULL;
            return c | (c << 1) | l | (c >> 1) | ri;
        };
        for (int j = 0; j < nw; ++j) {
            uint64_t v = h_dil(r_prev, j) | h_dil(r_cur, j) | h_dil(r_next, j);
            if (j == nw - 1) v &= last_mask;
            dst[j] = v;
        }
        rebuild_pow2_row(y);
    }
    void place(int sidx, int ridx, int px, int py) {
        const SpriteRot& sr = pr.sprites[sidx].rots[ridx];
        ensure_rows(py + sr.h + 3);
        int ws = px >> 6, bs = px & 63, rs = 64 - bs;
        for (int dy = 0; dy < sr.h; ++dy) {
            int gy = py + dy; uint64_t* o = occ_row(gy);
            const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m]; int add = 0;
            if (bs == 0) for (int j = 0; j < sr.nw_m; ++j) { uint64_t w = m[j]; if (w) { o[ws + j] |= w; add += std::popcount(w); } }
            else for (int j = 0; j < sr.nw_m; ++j) { uint64_t w = m[j]; if (!w) continue; o[ws + j] |= (w << bs); if (w >> rs) o[ws + j + 1] |= (w >> rs); add += std::popcount(w); }
            row_occ_cnt[gy] += add;
        }
        int y0 = max(0, py - 1), y1 = py + sr.h;
        if (px == 0) {
            for (int gy = y0; gy <= y1; ++gy) {
                const uint64_t* dm = &sr.dil_mask_s1[size_t(gy - (py - 1)) * sr.nw_d]; uint64_t* d = p2_row(0, gy);
                for (int j = 0; j < sr.nw_d && j < nw; ++j) { uint64_t v = dm[j]; if (j == nw - 1) v &= last_mask; d[j] |= v; }
                rebuild_pow2_row(gy);
            }
        } else {
            int gx = px - 1, dws = gx >> 6, dbs = gx & 63, drs = 64 - dbs;
            for (int gy = y0; gy <= y1; ++gy) {
                const uint64_t* dm = &sr.dil_mask[size_t(gy - (py - 1)) * sr.nw_d]; uint64_t* d = p2_row(0, gy);
                if (dbs == 0) for (int j = 0; j < sr.nw_d && dws + j < nw; ++j) { uint64_t v = dm[j]; if (dws + j == nw - 1) v &= last_mask; d[dws + j] |= v; }
                else for (int j = 0; j < sr.nw_d; ++j) {
                    uint64_t v = dm[j]; if (!v) continue;
                    if (dws + j < nw) { uint64_t lo = v << dbs; if (dws + j == nw - 1) lo &= last_mask; d[dws + j] |= lo; }
                    if (dws + j + 1 < nw && (v >> drs)) { uint64_t hi = v >> drs; if (dws + j + 1 == nw - 1) hi &= last_mask; d[dws + j + 1] |= hi; }
                }
                rebuild_pow2_row(gy);
            }
        }
        pl[sidx] = {px, py, ridx, true}; placed_pos[sidx] = (int)placed_list.size(); placed_list.push_back(sidx);
        if (py + sr.h > cur_H) cur_H = py + sr.h;
    }
    void remove(int sidx) {
        if (!pl[sidx].placed) return;
        int px = pl[sidx].px, py = pl[sidx].py, ridx = pl[sidx].ridx;
        const SpriteRot& sr = pr.sprites[sidx].rots[ridx];
        int ws = px >> 6, bs = px & 63, rs = 64 - bs;
        for (int dy = 0; dy < sr.h; ++dy) {
            int gy = py + dy; uint64_t* o = occ_row(gy);
            const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m]; int sub = 0;
            if (bs == 0) for (int j = 0; j < sr.nw_m; ++j) { uint64_t w = m[j]; if (w) { o[ws + j] &= ~w; sub += std::popcount(w); } }
            else for (int j = 0; j < sr.nw_m; ++j) { uint64_t w = m[j]; if (!w) continue; o[ws + j] &= ~(w << bs); if (w >> rs) o[ws + j + 1] &= ~(w >> rs); sub += std::popcount(w); }
            row_occ_cnt[gy] -= sub;
        }
        int y0 = max(0, py - 1), y1 = min(H_cap - 1, py + sr.h);
        for (int gy = y0; gy <= y1; ++gy) recompute_dil_and_pow2_row(gy);
        pl[sidx].placed = false;
        int pos = placed_pos[sidx], last = placed_list.back();
        placed_list[pos] = last; placed_pos[last] = pos; placed_list.pop_back(); placed_pos[sidx] = -1;
        if (py + sr.h == cur_H) while (cur_H > 0 && row_occ_cnt[cur_H - 1] == 0) --cur_H;
    }
    inline int overlap_pixels_sampled(const SpriteRot& sr, int px, int py, int limit) const {
        int ws = px >> 6, bs = px & 63, rs = 64 - bs, sum = 0;
        for (uint16_t dy : sr.sample_rows) {
            int gy = py + dy; if (gy >= H_cap || !row_dil_cnt[gy]) continue;
            const uint64_t* d = p2_row(0, gy); const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m];
            if (bs == 0) for (int j = 0; j < sr.nw_m; ++j) sum += std::popcount(m[j] & d[ws + j]);
            else for (int j = 0; j < sr.nw_m; ++j) { uint64_t w = m[j]; if (!w) continue; sum += std::popcount((w << bs) & d[ws + j]); if (w >> rs) sum += std::popcount((w >> rs) & d[ws + j + 1]); }
            if (sum > limit) return sum;
        }
        return sum;
    }
    inline int overlap_pixels_exact(const SpriteRot& sr, int px, int py, int limit) const {
        int ws = px >> 6, bs = px & 63, rs = 64 - bs, sum = 0;
        for (int dy = 0; dy < sr.h; ++dy) {
            int gy = py + dy; if (gy >= H_cap || !row_dil_cnt[gy]) continue;
            const uint64_t* d = p2_row(0, gy); const uint64_t* m = &sr.mask[size_t(dy) * sr.nw_m];
            if (bs == 0) for (int j = 0; j < sr.nw_m; ++j) sum += std::popcount(m[j] & d[ws + j]);
            else for (int j = 0; j < sr.nw_m; ++j) { uint64_t w = m[j]; if (!w) continue; sum += std::popcount((w << bs) & d[ws + j]); if (w >> rs) sum += std::popcount((w >> rs) & d[ws + j + 1]); }
            if (sum > limit) return sum;
        }
        return sum;
    }
    void collect_conflicts(const SpriteRot& sr, int px, int py, vector<int>& out) const {
        out.clear();
        for (int v : placed_list) {
            const auto& vp = pl[v];
            if (sprites_conflict(sr, px, py, pr.sprites[v].rots[vp.ridx], vp.px, vp.py)) out.push_back(v);
        }
    }
    inline int shared_gap(const SpriteRot& sr, int px, int py) const {
        int y0 = max(0, py - 1), y1 = min(cur_H, py + sr.h), sum = 0;
        if (px == 0) {
            for (int gy = y0; gy <= y1; ++gy) {
                if (!row_dil_cnt[gy]) continue;
                const uint64_t* dm = &sr.dil_mask_s1[size_t(gy - (py - 1)) * sr.nw_d]; const uint64_t* d = p2_row(0, gy);
                for (int j = 0; j < sr.nw_d && j < nw; ++j) sum += std::popcount(dm[j] & d[j]);
            }
        } else {
            int gx = px - 1, dws = gx >> 6, dbs = gx & 63, drs = 64 - dbs;
            for (int gy = y0; gy <= y1; ++gy) {
                if (!row_dil_cnt[gy]) continue;
                const uint64_t* dm = &sr.dil_mask[size_t(gy - (py - 1)) * sr.nw_d]; const uint64_t* d = p2_row(0, gy);
                if (dbs == 0) for (int j = 0; j < sr.nw_d && dws + j < nw; ++j) sum += std::popcount(dm[j] & d[dws + j]);
                else for (int j = 0; j < sr.nw_d; ++j) {
                    uint64_t v = dm[j]; if (!v) continue;
                    if (dws + j < nw) sum += std::popcount((v << dbs) & d[dws + j]);
                    if (dws + j + 1 < nw && (v >> drs)) sum += std::popcount((v >> drs) & d[dws + j + 1]);
                }
            }
        }
        return sum;
    }
    inline int wall_touch(const SpriteRot& sr, int px, int py) const {
        return (px == 0 ? sr.left_touch : 0) + (px + sr.w == W ? sr.right_touch : 0) + (py == 0 ? sr.top_touch : 0);
    }
    inline bool compute_valid_row(const SpriteRot& sr, int y, uint64_t* out, int max_j, uint64_t max_last_mask) const {
        if (y + sr.max_run_dy < H_cap && row_dil_free[y + sr.max_run_dy] < sr.max_run_len) return false;
        if (y + sr.max_row_px_dy < H_cap && row_dil_free[y + sr.max_row_px_dy] < sr.max_row_px) return false;
        for (int j = 0; j < max_j; ++j) out[j] = ~0ULL;
        out[max_j] = max_last_mask;
        bool any_occ = false; int y_end = min(y + sr.h, H_cap);
        for (int gy = y; gy < y_end; ++gy) if (row_dil_cnt[gy]) { any_occ = true; break; }
        if (!any_occ) return true;
        int nw_lim = max_j + 1;
        for (const Run& run : sr.runs_sorted) {
            int gy = y + run.dy; if (gy >= H_cap || !row_dil_cnt[gy]) continue;
            if (row_dil_free[gy] < (run.r - run.l + 1)) return false;
            const uint64_t* src = p2_row(run.k, gy);
            {
                int ws = run.l >> 6, bs = run.l & 63;
                if (bs == 0) for (int j = 0; j < nw_lim; ++j) out[j] &= ~((j + ws < nw) ? src[j + ws] : 0ULL);
                else { int rs = 64 - bs; for (int j = 0; j < nw_lim; ++j) { uint64_t f = (j + ws < nw) ? (src[j + ws] >> bs) : 0ULL; if (j + ws + 1 < nw) f |= (src[j + ws + 1] << rs); out[j] &= ~f; } }
            }
            if (run.two) {
                int ws = run.r2 >> 6, bs = run.r2 & 63;
                if (bs == 0) for (int j = 0; j < nw_lim; ++j) out[j] &= ~((j + ws < nw) ? src[j + ws] : 0ULL);
                else { int rs = 64 - bs; for (int j = 0; j < nw_lim; ++j) { uint64_t f = (j + ws < nw) ? (src[j + ws] >> bs) : 0ULL; if (j + ws + 1 < nw) f |= (src[j + ws + 1] << rs); out[j] &= ~f; } }
            }
            uint64_t any = 0ULL; for (int j = 0; j < nw_lim; ++j) any |= out[j];
            if (!any) return false;
        }
        return true;
    }
    Solution to_solution() const { return {cur_H, pl}; }
};

struct Weights {
    double w_yh = 1.0, w_y = 0.05, w_cy = 0.0, w_overflow = 0.0;
    double w_contact = 0.05, w_wall = 0.10, w_x_edge = 0.0, w_x_left = 0.001;
    int scan_extra_y = 60, ref_H = 0, hard_H = 0;
};
struct CandBest { bool found = false; int px = 0, py = 0, ridx = 0; double score = 1e300; };

static void eval_sprite_rot(Atlas& atlas, int sidx, int ridx, const Weights& wt, CandBest& best,
                            bool first_only_bl = false, Rng* rng = nullptr, double noise = 0.0) {
    const SpriteRot& sr = atlas.pr.sprites[sidx].rots[ridx];
    int max_x = atlas.W - sr.w; if (max_x < 0) return;
    int max_j = max_x >> 6, rem = (max_x + 1) & 63;
    uint64_t max_last_mask = rem ? ((1ULL << rem) - 1ULL) : ~0ULL;
    int y_limit = (wt.hard_H > 0) ? (wt.hard_H - sr.h) : (atlas.cur_H + 1);
    if (y_limit < 0) return;
    int nw_lim = max_j + 1;
    uint64_t* valid = atlas.valid_buf.data();
    uint64_t* prev_valid = atlas.prev_valid_buf.data();
    bool has_prev = false, all_empty_next = false; int first_valid_y = -1;

    auto eval_pt = [&](int x, int y) {
        if (first_only_bl) { double sc = y * 100000.0 + x; if (sc < best.score) best = {true, x, y, ridx, sc}; return; }
        int yh = y + sr.h;
        double ov = (wt.ref_H > 0 && yh > wt.ref_H) ? double(yh - wt.ref_H) : 0.0;
        double sc = wt.w_yh * yh + wt.w_y * y + wt.w_cy * (y + sr.cy) + wt.w_overflow * ov;
        if (noise == 0.0 && best.found) {
            double max_save = wt.w_contact * sr.dil_gap_area + wt.w_wall * max(sr.left_touch + sr.right_touch, sr.top_touch + sr.left_touch);
            if (sc - max_save > best.score + 1.0) return;
        }
        int g = (wt.w_contact != 0.0) ? atlas.shared_gap(sr, x, y) : 0;
        int wl = (wt.w_wall != 0.0) ? atlas.wall_touch(sr, x, y) : 0;
        sc += -wt.w_contact * g - wt.w_wall * wl + wt.w_x_left * x - wt.w_x_edge * min(x, max_x - x);
        if (rng && noise > 0.0) sc += (rng->uniform() - 0.5) * noise;
        if (sc < best.score) best = {true, x, y, ridx, sc};
    };

    for (int y = 0; y <= y_limit; ++y) {
        if (first_only_bl && first_valid_y >= 0) break;
        if (first_valid_y >= 0 && y > first_valid_y + wt.scan_extra_y) break;
        if (wt.hard_H == 0 && y > atlas.cur_H + 1) break;
        if (y >= atlas.cur_H + 1) all_empty_next = true;
        bool ok = atlas.compute_valid_row(sr, y, valid, max_j, max_last_mask);
        if (!ok) {
            if (has_prev && !first_only_bl) {
                for (int j = 0; j < nw_lim; ++j) {
                    uint64_t pv = prev_valid[j]; if (!pv) continue;
                    uint64_t edges = (pv & ~((pv << 1) | (j > 0 ? (prev_valid[j - 1] >> 63) : 0ULL)))
                                   | (pv & ~((pv >> 1) | (j + 1 < nw_lim ? (prev_valid[j + 1] << 63) : 0ULL)));
                    while (edges) { int b = std::countr_zero(edges); edges &= edges - 1; eval_pt((j << 6) + b, y - 1); }
                }
            }
            for (int j = 0; j < nw_lim; ++j) prev_valid[j] = 0ULL;
            has_prev = true; continue;
        }
        if (first_valid_y < 0) first_valid_y = y;
        if (first_only_bl) { for (int j = 0; j < nw_lim; ++j) if (valid[j]) { eval_pt((j << 6) + std::countr_zero(valid[j]), y); return; } }
        int total_bits = 0; for (int j = 0; j < nw_lim; ++j) total_bits += std::popcount(valid[j]);
        if (total_bits <= 24) {
            for (int j = 0; j < nw_lim; ++j) { uint64_t m = valid[j]; while (m) { int b = std::countr_zero(m); m &= m - 1; eval_pt((j << 6) + b, y); } }
        } else {
            int tested = 0;
            for (int j = 0; j < nw_lim; ++j) {
                uint64_t v = valid[j]; if (!v) continue;
                uint64_t le = v & ~((v << 1) | (j > 0 ? (valid[j - 1] >> 63) : 0ULL));
                uint64_t re = v & ~((v >> 1) | (j + 1 < nw_lim ? (valid[j + 1] << 63) : 0ULL));
                uint64_t ce = 0ULL;
                if (has_prev) {
                    uint64_t c = v & ~prev_valid[j];
                    if (c) {
                        uint64_t cp = (j > 0 ? ((valid[j - 1] & ~prev_valid[j - 1]) >> 63) : 0ULL);
                        uint64_t cn = (j + 1 < nw_lim ? ((valid[j + 1] & ~prev_valid[j + 1]) << 63) : 0ULL);
                        ce = (c & ~((c << 1) | cp)) | (c & ~((c >> 1) | cn));
                        if (std::popcount(c) <= 8) ce |= c;
                    }
                }
                uint64_t m = le | re | ce;
                while (m) { int b = std::countr_zero(m); m &= m - 1; eval_pt((j << 6) + b, y); ++tested; }
                if (tested == 0) eval_pt((j << 6) + std::countr_zero(v), y);
            }
            if (has_prev) {
                for (int j = 0; j < nw_lim; ++j) {
                    uint64_t bl = prev_valid[j] & ~valid[j]; if (!bl) continue;
                    uint64_t bp = (j > 0 ? ((prev_valid[j - 1] & ~valid[j - 1]) >> 63) : 0ULL);
                    uint64_t bn = (j + 1 < nw_lim ? ((prev_valid[j + 1] & ~valid[j + 1]) << 63) : 0ULL);
                    uint64_t be = (bl & ~((bl << 1) | bp)) | (bl & ~((bl >> 1) | bn));
                    while (be) { int b = std::countr_zero(be); be &= be - 1; eval_pt((j << 6) + b, y - 1); }
                }
            }
        }
        for (int j = 0; j < nw_lim; ++j) prev_valid[j] = valid[j];
        has_prev = true;
        if (all_empty_next) break;
    }
}

static CandBest find_best_placement(Atlas& atlas, int sidx, const Weights& wt, bool first_only_bl = false, Rng* rng = nullptr, double noise = 0.0) {
    CandBest best;
    const Sprite& sp = atlas.pr.sprites[sidx];
    for (int r = 0; r < (int)sp.rots.size(); ++r) eval_sprite_rot(atlas, sidx, r, wt, best, first_only_bl, rng, noise);
    return best;
}

vector<int> make_order(const Problem& pr, const vector<int>& subset, int mode, int noise_pct = 0, Rng* rng = nullptr) {
    vector<pair<double, int>> key; key.reserve(subset.size());
    for (int idx : subset) {
        const auto& s = pr.sprites[idx]; double k = 0;
        switch (mode) {
            case 0: k = s.area; break;
            case 1: k = s.dil_area; break;
            case 2: k = s.bbox_area; break;
            case 3: k = s.max_dim * 100.0 + s.min_dim; break;
            case 4: k = s.min_dim * 100.0 + s.max_dim; break;
            case 5: k = s.gap_est; break;
            case 6: k = s.area * (1.0 + 0.6 * (1.0 - s.fill)); break;
            case 7: k = s.rots[0].dil_gap_area; break;
            default: k = rng ? rng->uniform() * 1000.0 : s.bbox_area; break;
        }
        if (rng && noise_pct > 0) k *= (1.0 + (rng->uniform() * 2.0 - 1.0) * (noise_pct / 100.0));
        key.push_back({k, idx});
    }
    sort(key.begin(), key.end(), [](const auto& a, const auto& b) { return a.first != b.first ? a.first > b.first : a.second < b.second; });
    vector<int> out; out.reserve(subset.size());
    for (auto& kv : key) out.push_back(kv.second);
    return out;
}

// Fast exact bottom polish: pull bottleneck sprites ending near H straight into any lower hole!
static void exact_bottom_polish(Atlas& atlas, Solution& sol) {
    const Problem& pr = atlas.pr;
    atlas.load_solution(sol);
    for (int pass = 0; pass < 3; ++pass) {
        int H = atlas.cur_H;
        vector<int> bot;
        for (int i = 0; i < pr.N; ++i) {
            int y1 = atlas.pl[i].py + pr.sprites[i].rots[atlas.pl[i].ridx].h;
            if (y1 >= H - 2) bot.push_back(i);
        }
        if (bot.empty() || bot.size() > 16) break;
        sort(bot.begin(), bot.end(), [&](int a, int b) { return pr.sprites[a].area > pr.sprites[b].area; });
        for (int u : bot) atlas.remove(u);
        Weights w{1.0, 0.05, 0.0, 5.0, 0.02, 0.05, 0.0, 0.001, 1000000, H - 1, 0};
        for (int u : bot) {
            CandBest b = find_best_placement(atlas, u, w, false);
            atlas.place(u, b.ridx, b.px, b.py);
        }
        if (atlas.cur_H < sol.H) { sol = atlas.to_solution(); }
        else break;
    }
}

Solution solve_bl_baseline(const Problem& pr) {
    vector<int> order(pr.N); iota(order.begin(), order.end(), 0);
    sort(order.begin(), order.end(), [&](int a, int b) {
        return pr.sprites[a].area != pr.sprites[b].area ? pr.sprites[a].area > pr.sprites[b].area : pr.sprites[a].id < pr.sprites[b].id;
    });
    Atlas atlas(pr, int(pr.total_gap_est / pr.W) + pr.max_sprite_h + 64);
    Weights wt;
    for (int idx : order) { CandBest best = find_best_placement(atlas, idx, wt, true); atlas.place(idx, best.ridx, best.px, best.py); }
    return atlas.to_solution();
}

// ---------- V2 Exact Guided Ejection + Spatial Ruin & Recreate ----------
static CandBest find_min_ejection_spot(const Atlas& atlas, int sidx, int H_target,
                                       const vector<double>& pen, bool prefer_evict_small,
                                       Rng& rng, vector<int>& best_conflicts) {
    const Sprite& sp = atlas.pr.sprites[sidx];
    struct Spot { int ridx, px, py, ov; };
    vector<Spot> top; top.reserve(20); int n_cand = 14;
    for (int r = 0; r < (int)sp.rots.size(); ++r) {
        const SpriteRot& sr = sp.rots[r];
        int max_x = atlas.W - sr.w, max_y = H_target - sr.h;
        if (max_x < 0 || max_y < 0) continue;
        int step = max(8, min(22, min(sr.w, sr.h) / 3));
        int ox = rng.range(0, min(step - 1, max_x)), oy = rng.range(0, min(step - 1, max_y));
        auto push = [&](int x, int y, int ov) {
            if ((int)top.size() < n_cand) {
                top.push_back({r, x, y, ov});
                if ((int)top.size() == n_cand) sort(top.begin(), top.end(), [](const Spot& a, const Spot& b) { return a.ov < b.ov; });
            } else if (ov < top.back().ov) {
                top.back() = {r, x, y, ov};
                for (int i = n_cand - 1; i > 0 && top[i].ov < top[i - 1].ov; --i) swap(top[i], top[i - 1]);
            }
        };
        for (int y = oy; y <= max_y; y += step) {
            for (int x = ox; x <= max_x; x += step) {
                int lim = ((int)top.size() == n_cand) ? min(sr.area, top.back().ov) : sr.area;
                int ov = atlas.overlap_pixels_sampled(sr, x, y, lim);
                if (ov <= lim) push(x, y, ov);
            }
            push(0, y, atlas.overlap_pixels_sampled(sr, 0, y, ((int)top.size() == n_cand) ? top.back().ov : sr.area));
            if (max_x > 0) push(max_x, y, atlas.overlap_pixels_sampled(sr, max_x, y, ((int)top.size() == n_cand) ? top.back().ov : sr.area));
        }
        for (int t = 0; t < 20; ++t) {
            int x = rng.range(0, max_x), y = rng.range(0, max_y);
            int lim = ((int)top.size() == n_cand) ? top.back().ov : sr.area;
            int ov = atlas.overlap_pixels_sampled(sr, x, y, lim);
            if (ov <= lim) push(x, y, ov);
        }
    }
    CandBest best; vector<int> conf;
    for (auto& st : top) {
        const SpriteRot& sr = sp.rots[st.ridx];
        int max_x = atlas.W - sr.w, max_y = H_target - sr.h;
        int bx = st.px, by = st.py, bov = atlas.overlap_pixels_exact(sr, bx, by, sr.area);
        for (int rad : {8, 4, 2, 1}) {
            static const int dx[8] = {-1, 1, 0, 0, -1, 1, -1, 1}, dy[8] = {0, 0, -1, 1, -1, -1, 1, 1};
            for (int tr = 0; tr < 2; ++tr) {
                bool imp = false;
                for (int d = 0; d < 8; ++d) {
                    int nx = max(0, min(max_x, bx + dx[d] * rad)), ny = max(0, min(max_y, by + dy[d] * rad));
                    if (nx == bx && ny == by) continue;
                    int nov = atlas.overlap_pixels_exact(sr, nx, ny, bov - 1);
                    if (nov < bov) { bov = nov; bx = nx; by = ny; imp = true; }
                }
                if (!imp) break;
            }
        }
        atlas.collect_conflicts(sr, bx, by, conf);
        double cost = 0.0;
        for (int v : conf) {
            double c = pen[v] * (atlas.pr.sprites[v].area + 100.0);
            if (prefer_evict_small && !atlas.pr.sprites[v].is_big) c *= 0.08;
            cost += c;
        }
        cost += -0.5 * atlas.wall_touch(sr, bx, by) + 0.05 * by + rng.uniform() * 120.0;
        if (cost < best.score) { best = {true, bx, by, st.ridx, cost}; best_conflicts = conf; }
    }
    return best;
}

static void greedy_insert_bank(Atlas& atlas, vector<int>& bank, int H_target,
                               const Weights& wb_in, const Weights& ws_in,
                               Rng& rng, double noise_big, double noise_small, bool fast_small = true) {
    sort(bank.begin(), bank.end(), [&](int a, int b) {
        const auto& sa = atlas.pr.sprites[a]; const auto& sb = atlas.pr.sprites[b];
        if (sa.is_big != sb.is_big) return sa.is_big > sb.is_big;
        return sa.area > sb.area;
    });
    vector<int> rem, sm_rem;
    Weights wb = wb_in; wb.hard_H = H_target; wb.ref_H = H_target;
    Weights ws = ws_in; ws.hard_H = H_target; ws.ref_H = H_target;
    if (fast_small) ws.scan_extra_y = 22;
    for (int u : bank) {
        const auto& sp = atlas.pr.sprites[u];
        CandBest b = find_best_placement(atlas, u, sp.is_big ? wb : ws, false, &rng, sp.is_big ? noise_big : noise_small);
        if (b.found) atlas.place(u, b.ridx, b.px, b.py);
        else if (!sp.is_big && fast_small) sm_rem.push_back(u);
        else rem.push_back(u);
    }
    // Second pass: full scan ONLY for the few leftover small sprites!
    if (!sm_rem.empty()) {
        Weights ws_full = ws_in; ws_full.hard_H = H_target; ws_full.ref_H = H_target; ws_full.scan_extra_y = 1000000;
        for (int u : sm_rem) {
            CandBest b = find_best_placement(atlas, u, ws_full, false, &rng, noise_small);
            if (b.found) atlas.place(u, b.ridx, b.px, b.py);
            else rem.push_back(u);
        }
    }
    bank.swap(rem);
}

// ---------- SPARROW V7 ----------
struct SparrowEngine {
    const Problem& pr;
    int W, H_target, M, cs, c_bw, c_bh;
    vector<int> items, px, py, ridx;
    struct Edge { int j, ov; };
    vector<vector<Edge>> adj;
    vector<int> raw_ov_sum, conf_list, conf_pos;
    vector<float> pair_w, item_w;
    bool use_pair_w = false;
    int64_t total_raw_ov = 0;
    double total_cost = 0.0;
    int ov_mode = 3;
    double base_pen = 6.0;
    static constexpr int LUT_MAX = 4096;
    vector<double> ov_lut;
    vector<uint16_t> dgrid;
    static constexpr int BUCKET_H = 64;
    int num_buckets = 1;
    vector<vector<int>> buckets;
    vector<int> item_b0, item_b1;
    vector<uint32_t> stamp_buf;
    uint32_t cur_stamp = 1;
    int64_t best_raw_ov = 1e18;
    vector<int> best_px, best_py, best_ridx;

    SparrowEngine(const Problem& p, int Ht, const vector<int>& subset, int mode = 3)
        : pr(p), W(p.W), H_target(Ht), M((int)subset.size()), cs(p.cell_shift), items(subset), ov_mode(mode) {
        c_bw = (W + (1 << cs) - 1) >> cs; c_bh = (H_target + (1 << cs) - 1) >> cs;
        dgrid.assign(size_t(c_bw) * c_bh, 0);
        px.assign(M, 0); py.assign(M, 0); ridx.assign(M, 0);
        adj.resize(M); raw_ov_sum.assign(M, 0); conf_pos.assign(M, -1);
        item_w.assign(M, 1.0f);
        if (M <= 512) { use_pair_w = true; pair_w.assign(size_t(M) * M, 1.0f); }
        num_buckets = max(1, (H_target + BUCKET_H - 1) / BUCKET_H);
        buckets.resize(num_buckets);
        item_b0.assign(M, 0); item_b1.assign(M, -1); stamp_buf.assign(M, 0);
        ov_lut.resize(LUT_MAX + 1, 0.0);
        for (int v = 1; v <= LUT_MAX; ++v) ov_lut[v] = raw_f_calc(v);
    }
    inline double raw_f_calc(int ov) const {
        if (ov <= 0) return 0.0;
        switch (ov_mode) {
            case 0: return base_pen + double(ov);
            case 1: return 1.0 + sqrt(double(ov)) * 2.0;
            case 2: return 1.0 + pow(double(ov), 0.65);
            case 3: return 4.0 + sqrt(double(ov)) * 3.0 + double(ov) * 0.15;
            default: return base_pen + double(ov);
        }
    }
    inline double ov_f(int ov) const { return (ov <= LUT_MAX) ? ov_lut[ov] : raw_f_calc(ov); }
    inline float get_w(int i, int j) const { return use_pair_w ? pair_w[size_t(i) * M + j] : 0.5f * (item_w[i] + item_w[j]); }
    inline double edge_cost(int i, int j, int ov) const { return ov > 0 ? double(get_w(i, j)) * ov_f(ov) : 0.0; }
    inline void set_conf_flag(int i) {
        bool is_c = (raw_ov_sum[i] > 0);
        if (is_c && conf_pos[i] < 0) { conf_pos[i] = (int)conf_list.size(); conf_list.push_back(i); }
        else if (!is_c && conf_pos[i] >= 0) {
            int pos = conf_pos[i], last = conf_list.back();
            conf_list[pos] = last; conf_pos[last] = pos; conf_list.pop_back(); conf_pos[i] = -1;
        }
    }
    inline void dgrid_update(int i, int sign) {
        const auto& sr = pr.sprites[items[i]].rots[ridx[i]];
        int bx = px[i] >> cs, by = py[i] >> cs;
        for (const Cell& c : sr.cells) {
            int gx = bx + c.dx, gy = by + c.dy;
            if (gx < c_bw && gy < c_bh) {
                uint16_t& cell = dgrid[size_t(gy) * c_bw + gx];
                if (sign > 0) cell = (uint16_t)min(65535, int(cell) + c.wt);
                else cell = (uint16_t)max(0, int(cell) - c.wt);
            }
        }
    }
    void bucket_remove(int i) {
        if (item_b1[i] < item_b0[i]) return;
        for (int b = item_b0[i]; b <= item_b1[i]; ++b) {
            auto& vec = buckets[b];
            for (int k = 0; k < (int)vec.size(); ++k) if (vec[k] == i) { vec[k] = vec.back(); vec.pop_back(); break; }
        }
        item_b1[i] = -1;
    }
    void bucket_add(int i) {
        const auto& sr = pr.sprites[items[i]].rots[ridx[i]];
        int b0 = max(0, (py[i] - 1) / BUCKET_H), b1 = min(num_buckets - 1, (py[i] + sr.h) / BUCKET_H);
        item_b0[i] = b0; item_b1[i] = b1;
        for (int b = b0; b <= b1; ++b) buckets[b].push_back(i);
    }
    void shrink_to(int new_H) {
        H_target = new_H; c_bh = (H_target + (1 << cs) - 1) >> cs;
        dgrid.assign(size_t(c_bw) * c_bh, 0);
        num_buckets = max(1, (H_target + BUCKET_H - 1) / BUCKET_H);
        buckets.assign(num_buckets, {});
        for (int i = 0; i < M; ++i) {
            const auto& sr = pr.sprites[items[i]].rots[ridx[i]];
            py[i] = max(0, min(H_target - sr.h, py[i]));
        }
        best_raw_ov = 1e18;
        rebuild_graph();
    }
    void init_greedy_dgrid(Rng& rng) {
        fill(dgrid.begin(), dgrid.end(), 0);
        vector<int> ord = make_order(pr, items, rng.range(0, 4), rng.range(0, 35), &rng);
        vector<int> g2l(pr.N, -1); for (int i = 0; i < M; ++i) g2l[items[i]] = i;
        for (int gid : ord) {
            int idx = g2l[gid]; const auto& sp = pr.sprites[gid];
            int best_r = 0, best_x = 0, best_y = 0; uint64_t best_sc = ~0ULL;
            for (int r = 0; r < (int)sp.rots.size(); ++r) {
                const auto& sr = sp.rots[r];
                int mx = max(0, W - sr.w), my = max(0, H_target - sr.h);
                int mbx = mx >> cs, mby = my >> cs;
                int step = (c_bw * c_bh > 4500 && sr.cells_top.size() >= 16) ? 2 : 1;
                for (int gy = 0; gy <= mby; gy += step)
                    for (int gx = 0; gx <= mbx; gx += step) {
                        uint64_t sc = 0;
                        for (const Cell& c : sr.cells_top) {
                            int ax = gx + c.dx, ay = gy + c.dy;
                            if (ax < c_bw && ay < c_bh) sc += uint64_t(dgrid[size_t(ay) * c_bw + ax]) * c.wt;
                            if (sc >= best_sc) break;
                        }
                        if (sc < best_sc || (sc == best_sc && rng.chance(0.08))) {
                            best_sc = sc; best_r = r; best_x = min(mx, gx << cs); best_y = min(my, gy << cs);
                        }
                    }
            }
            ridx[idx] = best_r; px[idx] = best_x; py[idx] = best_y;
            dgrid_update(idx, +1);
        }
        rebuild_graph();
    }
    void init_from_partial(const vector<Placement>& pl, Rng& rng, bool place_missing_by_dgrid = true, bool scale_y = false, int old_H = 0) {
        fill(dgrid.begin(), dgrid.end(), 0);
        vector<int> missing;
        for (int i = 0; i < M; ++i) {
            int sidx = items[i]; const auto& sp = pr.sprites[sidx];
            if (pl[sidx].placed) {
                int r = pl[sidx].ridx; const auto& sr = sp.rots[r];
                ridx[i] = r; px[i] = max(0, min(W - sr.w, pl[sidx].px));
                int ny = pl[sidx].py;
                if (scale_y && old_H > H_target && old_H > 0) ny = int(double(ny) * double(H_target) / double(old_H));
                py[i] = max(0, min(H_target - sr.h, ny));
                dgrid_update(i, +1);
            } else missing.push_back(i);
        }
        for (int i : missing) {
            const auto& sp = pr.sprites[items[i]];
            if (place_missing_by_dgrid) {
                int best_r = 0, best_x = 0, best_y = 0; uint64_t best_sc = ~0ULL;
                for (int r = 0; r < (int)sp.rots.size(); ++r) {
                    const auto& sr = sp.rots[r];
                    int mx = max(0, W - sr.w), my = max(0, H_target - sr.h);
                    int mbx = mx >> cs, mby = my >> cs;
                    for (int gy = 0; gy <= mby; ++gy)
                        for (int gx = 0; gx <= mbx; ++gx) {
                            uint64_t sc = 0;
                            for (const Cell& c : sr.cells_top) {
                                int ax = gx + c.dx, ay = gy + c.dy;
                                if (ax < c_bw && ay < c_bh) sc += uint64_t(dgrid[size_t(ay) * c_bw + ax]) * c.wt;
                                if (sc >= best_sc) break;
                            }
                            if (sc < best_sc || (sc == best_sc && rng.chance(0.1))) {
                                best_sc = sc; best_r = r; best_x = min(mx, gx << cs); best_y = min(my, gy << cs);
                            }
                        }
                }
                ridx[i] = best_r; px[i] = best_x; py[i] = best_y;
            } else {
                int r = rng.range(0, (int)sp.rots.size() - 1); const auto& sr = sp.rots[r];
                ridx[i] = r; px[i] = rng.range(0, max(0, W - sr.w)); py[i] = rng.range(0, max(0, H_target - sr.h));
            }
            dgrid_update(i, +1);
        }
        rebuild_graph();
    }
    void rebuild_graph() {
        fill(dgrid.begin(), dgrid.end(), 0);
        for (auto& b : buckets) b.clear();
        for (int i = 0; i < M; ++i) { adj[i].clear(); raw_ov_sum[i] = 0; conf_pos[i] = -1; }
        conf_list.clear(); total_raw_ov = 0; total_cost = 0.0;
        for (int i = 0; i < M; ++i) { bucket_add(i); dgrid_update(i, +1); }
        for (int i = 0; i < M; ++i) {
            const auto& A = pr.sprites[items[i]].rots[ridx[i]];
            int ax = px[i], ay = py[i];
            if (++cur_stamp == 0) { fill(stamp_buf.begin(), stamp_buf.end(), 0); cur_stamp = 1; }
            for (int b = item_b0[i]; b <= item_b1[i]; ++b) {
                for (int j : buckets[b]) {
                    if (j <= i || stamp_buf[j] == cur_stamp) continue;
                    stamp_buf[j] = cur_stamp;
                    const auto& B = pr.sprites[items[j]].rots[ridx[j]];
                    int ov = sprites_ov_exact(A, ax, ay, B, px[j], py[j]);
                    if (ov > 0) {
                        adj[i].push_back({j, ov}); adj[j].push_back({i, ov});
                        raw_ov_sum[i] += ov; raw_ov_sum[j] += ov;
                        total_raw_ov += ov; total_cost += edge_cost(i, j, ov);
                    }
                }
            }
        }
        for (int i = 0; i < M; ++i) set_conf_flag(i);
        save_best();
    }
    void save_best() { if (total_raw_ov < best_raw_ov) { best_raw_ov = total_raw_ov; best_px = px; best_py = py; best_ridx = ridx; } }
    void restore_best() { px = best_px; py = best_py; ridx = best_ridx; rebuild_graph(); }

    double eval_pos(int i, int nr, int nx, int ny, double cutoff, vector<Edge>* out_edges = nullptr, int* out_raw = nullptr) {
        const auto& A = pr.sprites[items[i]].rots[nr];
        int b0 = max(0, (ny - 1) / BUCKET_H), b1 = min(num_buckets - 1, (ny + A.h) / BUCKET_H);
        double cost = 0.0; int raw = 0;
        if (out_edges) out_edges->clear();
        if (++cur_stamp == 0) { fill(stamp_buf.begin(), stamp_buf.end(), 0); cur_stamp = 1; }
        for (int b = b0; b <= b1; ++b) {
            for (int j : buckets[b]) {
                if (j == i || stamp_buf[j] == cur_stamp) continue;
                stamp_buf[j] = cur_stamp;
                const auto& B = pr.sprites[items[j]].rots[ridx[j]];
                int ov = sprites_ov_exact(A, nx, ny, B, px[j], py[j]);
                if (ov > 0) {
                    cost += edge_cost(i, j, ov); raw += ov;
                    if (out_edges) out_edges->push_back({j, ov});
                    if (!out_edges && cost > cutoff) return cost;
                }
            }
        }
        if (out_raw) *out_raw = raw;
        return cost;
    }
    double current_item_cost(int i) const { double c = 0.0; for (const auto& e : adj[i]) c += edge_cost(i, e.j, e.ov); return c; }
    void commit_move(int i, int nr, int nx, int ny, const vector<Edge>& new_edges, int new_raw, double new_cost, double old_cost) {
        for (const auto& e : adj[i]) {
            int j = e.j; auto& aj = adj[j];
            for (int k = 0; k < (int)aj.size(); ++k) if (aj[k].j == i) { aj[k] = aj.back(); aj.pop_back(); break; }
            raw_ov_sum[j] -= e.ov; set_conf_flag(j);
        }
        total_raw_ov -= raw_ov_sum[i]; total_cost -= old_cost;
        bucket_remove(i); dgrid_update(i, -1);
        ridx[i] = nr; px[i] = nx; py[i] = ny;
        bucket_add(i); dgrid_update(i, +1);
        adj[i] = new_edges; raw_ov_sum[i] = new_raw;
        for (const auto& e : new_edges) { adj[e.j].push_back({i, e.ov}); raw_ov_sum[e.j] += e.ov; set_conf_flag(e.j); }
        total_raw_ov += new_raw; total_cost += new_cost;
        set_conf_flag(i); save_best();
    }
    void move_item(int i, int nr, int nx, int ny) {
        double old_c = current_item_cost(i); vector<Edge> ne; int nraw = 0;
        double new_c = eval_pos(i, nr, nx, ny, 1e300, &ne, &nraw);
        commit_move(i, nr, nx, ny, ne, nraw, new_c, old_c);
    }
    void gls_bump(float alpha = 0.45f) {
        int max_ov = 1;
        for (int i : conf_list) for (const auto& e : adj[i]) if (e.j > i) max_ov = max(max_ov, e.ov);
        for (int i : conf_list) for (const auto& e : adj[i]) {
            int j = e.j; if (j <= i) continue;
            float add = alpha * float(0.30 + 0.70 * double(e.ov) / double(max_ov));
            if (use_pair_w) { float nw = min(25.0f, pair_w[size_t(i) * M + j] + add); pair_w[size_t(i) * M + j] = nw; pair_w[size_t(j) * M + i] = nw; }
            else { item_w[i] = min(25.0f, item_w[i] + 0.5f * add); item_w[j] = min(25.0f, item_w[j] + 0.5f * add); }
        }
        double nt = 0.0; for (int i : conf_list) for (const auto& e : adj[i]) if (e.j > i) nt += edge_cost(i, e.j, e.ov);
        total_cost = nt;
    }
    void gls_decay(float factor = 0.90f) {
        if (use_pair_w) for (float& w : pair_w) w = max(1.0f, w * factor);
        else for (float& w : item_w) w = max(1.0f, w * factor);
        double nt = 0.0; for (int i : conf_list) for (const auto& e : adj[i]) if (e.j > i) nt += edge_cost(i, e.j, e.ov);
        total_cost = nt;
    }

    bool exact_rescue(Atlas& tmp_atlas) {
        if (total_raw_ov == 0) return true;
        if (conf_list.size() > 8 || total_raw_ov > 300) return false;
        vector<int> snap = conf_list;
        for (int i : snap) {
            if (raw_ov_sum[i] == 0) continue;
            const auto& sr = pr.sprites[items[i]].rots[ridx[i]];
            int mx = max(0, W - sr.w), my = max(0, H_target - sr.h);
            for (int dy = -4; dy <= 4; ++dy) {
                int ny = py[i] + dy; if (ny < 0 || ny > my) continue;
                for (int dx = -4; dx <= 4; ++dx) {
                    int nx = px[i] + dx; if (nx < 0 || nx > mx) continue;
                    if (eval_pos(i, ridx[i], nx, ny, 0.0) == 0.0) {
                        move_item(i, ridx[i], nx, ny); if (total_raw_ov == 0) return true; break;
                    }
                }
                if (raw_ov_sum[i] == 0) break;
            }
        }
        if (conf_list.size() == 2) {
            for (int i : snap) {
                if (raw_ov_sum[i] == 0 || adj[i].size() != 1) continue;
                tmp_atlas.clear(); tmp_atlas.ensure_rows(H_target + pr.max_sprite_h + 16);
                for (int k = 0; k < M; ++k) if (k != i) tmp_atlas.place(items[k], ridx[k], px[k], py[k]);
                Weights w{0.0, 0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 100000, H_target, H_target};
                CandBest b = find_best_placement(tmp_atlas, items[i], w, true);
                if (b.found) { move_item(i, b.ridx, b.px, b.py); return total_raw_ov == 0; }
            }
            for (int c_idx = 0; c_idx < 2; ++c_idx) {
                int i = conf_list[c_idx];
                const auto& A = pr.sprites[items[i]].rots[ridx[i]];
                int b0 = max(0, (py[i] - 18) / BUCKET_H), b1 = min(num_buckets - 1, (py[i] + A.h + 18) / BUCKET_H);
                int old_ov = raw_ov_sum[i];
                static const int dx[8] = {-1, 1, 0, 0, -1, 1, -1, 1}, dy[8] = {0, 0, -1, 1, -1, -1, 1, 1};
                vector<int> neigh;
                if (++cur_stamp == 0) { fill(stamp_buf.begin(), stamp_buf.end(), 0); cur_stamp = 1; }
                for (int b = b0; b <= b1; ++b) for (int j : buckets[b]) {
                    if (j == i || raw_ov_sum[j] > 0 || stamp_buf[j] == cur_stamp) continue;
                    stamp_buf[j] = cur_stamp;
                    const auto& B = pr.sprites[items[j]].rots[ridx[j]];
                    if (px[i] + A.w + 18 < px[j] || px[j] + B.w + 18 < px[i] || py[i] + A.h + 18 < py[j] || py[j] + B.h + 18 < py[i]) continue;
                    neigh.push_back(j);
                }
                for (int j : neigh) {
                    const auto& B = pr.sprites[items[j]].rots[ridx[j]];
                    int mxj = max(0, W - B.w), myj = max(0, H_target - B.h);
                    int oxj = px[j], oyj = py[j];
                    for (int d = 0; d < 8; ++d) {
                        int moved_x = oxj, moved_y = oyj;
                        for (int step : {12, 6, 3, 1}) {
                            int nxj = max(0, min(mxj, moved_x + dx[d] * step)), nyj = max(0, min(myj, moved_y + dy[d] * step));
                            if ((nxj != moved_x || nyj != moved_y) && eval_pos(j, ridx[j], nxj, nyj, 0.0) == 0.0) { moved_x = nxj; moved_y = nyj; }
                        }
                        if (moved_x == oxj && moved_y == oyj) continue;
                        move_item(j, ridx[j], moved_x, moved_y);
                        int mxi = max(0, W - A.w), myi = max(0, H_target - A.h);
                        for (int d2 = 0; d2 < 8; ++d2) for (int dist = 1; dist <= 8; ++dist) {
                            int nxi = max(0, min(mxi, px[i] + dx[d2] * dist)), nyi = max(0, min(myi, py[i] + dy[d2] * dist));
                            if (eval_pos(i, ridx[i], nxi, nyi, 0.0) == 0.0) { move_item(i, ridx[i], nxi, nyi); if (total_raw_ov == 0) return true; }
                        }
                        if (total_raw_ov >= old_ov) move_item(j, ridx[j], oxj, oyj);
                        else return total_raw_ov == 0;
                    }
                }
            }
        }
        return total_raw_ov == 0;
    }

    void global_vision_search(int i, Rng& rng, int& best_r, int& best_x, int& best_y, double& best_c, int ntop = 6) {
        const auto& sp = pr.sprites[items[i]];
        dgrid_update(i, -1);
        struct VC { int r, x, y; uint64_t sc; };
        VC tops[10]; int nt = 0; ntop = min(ntop, 10);
        int cell_sz = 1 << cs;
        for (int r = 0; r < (int)sp.rots.size(); ++r) {
            const auto& sr = sp.rots[r];
            int mx = W - sr.w, my = H_target - sr.h;
            if (mx < 0 || my < 0) continue;
            int mbx = mx >> cs, mby = my >> cs;
            int step_b = (c_bw * c_bh > 4000 && sr.cells_top.size() >= 14) ? 2 : 1;
            int ox = (step_b > 1) ? rng.range(0, 1) : 0, oy = (step_b > 1) ? rng.range(0, 1) : 0;
            for (int gy = oy; gy <= mby; gy += step_b) {
                for (int gx = ox; gx <= mbx; gx += step_b) {
                    uint64_t sc = 0, cut = (nt == ntop) ? tops[nt - 1].sc : ~0ULL;
                    for (const Cell& c : sr.cells_top) {
                        int ax = gx + c.dx, ay = gy + c.dy;
                        if (ax < c_bw && ay < c_bh) sc += uint64_t(dgrid[size_t(ay) * c_bw + ax]) * c.wt;
                        if (sc >= cut) break;
                    }
                    if (sc < cut || (nt < ntop) || (sc == cut && rng.chance(0.03))) {
                        int px0 = min(mx, max(0, (gx << cs) + rng.range(0, cell_sz - 1)));
                        int py0 = min(my, max(0, (gy << cs) + rng.range(0, cell_sz - 1)));
                        if (nt < ntop) tops[nt++] = {r, px0, py0, sc};
                        else tops[nt - 1] = {r, px0, py0, sc};
                        for (int k = nt - 1; k > 0 && tops[k].sc < tops[k - 1].sc; --k) swap(tops[k], tops[k - 1]);
                    }
                }
            }
        }
        dgrid_update(i, +1);
        for (int t = 0; t < nt; ++t) {
            int r = tops[t].r, bx = tops[t].x, by = tops[t].y;
            const auto& sr = sp.rots[r];
            int mx = max(0, W - sr.w), my = max(0, H_target - sr.h);
            double bc = eval_pos(i, r, bx, by, 1e300);
            if (bc == 0.0) { best_c = 0.0; best_r = r; best_x = bx; best_y = by; return; }
            for (int rad : {8, 4, 2, 1}) {
                static const int dx[8] = {-1, 1, 0, 0, -1, 1, -1, 1}, dy[8] = {0, 0, -1, 1, -1, -1, 1, 1};
                for (int tr = 0; tr < 2; ++tr) {
                    bool imp = false;
                    for (int d = 0; d < (rad <= 2 ? 8 : 4); ++d) {
                        int nx = max(0, min(mx, bx + dx[d] * rad)), ny = max(0, min(my, by + dy[d] * rad));
                        if (nx == bx && ny == by) continue;
                        double c = eval_pos(i, r, nx, ny, bc);
                        if (c < bc) { bc = c; bx = nx; by = ny; imp = true; if (bc == 0.0) break; }
                    }
                    if (!imp || bc == 0.0) break;
                }
                if (bc == 0.0) break;
            }
            if (bc < best_c) { best_c = bc; best_r = r; best_x = bx; best_y = by; if (bc == 0.0) return; }
        }
    }

    void compact_zero_overlap(int mode, Rng& rng, int sweeps = 3) {
        vector<int> ord(M); iota(ord.begin(), ord.end(), 0);
        for (int sw = 0; sw < sweeps; ++sw) {
            if (mode == 0 || mode == 1) sort(ord.begin(), ord.end(), [&](int a, int b) { return py[a] < py[b]; });
            else if (mode == 2) sort(ord.begin(), ord.end(), [&](int a, int b) { return py[a] > py[b]; });
            else if (mode == 3) sort(ord.begin(), ord.end(), [&](int a, int b) { return px[a] < px[b]; });
            else for (int i = M - 1; i > 0; --i) swap(ord[i], ord[rng.range(0, i)]);
            for (int i : ord) {
                const auto& sr = pr.sprites[items[i]].rots[ridx[i]];
                int mx = max(0, W - sr.w), my = max(0, H_target - sr.h);
                int cx = px[i], cy = py[i];
                int dy = (mode == 2) ? 1 : -1;
                if (mode == 4) dy = (cy + sr.h / 2 < H_target / 2) ? -1 : 1;
                int dx = (mode == 0 || mode == 3) ? -1 : (mode == 1 ? 1 : ((cx + sr.w / 2 < W / 2) ? -1 : 1));
                for (int step : {64, 32, 16, 8, 4, 2, 1}) while (true) {
                    int ny = cy + dy * step; if (ny < 0 || ny > my) break;
                    if (eval_pos(i, ridx[i], cx, ny, 0.0) == 0.0) cy = ny; else break;
                }
                for (int step : {64, 32, 16, 8, 4, 2, 1}) while (true) {
                    int nx = cx + dx * step; if (nx < 0 || nx > mx) break;
                    if (eval_pos(i, ridx[i], nx, cy, 0.0) == 0.0) cx = nx; else break;
                }
                if (cx != px[i] || cy != py[i]) move_item(i, ridx[i], cx, cy);
            }
        }
    }

    bool try_coupled_push(int i, Rng& rng) {
        if (adj[i].empty()) return false;
        int j = adj[i][rng.range(0, (int)adj[i].size() - 1)].j;
        const auto& sri = pr.sprites[items[i]].rots[ridx[i]]; const auto& srj = pr.sprites[items[j]].rots[ridx[j]];
        double dx = (px[i] + sri.w * 0.5) - (px[j] + srj.w * 0.5), dy = (py[i] + sri.h * 0.5) - (py[j] + srj.h * 0.5);
        double len = sqrt(dx * dx + dy * dy);
        if (len < 1e-6) { dx = 1.0; dy = 0.0; } else { dx /= len; dy /= len; }
        int old_ov_ij = 0; for (const auto& e : adj[i]) if (e.j == j) { old_ov_ij = e.ov; break; }
        double old_pair = current_item_cost(i) + current_item_cost(j) - edge_cost(i, j, old_ov_ij);
        int oxi = px[i], oyi = py[i], oxj = px[j], oyj = py[j];
        int mxi = max(0, W - sri.w), myi = max(0, H_target - sri.h), mxj = max(0, W - srj.w), myj = max(0, H_target - srj.h);
        for (int dist : {2, 5, 10, 20}) {
            int nxi = max(0, min(mxi, int(round(oxi + dx * dist)))), nyi = max(0, min(myi, int(round(oyi + dy * dist))));
            int nxj = max(0, min(mxj, int(round(oxj - dx * dist)))), nyj = max(0, min(myj, int(round(oyj - dy * dist))));
            if (nxi == oxi && nyi == oyi && nxj == oxj && nyj == oyj) continue;
            move_item(i, ridx[i], nxi, nyi); move_item(j, ridx[j], nxj, nyj);
            int nov_ij = 0; for (const auto& e : adj[i]) if (e.j == j) { nov_ij = e.ov; break; }
            double new_pair = current_item_cost(i) + current_item_cost(j) - edge_cost(i, j, nov_ij);
            if (new_pair < old_pair) return true;
            move_item(i, ridx[i], oxi, oyi); move_item(j, ridx[j], oxj, oyj);
        }
        return false;
    }

    bool run_timed(Rng& rng, double max_sec, const function<bool()>& ext_stop, Atlas& rescue_atlas, int gls_period = 120) {
        if (total_raw_ov == 0) return true;
        auto t_start = chrono::steady_clock::now();
        double limit_sec = max_sec; int extensions = 0;
        vector<Edge> tmp_edges;
        int64_t last_best_ov = best_raw_ov;
        int last_best_it = 0, last_rescue_ov = 1e9, it = 0;

        while (true) {
            if (total_raw_ov == 0) return true;
            if (total_raw_ov <= 250 && conf_list.size() <= 8 && total_raw_ov < last_rescue_ov) {
                last_rescue_ov = (int)total_raw_ov;
                if (exact_rescue(rescue_atlas)) return true;
            }
            if ((it & 63) == 0) {
                if (ext_stop()) break;
                double el = chrono::duration<double>(chrono::steady_clock::now() - t_start).count();
                if (el >= limit_sec) {
                    if (extensions < 2 && best_raw_ov <= 150) {
                        limit_sec += max(1.0, max_sec * 0.6); ++extensions;
                        restore_best();
                        if (exact_rescue(rescue_atlas)) return true;
                    } else break;
                }
            }
            ++it;
            int i = conf_list[rng.range(0, (int)conf_list.size() - 1)];
            if (rng.chance(0.45) && conf_list.size() > 1) {
                int j = conf_list[rng.range(0, (int)conf_list.size() - 1)];
                if (raw_ov_sum[j] > raw_ov_sum[i]) i = j;
            }
            const auto& sp = pr.sprites[items[i]];
            int cur_r = ridx[i], cur_x = px[i], cur_y = py[i];
            const auto& cur_sr = sp.rots[cur_r];
            double cur_c = current_item_cost(i);
            int best_r = cur_r, best_x = cur_x, best_y = cur_y;
            double best_c = cur_c;
            double u = rng.uniform();

            if (u < 0.72) {
                double rvx = 0.0, rvy = 0.0, icx = cur_x + cur_sr.w * 0.5, icy = cur_y + cur_sr.h * 0.5;
                for (const auto& e : adj[i]) {
                    const auto& B = pr.sprites[items[e.j]].rots[ridx[e.j]];
                    double dx = icx - (px[e.j] + B.w * 0.5), dy = icy - (py[e.j] + B.h * 0.5);
                    double len = sqrt(dx * dx + dy * dy) + 1.0, wt = double(get_w(i, e.j)) * ov_f(e.ov);
                    rvx += (dx / len) * wt; rvy += (dy / len) * wt;
                }
                double rlen = sqrt(rvx * rvx + rvy * rvy);
                if (rlen > 1e-6) { rvx /= rlen; rvy /= rlen; }
                int mx = max(0, W - cur_sr.w), my = max(0, H_target - cur_sr.h);
                for (int dist : {1, 2, 4, 8, 16, 32, 64}) {
                    int nx = max(0, min(mx, int(round(cur_x + rvx * dist)))), ny = max(0, min(my, int(round(cur_y + rvy * dist))));
                    if (nx == cur_x && ny == cur_y) continue;
                    double c = eval_pos(i, cur_r, nx, ny, best_c);
                    if (c < best_c) { best_c = c; best_r = cur_r; best_x = nx; best_y = ny; if (c == 0.0) break; }
                }
                if (best_c > 0.0 && total_raw_ov <= 500) {
                    static const int dx[8] = {-1, 1, 0, 0, -1, 1, -1, 1}, dy[8] = {0, 0, -1, 1, -1, -1, 1, 1};
                    for (int dist : {1, 2, 4}) {
                        for (int d = 0; d < 8; ++d) {
                            int nx = max(0, min(mx, cur_x + dx[d] * dist)), ny = max(0, min(my, cur_y + dy[d] * dist));
                            if (nx == cur_x && ny == cur_y) continue;
                            double c = eval_pos(i, cur_r, nx, ny, best_c);
                            if (c < best_c) { best_c = c; best_r = cur_r; best_x = nx; best_y = ny; if (c == 0.0) break; }
                        }
                        if (best_c == 0.0) break;
                    }
                }
                if (best_c > 0.0) {
                    for (int t = 0; t < 10; ++t) {
                        int nr = (t >= 5 && sp.rots.size() > 1) ? rng.range(0, (int)sp.rots.size() - 1) : cur_r;
                        const auto& sr = sp.rots[nr];
                        int mrx = max(0, W - sr.w), mry = max(0, H_target - sr.h);
                        int rad = (t % 5 < 2) ? 3 : (t % 5 < 4 ? 14 : 42);
                        int nx = max(0, min(mrx, cur_x + cur_sr.w / 2 - sr.w / 2 + rng.range(-rad, rad)));
                        int ny = max(0, min(mry, cur_y + cur_sr.h / 2 - sr.h / 2 + rng.range(-rad, rad)));
                        double c = eval_pos(i, nr, nx, ny, best_c);
                        if (c < best_c) { best_c = c; best_r = nr; best_x = nx; best_y = ny; if (c == 0.0) break; }
                    }
                }
            } else if (u < 0.85) {
                global_vision_search(i, rng, best_r, best_x, best_y, best_c, (M <= 100 ? 7 : 5));
            } else if (u < 0.93) {
                if (try_coupled_push(i, rng)) goto post_step;
                continue;
            } else if (M >= 2) {
                int j = (rng.chance(0.5) && !adj[i].empty()) ? adj[i][rng.range(0, (int)adj[i].size() - 1)].j : rng.range(0, M - 1);
                if (j == i) j = (i + 1) % M;
                const auto& spj = pr.sprites[items[j]];
                int ci_x = cur_x + cur_sr.w / 2, ci_y = cur_y + cur_sr.h / 2;
                int cj_x = px[j] + spj.rots[ridx[j]].w / 2, cj_y = py[j] + spj.rots[ridx[j]].h / 2;
                int oxi = px[i], oyi = py[i], ori = ridx[i], oxj = px[j], oyj = py[j], orj = ridx[j];
                int old_ov_ij = 0; for (const auto& e : adj[i]) if (e.j == j) { old_ov_ij = e.ov; break; }
                double old_pair = current_item_cost(i) + current_item_cost(j) - edge_cost(i, j, old_ov_ij);
                int nri = rng.range(0, (int)sp.rots.size() - 1), nrj = rng.range(0, (int)spj.rots.size() - 1);
                const auto& sri = sp.rots[nri]; const auto& srj = spj.rots[nrj];
                move_item(i, nri, max(0, min(W - sri.w, cj_x - sri.w / 2)), max(0, min(H_target - sri.h, cj_y - sri.h / 2)));
                move_item(j, nrj, max(0, min(W - srj.w, ci_x - srj.w / 2)), max(0, min(H_target - srj.h, ci_y - srj.h / 2)));
                int nov_ij = 0; for (const auto& e : adj[i]) if (e.j == j) { nov_ij = e.ov; break; }
                double new_pair = current_item_cost(i) + current_item_cost(j) - edge_cost(i, j, nov_ij);
                double T = max(1.0, old_pair * 0.08);
                if (!(new_pair <= old_pair || rng.uniform() < exp(-(new_pair - old_pair) / T))) {
                    move_item(i, ori, oxi, oyi); move_item(j, orj, oxj, oyj);
                }
                goto post_step;
            }

            if (best_c < cur_c) {
                int nraw = 0;
                double nc = eval_pos(i, best_r, best_x, best_y, 1e300, &tmp_edges, &nraw);
                commit_move(i, best_r, best_x, best_y, tmp_edges, nraw, nc, cur_c);
            } else if (rng.chance(0.06)) {
                int nr = rng.chance(0.25) ? rng.range(0, (int)sp.rots.size() - 1) : cur_r;
                const auto& sr = sp.rots[nr];
                int mx = max(0, W - sr.w), my = max(0, H_target - sr.h);
                int rad = rng.range(3, 18);
                int nx = max(0, min(mx, cur_x + cur_sr.w / 2 - sr.w / 2 + rng.range(-rad, rad)));
                int ny = max(0, min(my, cur_y + cur_sr.h / 2 - sr.h / 2 + rng.range(-rad, rad)));
                int nraw = 0;
                double nc = eval_pos(i, nr, nx, ny, 1e300, &tmp_edges, &nraw);
                double T = max(1.5, cur_c * 0.18);
                if (rng.uniform() < exp(-(nc - cur_c) / T)) commit_move(i, nr, nx, ny, tmp_edges, nraw, nc, cur_c);
            }

        post_step:
            if (total_raw_ov == 0) return true;
            if (best_raw_ov < last_best_ov) { last_best_ov = best_raw_ov; last_best_it = it; last_rescue_ov = 1e9; }
            if (it % gls_period == 0) {
                gls_bump(0.45f);
                if (it % (gls_period * 4) == 0) gls_decay(0.92f);
            }
            if (total_raw_ov > best_raw_ov * 4 + 1200 && it - last_best_it > gls_period * 3) {
                restore_best(); gls_decay(0.88f);
                if (!conf_list.empty()) {
                    int ci = conf_list[rng.range(0, (int)conf_list.size() - 1)];
                    int br = ridx[ci], bx = px[ci], by = py[ci]; double bc = 1e300;
                    global_vision_search(ci, rng, br, bx, by, bc, 6);
                    move_item(ci, br, bx, by);
                }
                last_best_it = it;
            } else if (it - last_best_it > gls_period * 10) {
                restore_best();
                int k = min((int)conf_list.size(), rng.range(1, 3));
                for (int t = 0; t < k && !conf_list.empty(); ++t) {
                    int ci = conf_list[rng.range(0, (int)conf_list.size() - 1)];
                    int br = ridx[ci], bx = px[ci], by = py[ci]; double bc = 1e300;
                    global_vision_search(ci, rng, br, bx, by, bc, 6);
                    move_item(ci, br, bx, by);
                }
                last_best_it = it;
            }
        }
        return total_raw_ov == 0;
    }

    vector<Placement> export_placements() const {
        vector<Placement> out(pr.N);
        for (int i = 0; i < M; ++i) out[items[i]] = {px[i], py[i], ridx[i], true};
        return out;
    }
};

// ---------- Shared State ----------
struct SharedState {
    mutex mtx;
    Solution best;
    atomic<int> best_H{1000000000};
    atomic<int> best_big_H{1000000000};
    vector<Placement> best_big_pl;
    bool has_best_big = false;
    chrono::steady_clock::time_point start_time;
    double deadline_sec = 59.0;
    string out_path;
    FILE* trace_f = nullptr;
    const Problem* pr = nullptr;

    void try_update_big(int bH, const vector<Placement>& bpl, int wid) {
        if (bH >= best_big_H.load(memory_order_relaxed)) return;
        lock_guard<mutex> lk(mtx);
        if (bH < best_big_H.load(memory_order_relaxed)) {
            best_big_H.store(bH, memory_order_relaxed);
            best_big_pl = bpl; has_best_big = true;
            double t = chrono::duration<double>(chrono::steady_clock::now() - start_time).count();
            fprintf(stderr, "[%.2fs] T%d NEW BEST BIG H=%d (ratio=%.3f)\n", t, wid, bH, double(bH) / (pr->total_gap_est / pr->W));
        }
    }

    void try_update(const Solution& cand, int wid) {
        if (cand.H >= best_H.load(memory_order_relaxed)) return;
        string err;
        if (!verify_solution(*pr, cand, &err)) {
            fprintf(stderr, "[WARN] T%d invalid sol H=%d: %s\n", wid, cand.H, err.c_str());
            return;
        }
        lock_guard<mutex> lk(mtx);
        if (cand.H < best.H) {
            best = cand;
            best_H.store(cand.H, memory_order_relaxed);
            double t = chrono::duration<double>(chrono::steady_clock::now() - start_time).count();
            double dens = best.density(*pr);
            fprintf(stderr, "[%.2fs] T%d NEW BEST H=%d density=%.4f (lb_gap=%.1f, ratio=%.3f)\n",
                    t, wid, best.H, dens, pr->total_gap_est / pr->W, double(best.H) / (pr->total_gap_est / pr->W));
            if (trace_f) {
                fprintf(trace_f, "{\"t\":%.4f,\"h\":%d,\"d\":%.6f,\"w\":%d}\n", t, best.H, dens, wid);
                fflush(trace_f);
            }
            string tmp = out_path + ".tmp." + to_string((long long)getpid());
            FILE* f = fopen(tmp.c_str(), "w");
            if (f) {
                fprintf(f, "{\"placements\":[");
                for (int i = 0; i < pr->N; ++i) {
                    const auto& p = best.pl[i]; const auto& sp = pr->sprites[i]; const auto& sr = sp.rots[p.ridx];
                    if (i > 0) fputc(',', f);
                    fprintf(f, "{\"id\":%d,\"x\":%d,\"y\":%d,\"rot\":%d}", sp.id, p.px - sr.ox, p.py - sr.oy, sr.rot);
                }
                fprintf(f, "]}\n"); fclose(f); rename(tmp.c_str(), out_path.c_str());
            }
        }
    }
    inline bool time_up() const { return chrono::duration<double>(chrono::steady_clock::now() - start_time).count() >= deadline_sec; }
    inline double remaining() const { return max(0.0, deadline_sec - chrono::duration<double>(chrono::steady_clock::now() - start_time).count()); }
};

// Fast 2-pass sand filler (10x faster on #4/#5!)
static Solution fill_subset_complete(Atlas& atlas, const vector<int>& core_ids, const vector<int>& rest_ids,
                                     const vector<Placement>& core_pl, int H_cap, Rng& rng,
                                     int& out_rem_capped, int ord_mode = 0, int noise_pct = 0) {
    const Problem& pr = atlas.pr;
    atlas.clear();
    atlas.ensure_rows(max(H_cap, pr.max_sprite_h) + pr.max_sprite_h + 64);
    for (int u : core_ids) if (core_pl[u].placed) atlas.place(u, core_pl[u].ridx, core_pl[u].px, core_pl[u].py);
    vector<int> ord = make_order(pr, rest_ids, ord_mode, noise_pct, &rng);
    Weights ws_fast{0.08, 0.40, 0.0, 0.0, 0.22, 0.45, 0.01, 0.001, 22, H_cap, H_cap};
    Weights ws_full{0.05, 0.35, 0.0, 0.0, 0.25, 0.50, 0.01, 0.001, 1000000, H_cap, H_cap};
    Weights ws_open{1.0, 0.08, 0.0, 8.0, 0.15, 0.30, 0.0, 0.001, 28, H_cap, 0};
    vector<int> pass2, overflow;
    for (int u : ord) {
        CandBest b = find_best_placement(atlas, u, ws_fast, false, &rng, noise_pct ? 0.5 : 0.0);
        if (b.found) atlas.place(u, b.ridx, b.px, b.py);
        else pass2.push_back(u);
    }
    for (int u : pass2) {
        CandBest b = find_best_placement(atlas, u, ws_full, false, &rng, noise_pct ? 0.5 : 0.0);
        if (b.found) atlas.place(u, b.ridx, b.px, b.py);
        else overflow.push_back(u);
    }
    out_rem_capped = (int)overflow.size();
    for (int u : overflow) {
        ws_open.ref_H = atlas.cur_H;
        CandBest b = find_best_placement(atlas, u, ws_open, false);
        atlas.place(u, b.ridx, b.px, b.py);
    }
    return atlas.to_solution();
}

// V2 exact Ruin & Recreate + Guided Ejection squeeze
static bool squeeze_atlas_rnr(Atlas& atlas, vector<int>& bank, int H_target, SharedState& sh, Rng& rng,
                              int max_iters, bool big_only) {
    const Problem& pr = atlas.pr;
    vector<double> pen(pr.N, 1.0);
    int best_area = 1e9; vector<Placement> best_pl; vector<int> best_bank;
    auto bank_area = [&](const vector<int>& b) { int s = 0; for (int u : b) s += pr.sprites[u].area; return s; };
    Weights wb{0.2, 0.25, 0.15, 0.0, 0.12, 0.25, 0.02, 0.001, 45, H_target, H_target};
    Weights ws{0.1, 0.40, 0.0,  0.0, 0.18, 0.35, 0.01, 0.001, 22, H_target, H_target};
    auto save = [&]() { int ba = bank_area(bank); if (ba < best_area) { best_area = ba; best_pl = atlas.pl; best_bank = bank; } };
    greedy_insert_bank(atlas, bank, H_target, wb, ws, rng, 0.0, 0.0, true);
    if (bank.empty()) return true;
    save();
    vector<int> conf; int stag = 0;
    for (int it = 0; it < max_iters; ++it) {
        if ((it & 7) == 0 && (sh.time_up() || (!big_only && H_target >= sh.best_H.load(memory_order_relaxed)))) break;
        Weights wbc = wb, wsc = ws;
        int wm = rng.range(0, 3);
        if (wm == 0) { wbc.w_contact = 0.25; wbc.w_wall = 0.45; wbc.w_y = 0.15; }
        else if (wm == 1) { wbc.w_contact = 0.06; wbc.w_wall = 0.12; wbc.w_y = 0.6; wbc.w_yh = 0.4; }
        else if (wm == 2) { wbc.w_contact = 0.15; wbc.w_wall = 0.30; wbc.w_cy = 0.5; wbc.w_yh = 0.1; }
        else { wbc.w_contact = 0.30; wbc.w_wall = 0.50; wbc.w_y = 0.05; wbc.w_yh = 0.05; wbc.scan_extra_y = 80; }
        double r = rng.uniform();
        if (r < 0.60) {
            int ui = 0;
            for (int i = 1; i < (int)bank.size(); ++i) {
                if (pr.sprites[bank[i]].is_big && !pr.sprites[bank[ui]].is_big) ui = i;
                else if (pr.sprites[bank[i]].is_big == pr.sprites[bank[ui]].is_big && rng.chance(0.4)) ui = i;
            }
            if (rng.chance(0.35)) ui = rng.range(0, (int)bank.size() - 1);
            int u = bank[ui]; bank[ui] = bank.back(); bank.pop_back();
            CandBest spot = find_min_ejection_spot(atlas, u, H_target, pen, pr.sprites[u].is_big && !big_only, rng, conf);
            if (spot.found) {
                for (int v : conf) { atlas.remove(v); bank.push_back(v); }
                atlas.place(u, spot.ridx, spot.px, spot.py);
                greedy_insert_bank(atlas, bank, H_target, wbc, wsc, rng, 1.5, 0.5, true);
            } else bank.push_back(u);
        } else if (r < 0.88 && !atlas.placed_list.empty()) {
            int anchor = atlas.placed_list[rng.range(0, (int)atlas.placed_list.size() - 1)];
            if (rng.chance(0.6)) for (int t = 0; t < 4; ++t) {
                int c = atlas.placed_list[rng.range(0, (int)atlas.placed_list.size() - 1)];
                if (atlas.pl[c].py + pr.sprites[c].rots[atlas.pl[c].ridx].h > atlas.pl[anchor].py + pr.sprites[anchor].rots[atlas.pl[anchor].ridx].h) anchor = c;
            }
            const auto& ap = atlas.pl[anchor]; const auto& ar = pr.sprites[anchor].rots[ap.ridx];
            int cx = ap.px + ar.w / 2, cy = ap.py + ar.h / 2;
            int rx = rng.range(ar.w / 2 + 20, ar.w + 110), ry = rng.range(ar.h / 2 + 20, ar.h + 110);
            int max_rem = big_only ? rng.range(2, max(3, min(14, (int)pr.big_ids.size() / 2)))
                                   : rng.range(4, max(6, min(28, pr.N / 4)));
            vector<pair<int, int>> cands;
            for (int v : atlas.placed_list) {
                const auto& vp = atlas.pl[v]; const auto& vr = pr.sprites[v].rots[vp.ridx];
                int vx = vp.px + vr.w / 2, vy = vp.py + vr.h / 2;
                if (abs(vx - cx) <= rx && abs(vy - cy) <= ry) cands.push_back({abs(vx - cx) + abs(vy - cy), v});
            }
            sort(cands.begin(), cands.end());
            int removed = 0;
            for (auto& [d, v] : cands) {
                if (removed >= max_rem) break;
                if (!big_only && pr.sprites[v].is_big && removed > max_rem / 2 && rng.chance(0.5)) continue;
                atlas.remove(v); bank.push_back(v); ++removed;
            }
            if (!bank.empty() && rng.chance(0.5)) {
                for (int i = 0; i < (int)bank.size(); ++i) if (pr.sprites[bank[i]].is_big) { swap(bank[i], bank[0]); break; }
                CandBest b0 = find_best_placement(atlas, bank[0], wbc, false, &rng, 5.0);
                if (b0.found) { int u0 = bank[0]; bank.erase(bank.begin()); atlas.place(u0, b0.ridx, b0.px, b0.py); }
            }
            greedy_insert_bank(atlas, bank, H_target, wbc, wsc, rng, 2.0, 0.5, true);
        } else {
            int B = rng.range(max(40, H_target / 6), max(80, H_target / 3));
            vector<int> tr;
            for (int v : atlas.placed_list) if (atlas.pl[v].py + pr.sprites[v].rots[atlas.pl[v].ridx].h >= H_target - B) tr.push_back(v);
            for (int v : tr) { atlas.remove(v); bank.push_back(v); }
            greedy_insert_bank(atlas, bank, H_target, wbc, wsc, rng, 3.0, 0.8, true);
        }
        if (bank.empty()) return true;
        int ca = bank_area(bank);
        if (ca < best_area) { best_area = ca; best_pl = atlas.pl; best_bank = bank; stag = 0; }
        else {
            ++stag;
            for (int u : bank) pen[u] = min(20.0, pen[u] + (pr.sprites[u].is_big ? 0.8 : 0.4));
            if (it % 16 == 15) for (double& p : pen) p = max(1.0, p * 0.92);
            if (stag >= 25 || (ca > best_area * 3 + 2000 && stag >= 8)) {
                Solution tmp{H_target, best_pl}; atlas.load_solution(tmp, H_target); bank = best_bank; stag = 0;
            }
        }
    }
    return false;
}

void write_solution(const string& path, const Problem& pr, const Solution& sol) {
    string tmp = path + ".tmp." + to_string((long long)getpid());
    FILE* f = fopen(tmp.c_str(), "w");
    if (!f) { fprintf(stderr, "Failed to open output: %s\n", tmp.c_str()); exit(2); }
    fprintf(f, "{\"placements\":[");
    for (int i = 0; i < pr.N; ++i) {
        const auto& p = sol.pl[i]; const auto& sp = pr.sprites[i]; const auto& sr = sp.rots[p.ridx];
        if (i > 0) fputc(',', f);
        fprintf(f, "{\"id\":%d,\"x\":%d,\"y\":%d,\"rot\":%d}", sp.id, p.px - sr.ox, p.py - sr.oy, sr.rot);
    }
    fprintf(f, "]}\n"); fclose(f); rename(tmp.c_str(), path.c_str());
}

void worker_v7(int wid, const Problem& pr, SharedState& sh) {
    Rng rng(0xD1B54A32D192ED03ULL ^ uint64_t(wid + 1) * 0x9E3779B97F4A7C15ULL ^ uint64_t(pr.seed + 131) * 0xBF58476D1CE4E5B9ULL);
    double lb_gap = pr.total_gap_est / pr.W;
    Atlas atlas(pr, int(lb_gap) + pr.max_sprite_h + 128);
    vector<int> all_ids(pr.N); iota(all_ids.begin(), all_ids.end(), 0);

    // Phase 0: Fast diverse constructive starts
    {
        int tries = (pr.N <= 200) ? 5 : (pr.N <= 500 ? 3 : 2);
        for (int t = 0; t < tries && !sh.time_up(); ++t) {
            vector<int> bo = make_order(pr, pr.big_ids, (wid + t * 3) % 8, (t == 0 && wid < 4) ? 0 : rng.range(8, 35), &rng);
            atlas.clear();
            Weights wb{0.5 + 0.5 * (t == 0), 0.2, (wid % 2 ? 0.7 : 0.0), 0.0, 0.04 + 0.05 * ((wid + t) % 4), 0.12 + 0.06 * ((wid + t) % 4), 0.0, 0.001, 80, 0, 0};
            for (int u : bo) { wb.ref_H = atlas.cur_H; auto b = find_best_placement(atlas, u, wb, false, &rng, (t == 0 && wid < 4) ? 0.0 : 3.0); atlas.place(u, b.ridx, b.px, b.py); }
            int bH = atlas.cur_H;
            sh.try_update_big(bH, atlas.pl, wid);
            vector<int> so = make_order(pr, pr.small_ids, 0);
            Weights ws{1.0, 0.4, 0.0, 5.0, 0.18, 0.35, 0.0, 0.001, 22, 0, 0};
            for (int u : so) { ws.ref_H = atlas.cur_H; auto b = find_best_placement(atlas, u, ws, false); atlas.place(u, b.ridx, b.px, b.py); }
            Solution s = atlas.to_solution();
            exact_bottom_polish(atlas, s);
            sh.try_update(s, wid);
        }
    }

    int ov_modes[4] = {3, 0, 1, 2};
    int my_ov_mode = ov_modes[wid % 4];
    double base_slice = max(1.5, min(6.0, sh.deadline_sec * 0.12));

    while (!sh.time_up()) {
        int cur_best_H = sh.best_H.load(memory_order_relaxed);
        int cur_big_H = sh.best_big_H.load(memory_order_relaxed);
        if (cur_best_H <= (int)ceil(lb_gap)) break;
        int excess = cur_best_H - (int)floor(lb_gap);

        // === Role A (T0): V2 Exact Ruin & Recreate + Guided Ejection on FULL atlas ===
        if (wid == 0) {
            int step = (excess > 12) ? rng.range(1, max(2, min(10, excess / 6))) : 1;
            int Ht = max((int)ceil(lb_gap), cur_best_H - step);
            Solution base; { lock_guard<mutex> lk(sh.mtx); base = sh.best; }
            atlas.load_solution(base, Ht);
            vector<int> bank; for (int i = 0; i < pr.N; ++i) if (!atlas.pl[i].placed) bank.push_back(i);
            int max_it = (pr.N <= 150) ? 350 : (pr.N <= 400 ? 180 : 100);
            if (squeeze_atlas_rnr(atlas, bank, Ht, sh, rng, max_it, false)) {
                Solution s = atlas.to_solution(); exact_bottom_polish(atlas, s);
                sh.try_update(s, wid);
            }
            continue;
        }

        // === Role B (T4): Exact Ruin & Recreate on BIG ONLY + fast 2-pass sand fill ===
        if (wid == 4) {
            int step = (excess > 12) ? rng.range(1, max(3, min(12, excess / 4))) : 1;
            int Ht = max((int)ceil(lb_gap), cur_best_H - step);
            Solution base; { lock_guard<mutex> lk(sh.mtx); base = sh.best; }
            atlas.load_solution(base, Ht, true);
            vector<int> bank; for (int u : pr.big_ids) if (!atlas.pl[u].placed) bank.push_back(u);
            int max_it = (pr.big_ids.size() <= 40) ? 450 : (pr.big_ids.size() <= 100 ? 220 : 120);
            if (squeeze_atlas_rnr(atlas, bank, Ht, sh, rng, max_it, true)) {
                vector<Placement> bpl = atlas.pl;
                int bH = atlas.cur_H; sh.try_update_big(bH, bpl, wid);
                int rem_sm = 0;
                Solution s = fill_subset_complete(atlas, pr.big_ids, pr.small_ids, bpl, min(Ht, sh.best_H.load() - 1), rng, rem_sm, 0, 0);
                exact_bottom_polish(atlas, s);
                sh.try_update(s, wid);
            }
            continue;
        }

        // === Role C (T7): Direct Unified Sparrow shaving 1..5px straight off global best_H ===
        if (wid == 7) {
            int step = (excess > 12) ? rng.range(1, min(6, excess / 6)) : 1;
            int Ht = max((int)ceil(lb_gap), cur_best_H - step);
            Solution base; { lock_guard<mutex> lk(sh.mtx); base = sh.best; }
            SparrowEngine sp_all(pr, Ht, all_ids, my_ov_mode);
            sp_all.init_from_partial(base.pl, rng, false, rng.chance(0.3), base.H);
            auto stop_fn = [&]() { return sh.time_up() || Ht >= sh.best_H.load(memory_order_relaxed); };
            if (sp_all.run_timed(rng, min(sh.remaining(), base_slice * 0.9), stop_fn, atlas, 100)) {
                Solution cand; cand.pl = sp_all.export_placements();
                int H_act = 0; for (int i = 0; i < pr.N; ++i) H_act = max(H_act, cand.pl[i].py + pr.sprites[i].rots[cand.pl[i].ridx].h);
                cand.H = H_act; exact_bottom_polish(atlas, cand);
                sh.try_update(cand, wid);
            }
            continue;
        }

        // === Role D (T2, T6): Progressive CORE-MED (~92% area incl. chunky 35..46px pebbles!) Sparrow Cascade ===
        // === Role E (T1, T3, T5): Progressive BIG-ONLY Sparrow Cascade ===
        bool use_med = (wid == 2 || wid == 6) && !pr.dust_ids.empty();
        const vector<int>& core_ids = use_med ? pr.med_ids : pr.big_ids;
        const vector<int>& rest_ids = use_med ? pr.dust_ids : pr.small_ids;
        double core_gap = 0; for (int u : core_ids) core_gap += pr.sprites[u].gap_est;
        int min_core_H = max(pr.max_sprite_h, (int)ceil(core_gap / pr.W));

        int H_target;
        if (use_med) {
            int span = max(1, cur_best_H - min_core_H);
            int drop = (span > 10) ? rng.range(1, max(2, span / 3)) : 1;
            H_target = max(min_core_H, cur_best_H - drop);
        } else {
            int span = max(1, cur_big_H - min_core_H);
            int drop = (span > 10) ? rng.range(1, max(2, span / 3)) : 1;
            H_target = max(min_core_H, min(cur_best_H - 1, cur_big_H - drop));
            if (wid == 3 && rng.chance(0.5)) {
                int sp2 = max(1, cur_best_H - (int)ceil(lb_gap));
                H_target = max(min_core_H, (int)ceil(lb_gap) + rng.range(sp2 / 4, max(sp2 / 4, sp2 * 3 / 4)));
            }
        }

        SparrowEngine sp_core(pr, H_target, core_ids, my_ov_mode);
        if (wid == 3 || rng.chance(0.4)) {
            sp_core.init_greedy_dgrid(rng);
        } else {
            vector<Placement> bpl; int oH;
            { lock_guard<mutex> lk(sh.mtx); bpl = (!use_med && sh.has_best_big) ? sh.best_big_pl : sh.best.pl; oH = (!use_med && sh.has_best_big) ? sh.best_big_H.load() : sh.best.H; }
            sp_core.init_from_partial(bpl, rng, false, rng.chance(0.35), oH);
        }

        int fails = 0;
        while (!sh.time_up() && fails < 2) {
            auto stop_fn = [&]() { return sh.time_up(); };
            double sl = min(sh.remaining(), base_slice * (fails == 0 ? 1.0 : 0.7));
            if (sl < 0.15) break;
            if (!sp_core.run_timed(rng, sl, stop_fn, atlas, 120)) { ++fails; break; }

            vector<Placement> cpl = sp_core.export_placements();
            int act_cH = 0; for (int u : core_ids) act_cH = max(act_cH, cpl[u].py + pr.sprites[u].rots[cpl[u].ridx].h);
            if (!use_med) sh.try_update_big(act_cH, cpl, wid);

            int cap_H = max(act_cH, min(H_target, sh.best_H.load(memory_order_relaxed) - 1));
            int best_rem = 1e9; Solution best_full; bool exact_hit = false;
            for (int cm = -1; cm < 4 && !sh.time_up(); ++cm) {
                if (cm >= 0) sp_core.compact_zero_overlap(cm, rng, 3);
                vector<Placement> cbpl = sp_core.export_placements();
                if (!use_med) {
                    int cbH = 0; for (int u : pr.big_ids) cbH = max(cbH, cbpl[u].py + pr.sprites[u].rots[cbpl[u].ridx].h);
                    sh.try_update_big(cbH, cbpl, wid);
                }
                int rem_sm = 0, ord_m = (cm <= 0 ? 0 : (cm == 1 ? 2 : 5));
                Solution cand = fill_subset_complete(atlas, core_ids, rest_ids, cbpl, cap_H, rng, rem_sm, ord_m, cm >= 2 ? 12 : 0);
                if (cand.H <= sh.best_H.load(memory_order_relaxed) + 2) exact_bottom_polish(atlas, cand);
                sh.try_update(cand, wid);
                if (cand.H <= cap_H) { exact_hit = true; break; }
                if (rem_sm < best_rem) { best_rem = rem_sm; best_full = cand; }
            }
            // If overflow is close, run a fast unified Sparrow right at best_H - 1!
            int tgt_full = sh.best_H.load(memory_order_relaxed) - 1;
            if (!exact_hit && best_full.H <= tgt_full + 18 && !sh.time_up() && sh.remaining() > 0.3) {
                SparrowEngine sp_all(pr, max((int)ceil(lb_gap), min(tgt_full, best_full.H - 1)), all_ids, my_ov_mode);
                sp_all.init_from_partial(best_full.pl, rng, false, false, 0);
                auto stop_all = [&]() { return sh.time_up() || sp_all.H_target >= sh.best_H.load(memory_order_relaxed); };
                if (sp_all.run_timed(rng, min(sh.remaining(), base_slice * 0.5), stop_all, atlas, 100)) {
                    Solution cand; cand.pl = sp_all.export_placements();
                    int H_act = 0; for (int i = 0; i < pr.N; ++i) H_act = max(H_act, cand.pl[i].py + pr.sprites[i].rots[cand.pl[i].ridx].h);
                    cand.H = H_act; exact_bottom_polish(atlas, cand);
                    sh.try_update(cand, wid);
                }
            }
            int drop = rng.range(3, max(4, min(14, max(4, (act_cH - min_core_H) / 4))));
            int next_H = max(min_core_H, act_cH - drop);
            if (next_H >= H_target) break;
            H_target = next_H;
            sp_core.shrink_to(H_target);
        }
    }
}

// Rotate entire valid solution by 180 deg (pure rotation, NO flipping!)
static Solution rotate_solution_180(const Problem& pr, const Solution& sol) {
    Solution out; out.H = sol.H; out.pl.resize(pr.N);
    for (int i = 0; i < pr.N; ++i) {
        const auto& sp = pr.sprites[i];
        const auto& p = sol.pl[i];
        const auto& sr = sp.rots[p.ridx];
        int nr_orig = (sr.rot + 2) & 3;
        int nridx = sp.rot_map[nr_orig];
        const auto& nsr = sp.rots[nridx];
        // Under 180 deg rotation of [0,W) x [0,H): pixel (x, y) -> (W - 1 - x, H - 1 - y)
        // Trimmed bbox [px, px+w) x [py, py+h) maps to [W - (px+w), W - px) x [H - (py+h), H - py)
        int nx = pr.W - (p.px + nsr.w);
        int ny = sol.H - (p.py + nsr.h);
        out.pl[i] = {nx, ny, nridx, true};
    }
    return out;
}

// Dowsland-style JOSTLE: alternate gravity UP <-> DOWN via 180-deg rigid atlas rotation!
// Mode: big_only=true jostles big sprites and fills small after each step; false jostles all sprites!
static Solution run_jostle(Atlas& atlas, const Solution& start, Rng& rng, int steps, bool big_only,
                           const function<void(const Solution&)>& on_cand) {
    const Problem& pr = atlas.pr;
    Solution cur = start;
    Solution best = start;
    for (int st = 0; st < steps; ++st) {
        Solution flipped = rotate_solution_180(pr, cur);
        int H = flipped.H;
        // Sort sprites to drop from y=0 upward in order of their old y (closest to new floor go first!)
        // Wait: with slight noise and sometimes biasing toward big/awkward sprites near the floor!
        vector<int> ord;
        if (big_only) ord = pr.big_ids;
        else { ord.resize(pr.N); iota(ord.begin(), ord.end(), 0); }
        int mode = rng.range(0, 3);
        vector<pair<double, int>> key; key.reserve(ord.size());
        for (int u : ord) {
            const auto& p = flipped.pl[u];
            const auto& sr = pr.sprites[u].rots[p.ridx];
            double k;
            if (mode == 0) k = p.py + rng.uniform() * 12.0;                  // top-first (old bottom-first!)
            else if (mode == 1) k = p.py + sr.cy + rng.uniform() * 15.0;     // centroid-first
            else if (mode == 2) k = (p.py + sr.h) + rng.uniform() * 15.0;    // lowest bottom-edge first
            else k = p.py - (pr.sprites[u].is_big ? 25.0 : 0.0) + rng.uniform() * 18.0; // bias big slightly earlier
            key.push_back({k, u});
        }
        sort(key.begin(), key.end());

        atlas.clear();
        atlas.ensure_rows(H + pr.max_sprite_h + 32);
        double wc = rng.chance(0.5) ? (0.04 + rng.uniform() * 0.14) : 0.0;
        Weights wb{rng.uniform() * 0.6 + 0.4, rng.uniform() * 0.4, rng.chance(0.4) ? 0.5 : 0.0, 2.0, wc, wc * 2.0, 0.0, 0.001, 50, H, 0};
        Weights ws{1.0, 0.25, 0.0, 4.0, 0.10, 0.22, 0.0, 0.001, 20, H, 0};
        for (auto& [k, u] : key) {
            bool is_b = pr.sprites[u].is_big;
            Weights& w = is_b ? wb : ws;
            w.ref_H = atlas.cur_H;
            CandBest b = find_best_placement(atlas, u, w, false, &rng, is_b ? 1.5 : 0.3);
            atlas.place(u, b.ridx, b.px, b.py);
        }
        if (big_only) {
            vector<Placement> bpl = atlas.pl;
            int bH = atlas.cur_H;
            int rem_sm = 0;
            Solution full = fill_subset_complete(atlas, pr.big_ids, pr.small_ids, bpl, min(bH, best.H - 1), rng, rem_sm, 0, 0);
            exact_bottom_polish(atlas, full);
            if (on_cand) on_cand(full);
            if (full.H < best.H) best = full;
            cur = full;
        } else {
            Solution full = atlas.to_solution();
            exact_bottom_polish(atlas, full);
            if (on_cand) on_cand(full);
            if (full.H < best.H) best = full;
            cur = full;
        }
    }
    return best;
}

int main(int argc, char** argv) {
    if (argc < 4) { fprintf(stderr, "Usage: %s in out tl [--mode v7|jostle] [--threads N] [--trace path]\n", argv[0]); return 1; }
    string in_path = argv[1], out_path = argv[2];
    double time_limit = atof(argv[3]);
    string mode = "v7", trace_path; int threads = 8;
    for (int i = 4; i < argc; ++i) {
        string a = argv[i];
        if (a == "--mode" && i + 1 < argc) mode = argv[++i];
        else if (a == "--trace" && i + 1 < argc) trace_path = argv[++i];
        else if (a == "--threads" && i + 1 < argc) threads = max(1, min(8, atoi(argv[++i])));
    }
    auto t0 = chrono::steady_clock::now();
    Instance inst = load_instance(in_path);
    Problem pr = build_problem(inst);
    double lb_gap = pr.total_gap_est / pr.W;
    double load_ms = chrono::duration<double, milli>(chrono::steady_clock::now() - t0).count();
    fprintf(stderr, "Loaded W=%d N=%d big=%zu med=%zu dust=%zu cs=%d lb_gap=%.1f in %.1fms (threads=%d, tl=%.1fs)\n",
            pr.W, pr.N, pr.big_ids.size(), pr.med_ids.size(), pr.dust_ids.size(), pr.cell_shift, lb_gap, load_ms, threads, time_limit);

    if (mode == "jostle") {
        Rng rng(42);
        Atlas atlas(pr, int(lb_gap) + pr.max_sprite_h + 128);
        Solution s0 = solve_bl_baseline(pr);
        fprintf(stderr, "BL start: H=%d dens=%.4f\n", s0.H, s0.density(pr));
        Solution best = s0;
        for (int pass = 0; pass < 3; ++pass) {
            Solution j1 = run_jostle(atlas, best, rng, 20, false, [&](const Solution& c) {
                if (c.H < best.H) { best = c; fprintf(stderr, "  JOSTLE(full) H=%d dens=%.4f\n", c.H, c.density(pr)); }
            });
            Solution j2 = run_jostle(atlas, best, rng, 20, true, [&](const Solution& c) {
                if (c.H < best.H) { best = c; fprintf(stderr, "  JOSTLE(big)  H=%d dens=%.4f\n", c.H, c.density(pr)); }
            });
            (void)j1; (void)j2;
        }
        string err; bool ok = verify_solution(pr, best, &err);
        fprintf(stderr, "FINAL jostle H=%d dens=%.4f valid=%d err=%s time=%.2fs\n",
                best.H, best.density(pr), ok ? 1 : 0, err.c_str(), chrono::duration<double>(chrono::steady_clock::now() - t0).count());
        write_solution(out_path, pr, best);
        return 0;
    }

    SharedState sh;
    sh.pr = &pr; sh.start_time = t0;
    sh.deadline_sec = (time_limit >= 3.0) ? (time_limit - 0.8) : (time_limit * 0.85);
    sh.out_path = out_path;
    if (!trace_path.empty()) sh.trace_f = fopen(trace_path.c_str(), "w");

    { Solution s0 = solve_bl_baseline(pr); sh.try_update(s0, -1); }

    vector<thread> pool;
    for (int i = 0; i < threads; ++i) pool.emplace_back(worker_v7, i, cref(pr), ref(sh));
    for (auto& th : pool) th.join();

    if (sh.trace_f) fclose(sh.trace_f);
    double elapsed = chrono::duration<double>(chrono::steady_clock::now() - t0).count();
    fprintf(stderr, "FINAL mode=v7 H=%d density=%.4f time=%.2fs\n", sh.best.H, sh.best.density(pr), elapsed);
    return 0;
}
