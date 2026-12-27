#!/usr/bin/env python3
"""REPLIXOR Linux ELF64/x86-64 facts worker. Requires binutils (objdump) and Supabase service credentials."""
import hashlib, json, os, re, subprocess, tempfile, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

URL=os.getenv("SUPABASE_URL","").rstrip("/")
KEY=os.getenv("SUPABASE_SERVICE_ROLE_KEY","")
POLL=float(os.getenv("POLL_SECONDS","5"))
MAX=int(os.getenv("MAX_BINARY_BYTES",str(200*1024*1024)))
HEAD={"apikey":KEY,"Authorization":"Bearer "+KEY}
INS=re.compile(r"^\s*([0-9a-f]+):\s*((?:[0-9a-f]{2}\s+)+)\s*([a-zA-Z][a-zA-Z0-9.]*)\s*(.*?)\s*$")
SYM=re.compile(r"^([0-9a-fA-F]+)\s+.*\s([.]?\w[\w.$@-]*)$")

def request(path, method="GET", body=None, extra=None):
    data=None if body is None else json.dumps(body).encode()
    h={**HEAD,"Content-Type":"application/json",**(extra or {})}
    req=urllib.request.Request(URL+path,data=data,headers=h,method=method)
    with urllib.request.urlopen(req,timeout=90) as r:
        raw=r.read()
        return json.loads(raw) if raw else None

def download(path, dest):
    q=urllib.parse.quote(path,safe="/")
    req=urllib.request.Request(URL+"/storage/v1/object/replixor-binaries/"+q,headers=HEAD)
    with urllib.request.urlopen(req,timeout=180) as r:
        data=r.read(MAX+1)
    if not data or len(data)>MAX: raise ValueError("binary_size_invalid")
    Path(dest).write_bytes(data)
    return hashlib.sha256(data).hexdigest()

def upload(path, data):
    q=urllib.parse.quote(path,safe="/")
    h={**HEAD,"Content-Type":"application/json","x-upsert":"false"}
    req=urllib.request.Request(URL+"/storage/v1/object/replixor-facts/"+q,data=data,headers=h,method="POST")
    with urllib.request.urlopen(req,timeout=90) as r: return r.status

def patch_job(job_id, values):
    request("/rest/v1/binary_analysis_jobs?id=eq."+urllib.parse.quote(job_id), "PATCH", values, {"Prefer":"return=minimal"})

def parse_symbols(binary):
    out=subprocess.run(["objdump","-t",binary],capture_output=True,text=True,timeout=120,check=True).stdout
    found={}
    for line in out.splitlines():
        m=SYM.match(line.strip())
        if not m: continue
        addr=int(m.group(1),16); name=m.group(2)
        # Keep only function symbols; objdump's symbol table line includes 'F' flag.
        if " F " in (" "+line+" ") and addr>0: found[addr]=name
    return sorted(found.items())

def decode_function(binary, start, end, name):
    if end<=start: return None
    cmd=["objdump","-d","--insn-width=16",f"--start-address={start}",f"--stop-address={end}",binary]
    out=subprocess.run(cmd,capture_output=True,text=True,timeout=120,check=True).stdout
    instructions=[]; calls=[]; unreadable=[]; expected=start
    for line in out.splitlines():
        m=INS.match(line)
        if not m: continue
        addr=int(m.group(1),16); raw=bytes.fromhex(m.group(2)); mnemonic=m.group(3); operands=m.group(4).strip()
        if addr>expected: unreadable.append({"start":hex(expected),"end":hex(addr),"reason":"objdump_gap"})
        instructions.append({"address":hex(addr),"bytes":raw.hex(),"mnemonic":mnemonic,"operands":operands})
        expected=addr+len(raw)
        if mnemonic.startswith("call"):
            target=re.search(r"(?:0x)?([0-9a-fA-F]+)",operands)
            if target and "*" not in operands: calls.append(hex(int(target.group(1),16)))
    if expected<end: unreadable.append({"start":hex(expected),"end":hex(end),"reason":"undecoded_tail"})
    status="complete" if instructions and not unreadable else ("partial" if instructions else "unreadable")
    return {"schema":"replixor.function-facts.v1","function":name,"address":hex(start),"size_bytes":end-start,"instructions":instructions,"calls":sorted(set(calls)),"status":status,"unreadable_ranges":unreadable}

