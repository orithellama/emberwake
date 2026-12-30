import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {acceptGuild,deliveryIssue,finishGuild,guildAction,guildById,guildPoints,makeGuild,recipeById,solveGuild} from '../public/guild.js'
import {guildQuests,guildRecipes,guildLabel} from '../public/guild-data.js'
import {guildGear} from '../public/guild-gear.js'
import {equip,gearInfo,stats} from '../public/gear.js'
import {capacity,stacks,takeLoot} from '../public/pack.js'
import {refreshHunt} from '../public/respawn.js'
import {trades} from '../public/professions.js'
import {raw} from '../public/harvests.js'
import {firstVisit} from '../public/kingdoms.js'

const fresh=()=>new Game(newGame(413))
const reload=g=>new Game(structuredClone(g.s))
const home=g=>g.jump(0,0,0,-42)
const seams=(g,key)=>g.zone.objects.filter(o=>o.guildOre===key)

test('pasture cows drop hides, and actual gathering and tanning yield a wearable ranged vest',()=>{
  let g=fresh()
  assert.equal(acceptGuild(g,'hide'),true)
  assert.equal(acceptGuild(g,'hide'),false)
  assert.equal(acceptGuild(g,'uniform'),false)
  g.jump(1,0)
  for(const cow of g.zone.objects.filter(o=>o.kind==='cow').slice(0,2))g.hit(cow,100,'sword')
  assert.equal(g.s.workshop.cowhide,0)
  assert.equal(g.s.guild.hide.step,1)
  g=reload(g)
  for(const hide of g.zone.objects.filter(o=>o.item==='cowhide')){
    assert.ok(takeLoot(g,hide))
    assert.equal(takeLoot(g,hide),false)
  }
  assert.equal(g.s.workshop.cowhide,2)
  home(g)
  for(const flower of g.zone.objects.filter(o=>o.kind==='flower').slice(0,2))g.gather(flower)
  assert.equal(g.s.guild.hide.step,2)
  assert.ok(makeGuild(g,'tan'))
  g=reload(g)
  assert.equal(g.s.guild.hide.count,1)
  assert.ok(makeGuild(g,'tan'))
  assert.equal(g.s.workshop.cowhide,0)
  assert.equal(g.s.workshop.leather,2)
  assert.ok(makeGuild(g,'vest'))
  assert.equal(g.s.workshop.leather,0)
  assert.equal(makeGuild(g,'vest'),false)
  g.jump(1,0)
  assert.equal(finishGuild(g,'hide'),false)
  home(g)
  assert.ok(finishGuild(g,'hide'))
  g=reload(g)
  assert.equal(guildPoints(g.s),1)
  assert.equal(finishGuild(g,'hide'),false)
  assert.equal(acceptGuild(g,'uniform'),true)
  equip(g,7217)
  assert.equal(stats(g.s,'bow').bow,2)
})

test('ore seams save partial cuts, respawn once, and the guild takes both bars at delivery',()=>{
  let g=fresh()
  assert.equal(acceptGuild(g,'ore'),true)
  const hit=o=>{g.cd=0;g.gather(o)}
  for(const [key,x,y] of [['copper',-1,0],['iron',0,1]]){
    g.jump(x,y)
    const first=seams(g,key)[0]
    hit(first)
    g=reload(g)
    const [a,b]=seams(g,key)
    assert.deepEqual([a.x,a.y,a.cuts],[first.x,first.y,1])
    hit(a);hit(a);hit(a)
    assert.equal(g.s.workshop[key+'Ore'],1)
    hit(b);hit(b);hit(b)
    assert.equal(g.s.workshop[key+'Ore'],2)
    g.s.x=0;g.s.y=0
    const seconds=key==='copper'?120:180
    for(const o of [a,b])assert.equal(g.s.changes[o.id].returnAt,g.s.huntTime+seconds)
    refreshHunt(g,seconds-1)
    assert.equal(seams(g,key).filter(o=>o.gone).length,2)
    refreshHunt(g,1)
    assert.equal(seams(g,key).filter(o=>o.gone||o.cuts!==0).length,0)
  }
  home(g)
  g.s.bag.wood=2
  assert.ok(makeGuild(g,'copper'))
  assert.equal(finishGuild(g,'ore'),false)
  assert.ok(makeGuild(g,'iron'))
  g.s.workshop.copperBar=0
  assert.match(deliveryIssue(g,guildById.ore),/Copper bar/)
  assert.equal(finishGuild(g,'ore'),false)
  assert.equal(g.s.workshop.ironBar,1)
  g.s.workshop.copperBar=1
  assert.ok(finishGuild(g,'ore'))
  assert.equal(g.s.workshop.copperBar+g.s.workshop.ironBar,0)
  assert.equal(g.s.workshop.copperOre+g.s.workshop.ironOre,0)
  assert.ok(acceptGuild(g,'blade'))
})

