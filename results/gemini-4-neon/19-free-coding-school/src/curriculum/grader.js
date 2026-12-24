// out/src/curriculum/grader.js
// Behavioral grading runner: executes learner code inside an isolated Worker
// across scripted input phases and evaluates observable game behavior only.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  async function gradeLesson(lesson, rawCode, options) {
    const opts = options || {};
    const code = String(rawCode || '');
    if (!code.trim()) {
      return {
        pass: false,
        elapsedMs: 0,
        message: '코드가 비어 있어요. 왼쪽 교재를 참고해서 코드를 적어 본 뒤 채점해 보세요.'
      };
    }

    const sim = await School.sandbox.runSimulation(code, lesson.phases, {
      seed: typeof opts.seed === 'number' ? opts.seed : 2026,
      timeoutMs: opts.timeoutMs || 1800,
      maxTicksPerStep: opts.maxTicksPerStep || 120000,
      maxMsPerStep: opts.maxMsPerStep || 380
    });

    if (!sim.ok) {
      const tr = sim.translated || {
        title: '실행 중 오류가 났어요',
        message: '코드를 다시 확인해 보세요.',
        tip: '',
        line: null,
        raw: ''
      };
      return {
        pass: false,
        elapsedMs: sim.elapsedMs,
        error: tr,
        timedOut: !!sim.timedOut,
        message: tr.title + ' — ' + tr.message
      };
    }

    if (!sim.hasDraw) {
      return {
        pass: false,
        elapsedMs: sim.elapsedMs,
        message: 'draw() 함수가 사라졌어요. 화면에 그림을 그리는 function draw() { ... }가 있어야 채점할 수 있어요.'
      };
    }

    try {
      const verdict = lesson.grade(sim);
      return {
        pass: !!(verdict && verdict.pass),
        elapsedMs: sim.elapsedMs,
        message: (verdict && verdict.message) || (verdict && verdict.pass ? '통과했어요!' : '아직 목표 동작이 완성되지 않았어요.'),
        sim: sim
      };
    } catch (e) {
      return {
        pass: false,
        elapsedMs: sim.elapsedMs,
        message: '동작을 확인하는 중 예상치 못한 상태가 나왔어요: ' + String(e && e.message || e)
      };
    }
  }

  School.grader = {
    gradeLesson
  };
})(typeof self !== 'undefined' ? self : window);
