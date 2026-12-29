import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,statSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createFrontier} from '../frontier.js'
import {createParty} from '../party.js'
import {worldStore} from '../world-store.js'

const seed=528
const a='1'.repeat(32),b='2'.repeat(32)
const pilot={id:a,name:'Willow',blocked:[],friends:[]}
const read=file=>JSON.parse(readFileSync(file,'utf8'))
function setup(t){
  const dir=mkdtempSync(join(tmpdir(),'emberwake-backup-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const options={dir,seed,now:()=>10000,records:new Map([[a,pilot]]),hidden:()=>false}
  return {
    dir,path:name=>join(dir,name+'-'+seed+'.json'),
    frontier:()=>createFrontier(options),
    party:()=>createParty({dir,seed,invite:'private-host-test-123'})
  }
}

test('frontier recovers the previous complete snapshot and retains a copy of a damaged primary',t=>{
  const {frontier,path}=setup(t),file=path('frontier')
  const host=frontier()
  host.handle(pilot,{})
  const first=read(file)
  assert.deepEqual(read(file+'.bak'),first)
  host.handle(pilot,{command:{kind:'found',name:'Solrise',sequence:1}})
  assert.deepEqual(read(file+'.bak'),first)
  const guild=read(file)
  assert.equal(guild.guilds[0].name,'Solrise')
  const damaged=structuredClone(guild)
  damaged.people[a].bag.ore=-8
  writeFileSync(file,JSON.stringify(damaged))
  const restored=frontier()
  assert.deepEqual(read(file),first)
  assert.deepEqual(read(file+'.corrupt'),damaged)
  assert.equal(restored.handle(pilot,{}).me.sequence,0)
  assert.equal(restored.handle(pilot,{command:{kind:'found',name:'Solrise',sequence:1}}).me.guild,1)
  assert.deepEqual(read(file),guild)
  assert.deepEqual(read(file+'.bak'),first)
  if(process.platform!=='win32')for(const suffix of ['','.bak','.corrupt']){
    assert.equal(statSync(file+suffix).mode&0o777,0o600)
  }
})

test('a replayed expedition must have valid foe and warning data, while old worlds without expeditions load',t=>{
  const {frontier,path}=setup(t),file=path('frontier')
  frontier().handle(pilot,{})
  const old=read(file)
  delete old.expedition
  writeFileSync(file,JSON.stringify(old))
  const host=frontier()
  host.handle(pilot,{command:{kind:'travel',zone:'expedition',sequence:1}})
  const current=read(file),migrated=read(file+'.bak')
  assert.deepEqual(migrated.people,old.people)
  assert.equal(current.expedition.number,0)
  current.expedition.foes[0].warning={x:1,y:1,until:20000,radius:2,extra:{}}
  writeFileSync(file,JSON.stringify(current))
  frontier()
  assert.deepEqual(read(file),migrated)
})

test('a newer host version, two broken copies or I/O failure never silently starts a fresh world',t=>{
  const {frontier,path}=setup(t),file=path('frontier')
  frontier().handle(pilot,{})
  const backup=read(file+'.bak')
  const future={...backup,version:88}
  writeFileSync(file,JSON.stringify(future))
  assert.throws(frontier,/Unsupported frontier save/)
  assert.deepEqual(read(file),future)
  assert.deepEqual(read(file+'.bak'),backup)
  writeFileSync(file,'{')
  writeFileSync(file+'.bak','null')
  assert.throws(frontier,/no usable backup/)
  assert.equal(readFileSync(file,'utf8'),'{')
  assert.equal(readFileSync(file+'.bak','utf8'),'null')
  unlinkSync(file)
  mkdirSync(file)
  assert.throws(frontier,{code:'EISDIR'})
})

test('roster and trial boards independently recover missing, malformed and invalid JSON data',t=>{
  const {path,party}=setup(t)
  const roster=path('roster'),scores=path('trials')
  const friends=[{...pilot,friends:[b]},{id:b,name:'Atlas',friends:[a],blocked:[]}]
  const board=[{mode:'vault',ids:[a,b],score:4567,cleared:8}]
  writeFileSync(roster+'.bak',JSON.stringify(friends))
  writeFileSync(scores+'.bak',JSON.stringify(board))
  writeFileSync(scores,'[{')
  party()
  assert.deepEqual(read(roster),friends)
  assert.deepEqual(read(scores),board)
  writeFileSync(roster,JSON.stringify([friends[0]]))
  writeFileSync(scores,JSON.stringify([{...board[0],cleared:100}]))
  party()
  assert.deepEqual(read(roster),friends)
  assert.deepEqual(read(scores),board)
  writeFileSync(scores,JSON.stringify({version:2,rows:[]}))
  assert.throws(party,/Unsupported trials save/)
  assert.equal(read(scores).version,2)
})

test('saving identical rows preserves the prior snapshot and refuses an external replacement',t=>{
  const {dir,path}=setup(t),file=path('roster')
  const store=worldStore(dir,seed,'roster',Array.isArray)
  store.save([pilot])
  store.save([])
  store.save([])
  assert.deepEqual(read(file+'.bak'),[pilot])
  assert.throws(()=>store.save({}),/invalid/)
  writeFileSync(file,'{"version":3}')
  assert.throws(()=>store.save([pilot]),/outside/)
  assert.deepEqual(read(file),{version:3})
})
