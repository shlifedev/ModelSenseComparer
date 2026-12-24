// out/src/curriculum/lessons_8_to_13.js
// Lessons 8–13: Objects, Functions, Arrays & Loops, Hazards & Invincibility,
// Game Over / Restart State Machine, Difficulty Curve & Standalone Export.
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

  function joinTexts(texts) {
    return (texts || []).map((t) => String(t.text || '')).join(' ');
  }

  const LESSONS_8_TO_13 = [
    // =========================================================================
    // LESSON 8
    // =========================================================================
    {
      id: 8,
      title: '떠다니는 별과 묶음 데이터',
      concept: '객체 ({ ... })',
      estMinutes: 6,
      storyHtml: `
        <p>가만히 서서 잡히길 기다리는 별은 금방 쉬워져요. 이제 별이 스스로 하늘을 천천히 떠다니며 벽에 통통 튕기게 만들어 봅시다.</p>
        <p>그런데 잠깐, 별이 움직이려면 가로 속도(<code>vx</code>)와 세로 속도(<code>vy</code>)가 더 필요해요. 지금까지처럼 변수를 따로 만들면 <code>playerX</code>, <code>playerY</code>, <code>playerSize</code>, <code>starX</code>, <code>starY</code>, <code>starVx</code>, <code>starVy</code>… 코드 맨 위가 끝없이 길어져 누가 누구 값인지 한눈에 안 들어옵니다.</p>
        <p>그래서 이번 시작 코드에서는 비행선 정보를 <code>player = { x: 120, y: 180, size: 22 }</code>로, 별 정보를 <code>star = { x: 360, y: 140, vx: 2.2, vy: 1.7, size: 14 }</code>로 깔끔하게 묶어 두었어요. 이제 <code>star.x = star.x + star.vx;</code>처럼 점(<code>.</code>)을 찍어 꺼내 쓰고, 벽에 닿으면 <code>star.vx = -star.vx;</code>로 방향만 뒤집어 주면 됩니다!</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 객체 (Object, <code>{ }</code>)</strong>
          <p>서로 관련된 여러 값을 이름표와 함께 한 덩어리로 묶어 둔 자료를 <strong>객체</strong>라고 해요. <code>star.x</code>처럼 점(<code>.</code>)으로 안쪽 값에 접근하면 코드가 문장처럼 읽기 쉬워집니다.</p>
        </div>
      `,
      goals: [
        '별이 매 프레임 star.vx, star.vy 만큼 스스로 떠다니기',
        '별이 화면 네 벽에 닿으면 밖으로 나가지 않고 반대 방향으로 튕겨 나오기',
        '움직이는 별을 잡으면 점수가 오르고 새 위치로 옮겨가기'
      ],
      starterCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 140, vx: 2.2, vy: 1.7, size: 14 };
let score = 0;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  // 1) 별을 star.vx, star.vy 만큼 움직이고
  // 2) 벽(20 ~ WIDTH - 20, 20 ~ HEIGHT - 20)에 닿으면 방향을 반대로 뒤집어 보세요!

  if (distance(player.x, player.y, star.x, star.y) < 32) {
    star.x = random(40, WIDTH - 40);
    star.y = random(40, HEIGHT - 40);
    score = score + 1;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      referenceCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 140, vx: 2.2, vy: 1.7, size: 14 };
let score = 0;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  star.x = star.x + star.vx;
  star.y = star.y + star.vy;
  if (star.x < 20 || star.x > WIDTH - 20) {
    star.vx = -star.vx;
  }
  if (star.y < 20 || star.y > HEIGHT - 20) {
    star.vy = -star.vy;
  }

  if (distance(player.x, player.y, star.x, star.y) < 32) {
    star.x = random(40, WIDTH - 40);
    star.y = random(40, HEIGHT - 40);
    score = score + 1;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      altCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 140, dx: 2.5, dy: -1.8, size: 14 };
let score = 0;

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  player.x = Math.max(20, Math.min(WIDTH - 20, player.x));
  player.y = Math.max(20, Math.min(HEIGHT - 20, player.y));

  star.x += star.dx;
  star.y += star.dy;
  if (star.x < 20) { star.x = 20; star.dx = Math.abs(star.dx); }
  if (star.x > WIDTH - 20) { star.x = WIDTH - 20; star.dx = -Math.abs(star.dx); }
  if (star.y < 20) { star.y = 20; star.dy = Math.abs(star.dy); }
  if (star.y > HEIGHT - 20) { star.y = HEIGHT - 20; star.dy = -Math.abs(star.dy); }

  if (distance(player.x, player.y, star.x, star.y) < 34) {
    star.x = random(40, WIDTH - 40);
    star.y = random(40, HEIGHT - 40);
    score += 1;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      wrongCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 140, vx: 2.2, vy: 1.7, size: 14 };
let score = 0;

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  star.x = star.x + star.vx;
  star.y = star.y + star.vy;

  if (distance(player.x, player.y, star.x, star.y) < 32) {
    star.x = random(40, WIDTH - 40);
    star.y = random(40, HEIGHT - 40);
    score = score + 1;
    playSound("star");
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '별의 가로 속도가 +2.2라면 오른쪽으로 가고 있다는 뜻이에요. 오른쪽 벽에 부딪힌 뒤 왼쪽으로 돌아오려면 속도를 얼마로 바꾸면 될까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '먼저 star.x = star.x + star.vx; 와 star.y = star.y + star.vy; 로 별을 이동시키세요. 그다음 star.x < 20 || star.x > WIDTH - 20 일 때 star.vx = -star.vx; 로 부호를 뒤집고, y도 똑같이 처리하면 됩니다. (|| 는 "또는"이라는 뜻이에요.)'
        },
        {
          label: '3단계 · 일부 코드',
          text: '별 이동과 벽 튕기기 코드를 이렇게 채워 보세요.',
          code: 'star.x = star.x + star.vx;\nstar.y = star.y + star.vy;\nif (star.x < 20 || star.x > WIDTH - 20) {\n  star.vx = -star.vx;\n}\n// star.y 도 같은 방식으로 튕겨 보세요'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '부호에 마이너스(-)를 붙이면 양수는 음수로, 음수는 양수로 뒤집혀서 당구공처럼 벽을 맞고 반사됩니다.',
          code: 'star.x = star.x + star.vx;\nstar.y = star.y + star.vy;\nif (star.x < 20 || star.x > WIDTH - 20) {\n  star.vx = -star.vx;\n}\nif (star.y < 20 || star.y > HEIGHT - 20) {\n  star.vy = -star.vy;\n}'
        }
      ],
      nextHook: '별이 스스로 날아다니니 쫓아가는 재미가 훨씬 커졌어요! 이제 민트빛 보너스 별을 하나 더 띄워 볼까요? 그런데 똑같은 15줄을 통째로 복사해서 붙여 넣어야 할까요?',
      phases: [
        { name: 'drift', frames: 220, keys: {} },
        { name: 'catchMoving', frames: 420, steer: 'toStar', stopOnCatches: 2 }
      ],
      grade: function (sim) {
        const [drift, catchP] = sim.phases;
        if (!drift.first || drift.first.stars.length === 0) {
          return { pass: false, message: '화면에 별이 보이지 않아요.' };
        }
        if (drift.starMovedFrames < 50) {
          return { pass: false, message: '별이 제자리에 멈춰 있어요. update() 안에서 star.x += star.vx; star.y += star.vy; 를 넣어 보세요.' };
        }
        if (drift.starOutOfBounds) {
          return { pass: false, message: '별이 벽에 튕기지 않고 화면 밖으로 나가 버렸어요! 벽에 닿으면 star.vx = -star.vx, star.vy = -star.vy 로 반사시켜 보세요.' };
        }
        if (catchP.caughtCount < 1) {
          return { pass: false, message: '움직이는 별을 잡았을 때 반응이 없어요. 충돌 감지가 그대로 동작하는지 확인해 보세요.' };
        }
        const nums = extractNumbers(catchP.last ? catchP.last.texts : []);
        if (nums.length === 0 || Math.max.apply(null, nums) < 1) {
          return { pass: false, message: '별을 잡았을 때 점수가 올라가지 않았어요.' };
        }
        return { pass: true, message: '통통 튕기며 날아다니는 별을 깔끔한 객체로 정리했어요!' };
      }
    },

    // =========================================================================
    // LESSON 9
    // =========================================================================
    {
      id: 9,
      title: '별 하나 더! 똑같은 일에 이름 붙이기',
      concept: '함수 (function)와 매개변수',
      estMinutes: 7,
      storyHtml: `
        <p>황금 별 옆에 작고 빠른 민트색 <strong>보너스 별(2점)</strong>을 하나 더 띄우고 싶어요. 그런데 방금 쓴 별 이동 + 벽 튕기기 + 잡기 판정 코드를 그대로 복사해 <code>bonusStar</code>용으로 붙여 넣으면 코드가 순식간에 두 배로 불어납니다. 나중에 판정 거리를 고치려면 두 군데를 다 찾아 고쳐야 하죠.</p>
        <p>대신 "별 하나를 받아서 움직이고, 벽에 튕기고, 비행선과 닿으면 점수를 올리는 일"을 <code>function updateStar(s) { ... }</code>라는 이름으로 한 번만 적어 두면 어떨까요? 그러면 <code>update()</code> 안에서는 딱 두 줄, <code>updateStar(star);</code>와 <code>updateStar(bonusStar);</code>만 부르면 됩니다!</p>
        <p>괄호 안의 <code>s</code>는 "지금 처리할 별"을 잠시 받아 두는 자리예요. <code>star</code>를 넘기면 <code>s</code>가 황금 별이 되고, <code>bonusStar</code>를 넘기면 <code>s</code>가 민트 별이 됩니다. 각 별 객체에 <code>points: 1</code>, <code>points: 2</code>를 넣어 두면 <code>score = score + s.points;</code> 한 줄로 두 별의 점수도 다르게 줄 수 있어요.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 함수 (<code>function</code>)와 매개변수</strong>
          <p>자주 쓰는 동작 묶음에 이름을 붙여 재사용하는 도구가 <strong>함수</strong>예요. 괄호 안에 받아 오는 재료(<code>s</code>)를 <strong>매개변수</strong>라고 부릅니다.</p>
        </div>
      `,
      goals: [
        '화면에 별 두 개(일반 별과 보너스 별)를 함께 띄우기',
        '두 별 모두 스스로 떠다니며 벽에 튕기고, 어느 별에 닿아도 잡히며 점수가 오르기'
      ],
      starterCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;

// 별 하나(s)를 받아 이동, 벽 튕기기, 충돌 판정을 처리하는 함수를 완성해 보세요!
function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound("star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  // 여기서 updateStar를 두 별 모두에게 불러 주세요!
  updateStar(star);
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  // 여기에 bonusStar도 그려 주세요!
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      referenceCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  updateStar(star);
  updateStar(bonusStar);
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      altCode: `let player = { x: 120, y: 180, size: 22 };
const stars = [
  { x: 360, y: 120, vx: 2.0, vy: 1.5, size: 14, color: "#FFD166", points: 1 },
  { x: 320, y: 260, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 3 }
];
let score = 0;

const stepStar = (item) => {
  item.x += item.vx;
  item.y += item.vy;
  if (item.x < 20 || item.x > WIDTH - 20) item.vx *= -1;
  if (item.y < 20 || item.y > HEIGHT - 20) item.vy *= -1;
  if (distance(player.x, player.y, item.x, item.y) < 32) {
    item.x = random(40, WIDTH - 40);
    item.y = random(40, HEIGHT - 40);
    score += item.points;
    playSound("star");
  }
};

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  player.x = Math.max(20, Math.min(WIDTH - 20, player.x));
  player.y = Math.max(20, Math.min(HEIGHT - 20, player.y));
  stars.forEach(stepStar);
}

function draw() {
  clear();
  stars.forEach((s) => drawStar(s.x, s.y, s.size, s.color));
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      wrongCode: `let player = { x: 120, y: 180, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound("star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  updateStar(star);
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: 'updateStar(star); 는 이미 불리고 있어요. bonusStar도 똑같이 움직이고 잡히려면 update()와 draw()에 각각 어떤 한 줄씩이 더 필요할까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: 'update() 안에서 updateStar(star); 바로 아래에 updateStar(bonusStar); 를 추가하고, draw() 안에서 drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color); 를 불러 주세요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '딱 두 줄만 넣으면 됩니다.',
          code: '// update() 안:\nupdateStar(star);\nupdateStar(bonusStar);\n\n// draw() 안:\ndrawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '함수를 한 번 잘 만들어 두면 별이 2개든 5개든 단 한 줄 호출만으로 똑같은 규칙을 적용할 수 있어요.',
          code: 'updateStar(star);\nupdateStar(bonusStar);\n\n// draw() 안:\ndrawStar(star.x, star.y, star.size, star.color);\ndrawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);'
        }
      ],
      nextHook: '함수 덕분에 별 두 개를 깔끔하게 다뤘어요! 그런데 별만 줍다 보면 방해꾼이 없어서 긴장감이 부족하죠. 이제 하늘 위에서 붉은 운석이 여러 개 쏟아지게 해 볼까요?',
      phases: [
        { name: 'driftBoth', frames: 180, keys: {} },
        { name: 'catchStar0', frames: 320, steer: 'toStar0', stopOnCatches: 1 },
        { name: 'catchStar1', frames: 320, steer: 'toStar1', stopOnCatches: 1 }
      ],
      grade: function (sim) {
        const [drift, c0, c1] = sim.phases;
        if (!drift.first || drift.first.stars.length < 2) {
          return { pass: false, message: '화면에 별이 2개 이상 보여야 해요. draw() 안에서 bonusStar도 drawStar(...)로 그려 보세요.' };
        }
        if (drift.starMovedFrames < 40 || drift.star2MovedFrames < 40) {
          return { pass: false, message: '두 번째 별이 움직이지 않고 멈춰 있어요. update() 안에서 updateStar(bonusStar); 를 호출했는지 확인해 보세요.' };
        }
        if (drift.starOutOfBounds) {
          return { pass: false, message: '별 중 하나가 화면 밖으로 나갔어요. 벽 튕기기 조건을 확인해 보세요.' };
        }
        if (c0.caughtCount < 1 || c1.caughtCount < 1) {
          return { pass: false, message: '두 별 모두 비행선으로 닿았을 때 잡혀야 해요. 두 번째 별도 충돌 검사를 거치고 있는지 확인해 보세요.' };
        }
        const endNums = extractNumbers(c1.last ? c1.last.texts : []);
        const maxScore = endNums.length > 0 ? Math.max.apply(null, endNums) : 0;
        if (maxScore < 2) {
          return { pass: false, message: '두 별을 모두 잡았을 때 점수가 2 이상 올라가야 해요.' };
        }
        return { pass: true, message: '함수 하나로 두 별을 완벽히 움직였어요! 코드가 길어지지 않고 훨씬 깔끔해졌죠.' };
      }
    },

    // =========================================================================
    // LESSON 10
    // =========================================================================
    {
      id: 10,
      title: '운석 여러 개가 쏟아지게 하기',
      concept: '배열 ([])과 반복문 (for)',
      estMinutes: 7,
      storyHtml: `
        <p>이제 게임에 진짜 긴장감을 불어넣을 차례예요. 하늘 위쪽에서 붉은 운석 4개가 계속 쏟아져 내리게 만들어 봅시다.</p>
        <p>운석이 4개라고 해서 <code>meteor1</code>, <code>meteor2</code>, <code>meteor3</code>, <code>meteor4</code> 변수를 네 개 만들고 코드를 네 번씩 부를 수도 있겠지만, 나중에 운석을 8개로 늘리고 싶으면 또 손으로 줄줄이 고쳐야 해요.</p>
        <p>대신 운석들을 대괄호 <code>[ ... ]</code>로 감싼 한 줄짜리 목록(<code>meteors</code>)에 담아 두고, <code>for (let i = 0; i &lt; meteors.length; i++)</code>로 첫 번째부터 마지막까지 차례대로 꺼내 움직이면 운석이 4개든 40개든 코드는 똑같이 6줄이면 됩니다! 운석이 바닥(<code>HEIGHT + 20</code>) 아래로 지나가면 다시 하늘 위(<code>y = -20</code>)의 무작위 가로 위치로 올려 보내 끊임없이 쏟아지게 하세요.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 배열 (<code>[ ]</code>)과 반복문 (<code>for</code>)</strong>
          <p>비슷한 물건 여러 개를 번호 붙여 담아 두는 목록이 <strong>배열</strong>이고, 목록 안의 모든 항목에 똑같은 일을 순서대로 시키는 문법이 <strong>반복문</strong>이에요. 컴퓨터가 사람보다 압도적으로 잘하는 일이 바로 이것이랍니다.</p>
        </div>
      `,
      goals: [
        '운석 4개(3개 이상)가 동시에 화면에 나타나 아래로 떨어지기',
        '바닥 아래로 사라진 운석이 다시 위쪽에서 끊임없이 재등장하기'
      ],
      starterCode: `let player = { x: 120, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  updateStar(star);
  updateStar(bonusStar);

  // 1) for 반복문으로 meteors의 각 운석을 아래로(m.y += m.speed) 떨어뜨리고
  // 2) 바닥(HEIGHT + 20)을 넘어가면 위쪽(m.y = -20, m.x = random(...))으로 되돌려 보세요!
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  // 3) 여기에서도 for 반복문으로 drawMeteor(m.x, m.y, m.size)를 그려 보세요!
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      referenceCode: `let player = { x: 120, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      altCode: `let player = { x: 120, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let rocks = [];
for (let k = 0; k < 5; k++) {
  rocks.push({ x: 60 + k * 90, y: -30 * k, speed: 2.3 + k * 0.25, size: 15 });
}

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx *= -1;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy *= -1;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    playSound("star");
  }
}

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  player.x = Math.max(20, Math.min(WIDTH - 20, player.x));
  player.y = Math.max(20, Math.min(HEIGHT - 20, player.y));
  updateStar(star);
  updateStar(bonusStar);

  for (const m of rocks) {
    m.y += m.speed;
    if (m.y > HEIGHT + 25) {
      m.y = random(-80, -20);
      m.x = random(25, WIDTH - 25);
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  rocks.forEach((m) => drawMeteor(m.x, m.y, m.size));
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      wrongCode: `let player = { x: 120, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 340, y: 260, vx: -2.8, vy: 2.1, size: 11, color: "#72EFDD", points: 2 };
let score = 0;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    playSound("star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    meteors[i].y = meteors[i].y + meteors[i].speed;
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    drawMeteor(meteors[i].x, meteors[i].y, meteors[i].size);
  }
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '운석 하나가 아래로 떨어지다가 y가 HEIGHT + 20보다 커지면 화면 밖으로 나간 거예요. 이 운석이 다시 위에서 떨어지려면 y와 x를 어떻게 바꿔 주면 될까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: 'update()에서는 for (let i = 0; i < meteors.length; i++) 로 각 운석 m의 y에 m.speed를 더하고, m.y > HEIGHT + 20이면 m.y = -20; m.x = random(25, WIDTH - 25); 로 돌려보내세요. draw()에서도 같은 for문으로 drawMeteor(m.x, m.y, m.size)를 부릅니다.'
        },
        {
          label: '3단계 · 일부 코드',
          text: 'update() 안에 이 반복문을 채워 보세요.',
          code: 'for (let i = 0; i < meteors.length; i++) {\n  let m = meteors[i];\n  m.y = m.y + m.speed;\n  if (m.y > HEIGHT + 20) {\n    m.y = ___;\n    m.x = random(25, WIDTH - 25);\n  }\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: '배열의 길이는 meteors.length로 알 수 있어요. 나중에 meteors 배열에 객체를 하나 더 넣기만 해도 반복문 코드는 손댈 필요가 없습니다.',
          code: '// update() 안:\nfor (let i = 0; i < meteors.length; i++) {\n  let m = meteors[i];\n  m.y = m.y + m.speed;\n  if (m.y > HEIGHT + 20) {\n    m.y = -20;\n    m.x = random(25, WIDTH - 25);\n  }\n}\n\n// draw() 안:\nfor (let i = 0; i < meteors.length; i++) {\n  drawMeteor(meteors[i].x, meteors[i].y, meteors[i].size);\n}'
        }
      ],
      nextHook: '우르르 쏟아지는 운석이 꽤 그럴싸해요! 그런데 지금은 운석이 비행선을 그냥 통과해 버리네요. 부딪히면 하트 목숨이 줄어들고, 잠깐 깜빡이며 보호되는 규칙을 넣어 볼까요?',
      phases: [
        { name: 'rain', frames: 320, keys: {} }
      ],
      grade: function (sim) {
        const p = sim.phases[0];
        if (p.maxMeteors < 3) {
          return { pass: false, message: '화면에 운석이 3개 이상 동시에 그려져야 해요. draw() 안에서 반복문으로 drawMeteor(...)를 호출해 보세요.' };
        }
        if (p.avgMeteorSpeed < 0.8) {
          return { pass: false, message: '운석이 아래로 떨어지지 않고 있어요. update() 반복문 안에서 m.y = m.y + m.speed; 를 넣어 보세요.' };
        }
        if (p.meteorRespawns < 2) {
          return { pass: false, message: '바닥으로 떨어진 운석이 다시 위에서 나타나지 않고 사라져 버렸어요. m.y > HEIGHT + 20일 때 m.y = -20으로 올려 보내 보세요.' };
        }
        return { pass: true, message: '성공! 배열과 반복문으로 운석 비가 끊임없이 쏟아지는 하늘을 만들었어요.' };
      }
    },

    // =========================================================================
    // LESSON 11
    // =========================================================================
    {
      id: 11,
      title: '운석에 부딪히면 목숨 줄어들기',
      concept: '반복문 안 충돌과 무적 타이머',
      estMinutes: 7,
      storyHtml: `
        <p>운석이 비행선을 뚫고 지나가면 피할 이유가 없죠. 목숨 변수 <code>let lives = 3;</code>을 만들고, 오른쪽 위에 <code>drawHeart</code>로 하트를 목숨 개수만큼 그려 봅시다.</p>
        <p>이제 운석 반복문 안에서 <code>distance(player.x, player.y, m.x, m.y) &lt; 28</code>이면 <code>lives = lives - 1;</code>을 실행하면 될 것 같죠? 그런데 그렇게만 쓰면 <strong>운석 하나를 스쳤을 뿐인데 0.05초 만에 목숨 3개가 한꺼번에 증발</strong>하는 억울한 버그를 만나게 돼요! <code>update()</code>가 1초에 60번 돌기 때문에 운석과 겹쳐 있는 10프레임 동안 매 프레임 목숨이 깎이거든요.</p>
        <p>모든 액션 게임은 이 문제를 <strong>무적 타이머(<code>invincible</code>)</strong>로 해결합니다. 부딪히는 순간 <code>invincible = 60;</code>(약 1초)을 걸어 두고, <code>invincible &gt; 0</code>인 동안에는 매 프레임 1씩 줄이면서 추가 피해를 막아 주는 거예요. 비행선도 <code>drawPlayer(player.x, player.y, player.size, invincible &gt; 0)</code>처럼 넘겨 주면 무적 동안 반짝깜빡여서 플레이어가 한눈에 알 수 있어요!</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 프레임 타이머 (상태 카운트다운)</strong>
          <p>60fps 게임에서는 숫자 <code>60</code>이 곧 1초예요. 어떤 사건이 일어났을 때 타이머 변수에 <code>60</code>을 넣고 매 프레임 <code>1</code>씩 빼면, 별도 시계 없이도 "1초 동안 무적" 같은 시간 규칙을 깔끔하게 만들 수 있어요.</p>
        </div>
      `,
      goals: [
        '화면 오른쪽 위에 하트(drawHeart) 3개 표시하기',
        '운석에 부딪히면 하트가 1 줄고 playSound("hit")가 울리기',
        '부딪힌 직후 잠깐 무적 시간이 작동해 한 번에 하트가 여러 개 깎이지 않기'
      ],
      starterCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  if (invincible > 0) {
    invincible = invincible - 1;
  }

  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
    // 여기에 운석과 비행선의 충돌 검사 + 무적(invincible) 처리를 넣어 보세요!
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  // 여기에 반복문으로 lives 개수만큼 drawHeart를 그려 보세요!
}`,
      referenceCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  if (invincible > 0) {
    invincible = invincible - 1;
  }

  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives = lives - 1;
      invincible = 60;
      playSound("hit");
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  for (let i = 0; i < lives; i++) {
    drawHeart(WIDTH - 28 - i * 28, 26, 12);
  }
}`,
      altCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let hp = 3;
