import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { initMoney } from '../public/currency.js'
import { initUpgrades, installUpgrade, upgradePaths } from '../public/upgrades.js'

function pilot(){
  const s=newGame(34)
  initMoney(s)
  initUpgrades(s)
  const saves=[]
  const game=new Game(s,type=>{
    if(type==='save')saves.push(JSON.stringify(s))
  })
  return {game,s,saves}
}

test('older fleets retain all original modules, new systems default to zero and invalid tiers cannot add perks',()=>{
  const flight={plating:0,cannons:0,thrusters:0,drill:0}
  assert.deepEqual(initUpgrades({}),{engine:0,medbay:0,scanner:0,core:0,...flight})
  const original={engine:3,medbay:2,scanner:1,core:2}
  assert.deepEqual(new Game({...newGame(413),upgrades:original}).s.upgrades,{...original,...flight})
  const s={upgrades:{engine:-10,medbay:2,scanner:90,core:'1',hull:99,plating:200,cannons:1.5}}
  assert.deepEqual(initUpgrades(s),{engine:0,medbay:2,scanner:3,core:0,...flight,plating:3})
})

test('a stale quote or a missing component never charges either wallet or consumes parts',()=>{
  const {game,s,saves}=pilot()
  assert.equal(installUpgrade(game,'engine',0),false)
  assert.equal(s.bag.coin,24)
  game.gain('ore',5)
  assert.equal(installUpgrade(game,'engine',0),false)
  assert.equal(s.bag.ore,5)
  game.gain('coin',96)
  assert.ok(installUpgrade(game,'engine',0))
  assert.equal(s.bag.coin,10)
  assert.equal(s.bag.ore,3)
  game.gain('coin',414)
  const before=JSON.stringify(s)
  for(const [key,tier] of [['engine',0],['engine',1],['engine',2],['prototype',0],['__proto__',0],['core',undefined]]){
    assert.equal(installUpgrade(game,key,tier),false)
    assert.equal(JSON.stringify(s),before)
  }
  assert.equal(saves.length,1)
  s.money.bloom=3
  assert.ok(installUpgrade(game,'engine',1))
  assert.equal(s.money.bloom,0)
  assert.equal(s.bag.coin,34)
  assert.equal(s.bag.ore,0)
  assert.equal(JSON.parse(saves[1]).upgrades.engine,2)
})

test('all 24 installations persist across hull changes and save loads',()=>{
  const {game,s,saves}=pilot()
  for(const id of Object.keys(s.bag))s.bag[id]=1000
  s.bag.coin=30000
  for(const id of Object.keys(s.money))s.money[id]=100
  s.space={hull:9}
  s.fleet=[0,1,2]
  s.hp=22
  for(const [key,{costs}] of Object.entries(upgradePaths)){
    assert.ok(costs[0].money.coin>=100&&costs[2].money.coin>=1000)
    assert.ok(costs[0].money.coin<costs[1].money.coin&&costs[1].money.coin<costs[2].money.coin)
    for(let i=0;i<3;i++){
      s.shipIndex=i
      const rare=costs[i].rare
      if(rare){
        assert.equal(installUpgrade(game,key,i),false)
        Object.assign(s.drops,rare)
      }
      assert.equal(installUpgrade(game,key,i),true)
      assert.equal(installUpgrade(game,key,i),false)
    }
    assert.equal(installUpgrade(game,key,3),false)
  }
  assert.equal(saves.length,24)
  const saved=JSON.parse(saves.at(-1))
  assert.deepEqual(initUpgrades(saved),{engine:3,medbay:3,scanner:3,core:3,plating:3,cannons:3,thrusters:3,drill:3})
  assert.equal(saved.hp,67)
  assert.equal(saved.space.hull,15)
  const bills=Object.values(upgradePaths).flatMap(path=>path.costs)
  assert.equal(saved.money.darkMatter,100-bills.reduce((sum,c)=>sum+(c.money.darkMatter||0),0))
  assert.equal(saved.bag.coin,30000-bills.reduce((sum,c)=>sum+c.money.coin,0))
})
