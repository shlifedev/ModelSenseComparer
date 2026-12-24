#!/usr/bin/env node
'use strict';

// Bundles out/src/*.js + presets + game into a single standalone out/playground/index.html
// that opens directly via file:// (double-click, no server, no CDN, no ES module CORS).

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const EXAMPLES_DIR = path.join(ROOT, 'examples');
const OUT_DIR = path.join(ROOT, 'playground');
const OUT_FILE = path.join(OUT_DIR, 'index.html');

const MODULE_ORDER = [
  'diagnostics',
  'lexer',
  'ast',
  'types',
  'parser',
  'checker',
  'ir',
  'lower',
  'optimizer',
  'wasm-encoder',
  'codegen',
  'compiler',
];

function buildBundleJs() {
  const parts = [];
  parts.push('(function(global){');
  parts.push('  const __mods = {};');
  parts.push('  const __cache = {};');
  parts.push('  function __require(id) {');
  parts.push('    const key = id.replace(/^\\.\\//, "").replace(/\\.js$/, "");');
  parts.push('    if (__cache[key]) return __cache[key].exports;');
  parts.push('    const fn = __mods[key];');
  parts.push('    if (!fn) throw new Error("Missing bundled module: " + key);');
  parts.push('    const mod = { exports: {} };');
  parts.push('    __cache[key] = mod;');
  parts.push('    fn(mod, mod.exports, __require);');
  parts.push('    return mod.exports;');
  parts.push('  }');
  for (const name of MODULE_ORDER) {
    const code = fs.readFileSync(path.join(SRC_DIR, `${name}.js`), 'utf8');
    parts.push(`  __mods[${JSON.stringify(name)}] = function(module, exports, require) {\n${code}\n  };`);
  }
  parts.push('  global.Lumen = __require("compiler");');
  parts.push('})(window);');
  return parts.join('\n').replace(/<\/script>/gi, '<\\/script>');
}

const starDriftSrc = fs.readFileSync(path.join(EXAMPLES_DIR, 'star_drift.lum'), 'utf8');
const helloGameSrc = fs.readFileSync(path.join(EXAMPLES_DIR, 'hello_game.lum'), 'utf8');

const PRESETS = {
  hello: {
    label: 'Wave Scorer (Start Here)',
    isGame: false,
    code: helloGameSrc,
  },
  game: {
    label: 'Star Drift (60fps Game)',
    isGame: true,
    code: starDriftSrc,
  },
  closures: {
    label: 'Closures & Generics',
    isGame: false,
    code: `struct Pair<A, B> {
  first: A,
  second: B,
}

fn make_counter(start: int, step: int) -> fn() -> int {
  let mut n = start
  fn() -> int {
    let cur = n
    n += step
    cur
  }
}

fn fold<A, B>(xs: [A], init: B, f: fn(B, A) -> B) -> B {
  let mut acc = init
  for x in xs {
    acc = f(acc, x)
  }
  acc
}

fn make_adder(k: int) -> fn(int) -> int {
  fn(x: int) => x + k
}

fn main() {
  let c = make_counter(10, 5)
  print("counter: " + int_to_str(c()) + ", " + int_to_str(c()) + ", " + int_to_str(c()))

  let nums = [1, 2, 3, 4, 5]
  let total = fold(nums, 0, fn(acc, x) => acc + x * x)
  print("sum of squares: " + int_to_str(total))

  let add100 = make_adder(100)
  let p = Pair { first: "answer", second: add100(42) }
  print(p.first + " = " + int_to_str(p.second))
}
`,
  },
  cycles: {
    label: 'Cycle GC Demo',
    isGame: false,
    code: `enum Option<T> {
  None,
  Some(T),
}

struct Node {
  id: int,
  next: Option<Node>,
}

fn build_cycle(id: int) {
  let a = Node { id: id, next: Option::None }
  let b = Node { id: id + 1, next: Option::Some(a) }
  a.next = Option::Some(b)
}

fn main() {
  gc_collect()
  let base = gc_live_objects()
  print("baseline live: " + int_to_str(base))

  for i in 0..50 {
    build_cycle(i)
  }
  let before = gc_live_objects()
  print("before GC live: " + int_to_str(before))

  gc_collect()
  let after = gc_live_objects()
  print("after GC live: " + int_to_str(after))
  print("leaked cycle objects: " + int_to_str(after - base))
  print("total freed: " + int_to_str(gc_free_count()))
}
`,
  },
  opt: {
    label: 'Optimizer Showcase',
    isGame: false,
    code: `const DEBUG: bool = false

fn square_plus(x: int, k: int) -> int {
  x * x + k
}

fn unused_helper(a: int) -> int {
  a * 999
}

fn compute(n: int, scale: int, offset: int) -> int {
  let k = 2 * 5 + 3
  let mut sum = 0
  for i in 0..n {
    // Loop-invariant computation hoisted by LICM
    let inv = scale * 7 + offset
    let term = square_plus(i, k) + inv
    sum += term
    if DEBUG {
      print("debug: " + int_to_str(term))
    }
  }
  sum
}

fn main() {
  let ans = compute(1000, 4, 9)
  print("ans = " + int_to_str(ans))
}
`,
  },
  errors: {
    label: 'Error Recovery Demo',
    isGame: false,
    code: `enum State {
  Idle,
  Running(int),
  Dead,
}

fn describe(s: State) -> str {
  // Missing Dead arm caught by exhaustiveness checker!
  match s {
    State::Idle => "idle",
    Running(v) => "spd=" + v,
  }
}

fn main() {
  let x = 10
  x = 20
  let y: float = 42
  print(unknown_var + y)
}
`,
  },
};

function escapeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const bundleJs = buildBundleJs();
const presetsJson = escapeJsonForScript(PRESETS);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Lumen Compiler Playground</title>
<style>
  :root {
    --bg: #0d1117;
    --panel: #161b22;
    --panel2: #0f141b;
    --border: #30363d;
    --text: #e6edf3;
    --muted: #8b949e;
    --accent: #38bdf8;
    --green: #3fb950;
    --yellow: #d29922;
    --red: #f85149;
    --hi: rgba(56, 189, 248, 0.24);
    --hi-border: #38bdf8;
    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0; height: 100%;
    background: var(--bg); color: var(--text);
    font-family: var(--sans); font-size: 13px;
    overflow: hidden;
  }
  .app {
    display: flex; flex-direction: column; height: 100vh;
  }
  header {
    display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
    padding: 8px 14px;
    background: var(--panel);
    border-bottom: 1px solid var(--border);
  }
  .brand {
    font-weight: 700; font-size: 15px; letter-spacing: 0.3px;
    color: var(--accent); margin-right: 6px;
    display: flex; align-items: center; gap: 6px;
  }
  .brand span { color: var(--muted); font-weight: 400; font-size: 12px; }
  select, button {
    background: #21262d; color: var(--text);
    border: 1px solid var(--border); border-radius: 6px;
    padding: 5px 10px; font-size: 12px; cursor: pointer;
    font-family: var(--sans);
  }
  select:hover, button:hover { border-color: #58a6ff; }
  button.primary {
    background: #1f6feb; border-color: #388bfd; font-weight: 600;
  }
  button.primary:hover { background: #388bfd; }
  button.green {
    background: #238636; border-color: #2ea043; font-weight: 600;
  }
  .toggles {
    display: flex; align-items: center; gap: 8px;
    padding: 2px 8px; background: var(--bg);
    border: 1px solid var(--border); border-radius: 6px;
    font-size: 11px; color: var(--muted);
  }
  .toggles label { display: flex; align-items: center; gap: 3px; cursor: pointer; white-space: nowrap; }
  .toggles input { accent-color: var(--accent); cursor: pointer; margin: 0; }
  .metrics {
    margin-left: auto; display: flex; gap: 10px; font-family: var(--mono); font-size: 11px; color: var(--muted);
  }
  .badge {
    padding: 2px 7px; border-radius: 999px; border: 1px solid var(--border);
    background: var(--bg); color: var(--text);
  }
  .badge.ok { border-color: var(--green); color: var(--green); }
  .badge.err { border-color: var(--red); color: var(--red); }

  /* Main 4-pane grid + bottom/side output */
  .workspace {
    flex: 1; display: grid;
    grid-template-rows: 1fr 270px;
    min-height: 0;
  }
  .panes {
    display: grid;
    grid-template-columns: 1.15fr 0.95fr 1.05fr 1.05fr;
    min-height: 0;
    border-bottom: 1px solid var(--border);
  }
  .pane {
    display: flex; flex-direction: column; min-width: 0; min-height: 0;
    border-right: 1px solid var(--border);
    background: var(--panel2);
  }
  .pane:last-child { border-right: none; }
  .pane-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 5px 10px; font-size: 11px; font-weight: 600;
    color: var(--muted); background: var(--panel);
    border-bottom: 1px solid var(--border);
    text-transform: uppercase; letter-spacing: 0.6px;
  }
  .pane-head .sub { font-weight: 400; text-transform: none; font-family: var(--mono); }
  .pane-body {
    flex: 1; overflow: auto; position: relative; min-height: 0;
    font-family: var(--mono); font-size: 12px; line-height: 1.5;
  }

  /* Editable source pane with clickable line numbers & synced highlight bar */
  .src-wrap {
    display: flex; min-height: 100%; position: relative;
  }
  .src-gutter {
    padding: 8px 6px 8px 8px;
    background: #0b0f14; color: #545d68;
    text-align: right; user-select: none;
    border-right: 1px solid #21262d;
    font-family: var(--mono); font-size: 12px; line-height: 1.5;
    min-width: 38px;
  }
  .src-gutter div {
    padding: 0 4px; cursor: pointer; border-radius: 2px; height: 18px; line-height: 18px;
  }
  .src-gutter div:hover { color: var(--text); background: rgba(255,255,255,0.06); }
  .src-gutter div.hi {
    color: #fff; background: var(--accent); font-weight: 700;
  }
  .src-gutter div.errline {
    background: rgba(248, 81, 73, 0.35); color: #ff9c97;
  }
  .src-editor-box {
    flex: 1; position: relative; min-width: 0;
  }
  .src-hl-layer {
    position: absolute; top: 8px; left: 0; right: 0; pointer-events: none;
  }
  .src-hl-row {
    height: 18px; width: 100%;
  }
  .src-hl-row.hi {
    background: var(--hi);
    box-shadow: inset 3px 0 0 var(--hi-border);
  }
  .src-hl-row.errline {
    background: rgba(248, 81, 73, 0.14);
  }
  textarea#source {
    position: relative; width: 100%; min-height: 100%;
    padding: 8px 10px; border: none; outline: none; resize: none;
    background: transparent; color: var(--text);
    font-family: var(--mono); font-size: 12px; line-height: 18px;
    white-space: pre; overflow: hidden; tab-size: 2;
  }

  /* Code line views for AST / IR / WAT */
  .code-lines { padding: 6px 0; }
  .cline {
    display: flex; padding: 0 10px; cursor: pointer; white-space: pre;
    min-height: 18px; border-left: 3px solid transparent;
  }
  .cline:hover { background: rgba(255,255,255,0.04); }
  .cline.hi {
    background: var(--hi);
    border-left-color: var(--hi-border);
    color: #fff;
  }
  .cline .ln {
    width: 34px; flex-shrink: 0; color: #484f58; user-select: none; text-align: right; margin-right: 10px;
  }
  .cline .src-tag {
    margin-left: auto; padding-left: 10px; font-size: 10px; color: #545d68;
  }
  .cline.hi .src-tag { color: var(--accent); }

  /* Bottom output + game split */
  .bottom {
    display: grid;
    grid-template-columns: 1fr 660px;
    min-height: 0;
    background: var(--bg);
  }
  .output-pane {
    display: flex; flex-direction: column; min-width: 0; min-height: 0;
    border-right: 1px solid var(--border);
  }
  .console {
    flex: 1; overflow: auto; padding: 8px 12px;
    font-family: var(--mono); font-size: 12px; line-height: 1.45;
    white-space: pre-wrap; color: #c9d1d9;
  }
  .console .diag-err { color: #ff7b72; }
  .console .diag-warn { color: #e3b341; }
  .console .stdout { color: #7ee787; }
  .gc-bar {
    display: flex; flex-wrap: wrap; gap: 12px; padding: 5px 12px;
    border-top: 1px solid var(--border); background: var(--panel);
    font-family: var(--mono); font-size: 11px; color: var(--muted);
  }
  .gc-bar b { color: var(--text); font-weight: 600; }

  .game-pane {
    display: flex; flex-direction: column; min-height: 0; background: #070b14;
  }
  .game-body {
    flex: 1; display: flex; align-items: center; justify-content: center;
    padding: 6px 10px; gap: 10px; min-height: 0;
  }
  canvas#game {
    background: #0a0e1c;
    border: 1px solid var(--border);
    border-radius: 6px;
    width: 368px; height: 242px;
    image-rendering: auto;
    cursor: crosshair;
  }
  .game-side {
    display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0;
    font-size: 11px; color: var(--muted);
  }
  .game-stats {
    font-family: var(--mono); font-size: 11px; line-height: 1.6;
    background: var(--panel); border: 1px solid var(--border);
    border-radius: 6px; padding: 6px 8px;
  }
  .game-stats b { color: var(--accent); }
  .game-controls {
    display: flex; flex-wrap: wrap; gap: 6px;
  }
  .hint-small { color: #6e7681; font-size: 10px; line-height: 1.4; }
  @media (max-width: 1100px) {
    .panes { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
    .bottom { grid-template-columns: 1fr 1fr; }
    canvas#game { width: 280px; height: 184px; }
  }
</style>
</head>
<body>
<div class="app">
  <header>
    <div class="brand">LUMEN <span>→ WebAssembly Compiler Playground</span></div>
    <select id="preset"></select>
    <button id="btnRun" class="primary">Compile &amp; Run</button>
    <div class="toggles">
      <label><input type="checkbox" id="optMaster" checked> <b>OPT</b></label>
      <label><input type="checkbox" id="optFold" checked> constFold</label>
      <label><input type="checkbox" id="optInline" checked> inline</label>
      <label><input type="checkbox" id="optDce" checked> dce</label>
      <label><input type="checkbox" id="optLicm" checked> licm</label>
    </div>
    <div class="toggles">
      <label><input type="checkbox" id="gcStress"> GC Stress</label>
      <label><input type="checkbox" id="autoRun" checked> Auto</label>
    </div>
    <div class="metrics">
      <span id="statusBadge" class="badge">ready</span>
      <span id="wasmBadge" class="badge">0 B</span>
      <span id="irBadge" class="badge">IR 0→0</span>
    </div>
  </header>

  <div class="workspace">
    <div class="panes">
      <section class="pane">
        <div class="pane-head">
          <span>Source (.lum)</span>
          <span class="sub" id="srcInfo">click line to link</span>
        </div>
        <div class="pane-body" id="srcScroll">
          <div class="src-wrap">
            <div class="src-gutter" id="srcGutter"></div>
            <div class="src-editor-box">
              <div class="src-hl-layer" id="srcHl"></div>
              <textarea id="source" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"></textarea>
            </div>
          </div>
        </div>
      </section>

      <section class="pane">
        <div class="pane-head">
          <span>AST (구문 트리)</span>
          <span class="sub" id="astInfo">0 nodes</span>
        </div>
        <div class="pane-body" id="astPane"><div class="code-lines" id="astLines"></div></div>
      </section>

      <section class="pane">
        <div class="pane-head">
          <span>IR (중간 표현)</span>
          <span class="sub" id="irInfo">0 lines</span>
        </div>
        <div class="pane-body" id="irPane"><div class="code-lines" id="irLines"></div></div>
      </section>

      <section class="pane">
        <div class="pane-head">
          <span>WASM Text (WAT)</span>
          <span class="sub" id="watInfo">0 lines</span>
        </div>
        <div class="pane-body" id="watPane"><div class="code-lines" id="watLines"></div></div>
      </section>
    </div>

    <div class="bottom">
      <section class="output-pane">
        <div class="pane-head">
          <span>Output &amp; Diagnostics</span>
          <span class="sub" id="runInfo"></span>
        </div>
        <div class="console" id="console"></div>
        <div class="gc-bar" id="gcBar">
          <span>live: <b id="gcLive">0</b></span>
          <span>allocs: <b id="gcAlloc">0</b></span>
          <span>freed: <b id="gcFree">0</b></span>
          <span>collections: <b id="gcCols">0</b></span>
          <span>heap: <b id="gcHeap">0 / 0 B</b></span>
          <span>validate: <b id="wasmValid">-</b></span>
        </div>
      </section>

      <section class="game-pane">
        <div class="pane-head">
          <span>Star Drift — Live Lumen WASM Game</span>
          <span class="sub" id="gameFps">60 fps</span>
        </div>
        <div class="game-body">
          <canvas id="game" width="640" height="420"></canvas>
          <div class="game-side">
            <div class="game-controls">
              <button id="btnGameStart" class="green">Start / Restart</button>
              <button id="btnGameLoad">Inspect Code</button>
              <button id="btnGameReload">Reload from Editor</button>
            </div>
            <div class="game-stats">
              <div>FPS: <b id="gFps">0</b> (<span id="gMs">0.00</span> ms/f)</div>
              <div>Score: <b id="gScore">0</b> | Enemies: <b id="gEnemies">0</b></div>
              <div>GC live: <b id="gLive">0</b> | cols: <b id="gCols">0</b></div>
              <div>Freed: <b id="gFreed">0</b> | WASM: <b id="gSize">0</b> B</div>
            </div>
            <div class="hint-small">
              Controls: WASD / Arrows move · Mouse aim &amp; hold click (or Space) fire · Shift dash.<br>
              All physics, AI, collisions, particles &amp; HUD run inside compiled Lumen WebAssembly with tracing mark-and-sweep GC.
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</div>

<script>
${bundleJs}
</script>
<script>
window.LUMEN_PRESETS = ${presetsJson};
</script>
<script>
(function() {
  const Lumen = window.Lumen;
  const presets = window.LUMEN_PRESETS;

  const $ = (id) => document.getElementById(id);
  const sourceEl = $('source');
  const srcGutter = $('srcGutter');
  const srcHl = $('srcHl');
  const astLinesEl = $('astLines');
  const irLinesEl = $('irLines');
  const watLinesEl = $('watLines');
  const consoleEl = $('console');
  const presetEl = $('preset');

  const optMaster = $('optMaster');
  const optFold = $('optFold');
  const optInline = $('optInline');
  const optDce = $('optDce');
  const optLicm = $('optLicm');
  const gcStressEl = $('gcStress');
  const autoRunEl = $('autoRun');

  let lastResult = null;
  let activeSourceLine = 0;
  let errorLines = new Set();

  // Populate preset dropdown
  Object.keys(presets).forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = presets[k].label;
    presetEl.appendChild(opt);
  });

  function getCompileOpts() {
    const master = optMaster.checked;
    return {
      file: (presets[presetEl.value] && presets[presetEl.value].isGame) ? 'star_drift.lum' : 'playground.lum',
      opt: master,
      constFold: master && optFold.checked,
      inline: master && optInline.checked,
      dce: master && optDce.checked,
      licm: master && optLicm.checked,
      gcStress: gcStressEl.checked,
    };
  }

  function resizeSource() {
    const lines = sourceEl.value.split('\\n');
    const h = Math.max(260, lines.length * 18 + 24);
    sourceEl.style.height = h + 'px';
  }

  function renderSourceChrome() {
    const lines = sourceEl.value.split('\\n');
    const gFrag = document.createDocumentFragment();
    const hFrag = document.createDocumentFragment();
    for (let i = 1; i <= lines.length; i++) {
      const gd = document.createElement('div');
      gd.textContent = String(i);
      gd.dataset.line = String(i);
      if (errorLines.has(i)) gd.classList.add('errline');
      if (i === activeSourceLine) gd.classList.add('hi');
      gd.onclick = () => selectSourceLine(i, 'src');
      gFrag.appendChild(gd);

      const hd = document.createElement('div');
      hd.className = 'src-hl-row';
      if (errorLines.has(i)) hd.classList.add('errline');
      if (i === activeSourceLine) hd.classList.add('hi');
      hFrag.appendChild(hd);
    }
    srcGutter.innerHTML = '';
    srcGutter.appendChild(gFrag);
    srcHl.innerHTML = '';
    srcHl.appendChild(hFrag);
    resizeSource();
  }

  function renderLinkedLines(container, items, origin, maxRows) {
    const frag = document.createDocumentFragment();
    const limit = Math.min(items.length, maxRows || 6000);
    for (let i = 0; i < limit; i++) {
      const item = items[i];
      const div = document.createElement('div');
      div.className = 'cline';
      div.dataset.sline = String(item.sourceLine || 0);
      div.dataset.idx = String(i);
      const ln = document.createElement('span');
      ln.className = 'ln';
      ln.textContent = String(i + 1);
      const txt = document.createElement('span');
      txt.textContent = item.text;
      div.appendChild(ln);
      div.appendChild(txt);
      if (item.sourceLine > 0) {
        const tag = document.createElement('span');
        tag.className = 'src-tag';
        tag.textContent = 'L' + item.sourceLine;
        div.appendChild(tag);
      }
      div.onclick = () => {
        if (item.sourceLine > 0) selectSourceLine(item.sourceLine, origin);
      };
      frag.appendChild(div);
    }
    if (items.length > limit) {
      const more = document.createElement('div');
      more.className = 'cline';
      more.textContent = '... (' + (items.length - limit) + ' more lines truncated in UI view)';
      frag.appendChild(more);
    }
    container.innerHTML = '';
    container.appendChild(frag);
  }

  function applyHighlight(paneEl, sline, scroll) {
    const prev = paneEl.querySelectorAll('.cline.hi');
    for (let i = 0; i < prev.length; i++) prev[i].classList.remove('hi');
    if (!sline) return;
    const matches = paneEl.querySelectorAll('.cline[data-sline="' + sline + '"]');
    for (let i = 0; i < matches.length; i++) matches[i].classList.add('hi');
    if (scroll && matches.length > 0) {
      matches[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function selectSourceLine(line, origin) {
    activeSourceLine = line;
    $('srcInfo').textContent = 'selected L' + line;
    renderSourceChrome();
    if (origin !== 'src') {
      const y = Math.max(0, (line - 4) * 18);
      $('srcScroll').scrollTo({ top: y, behavior: 'smooth' });
    }
    applyHighlight(astLinesEl, line, origin !== 'ast');
    applyHighlight(irLinesEl, line, origin !== 'ir');
    applyHighlight(watLinesEl, line, origin !== 'wat');
  }

  // Click inside textarea syncs active line across all panes
  function lineFromCaret() {
    const pos = sourceEl.selectionStart || 0;
    return sourceEl.value.slice(0, pos).split('\\n').length;
  }
  sourceEl.addEventListener('click', () => selectSourceLine(lineFromCaret(), 'src'));
  sourceEl.addEventListener('keyup', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      selectSourceLine(lineFromCaret(), 'src');
    }
  });

  function compileAndRun() {
    const src = sourceEl.value;
    const opts = getCompileOpts();
    const t0 = performance.now();
    const res = Lumen.compile(src, opts);
    const compileMs = performance.now() - t0;
    lastResult = res;

    errorLines = new Set(res.errors.map((e) => e.line));
    renderSourceChrome();
    renderLinkedLines(astLinesEl, res.astLines || [], 'ast', 5000);
    $('astInfo').textContent = (res.astLines ? res.astLines.length : 0) + ' nodes';

    if (!res.ok) {
      irLinesEl.innerHTML = '';
      watLinesEl.innerHTML = '';
      $('irInfo').textContent = 'compile error';
      $('watInfo').textContent = '-';
      $('statusBadge').textContent = res.errors.length + ' error(s)';
      $('statusBadge').className = 'badge err';
      $('wasmBadge').textContent = '0 B';
      $('irBadge').textContent = 'IR -';
      $('wasmValid').textContent = '-';
      $('runInfo').textContent = 'compile ' + compileMs.toFixed(1) + ' ms';

      consoleEl.innerHTML = '';
      const pre = document.createElement('div');
      pre.className = 'diag-err';
      pre.textContent = res.formattedDiagnostics;
      consoleEl.appendChild(pre);
      if (res.errors.length > 0) selectSourceLine(res.errors[0].line, 'diag');
      return;
    }

    renderLinkedLines(irLinesEl, res.irLines || [], 'ir', 6000);
    renderLinkedLines(watLinesEl, res.watLines || [], 'wat', 8000);

    const o = res.stats.opt;
    $('irInfo').textContent = res.irLines.length + ' lines (fold:' + o.constFold + ' inl:' + o.inlined + ' dce:' + o.dce + ' licm:' + o.licm + ')';
    $('watInfo').textContent = res.watLines.length + ' lines';
    $('statusBadge').textContent = 'OK';
    $('statusBadge').className = 'badge ok';
    $('wasmBadge').textContent = res.wasm.length + ' B';
    $('irBadge').textContent = 'IR ' + res.stats.irBefore + '→' + res.stats.irAfter;

    const valid = WebAssembly.validate(res.wasm);
    $('wasmValid').textContent = valid ? 'valid' : 'INVALID';
    $('wasmValid').style.color = valid ? '#3fb950' : '#f85149';

    if (activeSourceLine > 0) selectSourceLine(activeSourceLine, 'src');

    // Run if program has main() and does not require game gfx imports
    const needsGfx = res.ir.imports.some((im) => im.name.startsWith('gfx_'));
    consoleEl.innerHTML = '';
    if (res.warnings && res.warnings.length > 0) {
      const w = document.createElement('div');
      w.className = 'diag-warn';
      w.textContent = res.formattedDiagnostics + '\\n\\n';
      consoleEl.appendChild(w);
    }

    if (needsGfx) {
      const msg = document.createElement('div');
      msg.className = 'stdout';
      msg.textContent = 'Game module compiled cleanly (' + res.wasm.length + ' B WASM).\\nClick "Reload from Editor" on the Star Drift panel to run your edited game live at 60fps!';
      consoleEl.appendChild(msg);
      $('runInfo').textContent = 'compile ' + compileMs.toFixed(1) + ' ms';
      return;
    }

    const r0 = performance.now();
    let run;
    try {
      run = Lumen.runWasmSync(res.wasm, { gcStress: opts.gcStress });
    } catch (e) {
      const errDiv = document.createElement('div');
      errDiv.className = 'diag-err';
      errDiv.textContent = 'Runtime error: ' + (e.message || e);
      consoleEl.appendChild(errDiv);
      return;
    }
    const runMs = performance.now() - r0;
    $('runInfo').textContent = 'compile ' + compileMs.toFixed(1) + ' ms · run ' + runMs.toFixed(2) + ' ms';

    const outDiv = document.createElement('div');
    outDiv.className = 'stdout';
    outDiv.textContent = run.stdout || '(no stdout output)';
    consoleEl.appendChild(outDiv);

    if (run.trap) {
      const tr = document.createElement('div');
      tr.className = 'diag-err';
      tr.textContent = '\\nRuntime trap: ' + run.trap;
      consoleEl.appendChild(tr);
    }

    $('gcLive').textContent = String(run.gc.liveObjects);
    $('gcAlloc').textContent = String(run.gc.allocCount);
    $('gcFree').textContent = String(run.gc.freeCount);
    $('gcCols').textContent = String(run.gc.collections);
    $('gcHeap').textContent = run.gc.heapUsed + ' / ' + run.gc.heapSize + ' B';
  }

  let debounceTimer = null;
  sourceEl.addEventListener('input', () => {
    renderSourceChrome();
    if (autoRunEl.checked) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(compileAndRun, 220);
    }
  });

  presetEl.addEventListener('change', () => {
    sourceEl.value = presets[presetEl.value].code;
    activeSourceLine = 0;
    compileAndRun();
  });

  $('btnRun').addEventListener('click', compileAndRun);
  [optMaster, optFold, optInline, optDce, optLicm, gcStressEl].forEach((el) => {
    el.addEventListener('change', compileAndRun);
  });

  // Tab indentation support inside source editor
  sourceEl.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = sourceEl.selectionStart;
      const end = sourceEl.selectionEnd;
      sourceEl.value = sourceEl.value.slice(0, s) + '  ' + sourceEl.value.slice(end);
      sourceEl.selectionStart = sourceEl.selectionEnd = s + 2;
      renderSourceChrome();
    }
  });

  // ---------- Star Drift Live 60fps Canvas Host ----------
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  let gameInst = null;
  let gameMem = null;
  let gameKeys = 0;
  let aimX = 320;
  let aimY = 140;
  let mouseFire = false;
  let lastFrameTs = performance.now();
  let fpsSmooth = 60;
  let frameCount = 0;

  function hexColor(c, alpha) {
    const r = (c >> 16) & 255;
    const g = (c >> 8) & 255;
    const b = c & 255;
    if (alpha == null || alpha >= 0.999) return 'rgb(' + r + ',' + g + ',' + b + ')';
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, alpha)).toFixed(3) + ')';
  }

  function loadGameFromSource(src, startImmediately) {
    const res = Lumen.compile(src, { file: 'star_drift.lum', opt: true });
    if (!res.ok) {
      consoleEl.innerHTML = '';
      const d = document.createElement('div');
      d.className = 'diag-err';
      d.textContent = 'Game compile failed:\\n' + res.formattedDiagnostics;
      consoleEl.appendChild(d);
      return false;
    }
    const imports = Lumen.createHostImports(() => gameMem, {
      onPrint: (s) => console.log('[game]', s),
      extraEnv: (readLumenStr) => ({
        gfx_clear(r, g, b) {
          ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        },
        gfx_circle(x, y, rad, color, alpha) {
          ctx.fillStyle = hexColor(color, alpha);
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.5, rad), 0, Math.PI * 2);
          ctx.fill();
        },
        gfx_ring(x, y, rad, color, lw, alpha) {
          ctx.strokeStyle = hexColor(color, alpha);
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.5, rad), 0, Math.PI * 2);
          ctx.stroke();
        },
        gfx_line(x1, y1, x2, y2, color, w, alpha) {
          ctx.strokeStyle = hexColor(color, alpha);
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        },
        gfx_rect(x, y, w, h, color, alpha) {
          ctx.fillStyle = hexColor(color, alpha);
          ctx.fillRect(x, y, w, h);
        },
        gfx_tri(x1, y1, x2, y2, x3, y3, color, alpha) {
          ctx.fillStyle = hexColor(color, alpha);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.closePath();
          ctx.fill();
        },
        gfx_text(ptr, x, y, size, color, center) {
          ctx.fillStyle = hexColor(color, 1);
          ctx.font = 'bold ' + size + 'px ' + 'ui-monospace, Menlo, monospace';
          ctx.textAlign = center ? 'center' : 'left';
          ctx.fillText(readLumenStr(ptr), x, y);
        },
      }),
    });
    const mod = new WebAssembly.Module(res.wasm);
    const inst = new WebAssembly.Instance(mod, imports);
    gameMem = inst.exports.memory;
    gameInst = inst.exports;
    gameInst.game_init();
    if (startImmediately) gameInst.game_start();
    $('gSize').textContent = String(res.wasm.length);
    return true;
  }

  function keyBit(code) {
    if (code === 'ArrowLeft' || code === 'KeyA') return 1;
    if (code === 'ArrowRight' || code === 'KeyD') return 2;
    if (code === 'ArrowUp' || code === 'KeyW') return 4;
    if (code === 'ArrowDown' || code === 'KeyS') return 8;
    if (code === 'Space') return 16 | 64;
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 32;
    if (code === 'Enter') return 64;
    return 0;
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement === sourceEl) return;
    const bit = keyBit(e.code);
    if (bit) {
      e.preventDefault();
      gameKeys |= bit;
    }
  });
  window.addEventListener('keyup', (e) => {
    const bit = keyBit(e.code);
    if (bit) gameKeys &= ~bit;
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    aimX = (e.clientX - r.left) * (canvas.width / r.width);
    aimY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    mouseFire = true;
    const r = canvas.getBoundingClientRect();
    aimX = (e.clientX - r.left) * (canvas.width / r.width);
    aimY = (e.clientY - r.top) * (canvas.height / r.height);
    if (gameInst && gameInst.game_phase_id() !== 1) gameInst.game_start();
  });
  window.addEventListener('mouseup', () => { mouseFire = false; });

  $('btnGameStart').addEventListener('click', () => {
    if (gameInst) gameInst.game_start();
  });
  $('btnGameLoad').addEventListener('click', () => {
    presetEl.value = 'game';
    sourceEl.value = presets.game.code;
    activeSourceLine = 0;
    compileAndRun();
  });
  $('btnGameReload').addEventListener('click', () => {
    loadGameFromSource(sourceEl.value, true);
  });

  function gameLoop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    const instFps = 1 / dt;
    fpsSmooth = fpsSmooth * 0.92 + instFps * 0.08;

    if (gameInst) {
      const k = gameKeys | (mouseFire ? 16 : 0);
      const t0 = performance.now();
      gameInst.game_tick(dt, k, aimX, aimY);
      gameInst.game_render();
      const frameMs = performance.now() - t0;

      frameCount++;
      if (frameCount % 6 === 0) {
        $('gFps').textContent = fpsSmooth.toFixed(0);
        $('gameFps').textContent = fpsSmooth.toFixed(0) + ' fps';
        $('gMs').textContent = frameMs.toFixed(2);
        $('gScore').textContent = String(gameInst.game_score());
        $('gEnemies').textContent = String(gameInst.game_enemy_count());
        $('gLive').textContent = String(gameInst.__gc_live_objects());
        $('gCols').textContent = String(gameInst.__gc_collection_count());
        $('gFreed').textContent = String(gameInst.__gc_free_count());
      }
    }
    requestAnimationFrame(gameLoop);
  }

  // Boot!
  sourceEl.value = presets.hello.code;
  compileAndRun();
  loadGameFromSource(presets.game.code, false);
  requestAnimationFrame(gameLoop);
})();
</script>
</body>
</html>
`;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, html, 'utf8');
console.log(`Built ${OUT_FILE} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KiB)`);
