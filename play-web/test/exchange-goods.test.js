import assert from 'node:assert/strict'
import test from 'node:test'
import {createFrontier} from '../frontier.js'
import {exchange,requestGoods} from '../public/exchange-goods.js'
import {Game,newGame} from '../public/game.js'
import {capacity,stacks} from '../public/pack.js'
import {memoryStore} from '../online/memory.js'
import {hostWorlds} from '../online/worlds.js'

function fixture(){
  const records=new Map(['Ari','Bran','Clover'].map(name=>[name,{id:name,name}]))
  let t=10000,world,host
  function restart(){
    host=createFrontier({seed:413,records,hidden:()=>false,now:()=>t,onSave:s=>{world=s},
      initialState:structuredClone(world),exchange})
  }
  restart()
  const [a,b,c]=[...records.values()].map(person=>{
    const s=new Game(newGame(413)).s
    let sequence=0
    function send(body={}){
      const reply=structuredClone(host.handle(person,body,s))
      sequence=reply.me.sequence
      return reply
    }
    const act=(kind,params)=>send({trade:true,command:{kind,sequence:sequence+1,...params}})
    send()
    return {id:person.id,send,act,s}
  })
  return {a,b,c,restart,advance:ms=>{t+=ms},get world(){return world},incoming:id=>host.incoming(id)}
}

test('direct orders draw only the confirmed shortfall and never spend on failed, stale or third-party input',()=>{
  const f=fixture(),{a,b,c}=f,item='pack:ironbark',want='pack:manaPotion'
  a.s.bag.ironbark=5
  b.s.bag.manaPotion=c.s.bag.manaPotion=3
  a.act('consign',{item,qty:1})
  const give={buyer:b.id,item,qty:3,want,price:2,fromPack:true,packQty:2}
  for(const bad of [{buyer:a.id},{buyer:null,want:'coin'},{want:item},{qty:0},{packQty:3},{fromPack:1},{packQty:9,qty:10}]){
    const failed=a.act('list',{...give,...bad})
    assert.equal(failed.exchangeDelta,undefined)
    assert.equal(failed.orders.length,0)
    assert.equal(failed.me.bag[item],1)
    assert.equal(a.s.bag.ironbark,4)
  }
  const sent=a.act('list',give),order=sent.orders[0].id
  assert.deepEqual(sent.exchangeDelta,{item,qty:-2})
  assert.equal(a.s.bag.ironbark,2)
  assert.deepEqual(f.incoming(b.id),[{id:a.id,name:'Ari',order}])
  assert.deepEqual(f.incoming(c.id),[])
  const take={order,fromPack:true,packQty:2}
  assert.equal(c.act('take',take).exchangeDelta,undefined)
  assert.equal(c.s.bag.manaPotion,3)
  assert.equal(b.act('take',{...take,packQty:1}).exchangeDelta,undefined)
  assert.equal(b.s.bag.manaPotion,3)
  assert.deepEqual(b.act('take',take).exchangeDelta,{item:want,qty:-2})
  assert.equal(b.act('take',take).exchangeDelta,undefined)
  assert.deepEqual(f.incoming(b.id),[])
  assert.equal(b.s.bag.manaPotion,1)
  f.restart()
  assert.equal(b.send().me.bag[item],3)
  assert.equal(a.send().me.bag[want],2)
})

test('declined and expired pack offers release escrow exactly once into the exchange',()=>{
  const f=fixture(),{a,b}=f,item='pack:ironbark'
  a.s.bag.ironbark=2
  const give={buyer:b.id,item,qty:1,want:'coin',price:1,fromPack:true,packQty:1}
  const order=a.act('list',give).orders[0].id
  b.act('cancel',{order})
  b.act('cancel',{order})
  assert.equal(a.send().me.bag[item],1)
  assert.deepEqual(f.incoming(b.id),[])
  a.act('collect',{item,qty:1})
  a.act('list',give)
  f.advance(86400000)
  assert.deepEqual(f.incoming(b.id),[])
  assert.equal(a.send().me.bag[item],1)
  assert.equal(a.s.bag.ironbark,1)
})

