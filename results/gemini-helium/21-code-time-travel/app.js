// Auto-bundled by build.mjs — zero external dependencies, file:// ready
(function () {
  "use strict";
  const __mods = {
    // [0] src/main.js
    0: function (exports, __req) {
// Entry point
const { bootApp } = __req(1);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { bootApp(); });
} else {
  bootApp();
}



    },
    // [1] src/ui/app.js
    1: function (exports, __req) {
// Main UI Controller for "코드가 도는 모습을 보여주는 교실"

const { runAndTrace } = __req(2);
const { formatTraceRef, EV_CALL, EV_RETURN, EV_YIELD, EV_RESUME, EV_EXCEPTION } = __req(11);
const { EXAMPLES, findQuizStep } = __req(12);
const { createDemoController } = __req(13);
const { runVerifyMode } = __req(14);
const { CodeEditor } = __req(16);
const { MemoryDiagram } = __req(17);
const { StableLayoutPlanner } = __req(19);
const { collectTraceNodeHints } = __req(18);
const { decodeCodeFromUrlHash, buildShareUrl, copyTextWithFallback } = __req(20);

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function describeStepChange(trace, step, state, diff) {
  if (!trace || trace.stepCount === 0) return '코드를 실행하면 한 줄씩 설명해 드려요.';
  const ev = trace.events[step];
  const line = trace.lines[step];
  const prefix = `Step ${step + 1} · ${line}줄`;

  if (ev === EV_EXCEPTION && diff.excInfo) {
    return `${prefix} · ⚠️ ${diff.excInfo.type}: ${diff.excInfo.msg}`;
  }
  if (ev === EV_CALL && diff.pushedFrame) {
    return `${prefix} · ${diff.pushedFrame.name}() 함수를 새로 호출했어요`;
  }
  if (ev === EV_RETURN && diff.returnedFrame) {
    const f = state.frames.get(diff.returnedFrame.id);
    const rv = formatTraceRef(diff.returnedFrame.returnValue, state);
    return `${prefix} · ↩ ${f ? f.name : '함수'}()가 ${rv}를 반환했어요`;
  }
  if (ev === EV_YIELD) {
    return `${prefix} · ⏸ yield로 값을 내보내고 여기서 잠시 멈췄어요`;
  }
  if (ev === EV_RESUME) {
    return `${prefix} · ▶ 제너레이터가 멈췄던 줄에서 다시 이어졌어요`;
  }
  const parts = [];
  for (const ch of diff.changedGlobals.values()) {
    const n = formatTraceRef(ch.newRef, state);
    if (ch.hadOld) parts.push(`${ch.name}: ${formatTraceRef(ch.oldRef, state)} → ${n}`);
    else parts.push(`${ch.name} = ${n}`);
  }
  for (const ch of diff.changedLocals.values()) {
    const n = formatTraceRef(ch.newRef, state);
    if (ch.hadOld) parts.push(`${ch.name}: ${formatTraceRef(ch.oldRef, state)} → ${n}`);
    else parts.push(`${ch.name} = ${n}`);
  }
  for (const [oid, m] of diff.mutatedObjects.entries()) {
    if (m.lastSeq) parts.push(`#${oid}[${m.lastSeq.idx}] → ${formatTraceRef(m.lastSeq.newRef, state)}`);
    else if (m.keys.size > 0) parts.push(`#${oid} 내용 변경`);
    else if (m.attrs.size > 0) parts.push(`#${oid}.${Array.from(m.attrs)[0]} 변경`);
    else parts.push(`#${oid} 변경`);
  }
  if (diff.stdoutAdded.length > 0) {
    const s = diff.stdoutAdded.join('').replace(/\n/g, '↵');
    parts.push(`출력 "${s.length > 26 ? s.slice(0, 24) + '…' : s}"`);
  }
  if (diff.newObjects.size > 0 && parts.length < 2) {
    parts.push(`새 객체 ${Array.from(diff.newObjects).slice(0, 2).map((id) => `#${id}`).join(', ')}`);
  }
  if (parts.length > 0) return `${prefix} · ${parts.slice(0, 3).join(', ')}`;
  return `${prefix} · 다음 줄을 실행할 준비가 됐어요`;
}

async function bootApp() {
  const root = document.getElementById('app');
  const params = new URLSearchParams(window.location.search);

  // ?verify=1 mode
  if (params.get('verify') === '1') {
    runVerifyMode(root);
    return;
  }

  const isDemoStart = params.get('demo') === '1';

  // Render Shell
  root.innerHTML = `
    <div class="classroom">
      <header class="topbar">
        <div class="brand">
          <div class="brand-logo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12h14"/><path d="M13 6l6 6-6 6"/><circle cx="5" cy="12" r="2.2" fill="currentColor" stroke="none"/>
            </svg>
          </div>
          <div class="brand-text">
            <span class="brand-title">파이썬 교실</span>
            <span class="brand-sub">코드가 도는 모습</span>
          </div>
        </div>

        <div class="topbar-center">
          <label class="sr-only" for="example-select">예제 선택</label>
          <select id="example-select" class="example-select" aria-label="학습 예제 선택"></select>
        </div>

        <div class="topbar-actions">
          <button type="button" class="btn btn-primary" id="btn-run" title="실행 (Ctrl/Cmd + Enter)">
            <span class="btn-icon">▶</span><span>실행</span>
          </button>
          <button type="button" class="btn btn-secondary" id="btn-share" title="코드 링크 복사">공유</button>
          <button type="button" class="btn btn-ghost" id="btn-demo" title="자동 시연 (?demo=1)">시연</button>
          <a class="btn btn-ghost" href="?verify=1" id="btn-verify" title="실행기 검증 (?verify=1)">검증</a>
        </div>
      </header>

      <div class="demo-banner hidden" id="demo-banner">
        <span id="demo-banner-text">자동 시연 중</span>
        <div class="demo-banner-btns">
          <button type="button" class="chip-btn" id="demo-pause">일시정지</button>
          <button type="button" class="chip-btn" id="demo-next">다음 예제</button>
          <button type="button" class="chip-btn" id="demo-exit">종료</button>
        </div>
      </div>

      <nav class="mobile-tabs" aria-label="화면 전환">
        <button type="button" class="m-tab is-active" data-tab="diagram">그림</button>
        <button type="button" class="m-tab" data-tab="code">코드</button>
        <button type="button" class="m-tab" data-tab="output">출력</button>
      </nav>

      <main class="workspace" data-mobile-tab="diagram">
        <section class="pane pane-left">
          <div class="pane-head">
            <span class="pane-title">파이썬 코드</span>
            <span class="code-status" id="code-status">예제 로드됨</span>
          </div>
          <div class="editor-wrap" id="editor-mount"></div>
          <div class="output-panel" id="output-panel">
            <div class="pane-head pane-head-sub">
              <span class="pane-title">실행 결과 & 설명</span>
              <span class="perf-tag" id="perf-tag"></span>
            </div>
            <div class="step-narration" id="step-narration"></div>
            <div class="error-card hidden" id="error-card"></div>
            <pre class="stdout-box" id="stdout-box"><span class="stdout-empty">아직 출력된 내용이 없어요.</span></pre>
          </div>
        </section>

        <section class="pane pane-right">
          <div class="stage-bar">
            <div class="stage-legend">
              <span class="lg-item"><i class="dot dot-act"></i>방금 바뀜</span>
              <span class="lg-item"><i class="dot dot-new"></i>새 객체</span>
              <span class="lg-item"><i class="dot dot-shared"></i>공유 참조</span>
              <span class="lg-item lg-hint">변수를 누르면 마지막으로 바뀐 순간으로 점프해요</span>
            </div>
            <div class="zoom-controls">
              <button type="button" class="icon-btn" id="zoom-out" title="축소" aria-label="축소">−</button>
              <span class="zoom-val" id="zoom-val">100%</span>
              <button type="button" class="icon-btn" id="zoom-in" title="확대" aria-label="확대">+</button>
              <button type="button" class="icon-btn" id="zoom-reset" title="원래 크기">1:1</button>
            </div>
          </div>

          <div class="blame-bar hidden" id="blame-bar"></div>
          <div class="quiz-overlay hidden" id="quiz-overlay" role="dialog" aria-modal="false"></div>
          <div class="diagram-mount" id="diagram-mount"></div>
        </section>
      </main>

      <footer class="scrubber-bar">
        <div class="transport">
          <button type="button" class="t-btn" id="btn-first" title="처음 (Home)" aria-label="처음">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><rect x="2.5" y="3" width="1.8" height="10" rx="0.6"/><path d="M12.5 3.3L6 8l6.5 4.7V3.3z"/></svg>
          </button>
          <button type="button" class="t-btn" id="btn-prev" title="이전 스텝 (←)" aria-label="이전 스텝">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 3.5L5.5 8l5 4.5"/></svg>
          </button>
          <button type="button" class="t-btn t-play" id="btn-play" title="재생 / 일시정지 (Space)" aria-label="재생">▶</button>
          <button type="button" class="t-btn" id="btn-next" title="다음 스텝 (→)" aria-label="다음 스텝">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 3.5L10.5 8l-5 4.5"/></svg>
          </button>
          <button type="button" class="t-btn" id="btn-last" title="끝 (End)" aria-label="끝">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><rect x="11.7" y="3" width="1.8" height="10" rx="0.6"/><path d="M3.5 3.3L10 8l-6.5 4.7V3.3z"/></svg>
          </button>
        </div>

        <div class="timeline-wrap">
          <div class="timeline-track-marks" id="timeline-marks" aria-hidden="true"></div>
          <input type="range" id="timeline-slider" class="timeline-slider" min="0" max="0" value="0" aria-label="실행 타임라인" />
        </div>

        <div class="scrubber-meta">
          <span class="step-counter" id="step-counter">0 / 0</span>
          <select id="speed-select" class="speed-select" aria-label="재생 속도">
            <option value="0.5">0.5×</option>
            <option value="1" selected>1×</option>
            <option value="2">2×</option>
            <option value="4">4×</option>
          </select>
          <label class="quiz-toggle" title="예제의 예측 퀴즈에서 자동으로 멈춰요">
            <input type="checkbox" id="quiz-enabled" checked />
            <span>퀴즈</span>
          </label>
        </div>
      </footer>

      <div class="toast hidden" id="toast" role="status"></div>
    </div>
  `;

  // Refs
  const exSelect = root.querySelector('#example-select');
  const btnRun = root.querySelector('#btn-run');
  const btnShare = root.querySelector('#btn-share');
  const btnDemo = root.querySelector('#btn-demo');
  const codeStatus = root.querySelector('#code-status');
  const perfTag = root.querySelector('#perf-tag');
  const narrationEl = root.querySelector('#step-narration');
  const errorCard = root.querySelector('#error-card');
  const stdoutBox = root.querySelector('#stdout-box');
  const blameBar = root.querySelector('#blame-bar');
  const quizOverlay = root.querySelector('#quiz-overlay');
  const timelineMarks = root.querySelector('#timeline-marks');
  const slider = root.querySelector('#timeline-slider');
  const stepCounter = root.querySelector('#step-counter');
  const speedSelect = root.querySelector('#speed-select');
  const quizEnabledChk = root.querySelector('#quiz-enabled');
  const btnFirst = root.querySelector('#btn-first');
  const btnPrev = root.querySelector('#btn-prev');
  const btnPlay = root.querySelector('#btn-play');
  const btnNext = root.querySelector('#btn-next');
  const btnLast = root.querySelector('#btn-last');
  const workspace = root.querySelector('.workspace');
  const toastEl = root.querySelector('#toast');
  const zoomVal = root.querySelector('#zoom-val');
  const demoBanner = root.querySelector('#demo-banner');
  const demoBannerText = root.querySelector('#demo-banner-text');
  const demoPauseBtn = root.querySelector('#demo-pause');
  const demoNextBtn = root.querySelector('#demo-next');
  const demoExitBtn = root.querySelector('#demo-exit');

  // Populate 12 Examples dropdown
  exSelect.innerHTML = EXAMPLES.map((ex, i) =>
    `<option value="${ex.id}">${i + 1}. ${esc(ex.title)} · ${esc(ex.category)}</option>`
  ).join('') + `<option value="__custom__" disabled>직접 입력한 코드</option>`;

  // State
  let currentExample = null;
  let currentResult = null;
  let currentTrace = null;
  let currentStep = 0;
  let playing = false;
  let playTimer = null;
  let quizStep = -1;
  let quizAnswered = false;
  let quizSuppressed = false;
  let blameReturnStep = null;
  let blameHistory = [];
  let blameHistIdx = 0;
  let blameTargetLabel = '';
  let toastTimer = null;
  let pendingScrubStep = null;
  let scrubRafId = null;

  const planner = new StableLayoutPlanner();

  const showToast = (msg, ms = 2200) => {
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
  };

  const editor = new CodeEditor(root.querySelector('#editor-mount'), {
    onChange: () => {
      codeStatus.textContent = '수정됨 · 실행을 눌러 반영';
      codeStatus.classList.add('is-dirty');
      if (exSelect.value !== '__custom__') exSelect.value = '__custom__';
    },
    onRun: (code) => executeCode(code, { keepExample: false }),
  });

  const diagram = new MemoryDiagram(root.querySelector('#diagram-mount'), {
    planner,
    onVarClick: (info) => handleVarBlame(info),
    onObjClick: (oid) => handleObjBlame(oid),
  });

  const stopPlay = () => {
    playing = false;
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    btnPlay.textContent = '▶';
    btnPlay.setAttribute('aria-label', '재생');
  };

  const startPlay = () => {
    if (!currentTrace || currentTrace.stepCount === 0) return;
    if (currentStep >= currentTrace.stepCount - 1) renderStep(0);
    playing = true;
    btnPlay.textContent = '⏸';
    btnPlay.setAttribute('aria-label', '일시정지');
    const speed = parseFloat(speedSelect.value) || 1;
    const baseMs = Math.max(40, Math.round(520 / speed));
    playTimer = setInterval(() => {
      if (!playing) return;
      if (!currentTrace || currentStep >= currentTrace.stepCount - 1) {
        stopPlay();
        return;
      }
      renderStep(currentStep + 1, { checkQuiz: true });
    }, baseMs);
  };

  const hideQuiz = () => {
    quizOverlay.classList.add('hidden');
    quizOverlay.innerHTML = '';
  };

  const showQuiz = () => {
    if (!currentExample || !currentExample.quiz) return;
    stopPlay();
    const q = currentExample.quiz;
    quizOverlay.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-head">
          <span class="quiz-tag">예측 퀴즈</span>
          <button type="button" class="quiz-close" id="q-skip" aria-label="건너뛰기">건너뛰기 ×</button>
        </div>
        <p class="quiz-prompt">${esc(q.prompt)}</p>
        <div class="quiz-choices">
          ${q.choices.map((c, idx) =>
            `<button type="button" class="quiz-choice" data-q-idx="${idx}">${esc(c.label)}</button>`
          ).join('')}
        </div>
        <div class="quiz-feedback hidden" id="q-fb"></div>
      </div>
    `;
    quizOverlay.classList.remove('hidden');

    quizOverlay.querySelector('#q-skip').addEventListener('click', () => {
      quizAnswered = true;
      hideQuiz();
    });

    quizOverlay.querySelectorAll('.quiz-choice').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.qIdx, 10);
        const picked = q.choices[idx];
        quizAnswered = true;
        quizOverlay.querySelectorAll('.quiz-choice').forEach((b, bi) => {
          b.disabled = true;
          if (q.choices[bi].correct) b.classList.add('is-correct');
          else if (bi === idx) b.classList.add('is-wrong');
        });
        const fb = quizOverlay.querySelector('#q-fb');
        fb.classList.remove('hidden');
        fb.innerHTML = `
          <div class="q-fb-title ${picked.correct ? 'is-ok' : 'is-no'}">
            ${picked.correct ? '정확해요! 바로 그거예요 🎉' : '아쉽지만 좋은 추측이에요!'}
          </div>
          <p class="q-fb-text">${esc(q.explain)}</p>
          <button type="button" class="btn btn-primary btn-sm" id="q-continue">계속 실행하기</button>
        `;
        fb.querySelector('#q-continue').addEventListener('click', () => {
          hideQuiz();
          if (currentTrace && currentStep < currentTrace.stepCount - 1) {
            renderStep(currentStep + 1, { checkQuiz: false });
          }
        });
      });
    });
  };

  const hideBlame = () => {
    blameBar.classList.add('hidden');
    blameBar.innerHTML = '';
    blameReturnStep = null;
    blameHistory = [];
  };

  const renderBlameBar = (curEntry, objLast = null) => {
    const stepText = `Step ${curEntry.step + 1} (${curEntry.line}줄)`;
    let changeMsg = '';
    if (curEntry.desc) {
      changeMsg = `<strong>${esc(blameTargetLabel)}</strong>: ${esc(stepText)}에서 ${esc(curEntry.desc)}`;
    } else if (curEntry.hadOld) {
      const st = currentTrace.state;
      changeMsg = `<strong>${esc(blameTargetLabel)}</strong>는 ${esc(stepText)}부터 이 값이에요 (이전: <code>${esc(formatTraceRef(curEntry.oldRef, st))}</code> → 지금: <code>${esc(formatTraceRef(curEntry.newRef, st))}</code>)`;
    } else {
      changeMsg = `<strong>${esc(blameTargetLabel)}</strong>는 ${esc(stepText)}에서 처음 만들어졌어요`;
    }
    const prevBtn = blameHistIdx > 0 ? `<button type="button" class="chip-btn" id="bl-prev">이전 변경</button>` : '';
    const nextBtn = blameHistIdx < blameHistory.length - 1 ? `<button type="button" class="chip-btn" id="bl-next">다음 변경</button>` : '';
    const objJump = objLast && objLast.step !== curEntry.step
      ? `<button type="button" class="chip-btn" id="bl-obj">내부 변경 (Step ${objLast.step + 1})</button>`
      : '';
    const retBtn = blameReturnStep !== null && blameReturnStep !== currentStep
      ? `<button type="button" class="chip-btn chip-primary" id="bl-ret">원래 위치 (Step ${blameReturnStep + 1})</button>`
      : '';

    blameBar.innerHTML = `
      <span class="blame-msg">🔎 ${changeMsg}</span>
      <div class="blame-btns">${prevBtn}${nextBtn}${objJump}${retBtn}<button type="button" class="chip-btn" id="bl-close">×</button></div>
    `;
    blameBar.classList.remove('hidden');

    blameBar.querySelector('#bl-close').addEventListener('click', hideBlame);
    const bp = blameBar.querySelector('#bl-prev');
    if (bp) bp.addEventListener('click', () => {
      blameHistIdx--;
      const e = blameHistory[blameHistIdx];
      renderStep(e.step, { keepBlame: true, checkQuiz: false });
      renderBlameBar(e, objLast);
    });
    const bn = blameBar.querySelector('#bl-next');
    if (bn) bn.addEventListener('click', () => {
      blameHistIdx++;
      const e = blameHistory[blameHistIdx];
      renderStep(e.step, { keepBlame: true, checkQuiz: false });
      renderBlameBar(e, objLast);
    });
    const bo = blameBar.querySelector('#bl-obj');
    if (bo) bo.addEventListener('click', () => {
      renderStep(objLast.step, { keepBlame: true, checkQuiz: false });
    });
    const br = blameBar.querySelector('#bl-ret');
    if (br) br.addEventListener('click', () => {
      const target = blameReturnStep;
      hideBlame();
      renderStep(target, { checkQuiz: false });
    });
  };

  const handleVarBlame = (info) => {
    if (!currentTrace || currentTrace.stepCount === 0) return;
    stopPlay();
    const res = currentTrace.getVariableHistory(info, currentStep);
    if (!res.lastBind) {
      showToast(`'${info.name}'의 변경 기록을 찾지 못했어요.`);
      return;
    }
    blameReturnStep = currentStep;
    blameHistory = res.bindingChanges;
    blameHistIdx = Math.max(0, blameHistory.findIndex((x) => x.step === res.lastBind.step));
    blameTargetLabel = info.name;
    renderStep(res.lastBind.step, { keepBlame: true, checkQuiz: false });
    renderBlameBar(res.lastBind, res.lastObj);
  };

  const handleObjBlame = (objId) => {
    if (!currentTrace || currentTrace.stepCount === 0) return;
    stopPlay();
    const res = currentTrace.getObjectHistory(objId, currentStep);
    if (!res.last) return;
    blameReturnStep = currentStep;
    blameHistory = res.changes;
    blameHistIdx = Math.max(0, blameHistory.findIndex((x) => x.step === res.last.step));
    blameTargetLabel = `객체 #${objId}`;
    renderStep(res.last.step, { keepBlame: true, checkQuiz: false });
    renderBlameBar(res.last);
  };

  const renderTimelineMarks = () => {
    if (!currentTrace || currentTrace.stepCount <= 1) {
      timelineMarks.innerHTML = '';
      return;
    }
    const max = currentTrace.stepCount - 1;
    let html = '';
    if (quizStep >= 0) {
      const pct = (quizStep / max) * 100;
      html += `<span class="tm-dot tm-quiz" style="left:${pct.toFixed(2)}%" title="예측 퀴즈 지점 (Step ${quizStep + 1})"></span>`;
    }
    if (currentResult && !currentResult.ok && currentTrace.stepCount > 0) {
      html += `<span class="tm-dot tm-err" style="left:100%" title="예외 발생 지점"></span>`;
    }
    timelineMarks.innerHTML = html;
  };

  const renderErrorCard = (errObj) => {
    if (!errObj) {
      errorCard.classList.add('hidden');
      errorCard.innerHTML = '';
      return;
    }
    const hint = errObj.hint || { title: errObj.type, summary: errObj.message, tip: '' };
    errorCard.innerHTML = `
      <div class="err-head">
        <span class="err-type">${esc(errObj.type)}</span>
        <span class="err-line">${errObj.line}번째 줄</span>
      </div>
      <div class="err-title">${esc(hint.title)}</div>
      <p class="err-summary">${esc(hint.summary)}</p>
      ${hint.tip ? `<p class="err-tip">💡 ${esc(hint.tip)}</p>` : ''}
      <code class="err-raw">${esc(errObj.message)}</code>
    `;
    errorCard.classList.remove('hidden');
  };

  const renderStep = (step, { checkQuiz = false, keepBlame = false } = {}) => {
    if (!currentTrace || currentTrace.stepCount === 0) return;
    const clamped = Math.max(0, Math.min(currentTrace.stepCount - 1, step | 0));
    currentStep = clamped;
    const state = currentTrace.seek(clamped);
    const diff = currentTrace.getStepDiff(clamped);

    if (!keepBlame && blameReturnStep !== null) {
      // Keep blame bar visible while user navigates blame history; hide only if dismissed
    }

    const line = currentTrace.lines[clamped];
    const isErrStep = state.exception !== null && currentResult && !currentResult.ok && clamped === currentTrace.stepCount - 1;
    editor.setMarkers({
      activeLine: isErrStep ? -1 : line,
      errorLine: isErrStep ? (currentResult.error.line || line) : -1,
      quizLines: currentExample && currentExample.quiz ? [currentExample.quiz.matchLine] : [],
    });

    slider.value = String(clamped);
    stepCounter.textContent = `${clamped + 1} / ${currentTrace.stepCount}`;
    narrationEl.textContent = describeStepChange(currentTrace, clamped, state, diff);

    const outTxt = currentTrace.getStdoutText(16000);
    if (outTxt) {
      stdoutBox.textContent = outTxt;
      stdoutBox.classList.remove('is-empty');
    } else {
      stdoutBox.innerHTML = `<span class="stdout-empty">아직 출력된 내용이 없어요.</span>`;
      stdoutBox.classList.add('is-empty');
    }

    if (isErrStep) {
      renderErrorCard(currentResult.error);
    } else {
      renderErrorCard(null);
    }

    diagram.render(state, diff);

    if (checkQuiz && !quizSuppressed && !quizAnswered && quizEnabledChk.checked && quizStep >= 0 && clamped === quizStep) {
      showQuiz();
    }
  };

  const executeCode = (code, { keepExample = false, suppressQuiz = false } = {}) => {
    stopPlay();
    hideQuiz();
    hideBlame();
    if (!keepExample) currentExample = null;
    quizSuppressed = suppressQuiz;
    quizAnswered = false;

    const res = runAndTrace(code, { trace: true, maxSteps: 150000, maxRecursion: 200 });
    currentResult = res;
    currentTrace = res.trace;

    codeStatus.classList.remove('is-dirty');
    if (res.ok) {
      codeStatus.textContent = res.trace && res.trace.truncated ? '실행 완료 (15만 스텝까지 기록)' : '실행 완료';
    } else {
      codeStatus.textContent = `${res.error.type} 발생 (${res.error.line}줄)`;
    }
    perfTag.textContent = `${res.elapsedMs.toFixed(1)} ms · ${currentTrace ? currentTrace.stepCount : 0} 스텝`;

    if (!currentTrace || currentTrace.stepCount === 0) {
      slider.max = '0';
      slider.value = '0';
      stepCounter.textContent = '0 / 0';
      editor.setMarkers({ activeLine: -1, errorLine: res.error ? res.error.line : -1, quizLines: [] });
      renderErrorCard(res.error);
      diagram.render(null, null);
      narrationEl.textContent = res.error ? '문법 오류를 고친 뒤 다시 실행해 주세요.' : '실행할 코드가 없어요.';
      stdoutBox.innerHTML = `<span class="stdout-empty">출력 없음</span>`;
      return;
    }

    diagram.resetLayout();
    const nodeHints = collectTraceNodeHints(currentTrace);
    planner.preplanFromTrace(currentTrace, nodeHints);
    quizStep = currentExample && currentExample.quiz ? findQuizStep(currentTrace, currentExample.quiz) : -1;

    slider.max = String(Math.max(0, currentTrace.stepCount - 1));
    renderTimelineMarks();
    renderStep(0, { checkQuiz: false });
  };

  const loadExample = (id, { suppressQuiz = false } = {}) => {
    const ex = EXAMPLES.find((e) => e.id === id);
    if (!ex) return;
    currentExample = ex;
    exSelect.value = ex.id;
    editor.setValue(ex.code);
    executeCode(ex.code, { keepExample: true, suppressQuiz });
  };

  // Demo Controller
  const demoCtrl = createDemoController({
    loadExample: (id, opts) => loadExample(id, opts),
    getTrace: () => currentTrace,
    getStep: () => currentStep,
    setStep: (s) => renderStep(s, { checkQuiz: false }),
    setPlaying: (v) => { if (!v) stopPlay(); },
    showBanner: (txt, { paused }) => {
      demoBannerText.textContent = txt;
      demoPauseBtn.textContent = paused ? '계속' : '일시정지';
      demoBanner.classList.remove('hidden');
    },
    hideBanner: () => demoBanner.classList.add('hidden'),
  });

  // Wire events
  exSelect.addEventListener('change', () => {
    demoCtrl.stop();
    loadExample(exSelect.value);
  });
  btnRun.addEventListener('click', () => {
    demoCtrl.stop();
    executeCode(editor.getValue(), { keepExample: false });
  });
  btnShare.addEventListener('click', async () => {
    const url = await buildShareUrl(editor.getValue());
    const copied = await copyTextWithFallback(url);
    showToast(copied ? '코드 공유 링크가 복사됐어요!' : '링크를 만들었어요 (주소창 해시를 확인하세요)');
    try { window.history.replaceState(null, '', url); } catch { /* ignore on file:// */ }
  });
  btnDemo.addEventListener('click', () => demoCtrl.start());
  demoPauseBtn.addEventListener('click', () => demoCtrl.togglePause());
  demoNextBtn.addEventListener('click', () => demoCtrl.next());
  demoExitBtn.addEventListener('click', () => demoCtrl.stop());

  btnFirst.addEventListener('click', () => { stopPlay(); demoCtrl.stop(); renderStep(0); });
  btnPrev.addEventListener('click', () => { stopPlay(); demoCtrl.stop(); renderStep(currentStep - 1); });
  btnNext.addEventListener('click', () => { stopPlay(); demoCtrl.stop(); renderStep(currentStep + 1, { checkQuiz: true }); });
  btnLast.addEventListener('click', () => {
    stopPlay(); demoCtrl.stop();
    if (currentTrace) renderStep(currentTrace.stepCount - 1);
  });
  btnPlay.addEventListener('click', () => {
    demoCtrl.stop();
    if (playing) stopPlay();
    else startPlay();
  });
  speedSelect.addEventListener('change', () => {
    if (playing) { stopPlay(); startPlay(); }
  });

  // rAF-coalesced timeline scrubbing for silky 60fps across 100,000 steps!
  slider.addEventListener('input', () => {
    stopPlay();
    demoCtrl.stop();
    pendingScrubStep = parseInt(slider.value, 10);
    if (scrubRafId === null) {
      scrubRafId = requestAnimationFrame(() => {
        scrubRafId = null;
        if (pendingScrubStep !== null) {
          const target = pendingScrubStep;
          pendingScrubStep = null;
          renderStep(target, { checkQuiz: false });
        }
      });
    }
  });

  // Zoom controls
  let zoom = 1;
  const setZoom = (z) => {
    zoom = Math.max(0.55, Math.min(1.6, Math.round(z * 100) / 100));
    zoomVal.textContent = `${Math.round(zoom * 100)}%`;
    diagram.setZoom(zoom);
  };
  root.querySelector('#zoom-out').addEventListener('click', () => setZoom(zoom - 0.15));
  root.querySelector('#zoom-in').addEventListener('click', () => setZoom(zoom + 0.15));
  root.querySelector('#zoom-reset').addEventListener('click', () => setZoom(1));

  // Mobile segmented tabs
  root.querySelectorAll('.m-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      root.querySelectorAll('.m-tab').forEach((b) => b.classList.toggle('is-active', b === btn));
      workspace.dataset.mobileTab = tab;
      if (tab === 'diagram') requestAnimationFrame(() => diagram._drawArrows());
    });
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : '';
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault(); stopPlay(); demoCtrl.stop();
      renderStep(currentStep + 1, { checkQuiz: true });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault(); stopPlay(); demoCtrl.stop();
      renderStep(currentStep - 1);
    } else if (e.key === ' ') {
      e.preventDefault(); demoCtrl.stop();
      if (playing) stopPlay(); else startPlay();
    } else if (e.key === 'Home') {
      e.preventDefault(); stopPlay(); demoCtrl.stop();
      renderStep(0);
    } else if (e.key === 'End') {
      e.preventDefault(); stopPlay(); demoCtrl.stop();
      if (currentTrace) renderStep(currentTrace.stepCount - 1);
    }
  });

  // Boot initial state: URL shared code OR ?demo=1 OR default example (shallow-copy / sorting)
  const sharedCode = await decodeCodeFromUrlHash();
  if (sharedCode !== null) {
    exSelect.value = '__custom__';
    editor.setValue(sharedCode);
    executeCode(sharedCode, { keepExample: false });
    showToast('공유된 파이썬 코드를 불러왔어요!');
  } else if (isDemoStart) {
    demoCtrl.start();
  } else {
    loadExample('shallow-copy');
  }
}

exports.bootApp = bootApp;

    },
    // [2] src/py/index.js
    2: function (exports, __req) {
// Public entry point for running and tracing Python source code

const { parse } = __req(3);
const { compileModule } = __req(7);
const { PythonVM } = __req(8);
const { explainPythonError } = __req(9);

function runAndTrace(source, options = {}) {
  const { trace = true, maxSteps = 150000, maxRecursion = 200 } = options;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let codeObj;
  try {
    const ast = parse(source);
    codeObj = compileModule(ast);
  } catch (err) {
    const pyType = err.pyType || 'SyntaxError';
    const line = err.line || 1;
    const msg = err.message || String(err);
    const hint = explainPythonError(pyType, msg, line);
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    return {
      ok: false,
      stdout: '',
      error: { type: pyType, message: msg, line, hint, isCompileError: true },
      trace: null,
      elapsedMs: elapsed,
    };
  }

  const vm = new PythonVM({ trace, maxSteps, maxRecursion });
  const result = vm.run(codeObj);
  const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  return {
    ...result,
    elapsedMs: elapsed,
  };
}

exports.runAndTrace = runAndTrace;

    },
    // [3] src/py/parser.js
    3: function (exports, __req) {
// Recursive-descent Python 3 parser -> AST

const { tokenize } = __req(4);
const { pyErr } = __req(5);

function parse(source) {
  const tokens = tokenize(source);
  let pos = 0;

  const peek = (off = 0) => tokens[pos + off] || tokens[tokens.length - 1];
  const at = (type, value = undefined) => {
    const t = peek();
    if (t.type !== type) return false;
    return value === undefined ? true : t.value === value;
  };
  const eat = (type, value = undefined) => {
    const t = peek();
    if (!at(type, value)) {
      const expected = value !== undefined ? `'${value}'` : type;
      const got = t.type === 'EOF' ? '파일 끝(EOF)' : `'${t.value}'`;
      const e = pyErr('SyntaxError', `expected ${expected}, got ${got}`);
      e.line = t.line;
      throw e;
    }
    pos++;
    return t;
  };
  const match = (type, value = undefined) => {
    if (at(type, value)) { pos++; return tokens[pos - 1]; }
    return null;
  };
  const synErr = (msg, tok = peek()) => {
    const e = pyErr('SyntaxError', msg);
    e.line = tok.line;
    throw e;
  };

  function parseModule() {
    const body = [];
    while (!at('EOF')) {
      if (match('NEWLINE')) continue;
      body.push(...parseStmt());
    }
    return { type: 'Module', body, line: 1 };
  }

  function parseSuite() {
    if (match('NEWLINE')) {
      if (!at('INDENT')) {
        const e = pyErr('IndentationError', 'expected an indented block');
        e.line = peek().line;
        throw e;
      }
      eat('INDENT');
      const body = [];
      while (!at('DEDENT') && !at('EOF')) {
        if (match('NEWLINE')) continue;
        body.push(...parseStmt());
      }
      eat('DEDENT');
      return body;
    }
    return parseSimpleStmts();
  }

  function parseStmt() {
    const t = peek();
    if (t.type === 'OP' && t.value === '@') return [parseDecorated()];
    if (t.type === 'KW') {
      switch (t.value) {
        case 'if': return [parseIf()];
        case 'while': return [parseWhile()];
        case 'for': return [parseFor()];
        case 'def': return [parseFuncDef([])];
        case 'class': return [parseClassDef([])];
        case 'try': return [parseTry()];
        case 'with': return [parseWith()];
        case 'async':
          synErr('async/await 문법은 이 학습 실행기에서 지원하지 않아요', t);
      }
    }
    return parseSimpleStmts();
  }

  function parseSimpleStmts() {
    const stmts = [];
    stmts.push(parseSimpleStmt());
    while (match('OP', ';')) {
      if (at('NEWLINE') || at('EOF')) break;
      stmts.push(parseSimpleStmt());
    }
    if (!at('EOF') && !at('DEDENT')) eat('NEWLINE');
    return stmts;
  }

  function parseSimpleStmt() {
    const t = peek();
    if (t.type === 'KW') {
      switch (t.value) {
        case 'pass': eat('KW', 'pass'); return { type: 'Pass', line: t.line };
        case 'break': eat('KW', 'break'); return { type: 'Break', line: t.line };
        case 'continue': eat('KW', 'continue'); return { type: 'Continue', line: t.line };
        case 'return': {
          eat('KW', 'return');
          if (at('NEWLINE') || at('OP', ';') || at('EOF')) {
            return { type: 'Return', value: null, line: t.line };
          }
          return { type: 'Return', value: parseStarExpressions(), line: t.line };
        }
        case 'raise': {
          eat('KW', 'raise');
          if (at('NEWLINE') || at('OP', ';') || at('EOF')) {
            return { type: 'Raise', exc: null, cause: null, line: t.line };
          }
          const exc = parseExpr();
          let cause = null;
          if (match('KW', 'from')) cause = parseExpr();
          return { type: 'Raise', exc, cause, line: t.line };
        }
        case 'assert': {
          eat('KW', 'assert');
          const test = parseExpr();
          let msg = null;
          if (match('OP', ',')) msg = parseExpr();
          return { type: 'Assert', test, msg, line: t.line };
        }
        case 'del': {
          eat('KW', 'del');
          const targets = parseDelTargets();
          return { type: 'Delete', targets, line: t.line };
        }
        case 'global': {
          eat('KW', 'global');
          const names = [eat('NAME').value];
          while (match('OP', ',')) names.push(eat('NAME').value);
          return { type: 'Global', names, line: t.line };
        }
        case 'nonlocal': {
          eat('KW', 'nonlocal');
          const names = [eat('NAME').value];
          while (match('OP', ',')) names.push(eat('NAME').value);
          return { type: 'Nonlocal', names, line: t.line };
        }
        case 'import': return parseImport();
        case 'from': return parseFromImport();
        case 'yield': {
          const expr = parseYieldExpr();
          return { type: 'ExprStmt', value: expr, line: t.line };
        }
      }
    }

    const lhs = parseStarExpressions();
    // Augmented assignment
    const augOps = ['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>=', '@='];
    if (at('OP') && augOps.includes(peek().value)) {
      const op = eat('OP').value.slice(0, -1);
      let rhs;
      if (at('KW', 'yield')) rhs = parseYieldExpr();
      else rhs = parseStarExpressions();
      return { type: 'AugAssign', target: lhs, op, value: rhs, line: t.line };
    }
    // Type annotation `x: int = 3` or `x: int`
    if (match('OP', ':')) {
      const ann = parseExpr();
      let value = null;
      if (match('OP', '=')) {
        value = at('KW', 'yield') ? parseYieldExpr() : parseStarExpressions();
      }
      return { type: 'AnnAssign', target: lhs, annotation: ann, value, line: t.line };
    }
    // Assignment `a = b = c`
    if (at('OP', '=')) {
      const targets = [lhs];
      while (match('OP', '=')) {
        if (at('KW', 'yield')) {
          const val = parseYieldExpr();
          return { type: 'Assign', targets, value: val, line: t.line };
        }
        targets.push(parseStarExpressions());
      }
      const value = targets.pop();
      return { type: 'Assign', targets, value, line: t.line };
    }
    return { type: 'ExprStmt', value: lhs, line: t.line };
  }

  function parseDelTargets() {
    const targets = [parseExpr()];
    while (match('OP', ',')) {
      if (at('NEWLINE') || at('OP', ';') || at('EOF')) break;
      targets.push(parseExpr());
    }
    return targets;
  }

  function parseDottedName() {
    const parts = [eat('NAME').value];
    while (match('OP', '.')) parts.push(eat('NAME').value);
    return parts.join('.');
  }

  function parseImport() {
    const tok = eat('KW', 'import');
    const names = [];
    do {
      const name = parseDottedName();
      let asname = null;
      if (match('KW', 'as')) asname = eat('NAME').value;
      names.push({ name, asname });
    } while (match('OP', ','));
    return { type: 'Import', names, line: tok.line };
  }

  function parseFromImport() {
    const tok = eat('KW', 'from');
    let level = 0;
    while (match('OP', '.')) level++;
    while (match('OP', '...')) level += 3;
    let mod = '';
    if (at('NAME')) mod = parseDottedName();
    eat('KW', 'import');
    const names = [];
    if (match('OP', '*')) {
      names.push({ name: '*', asname: null });
    } else if (match('OP', '(')) {
      while (!at('OP', ')')) {
        const name = eat('NAME').value;
        let asname = null;
        if (match('KW', 'as')) asname = eat('NAME').value;
        names.push({ name, asname });
        if (!match('OP', ',')) break;
      }
      eat('OP', ')');
    } else {
      do {
        const name = eat('NAME').value;
        let asname = null;
        if (match('KW', 'as')) asname = eat('NAME').value;
        names.push({ name, asname });
      } while (match('OP', ','));
    }
    return { type: 'ImportFrom', module: mod, level, names, line: tok.line };
  }

  function parseDecorated() {
    const decorators = [];
    while (match('OP', '@')) {
      decorators.push(parseExpr());
      eat('NEWLINE');
    }
    if (at('KW', 'def')) return parseFuncDef(decorators);
    if (at('KW', 'class')) return parseClassDef(decorators);
    synErr('데코레이터(@)는 def 또는 class 위에만 붙일 수 있어요');
  }

  function parseParams(endTokType, endTokVal) {
    const params = [];
    let seenStar = false;
    let seenKwOnly = false;
    let posOnlyCount = 0;
    let vararg = null;
    let kwarg = null;

    while (!at(endTokType, endTokVal)) {
      if (match('OP', '/')) {
        posOnlyCount = params.length;
        if (!match('OP', ',')) break;
        continue;
      }
      if (match('OP', '**')) {
        const name = eat('NAME').value;
        if (match('OP', ':')) parseExpr(); // skip annotation
        kwarg = name;
        match('OP', ',');
        break;
      }
      if (match('OP', '*')) {
        seenStar = true;
        if (at('NAME')) {
          vararg = eat('NAME').value;
          if (match('OP', ':')) parseExpr();
        } else {
          seenKwOnly = true;
        }
        if (!match('OP', ',')) break;
        seenKwOnly = true;
        continue;
      }
      const nameTok = eat('NAME');
      let annotation = null;
      if (endTokVal !== ':' && match('OP', ':')) {
        annotation = parseExpr();
      }
      let defVal = null;
      if (match('OP', '=')) {
        defVal = parseExpr();
      }
      params.push({ name: nameTok.value, default: defVal, kwonly: seenKwOnly || (seenStar && !vararg) || seenStar });
      if (!match('OP', ',')) break;
    }
    // Wait: mark kwonly strictly for params appearing after `*` or `*args`
    let afterStar = false;
    for (const p of params) {
      if (p.kwonly) afterStar = true;
      p.kwonly = afterStar;
    }
    return { params, vararg, kwarg, posOnlyCount };
  }

  function parseFuncDef(decorators) {
    const tok = eat('KW', 'def');
    const name = eat('NAME').value;
    eat('OP', '(');
    const sig = parseParams('OP', ')');
    eat('OP', ')');
    if (match('OP', '->')) parseExpr(); // skip return annotation
    eat('OP', ':');
    const body = parseSuite();
    return { type: 'FunctionDef', name, ...sig, body, decorators, line: tok.line };
  }

  function parseClassDef(decorators) {
    const tok = eat('KW', 'class');
    const name = eat('NAME').value;
    const bases = [];
    const keywords = [];
    if (match('OP', '(')) {
      while (!at('OP', ')')) {
        if (at('NAME') && peek(1).type === 'OP' && peek(1).value === '=') {
          const kw = eat('NAME').value;
          eat('OP', '=');
          keywords.push({ arg: kw, value: parseExpr() });
        } else {
          bases.push(parseExpr());
        }
        if (!match('OP', ',')) break;
      }
      eat('OP', ')');
    }
    eat('OP', ':');
    const body = parseSuite();
    return { type: 'ClassDef', name, bases, keywords, body, decorators, line: tok.line };
  }

  function parseIf() {
    const tok = eat('KW', 'if');
    const test = parseExpr();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (at('KW', 'elif')) {
      orelse = [parseElif()];
    } else if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'If', test, body, orelse, line: tok.line };
  }

  function parseElif() {
    const tok = eat('KW', 'elif');
    const test = parseExpr();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (at('KW', 'elif')) {
      orelse = [parseElif()];
    } else if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'If', test, body, orelse, line: tok.line };
  }

  function parseWhile() {
    const tok = eat('KW', 'while');
    const test = parseExpr();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'While', test, body, orelse, line: tok.line };
  }

  function parseFor() {
    const tok = eat('KW', 'for');
    const target = parseForTarget();
    eat('KW', 'in');
    const iter = parseStarExpressions();
    eat('OP', ':');
    const body = parseSuite();
    let orelse = [];
    if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    return { type: 'For', target, iter, body, orelse, line: tok.line };
  }

  function parseForTarget() {
    const elts = [parseStarTargetAtom()];
    let isTuple = false;
    while (match('OP', ',')) {
      isTuple = true;
      if (at('KW', 'in')) break;
      elts.push(parseStarTargetAtom());
    }
    if (!isTuple) return elts[0];
    return { type: 'Tuple', elts, line: elts[0].line };
  }

  function parseStarTargetAtom() {
    if (match('OP', '*')) {
      const value = parsePrimary();
      return { type: 'Starred', value, line: value.line };
    }
    return parsePrimary();
  }

  function parseWith() {
    const tok = eat('KW', 'with');
    const items = [];
    do {
      const contextExpr = parseExpr();
      let optionalVar = null;
      if (match('KW', 'as')) optionalVar = parseExpr();
      items.push({ contextExpr, optionalVar });
    } while (match('OP', ','));
    eat('OP', ':');
    const body = parseSuite();
    return { type: 'With', items, body, line: tok.line };
  }

  function parseTry() {
    const tok = eat('KW', 'try');
    eat('OP', ':');
    const body = parseSuite();
    const handlers = [];
    let orelse = [];
    let finalbody = [];
    while (at('KW', 'except')) {
      const etok = eat('KW', 'except');
      let excType = null;
      let excName = null;
      if (!at('OP', ':')) {
        excType = parseExpr();
        if (match('KW', 'as')) excName = eat('NAME').value;
      }
      eat('OP', ':');
      const hbody = parseSuite();
      handlers.push({ type: excType, name: excName, body: hbody, line: etok.line });
    }
    if (match('KW', 'else')) {
      eat('OP', ':');
      orelse = parseSuite();
    }
    if (match('KW', 'finally')) {
      eat('OP', ':');
      finalbody = parseSuite();
    }
    if (handlers.length === 0 && finalbody.length === 0) {
      synErr('try 블록 뒤에는 except 또는 finally가 있어야 해요', tok);
    }
    return { type: 'Try', body, handlers, orelse, finalbody, line: tok.line };
  }

  function parseYieldExpr() {
    const tok = eat('KW', 'yield');
    if (match('KW', 'from')) {
      const value = parseExpr();
      return { type: 'YieldFrom', value, line: tok.line };
    }
    if (at('NEWLINE') || at('OP', ';') || at('OP', ')') || at('OP', ']') || at('OP', '}') || at('EOF')) {
      return { type: 'Yield', value: null, line: tok.line };
    }
    return { type: 'Yield', value: parseStarExpressions(), line: tok.line };
  }

  function parseStarExpressions() {
    const first = parseStarExpr();
    if (!at('OP', ',')) return first;
    const elts = [first];
    while (match('OP', ',')) {
      if (at('NEWLINE') || at('OP', ';') || at('OP', '=') || at('OP', ':') || at('EOF') ||
          (at('OP') && ['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>='].includes(peek().value))) {
        break;
      }
      elts.push(parseStarExpr());
    }
    return { type: 'Tuple', elts, line: first.line };
  }

  function parseStarExpr() {
    if (at('OP', '*')) {
      const tok = eat('OP', '*');
      return { type: 'Starred', value: parseOr(), line: tok.line };
    }
    return parseExpr();
  }

  function parseExpr() {
    // Named expression (walrus `:=`) when NAME := expr
    if (at('NAME') && peek(1).type === 'OP' && peek(1).value === ':=') {
      const nameTok = eat('NAME');
      eat('OP', ':=');
      const value = parseExpr();
      return { type: 'NamedExpr', target: { type: 'Name', id: nameTok.value, line: nameTok.line }, value, line: nameTok.line };
    }
    return parseConditional();
  }

  function parseConditional() {
    if (at('KW', 'lambda')) return parseLambda();
    const expr = parseOr();
    if (match('KW', 'if')) {
      const test = parseOr();
      eat('KW', 'else');
      const orelse = parseConditional();
      return { type: 'IfExp', test, body: expr, orelse, line: expr.line };
    }
    return expr;
  }

  function parseLambda() {
    const tok = eat('KW', 'lambda');
    const sig = parseParams('OP', ':');
    eat('OP', ':');
    const body = parseConditional();
    return { type: 'Lambda', ...sig, body, line: tok.line };
  }

  function parseOr() {
    let left = parseAnd();
    if (!at('KW', 'or')) return left;
    const values = [left];
    while (match('KW', 'or')) values.push(parseAnd());
    return { type: 'BoolOp', op: 'or', values, line: left.line };
  }

  function parseAnd() {
    let left = parseNot();
    if (!at('KW', 'and')) return left;
    const values = [left];
    while (match('KW', 'and')) values.push(parseNot());
    return { type: 'BoolOp', op: 'and', values, line: left.line };
  }

  function parseNot() {
    if (at('KW', 'not')) {
      const tok = eat('KW', 'not');
      return { type: 'UnaryOp', op: 'not', operand: parseNot(), line: tok.line };
    }
    return parseCompare();
  }

  function parseCompare() {
    const left = parseBitOr();
    const ops = [];
    const comparators = [];
    while (true) {
      const t = peek();
      let op = null;
      if (t.type === 'OP' && (t.value === '==' || t.value === '!=' || t.value === '<' || t.value === '<=' || t.value === '>' || t.value === '>=')) {
        op = t.value;
        pos++;
      } else if (t.type === 'KW' && t.value === 'in') {
        op = 'in';
        pos++;
      } else if (t.type === 'KW' && t.value === 'not' && peek(1).type === 'KW' && peek(1).value === 'in') {
        op = 'not in';
        pos += 2;
      } else if (t.type === 'KW' && t.value === 'is') {
        pos++;
        if (match('KW', 'not')) op = 'is not';
        else op = 'is';
      } else {
        break;
      }
      ops.push(op);
      comparators.push(parseBitOr());
    }
    if (ops.length === 0) return left;
    return { type: 'Compare', left, ops, comparators, line: left.line };
  }

  function parseBitOr() {
    let left = parseBitXor();
    while (match('OP', '|')) left = { type: 'BinOp', op: '|', left, right: parseBitXor(), line: left.line };
    return left;
  }

  function parseBitXor() {
    let left = parseBitAnd();
    while (match('OP', '^')) left = { type: 'BinOp', op: '^', left, right: parseBitAnd(), line: left.line };
    return left;
  }

  function parseBitAnd() {
    let left = parseShift();
    while (match('OP', '&')) left = { type: 'BinOp', op: '&', left, right: parseShift(), line: left.line };
    return left;
  }

  function parseShift() {
    let left = parseAdd();
    while (at('OP', '<<') || at('OP', '>>')) {
      const op = eat('OP').value;
      left = { type: 'BinOp', op, left, right: parseAdd(), line: left.line };
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (at('OP', '+') || at('OP', '-')) {
      const op = eat('OP').value;
      left = { type: 'BinOp', op, left, right: parseMul(), line: left.line };
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (at('OP', '*') || at('OP', '/') || at('OP', '//') || at('OP', '%') || at('OP', '@')) {
      const op = eat('OP').value;
      left = { type: 'BinOp', op, left, right: parseUnary(), line: left.line };
    }
    return left;
  }

  function parseUnary() {
    if (at('OP', '+') || at('OP', '-') || at('OP', '~')) {
      const tok = eat('OP');
      return { type: 'UnaryOp', op: tok.value, operand: parseUnary(), line: tok.line };
    }
    return parsePow();
  }

  function parsePow() {
    const base = parsePrimary();
    if (match('OP', '**')) {
      const exp = parseUnary(); // right-associative, binds looser than unary on RHS
      return { type: 'BinOp', op: '**', left: base, right: exp, line: base.line };
    }
    return base;
  }

  function parsePrimary() {
    let node = parseAtom();
    while (true) {
      if (match('OP', '.')) {
        const attr = eat('NAME').value;
        node = { type: 'Attribute', value: node, attr, line: node.line };
      } else if (match('OP', '(')) {
        const args = [];
        const keywords = [];
        let isGenArg = false;
        while (!at('OP', ')')) {
          if (match('OP', '**')) {
            keywords.push({ arg: null, value: parseExpr() });
          } else if (match('OP', '*')) {
            args.push({ type: 'Starred', value: parseExpr(), line: peek().line });
          } else if (at('NAME') && peek(1).type === 'OP' && peek(1).value === '=') {
            const kw = eat('NAME').value;
            eat('OP', '=');
            keywords.push({ arg: kw, value: parseExpr() });
          } else {
            const e = parseExpr();
            if (at('KW', 'for')) {
              const gens = parseCompClauses();
              args.push({ type: 'GenExp', elt: e, generators: gens, line: e.line });
              isGenArg = true;
            } else {
              args.push(e);
            }
          }
          if (!match('OP', ',')) break;
        }
        eat('OP', ')');
        if (isGenArg && args.length > 1 && keywords.length > 0) {
          // valid in Python only if genexp is parenthesized, ignore strict check for simplicity
        }
        node = { type: 'Call', func: node, args, keywords, line: node.line };
      } else if (match('OP', '[')) {
        const slice = parseSubscriptSlice();
        eat('OP', ']');
        node = { type: 'Subscript', value: node, slice, line: node.line };
      } else {
        break;
      }
    }
    return node;
  }

  function parseSubscriptSlice() {
    const first = parseSingleSlice();
    if (!at('OP', ',')) return first;
    const elts = [first];
    while (match('OP', ',')) {
      if (at('OP', ']')) break;
      elts.push(parseSingleSlice());
    }
    return { type: 'Tuple', elts, line: first.line };
  }

  function parseSingleSlice() {
    let lower = null;
    let upper = null;
    let step = null;
    const line = peek().line;
    if (!at('OP', ':')) {
      lower = parseExpr();
      if (!at('OP', ':')) return lower;
    }
    eat('OP', ':');
    if (!at('OP', ':') && !at('OP', ',') && !at('OP', ']')) {
      upper = parseExpr();
    }
    if (match('OP', ':')) {
      if (!at('OP', ',') && !at('OP', ']')) {
        step = parseExpr();
      }
    }
    return { type: 'Slice', lower, upper, step, line };
  }

  function parseCompClauses() {
    const clauses = [];
    while (match('KW', 'for')) {
      const target = parseForTarget();
      eat('KW', 'in');
      const iter = parseOr();
      const ifs = [];
      while (match('KW', 'if')) {
        ifs.push(parseOr());
      }
      clauses.push({ target, iter, ifs });
    }
    return clauses;
  }

  function buildFStringNode(tok) {
    const values = [];
    for (const part of tok.parts) {
      if (part.kind === 'lit') {
        values.push({ type: 'Constant', value: part.value, line: tok.line });
      } else {
        if (part.debugText !== null) {
          values.push({ type: 'Constant', value: part.debugText, line: part.line });
        }
        let exprAst;
        try {
          const innerMod = parse(part.exprSrc);
          if (innerMod.body.length === 1 && innerMod.body[0].type === 'ExprStmt') {
            exprAst = innerMod.body[0].value;
          } else {
            synErr('f-string 안의 식이 올바르지 않아요', { line: part.line });
          }
        } catch (err) {
          if (!err.line) err.line = part.line;
          throw err;
        }
        let formatSpec = null;
        if (part.specParts && part.specParts.length > 0) {
          formatSpec = buildFStringNode({ parts: part.specParts, line: part.line });
        }
        values.push({
          type: 'FormattedValue',
          value: exprAst,
          conversion: part.conversion,
          formatSpec,
          line: part.line,
        });
      }
    }
    return { type: 'JoinedStr', values, line: tok.line };
  }

  function parseAtom() {
    const t = peek();
    if (t.type === 'INT') { pos++; return { type: 'Constant', value: t.value, line: t.line }; }
    if (t.type === 'FLOAT') { pos++; return { type: 'Constant', value: t.value, line: t.line }; }
    if (t.type === 'KW') {
      if (t.value === 'True') { pos++; return { type: 'Constant', value: true, line: t.line }; }
      if (t.value === 'False') { pos++; return { type: 'Constant', value: false, line: t.line }; }
      if (t.value === 'None') { pos++; return { type: 'Constant', value: null, line: t.line }; }
      if (t.value === 'yield') return parseYieldExpr();
    }
    if (t.type === 'OP' && t.value === '...') {
      pos++;
      return { type: 'Constant', value: { __ellipsis: true }, line: t.line };
    }
    if (t.type === 'NAME') {
      pos++;
      return { type: 'Name', id: t.value, line: t.line };
    }
    // String & adjacent implicit concatenation (including f-strings)
    if (t.type === 'STRING' || t.type === 'FSTRING') {
      const pieces = [];
      let hasF = false;
      while (at('STRING') || at('FSTRING')) {
        const s = tokens[pos++];
        if (s.type === 'FSTRING') { hasF = true; pieces.push(buildFStringNode(s)); }
        else pieces.push({ type: 'Constant', value: s.value, line: s.line });
      }
      if (!hasF) {
        return { type: 'Constant', value: pieces.map((p) => p.value).join(''), line: t.line };
      }
      const flat = [];
      for (const p of pieces) {
        if (p.type === 'JoinedStr') flat.push(...p.values);
        else flat.push(p);
      }
      return { type: 'JoinedStr', values: flat, line: t.line };
    }
    // Parenthesized expression / Tuple / GenExp
    if (match('OP', '(')) {
      if (match('OP', ')')) return { type: 'Tuple', elts: [], line: t.line };
      if (at('KW', 'yield')) {
        const y = parseYieldExpr();
        eat('OP', ')');
        return y;
      }
      const first = parseStarExpr();
      if (at('KW', 'for')) {
        const gens = parseCompClauses();
        eat('OP', ')');
        return { type: 'GenExp', elt: first, generators: gens, line: t.line };
      }
      if (match('OP', ',')) {
        const elts = [first];
        while (!at('OP', ')')) {
          elts.push(parseStarExpr());
          if (!match('OP', ',')) break;
        }
        eat('OP', ')');
        return { type: 'Tuple', elts, line: t.line };
      }
      eat('OP', ')');
      return first;
    }
    // List / ListComp
    if (match('OP', '[')) {
      if (match('OP', ']')) return { type: 'List', elts: [], line: t.line };
      const first = parseStarExpr();
      if (at('KW', 'for')) {
        const gens = parseCompClauses();
        eat('OP', ']');
        return { type: 'ListComp', elt: first, generators: gens, line: t.line };
      }
      const elts = [first];
      while (match('OP', ',')) {
        if (at('OP', ']')) break;
        elts.push(parseStarExpr());
      }
      eat('OP', ']');
      return { type: 'List', elts, line: t.line };
    }
    // Dict / DictComp / Set / SetComp
    if (match('OP', '{')) {
      if (match('OP', '}')) return { type: 'Dict', keys: [], values: [], line: t.line };
      if (match('OP', '**')) {
        const val = parseExpr();
        const keys = [null];
        const values = [val];
        while (match('OP', ',')) {
          if (at('OP', '}')) break;
          if (match('OP', '**')) {
            keys.push(null);
            values.push(parseExpr());
          } else {
            const k = parseExpr();
            eat('OP', ':');
            keys.push(k);
            values.push(parseExpr());
          }
        }
        eat('OP', '}');
        return { type: 'Dict', keys, values, line: t.line };
      }
      const first = parseStarExpr();
      if (match('OP', ':')) {
        const val = parseExpr();
        if (at('KW', 'for')) {
          const gens = parseCompClauses();
          eat('OP', '}');
          return { type: 'DictComp', key: first, value: val, generators: gens, line: t.line };
        }
        const keys = [first];
        const values = [val];
        while (match('OP', ',')) {
          if (at('OP', '}')) break;
          if (match('OP', '**')) {
            keys.push(null);
            values.push(parseExpr());
          } else {
            const k = parseExpr();
            eat('OP', ':');
            keys.push(k);
            values.push(parseExpr());
          }
        }
        eat('OP', '}');
        return { type: 'Dict', keys, values, line: t.line };
      }
      if (at('KW', 'for')) {
        const gens = parseCompClauses();
        eat('OP', '}');
        return { type: 'SetComp', elt: first, generators: gens, line: t.line };
      }
      const elts = [first];
      while (match('OP', ',')) {
        if (at('OP', '}')) break;
        elts.push(parseStarExpr());
      }
      eat('OP', '}');
      return { type: 'Set', elts, line: t.line };
    }
    synErr(`예상하지 못한 토큰이에요: '${t.value}'`, t);
  }

  return parseModule();
}

exports.parse = parse;

    },
    // [4] src/py/lexer.js
    4: function (exports, __req) {
// Indentation-aware Python 3 lexer with Unicode identifiers & full f-string tokenization

const { pyErr } = __req(5);

const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const THREE_CHAR_OPS = new Set(['//=', '**=', '>>=', '<<=', '...']);
const TWO_CHAR_OPS = new Set([
  '==', '!=', '<=', '>=', '//', '**', '<<', '>>', '->', ':=',
  '+=', '-=', '*=', '/=', '%=', '@=', '&=', '|=', '^=',
]);

function isIdentStart(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  if (code < 128) {
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
  }
  // Support Unicode letters (including Hangul, Greek, etc.)
  return /[\p{L}\p{Nl}_]/u.test(ch);
}

function isIdentCont(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  if (code < 128) {
    return (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 95
    );
  }
  return /[\p{L}\p{Nl}\p{Nd}\p{Mn}\p{Mc}_]/u.test(ch);
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isHex(ch) {
  return (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
}

function isOct(ch) {
  return ch >= '0' && ch <= '7';
}

function unescapeString(raw, isRaw, line) {
  if (isRaw) return raw;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    i++;
    if (i >= raw.length) {
      out += '\\';
      break;
    }
    const esc = raw[i];
    switch (esc) {
      case '\n': break; // line continuation
      case '\\': out += '\\'; break;
      case "'": out += "'"; break;
      case '"': out += '"'; break;
      case 'a': out += '\x07'; break;
      case 'b': out += '\b'; break;
      case 'f': out += '\f'; break;
      case 'n': out += '\n'; break;
      case 'r': out += '\r'; break;
      case 't': out += '\t'; break;
      case 'v': out += '\v'; break;
      case 'x': {
        const hex = raw.slice(i + 1, i + 3);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
          const e = pyErr('SyntaxError', 'truncated \\xXX escape');
          e.line = line;
          throw e;
        }
        out += String.fromCharCode(parseInt(hex, 16));
        i += 2;
        break;
      }
      case 'u': {
        const hex = raw.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          const e = pyErr('SyntaxError', 'truncated \\uXXXX escape');
          e.line = line;
          throw e;
        }
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
        break;
      }
      case 'U': {
        const hex = raw.slice(i + 1, i + 9);
        if (!/^[0-9a-fA-F]{8}$/.test(hex)) {
          const e = pyErr('SyntaxError', 'truncated \\UXXXXXXXX escape');
          e.line = line;
          throw e;
        }
        const cp = parseInt(hex, 16);
        if (cp > 0x10ffff) {
          const e = pyErr('SyntaxError', 'invalid unicode escape');
          e.line = line;
          throw e;
        }
        out += String.fromCodePoint(cp);
        i += 8;
        break;
      }
      default:
        if (isOct(esc)) {
          let oct = esc;
          if (i + 1 < raw.length && isOct(raw[i + 1])) { oct += raw[i + 1]; i++; }
          if (i + 1 < raw.length && isOct(raw[i + 1])) { oct += raw[i + 1]; i++; }
          out += String.fromCharCode(parseInt(oct, 8) & 0xff);
        } else {
          // Unknown escape sequence preserves backslash (Python behavior)
          out += '\\' + esc;
        }
        break;
    }
  }
  return out;
}

function parseFStringParts(raw, isRaw, startLine) {
  // Returns array of { kind: 'lit', value } | { kind: 'expr', exprSrc, debugText, conversion, specParts, line }
  const parts = [];
  let litBuf = '';
  let i = 0;
  let line = startLine;

  const flushLit = () => {
    if (litBuf.length > 0) {
      parts.push({ kind: 'lit', value: unescapeString(litBuf, isRaw, line) });
      litBuf = '';
    }
  };

  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '\n') { line++; litBuf += ch; i++; continue; }
    if (ch === '\\' && !isRaw) {
      litBuf += ch;
      if (i + 1 < raw.length) {
        if (raw[i + 1] === '\n') line++;
        litBuf += raw[i + 1];
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '{') {
      if (raw[i + 1] === '{') {
        litBuf += '{';
        i += 2;
        continue;
      }
      flushLit();
      const exprStartLine = line;
      i++; // skip '{'
      // Scan expression respecting nested (), [], {}, strings, comments
      let depth = 0;
      let exprStart = i;
      let debugEnd = -1;
      let hasDebug = false;
      let conversion = null;
      let specStart = -1;
      let specEnd = -1;

      while (i < raw.length) {
        const c = raw[i];
        if (c === '\n') { line++; i++; continue; }
        if (c === '"' || c === "'") {
          const quote = c;
          const isTriple = raw.slice(i, i + 3) === quote.repeat(3);
          i += isTriple ? 3 : 1;
          while (i < raw.length) {
            if (raw[i] === '\n') line++;
            if (raw[i] === '\\' && i + 1 < raw.length) {
              if (raw[i + 1] === '\n') line++;
              i += 2;
              continue;
            }
            if (isTriple) {
              if (raw.slice(i, i + 3) === quote.repeat(3)) { i += 3; break; }
            } else if (raw[i] === quote) {
              i++;
              break;
            }
            i++;
          }
          continue;
        }
        if (c === '#') {
          while (i < raw.length && raw[i] !== '\n') i++;
          continue;
        }
        if (c === '(' || c === '[' || c === '{') {
          depth++;
          i++;
          continue;
        }
        if (c === ')' || c === ']') {
          depth--;
          i++;
          continue;
        }
        if (depth === 0) {
          if (c === '=' && raw[i + 1] !== '=' && raw[i - 1] !== '!' && raw[i - 1] !== '<' && raw[i - 1] !== '>' && raw[i - 1] !== '=') {
            hasDebug = true;
            debugEnd = i + 1;
            const afterEq = raw.slice(i + 1);
            // Check trailing whitespace before ! : }
            let j = i + 1;
            while (j < raw.length && (raw[j] === ' ' || raw[j] === '\t' || raw[j] === '\n')) {
              if (raw[j] === '\n') line++;
              j++;
            }
            if (raw[j] === '!' || raw[j] === ':' || raw[j] === '}') {
              debugEnd = j;
              const exprRaw = raw.slice(exprStart, i);
              i = j;
              // Now parse optional !conv and :spec
              const res = parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null);
              parts.push(res);
              break;
            }
            i++;
            continue;
          }
          if (c === '!' && raw[i + 1] !== '=') {
            const exprRaw = raw.slice(exprStart, hasDebug ? debugEnd - 1 : i);
            parts.push(parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null));
            break;
          }
          if (c === ':') {
            const exprRaw = raw.slice(exprStart, hasDebug ? debugEnd - 1 : i);
            parts.push(parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null));
            break;
          }
          if (c === '}') {
            const exprRaw = raw.slice(exprStart, hasDebug ? debugEnd - 1 : i);
            parts.push(parseTail(exprRaw, hasDebug ? raw.slice(exprStart, debugEnd) : null));
            break;
          }
        } else if (c === '}') {
          depth--;
          i++;
          continue;
        }
        i++;
      }

      function parseTail(exprSrc, dbg) {
        let conv = null;
        let specParts = null;
        if (i < raw.length && raw[i] === '!') {
          i++;
          conv = raw[i];
          if (conv !== 'r' && conv !== 's' && conv !== 'a') {
            const e = pyErr('SyntaxError', `f-string: invalid conversion character '${conv}'`);
            e.line = line;
            throw e;
          }
          i++;
        }
        if (i < raw.length && raw[i] === ':') {
          i++;
          const sStart = i;
          let sd = 0;
          while (i < raw.length) {
            if (raw[i] === '\n') line++;
            if (raw[i] === '{') sd++;
            else if (raw[i] === '}') {
              if (sd === 0) break;
              sd--;
            }
            i++;
          }
          const specRaw = raw.slice(sStart, i);
          specParts = parseFStringParts(specRaw, isRaw, line);
        }
        if (raw[i] !== '}') {
          const e = pyErr('SyntaxError', "f-string: expecting '}'");
          e.line = startLine;
          throw e;
        }
        i++; // skip closing '}'
        // When debug `=` is used without explicit conversion or format spec, Python uses !r
        const trimmedExpr = exprSrc.trim();
        if (!trimmedExpr) {
          const e = pyErr('SyntaxError', 'f-string: empty expression not allowed');
          e.line = exprStartLine;
          throw e;
        }
        return {
          kind: 'expr',
          exprSrc: trimmedExpr,
          debugText: dbg,
          conversion: conv !== null ? conv : (dbg !== null && specParts === null ? 'r' : null),
          specParts,
          line: exprStartLine,
        };
      }
      continue;
    }
    if (ch === '}') {
      if (raw[i + 1] === '}') {
        litBuf += '}';
        i += 2;
        continue;
      }
      const e = pyErr('SyntaxError', "f-string: single '}' is not allowed");
      e.line = line;
      throw e;
    }
    litBuf += ch;
    i++;
  }
  flushLit();
  return parts;
}

function tokenize(source) {
  // Normalize CRLF/CR to LF
  const src = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const tokens = [];
  const indentStack = [0];
  let bracketDepth = 0;
  let i = 0;
  let line = 1;
  let col = 1;
  let atLineStart = true;

  const push = (type, value, l = line, c = col, extra = null) => {
    const tok = extra ? { type, value, line: l, col: c, ...extra } : { type, value, line: l, col: c };
    tokens.push(tok);
  };

  const makeSyntaxErr = (msg, l = line) => {
    const e = pyErr('SyntaxError', msg);
    e.line = l;
    return e;
  };
  const makeIndentErr = (msg, l = line) => {
    const e = pyErr('IndentationError', msg);
    e.line = l;
    return e;
  };

  while (i < src.length) {
    // Handle indentation at logical line start
    if (atLineStart && bracketDepth === 0) {
      let indent = 0;
      let startI = i;
      while (i < src.length && (src[i] === ' ' || src[i] === '\t' || src[i] === '\f')) {
        if (src[i] === ' ') indent += 1;
        else if (src[i] === '\t') indent += 8 - (indent % 8);
        i++;
      }
      col = i - startI + 1;
      // Blank line or comment-only line
      if (i >= src.length || src[i] === '\n') {
        if (i < src.length && src[i] === '\n') { i++; line++; col = 1; }
        continue;
      }
      if (src[i] === '#') {
        while (i < src.length && src[i] !== '\n') i++;
        if (i < src.length && src[i] === '\n') { i++; line++; col = 1; }
        continue;
      }
      atLineStart = false;
      const top = indentStack[indentStack.length - 1];
      if (indent > top) {
        indentStack.push(indent);
        push('INDENT', indent, line, 1);
      } else if (indent < top) {
        while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          push('DEDENT', indent, line, 1);
        }
        if (indent !== indentStack[indentStack.length - 1]) {
          throw makeIndentErr('unindent does not match any outer indentation level', line);
        }
      }
    }

    const ch = src[i];

    // Whitespace inside line
    if (ch === ' ' || ch === '\t' || ch === '\f') {
      i++;
      col++;
      continue;
    }

    // Explicit line continuation
    if (ch === '\\') {
      if (src[i + 1] === '\n') {
        i += 2;
        line++;
        col = 1;
        continue;
      }
      throw makeSyntaxErr('unexpected character after line continuation character', line);
    }

    // Comment
    if (ch === '#') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }

    // Newline
    if (ch === '\n') {
      i++;
      if (bracketDepth === 0 && !atLineStart) {
        push('NEWLINE', '\n', line, col);
        atLineStart = true;
      }
      line++;
      col = 1;
      continue;
    }

    // String prefix check: r, u, f, b (combinations up to 2 chars)
    let isStrStart = false;
    let prefix = '';
    if (ch === '"' || ch === "'") {
      isStrStart = true;
    } else if ('rRuUfFbB'.includes(ch)) {
      if (src[i + 1] === '"' || src[i + 1] === "'") {
        prefix = ch.toLowerCase();
        isStrStart = true;
      } else if ('rRuUfFbB'.includes(src[i + 1]) && (src[i + 2] === '"' || src[i + 2] === "'")) {
        prefix = (ch + src[i + 1]).toLowerCase();
        isStrStart = true;
      }
    }

    if (isStrStart) {
      const startLine = line;
      const startCol = col;
      i += prefix.length;
      col += prefix.length;
      const quote = src[i];
      const isTriple = src.slice(i, i + 3) === quote.repeat(3);
      i += isTriple ? 3 : 1;
      col += isTriple ? 3 : 1;
      const contentStart = i;
      let closed = false;
      while (i < src.length) {
        const c = src[i];
        if (c === '\\') {
          if (i + 1 < src.length) {
            if (src[i + 1] === '\n') { line++; col = 1; } else { col += 2; }
            i += 2;
            continue;
          }
          i++;
          continue;
        }
        if (c === '\n') {
          if (!isTriple) {
            throw makeSyntaxErr('unterminated string literal', startLine);
          }
          line++;
          col = 1;
          i++;
          continue;
        }
        if (isTriple) {
          if (src.slice(i, i + 3) === quote.repeat(3)) {
            const raw = src.slice(contentStart, i);
            i += 3;
            col += 3;
            closed = true;
            emitString(raw, prefix, startLine, startCol);
            break;
          }
        } else if (c === quote) {
          const raw = src.slice(contentStart, i);
          i++;
          col++;
          closed = true;
          emitString(raw, prefix, startLine, startCol);
          break;
        }
        i++;
        col++;
      }
      if (!closed) {
        throw makeSyntaxErr('unterminated string literal', startLine);
      }
      continue;
    }

    function emitString(raw, pfx, sLine, sCol) {
      const isRaw = pfx.includes('r');
      const isF = pfx.includes('f');
      if (isF) {
        const parts = parseFStringParts(raw, isRaw, sLine);
        push('FSTRING', raw, sLine, sCol, { parts });
      } else {
        push('STRING', unescapeString(raw, isRaw, sLine), sLine, sCol);
      }
    }

    // Number literal
    if (isDigit(ch) || (ch === '.' && isDigit(src[i + 1]))) {
      const startI = i;
      const startCol = col;
      if (ch === '0' && i + 1 < src.length && 'xXoObB'.includes(src[i + 1])) {
        const kind = src[i + 1].toLowerCase();
        i += 2;
        col += 2;
        const checker = kind === 'x' ? isHex : kind === 'o' ? isOct : (c) => c === '0' || c === '1';
        while (i < src.length && (checker(src[i]) || src[i] === '_')) { i++; col++; }
        const text = src.slice(startI, i).replaceAll('_', '');
        push('INT', BigInt(text), line, startCol);
        continue;
      }
      let isFloat = false;
      while (i < src.length && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
      if (i < src.length && src[i] === '.') {
        isFloat = true;
        i++; col++;
        while (i < src.length && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
      }
      if (i < src.length && (src[i] === 'e' || src[i] === 'E')) {
        isFloat = true;
        i++; col++;
        if (i < src.length && (src[i] === '+' || src[i] === '-')) { i++; col++; }
        if (i >= src.length || !isDigit(src[i])) {
          throw makeSyntaxErr('invalid decimal literal', line);
        }
        while (i < src.length && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
      }
      const text = src.slice(startI, i).replaceAll('_', '');
      if (isFloat) {
        push('FLOAT', parseFloat(text), line, startCol);
      } else {
        push('INT', BigInt(text), line, startCol);
      }
      continue;
    }

    // Identifier / Keyword
    if (isIdentStart(ch)) {
      const startCol = col;
      let word = '';
      while (i < src.length) {
        const cp = src.codePointAt(i);
        const char = String.fromCodePoint(cp);
        if (!isIdentCont(char)) break;
        word += char;
        i += char.length;
        col += 1;
      }
      if (KEYWORDS.has(word)) {
        push('KW', word, line, startCol);
      } else {
        push('NAME', word, line, startCol);
      }
      continue;
    }

    // Operators & Delimiters
    const startCol = col;
    const three = src.slice(i, i + 3);
    if (THREE_CHAR_OPS.has(three)) {
      push('OP', three, line, startCol);
      i += 3;
      col += 3;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      push('OP', two, line, startCol);
      i += 2;
      col += 2;
      continue;
    }
    if ('+-*/%@&|^~<>=()[]{},:.;'.includes(ch)) {
      if (ch === '(' || ch === '[' || ch === '{') bracketDepth++;
      else if (ch === ')' || ch === ']' || ch === '}') bracketDepth = Math.max(0, bracketDepth - 1);
      push('OP', ch, line, startCol);
      i++;
      col++;
      continue;
    }

    throw makeSyntaxErr(`invalid character '${ch}'`, line);
  }

  // Terminate last logical line cleanly
  if (!atLineStart) {
    push('NEWLINE', '\n', line, col);
  }
  while (indentStack.length > 1) {
    indentStack.pop();
    push('DEDENT', indentStack[indentStack.length - 1], line, 1);
  }
  push('EOF', '', line, col);
  return tokens;
}

exports.tokenize = tokenize;
exports.KEYWORDS = KEYWORDS;

    },
    // [5] src/py/bigint_ops.js
    5: function (exports, __req) {
// Exact Python BigInt / numeric operations

const { floatToExactBinary } = __req(6);

function pyErr(pyType, message) {
  const err = new Error(message);
  err.pyType = pyType;
  return err;
}

function pyFloorDivBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'division by zero');
  const q = a / b;
  const r = a % b;
  if (r !== 0n && (r > 0n) !== (b > 0n)) {
    return q - 1n;
  }
  return q;
}

function pyModBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'modulo by zero');
  const r = a % b;
  if (r !== 0n && (r > 0n) !== (b > 0n)) {
    return r + b;
  }
  return r;
}

function pyDivmodBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'division by zero');
  let q = a / b;
  let r = a % b;
  if (r !== 0n && (r > 0n) !== (b > 0n)) {
    q -= 1n;
    r += b;
  }
  return [q, r];
}

function pyDivmodFloat(vx, wx) {
  if (wx === 0) throw pyErr('ZeroDivisionError', 'float divmod()');
  let mod = vx % wx;
  let div = (vx - mod) / wx;
  if (mod !== 0) {
    if ((wx < 0) !== (mod < 0)) {
      mod += wx;
      div -= 1.0;
    }
  } else {
    mod = wx < 0 ? -0.0 : 0.0;
  }
  let floordiv;
  if (div !== 0) {
    floordiv = Math.floor(div);
    if (div - floordiv > 0.5) floordiv += 1.0;
  } else {
    floordiv = (vx / wx) < 0 ? -0.0 : 0.0;
  }
  return [floordiv, mod];
}

function pyFloorDivFloat(a, b) {
  if (b === 0) throw pyErr('ZeroDivisionError', 'float floor division by zero');
  return pyDivmodFloat(a, b)[0];
}

function pyModFloat(a, b) {
  if (b === 0) throw pyErr('ZeroDivisionError', 'float modulo');
  return pyDivmodFloat(a, b)[1];
}

function bigIntToFloat(n) {
  // Fast path
  if (n >= -9007199254740991n && n <= 9007199254740991n) {
    return Number(n);
  }
  const f = Number(n);
  if (!Number.isFinite(f)) {
    throw pyErr('OverflowError', 'int too large to convert to float');
  }
  return f;
}

function pyTrueDivBig(a, b) {
  if (b === 0n) throw pyErr('ZeroDivisionError', 'division by zero');
  // Accurate true division for arbitrarily large BigInts whose quotient fits in float
  const neg = (a < 0n) !== (b < 0n);
  const aa = a < 0n ? -a : a;
  const bb = b < 0n ? -b : b;
  if (aa === 0n) return neg ? -0.0 : 0.0;

  const fa = Number(aa);
  const fb = Number(bb);
  if (Number.isFinite(fa) && Number.isFinite(fb)) {
    // Wait: if aa or bb > 2^53, Number() could round slightly differently from exact quotient.
    // For values within 2^53, IEEE-754 division is exact!
    if (aa <= 9007199254740992n && bb <= 9007199254740992n) {
      return neg ? -(fa / fb) : (fa / fb);
    }
  }
  // Exact binary shift scaling to 56 bits of precision + round-to-even bit
  const la = aa.toString(2).length;
  const lb = bb.toString(2).length;
  const shift = 56 - (la - lb);
  let num = shift >= 0 ? (aa << BigInt(shift)) : aa;
  let den = shift >= 0 ? bb : (bb << BigInt(-shift));
  let q = num / den;
  const r = num % den;
  if (r !== 0n) q |= 1n; // sticky bit for correct rounding
  const res = Number(q) * Math.pow(2, -shift);
  if (!Number.isFinite(res)) {
    throw pyErr('OverflowError', 'integer division result too large for a float');
  }
  return neg ? -res : res;
}

function modInverse(a, m) {
  let [oldR, r] = [pyModBig(a, m), m];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) {
    throw pyErr('ValueError', 'base is not invertible for the given modulus');
  }
  return pyModBig(oldS, m);
}

function pyPowBigMod(base, exp, mod) {
  if (mod === 0n) throw pyErr('ValueError', 'pow() 3rd argument cannot be 0');
  const negMod = mod < 0n;
  const absMod = negMod ? -mod : mod;
  if (absMod === 1n) return 0n;
  let b = base;
  let e = exp;
  if (e < 0n) {
    b = modInverse(b, absMod);
    e = -e;
  }
  b = pyModBig(b, absMod);
  let res = 1n;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % absMod;
    e >>= 1n;
    b = (b * b) % absMod;
  }
  if (negMod && res !== 0n) res -= absMod;
  return res;
}

function pyPowBig(a, b) {
  if (b < 0n) {
    const fa = bigIntToFloat(a);
    const fb = bigIntToFloat(b);
    if (fa === 0) throw pyErr('ZeroDivisionError', '0.0 cannot be raised to a negative power');
    return Math.pow(fa, fb);
  }
  if (b > 100000n && a !== 0n && a !== 1n && a !== -1n) {
    throw pyErr('OverflowError', 'Exponent too large for educational VM');
  }
  return a ** b;
}

/**
 * Convert an IEEE-754 float to exact BigInt if it represents an exact integer, else null.
 */
function floatToExactBigInt(x) {
  if (!Number.isFinite(x) || !Number.isInteger(x)) return null;
  if (x === 0) return 0n;
  if (x >= -9007199254740992 && x <= 9007199254740992) {
    return BigInt(x);
  }
  const { sign, mant, exp2 } = floatToExactBinary(x);
  if (exp2 >= 0) {
    const v = mant << BigInt(exp2);
    return sign ? -v : v;
  }
  const shift = BigInt(-exp2);
  const v = mant >> shift;
  return sign ? -v : v;
}

function pyCompareBigFloat(bi, fl) {
  if (Number.isNaN(fl)) return null; // unordered
  if (!Number.isFinite(fl)) return fl > 0 ? -1 : 1;
  const { sign, mant, exp2 } = floatToExactBinary(fl);
  if (mant === 0n) return bi === 0n ? 0 : (bi > 0n ? 1 : -1);
  if (bi === 0n) return sign ? 1 : -1;
  if ((bi < 0n) !== sign) return sign ? 1 : -1;
  let flNum = mant;
  let biScaled = bi < 0n ? -bi : bi;
  if (exp2 >= 0) {
    flNum = mant << BigInt(exp2);
  } else {
    biScaled = biScaled << BigInt(-exp2);
  }
  if (biScaled === flNum) return 0;
  const absCmp = biScaled < flNum ? -1 : 1;
  return sign ? -absCmp : absCmp;
}

function parsePyInt(str, base = 10) {
  let s = str.trim().replaceAll('_', '');
  if (!s) throw pyErr('ValueError', `invalid literal for int() with base ${base}: '${str}'`);
  let sign = 1n;
  if (s[0] === '+' || s[0] === '-') {
    if (s[0] === '-') sign = -1n;
    s = s.slice(1);
  }
  if (base === 0) {
    if (s.startsWith('0x') || s.startsWith('0X')) { base = 16; s = s.slice(2); }
    else if (s.startsWith('0o') || s.startsWith('0O')) { base = 8; s = s.slice(2); }
    else if (s.startsWith('0b') || s.startsWith('0B')) { base = 2; s = s.slice(2); }
    else {
      if (s.length > 1 && s[0] === '0') {
        throw pyErr('ValueError', `invalid literal for int() with base 0: '${str}'`);
      }
      base = 10;
    }
  } else {
    if (base < 2 || base > 36) throw pyErr('ValueError', 'int() base must be >= 2 and <= 36, or 0');
    if (base === 16 && (s.startsWith('0x') || s.startsWith('0X'))) s = s.slice(2);
    else if (base === 8 && (s.startsWith('0o') || s.startsWith('0O'))) s = s.slice(2);
    else if (base === 2 && (s.startsWith('0b') || s.startsWith('0B'))) s = s.slice(2);
  }
  if (!s) throw pyErr('ValueError', `invalid literal for int() with base ${base}: '${str}'`);
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  const b = BigInt(base);
  let res = 0n;
  const lower = s.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    const d = alphabet.indexOf(lower[i]);
    if (d < 0 || d >= base) {
      throw pyErr('ValueError', `invalid literal for int() with base ${base}: '${str}'`);
    }
    res = res * b + BigInt(d);
  }
  return sign * res;
}

exports.pyErr = pyErr;
exports.pyFloorDivBig = pyFloorDivBig;
exports.pyModBig = pyModBig;
exports.pyDivmodBig = pyDivmodBig;
exports.pyDivmodFloat = pyDivmodFloat;
exports.pyFloorDivFloat = pyFloorDivFloat;
exports.pyModFloat = pyModFloat;
exports.bigIntToFloat = bigIntToFloat;
exports.pyTrueDivBig = pyTrueDivBig;
exports.pyPowBigMod = pyPowBigMod;
exports.pyPowBig = pyPowBig;
exports.floatToExactBigInt = floatToExactBigInt;
exports.pyCompareBigFloat = pyCompareBigFloat;
exports.parsePyInt = parsePyInt;

    },
    // [6] src/py/float_fmt.js
    6: function (exports, __req) {
// Exact CPython-compatible float formatting, banker's rounding, and Format Spec mini-language

const _f64Buf = new ArrayBuffer(8);
const _f64View = new DataView(_f64Buf);

/**
 * Exact CPython float repr/str matching PyOS_double_to_string(..., 'r', 0, Py_DTSF_ADD_DOT_0)
 */
function pyFloatStr(x) {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x < 0 ? '-inf' : 'inf';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';

  const neg = x < 0;
  const ax = neg ? -x : x;
  const sign = neg ? '-' : '';

  // JS toString() produces shortest round-trip significant digits.
  const raw = ax.toString();
  let digits = '';
  let exp10 = 0;

  const eIdx = raw.indexOf('e');
  let mantStr = raw;
  if (eIdx !== -1) {
    mantStr = raw.slice(0, eIdx);
    exp10 = parseInt(raw.slice(eIdx + 1), 10);
  }
  const dotIdx = mantStr.indexOf('.');
  if (dotIdx !== -1) {
    const intPart = mantStr.slice(0, dotIdx);
    const fracPart = mantStr.slice(dotIdx + 1);
    const combined = intPart + fracPart;
    exp10 += intPart.length - 1;
    // Strip leading zeros (for numbers like 0.000123)
    let firstNonZero = 0;
    while (firstNonZero < combined.length && combined[firstNonZero] === '0') {
      firstNonZero++;
      exp10--;
    }
    digits = combined.slice(firstNonZero);
  } else {
    exp10 += mantStr.length - 1;
    digits = mantStr;
  }
  // Strip trailing zeros
  while (digits.length > 1 && digits[digits.length - 1] === '0') {
    digits = digits.slice(0, -1);
  }

  // CPython switches to scientific notation for exp < -4 or exp >= 16
  if (exp10 < -4 || exp10 >= 16) {
    const expSign = exp10 >= 0 ? '+' : '-';
    const absExp = Math.abs(exp10).toString().padStart(2, '0');
    if (digits.length === 1) {
      return `${sign}${digits}e${expSign}${absExp}`;
    }
    return `${sign}${digits[0]}.${digits.slice(1)}e${expSign}${absExp}`;
  }

  // Fixed-point format with '.0' if no fractional part
  if (exp10 >= 0) {
    const intLen = exp10 + 1;
    if (digits.length <= intLen) {
      return `${sign}${digits}${'0'.repeat(intLen - digits.length)}.0`;
    }
    return `${sign}${digits.slice(0, intLen)}.${digits.slice(intLen)}`;
  }
  // exp10 in [-4, -1]
  return `${sign}0.${'0'.repeat(-exp10 - 1)}${digits}`;
}

/**
 * Extract exact IEEE-754 double into { sign, mant: BigInt, exp2: number }
 * such that x = (-1)^sign * mant * 2^exp2 (for finite nonzero x).
 */
function floatToExactBinary(x) {
  _f64View.setFloat64(0, x, false);
  const hi = _f64View.getUint32(0, false);
  const lo = _f64View.getUint32(4, false);
  const sign = (hi >>> 31) !== 0;
  const rawExp = (hi >>> 20) & 0x7ff;
  const rawMantHi = hi & 0xfffff;
  let mant = (BigInt(rawMantHi) << 32n) | BigInt(lo);
  if (rawExp === 0) {
    if (mant === 0n) return { sign, mant: 0n, exp2: 0 };
    return { sign, mant, exp2: -1074 };
  }
  mant |= 1n << 52n;
  return { sign, mant, exp2: rawExp - 1023 - 52 };
}

/**
 * Exact decimal representation of a finite IEEE-754 double as integer * 10^(-scale),
 * with scale >= 0 (minimal scale? actually exact mant * 5^(-exp2) when exp2 < 0).
 */
function exactFloatToDecimal(x) {
  const { sign, mant, exp2 } = floatToExactBinary(x);
  if (mant === 0n) return { sign, num: 0n, scale: 0 };
  if (exp2 >= 0) {
    return { sign, num: mant << BigInt(exp2), scale: 0 };
  }
  const s = -exp2;
  // mant / 2^s = (mant * 5^s) / 10^s
  return { sign, num: mant * (5n ** BigInt(s)), scale: s };
}

/**
 * Divide positive BigInt num by pos BigInt den with round-half-to-even.
 */
function divRoundHalfEven(num, den) {
  let q = num / den;
  const r = num % den;
  const twice = r << 1n;
  if (twice > den || (twice === den && (q & 1n) === 1n)) {
    q += 1n;
  }
  return q;
}

/**
 * Exact round-half-to-even for Python's round(x, ndigits).
 * Returns BigInt when ndigits is null/undefined, float when float & ndigits is int,
 * BigInt when int & ndigits is int.
 */
function pyRoundNumber(val, ndigits) {
  const isInt = typeof val === 'bigint';
  if (ndigits === null || ndigits === undefined) {
    if (isInt) return val;
    if (Number.isNaN(val)) {
      const e = new Error('cannot convert float NaN to integer');
      e.pyType = 'ValueError';
      throw e;
    }
    if (!Number.isFinite(val)) {
      const e = new Error('cannot convert float infinity to integer');
      e.pyType = 'OverflowError';
      throw e;
    }
    const { sign, num, scale } = exactFloatToDecimal(val);
    if (num === 0n) return 0n;
    const den = 10n ** BigInt(scale);
    const q = divRoundHalfEven(num, den);
    return sign ? -q : q;
  }

  // ndigits is BigInt
  if (isInt) {
    if (ndigits >= 0n) return val;
    const k = -ndigits;
    if (k > 10000n) return 0n;
    const neg = val < 0n;
    const abs = neg ? -val : val;
    const factor = 10n ** k;
    const q = divRoundHalfEven(abs, factor) * factor;
    return neg ? -q : q;
  }

  // float with ndigits
  if (!Number.isFinite(val) || val === 0) return val;
  const n = Number(ndigits);
  if (n > 325) return val;
  if (n < -325) return val < 0 ? -0.0 : 0.0;

  const { sign, num, scale } = exactFloatToDecimal(val);
  let roundedInt;
  if (n >= 0) {
    if (n >= scale) {
      return val;
    }
    const diff = BigInt(scale - n);
    roundedInt = divRoundHalfEven(num, 10n ** diff);
    if (roundedInt === 0n) return sign ? -0.0 : 0.0;
    const s = roundedInt.toString();
    const res = parseFloat((sign ? '-' : '') + s + 'e-' + n);
    return res;
  } else {
    const diff = BigInt(scale + (-n));
    roundedInt = divRoundHalfEven(num, 10n ** diff);
    if (roundedInt === 0n) return sign ? -0.0 : 0.0;
    const s = roundedInt.toString();
    const res = parseFloat((sign ? '-' : '') + s + 'e' + (-n));
    if (!Number.isFinite(res)) return sign ? -Infinity : Infinity;
    return res;
  }
}

/**
 * Format an exact finite double as fixed-point string with exactly `prec` digits after decimal point
 * using round-half-to-even.
 */
function formatFloatFixed(x, prec) {
  const { sign, num, scale } = exactFloatToDecimal(x);
  let intDigits;
  let fracDigits;
  if (prec >= scale) {
    const s = num.toString();
    if (scale === 0) {
      intDigits = s;
      fracDigits = '0'.repeat(prec);
    } else if (s.length <= scale) {
      intDigits = '0';
      fracDigits = '0'.repeat(scale - s.length) + s + '0'.repeat(prec - scale);
    } else {
      const split = s.length - scale;
      intDigits = s.slice(0, split);
      fracDigits = s.slice(split) + '0'.repeat(prec - scale);
    }
  } else {
    const diff = BigInt(scale - prec);
    const rounded = divRoundHalfEven(num, 10n ** diff);
    const s = rounded.toString();
    if (prec === 0) {
      intDigits = s;
      fracDigits = '';
    } else if (s.length <= prec) {
      intDigits = '0';
      fracDigits = '0'.repeat(prec - s.length) + s;
    } else {
      const split = s.length - prec;
      intDigits = s.slice(0, split);
      fracDigits = s.slice(split);
    }
  }
  return { sign, intDigits, fracDigits };
}

/**
 * Format exact finite double as scientific string with `prec` digits after decimal point.
 */
function formatFloatSci(x, prec) {
  const { sign, num, scale } = exactFloatToDecimal(x);
  if (num === 0n) {
    return { sign, lead: '0', frac: '0'.repeat(prec), exp: 0 };
  }
  const s = num.toString();
  let exp = s.length - 1 - scale;
  let digits;
  const targetLen = prec + 1;
  if (s.length > targetLen) {
    const diff = BigInt(s.length - targetLen);
    const rounded = divRoundHalfEven(num, 10n ** diff);
    digits = rounded.toString();
    if (digits.length > targetLen) {
      digits = digits.slice(0, targetLen);
      exp += 1;
    }
  } else {
    digits = s + '0'.repeat(targetLen - s.length);
  }
  return { sign, lead: digits[0], frac: digits.slice(1), exp };
}

function addGrouping(intStr, sep) {
  if (!sep || intStr.length <= 3) return intStr;
  let out = '';
  let count = 0;
  for (let i = intStr.length - 1; i >= 0; i--) {
    if (count === 3) {
      out = sep + out;
      count = 0;
    }
    out = intStr[i] + out;
    count++;
  }
  return out;
}

function addZeroGrouping(intStr, sep, width) {
  if (!sep) return intStr.padStart(width, '0');
  let res = intStr;
  while (res.length < width) {
    // Only add digit if adding group sep won't overshoot improperly
    const remaining = width - res.length;
    const rawDigits = res.replaceAll(sep, '');
    if (rawDigits.length > 0 && rawDigits.length % 3 === 0 && remaining >= 2) {
      res = sep + res;
    } else {
      res = '0' + res;
    }
  }
  return res;
}

function parseFormatSpec(spec) {
  // [[fill]align][sign][z][#][0][width][grouping_option][.precision][type]
  const re = /^(?:(.)?([<>=^]))?([+\- ])?(z)?(#)?(0)?(\d+)?([_,])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/;
  const m = re.exec(spec);
  if (!m) {
    const e = new Error(`Invalid format specifier '${spec}'`);
    e.pyType = 'ValueError';
    throw e;
  }
  return {
    fill: m[1] || '',
    align: m[2] || '',
    sign: m[3] || '-',
    z: !!m[4],
    alt: !!m[5],
    zero: !!m[6],
    width: m[7] ? parseInt(m[7], 10) : 0,
    grouping: m[8] || '',
    precision: m[9] !== undefined ? parseInt(m[9], 10) : null,
    type: m[10] || '',
  };
}

function applyAlignment(signStr, body, spec, defaultAlign) {
  const fill = spec.fill || (spec.zero && !spec.align ? '0' : ' ');
  const align = spec.align || (spec.zero ? '=' : defaultAlign);
  const totalLen = signStr.length + body.length;
  const padLen = Math.max(0, spec.width - totalLen);
  if (padLen === 0) return signStr + body;
  if (align === '<') return signStr + body + fill.repeat(padLen);
  if (align === '>') return fill.repeat(padLen) + signStr + body;
  if (align === '=') return signStr + fill.repeat(padLen) + body;
  if (align === '^') {
    const left = Math.floor(padLen / 2);
    const right = padLen - left;
    return fill.repeat(left) + signStr + body + fill.repeat(right);
  }
  return signStr + body;
}

function pyFormatStr(str, specStr) {
  if (!specStr) return str;
  const spec = parseFormatSpec(specStr);
  if (spec.type && spec.type !== 's') {
    const e = new Error(`Unknown format code '${spec.type}' for object of type 'str'`);
    e.pyType = 'ValueError';
    throw e;
  }
  let out = str;
  if (spec.precision !== null) {
    // Slice by unicode code points
    const cps = Array.from(out);
    if (cps.length > spec.precision) out = cps.slice(0, spec.precision).join('');
  }
  return applyAlignment('', out, { ...spec, zero: false }, '<');
}

function pyFormatInt(val, specStr) {
  if (!specStr) return val.toString();
  const spec = parseFormatSpec(specStr);
  if (spec.precision !== null) {
    const e = new Error(`Precision not allowed in integer format specifier`);
    e.pyType = 'ValueError';
    throw e;
  }
  const type = spec.type || 'd';
  if ('eEfFgG%'.includes(type)) {
    const f = Number(val);
    if (!Number.isFinite(f)) {
      const e = new Error('int too large to convert to float');
      e.pyType = 'OverflowError';
      throw e;
    }
    return pyFormatFloat(f, specStr);
  }
  const neg = val < 0n;
  const abs = neg ? -val : val;
  let prefix = '';
  let digits = '';
  if (type === 'c') {
    if (val < 0n || val > 0x10ffffn) {
      const e = new Error('%c arg not in range(0x110000)');
      e.pyType = 'OverflowError';
      throw e;
    }
    return applyAlignment('', String.fromCodePoint(Number(val)), { ...spec, zero: false }, '>');
  } else if (type === 'd' || type === 'n') {
    digits = abs.toString(10);
  } else if (type === 'b') {
    digits = abs.toString(2);
    if (spec.alt) prefix = '0b';
  } else if (type === 'o') {
    digits = abs.toString(8);
    if (spec.alt) prefix = '0o';
  } else if (type === 'x' || type === 'X') {
    digits = abs.toString(16);
    if (type === 'X') digits = digits.toUpperCase();
    if (spec.alt) prefix = type === 'X' ? '0X' : '0x';
  } else {
    const e = new Error(`Unknown format code '${type}' for object of type 'int'`);
    e.pyType = 'ValueError';
    throw e;
  }

  let signStr = '';
  if (neg) signStr = '-';
  else if (spec.sign === '+') signStr = '+';
  else if (spec.sign === ' ') signStr = ' ';
  signStr += prefix;

  if (spec.grouping) {
    const groupSize = (type === 'd' || type === 'n') ? 3 : 4;
    const sep = spec.grouping;
    const addG = (s) => {
      if (s.length <= groupSize) return s;
      let o = '';
      let c = 0;
      for (let i = s.length - 1; i >= 0; i--) {
        if (c === groupSize) { o = sep + o; c = 0; }
        o = s[i] + o;
        c++;
      }
      return o;
    };
    if (spec.zero && !spec.align && spec.width > signStr.length + addG(digits).length) {
      let target = spec.width - signStr.length;
      let res = addG(digits);
      while (res.length < target) {
        const raw = res.replaceAll(sep, '');
        if (raw.length % groupSize === 0 && target - res.length >= 2) {
          res = sep + res;
        } else {
          res = '0' + res;
        }
      }
      return signStr + res;
    }
    digits = addG(digits);
  }
  return applyAlignment(signStr, digits, spec, '>');
}

function pyFormatFloat(val, specStr) {
  if (!specStr) return pyFloatStr(val);
  const spec = parseFormatSpec(specStr);
  const type = spec.type || '';
  if ('bcdoxX'.includes(type) && type !== '') {
    const e = new Error(`Unknown format code '${type}' for object of type 'float'`);
    e.pyType = 'ValueError';
    throw e;
  }
  let x = val;
  if (type === '%') x = val * 100;
  let isNeg = x < 0 || Object.is(x, -0);
  if (spec.z && x === 0) {
    isNeg = false;
    x = 0;
  }
  const upper = type === 'E' || type === 'F' || type === 'G';

  let signStr = '';
  if (Number.isNaN(x)) {
    signStr = spec.sign === '+' ? '+' : (spec.sign === ' ' ? ' ' : '');
    return applyAlignment(signStr, upper ? 'NAN' : 'nan', { ...spec, zero: false }, '>');
  }
  if (isNeg) signStr = '-';
  else if (spec.sign === '+') signStr = '+';
  else if (spec.sign === ' ') signStr = ' ';

  if (!Number.isFinite(x)) {
    return applyAlignment(signStr, upper ? 'INF' : 'inf', { ...spec, zero: false }, '>');
  }

  let body = '';
  const prec = spec.precision !== null ? spec.precision : 6;

  if (type === '' && spec.precision === null) {
    // Default float presentation (like str(float))
    let s = pyFloatStr(Math.abs(x));
    const eIdx = s.indexOf('e');
    if (eIdx !== -1) {
      let intPart = s.slice(0, eIdx);
      const expPart = s.slice(eIdx);
      if (spec.alt && !intPart.includes('.')) intPart += '.';
      body = intPart + expPart;
    } else {
      const dot = s.indexOf('.');
      const ip = dot === -1 ? s : s.slice(0, dot);
      const fp = dot === -1 ? '' : s.slice(dot + 1);
      body = (spec.grouping ? addGrouping(ip, spec.grouping) : ip) + (dot !== -1 ? '.' + fp : (spec.alt ? '.' : ''));
    }
  } else if (type === 'f' || type === 'F' || type === '%') {
    const { intDigits, fracDigits } = formatFloatFixed(Math.abs(x), prec);
    const ip = spec.grouping ? addGrouping(intDigits, spec.grouping) : intDigits;
    body = ip + (prec > 0 || spec.alt ? '.' + fracDigits : '') + (type === '%' ? '%' : '');
  } else if (type === 'e' || type === 'E') {
    const { lead, frac, exp } = formatFloatSci(Math.abs(x), prec);
    const expSign = exp >= 0 ? '+' : '-';
    const expDigits = Math.abs(exp).toString().padStart(2, '0');
    body = lead + (prec > 0 || spec.alt ? '.' + frac : '') + (upper ? 'E' : 'e') + expSign + expDigits;
  } else {
    // g, G, n, or '' with explicit precision
    const p = spec.precision !== null ? Math.max(1, spec.precision) : 6;
    const { lead, frac, exp } = formatFloatSci(Math.abs(x), p - 1);
    if (exp >= -4 && exp < p) {
      const fixedPrec = Math.max(0, p - 1 - exp);
      const { intDigits, fracDigits } = formatFloatFixed(Math.abs(x), fixedPrec);
      let fp = fracDigits;
      if (!spec.alt) fp = fp.replace(/0+$/, '');
      const ip = spec.grouping ? addGrouping(intDigits, spec.grouping) : intDigits;
      body = ip + (fp.length > 0 || spec.alt ? '.' + fp : '');
    } else {
      let fp = frac;
      if (!spec.alt) fp = fp.replace(/0+$/, '');
      const expSign = exp >= 0 ? '+' : '-';
      const expDigits = Math.abs(exp).toString().padStart(2, '0');
      body = lead + (fp.length > 0 || spec.alt ? '.' + fp : '') + (upper ? 'E' : 'e') + expSign + expDigits;
    }
  }

  if (spec.grouping && spec.zero && !spec.align && !body.includes('e') && !body.includes('E')) {
    const dot = body.indexOf('.');
    const rawInt = (dot === -1 ? body : body.slice(0, dot)).replaceAll(spec.grouping, '');
    const rest = dot === -1 ? '' : body.slice(dot);
    const target = Math.max(0, spec.width - signStr.length - rest.length);
    const paddedInt = addZeroGrouping(rawInt, spec.grouping, target);
    return signStr + paddedInt + rest;
  }
  return applyAlignment(signStr, body, spec, '>');
}

exports.pyFloatStr = pyFloatStr;
exports.floatToExactBinary = floatToExactBinary;
exports.divRoundHalfEven = divRoundHalfEven;
exports.pyRoundNumber = pyRoundNumber;
exports.pyFormatStr = pyFormatStr;
exports.pyFormatInt = pyFormatInt;
exports.pyFormatFloat = pyFormatFloat;

    },
    // [7] src/py/compiler.js
    7: function (exports, __req) {
// Python AST -> Flat Bytecode Compiler with exact Python 3 lexical scoping, cells, generators, classes & try/finally

const { pyErr } = __req(5);

const OP = {
  LOAD_CONST: 'LOAD_CONST',
  POP_TOP: 'POP_TOP',
  DUP_TOP: 'DUP_TOP',
  DUP_TOP_TWO: 'DUP_TOP_TWO',
  ROT_TWO: 'ROT_TWO',
  ROT_THREE: 'ROT_THREE',

  LOAD_FAST: 'LOAD_FAST',
  STORE_FAST: 'STORE_FAST',
  DELETE_FAST: 'DELETE_FAST',
  LOAD_DEREF: 'LOAD_DEREF',
  STORE_DEREF: 'STORE_DEREF',
  DELETE_DEREF: 'DELETE_DEREF',
  LOAD_GLOBAL: 'LOAD_GLOBAL',
  STORE_GLOBAL: 'STORE_GLOBAL',
  DELETE_GLOBAL: 'DELETE_GLOBAL',
  LOAD_NAME: 'LOAD_NAME',
  STORE_NAME: 'STORE_NAME',
  DELETE_NAME: 'DELETE_NAME',
  LOAD_CLOSURE: 'LOAD_CLOSURE',

  LOAD_ATTR: 'LOAD_ATTR',
  STORE_ATTR: 'STORE_ATTR',
  DELETE_ATTR: 'DELETE_ATTR',
  LOAD_SUBSCR: 'LOAD_SUBSCR',
  STORE_SUBSCR: 'STORE_SUBSCR',
  DELETE_SUBSCR: 'DELETE_SUBSCR',
  BUILD_SLICE: 'BUILD_SLICE',

  UNARY_OP: 'UNARY_OP',
  BINARY_OP: 'BINARY_OP',
  INPLACE_OP: 'INPLACE_OP',
  COMPARE_OP: 'COMPARE_OP',

  BUILD_LIST: 'BUILD_LIST',
  BUILD_TUPLE: 'BUILD_TUPLE',
  BUILD_SET: 'BUILD_SET',
  BUILD_MAP: 'BUILD_MAP',
  LIST_APPEND: 'LIST_APPEND',
  LIST_EXTEND: 'LIST_EXTEND',
  SET_ADD: 'SET_ADD',
  SET_UPDATE: 'SET_UPDATE',
  MAP_ADD: 'MAP_ADD',
  DICT_UPDATE: 'DICT_UPDATE',
  UNPACK_SEQUENCE: 'UNPACK_SEQUENCE',
  UNPACK_EX: 'UNPACK_EX',
  FORMAT_VALUE: 'FORMAT_VALUE',
  BUILD_STRING: 'BUILD_STRING',

  JUMP: 'JUMP',
  POP_JUMP_IF_FALSE: 'POP_JUMP_IF_FALSE',
  POP_JUMP_IF_TRUE: 'POP_JUMP_IF_TRUE',
  JUMP_IF_FALSE_OR_POP: 'JUMP_IF_FALSE_OR_POP',
  JUMP_IF_TRUE_OR_POP: 'JUMP_IF_TRUE_OR_POP',

  GET_ITER: 'GET_ITER',
  FOR_ITER: 'FOR_ITER',
  YIELD_VALUE: 'YIELD_VALUE',
  YIELD_FROM: 'YIELD_FROM',

  MAKE_FUNCTION: 'MAKE_FUNCTION',
  CALL_FUNCTION: 'CALL_FUNCTION',
  CALL_FUNCTION_EX: 'CALL_FUNCTION_EX',
  RETURN_VALUE: 'RETURN_VALUE',
  LOAD_BUILD_CLASS: 'LOAD_BUILD_CLASS',

  SETUP_EXCEPT: 'SETUP_EXCEPT',
  SETUP_FINALLY: 'SETUP_FINALLY',
  POP_BLOCK: 'POP_BLOCK',
  BEGIN_FINALLY: 'BEGIN_FINALLY',
  END_FINALLY: 'END_FINALLY',
  CHECK_EXC_MATCH: 'CHECK_EXC_MATCH',
  POP_EXCEPT: 'POP_EXCEPT',
  RAISE_VARARGS: 'RAISE_VARARGS',
  SETUP_WITH: 'SETUP_WITH',
  EXIT_WITH: 'EXIT_WITH',

  IMPORT_NAME: 'IMPORT_NAME',
  IMPORT_FROM: 'IMPORT_FROM',
  IMPORT_STAR: 'IMPORT_STAR',

  SETUP_LOOP: 'SETUP_LOOP',
  BREAK_LOOP: 'BREAK_LOOP',
  CONTINUE_LOOP: 'CONTINUE_LOOP',
};

// --- Two-pass Python 3 Symbol Table Analysis ---

function collectTargetNames(target, set) {
  if (!target) return;
  if (target.type === 'Name') set.add(target.id);
  else if (target.type === 'Tuple' || target.type === 'List') {
    for (const e of target.elts) collectTargetNames(e, set);
  } else if (target.type === 'Starred') {
    collectTargetNames(target.value, set);
  }
}

function createScope(kind, name, parent, astNode) {
  return {
    kind, // 'module' | 'function' | 'class' | 'comp'
    name,
    parent,
    children: new Map(), // astNode -> scope
    assigned: new Set(),
    referenced: new Set(),
    globals: new Set(),
    nonlocals: new Set(),
    params: new Set(),
    cellvars: new Set(),
    freevars: new Set(),
    isGenerator: false,
    needsClassCell: false,
    astNode,
  };
}

function analyzeScopes(moduleAst) {
  const scopes = new Map();
  const root = createScope('module', '<module>', null, moduleAst);
  scopes.set(moduleAst, root);

  function nearestNonComp(scope) {
    let s = scope;
    while (s && s.kind === 'comp') s = s.parent;
    return s;
  }

  function visitStmts(stmts, scope) {
    for (const st of stmts) visitStmt(st, scope);
  }

  function visitStmt(st, scope) {
    switch (st.type) {
      case 'Assign':
        visitExpr(st.value, scope);
        for (const t of st.targets) visitTarget(t, scope);
        break;
      case 'AugAssign':
        visitTarget(st.target, scope);
        visitExpr(st.value, scope);
        break;
      case 'AnnAssign':
        if (st.target.type === 'Name' && st.value !== null) visitTarget(st.target, scope);
        else if (st.value !== null) visitExpr(st.target, scope);
        if (st.value !== null) visitExpr(st.value, scope);
        break;
      case 'ExprStmt':
        visitExpr(st.value, scope);
        break;
      case 'Return':
        if (st.value) visitExpr(st.value, scope);
        break;
      case 'Raise':
        if (st.exc) visitExpr(st.exc, scope);
        if (st.cause) visitExpr(st.cause, scope);
        break;
      case 'Assert':
        visitExpr(st.test, scope);
        if (st.msg) visitExpr(st.msg, scope);
        break;
      case 'Delete':
        for (const t of st.targets) {
          if (t.type === 'Name') scope.assigned.add(t.id);
          else visitExpr(t, scope);
        }
        break;
      case 'Global':
        for (const n of st.names) scope.globals.add(n);
        break;
      case 'Nonlocal':
        for (const n of st.names) scope.nonlocals.add(n);
        break;
      case 'Import':
        for (const n of st.names) {
          scope.assigned.add(n.asname || n.name.split('.')[0]);
        }
        break;
      case 'ImportFrom':
        for (const n of st.names) {
          if (n.name !== '*') scope.assigned.add(n.asname || n.name);
        }
        break;
      case 'If':
        visitExpr(st.test, scope);
        visitStmts(st.body, scope);
        visitStmts(st.orelse, scope);
        break;
      case 'While':
        visitExpr(st.test, scope);
        visitStmts(st.body, scope);
        visitStmts(st.orelse, scope);
        break;
      case 'For':
        visitExpr(st.iter, scope);
        visitTarget(st.target, scope);
        visitStmts(st.body, scope);
        visitStmts(st.orelse, scope);
        break;
      case 'With':
        for (const it of st.items) {
          visitExpr(it.contextExpr, scope);
          if (it.optionalVar) visitTarget(it.optionalVar, scope);
        }
        visitStmts(st.body, scope);
        break;
      case 'Try':
        visitStmts(st.body, scope);
        for (const h of st.handlers) {
          if (h.type) visitExpr(h.type, scope);
          if (h.name) scope.assigned.add(h.name);
          visitStmts(h.body, scope);
        }
        visitStmts(st.orelse, scope);
        visitStmts(st.finalbody, scope);
        break;
      case 'FunctionDef': {
        scope.assigned.add(st.name);
        for (const d of st.decorators) visitExpr(d, scope);
        for (const p of st.params) {
          if (p.default) visitExpr(p.default, scope);
        }
        const fscope = createScope('function', st.name, scope, st);
        scopes.set(st, fscope);
        scope.children.set(st, fscope);
        for (const p of st.params) { fscope.params.add(p.name); fscope.assigned.add(p.name); }
        if (st.vararg) { fscope.params.add(st.vararg); fscope.assigned.add(st.vararg); }
        if (st.kwarg) { fscope.params.add(st.kwarg); fscope.assigned.add(st.kwarg); }
        visitStmts(st.body, fscope);
        break;
      }
      case 'ClassDef': {
        scope.assigned.add(st.name);
        for (const d of st.decorators) visitExpr(d, scope);
        for (const b of st.bases) visitExpr(b, scope);
        for (const kw of st.keywords) visitExpr(kw.value, scope);
        const cscope = createScope('class', st.name, scope, st);
        scopes.set(st, cscope);
        scope.children.set(st, cscope);
        visitStmts(st.body, cscope);
        break;
      }
    }
  }

  function visitTarget(t, scope) {
    if (t.type === 'Name') {
      scope.assigned.add(t.id);
    } else if (t.type === 'Tuple' || t.type === 'List') {
      for (const e of t.elts) visitTarget(e, scope);
    } else if (t.type === 'Starred') {
      visitTarget(t.value, scope);
    } else {
      visitExpr(t, scope);
    }
  }

  function visitExpr(ex, scope) {
    if (!ex) return;
    switch (ex.type) {
      case 'Name':
        scope.referenced.add(ex.id);
        if (ex.id === 'super' && scope.kind === 'function' && scope.parent && scope.parent.kind === 'class') {
          scope.referenced.add('__class__');
          scope.parent.needsClassCell = true;
        }
        break;
      case 'Attribute':
        visitExpr(ex.value, scope);
        break;
      case 'Subscript':
        visitExpr(ex.value, scope);
        visitExpr(ex.slice, scope);
        break;
      case 'Slice':
        if (ex.lower) visitExpr(ex.lower, scope);
        if (ex.upper) visitExpr(ex.upper, scope);
        if (ex.step) visitExpr(ex.step, scope);
        break;
      case 'Call':
        visitExpr(ex.func, scope);
        for (const a of ex.args) visitExpr(a, scope);
        for (const kw of ex.keywords) visitExpr(kw.value, scope);
        if (ex.func.type === 'Name' && ex.func.id === 'super' && scope.kind === 'function') {
          // Walk up to check if inside a class method
          let p = scope.parent;
          if (p && p.kind === 'class') {
            scope.referenced.add('__class__');
            p.needsClassCell = true;
          }
        }
        break;
      case 'List':
      case 'Tuple':
      case 'Set':
        for (const e of ex.elts) visitExpr(e, scope);
        break;
      case 'Dict':
        for (let i = 0; i < ex.keys.length; i++) {
          if (ex.keys[i]) visitExpr(ex.keys[i], scope);
          visitExpr(ex.values[i], scope);
        }
        break;
      case 'Starred':
      case 'UnaryOp':
        visitExpr(ex.value || ex.operand, scope);
        break;
      case 'BinOp':
        visitExpr(ex.left, scope);
        visitExpr(ex.right, scope);
        break;
      case 'BoolOp':
        for (const v of ex.values) visitExpr(v, scope);
        break;
      case 'Compare':
        visitExpr(ex.left, scope);
        for (const c of ex.comparators) visitExpr(c, scope);
        break;
      case 'IfExp':
        visitExpr(ex.test, scope);
        visitExpr(ex.body, scope);
        visitExpr(ex.orelse, scope);
        break;
      case 'NamedExpr': {
        visitExpr(ex.value, scope);
        const owner = nearestNonComp(scope);
        owner.assigned.add(ex.target.id);
        if (owner !== scope) scope.referenced.add(ex.target.id);
        break;
      }
      case 'Lambda': {
        for (const p of ex.params) {
          if (p.default) visitExpr(p.default, scope);
        }
        const lscope = createScope('function', '<lambda>', scope, ex);
        scopes.set(ex, lscope);
        scope.children.set(ex, lscope);
        for (const p of ex.params) { lscope.params.add(p.name); lscope.assigned.add(p.name); }
        if (ex.vararg) { lscope.params.add(ex.vararg); lscope.assigned.add(ex.vararg); }
        if (ex.kwarg) { lscope.params.add(ex.kwarg); lscope.assigned.add(ex.kwarg); }
        visitExpr(ex.body, lscope);
        break;
      }
      case 'ListComp':
      case 'SetComp':
      case 'DictComp':
      case 'GenExp': {
        // Outermost iterable evaluated in enclosing scope!
        visitExpr(ex.generators[0].iter, scope);
        const cname = ex.type === 'ListComp' ? '<listcomp>' :
                      ex.type === 'SetComp' ? '<setcomp>' :
                      ex.type === 'DictComp' ? '<dictcomp>' : '<genexpr>';
        const cscope = createScope('comp', cname, scope, ex);
        if (ex.type === 'GenExp') cscope.isGenerator = true;
        scopes.set(ex, cscope);
        scope.children.set(ex, cscope);
        cscope.params.add('.0');
        cscope.assigned.add('.0');
        for (let i = 0; i < ex.generators.length; i++) {
          const g = ex.generators[i];
          if (i > 0) visitExpr(g.iter, cscope);
          visitTarget(g.target, cscope);
          for (const cond of g.ifs) visitExpr(cond, cscope);
        }
        if (ex.type === 'DictComp') {
          visitExpr(ex.key, cscope);
          visitExpr(ex.value, cscope);
        } else {
          visitExpr(ex.elt, cscope);
        }
        break;
      }
      case 'Yield':
      case 'YieldFrom':
        scope.isGenerator = true;
        if (ex.value) visitExpr(ex.value, scope);
        break;
      case 'JoinedStr':
        for (const v of ex.values) visitExpr(v, scope);
        break;
      case 'FormattedValue':
        visitExpr(ex.value, scope);
        if (ex.formatSpec) visitExpr(ex.formatSpec, scope);
        break;
    }
  }

  visitStmts(moduleAst.body, root);

  // Second pass: resolve freevars and cellvars bottom-up!
  function resolveScope(scope) {
    for (const child of scope.children.values()) {
      resolveScope(child);
    }
    if (scope.needsClassCell) {
      scope.cellvars.add('__class__');
    }
    // Check each referenced name & nonlocal declaration
    const needed = new Set(scope.referenced);
    for (const nl of scope.nonlocals) needed.add(nl);

    // Wait: if this scope is a child of a class body and needs __class__, add it
    for (const name of needed) {
      if (scope.kind === 'module') continue;
      if (scope.globals.has(name)) continue;
      const isLocal = scope.assigned.has(name) && !scope.nonlocals.has(name);
      if (isLocal) continue;
      // Search enclosing scopes (skipping class scopes per Python 3 rule, except __class__ cell!)
      let p = scope.parent;
      const between = [];
      while (p && p.kind !== 'module') {
        if (name === '__class__' && p.kind === 'class' && p.needsClassCell) {
          scope.freevars.add('__class__');
          for (const mid of between) if (mid.kind !== 'class') mid.freevars.add('__class__');
          break;
        }
        if (p.kind !== 'class') {
          if ((p.assigned.has(name) && !p.globals.has(name)) || p.cellvars.has(name) || p.freevars.has(name)) {
            if (!p.globals.has(name)) {
              scope.freevars.add(name);
              for (const mid of between) if (mid.kind !== 'class') mid.freevars.add(name);
              if (p.assigned.has(name) && !p.nonlocals.has(name)) {
                p.cellvars.add(name);
              } else {
                p.freevars.add(name);
              }
              break;
            }
          }
        }
        between.push(p);
        p = p.parent;
      }
      if (scope.nonlocals.has(name) && !scope.freevars.has(name)) {
        const e = pyErr('SyntaxError', `no binding for nonlocal '${name}' found`);
        e.line = scope.astNode.line;
        throw e;
      }
    }
  }

  // Because propagating freevars up multi-level closures can reveal new cells,
  // run resolveScope twice (or until fixpoint)!
  for (let pass = 0; pass < 4; pass++) {
    resolveScope(root);
  }
  return scopes;
}

// --- Bytecode Emitter ---

class CodeBuilder {
  constructor(scope, filename = '<user>') {
    this.scope = scope;
    this.name = scope.name;
    this.filename = filename;
    this.ops = [];
    this.args = [];
    this.lines = [];
    this.consts = [];
    this.constMap = new Map();
    this.varnames = [];
    this.cellvars = Array.from(scope.cellvars);
    this.freevars = Array.from(scope.freevars);
    this.loopStack = [];
    this.currentLine = scope.astNode.line || 1;
    this.argcount = 0;
    this.kwonlyargcount = 0;
    this.posonlyargcount = 0;
    this.vararg = null;
    this.kwarg = null;
    this.paramNames = [];
    this.flags = {
      isGenerator: scope.isGenerator,
      isModule: scope.kind === 'module',
      isClass: scope.kind === 'class',
      isComp: scope.kind === 'comp',
    };

    // Populate varnames (locals that are NOT globals/nonlocals/freevars)
    if (scope.kind === 'function' || scope.kind === 'comp') {
      for (const n of scope.assigned) {
        if (!scope.globals.has(n) && !scope.nonlocals.has(n) && !this.varnames.includes(n)) {
          this.varnames.push(n);
        }
      }
    }
  }

  emit(op, arg = null, line = this.currentLine) {
    const idx = this.ops.length;
    this.ops.push(op);
    this.args.push(arg);
    this.lines.push(line);
    return idx;
  }

  patchJump(idx, target = this.ops.length) {
    this.args[idx] = target;
  }

  get pc() { return this.ops.length; }

  addConst(val) {
    let key;
    if (val === null) key = 'none';
    else if (typeof val === 'boolean') key = 'b:' + val;
    else if (typeof val === 'bigint') key = 'i:' + val.toString();
    else if (typeof val === 'number') key = Object.is(val, -0) ? 'f:-0' : 'f:' + val;
    else if (typeof val === 'string') key = 's:' + val;
    else if (val && val.__ellipsis) key = 'ellipsis';
    else {
      this.consts.push(val);
      return this.consts.length - 1;
    }
    if (this.constMap.has(key)) return this.constMap.get(key);
    const idx = this.consts.length;
    this.consts.push(val);
    this.constMap.set(key, idx);
    return idx;
  }

  loadConst(val, line = this.currentLine) {
    return this.emit(OP.LOAD_CONST, this.addConst(val), line);
  }

  resolveVarKind(name) {
    const sc = this.scope;
    if (sc.kind === 'module') return 'global';
    if (sc.globals.has(name)) return 'global';
    if (sc.cellvars.has(name)) return 'cell';
    if (sc.freevars.has(name)) return 'free';
    if (sc.kind === 'class') return 'name';
    if (sc.assigned.has(name) && !sc.nonlocals.has(name)) return 'fast';
    return 'global';
  }

  emitLoad(name, line = this.currentLine) {
    const k = this.resolveVarKind(name);
    if (k === 'fast') return this.emit(OP.LOAD_FAST, name, line);
    if (k === 'cell' || k === 'free') return this.emit(OP.LOAD_DEREF, name, line);
    if (k === 'name') return this.emit(OP.LOAD_NAME, name, line);
    return this.emit(OP.LOAD_GLOBAL, name, line);
  }

  emitStore(name, line = this.currentLine) {
    const k = this.resolveVarKind(name);
    if (k === 'fast') return this.emit(OP.STORE_FAST, name, line);
    if (k === 'cell' || k === 'free') return this.emit(OP.STORE_DEREF, name, line);
    if (k === 'name') return this.emit(OP.STORE_NAME, name, line);
    return this.emit(OP.STORE_GLOBAL, name, line);
  }

  emitDelete(name, line = this.currentLine) {
    const k = this.resolveVarKind(name);
    if (k === 'fast') return this.emit(OP.DELETE_FAST, name, line);
    if (k === 'cell' || k === 'free') return this.emit(OP.DELETE_DEREF, name, line);
    if (k === 'name') return this.emit(OP.DELETE_NAME, name, line);
    return this.emit(OP.DELETE_GLOBAL, name, line);
  }

  build() {
    return {
      name: this.name,
      filename: this.filename,
      ops: this.ops,
      args: this.args,
      lines: this.lines,
      consts: this.consts,
      varnames: this.varnames,
      cellvars: this.cellvars,
      freevars: this.freevars,
      paramNames: this.paramNames,
      argcount: this.argcount,
      kwonlyargcount: this.kwonlyargcount,
      posonlyargcount: this.posonlyargcount,
      vararg: this.vararg,
      kwarg: this.kwarg,
      flags: this.flags,
    };
  }
}

function compileModule(moduleAst) {
  const scopes = analyzeScopes(moduleAst);

  function compileCode(scope, bodyStmts, paramInfo = null) {
    const b = new CodeBuilder(scope);
    if (paramInfo) {
      b.paramNames = paramInfo.params.map((p) => p.name);
      b.argcount = paramInfo.params.filter((p) => !p.kwonly).length;
      b.kwonlyargcount = paramInfo.params.filter((p) => p.kwonly).length;
      b.posonlyargcount = paramInfo.posOnlyCount || 0;
      b.vararg = paramInfo.vararg || null;
      b.kwarg = paramInfo.kwarg || null;
    }

    const compileTarget = (target, line) => {
      if (target.type === 'Name') {
        b.emitStore(target.id, line);
      } else if (target.type === 'Attribute') {
        compileExpr(target.value);
        b.emit(OP.STORE_ATTR, target.attr, line);
      } else if (target.type === 'Subscript') {
        compileExpr(target.value);
        compileExpr(target.slice);
        b.emit(OP.STORE_SUBSCR, null, line);
      } else if (target.type === 'Tuple' || target.type === 'List') {
        const starIdx = target.elts.findIndex((e) => e.type === 'Starred');
        if (starIdx === -1) {
          b.emit(OP.UNPACK_SEQUENCE, target.elts.length, line);
          for (const e of target.elts) compileTarget(e, line);
        } else {
          const before = starIdx;
          const after = target.elts.length - starIdx - 1;
          b.emit(OP.UNPACK_EX, [before, after], line);
          for (const e of target.elts) {
            if (e.type === 'Starred') compileTarget(e.value, line);
            else compileTarget(e, line);
          }
        }
      } else {
        const e = pyErr('SyntaxError', 'cannot assign to expression');
        e.line = line;
        throw e;
      }
    };

    const compileDelete = (target, line) => {
      if (target.type === 'Name') b.emitDelete(target.id, line);
      else if (target.type === 'Attribute') {
        compileExpr(target.value);
        b.emit(OP.DELETE_ATTR, target.attr, line);
      } else if (target.type === 'Subscript') {
        compileExpr(target.value);
        compileExpr(target.slice);
        b.emit(OP.DELETE_SUBSCR, null, line);
      } else if (target.type === 'Tuple' || target.type === 'List') {
        for (const e of target.elts) compileDelete(e, line);
      } else {
        const e = pyErr('SyntaxError', 'cannot delete expression');
        e.line = line;
        throw e;
      }
    };

    const compileStmts = (stmts) => {
      for (const st of stmts) compileStmt(st);
    };

    const compileStmt = (st) => {
      b.currentLine = st.line || b.currentLine;
      switch (st.type) {
        case 'Pass':
          break;
        case 'ExprStmt':
          compileExpr(st.value);
          b.emit(OP.POP_TOP, null, st.line);
          break;
        case 'Assign':
          compileExpr(st.value);
          for (let i = 0; i < st.targets.length; i++) {
            if (i < st.targets.length - 1) b.emit(OP.DUP_TOP, null, st.line);
            compileTarget(st.targets[i], st.line);
          }
          break;
        case 'AnnAssign':
          if (st.value !== null) {
            compileExpr(st.value);
            compileTarget(st.target, st.line);
          }
          break;
        case 'AugAssign': {
          const t = st.target;
          if (t.type === 'Name') {
            b.emitLoad(t.id, st.line);
            compileExpr(st.value);
            b.emit(OP.INPLACE_OP, st.op, st.line);
            b.emitStore(t.id, st.line);
          } else if (t.type === 'Attribute') {
            compileExpr(t.value);
            b.emit(OP.DUP_TOP, null, st.line);
            b.emit(OP.LOAD_ATTR, t.attr, st.line);
            compileExpr(st.value);
            b.emit(OP.INPLACE_OP, st.op, st.line);
            b.emit(OP.ROT_TWO, null, st.line);
            b.emit(OP.STORE_ATTR, t.attr, st.line);
          } else if (t.type === 'Subscript') {
            compileExpr(t.value);
            compileExpr(t.slice);
            b.emit(OP.DUP_TOP_TWO, null, st.line);
            b.emit(OP.LOAD_SUBSCR, null, st.line);
            compileExpr(st.value);
            b.emit(OP.INPLACE_OP, st.op, st.line);
            b.emit(OP.ROT_THREE, null, st.line);
            b.emit(OP.STORE_SUBSCR, null, st.line);
          } else {
            const e = pyErr('SyntaxError', 'illegal target for augmented assignment');
            e.line = st.line;
            throw e;
          }
          break;
        }
        case 'Return':
          if (st.value) compileExpr(st.value);
          else b.loadConst(null, st.line);
          b.emit(OP.RETURN_VALUE, null, st.line);
          break;
        case 'Raise':
          if (!st.exc) b.emit(OP.RAISE_VARARGS, 0, st.line);
          else if (!st.cause) {
            compileExpr(st.exc);
            b.emit(OP.RAISE_VARARGS, 1, st.line);
          } else {
            compileExpr(st.exc);
            compileExpr(st.cause);
            b.emit(OP.RAISE_VARARGS, 2, st.line);
          }
          break;
        case 'Assert': {
          compileExpr(st.test);
          const okJmp = b.emit(OP.POP_JUMP_IF_TRUE, 0, st.line);
          b.emitLoad('AssertionError', st.line);
          if (st.msg) {
            compileExpr(st.msg);
            b.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, st.line);
          } else {
            b.emit(OP.CALL_FUNCTION, { pos: 0, kw: [] }, st.line);
          }
          b.emit(OP.RAISE_VARARGS, 1, st.line);
          b.patchJump(okJmp);
          break;
        }
        case 'Delete':
          for (const t of st.targets) compileDelete(t, st.line);
          break;
        case 'Global':
        case 'Nonlocal':
          break;
        case 'Import':
          for (const n of st.names) {
            b.loadConst(0n, st.line);
            b.loadConst(null, st.line);
            b.emit(OP.IMPORT_NAME, n.name, st.line);
            if (n.asname) {
              const parts = n.name.split('.');
              for (let i = 1; i < parts.length; i++) {
                b.emit(OP.LOAD_ATTR, parts[i], st.line);
              }
              b.emitStore(n.asname, st.line);
            } else {
              b.emitStore(n.name.split('.')[0], st.line);
            }
          }
          break;
        case 'ImportFrom': {
          b.loadConst(BigInt(st.level || 0), st.line);
          b.loadConst(st.names.map((x) => x.name), st.line);
          b.emit(OP.IMPORT_NAME, st.module, st.line);
          for (const n of st.names) {
            if (n.name === '*') {
              b.emit(OP.IMPORT_STAR, null, st.line);
            } else {
              b.emit(OP.IMPORT_FROM, n.name, st.line);
              b.emitStore(n.asname || n.name, st.line);
            }
          }
          b.emit(OP.POP_TOP, null, st.line);
          break;
        }
        case 'If': {
          compileExpr(st.test);
          const elseJmp = b.emit(OP.POP_JUMP_IF_FALSE, 0, st.line);
          compileStmts(st.body);
          if (st.orelse.length > 0) {
            const endJmp = b.emit(OP.JUMP, 0, st.line);
            b.patchJump(elseJmp);
            compileStmts(st.orelse);
            b.patchJump(endJmp);
          } else {
            b.patchJump(elseJmp);
          }
          break;
        }
        case 'While': {
          const loopStart = b.pc;
          const breakJumps = [];
          b.loopStack.push({ start: loopStart, breakJumps, isFor: false });
          b.emit(OP.SETUP_LOOP, 0, st.line);
          const setupIdx = b.pc - 1;
          const testStart = b.pc;
          b.loopStack[b.loopStack.length - 1].start = testStart;
          compileExpr(st.test);
          const exitJmp = b.emit(OP.POP_JUMP_IF_FALSE, 0, st.line);
          compileStmts(st.body);
          b.emit(OP.JUMP, testStart, st.line);
          b.patchJump(exitJmp);
          b.emit(OP.POP_BLOCK, null, st.line);
          b.loopStack.pop();
          compileStmts(st.orelse);
          const afterElse = b.pc;
          b.patchJump(setupIdx, afterElse);
          for (const bj of breakJumps) b.args[bj] = afterElse;
          void loopStart;
          break;
        }
        case 'For': {
          compileExpr(st.iter);
          b.emit(OP.GET_ITER, null, st.line);
          const setupIdx = b.emit(OP.SETUP_LOOP, 0, st.line);
          const loopStart = b.pc;
          const breakJumps = [];
          b.loopStack.push({ start: loopStart, breakJumps, isFor: true });
          const exitJmp = b.emit(OP.FOR_ITER, 0, st.line);
          compileTarget(st.target, st.line);
          compileStmts(st.body);
          b.emit(OP.JUMP, loopStart, st.line);
          b.patchJump(exitJmp);
          b.emit(OP.POP_BLOCK, null, st.line);
          b.loopStack.pop();
          compileStmts(st.orelse);
          const afterElse = b.pc;
          b.patchJump(setupIdx, afterElse);
          for (const bj of breakJumps) b.args[bj] = afterElse;
          break;
        }
        case 'Break': {
          const loop = b.loopStack[b.loopStack.length - 1];
          if (!loop) {
            const e = pyErr('SyntaxError', "'break' outside loop");
            e.line = st.line;
            throw e;
          }
          b.emit(OP.BREAK_LOOP, 0, st.line);
          loop.breakJumps.push(b.pc - 1);
          break;
        }
        case 'Continue': {
          const loop = b.loopStack[b.loopStack.length - 1];
          if (!loop) {
            const e = pyErr('SyntaxError', "'continue' not properly in loop");
            e.line = st.line;
            throw e;
          }
          b.emit(OP.CONTINUE_LOOP, loop.start, st.line);
          break;
        }
        case 'With': {
          // Desugar multiple with items recursively
          const compileWithItem = (idx) => {
            if (idx >= st.items.length) {
              compileStmts(st.body);
              return;
            }
            const item = st.items[idx];
            compileExpr(item.contextExpr);
            const finJmp = b.emit(OP.SETUP_WITH, 0, st.line);
            if (item.optionalVar) compileTarget(item.optionalVar, st.line);
            else b.emit(OP.POP_TOP, null, st.line);
            compileWithItem(idx + 1);
            b.emit(OP.POP_BLOCK, null, st.line);
            b.emit(OP.BEGIN_FINALLY, null, st.line);
            b.patchJump(finJmp);
            b.emit(OP.EXIT_WITH, null, st.line);
            b.emit(OP.END_FINALLY, null, st.line);
          };
          compileWithItem(0);
          break;
        }
        case 'Try': {
          let finSetup = -1;
          if (st.finalbody.length > 0) {
            finSetup = b.emit(OP.SETUP_FINALLY, 0, st.line);
          }
          if (st.handlers.length > 0) {
            const excSetup = b.emit(OP.SETUP_EXCEPT, 0, st.line);
            compileStmts(st.body);
            b.emit(OP.POP_BLOCK, null, st.line);
            // Normal completion -> run orelse, jump past handlers
            compileStmts(st.orelse);
            const afterHandlers = b.emit(OP.JUMP, 0, st.line);

            // Exception handler dispatch (VM pushes exc instance on stack)
            b.patchJump(excSetup);
            const endJumps = [];
            for (let i = 0; i < st.handlers.length; i++) {
              const h = st.handlers[i];
              let nextHandler = -1;
              if (h.type) {
                b.emit(OP.DUP_TOP, null, h.line);
                compileExpr(h.type);
                b.emit(OP.CHECK_EXC_MATCH, null, h.line);
                nextHandler = b.emit(OP.POP_JUMP_IF_FALSE, 0, h.line);
              }
              if (h.name) {
                b.emitStore(h.name, h.line);
              } else {
                b.emit(OP.POP_TOP, null, h.line);
              }
              // Wrap handler body so active exception is popped even if return/raise/break happens
              const popExcFin = b.emit(OP.SETUP_FINALLY, 0, h.line);
              compileStmts(h.body);
              b.emit(OP.POP_BLOCK, null, h.line);
              b.emit(OP.BEGIN_FINALLY, null, h.line);
              b.patchJump(popExcFin);
              b.emit(OP.POP_EXCEPT, null, h.line);
              b.emit(OP.END_FINALLY, null, h.line);
              endJumps.push(b.emit(OP.JUMP, 0, h.line));
              if (nextHandler !== -1) b.patchJump(nextHandler);
            }
            // No handler matched -> reraise
            b.emit(OP.RAISE_VARARGS, 0, st.line);
            for (const ej of endJumps) b.patchJump(ej);
            b.patchJump(afterHandlers);
          } else {
            compileStmts(st.body);
          }
          if (st.finalbody.length > 0) {
            b.emit(OP.POP_BLOCK, null, st.line);
            b.emit(OP.BEGIN_FINALLY, null, st.line);
            b.patchJump(finSetup);
            compileStmts(st.finalbody);
            b.emit(OP.END_FINALLY, null, st.line);
          }
          break;
        }
        case 'FunctionDef': {
          // Decorators evaluated before building function (and applied in reverse order)
          for (const d of st.decorators) compileExpr(d);
          const fscope = scopes.get(st);
          const fcode = compileCode(fscope, st.body, st);
          const posDefaults = st.params.filter((p) => !p.kwonly && p.default !== null).map((p) => p.default);
          const kwDefaults = st.params.filter((p) => p.kwonly && p.default !== null);
          let flags = 0;
          if (posDefaults.length > 0) {
            flags |= 1;
            for (const d of posDefaults) compileExpr(d);
            b.emit(OP.BUILD_TUPLE, posDefaults.length, st.line);
          }
          if (kwDefaults.length > 0) {
            flags |= 2;
            for (const p of kwDefaults) {
              b.loadConst(p.name, st.line);
              compileExpr(p.default);
            }
            b.emit(OP.BUILD_MAP, kwDefaults.length, st.line);
          }
          if (fcode.freevars.length > 0) {
            flags |= 8;
            for (const fv of fcode.freevars) {
              b.emit(OP.LOAD_CLOSURE, fv, st.line);
            }
            b.emit(OP.BUILD_TUPLE, fcode.freevars.length, st.line);
          }
          b.loadConst(fcode, st.line);
          b.loadConst(st.name, st.line);
          b.emit(OP.MAKE_FUNCTION, flags, st.line);
          for (let i = st.decorators.length - 1; i >= 0; i--) {
            b.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, st.line);
          }
          b.emitStore(st.name, st.line);
          break;
        }
        case 'ClassDef': {
          for (const d of st.decorators) compileExpr(d);
          const cscope = scopes.get(st);
          const ccode = compileCode(cscope, st.body, null);
          b.emit(OP.LOAD_BUILD_CLASS, null, st.line);
          let flags = 0;
          if (ccode.freevars.length > 0) {
            flags |= 8;
            for (const fv of ccode.freevars) b.emit(OP.LOAD_CLOSURE, fv, st.line);
            b.emit(OP.BUILD_TUPLE, ccode.freevars.length, st.line);
          }
          b.loadConst(ccode, st.line);
          b.loadConst(st.name, st.line);
          b.emit(OP.MAKE_FUNCTION, flags, st.line);
          b.loadConst(st.name, st.line);
          for (const base of st.bases) compileExpr(base);
          const kwNames = [];
          for (const kw of st.keywords) {
            kwNames.push(kw.arg);
            compileExpr(kw.value);
          }
          b.emit(OP.CALL_FUNCTION, { pos: 2 + st.bases.length, kw: kwNames }, st.line);
          for (let i = st.decorators.length - 1; i >= 0; i--) {
            b.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, st.line);
          }
          b.emitStore(st.name, st.line);
          break;
        }
      }
    };

    const compileCompBody = (compType, ex, generators, idx, emitElem) => {
      if (idx >= generators.length) {
        emitElem();
        return;
      }
      const g = generators[idx];
      if (idx === 0) {
        b.emitLoad('.0', ex.line);
      } else {
        compileExpr(g.iter);
        b.emit(OP.GET_ITER, null, ex.line);
      }
      const loopStart = b.pc;
      const exitJmp = b.emit(OP.FOR_ITER, 0, ex.line);
      compileTarget(g.target, ex.line);
      const skipJumps = [];
      for (const cond of g.ifs) {
        compileExpr(cond);
        skipJumps.push(b.emit(OP.POP_JUMP_IF_FALSE, 0, ex.line));
      }
      compileCompBody(compType, ex, generators, idx + 1, emitElem);
      for (const sj of skipJumps) b.patchJump(sj);
      b.emit(OP.JUMP, loopStart, ex.line);
      b.patchJump(exitJmp);
    };

    const compileCompScope = (ex) => {
      const cscope = scopes.get(ex);
      const cb = new CodeBuilder(cscope);
      cb.paramNames = ['.0'];
      cb.argcount = 1;
      const origB = b;

      // Temporarily compile comprehension using child builder
      const ccode = (() => {
        const subEmit = (fn) => fn();
        return compileSubComp(cscope, ex);
      })();

      // Evaluate outermost iterable in enclosing scope and pass as `.0`
      let flags = 0;
      if (ccode.freevars.length > 0) {
        flags |= 8;
        for (const fv of ccode.freevars) origB.emit(OP.LOAD_CLOSURE, fv, ex.line);
        origB.emit(OP.BUILD_TUPLE, ccode.freevars.length, ex.line);
      }
      origB.loadConst(ccode, ex.line);
      origB.loadConst(ccode.name, ex.line);
      origB.emit(OP.MAKE_FUNCTION, flags, ex.line);
      compileExpr(ex.generators[0].iter);
      origB.emit(OP.GET_ITER, null, ex.line);
      origB.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, ex.line);
      void subEmit;
    };

    const compileSubComp = (cscope, ex) => {
      const cb = new CodeBuilder(cscope);
      cb.paramNames = ['.0'];
      cb.argcount = 1;

      const compTarget = (target, line) => {
        if (target.type === 'Name') cb.emitStore(target.id, line);
        else if (target.type === 'Tuple' || target.type === 'List') {
          const starIdx = target.elts.findIndex((e) => e.type === 'Starred');
          if (starIdx === -1) {
            cb.emit(OP.UNPACK_SEQUENCE, target.elts.length, line);
            for (const e of target.elts) compTarget(e, line);
          } else {
            cb.emit(OP.UNPACK_EX, [starIdx, target.elts.length - starIdx - 1], line);
            for (const e of target.elts) compTarget(e.type === 'Starred' ? e.value : e, line);
          }
        }
      };

      // Use a temporary helper that delegates expression compilation to `cb`
      const runWithBuilder = (expr, targetBuilder) => {
        const saved = activeB;
        activeB = targetBuilder;
        compileExprActive(expr);
        activeB = saved;
      };

      if (ex.type === 'ListComp') cb.emit(OP.BUILD_LIST, 0, ex.line);
      else if (ex.type === 'SetComp') cb.emit(OP.BUILD_SET, 0, ex.line);
      else if (ex.type === 'DictComp') cb.emit(OP.BUILD_MAP, 0, ex.line);

      const rec = (idx) => {
        if (idx >= ex.generators.length) {
          if (ex.type === 'ListComp') {
            runWithBuilder(ex.elt, cb);
            cb.emit(OP.LIST_APPEND, idx, ex.line);
          } else if (ex.type === 'SetComp') {
            runWithBuilder(ex.elt, cb);
            cb.emit(OP.SET_ADD, idx, ex.line);
          } else if (ex.type === 'DictComp') {
            runWithBuilder(ex.key, cb);
            runWithBuilder(ex.value, cb);
            cb.emit(OP.MAP_ADD, idx, ex.line);
          } else {
            runWithBuilder(ex.elt, cb);
            cb.emit(OP.YIELD_VALUE, null, ex.line);
            cb.emit(OP.POP_TOP, null, ex.line);
          }
          return;
        }
        const g = ex.generators[idx];
        if (idx === 0) cb.emitLoad('.0', ex.line);
        else {
          runWithBuilder(g.iter, cb);
          cb.emit(OP.GET_ITER, null, ex.line);
        }
        const loopStart = cb.pc;
        const exitJmp = cb.emit(OP.FOR_ITER, 0, ex.line);
        compTarget(g.target, ex.line);
        const skips = [];
        for (const c of g.ifs) {
          runWithBuilder(c, cb);
          skips.push(cb.emit(OP.POP_JUMP_IF_FALSE, 0, ex.line));
        }
        rec(idx + 1);
        for (const sj of skips) cb.patchJump(sj);
        cb.emit(OP.JUMP, loopStart, ex.line);
        cb.patchJump(exitJmp);
      };
      rec(0);
      if (ex.type === 'GenExp') cb.loadConst(null, ex.line);
      cb.emit(OP.RETURN_VALUE, null, ex.line);
      return cb.build();
    };

    let activeB = b;
    const compileExpr = (ex) => compileExprActive(ex);

    const compileExprActive = (ex) => {
      const cb = activeB;
      cb.currentLine = ex.line || cb.currentLine;
      switch (ex.type) {
        case 'Constant':
          cb.loadConst(ex.value, ex.line);
          break;
        case 'Name':
          cb.emitLoad(ex.id, ex.line);
          break;
        case 'Attribute':
          compileExprActive(ex.value);
          cb.emit(OP.LOAD_ATTR, ex.attr, ex.line);
          break;
        case 'Subscript':
          compileExprActive(ex.value);
          compileExprActive(ex.slice);
          cb.emit(OP.LOAD_SUBSCR, null, ex.line);
          break;
        case 'Slice':
          if (ex.lower) compileExprActive(ex.lower); else cb.loadConst(null, ex.line);
          if (ex.upper) compileExprActive(ex.upper); else cb.loadConst(null, ex.line);
          if (ex.step) compileExprActive(ex.step); else cb.loadConst(null, ex.line);
          cb.emit(OP.BUILD_SLICE, 3, ex.line);
          break;
        case 'UnaryOp':
          compileExprActive(ex.operand);
          cb.emit(OP.UNARY_OP, ex.op, ex.line);
          break;
        case 'BinOp':
          compileExprActive(ex.left);
          compileExprActive(ex.right);
          cb.emit(OP.BINARY_OP, ex.op, ex.line);
          break;
        case 'BoolOp': {
          const endJumps = [];
          for (let i = 0; i < ex.values.length - 1; i++) {
            compileExprActive(ex.values[i]);
            endJumps.push(cb.emit(ex.op === 'and' ? OP.JUMP_IF_FALSE_OR_POP : OP.JUMP_IF_TRUE_OR_POP, 0, ex.line));
          }
          compileExprActive(ex.values[ex.values.length - 1]);
          for (const j of endJumps) cb.patchJump(j);
          break;
        }
        case 'Compare': {
          if (ex.ops.length === 1) {
            compileExprActive(ex.left);
            compileExprActive(ex.comparators[0]);
            cb.emit(OP.COMPARE_OP, ex.ops[0], ex.line);
          } else {
            compileExprActive(ex.left);
            const failJumps = [];
            for (let i = 0; i < ex.ops.length; i++) {
              compileExprActive(ex.comparators[i]);
              if (i < ex.ops.length - 1) {
                cb.emit(OP.DUP_TOP, null, ex.line);
                cb.emit(OP.ROT_THREE, null, ex.line);
                cb.emit(OP.COMPARE_OP, ex.ops[i], ex.line);
                failJumps.push(cb.emit(OP.JUMP_IF_FALSE_OR_POP, 0, ex.line));
              } else {
                cb.emit(OP.COMPARE_OP, ex.ops[i], ex.line);
              }
            }
            const okJmp = cb.emit(OP.JUMP, 0, ex.line);
            for (const fj of failJumps) cb.patchJump(fj);
            cb.emit(OP.ROT_TWO, null, ex.line);
            cb.emit(OP.POP_TOP, null, ex.line);
            cb.patchJump(okJmp);
          }
          break;
        }
        case 'IfExp': {
          compileExprActive(ex.test);
          const elseJmp = cb.emit(OP.POP_JUMP_IF_FALSE, 0, ex.line);
          compileExprActive(ex.body);
          const endJmp = cb.emit(OP.JUMP, 0, ex.line);
          cb.patchJump(elseJmp);
          compileExprActive(ex.orelse);
          cb.patchJump(endJmp);
          break;
        }
        case 'NamedExpr':
          compileExprActive(ex.value);
          cb.emit(OP.DUP_TOP, null, ex.line);
          cb.emitStore(ex.target.id, ex.line);
          break;
        case 'List': {
          const hasStar = ex.elts.some((e) => e.type === 'Starred');
          if (!hasStar) {
            for (const e of ex.elts) compileExprActive(e);
            cb.emit(OP.BUILD_LIST, ex.elts.length, ex.line);
          } else {
            cb.emit(OP.BUILD_LIST, 0, ex.line);
            for (const e of ex.elts) {
              if (e.type === 'Starred') {
                compileExprActive(e.value);
                cb.emit(OP.LIST_EXTEND, 0, ex.line);
              } else {
                compileExprActive(e);
                cb.emit(OP.LIST_APPEND, 0, ex.line);
              }
            }
          }
          break;
        }
        case 'Tuple': {
          const hasStar = ex.elts.some((e) => e.type === 'Starred');
          if (!hasStar) {
            for (const e of ex.elts) compileExprActive(e);
            cb.emit(OP.BUILD_TUPLE, ex.elts.length, ex.line);
          } else {
            cb.emit(OP.BUILD_LIST, 0, ex.line);
            for (const e of ex.elts) {
              if (e.type === 'Starred') {
                compileExprActive(e.value);
                cb.emit(OP.LIST_EXTEND, 0, ex.line);
              } else {
                compileExprActive(e);
                cb.emit(OP.LIST_APPEND, 0, ex.line);
              }
            }
            cb.emitLoad('tuple', ex.line);
            cb.emit(OP.ROT_TWO, null, ex.line);
            cb.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, ex.line);
          }
          break;
        }
        case 'Set': {
          const hasStar = ex.elts.some((e) => e.type === 'Starred');
          if (!hasStar) {
            for (const e of ex.elts) compileExprActive(e);
            cb.emit(OP.BUILD_SET, ex.elts.length, ex.line);
          } else {
            cb.emit(OP.BUILD_SET, 0, ex.line);
            for (const e of ex.elts) {
              if (e.type === 'Starred') {
                compileExprActive(e.value);
                cb.emit(OP.SET_UPDATE, 0, ex.line);
              } else {
                compileExprActive(e);
                cb.emit(OP.SET_ADD, 0, ex.line);
              }
            }
          }
          break;
        }
        case 'Dict': {
          const hasUnpack = ex.keys.some((k) => k === null);
          if (!hasUnpack) {
            for (let i = 0; i < ex.keys.length; i++) {
              compileExprActive(ex.keys[i]);
              compileExprActive(ex.values[i]);
            }
            cb.emit(OP.BUILD_MAP, ex.keys.length, ex.line);
          } else {
            cb.emit(OP.BUILD_MAP, 0, ex.line);
            for (let i = 0; i < ex.keys.length; i++) {
              if (ex.keys[i] === null) {
                compileExprActive(ex.values[i]);
                cb.emit(OP.DICT_UPDATE, 0, ex.line);
              } else {
                compileExprActive(ex.keys[i]);
                compileExprActive(ex.values[i]);
                cb.emit(OP.MAP_ADD, 0, ex.line);
              }
            }
          }
          break;
        }
        case 'Call': {
          const hasStar = ex.args.some((a) => a.type === 'Starred');
          const hasDStar = ex.keywords.some((k) => k.arg === null);
          compileExprActive(ex.func);
          if (!hasStar && !hasDStar) {
            for (const a of ex.args) compileExprActive(a);
            const kwNames = [];
            for (const k of ex.keywords) {
              kwNames.push(k.arg);
              compileExprActive(k.value);
            }
            cb.emit(OP.CALL_FUNCTION, { pos: ex.args.length, kw: kwNames }, ex.line);
          } else {
            // Build positional list
            cb.emit(OP.BUILD_LIST, 0, ex.line);
            for (const a of ex.args) {
              if (a.type === 'Starred') {
                compileExprActive(a.value);
                cb.emit(OP.LIST_EXTEND, 0, ex.line);
              } else {
                compileExprActive(a);
                cb.emit(OP.LIST_APPEND, 0, ex.line);
              }
            }
            // Build kwargs dict
            cb.emit(OP.BUILD_MAP, 0, ex.line);
            for (const k of ex.keywords) {
              if (k.arg === null) {
                compileExprActive(k.value);
                cb.emit(OP.DICT_UPDATE, 0, ex.line);
              } else {
                cb.loadConst(k.arg, ex.line);
                compileExprActive(k.value);
                cb.emit(OP.MAP_ADD, 0, ex.line);
              }
            }
            cb.emit(OP.CALL_FUNCTION_EX, null, ex.line);
          }
          break;
        }
        case 'Lambda': {
          const lscope = scopes.get(ex);
          const lcode = compileCode(lscope, [{ type: 'Return', value: ex.body, line: ex.line }], ex);
          const posDefaults = ex.params.filter((p) => !p.kwonly && p.default !== null).map((p) => p.default);
          const kwDefaults = ex.params.filter((p) => p.kwonly && p.default !== null);
          let flags = 0;
          if (posDefaults.length > 0) {
            flags |= 1;
            for (const d of posDefaults) compileExprActive(d);
            cb.emit(OP.BUILD_TUPLE, posDefaults.length, ex.line);
          }
          if (kwDefaults.length > 0) {
            flags |= 2;
            for (const p of kwDefaults) {
              cb.loadConst(p.name, ex.line);
              compileExprActive(p.default);
            }
            cb.emit(OP.BUILD_MAP, kwDefaults.length, ex.line);
          }
          if (lcode.freevars.length > 0) {
            flags |= 8;
            for (const fv of lcode.freevars) cb.emit(OP.LOAD_CLOSURE, fv, ex.line);
            cb.emit(OP.BUILD_TUPLE, lcode.freevars.length, ex.line);
          }
          cb.loadConst(lcode, ex.line);
          cb.loadConst('<lambda>', ex.line);
          cb.emit(OP.MAKE_FUNCTION, flags, ex.line);
          break;
        }
        case 'ListComp':
        case 'SetComp':
        case 'DictComp':
        case 'GenExp': {
          const cscope = scopes.get(ex);
          const ccode = compileSubComp(cscope, ex);
          let flags = 0;
          if (ccode.freevars.length > 0) {
            flags |= 8;
            for (const fv of ccode.freevars) cb.emit(OP.LOAD_CLOSURE, fv, ex.line);
            cb.emit(OP.BUILD_TUPLE, ccode.freevars.length, ex.line);
          }
          cb.loadConst(ccode, ex.line);
          cb.loadConst(ccode.name, ex.line);
          cb.emit(OP.MAKE_FUNCTION, flags, ex.line);
          compileExprActive(ex.generators[0].iter);
          cb.emit(OP.GET_ITER, null, ex.line);
          cb.emit(OP.CALL_FUNCTION, { pos: 1, kw: [] }, ex.line);
          break;
        }
        case 'Yield':
          if (ex.value) compileExprActive(ex.value);
          else cb.loadConst(null, ex.line);
          cb.emit(OP.YIELD_VALUE, null, ex.line);
          break;
        case 'YieldFrom':
          compileExprActive(ex.value);
          cb.emit(OP.GET_ITER, null, ex.line);
          cb.emit(OP.YIELD_FROM, null, ex.line);
          break;
        case 'JoinedStr':
          for (const v of ex.values) compileExprActive(v);
          cb.emit(OP.BUILD_STRING, ex.values.length, ex.line);
          break;
        case 'FormattedValue': {
          compileExprActive(ex.value);
          const hasSpec = ex.formatSpec !== null;
          if (hasSpec) compileExprActive(ex.formatSpec);
          cb.emit(OP.FORMAT_VALUE, { conv: ex.conversion, hasSpec }, ex.line);
          break;
        }
      }
    };

    void compileCompBody;
    void compileCompScope;

    compileStmts(bodyStmts);
    if (scope.kind === 'class' && scope.needsClassCell) {
      b.emit(OP.LOAD_CLOSURE, '__class__', b.currentLine);
      b.emit(OP.RETURN_VALUE, null, b.currentLine);
    } else {
      b.loadConst(null, b.currentLine);
      b.emit(OP.RETURN_VALUE, null, b.currentLine);
    }
    return b.build();
  }

  return compileCode(scopes.get(moduleAst), moduleAst.body, null);
}

exports.compileModule = compileModule;
exports.OP = OP;

    },
    // [8] src/py/vm.js
    8: function (exports, __req) {
// Explicit stack-frame Python 3 Bytecode VM with generators, closures, classes, exceptions & tracing

const { OP } = __req(7);
const { pyErr } = __req(5);
const { explainPythonError } = __req(9);
const { UNBOUND, STOP_ITER, ELLIPSIS, isObj, isPyInt, isPyBool, isPyFloat, isPyStr, isPyNone, isIntLike, isNumLike, asBigInt, asFloat, computeMRO, createBuiltinClasses, pyGetClass, pyTypeName, isSubclass, isInstance, lookupClassAttr, makeDictKey, pyBasicEq, rangeLen, rangeAt, rangeContains, pyReprBasic, pyStrBasic, pyBoolBasic, dictGetEntry, dictSetRaw, dictDeleteRaw, setAddRaw, setDeleteRaw, setHasRaw, adjustSlice, pyCompareBasic, compareOrder, pyFormatBasic, stableSortIndices, pyFloorDivBig, pyModBig, pyDivmodBig, pyDivmodFloat, pyFloorDivFloat, pyModFloat, pyTrueDivBig, pyPowBig, pyPowBigMod, parsePyInt, pyRoundNumber, pyFloatStr } = __req(10);
const { TraceRecorder, T_FRAME_PUSH, T_FRAME_POP, T_FRAME_LINE, T_LOCAL_SET, T_LOCAL_DEL, T_GLOBAL_SET, T_GLOBAL_DEL, T_CELL_SET, T_CELL_BIND, T_OBJ_NEW, T_SEQ_SPLICE, T_SEQ_SET, T_DICT_SET, T_DICT_DEL, T_SET_ADD, T_SET_DEL, T_ATTR_SET, T_ATTR_DEL, T_OBJ_META, T_STDOUT, T_EXC, T_EXC_CLEAR, EV_LINE, EV_CALL, EV_RETURN, EV_YIELD, EV_RESUME, EV_EXCEPTION, EV_FINISH } = __req(11);

class PyExceptionSignal {
  constructor(excObj) {
    this.excObj = excObj;
  }
}

class PythonVM {
  constructor(options = {}) {
    this.traceEnabled = options.trace !== false;
    this.maxSteps = options.maxSteps || 150000;
    this.maxRecursion = options.maxRecursion || 200;
    this.nextObjId = 1;
    this.nextFrameId = 1;
    this.nextCellId = 1;
    this.tracer = new TraceRecorder(this.traceEnabled);
    this.tracer.maxSteps = this.maxSteps;
    this.callStack = [];
    this.activeExcStack = [];
    this.stdout = '';
    this.stepCounter = 0;
    this.instrLimit = Math.max(2000000, this.maxSteps * 40);
    this.instrCount = 0;
    this.lastTracedLine = -1;
    this.lastTracedFrame = -1;
    this.pendingResumeGen = null;

    this.classes = createBuiltinClasses(() => this.allocId(false));
    this.globals = new Map();
    this.builtins = new Map();
    this.classCtors = new Map();
    this.modules = new Map();
    this.lastExcLine = 1;
    this._initBuiltins();
    this._initModules();
  }

  allocId(tracked = true) {
    const id = this.nextObjId++;
    void tracked;
    return id;
  }

  // --- Object Creators (with trace ops) ---
  mkList(items = []) {
    const obj = { id: this.allocId(), kind: 'list', items: items.slice() };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'list', { initItems: items.map((x) => this.tracer.encode(x)) }]);
    }
    return obj;
  }

  mkTuple(items = []) {
    const obj = { id: this.allocId(), kind: 'tuple', items: items.slice() };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'tuple', { initItems: items.map((x) => this.tracer.encode(x)) }]);
    }
    return obj;
  }

  mkDict(entries = null, subClass = null, defaultFactory = null) {
    const obj = {
      id: this.allocId(),
      kind: 'dict',
      buckets: new Map(),
      order: [],
      size: 0,
      subClass,
      defaultFactory,
    };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, subClass || 'dict', subClass ? { subClass } : null]);
    }
    if (entries) {
      for (const [k, v] of entries) this.dictSet(obj, k, v);
    }
    return obj;
  }

  mkSet(items = null, frozen = false) {
    const kind = frozen ? 'frozenset' : 'set';
    const obj = { id: this.allocId(), kind, buckets: new Map(), order: [], size: 0 };
    if (this.traceEnabled) this.tracer.pushOp([T_OBJ_NEW, obj.id, kind, null]);
    if (items) {
      for (const x of items) this.setAdd(obj, x);
    }
    return obj;
  }

  mkDeque(items = [], maxlen = null) {
    const obj = { id: this.allocId(), kind: 'deque', items: [], maxlen };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'deque', { maxlen }]);
    }
    for (const x of items) this.dequeAppend(obj, x);
    return obj;
  }

  mkRange(start, stop, step = 1n) {
    if (step === 0n) throw this.mkExc('ValueError', 'range() arg 3 must not be zero');
    const obj = { id: this.allocId(), kind: 'range', start, stop, step };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, obj.id, 'range', { repr: pyReprBasic(obj), start: start.toString(), stop: stop.toString(), step: step.toString() }]);
    }
    return obj;
  }

  mkSlice(start, stop, step) {
    return { id: this.allocId(false), kind: 'slice', start, stop, step };
  }

  mkCell(name, value = UNBOUND) {
    const id = this.nextCellId++;
    const cell = { id, kind: 'cell', name, value };
    if (this.traceEnabled && value !== UNBOUND) {
      this.tracer.pushOp([T_CELL_SET, id, name, false, null, this.tracer.encode(value)]);
    }
    return cell;
  }

  mkFunction(name, code, defaults = null, kwdefaults = null, closureCells = null, globals = this.globals) {
    const fn = {
      id: this.allocId(),
      kind: 'function',
      name,
      code,
      defaults, // array of values or null
      kwdefaults, // Map of name -> value or null
      closureCells, // Map of freevarName -> cell or null
      globals,
      attrs: new Map(),
    };
    if (this.traceEnabled) {
      const defRefs = defaults ? defaults.map((x) => this.tracer.encode(x)) : [];
      const closureList = closureCells
        ? Array.from(closureCells.entries()).map(([k, c]) => ({ name: k, cellId: c.id }))
        : [];
      const paramList = code.paramNames.slice();
      this.tracer.pushOp([T_OBJ_NEW, fn.id, 'function', { name, params: paramList, defaults: defRefs, closures: closureList, line: code.lines[0] || 1 }]);
    }
    return fn;
  }

  mkGenerator(name, frame) {
    const gen = { id: this.allocId(), kind: 'generator', name, frame, state: 'created', yielded: [] };
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, gen.id, 'generator', { name, line: frame.line, frameId: frame.id }]);
    }
    return gen;
  }

  mkInstance(cls, excArgs = undefined) {
    const inst = { id: this.allocId(), kind: 'instance', cls, attrs: new Map() };
    if (excArgs !== undefined) inst.excArgs = excArgs;
    if (this.traceEnabled && !cls.mro.includes(this.classes.BaseException)) {
      this.tracer.pushOp([T_OBJ_NEW, inst.id, 'instance', { className: cls.name }]);
    } else if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_NEW, inst.id, 'instance', { className: cls.name }]);
    }
    return inst;
  }

  mkBuiltin(name, fn) {
    return { id: this.allocId(false), kind: 'builtin_fn', name, fn };
  }

  mkBoundMethod(self, func, ownerCls = null) {
    return { id: this.allocId(false), kind: 'bound_method', self, func, ownerCls };
  }

  mkModule(name, exportsObj) {
    const dict = new Map(Object.entries(exportsObj));
    const mod = { id: this.allocId(false), kind: 'module', name, attrs: dict };
    this.modules.set(name, mod);
    return mod;
  }

  mkExc(pyType, msg = '') {
    const cls = this.classes[pyType] || this.classes.Exception;
    const args = msg === '' ? [] : [msg];
    const inst = { id: this.allocId(), kind: 'instance', cls, attrs: new Map(), excArgs: args };
    return new PyExceptionSignal(inst);
  }

  toExcSignal(err) {
    if (err instanceof PyExceptionSignal) return err;
    const pyType = err && err.pyType ? err.pyType : 'RuntimeError';
    const msg = err && err.message ? err.message : String(err);
    return this.mkExc(pyType, msg);
  }

  // --- Mutating Helpers with Trace Ops ---
  seqSet(obj, idx, val) {
    const old = obj.items[idx];
    obj.items[idx] = val;
    if (this.traceEnabled) {
      this.tracer.pushOp([T_SEQ_SET, obj.id, idx, this.tracer.encode(old), this.tracer.encode(val)]);
    }
  }

  seqSplice(obj, start, deleteCount, inserted = []) {
    const deleted = obj.items.splice(start, deleteCount, ...inserted);
    if (this.traceEnabled && (deleted.length > 0 || inserted.length > 0)) {
      this.tracer.pushOp([
        T_SEQ_SPLICE,
        obj.id,
        start,
        deleted.map((x) => this.tracer.encode(x)),
        inserted.map((x) => this.tracer.encode(x)),
      ]);
    }
    return deleted;
  }

  dequeAppend(dq, val) {
    if (dq.maxlen !== null && dq.maxlen === 0) return;
    if (dq.maxlen !== null && dq.items.length >= dq.maxlen) {
      this.seqSplice(dq, 0, 1, []);
    }
    this.seqSplice(dq, dq.items.length, 0, [val]);
  }

  dequeAppendLeft(dq, val) {
    if (dq.maxlen !== null && dq.maxlen === 0) return;
    if (dq.maxlen !== null && dq.items.length >= dq.maxlen) {
      this.seqSplice(dq, dq.items.length - 1, 1, []);
    }
    this.seqSplice(dq, 0, 0, [val]);
  }

  dictSet(dict, key, value) {
    const res = dictSetRaw(dict, key, value);
    if (this.traceEnabled) {
      this.tracer.pushOp([
        T_DICT_SET,
        dict.id,
        res.hk,
        this.tracer.encode(res.entry.key),
        res.existed,
        res.existed ? this.tracer.encode(res.oldValue) : null,
        this.tracer.encode(value),
      ]);
    }
  }

  dictDelete(dict, key) {
    const res = dictDeleteRaw(dict, key);
    if (!res) throw this.mkExc('KeyError', pyReprBasic(key));
    if (this.traceEnabled) {
      this.tracer.pushOp([
        T_DICT_DEL,
        dict.id,
        res.hk,
        this.tracer.encode(res.entry.key),
        this.tracer.encode(res.entry.value),
        res.idx,
      ]);
    }
    return res.entry.value;
  }

  setAdd(setObj, key) {
    const res = setAddRaw(setObj, key);
    if (res.added && this.traceEnabled) {
      this.tracer.pushOp([T_SET_ADD, setObj.id, res.hk, this.tracer.encode(key)]);
    }
    return res.added;
  }

  setDelete(setObj, key) {
    const res = setDeleteRaw(setObj, key);
    if (!res) throw this.mkExc('KeyError', pyReprBasic(key));
    if (this.traceEnabled) {
      this.tracer.pushOp([T_SET_DEL, setObj.id, res.hk, this.tracer.encode(res.entry.key), res.idx]);
    }
  }

  setAttrRaw(obj, attr, val) {
    if (!obj.attrs) obj.attrs = new Map();
    const hadOld = obj.attrs.has(attr);
    const oldVal = hadOld ? obj.attrs.get(attr) : null;
    obj.attrs.set(attr, val);
    if (this.traceEnabled) {
      this.tracer.pushOp([T_ATTR_SET, obj.id, attr, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
    }
  }

  delAttrRaw(obj, attr) {
    if (!obj.attrs || !obj.attrs.has(attr)) {
      throw this.mkExc('AttributeError', `'${pyTypeName(obj, this.classes)}' object has no attribute '${attr}'`);
    }
    const oldVal = obj.attrs.get(attr);
    obj.attrs.delete(attr);
    if (this.traceEnabled) {
      this.tracer.pushOp([T_ATTR_DEL, obj.id, attr, this.tracer.encode(oldVal)]);
    }
  }

  setLocal(frame, name, val) {
    const hadOld = frame.locals.has(name);
    const oldVal = hadOld ? frame.locals.get(name) : null;
    frame.locals.set(name, val);
    if (this.traceEnabled && name !== '.0') {
      if (frame.isModule) {
        this.tracer.pushOp([T_GLOBAL_SET, name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
      } else {
        this.tracer.pushOp([T_LOCAL_SET, frame.id, name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
      }
    }
  }

  delLocal(frame, name) {
    if (!frame.locals.has(name)) {
      throw this.mkExc(frame.isModule ? 'NameError' : 'UnboundLocalError',
        frame.isModule ? `name '${name}' is not defined` : `local variable '${name}' referenced before assignment`);
    }
    const oldVal = frame.locals.get(name);
    frame.locals.delete(name);
    if (this.traceEnabled && name !== '.0') {
      if (frame.isModule) this.tracer.pushOp([T_GLOBAL_DEL, name, this.tracer.encode(oldVal)]);
      else this.tracer.pushOp([T_LOCAL_DEL, frame.id, name, this.tracer.encode(oldVal)]);
    }
  }

  setGlobal(name, val) {
    const hadOld = this.globals.has(name);
    const oldVal = hadOld ? this.globals.get(name) : null;
    this.globals.set(name, val);
    if (this.traceEnabled) {
      this.tracer.pushOp([T_GLOBAL_SET, name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
    }
  }

  setCell(cell, val) {
    const hadOld = cell.value !== UNBOUND;
    const oldVal = hadOld ? cell.value : null;
    cell.value = val;
    if (this.traceEnabled) {
      this.tracer.pushOp([T_CELL_SET, cell.id, cell.name, hadOld, hadOld ? this.tracer.encode(oldVal) : null, this.tracer.encode(val)]);
    }
  }

  emitStdout(text) {
    if (!text) return;
    this.stdout += text;
    if (this.traceEnabled) {
      this.tracer.stdout = this.stdout;
      this.tracer.pushOp([T_STDOUT, text]);
    }
  }

  // --- Rich Python Operations (support dunders!) ---
  pyStr(v) {
    if (typeof v === 'string') return v;
    if (v && v.kind === 'instance') {
      const m = lookupClassAttr(v.cls, '__str__') || lookupClassAttr(v.cls, '__repr__');
      if (m) return String(this.callMethodVal(v, m.value, [], []));
    }
    return pyStrBasic(v);
  }

  pyRepr(v) {
    if (v && v.kind === 'instance') {
      const m = lookupClassAttr(v.cls, '__repr__');
      if (m) return String(this.callMethodVal(v, m.value, [], []));
    }
    return pyReprBasic(v);
  }

  pyBool(v) {
    if (v && v.kind === 'instance') {
      const mb = lookupClassAttr(v.cls, '__bool__');
      if (mb) {
        const res = this.callMethodVal(v, mb.value, [], []);
        if (typeof res !== 'boolean') throw this.mkExc('TypeError', `__bool__ should return bool, returned ${pyTypeName(res, this.classes)}`);
        return res;
      }
      const ml = lookupClassAttr(v.cls, '__len__');
      if (ml) {
        const res = this.callMethodVal(v, ml.value, [], []);
        return asBigInt(res) !== 0n;
      }
    }
    return pyBoolBasic(v);
  }

  pyLen(v) {
    if (typeof v === 'string') return BigInt(Array.from(v).length);
    if (v && (v.kind === 'list' || v.kind === 'tuple' || v.kind === 'deque')) return BigInt(v.items.length);
    if (v && (v.kind === 'dict' || v.kind === 'set' || v.kind === 'frozenset')) return BigInt(v.size);
    if (v && v.kind === 'range') return rangeLen(v);
    if (v && v.kind === 'instance') {
      const m = lookupClassAttr(v.cls, '__len__');
      if (m) {
        const r = this.callMethodVal(v, m.value, [], []);
        if (!isIntLike(r)) throw this.mkExc('TypeError', `'${pyTypeName(r, this.classes)}' object cannot be interpreted as an integer`);
        const bi = asBigInt(r);
        if (bi < 0n) throw this.mkExc('ValueError', '__len__() should return >= 0');
        return bi;
      }
    }
    throw this.mkExc('TypeError', `object of type '${pyTypeName(v, this.classes)}' has no len()`);
  }

  pyEq(a, b) {
    if (a && a.kind === 'instance') {
      const m = lookupClassAttr(a.cls, '__eq__');
      if (m) {
        const r = this.callMethodVal(a, m.value, [b], []);
        if (r && r.kind === 'instance' && r.cls === this.classes.object) return a === b;
        return this.pyBool(r);
      }
    }
    if (b && b.kind === 'instance') {
      const m = lookupClassAttr(b.cls, '__eq__');
      if (m) {
        const r = this.callMethodVal(b, m.value, [a], []);
        return this.pyBool(r);
      }
    }
    return pyBasicEq(a, b);
  }

  pyCompare(a, b, op) {
    if (op === 'is') return a === b;
    if (op === 'is not') return a !== b;
    if (op === 'in') return this.pyContains(b, a);
    if (op === 'not in') return !this.pyContains(b, a);
    if (op === '==') return this.pyEq(a, b);
    if (op === '!=') {
      if (a && a.kind === 'instance') {
        const m = lookupClassAttr(a.cls, '__ne__');
        if (m) return this.pyBool(this.callMethodVal(a, m.value, [b], []));
      }
      return !this.pyEq(a, b);
    }

    // Custom dunder comparisons
    const dunderMap = { '<': '__lt__', '<=': '__le__', '>': '__gt__', '>=': '__ge__' };
    if (a && a.kind === 'instance') {
      const m = lookupClassAttr(a.cls, dunderMap[op]);
      if (m) return this.pyBool(this.callMethodVal(a, m.value, [b], []));
    }
    // Set subset/superset operators
    if (a && b && (a.kind === 'set' || a.kind === 'frozenset') && (b.kind === 'set' || b.kind === 'frozenset')) {
      const isSub = a.order.every((e) => setHasRaw(b, e.key));
      const isSup = b.order.every((e) => setHasRaw(a, e.key));
      if (op === '<=') return isSub;
      if (op === '<') return isSub && a.size < b.size;
      if (op === '>=') return isSup;
      if (op === '>') return isSup && a.size > b.size;
    }
    try {
      return pyCompareBasic(a, b, op);
    } catch (e) {
      throw this.mkExc('TypeError', `'${op}' not supported between instances of '${pyTypeName(a, this.classes)}' and '${pyTypeName(b, this.classes)}'`);
    }
  }

  pyContains(container, item) {
    if (typeof container === 'string') {
      if (typeof item !== 'string') throw this.mkExc('TypeError', `'in <string>' requires string as left operand, not ${pyTypeName(item, this.classes)}`);
      return container.includes(item);
    }
    if (container && (container.kind === 'list' || container.kind === 'tuple' || container.kind === 'deque')) {
      return container.items.some((x) => x === item || this.pyEq(x, item));
    }
    if (container && container.kind === 'dict') return dictGetEntry(container, item) !== null;
    if (container && (container.kind === 'set' || container.kind === 'frozenset')) return setHasRaw(container, item);
    if (container && container.kind === 'range') return rangeContains(container, item);
    if (container && container.kind === 'instance') {
      const mc = lookupClassAttr(container.cls, '__contains__');
      if (mc) return this.pyBool(this.callMethodVal(container, mc.value, [item], []));
    }
    // Fallback: iterate
    const it = this.getIter(container);
    while (true) {
      const next = this.iterNext(it);
      if (next === STOP_ITER) return false;
      if (next === item || this.pyEq(next, item)) return true;
    }
  }

  getIter(obj) {
    if (obj && obj.kind === 'iter') return obj;
    if (obj && obj.kind === 'generator') return obj;
    if (typeof obj === 'string') {
      return { kind: 'iter', items: Array.from(obj), idx: 0 };
    }
    if (obj && (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque')) {
      return { kind: 'iter', seq: obj, idx: 0 };
    }
    if (obj && obj.kind === 'dict') {
      return { kind: 'iter', items: obj.order.map((e) => e.key), idx: 0 };
    }
    if (obj && (obj.kind === 'set' || obj.kind === 'frozenset')) {
      return { kind: 'iter', items: obj.order.map((e) => e.key), idx: 0 };
    }
    if (obj && obj.kind === 'range') {
      return { kind: 'iter', range: obj, cur: obj.start };
    }
    if (obj && obj.kind === 'instance') {
      const mi = lookupClassAttr(obj.cls, '__iter__');
      if (mi) return this.callMethodVal(obj, mi.value, [], []);
      const mg = lookupClassAttr(obj.cls, '__getitem__');
      if (mg) return { kind: 'iter_getitem', target: obj, idx: 0n };
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object is not iterable`);
  }

  iterNext(it) {
    if (it && it.kind === 'generator') {
      return this.stepGenerator(it, null, null);
    }
    if (it && it.kind === 'iter') {
      if (it.seq) {
        if (it.idx >= it.seq.items.length) return STOP_ITER;
        return it.seq.items[it.idx++];
      }
      if (it.range) {
        const r = it.range;
        if (r.step > 0n ? it.cur >= r.stop : it.cur <= r.stop) return STOP_ITER;
        const val = it.cur;
        it.cur += r.step;
        return val;
      }
      if (it.fn) return it.fn();
      if (it.idx >= it.items.length) return STOP_ITER;
      return it.items[it.idx++];
    }
    if (it && it.kind === 'iter_getitem') {
      try {
        const val = this.getItem(it.target, it.idx);
        it.idx += 1n;
        return val;
      } catch (e) {
        if (e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(this.classes.IndexError)) {
          return STOP_ITER;
        }
        throw e;
      }
    }
    if (it && it.kind === 'instance') {
      const mn = lookupClassAttr(it.cls, '__next__');
      if (mn) {
        try {
          return this.callMethodVal(it, mn.value, [], []);
        } catch (e) {
          if (e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(this.classes.StopIteration)) {
            return STOP_ITER;
          }
          throw e;
        }
      }
    }
    throw this.mkExc('TypeError', `'${pyTypeName(it, this.classes)}' object is not an iterator`);
  }

  iterToArray(obj) {
    if (obj && (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque')) {
      return obj.items.slice();
    }
    const it = this.getIter(obj);
    const out = [];
    let guard = 0;
    while (true) {
      if (++guard > 200000) throw this.mkExc('RuntimeError', 'Iteration limit exceeded');
      const v = this.iterNext(it);
      if (v === STOP_ITER) break;
      out.push(v);
    }
    return out;
  }

  // --- Subscript get/set/del ---
  getItem(obj, key) {
    if (typeof obj === 'string') {
      const cps = Array.from(obj);
      if (key && key.kind === 'slice') {
        const { indices } = adjustSlice(cps.length, key.start, key.stop, key.step);
        return indices.map((i) => cps[i]).join('');
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `string indices must be integers, not '${pyTypeName(key, this.classes)}'`);
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += cps.length;
      if (idx < 0 || idx >= cps.length) throw this.mkExc('IndexError', 'string index out of range');
      return cps[idx];
    }
    if (obj && (obj.kind === 'list' || obj.kind === 'tuple' || obj.kind === 'deque')) {
      if (key && key.kind === 'slice') {
        if (obj.kind === 'deque') throw this.mkExc('TypeError', "sequence index must be integer, not 'slice'");
        const { indices } = adjustSlice(obj.items.length, key.start, key.stop, key.step);
        const sliced = indices.map((i) => obj.items[i]);
        return obj.kind === 'list' ? this.mkList(sliced) : this.mkTuple(sliced);
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `${obj.kind} indices must be integers or slices, not ${pyTypeName(key, this.classes)}`);
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += obj.items.length;
      if (idx < 0 || idx >= obj.items.length) throw this.mkExc('IndexError', `${obj.kind} index out of range`);
      return obj.items[idx];
    }
    if (obj && obj.kind === 'dict') {
      const entry = dictGetEntry(obj, key);
      if (entry) return entry.value;
      if (obj.subClass === 'Counter') return 0n;
      if (obj.subClass === 'defaultdict' && obj.defaultFactory !== null) {
        const val = this.callValue(obj.defaultFactory, [], []);
        this.dictSet(obj, key, val);
        return val;
      }
      throw this.mkExc('KeyError', pyReprBasic(key));
    }
    if (obj && obj.kind === 'range') {
      if (key && key.kind === 'slice') {
        const len = rangeLen(obj);
        const { indices } = adjustSlice(Number(len), key.start, key.stop, key.step);
        if (indices.length === 0) return this.mkRange(0n, 0n, 1n);
        const newStart = obj.start + BigInt(indices[0]) * obj.step;
        const newStep = obj.step * (key.step === null ? 1n : asBigInt(key.step));
        const newStop = newStart + BigInt(indices.length) * newStep;
        return this.mkRange(newStart, newStop, newStep);
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `range indices must be integers or slices, not ${pyTypeName(key, this.classes)}`);
      return rangeAt(obj, asBigInt(key));
    }
    if (obj && obj.kind === 'instance') {
      const m = lookupClassAttr(obj.cls, '__getitem__');
      if (m) return this.callMethodVal(obj, m.value, [key], []);
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object is not subscriptable`);
  }

  setItem(obj, key, val) {
    if (obj && (obj.kind === 'list' || obj.kind === 'deque')) {
      if (key && key.kind === 'slice') {
        if (obj.kind === 'deque') throw this.mkExc('TypeError', "sequence index must be integer, not 'slice'");
        const vals = this.iterToArray(val);
        const { indices, lo, hi, step } = adjustSlice(obj.items.length, key.start, key.stop, key.step);
        if (step === 1) {
          const start = Math.max(0, lo);
          const end = Math.max(start, hi);
          this.seqSplice(obj, start, end - start, vals);
        } else {
          if (vals.length !== indices.length) {
            throw this.mkExc('ValueError', `attempt to assign sequence of size ${vals.length} to extended slice of size ${indices.length}`);
          }
          for (let i = 0; i < indices.length; i++) this.seqSet(obj, indices[i], vals[i]);
        }
        return;
      }
      if (!isIntLike(key)) throw this.mkExc('TypeError', `${obj.kind} indices must be integers or slices`);
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += obj.items.length;
      if (idx < 0 || idx >= obj.items.length) throw this.mkExc('IndexError', `${obj.kind} assignment index out of range`);
      this.seqSet(obj, idx, val);
      return;
    }
    if (obj && obj.kind === 'dict') {
      this.dictSet(obj, key, val);
      return;
    }
    if (obj && obj.kind === 'instance') {
      const m = lookupClassAttr(obj.cls, '__setitem__');
      if (m) { this.callMethodVal(obj, m.value, [key, val], []); return; }
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object does not support item assignment`);
  }

  delItem(obj, key) {
    if (obj && (obj.kind === 'list' || obj.kind === 'deque')) {
      if (key && key.kind === 'slice') {
        const { indices, lo, hi, step } = adjustSlice(obj.items.length, key.start, key.stop, key.step);
        if (step === 1) this.seqSplice(obj, Math.max(0, lo), Math.max(0, hi - lo), []);
        else {
          const desc = [...indices].sort((a, b) => b - a);
          for (const i of desc) this.seqSplice(obj, i, 1, []);
        }
        return;
      }
      let idx = Number(asBigInt(key));
      if (idx < 0) idx += obj.items.length;
      if (idx < 0 || idx >= obj.items.length) throw this.mkExc('IndexError', 'list assignment index out of range');
      this.seqSplice(obj, idx, 1, []);
      return;
    }
    if (obj && obj.kind === 'dict') {
      this.dictDelete(obj, key);
      return;
    }
    if (obj && obj.kind === 'instance') {
      const m = lookupClassAttr(obj.cls, '__delitem__');
      if (m) { this.callMethodVal(obj, m.value, [key], []); return; }
    }
    throw this.mkExc('TypeError', `'${pyTypeName(obj, this.classes)}' object does not support item deletion`);
  }

  // --- Unary / Binary / Inplace Operations ---
  unaryOp(op, x) {
    if (op === 'not') return !this.pyBool(x);
    if (x && x.kind === 'instance') {
      const d = op === '-' ? '__neg__' : op === '+' ? '__pos__' : '__invert__';
      const m = lookupClassAttr(x.cls, d);
      if (m) return this.callMethodVal(x, m.value, [], []);
    }
    if (op === '-') {
      if (isIntLike(x)) return -asBigInt(x);
      if (typeof x === 'number') return -x;
    } else if (op === '+') {
      if (isIntLike(x)) return asBigInt(x);
      if (typeof x === 'number') return x;
    } else if (op === '~') {
      if (isIntLike(x)) return ~asBigInt(x);
    }
    throw this.mkExc('TypeError', `bad operand type for unary ${op}: '${pyTypeName(x, this.classes)}'`);
  }

  binaryOp(op, a, b, inplace = false) {
    // In-place list/set/dict special semantics!
    if (inplace && a && a.kind === 'list') {
      if (op === '+') {
        const extra = this.iterToArray(b);
        this.seqSplice(a, a.items.length, 0, extra);
        return a;
      }
      if (op === '*' && isIntLike(b)) {
        const n = Number(asBigInt(b));
        if (n <= 0) this.seqSplice(a, 0, a.items.length, []);
        else if (n > 1) {
          const orig = a.items.slice();
          const add = [];
          for (let i = 1; i < n; i++) add.push(...orig);
          this.seqSplice(a, a.items.length, 0, add);
        }
        return a;
      }
    }
    if (inplace && a && a.kind === 'set' && (b && (b.kind === 'set' || b.kind === 'frozenset'))) {
      if (op === '|') { for (const e of b.order) this.setAdd(a, e.key); return a; }
      if (op === '&') {
        for (const e of a.order.slice()) if (!setHasRaw(b, e.key)) this.setDelete(a, e.key);
        return a;
      }
      if (op === '-') {
        for (const e of b.order) if (setHasRaw(a, e.key)) this.setDelete(a, e.key);
        return a;
      }
      if (op === '^') {
        for (const e of b.order) {
          if (setHasRaw(a, e.key)) this.setDelete(a, e.key);
          else this.setAdd(a, e.key);
        }
        return a;
      }
    }
    if (inplace && a && a.kind === 'dict' && op === '|' && b && b.kind === 'dict') {
      for (const e of b.order) this.dictSet(a, e.key, e.value);
      return a;
    }

    // Dunder dispatch for user instances
    if (a && a.kind === 'instance') {
      const dm = { '+': '__add__', '-': '__sub__', '*': '__mul__', '/': '__truediv__', '//': '__floordiv__', '%': '__mod__', '**': '__pow__', '&': '__and__', '|': '__or__', '^': '__xor__', '<<': '__lshift__', '>>': '__rshift__' }[op];
      if (inplace) {
        const im = lookupClassAttr(a.cls, '__i' + dm.slice(2));
        if (im) return this.callMethodVal(a, im.value, [b], []);
      }
      const m = lookupClassAttr(a.cls, dm);
      if (m) return this.callMethodVal(a, m.value, [b], []);
    }
    if (b && b.kind === 'instance') {
      const rm = { '+': '__radd__', '-': '__rsub__', '*': '__rmul__', '/': '__rtruediv__', '//': '__rfloordiv__', '%': '__rmod__', '**': '__rpow__' }[op];
      if (rm) {
        const m = lookupClassAttr(b.cls, rm);
        if (m) return this.callMethodVal(b, m.value, [a], []);
      }
    }

    // Strings
    if (typeof a === 'string' && typeof b === 'string') {
      if (op === '+') return a + b;
      if (op === '%') return this.strPercentFormat(a, b);
    }
    if (typeof a === 'string' && op === '%') return this.strPercentFormat(a, b);
    if ((typeof a === 'string' && isIntLike(b)) && op === '*') {
      const n = Number(asBigInt(b));
      return n <= 0 ? '' : a.repeat(n);
    }
    if ((isIntLike(a) && typeof b === 'string') && op === '*') {
      const n = Number(asBigInt(a));
      return n <= 0 ? '' : b.repeat(n);
    }

    // Sequences (+ and *)
    if (a && b && a.kind === 'list' && b.kind === 'list' && op === '+') {
      return this.mkList([...a.items, ...b.items]);
    }
    if (a && b && a.kind === 'tuple' && b.kind === 'tuple' && op === '+') {
      return this.mkTuple([...a.items, ...b.items]);
    }
    if (a && (a.kind === 'list' || a.kind === 'tuple') && isIntLike(b) && op === '*') {
      const n = Number(asBigInt(b));
      const out = [];
      for (let i = 0; i < Math.max(0, n); i++) out.push(...a.items);
      return a.kind === 'list' ? this.mkList(out) : this.mkTuple(out);
    }
    if (isIntLike(a) && b && (b.kind === 'list' || b.kind === 'tuple') && op === '*') {
      const n = Number(asBigInt(a));
      const out = [];
      for (let i = 0; i < Math.max(0, n); i++) out.push(...b.items);
      return b.kind === 'list' ? this.mkList(out) : this.mkTuple(out);
    }

    // Dict merge `|`
    if (a && b && a.kind === 'dict' && b.kind === 'dict' && op === '|') {
      const d = this.mkDict();
      for (const e of a.order) this.dictSet(d, e.key, e.value);
      for (const e of b.order) this.dictSet(d, e.key, e.value);
      return d;
    }

    // Set operations
    if (a && b && (a.kind === 'set' || a.kind === 'frozenset') && (b.kind === 'set' || b.kind === 'frozenset')) {
      const frozen = a.kind === 'frozenset';
      if (op === '|') return this.mkSet([...a.order.map((e) => e.key), ...b.order.map((e) => e.key)], frozen);
      if (op === '&') return this.mkSet(a.order.filter((e) => setHasRaw(b, e.key)).map((e) => e.key), frozen);
      if (op === '-') return this.mkSet(a.order.filter((e) => !setHasRaw(b, e.key)).map((e) => e.key), frozen);
      if (op === '^') {
        const res = [];
        for (const e of a.order) if (!setHasRaw(b, e.key)) res.push(e.key);
        for (const e of b.order) if (!setHasRaw(a, e.key)) res.push(e.key);
        return this.mkSet(res, frozen);
      }
    }

    // Numbers
    if (isNumLike(a) && isNumLike(b)) {
      const bothInt = isIntLike(a) && isIntLike(b);
      if (bothInt) {
        const x = asBigInt(a);
        const y = asBigInt(b);
        switch (op) {
          case '+': return x + y;
          case '-': return x - y;
          case '*': return x * y;
          case '/': return pyTrueDivBig(x, y);
          case '//': return pyFloorDivBig(x, y);
          case '%': return pyModBig(x, y);
          case '**': return pyPowBig(x, y);
          case '&': return x & y;
          case '|': return x | y;
          case '^': return x ^ y;
          case '<<':
            if (y < 0n) throw this.mkExc('ValueError', 'negative shift count');
            return x << y;
          case '>>':
            if (y < 0n) throw this.mkExc('ValueError', 'negative shift count');
            return x >> y;
        }
      } else {
        const x = asFloat(a);
        const y = asFloat(b);
        switch (op) {
          case '+': return x + y;
          case '-': return x - y;
          case '*': return x * y;
          case '/':
            if (y === 0) throw this.mkExc('ZeroDivisionError', 'float division by zero');
            return x / y;
          case '//': return pyFloorDivFloat(x, y);
          case '%': return pyModFloat(x, y);
          case '**':
            if (x === 0 && y < 0) throw this.mkExc('ZeroDivisionError', '0.0 cannot be raised to a negative power');
            return Math.pow(x, y);
        }
      }
    }

    throw this.mkExc('TypeError', `unsupported operand type(s) for ${op}: '${pyTypeName(a, this.classes)}' and '${pyTypeName(b, this.classes)}'`);
  }

  strPercentFormat(fmt, arg) {
    const args = (arg && arg.kind === 'tuple') ? arg.items : [arg];
    let idx = 0;
    return fmt.replace(/%([+\- #0]*)(\d*)?(?:\.(\d+))?([sdfeExXo%r])/g, (full, flags, width, prec, code) => {
      if (code === '%') return '%';
      const val = args[idx++];
      if (code === 's') return this.pyStr(val);
      if (code === 'r') return this.pyRepr(val);
      const spec = `${flags}${width || ''}${prec !== undefined ? '.' + prec : ''}${code}`;
      return pyFormatBasic(val, spec);
    });
  }

  // --- Attribute Get / Set / Del ---
  getAttr(obj, name) {
    if (obj === null) {
      throw this.mkExc('AttributeError', `'NoneType' object has no attribute '${name}'`);
    }
    if (obj.kind === 'module') {
      if (obj.attrs.has(name)) return obj.attrs.get(name);
      throw this.mkExc('AttributeError', `module '${obj.name}' has no attribute '${name}'`);
    }
    if (obj.kind === 'class') {
      if (name === '__name__') return obj.name;
      if (name === '__bases__') return this.mkTuple(obj.bases || []);
      if (name === '__mro__') return this.mkTuple(obj.mro || []);
      const found = lookupClassAttr(obj, name);
      if (found) {
        const val = found.value;
        if (val && val.kind === 'staticmethod_obj') return val.fn;
        if (val && val.kind === 'classmethod_obj') return this.mkBoundMethod(obj, val.fn, obj);
        return val;
      }
      throw this.mkExc('AttributeError', `type object '${obj.name}' has no attribute '${name}'`);
    }
    if (obj.kind === 'property_obj' && obj.attrs && obj.attrs.has(name)) {
      return obj.attrs.get(name);
    }
    if (obj.kind === 'super_obj') {
      const mro = obj.selfCls.mro;
      const startIdx = mro.indexOf(obj.startCls) + 1;
      for (let i = startIdx; i < mro.length; i++) {
        const c = mro[i];
        if (c.attrs.has(name)) {
          const val = c.attrs.get(name);
          if (val && val.kind === 'staticmethod_obj') return val.fn;
          if (val && val.kind === 'classmethod_obj') return this.mkBoundMethod(obj.selfCls, val.fn, c);
          if (val && val.kind === 'function') return this.mkBoundMethod(obj.self, val, c);
          return val;
        }
      }
      throw this.mkExc('AttributeError', `'super' object has no attribute '${name}'`);
    }
    if (obj.kind === 'instance') {
      // Check data descriptor (property with setter) first
      const clsAttr = lookupClassAttr(obj.cls, name);
      if (clsAttr && clsAttr.value && clsAttr.value.kind === 'property_obj') {
        if (clsAttr.value.fget) return this.callValue(clsAttr.value.fget, [obj], []);
      }
      if (obj.attrs.has(name)) return obj.attrs.get(name);
      if (clsAttr) {
        const val = clsAttr.value;
        if (val && val.kind === 'staticmethod_obj') return val.fn;
        if (val && val.kind === 'classmethod_obj') return this.mkBoundMethod(obj.cls, val.fn, clsAttr.owner);
        if (val && (val.kind === 'function' || val.kind === 'builtin_fn')) return this.mkBoundMethod(obj, val, clsAttr.owner);
        return val;
      }
      const ga = lookupClassAttr(obj.cls, '__getattr__');
      if (ga) return this.callMethodVal(obj, ga.value, [name], []);
      throw this.mkExc('AttributeError', `'${obj.cls.name}' object has no attribute '${name}'`);
    }
    if (obj.kind === 'function' && obj.attrs && obj.attrs.has(name)) {
      return obj.attrs.get(name);
    }
    if (obj.kind === 'function' && name === '__name__') return obj.name;
    if (obj.kind === 'function' && name === '__defaults__') {
      return obj.defaults ? this.mkTuple(obj.defaults) : null;
    }
    if (obj.kind === 'class' && name === '__name__') return obj.name;
    // Built-in type methods
    const method = this._lookupBuiltinMethod(obj, name);
    if (method) return method;
    throw this.mkExc('AttributeError', `'${pyTypeName(obj, this.classes)}' object has no attribute '${name}'`);
  }

  setAttr(obj, name, val) {
    if (obj && obj.kind === 'instance') {
      const clsAttr = lookupClassAttr(obj.cls, name);
      if (clsAttr && clsAttr.value && clsAttr.value.kind === 'property_obj') {
        if (!clsAttr.value.fset) throw this.mkExc('AttributeError', `property '${name}' has no setter`);
        this.callValue(clsAttr.value.fset, [obj, val], []);
        return;
      }
      this.setAttrRaw(obj, name, val);
      return;
    }
    if (obj && (obj.kind === 'class' || obj.kind === 'function' || obj.kind === 'module')) {
      this.setAttrRaw(obj, name, val);
      return;
    }
    throw this.mkExc('AttributeError', `'${pyTypeName(obj, this.classes)}' object has no attribute '${name}'`);
  }

  // --- Built-in Methods for str, list, dict, set, tuple, deque, generator ---
  _lookupBuiltinMethod(obj, name) {
    const vm = this;
    if (typeof obj === 'string') {
      const strMethods = {
        lower: () => obj.toLowerCase(),
        upper: () => obj.toUpperCase(),
        casefold: () => obj.toLowerCase(),
        capitalize: () => obj ? obj[0].toUpperCase() + obj.slice(1).toLowerCase() : '',
        title: () => obj.replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()),
        swapcase: () => Array.from(obj).map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
        strip: (chars = null) => pyStrip(obj, chars, true, true),
        lstrip: (chars = null) => pyStrip(obj, chars, true, false),
        rstrip: (chars = null) => pyStrip(obj, chars, false, true),
        split: (sep = null, maxsplit = -1n) => {
          const ms = Number(asBigInt(maxsplit));
          if (sep === null) {
            const trimmed = obj.trim();
            if (!trimmed) return vm.mkList([]);
            if (ms < 0) return vm.mkList(trimmed.split(/\s+/));
            const out = [];
            let rest = trimmed;
            for (let i = 0; i < ms; i++) {
              const m = rest.match(/\s+/);
              if (!m) break;
              out.push(rest.slice(0, m.index));
              rest = rest.slice(m.index + m[0].length);
            }
            out.push(rest);
            return vm.mkList(out);
          }
          if (sep === '') throw vm.mkExc('ValueError', 'empty separator');
          if (ms < 0) return vm.mkList(obj.split(sep));
          const out = [];
          let start = 0;
          for (let i = 0; i < ms; i++) {
            const idx = obj.indexOf(sep, start);
            if (idx === -1) break;
            out.push(obj.slice(start, idx));
            start = idx + sep.length;
          }
          out.push(obj.slice(start));
          return vm.mkList(out);
        },
        rsplit: (sep = null, maxsplit = -1n) => {
          const ms = Number(asBigInt(maxsplit));
          if (sep === null) {
            const all = obj.trim() ? obj.trim().split(/\s+/) : [];
            if (ms < 0 || ms >= all.length) return vm.mkList(all);
            const cut = all.length - ms;
            return vm.mkList([all.slice(0, cut).join(' '), ...all.slice(cut)]);
          }
          const parts = obj.split(sep);
          if (ms < 0 || ms >= parts.length) return vm.mkList(parts);
          const cut = parts.length - ms;
          return vm.mkList([parts.slice(0, cut).join(sep), ...parts.slice(cut)]);
        },
        splitlines: (keepends = false) => {
          if (!obj) return vm.mkList([]);
          const parts = obj.split(/(\r\n|\r|\n)/);
          const out = [];
          for (let i = 0; i < parts.length; i += 2) {
            const line = parts[i];
            const end = parts[i + 1] || '';
            if (i === parts.length - 1 && line === '') break;
            out.push(vm.pyBool(keepends) ? line + end : line);
          }
          return vm.mkList(out);
        },
        join: (iterable) => {
          const items = vm.iterToArray(iterable);
          for (const x of items) {
            if (typeof x !== 'string') throw vm.mkExc('TypeError', `sequence item: expected str instance, ${pyTypeName(x, vm.classes)} found`);
          }
          return items.join(obj);
        },
        replace: (oldS, newS, count = -1n) => {
          const c = Number(asBigInt(count));
          if (c < 0) return obj.split(oldS).join(newS);
          let res = obj;
          let idx = 0;
          let n = 0;
          let out = '';
          while (n < c) {
            const hit = res.indexOf(oldS, idx);
            if (hit === -1) break;
            out += res.slice(idx, hit) + newS;
            idx = hit + (oldS.length || 1);
            if (oldS === '') {
              if (hit < res.length) out += res[hit];
            }
            n++;
          }
          return out + res.slice(idx);
        },
        find: (sub, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const idx = obj.slice(s, e).indexOf(sub);
          return BigInt(idx === -1 ? -1 : idx + s);
        },
        rfind: (sub, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const idx = obj.slice(s, e).lastIndexOf(sub);
          return BigInt(idx === -1 ? -1 : idx + s);
        },
        index: (sub, start = 0n, end = null) => {
          const r = strMethods.find(sub, start, end);
          if (r === -1n) throw vm.mkExc('ValueError', 'substring not found');
          return r;
        },
        rindex: (sub, start = 0n, end = null) => {
          const r = strMethods.rfind(sub, start, end);
          if (r === -1n) throw vm.mkExc('ValueError', 'substring not found');
          return r;
        },
        count: (sub, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const slice = obj.slice(s, e);
          if (sub === '') return BigInt(Array.from(slice).length + 1);
          let c = 0; let pos = 0;
          while ((pos = slice.indexOf(sub, pos)) !== -1) { c++; pos += sub.length; }
          return BigInt(c);
        },
        startswith: (prefix, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const sub = obj.slice(s, e);
          if (prefix && prefix.kind === 'tuple') return prefix.items.some((p) => sub.startsWith(p));
          return sub.startsWith(prefix);
        },
        endswith: (suffix, start = 0n, end = null) => {
          const s = normIdx(Number(asBigInt(start)), obj.length);
          const e = end === null ? obj.length : normIdx(Number(asBigInt(end)), obj.length);
          const sub = obj.slice(s, e);
          if (suffix && suffix.kind === 'tuple') return suffix.items.some((p) => sub.endsWith(p));
          return sub.endsWith(suffix);
        },
        isdigit: () => obj.length > 0 && /^\d+$/.test(obj),
        isalpha: () => obj.length > 0 && /^\p{L}+$/u.test(obj),
        isalnum: () => obj.length > 0 && /^[\p{L}\d]+$/u.test(obj),
        isspace: () => obj.length > 0 && /^\s+$/.test(obj),
        isupper: () => /\p{L}/u.test(obj) && obj === obj.toUpperCase() && obj !== obj.toLowerCase(),
        islower: () => /\p{L}/u.test(obj) && obj === obj.toLowerCase() && obj !== obj.toUpperCase(),
        zfill: (w) => {
          const width = Number(asBigInt(w));
          if (obj.length >= width) return obj;
          if (obj[0] === '+' || obj[0] === '-') return obj[0] + '0'.repeat(width - obj.length) + obj.slice(1);
          return '0'.repeat(width - obj.length) + obj;
        },
        center: (w, fill = ' ') => {
          const width = Number(asBigInt(w));
          const pad = width - Array.from(obj).length;
          if (pad <= 0) return obj;
          const left = Math.floor(pad / 2) + (pad % 2 === 1 && width % 2 === 0 ? 1 : 0);
          const right = pad - left;
          return fill.repeat(left) + obj + fill.repeat(right);
        },
        ljust: (w, fill = ' ') => {
          const pad = Number(asBigInt(w)) - Array.from(obj).length;
          return pad <= 0 ? obj : obj + fill.repeat(pad);
        },
        rjust: (w, fill = ' ') => {
          const pad = Number(asBigInt(w)) - Array.from(obj).length;
          return pad <= 0 ? obj : fill.repeat(pad) + obj;
        },
        removeprefix: (p) => obj.startsWith(p) ? obj.slice(p.length) : obj,
        removesuffix: (s) => (s && obj.endsWith(s)) ? obj.slice(0, -s.length) : obj,
        partition: (sep) => {
          const i = obj.indexOf(sep);
          if (i === -1) return vm.mkTuple([obj, '', '']);
          return vm.mkTuple([obj.slice(0, i), sep, obj.slice(i + sep.length)]);
        },
        rpartition: (sep) => {
          const i = obj.lastIndexOf(sep);
          if (i === -1) return vm.mkTuple(['', '', obj]);
          return vm.mkTuple([obj.slice(0, i), sep, obj.slice(i + sep.length)]);
        },
        format: (...args) => {
          // Positional & keyword handled via special wrapper below
          return vm._strDotFormat(obj, args, new Map());
        },
      };
      if (Object.prototype.hasOwnProperty.call(strMethods, name)) {
        if (name === 'format') {
          return vm.mkBuiltin('str.format', (args, kwargs) => vm._strDotFormat(obj, args, kwargs));
        }
        return vm.mkBuiltin(`str.${name}`, (args) => strMethods[name](...args));
      }
      return null;
    }

    if (obj.kind === 'list') {
      switch (name) {
        case 'append': return vm.mkBuiltin('list.append', ([x]) => { vm.seqSplice(obj, obj.items.length, 0, [x]); return null; });
        case 'extend': return vm.mkBuiltin('list.extend', ([it]) => { vm.seqSplice(obj, obj.items.length, 0, vm.iterToArray(it)); return null; });
        case 'insert': return vm.mkBuiltin('list.insert', ([idx, x]) => {
          let i = Number(asBigInt(idx));
          if (i < 0) i = Math.max(0, obj.items.length + i);
          if (i > obj.items.length) i = obj.items.length;
          vm.seqSplice(obj, i, 0, [x]);
          return null;
        });
        case 'pop': return vm.mkBuiltin('list.pop', (args) => {
          if (obj.items.length === 0) throw vm.mkExc('IndexError', 'pop from empty list');
          let i = args.length ? Number(asBigInt(args[0])) : obj.items.length - 1;
          if (i < 0) i += obj.items.length;
          if (i < 0 || i >= obj.items.length) throw vm.mkExc('IndexError', 'pop index out of range');
          return vm.seqSplice(obj, i, 1, [])[0];
        });
        case 'remove': return vm.mkBuiltin('list.remove', ([val]) => {
          const i = obj.items.findIndex((x) => x === val || vm.pyEq(x, val));
          if (i === -1) throw vm.mkExc('ValueError', 'list.remove(x): x not in list');
          vm.seqSplice(obj, i, 1, []);
          return null;
        });
        case 'clear': return vm.mkBuiltin('list.clear', () => { vm.seqSplice(obj, 0, obj.items.length, []); return null; });
        case 'copy': return vm.mkBuiltin('list.copy', () => vm.mkList(obj.items.slice()));
        case 'reverse': return vm.mkBuiltin('list.reverse', () => {
          vm.seqSplice(obj, 0, obj.items.length, obj.items.slice().reverse());
          return null;
        });
        case 'index': return vm.mkBuiltin('list.index', ([val, s = 0n, e = null]) => {
          const start = normIdx(Number(asBigInt(s)), obj.items.length);
          const end = e === null ? obj.items.length : normIdx(Number(asBigInt(e)), obj.items.length);
          for (let i = start; i < end; i++) if (obj.items[i] === val || vm.pyEq(obj.items[i], val)) return BigInt(i);
          throw vm.mkExc('ValueError', `${pyReprBasic(val)} is not in list`);
        });
        case 'count': return vm.mkBuiltin('list.count', ([val]) => {
          let c = 0n;
          for (const x of obj.items) if (x === val || vm.pyEq(x, val)) c++;
          return c;
        });
        case 'sort': return vm.mkBuiltin('list.sort', (args, kwargs) => {
          const keyFn = kwargs.get('key') ?? null;
          const rev = vm.pyBool(kwargs.get('reverse') ?? false);
          const keys = keyFn ? obj.items.map((x) => vm.callValue(keyFn, [x], [])) : obj.items.slice();
          const idxs = stableSortIndices(keys, (a, b) => {
            if (vm.pyEq(a, b)) return 0;
            return vm.pyCompare(a, b, '<') ? -1 : 1;
          });
          if (rev) idxs.reverse();
          const sorted = idxs.map((i) => obj.items[i]);
          vm.seqSplice(obj, 0, obj.items.length, sorted);
          return null;
        });
      }
    }

    if (obj.kind === 'tuple') {
      switch (name) {
        case 'count': return vm.mkBuiltin('tuple.count', ([val]) => {
          let c = 0n;
          for (const x of obj.items) if (x === val || vm.pyEq(x, val)) c++;
          return c;
        });
        case 'index': return vm.mkBuiltin('tuple.index', ([val, s = 0n, e = null]) => {
          const start = normIdx(Number(asBigInt(s)), obj.items.length);
          const end = e === null ? obj.items.length : normIdx(Number(asBigInt(e)), obj.items.length);
          for (let i = start; i < end; i++) if (obj.items[i] === val || vm.pyEq(obj.items[i], val)) return BigInt(i);
          throw vm.mkExc('ValueError', 'tuple.index(x): x not in tuple');
        });
      }
    }

    if (obj.kind === 'dict') {
      switch (name) {
        case 'get': return vm.mkBuiltin('dict.get', ([k, def = null]) => {
          const e = dictGetEntry(obj, k);
          return e ? e.value : def;
        });
        case 'keys': return vm.mkBuiltin('dict.keys', () => vm.mkList(obj.order.map((e) => e.key)));
        case 'values': return vm.mkBuiltin('dict.values', () => vm.mkList(obj.order.map((e) => e.value)));
        case 'items': return vm.mkBuiltin('dict.items', () => vm.mkList(obj.order.map((e) => vm.mkTuple([e.key, e.value]))));
        case 'pop': return vm.mkBuiltin('dict.pop', (args) => {
          const k = args[0];
          const e = dictGetEntry(obj, k);
          if (!e) {
            if (args.length > 1) return args[1];
            throw vm.mkExc('KeyError', pyReprBasic(k));
          }
          return vm.dictDelete(obj, k);
        });
        case 'popitem': return vm.mkBuiltin('dict.popitem', () => {
          if (obj.order.length === 0) throw vm.mkExc('KeyError', 'popitem(): dictionary is empty');
          const last = obj.order[obj.order.length - 1];
          vm.dictDelete(obj, last.key);
          return vm.mkTuple([last.key, last.value]);
        });
        case 'setdefault': return vm.mkBuiltin('dict.setdefault', ([k, def = null]) => {
          const e = dictGetEntry(obj, k);
          if (e) return e.value;
          vm.dictSet(obj, k, def);
          return def;
        });
        case 'update': return vm.mkBuiltin('dict.update', (args, kwargs) => {
          if (args.length > 0) {
            const src = args[0];
            if (src && src.kind === 'dict') {
              for (const e of src.order) vm.dictSet(obj, e.key, e.value);
            } else {
              for (const pair of vm.iterToArray(src)) {
                const [k, v] = vm.iterToArray(pair);
                vm.dictSet(obj, k, v);
              }
            }
          }
          for (const [k, v] of kwargs.entries()) vm.dictSet(obj, k, v);
          return null;
        });
        case 'clear': return vm.mkBuiltin('dict.clear', () => {
          for (const e of obj.order.slice()) vm.dictDelete(obj, e.key);
          return null;
        });
        case 'copy': return vm.mkBuiltin('dict.copy', () => {
          const d = vm.mkDict(null, obj.subClass, obj.defaultFactory);
          for (const e of obj.order) vm.dictSet(d, e.key, e.value);
          return d;
        });
        case 'most_common':
          if (obj.subClass === 'Counter') {
            return vm.mkBuiltin('Counter.most_common', (args) => {
              const sorted = obj.order.slice().sort((a, b) => (a.value < b.value ? 1 : a.value > b.value ? -1 : 0));
              const lim = args.length && args[0] !== null ? Number(asBigInt(args[0])) : sorted.length;
              return vm.mkList(sorted.slice(0, Math.max(0, lim)).map((e) => vm.mkTuple([e.key, e.value])));
            });
          }
          break;
      }
    }

    if (obj.kind === 'set' || obj.kind === 'frozenset') {
      const mut = obj.kind === 'set';
      if (mut) {
        switch (name) {
          case 'add': return vm.mkBuiltin('set.add', ([x]) => { vm.setAdd(obj, x); return null; });
          case 'remove': return vm.mkBuiltin('set.remove', ([x]) => { vm.setDelete(obj, x); return null; });
          case 'discard': return vm.mkBuiltin('set.discard', ([x]) => { if (setHasRaw(obj, x)) vm.setDelete(obj, x); return null; });
          case 'pop': return vm.mkBuiltin('set.pop', () => {
            if (obj.order.length === 0) throw vm.mkExc('KeyError', 'pop from an empty set');
            const first = obj.order[0].key;
            vm.setDelete(obj, first);
            return first;
          });
          case 'clear': return vm.mkBuiltin('set.clear', () => {
            for (const e of obj.order.slice()) vm.setDelete(obj, e.key);
            return null;
          });
          case 'update': return vm.mkBuiltin('set.update', (args) => {
            for (const it of args) for (const x of vm.iterToArray(it)) vm.setAdd(obj, x);
            return null;
          });
        }
      }
      switch (name) {
        case 'copy': return vm.mkBuiltin(`${obj.kind}.copy`, () => vm.mkSet(obj.order.map((e) => e.key), !mut));
        case 'union': return vm.mkBuiltin(`${obj.kind}.union`, (args) => {
          const all = obj.order.map((e) => e.key);
          for (const it of args) all.push(...vm.iterToArray(it));
          return vm.mkSet(all, !mut);
        });
        case 'intersection': return vm.mkBuiltin(`${obj.kind}.intersection`, (args) => {
          const others = args.map((it) => vm.mkSet(vm.iterToArray(it)));
          return vm.mkSet(obj.order.filter((e) => others.every((o) => setHasRaw(o, e.key))).map((e) => e.key), !mut);
        });
        case 'difference': return vm.mkBuiltin(`${obj.kind}.difference`, (args) => {
          const others = args.map((it) => vm.mkSet(vm.iterToArray(it)));
          return vm.mkSet(obj.order.filter((e) => others.every((o) => !setHasRaw(o, e.key))).map((e) => e.key), !mut);
        });
        case 'symmetric_difference': return vm.mkBuiltin(`${obj.kind}.symmetric_difference`, ([it]) => {
          const o = vm.mkSet(vm.iterToArray(it));
          const res = [];
          for (const e of obj.order) if (!setHasRaw(o, e.key)) res.push(e.key);
          for (const e of o.order) if (!setHasRaw(obj, e.key)) res.push(e.key);
          return vm.mkSet(res, !mut);
        });
        case 'issubset': return vm.mkBuiltin(`${obj.kind}.issubset`, ([it]) => {
          const o = vm.mkSet(vm.iterToArray(it));
          return obj.order.every((e) => setHasRaw(o, e.key));
        });
        case 'issuperset': return vm.mkBuiltin(`${obj.kind}.issuperset`, ([it]) => {
          return vm.iterToArray(it).every((x) => setHasRaw(obj, x));
        });
        case 'isdisjoint': return vm.mkBuiltin(`${obj.kind}.isdisjoint`, ([it]) => {
          return vm.iterToArray(it).every((x) => !setHasRaw(obj, x));
        });
      }
    }

    if (obj.kind === 'deque') {
      switch (name) {
        case 'append': return vm.mkBuiltin('deque.append', ([x]) => { vm.dequeAppend(obj, x); return null; });
        case 'appendleft': return vm.mkBuiltin('deque.appendleft', ([x]) => { vm.dequeAppendLeft(obj, x); return null; });
        case 'pop': return vm.mkBuiltin('deque.pop', () => {
          if (obj.items.length === 0) throw vm.mkExc('IndexError', 'pop from an empty deque');
          return vm.seqSplice(obj, obj.items.length - 1, 1, [])[0];
        });
        case 'popleft': return vm.mkBuiltin('deque.popleft', () => {
          if (obj.items.length === 0) throw vm.mkExc('IndexError', 'pop from an empty deque');
          return vm.seqSplice(obj, 0, 1, [])[0];
        });
        case 'extend': return vm.mkBuiltin('deque.extend', ([it]) => {
          for (const x of vm.iterToArray(it)) vm.dequeAppend(obj, x);
          return null;
        });
        case 'extendleft': return vm.mkBuiltin('deque.extendleft', ([it]) => {
          for (const x of vm.iterToArray(it)) vm.dequeAppendLeft(obj, x);
          return null;
        });
        case 'clear': return vm.mkBuiltin('deque.clear', () => { vm.seqSplice(obj, 0, obj.items.length, []); return null; });
        case 'copy': return vm.mkBuiltin('deque.copy', () => vm.mkDeque(obj.items.slice(), obj.maxlen));
        case 'rotate': return vm.mkBuiltin('deque.rotate', (args) => {
          if (obj.items.length === 0) return null;
          const n = args.length ? Number(asBigInt(args[0])) : 1;
          const len = obj.items.length;
          const k = ((n % len) + len) % len;
          if (k === 0) return null;
          const rotated = [...obj.items.slice(len - k), ...obj.items.slice(0, len - k)];
          vm.seqSplice(obj, 0, len, rotated);
          return null;
        });
      }
    }

    if (obj.kind === 'generator') {
      switch (name) {
        case 'send': return vm.mkBuiltin('generator.send', ([val]) => {
          if (obj.state === 'created' && val !== null) {
            throw vm.mkExc('TypeError', "can't send non-None value to a just-started generator");
          }
          const r = vm.stepGenerator(obj, val, null);
          if (r === STOP_ITER) throw vm.mkExc('StopIteration', '');
          return r;
        });
        case 'close': return vm.mkBuiltin('generator.close', () => { obj.state = 'exhausted'; return null; });
      }
    }

    return null;
  }

  _strDotFormat(tmpl, args, kwargs) {
    let autoIdx = 0;
    let out = '';
    for (let i = 0; i < tmpl.length; i++) {
      if (tmpl[i] === '{') {
        if (tmpl[i + 1] === '{') { out += '{'; i++; continue; }
        const close = tmpl.indexOf('}', i + 1);
        if (close === -1) throw this.mkExc('ValueError', "Single '{' encountered in format string");
        const field = tmpl.slice(i + 1, close);
        i = close;
        const colonIdx = field.indexOf(':');
        let target = colonIdx === -1 ? field : field.slice(0, colonIdx);
        const spec = colonIdx === -1 ? '' : field.slice(colonIdx + 1);
        let conv = null;
        const bangIdx = target.indexOf('!');
        if (bangIdx !== -1) { conv = target.slice(bangIdx + 1); target = target.slice(0, bangIdx); }
        let val;
        if (target === '') val = args[autoIdx++];
        else if (/^\d+$/.test(target)) val = args[parseInt(target, 10)];
        else val = kwargs.get(target);
        if (conv === 'r') val = this.pyRepr(val);
        else if (conv === 's') val = this.pyStr(val);
        out += pyFormatBasic(val, spec);
      } else if (tmpl[i] === '}') {
        if (tmpl[i + 1] === '}') { out += '}'; i++; continue; }
        throw this.mkExc('ValueError', "Single '}' encountered in format string");
      } else {
        out += tmpl[i];
      }
    }
    return out;
  }

  // --- Built-in Functions ---
  _initBuiltins() {
    const vm = this;
    const def = (name, fn) => {
      const b = this.mkBuiltin(name, fn);
      if (this.classes[name]) {
        this.classCtors.set(name, b);
      } else {
        this.builtins.set(name, b);
      }
    };
    // Expose built-in classes in builtins (so isinstance, issubclass, type(x) is int all work!)
    for (const [k, cls] of Object.entries(this.classes)) {
      this.builtins.set(k, cls);
    }
    this.classes.dict.attrs.set('fromkeys', this.mkBuiltin('dict.fromkeys', ([iterable, value = null]) => {
      const d = vm.mkDict();
      for (const k of vm.iterToArray(iterable)) vm.dictSet(d, k, value);
      return d;
    }));

    def('print', (args, kwargs) => {
      const sep = kwargs.has('sep') && kwargs.get('sep') !== null ? String(kwargs.get('sep')) : ' ';
      const end = kwargs.has('end') && kwargs.get('end') !== null ? String(kwargs.get('end')) : '\n';
      const line = args.map((a) => vm.pyStr(a)).join(sep) + end;
      vm.emitStdout(line);
      return null;
    });
    def('len', ([x]) => vm.pyLen(x));
    def('range', (args) => {
      if (args.length === 1) return vm.mkRange(0n, asBigInt(args[0]), 1n);
      if (args.length === 2) return vm.mkRange(asBigInt(args[0]), asBigInt(args[1]), 1n);
      if (args.length === 3) return vm.mkRange(asBigInt(args[0]), asBigInt(args[1]), asBigInt(args[2]));
      throw vm.mkExc('TypeError', `range expected at most 3 arguments, got ${args.length}`);
    });
    def('int', (args) => {
      if (args.length === 0) return 0n;
      const x = args[0];
      if (args.length >= 2) return parsePyInt(String(x), Number(asBigInt(args[1])));
      if (typeof x === 'bigint') return x;
      if (typeof x === 'boolean') return x ? 1n : 0n;
      if (typeof x === 'number') {
        if (!Number.isFinite(x)) throw vm.mkExc(Number.isNaN(x) ? 'ValueError' : 'OverflowError', 'cannot convert float NaN or infinity to integer');
        return BigInt(Math.trunc(x));
      }
      if (typeof x === 'string') return parsePyInt(x, 10);
      throw vm.mkExc('TypeError', `int() argument must be a string, a bytes-like object or a real number, not '${pyTypeName(x, vm.classes)}'`);
    });
    def('float', (args) => {
      if (args.length === 0) return 0.0;
      const x = args[0];
      if (typeof x === 'number') return x;
      if (typeof x === 'boolean') return x ? 1.0 : 0.0;
      if (typeof x === 'bigint') return asFloat(x);
      if (typeof x === 'string') {
        const s = x.trim().toLowerCase().replaceAll('_', '');
        if (s === 'inf' || s === '+inf' || s === 'infinity' || s === '+infinity') return Infinity;
        if (s === '-inf' || s === '-infinity') return -Infinity;
        if (s === 'nan' || s === '+nan' || s === '-nan') return NaN;
        if (!/^[+-]?(\d+\.?\d*|\.\d+)([e][+-]?\d+)?$/.test(s)) {
          throw vm.mkExc('ValueError', `could not convert string to float: '${x}'`);
        }
        return parseFloat(s);
      }
      throw vm.mkExc('TypeError', `float() argument must be a string or a real number`);
    });
    def('bool', (args) => args.length === 0 ? false : vm.pyBool(args[0]));
    def('str', (args) => args.length === 0 ? '' : vm.pyStr(args[0]));
    def('repr', ([x]) => vm.pyRepr(x));
    def('list', (args) => args.length === 0 ? vm.mkList([]) : vm.mkList(vm.iterToArray(args[0])));
    def('tuple', (args) => args.length === 0 ? vm.mkTuple([]) : vm.mkTuple(vm.iterToArray(args[0])));
    def('set', (args) => args.length === 0 ? vm.mkSet([]) : vm.mkSet(vm.iterToArray(args[0])));
    def('frozenset', (args) => args.length === 0 ? vm.mkSet([], true) : vm.mkSet(vm.iterToArray(args[0]), true));
    def('dict', (args, kwargs) => {
      const d = vm.mkDict();
      if (args.length > 0) {
        const src = args[0];
        if (src && src.kind === 'dict') {
          for (const e of src.order) vm.dictSet(d, e.key, e.value);
        } else {
          for (const item of vm.iterToArray(src)) {
            const [k, v] = vm.iterToArray(item);
            vm.dictSet(d, k, v);
          }
        }
      }
      for (const [k, v] of kwargs.entries()) vm.dictSet(d, k, v);
      return d;
    });
    def('abs', ([x]) => {
      if (isIntLike(x)) { const b = asBigInt(x); return b < 0n ? -b : b; }
      if (typeof x === 'number') return Math.abs(x);
      if (x && x.kind === 'instance') {
        const m = lookupClassAttr(x.cls, '__abs__');
        if (m) return vm.callMethodVal(x, m.value, [], []);
      }
      throw vm.mkExc('TypeError', `bad operand type for abs(): '${pyTypeName(x, vm.classes)}'`);
    });
    def('round', ([x, nd = null]) => {
      const num = typeof x === 'boolean' ? (x ? 1n : 0n) : x;
      const n = nd === null ? null : asBigInt(nd);
      return pyRoundNumber(num, n);
    });
    def('divmod', ([a, b]) => {
      if (isIntLike(a) && isIntLike(b)) {
        const [q, r] = pyDivmodBig(asBigInt(a), asBigInt(b));
        return vm.mkTuple([q, r]);
      }
      const [q, r] = pyDivmodFloat(asFloat(a), asFloat(b));
      return vm.mkTuple([q, r]);
    });
    def('pow', (args) => {
      if (args.length === 3) return pyPowBigMod(asBigInt(args[0]), asBigInt(args[1]), asBigInt(args[2]));
      return vm.binaryOp('**', args[0], args[1]);
    });
    def('sum', ([it, start = 0n]) => {
      let acc = start;
      for (const x of vm.iterToArray(it)) acc = vm.binaryOp('+', acc, x);
      return acc;
    });
    def('min', (args, kwargs) => vm._minMax(args, kwargs, false));
    def('max', (args, kwargs) => vm._minMax(args, kwargs, true));
    def('sorted', ([it], kwargs) => {
      const arr = vm.iterToArray(it);
      const keyFn = kwargs.get('key') ?? null;
      const rev = vm.pyBool(kwargs.get('reverse') ?? false);
      const keys = keyFn ? arr.map((x) => vm.callValue(keyFn, [x], [])) : arr.slice();
      const idxs = stableSortIndices(keys, (a, b) => {
        if (vm.pyEq(a, b)) return 0;
        return vm.pyCompare(a, b, '<') ? -1 : 1;
      });
      if (rev) idxs.reverse();
      return vm.mkList(idxs.map((i) => arr[i]));
    });
    def('reversed', ([seq]) => {
      const arr = vm.iterToArray(seq).reverse();
      return { kind: 'iter', items: arr, idx: 0 };
    });
    def('enumerate', (args, kwargs) => {
      const it = args[0];
      let idx = asBigInt(kwargs.has('start') ? kwargs.get('start') : (args.length >= 2 ? args[1] : 0n));
      const inner = vm.getIter(it);
      return {
        kind: 'iter',
        fn: () => {
          const v = vm.iterNext(inner);
          if (v === STOP_ITER) return STOP_ITER;
          return vm.mkTuple([idx++, v]);
        },
      };
    });
    def('zip', (args, kwargs) => {
      const strict = vm.pyBool(kwargs.get('strict') ?? false);
      const iters = args.map((a) => vm.getIter(a));
      if (iters.length === 0) return { kind: 'iter', items: [], idx: 0 };
      return {
        kind: 'iter',
        fn: () => {
          const vals = iters.map((it) => vm.iterNext(it));
          const doneCount = vals.filter((v) => v === STOP_ITER).length;
          if (doneCount === iters.length) return STOP_ITER;
          if (doneCount > 0) {
            if (strict) throw vm.mkExc('ValueError', 'zip() argument length mismatch');
            return STOP_ITER;
          }
          return vm.mkTuple(vals);
        },
      };
    });
    def('map', ([fn, ...iters]) => {
      const its = iters.map((x) => vm.getIter(x));
      return {
        kind: 'iter',
        fn: () => {
          const vals = its.map((it) => vm.iterNext(it));
          if (vals.some((v) => v === STOP_ITER)) return STOP_ITER;
          return vm.callValue(fn, vals, []);
        },
      };
    });
    def('filter', ([fn, it]) => {
      const inner = vm.getIter(it);
      return {
        kind: 'iter',
        fn: () => {
          while (true) {
            const v = vm.iterNext(inner);
            if (v === STOP_ITER) return STOP_ITER;
            const keep = fn === null ? vm.pyBool(v) : vm.pyBool(vm.callValue(fn, [v], []));
            if (keep) return v;
          }
        },
      };
    });
    def('any', ([it]) => {
      const inner = vm.getIter(it);
      while (true) {
        const v = vm.iterNext(inner);
        if (v === STOP_ITER) return false;
        if (vm.pyBool(v)) return true;
      }
    });
    def('all', ([it]) => {
      const inner = vm.getIter(it);
      while (true) {
        const v = vm.iterNext(inner);
        if (v === STOP_ITER) return true;
        if (!vm.pyBool(v)) return false;
      }
    });
    def('chr', ([n]) => {
      const cp = Number(asBigInt(n));
      if (cp < 0 || cp > 0x10ffff) throw vm.mkExc('ValueError', 'chr() arg not in range(0x110000)');
      return String.fromCodePoint(cp);
    });
    def('ord', ([s]) => {
      const cps = Array.from(String(s));
      if (cps.length !== 1) throw vm.mkExc('TypeError', `ord() expected a character, but string of length ${cps.length} found`);
      return BigInt(cps[0].codePointAt(0));
    });
    def('bin', ([x]) => {
      const n = asBigInt(x);
      return n < 0n ? '-0b' + (-n).toString(2) : '0b' + n.toString(2);
    });
    def('oct', ([x]) => {
      const n = asBigInt(x);
      return n < 0n ? '-0o' + (-n).toString(8) : '0o' + n.toString(8);
    });
    def('hex', ([x]) => {
      const n = asBigInt(x);
      return n < 0n ? '-0x' + (-n).toString(16) : '0x' + n.toString(16);
    });
    def('id', ([x]) => {
      if (x && typeof x.id === 'number') return BigInt(x.id * 16 + 0x100000);
      return BigInt(Math.abs(hashString(typeof x + ':' + String(x))));
    });
    def('hash', ([x]) => BigInt(hashString(makeDictKey(x))));
    def('type', ([x]) => pyGetClass(x, vm.classes));
    def('isinstance', ([x, cls]) => isInstance(x, cls, vm.classes));
    def('issubclass', ([sub, cls]) => isSubclass(sub, cls));
    def('callable', ([x]) => !!(x && (x.kind === 'function' || x.kind === 'bound_method' || x.kind === 'builtin_fn' || x.kind === 'class' || (x.kind === 'instance' && lookupClassAttr(x.cls, '__call__')))));
    def('getattr', (args) => {
      try { return vm.getAttr(args[0], args[1]); }
      catch (e) {
        if (args.length >= 3 && e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(vm.classes.AttributeError)) return args[2];
        throw e;
      }
    });
    def('setattr', ([o, n, v]) => { vm.setAttr(o, n, v); return null; });
    def('hasattr', ([o, n]) => {
      try { vm.getAttr(o, n); return true; }
      catch (e) {
        if (e instanceof PyExceptionSignal && e.excObj.cls.mro.includes(vm.classes.AttributeError)) return false;
        throw e;
      }
    });
    def('delattr', ([o, n]) => { vm.delAttrRaw(o, n); return null; });
    def('iter', ([x]) => vm.getIter(x));
    def('next', (args) => {
      const r = vm.iterNext(args[0]);
      if (r === STOP_ITER) {
        if (args.length >= 2) return args[1];
        throw vm.mkExc('StopIteration', '');
      }
      return r;
    });
    def('format', ([v, spec = '']) => pyFormatBasic(v, String(spec)));
    def('slice', (args) => {
      if (args.length === 1) return vm.mkSlice(null, args[0], null);
      if (args.length === 2) return vm.mkSlice(args[0], args[1], null);
      return vm.mkSlice(args[0], args[1], args[2]);
    });
    def('staticmethod', ([fn]) => ({ id: vm.allocId(false), kind: 'staticmethod_obj', fn }));
    def('classmethod', ([fn]) => ({ id: vm.allocId(false), kind: 'classmethod_obj', fn }));
    def('property', (args) => ({ id: vm.allocId(false), kind: 'property_obj', fget: args[0] || null, fset: args[1] || null,
      attrs: new Map([['setter', vm.mkBuiltin('property.setter', ([s]) => ({ id: vm.allocId(false), kind: 'property_obj', fget: args[0] || null, fset: s }))]]) }));
    def('super', (args) => {
      let startCls, self;
      if (args.length === 0) {
        const frame = vm.callStack[vm.callStack.length - 1];
        const cell = frame && frame.closureCells && frame.closureCells.get('__class__');
        if (!cell || cell.value === UNBOUND) throw vm.mkExc('RuntimeError', 'super(): __class__ cell not found');
        startCls = cell.value;
        const firstParam = frame.code.paramNames[0];
        self = frame.locals.get(firstParam);
      } else {
        startCls = args[0];
        self = args[1];
      }
      const selfCls = self && self.kind === 'class' ? self : pyGetClass(self, vm.classes);
      return { id: vm.allocId(false), kind: 'super_obj', startCls, self, selfCls };
    });
    def('__build_class__', (args) => {
      const [bodyFn, name, ...bases] = args;
      const baseClasses = bases.length > 0 ? bases : [vm.classes.object];
      const cls = {
        id: vm.allocId(),
        kind: 'class',
        name,
        bases: baseClasses,
        mro: [],
        attrs: new Map(),
      };
      cls.mro = computeMRO(cls, baseClasses);
      if (vm.traceEnabled) {
        vm.tracer.pushOp([T_OBJ_NEW, cls.id, 'class', { name, bases: baseClasses.map((b) => b.name) }]);
      }
      // Run class body frame
      const ret = vm._runClassBody(bodyFn, cls);
      if (ret && ret.kind === 'cell') vm.setCell(ret, cls);
      return cls;
    });
    def('dir', ([x]) => {
      const names = new Set();
      if (x && x.attrs) for (const k of x.attrs.keys()) names.add(k);
      if (x && x.kind === 'instance') for (const c of x.cls.mro) for (const k of c.attrs.keys()) names.add(k);
      return vm.mkList(Array.from(names).sort());
    });
    def('vars', ([x]) => {
      const d = vm.mkDict();
      if (x && x.attrs) for (const [k, v] of x.attrs.entries()) vm.dictSet(d, k, v);
      return d;
    });
    // Also map class constructors cleanly via _callClass below!
  }

  _minMax(args, kwargs, isMax) {
    const keyFn = kwargs.get('key') ?? null;
    const hasDef = kwargs.has('default');
    const items = args.length === 1 ? this.iterToArray(args[0]) : args;
    if (items.length === 0) {
      if (hasDef) return kwargs.get('default');
      throw this.mkExc('ValueError', `${isMax ? 'max' : 'min'}() arg is an empty sequence`);
    }
    let best = items[0];
    let bestKey = keyFn ? this.callValue(keyFn, [best], []) : best;
    for (let i = 1; i < items.length; i++) {
      const cand = items[i];
      const ck = keyFn ? this.callValue(keyFn, [cand], []) : cand;
      if (this.pyCompare(ck, bestKey, isMax ? '>' : '<')) {
        best = cand;
        bestKey = ck;
      }
    }
    return best;
  }

  // --- Built-in Mini Standard Library ---
  _initModules() {
    const vm = this;
    const gcd2 = (a, b) => {
      let x = a < 0n ? -a : a;
      let y = b < 0n ? -b : b;
      while (y !== 0n) [x, y] = [y, x % y];
      return x;
    };
    this.mkModule('math', {
      pi: Math.PI,
      e: Math.E,
      inf: Infinity,
      nan: NaN,
      sqrt: this.mkBuiltin('math.sqrt', ([x]) => {
        const f = asFloat(x);
        if (f < 0) throw vm.mkExc('ValueError', 'math domain error');
        return Math.sqrt(f);
      }),
      floor: this.mkBuiltin('math.floor', ([x]) => isIntLike(x) ? asBigInt(x) : BigInt(Math.floor(asFloat(x)))),
      ceil: this.mkBuiltin('math.ceil', ([x]) => isIntLike(x) ? asBigInt(x) : BigInt(Math.ceil(asFloat(x)))),
      fabs: this.mkBuiltin('math.fabs', ([x]) => Math.abs(asFloat(x))),
      factorial: this.mkBuiltin('math.factorial', ([x]) => {
        const n = asBigInt(x);
        if (n < 0n) throw vm.mkExc('ValueError', 'factorial() not defined for negative values');
        let r = 1n;
        for (let i = 2n; i <= n; i++) r *= i;
        return r;
      }),
      gcd: this.mkBuiltin('math.gcd', (args) => args.reduce((acc, v) => gcd2(acc, asBigInt(v)), 0n)),
      lcm: this.mkBuiltin('math.lcm', (args) => args.reduce((acc, v) => {
        const b = asBigInt(v);
        if (acc === 0n || b === 0n) return 0n;
        const g = gcd2(acc, b);
        const res = (acc / g) * b;
        return res < 0n ? -res : res;
      }, 1n)),
      sin: this.mkBuiltin('math.sin', ([x]) => Math.sin(asFloat(x))),
      cos: this.mkBuiltin('math.cos', ([x]) => Math.cos(asFloat(x))),
      tan: this.mkBuiltin('math.tan', ([x]) => Math.tan(asFloat(x))),
      log: this.mkBuiltin('math.log', ([x, base = null]) => base === null ? Math.log(asFloat(x)) : Math.log(asFloat(x)) / Math.log(asFloat(base))),
      log2: this.mkBuiltin('math.log2', ([x]) => Math.log2(asFloat(x))),
      log10: this.mkBuiltin('math.log10', ([x]) => Math.log10(asFloat(x))),
      exp: this.mkBuiltin('math.exp', ([x]) => Math.exp(asFloat(x))),
      isinf: this.mkBuiltin('math.isinf', ([x]) => !Number.isFinite(asFloat(x)) && !Number.isNaN(asFloat(x))),
      isnan: this.mkBuiltin('math.isnan', ([x]) => Number.isNaN(asFloat(x))),
      isfinite: this.mkBuiltin('math.isfinite', ([x]) => Number.isFinite(asFloat(x))),
      isclose: this.mkBuiltin('math.isclose', ([a, b], kw) => {
        const rt = kw.has('rel_tol') ? asFloat(kw.get('rel_tol')) : 1e-9;
        const at = kw.has('abs_tol') ? asFloat(kw.get('abs_tol')) : 0.0;
        const fa = asFloat(a); const fb = asFloat(b);
        if (fa === fb) return true;
        if (!Number.isFinite(fa) || !Number.isFinite(fb)) return false;
        return Math.abs(fa - fb) <= Math.max(rt * Math.max(Math.abs(fa), Math.abs(fb)), at);
      }),
    });

    this.mkModule('collections', {
      deque: this.mkBuiltin('deque', (args, kwargs) => {
        const items = args.length > 0 ? vm.iterToArray(args[0]) : [];
        const ml = kwargs.has('maxlen') && kwargs.get('maxlen') !== null ? Number(asBigInt(kwargs.get('maxlen'))) : null;
        return vm.mkDeque(items, ml);
      }),
      defaultdict: this.mkBuiltin('defaultdict', (args) => {
        const factory = args.length > 0 ? args[0] : null;
        const d = vm.mkDict(null, 'defaultdict', factory);
        if (args.length > 1) {
          const src = args[1];
          if (src && src.kind === 'dict') for (const e of src.order) vm.dictSet(d, e.key, e.value);
        }
        return d;
      }),
      Counter: this.mkBuiltin('Counter', (args) => {
        const c = vm.mkDict(null, 'Counter');
        if (args.length > 0) {
          const src = args[0];
          if (src && src.kind === 'dict') {
            for (const e of src.order) vm.dictSet(c, e.key, e.value);
          } else {
            for (const x of vm.iterToArray(src)) {
              const cur = dictGetEntry(c, x);
              vm.dictSet(c, x, cur ? cur.value + 1n : 1n);
            }
          }
        }
        return c;
      }),
    });

    const deepCopy = (v, memo = new Map()) => {
      if (!isObj(v) || v.__ellipsis) return v;
      if (memo.has(v.id)) return memo.get(v.id);
      if (v.kind === 'list') {
        const out = vm.mkList([]);
        memo.set(v.id, out);
        for (const x of v.items) vm.seqSplice(out, out.items.length, 0, [deepCopy(x, memo)]);
        return out;
      }
      if (v.kind === 'tuple') {
        const out = vm.mkTuple(v.items.map((x) => deepCopy(x, memo)));
        memo.set(v.id, out);
        return out;
      }
      if (v.kind === 'dict') {
        const out = vm.mkDict(null, v.subClass, v.defaultFactory);
        memo.set(v.id, out);
        for (const e of v.order) vm.dictSet(out, deepCopy(e.key, memo), deepCopy(e.value, memo));
        return out;
      }
      if (v.kind === 'set') {
        const out = vm.mkSet([], false);
        memo.set(v.id, out);
        for (const e of v.order) vm.setAdd(out, deepCopy(e.key, memo));
        return out;
      }
      return v;
    };
    this.mkModule('copy', {
      copy: this.mkBuiltin('copy.copy', ([v]) => {
        if (v && v.kind === 'list') return vm.mkList(v.items.slice());
        if (v && v.kind === 'dict') {
          const d = vm.mkDict(null, v.subClass, v.defaultFactory);
          for (const e of v.order) vm.dictSet(d, e.key, e.value);
          return d;
        }
        if (v && v.kind === 'set') return vm.mkSet(v.order.map((e) => e.key));
        if (v && v.kind === 'deque') return vm.mkDeque(v.items.slice(), v.maxlen);
        return v;
      }),
      deepcopy: this.mkBuiltin('copy.deepcopy', ([v]) => deepCopy(v)),
    });

    this.mkModule('heapq', {
      heappush: this.mkBuiltin('heapq.heappush', ([heap, item]) => {
        vm.seqSplice(heap, heap.items.length, 0, [item]);
        let i = heap.items.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (vm.pyCompare(heap.items[i], heap.items[p], '<')) {
            const tmp = heap.items[p];
            vm.seqSet(heap, p, heap.items[i]);
            vm.seqSet(heap, i, tmp);
            i = p;
          } else break;
        }
        return null;
      }),
      heappop: this.mkBuiltin('heapq.heappop', ([heap]) => {
        if (heap.items.length === 0) throw vm.mkExc('IndexError', 'index out of range');
        const last = vm.seqSplice(heap, heap.items.length - 1, 1, [])[0];
        if (heap.items.length === 0) return last;
        const ret = heap.items[0];
        vm.seqSet(heap, 0, last);
        let i = 0;
        const n = heap.items.length;
        while (true) {
          let sm = i;
          const l = 2 * i + 1; const r = 2 * i + 2;
          if (l < n && vm.pyCompare(heap.items[l], heap.items[sm], '<')) sm = l;
          if (r < n && vm.pyCompare(heap.items[r], heap.items[sm], '<')) sm = r;
          if (sm === i) break;
          const tmp = heap.items[i];
          vm.seqSet(heap, i, heap.items[sm]);
          vm.seqSet(heap, sm, tmp);
          i = sm;
        }
        return ret;
      }),
    });
  }

  // --- Frame Creation & Execution ---
  _createFrame(code, globals, localsInit = null, closureCells = null, parentId = 0, isGen = false) {
    const locals = new Map();
    const cells = new Map();
    if (closureCells) {
      for (const [k, c] of closureCells.entries()) cells.set(k, c);
    }
    const id = this.nextFrameId++;
    const frame = {
      id,
      name: code.name,
      code,
      ip: 0,
      stack: [],
      locals,
      globals,
      closureCells: cells,
      blocks: [],
      pendingUnwind: null,
      line: code.lines[0] || 1,
      parentId,
      isModule: !!code.flags.isModule,
      isClass: !!code.flags.isClass,
      isGen,
      classObj: null,
      yieldedGen: null,
    };
    // Create fresh cellvars for this frame!
    for (const cv of code.cellvars) {
      const cell = this.mkCell(cv, UNBOUND);
      cells.set(cv, cell);
    }
    if (localsInit) {
      for (const [k, v] of localsInit.entries()) {
        if (cells.has(k) && code.cellvars.includes(k)) {
          this.setCell(cells.get(k), v);
        } else {
          locals.set(k, v);
        }
      }
    }
    return frame;
  }

  _bindArgs(fn, posArgs, kwArgs) {
    const code = fn.code;
    const locals = new Map();
    const totalNamed = code.argcount + code.kwonlyargcount;
    const posParamCount = code.argcount;
    const kwMap = new Map(kwArgs);
    const varargs = [];

    // Map positional arguments
    for (let i = 0; i < posArgs.length; i++) {
      if (i < posParamCount) {
        locals.set(code.paramNames[i], posArgs[i]);
      } else if (code.vararg) {
        varargs.push(posArgs[i]);
      } else {
        throw this.mkExc('TypeError', `${fn.name}() takes ${posParamCount} positional arguments but ${posArgs.length} were given`);
      }
    }

    // Map keyword arguments
    const extraKw = [];
    for (const [k, v] of kwMap.entries()) {
      const pIdx = code.paramNames.indexOf(k);
      if (pIdx !== -1) {
        if (locals.has(k)) throw this.mkExc('TypeError', `${fn.name}() got multiple values for argument '${k}'`);
        locals.set(k, v);
      } else if (code.kwarg) {
        extraKw.push([k, v]);
      } else {
        throw this.mkExc('TypeError', `${fn.name}() got an unexpected keyword argument '${k}'`);
      }
    }

    // Fill positional defaults (aligned to the right of posParamCount!)
    if (fn.defaults && fn.defaults.length > 0) {
      const firstDef = posParamCount - fn.defaults.length;
      for (let i = 0; i < fn.defaults.length; i++) {
        const name = code.paramNames[firstDef + i];
        if (!locals.has(name)) locals.set(name, fn.defaults[i]);
      }
    }
    // Fill kwonly defaults
    if (fn.kwdefaults) {
      for (const [k, v] of fn.kwdefaults.entries()) {
        if (!locals.has(k)) locals.set(k, v);
      }
    }

    // Check missing required args
    for (let i = 0; i < totalNamed; i++) {
      const name = code.paramNames[i];
      if (!locals.has(name)) {
        throw this.mkExc('TypeError', `${fn.name}() missing 1 required argument: '${name}'`);
      }
    }

    if (code.vararg) locals.set(code.vararg, this.mkTuple(varargs));
    if (code.kwarg) {
      const kd = this.mkDict();
      for (const [k, v] of extraKw) this.dictSet(kd, k, v);
      locals.set(code.kwarg, kd);
    }
    return locals;
  }

  callValue(callee, posArgs, kwEntries) {
    if (callee && callee.kind === 'builtin_fn') {
      const kwMap = new Map(kwEntries);
      return callee.fn(posArgs, kwMap);
    }
    if (callee && callee.kind === 'bound_method') {
      return this.callValue(callee.func, [callee.self, ...posArgs], kwEntries);
    }
    if (callee && callee.kind === 'function') {
      if (this.callStack.length >= this.maxRecursion) {
        throw this.mkExc('RecursionError', 'maximum recursion depth exceeded');
      }
      const localsInit = this._bindArgs(callee, posArgs, kwEntries);
      const parentId = this.callStack.length ? this.callStack[this.callStack.length - 1].id : 0;
      const frame = this._createFrame(callee.code, callee.globals, localsInit, callee.closureCells, parentId, !!callee.code.flags.isGenerator);
      if (callee.code.flags.isGenerator) {
        return this.mkGenerator(callee.name, frame);
      }
      return this._runFrame(frame, EV_CALL);
    }
    if (callee && callee.kind === 'class') {
      // Built-in class constructors delegate to classCtors
      if (callee.isBuiltin) {
        if (callee.mro.includes(this.classes.BaseException)) {
          return this.mkInstance(callee, posArgs);
        }
        const ctor = this.classCtors.get(callee.name);
        if (ctor && ctor.kind === 'builtin_fn') return ctor.fn(posArgs, new Map(kwEntries));
        if (callee === this.classes.object) return this.mkInstance(callee);
      }
      const isExc = callee.mro.includes(this.classes.BaseException);
      const inst = this.mkInstance(callee, isExc ? posArgs : undefined);
      const init = lookupClassAttr(callee, '__init__');
      if (init) {
        this.callValue(init.value, [inst, ...posArgs], kwEntries);
      }
      return inst;
    }
    if (callee && callee.kind === 'instance') {
      const mc = lookupClassAttr(callee.cls, '__call__');
      if (mc) return this.callMethodVal(callee, mc.value, posArgs, kwEntries);
    }
    throw this.mkExc('TypeError', `'${pyTypeName(callee, this.classes)}' object is not callable`);
  }

  callMethodVal(self, methodVal, posArgs, kwEntries) {
    if (methodVal && methodVal.kind === 'function') {
      return this.callValue(methodVal, [self, ...posArgs], kwEntries);
    }
    return this.callValue(methodVal, posArgs, kwEntries);
  }

  _runClassBody(bodyFn, cls) {
    const parentId = this.callStack.length ? this.callStack[this.callStack.length - 1].id : 0;
    const frame = this._createFrame(bodyFn.code, bodyFn.globals, null, bodyFn.closureCells, parentId, false);
    frame.classObj = cls;
    return this._runFrame(frame, EV_CALL);
  }

  stepGenerator(gen, sendVal = null, throwExc = null) {
    if (gen.state === 'exhausted') return STOP_ITER;
    if (gen.state === 'running') throw this.mkExc('ValueError', 'generator already executing');
    const frame = gen.frame;
    if (gen.state === 'suspended') {
      if (frame._yfResume) {
        frame._yfResume = false;
      } else {
        frame.stack.push(sendVal);
      }
    }
    gen.state = 'running';
    frame.yieldedGen = gen;
    if (this.traceEnabled) {
      this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'suspended', 'running']);
    }
    let yielded = false;
    let yieldValue = null;
    try {
      const res = this._runFrame(frame, EV_RESUME, () => {
        yielded = true;
      });
      if (res && res.__yielded) {
        yieldValue = res.value;
        gen.state = 'suspended';
        gen.yielded.push(yieldValue);
        if (this.traceEnabled) {
          this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'running', 'suspended']);
          this.tracer.pushOp([T_OBJ_META, gen.id, 'line', gen.frame.line, frame.line]);
          this.tracer.pushOp([T_OBJ_META, gen.id, 'yieldPush', null, this.tracer.encode(yieldValue)]);
        }
        return yieldValue;
      }
      gen.state = 'exhausted';
      if (this.traceEnabled) {
        this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'running', 'exhausted']);
      }
      return STOP_ITER;
    } catch (e) {
      gen.state = 'exhausted';
      if (this.traceEnabled) {
        this.tracer.pushOp([T_OBJ_META, gen.id, 'state', 'running', 'exhausted']);
      }
      throw e;
    }
    void throwExc;
    void yielded;
  }

  _pushFrameTrace(frame, eventType) {
    if (!this.traceEnabled || frame.code.flags.isComp) return;
    this.tracer.pushOp([T_FRAME_PUSH, frame.id, frame.name, frame.parentId, frame.line, frame.isGen]);
    // Record initial locals & cell bindings
    if (!frame.isModule) {
      for (const [k, v] of frame.locals.entries()) {
        if (k === '.0') continue;
        this.tracer.pushOp([T_LOCAL_SET, frame.id, k, false, null, this.tracer.encode(v)]);
      }
      for (const [k, cell] of frame.closureCells.entries()) {
        if (k === '__class__') continue;
        this.tracer.pushOp([T_CELL_BIND, frame.id, k, cell.id]);
        if (cell.value !== UNBOUND && frame.code.cellvars.includes(k)) {
          this.tracer.pushOp([T_LOCAL_SET, frame.id, k, false, null, this.tracer.encode(cell)]);
        }
      }
    }
    this.tracer.commitStep(frame.line, eventType, frame.id);
    this.lastTracedLine = frame.line;
    this.lastTracedFrame = frame.id;
  }

  _popFrameTrace(frame, retVal, eventType = EV_RETURN) {
    if (!this.traceEnabled || frame.code.flags.isComp) return;
    this.tracer.pushOp([T_FRAME_POP, frame.id, this.tracer.encode(retVal)]);
    this.tracer.commitStep(frame.line, eventType, frame.id);
  }

  _maybeStepTrace(frame, line, force = false) {
    if (!this.traceEnabled || frame.code.flags.isComp) return;
    if (!force && line === this.lastTracedLine && frame.id === this.lastTracedFrame) return;
    if (line !== frame.line) {
      this.tracer.pushOp([T_FRAME_LINE, frame.id, frame.line, line]);
      frame.line = line;
    }
    this.tracer.commitStep(line, EV_LINE, frame.id);
    this.lastTracedLine = line;
    this.lastTracedFrame = frame.id;
    this.stepCounter++;
  }

  _runFrame(frame, enterEvent = EV_CALL) {
    const code = frame.code;
    const ops = code.ops;
    const args = code.args;
    const lines = code.lines;
    const consts = code.consts;
    const stack = frame.stack;

    this.callStack.push(frame);
    if (!frame.isModule) {
      this._pushFrameTrace(frame, enterEvent);
    } else if (this.traceEnabled) {
      this.tracer.pushOp([T_FRAME_PUSH, frame.id, '<전역>', 0, frame.line, false]);
      this.lastTracedFrame = frame.id;
      this.lastTracedLine = -1;
    }

    const doUnwind = (unwind) => {
      while (frame.blocks.length > 0) {
        const blk = frame.blocks[frame.blocks.length - 1];
        if (blk.kind === 'loop') {
          if (unwind.kind === 'break') {
            frame.blocks.pop();
            stack.length = blk.isFor ? Math.max(0, blk.stackLen - 1) : blk.stackLen;
            frame.ip = blk.target;
            frame.pendingUnwind = null;
            return true;
          }
          if (unwind.kind === 'continue') {
            stack.length = blk.stackLen;
            frame.ip = unwind.target;
            frame.pendingUnwind = null;
            return true;
          }
          frame.blocks.pop();
          continue;
        }
        if (blk.kind === 'except') {
          frame.blocks.pop();
          if (unwind.kind === 'exception') {
            stack.length = blk.stackLen;
            stack.push(unwind.value);
            this.activeExcStack.push(unwind.value);
            frame.ip = blk.handlerIp;
            frame.pendingUnwind = null;
            if (this.traceEnabled) this.tracer.pushOp([T_EXC_CLEAR]);
            return true;
          }
          continue;
        }
        if (blk.kind === 'finally' || blk.kind === 'with') {
          frame.blocks.pop();
          stack.length = blk.stackLen;
          if (blk.kind === 'with') {
            if (!frame.withStack) frame.withStack = [];
            frame.withStack.push(blk);
          }
          frame.pendingUnwind = unwind;
          frame.ip = blk.handlerIp;
          return true;
        }
      }
      return false;
    };

    try {
      while (frame.ip < ops.length) {
        if (++this.instrCount > this.instrLimit) {
          throw this.mkExc('RuntimeError', '실행 단계 한도를 초과했어요 (무한 루프일 수 있어요)');
        }
        const ip = frame.ip++;
        const op = ops[ip];
        const arg = args[ip];
        const line = lines[ip];

        if (this.traceEnabled && !code.flags.isComp) {
          const prevLine = frame.line;
          if (line !== prevLine) {
            this._maybeStepTrace(frame, line, false);
          } else if (op === OP.FOR_ITER) {
            // Also step on loop iteration even if single-line loop
            if (this.tracer.stepCount < this.maxSteps) {
              this._maybeStepTrace(frame, line, true);
            }
          }
        } else {
          frame.line = line;
        }

        try {
          switch (op) {
            case OP.LOAD_CONST: {
              const c = consts[arg];
              stack.push(c && c.__ellipsis ? ELLIPSIS : c);
              break;
            }
            case OP.POP_TOP: stack.pop(); break;
            case OP.DUP_TOP: stack.push(stack[stack.length - 1]); break;
            case OP.DUP_TOP_TWO: {
              const a = stack[stack.length - 2];
              const b = stack[stack.length - 1];
              stack.push(a, b);
              break;
            }
            case OP.ROT_TWO: {
              const a = stack.pop();
              const b = stack.pop();
              stack.push(a, b);
              break;
            }
            case OP.ROT_THREE: {
              const a = stack.pop();
              const b = stack.pop();
              const c = stack.pop();
              stack.push(a, c, b);
              break;
            }

            case OP.LOAD_FAST: {
              if (!frame.locals.has(arg)) {
                throw this.mkExc('UnboundLocalError', `local variable '${arg}' referenced before assignment`);
              }
              stack.push(frame.locals.get(arg));
              break;
            }
            case OP.STORE_FAST:
              this.setLocal(frame, arg, stack.pop());
              break;
            case OP.DELETE_FAST:
              this.delLocal(frame, arg);
              break;

            case OP.LOAD_DEREF: {
              const cell = frame.closureCells.get(arg);
              if (!cell || cell.value === UNBOUND) {
                throw this.mkExc('UnboundLocalError', `free variable '${arg}' referenced before assignment in enclosing scope`);
              }
              stack.push(cell.value);
              break;
            }
            case OP.STORE_DEREF: {
              let cell = frame.closureCells.get(arg);
              if (!cell) {
                cell = this.mkCell(arg, UNBOUND);
                frame.closureCells.set(arg, cell);
              }
              this.setCell(cell, stack.pop());
              break;
            }
            case OP.DELETE_DEREF: {
              const cell = frame.closureCells.get(arg);
              if (!cell || cell.value === UNBOUND) throw this.mkExc('UnboundLocalError', `free variable '${arg}' referenced before assignment`);
              cell.value = UNBOUND;
              break;
            }
            case OP.LOAD_CLOSURE: {
              let cell = frame.closureCells.get(arg);
              if (!cell) {
                cell = this.mkCell(arg, UNBOUND);
                frame.closureCells.set(arg, cell);
              }
              stack.push(cell);
              break;
            }

            case OP.LOAD_GLOBAL: {
              if (frame.globals.has(arg)) stack.push(frame.globals.get(arg));
              else if (this.builtins.has(arg)) stack.push(this.builtins.get(arg));
              else throw this.mkExc('NameError', `name '${arg}' is not defined`);
              break;
            }
            case OP.STORE_GLOBAL:
              this.setGlobal(arg, stack.pop());
              break;
            case OP.DELETE_GLOBAL:
              if (!frame.globals.has(arg)) throw this.mkExc('NameError', `name '${arg}' is not defined`);
              frame.globals.delete(arg);
              if (this.traceEnabled) this.tracer.pushOp([T_GLOBAL_DEL, arg, null]);
              break;

            case OP.LOAD_NAME: {
              if (frame.classObj && frame.classObj.attrs.has(arg)) stack.push(frame.classObj.attrs.get(arg));
              else if (frame.locals.has(arg)) stack.push(frame.locals.get(arg));
              else if (frame.globals.has(arg)) stack.push(frame.globals.get(arg));
              else if (this.builtins.has(arg)) stack.push(this.builtins.get(arg));
              else throw this.mkExc('NameError', `name '${arg}' is not defined`);
              break;
            }
            case OP.STORE_NAME: {
              const v = stack.pop();
              if (frame.classObj) this.setAttrRaw(frame.classObj, arg, v);
              else this.setLocal(frame, arg, v);
              break;
            }
            case OP.DELETE_NAME: {
              if (frame.classObj) this.delAttrRaw(frame.classObj, arg);
              else this.delLocal(frame, arg);
              break;
            }

            case OP.LOAD_ATTR:
              stack.push(this.getAttr(stack.pop(), arg));
              break;
            case OP.STORE_ATTR: {
              const obj = stack.pop();
              const val = stack.pop();
              this.setAttr(obj, arg, val);
              break;
            }
            case OP.DELETE_ATTR:
              this.delAttrRaw(stack.pop(), arg);
              break;

            case OP.LOAD_SUBSCR: {
              const key = stack.pop();
              const obj = stack.pop();
              stack.push(this.getItem(obj, key));
              break;
            }
            case OP.STORE_SUBSCR: {
              const key = stack.pop();
              const obj = stack.pop();
              const val = stack.pop();
              this.setItem(obj, key, val);
              break;
            }
            case OP.DELETE_SUBSCR: {
              const key = stack.pop();
              const obj = stack.pop();
              this.delItem(obj, key);
              break;
            }
            case OP.BUILD_SLICE: {
              const step = stack.pop();
              const stop = stack.pop();
              const start = stack.pop();
              stack.push(this.mkSlice(start, stop, step));
              break;
            }

            case OP.UNARY_OP:
              stack.push(this.unaryOp(arg, stack.pop()));
              break;
            case OP.BINARY_OP: {
              const b = stack.pop();
              const a = stack.pop();
              stack.push(this.binaryOp(arg, a, b, false));
              break;
            }
            case OP.INPLACE_OP: {
              const b = stack.pop();
              const a = stack.pop();
              stack.push(this.binaryOp(arg, a, b, true));
              break;
            }
            case OP.COMPARE_OP: {
              const b = stack.pop();
              const a = stack.pop();
              stack.push(this.pyCompare(a, b, arg));
              break;
            }

            case OP.BUILD_LIST: {
              const items = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(this.mkList(items));
              break;
            }
            case OP.BUILD_TUPLE: {
              const items = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(this.mkTuple(items));
              break;
            }
            case OP.BUILD_SET: {
              const items = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(this.mkSet(items));
              break;
            }
            case OP.BUILD_MAP: {
              const d = this.mkDict();
              if (arg > 0) {
                const raw = stack.splice(stack.length - arg * 2, arg * 2);
                for (let i = 0; i < raw.length; i += 2) this.dictSet(d, raw[i], raw[i + 1]);
              }
              stack.push(d);
              break;
            }
            case OP.LIST_APPEND: {
              const val = stack.pop();
              const list = stack[stack.length - 1 - arg];
              this.seqSplice(list, list.items.length, 0, [val]);
              break;
            }
            case OP.LIST_EXTEND: {
              const it = stack.pop();
              const list = stack[stack.length - 1 - arg];
              this.seqSplice(list, list.items.length, 0, this.iterToArray(it));
              break;
            }
            case OP.SET_ADD: {
              const val = stack.pop();
              const setObj = stack[stack.length - 1 - arg];
              this.setAdd(setObj, val);
              break;
            }
            case OP.SET_UPDATE: {
              const it = stack.pop();
              const setObj = stack[stack.length - 1 - arg];
              for (const x of this.iterToArray(it)) this.setAdd(setObj, x);
              break;
            }
            case OP.MAP_ADD: {
              const val = stack.pop();
              const key = stack.pop();
              const dict = stack[stack.length - 1 - arg];
              this.dictSet(dict, key, val);
              break;
            }
            case OP.DICT_UPDATE: {
              const other = stack.pop();
              const dict = stack[stack.length - 1 - arg];
              if (other && other.kind === 'dict') {
                for (const e of other.order) this.dictSet(dict, e.key, e.value);
              } else {
                throw this.mkExc('TypeError', `'${pyTypeName(other, this.classes)}' object is not a mapping`);
              }
              break;
            }

            case OP.UNPACK_SEQUENCE: {
              const seq = this.iterToArray(stack.pop());
              if (seq.length !== arg) {
                throw this.mkExc('ValueError', seq.length < arg
                  ? `not enough values to unpack (expected ${arg}, got ${seq.length})`
                  : `too many values to unpack (expected ${arg})`);
              }
              for (let i = seq.length - 1; i >= 0; i--) stack.push(seq[i]);
              break;
            }
            case OP.UNPACK_EX: {
              const [before, after] = arg;
              const seq = this.iterToArray(stack.pop());
              if (seq.length < before + after) {
                throw this.mkExc('ValueError', `not enough values to unpack (expected at least ${before + after}, got ${seq.length})`);
              }
              for (let i = seq.length - 1; i >= seq.length - after; i--) stack.push(seq[i]);
              stack.push(this.mkList(seq.slice(before, seq.length - after)));
              for (let i = before - 1; i >= 0; i--) stack.push(seq[i]);
              break;
            }

            case OP.FORMAT_VALUE: {
              const spec = arg.hasSpec ? String(stack.pop()) : '';
              let val = stack.pop();
              if (arg.conv === 'r') val = this.pyRepr(val);
              else if (arg.conv === 's') val = this.pyStr(val);
              else if (arg.conv === 'a') val = this.pyRepr(val);
              stack.push(pyFormatBasic(val, spec));
              break;
            }
            case OP.BUILD_STRING: {
              const parts = arg > 0 ? stack.splice(stack.length - arg, arg) : [];
              stack.push(parts.join(''));
              break;
            }

            case OP.JUMP: frame.ip = arg; break;
            case OP.POP_JUMP_IF_FALSE:
              if (!this.pyBool(stack.pop())) frame.ip = arg;
              break;
            case OP.POP_JUMP_IF_TRUE:
              if (this.pyBool(stack.pop())) frame.ip = arg;
              break;
            case OP.JUMP_IF_FALSE_OR_POP: {
              const top = stack[stack.length - 1];
              if (!this.pyBool(top)) frame.ip = arg;
              else stack.pop();
              break;
            }
            case OP.JUMP_IF_TRUE_OR_POP: {
              const top = stack[stack.length - 1];
              if (this.pyBool(top)) frame.ip = arg;
              else stack.pop();
              break;
            }

            case OP.GET_ITER:
              stack.push(this.getIter(stack.pop()));
              break;
            case OP.FOR_ITER: {
              const it = stack[stack.length - 1];
              const next = this.iterNext(it);
              if (next === STOP_ITER) {
                stack.pop();
                frame.ip = arg;
              } else {
                stack.push(next);
              }
              break;
            }

            case OP.YIELD_VALUE: {
              const val = stack.pop();
              if (this.traceEnabled && frame.yieldedGen) {
                this.tracer.commitStep(frame.line, EV_YIELD, frame.id);
              }
              this.callStack.pop();
              return { __yielded: true, value: val };
            }
            case OP.YIELD_FROM: {
              const subIt = stack.pop();
              while (true) {
                const next = this.iterNext(subIt);
                if (next === STOP_ITER) break;
                // Re-execute loop after yielding!
                stack.push(subIt);
                frame.ip = ip; // stay on YIELD_FROM? Wait: subIt was popped before, push again
                // Easier: save subIt directly on frame? Even simpler: decrement ip & push subIt!
                // Wait: next time generator resumes, `sendVal` is pushed on top of stack!
                // Pop sendVal at resume by using a tiny helper state:
                frame._yfSub = subIt;
                frame.ip = ip + 1;
                // Swap to YIELD_FROM_CONT logic:
                const saveIp = ip;
                frame.ip = saveIp;
                this.callStack.pop();
                // Wait: push back subIt before returning? We already pushed subIt above.
                // Mark special flag so resume drops sent value before re-entering YIELD_FROM.
                frame._yfResume = true;
                return { __yielded: true, value: next };
              }
              stack.push(null); // yield from expression value
              break;
            }

            case OP.MAKE_FUNCTION: {
              const name = stack.pop();
              const fcode = stack.pop();
              let closureCells = null;
              let kwdefaults = null;
              let defaults = null;
              if (arg & 8) {
                const ct = stack.pop();
                closureCells = new Map();
                for (let i = 0; i < fcode.freevars.length; i++) {
                  closureCells.set(fcode.freevars[i], ct.items[i]);
                }
              }
              if (arg & 2) {
                const kd = stack.pop();
                kwdefaults = new Map();
                for (const e of kd.order) kwdefaults.set(e.key, e.value);
              }
              if (arg & 1) {
                const dt = stack.pop();
                defaults = dt.items.slice();
              }
              stack.push(this.mkFunction(name, fcode, defaults, kwdefaults, closureCells, frame.globals));
              break;
            }
            case OP.CALL_FUNCTION: {
              const total = arg.pos + arg.kw.length;
              const raw = total > 0 ? stack.splice(stack.length - total, total) : [];
              const callee = stack.pop();
              const posArgs = raw.slice(0, arg.pos);
              const kwEntries = [];
              for (let i = 0; i < arg.kw.length; i++) kwEntries.push([arg.kw[i], raw[arg.pos + i]]);
              stack.push(this.callValue(callee, posArgs, kwEntries));
              break;
            }
            case OP.CALL_FUNCTION_EX: {
              const kwDict = stack.pop();
              const posList = stack.pop();
              const callee = stack.pop();
              const kwEntries = kwDict.order.map((e) => [String(e.key), e.value]);
              stack.push(this.callValue(callee, posList.items.slice(), kwEntries));
              break;
            }
            case OP.LOAD_BUILD_CLASS:
              stack.push(this.builtins.get('__build_class__'));
              break;

            case OP.RETURN_VALUE: {
              const retVal = stack.pop();
              if (frame.blocks.some((b) => b.kind === 'finally' || b.kind === 'with')) {
                doUnwind({ kind: 'return', value: retVal });
                break;
              }
              this.callStack.pop();
              if (!frame.isModule) this._popFrameTrace(frame, retVal, EV_RETURN);
              return retVal;
            }

            case OP.SETUP_LOOP:
              frame.blocks.push({ kind: 'loop', target: arg, stackLen: stack.length, isFor: ops[ip + 1] === OP.FOR_ITER });
              break;
            case OP.BREAK_LOOP:
              doUnwind({ kind: 'break', target: arg });
              break;
            case OP.CONTINUE_LOOP:
              doUnwind({ kind: 'continue', target: arg });
              break;

            case OP.SETUP_EXCEPT:
              frame.blocks.push({ kind: 'except', handlerIp: arg, stackLen: stack.length });
              break;
            case OP.SETUP_FINALLY:
              frame.blocks.push({ kind: 'finally', handlerIp: arg, stackLen: stack.length });
              break;
            case OP.SETUP_WITH: {
              const ctx = stack.pop();
              const exitFn = this.getAttr(ctx, '__exit__');
              const enterFn = this.getAttr(ctx, '__enter__');
              const entered = this.callValue(enterFn, [], []);
              frame.blocks.push({ kind: 'with', handlerIp: arg, exitFn, stackLen: stack.length });
              stack.push(entered);
              break;
            }
            case OP.EXIT_WITH: {
              const blk = frame.withStack && frame.withStack.length > 0 ? frame.withStack.pop() : null;
              const u = frame.pendingUnwind;
              if (blk) {
                if (u && u.kind === 'exception') {
                  const suppress = this.pyBool(this.callValue(blk.exitFn, [u.value.cls, u.value, null], []));
                  if (suppress) frame.pendingUnwind = null;
                } else {
                  this.callValue(blk.exitFn, [null, null, null], []);
                }
              }
              break;
            }
            case OP.POP_BLOCK: {
              const b = frame.blocks.pop();
              if (b && b.kind === 'with') {
                if (!frame.withStack) frame.withStack = [];
                frame.withStack.push(b);
              }
              break;
            }
            case OP.BEGIN_FINALLY:
              frame.pendingUnwind = null;
              break;
            case OP.END_FINALLY: {
              const u = frame.pendingUnwind;
              frame.pendingUnwind = null;
              if (u) {
                if (u.kind === 'return') {
                  if (!doUnwind(u)) {
                    this.callStack.pop();
                    if (!frame.isModule) this._popFrameTrace(frame, u.value, EV_RETURN);
                    return u.value;
                  }
                } else if (u.kind === 'exception') {
                  if (!doUnwind(u)) throw new PyExceptionSignal(u.value);
                } else {
                  doUnwind(u);
                }
              }
              break;
            }
            case OP.CHECK_EXC_MATCH: {
              const excTypes = stack.pop();
              const excObj = stack.pop();
              stack.push(isInstance(excObj, excTypes, this.classes));
              break;
            }
            case OP.POP_EXCEPT:
              this.activeExcStack.pop();
              break;
            case OP.RAISE_VARARGS: {
              if (arg === 0) {
                const top = this.activeExcStack[this.activeExcStack.length - 1];
                if (!top) throw this.mkExc('RuntimeError', 'No active exception to reraise');
                throw new PyExceptionSignal(top);
              }
              if (arg === 2) stack.pop(); // ignore cause for simplicity
              const val = stack.pop();
              if (val && val.kind === 'class' && val.mro.includes(this.classes.BaseException)) {
                throw new PyExceptionSignal(this.mkInstance(val, []));
              }
              if (val && val.kind === 'instance' && val.cls.mro.includes(this.classes.BaseException)) {
                throw new PyExceptionSignal(val);
              }
              throw this.mkExc('TypeError', 'exceptions must derive from BaseException');
            }

            case OP.IMPORT_NAME: {
              stack.pop(); // names
              stack.pop(); // level
              const mod = this.modules.get(arg);
              if (!mod) throw this.mkExc('ModuleNotFoundError', `No module named '${arg}'`);
              stack.push(mod);
              break;
            }
            case OP.IMPORT_FROM: {
              const mod = stack[stack.length - 1];
              if (!mod.attrs.has(arg)) throw this.mkExc('ImportError', `cannot import name '${arg}' from '${mod.name}'`);
              stack.push(mod.attrs.get(arg));
              break;
            }
            case OP.IMPORT_STAR: {
              const mod = stack.pop();
              for (const [k, v] of mod.attrs.entries()) {
                if (!k.startsWith('_')) this.setGlobal(k, v);
              }
              break;
            }

            default:
              throw this.mkExc('RuntimeError', `Unknown opcode: ${op}`);
          }

          // Handle YIELD_FROM cleanly without duplicate pop
        } catch (err) {
          const sig = this.toExcSignal(err);
          const excObj = sig.excObj;
          const excName = excObj.cls.name;
          const excMsg = pyStrBasic(excObj);
          this.lastExcLine = frame.line || 1;
          if (this.traceEnabled && !code.flags.isComp) {
            this.tracer.pushOp([T_EXC, excName, excMsg, frame.line, explainPythonError(excName, excMsg, frame.line)]);
            this.tracer.commitStep(frame.line, EV_EXCEPTION, frame.id);
          }
          if (!doUnwind({ kind: 'exception', value: excObj })) {
            this.callStack.pop();
            throw sig;
          }
        }
      }
      this.callStack.pop();
      return null;
    } finally {
      // Wait: callStack is explicitly popped on return/yield/throw paths above.
    }
  }

  run(moduleCode) {
    const moduleFrame = this._createFrame(moduleCode, this.globals, null, null, 0, false);
    try {
      this._runFrame(moduleFrame, EV_CALL);
      if (this.traceEnabled) {
        this.tracer.pushOp([T_EXC_CLEAR]);
        this.tracer.commitStep(moduleFrame.line, EV_FINISH, moduleFrame.id);
      }
      return {
        ok: true,
        stdout: this.stdout,
        error: null,
        trace: this.traceEnabled ? this.tracer.finalize() : null,
      };
    } catch (err) {
      const sig = this.toExcSignal(err);
      const excObj = sig.excObj;
      const pyType = excObj.cls.name;
      const msg = pyStrBasic(excObj);
      const line = this.lastExcLine || moduleFrame.line || 1;
      const hint = explainPythonError(pyType, msg, line);
      if (this.traceEnabled) {
        this.tracer.pushOp([T_EXC, pyType, msg, line, hint]);
        this.tracer.commitStep(line, EV_EXCEPTION, moduleFrame.id);
      }
      return {
        ok: false,
        stdout: this.stdout,
        error: { type: pyType, message: msg, line, hint },
        trace: this.traceEnabled ? this.tracer.finalize() : null,
      };
    }
  }
}

function pyStrip(str, chars, left, right) {
  if (chars === null) {
    if (left && right) return str.trim();
    if (left) return str.trimStart();
    if (right) return str.trimEnd();
    return str;
  }
  const set = new Set(Array.from(chars));
  const cps = Array.from(str);
  let s = 0; let e = cps.length;
  if (left) while (s < e && set.has(cps[s])) s++;
  if (right) while (e > s && set.has(cps[e - 1])) e--;
  return cps.slice(s, e).join('');
}

function normIdx(i, len) {
  if (i < 0) return Math.max(0, len + i);
  return Math.min(len, i);
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

exports.PythonVM = PythonVM;

    },
    // [9] src/py/errors_ko.js
    9: function (exports, __req) {
// Beginner-friendly Korean explanations for Python runtime & syntax errors

function explainPythonError(pyType, msg, line) {
  const m = String(msg || '');
  const where = line ? `${line}번째 줄` : '이 위치';
  switch (pyType) {
    case 'IndexError':
      return {
        title: '인덱스가 범위를 벗어났어요',
        summary: `${where}에서 리스트·문자열·튜플의 길이보다 크거나 너무 작은 번호로 꺼내려 했어요.`,
        tip: '길이가 N이면 번호는 0부터 N-1까지(거꾸로는 -1부터 -N까지)만 쓸 수 있어요. len(...) 값을 먼저 확인해 보세요.',
      };
    case 'KeyError':
      return {
        title: '딕셔너리에 없는 키를 찾았어요',
        summary: `${where}에서 딕셔너리에 들어 있지 않은 키(${m})를 꺼내려 했어요.`,
        tip: '키가 없을 수도 있을 때는 d.get(키, 기본값)이나 `if 키 in d:`로 먼저 확인하면 안전해요.',
      };
    case 'NameError': {
      const match = m.match(/name '([^']+)'/);
      const name = match ? match[1] : '';
      return {
        title: `이름 '${name}'을(를) 찾을 수 없어요`,
        summary: `${where}에서 아직 만들지 않은 변수나 함수를 썼거나 오타가 있을 수 있어요.`,
        tip: '철자·대소문자가 정확한지, 값을 먼저 대입했는지 확인해 보세요.',
      };
    }
    case 'UnboundLocalError': {
      const match = m.match(/local variable '([^']+)'/);
      const name = match ? match[1] : '';
      return {
        title: `지역 변수 '${name}'에 값이 아직 없어요`,
        summary: `함수 안에서 '${name}'에 값을 대입하는 코드가 있으면, 파이썬은 함수 전체에서 '${name}'을 지역 변수로 취급해요.`,
        tip: '바깥 변수를 고치려면 `global` 또는 `nonlocal`을 쓰고, 읽기만 할 때는 함수 안에서 같은 이름에 대입하지 마세요.',
      };
    }
    case 'ZeroDivisionError':
      return {
        title: '0으로 나눌 수 없어요',
        summary: `${where}에서 나누기(/, //, %)의 오른쪽 값이 0이 되었어요.`,
        tip: '나누기 전에 분모가 0인지 `if b != 0:`으로 확인해 보세요.',
      };
    case 'TypeError':
      if (m.includes('not subscriptable')) {
        return {
          title: '인덱스 []를 붙일 수 없는 값이에요',
          summary: `정수나 None처럼 안의 칸을 꺼낼 수 없는 값에 []를 붙였어요.`,
          tip: '변수가 리스트·문자열·딕셔너리인지, 혹시 함수가 return을 빠져먹어 None을 돌려주지 않았는지 확인해 보세요.',
        };
      }
      if (m.includes('not callable')) {
        return {
          title: '함수처럼 호출할 수 없는 값이에요',
          summary: `숫자나 리스트 같은 값 뒤에 ()를 붙여 부르려 했어요.`,
          tip: '혹시 함수 이름과 같은 이름의 변수로 덮어쓰지 않았는지 힙 그림에서 확인해 보세요.',
        };
      }
      if (m.includes('unhashable')) {
        return {
          title: '바뀔 수 있는 값은 키나 집합에 못 넣어요',
          summary: `리스트·딕셔너리·집합처럼 나중에 내용이 바뀔 수 있는 객체는 딕셔너리 키나 set 원소로 쓸 수 없어요.`,
          tip: '대신 바꿀 수 없는 tuple이나 문자열을 사용해 보세요.',
        };
      }
      if (m.includes('item assignment')) {
        return {
          title: '한 번 만들면 못 바꾸는 값이에요',
          summary: `문자열이나 튜플은 안의 한 칸을 직접 바꿀 수 없어요.`,
          tip: '새 문자열/튜플을 만들거나, 바꿔야 하면 리스트를 써 보세요.',
        };
      }
      return {
        title: '자료형이 서로 맞지 않아요',
        summary: `${where}에서 이 자료형에는 할 수 없는 연산이나 함수 호출을 했어요. (${m})`,
        tip: '예: 문자열과 숫자를 +로 더할 때는 str(숫자) 또는 int(문자열)로 맞춰 주세요.',
      };
    case 'ValueError':
      return {
        title: '자료형은 맞지만 값이 이상해요',
        summary: `${where}에서 함수나 연산이 받아들일 수 없는 값을 넘겼어요. (${m})`,
        tip: '예: int("abc")처럼 숫자로 바꿀 수 없는 문자열이거나, unpacking할 때 왼쪽·오른쪽 개수가 다를 때 발생해요.',
      };
    case 'AttributeError':
      return {
        title: '그런 속성이나 메서드가 없어요',
        summary: `${where}에서 객체가 가지고 있지 않은 이름(.something)을 찾았어요. (${m})`,
        tip: '메서드 이름 오타인지, 변수가 None이 아닌지 확인해 보세요.',
      };
    case 'RecursionError':
      return {
        title: '재귀 호출이 너무 깊어졌어요',
        summary: `함수가 자기 자신을 끝없이 부르다가 스택 한도에 닿았어요.`,
        tip: '언젠가 멈추는 종료 조건(기저 조건)이 있는지, 호출할 때마다 문제가 작아지는지 호출 스택을 되감아 보세요.',
      };
    case 'IndentationError':
    case 'TabError':
      return {
        title: '들여쓰기가 맞지 않아요',
        summary: `파이썬은 줄 앞의 공백 개수로 코드 블록을 구분해요. ${where}의 들여쓰기를 확인해 보세요.`,
        tip: '보통 공백 4칸을 일정하게 쓰고, 콜론(:) 다음 줄은 한 단계 안쪽으로 들여써 주세요.',
      };
    case 'SyntaxError':
      return {
        title: '문법이 올바르지 않아요',
        summary: `${where}에서 파이썬이 이해할 수 없는 표현이 있어요. (${m})`,
        tip: '괄호 짝, 따옴표 닫힘, `if/for/def/class` 뒤 콜론(:), 비교 연산자 `==`와 대입 `=` 혼동을 확인해 보세요.',
      };
    case 'AssertionError':
      return {
        title: 'assert 확인이 실패했어요',
        summary: `${where}의 조건이 거짓(False)이 되었어요. (${m || '조건 불일치'})`,
        tip: '예상과 실제 값이 언제부터 달라졌는지 변수를 클릭해 마지막으로 바뀐 순간으로 점프해 보세요.',
      };
    case 'StopIteration':
      return {
        title: '꺼낼 값이 더 이상 없어요',
        summary: `제너레이터나 이터레이터의 끝에서 next()를 한 번 더 호출했어요.`,
        tip: 'next(gen, 기본값)처럼 기본값을 주거나 `for`문으로 꺼내면 자동으로 멈춰요.',
      };
    case 'OverflowError':
      return {
        title: '숫자가 float로 표현하기엔 너무 커요',
        summary: `파이썬 정수는 크기 제한이 없지만, 소수(float)는 표현할 수 있는 최댓값이 있어요.`,
        tip: '큰 정수 계산은 `/` 대신 `//` 같은 정수 연산을 유지해 보세요.',
      };
    case 'ModuleNotFoundError':
    case 'ImportError':
      return {
        title: '이 모듈은 지원하지 않아요',
        summary: `${where}에서 불러오려는 모듈이 내장 미니 표준 라이브러리에 없어요. (${m})`,
        tip: '이 교실에서는 math, collections(deque, Counter, defaultdict), copy, heapq 등을 지원해요.',
      };
    default:
      return {
        title: `${pyType} 예외가 발생했어요`,
        summary: `${where}에서 문제가 생겼어요: ${m}`,
        tip: '타임라인을 한 스텝씩 뒤로 돌려 원인이 된 변수의 값을 확인해 보세요.',
      };
  }
}

exports.explainPythonError = explainPythonError;

    },
    // [10] src/py/runtime.js
    10: function (exports, __req) {
// Python 3 object model, C3 MRO, equality/hashing, builtins, methods, and mini-stdlib

const { pyFloatStr, pyRoundNumber, pyFormatStr, pyFormatInt, pyFormatFloat } = __req(6);
const { pyErr, pyFloorDivBig, pyModBig, pyDivmodBig, pyDivmodFloat, pyFloorDivFloat, pyModFloat, bigIntToFloat, pyTrueDivBig, pyPowBig, pyPowBigMod, floatToExactBigInt, pyCompareBigFloat, parsePyInt } = __req(5);

const UNBOUND = Symbol('UNBOUND');
const STOP_ITER = Symbol('STOP_ITER');
const ELLIPSIS = { __ellipsis: true };

// --- Type checks ---
const isObj = (v) => v !== null && typeof v === 'object' && !v.__ellipsis;
const isPyInt = (v) => typeof v === 'bigint';
const isPyBool = (v) => typeof v === 'boolean';
const isPyFloat = (v) => typeof v === 'number';
const isPyStr = (v) => typeof v === 'string';
const isPyNone = (v) => v === null;
const isIntLike = (v) => typeof v === 'bigint' || typeof v === 'boolean';
const isNumLike = (v) => typeof v === 'bigint' || typeof v === 'boolean' || typeof v === 'number';
const asBigInt = (v) => (typeof v === 'boolean' ? (v ? 1n : 0n) : v);
const asFloat = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1.0 : 0.0;
  return bigIntToFloat(v);
};

// --- C3 Linearization for multiple inheritance ---
function computeMRO(cls, bases) {
  if (bases.length === 0) return [cls];
  const seqs = bases.map((b) => [...b.mro]);
  seqs.push([...bases]);
  const res = [cls];
  while (seqs.length > 0) {
    // Filter empty
    for (let i = seqs.length - 1; i >= 0; i--) {
      if (seqs[i].length === 0) seqs.splice(i, 1);
    }
    if (seqs.length === 0) break;
    let candidate = null;
    for (const seq of seqs) {
      const head = seq[0];
      const inTail = seqs.some((s) => s.indexOf(head) > 0);
      if (!inTail) { candidate = head; break; }
    }
    if (!candidate) {
      throw pyErr('TypeError', `Cannot create a consistent method resolution order (MRO) for bases ${bases.map((b) => b.name).join(', ')}`);
    }
    res.push(candidate);
    for (const seq of seqs) {
      if (seq[0] === candidate) seq.shift();
    }
  }
  return res;
}

// --- Built-in Class Hierarchy ---
function createBuiltinClasses(allocId) {
  const mk = (name, bases = [], extra = {}) => {
    const cls = {
      id: allocId(false),
      kind: 'class',
      name,
      bases,
      mro: [],
      attrs: new Map(),
      isBuiltin: true,
      ...extra,
    };
    cls.mro = computeMRO(cls, bases);
    return cls;
  };

  const object = mk('object', []);
  const typeCls = mk('type', [object]);
  const intCls = mk('int', [object]);
  const boolCls = mk('bool', [intCls]);
  const floatCls = mk('float', [object]);
  const strCls = mk('str', [object]);
  const noneType = mk('NoneType', [object]);
  const listCls = mk('list', [object]);
  const tupleCls = mk('tuple', [object]);
  const dictCls = mk('dict', [object]);
  const setCls = mk('set', [object]);
  const frozensetCls = mk('frozenset', [object]);
  const rangeCls = mk('range', [object]);
  const sliceCls = mk('slice', [object]);
  const functionCls = mk('function', [object]);
  const generatorCls = mk('generator', [object]);
  const dequeCls = mk('deque', [object]);
  const defaultdictCls = mk('defaultdict', [dictCls]);
  const CounterCls = mk('Counter', [dictCls]);
  const moduleCls = mk('module', [object]);

  // Exception hierarchy
  const BaseException = mk('BaseException', [object]);
  const Exception = mk('Exception', [BaseException]);
  const ArithmeticError = mk('ArithmeticError', [Exception]);
  const ZeroDivisionError = mk('ZeroDivisionError', [ArithmeticError]);
  const OverflowError = mk('OverflowError', [ArithmeticError]);
  const LookupError = mk('LookupError', [Exception]);
  const IndexError = mk('IndexError', [LookupError]);
  const KeyError = mk('KeyError', [LookupError]);
  const ValueError = mk('ValueError', [Exception]);
  const TypeError = mk('TypeError', [Exception]);
  const AttributeError = mk('AttributeError', [Exception]);
  const NameError = mk('NameError', [Exception]);
  const UnboundLocalError = mk('UnboundLocalError', [NameError]);
  const RuntimeError = mk('RuntimeError', [Exception]);
  const RecursionError = mk('RecursionError', [RuntimeError]);
  const NotImplementedError = mk('NotImplementedError', [RuntimeError]);
  const AssertionError = mk('AssertionError', [Exception]);
  const StopIteration = mk('StopIteration', [Exception]);
  const ImportError = mk('ImportError', [Exception]);
  const ModuleNotFoundError = mk('ModuleNotFoundError', [ImportError]);
  const SyntaxError = mk('SyntaxError', [Exception]);
  const IndentationError = mk('IndentationError', [SyntaxError]);
  const TabError = mk('TabError', [IndentationError]);

  return {
    object, type: typeCls, int: intCls, bool: boolCls, float: floatCls, str: strCls,
    NoneType: noneType, list: listCls, tuple: tupleCls, dict: dictCls,
    set: setCls, frozenset: frozensetCls, range: rangeCls, slice: sliceCls,
    function: functionCls, generator: generatorCls,
    deque: dequeCls, defaultdict: defaultdictCls, Counter: CounterCls,
    module: moduleCls,
    BaseException, Exception, ArithmeticError, ZeroDivisionError, OverflowError,
    LookupError, IndexError, KeyError, ValueError, TypeError, AttributeError,
    NameError, UnboundLocalError, RuntimeError, RecursionError, NotImplementedError,
    AssertionError, StopIteration, ImportError, ModuleNotFoundError,
    SyntaxError, IndentationError, TabError,
  };
}

function pyGetClass(v, classes) {
  if (v === null) return classes.NoneType;
  if (typeof v === 'boolean') return classes.bool;
  if (typeof v === 'bigint') return classes.int;
  if (typeof v === 'number') return classes.float;
  if (typeof v === 'string') return classes.str;
  if (v && v.__ellipsis) return classes.object;
  switch (v.kind) {
    case 'list': return classes.list;
    case 'tuple': return classes.tuple;
    case 'dict': return v.subClass === 'defaultdict' ? classes.defaultdict : (v.subClass === 'Counter' ? classes.Counter : classes.dict);
    case 'set': return classes.set;
    case 'frozenset': return classes.frozenset;
    case 'range': return classes.range;
    case 'slice': return classes.slice;
    case 'function':
    case 'bound_method':
    case 'builtin_fn': return classes.function;
    case 'generator': return classes.generator;
    case 'deque': return classes.deque;
    case 'module': return classes.module;
    case 'class': return classes.type;
    case 'instance': return v.cls;
    default: return classes.object;
  }
}

function pyTypeName(v, classes) {
  if (v === null) return 'NoneType';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'bigint') return 'int';
  if (typeof v === 'number') return 'float';
  if (typeof v === 'string') return 'str';
  if (v && v.__ellipsis) return 'ellipsis';
  if (v.kind === 'instance') return v.cls.name;
  if (v.kind === 'dict' && v.subClass) return v.subClass;
  if (v.kind === 'class') return 'type';
  if (v.kind === 'bound_method') return 'method';
  if (v.kind === 'builtin_fn') return 'builtin_function_or_method';
  return v.kind || 'object';
}

function isSubclass(sub, cls) {
  if (!sub || sub.kind !== 'class') throw pyErr('TypeError', 'issubclass() arg 1 must be a class');
  if (cls && cls.kind === 'tuple') return cls.items.some((c) => isSubclass(sub, c));
  if (!cls || cls.kind !== 'class') throw pyErr('TypeError', 'issubclass() arg 2 must be a class or tuple of classes');
  return sub.mro.includes(cls);
}

function isInstance(obj, cls, classes) {
  if (cls && cls.kind === 'tuple') return cls.items.some((c) => isInstance(obj, c, classes));
  if (!cls || cls.kind !== 'class') throw pyErr('TypeError', 'isinstance() arg 2 must be a type or tuple of types');
  const objCls = pyGetClass(obj, classes);
  return objCls.mro.includes(cls);
}

// --- Lookup attribute in class MRO ---
function lookupClassAttr(cls, name) {
  for (const c of cls.mro) {
    if (c.attrs && c.attrs.has(name)) return { value: c.attrs.get(name), owner: c };
  }
  return null;
}

// --- Dict / Set Hashable Keys ---
function makeDictKey(k) {
  if (k === null) return 'N';
  if (typeof k === 'boolean') return 'I:' + (k ? '1' : '0');
  if (typeof k === 'bigint') return 'I:' + k.toString();
  if (typeof k === 'number') {
    if (Number.isNaN(k)) return 'NAN';
    if (!Number.isFinite(k)) return k > 0 ? 'INF' : '-INF';
    const exact = floatToExactBigInt(k);
    if (exact !== null) return 'I:' + exact.toString();
    return 'F:' + (Object.is(k, -0) ? '0' : k.toString());
  }
  if (typeof k === 'string') return 'S:' + k;
  if (k && k.__ellipsis) return 'ELL';
  if (k.kind === 'tuple') {
    const parts = [];
    for (const item of k.items) parts.push(makeDictKey(item));
    return 'T:[' + parts.map((p) => p.length + ':' + p).join(',') + ']';
  }
  if (k.kind === 'frozenset') {
    const parts = [];
    for (const bucket of k.buckets.values()) {
      for (const e of bucket) parts.push(makeDictKey(e.key));
    }
    parts.sort();
    return 'FS:[' + parts.map((p) => p.length + ':' + p).join(',') + ']';
  }
  if (k.kind === 'range') {
    return `R:${k.start}:${k.stop}:${k.step}`;
  }
  if (k.kind === 'list' || k.kind === 'dict' || k.kind === 'set' || k.kind === 'deque') {
    throw pyErr('TypeError', `unhashable type: '${k.kind}'`);
  }
  if (k.kind === 'instance') {
    const customHash = lookupClassAttr(k.cls, '__hash__');
    const customEq = lookupClassAttr(k.cls, '__eq__');
    if (customEq && !customHash) {
      throw pyErr('TypeError', `unhashable type: '${k.cls.name}'`);
    }
    if (customHash && customHash.value === null) {
      throw pyErr('TypeError', `unhashable type: '${k.cls.name}'`);
    }
    return 'O:' + k.id;
  }
  return 'O:' + k.id;
}

// Fast exact equality (without invoking Python VM for pure built-in types)
function pyBasicEq(a, b) {
  if (a === b) {
    if (typeof a === 'number' && Number.isNaN(a)) return false;
    return true;
  }
  if (a === null || b === null) return false;
  if (isNumLike(a) && isNumLike(b)) {
    if (typeof a === 'number' && typeof b === 'number') return a === b;
    if (isIntLike(a) && isIntLike(b)) return asBigInt(a) === asBigInt(b);
    if (isIntLike(a) && typeof b === 'number') return pyCompareBigFloat(asBigInt(a), b) === 0;
    return pyCompareBigFloat(asBigInt(b), a) === 0;
  }
  if (typeof a === 'string' || typeof b === 'string') return false;
  if (a.__ellipsis || b.__ellipsis) return false;
  if (a.kind !== b.kind) {
    if ((a.kind === 'set' && b.kind === 'frozenset') || (a.kind === 'frozenset' && b.kind === 'set')) {
      return setEquals(a, b);
    }
    return false;
  }
  if (a.kind === 'list' || a.kind === 'tuple' || a.kind === 'deque') {
    if (a.items.length !== b.items.length) return false;
    for (let i = 0; i < a.items.length; i++) {
      if (!pyBasicEq(a.items[i], b.items[i])) return false;
    }
    return true;
  }
  if (a.kind === 'dict') {
    if (a.size !== b.size) return false;
    for (const [hk, bucket] of a.buckets.entries()) {
      const ob = b.buckets.get(hk);
      if (!ob) return false;
      for (const entry of bucket) {
        const found = ob.find((x) => pyBasicEq(x.key, entry.key));
        if (!found || !pyBasicEq(found.value, entry.value)) return false;
      }
    }
    return true;
  }
  if (a.kind === 'set' || a.kind === 'frozenset') return setEquals(a, b);
  if (a.kind === 'range') {
    const la = rangeLen(a);
    const lb = rangeLen(b);
    if (la !== lb) return false;
    if (la === 0n) return true;
    if (a.start !== b.start) return false;
    if (la === 1n) return true;
    return a.step === b.step;
  }
  if (a.kind === 'slice') return pyBasicEq(a.start, b.start) && pyBasicEq(a.stop, b.stop) && pyBasicEq(a.step, b.step);
  return a === b;
}

function setEquals(a, b) {
  if (a.size !== b.size) return false;
  for (const [hk, bucket] of a.buckets.entries()) {
    const ob = b.buckets.get(hk);
    if (!ob) return false;
    for (const entry of bucket) {
      if (!ob.some((x) => pyBasicEq(x.key, entry.key))) return false;
    }
  }
  return true;
}

// --- Range helpers ---
function rangeLen(r) {
  if (r.step > 0n) {
    if (r.start >= r.stop) return 0n;
    return (r.stop - r.start - 1n) / r.step + 1n;
  }
  if (r.start <= r.stop) return 0n;
  return (r.start - r.stop - 1n) / (-r.step) + 1n;
}

function rangeAt(r, idx) {
  const len = rangeLen(r);
  let i = idx < 0n ? idx + len : idx;
  if (i < 0n || i >= len) throw pyErr('IndexError', 'range object index out of range');
  return r.start + i * r.step;
}

function rangeContains(r, val) {
  if (!isIntLike(val)) {
    if (typeof val === 'number') {
      const bi = floatToExactBigInt(val);
      if (bi === null) return false;
      val = bi;
    } else return false;
  }
  const v = asBigInt(val);
  if (r.step > 0n) {
    if (v < r.start || v >= r.stop) return false;
    return (v - r.start) % r.step === 0n;
  }
  if (v > r.start || v <= r.stop) return false;
  return (r.start - v) % (-r.step) === 0n;
}

// --- String repr quoting (exact Python 3 style) ---
function pyStrRepr(s) {
  const hasSingle = s.includes("'");
  const hasDouble = s.includes('"');
  const quote = hasSingle && !hasDouble ? '"' : "'";
  let out = quote;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const code = s.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === quote) out += '\\' + quote;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (code < 0x20 || code === 0x7f) {
      out += '\\x' + code.toString(16).padStart(2, '0');
    } else {
      out += ch;
    }
  }
  return out + quote;
}

function pyReprBasic(v, seen = new Set()) {
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number') return pyFloatStr(v);
  if (typeof v === 'string') return pyStrRepr(v);
  if (v && v.__ellipsis) return 'Ellipsis';
  if (seen.has(v.id)) {
    if (v.kind === 'list') return '[...]';
    if (v.kind === 'tuple') return '(...)';
    if (v.kind === 'dict') return '{...}';
    if (v.kind === 'set') return 'set(...)';
    if (v.kind === 'deque') return 'deque([...])';
  }
  switch (v.kind) {
    case 'list':
      seen.add(v.id);
      const ls = '[' + v.items.map((x) => pyReprBasic(x, seen)).join(', ') + ']';
      seen.delete(v.id);
      return ls;
    case 'tuple':
      seen.add(v.id);
      const ts = v.items.length === 1
        ? '(' + pyReprBasic(v.items[0], seen) + ',)'
        : '(' + v.items.map((x) => pyReprBasic(x, seen)).join(', ') + ')';
      seen.delete(v.id);
      return ts;
    case 'dict': {
      seen.add(v.id);
      const pairs = v.order.map((e) => `${pyReprBasic(e.key, seen)}: ${pyReprBasic(e.value, seen)}`);
      seen.delete(v.id);
      const inner = '{' + pairs.join(', ') + '}';
      if (v.subClass === 'Counter') {
        const sorted = [...v.order].sort((a, b) => (a.value < b.value ? 1 : a.value > b.value ? -1 : 0));
        return 'Counter({' + sorted.map((e) => `${pyReprBasic(e.key, seen)}: ${pyReprBasic(e.value, seen)}`).join(', ') + '})';
      }
      if (v.subClass === 'defaultdict') {
        const fRepr = v.defaultFactory === null ? 'None' : pyReprBasic(v.defaultFactory, seen);
        return `defaultdict(${fRepr}, ${inner})`;
      }
      return inner;
    }
    case 'set': {
      if (v.size === 0) return 'set()';
      seen.add(v.id);
      const items = v.order.map((e) => pyReprBasic(e.key, seen));
      seen.delete(v.id);
      return '{' + items.join(', ') + '}';
    }
    case 'frozenset': {
      if (v.size === 0) return 'frozenset()';
      seen.add(v.id);
      const items = v.order.map((e) => pyReprBasic(e.key, seen));
      seen.delete(v.id);
      return 'frozenset({' + items.join(', ') + '})';
    }
    case 'range':
      return v.step === 1n
        ? `range(${v.start}, ${v.stop})`
        : `range(${v.start}, ${v.stop}, ${v.step})`;
    case 'slice':
      return `slice(${pyReprBasic(v.start)}, ${pyReprBasic(v.stop)}, ${pyReprBasic(v.step)})`;
    case 'deque': {
      seen.add(v.id);
      const s = 'deque([' + v.items.map((x) => pyReprBasic(x, seen)).join(', ') + ']' +
        (v.maxlen !== null ? `, maxlen=${v.maxlen}` : '') + ')';
      seen.delete(v.id);
      return s;
    }
    case 'function': return `<function ${v.name}>`;
    case 'bound_method': return `<bound method ${v.func.name} of ${pyReprBasic(v.self, seen)}>`;
    case 'builtin_fn': return `<built-in function ${v.name}>`;
    case 'class': return `<class '${v.name}'>`;
    case 'generator': return `<generator object ${v.name}>`;
    case 'module': return `<module '${v.name}'>`;
    case 'instance':
      if (v.excArgs !== undefined) {
        return `${v.cls.name}(${v.excArgs.map((x) => pyReprBasic(x)).join(', ')})`;
      }
      return `<${v.cls.name} object>`;
    default: return `<object>`;
  }
}

function pyStrBasic(v) {
  if (typeof v === 'string') return v;
  if (v && v.kind === 'instance' && v.excArgs !== undefined) {
    if (v.excArgs.length === 0) return '';
    if (v.excArgs.length === 1) return pyStrBasic(v.excArgs[0]);
    return '(' + v.excArgs.map((x) => pyReprBasic(x)).join(', ') + ')';
  }
  return pyReprBasic(v);
}

function pyBoolBasic(v) {
  if (v === null || v === false) return false;
  if (v === true) return true;
  if (typeof v === 'bigint') return v !== 0n;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (v && v.__ellipsis) return true;
  switch (v.kind) {
    case 'list':
    case 'tuple':
    case 'deque': return v.items.length > 0;
    case 'dict':
    case 'set':
    case 'frozenset': return v.size > 0;
    case 'range': return rangeLen(v) > 0n;
    default: return true;
  }
}

// --- Ordered Hash Container Helpers (dict / set / frozenset) ---
function dictGetEntry(dict, key) {
  const hk = makeDictKey(key);
  const bucket = dict.buckets.get(hk);
  if (!bucket) return null;
  for (const e of bucket) {
    if (pyBasicEq(e.key, key)) return e;
  }
  return null;
}

function dictSetRaw(dict, key, value) {
  const hk = makeDictKey(key);
  let bucket = dict.buckets.get(hk);
  if (bucket) {
    for (const e of bucket) {
      if (pyBasicEq(e.key, key)) {
        const old = e.value;
        e.value = value;
        return { existed: true, oldValue: old, entry: e, hk, idx: dict.order.indexOf(e) };
      }
    }
  } else {
    bucket = [];
    dict.buckets.set(hk, bucket);
  }
  const entry = { key, value, hk };
  bucket.push(entry);
  dict.order.push(entry);
  dict.size++;
  return { existed: false, oldValue: undefined, entry, hk, idx: dict.order.length - 1 };
}

function dictDeleteRaw(dict, key) {
  const hk = makeDictKey(key);
  const bucket = dict.buckets.get(hk);
  if (!bucket) return null;
  for (let i = 0; i < bucket.length; i++) {
    if (pyBasicEq(bucket[i].key, key)) {
      const entry = bucket[i];
      bucket.splice(i, 1);
      if (bucket.length === 0) dict.buckets.delete(hk);
      const idx = dict.order.indexOf(entry);
      if (idx !== -1) dict.order.splice(idx, 1);
      dict.size--;
      return { entry, hk, idx };
    }
  }
  return null;
}

function setAddRaw(setObj, key) {
  const hk = makeDictKey(key);
  let bucket = setObj.buckets.get(hk);
  if (bucket) {
    for (const e of bucket) {
      if (pyBasicEq(e.key, key)) return { added: false, hk };
    }
  } else {
    bucket = [];
    setObj.buckets.set(hk, bucket);
  }
  const entry = { key, hk };
  bucket.push(entry);
  setObj.order.push(entry);
  setObj.size++;
  return { added: true, hk, entry };
}

function setDeleteRaw(setObj, key) {
  const hk = makeDictKey(key);
  const bucket = setObj.buckets.get(hk);
  if (!bucket) return null;
  for (let i = 0; i < bucket.length; i++) {
    if (pyBasicEq(bucket[i].key, key)) {
      const entry = bucket[i];
      bucket.splice(i, 1);
      if (bucket.length === 0) setObj.buckets.delete(hk);
      const idx = setObj.order.indexOf(entry);
      if (idx !== -1) setObj.order.splice(idx, 1);
      setObj.size--;
      return { entry, hk, idx };
    }
  }
  return null;
}

function setHasRaw(setObj, key) {
  const hk = makeDictKey(key);
  const bucket = setObj.buckets.get(hk);
  if (!bucket) return false;
  return bucket.some((e) => pyBasicEq(e.key, key));
}

// --- Slice index normalization (matches CPython PySlice_AdjustIndices) ---
function adjustSlice(len, start, stop, step) {
  let s = step === null ? 1 : Number(asBigInt(step));
  if (s === 0) throw pyErr('ValueError', 'slice step cannot be zero');
  let lo, hi;
  if (start === null) lo = s < 0 ? len - 1 : 0;
  else {
    lo = Number(asBigInt(start));
    if (lo < 0) { lo += len; if (lo < 0) lo = s < 0 ? -1 : 0; }
    else if (lo >= len) lo = s < 0 ? len - 1 : len;
  }
  if (stop === null) hi = s < 0 ? -1 : len;
  else {
    hi = Number(asBigInt(stop));
    if (hi < 0) { hi += len; if (hi < 0) hi = s < 0 ? -1 : 0; }
    else if (hi >= len) hi = s < 0 ? len - 1 : len;
  }
  const indices = [];
  if (s > 0) {
    for (let i = lo; i < hi; i += s) indices.push(i);
  } else {
    for (let i = lo; i > hi; i += s) indices.push(i);
  }
  return { indices, lo, hi, step: s };
}

// --- Python Basic Ordering Comparison ---
function pyCompareBasic(a, b, op) {
  if (op === 'is') return a === b;
  if (op === 'is not') return a !== b;
  if (op === '==') return pyBasicEq(a, b);
  if (op === '!=') return !pyBasicEq(a, b);

  const cmpVal = compareOrder(a, b);
  if (cmpVal === null) return false; // NaN unordered
  if (op === '<') return cmpVal < 0;
  if (op === '<=') return cmpVal <= 0;
  if (op === '>') return cmpVal > 0;
  if (op === '>=') return cmpVal >= 0;
  return false;
}

function compareOrder(a, b) {
  if (isNumLike(a) && isNumLike(b)) {
    if (isIntLike(a) && isIntLike(b)) {
      const ba = asBigInt(a);
      const bb = asBigInt(b);
      return ba < bb ? -1 : ba > bb ? 1 : 0;
    }
    if (typeof a === 'number' && typeof b === 'number') {
      if (Number.isNaN(a) || Number.isNaN(b)) return null;
      return a < b ? -1 : a > b ? 1 : 0;
    }
    if (isIntLike(a) && typeof b === 'number') return pyCompareBigFloat(asBigInt(a), b);
    const rev = pyCompareBigFloat(asBigInt(b), a);
    return rev === null ? null : -rev;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    const cpsA = Array.from(a);
    const cpsB = Array.from(b);
    const n = Math.min(cpsA.length, cpsB.length);
    for (let i = 0; i < n; i++) {
      const ca = cpsA[i].codePointAt(0);
      const cb = cpsB[i].codePointAt(0);
      if (ca !== cb) return ca < cb ? -1 : 1;
    }
    return cpsA.length < cpsB.length ? -1 : cpsA.length > cpsB.length ? 1 : 0;
  }
  if ((a && a.kind === 'list' && b && b.kind === 'list') ||
      (a && a.kind === 'tuple' && b && b.kind === 'tuple')) {
    const n = Math.min(a.items.length, b.items.length);
    for (let i = 0; i < n; i++) {
      if (!pyBasicEq(a.items[i], b.items[i])) {
        return compareOrder(a.items[i], b.items[i]);
      }
    }
    return a.items.length < b.items.length ? -1 : a.items.length > b.items.length ? 1 : 0;
  }
  if (a && b && (a.kind === 'set' || a.kind === 'frozenset') && (b.kind === 'set' || b.kind === 'frozenset')) {
    // Sets use subset semantics handled separately in VM
    throw pyErr('TypeError', 'set ordering handled separately');
  }
  throw pyErr('TypeError', `ordering not supported between instances of '${typeof a}' and '${typeof b}'`);
}

// --- Format helper ---
function pyFormatBasic(val, spec) {
  if (typeof val === 'string') return pyFormatStr(val, spec);
  if (typeof val === 'boolean') {
    if (!spec) return val ? 'True' : 'False';
    return pyFormatInt(val ? 1n : 0n, spec);
  }
  if (typeof val === 'bigint') return pyFormatInt(val, spec);
  if (typeof val === 'number') return pyFormatFloat(val, spec);
  return pyFormatStr(pyStrBasic(val), spec);
}

// --- Stable Merge Sort (Timsort-like stability guarantee) ---
function stableSortIndices(arr, cmpFn) {
  const indices = arr.map((_, i) => i);
  indices.sort((i, j) => {
    const c = cmpFn(arr[i], arr[j]);
    if (c === 0) return i - j;
    return c;
  });
  return indices;
}



exports.computeMRO = computeMRO;
exports.createBuiltinClasses = createBuiltinClasses;
exports.pyGetClass = pyGetClass;
exports.pyTypeName = pyTypeName;
exports.isSubclass = isSubclass;
exports.isInstance = isInstance;
exports.lookupClassAttr = lookupClassAttr;
exports.makeDictKey = makeDictKey;
exports.pyBasicEq = pyBasicEq;
exports.rangeLen = rangeLen;
exports.rangeAt = rangeAt;
exports.rangeContains = rangeContains;
exports.pyStrRepr = pyStrRepr;
exports.pyReprBasic = pyReprBasic;
exports.pyStrBasic = pyStrBasic;
exports.pyBoolBasic = pyBoolBasic;
exports.dictGetEntry = dictGetEntry;
exports.dictSetRaw = dictSetRaw;
exports.dictDeleteRaw = dictDeleteRaw;
exports.setAddRaw = setAddRaw;
exports.setDeleteRaw = setDeleteRaw;
exports.setHasRaw = setHasRaw;
exports.adjustSlice = adjustSlice;
exports.pyCompareBasic = pyCompareBasic;
exports.compareOrder = compareOrder;
exports.pyFormatBasic = pyFormatBasic;
exports.stableSortIndices = stableSortIndices;
exports.UNBOUND = UNBOUND;
exports.STOP_ITER = STOP_ITER;
exports.ELLIPSIS = ELLIPSIS;
exports.isObj = isObj;
exports.isPyInt = isPyInt;
exports.isPyBool = isPyBool;
exports.isPyFloat = isPyFloat;
exports.isPyStr = isPyStr;
exports.isPyNone = isPyNone;
exports.isIntLike = isIntLike;
exports.isNumLike = isNumLike;
exports.asBigInt = asBigInt;
exports.asFloat = asFloat;
exports.pyFloorDivBig = pyFloorDivBig;
exports.pyModBig = pyModBig;
exports.pyDivmodBig = pyDivmodBig;
exports.pyDivmodFloat = pyDivmodFloat;
exports.pyFloorDivFloat = pyFloorDivFloat;
exports.pyModFloat = pyModFloat;
exports.pyTrueDivBig = pyTrueDivBig;
exports.pyPowBig = pyPowBig;
exports.pyPowBigMod = pyPowBigMod;
exports.parsePyInt = parsePyInt;
exports.pyRoundNumber = pyRoundNumber;
exports.pyFloatStr = pyFloatStr;

    },
    // [11] src/py/tracer.js
    11: function (exports, __req) {
const { pyFloatStr } = __req(6);

// Event-sourced reversible execution tracer & checkpointed time-travel player
// Designed to handle 100,000+ steps smoothly with sub-millisecond scrubbing.

const T_FRAME_PUSH = 1;
const T_FRAME_POP = 2;
const T_FRAME_LINE = 3;
const T_LOCAL_SET = 4;
const T_LOCAL_DEL = 5;
const T_GLOBAL_SET = 6;
const T_GLOBAL_DEL = 7;
const T_CELL_SET = 8;
const T_OBJ_NEW = 9;
const T_SEQ_SPLICE = 10;
const T_SEQ_SET = 11;
const T_DICT_SET = 12;
const T_DICT_DEL = 13;
const T_SET_ADD = 14;
const T_SET_DEL = 15;
const T_ATTR_SET = 16;
const T_ATTR_DEL = 17;
const T_OBJ_META = 18;
const T_STDOUT = 19;
const T_EXC = 20;
const T_EXC_CLEAR = 21;
const T_CELL_BIND = 22;

const EV_LINE = 0;
const EV_CALL = 1;
const EV_RETURN = 2;
const EV_YIELD = 3;
const EV_RESUME = 4;
const EV_EXCEPTION = 5;
const EV_STDOUT = 6;
const EV_FINISH = 7;

class TraceRecorder {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ops = [];
    this.lines = [];
    this.events = [];
    this.frameIds = [];
    this.opStarts = [];
    this.opEnds = [];
    this.stepStartOp = 0;
    this.refCache = [];
    this.cellRefCache = [];
    this.stdout = '';
    this.maxSteps = 150000;
    this.truncated = false;
    this.objFirstStep = new Map();
    this.objKinds = new Map();
  }

  ref(objId) {
    let r = this.refCache[objId];
    if (!r) {
      r = { ref: objId };
      this.refCache[objId] = r;
    }
    return r;
  }

  cellRef(cellId) {
    let r = this.cellRefCache[cellId];
    if (!r) {
      r = { cell: cellId };
      this.cellRefCache[cellId] = r;
    }
    return r;
  }

  encode(v) {
    if (v === null || typeof v === 'boolean' || typeof v === 'bigint' || typeof v === 'number' || typeof v === 'string') {
      return v;
    }
    if (v && v.__ellipsis) return { ell: true };
    if (v && v.kind === 'cell') return this.cellRef(v.id);
    if (v && typeof v.id === 'number') {
      return this.ref(v.id);
    }
    return null;
  }

  pushOp(op) {
    if (!this.enabled) return;
    this.ops.push(op);
  }

  commitStep(line, event, frameId) {
    if (!this.enabled) return;
    const stepIdx = this.lines.length;
    if (stepIdx >= this.maxSteps) {
      this.truncated = true;
      return;
    }
    this.lines.push(line | 0);
    this.events.push(event | 0);
    this.frameIds.push(frameId | 0);
    this.opStarts.push(this.stepStartOp);
    this.opEnds.push(this.ops.length);
    this.stepStartOp = this.ops.length;
  }

  get stepCount() {
    return this.lines.length;
  }

  finalize() {
    return new TracePlayer({
      ops: this.ops,
      lines: Int32Array.from(this.lines),
      events: Uint8Array.from(this.events),
      frameIds: Int32Array.from(this.frameIds),
      opStarts: Int32Array.from(this.opStarts),
      opEnds: Int32Array.from(this.opEnds),
      stdout: this.stdout,
      truncated: this.truncated,
      objFirstStep: this.objFirstStep,
      objKinds: this.objKinds,
    });
  }
}

function createEmptyState() {
  return {
    frames: new Map(), // frameId -> { id, name, line, parentId, isGen, locals: Map, order: [], cellBinds: Map }
    frameStack: [], // active frameIds bottom-to-top
    objects: new Map(), // objId -> visual object
    globals: new Map(), // name -> ref/primitive
    globalOrder: [],
    cells: new Map(), // cellId -> { id, name, hasVal, value }
    stdoutChunks: [],
    stdoutLen: 0,
    exception: null,
  };
}

function cloneVisualObject(obj) {
  const copy = {
    id: obj.id,
    kind: obj.kind,
    extra: obj.extra ? { ...obj.extra } : null,
  };
  if (obj.items) copy.items = obj.items.slice();
  if (obj.entries) {
    copy.entries = new Map();
    for (const [k, v] of obj.entries.entries()) copy.entries.set(k, { keyRepr: v.keyRepr, key: v.key, value: v.value });
    copy.order = obj.order.slice();
  }
  if (obj.members) {
    copy.members = new Map(obj.members);
    copy.order = obj.order.slice();
  }
  if (obj.attrs) {
    copy.attrs = new Map(obj.attrs);
    copy.attrOrder = obj.attrOrder.slice();
  }
  if (obj.meta) {
    copy.meta = { ...obj.meta };
    if (Array.isArray(obj.meta.yielded)) copy.meta.yielded = obj.meta.yielded.slice();
  }
  return copy;
}

function cloneState(st) {
  const frames = new Map();
  for (const [id, f] of st.frames.entries()) {
    frames.set(id, {
      id: f.id,
      name: f.name,
      line: f.line,
      parentId: f.parentId,
      isGen: f.isGen,
      locals: new Map(f.locals),
      order: f.order.slice(),
      cellBinds: new Map(f.cellBinds),
      returned: f.returned,
      returnValue: f.returnValue,
    });
  }
  const objects = new Map();
  for (const [id, o] of st.objects.entries()) {
    objects.set(id, cloneVisualObject(o));
  }
  const cells = new Map();
  for (const [id, c] of st.cells.entries()) cells.set(id, { ...c });
  return {
    frames,
    frameStack: st.frameStack.slice(),
    objects,
    globals: new Map(st.globals),
    globalOrder: st.globalOrder.slice(),
    cells,
    stdoutChunks: st.stdoutChunks.slice(),
    stdoutLen: st.stdoutLen,
    exception: st.exception ? { ...st.exception } : null,
  };
}

function applyOp(st, op) {
  switch (op[0]) {
    case T_FRAME_PUSH: {
      const [, id, name, parentId, line, isGen] = op;
      const existing = st.frames.get(id);
      if (existing) {
        existing.line = line;
        existing.returned = false;
      } else {
        st.frames.set(id, {
          id, name, line, parentId, isGen,
          locals: new Map(),
          order: [],
          cellBinds: new Map(),
          returned: false,
          returnValue: undefined,
        });
      }
      st.frameStack.push(id);
      break;
    }
    case T_FRAME_POP: {
      const [, id, retRef] = op;
      const f = st.frames.get(id);
      if (f) {
        f.returned = true;
        f.returnValue = retRef;
      }
      const idx = st.frameStack.lastIndexOf(id);
      if (idx !== -1) st.frameStack.splice(idx, 1);
      break;
    }
    case T_FRAME_LINE: {
      const f = st.frames.get(op[1]);
      if (f) f.line = op[3];
      break;
    }
    case T_LOCAL_SET: {
      const [, fid, name, hadOld, , newRef] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      if (!hadOld && !f.locals.has(name)) f.order.push(name);
      f.locals.set(name, newRef);
      break;
    }
    case T_LOCAL_DEL: {
      const [, fid, name] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      f.locals.delete(name);
      const idx = f.order.indexOf(name);
      if (idx !== -1) f.order.splice(idx, 1);
      break;
    }
    case T_GLOBAL_SET: {
      const [, name, hadOld, , newRef] = op;
      if (!hadOld && !st.globals.has(name)) st.globalOrder.push(name);
      st.globals.set(name, newRef);
      break;
    }
    case T_GLOBAL_DEL: {
      const [, name] = op;
      st.globals.delete(name);
      const idx = st.globalOrder.indexOf(name);
      if (idx !== -1) st.globalOrder.splice(idx, 1);
      break;
    }
    case T_CELL_BIND: {
      const [, fid, name, cellId] = op;
      const f = st.frames.get(fid);
      if (f) f.cellBinds.set(name, cellId);
      break;
    }
    case T_CELL_SET: {
      const [, cid, name, , , newRef] = op;
      st.cells.set(cid, { id: cid, name, hasVal: true, value: newRef });
      break;
    }
    case T_OBJ_NEW: {
      const [, objId, kind, extra] = op;
      const obj = { id: objId, kind, extra: extra ? { ...extra } : null };
      if (kind === 'list' || kind === 'tuple' || kind === 'deque') {
        obj.items = extra && extra.initItems ? extra.initItems.slice() : [];
      } else if (kind === 'dict' || kind === 'defaultdict' || kind === 'Counter') {
        obj.entries = new Map();
        obj.order = [];
      } else if (kind === 'set' || kind === 'frozenset') {
        obj.members = new Map();
        obj.order = [];
      } else if (kind === 'instance' || kind === 'class' || kind === 'function' || kind === 'module') {
        obj.attrs = new Map();
        obj.attrOrder = [];
      }
      if (kind === 'generator') {
        obj.meta = { state: 'created', line: extra ? extra.line : 1, yielded: [], name: extra ? extra.name : 'gen' };
      } else {
        obj.meta = {};
      }
      st.objects.set(objId, obj);
      break;
    }
    case T_SEQ_SPLICE: {
      const [, objId, start, delRefs, insRefs] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) {
        obj.items.splice(start, delRefs.length, ...insRefs);
      }
      break;
    }
    case T_SEQ_SET: {
      const [, objId, idx, , newRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) obj.items[idx] = newRef;
      break;
    }
    case T_DICT_SET: {
      const [, objId, keyRepr, keyRef, hadOld, , newValRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        if (!hadOld && !obj.entries.has(keyRepr)) obj.order.push(keyRepr);
        obj.entries.set(keyRepr, { keyRepr, key: keyRef, value: newValRef });
      }
      break;
    }
    case T_DICT_DEL: {
      const [, objId, keyRepr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        obj.entries.delete(keyRepr);
        const idx = obj.order.indexOf(keyRepr);
        if (idx !== -1) obj.order.splice(idx, 1);
      }
      break;
    }
    case T_SET_ADD: {
      const [, objId, keyRepr, valRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members && !obj.members.has(keyRepr)) {
        obj.members.set(keyRepr, valRef);
        obj.order.push(keyRepr);
      }
      break;
    }
    case T_SET_DEL: {
      const [, objId, keyRepr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members) {
        obj.members.delete(keyRepr);
        const idx = obj.order.indexOf(keyRepr);
        if (idx !== -1) obj.order.splice(idx, 1);
      }
      break;
    }
    case T_ATTR_SET: {
      const [, objId, attr, hadOld, , newRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        if (!hadOld && !obj.attrs.has(attr)) obj.attrOrder.push(attr);
        obj.attrs.set(attr, newRef);
      }
      break;
    }
    case T_ATTR_DEL: {
      const [, objId, attr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        obj.attrs.delete(attr);
        const idx = obj.attrOrder.indexOf(attr);
        if (idx !== -1) obj.attrOrder.splice(idx, 1);
      }
      break;
    }
    case T_OBJ_META: {
      const [, objId, key, , newVal] = op;
      const obj = st.objects.get(objId);
      if (obj) {
        if (!obj.meta) obj.meta = {};
        if (key === 'yieldPush') {
          if (!obj.meta.yielded) obj.meta.yielded = [];
          obj.meta.yielded.push(newVal);
        } else {
          obj.meta[key] = newVal;
        }
      }
      break;
    }
    case T_STDOUT: {
      st.stdoutChunks.push(op[1]);
      st.stdoutLen += op[1].length;
      break;
    }
    case T_EXC: {
      st.exception = { type: op[1], msg: op[2], line: op[3], hint: op[4] };
      break;
    }
    case T_EXC_CLEAR: {
      st.exception = null;
      break;
    }
  }
}

function revertOp(st, op) {
  switch (op[0]) {
    case T_FRAME_PUSH: {
      const id = op[1];
      st.frameStack.pop();
      // If it was a brand new frame (not a resumed generator), remove cleanly
      const f = st.frames.get(id);
      if (f && !f.isGen) st.frames.delete(id);
      break;
    }
    case T_FRAME_POP: {
      const id = op[1];
      const f = st.frames.get(id);
      if (f) {
        f.returned = false;
        f.returnValue = undefined;
      }
      st.frameStack.push(id);
      break;
    }
    case T_FRAME_LINE: {
      const f = st.frames.get(op[1]);
      if (f) f.line = op[2];
      break;
    }
    case T_LOCAL_SET: {
      const [, fid, name, hadOld, oldRef] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      if (hadOld) f.locals.set(name, oldRef);
      else {
        f.locals.delete(name);
        const idx = f.order.indexOf(name);
        if (idx !== -1) f.order.splice(idx, 1);
      }
      break;
    }
    case T_LOCAL_DEL: {
      const [, fid, name, oldRef] = op;
      const f = st.frames.get(fid);
      if (!f) break;
      if (!f.locals.has(name)) f.order.push(name);
      f.locals.set(name, oldRef);
      break;
    }
    case T_GLOBAL_SET: {
      const [, name, hadOld, oldRef] = op;
      if (hadOld) st.globals.set(name, oldRef);
      else {
        st.globals.delete(name);
        const idx = st.globalOrder.indexOf(name);
        if (idx !== -1) st.globalOrder.splice(idx, 1);
      }
      break;
    }
    case T_GLOBAL_DEL: {
      const [, name, oldRef] = op;
      if (!st.globals.has(name)) st.globalOrder.push(name);
      st.globals.set(name, oldRef);
      break;
    }
    case T_CELL_BIND: {
      const [, fid, name] = op;
      const f = st.frames.get(fid);
      if (f) f.cellBinds.delete(name);
      break;
    }
    case T_CELL_SET: {
      const [, cid, name, hadOld, oldRef] = op;
      if (hadOld) st.cells.set(cid, { id: cid, name, hasVal: true, value: oldRef });
      else st.cells.delete(cid);
      break;
    }
    case T_OBJ_NEW: {
      st.objects.delete(op[1]);
      break;
    }
    case T_SEQ_SPLICE: {
      const [, objId, start, delRefs, insRefs] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) {
        obj.items.splice(start, insRefs.length, ...delRefs);
      }
      break;
    }
    case T_SEQ_SET: {
      const [, objId, idx, oldRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.items) obj.items[idx] = oldRef;
      break;
    }
    case T_DICT_SET: {
      const [, objId, keyRepr, keyRef, hadOld, oldValRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        if (hadOld) {
          obj.entries.set(keyRepr, { keyRepr, key: keyRef, value: oldValRef });
        } else {
          obj.entries.delete(keyRepr);
          const idx = obj.order.indexOf(keyRepr);
          if (idx !== -1) obj.order.splice(idx, 1);
        }
      }
      break;
    }
    case T_DICT_DEL: {
      const [, objId, keyRepr, keyRef, oldValRef, oldIdx] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.entries) {
        obj.entries.set(keyRepr, { keyRepr, key: keyRef, value: oldValRef });
        if (!obj.order.includes(keyRepr)) {
          obj.order.splice(oldIdx, 0, keyRepr);
        }
      }
      break;
    }
    case T_SET_ADD: {
      const [, objId, keyRepr] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members) {
        obj.members.delete(keyRepr);
        const idx = obj.order.indexOf(keyRepr);
        if (idx !== -1) obj.order.splice(idx, 1);
      }
      break;
    }
    case T_SET_DEL: {
      const [, objId, keyRepr, valRef, oldIdx] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.members && !obj.members.has(keyRepr)) {
        obj.members.set(keyRepr, valRef);
        obj.order.splice(oldIdx, 0, keyRepr);
      }
      break;
    }
    case T_ATTR_SET: {
      const [, objId, attr, hadOld, oldRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        if (hadOld) obj.attrs.set(attr, oldRef);
        else {
          obj.attrs.delete(attr);
          const idx = obj.attrOrder.indexOf(attr);
          if (idx !== -1) obj.attrOrder.splice(idx, 1);
        }
      }
      break;
    }
    case T_ATTR_DEL: {
      const [, objId, attr, oldRef] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.attrs) {
        if (!obj.attrs.has(attr)) obj.attrOrder.push(attr);
        obj.attrs.set(attr, oldRef);
      }
      break;
    }
    case T_OBJ_META: {
      const [, objId, key, oldVal] = op;
      const obj = st.objects.get(objId);
      if (obj && obj.meta) {
        if (key === 'yieldPush') {
          if (obj.meta.yielded) obj.meta.yielded.pop();
        } else {
          obj.meta[key] = oldVal;
        }
      }
      break;
    }
    case T_STDOUT: {
      const popped = st.stdoutChunks.pop();
      if (popped) st.stdoutLen -= popped.length;
      break;
    }
    case T_EXC: {
      st.exception = null;
      break;
    }
    case T_EXC_CLEAR: {
      // rare; handled cleanly via forward checkpoint
      break;
    }
  }
}

class TracePlayer {
  constructor(data) {
    this.ops = data.ops;
    this.lines = data.lines;
    this.events = data.events;
    this.frameIds = data.frameIds;
    this.opStarts = data.opStarts;
    this.opEnds = data.opEnds;
    this.stdout = data.stdout;
    this.truncated = data.truncated;
    this.objFirstStep = data.objFirstStep;
    this.objKinds = data.objKinds;
    this.stepCount = this.lines.length;

    this.currentStep = -1;
    this.state = createEmptyState();
    this.checkpoints = []; // [{ step, state }]
    this.checkpointInterval = 0;

    if (this.stepCount > 0) {
      this._buildCheckpoints();
      this.seek(0);
    }
  }

  _estimateHeapSize(st) {
    let n = st.globals.size + st.frames.size;
    for (const o of st.objects.values()) {
      if (o.items) n += o.items.length;
      else if (o.entries) n += o.entries.size;
      else if (o.members) n += o.members.size;
      else if (o.attrs) n += o.attrs.size;
      else n += 1;
    }
    return n;
  }

  _buildCheckpoints() {
    if (this.stepCount <= 600) return;
    let K = Math.max(250, Math.ceil(this.stepCount / 64));
    this.checkpointInterval = K;
    const st = createEmptyState();
    let totalCloned = 0;
    const MAX_CLONED_ELEMS = 180000;
    let nextCp = K - 1;
    for (let s = 0; s < this.stepCount; s++) {
      const a = this.opStarts[s];
      const b = this.opEnds[s];
      for (let i = a; i < b; i++) applyOp(st, this.ops[i]);
      if (s >= nextCp && totalCloned < MAX_CLONED_ELEMS) {
        const heapSz = this._estimateHeapSize(st);
        if (heapSz < 12000) {
          this.checkpoints.push({ step: s, state: cloneState(st) });
          totalCloned += heapSz;
        }
        // Adapt interval if heap is getting large
        const factor = heapSz > 800 ? 4 : (heapSz > 200 ? 2 : 1);
        nextCp = s + K * factor;
      }
    }
    // Reset working state
    this.state = createEmptyState();
    this.currentStep = -1;
  }

  seek(targetStep) {
    if (this.stepCount === 0) return this.state;
    const t = Math.max(0, Math.min(this.stepCount - 1, targetStep | 0));
    if (t === this.currentStep) return this.state;

    const dist = Math.abs(t - this.currentStep);
    // Find best checkpoint <= t if distance is big enough
    if (this.checkpoints.length > 0 && dist > (this.checkpointInterval || 400)) {
      let bestCp = null;
      let lo = 0;
      let hi = this.checkpoints.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (this.checkpoints[mid].step <= t) {
          bestCp = this.checkpoints[mid];
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (bestCp && (this.currentStep < 0 || Math.abs(t - bestCp.step) < dist)) {
        this.state = cloneState(bestCp.state);
        this.currentStep = bestCp.step;
      } else if (t < this.currentStep && dist > 2000) {
        // Restart from empty if closer than current
        if (t < dist) {
          this.state = createEmptyState();
          this.currentStep = -1;
        }
      }
    }

    if (t > this.currentStep) {
      for (let s = this.currentStep + 1; s <= t; s++) {
        const a = this.opStarts[s];
        const b = this.opEnds[s];
        for (let i = a; i < b; i++) applyOp(this.state, this.ops[i]);
      }
    } else {
      for (let s = this.currentStep; s > t; s--) {
        const a = this.opStarts[s];
        const b = this.opEnds[s];
        for (let i = b - 1; i >= a; i--) revertOp(this.state, this.ops[i]);
      }
    }
    this.currentStep = t;
    return this.state;
  }

  getStepDiff(step = this.currentStep) {
    const changedLocals = new Map(); // "fid:name" -> { oldRef, newRef, hadOld }
    const changedGlobals = new Map(); // name -> { oldRef, newRef, hadOld }
    const changedCells = new Map(); // cellId -> { oldRef, newRef, hadOld }
    const newObjects = new Set();
    const mutatedObjects = new Map(); // objId -> { indices: Set, keys: Set, attrs: Set, summary }
    const stdoutAdded = [];
    let returnedFrame = null;
    let pushedFrame = null;
    let excInfo = null;

    if (step < 0 || step >= this.stepCount) {
      return { changedLocals, changedGlobals, changedCells, newObjects, mutatedObjects, stdoutAdded, returnedFrame, pushedFrame, excInfo };
    }

    const markMut = (objId) => {
      let m = mutatedObjects.get(objId);
      if (!m) {
        m = { indices: new Set(), keys: new Set(), attrs: new Set(), touched: true };
        mutatedObjects.set(objId, m);
      }
      return m;
    };

    const a = this.opStarts[step];
    const b = this.opEnds[step];
    for (let i = a; i < b; i++) {
      const op = this.ops[i];
      switch (op[0]) {
        case T_FRAME_PUSH: pushedFrame = { id: op[1], name: op[2] }; break;
        case T_FRAME_POP: returnedFrame = { id: op[1], returnValue: op[2] }; break;
        case T_LOCAL_SET: {
          const key = `${op[1]}:${op[2]}`;
          const prev = changedLocals.get(key);
          changedLocals.set(key, {
            frameId: op[1],
            name: op[2],
            hadOld: prev ? prev.hadOld : op[3],
            oldRef: prev ? prev.oldRef : op[4],
            newRef: op[5],
          });
          break;
        }
        case T_GLOBAL_SET: {
          const prev = changedGlobals.get(op[1]);
          changedGlobals.set(op[1], {
            name: op[1],
            hadOld: prev ? prev.hadOld : op[2],
            oldRef: prev ? prev.oldRef : op[3],
            newRef: op[4],
          });
          break;
        }
        case T_CELL_SET: {
          const prev = changedCells.get(op[1]);
          changedCells.set(op[1], {
            cellId: op[1],
            name: op[2],
            hadOld: prev ? prev.hadOld : op[3],
            oldRef: prev ? prev.oldRef : op[4],
            newRef: op[5],
          });
          break;
        }
        case T_OBJ_NEW: newObjects.add(op[1]); break;
        case T_SEQ_SET: {
          const m = markMut(op[1]);
          m.indices.add(op[2]);
          m.lastSeq = { idx: op[2], oldRef: op[3], newRef: op[4] };
          break;
        }
        case T_SEQ_SPLICE: {
          const m = markMut(op[1]);
          for (let k = 0; k < Math.max(1, op[4].length); k++) m.indices.add(op[2] + k);
          break;
        }
        case T_DICT_SET: {
          const m = markMut(op[1]);
          m.keys.add(op[2]);
          break;
        }
        case T_DICT_DEL: {
          markMut(op[1]);
          break;
        }
        case T_SET_ADD:
        case T_SET_DEL: {
          const m = markMut(op[1]);
          m.keys.add(op[2]);
          break;
        }
        case T_ATTR_SET: {
          const m = markMut(op[1]);
          m.attrs.add(op[2]);
          break;
        }
        case T_ATTR_DEL:
        case T_OBJ_META:
          markMut(op[1]);
          break;
        case T_STDOUT:
          stdoutAdded.push(op[1]);
          break;
        case T_EXC:
          excInfo = { type: op[1], msg: op[2], line: op[3], hint: op[4] };
          break;
      }
    }

    return { changedLocals, changedGlobals, changedCells, newObjects, mutatedObjects, stdoutAdded, returnedFrame, pushedFrame, excInfo };
  }

  /**
   * Find every step where a given variable binding changed ("이 값이 언제부터 이랬지?").
   * scope: 'global' | 'local' | 'cell'
   */
  getVariableHistory({ scope, frameId, name, cellId, objId }, currentStep = this.currentStep) {
    const bindingChanges = [];
    const objChanges = [];
    const maxStep = this.stepCount;

    // Fast linear scan over ops (for 100k steps / ~200k ops, V8 scans in ~1-3ms)
    for (let s = 0; s < maxStep; s++) {
      const a = this.opStarts[s];
      const b = this.opEnds[s];
      let matchedBind = null;
      let matchedObj = false;
      for (let i = a; i < b; i++) {
        const op = this.ops[i];
        if (scope === 'global' && op[0] === T_GLOBAL_SET && op[1] === name) {
          matchedBind = { step: s, line: this.lines[s], hadOld: op[2], oldRef: op[3], newRef: op[4], kind: 'bind' };
        } else if (scope === 'local' && op[0] === T_LOCAL_SET && op[1] === frameId && op[2] === name) {
          matchedBind = { step: s, line: this.lines[s], hadOld: op[3], oldRef: op[4], newRef: op[5], kind: 'bind' };
        } else if (scope === 'cell' && op[0] === T_CELL_SET && op[1] === cellId) {
          matchedBind = { step: s, line: this.lines[s], hadOld: op[3], oldRef: op[4], newRef: op[5], kind: 'bind' };
        }
        if (objId !== undefined && objId !== null) {
          if (
            (op[0] === T_SEQ_SET || op[0] === T_SEQ_SPLICE || op[0] === T_DICT_SET ||
             op[0] === T_DICT_DEL || op[0] === T_SET_ADD || op[0] === T_SET_DEL ||
             op[0] === T_ATTR_SET || op[0] === T_ATTR_DEL) &&
            op[1] === objId
          ) {
            matchedObj = true;
          }
        }
      }
      if (matchedBind) bindingChanges.push(matchedBind);
      if (matchedObj) objChanges.push({ step: s, line: this.lines[s], kind: 'mutate' });
    }

    // Most recent binding change <= currentStep
    let lastBind = null;
    for (let i = bindingChanges.length - 1; i >= 0; i--) {
      if (bindingChanges[i].step <= currentStep) {
        lastBind = bindingChanges[i];
        break;
      }
    }
    let lastObj = null;
    for (let i = objChanges.length - 1; i >= 0; i--) {
      if (objChanges[i].step <= currentStep) {
        lastObj = objChanges[i];
        break;
      }
    }

    return { bindingChanges, objChanges, lastBind, lastObj };
  }

  getObjectHistory(objId, currentStep = this.currentStep) {
    const changes = [];
    for (let s = 0; s < this.stepCount; s++) {
      const a = this.opStarts[s];
      const b = this.opEnds[s];
      let hit = null;
      for (let i = a; i < b; i++) {
        const op = this.ops[i];
        if (op[1] === objId) {
          if (op[0] === T_OBJ_NEW) hit = { step: s, line: this.lines[s], desc: '객체가 만들어졌어요' };
          else if (op[0] === T_SEQ_SET) hit = { step: s, line: this.lines[s], desc: `[${op[2]}] 값이 바뀌었어요` };
          else if (op[0] === T_SEQ_SPLICE) hit = { step: s, line: this.lines[s], desc: '원소가 추가·삭제됐어요' };
          else if (op[0] === T_DICT_SET) hit = { step: s, line: this.lines[s], desc: `[${op[2]}] 키 값이 바뀌었어요` };
          else if (op[0] === T_DICT_DEL) hit = { step: s, line: this.lines[s], desc: `[${op[2]}] 키가 삭제됐어요` };
          else if (op[0] === T_SET_ADD) hit = { step: s, line: this.lines[s], desc: `${op[2]}이(가) 추가됐어요` };
          else if (op[0] === T_SET_DEL) hit = { step: s, line: this.lines[s], desc: `${op[2]}이(가) 삭제됐어요` };
          else if (op[0] === T_ATTR_SET) hit = { step: s, line: this.lines[s], desc: `.${op[2]} 속성이 바뀌었어요` };
          else if (op[0] === T_ATTR_DEL) hit = { step: s, line: this.lines[s], desc: `.${op[2]} 속성이 삭제됐어요` };
        }
      }
      if (hit) changes.push(hit);
    }
    let last = null;
    for (let i = changes.length - 1; i >= 0; i--) {
      if (changes[i].step <= currentStep) { last = changes[i]; break; }
    }
    return { changes, last };
  }

  getStdoutText(maxChars = 20000) {
    const chunks = this.state.stdoutChunks;
    if (chunks.length === 0) return '';
    if (this.state.stdoutLen <= maxChars) return chunks.join('');
    // Keep tail + head summary for massive outputs
    const full = chunks.join('');
    return full.slice(0, maxChars) + `\n... (출력 ${full.length - maxChars}자 생략)`;
  }

  getFullStdout() {
    return this.state.stdoutChunks.join('');
  }
}

function formatTraceRef(ref, state) {
  if (ref === null) return 'None';
  if (ref === true) return 'True';
  if (ref === false) return 'False';
  if (typeof ref === 'bigint') return ref.toString();
  if (typeof ref === 'number') {
    return pyFloatStr(ref);
  }
  if (typeof ref === 'string') {
    if (ref.length > 28) return `'${ref.slice(0, 25)}…'`;
    return JSON.stringify(ref).replace(/^"|"$/g, "'");
  }
  if (ref && ref.ell) return 'Ellipsis';
  if (ref && ref.cell !== undefined) {
    const c = state && state.cells.get(ref.cell);
    return c && c.hasVal ? formatTraceRef(c.value, state) : '<empty>';
  }
  if (ref && ref.ref !== undefined) {
    const o = state && state.objects.get(ref.ref);
    if (!o) return `#${ref.ref}`;
    if (o.kind === 'list') return `list(${o.items.length})`;
    if (o.kind === 'tuple') return `tuple(${o.items.length})`;
    if (o.kind === 'dict' || o.kind === 'defaultdict' || o.kind === 'Counter') return `${o.kind}(${o.entries.size})`;
    if (o.kind === 'set' || o.kind === 'frozenset') return `${o.kind}(${o.members.size})`;
    if (o.kind === 'deque') return `deque(${o.items.length})`;
    if (o.kind === 'function') return `fn ${o.extra?.name || ''}`;
    if (o.kind === 'class') return `class ${o.extra?.name || ''}`;
    if (o.kind === 'generator') return `gen ${o.meta?.name || ''}`;
    if (o.kind === 'instance') return `${o.extra?.className || 'obj'}`;
    if (o.kind === 'range') return o.extra?.repr || 'range';
    return `${o.kind}#${o.id}`;
  }
  return String(ref);
}

exports.formatTraceRef = formatTraceRef;
exports.TraceRecorder = TraceRecorder;
exports.TracePlayer = TracePlayer;
exports.T_FRAME_PUSH = T_FRAME_PUSH;
exports.T_FRAME_POP = T_FRAME_POP;
exports.T_FRAME_LINE = T_FRAME_LINE;
exports.T_LOCAL_SET = T_LOCAL_SET;
exports.T_LOCAL_DEL = T_LOCAL_DEL;
exports.T_GLOBAL_SET = T_GLOBAL_SET;
exports.T_GLOBAL_DEL = T_GLOBAL_DEL;
exports.T_CELL_SET = T_CELL_SET;
exports.T_OBJ_NEW = T_OBJ_NEW;
exports.T_SEQ_SPLICE = T_SEQ_SPLICE;
exports.T_SEQ_SET = T_SEQ_SET;
exports.T_DICT_SET = T_DICT_SET;
exports.T_DICT_DEL = T_DICT_DEL;
exports.T_SET_ADD = T_SET_ADD;
exports.T_SET_DEL = T_SET_DEL;
exports.T_ATTR_SET = T_ATTR_SET;
exports.T_ATTR_DEL = T_ATTR_DEL;
exports.T_OBJ_META = T_OBJ_META;
exports.T_STDOUT = T_STDOUT;
exports.T_EXC = T_EXC;
exports.T_EXC_CLEAR = T_EXC_CLEAR;
exports.T_CELL_BIND = T_CELL_BIND;
exports.EV_LINE = EV_LINE;
exports.EV_CALL = EV_CALL;
exports.EV_RETURN = EV_RETURN;
exports.EV_YIELD = EV_YIELD;
exports.EV_RESUME = EV_RESUME;
exports.EV_EXCEPTION = EV_EXCEPTION;
exports.EV_STDOUT = EV_STDOUT;
exports.EV_FINISH = EV_FINISH;

    },
    // [12] src/examples.js
    12: function (exports, __req) {
// 12 curated Korean classroom examples with misconception prediction quizzes.
// Every example hits an authentic "아, 컴퓨터가 이렇게 하고 있었구나!" moment.

const EXAMPLES = [
  {
    id: 'recursion',
    title: '재귀 함수 (팩토리얼)',
    category: '호출 스택',
    badge: '필수',
    desc: '함수가 자기 자신을 부를 때 호출 스택이 쌓였다가 거꾸로 풀리는 모습을 봐요.',
    code: `def fact(n):
    if n <= 1:
        return 1
    sub = fact(n - 1)
    return n * sub

answer = fact(4)
print(f"4! = {answer}")`,
    quiz: {
      matchLine: 3,
      occurrence: 1, // when n == 1 hits base case return 1 (deepest call stack!)
      prompt: '잠깐! 호출 스택이 가장 깊이 쌓인 지금, fact(4)부터 fact(1)까지 return 문은 어떤 순서로 실행될까요?',
      choices: [
        { label: 'fact(4) → fact(3) → fact(2) → fact(1)', correct: false },
        { label: 'fact(1) → fact(2) → fact(3) → fact(4)', correct: true },
        { label: '네 함수가 한꺼번에 동시에 끝난다', correct: false },
      ],
      explain: '호출 스택은 접시 쌓기와 같아서 가장 나중에 들어온 fact(1)이 먼저 1을 돌려줘야, 기다리던 fact(2), fact(3), fact(4)가 차례로 sub 값을 받아 곱셈을 마쳐요.',
    },
  },
  {
    id: 'shallow-copy',
    title: '얕은 복사 함정',
    category: '힙과 참조',
    badge: '필수',
    desc: 'copy()를 했는데도 원본 리스트가 같이 바뀌는 이유를 화살표로 확인해요.',
    code: `a = [[1, 2], [3, 4]]
b = a.copy()
b[0].append(99)
print("a:", a)
print("b:", b)
print("같은 바깥 리스트?", a is b)
print("같은 안쪽 리스트?", a[0] is b[0])`,
    quiz: {
      matchLine: 4,
      occurrence: 1,
      prompt: 'b[0].append(99)를 실행했어요. 이제 print("a:", a)는 뭐가 출력될까요?',
      choices: [
        { label: 'a: [[1, 2], [3, 4]] (원본은 그대로)', correct: false },
        { label: 'a: [[1, 2, 99], [3, 4]] (a도 바뀜!)', correct: true },
        { label: 'a: [[1, 2, 99], [3, 4, 99]]', correct: false },
      ],
      explain: 'a.copy()는 바깥 리스트만 새로 만들고, 안쪽 리스트 [1, 2]와 [3, 4]는 화살표만 복사해요! 오른쪽 힙에서 #1에 "공유 ×2" 배지가 붙은 걸 보세요.',
    },
  },
  {
    id: 'sorting',
    title: '버블 정렬',
    category: '막대 그래프',
    badge: '필수',
    desc: '숫자 리스트를 자동으로 막대 그래프로 알아보고, 옆 막대를 비교해 바꾸는 과정을 봐요.',
    code: `nums = [5, 2, 4, 1, 3]
n = len(nums)
for i in range(n - 1):
    for j in range(n - 1 - i):
        if nums[j] > nums[j + 1]:
            nums[j], nums[j + 1] = nums[j + 1], nums[j]
print("정렬 결과:", nums)`,
    quiz: {
      matchLine: 3,
      occurrence: 2, // right after first outer pass completes (i = 0 done)
      prompt: '바깥 반복문 첫 바퀴(i = 0)가 끝났어요. nums 리스트의 맨 끝 칸은 무엇이 되었을까요?',
      choices: [
        { label: '가장 작은 값 1', correct: false },
        { label: '가장 큰 값 5', correct: true },
        { label: '원래 자리의 값 3', correct: false },
      ],
      explain: '버블 정렬은 한 바퀴 돌 때마다 이웃한 두 값을 비교해 큰 값을 계속 오른쪽으로 밀어 보내요. 그래서 첫 바퀴가 끝나면 가장 큰 5가 맨 끝에 확정돼요!',
    },
  },
  {
    id: 'bfs',
    title: '너비 우선 탐색 (BFS)',
    category: '그래프·큐',
    badge: '필수',
    desc: '딕셔너리를 그래프로, deque를 큐로 그려서 가까운 노드부터 방문하는 순서를 따라가요.',
    code: `from collections import deque

graph = {
    "A": ["B", "C"],
    "B": ["D", "E"],
    "C": ["F"],
    "D": [],
    "E": ["F"],
    "F": [],
}
visited = {"A"}
q = deque(["A"])
order = []

while q:
    node = q.popleft()
    order.append(node)
    for nxt in graph[node]:
        if nxt not in visited:
            visited.add(nxt)
            q.append(nxt)

print("방문 순서:", order)`,
    quiz: {
      matchLine: 23,
      occurrence: 1,
      prompt: 'BFS가 끝나고 print("방문 순서:", order)가 실행되면 어떤 순서가 출력될까요?',
      choices: [
        { label: "['A', 'B', 'D', 'E', 'F', 'C']", correct: false },
        { label: "['A', 'B', 'C', 'D', 'E', 'F']", correct: true },
        { label: "['A', 'B', 'C', 'D', 'E', 'F', 'F']", correct: false },
      ],
      explain: '큐(앞에서 꺼내고 뒤에 넣기) 덕분에 A의 이웃 B, C를 먼저 다 본 뒤에 D, E, F로 넘어가요. 또 visited에 미리 넣어 F가 두 번 들어가는 걸 막아요.',
    },
  },
  {
    id: 'closure',
    title: '클로저의 늦은 바인딩',
    category: '클로저·셀',
    badge: '필수',
    desc: '반복문 안에서 만든 함수들이 모두 같은 i를 바라봐서 생기는 놀라운 결과를 봐요.',
    code: `def make_funcs():
    fs = []
    for i in range(3):
        fs.append(lambda: i)
    return fs

funcs = make_funcs()
results = [f() for f in funcs]
print("결과:", results)

# 해결: 기본 인자로 만들기 순간의 값을 고정!
fixed = [lambda i=i: i for i in range(3)]
print("해결:", [f() for f in fixed])`,
    quiz: {
      matchLine: 9,
      occurrence: 1,
      prompt: 'fs 안의 람다 3개를 차례로 호출한 print("결과:", results)는 뭐가 출력될까요?',
      choices: [
        { label: '결과: [0, 1, 2]', correct: false },
        { label: '결과: [2, 2, 2]', correct: true },
        { label: '결과: [3, 3, 3]', correct: false },
      ],
      explain: '힙의 closure cell(c1)을 보세요! 세 람다가 모두 같은 i 상자를 가리키고 있어요. 함수가 실제로 호출될 때 그 상자에는 반복이 끝난 값 2가 들어 있어서 [2, 2, 2]가 돼요.',
    },
  },
  {
    id: 'generator',
    title: '제너레이터 (yield)',
    category: '일시정지 함수',
    badge: '필수',
    desc: '값을 한꺼번에 만들지 않고, next()로 부를 때마다 멈춘 줄에서 이어서 실행돼요.',
    code: `def fib_gen(limit):
    a, b = 0, 1
    for _ in range(limit):
        yield a
        a, b = b, a + b

g = fib_gen(5)
print("생성 직후 타입:", type(g).__name__)
first = next(g)
second = next(g)
rest = list(g)
print("처음 두 개:", first, second)
print("나머지:", rest)`,
    quiz: {
      matchLine: 9,
      occurrence: 1,
      prompt: 'g = fib_gen(5)를 실행했어요. 지금까지 fib_gen 안의 for 문은 몇 번 돌았을까요?',
      choices: [
        { label: '5번 모두 돌아서 값을 다 만들어 뒀다', correct: false },
        { label: '1번 돌아서 0을 준비해 뒀다', correct: false },
        { label: '0번! 아직 한 줄도 실행되지 않았다', correct: true },
      ],
      explain: 'yield가 들어 있는 함수를 호출하면 본문을 실행하지 않고 제너레이터 객체만 돌려줘요. 첫 번째 next(g)를 부르는 순간에 비로소 첫 줄부터 시작해요.',
    },
  },
  {
    id: 'mutable-default',
    title: '기본 인자에 리스트 넣기',
    category: '함수의 함정',
    badge: '추천',
    desc: 'def add(x, bucket=[]): 처럼 쓰면 호출할 때마다 같은 리스트에 계속 쌓여요.',
    code: `def add_item(x, bucket=[]):
    bucket.append(x)
    return bucket

r1 = add_item("사과")
r2 = add_item("바나나")
r3 = add_item("포도", [])
print("r1:", r1)
print("r2:", r2)
print("r3:", r3)
print("r1 is r2?", r1 is r2)`,
    quiz: {
      matchLine: 8,
      occurrence: 1,
      prompt: 'add_item("사과") 다음에 add_item("바나나")를 불렀어요. r1과 r2는 각각 뭐가 될까요?',
      choices: [
        { label: "r1=['사과'], r2=['바나나']", correct: false },
        { label: "r1=['사과', '바나나'], r2=['사과', '바나나']", correct: true },
        { label: "r1=['사과'], r2=['사과', '바나나']", correct: false },
      ],
      explain: '기본값 리스트 []는 함수를 부를 때마다가 아니라 def를 실행할 때 단 한 번만 만들어져요! 함수 객체의 기본값 화살표를 따라가 보면 r1과 r2가 같은 #리스트를 가리켜요.',
    },
  },
  {
    id: 'negative-divmod',
    title: '음수의 // 와 %',
    category: '숫자와 연산',
    badge: '추천',
    desc: '파이썬의 //는 0쪽 버림이 아니라 "더 작은 정수 쪽 내림"이에요.',
    code: `q1, r1 = divmod(7, 2)
q2, r2 = divmod(-7, 2)
q3, r3 = divmod(7, -2)
q4, r4 = divmod(-7, -2)

print(f"7 // 2 = {q1}, 7 % 2 = {r1}")
print(f"-7 // 2 = {q2}, -7 % 2 = {r2}")
print(f"7 // -2 = {q3}, 7 % -2 = {r3}")
print(f"-7 // -2 = {q4}, -7 % -2 = {r4}")`,
    quiz: {
      matchLine: 7,
      occurrence: 1,
      prompt: '-7 // 2 와 -7 % 2 의 결과로 맞는 것은 무엇일까요?',
      choices: [
        { label: '-3 과 -1 (0쪽으로 버림)', correct: false },
        { label: '-4 와 1 (더 작은 정수 -4로 내림)', correct: true },
        { label: '-4 와 -1', correct: false },
      ],
      explain: '파이썬은 언제나 a == (a // b) * b + (a % b)를 지키면서 -3.5를 아래(-∞ 쪽)로 내려 -4로 만들어요. 그래서 나머지는 1이 되고, 나누는 수(2)와 부호가 같아요.',
    },
  },
  {
    id: 'float-precision',
    title: '부동소수점과 짝수 반올림',
    category: '숫자와 연산',
    badge: '추천',
    desc: '0.1 + 0.2가 왜 0.3이 아닌지, 그리고 round(2.5)가 왜 2인지 직접 확인해요.',
    code: `s = 0.1 + 0.2
print("0.1 + 0.2 =", s)
print("0.3과 같을까?", s == 0.3)

print("round(0.5) =", round(0.5))
print("round(1.5) =", round(1.5))
print("round(2.5) =", round(2.5))
print("round(3.5) =", round(3.5))`,
    quiz: {
      matchLine: 3,
      occurrence: 1,
      prompt: '0.1 + 0.2 == 0.3 과 round(2.5) 는 각각 어떻게 나올까요?',
      choices: [
        { label: 'True, 그리고 3', correct: false },
        { label: 'False, 그리고 2 (가장 가까운 짝수!)', correct: true },
        { label: 'False, 그리고 3', correct: false },
      ],
      explain: '컴퓨터는 0.1과 0.2를 2진수로 정확히 적지 못해 0.30000000000000004가 나와요. 또 파이썬의 round()는 딱 중간(.5)일 때 통계적 오차를 줄이려고 짝수 쪽으로 반올림해요.',
    },
  },
  {
    id: 'linked-list',
    title: '연결 리스트 뒤집기',
    category: '노드·화살표',
    badge: '추천',
    desc: '노드들이 서로를 가리키면 자동으로 연결 리스트로 그려지고, 화살표가 반대로 뒤집혀요.',
    code: `class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

head = Node(1, Node(2, Node(3)))
prev = None
curr = head

while curr is not None:
    nxt = curr.next
    curr.next = prev
    prev = curr
    curr = nxt

head = prev
vals = []
p = head
while p is not None:
    vals.append(p.val)
    p = p.next
print("뒤집은 결과:", vals)`,
    quiz: {
      matchLine: 16,
      occurrence: 1,
      prompt: 'while 루프가 끝난 직후, 변수 curr과 prev는 무엇을 가리키고 있을까요?',
      choices: [
        { label: 'curr는 마지막 노드(3), prev는 None', correct: false },
        { label: 'curr는 None, prev는 원래 끝이던 노드(3)', correct: true },
        { label: '둘 다 원래 첫 노드(1)', correct: false },
      ],
      explain: 'curr가 None이 될 때까지 한 칸씩 앞으로 이동했기 때문에 루프가 끝나면 curr는 None이고, 한 발 뒤에 따라오던 prev가 새로운 머리 노드(3)를 가리켜요.',
    },
  },
  {
    id: 'binary-tree',
    title: '이진 탐색 트리 (BST)',
    category: '트리 구조',
    badge: '추천',
    desc: 'left/right 속성을 가진 노드를 자동으로 트리로 그려 삽입과 중위 순회를 보여줘요.',
    code: `class TreeNode:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None

def insert(root, val):
    if root is None:
        return TreeNode(val)
    if val < root.val:
        root.left = insert(root.left, val)
    else:
        root.right = insert(root.right, val)
    return root

def inorder(node, out):
    if node is not None:
        inorder(node.left, out)
        out.append(node.val)
        inorder(node.right, out)

root = None
for v in [5, 3, 7, 2, 4, 6]:
    root = insert(root, v)

result = []
inorder(root, result)
print("중위 순회:", result)`,
    quiz: {
      matchLine: 28,
      occurrence: 1,
      prompt: '이진 탐색 트리를 왼쪽 → 자신 → 오른쪽 순서로 중위 순회하면 뭐가 출력될까요?',
      choices: [
        { label: '[5, 3, 7, 2, 4, 6] (넣은 순서)', correct: false },
        { label: '[2, 3, 4, 5, 6, 7] (오름차순 정렬!)', correct: true },
        { label: '[2, 4, 3, 6, 7, 5] (잎부터 순서대로)', correct: false },
      ],
      explain: '이진 탐색 트리는 왼쪽에 더 작은 값, 오른쪽에 더 큰 값을 두는 규칙이라, 왼쪽 → 자신 → 오른쪽으로 읽으면 항상 오름차순으로 정렬된 결과가 나와요.',
    },
  },
  {
    id: 'try-finally',
    title: '예외·finally 와 큰 정수',
    category: '예외·정수',
    badge: '추천',
    desc: 'try 안에서 return 해도 finally가 먼저 실행되고, 파이썬 정수는 넘치지 않아요.',
    code: `log = []

def check():
    try:
        log.append("try")
        return 2 ** 100
    finally:
        log.append("finally")

big = check()
print("log:", log)
print("2**100 =", big)
print("자릿수:", len(str(big)))`,
    quiz: {
      matchLine: 11,
      occurrence: 1,
      prompt: 'try 안에 return이 있었어요! log에는 어떤 순서로 들어 있을까요?',
      choices: [
        { label: "['try'] (return했으니 finally 생략)", correct: false },
        { label: "['try', 'finally'] (반환 전에 꼭 실행!)", correct: true },
        { label: "['finally', 'try']", correct: false },
      ],
      explain: 'finally는 파일 닫기 같은 뒷정리를 보장하기 위해 return, break, 예외가 발생해도 함수를 떠나기 직전에 반드시 실행돼요. 또 파이썬 정수는 크기 제한이 없어 2**100도 정확해요!',
    },
  },
];

function findQuizStep(trace, quiz) {
  if (!trace || !quiz) return -1;
  let hits = 0;
  for (let s = 0; s < trace.stepCount; s++) {
    if (trace.lines[s] === quiz.matchLine) {
      // Avoid counting duplicate consecutive frames on the same line unless call/return
      if (s === 0 || trace.lines[s - 1] !== quiz.matchLine) {
        hits++;
        if (hits === (quiz.occurrence || 1)) return s;
      }
    }
  }
  return -1;
}

exports.findQuizStep = findQuizStep;
exports.EXAMPLES = EXAMPLES;

    },
    // [13] src/demo.js
    13: function (exports, __req) {
// ?demo=1 sequential auto-player: 재귀 -> 얕은 복사 -> 정렬

const DEMO_SEQUENCE = ['recursion', 'shallow-copy', 'sorting'];

function createDemoController({ loadExample, getTrace, getStep, setStep, setPlaying, showBanner, hideBanner }) {
  let active = false;
  let seqIdx = 0;
  let timer = null;
  let paused = false;

  const stopTimer = () => {
    if (timer) { clearTimeout(timer); timer = null; }
  };

  const advanceDemo = () => {
    if (!active || paused) return;
    const trace = getTrace();
    if (!trace || trace.stepCount === 0) return;
    const cur = getStep();
    if (cur < trace.stepCount - 1) {
      setStep(cur + 1);
      // Calibrated pacing per example so viewers can clearly watch stack/arrows/bars!
      const id = DEMO_SEQUENCE[seqIdx];
      const delay = id === 'sorting' ? 210 : (id === 'shallow-copy' ? 880 : 480);
      timer = setTimeout(advanceDemo, delay);
    } else {
      // Brief pause on the finished state, then move to next example
      timer = setTimeout(() => {
        if (!active || paused) return;
        seqIdx = (seqIdx + 1) % DEMO_SEQUENCE.length;
        startCurrent();
      }, 1700);
    }
  };

  const startCurrent = () => {
    stopTimer();
    const id = DEMO_SEQUENCE[seqIdx];
    const titles = { recursion: '재귀 함수', 'shallow-copy': '얕은 복사', sorting: '버블 정렬' };
    loadExample(id, { autoPlay: false, suppressQuiz: true });
    showBanner(`자동 시연 · ${seqIdx + 1}/${DEMO_SEQUENCE.length} ${titles[id] || id}`, { paused });
    timer = setTimeout(advanceDemo, 650);
  };

  return {
    start() {
      active = true;
      paused = false;
      seqIdx = 0;
      setPlaying(false);
      startCurrent();
    },
    togglePause() {
      if (!active) return;
      paused = !paused;
      const id = DEMO_SEQUENCE[seqIdx];
      const titles = { recursion: '재귀 함수', 'shallow-copy': '얕은 복사', sorting: '버블 정렬' };
      showBanner(`자동 시연 · ${seqIdx + 1}/${DEMO_SEQUENCE.length} ${titles[id] || id}`, { paused });
      if (paused) stopTimer();
      else advanceDemo();
    },
    next() {
      if (!active) return;
      seqIdx = (seqIdx + 1) % DEMO_SEQUENCE.length;
      paused = false;
      startCurrent();
    },
    stop() {
      active = false;
      paused = false;
      stopTimer();
      hideBanner();
    },
    isActive() { return active; },
  };
}

exports.createDemoController = createDemoController;
exports.DEMO_SEQUENCE = DEMO_SEQUENCE;

    },
    // [14] src/verify.js
    14: function (exports, __req) {
// ?verify=1 automated verification runner & results view
// Compares all built-in Python test cases against real python3 outputs stored in verify_cases.js
// Sets window.__verify = { done: true, checks: [{ name, pass, measured, expected }] }

const { runAndTrace } = __req(2);
const { VERIFY_CASES, VERIFY_PYTHON_VERSION } = __req(15);

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function shorten(s, max = 140) {
  const flat = String(s).replace(/\n/g, '↵');
  return flat.length > max ? flat.slice(0, max - 1) + '…' : flat;
}

function runVerifyMode(container) {
  container.classList.add('is-verify-mode');
  const checks = [];
  const t0 = performance.now();

  for (const tc of VERIFY_CASES) {
    const res = runAndTrace(tc.code, { trace: true, maxSteps: 50000 });
    const measured = res.ok
      ? res.stdout
      : `${res.stdout}[ERROR ${res.error.type}: ${res.error.message} @ line ${res.error.line}]`;
    const pass = res.ok && measured === tc.expected;
    checks.push({
      name: tc.name,
      pass,
      measured,
      expected: tc.expected,
      steps: res.trace ? res.trace.stepCount : 0,
      ms: Number(res.elapsedMs.toFixed(2)),
    });
  }

  const totalMs = performance.now() - t0;
  const passed = checks.filter((c) => c.pass).length;
  const failed = checks.length - passed;

  // Expose exact required global contract
  window.__verify = {
    done: true,
    pythonVersion: VERIFY_PYTHON_VERSION,
    totalMs: Number(totalMs.toFixed(1)),
    checks: checks.map(({ name, pass, measured, expected }) => ({ name, pass, measured, expected })),
  };

  let showOnlyFailed = false;
  const renderTable = () => {
    const rows = (showOnlyFailed ? checks.filter((c) => !c.pass) : checks).map((c, idx) => `
      <tr class="${c.pass ? 'row-pass' : 'row-fail'}">
        <td class="num-col">${idx + 1}</td>
        <td class="name-col"><code>${esc(c.name)}</code></td>
        <td class="status-col"><span class="v-pill ${c.pass ? 'pill-pass' : 'pill-fail'}">${c.pass ? '통과' : '실패'}</span></td>
        <td class="num-col">${c.steps}</td>
        <td class="num-col">${c.ms.toFixed(1)}ms</td>
        <td class="out-col"><code>${esc(shorten(c.expected))}</code></td>
        <td class="out-col"><code>${esc(shorten(c.measured))}</code></td>
      </tr>
    `).join('');

    container.innerHTML = `
      <div class="verify-wrap">
        <header class="verify-head">
          <div>
            <h1>파이썬 실행기 검증 결과</h1>
            <p class="verify-sub">기준: 실제 <strong>${esc(VERIFY_PYTHON_VERSION)}</strong> 출력 (<code>tests/generate_expected.py</code>로 생성)</p>
          </div>
          <div class="verify-actions">
            <a class="btn btn-secondary" href="${esc(window.location.pathname)}">교실로 돌아가기</a>
          </div>
        </header>
        <section class="verify-stats">
          <div class="stat-card ${failed === 0 ? 'stat-ok' : 'stat-warn'}">
            <span class="stat-lbl">통과율</span>
            <strong class="stat-val">${passed} / ${checks.length} (${((passed / checks.length) * 100).toFixed(1)}%)</strong>
          </div>
          <div class="stat-card">
            <span class="stat-lbl">실패</span>
            <strong class="stat-val">${failed}건</strong>
          </div>
          <div class="stat-card">
            <span class="stat-lbl">전체 실행+추적 시간</span>
            <strong class="stat-val">${totalMs.toFixed(1)} ms</strong>
          </div>
          <div class="stat-card stat-filter">
            <button type="button" class="btn ${showOnlyFailed ? 'btn-primary' : 'btn-secondary'}" id="vf-toggle">
              ${showOnlyFailed ? '전체 보기' : `실패만 보기 (${failed})`}
            </button>
          </div>
        </section>
        <div class="verify-table-wrap">
          <table class="verify-table">
            <thead>
              <tr>
                <th>#</th>
                <th>테스트 이름</th>
                <th>결과</th>
                <th>스텝</th>
                <th>시간</th>
                <th>기대 출력 (python3)</th>
                <th>실측 출력</th>
              </tr>
            </thead>
            <tbody>${rows || '<tr><td colspan="7" class="empty-row">실패한 테스트가 없어요!</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;
    const btn = container.querySelector('#vf-toggle');
    if (btn) btn.addEventListener('click', () => { showOnlyFailed = !showOnlyFailed; renderTable(); });
  };

  renderTable();
}

exports.runVerifyMode = runVerifyMode;

    },
    // [15] src/verify_cases.js
    15: function (exports, __req) {
// AUTO-GENERATED by tests/generate_expected.py using Python 3.15.3
// Do NOT edit expected outputs by hand!

const VERIFY_PYTHON_VERSION = "Python 3.15.3";
const VERIFY_CASES = [
  {
    "name": "neg_floordiv_mod_basic",
    "code": "print(-7 // 2, -7 % 2)\nprint(7 // -2, 7 % -2)\nprint(-7 // -2, -7 % -2)\nprint(7 // 2, 7 % 2)\nprint(divmod(-7, 2))\nprint(divmod(7, -2))\nprint(divmod(-17, 5))\nprint(-6 // 3, -6 % 3)\n",
    "expected": "-4 1\n-4 -1\n3 -1\n3 1\n(-4, 1)\n(-4, -1)\n(-4, 3)\n-2 0\n"
  },
  {
    "name": "neg_floordiv_float",
    "code": "print(-7.0 // 2, -7.0 % 2)\nprint(7.0 // -2, 7.0 % -2)\nprint(-7.5 // 2.0, -7.5 % 2.0)\nprint(divmod(-7.5, 2.5))\n",
    "expected": "-4.0 1.0\n-4.0 -1.0\n-4.0 0.5\n(-3.0, 0.0)\n"
  },
  {
    "name": "pow_unary_precedence",
    "code": "print(-2 ** 2)\nprint((-2) ** 2)\nprint(2 ** 3 ** 2)\nprint(2 ** -3)\nprint(-3 ** 2 + 1)\n",
    "expected": "-4\n4\n512\n0.125\n-8\n"
  },
  {
    "name": "bigint_precision",
    "code": "print(2 ** 100)\nprint(10 ** 60 + 1 - 10 ** 60)\nprint(-(10 ** 40) // 3)\nprint(-(10 ** 40) % 3)\n",
    "expected": "1267650600228229401496703205376\n1\n-3333333333333333333333333333333333333334\n2\n"
  },
  {
    "name": "bigint_pow_mod",
    "code": "print(pow(2, 100, 1000000007))\nprint(pow(1234567890123456789, 123456789, 998244353))\nprint(pow(3, -1, 11))\n",
    "expected": "976371285\n392768016\n4\n"
  },
  {
    "name": "bigint_factorial",
    "code": "def fact(n):\n    res = 1\n    for i in range(2, n + 1):\n        res *= i\n    return res\nprint(fact(35))\nprint(len(str(fact(60))))\n",
    "expected": "10333147966386144929666651337523200000000\n82\n"
  },
  {
    "name": "bitwise_ops",
    "code": "print(5 & 3, 5 | 3, 5 ^ 3, ~5, ~-1)\nprint(1 << 40)\nprint((1 << 40) >> 35)\nprint(-1 >> 5)\n",
    "expected": "1 7 6 -6 0\n1099511627776\n32\n-1\n"
  },
  {
    "name": "num_literals_bases",
    "code": "print(0xff, 0o77, 0b10101, 1_000_000)\nprint(bin(42), oct(42), hex(255), bin(-5), hex(-16))\nprint(int(\"ff\", 16), int(\"1010\", 2), int(\"0o77\", 0), int(\"-42\"))\n",
    "expected": "255 63 21 1000000\n0b101010 0o52 0xff -0b101 -0x10\n255 10 63 -42\n"
  },
  {
    "name": "true_division_and_zero",
    "code": "print(4 / 2, 5 / 2, 1 / 4)\nprint(-0.0 == 0.0, str(-0.0))\ntry:\n    x = 1 / 0\nexcept ZeroDivisionError as e:\n    print(\"caught zero\")\n",
    "expected": "2.0 2.5 0.25\nTrue -0.0\ncaught zero\n"
  },
  {
    "name": "float_precision_repr",
    "code": "print(0.1 + 0.2)\nprint(0.1 + 0.2 == 0.3)\nprint(1.0, 2.0, float(5))\nprint(1e15)\nprint(1e16)\nprint(1e-4)\nprint(1e-5)\nprint(1.23e-5)\nprint(-1.5e20)\n",
    "expected": "0.30000000000000004\nFalse\n1.0 2.0 5.0\n1000000000000000.0\n1e+16\n0.0001\n1e-05\n1.23e-05\n-1.5e+20\n"
  },
  {
    "name": "float_special_values",
    "code": "inf = float(\"inf\")\nninf = float(\"-inf\")\nnan = float(\"nan\")\nprint(inf, ninf, nan)\nprint(inf > 1e308, ninf < -1e308)\nprint(nan == nan, nan != nan)\nprint(inf + inf, ninf < 0)\n",
    "expected": "inf -inf nan\nTrue True\nFalse True\ninf True\n"
  },
  {
    "name": "round_bankers_even",
    "code": "print(round(0.5), round(1.5), round(2.5), round(3.5), round(4.5))\nprint(round(-0.5), round(-1.5), round(-2.5), round(-3.5))\nprint(round(2.675, 2))\nprint(round(1.2345, 3))\nprint(round(1234, -2), round(1250, -2), round(1350, -2))\nprint(round(3.14159, 0))\n",
    "expected": "0 2 2 4 4\n0 -2 -2 -4\n2.67\n1.234\n1200 1200 1400\n3.0\n"
  },
  {
    "name": "bigint_float_compare",
    "code": "big = 10 ** 30\nprint(big == float(big))\nprint(10 ** 22 == 1e22)\nprint(10 ** 22 + 1 > 1e22)\nprint(True == 1 == 1.0, False == 0 == 0.0)\n",
    "expected": "False\nTrue\nTrue\nTrue True\n"
  },
  {
    "name": "bool_is_int",
    "code": "print(True + True, True * 5, False - 1)\nprint(isinstance(True, int), isinstance(True, bool), isinstance(1, bool))\nprint(type(True) is bool, type(1) is int)\nd = {1: \"int\", True: \"bool\", 1.0: \"float\"}\nprint(len(d), d[1], list(d.keys())[0], type(list(d.keys())[0]) is int)\n",
    "expected": "2 5 -1\nTrue True False\nTrue True\n1 float 1 True\n"
  },
  {
    "name": "str_slicing_negative",
    "code": "s = \"abcdefg\"\nprint(s[0], s[-1], s[1:4], s[:3], s[4:])\nprint(s[::2], s[::-1], s[5:1:-1], s[100:200], s[-100:3])\n",
    "expected": "a g bcd abc efg\naceg gfedcba fedc  abc\n"
  },
  {
    "name": "str_unicode_hangul",
    "code": "s = \"파이썬 교실\"\nprint(len(s), s[0], s[-1], s[::-1])\nprint(ord(\"가\"), chr(ord(\"가\") + 1))\nprint(\"안녕\" * 3, \"a\" * -2, \"a\" * 0)\n",
    "expected": "6 파 실 실교 썬이파\n44032 각\n안녕안녕안녕  \n"
  },
  {
    "name": "str_escapes_and_raw",
    "code": "s1 = \"a\\nb\\tc\"\nprint(len(s1), repr(s1))\nr1 = r\"a\\nb\\tc\"\nprint(len(r1), repr(r1))\nt = '''line1\nline2'''\nprint(t.splitlines())\n",
    "expected": "5 'a\\nb\\tc'\n7 'a\\\\nb\\\\tc'\n['line1', 'line2']\n"
  },
  {
    "name": "str_methods_split_join",
    "code": "print(\"  a   b\\tc\\n\".split())\nprint(\"a,b,c,d\".split(\",\", 2))\nprint(\"a,b,c,d\".rsplit(\",\", 2))\nprint(\"-\".join([\"x\", \"y\", \"z\"]))\nprint(\"  hello  \".strip(), \"xxabxx\".strip(\"x\"), \"xxabxx\".lstrip(\"x\"), \"xxabxx\".rstrip(\"x\"))\n",
    "expected": "['a', 'b', 'c']\n['a', 'b', 'c,d']\n['a,b', 'c', 'd']\nx-y-z\nhello ab abxx xxab\n"
  },
  {
    "name": "str_methods_search_case",
    "code": "s = \"Hello Python World\"\nprint(s.lower(), s.upper(), s.title(), s.swapcase())\nprint(s.find(\"Python\"), s.find(\"Java\"), s.rfind(\"o\"), s.count(\"l\"))\nprint(s.startswith(\"Hello\"), s.startswith((\"Hi\", \"He\")), s.endswith(\"World\"))\nprint(s.replace(\"o\", \"0\"), s.replace(\"o\", \"0\", 1))\nprint(\"abc\".removeprefix(\"a\"), \"test.py\".removesuffix(\".py\"))\nprint(\"a:b:c\".partition(\":\"), \"a:b:c\".rpartition(\":\"))\n",
    "expected": "hello python world HELLO PYTHON WORLD Hello Python World hELLO pYTHON wORLD\n6 -1 14 3\nTrue True True\nHell0 Pyth0n W0rld Hell0 Python World\nbc test\n('a', ':', 'b:c') ('a:b', ':', 'c')\n"
  },
  {
    "name": "str_methods_pad_check",
    "code": "print(\"42\".zfill(5), \"-42\".zfill(5))\nprint(\"hi\".ljust(6, \".\"), \"hi\".rjust(6, \".\"), \"hi\".center(6, \"-\"))\nprint(\"123\".isdigit(), \"abc\".isalpha(), \"a1\".isalnum(), \"  \".isspace())\nprint(\"ABC\".isupper(), \"abc\".islower(), \"AbC\".isupper())\n",
    "expected": "00042 -0042\nhi.... ....hi --hi--\nTrue True True True\nTrue True False\n"
  },
  {
    "name": "str_format_method",
    "code": "print(\"{} + {} = {}\".format(1, 2, 3))\nprint(\"{1} before {0}\".format(\"B\", \"A\"))\nprint(\"{name}: {score:.2f}\".format(name=\"Kim\", score=95.5))\nprint(\"{0:>6}|{0:<6}|{0:^6}\".format(\"py\"))\nprint(\"num=%05d pct=%.1f%% s=%s\" % (7, 12.34, \"ok\"))\n",
    "expected": "1 + 2 = 3\nA before B\nKim: 95.50\n    py|py    |  py  \nnum=00007 pct=12.3% s=ok\n"
  },
  {
    "name": "fstring_basic_and_expr",
    "code": "name = \"초보자\"\na, b = 3, 7\nprint(f\"안녕, {name}!\")\nprint(f\"{a} + {b} = {a + b}\")\nprint(f\"중괄호 {{escaped}} {a * b}\")\nprint(f\"{[i*i for i in range(4)]}\")\n",
    "expected": "안녕, 초보자!\n3 + 7 = 10\n중괄호 {escaped} 21\n[0, 1, 4, 9]\n"
  },
  {
    "name": "fstring_formats",
    "code": "x = 1234567.89123\nprint(f\"{x:,.2f}\")\nprint(f\"{3.14159:.3f}\")\nprint(f\"{42:05d}\")\nprint(f\"{42:b} {42:o} {42:x} {42:X}\")\nprint(f\"{0.256:.1%}\")\nprint(f\"{12345.0:.2e}\")\nprint(f\"{'hi':<6}|{'hi':>6}|{'hi':^6}\")\nprint(f\"{'py':*^8}\")\n",
    "expected": "1,234,567.89\n3.142\n00042\n101010 52 2a 2A\n25.6%\n1.23e+04\nhi    |    hi|  hi  \n***py***\n"
  },
  {
    "name": "fstring_debug_and_conv",
    "code": "s = \"hello\"\nn = 10\nprint(f\"{s!r}\")\nprint(f\"{s=}\")\nprint(f\"{n + 5=}\")\nprint(f\"{s=!s}\")\n",
    "expected": "'hello'\ns='hello'\nn + 5=15\ns=hello\n"
  },
  {
    "name": "fstring_nested_spec",
    "code": "w = 8\np = 2\nv = 3.14159\nprint(f\"{v:{w}.{p}f}\")\nprint(f\"{'ok' if True else 'no'}\")\n",
    "expected": "    3.14\nok\n"
  },
  {
    "name": "implicit_str_concat",
    "code": "x = 5\ns = (\"hello \" \"world \" f\"{x}\")\nprint(s)\n",
    "expected": "hello world 5\n"
  },
  {
    "name": "shallow_copy_nested_list",
    "code": "a = [[1, 2], [3, 4]]\nb = a.copy()\nc = a[:]\nb[0].append(99)\nc.append([5, 6])\nprint(a)\nprint(b)\nprint(c)\nprint(a is b, a[0] is b[0])\n",
    "expected": "[[1, 2, 99], [3, 4]]\n[[1, 2, 99], [3, 4]]\n[[1, 2, 99], [3, 4], [5, 6]]\nFalse True\n"
  },
  {
    "name": "grid_multiply_trap",
    "code": "grid = [[0] * 3] * 3\ngrid[0][1] = 7\nprint(grid)\nprint(grid[0] is grid[1])\ngood = [[0] * 3 for _ in range(3)]\ngood[0][1] = 7\nprint(good)\nprint(good[0] is good[1])\n",
    "expected": "[[0, 7, 0], [0, 7, 0], [0, 7, 0]]\nTrue\n[[0, 7, 0], [0, 0, 0], [0, 0, 0]]\nFalse\n"
  },
  {
    "name": "deepcopy_vs_copy",
    "code": "import copy\na = [[1, 2], [3, 4]]\ns = copy.copy(a)\nd = copy.deepcopy(a)\ns[0][0] = 99\nd[1][0] = 88\nprint(a)\nprint(s)\nprint(d)\n",
    "expected": "[[99, 2], [3, 4]]\n[[99, 2], [3, 4]]\n[[1, 2], [88, 4]]\n"
  },
  {
    "name": "iadd_vs_add_list",
    "code": "a = [1, 2]\nb = a\na += [3]\nprint(a, b, a is b)\na = a + [4]\nprint(a, b, a is b)\n",
    "expected": "[1, 2, 3] [1, 2, 3] True\n[1, 2, 3, 4] [1, 2, 3] False\n"
  },
  {
    "name": "chained_assign_same_obj",
    "code": "a = b = []\na.append(1)\nb.append(2)\nprint(a, b, a is b)\n",
    "expected": "[1, 2] [1, 2] True\n"
  },
  {
    "name": "list_methods_full",
    "code": "xs = [3, 1, 4]\nxs.append(1)\nxs.extend([5, 9])\nxs.insert(0, 2)\nprint(xs)\nprint(xs.pop(), xs.pop(1))\nxs.remove(1)\nprint(xs, xs.count(1), xs.index(4))\nxs.reverse()\nprint(xs)\nxs.sort()\nprint(xs)\nxs.sort(reverse=True)\nprint(xs)\nxs.clear()\nprint(xs)\n",
    "expected": "[2, 3, 1, 4, 1, 5, 9]\n9 3\n[2, 4, 1, 5] 1 1\n[5, 1, 4, 2]\n[1, 2, 4, 5]\n[5, 4, 2, 1]\n[]\n"
  },
  {
    "name": "list_sort_stability",
    "code": "items = [(\"a\", 2), (\"b\", 1), (\"c\", 2), (\"d\", 1), (\"e\", 2)]\nitems.sort(key=lambda x: x[1])\nprint(items)\nres = sorted([\"banana\", \"pie\", \"Washington\", \"book\"], key=len)\nprint(res)\n",
    "expected": "[('b', 1), ('d', 1), ('a', 2), ('c', 2), ('e', 2)]\n['pie', 'book', 'banana', 'Washington']\n"
  },
  {
    "name": "list_slice_assign_del",
    "code": "xs = [0, 1, 2, 3, 4, 5]\nxs[1:3] = [10, 20, 30]\nprint(xs)\nxs[::2] = [9, 9, 9, 9]\nprint(xs)\ndel xs[1:3]\nprint(xs)\n",
    "expected": "[0, 10, 20, 30, 3, 4, 5]\n[9, 10, 9, 30, 9, 4, 9]\n[9, 30, 9, 4, 9]\n"
  },
  {
    "name": "tuple_basics_and_swap",
    "code": "t0 = ()\nt1 = (42,)\nt2 = 1, 2, 3\nprint(t0, t1, t2, len(t1), type(t1) is tuple)\na, b = 10, 20\na, b = b, a\nprint(a, b)\n",
    "expected": "() (42,) (1, 2, 3) 1 True\n20 10\n"
  },
  {
    "name": "starred_unpacking",
    "code": "a, *mid, z = [1, 2, 3, 4, 5]\nprint(a, mid, z)\nfirst, *rest = [10]\nprint(first, rest)\n(p, (q, r)) = (1, (2, 3))\nprint(p, q, r)\nprint([0, *mid, 9])\nprint((1, *mid, 5))\n",
    "expected": "1 [2, 3, 4] 5\n10 []\n1 2 3\n[0, 2, 3, 4, 9]\n(1, 2, 3, 4, 5)\n"
  },
  {
    "name": "tuple_mutable_elem",
    "code": "t = ([1, 2], \"hi\")\nt[0].append(3)\nprint(t)\ntry:\n    t[0] = [9]\nexcept TypeError:\n    print(\"immutable tuple slot\")\n",
    "expected": "([1, 2, 3], 'hi')\nimmutable tuple slot\n"
  },
  {
    "name": "tuple_methods",
    "code": "t = (1, 2, 3, 2, 2, 4)\nprint(t.count(2), t.index(2), t.index(2, 2))\n",
    "expected": "3 1 3\n"
  },
  {
    "name": "dict_order_and_methods",
    "code": "d = {\"c\": 3, \"a\": 1, \"b\": 2}\nprint(list(d.keys()), list(d.values()), list(d.items()))\nprint(d.get(\"x\", 99), d.setdefault(\"d\", 4), d.setdefault(\"a\", 99))\nprint(d.pop(\"c\"), d.pop(\"missing\", -1))\nd.update({\"e\": 5}, f=6)\nprint(d)\nprint(d.popitem())\nprint(len(d))\n",
    "expected": "['c', 'a', 'b'] [3, 1, 2] [('c', 3), ('a', 1), ('b', 2)]\n99 4 1\n3 -1\n{'a': 1, 'b': 2, 'd': 4, 'e': 5, 'f': 6}\n('f', 6)\n4\n"
  },
  {
    "name": "dict_merge_and_unpack",
    "code": "a = {\"x\": 1, \"y\": 2}\nb = {\"y\": 20, \"z\": 30}\nc = a | b\nd = {**a, **b, \"w\": 40}\nprint(c)\nprint(d)\na |= b\nprint(a)\nprint(dict.fromkeys([\"k1\", \"k2\"], 0))\n",
    "expected": "{'x': 1, 'y': 20, 'z': 30}\n{'x': 1, 'y': 20, 'z': 30, 'w': 40}\n{'x': 1, 'y': 20, 'z': 30}\n{'k1': 0, 'k2': 0}\n"
  },
  {
    "name": "dict_tuple_keys_and_hash",
    "code": "d = {(0, 1): \"right\", (1, 0): \"down\"}\nprint(d[(0, 1)], (1, 0) in d)\ntry:\n    d[[1, 2]] = \"bad\"\nexcept TypeError:\n    print(\"list unhashable\")\n",
    "expected": "right True\nlist unhashable\n"
  },
  {
    "name": "set_ops_and_methods",
    "code": "a = {1, 2, 3, 3}\nb = {3, 4, 5}\nprint(sorted(a | b))\nprint(sorted(a & b))\nprint(sorted(a - b))\nprint(sorted(a ^ b))\nprint({1, 2} < {1, 2, 3}, {1, 2} <= {1, 2}, {1, 2, 3} >= {2}, {1, 2} > {1, 2})\ns = set()\ns.add(10); s.add(20); s.discard(99); s.remove(10)\nprint(sorted(s), 20 in s, 10 in s)\nprint(frozenset([1, 2, 2]) == {1, 2})\n",
    "expected": "[1, 2, 3, 4, 5]\n[3]\n[1, 2]\n[1, 2, 4, 5]\nTrue True True False\n[20] True False\nTrue\n"
  },
  {
    "name": "set_isdisjoint_subset",
    "code": "print({1, 2}.isdisjoint({3, 4}), {1, 2}.isdisjoint({2, 3}))\nprint({1, 2}.issubset([1, 2, 3]), {1, 2, 3}.issuperset([2, 3]))\nprint(sorted({1, 2, 3}.symmetric_difference([2, 3, 4])))\n",
    "expected": "True False\nTrue True\n[1, 4]\n"
  },
  {
    "name": "short_circuit_and_or",
    "code": "log = []\ndef check(name, val):\n    log.append(name)\n    return val\nprint(0 or \"fallback\")\nprint(\"first\" or check(\"skip1\", \"second\"))\nprint(\"\" and check(\"skip2\", \"second\"))\nprint(check(\"a\", 1) and check(\"b\", 2))\nprint(log)\n",
    "expected": "fallback\nfirst\n\n2\n['a', 'b']\n"
  },
  {
    "name": "chained_compare_eval_once",
    "code": "calls = 0\ndef mid():\n    global calls\n    calls += 1\n    return 5\nprint(1 < mid() <= 5 < 10)\nprint(calls)\nprint(1 < mid() < 4)\nprint(calls)\n",
    "expected": "True\n1\nFalse\n2\n"
  },
  {
    "name": "ternary_ifexp",
    "code": "for x in [-3, 0, 7]:\n    label = \"neg\" if x < 0 else (\"zero\" if x == 0 else \"pos\")\n    print(x, label)\n",
    "expected": "-3 neg\n0 zero\n7 pos\n"
  },
  {
    "name": "for_while_else",
    "code": "for i in range(5):\n    if i == 3:\n        break\nelse:\n    print(\"bad1\")\nprint(\"after break\", i)\nfor i in range(3):\n    if i == 9:\n        break\nelse:\n    print(\"completed for\")\nn = 0\nwhile n < 3:\n    n += 1\nelse:\n    print(\"completed while\", n)\n",
    "expected": "after break 3\ncompleted for\ncompleted while 3\n"
  },
  {
    "name": "continue_and_nested_break",
    "code": "out = []\nfor i in range(5):\n    if i % 2 == 0:\n        continue\n    for j in range(3):\n        if j == 2:\n            break\n        out.append((i, j))\nprint(out)\n",
    "expected": "[(1, 0), (1, 1), (3, 0), (3, 1)]\n"
  },
  {
    "name": "walrus_operator",
    "code": "nums = [1, 4, 2, 8, 5]\nbig = [y for x in nums if (y := x * 2) > 5]\nprint(big)\ni = 0\nacc = []\nwhile (i := i + 1) <= 4:\n    acc.append(i)\nprint(acc)\n",
    "expected": "[8, 16, 10]\n[1, 2, 3, 4]\n"
  },
  {
    "name": "truthiness_values",
    "code": "vals = [0, 1, 0.0, 0.1, \"\", \"0\", [], [0], {}, {\"a\": 1}, set(), {1}, (), (0,), None, False, True, range(0), range(1)]\nprint([bool(v) for v in vals])\n",
    "expected": "[False, True, False, True, False, True, False, True, False, True, False, True, False, True, False, False, True, False, True]\n"
  },
  {
    "name": "mutable_default_arg",
    "code": "def add_item(x, bucket=[]):\n    bucket.append(x)\n    return bucket\nprint(add_item(\"a\"))\nprint(add_item(\"b\"))\nprint(add_item(\"c\", []))\nprint(add_item(\"d\"))\n",
    "expected": "['a']\n['a', 'b']\n['c']\n['a', 'b', 'd']\n"
  },
  {
    "name": "default_eval_time",
    "code": "val = 10\ndef f(x=val):\n    return x\nval = 99\nprint(f(), f(5))\n",
    "expected": "10 5\n"
  },
  {
    "name": "args_kwargs_kwonly",
    "code": "def fn(a, b=2, *args, c=3, **kwargs):\n    return (a, b, args, c, sorted(kwargs.items()))\nprint(fn(1))\nprint(fn(1, 20, 30, 40, c=50, x=6, y=7))\nprint(fn(*[1, 2, 3], **{\"x\": 9}))\n",
    "expected": "(1, 2, (), 3, [])\n(1, 20, (30, 40), 50, [('x', 6), ('y', 7)])\n(1, 2, (3,), 3, [('x', 9)])\n"
  },
  {
    "name": "decorator_order",
    "code": "def wrap(tag):\n    def dec(fn):\n        def inner(x):\n            return f\"<{tag}>{fn(x)}</{tag}>\"\n        return inner\n    return dec\n\n@wrap(\"b\")\n@wrap(\"i\")\ndef greet(name):\n    return f\"hi {name}\"\n\nprint(greet(\"py\"))\n",
    "expected": "<b><i>hi py</i></b>\n"
  },
  {
    "name": "recursion_factorial_fib",
    "code": "def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\ndef fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\nprint(fact(6), [fib(i) for i in range(9)])\n",
    "expected": "720 [0, 1, 1, 2, 3, 5, 8, 13, 21]\n"
  },
  {
    "name": "lambda_higher_order",
    "code": "pairs = [(1, \"c\"), (3, \"a\"), (2, \"b\")]\nprint(sorted(pairs, key=lambda p: p[1]))\nprint(list(map(lambda x: x * x, filter(lambda x: x % 2 == 1, range(8)))))\n",
    "expected": "[(3, 'a'), (2, 'b'), (1, 'c')]\n[1, 9, 25, 49]\n"
  },
  {
    "name": "closure_late_binding_loop",
    "code": "fs = []\nfor i in range(3):\n    fs.append(lambda: i)\nprint([f() for f in fs])\n",
    "expected": "[2, 2, 2]\n"
  },
  {
    "name": "closure_late_binding_listcomp",
    "code": "fs = [lambda: i for i in range(4)]\nprint([f() for f in fs])\nfixed = [lambda i=i: i for i in range(4)]\nprint([f() for f in fixed])\n",
    "expected": "[3, 3, 3, 3]\n[0, 1, 2, 3]\n"
  },
  {
    "name": "closure_nonlocal_counter",
    "code": "def make_counter(start=0):\n    count = start\n    def inc(step=1):\n        nonlocal count\n        count += step\n        return count\n    return inc\nc1 = make_counter(10)\nc2 = make_counter()\nprint(c1(), c1(5), c2(), c1(), c2(3))\n",
    "expected": "11 16 1 17 4\n"
  },
  {
    "name": "closure_multilevel",
    "code": "def outer(a):\n    def middle(b):\n        def inner(c):\n            return a + b + c\n        return inner\n    return middle\nprint(outer(1)(20)(300))\n",
    "expected": "321\n"
  },
  {
    "name": "global_keyword",
    "code": "total = 0\ndef add(n):\n    global total\n    total += n\nadd(5)\nadd(7)\nprint(total)\n",
    "expected": "12\n"
  },
  {
    "name": "unbound_local_error",
    "code": "x = 10\ndef f():\n    print(x)\n    x = 20\ntry:\n    f()\nexcept UnboundLocalError:\n    print(\"caught unbound local\")\nprint(x)\n",
    "expected": "caught unbound local\n10\n"
  },
  {
    "name": "closure_mutating_shared_cell",
    "code": "def make_pair():\n    v = 1\n    def get():\n        return v\n    def set_v(n):\n        nonlocal v\n        v = n\n    return get, set_v\ng, s = make_pair()\nprint(g())\ns(42)\nprint(g())\n",
    "expected": "1\n42\n"
  },
  {
    "name": "listcomp_scope_isolation",
    "code": "x = \"outer\"\nsq = [x * x for x in range(5) if x % 2 == 0]\nprint(sq, x)\n",
    "expected": "[0, 4, 16] outer\n"
  },
  {
    "name": "nested_comprehensions",
    "code": "mat = [[r * 3 + c for c in range(3)] for r in range(3)]\nflat = [v for row in mat for v in row if v % 2 == 1]\nprint(mat)\nprint(flat)\n",
    "expected": "[[0, 1, 2], [3, 4, 5], [6, 7, 8]]\n[1, 3, 5, 7]\n"
  },
  {
    "name": "dict_and_set_comp",
    "code": "d = {c: i for i, c in enumerate(\"abcd\")}\nprint(d)\ns = {x % 3 for x in range(10)}\nprint(sorted(s))\nrev = {v: k for k, v in d.items() if v >= 2}\nprint(rev)\n",
    "expected": "{'a': 0, 'b': 1, 'c': 2, 'd': 3}\n[0, 1, 2]\n{2: 'c', 3: 'd'}\n"
  },
  {
    "name": "genexp_lazy",
    "code": "seen = []\ndef track(x):\n    seen.append(x)\n    return x * 10\ng = (track(i) for i in range(4))\nprint(\"before\", seen)\nprint(\"first\", next(g))\nprint(\"after1\", seen)\nprint(\"rest\", list(g))\nprint(\"after2\", seen)\n",
    "expected": "before []\nfirst 0\nafter1 [0]\nrest [10, 20, 30]\nafter2 [0, 1, 2, 3]\n"
  },
  {
    "name": "genexp_in_sum_any_all",
    "code": "print(sum(i * i for i in range(1, 6)))\nprint(any(x > 5 for x in [1, 3, 6, 2]))\nprint(all(x > 0 for x in [1, 3, 6, 2]))\nprint(all(x > 2 for x in [1, 3, 6, 2]))\n",
    "expected": "55\nTrue\nTrue\nFalse\n"
  },
  {
    "name": "generator_basic_yield",
    "code": "def count_up(n):\n    i = 0\n    while i < n:\n        yield i\n        i += 1\ng = count_up(4)\nprint(next(g), next(g))\nprint(list(g))\nprint(next(g, \"done\"))\n",
    "expected": "0 1\n[2, 3]\ndone\n"
  },
  {
    "name": "generator_fibonacci",
    "code": "def fib_gen():\n    a, b = 0, 1\n    while True:\n        yield a\n        a, b = b, a + b\ng = fib_gen()\nprint([next(g) for _ in range(10)])\n",
    "expected": "[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]\n"
  },
  {
    "name": "generator_yield_from",
    "code": "def sub(n):\n    for i in range(n):\n        yield i\ndef main():\n    yield \"start\"\n    yield from sub(3)\n    yield from [10, 20]\n    yield \"end\"\nprint(list(main()))\n",
    "expected": "['start', 0, 1, 2, 10, 20, 'end']\n"
  },
  {
    "name": "generator_send",
    "code": "def accumulator():\n    total = 0\n    while True:\n        x = yield total\n        if x is None:\n            break\n        total += x\ng = accumulator()\nprint(next(g))\nprint(g.send(5))\nprint(g.send(10))\nprint(g.send(3))\n",
    "expected": "0\n5\n15\n18\n"
  },
  {
    "name": "generator_nested_yield_from",
    "code": "def flatten(tree):\n    for item in tree:\n        if isinstance(item, list):\n            yield from flatten(item)\n        else:\n            yield item\nprint(list(flatten([1, [2, [3, 4], 5], 6, []])))\n",
    "expected": "[1, 2, 3, 4, 5, 6]\n"
  },
  {
    "name": "generator_stop_iteration",
    "code": "def one():\n    yield 7\ng = one()\nprint(next(g))\ntry:\n    next(g)\nexcept StopIteration:\n    print(\"stopped\")\n",
    "expected": "7\nstopped\n"
  },
  {
    "name": "class_init_and_methods",
    "code": "class Counter:\n    total_created = 0\n    def __init__(self, start=0):\n        self.val = start\n        Counter.total_created += 1\n    def inc(self, n=1):\n        self.val += n\n        return self.val\n    def __repr__(self):\n        return f\"Counter({self.val})\"\na = Counter(5)\nb = Counter()\na.inc(3)\nprint(a, b, Counter.total_created)\n",
    "expected": "Counter(8) Counter(0) 2\n"
  },
  {
    "name": "class_inheritance_super",
    "code": "class Animal:\n    def __init__(self, name):\n        self.name = name\n    def speak(self):\n        return f\"{self.name}: ...\"\nclass Dog(Animal):\n    def __init__(self, name, breed):\n        super().__init__(name)\n        self.breed = breed\n    def speak(self):\n        return f\"{super().speak()} -> woof\"\nd = Dog(\"바둑이\", \"진돗개\")\nprint(d.name, d.breed, d.speak())\nprint(isinstance(d, Dog), isinstance(d, Animal), issubclass(Dog, Animal))\n",
    "expected": "바둑이 진돗개 바둑이: ... -> woof\nTrue True True\n"
  },
  {
    "name": "multiple_inheritance_mro",
    "code": "class A:\n    def who(self):\n        return \"A\"\nclass B(A):\n    def who(self):\n        return \"B>\" + super().who()\nclass C(A):\n    def who(self):\n        return \"C>\" + super().who()\nclass D(B, C):\n    def who(self):\n        return \"D>\" + super().who()\nprint(D().who())\n",
    "expected": "D>B>C>A\n"
  },
  {
    "name": "staticmethod_classmethod",
    "code": "class MathBox:\n    factor = 10\n    @staticmethod\n    def add(a, b):\n        return a + b\n    @classmethod\n    def scale(cls, x):\n        return x * cls.factor\nclass SubBox(MathBox):\n    factor = 100\nprint(MathBox.add(2, 3), MathBox.scale(4), SubBox.scale(4))\n",
    "expected": "5 40 400\n"
  },
  {
    "name": "property_getter_setter",
    "code": "class Temp:\n    def __init__(self, c):\n        self._c = c\n    @property\n    def f(self):\n        return self._c * 9 / 5 + 32\n    @f.setter\n    def f(self, val):\n        self._c = (val - 32) * 5 / 9\nt = Temp(0)\nprint(t.f)\nt.f = 212\nprint(t._c, t.f)\n",
    "expected": "32.0\n100.0 212.0\n"
  },
  {
    "name": "dunder_arithmetic_and_cmp",
    "code": "class Vec:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n    def __add__(self, other):\n        return Vec(self.x + other.x, self.y + other.y)\n    def __eq__(self, other):\n        return self.x == other.x and self.y == other.y\n    def __repr__(self):\n        return f\"Vec({self.x}, {self.y})\"\n    def __abs__(self):\n        return (self.x ** 2 + self.y ** 2) ** 0.5\nv = Vec(3, 4) + Vec(1, -1)\nprint(v, v == Vec(4, 3), abs(Vec(3, 4)))\n",
    "expected": "Vec(4, 3) True 5.0\n"
  },
  {
    "name": "dunder_container_len_bool",
    "code": "class Bag:\n    def __init__(self, items):\n        self.items = list(items)\n    def __len__(self):\n        return len(self.items)\n    def __getitem__(self, i):\n        return self.items[i]\n    def __contains__(self, x):\n        return x in self.items\n    def __iter__(self):\n        return iter(self.items)\nb = Bag([10, 20, 30])\nprint(len(b), bool(b), bool(Bag([])), b[1], 20 in b, 99 in b, list(b))\n",
    "expected": "3 True False 20 True False [10, 20, 30]\n"
  },
  {
    "name": "dunder_callable",
    "code": "class Adder:\n    def __init__(self, n):\n        self.n = n\n    def __call__(self, x):\n        return x + self.n\nadd5 = Adder(5)\nprint(callable(add5), callable(42), add5(10))\n",
    "expected": "True False 15\n"
  },
  {
    "name": "class_getattr_hasattr_setattr",
    "code": "class Obj:\n    pass\no = Obj()\nsetattr(o, \"k\", 77)\nprint(hasattr(o, \"k\"), getattr(o, \"k\"), getattr(o, \"missing\", \"none\"))\ndelattr(o, \"k\")\nprint(hasattr(o, \"k\"))\n",
    "expected": "True 77 none\nFalse\n"
  },
  {
    "name": "class_body_no_closure",
    "code": "x = \"global\"\nclass Foo:\n    x = \"class\"\n    def get(self):\n        return x\nprint(Foo.x, Foo().get())\n",
    "expected": "class global\n"
  },
  {
    "name": "try_except_else_finally",
    "code": "def run(v):\n    log = []\n    try:\n        log.append(\"try\")\n        r = 10 // v\n    except ZeroDivisionError:\n        log.append(\"except\")\n        r = -1\n    else:\n        log.append(\"else\")\n    finally:\n        log.append(\"finally\")\n    return r, log\nprint(run(2))\nprint(run(0))\n",
    "expected": "(5, ['try', 'else', 'finally'])\n(-1, ['try', 'except', 'finally'])\n"
  },
  {
    "name": "try_return_finally_order",
    "code": "log = []\ndef f():\n    try:\n        log.append(\"try\")\n        return \"from_try\"\n    finally:\n        log.append(\"finally\")\nprint(f(), log)\n",
    "expected": "from_try ['try', 'finally']\n"
  },
  {
    "name": "finally_overrides_return",
    "code": "def f():\n    try:\n        return 1\n    finally:\n        return 2\nprint(f())\n",
    "expected": "2\n"
  },
  {
    "name": "except_tuple_and_reraise",
    "code": "out = []\nfor fn in [lambda: 1 // 0, lambda: int(\"x\"), lambda: [][0]]:\n    try:\n        try:\n            fn()\n        except (ZeroDivisionError, ValueError) as e:\n            out.append(type(e).__name__)\n    except IndexError:\n        out.append(\"outer_index\")\nprint(out)\n",
    "expected": "['ZeroDivisionError', 'ValueError', 'outer_index']\n"
  },
  {
    "name": "custom_exception",
    "code": "class MyError(Exception):\n    pass\ntry:\n    raise MyError(\"boom\")\nexcept Exception as e:\n    print(type(e).__name__, str(e), isinstance(e, MyError))\n",
    "expected": "MyError boom True\n"
  },
  {
    "name": "assert_statement",
    "code": "assert 2 + 2 == 4\ntry:\n    assert 1 == 2, \"math broke\"\nexcept AssertionError as e:\n    print(\"assert failed:\", str(e))\n",
    "expected": "assert failed: math broke\n"
  },
  {
    "name": "with_context_manager",
    "code": "log = []\nclass CM:\n    def __init__(self, tag, suppress=False):\n        self.tag = tag\n        self.suppress = suppress\n    def __enter__(self):\n        log.append(f\"enter:{self.tag}\")\n        return self.tag\n    def __exit__(self, et, ev, tb):\n        log.append(f\"exit:{self.tag}:{et is not None}\")\n        return self.suppress\nwith CM(\"a\") as x:\n    log.append(f\"body:{x}\")\nwith CM(\"b\", True):\n    log.append(\"before_err\")\n    raise ValueError(\"ignored\")\nprint(log)\n",
    "expected": "['enter:a', 'body:a', 'exit:a:False', 'enter:b', 'before_err', 'exit:b:True']\n"
  },
  {
    "name": "break_inside_try_finally",
    "code": "log = []\nfor i in range(4):\n    try:\n        log.append(f\"t{i}\")\n        if i == 1:\n            break\n    finally:\n        log.append(f\"f{i}\")\nprint(log)\n",
    "expected": "['t0', 'f0', 't1', 'f1']\n"
  },
  {
    "name": "exception_propagation",
    "code": "def c():\n    raise KeyError(\"k\")\ndef b():\n    try:\n        c()\n    finally:\n        print(\"b cleanup\")\ndef a():\n    try:\n        b()\n    except KeyError as e:\n        print(\"a caught:\", type(e).__name__)\na()\n",
    "expected": "b cleanup\na caught: KeyError\n"
  },
  {
    "name": "builtins_range_advanced",
    "code": "r = range(0, 20, 3)\nprint(len(r), r[0], r[-1], 6 in r, 7 in r)\nprint(list(r[1:4]), list(reversed(r)))\nprint(range(0, 10, 2) == range(0, 9, 2))\n",
    "expected": "7 0 18 True False\n[3, 6, 9] [18, 15, 12, 9, 6, 3, 0]\nTrue\n"
  },
  {
    "name": "builtins_enum_zip_min_max",
    "code": "print(list(enumerate([\"a\", \"b\", \"c\"], start=1)))\nprint(list(zip([1, 2, 3], \"ab\")))\nprint(min([5, 2, 9]), max([5, 2, 9]))\nprint(min([], default=-1), max([], default=99))\nprint(min([\"pear\", \"fig\", \"apple\"], key=len))\n",
    "expected": "[(1, 'a'), (2, 'b'), (3, 'c')]\n[(1, 'a'), (2, 'b')]\n2 9\n-1 99\nfig\n"
  },
  {
    "name": "builtins_sum_any_all",
    "code": "print(sum([1, 2, 3, 4]), sum([1, 2, 3], 10))\nprint(any([0, \"\", False]), any([0, 1, False]))\nprint(all([]), all([1, \"a\", True]), all([1, 0, True]))\n",
    "expected": "10 16\nFalse True\nTrue True False\n"
  },
  {
    "name": "builtins_format_abs_id",
    "code": "print(format(255, \"#x\"), format(3.14159, \".2f\"), format(\"hi\", \"^6\"))\nprint(abs(-42), abs(-3.5), abs(0))\na = [1, 2]; b = a; c = [1, 2]\nprint(id(a) == id(b), id(a) != id(c))\n",
    "expected": "0xff 3.14   hi  \n42 3.5 0\nTrue True\n"
  },
  {
    "name": "math_module",
    "code": "import math\nprint(round(math.sqrt(2), 6), math.floor(-2.3), math.ceil(-2.3))\nprint(math.gcd(48, 18, 12), math.lcm(4, 6, 10))\nprint(math.factorial(10))\nprint(math.isinf(math.inf), math.isnan(math.nan), math.isfinite(1.5))\nprint(math.isclose(0.1 + 0.2, 0.3))\n",
    "expected": "1.414214 -3 -2\n6 60\n3628800\nTrue True True\nTrue\n"
  },
  {
    "name": "collections_deque",
    "code": "from collections import deque\ndq = deque([2, 3])\ndq.append(4)\ndq.appendleft(1)\nprint(list(dq), dq.popleft(), dq.pop(), list(dq))\ndq.rotate(1)\nprint(list(dq))\nd2 = deque([1, 2, 3], maxlen=3)\nd2.append(4)\nprint(list(d2))\n",
    "expected": "[1, 2, 3, 4] 1 4 [2, 3]\n[3, 2]\n[2, 3, 4]\n"
  },
  {
    "name": "collections_counter",
    "code": "from collections import Counter\nc = Counter(\"mississippi\")\nprint(c[\"s\"], c[\"z\"], c.most_common(2))\n",
    "expected": "4 0 [('i', 4), ('s', 4)]\n"
  },
  {
    "name": "collections_defaultdict",
    "code": "from collections import defaultdict\ndd = defaultdict(list)\nfor k, v in [(\"a\", 1), (\"b\", 2), (\"a\", 3)]:\n    dd[k].append(v)\nprint(sorted(dd.items()))\n",
    "expected": "[('a', [1, 3]), ('b', [2])]\n"
  },
  {
    "name": "heapq_module",
    "code": "import heapq\nh = []\nfor x in [5, 1, 8, 3, 2, 7]:\n    heapq.heappush(h, x)\nout = [heapq.heappop(h) for _ in range(len(h))]\nprint(out)\n",
    "expected": "[1, 2, 3, 5, 7, 8]\n"
  },
  {
    "name": "builtins_slice_obj",
    "code": "s = slice(1, 6, 2)\nxs = [0, 1, 2, 3, 4, 5, 6]\nprint(xs[s])\nprint(s)\n",
    "expected": "[1, 3, 5]\nslice(1, 6, 2)\n"
  },
  {
    "name": "builtins_del_all_forms",
    "code": "a = 1\ndel a\nxs = [10, 20, 30, 40]\ndel xs[1]\nd = {\"x\": 1, \"y\": 2}\ndel d[\"x\"]\nprint(xs, d)\n",
    "expected": "[10, 30, 40] {'y': 2}\n"
  },
  {
    "name": "builtins_map_filter_multi",
    "code": "print(list(map(lambda a, b: a + b, [1, 2, 3], [10, 20, 30])))\nprint(list(filter(None, [0, 1, \"\", \"hi\", None, True, []])))\n",
    "expected": "[11, 22, 33]\n[1, 'hi', True]\n"
  },
  {
    "name": "builtins_type_and_isinstance",
    "code": "print(isinstance(1, (str, int)), isinstance(\"a\", (int, float)))\nprint(type(1) is int, type([]) is list, type({}) is dict, type(set()) is set)\nprint(type(None).__name__ if False else type(None) is type(None))\n",
    "expected": "True False\nTrue True True True\nTrue\n"
  },
  {
    "name": "builtins_zip_strict",
    "code": "try:\n    list(zip([1, 2], [10], strict=True))\nexcept ValueError:\n    print(\"strict mismatch\")\n",
    "expected": "strict mismatch\n"
  },
  {
    "name": "algo_bubble_sort",
    "code": "def bubble_sort(arr):\n    a = arr[:]\n    n = len(a)\n    for i in range(n):\n        for j in range(0, n - i - 1):\n            if a[j] > a[j + 1]:\n                a[j], a[j + 1] = a[j + 1], a[j]\n    return a\nprint(bubble_sort([64, 34, 25, 12, 22, 11, 90]))\n",
    "expected": "[11, 12, 22, 25, 34, 64, 90]\n"
  },
  {
    "name": "algo_quicksort",
    "code": "def qsort(xs):\n    if len(xs) <= 1:\n        return xs\n    p = xs[len(xs) // 2]\n    left = [x for x in xs if x < p]\n    mid = [x for x in xs if x == p]\n    right = [x for x in xs if x > p]\n    return qsort(left) + mid + qsort(right)\nprint(qsort([3, 6, 8, 10, 1, 2, 1, 5]))\n",
    "expected": "[1, 1, 2, 3, 5, 6, 8, 10]\n"
  },
  {
    "name": "algo_bfs",
    "code": "from collections import deque\ngraph = {\n    \"A\": [\"B\", \"C\"],\n    \"B\": [\"D\", \"E\"],\n    \"C\": [\"F\"],\n    \"D\": [],\n    \"E\": [\"F\"],\n    \"F\": [],\n}\ndef bfs(start):\n    visited = set([start])\n    q = deque([start])\n    order = []\n    while q:\n        node = q.popleft()\n        order.append(node)\n        for nxt in graph[node]:\n            if nxt not in visited:\n                visited.add(nxt)\n                q.append(nxt)\n    return order\nprint(bfs(\"A\"))\n",
    "expected": "['A', 'B', 'C', 'D', 'E', 'F']\n"
  },
  {
    "name": "algo_dfs_iterative",
    "code": "graph = {\"A\": [\"B\", \"C\"], \"B\": [\"D\"], \"C\": [\"E\"], \"D\": [], \"E\": []}\nvisited = set()\norder = []\ndef dfs(u):\n    visited.add(u)\n    order.append(u)\n    for v in graph[u]:\n        if v not in visited:\n            dfs(v)\ndfs(\"A\")\nprint(order)\n",
    "expected": "['A', 'B', 'D', 'C', 'E']\n"
  },
  {
    "name": "algo_linked_list_reverse",
    "code": "class Node:\n    def __init__(self, val, nxt=None):\n        self.val = val\n        self.next = nxt\nhead = Node(1, Node(2, Node(3, Node(4))))\nprev = None\ncurr = head\nwhile curr is not None:\n    nxt = curr.next\n    curr.next = prev\n    prev = curr\n    curr = nxt\nout = []\np = prev\nwhile p is not None:\n    out.append(p.val)\n    p = p.next\nprint(out)\n",
    "expected": "[4, 3, 2, 1]\n"
  },
  {
    "name": "algo_bst_insert_inorder",
    "code": "class TreeNode:\n    def __init__(self, val):\n        self.val = val\n        self.left = None\n        self.right = None\ndef insert(root, val):\n    if root is None:\n        return TreeNode(val)\n    if val < root.val:\n        root.left = insert(root.left, val)\n    else:\n        root.right = insert(root.right, val)\n    return root\ndef inorder(root, out):\n    if root is not None:\n        inorder(root.left, out)\n        out.append(root.val)\n        inorder(root.right, out)\nroot = None\nfor v in [5, 3, 7, 2, 4, 6, 8]:\n    root = insert(root, v)\nres = []\ninorder(root, res)\nprint(res)\n",
    "expected": "[2, 3, 4, 5, 6, 7, 8]\n"
  },
  {
    "name": "algo_sieve_primes",
    "code": "def primes(n):\n    is_p = [True] * (n + 1)\n    is_p[0] = is_p[1] = False\n    for i in range(2, int(n ** 0.5) + 1):\n        if is_p[i]:\n            for j in range(i * i, n + 1, i):\n                is_p[j] = False\n    return [i for i in range(n + 1) if is_p[i]]\nprint(primes(50))\n",
    "expected": "[2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]\n"
  },
  {
    "name": "algo_hanoi",
    "code": "moves = []\ndef hanoi(n, src, dst, aux):\n    if n == 0:\n        return\n    hanoi(n - 1, src, aux, dst)\n    moves.append(f\"{src}->{dst}\")\n    hanoi(n - 1, aux, dst, src)\nhanoi(3, \"A\", \"C\", \"B\")\nprint(len(moves), moves)\n",
    "expected": "7 ['A->C', 'A->B', 'C->B', 'A->C', 'B->A', 'B->C', 'A->C']\n"
  },
  {
    "name": "algo_dp_knapsack",
    "code": "weights = [2, 3, 4, 5]\nvalues = [3, 4, 5, 6]\ncap = 8\ndp = [0] * (cap + 1)\nfor w, v in zip(weights, values):\n    for c in range(cap, w - 1, -1):\n        if dp[c - w] + v > dp[c]:\n            dp[c] = dp[c - w] + v\nprint(dp)\n",
    "expected": "[0, 0, 3, 4, 5, 7, 8, 9, 10]\n"
  },
  {
    "name": "algo_binary_search",
    "code": "def bsearch(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\nxs = [2, 5, 8, 12, 16, 23, 38, 56]\nprint([bsearch(xs, t) for t in [2, 16, 56, 7, 99]])\n",
    "expected": "[0, 4, 7, -1, -1]\n"
  },
  {
    "name": "algo_matrix_transpose",
    "code": "m = [[1, 2, 3], [4, 5, 6]]\nt = [[row[i] for row in m] for i in range(len(m[0]))]\nprint(t)\n",
    "expected": "[[1, 4], [2, 5], [3, 6]]\n"
  },
  {
    "name": "algo_word_freq",
    "code": "text = \"to be or not to be that is the question to be\"\ncounts = {}\nfor w in text.split():\n    counts[w] = counts.get(w, 0) + 1\ntop = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))\nprint(top[:4])\n",
    "expected": "[('be', 3), ('to', 3), ('is', 1), ('not', 1)]\n"
  },
  {
    "name": "hangul_identifiers",
    "code": "합계 = 0\nfor 숫자 in range(1, 6):\n    합계 += 숫자\nprint(f\"합계={합계}\")\n",
    "expected": "합계=15\n"
  },
  {
    "name": "semicolon_and_single_line",
    "code": "a = 1; b = 2; c = a + b\nif c == 3: print(\"ok\")\ndef sq(x): return x * x\nprint(sq(c))\n",
    "expected": "ok\n9\n"
  },
  {
    "name": "print_sep_end",
    "code": "print(1, 2, 3, sep=\"-\", end=\" | \")\nprint(\"done\")\nprint()\nprint(\"end\")\n",
    "expected": "1-2-3 | done\n\nend\n"
  },
  {
    "name": "list_comprehension_nested_cond",
    "code": "res = [(x, y) for x in range(4) if x % 2 == 0 for y in range(4) if y > x]\nprint(res)\n",
    "expected": "[(0, 1), (0, 2), (0, 3), (2, 3)]\n"
  },
  {
    "name": "dict_eq_different_order",
    "code": "print({\"a\": 1, \"b\": 2} == {\"b\": 2, \"a\": 1})\nprint([1, 2] == [2, 1])\nprint({1, 2} == {2, 1})\n",
    "expected": "True\nFalse\nTrue\n"
  },
  {
    "name": "float_div_negative_zero",
    "code": "print(0.0 / -1.0, -0.0 * 5, -0.0 + 0.0)\nprint(float(\"-0.0\"))\n",
    "expected": "-0.0 -0.0 0.0\n-0.0\n"
  },
  {
    "name": "str_multiply_and_compare",
    "code": "print(\"abc\" < \"abd\", \"ab\" < \"abc\", \"Z\" < \"a\")\nprint(\"가\" < \"나\", \"가\" < \"힣\")\n",
    "expected": "True True True\nTrue True\n"
  },
  {
    "name": "list_tuple_lex_compare",
    "code": "print([1, 2, 3] < [1, 2, 4], [1, 2] < [1, 2, 0])\nprint((1, \"a\") < (1, \"b\"))\nprint([1, 2.0] == [True, 2])\n",
    "expected": "True True\nTrue\nTrue\n"
  },
  {
    "name": "self_referential_list_repr",
    "code": "a = [1]\na.append(a)\nprint(repr(a))\n",
    "expected": "[1, [...]]\n"
  },
  {
    "name": "recursive_closure_fixpoint",
    "code": "def make_fib():\n    memo = {}\n    def fib(n):\n        if n in memo:\n            return memo[n]\n        if n < 2:\n            return n\n        memo[n] = fib(n - 1) + fib(n - 2)\n        return memo[n]\n    return fib\nf = make_fib()\nprint(f(25))\n",
    "expected": "75025\n"
  },
  {
    "name": "try_finally_in_generator",
    "code": "log = []\ndef gen():\n    try:\n        yield 1\n        yield 2\n    finally:\n        log.append(\"gen_done\")\nprint(list(gen()), log)\n",
    "expected": "[1, 2] ['gen_done']\n"
  },
  {
    "name": "augassign_subscript_order",
    "code": "calls = []\narr = [10, 20, 30]\ndef idx():\n    calls.append(\"idx\")\n    return 1\narr[idx()] += 5\nprint(arr, calls)\n",
    "expected": "[10, 25, 30] ['idx']\n"
  },
  {
    "name": "tuple_augassign_list_quirk",
    "code": "t = ([1, 2], 99)\ntry:\n    t[0] += [3]\nexcept TypeError:\n    print(\"TypeError raised\")\nprint(t)\n",
    "expected": "TypeError raised\n([1, 2, 3], 99)\n"
  }
];

exports.VERIFY_PYTHON_VERSION = VERIFY_PYTHON_VERSION;
exports.VERIFY_CASES = VERIFY_CASES;

    },
    // [16] src/ui/editor.js
    16: function (exports, __req) {
// Lightweight Python Code Editor with syntax highlighting, gutter markers, and Tab support

const PY_KW = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const PY_BUILTINS = new Set([
  'print', 'len', 'range', 'int', 'float', 'str', 'bool', 'list', 'tuple',
  'dict', 'set', 'frozenset', 'type', 'isinstance', 'issubclass', 'id', 'repr',
  'abs', 'round', 'min', 'max', 'sum', 'sorted', 'reversed', 'enumerate', 'zip',
  'map', 'filter', 'any', 'all', 'chr', 'ord', 'bin', 'oct', 'hex', 'divmod',
  'pow', 'hash', 'callable', 'getattr', 'setattr', 'hasattr', 'delattr',
  'iter', 'next', 'format', 'object', 'super', 'staticmethod', 'classmethod',
  'property', 'slice', 'deque', 'Counter', 'defaultdict',
]);

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightPythonLine(line) {
  let out = '';
  let i = 0;
  const n = line.length;
  while (i < n) {
    const ch = line[i];
    // Comment
    if (ch === '#') {
      out += `<span class="tok-cmt">${escHtml(line.slice(i))}</span>`;
      break;
    }
    // String literal (with optional f/r/u prefix)
    if (ch === '"' || ch === "'" ||
        ((ch === 'f' || ch === 'r' || ch === 'u' || ch === 'F' || ch === 'R') && (line[i + 1] === '"' || line[i + 1] === "'")) ||
        ('frFR'.includes(ch) && 'frFR'.includes(line[i + 1]) && (line[i + 2] === '"' || line[i + 2] === "'"))) {
      let start = i;
      if (ch !== '"' && ch !== "'") {
        i += ('frFR'.includes(line[i + 1]) && line[i + 1] !== '"' && line[i + 1] !== "'") ? 2 : 1;
      }
      const q = line[i];
      const tri = line.slice(i, i + 3) === q.repeat(3);
      i += tri ? 3 : 1;
      while (i < n) {
        if (line[i] === '\\' && i + 1 < n) { i += 2; continue; }
        if (tri && line.slice(i, i + 3) === q.repeat(3)) { i += 3; break; }
        if (!tri && line[i] === q) { i++; break; }
        i++;
      }
      out += `<span class="tok-str">${escHtml(line.slice(start, i))}</span>`;
      continue;
    }
    // Number
    if (ch >= '0' && ch <= '9') {
      let start = i;
      while (i < n && /[0-9a-fA-FxXoObB._]/.test(line[i])) i++;
      out += `<span class="tok-num">${escHtml(line.slice(start, i))}</span>`;
      continue;
    }
    // Identifier / Keyword / Builtin
    if (/[A-Za-z_]/.test(ch) || ch.charCodeAt(0) >= 128) {
      let start = i;
      while (i < n && (/[A-Za-z0-9_]/.test(line[i]) || line.charCodeAt(i) >= 128)) i++;
      const w = line.slice(start, i);
      if (PY_KW.has(w)) {
        out += `<span class="tok-kw">${escHtml(w)}</span>`;
      } else if (PY_BUILTINS.has(w)) {
        out += `<span class="tok-bi">${escHtml(w)}</span>`;
      } else if (line[i] === '(') {
        out += `<span class="tok-fn">${escHtml(w)}</span>`;
      } else {
        out += escHtml(w);
      }
      continue;
    }
    // Decorator
    if (ch === '@') {
      let start = i++;
      while (i < n && /[A-Za-z0-9_.]/.test(line[i])) i++;
      out += `<span class="tok-dec">${escHtml(line.slice(start, i))}</span>`;
      continue;
    }
    out += escHtml(ch);
    i++;
  }
  return out || ' ';
}

class CodeEditor {
  constructor(container, { onChange, onRun } = {}) {
    this.container = container;
    this.onChange = onChange;
    this.onRun = onRun;
    this.activeLine = -1;
    this.errorLine = -1;
    this.quizLines = new Set();
    this.code = '';

    container.innerHTML = `
      <div class="editor-shell">
        <div class="editor-gutter" aria-hidden="true"></div>
        <div class="editor-main">
          <div class="editor-line-bg" aria-hidden="true"></div>
          <pre class="editor-highlight" aria-hidden="true"><code></code></pre>
          <textarea class="editor-input" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="파이썬 코드 편집기"></textarea>
        </div>
      </div>
    `;

    this.shell = container.querySelector('.editor-shell');
    this.gutter = container.querySelector('.editor-gutter');
    this.lineBg = container.querySelector('.editor-line-bg');
    this.pre = container.querySelector('.editor-highlight');
    this.codeEl = this.pre.querySelector('code');
    this.textarea = container.querySelector('.editor-input');

    this.textarea.addEventListener('input', () => {
      this.code = this.textarea.value;
      this.renderHighlight();
      if (this.onChange) this.onChange(this.code);
    });
    this.textarea.addEventListener('scroll', () => {
      this.pre.scrollTop = this.textarea.scrollTop;
      this.pre.scrollLeft = this.textarea.scrollLeft;
      this.gutter.scrollTop = this.textarea.scrollTop;
      this.lineBg.scrollTop = this.textarea.scrollTop;
    });
    this.textarea.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (this.onRun) this.onRun(this.code);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = this.textarea.selectionStart;
        const end = this.textarea.selectionEnd;
        const val = this.textarea.value;
        this.textarea.value = val.slice(0, start) + '    ' + val.slice(end);
        this.textarea.selectionStart = this.textarea.selectionEnd = start + 4;
        this.code = this.textarea.value;
        this.renderHighlight();
        if (this.onChange) this.onChange(this.code);
      }
    });
  }

  setValue(code) {
    this.code = code;
    this.textarea.value = code;
    this.renderHighlight();
  }

  getValue() {
    return this.textarea.value;
  }

  setMarkers({ activeLine = -1, errorLine = -1, quizLines = null } = {}) {
    this.activeLine = activeLine;
    this.errorLine = errorLine;
    if (quizLines) this.quizLines = new Set(quizLines);
    this.renderGutterAndBg();
    // Scroll active line comfortably into view
    if (activeLine > 0) {
      const lineH = 22.4;
      const targetTop = (activeLine - 1) * lineH;
      const vh = this.textarea.clientHeight;
      if (targetTop < this.textarea.scrollTop + 24 || targetTop > this.textarea.scrollTop + vh - 48) {
        this.textarea.scrollTop = Math.max(0, targetTop - vh * 0.35);
      }
    }
  }

  renderHighlight() {
    const lines = this.code.split('\n');
    this.codeEl.innerHTML = lines.map((l) => highlightPythonLine(l)).join('\n') + '\n';
    this.renderGutterAndBg();
  }

  renderGutterAndBg() {
    const count = Math.max(1, this.code.split('\n').length);
    let gHtml = '';
    let bHtml = '';
    for (let i = 1; i <= count; i++) {
      const isAct = i === this.activeLine;
      const isErr = i === this.errorLine;
      const isQuiz = this.quizLines.has(i);
      const cls = isErr ? 'is-err' : (isAct ? 'is-active' : '');
      const mark = isErr ? '!' : (isAct ? '→' : (isQuiz ? '•' : ''));
      const mCls = isErr ? 'mark-err' : (isAct ? 'mark-act' : (isQuiz ? 'mark-quiz' : ''));
      gHtml += `<div class="g-line ${cls}"><span class="g-mark ${mCls}">${mark}</span><span class="g-num">${i}</span></div>`;
      bHtml += `<div class="bg-line ${cls}"></div>`;
    }
    this.gutter.innerHTML = gHtml;
    this.lineBg.innerHTML = bHtml;
  }
}

exports.highlightPythonLine = highlightPythonLine;
exports.CodeEditor = CodeEditor;

    },
    // [17] src/ui/diagram.js
    17: function (exports, __req) {
// Memory & Data Structure Visualizer: Call Stack + Stable Zero-Jitter Heap + Smart Views + SVG Arrows

const { formatTraceRef } = __req(11);
const { detectObjectView, getViewOptions, detectNodeStructures, findSharedSubRows, getNodeValueAttr } = __req(18);

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function isHeapRef(v) {
  return v && typeof v === 'object' && v.ref !== undefined;
}
function isCellRef(v) {
  return v && typeof v === 'object' && v.cell !== undefined;
}

function fmtInline(val, state) {
  if (val === null) return { text: 'None', cls: 'v-none' };
  if (val === true) return { text: 'True', cls: 'v-bool' };
  if (val === false) return { text: 'False', cls: 'v-bool' };
  if (typeof val === 'bigint') {
    const s = val.toString();
    return { text: s.length > 26 ? `${s.slice(0, 12)}…${s.slice(-10)} (${s.length}자리)` : s, cls: 'v-int' };
  }
  if (typeof val === 'number') return { text: formatTraceRef(val, state), cls: 'v-float' };
  if (typeof val === 'string') {
    const shown = val.length > 24 ? `'${val.slice(0, 21)}…'` : formatTraceRef(val, state);
    return { text: shown, cls: 'v-str' };
  }
  if (val && val.ell) return { text: '...', cls: 'v-none' };
  return { text: formatTraceRef(val, state), cls: 'v-ref' };
}

function countReferences(state) {
  const counts = new Map();
  const inc = (id) => counts.set(id, (counts.get(id) || 0) + 1);
  const scanVal = (v) => {
    if (isHeapRef(v)) inc(v.ref);
    else if (isCellRef(v)) {
      const c = state.cells.get(v.cell);
      if (c && c.hasVal && isHeapRef(c.value)) inc(c.value.ref);
    }
  };
  for (const v of state.globals.values()) scanVal(v);
  for (const fid of state.frameStack) {
    const f = state.frames.get(fid);
    if (!f) continue;
    for (const v of f.locals.values()) scanVal(v);
  }
  for (const o of state.objects.values()) {
    if (o.items) for (const v of o.items) scanVal(v);
    if (o.entries) for (const e of o.entries.values()) { scanVal(e.key); scanVal(e.value); }
    if (o.members) for (const v of o.members.values()) scanVal(v);
    if (o.attrs) for (const v of o.attrs.values()) scanVal(v);
    if (o.kind === 'function' && o.extra && Array.isArray(o.extra.defaults)) {
      for (const v of o.extra.defaults) scanVal(v);
    }
  }
  return counts;
}

/**
 * Find sets/queues inside globals or active top frame to highlight BFS/DFS nodes automatically!
 */
function findTraversalHighlights(state) {
  const visitedSet = new Set();
  const queueSet = new Set();
  const inspectBinding = (name, val) => {
    if (!isHeapRef(val)) return;
    const o = state.objects.get(val.ref);
    if (!o) return;
    const low = name.toLowerCase();
    if ((low.includes('visit') || low.includes('seen')) && (o.kind === 'set' || o.kind === 'frozenset')) {
      for (const m of o.members.values()) visitedSet.add(String(m));
    } else if ((low.includes('visit') || low.includes('seen')) && (o.kind === 'list' || o.kind === 'tuple')) {
      for (const m of o.items) visitedSet.add(String(m));
    } else if ((low === 'q' || low.includes('queue') || low.includes('deque')) && (o.kind === 'deque' || o.kind === 'list')) {
      for (const m of o.items) queueSet.add(String(m));
    }
  };
  for (const [k, v] of state.globals.entries()) inspectBinding(k, v);
  if (state.frameStack.length > 0) {
    const top = state.frames.get(state.frameStack[state.frameStack.length - 1]);
    if (top) for (const [k, v] of top.locals.entries()) inspectBinding(k, v);
  }
  return { visitedSet, queueSet };
}

class MemoryDiagram {
  constructor(container, { planner, onVarClick, onObjClick, onViewChange } = {}) {
    this.container = container;
    this.planner = planner;
    this.onVarClick = onVarClick;
    this.onObjClick = onObjClick;
    this.onViewChange = onViewChange;
    this.viewOverrides = new Map();
    this.zoom = 1;
    this.lastState = null;
    this.lastDiff = null;
    this.objSlotMap = new Map(); // objId -> { x, y } stable pinned coords!
    this.objMaxH = new Map(); // objId -> max observed height
    this.clusterAnchor = new Map(); // clusterKey -> { x, y }

    container.innerHTML = `
      <div class="stage-viewport">
        <div class="stage-canvas">
          <svg class="arrow-layer" aria-hidden="true">
            <defs>
              <marker id="arr-normal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#526B84" />
              </marker>
              <marker id="arr-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#D97706" />
              </marker>
              <marker id="arr-shared" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#C8432F" />
              </marker>
              <marker id="arr-cell" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#5B4B9E" />
              </marker>
            </defs>
          </svg>
          <div class="stack-col">
            <div class="col-heading">호출 스택 <span class="col-sub">Frames</span></div>
            <div class="stack-list"></div>
          </div>
          <div class="heap-col">
            <div class="col-heading">힙 메모리 <span class="col-sub">Objects</span></div>
            <div class="heap-stage"></div>
          </div>
        </div>
      </div>
    `;

    this.viewport = container.querySelector('.stage-viewport');
    this.canvas = container.querySelector('.stage-canvas');
    this.svg = container.querySelector('.arrow-layer');
    this.stackList = container.querySelector('.stack-list');
    this.heapStage = container.querySelector('.heap-stage');

    // Event delegation for variable blame clicks & view switches
    this.canvas.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-view-toggle]');
      if (toggleBtn) {
        e.stopPropagation();
        const key = toggleBtn.dataset.viewKey;
        const nextView = toggleBtn.dataset.viewToggle;
        this.viewOverrides.set(key, nextView);
        if (this.onViewChange) this.onViewChange(key, nextView);
        if (this.lastState) this.render(this.lastState, this.lastDiff);
        return;
      }
      const varRow = e.target.closest('[data-var-scope]');
      if (varRow && this.onVarClick) {
        const objIdAttr = varRow.dataset.objId;
        const cellIdAttr = varRow.dataset.cellId;
        this.onVarClick({
          scope: varRow.dataset.varScope,
          frameId: parseInt(varRow.dataset.frameId || '0', 10),
          name: varRow.dataset.varName,
          objId: objIdAttr ? parseInt(objIdAttr, 10) : null,
          cellId: cellIdAttr ? parseInt(cellIdAttr, 10) : null,
        });
        return;
      }
      const objCard = e.target.closest('.heap-card-head');
      if (objCard && this.onObjClick) {
        const oid = parseInt(objCard.dataset.cardObjId, 10);
        if (!Number.isNaN(oid)) this.onObjClick(oid);
      }
    });

    this._resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
        if (this.lastState) this._drawArrows();
      })
      : null;
    if (this._resizeObserver) this._resizeObserver.observe(this.viewport);
  }

  resetLayout() {
    this.viewOverrides.clear();
    this.objSlotMap.clear();
    this.objMaxH.clear();
    this.clusterAnchor.clear();
  }

  setZoom(z) {
    this.zoom = Math.max(0.55, Math.min(1.6, z));
    this.canvas.style.transform = `scale(${this.zoom})`;
    this.canvas.style.transformOrigin = 'top left';
    this._updateViewportScrollSize();
  }

  _updateViewportScrollSize() {
    if (!this.canvas) return;
    // Let viewport size cleanly around zoomed canvas
    this.viewport.style.setProperty('--zoom', String(this.zoom));
  }

  render(state, diff) {
    this.lastState = state;
    this.lastDiff = diff;

    if (!state) {
      this.stackList.innerHTML = `<div class="empty-stage">코드를 실행하면 이곳에 스택과 힙 그림이 나타나요.</div>`;
      this.heapStage.innerHTML = '';
      this._clearArrows();
      return;
    }

    const refCounts = countReferences(state);
    const { clusters, claimedIds } = detectNodeStructures(state, this.viewOverrides);
    const { visitedSet, queueSet } = findTraversalHighlights(state);
    const arrows = []; // { fromSel, toSel, kind, label }

    // --- 1. Render Call Stack ---
    const stackHtml = [];
    // Global frame
    const globalOrder = state.globalOrder || [];
    const globalActive = state.frameStack.length <= 1;
    stackHtml.push(this._renderFrame({
      id: 0,
      name: '<전역>',
      isGlobal: true,
      isActive: globalActive,
      line: state.frameStack.length > 0 ? (state.frames.get(state.frameStack[0])?.line || 1) : 1,
      entries: globalOrder.map((k) => ({ name: k, val: state.globals.get(k), cellId: null })),
      changedMap: diff ? diff.changedGlobals : new Map(),
      state,
      arrows,
      refCounts,
    }));

    // Active function frames (skip module frame at index 0)
    const activeIds = state.frameStack.filter((fid) => {
      const f = state.frames.get(fid);
      return f && f.name !== '<전역>';
    });

    // Limit visible stack depth visually if deeply recursive (> 18 frames)
    const visibleActive = activeIds.length > 18
      ? [...activeIds.slice(0, 6), null, ...activeIds.slice(-11)]
      : activeIds;

    visibleActive.forEach((fid, idx) => {
      if (fid === null) {
        stackHtml.push(`<div class="frame-ellipsis">… 중간 프레임 ${activeIds.length - 17}개 생략 …</div>`);
        return;
      }
      const f = state.frames.get(fid);
      if (!f) return;
      const isTop = fid === activeIds[activeIds.length - 1];
      const entries = f.order.map((k) => ({
        name: k,
        val: f.locals.get(k),
        cellId: f.cellBinds ? f.cellBinds.get(k) : null,
      }));
      // Also show cell-bound variables that haven't been added to locals yet
      if (f.cellBinds) {
        for (const [cname, cid] of f.cellBinds.entries()) {
          if (!f.locals.has(cname)) {
            const cobj = state.cells.get(cid);
            if (cobj && cobj.hasVal) {
              entries.push({ name: cname, val: { cell: cid }, cellId: cid });
            }
          }
        }
      }
      stackHtml.push(this._renderFrame({
        id: f.id,
        name: f.name + (f.isGen ? ' (gen)' : ''),
        isGlobal: false,
        isActive: isTop,
        line: f.line,
        entries,
        changedMap: diff ? diff.changedLocals : new Map(),
        state,
        arrows,
        refCounts,
        depth: idx + 1,
      }));
    });

    if (diff && diff.returnedFrame && diff.returnedFrame.id > 1) {
      const rf = state.frames.get(diff.returnedFrame.id);
      if (rf) {
        const rv = fmtInline(diff.returnedFrame.returnValue, state);
        stackHtml.push(`<div class="return-pill">↩ <strong>${esc(rf.name)}</strong> 반환값: <span class="${rv.cls}">${esc(rv.text)}</span></div>`);
      }
    }
    this.stackList.innerHTML = stackHtml.join('');

    // --- 2. Render Heap (Clusters + Cells + Objects) ---
    const heapCards = [];
    const aliveObjs = [];

    // Pre-scan which heap objects are inner rows of a 2D grid list, or adjacency lists of a graph dict
    const graphOwnedIds = new Set();
    const gridRowIds = new Set();
    for (const o of state.objects.values()) {
      const det = detectObjectView(o, state);
      const eff = this.viewOverrides.get(`obj:${o.id}`) || det;
      if (eff === 'graph' && o.entries) {
        for (const e of o.entries.values()) {
          if (isHeapRef(e.value)) graphOwnedIds.add(e.value.ref);
        }
      }
      if (eff === 'grid' && o.items) {
        for (const it of o.items) {
          if (isHeapRef(it)) gridRowIds.add(it.ref);
        }
      }
    }
    this._gridRowIds = gridRowIds;

    // Count external refs from frames/globals (used to know if graph-owned list is independently referenced)
    const directVarRefs = new Set();
    for (const v of state.globals.values()) if (isHeapRef(v)) directVarRefs.add(v.ref);
    for (const fid of state.frameStack) {
      const f = state.frames.get(fid);
      if (f) for (const v of f.locals.values()) if (isHeapRef(v)) directVarRefs.add(v.ref);
    }

    // Order heap objects strictly by stable planner order!
    const allIds = Array.from(state.objects.keys());
    for (const id of allIds) this.planner.ensureObj(id);
    const orderedIds = this.planner.heapOrder.filter((id) => state.objects.has(id) && !claimedIds.has(id));

    // Filter out noisy transient internals (ranges, unreferenced swap tuples, comp helpers, graph-owned lists)
    const filteredIds = orderedIds.filter((id) => {
      const o = state.objects.get(id);
      if (!o) return false;
      const rc = refCounts.get(id) || 0;
      const isNew = diff && diff.newObjects.has(id);
      const isMut = diff && diff.mutatedObjects.has(id);
      if (graphOwnedIds.has(id) && !directVarRefs.has(id)) return false;
      if (o.kind === 'range' && !directVarRefs.has(id)) return false;
      if (o.kind === 'tuple' && rc === 0) return false;
      if (o.kind === 'function' && rc === 0) {
        const fn = o.extra?.name || '';
        if (fn.startsWith('<') || /^[A-Z]/.test(fn)) return false;
      }
      if (o.kind === 'list' && rc === 0 && !isNew && !isMut && !directVarRefs.has(id)) return false;
      if (orderedIds.length > 24 && rc === 0 && !isNew && !isMut) return false;
      return true;
    }).slice(-40);

    // Build cluster HTML (Linked List / Tree)
    for (const cluster of clusters) {
      const html = this._renderNodeCluster(cluster, state, diff, refCounts, arrows);
      heapCards.push({ key: cluster.key, isCluster: true, html, estW: cluster.mode === 'tree' ? 420 : Math.min(540, Math.max(260, cluster.nodeIds.length * 118)) });
    }

    // Build closure cell HTML (only cells referenced by any live function or frame!)
    const liveCells = new Set();
    for (const id of filteredIds) {
      const o = state.objects.get(id);
      if (o && o.kind === 'function' && o.extra && Array.isArray(o.extra.closures)) {
        for (const cl of o.extra.closures) liveCells.add(cl.cellId);
      }
    }
    for (const fid of state.frameStack) {
      const f = state.frames.get(fid);
      if (f && f.cellBinds) {
        for (const cid of f.cellBinds.values()) {
          if (state.cells.has(cid)) liveCells.add(cid);
        }
      }
    }
    for (const cid of this.planner.cellOrder) {
      if (!liveCells.has(cid)) continue;
      const c = state.cells.get(cid);
      if (!c) continue;
      const isChg = diff && diff.changedCells.has(cid);
      const valInfo = c.hasVal ? fmtInline(c.value, state) : { text: '비어 있음', cls: 'v-none' };
      const html = `
        <div class="heap-card kind-cell ${isChg ? 'is-changed' : ''}" data-cell-id="${cid}">
          <div class="heap-card-head">
            <span class="obj-kind-badge badge-cell">closure cell</span>
            <span class="obj-id">c${cid}</span>
          </div>
          <div class="cell-body ${isChg ? 'slot-changed' : ''}">
            <span class="var-name">${esc(c.name)}</span>
            <span class="eq-sep">=</span>
            <span class="var-val ${valInfo.cls}">${esc(valInfo.text)}</span>
          </div>
        </div>
      `;
      heapCards.push({ key: `cell:${cid}`, isCell: true, html });
      if (c.hasVal && isHeapRef(c.value)) {
        arrows.push({ from: `.heap-card[data-cell-id="${cid}"]`, to: `.heap-card[data-obj-id="${c.value.ref}"], .nl-node[data-obj-id="${c.value.ref}"]`, kind: isChg ? 'active' : 'cell' });
      }
    }

    // Build regular heap object cards
    for (const id of filteredIds) {
      const o = state.objects.get(id);
      if (!o) continue;
      aliveObjs.push(id);
      const html = this._renderHeapObject(o, state, diff, refCounts, arrows, visitedSet, queueSet);
      heapCards.push({ key: `obj:${id}`, objId: id, html });
    }

    if (heapCards.length === 0) {
      this.heapStage.innerHTML = `<div class="heap-empty">아직 힙에 만들어진 객체가 없어요.</div>`;
    } else {
      // Stable deterministic rendering inside a CSS grid/flow that preserves exact order
      // Plus: cache and reserve minimum heights per card so resizing content doesn't jiggle neighbors!
      this.heapStage.innerHTML = heapCards.map((c) => {
        const minH = this.objMaxH.get(c.key) || 0;
        const style = minH > 0 ? `style="min-height:${Math.round(minH)}px"` : '';
        return `<div class="heap-slot ${c.isCluster ? 'slot-wide' : ''}" data-slot-key="${esc(c.key)}" ${style}>${c.html}</div>`;
      }).join('');

      // Record max height monotonically per trace run to eliminate vertical jitter
      this.heapStage.querySelectorAll('.heap-slot').forEach((slot) => {
        const key = slot.dataset.slotKey;
        const h = slot.firstElementChild ? slot.firstElementChild.offsetHeight : 0;
        const prev = this.objMaxH.get(key) || 0;
        if (h > prev && h < 360) this.objMaxH.set(key, h);
      });
    }

    this._pendingArrows = arrows;
    // Draw arrows after layout settles
    requestAnimationFrame(() => this._drawArrows());
  }

  _renderFrame({ id, name, isGlobal, isActive, line, entries, changedMap, state, arrows, refCounts }) {
    const rows = entries.map(({ name: vName, val, cellId }) => {
      const chgKey = isGlobal ? vName : `${id}:${vName}`;
      const chg = changedMap.get(chgKey);
      const isChanged = !!chg;
      const isRef = isHeapRef(val);
      const isCell = isCellRef(val);
      const portId = `f${id}:${vName}`;
      let valHtml = '';
      let targetObjId = '';
      let targetCellId = '';

      if (isRef) {
        const obj = state.objects.get(val.ref);
        if (!obj) {
          // Built-in function or module imported from stdlib — display cleanly inline without dangling arrow!
          valHtml = `<span class="ref-chip ref-builtin">${esc(vName)} (내장)</span>`;
        } else {
          const typeLabel = obj.kind === 'instance' ? (obj.extra?.className || 'obj') : obj.kind;
          valHtml = `<span class="ref-chip">${esc(typeLabel)} <span class="ref-num">#${val.ref}</span></span><span class="port-dot" data-port-from="${esc(portId)}"></span>`;
          targetObjId = String(val.ref);
          const rc = refCounts.get(val.ref) || 0;
          arrows.push({
            from: `[data-port-from="${CSS.escape(portId)}"]`,
            to: `.heap-card[data-obj-id="${val.ref}"], .nl-node[data-obj-id="${val.ref}"]`,
            kind: isChanged ? 'active' : (rc >= 2 ? 'shared' : 'normal'),
          });
        }
      } else if (isCell) {
        const cobj = state.cells.get(val.cell);
        const info = cobj && cobj.hasVal ? fmtInline(cobj.value, state) : { text: '<empty>', cls: 'v-none' };
        valHtml = `<span class="var-val ${info.cls}">${esc(info.text)}</span><span class="cell-mini-badge">cell</span><span class="port-dot port-cell" data-port-from="${esc(portId)}"></span>`;
        targetCellId = String(val.cell);
        arrows.push({
          from: `[data-port-from="${CSS.escape(portId)}"]`,
          to: `.heap-card[data-cell-id="${val.cell}"]`,
          kind: 'cell',
        });
      } else {
        const info = fmtInline(val, state);
        valHtml = `<span class="var-val ${info.cls}">${esc(info.text)}</span>`;
        if (cellId && state.cells.has(cellId)) {
          valHtml += `<span class="cell-mini-badge" title="클로저 셀 공유">cell</span>`;
          targetCellId = String(cellId);
        }
      }

      let deltaHtml = '';
      if (isChanged && chg.hadOld && !isHeapRef(val) && !isCellRef(val)) {
        const oldT = fmtInline(chg.oldRef, state).text;
        const newT = fmtInline(val, state).text;
        if (oldT !== newT) {
          deltaHtml = `<span class="delta-pill" title="방금 바뀐 값">${esc(oldT)} → ${esc(newT)}</span>`;
        }
      } else if (isChanged && !chg.hadOld) {
        deltaHtml = `<span class="delta-pill delta-new">NEW</span>`;
      }

      return `
        <button type="button" class="var-row ${isChanged ? 'is-changed' : ''}"
          data-var-scope="${isGlobal ? 'global' : 'local'}"
          data-frame-id="${id}"
          data-var-name="${esc(vName)}"
          data-obj-id="${targetObjId}"
          data-cell-id="${targetCellId}"
          title="누르면 '${esc(vName)}'이(가) 언제 바뀌었는지 확인하고 그 순간으로 이동해요">
          <span class="var-name">${esc(vName)}</span>
          <span class="var-val-wrap">${deltaHtml}${valHtml}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="frame-card ${isGlobal ? 'is-global' : ''} ${isActive ? 'is-active' : ''}" data-frame-card="${id}">
        <div class="frame-head">
          <span class="frame-name">${esc(name)}</span>
          ${isActive ? `<span class="frame-badge">실행 중 · ${line}줄</span>` : `<span class="frame-line-tag">${line}줄 대기</span>`}
        </div>
        <div class="frame-body">
          ${rows || `<div class="frame-empty">변수 없음</div>`}
        </div>
      </div>
    `;
  }

  _renderHeapObject(o, state, diff, refCounts, arrows, visitedSet, queueSet) {
    const isNew = diff && diff.newObjects.has(o.id);
    const mut = diff && diff.mutatedObjects.get(o.id);
    const rc = refCounts.get(o.id) || 0;
    const isDead = rc === 0 && !isNew && !mut && o.kind !== 'class';
    const detected = detectObjectView(o, state);
    const defaultView = (this._gridRowIds && this._gridRowIds.has(o.id) && detected === 'bars') ? 'array' : detected;
    const view = this.viewOverrides.get(`obj:${o.id}`) || defaultView;
    const options = getViewOptions(o, detected);

    const toggleHtml = options.length > 1
      ? `<div class="view-pills">${options.map((opt) =>
        `<button type="button" class="view-pill ${view === opt.id ? 'is-on' : ''}" data-view-key="obj:${o.id}" data-view-toggle="${opt.id}">${esc(opt.label)}</button>`
      ).join('')}</div>`
      : '';

    const badges = [];
    if (isNew) badges.push(`<span class="obj-badge b-new">새 객체</span>`);
    if (rc >= 2) badges.push(`<span class="obj-badge b-shared" title="${rc}곳에서 같은 객체를 가리키고 있어요">공유 ×${rc}</span>`);
    if (isDead) badges.push(`<span class="obj-badge b-dead">참조 없음</span>`);

    const kindLabel = o.kind === 'instance' ? (o.extra?.className || 'instance') : o.kind;
    let body = '';

    switch (view) {
      case 'bars': body = this._renderBars(o, state, mut); break;
      case 'grid': body = this._renderGrid(o, state, mut, arrows); break;
      case 'graph': body = this._renderGraph(o, state, visitedSet, queueSet); break;
      case 'queue': body = this._renderQueue(o, state, mut, arrows); break;
      case 'stack': body = this._renderStackList(o, state, mut, arrows); break;
      case 'array': body = this._renderArray(o, state, mut, arrows); break;
      case 'dict': body = this._renderDict(o, state, mut, arrows); break;
      case 'set': body = this._renderSet(o, state, mut); break;
      case 'generator': body = this._renderGenerator(o, state, mut); break;
      case 'function': body = this._renderFunction(o, state, arrows); break;
      case 'class': body = this._renderClass(o, state); break;
      case 'range':
        body = `<div class="simple-obj">${esc(o.extra?.repr || 'range')}</div>`;
        break;
      default:
        body = this._renderInstanceCard(o, state, mut, arrows);
        break;
    }

    return `
      <div class="heap-card kind-${esc(o.kind)} view-${esc(view)} ${isNew ? 'is-new' : ''} ${mut ? 'is-mutated' : ''} ${isDead ? 'is-dead' : ''} ${rc >= 2 ? 'is-shared' : ''}"
           data-obj-id="${o.id}">
        <div class="heap-card-head" data-card-obj-id="${o.id}" title="누르면 이 객체가 언제 바뀌었는지 볼 수 있어요">
          <div class="head-left">
            <span class="obj-kind-badge">${esc(kindLabel)}</span>
            <span class="obj-id">#${o.id}</span>
            ${badges.join('')}
          </div>
          ${toggleHtml}
        </div>
        <div class="heap-card-body">${body}</div>
      </div>
    `;
  }

  _renderBars(o, state, mut) {
    const items = o.items || [];
    const shown = items.length > 40 ? items.slice(0, 40) : items;
    const nums = shown.map((v) => (typeof v === 'bigint' ? Number(v) : (typeof v === 'number' ? v : 0)));
    const maxAbs = Math.max(1, ...nums.map((x) => Math.abs(x)));
    const bars = shown.map((v, i) => {
      const n = nums[i];
      const pct = Math.max(6, Math.round((Math.abs(n) / maxAbs) * 100));
      const isChg = mut && mut.indices.has(i);
      const valTxt = formatTraceRef(v, state);
      return `
        <div class="bar-col ${isChg ? 'is-changed' : ''}">
          <span class="bar-val">${esc(valTxt)}</span>
          <div class="bar-track">
            <div class="bar-fill ${n < 0 ? 'is-neg' : ''}" style="height:${pct}%"></div>
          </div>
          <span class="bar-idx">${i}</span>
        </div>
      `;
    }).join('');
    const tailNote = items.length > 40 ? `<div class="trunc-note">… 외 ${items.length - 40}개 생략</div>` : '';
    return `<div class="bars-wrap">${bars}</div>${tailNote}`;
  }

  _renderGrid(o, state, mut, arrows) {
    const rows = o.items || [];
    const sharedRows = findSharedSubRows(o, state);
    const hasShared = sharedRows.size > 0;
    const maxCols = Math.max(1, ...rows.map((r) => {
      const ro = isHeapRef(r) ? state.objects.get(r.ref) : null;
      return ro && ro.items ? ro.items.length : 0;
    }));

    const warn = hasShared
      ? `<div class="shallow-warn">⚠️ 같은 행 객체 공유! (${Array.from(sharedRows.keys()).map((id) => `#${id}`).join(', ')}) 한 칸을 고치면 공유된 행이 함께 바뀌어요.</div>`
      : '';

    const colHeader = `<tr><th class="g-corner"></th>${Array.from({ length: maxCols }, (_, c) => `<th>${c}</th>`).join('')}</tr>`;
    const bodyRows = rows.map((r, ri) => {
      const ro = isHeapRef(r) ? state.objects.get(r.ref) : null;
      const shIdx = ro ? (sharedRows.get(ro.id) || 0) : 0;
      const rowMut = ro && mut && mut.indices.has(ri);
      const rowSubMut = ro && diffHasObj(this.lastDiff, ro.id);
      const cells = (ro && ro.items ? ro.items : []).map((cv, ci) => {
        const cm = this.lastDiff && ro && this.lastDiff.mutatedObjects.get(ro.id);
        const cChg = cm && cm.indices.has(ci);
        return `<td class="${cChg ? 'cell-changed' : ''}">${esc(fmtInline(cv, state).text)}</td>`;
      }).join('');
      return `
        <tr class="${shIdx ? `shared-row-${shIdx}` : ''} ${rowMut || rowSubMut ? 'row-touched' : ''}">
          <th class="g-rh">${ri} ${ro ? `<span class="g-rid">#${ro.id}</span>` : ''}</th>
          ${cells}
        </tr>
      `;
    }).join('');
    void arrows;
    return `${warn}<div class="grid-scroll"><table class="matrix-grid"><thead>${colHeader}</thead><tbody>${bodyRows}</tbody></table></div>`;
  }

  _renderGraph(o, state, visitedSet, queueSet) {
    const keys = o.order.map((kr) => String(o.entries.get(kr).key));
    const W = 280;
    const H = 210;
    const coords = this.planner.getGraphNodeCoords(o.id, keys, W, H);
    const edges = [];
    for (const kr of o.order) {
      const e = o.entries.get(kr);
      const u = String(e.key);
      const target = isHeapRef(e.value) ? state.objects.get(e.value.ref) : null;
      if (!target) continue;
      const nbrs = target.kind === 'set'
        ? target.order.map((mk) => String(target.members.get(mk)))
        : (target.items || []).map((x) => String(x));
      for (const v of nbrs) {
        if (!coords.has(v)) continue;
        edges.push([u, v]);
      }
    }

    const edgeSvg = edges.map(([u, v]) => {
      const p1 = coords.get(u);
      const p2 = coords.get(v);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const r = 17;
      const x1 = p1.x + (dx / len) * r;
      const y1 = p1.y + (dy / len) * r;
      const x2 = p2.x - (dx / len) * (r + 4);
      const y2 = p2.y - (dy / len) * (r + 4);
      const active = visitedSet.has(u) && (visitedSet.has(v) || queueSet.has(v));
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="g-edge ${active ? 'is-active' : ''}" marker-end="url(#g-arr-${o.id})" />`;
    }).join('');

    const nodeSvg = keys.map((k) => {
      const p = coords.get(k);
      const isQ = queueSet.has(k);
      const isV = visitedSet.has(k);
      const stCls = isQ ? 'is-queued' : (isV ? 'is-visited' : '');
      return `
        <g class="g-node ${stCls}" transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
          <circle r="17" />
          <text dy="4.5" text-anchor="middle">${esc(k.length > 3 ? k.slice(0, 3) : k)}</text>
        </g>
      `;
    }).join('');

    const legend = (visitedSet.size > 0 || queueSet.size > 0)
      ? `<div class="graph-legend"><span class="gl-dot gl-v"></span>방문함 <span class="gl-dot gl-q"></span>큐 대기</div>`
      : '';

    return `
      <svg class="graph-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <defs>
          <marker id="g-arr-${o.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#7B8794" />
          </marker>
        </defs>
        ${edgeSvg}
        ${nodeSvg}
      </svg>
      ${legend}
    `;
  }

  _renderQueue(o, state, mut, arrows) {
    const items = o.items || [];
    const cells = items.map((v, i) => {
      const isChg = mut && mut.indices.has(i);
      const info = fmtInline(v, state);
      return `<div class="q-cell ${isChg ? 'cell-changed' : ''}"><span class="q-val ${info.cls}">${esc(info.text)}</span></div>`;
    }).join('');
    void arrows;
    return `
      <div class="queue-wrap">
        <span class="q-end">← 앞</span>
        <div class="q-tube">${cells || '<span class="q-empty">비어 있음</span>'}</div>
        <span class="q-end">뒤 →</span>
      </div>
    `;
  }

  _renderStackList(o, state, mut, arrows) {
    const items = o.items || [];
    const rows = items.slice().reverse().map((v, ri) => {
      const i = items.length - 1 - ri;
      const isChg = mut && mut.indices.has(i);
      const info = fmtInline(v, state);
      return `<div class="st-cell ${isChg ? 'cell-changed' : ''}"><span class="st-idx">[${i}]</span><span class="${info.cls}">${esc(info.text)}</span>${ri === 0 ? '<span class="st-top">TOP</span>' : ''}</div>`;
    }).join('');
    void arrows;
    return `<div class="stack-view">${rows || '<div class="q-empty">비어 있음</div>'}</div>`;
  }

  _renderArray(o, state, mut, arrows) {
    const items = o.items || [];
    if (items.length === 0) return `<div class="q-empty">비어 있음</div>`;
    // Summarize massive arrays cleanly
    let idxs = [];
    if (items.length <= 28) {
      for (let i = 0; i < items.length; i++) idxs.push(i);
    } else {
      for (let i = 0; i < 16; i++) idxs.push(i);
      idxs.push(-1);
      if (mut) {
        for (const mi of mut.indices) {
          if (mi >= 16 && mi < items.length - 6 && !idxs.includes(mi)) idxs.push(mi);
        }
      }
      for (let i = items.length - 6; i < items.length; i++) idxs.push(i);
    }

    const cells = idxs.map((i) => {
      if (i === -1) return `<div class="arr-gap">… ${items.length - 22}개 생략 …</div>`;
      const v = items[i];
      const isChg = mut && mut.indices.has(i);
      if (isHeapRef(v)) {
        const pid = `o${o.id}:${i}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${v.ref}"], .nl-node[data-obj-id="${v.ref}"]`, kind: isChg ? 'active' : 'normal' });
        return `<div class="arr-cell ${isChg ? 'cell-changed' : ''}"><span class="arr-idx">${i}</span><span class="arr-ref">#${v.ref}</span><span class="port-dot" data-port-from="${esc(pid)}"></span></div>`;
      }
      const info = fmtInline(v, state);
      return `<div class="arr-cell ${isChg ? 'cell-changed' : ''}"><span class="arr-idx">${i}</span><span class="arr-val ${info.cls}">${esc(info.text)}</span></div>`;
    }).join('');
    return `<div class="arr-wrap">${cells}</div>`;
  }

  _renderDict(o, state, mut, arrows) {
    if (!o.entries || o.entries.size === 0) return `<div class="q-empty">비어 있음</div>`;
    const order = o.order.slice(0, 28);
    const rows = order.map((kr) => {
      const e = o.entries.get(kr);
      const isChg = mut && mut.keys.has(kr);
      const kt = fmtInline(e.key, state);
      let vh = '';
      if (isHeapRef(e.value)) {
        const pid = `d${o.id}:${kr}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${e.value.ref}"], .nl-node[data-obj-id="${e.value.ref}"]`, kind: isChg ? 'active' : 'normal' });
        vh = `<span class="ref-chip">#${e.value.ref}</span><span class="port-dot" data-port-from="${esc(pid)}"></span>`;
      } else {
        const vt = fmtInline(e.value, state);
        vh = `<span class="${vt.cls}">${esc(vt.text)}</span>`;
      }
      return `<div class="dict-row ${isChg ? 'cell-changed' : ''}"><span class="d-key ${kt.cls}">${esc(kt.text)}</span><span class="d-sep">→</span><span class="d-val">${vh}</span></div>`;
    }).join('');
    const more = o.order.length > 28 ? `<div class="trunc-note">… 외 ${o.order.length - 28}개 키</div>` : '';
    return `<div class="dict-wrap">${rows}</div>${more}`;
  }

  _renderSet(o, state, mut) {
    if (!o.members || o.members.size === 0) return `<div class="q-empty">비어 있음</div>`;
    const pills = o.order.slice(0, 32).map((kr) => {
      const v = o.members.get(kr);
      const isChg = mut && mut.keys.has(kr);
      return `<span class="set-pill ${isChg ? 'cell-changed' : ''}">${esc(fmtInline(v, state).text)}</span>`;
    }).join('');
    const more = o.order.length > 32 ? `<span class="trunc-note">+${o.order.length - 32}</span>` : '';
    return `<div class="set-wrap">${pills}${more}</div>`;
  }

  _renderGenerator(o, state) {
    const st = o.meta?.state || 'created';
    const labels = {
      created: { text: '시작 대기', cls: 'gs-created' },
      running: { text: '실행 중', cls: 'gs-running' },
      suspended: { text: '일시정지 (yield)', cls: 'gs-paused' },
      exhausted: { text: '종료됨', cls: 'gs-done' },
    };
    const info = labels[st] || labels.created;
    const yielded = (o.meta?.yielded || []).slice(-12);
    const chips = yielded.map((y) => `<span class="gen-y">${esc(fmtInline(y, state).text)}</span>`).join('');
    return `
      <div class="gen-wrap">
        <div class="gen-status-row">
          <span class="gen-name">${esc(o.meta?.name || 'generator')}()</span>
          <span class="gen-state ${info.cls}">${info.text}</span>
        </div>
        ${o.meta?.line ? `<div class="gen-line">멈춘 위치: ${o.meta.line}번째 줄</div>` : ''}
        <div class="gen-yields">내보낸 값: ${chips || '<span class="q-empty">아직 없음</span>'}</div>
      </div>
    `;
  }

  _renderFunction(o, state, arrows) {
    const params = (o.extra?.params || []).join(', ');
    const defs = o.extra?.defaults || [];
    const closures = o.extra?.closures || [];
    let defHtml = '';
    if (defs.length > 0) {
      const dRows = defs.map((d, i) => {
        if (isHeapRef(d)) {
          const pid = `fn${o.id}:d${i}`;
          arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${d.ref}"], .nl-node[data-obj-id="${d.ref}"]`, kind: 'shared' });
          return `<span class="fn-def-chip">기본값 #${d.ref}<span class="port-dot" data-port-from="${esc(pid)}"></span></span>`;
        }
        return `<span class="fn-def-chip">${esc(fmtInline(d, state).text)}</span>`;
      }).join('');
      defHtml = `<div class="fn-meta"><span class="fn-lbl">기본값:</span> ${dRows}</div>`;
    }
    let clHtml = '';
    if (closures.length > 0) {
      const cRows = closures.map((cl, i) => {
        const pid = `fn${o.id}:c${i}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-cell-id="${cl.cellId}"]`, kind: 'cell' });
        return `<span class="fn-cell-chip">${esc(cl.name)} → c${cl.cellId}<span class="port-dot port-cell" data-port-from="${esc(pid)}"></span></span>`;
      }).join('');
      clHtml = `<div class="fn-meta"><span class="fn-lbl">클로저:</span> ${cRows}</div>`;
    }
    return `
      <div class="fn-wrap">
        <div class="fn-sig">def <strong>${esc(o.extra?.name || 'fn')}</strong>(${esc(params)})</div>
        ${defHtml}
        ${clHtml}
      </div>
    `;
  }

  _renderClass(o) {
    const bases = (o.extra?.bases || []).filter((b) => b !== 'object');
    return `<div class="simple-obj">class <strong>${esc(o.extra?.name || '')}</strong>${bases.length ? `(${esc(bases.join(', '))})` : ''}</div>`;
  }

  _renderInstanceCard(o, state, mut, arrows) {
    if (!o.attrs || o.attrs.size === 0) return `<div class="q-empty">속성 없음</div>`;
    const rows = o.attrOrder.map((k) => {
      const v = o.attrs.get(k);
      const isChg = mut && mut.attrs.has(k);
      let vh = '';
      if (isHeapRef(v)) {
        const pid = `inst${o.id}:${k}`;
        arrows.push({ from: `[data-port-from="${CSS.escape(pid)}"]`, to: `.heap-card[data-obj-id="${v.ref}"], .nl-node[data-obj-id="${v.ref}"]`, kind: isChg ? 'active' : 'normal' });
        vh = `<span class="ref-chip">#${v.ref}</span><span class="port-dot" data-port-from="${esc(pid)}"></span>`;
      } else {
        const vt = fmtInline(v, state);
        vh = `<span class="${vt.cls}">${esc(vt.text)}</span>`;
      }
      return `<div class="dict-row ${isChg ? 'cell-changed' : ''}"><span class="d-key">.${esc(k)}</span><span class="d-sep">=</span><span class="d-val">${vh}</span></div>`;
    }).join('');
    return `<div class="dict-wrap">${rows}</div>`;
  }

  _renderNodeCluster(cluster, state, diff, refCounts, arrows) {
    const { key, detectedKind, mode, nodeIds, infoMap } = cluster;
    void arrows;
    // Collect active variable pointers to these nodes!
    const ptrLabels = new Map(); // nodeId -> string[]
    const addPtr = (name, val) => {
      if (isHeapRef(val) && infoMap.has(val.ref)) {
        let arr = ptrLabels.get(val.ref);
        if (!arr) { arr = []; ptrLabels.set(val.ref, arr); }
        arr.push(name);
      }
    };
    for (const [k, v] of state.globals.entries()) addPtr(k, v);
    if (state.frameStack.length > 0) {
      const top = state.frames.get(state.frameStack[state.frameStack.length - 1]);
      if (top) for (const [k, v] of top.locals.entries()) addPtr(k, v);
    }

    // Use stable precomputed coordinates!
    const isTree = mode === 'tree';
    const rawCoords = nodeIds.map((id, i) => {
      const p = this.planner.nodePos.get(id);
      if (p) return { id, rx: p.x, ry: p.y };
      return { id, rx: i, ry: 0 };
    });

    const minX = Math.min(...rawCoords.map((p) => p.rx));
    const maxX = Math.max(...rawCoords.map((p) => p.rx));
    const minY = Math.min(...rawCoords.map((p) => p.ry));
    const maxY = Math.max(...rawCoords.map((p) => p.ry));

    const nodeW = isTree ? 52 : 76;
    const nodeH = isTree ? 40 : 40;
    const stepX = isTree ? 64 : 112;
    const stepY = isTree ? 72 : 56;
    const padX = 48;
    const padTop = 44;
    const padBot = 30;

    const pos = new Map();
    if (isTree) {
      for (const p of rawCoords) {
        pos.set(p.id, {
          x: padX + (p.rx - minX) * stepX + nodeW / 2,
          y: padTop + (p.ry - minY) * stepY + nodeH / 2,
        });
      }
    } else {
      // Linked list horizontal stable slots (by node creation order!)
      rawCoords.forEach((p, i) => {
        pos.set(p.id, {
          x: padX + i * stepX + nodeW / 2,
          y: padTop + nodeH / 2 + 6,
        });
      });
    }

    const svgW = Math.max(260, padX * 2 + (isTree ? (maxX - minX) * stepX + nodeW : (rawCoords.length - 1) * stepX + nodeW + 30));
    const svgH = Math.max(115, padTop + padBot + (isTree ? (maxY - minY) * stepY + nodeH : nodeH + 14));

    const edgesSvg = [];
    for (const id of nodeIds) {
      const info = infoMap.get(id);
      const from = pos.get(id);
      const mut = diff && diff.mutatedObjects.get(id);
      for (const e of info.edges) {
        if (e.targetId === null || !pos.has(e.targetId)) continue;
        const to = pos.get(e.targetId);
        const isChg = mut && mut.attrs.has(e.label);
        if (isTree) {
          edgesSvg.push(`<line x1="${from.x}" y1="${from.y + nodeH / 2 - 4}" x2="${to.x}" y2="${to.y - nodeH / 2}" class="nl-edge ${isChg ? 'is-changed' : ''}" marker-end="url(#nl-arr-${key})" />`);
        } else {
          // Curved arrow if jumping over nodes or pointing backward (linked list reversal!)
          const backward = to.x < from.x;
          const dist = Math.abs(to.x - from.x);
          if (backward || dist > stepX + 10) {
            const arc = backward ? 36 : -32;
            const mx = (from.x + to.x) / 2;
            const sy = backward ? from.y + nodeH / 2 : from.y - nodeH / 2;
            const ey = backward ? to.y + nodeH / 2 + 2 : to.y - nodeH / 2 - 2;
            edgesSvg.push(`<path d="M ${from.x} ${sy} Q ${mx} ${sy + arc} ${to.x} ${ey}" class="nl-edge ${backward ? 'is-back' : ''} ${isChg ? 'is-changed' : ''}" fill="none" marker-end="url(#nl-arr-${key})" />`);
          } else {
            edgesSvg.push(`<line x1="${from.x + nodeW / 2 - 2}" y1="${from.y}" x2="${to.x - nodeW / 2 - 3}" y2="${to.y}" class="nl-edge ${isChg ? 'is-changed' : ''}" marker-end="url(#nl-arr-${key})" />`);
          }
        }
      }
    }

    const nodesSvg = nodeIds.map((id) => {
      const info = infoMap.get(id);
      const p = pos.get(id);
      const valText = info.valAttr ? formatTraceRef(info.valAttr.value, state) : `#${id}`;
      const isNew = diff && diff.newObjects.has(id);
      const mut = diff && diff.mutatedObjects.has(id);
      const ptrs = ptrLabels.get(id) || [];
      const ptrSvg = ptrs.length
        ? `<g transform="translate(${p.x}, ${p.y - nodeH / 2 - 12})">
             <text class="nl-ptr-text" text-anchor="middle">${esc(ptrs.slice(0, 3).join(', '))}</text>
             <line x1="0" y1="3" x2="0" y2="10" class="nl-ptr-line" />
           </g>`
        : '';
      const cls = `nl-node ${isNew ? 'is-new' : ''} ${mut ? 'is-changed' : ''}`;
      if (isTree) {
        return `${ptrSvg}
          <g class="${cls}" transform="translate(${p.x}, ${p.y})" data-obj-id="${id}">
            <circle r="20" />
            <text class="nl-val" dy="4.5" text-anchor="middle">${esc(valText)}</text>
            <text class="nl-id" dy="30" text-anchor="middle">#${id}</text>
          </g>`;
      }
      return `${ptrSvg}
        <g class="${cls}" transform="translate(${p.x - nodeW / 2}, ${p.y - nodeH / 2})" data-obj-id="${id}">
          <rect width="${nodeW}" height="${nodeH}" rx="8" />
          <line x1="${nodeW - 22}" y1="0" x2="${nodeW - 22}" y2="${nodeH}" class="nl-div" />
          <text class="nl-val" x="${(nodeW - 22) / 2}" y="${nodeH / 2 + 4.5}" text-anchor="middle">${esc(valText)}</text>
          <circle cx="${nodeW - 11}" cy="${nodeH / 2}" r="3.5" class="nl-dot" />
          <text class="nl-id" x="${nodeW / 2}" y="${nodeH + 12}" text-anchor="middle">#${id}</text>
        </g>`;
    }).join('');

    const title = isTree ? '트리 (자동 인식)' : '연결 리스트 (자동 인식)';
    const opts = [
      { id: detectedKind, label: detectedKind === 'tree' ? '트리' : '연결 리스트' },
      { id: 'card', label: '객체 카드' },
    ];
    const pills = opts.map((opt) =>
      `<button type="button" class="view-pill ${mode === opt.id ? 'is-on' : ''}" data-view-key="${esc(key)}" data-view-toggle="${opt.id}">${opt.label}</button>`
    ).join('');

    void refCounts;
    return `
      <div class="heap-card kind-cluster">
        <div class="heap-card-head">
          <div class="head-left">
            <span class="obj-kind-badge badge-struct">${title}</span>
            <span class="obj-id">노드 ${nodeIds.length}개</span>
          </div>
          <div class="view-pills">${pills}</div>
        </div>
        <div class="cluster-scroll">
          <svg class="cluster-svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}">
            <defs>
              <marker id="nl-arr-${key}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#475569" />
              </marker>
            </defs>
            ${edgesSvg.join('')}
            ${nodesSvg}
          </svg>
        </div>
      </div>
    `;
  }

  _clearArrows() {
    this.svg.querySelectorAll('path.ptr-arrow').forEach((p) => p.remove());
  }

  _drawArrows() {
    this._clearArrows();
    const arrows = this._pendingArrows || [];
    if (arrows.length === 0) return;

    const base = this.canvas.getBoundingClientRect();
    const inv = this.zoom > 0 ? 1 / this.zoom : 1;
    const w = this.canvas.scrollWidth;
    const h = this.canvas.scrollHeight;
    this.svg.setAttribute('width', String(w));
    this.svg.setAttribute('height', String(h));
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const frag = document.createDocumentFragment();
    for (const a of arrows) {
      let fromEl, toEl;
      try {
        fromEl = this.canvas.querySelector(a.from);
        toEl = this.canvas.querySelector(a.to);
      } catch {
        continue;
      }
      if (!fromEl || !toEl) continue;
      const fr = fromEl.getBoundingClientRect();
      const tr = toEl.getBoundingClientRect();
      // Skip cross-column arrows when stacked vertically on narrow mobile viewports
      const stacked = this.viewport.clientWidth <= 560;
      if (stacked) continue;
      const x1 = (fr.left + fr.width / 2 - base.left) * inv;
      const y1 = (fr.top + fr.height / 2 - base.top) * inv;
      const x2 = (tr.left - base.left) * inv;
      const y2 = (tr.top + Math.min(20, tr.height / 2) - base.top) * inv;
      if (Math.hypot(x2 - x1, y2 - y1) < 8) continue;

      const dx = x2 - x1;
      let d;
      if (dx >= 18) {
        const cp = Math.max(36, Math.min(130, dx * 0.45));
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + cp).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - cp).toFixed(1)} ${y2.toFixed(1)}, ${(x2 - 3).toFixed(1)} ${y2.toFixed(1)}`;
      } else {
        // Target is to the left or almost directly above/below — route gracefully via outer arch
        const tx = (tr.left + tr.width / 2 - base.left) * inv;
        const ty = (tr.top - base.top) * inv;
        const my = (y1 + ty) / 2;
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + 26).toFixed(1)} ${my.toFixed(1)}, ${tx.toFixed(1)} ${my.toFixed(1)}, ${tx.toFixed(1)} ${(ty - 3).toFixed(1)}`;
      }

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', `ptr-arrow kind-${a.kind}`);
      path.setAttribute('marker-end', `url(#arr-${a.kind})`);
      frag.appendChild(path);
    }
    this.svg.appendChild(frag);
  }
}

function diffHasObj(diff, id) {
  return !!(diff && diff.mutatedObjects && diff.mutatedObjects.has(id));
}

exports.MemoryDiagram = MemoryDiagram;

    },
    // [18] src/ui/detect.js
    18: function (exports, __req) {
// Automatic data structure recognizer for heap objects & node graphs

const NEXT_ATTRS = ['next', 'nxt', 'link', '_next'];
const LEFT_ATTRS = ['left', 'l', '_left'];
const RIGHT_ATTRS = ['right', 'r', '_right'];
const VAL_ATTRS = ['val', 'value', 'data', 'key', 'item', 'name'];

function isNumericVal(v) {
  return (typeof v === 'bigint') || (typeof v === 'number' && Number.isFinite(v));
}

function isPrimitive(v) {
  return v === null || typeof v === 'boolean' || typeof v === 'bigint' || typeof v === 'number' || typeof v === 'string';
}

function getNodeValueAttr(obj) {
  if (!obj || !obj.attrs) return null;
  for (const k of VAL_ATTRS) {
    if (obj.attrs.has(k)) return { key: k, value: obj.attrs.get(k) };
  }
  for (const k of obj.attrOrder || []) {
    const v = obj.attrs.get(k);
    if (isPrimitive(v)) return { key: k, value: v };
  }
  return null;
}

function detectObjectView(obj, state) {
  if (!obj) return 'card';
  if (obj.kind === 'deque') return 'queue';
  if (obj.kind === 'generator') return 'generator';
  if (obj.kind === 'function') return 'function';
  if (obj.kind === 'class') return 'class';
  if (obj.kind === 'set' || obj.kind === 'frozenset') return 'set';
  if (obj.kind === 'range') return 'range';

  if (obj.kind === 'list') {
    const items = obj.items || [];
    if (items.length >= 2 && items.length <= 64) {
      // Check 2D list (matrix/grid)
      const allLists = items.every((x) => {
        if (!x || x.ref === undefined) return false;
        const inner = state.objects.get(x.ref);
        return inner && inner.kind === 'list' && inner.items.length <= 24;
      });
      if (allLists) {
        const innerPrim = items.every((x) => {
          const inner = state.objects.get(x.ref);
          return inner.items.every((c) => isPrimitive(c));
        });
        if (innerPrim && items.length <= 20) return 'grid';
      }
      // Check 1D numeric list (bars)
      if (items.every((x) => isNumericVal(x))) {
        return 'bars';
      }
    }
    return 'array';
  }

  if (obj.kind === 'tuple') return 'array';

  if (obj.kind === 'dict' || obj.kind === 'defaultdict' || obj.kind === 'Counter') {
    // Detect adjacency-list graph dict: >= 2 keys, all values are list/set/tuple of keys (or empty)
    const size = obj.entries ? obj.entries.size : 0;
    if (size >= 2 && size <= 16) {
      const nodeKeySet = new Set();
      let allKeysPrim = true;
      for (const kr of obj.order) {
        const e = obj.entries.get(kr);
        if (!isPrimitive(e.key) || e.key === null) { allKeysPrim = false; break; }
        nodeKeySet.add(String(e.key));
      }
      if (allKeysPrim) {
        let validEdges = 0;
        let allAdjLists = true;
        for (const kr of obj.order) {
          const e = obj.entries.get(kr);
          if (!e.value || e.value.ref === undefined) { allAdjLists = false; break; }
          const target = state.objects.get(e.value.ref);
          if (!target || (target.kind !== 'list' && target.kind !== 'set' && target.kind !== 'tuple')) {
            allAdjLists = false; break;
          }
          const elems = target.kind === 'set'
            ? target.order.map((k) => target.members.get(k))
            : target.items;
          for (const el of elems) {
            if (!isPrimitive(el) || !nodeKeySet.has(String(el))) {
              allAdjLists = false; break;
            }
            validEdges++;
          }
          if (!allAdjLists) break;
        }
        if (allAdjLists && validEdges >= 1) return 'graph';
      }
    }
    return 'dict';
  }

  return 'card';
}

function getViewOptions(obj, detected) {
  if (!obj) return [];
  if (obj.kind === 'list') {
    const opts = [{ id: 'array', label: '배열' }];
    const items = obj.items || [];
    if (items.length >= 2 && items.every((x) => isNumericVal(x))) {
      opts.unshift({ id: 'bars', label: '막대' });
    }
    if (items.length >= 2 && items.every((x) => x && x.ref !== undefined)) {
      opts.unshift({ id: 'grid', label: '격자' });
    }
    opts.push({ id: 'stack', label: '스택' });
    return opts;
  }
  if (obj.kind === 'dict' || obj.kind === 'defaultdict' || obj.kind === 'Counter') {
    if (detected === 'graph') return [{ id: 'graph', label: '그래프' }, { id: 'dict', label: '딕셔너리' }];
    return [{ id: 'dict', label: '딕셔너리' }];
  }
  if (obj.kind === 'deque') {
    return [{ id: 'queue', label: '큐' }, { id: 'array', label: '배열' }];
  }
  return [];
}

/**
 * Inspect all instance objects in state and group pointer-linked instances
 * into Tree or Linked List clusters!
 */
function detectNodeStructures(state, overrideMap = new Map()) {
  const instances = [];
  for (const obj of state.objects.values()) {
    if (obj.kind === 'instance' && obj.attrs && obj.attrs.size > 0) {
      instances.push(obj);
    }
  }
  if (instances.length === 0) return { clusters: [], claimedIds: new Set() };

  // Classify each instance's pointer fields
  const infoMap = new Map();
  for (const obj of instances) {
    const leftKey = LEFT_ATTRS.find((k) => obj.attrs.has(k));
    const rightKey = RIGHT_ATTRS.find((k) => obj.attrs.has(k));
    const nextKey = NEXT_ATTRS.find((k) => obj.attrs.has(k));
    const childrenKey = obj.attrs.has('children') ? 'children' : null;
    const isTreeNode = !!(leftKey || rightKey || childrenKey);
    const isListNode = !isTreeNode && !!nextKey;
    if (isTreeNode || isListNode) {
      infoMap.set(obj.id, {
        obj,
        kind: isTreeNode ? 'tree' : 'linked-list',
        leftKey, rightKey, nextKey, childrenKey,
        valAttr: getNodeValueAttr(obj),
        edges: [], // [{ label, targetId }]
      });
    }
  }

  if (infoMap.size === 0) return { clusters: [], claimedIds: new Set() };

  const refObjId = (v) => (v && v.ref !== undefined && infoMap.has(v.ref) ? v.ref : null);

  for (const info of infoMap.values()) {
    const o = info.obj;
    if (info.kind === 'tree') {
      if (info.leftKey) {
        const t = refObjId(o.attrs.get(info.leftKey));
        info.edges.push({ label: info.leftKey, targetId: t, side: 'L' });
      }
      if (info.rightKey) {
        const t = refObjId(o.attrs.get(info.rightKey));
        info.edges.push({ label: info.rightKey, targetId: t, side: 'R' });
      }
      if (info.childrenKey) {
        const cv = o.attrs.get(info.childrenKey);
        if (cv && cv.ref !== undefined) {
          const listObj = state.objects.get(cv.ref);
          if (listObj && listObj.kind === 'list') {
            listObj.items.forEach((it, idx) => {
              const t = refObjId(it);
              if (t !== null) info.edges.push({ label: `[${idx}]`, targetId: t, side: 'C' });
            });
          }
        }
      }
    } else {
      const t = refObjId(o.attrs.get(info.nextKey));
      info.edges.push({ label: info.nextKey, targetId: t, side: 'N' });
    }
  }

  // Group into connected components (by undirected adjacency among node objects)
  const adj = new Map();
  for (const id of infoMap.keys()) adj.set(id, new Set());
  const inDegree = new Map();
  for (const id of infoMap.keys()) inDegree.set(id, 0);

  for (const info of infoMap.values()) {
    for (const e of info.edges) {
      if (e.targetId !== null) {
        adj.get(info.obj.id).add(e.targetId);
        adj.get(e.targetId).add(info.obj.id);
        inDegree.set(e.targetId, (inDegree.get(e.targetId) || 0) + 1);
      }
    }
  }

  const visited = new Set();
  const clusters = [];
  const claimedIds = new Set();

  for (const info of infoMap.values()) {
    const startId = info.obj.id;
    if (visited.has(startId)) continue;
    const compIds = [];
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const cur = queue.shift();
      compIds.push(cur);
      for (const nxt of adj.get(cur)) {
        if (!visited.has(nxt)) { visited.add(nxt); queue.push(nxt); }
      }
    }
    compIds.sort((a, b) => a - b);
    const detectedKind = compIds.some((id) => infoMap.get(id).kind === 'tree') ? 'tree' : 'linked-list';
    const override = overrideMap.get(`cluster:${compIds[0]}`) || null;
    const mode = override || detectedKind;
    if (mode === 'card') continue;

    // Pick roots (in-degree 0, else smallest id)
    let roots = compIds.filter((id) => (inDegree.get(id) || 0) === 0);
    if (roots.length === 0) roots = [compIds[0]];

    clusters.push({
      key: `cluster:${compIds[0]}`,
      detectedKind,
      mode,
      nodeIds: compIds,
      roots,
      infoMap,
    });
    for (const id of compIds) claimedIds.add(id);
  }

  return { clusters, claimedIds };
}

/**
 * Scan the entire trace once to compute the union of all edges for pointer-linked nodes
 * so trees and linked lists stay pinned to ZERO-JITTER coordinates across time travel!
 */
function collectTraceNodeHints(trace) {
  const nodeParent = new Map(); // childId -> { parentId, side }
  const nodeCreatedOrder = [];
  const seen = new Set();

  for (let i = 0; i < trace.ops.length; i++) {
    const op = trace.ops[i];
    if (op[0] === 9 /* T_OBJ_NEW */ && op[2] === 'instance') {
      if (!seen.has(op[1])) { seen.add(op[1]); nodeCreatedOrder.push(op[1]); }
    } else if (op[0] === 16 /* T_ATTR_SET */) {
      const [, objId, attr, , , newRef] = op;
      if (newRef && newRef.ref !== undefined && seen.has(objId)) {
        if (LEFT_ATTRS.includes(attr) || RIGHT_ATTRS.includes(attr) || NEXT_ATTRS.includes(attr)) {
          if (!nodeParent.has(newRef.ref)) {
            nodeParent.set(newRef.ref, {
              parentId: objId,
              side: LEFT_ATTRS.includes(attr) ? 'L' : (RIGHT_ATTRS.includes(attr) ? 'R' : 'N'),
            });
          }
        }
      }
    }
  }
  return { nodeParent, nodeCreatedOrder };
}

/**
 * Collect shared row references for a 2D list to flag shallow-copy traps (`[[0]*3]*3`)!
 */
function findSharedSubRows(listObj, state) {
  const counts = new Map();
  for (const x of listObj.items) {
    if (x && x.ref !== undefined) {
      counts.set(x.ref, (counts.get(x.ref) || 0) + 1);
    }
  }
  const shared = new Map(); // refId -> colorIdx (1..4)
  let c = 1;
  for (const [refId, cnt] of counts.entries()) {
    if (cnt >= 2) {
      shared.set(refId, ((c - 1) % 4) + 1);
      c++;
    }
  }
  void state;
  return shared;
}

exports.getNodeValueAttr = getNodeValueAttr;
exports.detectObjectView = detectObjectView;
exports.getViewOptions = getViewOptions;
exports.detectNodeStructures = detectNodeStructures;
exports.collectTraceNodeHints = collectTraceNodeHints;
exports.findSharedSubRows = findSharedSubRows;

    },
    // [19] src/ui/layout.js
    19: function (exports, __req) {
// Zero-jitter stable heap object layout planner.
// Objects receive persistent slot indices upon first discovery in the trace
// so stepping forward/backward never makes boxes jump around!

class StableLayoutPlanner {
  constructor() {
    this.heapOrder = []; // stable ordered list of heap objIds
    this.heapSet = new Set();
    this.nodePos = new Map(); // objId -> { gx, gy } grid coordinates for linked-list / tree nodes
    this.cellOrder = []; // stable ordered cellIds
    this.cellSet = new Set();
    this.graphCoords = new Map(); // "objId" -> Map<keyStr, {x, y}>
  }

  reset() {
    this.heapOrder = [];
    this.heapSet.clear();
    this.nodePos.clear();
    this.cellOrder = [];
    this.cellSet.clear();
    this.graphCoords.clear();
  }

  /**
   * Register objects from the trace upfront so even backwards/random seeks
   * preserve identical, rock-solid coordinates!
   */
  preplanFromTrace(trace, nodeHints) {
    this.reset();
    if (!trace) return;

    // Limit scan for massive 100k-step traces that might create thousands of objects
    const limit = Math.min(trace.ops.length, 40000);
    for (let i = 0; i < limit; i++) {
      const op = trace.ops[i];
      if (op[0] === 9 /* T_OBJ_NEW */) {
        const objId = op[1];
        const kind = op[2];
        // Skip internal/unrendered exception instances if unnecessary, keep all visible kinds
        if (!this.heapSet.has(objId)) {
          this.heapSet.add(objId);
          this.heapOrder.push(objId);
        }
        void kind;
      } else if (op[0] === 8 /* T_CELL_SET */ || op[0] === 22 /* T_CELL_BIND */) {
        const cid = op[0] === 8 ? op[1] : op[3];
        if (!this.cellSet.has(cid)) {
          this.cellSet.add(cid);
          this.cellOrder.push(cid);
        }
      }
    }

    // Precompute deterministic tree/list node coordinates from union of edges!
    if (nodeHints && nodeHints.nodeCreatedOrder.length > 0) {
      const { nodeParent, nodeCreatedOrder } = nodeHints;
      const childrenMap = new Map();
      for (const id of nodeCreatedOrder) childrenMap.set(id, { L: null, R: null, N: null });
      for (const [child, info] of nodeParent.entries()) {
        const slot = childrenMap.get(info.parentId);
        if (slot) slot[info.side] = child;
      }

      // Compute clean non-overlapping positions per root
      const roots = nodeCreatedOrder.filter((id) => !nodeParent.has(id));
      let nextX = 0;
      const visited = new Set();

      const layoutTree = (id, depth) => {
        if (id === null || visited.has(id)) return nextX;
        visited.add(id);
        const ch = childrenMap.get(id) || {};
        if (ch.L !== null || ch.R !== null) {
          let lx = null;
          let rx = null;
          if (ch.L !== null) lx = layoutTree(ch.L, depth + 1);
          const myX = lx !== null ? nextX++ : nextX++;
          if (ch.R !== null) rx = layoutTree(ch.R, depth + 1);
          const finalX = (lx !== null && rx !== null) ? (lx + rx) / 2 : myX;
          this.nodePos.set(id, { x: finalX, y: depth });
          return finalX;
        }
        const x = nextX++;
        this.nodePos.set(id, { x, y: depth });
        if (ch.N !== null) layoutTree(ch.N, depth);
        return x;
      };

      for (const r of roots) {
        layoutTree(r, 0);
        nextX += 1;
      }
      for (const id of nodeCreatedOrder) {
        if (!visited.has(id)) layoutTree(id, 0);
      }
    }
  }

  ensureObj(objId) {
    if (!this.heapSet.has(objId)) {
      this.heapSet.add(objId);
      this.heapOrder.push(objId);
    }
    return this.heapOrder.indexOf(objId);
  }

  ensureCell(cellId) {
    if (!this.cellSet.has(cellId)) {
      this.cellSet.add(cellId);
      this.cellOrder.push(cellId);
    }
    return this.cellOrder.indexOf(cellId);
  }

  getGraphNodeCoords(objId, keys, width = 260, height = 210) {
    let map = this.graphCoords.get(objId);
    if (!map) {
      map = new Map();
      this.graphCoords.set(objId, map);
    }
    const sorted = keys.slice();
    const cx = width / 2;
    const cy = height / 2;
    const rx = Math.max(58, width / 2 - 42);
    const ry = Math.max(52, height / 2 - 36);
    const n = sorted.length;
    for (let i = 0; i < n; i++) {
      const k = sorted[i];
      if (!map.has(k)) {
        // Place start node near top-left/top for natural BFS flow
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n);
        map.set(k, {
          x: cx + rx * Math.cos(angle),
          y: cy + ry * Math.sin(angle),
        });
      }
    }
    return map;
  }
}

exports.StableLayoutPlanner = StableLayoutPlanner;

    },
    // [20] src/ui/url_share.js
    20: function (exports, __req) {
// Shareable URL hash encoding/decoding (zero external deps, works on file:// too)

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function encodeCodeSync(code) {
  const utf8 = new TextEncoder().encode(code);
  return 'u_' + toBase64Url(utf8);
}

function decodeCodeSync(token) {
  if (!token) return null;
  if (token.startsWith('u_')) {
    const bytes = fromBase64Url(token.slice(2));
    return new TextDecoder().decode(bytes);
  }
  return null;
}

async function encodeCodeForUrl(code) {
  const utf8 = new TextEncoder().encode(code);
  if (typeof CompressionStream !== 'undefined' && utf8.length > 180) {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(utf8);
      writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      const deflated = new Uint8Array(buf);
      if (deflated.length < utf8.length) {
        return 'z_' + toBase64Url(deflated);
      }
    } catch {
      // fall through to uncompressed base64url
    }
  }
  return 'u_' + toBase64Url(utf8);
}

async function decodeCodeFromUrlHash() {
  const hash = window.location.hash || '';
  const m = hash.match(/(?:^|[#&])code=([^&]+)/);
  if (!m) return null;
  const raw = decodeURIComponent(m[1]);
  try {
    if (raw.startsWith('u_')) {
      return decodeCodeSync(raw);
    }
    if (raw.startsWith('z_') && typeof DecompressionStream !== 'undefined') {
      const bytes = fromBase64Url(raw.slice(2));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new TextDecoder().decode(new Uint8Array(buf));
    }
  } catch {
    return null;
  }
  return null;
}

async function buildShareUrl(code) {
  const encoded = await encodeCodeForUrl(code);
  const url = new URL(window.location.href);
  url.searchParams.delete('demo');
  url.searchParams.delete('verify');
  url.hash = `code=${encoded}`;
  return url.toString();
}

async function copyTextWithFallback(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // file:// often blocks navigator.clipboard; use fallback textarea
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

exports.encodeCodeSync = encodeCodeSync;
exports.decodeCodeSync = decodeCodeSync;
exports.encodeCodeForUrl = encodeCodeForUrl;
exports.decodeCodeFromUrlHash = decodeCodeFromUrlHash;
exports.buildShareUrl = buildShareUrl;
exports.copyTextWithFallback = copyTextWithFallback;

    },
  };
  const __cache = {};
  function __req(id) {
    if (__cache[id]) return __cache[id].exports;
    const mod = { exports: {} };
    __cache[id] = mod;
    __mods[id](mod.exports, __req);
    return mod.exports;
  }
  __req(0);
})();
