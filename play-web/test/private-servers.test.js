import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {Readable} from 'node:stream'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {Client} from 'pg'
import {privateServers} from '../online/private-servers.js'
import {postgresStore} from '../online/postgres.js'
import {memoryStore} from '../online/memory.js'

const origin='https://game.invalid'
async function exercise(store,{mode='pvp',users}={}){
  const [a,b,c]=await Promise.all(['Aster','Beryl','Cerise'].map(async (name,i)=>{
    const account=users?.[i]??randomUUID()
    await store.createPilot(account,name,{dye:1,mask:1,eyes:1})
    return account
  }))
  const service=privateServers({store})
  const api=(user,data,from=origin)=>{
    const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[])
    req.headers={origin:from,'content-type':'application/json'}
    req.method=data?'POST':'GET'
    return service.request(req,{user,origin,addr:'127.0.0.1',limit(){}})
  }
  let id
  const enter=(user,disconnect=()=>{})=>service.join(id,user,'Forged',disconnect)
  let disconnected=false
  const queue=[]
  try{
    assert.deepEqual((await api(a)).servers,[])
    const create={op:'create',name:'Our Moon',seed:441,mode,capacity:2,password:'private-test'}
    await assert.rejects(api(a,create,'https://other.invalid'),{status:403})
    await assert.rejects(api(a,{...create,seed:-1}),{status:400})
    await assert.rejects(api(a,{...create,mode:'all'}),{status:400})
    await assert.rejects(api(a,{...create,capacity:9}),{status:400})
    await assert.rejects(api(a,{...create,password:'weak'}),{status:400})
    const {servers:[room]}=await api(a,create)
    id=room.id
    const change={op:'password',id,password:'replacement'}
    const join={op:'join',id,password:change.password}
    assert.equal(room.owner,true)
    assert.equal(room.mode,mode)
    assert.doesNotMatch(JSON.stringify(room),/password|hash|private-test|[a-f0-9]{32}:[a-f0-9]{64}/)
    await assert.rejects(api(a,create),{status:409})
    await assert.rejects(api(b,{...create,name:'our MOON'}),{status:409})
    await assert.rejects(enter(b),{status:403})
    const listing=await api(b)
    assert.deepEqual(listing.directory,[{name:room.name,id,mode,capacity:2,seed:441,host:'Aster',online:0}])
    assert.doesNotMatch(JSON.stringify(listing),/password|hash|private-test/)
    await api(a,change)
    await assert.rejects(api(b,{...join,password:create.password}),{status:403})
    const {servers:[guest]}=await api(b,join)
    assert.equal(guest.owner,false)
    assert.equal(guest.guests,null)
    assert.doesNotMatch(JSON.stringify(guest),/password|hash|replacement|[a-f0-9]{32}:[a-f0-9]{64}/)
    assert.deepEqual((await api(c)).servers,[])
    await assert.rejects(api(b,change),{status:403})
    await api(c,join)
    const owner=await enter(a)
    queue.push(owner)
    const visitor=await enter(b,()=>{disconnected=true})
    queue.push(visitor)
    await assert.rejects(enter(b),{status:409})
    await assert.rejects(enter(c),{status:409})
    assert.equal(owner.welcome.name,'Aster')
    assert.equal(owner.welcome.mode,mode)
    if(mode==='pve')await assert.rejects(owner.rpc({op:'duel'}),{status:403})
    assert.equal(owner.welcome.seed,441)
    assert.equal(visitor.welcome.serverName,'Our Moon')
    assert.equal((await api(b)).servers[0].online,2)
    assert.equal((await store.worlds())[0].online,0)
    await owner.rpc({op:'sync'})
    const sync=await visitor.rpc({op:'sync'})
    assert.equal(sync.players[0].name,'Aster')
    await visitor.rpc({op:'request',target:owner.welcome.id})
    await owner.rpc({op:'accept',target:visitor.welcome.id})
    await owner.rpc({op:'frontier',command:{kind:'travel',zone:'raid',sequence:1}})
    await assert.rejects(owner.rpc({op:'save',campaign:{xp:999999}}),{status:400})
    const block={op:'access',id,member:visitor.welcome.id,allow:false}
    await assert.rejects(api(b,block),{status:403})
    await api(a,block)
    assert.ok(disconnected)
    await assert.rejects(async()=>visitor.rpc({op:'sync'}),{status:403})
    await visitor.leave()
    await owner.leave()
    await assert.rejects(enter(b),{status:403})
    assert.deepEqual((await api(b)).servers,[])
    await api(a,{...block,allow:true})
    const resumed=await enter(b)
    queue.push(resumed)
    assert.equal(resumed.welcome.id,visitor.welcome.id)
    const social=await resumed.rpc({op:'social'})
    assert.equal(social.players[0].name,'Aster')
    assert.equal(social.players[0].friend,true)
    await resumed.leave()
    await api(a,{...change,password:'new-password'})
    await assert.rejects(enter(b),{status:403})
    assert.deepEqual(await store.highscores('xp',1,20,0),[])
    assert.deepEqual(await store.links(),[])
  }finally{
    await Promise.all(queue.map(s=>s.leave()))
    await service.close()
  }
}

