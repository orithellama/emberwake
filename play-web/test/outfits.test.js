import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {gearInfo,gearRequirement,equip,forge,canEquip,tiers,materials} from '../public/gear.js'
import {regalia,regaliaGear} from '../public/regalia.js'
import {skillRows} from '../public/skill-panel.js'
import {skillUnlocks} from '../public/skill-unlocks.js'
import {disciplines,learned} from '../public/disciplines.js'
import {skillThreshold as xp} from '../public/progression.js'
import {practice,workshopBatches} from '../public/professions.js'
import {rareCost} from '../public/scarcity.js'
import {byId} from '../public/catalogue.js'

test('each of the 60 outfit pieces checks its skill, Courier level and survives a save',()=>{
  assert.equal(regaliaGear.length,60)
  assert.equal(regalia.length,15)
  for(const item of regaliaGear){
    const g=new Game(newGame(413)),s=g.s
    assert.equal(gearInfo(item.id),item)
    const skill=item.skill.toLowerCase()
    s.level=item.level
    s.armory.owned=[{id:item.id,count:1}]
    g.train(skill,xp(item.need)-1)
    assert.equal(gearRequirement(s,item),'Requires '+item.skill+' '+item.need)
    assert.equal(equip(g,item.id),false)
    g.train(skill,1)
    s.level--
    assert.equal(canEquip(s,item.id),false)
    s.level++
    assert.ok(equip(g,item.id),item.name)
    const loaded=new Game(structuredClone(s))
    assert.equal(loaded.s.armory.equipped[item.slot],item.id)
    const wiki=byId.get('gear-'+item.id)
    assert.equal(wiki.stats[item.skill+' level'],item.need)
    assert.match(wiki.source,/Forge → Outfits/)
    assert.ok(wiki.source.includes(regalia[item.uniform].label))
    assert.equal(wiki.stats.Material,materials[item.material].name)
  }
})

test('Robes of Death are a single legendary craft, distinct from the matching weapon',()=>{
  const game=new Game(newGame(21)),s=game.s
  const robes=regaliaGear.find(g=>g.name==='Robes of Death'),price=tiers[robes.tier]
  s.level=17
  s.skill.craft=xp(5)
  game.train('smithing',xp(4))
  s.bag.coin=price.coin
  s.bag.crystal=price.crystal
  s.armory.stock[robes.material]=price.cost
  assert.equal(forge(game,robes.id),false)
  assert.equal(s.bag.coin,price.coin)
  Object.assign(s.drops,rareCost(robes.tier))
  assert.ok(forge(game,robes.id))
  assert.equal(s.bag.coin+s.bag.crystal+s.armory.stock[robes.material],0)
  for(const id in rareCost(robes.tier))assert.equal(s.drops[id],0)
  assert.deepEqual(s.armory.owned,[{id:robes.id,count:1}])
  assert.equal(canEquip(s,robes.id),false)
  game.train('magic',xp(72))
  const mana=game.maxMana
  assert.ok(equip(game,robes.id))
  assert.equal(game.maxMana,mana+8)
})

test('all 36 skill guides reach 99 and show each spell, outfit and requirement from gameplay',()=>{
  const game=new Game(newGame(413))
  const guides=Object.fromEntries(skillRows(game.s).map(t=>[t.id,skillUnlocks(t)]))
  assert.equal(Object.keys(guides).length,36)
  for(const rewards of Object.values(guides)){
    assert.equal(rewards[0].level,1)
    assert.equal(rewards.at(-1).level,99)
    assert.ok(rewards.every(r=>r.title&&!r.detail.includes('undefined')))
  }
  for(const item of regaliaGear)assert.ok(guides[item.skill.toLowerCase()].some(
    r=>r.level===item.need&&(r.title.includes(item.name)||r.detail.includes(item.name))),item.name)
  for(const spell of disciplines.staff){
    assert.ok(guides.magic.some(r=>r.level===spell.level&&r.title.startsWith(spell.name)))
    if(spell.level>1){
      game.s.mastery.staff=xp(spell.level)-1
      assert.ok(!learned(game.s,'staff',spell))
    }
    game.s.mastery.staff=xp(spell.level)
    assert.ok(learned(game.s,'staff',spell))
  }
  assert.equal(Math.max(...disciplines.staff.map(a=>a.level)),99)
})

test('profession batches are level locked, spend full materials and time, and never give XP',()=>{
  const g=new Game(newGame(21)),s=g.s
  s.bag.wood=30
  g.train('woodcutting',xp(24))
  assert.deepEqual(workshopBatches(s,'woodcutting'),[1,2])
  const minutes=s.minutes
  for(const n of [3,-1,0,.5,25,Infinity])assert.match(practice(g,'woodcutting',true,n),/locked/)
  assert.equal(s.minutes,minutes)
  assert.equal(s.bag.wood,30)
  g.train('woodcutting',xp(99))
  assert.equal(practice(g,'woodcutting',true,25),'')
  assert.equal(s.bag.wood,5)
  assert.equal(s.minutes,minutes+6*25)
  assert.equal(s.workshop.planks,75)
  assert.equal(s.skill.wood,xp(99))
  assert.match(practice(g,'woodcutting',true,25),/Gather/)
  assert.equal(s.bag.wood,5)
})

test('level milestones affect real crafting, lining capacity, rune and combat damage',()=>{
  const g=new Game(newGame(21)),s=g.s
  s.skill.craft=xp(25)
  Object.assign(s.bag,{shroom:2,flower:1})
  g.train('swordsmanship',xp(30)) // Enough weapon practice to benefit from combat and rune bonuses.
  const before=s.bag.potion,damage=g.damage('sword')
  g.craft('potion')
  assert.equal(s.bag.potion,before+3)
  s.skill.combat=xp(50)
  assert.equal(g.damage('sword'),damage+6)
  s.workshop.lining=5
  s.workshop.hide=2
  g.train('tailoring',xp(10))
  const hp=g.max
  assert.equal(practice(g,'tailoring',true),'')
  assert.equal(g.max,hp+3)
  assert.match(practice(g,'tailoring',true),/Fully improved/)
  s.workshop.rune=5
  assert.equal(g.damage('sword'),damage+10)
  g.train('enchanting',xp(10))
  assert.equal(g.damage('sword'),damage+11)
})

test('mastery rewards direct veteran damage only up to the remaining health',()=>{
  const g=new Game(newGame(413)),s=g.s
  const enemy={kind:'slime',hp:150,max:150,native:{veteran:true},x:s.x+7,y:s.y}
  g.hit(enemy,50,'sword')
  assert.equal(s.mastery.sword,3+50/5)
  g.defeat=e=>{e.gone=true}
  g.hit(enemy,999,'sword')
  assert.equal(s.mastery.sword,6+150/5)
  g.hit(enemy,999,'sword')
  assert.equal(s.mastery.sword,6+150/5)
})
