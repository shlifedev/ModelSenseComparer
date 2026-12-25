// 테스트 ROM을 Node에서 돌린다: node tools/run-tests.mjs [이름...]
import fs from 'node:fs';
import path from 'node:path';
import { loadScripts, EMU_FILES, ROOT } from '../src/node.mjs';

export function runSuites(names, patch) {
  const { GB } = loadScripts([...EMU_FILES, 'src/tests.js'], patch);
  const all = [];
  for (const n of names) {
    const t = new GB.TestRun(new Uint8Array(fs.readFileSync(path.join(ROOT, `roms/tests/${n}.gb`))), n);
    t.advance(1e9);
    all.push(...t.results());
  }
  return { results: all, format: GB.formatBytes };
}
export const suites = () => fs.readdirSync(path.join(ROOT, 'roms/tests')).filter((f) => f.endsWith('.gb')).map((f) => f.slice(0, -3)).sort();

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'tools/run-tests.mjs')) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : suites();
  const t0 = Date.now();
  const { results, format } = runSuites(names);
  for (const r of results) console.log(`${r.pass ? 'ok  ' : 'FAIL'} [${r.suite}] ${r.name}` + (r.pass ? '' : `\n       측정 ${format(r.measured)}\n       기대 ${format(r.expected)}`));
  console.log(`${results.filter((r) => r.pass).length}/${results.length} 통과, ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  process.exit(results.every((r) => r.pass) ? 0 : 1);
}
