#!/usr/bin/env node
// 사용법: node src/asm/cli.mjs 입력.asm -o 출력.gb [--sym 출력.sym] [-D 이름=값]
import fs from 'node:fs';
import path from 'node:path';
import { loadScripts } from '../node.mjs';

const args = process.argv.slice(2);
let input, output, sym;
const defines = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '-o') output = args[++i];
  else if (args[i] === '--sym') sym = args[++i];
  else if (args[i] === '-D') { const [k, v = '1'] = args[++i].split('='); defines[k] = Number(v); }
  else input = args[i];
}
if (!input) { console.error('사용법: node src/asm/cli.mjs 입력.asm -o 출력.gb [--sym 출력.sym] [-D 이름=값]'); process.exit(2); }
const { GBASM } = loadScripts(['src/asm/expr.js', 'src/asm/encode.js', 'src/asm/assembler.js']);
const cache = new Map();
const files = (n) => {
  if (!cache.has(n)) { const p = n; cache.set(n, fs.existsSync(p) ? (/\.(asm|inc)$/.test(n) ? fs.readFileSync(p, 'utf8') : new Uint8Array(fs.readFileSync(p))) : undefined); }
  return cache.get(n);
};
const r = GBASM.assemble({ files, main: path.normalize(input), defines });
if (r.prints) process.stdout.write(r.prints);
for (const w of r.warnings) console.error(`${w.file}:${w.line}: 경고: ${w.message}`);
if (!r.ok) { for (const e of r.errors) console.error(GBASM.formatError(e)); process.exit(1); }
if (output) fs.writeFileSync(output, r.rom);
if (sym) fs.writeFileSync(sym, r.sym);
console.log(`${path.basename(input)} → ${output || '(출력 없음)'} ${r.rom.length / 1024}KB, ${r.stats.lines}줄`);
