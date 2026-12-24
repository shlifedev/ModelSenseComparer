#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "=== [1/5] Rebuilding standalone playground/index.html ==="
node tools/build-playground.js

echo ""
echo "=== [2/5] Running compiler test suites (100 pass + 100 gc-stress + 28 fail + deep GC) ==="
node tests/run-tests.js

echo ""
echo "=== [3/5] Running optimization equivalence fuzzer (5,000 random valid programs) ==="
node tests/fuzz.js 5000

echo ""
echo "=== [4/5] Running optimization benchmarks (4 benchmarks: opt off vs on) ==="
node tests/bench.js

echo ""
echo "=== [5/5] Running standalone playground & 600-frame game smoke test ==="
node tests/test-playground.js

echo ""
echo "ALL CHECKS PASSED."
