import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,recipes} from '../public/game.js'
import {nativeCrops,plant,plantIssue,plots,plotLimit,stage,plotLabel,tend,processCrop,waterCost} from '../public/nursery.js'
import {weather} from '../public/climate.js'
import {costPlan,ingredientPlan,ingredientsFor} from '../public/harvests.js'
import {capacity,stacks,packFull} from '../public/pack.js'
import {skillThreshold} from '../public/progression.js'

const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
function garden(r=0){
  const g=new Game({...newGame(413),r})
  g.s.skill.wood=skillThreshold(99)
  g.jump(0,0,35,40)
  return g
}
function fill(g){
  const s=g.s
  s.armory.owned=Array.from({length:capacity(s)-stacks(s).length},(_,id)=>({id,count:1}))
  assert.equal(stacks(s).length,capacity(s))
}
function waitFor(s,rain){
  for(let i=0;i<48;i++,s.minutes+=90)if((weather(s)==='rain')===rain)return
  assert.fail('Expected both rain and dry spells in Bloomreach')
}

test('a named cutting survives reload, grows in game time and can be watered again or cleared',()=>{
  let g=garden()
  g.s.bag.honeyoak=1
  const planted=g.s.minutes
  assert.equal(plant(g,'honeyoak'),'')
  assert.equal(g.s.bag.honeyoak,0)
  assert.equal(g.s.adventure.water,2)
  assert.equal(g.action,'Honey oak · 12h 0m to harvest')
  const original=plots(g.s)[0]
  assert.equal(stage(g.s,original),'shoot')
  assert.equal(original.due,planted+720)
  assert.equal(tend(g,original,'water'),'Already watered')
  assert.equal(tend(g,original,'harvest'),plotLabel(g.s,original))
  assert.equal(g.s.adventure.water,2)
  g.s.minutes+=360
  g=reload(g)
  const {s}=g,[bed]=plots(s)
  assert.deepEqual(bed,original)
  assert.equal(stage(s,bed),'growing')
  assert.equal(g.nearby.bed,bed)
  assert.equal(tend(g,original,'clear'),'Stand beside the bed')
  s.minutes=bed.due-1
  assert.equal(tend(g,bed,'harvest'),'0h 1m to harvest')
  assert.equal(s.professions.farming,0)
  s.minutes++
  assert.equal(stage(s,bed),'ready')
  assert.equal(g.action,'Honey oak · Ready to harvest')
  assert.equal(tend(g,bed,'harvest'),'')
  assert.equal(s.bag.honeyoak,1)
  assert.equal(s.harvestLog.honeyoak,1)
  assert.equal(s.professions.farming,24)
  assert.equal(stage(s,bed),'dry')
  assert.equal(tend(g,bed,'harvest'),'Needs water')
  assert.equal(s.bag.honeyoak,1)
  waitFor(s,false)
  assert.equal(tend(g,bed,'water'),'')
  assert.equal(s.adventure.water,1)
  assert.equal(bed.due,s.minutes+720)
  g.jump(0,0,-55,44)
  assert.equal(tend(g,bed,'clear'),'Stand beside the bed')
  g.jump(0,0,35,40)
  assert.equal(tend(g,bed,'clear'),'')
  assert.equal(s.bag.honeyoak,1)
  assert.equal(plots(s).length,0)
  assert.ok(!g.zone.objects.some(o=>o.bed))
  assert.ok(!reload(g).zone.objects.some(o=>o.bed))
})

test('native species, habitat, terrain and bed limits are checked before spending',()=>{
  const g=garden(),{s}=g
  Object.assign(s.bag,{raw1tree:1,ironbark:1,marshwillow:1,wood:3})
  assert.match(plant(g,'raw1tree'),/cannot take root/)
  assert.match(plant(g,'ironbark'),/Deep forest/)
  assert.match(plant(g,'marshwillow'),/riverbank/)
  assert.ok(!nativeCrops({r:2}).has('dewpear'))
  assert.equal(nativeCrops({inside:'moon'}).size,0)
  g.jump(0,0,0,-42)
  assert.match(plant(g,'wood'),/open ground/)
  g.jump(0,0,35,40)
  s.companions.riding=true
  assert.match(plant(g,'wood'),/on foot/)
  s.companions.riding=false
  assert.deepEqual([s.bag.raw1tree,s.bag.ironbark,s.bag.marshwillow,s.bag.wood,s.adventure.water],[1,1,1,3,3])
  assert.equal(plotLimit(s),2)
  assert.equal(plant(g,'wood'),'')
  assert.equal(plant(g,'wood'),'')
  assert.match(plant(g,'wood'),/No free beds/)
  assert.equal(s.bag.wood,1)
  assert.equal(s.adventure.water,1)
  assert.equal(plots(s).length,2)
  assert.equal(plots({...s,frontier:0}).length,0)
  s.professions.farming=skillThreshold(5)
  assert.equal(plotLimit(s),3)
  s.professions.farming=skillThreshold(99)
  assert.equal(plotLimit(s),6)
  s.realms[0].d.farm=true
  assert.equal(plotLimit(s),8)
})

