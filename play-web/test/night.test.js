import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {nightState,updateNight,crawlerHP,hunterStats,nightRules,hellBeastSpawn} from '../public/night.js'
import {steer,crawlerAttack,nightDemonAttack,hellBeastAttack,moves} from '../public/enemies.js'
import {enemyFX} from '../public/art/battle.js'
import {campaignCheckpoint,predictionCheck} from '../public/encounter.js'
import {population} from '../public/living.js'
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
  assert.equal(e.hp,2*monsterHP('demon',g.s.r))
  assert.ok(e.native.damage>moves.demon.damage)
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

function nightDuel(beast=false,level=1){
  const g=wilderness()
  // An actual winning minute for the first hunt in this seeded region.
  if(beast)g.s.minutes=2739
  g.s.level=level;g.s.hp=g.max
  updateNight(g,12)
  const [e]=hunters(g)
  assert.equal(e.hellBeast,beast)
  assert.equal(e.crawler,false)
  g.hurt=0
  Object.assign(e,{x:80,y:0,ready:0})
  const advance=()=>{g.time=e.until;return steer(g,e,0)}
  return {g,e,s:g.s,advance}
}

test('the rare slot is seeded, replayable and separate from the crawler schedule',()=>{
  assert.equal(nightRules.hellBeastOdds,1000)
  const a=nightDuel(true),b=nightDuel(true)
  assert.ok(hellBeastSpawn(a.s,1))
  assert.equal(a.e.native.name,'Hell Beast')
  assert.deepEqual(a.e,b.e)
  for(const step of [14,14,14]){
    updateNight(a.g,step);updateNight(b.g,step)
    assert.deepEqual(hunters(a.g),hunters(b.g))
  }
  assert.equal(hunters(a.g).length,nightRules.limit)
  assert.ok(hunters(a.g)[2].crawler)
  assert.equal(a.s.changes[a.e.id],undefined)
})

test('all three hunters gain HP and damage at spawn without shrinking the dodge window',()=>{
  for(const attack of [nightDemonAttack,crawlerAttack,hellBeastAttack]){
    const novice=hunterStats(attack,0),high=hunterStats(attack,0,70)
    assert.ok(high.hp>novice.hp*5)
    assert.ok(high.damage>novice.damage*3)
    assert.ok(high.pace>novice.pace)
    assert.equal(high.delay??high.windup,novice.delay??novice.windup)
    assert.equal(high.followUp,novice.followUp)
    assert.ok(hunterStats(attack,3,1,true).damage+6+2<50)
  }
  for(const beast of [false,true]){
    const {g,e,s}=nightDuel(beast,30),before=s.hp
    assert.equal(e.max,hunterStats(beast?hellBeastAttack:nightDemonAttack,0,30).hp)
    g.tick(.01)
    assert.equal(e.state,'windup')
    assert.equal(s.hp,before)
    g.tick(e.native.delay+.001)
    assert.equal(e.state,'rush')
    g.tick(e.duration+.001)
    assert.equal(s.hp,before-e.native.damage)
  }
})

test('night attacks mark the lane, then lock a fresh circle that can be walked out of',()=>{
  for(const dodge of [true,false]){
    const {g,e,s,advance}=nightDuel()
    assert.equal(steer(g,e,0),false)
    const marks=[]
    enemyFX((...args)=>marks.push(args),{o:e,footX:e.x,footY:e.y},g.time,1)
    for(const k of [-1,1])assert.ok(marks.some(([x,y])=>x===40&&y===k*e.native.hitRadius))
    s.y=24
    assert.equal(advance(),false)
    assert.equal(advance(),false)
    assert.equal(e.aim.attack,nightDemonAttack.mark)
    const aim=structuredClone(e.aim)
    assert.ok(Math.hypot(s.x-e.x-aim.x*aim.length,s.y-e.y-aim.y*aim.length)<1e-6)
    if(dodge)s.y+=aim.radius+1
    assert.equal(advance(),!dodge)
    assert.deepEqual(e.aim,aim)
    assert.equal(e.state,'wait')
  }
})

