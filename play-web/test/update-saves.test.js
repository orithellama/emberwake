import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {Game,newGame} from '../public/game.js'
import {memoryStore} from '../online/memory.js'
import {privateMemory} from '../online/private-database.js'
import {privateServers} from '../online/private-servers.js'
import {drainSaves,hostWorlds} from '../online/worlds.js'

const engine={template:'<html><body></body></html>',engine(_, {state}){
  const game=new Game(state)
  return {game,step(){game.xp(2)}}
}}
const play=(seat,seq)=>seat.rpc({op:'play',seq,inputs:[['step',0,0,false]]})
const start=store=>hostWorlds({store,ids:[1],engine,onFault:assert.fail})

test('a full world uses bounded writes and waits for all saves before reporting a failure',async()=>{
  let active=0,peak=0,done=0
  const work=Array.from({length:100},(_,id)=>async()=>{
    peak=Math.max(++active,peak)
    await Promise.resolve()
    done++
    active--
    if(!id)throw Error('write failed')
  })
  await assert.rejects(drainSaves(work,3),/write failed/)
  assert.equal(peak,3)
  assert.equal(done,100)
})

test('update waits out old saves, saves newer XP before logout and cancels unfinished duels',async()=>{
  const store=memoryStore(),host=await start(store),world=host.worlds.get(1)
  const gate=Promise.withResolvers(),campaigns=[],rankings=[]
  const {saveCampaign,checkpoint}=store
  store.saveCampaign=async(key,state)=>{
    campaigns.push(state.xp)
    await gate.promise
    await saveCampaign(key,state)
  }
  store.checkpoint=async(...args)=>{
    rankings.push(args[3].find(row=>row.id===a.pilotId).xp)
    await gate.promise
    await checkpoint(...args)
  }
  const a=await world.join('ash','Ash'),b=await world.join('bay','Bay')
  try{
    await play(a,1)
    const first=a.rpc({op:'save'}),firstWorld=world.checkpoint()
    await play(a,2)
    const {token}=await a.rpc({op:'duel',action:'challenge',target:b.pilotId})
    await b.rpc({op:'duel',action:'accept',token})
    await a.rpc({op:'duel',action:'move',move:'strike',round:1,token})
    await b.rpc({op:'duel',action:'move',move:'guard',round:1,token})
    const ready=host.prepareUpdate()
    await assert.rejects(play(a,3),{status:503})
    await assert.rejects(world.join('ivy','Ivy'),{status:503})
    assert.deepEqual(campaigns,[2])
    assert.deepEqual(rankings,[2])
    gate.resolve()
    await Promise.all([first,firstWorld,ready])
    assert.deepEqual(campaigns,[2,4])
    assert.deepEqual(rankings,[2,4])
    assert.equal((await store.worlds())[0].online,2)
    await a.leave()
    await b.leave()
    await world.flush()
    assert.deepEqual(await store.highscores('duels'),[])
  }finally{
    gate.resolve()
    await host.close()
  }
  const resumed=await start(store)
  try{
    const seat=await resumed.worlds.get(1).join('ash','Ash')
    assert.equal(seat.welcome.campaign.xp,4)
    await seat.leave()
  }finally{await resumed.close()}
})

test('an update retries failed campaign and world writes without losing or duplicating progress',async()=>{
  const store=memoryStore(),host=await start(store)
  const {saveCampaign,checkpoint}=store
  const seat=await host.worlds.get(1).join('ash','Ash')
  try{
    await play(seat,1)
    store.saveCampaign=async()=>{throw Error('campaign unavailable')}
    await assert.rejects(host.prepareUpdate(),/campaign unavailable/)
    store.saveCampaign=saveCampaign
    store.checkpoint=async()=>{throw Error('world unavailable')}
    await assert.rejects(host.prepareUpdate(),/world unavailable/)
    store.checkpoint=checkpoint
    await host.prepareUpdate()
    assert.equal((await store.highscores('xp'))[0].xp,2)
    assert.equal((await store.worlds())[0].online,1)
    await seat.leave()
  }finally{await host.close()}
})

test('an update includes active private servers without mixing campaigns or official rankings',async()=>{
  const store=memoryStore(),db=store.privateRooms=privateMemory()
  const privateHost=privateServers({store,engine})
  const room=randomUUID(),player=randomUUID()
  await db.create({id:room,owner:'ivy',name:'Island',seed:532,capacity:2,mode:'pve'},
    {id:player,name:'Ivy',allowed:true,granted:true,campaign:newGame(532)})
  const seat=await privateHost.join(room,'ivy','Ivy',assert.fail)
  try{
    await play(seat,1)
    await privateHost.prepareUpdate()
    assert.equal((await db.member(room,'ivy')).campaign.xp,2)
    assert.deepEqual(await store.highscores('xp'),[])
    await seat.leave()
    const {state}=await db.acquire(room,randomUUID())
    assert.equal(state.people[player].storyXP,2)
  }finally{await privateHost.close()}
})

test('a release retry never checkpoints or releases a world taken over by a new host',async()=>{
  const store=memoryStore([1,2]),{release}=store
  const host=await hostWorlds({store,ids:[1,2],engine,onFault:assert.fail})
  const seat=await host.worlds.get(1).join('ash','Ash')
  await play(seat,1)
  await host.prepareUpdate()
  await seat.leave()
  store.release=async(id,owner)=>{
    if(id===2)throw Error('release interrupted')
    await release(id,owner)
  }
  await assert.rejects(host.close(),/release interrupted/)
  store.release=release
  const next=await start(store)
  try{
    const current=await next.worlds.get(1).join('ash','Ash')
    await host.close()
    assert.equal((await store.worlds())[0].online,1)
    assert.equal(current.welcome.campaign.xp,2)
    await current.leave()
  }finally{await next.close()}
})

test('the last private room snapshot survives a failed retirement at cutoff',async()=>{
  const store=memoryStore(),db=store.privateRooms=privateMemory()
  const privateHost=privateServers({store,engine})
  const room=randomUUID(),player=randomUUID()
  await db.create({id:room,owner:'ivy',name:'Island',seed:532,capacity:2,mode:'pve'},
    {id:player,name:'Ivy',allowed:true,granted:true,campaign:newGame(532)})
  const seat=await privateHost.join(room,'ivy','Ivy',assert.fail)
  const save=db.save
  try{
    await play(seat,1)
    db.save=async(...args)=>{
      if(args[2]==='state')throw Error('room write interrupted')
      await save(...args)
    }
    await assert.rejects(seat.leave(),/room write interrupted/)
    await assert.rejects(privateHost.prepareUpdate(),/room write interrupted/)
    db.save=save
    await privateHost.prepareUpdate()
    const {state}=await db.acquire(room,randomUUID())
    assert.equal(state.people[player].storyXP,2)
  }finally{
    db.save=save
    await privateHost.close()
  }
})
