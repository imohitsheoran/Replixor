#!/usr/bin/env python3
import hashlib, json, os, subprocess, sys, tempfile
from pathlib import Path
tool=sys.argv[1]
with tempfile.TemporaryDirectory() as td:
    root=Path(td)/"bundle"; (root/"logs").mkdir(parents=True)
    data=b"sample evidence\\n"; (root/"logs"/"run.txt").write_bytes(data)
    result=subprocess.run([sys.executable,tool,str(root)],text=True,capture_output=True)
    assert result.returncode==0,(result.stdout,result.stderr)
    manifest=json.loads((root/"manifest.json").read_text())
    assert manifest["schema_version"]=="1.0"
    assert manifest["artifacts"]==[{"path":"logs/run.txt","size_bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}]
    # Re-running is stable: manifest itself is excluded from the artifact list.
    subprocess.check_call([sys.executable,tool,str(root)],stdout=subprocess.DEVNULL)
    again=json.loads((root/"manifest.json").read_text())
    assert again==manifest
    empty=Path(td)/"empty"; empty.mkdir()
    bad=subprocess.run([sys.executable,tool,str(empty)],text=True,capture_output=True)
    assert bad.returncode!=0
print("Evidence manifest generator tests passed.")
