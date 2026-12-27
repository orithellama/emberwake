import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame,nextXP} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {design,equip,gearInfo,maxMana,nightWeapons,slots} from '../public/gear.js'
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

test('only worn Magic contributes, even off the casting slot, and swaps cannot refill mana',()=>{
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
  s.slot=6
  assert.equal(maxMana(s),withRing+2*staff.bonus.magic)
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
