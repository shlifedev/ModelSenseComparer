# --- 한 번에 훑기
print(-7 // 2, -7 % 3, 7 // -2, 0.1 + 0.2, 1e16, 2 ** 100)
a = [[0] * 2] * 2
a[0][0] = 9
print(a)
def add(x, box=[]):
    box.append(x)
    return box
print(add(1), add(2))
fs = [lambda: i for i in range(3)]
print([f() for f in fs])
def gen():
    try:
        yield 1
        yield 2
    finally:
        print("닫힘")
for v in gen():
    print(v)
    break
print(f"{3.14159:.2f}|{42:>6}|{'가':^5}|{1234567:,}")
x, *rest, y = "파이썬3"
print(x, rest, y, {1, 2} | {3}, (1,), None is None)
try:
    {}["없음"]
except KeyError as e:
    print(type(e).__name__, e)
# --- 나눗셈과 반올림
print(-7 // 2, -7 % 3, 7 // -2, 7 % -3, -7.5 // 2, -7.5 % 2, divmod(-17, 5), divmod(17, -5))
print(round(0.5), round(1.5), round(2.5), round(2.675, 2), round(-0.5), round(1234, -2))
# --- 부동소수점 출력
print(0.1 + 0.2, 1e16, 1e15, 1.0, 1e-5, 0.0001, 123456789.123456789, 1e22, 1e100, -0.0, 1/3, 2.5e-10, 100000000000000000.0)
print(float('inf'), -float('inf'), float('nan'), 3.0 == 3, 10 / 2, 7 / 7)
# --- 큰 정수
print(2 ** 200, 10 ** 30 // 7, -(10 ** 25) % 13, 3 ** 50 % 1000007, 2 ** -2, 1 << 70, (1 << 70) >> 68)
print(int("123456789012345678901234567890") + 1, 5 ^ 3, 6 & 3, 6 | 1, ~5)
# --- 얕은 복사와 별칭
a = [[1, 2], [3]]
b = a[:]
c = list(a)
b[0].append(9)
b.append(4)
print(a, b, c, a[0] is b[0], a is b)
m = [[0] * 3] * 2
m[0][1] = 5
print(m)
# --- 기본 인자
def f(x, acc=[], *, k=None):
    acc.append(x)
    k = k or {}
    k[x] = len(acc)
    return acc, k
print(f(1), f(2), f(3, []), f(4, k={"z": 0}))
# --- 늦은 바인딩과 nonlocal
def counter():
    n = 0
    def inc(by=1):
        nonlocal n
        n += by
        return n
    return inc
c1, c2 = counter(), counter()
print(c1(), c1(5), c2(), [g() for g in [lambda: i for i in range(3)]], [g() for g in [lambda i=i: i for i in range(3)]])
# --- 클래스와 상속
class Animal:
    count = 0
    def __init__(self, name):
        self.name = name
        Animal.count += 1
    def speak(self):
        return "..."
    def __repr__(self):
        return f"{type(self).__name__}({self.name!r})"
class Dog(Animal):
    def __init__(self, name, tricks=None):
        super().__init__(name)
        self.tricks = tricks or []
    def speak(self):
        return super().speak() + "멍"
class Puppy(Dog):
    pass
p = Puppy("바둑이")
print(p, p.speak(), Animal.count, isinstance(p, Animal), issubclass(Puppy, Dog), [Dog("a"), Animal("b")], Dog.count)
# --- 연산자 오버로딩
class V:
    def __init__(self, x, y): self.x, self.y = x, y
    def __add__(self, o): return V(self.x + o.x, self.y + o.y)
    def __mul__(self, k): return V(self.x * k, self.y * k)
    def __eq__(self, o): return isinstance(o, V) and (self.x, self.y) == (o.x, o.y)
    def __str__(self): return f"<{self.x}, {self.y}>"
    def __len__(self): return 2
    def __getitem__(self, i): return (self.x, self.y)[i]
    def __bool__(self): return self.x != 0
v = V(1, 2) + V(3, 4) * 2
print(v, str(v), v == V(7, 10), v != V(7, 10), len(v), v[1], bool(V(0, 1)), list(v[i] for i in range(2)))
# --- 예외 흐름
def risky(n):
    try:
        if n == 0: raise ValueError("영이에요")
        if n == 1: return "반환"
        if n == 2: {}["k"]
        return 10 / (n - 3)
    except (KeyError, ZeroDivisionError) as e:
        return type(e).__name__ + ":" + str(e)
    else:
        return "else"
    finally:
        print("finally", n)
for n in range(1, 5): print(risky(n))
try:
    risky(0)
except ValueError as e:
    print("잡음", e, e.args)
class MyError(Exception):
    pass
try:
    try:
        raise MyError("안쪽", 3)
    except MyError as e:
        raise RuntimeError("바깥") from e
except RuntimeError as e:
    print(e, repr(e))
# --- for else, while else
for i in range(5):
    if i == 9: break
else:
    print("끝까지", i)
n = 3
while n:
    n -= 1
    if n == 1: continue
    print("n", n)
else:
    print("while else")
# --- 컴프리헨션 범위
x = "바깥"
print([x for x in range(3)], x, {k: v for k, v in zip("abc", range(3))}, {i % 3 for i in range(10)}, [(a, b) for a in range(3) for b in range(a) if (a + b) % 2])
# --- 제너레이터
def fib():
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b
def take(n, it):
    for i, v in enumerate(it):
        if i >= n: return
        yield v
print(list(take(12, fib())), sum(x * x for x in range(5)))
def sub():
    got = yield 1
    print("받음", got)
    yield from [2, 3]
    return "끝"
g = sub()
print(next(g), g.send("값"), next(g), next(g, "없음"))
# --- f-string
w, pi, name = 10, 3.14159265, "파이"
print(f"{pi:.3f}|{pi:{w}.2f}|{name:>{w}}|{name:*<6}|{1e6:,.1f}|{255:#x}|{255:08b}|{0.256:.1%}|{-5:+d}|{name!r}|{{}}|{pi=:.2f}")
print("%s-%05d-%.2f" % ("a", 42, 1.5), "{:>5}|{:<5}|{:^5}".format(1, 2, 3), "{0}{1}{0}".format("a", "b"))
# --- 문자열 메서드
s = "  Hello, 세계 World  "
print(repr(s.strip()), s.split(), s.lower().count("l"), s.find("세"), s.replace("l", "L", 2), "a-b-c".split("-", 1), "-".join(["x", "y"]), "abc".center(9, "*"), "Ab1".isalnum(), "12".isdigit(), "ab c".title(), "x".zfill(3))
print("abcdef"[::-1], "abcdef"[-3:], "abcdef"[1:5:2], "abc" * 2, "b" in "abc", ord("가"), chr(44032), "a\tb\\n", 'it\'s', "it's", 'say "hi"')
# --- 리스트 메서드
xs = [3, 1, 2]
xs.sort(reverse=True); print(xs)
xs.insert(1, 10); xs.extend([5, 5]); print(xs, xs.index(5), xs.count(5), xs.pop(), xs.pop(0), xs)
xs[1:3] = [7, 8, 9]; del xs[0]; xs.remove(9); xs.reverse(); print(xs, sorted(["b", "A", "c"], key=str.lower), sorted([(2, "a"), (1, "b"), (2, "A")]), min(xs), max([1, 5, 3], key=lambda v: -v))
# --- 딕셔너리
d = {"a": 1, "b": 2}
d["c"] = 3; d.update(a=9); d.setdefault("z", []).append(1)
print(d, d.get("q"), d.get("q", 0), list(d.items()), d.pop("b"), "a" in d, len(d), dict(zip([1, 2], "xy")), {**d, "n": 1})
for k in sorted(d, key=lambda k: str(d[k])): print(k, end=" ")
print()
# --- 집합
A, B = {1, 2, 3}, {3, 4}
print(A | B, A & B, A - B, A ^ B, A <= {1, 2, 3, 4}, len(set("hello")), sorted(set("hello")), frozenset([1]) == {1}, set())
# --- 언패킹
(a, b), *c = (1, 2), 3, 4
first, *_, last = range(5)
a, b = b, a
print(a, b, c, first, last, *[7, 8], sep="/")
def g2(*args, **kw): return args, kw
print(g2(1, *[2, 3], x=4, **{"y": 5}))
# --- 불리언과 비교 연쇄
print(1 < 2 < 3, 1 < 3 < 2, True + True, not [], None or "기본", 0 and 1, [] == False, 1 == 1.0 == True, "a" < "b", [1, 2] < [1, 3], (1,) + (2,))
# --- 내장 함수
print(list(map(int, "123")), list(filter(None, [0, 1, "", "a"])), any([0, 1]), all([]), sum([1.5, 2]), abs(-3), pow(2, 10, 1000), list(reversed([1, 2])), bin(10), hex(255), int("ff", 16), int(-3.9), str(None), bool("False"), type(1), type("a") == str)
# --- 전역과 지역
g_val = 1
def h():
    global g_val
    g_val += 1
    local = g_val * 10
    return local
print(h(), g_val)
def bad():
    print(g_val)
    g_val = 3
try:
    bad()
except UnboundLocalError as e:
    print("UnboundLocalError")
# --- 재귀와 하노이
def hanoi(n, a, b, c): return 0 if n == 0 else hanoi(n - 1, a, c, b) + 1 + hanoi(n - 1, c, b, a)
print(hanoi(10, "A", "B", "C"))
# --- property, staticmethod, classmethod
class T:
    def __init__(self, c): self._c = c
    @property
    def f(self): return self._c * 9 / 5 + 32
    @staticmethod
    def zero(): return T(0)
    @classmethod
    def make(cls, c): return cls(c)
print(T(100).f, T.zero().f, T.make(37).f)
# --- 데코레이터와 with
def log(fn):
    def w(*a):
        r = fn(*a); print("호출", fn.__name__, a, r); return r
    return w
@log
def mul(a, b): return a * b
mul(3, 4)
class Ctx:
    def __enter__(self): print("들어감"); return self
    def __exit__(self, t, v, tb): print("나감", t is None); return True
with Ctx() as c:
    raise ValueError("삼켜짐")
print("계속")
# --- 리스트 += 와 = +
def addto(l): l += [1]
def addnew(l): l = l + [1]
q = []; addto(q); addnew(q); print(q)
t = ([],)
try:
    t[0] += [1]
except TypeError as e:
    print(t, type(e).__name__)
# --- 문자열과 숫자 섞기 에러
for bad in (lambda: "a" + 1, lambda: [1][5], lambda: {}["x"], lambda: None.x, lambda: int("a"), lambda: 1 / 0, lambda: len(5), lambda: undefined):
    try: bad()
    except Exception as e: print(type(e).__name__, e)
