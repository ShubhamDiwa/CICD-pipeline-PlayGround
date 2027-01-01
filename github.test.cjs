const test=require('node:test')
const assert=require('node:assert/strict')
const handler=require('./api/github')
const origin='https://cicdcplay.vercel.app'
const slug='learner/ci'
async function invoke(url,body,cookie='',site=origin){
 const headers={}
 const res={setHeader:(k,v)=>headers[k]=v,status(n){this.code=n;return this},json(data){this.data=data},end(){}}
 await handler({url,method:body?'POST':'GET',body,headers:{origin:site,cookie,'content-type':'application/json','x-play':'1'}},res)
 return {...res,headers}
}
test('PKCE, fork ownership, workflow conflict checks, scoped reads and signed log redirects',async t=>{
 Object.assign(process.env,{PLAY_CLIENT_ID:'test',PLAY_CLIENT_SECRET:'fixture',PLAY_APP_SLUG:'test'})
 const login=await invoke('/api/github?login')
 const params=new URL(login.headers.Location).searchParams
 const before=login.headers['Set-Cookie'].split(';')[0]
 assert.equal(params.get('code_challenge_method'),'S256')
 assert.match((await invoke('/api/github?code=x&state=invalid',null,before)).headers.Location,/retry/)
 let put,owner=42,logged=false
 t.mock.method(global,'fetch',async(url,options)=>{
  url=String(url)
  if(url.endsWith('/access_token')){
   assert.ok(options.body.get('code_verifier'))
   return Response.json({access_token:'private-test-token'})
  }
  if(url==='https://example.blob.core.windows.net/log'){
   assert.equal(options.headers,undefined)
   logged=true
   return new Response('real job fixture')
  }
  assert.equal(options.headers.Authorization,'Bearer private-test-token')
  if(url.endsWith('/user'))return Response.json({id:42,login:'learner'})
  if(url.endsWith('/repos/'+slug))return Response.json({fork:true,owner:{id:owner},source:{full_name:'ShubhamDiwa/CICD-pipeline-PlayGround'},default_branch:'main',full_name:slug})
  if(url.endsWith('/actions/jobs/19/logs'))return Response.redirect('https://example.blob.core.windows.net/log')
  if(options.method==='PUT'){
   assert.ok(url.endsWith('/contents/.github/workflows/node.yml'))
   put=JSON.parse(options.body)
   return Response.json({content:{sha:'new'},commit:{sha:'abcdef'}})
  }
  return Response.json({sha:'old',content:'YWJj',type:'file',encoding:'base64',size:3})
 })
 const cb=await invoke('/api/github?code=x&state='+params.get('state'),null,before)
 const set=cb.headers['Set-Cookie'][1]
 assert.match(set,/Secure; HttpOnly; SameSite=Lax/)
 assert.ok(!set.includes('private-test-token'))
 const auth=set.split(';')[0]
 const post=change=>invoke('/api/github',{action:'load',slug,track:'node',...change},auth)
 assert.equal((await invoke('/api/github?session',null,auth)).data.login,'learner')
 assert.equal((await invoke('/api/github',{},auth,'https://other.example')).code,403)
 assert.equal((await invoke('/api/github',{},auth+'bad')).code,401)
 assert.equal((await post({slug:'stranger/ci'})).code,403)
 assert.equal((await post({track:'../other'})).code,403)
 owner=4;assert.equal((await post({})).code,403);owner=42
 assert.equal((await post({})).data.yaml,'abc')
 const edit={action:'commit',message:'test',yaml:'name: lab',sha:'stale'}
 assert.equal((await post(edit)).code,409)
 assert.equal(put,undefined)
 assert.equal((await post({...edit,sha:'old'})).data.commit,'abcdef')
 assert.equal(put.branch,'main');assert.equal(put.sha,'old')
 assert.equal((await post({action:'log',job:19})).data.text,'real job fixture')
 assert.ok(logged)
 assert.match((await post({action:'logout'})).headers['Set-Cookie'],/Max-Age=0/)
})
