import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFrontier } from '../frontier.js'

function simulation(dir) {
  const people=['Nell','Wren','Jun'].map((name,i)=>({name,id:String(i+1).repeat(32),blocked:[]}))
  let clock=10000, host
  const records = new Map(people.map(p=>[p.id,p]))
  const restart = () => {host=createFrontier({dir,seed:413,now:()=>clock,records,
    hidden:(a,b)=>a.blocked.includes(b.id)||b.blocked.includes(a.id)})}
  restart()
  const actor = user => {
    let seq=0
    function send(data={}) {
      const reply=structuredClone(host.handle(user,data))
      if(reply.me)seq=reply.me.sequence
      return reply
    }
    const act=(kind,params={})=>send({command:{kind,sequence:seq+1,...params}})
    return {send,act,user,id:user.id,visit:zone=>act('travel',{zone,optIn:zone==='arena'})}
  }
  const [a,b,c]=people.map(actor)
  function step(ms,...tasks) {
    for(let i=0;i<ms;i+=150){
      clock+=Math.min(150,ms-i)
      tasks.forEach(fn=>fn())
    }
  }
  function gather(item,...pilots){
    const node=a.send().resources.find(o=>o.item===item)
    step(4600,...pilots.map(p=>()=>p.send({move:node})))
    for(const pilot of pilots)pilot.act('gather',{item})
  }
  function raid(...pilots){
    for(const p of pilots)p.visit('raid')
    const fight=(ms,x,y)=>step(ms,...pilots.map((p,i)=>()=>p.send({move:{x,y:y+10*i},attack:true})))
    fight(1200,185,134);fight(2600,215,145);fight(11000,308,125)
    for(const p of pilots)p.visit('village')
  }
  return {a,b,c,restart,step,gather,raid,advance:ms=>clock+=ms}
}

test('the host owns position, resources and skill levels even if a client supplies altered values',()=>{
  const {a,step}=simulation()
  const initial=a.send({hp:500,bag:{wood:1000},power:99,zone:'raid',x:65,y:159})
  assert.deepEqual(initial.me.bag,{wood:0,ore:0,coin:0,shard:0,tonic:0})
  assert.equal(initial.zone,'village')
  const request=a.act('gather',{item:'wood'})
  assert.equal(request.me.bag.wood,0)
  const move={move:{x:65,y:159}}
  const first=a.send(move)
  assert.equal(first.players[0].x,249)
  step(200,()=>a.send(move))
  assert.ok(a.send().players[0].x>220)
  step(2100,()=>a.send(move))
  assert.equal(a.act('gather',{item:'wood'}).me.bag.wood,2)
  assert.equal(a.act('gather',{item:'wood'}).me.bag.wood,2)
  assert.throws(()=>a.send({move:{x:Infinity,y:null}}),/waypoint/)
  assert.equal(a.act('upgrade').me.power,0)
})

test('co-op damage, boss warnings, loot for both contributors and delayed raid reset',()=>{
  const {a,b,step}=simulation()
  a.visit('raid');b.visit('raid')
  let warnings=0
  const attack=(pilot,x,y)=>()=>{
    const r=pilot.send({move:{x,y},attack:true})
    if(r.raid.foes.some(o=>o.warning))warnings++
  }
  step(1250,attack(a,182,117),attack(b,192,185))
  step(2600,attack(a,215,145),attack(b,215,165))
  step(11000,attack(a,308,125),attack(b,308,155))
  const one=a.send(),two=b.send()
  assert.ok(warnings)
  assert.deepEqual(one.raid.foes.map(o=>o.hp),[0,0,0])
  assert.equal(one.me.bag.coin,18)
  assert.equal(two.me.bag.coin,18)
  assert.ok(one.me.bag.shard>=1 && two.me.bag.shard>=1)
  assert.equal(one.me.payouts.boss,2)
  assert.ok(one.me.level>1)
  step(19000,a.send,b.send)
  assert.equal(a.send().raid.number,1)
  assert.equal(a.send().me.bag.coin,18)
})

