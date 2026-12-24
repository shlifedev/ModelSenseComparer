"""Regenerate offline test fixtures with the host python3 interpreter."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from textwrap import dedent

programs = []

def case(name, source):
    programs.append((name, dedent(source).strip()))

def expr(group, samples):
    for n, s in enumerate(samples.splitlines()):
        if s.strip():
            case(f'{group} · {s.strip()}', f'print({s.strip()})')

expr('수 연산', """
7 // -3
-17 // 5
-19 % -4
-7 % 3
divmod(7, -3)
divmod(-5.5, 2)
1.0 // 0.1
-2 ** 4, (-2) ** 4
2 ** 3 ** 2
2 ** -3
10**60 + 1
(2**120 - 1) // 17
0xFF + 0b11 + 0o7
1_000_000 // 3
1 << 75
-100 >> 3
~12 & 0xff
7 ^ 3 | 16
True + True, False * 2
4 / 2, 7 / 3
0.1 + 0.2
3.0, 1e-5, 1e-4, 1e16, 1.2e8
-0.0, 0.0, -1e-8
round(2.5), round(3.5), round(-1.5)
round(2.675, 2)
int('-123'), int('FF', 16), int(-2.9)
abs(-4), pow(2, 10), pow(3, 4, 7)
bin(31), hex(255), oct(-8)
""")
expr('조건과 자료형', """
1 < 3 <= 3 != 2
not (1 > 2 or 3 < 2)
[] or 'fallback'
'yes' and 0
None is None, False is not None
3 in (1,2,3), 7 not in [1,2]
'짝' if 8 % 2 == 0 else '홀'
bool([]), bool({}), bool('0'), bool(None)
isinstance(True, int), isinstance(2.0, (int, float))
type(2), type(3.0), type('a'), type([])
all([]), any([]), all([1,2]), any([0,''])
[0] * 3 == [0,0,0]
[1,2] < [1,3]
""")
expr('문자열', """
'py' + 'thon' * 2
'abcdef'[-3:], 'abcdef'[::-2]
'Python'.lower(), 'abc'.upper()
'hi there'.title(), 'HEY'.capitalize()
'AbC'.swapcase()
'  가 나 '.strip()
'xxabcxx'.strip('x')
' a   b c '.split()
'a,b,c'.split(',', 1)
'a,b,c'.rsplit(',', 1)
' '.join(['one','two'])
'banana'.replace('a', 'o', 2)
'banana'.find('na'), 'banana'.rfind('na')
'ababa'.count('aba')
'abc'.startswith(('x','a')), 'abc'.endswith('z')
'123'.isdigit(), '한글'.isalpha(), 'a3'.isalnum()
'Hello'.center(9, '-'), 'x'.ljust(3), 'x'.rjust(3)
'-5'.zfill(4)
'filename.py'.removesuffix('.py')
'k=v'.partition('=')
ord('가'), chr(65)
len('가나다🐍'), '🍎🍐'[1]
repr("it's"), repr('hello')
'{1} {0} {name}'.format(1, 2, name='cat')
f'{12:04d} {3.14159:.2f} {0.125:.1%}'
f'{{sum}} = {2+3}'
f'{2**50:,}'
f'{"hi"!r:>8}'
""")
expr('컬렉션과 반복', """
list(range(5, -2, -2))
len(range(3, 1000, 7))
tuple(range(3))
(3,), (), (1,2)*2
[1,2] + [3,4]
list('ABC')
[2,3,2].count(2), [1,2,3].index(3)
list(reversed([1,2,3]))
sorted('banana', reverse=True)
sorted(['zz','z','aaa','bb'], key=len)
min([7,3,1]), max([], default=9)
sum(range(101)), sum([1,2,3], 10)
list(enumerate('abc', 1))
list(zip([1,2,3], 'ab'))
list(map(str, [1,2,3]))
list(filter(None, [0,1,2,False]))
dict([('x',1), ('y',2)])
dict(a=1,b=2)
dict.fromkeys('ab', 0)
{'x':1} | {'x':2,'y':3}
sorted({1,2,3} | {3,4})
sorted({1,2,3} & {2,3,4})
sorted({1,2,3} - {2})
sorted({1,2,3} ^ {2,3,4})
{1,2} <= {1,2,3}
set('abc').isdisjoint('xyz')
set([1,1]) == {1}
[*range(3), 9]
{**{'x':1}, 'y':2}
[x*x for x in range(7) if x%2]
[(i,j) for i in range(2) for j in range(3) if i!=j]
[[i*j for j in range(3)] for i in range(2)]
{i: i*i for i in range(4)}
sorted({x%3 for x in range(9)})
sum(i*i for i in range(8))
[x if x>0 else 0 for x in [-2,2,-3]]
list(map(lambda x: x**2, range(4)))
list(filter(lambda x: x%2, range(6)))
""")
blocks = """
변수 맞교환
a,b = 1,2
a,b = b,a
print(a,b)
===
나머지 대입
a,*b,c = range(6)
print(a,b,c)
===
중첩 구조 분해
a,(b,c) = 1,(2,3)
print(a,b,c)
===
연속 대입
a = b = []
a.append(3)
print(b, a is b)
===
리스트 얕은 복사
a = [[0],[1]]
b = a.copy()
b[1].append(2)
print(a,b,a is b,a[0] is b[0])
===
리스트 복제
a = [[0]*2]*3
a[0][0] = 1
print(a)
===
슬라이스 복사
a = [1,2,3]
b = a[:]
b[-1] = 9
print(a,b)
===
슬라이스 대입
a = list(range(7))
a[1:4] = [11,12]
a[::2] = [5,6,7]
print(a)
===
리스트 삭제
a = list(range(10))
del a[1::2]
print(a)
===
리스트 메서드
a=[1,2]
a.extend([3,4])
a.insert(0,0)
a.remove(2)
print(a.pop(),a)
===
정렬과 뒤집기
a=[3,2,1,2]
print(a.sort(),a)
a.reverse()
print(a)
===
제자리 덧셈
a=[1]
b=a
a += [2]
print(a is b,b)
===
순환 참조
a=[]
a.append(a)
print(a)
===
딕셔너리 메서드
d={'a':1}
d.update(b=2)
d.setdefault('a',9)
print(d.get('x',0),d.pop('a'),d)
===
키와 값
d={'b':0, 'a':1}
print(list(d.items()),list(d.values()),list(d.keys()))
===
집합 메서드
s={1,2}
s.add(3)
s.discard(4)
s.remove(2)
s.update([4,5])
print(sorted(s),sorted(s.difference([1,3])))
===
반복 제어
for i in range(10):
    if i==1: continue
    if i==4: break
    print(i, end=' ')
