#!/usr/bin/env node
// Zero-dependency bundler: assembles out/src/* into a single self-contained file:// out/index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(srcDir, '..');

const JS_ORDER = [
  'config.js',
  'math.js',
  'pixelArt.js',
  'scenes/eyeSubpixel.js',
  'scenes/monitorDesk.js',
  'scenes/windowCity.js',
  'scenes/cloudsPlanet.js',
  'scenes/cosmos.js',
  'renderer.js',
  'audio.js',
  'verify.js',
  'main.js',
];

const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');
const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');

const jsParts = JS_ORDER.map((rel) => {
  const full = path.join(srcDir, rel);
  const code = fs.readFileSync(full, 'utf8');
  return `// === ${rel} ===\n${code}`;
});

// Prevent any literal </script> inside bundled code from closing the script tag prematurely
const bundledJs = jsParts.join('\n\n').replace(/<\/script>/gi, '<\\/script>');

const html = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => bundledJs);

const outHtmlPath = path.join(outDir, 'index.html');
fs.writeFileSync(outHtmlPath, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outHtmlPath} (${kb} KB) from ${JS_ORDER.length} modules.`);