test('escrow prevents duplicates, keeps private trades private and refunds declined or expired orders',()=>{
  const {a,b,c,advance,gather}=simulation()
  for(let i=0;i<2;i++){
    gather('ore',a,b,c)
    gather('wood',a,b,c)
    if(!i)advance(24000)
  }
  const price={item:'ore',qty:1,want:'wood',price:2,buyer:b.id}
  const create=a.act('list',price), offer=create.orders[0].id
  assert.equal(create.me.bag.ore,1)
  assert.deepEqual(c.send().orders,[])
  assert.equal(c.act('take',{order:offer}).me.bag.ore,2)
  assert.equal(a.act('list',{...price,sequence:create.me.sequence}).me.bag.ore,1)
  assert.equal(b.act('take',{order:offer}).me.bag.wood,2)
  assert.equal(b.act('take',{order:offer}).me.bag.ore,3)
  assert.equal(a.send().me.bag.wood,6)
  const second=a.act('list',price).orders[0].id
  b.act('cancel',{order:second})
  assert.equal(a.send().me.bag.ore,1)
  a.act('list',price)
  advance(86400001)
  assert.equal(a.send().me.bag.ore,1)
  assert.deepEqual(a.send().orders,[])
  assert.equal(a.act('list',{...price,qty:-10}).me.bag.ore,1)
  assert.equal(a.act('list',{...price,want:'constructor'}).orders.length,0)
})

