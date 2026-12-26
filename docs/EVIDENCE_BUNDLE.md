# REPLIXOR Evidence Bundle Format

The browser verifier checks file integrity only. It does not attest who ran a process, whether a worker was isolated, or whether a claim about root cause is true.

## Folder layout

Create a folder containing the evidence files, for example:

```text
evidence/
  run.json
  stdout.txt
  stderr.txt
  binary.sha256
  manifest.json
```

Generate `manifest.json` with the standard-library helper:

```sh
python3 tools/create_manifest.py ./evidence
```

The manifest contains a `schema_version` and a non-empty `artifacts` array. Each artifact has a safe relative `path`, exact `size_bytes`, and lowercase SHA-256 digest. The manifest does not hash itself.

## Import and verify

1. Open the Investigation Workspace and select the investigation.
2. In Evidence records, choose the evidence folder.
3. Select Verify selected case.
4. Interpret the result:
   - `ACCEPT`: every listed file is present and matches its declared size and SHA-256.
   - `REJECT`: a hash/size mismatch, unsafe/duplicate path, malformed metadata, or empty artifact list was found.
   - `INCONCLUSIVE`: the manifest is unsupported/incomplete or a listed file is missing.

Only manifest-listed files are covered. Extra unlisted files are ignored. Keep worker identity, source-tree hash, orchestrator nonce, trusted baseline, execution isolation proof and run attestation as separate requirements before treating execution evidence as trustworthy. Do not interpret `ACCEPT` as test PASS or root-cause verification.
