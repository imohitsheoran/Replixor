#!/usr/bin/env python3
import os,struct,subprocess,sys,tempfile,json
exe=sys.argv[1]
def build(path, bad=False):
    # One PT_NOTE with one CORE NT_PRSTATUS descriptor.
    desc=bytearray(248)
    struct.pack_into("<H",desc,12,11)       # SIGSEGV
    struct.pack_into("<I",desc,32,4242)     # PID
    struct.pack_into("<Q",desc,240,0x401234) # x86-64 RIP
    name=b"CORE\0"
    note=struct.pack("<III",len(name),len(desc),1)+name+b"\0"*((-len(name))%4)+desc+b"\0"*((-len(desc))%4)
    eh=bytearray(64);eh[:4]=b"\x7fELF";eh[4]=2;eh[5]=1;eh[6]=1
    struct.pack_into("<HHI",eh,16,4,62,1)
    struct.pack_into("<Q",eh,32,64)
    struct.pack_into("<HHH",eh,52,64,56,1)
    ph=bytearray(56);struct.pack_into("<I",ph,0,4);struct.pack_into("<Q",ph,8,120);struct.pack_into("<Q",ph,32,len(note))
    data=bytes(eh)+bytes(ph)+note
    if bad:data=data[:-8]
    open(path,"wb").write(data)
with tempfile.TemporaryDirectory() as d:
    good=os.path.join(d,"core");build(good)
    r=subprocess.run([exe,good],text=True,capture_output=True)
    assert r.returncode==0,(r.stdout,r.stderr)
    obj=json.loads(r.stdout)
    assert obj["status"]=="PARSED" and obj["signal"]==11 and obj["pid"]==4242 and obj["instruction_pointer"]=="0x401234"
    bad=os.path.join(d,"bad-core");build(bad,True)
    r=subprocess.run([exe,bad],text=True,capture_output=True)
    assert r.returncode!=0 and json.loads(r.stdout)["status"]=="NOT_TESTABLE"
    unknown=os.path.join(d,"unknown");open(unknown,"wb").write(b"not an elf")
    r=subprocess.run([exe,unknown],text=True,capture_output=True)
    assert r.returncode!=0 and json.loads(r.stdout)["status"]=="NOT_TESTABLE"
print("Core inspector tests passed.")
