#!/usr/bin/env node
// Zero-dependency bundler: compiles modular ES sources in out/src/ into a single
// self-contained, file://-compatible out/index.html with zero external network requests.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..');

// Explicit topological module order
const MODULES = [
  'constants.js',
  'math.js',
  'noise.js',
  'terrain.js',
  'quadtree.js',
  'gl.js',
  'shaders/common.glsl.js',
  'shaders/precompute.glsl.js',
  'shaders/terrain.glsl.js',
  'shaders/ocean.glsl.js',
  'shaders/clouds.glsl.js',
  'shaders/composite.glsl.js',
  'renderer.js',
  'camera.js',
  'presets.js',
  'ui.js',
  'main.js',
];

function stripModuleSyntax(code, relPath) {
  // Remove multi-line or single-line import statements
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Convert `export const|let|var|function|class` -> declaration
  out = out.replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, '');
  return `// === Module: src/${relPath} ===\n${out.trim()}\n`;
}

const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
const chunks = MODULES.map((rel) => {
  const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
  return stripModuleSyntax(src, rel);
});

// Guard against accidental closing script tags in bundled source
const jsBundle = `(function() {\n'use strict';\n\n${chunks.join('\n')}\n})();`
  .replace(/<\/script>/gi, '<\\/script>');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Planet Descent — 우주에서 모래알까지</title>
  <style>
${css}
  </style>
</head>
<body>
  <canvas id="gl-canvas"></canvas>
  <script>
${jsBundle}
  </script>
</body>
</html>
`;

const targetPath = path.join(outDir, 'index.html');
fs.writeFileSync(targetPath, html, 'utf8');
console.log(`Built ${targetPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, ${MODULES.length} modules)`);
