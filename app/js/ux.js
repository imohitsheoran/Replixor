import{all}from"./db.js";
const $=s=>document.querySelector(s);
const views=[...document.querySelectorAll(".view")];
const titles={dashboard:"Overview",new:"New investigation",visualizer:"Investigation canvas",team:"Team & assignments",evidence:"Evidence centre",guide:"User guide"};
function showView(id){views.forEach(v=>v.classList.toggle("active-view",v.id===id));document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===id));$("#pageTitle").textContent=titles[id]||"Workspace";if(location.hash!=="#"+id)history.replaceState(null,"","#"+id);window.scrollTo({top:0,behavior:"smooth"});}
document.querySelectorAll("[data-view]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();showView(a.dataset.view);}));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
let activeLayer="overview",selectedRecord=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function empty(title,desc){$("#layerContent").innerHTML='<div class="canvas-empty"><div class="empty-symbol">⌘</div><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><span class="availability-tag">Evidence-dependent view</span></div>';$("#inspectorContent").innerHTML="<h3>"+esc(title)+"</h3><p class='muted'>Select an evidence node to inspect its recorded fields and provenance.</p>";}
function inspect(item,kind){selectedRecord=item;$("#inspectorContent").innerHTML='<h3>'+esc(kind)+'</h3><p class="muted">Recorded data · not an independent causal conclusion</p><pre>'+esc(JSON.stringify(item,null,2))+'</pre>';}
async function renderLayer(layer=activeLayer){
 activeLayer=layer;const target=$("#layerContent");if(!target)return;
 const caseId=$("#caseSelect")?.value;if(!caseId){empty("Select an investigation","Choose an investigation to render its stored artifacts and evidence.");return;}
 const [arts0,facts0,runs0,obs0,claims0,checks0]=await Promise.all(["artifacts","parser_facts","runs","observations","claims","verifications"].map(all));
 const arts=arts0.filter(x=>x.investigation_id===caseId),facts=facts0.filter(x=>x.investigation_id===caseId),runs=runs0.filter(x=>x.investigation_id===caseId),obs=obs0.filter(x=>x.investigation_id===caseId),claims=claims0.filter(x=>x.investigation_id===caseId),checks=checks0.filter(x=>x.investigation_id===caseId);
 const buttons=(items,kind)=>items.map(x=>'<button type="button" class="evidence-node" data-kind="'+esc(kind)+'" data-id="'+esc(x.node_id||x.evidence_id||x.artifact_id||x.run_id||x.observation_id||x.claim_id||x.verification_id)+'"><small>'+esc(kind)+'</small><b>'+esc(x.fact_type||x.name||x.status||x.agent_name||x.statement||x.verdict||"Record")+'</b><span>'+esc(x.evidence_id||x.artifact_id||x.run_id||x.observation_id||x.claim_id||x.verification_id)+'</span></button>').join("");
 const allRecords=[...arts,...facts,...runs,...obs,...claims,...checks];
 const structural=[];
 for(const parent of facts){
  const value=parent.value||{};
  if(value.schema!=="replixor.binary-inspection.v1"||value.status!=="PARSED")continue;
  const list=Array.isArray(value.facts)?value.facts:Array.isArray(value.sections)?value.sections:[];
  list.forEach((entry,index)=>structural.push({node_id:parent.evidence_id+":struct:"+index,evidence_id:parent.evidence_id,parent_evidence_id:parent.evidence_id,artifact_id:parent.artifact_id,fact_type:entry.kind||"binary.section",index,value:entry,producer:parent.producer,provenance:parent.provenance,created_at:parent.created_at}));
 }
 target.innerHTML="";
 if(layer==="overview"){
  target.innerHTML='<h3>Investigation evidence overview</h3><div class="graph-flow">'+[["Artifacts",arts.length],["Parser facts",facts.length],["Runs",runs.length],["Agent observations",obs.length],["Claims",claims.length],["Verifier records",checks.length]].map((x,i)=>'<div class="graph-node"><small>0'+(i+1)+'</small><b>'+x[0]+'</b><strong>'+x[1]+'</strong></div>').join('<span class="graph-arrow">→</span>')+'</div><p class="hint">Arrows indicate the stored workflow sequence only; they do not establish causation or execution semantics.</p><h3>Evidence records</h3><div class="evidence-node-list">'+buttons([...arts,...facts,...structural,...runs,...checks],"Record")+'</div>';
 }else if(layer==="dfd"){
  target.innerHTML='<h3>Artifact-to-fact evidence map</h3><p class="hint">Only explicit artifact references are connected. This is provenance mapping, not runtime data-flow reconstruction.</p><div class="evidence-map">'+arts.map(a=>'<section class="map-group"><h4>Artifact · '+esc(a.name)+'</h4><p class="muted">'+esc(a.kind)+' · SHA-256 '+esc(a.sha256)+'</p><div class="evidence-node-list">'+buttons([...facts.filter(f=>f.artifact_id===a.artifact_id),...structural.filter(f=>f.artifact_id===a.artifact_id)],"Parser fact")+'</div></section>').join("")+(facts.some(f=>!arts.some(a=>a.artifact_id===f.artifact_id))?'<section class="map-group"><h4>Unmatched facts</h4><div class="evidence-node-list">'+buttons([...facts.filter(f=>!arts.some(a=>a.artifact_id===f.artifact_id)),...structural.filter(f=>!arts.some(a=>a.artifact_id===f.artifact_id))],"Parser fact")+'</div></section>':"")+'</div>';
  if(!arts.length&&!facts.length)empty("No evidence to map","Add an artifact and run the structural inspector. No relationships will be fabricated.");
 }else if(layer==="er"){
  target.innerHTML='<h3>Stored evidence entities</h3><p class="hint">These are local record types and their counts, not a discovered application database schema.</p><div class="evidence-node-list">'+buttons(allRecords,"Entity record")+'</div>';
  if(!allRecords.length)empty("No records available","This view appears when evidence records are stored.");
 }else if(layer==="workflow"){
  const events=[...arts.map(x=>({time:x.created_at,label:"Artifact received",item:x,kind:"Artifact"})),...facts.map(x=>({time:x.created_at,label:"Fact recorded · "+x.fact_type,item:x,kind:"Parser fact"})),...runs.map(x=>({time:x.imported_at,label:"Run imported · "+x.status,item:x,kind:"Run"})),...obs.map(x=>({time:x.created_at,label:"Agent observation · "+x.agent_name,item:x,kind:"Observation"})),...checks.map(x=>({time:x.checked_at,label:"Verifier record · "+x.verdict,item:x,kind:"Verification"}))].sort((a,b)=>String(a.time||"").localeCompare(String(b.time||"")));
  target.innerHTML='<h3>Recorded investigation sequence</h3><p class="hint">Chronology of saved records. A timestamp does not prove that a step executed in a trusted environment.</p><div class="evidence-node-list">'+events.map(x=>'<button type="button" class="evidence-node" data-kind="'+esc(x.kind)+'" data-id="'+esc(x.item.evidence_id||x.item.artifact_id||x.item.run_id||x.item.observation_id||x.item.verification_id)+'"><small>'+esc(x.time||"Time unavailable")+'</small><b>'+esc(x.label)+'</b><span>Open recorded evidence</span></button>').join("")+'</div>';
 }else if(layer==="crash"){
  target.innerHTML='<h3>Crash and failure evidence</h3><p class="hint">Imported run records are displayed as reported. They are not authenticated execution attestations and do not prove root cause.</p><div class="evidence-node-list">'+buttons(runs,"Imported run")+'</div>';
  if(!runs.length)empty("No runtime evidence","No run records are imported. Crash location and failure paths remain unverified.");
 }
 target.querySelectorAll("[data-id]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.id,kind=b.dataset.kind;const item=[...allRecords,...structural].find(x=>(x.node_id||x.evidence_id||x.artifact_id||x.run_id||x.observation_id||x.claim_id||x.verification_id)===id);if(item)inspect(item,kind);}));
 if(!target.querySelector("[data-id]"))$("#inspectorContent").innerHTML="<h3>Evidence inspector</h3><p class='muted'>No selectable records in this view.</p>";
}
document.querySelectorAll(".canvas-tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".canvas-tab").forEach(x=>x.classList.toggle("active",x===b));renderLayer(b.dataset.layer);}));
$("#layerContent")?.addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(!b)return;});
const binaryInput=$("#binary"),inputInput=$("#input");
function bindFile(input,help,kind){input?.addEventListener("change",()=>{const f=input.files?.[0];help.textContent=f?f.name+" · "+(f.size/1024/1024).toFixed(2)+" MB":"Choose a "+kind+" file";});}
bindFile(binaryInput,$("#binaryHelp"),"software");bindFile(inputInput,$("#inputHelp"),"test input");
$("#parseBinary").textContent="Inspect binary structure";
async function updateMetrics(){try{const ps=await all("projects"),cs=await all("investigations"),ms=await all("team_members"),fs=await all("parser_facts");$("#projectCount").textContent=ps.length;$("#investigationCount").textContent=cs.length;$("#memberCount").textContent=ms.length;$("#evidenceCount").textContent=fs.length;}catch{}}
const observer=new MutationObserver(updateMetrics);if($("#projects"))observer.observe($("#projects"),{childList:true,subtree:true});updateMetrics();
$("#projects")?.addEventListener("click",e=>{const card=e.target.closest("[data-investigation]");if(!card)return;$("#caseSelect").value=card.dataset.investigation;$("#caseSelect").dispatchEvent(new Event("change"));showView("visualizer");renderLayer(activeLayer);});
$("#caseSelect")?.addEventListener("change",()=>{if($("#caseSelect").value){showView("visualizer");renderLayer(activeLayer);}});
$("#createProject")?.addEventListener("click",()=>setTimeout(updateMetrics,250));
$("#investigationForm")?.addEventListener("submit",()=>setTimeout(()=>{updateMetrics();showView("visualizer");renderLayer(activeLayer);},450));
window.addEventListener("replixor:evidence-updated",()=>renderLayer(activeLayer));
window.addEventListener("hashchange",()=>{const id=location.hash.slice(1);if(titles[id])showView(id);});
const initial=location.hash.slice(1);if(titles[initial])showView(initial);else showView("dashboard");
