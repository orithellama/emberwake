import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {buildAuthority} from '../scripts/build-authority.js'
import {campaignHost} from '../online/campaign.js'
import {Game,newGame} from '../public/game.js'
import {encounterSites,encounterSite,raidEntries,raidQuests} from '../public/encounter-sites.js'
import {expeditionSites} from '../public/expeditions.js'
import {areaName,region,generate,resources,W,H} from '../public/world.js'
import {eventSite} from '../public/world-event.js'
import {planetSeed} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {landscape,riverDepth,terrainBlock} from '../public/art/continents.js'
import {afloat,canSail} from '../public/ocean.js'
import {questEntries,trackQuest} from '../public/quest-log.js'
import {localIngredient} from '../public/harvests.js'

const wire=value=>JSON.parse(JSON.stringify(value))
const reload=g=>new Game(wire(g.s))
const find=(g,k)=>encounterSites(g.s).find(p=>p.kind===k)
function planet(n,seed=413){
  const frontier=n<4?undefined:n-4,r=n<4?n:surveys[frontier].palette
  return {...newGame(n<4?seed:planetSeed(seed,frontier)),frontier,r}
}
function use(g,n){
  const o=g.zone.objects.find(o=>o.siteObject&&o.slot===n)
  assert.ok(o)
  Object.assign(g.s,{x:o.x,y:o.y+22})
  g.use(o)
}
function leader(g){
  const e=g.zone.objects.find(o=>o.raider?.leader&&!o.gone)
  assert.ok(e)
  g.hit(e,100000,'sword')
  assert.ok(e.gone)
}

test('all 20 worlds have unique raid sites outside old quests, housing and settled districts',()=>{
  const names=new Set()
  for(let n=0;n<20;n++){
    const g=new Game(planet(n)),s=g.s,before=wire(s),sites=encounterSites(s)
    assert.deepEqual(raidEntries(g).map(q=>q.id),sites.map(p=>p.id))
    assert.equal(sites.length,4)
    assert.equal(g.zones.size,1)
    assert.deepEqual(wire(s),before)
    assert.equal(new Set(sites.map(p=>p.i+','+p.j)).size,4)
    for(const p of sites){
      const z=region(s.seed,s.r,p.i,p.j,s.frontier)
      assert.equal(z.biome,z.type)
      assert.equal(areaName(z),p.name)
      assert.ok(Math.hypot(p.i*W,(p.j+1)*H)+Math.hypot(222,165)<4500)
      assert.equal(encounterSite({...z,inside:'room-house'}),null)
      assert.equal(encounterSite({...z,estateName:'Home'}),null)
      assert.ok(!expeditionSites(s).some(q=>q.i===p.i&&q.j===p.j))
      if(n===0)assert.notDeepEqual({r:s.r,i:p.i,j:p.j},eventSite(s.seed))
      names.add(p.name)
      const loaded=g.at(p.i,p.j)
      const objects=loaded.objects.filter(o=>o.siteObject)
      assert.equal(objects.length,p.kind==='island'?3:4)
      assert.equal(loaded.objects.filter(o=>o.raider?.leader).length,1)
      for(const o of objects){
        assert.equal(o.siteObject,p.id)
        assert.equal(terrainBlock(loaded,o.x,o.y),'')
        assert.notEqual(landscape(loaded,o.x,o.y+15),'water')
      }
    }
  }
  assert.equal(names.size,80)
  assert.deepEqual(encounterSites(newGame(413,false)),[])
})

test('old resource cooldowns cannot grow a tree through a new camp or put rocks in the channel',()=>{
  const s=planet(0),p=encounterSites(s)[0]
  const raw=generate(s.seed,s.r,p.i,p.j,'',true,landscape)
  const node=raw.objects.find(o=>!o.gone&&resources.includes(o.kind)&&Math.abs(o.x)<158&&Math.abs(o.y)<104)
  assert.ok(node)
  s.changes[node.id]={returnAt:8}
  const z=new Game(s).at(p.i,p.j)
  assert.ok(!z.objects.some(o=>o.id===node.id))
  assert.ok(![...z.regrowing||[]].some(o=>o.id===node.id))
})

