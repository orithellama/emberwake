import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {harvestMinutes} from '../public/regrowth.js'
import {refreshHunt} from '../public/respawn.js'
import {clearObstacle,CLEARED} from '../public/build.js'
import {capacity,stacks} from '../public/pack.js'
import {skillThreshold} from '../public/progression.js'
import {rawId,harvestStack} from '../public/harvests.js'

const fresh=(r=0)=>{const g=new Game({...newGame(413),r});g.s.skill.wood=skillThreshold(99);return g}
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
function node(g,kind,specialty){
  const o=g.zone.objects.find(o=>!o.gone&&!o.story&&!o.guildOre&&o.kind===kind&&o.specialty===specialty)
  assert.ok(o,g.zone.key+' · '+(specialty||kind))
  Object.assign(g.s,{x:o.x,y:o.y+14})
  return o
}
function gather(g,o){
  const hits=(o.hardness||1)-(o.cuts||0)
  for(let i=0;i<hits;i++){g.cd=0;g.gather(o)}
}
function deadline(g,id){
  const due=g.s.changes[id]?.returnAt
  assert.ok(due>=g.s.huntTime+60&&due<=g.s.huntTime+360,id+' must regenerate in 1–6 active minutes')
  return due
}
const sameSpot=(g,{id,x,y,kind})=>{
  const matches=g.zone.objects.filter(o=>o.id===id)
  assert.equal(matches.length,1)
  const [o]=matches
  assert.deepEqual([o.x,o.y,o.kind],[x,y,kind])
  assert.ok(!o.gone)
  if(o.hardness)assert.equal(o.cuts,0)
  assert.equal(g.s.changes[id],undefined)
  return o
}

test('species and their home worlds set the delay independently of the harvester',()=>{
  for(const [id,minutes] of Object.entries({
    wood:2,riverbirch:2,ironbark:3,rainvine:4,gloamwood:5,raw3tree:6,
    raw1tree:3,raw1tree1:4,raw1tree2:4,raw2tree:5,cloudfir:6
  })){
    assert.equal(harvestMinutes('tree',id),minutes,id)
    assert.equal(harvestMinutes('log',id),Math.floor(minutes/2),id)
  }
  assert.equal(harvestMinutes('log','raw20tree'),3)
  assert.equal(harvestMinutes('ore','raw20ore'),6)
})

test('ordinary resources return in place once at the species deadline, ready for another harvest',()=>{
  for(const [kind,staple,minutes,r] of [
    ['tree','wood',2],['log','wood',1],['ore','ore',2],['shroom','shroom',1],['flower','flower',1],
    ['bush','roseberry',1],['cactus','dewpear',1],['tree','raw1tree',3,1],['ore','raw1ore',3,1]
  ]){
    const g=fresh(r),{s}=g
    if(kind==='cactus')g.jump(0,4)
    const o=node(g,kind),spot={...o},key=kind==='tree'||kind==='log'?harvestStack(s,o):staple,before=s.bag[key],amount=1
    refreshHunt(g,47)
    gather(g,o)
    const due=deadline(g,o.id)
    assert.equal(due,s.huntTime+60*minutes,kind)
    assert.equal(s.bag[key],before+amount)
    assert.equal(s.chops[o.id],undefined)
    if(kind==='tree')assert.equal(o.kind,'stump')
    else assert.ok(o.gone)
    s.x=o.x>0?-110:110
    s.minutes+=3*1440
    refreshHunt(g,due-s.huntTime-1)
    const waiting=g.zone.objects.find(t=>t.id===o.id)
    assert.ok(waiting.gone||waiting.kind==='stump')
    refreshHunt(g,1)
    refreshHunt(g)
    const next=sameSpot(g,spot)
    assert.equal(s.bag[key],before+amount)
    Object.assign(s,{x:next.x,y:next.y+14})
    gather(g,next)
    assert.equal(s.bag[key],before+2*amount)
    deadline(g,o.id)
  }
})

test('a labeled tree or vein pays exactly one despite tool, skill and field kit bonuses',()=>{
  for(const [r,i,j,kind,key,minutes] of [
    [0,1,-1,'tree','ironbark',3],[0,3,0,'tree','rainvine',4],[0,-2,-3,'ore','skyflint',4],
    [1,0,0,'ore','coalheart',4],[0,-4,-1,'shroom','nightlace',3],[0,0,0,'bush','rosehoney',2]
  ]){
    const g=fresh(r),{s}=g
    g.jump(i,j)
    const o=node(g,kind,key),local=rawId(s,kind),before=s.bag[local]
    assert.ok(g.action.includes(g.itemName(key)))
    s.skill.ore=s.skill.gather=skillThreshold(6)
    s.gear.kit_forest=s.gear.kit_badlands=1
    s.armory.owned=[200,240].map(id=>({id,count:1}))
    s.armory.equipped={axe:240,pick:200}
    gather(g,o)
    assert.equal(s.bag[key],kind==='tree'||kind==='ore'?1:2,key)
    assert.equal(s.bag[local],before,'Unexpected '+local+' from '+key)
    assert.equal(deadline(g,o.id),s.huntTime+60*minutes,key)
  }
})

