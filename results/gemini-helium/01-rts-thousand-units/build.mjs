// Zero-dependency ESM-to-IIFE bundler for file:// compatibility.
// Usage: node build.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');

// Topological module order
const MODULES = [
  'sim/fp.js',
  'sim/defs.js',
  'sim/map.js',
  'sim/flow.js',
  'sim/ai.js',
  'sim/sim.js',
  'sim/replay.js',
  'audio.js',
  'sprites.js',
  'renderer.js',
  'input.js',
  'modes.js',
  'ui.js',
  'main.js',
];

function resolveRel(fromMod, spec) {
  const fromDir = path.posix.dirname(fromMod);
  let target = path.posix.normalize(path.posix.join(fromDir, spec));
  if (!target.endsWith('.js')) target += '.js';
  return target;
}

function transformModule(modId, code) {
  const exportNames = new Set();

  // Convert import statements: import { a, b as c } from './foo.js';
  let out = code.replace(
    /^\s*import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/gm,
    (_, specs, fromPath) => {
      const target = resolveRel(modId, fromPath);
      const parts = specs
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .map(s => {
          const m = s.match(/^(\w+)\s+as\s+(\w+)$/);
          return m ? `${m[1]}: ${m[2]}` : s;
        });
      return `const { ${parts.join(', ')} } = __req('${target}');`;
    }
  );

  // Convert export declarations
  out = out.replace(/^\s*export\s+(async\s+function|function|class)\s+(\w+)/gm, (_, kw, name) => {
    exportNames.add(name);
    return `${kw} ${name}`;
  });
  out = out.replace(/^\s*export\s+(const|let|var)\s+(\w+)/gm, (_, kw, name) => {
    exportNames.add(name);
    return `${kw} ${name}`;
  });
  out = out.replace(/^\s*export\s*\{([^}]+)\}\s*;?/gm, (_, specs) => {
    for (const raw of specs.split(',')) {
      const s = raw.trim();
      if (!s) continue;
      const m = s.match(/^(\w+)\s+as\s+(\w+)$/);
      exportNames.add(m ? `${m[2]}: ${m[1]}` : s);
    }
    return '';
  });

  const exportAssign = Array.from(exportNames)
    .map(entry => {
      const m = entry.match(/^(\w+)\s*:\s*(\w+)$/);
      if (m) return `__exp.${m[1]} = ${m[2]};`;
      return `__exp.${entry} = ${entry};`;
    })
    .join('\n');

  return `  __mods['${modId}'] = function(__exp, __req) {\n${out}\n${exportAssign}\n  };\n`;
}

let bundle = `/* Built by out/build.mjs — zero external dependencies, file:// compatible */\n(function() {\n  'use strict';\n  const __mods = Object.create(null);\n  const __cache = Object.create(null);\n  function __req(id) {\n    if (__cache[id]) return __cache[id].exports;\n    const fn = __mods[id];\n    if (!fn) throw new Error('Missing module: ' + id);\n    const mod = { exports: {} };\n    __cache[id] = mod;\n    fn(mod.exports, __req);\n    return mod.exports;\n  }\n`;

for (const modId of MODULES) {
  const fullPath = path.join(srcDir, modId);
  const code = fs.readFileSync(fullPath, 'utf8');
  bundle += transformModule(modId, code);
}

bundle += `\n  __req('main.js');\n})();\n`;

const outPath = path.join(__dirname, 'game.js');
fs.writeFileSync(outPath, bundle, 'utf8');
console.log(`Built ${outPath} (${(bundle.length / 1024).toFixed(1)} KB, ${MODULES.length} modules)`);
