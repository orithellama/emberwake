import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {eventSite,eventSchedule} from '../public/world-event.js'
import {surfaceReplica} from '../public/living.js'
import {campaignCheckpoint} from '../public/encounter.js'
import {overworld} from '../online/overworld.js'
import {community} from '../online/social.js'
import {exchange} from '../public/exchange-goods.js'
import {marketStats} from '../public/shared.js'
import {createFrontier} from '../frontier.js'

const game=()=>new Game(newGame(413))
test('scheduled guardians share damage and credit, stay cleared across restart and rotate',()=>{
  let now=910000
  const site=eventSite(413),events=[]
  const world=overworld(null,()=>now,text=>events.push(text))
  function arrive(id,w=world){
    const g=game()
    g.jump(site.i,site.j)
    const seat=w.seat({id,name:id},()=>true,(g,o)=>g.defeat(o,true))
    seat.before(g)
    return {seat,g,boss:g.zone.invasion}
  }
  const a=arrive('A'),b=arrive('B'),guest=arrive('C')
  assert.equal(a.boss.native.name,eventSchedule(now).name)
  a.g.hit(a.boss,20,'blade')
  a.seat.after(a.g)
  b.seat.before(b.g)
  assert.ok(a.boss.hp<a.boss.max)
  assert.equal(b.boss.hp,a.boss.hp)
  const client=game()
  client.jump(site.i,site.j)
  surfaceReplica().receive(client,b.seat.sync())
  assert.equal(client.zone.invasion.hp,b.boss.hp)
  const restoredGame=Game.resume(JSON.parse(JSON.stringify(campaignCheckpoint(b.g,true))))
  assert.equal(restoredGame.zone.invasion.hp,b.boss.hp)
  assert.equal(campaignCheckpoint(b.g).encounter?.actors.some(o=>o.id===b.boss.id)??false,false)
  b.g.hit(b.boss,10000,'blade')
  b.seat.after(b.g)
  assert.equal(a.g.s.kills,1)
  assert.equal(b.g.s.kills,1)
  assert.equal(guest.g.s.kills,0)
  assert.equal(events.length,1)
  assert.ok(world.cleared(413,site,1))
  const restored=overworld(world.snapshot(),()=>now)
  assert.ok(arrive('D',restored).boss.gone)
  now=1200000
  a.seat.before(a.g)
  assert.equal(a.g.zone.invasion,undefined)
  now=1800010
  a.seat.before(a.g)
  assert.notEqual(a.g.zone.invasion.id,a.boss.id)
  assert.equal(a.g.zone.invasion.hp,a.g.zone.invasion.max)
})

async function company(){
  const social=await community({links:async()=>[],relate:async()=>{}},1,new Map())
  const frontier={active:()=>false,cancelBetween(){}}
  const users=Array.from({length:9},(_,i)=>{
    const g=game(),id='Hero'+i
    const p={id,name:id,g,current:()=>g,changed(){this.saved=true}}
    p.act=(op,q,params)=>social.rpc(id,p,{op,target:q?.id,...params},frontier)
    social.enter(p,g.s)
    return p
  })
  return users
}

test('party membership, range, mana and recharge govern healing',async()=>{
  const users=await company(),[a,b]=users
  a.g.s.adventure.mana=24
  b.g.s.hp=1
  await assert.rejects(a.act('aid',b),{status:409})
  for(const q of users.slice(1,8)){
    await a.act('partyInvite',q)
    await q.act('partyJoin',a)
  }
  await assert.rejects(a.act('partyInvite',users[8]),{status:409})
  assert.equal(a.party.size,8)
  b.g.s.x+=200
  await assert.rejects(a.act('aid',b),{status:409})
  b.g.s.x-=200
  const heal=await a.act('aid',b)
  assert.equal(heal.hp,30)
  assert.equal(heal.trained,true)
  assert.equal(a.g.s.adventure.mana,12)
  assert.equal(b.g.s.hp,31)
  assert.ok(a.saved&&b.saved)
  await assert.rejects(a.act('aid',b),{status:409})
})

test('tours require an open house and mutual friendship, and keep estate inventory private',async()=>{
  const [a,b,c]=await company()
  await a.act('request',b)
  await b.act('accept',a)
  a.g.s.estates={0:{name:'Oak Hill',i:100,j:80,plots:[{kind:'house',x:20,y:4,stock:200}]}}
  await assert.rejects(b.act('visit',a),{status:403})
  await a.act('doors',null,{open:true})
  await assert.rejects(c.act('visit',a),{status:403})
  await a.act('visit',a)
  const result=await b.act('visit',a)
  assert.equal(result.guests.length,2)
  assert.deepEqual(result.town,{name:'Oak Hill',r:0,plots:[{kind:'house',x:20,y:4}]})
  await a.act('doors',null,{open:false})
  await assert.rejects(b.act('visit',a),{status:403})
})

