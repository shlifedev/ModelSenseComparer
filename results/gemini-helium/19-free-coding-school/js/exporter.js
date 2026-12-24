/* 완성한 게임을 외부 의존성 없는 단일 HTML 파일로 내보내기 */
(function (global) {
  'use strict';

  function escapeClosingScript(code) {
    return String(code || '').replace(/<\/script/gi, '<\\/script');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildStandaloneHtml(options) {
    var title = (options && options.title) || '나의 별똥별 줍기 게임';
    var userCode = escapeClosingScript((options && options.code) || '');
    var safeTitle = escapeHtml(title);

    // 읽고 고치기 쉬운 순수 HTML/CSS/JS 단일 파일. 외부 네트워크 요청 0건.
    return [
      '<!doctype html>',
      '<html lang="ko">',
      '<head>',
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\';">',
      '  <title>' + safeTitle + '</title>',
      '  <style>',
      '    * { box-sizing: border-box; }',
      '    body {',
      '      margin: 0; min-height: 100vh;',
      '      display: flex; flex-direction: column; align-items: center; justify-content: center;',
      '      gap: 14px; padding: 16px;',
      '      background: #141c1a; color: #f4efe6;',
      '      font-family: "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif;',
      '    }',
      '    h1 { margin: 0; font-size: 1.2rem; font-weight: 700; letter-spacing: -0.02em; }',
      '    .frame {',
      '      width: min(100%, 560px);',
      '      border: 2px solid #2e433e; border-radius: 14px; overflow: hidden;',
      '      background: #162624; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);',
      '    }',
      '    canvas { display: block; width: 100%; height: auto; }',
      '    .hint { margin: 0; font-size: 0.9rem; color: #b7c3be; text-align: center; }',
      '    .pad { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; width: min(100%, 560px); }',
      '    .pad button {',
      '      min-width: 56px; min-height: 46px; padding: 0 14px;',
      '      border: 1px solid #3c544e; border-radius: 10px;',
      '      background: #20312d; color: #f4efe6; font-size: 1rem; font-weight: 600;',
      '      touch-action: manipulation; cursor: pointer;',
      '    }',
      '    .pad button:active { background: #2d4c44; transform: scale(0.97); }',
      '    .foot { margin: 4px 0 0; font-size: 0.8rem; color: #8c9a94; }',
      '  </style>',
      '</head>',
      '<body>',
      '  <h1>' + safeTitle + '</h1>',
      '  <div class="frame">',
      '    <canvas id="game" width="400" height="280" aria-label="' + safeTitle + ' 실행 화면"></canvas>',
      '  </div>',
      '  <p class="hint">방향키로 움직이고, 시작·다시 시작은 Enter · R · 스페이스 키를 눌러 보세요.</p>',
      '  <div class="pad" aria-label="터치 조작 버튼">',
      '    <button type="button" data-key="ArrowLeft" aria-label="왼쪽">←</button>',
      '    <button type="button" data-key="ArrowUp" aria-label="위">↑</button>',
      '    <button type="button" data-key="ArrowDown" aria-label="아래">↓</button>',
      '    <button type="button" data-key="ArrowRight" aria-label="오른쪽">→</button>',
      '    <button type="button" data-key="Enter">시작 / 다시</button>',
      '    <button type="button" id="soundToggle" aria-pressed="false">소리 끄기</button>',
      '  </div>',
      '  <p class="foot">모두의 코딩 공책에서 직접 만든 게임이에요. 이 파일을 메모장으로 열어 코드를 계속 고칠 수 있어요.</p>',
      '',
      '  <script>',
      '  (function () {',
      '    "use strict";',
      '    var canvas = document.getElementById("game");',
      '    var ctx = canvas.getContext("2d");',
      '    var WIDTH = 400;',
      '    var HEIGHT = 280;',
      '    var held = Object.create(null);',
      '    var prev = Object.create(null);',
      '    var muted = false;',
      '    var audioCtx = null;',
      '',
      '    function norm(k) {',
      '      var s = String(k || "").toLowerCase();',
      '      if (s === "left" || s === "왼쪽") return "arrowleft";',
      '      if (s === "right" || s === "오른쪽") return "arrowright";',
      '      if (s === "up" || s === "위") return "arrowup";',
      '      if (s === "down" || s === "아래") return "arrowdown";',
      '      if (s === "space" || s === "spacebar" || s === "스페이스") return " ";',
      '      if (s === "엔터") return "enter";',
      '      return s;',
      '    }',
      '',
      '    function clear(color) { ctx.fillStyle = color || "#162624"; ctx.fillRect(0, 0, WIDTH, HEIGHT); }',
      '    function rect(x, y, w, h, color) { ctx.fillStyle = color || "#ffffff"; ctx.fillRect(x, y, w, h); }',
      '    function circle(x, y, r, color) {',
      '      ctx.fillStyle = color || "#ffd166";',
      '      ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill();',
      '    }',
      '    function text(str, x, y, color, size) {',
      '      ctx.fillStyle = color || "#f4efe6";',
      '      ctx.font = "600 " + (size || 16) + "px \\"Apple SD Gothic Neo\\", \\"Noto Sans KR\\", \\"Malgun Gothic\\", system-ui, sans-serif";',
      '      ctx.textBaseline = "top";',
      '      ctx.fillText(String(str), x, y);',
      '    }',
      '    function key(name) { return Boolean(held[norm(name)]); }',
      '    function keyPressed(name) { var k = norm(name); return Boolean(held[k] && !prev[k]); }',
      '    function random(min, max) {',
      '      var a = Math.ceil(min), b = Math.floor(max);',
      '      if (b < a) { var t = a; a = b; b = t; }',
      '      return Math.floor(Math.random() * (b - a + 1)) + a;',
      '    }',
      '    function log() { if (window.console) console.log.apply(console, arguments); }',
      '    function beep(freq, endFreq, dur, type, delay) {',
      '      if (muted) return;',
      '      try {',
      '        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();',
      '        var now = audioCtx.currentTime + (delay || 0);',
      '        var osc = audioCtx.createOscillator(), g = audioCtx.createGain();',
      '        osc.type = type || "triangle";',
      '        osc.frequency.setValueAtTime(freq, now);',
      '        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);',
      '        g.gain.setValueAtTime(0.0001, now);',
      '        g.gain.linearRampToValueAtTime(0.07, now + 0.01);',
      '        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);',
      '        osc.connect(g); g.connect(audioCtx.destination);',
      '        osc.start(now); osc.stop(now + dur + 0.02);',
      '      } catch (e) {}',
      '    }',
      '    function sound(kind) {',
      '      if (kind === "star" || kind === "coin") { beep(587, 880, 0.14, "triangle", 0); beep(880, 1175, 0.15, "sine", 0.06); }',
      '      else if (kind === "hit" || kind === "hurt") { beep(190, 82, 0.18, "sawtooth", 0); }',
      '      else if (kind === "over") { beep(330, 330, 0.16, "triangle", 0); beep(262, 220, 0.28, "triangle", 0.15); }',
      '      else if (kind === "start") { beep(392, 523, 0.15, "triangle", 0); }',
      '    }',
      '',
      '    window.addEventListener("keydown", function (e) {',
      '      if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].indexOf(e.key) >= 0) e.preventDefault();',
      '      held[norm(e.key)] = true;',
      '    });',
      '    window.addEventListener("keyup", function (e) { held[norm(e.key)] = false; });',
      '    document.querySelectorAll("[data-key]").forEach(function (btn) {',
      '      var k = norm(btn.getAttribute("data-key"));',
      '      var down = function (e) { e.preventDefault(); held[k] = true; };',
      '      var up = function () { held[k] = false; };',
      '      btn.addEventListener("pointerdown", down);',
      '      btn.addEventListener("pointerup", up);',
      '      btn.addEventListener("pointerleave", up);',
      '      btn.addEventListener("pointercancel", up);',
      '    });',
      '    var soundBtn = document.getElementById("soundToggle");',
      '    soundBtn.addEventListener("click", function () {',
      '      muted = !muted;',
      '      soundBtn.setAttribute("aria-pressed", String(muted));',
      '      soundBtn.textContent = muted ? "소리 켜기" : "소리 끄기";',
      '    });',
      '',
      '    // ===== 여기서부터 직접 만든 게임 코드예요 =====',
      userCode,
      '    // ===== 여기까지 직접 만든 게임 코드예요 =====',
      '',
      '    if (typeof setup === "function") setup();',
      '    function loop() {',
      '      if (typeof update === "function") update();',
      '      if (typeof draw === "function") draw();',
      '      prev = Object.assign(Object.create(null), held);',
      '      requestAnimationFrame(loop);',
      '    }',
      '    requestAnimationFrame(loop);',
      '  })();',
      '  </script>',
      '</body>',
      '</html>'
    ].join('\n');
  }

  function exportGameFile(code, title) {
    var html = buildStandaloneHtml({ code: code, title: title });
    var filename = 'my-star-game.html';
    if (global.FCSStorage && global.FCSStorage.downloadFile) {
      global.FCSStorage.downloadFile(filename, html, 'text/html;charset=utf-8');
    }
    return html;
  }

  global.FCSExporter = {
    buildStandaloneHtml: buildStandaloneHtml,
    exportGameFile: exportGameFile
  };
})(window);
