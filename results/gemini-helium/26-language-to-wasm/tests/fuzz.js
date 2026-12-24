#!/usr/bin/env node
'use strict';

// Generates 5,000 deterministic seeded random valid Lumen programs and checks that
// WebAssembly.validate() passes and stdout is IDENTICAL with opt: false vs opt: true!

const { compile, runWasmSync } = require('../src/compiler');

const COUNT = Number(process.argv[2] || 5000);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateProgram(seed) {
  const rng = mulberry32(seed);
  const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];

  const intVars = ['a', 'b', 'c'];
  const initA = ri(-50, 50);
  const initB = ri(-50, 50);
  const initC = ri(1, 20);
  const useFloat = rng() < 0.55;
  const useStruct = rng() < 0.55;
  const useEnum = rng() < 0.6;
  const useArr = rng() < 0.55;
  const useClosure = rng() < 0.5;
  const useStr = rng() < 0.45;
  const useGeneric = rng() < 0.5;
  const deadFlag = rng() < 0.5 ? 'false' : 'true';
  const loopN = ri(0, 10);

  function intExpr(depth, vars) {
    if (depth <= 0) {
      if (rng() < 0.5) return String(ri(-20, 20));
      return pick(vars);
    }
    const kind = ri(0, 7);
    if (kind === 0) return `(${intExpr(depth - 1, vars)} + ${intExpr(depth - 1, vars)})`;
    if (kind === 1) return `(${intExpr(depth - 1, vars)} - ${intExpr(depth - 1, vars)})`;
    if (kind === 2) return `(${intExpr(depth - 1, vars)} * ${ri(-7, 7)})`;
    if (kind === 3) {
      // Safe non-zero divisor (avoid INT_MIN / -1 too by keeping divisor positive)
      const d = ri(1, 7);
      return `(${intExpr(depth - 1, vars)} / ${d})`;
    }
    if (kind === 4) {
      const d = ri(1, 7);
      return `(${intExpr(depth - 1, vars)} % ${d})`;
    }
    if (kind === 5) return `(${intExpr(depth - 1, vars)} & ${ri(1, 255)})`;
    if (kind === 6) return `(${intExpr(depth - 1, vars)} ^ ${ri(0, 63)})`;
    return `if ${boolExpr(depth - 1, vars)} { ${intExpr(depth - 1, vars)} } else { ${intExpr(depth - 1, vars)} }`;
  }

  function boolExpr(depth, vars) {
    if (depth <= 0) {
      const x = pick(vars);
      const y = pick(vars);
      const op = pick(['<', '<=', '>', '>=', '==', '!=']);
      return `(${x} ${op} ${y})`;
    }
    const kind = ri(0, 3);
    if (kind === 0) return `(${boolExpr(depth - 1, vars)} && ${boolExpr(depth - 1, vars)})`;
    if (kind === 1) return `(${boolExpr(depth - 1, vars)} || ${boolExpr(depth - 1, vars)})`;
    if (kind === 2) return `!(${boolExpr(depth - 1, vars)})`;
    const op = pick(['<', '<=', '>', '>=', '==', '!=']);
    return `(${intExpr(0, vars)} ${op} ${ri(-15, 15)})`;
  }

  const lines = [];
  lines.push(`const DEAD_FLAG: bool = ${deadFlag}`);
  lines.push(`fn helper1(x: int, y: int) -> int { let t = x + ${ri(1, 9)}; t * ${ri(1, 4)} - y }`);
  lines.push(`fn helper2(x: int) -> int { if x > ${ri(-5, 5)} { return x + ${ri(1, 5)} }; x - ${ri(1, 5)} }`);
  lines.push(`fn unused_fn(x: int) -> int { x * 12345 }`);
  if (useGeneric) {
    lines.push(`struct Box<T> { val: T }`);
    lines.push(`fn pick_first<T>(x: T, _y: T) -> T { x }`);
  }
  if (useStruct) {
    lines.push(`struct Pt { x: int, y: int }`);
  }
  if (useEnum) {
    lines.push(`enum Tag { Zero, One(int), Pair(int, int) }`);
    lines.push(`fn eval_tag(t: Tag) -> int { match t { Tag::Zero => ${ri(0, 5)}, One(v) => v + ${ri(1, 6)}, Pair(p, q) => p - q } }`);
  }

  lines.push(`fn compute_main(c: int, seed_a: int, seed_b: int) {`);
  lines.push(`  let mut a = seed_a`);
  lines.push(`  let mut b = seed_b`);
  lines.push(`  let mut acc = ${intExpr(2, intVars)}`);

  // Bounded loop with loop-invariant expression (triggers LICM!) and optional break/continue
  lines.push(`  for i in 0..${loopN} {`);
  lines.push(`    let inv = c * ${ri(2, 6)} + ${ri(1, 9)}`);
  lines.push(`    let mut tmp = helper1(i, inv)`);
  if (rng() < 0.5) {
    lines.push(`    if ${boolExpr(1, ['i', 'c'])} { continue }`);
  }
  lines.push(`    tmp = helper2(tmp)`);
  lines.push(`    acc = (acc + tmp + ${intExpr(1, ['i', 'c', 'inv'])}) % 100000`);
  if (rng() < 0.4) {
    lines.push(`    if i == ${ri(1, 8)} { break }`);
  }
  lines.push(`    a = a + (b & 3)`);
  lines.push(`    b = b ^ (i + 1)`);
  lines.push(`  }`);

  // Dead constant branch + dead pure computation (triggers constFold + DCE!)
  lines.push(`  let unused_local = (a + 3) * 7 - c * 2`);
  lines.push(`  if DEAD_FLAG { acc = acc + unused_fn(${ri(1, 9)}) }`);

  if (useFloat) {
    const f1 = ri(-10, 10) + 0.5;
    const f2 = ri(1, 8) + 0.25;
    lines.push(`  let fx = (${f1} + ${f2} * (c as float))`);
    lines.push(`  acc = acc + (fx as int)`);
  }

  if (useStruct) {
    lines.push(`  let p = Pt { x: a, y: b }`);
    lines.push(`  p.x = p.x + c`);
    lines.push(`  acc = acc + p.x - p.y`);
  }

  if (useGeneric) {
    lines.push(`  let bx = Box { val: acc }`);
    lines.push(`  acc = pick_first(bx.val, c)`);
  }

  if (useEnum) {
    const variant = pick([
      'Tag::Zero',
      `Tag::One(${intExpr(1, intVars)})`,
      `Tag::Pair(${intExpr(0, intVars)}, ${intExpr(0, intVars)})`,
    ]);
    lines.push(`  let tg = ${variant}`);
    lines.push(`  acc = acc + eval_tag(tg)`);
  }

  if (useClosure) {
    lines.push(`  let mut cap = ${ri(1, 9)}`);
    lines.push(`  let cl = fn(z: int) -> int { cap = cap + z; cap + c }`);
    lines.push(`  acc = acc + cl(${ri(1, 5)}) + cl(${ri(1, 5)})`);
  }

  if (useArr) {
    lines.push(`  let arr = [${intExpr(0, intVars)}, ${intExpr(0, intVars)}, ${intExpr(0, intVars)}]`);
    lines.push(`  arr.push(acc)`);
    lines.push(`  let mut asum = 0`);
    lines.push(`  for v in arr { asum = asum + v }`);
    lines.push(`  acc = (acc + asum + arr.len()) % 100000`);
  }

  if (useStr) {
    lines.push(`  let s = "v" + int_to_str(acc)`);
    lines.push(`  print(s + ":" + int_to_str(s.len()))`);
  } else {
    lines.push(`  print(acc)`);
  }

  lines.push(`}`);
  lines.push(`fn main() { compute_main(${initC}, ${initA}, ${initB}) }`);
  return lines.join('\n');
}

