import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {harvestStack} from '../public/harvests.js'
import {areaKey,population,surfaceReplica} from '../public/living.js'
import {clearObstacle,CLEARED} from '../public/build.js'
import {overworld} from '../online/overworld.js'

const game=()=>new Game(newGame(413))
function connect(world,id,g=game()){
  const seat=world.seat({id},()=>true,(g,o)=>g.defeat(o,true))
  seat.before(g)
  return {seat,g,find:kind=>[...population(g).values()].find(s=>s.kind===kind).o}
}
function chop(g,node){
  for(let i=0;i<node.hardness;i++){g.cd=0;g.gather(node)}
}

test('one public harvest survives a reconnect and world restart, then regrows for everyone',()=>{
  let t=0
  const world=overworld(null,()=>t)
  const a=connect(world,'a'),b=connect(world,'b')
  const tree=a.find('tree'),another=b.find('tree')
  assert.equal(tree.id,another.id)
  a.g.s.skill.wood=b.g.s.skill.wood=skillThreshold(woodLevel(harvestStack(a.g.s,tree)))
  b.g.gather(another)
  assert.equal(another.cuts,1)
  chop(a.g,tree)
  a.seat.after(a.g)
  assert.equal(a.g.s.drops.harvest,1)
  assert.equal(tree.kind,'stump')
  assert.equal(a.g.s.changes[tree.id],undefined)
  b.seat.before(b.g)
  assert.equal(another.kind,'stump')
  assert.equal(b.g.s.chops[tree.id],undefined)
  chop(b.g,another)
  assert.equal(b.g.s.drops.harvest,0)
  const mirror=surfaceReplica(),client=game()
  mirror.receive(client,b.seat.sync())
  assert.ok(population(client).get(tree.id).down)
  const save=JSON.parse(JSON.stringify(world.snapshot()))
  const c=connect(overworld(save,()=>t),'c')
  assert.equal(c.find('tree').kind,'stump')
  assert.equal(connect(overworld(),'d').find('tree').kind,'tree')
  t=119999
  c.seat.before(c.g)
  assert.equal(c.find('tree').kind,'stump')
  t++
  for(const {seat,g,find} of [a,b,c]){
    seat.before(g)
    assert.equal(find('tree').kind,'tree')
  }
  mirror.receive(client,b.seat.sync())
  assert.equal(population(client).get(tree.id).down,false)
  assert.deepEqual(world.snapshot(),[])
})

test('a delayed pre-harvest packet cannot restore a predicted Ironbark or restart its shared wait',()=>{
  let t=25000
  const world=overworld(null,()=>t)
  const server=game(),client=game(),replica=surfaceReplica()
  for(const g of [server,client]){
    g.s.skill.wood=skillThreshold(woodLevel('ironbark'))
    g.jump(1,-1)
  }
  const {seat}=connect(world,'a',server)
  replica.attach(client)
  const oldPacket=seat.sync(),before=replica.checkpoint(client)
  const oak=client.zone.objects.find(o=>o.specialty==='ironbark'&&!o.gone)
  chop(client,oak)
  replica.receive(client,oldPacket,before)
  assert.equal(oak.kind,'stump')
  chop(server,population(server).get(oak.id).o)
  const saved=world.snapshot()
  assert.deepEqual(saved,[[areaKey(server),oak.id,t+180000]])
  t+=179999
  const resumed=overworld(saved,()=>t),observer=game()
  observer.jump(1,-1)
  const other=connect(resumed,'b',observer)
  replica.receive(client,other.seat.sync())
  assert.equal(oak.kind,'stump')
  t++
  replica.receive(client,other.seat.sync())
  assert.equal(oak.kind,'tree')
  assert.equal(oak.cuts,0)
  assert.equal(oak.specialty,'ironbark')
})

test('old shared waits are shortened once without delaying almost-ready nodes',()=>{
  let t=10000
  const g=game(),area=areaKey(g)
  const [a,b]=[...population(g).values()].filter(o=>o.kind==='tree').map(({o})=>o.id)
  const world=overworld([[area,a,t+750000],[area,b,t+1200]],()=>t)
  const {seat}=connect(world,'a',g)
  assert.deepEqual(world.snapshot(),[[area,a,t+120000],[area,b,t+1200]])
  t+=1200
  seat.before(g)
  assert.deepEqual(world.snapshot(),[[area,a,t+118800]])
})

