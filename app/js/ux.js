import{all,get}from"./db.js";
const $=s=>document.querySelector(s);
const views=[...document.querySelectorAll(".view")];
const titles={dashboard:"Overview",new:"New investigation",visualizer:"Investigation canvas",team:"Team & assignments",evidence:"Evidence centre",guide:"User guide"};
function showView(id){views.forEach(v=>v.classList.toggle("active-view",v.id===id));document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===id));$("#pageTitle").textContent=titles[id]||"Workspace";if(location.hash!=="#"+id)history.replaceState(null,"","#"+id);window.scrollTo({top:0,behavior:"smooth"});}
document.querySelectorAll("[data-view]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();showView(a.dataset.view);}));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
document.querySelectorAll(".canvas-tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".canvas-tab").forEach(x=>x.classList.toggle("active",x===b));renderLayer(b.dataset.layer);}));
function renderLayer(layer){const target=$("#layerContent");if(!target)return;const content={
 overview:["Software overview","Select a software investigation to view its recorded facts, artifacts and evidence timeline."],
 dfd:["Data flow diagram","A trustworthy data-flow reconstruction requires observed execution traces or sufficient static analysis. No complete data-flow graph is available until those facts are collected."],
 er:["Entity & relationship view","Database entities and relationships can only be displayed when supported by schema, metadata or other collected evidence."],
 workflow:["Execution workflow","A complete execution workflow requires control-flow or runtime trace evidence. The current canvas will not invent unseen execution paths."],
 crash:["Crash & failure map","Crash locations and failure paths require authenticated runtime observations. Imported or missing evidence will be labelled accordingly."]
};const [title,desc]=content[layer]||content.overview;target.innerHTML='<div class="canvas-empty"><div class="empty-symbol">'+({overview:"⌘",dfd:"↔",er:"◇",workflow:"⇢",crash:"⚠"}[layer]||"⌘")+'</div><h3>'+title+'</h3><p>'+desc+'</p><span class="availability-tag">Evidence-dependent view</span></div>';$("#inspectorContent").innerHTML="<h3>"+title+"</h3><p class='muted'>Select a supported component or evidence record to inspect its source and confidence.</p>";}
renderLayer("overview");
const binaryInput=$("#binary"),inputInput=$("#input");
function bindFile(input,help,kind){input?.addEventListener("change",()=>{const f=input.files?.[0];help.textContent=f?f.name+" · "+(f.size/1024/1024).toFixed(2)+" MB":"Choose a "+kind+" file";});}
bindFile(binaryInput,$("#binaryHelp"),"software");bindFile(inputInput,$("#inputHelp"),"test input");
$("#parseBinary").textContent="Inspect binary structure";
async function updateMetrics(){try{const ps=await all("projects"),cs=await all("investigations"),ms=await all("team_members"),fs=await all("parser_facts");$("#projectCount").textContent=ps.length;$("#investigationCount").textContent=cs.length;$("#memberCount").textContent=ms.length;$("#evidenceCount").textContent=fs.length;}catch{}}
const observer=new MutationObserver(updateMetrics);if($("#projects"))observer.observe($("#projects"),{childList:true,subtree:true});updateMetrics();
$("#projects")?.addEventListener("click",async e=>{const card=e.target.closest("[data-investigation]");if(!card)return;$("#caseSelect").value=card.dataset.investigation;$("#caseSelect").dispatchEvent(new Event("change"));showView("visualizer");});
$("#caseSelect")?.addEventListener("change",()=>{if($("#caseSelect").value)showView("visualizer");});
$("#createProject")?.addEventListener("click",()=>setTimeout(updateMetrics,250));
const originalSubmit=$("#investigationForm")?.onsubmit;
$("#investigationForm")?.addEventListener("submit",()=>setTimeout(()=>{updateMetrics();showView("visualizer");},350));
window.addEventListener("hashchange",()=>{const id=location.hash.slice(1);if(titles[id])showView(id);});
const initial=location.hash.slice(1);if(titles[initial])showView(initial);else showView("dashboard");