else:
    print('end')
===
while else
n=3
while n:
    print(n)
    n-=1
else:
    print('end')
===
조건 분기
for i in [-1,0,1]:
    if i<0: print('-')
    elif i==0: print('0')
    else: print('+')
===
피보나치
a,b=0,1
for _ in range(12):
    a,b=b,a+b
print(a)
===
출력 옵션
print('a', 'b', sep='/', end='!')
print()
===
함수 인자
def add(a,b=2):
    return a+b
print(add(3),add(b=4,a=3))
===
재귀 팩토리얼
def fact(n):
    if n==0: return 1
    return n*fact(n-1)
print(fact(30))
===
트리 재귀
def fib(n):
    return n if n<2 else fib(n-1)+fib(n-2)
print(fib(9))
===
가변 기본 인자
def f(v, a=[]):
    a.append(v)
    return a
print(f(1))
print(f(2))
print(f(3,[]))
===
가변 인자
def f(x,*args,**kw):
    print(x,args,kw)
f(1,2,3,a=4)
===
키워드 인자
def greet(*,name='kim'):
    return 'hi '+name
print(greet(**{'name':'lee'}))
===
전역 변수
a=0
def inc():
    global a
    a+=1
inc()
print(a)
===
클로저
def make(n):
    def add(x): return x+n
    return add
f=make(3)
print(f(4))
===
비지역 변수
def make():
    n=0
    def inc():
        nonlocal n
        n+=1
        return n
    return inc
f=make()
print(f(),f())
===
늦은 바인딩
fs=[lambda: i for i in range(3)]
print([f() for f in fs])
===
람다 기본 인자
fs=[lambda i=i: i for i in range(3)]
print([f() for f in fs])
===
제너레이터
def gen(n):
    for i in range(n):
        yield i*i
g=gen(3)
print(next(g),list(g),list(g))
===
yield from
def seq():
    yield 0
    yield from range(1,4)
print(list(seq()))
===
느린 평가
a=[1,2]
g=(x*x for x in a)
a[1]=5
print(next(g),next(g),next(g,None))
===
이터레이터
it=iter('hi')
print(next(it),next(it),next(it,'done'))
===
클래스와 메서드
class Point:
    def __init__(self,x):
        self.x=x
    def move(self,n):
        self.x+=n
p=Point(2)
p.move(4)
print(p.x)
===
상속과 super
class A:
    def __init__(self,x): self.x=x
    def get(self): return self.x
class B(A):
    def get(self): return super().get()*2
b=B(3)
print(b.get(),isinstance(b,A),issubclass(B,A))
===
클래스 속성
class A:
    x=42
a=A()
a.x=1
print(a.x,A.x)
===
특수 메서드
class Box:
    def __str__(self): return 'box'
    def __len__(self): return 4
b=Box()
print(b,len(b))
===
나누기 예외
try:
    print(1/0)
except ZeroDivisionError as e:
    print(str(e))
finally:
    print('done')
===
예외 상속
try:
    print({}['x'])
