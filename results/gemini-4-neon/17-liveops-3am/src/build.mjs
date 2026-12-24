#!/usr/bin/env node
// Zero-dependency bundler: combines out/src/*.js -> out/app.js and copies out/src/styles.css -> out/styles.css
// Guarantees 100% file:// compatibility (classic non-module script, 0 external requests).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..');

const JS_ORDER = [
  'config.js',
  'prng.js',
  'dataEngine.js',
  'analytics.js',
  'state.js',
  'postmortem.js',
  'fleetCanvas.js',
  'chartCanvas.js',
  'cohortView.js',
  'demo.js',
  'ui.js',
  'main.js',
];

const banner = `/* 3AM LiveOps Control Room — Bundled from src/ (${new Date().toISOString()}) */\n`;
const chunks = JS_ORDER.map((name) => {
  const filePath = path.join(__dirname, name);
  const src = fs.readFileSync(filePath, 'utf8');
  return `\n/* === ${name} === */\n${src}\n`;
});

fs.writeFileSync(path.join(outDir, 'app.js'), banner + chunks.join(''), 'utf8');
fs.copyFileSync(path.join(__dirname, 'styles.css'), path.join(outDir, 'styles.css'));

const appSize = fs.statSync(path.join(outDir, 'app.js')).size;
const cssSize = fs.statSync(path.join(outDir, 'styles.css')).size;
console.log(`Built out/app.js (${(appSize / 1024).toFixed(1)} KB) and out/styles.css (${(cssSize / 1024).toFixed(1)} KB)`);
