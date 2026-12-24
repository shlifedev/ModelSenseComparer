#!/usr/bin/env node
// Zero-dependency bundler: compiles modular ES source files in out/src/
// into a single self-contained file://-ready out/index.html (0 network requests!).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const outHtmlPath = path.resolve(srcDir, '..', 'index.html');

const MODULES = [
  'palette.js',
  'hangul-decompose.js',
  'jamo-strokes.js',
  'stroke-renderer.js',
  'stroke-morph.js',
  'audio-engine.js',
  'choreography.js',
  'specimen.js',
  'main.js',
];

function stripModuleSyntax(code, filename) {
  let out = code.replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\s*$/gm, '');
  out = out.replace(/^\s*export\s+(?=(?:const|let|var|function|class)\b)/gm, '');
  return `// ---- ${filename} ----\n${out.trim()}\n`;
}

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const bundledJsParts = MODULES.map((file) => {
  const raw = fs.readFileSync(path.join(srcDir, file), 'utf8');
  return stripModuleSyntax(raw, file);
});

const bundledJs = `(function () {\n'use strict';\n\n${bundledJsParts.join('\n')}\n})();\n`;

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>낱자로 내리는 밤</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
${bundledJs.replace(/<\/script>/gi, '<\\/script>')}
  </script>
</body>
</html>
`;

fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log(`Built ${outHtmlPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
