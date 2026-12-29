import test from 'node:test'
import assert from 'node:assert/strict'
import { Game,newGame } from '../public/game.js'
import { stacks,packFull } from '../public/pack.js'
import { fish,fishingTick,cook } from '../public/fishing.js'
import { quoteTrade,trade,realm,directive,nearestSite } from '../public/realms.js'
import { orderCrate } from '../public/currency.js'
import { service } from '../public/services.js'
import { useCamp,packCamp } from '../public/build.js'

function play(s=newGame(21)){
  let dialog
  const g=new Game(s,(type,data)=>{if(type==='dialog')dialog=data})
  function choose(prefix){
    const option=dialog.buttons.find(([name])=>name.startsWith(prefix))
    assert.ok(option,prefix+' missing from '+dialog.title)
    option[1]()
  }
  return {g,s,choose}
}
function fill(s){
  const free=28-stacks(s).length
  for(let id=0;id<free;id++)s.armory.owned.push({id,count:1})
  assert.equal(stacks(s).length,28)
}

test('vendors charge only when the entire order fits, including multi-metal crates',()=>{
  const {g,s,choose}=play()
  fill(s)
  Object.assign(nearestSite(s).stock,{wood:10,shroom:10})
  s.bag.coin=1000
  s.money.bloom=10
  const before=structuredClone(s)
  assert.equal(quoteTrade(s,'wood',true).max,0)
  assert.equal(trade(g,'wood',true),packFull)
  assert.deepEqual(s,before)
  service(g,'bakery');choose('Pack glow stew')
  service(g,'fountain');choose('Wish')
  assert.deepEqual(s.bag,before.bag)
  assert.deepEqual(s.fishing.meals,before.fishing.meals)
  assert.equal(trade(g,'shroom',true,3),'')
  assert.equal(s.bag.shroom,before.bag.shroom+3)
  s.armory.owned.splice(-2)
  assert.equal(orderCrate(s,'bloom'),false)
  assert.deepEqual(s.money,before.money)
  assert.deepEqual(s.armory.stock,before.armory.stock)
  s.armory.owned.pop()
  assert.ok(orderCrate(s,'bloom'))
  assert.ok(orderCrate(s,'bloom'))
  assert.equal(stacks(s).length,28)
})

test('a catch stays on the line without awarding XP until a slot opens',()=>{
  const {g,s}=play()
  g.jump(0,0,63,58,'',0)
  fill(s)
  assert.ok(fish(g))
  fishingTick(g,100)
  const before=structuredClone(s)
  assert.equal(fish(g),false)
  assert.deepEqual(s,before)
  s.armory.owned.pop()
  assert.ok(fish(g))
  assert.equal(s.fishing.lines.length,0)
  assert.equal(stacks(s).length,28)
})

test('cooking at capacity can reuse the last fish’s slot',()=>{
  const {g,s,choose}=play()
  g.jump(0,0,-38,-20)
  s.fishing.held[0]=2
  fill(s)
  const grill=()=>{cook(g);choose('Pollen');choose('Grilled')}
  const before=structuredClone(s)
  grill()
  assert.deepEqual(s,before)
  s.fishing.held[0]=1
  grill()
  assert.equal(s.fishing.held[0],0)
  assert.equal(s.fishing.meals[0],1)
  assert.equal(stacks(s).length,28)
})

test('failed withdrawals leave the settlement treasury and goods intact',()=>{
  const {g,s}=play(),d=realm(s).d
  s.estates[s.r]={i:s.i,j:s.j,plots:[]}
  d.storage.ore=3
  d.treasury=5
  fill(s)
  const before=structuredClone(s)
  assert.equal(directive(g,'withdraw','ore'),packFull)
  assert.equal(directive(g,'ledger'),packFull)
  assert.deepEqual(s,before)
  s.armory.owned.pop()
  assert.equal(directive(g,'ledger'),'')
  assert.equal(s.bag.ore,3)
  assert.equal(s.bag.coin,before.bag.coin+5)
})

test('packing a chest needs room for both supplies and salvage',()=>{
  const s=newGame(413)
  s.outposts=[{r:0,i:0,j:0,x:0,y:132,type:'chest',stash:{wood:20}}]
  const {g,choose}=play(s),box=g.zone.objects.find(o=>o.camp?.type==='chest')
  Object.assign(s,{x:box.x,y:box.y+6})
  fill(s)
  const before=structuredClone(s)
  useCamp(g,box);choose('Heartwood');choose('Take 1')
  assert.deepEqual(s,before)
  s.armory.owned.pop()
  assert.equal(packCamp(g,box),packFull)
  s.armory.owned.pop()
  assert.equal(packCamp(g,box),'')
  assert.equal(s.bag.wood,22)
  assert.equal(s.bag.ore,1)
  assert.equal(stacks(s).length,28)
})