test('direct barter moves exact campaign goods once, including across restart and replay',()=>{
  const f=fixture(),{a,b,c}=f
  a.s.bag.ironbark=2
  b.s.bag.manaPotion=3
  const item='pack:ironbark',want='pack:manaPotion'
  assert.equal(a.send().pack,undefined)
  assert.deepEqual(a.send({trade:true}).pack,{[item]:2})
  assert.deepEqual(a.act('consign',{item,qty:2}).exchangeDelta,{item,qty:-2})
  assert.equal(a.s.bag.ironbark,0)
  assert.equal(a.act('consign',{item,qty:1}).exchangeDelta,undefined)
  const order=a.act('list',{buyer:b.id,item,qty:2,want,price:1}).orders[0].id
  assert.equal(a.act('collect',{item,qty:1}).exchangeDelta,undefined)
  assert.equal(c.send().orders.length,0)
  c.act('take',{order})
  assert.match(b.act('take',{order}).notice,/Insufficient/)
  b.act('consign',{item:want,qty:1})
  f.restart()
  assert.equal(b.act('take',{order}).me.bag[item],2)
  assert.equal(b.act('take',{order}).me.bag[item],2)
  const result=b.act('collect',{item,qty:1})
  assert.deepEqual(result.exchangeDelta,{item,qty:1})
  assert.equal(b.send({command:{sequence:result.me.sequence,item,qty:1,kind:'collect'}}).exchangeDelta,undefined)
  assert.equal(b.s.bag.ironbark,1)
  assert.equal(b.s.bag.wood,0)
  assert.equal(a.act('collect',{item:want,qty:1}).me.bag[want],undefined)
  assert.equal(a.s.bag.manaPotion,1)
  assert.equal(b.s.bag.manaPotion,2)
  assert.equal(new Game(structuredClone(b.s)).s.bag.ironbark,1)
})

test('tradeable keys round-trip in a real pack, but bound designs, starter potions and invalid inputs stay out',()=>{
  const {a}=fixture()
  for(const [item] of requestGoods()){
    assert.ok(exchange.move(a.s,{item,qty:1}),item)
    assert.equal(exchange.pack(a.s)[item],1,item)
    assert.ok(exchange.move(a.s,{item,qty:-1}),item)
  }
  assert.ok(requestGoods('plumwood sabre').some(([item])=>item==='pack:gear:0'))
  for(const item of ['pack:potion','pack:gear:3360','pack:gear:7217','pack:gear:00','pack:coin','pack:__proto__','wood','constructor',null]){
    assert.equal(a.act('consign',{item,qty:1}).exchangeDelta,undefined)
  }
  a.s.bag.ironbark=1002
  for(const qty of [-1,0,0.5,'1',1000])assert.equal(a.act('consign',{item:'pack:ironbark',qty}).exchangeDelta,undefined)
  assert.equal(a.s.bag.ironbark,1002)
  assert.equal(a.s.bag.potion,2)
  a.act('travel',{zone:'raid'})
  assert.equal(a.act('consign',{item:'pack:ironbark',qty:1}).exchangeDelta,undefined)
})

test('gear auctions reserve only unworn copies and credit purchases after backpack space opens',()=>{
  const f=fixture(),{a,b}=f,item='pack:gear:0'
  a.s.armory.owned.push({id:0,count:2})
  a.s.armory.equipped.sword=0
  f.world.plots[1]=3
  f.world.people[a.id].bag.coin=2
  f.world.people[b.id].bag.coin=9
  assert.equal(a.act('consign',{item,qty:2}).exchangeDelta,undefined)
  assert.equal(a.act('consign',{item,qty:1}).me.bag[item],1)
  assert.equal(a.s.armory.owned[0].count,1)
  const order=a.act('auction',{buyer:null,item,qty:1,want:'coin',price:4}).orders[0].id
  b.act('bid',{order,amount:7})
  f.restart()
  f.advance(600001)
  assert.equal(a.send().me.bag.coin,7)
  assert.equal(b.send().sales[0].item,item)
  for(const [key] of requestGoods()){
    if(stacks(b.s).length===capacity(b.s))break
    exchange.move(b.s,{item:key,qty:1})
  }
  assert.equal(b.act('collect',{item,qty:1}).exchangeDelta,undefined)
  assert.equal(b.send().me.bag[item],1)
  b.act('consign',{item:'pack:wood',qty:1})
  assert.deepEqual(b.act('collect',{item,qty:1}).exchangeDelta,{item,qty:1})
  assert.deepEqual(new Game(structuredClone(b.s)).s.armory.owned,[{id:0,count:1}])
  f.restart()
  assert.equal(b.send().me.bag[item],undefined)
})

