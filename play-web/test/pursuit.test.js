import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {areaKey,population,surfaceReplica} from '../public/living.js'
import {campaignCheckpoint} from '../public/encounter.js'
import {advancePursuit,enemyStep,pursuitSight} from '../public/pursuit.js'
import {townGuards} from '../public/town-defense.js'
import {overworld} from '../online/overworld.js'
import {W,H} from '../public/world.js'

const copy=x=>JSON.parse(JSON.stringify(x))
const id='0:5:7:#0'
function enter(world,name,i=5,j=7,x=0,y=219,seed=45){
  const g=new Game(newGame(seed))
  g.jump(i,j,x,y)
  const seat=world.seat({id:name},()=>true,(g,o)=>g.defeat(o,true))
  seat.before(g)
  return {g,seat}
}

test('an enemy sees and attacks across an edge before the player crosses it',()=>{
  const g=new Game(newGame(45))
  g.jump(5,8,0,-206)
  const z=g.at(5,7)
  const bat={id:'test',kind:'bat',hp:24,max:30,x:0,y:191,homeX:0,homeY:191,phase:0}
  z.objects.push(bat)
  g.tick(.05)
  assert.ok(bat.alert>g.time)
  assert.ok(g.zone.objects.includes(bat))
  assert.equal(bat.y,191-H+41*.05)
  for(let n=0;n<5;n++)g.tick(.05)
  const aim=bat.aim,until=bat.until
  assert.equal(bat.state,'windup')
  for(let n=0;n<4;n++){
    g.move(0,-221)
    g.move(0,221)
    assert.equal(bat.hp,24)
    assert.equal(bat.aim,aim)
    assert.equal(bat.until,until)
    assert.equal(g.zone.objects.filter(o=>o===bat).length,1)
    assert.equal(z.objects.includes(bat),false)
  }
  g.hurt=0
  for(let n=0;n<20;n++)g.tick(.05)
  assert.ok(g.s.hp<g.max)
  assert.ok(bat.y>-H/2)
})

test('sight still respects stealth, ordinary enemies turn home on long kites and keepers stay put',()=>{
  const g=new Game(newGame(45))
  g.jump(5,7,0,219)
  const e={kind:'bat',x:0,y:213,homeX:0,homeY:213,lookX:0,lookY:-1,hp:10,max:30}
  g.s.adventure.stealth=true
  assert.equal(pursuitSight(g,e),11)
  e.alert=10
  assert.equal(pursuitSight(g,e),198)
  assert.ok(enemyStep(g,e,0,221,true))
  e.homeY=-300
  assert.equal(pursuitSight(g,e),0)
  assert.equal(e.hp,10)
  for(const extra of [{boss:true},{native:{lair:true}},{raider:{leader:true}},{worldBoss:true},{story:true}]){
    const keeper={...e,...extra,y:219}
    assert.equal(enemyStep(g,keeper,0,221,true),false)
  }
})

test('two pilots on opposite sides and a corrected client see one attack and one respawn',()=>{
  let now=500000
  const world=overworld(null,()=>now)
  const {g,seat}=enter(world,'runner'),home=areaKey(g),foe=population(g).get(id).o
  Object.assign(foe,{x:0,y:208,alert:5,state:'windup',pose:'windup',windup:0,until:.6,aim:{x:0,y:1,length:29}})
  g.hit(foe,10,'blade')
  seat.after(g)
  const other=enter(world,'observer',5,7,0,216)
  g.move(0,221)
  seat.after(g)
  assert.equal(foe.y,208-H)
  assert.equal(foe.state,'windup')
  other.seat.before(other.g)
  const seen=population(other.g).get(id).o
  assert.deepEqual([seen.observing,seen.hp,seen.y,seen.aim],[true,foe.hp,208,foe.aim])
  const client=Game.resume(copy(campaignCheckpoint(g,true)))
  const mirror=surfaceReplica()
  mirror.receive(client,copy(seat.sync(true)))
  const actor=client.zone.objects.find(o=>o.id===id)
  assert.equal(actor.roam.origin.key,foe.roam.origin.key)
  assert.deepEqual([actor.hp,actor.y,actor.aim],[foe.hp,foe.y,foe.aim])
  assert.equal(population(client,client.at(5,7)).get(id).o,actor)
  const before=mirror.checkpoint(client)
  foe.y+=20
  seat.after(g)
  mirror.receive(client,copy(seat.sync()),before)
  assert.equal(actor.y,foe.y)
  other.seat.before(other.g)
  assert.equal(seen.y,foe.y+H)
  g.hit(foe,99999,'blade')
  seat.after(g)
  other.seat.before(other.g)
  mirror.receive(client,copy(seat.sync()))
  assert.ok(actor.gone&&seen.gone)
  assert.deepEqual(world.snapshot(),[[home,id,800000]])
  now+=300001
  seat.before(g)
  other.seat.before(other.g)
  mirror.receive(client,copy(seat.sync()))
  assert.equal(foe.roam,undefined)
  assert.equal(actor.roam,undefined)
  assert.deepEqual([foe.hp,actor.hp,seen.hp],[foe.max,foe.max,foe.max])
  assert.deepEqual([foe.y,seen.y,actor.y],[foe.homeY,foe.homeY,foe.homeY])
  assert.deepEqual(world.snapshot(),[])
})

