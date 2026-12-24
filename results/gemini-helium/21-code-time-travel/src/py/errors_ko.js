// Beginner-friendly Korean explanations for Python runtime & syntax errors

export function explainPythonError(pyType, msg, line) {
  const m = String(msg || '');
  const where = line ? `${line}번째 줄` : '이 위치';
  switch (pyType) {
    case 'IndexError':
      return {
        title: '인덱스가 범위를 벗어났어요',
        summary: `${where}에서 리스트·문자열·튜플의 길이보다 크거나 너무 작은 번호로 꺼내려 했어요.`,
        tip: '길이가 N이면 번호는 0부터 N-1까지(거꾸로는 -1부터 -N까지)만 쓸 수 있어요. len(...) 값을 먼저 확인해 보세요.',
      };
    case 'KeyError':
      return {
        title: '딕셔너리에 없는 키를 찾았어요',
        summary: `${where}에서 딕셔너리에 들어 있지 않은 키(${m})를 꺼내려 했어요.`,
        tip: '키가 없을 수도 있을 때는 d.get(키, 기본값)이나 `if 키 in d:`로 먼저 확인하면 안전해요.',
      };
    case 'NameError': {
      const match = m.match(/name '([^']+)'/);
      const name = match ? match[1] : '';
      return {
        title: `이름 '${name}'을(를) 찾을 수 없어요`,
        summary: `${where}에서 아직 만들지 않은 변수나 함수를 썼거나 오타가 있을 수 있어요.`,
        tip: '철자·대소문자가 정확한지, 값을 먼저 대입했는지 확인해 보세요.',
      };
    }
    case 'UnboundLocalError': {
      const match = m.match(/local variable '([^']+)'/);
      const name = match ? match[1] : '';
      return {
        title: `지역 변수 '${name}'에 값이 아직 없어요`,
        summary: `함수 안에서 '${name}'에 값을 대입하는 코드가 있으면, 파이썬은 함수 전체에서 '${name}'을 지역 변수로 취급해요.`,
        tip: '바깥 변수를 고치려면 `global` 또는 `nonlocal`을 쓰고, 읽기만 할 때는 함수 안에서 같은 이름에 대입하지 마세요.',
      };
    }
    case 'ZeroDivisionError':
      return {
        title: '0으로 나눌 수 없어요',
        summary: `${where}에서 나누기(/, //, %)의 오른쪽 값이 0이 되었어요.`,
        tip: '나누기 전에 분모가 0인지 `if b != 0:`으로 확인해 보세요.',
      };
    case 'TypeError':
      if (m.includes('not subscriptable')) {
        return {
          title: '인덱스 []를 붙일 수 없는 값이에요',
          summary: `정수나 None처럼 안의 칸을 꺼낼 수 없는 값에 []를 붙였어요.`,
          tip: '변수가 리스트·문자열·딕셔너리인지, 혹시 함수가 return을 빠져먹어 None을 돌려주지 않았는지 확인해 보세요.',
        };
      }
      if (m.includes('not callable')) {
        return {
          title: '함수처럼 호출할 수 없는 값이에요',
          summary: `숫자나 리스트 같은 값 뒤에 ()를 붙여 부르려 했어요.`,
          tip: '혹시 함수 이름과 같은 이름의 변수로 덮어쓰지 않았는지 힙 그림에서 확인해 보세요.',
        };
      }
      if (m.includes('unhashable')) {
        return {
          title: '바뀔 수 있는 값은 키나 집합에 못 넣어요',
          summary: `리스트·딕셔너리·집합처럼 나중에 내용이 바뀔 수 있는 객체는 딕셔너리 키나 set 원소로 쓸 수 없어요.`,
          tip: '대신 바꿀 수 없는 tuple이나 문자열을 사용해 보세요.',
        };
      }
      if (m.includes('item assignment')) {
        return {
          title: '한 번 만들면 못 바꾸는 값이에요',
          summary: `문자열이나 튜플은 안의 한 칸을 직접 바꿀 수 없어요.`,
          tip: '새 문자열/튜플을 만들거나, 바꿔야 하면 리스트를 써 보세요.',
        };
      }
      return {
        title: '자료형이 서로 맞지 않아요',
        summary: `${where}에서 이 자료형에는 할 수 없는 연산이나 함수 호출을 했어요. (${m})`,
        tip: '예: 문자열과 숫자를 +로 더할 때는 str(숫자) 또는 int(문자열)로 맞춰 주세요.',
      };
    case 'ValueError':
      return {
        title: '자료형은 맞지만 값이 이상해요',
        summary: `${where}에서 함수나 연산이 받아들일 수 없는 값을 넘겼어요. (${m})`,
        tip: '예: int("abc")처럼 숫자로 바꿀 수 없는 문자열이거나, unpacking할 때 왼쪽·오른쪽 개수가 다를 때 발생해요.',
      };
    case 'AttributeError':
      return {
        title: '그런 속성이나 메서드가 없어요',
        summary: `${where}에서 객체가 가지고 있지 않은 이름(.something)을 찾았어요. (${m})`,
        tip: '메서드 이름 오타인지, 변수가 None이 아닌지 확인해 보세요.',
      };
    case 'RecursionError':
      return {
        title: '재귀 호출이 너무 깊어졌어요',
        summary: `함수가 자기 자신을 끝없이 부르다가 스택 한도에 닿았어요.`,
        tip: '언젠가 멈추는 종료 조건(기저 조건)이 있는지, 호출할 때마다 문제가 작아지는지 호출 스택을 되감아 보세요.',
      };
    case 'IndentationError':
    case 'TabError':
      return {
        title: '들여쓰기가 맞지 않아요',
        summary: `파이썬은 줄 앞의 공백 개수로 코드 블록을 구분해요. ${where}의 들여쓰기를 확인해 보세요.`,
        tip: '보통 공백 4칸을 일정하게 쓰고, 콜론(:) 다음 줄은 한 단계 안쪽으로 들여써 주세요.',
      };
    case 'SyntaxError':
      return {
        title: '문법이 올바르지 않아요',
        summary: `${where}에서 파이썬이 이해할 수 없는 표현이 있어요. (${m})`,
        tip: '괄호 짝, 따옴표 닫힘, `if/for/def/class` 뒤 콜론(:), 비교 연산자 `==`와 대입 `=` 혼동을 확인해 보세요.',
      };
    case 'AssertionError':
      return {
        title: 'assert 확인이 실패했어요',
        summary: `${where}의 조건이 거짓(False)이 되었어요. (${m || '조건 불일치'})`,
        tip: '예상과 실제 값이 언제부터 달라졌는지 변수를 클릭해 마지막으로 바뀐 순간으로 점프해 보세요.',
      };
    case 'StopIteration':
      return {
        title: '꺼낼 값이 더 이상 없어요',
        summary: `제너레이터나 이터레이터의 끝에서 next()를 한 번 더 호출했어요.`,
        tip: 'next(gen, 기본값)처럼 기본값을 주거나 `for`문으로 꺼내면 자동으로 멈춰요.',
      };
    case 'OverflowError':
      return {
        title: '숫자가 float로 표현하기엔 너무 커요',
        summary: `파이썬 정수는 크기 제한이 없지만, 소수(float)는 표현할 수 있는 최댓값이 있어요.`,
        tip: '큰 정수 계산은 `/` 대신 `//` 같은 정수 연산을 유지해 보세요.',
      };
    case 'ModuleNotFoundError':
    case 'ImportError':
      return {
        title: '이 모듈은 지원하지 않아요',
        summary: `${where}에서 불러오려는 모듈이 내장 미니 표준 라이브러리에 없어요. (${m})`,
        tip: '이 교실에서는 math, collections(deque, Counter, defaultdict), copy, heapq 등을 지원해요.',
      };
    default:
      return {
        title: `${pyType} 예외가 발생했어요`,
        summary: `${where}에서 문제가 생겼어요: ${m}`,
        tip: '타임라인을 한 스텝씩 뒤로 돌려 원인이 된 변수의 값을 확인해 보세요.',
      };
  }
}
