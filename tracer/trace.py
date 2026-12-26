#!/usr/bin/env python3
"""Generate real instrumented source traces for fixtures/order.c only."""
import argparse,json,pathlib,subprocess

def run(binary,input_path,label):
    p=subprocess.run([str(pathlib.Path(binary).resolve())],input=pathlib.Path(input_path).read_bytes(),stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=5)
    output=p.stdout.decode("utf-8","replace")
    steps=[]
    for line in output.splitlines():
        if line.startswith("RXTRACE|"):
            parts=line.split("|",5)
            if len(parts)==6:
                _,name,before,value,source_line,code=parts
                steps.append({"name":name,"before":before,"value":value,"file":"fixtures/order.c","line":int(source_line),"code":code})
    return {"label":label,"steps":steps,"exit_code":p.returncode,"signal":-p.returncode if p.returncode<0 else 0,"timed_out":False,"output":output}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--binary",required=True)
    ap.add_argument("--good-input",required=True)
    ap.add_argument("--bad-input",required=True)
    ap.add_argument("--output",default="trace.json")
    a=ap.parse_args()
    good=run(a.binary,a.good_input,"Good run")
    bad=run(a.binary,a.bad_input,"Problematic run")
    if not good["steps"] or not bad["steps"]:
        raise SystemExit("No RXTRACE records found; build instrumented fixtures/order.c.")
    first=None
    for i in range(max(len(good["steps"]),len(bad["steps"]))):
        x=good["steps"][i] if i<len(good["steps"]) else None
        y=bad["steps"][i] if i<len(bad["steps"]) else None
        if x is None or y is None or x["value"]!=y["value"]:
            first=i
            break
    result={"schema":"replixor.trace.v1","trace_kind":"instrumented_source_fixture","good":good,"bad":bad,"first_difference_index":first,"limitations":["Only explicit RXTRACE instrumentation is captured.","Not a general-purpose debugger or arbitrary-binary tracer.","Trace data never changes the rxcheck verdict."]}
    pathlib.Path(a.output).write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("Trace written:",a.output,"| first difference:",first)
if __name__=="__main__": main()
