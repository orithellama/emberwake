import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,items,recipes} from '../public/game.js'
import {plants,brews,usePlant} from '../public/botany.js'
import {tickCompanions,tame,wildlifeNear} from '../public/companions.js'
import {capacity,stacks} from '../public/pack.js'
import {itemPages} from '../public/wiki-items.js'

test('each local plant advertises its own harvest and keeps its stack across travel and reload',()=>{
  const old=newGame(413)
  Object.assign(old.bag,{flower:8,roseberry:-1,dewpear:'wrong'})
  const g=new Game(old),s=g.s
  const harvests=[
    ['roseberry','dewpear'],['emberplum','frostaloe'],['cloudberry'],['nightcurrant','dusknectar'],
  ]
  for(const [r,local] of harvests.entries()){
    g.jump(0,0,0,-42,'',r)
    for(const [i,id] of local.entries()){
      const plant={id,kind:i?'cactus':'bush',x:s.x,y:s.y+10}
      g.zone.objects=[plant]
      assert.equal(g.action,'Pick '+items[id])
      assert.equal(s.bag[id],0)
      g.use()
      assert.ok(plant.gone)
      g.gather(plant)
      assert.equal(s.bag[id],1)
    }
  }
  const loaded=new Game(JSON.parse(JSON.stringify(s)))
  assert.equal(loaded.s.bag.flower,8)
  for(const id of Object.keys(plants))assert.equal(loaded.s.bag[id],1)
  loaded.gather({kind:'flower',x:0,y:0,id:'field-flower'})
  assert.equal(loaded.s.bag.flower,8)
  assert.equal(loaded.s.bag.raw3flower,1)
})

test('eating only spends useful produce and cooling gel never chills a cold player',()=>{
  const g=new Game(newGame(21)),s=g.s,a=s.adventure
  for(const id of Object.keys(plants)){
    s.bag[id]=1
    assert.equal(usePlant(g,id),false)
    assert.equal(s.bag[id],1)
  }
  s.hp=31
  Object.assign(a,{oxygen:82,stamina:45,mana:50,temperature:59,hunger:30,exhaustion:20,thirst:65})
  for(const id of Object.keys(plants)){
    assert.equal(usePlant(g,id),true,id)
    assert.equal(s.bag[id],0)
    assert.equal(usePlant(g,id),false)
  }
  assert.deepEqual([s.hp,a.oxygen,a.stamina,a.mana,a.temperature,a.hunger,a.exhaustion,a.thirst],
    [44,100,70,86,50,4,8,25])
  a.temperature=25
  s.bag.frostaloe=1
  assert.ok(usePlant(g,'frostaloe'))
  assert.equal(a.temperature,25)
  assert.equal(a.thirst,15)
  assert.equal(usePlant(g,'flower'),false)
})

test('local recipes brew stackable tonics, teach alchemy and leave quest herbs untouched',()=>{
  assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length)
  const pages=itemPages()
  for(const [id,plant] of Object.entries(plants)){
    const page=pages.find(p=>p.id==='item-'+id)
    assert.equal(page.name,plant.name)
    assert.deepEqual(page.art,['icon',plant.icon])
    assert.ok(brews.some(r=>r.title===page.stats.Recipe&&r.cost[id]))
  }
  for(const brew of brews){
    const g=new Game(newGame(21)),s=g.s
    Object.assign(s.bag,brew.cost,{flower:2})
    const count=s.bag.potion
    assert.equal(g.blocked(brew),'')
    g.craft(brew.id)
    assert.equal(s.bag.potion,count+1)
    assert.equal(s.gear[brew.id],undefined)
    assert.ok(s.professions.alchemy>0)
    assert.equal(s.bag.flower,2)
    for(const id of Object.keys(brew.cost))assert.equal(s.bag[id],0)
    assert.equal(g.blocked(brew),'Missing materials')
  }
})

test('a fox with a full pack leaves new plants alone and fetches berries that stack',()=>{
  const g=new Game(newGame(21)),s=g.s
  g.jump(2,0,0,0)
  g.train('hunting',48)
  const fox=wildlifeNear(g)
  s.x=fox.x;s.y=fox.y;s.workshop.bait=2
  assert.ok(tame(g,'fox'))
  s.bag.roseberry=1
  for(const stock of [s.armory.stock,s.fishing.held]){
    for(let i=0;i<stock.length&&stacks(s).length<capacity(s);i++)stock[i]=1
  }
  assert.equal(stacks(s).length,capacity(s))
  g.zone.objects=['flower','bush'].map(kind=>({kind,id:kind,x:s.x+10,y:s.y}))
  tickCompanions(g,.1)
  assert.equal(s.bag.flower,0)
  assert.ok(!g.zone.objects[0].gone)
  assert.equal(s.bag.roseberry,2)
  assert.ok(g.zone.objects[1].gone)
})
