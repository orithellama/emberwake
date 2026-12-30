import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {areaKey,observedPosition,population,surfaceReplica} from '../public/living.js'

function scene(){
  let now=0
  const g=new Game(newGame(413)),replica=surfaceReplica(()=>now)
  replica.attach(g)
  const spawn=[...population(g).values()].find(s=>s.kind==='slime')
  const o=spawn.o,area=areaKey(g)
  function receive(at,x,y,action={}){
    now=at
    const packet=x==null?{down:[o.id],foes:[]}:{down:[],foes:[[o.id,o.max,x,y,action]]}
    replica.receive(g,{area,...packet})
  }
  function visible(at){
    const {x,y}=observedPosition(o,at)
    return [x,y]
  }
  return {g,o,receive,visible,checkpoint:()=>replica.checkpoint(g).sent.get(spawn)}
}

test('only the displayed foe moves between polls, stopping at the last known position',()=>{
  for(const cadence of [140,180]){
    const {o,receive,visible,checkpoint}=scene()
    receive(0,0,12)
    receive(cadence,16,4)
    assert.deepEqual(visible(cadence),[0,12])
    assert.deepEqual(visible(cadence*1.5),[8,8])
    assert.deepEqual([o.x,o.y],[16,4])
    assert.deepEqual(checkpoint(),{hp:o.max,x:16,y:4})
    assert.deepEqual(visible(cadence*2),[16,4])
    assert.deepEqual(visible(9000),[16,4])
  }
})

test('early updates continue from the visible point and repeats do not prolong a move',()=>{
  const {receive,visible}=scene()
  receive(0,0,0)
  receive(180,18,-18)
  receive(280,30,10)
  assert.deepEqual(visible(280),[10,-10])
  receive(330,30,10)
  assert.deepEqual(visible(330),[20,0])
  assert.deepEqual(visible(380),[30,10])
})

test('target changes, windups, teleports, stalls, respawns and area changes snap immediately',()=>{
  const {g,o,receive,visible}=scene()
  receive(0,0,0)
  receive(140,10,0)
  receive(180,14,0,null)
  assert.equal(o.observing,false)
  assert.deepEqual(visible(180),[14,0])
  receive(220,20,0)
  assert.deepEqual(visible(220),[20,0])
  receive(360,30,0,{state:'windup',remaining:.5})
  assert.deepEqual(visible(360),[30,0])
  receive(500,-40,0)
  assert.deepEqual(visible(500),[-40,0])
  receive(1100,-28,0)
  assert.deepEqual(visible(1100),[-28,0])
  receive(1240,-10,0)
  receive(1300)
  assert.ok(o.gone)
  receive(1380,0,0)
  assert.deepEqual(visible(1380),[0,0])
  receive(1520,16,0)
  g.jump(1,0)
  g.jump(0,0)
  assert.deepEqual(visible(1520),[16,0])
})
