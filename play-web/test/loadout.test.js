import {skillThreshold} from '../public/progression.js'
function trainNightWeapons(s){
  const xp=skillThreshold(65)
  s.mastery={sword:xp,gun:xp,staff:xp}
  s.professions={...s.professions,marksmanship:xp}
}
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {bindMove,equipArt,preparedSpell,selected,specialMove} from '../public/disciplines.js'
import {crawlerLoot,equip,forge,nightWeapons} from '../public/gear.js'
import {advanceBurns,advanceShots} from '../public/combat.js'

function encounter(){
  const g=new Game(newGame(10)),s=g.s
  const foe={kind:'slime',id:'target',x:s.x,y:s.y+24,hp:999,max:999,stunned:30}
  g.zone.objects=[foe]
  return {g,s,foe}
}

function armed(slot){
  const duel=encounter(),{g,s}=duel
  const {id}=nightWeapons.find(w=>w.slot===slot)
  s.armory.owned.push({id,count:1})
  s.level=8
  if(slot==='gun')s.professions.marksmanship=skillThreshold(65)
  else s.mastery[slot==='bow'?'gun':slot]=skillThreshold(65)
  assert.ok(equip(g,id))
  assert.ok(equipArt(s,slot,slot))
  return {...duel,id}
}

test('loadout bindings survive reload only while their skills and weapons are available',()=>{
  const {s}=encounter()
  const defaults={spell:'',special:'',skill:'teleport'}
  assert.deepEqual(s.fighting,defaults)
  for(const [slot,id] of [['spell','gun'],['spell','ice'],['special','bow'],['skill','constructor'],['unknown','air']]){
    assert.equal(bindMove(s,slot,id),false)
  }
  assert.deepEqual(s.fighting,defaults)
  s.mastery.staff=2000
  s.gear.bow=true
  assert.ok(bindMove(s,'spell','firewave'))
  assert.ok(bindMove(s,'special','bow'))
  assert.ok(bindMove(s,'skill','jump'))
  const saved=new Game(structuredClone(s)).s
  assert.deepEqual(saved.fighting,s.fighting)
  assert.equal(preparedSpell(saved).id,'firewave')
  assert.equal(specialMove(saved).tool,'bow')
  assert.ok(bindMove(saved,'special',''))
  assert.ok(bindMove(saved,'spell',''))
  assert.equal(specialMove(saved).art,selected(saved))
  assert.equal(preparedSpell(saved),undefined)
  s.mastery.staff=0
  delete s.gear.bow
  s.fighting.skill='unknown'
  assert.deepEqual(new Game(s).s.fighting,defaults)
})

test('quick casts share attack recovery while a bound special has its own cooldown',()=>{
  const {g,s,foe}=encounter()
  assert.ok(bindMove(s,'spell','air'))
  assert.ok(bindMove(s,'special','gun'))
  g.cast()
  g.cast()
  g.attack(foe)
  assert.equal(g.cd,.39)
  assert.equal(s.adventure.mana,96)
  assert.equal(s.adventure.stamina,100)
  assert.equal(g.fx.filter(f=>f.shot).length,1)
  g.special()
  assert.equal(g.specialCD,5)
  assert.equal(g.cd,.4)
  assert.equal(s.adventure.stamina,80)
  assert.equal(selected(s).id,'sword')
  assert.ok(bindMove(s,'special','staff'))
  g.special()
  assert.equal(s.adventure.mana,96)
  advanceShots(g,.1)
  assert.ok(s.professions.marksmanship>0&&s.mastery.staff>0)
  assert.equal(s.mastery.gun,0)
  assert.equal(s.mastery.sword,0)
  g.tick(.4)
  g.attack(foe)
  assert.ok(s.mastery.sword>0)
  g.tick(4.61)
  g.special()
  assert.equal(g.specialCD,5)
  assert.equal(g.swing.weapon,'staff')
})

