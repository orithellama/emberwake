import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {harvestStack} from '../public/harvests.js'
import { buildIssue, clearObstacle, placeCamp, packCamp, tickCamp, populateCamp, useCamp, buildPages } from '../public/build.js'
import { nightState } from '../public/night.js'
import { landscape, onRoute } from '../public/art/continents.js'
import { monsters } from '../public/world.js'
import { occupiedBase } from '../public/obstacles.js'
import { setReturn } from '../public/homestead.js'
import { trainCamper } from './estate-fixtures.js'

function game(state){
  const g=new Game(state||newGame(21),(type,value)=>{if(type==='dialog')g.prompt=value})
  if(!state){
    for(const k of Object.keys(newGame(21).bag))g.s.bag[k]=24
    trainCamper(g)
  }
  return g
}
function spot(g,type) {
  for(let d=38;d<120;d+=8)for(let a=0;a<6.28;a+=.28){
    const x=Math.round(g.s.x+Math.cos(a)*d),y=Math.round(g.s.y+Math.sin(a)*d)
    if(!buildIssue(g,type,x,y))return {x,y}
  }
  assert.fail('No spot for '+type)
}
function build(g,type){
  const {x,y}=spot(g,type)
  assert.equal(placeCamp(g,type,x,y,true),'')
  return g.zone.objects.find(o=>o.camp&&o.x===x&&o.y===y)
}
function pick(g,label){
  const item=g.prompt.buttons.find(([name])=>name.startsWith(label))
  assert.ok(item,label+' in '+g.prompt.title)
  item[1]()
  return item[1]
}
function approach(g,o){
  Object.assign(g.s,{x:o.x,y:o.y+6})
  useCamp(g,o)
}

test('build checks enforce geometry and cost before spending, including in an outdoor town',()=>{
  const g=game()
  const clear=spot(g,'tent'),{x,y}=clear
  assert.ok(buildIssue(g,'tent',x+600,y))
  assert.ok(buildIssue(g,'tent',.4,0))
  assert.ok(buildIssue(g,'constructor',x,y))
  assert.ok(buildIssue(g,'tent',0,-93))
  const npc={x:x+23,y,kind:'villager'}
  g.zone.objects.push(npc)
  assert.match(buildIssue(g,'tent',x,y),/people/)
  npc.gone=true
  g.s.bag.flower=1
  assert.match(placeCamp(g,'tent',x,y),/sunleaf/)
  assert.equal(g.s.bag.wood,24)
  g.s.bag.flower=2
  assert.equal(placeCamp(g,'tent',x,y,true),'')
  assert.equal(g.s.bag.wood,19)
  assert.equal(g.s.bag.flower,0)
  assert.ok(placeCamp(g,'fire',x,y))
  assert.equal(g.s.outposts.length,1)
  g.jump(0,0,0,0,'cave')
  assert.match(buildIssue(g,'fire',x,y),/outdoors/)
  assert.ok(!g.zone.objects.some(o=>o.camp))
})

test('chopped stumps persist until paid clearance, and the exact same ground supports a saved structure',()=>{
  const g=game()
  const tree=g.zone.objects.find(o=>!o.gone&&o.kind==='tree'&&o.x===152)
  const {x,y,id}=tree
  Object.assign(g.s,{x:x-32,y})
  g.s.skill.wood=skillThreshold(woodLevel(harvestStack(g.s,tree)))
  for(let n=0;n<tree.hardness;n++){g.cd=0;g.gather(tree)}
  assert.equal(tree.kind,'stump')
  const loaded=game(structuredClone(g.s)),s=loaded.s
  const stump=loaded.zone.objects.find(o=>o.id===id)
  assert.equal(stump.kind,'stump')
  assert.equal(occupiedBase(loaded.zone,x,y),true)
  assert.equal(buildIssue(loaded,'bench',x,y),'Site occupied')
  const wallet=s.bag.coin
  assert.ok(clearObstacle(loaded,stump),'disabled outside build mode')
  loaded.building=true
  assert.equal(clearObstacle(loaded,stump),'')
  assert.equal(occupiedBase(loaded.zone,x,y),false)
  assert.ok(clearObstacle(loaded,stump),'a second press cannot charge twice')
  assert.equal(s.bag.coin,wallet-3)
  assert.equal(placeCamp(loaded,'bench',x,y),'')
  const next=game(structuredClone(s))
  assert.ok(next.zone.objects.find(o=>o.id===id).gone)
  assert.ok(next.zone.objects.some(o=>o.camp?.type==='bench'&&o.x===x&&o.y===y))
  assert.equal(next.s.bag.coin,wallet-3)
})

