#!/usr/bin/env python3
# 사용법: python3 verify.py instance.json solution.json
import json, sys

def rotate(rows, k):  # 시계 방향 90도씩 k번
    for _ in range(k): rows = ["".join(c) for c in zip(*rows[::-1])]
    return rows

inst, sol = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
W, sprites = inst["width"], {s["id"]: s["rows"] for s in inst["sprites"]}
grid, height, area = {}, 0, 0
ids = [p["id"] for p in sol["placements"]]
assert sorted(ids) == sorted(sprites), "모든 스프라이트를 정확히 한 번씩 놓아야 해요"
for p in sol["placements"]:
    assert p["rot"] in (0, 1, 2, 3), p
    for dy, row in enumerate(rotate(sprites[p["id"]], p["rot"])):
        for dx, c in enumerate(row):
            if c != "#": continue
            x, y = p["x"] + dx, p["y"] + dy
            assert 0 <= x < W and y >= 0, f"범위 밖: {p}"
            assert (x, y) not in grid, f"겹침: {p['id']}, {grid[(x, y)]}"
            grid[(x, y)] = p["id"]; area += 1; height = max(height, y + 1)
for (x, y), i in grid.items():  # 서로 다른 스프라이트는 8방향으로 1픽셀 이상 떨어져요
    for nx, ny in ((x + 1, y), (x - 1, y + 1), (x, y + 1), (x + 1, y + 1)):
        assert grid.get((nx, ny), i) == i, f"간격 부족: {i}, {grid[(nx, ny)]}"
print(f"OK height={height} density={area / (W * height):.4f}")