test('specialty capacity checks use the exact stack, even with no free backpack slots',()=>{
  const g=fresh(),{s}=g
  g.jump(1,-1)
  const o=node(g,'tree','ironbark')
  s.bag.wood=1
  s.armory.owned=Array.from({length:capacity(s)-stacks(s).length},(_,id)=>({id,count:1}))
  g.gather(o)
  assert.equal(o.cuts,0)
  assert.equal(s.changes[o.id],undefined)
  s.bag.wood=0
  s.bag.ironbark=1
  gather(g,o)
  assert.equal(s.bag.ironbark,2)
  assert.equal(s.bag.wood,0)
  assert.equal(stacks(s).length,capacity(s))
})

test('partial chops survive reload, and leaving a cached or evicted zone never restarts a timer',()=>{
  let g=fresh()
  g.jump(1,-1)
  const tree=node(g,'tree','ironbark'),spot={...tree}
  g.gather(tree)
  assert.equal(g.s.changes[tree.id],undefined)
  g=reload(g)
  const oak=g.zone.objects.find(o=>o.id===tree.id)
  assert.equal(oak.cuts,1)
  gather(g,oak)
  const due=deadline(g,oak.id)
  g.jump(1,0)
  refreshHunt(g,90)
  g.jump(1,-1,80,0)
  assert.equal(g.zone.objects.find(o=>o.id===tree.id).kind,'stump')
  g=reload(g)
  assert.equal(g.s.changes[tree.id].returnAt,due)
  assert.equal(g.s.huntTime,90)
  const away=reload(g)
  for(const [game,x] of [[g,1],[away,6]]){
    game.jump(x,0)
    refreshHunt(game,due-90)
    game.jump(1,-1,80,0)
    const next=sameSpot(game,spot)
    assert.equal(next.specialty,'ironbark')
    Object.assign(game.s,{x:next.x,y:next.y+14})
    gather(game,next)
    assert.equal(game.s.bag.ironbark,2)
  }
})

test('clearing a stump for crowns permanently cancels regrowth, including across saves',()=>{
  let g=fresh()
  const oak=node(g,'tree')
  gather(g,oak)
  deadline(g,oak.id)
  g.building=true
  assert.equal(clearObstacle(g,oak),'')
  refreshHunt(g,901)
  g=reload(g)
  refreshHunt(g,901)
  assert.equal(g.s.changes[oak.id],CLEARED)
  assert.ok(!g.zone.objects.some(o=>o.id===oak.id&&!o.gone))
})

test('old harvest marks start a timer once and due resources wait for their spot to be clear',()=>{
  let g=fresh()
  const spot={...node(g,'tree')}
  g.s.changes[spot.id]=1
  g=reload(g)
  const due=deadline(g,spot.id)
  const stump=g.zone.objects.find(o=>o.id===spot.id)
  assert.equal(stump.kind,'stump')
  Object.assign(g.s,{x:spot.x,y:spot.y})
  refreshHunt(g,due)
  assert.equal(stump.kind,'stump')
  g.s.x=0
  const bench={kind:'bench',x:spot.x,y:spot.y}
  g.zone.objects.push(bench)
  refreshHunt(g,1)
  assert.equal(stump.kind,'stump')
  assert.equal(g.s.changes[spot.id].returnAt,due)
  bench.gone=true
  refreshHunt(g,1)
  sameSpot(g,spot)
})

test('legacy long resource timers are capped without extending shorter saved waits',()=>{
  const g=fresh()
  const tree=node(g,'tree'),ore=node(g,'ore')
  g.s.huntTime=50
  g.s.changes[tree.id]={returnAt:900}
  g.s.changes[ore.id]={returnAt:65}
  const next=reload(g)
  assert.equal(next.s.changes[tree.id].returnAt,170)
  assert.equal(next.s.changes[ore.id].returnAt,65)
})

test('pasture cows still respawn after five minutes while logs return sooner',()=>{
  const g=fresh()
  const log=node(g,'log')
  gather(g,log)
  g.jump(1,0)
  const cow=node(g,'cow'),spot={...cow}
  g.hit(cow,100,'sword')
  g.s.x=cow.x>0?-110:110
  refreshHunt(g,299)
  assert.ok(g.zone.objects.find(o=>o.id===cow.id).gone)
  refreshHunt(g,1)
  assert.equal(sameSpot(g,spot).hp,spot.max)
  g.jump(0,0)
  assert.equal(g.zone.objects.find(o=>o.id===log.id).gone,false)
})
