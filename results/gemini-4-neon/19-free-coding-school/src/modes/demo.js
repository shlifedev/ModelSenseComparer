// out/src/modes/demo.js
// ?demo=1 mode: walks visibly through Lesson 1 (wrong answer -> error/grading
// feedback -> progressive hints -> fix & pass) and then jumps to Lesson 13
// to showcase the completed playable game + HTML export.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function startDemo(appApi) {
    let cancelled = false;
    let paused = false;
    let stepResolver = null;

    root.__demo = {
      active: true,
      step: 0,
      stepName: 'init',
      done: false
    };

    const banner = document.getElementById('demoBanner');
    const bannerText = document.getElementById('demoBannerText');
    const btnPause = document.getElementById('demoBtnPause');
    const btnNext = document.getElementById('demoBtnNext');
    const btnStop = document.getElementById('demoBtnStop');

    if (banner) {
      banner.hidden = false;
      document.body.classList.add('is-demo');
    }

    async function waitStep(ms) {
      const start = Date.now();
      while (!cancelled) {
        if (!paused && Date.now() - start >= ms) return;
        await new Promise((resolve) => {
          stepResolver = resolve;
          setTimeout(resolve, 120);
        });
        if (stepResolver === null && !paused) return; // jumped by "Next" button
      }
    }

    function setStep(num, name, caption) {
      root.__demo.step = num;
      root.__demo.stepName = name;
      if (bannerText) {
        bannerText.textContent = '[심사용 데모 ' + num + '/6] ' + caption;
      }
    }

    if (btnPause) {
      btnPause.onclick = function () {
        paused = !paused;
        btnPause.textContent = paused ? '계속 보기' : '잠시 멈춤';
      };
    }
    if (btnNext) {
      btnNext.onclick = function () {
        paused = false;
        if (btnPause) btnPause.textContent = '잠시 멈춤';
        const r = stepResolver;
        stepResolver = null;
        if (r) r();
      };
    }
    if (btnStop) {
      btnStop.onclick = function () {
        cancelled = true;
        appApi.setAutoPilot(false);
        if (banner) banner.hidden = true;
        document.body.classList.remove('is-demo');
        root.__demo.active = false;
      };
    }

    (async function runSequence() {
      const lessons = School.lessons || [];
      const firstLesson = lessons[0];
      const finalLesson = lessons[lessons.length - 1];
      if (!firstLesson || !finalLesson) return;

      // 1. Open Lesson 1 with starter code
      setStep(1, 'lesson1-start', '레슨 1을 열고 시작 코드를 실행해 봅니다.');
      appApi.loadLesson(firstLesson.id, { forceStarter: true, silent: true });
      appApi.runCode();
      window.scrollTo({ top: 0, behavior: 'instant' });
      await waitStep(1800);
      if (cancelled) return;

      // 2. Write a common mistake and grade -> show behavioral failure feedback
      setStep(2, 'lesson1-wrong', '흔한 실수(고정값 playerX = 200)를 적고 채점해 봅니다.');
      appApi.setEditorCode(firstLesson.wrongCode);
      appApi.runCode();
      await appApi.gradeCurrentCode({ silentAudio: true });
      await waitStep(2400);
      if (cancelled) return;

      // 3. Open progressive hints (Step 1 -> Step 2 -> Step 3)
      setStep(3, 'lesson1-hints', '막혔을 때 1단계(질문) → 2단계(방향) → 3단계(일부 코드) 힌트를 열어 봅니다.');
      appApi.revealHintLevel(1);
      await waitStep(1200);
      if (cancelled) return;
      appApi.revealHintLevel(2);
      await waitStep(1200);
      if (cancelled) return;
      appApi.revealHintLevel(3);
      await waitStep(1600);
      if (cancelled) return;

      // 4. Fix Lesson 1 with working code -> Run & Pass!
      setStep(4, 'lesson1-pass', '힌트를 보고 코드를 고쳐 실행하고 채점을 통과합니다!');
      appApi.setEditorCode(firstLesson.referenceCode);
      appApi.runCode();
      await appApi.gradeCurrentCode({ silentAudio: true });
      await waitStep(2400);
      if (cancelled) return;

      // 5. Jump to Lesson 13 (Final completed game) and run live with demo pilot
      setStep(5, 'lesson13-complete', '이어서 마지막 레슨(레슨 13)에서 완성되는 게임을 직접 실행해 보여줍니다.');
      appApi.loadLesson(finalLesson.id, { forceStarter: true, silent: true });
      appApi.setEditorCode(finalLesson.referenceCode);
      appApi.runCode();
      await appApi.gradeCurrentCode({ silentAudio: true });
      appApi.setAutoPilot(true);
      window.scrollTo({ top: 0, behavior: 'instant' });
      await waitStep(1200);
      if (cancelled) return;

      // 6. Done — keep final game playing live & highlight HTML export
      setStep(6, 'lesson13-live', '완성된 게임이 실시간으로 돌아가고 있어요. 키보드로 직접 조종하거나 HTML 파일로 내려받을 수 있습니다!');
      root.__demo.done = true;
    })();
  }

  School.demoMode = {
    startDemo
  };
})(typeof self !== 'undefined' ? self : window);