test('shared enemies have one health pool, personal assist drops, no bystander credit and a fresh spawn',()=>{
  let t=410000
  const world=overworld(null,()=>t)
  const a=connect(world,'a'),b=connect(world,'b'),guest=connect(world,'guest')
  const x=a.find('slime'),y=b.find('slime')
  a.g.s.kills=b.g.s.kills=6 // guaranteed personal tonic
  const start=x.x
  x.x+=9
  a.g.hit(x,5,'blade')
  a.seat.after(a.g)
  b.seat.before(b.g)
  assert.equal(x.x,y.x)
  assert.equal(y.hp,x.hp)
  assert.ok(y.hp<y.max&&y.hp>0)
  b.g.hit(y,1000,'blade')
  b.seat.after(b.g)
  assert.equal(x.gone,true)
  const drops=g=>g.s.pack.floor[g.zone.key].filter(o=>o.item==='potion')
  for(const p of [a,b]){
    assert.equal(p.g.s.kills,7)
    assert.equal(p.g.s.ledger.diaries[0].slain,1)
    assert.equal(drops(p.g).length,1)
    assert.ok(p.g.s.xp>0)
  }
  guest.seat.before(guest.g)
  assert.equal(guest.g.s.kills,0)
  assert.equal(guest.find('slime').gone,true)
  t+=300000
  a.seat.before(a.g)
  assert.equal(x.gone,false)
  assert.equal(x.hp,x.max)
  assert.equal(x.x,start)
  a.g.hit(x,5,'blade')
  t+=20001
  b.seat.before(b.g)
  b.g.hit(y,1000,'blade')
  assert.equal(a.g.s.kills,7)
  assert.equal(b.g.s.kills,8)
})

test('shared ecology respects area, story and starfall boundaries',()=>{
  let t=299999
  const w=overworld(null,()=>t)
  const g=game()
  const flower=g.zone.objects.find(o=>o.kind==='flower')
  flower.story=true
  const a=connect(w,'a',g)
  assert.equal(population(g).has(flower.id),false)
  assert.ok(g.starfall)
  const initial=areaKey(g)
  const f=a.find('flower')
  g.gather(f)
  assert.ok(f.gone)
  const packet=a.seat.sync()
  t++
  assert.equal(a.seat.sync().starfall,false)
  g.jump(1,1)
  assert.notEqual(areaKey(g),initial)
  assert.deepEqual(a.seat.sync().down,[])
  const view=game()
  view.jump(1,1)
  surfaceReplica().receive(view,packet)
  assert.ok(!view.starfall)
  g.jump(0,0)
  assert.ok(a.seat.sync().down.includes(f.id))
  t+=59999
  assert.deepEqual(a.seat.sync().down,[])
})

test('a paid clearing stays personal after the shared harvest timer expires',()=>{
  let now=0
  const world=overworld(null,()=>now)
  const a=connect(world,'a'),b=connect(world,'b')
  const tree=a.find('tree')
  a.g.s.skill.wood=skillThreshold(woodLevel(harvestStack(a.g.s,tree)))
  chop(a.g,tree)
  b.seat.before(b.g)
  Object.assign(a.g.s,{x:tree.x-28,y:tree.y})
  a.g.s.bag.coin=10
  a.g.building=true
  assert.equal(clearObstacle(a.g,tree),'')
  now+=120001
  a.seat.before(a.g)
  b.seat.before(b.g)
  assert.equal(tree.gone,true)
  assert.equal(a.g.s.changes[tree.id],CLEARED)
  assert.equal(b.find('tree').kind,'tree')
  assert.equal(b.find('tree').gone,false)
})

test('only one pilot drives a foe, its attack warning is shared, and a closer pilot takes over after recovery',()=>{
  let now=1000
  const w=overworld(null,()=>now),a=connect(w,'a'),b=connect(w,'b')
  const first=a.find('slime'),other=b.find('slime')
  assert.ok(!first.observing&&other.observing)
  Object.assign(first,{state:'windup',pose:'windup',aim:{x:1,y:0,length:20},windup:a.g.time,until:a.g.time+.5})
  a.seat.after(a.g)
  Object.assign(b.g.s,{x:other.x+1,y:other.y})
  now+=100
  b.seat.before(b.g)
  assert.equal(other.observing,true)
  assert.deepEqual(other.aim,first.aim)
  const client=game()
  surfaceReplica().receive(client,structuredClone(b.seat.sync()))
  assert.equal(population(client).get(first.id).o.state,'windup')
  first.state='wait'
  a.seat.after(a.g)
  b.seat.before(b.g)
  assert.equal(other.observing,false)
  b.seat.after(b.g)
  a.seat.before(a.g)
  assert.ok(first.observing)
  b.seat.leave()
  a.seat.before(a.g)
  assert.equal(first.observing,false)
})

