/* 심사용 시연 모드 (?demo=1)
 * 1) 1강을 열고 일부러 틀린 코드를 검사해 실패 안내를 보여 줍니다.
 * 2) 단계별 도움말(힌트)을 엽니다.
 * 3) 올바른 코드로 고쳐 실행하고 통과합니다.
 * 4) 14강 완성 게임으로 건너뛰어 타이틀 -> 플레이 화면을 자동으로 보여 줍니다.
 */
(function (global) {
  'use strict';

  var cancelled = false;
  var timers = [];
  var steerTimer = null;

  function wait(ms) {
    return new Promise(function (resolve) {
      if (cancelled) return resolve(false);
      var id = setTimeout(function () { resolve(!cancelled); }, ms);
      timers.push(id);
    });
  }

  function clearTimers() {
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
    if (steerTimer) { clearInterval(steerTimer); steerTimer = null; }
  }

  function stop(api) {
    cancelled = true;
    clearTimers();
    if (api && api.clearDemoKeys) api.clearDemoKeys();
    var banner = document.getElementById('demo-banner');
    if (banner) banner.hidden = true;
  }

  async function run(api) {
    cancelled = false;
    var banner = document.getElementById('demo-banner');
    var labelEl = document.getElementById('demo-step-label');
    var descEl = document.getElementById('demo-step-desc');
    var stopBtn = document.getElementById('demo-stop-btn');

    if (banner) banner.hidden = false;
    if (stopBtn) {
      stopBtn.onclick = function () { stop(api); };
    }

    function setBanner(step, desc) {
      if (labelEl) labelEl.textContent = step;
      if (descEl) descEl.textContent = desc;
    }

    // 1단계: 1강 열기
    setBanner('시연 1 / 5', '1강을 열었어요. 처음엔 노란 별지기가 멈춰 있습니다.');
    api.openLesson(1, { forceStarter: true });
    if (!(await wait(1200))) return;

    // 2단계: 흔한 실수 코드 입력 후 검사 (실패)
    setBanner('시연 2 / 5', '일부러 흔한 실수(x + 2; 만 쓰고 저장 안 함)를 넣고 검사해 볼게요.');
    var l1 = api.getLesson(1);
    api.setCode(l1.wrongSolution);
    api.runCode();
    if (!(await wait(700))) return;
    await api.checkCode();
    if (!(await wait(1800))) return;

    // 3단계: 힌트 단계별 열기
    setBanner('시연 3 / 5', '막혔을 때 단계별 도움말(질문 → 방향 → 일부 코드)을 열어 봅니다.');
    api.revealNextHint();
    if (!(await wait(850))) return;
    api.revealNextHint();
    if (!(await wait(850))) return;
    api.revealNextHint();
    if (!(await wait(1400))) return;

    // 4단계: 고쳐서 실행하고 통과
    setBanner('시연 4 / 5', 'x = x + 2; 로 고쳐 실행하고 검사해 통과해요!');
    api.setCode(l1.solution);
    api.runCode();
    if (!(await wait(800))) return;
    await api.checkCode();
    if (!(await wait(2000))) return;

    // 5단계: 14강 완성 게임 열기 + 자동 플레이 시연
    setBanner('시연 5 / 5', '14강에서 완성되는 게임을 보여 드려요. 시작 화면에서 출발해 직접 별을 줍습니다!');
    var l14 = api.getLesson(14);
    api.openLesson(14, { forceStarter: true });
    api.setCode(l14.solution);
    api.runCode();
    if (!(await wait(1100))) return;

    // Enter 키로 타이틀 -> 플레이 진입
    api.demoKey('Enter', true);
    if (!(await wait(220))) return;
    api.demoKey('Enter', false);

    // 부드럽게 좌우로 움직이며 별을 줍는 모습 시연
    var dir = 1;
    var ticks = 0;
    steerTimer = setInterval(function () {
      if (cancelled) { clearInterval(steerTimer); return; }
      ticks++;
      if (ticks % 18 === 0) dir = -dir;
      api.demoKey('ArrowLeft', dir < 0);
      api.demoKey('ArrowRight', dir > 0);
      if (ticks > 90) {
        api.clearDemoKeys();
        clearInterval(steerTimer);
        steerTimer = null;
        setBanner('시연 완료', '직접 코드를 고치거나 위 버튼으로 게임을 HTML 파일로 내려받아 보세요.');
      }
    }, 100);
  }

  global.FCSDemo = {
    run: run,
    stop: stop
  };
})(window);
