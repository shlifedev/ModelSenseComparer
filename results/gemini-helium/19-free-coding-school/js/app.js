/* 모두의 코딩 공책 — 메인 UI 컨트롤러 */
(function (global) {
  'use strict';

  var Storage = global.FCSStorage;
  var AudioFX = global.FCSAudio;
  var Errors = global.FCSErrors;
  var Sandbox = global.FCSSandbox;
  var Exporter = global.FCSExporter;
  var Lessons = global.FCSLessons;
  var EditorMod = global.FCSEditor;

  var state = Storage.load();
  var currentLessonId = state.currentLesson || 1;
  var currentView = 'home'; // 'home' | 'workspace' | 'verify'
  var liveRunner = null;
  var editor = null;
  var consoleLines = [];
  var heroRaf = null;
  var lastFocusedBeforeDialog = null;

  function $(id) { return document.getElementById(id); }

  function getLesson(id) {
    for (var i = 0; i < Lessons.length; i++) {
      if (Lessons[i].id === id) return Lessons[i];
    }
    return Lessons[0];
  }

  function announce(msg) {
    var el = $('sr-announce');
    if (!el) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = msg; }, 20);
  }

  function saveState() {
    Storage.save(state);
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatInlineCode(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function renderHintBody(text) {
    var parts = String(text || '').split(/```js\n([\s\S]*?)```/g);
    var html = '';
    for (var i = 0; i < parts.length; i++) {
      if (i % 2 === 1) {
        html += '<pre><code>' + escapeHtml(parts[i].replace(/\n$/, '')) + '</code></pre>';
      } else if (parts[i].trim()) {
        html += '<div>' + formatInlineCode(parts[i].trim()) + '</div>';
      }
    }
    return html;
  }

  /* ---- 테마 · 글자 크기 · 음소거 ---- */
  function applySettings() {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    document.documentElement.setAttribute('data-font', state.settings.fontSize);
    AudioFX.setMuted(state.settings.muted);

    var themeBtn = $('theme-toggle-btn');
    var isDark = state.settings.theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(isDark));
    themeBtn.setAttribute('aria-label', isDark ? '밝은 화면으로 전환' : '어두운 화면으로 전환');

    var fontBtn = $('font-toggle-btn');
    var isLg = state.settings.fontSize === 'lg';
    fontBtn.setAttribute('aria-pressed', String(isLg));
    fontBtn.setAttribute('aria-label', isLg ? '기본 글자 크기로 보기' : '글자 크기 크게 보기');
    fontBtn.textContent = isLg ? '가-' : '가+';

    var muteBtn = $('mute-btn');
    muteBtn.setAttribute('aria-pressed', String(state.settings.muted));
    muteBtn.textContent = state.settings.muted ? '소리 꺼짐' : '소리 켜짐';

    updateTouchPadVisibility();
  }

  function updateTouchPadVisibility() {
    var pad = $('touch-pad');
    var btn = $('touchpad-toggle-btn');
    var isTouch = ('ontouchstart' in window) || window.innerWidth < 1024;
    var show = state.settings.showTouchPad === 'on' || (state.settings.showTouchPad === 'auto' && isTouch);
    pad.hidden = !show;
    btn.setAttribute('aria-pressed', String(show));
  }

  /* ---- 홈 미리 보기 애니메이션 (완성 게임 느낌, 가벼운 순수 Canvas) ---- */
  function startHeroPreview() {
    stopHeroPreview();
    var canvas = $('hero-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var px = 200;
    var stars = [
      { x: 64, y: 40, s: 1.4, r: 7 },
      { x: 152, y: 120, s: 2.0, r: 8 },
      { x: 248, y: 65, s: 1.7, r: 7 },
      { x: 332, y: 150, s: 2.2, r: 8 }
    ];
    var clouds = [
      { x: 118, y: 165, s: 1.1 },
      { x: 295, y: 80, s: 1.3 }
    ];
    var score = 12;
    var t = 0;

    function drawFrame() {
      ctx.fillStyle = '#162624';
      ctx.fillRect(0, 0, 400, 280);

      // 밤하늘 은은한 점
      ctx.fillStyle = 'rgba(255, 243, 176, 0.28)';
      for (var d = 0; d < 12; d++) {
        ctx.fillRect((d * 37 + 14) % 390, (d * 53 + 22) % 210, 2, 2);
      }

      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }
      for (var j = 0; j < clouds.length; j++) {
        var c = clouds[j];
        ctx.fillStyle = '#64748b';
        ctx.fillRect(c.x - 18, c.y - 11, 36, 22);
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(px, 220, 16, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = 'rgba(22, 38, 36, 0.72)';
      ctx.fillRect(0, 0, 400, 38);
      ctx.fillStyle = '#f4efe6';
      ctx.font = '600 16px "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText('점수: ' + score + '  최고: 24', 14, 11);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('목숨: 3', 318, 11);
    }

    function step() {
      if (currentView !== 'home') return;
      t += 0.025;
      // 가장 가까운 별 쪽으로 부드럽게 이동
      var nearest = stars[0];
      for (var i = 1; i < stars.length; i++) {
        if (stars[i].y > nearest.y) nearest = stars[i];
      }
      px += (nearest.x - px) * 0.04;
      for (var s = 0; s < stars.length; s++) {
        stars[s].y += stars[s].s;
        if (Math.hypot(px - stars[s].x, 220 - stars[s].y) < 24) {
          score++;
          stars[s].y = -12;
          stars[s].x = 28 + ((s * 97 + Math.round(t * 100)) % 344);
        }
        if (stars[s].y > 292) {
          stars[s].y = -12;
          stars[s].x = 30 + ((s * 83 + Math.round(t * 71)) % 340);
        }
      }
      for (var c = 0; c < clouds.length; c++) {
        clouds[c].y += clouds[c].s;
        if (clouds[c].y > 300) clouds[c].y = -24;
      }
      drawFrame();
      heroRaf = requestAnimationFrame(step);
    }

    drawFrame();
    if (!reduced) {
      heroRaf = requestAnimationFrame(step);
    }
  }

  function stopHeroPreview() {
    if (heroRaf) {
      cancelAnimationFrame(heroRaf);
      heroRaf = null;
    }
  }

  /* ---- 홈 & 목차 렌더 ---- */
  function completedCount() {
    var n = 0;
    for (var i = 0; i < Lessons.length; i++) {
      if (state.completed[String(Lessons[i].id)]) n++;
    }
    return n;
  }

  function renderHomeLists() {
    var done = completedCount();
    $('home-progress-text').textContent = done + ' / ' + Lessons.length + '강 완료';
    $('toc-progress-text').textContent = done + ' / ' + Lessons.length + '강 완료';

    var hasProgress = done > 0 || Object.keys(state.codes).length > 0;
    var contBtn = $('continue-btn');
    contBtn.hidden = !hasProgress;
    if (hasProgress) {
      contBtn.textContent = currentLessonId + '강 이어서 배우기';
    }

    var grid = $('curriculum-list');
    grid.innerHTML = '';
    var toc = $('toc-list');
    toc.innerHTML = '';

    for (var i = 0; i < Lessons.length; i++) {
      (function (L) {
        var isDone = Boolean(state.completed[String(L.id)]);

        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lesson-card' + (isDone ? ' is-done' : '');
        btn.innerHTML =
          '<span class="lesson-card-num" aria-hidden="true">' + (isDone ? '✓' : L.id) + '</span>' +
          '<span class="lesson-card-body">' +
            '<span class="lesson-card-title">' + escapeHtml(L.id + '강. ' + L.title) + '</span>' +
            '<span class="lesson-card-goal">' + escapeHtml(L.goal) + '</span>' +
          '</span>' +
          '<span class="lesson-card-meta">' + (isDone ? '완료 · ' : '') + escapeHtml(L.minutes) + '</span>';
        btn.addEventListener('click', function () { openLesson(L.id); });
        li.appendChild(btn);
        grid.appendChild(li);

        var tli = document.createElement('li');
        var tbtn = document.createElement('button');
        tbtn.type = 'button';
        tbtn.className = 'toc-item-btn' + (isDone ? ' is-done' : '') + (L.id === currentLessonId && currentView === 'workspace' ? ' is-current' : '');
        if (L.id === currentLessonId && currentView === 'workspace') {
          tbtn.setAttribute('aria-current', 'page');
        }
        tbtn.innerHTML =
          '<span class="toc-badge" aria-hidden="true">' + (isDone ? '✓' : L.id) + '</span>' +
          '<span>' + escapeHtml(L.id + '강 · ' + L.shortTitle) + '</span>';
        tbtn.addEventListener('click', function () {
          closeToc();
          openLesson(L.id);
        });
        tli.appendChild(tbtn);
        toc.appendChild(tli);
      })(Lessons[i]);
    }
  }

  /* ---- 화면 전환 ---- */
  function showView(view) {
    currentView = view;
    $('home-view').hidden = view !== 'home';
    $('workspace-view').hidden = view !== 'workspace';
    $('verify-view').hidden = view !== 'verify';
    $('toc-open-btn').hidden = view !== 'workspace';

    if (view === 'home') {
      if (liveRunner) liveRunner.stop('idle');
      renderHomeLists();
      startHeroPreview();
    } else {
      stopHeroPreview();
    }
  }

  /* ---- 피드백 & 상태 ---- */
  function setRunStatus(status) {
    var dot = $('run-dot');
    var label = $('run-status-text');
    dot.className = 'run-dot';
    if (status === 'running') { dot.classList.add('is-running'); label.textContent = '실행 중'; }
    else if (status === 'paused') { dot.classList.add('is-paused'); label.textContent = '일시정지'; }
    else if (status === 'timeout') { dot.classList.add('is-timeout'); label.textContent = '무한 반복 방지 작동'; }
    else if (status === 'error') { dot.classList.add('is-error'); label.textContent = '오류 확인 필요'; }
    else { label.textContent = '준비됨'; }

    var pBtn = $('pause-btn');
    pBtn.setAttribute('aria-pressed', String(status === 'paused'));
    pBtn.textContent = status === 'paused' ? '계속하기' : '일시정지';
  }

  function renderConsole() {
    var box = $('console-output');
    if (!consoleLines.length) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.textContent = '기록: ' + consoleLines.join('\n');
  }

  function clearConsole() {
    consoleLines = [];
    renderConsole();
  }

  function renderChecklist(items, results) {
    var ul = $('lesson-checklist');
    ul.innerHTML = '';
    var list = results && results.length ? results : items.map(function (label) { return { label: label, pass: null }; });
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var li = document.createElement('li');
      var sym = '·';
      if (r.pass === true) { li.className = 'is-pass'; sym = '✓'; }
      else if (r.pass === false) { li.className = 'is-fail'; sym = '!'; }
      li.innerHTML =
        '<span class="check-dot" aria-hidden="true">' + sym + '</span>' +
        '<span>' + formatInlineCode(r.label) + (r.detail ? ' <span class="meta-muted">(' + escapeHtml(r.detail) + ')</span>' : '') + '</span>';
      ul.appendChild(li);
    }
  }

  function showFriendlyError(rawErr, code) {
    var t = Errors.translate(rawErr, code);
    editor.setErrorLine(t.line);
    var fc = $('feedback-content');
    fc.className = 'feedback-content is-error';
    var html =
      '<div class="feedback-title">' + escapeHtml(t.title) + '</div>' +
      '<p>' + escapeHtml(t.message) + '</p>' +
      (t.tip ? '<p class="feedback-tip">힌트: ' + escapeHtml(t.tip) + '</p>' : '') +
      (t.line ? '<button type="button" class="line-jump-btn" id="jump-err-line">' + t.line + '번째 줄로 이동하기</button>' : '') +
      (t.raw ? '<div class="feedback-raw">원문: ' + escapeHtml(t.raw) + '</div>' : '');
    fc.innerHTML = html;
    var jbtn = $('jump-err-line');
    if (jbtn) {
      jbtn.addEventListener('click', function () {
        setMobileTab('code');
        editor.jumpToLine(t.line);
      });
    }
    announce(t.title + ' ' + t.message);
  }

  /* ---- 힌트 렌더링 ---- */
  function renderHints(lesson) {
    var opened = state.hintsOpened[String(lesson.id)] || 0;
    $('hint-count').textContent = opened + ' / ' + lesson.hints.length + ' 열림';
    var wrap = $('hints-container');
    wrap.innerHTML = '';
    for (var i = 0; i < opened && i < lesson.hints.length; i++) {
      var h = lesson.hints[i];
      var div = document.createElement('div');
      div.className = 'hint-item';
      div.innerHTML = '<strong>' + escapeHtml(h.label) + '</strong>' + renderHintBody(h.body);
      wrap.appendChild(div);
    }
    var btn = $('next-hint-btn');
    if (opened >= lesson.hints.length) {
      btn.disabled = true;
      btn.textContent = '모든 도움말을 열어 보았어요';
    } else {
      btn.disabled = false;
      btn.textContent = (opened + 1) + '단계 도움말 보기 (' + lesson.hints[opened].label.split('·')[1].trim() + ')';
    }
  }

  function revealNextHint() {
    var lesson = getLesson(currentLessonId);
    var cur = state.hintsOpened[String(lesson.id)] || 0;
    if (cur >= lesson.hints.length) return;
    state.hintsOpened[String(lesson.id)] = cur + 1;
    saveState();
    renderHints(lesson);
    announce(lesson.hints[cur].label + '을 열었어요.');
  }

  /* ---- 레슨 열기 ---- */
  function openLesson(id, options) {
    var opts = options || {};
    var lesson = getLesson(id);
    currentLessonId = lesson.id;
    state.currentLesson = lesson.id;

    // 코드 결정: 저장된 코드 > (forceStarter면 기본) > 기본 코드
    var key = String(lesson.id);
    var codeToLoad;
    if (opts.forceStarter) {
      codeToLoad = lesson.starterCode;
      state.codes[key] = codeToLoad;
      delete state.carriedFrom[key];
    } else if (typeof state.codes[key] === 'string') {
      codeToLoad = state.codes[key];
    } else {
      codeToLoad = lesson.starterCode;
    }

    saveState();
    showView('workspace');

    $('lesson-pill-num').textContent = lesson.id + ' / ' + Lessons.length;
    $('lesson-pill-title').textContent = lesson.shortTitle;
    $('lesson-part').textContent = lesson.part;
    $('lesson-minutes').textContent = '약 ' + lesson.minutes;
    $('lesson-title').textContent = lesson.id + '강. ' + lesson.title;
    $('lesson-goal').innerHTML = formatInlineCode(lesson.goal);

    var done = Boolean(state.completed[key]);
    $('lesson-status-badge').hidden = !done;
    $('carry-notice').hidden = !state.carriedFrom[key];

    var expHtml = '';
    for (var i = 0; i < lesson.experience.length; i++) {
      expHtml += '<p>' + formatInlineCode(lesson.experience[i]) + '</p>';
    }
    $('lesson-experience').innerHTML = expHtml;
    $('lesson-challenge').innerHTML = formatInlineCode(lesson.challenge);
    $('lesson-concept-term').textContent = lesson.afterConcept.term;
    $('lesson-concept-body').innerHTML = formatInlineCode(lesson.afterConcept.body);

    renderChecklist(lesson.checklist);
    renderHints(lesson);

    $('lesson-pass-card').hidden = !done;
    if (done) {
      $('pass-card-summary').textContent = '이 레슨을 이미 통과했어요. 계속 다듬어 보거나 다음 레슨으로 넘어가세요.';
      $('pass-card-spark').innerHTML = formatInlineCode(lesson.nextSpark);
    }
    $('next-lesson-pass-btn').hidden = lesson.id >= Lessons.length;
    $('prev-lesson-btn').disabled = lesson.id <= 1;
    $('next-lesson-btn').disabled = lesson.id >= Lessons.length;

    editor.setValue(codeToLoad, true);
    clearConsole();

    var fc = $('feedback-content');
    fc.className = 'feedback-content is-idle';
    fc.innerHTML = '<p>코드를 고치고 <strong>실행</strong>을 눌러 바로 확인해 보세요. 준비되면 <strong>검사하기</strong>로 동작을 점검할 수 있어요.</p>';

    setMobileTab('guide');
    renderHomeLists();
    runCode();
    announce(lesson.id + '강 ' + lesson.title + '을 열었어요.');
  }

  function carryAndOpenNext() {
    var cur = getLesson(currentLessonId);
    if (cur.id >= Lessons.length) return;
    var nextId = cur.id + 1;
    var nextKey = String(nextId);
    // 방금 통과한 학습자 코드를 그대로 다음 레슨에 이어줌 (단, 이미 다음 레슨에 본인 코드가 있다면 덮어쓰지 않음)
    if (typeof state.codes[nextKey] !== 'string' || state.codes[nextKey] === getLesson(nextId).starterCode) {
      var myCode = editor.getValue();
      // 1강->2강 등 모든 연속 레슨에서 앞 레슨 코드가 다음 레슨 기본 주석 안내와 함께 자연스럽게 이어지도록 그대로 복사!
      state.codes[nextKey] = myCode;
      state.carriedFrom[nextKey] = true;
      saveState();
    }
    openLesson(nextId);
  }

  /* ---- 코드 실행 & 동작 기반 채점 ---- */
  function runCode() {
    if (!liveRunner) return;
    AudioFX.unlock();
    clearConsole();
    editor.setErrorLine(null);
    var code = editor.getValue();
    liveRunner.run(code);
  }

  async function checkCode() {
    AudioFX.unlock();
    var lesson = getLesson(currentLessonId);
    var code = editor.getValue();
    var btn = $('check-btn');
    var mBtn = $('mobile-check-btn');
    btn.disabled = true;
    mBtn.disabled = true;

    var fc = $('feedback-content');
    fc.className = 'feedback-content is-idle';
    fc.innerHTML = '<p>격리된 공간에서 실제 동작을 검사하고 있어요…</p>';

    var result = await Sandbox.gradeCode(code, lesson.test, 1500);
    btn.disabled = false;
    mBtn.disabled = false;

    if (!result.ok && result.error) {
      showFriendlyError(result.error, code);
      renderChecklist(lesson.checklist, result.checks || []);
      return;
    }

    renderChecklist(lesson.checklist, result.checks);

    if (result.passed) {
      state.completed[String(lesson.id)] = true;
      state.codes[String(lesson.id)] = code;
      saveState();
      AudioFX.play('pass');

      fc.className = 'feedback-content is-pass';
      fc.innerHTML =
        '<div class="feedback-title">통과했어요! (' + result.elapsedMs + 'ms)</div>' +
        '<p>' + escapeHtml(result.summary || '원하는 동작이 모두 확인됐어요.') + '</p>';

      $('lesson-status-badge').hidden = false;
      $('lesson-pass-card').hidden = false;
      $('pass-card-summary').textContent = result.summary || '훌륭해요! 다음 레슨으로 이어가도 좋아요.';
      $('pass-card-spark').innerHTML = formatInlineCode(lesson.nextSpark);
      $('next-lesson-pass-btn').hidden = lesson.id >= Lessons.length;
      renderHomeLists();
      announce('통과했어요! ' + (result.summary || ''));
    } else {
      fc.className = 'feedback-content is-fail';
      var listHtml = '';
      if (result.checks && result.checks.length) {
        listHtml = '<ul class="feedback-checks">' + result.checks.map(function (c) {
          return '<li class="' + (c.pass ? 'ok' : 'no') + '">' + (c.pass ? '✓ ' : '! ') + escapeHtml(c.label) + (c.detail ? ' (' + escapeHtml(c.detail) + ')' : '') + '</li>';
        }).join('') + '</ul>';
      }
      fc.innerHTML =
        '<div class="feedback-title">조금만 더 고쳐 보면 돼요</div>' +
        '<p>' + escapeHtml(result.summary || '아직 목표 동작이 다 보이지 않았어요.') + '</p>' +
        listHtml;
      announce('아직 통과하지 못했어요. ' + (result.summary || ''));
    }
  }

  /* ---- 모바일 탭 전환 (키보드 방향키 지원) ---- */
  function setMobileTab(tabName) {
    var ws = $('workspace-view');
    ws.setAttribute('data-mobile-tab', tabName);
    var map = { guide: 'tab-guide', code: 'tab-code', game: 'tab-game' };
    Object.keys(map).forEach(function (k) {
      var el = $(map[k]);
      el.setAttribute('aria-selected', String(k === tabName));
      el.setAttribute('tabindex', k === tabName ? '0' : '-1');
    });
    if (tabName === 'code' && editor) {
      editor.refresh();
    }
  }

  /* ---- 드로어 & 모달 ---- */
  function openToc() {
    lastFocusedBeforeDialog = document.activeElement;
    renderHomeLists();
    $('toc-backdrop').hidden = false;
    $('toc-drawer').hidden = false;
    $('toc-open-btn').setAttribute('aria-expanded', 'true');
    $('toc-close-btn').focus();
  }
  function closeToc() {
    $('toc-backdrop').hidden = true;
    $('toc-drawer').hidden = true;
    $('toc-open-btn').setAttribute('aria-expanded', 'false');
    if (lastFocusedBeforeDialog && lastFocusedBeforeDialog.focus) lastFocusedBeforeDialog.focus();
  }

  function openBackup() {
    lastFocusedBeforeDialog = document.activeElement;
    var note = $('storage-status-note');
    note.textContent = Storage.isStorageAvailable()
      ? '현재 상태: 이 브라우저 기기에 자동 저장되고 있어요.'
      : '알림: 브라우저 설정으로 기기 저장소가 막혀 있어 백업 파일로 저장하는 것을 권해요.';
    $('backup-feedback').textContent = '';
    $('backup-feedback').className = 'backup-feedback';
    $('backup-backdrop').hidden = false;
    $('backup-dialog').hidden = false;
    $('backup-close-btn').focus();
  }
  function closeBackup() {
    $('backup-backdrop').hidden = true;
    $('backup-dialog').hidden = true;
    if (lastFocusedBeforeDialog && lastFocusedBeforeDialog.focus) lastFocusedBeforeDialog.focus();
  }

  function exportCurrentGame() {
    var code;
    if (currentView === 'workspace' && editor) {
      code = editor.getValue();
    } else if (state.codes[String(currentLessonId)]) {
      code = state.codes[String(currentLessonId)];
    } else {
      code = Lessons[Lessons.length - 1].solution;
    }
    Exporter.exportGameFile(code, '나의 별똥별 줍기 게임');
    announce('게임을 단일 HTML 파일로 내려받았어요.');
    var fb = $('backup-feedback');
    if (fb && !$('backup-dialog').hidden) {
      fb.textContent = 'my-star-game.html 파일로 저장했어요!';
      fb.className = 'backup-feedback';
    }
  }

  /* ---- 초기화 ---- */
  function init() {
    // 1) 편집기 초기화
    editor = EditorMod.createEditor({
      textarea: $('code-textarea'),
      gutter: $('editor-gutter'),
      highlight: $('editor-highlight'),
      onChange: function (val) {
        state.codes[String(currentLessonId)] = val;
        saveState();
      },
      onRun: runCode,
      onCheck: checkCode
    });

    // 2) 격리 실행기 초기화
    liveRunner = Sandbox.createLiveRunner({
      canvas: $('game-canvas'),
      timeoutMs: 1000,
      onError: function (err, code) {
        showFriendlyError(err, code);
      },
      onLog: function (line) {
        consoleLines.push(line);
        if (consoleLines.length > 20) consoleLines.shift();
        renderConsole();
      },
      onSound: function (kind) {
        AudioFX.play(kind);
      },
      onStatus: setRunStatus
    });

    // 3) 시스템 테마가 처음 지정되지 않은 경우 반영
    if (!state.updatedAt && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      state.settings.theme = 'dark';
    }
    applySettings();

    // 4) 이벤트 바인딩
    $('brand-btn').addEventListener('click', function () { showView('home'); });
    $('start-btn').addEventListener('click', function () { openLesson(1); });
    $('continue-btn').addEventListener('click', function () { openLesson(currentLessonId); });

    $('toc-open-btn').addEventListener('click', openToc);
    $('toc-close-btn').addEventListener('click', closeToc);
    $('toc-backdrop').addEventListener('click', closeToc);

    $('backup-open-btn').addEventListener('click', openBackup);
    $('home-backup-btn').addEventListener('click', openBackup);
    $('drawer-backup-btn').addEventListener('click', function () { closeToc(); openBackup(); });
    $('backup-close-btn').addEventListener('click', closeBackup);
    $('backup-backdrop').addEventListener('click', closeBackup);

    $('export-game-btn').addEventListener('click', exportCurrentGame);
    $('pass-export-btn').addEventListener('click', exportCurrentGame);
    $('backup-export-html-btn').addEventListener('click', exportCurrentGame);

    $('backup-export-btn').addEventListener('click', function () {
      var json = Storage.exportJson(state);
      Storage.downloadFile('modu-coding-backup.json', json, 'application/json;charset=utf-8');
      $('backup-feedback').textContent = 'modu-coding-backup.json 파일을 내려받았어요!';
      $('backup-feedback').className = 'backup-feedback';
    });

    $('backup-import-input').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = Storage.parseImportJson(String(reader.result || ''));
        var fb = $('backup-feedback');
        if (!res.ok) {
          fb.textContent = res.error;
          fb.className = 'backup-feedback is-error';
          return;
        }
        state = res.state;
        currentLessonId = state.currentLesson || 1;
        saveState();
        applySettings();
        renderHomeLists();
        fb.textContent = '진도와 코드를 성공적으로 불러왔어요!';
        fb.className = 'backup-feedback';
        if (currentView === 'workspace') openLesson(currentLessonId);
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    $('clear-data-btn').addEventListener('click', function () {
      if (!window.confirm('이 기기에 저장된 진도와 작성한 코드를 모두 지울까요? (백업 파일이 있다면 나중에 불러올 수 있어요.)')) return;
      state = Storage.defaultState();
      saveState();
      applySettings();
      renderHomeLists();
      $('backup-feedback').textContent = '저장된 내용을 초기화했어요.';
      if (currentView === 'workspace') openLesson(1, { forceStarter: true });
    });

    $('theme-toggle-btn').addEventListener('click', function () {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applySettings();
    });

    $('font-toggle-btn').addEventListener('click', function () {
      state.settings.fontSize = state.settings.fontSize === 'lg' ? 'md' : 'lg';
      saveState();
      applySettings();
      if (editor) editor.refresh();
    });

    $('mute-btn').addEventListener('click', function () {
      state.settings.muted = !state.settings.muted;
      saveState();
      applySettings();
    });

    $('touchpad-toggle-btn').addEventListener('click', function () {
      var currentlyHidden = $('touch-pad').hidden;
      state.settings.showTouchPad = currentlyHidden ? 'on' : 'off';
      saveState();
      updateTouchPadVisibility();
    });

    $('run-btn').addEventListener('click', runCode);
    $('mobile-run-btn').addEventListener('click', function () {
      setMobileTab('game');
      runCode();
    });
    $('check-btn').addEventListener('click', checkCode);
    $('mobile-check-btn').addEventListener('click', checkCode);

    $('pause-btn').addEventListener('click', function () {
      if (!liveRunner.isRunning()) { runCode(); return; }
      liveRunner.setPaused(!liveRunner.isPaused());
    });

    $('undo-code-btn').addEventListener('click', function () { editor.undo(); });
    $('reset-code-btn').addEventListener('click', function () {
      if (!window.confirm('이 레슨의 기본 시작 코드로 되돌릴까요?')) return;
      openLesson(currentLessonId, { forceStarter: true });
    });
    $('reset-starter-inline').addEventListener('click', function () {
      openLesson(currentLessonId, { forceStarter: true });
    });

    $('next-hint-btn').addEventListener('click', revealNextHint);
    $('prev-lesson-btn').addEventListener('click', function () {
      if (currentLessonId > 1) openLesson(currentLessonId - 1);
    });
    $('next-lesson-btn').addEventListener('click', carryAndOpenNext);
    $('next-lesson-pass-btn').addEventListener('click', carryAndOpenNext);

    // 모바일 보조 기호 바
    document.querySelectorAll('.sym-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        editor.insertText(btn.getAttribute('data-insert') || '');
      });
    });

    // 모바일 탭 & 화살표 키 내비게이션
    var tabOrder = ['guide', 'code', 'game'];
    tabOrder.forEach(function (t, idx) {
      var el = $('tab-' + t);
      el.addEventListener('click', function () { setMobileTab(t); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          var next = tabOrder[(idx + 1) % tabOrder.length];
          setMobileTab(next);
          $('tab-' + next).focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          var prev = tabOrder[(idx - 1 + tabOrder.length) % tabOrder.length];
          setMobileTab(prev);
          $('tab-' + prev).focus();
        }
      });
    });

    // 터치 게임 패드
    document.querySelectorAll('[data-game-key]').forEach(function (btn) {
      var k = btn.getAttribute('data-game-key');
      var down = function (e) {
        e.preventDefault();
        AudioFX.unlock();
        btn.classList.add('is-active');
        liveRunner.setKeyDown(k);
      };
      var up = function () {
        btn.classList.remove('is-active');
        liveRunner.setKeyUp(k);
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    });

    // 키보드 게임 입력 (편집기/입력칸에 포커스 있을 때는 방해하지 않음!)
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('toc-drawer').hidden) closeToc();
        if (!$('backup-dialog').hidden) closeBackup();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight' && currentView === 'workspace') {
        e.preventDefault();
        if (currentLessonId < Lessons.length) openLesson(currentLessonId + 1);
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft' && currentView === 'workspace') {
        e.preventDefault();
        if (currentLessonId > 1) openLesson(currentLessonId - 1);
        return;
      }

      var tag = (e.target && e.target.tagName) || '';
      var isEditable = tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT';
      if (currentView !== 'workspace' || isEditable) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) {
        e.preventDefault();
      }
      AudioFX.unlock();
      liveRunner.setKeyDown(e.key);
    });

    window.addEventListener('keyup', function (e) {
      if (liveRunner) liveRunner.setKeyUp(e.key);
    });
    window.addEventListener('blur', function () {
      if (liveRunner) liveRunner.clearKeys();
    });
    window.addEventListener('resize', updateTouchPadVisibility);

    // 5) URL 모드 분기 (?verify=1, ?demo=1, ?lesson=N)
    var params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1') {
      showView('verify');
      global.FCSVerify.run();
      return;
    }

    if (params.get('demo') === '1') {
      global.FCSDemo.run({
        openLesson: openLesson,
        getLesson: getLesson,
        setCode: function (c) { editor.setValue(c, true); state.codes[String(currentLessonId)] = c; },
        runCode: runCode,
        checkCode: checkCode,
        revealNextHint: revealNextHint,
        demoKey: function (k, down) {
          if (down) liveRunner.setKeyDown(k);
          else liveRunner.setKeyUp(k);
        },
        clearDemoKeys: function () { liveRunner.clearKeys(); }
      });
      return;
    }

    var lessonParam = parseInt(params.get('lesson'), 10);
    if (lessonParam >= 1 && lessonParam <= Lessons.length) {
      openLesson(lessonParam);
      return;
    }

    showView('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
