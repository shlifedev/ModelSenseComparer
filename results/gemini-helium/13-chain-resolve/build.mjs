// Zero-dependency bundler: compiles out/src/* ES modules into a single
// self-contained out/index.html that runs via file:// with zero network calls.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');

// Dependency-ordered module list
const MODULE_ORDER = [
  'rng.js',
  'bignum.js',
  'effects.js',
  'engine.js',
  'scheduler.js',
  'icons.js',
  'audio.js',
  'renderer.js',
  'verify.js',
  'app.js',
];

function modVar(filename) {
  return '__mod_' + filename.replace(/\.js$/, '').replace(/[^a-zA-Z0-9_]/g, '_');
}

function transformModule(filename, raw) {
  const exportsList = [];
  let code = raw;

  // Replace `import { a, b } from './foo.js';` -> `const { a, b } = __mod_foo;`
  code = code.replace(
    /import\s+\{([^}]+)\}\s+from\s+['"]\.\/([^'"]+)['"];?/g,
    (_m, names, target) => {
      const cleaned = names
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(', ');
      return `const { ${cleaned} } = ${modVar(target)};`;
    }
  );

  // Replace `export { a, b };`
  code = code.replace(/export\s+\{([^}]+)\};?/g, (_m, names) => {
    for (const part of names.split(',')) {
      const clean = part.trim();
      if (clean) exportsList.push(clean);
    }
    return '';
  });

  // Replace `export function name`
  code = code.replace(/export\s+async\s+function\s+([a-zA-Z0-9_]+)/g, (_m, name) => {
    exportsList.push(name);
    return `async function ${name}`;
  });
  code = code.replace(/export\s+function\s+([a-zA-Z0-9_]+)/g, (_m, name) => {
    exportsList.push(name);
    return `function ${name}`;
  });

  // Replace `export const/let name`
  code = code.replace(/export\s+(const|let)\s+([a-zA-Z0-9_]+)/g, (_m, kw, name) => {
    exportsList.push(name);
    return `${kw} ${name}`;
  });

  const uniqueExports = Array.from(new Set(exportsList));
  const v = modVar(filename);
  if (uniqueExports.length > 0) {
    return `// --- ${filename} ---\nconst ${v} = (() => {\n${code}\nreturn { ${uniqueExports.join(', ')} };\n})();\n`;
  }
  return `// --- ${filename} ---\n(() => {\n${code}\n})();\n`;
}

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const htmlTemplate = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');

const bundledJs = [
  '/* ARC RELAY - self-contained bundle built by out/build.mjs (0 external deps) */',
  '(function () {',
  "'use strict';",
  ...MODULE_ORDER.map((f) => transformModule(f, fs.readFileSync(path.join(srcDir, f), 'utf8'))),
  '})();',
].join('\n');

const outputHtml = htmlTemplate
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => bundledJs);

const outFile = path.join(__dirname, 'index.html');
fs.writeFileSync(outFile, outputHtml, 'utf8');

const kb = (Buffer.byteLength(outputHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outFile} (${kb} KB)`);
