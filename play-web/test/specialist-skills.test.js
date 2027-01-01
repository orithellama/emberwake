import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold as xp,xpCap} from '../public/progression.js'
import {masteries,combatLevel} from '../public/hero.js'
import {gearInfo,gearSkill,gearRequirement} from '../public/gear.js'
import {points,practice} from '../public/professions.js'
import {courses} from '../public/skill-courses.js'
import {performActivity as doIt,activities,medicineAid,trainTravel,travelPace} from '../public/specialist-skills.js'
import {skillDestinations} from '../public/skill-map.js'
import {skillUnlocks} from '../public/skill-unlocks.js'
import {routeUnlocks} from '../public/travel-routes.js'
import {skillRows} from '../public/skill-panel.js'
import {publicProgress} from '../online/rankings.js'

const fresh=()=>new Game(newGame(413))
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const use=(g,id,key)=>assert.equal(doIt(g,id,key),'',id+' · '+key)
const near=(g,kind)=>{
  const o=g.zone.objects.find(o=>!o.gone&&o.kind===kind)
  g.s.x=o.x;g.s.y=o.y+12
}

test('legacy capes and XP stay with the original skills. All nine new awards survive a reload',()=>{
  const g=fresh(),{s}=g
  g.train('archery',xp(40))
  assert.equal(g.rank('marksmanship'),1)
  g.train('fire',xpCap)
  s.hero.cape=27
  delete s.lessons
  const loaded=reload(g)
  assert.equal(loaded.s.hero.cape,27)
  assert.deepEqual(masteries(loaded.s).slice(24,27).map(t=>t.name),['Combat','Crafting','Firemaking'])
  const before=combatLevel(loaded.s)
  for(const [i,t] of courses.entries()){
    const cape=28+i
    assert.equal(loaded.rank(t.id),1)
    loaded.s.hero.cape=cape
    assert.equal(reload(loaded).s.hero.cape,0)
    loaded.train(t.id,xpCap)
    assert.equal(masteries(loaded.s)[cape-1].name,t.name)
    assert.equal(reload(loaded).s.hero.cape,cape)
    assert.ok(publicProgress(loaded.s).skills.some(m=>m.id===t.id&&m.level===99&&m.xp===xpCap))
  }
  assert.ok(combatLevel(loaded.s)>before)
  assert.equal(loaded.rank('archery'),40)
})

test('travel only counts actual distance and keeps walking and ocean experience separate',()=>{
  const g=fresh(),{s}=g
  s.lessons.steps=199.75
  g.tick(.016)
  assert.equal(points(s,'agility'),0)
  g.tick(.016,1,0)
  assert.equal(points(s,'agility'),4)
  s.companions.riding=true
  trainTravel(g,1000,false)
  assert.equal(points(s,'agility'),4)
  s.companions.riding=false
  trainTravel(g,198.5,true)
  const other=reload(g)
  trainTravel(other,1.5,true)
  assert.equal(points(other.s,'sailing'),10)
  assert.equal(points(other.s,'agility'),4)
  trainTravel(other,2200,false)
  assert.equal(travelPace(other,false),1)
  use(other,'agility','reward')
  assert.equal(travelPace(other,false),1.08)
  assert.ok(doIt(other,'agility','reward'))
  use(other,'agility','tool')
  assert.equal(travelPace(other,false),1)
  const stamina=other.s.adventure.stamina
  use(other,'agility','vault')
  assert.equal(other.s.adventure.stamina,stamina-12)
})

test('thieving needs the right target and play time, and a save cannot skip the wait',()=>{
  const g=fresh()
  const coin=g.s.bag.coin
  g.s.x=-200;g.s.y=110
  assert.ok(doIt(g,'thieving','villager'))
  near(g,'villager')
  assert.match(doIt(g,'thieving','bank'),/Thieving 8/)
  use(g,'thieving','villager')
  assert.equal(g.s.bag.coin,coin+4)
  assert.equal(g.rank('thieving'),1)
  g.s.minutes+=10000
  const other=reload(g)
  near(other,'villager')
  assert.match(doIt(other,'thieving','villager'),/Lie low/)
  other.s.workMinutes+=30
  use(other,'thieving','villager')
  other.s.workMinutes+=30
  use(other,'thieving','villager')
  assert.equal(other.rank('thieving'),2)
  use(other,'thieving','reward')
  assert.equal(other.s.lessons.equipped,'thieving')
})

