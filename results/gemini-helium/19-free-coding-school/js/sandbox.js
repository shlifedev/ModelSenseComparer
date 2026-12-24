/* 격리된 Blob Web Worker 실행기 + 무한 루프 강제 종료 + 동작 기반 채점 엔진
 * 학습자 코드는 별도 스레드의 Web Worker에서 실행되므로:
 * 1) 무한 루프를 짜도 메인 화면이 멈추지 않고 1초 안에 강제 종료됩니다.
 * 2) document / window / localStorage / fetch / XHR / WebSocket 등에 접근할 수 없습니다.
 */
(function (global) {
  'use strict';

  var CANVAS_W = 400;
  var CANVAS_H = 280;
  var DEFAULT_TIMEOUT_MS = 1000;

  // Worker 안에 공통으로 들어가는 안전한 런타임 + 그리기 명령 기록기 + 줄 번호 계산기
  var WORKER_COMMON = [
    "'use strict';",
    "var _W = " + CANVAS_W + ";",
    "var _H = " + CANVAS_H + ";",
    "var _MAX_DRAWS = 900;",
    "var _rngState = 123456789;",
    "function _seedRng(s) { _rngState = (s >>> 0) || 1; }",
    "function _rand() {",
    "  var t = _rngState += 0x6D2B79F5;",
    "  t = Math.imul(t ^ (t >>> 15), t | 1);",
    "  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);",
    "  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;",
    "}",
    "var _KEY_ALIASES = {",
    "  'left': 'arrowleft', '왼쪽': 'arrowleft', 'arrowleft': 'arrowleft',",
    "  'right': 'arrowright', '오른쪽': 'arrowright', 'arrowright': 'arrowright',",
    "  'up': 'arrowup', '위': 'arrowup', 'arrowup': 'arrowup',",
    "  'down': 'arrowdown', '아래': 'arrowdown', 'arrowdown': 'arrowdown',",
    "  ' ': ' ', 'space': ' ', 'spacebar': ' ', '스페이스': ' ',",
    "  'enter': 'enter', '엔터': 'enter',",
    "  'r': 'r', 'a': 'a', 'd': 'd', 'w': 'w', 's': 's'",
    "};",
    "function _normKey(name) {",
    "  var k = String(name || '').toLowerCase();",
    "  return _KEY_ALIASES[k] !== undefined ? _KEY_ALIASES[k] : k;",
    "}",
    "function _extractLine(err, offset) {",
    "  if (!err || !err.stack) return null;",
    "  var lines = String(err.stack).split('\\n');",
    "  for (var i = 0; i < lines.length; i++) {",
    "    var m = lines[i].match(/<anonymous>:(\\d+):\\d+/);",
    "    if (!m) m = lines[i].match(/Function:(\\d+):\\d+/);",
    "    if (m) {",
    "      var raw = parseInt(m[1], 10);",
    "      var adj = raw - offset;",
    "      if (adj >= 1) return adj;",
    "    }",
    "  }",
    "  return null;",
    "}",
    "function _hardenGlobals() {",
    "  var block = ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','indexedDB','caches','BroadcastChannel','SharedWorker','Worker','navigator'];",
    "  for (var i = 0; i < block.length; i++) {",
    "    try { Object.defineProperty(self, block[i], { value: undefined, writable: false, configurable: false }); } catch (e) {",
    "      try { self[block[i]] = undefined; } catch (e2) {}",
    "    }",
    "  }",
    "}",
    "function _compileUserCode(userCode, useSeededRng) {",
    "  var draws = [];",
    "  var sounds = [];",
    "  var logs = [];",
    "  var held = Object.create(null);",
    "  var prevHeld = Object.create(null);",
    "  var api = {",
    "    WIDTH: _W,",
    "    HEIGHT: _H,",
    "    clear: function (color) {",
    "      draws.length = 0;",
    "      draws.push({ t: 'clear', c: String(color || '#162624') });",
    "    },",
    "    rect: function (x, y, w, h, color) {",
    "      if (draws.length >= _MAX_DRAWS) return;",
    "      draws.push({ t: 'rect', x: +x || 0, y: +y || 0, w: +w || 0, h: +h || 0, c: String(color || '#ffffff') });",
    "    },",
    "    circle: function (x, y, r, color) {",
    "      if (draws.length >= _MAX_DRAWS) return;",
    "      var rad = +r || 0;",
    "      if (rad < 0) rad = 0;",
    "      draws.push({ t: 'circle', x: +x || 0, y: +y || 0, r: rad, c: String(color || '#ffd166') });",
    "    },",
    "    text: function (str, x, y, color, size) {",
    "      if (draws.length >= _MAX_DRAWS) return;",
    "      draws.push({ t: 'text', s: String(str === undefined ? '' : str), x: +x || 0, y: +y || 0, c: String(color || '#f8fafc'), sz: +size || 16 });",
    "    },",
    "    key: function (name) { return Boolean(held[_normKey(name)]); },",
    "    keyPressed: function (name) { var k = _normKey(name); return Boolean(held[k] && !prevHeld[k]); },",
    "    sound: function (kind) { if (sounds.length < 16) sounds.push(String(kind || 'star')); },",
    "    random: function (min, max) {",
    "      var a = Math.ceil(Number(min));",
    "      var b = Math.floor(Number(max));",
    "      if (!isFinite(a)) a = 0;",
    "      if (!isFinite(b)) b = 1;",
    "      if (b < a) { var tmp = a; a = b; b = tmp; }",
    "      var r = useSeededRng ? _rand() : Math.random();",
    "      return Math.floor(r * (b - a + 1)) + a;",
    "    },",
    "    log: function () {",
    "      if (logs.length >= 24) return;",
    "      var parts = [];",
    "      for (var i = 0; i < arguments.length; i++) {",
    "        var v = arguments[i];",
    "        if (typeof v === 'object' && v !== null) {",
    "          try { parts.push(JSON.stringify(v)); } catch (e) { parts.push(String(v)); }",
    "        } else { parts.push(String(v)); }",
    "      }",
    "      logs.push(parts.join(' ').slice(0, 200));",
    "    }",
    "  };",
    "  var safeConsole = { log: api.log, warn: api.log, error: api.log, info: api.log };",
    "  var shadowNames = ['WIDTH','HEIGHT','clear','rect','circle','text','key','keyPressed','sound','random','log','console','window','document','localStorage','sessionStorage','fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','self','globalThis','postMessage','onmessage','onerror','indexedDB','caches','navigator','location','Worker','SharedWorker','BroadcastChannel','_lineProbe'];",
    "  var header = '\\n\"use strict\";\\nvar __offsetLine = _lineProbe();\\n';",
    "  var footer = '\\nreturn { setup: (typeof setup === \"function\" ? setup : null), update: (typeof update === \"function\" ? update : null), draw: (typeof draw === \"function\" ? draw : null), __offsetLine: __offsetLine };';",
    "  var offset = 2;",
    "  var probeFn = function () { return 0; };",
    "  var wrapped = header + userCode + footer;",
    "  var fn;",
    "  var lineArgs = shadowNames.concat([wrapped]);",
    "  try {",
    "    fn = Function.apply(null, lineArgs);",
    "  } catch (syntaxErr) {",
    "    return { ok: false, error: { name: syntaxErr.name || 'SyntaxError', message: syntaxErr.message, line: _extractLine(syntaxErr, 4) } };",
    "  }",
    "  // V8의 new Function 래퍼 오프셋을 실제로 측정해 줄 번호를 정확히 보정합니다.",
    "  var measuredOffset = 4;",
    "  var hooks;",
    "  try {",
    "    hooks = fn(",
    "      api.WIDTH, api.HEIGHT, api.clear, api.rect, api.circle, api.text, api.key, api.keyPressed, api.sound, api.random, api.log, safeConsole,",
    "      undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,",
    "      function () {",
    "        var l = _extractLine(new Error('probe'), 0);",
    "        return l || 4;",
    "      }",
    "    );",
    "    if (hooks && hooks.__offsetLine) measuredOffset = hooks.__offsetLine;",
    "  } catch (runErr) {",
    "    return { ok: false, error: { name: runErr.name || 'Error', message: runErr.message, line: _extractLine(runErr, measuredOffset) } };",
    "  }",
    "  return {",
    "    ok: true,",
    "    setup: hooks && hooks.setup,",
    "    update: hooks && hooks.update,",
    "    draw: hooks && hooks.draw,",
    "    measuredOffset: measuredOffset,",
    "    draws: draws,",
    "    sounds: sounds,",
    "    logs: logs,",
    "    setKeys: function (nextHeld) {",
    "      prevHeld = held;",
    "      held = Object.create(null);",
    "      if (nextHeld) {",
    "        for (var i = 0; i < nextHeld.length; i++) held[_normKey(nextHeld[i])] = true;",
    "      }",
    "    },",
    "    clearFrameBuffers: function () { draws.length = 0; sounds.length = 0; logs.length = 0; }",
    "  };",
    "}"
  ].join('\n');

  function makeLiveWorkerUrl() {
    var src = WORKER_COMMON + '\n' + [
      "var _rt = null;",
      "_hardenGlobals();",
      "self.onmessage = function (e) {",
      "  var msg = e.data || {};",
      "  if (msg.type === 'init') {",
      "    _seedRng(msg.seed || (Date.now() & 0xffffffff));",
      "    _rt = _compileUserCode(String(msg.code || ''), false);",
      "    if (!_rt.ok) {",
      "      self.postMessage({ type: 'error', error: _rt.error });",
      "      return;",
      "    }",
      "    try {",
      "      if (_rt.setup) _rt.setup();",
      "      if (_rt.draw && _rt.draws.length === 0) _rt.draw();",
      "    } catch (err) {",
      "      self.postMessage({ type: 'error', error: { name: err.name || 'Error', message: err.message, line: _extractLine(err, _rt.measuredOffset) } });",
      "      return;",
      "    }",
      "    self.postMessage({ type: 'ready', draws: _rt.draws.slice(), sounds: _rt.sounds.slice(), logs: _rt.logs.slice() });",
      "    _rt.clearFrameBuffers();",
      "  } else if (msg.type === 'tick') {",
      "    if (!_rt || !_rt.ok) return;",
      "    _rt.setKeys(msg.keys);",
      "    try {",
      "      if (_rt.update) _rt.update();",
      "      if (_rt.draw) _rt.draw();",
      "    } catch (err) {",
      "      self.postMessage({ type: 'error', error: { name: err.name || 'Error', message: err.message, line: _extractLine(err, _rt.measuredOffset) } });",
      "      _rt = null;",
      "      return;",
      "    }",
      "    self.postMessage({ type: 'frame', draws: _rt.draws.slice(), sounds: _rt.sounds.slice(), logs: _rt.logs.slice() });",
      "    _rt.clearFrameBuffers();",
      "  }",
      "};"
    ].join('\n');
    return URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
  }

  // 동작 기반 채점 도우미: 변수 이름/색상/정답 코드에 의존하지 않고 실제 화면 출력과 입력 반응으로 판정
  var GRADE_HELPERS = [
    "function _colorLum(hex) {",
    "  var s = String(hex || '').trim().toLowerCase();",
    "  var named = { white: '#ffffff', yellow: '#ffff00', gold: '#ffd700', orange: '#ffa500', pink: '#ffc0cb', cyan: '#00ffff', lime: '#00ff00', red: '#ff0000', black: '#000000', gray: '#808080', grey: '#808080', purple: '#800080', brown: '#8b4513', slategray: '#708090', darkgray: '#555555' };",
    "  if (named[s]) s = named[s];",
    "  if (s[0] === '#') {",
    "    var h = s.slice(1);",
    "    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];",
    "    if (h.length >= 6) {",
    "      var r = parseInt(h.slice(0,2), 16) / 255;",
    "      var g = parseInt(h.slice(2,4), 16) / 255;",
    "      var b = parseInt(h.slice(4,6), 16) / 255;",
    "      return 0.2126 * r + 0.7152 * g + 0.0722 * b;",
    "    }",
    "  }",
    "  var rgb = s.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);",
    "  if (rgb) return (0.2126 * +rgb[1] + 0.7152 * +rgb[2] + 0.0722 * +rgb[3]) / 255;",
    "  return 0.5;",
    "}",
    "function _shapeCenter(d) {",
    "  if (d.t === 'circle') return { x: d.x, y: d.y, size: d.r * 2, kind: 'circle', c: d.c, r: d.r };",
    "  if (d.t === 'rect') return { x: d.x + d.w / 2, y: d.y + d.h / 2, size: Math.max(d.w, d.h), kind: 'rect', c: d.c, w: d.w, h: d.h };",
    "  return null;",
    "}",
    "function _extractShapes(draws) {",
    "  var out = [];",
    "  for (var i = 0; i < draws.length; i++) {",
    "    var d = draws[i];",
    "    if (d.t === 'circle' || d.t === 'rect') {",
    "      // 전체 배경용 큰 사각형은 제외",
    "      if (d.t === 'rect' && d.w >= _W * 0.85 && d.h >= _H * 0.85) continue;",
    "      var sc = _shapeCenter(d);",
    "      if (sc && isFinite(sc.x) && isFinite(sc.y)) out.push(sc);",
    "    }",
    "  }",
    "  return out;",
    "}",
    "function _extractTexts(draws) {",
    "  var out = [];",
    "  for (var i = 0; i < draws.length; i++) {",
    "    if (draws[i].t === 'text') out.push(draws[i]);",
    "  }",
    "  return out;",
    "}",
    "function _allNumbersInTexts(draws) {",
    "  var ts = _extractTexts(draws);",
    "  var nums = [];",
    "  for (var i = 0; i < ts.length; i++) {",
    "    var s = ts[i].s;",
    "    var hearts = (s.match(/[♥❤●◆★]/g) || []).length;",
    "    if (hearts > 0 && !/\\d/.test(s)) {",
    "      nums.push({ text: s, val: hearts, label: 'hearts', y: ts[i].y, x: ts[i].x, idx: i });",
    "      continue;",
    "    }",
    "    var matches = s.match(/-?\\d+/g);",
    "    if (matches) {",
    "      for (var j = 0; j < matches.length; j++) {",
    "        nums.push({ text: s, val: parseInt(matches[j], 10), label: s.replace(/-?\\d+/g, '#').trim(), y: ts[i].y, x: ts[i].x, idx: i });",
    "      }",
    "    }",
    "  }",
    "  return nums;",
    "}",
    "function _matchShapes(prev, next) {",
    "  var used = Object.create(null);",
    "  var pairs = [];",
    "  for (var i = 0; i < prev.length; i++) {",
    "    var bestJ = -1, bestDist = 48;",
    "    for (var j = 0; j < next.length; j++) {",
    "      if (used[j]) continue;",
    "      if (prev[i].c.toLowerCase() !== next[j].c.toLowerCase() && prev[i].kind !== next[j].kind) continue;",
    "      var dx = next[j].x - prev[i].x;",
    "      var dy = next[j].y - prev[i].y;",
    "      var dist = Math.sqrt(dx * dx + dy * dy);",
    "      if (dist < bestDist) { bestDist = dist; bestJ = j; }",
    "    }",
    "    if (bestJ >= 0) {",
    "      used[bestJ] = true;",
    "      pairs.push({ a: prev[i], b: next[bestJ], dx: next[bestJ].x - prev[i].x, dy: next[bestJ].y - prev[i].y });",
    "    }",
    "  }",
    "  return pairs;",
    "}",
    "function _makeSim(code, seed) {",
    "  _seedRng(seed || 424242);",
    "  var rt = _compileUserCode(code, true);",
    "  if (!rt.ok) return { ok: false, error: rt.error };",
    "  var allSounds = [];",
    "  var lastDraws = [];",
    "  var lastLogs = [];",
    "  try {",
    "    if (rt.setup) rt.setup();",
    "    if (rt.draw) rt.draw();",
    "    lastDraws = rt.draws.slice();",
    "    lastLogs = rt.logs.slice();",
    "    allSounds = allSounds.concat(rt.sounds);",
    "    rt.clearFrameBuffers();",
    "  } catch (err) {",
    "    return { ok: false, error: { name: err.name || 'Error', message: err.message, line: _extractLine(err, rt.measuredOffset) } };",
    "  }",
    "  function step(frames, keys) {",
    "    var n = frames || 1;",
    "    for (var i = 0; i < n; i++) {",
    "      rt.setKeys(keys || []);",
    "      try {",
    "        if (rt.update) rt.update();",
    "        if (rt.draw) rt.draw();",
    "      } catch (err) {",
    "        return { ok: false, error: { name: err.name || 'Error', message: err.message, line: _extractLine(err, rt.measuredOffset) } };",
    "      }",
    "      lastDraws = rt.draws.slice();",
    "      lastLogs = rt.logs.slice();",
    "      for (var s = 0; s < rt.sounds.length; s++) allSounds.push(rt.sounds[s]);",
    "      rt.clearFrameBuffers();",
    "    }",
    "    return { ok: true, draws: lastDraws };",
    "  }",
    "  return {",
    "    ok: true,",
    "    step: step,",
    "    draws: function () { return lastDraws; },",
    "    shapes: function () { return _extractShapes(lastDraws); },",
    "    texts: function () { return _extractTexts(lastDraws); },",
    "    nums: function () { return _allNumbersInTexts(lastDraws); },",
    "    logs: function () { return lastLogs; },",
    "    sounds: function () { return allSounds; },",
    "    clearSounds: function () { allSounds.length = 0; },",
    "    W: _W, H: _H,",
    "    lum: _colorLum,",
    "    match: _matchShapes",
    "  };",
    "}",
    "function _detectPlayer(code, startKeys) {",
    "  // 오른쪽/왼쪽 입력에 따라 가로로 움직이는 도형을 플레이어로 식별",
    "  var simA = _makeSim(code, 777);",
    "  var simB = _makeSim(code, 777);",
    "  if (!simA.ok || !simB.ok) return null;",
    "  if (startKeys && startKeys.length) { simA.step(2, startKeys); simB.step(2, startKeys); simA.step(4, []); simB.step(4, []); }",
    "  simA.step(12, ['ArrowRight']);",
    "  simB.step(12, ['ArrowLeft']);",
    "  var a = simA.shapes(), b = simB.shapes();",
    "  var best = null, bestDiff = 6;",
    "  for (var i = 0; i < a.length; i++) {",
    "    for (var j = 0; j < b.length; j++) {",
    "      if (a[i].kind !== b[j].kind || a[i].c.toLowerCase() !== b[j].c.toLowerCase()) continue;",
    "      if (Math.abs(a[i].y - b[j].y) > 8) continue;",
    "      var diff = a[i].x - b[j].x;",
    "      if (diff > bestDiff) { bestDiff = diff; best = { kind: a[i].kind, c: a[i].c, r: a[i].r, w: a[i].w, h: a[i].h, midY: a[i].y }; }",
    "    }",
    "  }",
    "  return best;",
    "}",
    "function _isSamePlayerShape(s, info) {",
    "  if (!info) return false;",
    "  if (s.kind !== info.kind || s.c.toLowerCase() !== info.c.toLowerCase()) return false;",
    "  if (info.kind === 'circle' && info.r && s.r) return Math.abs(s.r - info.r) <= 2;",
    "  if (info.kind === 'rect' && info.w && s.w) return Math.abs(s.w - info.w) <= 3;",
    "  return true;",
    "}"
  ].join('\n');

  function makeGradeWorkerUrl(testFnSource) {
    var src = WORKER_COMMON + '\n' + GRADE_HELPERS + '\n' + [
      "_hardenGlobals();",
      "self.onmessage = function (e) {",
      "  var msg = e.data || {};",
      "  var code = String(msg.code || '');",
      "  var fn = new Function('makeSim', 'detectPlayer', 'isSamePlayerShape', 'W', 'H', 'lum', 'match', 'extractShapes', 'extractTexts', 'allNumbers', 'return (' + " + JSON.stringify(testFnSource) + " + ')(makeSim, detectPlayer, isSamePlayerShape, W, H, lum, match, extractShapes, extractTexts, allNumbers);');",
      "  try {",
      "    var apiWrap = {",
      "      makeSim: function (seed) { return _makeSim(code, seed); },",
      "      detectPlayer: function (sk) { return _detectPlayer(code, sk); }",
      "    };",
      "    var res = fn(apiWrap.makeSim, apiWrap.detectPlayer, _isSamePlayerShape, _W, _H, _colorLum, _matchShapes, _extractShapes, _extractTexts, _allNumbersInTexts);",
      "    self.postMessage({ ok: true, result: res });",
      "  } catch (err) {",
      "    self.postMessage({ ok: false, error: { name: err.name || 'Error', message: err.message, line: null } });",
      "  }",
      "};"
    ].join('\n');
    return URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
  }

  // 실행 결과(draws)를 메인 스레드 Canvas 2D에 그대로 그림
  function renderDraws(ctx, draws) {
    if (!ctx) return;
    if (!draws || !draws.length) {
      ctx.fillStyle = '#162624';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      return;
    }
    var hasClear = false;
    for (var i = 0; i < draws.length; i++) {
      var d = draws[i];
      if (d.t === 'clear') {
        hasClear = true;
        ctx.fillStyle = d.c;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else if (d.t === 'rect') {
        ctx.fillStyle = d.c;
        ctx.fillRect(d.x, d.y, d.w, d.h);
      } else if (d.t === 'circle') {
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.t === 'text') {
        ctx.fillStyle = d.c;
        ctx.font = '600 ' + (d.sz || 16) + 'px "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(d.s, d.x, d.y);
      }
    }
    if (!hasClear) {
      // clear()를 안 쓴 경우라도 깨끗하게 유지되도록 그대로 둠
    }
  }

  function createLiveRunner(opts) {
    var canvas = opts.canvas;
    var ctx = canvas ? canvas.getContext('2d') : null;
    var onError = opts.onError || function () {};
    var onLog = opts.onLog || function () {};
    var onSound = opts.onSound || function () {};
    var onStatus = opts.onStatus || function () {};
    var onFrame = opts.onFrame || null;

    var worker = null;
    var workerUrl = null;
    var rafId = null;
    var watchId = null;
    var running = false;
    var paused = false;
    var waitingAck = false;
    var waitStart = 0;
    var currentCode = '';
    var heldKeys = new Set();
    var lastFrameAt = 0;
    var logCountWindow = 0;
    var logWindowStart = 0;
    var timeoutMs = opts.timeoutMs || DEFAULT_TIMEOUT_MS;

    function cleanupWorker() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (watchId) { clearInterval(watchId); watchId = null; }
      if (worker) {
        try { worker.terminate(); } catch (e) {}
        worker = null;
      }
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
        workerUrl = null;
      }
      waitingAck = false;
    }

    function stop(statusLabel) {
      running = false;
      paused = false;
      cleanupWorker();
      if (statusLabel) onStatus(statusLabel);
    }

    function handleLogs(logs) {
      if (!logs || !logs.length) return;
      var now = Date.now();
      if (now - logWindowStart > 1000) {
        logWindowStart = now;
        logCountWindow = 0;
      }
      for (var i = 0; i < logs.length; i++) {
        if (logCountWindow >= 16) return;
        logCountWindow++;
        onLog(logs[i]);
      }
    }

    function startWatchdog() {
      if (watchId) clearInterval(watchId);
      watchId = setInterval(function () {
        if (!running || paused || !waitingAck) return;
        var elapsed = Date.now() - waitStart;
        if (elapsed >= timeoutMs) {
          stop('timeout');
          onError({ type: 'timeout', name: 'TimeoutError', message: elapsed + 'ms 동안 응답 없음', elapsedMs: elapsed }, currentCode);
        }
      }, 60);
    }

    function scheduleTick() {
      if (!running || paused || !worker) return;
      rafId = requestAnimationFrame(function (ts) {
        if (!running || paused || !worker) return;
        if (waitingAck) {
          scheduleTick();
          return;
        }
        // 약 60fps에 맞추어 과도한 메시지 방지
        if (lastFrameAt && ts - lastFrameAt < 14) {
          scheduleTick();
          return;
        }
        lastFrameAt = ts;
        waitingAck = true;
        waitStart = Date.now();
        try {
          worker.postMessage({ type: 'tick', keys: Array.from(heldKeys) });
        } catch (e) {
          stop('error');
        }
      });
    }

    function run(code, seed) {
      stop();
      currentCode = String(code || '');
      running = true;
      paused = false;
      onStatus('running');

      try {
        workerUrl = makeLiveWorkerUrl();
        worker = new Worker(workerUrl);
      } catch (e) {
        stop('error');
        onError({ name: 'WorkerError', message: '격리 실행 환경을 열지 못했어요: ' + e.message }, currentCode);
        return;
      }

      worker.onmessage = function (e) {
        var msg = e.data || {};
        waitingAck = false;
        if (msg.type === 'error') {
          stop('error');
          onError(msg.error, currentCode);
          return;
        }
        if (msg.type === 'ready' || msg.type === 'frame') {
          if (ctx) renderDraws(ctx, msg.draws);
          if (onFrame) onFrame(msg.draws);
          if (msg.sounds && msg.sounds.length) {
            for (var i = 0; i < msg.sounds.length; i++) onSound(msg.sounds[i]);
          }
          handleLogs(msg.logs);
          if (running && !paused) scheduleTick();
        }
      };

      worker.onerror = function (e) {
        stop('error');
        onError({ name: 'Error', message: (e && e.message) || '알 수 없는 실행 오류', line: null }, currentCode);
      };

      waitingAck = true;
      waitStart = Date.now();
      startWatchdog();
      worker.postMessage({ type: 'init', code: currentCode, seed: seed || Date.now() });
    }

    function setPaused(p) {
      paused = Boolean(p);
      if (!running) return;
      if (paused) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        waitingAck = false;
        onStatus('paused');
      } else {
        onStatus('running');
        scheduleTick();
      }
    }

    function setKeyDown(key) { heldKeys.add(String(key)); }
    function setKeyUp(key) { heldKeys.delete(String(key)); }
    function clearKeys() { heldKeys.clear(); }

    return {
      run: run,
      stop: stop,
      setPaused: setPaused,
      isRunning: function () { return running; },
      isPaused: function () { return paused; },
      setKeyDown: setKeyDown,
      setKeyUp: setKeyUp,
      clearKeys: clearKeys
    };
  }

  function gradeCode(code, testFn, timeoutMs) {
    return new Promise(function (resolve) {
      var limit = timeoutMs || DEFAULT_TIMEOUT_MS;
      var started = performance.now();
      var settled = false;
      var url = null;
      var w = null;
      var timer = null;

      function finish(payload) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        if (w) { try { w.terminate(); } catch (e) {} w = null; }
        if (url) { URL.revokeObjectURL(url); url = null; }
        payload.elapsedMs = Math.round(performance.now() - started);
        resolve(payload);
      }

      try {
        url = makeGradeWorkerUrl(testFn.toString());
        w = new Worker(url);
      } catch (e) {
        finish({ ok: false, error: { name: 'WorkerError', message: e.message }, passed: false, checks: [] });
        return;
      }

      timer = setTimeout(function () {
        finish({
          ok: false,
          error: { type: 'timeout', name: 'TimeoutError', message: limit + 'ms 초과' },
          passed: false,
          checks: [{ label: '코드 안전 종료', pass: false, detail: limit + 'ms 안에 끝나지 않아 강제로 멈췄어요.' }]
        });
      }, limit);

      w.onmessage = function (e) {
        var msg = e.data || {};
        if (!msg.ok) {
          finish({ ok: false, error: msg.error, passed: false, checks: [] });
          return;
        }
        var res = msg.result || {};
        if (res.compileError) {
          finish({ ok: false, error: res.compileError, passed: false, checks: res.checks || [] });
          return;
        }
        finish({
          ok: true,
          passed: Boolean(res.passed),
          summary: res.summary || '',
          checks: res.checks || []
        });
      };

      w.onerror = function (e) {
        finish({ ok: false, error: { name: 'Error', message: (e && e.message) || '채점 실행 오류' }, passed: false, checks: [] });
      };

      w.postMessage({ code: String(code || '') });
    });
  }

  // 격리 보안 확인 (?verify=1 용): document/window/localStorage/fetch 접근이 막히는지 검사
  function testIsolation(timeoutMs) {
    return new Promise(function (resolve) {
      var probeCode = [
        "function setup() {",
        "  log(JSON.stringify({",
        "    doc: typeof document,",
        "    win: typeof window,",
        "    ls: typeof localStorage,",
        "    fetch: typeof fetch,",
        "    xhr: typeof XMLHttpRequest,",
        "    ws: typeof WebSocket,",
        "    imp: typeof importScripts",
        "  }));",
        "}"
      ].join('\n');

      var probeTest = function (makeSim) {
        var sim = makeSim(1);
        if (!sim.ok) return { passed: false, summary: '실행 실패' };
        var logs = sim.logs();
        if (!logs.length) return { passed: false, summary: '로그 없음' };
        var info = JSON.parse(logs[0]);
        var allUndef = info.doc === 'undefined' && info.win === 'undefined' && info.ls === 'undefined' &&
          info.fetch === 'undefined' && info.xhr === 'undefined' && info.ws === 'undefined' && info.imp === 'undefined';
        return {
          passed: allUndef,
          summary: logs[0],
          checks: [{ label: '위험 전역 객체 차단', pass: allUndef, detail: logs[0] }]
        };
      };

      gradeCode(probeCode, probeTest, timeoutMs || 1000).then(resolve);
    });
  }

  global.FCSSandbox = {
    CANVAS_W: CANVAS_W,
    CANVAS_H: CANVAS_H,
    createLiveRunner: createLiveRunner,
    gradeCode: gradeCode,
    testIsolation: testIsolation,
    renderDraws: renderDraws
  };
})(window);