test('an observer can join midway through a long chase beyond the first neighbor',()=>{
  const world=overworld()
  const a=enter(world,'one')
  const foe=population(a.g).get(id).o
  Object.assign(foe,{x:0,y:H*1.5-7,alert:5})
  a.seat.after(a.g)
  const b=enter(world,'two',5,9,0,-210)
  advancePursuit(b.g,true)
  const observed=b.g.zone.objects.filter(o=>o.id===id)
  assert.equal(observed.length,1)
  assert.equal(observed[0].y,-H/2-7)
  const mirror=surfaceReplica(),client=new Game(newGame(45))
  client.jump(5,9,0,-210)
  mirror.attach(client,copy(b.seat.sync()))
  advancePursuit(client,true)
  const actor=client.zone.objects.find(o=>o.id===id)
  assert.equal(actor.y,observed[0].y)
  assert.equal(actor.hp,foe.hp)
})

test('real town volleys transfer guard damage on handoff and withhold all assists',()=>{
  const world=overworld(null,()=>400000)
  const a=enter(world,'a',-1,0,279,0,413)
  const slime=a.g.zone.objects.find(o=>o.kind==='slime'&&!o.gone)
  const home=areaKey(a.g)
  Object.assign(slime,{x:W/2-15,y:0,alert:10})
  a.g.hit(slime,1,'blade')
  a.seat.after(a.g)
  const b=enter(world,'b',0,0,-235,0,413)
  for(let n=0;n<100&&!(slime.guarded>=slime.max/2);n++){
    a.seat.before(a.g)
    a.g.tick(.05,n<13?1:0)
    a.seat.after(a.g)
  }
  assert.ok(townGuards(a.g).length)
  assert.ok(slime.guarded>=slime.max/2&&slime.hp>0)
  advancePursuit(b.g,true)
  const foe=b.g.zone.objects.find(o=>o.id===slime.id)
  assert.equal(foe.guarded,slime.guarded)
  assert.equal(foe.patrol.length,2)
  assert.equal(townGuards(b.g).length,0)
  const mirror=surfaceReplica(),client=new Game(newGame(413))
  client.jump(0,0,-235,0)
  mirror.attach(client,copy(b.seat.sync()))
  advancePursuit(client,true)
  assert.deepEqual(client.zone.objects.find(o=>o.id===slime.id).patrol,foe.patrol)
  assert.equal(foe.hp,slime.hp)
  b.g.hit(foe,500,'blade')
  b.seat.after(b.g)
  a.seat.before(a.g)
  assert.ok(slime.gone&&foe.gone)
  assert.deepEqual([a.g.s.kills,b.g.s.kills],[0,0])
  assert.deepEqual(world.snapshot(),[[home,slime.id,700000]])
})

test('scanning from the harbor skips peaceful and out-of-reach terrain but detects a visiting foe',()=>{
  const world=overworld()
  const {g}=enter(world,'resident',0,0,0,-42,413)
  const initial=g.zones.size
  for(let n=0;n<10;n++){
    g.s.y=-42-5*n
    advancePursuit(g,true)
  }
  assert.equal(g.zones.size,initial)
  const west=enter(world,'hunter',-1,0,279,0,413)
  const slime=west.g.zone.objects.find(o=>o.kind==='slime'&&!o.gone)
  Object.assign(slime,{x:W-90,y:0})
  west.seat.after(west.g)
  advancePursuit(g,true)
  const visitor=g.zone.objects.find(o=>o.id===slime.id)
  assert.equal(visitor.x,-90)
  assert.equal(visitor.hp,slime.hp)
  assert.equal(g.zones.size,initial+1)
})
