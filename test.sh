#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
mkdir -p build
cc -std=c11 -Wall -Wextra -O2 rxcheck.c -o build/rxcheck
for src in fixtures/*.c; do
  name="$(basename "${src%.c}")"
  cc -std=c11 -Wall -Wextra -O0 "$src" -o "build/$name"
done
printf 'BOOM\n' > build/crash.input
printf 'SAFE\n' > build/safe.input
./build/rxcheck --binary "$PWD/build/crash" --input "$PWD/build/crash.input" --signal SIGSEGV --runs 3 --report build/crash-report.json
grep -q '"verdict":"VERIFIED"' build/crash-report.json
./build/rxcheck --binary "$PWD/build/crash" --input "$PWD/build/safe.input" --signal SIGSEGV --runs 2 --report build/safe-report.json || true
grep -q '"verdict":"INCONCLUSIVE"' build/safe-report.json
./build/rxcheck --binary "$PWD/build/always" --input "$PWD/build/safe.input" --signal SIGSEGV --runs 2 --report build/control-report.json || true
grep -q '"reason_code":"CRASH_ALSO_OBSERVED_WITH_CONTROL_INPUT"' build/control-report.json
echo "All rxcheck smoke tests passed."