const t0 = performance.now();
let passed = 0;
let totalOptFold = 0;
let totalInlined = 0;
let totalDce = 0;
let totalLicm = 0;

for (let seed = 1; seed <= COUNT; seed++) {
  const src = generateProgram(seed);
  const rOff = compile(src, { file: `fuzz_${seed}.lum`, opt: false, skipAst: true, skipIr: true, skipWat: true, skipLineMap: true });
  const rOn = compile(src, { file: `fuzz_${seed}.lum`, opt: true, skipAst: true, skipIr: true, skipWat: true, skipLineMap: true });

  if (!rOff.ok || !rOn.ok) {
    console.error(`FUZZ COMPILE FAIL seed=${seed}`);
    console.error(src);
    console.error(rOff.formattedDiagnostics || rOn.formattedDiagnostics);
    process.exit(1);
  }
  if (!WebAssembly.validate(rOff.wasm) || !WebAssembly.validate(rOn.wasm)) {
    console.error(`FUZZ VALIDATE FAIL seed=${seed}`);
    console.error(src);
    process.exit(1);
  }

  const runOff = runWasmSync(rOff.wasm);
  const runOn = runWasmSync(rOn.wasm);
  if (runOff.trap !== runOn.trap || runOff.stdout !== runOn.stdout) {
    console.error(`FUZZ MISMATCH seed=${seed}`);
    console.error('opt=false:', JSON.stringify(runOff.stdout), 'trap:', runOff.trap);
    console.error('opt=true :', JSON.stringify(runOn.stdout), 'trap:', runOn.trap);
    console.error('--- source ---\n' + src);
    process.exit(1);
  }

  totalOptFold += rOn.stats.opt.constFold;
  totalInlined += rOn.stats.opt.inlined;
  totalDce += rOn.stats.opt.dce;
  totalLicm += rOn.stats.opt.licm;
  passed++;
}

const ms = performance.now() - t0;
console.log(
  `Fuzz equivalence: ${passed}/${COUNT} programs IDENTICAL (opt off vs on) in ${(ms / 1000).toFixed(2)}s ` +
  `| total opt transforms: constFold=${totalOptFold}, inline=${totalInlined}, dce=${totalDce}, licm=${totalLicm}`,
);
