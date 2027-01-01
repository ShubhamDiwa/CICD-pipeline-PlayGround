const $=id=>document.getElementById(id),modal=document.querySelector('dialog'),src=$('source')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function paint(){
 $('nums').textContent=src.value.split('\n').map((_,i)=>i+1).join('\n')
 $('paint').innerHTML=esc(src.value).replace(/^(\s*(?:- )?[\w-]+:|\s*#.*)$/gm,'<em>$1</em>').replace(/^( *(- )?[\w-]+:)/gm,'<i>$1</i>')+'\n'
 src.onscroll()
}
src.onscroll=()=>{$('paint').scrollTop=$('nums').scrollTop=src.scrollTop;$('paint').scrollLeft=src.scrollLeft}


let p,d,file,running=false
$('project').innerHTML=projects.map(p=>'<option>'+p.repo+' · '+p.stack+'</option>').join('')
function starter(){
 const i=$('mission').selectedIndex
 return {yaml:[p.base+'      # Add your steps here',p.fixed.replace('path: '+p.path,'path: out/missing.zip'),''][i],code:i===1?p.source.replace('+ 1','+ 2'):p.source}
}
function storageKey(){return 'lab2:'+p.repo+':'+$('mission').selectedIndex}
function save(){
 try{
  localStorage.setItem(storageKey(),JSON.stringify(d))
  localStorage.setItem('lab2:last',JSON.stringify([$('project').selectedIndex,$('mission').selectedIndex]))
  $('save').textContent='Saved locally'
 }catch{$('save').textContent='Session only'}
}
function switchLab(){
 p=projects[$('project').selectedIndex]
 d={...starter(),runs:[],counter:0}
 try{Object.assign(d,JSON.parse(localStorage.getItem(storageKey())))}catch{}
 $('task').textContent=['Finish the workflow. Run checks, build '+p.artifact+' and promote it through staging.','Investigate two regressions. Run the existing workflow, fix the source and inspect the upload path.','Write a push workflow from scratch. Try separate verify and package jobs linked with needs.'][$('mission').selectedIndex]
 openFile('yaml');render(d.runs[0]);channels();save()
}
$('project').onchange=$('mission').onchange=switchLab
function openFile(f){
 file=f
 $('files').innerHTML=['yaml','code'].map((key,i)=>'<button class="'+(f===key?'selected':'')+'" data-file="'+key+'">'+[ '.github/workflows/ci.yml',p.file ][i]+'</button>').join('')
 for(const b of $('files').children)b.onclick=()=>openFile(b.dataset.file)
 src.value=d[f];src.scrollTop=src.scrollLeft=0;paint()
}
src.oninput=()=>{d[file]=src.value;paint();save()}
src.onkeydown=e=>{if(e.key==='Tab'&&!src.readOnly){e.preventDefault();src.setRangeText('  ',src.selectionStart,src.selectionEnd,'end');src.oninput()}}
function resetDraft(){if(!running&&confirm('Reset both files in this exercise? Run history will stay.')){Object.assign(d,starter());openFile('yaml');save()}}
function show(title,html){$('title').textContent=title;$('body').innerHTML=html;modal.showModal()}
function brief(){show(p.repo+' · Issue #'+($('mission').selectedIndex+1),'<p>'+ $('task').textContent+'</p><ol><li>Trigger on push to main using ubuntu-latest.</li><li>Check out the repository and set up '+p.tool+' '+p.version+'.</li><li>Install dependencies if needed. Run tests and lint before packaging.</li><li>Publish <b>'+p.path+'</b> as <b>'+p.artifact+'</b>.</li><li>Deploy to staging, smoke test and approve production.</li></ol><p>Acceptance test: '+p.smoke+'. Expect a count of 3.</p><button class="primary" onclick="guide()">Command reference</button>')}
function guide(){show('Field guide · '+p.stack,'<p>Commit &amp; run simulates a push of both files. Click a step for its log. After a failure, edit the files and commit again.</p><b>Runner setup</b><pre>'+esc(p.base)+'</pre><b>Available shell commands</b><pre>'+p.commands.join('\n')+'</pre><p>Use a separate <code>- run: command</code> for each command, or a multiline run block. Only the listed commands are modeled.</p><b>Publish in the build job</b><pre>'+p.upload+'</pre><b>Multiple jobs</b><pre>  package:\n    needs: verify\n    runs-on: ubuntu-latest\n    steps:\n      # Repeat checkout, setup and installation</pre><p>Jobs run in dependency order. Checks carry over via needs. Files do not. Deployments use manual environment gates outside YAML.</p><p>Source exercise: change only the arithmetic after return count. This sandbox models an increment function and a subset of Actions YAML. It does not run arbitrary code or contact GitHub.</p>')}
function hint(){
 const s=simulate(p,d.yaml,d.code).at(-1)
 show('Troubleshooting',s.error?'<pre>'+esc(s.log)+'</pre><p>'+(s.log.includes('Assertion')?'Open '+p.file+' and check how much a single call adds.':'Compare your current step with the field guide. Check indentation, exact versions and output paths.')+'</p><button onclick="guide()">Open field guide</button>':'Checks look good. Commit both files and open Environments to stage the build.')
}
function render(r,n=r?.steps.length){
 const steps=r?.steps||[],last=steps[n-1],finished=r&&n===steps.length
 $('heading').textContent=r?'Actions · Run #'+r.id:'Actions · New workflow'
 $('badge').className=!r?'':finished?last.error?'fail':'ok':'busy'
 $('badge').textContent=!r?'Idle':finished?last.error?'Failed':'Passed':'Running'
 $('steps').innerHTML=!r?'<div class="empty"><b>Waiting for a push</b><p>Edit the workflow on the left, then choose Commit &amp; run. Select a job step here to inspect its output.</p><button onclick="brief()">Read issue →</button></div>':steps.slice(0,n).map((s,i)=>(s.job!==steps[i-1]?.job?'<div class="job">⑂ &nbsp;'+esc(s.job)+'</div>':'')+'<button class="step '+(s.error?'fail':'ok')+'" data-index="'+i+'"><span>'+(s.error?'×':'✓')+'</span><b>'+esc(s.label)+'</b><small>'+(s.error?'Failed':'Passed')+'</small></button>').join('')
 for(const b of $('steps').querySelectorAll('button[data-index]'))b.onclick=()=>inspect(steps[+b.dataset.index])
 inspect(last);$('steps').scrollTop=$('steps').scrollHeight
 if(finished&&!last.error)$('logs').insertAdjacentHTML('beforeend','<br><button class="primary" onclick="deploy()">Review deployment →</button>')
}
function inspect(s){$('logs').textContent=s?'> '+s.label+'\n'+(s.error?'Error: ':'')+s.log:'>_ Job log\nNo output yet.'}
async function execute(){
 if(running)return
 running=true
 const controls=[...document.querySelectorAll('.repo button,.release button'),$('project'),$('mission'),$('run'),document.querySelector('.editor .row button')]
 controls.forEach(b=>b.disabled=true);src.readOnly=true
 const r={id:++d.counter,yaml:d.yaml,code:d.code,steps:simulate(p,d.yaml,d.code)}
 for(let n=1;n<=r.steps.length;n++){render(r,n);if(n<r.steps.length)await new Promise(resolve=>setTimeout(resolve,300))}
 d.runs.unshift(r);d.runs.splice(20);save();channels()
 controls.forEach(b=>b.disabled=false);src.readOnly=running=false
}
function historyView(){show('Run history · '+p.repo,d.runs.map(r=>'<details><summary>#'+r.id+' · main · '+(r.steps.at(-1).error?'Failed':'Passed')+'</summary><pre>'+esc(r.steps.map(s=>s.job+' / '+s.label+'\n'+s.log).join('\n\n'))+'</pre><pre>'+esc(r.yaml+'\n\n'+r.code)+'</pre></details>').join('')||'Commit your first workflow to see a run here.')}
function channels(){
 $('progress').textContent=d.live?'Production #'+d.live:d.testing?'Staging #'+d.testing:'Awaiting release'
 $('channels').innerHTML=['testing','live','previous'].map((k,i)=>'<div>'+['Staging','Production','Previous'][i]+' &nbsp; <b>'+(d[k]?'#'+d[k]:'—')+'</b></div>').join('')
}
function deploy(){
 const r=d.runs[0],t=d.testing
 show('Environments · '+p.repo,'<p>Simulated release of '+p.artifact+'</p>'+
 (!r||r.steps.at(-1).error?'The latest run must pass to stage a new artifact.':r.id!==t?'<button class="primary" onclick="move(1)">Deploy #'+r.id+' to staging</button>':'')+
 (t?'<p>Staging #'+t+' · '+(d.qa?'Passed · '+p.smoke+' → count = 3':'Waiting for smoke test')+'</p>'+(!d.qa?'<button onclick="move(2)">Run smoke test</button>':d.live!==t?'<button class="primary" onclick="move(3)">Approve #'+t+' for production</button>':''):'')+
 '<p>Production · '+(d.live?'Live #'+d.live:'Empty')+'</p>'+(d.previous?'<button onclick="move(4)">Rollback to #'+d.previous+'</button>':''))
}
function move(k){
 if(k===1&&!d.runs[0].steps.at(-1).error){d.testing=d.runs[0].id;d.qa=false}
 if(k===2&&d.testing)d.qa=true
 if(k===3&&d.qa){d.previous=d.live;d.live=d.testing}
 if(k===4&&d.previous){d.live=d.previous;d.previous=null}
 save();channels();deploy()
}
try{const [i,j]=JSON.parse(localStorage.getItem('lab2:last'));$('project').selectedIndex=i;$('mission').selectedIndex=j}catch{}
switchLab()


