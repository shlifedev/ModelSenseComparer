#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { compile, runWasmSync } = require('../src/compiler');

const PASS_DIR = path.join(__dirname, 'pass');
const FAIL_DIR = path.join(__dirname, 'fail');

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function runPassSuite() {
  const files = fs.readdirSync(PASS_DIR).filter((f) => f.endsWith('.lum')).sort();
  let okNormal = 0;
  let okOptOff = 0;
  let okStress = 0;
  let failures = [];

  for (const file of files) {
    const base = file.slice(0, -4);
    const src = fs.readFileSync(path.join(PASS_DIR, file), 'utf8');
    const exp = fs.readFileSync(path.join(PASS_DIR, `${base}.expected`), 'utf8').replace(/\n$/, '');

    // 1. Optimized (default)
    const rOpt = compile(src, { file, opt: true });
    if (!rOpt.ok) {
      failures.push(`[pass/opt] ${file}: compile error:\n${rOpt.formattedDiagnostics}`);
      continue;
    }
    if (!WebAssembly.validate(rOpt.wasm)) {
      failures.push(`[pass/opt] ${file}: WebAssembly.validate() returned false`);
      continue;
    }
    const runOpt = runWasmSync(rOpt.wasm, { gcStress: false });
    if (runOpt.trap || runOpt.stdout !== exp) {
      failures.push(`[pass/opt] ${file}: expected ${JSON.stringify(exp)}, got ${JSON.stringify(runOpt.stdout)} (trap=${runOpt.trap})`);
      continue;
    }
    okNormal++;

    // 2. Unoptimized
    const rNoOpt = compile(src, { file, opt: false });
    if (!rNoOpt.ok || !WebAssembly.validate(rNoOpt.wasm)) {
      failures.push(`[pass/no-opt] ${file}: compile/validate failed`);
      continue;
    }
    const runNoOpt = runWasmSync(rNoOpt.wasm, { gcStress: false });
    if (runNoOpt.trap || runNoOpt.stdout !== exp) {
      failures.push(`[pass/no-opt] ${file}: expected ${JSON.stringify(exp)}, got ${JSON.stringify(runNoOpt.stdout)} (trap=${runNoOpt.trap})`);
      continue;
    }
    okOptOff++;

    // 3. GC Stress Mode (collect + poison 0xDD on EVERY allocation!)
    const rStress = compile(src, { file, opt: true, gcStress: true });
    const runStress = runWasmSync(rStress.wasm, { gcStress: true });
    if (runStress.trap || runStress.stdout !== exp) {
      failures.push(`[pass/gc-stress] ${file}: expected ${JSON.stringify(exp)}, got ${JSON.stringify(runStress.stdout)} (trap=${runStress.trap})`);
      continue;
    }
    okStress++;
  }

  console.log(`Pass suite: opt=${okNormal}/${files.length}, no-opt=${okOptOff}/${files.length}, gc-stress=${okStress}/${files.length}`);
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
  return files.length;
}

function runFailSuite() {
  const files = fs.readdirSync(FAIL_DIR).filter((f) => f.endsWith('.lum')).sort();
  let ok = 0;
  const failures = [];

  for (const file of files) {
    const base = file.slice(0, -4);
    const src = fs.readFileSync(path.join(FAIL_DIR, file), 'utf8');
    const checks = JSON.parse(fs.readFileSync(path.join(FAIL_DIR, `${base}.expected-err`), 'utf8'));
    const res = compile(src, { file });
    if (res.ok) {
      failures.push(`[fail] ${file}: expected compile error, but succeeded!`);
      continue;
    }
    const formatted = res.formattedDiagnostics;
    let missing = [];
    for (const c of checks) {
      if (!formatted.includes(c)) missing.push(c);
    }
    if (!formatted.includes('--> ' + file + ':')) missing.push('--> file:line:col');
    if (!formatted.includes('^')) missing.push('caret ^');
    if (missing.length > 0) {
      failures.push(`[fail] ${file}: missing ${JSON.stringify(missing)} in:\n${formatted}`);
      continue;
    }
    ok++;
  }

  console.log(`Fail suite: ${ok}/${files.length} (including multi-error recovery, line/col, caret, hints)`);
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
  return files.length;
}

