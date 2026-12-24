#!/usr/bin/env node
// Zero-dependency bundler: combines out/src/* into a single double-click-ready out/index.html
// Works identically over file:// (no CORS module errors, zero external network requests).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(srcDir, '..');

const template = fs.readFileSync(path.join(srcDir, 'index.template.html'), 'utf8');
const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');

const jsOrder = [
  'kerr-physics.js',
  'kerr-glsl.js',
  'renderer.js',
  'camera.js',
  'verify.js',
  'ui.js',
  'main.js',
];

const bundledJs = jsOrder
  .map((file) => {
    const content = fs.readFileSync(path.join(srcDir, file), 'utf8');
    return `// ===== ${file} =====\n${content}`;
  })
  .join('\n\n')
  // Prevent accidental </script> termination inside inline script tag
  .replace(/<\/script>/gi, '<\\/script>');

const html = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => bundledJs);

const outFile = path.join(outDir, 'index.html');
fs.writeFileSync(outFile, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outFile} (${kb} KB) from ${jsOrder.length} JS modules + CSS.`);
