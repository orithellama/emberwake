import test from 'node:test'
import assert from 'node:assert/strict'
import {peerPosition,updatePeers} from '../public/peer-motion.js'

function scene(){
  const game={s:{frontier:1}}
  function receive(now,x,y,details={}){
    const pos={r:0,i:0,j:0,inside:'',frontier:1,x,y,...details}
    updatePeers(game,[{id:1,name:'Robin',pos}],now)
    return game.peers.get(1)
  }
  function location(now){
    const {x,y}=peerPosition(game.peers.get(1),now)
    return [x,y]
  }
  return {game,receive,location}
}

test('remote movement finishes in one observed 140 or 180 ms interval without extrapolation',()=>{
  for(const cadence of [140,180]){
    const {game,receive,location}=scene()
    receive(0,8,16)
    const peer=receive(cadence,24,8)
    assert.deepEqual(location(cadence),[8,16])
    assert.deepEqual(location(1.5*cadence),[16,12])
    assert.deepEqual(location(2*cadence),[24,8])
    assert.deepEqual(location(5000),[24,8])
    assert.equal(peer.x,24)
    assert.deepEqual(game.s,{frontier:1})
  }
})

test('an interrupted move continues at the displayed point and duplicate targets keep the deadline',()=>{
  const {receive,location}=scene()
  receive(0,0,0)
  receive(180,18,-18)
  const point=location(280)
  const next=receive(280,30,10,{swing:true})
  assert.deepEqual(location(280),point)
  assert.deepEqual(location(330),[20,0])
  const repeat=receive(330,30,10,{swing:true,dir:2})
  assert.equal(repeat.move,next.move)
  assert.equal(repeat.swingAt,280)
  assert.equal(repeat.dir,2)
  assert.deepEqual(location(380),[30,10])
  assert.equal(receive(420,30,10).move,undefined)
})

test('teleports, room and planet changes, long drops and reappearing peers snap directly to position',()=>{
  for(const details of [{i:1},{j:-1},{r:1},{inside:'Inn'},{frontier:2}]){
    const {game,receive,location}=scene()
    receive(0,10,10)
    if(details.frontier)game.s.frontier=details.frontier
    receive(140,13,6,details)
    assert.deepEqual(location(140),[13,6])
  }
  const {game,receive,location}=scene()
  receive(0,0,0)
  receive(140,72,0)
  assert.deepEqual(location(140),[72,0])
  receive(1700,82,2)
  assert.deepEqual(location(1700),[82,2])
  receive(1840,84,2,{frontier:3})
  assert.equal(game.peers.size,0)
  receive(1980,86,2)
  assert.deepEqual(location(1980),[86,2])
})
