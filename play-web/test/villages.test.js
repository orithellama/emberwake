import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,nextXP,recipeFor,recipes} from '../public/game.js'
import {rawId,raw,costPlan,ingredientPlan} from '../public/harvests.js'
import {price,refreshSite,realm} from '../public/realms.js'
import {attackVillage,canRaid,offer,sellImport,reinforce,villageTick,industry} from '../public/villages.js'
import {localMint} from '../public/regions.js'
import {surveys} from '../public/starfields.js'
import {moveStack,dropStack,takeLoot} from '../public/pack.js'

function visit(id=0){
  const g=new Game(Object.assign(newGame(413),id<4?{r:id}:{frontier:id-4,r:surveys[id-4].palette}))
  const p=realm(g.s).sites[3]
  g.jump(p.i,p.j)
  return g
}
const raids=g=>g.zone.objects.filter(o=>!o.gone&&o.raid)
const reload=g=>new Game(structuredClone(g.s))

test('each world has its own timber, minerals, flowers, mushrooms and industry',()=>{
  const names=new Set(),economies=new Set()
  for(let n=0;n<20;n++){
    const g=visit(n),s=g.s
    s.skill.wood=9_999_999
    economies.add(industry(s)[0])
    for(const kind of ['tree','ore','flower','shroom']){
      const id=rawId(s,kind)
      assert.ok(!names.has(g.itemName(id)))
      names.add(g.itemName(id))
      if(n)assert.equal(raw[id].index,n)
      const before=s.bag[id]
      g.cd=0
      g.gather({id:'civic'+kind,x:6,y:14,kind,cuts:0,hardness:1})
      assert.ok(s.bag[id]>before)
    }
    assert.equal(rawId(s,'tree'),rawId(s,'log'))
    assert.equal(realm(s).sites[3].name,g.zone.placeName)
  }
  assert.equal(names.size,80)
  assert.equal(economies.size,20)
})

test('native stacks survive a bank and ground round trip and combine for crafting',()=>{
  let g=visit(1)
  g.s.bag.raw1tree=3
  g.jump(...g.goals.city,0,50,'room-bank')
  assert.ok(moveStack(g,'raw1tree'))
  g=reload(g)
  assert.ok(moveStack(g,'raw1tree',true))
  g.jump(0,0)
  assert.ok(dropStack(g,'raw1tree',2))
  g=reload(g)
  takeLoot(g,g.zone.objects.find(o=>o.kind==='pickup'))
  assert.equal(g.s.bag.raw1tree,3)
  assert.deepEqual(ingredientPlan(g.s,{wood:4}),{raw1tree:4})
  Object.assign(g.s.bag,{wood:1,raw2ore:1,raw1ore:1})
  assert.deepEqual(costPlan(g.s,{wood:4}),{wood:1,raw1tree:3})
  g.craft('bow')
  assert.ok(g.s.gear.bow)
  for(const id of ['wood','raw1tree','raw1ore','raw2ore'])assert.equal(g.s.bag[id],0)
})

test('an import earns local tender, debits finite reserves and cannot sell remotely',()=>{
  const g=visit(1),s=g.s,p=realm(s).sites[3]
  s.bag.wood=8
  s.bag.raw1tree=5
  assert.equal(offer(s,p,'raw1tree'),undefined)
  assert.equal(offer(s,p,'wood').unit,3)
  assert.equal(price(s,'wood',p).buy,price(s,'raw1tree',p).buy)
  for(let n=0;n<4;n++)assert.ok(sellImport(g,p,'wood'))
  assert.equal(s.money[localMint(s)],12)
  assert.equal(p.v.reserve,0)
  assert.ok(!sellImport(g,p,'wood'))
  g.jump(0,0)
  p.v.reserve=5
  assert.ok(!sellImport(g,p,'wood'))
  assert.equal(s.bag.wood,4)
})

test('local raids remember kills and lock repeat attempts, without harming story cities',()=>{
  let g=visit()
  for(const p of realm(g.s).sites.slice(0,3)){
    g.jump(p.i,p.j)
    assert.equal(canRaid(g.s,p),false)
  }
  let p=realm(g.s).sites[3]
  g.jump(p.i,p.j)
  assert.ok(attackVillage(g,p,refreshSite))
  assert.equal(realm(g.s).rep,-15)
  assert.equal(g.zone.alarm,'plunder')
  assert.equal(raids(g).length,3)
  g.defeat(raids(g)[0])
  refreshSite(g,g.zone)
  assert.equal(raids(g).length,2)
  g=reload(g)
  assert.equal(raids(g).length,2)
  p=realm(g.s).sites[3]
  for(const o of raids(g))g.defeat(o)
  assert.equal(p.health,55)
  assert.equal(g.zone.alarm,'')
  assert.equal(p.v.losses,1)
  assert.ok(!attackVillage(g,p,refreshSite))
  assert.equal(raids(reload(g)).length,0)
})

test('defend a self-sufficient village, or leave a reinforced one to weather a siege',()=>{
  const g=visit(1),a=realm(g.s),p=a.sites[1]
  const tick=(t,n)=>villageTick(p,a,1,t,n,true,()=>{})
  g.jump(p.i,p.j)
  Object.assign(g.s.bag,{raw1tree:4,raw1ore:2})
  assert.ok(reinforce(g,p))
  tick(a.beat,1)
  refreshSite(g,g.zone)
  assert.equal(g.zone.alarm,'defend')
  assert.ok(p.v.food>52)
  assert.ok(!reinforce(g,p))
  for(const o of raids(g))g.defeat(o)
  assert.equal(a.rep,7)
  assert.equal(p.v.wins,1)
  assert.equal(p.health,100)
  tick(a.beat+13,1)
  tick(a.beat+17,9)
  assert.equal(p.health,87)
  assert.equal(p.v.losses,1)
  assert.equal(p.v.wall,0)
})

test('late courier XP climbs faster and tempering spends exactly the displayed rank',()=>{
  assert.equal(nextXP({level:8}),510)
  assert.ok(nextXP({level:20})>160+19*50)
  const g=visit(),s=g.s,recipe=recipes.find(o=>o.id==='blade')
  for(const [i,qty] of [6,14,28].entries()){
    const {cost,craft}=recipeFor(s,recipe)
    assert.equal(cost.ore,qty)
    Object.assign(s.bag,cost)
    s.skill.craft=48*(craft-1)**2-1
    g.craft('blade')
    assert.equal(s.bag.ore,qty)
    s.skill.craft++
    g.craft('blade')
    assert.equal(s.gear.blade,i+1)
    assert.equal(s.bag.ore,0)
  }
})
