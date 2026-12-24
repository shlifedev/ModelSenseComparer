#!/usr/bin/env node
// out/src/build.mjs
// Zero-dependency build script that bundles out/src/ into a single self-contained
// out/index.html that runs directly via file:// with 0 external network requests.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.resolve(__dirname, '..');

const cssFile = path.join(__dirname, 'styles', 'main.css');
const jsFiles = [
  'engine/loopGuard.js',
  'engine/errorTranslator.js',
  'engine/workerSource.js',
  'engine/sandbox.js',
  'engine/renderer.js',
  'engine/audio.js',
  'engine/exporter.js',
  'curriculum/lessons_1_to_7.js',
  'curriculum/lessons_8_to_13.js',
  'curriculum/grader.js',
  'content/teacherPlan.js',
  'content/referenceGuide.js',
  'modes/demo.js',
  'modes/verify.js',
  'app.js'
];

const css = fs.readFileSync(cssFile, 'utf8');

const jsParts = [];
for (const rel of jsFiles) {
  const full = path.join(__dirname, rel);
  const src = fs.readFileSync(full, 'utf8');
  // Validate syntax of every source file at build time
  try {
    new vm.Script(src, { filename: rel });
  } catch (err) {
    console.error(`Syntax error in ${rel}:`, err);
    process.exit(1);
  }
  jsParts.push(`/* === ${rel} === */\n${src}`);
}

// Escape any accidental </script sequence inside string literals
const combinedJs = jsParts.join('\n\n').replace(/<\/script/gi, '<\\/script');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>돈 안 버는 코딩 학교 — 게임으로 배우는 무료 프로그래밍</title>
  <meta name="description" content="로그인도 광고도 없이, 게임을 직접 고쳐 나가며 처음부터 JavaScript를 배우는 무료 오프라인 코딩 학교">
  <style>
${css}
  </style>
