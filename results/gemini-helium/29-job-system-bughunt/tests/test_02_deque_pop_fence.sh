#!/usr/bin/env bash
set -euo pipefail

HEADER_DIR="$1"
LABEL="$2"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

cat > "$TMP/probe.cpp" << 'EOF'
#include "job_system.hpp"
js::Job* probe_pop(js::StealDeque<4096>& q) { return q.pop(); }
js::Job* probe_steal(js::StealDeque<4096>& q) { return q.steal(); }
EOF

clang++ -target x86_64-apple-macos -std=c++20 -O2 -S -I "$HEADER_DIR" "$TMP/probe.cpp" -o "$TMP/x86.s"
clang++ -target arm64-apple-macos  -std=c++20 -O2 -S -I "$HEADER_DIR" "$TMP/probe.cpp" -o "$TMP/arm.s"

# Check x86_64 pop() has a full Store-Load barrier (mfence or lock) BEFORE the first cmpxchgq.
POP_X86=$(awk '/probe_pop/,/\.cfi_endproc/' "$TMP/x86.s")
BEFORE_CMPXCHG=$(echo "$POP_X86" | awk '/cmpxchgq/{exit} {print}')
echo "[$LABEL] x86_64 pop() before cmpxchgq:"
echo "$BEFORE_CMPXCHG" | grep -E 'movq|mfence|lock' || true

POP_ARM=$(awk '/probe_pop/,/\.cfi_endproc/' "$TMP/arm.s")
echo "[$LABEL] arm64 pop() barriers:"
echo "$POP_ARM" | grep -E 'dmb|stlr|ldar' || true

if echo "$BEFORE_CMPXCHG" | grep -qE 'mfence|lock[[:space:]]+(or|xadd|add|sub)|xchg'; then
    echo "PASS test_02_deque_pop_fence ($LABEL: x86_64 Store-Load barrier present)"
    exit 0
else
    echo "FAIL test_02_deque_pop_fence ($LABEL: x86_64 Store-Load barrier MISSING between bottom_ store and top_ load)"
    exit 1
fi