let shield = 0;
let meteors = [
  { x: 90, y: -20, speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60, speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx *= -1;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy *= -1;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    playSound("star");
  }
}

function update() {
  const speed = keys.space ? 8 : 4;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  player.x = Math.max(20, Math.min(WIDTH - 20, player.x));
  player.y = Math.max(20, Math.min(HEIGHT - 20, player.y));
  if (shield > 0) shield--;

  updateStar(star);
  updateStar(bonusStar);

  meteors.forEach((m) => {
    m.y += m.speed;
    if (m.y > HEIGHT + 20) { m.y = -20; m.x = random(25, WIDTH - 25); }
    if (shield <= 0 && Math.hypot(player.x - m.x, player.y - m.y) < 28) {
      hp = Math.max(0, hp - 1);
      shield = 50;
      m.y = -30;
      playSound("hit");
    }
  });
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  meteors.forEach((m) => drawMeteor(m.x, m.y, m.size));
  drawPlayer(player.x, player.y, player.size, shield > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  let k = 0;
  while (k < hp) {
    drawHeart(400 + k * 26, 26, 12);
    k++;
  }
}`,
      wrongCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    playSound("star");
  }
}

function update() {
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y += m.speed;
    if (m.y > HEIGHT + 20) { m.y = -20; m.x = random(25, WIDTH - 25); }
    // 무적 시간(invincible) 없이 매 프레임 바로 목숨을 깎는 흔한 실수!
    if (distance(player.x, player.y, m.x, m.y) < 28) {
      lives = lives - 1;
      playSound("hit");
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) drawMeteor(meteors[i].x, meteors[i].y, meteors[i].size);
  drawPlayer(player.x, player.y, player.size);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  for (let i = 0; i < lives; i++) drawHeart(WIDTH - 28 - i * 28, 26, 12);
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '운석과 거리가 가까워졌을 때 무조건 목숨을 깎으면 안 돼요. 어떤 조건이 함께 참일 때만 목숨이 줄어야 할까요? (&& 는 "그리고"라는 뜻이에요.)'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '운석 반복문 안에 if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) 를 넣고, 그 안에서 lives를 1 줄이고 invincible = 60; 과 playSound("hit"); 를 실행하세요. draw()에서는 i가 0부터 lives보다 작을 때까지 drawHeart를 그립니다.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '충돌 처리와 하트 그리기를 이렇게 써 보세요.',
          code: '// update() 운석 반복문 안:\nif (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {\n  lives = lives - 1;\n  invincible = 60;\n  playSound("hit");\n}\n\n// draw() 안:\nfor (let i = 0; i < lives; i++) {\n  drawHeart(WIDTH - 28 - i * 28, 26, 12);\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: 'invincible === 0 조건 덕분에 한 번 맞으면 60프레임(1초) 동안 추가 피해가 막히고, drawHeart 반복문은 lives가 줄어든 만큼 하트 개수를 자동으로 맞춰 줍니다.',
          code: 'if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {\n  lives = lives - 1;\n  invincible = 60;\n  playSound("hit");\n}\n\nfor (let i = 0; i < lives; i++) {\n  drawHeart(WIDTH - 28 - i * 28, 26, 12);\n}'
        }
      ],
      nextHook: '이제 운석을 피하는 손에 땀이 쥐어지네요! 그런데 하트 3개가 다 떨어져도 게임이 끝나지 않고 계속 돌아가요. 게임 오버 화면과 R 키로 다시 시작하는 기능을 만들어 봅시다.',
      phases: [
        { name: 'start', frames: 5, keys: {} },
        { name: 'takeHit', frames: 320, steer: 'toMeteor', stopOnHeartsBelow: 2 },
        { name: 'stayInvincible', frames: 8, steer: 'toMeteor' }
      ],
      grade: function (sim) {
        const [start, hit, inv] = sim.phases;
        if (start.heartFirst !== 3) {
          return { pass: false, message: '게임 시작 시 하트(drawHeart)가 3개 표시되어야 해요. 현재 ' + start.heartFirst + '개 보입니다.' };
        }
        if (hit.heartLast >= 3) {
          return { pass: false, message: '운석과 부딪혀도 하트가 줄지 않았어요. 운석 반복문 안에서 distance(player.x, player.y, m.x, m.y) < 28 검사를 확인해 보세요.' };
        }
        if (hit.allSounds.indexOf('hit') === -1 && hit.allSounds.length === 0) {
          return { pass: false, message: '운석에 부딪혔을 때 피격 소리가 울리지 않았어요. playSound("hit"); 를 넣어 보세요.' };
        }
        if (inv.heartLast < 2) {
          return { pass: false, message: '운석 한 번에 하트가 순식간에 여러 개 깎였어요! invincible === 0 조건과 invincible = 60 무적 타이머를 넣었는지 확인해 보세요.' };
        }
        return { pass: true, message: '하트 표시와 무적 시간까지 깔끔해요! 이제 운석 하나를 피할 때마다 진짜 긴장감이 느껴져요.' };
      }
    },

    // =========================================================================
    // LESSON 12
    // =========================================================================
    {
      id: 12,
      title: '게임 오버와 다시 시작 만들기',
      concept: '게임 상태 전환 (State Machine)',
      estMinutes: 7,
      storyHtml: `
        <p>방금 만든 게임에서 일부러 운석에 세 번 부딪혀 보세요. 하트가 전부 사라졌는데도 비행선은 여전히 날아다니고 별도 계속 주울 수 있습니다. 끝이 있어야 한 판의 긴장감이 완성돼요.</p>
        <p>게임이 끝났는지 기억하는 변수 <code>let gameOver = false;</code>를 하나 두면 화면을 깔끔하게 두 가지 상태로 나눌 수 있어요. 목숨이 <code>0</code> 이하가 되는 순간 <code>gameOver = true;</code>로 바꾸고 <code>playSound("gameover");</code>를 울립니다.</p>
        <p><code>gameOver</code>가 참일 때는 <code>update()</code> 맨 앞에서 <code>if (keys.restart) { ... }</code>만 확인하고 <code>return;</code>으로 함수를 끝내 버리세요! 그러면 비행선과 운석이 그 자리에 딱 멈춰서 최종 점수를 보여 줍니다. 여기서 흔한 실수 하나: <strong>다시 시작할 때 <code>gameOver = false;</code>만 적고 <code>lives = 3;</code>을 깜빡하면</strong> 다음 프레임에 곧바로 다시 게임 오버가 돼 버려요. 점수, 목숨, 무적 시간, 비행선과 운석 위치까지 한꺼번에 깔끔히 초기화해 주는 <code>resetGame()</code> 함수를 만들어 봅시다.</p>
        <div class="concept-box">
          <strong>방금 만난 개념 · 상태 전환 (State Machine)</strong>
          <p>"플레이 중"과 "게임 오버"처럼 프로그램이 지금 어느 단계에 있는지 변수로 기억해 두고, 상태에 따라 실행할 코드를 갈라 주는 설계예요. 시작 화면, 일시정지, 엔딩 화면도 전부 같은 원리로 만듭니다.</p>
        </div>
      `,
      goals: [
        '하트가 0이 되면 게임 오버 안내 글자가 뜨고 움직임이 멈추기',
        'R 키(또는 다시 시작 버튼, keys.restart)를 누르면 하트 3개·점수 0점으로 깔끔하게 새 판 시작하기'
      ],
      starterCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function resetGame() {
  // 새 판을 시작할 때 초기화해야 할 값들을 채워 보세요!
  score = 0;
  lives = 3;
  invincible = 0;
  gameOver = false;
  player.x = 240;
  player.y = 260;
  for (let i = 0; i < meteors.length; i++) {
    meteors[i].y = -40 - i * 60;
    meteors[i].x = random(30, WIDTH - 30);
  }
}

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  // 1) 만약 gameOver라면 keys.restart를 확인해 resetGame()을 부르고 return; 하세요!

  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  if (invincible > 0) {
    invincible = invincible - 1;
  }

  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives = lives - 1;
      invincible = 60;
      playSound("hit");
      // 2) lives <= 0 이 되면 gameOver = true; 와 playSound("gameover"); 를 실행해 보세요!
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  for (let i = 0; i < lives; i++) {
    drawHeart(WIDTH - 28 - i * 28, 26, 12);
  }
  // 3) gameOver가 참일 때 화면 가운데에 게임 오버 안내 문구를 띄워 보세요!
}`,
      referenceCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90,  y: -20,  speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60,  speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function resetGame() {
  score = 0;
  lives = 3;
  invincible = 0;
  gameOver = false;
  player.x = 240;
  player.y = 260;
  for (let i = 0; i < meteors.length; i++) {
    meteors[i].y = -40 - i * 60;
    meteors[i].x = random(30, WIDTH - 30);
  }
}

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  if (gameOver) {
    if (keys.restart) {
      resetGame();
    }
    return;
  }

  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  if (invincible > 0) {
    invincible = invincible - 1;
  }

  updateStar(star);
  updateStar(bonusStar);

  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives = lives - 1;
      invincible = 60;
      playSound("hit");
      if (lives <= 0) {
        gameOver = true;
        playSound("gameover");
      }
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  for (let i = 0; i < lives; i++) {
    drawHeart(WIDTH - 28 - i * 28, 26, 12);
  }
  if (gameOver) {
    drawText("게임 오버", WIDTH / 2, 145, 32, "#FFD166", "center");
    drawText("R 키 또는 다시 시작 버튼으로 새 판", WIDTH / 2, 192, 16, "#E2E8F0", "center");
  }
}`,
      altCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;
let mode = "play";

let meteors = [
  { x: 90, y: -20, speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60, speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx *= -1;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy *= -1;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    playSound("star");
  }
}

function update() {
  if (mode === "over") {
    if (keys.restart) {
      mode = "play";
      lives = 3;
      score = 0;
      invincible = 0;
      player.x = 240; player.y = 260;
      meteors.forEach((m, idx) => { m.y = -40 - idx * 55; });
    }
  } else {
    const speed = keys.space ? 8 : 4;
    if (keys.right) player.x += speed;
    if (keys.left) player.x -= speed;
    if (keys.down) player.y += speed;
    if (keys.up) player.y -= speed;
    player.x = Math.max(20, Math.min(WIDTH - 20, player.x));
    player.y = Math.max(20, Math.min(HEIGHT - 20, player.y));
    if (invincible > 0) invincible--;
    updateStar(star);
    updateStar(bonusStar);
    for (const m of meteors) {
      m.y += m.speed;
      if (m.y > HEIGHT + 20) { m.y = -20; m.x = random(25, WIDTH - 25); }
      if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
        lives--;
        invincible = 55;
        playSound("hit");
        if (lives <= 0) { mode = "over"; playSound("gameover"); }
      }
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  meteors.forEach((m) => drawMeteor(m.x, m.y, m.size));
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  for (let i = 0; i < lives; i++) drawHeart(WIDTH - 28 - i * 28, 26, 12);
  if (mode === "over") {
    drawText("GAME OVER", WIDTH / 2, 150, 30, "#FFD166", "center");
    drawText("Press R to restart", WIDTH / 2, 190, 16, "#FFFFFF", "center");
  }
}`,
      wrongCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90, y: -20, speed: 2.4, size: 16 },
  { x: 200, y: -110, speed: 2.8, size: 15 },
  { x: 310, y: -60, speed: 2.2, size: 17 },
  { x: 410, y: -160, speed: 3.0, size: 15 }
];

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx *= -1;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy *= -1;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    playSound("star");
  }
}

