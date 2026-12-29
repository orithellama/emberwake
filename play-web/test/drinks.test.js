import test from 'node:test'
import assert from 'node:assert/strict'
import { Game,newGame } from '../public/game.js'
import { supply } from '../public/adventure.js'
import { weather,forecastMinutes } from '../public/climate.js'

test('ion fizz costs one aether and one flask charge, and persists both effects',()=>{
  let saves=0
  const g=new Game(newGame(10),type=>{if(type==='save')saves++})
  const a=g.s.adventure
  Object.assign(a,{thirst:95,mana:20})
  g.s.bag.crystal=2
  saves=0
  assert.ok(supply(g,'ionFizz'))
  assert.equal(saves,1)
  const s=new Game(JSON.parse(JSON.stringify(g.s))).s
  assert.deepEqual([s.adventure.thirst,s.adventure.mana,s.adventure.water,s.bag.crystal],[15,55,2,1])
  a.mana=99
  assert.ok(supply(g,'ionFizz'))
  assert.deepEqual([a.thirst,a.mana,a.water,g.s.bag.crystal],[0,100,1,0])
})

test('dry, hydrated and missing ingredient checks spend nothing, and plain water stays free',()=>{
  const g=new Game(newGame(17)),a=g.s.adventure
  for(const [thirst,water,crystal] of [[0,2,1],[100,0,1],[72,1,0]]){
    Object.assign(a,{thirst,water,mana:40})
    g.s.bag.crystal=crystal
    assert.equal(supply(g,'ionFizz'),false)
    if(!water||!thirst)assert.equal(supply(g,'drink'),false)
    assert.deepEqual([a.thirst,a.water,a.mana,g.s.bag.crystal],[thirst,water,40,crystal])
  }
  assert.ok(supply(g,'drink'))
  assert.deepEqual([a.thirst,a.water,a.mana,g.s.bag.crystal],[17,0,40,0])
  assert.equal(supply(g,'drink'),false)
})

test('a flask refill needs a water source, restores all charges and cannot overfill',()=>{
  const g=new Game(newGame(10)),a=g.s.adventure
  g.jump(-3,-2)
  g.s.minutes=480
  assert.equal(weather(g.s),'clear')
  a.water=0
  assert.equal(supply(g,'fill'),false)
  assert.equal(a.water,0)
  for(let i=0;i<48&&weather(g.s)!=='rain';i++)g.s.minutes+=forecastMinutes
  assert.equal(weather(g.s),'rain')
  assert.ok(supply(g,'fill'))
  assert.equal(a.water,3)
  assert.equal(supply(g,'fill'),false)
  a.water=1
  g.jump(0,0)
  assert.ok(supply(g,'fill'))
  assert.equal(a.water,3)
})
