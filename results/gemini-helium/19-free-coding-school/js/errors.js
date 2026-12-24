/* 초보자를 위한 친절한 한국어 에러 번역기 + 줄 번호 찾기 도우미 */
(function (global) {
  'use strict';

  function findFirstLoopLine(code) {
    var lines = String(code || '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].replace(/\/\/.*$/, '');
      if (/\b(while|for)\s*\(/.test(trimmed)) {
        return i + 1;
      }
    }
    return null;
  }

  function scanCommonSyntaxIssues(code) {
    var lines = String(code || '').split('\n');
    var stack = [];
    var inBlockComment = false;
    var pairs = { '(': ')', '{': '}', '[': ']' };
    var openers = { ')': '(', '}': '{', ']': '[' };

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var inSingle = false;
      var inDouble = false;
      var inTemplate = false;
      var lineNum = i + 1;

      for (var j = 0; j < line.length; j++) {
        var ch = line[j];
        var next = line[j + 1];

        if (inBlockComment) {
          if (ch === '*' && next === '/') {
            inBlockComment = false;
            j++;
          }
          continue;
        }
        if (inSingle) {
          if (ch === '\\') { j++; continue; }
          if (ch === "'") inSingle = false;
          continue;
        }
        if (inDouble) {
          if (ch === '\\') { j++; continue; }
          if (ch === '"') inDouble = false;
          continue;
        }
        if (inTemplate) {
          if (ch === '\\') { j++; continue; }
          if (ch === '`') inTemplate = false;
          continue;
        }

        if (ch === '/' && next === '/') break;
        if (ch === '/' && next === '*') {
          inBlockComment = true;
          j++;
          continue;
        }
        if (ch === "'") { inSingle = true; continue; }
        if (ch === '"') { inDouble = true; continue; }
        if (ch === '`') { inTemplate = true; continue; }

        if (pairs[ch]) {
          stack.push({ ch: ch, line: lineNum });
        } else if (openers[ch]) {
          var last = stack[stack.length - 1];
          if (!last) {
            return {
              line: lineNum,
              hint: lineNum + '번째 줄에 짝이 없는 닫는 괄호 ' + ch + ' 가 있어요. 필요 없는 괄호를 지우거나 여는 괄호 ' + openers[ch] + ' 를 추가해 보세요.'
            };
          }
          if (last.ch !== openers[ch]) {
            return {
              line: lineNum,
              hint: last.line + '번째 줄에서 연 ' + last.ch + ' 와 ' + lineNum + '번째 줄의 ' + ch + ' 짝이 맞지 않아요.'
            };
          }
          stack.pop();
        }
      }

      if (inSingle || inDouble) {
        var q = inSingle ? "'" : '"';
        return {
          line: lineNum,
          hint: lineNum + '번째 줄에서 연 따옴표 ' + q + ' 를 같은 줄에서 닫지 않았어요.'
        };
      }
    }

    if (stack.length > 0) {
      var unclosed = stack[stack.length - 1];
      return {
        line: unclosed.line,
        hint: unclosed.line + '번째 줄에서 연 괄호 ' + unclosed.ch + ' 를 닫는 ' + pairs[unclosed.ch] + ' 가 빠져 있어요.'
      };
    }

    // if (x = 5) 같은 흔한 실수 안내
    for (var k = 0; k < lines.length; k++) {
      var stripped = lines[k].replace(/\/\/.*$/, '');
      if (/\bif\s*\([^=<>!]*[^=<>!]=[^=][^)]*\)/.test(stripped)) {
        return {
          line: k + 1,
          hint: (k + 1) + '번째 줄 if 괄호 안에 = 가 하나만 있어요. 값을 "비교"할 때는 == 대신 === 를 써야 해요!'
        };
      }
    }
    return null;
  }

  function findIdentifierLine(code, name) {
    if (!name) return null;
    var lines = String(code || '').split('\n');
    var re = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
    for (var i = 0; i < lines.length; i++) {
      var noComment = lines[i].replace(/\/\/.*$/, '');
      if (re.test(noComment)) return i + 1;
    }
    return null;
  }

  function translate(raw, code) {
    var name = (raw && raw.name) || 'Error';
    var msg = (raw && raw.message) || String(raw || '');
    var line = raw && typeof raw.line === 'number' && raw.line > 0 ? raw.line : null;

    if (name === 'TimeoutError' || raw && raw.type === 'timeout') {
      var loopLine = findFirstLoopLine(code);
      return {
        title: '코드가 멈추지 않고 계속 돌아가서 안전하게 중단했어요',
        message: 'while이나 for 같은 반복문이 끝나는 조건을 못 만나면 컴퓨터가 같은 일만 끝없이 하게 돼요. ' +
          (loopLine ? loopLine + '번째 줄 근처의 반복 조건이 언젠가 거짓(false)이 되는지 살펴보세요.' : '반복 조건 안에서 값이 바뀌는지 확인해 보세요.'),
        tip: '반복문 안에서 변수를 줄이거나 늘리는 줄(예: i = i + 1)이 빠지지 않았는지 확인해 보세요.',
        line: loopLine,
        raw: msg
      };
    }

    var scan = scanCommonSyntaxIssues(code);

    if (name === 'ReferenceError') {
      var notDef = msg.match(/([\w$]+)\s+is not defined/);
      var beforeInit = msg.match(/Cannot access '([\w$]+)' before initialization/);
      if (notDef) {
        var ident = notDef[1];
        if (!line) line = findIdentifierLine(code, ident);
        return {
          title: "'" + ident + "'(이)라는 이름을 아직 몰라요",
          message: "컴퓨터가 '" + ident + "'을(를) 찾았지만 만든 적이 없어요. 철자(대소문자)가 틀렸거나, let " + ident + " = ... 로 먼저 만들지 않았을 수 있어요.",
          tip: '한글·영문 철자와 대소문자를 위쪽 선언과 똑같이 맞춰 보세요. (예: starX 와 starx 는 다른 이름이에요!)',
          line: line,
          raw: name + ': ' + msg
        };
      }
      if (beforeInit) {
        var bi = beforeInit[1];
        if (!line) line = findIdentifierLine(code, bi);
        return {
          title: "'" + bi + "'을(를) 만들기 전에 먼저 썼어요",
          message: "'" + bi + "'을(를) let으로 만드는 줄보다 위에서 사용했어요. 만드는 줄이 먼저 나오게 순서를 바꿔 주세요.",
          tip: '코드는 보통 위에서 아래로 읽혀요.',
          line: line,
          raw: name + ': ' + msg
        };
      }
    }

    if (name === 'SyntaxError') {
      var finalLine = line || (scan && scan.line) || null;
      var body;
      if (scan && scan.hint) {
        body = scan.hint;
      } else if (/Unexpected token/.test(msg)) {
        body = '예상하지 못한 기호나 글자가 나왔어요. 쉼표(,), 세미콜론(;), 괄호 (), {} 짝이 하나 빠졌거나 하나 더 들어갔을 가능성이 커요.';
      } else if (/Unexpected end of input/.test(msg)) {
        body = '코드가 중간에 뚝 끊긴 것처럼 보여요. 맨 아래에 닫는 중괄호 } 나 괄호 ) 가 하나 빠지지 않았는지 확인해 보세요.';
      } else if (/Invalid or unexpected token/.test(msg)) {
        body = '따옴표가 닫히지 않았거나, 코드에 쓸 수 없는 특수문자(전각 기호 등)가 들어간 것 같아요.';
      } else if (/Identifier .* has already been declared/.test(msg)) {
        var dup = msg.match(/Identifier '([\w$]+)'/);
        var dName = dup ? dup[1] : '변수';
        body = "'" + dName + "'(이)라는 이름을 let으로 두 번 만들었어요. 이미 만든 값을 바꿀 때는 let을 빼고 " + dName + ' = ... 만 써 주세요.';
      } else {
        body = '문장 모양(문법)에 작은 오타가 있어서 컴퓨터가 읽기 시작하기 전에 멈췄어요.';
      }
      return {
        title: '코드 문장에 오타나 빠진 기호가 있어요',
        message: body,
        tip: finalLine ? finalLine + '번째 줄과 바로 위 줄을 천천히 비교해 보세요.' : '방금 고친 줄의 괄호, 쉼표, 따옴표를 확인해 보세요.',
        line: finalLine,
        raw: name + ': ' + msg
      };
    }

    if (name === 'TypeError') {
      var readNull = msg.match(/Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '([\w$]+)'\))?/);
      if (readNull) {
        var what = readNull[2] ? '.' + readNull[2] : '안쪽 값';
        return {
          title: '아직 비어 있는 값에서 ' + what + ' 을(를) 꺼내려 했어요',
          message: '값이 없는데(undefined 또는 null) 그 안의 속성을 읽으려 해서 멈췄어요. 배열 번호(i)가 목록 길이보다 커지지 않았는지, 객체 이름을 맞게 썼는지 살펴보세요.',
          tip: '반복문 조건이 i < stars.length 인지 확인해 보세요. (<= 를 쓰면 마지막에 빈 칸을 읽어요!)',
          line: line,
          raw: name + ': ' + msg
        };
      }
      var notFn = msg.match(/([\w$.]+)\s+is not a function/);
      if (notFn) {
        return {
          title: "'" + notFn[1] + "' 은(는) 실행할 수 있는 함수가 아니에요",
          message: '함수 이름 뒤에 괄호 () 를 붙였지만, 이름이 틀렸거나 숫자·글자 변수와 이름이 겹친 것 같아요.',
          tip: 'circle, rect, text, clear, key, sound, random 철자를 다시 확인해 보세요.',
          line: line,
          raw: name + ': ' + msg
        };
      }
      if (/Assignment to constant variable/.test(msg)) {
        return {
          title: 'const로 만든 값은 나중에 바꿀 수 없어요',
          message: '값이 바뀌어야 하는 변수라면 const 대신 let 으로 선언해 주세요.',
          tip: '예: const x = 40; → let x = 40;',
          line: line,
          raw: name + ': ' + msg
        };
      }
    }

    if (name === 'RangeError') {
      if (/Maximum call stack/.test(msg)) {
        return {
          title: '함수가 자기 자신을 끝없이 부르고 있어요',
          message: 'update() 안에서 update()를 부르거나, 함수가 멈출 조건 없이 계속 자기 자신을 호출하면 저장 공간이 가득 차서 멈춰요.',
          tip: '함수 이름을 잘못 써서 자기 자신을 부르고 있지 않은지 확인해 보세요.',
          line: line,
          raw: name + ': ' + msg
        };
      }
    }

    return {
      title: '실행 중 문제가 생겼어요',
      message: (line ? line + '번째 줄을 실행하다가 멈췄어요. ' : '') + '아래 원문 메시지를 함께 참고해 보세요.',
      tip: '방금 바꾼 한 줄을 먼저 되돌려 보며 원인을 좁혀 보세요.',
      line: line,
      raw: name + ': ' + msg
    };
  }

  global.FCSErrors = {
    translate: translate,
    scanCommonSyntaxIssues: scanCommonSyntaxIssues,
    findFirstLoopLine: findFirstLoopLine
  };
})(window);