def cached_facts(source_job, target_job):
    rows=request("/rest/v1/binary_function_facts?select=function_address,function_name,size_bytes,instruction_count,call_targets,facts_storage_path,decode_status,unreadable_ranges&job_id=eq."+urllib.parse.quote(source_job))
    copied=0
    for row in rows:
        q=urllib.parse.quote(row["facts_storage_path"],safe="/")
        req=urllib.request.Request(URL+"/storage/v1/object/replixor-facts/"+q,headers=HEAD)
        with urllib.request.urlopen(req,timeout=90) as r: payload=r.read(50*1024*1024+1)
        if len(payload)>50*1024*1024: raise ValueError("cached_fact_too_large")
        rel=target_job+"/"+row["function_address"].replace("0x","")+".json"
        upload(rel,payload)
        newrow={k:v for k,v in row.items() if k!="facts_storage_path"}
        newrow.update({"job_id":target_job,"facts_storage_path":rel})
        request("/rest/v1/binary_function_facts","POST",newrow,{"Prefer":"return=minimal"})
        copied+=1
    return copied

def process(job):
    jid=job["id"]
    patch_job(jid,{"status":"decoding"})
    with tempfile.TemporaryDirectory(prefix="replixor-") as td:
        binary=os.path.join(td,"input.bin"); sha=download(job["storage_path"],binary)
        prior=request("/rest/v1/binary_analysis_jobs?select=id,status&binary_sha256=eq."+sha+"&status=in.(complete,partial)&id=neq."+jid+"&limit=1")
        if prior:
            copied=cached_facts(prior[0]["id"],jid)
            patch_job(jid,{"binary_sha256":sha,"cache_source_job_id":prior[0]["id"],"status":"complete" if copied else "partial","validation_report":{"cache_hit":True,"source_job_id":prior[0]["id"],"function_facts_reused":copied}})
            return
        ident=subprocess.run(["objdump","-f",binary],capture_output=True,text=True,timeout=30)
        if ident.returncode or "elf64-x86-64" not in ident.stdout.lower():
            patch_job(jid,{"status":"rejected","validation_status":"unsupported","rejection_reason":"native_worker_supports_elf64_x86_64_only","binary_sha256":sha})
            return
        symbols=parse_symbols(binary)
        # Symbols provide exact function starts. Infer each end from the next function
        # boundary; unnamed/stripped ranges are intentionally not fabricated.
        if not symbols:
            patch_job(jid,{"status":"partial","binary_sha256":sha,"validation_report":{"reason":"no_function_symbols_found","decoder":"objdump"}})
            return
        size=os.path.getsize(binary); completed=0; partial=0
        for idx,(start,name) in enumerate(symbols):
            end=symbols[idx+1][0] if idx+1<len(symbols) else size
            if end<=start or end-start>16*1024*1024: continue
            fact=decode_function(binary,start,end,name)
            if not fact: continue
            rel=f"{job['project_id']}/{jid}/{start:016x}.json"
            upload(rel,json.dumps(fact,separators=(",",":")).encode())
            request("/rest/v1/binary_function_facts","POST",{
                "job_id":jid,"function_address":hex(start),"function_name":name,
                "size_bytes":fact["size_bytes"],"instruction_count":len(fact["instructions"]),
                "call_targets":fact["calls"],"facts_storage_path":rel,
                "decode_status":fact["status"],"unreadable_ranges":fact["unreadable_ranges"]
            },{"Prefer":"return=minimal"})
            if fact["status"]=="complete": completed+=1
            else: partial+=1
        status="complete" if completed and not partial else ("partial" if completed or partial else "failed")
        patch_job(jid,{"status":status,"binary_sha256":sha,"validation_report":{"decoder":"GNU objdump","functions_complete":completed,"functions_partial_or_unreadable":partial,"function_count":completed+partial}})

def main():
    print("REPLIXOR ELF64 worker started",flush=True)
    while True:
        try:
            jobs=request("/rest/v1/rpc/claim_replixor_elf_job","POST",{})
            if jobs:
                try: process(jobs[0])
                except Exception as e:
                    patch_job(jobs[0]["id"],{"status":"failed","rejection_reason":"worker_error:"+str(e)[:400]})
            else: time.sleep(POLL)
        except Exception as e:
            print("worker loop error:",str(e),flush=True);time.sleep(max(POLL,10))
if __name__=="__main__": main()
