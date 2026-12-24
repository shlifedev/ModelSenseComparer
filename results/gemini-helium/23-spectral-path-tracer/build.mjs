// Zero-dependency bundler: compiles out/src/* into a single standalone file:// out/index.html
// Keeps original modular sources untouched inside out/src/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');

function read(rel) {
  return fs.readFileSync(path.join(srcDir, rel), 'utf8');
}

const css = read('ui/styles.css');

const shaders = {
  common: read('shaders/common.glsl'),
  lut: read('shaders/lut.glsl'),
  intersect: read('shaders/intersect.glsl'),
  pathtrace: read('shaders/pathtrace.glsl'),
  caustics: read('shaders/caustics.glsl'),
  denoise: read('shaders/denoise.glsl'),
  display: read('shaders/display.glsl'),
  verify: read('shaders/verify.glsl'),
};

// Ordered JS modules stripped of ES import/export syntax for safe classic <script> execution on file://
const jsFiles = [
  'math/vec.js',
  'math/spectral.js',
  'math/bvh.js',
  'scenes/diamond.js',
  'scenes/procedural.js',
  'scenes/scenes.js',
  'core/gl.js',
  'core/renderer.js',
  'core/verify.js',
  'ui/ui.js',
  'main.js',
];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/gm, '')
    .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
}

const bundledJS = [
  `const SHADERS = ${JSON.stringify(shaders)};`,
  ...jsFiles.map((f) => `// ---- ${f} ----\n${stripModuleSyntax(read(f))}`),
].join('\n\n');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Spectral Path Tracer — 380–720 nm</title>
<style>
${css}
</style>
</head>
<body>
<script>
(() => {
'use strict';
${bundledJS}
})();
</script>
</body>
</html>
`;

const outPath = path.join(__dirname, 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
