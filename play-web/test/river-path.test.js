import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {pointTo,follow,hasPath} from '../public/path.js'
import {distance} from '../public/world.js'
import {riverDepth,bridgeHeight} from '../public/art/continents.js'

function walk(g,goal,object,fps){
  let high=0
  const dt=1/fps
  assert.ok(pointTo(g,goal,object))
  for(let n=0;hasPath(g)&&n<fps*18;n++){
    const [dx,dy]=follow(g,dt)
    g.hurt=2
    g.tick(dt,dx,dy)
    const {x,y}=g.s
    assert.notEqual(riverDepth(g.zone,x,y),2)
    high=Math.max(high,bridgeHeight(g.zone,x,y))
  }
  assert.equal(hasPath(g),false)
  return high
}

test('a tap clears the bridge exit without cutting across the last few pixels of deep water',()=>{
  for(const fps of [30,60]){
    const g=new Game(newGame(106)),goal={x:-72,y:-120}
    g.jump(1,2,-72,-199)
    assert.equal(riverDepth(g.zone,-72,-170),2)
    assert.equal(walk(g,goal,null,fps),6)
    assert.ok(distance(g.s,goal)<4)
  }
})

test('a narrow channel between route nodes cannot trap a courier on the way to the cave',()=>{
  const g=new Game(newGame(77))
  g.jump(-6,-2,131,-201,'',1)
  const gate=g.zone.objects.find(o=>o.kind==='cave')
  assert.equal(riverDepth(g.zone,131,-201),1)
  assert.equal(riverDepth(g.zone,130,-201),2)
  assert.equal(riverDepth(g.zone,126,-201),1)
  walk(g,gate,gate,30)
  assert.equal(g.s.inside,'cave')
})
