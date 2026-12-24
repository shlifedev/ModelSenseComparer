#!/usr/bin/env node
// Zero-dependency bundler: compiles modular ES source files under out/src/
// into a single self-contained file://-ready out/index.html with 0 external requests.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..');

// Explicit topological module order matching dependency graph
const JS_MODULES = [
  'physics/spring.js',
  'physics/velocityTracker.js',
  'audio/soundEngine.js',
  'gestures/gestureArbitrator.js',
  'data/travelData.js',
  'art/landscapeRenderer.js',
  'ui/scroller.js',
  'ui/gridView.js',
  'ui/diaryListView.js',
  'ui/bottomSheet.js',
  'ui/detailView.js',
  'modes/inspectHud.js',
  'modes/demoPlayer.js',
  'modes/verifyRunner.js',
  'ui/app.js',
];

function stripModuleSyntax(code, fileRel) {
  // Remove static ES import statements (single-line and multi-line)
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Convert `export const|let|var|function|class` to plain top-level declarations inside IIFE
  out = out.replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, '');
  return `\n// ==== ${fileRel} ====\n${out.trim()}\n`;
}

const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');

const chunks = JS_MODULES.map((rel) => {
  const full = path.join(__dirname, rel);
  const src = fs.readFileSync(full, 'utf8');
  return stripModuleSyntax(src, rel);
});

const bundledJs = `(() => {\n'use strict';\n${chunks.join('\n')}\n})();\n`;

const html = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => bundledJs);

const targetHtml = path.join(outDir, 'index.html');
fs.writeFileSync(targetHtml, html, 'utf8');

console.log(`Built ${targetHtml} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB, ${JS_MODULES.length} modules)`);
