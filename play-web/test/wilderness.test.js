import assert from 'node:assert/strict'
import test from 'node:test'
import { createFrontier } from '../frontier.js'
import {wildApproach,wildRules} from '../public/wilderness.js'

function simulation() {
  let time=10000, host, saved, blocked=false
  const records=new Map(['Rye','Hazel','Bramble'].map((name,i)=>{
    const id=String(i+1).repeat(32)
    return [id,{id,name}]
  }))
  const restart=(edit=()=>{})=>{
    host?.save()
    edit(saved)
    host=createFrontier({seed:413,records,hidden:()=>blocked,now:()=>time,
      initialState:structuredClone(saved),onSave:s=>{saved=structuredClone(s)}})
  }
  restart()
  const pilots=[...records.values()].map(user=>{
    let sequence=0
    const send=(input={})=>{
      const state=structuredClone(host.handle(user,input))
      if(state.me)sequence=state.me.sequence
      return state
    }
    const act=(kind,params={})=>send({command:{kind,sequence:sequence+1,...params}})
    const visit=(zone='wilderness')=>act('travel',{zone,optIn:true})
    const fire=pilot=>send({attack:true,target:pilot.id})
    const move=(x,y=220)=>send({move:{x,y}})
    return {id:user.id,send,act,visit,fire,move}
  })
  const [a,b,c]=pilots
  const tick=(ms=150)=>{time+=ms;return a.send()}
  const step=ms=>{for(let i=0;i<ms;i+=150)tick(Math.min(150,ms-i))}
  return {a,b,c,restart,tick,step,advance:ms=>time+=ms,block:()=>blocked=true}
}

test('Wilderness requires opt-in, a specific visible rival and range. Both ends of a shot must leave the bank.',()=>{
  const {a,b,c,step,tick,block}=simulation()
  assert.equal(a.act('travel',{zone:'wilderness'}).zone,'village')
  for(const p of [a,b,c])assert.equal(p.visit().zone,'wilderness')
  b.move(310);step(700)
  a.fire(b);tick()
  assert.equal(b.send().me.hp,80)
  b.fire(a);tick()
  assert.equal(a.send().me.hp,80)
  assert.equal(b.send().me.skullUntil,undefined)
  a.move(100);step(1500)
  a.fire(b);tick()
  assert.equal(b.send().me.hp,80)
  a.move(318);c.move(327);step(2300)
  a.send({attack:true});tick()
  a.fire(a);tick()
  a.fire({id:'missing'});tick()
  assert.equal(b.send().me.hp,80)
  assert.equal(a.send().me.skullUntil,undefined)
  a.fire(c);const hit=tick()
  assert.equal(b.send().me.hp,80)
  assert.equal(c.send().me.hp,71)
  assert.equal(hit.me.skullUntil,hit.t+3600000)
  assert.equal(hit.players.find(p=>p.id===a.id).skulled,true)
  assert.equal(c.send().me.skullUntil,undefined)
  a.fire(c);tick(599)
  assert.equal(c.send().me.hp,71)
  a.fire(c);const renewed=tick(1)
  assert.equal(c.send().me.hp,62)
  assert.equal(renewed.me.skullUntil,renewed.t+3600000)
  block();a.fire(c);tick(600)
  assert.equal(c.send().me.hp,62)
})

test('city guards scale with Frontier level and cannot hit inside the bank. The skull persists for one real hour.',()=>{
  const {a,b,restart,tick,step,advance}=simulation()
  a.visit();b.visit();a.move(315);b.move(335);step(900)
  a.fire(b);const hit=tick()
  a.send({exit:true})
  restart(world=>{world.people[a.id].level=10})
  const rejoined=a.send({skullUntil:0,strikeReady:0,hp:500})
  assert.equal(rejoined.me.skullUntil,hit.me.skullUntil)
  assert.equal(rejoined.me.strikeReady,hit.me.strikeReady)
  assert.equal(rejoined.watch.damage,54)
  assert.equal(b.send().watch.damage,27)
  assert.equal(rejoined.me.hp,125)
  step(1900)
  assert.equal(a.send().me.hp,125)
  a.move(335,186);step(1000)
  assert.ok(a.send().me.guardReady>a.send().t)
  a.move(249,186);step(1800)
  assert.equal(a.send().me.hp,125)
  a.move(335,186);step(900)
  assert.equal(a.send().me.hp,71)
  const ready=a.send().me.guardReady
  restart()
  assert.equal(a.send().me.guardReady,ready)
  advance(hit.me.skullUntil-a.send().t)
  assert.equal(a.send().players[0].skulled,false)
  a.move(335,186);step(2700)
  assert.equal(a.send().me.hp,125)
})