</head>
<body>
  <a href="#mainWorkspace" class="skip-link">본문으로 바로 가기</a>

  <!-- ?demo=1 top bar -->
  <div id="demoBanner" class="demo-banner" role="region" aria-label="심사용 데모 진행 안내" hidden>
    <span id="demoBannerText" class="demo-banner-text">심사용 데모를 준비하고 있어요...</span>
    <div class="demo-banner-actions">
      <button type="button" id="demoBtnPause">잠시 멈춤</button>
      <button type="button" id="demoBtnNext">다음 단계 →</button>
      <button type="button" id="demoBtnStop">데모 종료</button>
    </div>
  </div>

  <!-- Main learning application -->
  <div id="appShell">
    <header class="site-header">
      <div class="brand-group">
        <svg class="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
          <rect x="2" y="2" width="32" height="32" rx="8" fill="#185A55"/>
          <polygon points="18,7 21,14 29,15 23,20 24.5,28 18,24 11.5,28 13,20 7,15 15,14" fill="#FFD166"/>
        </svg>
        <h1 class="brand-title">돈 안 버는 코딩 학교</h1>
        <button type="button" id="btnLessonPicker" class="lesson-picker-btn" aria-haspopup="dialog">
          <span id="lessonPickerLabel" class="lesson-picker-label">레슨 1/13</span>
          <span aria-hidden="true">▾</span>
        </button>
      </div>

      <nav class="header-tools" aria-label="도구 메뉴">
        <button type="button" id="btnOpenRef" class="btn btn-sm">명령어 사전</button>
        <button type="button" id="btnOpenTransfer" class="btn btn-sm">진도 옮기기</button>
        <button type="button" id="btnOpenTeacher" class="btn btn-sm">45분 수업안</button>
      </nav>
    </header>

    <!-- Mobile segmented tabs -->
    <div class="mobile-tabs" role="tablist" aria-label="화면 전환">
      <button type="button" class="mobile-tab" role="tab" data-tab="textbook" aria-selected="true">1. 교재</button>
      <button type="button" class="mobile-tab" role="tab" data-tab="code" aria-selected="false">2. 코드</button>
      <button type="button" class="mobile-tab" role="tab" data-tab="stage" aria-selected="false">3. 게임</button>
    </div>

    <main id="mainWorkspace" class="workspace" data-mobile-tab="textbook">
      <!-- Left pane: Real Textbook -->
      <section class="pane textbook-pane" aria-labelledby="lessonTitle">
        <div id="lessonEyebrow" class="lesson-eyebrow"></div>
        <h2 id="lessonTitle" class="lesson-title"></h2>
        <div id="lessonProse" class="lesson-prose"></div>

        <div class="goal-box">
          <h3>이번 레슨에서 만들어 볼 동작</h3>
          <ul id="lessonGoals"></ul>
        </div>

        <section class="hints-section" aria-label="단계별 도움말">
          <div class="hints-header">
            <h3>막히면 한 단계씩 열어 보세요</h3>
            <button type="button" id="btnNextHint" class="btn btn-sm">힌트 열기 · 1단계</button>
          </div>
          <div id="hintsList" aria-live="polite"></div>
        </section>

        <!-- Final lesson standalone HTML game export card -->
        <section id="exportCard" class="export-card" hidden aria-label="완성 게임 HTML 내보내기">
          <h3>내 게임을 HTML 파일 하나로 간직하기</h3>
          <p>지금 만든 코드를 인터넷 없이 어디서든 더블클릭해 실행할 수 있는 단일 HTML 파일로 내려받아요. 메모장으로 열어 계속 고쳐 나갈 수 있습니다.</p>
          <div class="export-form">
            <label for="exportTitleInput" class="sr-only">내 게임 제목</label>
            <input type="text" id="exportTitleInput" value="내가 만든 밤하늘 별빛 모으기" maxlength="40" placeholder="내 게임 제목을 적어 보세요">
            <button type="button" id="btnExportGame" class="btn btn-primary">HTML 파일로 내려받기</button>
          </div>
        </section>

        <nav class="lesson-nav-footer" aria-label="이전 및 다음 레슨 이동">
          <button type="button" id="btnPrevLesson" class="btn">← 이전 레슨</button>
          <button type="button" id="btnNextLesson" class="btn btn-primary">다음 레슨 →</button>
        </nav>
      </section>

      <!-- Right column: Live Stage + Code Editor -->
      <div class="studio-col">
        <section class="pane stage-pane" aria-label="게임 실행 화면">
          <div class="stage-top-bar">
            <div class="stage-actions">
              <button type="button" id="btnRun" class="btn btn-primary">▶ 실행</button>
              <button type="button" id="btnGrade" class="btn btn-grade">✓ 동작 채점하기</button>
              <button type="button" id="btnStop" class="btn">■ 멈춤</button>
            </div>
            <div class="stage-actions">
              <button type="button" id="btnMute" class="btn btn-sm" aria-pressed="false">🔊 소리 켜짐</button>
            </div>
          </div>

          <div class="canvas-frame">
            <canvas id="gameCanvas" width="480" height="360" role="img" aria-label="내 코드로 움직이는 밤하늘 게임 화면"></canvas>
          </div>

          <div class="game-controls" aria-label="게임 조작 버튼">
            <div class="dpad">
              <button type="button" class="pad-btn" data-game-key="left" aria-label="왼쪽으로 이동">◀</button>
              <button type="button" class="pad-btn" data-game-key="up" aria-label="위로 이동">▲</button>
              <button type="button" class="pad-btn" data-game-key="down" aria-label="아래로 이동">▼</button>
              <button type="button" class="pad-btn" data-game-key="right" aria-label="오른쪽으로 이동">▶</button>
            </div>
            <div class="dpad">
              <button type="button" class="pad-btn" data-game-key="space">⚡ 부스트</button>
              <button type="button" class="pad-btn" data-game-key="restart">↻ 다시 시작</button>
            </div>
            <span class="key-help">키보드: 방향키/WASD · Space 부스트 · R 다시 시작</span>
          </div>

          <div id="feedbackBox" class="feedback-box" role="status" aria-live="polite" hidden></div>
          <pre id="logStrip" class="log-strip" aria-label="코드 출력 로그" hidden></pre>
        </section>

        <section class="pane editor-pane" aria-label="자바스크립트 코드 편집기">
          <div class="editor-header">
            <div class="editor-header-left">
              <label for="codeEditor">JavaScript 코드</label>
            </div>
            <div class="editor-header-right">
              <button type="button" id="btnMobileRun" class="btn btn-primary btn-sm mobile-only-inline">▶ 실행·보기</button>
              <button type="button" id="btnMobileGrade" class="btn btn-grade btn-sm mobile-only-inline">✓ 채점</button>
              <button type="button" id="btnResetCode" class="btn btn-sm btn-ghost">↺ 처음 코드로</button>
            </div>
          </div>

          <div id="carryNote" class="carry-note" hidden></div>

          <div class="symbol-bar" role="toolbar" aria-label="자주 쓰는 코딩 기호 입력">
            <button type="button" class="sym-btn" data-insert="{}" data-back="1" aria-label="중괄호 입력">{ }</button>
            <button type="button" class="sym-btn" data-insert="()" data-back="1" aria-label="소괄호 입력">( )</button>
            <button type="button" class="sym-btn" data-insert=" = " data-back="0">=</button>
            <button type="button" class="sym-btn" data-insert=" + " data-back="0">+</button>
            <button type="button" class="sym-btn" data-insert=" - " data-back="0">-</button>
            <button type="button" class="sym-btn" data-insert=" < " data-back="0">&lt;</button>
            <button type="button" class="sym-btn" data-insert=" > " data-back="0">&gt;</button>
            <button type="button" class="sym-btn" data-insert=";" data-back="0">;</button>
            <button type="button" class="sym-btn" data-insert="." data-back="0">.</button>
            <button type="button" class="sym-btn" data-insert='""' data-back="1">""</button>
            <button type="button" class="sym-btn" data-insert="  " data-back="0">들여쓰기</button>
            <button type="button" class="sym-btn" data-insert="__RUN__" data-back="0">▶ 실행</button>
          </div>

          <div class="editor-shell">
            <div id="lineGutter" class="line-gutter" aria-hidden="true"></div>
            <textarea
              id="codeEditor"
              class="code-textarea"
              spellcheck="false"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              aria-describedby="editorShortcuts"
            ></textarea>
          </div>

          <div class="editor-footer">
            <span id="editorShortcuts">실행: Ctrl/Cmd+Enter · 채점: Ctrl/Cmd+Shift+Enter</span>
            <label class="tab-toggle">
              <input type="checkbox" id="tabIndentCheckbox">
              <span>Tab 키로 들여쓰기 (Esc로 해제)</span>
            </label>
          </div>
        </section>
      </div>
    </main>
  </div>

  <!-- ?verify=1 Verification Suite View -->
  <main id="verifyView" class="verify-view" hidden aria-label="자동 검증 결과">
    <div class="verify-header">
      <div>
        <h1>돈 안 버는 코딩 학교 · 자동 검증 리포트</h1>
        <p id="verifyStatus" class="verify-status">검사를 준비하고 있어요...</p>
      </div>
      <div id="verifySummary" class="verify-summary">실행 중...</div>
    </div>
    <div class="verify-table-wrap">
      <table class="verify-table">
        <thead>
          <tr>
            <th scope="col">검사 항목</th>
            <th scope="col" style="width:90px">결과</th>
            <th scope="col">측정값</th>
            <th scope="col">기대값</th>
          </tr>
        </thead>
        <tbody id="verifyTableBody"></tbody>
      </table>
    </div>
  </main>

  <!-- Accessible Modal Dialog -->
  <div id="modalBackdrop" class="modal-backdrop" hidden>
    <div id="modalDialog" class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <div class="modal-head">
        <h2 id="modalTitle"></h2>
        <div class="modal-head-actions">
          <div id="modalActions"></div>
          <button type="button" id="btnCloseModal" class="btn btn-sm" aria-label="창 닫기">닫기 ✕</button>
        </div>
      </div>
      <div id="modalBody" class="modal-body"></div>
    </div>
  </div>

  <!-- Single-page A4 print target for 45-minute teacher lesson plan -->
  <div id="printableTeacherPlan" class="print-only-container" aria-hidden="true"></div>

  <!-- Screen reader polite announcements -->
  <div id="srLive" class="sr-only" aria-live="polite" aria-atomic="true"></div>

  <script>
${combinedJs}
  </script>
</body>
</html>
`;

const outHtmlPath = path.join(outDir, 'index.html');
fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log(`Built ${outHtmlPath} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
