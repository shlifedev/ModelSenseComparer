#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p bin
clang++ -O3 -march=native -DNDEBUG -std=c++20 -pthread -Wall -Wextra src/solver.cpp -o bin/solver