test('fletching makes wearable weapons but never teaches their combat technique',()=>{
  const g=fresh(),{s}=g
  Object.assign(s.bag,{wood:60,ore:60,crystal:20,coin:290})
  assert.match(doIt(g,'fletching','bow0'),/Fletching 2/)
  for(let i=0;i<5;i++)use(g,'fletching','arrows')
  assert.equal(points(s,'fletching'),60)
  assert.equal(s.bag.wood,55)
  use(g,'fletching','reward')
  use(g,'fletching','arrows')
  assert.equal(s.workshop.quiver,7)
  use(g,'fletching','bow0')
  assert.equal(s.gear.bow,1)
  assert.match(doIt(g,'fletching','bow0'),/already/)
  g.train('fletching',xp(12))
  use(g,'fletching','bow2')
  const item=gearInfo(s.armory.owned[0].id)
  assert.equal(item.slot,'crossbow')
  s.level=40
  assert.match(gearRequirement(s,item),/Archery/)
  for(const id of ['archery','woodcutting','smithing','marksmanship'])assert.equal(points(s,id),0)
  g.train('archery',xp(10))
  assert.equal(gearRequirement(s,item),'')
  use(g,'marksmanship','pistol')
  assert.equal(s.style,'gun')
  g.train('marksmanship',96)
  use(g,'marksmanship','reward')
  assert.equal(practice(g,'marksmanship',true),'')
  assert.equal(s.workshop.quiver,9)
  use(g,'fletching','arrows')
  assert.equal(s.workshop.quiver,10)
})

test('contracts count only matching new kills, pay once and unlock a unique quarry outside safe zones',()=>{
  const g=fresh()
  use(g,'slayer','patrol')
  for(let i=0;i<3;i++)g.defeat({kind:'slime',hp:0,max:30,x:12,y:5,id:'test'+i})
  const loaded=reload(g),coin=loaded.s.bag.coin
  assert.equal(loaded.s.lessons.contract.count,3)
  use(loaded,'slayer','claim')
  assert.equal(loaded.s.bag.coin,coin+24)
  assert.ok(doIt(loaded,'slayer','claim'))
  loaded.train('slayer',xp(12))
  use(loaded,'slayer','night')
  loaded.defeat({kind:'slime',hp:0,max:30,x:12,y:5,id:'ordinary'})
  assert.equal(loaded.s.lessons.contract.count,0)
  use(loaded,'slayer','abandon')
  use(loaded,'slayer','quarry')
  loaded.s.workshop.bait=2
  assert.match(doIt(loaded,'slayer','lure'),/wilderness/)
  const {z}=skillDestinations(loaded).find(r=>r.id==='slayer')
  loaded.jump(z.i,z.j)
  use(loaded,'slayer','lure')
  assert.ok(doIt(loaded,'slayer','lure'))
  assert.equal(loaded.s.workshop.bait,1)
  const elite=loaded.zone.objects.find(o=>o.quarry)
  loaded.tick(.05)
  loaded.defeat(elite)
  use(loaded,'slayer','claim')
  use(loaded,'slayer','reward')
  assert.equal(loaded.s.lessons.equipped,'slayer')
})

