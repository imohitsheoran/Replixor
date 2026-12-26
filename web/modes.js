(()=> {
 const intake=document.getElementById('intake');
 if(!intake)return;
 const section=document.createElement('section');
 section.className='panel mode-hub';
 section.id='checkModes';
 section.innerHTML=`
 <div class="section-title"><div><p class="eyebrow">CHOOSE YOUR CHECK</p><h2>What do you want REPLIXOR to do?</h2><p>Choose the path that matches what you know. You can start without knowing technical crash details.</p></div><span class="tag">TWO CHECK MODES</span></div>
 <div class="mode-grid">
  <button type="button" class="mode-card selected" data-mode="claim" aria-pressed="true"><span class="mode-kicker">MAIN MODE</span><strong>I have the input that crashes it</strong><span>Check a specific crash claim using repeated runs and input controls.</span><em>Claim Check →</em></button>
  <button type="button" class="mode-card" data-mode="quick" aria-pressed="false"><span class="mode-kicker">LIMITED MODE</span><strong>Just check my program</strong><span>Quickly observe whether a program crashes during a few runs without input.</span><em>Quick Check →</em></button>
 </div>
 <div class="mode-note" id="modeNote" aria-live="polite">Claim Check can return VERIFIED, INCONCLUSIVE or NOT_TESTABLE. It does not determine root cause.</div>
 <div class="quick-panel" id="quickPanel" hidden>
  <h3>Quick Check</h3><p>Choose a program file. Quick Check does not search for new crashing inputs and cannot prove that a program is safe or bug-free.</p>
  <label class="file-button">Choose program<input id="quickBinary" type="file"></label><span id="quickBinaryName" class="file-meta">No program selected</span>
  <div class="quick-actions"><button type="button" class="primary" id="quickStart">Start Quick Check</button></div>
  <div class="result" id="quickResult" hidden aria-live="polite"></div>
  <p class="hint">Execution service is not connected yet. The buttons below are clearly marked sample previews and do not run your uploaded file.</p>
  <div class="actions"><button type="button" id="quickSampleCrash">Preview: crash observed</button><button type="button" id="quickSampleNormal">Preview: no crash observed</button></div>
 </div>`;
 intake.parentNode.insertBefore(section,intake);
 const claimPanels=[intake,document.getElementById('runGuide'),document.getElementById('report')];
 const note=document.getElementById('modeNote'),quick=document.getElementById('quickPanel');
 function mode(name){
  document.querySelectorAll('.mode-card').forEach(b=>{const on=b.dataset.mode===name;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
  const isQuick=name==='quick';
  claimPanels.forEach(p=>p.hidden=isQuick);
  quick.hidden=!isQuick;
  note.textContent=isQuick?'Quick Check reports only what happened during its limited runs: crash observed, no crash observed, or could not run. It never claims safety.':'Claim Check validates a specific crash claim using repeated runs and empty/zero-byte input controls. It does not determine root cause.';
  if(isQuick)quick.scrollIntoView({behavior:'smooth',block:'nearest'});else intake.scrollIntoView({behavior:'smooth',block:'start'});
 }
 document.querySelectorAll('.mode-card').forEach(b=>b.addEventListener('click',()=>mode(b.dataset.mode)));
 const picker=document.getElementById('quickBinary');
 picker.addEventListener('change',()=>document.getElementById('quickBinaryName').textContent=picker.files[0]?.name||'No program selected');
 document.getElementById('quickStart').addEventListener('click',()=>{
  const box=document.getElementById('quickResult');box.hidden=false;
  box.innerHTML='<h3>Quick Check is not connected yet</h3><p class="missing">'+(picker.files[0]?'Your file is selected, but REPLIXOR has no execution worker connected. Your file has not been run.':'Choose a program first. The selected file will not be executed until a worker is connected.')+'</p><p>For safety, this prototype will not pretend to execute an uploaded binary in the browser.</p>';
 });
 async function preview(path,label){
  const box=document.getElementById('quickResult');box.hidden=false;
  try{
   const response=await fetch(path);if(!response.ok)throw Error('Sample preview could not be loaded.');
   const d=await response.json();
   box.innerHTML='<h3>SAMPLE PREVIEW — '+label+'</h3><p>This is prepared demonstration data, not a run of your uploaded program.</p><div class="verdict">'+label+'</div><p>'+ (label==='Crash observed'?'The sample record contains a crash observation.':'The sample record contains no crash observation in its limited runs.')+'</p><p class="hint">No safety or bug-free conclusion is made.</p>';
  }catch(e){box.innerHTML='<h3>Preview unavailable</h3><p>'+e.message+'</p>';}
 }
 document.getElementById('quickSampleCrash').addEventListener('click',()=>preview('samples/quick-check-crash.json','Crash observed'));
 document.getElementById('quickSampleNormal').addEventListener('click',()=>preview('samples/quick-check-normal.json','No crash observed'));
 mode('claim');
})();