import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {gearInfo,equip,forge,gearRequirement,nightDemonLoot,stats,maxMana} from '../public/gear.js'
import {hellWeapons,rollHeirloom} from '../public/heirlooms.js'
import {advanceBurns,advanceShots} from '../public/combat.js'
import {equipArt,selected} from '../public/disciplines.js'
import {manaGrowth,skillThreshold} from '../public/progression.js'
import {takeLoot} from '../public/pack.js'
import {nightHunter} from '../public/night.js'
import {byId,searchCatalogue} from '../public/catalogue.js'
import {skillRows} from '../public/skill-panel.js'
import {skillUnlocks} from '../public/skill-unlocks.js'

const demon={kind:'demon',nightborn:true,x:0,y:0}
const beast={...demon,hellBeast:true}
function rewards(g,e,...rolls){
  const drops=[]
  nightDemonLoot(g,e,(id,count)=>drops.push([id,count]),()=>{
    assert.ok(rolls.length,'unexpected roll')
    return rolls.shift()
  })
  assert.equal(rolls.length,0)
  return drops
}

test('ordinary night demons have two bonus rolls, separate from crawlers and daytime demons',()=>{
  const g=new Game(newGame(10))
  for(const other of [{kind:'demon'},{...demon,crawler:true},{kind:'slime',nightborn:true}]){
    assert.deepEqual(rewards(g,other),[])
  }
  assert.deepEqual(rewards(g,demon,1/8,1/8),[])
  assert.deepEqual(rewards(g,demon,1/8-Number.EPSILON,1/8),[['manaPotion',1]])
  assert.deepEqual(rewards(g,demon,1/8,0),[['metal:5',1]])
})

test('each Hell Beast weapon wins once per thousand rolls, with independent chances and guaranteed supplies',()=>{
  const g=new Game(newGame(10)),wins=[0,0]
  const supplies=[['manaPotion',1],['metal:5',3],['pearl',1]]
  for(let i=0;i<1000;i++){
    const drops=rewards(g,beast,i/1000,(999-i)/1000)
    assert.deepEqual(drops.slice(0,3),supplies)
    for(const [j,w] of hellWeapons.entries()){
      const won=drops.some(([key])=>key==='gear:'+w.id)
      assert.equal(won,i===(j?999:0))
      if(won)wins[j]++
    }
  }
  assert.deepEqual(wins,[1,1])
  assert.deepEqual(rewards(g,beast,0,0),[...supplies,['gear:7296',1],['gear:7297',1]])
  assert.equal(gearInfo(7295).name,'Axis of Winter')
  assert.deepEqual(hellWeapons.map(w=>w.name),['Staff of Hell','Hellgun'])
  assert.equal(rollHeirloom(beast,()=>0),undefined)
  assert.equal(rollHeirloom({elite:true},()=>0).id,7292)
})

test('Infernal gear appears under the Hell Beast and the right skill, outside the elite drop guide',()=>{
  const s=new Game(newGame(10)).s
  assert.equal(searchCatalogue({category:'Gear',rarity:'Infernal'}).count,2)
  for(const w of hellWeapons){
    const key='gear-'+w.id,page=byId.get(key)
    assert.ok(byId.get('creature-hell-beast').related.includes(key))
    assert.ok(!byId.get('guide-elites').related.includes(key))
    assert.equal(page.stats.Source,'Drop only')
    assert.equal(page.stats[w.skill+' level'],w.need)
    assert.match(page.source,/1 in 1,000/)
    const skill=skillRows(s).find(row=>row.name===w.skill)
    assert.equal(skillUnlocks(skill,s).find(row=>row.gear===w).level,w.need)
  }
})

test('a Hell Beast killed by burn drops each weapon only once, and pickup, training and saved assignments work',t=>{
  const g=new Game(newGame(10)),s=g.s
  const target={...nightHunter(s,{hellBeast:true}),id:g.zone.key+'@night-test',x:s.x+12,y:s.y,hp:2}
  g.zone.objects=[target]
  const rolls=[0,0]
  t.mock.method(Math,'random',()=>rolls.shift())
  g.hit(target,1,'sword','',true)
  assert.equal(target.hp,1)
  advanceBurns(g,1)
  g.defeat(target)
  assert.equal(rolls.length,0)
  assert.equal(s.kills,1)
  const saved=new Game(structuredClone(s))
  assert.equal(saved.s.armory.collection.length,0)
  for(const w of hellWeapons){
    const item=saved.zone.objects.find(o=>o.kind==='pickup'&&o.item==='gear:'+w.id)
    assert.equal(item.count,1)
    assert.ok(takeLoot(saved,item))
    assert.ok(saved.s.armory.collection.includes(w.id))
    assert.equal(equip(saved,w.id),false)
    assert.equal(gearRequirement(saved.s,w),'Requires '+w.skill+' '+w.need)
    saved.s.level=w.level
    if(w.slot==='staff')saved.s.mastery.staff=skillThreshold(w.need)
    else saved.s.professions.marksmanship=skillThreshold(w.need)
    assert.ok(equip(saved,w.id))
  }
  const loaded=new Game(structuredClone(saved.s))
  assert.deepEqual(loaded.s.armory.equipped,{staff:7296,gun:7297})
  loaded.s.professions.marksmanship=0
  const untrained=new Game(structuredClone(loaded.s))
  assert.deepEqual(untrained.s.armory.equipped,{staff:7296})
  assert.deepEqual(untrained.s.armory.owned,loaded.s.armory.owned)
})

test('only a drawn Hell weapon boosts its attacks and builds a four-second infernal burn, including Hellgate',()=>{
  for(const w of hellWeapons){
    const g=new Game(newGame(10)),s=g.s
    const target={kind:'slime',x:s.x+20,y:s.y,max:99999,hp:99999,stunned:30}
    g.zone.objects=[target]
    s.mastery.staff=s.professions.marksmanship=skillThreshold(w.need)
    s.level=w.level-1
    s.armory.owned.push({id:w.id,count:1})
    assert.equal(equip(g,w.id),false)
    s.level++
    s.bag.coin=s.bag.crystal=s.armory.stock[w.material]=9999
    s.skill.craft=s.professions.smithing=skillThreshold(10)
    Object.assign(s.drops,{pearl:9,resin:9,starheart:9})
    assert.equal(forge(g,w.id),false)
    assert.ok(equipArt(s,w.slot,w.slot==='staff'?'hellgate':'rifle'))
    const before=g.damageFor(w.slot,selected(s)),mana=maxMana(s)
    assert.ok(equip(g,w.id))
    assert.ok(g.damageFor(w.slot,selected(s))>before)
    assert.equal(maxMana(s),mana+(w.bonus.magic||0)*manaGrowth.gear)
    s.adventure.mana=maxMana(s)
    for(let i=1;i<=6;i++){
      g.cd=0
      g.attack(target)
      if(i===6)g.selectStyle('sword')
      advanceShots(g,.2)
      assert.equal(target.burn.power,Math.min(50,10*i))
    }
    assert.equal(stats(s).magic+stats(s).gun,0)
    const hp=target.hp
    advanceBurns(g,4)
    assert.equal(target.hp,hp-200)
    assert.equal(target.burn,undefined)
    g.cd=0
    g.cast('air')
    advanceShots(g,.2)
    assert.equal(target.burn,undefined)
  }
})