except LookupError as e:
    print(type(e).__name__, str(e))
===
예외 발생
try:
    raise ValueError('bad')
except (TypeError,ValueError) as e:
    print(e)
===
예외 없는 경우
try: print(1)
except Exception: print(2)
else: print(3)
finally: print(4)
===
assert 처리
try:
    assert 2==1, 'oops'
except AssertionError as e:
    print(e)
===
사용자 예외
class MyError(Exception): pass
try: raise MyError('hello')
except Exception as e: print(e)
===
함수에서 예외
def parse(s):
    try: return int(s)
    except ValueError: return None
    finally: print('checked')
print(parse('a'))
===
수학 모듈
import math
print(math.floor(-1.2),math.sqrt(9),math.factorial(6))
===
깊은 복사
from copy import deepcopy
a=[[1]]
b=deepcopy(a)
b[0].append(2)
print(a,b)
===
큐
from collections import deque
q=deque([1])
q.append(2)
print(q.popleft(),q.popleft())
===
딕셔너리 뷰
d = {'one':1}
keys = d.keys()
items = d.items()
d['two'] = 2
print(keys, d.values(), items)
===
많은 키와 삭제
d = {i: i*i for i in range(100)}
del d[12]
d[12] = 7
print(d[13], d[12], d[99], len(d))
===
숫자 키의 동등성
d = {i: i*i for i in range(50)}
print(d[True], d[4.0], False in d)
===
집합 삭제와 추가
a=set(range(60))
a.remove(11)
a.add(80)
print(11 in a, 59 in a, 80 in a, len(a))
===
컨테이너 속 객체의 repr
class X:
    def __init__(self, n): self.n = n
    def __repr__(self): return f"X({self.n})"
print([X(1), X(2)])
===
사용자 정의 연산자
class X:
    def __init__(self, x): self.x=x
    def __add__(self, other): return X(self.x+other.x)
    def __eq__(self, other): return self.x==other.x
print((X(3)+X(4)).x, X(2)==X(2), X(3)!=X(3))
===
사용자 정의 반복
class Box:
    def __iter__(self):
        yield 3
        yield 5
    def __getitem__(self,i):
        return 2*i+3
box=Box()
print(list(box), box[1])
===
반복 대입과 제너레이터
def pairs(n):
    for i in range(n):
        yield i,i*i
for i,v in pairs(3):
    print(i, v)
===
키워드로 정렬
words=['cat','bag','new','ant']
words.sort(key=lambda x:x[1], reverse=True)
print(words)
===
중첩 제너레이터
def countdown(n):
    if n:
        yield n
        yield from countdown(n-1)
print(list(countdown(4)))
===
논리 연산 단축 평가
print(True or 1/0, False and 1/0, 0 and 5)
===
함수 반환 전 finally
def f():
    try:
        return 42
    finally:
        print("finally")
print(f())
===
클로저에서 리스트 수정
def counter():
    a=[]
    def add(x):
        a.append(x)
        return len(a)
    return add
p=counter()
q=counter()
print(p(1),p(1),q(1))
===
음수 인덱스 슬라이스
a=list(range(8))
print(a[-1:1:-2],a[100:0:-3],a[::-1])
===
재귀 연결 리스트
class Node:
    def __init__(self,v,nxt=None):
        self.val=v
        self.next=nxt
head=Node(1, Node(2, Node(3)))
while head:
    print(head.val)
    head=head.next
===
다중행
data = [
    (1,2),
    (3,4)
]
for a,b in data:
    print(a+b)
"""
for block in blocks.strip().split('\n===\n'):
    name, code = block.split('\n', 1)
    case(name, code)

# The teaching examples are plain multiline literals with no JS interpolation.
lesson_source = (Path(__file__).resolve().parents[1] / 'src' / 'examples.js').read_text(encoding='utf-8')
lessons = re.findall(r"title:'([^']+)'[^\n]*?code:`([^`]*)`", lesson_source)
assert len(lessons) == 12, "Check the examples.js lesson format"
for name, code in lessons:
    case('교실 예제 · ' + name, code)

if __name__ == '__main__':
    checks = []
    for name, source in programs:
        proc = subprocess.run([sys.executable, '-S', '-c', source], check=True, capture_output=True,
                              env={**os.environ, 'PYTHONHASHSEED':'0', 'PYTHONIOENCODING':'utf-8'}, timeout=4)
        checks.append(dict(name=name, code=source, expected=proc.stdout.decode('utf-8')))
    dest = Path(__file__).with_name('cases.js')
    dest.write_text('// Generated by tests/generate.py with Python '+sys.version.split()[0]+'\n'
                    +'globalThis.TEST_CASES = '+json.dumps(checks, ensure_ascii=False, indent=2)+';\n', encoding='utf-8')
    print(f'{len(checks)} programs, Python {sys.version.split()[0]}')