test('every planet supports the pirate crossing and both landing beaches without unlocking unrelated deep water',()=>{
  for(let n=0;n<20;n++){
    const g=new Game(planet(n)),s=g.s,port=find(g,'pirates'),island=find(g,'island')
    assert.deepEqual([island.i,island.j],[port.i+1,port.j])
    if(![0,14].includes(s.frontier))assert.equal(canSail(g,'water'),false)
    g.jump(port.i,port.j,135,0)
    assert.ok(!afloat(g))
    for(const x of [170,210,240,262]){
      g.move(x,0,true)
      assert.equal(s.x,x,'port on planet '+n)
    }
    assert.equal(riverDepth(g.zone,s.x,0),2)
    assert.ok(afloat(g))
    g.move(300,0,true)
    assert.equal(s.i,island.i)
    assert.ok(afloat(g))
    for(const x of [-235,-205,-174,-138])g.move(x,0,true)
    assert.equal(s.x,-138)
    assert.equal(afloat(g),false)
  }
})

test('all four raid quests require a leader, plunder and a final interaction, preserving progress through reload',()=>{
  let g=new Game(planet(0))
  for(const kind of ['bandits','pirates','island','graveyard']){
    const p=find(g,kind),q=raidQuests[kind]
    const entry=()=>questEntries(g).find(row=>row.id===p.id)
    trackQuest(g,entry())
    assert.deepEqual([g.s.pin.i,g.s.pin.j],[p.i,p.j])
    g.jump(p.i,p.j)
    use(g,-1)
    assert.equal(entry().done,false)
    if(kind==='graveyard'){
      const hints=[]
      g.emit=(event,value)=>{if(event==='toast')hints.push(value)}
      use(g,-1)
      const order=hints[0].split(' · ')[1].split(' → ').map(label=>['West','North','East'].indexOf(label))
      use(g,order[0]);use(g,order[2])
      assert.equal(g.s.changes[p.id],0)
      for(const n of order)use(g,n)
    }else{
      const id=localIngredient(g.s,q.loot),before=g.s.bag[id]
      use(g,0);use(g,0)
      assert.equal(g.s.bag[id],before+1)
      g=reload(g)
      use(g,0);use(g,1)
      assert.equal(g.s.bag[id],before+2)
    }
    use(g,-1)
    assert.equal(entry().done,false)
    leader(g)
    g=reload(g)
    const crowns=g.s.bag.coin,clears=g.s.raidClears||0
    use(g,-1)
    assert.equal(g.s.bag.coin,crowns+q.coin)
    assert.equal(g.s.raidClears,clears+1)
    assert.ok(entry().done)
    assert.equal(entry().target,null)
    g=reload(g)
    use(g,-1)
    assert.equal(g.s.bag.coin,crowns+q.coin)
    assert.equal(g.s.raidClears,clears+1)
  }
})

test('the island vault requires a local chart and refuses distant or stale interactions',()=>{
  const g=new Game(planet(5)),p=find(g,'island'),pirates=find(g,'pirates')
  const island=()=>raidEntries(g).find(q=>q.id===p.id)
  assert.deepEqual(island().target,[pirates.i,pirates.j])
  g.jump(p.i,p.j)
  const other=g.at(pirates.i,pirates.j).objects.find(o=>o.siteObject)
  g.use(other)
  g.use(g.zone.objects.find(o=>o.siteObject&&o.slot===0))
  assert.equal(g.s.changes[p.id],undefined)
  assert.equal(g.s.changes[pirates.id],undefined)
  leader(g)
  use(g,0);use(g,1);use(g,-1)
  assert.equal(island().done,false)
  assert.deepEqual(island().target,[pirates.i,pirates.j])
})

test('the authoritative host replays a plunder input and a reconnect cannot award it again',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'emberwake-raids-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=pathToFileURL(join(dir,'engine.mjs'))
  await buildAuthority(file)
  const engine=await import(file),g=new Game(planet(0)),p=find(g,'bandits')
  g.jump(p.i,p.j)
  const tent=g.zone.objects.find(o=>o.siteObject&&o.slot===0)
  Object.assign(g.s,{x:tent.x,y:tent.y+21})
  assert.equal(g.nearby.id,tent.id)
  const item=localIngredient(g.s,'wood'),before=g.s.bag[item]
  const host=campaignHost(engine,wire(g.s))
  const inputs=[['key',true,'e',false],['key',false,'e',false]]
  await host.play({seq:1,inputs})
  assert.equal(host.state.bag[item],before+1)
  const next=campaignHost(engine,wire(host.checkpoint()))
  await next.play({seq:1,inputs})
  assert.equal(next.state.bag[item],before+1)
  assert.equal(next.state.changes[p.id],2)
})
