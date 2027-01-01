import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {campaign} from '../public/kingdoms.js'
import {chapter} from '../public/campaign.js'
import {surveys} from '../public/starfields.js'
import {storyBosses,surveyBosses,hiddenBosses,storyEnemy,windUp,threatened,crackArmor} from '../public/bosses.js'
import {tickGuardian} from '../public/guardian-ai.js'
import {bossGuide} from '../public/boss-guide.js'
import {guardianSprite} from '../public/art/guardians.js'
import {guard} from '../public/adventure.js'
import {design,gearInfo} from '../public/gear.js'
import {skillThreshold} from '../public/progression.js'

function encounter(id){
  const game=new Game(newGame(413,false))
  const e=storyEnemy(id,'captain',0,0,'road')
  game.zone.objects=[e]
  game.hurt=0;game.s.x=0;game.s.y=32
  return [game,e]
}
function resolve(g,e){
  e.warning.life=0
  tickGuardian(g,e,0)
}

test('eight field and cave bosses persist between the kill and the story interaction',()=>{
  const seen=new Set()
  for(const [step,task] of campaign.entries()){
    if(!task.boss)continue
    const state=newGame(413)
    state.journey={step}
    if(task.world<4)state.r=task.world
    else{
      state.frontier=task.world-4
      state.r=surveys[state.frontier].palette
    }
    const g=new Game(state),m=chapter(g)
    g.jump(...m.pos,0,35,task.depth?'deep'+task.depth:'')
    const boss=g.zone.objects.find(o=>o.guardPost===m.id)
    assert.ok(boss?.profile,task.name)
    assert.equal(boss.profile,storyBosses[task.boss])
    assert.equal(boss.max,boss.profile.hp)
    seen.add(boss.profile.id)
    const coin=g.s.bag.coin,kills=g.s.kills
    g.hit(boss,1,'sword')
    assert.ok(boss.warning&&boss.hp>0)
    for(let i=0;i<80;i++)g.tick(1/60)
    assert.equal(boss.warning,null)
    g.hit(boss,10*boss.max,'sword')
    assert.equal(state.changes[boss.id],1)
    assert.equal(g.s.kills,kills+1)
    assert.ok(g.s.bag.coin>=coin+Math.floor(boss.max/25))
    assert.equal(g.s.journey.step,step)
    assert.match(g.victory.body,/Search the fallen/)
    assert.doesNotMatch(g.victory.body,/Scroll of Escape/)
    assert.ok(!g.p.boss)
    const loaded=new Game(JSON.parse(JSON.stringify(state)))
    assert.ok(!loaded.zone.objects.some(o=>o.guardPost===m.id&&!o.gone))
    assert.ok(loaded.zone.objects.some(o=>o.saga===m.id))
    assert.equal(loaded.goal()[0],'Search the fallen')
    assert.equal(loaded.target().saga,m.id)
    assert.equal(loaded.s.bag.coin,g.s.bag.coin)
  }
  assert.equal(seen.size,8)
})

test('sixteen survey vaults and sixteen secret expeditions use distinct local bosses, rewards and field notes',()=>{
  const names=new Set()
  assert.equal(bossGuide.length,40)
  for(const [i,spec] of surveys.entries()){
    const g=new Game({...newGame(44),frontier:i,r:spec.palette})
    for(const deep of [false,true]){
      g.jump(...g.goals.dungeon,0,0,deep?'deep5':'dungeon')
      const boss=g.zone.objects.find(o=>o.kind==='guardian')
      const expected=(deep?hiddenBosses:surveyBosses)[i]
      assert.equal(boss.profile,expected)
      assert.equal(boss.max,expected.hp)
      assert.equal(!!boss.champion,deep)
      const page=bossGuide.find(p=>p.id===(deep?'hidden-':'survey-')+'guardian-'+i)
      assert.equal(page.name,expected.name)
      assert.equal(page.stats.HP,boss.max)
      assert.equal(page.stats.Rotation.split(' → ')[0],expected.moves[expected.offset])
      names.add(expected.name)
      if(!deep){
        g.hit(boss,999999,'sword')
        assert.equal(boss.hp,boss.max)
        g.p.dungeon=true
      }
      g.hit(boss,10*boss.max,'sword')
      assert.ok(boss.gone)
      if(!deep){
        assert.ok(g.p.boss)
        assert.ok(!g.s.progress[g.s.r].boss)
      }
    }
    assert.notEqual(surveyBosses[i].form,hiddenBosses[i].form)
  }
  assert.equal(names.size,32)
})

