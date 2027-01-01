import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {design,slots,gearInfo,equip,stats,maxMana,gearRequirement} from '../public/gear.js'
import {gearChanges} from '../public/gear-comparison.js'
import {skillThreshold} from '../public/progression.js'
import {regaliaGear} from '../public/regalia.js'

const piece=(slot,material=0,tier=0,rune=2)=>gearInfo(design(material,slots.findIndex(o=>o.id===slot),tier,rune))
function pilot(...gear){
  const g=new Game(newGame(413))
  g.s.level=50
  for(const id of ['sword','staff','gun'])g.s.mastery[id]=skillThreshold(65)
  g.s.professions.marksmanship=skillThreshold(65)
  g.s.armory.owned=gear.map(item=>({id:item.id,count:1}))
  return g
}

test('the two Spark Wands exchange Guard for Melee with identical Magic and mana',()=>{
  const old=piece('wand',2,1),next=piece('wand',1,1)
  const g=pilot(old,next)
  assert.ok(equip(g,old.id))
  const before=structuredClone(g.s)
  const {current,kind,changes}=gearChanges(g.s,next)
  assert.equal(current.id,old.id)
  assert.equal(kind,'mixed')
  assert.deepEqual(changes.map(c=>[c.name,c.delta,c.unit,c.better]),[
    ['Melee',1,'',true],['Guard',-1,'%',false]
  ])
  assert.deepEqual(g.s,before)
})

test('an empty Ranged slot compares against its own baseline and leaves Magic and the shield in place',()=>{
  const wand=piece('wand'),bolts=piece('crossbow',1),shield=piece('shield')
  const g=pilot(wand,bolts,shield)
  assert.ok(equip(g,shield.id))
  assert.ok(equip(g,wand.id))
  const before=structuredClone(g.s)
  const {current,kind,changes}=gearChanges(g.s,bolts)
  assert.equal(current,null)
  assert.equal(kind,'gain')
  assert.deepEqual(g.s,before)
  assert.ok(equip(g,bolts.id))
  const row=name=>changes.find(c=>c.name===name)
  assert.equal(row('Bow').to,stats(g.s).bow)
  assert.equal(row('Magic').to,stats(g.s).magic)
  assert.equal(g.s.armory.equipped.wand,wand.id)
  assert.ok(maxMana(before)>maxMana(g.s))
  assert.equal(row('Max mana').from,maxMana(before,'bow'))
  assert.equal(row('Max mana').to,maxMana(g.s))
  assert.equal(row('Max mana').delta,2*bolts.bonus.magic)
  assert.equal(row('Cast time'),undefined)
  assert.equal(row('Spell power'),undefined)
  assert.equal(row('Guard'),undefined)
  assert.equal(g.s.armory.equipped.shield,shield.id)
})

test('preview distinguishes an upgrade, downgrade, identical stats and an empty slot',()=>{
  const low=piece('sword',0,0),high=piece('sword',0,1)
  const g=pilot(low,high)
  assert.equal(gearChanges(g.s,low).current,null)
  assert.equal(gearChanges(g.s,low).kind,'gain')
  assert.ok(equip(g,low.id))
  assert.equal(gearChanges(g.s,low).kind,'same')
  assert.equal(gearChanges(g.s,high).kind,'gain')
  assert.ok(equip(g,high.id))
  assert.equal(gearChanges(g.s,low).kind,'loss')
})

test('Guard caps and lower stamina costs count toward the verdict',()=>{
  const armor=['armor','helmet','legs'].map(slot=>piece(slot,9,4,3))
  const shield=piece('shield',2,4,3)
  const g=pilot(...armor)
  for(const item of armor)assert.ok(equip(g,item.id))
  assert.equal(stats(g.s).defense,.45)
  const {kind,changes}=gearChanges(g.s,shield)
  assert.equal(kind,'gain')
  assert.deepEqual(changes.map(c=>[c.name,c.delta,c.better]),[['Guard cost',-4,true]])
})

test('a locked forge design shows future bonuses without granting them or counting extra courier levels',()=>{
  const {s}=new Game(newGame(413)),item=piece('staff',0,4)
  assert.ok(gearRequirement(s,item))
  const {changes}=gearChanges(s,item)
  assert.equal(changes.find(c=>c.name==='Max mana').delta,item.bonus.magic*2)
  assert.equal(stats(s).magic,0)
  assert.equal(maxMana(s),100)
})

test('space gear previews oxygen savings and respects the harvest cap and existing suit',()=>{
  const pick=piece('pick',9,4)
  const suit=regaliaGear.find(item=>item.slot==='armor'&&item.skill==='Engineering')
  const g=pilot(pick)
  assert.ok(equip(g,pick.id))
  const {changes}=gearChanges(g.s,suit)
  assert.equal(changes.some(c=>c.name==='Ore'),false)
  assert.ok(changes.some(c=>c.name==='Air / min'&&c.better&&c.delta<0))
  g.s.adventure.outfit='suit'
  assert.equal(gearChanges(g.s,suit).changes.some(c=>c.name==='Air / min'),false)
})

test('an inactive Magic slot compares staff vs saved wand even while a gun is in hand',()=>{
  const wand=piece('wand'),gun=piece('gun'),staff=piece('staff',2,1)
  const g=pilot(wand,gun,staff)
  assert.ok(equip(g,wand.id))
  assert.ok(equip(g,gun.id))
  const before=structuredClone(g.s)
  const {current,changes}=gearChanges(g.s,staff)
  assert.equal(current,wand)
  assert.deepEqual(g.s,before)
  assert.ok(changes.find(c=>c.name==='Spell power').better)
  assert.ok(!changes.find(c=>c.name==='Cast time').better)
  const mana=changes.find(c=>c.name==='Max mana')
  assert.equal(mana.from,maxMana(before,'staff'))
  assert.equal(mana.delta,2*(staff.bonus.magic-wand.bonus.magic))
  assert.equal(changes.find(c=>c.name==='Gun'),undefined)
  assert.ok(equip(g,staff.id))
  assert.equal(mana.to,maxMana(g.s))
  assert.deepEqual(g.s.armory.equipped,{gun:gun.id,staff:staff.id})
})
