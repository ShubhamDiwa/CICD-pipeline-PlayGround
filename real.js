(()=>{
const upstream='ShubhamDiwa/CICD-pipeline-PlayGround'
const tracks={
 node:['Node.js','Cart web','cart.js','cart.test.js','cart-web · HTML','npm test → npm run build'],
 python:['Python','Queue library','queue_api.py','test_queue.py','queue-wheel · WHL','unittest → pip wheel'],
 android:['Android','Pocket Counter','app/src/main/java/practice/counter/Counter.java','app/src/test/java/practice/counter/CounterTest.java','pocket-counter · APK','JUnit → lint → assembleDebug']
}
const read=k=>{try{return localStorage.getItem('real:'+k)}catch{return null}}
const store=(k,v)=>{try{localStorage.setItem('real:'+k,v);return true}catch{return false}}
const link=(href,label,cls='')=>'<a class="'+cls+'" target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+esc(label)+' ↗</a>'
let track=Object.hasOwn(tracks,read('track'))?read('track'):'node',seq=0
function mode(){
 const real=location.hash==='#real'
 $('simulation').hidden=real;$('real').hidden=!real
 $('simMode').classList.toggle('active',!real);$('realMode').classList.toggle('active',real)
 document.querySelectorAll('.simOnly').forEach(el=>el.hidden=real)
 document.querySelector('.sim').textContent=real?'●  GitHub Actions':'●  Simulated runner'
 if(real)renderReal()
}
function renderReal(){
 const [title,repo,source,test,artifact,commands]=tracks[track]
 $('real').innerHTML=`
 <div class="realTop"><div><div class="kicker">GITHUB ACTIONS &nbsp; / &nbsp; REAL BUILDS</div><h1>Build in your own repository</h1><p>Use a free GitHub account. No installation or access token required.</p></div>
 ${link('https://github.com/'+upstream+'/actions','Starter run history')}</div>
 <div id="tracks">${Object.entries(tracks).map(([id,[lang,name,,,output]])=>'<button data-track="'+id+'" aria-pressed="'+(id===track)+'"><span class="dot '+id+'"></span>'+lang+'<b>'+name+'</b><small>'+output+'</small></button>').join('')}</div>
 <div class="realGrid">
 <div class="instructions">
 <section class="panel"><h3>1 &nbsp; Create a public fork</h3>
 <p>Fork once for all three projects. In your copy, open Actions and enable workflows if prompted. Keep secrets and private code out of this public lab.</p>
 ${link('https://github.com/'+upstream+'/fork','Fork on GitHub','cta')}
 <label for="fork">Your GitHub repository URL or owner/repo</label>
 <input id="fork" placeholder="your-name/CICD-pipeline-PlayGround" autocomplete="off" spellcheck="false">
 <div id="forkNote"></div></section>
 <section class="panel"><h3>2 &nbsp; Commit your workflow</h3>
 <p>Write YAML here or edit the working example. Copy it, open the workflow in your fork, replace the file and commit to main. Change the workflow name to trigger your first push, or use Run workflow in GitHub Actions.</p>
 <div id="editLink"></div>
 <details><summary>Debugging exercise</summary><p>Change <code>+ 1</code> to <code>+ 2</code> in ${source.split('/').pop()}. Commit to see an assertion fail. Read the failing test, fix the source and commit again.</p><div id="sourceLink"></div></details></section>
 <section class="panel"><h3>3 &nbsp; Inspect the real run</h3>
 <p>Refresh to fetch the latest ${title} workflow on main. Open the run on GitHub for full logs and artifact downloads. Artifacts expire after three days.</p>
 <div id="runLinks"></div><button id="exampleRun">Check starter run</button><div id="result" aria-live="polite"></div></section>
 </div>
 <section class="panel realEditor"><div class="row"><b>Workflow editor</b><button id="restore">Load example</button></div>
 <div class="realPath">.github/workflows/${track}.yml</div>
 <textarea aria-label="GitHub Actions workflow" wrap="off" spellcheck="false" id="yaml" autocapitalize="off" maxlength="30000"></textarea>
 <div class="foot"><small id="notice" aria-live="polite">Browser draft</small><button id="blank">Clear</button><button class="primary" id="copy">Copy YAML</button></div>
 <div class="refs"><strong>${commands}</strong><p>Runner directory &nbsp; labs/${track}</p>
 ${link('https://github.com/'+upstream+'/tree/main/labs/'+track,'Starter files')} &nbsp; ${link('https://github.com/'+upstream+'/blob/main/labs/'+track+'/'+test,'Read tests')}</div></section>
 </div><footer>GitHub runs only what you commit. Review every command before running it. This page reads public run metadata and never submits your draft.</footer>`
 for(const el of $('tracks').children)el.onclick=()=>{track=el.dataset.track;store('track',track);renderReal()}
 const editor=$('yaml')
 editor.value=read(track)??starters[track]
 editor.oninput=()=>{$('notice').textContent=store(track,editor.value)?'Saved locally':'Session only'}
 editor.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();editor.setRangeText('  ',editor.selectionStart,editor.selectionEnd,'end');editor.oninput()}}
 function replaceDraft(v){if(editor.value&&editor.value!==v&&!confirm('Replace this workflow draft?'))return;editor.value=v;editor.oninput();editor.focus()}
 $('blank').onclick=()=>replaceDraft('')
 $('restore').onclick=()=>replaceDraft(starters[track])
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(editor.value);$('notice').textContent='Copied · paste on GitHub'}catch{editor.select();$('notice').textContent='Press Ctrl/Cmd + C'}}
 $('exampleRun').onclick=()=>refresh(upstream,track,++seq)
 $('fork').value=read('fork')||''
 $('fork').oninput=()=>{
  seq++
  let slug=$('fork').value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'')
  const ok=/^[a-z\d][a-z\d-]{0,38}\/[\w-][\w.-]{0,99}$/i.test(slug)&&slug.toLowerCase()!==upstream.toLowerCase()
  const base='https://github.com/'+slug
  store('fork',ok?slug:'')
  $('forkNote').textContent=ok?'Using '+slug:slug?'Enter your own fork, without branch or file paths.':'Enter your fork to unlock GitHub links.'
  $('editLink').innerHTML=ok?link(base+'/edit/main/.github/workflows/'+track+'.yml','Edit workflow on GitHub','cta'):''
  $('sourceLink').innerHTML=ok?link(base+'/edit/main/labs/'+track+'/'+source,'Edit source'):''
  $('runLinks').innerHTML=ok?'<button class="cta" id="refresh">Refresh status</button> '+link(base+'/actions/workflows/'+track+'.yml','Open Actions'):''
  $('result').textContent=''
  if(ok)$('refresh').onclick=()=>refresh(slug,track,++seq)
 }
 $('fork').oninput()
}
async function refresh(slug,id,request){
 const result=$('result'),btn=slug===upstream?$('exampleRun'):$('refresh')
 btn.disabled=true;result.textContent='Reading public GitHub run…'
 const api='https://api.github.com/repos/'+slug+'/actions/'
 async function get(path){
  const res=await fetch(api+path,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error(res.status===404?'Workflow not found. Check the public fork, filename and Actions settings.':'GitHub API unavailable ('+res.status+'). Open Actions directly.')
  return res.json()
 }
 try{
  const r=(await get('workflows/'+id+'.yml/runs?branch=main&per_page=1')).workflow_runs[0]
  if(!r){result.textContent='No runs on main yet. Enable Actions and commit a change or choose Run workflow on GitHub.';return}
  if(request!==seq)return
  result.innerHTML='<p>'+esc(slug)+'</p>'+link('https://github.com/'+slug+'/actions/runs/'+Number(r.id),'Run #'+r.run_number+' · '+(r.conclusion||r.status))+'<p>'+esc(r.head_sha.slice(0,7)+' · '+new Date(r.created_at).toLocaleString())+'</p>'
  const jobs=(await get('runs/'+Number(r.id)+'/jobs')).jobs
  if(request!==seq)return
  for(const j of jobs){
   const detail=document.createElement('details');detail.open=j.conclusion==='failure'
   const summary=document.createElement('summary');summary.textContent=j.name+' · '+(j.conclusion||j.status);detail.append(summary)
   for(const s of j.steps||[]){const row=document.createElement('p');row.textContent=(s.conclusion||s.status)+' · '+s.name;detail.append(row)}
   result.append(detail)
  }
 }catch(e){result.append(document.createTextNode(' '+e.message+' Check GitHub directly using the Actions links.'))}
 finally{btn.disabled=false}
}
window.addEventListener('hashchange',mode);mode()
})()

