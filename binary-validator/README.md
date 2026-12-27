# REPLIXOR Universal Binary Validator

The C99 prototype at `binary_validator.c` identifies and performs bounded header checks for ELF, PE (MZ/PE), standalone COFF objects, thin and FAT Mach-O, WebAssembly modules, and Windows minidumps. Minidump validation checks the stream directory and each stream's file bounds; COFF validation checks section, relocation, line-number, symbol and string-table bounds.

Build with `cc -std=c99 -O2 -Wall -Wextra -Werror binary_validator.c -o replixor-binary-validator`.

Run `./replixor-binary-validator path/to/file`. It emits a JSON summary. Exit 0 means the implemented header checks passed; exit 2 means rejected. Other exit codes represent usage or I/O failures.

**Important limitation:** `valid_header` is not a complete structural validation or safety verdict. This first prototype does not yet validate every ELF table/segment, PE section and data directory, Mach-O load command, FAT slice bounds, WASM section structure, or minidump stream directory. This remains bounded structural validation, not a full semantic validator: format-specific optional structures, signatures, debug metadata and every cross-reference are not exhaustively verified. ELF core files are classified as core dumps; Windows minidumps are classified separately. No file is executed. Production use requires deeper format-specific validators and malformed-file fuzz testing.