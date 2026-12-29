import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {regalia,regaliaGear} from '../public/regalia.js'
import {counterStyle} from '../public/counterplay.js'
import {storyEnemy,windUp} from '../public/bosses.js'
import {tickGuardian} from '../public/guardian-ai.js'
import {weaknessOf} from '../public/adventure.js'
import {applyDamage} from '../public/delves.js'
import {fair,holdFair,buyHamper,termLength,hamperCost} from '../public/calendar.js'
import {roam} from '../public/town.js'
import {weather} from '../public/climate.js'

function encounter(){
  const game=new Game(newGame(413,false)),e=storyEnemy('maw','worker',0,0,'road')
  game.zone.objects=[e]
  Object.assign(game.s,{x:10,y:0})
  game.specialCD=4
  game.hurt=0
  windUp(game,e)
  return [game,e]
}
function roll(game,e,seconds=.2){
  e.warning.life=seconds
  game.dodge()
  e.warning.life=0
  game.time+=seconds
  tickGuardian(game,e,0)
}

test('a roll starting in danger refreshes one special and leaves gear and health intact',()=>{
  const [game,e]=encounter()
  const before=game.s.hp
  roll(game,e)
  assert.equal(game.specialCD,0)
  assert.equal(game.s.hp,before)
  assert.equal(game.counterUntil,game.time+3)
  assert.equal(game.counterFactor,1.4)
  game.s.adventure.stamina=0
  game.special()
  assert.ok(game.counterUntil)
  game.s.adventure.stamina=100
  game.special()
  assert.equal(game.counterUntil,0)
  assert.ok(game.specialCD>0)
  for(const [x,y,t] of [[10,0,.3],[110,90,.18]]){
    const [other,foe]=encounter()
    Object.assign(other.s,{x,y})
    roll(other,foe,t)
    assert.equal(other.specialCD,4)
    assert.ok(!other.counterUntil)
  }
})

test('counters recognize two pieces across tiers of a role, ignoring readied weapons',()=>{
  for(const style of ['mage','ranger','knight','gunner','space']){
    const [game,e]=encounter(),s=game.s
    const armor=regaliaGear.filter(item=>regalia[item.uniform].style===style)
    s.armory.equipped={helmet:armor[0].id,[armor[3].slot]:armor[3].id}
    assert.equal(counterStyle(s),undefined)
    s.armory.equipped.legs=armor[6].id
    assert.equal(counterStyle(s),style)
    s.adventure.mana=s.adventure.oxygen=0
    s.hp=10
    roll(game,e)
    if(style==='mage')assert.equal(s.adventure.mana,24)
    if(style==='ranger')assert.equal(game.dashCD,0)
    if(style==='knight')assert.ok(e.exposed>game.time)
    if(style==='gunner')assert.equal(game.counterFactor,1.7)
    if(style==='space')assert.ok(s.hp>10&&s.adventure.oxygen===10)
  }
})

test('guardians rotate their defensive affinity with damage, never skipping a throne seal',()=>{
  const [game,e]=encounter()
  game.hit(e,1,'sword')
  assert.equal(weaknessOf(game,e),'frost')
  e.seals=3
  applyDamage(game,e,e.max)
  assert.equal(e.stage,2)
  assert.equal(weaknessOf(game,e),'spark')
  e.seals=0
  applyDamage(game,e,e.hp-1)
  assert.equal(e.stage,3)
  assert.equal(weaknessOf(game,e),'fire')
  assert.equal(e.element,'fire')
})

test('a host accepts one local pledge per season and remembers it after reload',()=>{
  for(const choice of ['feast','watch']){
    const g=new Game(newGame(413)),s=g.s,event=fair(s)
    const {host}=event
    const key=Object.keys(event.pledge)[0]
    s.bag[key]=3
    assert.match(holdFair(g,choice),/Visit/)
    g.jump(host.i,host.j)
    s.bag[key]=0
    s.bag.raw1flower=10
    assert.match(holdFair(g,choice),/Bring/)
    s.bag[key]=3
    const food=host.v.food,health=host.health
    assert.equal(holdFair(g,choice),'')
    assert.equal(s.bag[key],0)
    assert.equal(s.bag.raw1flower,10)
    if(choice==='watch')assert.equal(host.health,health+10)
    else assert.equal(host.v.food,food+12)
    const restored=new Game(structuredClone(s))
    assert.equal(fair(restored.s).vote,choice)
    assert.match(holdFair(restored,choice),/already/)
    restored.s.minutes+=termLength
    assert.equal(fair(restored.s).vote,'')
    assert.notEqual(fair(restored.s).host.name,host.name)
  }
})

test('the traveling vendor checks proximity, price and the current season before charging',()=>{
  const game=new Game(newGame(413)),s=game.s,event=fair(s)
  const coach={caravan:true,x:s.x+65,y:s.y}
  game.zone.objects.push(coach)
  const balance=s.bag.coin,n=s.bag.potion
  assert.match(buyHamper(game,coach,0),/Catch/)
  coach.x=s.x
  assert.equal(buyHamper(game,coach,event.term),'')
  assert.equal(s.bag.coin,balance-hamperCost)
  assert.equal(s.bag.potion,n+2)
  assert.match(buyHamper(game,coach,0),/Sold/)
  assert.ok(fair(new Game(structuredClone(s)).s).sold)
  s.minutes+=termLength
  assert.match(buyHamper(game,coach,0),/Catch/)
  assert.ok(!fair(s).sold)
  assert.match(buyHamper(game,coach,1),/crowns/)
  assert.equal(s.bag.coin,balance-hamperCost)
})

test('a town prepares for the festival on the third afternoon but evacuates under threat',()=>{
  const g=new Game(newGame(413)),s=g.s,{host}=fair(s)
  g.jump(host.i,host.j)
  const worker=g.zone.objects.find(o=>o.resident&&!o.patrol&&o.resident!==4)
  assert.ok(worker)
  s.minutes=2*1440+14*60
  for(s.seed=1;s.seed<500&&weather(s)!=='clear';s.seed++){}
  roam(g,worker,.03)
  assert.equal(worker.activity,fair(s).activity)
  g.zone.alarm='defend'
  roam(g,worker,.03)
  assert.equal(worker.activity,'Sheltering')
})
