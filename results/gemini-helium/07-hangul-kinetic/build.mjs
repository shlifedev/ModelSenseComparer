// Zero-dependency bundler: inlines out/src/*.js into a single standalone out/index.html
// that works identically when opened via file:// double-click (zero CORS, zero network requests).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');

const modules = [
  'font-data.js',
  'font-engine.js',
  'audio.js',
  'scenes.js',
  'specimen.js',
  'app.js',
];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, '');
}

let bundle = '(function () {\n"use strict";\n\n';
for (const file of modules) {
  const raw = fs.readFileSync(path.join(srcDir, file), 'utf8');
  bundle += `/* === ${file} === */\n${stripModuleSyntax(raw)}\n\n`;
}
bundle += 'if (document.readyState === "loading") {\n  document.addEventListener("DOMContentLoaded", bootstrap);\n} else {\n  bootstrap();\n}\n})();\n';

const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');
const html = template.replace('/* __BUNDLE_PLACEHOLDER__ */', () => bundle);
const outPath = path.join(__dirname, 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${Buffer.byteLength(html, 'utf8')} bytes)`);