function runDeepGcTests() {
  // Deep linked list exceeding the 16,384-entry mark stack to verify GRAY overflow rescan!
  const deepSrc = `
enum Opt<T> { None, Some(T) }
struct Node { val: int, next: Opt<Node> }

fn build_and_count(n: int) -> int {
  let mut head: Opt<Node> = Opt::None
  let mut i = 0
  while i < n {
    head = Opt::Some(Node { val: i, next: head })
    i += 1
  }
  gc_collect()
  let mut cur = head
  let mut count = 0
  while true {
    match cur {
      Opt::None => { break },
      Opt::Some(node) => {
        count += 1
        cur = node.next
      },
    }
  }
  count
}

fn main() {
  let c = build_and_count(20000)
  print(c)
  gc_collect()
  print(gc_live_objects())
}
`;
  const r = compile(deepSrc, { file: 'deep_gc.lum', opt: true });
  assert(r.ok && WebAssembly.validate(r.wasm), 'deep_gc compile/validate failed');
  const run = runWasmSync(r.wasm, { gcStress: false });
  assert(!run.trap, 'deep_gc trapped: ' + run.trap);
  assert(run.stdout === '20000\n0', `deep_gc unexpected output: ${JSON.stringify(run.stdout)}`);

  // Runtime bounds trap test
  const oobSrc = `fn main() { let a = [1, 2, 3]; print(a[5]) }`;
  const roob = compile(oobSrc, { opt: true });
  const runOob = runWasmSync(roob.wasm);
  assert(runOob.trap && runOob.trap.includes('out of bounds'), 'expected OOB trap, got: ' + runOob.trap);

  // Runtime empty pop trap test
  const popSrc = `fn main() { let a: [int] = []; print(a.pop()) }`;
  const rpop = compile(popSrc, { opt: true });
  const runPop = runWasmSync(rpop.wasm);
  assert(runPop.trap && runPop.trap.includes('empty'), 'expected pop empty trap, got: ' + runPop.trap);

  // Independent opt-pass flag toggle verification
  const optCheckSrc = `
fn add1(x: int) -> int { x + 1 }
fn unused() -> int { 999 }
fn main() {
  let k = 2 * 3 + 4
  let mut s = 0
  for i in 0..5 {
    let inv = k * 2
    s += add1(i) + inv
  }
  if false { print(unused()) }
  print(s)
}
`;
  const baseline = runWasmSync(compile(optCheckSrc, { opt: false }).wasm).stdout;
  for (const pass of ['constFold', 'inline', 'dce', 'licm']) {
    const opts = { opt: true, constFold: false, inline: false, dce: false, licm: false };
    opts[pass] = true;
    const rc = compile(optCheckSrc, opts);
    assert(rc.ok && WebAssembly.validate(rc.wasm), `pass ${pass} failed validate`);
    const out = runWasmSync(rc.wasm).stdout;
    assert(out === baseline, `pass ${pass} mismatch: ${out} vs ${baseline}`);
  }
  const rAll = compile(optCheckSrc, { opt: true });
  assert(rAll.stats.opt.constFold > 0, 'expected constFold > 0');
  assert(rAll.stats.opt.inlined > 0, 'expected inlined > 0');
  assert(rAll.stats.opt.dce > 0, 'expected dce > 0');
  assert(rAll.stats.opt.deadFuncs > 0, 'expected deadFuncs > 0');

  console.log('Deep GC tests: 20,000-node mark-stack-overflow list (leaked=0), OOB/pop traps, and per-pass opt checks OK');
}

const t0 = performance.now();
const nPass = runPassSuite();
const nFail = runFailSuite();
runDeepGcTests();
console.log(`ALL TEST SUITES PASSED in ${(performance.now() - t0).toFixed(0)} ms (${nPass} pass, ${nFail} fail, ${nPass} gc-stress)`);
