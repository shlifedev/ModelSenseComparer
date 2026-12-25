#!/usr/bin/env node
// 한 번에 전부 빌드: node build.mjs [--no-test] [--record]
//   1. 독립 계산기로 테스트 기대값(tests/oracle.inc)을 만든다
//   2. 직접 만든 어셈블러로 테스트 ROM과 게임을 조립한다 → roms/
//   3. 녹화 입력이 지금 ROM에서도 엔딩에 닿는지 본다(--record면 새로 찾는다)
//   4. file://에서도 읽을 수 있게 ROM, 심볼, 소스, 녹화를 dist/data.js 하나로 묶는다
//   5. 모든 검사를 돌린다
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, EMU_FILES, loadScripts } from './src/node.mjs';
import { oracleInc } from './tests/oracle.mjs';

const args = new Set(process.argv.slice(2)), t0 = Date.now();
const p = (...a) => path.join(ROOT, ...a);
const read = (f) => fs.readFileSync(p(f), 'utf8');

fs.mkdirSync(p('roms/tests'), { recursive: true }); fs.mkdirSync(p('dist'), { recursive: true });
fs.writeFileSync(p('tests/oracle.inc'), oracleInc());

const SUITES = ['cpu', 'interrupts', 'timer', 'ppu', 'screen', 'mbc1', 'apu'];
const mains = { game: 'game/main.asm', ...Object.fromEntries(SUITES.map((s) => [s, `tests/${s}.asm`])), hello: 'examples/hello.asm' };
const sources = {};
for (const dir of ['game', 'tests', 'examples']) for (const f of fs.readdirSync(p(dir)).sort()) if (/\.(asm|inc)$/.test(f)) sources[`${dir}/${f}`] = read(`${dir}/${f}`);

const { GBASM } = loadScripts(['src/asm/expr.js', 'src/asm/encode.js', 'src/asm/assembler.js']);
const roms = {}, syms = {};
for (const [name, main] of Object.entries(mains)) {
  const t = Date.now(), r = GBASM.assemble({ files: (n) => sources[n], main, defines: {} });
  if (!r.ok) { for (const e of r.errors) console.error(GBASM.formatError(e)); process.exit(1); }
  if (name === 'hello') continue;
  const out = name === 'game' ? 'roms/multtae' : `roms/tests/${name}`;
  fs.writeFileSync(p(out + '.gb'), r.rom);
  fs.writeFileSync(p(out + '.sym'), r.sym);
  roms[name] = r.rom; syms[name] = r.sym;
  const used = r.rom.length - r.rom.reduce((n, v) => n + (v === 0), 0);
  console.log(`${main.padEnd(22)} → ${out}.gb  ${String(r.rom.length / 1024).padStart(4)}KB(0이 아닌 바이트 ${used}), ${r.stats.lines}줄, ${Date.now() - t}ms`);
}

if (args.has('--record')) {
  const { solve } = await import('./tools/solve.mjs'); solve();
}
const demo = JSON.parse(read('game/demo.json'));

// 256바이트 쪽 단위로, 전부 0인 쪽은 빼고 base64로 담는다(1MB짜리 mbc1.gb가 거의 0이라서)
const packRom = (rom) => {
  const pages = {};
  for (let i = 0; i < rom.length; i += 256) { const s = rom.subarray(i, i + 256); if (s.some((v) => v)) pages[i / 256] = Buffer.from(s).toString('base64'); }
  return { size: rom.length, pages };
};
const data = { roms: Object.fromEntries(Object.entries(roms).map(([k, v]) => [k, packRom(v)])), syms, sources, mains, demo };
fs.writeFileSync(p('dist/data.js'), `// build.mjs가 만든 파일. 직접 고치지 마세요\nGB.DATA = ${JSON.stringify(data)};\n`);
console.log(`dist/data.js ${(fs.statSync(p('dist/data.js')).size / 1024).toFixed(0)}KB`);

if (!args.has('--no-test')) {
  const { GB } = loadScripts([...EMU_FILES, 'src/asm/expr.js', 'src/asm/encode.js', 'src/asm/assembler.js', 'src/asmtests.js', 'src/tests.js', 'src/checks.js']);
  const all = [];
  for (const s of SUITES) { const t = new GB.TestRun(roms[s], s); t.advance(1e9); all.push(...t.results().map((r) => ({ ...r, measured: GB.formatBytes(r.measured), expected: GB.formatBytes(r.expected) }))); }
  for (const r of GB.checks({ roms, syms, sources, mains, demo })) if (r) all.push(r);
  const by = {};
  for (const r of all) { (by[r.suite] ||= [0, 0])[r.pass ? 0 : 1]++; if (!r.pass) console.log(`FAIL [${r.suite}] ${r.name}\n     측정 ${r.measured}\n     기대 ${r.expected}`); }
  console.log(Object.entries(by).map(([k, [a, b]]) => `${k} ${a}/${a + b}`).join(', '));
  const bad = all.filter((r) => !r.pass).length;
  console.log(`검사 ${all.length - bad}/${all.length} 통과, 전체 ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  if (bad) process.exit(1);
}