const wire=packet=>JSON.parse(JSON.stringify(packet))
function harvestAndHunt(g){
  const tree=[...population(g).values()].find(s=>s.kind==='tree'&&harvestStack(g.s,s.o)==='wood').o
  const slime=[...population(g).values()].find(s=>s.kind==='slime').o
  chop(g,tree)
  g.hit(slime,1000,'blade')
  assert.equal(tree.kind,'stump')
  assert.ok(slime.gone)
  return [tree.id,slime.id]
}
function checkTile(g,[wood,mob],cut=true,dead=true){
  const z=g.at(0,0),tree=z.objects.find(o=>o.id===wood),enemy=z.objects.find(o=>o.id===mob)
  assert.equal(tree.kind,cut?'stump':'tree')
  assert.equal(!!enemy.gone,dead)
  if(!dead)assert.equal(enemy.hp,enemy.max)
}

test('a predicted kill and harvest survive delayed packets, a round trip and terrain eviction',()=>{
  const world=overworld(null,()=>500000)
  const a=connect(world,'a'),replica=surfaceReplica(),client=game()
  const stale=wire(a.seat.sync())
  replica.attach(client,stale)
  const sent=replica.checkpoint(client)
  const ids=harvestAndHunt(client)
  replica.receive(client,stale,sent)
  client.jump(1,0)
  client.jump(0,0)
  checkTile(client,ids)
  a.g.jump(1,0)
  client.jump(3,0)
  assert.ok(!client.zones.has('0:0:0:'))
  client.jump(1,0)
  replica.receive(client,wire(a.seat.sync()),sent)
  checkTile(client,ids)
  // A covering snapshot can still undo a prediction rejected by the world.
  replica.receive(client,wire(a.seat.sync(true)),replica.checkpoint(client))
  checkTile(client,ids,false,false)
})

test('neighboring observers see depletions and independent returns without entering the tile',()=>{
  let t=500000
  const w=overworld(null,()=>t)
  const a=connect(w,'a'),b=connect(w,'b')
  const client=game(),replica=surfaceReplica()
  b.g.jump(1,1)
  client.jump(1,1)
  const original=client.at(0,0)
  replica.attach(client,wire(b.seat.sync()))
  const ids=harvestAndHunt(a.g)
  a.seat.after(a.g)
  const update=wire(b.seat.sync())
  assert.equal(b.seat.sync(),undefined,'idle neighborhood should not resend')
  assert.deepEqual(update.down,[])
  replica.receive(client,update)
  checkTile(client,ids)
  checkTile(b.g,ids)
  assert.equal(original,client.at(0,0))
  assert.equal(client.s.kills,0)
  assert.equal(client.s.drops.harvest,0)
  assert.equal(client.s.changes[ids[0]],undefined)
  assert.equal(client.s.changes[ids[1]],undefined)
  // On a fresh connection the host has timers, but no living actors in the old tile.
  const restarted=overworld(wire(w.snapshot()),()=>t)
  const c=connect(restarted,'c')
  c.g.jump(1,1)
  const rebuilt=game()
  rebuilt.jump(1,1)
  replica.attach(rebuilt,wire(c.seat.sync(true)))
  checkTile(rebuilt,ids)
  t+=119999
  replica.receive(rebuilt,wire(c.seat.sync()))
  checkTile(rebuilt,ids)
  t++
  replica.receive(rebuilt,wire(c.seat.sync()))
  checkTile(rebuilt,ids,false,true)
  t+=180000
  replica.receive(rebuilt,wire(c.seat.sync()))
  checkTile(rebuilt,ids,false,false)
  rebuilt.jump(0,0)
  checkTile(rebuilt,ids,false,false)
  assert.deepEqual(restarted.snapshot(),[])
})

test('an adjacent wounded monster keeps its server position and HP on first view and entry',()=>{
  const w=overworld(null,()=>500000),a=connect(w,'a'),b=connect(w,'b')
  const m=a.find('slime')
  m.x+=8
  a.g.hit(m,5,'blade')
  a.seat.after(a.g)
  b.g.jump(1,0)
  const client=game(),replica=surfaceReplica()
  client.jump(1,0)
  replica.attach(client,wire(b.seat.sync()))
  const visible=client.at(0,0).objects.find(o=>o.id===m.id)
  assert.deepEqual([visible.x,visible.hp],[m.x,m.hp])
  client.jump(0,0)
  assert.equal(population(client).get(m.id).o,visible)
  assert.deepEqual([visible.x,visible.hp],[m.x,m.hp])
  assert.equal(m.observing,undefined)
})

