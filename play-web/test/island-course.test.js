import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {scoreSkills} from '../public/score-skills.js'
import {points} from '../public/professions.js'
import {skillThreshold} from '../public/progression.js'
import {stations} from '../public/island-lessons.js'
import {trials,sweepMs,firstLanding} from '../public/island-rules.js'
import {islandCourse} from '../online/island.js'
import {hostWorlds} from '../online/worlds.js'
import {memoryStore} from '../online/memory.js'

function command({station,step}){
  const {answer,trial}=stations[station].steps[step]
  const times=answer==='volley'?Array.from({length:10},(_,i)=>i*225):
    trial?trials[trial].beats.map(n=>Math.round(n*sweepMs)):undefined
  return {op:'island',station,step,choice:answer,times}
}
const prepare=data=>{
  const game=Game.resume(data,()=>{})
  return {state:game.s,game,checkpoint:()=>game.s}
}
test('Gullwake saves only completed activities and atomically grants graduation once',async()=>{
  let clock=0,stored=newGame(413),writes=0
  const clockNow=()=>clock
  stored.hero={name:'South Wind',mask:2,eyes:1,dye:3}
  const course=islandCourse(stored,clockNow)
  const save=data=>{stored=structuredClone(data);writes++}
  let steps=0
  for(const site of stations)for(const task of site.steps){
    const move=command(course.progress)
    assert.equal((await course.act({...move,station:99},save,prepare)).ok,false)
    if(move.step===0&&move.station>0){
      assert.equal((await course.act(move,save,prepare)).ok,false,'minimum travel time')
    }
    clock+=9000
    if(move.times){
      assert.equal((await course.act({...move,times:[0]},save,prepare)).ok,false)
      assert.equal((await course.act({...move,times:undefined},save,prepare)).ok,false)
    }
    if(task===stations.at(-1).steps.at(-1)){
      const previous=structuredClone(stored)
      await assert.rejects(course.act(move,async()=>{throw Error('write interrupted')},prepare),/interrupted/)
      assert.deepEqual(stored,previous)
      assert.equal(stored.level,1)
      assert.equal(stored.bag.coin,24)
    }
    const reply=await course.act({...move,level:99,coin:88888,bag:{coin:999}},save,prepare)
    assert.equal(reply.ok,true,task.text)
    assert.deepEqual(islandCourse(stored).progress,reply.progress)
    assert.equal((await course.act(move,save,prepare)).ok,false)
    assert.equal(writes,++steps)
  }
  assert.deepEqual(stored.island,{complete:true})
  assert.equal(stored.hero.name,'South Wind')
  assert.equal(stored.hero.dye,3)
  assert.equal(stored.bag.coin,100)
  assert.equal(stored.bag.wood,0)
  assert.equal(stored.level,2)
  assert.equal(stored.hp,55)
  assert.equal(stored.journey.step,0)
  for(const id of scoreSkills)assert.equal(points(stored,id),skillThreshold(2),id)
})

test('pending students have no mainland or activity RPCs, restart into their own next task',async t=>{
  const store=memoryStore([1])
  const host=await hostWorlds({store,ids:[1],tutorial:true,onFault:assert.fail})
  t.after(()=>host.close())
  const world=host.worlds.get(1)
  const student=await world.join('one','Student',()=>{})
  student.prepare()
  assert.deepEqual(student.welcome.island,firstLanding())
  for(const op of ['play','exchange','duel','frontier','social','save','sync']){
    await assert.rejects(student.rpc({op}),{status:409})
  }
  const answered=await student.rpc(command(firstLanding()))
  assert.equal(answered.progress.step,1)
  await student.leave()
  const other=await world.join('two','Peer',()=>{})
  assert.deepEqual(other.welcome.island,firstLanding())
  const returned=await world.join('one','Student',()=>{})
  assert.deepEqual(returned.welcome.island,answered.progress)
  await returned.leave()
  await other.leave()
})
