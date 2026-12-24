/* 네 번째 책상 — UI Controller, Live Code Editor, Step Replay & Safe Persistence */
(function () {
  'use strict';

  const Engine = window.FourthDeskEngine;
  const WBs = window.FourthDeskWorkbenches;

  // Safe localStorage wrapper (never throws on strict file:// privacy modes)
  const Storage = (function createSafeStorage() {
    const memory = Object.create(null);
    const PREFIX = 'fourth_desk_v1_';
    return {
      get: function (key, fallback) {
        try {
          const raw = window.localStorage.getItem(PREFIX + key);
          return raw === null ? fallback : JSON.parse(raw);
        } catch (_) {
          return key in memory ? memory[key] : fallback;
        }
      },
      set: function (key, val) {
        memory[key] = val;
        try {
          window.localStorage.setItem(PREFIX + key, JSON.stringify(val));
        } catch (_) {}
      }
    };
  })();

  // Persistent app state
  const state = {
    activeId: Storage.get('activeId', 'cafe'),
    theme: Storage.get('theme', 'light'),
    showXray: Storage.get('showXray', true),
    drafts: Storage.get('drafts', {}),
    makerTemplateId: Storage.get('makerTemplateId', WBs.MAKER_TEMPLATES[0].id),
    makerHtmlDrafts: Storage.get('makerHtmlDrafts', {}),
    makerJsDrafts: Storage.get('makerJsDrafts', {}),
    makerActiveTab: 'js', // 'js' | 'html'
    exportedAny: Storage.get('exportedAny', false),
    completedTasks: Storage.get('completedTasks', {}),

    // Runtime-only state
    lastGoodCode: {},
    lastGoodHtml: {},
    currentError: null,
    trace: { steps: [], byLine: {}, loopHits: {} },
    activeStepIdx: -1,
    playTimer: null,
    cursorLine: 1,
    flashLine: null,
    flashTimer: null,
    mountedHandle: null,
    previewStateBag: {},
    runDebounce: null,
    errorDebounce: null,
    revealedHints: {},
    revealedSolutions: {}
  };

  // DOM References
  const dom = {
    deskNav: document.getElementById('desk-nav'),
    btnWhy: document.getElementById('btn-why'),
    btnTheme: document.getElementById('btn-theme'),
    themeLabel: document.getElementById('theme-label'),
    filePill: document.getElementById('file-pill'),
    makerTabs: document.getElementById('maker-tabs'),
    makerBar: document.getElementById('maker-bar'),
    makerTplList: document.getElementById('maker-tpl-list'),
    runStatus: document.getElementById('run-status'),
    btnXray: document.getElementById('btn-xray'),
    btnBridge: document.getElementById('btn-bridge'),
    btnLastGood: document.getElementById('btn-last-good'),
    btnReset: document.getElementById('btn-reset'),
    lineGutter: document.getElementById('line-gutter'),
    lineBackdrop: document.getElementById('line-backdrop'),
    codeHighlight: document.getElementById('code-highlight'),
    codeInput: document.getElementById('code-input'),
    whisperLine: document.getElementById('whisper-line'),
    whisperText: document.getElementById('whisper-text'),
    errorCard: document.getElementById('error-card'),
    errorLineBadge: document.getElementById('error-line-badge'),
    errorTitle: document.getElementById('error-title'),
    errorDesc: document.getElementById('error-desc'),
    errorTip: document.getElementById('error-tip'),
    errorRaw: document.getElementById('error-raw'),
    btnJumpError: document.getElementById('btn-jump-error'),
    btnRevertError: document.getElementById('btn-revert-error'),
    traceMeta: document.getElementById('trace-meta'),
    traceDetail: document.getElementById('trace-detail'),
    traceChips: document.getElementById('trace-chips'),
    btnStepPrev: document.getElementById('btn-step-prev'),
    btnStepPlay: document.getElementById('btn-step-play'),
    btnStepNext: document.getElementById('btn-step-next'),
    conceptTag: document.getElementById('concept-tag'),
    wbTitle: document.getElementById('wb-title'),
    wbIntro: document.getElementById('wb-intro'),
    btnRerun: document.getElementById('btn-rerun'),
    btnExport: document.getElementById('btn-export'),
    frozenBanner: document.getElementById('frozen-banner'),
    previewStage: document.getElementById('preview-stage'),
    tasksProgress: document.getElementById('tasks-progress'),
    tasksList: document.getElementById('tasks-list'),
    deskDoneNote: document.getElementById('desk-done-note'),
    deskDoneText: document.getElementById('desk-done-text'),
    btnDoneExport: document.getElementById('btn-done-export'),
    btnNextDesk: document.getElementById('btn-next-desk'),
    toast: document.getElementById('toast'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerBody: document.getElementById('drawer-body'),
    btnDrawerClose: document.getElementById('btn-drawer-close')
  };

  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom.toast.classList.add('hidden');
    }, 2200);
  }

  function getActiveWorkbench() {
    return WBs.getById(state.activeId);
  }

  function getMakerTemplate(id) {
    return WBs.MAKER_TEMPLATES.find(function (t) { return t.id === id; }) || WBs.MAKER_TEMPLATES[0];
  }

  function getWorkbenchJs(wb) {
    if (wb.isMaker) {
      const tpl = getMakerTemplate(state.makerTemplateId);
      return state.makerJsDrafts[tpl.id] != null ? state.makerJsDrafts[tpl.id] : tpl.js;
    }
    return state.drafts[wb.id] != null ? state.drafts[wb.id] : wb.starterCode;
  }

  function setWorkbenchJs(wb, code) {
    if (wb.isMaker) {
      state.makerJsDrafts[state.makerTemplateId] = code;
      Storage.set('makerJsDrafts', state.makerJsDrafts);
    } else {
      state.drafts[wb.id] = code;
      Storage.set('drafts', state.drafts);
    }
  }

  function getMakerHtml() {
    const tpl = getMakerTemplate(state.makerTemplateId);
    return state.makerHtmlDrafts[tpl.id] != null ? state.makerHtmlDrafts[tpl.id] : tpl.html;
  }

  function setMakerHtml(html) {
    state.makerHtmlDrafts[state.makerTemplateId] = html;
    Storage.set('makerHtmlDrafts', state.makerHtmlDrafts);
  }

  function isEditingHtml() {
    return getActiveWorkbench().isMaker && state.makerActiveTab === 'html';
  }

  function getEditorText() {
    const wb = getActiveWorkbench();
    return isEditingHtml() ? getMakerHtml() : getWorkbenchJs(wb);
  }

  // Simple clean HTML highlighter for Workbench 6's HTML tab
  function highlightHtmlCode(src) {
    const esc = function (s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    const out = src.replace(/(<!--[\s\S]*?-->)|(<\/?[a-zA-Z0-9-]+)([\s\S]*?)(\/?>)/g, function (match, comment, openTag, attrs, close) {
      if (comment) return '<span class="tok-com">' + esc(comment) + '</span>';
      const coloredAttrs = attrs.replace(/([a-zA-Z0-9-]+)(\s*=\s*)("[^"]*"|'[^']*')/g, function (_m, k, eq, v) {
        return '<span class="tok-attr">' + esc(k) + '</span>' + esc(eq) + '<span class="tok-str">' + esc(v) + '</span>';
      });
      return '<span class="tok-tag">' + esc(openTag) + '</span>' + coloredAttrs + '<span class="tok-tag">' + esc(close) + '</span>';
    });
    const lines = out.split('\n');
    if (lines.length > 0 && lines[lines.length - 1] === '') lines[lines.length - 1] = ' ';
    return lines.join('\n');
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    dom.themeLabel.textContent = state.theme === 'dark' ? '낮 모드' : '밤 모드';
    Storage.set('theme', state.theme);
  }

  function renderNav() {
    dom.deskNav.innerHTML = WBs.WORKBENCHES.map(function (wb) {
      const doneCount = wb.tasks.filter(function (t) { return Boolean(state.completedTasks[t.id]); }).length;
      const dotCls = doneCount === wb.tasks.length ? 'is-done' : doneCount > 0 ? 'is-partial' : '';
      const activeCls = wb.id === state.activeId ? ' is-active' : '';
      return '<button type="button" class="desk-tab' + activeCls + '" data-wb="' + wb.id + '">' +
        '<span class="desk-dot ' + dotCls + '"></span>' +
        '<span>' + wb.shortTitle + '</span>' +
        '</button>';
    }).join('');
  }

  function renderMakerControls(wb) {
    const show = Boolean(wb.isMaker);
    dom.makerTabs.classList.toggle('hidden', !show);
    dom.makerBar.classList.toggle('hidden', !show);
    dom.filePill.classList.toggle('hidden', show);

    if (!show) {
      dom.filePill.textContent = wb.fileName;
      return;
    }

    dom.makerTabs.querySelectorAll('.seg-btn').forEach(function (btn) {
      const active = btn.getAttribute('data-tab') === state.makerActiveTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    dom.makerTplList.innerHTML = WBs.MAKER_TEMPLATES.map(function (tpl) {
      const active = tpl.id === state.makerTemplateId ? ' is-active' : '';
      return '<button type="button" class="tpl-chip' + active + '" data-tpl="' + tpl.id + '">' + tpl.label + '</button>';
    }).join('');
  }

  function syncEditorScroll() {
    const st = dom.codeInput.scrollTop;
    const sl = dom.codeInput.scrollLeft;
    dom.lineGutter.scrollTop = st;
    dom.codeHighlight.style.transform = 'translate3d(' + (-sl) + 'px,' + (-st) + 'px,0)';
    dom.lineBackdrop.style.transform = 'translate3d(0,' + (-st) + 'px,0)';
  }

  function renderEditorLayers() {
    const text = dom.codeInput.value;
    const lineCount = text.split('\n').length;
    const editingHtml = isEditingHtml();

    // 1. Highlight + Inline X-Ray Pills
    if (editingHtml) {
      dom.codeHighlight.innerHTML = highlightHtmlCode(text);
    } else {
      const xrayMap = state.activeStepIdx >= 0 && state.trace.steps[state.activeStepIdx]
        ? (function () {
            const m = {};
            const s = state.trace.steps[state.activeStepIdx];
            m[s.line] = { kind: s.kind, text: '지금 실행: ' + s.text };
            return m;
          })()
        : state.trace.byLine;
      dom.codeHighlight.innerHTML = Engine.highlightCode(text, xrayMap, state.showXray && !state.currentError);
    }

    // 2. Line Numbers Gutter
    const errLine = !editingHtml && state.currentError ? state.currentError.line : null;
    const ranLines = !editingHtml && !state.currentError ? state.trace.byLine : {};
    let gutterHtml = '';
    for (let ln = 1; ln <= lineCount; ln++) {
      let cls = 'gutter-num';
      if (ln === errLine) cls += ' is-error';
      else if (ranLines[ln]) cls += ' is-ran';
      if (ln === state.cursorLine) cls += ' is-cursor';
      gutterHtml += '<div class="' + cls + '">' + ln + '</div>';
    }
    dom.lineGutter.innerHTML = gutterHtml;

    // 3. Backdrop Highlight Bands
    const PAD_Y = 16;
    const LH = 27;
    let bands = '';
    if (state.cursorLine >= 1 && state.cursorLine <= lineCount) {
      bands += '<div class="backdrop-band is-cursor" style="top:' + (PAD_Y + (state.cursorLine - 1) * LH) + 'px"></div>';
    }
    if (!editingHtml && errLine && errLine <= lineCount) {
      bands += '<div class="backdrop-band is-error" style="top:' + (PAD_Y + (errLine - 1) * LH) + 'px"></div>';
    }
    if (!editingHtml && state.activeStepIdx >= 0 && state.trace.steps[state.activeStepIdx]) {
      const stepLine = state.trace.steps[state.activeStepIdx].line;
      if (stepLine >= 1 && stepLine <= lineCount) {
        bands += '<div class="backdrop-band is-step" style="top:' + (PAD_Y + (stepLine - 1) * LH) + 'px"></div>';
      }
    }
    if (state.flashLine && state.flashLine <= lineCount) {
      bands += '<div class="backdrop-band is-flash" style="top:' + (PAD_Y + (state.flashLine - 1) * LH) + 'px"></div>';
    }
    dom.lineBackdrop.innerHTML = bands;

    syncEditorScroll();
  }

  function updateCursorWhisper() {
    const text = dom.codeInput.value;
    const pos = dom.codeInput.selectionStart || 0;
    const lineNum = text.slice(0, pos).split('\n').length;
    const changed = lineNum !== state.cursorLine;
    state.cursorLine = lineNum;

    dom.whisperLine.textContent = lineNum + '번 줄';
    if (isEditingHtml()) {
      const raw = (text.split('\n')[lineNum - 1] || '').trim();
      if (!raw) dom.whisperText.textContent = '화면을 읽기 편하게 비워 둔 줄이에요.';
      else if (raw.indexOf('<button') !== -1) dom.whisperText.textContent = '사용자가 누를 수 있는 버튼을 화면에 그려요.';
      else if (raw.indexOf('<input') !== -1) dom.whisperText.textContent = '글자나 날짜를 입력받는 칸이에요. id 이름으로 JS와 연결돼요.';
      else if (raw.indexOf('<ul') !== -1 || raw.indexOf('<li') !== -1) dom.whisperText.textContent = '여러 항목을 차곡차곡 나열하는 목록 영역이에요.';
      else if (raw.indexOf('<h3') !== -1 || raw.indexOf('<h2') !== -1) dom.whisperText.textContent = '화면에 보이는 제목 글자예요. 안의 문구를 마음대로 바꿔 보세요.';
      else dom.whisperText.textContent = '화면 구조를 만드는 HTML 태그예요. 바깥 글자를 바꾸면 오른쪽에 바로 반영돼요.';
    } else {
      dom.whisperText.textContent = Engine.explainLine(text, lineNum);
    }

    if (changed) {
      renderEditorLayers();
    }
  }

  function jumpToLine(lineNumber, shouldFocus) {
    const lines = dom.codeInput.value.split('\n');
    const clamped = Math.max(1, Math.min(lines.length, lineNumber || 1));
    let charPos = 0;
    for (let i = 0; i < clamped - 1; i++) {
      charPos += lines[i].length + 1;
    }
    if (shouldFocus) dom.codeInput.focus();
    dom.codeInput.setSelectionRange(charPos, charPos + lines[clamped - 1].length);

    // Scroll smoothly so the target line is comfortably visible
    const targetY = Math.max(0, (clamped - 4) * 27);
    dom.codeInput.scrollTop = targetY;

    state.cursorLine = clamped;
    state.flashLine = clamped;
    clearTimeout(state.flashTimer);
    state.flashTimer = setTimeout(function () {
      state.flashLine = null;
      renderEditorLayers();
    }, 750);

    updateCursorWhisper();
    renderEditorLayers();
  }

  function stopStepPlayback() {
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
    dom.btnStepPlay.textContent = '천천히 보기';
  }

  function renderTraceBar() {
    const steps = state.trace.steps || [];
    const hasSteps = steps.length > 0 && !state.currentError;

    dom.btnStepPrev.disabled = !hasSteps || state.activeStepIdx <= 0;
    dom.btnStepNext.disabled = !hasSteps || state.activeStepIdx >= steps.length - 1;
    dom.btnStepPlay.disabled = !hasSteps;

    if (!hasSteps) {
      dom.traceMeta.textContent = state.currentError
        ? '코드 에러가 해결되면 실행 흐름이 다시 나타나요'
        : '오른쪽 화면의 버튼을 누르면 실행된 코드 순서가 여기 나타나요';
      dom.traceDetail.classList.add('hidden');
      dom.traceChips.innerHTML = '';
      return;
    }

    if (state.activeStepIdx >= 0 && steps[state.activeStepIdx]) {
      const s = steps[state.activeStepIdx];
      dom.traceMeta.textContent = (state.activeStepIdx + 1) + ' / ' + steps.length + '단계 보는 중';
      dom.traceDetail.textContent = s.line + '번째 줄 · ' + s.detail;
      dom.traceDetail.classList.remove('hidden');
    } else {
      dom.traceMeta.textContent = '방금 ' + steps.length + '단계가 실행됐어요 (단계를 눌러 확인해 보세요)';
      dom.traceDetail.classList.add('hidden');
    }

    dom.traceChips.innerHTML = steps.slice(0, 24).map(function (s, idx) {
      const active = idx === state.activeStepIdx ? ' is-active' : '';
      return '<button type="button" class="trace-chip' + active + '" data-step="' + idx + '">' +
        (idx + 1) + '. ' + s.line + '줄 · ' + escapeUi(s.text) +
        '</button>';
    }).join('');
  }

  function escapeUi(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function selectStep(idx) {
    const steps = state.trace.steps || [];
    if (idx < 0 || idx >= steps.length) {
      state.activeStepIdx = -1;
      renderTraceBar();
      renderEditorLayers();
      return;
    }
    state.activeStepIdx = idx;
    const targetLine = steps[idx].line;
    if (!isEditingHtml()) {
      const targetY = Math.max(0, (targetLine - 4) * 27);
      dom.codeInput.scrollTop = targetY;
    }
    renderTraceBar();
    renderEditorLayers();
  }

  function showErrorUi(diagnosed) {
    state.currentError = diagnosed;
    stopStepPlayback();
    state.activeStepIdx = -1;

    dom.runStatus.textContent = '잠깐 멈춤';
    dom.runStatus.classList.add('is-paused');
    dom.frozenBanner.classList.remove('hidden');
    dom.previewStage.classList.add('is-frozen');

    dom.errorLineBadge.textContent = (diagnosed.line || 1) + '번째 줄';
    dom.errorTitle.textContent = diagnosed.title;
    dom.errorDesc.textContent = diagnosed.explanation;
    dom.errorTip.textContent = diagnosed.tip ? ('확인해 볼 점: ' + diagnosed.tip) : '';
    dom.errorRaw.textContent = diagnosed.rawMessage || '';
    dom.errorCard.classList.remove('hidden');

    updateLastGoodButton();
    renderTraceBar();
    renderEditorLayers();
  }

  function clearErrorUi() {
    state.currentError = null;
    dom.runStatus.textContent = '잘 돌아가는 중';
    dom.runStatus.classList.remove('is-paused');
    dom.frozenBanner.classList.add('hidden');
    dom.previewStage.classList.remove('is-frozen');
    dom.errorCard.classList.add('hidden');
    updateLastGoodButton();
  }

  function getGoodKey(wb) {
    return wb.isMaker ? ('maker_' + state.makerTemplateId) : wb.id;
  }

  function updateLastGoodButton() {
    const wb = getActiveWorkbench();
    const key = getGoodKey(wb);
    const hasSnapshot = Boolean(state.lastGoodCode[key]);
    const isDiff = hasSnapshot && (state.lastGoodCode[key] !== getWorkbenchJs(wb) || Boolean(state.currentError));
    dom.btnLastGood.disabled = !isDiff;
    dom.btnRevertError.disabled = !hasSnapshot;
  }

  function verifyTasks(wb, jsCode) {
    let anyNew = false;
    const ctx = wb.isMaker ? {
      templateId: state.makerTemplateId,
      html: getMakerHtml(),
      hasError: Boolean(state.currentError),
      hasExported: Boolean(state.exportedAny)
    } : null;

    const currentStatus = {};
    wb.tasks.forEach(function (t) {
      let passed = false;
      try {
        passed = Boolean(t.verify(jsCode, ctx));
      } catch (_) {
        passed = false;
      }
      currentStatus[t.id] = passed;
      if (passed && !state.completedTasks[t.id]) {
        state.completedTasks[t.id] = true;
        anyNew = true;
      }
    });

    if (anyNew) {
      Storage.set('completedTasks', state.completedTasks);
    }

    renderTasks(wb, currentStatus);
    renderNav();
  }

  function renderTasks(wb, liveStatusMap) {
    const statuses = liveStatusMap || {};
    let doneCount = 0;

    dom.tasksList.innerHTML = wb.tasks.map(function (task, index) {
      const done = Boolean(statuses[task.id] || state.completedTasks[task.id]);
      if (done) doneCount++;
      const hintOpen = Boolean(state.revealedHints[task.id]);
      const solOpen = Boolean(state.revealedSolutions[task.id]);

      return [
        '<div class="task-item' + (done ? ' is-done' : '') + '" data-task="' + task.id + '">',
        '  <div class="task-top">',
        '    <span class="task-check" aria-hidden="true">' + (done ? '✓' : '') + '</span>',
        '    <div class="task-body">',
        '      <div class="task-title">' + (index + 1) + '. ' + escapeUi(task.title) + '</div>',
        '      <p class="task-desc">' + escapeUi(task.description) + '</p>',
        '      <div class="task-tools">',
        '        <button type="button" class="task-link" data-tact="line">어느 줄?</button>',
        '        <button type="button" class="task-link" data-tact="hint">' + (hintOpen ? '힌트 접기' : '힌트 보기') + '</button>',
        '        <button type="button" class="task-link" data-tact="sol">' + (solOpen ? '예시 접기' : '고친 코드 보기') + '</button>',
        '      </div>',
        hintOpen ? ('<div class="task-reveal">' + escapeUi(task.hint) + '</div>') : '',
        solOpen ? (
          '<div class="task-reveal"><pre>' + escapeUi(task.solutionPreview) + '</pre>' +
          (task.applyFix ? '<button type="button" class="task-apply-btn" data-tact="apply">이 코드 바로 넣어 보기</button>' : '') +
          '</div>'
        ) : '',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('');
    }).join('');

    dom.tasksProgress.textContent = doneCount + ' / ' + wb.tasks.length;

    const allDone = doneCount === wb.tasks.length;
    dom.deskDoneNote.classList.toggle('hidden', !allDone);
    if (allDone) {
      const nextIdx = WBs.WORKBENCHES.findIndex(function (w) { return w.id === wb.id; }) + 1;
      const hasNext = nextIdx < WBs.WORKBENCHES.length;
      dom.btnNextDesk.classList.toggle('hidden', !hasNext);
      dom.deskDoneText.textContent = hasNext
        ? '"' + wb.title + '"의 세 가지를 직접 고쳐 봤어요. 더 만져 보거나 .html로 저장한 뒤 다음 작업대로 넘어가 보세요.'
        : '여섯 번째 작업대까지 직접 만져 보셨어요. 마음에 드는 도구는 .html 파일로 내려받아 언제든 다시 열어 보세요.';
    }
  }

  function runCurrentWorkbench(options) {
    const opts = options || {};
    const wb = getActiveWorkbench();
    const jsCode = getWorkbenchJs(wb);
    const htmlCode = wb.isMaker ? getMakerHtml() : null;

    clearTimeout(state.errorDebounce);

    // Pre-check syntax/compile before tearing down the last working preview!
    let preError = null;
    if (wb.isMaker) {
      const check = Engine.compileSafe(jsCode, ['document', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], '');
      if (!check.ok) preError = Engine.diagnoseError(jsCode, check.error, wb.knownNames);
    } else {
      const check = Engine.compileSafe(jsCode, [], '');
      if (!check.ok) preError = Engine.diagnoseError(jsCode, check.error, wb.knownNames);
    }

    if (preError) {
      if (opts.immediateError) {
        showErrorUi(preError);
      } else {
        // Asymmetric debounce: keep screen calm while user is mid-sentence typing!
        dom.runStatus.textContent = '입력 중…';
        dom.runStatus.classList.add('is-paused');
        state.errorDebounce = setTimeout(function () {
          showErrorUi(preError);
        }, 550);
      }
      return;
    }

    // Tear down previous mounted instance cleanly
    if (state.mountedHandle && typeof state.mountedHandle.cleanup === 'function') {
      state.mountedHandle.cleanup();
      state.mountedHandle = null;
    }

    let mountFailed = false;
    const handle = wb.mount(
      dom.previewStage,
      jsCode,
      {
        onTrace: function (summary) {
          state.trace = summary || { steps: [], byLine: {}, loopHits: {} };
          state.activeStepIdx = -1;
          stopStepPlayback();
          renderTraceBar();
          renderEditorLayers();
        },
        onError: function (diagnosed) {
          mountFailed = true;
          if (opts.immediateError) {
            showErrorUi(diagnosed);
          } else {
            state.errorDebounce = setTimeout(function () {
              showErrorUi(diagnosed);
            }, 350);
          }
        }
      },
      state.previewStateBag,
      wb.isMaker ? { html: htmlCode } : undefined
    );

    if (!mountFailed && handle) {
      state.mountedHandle = handle;
      const key = getGoodKey(wb);
      state.lastGoodCode[key] = jsCode;
      if (wb.isMaker) state.lastGoodHtml[key] = htmlCode;
      clearErrorUi();
      verifyTasks(wb, jsCode);
      renderEditorLayers();
    }
  }

  function loadWorkbench(wbId) {
    stopStepPlayback();
    clearTimeout(state.runDebounce);
    clearTimeout(state.errorDebounce);

    state.activeId = wbId;
    Storage.set('activeId', wbId);
    state.currentError = null;
    state.activeStepIdx = -1;
    state.trace = { steps: [], byLine: {}, loopHits: {} };

    const wb = getActiveWorkbench();
    if (!wb.isMaker) state.makerActiveTab = 'js';

    dom.conceptTag.textContent = wb.concept;
    dom.wbTitle.textContent = wb.title;
    dom.wbIntro.textContent = wb.intro;

    renderNav();
    renderMakerControls(wb);

    dom.codeInput.value = getEditorText();
    dom.codeInput.setSelectionRange(0, 0);
    dom.codeInput.scrollTop = 0;
    dom.codeInput.scrollLeft = 0;
    state.cursorLine = 1;

    updateCursorWhisper();
    renderEditorLayers();
    runCurrentWorkbench({ immediateError: true });
  }

  function exportCurrentTool() {
    const wb = getActiveWorkbench();
    const key = getGoodKey(wb);
    const jsCode = state.currentError && state.lastGoodCode[key]
      ? state.lastGoodCode[key]
      : getWorkbenchJs(wb);
    const htmlCode = wb.isMaker
      ? (state.currentError && state.lastGoodHtml[key] ? state.lastGoodHtml[key] : getMakerHtml())
      : undefined;

    const exported = wb.exportHtml(jsCode, { html: htmlCode });
    const blob = new Blob([exported.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exported.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

    state.exportedAny = true;
    Storage.set('exportedAny', true);
    verifyTasks(wb, jsCode);
    showToast(exported.filename + ' 파일로 저장했어요! 더블클릭하면 혼자 열려요.');
  }

  function openDrawer(title, htmlContent) {
    dom.drawerTitle.textContent = title;
    dom.drawerBody.innerHTML = htmlContent;
    dom.drawerBackdrop.classList.remove('hidden');
    dom.drawerBackdrop.setAttribute('aria-hidden', 'false');
    dom.btnDrawerClose.focus();
  }

  function closeDrawer() {
    dom.drawerBackdrop.classList.add('hidden');
    dom.drawerBackdrop.setAttribute('aria-hidden', 'true');
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  dom.deskNav.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-wb]');
    if (!btn) return;
    const id = btn.getAttribute('data-wb');
    if (id !== state.activeId) loadWorkbench(id);
  });

  dom.btnTheme.addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
  });

  dom.btnWhy.addEventListener('click', function () {
    openDrawer('네 번째 책상이 조금 다른 이유', [
      '<h3>세 번 포기한 건, 머리가 나빠서가 아니에요</h3>',
      '<p>코딩을 처음 배울 때 대부분 비슷한 세 곳에서 멈춥니다.</p>',
      '<ul class="drawer-list">',
      '  <li><strong>첫 번째 벽:</strong> 설치와 문법 설명만 며칠째 보다가 까만 화면에 별표(*)만 찍고 지쳐 버려요.</li>',
      '  <li><strong>두 번째 벽:</strong> 강의나 퀴즈는 100% 따라 했는데, 막상 빈 파일을 열면 한 줄도 못 쓰겠어서 좌절해요.</li>',
      '  <li><strong>세 번째 벽:</strong> 따옴표 하나 빼먹었을 뿐인데 화면이 빨간 영어 에러로 가득 차서 겁이 나고 창을 닫아요.</li>',
      '</ul>',
      '<h3>그래서 이 책상은 이렇게 만들었어요</h3>',
      '<ul class="drawer-list">',
      '  <li><strong>빈 화면 대신 이미 돌아가는 도구</strong>부터 엽니다. 숫자 하나만 바꿔도 바로 반응해요.</li>',
      '  <li><strong>실시간 X-레이</strong>가 각 줄에서 계산된 값을 옆에 바로 띄워 줘서, 컴퓨터 머릿속이 눈에 보여요.</li>',
      '  <li><strong>틀려도 화면이 망가지지 않아요.</strong> 직전에 잘 되던 모습을 유지하고, 어느 줄이 왜 막혔는지 한글로 차분히 번역해 드려요.</li>',
      '  <li><strong>끝나면 .html 파일로 가져갈 수 있어요.</strong> 오늘 밤 고친 작은 도구가 내 컴퓨터에 진짜 파일로 남아요.</li>',
      '</ul>'
    ].join(''));
  });

  dom.btnBridge.addEventListener('click', function () {
    const wb = getActiveWorkbench();
    openDrawer(wb.bridgeTitle, [
      '<p>' + escapeUi(wb.bridgeDesc) + '</p>',
      '<pre>' + escapeUi(wb.bridgeCode) + '</pre>',
      '<p style="margin-top:12px;font-size:13px;">숨겨진 마법은 없어요. 6번 자유 작업대에서는 이 연결 코드까지 직접 만져 볼 수 있어요.</p>'
    ].join(''));
  });

  dom.btnDrawerClose.addEventListener('click', closeDrawer);
  dom.drawerBackdrop.addEventListener('click', function (e) {
    if (e.target === dom.drawerBackdrop) closeDrawer();
  });

  dom.btnXray.addEventListener('click', function () {
    state.showXray = !state.showXray;
    Storage.set('showXray', state.showXray);
    dom.btnXray.classList.toggle('is-on', state.showXray);
    dom.btnXray.textContent = state.showXray ? 'X-레이 켜짐' : 'X-레이 꺼짐';
    renderEditorLayers();
  });

  function revertToLastGood() {
    const wb = getActiveWorkbench();
    const key = getGoodKey(wb);
    if (!state.lastGoodCode[key]) return;
    setWorkbenchJs(wb, state.lastGoodCode[key]);
    if (wb.isMaker && state.lastGoodHtml[key]) {
      setMakerHtml(state.lastGoodHtml[key]);
    }
    dom.codeInput.value = getEditorText();
    updateCursorWhisper();
    renderEditorLayers();
    runCurrentWorkbench({ immediateError: true });
    showToast('방금 전 잘 되던 코드로 안전하게 돌아왔어요.');
  }

  dom.btnLastGood.addEventListener('click', revertToLastGood);
  dom.btnRevertError.addEventListener('click', revertToLastGood);

  dom.btnJumpError.addEventListener('click', function () {
    if (!state.currentError) return;
    if (isEditingHtml()) {
      state.makerActiveTab = 'js';
      renderMakerControls(getActiveWorkbench());
      dom.codeInput.value = getEditorText();
    }
    jumpToLine(state.currentError.line, true);
  });

  dom.btnReset.addEventListener('click', function () {
    const wb = getActiveWorkbench();
    if (wb.isMaker) {
      const tpl = getMakerTemplate(state.makerTemplateId);
      setWorkbenchJs(wb, tpl.js);
      setMakerHtml(tpl.html);
    } else {
      setWorkbenchJs(wb, wb.starterCode);
    }
    dom.codeInput.value = getEditorText();
    updateCursorWhisper();
    renderEditorLayers();
    runCurrentWorkbench({ immediateError: true });
    showToast('이 작업대를 처음 코드로 되돌렸어요.');
  });

  dom.btnRerun.addEventListener('click', function () {
    runCurrentWorkbench({ immediateError: true });
    showToast('처음부터 다시 실행했어요.');
  });

  dom.btnExport.addEventListener('click', exportCurrentTool);
  dom.btnDoneExport.addEventListener('click', exportCurrentTool);

  dom.btnNextDesk.addEventListener('click', function () {
    const idx = WBs.WORKBENCHES.findIndex(function (w) { return w.id === state.activeId; });
    if (idx >= 0 && idx + 1 < WBs.WORKBENCHES.length) {
      loadWorkbench(WBs.WORKBENCHES[idx + 1].id);
    }
  });

  // Maker JS / HTML tabs & Template selector
  dom.makerTabs.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    const tab = btn.getAttribute('data-tab');
    if (tab === state.makerActiveTab) return;
    state.makerActiveTab = tab;
    renderMakerControls(getActiveWorkbench());
    dom.codeInput.value = getEditorText();
    dom.codeInput.setSelectionRange(0, 0);
    dom.codeInput.scrollTop = 0;
    dom.codeInput.scrollLeft = 0;
    state.cursorLine = 1;
    updateCursorWhisper();
    renderEditorLayers();
  });

  dom.makerTplList.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-tpl]');
    if (!btn) return;
    const tplId = btn.getAttribute('data-tpl');
    if (tplId === state.makerTemplateId) return;
    state.makerTemplateId = tplId;
    Storage.set('makerTemplateId', tplId);
    renderMakerControls(getActiveWorkbench());
    dom.codeInput.value = getEditorText();
    dom.codeInput.setSelectionRange(0, 0);
    dom.codeInput.scrollTop = 0;
    state.cursorLine = 1;
    updateCursorWhisper();
    renderEditorLayers();
    runCurrentWorkbench({ immediateError: true });
  });

  // Editor input, IME, scroll, cursor, Tab/Enter
  function handleEditorChange() {
    const wb = getActiveWorkbench();
    const val = dom.codeInput.value;
    if (isEditingHtml()) setMakerHtml(val);
    else setWorkbenchJs(wb, val);

    updateCursorWhisper();
    renderEditorLayers();

    clearTimeout(state.runDebounce);
    state.runDebounce = setTimeout(function () {
      runCurrentWorkbench({ immediateError: false });
    }, 180);
  }

  dom.codeInput.addEventListener('input', handleEditorChange);
  dom.codeInput.addEventListener('compositionupdate', renderEditorLayers);
  dom.codeInput.addEventListener('scroll', syncEditorScroll);
  dom.codeInput.addEventListener('click', updateCursorWhisper);
  dom.codeInput.addEventListener('keyup', updateCursorWhisper);

  dom.codeInput.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      runCurrentWorkbench({ immediateError: true });
      showToast('이 브라우저에 자동 저장되고 있어요.');
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const el = dom.codeInput;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const val = el.value;
      if (e.shiftKey) {
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        if (val.slice(lineStart, lineStart + 2) === '  ') {
          el.value = val.slice(0, lineStart) + val.slice(lineStart + 2);
          el.setSelectionRange(Math.max(lineStart, start - 2), Math.max(lineStart, end - 2));
          handleEditorChange();
        }
      } else {
        el.value = val.slice(0, start) + '  ' + val.slice(end);
        el.setSelectionRange(start + 2, start + 2);
        handleEditorChange();
      }
      return;
    }

    if (e.key === 'Enter' && !e.isComposing) {
      const el = dom.codeInput;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const val = el.value;
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      const currentLine = val.slice(lineStart, start);
      const indentMatch = currentLine.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : '';
      const trimmedEnd = currentLine.trimEnd();
      if (trimmedEnd.endsWith('{') || trimmedEnd.endsWith('[')) {
        indent += '  ';
      }
      e.preventDefault();
      el.value = val.slice(0, start) + '\n' + indent + val.slice(end);
      const nextPos = start + 1 + indent.length;
      el.setSelectionRange(nextPos, nextPos);
      handleEditorChange();
    }
  });

  // Trace step replay controls
  dom.traceChips.addEventListener('click', function (e) {
    const chip = e.target.closest('[data-step]');
    if (!chip) return;
    stopStepPlayback();
    const idx = Number(chip.getAttribute('data-step'));
    selectStep(idx === state.activeStepIdx ? -1 : idx);
  });

  dom.btnStepPrev.addEventListener('click', function () {
    stopStepPlayback();
    if (state.activeStepIdx > 0) selectStep(state.activeStepIdx - 1);
  });

  dom.btnStepNext.addEventListener('click', function () {
    stopStepPlayback();
    const max = (state.trace.steps || []).length - 1;
    if (state.activeStepIdx < max) selectStep(state.activeStepIdx + 1);
  });

  dom.btnStepPlay.addEventListener('click', function () {
    const steps = state.trace.steps || [];
    if (steps.length === 0) return;
    if (state.playTimer) {
      stopStepPlayback();
      return;
    }
    dom.btnStepPlay.textContent = '멈추기';
    let idx = state.activeStepIdx >= 0 && state.activeStepIdx < steps.length - 1 ? state.activeStepIdx : 0;
    selectStep(idx);
    state.playTimer = setInterval(function () {
      idx++;
      if (idx >= steps.length) {
        stopStepPlayback();
        return;
      }
      selectStep(idx);
    }, 680);
  });

  // Tasks hint / line jump / solution / apply actions
  dom.tasksList.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-tact]');
    if (!btn) return;
    const item = btn.closest('[data-task]');
    if (!item) return;
    const taskId = item.getAttribute('data-task');
    const act = btn.getAttribute('data-tact');
    const wb = getActiveWorkbench();
    const task = wb.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;

    if (act === 'line') {
      if (wb.isMaker && taskId === 'maker-html' && state.makerActiveTab !== 'html') {
        state.makerActiveTab = 'html';
        renderMakerControls(wb);
        dom.codeInput.value = getEditorText();
      } else if (wb.isMaker && taskId === 'maker-js' && state.makerActiveTab !== 'js') {
        state.makerActiveTab = 'js';
        renderMakerControls(wb);
        dom.codeInput.value = getEditorText();
      }
      const lineNum = task.findLine(dom.codeInput.value);
      jumpToLine(lineNum, true);
    } else if (act === 'hint') {
      state.revealedHints[taskId] = !state.revealedHints[taskId];
      verifyTasks(wb, getWorkbenchJs(wb));
    } else if (act === 'sol') {
      state.revealedSolutions[taskId] = !state.revealedSolutions[taskId];
      verifyTasks(wb, getWorkbenchJs(wb));
    } else if (act === 'apply' && typeof task.applyFix === 'function') {
      const current = getWorkbenchJs(wb);
      const updated = task.applyFix(current);
      if (updated === current) {
        showToast('이미 바뀌어 있거나 코드 구조가 달라졌어요. 위 예시를 참고해 직접 고쳐 보세요.');
        return;
      }
      setWorkbenchJs(wb, updated);
      if (isEditingHtml()) {
        state.makerActiveTab = 'js';
        renderMakerControls(wb);
      }
      dom.codeInput.value = updated;
      const lineNum = task.findLine(updated);
      runCurrentWorkbench({ immediateError: true });
      jumpToLine(lineNum, false);
      showToast('예시 코드를 넣어 봤어요. 어느 줄이 어떻게 바뀌었는지 살펴보세요.');
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !dom.drawerBackdrop.classList.contains('hidden')) {
      closeDrawer();
    }
  });

  // Boot!
  applyTheme();
  dom.btnXray.classList.toggle('is-on', state.showXray);
  dom.btnXray.textContent = state.showXray ? 'X-레이 켜짐' : 'X-레이 꺼짐';
  loadWorkbench(state.activeId);
})();
