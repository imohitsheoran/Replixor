# Linux ELF Core Inspector

`coreinspect.c` is a read-only, bounded parser for Linux x86-64 ELF core files. It walks PT_NOTE records and extracts the NT_PRSTATUS signal, PID and saved RIP (instruction pointer). It does not execute the core or target program.

Build:
```sh
cc -std=c11 -Wall -Wextra -Werror -O2 coreinspect.c -o coreinspect
./coreinspect core.dump
python3 tests/coreinspect_test.py ./coreinspect
```

Output schema: `replixor.core-inspection.v1`. Malformed inputs return `NOT_TESTABLE` with a reason code.

**Evidence boundary:** RIP is the saved instruction pointer in one NT_PRSTATUS register snapshot. It is not automatically a faulting instruction, source line, causal explanation, or root-cause proof. This initial parser supports little-endian ELF64 x86-64 core files only. It does not parse NT_SIGINFO, mappings, threads beyond the first NT_PRSTATUS note, auxiliary vectors, or debug information. Do not treat an untrusted core file as safe; parsing is read-only but not a formal sandbox.
