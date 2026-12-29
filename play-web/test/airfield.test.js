import {engineStep} from '../public/kingdoms.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {W,monsters} from '../public/world.js'
import {besideShip,coordinate,fieldShip,launchIssue,pad,park,reachable,ready,touchdown} from '../public/airfield.js'
import {Expedition,exploreSpace} from '../public/space.js'

test('neither the remote core nor a stale cabin or flight save can bypass repairs',()=>{
  const s=newGame(413)
  Object.assign(s,{inside:'cabin',shipIndex:3,inOrbit:true,respawn:{inside:'cabin'}})
  s.upgrades={core:1}
  const g=new Game(s)
  assert.equal(s.inside,'')
  assert.equal(s.shipIndex,0)
  assert.ok(!s.inOrbit&&!s.respawn)
  assert.match(launchIssue(g),/Finish Act I/)
  g.board()
  assert.equal(s.inside,'')
  s.inOrbit=true
  assert.equal(exploreSpace(g),false)
  assert.equal(g.warp(1),false)
  delete s.inOrbit
  Object.assign(s.bag,{wood:3,ore:2,crystal:1})
  g.craft('warp')
  assert.ok(!ready(s))
  s.journey.step=engineStep
  s.progress[0].boss=true
  g.craft('warp')
  assert.ok(ready(s))
  assert.equal(launchIssue(g),'')
  assert.equal(g.warp(1),false)
  assert.equal(exploreSpace(g),false)
  s.shipIndex=4
  assert.ok(!ready(s))
})

test('a new berth survives reload, clears the harbor and leaves space to board again',()=>{
  const g=new Game(newGame(413))
  g.s.journey.step=engineStep
  g.s.gear.warp=1
  g.s.progress[0].boss=true
  assert.ok(launchIssue(g))
  const x=W+160,y=-20
  assert.ok(touchdown(g,x,y))
  const p=coordinate(x,y)
  park(g,p)
  for(const game of [g,new Game(structuredClone(g.s))]){
    assert.deepEqual(pad(game.s),{r:0,...p})
    assert.equal(game.at(0,0).objects.filter(fieldShip).length,0)
    assert.equal(game.zone.objects.filter(fieldShip).length,1)
    assert.ok(besideShip(game))
    assert.equal(launchIssue(game),'')
    assert.ok(touchdown(game,x,y))
    game.board()
    assert.ok(game.zone.cabin)
    game.leaveRoom()
    assert.ok(besideShip(game))
    assert.equal(game.s.i,1)
  }
})

test('landing rejects water, seams, obstructed hatches and nearby enemies',()=>{
  const g=new Game(newGame(413))
  assert.equal(touchdown(g,60,60),false)
  assert.equal(touchdown(g,W/2,0),false)
  assert.equal(touchdown(g,-94,-62),true)
  g.zone.objects.push({kind:'tree',x:-94,y:-38})
  assert.equal(touchdown(g,-94,-62),false)
  g.zone.objects.pop()
  g.zone.objects.push({kind:monsters[0],x:-84,y:-52})
  assert.equal(touchdown(g,-94,-62),false)
})

test('warp requires the destination sigil and resumes at the right planet after interruption',()=>{
  const g=new Game(newGame(413)),s=g.s
  s.gear.warp=1
  s.journey.step=engineStep
  s.progress[0].boss=true
  s.inOrbit=true
  const outbound=new Expedition(g,{ascent:true})
  assert.equal(outbound.nearby.index,0)
  assert.ok(!reachable(s,2))
  assert.equal(g.warp(2),false)
  assert.equal(g.warp(1),true)
  const arrived=new Expedition(new Game(structuredClone(s)))
  assert.equal(arrived.nearby.id,'realm1')
  assert.equal(arrived.s.enteringOrbit,undefined)
  arrived.p.x+=255
  const continued=new Expedition(new Game(structuredClone(arrived.s)))
  assert.equal(continued.p.x,arrived.p.x)
})
