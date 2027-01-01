import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {skillDestinations} from '../public/skill-map.js'
import {skillUnlocks} from '../public/skill-unlocks.js'
import {courseById,specialistKill} from '../public/skill-courses.js'
import {performActivity,activities} from '../public/specialist-skills.js'
import {hunts,masterPosts,slayerRecord,slayerTarget,slayerPay,slayerShop} from '../public/slayer-data.js'
import {masterAt,nearbyMaster,placeSlayerMaster,slayerSites} from '../public/slayer.js'
import {trackQuest} from '../public/quest-log.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {walkable} from '../public/art/terrain.js'
import {occupiedBase} from '../public/obstacles.js'
import {raiderGroup} from '../public/raiders.js'

const fresh=()=>new Game(newGame(413))
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const action=(g,key)=>performActivity(g,'slayer',key)
const take=(g,key)=>assert.equal(action(g,key),'',key)
const kill=(g,family)=>specialistKill(g,{kind:'wraith',raider:{family}})
const route=g=>skillDestinations(g).find(r=>r.id==='slayer')
function visit(g,key){
  const m=masterAt(g.s,key)
  g.jump(m.i,m.j)
  const o=g.zone.objects.find(o=>o.slayerMaster===key)
  assert.ok(o,key+' on '+g.s.frontier)
  g.s.x=o.x;g.s.y=o.y
  return o
}
function earn(g,key){
  take(g,key)
  const h=hunts[key]
  for(let n=0;n<h.need;n++)kill(g,h.families[n%h.families.length])
  take(g,'claim')
}
function horde(){
  const g=fresh()
  g.train('slayer',skillThreshold(20))
  visit(g,'harbor')
  for(let n=0;n<3;n++)earn(g,'barrow')
  visit(g,'city')
  take(g,'horde')
  return g
}

test('each world has three stationary, reachable Slayer masters and matching targets for every contract',()=>{
  for(let world=0;world<4+surveys.length;world++){
    const frontier=world<4?undefined:world-4
    const s=Object.assign(newGame(world<4?413:planetSeed(413,frontier)),{frontier,r:world<4?world:surveys[frontier].palette})
    const events=[],g=new Game(s,(...args)=>events.push(args))
    const names=new Set()
    for(const key of Object.keys(masterPosts)){
      const npc=visit(g,key)
      const z=g.zone
      names.add(npc.citizen.name)
      assert.equal(npc.resident,undefined)
      assert.ok(walkable(npc.x,npc.y,z.seed,'',z)&&!occupiedBase(z,npc.x,npc.y,0))
      assert.equal(nearbyMaster(g),key)
      assert.equal(g.nearby,npc)
      assert.equal(g.action,'Slayer master · '+masterAt(s,key).name)
      placeSlayerMaster(s,z)
      assert.equal(z.objects.filter(o=>o.slayerMaster).length,1)
      g.use(npc)
      assert.equal(g.skillGuide,'slayer')
      assert.deepEqual(events.at(-1),['panel','skills'])
    }
    assert.equal(names.size,3)
    for(const h of Object.values(hunts).filter(h=>h.master)){
      const sites=slayerSites(s,h)
      assert.ok(sites.length,h.name+' on '+world)
      const families=new Set(sites.flatMap(site=>raiderGroup(s,site).map(m=>m.family)))
      for(const family of h.families)assert.ok(families.has(family),family+' on '+world)
    }
  }
})