test('land clearing takes the shown crowns once, keeps nearby objects and never pays harvest rewards',()=>{
  for(const [kind,price] of [['rock',5],['ore',6],['log',2]]){
    const g=game(),{s}=g
    const o=g.zone.objects.find(o=>o.kind===kind&&!o.gone)
    const before=g.zone.objects.filter(p=>!p.gone&&o!==p).map(p=>p.id)
    Object.assign(s,{x:o.x+27,y:o.y})
    if(kind==='ore')s.chops[o.id]=1
    g.building=true
    s.bag.coin=price-1
    assert.match(clearObstacle(g,o),/crowns/)
    assert.ok(!o.gone)
    assert.equal(s.bag.coin,price-1)
    s.bag.coin=price
    const items={...s.bag,coin:0},skills={...s.skill}
    assert.equal(clearObstacle(g,o),'')
    assert.equal(s.chops[o.id],undefined)
    assert.deepEqual(s.bag,items)
    assert.deepEqual(s.skill,skills)
    assert.deepEqual(g.zone.objects.filter(p=>!p.gone).map(p=>p.id),before)
    const next=game(structuredClone(s))
    assert.ok(next.zone.objects.find(p=>p.id===o.id).gone)
  }
})

test('clearing rejects stale targets, valuable nodes, hazards, interiors and distant objects without payment',()=>{
  const g=game()
  const rock=g.zone.objects.find(o=>!o.gone&&o.kind==='rock')
  const funds=g.s.bag.coin
  g.building=true
  Object.assign(g.s,{x:rock.x+30,y:rock.y})
  assert.ok(clearObstacle(g,{...rock}))
  for(const flag of ['incident','vent','ruin','story','native']){
    rock[flag]=true
    assert.ok(clearObstacle(g,rock))
    delete rock[flag]
  }
  for(const o of g.zone.objects.filter(o=>['tree','house','ship','villager','chest'].includes(o.kind))){
    Object.assign(g.s,{x:o.x,y:o.y})
    assert.ok(clearObstacle(g,o))
  }
  Object.assign(g.s,{x:rock.x+129,y:rock.y})
  assert.ok(clearObstacle(g,rock))
  g.jump(0,0,0,0,'cave')
  assert.ok(clearObstacle(g,rock))
  assert.ok(clearObstacle(g,g.zone.objects.find(o=>o.kind==='rock')))
  assert.equal(g.s.bag.coin,funds)
  assert.ok(!rock.gone)
})

test('building on a lake or bridge fails even though the game lets pilots wade or cross',()=>{
  const g=game()
  for(let i=1;i<=16;i++){
    const z=g.at(i,0)
    for(let x=-190;x<=190;x+=16)for(let y=-180;y<=180;y+=16){
      if(!['water','wood'].includes(landscape(z,x,y)))continue
      g.jump(i,0,x+40,y)
      g.zone.objects=[]
      assert.match(buildIssue(g,'fire',x,y),/land|bridge/)
      return
    }
  }
  assert.fail('No water on test route')
})

test('a saved chest on a new street moves off the road once and keeps its supplies',()=>{
  const s=newGame(413),loc={r:0,i:0,j:0,x:0,y:132}
  s.outposts=[{...loc,type:'chest',stash:{ore:9}}]
  const g=game(s),box=s.outposts[0]
  assert.ok(onRoute(g.zone,loc.x,loc.y))
  assert.ok(!onRoute(g.zone,box.x,box.y))
  assert.equal(box.stash.ore,9)
  const loaded=game(structuredClone(s))
  assert.deepEqual(loaded.s.outposts,s.outposts)
  assert.equal(loaded.zone.objects.filter(o=>o.camp?.type==='chest').length,1)
})

