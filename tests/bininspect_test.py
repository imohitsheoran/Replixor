import json,struct,subprocess,tempfile,sys
exe=sys.argv[1]
def check(data,status):
 with tempfile.NamedTemporaryFile() as f:
  f.write(data);f.flush();p=subprocess.run([exe,f.name],capture_output=True,text=True);j=json.loads(p.stdout);assert j["status"]==status,(j,p.stderr);return j
e=bytearray(64);e[:7]=b"\x7fELF\x02\x01\x01";struct.pack_into("<HHIQQQIHHHHHH",e,16,2,62,1,0x401000,0,0,0,64,56,0,64,0,0)
j=check(e,"PARSED");assert j["machine_name"]=="x86_64" and j["bitness"]==64
check(b"\x7fELF\x02","NOT_TESTABLE")
p=bytearray(64+24+240+40);p[:2]=b"MZ";struct.pack_into("<I",p,60,64);p[64:68]=b"PE\0\0";struct.pack_into("<HHIIIHH",p,68,0x8664,1,0,0,0,240,0);struct.pack_into("<H",p,88,0x20b);struct.pack_into("<I",p,104,0x1000)
s=328;p[s:s+8]=b".text\0\0\0";struct.pack_into("<IIII",p,s+8,16,0x1000,0,0)
j=check(p,"PARSED");assert j["format"]=="PE" and j["bitness"]==64
struct.pack_into("<I",p,s+16,100);struct.pack_into("<I",p,s+20,len(p)-1);check(p,"NOT_TESTABLE")
check(b"hello","NOT_TESTABLE")
print("bininspect parser tests passed")
