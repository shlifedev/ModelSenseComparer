#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ ! -x "$DIR/bin/solver" ]; then
    "$DIR/build.sh"
fi
if [ "$#" -lt 3 ]; then
    echo "Usage: $0 <instance.json> <solution.json> <time_limit_sec> [extra flags...]" >&2
    exit 1
fi
INPUT="$1"
OUTPUT="$2"
TL="$3"
shift 3
exec "$DIR/bin/solver" "$INPUT" "$OUTPUT" "$TL" "$@"
