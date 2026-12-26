# REPLIXOR

Beyond Failure. Into Evidence.

## Prototype scope

The first release is a narrow local Linux x86-64 ELF crash-claim checker. It records artifact hashes, repeats a supplied input, performs empty/zero-byte control runs, and writes a JSON report. The deterministic C checker alone issues verdicts. The browser only prepares claims and displays imported files.

## Build (Linux)

Requirements: GCC or Clang, POSIX/Linux, and sha256sum.

    cc -std=c11 -Wall -Wextra -O2 rxcheck.c -o rxcheck

## Run

    cc -g -O0 fixtures/crash.c -o crash
    printf 'BOOM\n' > crash.input
    ./rxcheck --binary "$PWD/crash" --input "$PWD/crash.input" --signal SIGSEGV --runs 5 --report report.json

Options:
- --binary PATH: executable under test.
- --input FILE: bytes supplied on standard input.
- --signal NAME: expected signal (e.g. SIGSEGV). Required for VERIFIED.
- --runs N: repeat count, 1–50; default 5.
- --timeout-ms N: per-run timeout; default 3000.
- --report PATH: JSON output; default report.json.

## Verdicts

- VERIFIED: all declared runs observed the expected signal consistently, and empty/one-zero-byte controls did not reproduce that signal. Applies only to the declared input and conditions.
- INCONCLUSIVE: execution occurred but did not establish the claim (missing crash, mismatch, instability, or control crash).
- NOT_TESTABLE: a required claim field is missing.

A matching signal is not proof of root cause.

## Safety boundary

There is no secure sandbox. Only execute programs you own or are explicitly authorized to run, on a disposable development machine. The child runs with the same user permissions as rxcheck. Timeout is not a security boundary. Do not run customer binaries or untrusted programs.

## Current additional capabilities

- `tracer/trace.py` creates source-instrumented good/bad traces for the demonstration `fixtures/order.c` only. It is not a general-purpose GDB tracer.
- The visualizer imports `replixor.trace.v1` JSON and escapes imported labels before rendering.
- Fix check compares two imported `replixor.report.v1` files; it does not execute the candidate build.
- Report screen can export an imported report as standalone HTML.
- Existing report paths are opened exclusively; rxcheck refuses to overwrite them.
- A claimed crash location is forced to `INCONCLUSIVE` until runtime location evidence is implemented.

## Known limitations

- Linux/POSIX only; target is Linux x86-64 ELF.
- No disposable VM, network isolation, or hostile-binary containment. Do not run unknown/customer binaries.
- `coreinspect.c` now reads Linux x86-64 ELF core PT_NOTE / NT_PRSTATUS records and reports the saved signal, PID and RIP. This is a standalone parser; it is not yet bound into rxcheck verdicts or the evidence bundle. RIP alone does not establish a faulting source line or root cause.
- No argv or environment-variable support.
- Hashing depends on the sha256sum utility.
- Empty and zero-byte controls are basic checks, not exhaustive input minimization.
- The separate value-flow visualizer displays source/debug traces only and cannot change a verdict.
- JSON schema is an early prototype and may evolve.

## Product workflow

1. Intake: claim, binary, input, build ID, run command, expected signal/location, OS, and permission.
2. Check: validate required details and hash files.
3. Execute: repeat the supplied input.
4. Compare: compare signal and, in a future iteration, crash location.
5. Control: run empty and zero-filled inputs.
6. Verdict: deterministic C rules.
7. Report: preserve report JSON and limitations.

Future AI may suggest questions or experiments, but must never write evidence or issue verdicts. A future execution VM must not write directly to the evidence store. Old reports must never be silently overwritten.


## Demonstration trace

Build the instrumented order fixture and generate real good/bad source traces:

    cc -g -O0 fixtures/order.c -o build/order
    printf 'G\\n' > build/good.input
    printf 'B\\n' > build/bad.input
    python3 tracer/trace.py --binary build/order --good-input build/good.input --bad-input build/bad.input --output trace.json

Import `trace.json` in `visualizer.html`. The trace is source instrumentation from the demonstration fixture, not a general binary trace.


## Local-first investigation workspace (new foundation)