test('one town, offline shop and sealed orders survive a host restart for the same seed',t=>{
  const dir=mkdtempSync(join(tmpdir(),'emberwake-frontier-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const {a,b,c,restart,gather,advance,raid}=simulation(dir)
  raid(a,b,c)
  gather('wood',a,b,c)
  gather('ore',a,b,c)
  advance(14000)
  gather('wood',a,b,c)
  const coins=[a,b,c].map(p=>p.send().me.bag.coin)
  for(const p of [a,b,c])p.act('build',{project:'market'})
  const goods=a.act('list',{item:'wood',qty:1,want:'coin',price:10,buyer:null})
  assert.equal(goods.projects[1].count,3)
  const order=goods.orders[0].id
  restart()
  assert.equal(b.act('take',{order}).me.bag.coin,coins[1]-12)
  assert.equal(c.act('take',{order}).me.bag.coin,coins[2]-2)
  const data=JSON.parse(readFileSync(join(dir,'frontier-413.json'),'utf8'))
  assert.equal(data.orders.length,0)
  assert.equal(data.people[a.id].bag.coin,coins[0]-2-2+10)
  assert.equal(data.people[b.id].bag.wood,2)
  assert.equal(data.plots[1],3)
  assert.equal(a.send().me.bag.wood,0)
})

test('guild invitations, alliances and voluntary combat decide a shared territory',()=>{
  const {a,b,c,step}=simulation()
  const north=a.act('found',{name:'Star Watch'}).me.guild
  const south=b.act('found',{name:'Tideguard'}).me.guild
  assert.equal(c.act('joinGuild',{group:north}).me.guild,null)
  a.act('invite',{to:c.id})
  assert.equal(c.act('joinGuild',{group:north}).me.guild,north)
  a.act('pact',{group:south})
  assert.ok(b.send().guilds.find(g=>g.id===north).incoming)
  b.act('pact',{group:north})
  assert.equal(c.act('travel',{zone:'arena'}).zone,'village')
  a.visit('arena'); b.visit('arena')
  const center={move:{x:250,y:119}}
  step(9800,()=>a.send({...center,attack:true}),()=>b.send(center),c.send)
  assert.equal(b.send().me.hp,80)
  assert.equal(a.send().owner,'Star Watch')
  b.visit('village');b.act('break',{group:north});b.visit('arena')
  step(5200,()=>a.send({attack:true}),()=>b.send(center),c.send)
  assert.equal(b.send().zone,'village')
  assert.equal(a.send().me.wins,1)
  assert.equal(b.send().me.defeats,1)
  assert.equal(c.send().me.defeats,0)
  assert.equal(b.send().me.bag.coin,0)
  b.send({exit:true})
  assert.equal(b.visit('arena').zone,'village')
})

test('three independent territories persist and transfer perks to allied guilds until the pact ends',t=>{
  const dir=mkdtempSync(join(tmpdir(),'emberwake-territory-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const {a,b,c,step,restart}=simulation(dir)
  const first=a.act('found',{name:'Star Watch'}).me.guild
  for(const p of [b,c]){
    p.send()
    a.act('invite',{to:p.id})
    p.act('joinGuild',{group:first})
  }
  const areas=a.send().territories
  assert.equal(areas.length,3)
  for(const p of [a,b,c])p.visit('arena')
  const hold=[a,b,c].map((p,i)=>()=>p.send({move:areas[i]}))
  step(5300,...hold)
  assert.ok(a.send().territories.every(p=>p.claim&&!p.owner))
  step(5500,...hold)
  assert.ok(a.send().territories.every(p=>p.allied&&p.owner==='Star Watch'))
  assert.equal(a.send().me.attack,12,'no territory damage bonus in PvP')
  restart()
  assert.equal(a.send().me.attack,15)
  assert.equal(a.send().me.tonic,55)
  c.act('leaveGuild')
  const second=c.act('found',{name:'Azure Way'}).me.guild
  assert.equal(c.send().me.tonic,40)
  c.act('pact',{group:first})
  a.act('pact',{group:second})
  assert.equal(c.send().me.attack,15)
  c.act('break',{group:first})
  assert.equal(c.send().me.attack,12)
  a.act('leaveGuild')
  b.act('leaveGuild')
  assert.ok(c.send().territories.every(p=>!p.owner))
})

test('a rival crossing the ring resets capture progress before the eight-second mark',()=>{
  const {a,b,step}=simulation()
  a.act('found',{name:'Star Watch'})
  a.visit('arena');b.visit('arena')
  const spring={move:a.send().territories[0]}
  step(6000,()=>a.send(spring),b.send)
  assert.ok(a.send().territories[0].claim)
  step(5500,()=>a.send(spring),()=>b.send(spring))
  const point=a.send().territories[0]
  assert.ok(!point.owner&&!point.claim)
})

test('blocked players disappear in both directions and unfilled trades return to the seller',()=>{
  const {a,b,gather}=simulation()
  gather('tonic',a,b)
  a.act('list',{item:'tonic',qty:1,want:'coin',price:2,buyer:b.id})
  b.user.blocked.push(a.id)
  assert.equal(b.send().players.length,1)
  assert.equal(a.send().players.length,1)
  assert.equal(a.send().me.bag.tonic,1)
  assert.equal(b.send().orders.length,0)
})

test('raid payouts are limited per pilot and repeated waves cannot farm crowns',()=>{
  const {a,b,c,advance,raid}=simulation()
  for(let i=0;i<5;i++){
    raid(a,b,c)
    advance(22000)
  }
  for(const p of [a,b,c]){
    const {me}=p.send()
    assert.equal(me.payouts.boss,0)
    assert.equal(me.payouts.minion,0)
    assert.equal(me.bag.coin,54)
    assert.ok(me.bag.shard<=6)
  }
  advance(600000)
  raid(a,b,c)
  assert.ok(a.send().me.bag.coin>54)
})

test('resources grow on the host clock and stay spent through reconnects',()=>{
  const {a,gather,advance}=simulation()
  gather('tonic',a)
  a.send({exit:true})
  gather('tonic',a)
  assert.equal(a.send().me.bag.tonic,1)
  advance(60000)
  gather('tonic',a)
  assert.equal(a.send().me.bag.tonic,2)
})