test('vault transfers require bank proximity and survive reconnects without duplicating stacks',()=>{
  const {a,b,step,restart}=simulation()
  a.move(65,159);step(2100)
  assert.equal(a.act('gather',{item:'wood'}).me.bag.wood,1)
  assert.equal(a.act('deposit',{item:'wood'}).me.bag.wood,1)
  a.move(249,186);step(2100)
  const deposited=a.act('deposit',{item:'wood',qty:9000})
  assert.equal(deposited.me.vault.wood,1)
  assert.equal(deposited.me.bag.wood,0)
  assert.equal(a.act('deposit',{item:'wood'}).me.vault.wood,1)
  restart()
  assert.equal(b.send().me.vault,undefined)
  a.visit()
  assert.equal(a.act('withdraw',{item:'wood'}).me.bag.wood,1)
  assert.equal(a.act('withdraw',{item:'wood'}).me.vault.wood,0)
  assert.equal(a.act('deposit',{item:'constructor'}).me.bag.wood,1)
  a.move(330);step(1100)
  assert.equal(a.act('deposit',{item:'wood'}).me.bag.wood,1)
})

test('Wilderness kills are unranked, never retarget, and return the victim to safety',()=>{
  const {a,b,c,step,tick}=simulation()
  a.visit();b.visit();c.visit()
  a.move(320);b.move(340);c.move(313);step(1000)
  for(let i=0;i<11;i++){a.fire(b);tick(600);b.send();c.send()}
  assert.equal(a.send().me.wins,0)
  assert.equal(c.send().me.hp,80)
  assert.equal(b.send().zone,'village')
  assert.equal(b.send().me.defeats,1)
  assert.equal(b.send().players.find(p=>p.id===b.id).safe,true)
  assert.equal(b.visit().zone,'village')
})

test('Wilderness defeat takes 10% of loose crowns or 25% while marked, once per death',()=>{
  for(const marked of [false,true]){
    const {a,b,tick,step,restart}=simulation()
    a.send();b.send()
    restart(world=>{world.people[b.id].bag.coin=100})
    a.visit();b.visit();a.move(318);b.move(327);step(2300)
    if(marked){b.fire(a);tick(600)}
    for(let i=0;i<11;i++){a.fire(b);tick(600);b.send()}
    assert.equal(b.send().me.defeats,1)
    assert.equal(b.send().me.bag.coin,marked?75:90)
    restart()
    assert.equal(b.send().me.bag.coin,marked?75:90)
  }
})

test('quick shots use the same cooldown and mark both initiator and voluntary retaliation',()=>{
  const {a,b,c,step,advance}=simulation()
  for(const p of [a,b,c])p.visit()
  a.move(320);b.move(350);c.move(330);step(1100)
  const shoot=(p,q)=>p.send({attack:true,target:q.id,quickStrike:true})
  const first=shoot(a,b)
  assert.equal(first.players.find(o=>o.id===b.id).hp,71)
  assert.equal(first.me.skullUntil,first.t+3600000)
  assert.equal(b.send().players.find(o=>o.attacker).id,a.id)
  assert.ok(!c.send().players.some(o=>o.attacker))
  assert.equal(b.send().me.skullUntil,undefined)
  assert.equal(a.send().me.hp,80)
  shoot(a,b)
  assert.equal(b.send().me.hp,71)
  advance(600)
  a.send({attack:false})
  assert.equal(b.send().me.hp,71)
  const reply=shoot(b,a)
  assert.equal(reply.me.skullUntil,reply.t+3600000)
  assert.equal(a.send().me.hp,71)
  b.move(249);step(1150)
  assert.ok(!a.send().players.some(o=>o.attacker))
  assert.ok(!b.send().players.some(o=>o.attacker))
  shoot(a,b);shoot(b,a)
  assert.equal(b.send().me.hp,71)
  assert.equal(a.send().me.hp,71)
  assert.equal(a.visit('village').players.find(p=>p.id===a.id).safe,true)
})

test('Wilderness approach stops within reach and never steers through a protected bank',()=>{
  const {a,b,step}=simulation()
  a.visit();b.visit()
  a.move(70);b.move(422);step(2100)
  const state=a.send(),[me,peer]=state.players
  assert.equal(wildApproach(state,me,peer),undefined)
  assert.equal(wildApproach(state,me,{...peer,safe:true}),undefined)
  const other={...peer,y:55}
  const destination=wildApproach(state,me,other)
  assert.ok(Math.hypot(destination.x-other.x,destination.y-other.y)<state.wildReach)
  assert.equal(wildApproach(state,{...me,...destination},other),undefined)
  state.me.bag.coin=113
  assert.match(wildRules(state),/retaliation.*10%.*\(11\).*25%.*\(28\)/)
  assert.match(wildRules({...state,mode:'pvp'}),/including at banks/)
})
