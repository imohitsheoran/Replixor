import os, struct, subprocess, tempfile
BIN = "./replixor-binary-validator"
def run(name, data, expected):
    with tempfile.NamedTemporaryFile() as f:
        f.write(data); f.flush()
        p = subprocess.run([BIN, f.name], capture_output=True, text=True)
        assert (p.returncode == 0) == expected, (name, p.returncode, p.stdout, p.stderr)
        assert '"status":"valid_header"' in p.stdout if expected else '"status":"rejected"' in p.stdout
def elf():
    b=bytearray(64); b[:4]=b"\x7fELF"; b[4:7]=bytes([2,1,1])
    struct.pack_into("<HHIQQQIHHHHHH",b,16,2,62,1,0,0,0,0,64,56,0,64,0,0)
    return bytes(b)
def pe():
    b=bytearray(0x148); b[:2]=b"MZ"; struct.pack_into("<I",b,60,0x40); b[0x40:0x44]=b"PE\0\0"
    struct.pack_into("<HHIIIHH",b,0x44,0x8664,0,0,0,0,0xF0,0)
    struct.pack_into("<H",b,0x58,0x20b)
    return bytes(b)
def macho():
    b=bytearray(32); struct.pack_into("<IiiIIIII",b,0,0xfeedfacf,0x01000007,3,2,0,0,0,0); return bytes(b)
def coff():
    b=bytearray(60); struct.pack_into("<HHIIIHH",b,0,0x8664,1,0,0,0,0,0); return bytes(b)
def minidump():
    b=bytearray(48); b[:4]=b"MDMP"; struct.pack_into("<IIII",b,4,0xA793,1,32,0)
    struct.pack_into("<III",b,32,3,4,44); b[44:48]=b"TEST"; return bytes(b)
def wasm(): return b"\0asm"+struct.pack("<I",1)
def main():
    valid=[("ELF64",elf()),("PE64",pe()),("MachO64",macho()),("COFF",coff()),("Minidump",minidump()),("WASM",wasm())]
    for n,d in valid: run(n,d,True)
    bad=[("truncated ELF",b"\x7fELF\x02\x01\x01"),("bad PE",b"MZ"+b"\0"*62),("truncated MachO",b"\xcf\xfa\xed\xfe"),("bad WASM",b"\0asm"+b"\0"*4),("bad minidump",b"MDMP"+b"\0"*28)]
    for n,d in bad: run(n,d,False)
    print("PASS: 11 validator regression cases")
if __name__=="__main__": main()
