// quiz points refer to the print statement, before its output becomes visible.
globalThis.LESSONS = [
  {title:'재귀 호출',topic:'팩토리얼과 호출 스택',quiz:9,answer:1,options:['10','24','120'],why:'가장 안쪽에서 1을 반환하면 기다리던 함수들이 2, 3, 4를 차례로 곱해요.',code:`def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)


result = factorial(4)
print("4!의 값은?")
print(result)`},
  {title:'얕은 복사',topic:'리스트가 공유하는 값',quiz:7,answer:2,options:['[[1, 2], [3, 4]]','[[9, 2], [0, 0]]','[[9, 2], [3, 4]]'],why:'바깥 리스트만 복사했어요. 첫 번째 줄은 여전히 공유하고, 두 번째 줄은 새 리스트로 교체했어요.',code:`original = [[1, 2], [3, 4]]
copied = original.copy()

copied[0][0] = 9
copied[1] = [0, 0]

print(original)
print(copied)`},
  {title:'버블 정렬',topic:'두 값의 위치 바꾸기',quiz:10,answer:0,options:['[3, 5, 4, 2, 7, 1, 8]','[1, 2, 3, 4, 5, 7, 8]','[5, 3, 8, 4, 2, 7, 1]'],why:'첫 번째 반복에서는 가장 큰 값 8만 맨 끝에 자리를 잡아요. 함수 안의 arr와 바깥의 numbers는 같은 리스트예요.',code:`def bubble_sort(arr):
    n = len(arr)
    for i in range(n - 1):
        for j in range(n - i - 1):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = (
                    arr[j + 1], arr[j]
                )
        if i == 0:
            print(arr)


numbers = [5, 3, 8, 4, 2, 7, 1]
print("정렬 전", numbers)
bubble_sort(numbers)
print("정렬 후", numbers)`},
  {title:'너비 우선 탐색',topic:'큐와 방문 순서',quiz:14,answer:1,options:['A B D C','A B C D','D C B A'],why:'큐의 맨 앞에서 꺼내므로 B가 추가한 D보다 먼저 들어온 C를 먼저 방문해요.',code:`graph = {"A": ["B", "C"],
         "B": ["D"],
         "C": [], "D": []}
queue = ["A"]
visited = []

while queue:
    node = queue.pop(0)
    if node not in visited:
        visited.append(node)
        queue.extend(graph[node])

print("방문 순서")
print(" ".join(visited))`},
  {title:'클로저',topic:'늦은 바인딩',quiz:7,answer:2,options:['[0, 1, 2]','[1, 2, 3]','[2, 2, 2]'],why:'함수는 호출될 때 i를 읽어요. 반복을 마친 뒤 세 함수가 모두 같은 i의 마지막 값 2를 봐요.',code:`def make_functions():
    return [lambda: i for i in range(3)]


funcs = make_functions()
values = [f() for f in funcs]
print(values)`},
  {title:'제너레이터',topic:'멈춘 자리에서 다시 시작하기',quiz:10,answer:0,options:['[1, 4, 9]','[0, 1, 4, 9]','[1, 2, 3]'],why:'next()가 첫 번째 값 0을 꺼냈어요. 다음 반복은 멈췄던 yield 다음부터 이어져요.',code:`def squares(n):
    for i in range(n):
        yield i * i


gen = squares(4)
first = next(gen)
print(first)

print(list(gen))`},
  {title:'기본 인자',topic:'호출 사이에 남는 리스트',quiz:10,answer:1,options:['[2]','[1, 2]','[]'],why:'기본 인자 []는 함수를 정의할 때 한 번 만들어요. 두 번째 호출도 같은 리스트를 써요.',code:`def collect(value, items=[]):
    items.append(value)
    return items


first = collect(1)
print(first)

second = collect(2)
print(second)`},
  {title:'음수 나눗셈',topic:'몫과 나머지의 부호',quiz:6,answer:2,options:['-2 -1','-2 1','-3 2'],why:'//는 음의 무한대 방향으로 내림해요. -7 = 3 × (-3) + 2이므로 나머지는 2예요.',code:`a, b = -7, 3

quotient = a // b
remainder = a % b

print(quotient, remainder)`},
  {title:'연결 리스트',topic:'노드 사이의 참조',quiz:13,answer:0,options:['30','20','10'],why:'first.next와 second가 같은 노드를 가리켜요. second.next를 따라가면 값 30이 나와요.',code:`class Node:
    def __init__(self, value):
        self.value = value
        self.next = None


first = Node(10)
second = Node(20)
third = Node(30)
first.next = second
second.next = third

print(first.next.next.value)`},
  {title:'이진 트리',topic:'자식 노드와 재귀',quiz:17,answer:1,options:['4','7','3'],why:'루트 4에 왼쪽 자식 1과 오른쪽 자식 2를 더해요. 빈 노드는 합에 0을 더해요.',code:`class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

def total(node):
    if node is None:
        return 0
    return (node.value + total(node.left)
            + total(node.right))


root = Node(4)
root.left = Node(1)
root.right = Node(2)
print(total(root))`},
  {title:'예외 처리',topic:'반환 전에 실행되는 finally',quiz:7,answer:0,options:['정리','0','나눌 수 없어요'],why:'except에서 0을 반환하기 직전에 finally부터 실행해요. 함수가 끝난 다음 바깥 print가 0을 출력해요.',code:`def divide(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return 0
    finally:
        print("정리")


print(divide(5, 0))`},
  {title:'상속과 메서드',topic:'super()와 오버라이딩',quiz:13,answer:2,options:['안녕','파이썬','안녕, 파이썬'],why:'Child의 greet이 부모 메서드로 인사말을 얻은 뒤 이름을 이어 붙여요.',code:`class Parent:
    def greet(self):
        return "안녕"


class Child(Parent):
    def greet(self):
        word = super().greet()
        return f"{word}, 파이썬"


child = Child()
print(child.greet())`}
]

