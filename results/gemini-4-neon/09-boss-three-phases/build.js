#!/usr/bin/env node
// Zero-dependency CommonJS -> browser IIFE bundler for file:// execution (0 CORS, 0 external deps)
const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const SRC_DIR = path.join(OUT_DIR, 'src');
const BUNDLE_PATH = path.join(OUT_DIR, 'game.bundle.js');

function collectFiles(dir, baseDir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, baseDir, acc);
    } else if (entry.name.endsWith('.js')) {
      const rel = './' + path.relative(baseDir, full).split(path.sep).join('/');
      acc.push({ rel, full });
    }
  }
  return acc;
}

function build() {
  const files = collectFiles(SRC_DIR, SRC_DIR).sort((a, b) => a.rel.localeCompare(b.rel));
  const parts = [];
  parts.push('(function() {');
  parts.push('  "use strict";');
  parts.push('  const __modules = {');

  for (const f of files) {
    const code = fs.readFileSync(f.full, 'utf8');
    parts.push(`    ${JSON.stringify(f.rel)}: function(require, exports, module) {`);
    parts.push(code);
    parts.push('    },');
  }

  parts.push('  };');
  parts.push('  const __cache = {};');
  parts.push('  function __resolve(fromId, req) {');
  parts.push('    const base = fromId.split("/").slice(0, -1);');
  parts.push('    for (const seg of req.split("/")) {');
  parts.push('      if (!seg || seg === ".") continue;');
  parts.push('      if (seg === "..") base.pop(); else base.push(seg);');
  parts.push('    }');
  parts.push('    let id = base.join("/");');
  parts.push('    if (!id.startsWith("./")) id = "./" + id;');
  parts.push('    if (!id.endsWith(".js")) id += ".js";');
  parts.push('    return id;');
  parts.push('  }');
  parts.push('  function __require(fromId, req) {');
  parts.push('    const id = __resolve(fromId, req);');
  parts.push('    if (__cache[id]) return __cache[id].exports;');
  parts.push('    const factory = __modules[id];');
  parts.push('    if (!factory) throw new Error("Module not found: " + id + " (from " + fromId + ")");');
  parts.push('    const mod = { exports: {} };');
  parts.push('    __cache[id] = mod;');
  parts.push('    factory(function(childReq) { return __require(id, childReq); }, mod.exports, mod);');
  parts.push('    return mod.exports;');
  parts.push('  }');
  parts.push('  __require("./index.js", "./main.js");');
  parts.push('})();');

  fs.writeFileSync(BUNDLE_PATH, parts.join('\n'), 'utf8');
  console.log(`Built ${BUNDLE_PATH} from ${files.length} modules.`);
}

if (require.main === module) {
  build();
}

module.exports = { build };
