// Node verification & 100k-step benchmark runner
import { runAndTrace } from '../src/py/index.js';
import { VERIFY_CASES, VERIFY_PYTHON_VERSION } from '../src/verify_cases.js';

let passed = 0;
const failures = [];
const t0 = performance.now();

for (const tc of VERIFY_CASES) {
  const res = runAndTrace(tc.code, { trace: true, maxSteps: 50000 });
  const measured = res.ok ? res.stdout : `${res.stdout}[ERROR ${res.error.type}: ${res.error.message} @ line ${res.error.line}]`;
  const ok = res.ok && measured === tc.expected;
  if (ok) {
    passed++;
  } else {
    failures.push({ name: tc.name, measured, expected: tc.expected, error: res.error });
  }
}

const elapsed = performance.now() - t0;
console.log(`\nVerify vs ${VERIFY_PYTHON_VERSION}: ${passed} / ${VERIFY_CASES.length} passed in ${elapsed.toFixed(1)} ms`);

if (failures.length > 0) {
  console.log(`\nFailures (${failures.length}):`);
  for (const f of failures) {
    console.log(`  FAIL [${f.name}]`);
    console.log(`    expected: ${JSON.stringify(f.expected)}`);
    console.log(`    measured: ${JSON.stringify(f.measured)}`);
    if (f.error) console.log(`    error: ${f.error.type}: ${f.error.message} (line ${f.error.line})`);
  }
  process.exitCode = 1;
}

// 100,000-step trace + random-access scrub benchmark
const benchCode = `
total = 0
for i in range(50000):
    total += i
print(total)
`;
const bt0 = performance.now();
const bres = runAndTrace(benchCode, { trace: true, maxSteps: 150000 });
const bt1 = performance.now();
if (bres.ok && bres.trace) {
  const tr = bres.trace;
  const targets = [0, 99999, 12345, 87654, 50000, 1, 75000, 25000, tr.stepCount - 1, 0];
  const st0 = performance.now();
  const times = [];
  for (const t of targets) {
    const a = performance.now();
    tr.seek(Math.min(t, tr.stepCount - 1));
    times.push(performance.now() - a);
  }
  const st1 = performance.now();
  const maxSeek = Math.max(...times);
  const avgSeek = (st1 - st0) / targets.length;
  console.log(`\n100k-step benchmark: steps=${tr.stepCount}, ops=${tr.ops.length}, checkpoints=${tr.checkpoints.length}`);
  console.log(`  record+index: ${(bt1 - bt0).toFixed(1)} ms, stdout=${bres.stdout.trim()}`);
  console.log(`  random seek (10 jumps): avg=${avgSeek.toFixed(3)} ms, max=${maxSeek.toFixed(3)} ms`);
} else {
  console.log('\nBenchmark failed:', bres.error);
}
