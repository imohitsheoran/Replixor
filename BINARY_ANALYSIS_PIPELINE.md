# REPLIXOR Binary Upload and Instruction Facts Pipeline

Research update: 27 December 2026. This pipeline extends the existing binary-structure parser and preserves the proof-first rule: collection and decoding produce facts; later stages interpret them.

## Scope for this stage
- One binary per investigation job.
- Private object storage; upload limit configured as 200 MiB.
- Browser checks only the four ELF magic bytes to reject obvious non-ELF files early.
- Backend validation must accept ELF64, little-endian x86-64 only. PE, ELF32, Mach-O, wrong-endian and other architectures must be rejected before a decoder job is created.
- No binary execution, emulation, crash reproduction, CFG construction, decompilation, or root-cause inference in this stage.
- Optional crash input and expected signal are metadata only. Supported signals: SIGSEGV, SIGABRT, SIGBUS, SIGFPE, SIGILL, SIGTERM, SIGKILL, UNKNOWN.

## Pipeline
1. Upload the file into private bucket `replixor-binaries`.
2. Insert one `binary_analysis_jobs` row with status `queued`.
3. A backend worker validates ELF class, endianness and machine architecture. Unsupported files are marked rejected with a reason.
4. Discover function ranges from symbol and section tables. For stripped files, use address-based names; never invent symbols.
5. Decode each function independently, one instruction at a time. Record address, raw bytes, mnemonic and operands. Record direct call targets. Unknown byte sequences become explicit unreadable ranges; continue with the next function.
6. Persist each function's JSON facts separately in private bucket `replixor-facts`, and register it in `binary_function_facts`.
7. Only after facts are persisted may a presentation/interpretation stage read them.

## Facts file shape
```json
{
  "function": "apply_discount",
  "address": "0x401120",
  "size_bytes": 48,
  "instructions": [
    {"address":"0x401120","bytes":"55","mnemonic":"push","operands":"rbp"}
  ],
  "calls": ["0x401180"],
  "status": "complete"
}
```

For stripped binaries, `function` may be the address string. A function with a bad byte sequence must use `partial` or `unreadable` status and include unreadable ranges; it must not disappear silently.

## Current implementation status
- [x] Private 200 MiB binary storage bucket created.
- [x] Project-scoped RLS for owner/member uploads and reads.
- [x] Upload screen added to Investigation workspace.
- [x] Browser-side ELF magic precheck only.
- [x] Job row created after successful private upload; failed row insert triggers storage cleanup.
- [x] Expected signal and optional crash input stored with job.
- [x] Per-function facts registry table and private facts bucket created.
- [x] C intake validator prototype for ELF, PE, COFF, Mach-O thin/FAT, WASM and Windows minidump (bounded structural checks only).
- [ ] Backend validator execution and persisted validation report.
- [ ] Function/symbol/section extraction.
- [ ] x86-64 instruction decoder.
- [ ] Per-function JSON facts writer and unreadable-range handling.
- [ ] SHA-256 cache lookup and same-binary reuse.
- [x] Parallel function-task queue schema with leased claims (`SKIP LOCKED`) and worker-owned completion.
- [x] REPLIXOR Credits account, immutable ledger, per-job reservation, idempotent settlement, and service-role grant RPCs.
- [ ] Credit pricing/rates and user-facing purchase/top-up flow (deferred until benchmark data exists).
- [ ] Worker deployment and end-to-end acceptance tests.
- [ ] Automated regression fixtures and sanitizer run for every supported format.
- [ ] Acceptance tests with known ELF64, stripped ELF64, PE, ELF32, malformed/packed bytes and duplicate upload.

## Important operational note
The current upload endpoint creates a queued job. It does not yet process that job. The database now contains a leased parallel function-task queue and a credit reservation/settlement foundation, but no function tasks are populated until the ELF function extractor exists. The decoder worker must be implemented, deployed and tested before the UI can truthfully show decoded functions or mark a job complete. Credit amounts are not priced or granted automatically yet; reserve/settle RPCs require an authenticated job owner, and administrative grants require service_role. Supabase project-wide upload limits may also cap uploads below the bucket's 200 MiB setting; verify the global Storage limit in project settings before relying on files above the current project cap.

## Universal format validation expansion

The original ELF64/x86-64 decoder scope is now a downstream capability, not the universal intake restriction. Intake identifies format first and routes to a format-specific validator:
- ELF (including ET_CORE), PE/COFF (including standalone COFF objects), Mach-O thin/FAT, WebAssembly, Windows minidump.
- Browser upload precheck recognizes known signatures only; the backend must perform authoritative structural validation.
- Unknown signatures are rejected. A recognized signature is not proof of structural validity or safety.
- The C99 validator is in `binary-validator/binary_validator.c`; it performs bounded structural checks on major headers/tables, COFF section metadata, minidump stream directories and FAT slice tables. It is still not a complete semantic validator or a safety verdict.
- Job rows now have detected format/kind/architecture/bitness/endianness, validation status, and a JSON validation report.

Format-specific instruction decoding remains separate: ELF x86-64, PE x86/x64/ARM64, Mach-O supported CPU families, and WASM need their own decoder/metadata adapters. Core dumps and minidumps are crash artifacts, not executable modules; their memory/module readers must be separate from executable instruction decoding.
