// Main UI Controller for "코드가 도는 모습을 보여주는 교실"

import { runAndTrace } from '../py/index.js';
import { formatTraceRef, EV_CALL, EV_RETURN, EV_YIELD, EV_RESUME, EV_EXCEPTION } from '../py/tracer.js';
import { EXAMPLES, findQuizStep } from '../examples.js';
import { createDemoController } from '../demo.js';
import { runVerifyMode } from '../verify.js';
import { CodeEditor } from './editor.js';
import { MemoryDiagram } from './diagram.js';
import { StableLayoutPlanner } from './layout.js';
import { collectTraceNodeHints } from './detect.js';
import { decodeCodeFromUrlHash, buildShareUrl, copyTextWithFallback } from './url_share.js';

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

export async function bootApp() {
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
