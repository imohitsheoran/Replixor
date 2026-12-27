import importlib.util, json, os, shutil, subprocess, tempfile, unittest
spec=importlib.util.spec_from_file_location("worker","worker.py"); w=importlib.util.module_from_spec(spec); spec.loader.exec_module(w)
class WorkerTests(unittest.TestCase):
 def test_objdump_available(self): self.assertIsNotNone(shutil.which("objdump"))
 def test_worker_has_no_shell_invocation(self):
  source=open("worker.py").read(); self.assertNotIn("shell=True",source)
 def test_decode_function_returns_fact_schema(self):
  if not shutil.which("objdump"): self.skipTest("binutils unavailable")
  with tempfile.TemporaryDirectory() as d:
   src=os.path.join(d,"x.c"); exe=os.path.join(d,"x")
   open(src,"w").write("int add(int a,int b){return a+b;} int main(){return add(2,3);}")
   subprocess.run(["cc","-g","-O0",src,"-o",exe],check=True)
   syms=w.parse_symbols(exe); self.assertTrue(syms)
   addr,name=next((a,n) for a,n in syms if n=="add")
   nxt=next((a for a,_ in syms if a>addr),addr+128)
   fact=w.decode_function(exe,addr,nxt,name)
   self.assertEqual(fact["schema"],"replixor.function-facts.v1")
   self.assertGreater(len(fact["instructions"]),0)
if __name__=="__main__": unittest.main()