test('private worlds restrict access, keep friends and save independently of official rankings',()=>exercise(memoryStore()))

const bin=process.env.PG_BIN
test('private rooms survive a fresh database connection and fence stale hosts',{skip:!bin},async t=>{
  const dir=mkdtempSync('/tmp/emberwake-private-'),data=join(dir,'pg')
  const run=(name,...args)=>execFileSync(join(bin,name),['-D',data,...args],{stdio:'pipe'})
  const uri=role=>'postgresql://'+role+'@'+encodeURIComponent(dir)+':5432/postgres'
  const db=new Client({connectionString:uri('postgres'),ssl:false})
  const store=postgresStore({connectionString:uri('emberwake_server'),ssl:false})
  let started=false
  t.after(async()=>{
    try{await Promise.all([db.end(),store.close()])}
    finally{
      if(started)run('pg_ctl','-m','fast','-w','stop')
      rmSync(dir,{recursive:true})
    }
  })
  run('initdb','--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8','-U','postgres')
  run('pg_ctl','-o',"-h '' -k "+dir+" -p 5432 -F",'-l',join(dir,'log'),'-w','start')
  started=true
  await db.connect()
  await db.query('create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key)')
  for(const name of ['002_emberwake_online','003_private_servers','003_private_servers','004_sessions_and_safety'])
    await db.query(readFileSync(new URL('../supabase/migrations/'+name+'.sql',import.meta.url),'utf8'))
  const {rows}=await db.query('insert into auth.users select gen_random_uuid() from generate_series(1,3) returning id')
  await exercise(store,{mode:'pve',users:rows.map(r=>r.id)})
  const {rows:[{id,owner,password_hash}]}=await db.query('select id,owner,password_hash from emberwake.private_servers')
  assert.match(password_hash,/^[a-f0-9]{32}:[a-f0-9]{64}$/)
  const grants=await db.query(`select relrowsecurity as rls,has_table_privilege('authenticated',oid,'SELECT') as browser
    from pg_class where relnamespace='emberwake'::regnamespace and relname in ('private_servers','private_members')`)
  assert.deepEqual(grants.rows,[{rls:true,browser:false},{rls:true,browser:false}])
  const repo=store.privateRooms
  const pilot=await repo.member(id,owner)
  const old=randomUUID(),current=randomUUID()
  const fresh=postgresStore({connectionString:uri('emberwake_server'),ssl:false})
  try{
    const room=await repo.acquire(id,old)
    assert.ok(room.state.people[pilot.id])
    await fresh.privateRooms.acquire(id,current)
    await assert.rejects(repo.save(id,old,'state',{}),{status:409})
    await assert.rejects(repo.save(id,old,'campaign',{},pilot.id),{status:409})
    pilot.campaign.x=25
    await fresh.privateRooms.save(id,current,'campaign',pilot.campaign,pilot.id)
    assert.equal((await repo.member(id,owner)).campaign.x,25)
    const saved=await db.query('select data from emberwake.campaigns')
    assert.ok(saved.rows.every(r=>r.data.x===0&&r.data.seed===413))
  }finally{await fresh.close()}
})
