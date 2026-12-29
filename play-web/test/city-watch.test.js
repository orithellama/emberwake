import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {layout} from '../public/world.js'
import {bankRefuge,markLabel,watchDamage} from '../public/city-watch.js'

const mark=game=>{game.s.skullUntil=Date.now()+3600000}
const city=layout(413,0,true).city
const crew=()=>{
  const game=new Game(newGame(413))
  mark(game)
  game.jump(...city)
  return game
}
function advance(game,seconds){
  for(let n=0;n<Math.round(seconds*20);n++)game.tick(.05)
}

test('solo is unaffected, a live mark arms guards, expiry cancels an aimed shot',()=>{
  const game=new Game(newGame(413)),s=game.s,hp=s.hp
  game.jump(...city)
  advance(game,8)
  assert.equal(s.hp,hp)
  assert.ok(!game.cityWatch)
  mark(game)
  advance(game,4.9)
  assert.equal(game.cityWatch.guards.length,2)
  assert.equal(game.cityWatch.aim,null)
  assert.match(markLabel(game),/Guards/)
  advance(game,.5)
  assert.ok(game.cityWatch.aim)
  assert.match(markLabel(game),/Dodge/)
  s.skullUntil=Date.now()-1
  advance(game,3)
  assert.equal(game.cityWatch,null)
  assert.equal(s.hp,hp)
})
test('a city guard locks a position before firing, scales with courier level and can be dodged',()=>{
  const game=crew(),s=game.s
  s.level=20;s.hp=game.max
  const hp=s.hp
  advance(game,5.25)
  assert.ok(game.cityWatch.aim)
  assert.equal(s.hp,hp)
  advance(game,1.2)
  assert.equal(watchDamage(s),84)
  assert.equal(s.hp,hp-84)
  advance(game,1)
  assert.ok(game.cityWatch.aim)
  const injured=s.hp
  s.x+=48
  advance(game,1.2)
  assert.equal(s.hp,injured)
})
test('reaching the mint bank ring cancels a guard shot and the interior is protected',()=>{
  const game=crew(),s=game.s,hp=s.hp
  const bank=game.zone.objects.find(o=>o.kind==='bank')
  advance(game,5.2)
  assert.ok(game.cityWatch.aim)
  s.x=bank.x;s.y=bank.y+21
  advance(game,5)
  assert.equal(bankRefuge(s,game.zone),true)
  assert.match(markLabel(game),/Bank · Safe/)
  assert.equal(game.cityWatch.aim,null)
  assert.equal(s.hp,hp)
  game.jump(...city,0,81,'room-bank')
  assert.equal(bankRefuge(s,game.zone),true)
  assert.equal(game.cityWatch,null)
  game.takeHit(200,'bolt')
  advance(game,8)
  assert.equal(s.hp,hp)
})
test('a respawned pilot can leave the port safely while still marked',()=>{
  const game=crew()
  game.s.hp=0;game.fallen=.05
  advance(game,.1)
  assert.equal(game.zone.type,'harbor')
  assert.ok(game.cityWatch)
  assert.ok(game.cityWatch.ready-game.time>9)
  advance(game,9)
  assert.equal(game.s.hp,game.max)
  assert.equal(game.cityWatch.aim,null)
  advance(game,1.1)
  assert.ok(game.cityWatch.aim)
})
