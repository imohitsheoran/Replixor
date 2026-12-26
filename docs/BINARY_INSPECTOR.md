# REPLIXOR Binary Inspector

Read-only C parser for ELF32/ELF64 and PE32/PE32+ headers. It does not execute binaries, disassemble code, infer program behaviour, or establish root cause.

Build: `cc -std=c11 -Wall -Wextra -O2 bininspect.c -o bininspect`

Run: `./bininspect ./program`

Output schema: `replixor.binary-inspection.v1`. ELF includes class, byte order, type, machine, entry, and bounded program-header facts. PE includes PE32/PE32+ format, machine, entry RVA and section metadata. Malformed/truncated ranges return NOT_TESTABLE with a reason code. This is structural static inspection only; no DWARF, disassembly, stack unwind, runtime address mapping or semantic analysis.

Test: `python3 tests/bininspect_test.py ./bininspect`