test('the twelve bosses each teach three attacks, with frozen targets and faster late patterns',()=>{
  const attacks=new Set()
  for(const {id} of Object.values(storyBosses)){
    const [g,boss]=encounter(id)
    const labels=[]
    for(const stage of [1,2,3]){
      boss.stage=stage;boss.cycle=0
      for(let i=0;i<3;i++){
        windUp(g,boss)
        const {zones,ttl,label}=boss.warning
        const original=structuredClone(zones)
        if(stage===1)labels.push(label)
        assert.equal(ttl,[0,1.15,1.05,.92][stage])
        assert.ok(zones.length>=1)
        assert.equal(threatened(zones,{x:1000,y:1000}),false)
        g.s.x+=10
        assert.deepEqual(zones,original)
      }
    }
    assert.equal(new Set(labels).size,3,id)
    for(const attack of labels)attacks.add(attack)
  }
  assert.equal(attacks.size,36)
})

test('a solo courier can finish the early, middle and final fights using normal strikes and timed parries',()=>{
  // Isolate the fight from random patrols and quest rewards. No damage or
  // cooldown overrides. These builds use at most Rare equipment.
  for(const [id,level] of [['bandit',3],['maw',20],['eater',65]]){
    const [g,boss]=encounter(id)
    const s=g.s
    s.level=level;s.hp=g.max;s.y=21
    s.mastery.sword=skillThreshold(Math.max(1,Math.floor(level*.4)))
    s.gear.blade=Math.min(3,Math.floor(level/3))
    if(level>=8){
      s.gear.shield=1;s.bag.potion=10
      s.adventure.outfit=id==='maw'?'mantle':'suit'
    }
    for(const slot of level>=8?[0,3,7,8,9,12]:[0,3]){
      const code=design(0,slot,level>20?2:1,slot?3:0)
      s.armory.owned.push({id:code,count:1})
      s.armory.equipped[gearInfo(code).slot]=code
    }
    let parries=0
    for(let frame=0;frame<60*300&&!g.fallen&&!boss.gone;frame++){
      const wave=boss.warning
      const block=wave?.life<.19&&threatened(wave.zones,s)
      if(block&&guard(g))parries++
      const strike=!block&&!wave?.guard&&s.adventure.stamina>18
      if(strike&&g.specialCD===0&&s.adventure.stamina>=36)g.special()
      if(s.hp<g.max-32)g.hot(3)
      const dx=boss.x-s.x,dy=boss.y-s.y,d=Math.hypot(dx,dy)
      const move=d>22||frame===0
      g.tick(1/60,move?dx/d:0,move?dy/d:0,strike)
    }
    assert.ok(parries>=1,id)
    assert.ok(boss.gone&&!g.fallen,id)
  }
})

test('a lane only strikes on release and a dodged charge exposes the mammoth',()=>{
  const [g,boss]=encounter('mammoth')
  windUp(g,boss)
  const {zones}=boss.warning
  assert.ok(threatened(zones,g.s))
  g.s.x=52
  assert.ok(!threatened(zones,g.s))
  const before=g.s.hp
  tickGuardian(g,boss,.01)
  assert.equal(g.s.hp,before)
  resolve(g,boss)
  assert.equal(g.s.hp,before)
  assert.ok(boss.exposed>g.time)
  assert.equal(boss.charge.x,0)
  assert.equal(boss.charge.y,32)
  tickGuardian(g,boss,.03)
  assert.ok(boss.y>0&&boss.x===0)
  assert.equal(threatened([{x:0,y:0,r:120,inside:40}],{x:0,y:0}),false)
})

