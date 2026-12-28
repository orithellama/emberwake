import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,nextXP} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {design,equip,gearInfo,maxMana,nightWeapons,slots,stats} from '../public/gear.js'
import {equipArt} from '../public/disciplines.js'
import {rest,spend,supply,tickAdventure} from '../public/adventure.js'
import {usePlant} from '../public/botany.js'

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
  const staff=nightWeapons.find(w=>w.slot==='staff')
  const [ring,wand]=['ring','wand'].map(slot=>gearInfo(design(0,slots.findIndex(o=>o.id===slot),0,2)))
  s.armory.owned=[staff,ring,wand].map(({id})=>({id,count:2}))
  a.mana=47
  assert.equal(maxMana(s),121)
  assert.ok(equip(g,ring.id))
  assert.ok(equip(g,staff.id))
  assert.equal(a.mana,47)
  const withRing=121+2*ring.bonus.magic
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
  const staff=nightWeapons.find(w=>w.slot==='staff')
  const gun=gearInfo(design(0,slots.findIndex(o=>o.id==='gun'),0,2))
  const shield=gearInfo(design(0,slots.findIndex(o=>o.id==='shield'),0,0))
  s.armory.owned=[shield,gun,staff].map(({id})=>({id,count:1}))
  for(const item of [shield,gun,staff])assert.ok(equip(g,item.id))
  rest(g)
  const base=121+2*shield.bonus.magic,high=base+2*staff.bonus.magic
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
  g.train('magic',skillThreshold(3))
  const {id}=nightWeapons.find(w=>w.slot==='staff')
  s.armory.owned.push({id,count:1})
  assert.ok(equip(g,id))
  const reload=()=>new Game(JSON.parse(JSON.stringify(s))).s.adventure.mana
  s.adventure.mana=162.5
  assert.equal(reload(),162.5)
  s.adventure.mana=9999
  assert.equal(reload(),169)
  s.armory.owned=[]
  assert.equal(reload(),131)
  // Saves on the old XP curve double their mastery XP during migration.
  s.xpCurve=1
  s.mastery.staff=skillThreshold(3)/2
  assert.equal(reload(),131)
})