test('prayer protects actual hits, and necromancy consumes souls and curse charges on strikes',()=>{
  const g=fresh(),{s}=g
  s.bag.flower=3
  assert.ok(doIt(g,'prayer','vow'))
  near(g,'shrine')
  use(g,'prayer','vow')
  assert.ok(doIt(g,'prayer','vow'))
  assert.equal(s.bag.flower,2)
  const hp=s.hp
  g.hurt=0
  g.takeHit(10)
  assert.equal(s.hp,hp-8)
  g.takeHit(10)
  assert.equal(s.lessons.ward,1)
  assert.ok(doIt(g,'necromancy','shade'))
  g.defeat({kind:'slime',hp:0,max:30,x:14,y:12,id:'soul'})
  use(g,'necromancy','shade')
  assert.equal(s.lessons.souls,0)
  const enemy={kind:'slime',hp:300,max:300,x:14,y:20}
  g.hit(enemy,10,'sword')
  assert.equal(enemy.hp,287)
  assert.equal(points(s,'necromancy'),16)
  assert.equal(s.lessons.shade,2)
  g.hit(enemy,5,'sword');g.hit(enemy,5,'sword')
  g.train('necromancy',xp(5))
  s.lessons.souls=3
  use(g,'necromancy','specter')
  g.hit(enemy,5,'sword')
  assert.ok(enemy.chilledUntil>g.time)
  assert.equal(s.lessons.shade,11)
})

test('medicine needs wounds, successful tonics or accepted co-op aid, with a saved cooldown',()=>{
  const g=fresh(),{s}=g
  s.bag.flower=2
  assert.ok(doIt(g,'medicine','wrap'))
  g.hot(3)
  assert.equal(points(s,'medicine'),0)
  s.hp=1
  use(g,'medicine','wrap')
  assert.equal(s.hp,17)
  g.hot(3)
  assert.equal(points(s,'medicine'),20)
  assert.equal(medicineAid(g),true)
  const other=reload(g)
  assert.equal(medicineAid(other),false)
  other.s.workMinutes+=60
  assert.equal(medicineAid(other),true)
  use(other,'medicine','reward')
  other.s.hp=1
  use(other,'medicine','wrap')
  assert.equal(other.s.hp,29)
  other.train('medicine',xp(6))
  Object.assign(other.s.bag,{flower:2,shroom:2,crystal:1})
  use(other,'medicine','antidote')
  other.hurt=0
  other.takeHit(10,{kind:'thornling',native:{shape:'spider'},x:10,y:10})
  assert.equal(other.s.hp,22)
  assert.equal(other.s.lessons.antidote,5)
})

test('sailing voyages persist, return a fish and double exploration XP only once',()=>{
  const g=fresh()
  g.s.bag.wood=24
  g.s.workshop.bait=3
  use(g,'sailing','send')
  assert.ok(doIt(g,'sailing','send'))
  g.s.minutes+=100
  assert.match(doIt(g,'sailing','return'),/At sea/)
  const loaded=reload(g),s=loaded.s
  s.workMinutes+=60
  use(loaded,'sailing','return')
  assert.equal(points(s,'sailing'),28)
  assert.equal(s.fishing.held[0],1)
  assert.equal(points(s,'fishing'),0)
  assert.ok(doIt(loaded,'sailing','return'))
  loaded.train('sailing',xp(5))
  for(const bonus of [2,1]){
    const before=points(s,'sailing')
    use(loaded,'sailing','island1')
    s.workMinutes+=120
    use(loaded,'sailing','return')
    assert.equal(points(s,'sailing')-before,bonus*110)
  }
  use(loaded,'sailing','reward')
  use(loaded,'sailing','send')
  assert.equal(s.lessons.voyage-s.workMinutes,30)
})

test('the level guide and training buttons use live skill, weapon and route requirements',()=>{
  const g=fresh()
  const guides=Object.fromEntries(skillRows(g.s).map(t=>[t.id,skillUnlocks(t,g.s)]))
  for(const r of routeUnlocks)assert.ok(guides[r.skill].some(u=>u.level===r.level&&u.title===r.name))
  for(const t of courses){
    assert.ok(guides[t.id].some(u=>u.title===t.quest))
    for(const a of activities(g,t.id))if(a.min>1)assert.ok(guides[t.id].some(u=>u.level===a.min),a.name)
  }
  for(const id of ['archery','magic','marksmanship','swordsmanship']){
    const weapons=guides[id].filter(u=>u.gear&&!u.gear.uniform)
    assert.ok(weapons.some(u=>u.level===40))
    for(const u of weapons){
      assert.equal(gearSkill(u.gear).id,id)
      assert.equal(gearSkill(u.gear).level,u.level)
    }
  }
})
