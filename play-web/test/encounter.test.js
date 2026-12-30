import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {campaignCheckpoint,predictionCheck} from '../public/encounter.js'
import {lairs} from '../public/lairs.js'
import {areaKey,population,surfaceReplica} from '../public/living.js'
import {follow,pointTo,hasPath,resumeFight} from '../public/path.js'
import {overworld} from '../online/overworld.js'
import {memoryStore} from '../online/memory.js'
import {hostWorlds} from '../online/worlds.js'

const wire=value=>JSON.parse(JSON.stringify(value))
const spider=g=>g.zone.objects.find(o=>o.native?.lair&&!o.gone)
test('a corrected shared monster respawns at its original position without lingering damage',()=>{
  const g=new Game(newGame(413))
  surfaceReplica().attach(g)
  const {o}=Array.from(population(g).values()).find(s=>s.kind==='slime')
  const {x,y}=o
  o.x+=32
  o.hp--
  o.burn={until:g.time+5}
  const copy=Game.resume(wire(campaignCheckpoint(g,true)))
  const replica=surfaceReplica(),area=areaKey(copy)
  replica.attach(copy)
  const restored=population(copy).get(o.id).o
  assert.equal(restored.hp,o.hp)
  assert.deepEqual(restored.burn,o.burn)
  replica.receive(copy,{area,down:[o.id],foes:[]})
  replica.receive(copy,{area,down:[],foes:[]})
  assert.deepEqual([restored.hp,restored.x,restored.y,restored.burn],[o.max,x,y,undefined])
})
function lairFight(realm){
  const site=lairs(413,realm).find(b=>b.boss.shape==='spider')
  const g=new Game(newGame(413))
  g.jump(site.i,site.j,0,0,'',realm)
  const boss=spider(g)
  Object.assign(g.s,{x:boss.x+24,y:boss.y})
  g.hit(boss,600,'blade')
  for(let i=0;i<20;i++)g.tick(1/30)
  assert.equal(boss.hp,3400)
  assert.equal(boss.state,'windup')
  return g
}

for(const realm of [0,3])test('spider lair '+realm+' survives corrections, target tracking and a follow-up attack',()=>{
  const g=lairFight(realm),boss=spider(g)
  const host=overworld(null,()=>450000).seat({id:'hero'},()=>true)
  host.before(g);host.after(g)
  const area=host.sync(true)
  assert.ok(!area.foes.some(([id])=>id===boss.id))
  assert.ok(pointTo(g,boss,boss))
  const copy=Game.resume(wire(campaignCheckpoint(g,true)))
  surfaceReplica().attach(copy,wire(area))
  resumeFight(g,copy)
  assert.ok(hasPath(copy))
  assert.equal(predictionCheck(copy),predictionCheck(g))
  const twin=spider(copy)
  assert.equal(twin.hp,boss.hp)
  assert.equal(twin.until,boss.until)
  assert.deepEqual(twin.aim,wire(boss.aim))
  for(let i=0;i<50;i++){
    for(const scene of [g,copy]){
      const [dx,dy]=follow(scene,1/30)
      scene.tick(1/30,dx,dy)
    }
    assert.deepEqual([twin.hp,twin.x,twin.y,twin.state],[boss.hp,boss.x,boss.y,boss.state])
  }
  assert.ok(twin.hp<3400)
  copy.defeat(twin)
  const cleared=Game.resume(wire(campaignCheckpoint(copy)))
  assert.equal(spider(cleared),undefined)
  resumeFight(g,cleared)
  assert.equal(hasPath(cleared),false)
})

test('a saved lair reopens at the same HP after a world restart',async()=>{
  const store=memoryStore([1])
  const boot=()=>hostWorlds({store,ids:[1],onFault:assert.fail,
    engine:{template:'<html><body></body></html>',engine:(_, {state})=>{
      const game=state.encounter?Game.resume(state):lairFight(0)
      return {game,step(){game.tick(1/30)}}
    }}})
  let host=await boot()
  try{
    const pilot=await host.worlds.get(1).join('ari','Ari')
    await pilot.rpc({op:'play',seq:1,inputs:[['step',0,0,false]]})
    await pilot.rpc({op:'save'})
    await pilot.leave()
    await host.close()
    host=await boot()
    const again=await host.worlds.get(1).join('ari','Ari')
    const restored=Game.resume(wire(again.welcome.campaign))
    assert.equal(spider(restored).hp,3400)
    assert.equal(spider(restored).state,'windup')
    assert.ok(!('encounter' in restored.s))
    await again.leave()
  }finally{await host.close()}
})

test('corrections rebind in-flight spells to the restored spawn and preserve combat timers',()=>{
  const g=lairFight(0),target=spider(g)
  g.s.style='staff'
  g.attack(target)
  assert.ok(g.fx.some(f=>f.shot&&f.to===target))
  g.counterUntil=g.time+.5
  g.counterFactor=1.4
  target.infusion={type:'spark',until:g.time+4}
  const copy=Game.resume(wire(campaignCheckpoint(g,true)))
  const twin=spider(copy)
  assert.equal(copy.counterFactor,1.4)
  assert.equal(copy.counterUntil,g.counterUntil)
  assert.deepEqual(twin.infusion,target.infusion)
  assert.ok(copy.fx.some(f=>f.shot&&f.to===twin))
  for(let i=0;i<10;i++){g.tick(1/30);copy.tick(1/30)}
  assert.equal(twin.hp,target.hp)
  assert.ok(twin.hp<3400)
})
