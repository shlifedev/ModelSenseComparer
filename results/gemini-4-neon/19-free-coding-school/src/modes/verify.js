// out/src/modes/verify.js
// ?verify=1 automated verification suite:
// Tests every lesson's reference solution (must pass), alternative solution
// (must pass), common wrong answer (must fail), infinite loop termination
// (< 2000ms), and standalone HTML export (0 external URLs).
// Renders a table on screen and populates window.__verify.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async function runVerifyMode() {
    root.__verify = { done: false, checks: [] };

    // Hide main learning layout and show full verification report panel
    const appShell = document.getElementById('appShell');
    const verifyView = document.getElementById('verifyView');
    if (appShell) appShell.hidden = true;
    if (verifyView) verifyView.hidden = false;

    const statusEl = document.getElementById('verifyStatus');
    const summaryEl = document.getElementById('verifySummary');
    const tbody = document.getElementById('verifyTableBody');

    const checks = [];
    const lessons = School.lessons || [];

    function appendRow(chk) {
      checks.push(chk);
      if (!tbody) return;
      const tr = document.createElement('tr');
      tr.className = chk.pass ? 'verify-row-pass' : 'verify-row-fail';
      tr.innerHTML =
        '<td>' + escapeHtml(chk.name) + '</td>' +
        '<td><span class="verify-badge ' + (chk.pass ? 'badge-pass' : 'badge-fail') + '">' +
          (chk.pass ? '통과' : '실패') + '</span></td>' +
        '<td>' + escapeHtml(chk.measured) + '</td>' +
        '<td>' + escapeHtml(chk.expected) + '</td>';
      tbody.appendChild(tr);
    }

    if (statusEl) {
      statusEl.textContent = '총 ' + lessons.length + '개 레슨의 모범 답안·다른 정답·흔한 오답과 무한 루프 차단을 검사하고 있어요...';
    }

    // 1. Check all lessons (reference PASS, alternative PASS, common wrong FAIL)
    for (let i = 0; i < lessons.length; i++) {
      const lesson = lessons[i];
      const prefix = '레슨 ' + lesson.id + ' (' + lesson.title + ')';

      // Reference solution
      const refRes = await School.grader.gradeLesson(lesson, lesson.referenceCode);
      appendRow({
        name: prefix + ' · 모범 답안',
        pass: refRes.pass === true,
        measured: (refRes.pass ? '통과' : '탈락: ' + refRes.message) + ' (' + refRes.elapsedMs + 'ms)',
        expected: '통과 (pass === true)'
      });

      // Alternative valid solution
      const altRes = await School.grader.gradeLesson(lesson, lesson.altCode);
      appendRow({
        name: prefix + ' · 다른 방식 정답',
        pass: altRes.pass === true,
        measured: (altRes.pass ? '통과' : '탈락: ' + altRes.message) + ' (' + altRes.elapsedMs + 'ms)',
        expected: '통과 (pass === true)'
      });

      // Common wrong answer (must FAIL)
      const wrongRes = await School.grader.gradeLesson(lesson, lesson.wrongCode);
      appendRow({
        name: prefix + ' · 흔한 오답 탈락',
        pass: wrongRes.pass === false,
        measured: (wrongRes.pass ? '오통과!' : '탈락 확인: ' + wrongRes.message) + ' (' + wrongRes.elapsedMs + 'ms)',
        expected: '탈락 (pass === false)'
      });
    }

    // 2. Infinite loop & runaway recursion tests (must stop safely within 2000ms)
    const loopCases = [
      {
        name: '무한 루프 차단 · while (true) {}',
        code: 'while (true) {}\nfunction draw() { clear(); }'
      },
      {
        name: '무한 루프 차단 · for (;;) {}',
        code: 'for (;;) {}\nfunction draw() { clear(); }'
      },
      {
        name: '무한 루프 차단 · update() 내부 무한 반복',
        code: 'function update() { let i = 0; while (i >= 0) { i++; } }\nfunction draw() { clear(); }'
      },
      {
        name: '무한 재귀 차단 · 자기 호출 함수',
        code: 'function boom() { boom(); }\nboom();\nfunction draw() { clear(); }'
      }
    ];

    for (let i = 0; i < loopCases.length; i++) {
      const tc = loopCases[i];
      const res = await School.sandbox.runSimulation(
        tc.code,
        [{ name: 'run', frames: 5, keys: {} }],
        { timeoutMs: 1600 }
      );
      const stoppedSafely = res.ok === false && res.elapsedMs < 2000;
      appendRow({
        name: tc.name,
        pass: stoppedSafely,
        measured: (res.ok ? '멈추지 않음' : (res.error && res.error.name ? res.error.name : '정지')) + ' · ' + res.elapsedMs + 'ms',
        expected: '2000ms 이내 안전 중단'
      });
    }

    // 3. Verify lesson count >= 12
    appendRow({
      name: '커리큘럼 레슨 수 확인',
      pass: lessons.length >= 12,
      measured: lessons.length + '개 레슨',
      expected: '12개 이상'
    });

    // 4. Verify standalone HTML export produces self-contained file with 0 external links
    const finalLesson = lessons[lessons.length - 1];
    const exportedHtml = School.exporter.buildStandaloneHtml(finalLesson.referenceCode, {
      title: '검증용 별빛 모으기'
    });
    const hasExternalUrl = /https?:\/\//i.test(exportedHtml);
    const hasUserCode = exportedHtml.indexOf('extraSpeed') !== -1 && exportedHtml.indexOf('<!DOCTYPE html>') === 0;
    appendRow({
      name: '완성작 단일 HTML 내보내기 (오프라인 자립)',
      pass: hasUserCode && !hasExternalUrl,
      measured: 'HTML ' + exportedHtml.length + '자 · 외부 URL ' + (hasExternalUrl ? '발견됨' : '0건'),
      expected: '단일 HTML + 외부 URL 0건'
    });

    // Finalize window.__verify
    root.__verify = {
      done: true,
      checks: checks
    };

    const passedCount = checks.filter((c) => c.pass).length;
    const allPass = passedCount === checks.length;
    if (statusEl) {
      statusEl.textContent = allPass
        ? '모든 검사(' + passedCount + '/' + checks.length + ')를 통과했어요!'
        : '검사 완료: ' + passedCount + '/' + checks.length + ' 통과 (' + (checks.length - passedCount) + '건 확인 필요)';
    }
    if (summaryEl) {
      summaryEl.className = 'verify-summary ' + (allPass ? 'summary-pass' : 'summary-fail');
      summaryEl.textContent = passedCount + ' / ' + checks.length + ' 통과';
    }
  }

  School.verifyMode = {
    runVerifyMode
  };
})(typeof self !== 'undefined' ? self : window);
