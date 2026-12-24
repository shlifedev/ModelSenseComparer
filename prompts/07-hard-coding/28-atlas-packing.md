# 아틀라스에 욱여넣기

점수로 겨루는 문제예요. 스프라이트를 픽셀 모양 그대로 텍스처 아틀라스에 채워 넣고, 아틀라스 높이를 최대한 줄이는 프로그램을 만들어 주세요. 스프라이트에는 구멍과 움푹 파인 곳이 많아서 작은 스프라이트가 그 안으로 들어가요.

## 규칙

- 아틀라스 폭은 문제마다 고정이에요. 높이를 줄이는 게 목표예요.
- 스프라이트는 90도 단위로 돌려도 돼요. 뒤집기는 안 돼요.
- 서로 다른 스프라이트의 픽셀은 8방향으로 1픽셀 이상 떨어져야 해요.
- 문제 하나당 실제 시간 60초, 스레드 8개까지 써요. 문제를 바꿔도 돌아가야 해요. 아래 다섯 문제에만 맞춘 값을 박아 넣지 마세요.
- 구현 언어는 자유예요. 패킹이나 최적화 라이브러리는 쓰지 마세요.

점수는 `밀도 = 스프라이트 픽셀 수의 합 / (폭 × 높이)`이고, 아래 다섯 문제의 평균이 최종 점수예요.

```
python3 gen.py 1 80 256   > 1.json
python3 gen.py 2 150 512  > 2.json
python3 gen.py 3 300 512  > 3.json
python3 gen.py 4 500 1024 > 4.json
python3 gen.py 5 900 1024 > 5.json
```

참고로 바운딩 박스를 선반처럼 쌓으면 평균 0.31, 큰 것부터 한 번씩 가장 낮은 자리에 픽셀 단위로 놓으면 평균 0.71이 나와요. 0.71은 출발점이에요. 심사 때는 공개하지 않은 문제로도 돌려 볼 거예요.

## 문제 생성기 `gen.py`

그대로 저장해서 쓰고 고치지 마세요.

```python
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
```

## 채점기 `verify.py`

그대로 저장해서 쓰고 고치지 마세요. 정답 파일은 `{"placements": [{"id": 0, "x": 0, "y": 0, "rot": 0}, ...]}` 형식이고, x와 y는 돌린 뒤 바운딩 박스의 왼쪽 위예요.

```python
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
```

## 결과물

- `./solve.sh 문제.json 정답.json 60`으로 실행돼요. 마지막 인자는 제한 시간(초)이에요. 시간 안에 반드시 끝나고 정답 파일을 남겨야 해요. 빌드가 필요하면 `./build.sh`로 해요.
- `solutions/`에 다섯 문제의 정답 파일을 넣어 주세요.
- `index.html`은 다섯 문제의 배치 결과와, 시간이 흐르며 높이가 줄어드는 과정을 보여줘요. 서버 없이 더블클릭으로 열려요.
- `NOTES.md`에는 문제별 높이와 밀도 표, 알고리즘, 시도했다가 버린 방법과 그때의 수치, 더 좋아질 여지를 적어 주세요. 확인하지 않은 걸 확인했다고 쓰지 마세요.
