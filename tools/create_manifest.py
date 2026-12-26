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

def build(root):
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
    return {"schema_version": "1.0", "artifacts": artifacts}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", help="Evidence bundle directory")
    parser.add_argument("--output", default=None, help="Manifest output path (default: folder/manifest.json)")
    args = parser.parse_args()
    try:
        root = Path(args.folder)
        manifest = build(root)
        output = Path(args.output) if args.output else root / "manifest.json"
        output.write_text(json.dumps(manifest, indent=2) + "\\n", encoding="utf-8")
        print("Wrote %s with %d artifacts" % (output, len(manifest["artifacts"])))
    except (OSError, ValueError) as exc:
        print("manifest error: %s" % exc, file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
