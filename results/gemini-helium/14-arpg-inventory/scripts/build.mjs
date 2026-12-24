import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..');
const srcDir = path.join(outDir, 'src');
const jsDir = path.join(srcDir, 'js');

const template = fs.readFileSync(path.join(srcDir, 'index.template.html'), 'utf8');
const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const jsFiles = fs
  .readdirSync(jsDir)
  .filter((f) => f.endsWith('.js'))
  .sort();

const js = jsFiles
  .map((f) => `/* === ${f} === */\n${fs.readFileSync(path.join(jsDir, f), 'utf8')}`)
  .join('\n\n');

const html = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => js);

const target = path.join(outDir, 'index.html');
fs.writeFileSync(target, html, 'utf8');

console.log(`Built ${target} (${Math.round(html.length / 1024)} KB) from ${jsFiles.length} JS modules + styles.css`);
