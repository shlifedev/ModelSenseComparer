#!/usr/bin/env node
/**
 * Zero-dependency bundler for Hit-Feel Anatomy Lab.
 * Combines out/src/template.html, out/src/styles.css, and out/src/*.js
 * into a single self-contained out/index.html that runs via file:// with 0 network requests.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.resolve(__dirname, '..');

const JS_FILES = [
  'config.js',
  'audio.js',
  'sim.js',
  'render.js',
  'timeline.js',
  'demo.js',
  'ui.js',
  'main.js',
];

const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
const jsBundle = JS_FILES.map((file) => {
  const content = fs.readFileSync(path.join(__dirname, file), 'utf8');
  return `// ===== ${file} =====\n${content}`;
}).join('\n\n');

const html = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => jsBundle);

const outputPath = path.join(outDir, 'index.html');
fs.writeFileSync(outputPath, html, 'utf8');

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outputPath} (${sizeKb} KB, ${JS_FILES.length} modules bundled)`);
