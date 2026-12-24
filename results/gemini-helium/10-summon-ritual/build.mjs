/* build.mjs — Zero-dependency bundler producing self-contained file:// out/index.html */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');
const outDir = __dirname;

const JS_ORDER = [
  'rng.js',
  'roster.js',
  'sprites.js',
  'audio.js',
  'characters.js',
  'cinematics.js',
  'ritual.js',
  'verify.js',
  'main.js',
];

const templatePath = path.join(srcDir, 'template.html');
const cssPath = path.join(srcDir, 'styles.css');
const outPath = path.join(outDir, 'index.html');

const template = fs.readFileSync(templatePath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');

const jsParts = JS_ORDER.map((file) => {
  const full = path.join(srcDir, file);
  const content = fs.readFileSync(full, 'utf8');
  return `\n/* ===== ${file} ===== */\n${content}`;
});

const combinedJs = jsParts.join('\n').replace(/<\/script>/gi, '<\\/script>');
const safeCss = css.replace(/<\/style>/gi, '<\\/style>');

const html = template
  .replace('/*__INLINE_CSS__*/', () => safeCss)
  .replace('/*__INLINE_JS__*/', () => combinedJs);

fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
