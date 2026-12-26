import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daylight,lampPower} from '../public/art/lighting.js'
import {GraphicsBudget} from '../public/art/budget.js'
import {firePower,weather} from '../public/climate.js'
import {Game,newGame} from '../public/game.js'
import {nightState} from '../public/night.js'

test('solar shadows reverse across noon, shorten overhead, and streetlights turn on in sequence',()=>{
  const s=newGame(413)
  const sun=minutes=>daylight({...s,minutes})
  assert.ok(sun(480).dx>0&&sun(960).dx<0)
  assert.ok(sun(720).dy<sun(480).dy)
  assert.equal(sun(0).strength,0)
  const lamps=[{x:0,y:0},{x:1,y:0}]
  assert.deepEqual(lamps.map(o=>lampPower(sun(720),o)),[0,0])
  assert.deepEqual(lamps.map(o=>lampPower(sun(1077),o)),[1,0])
  assert.deepEqual(lamps.map(o=>lampPower(sun(1200),o)),[1,1])
})

test('rain dims a flame progressively across adjacent watches, then it dries',()=>{
  const s=newGame(413)
  const power=(minutes,o={})=>firePower({...s,minutes},o)
  assert.equal(weather({...s,minutes:1170}),'rain')
  assert.equal(power(1170),1)
  assert.ok(power(1178)>power(1189)&&power(1189)>power(1206))
  assert.ok(power(1206)>.30&&power(1206)<.34)
  assert.equal(power(1260),power(1206))
  assert.equal(power(1350),power(1260))
  assert.ok(power(1362)>power(1350)&&power(1362)<1)
  assert.equal(power(1374),1)
  assert.equal(firePower({...s,minutes:1290,inside:'cave'},{}),1)
  assert.equal(power(1290,{camp:{litAt:1290}}),1)
  assert.ok(power(1290,{camp:{litAt:1272}})>.6)
  assert.equal(power(1350,{litAt:1342}),power(1349,{litAt:1341}))
})

test('a fresh camp during rain dims gradually and stays a safe checkpoint after reload',()=>{
  const s=newGame(413)
  s.minutes=1200;s.bag.wood=4
  const g=new Game(s)
  g.craft('fire')
  const light=game=>nightState(game).lights.find(o=>o.x===0&&Math.abs(o.y)<=4)
  assert.equal(light(g).power,1)
  s.minutes+=18
  const next=new Game(JSON.parse(JSON.stringify(s)))
  assert.equal(light(next).power,light(g).power)
  next.s.minutes+=18
  assert.ok(light(next).power<.4)
  assert.equal(nightState(next).safe,true)
  assert.deepEqual(next.s.respawn,g.s.respawn)
})

test('adaptive graphics ignores isolated stalls, recovers slowly and respects fixed quality',()=>{
  const auto=new GraphicsBudget(3),fixed=new GraphicsBudget(3,false)
  const frames=(n,ms)=>{for(let i=0;i<n;i++){auto.observe(ms);fixed.observe(ms)}}
  frames(32,34);frames(1,2500)
  assert.equal(auto.detail,3)
  frames(90,34)
  assert.equal(auto.detail,2)
  frames(120,34)
  assert.equal(auto.detail,1)
  frames(11*63,16)
  assert.equal(auto.detail,1)
  frames(14*63,16)
  assert.equal(auto.detail,3)
  assert.equal(fixed.detail,3)
})
