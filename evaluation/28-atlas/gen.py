#!/usr/bin/env python3
# 사용법: python3 gen.py <seed> <count> <width> > instance.json
import json, sys

M64 = (1 << 64) - 1

class Rng:  # splitmix64
    def __init__(self, seed): self.x = seed & M64
    def next(self):
        self.x = (self.x + 0x9E3779B97F4A7C15) & M64
        z = self.x
        z = ((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9) & M64
        z = ((z ^ (z >> 27)) * 0x94D049BB133111EB) & M64
        return z ^ (z >> 31)
    def range(self, lo, hi): return lo + self.next() % (hi - lo + 1)

def ellipse(cx, cy, rx, ry):
    return {(x, y) for y in range(cy - ry, cy + ry + 1) for x in range(cx - rx, cx + rx + 1)
            if ((x - cx) * ry) ** 2 + ((y - cy) * rx) ** 2 <= (rx * ry) ** 2}

def rect(x0, y0, w, h):
    return {(x, y) for y in range(y0, y0 + h) for x in range(x0, x0 + w)}

def make(r):
    big = r.range(0, 99) < 22
    s = r.range(60, 190) if big else r.range(10, 46)
    kind = r.range(0, 5)
    if kind == 0:    # 덩어리
        cells, cx, cy = set(), s // 2, s // 2
        for _ in range(r.range(3, 6)):
            rx, ry = r.range(s // 8 + 1, s // 3 + 1), r.range(s // 8 + 1, s // 3 + 1)
            cells |= ellipse(cx, cy, rx, ry)
            cx, cy = cx + r.range(-rx, rx), cy + r.range(-ry, ry)
    elif kind == 1:  # 고리 (안쪽 구멍에도 다른 스프라이트가 들어가요)
        rx, ry = s // 2 + 1, r.range(s // 3 + 1, s // 2 + 1)
        t = max(2, s // r.range(6, 12))
        cells = ellipse(0, 0, rx, ry) - ellipse(0, 0, max(1, rx - t), max(1, ry - t))
    elif kind == 2:  # ㄷ자
        h, t = r.range(s // 2 + 2, s + 2), max(2, s // r.range(4, 8))
        cells = rect(0, 0, s, h) - rect(t, t, s, max(1, h - 2 * t))
    elif kind == 3:  # 십자
        t, u = max(2, s // r.range(4, 9)), max(2, s // r.range(4, 9))
        cells = rect(0, r.range(0, s - t), s, t) | rect(r.range(0, s - u), 0, u, s)
    elif kind == 4:  # 직각삼각형
        h = r.range(s // 2 + 2, s + 2)
        cells = {(x, y) for y in range(h) for x in range(s * (y + 1) // h)}
    else:            # 대각선 검
        t, k, cells = max(2, s // r.range(7, 14)), r.range(2, 5), set()
        for i in range(s): cells |= rect(i, i * k // 4, t, t)
        cells |= rect(s // 4 - t, s // 4 * k // 4 + t, 3 * t, t)
    x0, y0 = min(x for x, _ in cells), min(y for _, y in cells)
    w, h = max(x for x, _ in cells) - x0 + 1, max(y for _, y in cells) - y0 + 1
    return ["".join("#" if (x + x0, y + y0) in cells else "." for x in range(w)) for y in range(h)]

if __name__ == "__main__":
    seed, count, width = map(int, sys.argv[1:4])
    r = Rng(seed)
    json.dump({"seed": seed, "width": width, "sprites": [{"id": i, "rows": make(r)} for i in range(count)]}, sys.stdout)
