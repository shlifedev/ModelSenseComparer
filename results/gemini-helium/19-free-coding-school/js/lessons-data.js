/* 모두의 코딩 공책 — 14강 연속 커리큘럼 ('별똥별 줍기')
 * 원칙:
 * 1) 모든 레슨은 바로 앞 레슨에서 만든 게임을 이어서 고칩니다.
 * 2) 개념의 이름을 먼저 정의하지 않고, 문제와 필요를 먼저 겪은 뒤 이름을 붙입니다.
 * 3) 채점은 정답 문자열이 아니라, 격리된 Worker에서 실제 화면 출력과 입력 반응(동작)으로 검사합니다.
 */
(function (global) {
  'use strict';

  var LESSONS = [
    /* ======================== 1강 ======================== */
    {
      id: 1,
      part: '움직임',
      title: '일단 움직여 보기',
      shortTitle: '움직이기',
      goal: '멈춰 있는 노란 별지기를 오른쪽으로 움직이게 해요.',
      minutes: '3분',
      experience: [
        '오른쪽 화면을 보세요. 어두운 밤하늘에 노란 동그라미(별지기)가 하나 떠 있어요. 그런데 실행을 눌러도 꼼짝도 하지 않아요.',
        '코드의 6번째 줄을 보면 `x = x + 0;`이라고 적혀 있어요. 매 순간 지금 자리(`x`)에 0을 더하고 있으니, 아무리 시간이 지나도 계속 같은 곳에 서 있는 셈이에요.'
      ],
      challenge: '6번째 줄의 `0`을 `2`나 `3` 같은 양수로 바꾼 뒤 실행 버튼을 눌러 보세요. 별지기가 오른쪽으로 미끄러지듯 움직이면 성공이에요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 변수 (Variable)',
        body: '별지기가 어느 자리에 있는지 기억해야 다음 순간에 조금 옮길 수 있었죠? 이렇게 바뀌는 숫자를 이름으로 기억해 두는 것을 변수라고 불러요. `let x = 40;`은 "x라는 이름으로 40을 기억해 줘"라는 뜻이고, `x = x + 2;`는 수학의 방정식이 아니라 "지금 x 값에 2를 더해서 x에 새로 기억시켜 줘"라는 뜻이에요.'
      },
      nextSpark: '잠깐, 계속 지켜보면 별지기가 오른쪽 벽 밖으로 쓱 사라져 버리네요. 다음 레슨에서 붙잡아 둘까요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '매 순간 0을 더하면 자리가 바뀌지 않아요. 오른쪽으로 가려면 지금의 `x`에 어떤 숫자를 더해야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '화면 왼쪽 끝이 `x = 0`이고, 오른쪽으로 갈수록 `x` 숫자가 커져요. `update()` 안의 덧셈 숫자만 바꿔 주면 돼요.' },
        { label: '3단계 · 일부 코드', body: '```js\nfunction update() {\n  x = x + 2;\n}\n```' },
        { label: '4단계 · 해설', body: '`update()`는 1초에 60번씩 불려요. 그 안에서 `x = x + 2;`라고 쓰면 1초에 120만큼 오른쪽으로 이동해요. 숫자를 `5`로 키우면 더 빠르고, `-2`로 바꾸면 왼쪽으로 가요.' }
      ],
      checklist: ['실행 후 별지기가 처음보다 오른쪽으로 이동해요'],
      starterCode: [
        'let x = 40;',
        'let y = 140;',
        '',
        'function update() {',
        '  // 아래 0을 2나 3 같은 숫자로 바꿔 보세요',
        '  x = x + 0;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 40;',
        'let y = 140;',
        '',
        'function update() {',
        '  x = x + 2;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 30;',
        'let py = 120;',
        'function update() {',
        '  px += 3.5;',
        '}',
        'function draw() {',
        "  clear('#111d24');",
        "  rect(px, py, 28, 28, '#7dd3fc');",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 40;',
        'let y = 140;',
        '',
        'function update() {',
        '  x + 2;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongNote: 'x + 2만 쓰고 `x = `로 다시 저장하지 않아서 제자리에 멈춰 있어요.',
      test: function (makeSim) {
        var sim = makeSim(1);
        if (!sim.ok) return { compileError: sim.error };
        var start = sim.shapes();
        if (!start.length) {
          return { passed: false, summary: '화면에 그려진 도형이 없어요.', checks: [{ label: '별지기 그리기', pass: false, detail: 'circle()이나 rect()로 주인공을 그려 주세요.' }] };
        }
        var p0 = start[0];
        var res = sim.step(35, []);
        if (!res.ok) return { compileError: res.error };
        var after = sim.shapes();
        var moved = false;
        var dx = 0;
        if (after.length) {
          dx = after[0].x - p0.x;
          moved = dx > 12;
        }
        return {
          passed: moved,
          summary: moved ? '별지기가 오른쪽으로 ' + Math.round(dx) + '만큼 시원하게 움직였어요!' : '별지기가 아직 오른쪽으로 움직이지 않았어요. (이동량: ' + Math.round(dx) + ')',
          checks: [
            { label: '도형이 화면에 그려짐', pass: true, detail: start.length + '개 확인' },
            { label: '35프레임 뒤 오른쪽으로 이동', pass: moved, detail: 'x 변화량: ' + Math.round(dx) }
          ]
        };
      }
    },

    /* ======================== 2강 ======================== */
    {
      id: 2,
      part: '움직임',
      title: '화면 밖으로 도망치지 않게',
      shortTitle: '벽 안쪽 지키기',
      goal: '오른쪽 끝을 뚫고 사라지는 별지기를 화면 안에 붙잡아 둬요.',
      minutes: '4분',
      experience: [
        '방금 만든 코드가 잘 움직이죠? 그런데 3초만 가만히 보고 있으면 별지기가 오른쪽 끝(`x = 400`)을 지나 흔적도 없이 사라져 버려요.',
        '컴퓨터는 우리가 시키지 않은 일은 알아서 챙겨 주지 않아요. `x`에 계속 3을 더하라고 했으니 `403, 406, 1000...`까지 묵묵히 가 버리는 거예요. "만약 오른쪽 끝에 닿았다면?" 하고 말릴 규칙이 필요해요.'
      ],
      challenge: '`update()` 안에서 `x`가 화면 끝(`WIDTH - 16`, 즉 `384`)보다 커졌는지 확인하고, 거기서 멈추거나 반대쪽으로 되돌아오거나 왼쪽 끝으로 돌아오게 만들어 보세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 조건문 (if)',
        body: '특정 상황일 때만 코드를 실행하게 하는 문장을 조건문이라고 해요. `if (x > WIDTH - 16)`의 괄호 안 질문이 참일 때만 `{ ... }` 안의 명령을 실행해요. 덕분에 평범할 때는 쭉 달리다가, 벽에 닿는 순간에만 멈추거나 방향을 바꿀 수 있어요.'
      },
      nextSpark: '이제 벽 안을 오가는 살아 있는 동그라미가 됐어요. 그런데 내가 원할 때 왼쪽, 오른쪽으로 움직이게 하고 싶어지지 않나요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '별지기가 화면 오른쪽 끝에 닿았다는 걸 숫자 `x`와 `WIDTH`로 어떻게 알 수 있을까요?' },
        { label: '2단계 · 방향 잡기', body: '별지기의 반지름이 `16`이니, 중심 `x`가 `WIDTH - 16`보다 크면 벽에 닿은 거예요. 그때 `x = WIDTH - 16;`으로 멈추거나, 속도 `speed`에 `-1`을 곱해 튕기게 해 보세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (x > WIDTH - 16) {\n  x = WIDTH - 16;\n}\n```' },
        { label: '4단계 · 해설', body: '`let speed = 3;`을 만들어 `x = x + speed;`라고 쓰고, `if (x > WIDTH - 16 || x < 16) { speed = -speed; }`로 바꾸면 양쪽 벽을 핑퐁처럼 튕겨 다녀요! 멈추기, 튕기기, 반대편에서 다시 나오기 모두 통과예요.' }
      ],
      checklist: ['처음에는 활발히 움직여요', '시간이 오래 지나도 화면 가로 범위 안에 남아 있어요'],
      starterCode: [
        'let x = 40;',
        'let y = 140;',
        '',
        'function update() {',
        '  x = x + 3;',
        '  // 오른쪽 벽(WIDTH - 16)을 지나면 어떻게 하면 좋을까요?',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 40;',
        'let y = 140;',
        'let speed = 3;',
        '',
        'function update() {',
        '  x = x + speed;',
        '  if (x > WIDTH - 16 || x < 16) {',
        '    speed = -speed;',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      altSolution: [
        'let x = 40;',
        'let y = 140;',
        'function update() {',
        '  x = x + 3;',
        '  if (x > WIDTH - 16) {',
        '    x = WIDTH - 16;',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 40;',
        'let y = 140;',
        '',
        'function update() {',
        '  x = x + 3;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongNote: '벽을 검사하는 if문이 없어서 별지기가 오른쪽 화면 밖으로 사라졌어요.',
      test: function (makeSim, _dp, _isp, W) {
        var sim = makeSim(2);
        if (!sim.ok) return { compileError: sim.error };
        var s0 = sim.shapes();
        if (!s0.length) return { passed: false, summary: '도형이 보이지 않아요.', checks: [{ label: '도형 존재', pass: false, detail: 'circle/rect 없음' }] };
        var x0 = s0[0].x;
        var step1 = sim.step(35, []);
        if (!step1.ok) return { compileError: step1.error };
        var s1 = sim.shapes();
        var moved = s1.length && Math.abs(s1[0].x - x0) > 25;

        var inside = true;
        var outX = null;
        for (var i = 0; i < 240; i++) {
          var st = sim.step(1, []);
          if (!st.ok) return { compileError: st.error };
          var cur = sim.shapes();
          if (!cur.length || cur[0].x < -6 || cur[0].x > W + 6) {
            inside = false;
            outX = cur.length ? Math.round(cur[0].x) : '없음';
            break;
          }
        }
        return {
          passed: Boolean(moved && inside),
          summary: moved && inside ? '움직이면서도 화면 밖으로 도망치지 않아요!' : (!moved ? '아직 충분히 움직이지 않았어요.' : '별지기가 화면 밖(x=' + outX + ')으로 빠져나갔어요.'),
          checks: [
            { label: '처음에 활발하게 움직임', pass: Boolean(moved), detail: moved ? '확인됨' : '이동 거리 부족' },
            { label: '275프레임 동안 화면 가로 범위 유지', pass: inside, detail: inside ? '0~' + W + ' 안쪽 유지' : '벗어난 x: ' + outX }
          ]
        };
      }
    },

    /* ======================== 3강 ======================== */
    {
      id: 3,
      part: '조종',
      title: '내가 직접 조종하기',
      shortTitle: '좌우 키보드 조작',
      goal: '혼자 움직이던 별지기를 왼쪽·오른쪽 방향키로 직접 조종해요.',
      minutes: '5분',
      experience: [
        '벽 안에서 움직이는 별지기를 보고 있으면 금방 이런 생각이 들어요. "얘가 마음대로 가지 말고, 내가 키보드를 누를 때만 움직였으면 좋겠는데!"',
        '이제부터는 이 화면을 "영상"이 아니라 "게임"으로 바꾸는 순간이에요. `key(\'ArrowRight\')`를 물어보면 지금 오른쪽 방향키가 눌려 있는지 참(true) 또는 거짓(false)으로 대답해 줘요.'
      ],
      challenge: '혼자 계속 더해지던 `x = x + speed;`를 지우고, `ArrowRight`를 누를 때만 `x`가 커지고 `ArrowLeft`를 누를 때만 `x`가 작아지게 바꿔 보세요. 양쪽 벽 안쪽도 계속 지켜 주세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 입력 읽기와 else if',
        body: '키보드·터치처럼 바깥에서 들어오는 신호를 입력이라고 해요. `if (key(\'ArrowRight\'))`가 거짓일 때 이어서 다른 질문을 던지고 싶으면 `else if (key(\'ArrowLeft\'))`를 붙여요. 아무 키도 안 눌렀을 때는 둘 다 거짓이라 별지기가 얌전히 기다려요.'
      },
      nextSpark: '좌우로 슥슥 움직여 보니 손맛이 나기 시작하죠! 그런데 왜 위·아래로는 아직 못 갈까요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '오른쪽 방향키가 눌렸을 때 `x`에 4를 더한다면, 왼쪽 방향키가 눌렸을 때는 어떻게 해야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '`key(\'ArrowRight\')`와 `key(\'ArrowLeft\')`를 각각 `if`와 `else if`로 확인하고, 마지막에 `x`가 `16`보다 작거나 `WIDTH - 16`보다 크지 않도록 막아 주세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (key(\'ArrowRight\')) {\n  x = x + 4;\n} else if (key(\'ArrowLeft\')) {\n  x = x - 4;\n}\n```' },
        { label: '4단계 · 해설', body: '오른쪽을 누르면 `x`가 커지고, 왼쪽을 누르면 `x`가 작아져요. `if (x < 16) x = 16; if (x > WIDTH - 16) x = WIDTH - 16;`까지 남기면 양쪽 벽 밖으로 안 나가요. (휴대폰에서는 게임 화면 아래 터치 방향키를 누르세요!)' }
      ],
      checklist: ['아무 키도 안 누르면 제자리에 머물러요', '오른쪽 키로 이동, 왼쪽 키로 반대 이동해요'],
      starterCode: [
        'let x = 200;',
        'let y = 140;',
        'let speed = 4;',
        '',
        'function update() {',
        "  // 지금은 혼자 움직여요. key('ArrowRight'), key('ArrowLeft')로 바꿔 보세요!",
        '  x = x + speed;',
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 140;',
        'let speed = 4;',
        '',
        'function update() {',
        "  if (key('ArrowRight')) {",
        '    x = x + speed;',
        "  } else if (key('ArrowLeft')) {",
        '    x = x - speed;',
        '  }',
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      altSolution: [
        'let heroX = 180;',
        'let heroY = 220;',
        'function update() {',
        "  if (key('right')) heroX += 5;",
        "  if (key('left')) heroX -= 5;",
        '  heroX = Math.max(15, Math.min(WIDTH - 15, heroX));',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  rect(heroX - 15, heroY - 10, 30, 20, '#86efac');",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200;',
        'let y = 140;',
        'let speed = 4;',
        '',
        'function update() {',
        "  if (key('ArrowRight')) {",
        '    x = x + speed;',
        "  } else if (key('ArrowLeft')) {",
        '    x = x + speed;',
        '  }',
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongNote: '왼쪽 키를 눌러도 + speed로 되어 있어서 두 키 다 오른쪽으로만 가요.',
      test: function (makeSim) {
        var sim = makeSim(3);
        if (!sim.ok) return { compileError: sim.error };
        var s0 = sim.shapes();
        if (!s0.length) return { passed: false, summary: '주인공 도형이 보이지 않아요.', checks: [] };
        var x0 = s0[0].x;
        sim.step(20, []);
        var sWait = sim.shapes();
        var stayed = sWait.length && Math.abs(sWait[0].x - x0) < 12;

        var base = sWait.length ? sWait[0].x : x0;
        sim.step(20, ['ArrowRight']);
        var sR = sim.shapes();
        var rightOk = sR.length && sR[0].x > base + 15;

        var afterR = sR.length ? sR[0].x : base;
        sim.step(35, ['ArrowLeft']);
        var sL = sim.shapes();
        var leftOk = sL.length && sL[0].x < afterR - 25;

        var passed = Boolean(stayed && rightOk && leftOk);
        return {
          passed: passed,
          summary: passed ? '좌우 방향키에 아주 깔끔하게 반응해요!' : '키 입력 반응을 한 번 더 확인해 보세요.',
          checks: [
            { label: '아무 키도 안 누르면 멈춰 있음', pass: Boolean(stayed), detail: stayed ? '안정적' : '혼자 움직여요' },
            { label: '오른쪽 방향키 → x 증가', pass: Boolean(rightOk), detail: Math.round(base) + ' → ' + (sR.length ? Math.round(sR[0].x) : '?') },
            { label: '왼쪽 방향키 → x 감소', pass: Boolean(leftOk), detail: Math.round(afterR) + ' → ' + (sL.length ? Math.round(sL[0].x) : '?') }
          ]
        };
      }
    },

    /* ======================== 4강 ======================== */
    {
      id: 4,
      part: '조종',
      title: '위아래로도 자유롭게',
      shortTitle: '네 방향 이동',
      goal: '위·아래 방향키까지 연결하고, 네 면의 벽을 모두 지켜요.',
      minutes: '4분',
      experience: [
        '좌우로만 다니는 건 아직 조금 답답하죠. 위에서 뭔가가 떨어진다면 높낮이를 조절해서 먼저 마중 나가거나 피하고 싶어져요.',
        '한 가지 헷갈리기 쉬운 사실이 있어요. 컴퓨터 화면은 종이 그래프랑 반대라서, 맨 위가 `y = 0`이고 아래로 내려갈수록 `y`가 커져요! 직접 해 보면 바로 감이 와요.'
      ],
      challenge: '`ArrowUp`을 누르면 `y`가 줄어들고, `ArrowDown`을 누르면 `y`가 늘어나게 추가해 보세요. 그리고 위쪽(`16`)과 아래쪽(`HEIGHT - 16`) 벽도 막아 주세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 2차원 좌표계 (x, y)',
        body: '화면 위 모든 점은 가로(`x`)와 세로(`y`) 숫자 두 개로 표현돼요. 왼쪽 위 모서리가 `(0, 0)`이고 오른쪽 아래 모서리가 `(WIDTH, HEIGHT)`예요. 여기서 일부러 `if`를 `else if`로 잇지 않고 위아래 검사를 따로 쓰면, 대각선으로도 부드럽게 움직일 수 있어요!'
      },
      nextSpark: '네 방향으로 자유롭게 날아다닐 수 있는 별지기가 완성됐어요. 그런데 텅 빈 밤하늘을 혼자 다니자니 심심하네요. 위에서 별똥별이 떨어지면 어떨까요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '화면 맨 위가 `y = 0`이에요. 위로 올라가려면 `y`에 속도를 더해야 할까요, 빼야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '좌우 `if` 블록 아래에 별도의 `if (key(\'ArrowUp\'))`와 `else if (key(\'ArrowDown\'))`를 쓰고, `y`가 `16`과 `HEIGHT - 16` 사이에 머물게 해 주세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (key(\'ArrowUp\')) {\n  y = y - speed;\n} else if (key(\'ArrowDown\')) {\n  y = y + speed;\n}\nif (y < 16) y = 16;\nif (y > HEIGHT - 16) y = HEIGHT - 16;\n```' },
        { label: '4단계 · 해설', body: '가로(`x`) 검사와 세로(`y`) 검사를 따로 두면 오른쪽+위쪽을 동시에 눌렀을 때 대각선으로 이동해요. 네 벽(`16`, `WIDTH-16`, `16`, `HEIGHT-16`)을 모두 막아 주면 화면 밖으로 안 나가요.' }
      ],
      checklist: ['위·아래·좌·우 네 방향 모두 움직여요', '어느 키를 오래 눌러도 네 벽 안에 있어요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        '',
        'function update() {',
        "  if (key('ArrowRight')) {",
        '    x = x + speed;',
        "  } else if (key('ArrowLeft')) {",
        '    x = x - speed;',
        '  }',
        "  // 아래에 ArrowUp, ArrowDown 움직임과 위아래 벽 경계를 추가해 보세요",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        '',
        'function update() {',
        "  if (key('ArrowRight')) {",
        '    x = x + speed;',
        "  } else if (key('ArrowLeft')) {",
        '    x = x - speed;',
        '  }',
        "  if (key('ArrowUp')) {",
        '    y = y - speed;',
        "  } else if (key('ArrowDown')) {",
        '    y = y + speed;',
        '  }',
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200;',
        'let py = 180;',
        'function update() {',
        "  if (key('ArrowLeft')) px -= 4;",
        "  if (key('ArrowRight')) px += 4;",
        "  if (key('ArrowUp')) py -= 4;",
        "  if (key('ArrowDown')) py += 4;",
        '  px = Math.max(14, Math.min(WIDTH - 14, px));',
        '  py = Math.max(14, Math.min(HEIGHT - 14, py));',
        '}',
        'function draw() {',
        "  clear('#10221f');",
        "  rect(px - 14, py - 14, 28, 28, '#fde047');",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongNote: '위아래 이동은 되는데 위·아래 벽을 막지 않아서 화면 밖으로 나가요.',
      test: function (makeSim, _dp, _isp, W, H) {
        var sim = makeSim(4);
        if (!sim.ok) return { compileError: sim.error };
        var p0 = sim.shapes()[0];
        if (!p0) return { passed: false, summary: '도형이 없어요.', checks: [] };

        sim.step(15, ['ArrowRight']);
        var pR = sim.shapes()[0];
        sim.step(30, ['ArrowLeft']);
        var pL = sim.shapes()[0];
        var lrOk = pR.x > p0.x + 15 && pL.x < pR.x - 25;

        var yStart = pL.y;
        sim.step(15, ['ArrowUp']);
        var pU = sim.shapes()[0];
        sim.step(20, ['ArrowDown']);
        var pD = sim.shapes()[0];
        var udOk = pU.y < yStart - 15 && pD.y > pU.y + 15;

        sim.step(150, ['ArrowUp']);
        var topOk = sim.shapes()[0].y >= -6;
        sim.step(150, ['ArrowDown']);
        var botOk = sim.shapes()[0].y <= H + 6;
        sim.step(150, ['ArrowLeft']);
        var leftBound = sim.shapes()[0].x >= -6;
        sim.step(150, ['ArrowRight']);
        var rightBound = sim.shapes()[0].x <= W + 6;
        var wallOk = topOk && botOk && leftBound && rightBound;

        return {
          passed: Boolean(lrOk && udOk && wallOk),
          summary: (lrOk && udOk && wallOk) ? '네 방향 이동과 네 벽 경계가 모두 탄탄해요!' : '이동 방향 또는 네 벽 경계를 확인해 주세요.',
          checks: [
            { label: '좌·우 방향키 이동', pass: lrOk, detail: lrOk ? '정상' : '확인 필요' },
            { label: '위·아래 방향키 이동', pass: udOk, detail: udOk ? '정상' : 'y가 위로 가면 줄고, 아래로 가면 늘어야 해요' },
            { label: '네 면의 벽 안쪽 유지', pass: wallOk, detail: wallOk ? '모두 통과' : '화면을 벗어난 방향이 있어요' }
          ]
        };
      }
    },

    /* ======================== 5강 ======================== */
    {
      id: 5,
      part: '상호작용',
      title: '떨어지는 별똥별 하나',
      shortTitle: '함수와 별똥별',
      goal: '하늘에서 떨어졌다가 바닥을 지나면 다시 위로 돌아오는 별똥별을 만들어요.',
      minutes: '5분',
      experience: [
        '이제 하늘에 첫 손님을 초대해 볼까요? 시작 코드에는 `starX`, `starY` 변수를 미리 준비해 두었어요. 아래로 내려보내는 건 `starY = starY + 2.5;` 한 줄이면 충분해요.',
        '그런데 별이 바닥을 지나면 어떻게 될까요? 한 번 떨어지고 영영 사라지겠죠. 게다가 나중에 별지기가 별을 잡았을 때도 똑같이 "위쪽 무작위 자리로 다시 보내기"를 해야 해요. 같은 일을 매번 복붙하기 귀찮으니 한 묶음 이름으로 만들어 둘까요?'
      ],
      challenge: '`resetStar()` 함수를 만들어서 `starX = random(20, WIDTH - 20); starY = 0;`을 넣고, `update()`에서 별이 아래로 떨어지다가 `starY > HEIGHT + 10`이 되면 `resetStar()`를 불러 보세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 함수 (Function)',
        body: '자주 쓰는 명령 여러 줄을 이름 하나로 묶어 둔 것을 함수라고 해요. `function resetStar() { ... }`로 한 번 정의해 두면, 바닥에 닿았을 때도 `resetStar();` 한 줄이면 되고, 다음 레슨에서 별을 잡았을 때도 똑같이 한 줄이면 돼요.'
      },
      nextSpark: '드디어 밤하늘에 별이 내려와요! 그런데 별지기가 별 바로 앞을 지나가도 그냥 쑥 통과해 버리네요. 이제 잡게 만들어 볼까요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '별이 바닥(`HEIGHT + 10`)을 지났을 때 어디로 돌아가야 다시 떨어질 수 있을까요?' },
        { label: '2단계 · 방향 잡기', body: '`function resetStar()` 안에서 `starX`는 `random(20, WIDTH - 20)`으로, `starY`는 `0`이나 `-10`으로 되돌려 주세요. 그리고 `update()` 안에서 `starY`를 늘린 뒤 바닥을 넘었는지 `if`로 검사해요.' },
        { label: '3단계 · 일부 코드', body: '```js\nfunction resetStar() {\n  starX = random(20, WIDTH - 20);\n  starY = -10;\n}\n// update() 안에서\nstarY = starY + 2.5;\nif (starY > HEIGHT + 10) {\n  resetStar();\n}\n```' },
        { label: '4단계 · 해설', body: '`draw()`에 `circle(starX, starY, 8, \'#fff3b0\');`도 잊지 말고 그려 주세요! 그래야 눈으로 떨어지는 별을 볼 수 있어요.' }
      ],
      checklist: ['별이 매 순간 아래로 내려가요', '바닥을 지나면 다시 위쪽에서 내려와요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let starX = 120;',
        'let starY = 0;',
        '',
        'function resetStar() {',
        '  // starX를 random(20, WIDTH - 20)으로, starY를 0 근처로 돌려보내세요',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  // 별을 아래로 내리고, 바닥(HEIGHT + 10)을 지나면 resetStar()를 불러 보세요',
        '  starY = starY + 2.5;',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let starX = 120;',
        'let starY = 0;',
        '',
        'function resetStar() {',
        '  starX = random(20, WIDTH - 20);',
        '  starY = -10;',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  starY = starY + 2.5;',
        '  if (starY > HEIGHT + 10) {',
        '    resetStar();',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 230;',
        'let gx = 100, gy = 10;',
        'function update() {',
        "  if (key('ArrowRight')) px += 4;",
        "  if (key('ArrowLeft')) px -= 4;",
        "  if (key('ArrowUp')) py -= 4;",
        "  if (key('ArrowDown')) py += 4;",
        '  px = Math.max(16, Math.min(WIDTH - 16, px));',
        '  py = Math.max(16, Math.min(HEIGHT - 16, py));',
        '  gy += 3.5;',
        '  if (gy > HEIGHT) { gy = 0; gx = random(30, WIDTH - 30); }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  rect(gx - 6, gy - 6, 12, 12, '#fef08a');",
        "  circle(px, py, 16, '#f59e0b');",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4;',
        'let starX = 120, starY = 0;',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  starY = starY + 2.5;',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongNote: '별이 바닥을 지난 뒤 다시 위로 올려 보내지 않아서 한 번 떨어지고 끝나요.',
      test: function (makeSim, detectPlayer, isSamePlayer, W, H) {
        var playerInfo = detectPlayer([]);
        var sim = makeSim(5);
        if (!sim.ok) return { compileError: sim.error };

        var fell = false;
        var resetTop = false;
        var maxY = -999;
        var minYAfterHigh = 9999;
        var prevY = null;

        for (var i = 0; i < 220; i++) {
          var st = sim.step(1, []);
          if (!st.ok) return { compileError: st.error };
          var sh = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); });
          if (!sh.length) continue;
          var star = sh[0];
          if (prevY !== null && star.y > prevY + 0.5) fell = true;
          if (star.y > maxY) maxY = star.y;
          if (maxY > H * 0.65 && star.y < 80) {
            resetTop = true;
            if (star.y < minYAfterHigh) minYAfterHigh = star.y;
          }
          prevY = star.y;
        }
        return {
          passed: Boolean(fell && resetTop),
          summary: (fell && resetTop) ? '별똥별이 바닥을 지나 다시 하늘 위에서 내려와요!' : (!fell ? '별똥별이 아래로 떨어지지 않아요.' : '별이 바닥에 닿은 뒤 다시 위쪽으로 돌아오지 않았어요.'),
          checks: [
            { label: '별이 아래로 내려감', pass: fell, detail: '최대 y: ' + Math.round(maxY) },
            { label: '바닥을 지난 뒤 위쪽 재등장', pass: resetTop, detail: resetTop ? 'y=' + Math.round(minYAfterHigh) + '에서 재등장' : '아직 재등장 안 함' }
          ]
        };
      }
    },

    /* ======================== 6강 ======================== */
    {
      id: 6,
      part: '상호작용',
      title: '별을 잡으면 점수가 올라가요',
      shortTitle: '충돌 판정',
      goal: '별지기가 별에 닿으면 별을 다시 위로 보내고 효과음을 울려요.',
      minutes: '6분',
      experience: [
        '방금 별을 직접 따라가 봤을 거예요. 잘 맞췄는데도 별이 별지기 몸을 그대로 통과해서 바닥까지 떨어지죠? 괜히 허전해요.',
        '컴퓨터는 두 동그라미가 닿았는지도 직접 계산해 줘야 알아요. 다행히 아주 쉬워요! 두 중심 사이의 거리를 재서, 두 반지름을 합친 것(`16 + 8 = 24`)보다 가까워졌는지 물어보면 돼요.'
      ],
      challenge: '`Math.hypot(x - starX, y - starY)`로 거리를 구해서 `24`보다 작아지면 `resetStar()`를 부르고 `sound(\'star\')`를 울려 보세요. (아직 점수는 다음 레슨에서 화면에 띄울게요!)',
      afterConcept: {
        term: '방금 쓴 것의 이름: 충돌 판정 (Collision Detection)',
        body: '게임 속 두 물체가 겹쳤는지 확인하는 계산을 충돌 판정이라고 해요. `Math.hypot(가로차이, 세로차이)`는 피타고라스 정리로 두 점 사이의 곧은 거리를 바로 알려 줘요. 거리가 두 반지름의 합보다 작으면 "잡았다!"가 되는 거예요.'
      },
      nextSpark: '별을 잡으면 띵! 소리도 나고 사라져요. 그런데 내가 지금까지 몇 개나 잡았는지 화면에 안 보여서 답답하지 않나요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '별지기 반지름이 `16`, 별 반지름이 `8`이에요. 두 중심 사이 거리가 얼마보다 작을 때 닿았다고 볼 수 있을까요?' },
        { label: '2단계 · 방향 잡기', body: '`update()` 끝부분에서 `let dist = Math.hypot(x - starX, y - starY);`를 구하고, `if (dist < 24)` 안에서 `resetStar();`와 `sound(\'star\');`를 실행하세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nlet dist = Math.hypot(x - starX, y - starY);\nif (dist < 24) {\n  resetStar();\n  sound(\'star\');\n}\n```' },
        { label: '4단계 · 해설', body: '`Math.hypot(a, b)` 대신 `Math.abs(x - starX) < 24 && Math.abs(y - starY) < 24`처럼 가로·세로 차이를 따로 재도 잘 작동해요. 중요한 건 닿았을 때만 `resetStar()`가 불리는 거예요!' }
      ],
      checklist: ['피해서 안 닿으면 별이 바닥까지 그대로 내려가요', '별지기 몸으로 받으면 바닥에 닿기 전에 다시 위로 돌아가요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let starX = 120;',
        'let starY = 0;',
        '',
        'function resetStar() {',
        '  starX = random(20, WIDTH - 20);',
        '  starY = -10;',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  starY = starY + 2.5;',
        '  if (starY > HEIGHT + 10) {',
        '    resetStar();',
        '  }',
        '  // 여기서 두 도형의 거리(Math.hypot)를 재고 닿으면 resetStar()를 불러 보세요!',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let starX = 120;',
        'let starY = 0;',
        '',
        'function resetStar() {',
        '  starX = random(20, WIDTH - 20);',
        '  starY = -10;',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  starY = starY + 2.5;',
        '  if (starY > HEIGHT + 10) {',
        '    resetStar();',
        '  }',
        '  let dist = Math.hypot(x - starX, y - starY);',
        '  if (dist < 24) {',
        '    resetStar();',
        "    sound('star');",
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 210, sx = 120, sy = 0;',
        'function update() {',
        "  if (key('ArrowRight')) px += 4.5;",
        "  if (key('ArrowLeft')) px -= 4.5;",
        "  if (key('ArrowUp')) py -= 4.5;",
        "  if (key('ArrowDown')) py += 4.5;",
        '  px = Math.max(16, Math.min(WIDTH - 16, px));',
        '  py = Math.max(16, Math.min(HEIGHT - 16, py));',
        '  sy += 2.5;',
        '  if (Math.abs(px - sx) < 26 && Math.abs(py - sy) < 26) {',
        '    sy = -10; sx = random(20, WIDTH - 20);',
        '  }',
        '  if (sy > HEIGHT + 10) { sy = -10; sx = random(20, WIDTH - 20); }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(sx, sy, 8, '#ffffff');",
        "  rect(px - 16, py - 16, 32, 32, '#ffd166');",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, starX = 120, starY = 0;',
        'function resetStar() { starX = random(20, WIDTH - 20); starY = -10; }',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  starY += 2.5;',
        '  if (starY > HEIGHT + 10) resetStar();',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      wrongNote: '별지기가 별에 닿아도 충돌 검사가 없어서 별이 그냥 통과해 버려요.',
      test: function (makeSim, detectPlayer, isSamePlayer, W, H) {
        var playerInfo = detectPlayer([]);
        if (!playerInfo) return { passed: false, summary: '주인공의 움직임을 찾지 못했어요.', checks: [] };

        // 1) 피하기 시뮬레이션: 별이 바닥 근처까지 내려가야 함
        var dodge = makeSim(606);
        if (!dodge.ok) return { compileError: dodge.error };
        var dodgeMaxY = 0;
        for (var i = 0; i < 160; i++) {
          var ds = dodge.shapes();
          var dp = ds.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var starD = ds.filter(function (s) { return !isSamePlayer(s, playerInfo); })[0];
          var dk = [];
          if (dp && starD) {
            var awayX = starD.x < W / 2 ? W - 30 : 30;
            if (dp.x < awayX - 6) dk.push('ArrowRight');
            else if (dp.x > awayX + 6) dk.push('ArrowLeft');
          }
          dodge.step(1, dk);
          var starNow = dodge.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); })[0];
          if (starNow && starNow.y > dodgeMaxY) dodgeMaxY = starNow.y;
        }
        var missedOk = dodgeMaxY > H - 45;

        // 2) 잡기 시뮬레이션: 별 아래로 이동해서 받으면 바닥 도달 전에 리셋되거나 효과음 발생
        var catchSim = makeSim(606);
        var caughtEarly = false;
        var prevStarY = 0;
        for (var j = 0; j < 200; j++) {
          var cs = catchSim.shapes();
          var cp = cs.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var starC = cs.filter(function (s) { return !isSamePlayer(s, playerInfo); })[0];
          var ck = [];
          if (cp && starC) {
            if (cp.x < starC.x - 4) ck.push('ArrowRight');
            else if (cp.x > starC.x + 4) ck.push('ArrowLeft');
            if (cp.y > Math.min(H - 30, starC.y + 4) && starC.y > 40) ck.push('ArrowUp');
          }
          catchSim.step(1, ck);
          var starAfter = catchSim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); })[0];
          if (starAfter) {
            if (prevStarY > 40 && prevStarY < H - 45 && starAfter.y < 30) {
              caughtEarly = true;
              break;
            }
            prevStarY = starAfter.y;
          }
        }
        var passed = Boolean(missedOk && caughtEarly);
        return {
          passed: passed,
          summary: passed ? '피하면 지나가고, 받으면 바로 잡히는 진짜 충돌이 완성됐어요!' : (!missedOk ? '피했는데도 별이 일찍 사라졌어요.' : '별에 닿았는데도 별이 리셋되지 않고 통과해 버렸어요.'),
          checks: [
            { label: '피했을 때 별이 바닥까지 정상 낙하', pass: missedOk, detail: '최대 y: ' + Math.round(dodgeMaxY) },
            { label: '별지기가 받으면 바닥 전에 다시 위로 이동', pass: caughtEarly, detail: caughtEarly ? '포착 확인!' : '충돌 판정 필요' }
          ]
        };
      }
    },

    /* ======================== 7강 ======================== */
    {
      id: 7,
      part: '상호작용',
      title: '점수를 화면에 띄우기',
      shortTitle: '점수 표시와 소리',
      goal: '별을 잡을 때마다 점수를 1씩 올리고, 화면 왼쪽 위에 숫자로 보여줘요.',
      minutes: '4분',
      experience: [
        '이제 별을 잡는 재미는 생겼는데, 10초쯤 플레이하다 보면 이런 생각이 들어요. "내가 지금 몇 개나 잡았지?"',
        '변수 `score`가 머릿속(메모리)에서만 1, 2, 3으로 올라가면 플레이하는 사람은 전혀 알 수 없어요. 숫자를 글자로 이어 붙여 화면에 그려 줘야 비로소 보람이 보여요!'
      ],
      challenge: '맨 위에 `let score = 0;`을 만들고, 별을 잡는 `if` 안에 `score = score + 1;`을 넣으세요. 그리고 `draw()` 안에서 `text(\'점수: \' + score, 16, 14, \'#f4efe6\', 18);`처럼 화면에 그려 주세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 문자열 연결과 UI 그리기',
        body: '글자(`\'점수: \'`)와 숫자(`score`)를 `+`로 이어 붙이면 `\'점수: 3\'` 같은 하나의 안내 문장이 돼요. 게임 속 점수판이나 안내 문구처럼 상태를 보여 주는 화면을 UI(사용자 인터페이스)라고 불러요. 참고로 `clear()`보다 아래쪽에 써야 배경에 덮이지 않아요!'
      },
      nextSpark: '와, 이제 진짜 게임 같은 점수판이 생겼어요! 그런데 별이 한 개뿐이라 한 번 잡고 나면 다음 별을 기다리는 시간이 조금 심심하네요.',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '별을 잡았을 때 숫자를 올리는 코드와, 그 숫자를 매 프레임 화면에 그리는 코드는 각각 어디에 들어가야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '변수 선언(`let score = 0;`)은 맨 위, 증가(`score = score + 1;`)는 충돌 `if` 안, 그리기는 `draw()` 안의 `clear()` 뒤에 써 주세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (dist < 24) {\n  score = score + 1;\n  resetStar();\n  sound(\'star\');\n}\n// draw() 안\ntext(\'점수: \' + score, 16, 14, \'#f4efe6\', 18);\n```' },
        { label: '4단계 · 해설', body: '`\'점수: 0\'`처럼 숫자를 직접 적어 두면 영원히 0으로만 보여요. 반드시 변수 `score`를 따옴표 밖에 두어 `+`로 이어 붙여야 값이 바뀔 때마다 화면도 따라 바뀝니다!' }
      ],
      checklist: ['화면에 점수 숫자가 표시돼요', '별을 잡으면 표시된 숫자가 실제로 올라가요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let starX = 120;',
        'let starY = 0;',
        'let score = 0;',
        '',
        'function resetStar() {',
        '  starX = random(20, WIDTH - 20);',
        '  starY = -10;',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  starY = starY + 2.5;',
        '  if (starY > HEIGHT + 10) resetStar();',
        '',
        '  let dist = Math.hypot(x - starX, y - starY);',
        '  if (dist < 24) {',
        '    // 여기서 score를 올리고 아래 draw()에서 화면에 그려 보세요',
        '    resetStar();',
        "    sound('star');",
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let starX = 120;',
        'let starY = 0;',
        'let score = 0;',
        '',
        'function resetStar() {',
        '  starX = random(20, WIDTH - 20);',
        '  starY = -10;',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  starY = starY + 2.5;',
        '  if (starY > HEIGHT + 10) resetStar();',
        '',
        '  let dist = Math.hypot(x - starX, y - starY);',
        '  if (dist < 24) {',
        '    score = score + 1;',
        '    resetStar();',
        "    sound('star');",
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 220, sx = 140, sy = 0, pts = 0;',
        'function update() {',
        "  if (key('ArrowRight')) px += 5;",
        "  if (key('ArrowLeft')) px -= 5;",
        "  if (key('ArrowUp')) py -= 5;",
        "  if (key('ArrowDown')) py += 5;",
        '  sy += 3;',
        '  if (Math.hypot(px - sx, py - sy) < 25) { pts += 10; sy = -10; sx = random(20, WIDTH - 20); }',
        '  if (sy > HEIGHT + 10) { sy = -10; sx = random(20, WIDTH - 20); }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(sx, sy, 8, '#fff3b0');",
        "  circle(px, py, 16, '#ffd166');",
        "  text(pts + '점', 20, 12, '#ffffff', 20);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, starX = 120, starY = 0, score = 0;',
        'function resetStar() { starX = random(20, WIDTH - 20); starY = -10; }',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  starY += 2.5;',
        '  if (starY > HEIGHT + 10) resetStar();',
        '  if (Math.hypot(x - starX, y - starY) < 24) { score += 1; resetStar(); }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starX, starY, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: 0', 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      wrongNote: "text('점수: 0')처럼 0을 글자로 고정해 두어서 별을 잡아도 화면 숫자가 바뀌지 않아요.",
      test: function (makeSim, detectPlayer, isSamePlayer, W, H) {
        var playerInfo = detectPlayer([]);
        var sim = makeSim(707);
        if (!sim.ok) return { compileError: sim.error };
        var startNums = sim.nums();
        var hasText = startNums.length > 0;
        var baseVal = hasText ? startNums[0].val : null;

        var increased = false;
        var afterVal = baseVal;
        for (var i = 0; i < 240; i++) {
          var sh = sim.shapes();
          var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var st = sh.filter(function (s) { return !isSamePlayer(s, playerInfo); })[0];
          var keys = [];
          if (p && st) {
            if (p.x < st.x - 4) keys.push('ArrowRight');
            else if (p.x > st.x + 4) keys.push('ArrowLeft');
            if (p.y > Math.min(H - 30, st.y + 4) && st.y > 40) keys.push('ArrowUp');
          }
          sim.step(1, keys);
          var nowNums = sim.nums();
          if (nowNums.length && baseVal !== null && nowNums[0].val > baseVal) {
            increased = true;
            afterVal = nowNums[0].val;
            break;
          }
        }
        return {
          passed: Boolean(hasText && increased),
          summary: (hasText && increased) ? '점수가 ' + baseVal + '에서 ' + afterVal + '(으)로 화면에서 바로 올라갔어요!' : (!hasText ? 'text()로 점수를 화면에 그려 주세요.' : '별을 잡았는데 화면의 점수 숫자가 바뀌지 않았어요.'),
          checks: [
            { label: '화면에 숫자 점수 text() 표시', pass: hasText, detail: hasText ? sim.texts()[0].s : '표시 없음' },
            { label: '별을 잡으면 숫자가 증가', pass: increased, detail: hasText ? baseVal + ' → ' + afterVal : '-' }
          ]
        };
      }
    },

    /* ======================== 8강 ======================== */
    {
      id: 8,
      part: '여럿 다루기',
      title: '별을 다섯 개로 늘리기',
      shortTitle: '배열과 반복문',
      goal: '별 하나가 아닌 여러 개의 별똥별이 동시에 쏟아지게 해요.',
      minutes: '6분',
      experience: [
        '별을 5개 떨어뜨리려면 어떻게 해야 할까요? `star1X, star1Y, star2X, star2Y, star3X, star3Y...`를 다 복사해서 쓰면 코드는 금방 5배 길어지고, 하나를 고칠 때마다 다섯 군데를 다 고쳐야 해요.',
        '이럴 때 쓰는 방법이 있어요. 별들의 x좌표를 목록 하나(`starXs = [...]`)에 담고, y좌표도 목록 하나(`starYs = [...]`)에 담은 다음, 0번부터 끝까지 한 바퀴 도는 거예요!'
      ],
      challenge: '목록(`starXs`, `starYs`)과 `for` 반복문으로 5개의 별을 떨어뜨리고, 그리고, 충돌까지 확인해 보세요. (최소 3개 이상 동시에 떨어지면 통과예요!)',
      afterConcept: {
        term: '방금 쓴 것의 이름: 배열([])과 반복문(for)',
        body: '비슷한 값 여러 개를 순서대로 묶은 목록을 배열이라고 해요. 칸 번호는 1이 아니라 **0부터** 시작해요(`starXs[0]`). `for (let i = 0; i < starXs.length; i++)`는 `i`를 0, 1, 2, 3, 4로 바꿔 가며 같은 일을 자동으로 반복해 줘요. 이제 별 100개도 숫자 한 번이면 만들 수 있어요!'
      },
      nextSpark: '잠깐, 방금 코드를 보니 `starXs[i]`와 `starYs[i]` 두 목록을 따로 관리하려니 벌써 살짝 헷갈리죠? 속도까지 다르게 하고 싶다면 목록이 세 개가 될 텐데요!',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '5개의 별을 각각 다른 줄에 5번 쓰는 대신, 번호 `i`만 0부터 4까지 바꾸면서 한 번에 처리할 수 있을까요?' },
        { label: '2단계 · 방향 잡기', body: '`starXs`와 `starYs`를 배열로 만들고, `update()`와 `draw()` 안에서 `for (let i = 0; i < starXs.length; i++)`를 써서 `i`번째 별을 움직이고 그려 주세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nlet starXs = [60, 130, 200, 270, 340];\nlet starYs = [-20, -90, -40, -130, -60];\nfor (let i = 0; i < starXs.length; i++) {\n  starYs[i] = starYs[i] + 2.5;\n  if (starYs[i] > HEIGHT + 10) {\n    starXs[i] = random(20, WIDTH - 20);\n    starYs[i] = -10;\n  }\n}\n```' },
        { label: '4단계 · 해설', body: '`draw()`에서도 똑같이 `for` 반복문으로 `circle(starXs[i], starYs[i], 8, \'#fff3b0\');`를 그리면 5개가 동시에 보여요. 반복 조건은 꼭 `<=`가 아니라 `< starXs.length`로 써야 마지막에 빈 칸을 읽는 에러가 안 나요!' }
      ],
      checklist: ['서로 다른 위치의 별 3개 이상이 동시에 내려와요', '별을 잡으면 점수가 올라가요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        '',
        '// 별 하나만 있으니 아쉬워요. 아래 목록을 5개짜리 배열로 바꿔 보세요!',
        'let starXs = [60, 130, 200, 270, 340];',
        'let starYs = [0, 50, 20, 80, 35];',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  // 지금은 0번 별만 움직여요. for 반복문으로 전체 별을 돌려 보세요!',
        '  starYs[0] = starYs[0] + 2.5;',
        '  if (starYs[0] > HEIGHT + 10) {',
        '    starXs[0] = random(20, WIDTH - 20);',
        '    starYs[0] = -10;',
        '  }',
        '  if (Math.hypot(x - starXs[0], y - starYs[0]) < 24) {',
        '    score = score + 1;',
        '    starXs[0] = random(20, WIDTH - 20);',
        '    starYs[0] = -10;',
        "    sound('star');",
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starXs[0], starYs[0], 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        '',
        'let starXs = [60, 130, 200, 270, 340];',
        'let starYs = [0, 50, 20, 80, 35];',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let i = 0; i < starXs.length; i++) {',
        '    starYs[i] = starYs[i] + 2.5;',
        '    if (starYs[i] > HEIGHT + 10) {',
        '      starXs[i] = random(20, WIDTH - 20);',
        '      starYs[i] = -10;',
        '    }',
        '    if (Math.hypot(x - starXs[i], y - starYs[i]) < 24) {',
        '      score = score + 1;',
        '      starXs[i] = random(20, WIDTH - 20);',
        '      starYs[i] = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        '  for (let i = 0; i < starXs.length; i++) {',
        "    circle(starXs[i], starYs[i], 8, '#fff3b0');",
        '  }',
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 220, score = 0;',
        'let xs = [50, 140, 230, 320];',
        'let ys = [10, 40, 20, 60];',
        'function update() {',
        "  if (key('ArrowRight')) px += 5;",
        "  if (key('ArrowLeft')) px -= 5;",
        '  let i = 0;',
        '  while (i < xs.length) {',
        '    ys[i] += 2.6;',
        '    if (Math.hypot(px - xs[i], py - ys[i]) < 26) { score++; ys[i] = 0; xs[i] = random(20, WIDTH - 20); }',
        '    if (ys[i] > HEIGHT) { ys[i] = 0; xs[i] = random(20, WIDTH - 20); }',
        '    i++;',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        '  for (let j = 0; j < xs.length; j++) {',
        "    rect(xs[j] - 6, ys[j] - 6, 12, 12, '#fef08a');",
        '  }',
        "  circle(px, py, 16, '#facc15');",
        "  text('별 ' + score, 14, 14, '#fff', 18);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0;',
        'let starXs = [60, 130, 200, 270, 340];',
        'let starYs = [0, 50, 20, 80, 35];',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  starYs[0] += 2.5;',
        '  if (Math.hypot(x - starXs[0], y - starYs[0]) < 24) { score++; starYs[0] = -10; }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  circle(starXs[0], starYs[0], 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      wrongNote: '반복문 없이 0번 별 하나만 움직이고 그려서 별이 여러 개 쏟아지지 않아요.',
      test: function (makeSim, detectPlayer, isSamePlayer, W, H, _lum, match) {
        var playerInfo = detectPlayer([]);
        var sim = makeSim(808);
        if (!sim.ok) return { compileError: sim.error };
        sim.step(8, []);
        var a = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); });
        sim.step(8, []);
        var b = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); });
        var falling = match(a, b).filter(function (p) { return p.dy > 4; }).length;

        var sim2 = makeSim(808);
        var startNums = sim2.nums();
        var baseScore = startNums.length ? startNums[0].val : 0;
        var scored = false;
        for (var i = 0; i < 240; i++) {
          var sh = sim2.shapes();
          var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && s.y < H - 10; });
          var target = null;
          if (p && items.length) {
            items.sort(function (u, v) { return Math.abs(u.y - p.y) - Math.abs(v.y - p.y); });
            target = items[0];
          }
          var keys = [];
          if (p && target) {
            if (p.x < target.x - 4) keys.push('ArrowRight');
            else if (p.x > target.x + 4) keys.push('ArrowLeft');
            if (p.y > target.y + 4 && target.y > 40) keys.push('ArrowUp');
            else if (p.y < 210) keys.push('ArrowDown');
          }
          sim2.step(1, keys);
          var ns = sim2.nums();
          if (ns.length && ns[0].val > baseScore) { scored = true; break; }
        }
        return {
          passed: Boolean(falling >= 3 && scored),
          summary: (falling >= 3 && scored) ? falling + '개의 별이 동시에 떨어지고 점수도 잘 올라가요!' : (falling < 3 ? '동시에 떨어지는 별이 ' + falling + '개뿐이에요. (최소 3개)' : '별을 잡았을 때 점수가 오르지 않았어요.'),
          checks: [
            { label: '동시에 떨어지는 별 3개 이상', pass: falling >= 3, detail: '감지된 별: ' + falling + '개' },
            { label: '별을 잡으면 점수 상승', pass: scored, detail: scored ? '통과' : '미확인' }
          ]
        };
      }
    },

    /* ======================== 9강 ======================== */
    {
      id: 9,
      part: '여럿 다루기',
      title: '각각의 별을 객체로 묶기',
      shortTitle: '객체와 서로 다른 속도',
      goal: '별 하나를 `{ x, y, speed }` 한 덩어리로 묶고, 별마다 다른 속도로 떨어지게 해요.',
      minutes: '5분',
      experience: [
        '이제 어떤 별은 천천히, 어떤 별은 빠르게 떨어지게 하고 싶어요. 그런데 지난 레슨처럼 `starXs`, `starYs`에 이어서 `starSpeeds`까지 세 개의 목록을 따로 두면, 별 하나를 지울 때 세 목록을 모두 똑같은 번호로 맞춰야 해요.',
        '그냥 별 하나가 자기 자리와 자기 속도를 직접 들고 다니면 훨씬 깔끔해요! `{ x: 60, y: 0, speed: 1.8 }`처럼 중괄호 하나로 묶는 거예요.'
      ],
      challenge: '`stars` 배열 안에 `{ x, y, speed }` 모양의 별 5개를 담고, 적어도 두 개 이상의 별이 서로 다른 속도로 떨어지게 만들어 보세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 객체 (Object)',
        body: '한 물체에 붙은 여러 정보를 `{ 이름: 값 }` 형태로 한 덩어리로 묶은 것을 객체라고 해요. `s.x`, `s.y`, `s.speed`처럼 점(`.`)으로 꺼내 쓰면 "아, 이건 이 별의 속도구나!" 하고 읽는 순간 바로 이해돼요. 진짜 게임 개발자들도 이렇게 코드를 정리해요.'
      },
      nextSpark: '빠른 별과 느린 별이 섞이니까 밤하늘이 훨씬 생생해요! 그런데 별만 줍기엔 긴장감이 조금 부족하지 않나요? 피해야 할 무언가가 있으면 좋겠어요.',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '별 하나가 가져야 할 세 가지 값(`x`, `y`, `speed`)을 한 덩어리로 묶으려면 어떤 기호를 써야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '`let stars = [ { x: 60, y: 0, speed: 1.8 }, ... ];`처럼 만들고, `for (let s of stars)` 또는 `for (let i = 0; i < stars.length; i++)`로 `s.y = s.y + s.speed;`를 실행하세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nlet stars = [\n  { x: 60, y: 0, speed: 1.8 },\n  { x: 130, y: 50, speed: 3.2 },\n  { x: 200, y: 20, speed: 2.3 },\n  { x: 270, y: 80, speed: 3.8 },\n  { x: 340, y: 35, speed: 2.6 }\n];\n```' },
        { label: '4단계 · 해설', body: '`starXs[i]` 대신 `s.x`, `starYs[i]` 대신 `s.y`를 쓰면 목록 3개가 1개로 줄어들어 코드가 훨씬 읽기 쉬워져요! 별을 리셋할 때는 `s.speed = random(18, 40) / 10;`처럼 속도를 다시 뽑아도 멋져요.' }
      ],
      checklist: ['별 3개 이상이 동시에 떨어져요', '별마다 낙하 속도가 달라요', '별을 잡으면 점수가 올라가요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        '',
        '// x, y, speed를 한 덩어리 객체로 묶어 보세요!',
        'let stars = [',
        '  { x: 60, y: 0, speed: 2.5 },',
        '  { x: 130, y: 50, speed: 2.5 },',
        '  { x: 200, y: 20, speed: 2.5 },',
        '  { x: 270, y: 80, speed: 2.5 },',
        '  { x: 340, y: 35, speed: 2.5 }',
        '];',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let i = 0; i < stars.length; i++) {',
        '    let s = stars[i];',
        '    // 지금은 모두 2.5로 똑같이 떨어져요. 위 speed를 서로 다르게 바꿔 보세요!',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) {',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        '    }',
        '    if (Math.hypot(x - s.x, y - s.y) < 24) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        '  for (let s of stars) {',
        "    circle(s.x, s.y, 8, '#fff3b0');",
        '  }',
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 130, y: 50, speed: 3.3 },',
        '  { x: 200, y: 20, speed: 2.2 },',
        '  { x: 270, y: 80, speed: 3.9 },',
        '  { x: 340, y: 35, speed: 2.7 }',
        '];',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) {',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        '    }',
        '    if (Math.hypot(x - s.x, y - s.y) < 24) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        '  for (let s of stars) {',
        "    circle(s.x, s.y, 8, '#fff3b0');",
        '  }',
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 220, pts = 0;',
        'let items = [',
        '  { x: 55, y: 10, vy: 1.5, r: 6 },',
        '  { x: 150, y: 40, vy: 3.1, r: 8 },',
        '  { x: 250, y: 20, vy: 2.0, r: 7 },',
        '  { x: 345, y: 60, vy: 4.2, r: 9 }',
        '];',
        'function update() {',
        "  if (key('ArrowRight')) px += 5;",
        "  if (key('ArrowLeft')) px -= 5;",
        '  items.forEach(function (it) {',
        '    it.y += it.vy;',
        '    if (Math.hypot(px - it.x, py - it.y) < 24) { pts++; it.y = -8; it.x = random(20, WIDTH - 20); }',
        '    if (it.y > HEIGHT + 10) { it.y = -8; it.x = random(20, WIDTH - 20); }',
        '  });',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  items.forEach(function (it) { circle(it.x, it.y, it.r, '#fde68a'); });",
        "  circle(px, py, 16, '#fbbf24');",
        "  text('Score ' + pts, 14, 14, '#fff', 18);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0;',
        'let stars = [',
        '  { x: 60, y: 0, speed: 2.5 },',
        '  { x: 130, y: 50, speed: 2.5 },',
        '  { x: 200, y: 20, speed: 2.5 },',
        '  { x: 270, y: 80, speed: 2.5 },',
        '  { x: 340, y: 35, speed: 2.5 }',
        '];',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  for (let s of stars) {',
        '    s.y += s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (Math.hypot(x - s.x, y - s.y) < 24) { score++; s.y = -10; }',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        '}'
      ].join('\n'),
      wrongNote: '모든 별의 speed가 2.5로 똑같아서 서로 다른 속도로 떨어지지 않아요.',
      test: function (makeSim, detectPlayer, isSamePlayer, _W, H, _lum, match) {
        var playerInfo = detectPlayer([]);
        var sim = makeSim(909);
        if (!sim.ok) return { compileError: sim.error };
        sim.step(6, []);
        var a = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); });
        sim.step(12, []);
        var b = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); });
        var pairs = match(a, b).filter(function (p) { return p.dy > 4 && p.a.y < H - 70; });
        var dys = pairs.map(function (p) { return p.dy; });
        var minDy = dys.length ? Math.min.apply(null, dys) : 0;
        var maxDy = dys.length ? Math.max.apply(null, dys) : 0;
        var diffSpeed = pairs.length >= 3 && (maxDy - minDy) >= 3;

        var sim2 = makeSim(909);
        var base = sim2.nums().length ? sim2.nums()[0].val : 0;
        var scored = false;
        for (var i = 0; i < 240; i++) {
          var sh = sim2.shapes();
          var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && s.y < H - 10; });
          items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
          var keys = [];
          if (p && items.length) {
            if (p.x < items[0].x - 4) keys.push('ArrowRight');
            else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
            if (p.y > items[0].y + 4 && items[0].y > 40) keys.push('ArrowUp');
          }
          sim2.step(1, keys);
          if (sim2.nums().length && sim2.nums()[0].val > base) { scored = true; break; }
        }
        return {
          passed: Boolean(pairs.length >= 3 && diffSpeed && scored),
          summary: (pairs.length >= 3 && diffSpeed && scored) ? '별마다 속도가 다르게 쏟아지고 점수도 올라가요!' : (!diffSpeed ? '별들의 낙하 속도 차이가 아직 작아요. (예: 1.8과 3.6처럼 섞어 보세요)' : '별 개수나 점수 증가를 확인해 주세요.'),
          checks: [
            { label: '동시에 떨어지는 별 3개 이상', pass: pairs.length >= 3, detail: pairs.length + '개' },
            { label: '별마다 다른 속도 확인', pass: diffSpeed, detail: '12프레임 이동폭 ' + Math.round(minDy) + '~' + Math.round(maxDy) },
            { label: '잡았을 때 점수 증가', pass: scored, detail: scored ? '통과' : '미확인' }
          ]
        };
      }
    },

    /* ======================== 10강 ======================== */
    {
      id: 10,
      part: '규칙과 긴장',
      title: '피해야 할 먹구름 등장',
      shortTitle: '먹구름과 목숨',
      goal: '피해야 할 먹구름과 목숨(3개)을 추가해 부딪히면 목숨이 줄어들게 해요.',
      minutes: '6분',
      experience: [
        '별을 줍기만 하면 절대 실패할 일이 없어서 30초쯤 지나면 긴장이 풀려 버려요. "잡아야 할 것"이 빛난다면, 이제 "피해야 할 것"도 내려와야 게임이 두근거려요.',
        '방금 배운 객체 목록을 그대로 써서 먹구름(`clouds`)을 만들어 볼까요? 그리고 부딪히면 줄어드는 목숨(`lives = 3`)을 화면 오른쪽 위에 표시해요.'
      ],
      challenge: '`clouds` 배열의 먹구름을 떨어뜨리고, 별지기와 부딪히면 `lives`가 1 줄고 구름이 다시 위로 올라가게 만드세요. 그리고 `draw()`에 `lives`도 보여 주세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 반대 규칙과 상태값 (lives)',
        body: '게임의 재미는 "보상(별 → 점수 +1)"과 "위험(먹구름 → 목숨 -1)"의 균형에서 생겨요. 그리고 한 번 부딪힌 구름을 바로 위로 리셋하지 않으면 1초에 60번 겹친 채로 판정돼서 목숨 3개가 순식간에 사라져 버려요!'
      },
      nextSpark: '별 충돌 코드를 복사해서 먹구름 충돌에도 또 적었네요! 똑같은 거리 계산이 두 군데에 생겼어요. 조금 더 깔끔하게 줄일 수 있을까요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '먹구름에 닿은 순간 `lives`를 줄이고 나면, 그 구름을 그 자리에 둬야 할까요, 위로 다시 보내야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '별 반복문과 똑같이 `for (let c of clouds)`로 구름을 내리고, 별지기와 거리가 `28` 미만이면 `lives = lives - 1;`, 구름 리셋, `sound(\'hit\');`를 실행하세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (Math.hypot(x - c.x, y - c.y) < 28) {\n  lives = lives - 1;\n  c.x = random(25, WIDTH - 25);\n  c.y = -20;\n  sound(\'hit\');\n}\n```' },
        { label: '4단계 · 해설', body: '`draw()`에 구름(`rect` 또는 어두운 `circle`)과 `text(\'목숨: \' + lives, WIDTH - 90, 14, \'#fca5a5\', 18);`를 그려 주면 위험이 한눈에 보여요. ♥♥ 같은 하트 기호로 그려도 잘 통과해요!' }
      ],
      checklist: ['별과 다른 모양·색의 먹구름이 내려와요', '별을 잡으면 점수가 올라가요', '먹구름에 닿으면 목숨이 줄어들어요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let lives = 3;',
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 3.0 },',
        '  { x: 240, y: 20, speed: 2.3 },',
        '  { x: 330, y: 80, speed: 3.5 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 290, y: -110, speed: 2.8 }',
        '];',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (Math.hypot(x - s.x, y - s.y) < 24) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    // 여기에 먹구름과 부딪혔을 때 lives를 줄이고 구름을 리셋하는 코드를 써 보세요!',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let lives = 3;',
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 3.0 },',
        '  { x: 240, y: 20, speed: 2.3 },',
        '  { x: 330, y: 80, speed: 3.5 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 290, y: -110, speed: 2.8 }',
        '];',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (Math.hypot(x - s.x, y - s.y) < 24) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (Math.hypot(x - c.x, y - c.y) < 28) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25);',
        '      c.y = -20;',
        "      sound('hit');",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 220, pts = 0, hp = 3;',
        'let gems = [{ x: 80, y: 0, v: 2.2 }, { x: 220, y: 40, v: 3.1 }, { x: 320, y: 15, v: 2.6 }];',
        'let rocks = [{ x: 140, y: 0, v: 2.5 }, { x: 280, y: -40, v: 2.9 }];',
        'function update() {',
        "  if (key('ArrowRight')) px += 5;",
        "  if (key('ArrowLeft')) px -= 5;",
        "  if (key('ArrowUp')) py -= 5;",
        "  if (key('ArrowDown')) py += 5;",
        '  px = Math.max(16, Math.min(WIDTH - 16, px));',
        '  py = Math.max(16, Math.min(HEIGHT - 16, py));',
        '  for (let g of gems) {',
        '    g.y += g.v;',
        '    if (Math.hypot(px - g.x, py - g.y) < 25) { pts++; g.y = -10; g.x = random(20, WIDTH - 20); }',
        '    if (g.y > HEIGHT + 10) { g.y = -10; g.x = random(20, WIDTH - 20); }',
        '  }',
        '  for (let r of rocks) {',
        '    r.y += r.v;',
        '    if (Math.hypot(px - r.x, py - r.y) < 28) { hp--; r.y = -20; r.x = random(20, WIDTH - 20); }',
        '    if (r.y > HEIGHT + 10) { r.y = -20; r.x = random(20, WIDTH - 20); }',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let g of gems) circle(g.x, g.y, 8, '#a5f3fc');",
        "  for (let r of rocks) circle(r.x, r.y, 14, '#7c3aed');",
        "  circle(px, py, 16, '#ffd166');",
        "  text('점수 ' + pts, 14, 14, '#fff', 18);",
        "  text('♥'.repeat(Math.max(0, hp)), WIDTH - 80, 14, '#fb7185', 18);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0, lives = 3;',
        'let stars = [{ x: 60, y: 0, speed: 2.2 }, { x: 200, y: 40, speed: 3.1 }, { x: 320, y: 10, speed: 2.6 }];',
        'let clouds = [{ x: 110, y: -20, speed: 2.4 }, { x: 290, y: -80, speed: 2.9 }];',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  for (let s of stars) {',
        '    s.y += s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (Math.hypot(x - s.x, y - s.y) < 24) { score++; s.y = -10; }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y += c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      wrongNote: '먹구름이 내려오긴 하는데, 부딪혀도 lives가 줄어들지 않아요.',
      test: function (makeSim, detectPlayer, isSamePlayer, _W, H) {
        var playerInfo = detectPlayer([]);
        var probe = makeSim(1010);
        if (!probe.ok) return { compileError: probe.error };
        probe.step(30, []);
        var clusterMap = {};
        probe.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); }).forEach(function (s) {
          var key = s.kind + '|' + s.c.toLowerCase();
          if (!clusterMap[key]) clusterMap[key] = true;
        });
        var clusters = Object.keys(clusterMap);
        if (clusters.length < 2) {
          return {
            passed: false,
            summary: '별과 구분되는 먹구름(다른 모양이나 색)이 보이지 않아요.',
            checks: [{ label: '별과 먹구름 2종류 이상 구분', pass: false, detail: '감지된 종류: ' + clusters.length }]
          };
        }

        function testCluster(targetKey) {
          var sim = makeSim(1010);
          var base = sim.nums().map(function (n) { return n.val; });
          var inc = false, dec = false;
          for (var i = 0; i < 320; i++) {
            var sh = sim.shapes();
            var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
            var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === targetKey && s.y < H - 10; });
            items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
            var keys = [];
            if (p && items.length) {
              if (p.x < items[0].x - 4) keys.push('ArrowRight');
              else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
              if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
            }
            sim.step(1, keys);
            var now = sim.nums().map(function (n) { return n.val; });
            for (var k = 0; k < Math.min(base.length, now.length); k++) {
              if (now[k] > base[k]) inc = true;
              if (now[k] < base[k]) dec = true;
            }
            if (inc || dec) break;
          }
          return { inc: inc, dec: dec };
        }

        var gotStar = false, hitCloud = false;
        clusters.forEach(function (ck) {
          var r = testCluster(ck);
          if (r.inc) gotStar = true;
          if (r.dec) hitCloud = true;
        });
        var passed = Boolean(gotStar && hitCloud);
        return {
          passed: passed,
          summary: passed ? '별은 점수를 올리고, 먹구름은 목숨을 줄여요!' : (!hitCloud ? '먹구름에 부딪혔을 때 목숨 숫자가 줄어들지 않았어요.' : '별을 잡았을 때 점수가 오르지 않았어요.'),
          checks: [
            { label: '별과 먹구름 2종류 이상 등장', pass: true, detail: clusters.length + '종류 확인' },
            { label: '별 충돌 → 점수 증가', pass: gotStar, detail: gotStar ? '통과' : '미확인' },
            { label: '먹구름 충돌 → 목숨 감소', pass: hitCloud, detail: hitCloud ? '통과' : '미확인' }
          ]
        };
      }
    },

    /* ======================== 11강 ======================== */
    {
      id: 11,
      part: '규칙과 긴장',
      title: '똑같은 거리 계산을 도구로',
      shortTitle: '매개변수와 return',
      goal: '별과 구름에 두 번 적혀 있던 충돌 계산을 `isHit(item, range)` 함수 하나로 합쳐요.',
      minutes: '4분',
      experience: [
        '코드를 찬찬히 내려다보세요. 별 충돌할 때도 `Math.hypot(x - s.x, y - s.y) < 24`, 먹구름 충돌할 때도 `Math.hypot(x - c.x, y - c.y) < 28`을 똑같이 적었어요. 나중에 주인공 크기가 바뀌면 두 군데, 아니 하트 아이템까지 생기면 세 군데를 다 찾아 고쳐야 해요.',
        '함수에 "누구랑", "얼마나 가까우면"이라는 재료를 건네주고, "닿았어(true) / 안 닿았어(false)"라는 대답을 돌려받게 만들면 딱 한 군데만 고치면 돼요.'
      ],
      challenge: '`function isHit(item, range) { return Math.hypot(x - item.x, y - item.y) < range; }`를 만들고, 별과 구름의 `if`문에서 모두 `isHit(...)`를 써 보세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 매개변수와 return',
        body: '함수 괄호 안에 적는 `item`, `range`처럼 바깥에서 건네받는 재료를 매개변수라고 해요. 그리고 `return`은 함수가 계산한 결과를 호출한 자리로 돌려주는 말이에요. 덕분에 `if (isHit(s, 24))`처럼 사람 말에 가까운 깔끔한 코드가 완성돼요!'
      },
      nextSpark: '목숨이 3, 2, 1로 줄다가… 어, 잠깐만요! 0이 됐는데도 게임이 안 끝나고 `-1, -2, -3`으로 계속 내려가요!',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '`isHit(item, range)`가 `if` 조건 자리에 들어가려면 어떤 값(참/거짓)을 돌려줘야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '`return` 뒤에 비교식 `Math.hypot(x - item.x, y - item.y) < range`를 적고, 별에는 `if (isHit(s, 24))`, 구름에는 `if (isHit(c, 28))`처럼 바꿔 주세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nfunction isHit(item, range) {\n  return Math.hypot(x - item.x, y - item.y) < range;\n}\n```' },
        { label: '4단계 · 해설', body: '`return`을 깜빡하면 함수가 아무 대답도 하지 않아(`undefined`) 충돌이 영원히 거짓이 돼요! 꼭 `return`을 적어 주세요.' }
      ],
      checklist: ['별 충돌 시 점수가 정상으로 올라가요', '먹구름 충돌 시 목숨이 정상으로 줄어요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let lives = 3;',
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 3.0 },',
        '  { x: 240, y: 20, speed: 2.3 },',
        '  { x: 330, y: 80, speed: 3.5 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 290, y: -110, speed: 2.8 }',
        '];',
        '',
        'function isHit(item, range) {',
        '  // return을 써서 거리가 range보다 작은지 돌려주세요!',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25);',
        '      c.y = -20;',
        "      sound('hit');",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let lives = 3;',
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 3.0 },',
        '  { x: 240, y: 20, speed: 2.3 },',
        '  { x: 330, y: 80, speed: 3.5 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 290, y: -110, speed: 2.8 }',
        '];',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20);',
        '      s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25);',
        '      c.y = -20;',
        "      sound('hit');",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      altSolution: [
        'let x = 200, y = 220, score = 0, lives = 3;',
        'let stars = [{ x: 60, y: 0, speed: 2.2 }, { x: 200, y: 30, speed: 3.0 }, { x: 330, y: 10, speed: 2.5 }];',
        'let clouds = [{ x: 120, y: -20, speed: 2.3 }, { x: 280, y: -90, speed: 2.8 }];',
        'function touched(ax, ay, bx, by, r) {',
        '  let dx = ax - bx, dy = ay - by;',
        '  return dx * dx + dy * dy < r * r;',
        '}',
        'function update() {',
        "  if (key('ArrowRight')) x += 4.5;",
        "  if (key('ArrowLeft')) x -= 4.5;",
        "  if (key('ArrowUp')) y -= 4.5;",
        "  if (key('ArrowDown')) y += 4.5;",
        '  x = Math.max(16, Math.min(WIDTH - 16, x));',
        '  y = Math.max(16, Math.min(HEIGHT - 16, y));',
        '  for (let s of stars) {',
        '    s.y += s.speed;',
        '    if (s.y > HEIGHT + 10) { s.y = -10; s.x = random(20, WIDTH - 20); }',
        '    if (touched(x, y, s.x, s.y, 24)) { score++; s.y = -10; s.x = random(20, WIDTH - 20); }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y += c.speed;',
        '    if (c.y > HEIGHT + 20) { c.y = -20; c.x = random(20, WIDTH - 20); }',
        '    if (touched(x, y, c.x, c.y, 28)) { lives--; c.y = -20; c.x = random(20, WIDTH - 20); }',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0, lives = 3;',
        'let stars = [{ x: 60, y: 0, speed: 2.2 }, { x: 200, y: 30, speed: 3.0 }, { x: 330, y: 10, speed: 2.5 }];',
        'let clouds = [{ x: 120, y: -20, speed: 2.3 }, { x: 280, y: -90, speed: 2.8 }];',
        'function isHit(item, range) {',
        '  Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        'function update() {',
        "  if (key('ArrowRight')) x += speed;",
        "  if (key('ArrowLeft')) x -= speed;",
        '  for (let s of stars) { s.y += s.speed; if (isHit(s, 24)) { score++; s.y = -10; } }',
        '  for (let c of clouds) { c.y += c.speed; if (isHit(c, 28)) { lives--; c.y = -20; } }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        '}'
      ].join('\n'),
      wrongNote: 'isHit() 안에 return이 빠져 있어서 항상 거짓처럼 동작해 아무것도 충돌하지 않아요.',
      test: function (makeSim, detectPlayer, isSamePlayer, _W, H) {
        var playerInfo = detectPlayer([]);
        var probe = makeSim(1111);
        if (!probe.ok) return { compileError: probe.error };
        probe.step(30, []);
        var clusterMap = {};
        probe.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); }).forEach(function (s) {
          clusterMap[s.kind + '|' + s.c.toLowerCase()] = true;
        });
        var clusters = Object.keys(clusterMap);
        var gotStar = false, hitCloud = false;
        clusters.forEach(function (ck) {
          var sim = makeSim(1111);
          var base = sim.nums().map(function (n) { return n.val; });
          for (var i = 0; i < 320; i++) {
            var sh = sim.shapes();
            var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
            var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === ck && s.y < H - 10; });
            items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
            var keys = [];
            if (p && items.length) {
              if (p.x < items[0].x - 4) keys.push('ArrowRight');
              else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
              if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
            }
            sim.step(1, keys);
            var now = sim.nums().map(function (n) { return n.val; });
            for (var k = 0; k < Math.min(base.length, now.length); k++) {
              if (now[k] > base[k]) { gotStar = true; i = 999; break; }
              if (now[k] < base[k]) { hitCloud = true; i = 999; break; }
            }
          }
        });
        var passed = Boolean(gotStar && hitCloud);
        return {
          passed: passed,
          summary: passed ? 'isHit() 도구 하나로 별·구름 충돌이 모두 깔끔하게 동작해요!' : '별 충돌 또는 구름 충돌이 동작하지 않았어요. return이 있는지 확인해 보세요!',
          checks: [
            { label: '별 충돌로 점수 증가', pass: gotStar, detail: gotStar ? '통과' : '미확인' },
            { label: '먹구름 충돌로 목숨 감소', pass: hitCloud, detail: hitCloud ? '통과' : '미확인' }
          ]
        };
      }
    },

    /* ======================== 12강 ======================== */
    {
      id: 12,
      part: '게임의 완성',
      title: '끝나야 진짜 게임이지',
      shortTitle: '게임 오버와 재시작',
      goal: '목숨이 0이 되면 게임 오버 화면을 보여 주고, `Enter`·`R`·스페이스로 다시 시작해요.',
      minutes: '6분',
      experience: [
        '먹구름에 일부러 3번, 4번 부딪혀 보세요. 목숨이 `0`을 지나 `-1, -2, -3...`으로 끝없이 내려가요. 끝이 없으면 새로 시작하는 설렘도, 기록을 깨는 재미도 없어요.',
        '지금 게임이 "놀고 있는 중(`\'play\'`)"인지 "끝난 상태(`\'over\'`)"인지 기억하는 변수를 하나 두면 모든 게 깔끔해져요!'
      ],
      challenge: '`state` 변수(`\'play\'` / `\'over\'`)와 `resetGame()` 함수를 만들어서, `lives <= 0`이면 `state = \'over\'`로 바꾸고 움직임을 멈추세요. 그리고 `Enter`·`r`·스페이스 키를 누르면 점수와 목숨을 초기화해 다시 시작하게 해 보세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 상태 머신 (State Machine)',
        body: '프로그램이 지금 어느 장면에 있는지(`\'title\'`, `\'play\'`, `\'over\'`) 이름표 하나로 관리하는 방식을 상태 머신이라고 해요. `update()` 맨 위에서 `if (state === \'over\')`를 먼저 확인하고 `return;`으로 빠져나오면, 게임이 끝났을 때 별지기가 움직이거나 점수가 몰래 오르는 버그가 깔끔히 사라져요!'
      },
      nextSpark: '와, 이제 죽으면 끝나고 다시 시작도 되는 진짜 게임이 됐어요! 그런데 20점을 넘어도 속도가 처음과 똑같아서 조금 느슨해지네요.',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '게임이 끝났을 때 `update()`에서 더 이상 별과 별지기를 움직이지 않게 하려면 맨 위에 어떤 문장을 써야 할까요?' },
        { label: '2단계 · 방향 잡기', body: '`if (state === \'over\') { if (key(\'Enter\') || key(\'r\') || key(\' \')) resetGame(); return; }`을 `update()` 맨 위에 두고, `lives <= 0`이면 `state = \'over\'; sound(\'over\');`를 실행해요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (state === \'over\') {\n  if (key(\'Enter\') || key(\'r\') || key(\' \')) {\n    resetGame();\n  }\n  return;\n}\n```' },
        { label: '4단계 · 해설', body: '`resetGame()` 안에서는 `score = 0; lives = 3; x = 200; y = 220; state = \'play\';`처럼 모든 값을 처음 상태로 돌려주고, 별·구름 위치도 위쪽(`-10`~`-120`)으로 올려 줘야 다시 시작하자마자 부딪히지 않아요!' }
      ],
      checklist: ['목숨이 0이 되면 게임 오버 문구가 뜨고 움직임이 멈춰요', 'Enter / R / 스페이스로 점수 0, 목숨 3으로 다시 시작해요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let lives = 3;',
        "let state = 'play';",
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 3.0 },',
        '  { x: 240, y: 20, speed: 2.3 },',
        '  { x: 330, y: 80, speed: 3.5 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.4 },',
        '  { x: 250, y: -90, speed: 2.8 },',
        '  { x: 340, y: -150, speed: 2.6 }',
        '];',
        '',
        'function resetGame() {',
        '  x = 200; y = 220; score = 0; lives = 3;',
        '  for (let i = 0; i < stars.length; i++) {',
        '    stars[i].x = random(20, WIDTH - 20); stars[i].y = -20 - i * 40;',
        '  }',
        '  for (let i = 0; i < clouds.length; i++) {',
        '    clouds[i].x = random(25, WIDTH - 25); clouds[i].y = -30 - i * 60;',
        '  }',
        "  state = 'play';",
        '}',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  // state가 'over'일 때 다시 시작 키를 기다리고 return;으로 멈춰 보세요!",
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20); s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25); c.y = -20;',
        "      sound('hit');",
        '      // 목숨이 0 이하가 되면 게임 오버로 바꿔 보세요!',
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        "  if (state === 'over') {",
        "    rect(60, 92, 280, 96, '#0f1a18');",
        "    text('게임 오버! 점수: ' + score, 108, 114, '#ffd166', 20);",
        "    text('Enter · R · 스페이스로 다시 시작', 82, 150, '#f4efe6', 15);",
        '  }',
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let lives = 3;',
        "let state = 'play';",
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 3.0 },',
        '  { x: 240, y: 20, speed: 2.3 },',
        '  { x: 330, y: 80, speed: 3.5 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.4 },',
        '  { x: 250, y: -90, speed: 2.8 },',
        '  { x: 340, y: -150, speed: 2.6 }',
        '];',
        '',
        'function resetGame() {',
        '  x = 200; y = 220; score = 0; lives = 3;',
        '  for (let i = 0; i < stars.length; i++) {',
        '    stars[i].x = random(20, WIDTH - 20); stars[i].y = -20 - i * 40;',
        '  }',
        '  for (let i = 0; i < clouds.length; i++) {',
        '    clouds[i].x = random(25, WIDTH - 25); clouds[i].y = -30 - i * 60;',
        '  }',
        "  state = 'play';",
        '}',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  if (state === 'over') {",
        "    if (key('Enter') || key('r') || key(' ')) {",
        '      resetGame();',
        "      sound('start');",
        '    }',
        '    return;',
        '  }',
        '',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      s.x = random(20, WIDTH - 20); s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25); c.y = -20;',
        "      sound('hit');",
        '      if (lives <= 0) {',
        "        state = 'over';",
        "        sound('over');",
        '      }',
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        "  if (state === 'over') {",
        "    rect(60, 92, 280, 96, '#0f1a18');",
        "    text('게임 오버! 점수: ' + score, 108, 114, '#ffd166', 20);",
        "    text('Enter · R · 스페이스로 다시 시작', 82, 150, '#f4efe6', 15);",
        '  }',
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 220, pts = 0, hp = 3, isOver = false;',
        'let stars = [{ x: 90, y: 0, v: 2.3 }, { x: 240, y: 40, v: 3.1 }, { x: 320, y: 10, v: 2.6 }];',
        'let clouds = [{ x: 140, y: -10, v: 2.6 }, { x: 260, y: -60, v: 2.9 }, { x: 340, y: -120, v: 2.8 }];',
        'function update() {',
        '  if (isOver) {',
        "    if (key('r')) { isOver = false; pts = 0; hp = 3; px = 200; py = 220; clouds.forEach(function (c, i) { c.y = -40 - i * 60; }); }",
        '    return;',
        '  }',
        "  if (key('ArrowRight')) px += 5; if (key('ArrowLeft')) px -= 5;",
        "  if (key('ArrowUp')) py -= 5; if (key('ArrowDown')) py += 5;",
        '  px = Math.max(16, Math.min(WIDTH - 16, px)); py = Math.max(16, Math.min(HEIGHT - 16, py));',
        '  for (let s of stars) { s.y += s.v; if (s.y > HEIGHT) { s.y = -10; s.x = random(20, WIDTH - 20); } if (Math.hypot(px - s.x, py - s.y) < 24) { pts++; s.y = -10; } }',
        '  for (let c of clouds) { c.y += c.v; if (c.y > HEIGHT) { c.y = -20; c.x = random(20, WIDTH - 20); } if (Math.hypot(px - c.x, py - c.y) < 28) { hp--; c.y = -20; if (hp <= 0) isOver = true; } }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#475569');",
        "  circle(px, py, 16, '#ffd166');",
        "  text('점수 ' + pts, 14, 14, '#fff', 18);",
        "  text('목숨 ' + hp, WIDTH - 90, 14, '#fca5a5', 18);",
        "  if (isOver) text('끝! R로 다시', 135, 130, '#ffd166', 22);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0, lives = 3, state = \'play\';',
        'let stars = [{ x: 60, y: 0, speed: 2.2 }, { x: 200, y: 40, speed: 3.0 }, { x: 320, y: 10, speed: 2.6 }];',
        'let clouds = [{ x: 110, y: -20, speed: 2.6 }, { x: 250, y: -80, speed: 2.9 }];',
        'function isHit(i, r) { return Math.hypot(x - i.x, y - i.y) < r; }',
        'function update() {',
        "  if (key('ArrowRight')) x += speed; if (key('ArrowLeft')) x -= speed;",
        '  for (let s of stars) { s.y += s.speed; if (isHit(s, 24)) { score++; s.y = -10; } }',
        '  for (let c of clouds) {',
        '    c.y += c.speed;',
        '    if (c.y > HEIGHT + 20) c.y = -20;',
        "    if (isHit(c, 28)) { lives--; c.y = -20; if (lives <= 0) state = 'over'; }",
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score, 16, 14, '#f4efe6', 18);",
        "  text('목숨: ' + lives, WIDTH - 96, 14, '#fca5a5', 18);",
        "  if (state === 'over') text('게임 오버', 140, 120, '#ffd166', 22);",
        '}'
      ].join('\n'),
      wrongNote: "state = 'over'로 바꾸긴 했지만 update() 맨 위에서 멈추지 않고 재시작 처리도 빠져 있어요.",
      test: function (makeSim, detectPlayer, isSamePlayer, _W, H) {
        var playerInfo = detectPlayer([]);
        if (!playerInfo) return { passed: false, summary: '주인공을 찾지 못했어요.', checks: [] };

        // 먹구름 클러스터 찾기 (부딪히면 숫자가 줄어드는 종류)
        var probe = makeSim(1212);
        if (!probe.ok) return { compileError: probe.error };
        probe.step(30, []);
        var clusterMap = {};
        probe.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); }).forEach(function (s) {
          clusterMap[s.kind + '|' + s.c.toLowerCase()] = true;
        });
        var clusters = Object.keys(clusterMap);
        var hazardKey = null;
        clusters.forEach(function (ck) {
          if (hazardKey) return;
          var sTest = makeSim(1212);
          var base = sTest.nums().map(function (n) { return n.val; });
          for (var i = 0; i < 240; i++) {
            var sh = sTest.shapes();
            var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
            var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === ck && s.y < H - 10; });
            items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
            var keys = [];
            if (p && items.length) {
              if (p.x < items[0].x - 4) keys.push('ArrowRight');
              else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
              if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
            }
            sTest.step(1, keys);
            var now = sTest.nums().map(function (n) { return n.val; });
            for (var k = 0; k < Math.min(base.length, now.length); k++) {
              if (now[k] < base[k]) { hazardKey = ck; break; }
            }
            if (hazardKey) break;
          }
        });
        if (!hazardKey) return { passed: false, summary: '부딪히면 목숨이 줄어드는 먹구름을 찾지 못했어요.', checks: [] };

        var sim = makeSim(1212);
        var startTexts = sim.texts().map(function (t) { return t.s.replace(/\d+/g, '#'); }).join('|');
        var overReached = false;
        for (var i = 0; i < 750; i++) {
          var sh = sim.shapes();
          var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === hazardKey && s.y < H - 10; });
          items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
          var keys = [];
          if (p && items.length) {
            if (p.x < items[0].x - 4) keys.push('ArrowRight');
            else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
            if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
          }
          sim.step(1, keys);
          var nowTexts = sim.texts().map(function (t) { return t.s.replace(/\d+/g, '#'); }).join('|');
          if (nowTexts !== startTexts) { overReached = true; break; }
        }

        // 게임 오버 상태에서 플레이어가 멈춰 있는지 확인
        var pOver0 = sim.shapes().filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
        sim.step(15, ['ArrowRight']);
        var pOver1 = sim.shapes().filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
        sim.step(15, ['ArrowLeft']);
        var pOver2 = sim.shapes().filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
        var frozen = !pOver0 || (pOver1 && Math.abs(pOver1.x - pOver0.x) < 2 && pOver2 && Math.abs(pOver2.x - pOver0.x) < 2);

        // Enter, r, Space 중 하나로 재시작 확인
        var restartOk = false;
        var restartKeys = ['Enter', 'r', ' '];
        for (var rk = 0; rk < restartKeys.length; rk++) {
          sim.step(3, [restartKeys[rk]]);
          sim.step(4, []);
          var afterTexts = sim.texts().map(function (t) { return t.s.replace(/\d+/g, '#'); }).join('|');
          var rp0 = sim.shapes().filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          sim.step(12, ['ArrowRight']);
          var rp1 = sim.shapes().filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          if (afterTexts === startTexts && rp0 && rp1 && Math.abs(rp1.x - rp0.x) > 10) {
            restartOk = true;
            break;
          }
        }
        var passed = Boolean(overReached && frozen && restartOk);
        return {
          passed: passed,
          summary: passed ? '게임 오버 정지와 다시 시작이 모두 완벽해요!' : (!overReached ? '목숨이 0이 되어도 게임 오버 화면이 뜨지 않았어요.' : (!frozen ? '게임 오버 화면인데도 별지기가 계속 움직여요.' : '재시작 키(Enter/R/스페이스)가 동작하지 않았어요.')),
          checks: [
            { label: '목숨 0 → 게임 오버 화면 전환', pass: overReached, detail: overReached ? '전환됨' : '미전환' },
            { label: '게임 오버 중 움직임 정지', pass: frozen, detail: frozen ? '정지 확인' : '아직 움직임' },
            { label: '재시작 키로 처음 상태 복귀', pass: restartOk, detail: restartOk ? '복귀 확인' : '미복귀' }
          ]
        };
      }
    },

    /* ======================== 13강 ======================== */
    {
      id: 13,
      part: '게임의 완성',
      title: '점점 빨라지는 긴장감',
      shortTitle: '난이도와 최고 기록',
      goal: '점수가 오를수록 별과 먹구름이 빨라지고, 최고 점수(`best`)를 기억하게 해요.',
      minutes: '4분',
      experience: [
        '게임을 3판쯤 직접 해 보면 곧 알게 돼요. 1점일 때나 15점일 때나 속도가 늘 똑같으면, 조금 익숙해지는 순간 긴장감이 사라져요.',
        '그리고 아깝게 게임 오버가 됐을 때 "아까 내가 몇 점까지 갔더라?" 하고 최고 기록을 남겨 두면 한 판만 더 하고 싶어져요. (누구와 경쟁하는 순위표가 아니라, 어제의 나와 소소하게 비교하는 기록이에요!)'
      ],
      challenge: '`let levelBoost = score * 0.15;`처럼 점수에 따라 늘어나는 속도를 별과 먹구름의 `y` 이동에 더해 주세요. 그리고 `if (score > best) best = score;`로 최고 기록도 화면에 띄워 보세요.',
      afterConcept: {
        term: '방금 쓴 것의 이름: 난이도 곡선 (Difficulty Curve)',
        body: '처음엔 천천히 익히다가 점점 도전감이 커지도록 숫자를 조절하는 설계를 난이도 곡선이라고 해요. 너무 급하게 올리면(`score * 2`) 금방 불가능해지고, `Math.min(4, score * 0.15)`처럼 상한선을 두면 오래 놀아도 쾌적해요!'
      },
      nextSpark: '게임의 뼈대는 이제 거의 완성됐어요! 딱 하나, 파일 열자마자 다짜고짜 구름이 떨어지기 전에 인사를 건네는 시작 화면을 만들고 내 파일로 들고 떠나 볼까요?',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '점수 `score`가 0일 때는 0이 되고, 10점일 때는 1.5 정도가 되는 식은 어떻게 만들 수 있을까요?' },
        { label: '2단계 · 방향 잡기', body: '`update()` 안에 `let boost = Math.min(4, score * 0.18);`를 만들고, 별과 구름을 내릴 때 `s.y += s.speed + boost;`로 바꿔 주세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nlet boost = Math.min(4, score * 0.18);\nfor (let s of stars) {\n  s.y = s.y + s.speed + boost;\n  ...\n}\nif (score > best) best = score;\n```' },
        { label: '4단계 · 해설', body: '`resetGame()`에서는 `score`만 0으로 초기화하고 `best`는 건드리지 않아야 다음 판에도 최고 기록이 남아요!' }
      ],
      checklist: ['점수가 높을 때 별/구름이 처음보다 더 빠르게 내려와요', '최고 기록(best)이 다시 시작해도 유지돼요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let best = 0;',
        'let lives = 3;',
        "let state = 'play';",
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 2.8 },',
        '  { x: 240, y: 20, speed: 2.2 },',
        '  { x: 330, y: 80, speed: 3.2 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 250, y: -110, speed: 2.6 },',
        '  { x: 340, y: -170, speed: 2.4 }',
        '];',
        '',
        'function resetGame() {',
        '  x = 200; y = 220; score = 0; lives = 3;',
        '  for (let i = 0; i < stars.length; i++) { stars[i].x = random(20, WIDTH - 20); stars[i].y = -20 - i * 40; }',
        '  for (let i = 0; i < clouds.length; i++) { clouds[i].x = random(25, WIDTH - 25); clouds[i].y = -30 - i * 65; }',
        "  state = 'play';",
        '}',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  if (state === 'over') {",
        "    if (key('Enter') || key('r') || key(' ')) { resetGame(); sound('start'); }",
        '    return;',
        '  }',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  // 점수에 비례해 빨라지는 값을 구해 s.y와 c.y 이동에 더해 보세요!',
        '  let boost = 0;',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed + boost;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      if (score > best) best = score;',
        '      s.x = random(20, WIDTH - 20); s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed + boost;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25); c.y = -20;',
        "      sound('hit');",
        "      if (lives <= 0) { state = 'over'; sound('over'); }",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score + '  최고: ' + best, 14, 14, '#f4efe6', 16);",
        "  text('목숨: ' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        "  if (state === 'over') {",
        "    rect(60, 92, 280, 96, '#0f1a18');",
        "    text('게임 오버! 점수: ' + score, 108, 114, '#ffd166', 20);",
        "    text('Enter · R · 스페이스로 다시 시작', 82, 150, '#f4efe6', 15);",
        '  }',
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let best = 0;',
        'let lives = 3;',
        "let state = 'play';",
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 2.8 },',
        '  { x: 240, y: 20, speed: 2.2 },',
        '  { x: 330, y: 80, speed: 3.2 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 250, y: -110, speed: 2.6 },',
        '  { x: 340, y: -170, speed: 2.4 }',
        '];',
        '',
        'function resetGame() {',
        '  x = 200; y = 220; score = 0; lives = 3;',
        '  for (let i = 0; i < stars.length; i++) { stars[i].x = random(20, WIDTH - 20); stars[i].y = -20 - i * 40; }',
        '  for (let i = 0; i < clouds.length; i++) { clouds[i].x = random(25, WIDTH - 25); clouds[i].y = -30 - i * 65; }',
        "  state = 'play';",
        '}',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  if (state === 'over') {",
        "    if (key('Enter') || key('r') || key(' ')) { resetGame(); sound('start'); }",
        '    return;',
        '  }',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  let boost = Math.min(4, score * 0.25);',
        '',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed + boost;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      if (score > best) best = score;',
        '      s.x = random(20, WIDTH - 20); s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed + boost;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25); c.y = -20;',
        "      sound('hit');",
        "      if (lives <= 0) { state = 'over'; sound('over'); }",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score + '  최고: ' + best, 14, 14, '#f4efe6', 16);",
        "  text('목숨: ' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        "  if (state === 'over') {",
        "    rect(60, 92, 280, 96, '#0f1a18');",
        "    text('게임 오버! 점수: ' + score, 108, 114, '#ffd166', 20);",
        "    text('Enter · R · 스페이스로 다시 시작', 82, 150, '#f4efe6', 15);",
        '  }',
        '}'
      ].join('\n'),
      altSolution: [
        'let x = 200, y = 220, score = 0, high = 0, lives = 3, mode = \'play\';',
        'let stars = [{ x: 60, y: 0, v: 2.0 }, { x: 160, y: 30, v: 2.5 }, { x: 260, y: 15, v: 2.3 }, { x: 340, y: 50, v: 2.9 }];',
        'let clouds = [{ x: 120, y: -40, v: 2.0 }, { x: 300, y: -120, v: 2.4 }];',
        'function update() {',
        "  if (mode === 'over') { if (key('Enter')) { mode = 'play'; score = 0; lives = 3; } return; }",
        "  if (key('ArrowRight')) x += 5; if (key('ArrowLeft')) x -= 5;",
        "  if (key('ArrowUp')) y -= 5; if (key('ArrowDown')) y += 5;",
        '  x = Math.max(16, Math.min(WIDTH - 16, x)); y = Math.max(16, Math.min(HEIGHT - 16, y));',
        '  let factor = 1 + score * 0.14;',
        '  for (let s of stars) {',
        '    s.y += s.v * factor;',
        '    if (s.y > HEIGHT + 10) { s.y = -10; s.x = random(20, WIDTH - 20); }',
        '    if (Math.hypot(x - s.x, y - s.y) < 26) { score++; if (score > high) high = score; s.y = -10; s.x = random(20, WIDTH - 20); }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y += c.v * factor;',
        '    if (c.y > HEIGHT + 20) { c.y = -20; c.x = random(20, WIDTH - 20); }',
        '    if (Math.hypot(x - c.x, y - c.y) < 26) { lives--; c.y = -20; if (lives <= 0) mode = \'over\'; }',
        '  }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 16, c.y - 10, 32, 20, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수:' + score + ' 최고:' + high, 14, 14, '#fff', 16);",
        "  text('목숨:' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        "  if (mode === 'over') text('종료! Enter', 140, 120, '#ffd166', 22);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0, best = 0, lives = 3, state = \'play\';',
        'let stars = [{ x: 60, y: 0, speed: 1.8 }, { x: 140, y: 60, speed: 2.8 }, { x: 240, y: 20, speed: 2.2 }, { x: 330, y: 80, speed: 3.2 }];',
        'let clouds = [{ x: 110, y: -30, speed: 2.2 }, { x: 250, y: -110, speed: 2.6 }];',
        'function isHit(i, r) { return Math.hypot(x - i.x, y - i.y) < r; }',
        'function update() {',
        "  if (key('ArrowRight')) x += speed; if (key('ArrowLeft')) x -= speed;",
        '  let boost = score * 0.25;',
        '  for (let s of stars) {',
        '    s.y += s.speed;',
        '    if (s.y > HEIGHT + 10) s.y = -10;',
        '    if (isHit(s, 24)) { score++; if (score > best) best = score; s.y = -10; }',
        '  }',
        '  for (let c of clouds) { c.y += c.speed; if (c.y > HEIGHT + 20) c.y = -20; if (isHit(c, 28)) { lives--; c.y = -20; } }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score + ' 최고: ' + best, 14, 14, '#f4efe6', 16);",
        "  text('목숨: ' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        '}'
      ].join('\n'),
      wrongNote: 'boost를 계산만 해 두고 s.y += s.speed 뒤에 더하지 않아서 속도가 그대로예요.',
      test: function (makeSim, detectPlayer, isSamePlayer, _W, H, _lum, match) {
        var playerInfo = detectPlayer([]);
        if (!playerInfo) return { passed: false, summary: '주인공을 찾지 못했어요.', checks: [] };

        function measureAvgSpeed(sim, starKey) {
          var s1 = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo) && (!starKey || (s.kind + '|' + s.c.toLowerCase()) === starKey) && s.y > 0 && s.y < H - 80; });
          sim.step(6, []);
          var s2 = sim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo) && (!starKey || (s.kind + '|' + s.c.toLowerCase()) === starKey) && s.y > 0 && s.y < H - 60; });
          var pairs = match(s1, s2).filter(function (p) { return p.dy > 1 && p.dy < 60; });
          if (!pairs.length) return 0;
          var sum = 0;
          for (var i = 0; i < pairs.length; i++) sum += pairs[i].dy / 6;
          return sum / pairs.length;
        }

        // 점수 올라가는 별 클러스터 식별
        var probe = makeSim(1313);
        if (!probe.ok) return { compileError: probe.error };
        probe.step(40, []);
        var clusterMap = {};
        probe.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); }).forEach(function (s) {
          clusterMap[s.kind + '|' + s.c.toLowerCase()] = true;
        });
        var starKey = null;
        Object.keys(clusterMap).forEach(function (ck) {
          if (starKey) return;
          var st = makeSim(1313);
          var base = st.nums().length ? st.nums()[0].val : 0;
          for (var i = 0; i < 320; i++) {
            var sh = st.shapes();
            var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
            var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === ck && s.y > -20 && s.y < H - 10; });
            items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
            var keys = [];
            if (p && items.length) {
              if (p.x < items[0].x - 4) keys.push('ArrowRight');
              else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
              if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
            }
            st.step(1, keys);
            if (st.nums().length && st.nums()[0].val > base) { starKey = ck; break; }
          }
        });
        if (!starKey) return { passed: false, summary: '별을 잡아 점수를 올릴 수 없었어요.', checks: [] };

        var sim = makeSim(1313);
        sim.step(12, []);
        var earlySpeed = measureAvgSpeed(sim, starKey);
        var startScore = sim.nums().length ? sim.nums()[0].val : 0;
        var curScore = startScore;
        for (var i = 0; i < 550 && curScore < startScore + 4; i++) {
          var sh = sim.shapes();
          var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
          var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === starKey && s.y < H - 10; });
          items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
          var keys = [];
          if (p && items.length) {
            if (p.x < items[0].x - 4) keys.push('ArrowRight');
            else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
            if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
          }
          sim.step(1, keys);
          var ns = sim.nums();
          if (ns.length && ns[0].val > curScore) curScore = ns[0].val;
        }
        var lateSpeed = measureAvgSpeed(sim, starKey);
        var faster = curScore >= startScore + 3 && lateSpeed > earlySpeed + 0.15;
        return {
          passed: faster,
          summary: faster ? '점수가 오르자 낙하 속도가 ' + earlySpeed.toFixed(1) + ' → ' + lateSpeed.toFixed(1) + ' 로 빨라졌어요!' : '점수가 올라도 낙하 속도가 빨라지지 않았어요. (초반 ' + earlySpeed.toFixed(1) + ', 후반 ' + lateSpeed.toFixed(1) + ')',
          checks: [
            { label: '별 3개 이상 연속 획득', pass: curScore >= startScore + 3, detail: startScore + ' → ' + curScore + '점' },
            { label: '점수 상승에 따라 속도 증가', pass: faster, detail: earlySpeed.toFixed(2) + ' → ' + lateSpeed.toFixed(2) + ' px/프레임' }
          ]
        };
      }
    },

    /* ======================== 14강 ======================== */
    {
      id: 14,
      part: '게임의 완성',
      title: '나만의 HTML 파일로 들고 떠나기',
      shortTitle: '타이틀 화면과 내보내기',
      goal: '시작 인사 화면(`title`)을 더하고, 나만의 게임으로 다듬어 HTML 파일 하나로 저장해요.',
      minutes: '6분',
      experience: [
        '여기까지 왔어요! 1강에서 멈춰 있던 노란 동그라미 하나가 이제 방향키로 움직이고, 별똥별을 줍고, 먹구름을 피하고, 점점 빨라지다가 게임 오버까지 가는 어엿한 게임이 됐어요.',
        '마지막으로 게임을 켜자마자 다짜고짜 시작되는 대신 제목과 안내를 먼저 보여 주고(`state = \'title\'`), 위쪽 버튼의 `내 게임 저장`을 눌러 이 사이트 밖에서도 영원히 열리는 HTML 파일 하나를 손에 넣어 봐요.'
      ],
      challenge: '처음 `state`를 `\'title\'`로 두고, `Enter`나 스페이스를 누르면 `\'play\'`로 들어가게 만들어 보세요. 마음에 드는 배경색이나 별 색, 게임 제목을 자유롭게 바꿔 봐도 좋아요!',
      afterConcept: {
        term: '이제 혼자 만들 수 있는 것들',
        body: '오늘 여러분이 직접 쓴 변수, 조건문, 입력, 함수, 충돌 판정, 배열, 객체, 반복문, `return`, 상태 머신은 거대한 상용 게임도 똑같이 쓰는 재료들이에요. 내려받은 `.html` 파일을 메모장이나 편집기로 열어 보면 코드가 전부 보여요. 이 학교를 떠나서 별이 두 종류인 게임, 두 명이 같이 하는 게임, 아니면 전혀 다른 이야기를 마음껏 만들어 보세요!'
      },
      nextSpark: '축하합니다! 이제 오른쪽 위 `내 게임 저장` 버튼으로 내 게임을 HTML 파일 하나로 내려받아 친구에게 보내거나 컴퓨터에 간직하세요.',
      hints: [
        { label: '1단계 · 생각해 볼 질문', body: '처음 게임이 열렸을 때 아직 구름이 떨어지지 않고 기다리게 하려면 `state`의 첫 값을 무엇으로 두면 좋을까요?' },
        { label: '2단계 · 방향 잡기', body: '`let state = \'title\';`로 바꾸고, `update()` 맨 위에서 `if (state === \'title\')`일 때 `Enter`나 스페이스를 누르면 `state = \'play\';`로 바꾸고 `return;`으로 빠져나오세요.' },
        { label: '3단계 · 일부 코드', body: '```js\nif (state === \'title\') {\n  if (key(\'Enter\') || key(\' \')) {\n    resetGame();\n    sound(\'start\');\n  }\n  return;\n}\n```' },
        { label: '4단계 · 해설', body: '`draw()`에서 `if (state === \'title\')`일 때 게임 제목과 "Enter · 스페이스로 시작" 문구를 그려 주면 완성! 통과한 뒤엔 색깔·속도·문구를 취향대로 고치고 `내 게임 저장` 버튼을 눌러 보세요.' }
      ],
      checklist: ['시작 화면이 먼저 보이고 키 입력 전엔 멈춰 있어요', 'Enter나 스페이스로 시작해 움직임·점수·게임 오버가 이어져요'],
      starterCode: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let best = 0;',
        'let lives = 3;',
        "// 처음 상태를 'title'로 바꾸고 시작 화면을 연결해 보세요!",
        "let state = 'play';",
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 2.8 },',
        '  { x: 240, y: 20, speed: 2.2 },',
        '  { x: 330, y: 80, speed: 3.2 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 250, y: -110, speed: 2.6 },',
        '  { x: 340, y: -170, speed: 2.4 }',
        '];',
        '',
        'function resetGame() {',
        '  x = 200; y = 220; score = 0; lives = 3;',
        '  for (let i = 0; i < stars.length; i++) { stars[i].x = random(20, WIDTH - 20); stars[i].y = -20 - i * 40; }',
        '  for (let i = 0; i < clouds.length; i++) { clouds[i].x = random(25, WIDTH - 25); clouds[i].y = -30 - i * 65; }',
        "  state = 'play';",
        '}',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  // state === 'title'일 때 Enter나 스페이스를 누르면 resetGame()으로 시작!",
        "  if (state === 'over') {",
        "    if (key('Enter') || key('r') || key(' ')) { resetGame(); sound('start'); }",
        '    return;',
        '  }',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  let boost = Math.min(4, score * 0.25);',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed + boost;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      if (score > best) best = score;',
        '      s.x = random(20, WIDTH - 20); s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed + boost;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25); c.y = -20;',
        "      sound('hit');",
        "      if (lives <= 0) { state = 'over'; sound('over'); }",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  if (state === 'title') {",
        "    rect(46, 76, 308, 128, '#0f1a18');",
        "    text('별똥별 줍기', 132, 100, '#ffd166', 26);",
        "    text('먹구름을 피해 별을 모아 보세요', 92, 140, '#d8e3de', 15);",
        "    text('Enter · 스페이스 키로 시작', 102, 170, '#f4efe6', 15);",
        '    return;',
        '  }',
        "  text('점수: ' + score + '  최고: ' + best, 14, 14, '#f4efe6', 16);",
        "  text('목숨: ' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        "  if (state === 'over') {",
        "    rect(60, 92, 280, 96, '#0f1a18');",
        "    text('게임 오버! 점수: ' + score, 108, 114, '#ffd166', 20);",
        "    text('Enter · R · 스페이스로 다시 시작', 82, 150, '#f4efe6', 15);",
        '  }',
        '}'
      ].join('\n'),
      solution: [
        'let x = 200;',
        'let y = 220;',
        'let speed = 4;',
        'let score = 0;',
        'let best = 0;',
        'let lives = 3;',
        "let state = 'title';",
        '',
        'let stars = [',
        '  { x: 60, y: 0, speed: 1.8 },',
        '  { x: 140, y: 60, speed: 2.8 },',
        '  { x: 240, y: 20, speed: 2.2 },',
        '  { x: 330, y: 80, speed: 3.2 }',
        '];',
        '',
        'let clouds = [',
        '  { x: 110, y: -30, speed: 2.2 },',
        '  { x: 250, y: -110, speed: 2.6 },',
        '  { x: 340, y: -170, speed: 2.4 }',
        '];',
        '',
        'function resetGame() {',
        '  x = 200; y = 220; score = 0; lives = 3;',
        '  for (let i = 0; i < stars.length; i++) { stars[i].x = random(20, WIDTH - 20); stars[i].y = -20 - i * 40; }',
        '  for (let i = 0; i < clouds.length; i++) { clouds[i].x = random(25, WIDTH - 25); clouds[i].y = -30 - i * 65; }',
        "  state = 'play';",
        '}',
        '',
        'function isHit(item, range) {',
        '  return Math.hypot(x - item.x, y - item.y) < range;',
        '}',
        '',
        'function update() {',
        "  if (state === 'title') {",
        "    if (key('Enter') || key(' ')) { resetGame(); sound('start'); }",
        '    return;',
        '  }',
        "  if (state === 'over') {",
        "    if (key('Enter') || key('r') || key(' ')) { resetGame(); sound('start'); }",
        '    return;',
        '  }',
        "  if (key('ArrowRight')) x = x + speed;",
        "  else if (key('ArrowLeft')) x = x - speed;",
        "  if (key('ArrowUp')) y = y - speed;",
        "  else if (key('ArrowDown')) y = y + speed;",
        '  if (x > WIDTH - 16) x = WIDTH - 16;',
        '  if (x < 16) x = 16;',
        '  if (y > HEIGHT - 16) y = HEIGHT - 16;',
        '  if (y < 16) y = 16;',
        '',
        '  let boost = Math.min(4, score * 0.25);',
        '  for (let s of stars) {',
        '    s.y = s.y + s.speed + boost;',
        '    if (s.y > HEIGHT + 10) { s.x = random(20, WIDTH - 20); s.y = -10; }',
        '    if (isHit(s, 24)) {',
        '      score = score + 1;',
        '      if (score > best) best = score;',
        '      s.x = random(20, WIDTH - 20); s.y = -10;',
        "      sound('star');",
        '    }',
        '  }',
        '  for (let c of clouds) {',
        '    c.y = c.y + c.speed + boost;',
        '    if (c.y > HEIGHT + 20) { c.x = random(25, WIDTH - 25); c.y = -20; }',
        '    if (isHit(c, 28)) {',
        '      lives = lives - 1;',
        '      c.x = random(25, WIDTH - 25); c.y = -20;',
        "      sound('hit');",
        "      if (lives <= 0) { state = 'over'; sound('over'); }",
        '    }',
        '  }',
        '}',
        '',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  if (state === 'title') {",
        "    rect(46, 76, 308, 128, '#0f1a18');",
        "    text('별똥별 줍기', 132, 100, '#ffd166', 26);",
        "    text('먹구름을 피해 별을 모아 보세요', 92, 140, '#d8e3de', 15);",
        "    text('Enter · 스페이스 키로 시작', 102, 170, '#f4efe6', 15);",
        '    return;',
        '  }',
        "  text('점수: ' + score + '  최고: ' + best, 14, 14, '#f4efe6', 16);",
        "  text('목숨: ' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        "  if (state === 'over') {",
        "    rect(60, 92, 280, 96, '#0f1a18');",
        "    text('게임 오버! 점수: ' + score, 108, 114, '#ffd166', 20);",
        "    text('Enter · R · 스페이스로 다시 시작', 82, 150, '#f4efe6', 15);",
        '  }',
        '}'
      ].join('\n'),
      altSolution: [
        'let px = 200, py = 225, pts = 0, top = 0, hp = 3, screen = 0;',
        'let stars = [{ x: 80, y: 0, v: 2.1 }, { x: 200, y: 40, v: 2.9 }, { x: 320, y: 15, v: 2.5 }];',
        'let clouds = [{ x: 130, y: -20, v: 2.4 }, { x: 270, y: -90, v: 2.8 }];',
        'function update() {',
        "  if (screen === 0) { if (key(' ')) screen = 1; return; }",
        "  if (screen === 2) { if (key(' ') || key('r')) { screen = 1; pts = 0; hp = 3; px = 200; py = 225; } return; }",
        "  if (key('ArrowRight')) px += 5; if (key('ArrowLeft')) px -= 5;",
        "  if (key('ArrowUp')) py -= 5; if (key('ArrowDown')) py += 5;",
        '  px = Math.max(16, Math.min(WIDTH - 16, px)); py = Math.max(16, Math.min(HEIGHT - 16, py));',
        '  let add = Math.min(3, pts * 0.2);',
        '  for (let s of stars) { s.y += s.v + add; if (s.y > HEIGHT + 10) { s.y = -10; s.x = random(20, WIDTH - 20); } if (Math.hypot(px - s.x, py - s.y) < 25) { pts++; if (pts > top) top = pts; s.y = -10; } }',
        '  for (let c of clouds) { c.y += c.v + add; if (c.y > HEIGHT + 20) { c.y = -20; c.x = random(20, WIDTH - 20); } if (Math.hypot(px - c.x, py - c.y) < 27) { hp--; c.y = -20; if (hp <= 0) screen = 2; } }',
        '}',
        'function draw() {',
        "  clear('#1b1d36');",
        '  if (screen === 0) {',
        "    text('우주 별 줍기', 132, 110, '#f9a8d4', 24);",
        "    text('스페이스를 눌러 출발!', 118, 154, '#fff', 16);",
        '    return;',
        '  }',
        "  for (let s of stars) circle(s.x, s.y, 8, '#fde047');",
        "  for (let c of clouds) rect(c.x - 16, c.y - 10, 32, 20, '#94a3b8');",
        "  circle(px, py, 16, '#7dd3fc');",
        "  text('점수 ' + pts + ' / 최고 ' + top, 14, 14, '#fff', 16);",
        "  text('하트 ' + hp, WIDTH - 84, 14, '#fda4af', 16);",
        "  if (screen === 2) text('다시 하려면 스페이스', 110, 130, '#fde047', 18);",
        '}'
      ].join('\n'),
      wrongSolution: [
        'let x = 200, y = 220, speed = 4, score = 0, best = 0, lives = 3, state = \'play\';',
        'let stars = [{ x: 60, y: 0, speed: 1.8 }, { x: 200, y: 40, speed: 2.8 }, { x: 330, y: 10, speed: 3.1 }];',
        'let clouds = [{ x: 110, y: -30, speed: 2.4 }, { x: 290, y: -110, speed: 2.7 }];',
        'function update() {',
        "  if (key('ArrowRight')) x += speed; if (key('ArrowLeft')) x -= speed;",
        '  for (let s of stars) { s.y += s.speed; if (Math.hypot(x - s.x, y - s.y) < 24) { score++; s.y = -10; } }',
        '  for (let c of clouds) { c.y += c.speed; if (Math.hypot(x - c.x, y - c.y) < 28) { lives--; c.y = -20; } }',
        '}',
        'function draw() {',
        "  clear('#162624');",
        "  for (let s of stars) circle(s.x, s.y, 8, '#fff3b0');",
        "  for (let c of clouds) rect(c.x - 18, c.y - 11, 36, 22, '#64748b');",
        "  circle(x, y, 16, '#ffd166');",
        "  text('점수: ' + score + ' 최고: ' + best, 14, 14, '#f4efe6', 16);",
        "  text('목숨: ' + lives, WIDTH - 86, 14, '#fca5a5', 16);",
        '}'
      ].join('\n'),
      wrongNote: "시작 상태가 'title'이 아니라 'play'여서 안내 화면 없이 바로 시작돼요.",
      test: function (makeSim, detectPlayer, isSamePlayer, _W, H) {
        var sim0 = makeSim(1414);
        if (!sim0.ok) return { compileError: sim0.error };
        var titleTexts = sim0.texts();
        var hasTitleText = titleTexts.length > 0;
        var sStart0 = sim0.shapes();
        sim0.step(15, ['ArrowRight']);
        var sStart1 = sim0.shapes();
        var stayedOnTitle = true;
        if (sStart0.length && sStart1.length) {
          for (var i = 0; i < Math.min(sStart0.length, sStart1.length); i++) {
            if (Math.abs(sStart1[i].x - sStart0[i].x) > 8) { stayedOnTitle = false; break; }
          }
        }

        // Enter 또는 Space로 시작되는지 확인
        var startKeyUsed = null;
        var tryKeys = ['Enter', ' '];
        for (var tk = 0; tk < tryKeys.length; tk++) {
          var pInfo = detectPlayer([tryKeys[tk]]);
          if (pInfo) { startKeyUsed = [tryKeys[tk]]; break; }
        }
        var startedOk = Boolean(startKeyUsed);
        if (!startedOk) {
          return {
            passed: false,
            summary: '시작 화면에서 Enter나 스페이스를 눌러도 게임이 시작되지 않았어요.',
            checks: [
              { label: '시작 안내 문구 표시', pass: hasTitleText, detail: hasTitleText ? titleTexts[0].s : '없음' },
              { label: '시작 전 방향키 입력 대기', pass: stayedOnTitle, detail: stayedOnTitle ? '대기 확인' : '바로 움직임' },
              { label: 'Enter/스페이스로 게임 시작', pass: false, detail: '미전환' }
            ]
          };
        }

        // 실제 플레이로 별 잡아 점수 상승 + 먹구름 맞아 게임 오버 확인
        var playerInfo = detectPlayer(startKeyUsed);
        var playSim = makeSim(1414);
        playSim.step(2, startKeyUsed);
        playSim.step(4, []);
        var baseNums = playSim.nums().map(function (n) { return n.val; });
        var playTextSig = playSim.texts().map(function (t) { return t.s.replace(/\d+/g, '#'); }).join('|');

        // 클러스터 확인 (resetGame 직후 위쪽에서 내려올 시간을 45프레임 확보)
        playSim.step(45, []);
        var cMap = {};
        playSim.shapes().filter(function (s) { return !isSamePlayer(s, playerInfo); }).forEach(function (s) {
          cMap[s.kind + '|' + s.c.toLowerCase()] = true;
        });
        var stats = [];
        Object.keys(cMap).forEach(function (ck) {
          var st = makeSim(1414);
          st.step(2, startKeyUsed);
          st.step(4, []);
          var prevNums = st.nums().map(function (n) { return n.val; });
          var incHits = 0, decHits = 0;
          for (var i = 0; i < 360; i++) {
            var sh = st.shapes();
            var p = sh.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
            var items = sh.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === ck && s.y > -20 && s.y < H - 10; });
            items.sort(function (u, v) { return Math.abs(u.y - (p ? p.y : 220)) - Math.abs(v.y - (p ? p.y : 220)); });
            var keys = [];
            if (p && items.length) {
              if (p.x < items[0].x - 4) keys.push('ArrowRight');
              else if (p.x > items[0].x + 4) keys.push('ArrowLeft');
              if (p.y > items[0].y + 4 && items[0].y > 35) keys.push('ArrowUp');
            }
            st.step(1, keys);
            var curTextSig = st.texts().map(function (t) { return t.s.replace(/\d+/g, '#'); }).join('|');
            if (curTextSig !== playTextSig) { decHits += 1; break; }
            var n = st.nums().map(function (x) { return x.val; });
            var sawInc = false, sawDec = false;
            for (var k = 0; k < Math.min(prevNums.length, n.length); k++) {
              if (n[k] > prevNums[k]) sawInc = true;
              if (n[k] < prevNums[k]) sawDec = true;
            }
            if (sawInc) incHits++;
            if (sawDec) decHits++;
            prevNums = n;
          }
          stats.push({ ck: ck, inc: incHits, dec: decHits, score: incHits - decHits * 2 });
        });
        var starKey = null, hazKey = null;
        if (stats.length >= 2) {
          var byInc = stats.slice().sort(function (a, b) { return b.score - a.score; });
          var byDec = stats.slice().sort(function (a, b) { return b.dec - a.dec || a.score - b.score; });
          if (byInc[0].inc > 0) starKey = byInc[0].ck;
          if (byDec[0].dec > 0 && byDec[0].ck !== starKey) hazKey = byDec[0].ck;
          else if (byDec[1] && byDec[1].dec > 0 && byDec[1].ck !== starKey) hazKey = byDec[1].ck;
        }

        var endOk = false;
        if (hazKey) {
          var gSim = makeSim(1414);
          gSim.step(2, startKeyUsed);
          gSim.step(4, []);
          for (var j = 0; j < 780; j++) {
            var sh2 = gSim.shapes();
            var p2 = sh2.filter(function (s) { return isSamePlayer(s, playerInfo); })[0];
            var its = sh2.filter(function (s) { return !isSamePlayer(s, playerInfo) && (s.kind + '|' + s.c.toLowerCase()) === hazKey && s.y > -20 && s.y < H - 10; });
            its.sort(function (u, v) { return Math.abs(u.y - (p2 ? p2.y : 220)) - Math.abs(v.y - (p2 ? p2.y : 220)); });
            var ks = [];
            if (p2 && its.length) {
              if (p2.x < its[0].x - 4) ks.push('ArrowRight');
              else if (p2.x > its[0].x + 4) ks.push('ArrowLeft');
              if (p2.y > its[0].y + 4 && its[0].y > 35) ks.push('ArrowUp');
            }
            gSim.step(1, ks);
            var tSig = gSim.texts().map(function (t) { return t.s.replace(/\d+/g, '#'); }).join('|');
            if (tSig !== playTextSig) { endOk = true; break; }
          }
        }
        var passed = Boolean(hasTitleText && stayedOnTitle && startedOk && starKey && hazKey && endOk && baseNums.length >= 1);
        return {
          passed: passed,
          summary: passed ? '타이틀 → 플레이 → 별 획득 → 게임 오버까지 완성된 게임이에요! 이제 HTML 파일로 내려받으세요.' : '타이틀 대기 또는 플레이·게임 오버 흐름을 한 번 더 확인해 주세요.',
          checks: [
            { label: '시작 안내 문구 표시', pass: hasTitleText, detail: hasTitleText ? titleTexts[0].s : '없음' },
            { label: '시작 전 방향키 입력 대기', pass: stayedOnTitle, detail: stayedOnTitle ? '대기 확인' : '타이틀에서 이미 움직임' },
            { label: 'Enter/스페이스로 플레이 시작', pass: startedOk, detail: startedOk ? '시작됨' : '미시작' },
            { label: '별 점수 상승 + 먹구름 게임 오버', pass: Boolean(starKey && hazKey && endOk), detail: '별:' + Boolean(starKey) + ' 구름:' + Boolean(hazKey) + ' 종료:' + Boolean(endOk) }
          ]
        };
      }
    }
  ];

  global.FCSLessons = LESSONS;
})(window);
