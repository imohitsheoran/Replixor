# REPLIXOR Binary Pipeline Worker

## Runtime
The worker polls the atomic claim_replixor_elf_job RPC using a service-role credential. The RPC leases one job with FOR UPDATE SKIP LOCKED and changes its status to decoding. It only processes validated ELF64 little-endian x86-64 jobs. Other formats are intake-validated but not instruction-decoded by this worker.

## Deploy on a trusted Linux host
1. Install Docker Engine and Compose.
2. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the host secret manager. Never commit credentials.
3. From this directory run: docker compose -f compose.yaml up -d --build.
4. Monitor with: docker compose -f compose.yaml logs -f.

The container drops Linux capabilities, uses a non-root UID, read-only root filesystem and no-exec temporary filesystem. Treat uploads as hostile. Deploy on an isolated worker host with outbound access restricted to the Supabase project.

## What it does
- Atomically claims eligible jobs.
- Downloads private binaries and computes SHA-256.
- Reuses prior function fact artifacts on exact SHA-256 matches.
- Uses GNU objdump symbol table and x86-64 disassembly to create per-function JSON facts.
- Records raw bytes, addresses, mnemonic, operands, direct call targets and decode gaps.
- Uploads facts to private storage and registers rows in binary_function_facts.

## Limitations
- Requires GNU binutils objdump; it is not the standalone C decoder.
- Function boundaries rely on available function symbols and next-symbol boundaries. Stripped binaries with no function symbols are marked partial; it does not invent names or recover every function.
- objdump output is not proof every byte is code. Gaps are explicit.
- Supports only Linux ELF64 x86-64. PE, Mach-O, WASM, ELF32, core dumps and minidumps receive intake validation only.
- Run GitHub Actions and a real isolated-host acceptance test before production use.
