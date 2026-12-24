#!/bin/sh
set -eu
cd "$(dirname "$0")"
node tests/samples.js
node tests/cases.js
node tests/integration.js
node tests/random.js
tmp="$(mktemp -d ./.flint-test.XXXXXX)"
trap 'rm -rf "$tmp"' EXIT
./flint check examples/loot.flint
./flint build examples/loot.flint -o "$tmp/loot.wasm"
./flint run "$tmp/loot.wasm" --stress-gc > "$tmp/actual"
printf 'Empty\nEmpty\nFound 3 Ruby\n' > "$tmp/want"
cmp "$tmp/want" "$tmp/actual"
./flint build examples/relay.flint -O0 -o "$tmp/game.wasm"
./flint "$tmp/game.wasm" --stress-gc --frames 60 > "$tmp/game"
grep -q "Neon Relay" "$tmp/game"
if ./flint check examples/missing.flint >"$tmp/log" 2>&1; then exit 1; fi
grep -q "빠진 패턴 Hit" "$tmp/log"
grep -q "Bool 자리에 Int" "$tmp/log"
echo "CLI build & binary round-trip ✓"
node tests/browser.js
node bench/run.js
if node --liftoff-only -e '' 2>/dev/null; then
  echo "V8 Liftoff only"
  node --liftoff-only bench/run.js
fi
