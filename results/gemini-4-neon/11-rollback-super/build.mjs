#!/usr/bin/env node
// Zero-dependency deterministic ES-module bundler for file:// compatibility.
// Bundles out/src/main.js and all relative imports into a single self-contained IIFE: out/app.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.resolve(__dirname, 'src/main.js');
const OUTPUT = path.resolve(__dirname, 'app.js');

const visited = new Set();
const modules = [];

function resolveImport(fromFile, spec) {
  const full = path.resolve(path.dirname(fromFile), spec);
  if (fs.existsSync(full)) return full;
  if (fs.existsSync(full + '.js')) return full + '.js';
  throw new Error(`Cannot resolve import "${spec}" from ${fromFile}`);
}

function collectModule(filePath) {
  if (visited.has(filePath)) return;
  visited.add(filePath);

  const src = fs.readFileSync(filePath, 'utf8');
  const deps = [];
  const importRegex = /^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?\s*$/gm;
  let m;
  while ((m = importRegex.exec(src)) !== null) {
    const depPath = resolveImport(filePath, m[2]);
    deps.push({ raw: m[0], clause: m[1].trim(), spec: m[2], depPath });
    collectModule(depPath);
  }

  modules.push({
    id: path.relative(__dirname, filePath).replace(/\\/g, '/'),
    filePath,
    src,
    deps,
  });
}

function transformModule(mod) {
  let code = mod.src;
  const exportedNames = [];

  // Rewrite import statements to __req("relId")
  code = code.replace(/^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?\s*$/gm, (_, clause, spec) => {
    const depPath = resolveImport(mod.filePath, spec);
    const depId = path.relative(__dirname, depPath).replace(/\\/g, '/');
    const c = clause.trim();
    if (c.startsWith('{') && c.endsWith('}')) {
      const inner = c
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => {
          const parts = item.split(/\s+as\s+/);
          return parts.length === 2 ? `${parts[0].trim()}: ${parts[1].trim()}` : parts[0].trim();
        })
        .join(', ');
      return `const { ${inner} } = __req(${JSON.stringify(depId)});`;
    }
    throw new Error(`Unsupported import form in ${mod.id}: ${clause}`);
  });

  // Rewrite `export function name(`
  code = code.replace(/^export\s+function\s+([A-Za-z0-9_$]+)/gm, (_, name) => {
    exportedNames.push(name);
    return `function ${name}`;
  });

  // Rewrite `export class Name`
  code = code.replace(/^export\s+class\s+([A-Za-z0-9_$]+)/gm, (_, name) => {
    exportedNames.push(name);
    return `class ${name}`;
  });

  // Rewrite `export const/let/var name`
  code = code.replace(/^export\s+(const|let|var)\s+([A-Za-z0-9_$]+)/gm, (_, kw, name) => {
    exportedNames.push(name);
    return `${kw} ${name}`;
  });

  const exportLines = exportedNames.map((n) => `  __exp.${n} = ${n};`).join('\n');
  return `  __def(${JSON.stringify(mod.id)}, function(__req, __exp) {\n${code}\n${exportLines}\n  });`;
}

collectModule(ENTRY);

const header = `// Auto-generated self-contained bundle from out/src/* via build.mjs
// Safe for direct file:// execution with zero external requests.
(function() {
  'use strict';
  const __mods = Object.create(null);
  const __cache = Object.create(null);
  function __def(id, fn) { __mods[id] = fn; }
  function __req(id) {
    if (__cache[id]) return __cache[id].exports;
    const m = { exports: Object.create(null) };
    __cache[id] = m;
    __mods[id](__req, m.exports);
    return m.exports;
  }
`;

const body = modules.map(transformModule).join('\n\n');
const entryId = path.relative(__dirname, ENTRY).replace(/\\/g, '/');
const footer = `\n  __req(${JSON.stringify(entryId)});\n})();\n`;

fs.writeFileSync(OUTPUT, header + body + footer, 'utf8');
console.log(`Bundled ${modules.length} modules -> ${path.relative(process.cwd(), OUTPUT)} (${fs.statSync(OUTPUT).size} bytes)`);
