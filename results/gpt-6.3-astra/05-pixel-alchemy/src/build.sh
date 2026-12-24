#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=cells.wasm
trap 'rm -f "$tmp"' EXIT
clang --target=wasm32 -O3 -nostdlib -fno-builtin -Wl,--no-entry -Wl,--export-all -Wl,--strip-all -o "$tmp" cells.c
{
  printf "const core = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob('"
  base64 < "$tmp" | tr -d '\r\n'
  printf "'), c=>c.charCodeAt(0)))).exports;\n"
} > core.js
