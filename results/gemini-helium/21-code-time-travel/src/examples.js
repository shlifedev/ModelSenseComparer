// 12 curated Korean classroom examples with misconception prediction quizzes.
// Every example hits an authentic "아, 컴퓨터가 이렇게 하고 있었구나!" moment.

export const EXAMPLES = [
  {
    id: 'recursion',
    title: '재귀 함수 (팩토리얼)',
    category: '호출 스택',
    badge: '필수',
    desc: '함수가 자기 자신을 부를 때 호출 스택이 쌓였다가 거꾸로 풀리는 모습을 봐요.',
    code: `def fact(n):
    if n <= 1:
        return 1
    sub = fact(n - 1)
    return n * sub

answer = fact(4)
print(f"4! = {answer}")`,
    quiz: {
      matchLine: 3,
      occurrence: 1, // when n == 1 hits base case return 1 (deepest call stack!)
      prompt: '잠깐! 호출 스택이 가장 깊이 쌓인 지금, fact(4)부터 fact(1)까지 return 문은 어떤 순서로 실행될까요?',
      choices: [
        { label: 'fact(4) → fact(3) → fact(2) → fact(1)', correct: false },
        { label: 'fact(1) → fact(2) → fact(3) → fact(4)', correct: true },
        { label: '네 함수가 한꺼번에 동시에 끝난다', correct: false },
      ],
      explain: '호출 스택은 접시 쌓기와 같아서 가장 나중에 들어온 fact(1)이 먼저 1을 돌려줘야, 기다리던 fact(2), fact(3), fact(4)가 차례로 sub 값을 받아 곱셈을 마쳐요.',
    },
  },
  {
    id: 'shallow-copy',
    title: '얕은 복사 함정',
    category: '힙과 참조',
    badge: '필수',
    desc: 'copy()를 했는데도 원본 리스트가 같이 바뀌는 이유를 화살표로 확인해요.',
    code: `a = [[1, 2], [3, 4]]
b = a.copy()
b[0].append(99)
print("a:", a)
print("b:", b)
print("같은 바깥 리스트?", a is b)
print("같은 안쪽 리스트?", a[0] is b[0])`,
    quiz: {
      matchLine: 4,
      occurrence: 1,
      prompt: 'b[0].append(99)를 실행했어요. 이제 print("a:", a)는 뭐가 출력될까요?',
      choices: [
        { label: 'a: [[1, 2], [3, 4]] (원본은 그대로)', correct: false },
        { label: 'a: [[1, 2, 99], [3, 4]] (a도 바뀜!)', correct: true },
        { label: 'a: [[1, 2, 99], [3, 4, 99]]', correct: false },
      ],
      explain: 'a.copy()는 바깥 리스트만 새로 만들고, 안쪽 리스트 [1, 2]와 [3, 4]는 화살표만 복사해요! 오른쪽 힙에서 #1에 "공유 ×2" 배지가 붙은 걸 보세요.',
    },
  },
  {
    id: 'sorting',
    title: '버블 정렬',
    category: '막대 그래프',
    badge: '필수',
    desc: '숫자 리스트를 자동으로 막대 그래프로 알아보고, 옆 막대를 비교해 바꾸는 과정을 봐요.',
    code: `nums = [5, 2, 4, 1, 3]
n = len(nums)
for i in range(n - 1):
    for j in range(n - 1 - i):
        if nums[j] > nums[j + 1]:
            nums[j], nums[j + 1] = nums[j + 1], nums[j]
print("정렬 결과:", nums)`,
    quiz: {
      matchLine: 3,
      occurrence: 2, // right after first outer pass completes (i = 0 done)
      prompt: '바깥 반복문 첫 바퀴(i = 0)가 끝났어요. nums 리스트의 맨 끝 칸은 무엇이 되었을까요?',
      choices: [
        { label: '가장 작은 값 1', correct: false },
        { label: '가장 큰 값 5', correct: true },
        { label: '원래 자리의 값 3', correct: false },
      ],
      explain: '버블 정렬은 한 바퀴 돌 때마다 이웃한 두 값을 비교해 큰 값을 계속 오른쪽으로 밀어 보내요. 그래서 첫 바퀴가 끝나면 가장 큰 5가 맨 끝에 확정돼요!',
    },
  },
  {
    id: 'bfs',
    title: '너비 우선 탐색 (BFS)',
    category: '그래프·큐',
    badge: '필수',
    desc: '딕셔너리를 그래프로, deque를 큐로 그려서 가까운 노드부터 방문하는 순서를 따라가요.',
    code: `from collections import deque

graph = {
    "A": ["B", "C"],
    "B": ["D", "E"],
    "C": ["F"],
    "D": [],
    "E": ["F"],
    "F": [],
}
visited = {"A"}
q = deque(["A"])
order = []

while q:
    node = q.popleft()
    order.append(node)
    for nxt in graph[node]:
        if nxt not in visited:
            visited.add(nxt)
            q.append(nxt)

print("방문 순서:", order)`,
    quiz: {
      matchLine: 23,
      occurrence: 1,
      prompt: 'BFS가 끝나고 print("방문 순서:", order)가 실행되면 어떤 순서가 출력될까요?',
      choices: [
        { label: "['A', 'B', 'D', 'E', 'F', 'C']", correct: false },
        { label: "['A', 'B', 'C', 'D', 'E', 'F']", correct: true },
        { label: "['A', 'B', 'C', 'D', 'E', 'F', 'F']", correct: false },
      ],
      explain: '큐(앞에서 꺼내고 뒤에 넣기) 덕분에 A의 이웃 B, C를 먼저 다 본 뒤에 D, E, F로 넘어가요. 또 visited에 미리 넣어 F가 두 번 들어가는 걸 막아요.',
    },
  },
  {
    id: 'closure',
    title: '클로저의 늦은 바인딩',
    category: '클로저·셀',
    badge: '필수',
    desc: '반복문 안에서 만든 함수들이 모두 같은 i를 바라봐서 생기는 놀라운 결과를 봐요.',
    code: `def make_funcs():
    fs = []
    for i in range(3):
        fs.append(lambda: i)
    return fs

funcs = make_funcs()
results = [f() for f in funcs]
print("결과:", results)

# 해결: 기본 인자로 만들기 순간의 값을 고정!
fixed = [lambda i=i: i for i in range(3)]
print("해결:", [f() for f in fixed])`,
    quiz: {
      matchLine: 9,
      occurrence: 1,
      prompt: 'fs 안의 람다 3개를 차례로 호출한 print("결과:", results)는 뭐가 출력될까요?',
      choices: [
        { label: '결과: [0, 1, 2]', correct: false },
        { label: '결과: [2, 2, 2]', correct: true },
        { label: '결과: [3, 3, 3]', correct: false },
      ],
      explain: '힙의 closure cell(c1)을 보세요! 세 람다가 모두 같은 i 상자를 가리키고 있어요. 함수가 실제로 호출될 때 그 상자에는 반복이 끝난 값 2가 들어 있어서 [2, 2, 2]가 돼요.',
    },
  },
  {
    id: 'generator',
    title: '제너레이터 (yield)',
    category: '일시정지 함수',
    badge: '필수',
    desc: '값을 한꺼번에 만들지 않고, next()로 부를 때마다 멈춘 줄에서 이어서 실행돼요.',
    code: `def fib_gen(limit):
    a, b = 0, 1
    for _ in range(limit):
        yield a
        a, b = b, a + b

g = fib_gen(5)
print("생성 직후 타입:", type(g).__name__)
first = next(g)
second = next(g)
rest = list(g)
print("처음 두 개:", first, second)
print("나머지:", rest)`,
    quiz: {
      matchLine: 9,
      occurrence: 1,
      prompt: 'g = fib_gen(5)를 실행했어요. 지금까지 fib_gen 안의 for 문은 몇 번 돌았을까요?',
      choices: [
        { label: '5번 모두 돌아서 값을 다 만들어 뒀다', correct: false },
        { label: '1번 돌아서 0을 준비해 뒀다', correct: false },
        { label: '0번! 아직 한 줄도 실행되지 않았다', correct: true },
      ],
      explain: 'yield가 들어 있는 함수를 호출하면 본문을 실행하지 않고 제너레이터 객체만 돌려줘요. 첫 번째 next(g)를 부르는 순간에 비로소 첫 줄부터 시작해요.',
    },
  },
  {
    id: 'mutable-default',
    title: '기본 인자에 리스트 넣기',
    category: '함수의 함정',
    badge: '추천',
    desc: 'def add(x, bucket=[]): 처럼 쓰면 호출할 때마다 같은 리스트에 계속 쌓여요.',
    code: `def add_item(x, bucket=[]):
    bucket.append(x)
    return bucket

r1 = add_item("사과")
r2 = add_item("바나나")
r3 = add_item("포도", [])
print("r1:", r1)
print("r2:", r2)
print("r3:", r3)
print("r1 is r2?", r1 is r2)`,
    quiz: {
      matchLine: 8,
      occurrence: 1,
      prompt: 'add_item("사과") 다음에 add_item("바나나")를 불렀어요. r1과 r2는 각각 뭐가 될까요?',
      choices: [
        { label: "r1=['사과'], r2=['바나나']", correct: false },
        { label: "r1=['사과', '바나나'], r2=['사과', '바나나']", correct: true },
        { label: "r1=['사과'], r2=['사과', '바나나']", correct: false },
      ],
      explain: '기본값 리스트 []는 함수를 부를 때마다가 아니라 def를 실행할 때 단 한 번만 만들어져요! 함수 객체의 기본값 화살표를 따라가 보면 r1과 r2가 같은 #리스트를 가리켜요.',
    },
  },
  {
    id: 'negative-divmod',
    title: '음수의 // 와 %',
    category: '숫자와 연산',
    badge: '추천',
    desc: '파이썬의 //는 0쪽 버림이 아니라 "더 작은 정수 쪽 내림"이에요.',
    code: `q1, r1 = divmod(7, 2)
q2, r2 = divmod(-7, 2)
q3, r3 = divmod(7, -2)
q4, r4 = divmod(-7, -2)

print(f"7 // 2 = {q1}, 7 % 2 = {r1}")
print(f"-7 // 2 = {q2}, -7 % 2 = {r2}")
print(f"7 // -2 = {q3}, 7 % -2 = {r3}")
print(f"-7 // -2 = {q4}, -7 % -2 = {r4}")`,
    quiz: {
      matchLine: 7,
      occurrence: 1,
      prompt: '-7 // 2 와 -7 % 2 의 결과로 맞는 것은 무엇일까요?',
      choices: [
        { label: '-3 과 -1 (0쪽으로 버림)', correct: false },
        { label: '-4 와 1 (더 작은 정수 -4로 내림)', correct: true },
        { label: '-4 와 -1', correct: false },
      ],
      explain: '파이썬은 언제나 a == (a // b) * b + (a % b)를 지키면서 -3.5를 아래(-∞ 쪽)로 내려 -4로 만들어요. 그래서 나머지는 1이 되고, 나누는 수(2)와 부호가 같아요.',
    },
  },
  {
    id: 'float-precision',
    title: '부동소수점과 짝수 반올림',
    category: '숫자와 연산',
    badge: '추천',
    desc: '0.1 + 0.2가 왜 0.3이 아닌지, 그리고 round(2.5)가 왜 2인지 직접 확인해요.',
    code: `s = 0.1 + 0.2
print("0.1 + 0.2 =", s)
print("0.3과 같을까?", s == 0.3)

print("round(0.5) =", round(0.5))
print("round(1.5) =", round(1.5))
print("round(2.5) =", round(2.5))
print("round(3.5) =", round(3.5))`,
    quiz: {
      matchLine: 3,
      occurrence: 1,
      prompt: '0.1 + 0.2 == 0.3 과 round(2.5) 는 각각 어떻게 나올까요?',
      choices: [
        { label: 'True, 그리고 3', correct: false },
        { label: 'False, 그리고 2 (가장 가까운 짝수!)', correct: true },
        { label: 'False, 그리고 3', correct: false },
      ],
      explain: '컴퓨터는 0.1과 0.2를 2진수로 정확히 적지 못해 0.30000000000000004가 나와요. 또 파이썬의 round()는 딱 중간(.5)일 때 통계적 오차를 줄이려고 짝수 쪽으로 반올림해요.',
    },
  },
  {
    id: 'linked-list',
    title: '연결 리스트 뒤집기',
    category: '노드·화살표',
    badge: '추천',
    desc: '노드들이 서로를 가리키면 자동으로 연결 리스트로 그려지고, 화살표가 반대로 뒤집혀요.',
    code: `class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

head = Node(1, Node(2, Node(3)))
prev = None
curr = head

while curr is not None:
    nxt = curr.next
    curr.next = prev
    prev = curr
    curr = nxt

head = prev
vals = []
p = head
while p is not None:
    vals.append(p.val)
    p = p.next
print("뒤집은 결과:", vals)`,
    quiz: {
      matchLine: 16,
      occurrence: 1,
      prompt: 'while 루프가 끝난 직후, 변수 curr과 prev는 무엇을 가리키고 있을까요?',
      choices: [
        { label: 'curr는 마지막 노드(3), prev는 None', correct: false },
        { label: 'curr는 None, prev는 원래 끝이던 노드(3)', correct: true },
        { label: '둘 다 원래 첫 노드(1)', correct: false },
      ],
      explain: 'curr가 None이 될 때까지 한 칸씩 앞으로 이동했기 때문에 루프가 끝나면 curr는 None이고, 한 발 뒤에 따라오던 prev가 새로운 머리 노드(3)를 가리켜요.',
    },
  },
  {
    id: 'binary-tree',
    title: '이진 탐색 트리 (BST)',
    category: '트리 구조',
    badge: '추천',
    desc: 'left/right 속성을 가진 노드를 자동으로 트리로 그려 삽입과 중위 순회를 보여줘요.',
    code: `class TreeNode:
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

def inorder(node, out):
    if node is not None:
        inorder(node.left, out)
        out.append(node.val)
        inorder(node.right, out)

root = None
for v in [5, 3, 7, 2, 4, 6]:
    root = insert(root, v)

result = []
inorder(root, result)
print("중위 순회:", result)`,
    quiz: {
      matchLine: 28,
      occurrence: 1,
      prompt: '이진 탐색 트리를 왼쪽 → 자신 → 오른쪽 순서로 중위 순회하면 뭐가 출력될까요?',
      choices: [
        { label: '[5, 3, 7, 2, 4, 6] (넣은 순서)', correct: false },
        { label: '[2, 3, 4, 5, 6, 7] (오름차순 정렬!)', correct: true },
        { label: '[2, 4, 3, 6, 7, 5] (잎부터 순서대로)', correct: false },
      ],
      explain: '이진 탐색 트리는 왼쪽에 더 작은 값, 오른쪽에 더 큰 값을 두는 규칙이라, 왼쪽 → 자신 → 오른쪽으로 읽으면 항상 오름차순으로 정렬된 결과가 나와요.',
    },
  },
  {
    id: 'try-finally',
    title: '예외·finally 와 큰 정수',
    category: '예외·정수',
    badge: '추천',
    desc: 'try 안에서 return 해도 finally가 먼저 실행되고, 파이썬 정수는 넘치지 않아요.',
    code: `log = []

def check():
    try:
        log.append("try")
        return 2 ** 100
    finally:
        log.append("finally")

big = check()
print("log:", log)
print("2**100 =", big)
print("자릿수:", len(str(big)))`,
    quiz: {
      matchLine: 11,
      occurrence: 1,
      prompt: 'try 안에 return이 있었어요! log에는 어떤 순서로 들어 있을까요?',
      choices: [
        { label: "['try'] (return했으니 finally 생략)", correct: false },
        { label: "['try', 'finally'] (반환 전에 꼭 실행!)", correct: true },
        { label: "['finally', 'try']", correct: false },
      ],
      explain: 'finally는 파일 닫기 같은 뒷정리를 보장하기 위해 return, break, 예외가 발생해도 함수를 떠나기 직전에 반드시 실행돼요. 또 파이썬 정수는 크기 제한이 없어 2**100도 정확해요!',
    },
  },
];

export function findQuizStep(trace, quiz) {
  if (!trace || !quiz) return -1;
  let hits = 0;
  for (let s = 0; s < trace.stepCount; s++) {
    if (trace.lines[s] === quiz.matchLine) {
      // Avoid counting duplicate consecutive frames on the same line unless call/return
      if (s === 0 || trace.lines[s - 1] !== quiz.matchLine) {
        hits++;
        if (hits === (quiz.occurrence || 1)) return s;
      }
    }
  }
  return -1;
}
