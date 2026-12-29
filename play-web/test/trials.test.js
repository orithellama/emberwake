import test from 'node:test'
import assert from 'node:assert/strict'
import {beginTrial,trialInput,tickTrial,trialGuides,trialLayers} from '../public/trials.js'
import {createTrialHost} from '../public/trials-host.js'

for(const {id} of trialGuides)test(id+' supports all eight layers in solo and co-op',()=>{
  for(const size of [1,2,4]){
    const rng=()=>.5
    const run=beginTrial(id,size,0,rng)
    let t=0
    for(let layer=1;layer<=trialLayers;layer++){
      assert.equal(run.layer,layer)
      assert.ok(run.open>t)
      const travel=1760-85*layer
      const goal=run.goal
      for(let i=0;i<goal;i++){
        t=run.open+(id==='forge'?(i+.5)*travel:i*850)
        for(const [index,player] of run.players.entries()){
          const button=id==='brew'?player.recipe[player.progress]:id==='vault'?player.tell:0
          const turn=player.turn
          assert.equal(trialInput(run,index,turn,button,t,rng),true)
          assert.equal(trialInput(run,index,turn,button,t,rng),false)
        }
      }
      assert.equal(run.cleared,layer)
      assert.equal(run.wards,3*size)
    }
    assert.equal(run.result,'Trial mastered')
    assert.ok(run.score>3600)
    assert.equal(trialInput(run,0,run.players[0].turn,0,t+2000),false)
  }
})

test('timing, wards and stale turn checks all run on the host',()=>{
  const forge=beginTrial('forge',1,1000)
  assert.equal(trialInput(forge,0,1,0,forge.open-2),false)
  assert.equal(trialInput(forge,0,1,1,forge.open),false)
  assert.equal(trialInput(forge,0,1,0,forge.open),true)
  assert.equal(forge.wards,2)
  assert.equal(trialInput(forge,0,2,0,forge.open+40),false)
  assert.equal(trialInput(forge,0,1,0,forge.open+1400),false)
  tickTrial(forge,forge.deadline)
  assert.equal(forge.result,'Time expired')
  const boss=beginTrial('vault',1,0)
  tickTrial(boss,boss.players[0].impact+12000)
  assert.equal(boss.wards,0)
  assert.equal(boss.result,'Wards broken')
})

test('mutual-friend rooms, hidden recipes, contribution gates and durable rankings',()=>{
  let clock=0,key=0,saved=[]
  const users=['Rose','Val','Bo'].map((name,i)=>({id:'p'+i,name,friends:i===2?[]:['p'+(1-i)]}))
  const records=new Map(users.map(u=>[u.id,u]))
  const host=()=>createTrialHost({now:()=>clock,code:()=>++key,records,scores:structuredClone(saved),
    hidden:()=>false,save:rows=>{saved=structuredClone(rows)}})
  const trials=host()
  const [a,b,c]=users
  const send=(p,action,extra={})=>trials.handle(p,{action,key,...extra})
  send(a,'host',{mode:'brew'})
  assert.throws(()=>send(a,'start'),/Wait/)
  assert.equal(send(b).lobbies.length,1)
  assert.equal(send(c).lobbies.length,0)
  assert.throws(()=>send(c,'join',{host:a.id}),/friends/)
  send(b,'join',{host:a.id})
  assert.throws(()=>send(b,'start'),/Wait/)
  const {room}=send(a,'start')
  assert.equal(room.run.players[0].recipe.length,0)
  clock=room.run.start+100
  const preview=[a,b].map((p,j)=>send(p).room.run.players[j].recipe)
  clock=room.run.open
  assert.equal(send(b).room.run.players[1].recipe.length,0)
  for(const [i,p] of [a,b].entries()){
    for(const [j,button] of preview[i].entries()){
      clock+=280
      send(p,'play',{button,turn:j+1,score:1e7})
    }
    assert.equal(send(a).room.run.cleared,i)
  }
  const result=send(b,'retire').room.run
  assert.equal(result.cleared,1)
  assert.ok(result.score>400&&result.score<800)
  assert.equal(send(a).room.run.result,'Retired')
  send(a,'leave');send(b,'leave')
  const restored=host().handle(b,{}).board
  assert.equal(restored.length,1)
  assert.deepEqual(restored[0].names,['Rose','Val'])
  assert.equal(restored[0].score,result.score)
  assert.ok(restored[0].mine)
  send(c,'host',{mode:'vault'})
  clock+=11000
  send(a)
  assert.equal(trials.active(c.id),false)
})
