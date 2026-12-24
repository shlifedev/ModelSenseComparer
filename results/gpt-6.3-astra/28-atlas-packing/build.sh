#!/bin/sh
set -eu
cd "$(dirname "$0")"
binary="./atlas.$$"
trap 'rm -f "$binary"' EXIT
"${CXX:-c++}" -std=c++17 -O3 -pthread -DNDEBUG solver.cpp -o "$binary"
mv -f "$binary" atlas
# Check that the new executable can parse an instance and write a layout.
check=$(unset ATLAS_TRACE; ./atlas /dev/stdin /dev/stdout 0 2>/dev/null <<'JSON'
{"width":1,"sprites":[{"id":7,"rows":["#"]}]}
JSON
)
test "$check" = '{"placements":[{"id":7,"x":0,"y":0,"rot":0}]}'
