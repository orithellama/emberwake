import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {scoreSkills} from '../public/score-skills.js'
import {points} from '../public/professions.js'
import {skillThreshold} from '../public/progression.js'
import {currentTask,stations} from '../public/island-lessons.js'
import {bits,firstLanding,objective,near,tickIsland,tickMs} from '../public/island-rules.js'
import {islandCourse} from '../online/island.js'
import {hostWorlds} from '../online/worlds.js'
import {memoryStore} from '../online/memory.js'

function packet(s,frames){
  return {op:'island',station:s.station,step:s.step,seq:(s.seq||0)+1,frames}
}

// Play a whole objective using only directional and button input, then
// compare the browser prediction to a separate server replay.
function play(p){
  const s=structuredClone(p),t=currentTask(s),frames=[]
  for(let i=0;i<100;i++){
    const o=objective(s)
    let u=0,v=0,buttons=0,op='',n=1
    if(!near(s,o,10)&&!(t.id==='dodge'&&(s.combat?.windup||near(s,o,33)))){
      const a=o.x-s.x,b=o.y-s.y,d=Math.hypot(a,b)
      u=Math.round(100*a/d)
      v=Math.round(100*b/d)
    }
    if(t.fight){
      if(t.id==='volley')op='7'
      if(t.id==='pistol'&&s.weapon!=='gun')op='q'
      if(t.id==='air')op='8'
      if(t.id==='ambush'&&s.weapon!=='sword')op='1'
      else if(t.id==='ambush'&&!s.sneak)op='v'
      if(t.id==='guard')buttons=bits.guard
      else if(t.id==='dodge')buttons=bits.dodge
      else buttons=bits.attack
    }else if(t.menu){
      op='menu:'+t.id
      if(t.id==='bank')n=36
      if(t.id==='eight')n=8
    }else if(t.slot)op=String(t.slot)
    else buttons=t.id==='vault'?bits.dodge:bits.use
    const frame=[u,v,buttons,op,n]
    frames.push(frame)
    if(tickIsland(s,frame).done)return {command:packet(p,frames),predicted:s}
  }
  assert.fail('Stuck at '+t.id)
}
const prepare=data=>{
  const game=Game.resume(data,()=>{})
  return {state:game.s,game,checkpoint:()=>game.s}
}

test('the host replays every objective, persists completed work, and grants graduation once',async()=>{
  let clock=0,stored=newGame(413),writes=0
  stored.hero={name:'South Wind',mask:2,eyes:1,dye:3}
  const course=islandCourse(stored,()=>clock)
  const save=data=>{stored=structuredClone(data);writes++}
  let steps=0
  for(const t of stations.flatMap(site=>site.steps)){
    assert.equal(currentTask(course.progress),t)
    const {command,predicted}=play(course.progress)
    assert.equal((await course.act({...command,station:99},save,prepare)).ok,false)
    clock+=command.frames.length*tickMs
    if(t.id==='sail'){
      const previous=structuredClone(stored)
      await assert.rejects(course.act(command,async()=>{throw Error('write interrupted')},prepare),/interrupted/)
      assert.deepEqual(stored,previous)
      assert.equal(stored.level,1)
      assert.equal(stored.bag.coin,24)
    }
    const reply=await course.act({...command,level:99,coin:88888,bag:{coin:999}},save,prepare)
    assert.equal(reply.checkpoint,true,t.id)
    assert.deepEqual(reply.progress,predicted.complete?{complete:true}:{...predicted,seq:command.seq})
    assert.deepEqual(islandCourse(stored).progress,reply.progress)
    assert.equal((await course.act(command,save,prepare)).ok,false)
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

test('invalid, duplicate, too-fast and remote actions cannot progress the island',async()=>{
  let now=0
  const course=islandCourse(newGame(413),()=>now)
  const submit=body=>course.act(body,()=>assert.fail('no completed task'),prepare)
  const frame=[0,0,1,'',1],s=course.progress
  for(const body of [
    {op:'island',station:0,step:0,choice:'track',times:[]},
    packet(s,Array(101).fill(frame)),packet(s,[[200,0,1,'',1]]),
    packet(s,[[0,0,0,'menu:sail',-1]]),play(s).command
  ])assert.equal((await submit(body)).ok,false)
  now+=1000
  const cmd=packet(s,[frame,[0,0,0,'menu:sail',1]])
  assert.equal((await submit(cmd)).checkpoint,false)
  assert.equal((await submit(cmd)).ok,false)
  assert.equal(course.progress.step,0)
  assert.deepEqual(course.progress.bag,{})
})

test('pending students have no mainland or activity RPCs and resume their own progress',async t=>{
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
  const {command}=play(firstLanding())
  await new Promise(resolve=>setTimeout(resolve,command.frames.length*tickMs))
  const result=await student.rpc(command)
  assert.equal(result.progress.step,1)
  await student.leave()
  const visitor=await world.join('two','Peer',()=>{})
  assert.equal(visitor.welcome.firstVisit,true)
  await visitor.rpc({op:'island',arrival:true,progress:{complete:true}})
  await visitor.leave()
  const other=await world.join('two','Peer',()=>{})
  assert.equal(other.welcome.firstVisit,false)
  assert.deepEqual(other.welcome.island,firstLanding())
  const returned=await world.join('one','Student',()=>{})
  assert.deepEqual(returned.welcome.island,result.progress)
  await returned.leave()
  await other.leave()
})
