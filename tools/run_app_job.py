#!/usr/bin/env python3
"""Execute an exported REPLIXOR app job through rxcheck after local hash checks.

This is a format adapter, not a sandbox or a signed worker. Run only approved
fixtures in a disposable environment. The resulting rxcheck JSON is imported
as unauthenticated external evidence by the browser app.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("job", type=Path, help="JSON exported by app/ job handoff")
    parser.add_argument("--binary", required=True, type=Path, help="Local approved binary fixture")
    parser.add_argument("--input", required=True, type=Path, help="Local input file")
    parser.add_argument("--rxcheck", type=Path, default=Path("./build/rxcheck"))
    parser.add_argument("--report", type=Path, default=Path("rxcheck-report.json"))
    args = parser.parse_args()
    try:
        job = json.loads(args.job.read_text(encoding="utf-8"))
        if job.get("schema_version") != "1.0" or not job.get("job_id"):
            raise ValueError("Unsupported or incomplete REPLIXOR job schema")
        if job.get("execution_policy", {}).get("allow_list_only") is not True:
            raise ValueError("Job does not authorize allow-listed fixture execution")
        if str(job.get("target", {}).get("os", "")).lower() != "linux":
            raise ValueError("rxcheck adapter supports Linux jobs only")
        binding = job.get("binding") or {}
        binary_hash, input_hash = sha256(args.binary), sha256(args.input)
        if binary_hash != binding.get("binary_sha256"):
            raise ValueError("Binary SHA-256 does not match exported job")
        if input_hash != binding.get("input_sha256"):
            raise ValueError("Input SHA-256 does not match exported job")
        claim = job.get("claim") or {}
        expected_signal = str(claim.get("expected_signal") or "").strip()
        if expected_signal not in {"SIGSEGV", "SIGABRT", "SIGBUS", "SIGFPE", "SIGILL", "SIGTERM", "SIGKILL"}:
            raise ValueError("Job is missing a supported expected crash signal")
        config = job.get("configuration") or {}
        runs = int(config.get("repeat_count", 3))
        timeout = int(config.get("timeout_ms", 3000))
        if not 1 <= runs <= 50 or not 100 <= timeout <= 600000:
            raise ValueError("Job run count or timeout is outside rxcheck limits")
        claim_lines = [
            "binary=" + str(args.binary.resolve()),
            "input=" + str(args.input.resolve()),
            "binary_sha256=" + binary_hash,
            "input_sha256=" + input_hash,
            "signal=" + expected_signal,
            "build=" + str(job.get("claim", {}).get("build_id") or job.get("job_id")),
            "os=Linux-x86_64",
            "command=" + str(job.get("claim", {}).get("command") or args.binary.name),
            "permission=authorized",
            "site_offset=" + str(job.get("claim", {}).get("location") or ""),
            "runs=" + str(runs),
            "timeout_ms=" + str(timeout),
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".claim", delete=False) as claim_file:
            claim_file.write("\\n".join(claim_lines) + "\\n")
            claim_path = Path(claim_file.name)
        try:
            command = [str(args.rxcheck), "--claim", str(claim_path),
                       "--report", str(args.report)]
            print("Job:", job["job_id"])
            print("Binary and input hashes match. Expected signal and location came from the exported claim.")
            return subprocess.run(command, check=False).returncode
        finally:
            claim_path.unlink(missing_ok=True)
    except (OSError, ValueError, TypeError, json.JSONDecodeError) as exc:
        print("JOB_NOT_TESTABLE:", exc, file=sys.stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
