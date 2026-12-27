import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {nightState,updateNight,crawlerHP} from '../public/night.js'
import {steer,crawlerAttack} from '../public/enemies.js'
import {guard} from '../public/adventure.js'
import {W,monsterHP} from '../public/world.js'

function wilderness(){
  const g=new Game(newGame(10))
  g.jump(-4,-4)
  g.s.minutes=1320
  g.zone.objects=[]
  assert.equal(nightState(g).safe,false)
  return g
}
const hunters=g=>g.zone.objects.filter(o=>o.nightborn&&!o.gone)
test('sunset, midnight and dawn follow the simulated clock and respect shelters',()=>{
  const g=wilderness()
  for(const [minutes,opacity,safe] of [[720,0,true],[1080,0,true],[1140,.5,true],[1200,1,false],[1440,1,false],[1740,1,true],[1770,.5,true],[1800,0,true]]){
    g.s.minutes=minutes
    const n=nightState(g)
    assert.equal(n.darkness,opacity)
    assert.equal(n.safe,safe)
  }
  g.s.minutes=20
  for(const site of [[0,0],g.goals.city,g.goals.village,[-4,-4,0,20,'cabin'],[-4,-4,0,0,'moon']]){
    g.jump(...site)
    assert.equal(nightState(g).safe,true)
  }
})
test('light fades with distance and reaches into the neighboring region',()=>{
  const g=wilderness()
  g.zone.objects.push({kind:'fire',x:0,y:0})
  g.s.x=72
  assert.equal(nightState(g).safe,true)
  const before=nightState(g).darkness
  g.s.x=105
  const halfway=nightState(g)
  assert.ok(!halfway.safe&&halfway.darkness>before&&halfway.darkness<1)
  g.s.x=185
  assert.equal(nightState(g).darkness,1)
  g.at(-3,-4).objects.push({kind:'fire',x:16-W/2,y:0})
  g.s.x=W/2-9
  assert.equal(nightState(g).distance,25)
  assert.ok(nightState(g).safe)
})
test('timed hunters cap at three, disappear at dawn or by fire and never enter the save',()=>{
  const g=wilderness()
  updateNight(g,11)
  assert.equal(hunters(g).length,0)
  updateNight(g,1)
  assert.equal(hunters(g).length,1)
  updateNight(g,13)
  assert.equal(hunters(g).length,1)
  updateNight(g,1)
  updateNight(g,14)
  updateNight(g,14)
  assert.equal(hunters(g).length,3)
  const e=hunters(g)[0]
  assert.equal(e.hp,monsterHP('demon',g.s.r))
  assert.equal(e.max,e.hp)
  g.hit(e,e.hp,'sword')
  assert.equal(g.s.changes[e.id],undefined)
  const ordinary={kind:'demon',x:0,y:50}
  g.zone.objects.push(ordinary)
  g.s.bag.wood=2
  g.hot(5)
  assert.equal(hunters(g).length,0)
  assert.ok(g.zone.objects.includes(ordinary))
  assert.equal(g.s.bag.wood,0)
  assert.ok(nightState(new Game(JSON.parse(JSON.stringify(g.s)))).safe)
  g.s.x=151
  updateNight(g,12)
  assert.equal(hunters(g).length,1)
  g.s.minutes=300
  updateNight(g,.1)
  assert.equal(hunters(g).length,0)
})

function duel(){
  const g=wilderness()
  for(const dt of [12,14,14])updateNight(g,dt)
  const e=hunters(g).find(o=>o.crawler)
  assert.ok(e)
  g.zone.objects=[e]
  g.hurt=0
  Object.assign(e,{x:g.s.x+8,y:g.s.y,ready:0})
  return {g,e}
}

test('a crawler still hunts after two demon kills and awards its elite XP once',()=>{
  const g=wilderness()
  for(const dt of [12,14]){
    updateNight(g,dt)
    const [hunter]=hunters(g)
    assert.equal(hunter.crawler,false)
    g.hit(hunter,999,'sword')
  }
  updateNight(g,14)
  const [e]=hunters(g),before=structuredClone(g.s)
  assert.ok(e.crawler)
  assert.equal(e.max,crawlerHP(g.s.r,g.s.level))
  assert.ok(e.hp>=220)
  g.hit(e,999,'sword');g.hit(e,999,'sword')
  assert.equal(g.s.skill.combat-before.skill.combat,65)
  assert.equal(g.s.professions.hunting-before.professions.hunting,25)
  assert.equal(g.s.kills-before.kills,1)
  assert.equal(g.s.changes[e.id],undefined)
})

test('a blood moon brings the crawler on the second spawn and caps it at one',()=>{
  const g=wilderness()
  g.s.level=7;g.s.minutes=1440*3+1200
  updateNight(g,8);updateNight(g,9)
  const e=hunters(g)[1]
  assert.ok(e.crawler&&e.blood)
  assert.equal(e.hp,crawlerHP(g.s.r,7)+16)
  for(let i=0;i<3;i++)updateNight(g,9)
  assert.equal(hunters(g).length,5)
  assert.equal(hunters(g).filter(o=>o.crawler).length,1)
})

test('crawler contact is harmless until a single heavy impact, with a new random delay per slam',()=>{
  const {g,e}=duel(),hp=g.s.hp
  g.tick(.01);g.tick(1)
  assert.equal(e.state,'windup')
  assert.equal(g.s.hp,hp)
  g.tick(.11)
  assert.equal(g.s.hp,hp-crawlerAttack.damage)
  g.tick(1.2)
  assert.equal(g.s.hp,hp-crawlerAttack.damage)
  const pauses=new Set()
  for(let i=0;i<6;i++){
    const rest=e.until-e.recovery
    assert.ok(rest>=crawlerAttack.minRest&&rest<=crawlerAttack.maxRest)
    pauses.add(rest.toFixed(2))
    g.time=e.until
    assert.equal(steer(g,e,.01),false)
    assert.equal(e.state,'windup')
    const y=g.s.y
    g.s.y+=crawlerAttack.radius+1
    g.time=e.until
    assert.equal(steer(g,e,.01),false,'stepping outside the original circle avoids the hit')
    g.s.y=y
  }
  assert.ok(pauses.size>1)
})

test('a last-second dodge or parry avoids the slam and fire or dawn cancels it',()=>{
  for(const escape of ['dodge','parry','fire','dawn']){
    const {g,e}=duel(),hp=g.s.hp
    g.tick(.01);g.tick(1)
    g.face=[1,0]
    if(escape==='dodge')g.dodge()
    if(escape==='parry')assert.ok(guard(g))
    if(escape==='fire')g.zone.objects.push({kind:'fire',x:g.s.x,y:g.s.y})
    if(escape==='dawn')g.s.minutes=300
    g.tick(.11)
    assert.equal(g.s.hp,hp,escape)
    if(escape==='parry')assert.ok(e.stunned>0)
    if(escape==='fire'||escape==='dawn')assert.equal(hunters(g).length,0)
  }
})

test('a pursuing crawler keeps its recovery time across a wilderness seam',()=>{
  const {g,e}=duel(),next=g.at(-3,-4)
  next.objects=[]
  g.s.x=W/2-1;e.x=W/2-10
  g.tick(.02);g.tick(1.12)
  const ready=e.ready
  g.move(W/2+1,0)
  assert.ok(next.objects.includes(e))
  assert.equal(e.ready,ready)
  g.tick(.5)
  assert.equal(e.state,'wait')
})
