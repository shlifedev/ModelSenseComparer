// out/src/content/teacherPlan.js
// Printable single-page A4 45-minute classroom lesson plan for teachers.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function getTeacherPlanHtml() {
    return `
      <article class="teacher-sheet" aria-label="선생님용 45분 수업안">
        <header class="sheet-header">
          <div>
            <p class="sheet-kicker">돈 안 버는 코딩 학교 · 교사용 1장 인쇄 자료</p>
            <h2>45분 첫 코딩 수업안 — 내 코드로 밤하늘 비행선 띄우기</h2>
          </div>
          <div class="sheet-meta">
            <div><strong>대상</strong> 코딩 처음인 중학생~성인</div>
            <div><strong>준비물</strong> <code>index.html</code> 파일 1개 (인터넷·로그인·설치 불필요)</div>
          </div>
        </header>

        <section class="sheet-grid-top">
          <div class="sheet-box">
            <h3>수업 목표</h3>
            <ul>
              <li>3분 안에 자기 코드로 화면의 비행선을 움직여 보는 첫 성공 경험을 만든다.</li>
              <li>조건문(<code>if</code>), 변수(<code>let</code>), 충돌(<code>distance</code>)이 <em>왜 필요한지</em> 직접 겪고 이름을 익힌다.</li>
              <li>수업이 끝난 뒤에도 집 PC나 휴대폰에서 이어서 게임을 완성할 수 있게 저장·이동법을 익힌다.</li>
            </ul>
          </div>
          <div class="sheet-box">
            <h3>수업 전 2분 체크 (느린 컴퓨터실·휴대폰 대응)</h3>
            <ul>
              <li>USB나 학교 공유 폴더로 <code>index.html</code>을 나눠 주고 더블클릭하면 바로 열린다(와이파이 꺼져도 가능).</li>
              <li>노트북이 부족하면 2인 1조(운전수/안내자 10분 교대) 또는 학생 본인 스마트폰에서 바로 연다.</li>
              <li>무한 루프를 짜도 페이지가 멈추지 않고 안전하게 중단되므로 "마음껏 틀려 보라"고 안내한다.</li>
            </ul>
          </div>
        </section>

        <section class="sheet-section">
          <h3>45분 수업 흐름표</h3>
          <table class="sheet-table">
            <thead>
              <tr>
                <th style="width:13%">시간</th>
                <th style="width:18%">단계</th>
                <th style="width:45%">교사 안내 및 학생 활동</th>
                <th style="width:24%">관찰 포인트 · 팁</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>0~5분</td>
                <td><strong>도입 · 완성작 구경</strong></td>
                <td>교사 화면에서 레슨 13 완성 게임을 1분 직접 시연. "오늘부터 13단계로 이 게임을 처음부터 직접 고쳐 나간다"고 안내.</td>
                <td>문법 용어 설명 없이 기대감만 띄우기. 회원가입/로그인 없음 강조.</td>
              </tr>
              <tr>
                <td>5~12분</td>
                <td><strong>레슨 1</strong><br>첫 움직임</td>
                <td>전원 <code>update()</code>에 한 줄 넣어 비행선을 날려 보기. 숫자 2를 10이나 -2로 바꿔 보며 자유 실험.</td>
                <td><code>playerX = 200</code>으로 고정한 학생에게 "왜 멈췄을까?" 질문 유도.</td>
              </tr>
              <tr>
                <td>12~24분</td>
                <td><strong>레슨 2~3</strong><br>조종과 부스터</td>
                <td>방향키 <code>if</code> 4개를 먼저 써 본 뒤, 속도를 바꿀 때 불편함을 겪고 <code>let speed</code> + 스페이스 부스터로 개선.</td>
                <td>위로 갈 때 <code>playerY</code>가 <em>작아지는</em> 이유를 칠판에 좌표축으로 10초 설명.</td>
              </tr>
              <tr>
                <td>24~34분</td>
                <td><strong>레슨 4~5</strong><br>벽 막기·별 잡기</td>
                <td>화면 밖 탈출을 막고 별을 띄워 <code>distance(...) &lt; 32</code>로 잡기 구현. 빠른 학생은 레슨 6~7(난수·점수)로 자율 진행.</td>
                <td>막히는 학생은 정답을 바로 불러주지 말고 힌트 1단계(질문)부터 열어 보게 안내.</td>
              </tr>
              <tr>
                <td>34~41분</td>
                <td><strong>짝과 바꿔 해보기</strong></td>
                <td>각자 비행선 크기·속도·별 색을 개성 있게 바꾼 뒤 옆자리 친구와 서로의 게임을 1분씩 플레이하고 소감 나누기.</td>
                <td>정답 코드는 하나가 아님("동작이 맞으면 다 통과")을 확인시켜 자신감 부여.</td>
              </tr>
              <tr>
                <td>41~45분</td>
                <td><strong>마무리 · 이어가기</strong></td>
                <td>상단 <strong>진도 옮기기 → 파일로 저장</strong>으로 오늘 코드를 USB/메일에 백업. 레슨 13까지 마치면 HTML 게임 파일로 소장 가능함을 안내.</td>
                <td>"오늘 외울 문법은 0개. 다음에 필요할 때 다시 꺼내 쓰면 된다"로 마무리.</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="sheet-grid-bottom">
          <div class="sheet-box">
            <h3>학생이 자주 막히는 4가지와 교사 한마디</h3>
            <ol>
              <li><strong>대소문자 오타</strong> (<code>playerx</code> vs <code>playerX</code>): 오류창에 뜨는 줄 번호와 "혹시 이 이름?" 안내를 함께 읽어 보게 한다.</li>
              <li><strong>괄호 짝 누락</strong>: 여는 <code>{</code> 개수와 닫는 <code>}</code> 개수를 손가락으로 세어 보게 한다.</li>
              <li><strong><code>=</code>의 뜻 혼동</strong>: "수학의 같다 말고, 오른쪽 결과를 왼쪽 이름에 새로 담기"라고 짚어 준다.</li>
              <li><strong>힌트를 보길 부끄러워함</strong>: "개발자도 매일 문서를 찾아보며 짠다. 힌트 1→2단계는 실력 키우는 정상 과정"이라고 안심시킨다.</li>
            </ol>
          </div>
          <div class="sheet-box">
            <h3>칠판/책상용 핵심 명령어 요약</h3>
            <div class="cheat-list">
              <div><code>WIDTH</code> / <code>HEIGHT</code> — 화면 크기 (480 × 360)</div>
              <div><code>keys.left / right / up / down / space / restart</code></div>
              <div><code>clear()</code> — 밤하늘 지우고 새로 그리기</div>
              <div><code>drawPlayer(x, y, 크기)</code> — 비행선 그리기</div>
              <div><code>drawStar(x, y, 크기, 색)</code> — 별 그리기</div>
              <div><code>drawMeteor(x, y, 크기)</code> — 운석 그리기</div>
              <div><code>drawHeart(x, y, 크기)</code> — 하트 그리기</div>
              <div><code>drawText(글자, x, y, 크기, 색)</code> — 점수/안내 출력</div>
              <div><code>distance(x1, y1, x2, y2)</code> — 두 점 사이 거리</div>
              <div><code>random(최소, 최대)</code> · <code>playSound("star"|"hit")</code></div>
            </div>
          </div>
        </section>
      </article>
    `;
  }

  School.teacherPlan = {
    getTeacherPlanHtml
  };
})(typeof self !== 'undefined' ? self : window);
