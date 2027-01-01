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

test('the player menu exposes only live invitations to the intended recipient',()=>{
  const {a,b,q,arena,advance,block}=setup()
  const {token}=a('challenge',{target:q.id})
  assert.deepEqual(arena.invitation(q.id),{id:'a',name:'Ava'})
  assert.equal(arena.invitation('a'),null)
  assert.equal(q.events.at(-1).kind,'duel')
  assert.equal(q.events.at(-1).from,'a')
  assert.equal(q.events.at(-1).name,'Ava')
  b('accept',{token})
  assert.equal(arena.invitation(q.id),null)
  b('yield',{token})
  advance(11000)
  a('challenge',{target:q.id})
  advance(45000)
  assert.equal(arena.invitation(q.id),null)
  a('challenge',{target:q.id})
  block()
  assert.equal(arena.invitation(q.id),null)
})

test('quick match requires two opt-ins, respects expiry, blocking, cancellation and leaving',()=>{
  const {a,b,arena,advance,q,block}=setup()
  const search=a('queue')
  assert.equal(search.phase,'searching')
  assert.equal(a('queue').token,search.token)
  assert.equal(arena.busy('a'),false)
  assert.equal(b().ready,1)
  assert.deepEqual(b().opponents,[])
  assert.throws(()=>b('challenge',{target:'a'}),{status:409})
  advance(4000)
  a(undefined,{token:search.token})
  advance(4000)
  assert.equal(a('cancelSearch',{token:'old'}).phase,'searching')
  assert.equal(a('cancelSearch',{token:search.token}).phase,'lobby')
  a('queue')
  advance(5100)
  assert.equal(b('queue').phase,'searching')
  arena.leave(q)
  assert.throws(()=>b('queue'),{status:409})
  assert.equal(a('queue').phase,'searching')
  arena.enter(q)
  block()
  assert.equal(b().ready,0)
  assert.equal(b('queue').phase,'searching')
  assert.equal(arena.busy('b'),false)
})

test('only the server pairs available pilots and resets moves and HP for each match',()=>{
  let busy=false
  const arena=duelArena({save:()=>{},active:id=>busy&&id==='a',hidden:()=>false})
  const [a,b]=['a','b'].map(id=>{
    const p={id,name:id,events:[]}
    arena.enter(p)
    return (action,params={})=>arena.rpc(p,{action,...params})
  })
  a('queue')
  busy=true
  assert.equal(b('queue').phase,'searching')
  assert.throws(()=>a('queue'),{status:409})
  busy=false
  const match=a('queue',{hp:999,ranked:false,target:'missing',move:'strike'})
  assert.equal(match.phase,'duel')
  assert.equal(match.ranked,true)
  assert.equal(match.hp,100)
  assert.equal(match.mine,null)
  assert.equal(match.token,b().token)
  assert.equal(arena.busy('b'),true)
  assert.equal(b('cancelSearch',{token:match.token}).phase,'duel')
  assert.throws(()=>a('queue'),{status:409})
})

test('quick matches cannot bypass the rematch cooldown and queued tickets expire even with a heartbeat',()=>{
  const {a,b,start,advance}=setup()
  const token=start()
  a('move',{token,round:1,move:'strike'})
  b('move',{token,round:1,move:'guard'})
  a('yield',{token})
  const ticket=a('queue')
  for(let n=0;n<11;n++){
    advance(4000)
    assert.equal(a(undefined,{token:ticket.token}).phase,'searching')
  }
  advance(1000)
  assert.equal(a().phase,'lobby')
  b('queue')
  const again=a('queue',{ranked:true})
  assert.equal(again.ranked,false)
  assert.equal(again.phase,'duel')
  assert.equal(again.stats.losses,1)
})

test('immediate rematches request consent once and cannot target an unrelated pilot or score twice',()=>{
  const {start,a,b,arena,records}=setup()
  const token=start()
  a('move',{token,move:'feint',round:1})
  b('move',{token,move:'guard',round:1})
  b('yield',{token})
  assert.equal(a().rematch,'practice')
  assert.throws(()=>a('rematch',{token:'stale'}),{status:409})
  const again=a('rematch',{token,target:'unknown',ranked:true})
  assert.equal(again.phase,'waiting')
  assert.equal(again.ranked,false)
  assert.notEqual(again.token,token)
  assert.equal(arena.invitation('b').id,'a')
  assert.equal(b().phase,'invited')
  assert.equal(b().summary,'Defeat · Forfeit')
  assert.throws(()=>a('rematch',{token}),{status:409})
  assert.equal(b('rematch',{token}).phase,'duel')
  assert.equal(a().hp,100)
  assert.throws(()=>a('move',{token,move:'guard',round:1}),{status:409})
  const second=again.token
  a('move',{token:second,move:'strike',round:1})
  b('move',{token:second,move:'guard',round:1})
  b('yield',{token:second})
  assert.equal(records().a.duels,1)
  assert.equal(records().b.losses,1)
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