test('guild bank keeps a private ledger, rewards two contributors and restricts grants to members',()=>{
  const f=fixture(),{a,b,c}=f,item='pack:ironOre'
  const group=a.act('found',{name:'Star guild'}).me.guild
  a.act('invite',{to:b.id})
  b.act('joinGuild',{group})
  for(const member of [a,b]){
    member.s.workshop.ironOre=1
    member.act('consign',{item,qty:1})
    member.act('guildDeposit',{item,qty:1})
  }
  f.restart()
  assert.equal(a.send().me.max,90)
  assert.equal(c.send().guilds[0].vault,undefined)
  assert.equal(b.act('guildGrant',{item,qty:1,to:b.id}).me.bag[item],undefined)
  assert.equal(a.act('guildGrant',{item,qty:1,to:c.id}).guilds[0].vault[item],2)
  assert.equal(a.act('guildGrant',{item,qty:1,to:b.id}).guilds[0].ledger[0].qty,-1)
  b.act('collect',{item,qty:1})
  assert.equal(b.s.workshop.ironOre,1)
  assert.equal(b.act('leaveGuild').me.max,80)
  assert.equal(a.act('leaveGuild').me.guild,group)
  a.act('guildGrant',{to:a.id,item,qty:1})
  assert.equal(a.act('leaveGuild').me.guild,null)
  f.restart()
})

test('official Quay resources deplete for all visitors and return together',()=>{
  const f=fixture(),{a,b}=f,item='wood'
  const move=a.send().resources.find(r=>r.item===item)
  for(let i=0;i<30;i++){
    f.advance(150)
    a.send({move})
    b.send({move})
  }
  const result=a.act('gather',{item})
  assert.equal(result.me.bag.wood,1)
  assert.equal(b.act('gather',{item}).me.bag.wood,0)
  f.restart()
  assert.equal(b.send().me.ready.wood,result.me.ready.wood)
  assert.equal(move.delay,120000)
  for(let elapsed=0;elapsed<move.delay-1;elapsed+=150){
    f.advance(Math.min(150,move.delay-1-elapsed))
    b.send({move})
  }
  assert.equal(b.act('gather',{item}).me.bag.wood,0)
  f.advance(1)
  assert.equal(b.act('gather',{item}).me.bag.wood,1)
})

// Exercise the actual world sessions, campaign host and checkpoint writes.
// These RPCs do not require the browser input handlers or a release build.
async function preparedStore(barter=false){
  const store=memoryStore([1])
  const owner='fixture'
  await store.acquire(1,owner)
  const a=await store.join(1,owner,'a','ari','Ari')
  const b=await store.join(1,owner,'b','bran','Bran')
  const data=new Game(a.campaign).s
  data.bag.ironbark=4
  await store.saveCampaign('a',data)
  if(barter){
    const buyer=new Game(b.campaign).s
    buyer.bag.manaPotion=3
    await store.saveCampaign('b',buyer)
  }
  let state
  const host=createFrontier({seed:413,records:new Map([[a.id,a],[b.id,b]]),hidden:()=>false,onSave:s=>{state=s}})
  host.handle(a,{})
  host.handle(b,{})
  state.plots[1]=3
  state.people[a.id].bag.coin=2
  state.people[b.id].bag.coin=12
  await store.checkpoint(1,owner,state,[])
  await store.release(1,owner)
  return store
}
const boot=(store,onFault=assert.fail)=>hostWorlds({store,ids:[1],onFault,
  engine:{template:'<html><body></body></html>',engine:(_, {state})=>({game:new Game(state)})}})

