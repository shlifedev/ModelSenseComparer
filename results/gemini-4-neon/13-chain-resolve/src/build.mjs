#!/usr/bin/env node
// Zero-dependency deterministic ES-module-to-IIFE bundler for file:// compatibility.
// Concatenates out/src/**/*.js in strict topological module order into out/bundle.js
// so out/index.html opens directly via double-click (file://) with zero CORS issues.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '..');

const MODULE_ORDER = [
  'engine/bignum.js',
  'engine/rng.js',
  'engine/catalog.js',
  'engine/rules.js',
  'format/numbers.js',
  'player/scheduler.js',
  'player/chain-player.js',
  'audio/synth.js',
  'ui/icons.js',
  'ui/fx-canvas.js',
  'ui/app.js',
  'verify/runner.js',
  'main.js',
];

function stripModuleSyntax(src, relPath) {
  let out = src;
  // Remove multi-line and single-line ES import statements
  out = out.replace(/^\s*import\s[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Strip `export ` prefix on declarations (function, async function, class, const, let, var)
  out = out.replace(/^export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/gm, '');
  // Verify no remaining bare export blocks
  if (/^\s*export\b/m.test(out)) {
    throw new Error(`Unsupported export statement remaining in ${relPath}`);
  }
  return out.trim();
}

// Also verify strict engine purity (zero timers, animations, DOM, window, Date, Math.random)
function checkEnginePurity() {
  const engineFiles = MODULE_ORDER.filter((m) => m.startsWith('engine/'));
  const forbidden = [
    /\bsetTimeout\b/,
    /\bsetInterval\b/,
    /\brequestAnimationFrame\b/,
    /\bcancelAnimationFrame\b/,
    /\bwindow\b/,
    /\bdocument\b/,
    /\bperformance\b/,
    /\bDate\b/,
    /\bMath\.random\b/,
    /\bAudioContext\b/,
    /\bCanvasRenderingContext2D\b/,
  ];

  for (const rel of engineFiles) {
    const full = path.join(__dirname, rel);
    const text = fs.readFileSync(full, 'utf8');
    // Strip comments before checking
    const codeOnly = text
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    for (const re of forbidden) {
      if (re.test(codeOnly)) {
        throw new Error(`Engine purity violation in ${rel}: matched ${re}`);
      }
    }
  }
}

checkEnginePurity();

const chunks = [
  '/* AETHER CIRCUIT — Built from out/src/ via zero-dependency bundler for file:// compatibility */',
  '(function () {',
  '  "use strict";',
];

for (const rel of MODULE_ORDER) {
  const full = path.join(__dirname, rel);
  const raw = fs.readFileSync(full, 'utf8');
  const cleaned = stripModuleSyntax(raw, rel);
  chunks.push(`\n  // ==================== src/${rel} ====================`);
  chunks.push(cleaned);
}

chunks.push('\n})();\n');

const bundlePath = path.join(OUT_DIR, 'bundle.js');
fs.writeFileSync(bundlePath, chunks.join('\n'), 'utf8');
console.log(`Built ${bundlePath} (${(fs.statSync(bundlePath).size / 1024).toFixed(1)} KB) — Engine purity OK.`);
