#!/usr/bin/env node
'use strict';

// Smoke-tests the standalone playground/index.html bundle without needing a server or browser.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HTML_PATH = path.resolve(__dirname, '..', 'playground', 'index.html');
const html = fs.readFileSync(HTML_PATH, 'utf8');

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// 1. Standalone double-click checks
assert(!/https?:\/\//i.test(html), 'playground/index.html must not contain external URLs');
assert(!/type\s*=\s*["']module["']/i.test(html), 'playground/index.html must not use ES modules (file:// CORS)');

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
assert(scripts.length === 3, `expected 3 inline script tags, got ${scripts.length}`);

// Validate syntax of all scripts (incl. UI script)
scripts.forEach((s, i) => new vm.Script(s, { filename: `playground-inline-${i}.js` }));

// Execute compiler bundle + presets inside an isolated browser-like VM context
const sandbox = { window: {}, console, TextEncoder, TextDecoder, WebAssembly, Math, performance, Uint8Array, DataView, ArrayBuffer, Object, Array, Map, Set, Number, String, JSON };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(scripts[0], sandbox);
vm.runInContext(scripts[1], sandbox);

const Lumen = sandbox.Lumen;
const presets = sandbox.LUMEN_PRESETS;
assert(Lumen && typeof Lumen.compile === 'function', 'bundled Lumen.compile missing');
assert(Object.keys(presets).length >= 5, 'expected >= 5 presets');

// 2. Compile & check cross-highlight lineMap on every preset
for (const [key, preset] of Object.entries(presets)) {
  const res = Lumen.compile(preset.code, { file: key + '.lum', opt: true });
  if (key === 'errors') {
    assert(!res.ok && res.errors.length >= 4, `errors preset should report >= 4 errors, got ${res.errors.length}`);
    continue;
  }
  assert(res.ok, `preset ${key} failed: ${res.formattedDiagnostics}`);
  assert(WebAssembly.validate(res.wasm), `preset ${key} invalid WASM`);
  assert(res.astLines.length > 0 && res.irLines.length > 0 && res.watLines.length > 0, `preset ${key} missing pane output`);
  assert(Object.keys(res.lineMap.astBySource).length > 0, `preset ${key} missing AST line map`);
  assert(Object.keys(res.lineMap.irBySource).length > 0, `preset ${key} missing IR line map`);
  assert(Object.keys(res.lineMap.watBySource).length > 0, `preset ${key} missing WAT line map`);

  if (!preset.isGame) {
    const run = Lumen.runWasmSync(res.wasm);
    assert(!run.trap && run.stdout.length > 0, `preset ${key} failed run: trap=${run.trap}`);
  }
}

// 3. Run bundled Star Drift game for 600 simulated 60fps frames
const gameRes = Lumen.compile(presets.game.code, { file: 'star_drift.lum', opt: true });
assert(gameRes.ok && WebAssembly.validate(gameRes.wasm), 'game preset compile/validate failed');
let draws = 0;
const noop = () => { draws++; };
const gameRun = Lumen.runWasmSync(gameRes.wasm, {
  entry: 'game_init',
  extraEnv: () => ({
    gfx_clear: noop, gfx_circle: noop, gfx_ring: noop, gfx_line: noop,
    gfx_rect: noop, gfx_tri: noop, gfx_text: noop,
  }),
});
const ex = gameRun.instance.exports;
ex.game_start();
for (let f = 0; f < 600; f++) {
  ex.game_tick(1 / 60, (f % 60 < 30 ? 2 : 1) | 16, 320 + Math.cos(f * 0.08) * 180, 210 + Math.sin(f * 0.08) * 120);
  ex.game_render();
}
console.log(
  `Playground smoke test OK: file:// standalone (${(html.length / 1024).toFixed(1)} KiB), ` +
  `${Object.keys(presets).length} presets verified, cross-highlight lineMap OK, ` +
  `Star Drift 600 frames (${draws} draw calls, score=${ex.game_score()}, live=${ex.__gc_live_objects()}, cols=${ex.__gc_collection_count()})`,
);
