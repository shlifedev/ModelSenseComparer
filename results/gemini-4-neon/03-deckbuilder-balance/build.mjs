#!/usr/bin/env node
// Zero-dependency ESM -> file:// IIFE Bundler for Chrono Spire.
// Bundles out/src/main.js and all transitive ES module imports into out/app.js
// so out/index.html runs directly via file:// with ZERO CORS errors and ZERO external requests.
// Also enforces the strict purity invariant: ZERO card/relic/enemy names or IDs inside src/engine/.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, STATUS_CARDS } from './src/data/cards.js';
import { RELICS } from './src/data/relics.js';
import { ENEMIES } from './src/data/enemies.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.join(__dirname, 'src');
const ENTRY = path.join(SRC_ROOT, 'main.js');
const OUT_FILE = path.join(__dirname, 'app.js');

function checkEnginePurity() {
  const engineDir = path.join(SRC_ROOT, 'engine');
  const engineFiles = fs.readdirSync(engineDir).filter((f) => f.endsWith('.js'));
  const forbidden = [];
  for (const c of [...CARDS, ...STATUS_CARDS]) {
    forbidden.push({ kind: 'cardId', token: c.id }, { kind: 'cardName', token: c.name });
  }
  for (const r of RELICS) {
    forbidden.push({ kind: 'relicId', token: r.id }, { kind: 'relicName', token: r.name });
  }
  for (const e of ENEMIES) {
    forbidden.push({ kind: 'enemyId', token: e.id }, { kind: 'enemyName', token: e.name });
  }

  const violations = [];
  for (const file of engineFiles) {
    const content = fs.readFileSync(path.join(engineDir, file), 'utf8');
    for (const item of forbidden) {
      // Match identifier word boundaries for ascii IDs or substring for Korean names
      const re = /^[a-z0-9_]+$/i.test(item.token)
        ? new RegExp(`\\b${item.token}\\b`)
        : new RegExp(item.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (re.test(content)) {
        violations.push({ file, ...item });
      }
    }
  }
  if (violations.length > 0) {
    console.error('ENGINE PURITY CHECK FAILED! Found hardcoded data tokens in src/engine/:');
    for (const v of violations) console.error(`  ${v.file}: [${v.kind}] ${v.token}`);
    process.exit(1);
  }
  console.log(`Engine purity check PASSED (0 card/relic/enemy tokens across ${engineFiles.length} engine files).`);
}

function collectModules(entryPath) {
  const visited = new Set();
  const ordered = [];

  function visit(absPath) {
    const norm = path.resolve(absPath);
    if (visited.has(norm)) return;
    visited.add(norm);
    const src = fs.readFileSync(norm, 'utf8');
    const importRe = /^import\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"];?/gm;
    let m;
    while ((m = importRe.exec(src)) !== null) {
      const target = path.resolve(path.dirname(norm), m[1]);
      visit(target);
    }
    ordered.push({ absPath: norm, relId: path.relative(SRC_ROOT, norm).replace(/\\/g, '/'), src });
  }

  visit(entryPath);
  return ordered;
}

function transformModule(mod) {
  let code = mod.src;
  const dir = path.dirname(mod.absPath);
  const exportsList = [];

  // Transform `import { a, b as c } from './x.js';`
  code = code.replace(
    /^import\s+\{([\s\S]*?)\}\s+from\s+['"]([^'"]+)['"];?/gm,
    (_, bindings, spec) => {
      const targetRel = path.relative(SRC_ROOT, path.resolve(dir, spec)).replace(/\\/g, '/');
      const mapped = bindings
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((part) => {
          const asMatch = part.match(/^(\w+)\s+as\s+(\w+)$/);
          return asMatch ? `${asMatch[1]}: ${asMatch[2]}` : part;
        })
        .join(', ');
      return `const { ${mapped} } = __req('${targetRel}');`;
    }
  );

  // Transform `export async function foo(` -> `async function foo(`
  code = code.replace(/^export\s+async\s+function\s+(\w+)/gm, (_, name) => {
    exportsList.push(name);
    return `async function ${name}`;
  });

  // Transform `export function foo(` -> `function foo(`
  code = code.replace(/^export\s+function\s+(\w+)/gm, (_, name) => {
    exportsList.push(name);
    return `function ${name}`;
  });

  // Transform `export class Foo` -> `class Foo`
  code = code.replace(/^export\s+class\s+(\w+)/gm, (_, name) => {
    exportsList.push(name);
    return `class ${name}`;
  });

  // Transform `export const/let/var FOO` -> `const/let/var FOO`
  code = code.replace(/^export\s+(const|let|var)\s+(\w+)/gm, (_, decl, name) => {
    exportsList.push(name);
    return `${decl} ${name}`;
  });

  const exportLines = exportsList.map((n) => `  exports.${n} = ${n};`).join('\n');
  return `'${mod.relId}': function(exports, __req) {\n${code}\n${exportLines}\n}`;
}

checkEnginePurity();
const modules = collectModules(ENTRY);
const wrapped = modules.map(transformModule).join(',\n\n');

const bundle = `// Auto-generated standalone browser bundle (file:// compatible, zero external dependencies).
// Built from out/src/ via: node build.mjs
(function() {
  'use strict';
  const __factories = {
${wrapped}
  };
  const __cache = Object.create(null);
  function __req(id) {
    if (__cache[id]) return __cache[id];
    const exports = {};
    __cache[id] = exports;
    if (!__factories[id]) throw new Error('Missing bundled module: ' + id);
    __factories[id](exports, __req);
    return exports;
  }
  __req('main.js');
})();
`;

fs.writeFileSync(OUT_FILE, bundle, 'utf8');
console.log(`Bundled ${modules.length} modules -> ${path.relative(__dirname, OUT_FILE)} (${(bundle.length / 1024).toFixed(1)} KB)`);
