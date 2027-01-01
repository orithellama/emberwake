import test from 'node:test'
import assert from 'node:assert/strict'
import {activeTool,artLevel,bindMove,disciplines,equipArt,initDisciplines,preparedSpell,schools,selected,tempo} from '../public/disciplines.js'
import {train} from '../public/professions.js'
import {skillThreshold} from '../public/progression.js'

const fresh=()=>({r:0,inside:'',slot:0,style:'sword',professions:{marksmanship:0},mastery:{sword:0,staff:0,gun:0},gear:{}})

test('old saves keep their weapon, original timings and resource costs',()=>{
  const s=fresh()
  s.style='gun'
  initDisciplines(s)
  assert.deepEqual(s.arts,{sword:'sword',gun:'gun',bow:'bow',staff:'staff'})
  assert.equal(selected(s).id,'gun')
  for(const [tool,range,delay,cost] of [['sword',39,.31,4],['gun',163,.24,2],['staff',133,.63,7],['bow',146,.55,4]]){
    const art=selected(s,tool)
    assert.deepEqual([art.id,art.range,art.delay,art.cost,art.power],[tool,range,delay,cost,1])
  }
  assert.equal(selected(s,'staff').element,'cycle')
  for(const slot of [1,2]){
    s.slot=slot
    assert.equal(activeTool(s),'sword')
  }
})

test('all ten schools have six ascending ranks, preserving every old spell and unlock',()=>{
  assert.deepEqual(schools,['arc','air','water','earth','lightning','fire','ice','death','hell','heaven'])
  const legacy=['staff','air','water','earth','spark','fire','ice','firewave','death','hell','heaven']
  for(const [i,id] of legacy.entries()){
    const spell=disciplines.staff.find(a=>a.id===id)
    assert.equal(spell.element,id==='staff'?'cycle':id)
    assert.equal(spell.level,i||1)
    const s={...fresh(),style:'staff',arts:{staff:id},fighting:{spell:id,special:id}}
    train(s,'magic',skillThreshold(spell.level))
    initDisciplines(s)
    assert.equal(selected(s),spell)
    assert.equal(preparedSpell(s),spell)
    assert.equal(s.fighting.special,id)
  }
  for(const school of schools){
    const tiers=disciplines.staff.filter(a=>a.school===school)
    assert.deepEqual(tiers.map(a=>a.rank),[1,2,3,4,5,6])
    for(const [i,spell] of tiers.entries()){
      assert.equal(spell.icon,'spell-'+school+'-'+spell.rank)
      if(!i)continue
      const prior=tiers[i-1]
      assert.ok(spell.level>prior.level&&spell.cost>prior.cost&&spell.power>prior.power,spell.name)
      assert.ok(spell.power/spell.delay>prior.power/prior.delay,spell.name)
      assert.ok(spell.mult*spell.power>prior.mult*prior.power,spell.special)
    }
  }
})

test('each combat art becomes available at its exact mastery threshold',()=>{
  const ids=new Set(),specials=new Set()
  for(const [tool,list] of Object.entries(disciplines)){
    const skill={sword:'swordsmanship',staff:'magic',bow:'archery',gun:'marksmanship'}[tool]
    assert.equal(list.length,tool==='staff'?60:3)
    for(const entry of list){
      const {id,level,special}=entry
      assert.ok(!ids.has(id)&&!specials.has(special))
      ids.add(id);specials.add(special)
      assert.ok((tool==='staff'||entry.icon===id)&&entry.detail&&entry.effect)
      assert.ok(entry.limit>0&&entry.radius>=entry.range&&entry.mult>1)
      assert.ok(entry.power>0&&entry.delay>0&&entry.cost>0)
      assert.ok(tool==='sword'?entry.speed===0:entry.speed>0)
      const s=fresh()
      s.gear.bow=true
      initDisciplines(s)
      if(level>1){
        train(s,skill,skillThreshold(level)-1)
        const before=structuredClone(s)
        assert.equal(equipArt(s,tool,id),false)
        assert.equal(bindMove(s,'special',id),false)
        assert.equal(bindMove(s,'spell',id),false)
        assert.deepEqual(s,before)
        train(s,skill,1)
      }
      assert.equal(artLevel(s,tool),level)
      assert.ok(bindMove(s,'special',id))
      assert.equal(bindMove(s,'spell',id),tool==='staff')
      assert.equal(activeTool(s),'sword')
      assert.ok(equipArt(s,tool,id))
      assert.equal(activeTool(s),tool)
      assert.equal(selected(s),entry)
      const saved=JSON.parse(JSON.stringify(s))
      initDisciplines(saved)
      assert.equal(selected(saved),entry)
    }
  }
})

test('shells and arrows train separate skills, and bows need crafting and keep their own slot',()=>{
  const s=fresh()
  train(s,'archery',1200)
  assert.equal(equipArt(s,'gun','rifle'),false)
  assert.equal(artLevel(s,'gun'),1)
  train(s,'marksmanship',1200)
  assert.ok(equipArt(s,'gun','rifle'))
  assert.equal(equipArt(s,'bow','crossbow'),false)
  assert.equal(selected(s).id,'rifle')
  s.gear.bow=true
  assert.ok(equipArt(s,'bow','crossbow'))
  assert.equal(s.slot,6)
  assert.equal(selected(s).id,'crossbow')
  s.slot=0
  assert.equal(selected(s).id,'rifle')
  assert.equal(artLevel(s,'staff'),1)
})

test('foreign IDs, locked techniques and a missing bow cannot bypass the book on load',()=>{
  const s=fresh()
  s.slot=6
  s.arts={staff:'heaven',sword:'rifle',gun:'constructor',bow:'longbow',junk:1}
  initDisciplines(s)
  assert.equal(s.slot,0)
  assert.deepEqual(s.arts,{sword:'sword',gun:'gun',bow:'bow',staff:'staff'})
  for(const [key,id] of [['__proto__','gun'],['sword','gun'],['staff','hell'],['gun','toString']]){
    assert.equal(equipArt(s,key,id),false)
  }
  assert.equal(selected(s).id,'sword')
})

test('gravity affects timing and projectile speed, while rooms keep baseline timing',()=>{
  const s=fresh()
  for(const entry of Object.values(disciplines).flat()){
    const baseline=tempo(s,entry)
    const moon=tempo({...s,inside:'moon'},entry)
    const heavy=tempo({...s,r:1},entry)
    assert.deepEqual(baseline,{delay:entry.delay,speed:entry.speed})
    assert.deepEqual(tempo({...s,r:1,inside:'room-inn'},entry),baseline)
    assert.ok(heavy.delay<baseline.delay&&baseline.delay<moon.delay)
    if(entry.speed)assert.ok(heavy.speed>baseline.speed&&baseline.speed>moon.speed)
    else assert.equal(moon.speed+heavy.speed,0)
  }
})
