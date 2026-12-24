# 125 Python verification test cases.
# Expected outputs are NEVER hand-written; run generate_expected.py with real python3.

CASES = [
    # --- 1. Arithmetic, negative // and %, precedence ---
    ("neg_floordiv_mod_basic", """
print(-7 // 2, -7 % 2)
print(7 // -2, 7 % -2)
print(-7 // -2, -7 % -2)
print(7 // 2, 7 % 2)
print(divmod(-7, 2))
print(divmod(7, -2))
print(divmod(-17, 5))
print(-6 // 3, -6 % 3)
"""),
    ("neg_floordiv_float", """
print(-7.0 // 2, -7.0 % 2)
print(7.0 // -2, 7.0 % -2)
print(-7.5 // 2.0, -7.5 % 2.0)
print(divmod(-7.5, 2.5))
"""),
    ("pow_unary_precedence", """
print(-2 ** 2)
print((-2) ** 2)
print(2 ** 3 ** 2)
print(2 ** -3)
print(-3 ** 2 + 1)
"""),
    ("bigint_precision", """
print(2 ** 100)
print(10 ** 60 + 1 - 10 ** 60)
print(-(10 ** 40) // 3)
print(-(10 ** 40) % 3)
"""),
    ("bigint_pow_mod", """
print(pow(2, 100, 1000000007))
print(pow(1234567890123456789, 123456789, 998244353))
print(pow(3, -1, 11))
"""),
    ("bigint_factorial", """
def fact(n):
    res = 1
    for i in range(2, n + 1):
        res *= i
    return res
print(fact(35))
print(len(str(fact(60))))
"""),
    ("bitwise_ops", """
print(5 & 3, 5 | 3, 5 ^ 3, ~5, ~-1)
print(1 << 40)
print((1 << 40) >> 35)
print(-1 >> 5)
"""),
    ("num_literals_bases", """
print(0xff, 0o77, 0b10101, 1_000_000)
print(bin(42), oct(42), hex(255), bin(-5), hex(-16))
print(int("ff", 16), int("1010", 2), int("0o77", 0), int("-42"))
"""),
    ("true_division_and_zero", """
print(4 / 2, 5 / 2, 1 / 4)
print(-0.0 == 0.0, str(-0.0))
try:
    x = 1 / 0
except ZeroDivisionError as e:
    print("caught zero")
"""),

    # --- 2. Floats & banker's rounding ---
    ("float_precision_repr", """
print(0.1 + 0.2)
print(0.1 + 0.2 == 0.3)
print(1.0, 2.0, float(5))
print(1e15)
print(1e16)
print(1e-4)
print(1e-5)
print(1.23e-5)
print(-1.5e20)
"""),
    ("float_special_values", """
inf = float("inf")
ninf = float("-inf")
nan = float("nan")
print(inf, ninf, nan)
print(inf > 1e308, ninf < -1e308)
print(nan == nan, nan != nan)
print(inf + inf, ninf < 0)
"""),
    ("round_bankers_even", """
print(round(0.5), round(1.5), round(2.5), round(3.5), round(4.5))
print(round(-0.5), round(-1.5), round(-2.5), round(-3.5))
print(round(2.675, 2))
print(round(1.2345, 3))
print(round(1234, -2), round(1250, -2), round(1350, -2))
print(round(3.14159, 0))
"""),
    ("bigint_float_compare", """
big = 10 ** 30
print(big == float(big))
print(10 ** 22 == 1e22)
print(10 ** 22 + 1 > 1e22)
print(True == 1 == 1.0, False == 0 == 0.0)
"""),
    ("bool_is_int", """
print(True + True, True * 5, False - 1)
print(isinstance(True, int), isinstance(True, bool), isinstance(1, bool))
print(type(True) is bool, type(1) is int)
d = {1: "int", True: "bool", 1.0: "float"}
print(len(d), d[1], list(d.keys())[0], type(list(d.keys())[0]) is int)
"""),

    # --- 3. Strings & f-strings ---
    ("str_slicing_negative", """
s = "abcdefg"
print(s[0], s[-1], s[1:4], s[:3], s[4:])
print(s[::2], s[::-1], s[5:1:-1], s[100:200], s[-100:3])
"""),
    ("str_unicode_hangul", """
s = "파이썬 교실"
print(len(s), s[0], s[-1], s[::-1])
print(ord("가"), chr(ord("가") + 1))
print("안녕" * 3, "a" * -2, "a" * 0)
"""),
    ("str_escapes_and_raw", """
s1 = "a\\nb\\tc"
print(len(s1), repr(s1))
r1 = r"a\\nb\\tc"
print(len(r1), repr(r1))
t = '''line1
line2'''
print(t.splitlines())
"""),
    ("str_methods_split_join", """
print("  a   b\\tc\\n".split())
print("a,b,c,d".split(",", 2))
print("a,b,c,d".rsplit(",", 2))
print("-".join(["x", "y", "z"]))
print("  hello  ".strip(), "xxabxx".strip("x"), "xxabxx".lstrip("x"), "xxabxx".rstrip("x"))
"""),
    ("str_methods_search_case", """
s = "Hello Python World"
print(s.lower(), s.upper(), s.title(), s.swapcase())
print(s.find("Python"), s.find("Java"), s.rfind("o"), s.count("l"))
print(s.startswith("Hello"), s.startswith(("Hi", "He")), s.endswith("World"))
print(s.replace("o", "0"), s.replace("o", "0", 1))
print("abc".removeprefix("a"), "test.py".removesuffix(".py"))
print("a:b:c".partition(":"), "a:b:c".rpartition(":"))
"""),
    ("str_methods_pad_check", """
print("42".zfill(5), "-42".zfill(5))
print("hi".ljust(6, "."), "hi".rjust(6, "."), "hi".center(6, "-"))
print("123".isdigit(), "abc".isalpha(), "a1".isalnum(), "  ".isspace())
print("ABC".isupper(), "abc".islower(), "AbC".isupper())
"""),
    ("str_format_method", """
print("{} + {} = {}".format(1, 2, 3))
print("{1} before {0}".format("B", "A"))
print("{name}: {score:.2f}".format(name="Kim", score=95.5))
print("{0:>6}|{0:<6}|{0:^6}".format("py"))
print("num=%05d pct=%.1f%% s=%s" % (7, 12.34, "ok"))
"""),
    ("fstring_basic_and_expr", """
name = "초보자"
a, b = 3, 7
print(f"안녕, {name}!")
print(f"{a} + {b} = {a + b}")
print(f"중괄호 {{escaped}} {a * b}")
print(f"{[i*i for i in range(4)]}")
"""),
    ("fstring_formats", """
x = 1234567.89123
print(f"{x:,.2f}")
print(f"{3.14159:.3f}")
print(f"{42:05d}")
print(f"{42:b} {42:o} {42:x} {42:X}")
print(f"{0.256:.1%}")
print(f"{12345.0:.2e}")
print(f"{'hi':<6}|{'hi':>6}|{'hi':^6}")
print(f"{'py':*^8}")
"""),
    ("fstring_debug_and_conv", """
s = "hello"
n = 10
print(f"{s!r}")
print(f"{s=}")
print(f"{n + 5=}")
print(f"{s=!s}")
"""),
    ("fstring_nested_spec", """
w = 8
p = 2
v = 3.14159
print(f"{v:{w}.{p}f}")
print(f"{'ok' if True else 'no'}")
"""),
    ("implicit_str_concat", """
x = 5
s = ("hello " "world " f"{x}")
print(s)
"""),

    # --- 4. Lists, shallow copy, aliasing, += ---
    ("shallow_copy_nested_list", """
a = [[1, 2], [3, 4]]
b = a.copy()
c = a[:]
b[0].append(99)
c.append([5, 6])
print(a)
print(b)
print(c)
print(a is b, a[0] is b[0])
"""),
    ("grid_multiply_trap", """
grid = [[0] * 3] * 3
grid[0][1] = 7
print(grid)
print(grid[0] is grid[1])
good = [[0] * 3 for _ in range(3)]
good[0][1] = 7
print(good)
print(good[0] is good[1])
"""),
    ("deepcopy_vs_copy", """
import copy
a = [[1, 2], [3, 4]]
s = copy.copy(a)
d = copy.deepcopy(a)
s[0][0] = 99
d[1][0] = 88
print(a)
print(s)
print(d)
"""),
    ("iadd_vs_add_list", """
a = [1, 2]
b = a
a += [3]
print(a, b, a is b)
a = a + [4]
print(a, b, a is b)
"""),
    ("chained_assign_same_obj", """
a = b = []
a.append(1)
b.append(2)
print(a, b, a is b)
"""),
    ("list_methods_full", """
xs = [3, 1, 4]
xs.append(1)
xs.extend([5, 9])
xs.insert(0, 2)
print(xs)
print(xs.pop(), xs.pop(1))
xs.remove(1)
print(xs, xs.count(1), xs.index(4))
xs.reverse()
print(xs)
xs.sort()
print(xs)
xs.sort(reverse=True)
print(xs)
xs.clear()
print(xs)
"""),
    ("list_sort_stability", """
items = [("a", 2), ("b", 1), ("c", 2), ("d", 1), ("e", 2)]
items.sort(key=lambda x: x[1])
print(items)
res = sorted(["banana", "pie", "Washington", "book"], key=len)
print(res)
"""),
    ("list_slice_assign_del", """
xs = [0, 1, 2, 3, 4, 5]
xs[1:3] = [10, 20, 30]
print(xs)
xs[::2] = [9, 9, 9, 9]
print(xs)
del xs[1:3]
print(xs)
"""),

    # --- 5. Tuples & unpacking ---
    ("tuple_basics_and_swap", """
t0 = ()
t1 = (42,)
t2 = 1, 2, 3
print(t0, t1, t2, len(t1), type(t1) is tuple)
a, b = 10, 20
a, b = b, a
print(a, b)
"""),
    ("starred_unpacking", """
a, *mid, z = [1, 2, 3, 4, 5]
print(a, mid, z)
first, *rest = [10]
print(first, rest)
(p, (q, r)) = (1, (2, 3))
print(p, q, r)
print([0, *mid, 9])
print((1, *mid, 5))
"""),
    ("tuple_mutable_elem", """
t = ([1, 2], "hi")
t[0].append(3)
print(t)
try:
    t[0] = [9]
except TypeError:
    print("immutable tuple slot")
"""),
    ("tuple_methods", """
t = (1, 2, 3, 2, 2, 4)
print(t.count(2), t.index(2), t.index(2, 2))
"""),

    # --- 6. Dicts & Sets ---
    ("dict_order_and_methods", """
d = {"c": 3, "a": 1, "b": 2}
print(list(d.keys()), list(d.values()), list(d.items()))
print(d.get("x", 99), d.setdefault("d", 4), d.setdefault("a", 99))
print(d.pop("c"), d.pop("missing", -1))
d.update({"e": 5}, f=6)
print(d)
print(d.popitem())
print(len(d))
"""),
    ("dict_merge_and_unpack", """
a = {"x": 1, "y": 2}
b = {"y": 20, "z": 30}
c = a | b
d = {**a, **b, "w": 40}
print(c)
print(d)
a |= b
print(a)
print(dict.fromkeys(["k1", "k2"], 0))
"""),
    ("dict_tuple_keys_and_hash", """
d = {(0, 1): "right", (1, 0): "down"}
print(d[(0, 1)], (1, 0) in d)
try:
    d[[1, 2]] = "bad"
except TypeError:
    print("list unhashable")
"""),
    ("set_ops_and_methods", """
a = {1, 2, 3, 3}
b = {3, 4, 5}
print(sorted(a | b))
print(sorted(a & b))
print(sorted(a - b))
print(sorted(a ^ b))
print({1, 2} < {1, 2, 3}, {1, 2} <= {1, 2}, {1, 2, 3} >= {2}, {1, 2} > {1, 2})
s = set()
s.add(10); s.add(20); s.discard(99); s.remove(10)
print(sorted(s), 20 in s, 10 in s)
print(frozenset([1, 2, 2]) == {1, 2})
"""),
    ("set_isdisjoint_subset", """
print({1, 2}.isdisjoint({3, 4}), {1, 2}.isdisjoint({2, 3}))
print({1, 2}.issubset([1, 2, 3]), {1, 2, 3}.issuperset([2, 3]))
print(sorted({1, 2, 3}.symmetric_difference([2, 3, 4])))
"""),

    # --- 7. Control flow & short circuit & chained compare ---
    ("short_circuit_and_or", """
log = []
def check(name, val):
    log.append(name)
    return val
print(0 or "fallback")
print("first" or check("skip1", "second"))
print("" and check("skip2", "second"))
print(check("a", 1) and check("b", 2))
print(log)
"""),
    ("chained_compare_eval_once", """
calls = 0
def mid():
    global calls
    calls += 1
    return 5
print(1 < mid() <= 5 < 10)
print(calls)
print(1 < mid() < 4)
print(calls)
"""),
    ("ternary_ifexp", """
for x in [-3, 0, 7]:
    label = "neg" if x < 0 else ("zero" if x == 0 else "pos")
    print(x, label)
"""),
    ("for_while_else", """
for i in range(5):
    if i == 3:
        break
else:
    print("bad1")
print("after break", i)
for i in range(3):
    if i == 9:
        break
else:
    print("completed for")
n = 0
while n < 3:
    n += 1
else:
    print("completed while", n)
"""),
    ("continue_and_nested_break", """
out = []
for i in range(5):
    if i % 2 == 0:
        continue
    for j in range(3):
        if j == 2:
            break
        out.append((i, j))
print(out)
"""),
    ("walrus_operator", """
nums = [1, 4, 2, 8, 5]
big = [y for x in nums if (y := x * 2) > 5]
print(big)
i = 0
acc = []
while (i := i + 1) <= 4:
    acc.append(i)
print(acc)
"""),
    ("truthiness_values", """
vals = [0, 1, 0.0, 0.1, "", "0", [], [0], {}, {"a": 1}, set(), {1}, (), (0,), None, False, True, range(0), range(1)]
print([bool(v) for v in vals])
"""),

    # --- 8. Functions, defaults, *args, **kwargs, decorators ---
    ("mutable_default_arg", """
def add_item(x, bucket=[]):
    bucket.append(x)
    return bucket
print(add_item("a"))
print(add_item("b"))
print(add_item("c", []))
print(add_item("d"))
"""),
    ("default_eval_time", """
val = 10
def f(x=val):
    return x
val = 99
print(f(), f(5))
"""),
    ("args_kwargs_kwonly", """
def fn(a, b=2, *args, c=3, **kwargs):
    return (a, b, args, c, sorted(kwargs.items()))
print(fn(1))
print(fn(1, 20, 30, 40, c=50, x=6, y=7))
print(fn(*[1, 2, 3], **{"x": 9}))
"""),
    ("decorator_order", """
def wrap(tag):
    def dec(fn):
        def inner(x):
            return f"<{tag}>{fn(x)}</{tag}>"
        return inner
    return dec

@wrap("b")
@wrap("i")
def greet(name):
    return f"hi {name}"

print(greet("py"))
"""),
    ("recursion_factorial_fib", """
def fact(n):
    if n <= 1:
        return 1
    return n * fact(n - 1)
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
print(fact(6), [fib(i) for i in range(9)])
"""),
    ("lambda_higher_order", """
pairs = [(1, "c"), (3, "a"), (2, "b")]
print(sorted(pairs, key=lambda p: p[1]))
print(list(map(lambda x: x * x, filter(lambda x: x % 2 == 1, range(8)))))
"""),

    # --- 9. Closures, late binding, nonlocal, global, UnboundLocalError ---
    ("closure_late_binding_loop", """
fs = []
for i in range(3):
    fs.append(lambda: i)
print([f() for f in fs])
"""),
    ("closure_late_binding_listcomp", """
fs = [lambda: i for i in range(4)]
print([f() for f in fs])
fixed = [lambda i=i: i for i in range(4)]
print([f() for f in fixed])
"""),
    ("closure_nonlocal_counter", """
def make_counter(start=0):
    count = start
    def inc(step=1):
        nonlocal count
        count += step
        return count
    return inc
c1 = make_counter(10)
c2 = make_counter()
print(c1(), c1(5), c2(), c1(), c2(3))
"""),
    ("closure_multilevel", """
def outer(a):
    def middle(b):
        def inner(c):
            return a + b + c
        return inner
    return middle
print(outer(1)(20)(300))
"""),
    ("global_keyword", """
total = 0
def add(n):
    global total
    total += n
add(5)
add(7)
print(total)
"""),
    ("unbound_local_error", """
x = 10
def f():
    print(x)
    x = 20
try:
    f()
except UnboundLocalError:
    print("caught unbound local")
print(x)
"""),
    ("closure_mutating_shared_cell", """
def make_pair():
    v = 1
    def get():
        return v
    def set_v(n):
        nonlocal v
        v = n
    return get, set_v
g, s = make_pair()
print(g())
s(42)
print(g())
"""),

    # --- 10. Comprehensions & generator expressions ---
    ("listcomp_scope_isolation", """
x = "outer"
sq = [x * x for x in range(5) if x % 2 == 0]
print(sq, x)
"""),
    ("nested_comprehensions", """
mat = [[r * 3 + c for c in range(3)] for r in range(3)]
flat = [v for row in mat for v in row if v % 2 == 1]
print(mat)
print(flat)
"""),
    ("dict_and_set_comp", """
d = {c: i for i, c in enumerate("abcd")}
print(d)
s = {x % 3 for x in range(10)}
print(sorted(s))
rev = {v: k for k, v in d.items() if v >= 2}
print(rev)
"""),
    ("genexp_lazy", """
seen = []
def track(x):
    seen.append(x)
    return x * 10
g = (track(i) for i in range(4))
print("before", seen)
print("first", next(g))
print("after1", seen)
print("rest", list(g))
print("after2", seen)
"""),
    ("genexp_in_sum_any_all", """
print(sum(i * i for i in range(1, 6)))
print(any(x > 5 for x in [1, 3, 6, 2]))
print(all(x > 0 for x in [1, 3, 6, 2]))
print(all(x > 2 for x in [1, 3, 6, 2]))
"""),

    # --- 11. Generators (yield, yield from, send, StopIteration) ---
    ("generator_basic_yield", """
def count_up(n):
    i = 0
    while i < n:
        yield i
        i += 1
g = count_up(4)
print(next(g), next(g))
print(list(g))
print(next(g, "done"))
"""),
    ("generator_fibonacci", """
def fib_gen():
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b
g = fib_gen()
print([next(g) for _ in range(10)])
"""),
    ("generator_yield_from", """
def sub(n):
    for i in range(n):
        yield i
def main():
    yield "start"
    yield from sub(3)
    yield from [10, 20]
    yield "end"
print(list(main()))
"""),
    ("generator_send", """
def accumulator():
    total = 0
    while True:
        x = yield total
        if x is None:
            break
        total += x
g = accumulator()
print(next(g))
print(g.send(5))
print(g.send(10))
print(g.send(3))
"""),
    ("generator_nested_yield_from", """
def flatten(tree):
    for item in tree:
        if isinstance(item, list):
            yield from flatten(item)
        else:
            yield item
print(list(flatten([1, [2, [3, 4], 5], 6, []])))
"""),
    ("generator_stop_iteration", """
def one():
    yield 7
g = one()
print(next(g))
try:
    next(g)
except StopIteration:
    print("stopped")
"""),

    # --- 12. Classes, Inheritance, MRO, super(), dunders ---
    ("class_init_and_methods", """
class Counter:
    total_created = 0
    def __init__(self, start=0):
        self.val = start
        Counter.total_created += 1
    def inc(self, n=1):
        self.val += n
        return self.val
    def __repr__(self):
        return f"Counter({self.val})"
a = Counter(5)
b = Counter()
a.inc(3)
print(a, b, Counter.total_created)
"""),
    ("class_inheritance_super", """
class Animal:
    def __init__(self, name):
        self.name = name
    def speak(self):
        return f"{self.name}: ..."
class Dog(Animal):
    def __init__(self, name, breed):
        super().__init__(name)
        self.breed = breed
    def speak(self):
        return f"{super().speak()} -> woof"
d = Dog("바둑이", "진돗개")
print(d.name, d.breed, d.speak())
print(isinstance(d, Dog), isinstance(d, Animal), issubclass(Dog, Animal))
"""),
    ("multiple_inheritance_mro", """
class A:
    def who(self):
        return "A"
class B(A):
    def who(self):
        return "B>" + super().who()
class C(A):
    def who(self):
        return "C>" + super().who()
class D(B, C):
    def who(self):
        return "D>" + super().who()
print(D().who())
"""),
    ("staticmethod_classmethod", """
class MathBox:
    factor = 10
    @staticmethod
    def add(a, b):
        return a + b
    @classmethod
    def scale(cls, x):
        return x * cls.factor
class SubBox(MathBox):
    factor = 100
print(MathBox.add(2, 3), MathBox.scale(4), SubBox.scale(4))
"""),
    ("property_getter_setter", """
class Temp:
    def __init__(self, c):
        self._c = c
    @property
    def f(self):
        return self._c * 9 / 5 + 32
    @f.setter
    def f(self, val):
        self._c = (val - 32) * 5 / 9
t = Temp(0)
print(t.f)
t.f = 212
print(t._c, t.f)
"""),
    ("dunder_arithmetic_and_cmp", """
class Vec:
    def __init__(self, x, y):
        self.x = x
        self.y = y
    def __add__(self, other):
        return Vec(self.x + other.x, self.y + other.y)
    def __eq__(self, other):
        return self.x == other.x and self.y == other.y
    def __repr__(self):
        return f"Vec({self.x}, {self.y})"
    def __abs__(self):
        return (self.x ** 2 + self.y ** 2) ** 0.5
v = Vec(3, 4) + Vec(1, -1)
print(v, v == Vec(4, 3), abs(Vec(3, 4)))
"""),
    ("dunder_container_len_bool", """
class Bag:
    def __init__(self, items):
        self.items = list(items)
    def __len__(self):
        return len(self.items)
    def __getitem__(self, i):
        return self.items[i]
    def __contains__(self, x):
        return x in self.items
    def __iter__(self):
        return iter(self.items)
b = Bag([10, 20, 30])
print(len(b), bool(b), bool(Bag([])), b[1], 20 in b, 99 in b, list(b))
"""),
    ("dunder_callable", """
class Adder:
    def __init__(self, n):
        self.n = n
    def __call__(self, x):
        return x + self.n
add5 = Adder(5)
print(callable(add5), callable(42), add5(10))
"""),
    ("class_getattr_hasattr_setattr", """
class Obj:
    pass
o = Obj()
setattr(o, "k", 77)
print(hasattr(o, "k"), getattr(o, "k"), getattr(o, "missing", "none"))
delattr(o, "k")
print(hasattr(o, "k"))
"""),
    ("class_body_no_closure", """
x = "global"
class Foo:
    x = "class"
    def get(self):
        return x
print(Foo.x, Foo().get())
"""),

    # --- 13. Exceptions & Context Managers ---
    ("try_except_else_finally", """
def run(v):
    log = []
    try:
        log.append("try")
        r = 10 // v
    except ZeroDivisionError:
        log.append("except")
        r = -1
    else:
        log.append("else")
    finally:
        log.append("finally")
    return r, log
print(run(2))
print(run(0))
"""),
    ("try_return_finally_order", """
log = []
def f():
    try:
        log.append("try")
        return "from_try"
    finally:
        log.append("finally")
print(f(), log)
"""),
    ("finally_overrides_return", """
def f():
    try:
        return 1
    finally:
        return 2
print(f())
"""),
    ("except_tuple_and_reraise", """
out = []
for fn in [lambda: 1 // 0, lambda: int("x"), lambda: [][0]]:
    try:
        try:
            fn()
        except (ZeroDivisionError, ValueError) as e:
            out.append(type(e).__name__)
    except IndexError:
        out.append("outer_index")
print(out)
"""),
    ("custom_exception", """
class MyError(Exception):
    pass
try:
    raise MyError("boom")
except Exception as e:
    print(type(e).__name__, str(e), isinstance(e, MyError))
"""),
    ("assert_statement", """
assert 2 + 2 == 4
try:
    assert 1 == 2, "math broke"
except AssertionError as e:
    print("assert failed:", str(e))
"""),
    ("with_context_manager", """
log = []
class CM:
    def __init__(self, tag, suppress=False):
        self.tag = tag
        self.suppress = suppress
    def __enter__(self):
        log.append(f"enter:{self.tag}")
        return self.tag
    def __exit__(self, et, ev, tb):
        log.append(f"exit:{self.tag}:{et is not None}")
        return self.suppress
with CM("a") as x:
    log.append(f"body:{x}")
with CM("b", True):
    log.append("before_err")
    raise ValueError("ignored")
print(log)
"""),
    ("break_inside_try_finally", """
log = []
for i in range(4):
    try:
        log.append(f"t{i}")
        if i == 1:
            break
    finally:
        log.append(f"f{i}")
print(log)
"""),
    ("exception_propagation", """
def c():
    raise KeyError("k")
def b():
    try:
        c()
    finally:
        print("b cleanup")
def a():
    try:
        b()
    except KeyError as e:
        print("a caught:", type(e).__name__)
a()
"""),

    # --- 14. Builtins & mini-stdlib ---
    ("builtins_range_advanced", """
r = range(0, 20, 3)
print(len(r), r[0], r[-1], 6 in r, 7 in r)
print(list(r[1:4]), list(reversed(r)))
print(range(0, 10, 2) == range(0, 9, 2))
"""),
    ("builtins_enum_zip_min_max", """
print(list(enumerate(["a", "b", "c"], start=1)))
print(list(zip([1, 2, 3], "ab")))
print(min([5, 2, 9]), max([5, 2, 9]))
print(min([], default=-1), max([], default=99))
print(min(["pear", "fig", "apple"], key=len))
"""),
    ("builtins_sum_any_all", """
print(sum([1, 2, 3, 4]), sum([1, 2, 3], 10))
print(any([0, "", False]), any([0, 1, False]))
print(all([]), all([1, "a", True]), all([1, 0, True]))
"""),
    ("builtins_format_abs_id", """
print(format(255, "#x"), format(3.14159, ".2f"), format("hi", "^6"))
print(abs(-42), abs(-3.5), abs(0))
a = [1, 2]; b = a; c = [1, 2]
print(id(a) == id(b), id(a) != id(c))
"""),
    ("math_module", """
import math
print(round(math.sqrt(2), 6), math.floor(-2.3), math.ceil(-2.3))
print(math.gcd(48, 18, 12), math.lcm(4, 6, 10))
print(math.factorial(10))
print(math.isinf(math.inf), math.isnan(math.nan), math.isfinite(1.5))
print(math.isclose(0.1 + 0.2, 0.3))
"""),
    ("collections_deque", """
from collections import deque
dq = deque([2, 3])
dq.append(4)
dq.appendleft(1)
print(list(dq), dq.popleft(), dq.pop(), list(dq))
dq.rotate(1)
print(list(dq))
d2 = deque([1, 2, 3], maxlen=3)
d2.append(4)
print(list(d2))
"""),
    ("collections_counter", """
from collections import Counter
c = Counter("mississippi")
print(c["s"], c["z"], c.most_common(2))
"""),
    ("collections_defaultdict", """
from collections import defaultdict
dd = defaultdict(list)
for k, v in [("a", 1), ("b", 2), ("a", 3)]:
    dd[k].append(v)
print(sorted(dd.items()))
"""),
    ("heapq_module", """
import heapq
h = []
for x in [5, 1, 8, 3, 2, 7]:
    heapq.heappush(h, x)
out = [heapq.heappop(h) for _ in range(len(h))]
print(out)
"""),
    ("builtins_slice_obj", """
s = slice(1, 6, 2)
xs = [0, 1, 2, 3, 4, 5, 6]
print(xs[s])
print(s)
"""),
    ("builtins_del_all_forms", """
a = 1
del a
xs = [10, 20, 30, 40]
del xs[1]
d = {"x": 1, "y": 2}
del d["x"]
print(xs, d)
"""),
    ("builtins_map_filter_multi", """
print(list(map(lambda a, b: a + b, [1, 2, 3], [10, 20, 30])))
print(list(filter(None, [0, 1, "", "hi", None, True, []])))
"""),
    ("builtins_type_and_isinstance", """
print(isinstance(1, (str, int)), isinstance("a", (int, float)))
print(type(1) is int, type([]) is list, type({}) is dict, type(set()) is set)
print(type(None).__name__ if False else type(None) is type(None))
"""),
    ("builtins_zip_strict", """
try:
    list(zip([1, 2], [10], strict=True))
except ValueError:
    print("strict mismatch")
"""),

    # --- 15. Classic Algorithms & Realistic Programs ---
    ("algo_bubble_sort", """
def bubble_sort(arr):
    a = arr[:]
    n = len(a)
    for i in range(n):
        for j in range(0, n - i - 1):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
    return a
print(bubble_sort([64, 34, 25, 12, 22, 11, 90]))
"""),
    ("algo_quicksort", """
def qsort(xs):
    if len(xs) <= 1:
        return xs
    p = xs[len(xs) // 2]
    left = [x for x in xs if x < p]
    mid = [x for x in xs if x == p]
    right = [x for x in xs if x > p]
    return qsort(left) + mid + qsort(right)
print(qsort([3, 6, 8, 10, 1, 2, 1, 5]))
"""),
    ("algo_bfs", """
from collections import deque
graph = {
    "A": ["B", "C"],
    "B": ["D", "E"],
    "C": ["F"],
    "D": [],
    "E": ["F"],
    "F": [],
}
def bfs(start):
    visited = set([start])
    q = deque([start])
    order = []
    while q:
        node = q.popleft()
        order.append(node)
        for nxt in graph[node]:
            if nxt not in visited:
                visited.add(nxt)
                q.append(nxt)
    return order
print(bfs("A"))
"""),
    ("algo_dfs_iterative", """
graph = {"A": ["B", "C"], "B": ["D"], "C": ["E"], "D": [], "E": []}
visited = set()
order = []
def dfs(u):
    visited.add(u)
    order.append(u)
    for v in graph[u]:
        if v not in visited:
            dfs(v)
dfs("A")
print(order)
"""),
    ("algo_linked_list_reverse", """
class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt
head = Node(1, Node(2, Node(3, Node(4))))
prev = None
curr = head
while curr is not None:
    nxt = curr.next
    curr.next = prev
    prev = curr
    curr = nxt
out = []
p = prev
while p is not None:
    out.append(p.val)
    p = p.next
print(out)
"""),
    ("algo_bst_insert_inorder", """
class TreeNode:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None
def insert(root, val):
    if root is None:
        return TreeNode(val)
    if val < root.val:
        root.left = insert(root.left, val)
    else:
        root.right = insert(root.right, val)
    return root
def inorder(root, out):
    if root is not None:
        inorder(root.left, out)
        out.append(root.val)
        inorder(root.right, out)
root = None
for v in [5, 3, 7, 2, 4, 6, 8]:
    root = insert(root, v)
res = []
inorder(root, res)
print(res)
"""),
    ("algo_sieve_primes", """
def primes(n):
    is_p = [True] * (n + 1)
    is_p[0] = is_p[1] = False
    for i in range(2, int(n ** 0.5) + 1):
        if is_p[i]:
            for j in range(i * i, n + 1, i):
                is_p[j] = False
    return [i for i in range(n + 1) if is_p[i]]
print(primes(50))
"""),
    ("algo_hanoi", """
moves = []
def hanoi(n, src, dst, aux):
    if n == 0:
        return
    hanoi(n - 1, src, aux, dst)
    moves.append(f"{src}->{dst}")
    hanoi(n - 1, aux, dst, src)
hanoi(3, "A", "C", "B")
print(len(moves), moves)
"""),
    ("algo_dp_knapsack", """
weights = [2, 3, 4, 5]
values = [3, 4, 5, 6]
cap = 8
dp = [0] * (cap + 1)
for w, v in zip(weights, values):
    for c in range(cap, w - 1, -1):
        if dp[c - w] + v > dp[c]:
            dp[c] = dp[c - w] + v
print(dp)
"""),
    ("algo_binary_search", """
def bsearch(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
xs = [2, 5, 8, 12, 16, 23, 38, 56]
print([bsearch(xs, t) for t in [2, 16, 56, 7, 99]])
"""),
    ("algo_matrix_transpose", """
m = [[1, 2, 3], [4, 5, 6]]
t = [[row[i] for row in m] for i in range(len(m[0]))]
print(t)
"""),
    ("algo_word_freq", """
text = "to be or not to be that is the question to be"
counts = {}
for w in text.split():
    counts[w] = counts.get(w, 0) + 1
top = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
print(top[:4])
"""),
    ("hangul_identifiers", """
합계 = 0
for 숫자 in range(1, 6):
    합계 += 숫자
print(f"합계={합계}")
"""),
    ("semicolon_and_single_line", """
a = 1; b = 2; c = a + b
if c == 3: print("ok")
def sq(x): return x * x
print(sq(c))
"""),
    ("print_sep_end", """
print(1, 2, 3, sep="-", end=" | ")
print("done")
print()
print("end")
"""),
    ("list_comprehension_nested_cond", """
res = [(x, y) for x in range(4) if x % 2 == 0 for y in range(4) if y > x]
print(res)
"""),
    ("dict_eq_different_order", """
print({"a": 1, "b": 2} == {"b": 2, "a": 1})
print([1, 2] == [2, 1])
print({1, 2} == {2, 1})
"""),
    ("float_div_negative_zero", """
print(0.0 / -1.0, -0.0 * 5, -0.0 + 0.0)
print(float("-0.0"))
"""),
    ("str_multiply_and_compare", """
print("abc" < "abd", "ab" < "abc", "Z" < "a")
print("가" < "나", "가" < "힣")
"""),
    ("list_tuple_lex_compare", """
print([1, 2, 3] < [1, 2, 4], [1, 2] < [1, 2, 0])
print((1, "a") < (1, "b"))
print([1, 2.0] == [True, 2])
"""),
    ("self_referential_list_repr", """
a = [1]
a.append(a)
print(repr(a))
"""),
    ("recursive_closure_fixpoint", """
def make_fib():
    memo = {}
    def fib(n):
        if n in memo:
            return memo[n]
        if n < 2:
            return n
        memo[n] = fib(n - 1) + fib(n - 2)
        return memo[n]
    return fib
f = make_fib()
print(f(25))
"""),
    ("try_finally_in_generator", """
log = []
def gen():
    try:
        yield 1
        yield 2
    finally:
        log.append("gen_done")
print(list(gen()), log)
"""),
    ("augassign_subscript_order", """
calls = []
arr = [10, 20, 30]
def idx():
    calls.append("idx")
    return 1
arr[idx()] += 5
print(arr, calls)
"""),
    ("tuple_augassign_list_quirk", """
t = ([1, 2], 99)
try:
    t[0] += [3]
except TypeError:
    print("TypeError raised")
print(t)
"""),
]
