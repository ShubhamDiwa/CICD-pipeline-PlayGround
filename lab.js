const $=id=>document.getElementById(id),modal=document.querySelector('dialog'),src=$('source')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const stages=['Workflow validation','Checkout repository','Set up Java','Run unit tests','Android lint','Build debug APK','Upload artifact']
const path='app/build/outputs/apk/debug/app-debug.apk'
const base=`name: Android CI
on: [push]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '25'
`
const drafts=[base+'      # Add tests, lint, build and upload here',base+`      - run: ./gradlew testDebugUnitTest
      - run: ./gradlew lintDebug
      - run: ./gradlew assembleRelease
      - uses: actions/upload-artifact@v4
        with:
          name: tester-apk
          path: app/build/outputs/apk/release/app-release.apk`,'']
let data={drafts:[...drafts],runs:[],completed:[],live:null,previous:null,testing:null,index:0}
try{Object.assign(data,JSON.parse(localStorage.getItem('pipelineLab1')))}catch{}
function save(){try{localStorage.setItem('pipelineLab1',JSON.stringify(data));$('save').textContent='Saved locally'}catch{$('save').textContent='Session only'}}
function paint(){
 $('nums').textContent=src.value.split('\n').map((_,i)=>i+1).join('\n')
 $('paint').innerHTML=esc(src.value).replace(/^(\s*(?:- )?[\w-]+:|\s*#.*)$/gm,'<em>$1</em>').replace(/^( *(- )?[\w-]+:)/gm,'<i>$1</i>')+'\n'
 src.onscroll()
}
src.onscroll=()=>{$('paint').scrollTop=$('nums').scrollTop=src.scrollTop;$('paint').scrollLeft=src.scrollLeft}
src.oninput=()=>{data.drafts[data.index]=src.value;paint();save()}
src.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();src.setRangeText('  ',src.selectionStart,src.selectionEnd,'end');src.oninput()}}
function load(){ $('mission').selectedIndex=data.index;src.value=data.drafts[data.index];paint();draw();channels()}
$('mission').onchange=e=>{data.index=e.target.selectedIndex;save();load();brief()}
function resetDraft(){if(confirm('Replace this draft with the starting file?')){data.drafts[data.index]=drafts[data.index];save();load()}}
function show(title,html){$('title').textContent=title;$('body').innerHTML=html;modal.showModal()}
function brief(){show('Release ticket · AND-'+(101+data.index),'<p>'+['Your team has configured the runner. Finish the workflow for Pocket Counter.','A teammate handed you a failing workflow. Find the first failing job and check what the next job expects.','Create .github/workflows/android.yml from an empty file. Use the field guide for individual commands.'][data.index]+'</p><b>Acceptance criteria</b><ol><li>On push, run a build job on ubuntu-latest.</li><li>Check out code and configure Temurin 25.</li><li>Run debug unit tests, then lint. Build a debug APK and upload it as tester-apk.</li><li>Send the artifact to internal testing. Review QA before production.</li></ol><button class="primary" onclick="modal.close();src.focus()">Edit workflow</button>')}
function guide(){show('Field guide · Android CI','<p>This sandbox supports one ordered GitHub Actions job. Extra steps and alternative actions are outside this exercise. The runner includes the SDK and an executable Gradle wrapper.</p><b>Workflow structure</b><pre>'+base+'</pre><p>Append each command as a separate step using the same indentation as checkout. YAML uses spaces. The optional :app: prefix selects the app module.</p><pre>      - run: ./gradlew testDebugUnitTest</pre><p>Use lintDebug for static analysis and assembleDebug for packaging. A release variant would require a separate signing process.</p><b>Artifact step</b><pre>      - uses: actions/upload-artifact@v4\n        with:\n          name: tester-apk\n          path: '+path+'</pre><p>CI validates each change. Delivery keeps a tested artifact ready for release. Promote the same build ID so QA and users get identical bits.</p>')}
const hints=['Check indentation and use on: [push], jobs.build and runs-on: ubuntu-latest.','Start steps with - uses: actions/checkout@v4','Use actions/setup-java@v4 with distribution: temurin and java-version: "25".','Add - run: ./gradlew testDebugUnitTest under steps.','Run ./gradlew lintDebug as a separate step.','The tester needs a debug variant. Use ./gradlew assembleDebug.','Upload tester-apk with actions/upload-artifact@v4. Copy the generated path from the build log.']
function check(yaml){
 let w
 try{w=jsyaml.load(yaml,{schema:jsyaml.JSON_SCHEMA})}catch(e){return [0,e.message]}
 let job=w?.jobs?.build,s=job?.steps,on=w?.on
 if(!(on==='push'||Array.isArray(on)&&on.includes('push')||on&&typeof on==='object'&&Object.hasOwn(on,'push')))return [0,'No push trigger found.']
 if(Object.keys(w.jobs||{}).length!==1||Object.keys(job||{}).some(k=>!['runs-on','steps','name'].includes(k)))return [0,'Use one build job without conditions or extra jobs.']
 if(job?.['runs-on']!=='ubuntu-latest'||!Array.isArray(s))return [0,'Expected jobs.build with runs-on: ubuntu-latest and a steps list.']
 for(let i=0;i<6;i++){
  let a=s[i],c=a?.with
  if(!a||typeof a!=='object')return [i+1,'Missing step for '+stages[i+1]+'.']
  if(Object.keys(a).some(k=>!['name','uses','run','with'].includes(k))||('uses'in a)===('run'in a))return [i+1,'Use either run or uses. Conditional steps are unsupported.']
  if(i===0&&a.uses!=='actions/checkout@v4')return [1,'Repository unavailable. Expected checkout@v4.']
  if(i===1&&(a.uses!=='actions/setup-java@v4'||c?.distribution!=='temurin'||String(c?.['java-version'])!=='25'))return [2,'Runner requires Temurin JDK 25 via setup-java@v4.']
  if(i>=2&&i<=4){
   let task=['testDebugUnitTest','lintDebug','assembleDebug'][i-2]
   if(typeof a.run!=='string'||!['./gradlew '+task,'./gradlew :app:'+task].includes(a.run.trim()))return [i+1,'Received '+String(a.run||a.uses).slice(0,120)+'. Expected '+stages[i+1]+' for the debug variant.']
  }
  if(i===5&&(a.uses!=='actions/upload-artifact@v4'||c?.name!=='tester-apk'||c?.path!==path||s.length!==6))return [6,'Expected a final upload-artifact@v4 step named tester-apk pointing to the generated file.']
 }
 return [7,'']
}
function hint(){let [i]=check(src.value);show('Hint · '+(stages[i]||'Release'),esc(hints[i]||'Run this workflow and manage the release below.'))}
const out=['Workflow accepted · push → build','Checked out main · Pocket Counter','Temurin 25 ready','2 tests passed · 0 failed','0 errors · lint-results-debug.html','Generated '+path,'Published tester-apk']
function draw(n=0,error='',done=false){
 let state=done?error?'Failed':'Passed':n?'Running':'Idle'
 $('badge').textContent=state;$('badge').className=done?error?'fail':'ok':n?'busy':''
 $('steps').innerHTML=stages.map((s,i)=>{
 let mode=i<n?'ok':i===n&&error?'fail':i===n&&n?'busy':''
 return '<div class="step '+mode+'"><span>'+({ok:'✓',fail:'×',busy:'…'}[mode]||i+1)+'</span><b>'+s+'</b><small>'+({ok:'Passed',fail:'Failed',busy:'Running'}[mode]||(error?'Skipped':'Waiting'))+'</small></div>'}).join('')
 $('logs').textContent='>_  Job log\n'+(out.slice(0,n).join('\n')+(error?'\nERROR · '+error:'')||'Run your workflow to see output here.')
 $('logs').scrollTop=$('logs').scrollHeight
}
async function execute(){
 const yaml=src.value,[n,error]=check(yaml),id=(data.runs[0]?.id||0)+1
 $('run').disabled=$('mission').disabled=src.readOnly=true
 document.querySelector('.editor .row button').disabled=true
 for(let i=1;i<=n;i++){draw(i);await new Promise(r=>setTimeout(r,430))}
 draw(n,error,true)
 data.runs.unshift({id,yaml,error,n,index:data.index});data.runs.length=Math.min(40,data.runs.length)
 save();channels()
 $('run').disabled=$('mission').disabled=src.readOnly=false
 document.querySelector('.editor .row button').disabled=false
 if(!error)deploy()
}
function historyView(){show('Run history',data.runs.map(r=>'<details><summary>#'+r.id+' · Lab 0'+(r.index+1)+' · '+(r.error?'Failed · '+stages[r.n]:'Passed')+'</summary><pre>'+esc(r.error+'\n'+r.yaml)+'</pre></details>').join('<hr>')||'No runs yet. Run a workflow to capture a snapshot.')}
function channels(){
 $('progress').textContent=data.completed.length+' of 3 labs shipped'
 $('channels').innerHTML=['testing','live','previous'].map((k,i)=>'<div>'+['Internal testing','Production','Previous'][i]+' &nbsp; <b>'+(data[k]?'#'+data[k].id:'—')+'</b></div>').join('')
}
function deploy(){
 let r=data.runs.find(x=>!x.error),t=data.testing
 show('Release manager','<p>Simulated channels · no real uploads</p>'+
 (r?'<b>Latest green build #'+r.id+'</b> · tester-apk<br>':'Pass all seven stages to create your first artifact.<br>')+
 (r&&r.id!==t?.id?'<button class="primary" onclick="move(1)">Send #'+r.id+' to internal testing</button>':'')+
 (t?'<p>Testing #'+t.id+' · '+(t.qa?'QA passed · three taps displayed 3 and rotation preserved the count.':'Waiting for device checks.')+'</p>'+(!t.qa?'<button onclick="move(2)">Run simulated smoke test</button>':data.live?.id!==t.id?'<button class="primary" onclick="move(3)">Approve #'+t.id+' for production</button>':''):'')+
 '<p>Production · '+(data.live?'Live #'+data.live.id:'Empty')+'</p>'+(data.previous?'<button onclick="move(4)">Roll back to #'+data.previous.id+'</button>':''))
}
function move(k){
 if(k===1){let {id,index}=data.runs.find(x=>!x.error);data.testing={id,index}}
 if(k===2)data.testing.qa=true
 if(k===3&&data.testing?.qa){data.previous=data.live;data.live=data.testing;if(!data.completed.includes(data.live.index))data.completed.push(data.live.index)}
 if(k===4){data.live=data.previous;data.previous=null}
 save();channels();deploy()
}
load()