function market(){
  let host,world,t=5000
  const actors=Array.from({length:9},(_,j)=>({id:'Hero'+j,name:'Hero'+j}))
  const records=new Map(actors.map(p=>[p.id,p]))
  function restart(){
    host=createFrontier({seed:413,records,hidden:()=>false,online:()=>true,now:()=>t,
      onSave:s=>{world=s},initialState:structuredClone(world),exchange})
  }
  restart()
  for(const p of actors){
    const s=p.s=game().s
    host.courier(p.id,s)
    let sequence=0
    const send=(op,kind,fields)=>structuredClone(host.handle(p,{op,
      command:kind&&{kind,...fields,sequence:++sequence}},s))
    p.trade=(...args)=>send('exchange',...args)
    p.act=(...args)=>send('frontier',...args)
    p.input=body=>structuredClone(host.handle(p,body,s))
    p.board=()=>host.board(p.id,t,p.party)
    p.active=()=>host.active(p.id)
  }
  host.save()
  for(const p of Object.values(world.people)){p.bag.coin=300;p.bag.tonic=2;p.expeditions=1;p.deepest=1}
  restart()
  return {actors,get world(){return world},restart,advance:ms=>{t+=ms}}
}

test('remote shops use public escrow and charge fees once, with chart data after restart',()=>{
  const {actors:[a,b],restart}=market()
  const item='pack:ironbark'
  a.s.bag.ironbark=3
  a.trade('shop',{name:'The Brick'})
  a.trade('consign',{item,qty:3})
  const lot=a.trade('list',{buyer:null,item,qty:3,want:'coin',price:60})
  assert.equal(lot.me.bag.coin,298)
  assert.equal(a.active(),false)
  assert.equal(a.s.bag.ironbark,0)
  restart()
  const order=b.trade().orders[0]
  assert.equal(order.shop,'The Brick')
  assert.equal(marketStats(b.trade(),item).ask,20)
  assert.equal(b.trade('take',{order:order.id}).me.bag.coin,240)
  b.trade('collect',{item,qty:3})
  restart()
  assert.equal(a.trade().me.bag.coin,355)
  assert.equal(b.s.bag.ironbark,3)
  assert.deepEqual(marketStats(a.trade(),item),{supply:0,demand:0,ask:null,bid:null,prices:[20]})
  assert.equal(a.trade('travel',{zone:'eclipse'}).notice,'Choose an exchange action.')
})

test('the weekly raid tournament settles only once and carries earned titles forward',()=>{
  const {actors:[a],world,advance,restart}=market()
  world.people[a.id].cup=7
  restart()
  assert.equal(a.board().standings[0].score,7)
  advance(7*86400000)
  assert.equal(a.board().titles,1)
  assert.equal(a.board().score,0)
  assert.equal(a.trade().me.bag.coin,325)
  restart()
  assert.equal(a.board().titles,1)
  assert.equal(a.trade().me.bag.coin,325)
})

test('eight raiders enter the same instance, and tonics can reach only a party member there',()=>{
  const f=market(),[a,b,...rest]=f.actors,outsider=rest.at(-1)
  const party=new Set(f.actors.slice(0,8))
  for(const p of party)p.party=party
  for(const p of f.actors)p.act('travel',{zone:'eclipse'})
  assert.equal(a.act().players.length,8)
  assert.equal(outsider.act().players.length,1)
  f.world.people[b.id].hp=20
  assert.equal(outsider.act('aid',{to:b.id}).me.bag.tonic,2)
  assert.equal(a.act('aid',{to:b.id}).me.bag.tonic,1)
  assert.equal(b.act().me.hp,60)
})

test('guild banners require a built hall and its leader and persist with the guild',()=>{
  const f=market(),[a,b]=f.actors
  const group=a.act('found',{name:'Lantern Guard'}).me.guild
  assert.equal(a.act('banner',{banner:3}).guilds[0].banner,0)
  Object.assign(f.world.people[a.id].bag,{wood:6,ore:3})
  a.act('hall')
  b.act()
  a.act('invite',{to:b.id})
  assert.equal(b.act('joinGuild',{group}).me.guild,group)
  assert.equal(a.act('banner',{banner:3}).guilds[0].banner,3)
  assert.equal(b.act('banner',{banner:1}).guilds[0].banner,3)
  f.restart()
  assert.equal(b.act().guilds[0].banner,3)
})

test('wanted posters track active skulls and pay a nonparty hunter once',()=>{
  const f=market(),[a,b]=f.actors
  for(const p of [a,b]){
    p.act('travel',{zone:'wilderness',optIn:true})
    p.input({move:{x:320,y:220}})
  }
  for(let i=0;i<8;i++){f.advance(120);a.act();b.act()}
  b.input({attack:true,target:a.id})
  f.advance(100);a.act()
  assert.equal(a.board().wanted[0].name,b.name)
  a.party=b.party=new Set([a,b])
  assert.equal(a.board().wanted.length,0)
  delete a.party
  delete b.party
  f.world.people[b.id].hp=1
  a.input({attack:true,target:b.id})
  f.advance(100)
  const win=a.act()
  assert.equal(win.me.bag.coin,312)
  assert.equal(win.me.bounties,1)
  assert.equal(b.act().zone,'village')
  f.advance(5000)
  b.act('travel',{zone:'wilderness',optIn:true})
  assert.equal(a.board().wanted.length,0)
})
