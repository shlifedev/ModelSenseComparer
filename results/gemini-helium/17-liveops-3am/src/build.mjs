// Zero-dependency bundler: builds self-contained out/index.html runnable directly via file://
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const outHtml = path.resolve(srcDir, '..', 'index.html');

const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');
const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const jsFiles = ['data.js', 'analytics.js', 'charts.js', 'app.js'];
const js = jsFiles
  .map((f) => `/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(srcDir, f), 'utf8'))
  .join('\n\n');

const result = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => js.replace(/<\/script>/gi, '<\\/script>'));

fs.writeFileSync(outHtml, result, 'utf8');
const kb = (Buffer.byteLength(result, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outHtml} (${kb} KB) from ${jsFiles.length} JS + CSS + template.`);
