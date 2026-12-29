import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {xpCap,skillThreshold} from '../public/progression.js'
import {heroPose} from '../public/art/motion.js'
import {combatLevel,masteries,titles,normalizeHero,combatPerks,suitBonus,validCourierName} from '../public/hero.js'
import {validName as validPilotName} from '../public/pilot-name.js'
import {combatOdds} from '../public/bloodsteel.js'
import {readVoyage,writeVoyage,checkpointKey,validate} from '../public/voyage.js'

test('A saved hero keeps hosted pilot names and local courier names under their own rules',()=>{
  for(const name of ['Kite.Wings_123456789','_Lark','...']){
    assert.ok(validPilotName(name))
    assert.ok(!validCourierName(name))
    const game=new Game({...newGame(413),hero:{name}})
    assert.equal(game.s.hero.name,name)
    assert.equal(normalizeHero(game.s,{...game.s.hero,dye:3}).name,name)
  }
  const solo='Érin O’Rourke'
  assert.ok(validCourierName(solo))
  assert.ok(!validPilotName(solo))
  assert.equal(normalizeHero({},{name:solo}).name,solo)
  for(const name of ['Kite.Wings_1234567890','<tag>','!invalid']){
    assert.equal(normalizeHero({},{name}).name,'Courier')
  }
})
test('A courier can save their own name and appearance, with earned titles and capes',()=>{
  const {s}=new Game(newGame(321))
  assert.equal(combatLevel(s),1)
  const cape=masteries(s).findIndex(m=>m.name==='Combat')+1
  const raw={name:'Zell the Quiet',mask:1,dye:3,eyes:2,cape,path:1,title:6}
  assert.deepEqual(normalizeHero(s,raw),{...raw,cape:0,path:0,title:0})
  s.skill.combat=s.mastery.staff=s.professions.defense=xpCap
  assert.equal(combatLevel(s),99)
  s.hero=normalizeHero(s,raw)
  assert.ok(titles(s)[6][2])
  assert.equal(masteries(s)[s.hero.cape-1].name,'Combat')
  assert.deepEqual(new Game(structuredClone(s)).s.hero,raw)
  assert.ok(heroPose(s).includes('|look,3,1,2,'+cape))
  assert.deepEqual(normalizeHero(s,{name:'<html>',path:-1,dye:9,mask:NaN,eyes:'1'}),normalizeHero(s,{}))
})
test('Path effects follow Q and exclude gathering tools and off-style techniques',()=>{
  const g=new Game(newGame(410)),{s}=g
  s.professions.defense=s.mastery.gun=s.skill.combat=skillThreshold(10)
  assert.equal(combatLevel(s),10)
  s.hero=normalizeHero(s,{path:4})
  s.style='gun'
  assert.equal(combatPerks(s).power,4)
  const damage=g.damage('gun')
  assert.equal(combatOdds(s,'staff').accuracy,91)
  s.style='sword'
  assert.equal(combatPerks(s).power,0)
  assert.equal(g.damage('gun'),damage-4)
  s.style='gun';s.slot=1
  assert.equal(combatPerks(s).accuracy,0)
  s.slot=6;s.hero.path=5
  assert.equal(combatPerks(s).critical,5)
  const e=s.armory.equipped
  Object.assign(e,{helmet:7240,armor:7241,legs:7242})
  assert.equal(suitBonus(s).name,'Greenbriar')
  assert.equal(combatPerks(s).accuracy,9)
  e.legs=7238
  assert.equal(suitBonus(s),null)
  assert.equal(combatPerks(s).accuracy,4)
})
test('Necromancy heals from direct health loss only and caps at full HP',()=>{
  const g=new Game(newGame(381)),{s}=g
  const foe={id:'dummy',kind:'slime',hp:500,max:500,x:0,y:0,phase:1}
  s.hero.path=1;s.style='staff';s.hp=10
  const hit=g.hit(foe,100,'staff')
  assert.equal(s.hp,10+Math.floor(hit*.04))
  const before=s.hp
  g.hit(foe,100,'sword')
  assert.equal(s.hp,before)
  s.hp=g.max-1
  g.hit(foe,100,'staff')
  assert.equal(s.hp,g.max)
})

function memory(){
  const entries=new Map()
  return {getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)}
}
test('Checkpoints recover malformed or unloadable slots and stay isolated by world',()=>{
  const db=memory(),s=newGame(413),key='slot',prior=checkpointKey(key)
  writeVoyage(db,key,s,false,0)
  s.minutes+=10
  writeVoyage(db,key,s,false,1000)
  writeVoyage(db,key,newGame(42),false,1500)
  assert.equal(readVoyage(db,key).value.seed,42)
  const failed=readVoyage(db,key,v=>{if(v.seed===42)throw Error();return new Game(v)})
  assert.equal(failed.backup,true)
  assert.equal(failed.value.s.minutes,480)
  writeVoyage(db,key,failed.value.s,false,2000,true)
  assert.equal(JSON.parse(db.getItem(prior)).seed,413)
  writeVoyage(db,key,newGame(35),true,3000)
  db.setItem(key,'bad JSON')
  assert.equal(readVoyage(db,key).value.minutes,480)
  assert.equal(readVoyage(db,'other'),null)
  assert.throws(()=>validate({...s,hp:Infinity}))
  db.setItem(prior,'{}')
  assert.equal(readVoyage(db,key),null)
})
test('Full storage makes room for progress and keeps the checkpoint if both writes fail',()=>{
  const db=memory(),key='low-quota',backup=checkpointKey(key)
  writeVoyage(db,key,newGame(5))
  const set=db.setItem
  let always=false
  db.setItem=(k,v)=>{
    if(k===key&&(always||db.getItem(backup)))throw Object.assign(Error(),{name:'QuotaExceededError'})
    set(k,v)
  }
  writeVoyage(db,key,newGame(7),true)
  assert.equal(readVoyage(db,key).value.seed,7)
  always=true
  assert.throws(()=>writeVoyage(db,key,newGame(8),true))
  assert.equal(readVoyage(db,key).value.seed,7)
  assert.equal(readVoyage(db,backup).value.seed,7)
})

test('Completing a uniform previews the same effect worn in combat',async()=>{
  const {gearChanges}=await import('../public/gear-comparison.js')
  const {gearInfo}=await import('../public/gear.js')
  const g=new Game(newGame(655)),{s}=g
  Object.assign(s.armory.equipped,{helmet:7252,armor:7253})
  const initial=g.damageTakenFactor
  assert.ok(gearChanges(s,gearInfo(7254)).changes.some(c=>c.name==='Set resistance'&&c.delta===5))
  assert.equal(g.damageTakenFactor,initial)
  s.armory.equipped.legs=7254
  assert.equal(combatPerks(s).resist,5)
  assert.ok(g.damageTakenFactor<initial)
})

test('Distant idle patrols batch movement and respond immediately to an alert',async()=>{
  const {steer}=await import('../public/enemies.js')
  const game=new Game(newGame(51)),enemy={kind:'slime',phase:0,homeX:0,homeY:0,x:0,y:0}
  const {s}=game
  s.x=255;s.y=0
  steer(game,enemy,.02)
  assert.equal(enemy.idleTime,.02)
  assert.equal(enemy.x,0)
  enemy.alert=game.time+1
  steer(game,enemy,.02)
  assert.equal(enemy.idleTime,0)
  s.x=32
  game.zone.type='field'
  steer(game,enemy,.02)
  assert.equal(enemy.state,'windup')
})
