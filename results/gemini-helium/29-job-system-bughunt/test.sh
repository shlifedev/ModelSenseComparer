#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

CXX="${CXX:-clang++}"
CXXFLAGS=(-std=c++20 -O2 -Wall -Wextra -Wpedantic -pthread)
TSAN_FLAGS=(-std=c++20 -O1 -g -fsanitize=thread -pthread)
ASAN_FLAGS=(-std=c++20 -O1 -g -fsanitize=address,undefined -fno-omit-frame-pointer -pthread)

chmod +x "$ROOT/tests/test_02_deque_pop_fence.sh"

# Compile helper (parallelized in batches to stay fast)
compile_one() {
    local mode="$1" header="$2" name="$3" out="$4"
    local flags=("${CXXFLAGS[@]}")
    if [[ "$mode" == "tsan" ]]; then
        flags=("${TSAN_FLAGS[@]}")
    elif [[ "$mode" == "asan" ]]; then
        flags=("${ASAN_FLAGS[@]}")
    fi
    "$CXX" "${flags[@]}" -I "$header" "$ROOT/tests/$name.cpp" -o "$out"
}

run_limit=6
pids=()
wait_pids() {
    for pid in "${pids[@]}"; do
        wait "$pid"
    done
    pids=()
}
bg_compile() {
    compile_one "$@" &
    pids+=($!)
    if [[ ${#pids[@]} -ge $run_limit ]]; then
        wait_pids
    fi
}

REPRO_SPECS=(
    "test_01_wait_visibility:tsan"
    "test_03_deque_race_and_order:tsan"
    "test_04_overflow_20k:o2"
    "test_04b_pool_overwrite:o2"
    "test_05_external_threads:tsan"
    "test_06_shutdown_hang:o2"
    "test_07_lost_wakeup:o2"
    "test_08_then_bugs:o2"
    "test_08b_then_toctou:o2"
    "test_09_counter_uaf:asan"
    "test_10_edge_cases:o2"
)

ALL_TESTS=(
    test_01_wait_visibility
    test_03_deque_race_and_order
    test_04_overflow_20k
    test_04b_pool_overwrite
    test_05_external_threads
    test_06_shutdown_hang
    test_07_lost_wakeup
    test_08_then_bugs
    test_08b_then_toctou
    test_09_counter_uaf
    test_10_edge_cases
)

echo "=== Compiling original repros + fixed full matrix (O2, TSan, ASan/UBSan) ==="
for spec in "${REPRO_SPECS[@]}"; do
    name="${spec%%:*}"
    mode="${spec##*:}"
    bg_compile "$mode" "$ROOT/original" "$name" "$TMP/${name}_${mode}_orig"
done
for name in "${ALL_TESTS[@]}"; do
    for mode in o2 tsan asan; do
        bg_compile "$mode" "$ROOT" "$name" "$TMP/${name}_${mode}_fix"
    done
done
wait_pids

# Static x86_64/arm64 assembly check for Bug #2 (cannot reproduce x86 Store-Load reordering natively on ARM64)
echo "=== test_02_deque_pop_fence [asm] ==="
if "$ROOT/tests/test_02_deque_pop_fence.sh" "$ROOT/original" "original" > "$TMP/asm.orig" 2>&1; then
    echo "  [UNEXPECTED] original passed asm check"
    cat "$TMP/asm.orig"
    exit 1
else
    echo "  [OK] original failed as expected (x86_64 barrier missing):"
    sed 's/^/    /' "$TMP/asm.orig"
fi
"$ROOT/tests/test_02_deque_pop_fence.sh" "$ROOT" "fixed" > "$TMP/asm.fix" 2>&1
echo "  [PASS] fixed:"
sed 's/^/    /' "$TMP/asm.fix"

echo "=== Original vs Fixed reproduction tests ==="
failures=0
for spec in "${REPRO_SPECS[@]}"; do
    name="${spec%%:*}"
    mode="${spec##*:}"
    echo "--- $name [$mode] ---"
    orig_rc=0
    if [[ "$mode" == "asan" ]]; then
        ASAN_OPTIONS=detect_stack_use_after_return=1 "$TMP/${name}_${mode}_orig" > "$TMP/out.orig" 2>&1 || orig_rc=$?
    else
        "$TMP/${name}_${mode}_orig" > "$TMP/out.orig" 2>&1 || orig_rc=$?
    fi
    if [[ $orig_rc -eq 0 ]]; then
        echo "  [WARN] original unexpectedly passed $name [$mode]"
        failures=$((failures + 1))
    else
        reason=$(grep -m1 -E 'SUMMARY:|TIMEOUT|Stale|Corrupted|Deque|Burst|Pool|External|Total|Nested|Short|Lost|Multiple|TOCTOU|Chained|parallel_for|Zero|Payload' "$TMP/out.orig" || tail -n 1 "$TMP/out.orig")
        echo "  [OK] original failed as expected (exit=$orig_rc): $reason"
    fi

    fix_rc=0
    if [[ "$mode" == "asan" ]]; then
        ASAN_OPTIONS=detect_stack_use_after_return=1 "$TMP/${name}_${mode}_fix" > "$TMP/out.fix" 2>&1 || fix_rc=$?
    else
        "$TMP/${name}_${mode}_fix" > "$TMP/out.fix" 2>&1 || fix_rc=$?
    fi
    if [[ $fix_rc -ne 0 ]]; then
        echo "  [FAIL] fixed failed $name [$mode] (exit=$fix_rc):"
        cat "$TMP/out.fix"
        exit 1
    fi
    echo "  [PASS] fixed: $(cat "$TMP/out.fix")"
done

echo "=== Remaining fixed matrix (O2 + TSan + ASan/UBSan) ==="
for name in "${ALL_TESTS[@]}"; do
    for mode in o2 tsan asan; do
        # Skip the one already run above
        skip=0
        for spec in "${REPRO_SPECS[@]}"; do
            if [[ "$spec" == "$name:$mode" ]]; then
                skip=1
                break
            fi
        done
        [[ $skip -eq 1 ]] && continue
        if [[ "$mode" == "asan" ]]; then
            ASAN_OPTIONS=detect_stack_use_after_return=1 "$TMP/${name}_${mode}_fix"
        else
            "$TMP/${name}_${mode}_fix"
        fi
    done
done

if [[ $failures -ne 0 ]]; then
    echo "WARNING: $failures original repro test(s) did not fail on this run"
fi
echo "ALL FIXED TESTS PASSED"