function update() {
  if (gameOver) {
    if (keys.restart) {
      // lives를 3으로 되돌리지 않고 gameOver만 끄는 흔한 실수!
      gameOver = false;
      score = 0;
    }
    return;
  }
  let speed = 4;
  if (keys.space) speed = 8;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  if (invincible > 0) invincible--;
  updateStar(star);
  updateStar(bonusStar);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y += m.speed;
    if (m.y > HEIGHT + 20) { m.y = -20; m.x = random(25, WIDTH - 25); }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives--;
      invincible = 60;
      playSound("hit");
      if (lives <= 0) gameOver = true;
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) drawMeteor(meteors[i].x, meteors[i].y, meteors[i].size);
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  for (let i = 0; i < lives; i++) drawHeart(WIDTH - 28 - i * 28, 26, 12);
  if (gameOver) drawText("게임 오버", WIDTH / 2, 150, 30, "#FFD166", "center");
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: 'gameOver가 true인 동안에는 비행선과 운석 코드가 실행되지 않아야 해요. update()의 맨 앞을 어떻게 막고, 어떤 키가 눌리면 resetGame()을 불러야 할까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '① update() 맨 위에 if (gameOver) { if (keys.restart) resetGame(); return; } 를 적으세요. ② 목숨을 깎는 곳에 if (lives <= 0) { gameOver = true; playSound("gameover"); } 를 넣으세요. ③ draw() 맨 아래에 if (gameOver) { drawText("게임 오버", ...); } 를 추가하세요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: 'update() 맨 앞과 목숨 체크에 아래 코드를 넣어 보세요.',
          code: 'if (gameOver) {\n  if (keys.restart) {\n    resetGame();\n  }\n  return;\n}\n\n// 목숨이 줄어든 직후:\nif (lives <= 0) {\n  gameOver = true;\n  playSound("gameover");\n}'
        },
        {
          label: '4단계 · 해설과 예시',
          text: 'return; 은 그 즉시 함수를 끝냅니다. 덕분에 gameOver일 때는 아래쪽 이동·충돌 코드가 전혀 돌지 않고, R 키를 누르면 resetGame()이 목숨·점수·위치를 모두 새 판 상태로 돌려놓아요.',
          code: '// draw() 맨 아래:\nif (gameOver) {\n  drawText("게임 오버", WIDTH / 2, 145, 32, "#FFD166", "center");\n  drawText("R 키로 다시 시작", WIDTH / 2, 192, 16, "#E2E8F0", "center");\n}'
        }
      ],
      nextHook: '이제 처음부터 끝까지 한 판이 완벽히 돌아가는 게임이에요! 마지막 레슨에서는 점수가 오를수록 운석이 점점 빨라지게 만들고, 최고 점수를 기록한 뒤 내 컴퓨터에 영구 소장할 HTML 파일 하나로 완성해 봅시다.',
      phases: [
        { name: 'loseAll', frames: 780, steer: 'toMeteor', stopOnHeartsBelow: 0 },
        { name: 'frozenCheck', frames: 20, keys: { right: true, down: true } },
        { name: 'restartPress', frames: 8, tapRestartOnFrame: 1 },
        { name: 'playAgain', frames: 16, keys: { right: true } }
      ],
      grade: function (sim) {
        const [lose, frozen, restarted, again] = sim.phases;
        if (lose.heartLast > 0) {
          return { pass: false, message: '운석에 여러 번 부딪혔는데 하트가 0까지 줄지 않았어요.' };
        }
        const fDx = Math.abs(frozen.last.players[0].x - frozen.first.players[0].x);
        const fDy = Math.abs(frozen.last.players[0].y - frozen.first.players[0].y);
        if (fDx > 1.5 || fDy > 1.5) {
          return { pass: false, message: '하트가 0이 되었는데도 비행선이 계속 움직여요. gameOver일 때 update() 맨 앞에서 return; 으로 멈춰 주세요.' };
        }
        const overText = joinTexts(frozen.last ? frozen.last.texts : []);
        if (frozen.last.texts.length < 2 && !/오버|over|끝|다시|restart/i.test(overText)) {
          return { pass: false, message: '게임 오버 상태에서 안내 문구가 보이지 않아요. draw()에 if (gameOver) drawText("게임 오버", ...)를 넣어 보세요.' };
        }
        if (restarted.heartLast < 3) {
          return { pass: false, message: '다시 시작(keys.restart)을 눌렀는데 하트가 3개로 돌아오지 않았어요. resetGame()에서 lives = 3; 도 초기화했는지 확인해 보세요.' };
        }
        const aDx = again.last.players[0].x - again.first.players[0].x;
        if (aDx < 10) {
          return { pass: false, message: '다시 시작 후 비행선이 움직이지 않아요. gameOver = false; 로 되돌렸는지 확인해 보세요.' };
        }
        return { pass: true, message: '게임 오버와 새 판 다시 시작까지 완성됐어요! 이제 진짜 게임 한 편이 돌아가요.' };
      }
    },

    // =========================================================================
    // LESSON 13
    // =========================================================================
    {
      id: 13,
      title: '점점 빨라지는 난이도와 내 게임 완성하기',
      concept: '난이도 곡선 · 최고 기록 · 나만의 HTML 파일',
      estMinutes: 8,
      storyHtml: `
        <p>마지막 레슨이에요. 지금 만든 게임을 직접 몇 판 해 보면 두 가지 아쉬움이 보일 거예요. 첫째, 15점을 넘겨도 운석 속도가 처음과 똑같아서 실력이 늘수록 쉬워집니다. 둘째, 새 판을 시작하면 방금 세운 내 기록이 사라져 버려요.</p>
        <p>먼저 운석 이동 줄을 <code>m.y = m.y + m.speed + score * 0.14;</code>처럼 고쳐 보세요. 점수가 0일 때는 그대로지만, 별을 모을수록 운석이 조금씩 더 매섭게 쏟아집니다! 너무 빨라져 피할 수 없게 되는 걸 막으려면 <code>let extra = Math.min(score * 0.14, 4);</code>처럼 상한선을 걸어 두면 고수도 오래 버틸 수 있는 공정한 난이도 곡선이 됩니다.</p>
        <p>그리고 <code>let bestScore = 0;</code>을 추가해 점수가 오를 때마다 <code>if (score &gt; bestScore) bestScore = score;</code>로 갱신해 보세요. <code>resetGame()</code>에서는 <code>score</code>만 0으로 되돌리고 <code>bestScore</code>는 남겨 두면, 남과 비교하는 순위표 없이도 어제의 나보다 한 점 더 도전하는 재미가 생깁니다.</p>
        <div class="concept-box">
          <strong>이제 이 사이트를 떠나도 괜찮아요</strong>
          <p>이 레슨을 통과하면 <strong>내 게임 HTML 파일 하나로 내려받기</strong> 버튼이 열려요. 인터넷이 끊긴 컴퓨터에서도 더블클릭만 하면 실행되는 완전히 독립된 파일입니다. 메모장으로 열어 색, 속도, 별 개수를 마음대로 바꾸고, 친구에게 파일 하나만 건네 자랑해 보세요!</p>
        </div>
      `,
      goals: [
        '점수가 올라갈수록 운석이 실제로 더 빠르게 떨어지기',
        '최고 점수(bestScore)를 화면에 표시하고, 다시 시작해도 최고 점수가 유지되기'
      ],
      starterCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let bestScore = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90,  y: -20,  speed: 2.2, size: 16 },
  { x: 200, y: -110, speed: 2.5, size: 15 },
  { x: 310, y: -60,  speed: 2.0, size: 17 },
  { x: 410, y: -160, speed: 2.7, size: 15 }
];