test('enlisting needs the correct NPC, Slayer level and lifetime marks. Buying supplies never removes rank',()=>{
  const g=fresh(),s=g.s
  assert.ok(action(g,'bones'))
  visit(g,'harbor')
  assert.match(action(g,'barrow'),/Slayer 4/)
  assert.ok(action(g,'fieldKit'))
  earn(g,'bones')
  earn(g,'toll')
  assert.equal(slayerRecord(s).rank.name,'Tracker')
  const held=s.bag.potion
  take(g,'fieldKit')
  assert.equal(s.bag.potion,held+3)
  assert.ok(action(g,'fieldKit'))
  const loaded=reload(g)
  assert.equal(slayerRecord(loaded.s).balance,0)
  assert.equal(slayerRecord(loaded.s).rank.name,'Tracker')
  loaded.train('slayer',skillThreshold(25))
  visit(loaded,'harbor')
  assert.match(action(loaded,'cutlass'),/Border patrol/)
  visit(loaded,'city')
  assert.match(action(loaded,'horde'),/Warden/)
  visit(loaded,'village')
  take(loaded,'cutlass')
  assert.ok(action(loaded,'bones'))
  kill(loaded,'bandit')
  assert.equal(slayerTarget(loaded.s).count,0)
  kill(loaded,'pirate')
  assert.equal(slayerTarget(loaded.s).count,1)
  take(loaded,'abandon')
  assert.equal(slayerRecord(loaded.s).streak,0)
  assert.equal(slayerRecord(loaded.s).earned,4)
  assert.equal(slayerTarget(loaded.s),null)
})

test('five hundred zombies share one objective. Unrelated foes, duplicate notifications and replayed claims grant nothing',()=>{
  const g=horde(),s=g.s,c=s.lessons.contract
  const before=s.professions.slayer
  for(const family of ['skeleton','pirate','bandit','zombieBoss','constructor'])kill(g,family)
  for(const flags of [{gone:true},{kind:'cow'},{kind:'pilot'},{incident:true},{raid:true}]){
    specialistKill(g,{...flags,raider:{family:'zombie'}})
  }
  assert.equal(s.professions.slayer,before)
  assert.equal(c.count,0)
  const actor={kind:'wraith',raider:{family:'dragonZombie'}}
  specialistKill(g,actor)
  specialistKill(g,actor)
  assert.equal(c.count,1)
  for(let i=0;i<150;i++)kill(g,'zombie')
  c.pay=1e9
  const other=reload(g)
  assert.equal(other.s.lessons.contract.pay,undefined)
  for(let i=0;i<348;i++)kill(other,'wolfZombie')
  assert.equal(slayerTarget(other.s).count,499)
  assert.ok(action(other,'claim'))
  kill(other,'dragonZombie')
  const done=reload(other)
  assert.deepEqual(slayerTarget(done.s).tally,{zombie:150,wolfZombie:348,dragonZombie:2})
  const amount=done.s.professions.slayer
  kill(done,'wolfZombie')
  assert.equal(done.s.professions.slayer,amount)
  visit(done,'village')
  assert.match(action(done,'claim'),/Crown hunters/)
  assert.equal(route(done).z.type,'city')
  visit(done,'city')
  const coin=done.s.bag.coin
  take(done,'claim')
  assert.equal(done.s.bag.coin,coin+hunts.horde.pay)
  assert.equal(slayerRecord(done.s).earned,75)
  assert.equal(slayerRecord(done.s).rank.name,'Marshal')
  const paid=reload(done),snapshot=structuredClone(paid.s)
  assert.ok(action(paid,'claim'))
  assert.deepEqual(paid.s,snapshot)
})

test('invalid totals, cross-family credit and invented task names cannot become claimable after a load',()=>{
  const g=horde(),c=g.s.lessons.contract
  for(const invalid of [
    {...c,kind:'__proto__'},{...c,kind:'toString'},{...c,count:-1},{...c,count:1.5},
    {...c,count:500},{...c,count:500,tally:{skeleton:500}},
    {...c,count:500,tally:{wolfZombie:300,dragonZombie:199}},
    {...c,count:501,tally:{zombie:501}},{...c,world:99},{kind:'patrol',count:4}
  ]){
    g.s.lessons.contract=invalid
    const clean=reload(g)
    assert.equal(slayerTarget(clean.s),null)
    assert.ok(action(clean,'claim'))
  }
  g.s.lessons.contract={kind:'patrol',count:2}
  assert.equal(slayerTarget(reload(g).s).count,2)
})