test('rebinding movement cannot bypass recovery and a landing stuns nearby foes',()=>{
  const {g,s,foe}=encounter()
  assert.ok(bindMove(s,'skill','roll'))
  g.mobility()
  assert.equal(g.blinkCD,2.5)
  assert.equal(s.adventure.stamina,80)
  assert.ok(bindMove(s,'skill','jump'))
  g.tick(.25)
  g.mobility()
  assert.equal(g.motion.id,'roll')
  g.tick(2.25)
  const before=s.adventure.stamina
  g.mobility()
  assert.equal(g.blinkCD,4)
  assert.equal(g.motion.id,'jump')
  assert.equal(s.adventure.stamina,before-24)
  g.tick(.33)
  Object.assign(foe,{x:s.x+10,y:s.y,stunned:0})
  g.tick(.02)
  assert.ok(foe.stunned>.6)
})

test('one crawler roll in a thousand wins, then a separate roll chooses one of four weapons',()=>{
  const {s}=encounter()
  let wins=0,draws=0
  for(let n=0;n<1000;n++){
    if(crawlerLoot(s,()=>{draws++;return n/1000}))wins++
  }
  assert.equal(wins,1)
  assert.equal(draws,1001)
  assert.deepEqual(nightWeapons.map(o=>o.slot).sort(),['bow','gun','staff','sword'])
  for(const [i,weapon] of nightWeapons.entries()){
    const rolls=[.001-Number.EPSILON,(i+.5)/4]
    assert.equal(crawlerLoot(s,()=>rolls.shift()),weapon)
    assert.equal(rolls.length,0)
  }
  assert.equal(s.armory.owned.length,4)
  assert.equal(s.armory.owned.reduce((sum,o)=>sum+o.count,0),5)
})

test('only a crawler kill triggers the lottery, even when the finishing blow is a burn',t=>{
  const {g,s,foe}=encounter()
  const rolls=[0,.99]
  t.mock.method(Math,'random',()=>rolls.shift())
  g.hit(foe,999,'sword')
  assert.equal(rolls.length,2)
  const crawler={kind:'demon',nightborn:true,crawler:true,hp:6,max:6,x:10,y:0}
  g.zone.objects.push(crawler)
  g.hit(crawler,1,'sword','',true)
  assert.equal(rolls.length,2)
  advanceBurns(g,1)
  assert.equal(rolls.length,0)
  g.defeat(crawler)
  assert.equal(s.kills,2)
  assert.ok(!s.armory.owned.some(o=>o.id===nightWeapons[3].id))
  assert.equal(s.pack.floor[g.zone.key].find(o=>o.item==='gear:'+nightWeapons[3].id)?.count,1)
})

test('all four night weapons require level eight, cannot be forged and burn for four ticks',()=>{
  for(const weapon of nightWeapons){
    const {g,s,foe}=encounter()
    s.level=20
    s.bag.coin=500
    s.bag.crystal=20
    Object.assign(s.drops,{resin:2,pearl:1,starheart:1})
    s.armory.stock[weapon.material]=20
    const before=structuredClone(s)
    assert.equal(forge(g,weapon.id),false)
    assert.deepEqual(s,before)
    s.armory.owned.push({id:weapon.id,count:1})
    assert.equal(equip(g,weapon.id),false)
    trainNightWeapons(s)
    s.level=7
    assert.equal(equip(g,weapon.id),false)
    s.level++
    assert.ok(equip(g,weapon.id))
    assert.ok(equipArt(s,weapon.slot,weapon.slot))
    g.attack(foe)
    advanceShots(g,.2)
    const hp=foe.hp,mastery={...s.mastery}
    assert.ok(hp<999)
    advanceBurns(g,.999)
    assert.equal(foe.hp,hp)
    advanceBurns(g,.001)
    assert.equal(foe.hp,hp-5)
    advanceBurns(g,5)
    assert.equal(foe.hp,hp-20)
    assert.equal(foe.burn,undefined)
    assert.deepEqual(s.mastery,mastery)
  }
})

