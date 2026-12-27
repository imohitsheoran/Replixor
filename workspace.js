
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
  list.innerHTML='<table class="ws-table"><thead><tr><th>Project</th><th>Target</th><th>Created</th><th>Actions</th></tr></thead><tbody>'+projects.map(p=>'<tr><td><b>'+esc(p.name)+'</b><br><span class="muted">'+esc(p.description)+'</span></td><td>'+esc(p.target_type)+'</td><td>'+new Date(p.created_at).toLocaleDateString()+'</td><td class="ws-project-actions"><button class="ws-btn secondary" data-open-project="'+p.id+'">Open</button><button class="ws-btn secondary" data-generate-project-code="'+p.id+'">Generate code</button><button class="ws-btn danger" data-delete-project="'+p.id+'" data-project-name="'+esc(p.name)+'">Delete</button></td></tr>').join('')+'</tbody></table>';
  list.querySelectorAll('[data-open-project]').forEach(b=>b.onclick=()=>{activeProject=b.dataset.openProject;const p=projects.find(x=>x.id===activeProject);$('activeProjectName').textContent=p?.name||'Selected project';$('projectSelect').value=activeProject;setSection('investigation');loadInvestigation().catch(e=>msg(e.message,true));loadTeam(activeProject).catch(e=>msg(e.message,true));});
  list.querySelectorAll('[data-delete-project]').forEach(b=>b.onclick=async()=>{
   const projectId=b.dataset.deleteProject,projectName=b.dataset.projectName||'this project';
   if(!confirm('Delete "'+projectName+'"? This permanently deletes its runs, claims, evidence, verdicts, team assignments and access codes. This cannot be undone.'))return;
   b.disabled=true;b.textContent='Deleting…';
   try{
    const {error}=await db().from('projects').delete().eq('id',projectId);
    if(error)throw error;
    if(activeProject===projectId){activeProject=null;$('activeProjectName').textContent='Select a project';$('projectSelect').value='';}
    await refresh();
    msg('Project "'+projectName+'" deleted successfully.');
   }catch(err){msg(err.message||'Could not delete project.',true);b.disabled=false;b.textContent='Delete';}
  });
  list.querySelectorAll('[data-generate-project-code]').forEach(b=>b.onclick=async()=>{
   const projectId=b.dataset.generateProjectCode;
   const row=b.closest('tr');
   b.disabled=true;b.textContent='Generating…';
   try{
    const {data,error}=await db().functions.invoke('create-project-access-code',{body:{
     project_id:projectId,role:'tester',
     permissions:{view_project:true,run_tests:true,view_evidence:true},
     expires_in_hours:168,max_uses:1
    }});
    if(error)throw error;if(data?.error)throw new Error(data.error);
    let panel=row.querySelector('.ws-inline-code');
    if(!panel){panel=document.createElement('div');panel.className='ws-inline-code';row.lastElementChild.appendChild(panel);}
    panel.innerHTML='<small>PROJECT JOIN CODE · TESTER · 7 DAYS · 1 USE</small><strong></strong><button type="button" class="ws-btn secondary" data-copy-project-code>Copy code</button>';
    panel.querySelector('strong').textContent=data.code;
    panel.querySelector('[data-copy-project-code]').onclick=async()=>{
     try{await navigator.clipboard.writeText(data.code);panel.querySelector('[data-copy-project-code]').textContent='Copied';}
     catch(err){msg('Clipboard unavailable. Select and copy the displayed code.',true);}
    };
    b.textContent='Generate new code';msg('Join code generated. Share it with the new member.');
   }catch(err){msg(err.message||'Could not generate project code.',true);b.textContent='Generate code';}
   finally{b.disabled=false;}
  });
 }
 function renderEnvs(){const list=$('environmentList');list.innerHTML=envs.length?'<table class="ws-table"><thead><tr><th>Environment</th><th>OS / Arch</th><th>Execution</th><th>Runtime</th></tr></thead><tbody>'+envs.map(e=>'<tr><td><b>'+esc(e.name)+'</b></td><td>'+esc(e.operating_system)+' / '+esc(e.architecture)+'</td><td>'+esc(e.execution_mode)+'</td><td>'+esc(e.runtime||'—')+'</td></tr>').join('')+'</tbody></table>':'<div class="ws-empty">No environment profiles yet. Add a manifest to define the target context.</div>'}
 function fillProjectSelect(){const html='<option value="">Select project</option>'+projects.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('');['projectSelect','runProject','claimProject','evidenceProject','teamProject'].forEach(id=>{if($(id))$(id).innerHTML=html});}
 async function refresh(){
  [projects,envs]=await Promise.all([rows('projects'),rows('workspace_environments')]);
  $('statProjects').textContent=projects.length;$('statEnvs').textContent=envs.length;
  renderProjects();renderEnvs();fillProjectSelect();
  $('runEnvironment').innerHTML='<option value="">No environment selected</option>'+envs.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('');
  if($('teamProject'))$('teamProject').value=activeProject||'';
  const [runs,claims,evidence]=await Promise.all([rows('investigation_runs'),rows('investigation_claims'),rows('investigation_evidence')]);
  $('statRuns').textContent=runs.length;$('statEvidence').textContent=evidence.length;
  $('verdictClaim').innerHTML='<option value="">Select claim</option>'+claims.map(c=>'<option value="'+c.id+'">'+esc(c.claim_text.slice(0,100))+'</option>').join('');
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
 function bindForm(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const b=form.querySelector('button[type=submit]');b.disabled=true;try{await fn(new FormData(form));form.reset();await refresh();msg('Saved successfully.');}catch(err){msg(err.message||'Could not save record.',true)}finally{b.disabled=false}})}
 function init(u){
  user=u;
  document.querySelectorAll('.ws-nav button').forEach(b=>b.onclick=()=>setSection(b.dataset.section));
  if(window.replixorJoinedProjectId){
   (async()=>{
    try{
     const projectId=window.replixorJoinedProjectId;
     const {data:project,error}=await db().from('projects').select('*').eq('id',projectId).single();
     if(error)throw error;
     projects=[project];activeProject=projectId;
     fillProjectSelect();
     $('projectSelect').value=projectId;
     $('activeProjectName').textContent=project.name||'Assigned project';
     if(window.replixorProfileId)$('wsIdentity').textContent='Profile ID: '+window.replixorProfileId+' · Role: '+(window.replixorJoinedRole||'team member');
     $('statProjects').textContent='1';
     setSection('investigation');
     await loadInvestigation();
     msg('You joined '+(project.name||'the assigned project')+'. Your assigned workspace is ready.');
    }catch(err){msg('Project access was granted, but the workspace could not load: '+(err.message||'Unknown error'),true);}
   })();
   return;
  }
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
  $('teamProject').addEventListener('change',e=>loadTeam(e.target.value).catch(err=>msg(err.message,true)));
  $('teamForm').addEventListener('submit',async e=>{
   e.preventDefault();
   const form=e.currentTarget,button=form.querySelector('button[type=submit]');
   const d=new FormData(form),permissions={};
   form.querySelectorAll('input[name="permissions"]').forEach(x=>permissions[x.value]=x.checked);
   button.disabled=true;$('teamInviteStatus').textContent='Generating secure project code…';
   $('generatedCodePanel').hidden=true;
   try{
    const {data,error}=await db().functions.invoke('create-project-access-code',{body:{
     project_id:String(d.get('project_id')),role:String(d.get('role')),permissions,
     expires_in_hours:Number(d.get('expires_in_hours')),max_uses:Number(d.get('max_uses'))
    }});
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    $('generatedAccessCode').textContent=data.code;
    $('generatedCodePanel').hidden=false;
    $('teamInviteStatus').textContent='Code generated for '+data.project+'. Role: '+data.role+'. Expires in '+data.expires_in_hours+' hours; maximum uses: '+data.max_uses+'.';
    await loadTeam(String(d.get('project_id')));
   }catch(err){let detail=err.message||'Could not generate access code.';try{if(err.context&&typeof err.context.json==='function'){const body=await err.context.json();detail=body.detail?body.error+': '+body.detail:(body.error||body.message||detail);}}catch(parseError){}$('teamInviteStatus').textContent=detail;}
   finally{button.disabled=false;}
  });
  $('copyAccessCode').addEventListener('click',async()=>{
   const code=$('generatedAccessCode').textContent;
   try{await navigator.clipboard.writeText(code);$('copyAccessCode').textContent='Copied';}
   catch(err){$('teamInviteStatus').textContent='Copy was blocked by the browser. Select and copy the code manually.';}
  });
  async function loadTeam(projectId){
   if(!projectId){$('teamList').innerHTML='<div class="ws-empty">Select a project to view team members.</div>';return;}
   const {data,error}=await db().from('team_memberships').select('member_user_id,role,status,permissions,created_at').eq('project_id',projectId).order('created_at',{ascending:false});
   if(error)throw error;
   if(!data?.length){$('teamList').innerHTML='<div class="ws-empty">No members assigned to this project yet.</div>';return;}
   const ids=[...new Set(data.map(x=>x.member_user_id))];
   const {data:profiles,error:profileError}=await db().from('member_profiles').select('user_id,profile_id,display_name').in('user_id',ids);
   if(profileError)throw profileError;
   const byId=Object.fromEntries((profiles||[]).map(p=>[p.user_id,p]));
   $('teamList').innerHTML='<table class="ws-table"><thead><tr><th>Profile ID</th><th>Role</th><th>Permissions</th><th>Status</th></tr></thead><tbody>'+data.map(m=>{
    const p=byId[m.member_user_id]||{},caps=Object.entries(m.permissions||{}).filter(([k,v])=>v).map(([k])=>k.replaceAll('_',' '));
    return '<tr><td><b>'+esc(p.profile_id||'Pending profile')+'</b><br>'+esc(p.display_name||'Member')+'</td><td>'+esc(m.role.replaceAll('_',' '))+'</td><td>'+esc(caps.join(', ')||'No permissions configured')+'</td><td>'+esc(m.status)+'</td></tr>';
   }).join('')+'</tbody></table>';
  }
  $('projectSelect').addEventListener('change',e=>{activeProject=e.target.value;const p=projects.find(x=>x.id===activeProject);$('activeProjectName').textContent=p?.name||'Select a project';loadInvestigation().catch(e=>msg(e.message,true));});
  $('runEnvironment').innerHTML='<option value="">No environment selected</option>'+envs.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('');
  refresh().then(()=>{const q=new URLSearchParams(location.search).get('project');if(q&&projects.some(p=>p.id===q)){$('projectSelect').value=q;activeProject=q;setSection('investigation');loadInvestigation()}});
  setSection('overview');
 }
 window.initReplixorWorkspace=init;
})();