test('a campfire trains Firemaking, a tent trains Construction and neither trains Crafting',()=>{
  const g=game(),s=g.s,before=s.professions.construction
  build(g,'fire')
  assert.deepEqual([s.skill.fire,s.professions.construction,s.skill.craft],[15,before,0])
  build(g,'tent')
  assert.deepEqual([s.skill.fire,s.professions.construction,s.skill.craft],[15,before+18*10,0])
})

test('multiple campfires survive area rebuilds, use existing shelter rules and are packed once',()=>{
  const g=game()
  const a=build(g,'fire'),b=build(g,'fire')
  assert.equal(g.s.bag.wood,20)
  assert.equal(g.s.camps[g.zone.key].x,b.x)
  const next=game(structuredClone(g.s))
  populateCamp(next.s,next.zone)
  const fires=next.zone.objects.filter(o=>o.kind==='fire'&&o.camp)
  assert.equal(fires.length,2)
  assert.deepEqual(fires.map(o=>o.id),[a.id,b.id])
  assert.ok(fires.every(o=>o.camp.flip))
  assert.ok(!next.zone.objects.some(o=>o.placed))
  next.s.minutes=1290
  Object.assign(next.s,{x:fires[1].x,y:fires[1].y+6,hp:3})
  assert.equal(nightState(next).fire,1)
  next.use()
  assert.equal(next.s.hp,next.max)
  assert.equal(packCamp(next,fires[1]),'')
  assert.ok(packCamp(next,fires[1]))
  assert.equal(next.s.bag.wood,21)
  assert.equal(next.s.respawn,null)
  assert.equal(next.s.camps[next.zone.key].x,a.x)
  assert.ok(setReturn(next,next.zone.key))
  assert.ok(next.s.respawn)
  Object.assign(next.s,{x:fires[0].x,y:fires[0].y+6})
  assert.equal(packCamp(next,fires[0]),'')
  assert.equal(next.s.respawn,null)
  assert.equal(next.s.camps[next.zone.key],undefined)
})

test('quick camp validates both sites and the combined cost before building, even with mixed timber',()=>{
  const g=game(),s=g.s
  const before=s.professions.construction
  const x=s.x+40,y=s.y+48
  assert.equal(buildIssue(g,'camp',x,y,true),'')
  s.bag.wood=6
  assert.match(placeCamp(g,'camp',x,y,true),/Need 1 heartwood/)
  assert.equal(s.bag.flower,24)
  assert.equal(s.bag.wood,6)
  assert.equal(s.outposts.length,0)
  s.bag.raw1tree=1
  const npc={kind:'villager',x:x+32,y:y-24}
  g.zone.objects.push(npc)
  assert.match(placeCamp(g,'camp',x,y,true),/people/)
  assert.equal(s.bag.wood,6)
  assert.equal(s.outposts.length,0)
  npc.gone=true
  assert.deepEqual([s.skill.fire,s.professions.construction],[0,before])
  assert.equal(placeCamp(g,'camp',x,y,true),'')
  assert.deepEqual([s.skill.fire,s.professions.construction,s.skill.craft],[15,before+18*10,0])
  assert.equal(s.bag.wood,0)
  assert.equal(s.bag.raw1tree,0)
  assert.equal(s.bag.flower,22)
  assert.deepEqual(s.outposts.map(p=>p.type),['tent','fire'])
  assert.ok(s.outposts.every(p=>p.flip))
  assert.equal(s.respawn.x,x)
  assert.equal(s.respawn.y,y+6)
  const loaded=game(structuredClone(s))
  const structures=loaded.zone.objects.filter(o=>o.camp)
  assert.equal(structures.length,2)
  assert.equal(packCamp(loaded,structures.find(o=>o.camp.type==='tent')),'')
  assert.equal(loaded.s.outposts[0].type,'fire')
  assert.deepEqual(loaded.s.respawn,s.respawn)
  assert.equal(loaded.s.bag.wood,2)
})

