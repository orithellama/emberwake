import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {markElites,eliteKinds,rollStrike,evade,combatOdds,wound,eliteDamage,threatLevel} from '../public/bloodsteel.js'
import {threatLabel} from '../public/art/bloodsteel.js'
import {advanceBurns} from '../public/combat.js'
import {steer} from '../public/enemies.js'
import {placeLoot,takeLoot} from '../public/pack.js'
import {heirlooms,rollHeirloom} from '../public/heirlooms.js'
import {attackInterval,equip,forge,gearInfo,salvage,gearRequirement} from '../public/gear.js'
import {xpCap} from '../public/progression.js'

const foe=()=>({id:'test',kind:'slime',x:20,y:15,hp:500,max:500,phase:1})
const run=()=>new Game(newGame(4785))

test('Wilderness traits repeat per seed and leave protected encounters alone',()=>{
  const s={seed:123},z={i:5,j:6,seed:34,objects:Array.from({length:220},(_,x)=>({...foe(),x}))}
  const copy=structuredClone(z)
  markElites(s,z)
  markElites(s,copy)
  assert.deepEqual(copy,z)
  assert.equal(new Set(z.objects.map(e=>e.elite).filter(Boolean)).size,4)
  const wild={...foe(),wildDanger:true}
  const protectedFoes=[{...wild,kind:'cow'},{...wild,profile:{}},{...wild,story:true},{...wild,native:{lair:true}}]
  markElites(s,{...z,objects:[wild,...protectedFoes]})
  assert.ok(wild.elite)
  assert.equal(protectedFoes.some(e=>e.elite),false)
  assert.equal(threatLevel(wild),threatLevel(foe())+5)
  const g=run()
  g.s.style='staff';g.s.slot=0
  const label=threatLabel(g,{...wild,element:'fire'},1)
  assert.match(label.text,/^! Lv\. /)
  assert.equal(label.weak,'frost')
})

test('Warden recruits two flanks, wounded creatures retreat and Bloodfang increases damage',()=>{
  const g=run()
  g.zone.type='field'
  const leader={...foe(),elite:eliteKinds[3],hp:99,x:g.s.x+22,y:g.s.y}
  const second={...leader,elite:null,x:leader.x+91,hp:450}
  const third={...second,x:second.x+10},cow={...third,kind:'cow'}
  g.zone.objects=[leader,second,third,cow]
  steer(g,leader,.05)
  assert.equal(leader.called,true)
  assert.ok(leader.retreatUntil>g.time)
  assert.ok(second.alert>g.time)
  assert.equal(second.flankSide,-third.flankSide)
  assert.equal(cow.alert,undefined)
  assert.equal(eliteDamage({elite:eliteKinds[1]},10),13)
})

test('One release gets one roll, misses preserve criticals and guards keep their parries',()=>{
  const g=run(),s=g.s,e=foe()
  s.slot=0;s.style='sword'
  s.combatMeters={critical:99,miss:99,evade:99}
  const baseline=combatOdds(s)
  assert.ok(rollStrike(g,'sword',e,false).miss)
  assert.equal(s.combatMeters.critical,99)
  s.combatMeters.miss=99
  const special=rollStrike(g,'sword',e,true)
  assert.ok(special.crit&&special.bleed&&!special.miss)
  assert.equal(s.combatMeters.miss,99)
  g.guardUntil=g.time+1
  assert.equal(evade(g,e),false)
  g.guardUntil=0
  assert.equal(evade(g,e),true)
  Object.assign(s.armory.equipped,{helmet:7288,boots:7289,ring:7290})
  const after=combatOdds(s)
  for(const stat of ['accuracy','critical','dodge'])assert.equal(after[stat],baseline[stat]+8)
})

test('Celestial effects require the active weapon and wound ticks never train mastery or break seals',()=>{
  const g=run(),s=g.s,e=foe()
  s.slot=0;s.style='sword'
  Object.assign(s.armory.equipped,{sword:7292,bow:7294,staff:7295})
  assert.ok(!rollStrike(g,'bow',e,true).venom)
  const blade=rollStrike(g,'sword',e,true)
  assert.ok(blade.bleed&&!blade.venom)
  g.zone.objects=[e]
  wound(g,e,blade,100)
  s.slot=6
  const arrow=rollStrike(g,'bow',e,true)
  assert.ok(arrow.venom&&!arrow.bleed)
  wound(g,e,arrow,100)
  const xp={...s.mastery}
  advanceBurns(g,5)
  assert.equal(e.hp,500-12*3-6*5)
  assert.equal(e.venom,undefined)
  assert.equal(e.bleed,undefined)
  assert.deepEqual(s.mastery,xp)
  e.seals=1;e.hp=5
  wound(g,e,arrow,100)
  advanceBurns(g,2)
  assert.equal(e.hp,1)
  assert.equal(attackInterval(gearInfo(7293)),.82)
})

test('Heirlooms are drop-only and collection tracks pickup through salvage and reload',()=>{
  const g=run(),s=g.s
  assert.equal(rollHeirloom({},()=>0),undefined)
  assert.equal(rollHeirloom({elite:{}},()=>.0001),heirlooms[4])
  assert.equal(rollHeirloom({elite:{}},()=>.004),heirlooms[0])
  assert.equal(rollHeirloom({profile:{},throne:0},()=>.009),heirlooms[4])
  assert.equal(rollHeirloom({boss:true},()=>.01),undefined)
  const item=heirlooms[0]
  const key='gear:'+item.id
  placeLoot(g,key,1)
  assert.ok(!s.armory.collection.includes(item.id))
  assert.ok(takeLoot(g,g.zone.objects.find(o=>o.item===key)))
  assert.ok(s.armory.collection.includes(item.id))
  s.level=50
  assert.match(gearRequirement(s,item),/Defense/)
  s.professions.defense=xpCap
  assert.ok(!forge(g,item.id))
  assert.ok(equip(g,item.id))
  assert.ok(equip(g,item.id))
  assert.ok(salvage(g,item.id))
  const loaded=new Game(structuredClone(s))
  assert.ok(loaded.s.armory.collection.includes(item.id))
  assert.ok(!loaded.s.armory.owned.some(x=>x.id===item.id))
})

test('Elite hits grant mastery for damage dealt and an Ironhide windup reduces the incoming critical',()=>{
  const strike=state=>{
    const g=run(),s=g.s
    s.slot=0;s.style='sword'
    const e={...foe(),x:s.x+10,y:s.y,state,elite:eliteKinds[0]}
    g.zone.objects=[e]
    const loss=g.hit(e,40,'sword')
    assert.equal(s.mastery.sword,3+Math.floor(loss/4))
    s.combatMeters={critical:99}
    const before=e.hp
    g.attack(e)
    assert.ok(e.bleed)
    return before-e.hp
  }
  const open=strike('wait')
  assert.equal(strike('windup'),Math.ceil(open*.7))
})