test('a pin selects the preferred hunting ground. The atlas and guide follow the same assignment',()=>{
  const g=horde(),s=g.s
  const sites=slayerSites(s)
  assert.deepEqual(new Set(sites.map(p=>p.kind)),new Set(['graveyard','island']))
  for(const p of sites){
    trackQuest(g,{id:'slayer',target:[p.i,p.j],title:p.name})
    const row=route(g)
    assert.deepEqual([row.z.i,row.z.j],[p.i,p.j])
    assert.ok(row.hint.includes(p.name))
    assert.ok(row.hint.includes('0 / 500'))
  }
  take(g,'abandon')
  assert.equal(s.pin,null)
  const guides=skillUnlocks(courseById.slayer,s)
  for(const h of Object.values(hunts))assert.ok(guides.some(u=>u.title===h.name&&u.level===h.level))
  for(const r of slayerShop)assert.ok(activities(g,'slayer').some(o=>o.key===r.id))
})

test('actual graveyard and island encounters advance only the three zombie families on the horde task',()=>{
  const g=horde(),s=g.s
  const observed=new Set()
  let count=0
  for(const site of slayerSites(s)){
    g.jump(site.i,site.j)
    const enemies=g.zone.objects.filter(o=>o.raider)
    assert.ok(enemies.length,site.kind)
    for(const enemy of enemies){
      const family=enemy.raider.family
      observed.add(family)
      if(['zombie','wolfZombie','dragonZombie'].includes(family))count++
      g.hit(enemy,enemy.max*100,'sword')
      assert.ok(enemy.gone)
      g.defeat(enemy)
      assert.equal(s.lessons.contract.count,count,family)
    }
  }
  for(const family of ['zombie','wolfZombie','dragonZombie','skeleton','pirate'])assert.ok(observed.has(family),family)
  assert.equal(reload(g).s.lessons.contract.count,count)
})

test('streak bonuses count completed contracts. A seal doubles the next payment and spending marks never resets a streak',()=>{
  const g=fresh(),s=g.s
  visit(g,'harbor')
  for(let n=0;n<4;n++)earn(g,'bones')
  take(g,'reward')
  take(g,'baitBox')
  assert.equal(slayerRecord(s).streak,4)
  assert.equal(slayerPay(s,hunts.bones,true).bonus,50)
  const coin=s.bag.coin
  earn(g,'bones')
  assert.equal(s.bag.coin,coin+3*hunts.bones.pay)
  for(let n=0;n<4;n++)earn(g,'bones')
  assert.equal(slayerPay(s,hunts.bones,true).coin,4*hunts.bones.pay)
})

test('first-completion trophies survive a reload and never stack duplicate effects',()=>{
  const g=horde()
  for(let i=0;i<500;i++)kill(g,'zombie')
  take(g,'claim')
  g.train('slayer',skillThreshold(60))
  for(const id of ['freebooters','skyfall','lastRites','horde'])earn(g,id)
  const other=reload(g),s=other.s
  s.lessons.souls=0
  for(const family of ['zombie','wolfZombie','dragonZombie'])kill(other,family)
  assert.equal(s.lessons.souls,6)
  const coin=s.bag.coin
  for(const family of ['bandit','pirate'])kill(other,family)
  assert.equal(s.bag.coin,coin+10)
  assert.equal(slayerPay(s,hunts.horde,false).coin,Math.floor(hunts.horde.pay*1.3))
  visit(other,'city')
  take(other,'horde')
  const xp=s.professions.slayer
  const base=hunts.horde.xp+other.rank('slayer')*2+slayerRecord(s).rank.bonus
  kill(other,'dragonZombie')
  assert.equal(s.professions.slayer-xp,base+100)
})
