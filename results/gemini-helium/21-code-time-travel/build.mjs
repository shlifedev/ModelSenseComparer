#!/usr/bin/env node
// Zero-dependency bundler: compiles out/src/** ES modules into a single classic script out/app.js
// so out/index.html opens directly via file:// with ZERO external requests and ZERO build caches.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.join(HERE, 'src');
const ENTRY = path.join(SRC_ROOT, 'main.js');
const OUT_FILE = path.join(HERE, 'app.js');

const visited = new Map(); // absPath -> id
const modules = []; // { id, code }

function resolveImport(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  if (fs.existsSync(base)) return base;
  if (fs.existsSync(base + '.js')) return base + '.js';
  throw new Error(`Cannot resolve import '${spec}' from ${fromFile}`);
}

function transformModule(absPath) {
  if (visited.has(absPath)) return visited.get(absPath);
  const id = modules.length;
  visited.set(absPath, id);
  const placeholder = { id, absPath, code: '' };
  modules.push(placeholder);

  let src = fs.readFileSync(absPath, 'utf8');

  // Rewrite static import statements -> __req(depId)
  // Handles:
  //   import { a, b as c } from './x.js';
  //   import './x.js';
  //   export { a, b } from './x.js';
  src = src.replace(
    /^import\s+\{([\s\S]*?)\}\s+from\s+['"]([^'"]+)['"];?/gm,
    (_, names, spec) => {
      const depId = transformModule(resolveImport(absPath, spec));
      const mapped = names
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.replace(/\s+as\s+/g, ': '))
        .join(', ');
      return `const { ${mapped} } = __req(${depId});`;
    }
  );
  src = src.replace(
    /^import\s+['"]([^'"]+)['"];?/gm,
    (_, spec) => {
      const depId = transformModule(resolveImport(absPath, spec));
      return `__req(${depId});`;
    }
  );

  // Track exported bindings cleanly
  const exportsList = [];

  src = src.replace(/^export\s+(async\s+)?function\s+([A-Za-z0-9_$]+)/gm, (_, isAsync, name) => {
    exportsList.push(name);
    return `${isAsync || ''}function ${name}`;
  });
  src = src.replace(/^export\s+class\s+([A-Za-z0-9_$]+)/gm, (_, name) => {
    exportsList.push(name);
    return `class ${name}`;
  });
  src = src.replace(/^export\s+(const|let|var)\s+([A-Za-z0-9_$]+)/gm, (_, kw, name) => {
    exportsList.push(name);
    return `${kw} ${name}`;
  });
  src = src.replace(/^export\s+\{([\s\S]*?)\};?/gm, (_, names) => {
    const items = names
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of items) {
      const m = item.match(/^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/);
      if (m) exportsList.push(`${m[2]}: ${m[1]}`);
      else exportsList.push(item);
    }
    return '';
  });

  const exportAssign = exportsList.map((entry) => {
    if (entry.includes(':')) {
      const [k, v] = entry.split(':').map((s) => s.trim());
      return `exports.${k} = ${v};`;
    }
    return `exports.${entry} = ${entry};`;
  }).join('\n');

  placeholder.code = `${src}\n${exportAssign}\n`;
  return id;
}

const entryId = transformModule(ENTRY);

const bundleParts = [
  '// Auto-bundled by build.mjs — zero external dependencies, file:// ready\n',
  '(function () {\n',
  '  "use strict";\n',
  '  const __mods = {\n',
];

for (const m of modules) {
  const rel = path.relative(HERE, m.absPath);
  bundleParts.push(`    // [${m.id}] ${rel}\n`);
  bundleParts.push(`    ${m.id}: function (exports, __req) {\n${m.code}\n    },\n`);
}

bundleParts.push(
  '  };\n',
  '  const __cache = {};\n',
  '  function __req(id) {\n',
  '    if (__cache[id]) return __cache[id].exports;\n',
  '    const mod = { exports: {} };\n',
  '    __cache[id] = mod;\n',
  '    __mods[id](mod.exports, __req);\n',
  '    return mod.exports;\n',
  '  }\n',
  `  __req(${entryId});\n`,
  '})();\n'
);

const output = bundleParts.join('');
fs.writeFileSync(OUT_FILE, output, 'utf8');
console.log(`Bundled ${modules.length} modules -> ${OUT_FILE} (${(output.length / 1024).toFixed(1)} KB)`);