test('quick camp reserves two save slots and rejects a virtual plan in a saved outpost',()=>{
  const s=newGame(21)
  s.outposts=Array.from({length:255},(_,i)=>({i:i+1,j:0,r:0,x:0,y:0,type:'fire'}))
  s.outposts.push({i:0,j:0,r:0,x:40,y:6,type:'camp'})
  const g=game(s)
  trainCamper(g)
  Object.assign(s.bag,{wood:7,flower:2})
  assert.equal(s.outposts.length,255)
  assert.match(placeCamp(g,'camp',40,6,true),/room for two/)
  assert.equal(s.outposts.length,255)
  assert.equal(s.bag.wood,7)
})

test('supply chests preserve deposits, refund on packing and reject repeated stale transfers',()=>{
  const g=game(),o=build(g,'chest')
  approach(g,o)
  pick(g,'Heartwood')
  const deposit=pick(g,'Store 20')
  deposit()
  assert.equal(g.s.bag.wood,0)
  const next=game(structuredClone(g.s))
  const chest=next.zone.objects.find(o=>o.camp)
  approach(next,chest)
  pick(next,'Heartwood')
  const action=pick(next,'Take 1')
  assert.equal(next.s.bag.wood,1)
  assert.equal(packCamp(next,chest),'')
  action()
  assert.equal(next.s.bag.wood,22)
  assert.equal(next.s.bag.ore,23)
})

test('sunleaf snares affect an ordinary foe once and must be reset before the next trigger',()=>{
  const g=game(),o=build(g,'snare')
  const foe={kind:'demon',x:o.x,y:o.y,hp:20,stunned:-.02}
  const champion={...foe,champion:true}
  g.zone.objects.push(champion,foe)
  tickCamp(g)
  assert.equal(foe.stunned,4)
  assert.equal(champion.stunned,-.02)
  foe.stunned=0
  tickCamp(g)
  assert.equal(foe.stunned,0)
  approach(g,o)
  pick(g,'Arm')
  assert.equal(g.s.bag.flower,22)
  tickCamp(g)
  assert.equal(foe.stunned,4)
  assert.equal(o.camp.armed,false)
})

test('tent sleep, drying and honing use the game clock and consume supplies exactly once',()=>{
  const g=game()
  const tent=build(g,'tent'),rack=build(g,'rack'),bench=build(g,'bench')
  for(const o of g.zone.objects)if(monsters.includes(o.kind))o.gone=true
  g.s.minutes=1345
  g.s.hp=5
  approach(g,tent)
  const sleep=pick(g,'Sleep')
  sleep()
  assert.equal(g.s.minutes,1800)
  assert.equal(g.s.bag.shroom,23)
  assert.equal(g.s.hp,g.max)
  approach(g,rack)
  pick(g,'Dry 2')
  assert.equal(rack.camp.ready,1920)
  g.s.minutes+=120;g.s.hp=2
  approach(g,rack)
  const eat=pick(g,'Eat')
  eat()
  assert.equal(g.s.hp,24)
  assert.equal(g.s.bag.shroom,21)
  approach(g,bench)
  pick(g,'Hone')
  assert.equal(g.blessing.attack,2)
  g.s.minutes+=61
  assert.equal(g.blessing,null)
})

test('imported structures have bounded state, valid coordinates and no unexpected runtime properties',()=>{
  const state=newGame(21),base={r:0,i:0,j:0,x:110,y:80,type:'chest'}
  state.outposts=[{...base,type:'constructor'},{...base,i:1e12},{...base,x:281},{...base,kind:'guardian',doorway:true,stash:{coin:100000,wood:40,ore:3}},base]
  const g=game(state)
  assert.equal(g.s.outposts.length,1)
  const o=g.zone.objects.find(o=>o.camp)
  assert.equal(o.kind,'camp')
  assert.ok(!o.doorway)
  assert.equal(o.camp.stash.coin,undefined)
  assert.equal(o.camp.stash.wood,40)
  assert.equal(o.camp.stash.ore,0)
  const clearing=buildPages().find(p=>p.id==='clear-land')
  assert.deepEqual([clearing.stats['Fallen log'],clearing.stats.Stump,clearing.stats.Rock,clearing.stats['Ore deposit']],
    ['2 crowns','3 crowns','5 crowns','6 crowns'])
})
