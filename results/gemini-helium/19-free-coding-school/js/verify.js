/* 심사용 자동 검증 모드 (?verify=1)
 * 1) 모든 레슨의 모범 답안이 통과하는지
 * 2) 모든 레슨마다 다른 방식의 정답 하나가 통과하는지
 * 3) 모든 레슨마다 흔한 오답 하나가 떨어지는지
 * 4) 무한 루프 코드가 2초 안에 강제 종료되는지
 * 5) 격리(document / window / localStorage / fetch 차단)가 유지되는지
 * 6) HTML 내보내기 파일에 외부 네트워크 URL이 없는지
 * 결과를 화면에 표로 보여주고 window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }에 저장합니다.
 */
(function (global) {
  'use strict';

  function addRow(tbody, item) {
    var tr = document.createElement('tr');
    var tdName = document.createElement('td');
    tdName.textContent = item.name;
    var tdPass = document.createElement('td');
    var pill = document.createElement('span');
    pill.className = 'verify-pill ' + (item.pass ? 'pass' : 'fail');
    pill.textContent = item.pass ? '통과' : '실패';
    tdPass.appendChild(pill);
    var tdMeas = document.createElement('td');
    tdMeas.textContent = String(item.measured);
    var tdExp = document.createElement('td');
    tdExp.textContent = String(item.expected);
    tr.appendChild(tdName);
    tr.appendChild(tdPass);
    tr.appendChild(tdMeas);
    tr.appendChild(tdExp);
    tbody.appendChild(tr);
  }

  async function run() {
    var summaryEl = document.getElementById('verify-summary');
    var tbody = document.getElementById('verify-tbody');
    tbody.innerHTML = '';

    var checks = [];
    global.__verify = { done: false, checks: checks };

    function record(name, pass, measured, expected) {
      var item = { name: name, pass: Boolean(pass), measured: measured, expected: expected };
      checks.push(item);
      addRow(tbody, item);
      summaryEl.textContent = '검증 진행 중… (' + checks.length + '개 완료)';
    }

    var lessons = global.FCSLessons || [];
    for (var i = 0; i < lessons.length; i++) {
      var L = lessons[i];

      var rSol = await global.FCSSandbox.gradeCode(L.solution, L.test, 1500);
      record(
        L.id + '강 모범 답안 통과 (' + L.shortTitle + ')',
        rSol.ok && rSol.passed,
        rSol.passed ? '통과 (' + rSol.elapsedMs + 'ms)' : '실패: ' + (rSol.summary || (rSol.error && rSol.error.message) || ''),
        '통과'
      );

      var rAlt = await global.FCSSandbox.gradeCode(L.altSolution, L.test, 1500);
      record(
        L.id + '강 다른 방식 정답 통과',
        rAlt.ok && rAlt.passed,
        rAlt.passed ? '통과 (' + rAlt.elapsedMs + 'ms)' : '실패: ' + (rAlt.summary || (rAlt.error && rAlt.error.message) || ''),
        '통과'
      );

      var rWrong = await global.FCSSandbox.gradeCode(L.wrongSolution, L.test, 1500);
      var wrongRejected = !rWrong.passed;
      record(
        L.id + '강 흔한 오답 불통과',
        wrongRejected,
        wrongRejected ? '불통과 정상 (' + rWrong.elapsedMs + 'ms)' : '잘못 통과됨!',
        '불통과'
      );
    }

    // 무한 루프 강제 종료 검사 (while(true){}) — 2초(2000ms) 이내
    var loopTopCode = 'while (true) {}';
    var loopStart = performance.now();
    var rLoopTop = await global.FCSSandbox.gradeCode(loopTopCode, lessons[0].test, 1000);
    var loopTopMs = Math.round(performance.now() - loopStart);
    record(
      '무한 루프(최상위 while true) 강제 종료',
      !rLoopTop.passed && rLoopTop.error && rLoopTop.error.type === 'timeout' && loopTopMs < 2000,
      loopTopMs + 'ms 만에 중단 (' + (rLoopTop.error ? rLoopTop.error.type : 'no-err') + ')',
      '2000ms 이내 중단'
    );

    var loopUpdateCode = 'function update() { while (true) {} } function draw() { clear("#162624"); circle(100,100,16,"#ffd166"); }';
    var loopUpStart = performance.now();
    var rLoopUp = await global.FCSSandbox.gradeCode(loopUpdateCode, lessons[0].test, 1000);
    var loopUpMs = Math.round(performance.now() - loopUpStart);
    record(
      '무한 루프(update 내부 while true) 강제 종료',
      !rLoopUp.passed && rLoopUp.error && rLoopUp.error.type === 'timeout' && loopUpMs < 2000,
      loopUpMs + 'ms 만에 중단 (' + (rLoopUp.error ? rLoopUp.error.type : 'no-err') + ')',
      '2000ms 이내 중단'
    );

    // 샌드박스 격리 검사
    var rIso = await global.FCSSandbox.testIsolation(1000);
    record(
      '학습자 코드 격리(DOM/저장소/네트워크 차단)',
      rIso.ok && rIso.passed,
      rIso.summary || '차단 실패',
      '모두 undefined'
    );

    // HTML 단일 파일 내보내기 독립성 검사
    var exported = global.FCSExporter.buildStandaloneHtml({
      title: '별똥별 줍기',
      code: lessons[lessons.length - 1].solution
    });
    var hasExternalUrl = /https?:\/\//i.test(exported);
    var hasCanvas = /<canvas/i.test(exported) && /requestAnimationFrame/.test(exported);
    record(
      '단일 HTML 내보내기 (외부 네트워크 참조 0건)',
      !hasExternalUrl && hasCanvas,
      hasExternalUrl ? '외부 URL 발견됨' : '외부 URL 0건 (' + exported.length + ' bytes)',
      '외부 URL 0건, 단독 실행 가능'
    );

    var passCount = checks.filter(function (c) { return c.pass; }).length;
    var failCount = checks.length - passCount;
    summaryEl.textContent = failCount === 0
      ? '전체 ' + checks.length + '개 항목 모두 통과했어요!'
      : '전체 ' + checks.length + '개 중 ' + passCount + '개 통과, ' + failCount + '개 실패';
    summaryEl.classList.toggle('has-fail', failCount > 0);

    global.__verify = {
      done: true,
      checks: checks
    };
  }

  global.FCSVerify = {
    run: run
  };
})(window);