test('below half HP the Hell Beast warns twice, leaving gaps between every set of five strikes',()=>{
  for(const danger of [false,true]){
    const {g,e,s,advance}=nightDuel(true)
    e.hp=Math.floor(e.max*.49)
    steer(g,e,0)
    s.y+=30
    advance()
    assert.equal(advance(),false)
    for(const third of [false,true]){
      assert.equal(e.state,'windup')
      assert.equal(!!e.aim.third,third)
      assert.equal(e.aim.flanks.length,4)
      const pixels=[]
      enemyFX((...a)=>pixels.push(a),{o:e,footX:e.x,footY:e.y},e.windup,1)
      for(const f of e.aim.flanks)
        assert.ok(pixels.some(([x,y])=>x===e.x+f.x+f.radius-2&&y===e.y+f.y-2))
      const [left,,back]=e.aim.flanks
      // A half-step between adjacent circles is clear of the center.
      s.x=e.x+(danger?left.x:(left.x+back.x)/2)
      s.y=e.y+(danger?left.y:(left.y+back.y)/2)
      assert.equal(advance(),danger)
    }
    assert.equal(e.state,'wait')
    assert.ok(e.until-e.recovery>1)
  }
})

test('town gates block fresh hunters, while fire, dawn and interiors dispel active pursuers',()=>{
  for(const escape of ['dawn','fire','inside']){
    const {g,e}=nightDuel(true)
    g.zone.type='harbor'
    e.pursuit=true
    updateNight(g,30)
    assert.deepEqual(hunters(g),[e])
    if(escape==='dawn')g.s.minutes=300
    if(escape==='fire')g.zone.objects.push({kind:'fire',x:0,y:0})
    if(escape==='inside')g.s.inside='room-inn'
    updateNight(g,.1)
    assert.equal(hunters(g).length,0)
  }
})

test('a correction or rejoin restores the rare hunter and its marked ground without rerolling',()=>{
  const {g,e,s,advance}=nightDuel(true,9)
  e.hp=Math.floor(e.max*.4)
  steer(g,e,0)
  advance()
  advance()
  assert.equal(e.aim.flanks.length,4)
  s.level++ // active hunters keep the level at which they spawned
  const check=predictionCheck(g)
  for(const correction of [false,true]){
    const frame=JSON.parse(JSON.stringify(campaignCheckpoint(g,correction)))
    const copy=Game.resume(frame),[twin]=hunters(copy)
    assert.equal(twin.native.skin,hellBeastAttack)
    assert.equal(twin.native.damage,e.native.damage)
    assert.equal(twin.hp,e.hp)
    assert.equal(twin.until,e.until)
    assert.deepEqual(twin.aim,e.aim)
    assert.ok(!population(copy).has(twin.id))
    assert.equal(predictionCheck(copy),check)
    twin.aim.length++
    assert.notEqual(predictionCheck(copy),check)
    twin.aim.length--
    copy.time=twin.until
    assert.ok(steer(copy,twin,0))
    assert.ok(twin.aim.third)
  }
})

test('rejoining between spawns keeps the same countdown to the next hunter',()=>{
  const g=wilderness()
  updateNight(g,10)
  const copy=Game.resume(JSON.parse(JSON.stringify(campaignCheckpoint(g))))
  assert.equal(copy.exposed,10)
  assert.equal(copy.nextHunt,g.nextHunt)
  assert.equal(predictionCheck(copy),predictionCheck(g))
  updateNight(copy,2)
  assert.equal(hunters(copy).length,1)
})

test('cover stops even a single-frame rush and a well-timed parry cancels its follow-up',()=>{
  for(const beast of [false,true]){
    const {g,e,advance}=nightDuel(beast)
    g.zone.objects.push({kind:'tree',x:40,y:0})
    steer(g,e,0)
    advance()
    assert.equal(advance(),false)
    assert.equal(e.state,'wait')
    assert.ok(e.x>40)
    const {g:duel,e:foe,s}=nightDuel(beast)
    duel.tick(.01)
    duel.tick(foe.native.delay+.001)
    duel.face=[1,0]
    assert.ok(guard(duel))
    duel.tick(.234)
    assert.equal(s.hp,duel.max)
    assert.ok(foe.stunned>0)
  }
})

test('a Hell Beast keeps its committed attack and cooldown when crossing the seam into town',()=>{
  const {g,e,s,advance}=nightDuel(true)
  const next=g.at(-3,-4)
  next.type='harbor'
  next.objects=[]
  s.x=W/2-1;e.x=s.x-94
  steer(g,e,0)
  const aim=structuredClone(e.aim),deadline=e.until,x=e.x
  g.move(W/2+1,0)
  assert.equal(g.zone,next)
  assert.equal(hunters(g)[0],e)
  assert.equal(e.x,x-W)
  assert.equal(e.state,'windup')
  assert.deepEqual(e.aim,aim)
  assert.equal(e.until,deadline)
  s.y=30
  advance()
  assert.equal(advance(),false)
  assert.equal(e.aim.attack,hellBeastAttack.mark)
  assert.equal(e.aim.flanks.length,4)
})