function resetGame() {
  score = 0;
  lives = 3;
  invincible = 0;
  gameOver = false;
  player.x = 240;
  player.y = 260;
  for (let i = 0; i < meteors.length; i++) {
    meteors[i].y = -40 - i * 60;
    meteors[i].x = random(30, WIDTH - 30);
  }
}

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    // 1) score가 bestScore보다 커지면 bestScore를 갱신해 보세요!
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  if (gameOver) {
    if (keys.restart) {
      resetGame();
    }
    return;
  }

  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  if (invincible > 0) {
    invincible = invincible - 1;
  }

  updateStar(star);
  updateStar(bonusStar);

  // 2) 점수에 비례해 운석 추가 속도를 계산하고 아래 m.y에 더해 보세요!
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives = lives - 1;
      invincible = 60;
      playSound("hit");
      if (lives <= 0) {
        gameOver = true;
        playSound("gameover");
      }
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  // 3) 여기에 최고 점수(bestScore)도 화면에 그려 주세요!
  for (let i = 0; i < lives; i++) {
    drawHeart(WIDTH - 28 - i * 28, 26, 12);
  }
  if (gameOver) {
    drawText("게임 오버", WIDTH / 2, 140, 32, "#FFD166", "center");
    drawText("최종 점수: " + score + "  ·  최고: " + bestScore, WIDTH / 2, 184, 17, "#F8FAFC", "center");
    drawText("R 키 또는 다시 시작 버튼으로 새 판", WIDTH / 2, 216, 15, "#CBD5E1", "center");
  }
}`,
      referenceCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let bestScore = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90,  y: -20,  speed: 2.2, size: 16 },
  { x: 200, y: -110, speed: 2.5, size: 15 },
  { x: 310, y: -60,  speed: 2.0, size: 17 },
  { x: 410, y: -160, speed: 2.7, size: 15 }
];

function resetGame() {
  score = 0;
  lives = 3;
  invincible = 0;
  gameOver = false;
  player.x = 240;
  player.y = 260;
  for (let i = 0; i < meteors.length; i++) {
    meteors[i].y = -40 - i * 60;
    meteors[i].x = random(30, WIDTH - 30);
  }
}

function updateStar(s) {
  s.x = s.x + s.vx;
  s.y = s.y + s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx = -s.vx;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy = -s.vy;

  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score = score + s.points;
    if (score > bestScore) {
      bestScore = score;
    }
    playSound(s.points > 1 ? "bonus" : "star");
  }
}

function update() {
  if (gameOver) {
    if (keys.restart) {
      resetGame();
    }
    return;
  }

  let speed = 4;
  if (keys.space) speed = 8;

  if (keys.right) player.x = player.x + speed;
  if (keys.left) player.x = player.x - speed;
  if (keys.down) player.y = player.y + speed;
  if (keys.up) player.y = player.y - speed;

  if (player.x < 20) player.x = 20;
  if (player.x > WIDTH - 20) player.x = WIDTH - 20;
  if (player.y < 20) player.y = 20;
  if (player.y > HEIGHT - 20) player.y = HEIGHT - 20;

  if (invincible > 0) {
    invincible = invincible - 1;
  }

  updateStar(star);
  updateStar(bonusStar);

  let extraSpeed = Math.min(score * 0.16, 4);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y = m.y + m.speed + extraSpeed;
    if (m.y > HEIGHT + 20) {
      m.y = -20;
      m.x = random(25, WIDTH - 25);
    }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives = lives - 1;
      invincible = 60;
      playSound("hit");
      if (lives <= 0) {
        gameOver = true;
        playSound("gameover");
      }
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    drawMeteor(m.x, m.y, m.size);
  }
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  drawText("최고: " + bestScore, 16, 42, 14, "#CBD5E1");
  for (let i = 0; i < lives; i++) {
    drawHeart(WIDTH - 28 - i * 28, 26, 12);
  }
  if (gameOver) {
    drawText("게임 오버", WIDTH / 2, 140, 32, "#FFD166", "center");
    drawText("최종 점수: " + score + "  ·  최고: " + bestScore, WIDTH / 2, 184, 17, "#F8FAFC", "center");
    drawText("R 키 또는 다시 시작 버튼으로 새 판", WIDTH / 2, 216, 15, "#CBD5E1", "center");
  }
}`,
      altCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let highScore = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90, y: -20, speed: 2.1, size: 16 },
  { x: 200, y: -110, speed: 2.4, size: 15 },
  { x: 310, y: -60, speed: 2.0, size: 17 },
  { x: 410, y: -160, speed: 2.6, size: 15 }
];

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx *= -1;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy *= -1;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    highScore = Math.max(highScore, score);
    playSound("star");
  }
}

