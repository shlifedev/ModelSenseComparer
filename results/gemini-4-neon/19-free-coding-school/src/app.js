// out/src/app.js
// Main application controller: state persistence, accessible editor + mobile
// coding keypad, touch/keyboard game inputs, progressive hints, modals,
// progress JSON import/export, standalone HTML download, and ?demo=1 / ?verify=1 routing.
(function (root) {
  'use strict';

  const School = (root.School = root.School || {});
  const STORAGE_KEY = 'free_coding_school_v1';

  // Lessons whose clean starter adds new object/array scaffolding compared to N-1
  const SCAFFOLD_LESSONS = new Set([5, 8, 9, 10, 11, 12]);

  function safeLoadState() {
    try {
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            currentLessonId: Number(parsed.currentLessonId) || 1,
            codes: parsed.codes && typeof parsed.codes === 'object' ? parsed.codes : {},
            passed: parsed.passed && typeof parsed.passed === 'object' ? parsed.passed : {},
            gameTitle: typeof parsed.gameTitle === 'string' ? parsed.gameTitle : '내가 만든 밤하늘 별빛 모으기'
          };
        }
      }
    } catch (_) {}
    return {
      currentLessonId: 1,
      codes: {},
      passed: {},
      gameTitle: '내가 만든 밤하늘 별빛 모으기'
    };
  }

  function safeSaveState(state) {
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initApp() {
    const params = new URLSearchParams(root.location.search || '');
    const isVerify = params.get('verify') === '1';
    const isDemo = params.get('demo') === '1';

    // Render printable teacher sheet into the print-only container right away
    const printContainer = document.getElementById('printableTeacherPlan');
    if (printContainer && School.teacherPlan) {
      printContainer.innerHTML = School.teacherPlan.getTeacherPlanHtml();
    }

    if (isVerify) {
      School.verifyMode.runVerifyMode();
      return;
    }

    const lessons = School.lessons || [];
    const state = safeLoadState();

    // DOM references
    const workspaceEl = document.getElementById('mainWorkspace');
    const lessonPickerLabel = document.getElementById('lessonPickerLabel');
    const lessonEyebrow = document.getElementById('lessonEyebrow');
    const lessonTitleEl = document.getElementById('lessonTitle');
    const lessonProseEl = document.getElementById('lessonProse');
    const lessonGoalsEl = document.getElementById('lessonGoals');
    const hintsListEl = document.getElementById('hintsList');
    const btnNextHint = document.getElementById('btnNextHint');
    const exportCardEl = document.getElementById('exportCard');
    const exportTitleInput = document.getElementById('exportTitleInput');
    const btnExportGame = document.getElementById('btnExportGame');
    const btnPrevLesson = document.getElementById('btnPrevLesson');
    const btnNextLesson = document.getElementById('btnNextLesson');

    const canvas = document.getElementById('gameCanvas');
    const btnRun = document.getElementById('btnRun');
    const btnGrade = document.getElementById('btnGrade');
    const btnStop = document.getElementById('btnStop');
    const btnMute = document.getElementById('btnMute');
    const btnResetCode = document.getElementById('btnResetCode');
    const feedbackBox = document.getElementById('feedbackBox');
    const logStrip = document.getElementById('logStrip');
    const srLive = document.getElementById('srLive');
    const carryNoteEl = document.getElementById('carryNote');

    const codeEditor = document.getElementById('codeEditor');
    const lineGutter = document.getElementById('lineGutter');
    const tabIndentCheckbox = document.getElementById('tabIndentCheckbox');

    const renderer = School.renderer.createRenderer(canvas);
    let currentLesson = lessons[0];
    let revealedHints = 0;
    let errorLine = null;
    let recentLogs = [];
    let autoPilot = false;
    let lastFrameState = null;

    // Live keyboard + touch input state
    const inputKeys = {
      left: false,
      right: false,
      up: false,
      down: false,
      space: false,
      restart: false
    };

    function announce(text) {
      if (!srLive) return;
      srLive.textContent = '';
      setTimeout(() => { srLive.textContent = text; }, 20);
    }

    function getLessonById(id) {
      for (let i = 0; i < lessons.length; i++) {
        if (lessons[i].id === id) return lessons[i];
      }
      return lessons[0];
    }

    function updateLineNumbers() {
      const lines = (codeEditor.value || '').split('\n').length;
      let html = '';
      for (let i = 1; i <= lines; i++) {
        const cls = i === errorLine ? 'line-num is-error-line' : 'line-num';
        html += '<span class="' + cls + '">' + i + '</span>';
      }
      lineGutter.innerHTML = html;
      lineGutter.scrollTop = codeEditor.scrollTop;
    }

    function jumpToLine(lineNum) {
      if (!lineNum || lineNum < 1) return;
      setMobileTab('code');
      const lines = codeEditor.value.split('\n');
      const target = Math.min(lineNum, lines.length);
      let startPos = 0;
      for (let i = 0; i < target - 1; i++) {
        startPos += lines[i].length + 1;
      }
      const endPos = startPos + lines[target - 1].length;
      codeEditor.focus();
      codeEditor.setSelectionRange(startPos, endPos);
      // Approximate scroll position
      const lineHeight = 23;
      codeEditor.scrollTop = Math.max(0, (target - 4) * lineHeight);
      lineGutter.scrollTop = codeEditor.scrollTop;
    }

    function setFeedback(kind, title, bodyHtml, extraHtml) {
      feedbackBox.hidden = false;
      feedbackBox.className = 'feedback-box ' + (kind ? 'is-' + kind : '');
      feedbackBox.innerHTML =
        '<div class="feedback-title"><span>' + escapeHtml(title) + '</span></div>' +
        '<div>' + bodyHtml + '</div>' +
        (extraHtml || '');
    }

    function clearFeedback() {
      feedbackBox.hidden = true;
      feedbackBox.innerHTML = '';
    }

    function renderLogs() {
      if (recentLogs.length === 0) {
        logStrip.hidden = true;
        logStrip.textContent = '';
      } else {
        logStrip.hidden = false;
        logStrip.textContent = recentLogs.join('\n');
        logStrip.scrollTop = logStrip.scrollHeight;
      }
    }

    // Live sandbox runner
    const liveRunner = School.sandbox.createLiveRunner({
      onReady: function (msg) {
        recentLogs = [];
        if (msg.initLogs && msg.initLogs.length) {
          recentLogs = msg.initLogs.slice(-15);
        }
        renderLogs();
        if (msg.initSounds) {
          for (let i = 0; i < msg.initSounds.length; i++) School.audio.play(msg.initSounds[i]);
        }
      },
      onFrame: function (frame) {
        lastFrameState = frame;
        renderer.renderFrame(frame);
        if (frame.sounds && frame.sounds.length) {
          for (let i = 0; i < frame.sounds.length; i++) School.audio.play(frame.sounds[i]);
        }
        if (frame.logs && frame.logs.length) {
          for (let i = 0; i < frame.logs.length; i++) {
            recentLogs.push(frame.logs[i]);
          }
          if (recentLogs.length > 20) recentLogs = recentLogs.slice(-20);
          renderLogs();
        }
      },
      onError: function (err) {
        errorLine = err.line || null;
        updateLineNumbers();
        btnStop.disabled = true;

        const jumpBtn = err.line
          ? '<button type="button" class="btn btn-sm" id="btnJumpErrLine">' + err.line + '번째 줄로 이동</button>'
          : '';
        const rawDetails = err.raw
          ? '<details class="feedback-raw"><summary>원래 자바스크립트 오류 원문 보기</summary><code>' + escapeHtml(err.raw) + '</code></details>'
          : '';

        setFeedback(
          'error',
          err.title,
          '<p style="margin:0 0 6px">' + escapeHtml(err.message) + '</p>' +
          (err.tip ? '<div class="feedback-tip">💡 ' + escapeHtml(err.tip) + '</div>' : ''),
          '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' + jumpBtn + '</div>' + rawDetails
        );

        const jumpEl = document.getElementById('btnJumpErrLine');
        if (jumpEl && err.line) {
          jumpEl.addEventListener('click', () => jumpToLine(err.line));
        }
        announce(err.title + '. ' + err.message);
      }
    });

    // Optional autopilot keys used in ?demo=1 final showcase (user keys override!)
    function computeEffectiveKeys() {
      const userPressing = inputKeys.left || inputKeys.right || inputKeys.up || inputKeys.down || inputKeys.space || inputKeys.restart;
      if (!autoPilot || userPressing || !lastFrameState) {
        return {
          left: inputKeys.left,
          right: inputKeys.right,
          up: inputKeys.up,
          down: inputKeys.down,
          space: inputKeys.space,
          restart: inputKeys.restart
        };
      }

      const cmds = lastFrameState.commands || [];
      let pl = null;
      const stars = [];
      const meteors = [];
      for (let i = 0; i < cmds.length; i++) {
        const c = cmds[i];
        if (c.type === 'player') pl = c;
        else if (c.type === 'star') stars.push(c);
        else if (c.type === 'meteor') meteors.push(c);
      }
      const out = { left: false, right: false, up: false, down: false, space: false, restart: false };
      if (!pl) return out;

      // Dodge very close meteor first
      let danger = null;
      let bestDangerD = 78;
      for (let i = 0; i < meteors.length; i++) {
        const d = Math.hypot(pl.x - meteors[i].x, pl.y - meteors[i].y);
        if (d < bestDangerD) { bestDangerD = d; danger = meteors[i]; }
      }
      if (danger) {
        if (pl.x < danger.x) out.left = true; else out.right = true;
        if (pl.y < danger.y) out.up = true; else out.down = true;
        out.space = true;
        return out;
      }

      // Otherwise steer smoothly to nearest star
      let target = null;
      let bestD = Infinity;
      for (let i = 0; i < stars.length; i++) {
        const d = Math.hypot(pl.x - stars[i].x, pl.y - stars[i].y);
        if (d < bestD) { bestD = d; target = stars[i]; }
      }
      if (target) {
        if (pl.x < target.x - 6) out.right = true;
        else if (pl.x > target.x + 6) out.left = true;
        if (pl.y < target.y - 6) out.down = true;
        else if (pl.y > target.y + 6) out.up = true;
      }
      return out;
    }

    function runCode(options) {
      const opts = options || {};
      errorLine = null;
      updateLineNumbers();
      renderer.resetEffects();
      if (!opts.keepFeedback) clearFeedback();
      btnStop.disabled = false;
      liveRunner.start(codeEditor.value, computeEffectiveKeys);
      if (opts.switchToStageOnMobile) {
        setMobileTab('stage');
      }
      if (!opts.silent) {
        announce('코드를 실행했어요.');
      }
    }

    function stopCode() {
      autoPilot = false;
      liveRunner.stop();
      btnStop.disabled = true;
      announce('실행을 멈췄어요.');
    }

    async function gradeCurrentCode(options) {
      const opts = options || {};
      errorLine = null;
      updateLineNumbers();
      btnGrade.disabled = true;
      btnGrade.textContent = '동작 검사 중...';

      const result = await School.grader.gradeLesson(currentLesson, codeEditor.value);

      btnGrade.disabled = false;
      btnGrade.textContent = '✓ 동작 채점하기';

      if (result.error) {
        errorLine = result.error.line || null;
        updateLineNumbers();
        const jumpBtn = result.error.line
          ? '<button type="button" class="btn btn-sm" id="btnJumpGradeErr">' + result.error.line + '번째 줄로 이동</button>'
          : '';
        setFeedback(
          'error',
          result.error.title,
          '<p style="margin:0 0 6px">' + escapeHtml(result.error.message) + '</p>' +
          (result.error.tip ? '<div class="feedback-tip">💡 ' + escapeHtml(result.error.tip) + '</div>' : ''),
          jumpBtn ? '<div style="margin-top:8px">' + jumpBtn + '</div>' : ''
        );
        const je = document.getElementById('btnJumpGradeErr');
        if (je) je.addEventListener('click', () => jumpToLine(result.error.line));
        announce('채점 중 오류: ' + result.error.title);
        return result;
      }

      if (result.pass) {
        state.passed[currentLesson.id] = true;
        state.codes[currentLesson.id] = codeEditor.value;
        safeSaveState(state);
        if (!opts.silentAudio) School.audio.play('pass');

        const isLast = currentLesson.id === lessons[lessons.length - 1].id;
        const nextBtnHtml = isLast
          ? '<button type="button" class="btn btn-primary btn-sm" id="btnFeedbackExport">내 게임 HTML 파일로 저장하기</button>'
          : '<button type="button" class="btn btn-primary btn-sm" id="btnFeedbackNext">다음 레슨으로 →</button>';

        setFeedback(
          'pass',
          '통과했어요!',
          '<p style="margin:0">' + escapeHtml(result.message) + '</p>',
          '<div class="feedback-next-hook"><span>' + escapeHtml(currentLesson.nextHook) + '</span>' + nextBtnHtml + '</div>'
        );

        const nextEl = document.getElementById('btnFeedbackNext');
        if (nextEl) {
          nextEl.addEventListener('click', () => goToNextLesson());
        }
        const expEl = document.getElementById('btnFeedbackExport');
        if (expEl) {
          expEl.addEventListener('click', () => {
            School.exporter.downloadStandaloneHtml(codeEditor.value, {
              title: (exportTitleInput && exportTitleInput.value) || state.gameTitle
            });
          });
        }

        renderLessonHeaderMeta();
        if (isLast && exportCardEl) exportCardEl.hidden = false;
        announce('통과했어요! ' + result.message);
      } else {
        setFeedback(
          'warn',
          '조금만 더 고쳐 볼까요?',
          '<p style="margin:0">' + escapeHtml(result.message) + '</p>',
          '<div class="feedback-tip">막히면 왼쪽 교재 아래의 <strong>단계별 힌트</strong>를 1단계부터 열어 보세요.</div>'
        );
        announce('아직 통과하지 않았어요. ' + result.message);
      }

      // Also run live so learner sees their latest code in action!
      liveRunner.start(codeEditor.value, computeEffectiveKeys);
      btnStop.disabled = false;
      return result;
    }

    function renderHints() {
      const hints = currentLesson.hints || [];
      let html = '';
      for (let i = 0; i < revealedHints && i < hints.length; i++) {
        const h = hints[i];
        html += '<div class="hint-card">';
        html += '<div class="hint-card-label">' + escapeHtml(h.label) + '</div>';
        html += '<p>' + escapeHtml(h.text) + '</p>';
        if (h.code) {
          html += '<pre class="hint-code"><code>' + escapeHtml(h.code) + '</code></pre>';
        }
        if (i === hints.length - 1) {
          html += '<div class="hint-apply-row"><button type="button" class="btn btn-sm" id="btnApplyRefCode">이 레슨 예시 코드 전체 불러오기</button></div>';
        }
        html += '</div>';
      }
      hintsListEl.innerHTML = html;

      const applyBtn = document.getElementById('btnApplyRefCode');
      if (applyBtn) {
        applyBtn.addEventListener('click', () => {
          codeEditor.value = currentLesson.referenceCode;
          state.codes[currentLesson.id] = codeEditor.value;
          safeSaveState(state);
          updateLineNumbers();
          runCode();
          announce('예시 코드를 편집기에 불러와 실행했어요.');
        });
      }

      if (revealedHints >= hints.length) {
        btnNextHint.disabled = true;
        btnNextHint.textContent = '모든 힌트를 열었어요 (4/4)';
      } else {
        btnNextHint.disabled = false;
        const nextLabel = hints[revealedHints].label;
        btnNextHint.textContent = '힌트 열기 · ' + nextLabel;
      }
    }

    function revealHintLevel(level) {
      const maxH = (currentLesson.hints || []).length;
      revealedHints = Math.min(maxH, Math.max(revealedHints, level));
      renderHints();
      if (hintsListEl.lastElementChild) {
        hintsListEl.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      announce('힌트 ' + revealedHints + '단계를 열었어요.');
    }

    function renderLessonHeaderMeta() {
      const passed = !!state.passed[currentLesson.id];
      const passedCount = Object.keys(state.passed).filter((k) => state.passed[k]).length;
      lessonPickerLabel.textContent = '레슨 ' + currentLesson.id + '/' + lessons.length + ' · ' + currentLesson.title;
      lessonEyebrow.innerHTML =
        '<span class="pill">레슨 ' + currentLesson.id + ' / ' + lessons.length + '</span>' +
        '<span>' + escapeHtml(currentLesson.concept) + ' · 약 ' + currentLesson.estMinutes + '분</span>' +
        (passed ? '<span class="pill pill-passed">✓ 완료함</span>' : '') +
        '<span style="margin-left:auto;font-size:0.8rem">완료 ' + passedCount + '/' + lessons.length + '</span>';
    }

    function renderCarryNote(mode, prevLessonId) {
      if (!carryNoteEl) return;
      if (mode === 'carried') {
        carryNoteEl.hidden = false;
        carryNoteEl.innerHTML =
          '<span>앞 레슨(' + prevLessonId + ')에서 직접 만든 코드를 이어받았어요.</span>' +
          '<button type="button" class="btn btn-sm" id="btnUseStarter">이 레슨 기본 틀로 바꾸기</button>';
        document.getElementById('btnUseStarter').addEventListener('click', () => {
          codeEditor.value = currentLesson.starterCode;
          state.codes[currentLesson.id] = codeEditor.value;
          safeSaveState(state);
          carryNoteEl.hidden = true;
          updateLineNumbers();
          runCode();
        });
      } else if (mode === 'scaffold-with-prev') {
        carryNoteEl.hidden = false;
        carryNoteEl.innerHTML =
          '<span>새 요소가 추가된 연속 코드로 준비했어요.</span>' +
          '<button type="button" class="btn btn-sm" id="btnPullPrev">내 레슨 ' + prevLessonId + ' 코드 그대로 가져오기</button>';
        document.getElementById('btnPullPrev').addEventListener('click', () => {
          if (state.codes[prevLessonId]) {
            codeEditor.value = state.codes[prevLessonId];
            state.codes[currentLesson.id] = codeEditor.value;
            safeSaveState(state);
            carryNoteEl.hidden = true;
            updateLineNumbers();
            runCode();
          }
        });
      } else {
        carryNoteEl.hidden = true;
        carryNoteEl.innerHTML = '';
      }
    }

    function loadLesson(lessonId, options) {
      const opts = options || {};
      autoPilot = false;
      currentLesson = getLessonById(lessonId);
      state.currentLessonId = currentLesson.id;

      errorLine = null;
      revealedHints = 0;
      clearFeedback();

      renderLessonHeaderMeta();
      lessonTitleEl.textContent = currentLesson.title;
      lessonProseEl.innerHTML = currentLesson.storyHtml;
      lessonGoalsEl.innerHTML = currentLesson.goals.map((g) => '<li>' + escapeHtml(g) + '</li>').join('');
      renderHints();

      // Decide starting code: saved code -> carried-over from passed N-1 -> starterCode
      const prevId = currentLesson.id - 1;
      const saved = !opts.forceStarter && state.codes[currentLesson.id];
      if (saved) {
        codeEditor.value = saved;
        renderCarryNote(null);
      } else if (!opts.forceStarter && opts.fromNext && state.codes[prevId] && !SCAFFOLD_LESSONS.has(currentLesson.id)) {
        codeEditor.value = state.codes[prevId];
        state.codes[currentLesson.id] = codeEditor.value;
        renderCarryNote('carried', prevId);
      } else {
        codeEditor.value = currentLesson.starterCode;
        if (!opts.forceStarter && opts.fromNext && state.codes[prevId] && SCAFFOLD_LESSONS.has(currentLesson.id)) {
          renderCarryNote('scaffold-with-prev', prevId);
        } else {
          renderCarryNote(null);
        }
      }

      if (!opts.forceStarter) safeSaveState(state);

      // Export card is always highlighted on the final lesson
      const isLast = currentLesson.id === lessons[lessons.length - 1].id;
      if (exportCardEl) {
        exportCardEl.hidden = !isLast;
      }
      if (exportTitleInput) {
        exportTitleInput.value = state.gameTitle;
      }

      btnPrevLesson.disabled = currentLesson.id <= lessons[0].id;
      btnNextLesson.disabled = currentLesson.id >= lessons[lessons.length - 1].id;

      updateLineNumbers();
      if (!opts.noAutoRun) {
        runCode({ silent: true });
      }
      if (!opts.silent) {
        announce('레슨 ' + currentLesson.id + ', ' + currentLesson.title + '을 열었어요.');
      }
    }

    function goToNextLesson() {
      if (currentLesson.id < lessons[lessons.length - 1].id) {
        loadLesson(currentLesson.id + 1, { fromNext: true });
        setMobileTab('textbook');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    // Mobile tab switching
    function setMobileTab(tabName) {
      if (!workspaceEl) return;
      workspaceEl.setAttribute('data-mobile-tab', tabName);
      document.querySelectorAll('.mobile-tab').forEach((btn) => {
        const active = btn.getAttribute('data-tab') === tabName;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    document.querySelectorAll('.mobile-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-tab');
        setMobileTab(t);
        if (t === 'stage') {
          runCode({ silent: true, keepFeedback: true });
        }
      });
    });

    // Editor events (scroll sync, auto-indent on Enter, optional Tab indent, shortcuts)
    codeEditor.addEventListener('input', () => {
      errorLine = null;
      state.codes[currentLesson.id] = codeEditor.value;
      safeSaveState(state);
      updateLineNumbers();
    });

    codeEditor.addEventListener('scroll', () => {
      lineGutter.scrollTop = codeEditor.scrollTop;
    });

    function insertTextAtCursor(insertStr, cursorBack) {
      const start = codeEditor.selectionStart;
      const end = codeEditor.selectionEnd;
      const val = codeEditor.value;
      codeEditor.value = val.slice(0, start) + insertStr + val.slice(end);
      const pos = start + insertStr.length - (cursorBack || 0);
      codeEditor.setSelectionRange(pos, pos);
      codeEditor.focus();
      state.codes[currentLesson.id] = codeEditor.value;
      safeSaveState(state);
      updateLineNumbers();
    }

    codeEditor.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + Enter => Run
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) gradeCurrentCode();
        else runCode();
        return;
      }

      // Auto-indent on Enter
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        const start = codeEditor.selectionStart;
        const before = codeEditor.value.slice(0, start);
        const lineStart = before.lastIndexOf('\n') + 1;
        const currentLine = before.slice(lineStart);
        const indentMatch = currentLine.match(/^(\s*)/);
        let indent = indentMatch ? indentMatch[1] : '';
        if (/\{\s*$/.test(currentLine)) indent += '  ';
        e.preventDefault();
        insertTextAtCursor('\n' + indent, 0);
        return;
      }

      // Esc disables Tab-indent mode cleanly so keyboard users are NEVER trapped
      if (e.key === 'Escape' && tabIndentCheckbox && tabIndentCheckbox.checked) {
        tabIndentCheckbox.checked = false;
        announce('Tab 들여쓰기를 껐어요. 이제 Tab 키로 편집기 밖으로 나갈 수 있어요.');
        return;
      }

      // Optional Tab indent (OFF by default for WCAG 2.1.2 No Keyboard Trap)
      if (e.key === 'Tab' && tabIndentCheckbox && tabIndentCheckbox.checked) {
        e.preventDefault();
        insertTextAtCursor('  ', 0);
        return;
      }

      // Ctrl+] indent
      if ((e.ctrlKey || e.metaKey) && e.key === ']') {
        e.preventDefault();
        insertTextAtCursor('  ', 0);
      }
    });

    // Quick-symbol mobile/touch coding keypad
    document.querySelectorAll('.sym-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ins = btn.getAttribute('data-insert');
        const back = Number(btn.getAttribute('data-back') || 0);
        if (ins === '__RUN__') {
          runCode({ switchToStageOnMobile: true });
          return;
        }
        insertTextAtCursor(ins, back);
      });
    });

    // Main action buttons
    btnRun.addEventListener('click', () => runCode({ switchToStageOnMobile: false }));
    btnGrade.addEventListener('click', () => gradeCurrentCode());
    const btnMobileRun = document.getElementById('btnMobileRun');
    const btnMobileGrade = document.getElementById('btnMobileGrade');
    if (btnMobileRun) {
      btnMobileRun.addEventListener('click', () => runCode({ switchToStageOnMobile: true }));
    }
    if (btnMobileGrade) {
      btnMobileGrade.addEventListener('click', () => {
        setMobileTab('stage');
        gradeCurrentCode();
      });
    }
    btnStop.addEventListener('click', () => stopCode());
    btnMute.addEventListener('click', () => {
      const next = !School.audio.isMuted();
      School.audio.setMuted(next);
      btnMute.textContent = next ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
      btnMute.setAttribute('aria-pressed', next ? 'true' : 'false');
    });
    btnResetCode.addEventListener('click', () => {
      codeEditor.value = currentLesson.starterCode;
      state.codes[currentLesson.id] = codeEditor.value;
      safeSaveState(state);
      renderCarryNote(null);
      updateLineNumbers();
      runCode();
      announce('이 레슨의 처음 코드로 되돌렸어요.');
    });

    btnNextHint.addEventListener('click', () => {
      revealHintLevel(revealedHints + 1);
    });
    btnPrevLesson.addEventListener('click', () => {
      if (currentLesson.id > lessons[0].id) {
        loadLesson(currentLesson.id - 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
    btnNextLesson.addEventListener('click', () => goToNextLesson());

    if (btnExportGame) {
      btnExportGame.addEventListener('click', () => {
        const title = (exportTitleInput && exportTitleInput.value.trim()) || '내가 만든 밤하늘 별빛 모으기';
        state.gameTitle = title;
        safeSaveState(state);
        School.exporter.downloadStandaloneHtml(codeEditor.value, { title: title });
        announce('내 게임을 HTML 파일 하나로 내려받았어요.');
      });
    }

    // Keyboard controls for playing the game (ignored while typing in editor or input)
    const keyMap = {
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      Space: 'space', KeyR: 'restart'
    };

    function isTypingTarget(el) {
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'TEXTAREA' || tag === 'INPUT' || el.isContentEditable;
    }

    root.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      const k = keyMap[e.code];
      if (k) {
        inputKeys[k] = true;
        if (e.code.indexOf('Arrow') === 0 || e.code === 'Space') {
          e.preventDefault();
        }
      }
    });
    root.addEventListener('keyup', (e) => {
      const k = keyMap[e.code];
      if (k) inputKeys[k] = false;
    });

    // On-screen pointer/touch game buttons
    document.querySelectorAll('[data-game-key]').forEach((btn) => {
      const k = btn.getAttribute('data-game-key');
      const press = (e) => {
        e.preventDefault();
        inputKeys[k] = true;
        btn.classList.add('active');
      };
      const release = (e) => {
        e.preventDefault();
        inputKeys[k] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          inputKeys[k] = true;
        }
      });
      btn.addEventListener('keyup', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          inputKeys[k] = false;
        }
      });
    });

    // Accessible Modal Manager
    const modalBackdrop = document.getElementById('modalBackdrop');
    const modalDialog = document.getElementById('modalDialog');
    const modalTitle = document.getElementById('modalTitle');
    const modalActions = document.getElementById('modalActions');
    const modalBody = document.getElementById('modalBody');
    const btnCloseModal = document.getElementById('btnCloseModal');
    let lastModalTrigger = null;

    function openModal(title, bodyHtml, options) {
      const opts = options || {};
      lastModalTrigger = document.activeElement;
      modalTitle.textContent = title;
      modalBody.innerHTML = bodyHtml;
      modalActions.innerHTML = opts.actionsHtml || '';
      modalDialog.className = 'modal-dialog' + (opts.wide ? ' is-wide' : '');
      modalBackdrop.hidden = false;
      btnCloseModal.focus();
      if (opts.onMount) opts.onMount(modalBody, modalActions);
    }

    function closeModal() {
      modalBackdrop.hidden = true;
      modalBody.innerHTML = '';
      modalActions.innerHTML = '';
      if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
        lastModalTrigger.focus();
      }
    }

    btnCloseModal.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modalBackdrop.hidden) {
        e.preventDefault();
        closeModal();
      }
    });

    // Header modal triggers
    document.getElementById('btnLessonPicker').addEventListener('click', () => {
      const items = lessons.map((l) => {
        const done = !!state.passed[l.id];
        const curr = l.id === currentLesson.id;
        return '<li><button type="button" class="lesson-item-btn" data-pick-lesson="' + l.id + '"' +
          (curr ? ' aria-current="true"' : '') + '>' +
          '<span class="lesson-item-main">' +
            '<span class="lesson-item-title">레슨 ' + l.id + '. ' + escapeHtml(l.title) + '</span>' +
            '<span class="lesson-item-concept">' + escapeHtml(l.concept) + ' · 약 ' + l.estMinutes + '분</span>' +
          '</span>' +
          (done ? '<span class="pill pill-passed">✓ 완료</span>' : '<span class="pill">' + (curr ? '진행 중' : '열기') + '</span>') +
        '</button></li>';
      }).join('');

      openModal('전체 레슨 목록 (13단계)', '<ul class="lesson-list">' + items + '</ul>', {
        onMount: (body) => {
          body.querySelectorAll('[data-pick-lesson]').forEach((b) => {
            b.addEventListener('click', () => {
              const id = Number(b.getAttribute('data-pick-lesson'));
              closeModal();
              loadLesson(id);
            });
          });
        }
      });
    });

    document.getElementById('btnOpenRef').addEventListener('click', () => {
      openModal('명령어 사전 · 혼자 만들어 보기', School.referenceGuide.getReferenceHtml(), { wide: true });
    });

    document.getElementById('btnOpenTeacher').addEventListener('click', () => {
      openModal(
        '선생님용 45분 수업안 (A4 1장 인쇄용)',
        School.teacherPlan.getTeacherPlanHtml(),
        {
          wide: true,
          actionsHtml: '<button type="button" class="btn btn-primary btn-sm" id="btnPrintTeacher">🖨️ A4 1장 인쇄하기</button>',
          onMount: (_body, actions) => {
            const pBtn = actions.querySelector('#btnPrintTeacher');
            if (pBtn) pBtn.addEventListener('click', () => root.print());
          }
        }
      );
    });

    document.getElementById('btnOpenTransfer').addEventListener('click', () => {
      const html = `
        <div class="transfer-grid">
          <section class="transfer-card">
            <h3>1. 진도와 코드 파일로 내보내기</h3>
            <p>로그인 없이 내 기기에 저장된 모든 레슨 진도와 코드를 JSON 파일 하나로 내려받아요. USB나 메일로 옮겨 다른 컴퓨터·휴대폰에서 이어할 수 있습니다.</p>
            <button type="button" class="btn btn-primary" id="btnDownloadProgress">진도 파일(.json) 저장</button>
          </section>
          <section class="transfer-card">
            <h3>2. 다른 기기에서 진도 불러오기</h3>
            <p>아까 저장해 둔 <code>.json</code> 파일을 고르면 내 코드와 완료 표시가 그대로 복원됩니다.</p>
            <input type="file" id="progressFileInput" accept=".json,application/json" aria-label="진도 JSON 파일 선택">
            <div id="importStatus" style="margin-top:8px;font-size:0.86rem"></div>
          </section>
          <section class="transfer-card">
            <h3>3. 지금 코드로 내 게임 HTML 내려받기</h3>
            <p>현재 편집기에 있는 코드를 인터넷 없이 혼자 돌아가는 독립 HTML 게임 파일 하나로 저장합니다.</p>
            <button type="button" class="btn" id="btnDownloadCurrentGame">지금 게임 HTML 저장</button>
          </section>
        </div>
      `;
      openModal('진도 옮기기 · 내 게임 파일 저장', html, {
        wide: true,
        onMount: (body) => {
          body.querySelector('#btnDownloadProgress').addEventListener('click', () => {
            const payload = {
              app: 'free-coding-school',
              version: 1,
              exportedAt: new Date().toISOString(),
              currentLessonId: state.currentLessonId,
              passed: state.passed,
              codes: state.codes,
              gameTitle: state.gameTitle
            };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'free-coding-school-progress.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          });

          body.querySelector('#progressFileInput').addEventListener('change', (ev) => {
            const file = ev.target.files && ev.target.files[0];
            const statusEl = body.querySelector('#importStatus');
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              try {
                const parsed = JSON.parse(String(reader.result || ''));
                if (!parsed || typeof parsed !== 'object' || !parsed.codes) {
                  throw new Error('올바른 진도 파일 형식이 아니에요.');
                }
                state.currentLessonId = Number(parsed.currentLessonId) || 1;
                state.codes = parsed.codes || {};
                state.passed = parsed.passed || {};
                if (typeof parsed.gameTitle === 'string') state.gameTitle = parsed.gameTitle;
                safeSaveState(state);
                statusEl.style.color = '#19623B';
                statusEl.textContent = '진도와 코드를 복원했어요! 창을 닫고 바로 이어서 할 수 있어요.';
                loadLesson(state.currentLessonId);
              } catch (err) {
                statusEl.style.color = '#A62B2A';
                statusEl.textContent = '파일을 읽지 못했어요: ' + (err.message || 'JSON 형식 오류');
              }
            };
            reader.readAsText(file, 'utf-8');
          });

          body.querySelector('#btnDownloadCurrentGame').addEventListener('click', () => {
            School.exporter.downloadStandaloneHtml(codeEditor.value, { title: state.gameTitle });
          });
        }
      });
    });

    // Public controller hooks for ?demo=1 mode
    const appApi = {
      loadLesson: (id, opts) => loadLesson(id, opts),
      setEditorCode: (code) => {
        codeEditor.value = code;
        updateLineNumbers();
      },
      runCode: () => runCode({ silent: true }),
      gradeCurrentCode: (opts) => gradeCurrentCode(opts),
      revealHintLevel: (lvl) => revealHintLevel(lvl),
      setAutoPilot: (on) => { autoPilot = !!on; }
    };

    if (isDemo) {
      School.demoMode.startDemo(appApi);
    } else {
      loadLesson(state.currentLessonId || 1);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(typeof self !== 'undefined' ? self : window);
