/* 네 번째 밤 — 앱 상태 & 인터랙션 컨트롤러 */
(function () {
  "use strict";

  const C = window.FourthNightCurriculum;
  const Analyzer = window.FourthNightAnalyzer;
  const Builder = window.FourthNightBuilder;

  const STORAGE_KEY = "fourth_night_state_v1";

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function saveStore() {
    try {
      const snapshot = {
        theme: state.theme,
        mode: state.mode,
        stepIndex: state.stepIndex,
        workbenchToolId: state.workbenchToolId,
        profile: state.profile,
        stepCodes: state.stepCodes,
        wbCodes: state.wbCodes,
        doneSteps: state.doneSteps,
        stepFlags: state.stepFlags,
        metrics: state.metrics
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch (e) {
      // file:// environments with restricted storage still work smoothly in memory
    }
  }

  function freshState() {
    return {
      theme: "dark",
      mode: "guided", // "guided" | "workbench"
      stepIndex: 0,
      workbenchToolId: "counter",
      profile: C.defaultProfile(),
      stepCodes: {},
      wbCodes: {},
      doneSteps: {},
      stepFlags: {
        brokeOnce: false,
        fixedAfterBreak: false,
        buttonClickedAfterChange: false,
        downloadedOnce: false,
        inspectedFullCode: false,
        userClickedPreview: false
      },
      metrics: {
        errorsFixed: 0,
        lastDownloadName: ""
      },
      lastGoodCode: "",
      pendingCode: "",
      currentError: null,
      liveState: null,
      logs: [],
      consoleOpen: false,
      mobileView: "code",
      runToken: 0,
      activeFrameSlot: "A",
      pendingSwapSlot: null,
      stagingLogs: [],
      debounceTimer: null,
      toastTimer: null
    };
  }

  const saved = loadStore();
  const state = freshState();
  if (saved && typeof saved === "object") {
    if (saved.theme === "light" || saved.theme === "dark") state.theme = saved.theme;
    if (saved.mode === "guided" || saved.mode === "workbench") state.mode = saved.mode;
    if (Number.isInteger(saved.stepIndex) && saved.stepIndex >= 0 && saved.stepIndex < C.GUIDED_STEPS.length) {
      state.stepIndex = saved.stepIndex;
    }
    if (typeof saved.workbenchToolId === "string" && C.WORKBENCH_TOOLS.some((t) => t.id === saved.workbenchToolId)) {
      state.workbenchToolId = saved.workbenchToolId;
    }
    if (saved.profile && typeof saved.profile === "object") {
      state.profile = Object.assign(C.defaultProfile(), saved.profile);
    }
    if (saved.stepCodes && typeof saved.stepCodes === "object") state.stepCodes = saved.stepCodes;
    if (saved.wbCodes && typeof saved.wbCodes === "object") state.wbCodes = saved.wbCodes;
    if (saved.doneSteps && typeof saved.doneSteps === "object") state.doneSteps = saved.doneSteps;
    if (saved.stepFlags && typeof saved.stepFlags === "object") {
      state.stepFlags = Object.assign(state.stepFlags, saved.stepFlags);
    }
    if (saved.metrics && typeof saved.metrics === "object") {
      state.metrics = Object.assign(state.metrics, saved.metrics);
    }
  }

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const el = {
    html: document.documentElement,
    brandResetBtn: $("brandResetBtn"),
    stepNav: $("stepNav"),
    glossaryBtn: $("glossaryBtn"),
    themeBtn: $("themeBtn"),
    workbenchStrip: $("workbenchStrip"),
    workbenchTabs: $("workbenchTabs"),
    workbenchDownloadBtn: $("workbenchDownloadBtn"),
    desk: $("desk"),
    mobilePreviewDot: $("mobilePreviewDot"),
    lessonKicker: $("lessonKicker"),
    lessonTime: $("lessonTime"),
    lessonTitle: $("lessonTitle"),
    lessonBody: $("lessonBody"),
    suggestionRow: $("suggestionRow"),
    missionList: $("missionList"),
    breakDemoBtn: $("breakDemoBtn"),
    hintBtn: $("hintBtn"),
    hintBox: $("hintBox"),
    resetStepBtn: $("resetStepBtn"),
    prevStepBtn: $("prevStepBtn"),
    nextStepBtn: $("nextStepBtn"),
    editorLangBadge: $("editorLangBadge"),
    editorFilename: $("editorFilename"),
    editorStatus: $("editorStatus"),
    undoGoodBtn: $("undoGoodBtn"),
    runBtn: $("runBtn"),
    editorGutter: $("editorGutter"),
    editorActiveLine: $("editorActiveLine"),
    editorErrorLine: $("editorErrorLine"),
    codeEditor: $("codeEditor"),
    lineInspectorNum: $("lineInspectorNum"),
    lineInspectorText: $("lineInspectorText"),
    errorCard: $("errorCard"),
    errorLineBadge: $("errorLineBadge"),
    errorTitle: $("errorTitle"),
    errorExplanation: $("errorExplanation"),
    errorHint: $("errorHint"),
    errorRawCode: $("errorRawCode"),
    errorRecoverBtn: $("errorRecoverBtn"),
    exportCard: $("exportCard"),
    downloadHtmlBtn: $("downloadHtmlBtn"),
    inspectFullCodeBtn: $("inspectFullCodeBtn"),
    exportReceipt: $("exportReceipt"),
    previewStatusDot: $("previewStatusDot"),
    previewLabel: $("previewLabel"),
    previewPausedTag: $("previewPausedTag"),
    previewReloadBtn: $("previewReloadBtn"),
    previewFrameA: $("previewFrameA"),
    previewFrameB: $("previewFrameB"),
    tracePanel: $("tracePanel"),
    traceTitle: $("traceTitle"),
    traceSub: $("traceSub"),
    traceBody: $("traceBody"),
    consoleToggleBtn: $("consoleToggleBtn"),
    consoleCount: $("consoleCount"),
    consolePanel: $("consolePanel"),
    consoleList: $("consoleList"),
    consoleClearBtn: $("consoleClearBtn"),
    clearProgressBtn: $("clearProgressBtn"),
    glossaryDrawer: $("glossaryDrawer"),
    glossaryBody: $("glossaryBody"),
    fullCodeDrawer: $("fullCodeDrawer"),
    fullCodePre: $("fullCodePre"),
    copyFullCodeBtn: $("copyFullCodeBtn"),
    drawerDownloadBtn: $("drawerDownloadBtn"),
    toast: $("toast")
  };

  const LINE_HEIGHT = 24;
  const EDITOR_PAD_TOP = 12;

  function activeStep() {
    return C.GUIDED_STEPS[state.stepIndex];
  }

  function activeWbTool() {
    return C.WORKBENCH_TOOLS.find((t) => t.id === state.workbenchToolId) || C.WORKBENCH_TOOLS[0];
  }

  function currentToolId() {
    return state.mode === "guided" ? activeStep().toolId : activeWbTool().id;
  }

  function getActiveCode() {
    if (state.mode === "guided") {
      const s = activeStep();
      if (typeof state.stepCodes[s.id] === "string") return state.stepCodes[s.id];
      return s.buildCode(state.profile);
    }
    const t = activeWbTool();
    if (typeof state.wbCodes[t.id] === "string") return state.wbCodes[t.id];
    return t.defaultCode(state.profile);
  }

  function setActiveCode(code) {
    if (state.mode === "guided") {
      state.stepCodes[activeStep().id] = code;
    } else {
      state.wbCodes[activeWbTool().id] = code;
    }
    saveStore();
  }

  function syncProfileFromCounterCode(code, runtimeState) {
    if (runtimeState) {
      if (typeof runtimeState.title === "string") state.profile.title = runtimeState.title;
      if (typeof runtimeState.unit === "string") state.profile.unit = runtimeState.unit;
      if (Number.isFinite(Number(runtimeState.goal)) && Number(runtimeState.goal) > 0) {
        state.profile.goal = Math.round(Number(runtimeState.goal));
      }
      if (typeof runtimeState.color === "string") state.profile.color = runtimeState.color;
      if (Array.isArray(runtimeState.buttons) && runtimeState.buttons.length) {
        state.profile.buttons = runtimeState.buttons.slice();
      }
      if (typeof runtimeState.persist === "boolean") state.profile.persist = runtimeState.persist;
      if (typeof runtimeState.footer === "string") state.profile.footer = runtimeState.footer;
    }
    // Extract exact function bodies if user edited them so edits carry forward to later steps.
    const statusBody = extractFunctionBlock(code, "상태문구");
    if (statusBody) state.profile.statusFnCode = statusBody;
    const clickBody = extractFunctionBlock(code, "눌렀을때");
    if (clickBody) state.profile.clickFnCode = clickBody;
  }

  function extractFunctionBlock(code, fnName) {
    const idx = code.indexOf("function " + fnName);
    if (idx === -1) return null;
    const braceStart = code.indexOf("{", idx);
    if (braceStart === -1) return null;
    let depth = 0;
    let quote = null;
    for (let i = braceStart; i < code.length; i++) {
      const ch = code[i];
      if (quote) {
        if (ch === "\\") { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) return code.slice(idx, i + 1);
      }
    }
    return null;
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2400);
  }

  function applyTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    el.html.setAttribute("data-theme", state.theme);
    el.themeBtn.textContent = state.theme === "dark" ? "밝은 종이" : "밤 책상";
    saveStore();
  }

  function renderTopNav() {
    el.stepNav.innerHTML = "";
    C.GUIDED_STEPS.forEach((step, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "step-pill";
      if (state.mode === "guided" && state.stepIndex === idx) btn.classList.add("is-active");
      if (state.doneSteps[step.id]) btn.classList.add("is-done");
      btn.innerHTML = '<span class="step-pill-dot" aria-hidden="true"></span><span>' + step.shortLabel + "</span>";
      btn.setAttribute("aria-current", state.mode === "guided" && state.stepIndex === idx ? "step" : "false");
      btn.addEventListener("click", () => goToStep(idx));
      el.stepNav.appendChild(btn);
    });

    const divider = document.createElement("span");
    divider.className = "step-pill-divider";
    divider.setAttribute("aria-hidden", "true");
    el.stepNav.appendChild(divider);

    const wbBtn = document.createElement("button");
    wbBtn.type = "button";
    wbBtn.className = "step-pill" + (state.mode === "workbench" ? " is-active" : "");
    wbBtn.textContent = "자유 작업실";
    wbBtn.addEventListener("click", () => openWorkbench(state.workbenchToolId));
    el.stepNav.appendChild(wbBtn);
  }

  function renderWorkbenchTabs() {
    el.workbenchStrip.hidden = state.mode !== "workbench";
    if (state.mode !== "workbench") return;
    el.workbenchTabs.innerHTML = "";
    C.WORKBENCH_TOOLS.forEach((tool) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wb-tab" + (tool.id === state.workbenchToolId ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", tool.id === state.workbenchToolId ? "true" : "false");
      btn.textContent = tool.tabLabel;
      btn.addEventListener("click", () => openWorkbench(tool.id));
      el.workbenchTabs.appendChild(btn);
    });
  }

  function renderLesson() {
    if (state.mode === "guided") {
      const step = activeStep();
      el.lessonKicker.textContent = step.kicker;
      el.lessonTime.textContent = step.time;
      el.lessonTitle.textContent = step.title;
      el.lessonBody.innerHTML = step.body;

      el.editorLangBadge.textContent = step.lang;
      el.editorFilename.textContent = step.filename;
      el.previewLabel.textContent = "실제 실행 화면";

      // Suggestions
      el.suggestionRow.innerHTML = "";
      if (step.suggestions && step.suggestions.length) {
        el.suggestionRow.hidden = false;
        const lbl = document.createElement("span");
        lbl.className = "chip-label";
        lbl.textContent = step.suggestionsLabel || "예시:";
        el.suggestionRow.appendChild(lbl);
        step.suggestions.forEach((sug) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "preset-chip";
          chip.textContent = sug.label;
          chip.addEventListener("click", () => applySuggestion(sug));
          el.suggestionRow.appendChild(chip);
        });
      } else {
        el.suggestionRow.hidden = true;
      }

      // Break demo button (Step 2)
      if (step.breakDemoLabel) {
        el.breakDemoBtn.hidden = false;
        el.breakDemoBtn.textContent = step.breakDemoLabel;
        el.breakDemoBtn.classList.add("is-highlight");
      } else {
        el.breakDemoBtn.hidden = true;
      }

      el.hintBtn.hidden = !step.hint;
      el.hintBox.hidden = true;
      el.hintBox.innerHTML = step.hint || "";
      el.resetStepBtn.hidden = false;
      el.prevStepBtn.hidden = state.stepIndex === 0;
      el.nextStepBtn.hidden = state.stepIndex === C.GUIDED_STEPS.length - 1;
      if (!el.nextStepBtn.hidden) {
        el.nextStepBtn.textContent = state.stepIndex === C.GUIDED_STEPS.length - 2 ? "완성 & 저장으로 →" : "다음으로 →";
      }
      el.exportCard.hidden = !step.isExportStep;
      renderMissions();
      if (step.isExportStep) renderExportReceipt();
    } else {
      const tool = activeWbTool();
      el.lessonKicker.textContent = tool.kicker;
      el.lessonTime.textContent = "마음껏 고치기";
      el.lessonTitle.textContent = tool.title;
      el.lessonBody.innerHTML = tool.body;

      el.editorLangBadge.textContent = tool.lang;
      el.editorFilename.textContent = tool.filename;
      el.previewLabel.textContent = tool.tabLabel + " · 실행 화면";

      el.suggestionRow.innerHTML = "";
      if (tool.snippets && tool.snippets.length) {
        el.suggestionRow.hidden = false;
        const lbl = document.createElement("span");
        lbl.className = "chip-label";
        lbl.textContent = "시작 뼈대 꺼내기:";
        el.suggestionRow.appendChild(lbl);
        tool.snippets.forEach((sn) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "preset-chip";
          chip.textContent = sn.label;
          chip.addEventListener("click", () => {
            setEditorValue(sn.code, true);
            showToast("'" + sn.label + "' 뼈대를 열었어요.");
          });
          el.suggestionRow.appendChild(chip);
        });
      } else {
        el.suggestionRow.hidden = true;
      }

      el.missionList.innerHTML = "";
      el.breakDemoBtn.hidden = true;
      el.hintBtn.hidden = true;
      el.hintBox.hidden = true;
      el.resetStepBtn.hidden = false;
      el.prevStepBtn.hidden = true;
      el.nextStepBtn.hidden = true;
      el.exportCard.hidden = true;
    }
  }

  function applySuggestion(sug) {
    if (sug.title) state.profile.title = sug.title;
    if (sug.unit) state.profile.unit = sug.unit;
    if (sug.goal) state.profile.goal = sug.goal;
    if (sug.color) state.profile.color = sug.color;
    if (Array.isArray(sug.buttons)) state.profile.buttons = sug.buttons.slice();
    if (typeof sug.applyStatus === "string") state.profile.statusFnCode = sug.applyStatus;
    const step = activeStep();
    const nextCode = step.buildCode(state.profile);
    setEditorValue(nextCode, true);
  }

  function renderMissions() {
    el.missionList.innerHTML = "";
    if (state.mode !== "guided") return;
    const step = activeStep();
    const ctx = {
      hasError: Boolean(state.currentError),
      state: state.liveState,
      stepFlags: state.stepFlags,
      userClickedPreview: state.stepFlags.userClickedPreview
    };
    let allDone = step.missions.length > 0;
    step.missions.forEach((m) => {
      const done = Boolean(m.check(ctx));
      if (!done) allDone = false;
      const li = document.createElement("li");
      li.className = "mission-item" + (done ? " is-done" : "");
      li.innerHTML =
        '<span class="mission-check" aria-hidden="true">' + (done ? "✓" : "") + "</span>" +
        "<span>" + m.text + "</span>";
      el.missionList.appendChild(li);
    });
    if (allDone && !state.doneSteps[step.id]) {
      state.doneSteps[step.id] = true;
      saveStore();
      renderTopNav();
    }
  }

  function renderExportReceipt() {
    const built = Builder.buildStandaloneSections("counter", el.codeEditor.value, state.profile.title);
    const items = [
      { label: "오늘 만든 도구", value: state.profile.title },
      { label: "목표 / 버튼", value: state.profile.goal + state.profile.unit + " · [" + state.profile.buttons.join(", ") + "]" },
      { label: "겪고 고친 에러", value: state.metrics.errorsFixed > 0 ? state.metrics.errorsFixed + "번 수리함" : "에러 없이 통과" },
      { label: "저장될 파일 이름", value: state.metrics.lastDownloadName || built.filename }
    ];
    el.exportReceipt.innerHTML = items
      .map(
        (it) =>
          '<div><span class="receipt-item-label">' +
          escapeHtml(it.label) +
          '</span><span class="receipt-item-value">' +
          escapeHtml(it.value) +
          "</span></div>"
      )
      .join("");
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Editor helpers
  function getActiveLineIndex() {
    const pos = el.codeEditor.selectionStart || 0;
    const before = el.codeEditor.value.slice(0, pos);
    return before.split("\n").length - 1;
  }

  function lineRole(text) {
    const t = text.trim();
    if (!t || t.startsWith("//") || t.startsWith("/*")) return "comment";
    if (/\bfunction\b|\bif\b|\belse\b|\bfor\b|\breturn\b/.test(t)) return "logic";
    if (/더하기버튼|항목들|후보|addEventListener|\[/.test(t)) return "event";
    if (/^\s*(const|let|var)\b/.test(text)) return "value";
    return "comment";
  }

  function updateEditorChrome() {
    const lines = el.codeEditor.value.split("\n");
    const activeIdx = Math.min(lines.length - 1, Math.max(0, getActiveLineIndex()));
    const errLine = state.currentError ? state.currentError.line : null;

    // Gutter
    let html = "";
    for (let i = 0; i < lines.length; i++) {
      const ln = i + 1;
      const cls = ["gutter-row"];
      if (i === activeIdx) cls.push("is-active");
      if (errLine === ln) cls.push("is-error");
      const role = lineRole(lines[i]);
      html +=
        '<div class="' +
        cls.join(" ") +
        '"><span class="gutter-role-dot role-' +
        role +
        '"></span><span>' +
        ln +
        "</span></div>";
    }
    el.editorGutter.innerHTML = html;

    // Scroll-synced active/error line stripes
    const scrollTop = el.codeEditor.scrollTop;
    el.editorGutter.scrollTop = scrollTop;
    el.editorActiveLine.style.top = EDITOR_PAD_TOP + activeIdx * LINE_HEIGHT - scrollTop + "px";

    if (errLine && errLine >= 1 && errLine <= lines.length) {
      el.editorErrorLine.hidden = false;
      el.editorErrorLine.style.top = EDITOR_PAD_TOP + (errLine - 1) * LINE_HEIGHT - scrollTop + "px";
    } else {
      el.editorErrorLine.hidden = true;
    }

    // Line inspector + highlight zone in preview
    const activeText = lines[activeIdx] || "";
    el.lineInspectorNum.textContent = activeIdx + 1 + "번 줄";
    let zone = null;
    if (state.mode === "guided" && typeof activeStep().lineHints === "function") {
      const info = activeStep().lineHints(activeText, activeIdx + 1);
      el.lineInspectorText.textContent = info.text;
      zone = info.zone;
    } else {
      el.lineInspectorText.textContent = activeText.trim()
        ? "자유롭게 고친 뒤 자동으로 실행돼요. ⌘↵(Ctrl+Enter)로 즉시 실행할 수도 있어요."
        : "빈 줄이에요. 여기에 console.log(\"확인\") 같은 줄을 적어 봐도 돼요.";
    }
    sendHighlightToPreview(zone);
  }

  function getActiveFrame() {
    return state.activeFrameSlot === "A" ? el.previewFrameA : el.previewFrameB;
  }

  function getStagingFrame() {
    return state.activeFrameSlot === "A" ? el.previewFrameB : el.previewFrameA;
  }

  function swapPreviewFrames() {
    const nextSlot = state.activeFrameSlot === "A" ? "B" : "A";
    const nextFrame = nextSlot === "A" ? el.previewFrameA : el.previewFrameB;
    const oldFrame = state.activeFrameSlot === "A" ? el.previewFrameB : el.previewFrameA;
    // Wait: activeFrameSlot is still the old one here.
    const prevActive = getActiveFrame();
    prevActive.classList.remove("is-active");
    prevActive.classList.add("is-staging");
    prevActive.setAttribute("aria-hidden", "true");
    prevActive.setAttribute("tabindex", "-1");
    prevActive.srcdoc = "";

    nextFrame.classList.remove("is-staging");
    nextFrame.classList.add("is-active");
    nextFrame.removeAttribute("aria-hidden");
    nextFrame.removeAttribute("tabindex");

    state.activeFrameSlot = nextSlot;
    state.pendingSwapSlot = null;
    void oldFrame;
  }

  function sendHighlightToPreview(zone) {
    try {
      const frame = getActiveFrame();
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ __fnParent: true, type: "highlight", zone }, "*");
      }
    } catch (e) {
      // ignore if frame not ready
    }
  }

  function setEditorValue(code, runImmediately) {
    el.codeEditor.value = code;
    setActiveCode(code);
    updateEditorChrome();
    if (runImmediately) runCodeNow();
    else scheduleRun();
  }

  function scheduleRun() {
    clearTimeout(state.debounceTimer);
    el.editorStatus.textContent = "적용 중…";
    el.editorStatus.className = "editor-status is-running";
    state.debounceTimer = setTimeout(runCodeNow, 260);
  }

  function runCodeNow() {
    clearTimeout(state.debounceTimer);
    const code = el.codeEditor.value;
    setActiveCode(code);
    state.runToken += 1;
    state.stagingLogs = [];

    const toolId = currentToolId();
    const srcdoc = Builder.buildPreviewSrcdoc(toolId, code);

    // Double-buffer: load into staging iframe so the last working preview stays intact on any error!
    const stagingSlot = state.activeFrameSlot === "A" ? "B" : "A";
    const stagingFrame = getStagingFrame();
    state.pendingSwapSlot = stagingSlot;
    state.pendingCode = code;
    state.rawRunErrored = false;

    // For arbitrary rawhtml pages that might not emit a state message, swap after load if no error fired.
    if (toolId === "rawhtml") {
      const token = state.runToken;
      stagingFrame.onload = () => {
        if (state.runToken !== token) return;
        if (state.pendingSwapSlot === stagingSlot && !state.rawRunErrored) {
          state.logs = state.stagingLogs.slice();
          renderConsole();
          clearErrorBanner();
          swapPreviewFrames();
        }
      };
    } else {
      stagingFrame.onload = null;
    }

    stagingFrame.srcdoc = srcdoc;
  }

  function showErrorBanner(analyzed) {
    state.currentError = analyzed;
    el.errorCard.hidden = false;
    el.errorLineBadge.textContent = analyzed.badge || analyzed.line + "번 줄";
    el.errorTitle.textContent = analyzed.title;
    el.errorExplanation.textContent = analyzed.explanation;
    el.errorHint.textContent = "힌트: " + analyzed.hint;
    el.errorRawCode.textContent = analyzed.raw;

    el.editorStatus.textContent = "잠깐 멈춤";
    el.editorStatus.className = "editor-status is-error";
    el.previewStatusDot.classList.add("is-paused");
    el.previewPausedTag.hidden = false;

    const canRecover = Boolean(state.lastGoodCode && state.lastGoodCode !== el.codeEditor.value);
    el.undoGoodBtn.hidden = !canRecover;
    el.errorRecoverBtn.hidden = !canRecover;

    // Track Step 2 intentional break milestone
    if (state.mode === "guided" && activeStep().id === "step-2") {
      state.stepFlags.brokeOnce = true;
      saveStore();
    }

    updateEditorChrome();
    renderMissions();
  }

  function clearErrorBanner() {
    state.currentError = null;
    el.errorCard.hidden = true;
    el.editorStatus.textContent = "잘 돌아가고 있어요";
    el.editorStatus.className = "editor-status";
    el.previewStatusDot.classList.remove("is-paused");
    el.previewPausedTag.hidden = true;
    el.undoGoodBtn.hidden = true;
  }

  function renderTrace() {
    const mode = state.mode === "guided"
      ? (activeStep().showTrace ? activeStep().traceMode : "none")
      : activeWbTool().traceMode;

    if (!mode || mode === "none" || !state.liveState) {
      el.tracePanel.hidden = true;
      return;
    }

    el.tracePanel.hidden = false;
    const st = state.liveState;

    if (mode === "status" && Array.isArray(st.statusSamples)) {
      el.traceTitle.textContent = "상황별 문구 실행 결과 (실제 상태문구 함수)";
      el.traceSub.textContent = "현재 = " + st.count + ", 목표 = " + st.goal;
      el.traceBody.innerHTML =
        '<div class="trace-rows">' +
        st.statusSamples
          .map((row, idx) => {
            const isLive =
              (idx === 0 && st.count === 0) ||
              (idx === 2 && st.count >= st.goal) ||
              (idx === 1 && st.count > 0 && st.count < st.goal);
            return (
              '<div class="trace-row' +
              (isLive ? " is-live" : "") +
              '"><span class="trace-cond">' +
              escapeHtml(row.label) +
              '</span><span class="trace-out">"' +
              escapeHtml(row.text) +
              '"</span></div>'
            );
          })
          .join("") +
        "</div>";
      return;
    }

    if (mode === "event") {
      el.traceTitle.textContent = "방금 버튼이 실행한 계산";
      el.traceSub.textContent = "더하기버튼 = [" + (st.buttons || []).join(", ") + "]";
      if (st.lastEvent && st.lastEvent.reset) {
        el.traceBody.innerHTML = '<div class="trace-event-pill">처음으로 버튼 → 현재 숫자를 0으로 돌렸어요.</div>';
      } else if (st.lastEvent) {
        const ev = st.lastEvent;
        el.traceBody.innerHTML =
          '<div class="trace-event-pill">눌렀을때(' +
          ev.prev +
          ", " +
          ev.delta +
          ") → <strong>" +
          ev.next +
          "</strong>" +
          (ev.clamped ? " &nbsp;(0 아래로 안 내려가게 막았어요)" : "") +
          "</div>";
      } else {
        el.traceBody.innerHTML = '<div class="trace-event-pill">오른쪽 버튼을 하나 눌러 보면 방금 일어난 계산이 여기 찍혀요.</div>';
      }
      return;
    }

    if (mode === "receipt") {
      el.traceTitle.textContent = "반복문·조건문 계산 결과";
      el.traceSub.textContent = "항목 " + st.count + "개";
      el.traceBody.innerHTML =
        '<div class="trace-event-pill">합계구하기(항목들) → <strong>' +
        Number(st.total || 0).toLocaleString() +
        "원</strong><br>예산메시지(" +
        Number(st.total || 0).toLocaleString() +
        ", " +
        Number(st.budget || 0).toLocaleString() +
        ') → <strong>"' +
        escapeHtml(st.message || "") +
        '"</strong></div>';
      return;
    }

    if (mode === "picker") {
      el.traceTitle.textContent = "무작위 뽑기 상태";
      el.traceSub.textContent = "후보 " + st.count + "개";
      el.traceBody.innerHTML =
        '<div class="trace-event-pill">' +
        (st.last
          ? '하나뽑기(후보, 직전값) → <strong>"' + escapeHtml(st.last) + '"</strong>'
          : "오른쪽 '하나 뽑기' 버튼을 누르면 실행 결과가 여기 보여요.") +
        "</div>";
      return;
    }

    el.tracePanel.hidden = true;
  }

  function renderConsole() {
    el.consoleCount.textContent = String(state.logs.length);
    el.consoleCount.hidden = state.logs.length === 0;
    if (!state.logs.length) {
      el.consoleList.innerHTML =
        '<li class="console-empty">아직 적은 쪽지가 없어요. 코드에 <code>console.log("안녕")</code>을 써 보면 여기에 보여요.</li>';
      return;
    }
    el.consoleList.innerHTML = state.logs
      .map(
        (entry) =>
          '<li class="console-line' +
          (entry.isError ? " is-err" : "") +
          '">' +
          escapeHtml(entry.text) +
          "</li>"
      )
      .join("");
  }

  function renderGlossary() {
    el.glossaryBody.innerHTML = C.GLOSSARY_GROUPS.map((group) => {
      return (
        '<h3 class="glossary-group-title">' +
        escapeHtml(group.title) +
        "</h3>" +
        group.items
          .map(
            (it) =>
              '<div class="glossary-item"><div class="glossary-term">' +
              escapeHtml(it.term) +
              '</div><p class="glossary-desc">' +
              escapeHtml(it.desc) +
              "</p></div>"
          )
          .join("")
      );
    }).join("");
  }

  function openDrawer(id) {
    const d = $(id);
    if (!d) return;
    d.hidden = false;
    if (id === "glossaryDrawer") el.glossaryBtn.setAttribute("aria-expanded", "true");
    if (id === "fullCodeDrawer") {
      populateFullCodeViewer();
      state.stepFlags.inspectedFullCode = true;
      saveStore();
      renderMissions();
    }
  }

  function closeDrawer(id) {
    const d = $(id);
    if (!d) return;
    d.hidden = true;
    if (id === "glossaryDrawer") el.glossaryBtn.setAttribute("aria-expanded", "false");
  }

  function populateFullCodeViewer() {
    const built = Builder.buildStandaloneSections(currentToolId(), el.codeEditor.value, state.profile.title);
    let ln = 0;
    const html = [];
    built.sections.forEach((sec) => {
      sec.text.split("\n").forEach((line) => {
        ln += 1;
        html.push(
          '<div class="fc-line sec-' +
            sec.kind +
            '"><span class="fc-num">' +
            ln +
            '</span><span class="fc-text">' +
            escapeHtml(line) +
            "</span></div>"
        );
      });
    });
    el.fullCodePre.innerHTML = html.join("");
    el.fullCodeDrawer.dataset.fullText = built.fullText;
    el.fullCodeDrawer.dataset.filename = built.filename;
  }

  function downloadCurrentTool() {
    const built = Builder.buildStandaloneSections(currentToolId(), el.codeEditor.value, state.profile.title);
    const blob = new Blob([built.fullText], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = built.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    state.stepFlags.downloadedOnce = true;
    state.metrics.lastDownloadName = built.filename;
    saveStore();
    renderMissions();
    if (state.mode === "guided" && activeStep().isExportStep) renderExportReceipt();
    showToast("'" + built.filename + "' 파일로 저장했어요. 더블클릭하면 혼자 열려요.");
  }

  function goToStep(idx) {
    // Capture current step's personalized counter values before moving (only when code is healthy)
    if (state.mode === "guided" && currentToolId() === "counter" && !state.currentError) {
      syncProfileFromCounterCode(el.codeEditor.value, state.liveState);
    }
    state.mode = "guided";
    state.stepIndex = Math.max(0, Math.min(C.GUIDED_STEPS.length - 1, idx));
    state.liveState = null;
    state.lastGoodCode = "";
    saveStore();

    renderTopNav();
    renderWorkbenchTabs();
    renderLesson();

    const step = activeStep();
    // Always regenerate code from carried-over profile if user hasn't manually diverged on this step yet
    const code = typeof state.stepCodes[step.id] === "string"
      ? state.stepCodes[step.id]
      : step.buildCode(state.profile);
    el.codeEditor.value = code;
    el.codeEditor.selectionStart = 0;
    el.codeEditor.selectionEnd = 0;
    state.lastGoodCode = code;
    state.pendingCode = code;
    updateEditorChrome();
    runCodeNow();
  }

  function openWorkbench(toolId) {
    if (state.mode === "guided" && currentToolId() === "counter" && !state.currentError) {
      syncProfileFromCounterCode(el.codeEditor.value, state.liveState);
    }
    state.mode = "workbench";
    state.workbenchToolId = C.WORKBENCH_TOOLS.some((t) => t.id === toolId) ? toolId : "counter";
    state.liveState = null;
    state.lastGoodCode = "";
    saveStore();

    renderTopNav();
    renderWorkbenchTabs();
    renderLesson();

    const tool = activeWbTool();
    const code = typeof state.wbCodes[tool.id] === "string"
      ? state.wbCodes[tool.id]
      : tool.defaultCode(state.profile);
    el.codeEditor.value = code;
    el.codeEditor.selectionStart = 0;
    el.codeEditor.selectionEnd = 0;
    state.lastGoodCode = code;
    state.pendingCode = code;
    updateEditorChrome();
    runCodeNow();
  }

  function injectIntentionalBreak() {
    const code = el.codeEditor.value;
    const lines = code.split("\n");
    const idx = lines.findIndex((l) => l.includes("const 제목"));
    if (idx !== -1 && lines[idx].match(/";\s*$/)) {
      lines[idx] = lines[idx].replace(/";\s*$/, ";");
      setEditorValue(lines.join("\n"), true);
      el.codeEditor.selectionStart = 0;
      el.codeEditor.selectionEnd = 0;
      updateEditorChrome();
      showToast("1번 줄 끝의 따옴표 하나를 일부러 지웠어요. 아래 쪽지를 읽어 보세요.");
      return;
    }
    if (idx !== -1 && lines[idx].includes('"')) {
      lines[idx] = lines[idx].replace('"', "");
      setEditorValue(lines.join("\n"), true);
      showToast("따옴표 하나를 일부러 지웠어요. 아래 쪽지를 읽어 보세요.");
      return;
    }
    setEditorValue(code + '\nconsole.log(없는이름);', true);
    showToast("없는 이름을 일부러 불러 봤어요. 아래 쪽지를 읽어 보세요.");
  }

  // Receive real execution reports from the sandboxed iframes (active or staging)
  window.addEventListener("message", (ev) => {
    const d = ev && ev.data;
    if (!d || !d.__fourthNight) return;
    const isFromActive = ev.source === getActiveFrame().contentWindow;
    const isFromStaging = ev.source === getStagingFrame().contentWindow;
    if (!isFromActive && !isFromStaging) return;

    if (d.type === "log") {
      if (isFromStaging) {
        state.stagingLogs.push({ text: String(d.text), isError: false });
      } else {
        state.logs.push({ text: String(d.text), isError: false });
        renderConsole();
      }
      return;
    }

    if (d.type === "contract") {
      if (isFromStaging) state.pendingSwapSlot = null;
      const analyzed = Analyzer.analyzeError(
        {
          name: "ContractError",
          message: d.message,
          explanation: d.explanation,
          hint: d.hint,
          rawDetail: d.message,
          line: 1
        },
        el.codeEditor.value
      );
      showErrorBanner(analyzed);
      return;
    }

    if (d.type === "error") {
      if (isFromStaging) {
        state.pendingSwapSlot = null;
        state.rawRunErrored = true;
      }
      const analyzed = Analyzer.analyzeError(
        { name: d.name, message: d.message, line: d.line },
        el.codeEditor.value,
        ["제목", "단위", "목표", "강조색", "더하기버튼", "새로고침해도남기기", "꼬리말", "상태문구", "눌렀을때", "가게이름", "오늘예산", "항목들", "후보"]
      );
      const baseLogs = isFromStaging ? state.stagingLogs : state.logs;
      baseLogs.push({ text: analyzed.raw, isError: true });
      state.logs = baseLogs.slice();
      renderConsole();
      showErrorBanner(analyzed);
      return;
    }

    if (d.type === "state") {
      const hadError = Boolean(state.currentError);
      const brokeBefore = Boolean(state.stepFlags.brokeOnce);
      if (isFromStaging) {
        state.logs = state.stagingLogs.slice();
        renderConsole();
        swapPreviewFrames();
        state.lastGoodCode = state.pendingCode || el.codeEditor.value;
        clearErrorBanner();
      } else if (!state.currentError) {
        clearErrorBanner();
      }

      state.liveState = d.state;

      if (d.toolId === "counter" && isFromStaging) {
        syncProfileFromCounterCode(state.lastGoodCode, d.state);
      }

      if (d.sourceEvent === "click" && state.mode === "guided") {
        state.stepFlags.userClickedPreview = true;
        if (activeStep().id === "step-4" && Array.isArray(d.state.buttons) && d.state.buttons.join(",") !== "1,2") {
          state.stepFlags.buttonClickedAfterChange = true;
        }
      }

      if (brokeBefore && state.mode === "guided" && activeStep().id === "step-2" && !state.stepFlags.fixedAfterBreak) {
        state.stepFlags.fixedAfterBreak = true;
        state.metrics.errorsFixed += 1;
        showToast("직접 고쳐서 다시 살려냈어요!");
      } else if (hadError) {
        state.metrics.errorsFixed += 1;
      }

      if (state.mobileView === "code" && d.sourceEvent === "init") {
        el.mobilePreviewDot.hidden = false;
      }

      saveStore();
      renderTrace();
      renderMissions();
      if (state.mode === "guided" && activeStep().isExportStep) renderExportReceipt();
      updateEditorChrome();
    }
  });

  // Wire UI Events
  el.brandResetBtn.addEventListener("click", () => goToStep(0));
  el.themeBtn.addEventListener("click", () => applyTheme(state.theme === "dark" ? "light" : "dark"));
  el.glossaryBtn.addEventListener("click", () => openDrawer("glossaryDrawer"));
  el.workbenchDownloadBtn.addEventListener("click", downloadCurrentTool);
  el.downloadHtmlBtn.addEventListener("click", downloadCurrentTool);
  el.drawerDownloadBtn.addEventListener("click", downloadCurrentTool);
  el.inspectFullCodeBtn.addEventListener("click", () => openDrawer("fullCodeDrawer"));

  el.copyFullCodeBtn.addEventListener("click", () => {
    const text = el.fullCodeDrawer.dataset.fullText || "";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("전체 HTML 코드를 복사했어요."),
        () => showToast("복사에 실패했어요. 직접 선택해서 복사하거나 파일로 저장해 주세요.")
      );
    } else {
      showToast("파일로 저장(.html) 버튼을 써 주세요.");
    }
  });

  document.querySelectorAll("[data-close-drawer]").forEach((node) => {
    node.addEventListener("click", () => closeDrawer(node.getAttribute("data-close-drawer")));
  });

  document.querySelectorAll("[data-open-tool]").forEach((node) => {
    node.addEventListener("click", () => openWorkbench(node.getAttribute("data-open-tool")));
  });

  document.querySelectorAll(".mobile-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.getAttribute("data-mobile-view");
      state.mobileView = view;
      el.desk.setAttribute("data-mobile-view", view);
      document.querySelectorAll(".mobile-tab").forEach((b) => {
        const active = b.getAttribute("data-mobile-view") === view;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (view === "preview") el.mobilePreviewDot.hidden = true;
    });
  });

  el.breakDemoBtn.addEventListener("click", injectIntentionalBreak);
  el.hintBtn.addEventListener("click", () => {
    el.hintBox.hidden = !el.hintBox.hidden;
    el.hintBtn.textContent = el.hintBox.hidden ? "힌트 보기" : "힌트 접기";
  });

  el.resetStepBtn.addEventListener("click", () => {
    if (state.mode === "guided") {
      const step = activeStep();
      delete state.stepCodes[step.id];
      const next = step.buildCode(state.profile);
      setEditorValue(next, true);
      showToast("이 단계의 시작 코드로 돌렸어요.");
    } else {
      const tool = activeWbTool();
      delete state.wbCodes[tool.id];
      setEditorValue(tool.defaultCode(state.profile), true);
      showToast("처음 코드로 돌렸어요.");
    }
  });

  el.prevStepBtn.addEventListener("click", () => goToStep(state.stepIndex - 1));
  el.nextStepBtn.addEventListener("click", () => goToStep(state.stepIndex + 1));

  el.runBtn.addEventListener("click", runCodeNow);
  el.previewReloadBtn.addEventListener("click", runCodeNow);

  function recoverLastGood() {
    if (!state.lastGoodCode) return;
    setEditorValue(state.lastGoodCode, true);
    showToast("방금 전 잘 돌아가던 코드로 되돌렸어요.");
  }
  el.undoGoodBtn.addEventListener("click", recoverLastGood);
  el.errorRecoverBtn.addEventListener("click", recoverLastGood);

  el.consoleToggleBtn.addEventListener("click", () => {
    state.consoleOpen = !state.consoleOpen;
    el.consolePanel.hidden = !state.consoleOpen;
    el.consoleToggleBtn.setAttribute("aria-expanded", state.consoleOpen ? "true" : "false");
  });

  el.consoleClearBtn.addEventListener("click", () => {
    state.logs = [];
    renderConsole();
  });

  el.clearProgressBtn.addEventListener("click", () => {
    if (!window.confirm("이 브라우저에 저장해 둔 코드와 확인 기록을 모두 비우고 처음부터 열까요?")) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    const fresh = freshState();
    Object.assign(state, fresh);
    applyTheme("dark");
    goToStep(0);
    showToast("처음 상태로 깔끔하게 비웠어요.");
  });

  // Editor keyboard & sync events
  el.codeEditor.addEventListener("input", () => {
    updateEditorChrome();
    scheduleRun();
  });
  el.codeEditor.addEventListener("click", updateEditorChrome);
  el.codeEditor.addEventListener("keyup", updateEditorChrome);
  el.codeEditor.addEventListener("scroll", updateEditorChrome);
  el.codeEditor.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      runCodeNow();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const start = el.codeEditor.selectionStart;
      const end = el.codeEditor.selectionEnd;
      const val = el.codeEditor.value;
      if (start === end && !e.shiftKey) {
        el.codeEditor.value = val.slice(0, start) + "  " + val.slice(end);
        el.codeEditor.selectionStart = el.codeEditor.selectionEnd = start + 2;
      } else {
        const lineStart = val.lastIndexOf("\n", start - 1) + 1;
        const lineEndRaw = val.indexOf("\n", end);
        const lineEnd = lineEndRaw === -1 ? val.length : lineEndRaw;
        const chunk = val.slice(lineStart, lineEnd);
        const lines = chunk.split("\n");
        const updated = e.shiftKey
          ? lines.map((l) => (l.startsWith("  ") ? l.slice(2) : l.startsWith("\t") ? l.slice(1) : l))
          : lines.map((l) => "  " + l);
        const joined = updated.join("\n");
        el.codeEditor.value = val.slice(0, lineStart) + joined + val.slice(lineEnd);
        el.codeEditor.selectionStart = lineStart;
        el.codeEditor.selectionEnd = lineStart + joined.length;
      }
      updateEditorChrome();
      scheduleRun();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDrawer("glossaryDrawer");
      closeDrawer("fullCodeDrawer");
    }
  });

  // Boot
  renderGlossary();
  applyTheme(state.theme);
  if (state.mode === "workbench") {
    openWorkbench(state.workbenchToolId);
  } else {
    goToStep(state.stepIndex);
  }
})();