test('two official field pilots barter from backpacks, restart, and replay without entering the Quay',async()=>{
  const store=await preparedStore(true),item='pack:ironbark',want='pack:manaPotion'
  let host=await boot(store)
  const join=name=>host.worlds.get(1).join(name.toLowerCase(),name)
  const trade=(seat,command)=>seat.rpc({op:'exchange',command})
  try{
    let a=await join('Ari'),b=await join('Bran')
    const buyer=(await trade(b)).id
    assert.ok((await trade(a)).players.some(p=>p.id===buyer))
    const offer={kind:'list',sequence:1,buyer,item,qty:3,want,price:2,fromPack:true,packQty:3}
    const sent=await trade(a,offer)
    assert.deepEqual(sent.exchangeDelta,{item,qty:-3})
    const privateView=await b.rpc({op:'exchange',tradeTarget:sent.id})
    assert.deepEqual(privateView.players,[{id:sent.id,name:'Ari'}])
    assert.deepEqual(privateView.sales,[])
    assert.equal(privateView.orders[0].id,sent.orders[0].id)
    const accept={kind:'take',sequence:1,order:sent.orders[0].id,fromPack:true,packQty:2}
    assert.deepEqual((await trade(b,accept)).exchangeDelta,{item:want,qty:-2})
    await Promise.all([a.leave(),b.leave()])
    await host.close()
    host=await boot(store)
    a=await join('Ari')
    b=await join('Bran')
    assert.equal(a.welcome.campaign.bag.ironbark,1)
    assert.equal(b.welcome.campaign.bag.manaPotion,1)
    assert.equal((await trade(a,offer)).me.bag[want],2)
    assert.equal((await trade(b,accept)).me.bag[item],3)
    assert.deepEqual((await trade(b)).orders,[])
    await Promise.all([a.leave(),b.leave()])
  }finally{await host.close()}
})

for(const op of ['frontier','exchange'])test(op+' · official sessions commit each backpack transfer with escrow and preserve an offline seller’s proceeds',async()=>{
  const store=await preparedStore(),item='pack:ironbark'
  let host=await boot(store)
  const join=name=>host.worlds.get(1).join(name.toLowerCase(),name)
  const trade=(seat,command)=>seat.rpc({op,trade:op==='frontier',command})
  try{
    const seller=await join('Ari')
    const consign={kind:'consign',sequence:1,item,qty:3}
    assert.deepEqual((await trade(seller,consign)).pack,{[item]:1})
    const listing=await trade(seller,{kind:'list',sequence:2,buyer:null,item,qty:3,want:'coin',price:9})
    assert.equal(listing.me.bag.coin,0)
    await seller.leave()
    await host.close()
    host=await boot(store)
    const buyer=await join('Bran')
    assert.equal((await trade(buyer,{kind:'take',sequence:1,order:listing.orders[0].id})).me.bag.coin,3)
    const collect={kind:'collect',sequence:2,item,qty:3}
    assert.deepEqual((await trade(buyer,collect)).pack,{[item]:3})
    await buyer.leave()
    await host.close()
    host=await boot(store)
    const a=await join('Ari'),b=await join('Bran')
    assert.equal(a.welcome.campaign.bag.ironbark,1)
    assert.equal(b.welcome.campaign.bag.ironbark,3)
    assert.equal((await trade(a,consign)).me.bag.coin,9)
    assert.equal((await trade(b,collect)).exchangeDelta,undefined)
    assert.deepEqual((await trade(b)).pack,{[item]:3})
    await Promise.all([a.leave(),b.leave()])
  }finally{await host.close()}
})

for(const kind of ['consign','list'])test('a rejected '+kind+' checkpoint leaves both inventories intact on reconnect',async()=>{
  const store=await preparedStore(),item='pack:ironbark'
  let failures=0
  let host=await boot(store,()=>{failures++})
  const save=store.checkpoint
  store.checkpoint=async(...args)=>{
    if(args[4]?.length)throw Error('Failed atomic save')
    return save(...args)
  }
  try{
    const a=await host.worlds.get(1).join('ari','Ari')
    const b=kind==='list'?await host.worlds.get(1).join('bran','Bran'):null
    const terms=b?{buyer:(await b.rpc({op:'exchange'})).id,want:'coin',price:5,fromPack:true,packQty:3}:{}
    await assert.rejects(a.rpc({op:b?'exchange':'frontier',command:{kind,item,qty:3,sequence:1,...terms}}),/Failed atomic save/)
    assert.equal(failures,1)
    await a.leave()
    await b?.leave()
    await host.close()
    store.checkpoint=save
    host=await boot(store)
    const again=await host.worlds.get(1).join('ari','Ari')
    const result=await again.rpc({op:'frontier',trade:true})
    assert.equal(result.pack[item],4)
    assert.equal(result.me.bag[item],undefined)
    assert.deepEqual(result.orders,[])
    await again.leave()
  }finally{await host.close()}
})