test('Cinderdeep consumes two drinks per cycle while rain supplies the water for free',()=>{
  const hot=garden(1)
  hot.s.bag.raw1tree=1
  hot.s.adventure.water=1
  assert.equal(waterCost(hot.s),2)
  assert.match(plant(hot,'raw1tree'),/Refill/)
  assert.equal(hot.s.bag.raw1tree,1)
  hot.s.adventure.water=3
  assert.equal(plant(hot,'raw1tree'),'')
  assert.equal(hot.s.adventure.water,1)
  const [pine]=plots(hot.s)
  hot.s.minutes=pine.due
  assert.equal(tend(hot,pine,'harvest'),'')
  assert.match(tend(hot,pine,'water'),/Refill/)
  assert.equal(pine.due,0)
  hot.s.adventure.water=2
  assert.equal(tend(hot,pine,'water'),'')
  assert.equal(hot.s.adventure.water,0)

  const g=garden(),{s}=g
  s.bag.flower=1
  s.adventure.water=0
  assert.match(plantIssue(g,'flower'),/Refill/)
  waitFor(s,true)
  assert.equal(waterCost(s),0)
  assert.equal(plant(g,'flower'),'')
  const [flower]=plots(s)
  assert.equal(flower.due,s.minutes+360)
  s.minutes=flower.due
  assert.equal(tend(g,flower,'harvest'),'')
  assert.equal(s.bag.flower,2)
  assert.equal(s.professions.farming,12)
  waitFor(s,true)
  assert.equal(tend(g,flower,'water'),'')
  assert.equal(s.adventure.water,0)
  assert.equal(stage(s,flower),'shoot')
})

test('a full pack leaves a mature crop and its XP intact until there is room',()=>{
  const g=garden(),{s}=g
  s.bag.flower=1
  assert.equal(plant(g,'flower'),'')
  const [bed]=plots(s)
  s.minutes=bed.due
  fill(g)
  assert.equal(tend(g,bed,'harvest'),packFull)
  assert.equal(stage(s,bed),'ready')
  assert.equal(s.professions.farming,0)
  assert.equal(s.bag.flower,0)
  s.armory.owned.pop()
  assert.equal(tend(g,bed,'harvest'),'')
  assert.equal(stacks(s).length,capacity(s))
  assert.equal(s.bag.flower,2)
})

test('processing requires the right planet, skill and exact species and can reuse a freed slot',()=>{
  const g=garden(),{s}=g
  Object.assign(s.bag,{wood:8,raw1tree:1,ironbark:2,gloamwood:1})
  assert.match(processCrop(g,'raw1tree'),/native planet/)
  assert.match(processCrop(g,'gloamwood'),/Crafting Lv. 5/)
  s.skill.craft=skillThreshold(5)
  assert.match(processCrop(g,'gloamwood'),/2 × Gloamwood/)
  assert.equal(s.bag.gloamwood,1)
  s.bag.gloamwood=2
  fill(g)
  assert.equal(processCrop(g,'ironbark'),packFull)
  assert.equal(s.bag.ironbark,2)
  assert.equal(s.workshop.planks,0)
  assert.equal(processCrop(g,'gloamwood'),'')
  assert.equal(s.workshop.essence,1)
  assert.equal(s.bag.gloamwood,0)
  assert.equal(stacks(s).length,capacity(s))
  s.armory.owned.pop()
  assert.equal(processCrop(g,'ironbark'),'')
  assert.equal(s.workshop.planks,4)
  assert.equal(s.bag.ironbark,1)
  assert.equal(s.bag.wood,8)
  assert.equal(s.skill.craft,skillThreshold(5)+24)
})

test('craft material selections bind payment to one stack while automatic mixing reserves the named wood',()=>{
  const g=garden(),{s}=g,kit=recipes.find(r=>r.id==='kit_forest')
  Object.assign(s.bag,{wood:2,ironbark:7,riverbirch:4,ore:3,raw1ore:4})
  const choice={wood:'ironbark',ore:'raw1ore'}
  assert.ok(ingredientsFor(s,'wood').includes('riverbirch'))
  assert.deepEqual(costPlan(s,kit.cost,choice),{ironbark:8,raw1ore:3})
  assert.deepEqual(ingredientPlan(s,kit.cost,choice),{ironbark:8,raw1ore:3})
  assert.equal(g.blocked(kit,null,choice),'Missing materials')
  const before={...s.bag}
  g.craft(kit.id,choice)
  assert.deepEqual(s.bag,before)
  assert.equal(s.gear.kit_forest,undefined)
  s.bag.ironbark++
  assert.equal(g.blocked(kit,null,choice),'')
  g.craft(kit.id,choice)
  assert.equal(s.gear.kit_forest,1)
  assert.deepEqual(s.bag,{...before,ironbark:0,raw1ore:1})

  const other=garden()
  Object.assign(other.s.bag,{ironbark:2,wood:2,riverbirch:4,ore:3})
  assert.deepEqual(costPlan(other.s,kit.cost),{ironbark:2,wood:2,riverbirch:4,ore:3})
  other.craft(kit.id)
  assert.equal(other.s.gear.kit_forest,1)
  assert.equal(other.s.bag.wood+other.s.bag.ironbark+other.s.bag.riverbirch+other.s.bag.ore,0)
})
