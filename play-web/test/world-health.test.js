import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Client} from 'pg'
import {latencyMonitor} from '../online/metrics.js'
import {dashboard,options} from '../scripts/world-health.js'

const origin='http://127.0.0.1:4360'
const sample=n=>({count:n,p50:1,p95:2.5,p99:4.2})
const worlds=[{id:1,capacity:100,online:19,available:true},{id:2,capacity:100,online:9,available:true}]
const fixture=()=>({
  '/api/worlds':{worlds:structuredClone(worlds),auth:{token:'private'}},
  '/api/performance':{windowSeconds:300,limit:4096,milliseconds:{
    heartbeat:sample(400),simulation:sample(22),inputRejected:sample(1),
    bossActivity:sample(55),bossReset:sample(3),bossCorrection:sample(6),private:sample(10)
  }},
  '/api/performance/history':{minutes:Array.from({length:8},(_,i)=>({
    startMs:i*60000,partial:i===7,milliseconds:{heartbeat:sample(i+1),bossCorrection:sample(i+5)}
  }))}
})
function request(data){
  return async(url,init)=>{
    assert.equal(url.origin,origin)
    assert.equal(init.method,'GET')
    assert.equal(init.credentials,'omit')
    assert.equal(init.redirect,'error')
    assert.ok(init.signal instanceof AbortSignal)
    const body=data[url.pathname]
    if(body instanceof Error)throw body
    return {ok:true,json:async()=>body}
  }
}

test('dashboard separates live and completed minute percentiles, exposing only aggregate counters',async()=>{
  const result=await dashboard(origin,request(fixture()),0)
  assert.ok(result.ok)
  assert.match(result.text,/28\/200 seats in use +2\/2 worlds online/)
  assert.match(result.text,/Metric +Live +00:06 +00:05 +00:04 +00:03 +00:02/)
  assert.match(result.text,/heartbeat +400\/2.5\/4.2 +7\/2.5\/4.2/)
  for(const [name,count] of Object.entries({simulation:22,inputRejected:1,bossActivity:55,bossReset:3,bossCorrection:6})){
    assert.match(result.text,new RegExp(name+' +'+count+'/2.5/4.2'))
  }
  assert.doesNotMatch(result.text,/private|00:07/)
})

test('the real monitor includes boss and pacing signals in live and finished minutes',async()=>{
  let now=1000
  const monitor=latencyMonitor(()=>now,{epochMs:0})
  const keys=['heartbeat','simulation','inputRejected','bossActivity','bossReset','bossCorrection']
  for(const key of keys)monitor.record(key,now-10)
  now=61000
  for(const key of keys)monitor.record(key,now-20)
  const data=fixture()
  data['/api/performance']=monitor.report()
  data['/api/performance/history']=monitor.history()
  monitor.close()
  const result=await dashboard(origin,request(data),now)
  for(const key of keys)assert.match(result.text,new RegExp(key+' +2/20.0/20.0 +1/10.0/10.0'))
})

test('idle, offline, malformed and failed responses are distinct and never print raw errors or identities',async()=>{
  const data=fixture()
  data['/api/performance/history'].minutes=[]
  data['/api/performance'].milliseconds={}
  const idle=await dashboard(origin,request(data))
  assert.ok(idle.ok)
  assert.match(idle.text,/No completed active minutes yet/)
  assert.match(idle.text,/bossReset +–/)
  data['/api/worlds'].worlds[0].available=false
  const down=await dashboard(origin,request(data))
  assert.ok(!down.ok)
  assert.match(down.text,/World 1 +offline/)
  data['/api/worlds'].worlds[0].id='private'
  data['/api/performance'].milliseconds={simulation:{count:1,p95:'private',p99:42}}
  data['/api/performance/history']=Error('private')
  const result=await dashboard(origin,request(data))
  assert.ok(!result.ok)
  assert.match(result.text,/Unavailable .*performance\/history .*worlds/)
  assert.match(result.text,/simulation +\?/)
  assert.doesNotMatch(result.text,/private/)
})

test('CLI defaults to loopback and rejects paths, secrets, query strings and unsupported options',()=>{
  assert.deepEqual(options([]),{origin,watch:false})
  assert.deepEqual(options(['--watch','https://example.org/']),{origin:'https://example.org',watch:true})
  for(const arg of ['https://u:private@example.org',origin+'?key=private',origin+'/path',origin+'#private','file:///etc','--bad']){
    assert.equal(options([arg]),null)
  }
  const command=fileURLToPath(new URL('../scripts/world-health.js',import.meta.url))
  const result=spawnSync(process.execPath,[command,origin+'?private'],{encoding:'utf8'})
  assert.equal(result.status,2)
  assert.doesNotMatch(result.stdout+result.stderr,/private/)
})

// The optional integration test owns a disposable Unix-socket-only server.
// Run PG_BIN=/path/to/postgresql/bin node --test test/world-health.test.js.
const bin=process.env.PG_BIN
test('private report filters stale incidents, counts unique reporters and retains active mutes', {skip:!bin&&'Set PG_BIN for the PostgreSQL integration check'},async t=>{
  const dir=mkdtempSync('/tmp/emberwake-health-'),data=join(dir,'data')
  const run=(command,...args)=>execFileSync(join(bin,command),['-D',data,...args],{stdio:'pipe'})
  const client=new Client({host:dir,port:5432,user:'postgres',database:'postgres',ssl:false})
  let started=false
  t.after(async()=>{
    try{await client.end()}finally{
      if(started)run('pg_ctl','-m','fast','-w','stop')
      rmSync(dir,{recursive:true})
    }
  })
  run('initdb','--auth-local=trust','--auth-host=reject','--no-locale','--encoding=UTF8','-U','postgres')
  run('pg_ctl','-o',"-h '' -k "+dir+' -p 5432 -F','-l',join(dir,'log'),'-w','start')
  started=true
  await client.connect()
  await client.query('create schema emberwake; create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role; create role emberwake_server;')
  await client.query(readFileSync(new URL('../supabase/migrations/004_sessions_and_safety.sql',import.meta.url),'utf8'))
  await client.query(`
    insert into emberwake.safety_events(at,kind,subject,actor,reason,reviewed) values
      (now(),'report','one','reporter-a','Spam',false),
      (now(),'report','one','reporter-a','Spam',true),
      (now(),'report','one','reporter-b','Harassment',false),
      (now(),'validation','one',null,'Repeated invalid or excessive actions',false),
      (now(),'validation','one',null,'Repeated invalid or excessive actions',false),
      (now()-interval '8 days','report','old','reporter-c','Spam',false);
    insert into emberwake.chat_mutes values ('one',now()-interval '1 hour'),('two',now()+interval '2 hours')`)
  const sql=readFileSync(new URL('../scripts/moderation-report.sql',import.meta.url),'utf8')
  const [,report]=await client.query(sql)
  assert.deepEqual(report.rows.map(r=>[r.pilot_id,r.reports,r.reporters,r.validation_incidents,r.awaiting_review,r.muted]),[
    ['one','3','2','2','4',false],['two','0','0','0','0',true]
  ])
  assert.deepEqual(report.rows[0].reasons,['Harassment','Spam'])
  assert.doesNotMatch(JSON.stringify(report.rows),/reporter-/)
})
