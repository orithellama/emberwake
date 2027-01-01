import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {design,slots,gearCount,gearInfo,rightHand,weaponSkills,equip,canEquip,gearRequirement,gearSkill,stats,weaponTool,matchedSet} from '../public/gear.js'
import {combatOdds} from '../public/bloodsteel.js'
import {artLevel,unlocked,disciplines} from '../public/disciplines.js'
import {rank,points} from '../public/professions.js'
import {skillThreshold as xp} from '../public/progression.js'

function courier(){
  const game=new Game(newGame(413))
  game.s.level=80
  return game
}
function grant(s,slot,tier){
  const id=design(0,slots.findIndex(o=>o.id===slot),tier,0)
  s.armory.owned.push({id,count:1})
  return id
}
test('Magic 40 cannot equip an Archery 40 crossbow or unlock another discipline',()=>{
  const g=courier(),s=g.s
  s.gear.bow=1
  const staff=grant(s,'staff',3),crossbow=grant(s,'crossbow',3)
  const bowPower=g.damage('bow',true),gunPower=g.damage('gun')
  assert.equal(gearRequirement(s,gearInfo(staff)),'Requires Magic 40')
  const novice=g.damage('staff')
  s.mastery.staff=xp(40)
  assert.ok(equip(g,staff))
  assert.ok(g.damage('staff')>novice*4)
  assert.ok(disciplines.staff.some(spell=>spell.level>20&&unlocked(s,'staff',spell.id)))
  assert.equal(gearRequirement(s,gearInfo(crossbow)),'Requires Archery 40')
  assert.equal(equip(g,crossbow),false)
  assert.equal(g.damage('bow',true),bowPower)
  assert.equal(g.damage('gun'),gunPower)
  const untrained=combatOdds(s,'gun')
  s.mastery.gun=xp(40)
  assert.ok(equip(g,crossbow))
  assert.equal(stats(s).magic,gearInfo(crossbow).bonus.magic)
  assert.ok(g.damage('bow',true)>bowPower*4)
  assert.deepEqual(combatOdds(s,'gun'),untrained)
  assert.equal(g.damage('gun'),gunPower)
  assert.equal(artLevel(s,'gun'),1)
  assert.equal(rank(s,'archery'),40)
})
test('all forge families enforce their exact boundaries, including inactive slots on resume',()=>{
  for(const slot of ['staff','wand','sword','crossbow','gun']){
    const g=courier(),s=g.s
    for(const [tier,n] of [1,10,25,40,60].entries()){
      const id=grant(s,slot,tier),item=gearInfo(id),req=gearSkill(item)
      assert.equal(req.level,n)
      if(n>1){
        assert.equal(canEquip(s,id),false)
        g.train(req.id,xp(n)-xp(rank(s,req.id)))
      }
      assert.ok(equip(g,id),slot+' '+n)
      assert.equal(s.armory.equipped[slot],id)
      assert.equal(artLevel(s,weaponTool(slot)),n)
    }
    s.style='sword';s.slot=0
    s.mastery={};s.professions={}
    const loaded=new Game(structuredClone(s))
    assert.equal(loaded.s.armory.equipped[slot],undefined)
    assert.deepEqual(loaded.s.armory.owned,s.armory.owned)
  }
})
test('completed matching armor boosts the matching attack only',()=>{
  const g=courier(),s=g.s
  s.mastery.staff=xp(10)
  s.style='staff'
  for(const id of [7228,7229,7230]){
    s.armory.owned.push({id,count:1})
    assert.ok(equip(g,id))
  }
  assert.equal(matchedSet(s).style,'mage')
  const withSet=g.damage('staff')
  g.selectStyle('gun')
  assert.equal(matchedSet(s),undefined)
  assert.equal(withSet,Math.round((g.damage('staff')+6)*1.1))
})

test('every catalogue weapon including named and crafted weapons has a valid discipline',()=>{
  const checked=new Set()
  for(let id=0;id<gearCount;id++){
    const item=gearInfo(id)
    if(!rightHand.includes(item.slot))continue
    const req=gearSkill(item)
    assert.equal(req.id,weaponSkills[weaponTool(item.slot)],item.name)
    assert.ok(Number.isInteger(req.level)&&req.level>=1&&req.level<=99,item.name)
    checked.add(item.slot)
  }
  assert.deepEqual(checked,new Set(rightHand))
})

test('a hit only trains the discipline that landed it, even after switching weapon',()=>{
  const g=courier(),s=g.s
  s.gear.bow=1
  for(const [tool,skill] of Object.entries(weaponSkills)){
    const before=Object.fromEntries(Object.values(weaponSkills).map(id=>[id,points(s,id)]))
    const target={id:'test',kind:'slime',hp:500,max:500,x:s.x+12,y:s.y}
    g.selectStyle(tool==='staff'?'gun':'staff')
    g.hit(target,10,tool)
    assert.ok(target.hp<500)
    for(const id of Object.values(weaponSkills)){
      if(id===skill)assert.ok(points(s,id)>before[id],id)
      else assert.equal(points(s,id),before[id],id)
    }
  }
})
