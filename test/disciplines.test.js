import test from 'node:test'
import assert from 'node:assert/strict'
import {activeTool,artLevel,disciplines,equipArt,initDisciplines,selected,tempo} from '../public/disciplines.js'
import {train} from '../public/professions.js'

const fresh=()=>({r:0,inside:'',slot:0,style:'sword',mastery:{sword:0,staff:0,gun:0},gear:{}})

test('old saves keep their weapon, original timings and resource costs',()=>{
  const s=fresh()
  s.style='gun'
  initDisciplines(s)
  assert.deepEqual(s.arts,{sword:'sword',gun:'gun',bow:'bow',staff:'staff'})
  assert.equal(selected(s).id,'gun')
  for(const [tool,range,delay,cost] of [['sword',39,.31,4],['gun',139,.24,2],['staff',109,.63,7],['bow',122,.55,4]]){
    const art=selected(s,tool)
    assert.deepEqual([art.id,art.range,art.delay,art.cost,art.power],[tool,range,delay,cost,1])
  }
  assert.equal(selected(s,'staff').element,'cycle')
  for(const slot of [1,2]){
    s.slot=slot
    assert.equal(activeTool(s),'sword')
  }
})

test('each combat art becomes available at its exact mastery threshold',()=>{
  const ids=new Set(),specials=new Set()
  assert.deepEqual(disciplines.staff.map(a=>a.element),['cycle','air','water','earth','spark','fire','ice','firewave','death','hell','heaven'])
  for(const [tool,list] of Object.entries(disciplines)){
    const skill={sword:'swordsmanship',staff:'magic',bow:'archery',gun:'archery'}[tool]
    assert.equal(list.length,tool==='staff'?11:3)
    for(const entry of list){
      const {id,level,special}=entry
      assert.ok(!ids.has(id)&&!specials.has(special))
      ids.add(id);specials.add(special)
      assert.ok(entry.icon===id&&entry.detail&&entry.effect)
      assert.ok(entry.limit>0&&entry.radius>=entry.range&&entry.mult>1)
      assert.ok(entry.power>0&&entry.delay>0&&entry.cost>0)
      assert.ok(tool==='sword'?entry.speed===0:entry.speed>0)
      const s=fresh()
      s.gear.bow=true
      if(level>1){
        train(s,skill,24*(level-1)**2-1)
        const before=structuredClone(s)
        assert.equal(equipArt(s,tool,id),false)
        assert.deepEqual(s,before)
        train(s,skill,1)
      }
      assert.equal(artLevel(s,tool),level)
      assert.ok(equipArt(s,tool,id))
      assert.equal(activeTool(s),tool)
      assert.equal(selected(s),entry)
      const saved=JSON.parse(JSON.stringify(s))
      initDisciplines(saved)
      assert.equal(selected(saved),entry)
    }
  }
})

test('archery is shared, but bows need crafting and keep their own slot',()=>{
  const s=fresh()
  train(s,'archery',600)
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
