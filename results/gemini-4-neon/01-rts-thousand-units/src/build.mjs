// Zero-dependency deterministic ES-module-to-classic-script bundler for file:// compatibility.
// Bundles out/src/**/*.js in topological order into out/app.js so index.html works by double-clicking!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..');

const ORDER = [
  'sim/fixed.js',
  'sim/rng.js',
  'sim/constants.js',
  'sim/map.js',
  'sim/flowfield.js',
  'sim/sim.js',
  'sim/ai.js',
  'sim/replay.js',
  'render/atlas.js',
  'render/terrain.js',
  'render/webgl.js',
  'render/canvas2d.js',
  'render/overlay.js',
  'audio/sfx.js',
  'ui/input.js',
  'ui/autocam.js',
  'ui/hud.js',
  'modes/verify.js',
  'main.js',
];

function stripModuleSyntax(src, relPath) {
  // Remove multi-line & single-line import statements
  let out = src.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Remove standalone export { ... }; statements
  out = out.replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  // Strip `export ` prefix from declarations
  out = out.replace(/^(\s*)export\s+(?=(const|let|var|function|async\s+function|class)\b)/gm, '$1');
  return `\n// ========== ${relPath} ==========\n${out.trim()}\n`;
}

// Wrap each module in its own block? Wait: top-level exports need to be visible across modules in the IIFE,
// while module-private helpers like INV_FP or ANG_TO_RAD might share names across render files!
// Solution: wrap each module in an inline scope returning its exported identifiers, OR deduplicate cleanly!
// Let's do proper CommonJS-style module registry inside a single IIFE — 100% immune to name collisions!

function wrapModule(src, id) {
  // Rewrite imports to __require(resolvedId) and exports to __exports.X = ...
  const dir = path.posix.dirname(id);
  const exportsList = [];

  let body = src.replace(
    /^\s*import\s+\{([\s\S]*?)\}\s+from\s+['"]([^'"]+)['"];?\s*$/gm,
    (_, names, spec) => {
      const target = path.posix.normalize(path.posix.join(dir, spec));
      const cleanNames = names.replace(/\s+as\s+/g, ': ').trim();
      return `const { ${cleanNames} } = __require(${JSON.stringify(target)});`;
    }
  );

  body = body.replace(
    /^(\s*)export\s+(const|let|var)\s+([A-Za-z0-9_$]+)/gm,
    (_, indent, kw, name) => {
      exportsList.push(name);
      return `${indent}${kw} ${name}`;
    }
  );

  body = body.replace(
    /^(\s*)export\s+(async\s+function|function|class)\s+([A-Za-z0-9_$]+)/gm,
    (_, indent, kw, name) => {
      exportsList.push(name);
      return `${indent}${kw} ${name}`;
    }
  );

  body = body.replace(/^\s*export\s*\{([^}]*)\};?\s*$/gm, (_, names) => {
    names.split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => {
      const parts = s.split(/\s+as\s+/);
      exportsList.push(parts.length === 2 ? `${parts[1]}: ${parts[0]}` : parts[0]);
    });
    return '';
  });

  const exportAssign = exportsList.map((e) => {
    if (e.includes(':')) {
      const [k, v] = e.split(':').map((s) => s.trim());
      return `exports.${k} = ${v};`;
    }
    return `exports.${e} = ${e};`;
  }).join('\n');

  return `  __modules[${JSON.stringify(id)}] = function(exports) {\n${body}\n${exportAssign}\n  };\n`;
}

let bundle = `// Built bundle from out/src/ (zero external dependencies, file:// compatible)\n(function() {\n  'use strict';\n  const __modules = Object.create(null);\n  const __cache = Object.create(null);\n  function __require(id) {\n    if (__cache[id]) return __cache[id];\n    const fn = __modules[id];\n    if (!fn) throw new Error('Missing module: ' + id);\n    const exp = {};\n    __cache[id] = exp;\n    fn(exp);\n    return exp;\n  }\n\n`;

for (const rel of ORDER) {
  const full = path.join(__dirname, rel);
  const src = fs.readFileSync(full, 'utf8');
  bundle += wrapModule(src, rel);
}

bundle += `\n  __require('main.js');\n})();\n`;

const outPath = path.join(OUT_DIR, 'app.js');
fs.writeFileSync(outPath, bundle, 'utf8');
console.log(`Built ${outPath} (${(bundle.length / 1024).toFixed(1)} KB from ${ORDER.length} modules)`);
