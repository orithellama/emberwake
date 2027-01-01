import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,nextXP,manaPotionGain} from '../public/game.js'
import {validate} from '../public/voyage.js'
import {capacity,stacks,dropStack,takeLoot} from '../public/pack.js'
import {trade,nearestSite} from '../public/realms.js'
import {category,accepts} from '../public/stores.js'
import {skillThreshold} from '../public/progression.js'
import {design,equip,gearInfo,maxMana,nightWeapons,slots,stats} from '../public/gear.js'
import {equipArt} from '../public/disciplines.js'
import {rest,spend,supply,tickAdventure} from '../public/adventure.js'
import {usePlant} from '../public/botany.js'

test('mana potions use the active mana pool and spend one bottle only if it helps',()=>{
  const old=newGame(10)
  delete old.bag.manaPotion
  validate(old)
  const g=new Game(old),s=g.s,a=s.adventure
  assert.equal(s.bag.manaPotion,0)
  a.mana=0
  assert.equal(g.drinkMana(),false)
  assert.equal(a.mana,0)
  s.bag.manaPotion=3
  s.hp=30
  assert.equal(g.drinkMana(),true)
  assert.equal(a.mana,40)
  assert.equal(s.hp,30)
  assert.equal(s.bag.potion,2)
  s.level=8
  s.mastery.staff=skillThreshold(65)
  const staff=nightWeapons.find(w=>w.slot==='staff')
  s.armory.owned=[{id:staff.id,count:1}]
  assert.ok(equip(g,staff.id))
  const max=maxMana(s),gain=Math.ceil(max*.4)
  assert.ok(gain>40)
  a.mana=.25
  assert.equal(manaPotionGain(s),gain)
  assert.ok(g.drinkMana())
  assert.equal(a.mana,gain+.25)
  a.mana=max-.25
  assert.equal(manaPotionGain(s),1)
  assert.ok(g.drinkMana())
  assert.equal(a.mana,max)
  s.bag.manaPotion=1
  assert.equal(g.drinkMana(),false)
  assert.equal(s.bag.manaPotion,1)
})

test('mana potions accept mixed local flowers, respect pack limits and train Alchemy',()=>{
  const g=new Game(newGame(14)),s=g.s
  s.bag.flower=3
  s.armory.owned=Array.from({length:capacity(s)-stacks(s).length},(_,id)=>({id,count:1}))
  assert.equal(stacks(s).length,capacity(s))
  const before=structuredClone(s.bag)
  g.craft('manaPotion')
  assert.deepEqual(s.bag,before)
  s.bag.flower=1
  s.armory.owned.pop()
  s.bag.raw1flower=1
  g.craft('manaPotion')
  assert.equal(s.bag.manaPotion,1)
  assert.equal(s.bag.crystal,before.crystal-1)
  assert.equal(s.bag.raw1flower+s.bag.flower,0)
  assert.equal(s.skill.craft,15)
  assert.equal(s.professions.alchemy,15)
  assert.equal(s.professions.smithing,0)
  assert.equal(stacks(s).length,capacity(s)-1)
})

test('the same bottle can be traded, dropped and recovered after a reload',()=>{
  const g=new Game(newGame(14)),s=g.s,id='manaPotion'
  s.bag.coin=200
  const stock=nearestSite(s).stock[id]
  assert.equal(category(id),'Food')
  assert.ok(accepts('magic',id))
  assert.equal(trade(g,id,true,2),'')
  assert.equal(nearestSite(s).stock[id],stock-2)
  assert.ok(dropStack(g,id))
  validate(s)
  const h=new Game(structuredClone(s))
  assert.equal(h.s.bag[id],1)
  assert.ok(takeLoot(h,h.zone.objects.find(o=>o.item===id)))
  assert.equal(h.s.bag[id],2)
  assert.equal(trade(h,id,false,2),'')
  assert.equal(nearestSite(h.s).stock[id],stock)
  assert.equal(h.s.bag[id],0)
})

test('Courier and Magic levels grow the pool independently',()=>{
  const g=new Game(newGame(10)),s=g.s
  assert.equal(maxMana(s),100)
  s.adventure.mana=30
  g.xp(nextXP(s))
  assert.equal(maxMana(s),103)
  g.train('magic',skillThreshold(3)-1)
  assert.equal(maxMana(s),108)
  g.train('magic',1)
  assert.equal(maxMana(s),113)
  g.train('archery',skillThreshold(3))
  assert.equal(maxMana(s),113)
  assert.equal(s.adventure.mana,43)
})

