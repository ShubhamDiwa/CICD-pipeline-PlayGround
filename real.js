(()=>{
const upstream='ShubhamDiwa/CICD-pipeline-PlayGround'
let account={}
async function request(data){
 const res=await fetch('/api/github',{method:'POST',headers:{'Content-Type':'application/json','X-Play':'1'},body:JSON.stringify(data)})
 const value=await res.json()
 if(!res.ok)throw Error(value.error||'GitHub request failed.')
 return value
}
async function connect(panel,editor){
 try{account=await (await fetch('/api/github?session',{cache:'no-store'})).json()}catch{account={}}
 if(!panel.isConnected)return
 if(!account.configured){
  panel.textContent='GitHub sign-in is awaiting app configuration. You can still copy YAML to GitHub and check run status here.'
  return
 }
 if(!account.login){
  panel.innerHTML='<a class="cta" href="/api/github?login">Sign in with GitHub</a> <span>Commit to your fork and read job logs here.</span>'
  if(location.search.includes('auth=retry'))panel.append(' Sign-in was cancelled or expired. Please retry.')
  return
 }
 panel.innerHTML='<b></b> · '+link('https://github.com/apps/'+encodeURIComponent(account.app)+'/installations/new','Give access only to your practice fork')+' <button id="disconnect">Sign out</button>'
 panel.querySelector('b').textContent='@'+account.login
 $('disconnect').onclick=async()=>{try{await request({action:'logout'});location.replace('/?signedout=1#real');location.reload()}catch{panel.append(' Sign-out failed. Try again.')}}
 if(!$('fork').value)$('fork').value=account.login+'/'+(account.login.toLowerCase()==='shubhamdiwa'?'cicdplay-smoke-test':upstream.split('/')[1])
 $('fork').oninput()
}
function bindCommit(slug,id,editor){
 const box=$('direct')
 box.replaceChildren()
 if(!account.login||!slug||slug.split('/')[0].toLowerCase()!==account.login.toLowerCase())return
 box.innerHTML='<button class="cta" id="loadFile">Load from GitHub</button><div id="publish" hidden><label for="message">Commit message</label><input id="message" maxlength="140"><button class="primary" id="commit">Commit to main</button></div><p role="status" id="response"></p>'
 const status=$('response'),publish=$('publish'),commit=$('commit'),msg=$('message'),load=$('loadFile')
 const path=slug+' → main → .github/workflows/'+id+'.yml'
 msg.value='Update '+id+' CI workflow'
 let base
 async function perform(action){
  const draft=editor.value
  if(action==='commit'){
   if(!draft.trim()||!msg.value.trim()||draft===base.yaml){status.textContent='Edit the workflow and enter a commit message.';return}
   if(!confirm('Publish this workflow to '+path+'?\n\n'+msg.value+'\n\nThe file will be public. GitHub may run its commands immediately.'))return
  }
  commit.disabled=load.disabled=editor.readOnly=true
  status.textContent=action==='commit'?'Committing…':'Loading main…'
  try{
   const r=await request({action,track:id,slug,...(action==='commit'?{sha:base.sha,yaml:draft,message:msg.value}:{})})
   if(!box.isConnected||!status.isConnected)return
   if(action==='load'){
    if(r.yaml.length>editor.maxLength)throw Error('This workflow is too large for the editor.')
    if(editor.value!==r.yaml&&!confirm('Replace your local draft with the current GitHub workflow? Copy any unsaved edits first.')){status.textContent='Draft kept.';return}
    base=r;editor.value=r.yaml;editor.oninput();publish.hidden=false
    status.textContent='Loaded '+path+'. Review your changes before committing.'
   }else{
    base={sha:r.sha,yaml:draft}
    status.textContent='Committed '+r.commit.slice(0,7)+' to '+slug+'. Checking Actions below.'
    refresh(slug,id,++seq,r.commit)
   }
  }catch(e){status.textContent=e.message}
  finally{commit.disabled=load.disabled=editor.readOnly=false}
 }
 load.onclick=()=>perform('load');commit.onclick=()=>perform('commit')
}
function addLog(detail,slug,track,job){
 const button=document.createElement('button'),output=document.createElement('pre')
 button.className='cta';button.textContent='View job log';output.hidden=true
 button.onclick=async()=>{
  if(!output.hidden){output.hidden=true;button.textContent='View job log';return}
  output.hidden=false;button.disabled=true;output.textContent='Downloading from GitHub…'
  try{
   const log=await request({action:'log',slug,track,job:job.id})
   output.textContent=(log.truncated?'Showing the last 250 KB\n':'')+log.text
   output.scrollTop=output.scrollHeight
  }catch(e){output.textContent=e.message}
  finally{button.disabled=false;button.textContent='Hide log'}
 }
 detail.append(button,output)
}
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
 <div class="panel" id="account">Checking GitHub connection…</div>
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
 <p>Sign in and grant the app access to your fork. Load the file before editing, then commit to main. You can also copy YAML and edit it on GitHub.</p>
 <div id="direct"></div>
 <div id="editLink"></div>
 <details><summary>Debugging exercise</summary><p>Change <code>+ 1</code> to <code>+ 2</code> in ${source.split('/').pop()}. Commit to see an assertion fail. Read the failing test, fix the source and commit again.</p><div id="sourceLink"></div></details></section>
 <section class="panel"><h3>3 &nbsp; Inspect the real run</h3>
 <p>Refresh for the latest ${title} run on main. Signed-in fork owners can expand completed jobs to read logs here. Download artifacts on GitHub within three days.</p>
 <div id="runLinks"></div><button id="exampleRun">Check starter run</button><div id="result" aria-live="polite"></div></section>
 </div>
 <section class="panel realEditor"><div class="row"><b>Workflow editor</b><button id="restore">Load example</button></div>
 <div class="realPath">.github/workflows/${track}.yml</div>
 <textarea aria-label="GitHub Actions workflow" wrap="off" spellcheck="false" id="yaml" autocapitalize="off" maxlength="30000"></textarea>
 <div class="foot"><small id="notice" aria-live="polite">Browser draft</small><button id="blank">Clear</button><button class="primary" id="copy">Copy YAML</button></div>
 <div class="refs"><strong>${commands}</strong><p>Runner directory &nbsp; labs/${track}</p>
 ${link('https://github.com/'+upstream+'/tree/main/labs/'+track,'Starter files')} &nbsp; ${link('https://github.com/'+upstream+'/blob/main/labs/'+track+'/'+test,'Read tests')}</div></section>
 </div><footer>Drafts stay in this browser until you commit. Review every command. Use a dedicated public fork without secrets.</footer>`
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
  bindCommit(ok?slug:null,track,editor)
  if(ok)$('refresh').onclick=()=>refresh(slug,track,++seq)
 }
 $('fork').oninput()
 connect($('account'),editor)
}
async function refresh(slug,id,request,commit='',attempt=0){
 const result=$('result'),btn=slug===upstream?$('exampleRun'):$('refresh')
 btn.disabled=true;result.textContent='Reading public GitHub run…'
 const api='https://api.github.com/repos/'+slug+'/actions/'
 async function get(path){
  const res=await fetch(api+path,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error(res.status===404?'Workflow not found. Check the public fork, filename and Actions settings.':'GitHub API unavailable ('+res.status+'). Open Actions directly.')
  return res.json()
 }
 try{
  const r=(await get('workflows/'+id+'.yml/runs?branch=main&per_page=1'+(commit?'&head_sha='+commit:''))).workflow_runs[0]
  if(request!==seq)return
  if(commit&&(!r||r.status!=='completed')&&attempt<15){
   setTimeout(()=>{if(seq===request&&location.hash==='#real')refresh(slug,id,request,commit,attempt+1)},12000)
   if(!r){result.textContent='Waiting for GitHub to start '+commit.slice(0,7)+'…';return}
  }
  if(!r){result.textContent='No runs on main yet. Enable Actions and commit a change or choose Run workflow on GitHub.';return}
  if(request!==seq)return
  result.innerHTML='<p>'+esc(slug)+'</p>'+link('https://github.com/'+slug+'/actions/runs/'+Number(r.id),'Run #'+r.run_number+' · '+(r.conclusion||r.status))+'<p>'+esc(r.head_sha.slice(0,7)+' · '+new Date(r.created_at).toLocaleString())+'</p>'
  const jobs=(await get('runs/'+Number(r.id)+'/jobs')).jobs
  if(request!==seq)return
  for(const j of jobs){
   const detail=document.createElement('details');detail.open=j.conclusion==='failure'
   const summary=document.createElement('summary');summary.textContent=j.name+' · '+(j.conclusion||j.status);detail.append(summary)
   for(const s of j.steps||[]){const row=document.createElement('p');row.textContent=(s.conclusion||s.status)+' · '+s.name;detail.append(row)}
   if(account.login&&slug!==upstream&&j.status==='completed'&&slug.split('/')[0].toLowerCase()===account.login.toLowerCase()){
    detail.open=true;addLog(detail,slug,id,j)
   }
   result.append(detail)
  }
 }catch(e){result.append(document.createTextNode(' '+e.message+' Check GitHub directly using the Actions links.'))}
 finally{btn.disabled=false}
}
window.addEventListener('hashchange',mode);mode()
})()

