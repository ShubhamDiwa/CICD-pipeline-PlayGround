const crypto=require('node:crypto')
const site='https://cicdcplay.vercel.app',callback=site+'/api/github'
const session='__Host-play',stateCookie='__Host-play-oauth'
const random=()=>crypto.randomBytes(32).toString('base64url')
const hash=v=>crypto.createHash('sha256').update(v).digest()
function fail(status,message){throw Object.assign(Error(message),{publicStatus:status})}
function cookie(name,value,ttl){
  return name+'='+value+'; Max-Age='+ttl+'; Path=/; Secure; HttpOnly; SameSite=Lax'
}
function seal(name,data,ttl,key){
  const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv)
  c.setAAD(Buffer.from(name))
  const body=JSON.stringify({...data,until:Date.now()+ttl*1000})
  return cookie(name,Buffer.concat([iv,c.update(body),c.final(),c.getAuthTag()]).toString('base64url'),ttl)
}
function read(req,name,key){
  try{
    const pair=(req.headers.cookie||'').split(/;\s*/).find(v=>v.startsWith(name+'='))
    if(!pair)return
    const b=Buffer.from(pair.slice(name.length+1),'base64url')
    const c=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
    c.setAAD(Buffer.from(name));c.setAuthTag(b.subarray(-16))
    const data=JSON.parse(Buffer.concat([c.update(b.subarray(12,-16)),c.final()]))
    if(data.until>Date.now())return data
  }catch{return undefined}
}
async function github(token,path,body,raw=false){
  const res=await fetch('https://api.github.com'+path,{
    method:body?'PUT':'GET',redirect:'manual',signal:AbortSignal.timeout(14000),
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'CICDPlay'},
    body:body?JSON.stringify(body):undefined
  })
  if(raw&&res.status===302)return res.headers.get('location')
  if(res.status===401)fail(401,'Session expired. Sign in again.')
  if([409,422].includes(res.status))fail(409,'GitHub rejected the update. Reload the file and check branch rules.')
  if([403,404].includes(res.status))fail(res.status,'Check app access to this fork, Actions settings and branch permissions. Logs may have expired.')
  if(!res.ok)fail(502,'GitHub could not complete the request. Check your fork before retrying.')
  return res.json()
}
async function jobLog(location){
  const url=new URL(location)
  if(url.protocol!=='https:'||!['.blob.core.windows.net','.actions.githubusercontent.com','.githubusercontent.com'].some(h=>url.hostname.endsWith(h)))fail(502,'Unsupported GitHub log host.')
  // Never forward the GitHub bearer token to the signed download.
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!res.ok)fail(502,'Log unavailable. Retry after the job finishes.')
  const reader=res.body.getReader()
  let tail=Buffer.alloc(0),count=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      count+=value.length
      if(count>16000000)fail(413,'Log exceeds 16 MB. Open the run on GitHub.')
      tail=Buffer.concat([tail,value]).subarray(-250000)
    }
  }finally{await reader.cancel()}
  return {text:tail.toString('utf8'),truncated:count>tail.length}
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  const send=(data,status=200)=>res.status(status).json(data)
  const redirect=url=>{res.setHeader('Location',url);res.status(303).end()}
  const id=process.env.PLAY_CLIENT_ID,secret=process.env.PLAY_CLIENT_SECRET,app=process.env.PLAY_APP_SLUG
  const configured=Boolean(id&&secret&&app)
  const key=configured&&hash('CICDPlay cookie v1 '+secret)
  const q=new URL(req.url,site).searchParams
  try{
    if(req.method==='GET'&&q.has('session')){
      const user=configured&&read(req,session,key)
      return send({configured,login:user?.login,app})
    }
    if(!configured)fail(503,'GitHub App setup is pending.')
    if(req.method==='GET'){
      if(q.has('login')){
        const state=random(),verifier=random()
        res.setHeader('Set-Cookie',seal(stateCookie,{state,verifier},600,key))
        return redirect('https://github.com/login/oauth/authorize?'+new URLSearchParams({
          client_id:id,redirect_uri:callback,state,code_challenge:hash(verifier).toString('base64url'),code_challenge_method:'S256'
        }))
      }
      const flow=read(req,stateCookie,key)
      res.setHeader('Set-Cookie',cookie(stateCookie,'',0))
      if(!flow||q.get('state')!==flow.state||!q.get('code'))return redirect('/?auth=retry#real')
      const exchange=await fetch('https://github.com/login/oauth/access_token',{
        method:'POST',headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000),
        body:new URLSearchParams({client_id:id,client_secret:secret,redirect_uri:callback,code:q.get('code'),code_verifier:flow.verifier})
      })
      const token=await exchange.json()
      if(!exchange.ok||!token.access_token)return redirect('/?auth=retry#real')
      const {login,id:userId}=await github(token.access_token,'/user')
      res.setHeader('Set-Cookie',[cookie(stateCookie,'',0),seal(session,{login,userId,token:token.access_token},Math.min(14400,token.expires_in||14400),key)])
      return redirect('/#real')
    }
    if(req.method!=='POST'||req.headers.origin!==site||req.headers['content-type']?.split(';')[0]!=='application/json'||req.headers['x-play']!=='1')fail(403,'Request rejected.')
    const {action,slug,track,sha,yaml,message,job}=req.body||{}
    if(action==='logout'){
      res.setHeader('Set-Cookie',cookie(session,'',0))
      return send({ok:true})
    }
    const user=read(req,session,key)
    if(!user)fail(401,'Sign in with GitHub first.')
    if(!['node','python','android'].includes(track)||typeof slug!=='string'||!/^[-\w]+\/[\w-][\w.-]{0,99}$/.test(slug)||slug.split('/')[0].toLowerCase()!==user.login.toLowerCase())fail(403,'Choose your own public practice fork.')
    const repo=await github(user.token,'/repos/'+slug)
    const practiceFork=repo.fork&&repo.source?.full_name.toLowerCase()==='shubhamdiwa/cicd-pipeline-playground'
    // The upstream owner cannot fork their own repo. Pin the isolated QA copy by immutable IDs.
    const ownerLab=repo.id===1520567564&&user.userId===133192309&&slug.toLowerCase()==='shubhamdiwa/cicdplay-smoke-test'
    if(repo.private||repo.owner.id!==user.userId||!(practiceFork||ownerLab)||repo.full_name.toLowerCase()!==slug.toLowerCase()||repo.default_branch!=='main')fail(403,'Only your public CICDPlay fork on main is supported.')
    const base='/repos/'+repo.full_name
    const path=base+'/contents/.github/workflows/'+track+'.yml'
    if(action==='log'){
      if(!Number.isSafeInteger(job)||job<1)fail(400,'Invalid job.')
      return send(await jobLog(await github(user.token,base+'/actions/jobs/'+job+'/logs',null,true)))
    }
    if(!['load','commit'].includes(action))fail(400,'Unknown operation.')
    const file=await github(user.token,path+'?ref=main')
    if(file.type!=='file'||file.encoding!=='base64'||file.size>90000)fail(400,'Expected a small workflow file.')
    const current=Buffer.from(file.content,'base64').toString('utf8')
    if(action==='load')return send({sha:file.sha,yaml:current})
    if(typeof yaml!=='string'||!yaml.trim()||yaml.length>30000||typeof message!=='string'||!message.trim()||message.length>140)fail(400,'Check the workflow and commit message.')
    if(sha!==file.sha)fail(409,'The workflow changed on GitHub. Copy your edits, then reload the file.')
    if(yaml===current)fail(400,'Make a change before committing.')
    const result=await github(user.token,path,{message:message.trim(),branch:'main',sha,content:Buffer.from(yaml).toString('base64')})
    return send({sha:result.content.sha,commit:result.commit.sha})
  }catch(e){
    if(req.method==='GET'&&q.has('code'))return redirect('/?auth=retry#real')
    return send({error:e.publicStatus?e.message:'GitHub request failed. Check the repository before retrying.'},e.publicStatus||502)
  }
}