test('only active weapon Magic and worn accessories contribute, and swaps cannot refill mana',()=>{
  const g=new Game(newGame(10)),s=g.s,a=s.adventure
  s.level=8
  s.mastery.staff=skillThreshold(65)
  const staff=nightWeapons.find(w=>w.slot==='staff')
  const [ring,wand]=['ring','wand'].map(slot=>gearInfo(design(0,slots.findIndex(o=>o.id===slot),0,2)))
  s.armory.owned=[staff,ring,wand].map(({id})=>({id,count:2}))
  a.mana=47
  assert.equal(maxMana(s),441)
  assert.ok(equip(g,ring.id))
  assert.ok(equip(g,staff.id))
  assert.equal(a.mana,47)
  const withRing=441+2*ring.bonus.magic
  assert.equal(maxMana(s),withRing+2*staff.bonus.magic)
  s.gear.bow=1
  rest(g)
  g.hot(6)
  assert.equal(maxMana(s),withRing)
  assert.equal(a.mana,withRing)
  g.hot(0)
  assert.equal(maxMana(s),withRing+2*staff.bonus.magic)
  assert.equal(a.mana,withRing)
  rest(g)
  assert.ok(equip(g,wand.id))
  assert.equal(a.mana,withRing+2*wand.bonus.magic)
  assert.ok(equip(g,wand.id))
  assert.equal(a.mana,withRing)
  assert.ok(equip(g,staff.id))
  assert.equal(a.mana,withRing)
})

test('spells, regeneration, food, drinks and rest use the expanded pool',()=>{
  const g=new Game(newGame(10)),s=g.s,a=s.adventure
  g.train('magic',skillThreshold(11))
  rest(g)
  assert.equal(a.mana,150)
  assert.ok(spend(g,'staff'))
  assert.ok(spend(g,'staff',true))
  assert.equal(a.mana,119)
  s.bag.nightcurrant=2
  assert.ok(usePlant(g,'nightcurrant'))
  assert.equal(a.mana,143)
  a.thirst=90
  assert.ok(supply(g,'ionFizz'))
  assert.equal(a.mana,150)
  assert.equal(usePlant(g,'nightcurrant'),false)
  assert.equal(s.bag.nightcurrant,1)
  a.mana=149
  tickAdventure(g,1)
  assert.equal(a.mana,150)
})

test('switching back before a game tick cannot refill MP or borrow another weapon’s Magic',()=>{
  const g=new Game(newGame(10)),s=g.s,a=s.adventure
  s.level=8
  s.mastery.staff=skillThreshold(65)
  const staff=nightWeapons.find(w=>w.slot==='staff')
  const gun=gearInfo(design(0,slots.findIndex(o=>o.id==='gun'),0,2))
  const shield=gearInfo(design(0,slots.findIndex(o=>o.id==='shield'),0,0))
  s.armory.owned=[shield,gun,staff].map(({id})=>({id,count:1}))
  for(const item of [shield,gun,staff])assert.ok(equip(g,item.id))
  rest(g)
  const base=441+2*shield.bonus.magic,high=base+2*staff.bonus.magic
  assert.equal(a.mana,high)
  assert.ok(equipArt(s,'gun','gun'))
  const low=base+2*gun.bonus.magic
  assert.equal(a.mana,low)
  assert.equal(maxMana(s),low)
  assert.equal(stats(s).magic,shield.bonus.magic+gun.bonus.magic)
  assert.ok(equipArt(s,'staff','staff'))
  assert.equal(maxMana(s),high)
  assert.equal(a.mana,low)
  for(const tool of [1,2]){
    rest(g)
    g.hot(tool)
    assert.equal(maxMana(s),base)
    assert.equal(a.mana,base)
    assert.equal(stats(s).magic,shield.bonus.magic)
    g.hot(0)
    assert.equal(maxMana(s),high)
    assert.equal(a.mana,base)
  }
  rest(g)
  const stale={...structuredClone(s),style:'gun'}
  assert.equal(new Game(stale).s.adventure.mana,low)
})

test('loading preserves mana above 100 and clamps excess after validating equipment',()=>{
  const g=new Game(newGame(10)),s=g.s
  s.level=8
  s.mastery.staff=skillThreshold(65)
  const {id}=nightWeapons.find(w=>w.slot==='staff')
  s.armory.owned.push({id,count:1})
  assert.ok(equip(g,id))
  const reload=()=>new Game(JSON.parse(JSON.stringify(s))).s.adventure.mana
  s.adventure.mana=162.5
  assert.equal(reload(),162.5)
  s.adventure.mana=9999
  assert.equal(reload(),479)
  s.armory.owned=[]
  assert.equal(reload(),441)
  // Saves on the old XP curve double their mastery XP during migration.
  s.xpCurve=1
  s.mastery.staff=skillThreshold(3)/2
  assert.equal(reload(),131)
})
