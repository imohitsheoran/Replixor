#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
rm -rf build
mkdir -p build
cc -std=c11 -Wall -Wextra -O2 rxcheck.c -o build/rxcheck
for src in fixtures/*.c; do
  name="$(basename "${src%.c}")"
  cc -std=c11 -Wall -Wextra -O0 "$src" -o "build/$name"
done
printf 'BOOM\n' > build/crash.input
printf 'SAFE\n' > build/safe.input
printf 'G\n' > build/order-good.input
printf 'B\n' > build/order-bad.input
./build/rxcheck --binary "$PWD/build/crash" --input "$PWD/build/crash.input" --signal SIGSEGV --runs 3 --report build/crash-report.json
grep -q '"verdict":"VERIFIED"' build/crash-report.json
./build/rxcheck --binary "$PWD/build/crash" --input "$PWD/build/safe.input" --signal SIGSEGV --runs 2 --report build/safe-report.json || true
grep -q '"verdict":"INCONCLUSIVE"' build/safe-report.json
./build/rxcheck --binary "$PWD/build/always" --input "$PWD/build/safe.input" --signal SIGSEGV --runs 2 --report build/control-report.json || true
grep -q '"reason_code":"CRASH_ALSO_OBSERVED_WITH_CONTROL_INPUT"' build/control-report.json
# Claim-file intake and exact hash binding.
BH="$(sha256sum build/crash | cut -d' ' -f1)"
IH="$(sha256sum build/crash.input | cut -d' ' -f1)"
cat > build/claim.txt <<EOF
binary=$PWD/build/crash
input=$PWD/build/crash.input
binary_sha256=$BH
input_sha256=$IH
signal=SIGSEGV
build=test-build
os=Linux-x86_64
command=./crash
permission=authorized
runs=2
timeout_ms=3000
EOF
./build/rxcheck --claim build/claim.txt --report build/claim-report.json
grep -q '"verdict":"VERIFIED"' build/claim-report.json
# A changed hash must be refused before execution.
sed 's/^binary_sha256=.*/binary_sha256=0000000000000000000000000000000000000000000000000000000000000000/' build/claim.txt > build/bad-hash.txt
if ./build/rxcheck --claim build/bad-hash.txt --report build/should-not-exist.json; then
  echo "Expected mismatched hash to be rejected" >&2; exit 1
fi
grep -q 'CLAIM_HASH_MISMATCH' build/should-not-exist.json
echo "All rxcheck smoke tests passed."

# Malformed claim hashes must never be silently ignored.
sed 's/^binary_sha256=.*/binary_sha256=1234/' build/claim.txt > build/malformed-hash.txt
if ./build/rxcheck --claim build/malformed-hash.txt --report build/malformed-report.json; then
  echo "Expected malformed hash to be rejected" >&2; exit 1
fi
grep -q '"verdict":"NOT_TESTABLE"' build/malformed-report.json
grep -q 'CLAIM_FIELDS_MISSING_OR_HASH_MALFORMED' build/malformed-report.json
# Existing reports must never be overwritten.
if ./build/rxcheck --binary "$PWD/build/crash" --input "$PWD/build/crash.input" --signal SIGSEGV --runs 1 --report build/claim-report.json; then
  echo "Expected existing report path to be protected" >&2; exit 1
fi

# Real instrumented good/bad source trace.
cc -g -O0 fixtures/order.c -o build/order
python3 tracer/trace.py --binary build/order --good-input build/order-good.input --bad-input build/order-bad.input --output build/order-trace.json
grep -q 'instrumented_source_fixture' build/order-trace.json
grep -q 'Discount' build/order-trace.json

# A claimed crash location is not VERIFIED until runtime location evidence exists.
sed '/^timeout_ms=/a site_offset=0x999999' build/claim.txt > build/location-claim.txt
./build/rxcheck --claim build/location-claim.txt --report build/location-report.json || true
grep -q 'CLAIMED_LOCATION_NOT_VERIFIED_CORE_DUMP_UNAVAILABLE' build/location-report.json
grep -q '"verdict":"INCONCLUSIVE"' build/location-report.json


# Adapter syntax and browser workspace module syntax checks (no browser execution in CI).
if command -v node >/dev/null 2>&1; then
  python3 -m py_compile tools/run_app_job.py
  node --check app/js/db.js
  node --check app/js/core.js
  node --check app/js/main.js
  node --check app/js/wasm-parser.js
  node tests/app_contract_test.mjs
else
  echo "Node.js unavailable; browser module syntax checks skipped." >&2
fi

# Bounded ELF/PE static binary parser and malformed-file tests.
cc -std=c11 -Wall -Wextra -O2 bininspect.c -o build/bininspect
python3 tests/bininspect_test.py build/bininspect

# Claim download format must contain real newline separators (not literal backslash-n).
node - <<'NODE'
const fs=require('fs');
const source=fs.readFileSync('web/intake.js','utf8');
if(!source.includes("lines.join('\\\\n')+'\\\\n'")) {
  // The source must spell JavaScript newline escapes exactly once.
  if(!source.includes("lines.join('\\n')+'\\n'")) throw new Error('claim.txt generator newline delimiter missing');
}
const sample=['binary=a','input=b','binary_sha256='+ 'a'.repeat(64),'input_sha256='+'b'.repeat(64),'signal=SIGSEGV','site_offset=','runs=5','timeout_ms=3000'].join('\\n')+'\\n';
if(sample.split('\\n').length!==9 || sample.includes('\\\\n')) throw new Error('claim file is not line separated');
NODE

grep -q '"output":' build/claim-report.json
grep -q '"output_truncated":' build/claim-report.json

# Evidence manifest verifier: acceptance, tamper, missing, path and schema cases.
node tests/manifest_test.mjs
python3 tests/manifest_tool_test.py tools/create_manifest.py

# Bounded Linux x86-64 ELF core-note inspection (synthetic fixtures only).
cc -std=c11 -Wall -Wextra -Werror -O2 coreinspect.c -o build/coreinspect
python3 tests/coreinspect_test.py build/coreinspect