function update() {
  if (gameOver) {
    if (keys.restart) {
      score = 0; lives = 3; invincible = 0; gameOver = false;
      player.x = 240; player.y = 260;
      meteors.forEach((m, idx) => { m.y = -40 - idx * 60; });
    }
    return;
  }
  const speed = keys.space ? 8 : 4;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  player.x = Math.max(20, Math.min(WIDTH - 20, player.x));
  player.y = Math.max(20, Math.min(HEIGHT - 20, player.y));
  if (invincible > 0) invincible--;
  updateStar(star);
  updateStar(bonusStar);

  const mult = 1 + Math.min(score * 0.08, 1.5);
  for (const m of meteors) {
    m.y += m.speed * mult;
    if (m.y > HEIGHT + 20) { m.y = -20; m.x = random(25, WIDTH - 25); }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives--; invincible = 60; playSound("hit");
      if (lives <= 0) { gameOver = true; playSound("gameover"); }
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  meteors.forEach((m) => drawMeteor(m.x, m.y, m.size));
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수 " + score + " / 최고 " + highScore, 16, 16, 18, "#FFE8A3");
  for (let i = 0; i < lives; i++) drawHeart(WIDTH - 28 - i * 28, 26, 12);
  if (gameOver) {
    drawText("GAME OVER", WIDTH / 2, 150, 30, "#FFD166", "center");
    drawText("R 키로 다시 도전", WIDTH / 2, 192, 16, "#E2E8F0", "center");
  }
}`,
      wrongCode: `let player = { x: 240, y: 260, size: 22 };
let star = { x: 360, y: 120, vx: 2.2, vy: 1.7, size: 14, color: "#FFD166", points: 1 };
let bonusStar = { x: 120, y: 120, vx: -2.6, vy: 2.0, size: 11, color: "#72EFDD", points: 2 };
let score = 0;
let bestScore = 0;
let lives = 3;
let invincible = 0;
let gameOver = false;

let meteors = [
  { x: 90, y: -20, speed: 2.2, size: 16 },
  { x: 200, y: -110, speed: 2.5, size: 15 },
  { x: 310, y: -60, speed: 2.0, size: 17 },
  { x: 410, y: -160, speed: 2.7, size: 15 }
];

function resetGame() {
  score = 0;
  bestScore = 0; // 최고 점수까지 0으로 지워버리고 운석 속도도 그대로 둔 흔한 실수!
  lives = 3; invincible = 0; gameOver = false;
  player.x = 240; player.y = 260;
  for (let i = 0; i < meteors.length; i++) meteors[i].y = -40 - i * 60;
}

function updateStar(s) {
  s.x += s.vx; s.y += s.vy;
  if (s.x < 20 || s.x > WIDTH - 20) s.vx *= -1;
  if (s.y < 20 || s.y > HEIGHT - 20) s.vy *= -1;
  if (distance(player.x, player.y, s.x, s.y) < 32) {
    s.x = random(40, WIDTH - 40);
    s.y = random(40, HEIGHT - 40);
    score += s.points;
    if (score > bestScore) bestScore = score;
    playSound("star");
  }
}

function update() {
  if (gameOver) { if (keys.restart) resetGame(); return; }
  let speed = 4; if (keys.space) speed = 8;
  if (keys.right) player.x += speed;
  if (keys.left) player.x -= speed;
  if (keys.down) player.y += speed;
  if (keys.up) player.y -= speed;
  if (invincible > 0) invincible--;
  updateStar(star);
  updateStar(bonusStar);
  for (let i = 0; i < meteors.length; i++) {
    let m = meteors[i];
    m.y += m.speed;
    if (m.y > HEIGHT + 20) { m.y = -20; m.x = random(25, WIDTH - 25); }
    if (invincible === 0 && distance(player.x, player.y, m.x, m.y) < 28) {
      lives--; invincible = 60; playSound("hit");
      if (lives <= 0) { gameOver = true; playSound("gameover"); }
    }
  }
}

function draw() {
  clear();
  drawStar(star.x, star.y, star.size, star.color);
  drawStar(bonusStar.x, bonusStar.y, bonusStar.size, bonusStar.color);
  for (let i = 0; i < meteors.length; i++) drawMeteor(meteors[i].x, meteors[i].y, meteors[i].size);
  drawPlayer(player.x, player.y, player.size, invincible > 0);
  drawText("점수: " + score, 16, 16, 20, "#FFE8A3");
  drawText("최고: " + bestScore, 16, 42, 14, "#CBD5E1");
  for (let i = 0; i < lives; i++) drawHeart(WIDTH - 28 - i * 28, 26, 12);
  if (gameOver) drawText("게임 오버", WIDTH / 2, 150, 30, "#FFD166", "center");
}`,
      hints: [
        {
          label: '1단계 · 생각해 볼 질문',
          text: '점수가 높아질수록 운석이 더 빨리 떨어지려면 m.y에 m.speed 외에 무엇을 더해 주면 될까요? 그리고 resetGame()에서 bestScore는 건드리면 될까요, 안 될까요?'
        },
        {
          label: '2단계 · 방향 잡기',
          text: '① updateStar 안에서 score가 오른 뒤 if (score > bestScore) bestScore = score; 를 넣으세요. ② 운석 이동 시 let extraSpeed = Math.min(score * 0.16, 4); 를 만들어 m.y = m.y + m.speed + extraSpeed; 로 더하세요. ③ draw()에 drawText("최고: " + bestScore, 16, 42, 14, "#CBD5E1"); 를 추가하세요.'
        },
        {
          label: '3단계 · 일부 코드',
          text: '세 군데에 아래 코드를 넣어 보세요.',
          code: '// 1) updateStar 안:\nif (score > bestScore) bestScore = score;\n\n// 2) update() 운석 이동:\nlet extraSpeed = Math.min(score * 0.16, 4);\n// 반복문 안에서 m.y = m.y + m.speed + extraSpeed;\n\n// 3) draw() 안:\ndrawText("최고: " + bestScore, 16, 42, 14, "#CBD5E1");'
        },
        {
          label: '4단계 · 해설과 예시',
          text: 'Math.min(score * 0.16, 4)는 점수가 올라갈수록 운석 속도를 부드럽게 높이다가 +4에서 멈춰 주어 공정한 난이도를 유지해요. bestScore는 resetGame()에서 초기화하지 않기 때문에 새 판을 시작해도 남습니다.',
          code: 'let extraSpeed = Math.min(score * 0.16, 4);\nfor (let i = 0; i < meteors.length; i++) {\n  let m = meteors[i];\n  m.y = m.y + m.speed + extraSpeed;\n  ...\n}'
        }
      ],
      nextHook: '축하해요! 13개의 레슨을 모두 지나 직접 만든 완성 게임이 손안에 있어요. 이제 HTML 파일 하나로 내려받고, 이 사이트 밖에서 나만의 두 번째 게임을 시작해 보세요!',
      phases: [
        { name: 'lowSpeed', frames: 70, steer: 'awayFromMeteors' },
        { name: 'collectStars', frames: 520, steer: 'toNearestStar', stopOnCatches: 5 },
        { name: 'highSpeed', frames: 70, steer: 'awayFromMeteors' },
        { name: 'loseAll', frames: 780, steer: 'toMeteor', stopOnHeartsBelow: 0 },
        { name: 'restartPress', frames: 8, tapRestartOnFrame: 1 }
      ],
      grade: function (sim) {
        const [low, collect, high, lose, restarted] = sim.phases;
        if (low.avgMeteorSpeed <= 0.5) {
          return { pass: false, message: '운석이 정상적으로 아래로 떨어지지 않고 있어요.' };
        }
        if (collect.caughtCount < 3) {
          return { pass: false, message: '별을 3번 이상 모을 수 있어야 난이도 변화를 확인할 수 있어요.' };
        }
        if (high.avgMeteorSpeed <= low.avgMeteorSpeed * 1.12) {
          return {
            pass: false,
            message: '점수가 올랐는데 운석 속도가 거의 그대로예요(0점: ' + low.avgMeteorSpeed.toFixed(2) + ', 득점 후: ' + high.avgMeteorSpeed.toFixed(2) + '). score에 따라 운석 속도를 더해 보세요.'
          };
        }
        if (lose.heartLast > 0 || restarted.heartLast < 3) {
          return { pass: false, message: '게임 오버 후 다시 시작(keys.restart)이 정상적으로 동작해야 해요.' };
        }
        const afterNums = extractNumbers(restarted.last ? restarted.last.texts : []);
        const maxAfter = afterNums.length > 0 ? Math.max.apply(null, afterNums) : 0;
        const hasZero = afterNums.indexOf(0) !== -1;
        if (!hasZero) {
          return { pass: false, message: '다시 시작했을 때 현재 점수가 0으로 초기화되어야 해요.' };
        }
        if (maxAfter < 3) {
          return { pass: false, message: '다시 시작했더니 최고 점수(bestScore)까지 사라졌어요. resetGame()에서 bestScore는 지우지 말고 화면에 계속 띄워 주세요.' };
        }
        return { pass: true, message: '완성했어요! 난이도 곡선과 최고 기록까지 갖춘 진짜 게임이 태어났습니다. 이제 HTML 파일로 내려받아 간직해 보세요!' };
      }
    }
  ];

  School.lessonsPart2 = LESSONS_8_TO_13;
  School.lessons = (School.lessonsPart1 || []).concat(LESSONS_8_TO_13);
})(typeof self !== 'undefined' ? self : window);
