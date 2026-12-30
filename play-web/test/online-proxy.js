// Full production transport on private ports with a disposable pg cluster.
// The only stub is the Supabase Auth HTTP provider. No live credentials.
import assert from 'node:assert/strict'
import {execFileSync,fork,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {request} from 'node:https'
import {setTimeout as sleep} from 'node:timers/promises'
import {Client} from 'pg'
import {WebSocket} from 'ws'
import {newGame} from '../public/game.js'

const bin=process.env.PG_BIN
assert.ok(bin,'Set PG_BIN to a local PostgreSQL bin directory.')
const temp=mkdtempSync('/tmp/emberwake-proxy-')
const root=join(temp,'pg'),origin='https://127.0.0.1:4466'
const pg=(name,...args)=>execFileSync(join(bin,name),['-D',root,...args],{stdio:'pipe'})
const uri=role=>'postgresql://'+role+'@'+encodeURIComponent(temp)+'/postgres'
const db=new Client({connectionString:uri('postgres'),ssl:false})
let cluster,nginx,worker,ws,ca,cookie
const agent={ca:undefined,agent:false}
const email='test@example.org',hash='abc123'.repeat(10)
const hero={mask:2,eyes:3,dye:4},profile={name:'Ash',hero}
async function page(path){
  const req=request(origin+path,{...agent,headers:cookie?{cookie}:{}})
  req.end()
  const [res]=await once(req,'response')
  const chunks=[]
  for await(const c of res)chunks.push(c)
  assert.equal(res.statusCode,200,path)
  assert.match(res.headers['content-type'],/^text\/html/)
  return Buffer.concat(chunks).toString()
}
async function http(path,body,status=200,headers={}){
  const req=request(origin+'/api/'+path,{...agent,method:body?'POST':'GET',headers:{
    origin,'Content-Type':'application/json',...(cookie?{cookie}:{}),...headers
  }})
  req.end(body&&JSON.stringify(body))
  const [res]=await once(req,'response')
  const chunks=[]
  for await(const c of res)chunks.push(c)
  assert.equal(res.statusCode,status,path)
  assert.equal(res.headers['cache-control'],'no-store')
  const data=JSON.parse(Buffer.concat(chunks))
  const set=res.headers['set-cookie']
  const paired=path==='auth/pair'&&body?.action==='finish'
  if(status===200&&(paired||path==='auth/verify'||path==='auth/logout')){
    assert.deepEqual(data,{ok:true})
    assert.equal(set.length,1)
    const [pair,...flags]=set[0].split('; ')
    assert.ok(flags.includes('Path=/')&&flags.includes('HttpOnly')&&flags.includes('Secure')&&flags.includes('SameSite=Lax'))
    assert.ok(!flags.some(f=>/^Domain=/i.test(f)))
    if(paired||path==='auth/verify'){
      assert.match(pair,/^__Host-emberwake=[\w-]{43}$/)
      if(paired)assert.ok(flags.some(f=>/^Max-Age=[1-9]\d+$/.test(f)&&Number(f.slice(8))<=86400))
      else assert.ok(flags.includes('Max-Age=86400'))
      cookie=pair
    }else{
      assert.equal(pair,'__Host-emberwake=')
      assert.ok(flags.includes('Max-Age=0'))
      cookie=undefined
    }
  }else assert.equal(set,undefined)
  return data
}
async function stop(proc){
  if(!proc||proc.exitCode!==null||proc.signalCode)return
  const end=once(proc,'exit')
  proc.kill('SIGTERM')
  await end
}
async function start(worlds='1'){
  worker=fork(join(temp,'fixture.mjs'),['--online','--dist'],{silent:true,env:{
    PORT:'4465',EMBER_ORIGIN:origin,EMBER_DATABASE_URL:uri('emberwake_server'),EMBER_WORLDS:worlds,
    SUPABASE_URL:'https://auth.invalid',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_mock'
  }})
  worker.stderr.pipe(process.stderr)
  const [data]=await once(worker.stdout,'data',{signal:AbortSignal.timeout(10000)})
  assert.match(data.toString(),/Emberwake/)
}
async function connect(id){
  ws=new WebSocket(origin.replace('https','wss')+'/ws/'+id,{ca,origin,headers:cookie?{cookie}:{}})
  await once(ws,'open')
}
let requestId=0
async function rpc(op,params={},expectedError){
  const ack=once(ws,'message',{signal:AbortSignal.timeout(5000)})
  ws.send(JSON.stringify({op,requestId:++requestId,...params}))
  const [raw]=await ack
  const reply=JSON.parse(raw)
  assert.equal(reply.requestId,requestId)
  if(expectedError){
    assert.equal(reply.status,expectedError)
    assert.equal(reply.result,undefined)
    return
  }
  assert.ok(!reply.error,reply.error)
  return reply.result
}

try{
  pg('initdb','--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8','-U','postgres')
  pg('pg_ctl','-o',"-h '' -k "+temp+" -p 5432 -F",'-l',join(temp,'pg.log'),'-w','start')
  cluster=true
  await db.connect()
  await db.query('create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users (id uuid primary key)')
  await db.query(readFileSync('supabase/migrations/002_emberwake_online.sql','utf8'))
  for(const name of ['003_private_servers','004_sessions_and_safety'])
    await db.query(readFileSync('supabase/migrations/'+name+'.sql','utf8'))
  const {rows:[{id}]}=await db.query('insert into auth.users values(gen_random_uuid()) returning id')
  writeFileSync(join(temp,'fixture.mjs'),`
    import assert from 'node:assert/strict'
    const user={id:'${id}',email_confirmed_at:new Date().toISOString()}
    let used=false
    globalThis.fetch=async(url,options)=>{
      assert.equal(options.headers.apikey,'sb_publishable_mock')
      if(options.method==='POST'){
        const body=JSON.parse(options.body)
        if(url==='https://auth.invalid/auth/v1/verify'){
          if(body.token==='000000'||used)return Response.json({message:'expired'},{status:403})
          if(body.token_hash)assert.deepEqual(body,{type:'email',token_hash:'${hash}'})
          else assert.deepEqual(body,{type:'email',email:'${email}',token:'01234567'})
          used=true
          return Response.json({user,access_token:'initial',refresh_token:'refresh',expires_in:30})
        }
        if(url==='https://auth.invalid/auth/v1/token?grant_type=refresh_token'){
          assert.deepEqual(body,{refresh_token:'refresh'})
          return Response.json({user,access_token:'renewed',refresh_token:'rotated',expires_in:3600})
        }
        if(url==='https://auth.invalid/auth/v1/logout?scope=local'){
          assert.equal(options.headers.Authorization,'Bearer renewed')
          process.send('revoked')
          return new Response(null,{status:204})
        }
        assert.equal(url,'https://auth.invalid/auth/v1/otp?redirect_to=${encodeURIComponent(origin+'/worlds')}')
        assert.deepEqual(body,{email:'${email}',create_user:true})
        return Response.json({})
      }
      assert.equal(url,'https://auth.invalid/auth/v1/user')
      assert.equal(options.headers.Authorization,'Bearer renewed')
      return Response.json(user)
    }
    await import('${new URL('../server.js',import.meta.url)}')
  `)
  mkdirSync(temp+'/logs')
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',temp+'/privkey.pem','-out',temp+'/fullchain.pem'],{stdio:'pipe'})
  agent.ca=ca=readFileSync(temp+'/fullchain.pem')
  const config=readFileSync('online/deploy/nginx.conf','utf8')
    .replaceAll('/etc/letsencrypt/live/emberwake.world',temp)
    .replaceAll(' emberwake.world',' 127.0.0.1')
    .replaceAll('127.0.0.1:4360','127.0.0.1:4465')
    .replace('listen 80;','listen 127.0.0.1:4467;')
    .replace('listen 443 ssl;','listen 127.0.0.1:4466 ssl;')
  writeFileSync(temp+'/nginx.conf','daemon off; error_log logs/error.log; pid nginx.pid; events {} http { access_log off; '+config+' }')
  const args=['-p',temp+'/','-c',temp+'/nginx.conf','-e',temp+'/logs/boot.log']
  execFileSync('nginx',[...args,'-t'])
  nginx=spawn('nginx',args,{stdio:'inherit'})
  await start()
  assert.match(await page('/'),/name="emberwake-online"/)
  assert.match(await page('/'),/Play online/)
  assert.match(await page('/worlds'),/online-lobby/)
  const privateRequest=request(origin+'/my-servers',agent)
  privateRequest.end()
  const [privateRedirect]=await once(privateRequest,'response')
  assert.equal(privateRedirect.statusCode,302)
  assert.equal(privateRedirect.headers.location,'/worlds?next=servers')
  privateRedirect.resume()
  const guide=request(origin+'/wiki.html?category=Guides',agent)
  guide.end()
  const [redirect]=await once(guide,'response')
  assert.equal(redirect.statusCode,302)
  assert.equal(redirect.headers.location,'https://wiki.emberwake.world/?category=Guides')
  redirect.resume()
  const directory=await http('worlds')
  assert.deepEqual(directory.auth,{mode:'supabase'})
  assert.equal(directory.worlds.length,1)
  assert.deepEqual(await http('auth/session'),{authenticated:false})
  await http('pilot',null,401,{Authorization:'Bearer renewed'})
  await http('pilot',profile,401)
  await http('friends/online',null,401)
  await connect(1)
  await rpc('join',{world:1,token:'renewed',name:'Ash'},401)
  await http('auth/otp',{email},403,{origin:'https://other.invalid'})
  assert.deepEqual(await http('auth/otp',{email}),{ok:true})
  await http('auth/otp',{email:email.toUpperCase()},429)
  await http('auth/verify',{email,code:123456},400)
  await http('auth/verify',{email,code:'000000'},401)
  await http('auth/verify',{email,code:'01234567'})
  const firstCookie=cookie
  assert.match(await page('/my-servers'),/id="directory"/)
  assert.match(await page('/'),/Play now/)
  assert.match(await page('/?menu=1'),/Play now/)
  assert.deepEqual(await http('auth/status'),{authenticated:true})
  assert.deepEqual(await http('auth/session'),{authenticated:true,name:null})
  await http('auth/verify',{email,code:'01234567'},401)
  // Signing in does not create a pilot. Only a same-origin confirmation can.
  await connect(1)
  await rpc('join',{world:1,name:'Ash'},409)
  await http('pilot',profile,403,{origin:'https://other.invalid'})
  await http('pilot',profile,403,{'Content-Type':'text/plain'})
  await http('pilot',{...profile,name:'!'},400)
  assert.deepEqual(await http('auth/session'),{authenticated:true,name:null})
  assert.deepEqual(await http('pilot',profile),profile)
  await http('pilot',{...profile,name:'Other'},409)
  assert.deepEqual(await http('auth/session'),{authenticated:true,...profile})
  assert.deepEqual(await http('friends/online'),{friends:[]})
  assert.equal((await http('worlds')).worlds[0].online,0)
  await connect(1)
  const pilot=await rpc('join',{world:1})
  assert.deepEqual(pilot.campaign,{...newGame(413),hero:pilot.campaign.hero})
  for(const [key,value] of Object.entries(hero))assert.equal(pilot.campaign.hero[key],value)
  assert.equal(pilot.name,profile.name)
  assert.ok(pilot.canRename)
  await rpc('rename',{name:'Mist'})
  assert.equal((await http('worlds')).worlds[0].online,1)
  await rpc('save',{campaign:{...pilot.campaign,journey:{step:2},xp:48}},400)
  await rpc('play',{seq:1,inputs:[['key',true,'d',false],['step',0,0,false],['key',false,'d',false]]})
  await rpc('save')
  await rpc('frontier',{command:{kind:'travel',zone:'raid',sequence:1}})
  await rpc('leave')
  // Test cookie boundaries through the production HTTPS routing and session store.
  const pair=(action,fields={},status,headers)=>http('auth/pair',{action,...fields},status,headers)
  await pair('start',{},403,{origin:'https://other.invalid'})
  await pair('start',{},403,{'Content-Type':'text/plain'})
  const {ticket}=await pair('start')
  cookie=undefined
  const {claim,code}=await pair('claim',{ticket})
  await pair('finish',{ticket,claim},409)
  cookie=firstCookie
  await pair('approve',{ticket,code})
  cookie=undefined
  await pair('finish',{ticket,claim})
  assert.notEqual(cookie,firstCookie)
  await pair('finish',{ticket,claim},409)
  await stop(worker)
  await sleep(100)
  await db.query('insert into emberwake.worlds(id) values (10)')
  await start('1,10')
  assert.deepEqual((await http('worlds')).worlds.map(w=>w.id),[1,10])
  // Both cookies restore the same pilot. Child logout keeps the source session.
  assert.deepEqual(await http('auth/session'),{authenticated:true,name:'Mist',hero,paired:true})
  await pair('start',{},403)
  await http('auth/logout',{})
  cookie=firstCookie
  // A refresh after the host has restarted must restore the same pilot.
  assert.match(await page('/'),/Play now/)
  assert.deepEqual(await http('auth/session'),{authenticated:true,name:'Mist',hero})
  const sealed=(await db.query('select * from emberwake.browser_sessions')).rows
  assert.equal(sealed.length,1)
  assert.ok(!sealed[0].sealed.includes('renewed')&&!sealed[0].sealed.includes('rotated'))
  assert.ok(!JSON.stringify(sealed).includes(firstCookie.split('=')[1]))
  await http('auth/verify',{hash:'short'},400)
  await http('auth/verify',{hash})
  assert.notEqual(cookie,firstCookie)
  assert.deepEqual(await http('auth/session'),{authenticated:true,name:'Mist',hero})
  assert.equal((await http('pilot')).name,'Mist')
  await connect(1)
  const back=await rpc('join',{world:1,name:'Ash'})
  assert.equal(back.name,'Mist')
  assert.equal(back.canRename,false)
  const campaign=back.campaign
  assert.ok(campaign.x>pilot.campaign.x)
  assert.equal(campaign.xp,pilot.campaign.xp)
  assert.equal(campaign.journey.step,pilot.campaign.journey.step)
  assert.equal((await rpc('frontier')).me.sequence,1)
  assert.equal((await http('highscores')).rows[0].name,'Mist')
  await rpc('leave')
  // The directory exposes only friends with a live seat in a live world.
  const {rows:[peer]}=await db.query(`
    with account as (insert into auth.users values(gen_random_uuid()) returning id)
    insert into emberwake.pilots(user_id,name) select id,'Finch' from account returning id`)
  await db.query("insert into emberwake.links values ($1,$2,'friend'),($2,$1,'friend')",[pilot.id,peer.id])
  assert.deepEqual(await http('friends/online'),{friends:[]})
  await db.query("insert into emberwake.sessions values ($1,gen_random_uuid(),10,1,now()+interval '20 seconds')",[peer.id])
  assert.deepEqual(await http('friends/online'),{friends:[{name:'Finch',world:10}]})
  await db.query("update emberwake.sessions set expires_at=now()-interval '1 second' where pilot_id=$1",[peer.id])
  assert.deepEqual(await http('friends/online'),{friends:[]})
  await connect(10)
  const transfer=await rpc('join',{world:10,name:'New'})
  assert.equal(transfer.seed,413)
  assert.equal(transfer.id,pilot.id)
  assert.equal(transfer.name,'Mist')
  assert.deepEqual(transfer.campaign,campaign)
  await http('auth/logout',{},403,{origin:'https://other.invalid'})
  const revokedCookie=cookie
  const closed=once(ws,'close',{signal:AbortSignal.timeout(5000)})
  const revoked=once(worker,'message',{signal:AbortSignal.timeout(5000)})
  await http('auth/logout',{})
  assert.equal((await closed)[0],4401)
  assert.equal((await revoked)[0],'revoked')
  assert.deepEqual(await http('auth/session'),{authenticated:false})
  cookie=revokedCookie
  assert.match(await page('/'),/Play online/)
  assert.deepEqual(await http('auth/status'),{authenticated:false})
  assert.equal((await db.query('select * from emberwake.browser_sessions')).rowCount,0)
  await http('pilot',null,401)
  await http('friends/online',null,401)
  await connect(10)
  await rpc('join',{world:10,name:'Mist'},401)
  for(let n=0;n<6;n++)await http('auth/verify',{email,code:'000000'},401)
  await http('auth/verify',{email:email.toUpperCase(),code:'000000'},429)
  console.log('HTTPS, WSS, PostgreSQL, code and link sessions, pilot creation, friends, refresh, logout, save, restart and World 10 passed.')
} finally {
  ws?.terminate()
  await stop(worker)
  await stop(nginx)
  await db.end()
  if(cluster)pg('pg_ctl','-m','fast','-w','stop')
  rmSync(temp,{recursive:true,force:true})
}
