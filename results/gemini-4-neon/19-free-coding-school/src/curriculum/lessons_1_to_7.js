// out/src/curriculum/lessons_1_to_7.js
// Lessons 1–7: Genuine Korean textbook prose (problem-first, concept-named-second),
// continuous game evolution, 4-step progressive hints, behavioral graders,
// and reference / alternative / common-wrong fixtures for ?verify=1.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function extractNumbers(texts) {
    const nums = [];
    for (let i = 0; i < texts.length; i++) {
      const m = String(texts[i].text || '').match(/-?\d+/g);
      if (m) {
        for (let j = 0; j < m.length; j++) nums.push(Number(m[j]));
      }
    }
    return nums;
  }

  const LESSONS_1_TO_7 = [
    // =========================================================================
    // LESSON 1
    // =========================================================================
    {
      id: 1,
      title: '화면에 첫 움직임 만들기',
      concept: '프레임과 값 바꾸기',
      estMinutes: 3,
      storyHtml: `
        <p><strong>실행</strong> 버튼을 먼저 눌러 보세요. 밤하늘 왼쪽에 작은 비행선이 떠 있는데, 아무리 기다려도 제자리에 멈춰 있습니다.</p>
        <p>영화나 만화가 움직이는 원리는 생각보다 단순해요. 그림을 아주 조금씩 바꾼 장면을 1초에 수십 번 빠르게 갈아 끼우는 거죠. 지금 코드에서 <code>update()</code> 안쪽은 <strong>1초에 60번</strong> 자동으로 불려요. 그 바로 뒤에 <code>draw()</code>가 새 그림을 그립니다.</p>
        <p>지금 비행선의 가로 위치는 <code>playerX</code>라는 이름에 <code>60</code>으로 적혀 있어요. <code>update()</code>가 불릴 때마다 이 숫자를 2씩 키워 주면 어떻게 될까요? 첫 번째 호출엔 62, 다음엔 64, 그다음엔 66… 눈에는 비행선이 미끄러지듯 오른쪽으로 날아가는 것처럼 보입니다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 프레임과 대입(<code>=</code>)</strong>
          <p>1초에 60번 반복되는 한 장면을 <strong>프레임</strong>이라고 불러요. 자바스크립트에서 <code>playerX = playerX + 2;</code>의 <code>=</code>는 수학의 "같다"가 아니라, <em>오른쪽 계산 결과를 왼쪽 이름에 새로 덮어쓰라</em>는 뜻이에요.</p>
        </div>
      `,
      goals: [
        '실행했을 때 비행선이 오른쪽으로 계속 날아가게 만들기'
      ],
      starterCode: `let playerX = 60;
let playerY = 180;

function update() {
  // 1초에 60번 실행돼요. 여기에 playerX를 늘리는 한 줄을 써 보세요!
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      referenceCode: `let playerX = 60;
let playerY = 180;

function update() {
  playerX = playerX + 2;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      altCode: `let shipX = 50;
let shipY = 180;

function update() {
  shipX += 3;
}

function draw() {
  clear();
  drawPlayer(shipX, shipY, 22);
}`,
      wrongCode: `let playerX = 60;
let playerY = 180;

function update() {
  playerX = 200;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '지금 playerX가 60이에요. 다음 장면에 62가 되고, 그다음 장면에 64가 되려면 "지금 playerX"에 얼마를 더해서 다시 넣어 주면 될까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: 'update() 중괄호 { } 안에 한 줄을 적어야 해요. playerX에 2나 3 같은 양수를 매번 더해 주는 문장을 넣어 보세요. (= 오른쪽에 원래 값 + 숫자를 적습니다.)'
        },
        {
          label: '3단계 · 일부 코드',
          text: 'update() 안을 아래처럼 채워 보세요.',
          code: 'function update() {\n  playerX = playerX + ___;\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: 'playerX = playerX + 2; 라고 쓰면 매 프레임마다 가로 위치가 2픽셀씩 커져서 오른쪽으로 날아갑니다. 줄여서 playerX += 2; 라고 써도 똑같이 동작해요.',
          code: 'function update() {\n  playerX = playerX + 2;\n}'
        }
      ],
      nextHook: '비행선이 날아가긴 했는데, 내가 뭘 눌러도 듣지 않고 오른쪽 끝으로 그냥 가 버리네요. 이제 키보드와 버튼으로 직접 조종해 볼까요?',
      phases: [
        { name: 'fly', frames: 35, keys: {}, sampleEvery: 10 }
      ],
      grade: function (sim) {
        const p = sim.phases[0];
        if (!p.first || p.first.players.length === 0) {
          return { pass: false, message: '화면에 비행선이 보이지 않아요. draw() 안에 drawPlayer(...)가 그대로 있는지 확인해 보세요.' };
        }
        const x0 = p.first.players[0].x;
        const xEnd = p.last.players[0].x;
        const dx = xEnd - x0;
        if (dx < -5) {
          return { pass: false, message: '비행선이 오른쪽이 아니라 왼쪽으로 움직이고 있어요. 빼기(-) 대신 더하기(+)를 써 보세요.' };
        }
        if (Math.abs(dx) < 5) {
          // Check if it jumped once and stopped (like playerX = 200)
          return { pass: false, message: '비행선이 계속 움직이지 않고 한 자리에 멈춰 있어요. 고정된 숫자 대신 원래 playerX에 조금씩 더해 보세요.' };
        }
        const s = p.samples;
        if (s.length >= 3 && s[2].players[0].x <= s[1].players[0].x + 0.5) {
          return { pass: false, message: '처음에 한 번 옮겨간 뒤 멈춰 있어요. playerX = 200처럼 고정값을 넣지 말고, playerX = playerX + 2처럼 매번 더해 주세요.' };
        }
        if (dx < 15) {
          return { pass: false, message: '움직임이 너무 미세해요. 매 프레임 1 이상 더해 보세요.' };
        }
        return { pass: true, message: '좋아요! 내 코드 한 줄로 비행선이 하늘을 가로질러 날아가기 시작했어요.' };
      }
    },

    // =========================================================================
    // LESSON 2
    // =========================================================================
    {
      id: 2,
      title: '내 손으로 조종하기',
      concept: '조건문 (if)',
      estMinutes: 5,
      storyHtml: `
        <p>방금 만든 코드는 실행하자마자 비행선이 혼자 오른쪽으로 날아가 버립니다. 게임이 되려면 가만히 있을 땐 멈춰 있고, <strong>오른쪽 키를 누르고 있을 때만</strong> 오른쪽으로 가야 해요.</p>
        <p>이 화면에는 <code>keys</code>라는 도구가 준비되어 있어요. 오른쪽 방향키(또는 화면 아래 ▶ 버튼)를 누르고 있으면 <code>keys.right</code>가 참(<code>true</code>)이 되고, 손을 떼면 거짓(<code>false</code>)이 됩니다. 왼쪽은 <code>keys.left</code>, 위는 <code>keys.up</code>, 아래는 <code>keys.down</code>이에요.</p>
        <p>한 가지 주의할 점이 있어요. 컴퓨터 화면의 <code>y</code> 좌표는 맨 위가 <code>0</code>이고 <strong>아래로 내려갈수록 숫자가 커져요</strong>. 그래서 위로 가려면 <code>playerY</code>를 빼고, 아래로 가려면 더해야 합니다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 조건문 (<code>if</code>)</strong>
          <p>"만약 ~라면 이 줄을 실행하라"고 컴퓨터에게 조건을 거는 문법이 <code>if (조건) { 실행할 일 }</code>이에요. <code>if (keys.right) { playerX = playerX + 4; }</code>라고 쓰면 키가 눌린 순간에만 움직입니다.</p>
        </div>
      `,
      goals: [
        '아무 키도 누르지 않으면 비행선이 제자리에 멈춰 있기',
        '좌·우·상·하 네 방향 키(또는 화면 버튼)로 자유롭게 움직이기'
      ],
      starterCode: `let playerX = 240;
let playerY = 180;

function update() {
  // 지금은 무조건 오른쪽으로만 가요.
  // 이 줄을 지우고, 네 방향 키를 눌렀을 때만 움직이게 고쳐 보세요!
  playerX = playerX + 2;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      referenceCode: `let playerX = 240;
let playerY = 180;

function update() {
  if (keys.right) {
    playerX = playerX + 4;
  }
  if (keys.left) {
    playerX = playerX - 4;
  }
  if (keys.down) {
    playerY = playerY + 4;
  }
  if (keys.up) {
    playerY = playerY - 4;
  }
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      altCode: `let px = 240;
let py = 180;

function update() {
  px += (keys.right ? 5 : 0) - (keys.left ? 5 : 0);
  py += (keys.down ? 5 : 0) - (keys.up ? 5 : 0);
}

function draw() {
  clear();
  drawPlayer(px, py, 22);
}`,
      wrongCode: `let playerX = 240;
let playerY = 180;

function update() {
  if (keys.right) {
    playerX = playerX + 4;
  }
  if (keys.left) {
    playerX = playerX - 4;
  }
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '아무 키도 안 눌렀는데 비행선이 혼자 움직인다면 어떤 줄이 if 바깥에 남아 있는 걸까요? 그리고 위쪽으로 갈 때는 playerY가 커져야 할까요, 작아져야 할까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '기존 playerX = playerX + 2; 줄은 지우고, keys.right, keys.left, keys.down, keys.up 각각에 대해 if문을 4개 적어 보세요. 왼쪽과 위쪽은 빼기(-), 오른쪽과 아래쪽은 더하기(+)입니다.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '오른쪽과 왼쪽은 이렇게 쓰고, 아래쪽과 위쪽도 같은 모양으로 추가해 보세요.',
          code: 'if (keys.right) {\n  playerX = playerX + 4;\n}\nif (keys.left) {\n  playerX = playerX - 4;\n}\n// keys.down 과 keys.up 도 이어서 적어 보세요'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '네 방향 키를 각각 if문으로 나누어 검사하면 대각선으로 두 키를 동시에 눌렀을 때도 부드럽게 움직여요.',
          code: 'function update() {\n  if (keys.right) {\n    playerX = playerX + 4;\n  }\n  if (keys.left) {\n    playerX = playerX - 4;\n  }\n  if (keys.down) {\n    playerY = playerY + 4;\n  }\n  if (keys.up) {\n    playerY = playerY - 4;\n  }\n}'
        }
      ],
      nextHook: '이제 손맛이 생겼어요! 그런데 잠깐, 이동 속도를 4에서 6으로 바꾸고 싶으면 4줄을 전부 고쳐야 하네요. 게다가 스페이스바를 눌러 부스터를 켜고 싶다면 어떨까요?',
      phases: [
        { name: 'idle', frames: 18, keys: {} },
        { name: 'right', frames: 14, keys: { right: true } },
        { name: 'left', frames: 14, keys: { left: true } },
        { name: 'down', frames: 14, keys: { down: true } },
        { name: 'up', frames: 14, keys: { up: true } }
      ],
      grade: function (sim) {
        const [idle, r, l, d, u] = sim.phases;
        if (!idle.first || idle.first.players.length === 0) {
          return { pass: false, message: '화면에 비행선이 그려지지 않았어요.' };
        }
        const idleDx = Math.abs(idle.last.players[0].x - idle.first.players[0].x);
        const idleDy = Math.abs(idle.last.players[0].y - idle.first.players[0].y);
        if (idleDx > 1 || idleDy > 1) {
          return { pass: false, message: '아무 키도 누르지 않았는데 비행선이 혼자 움직여요. 원래 있던 자동 이동 줄을 지웠는지 확인해 보세요.' };
        }
        const dxR = r.last.players[0].x - r.first.players[0].x;
        const dxL = l.last.players[0].x - l.first.players[0].x;
        const dyD = d.last.players[0].y - d.first.players[0].y;
        const dyU = u.last.players[0].y - u.first.players[0].y;
        if (dxR < 10) return { pass: false, message: '오른쪽 키(keys.right)를 눌렀을 때 오른쪽으로 움직이지 않았어요.' };
        if (dxL > -10) return { pass: false, message: '왼쪽 키(keys.left)를 눌렀을 때 왼쪽으로 움직이지 않았어요.' };
        if (dyD < 10) return { pass: false, message: '아래쪽 키(keys.down)를 눌렀을 때 아래로 움직이지 않았어요. 아래쪽은 playerY가 커져야 해요.' };
        if (dyU > -10) return { pass: false, message: '위쪽 키(keys.up)를 눌렀을 때 위로 움직이지 않았어요. 위쪽은 playerY가 작아져야 해요.' };
        return { pass: true, message: '완벽해요! 이제 비행선이 내 손끝을 따라 네 방향으로 움직여요.' };
      }
    },

    // =========================================================================
    // LESSON 3
    // =========================================================================
    {
      id: 3,
      title: '한 곳만 고쳐서 속도 바꾸기',
      concept: '변수 (let)와 부스터',
      estMinutes: 5,
      storyHtml: `
        <p>방금 작성한 코드를 자세히 보세요. 숫자 <code>4</code>가 네 군데에 흩어져 있습니다. 만약 비행선이 조금 느린 것 같아서 속도를 <code>6</code>으로 바꾸고 싶다면 네 줄을 다 찾아 고쳐야 해요. 그러다 한 줄을 빼먹으면 왼쪽으로만 느리게 가는 이상한 비행선이 되죠.</p>
        <p>더 답답한 상황도 있어요. <strong>스페이스바(<code>keys.space</code>)를 누르고 있을 때만 속도를 두 배로 올리는 부스터</strong>를 넣고 싶다면 어떨까요? 숫자 <code>4</code>가 여기저기 흩어져 있으면 네 군데마다 또 <code>if</code>문을 겹쳐 써야 합니다.</p>
        <p>대신 <code>update()</code> 맨 위에서 <code>let speed = 4;</code>라고 이름표를 하나 정해 두고, <code>if (keys.space) { speed = 8; }</code>처럼 그 이름의 값만 바꾼 뒤, 아래 네 줄에서는 숫자 대신 <code>speed</code>를 쓰면 어떨까요? 단 한 곳만 고쳐도 네 방향이 전부 함께 바뀝니다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 변수 (<code>let</code>)</strong>
          <p>여러 곳에서 공유하거나 상황에 따라 값이 달라져야 할 때, 그 값에 붙여 두는 이름을 <strong>변수</strong>라고 해요. 앞에서 이미 써 본 <code>playerX</code>와 <code>playerY</code>도 사실 변수였답니다.</p>
        </div>
      `,
      goals: [
        '네 방향 이동 속도를 speed 변수 하나로 관리하기',
        '스페이스바(keys.space) 또는 부스트 버튼을 누른 채 움직이면 평소보다 확실히 빠르게 날아가기'
      ],
      starterCode: `let playerX = 240;
let playerY = 180;

function update() {
  // 여기에 speed 변수를 만들고, keys.space가 눌리면 속도를 키워 보세요!

  if (keys.right) {
    playerX = playerX + 4;
  }
  if (keys.left) {
    playerX = playerX - 4;
  }
  if (keys.down) {
    playerY = playerY + 4;
  }
  if (keys.up) {
    playerY = playerY - 4;
  }
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      referenceCode: `let playerX = 240;
let playerY = 180;

function update() {
  let speed = 4;
  if (keys.space) {
    speed = 8;
  }

  if (keys.right) {
    playerX = playerX + speed;
  }
  if (keys.left) {
    playerX = playerX - speed;
  }
  if (keys.down) {
    playerY = playerY + speed;
  }
  if (keys.up) {
    playerY = playerY - speed;
  }
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      altCode: `let playerX = 240;
let playerY = 180;

function update() {
  const move = keys.space ? 7.5 : 3.5;
  if (keys.right) playerX += move;
  if (keys.left) playerX -= move;
  if (keys.down) playerY += move;
  if (keys.up) playerY -= move;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      wrongCode: `let playerX = 240;
let playerY = 180;

function update() {
  let speed = 4;
  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '스페이스바를 누르지 않았을 때의 기본 속도와 눌렀을 때의 부스트 속도를 각각 얼마로 하면 좋을까요? 그 숫자가 네 방향 이동 코드에 다 전달되려면 4 대신 무엇을 써야 할까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: 'update() 시작 부분에 let speed = 4; 를 적고, 바로 아래에 if (keys.space) { speed = 8; } 를 추가하세요. 그다음 네 개의 if문 안에 있는 숫자 4를 모두 speed로 바꾸면 돼요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: 'update() 위쪽을 이렇게 시작해 보세요.',
          code: 'let speed = 4;\nif (keys.space) {\n  speed = ___;\n}\nif (keys.right) {\n  playerX = playerX + speed;\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '매 프레임마다 speed를 4로 초기화한 뒤, 스페이스바가 눌려 있으면 8로 덮어씁니다. 손을 떼면 다음 프레임에 다시 4로 돌아와요.',
          code: 'let speed = 4;\nif (keys.space) {\n  speed = 8;\n}\nif (keys.right) playerX += speed;\nif (keys.left) playerX -= speed;\nif (keys.down) playerY += speed;\nif (keys.up) playerY -= speed;'
        }
      ],
      nextHook: '부스터를 켜고 달리다 보니 화면 끝을 뚫고 비행선이 영영 사라져 버리네요! 화면 바깥으로 못 나가게 보이지 않는 벽을 세워 볼까요?',
      phases: [
        { name: 'idle', frames: 8, keys: {} },
        { name: 'normalRight', frames: 12, keys: { right: true } },
        { name: 'backLeft', frames: 12, keys: { left: true } },
        { name: 'boostRight', frames: 12, keys: { right: true, space: true } },
        { name: 'up', frames: 10, keys: { up: true } },
        { name: 'down', frames: 10, keys: { down: true } }
      ],
      grade: function (sim) {
        const [idle, nr, nl, br, up, dn] = sim.phases;
        if (!idle.first || idle.first.players.length === 0) {
          return { pass: false, message: '화면에 비행선이 보이지 않아요.' };
        }
        const dxNormal = nr.last.players[0].x - nr.first.players[0].x;
        const dxLeft = nl.last.players[0].x - nl.first.players[0].x;
        const dxBoost = br.last.players[0].x - br.first.players[0].x;
        const dyUp = up.last.players[0].y - up.first.players[0].y;
        const dyDn = dn.last.players[0].y - dn.first.players[0].y;

        if (dxNormal < 8 || dxLeft > -8 || dyUp > -8 || dyDn < 8) {
          return { pass: false, message: '네 방향 기본 이동이 모두 잘 작동해야 해요. 각 방향의 +와 -를 확인해 보세요.' };
        }
        if (dxBoost <= dxNormal * 1.25) {
          return { pass: false, message: '스페이스바(keys.space)를 눌렀을 때 평소보다 빨라지지 않았어요. keys.space 조건으로 속도를 키워 보세요.' };
        }
        return { pass: true, message: '시원하게 빨라지네요! 변수 하나만 바꿔 네 방향 부스터를 깔끔하게 만들었어요.' };
      }
    },

    // =========================================================================
    // LESSON 4
    // =========================================================================
    {
      id: 4,
      title: '화면 밖으로 도망가지 않게 막기',
      concept: '비교 연산자 (<, >)와 경계 조건',
      estMinutes: 5,
      storyHtml: `
        <p>방금 만든 부스터를 켜고 오른쪽 키를 2초만 누르고 있어 보세요. 비행선이 화면 밖으로 쓱 사라진 뒤 어디 있는지 알 수 없게 됩니다.</p>
        <p>우리 하늘의 가로 폭은 <code>WIDTH</code>(480), 세로 높이는 <code>HEIGHT</code>(360)이에요. 비행선 중심이 왼쪽 끝 <code>20</code>보다 작아지려고 하면 그냥 <code>20</code>에 붙잡아 두면 어떨까요? 오른쪽 끝은 <code>WIDTH - 20</code>, 위쪽은 <code>20</code>, 아래쪽은 <code>HEIGHT - 20</code>으로 막아 주면 비행선 날개까지 깔끔하게 화면 안에 남습니다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 비교 연산자 (<code>&lt;</code>, <code>&gt;</code>)</strong>
          <p>두 숫자의 크기를 비교해 참/거짓을 알려 주는 기호예요. <code>if (playerX &lt; 20) { playerX = 20; }</code>처럼 쓰면 "왼쪽 경계를 넘으려 하는 순간 20으로 되돌려 놓아라"는 안전 울타리가 됩니다.</p>
        </div>
      `,
      goals: [
        '왼쪽, 오른쪽, 위쪽, 아래쪽 어느 방향으로 계속 눌러도 비행선이 화면 안에 머무르기',
        '벽에 닿은 뒤에도 반대 방향으로 다시 자유롭게 움직이기'
      ],
      starterCode: `let playerX = 240;
let playerY = 180;

function update() {
  let speed = 4;
  if (keys.space) {
    speed = 8;
  }

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  // 여기에서 playerX와 playerY가 화면(0 ~ WIDTH, 0 ~ HEIGHT) 밖으로 나가지 않게 막아 보세요!
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      referenceCode: `let playerX = 240;
let playerY = 180;

function update() {
  let speed = 4;
  if (keys.space) {
    speed = 8;
  }

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      altCode: `let playerX = 240;
let playerY = 180;

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;

  playerX = Math.max(22, Math.min(WIDTH - 22, playerX));
  playerY = Math.max(22, Math.min(HEIGHT - 22, playerY));
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      wrongCode: `let playerX = 240;
let playerY = 180;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
}

function draw() {
  clear();
  drawPlayer(playerX, playerY, 22);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '화면의 네 면(왼쪽 0, 오른쪽 WIDTH, 위쪽 0, 아래쪽 HEIGHT) 중에서 지금 어떤 벽을 검사해야 할까요? 각 벽을 넘었다는 걸 < 와 > 중 어느 기호로 알 수 있을까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '이동 코드 바로 아래에 if문을 4개 적어 주세요. playerX가 20보다 작으면 20으로, WIDTH - 20보다 크면 WIDTH - 20으로, playerY도 20과 HEIGHT - 20 사이로 맞춰 줍니다.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '가로 경계를 이렇게 막고, 세로(playerY)도 똑같이 적어 보세요.',
          code: 'if (playerX < 20) playerX = 20;\nif (playerX > WIDTH - 20) playerX = WIDTH - 20;\n// playerY 도 20 ~ HEIGHT - 20 사이로 막아 보세요'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '움직인 직후에 범위를 벗어나면 즉시 경계 값으로 되돌려 놓는 방식을 게임 개발에서는 "클램프(clamp)"라고 해요. Math.max/Math.min으로 한 줄에 쓸 수도 있어요.',
          code: 'if (playerX < 20) playerX = 20;\nif (playerX > WIDTH - 20) playerX = WIDTH - 20;\nif (playerY < 20) playerY = 20;\nif (playerY > HEIGHT - 20) playerY = HEIGHT - 20;'
        }
      ],
      nextHook: '이제 하늘 안에서 마음껏 날아다닐 수 있어요! 그런데 밤하늘이 아직 텅 비어 있네요. 반짝이는 별을 하나 띄우고, 비행선으로 다가가 잡아 볼까요?',
      phases: [
        { name: 'leftWall', frames: 120, keys: { left: true, space: true } },
        { name: 'rightWall', frames: 140, keys: { right: true, space: true } },
        { name: 'upWall', frames: 120, keys: { up: true, space: true } },
        { name: 'downWall', frames: 130, keys: { down: true, space: true } },
        { name: 'freeMove', frames: 15, keys: { left: true, up: true } }
      ],
      grade: function (sim) {
        const [lw, rw, uw, dw, fm] = sim.phases;
        if (!lw.first || lw.first.players.length === 0) {
          return { pass: false, message: '화면에 비행선이 보이지 않아요.' };
        }
        const lx = lw.last.players[0].x;
        const rx = rw.last.players[0].x;
        const uy = uw.last.players[0].y;
        const dy = dw.last.players[0].y;

        if (lx < 0) return { pass: false, message: '왼쪽 벽을 뚫고 화면 밖(x < 0)으로 나갔어요.' };
        if (rx > 480) return { pass: false, message: '오른쪽 벽을 뚫고 화면 밖(x > WIDTH)으로 나갔어요.' };
        if (uy < 0) return { pass: false, message: '위쪽 벽을 뚫고 화면 밖(y < 0)으로 나갔어요.' };
        if (dy > 360) return { pass: false, message: '아래쪽 벽을 뚫고 화면 밖(y > HEIGHT)으로 나갔어요.' };

        if (rx - lx < 200 || dy - uy < 150) {
          return { pass: false, message: '비행선이 화면 전체를 자유롭게 움직이지 못하고 있어요. < 와 > 부등호 방향이 반대가 아닌지 확인해 보세요.' };
        }
        const backDx = fm.last.players[0].x - fm.first.players[0].x;
        const backDy = fm.last.players[0].y - fm.first.players[0].y;
        if (backDx > -8 || backDy > -8) {
          return { pass: false, message: '벽에 닿은 뒤 반대쪽으로 돌아오지 못해요.' };
        }
        return { pass: true, message: '든든해요! 이제 부스터를 아무리 켜도 비행선이 하늘 밖으로 사라지지 않아요.' };
      }
    },

    // =========================================================================
    // LESSON 5
    // =========================================================================
    {
      id: 5,
      title: '반짝이는 별 띄우고 잡기',
      concept: '거리 계산과 충돌 감지',
      estMinutes: 6,
      storyHtml: `
        <p>이제 하늘에 목표물을 띄울 차례예요. 별의 위치 <code>starX</code>, <code>starY</code>를 만들고 <code>draw()</code> 안에서 <code>drawStar(starX, starY, 14)</code>를 부르면 화면에 황금빛 별이 나타납니다.</p>
        <p>그런데 비행선으로 별 위를 지나가 보면 그냥 뚫고 지나가요. 컴퓨터는 비행선 그림과 별 그림이 겹쳤다는 사실을 스스로 알지 못하거든요. 우리가 "둘이 닿았다"는 기준을 숫자로 알려 줘야 합니다.</p>
        <p>처음엔 <code>playerX === starX</code>처럼 딱 똑같을 때를 떠올리기 쉬워요. 하지만 비행선은 한 번에 4픽셀씩 움직여서 별 중심과 정확히 1픽셀도 안 틀리고 겹치기는 거의 불가능합니다. 대신 <strong>두 점 사이의 거리가 32보다 가까워졌을 때</strong> 닿았다고 판단하면 자연스럽게 잡혀요! 두 점 사이 거리는 <code>distance(playerX, playerY, starX, starY)</code>로 바로 구할 수 있습니다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 충돌 감지 (Collision Detection)</strong>
          <p>게임에서 공이 벽돌을 깨고, 캐릭터가 아이템을 줍는 건 전부 "두 물체 사이 거리가 반지름 합보다 작아졌는가?"를 매 프레임 검사하는 일이에요.</p>
        </div>
      `,
      goals: [
        '화면에 별(drawStar) 하나 띄우기',
        '비행선이 별 가까이 다가가면 별이 잡혀서 다른 위치로 옮겨가기'
      ],
      starterCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  // 비행선과 별의 거리가 가까워지면(예: 32 미만) 별 위치를 다른 곳으로 옮겨 보세요!
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      referenceCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = 100;
    starY = 260;
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      altCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;
  playerX = Math.max(20, Math.min(WIDTH - 20, playerX));
  playerY = Math.max(20, Math.min(HEIGHT - 20, playerY));

  if (Math.abs(playerX - starX) < 28 && Math.abs(playerY - starY) < 28) {
    starX = starX > 240 ? 110 : 370;
    starY = 240;
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      wrongCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;
  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '비행선(playerX, playerY)과 별(starX, starY) 사이의 거리는 어떤 함수로 구할 수 있을까요? 그 거리가 얼마보다 작을 때 "잡았다"고 하면 자연스러울까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: 'update() 맨 아래에 if (distance(playerX, playerY, starX, starY) < 32) 를 적고, 그 중괄호 안에서 starX와 starY를 화면 안의 다른 숫자(예: 100, 260)로 바꿔 보세요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '거리 비교 조건을 이렇게 채워 보세요.',
          code: 'if (distance(playerX, playerY, starX, starY) < ___) {\n  starX = 100;\n  starY = 260;\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '비행선 반지름(약 20)과 별 반지름(약 14)을 더하면 34 정도예요. 그래서 거리가 32보다 작아졌을 때 별의 좌표를 옮겨 주면 닿는 순간 별이 톡 하고 이동합니다.',
          code: 'if (distance(playerX, playerY, starX, starY) < 32) {\n  starX = 100;\n  starY = 260;\n}'
        }
      ],
      nextHook: '별을 잡긴 했는데, 한 번 잡고 나니 매번 똑같은 자리로만 옮겨가서 두 번만 하면 금방 외워지네요. 매번 어디에 뜰지 모르게 만들고, 맑은 소리도 붙여 볼까요?',
      phases: [
        { name: 'idle', frames: 12, keys: {} },
        { name: 'chase', frames: 200, steer: 'toStar', stopOnCatches: 1 }
      ],
      grade: function (sim) {
        const [idle, chase] = sim.phases;
        if (!idle.first || idle.first.stars.length === 0) {
          return { pass: false, message: '화면에 별이 보이지 않아요. draw() 안에서 drawStar(starX, starY, 14)를 호출하고 있는지 확인해 보세요.' };
        }
        if (idle.caughtCount > 0) {
          return { pass: false, message: '비행선이 아직 별에 닿지도 않았는데 별이 혼자 움직였어요. distance(...) < 32 조건을 확인해 보세요.' };
        }
        if (chase.caughtCount < 1) {
          return { pass: false, message: '비행선이 별 위까지 날아갔는데 별이 잡히지 않았어요. distance(playerX, playerY, starX, starY) < 32 조건으로 별 위치를 바꿔 보세요.' };
        }
        const s = chase.last.stars[0];
        if (!s || s.x < 0 || s.x > 480 || s.y < 0 || s.y > 360) {
          return { pass: false, message: '별이 잡힌 뒤 화면 밖으로 사라졌어요. 40 ~ 440, 40 ~ 320 사이의 화면 안 좌표로 옮겨 주세요.' };
        }
        return { pass: true, message: '잡았어요! 이제 비행선과 별이 서로 반응하는 진짜 상호작용이 생겼어요.' };
      }
    },

    // =========================================================================
    // LESSON 6
    // =========================================================================
    {
      id: 6,
      title: '어디에 나타날지 모르게 만들기',
      concept: '무작위 수 (random)와 효과음',
      estMinutes: 5,
      storyHtml: `
        <p>방금 만든 게임에서 별을 한 번 잡아 보세요. <code>(100, 260)</code>으로 옮겨간 뒤에는 거기에 딱 붙어서 또 잡아도 제자리에만 남아 있어요. 사람이 다음 자리를 뻔히 알면 게임의 설렘이 사라집니다.</p>
        <p>잡을 때마다 컴퓨터가 주사위를 굴려 새 자리를 정하게 해 볼까요? <code>random(40, WIDTH - 40)</code>이라고 쓰면 40부터 440 사이의 아무 숫자나 매번 다르게 뽑아 줍니다. 양쪽 여백을 40쯤 남기면 별이 벽에 파묻히지 않아요.</p>
        <p>여기에 <code>playSound("star");</code> 한 줄까지 보태 보세요. 눈으로만 보던 별 잡기가 소리와 반짝임이 더해지면서 갑자기 진짜 아케이드 게임처럼 느껴질 거예요.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 난수 (Random Number)</strong>
          <p>실행할 때마다 예측할 수 없는 새 값을 만들어 주는 걸 <strong>난수</strong>라고 해요. 카드 섞기, 보물 상자, 적의 등장 위치까지 거의 모든 게임의 재플레이 재미가 여기서 나옵니다.</p>
        </div>
      `,
      goals: [
        '별을 잡을 때마다 화면 안의 무작위 위치로 이동하기',
        '별을 잡는 순간 playSound("star")로 효과음 울리기'
      ],
      starterCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    // 고정 숫자 대신 random(...)을 쓰고, playSound("star")도 넣어 보세요!
    starX = 100;
    starY = 260;
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      referenceCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = random(40, WIDTH - 40);
    starY = random(40, HEIGHT - 40);
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      altCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;
  playerX = Math.max(20, Math.min(WIDTH - 20, playerX));
  playerY = Math.max(20, Math.min(HEIGHT - 20, playerY));

  if (Math.hypot(playerX - starX, playerY - starY) < 32) {
    starX = 40 + Math.random() * (WIDTH - 80);
    starY = 40 + Math.random() * (HEIGHT - 80);
    playSound("bonus");
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      wrongCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;
  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = starX === 100 ? 360 : 100;
    starY = 200;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '별이 화면 구석에 반쯤 잘리지 않게 하려면 가로(starX)와 세로(starY)의 최소값과 최대값을 얼마 사이로 뽑으면 좋을까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '별이 잡히는 if문 안에서 starX = random(40, WIDTH - 40); 과 starY = random(40, HEIGHT - 40); 로 고치고, 바로 아래에 playSound("star"); 를 추가하세요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '충돌 if문 안쪽을 아래처럼 바꿔 보세요.',
          code: 'if (distance(playerX, playerY, starX, starY) < 32) {\n  starX = random(40, WIDTH - 40);\n  starY = random(___, ___);\n  playSound("___");\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: 'random(최소, 최대)는 매번 새 실수를 돌려주고, playSound("star")는 웹 오디오로 맑은 별 효과음을 만들어 냅니다.',
          code: 'if (distance(playerX, playerY, starX, starY) < 32) {\n  starX = random(40, WIDTH - 40);\n  starY = random(40, HEIGHT - 40);\n  playSound("star");\n}'
        }
      ],
      nextHook: '띠링! 소리까지 나니까 자꾸 줍고 싶어지네요. 그런데 별을 열 개나 주웠는지, 다섯 개 주웠는지 머릿속으로 세야 해요. 화면에 점수를 띄워 볼까요?',
      phases: [
        { name: 'catchMany', frames: 700, steer: 'toStar', stopOnCatches: 4 }
      ],
      grade: function (sim) {
        const p = sim.phases[0];
        if (p.caughtCount < 3) {
          return { pass: false, message: '별을 여러 번 잡을 수 있어야 해요. 잡힌 뒤 새 위치가 화면 안에 잘 놓이는지 확인해 보세요.' };
        }
        if (p.starOutOfBounds) {
          return { pass: false, message: '별이 가끔 화면 밖으로 나가고 있어요. random(40, WIDTH - 40)처럼 화면 안쪽 범위를 지정해 주세요.' };
        }
        const unique = new Set(p.caughtPositions.map((pt) => Math.round(pt.x / 10) + ',' + Math.round(pt.y / 10)));
        if (unique.size < 3) {
          return { pass: false, message: '별이 매번 비슷한(고정된) 자리로만 옮겨가고 있어요. random(40, WIDTH - 40)으로 매번 새 자리를 뽑아 보세요.' };
        }
        if (p.allSounds.length < 2) {
          return { pass: false, message: '별을 잡을 때 소리가 나지 않았어요. playSound("star"); 를 충돌 if문 안에 넣어 보세요.' };
        }
        return { pass: true, message: '띠링! 매번 어디로 튈지 모르는 별과 맑은 소리가 더해졌어요.' };
      }
    },

    // =========================================================================
    // LESSON 7
    // =========================================================================
    {
      id: 7,
      title: '점수를 세고 화면에 띄우기',
      concept: '누적 상태와 문자열 출력',
      estMinutes: 5,
      storyHtml: `
        <p>별을 몇 개나 잡았는지 기록이 남지 않으면 금방 허전해져요. 게임 시작 시 <code>let score = 0;</code>으로 0부터 출발하고, 별을 잡을 때마다 <code>score = score + 1;</code>로 1씩 쌓아 올려 봅시다.</p>
        <p>여기서 자주 하는 실수가 하나 있어요. <code>score = 1;</code>이라고 쓰면 별을 열 번 잡아도 점수가 계속 1에 머무릅니다. 레슨 1에서 비행선을 움직일 때처럼, <strong>지금 점수에 1을 더해서 다시 넣어야</strong> 숫자가 누적돼요.</p>
        <p>이제 그 숫자를 하늘 왼쪽 위에 적어 줄 차례예요. <code>draw()</code> 안에서 <code>drawText("점수: " + score, 16, 16, 20, "#FFE8A3");</code>를 부르면 글자와 숫자가 이어져서 화면에 깔끔하게 보입니다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 문자열 이어 붙이기와 누적</strong>
          <p>자바스크립트에서 <code>"점수: "</code>처럼 따옴표로 감싼 글자를 <strong>문자열</strong>이라고 해요. 문자열과 숫자를 <code>+</code>로 연결하면 <code>"점수: 3"</code> 같은 새 문장이 만들어집니다.</p>
        </div>
      `,
      goals: [
        '처음 시작할 때 화면에 0점이 표시되기',
        '별을 잡을 때마다 화면에 보이는 점수가 1씩 올라가기'
      ],
      starterCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;
let score = 0;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = random(40, WIDTH - 40);
    starY = random(40, HEIGHT - 40);
    playSound("star");
    // 여기서 score를 1 올려 보세요!
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
  // 여기에 drawText(...)로 점수를 화면에 띄워 보세요!
}`,
      referenceCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;
let score = 0;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) playerX = playerX + speed;
  if (keys.left) playerX = playerX - speed;
  if (keys.down) playerY = playerY + speed;
  if (keys.up) playerY = playerY - speed;

  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = random(40, WIDTH - 40);
    starY = random(40, HEIGHT - 40);
    score = score + 1;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      altCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;
let points = 0;

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;
  playerX = Math.max(20, Math.min(WIDTH - 20, playerX));
  playerY = Math.max(20, Math.min(HEIGHT - 20, playerY));

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = random(40, WIDTH - 40);
    starY = random(40, HEIGHT - 40);
    points++;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
  drawText(\`★ \${points}점\`, 18, 18, 20, "#FFFFFF");
}`,
      wrongCode: `let playerX = 120;
let playerY = 180;
let starX = 360;
let starY = 140;
let score = 0;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) playerX += speed;
  if (keys.left) playerX -= speed;
  if (keys.down) playerY += speed;
  if (keys.up) playerY -= speed;
  if (playerX < 20) playerX = 20;
  if (playerX > WIDTH - 20) playerX = WIDTH - 20;
  if (playerY < 20) playerY = 20;
  if (playerY > HEIGHT - 20) playerY = HEIGHT - 20;

  if (distance(playerX, playerY, starX, starY) < 32) {
    starX = random(40, WIDTH - 40);
    starY = random(40, HEIGHT - 40);
    score = 1;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(starX, starY, 14);
  drawPlayer(playerX, playerY, 22);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '별을 잡는 순간 score에 얼마를 더해야 할까요? 그리고 점수가 보이려면 draw() 안에서 어떤 명령어로 글자를 그려야 할까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '별 충돌 if문 안에 score = score + 1; 을 넣고, draw() 맨 아래에 drawText("점수: " + score, 16, 16, 20, "#FFE8A3"); 를 추가해 보세요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '두 곳에 한 줄씩 추가하면 됩니다.',
          code: '// 충돌 if문 안:\nscore = score + 1;\n\n// draw() 안:\ndrawText("점수: " + score, 16, 16, 20, "#FFE8A3");'
        },
        {
          label: '4단계 · 해설과 예시',
          text: 'score = score + 1; (또는 score += 1;)은 잡을 때마다 숫자를 1씩 누적하고, draw()는 매 프레임 바뀐 score를 화면에 다시 적어 줍니다.',
          code: 'if (distance(playerX, playerY, starX, starY) < 32) {\n  starX = random(40, WIDTH - 40);\n  starY = random(40, HEIGHT - 40);\n  score = score + 1;\n  playSound("star");\n}\n\nfunction draw() {\n  clear();\n  drawStar(starX, starY, 14);\n  drawPlayer(playerX, playerY, 22);\n  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");\n}'
        }
      ],
      nextHook: '점수까지 생겼어요! 그런데 가만히 멈춰 있는 별만 줍다 보니 조금 쉬워지네요. 별도 밤하늘을 스스로 떠다니게 만들면 어떨까요? 그러려면 정보를 정리할 새 방법이 필요해요.',
      phases: [
        { name: 'start', frames: 5, keys: {} },
        { name: 'catchThree', frames: 650, steer: 'toStar', stopOnCatches: 3 }
      ],
      grade: function (sim) {
        const [start, catchP] = sim.phases;
        const startNums = extractNumbers(start.last ? start.last.texts : []);
        if (startNums.length === 0) {
          return { pass: false, message: '화면에 점수가 보이지 않아요. draw() 안에서 drawText("점수: " + score, 16, 16)을 호출해 보세요.' };
        }
        if (startNums.indexOf(0) === -1) {
          return { pass: false, message: '게임 시작 시 점수가 0으로 표시되어야 해요. let score = 0; 으로 시작하고 있는지 확인해 보세요.' };
        }
        if (catchP.caughtCount < 2) {
          return { pass: false, message: '별을 2번 이상 잡는 동작이 확인되지 않았어요.' };
        }
        const endNums = extractNumbers(catchP.last ? catchP.last.texts : []);
        const maxEnd = endNums.length > 0 ? Math.max.apply(null, endNums) : 0;
        if (maxEnd <= 1) {
          return { pass: false, message: '별을 여러 번 잡았는데 점수가 ' + maxEnd + '에서 더 오르지 않았어요. score = 1 대신 score = score + 1로 누적해 보세요.' };
        }
        return { pass: true, message: '별을 잡을 때마다 점수가 착착 올라가네요! 벌써 미니 게임 모양이 갖춰졌어요.' };
      }
    }
  ];

  School.lessonsPart1 = LESSONS_1_TO_7;
})(typeof self !== 'undefined' ? self : window);