test('refreshing a burn neither stacks ticks nor postpones the next tick',()=>{
  const {g,foe}=armed('sword')
  g.attack(foe)
  g.tick(1.5)
  g.attack(foe)
  const hp=foe.hp
  g.tick(.49)
  assert.equal(foe.hp,hp)
  g.tick(.01)
  assert.equal(foe.hp,hp-5)
  advanceBurns(g,3.5)
  assert.equal(foe.hp,hp-20)
  assert.equal(foe.burn,undefined)
})

test('shots retain the weapon used at release through a mid-flight swap in either direction',()=>{
  for(const burning of [true,false]){
    const {g,s,foe,id}=armed('gun')
    if(!burning)assert.ok(equip(g,id))
    const damage=g.damageFor('gun',selected(s))
    g.attack(foe)
    assert.equal(foe.hp,999)
    assert.ok(equip(g,id))
    assert.ok(equipArt(s,'sword','sword'))
    advanceShots(g,.2)
    assert.equal(foe.hp,999-damage)
    assert.equal(!!foe.burn,burning)
  }
})

test('a prepared spell cast while holding a sword cannot draw damage or burn from a readied staff',()=>{
  const {g,s,foe}=armed('staff')
  assert.ok(bindMove(s,'spell','air'))
  const staffDamage=g.damageFor('staff',preparedSpell(s))
  assert.ok(equipArt(s,'sword','sword'))
  const plain=g.damageFor('staff',preparedSpell(s))
  assert.ok(plain<staffDamage)
  g.cast()
  advanceShots(g,.1)
  assert.equal(foe.hp,999-plain)
  assert.equal(foe.burn,undefined)
  assert.equal(s.style,'sword')
})

test('a quick spell uses armor, but neither a slotted wand nor the held firearm’s Magic affix',()=>{
  const {g,s,foe}=encounter()
  const gun=42,wand=6244,shield=3566
  s.armory.owned=[gun,wand,shield].map(id=>({id,count:1}))
  assert.ok(bindMove(s,'spell','air'))
  const spell=preparedSpell(s),plain=g.damageFor('staff',spell)
  assert.ok(equip(g,shield))
  const armored=g.damageFor('staff',spell)
  assert.ok(armored>plain)
  assert.ok(equip(g,wand))
  assert.ok(equip(g,gun))
  g.cast()
  assert.equal(g.cd,spell.delay)
  assert.equal(g.fx.find(f=>f.shot).shot.cue.wand,false)
  advanceShots(g,.1)
  assert.equal(foe.hp,999-armored)
  assert.equal(s.style,'gun')
})

test('bound specials do not draw an inactive weapon or inherit its damage and burn',()=>{
  const {g,s,foe}=armed('gun')
  assert.ok(bindMove(s,'special','gun'))
  const {art}=specialMove(s)
  const armedShot=g.damageFor('gun',art)
  assert.ok(g.selectStyle('sword'))
  const shot=g.damageFor('gun',art)
  assert.ok(shot<armedShot)
  g.special()
  advanceShots(g,.2)
  assert.equal(foe.hp,999-Math.round(shot*art.mult))
  assert.equal(foe.burn,undefined)
  assert.equal(s.style,'sword')
})

test('a prepared spell with an active Night staff can deliver a lethal burn and credit a single kill',()=>{
  const {g,s,foe}=armed('staff')
  assert.ok(bindMove(s,'spell','air'))
  foe.hp=g.damageFor('staff',preparedSpell(s))+5
  const coins=s.bag.coin
  g.cast()
  g.tick(.1)
  assert.equal(foe.hp,5)
  const mastery=s.mastery.staff
  assert.ok(mastery>0)
  g.tick(.999)
  assert.equal(s.kills,0)
  g.tick(.001)
  assert.equal(foe.gone,true)
  assert.equal(foe.burn,undefined)
  g.tick(4)
  assert.equal(s.kills,1)
  assert.equal(s.bag.coin,coins+2)
  assert.equal(s.skill.combat,18)
  assert.equal(s.mastery.staff,mastery)
  assert.equal(s.mastery.sword,0)
})
