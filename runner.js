// These fixtures describe simulated repositories. Never execute submitted commands.
const projects = [
 ['Android','pocket-counter','java',25,'Counter.java','public class Counter {\n    public static int next(int count) {\n        return count + 1;\n    }\n}', '', './gradlew testDebugUnitTest','./gradlew lintDebug','./gradlew assembleDebug','app/build/outputs/apk/debug/app-debug.apk','tester-apk','Tap the counter three times'],
 ['Node.js','cart-web','node',22,'cart.js','export function addItem(count) {\n  return count + 1;\n}', 'npm ci','npm test','npm run lint','npm run build','dist/','web-dist','Add three items to a cart'],
 ['Python','queue-api','python','3.12','queue_api.py','def enqueue(count):\n    return count + 1','pip install -r requirements.txt','pytest','ruff check .','python -m build','dist/','python-dist','Enqueue three requests'],
 ['Go','metrics-service','go','1.23','metrics.go','package metrics\n\nfunc Increment(count int) int {\n    return count + 1\n}','go mod download','go test ./...','go vet ./...','go build -o bin/server ./cmd/server','bin/server','server','Send three metric events'],
 ['Java','orders-service','java',21,'Orders.java','public class Orders {\n    public static int add(int count) {\n        return count + 1;\n    }\n}', '', 'mvn test','mvn checkstyle:check','mvn package','target/orders.jar','orders','Create three orders']
].map(([stack,repo,tool,version,file,source,install,test,lint,build,path,artifact,smoke])=>{
 const setup='actions/setup-'+tool+'@'+(tool==='java'?4:5)
 const options=(tool==='java'?'          distribution: temurin\n':'')+'          '+tool+'-version: "'+version+'"'
 const base='name: '+stack+' CI\non: [push]\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: '+setup+'\n        with:\n'+options+'\n'
 const commands=[install,test,lint,build].filter(Boolean)
 const upload='      - uses: actions/upload-artifact@v4\n        with:\n          name: '+artifact+'\n          path: '+path
 const fixed=base+commands.map(c=>'      - run: '+c+'\n').join('')+upload
 return {stack,repo,tool,version,file,source,install,test,lint,build,path,artifact,smoke,setup,base,commands,upload,fixed}
})
function simulate(p,yaml,code){
 const steps=[]
 let job='Actions',label='Validate workflow'
 const pass=log=>steps.push({job,label,log})
 const requireStep=(ok,msg)=>{if(!ok)throw Error(msg)}
 const map=o=>o&&typeof o==='object'&&!Array.isArray(o)
 function keys(o,list){
   requireStep(map(o),'Expected a YAML mapping.')
   for(const key of Object.keys(o))requireStep(list.includes(key),'Unsupported field: '+key+'. See Field guide for the supported subset.')
 }
 try{
  const w=jsyaml.load(yaml,{schema:jsyaml.JSON_SCHEMA})
  keys(w,['name','on','jobs'])
  const on=w.on
  requireStep(on==='push'||Array.isArray(on)&&on.includes('push')||map(on)&&Object.hasOwn(on,'push')&&on.push===null,'No matching trigger. This exercise simulates a push to main. Use on: [push].')
  requireStep(map(w.jobs)&&Object.keys(w.jobs).length,'No jobs found under jobs:')
  const pending=new Set(Object.keys(w.jobs)),done=new Map()
  requireStep(pending.size<=8,'Limit: 8 jobs.')
  const needs=id=>[w.jobs[id]?.needs??[]].flat()
  pass('push · main · '+p.repo+' · '+pending.size+' job(s)')
  while(pending.size){
   label='Resolve dependencies'
   let id=[...pending].find(k=>needs(k).every(n=>done.has(n)))
   requireStep(id,'Circular or unknown needs dependency: '+[...pending].join(', '))
   job=id
   const j=w.jobs[id]
   label='Set up job'
   keys(j,['name','runs-on','needs','steps'])
   requireStep(/^[a-zA-Z_][\w-]*$/.test(id)&&j['runs-on']==='ubuntu-latest','Expected a valid job ID and runs-on: ubuntu-latest.')
   requireStep(Array.isArray(j.steps)&&j.steps.length&&j.steps.length<=30,'Expected 1–30 steps.')
   let checked=false,ready=false,installed=!p.install,built=false
   const gates=new Set(needs(id).flatMap(n=>[...done.get(n)]))
   pass('ubuntu-latest · clean workspace · needs: '+(needs(id).join(', ')||'none'))
   for(const s of j.steps){
    label=String(s?.name||s?.run||s?.uses||'Invalid step').slice(0,90)
    keys(s,['name','run','uses','with'])
    requireStep(('run'in s)!==('uses'in s),'Specify one run or uses per step.')
    let a=s.uses,c=s.with||{}
    if(a==='actions/checkout@v4'){checked=true;pass('Checked out main');continue}
    if(a===p.setup){
     requireStep(String(c[p.tool+'-version'])===String(p.version)&&(p.tool!=='java'||c.distribution==='temurin'),'Runtime mismatch. Expected '+p.tool+' '+p.version+(p.tool==='java'?' (temurin)':''))
     ready=true;pass(p.tool+' '+p.version+' ready');continue
    }
    if(a==='actions/upload-artifact@v4'){
     requireStep(built,'No build output in this job. Each job starts with a clean workspace.')
     requireStep(c.path===p.path&&c.name===p.artifact,'Artifact mismatch. Requested '+String(c.path)+' as '+String(c.name)+'. Check the build log and ticket.')
     gates.add('upload');pass('Stored '+p.artifact+' from '+p.path);continue
    }
    requireStep(typeof s.run==='string'&&!s.with,'Unsupported action: '+String(a))
    for(let cmd of s.run.trim().split('\n')){
     cmd=cmd.trim().replace('./gradlew :app:','./gradlew ')
     label=cmd.slice(0,90)
     requireStep(checked&&ready,'Missing repository or runtime. Check checkout and setup in this job.')
     requireStep(p.commands.includes(cmd),'Command outside the simulator: '+label+'\nSee the repository command reference.')
     if(cmd===p.install){installed=true;pass('Dependencies restored');continue}
     requireStep(installed,'Dependencies missing on this runner. Install packages before running checks.')
     if(cmd===p.test){
      const expression=code.match(/return count ([+-]) (\d+)/)
      requireStep(expression&&code.trim()===p.source.replace('count + 1',expression[0].slice(7)),'Unsupported source change in '+p.file+'. Edit only the arithmetic in the return statement.')
      const delta=Number(expression[1]+expression[2])
      requireStep(delta===1,p.file+' · increment(0)\nAssertion failed: expected 1, received '+delta+'\n1 failed · exit code 1')
      gates.add('test');pass('2 passed · increment(0) = 1 · increment(9) = 10')
     }else if(cmd===p.lint){gates.add('lint');pass('Static checks passed')}
     else{
      requireStep(gates.has('test')&&gates.has('lint'),'Release policy: test and lint must pass first. Use needs for upstream checks.')
      built=true;pass('Created '+p.path)
     }
    }
   }
   pending.delete(id);done.set(id,gates)
  }
  job='Actions';label='Release checks'
  requireStep([...done.values()].some(g=>g.has('upload')),'No artifact published. Check the required steps in the ticket.')
  pass('Artifact ready for staging · '+p.artifact)
 }catch(e){steps.push({job,label,error:true,log:String(e.message).slice(0,650)})}
 return steps
}
