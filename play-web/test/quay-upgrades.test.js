import test from 'node:test'
import assert from 'node:assert/strict'
import {createFrontier} from '../frontier.js'
import {community} from '../online/social.js'
import {latencyMonitor} from '../online/metrics.js'

function town(mode='official'){
  const users=['Oak','Sky','Iron'].map((name,i)=>({name,id:String(i+1).repeat(32)}))
  const records=new Map(users.map(u=>[u.id,u]))
  let clock=5000,host,last
  const restart=()=>{
    host=createFrontier({mode,seed:413,now:()=>clock,records,initialState:last,hidden:()=>false,onSave:s=>last=structuredClone(s)})
  }
  restart()
  const actors=users.map(u=>{
    const send=(b={})=>structuredClone(host.handle(u,b))
    return {send,id:u.id,act:(kind,fields={})=>send({command:{kind,sequence:send().me.sequence+1,...fields}})}
  })
  for(const a of actors)a.send()
  last.plots[1]=3
  for(const p of Object.values(last.people))p.bag={wood:100,coin:300,ore:100,shard:8,tonic:2}
  restart()
  return {actors,restart,advance:ms=>{clock+=ms}}
}

test('buy orders escrow the bid plus fee, pay the seller once and keep public history',()=>{
  const {actors:[a,b,c],restart}=town()
  const offer={item:'coin',qty:10,want:'ore',price:3,buyer:null}
  const bad=a.act('list',{...offer,qty:300})
  assert.equal(bad.me.bag.coin,300)
  assert.equal(bad.orders.length,0)
  const {orders,me}=a.act('list',offer)
  assert.equal(me.bag.coin,288)
  const order=orders[0].id
  assert.equal(b.act('take',{order}).me.bag.coin,310)
  assert.equal(c.act('take',{order}).me.bag.ore,100)
  restart()
  assert.equal(a.send().me.bag.ore,103)
  assert.equal(b.send().me.bag.ore,97)
  assert.equal(a.send().sales.length,1)
  assert.equal(a.send().sales[0].price,10)
})

test('auctions refund previous bids, survive restarts, prohibit cancellation after bidding and settle once',()=>{
  const {actors:[a,b,c],advance,restart}=town()
  const lot={item:'wood',qty:4,want:'coin',price:5,buyer:null}
  const order=a.act('auction',lot).orders[0].id
  assert.equal(b.act('take',{order}).me.bag.wood,100)
  assert.equal(b.act('bid',{order,amount:6}).me.bag.coin,294)
  assert.equal(c.act('bid',{order,amount:6}).me.bag.coin,300)
  assert.equal(a.act('cancel',{order}).me.bag.wood,96)
  assert.equal(c.act('bid',{order,amount:10}).me.bag.coin,290)
  assert.equal(b.send().me.bag.coin,300)
  restart()
  assert.equal(c.send().orders[0].leading,true)
  advance(600001)
  assert.equal(c.send().me.bag.wood,104)
  assert.equal(a.send().me.bag.coin,308)
  assert.equal(b.send().sales[0].price,10)
  assert.equal(a.send().orders.length,0)
  restart()
  assert.equal(c.send().me.bag.wood,104)
  a.act('auction',lot)
  advance(600001)
  assert.equal(a.send().me.bag.wood,96)
})

test('paid guild hall improvements benefit other members, cap and persist',()=>{
  const {actors:[a,b],restart}=town()
  const start=b.send().me.attack
  const group=a.act('found',{name:'Blackbird'}).me.guild
  a.act('invite',{to:b.id})
  b.act('joinGuild',{group})
  for(let i=0;i<3;i++)a.act('hall')
  const after=a.send().me.bag.coin
  assert.equal(a.act('hall').me.bag.coin,after)
  restart()
  assert.equal(b.send().me.attack,start+6)
  assert.equal(b.send().guilds[0].hall,3)
})

test('private PvE blocks hostile travel and attacks, open PvP allows a bank hit without a skull',()=>{
  for(const mode of ['pve','pvp']){
    const {actors:[a,b],advance}=town(mode)
    const hp=b.send().me.hp
    a.send({attack:true,target:b.id})
    advance(100)
    assert.equal(b.send().me.hp<hp,mode==='pvp')
    assert.ok(!a.send().me.skullUntil)
    for(const zone of ['wilderness','arena']){
      assert.equal(a.act('travel',{zone,optIn:true}).zone,mode==='pvp'?zone:'village')
    }
  }
})

test('party chat stays private, block separates members and reports use fixed categories',async()=>{
  const reports=[]
  const store={links:async()=>[],relate:async()=>{},safetyEvent:(...args)=>reports.push(args)}
  const social=await community(store,1,new Map())
  const town={active:()=>false,cancelBetween:()=>{}}
  const [a,b,c]=['Sun','Star','Moon'].map(id=>({id,name:id}))
  for(const p of [a,b,c])social.enter(p,{})
  const act=(p,op,q,data={})=>social.rpc('seat',p,{op,target:q?.id,...data},town)
  await act(a,'partyInvite',b)
  await assert.rejects(act(c,'partyJoin',a),{status:409})
  await act(b,'partyJoin',a)
  await act(a,'chat',null,{party:true,text:'Raid now?'})
  assert.equal(social.sync(b,town).events.at(-1).text,'Raid now?')
  assert.equal(social.sync(c,town).events.length,0)
  await act(b,'report',a,{reason:'Spam'})
  assert.deepEqual(reports,[['report',a.id,b.id,'Spam']])
  await assert.rejects(act(b,'report',a,{reason:'unknown'}),{status:400})
  await act(a,'block',b)
  await assert.rejects(act(b,'chat',null,{party:true,text:'Here?'}),{status:409})
})

test('server metrics use bounded five-minute samples and nearest rank percentiles',()=>{
  let t=1000
  const stats=latencyMonitor(()=>t)
  for(let i=1;i<=100;i++)stats.record('play',t-i)
  assert.deepEqual(stats.report().milliseconds.play,{count:100,p50:50,p95:95,p99:99})
  t+=300001
  assert.deepEqual(stats.report().milliseconds,{})
})
