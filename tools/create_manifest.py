#!/usr/bin/env python3
"""Create a deterministic SHA-256 manifest for a REPLIXOR evidence folder."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def build(root, binding=None):
    root = Path(root).resolve(strict=True)
    if not root.is_dir():
        raise ValueError("Evidence path must be a directory")
    artifacts = []
    for path in sorted(root.rglob("*")):
        if path.name == "manifest.json":
            continue
        if path.is_symlink():
            raise ValueError("Symlinks are not allowed: " + str(path.relative_to(root)))
        if not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        if not rel or rel.startswith("/") or ".." in Path(rel).parts or "\\" in rel or ":" in rel:
            raise ValueError("Unsafe artifact path: " + rel)
        artifacts.append({"path": rel, "size_bytes": path.stat().st_size, "sha256": digest(path)})
    if not artifacts:
        raise ValueError("Evidence folder contains no files")
    result = {"schema_version": "1.0", "artifacts": artifacts}
    if binding:
        required = ("investigation_id", "binary", "input")
        if any(not binding.get(key) for key in required):
            raise ValueError("Binding requires investigation_id, binary and input relative paths")
        by_path = {item["path"]: item for item in artifacts}
        for key in ("binary", "input"):
            rel = Path(binding[key]).as_posix()
            if rel not in by_path:
                raise ValueError("Required %s file is not included in the bundle: %s" % (key, rel))
        result["binding"] = {
            "investigation_id": binding["investigation_id"],
            "binary_sha256": by_path[Path(binding["binary"]).as_posix()]["sha256"],
            "input_sha256": by_path[Path(binding["input"]).as_posix()]["sha256"],
        }
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", help="Evidence bundle directory")
    parser.add_argument("--output", default=None, help="Manifest output path (default: folder/manifest.json)")
    parser.add_argument("--investigation-id", default=None, help="Investigation ID for a case-bound bundle")
    parser.add_argument("--binary", default=None, help="Binary artifact path relative to bundle folder")
    parser.add_argument("--input", default=None, help="Input artifact path relative to bundle folder")
    args = parser.parse_args()
    try:
        root = Path(args.folder)
        binding_values = (args.investigation_id, args.binary, args.input)
        if any(binding_values) and not all(binding_values):
            raise ValueError("--investigation-id, --binary and --input must be supplied together")
        binding = None if not any(binding_values) else {"investigation_id": args.investigation_id, "binary": args.binary, "input": args.input}
        manifest = build(root, binding)
        output = Path(args.output) if args.output else root / "manifest.json"
        output.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print("Wrote %s with %d artifacts" % (output, len(manifest["artifacts"])))
    except (OSError, ValueError) as exc:
        print("manifest error: %s" % exc, file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
