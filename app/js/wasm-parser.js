export async function parseBinaryWasm(blob){
  const {default:createModule}=await import("../bininspect.js");
  let stdout="",stderr="";
  const mod=await createModule({noInitialRun:true,print:s=>{stdout+=String(s)+"\\n";},printErr:s=>{stderr+=String(s)+"\\n";}});
  const path="/replixor-input.bin";
  mod.FS.writeFile(path,new Uint8Array(await blob.arrayBuffer()));
  const ptr=mod._malloc(256);
  if(!ptr)throw Error("Unable to allocate parser path in WebAssembly memory.");
  try{
    mod.stringToUTF8(path,ptr,256);
    mod._replixor_inspect_file(ptr);
  }catch(e){if(!(e&&e.name==="ExitStatus"))throw e;}
  finally{mod._free(ptr);try{mod.FS.unlink(path);}catch(_){}}
  const line=stdout.trim().split(/\\r?\\n/).filter(Boolean).at(-1);
  if(!line)throw Error(stderr.trim()||"Parser returned no JSON output.");
  try{return JSON.parse(line);}catch(_){throw Error("Parser returned invalid JSON: "+line.slice(0,300));}
}
