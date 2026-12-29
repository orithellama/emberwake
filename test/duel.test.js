import test from 'node:test'
import assert from 'node:assert/strict'
import {duelArena} from '../online/duel.js'
import {memoryStore} from '../online/memory.js'
import {hostWorlds} from '../online/worlds.js'

function setup(){
  let t=1000,records,blocked=false
  const arena=duelArena({save:value=>{records=value},active:()=>false,hidden:()=>blocked,now:()=>t})
  const p={id:'a',name:'Ava',events:[]},q={id:'b',name:'Bay',events:[]}
  arena.enter(p)
  arena.enter(q)
  const a=(action,params={})=>arena.rpc(p,{action,...params})
  const b=(action,params={})=>arena.rpc(q,{action,...params})
  const start=()=>{
    const {token}=a('challenge',{target:'b'})
    b('accept',{token})
    return token
  }
  return {a,b,start,q,arena,records:()=>records,block:()=>{blocked=true},advance:n=>{t+=n;arena.tick()}}
}

test('Sunscar challenges require consent, honor blocks and expire',()=>{
  const {a,b,start,advance,block}=setup()
  assert.throws(()=>a('challenge',{target:'a'}),{status:404})
  const {token}=a('challenge',{target:'b'})
  assert.equal(b().phase,'invited')
  assert.throws(()=>a('accept',{token}),{status:403})
  assert.throws(()=>b('accept',{token:'old'}),{status:409})
  assert.equal(b('decline',{token}).phase,'lobby')
  assert.throws(()=>start(),{status:429})
  advance(11000)
  a('challenge',{target:'b'})
  advance(46000)
  assert.equal(b().phase,'lobby')
  start()
  block()
  assert.deepEqual(b().opponents,[])
  assert.throws(()=>start(),{status:404})
})

test('moves stay hidden until simultaneous resolution, invalid and stale moves do not count',()=>{
  const {a,b,start,advance,records}=setup()
  const token=start()
  assert.throws(()=>a('move',{token,move:'wager',round:1}),{status:400})
  for(let round=1;round<=4;round++){
    const move={token,round,move:'strike',hp:1000,damage:10000}
    const waiting=b()
    assert.equal(a('move',move).mine,'strike')
    assert.deepEqual(b(),waiting)
    assert.throws(()=>a('move',move),{status:409})
    const result=b('move',{token,round,move:'guard'})
    assert.equal(result.last.dealt,round===3?42:27)
    assert.throws(()=>a('move',move),{status:409})
  }
  assert.equal(a().outcome,'Defeat')
  assert.equal(b().hp,100)
  assert.equal(b().stats.duels,1)
  assert.equal(records().a.losses,1)
  advance(11000)
  const rematch=start()
  assert.equal(a().ranked,false)
  a('yield',{token:rematch})
  assert.equal(b().stats.duels,1)
  advance(301000)
  start()
  assert.equal(a().ranked,true)
})

test('timeout, disconnects, and shutdown have distinct outcomes',()=>{
  const {a,b,start,advance,arena,q,records}=setup()
  const token=start()
  a('move',{token,round:1,move:'feint'})
  advance(12500)
  assert.equal(b().hp,73)
  a('move',{token,round:2,move:'strike'})
  advance(12500)
  assert.equal(a().outcome,'Victory')
  assert.equal(records(),undefined)
  const second=start()
  b('move',{token:second,round:1,move:'feint'})
  a('move',{token:second,round:1,move:'guard'})
  assert.equal(a().hp,73)
  arena.leave(q)
  assert.equal(a().stats.duels,1)
  arena.enter(q)
  advance(301000)
  start()
  arena.close()
  arena.leave(q)
  assert.equal(a().stats.duels,1)
})

test('Blocking after a scored round ends the duel and preserves the result',async()=>{
  const store=memoryStore([1])
  const host=await hostWorlds({store,ids:[1],onFault:assert.fail})
  try{
    const world=host.worlds.get(1)
    const a=await world.join('ava','Ava'),b=await world.join('bay','Bay')
    const {token}=await a.rpc({op:'duel',action:'challenge',target:b.welcome.id})
    await b.rpc({op:'duel',action:'accept',token})
    await a.rpc({op:'duel',action:'move',move:'strike',round:1,token})
    await b.rpc({op:'duel',action:'move',move:'guard',round:1,token})
    await a.rpc({op:'block',target:b.welcome.id})
    assert.equal((await a.rpc({op:'duel'})).stats.losses,1)
    assert.equal((await b.rpc({op:'duel'})).stats.duels,1)
    assert.deepEqual((await b.rpc({op:'duel',action:'dismiss'})).opponents,[])
    await a.leave()
    await b.leave()
  }finally{await host.close()}
})

test('Frontier checkpoint restores ranked duels, separate from campaign edits and Beacon Hill',async()=>{
  const store=memoryStore([1,2])
  let saved
  const original=store.checkpoint
  store.checkpoint=async(id,host,state,scores)=>{
    saved=structuredClone(state)
    return original(id,host,state,scores)
  }
  const run=()=>hostWorlds({store,ids:[1],onFault:assert.fail})
  const host=await run()
  try{
    const world=host.worlds.get(1)
    const a=await world.join('ava','Ava'),b=await world.join('bay','Bay')
    const send=(seat,action,params={})=>seat.rpc({op:'duel',action,...params})
    const {token}=await send(a,'challenge',{target:b.welcome.id})
    await send(b,'accept',{token})
    await assert.rejects(a.rpc({op:'frontier'}),{status:409})
    await send(a,'move',{token,round:1,move:'strike'})
    await send(b,'move',{token,round:1,move:'feint'})
    await send(b,'yield',{token})
    await a.leave()
    await b.leave()
    await world.flush()
    assert.deepEqual(await store.highscores('duels',null,10,0),[
      {name:'Ava',rank:1,duels:1,losses:0,draws:0},
      {name:'Bay',rank:2,duels:0,losses:1,draws:0}
    ])
    assert.deepEqual(await store.highscores('duels',2,10,0),[])
    const hill=await store.highscores('wins',1,10,0)
    assert.ok(hill.every(row=>row.wins===0))
  }finally{await host.close()}
  const acquire=store.acquire
  store.acquire=async id=>({...await acquire(id),state:saved})
  const restarted=await run()
  try{
    const a=await restarted.worlds.get(1).join('ava','Ava')
    assert.equal((await a.rpc({op:'duel'})).stats.duels,1)
    await a.leave()
  }finally{await restarted.close()}
})