Open [app/index.html](app/index.html) or visit the deployed [Investigation Workspace](https://imohitsheoran.github.io/Replixor/app/). This workspace adds browser-local project and investigation records (IndexedDB), binary/input hashing, initial signature detection, a job handoff JSON, worker-result binding checks, and explicit evidence/claim limitations.

### Current status and boundaries

- The workspace stores projects, investigations, artifacts, parser facts, jobs, runs and verification records in IndexedDB.
- Intake stores the selected binary as a Blob locally and records its SHA-256. The browser-side detector initially identifies file signatures. The C ELF/PE structural parser is compiled to WebAssembly by the Pages deployment workflow and exposed through the workspace parser control; CI validates the module syntax and native parser tests, but full real-browser end-to-end verification remains open.
- Job export is a handoff manifest. It does not launch a native process.
- Result import checks schema, job ID and binary/input/config hash bindings.
- The current evidence action deliberately returns INCONCLUSIVE until a complete manifest-backed evidence bundle is available. It does not manufacture ACCEPT.
- The native C runner remains restricted to reviewed demo fixtures. Do not execute arbitrary uploaded/customer binaries.
- The full P0/P1 completion gate remains open: full C/WASM parser, native worker job contract integration, complete portable bundle verifier, complete replay/comparison, UI persistence/export-restore tests and end-to-end acceptance suite.

The older `web/` page remains the rxcheck claim-preparation/report-import interface. The new `app/` path is the local-first workspace foundation; it must not be described as a completed full investigation engine yet.


## Static binary structure parser (new)

A standalone, read-only C parser now handles bounded ELF32/ELF64 and PE32/PE32+ header inspection:

```sh
cc -std=c11 -Wall -Wextra -O2 bininspect.c -o bininspect
./bininspect ./program
python3 tests/bininspect_test.py ./bininspect
```

It validates ELF identification/header and program/section table ranges, checks ELF segment file ranges, and validates PE signatures, optional-header class, section table and raw section ranges. Output uses `replixor.binary-inspection.v1`; malformed inputs return `NOT_TESTABLE` with a reason code. This parser reports structure only: it does not disassemble, infer behaviour, locate a crash, or establish root cause. The Pages workflow compiles this parser to WebAssembly for the browser workspace. Native C parser tests run in CI; browser runtime testing is still required.


## Linux x86-64 core dump inspector (new)

`coreinspect.c` reads bounded ELF64 core `PT_NOTE` records and extracts the first `NT_PRSTATUS` saved signal, PID and RIP. Build with `cc -std=c11 -Wall -Wextra -Werror -O2 coreinspect.c -o coreinspect`; run `./coreinspect core.dump`. Synthetic valid, truncated and unknown-file tests run from `tests/coreinspect_test.py` in CI. This is read-only structural evidence, not a root-cause analyzer; it currently supports little-endian Linux x86-64 ELF core files only. See [docs/CORE_INSPECTOR.md](docs/CORE_INSPECTOR.md).


## Browser investigation workspace

Open [the REPLIXOR workspace](https://imohitsheoran.github.io/Replixor/app/) on a modern browser. It is a local-first prototype: projects, investigations, artifact metadata and uploaded file Blobs are stored in IndexedDB in that browser.

The workspace currently demonstrates:
- Binary and optional input intake with SHA-256 binding and signature-level format detection.
- Local C/WASM structural inspection for supported ELF and PE formats.
- Explicit job-manifest export and validated import of a separate Linux worker result.
- Five deterministic prototype roles (two testers, two analyzers and one evidence verifier). These are rule-based workflow actors, not live LLM agents.
- Evidence-bundle manifest checks for safe paths, file presence, sizes and SHA-256 integrity.
- An investigation visualizer showing saved artifacts, parser facts, imported runs and verifier events.
- JSON investigation report export. Raw binary/input Blob bytes are intentionally excluded from the report.

## Environment and execution boundary

The selected OS and architecture are investigation metadata only. The browser does not provision a VM, container or faithful copy of a company's development environment. The current native worker is Linux/POSIX-specific; Windows is static-analysis-only in this prototype. GitHub Pages cannot execute uploaded native binaries. The worker handoff is explicit and limited to allow-listed demonstration fixtures.

## Assurance interpretation

A verifier `ACCEPT` means only that all manifest-listed evidence files were present and matched their declared sizes and SHA-256 hashes. It does not prove that a worker was isolated, that a test passed, that an environment was faithfully reproduced, or that a root-cause claim is true. Test status and evidence integrity must remain separate.
