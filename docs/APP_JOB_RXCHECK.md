# App job to rxcheck adapter

The browser workspace exports a JSON job. The native `rxcheck` CLI accepts explicit binary/input paths and a declared expected signal, so use this adapter to bridge the formats:

```sh
python3 tools/run_app_job.py replixor-job.json \
  --binary ./approved-fixtures/crash \
  --input ./approved-fixtures/crash.input \
  --signal SIGSEGV \
  --rxcheck ./build/rxcheck \
  --report ./rxcheck-report.json
```

The adapter checks the binary and input SHA-256 values against the exported job before invoking rxcheck. It supports Linux jobs only and uses the job's repeat count and timeout. The expected signal is supplied by the operator because the app job does not assert one.

This is a format adapter, not a sandbox, worker signature, or trusted attestation. Execute only allow-listed fixtures in a disposable environment. The report imported into the browser remains unauthenticated external evidence; it does not make the crash claim VERIFIED.
