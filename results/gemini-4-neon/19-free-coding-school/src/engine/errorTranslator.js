// out/src/engine/errorTranslator.js
// Translates JavaScript syntax and runtime errors into beginner-friendly Korean
// with exact line hints and typo suggestions.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  const KNOWN_API_NAMES = [
    'WIDTH', 'HEIGHT', 'keys',
    'clear', 'drawPlayer', 'drawStar', 'drawMeteor', 'drawHeart',
    'drawText', 'drawCircle', 'drawRect',
    'random', 'distance', 'playSound', 'log',
    'update', 'draw', 'Math', 'Array', 'Number', 'String',
    'playerX', 'playerY', 'player', 'starX', 'starY', 'star', 'stars',
    'meteors', 'score', 'bestScore', 'lives', 'speed', 'gameOver', 'invincible'
  ];

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = new Array(n + 1);
    for (let j = 0; j <= n; j++) dp[j] = j;
    for (let i = 1; i <= m; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const temp = dp[j];
        const cost = a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1;
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
        prev = temp;
      }
    }
    return dp[n];
  }

  function extractDeclaredNames(code) {
    const names = new Set(KNOWN_API_NAMES);
    const re = /\b(?:let|const|var|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
    let m;
    while ((m = re.exec(code)) !== null) {
      names.add(m[1]);
    }
    return Array.from(names);
  }

  function findClosestName(badName, code) {
    if (!badName || badName.length < 2) return null;
    const candidates = extractDeclaredNames(code);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (c === badName) continue;
      const d = levenshtein(badName, c);
      const maxAllowed = badName.length <= 4 ? 1 : 2;
      if (d <= maxAllowed && d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  function getLineSnippet(code, line) {
    if (!line || line < 1) return '';
    const lines = code.split('\n');
    return (lines[line - 1] || '').trim();
  }

  function translateError(errInfo, code) {
    const name = errInfo.name || 'Error';
    const rawMsg = errInfo.message || '';
    let line = errInfo.line || null;
    const sourceCode = code || '';
    const totalLines = sourceCode.split('\n').length;

    if (line && line > totalLines) line = totalLines;

    // 1. Infinite loop error from loopGuard or worker watchdog
    if (name === 'InfiniteLoopError' || rawMsg.indexOf('INFINITE_LOOP') !== -1) {
      const lineHint = line
        ? line + '번째 줄 근처의 반복문이 끝없이 돌고 있어서 안전하게 멈췄어요.'
        : '코드가 너무 오래 실행되고 있어서 안전하게 멈췄어요.';
      return {
        title: '반복이 끝나지 않고 계속 돌고 있어요',
        message: lineHint + ' 반복이 언제 멈출지 정하는 조건이나 숫자가 제대로 변하고 있는지 확인해 보세요.',
        tip: '예: while (...) 조건이 언젠가 거짓(false)이 되거나, for 반복문의 숫자가 끝값에 가까워져야 해요.',
        line: line,
        raw: name + ': ' + rawMsg
      };
    }

    // 2. Stack overflow (infinite recursion)
    if (name === 'RangeError' && /call stack|recursion/i.test(rawMsg)) {
      return {
        title: '함수가 자기 자신을 끝없이 부르고 있어요',
        message: (line ? line + '번째 줄 근처에서 ' : '') + '함수가 멈추지 않고 자기 자신을 계속 호출해서 컴퓨터 메모리가 꽉 찼어요.',
        tip: '함수 안에서 자기 자신을 불렀는지, 또는 update()/draw() 안에서 서로를 끝없이 부르고 있지 않은지 살펴보세요.',
        line: line,
        raw: name + ': ' + rawMsg
      };
    }

    // 3. ReferenceError: X is not defined
    if (name === 'ReferenceError') {
      const m = rawMsg.match(/([A-Za-z_$][A-Za-z0-9_$]*)\s+is not defined/i)
        || rawMsg.match(/Can't find variable:\s*([A-Za-z_$][A-Za-z0-9_$]*)/i);
      const ident = m ? m[1] : null;
      const suggestion = ident ? findClosestName(ident, sourceCode) : null;
      const where = line ? line + '번째 줄에서 ' : '';
      let msg = ident
        ? where + '"' + ident + '"라는 이름을 아직 만든 적이 없어요.'
        : where + '아직 만들지 않은 이름을 사용했어요.';
      if (suggestion) {
        msg += ' 혹시 "' + suggestion + '"의 오타는 아닐까요?';
      }
      const tip = suggestion
        ? '대소문자도 구분해요! "' + ident + '"을(를) "' + suggestion + '"(으)로 고쳐 보세요.'
        : '철자가 맞는지, 대소문자가 다른 곳은 없는지, 또는 let으로 먼저 선언했는지 확인해 보세요.';
      return {
        title: ident ? '"' + ident + '" 이름을 찾을 수 없어요' : '알 수 없는 이름을 썼어요',
        message: msg,
        tip: tip,
        line: line,
        raw: name + ': ' + rawMsg
      };
    }

    // 4. SyntaxError
    if (name === 'SyntaxError') {
      // Check unclosed brackets/strings first for super accurate line guidance
      const unclosed = School.loopGuard ? School.loopGuard.findUnclosedSyntax(sourceCode) : null;
      if (unclosed) {
        line = unclosed.line;
        if (unclosed.kind === 'unclosed_string') {
          return {
            title: '따옴표가 닫히지 않았어요',
            message: line + '번째 줄에서 연 따옴표(' + unclosed.ch + ')의 짝이 없어요.',
            tip: '글자(문자열)는 양쪽 끝을 같은 따옴표로 감싸야 해요. 예: "점수: "',
            line: line,
            raw: name + ': ' + rawMsg
          };
        }
        if (unclosed.kind === 'unclosed_bracket') {
          const closeMap = { '(': ')', '{': '}', '[': ']' };
          return {
            title: '괄호가 닫히지 않았어요',
            message: line + '번째 줄에서 연 "' + unclosed.ch + '" 괄호와 짝이 맞는 "' + closeMap[unclosed.ch] + '"가 빠져 있어요.',
            tip: '여는 괄호와 닫는 괄호 개수가 똑같은지 세어 보세요.',
            line: line,
            raw: name + ': ' + rawMsg
          };
        }
        if (unclosed.kind === 'extra_closing') {
          return {
            title: '닫는 괄호가 하나 더 많아요',
            message: line + '번째 줄의 "' + unclosed.ch + '" 괄호와 짝이 되는 여는 괄호가 없어요.',
            tip: '실수로 괄호를 한 번 더 적지 않았는지 확인해 보세요.',
            line: line,
            raw: name + ': ' + rawMsg
          };
        }
        if (unclosed.kind === 'mismatched_bracket') {
          return {
            title: '괄호의 종류가 서로 맞지 않아요',
            message: unclosed.openLine + '번째 줄에서 "' + unclosed.expectedOpen + '"로 열었는데, ' + line + '번째 줄에서 "' + unclosed.ch + '"로 닫았어요.',
            tip: '( )는 ( )끼리, { }는 { }끼리, [ ]는 [ ]끼리 짝을 맞춰 주세요.',
            line: line,
            raw: name + ': ' + rawMsg
          };
        }
      }

      if (/already been declared/i.test(rawMsg)) {
        const m = rawMsg.match(/Identifier\s+'([^']+)'/i);
        const id = m ? m[1] : '';
        return {
          title: '같은 이름으로 변수를 두 번 만들었어요',
          message: (line ? line + '번째 줄에서 ' : '') + (id ? '"' + id + '" 변수를 ' : '변수를 ') + 'let으로 이미 만들었는데 또 만들려고 했어요.',
          tip: '처음 만들 때만 let을 쓰고, 값을 바꿀 때는 let 없이 이름만 적어요. 예: score = score + 1;',
          line: line,
          raw: name + ': ' + rawMsg
        };
      }

      if (/Unexpected end of input/i.test(rawMsg)) {
        return {
          title: '코드가 중간에 끊겨서 끝나지 않았어요',
          message: (line ? line + '번째 줄 근처까지 ' : '') + '열어 둔 중괄호({)나 소괄호(()가 닫히지 않았거나 문장이 덜 적혀 있어요.',
          tip: '맨 아래쪽에 } 나 ) 가 하나 빠져 있는지 살펴보세요.',
          line: line || totalLines,
          raw: name + ': ' + rawMsg
        };
      }

      const tokenMatch = rawMsg.match(/Unexpected token\s+['"]?([^'"]+)['"]?/i);
      const badTok = tokenMatch ? tokenMatch[1] : null;
      const snippet = getLineSnippet(sourceCode, line);
      return {
        title: '문법이 어긋난 곳이 있어요',
        message: (line ? line + '번째 줄' : '코드 어딘가') + (badTok ? '의 "' + badTok + '" 근처에서 ' : '에서 ') + '자바스크립트가 이해하지 못하는 기호나 순서가 나왔어요.',
        tip: snippet
          ? '해당 줄("' + snippet.slice(0, 48) + '")에서 괄호, 쉼표(,), 세미콜론(;), 기호 오타를 확인해 보세요.'
          : '괄호 짝이 맞는지, if 뒤에 ( )를 썼는지, 쉼표나 따옴표가 빠지지 않았는지 확인해 보세요.',
        line: line,
        raw: name + ': ' + rawMsg
      };
    }

    // 5. TypeError
    if (name === 'TypeError') {
      if (/Assignment to constant variable/i.test(rawMsg)) {
        return {
          title: 'const로 고정한 값은 바꿀 수 없어요',
          message: (line ? line + '번째 줄에서 ' : '') + 'const로 만든 변수의 값을 나중에 바꾸려고 했어요.',
          tip: '게임 중에 값이 변해야 한다면 const 대신 let으로 만들어 주세요.',
          line: line,
          raw: name + ': ' + rawMsg
        };
      }
      if (/is not a function/i.test(rawMsg)) {
        const m = rawMsg.match(/([^\s]+)\s+is not a function/i);
        const fnName = m ? m[1] : '';
        return {
          title: '함수가 아닌 것을 함수처럼 불렀어요',
          message: (line ? line + '번째 줄에서 ' : '') + (fnName ? '"' + fnName + '" 뒤에 ()를 붙였지만, ' : '') + '실행할 수 있는 함수가 아니에요.',
          tip: '함수 이름 철자가 맞는지, 변수 이름과 함수 이름이 겹치지 않았는지 확인해 보세요.',
          line: line,
          raw: name + ': ' + rawMsg
        };
      }
      if (/Cannot read propert|undefined is not an object|null is not an object/i.test(rawMsg)) {
        const m = rawMsg.match(/reading\s+'([^']+)'/i);
        const prop = m ? m[1] : '';
        return {
          title: '비어 있는 값에서 정보를 꺼내려 했어요',
          message: (line ? line + '번째 줄에서 ' : '') + '아직 값이 들어있지 않은(undefined) 대상에서 ' + (prop ? '".' + prop + '"을(를) ' : '속성을 ') + '읽으려고 했어요.',
          tip: '배열 인덱스가 범위를 넘지 않았는지(i < meteors.length), 객체 이름에 오타가 없는지 확인해 보세요.',
          line: line,
          raw: name + ': ' + rawMsg
        };
      }
      if (/Cannot set propert/i.test(rawMsg)) {
        return {
          title: '비어 있는 대상에 값을 넣으려 했어요',
          message: (line ? line + '번째 줄에서 ' : '') + '객체가 아직 만들어지지 않았거나 배열 범위를 벗어난 칸에 값을 넣으려 했어요.',
          tip: '객체가 { ... }로 잘 만들어졌는지, 반복문 조건이 i < 배열.length인지 확인해 보세요.',
          line: line,
          raw: name + ': ' + rawMsg
        };
      }
      return {
        title: '값의 종류(타입)가 맞지 않아요',
        message: (line ? line + '번째 줄에서 ' : '') + '숫자, 글자, 객체, 배열 중 기대한 것과 다른 종류의 값을 사용했어요.',
        tip: '값이 비어 있지 않은지, 괄호나 점(.)을 올바른 대상에 썼는지 확인해 보세요.',
        line: line,
        raw: name + ': ' + rawMsg
      };
    }

    // 6. Security/network blocked message
    if (name === 'SecurityError' || /network|외부/i.test(rawMsg)) {
      return {
        title: '연습 공간에서는 외부 통신을 쓸 수 없어요',
        message: '이 편집기는 인터넷 없이도 안전하게 돌아가도록 격리되어 있어요.',
        tip: '게임 만들기에 필요한 그림과 소리 명령어는 모두 기본으로 준비되어 있어요.',
        line: line,
        raw: name + ': ' + rawMsg
      };
    }

    return {
      title: '코드를 실행하다가 문제가 생겼어요',
      message: (line ? line + '번째 줄을 봐주세요. ' : '') + (rawMsg || '예상치 못한 오류가 발생했어요.'),
      tip: '방금 고친 줄을 다시 한 번 천천히 읽어 보세요.',
      line: line,
      raw: name + ': ' + rawMsg
    };
  }

  School.errorTranslator = {
    translateError,
    findClosestName
  };
})(typeof self !== 'undefined' ? self : window);
