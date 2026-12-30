import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {steer} from '../public/enemies.js'
import {monsterMotion} from '../public/art/motion.js'
import {observe,population,surfaceReplica} from '../public/living.js'
import {overworld} from '../online/overworld.js'

test('a remote slime leap renders the same frame as the attack owner on a different clock',()=>{
  const world=overworld(null,()=>1000)
  const host=new Game(newGame(413)),client=new Game(newGame(413))
  const owner=world.seat({id:'owner'},()=>true)
  const viewer=world.seat({id:'viewer'},()=>true)
  owner.before(host)
  viewer.before(new Game(newGame(413)))
  const slime=[...population(host).values()].find(s=>s.kind==='slime').o
  const remote=population(client).get(slime.id).o
  Object.assign(host.s,{x:slime.x-12,y:slime.y})
  Object.assign(slime,{alert:20,ready:0})
  client.time=51
  const replica=surfaceReplica()
  function check(phase){
    owner.after(host)
    replica.receive(client,JSON.parse(JSON.stringify(viewer.sync())))
    const pose=monsterMotion(client,{x:0,y:0,o:remote},1)
    assert.equal(pose.pose,phase)
    assert.equal(pose.f,6)
    assert.deepEqual(pose,monsterMotion(host,{x:0,y:0,o:slime},1))
  }
  steer(host,slime,1/30)
  host.time=slime.until*.51
  check('windup')
  host.time=slime.until
  steer(host,slime,1/30)
  host.time+=slime.duration*.51
  check('rush')
  assert.equal(remote.duration,slime.duration)
})

test('a missing or zero remote attack duration still yields a valid frame',()=>{
  for(const state of ['windup','rush'])for(const duration of [undefined,0,null]){
    const o={kind:'slime'}
    observe(o,7,{state,duration,remaining:0})
    const {f}=monsterMotion({time:7},{x:0,y:0,o},1)
    assert.equal(f,11)
  }
})
