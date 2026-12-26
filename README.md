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
- Core dump parsing and crash instruction-location extraction are not yet integrated; claimed locations cannot receive VERIFIED.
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
