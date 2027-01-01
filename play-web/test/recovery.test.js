import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {harvestStack} from '../public/harvests.js'
import {guard} from '../public/adventure.js'
import {advanceBurns,advanceShots} from '../public/combat.js'

function quiet(state=newGame(10)){
  const game=new Game(state)
  game.zone.objects=[]
  game.zone.shop=true
  return game
}

test('five minutes of active peace starts ten-second pulses, rounded to a whole HP and capped',()=>{
  const game=quiet(),{s}=game
  s.hp=10
  game.tick(299)
  assert.equal(s.hp,10)
  for(let i=0;i<60;i++)game.tick(1/60)
  assert.equal(s.hp,11)
  game.tick(9.99)
  assert.equal(s.hp,11)
  game.tick(.01)
  assert.equal(s.hp,12)
  s.level=30
  assert.equal(game.max,195)
  game.tick(20)
  assert.equal(s.hp,16)
  s.hp=game.max-1
  game.tick(10)
  assert.equal(s.hp,game.max)
  game.tick(60)
  assert.equal(s.hp,game.max)
})

test('saves preserve active seconds across worlds, without calendar, pause, death or victory credit',()=>{
  const game=quiet()
  game.s.hp=10
  game.tick(275)
  game.s.minutes+=1440*12
  game.jump(...game.goals.village)
  const restored=quiet(JSON.parse(JSON.stringify(game.s)))
  restored.victory={time:45}
  restored.tick(30)
  restored.victory=null
  restored.fallen=40
  restored.tick(30)
  restored.fallen=0
  restored.tick(0)
  restored.tick(24)
  assert.equal(restored.s.hp,10)
  restored.tick(1)
  assert.equal(restored.s.hp,11)
  const copy=structuredClone(restored.s)
  copy.adventure.recoveryIn=-1000
  assert.equal(quiet(copy).s.adventure.recoveryIn,300)
  delete copy.adventure.recoveryIn
  assert.equal(quiet(copy).s.adventure.recoveryIn,300)
})

test('gathering and swings without a target do not restart recovery',()=>{
  const game=new Game(newGame(10)),{s}=game
  const tree=game.zone.objects.find(e=>e.kind==='tree')
  s.skill.wood=skillThreshold(woodLevel(harvestStack(s,tree)))
  game.zone.objects=[tree]
  Object.assign(tree,{x:s.x+10,y:s.y})
  s.hp=10
  s.adventure.recoveryIn=1
  s.slot=1
  game.attack()
  assert.equal(tree.cuts,1)
  game.cd=0
  s.slot=0
  game.attack()
  game.tick(1)
  assert.equal(s.hp,11)
})

test('a targeted shot resets on release, on impact and on lingering burn damage',()=>{
  const game=new Game(newGame(10)),{s}=game
  const enemy=game.zone.objects.find(e=>e.kind==='slime')
  Object.assign(enemy,{x:s.x+85,y:s.y,max:200,hp:200})
  game.zone.objects=[enemy]
  game.selectStyle('gun')
  s.adventure.recoveryIn=.1
  game.attack(enemy)
  assert.equal(enemy.hp,200)
  assert.equal(s.adventure.recoveryIn,300)
  s.adventure.recoveryIn=299
  advanceShots(game,.3)
  assert.ok(enemy.hp<200)
  assert.equal(s.adventure.recoveryIn,300)
  enemy.burn={remaining:4,next:1}
  s.adventure.recoveryIn=299
  advanceBurns(game,1)
  assert.equal(s.adventure.recoveryIn,300)
})

test('pursuit, parried attacks and damage interrupt healing even on a pulse frame',()=>{
  const game=new Game(newGame(10)),{s}=game
  const enemy=game.zone.objects.find(e=>e.kind==='slime')
  Object.assign(enemy,{x:s.x,y:s.y+50})
  game.zone.objects=[enemy]
  s.hp=10
  s.adventure.recoveryIn=.01
  game.tick(.02)
  assert.equal(s.hp,10)
  assert.equal(s.adventure.recoveryIn,300)
  s.adventure.recoveryIn=1
  game.hurt=0
  assert.ok(guard(game))
  game.takeHit(5,enemy)
  assert.ok(game.riposteUntil>game.time)
  assert.equal(s.hp,10)
  assert.equal(s.adventure.recoveryIn,300)
  s.adventure.recoveryIn=.5
  game.hurt=0
  game.takeHit(3,enemy)
  assert.equal(s.hp,7)
  assert.equal(s.adventure.recoveryIn,300)
})