test('remote outdoor timers preload without distant movement and do not affect cave spawns',()=>{
  const w=overworld(null,()=>500000),a=connect(w,'a'),b=connect(w,'b')
  const ids=harvestAndHunt(a.g)
  const home=areaKey(a.g)
  b.g.jump(2,-2)
  const ring=wire(b.seat.sync())
  assert.deepEqual(ring.depleted.areas[home],ids)
  assert.equal(ring.nearby[home],undefined)
  const client=game()
  client.jump(2,-2)
  surfaceReplica().attach(client,ring)
  client.jump(1,-1)
  checkTile(client,ids)
  b.g.jump(0,0,0,0,'cave')
  assert.deepEqual(b.seat.sync().nearby,{})
  b.g.jump(3,0)
  assert.equal(b.seat.sync().nearby[home],undefined)
})

test('public pursuit cannot duplicate a foe or record its death against the wrong room',()=>{
  const w=overworld(null,()=>500000)
  for(const host of [true,false]){
    const g=new Game(newGame(45))
    g.jump(5,7,0,219)
    const a=host?connect(w,'runner',g):null
    if(!host)surfaceReplica().attach(g)
    const home=areaKey(g),foe=population(g).get('0:5:7:#0').o
    Object.assign(foe,{x:0,y:201,alert:2})
    g.hit(foe,10,'blade')
    a?.seat.after(g)
    const hp=foe.hp
    population(g,g.at(5,8))
    g.move(0,221)
    assert.equal(g.s.j,8)
    assert.deepEqual(g.zone.objects.filter(o=>o.id===foe.id),[foe])
    assert.equal(foe.hp,hp)
    assert.equal(foe.y,201-440)
    assert.ok(!population(g).has(foe.id))
    g.move(0,-221)
    assert.equal(g.s.j,7)
    assert.equal(foe.hp,hp)
    assert.equal(g.zone.objects.filter(o=>o.id===foe.id).length,1)
    g.move(0,221)
    assert.equal(g.s.j,8)
    g.hit(foe,10000,'blade')
    assert.ok(foe.gone)
    assert.equal(g.s.changes[foe.id],undefined)
    if(host)assert.deepEqual(w.snapshot(),[[home,foe.id,800000]])
  }
})

test('old misplaced chase timers migrate to the spawn and keep the later expiry',()=>{
  const area='413:home:0:0:0:',id='0:0:0:#25'
  const w=overworld([['413:home:0:1:0:',id,700000],[area,id,600000]],()=>500000)
  assert.equal(connect(w,'observer').find('slime').gone,true)
  assert.deepEqual(w.snapshot(),[[area,id,700000]])
})

test('a pilot on another planet sees global harvest and kill changes before teleport and on late login',()=>{
  let now=500000
  const w=overworld(null,()=>now),a=connect(w,'a'),b=connect(w,'b')
  const home=areaKey(a.g),client=game(),mirror=surfaceReplica()
  const travel=g=>g.jump(25,-18,0,0,'',2)
  const land=g=>g.jump(0,0,0,-42,'',0)
  travel(b.g)
  travel(client)
  mirror.attach(client,wire(b.seat.sync()))
  const ids=harvestAndHunt(a.g)
  const delta=wire(b.seat.sync())
  assert.deepEqual(delta.depleted,{full:false,areas:{[home]:ids}})
  assert.ok(!delta.nearby?.[home])
  mirror.receive(client,delta)
  assert.equal(b.seat.sync(),undefined)
  land(client)
  checkTile(client,ids)
  // A new login far away must receive the same state without ever
  // visiting the harvested planet or seeing a replay of past activity.
  const c=connect(w,'c'),late=game(),watch=surfaceReplica()
  travel(c.g)
  travel(late)
  const first=wire(c.seat.sync())
  assert.deepEqual(first.depleted,{full:true,areas:{[home]:ids}})
  watch.attach(late,first)
  land(late)
  checkTile(late,ids)
  travel(late)
  a.seat.leave()
  now+=120000
  const regrowth=wire(c.seat.sync())
  assert.deepEqual(regrowth.depleted.areas[home],[ids[1]])
  watch.receive(late,regrowth)
  land(late)
  checkTile(late,ids,false,true)
  travel(late)
  now+=180000
  const respawn=wire(c.seat.sync())
  assert.deepEqual(respawn.depleted.areas[home],[])
  watch.receive(late,respawn)
  land(late)
  checkTile(late,ids,false,false)
})
