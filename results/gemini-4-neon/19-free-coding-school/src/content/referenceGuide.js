// out/src/content/referenceGuide.js
// Command reference cheat sheet + "Leave this site and build on your own" guide.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function getReferenceHtml() {
    return `
      <div class="guide-content">
        <section class="guide-section">
          <h3>그림 그리기와 화면 크기</h3>
          <dl class="ref-list">
            <dt><code>WIDTH</code>, <code>HEIGHT</code></dt>
            <dd>게임 화면의 가로(<code>480</code>)와 세로(<code>360</code>) 크기예요. 왼쪽 위 모서리가 <code>(0, 0)</code>이고 오른쪽 아래가 <code>(480, 360)</code>입니다.</dd>

            <dt><code>clear(색상)</code></dt>
            <dd>화면을 밤하늘로 깨끗이 지워요. 괄호를 비워 두면 기본 별밤 배경이, <code>clear("#1a1033")</code>처럼 색을 넣으면 원하는 단색 배경이 칠해져요.</dd>

            <dt><code>drawPlayer(x, y, 크기, 깜빡임)</code></dt>
            <dd>비행선을 그려요. 네 번째 값에 <code>invincible &gt; 0</code>처럼 참(<code>true</code>)을 넣으면 무적 상태처럼 깜빡입니다.</dd>

            <dt><code>drawStar(x, y, 크기, 색)</code></dt>
            <dd>반짝이는 별을 그려요. 색을 비우면 황금빛(<code>"#FFD166"</code>), <code>"#72EFDD"</code>처럼 넣으면 민트색 보너스 별이 됩니다.</dd>

            <dt><code>drawMeteor(x, y, 크기)</code></dt>
            <dd>꼬리 불꽃이 달린 운석을 그려요.</dd>

            <dt><code>drawHeart(x, y, 크기)</code></dt>
            <dd>남은 목숨을 보여 주는 하트를 그려요.</dd>

            <dt><code>drawText(글자, x, y, 크기, 색, 정렬)</code></dt>
            <dd>점수나 게임 오버 문구를 적어요. 여섯 번째 값에 <code>"center"</code>를 넣으면 가운데 정렬돼요.</dd>

            <dt><code>drawCircle(x, y, 반지름, 색)</code> / <code>drawRect(x, y, 가로, 세로, 색)</code></dt>
            <dd>원이나 네모를 자유롭게 그려 나만의 아이템·보호막·배경을 추가할 수 있어요.</dd>
          </dl>
        </section>

        <section class="guide-section">
          <h3>조작 · 수학 · 소리</h3>
          <dl class="ref-list">
            <dt><code>keys.left / right / up / down / space / restart</code></dt>
            <dd>키보드 방향키(또는 WASD), 스페이스바, R 키 — 그리고 화면 아래 터치 버튼이 눌려 있으면 <code>true</code>, 아니면 <code>false</code>예요.</dd>

            <dt><code>distance(x1, y1, x2, y2)</code></dt>
            <dd>두 점 사이의 직선 거리를 숫자로 돌려줘요. 두 물체가 부딪혔는지 확인할 때 씁니다.</dd>

            <dt><code>random(최소, 최대)</code></dt>
            <dd>최소와 최대 사이의 무작위 숫자를 뽑아 줘요.</dd>

            <dt><code>playSound(이름)</code></dt>
            <dd>코드로 합성한 효과음을 울려요. <code>"star"</code>, <code>"bonus"</code>, <code>"hit"</code>, <code>"dash"</code>, <code>"gameover"</code> 중 골라 보세요.</dd>

            <dt><code>log(값)</code></dt>
            <dd>변수가 지금 어떤 숫자를 가지고 있는지 실행창 아래 기록판에 출력해 눈으로 확인해요.</dd>
          </dl>
        </section>

        <section class="guide-section independence-box">
          <h3>이제 이 사이트를 떠나 혼자 만들어 보기</h3>
          <p>이 학교의 목표는 당신을 여기에 붙잡아 두는 게 아니에요. 내 게임을 HTML 파일로 내려받았다면, 메모장(Windows)이나 텍스트 편집기(Mac), VS Code로 그 파일을 직접 열어 아래 아이디어를 하나씩 시도해 보세요.</p>
          <ol>
            <li><strong>보호막 아이템 추가하기</strong>: 점수가 10의 배수일 때 파란 원(<code>drawCircle</code>)이 떨어지게 하고, 먹으면 <code>invincible = 180</code>(3초 무적)을 줘 보세요.</li>
            <li><strong>2인용 협동 모드</strong>: <code>player2</code> 객체를 하나 더 만들고, 키 리스너에서 <code>WASD</code>와 방향키를 서로 다른 두 비행선에 연결해 친구와 한 키보드로 해 보세요.</li>
            <li><strong>아예 빈 파일에서 첫 캔버스 띄우기</strong>: 아래 20줄을 <code>hello.html</code>로 저장해 더블클릭하면 우리 미니 엔진 없이도 브라우저 기본 기능만으로 그림을 그릴 수 있어요!</li>
          </ol>
          <pre class="code-sample"><code>&lt;!DOCTYPE html&gt;
&lt;meta charset="UTF-8"&gt;
&lt;canvas id="c" width="480" height="360" style="background:#111827"&gt;&lt;/canvas&gt;
&lt;script&gt;
  const ctx = document.getElementById("c").getContext("2d");
  let x = 40;
  function loop() {
    ctx.clearRect(0, 0, 480, 360);
    x = (x + 3) % 480;
    ctx.fillStyle = "#FFD166";
    ctx.beginPath();
    ctx.arc(x, 180, 18, 0, Math.PI * 2);
    ctx.fill();
    requestAnimationFrame(loop);
  }
  loop();
&lt;/script&gt;</code></pre>
        </section>
      </div>
    `;
  }

  School.referenceGuide = {
    getReferenceHtml
  };
})(typeof self !== 'undefined' ? self : window);
