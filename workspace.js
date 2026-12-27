
(function(){
 const db=()=>window.replixorClient;
 let user=null,projects=[],envs=[],activeProject=null;
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const msg=(s,isErr=false)=>{const e=$('wsStatus');if(e){e.textContent=s;e.style.color=isErr?'#b4235a':'var(--forest2)';}};
 async function rows(table,order='created_at'){const {data,error}=await db().from(table).select('*').order(order,{ascending:false});if(error)throw error;return data||[]}
 async function add(table,payload){const {error}=await db().from(table).insert({...payload,user_id:user.id});if(error)throw error}
 function setSection(name){document.querySelectorAll('.ws-section').forEach(x=>x.classList.toggle('active',x.id==='ws-'+name));document.querySelectorAll('.ws-nav button').forEach(x=>x.classList.toggle('active',x.dataset.section===name));}
 function renderProjects(){
  const list=$('projectList');if(!projects.length){list.innerHTML='<div class="ws-empty">No projects yet. Create your first investigation project.</div>';return}
  list.innerHTML='<table class="ws-table"><thead><tr><th>Project</th><th>Target</th><th>Created</th><th></th></tr></thead><tbody>'+projects.map(p=>'<tr><td><b>'+esc(p.name)+'</b><br><span class="muted">'+esc(p.description)+'</span></td><td>'+esc(p.target_type)+'</td><td>'+new Date(p.created_at).toLocaleDateString()+'</td><td><button class="ws-btn secondary" data-open-project="'+p.id+'">Open</button></td></tr>').join('')+'</tbody></table>';
  list.querySelectorAll('[data-open-project]').forEach(b=>b.onclick=()=>{activeProject=b.dataset.openProject;const p=projects.find(x=>x.id===activeProject);$('activeProjectName').textContent=p?.name||'Selected project';$('projectSelect').value=activeProject;setSection('investigation');loadInvestigation().catch(e=>msg(e.message,true));loadTeam(activeProject).catch(e=>msg(e.message,true));loadTeam(activeProject).catch(e=>msg(e.message,true));});
 }
 function renderEnvs(){const list=$('environmentList');list.innerHTML=envs.length?'<table class="ws-table"><thead><tr><th>Environment</th><th>OS / Arch</th><th>Execution</th><th>Runtime</th></tr></thead><tbody>'+envs.map(e=>'<tr><td><b>'+esc(e.name)+'</b></td><td>'+esc(e.operating_system)+' / '+esc(e.architecture)+'</td><td>'+esc(e.execution_mode)+'</td><td>'+esc(e.runtime||'—')+'</td></tr>').join('')+'</tbody></table>':'<div class="ws-empty">No environment profiles yet. Add a manifest to define the target context.</div>'}
 function fillProjectSelect(){const html='<option value="">Select project</option>'+projects.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('');['projectSelect','runProject','claimProject','evidenceProject','teamProject'].forEach(id=>{if($(id))$(id).innerHTML=html});}
 async function refresh(){
  [projects,envs]=await Promise.all([rows('projects'),rows('workspace_environments')]);
  $('statProjects').textContent=projects.length;$('statEnvs').textContent=envs.length;
  renderProjects();renderEnvs();fillProjectSelect();\n  $('runEnvironment').innerHTML='<option value="">No environment selected</option>'+envs.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('');\n  if($('teamProject'))$('teamProject').value=activeProject||'';
  const [runs,claims,evidence]=await Promise.all([rows('investigation_runs'),rows('investigation_claims'),rows('investigation_evidence')]);
  $('statRuns').textContent=runs.length;$('statEvidence').textContent=evidence.length;\n  $('verdictClaim').innerHTML='<option value="">Select claim</option>'+claims.map(c=>'<option value="'+c.id+'">'+esc(c.claim_text.slice(0,100))+'</option>').join('');
  $('recentRuns').innerHTML=runs.slice(0,5).map(r=>'<tr><td>'+esc(r.run_name)+'</td><td>'+esc(r.run_status)+'</td><td>'+new Date(r.created_at).toLocaleString()+'</td></tr>').join('')||'<tr><td colspan="3">No run records yet.</td></tr>';
  $('claimList').innerHTML=claims.map(c=>'<tr><td>'+esc(c.claim_text)+'</td><td>'+esc(c.evidence_level)+'</td><td>'+esc(c.status)+'</td></tr>').join('')||'<tr><td colspan="3">No claims recorded.</td></tr>';
  $('evidenceList').innerHTML=evidence.map(e=>'<tr><td>'+esc(e.evidence_type)+'</td><td>'+esc(e.description)+'</td><td>'+esc(e.source_ref||'—')+'</td></tr>').join('')||'<tr><td colspan="3">No evidence recorded.</td></tr>';
 }
 async function loadInvestigation(){
  if(!activeProject)return;
  const [runs,claims,ev,verdicts]=await Promise.all([
   db().from('investigation_runs').select('*').eq('project_id',activeProject).order('created_at',{ascending:false}),
   db().from('investigation_claims').select('*').eq('project_id',activeProject).order('created_at',{ascending:false}),
   db().from('investigation_evidence').select('*').eq('project_id',activeProject).order('created_at',{ascending:false}),
   db().from('investigation_verdicts').select('*').eq('project_id',activeProject).order('created_at',{ascending:false})
  ]);
  for(const r of [runs,claims,ev,verdicts])if(r.error)throw r.error;
  $('projectRuns').innerHTML=(runs.data||[]).map(r=>'<tr><td>'+esc(r.run_name)+'</td><td>'+esc(r.run_status)+'</td><td>'+esc(r.notes)+'</td></tr>').join('')||'<tr><td colspan="3">No runs for this project.</td></tr>';
  $('projectClaims').innerHTML=(claims.data||[]).map(c=>'<tr><td>'+esc(c.claim_text)+'</td><td>'+esc(c.evidence_level)+'</td><td>'+esc(c.status)+'</td></tr>').join('')||'<tr><td colspan="3">No claims for this project.</td></tr>';
  $('projectEvidence').innerHTML=(ev.data||[]).map(e=>'<tr><td>'+esc(e.evidence_type)+'</td><td>'+esc(e.description)+'</td><td>'+esc(e.source_ref)+'</td></tr>').join('')||'<tr><td colspan="3">No evidence for this project.</td></tr>';
  $('projectVerdicts').innerHTML=(verdicts.data||[]).map(v=>'<tr><td>'+esc(v.verdict)+'</td><td>'+esc(v.rationale)+'</td><td>'+new Date(v.created_at).toLocaleString()+'</td></tr>').join('')||'<tr><td colspan="3">No verdicts recorded.</td></tr>';
 }
 function bindForm(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button[type=submit]');b.disabled=true;try{await fn(new FormData(e.currentTarget));e.currentTarget.reset();await refresh();msg('Saved successfully.');}catch(err){msg(err.message||'Could not save record.',true)}finally{b.disabled=false}})}
 function init(u){
  user=u;
  document.querySelectorAll('.ws-nav button').forEach(b=>b.onclick=()=>setSection(b.dataset.section));
  bindForm('projectForm',async d=>add('projects',{name:String(d.get('name')).trim(),description:String(d.get('description')||'').trim(),target_type:String(d.get('target_type'))}));
  bindForm('environmentForm',async d=>add('workspace_environments',{name:String(d.get('name')).trim(),operating_system:String(d.get('os')),architecture:String(d.get('arch')),execution_mode:String(d.get('mode')),runtime:String(d.get('runtime')||'')}));
  bindForm('runForm',async d=>add('investigation_runs',{project_id:d.get('project_id'),environment_id:d.get('environment_id')||null,run_name:String(d.get('run_name')).trim(),run_status:String(d.get('run_status')),notes:String(d.get('notes')||'')}));
  bindForm('claimForm',async d=>add('investigation_claims',{project_id:d.get('project_id'),claim_text:String(d.get('claim_text')).trim(),evidence_level:String(d.get('level')),status:String(d.get('status'))}));
  bindForm('evidenceForm',async d=>add('investigation_evidence',{project_id:d.get('project_id'),claim_id:null,evidence_type:String(d.get('type')),description:String(d.get('description')).trim(),source_ref:String(d.get('source_ref')||'')}));
  bindForm('verdictForm',async d=>{
   const claimId=String(d.get('claim_id'));const {data:claim,error}=await db().from('investigation_claims').select('project_id').eq('id',claimId).single();if(error)throw error;
   const v=String(d.get('verdict'));await add('investigation_verdicts',{project_id:claim.project_id,claim_id:claimId,verdict:v,rationale:String(d.get('rationale')).trim()});
   const {error:updateError}=await db().from('investigation_claims').update({status:v}).eq('id',claimId);if(updateError)throw updateError;
  });
  $('teamProject').addEventListener('change',e=>loadTeam(e.target.value).catch(err=>msg(err.message,true)));\n  $('teamForm').addEventListener('submit',async e=>{
   e.preventDefault();
   const form=e.currentTarget,button=form.querySelector('button[type=submit]');
   const d=new FormData(form);button.disabled=true;$('teamInviteStatus').textContent='Sending secure invitation…';
   try{
    const {data,error}=await db().functions.invoke('invite-team-member',{body:{project_id:String(d.get('project_id')),email:String(d.get('email')).trim(),role:String(d.get('role')),redirect_to:'https://imohitsheoran.github.io/Replixor/'}});
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    $('teamInviteStatus').textContent='Invitation sent to '+data.email+'. Profile ID: '+(data.profile_id||'created on account setup')+'. Status: invited.';
    form.reset();await loadTeam(String(d.get('project_id')));
   }catch(err){$('teamInviteStatus').textContent=err.message||'Invitation failed';}
   finally{button.disabled=false;}
  });
  async function loadTeam(projectId){
   if(!projectId){$('teamList').innerHTML='<div class="ws-empty">Select a project to view team members.</div>';return;}
   const {data,error}=await db().from('team_memberships').select('member_user_id,role,status,created_at').eq('project_id',projectId).order('created_at',{ascending:false});
   if(error)throw error;
   if(!data?.length){$('teamList').innerHTML='<div class="ws-empty">No members assigned to this project yet.</div>';return;}
   const ids=[...new Set(data.map(x=>x.member_user_id))];
   const {data:profiles,error:profileError}=await db().from('member_profiles').select('user_id,profile_id,display_name').in('user_id',ids);
   if(profileError)throw profileError;
   const byId=Object.fromEntries((profiles||[]).map(p=>[p.user_id,p]));
   $('teamList').innerHTML='<table class="ws-table"><thead><tr><th>Profile ID</th><th>Role</th><th>Status</th><th>Assigned</th></tr></thead><tbody>'+data.map(m=>{const p=byId[m.member_user_id]||{};return '<tr><td><b>'+esc(p.profile_id||'Pending profile')+'</b><br>'+esc(p.display_name||'Invited member')+'</td><td>'+esc(m.role.replaceAll('_',' '))+'</td><td>'+esc(m.status)+'</td><td>'+new Date(m.created_at).toLocaleDateString()+'</td></tr>';}).join('')+'</tbody></table>';
  }
  $('projectSelect').addEventListener('change',e=>{activeProject=e.target.value;const p=projects.find(x=>x.id===activeProject);$('activeProjectName').textContent=p?.name||'Select a project';loadInvestigation().catch(e=>msg(e.message,true));});
  $('runEnvironment').innerHTML='<option value="">No environment selected</option>'+envs.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('');
  refresh().then(()=>{const q=new URLSearchParams(location.search).get('project');if(q&&projects.some(p=>p.id===q)){$('projectSelect').value=q;activeProject=q;setSection('investigation');loadInvestigation()}});
  setSection('overview');
 }
 window.initReplixorWorkspace=init;
})();