test('attack choices break shields, interrupt healing and counter copied styles',()=>{
  const [g,knight]=encounter('knight')
  const blocked=crackArmor(g,knight,80,false,'sword')
  assert.ok(knight.warning.counter)
  assert.ok(crackArmor(g,knight,80,true,'staff')>blocked)
  assert.equal(knight.warning.guard,null)
  assert.ok(knight.exposed>g.time)
  const stag=storyEnemy('stag','stag',20,20,'road')
  stag.hp-=300;stag.cycle=2
  windUp(g,stag);resolve(g,stag)
  assert.ok(stag.hp>stag.max-300)
  const hp=stag.hp
  stag.cycle=2
  windUp(g,stag)
  crackArmor(g,stag,5,false,'gun')
  resolve(g,stag)
  assert.equal(stag.hp,hp)
  const regent=storyEnemy('sable','regent',20,20,'road')
  const mirrored=crackArmor(g,regent,60,false,'staff')
  assert.equal(regent.warning.guard,'staff')
  assert.ok(crackArmor(g,regent,60,false,'sword')>mirrored)
})

test('retinues cannot multiply, be farmed for kills or survive their captain',()=>{
  const [g,boss]=encounter('brood')
  const summon=()=>{boss.cycle=0;windUp(g,boss);resolve(g,boss)}
  const followers=()=>g.zone.objects.filter(o=>o.retinue)
  summon();summon()
  assert.equal(followers().length,2)
  const h=g.s.bag.coin
  g.defeat(followers()[0])
  assert.equal(g.s.bag.coin,h)
  assert.equal(g.s.kills,0)
  summon()
  assert.equal(followers().length,2)
  assert.ok(followers().every(o=>!o.gone))
  g.defeat(boss)
  assert.ok(followers().every(o=>o.gone))
})

test('a sub stabilizes the current, fire lingers and EMP can be parried',()=>{
  const [g,beast]=encounter('leviathan')
  const start=g.s.y
  windUp(g,beast);tickGuardian(g,beast,.1)
  assert.ok(g.s.y<start)
  const after=g.s.y
  g.s.space={kit:{sub:true}}
  beast.cycle=0;windUp(g,beast);tickGuardian(g,beast,.1)
  assert.equal(g.s.y,after)
  const [game,maw]=encounter('maw')
  maw.cycle=1;windUp(game,maw)
  game.s.x=40
  resolve(game,maw)
  assert.ok(maw.pool?.hot)
  assert.equal(game.s.hp,game.max)
  game.s.x=0
  tickGuardian(game,maw,.05)
  assert.ok(game.s.hp<game.max)
  const [h,bot]=encounter('executioner')
  bot.cycle=2;windUp(h,bot)
  h.face=[0,-1]
  assert.ok(guard(h))
  resolve(h,bot)
  assert.equal(h.specialCD,0)
  assert.ok(h.riposteUntil>h.time)
  assert.equal(bot.exposed,h.time+1.4)
  h.hurt=0;h.s.hp=100
  bot.cycle=2;windUp(h,bot);resolve(h,bot)
  assert.equal(h.specialCD,4)
})

test('all campaign silhouettes are distinct, animated and cached for each facing',()=>{
  const prev=globalThis.document
  globalThis.document={createElement(){
    const pixels=[]
    return {pixels,getContext:()=>({fillRect(x,y){pixels.push([x,y,this.fillStyle])}})}
  }}
  try{
    const shapes=new Set()
    for(const p of Object.values(storyBosses)){
      const frame=guardianSprite(p,0,1)
      assert.equal(guardianSprite(p,0,1),frame)
      assert.ok(frame.pixels.length>150)
      const mask=img=>img.pixels.map(([x,y])=>x+img.width*y).join(',')
      shapes.add(mask(frame))
      assert.notEqual(mask(guardianSprite(p,4,1,'windup')),mask(frame))
      assert.notEqual(mask(guardianSprite(p,0,3)),mask(frame))
    }
    assert.equal(shapes.size,12)
  }finally{
    if(prev===undefined)delete globalThis.document
    else globalThis.document=prev
  }
})