test('herblore recipes consume exact ingredients once and fail safely with full bags',()=>{
  const g=fresh(),s=g.s
  s.bag.roseberry=2
  s.bag.flower=2
  for(const id in raw){
    if(stacks(s).length>=capacity(s))break
    s.bag[id]=1
  }
  const before=structuredClone(s)
  assert.equal(makeGuild(g,'oil'),false)
  assert.deepEqual(s,before)
  s.bag.roseberry=1
  assert.ok(makeGuild(g,'oil'))
  assert.equal(s.bag.flower,1)
  assert.equal(s.workshop.roseOil,1)
  assert.equal(makeGuild(g,'oil'),false)
  assert.equal(makeGuild(g,'ward'),false)
})

test('objectives require the correct world and ordered work, and puzzles only advance on a correct answer',()=>{
  const g=fresh()
  g.s.skill.ore=1000
  assert.equal(acceptGuild(g,'relay0'),false)
  g.s.journey.step=firstVisit(4)
  assert.ok(acceptGuild(g,'relay0'))
  guildAction(g,'harvest',{type:'ore'})
  assert.equal(g.s.guild.relay0.count,0)
  g.s.guild.toll={step:1,count:0,done:false}
  const clue=guildById.toll.steps[1]
  guildAction(g,'solve',clue.answer)
  assert.equal(solveGuild(g,'toll',(clue.answer+1)%clue.options.length),false)
  assert.equal(g.s.guild.toll.step,1)
  assert.ok(solveGuild(g,'toll',clue.answer))
  assert.equal(solveGuild(g,'toll',clue.answer),false)
  g.s.guild.bad={step:1,count:1,done:true}
  g.s.guild.hide={step:1,count:95,done:true}
  const next=reload(g)
  assert.equal(next.s.guild.bad,undefined)
  assert.deepEqual(next.s.guild.hide,{step:1,count:0,done:false})
})

test('all 40 quests and 25 recipes use reachable unlocks, real skills and permanent equipment IDs',()=>{
  const skills=new Set([...trades.map(t=>t.id),'craft','courier','combat'])
  const seen=new Set()
  assert.equal(Object.keys(guildById).length,40)
  assert.equal(Object.keys(recipeById).length,25)
  for(const q of guildQuests){
    for(const need of q.requires)assert.ok(guildById[need])
    for(const id of [...Object.keys(q.xp),...Object.keys(q.levels)])assert.ok(skills.has(id),id)
    for(const step of q.steps)if(step.event==='make')assert.ok(recipeById[step.key])
  }
  for(let pass=0;pass<guildQuests.length;pass++)for(const q of guildQuests){
    const requirements=q.requires.concat(q.steps.flatMap(o=>o.event==='make'?recipeById[o.key].requires||[]:[]))
    if(requirements.every(id=>seen.has(id)))seen.add(q.id)
  }
  assert.equal(seen.size,guildQuests.length)
  for(const r of guildRecipes){
    assert.ok(skills.has(r.skill))
    for(const id of [...Object.keys(r.gain),...Object.keys(r.cost)])assert.ok(guildLabel(id))
    if(r.requires)assert.ok(seen.has(r.requires))
  }
  for(const g of guildGear){
    assert.deepEqual(gearInfo(g.id),g)
    assert.equal(guildRecipes.filter(r=>r.gain['gear:'+g.id]).length,1)
  }
})
