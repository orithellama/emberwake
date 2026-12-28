import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {buildEstate,renameEstate,townPlans} from '../public/homestead.js'
import {employee,jobs} from '../public/household.js'
import {moveStack} from '../public/pack.js'
import {realm,directive,workTick} from '../public/realms.js'
import {rawId} from '../public/harvests.js'
import {occupiedBase} from '../public/obstacles.js'
import {onRoute,terrainBlock} from '../public/art/continents.js'
import {buyDeed,resettle} from './estate-fixtures.js'

function site(r=0,stage){
  const g=new Game({...newGame(413),r})
  Object.assign(g.s.bag,{wood:200,ore:100,coin:500,shroom:40})
  g.jump(r===1?-2:-1,0,0,-120)
  if(stage)resettle(g,stage)
  else buyDeed(g)
  g.s.x=-190
  return g
}
const build=(g,kind)=>assert.equal(buildEstate(g,kind,{auto:true,name:'Moon Vale'}),'',kind)
const order=(g,cmd,index)=>assert.equal(directive(g,cmd,index),'',cmd)
const assign=(g,slot,job)=>order(g,'assign',{slot,job})
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))

test('naming, doorstep, automatic expansion, defenses and a working bank all survive a reload',()=>{
  const g=site(0,'Town')
  assert.ok(buildEstate(g,'house',{name:'<not a name>'}))
  assert.equal(g.s.bag.coin,500)
  build(g,'house')
  assert.equal(g.zone.estateName,'Moon Vale')
  assert.equal(renameEstate(g,'  Dusk’s   End  '),'')
  assert.equal(g.s.waystones[g.zone.key].name,'Dusk’s End')
  assert.ok(renameEstate(g,'x'.repeat(25)))
  assert.ok(buildEstate(g,'bank',{auto:true}))
  order(g,'wall')
  assert.equal(g.domain().defense,12)
  assert.ok(directive(g,'wall'))
  for(const kind of ['market','bank','well','garden','forge','inn','bakery','library','chapel','guild'])build(g,kind)
  const loaded=reload(g)
  assert.equal(loaded.s.estates[0].plots.length,Object.keys(townPlans).length)
  assert.equal(loaded.zone.estateName,'Dusk’s End')
  const walls=loaded.zone.objects.filter(o=>o.fortified)
  assert.ok(walls.length>0)
  for(const o of walls){
    assert.equal(onRoute(loaded.zone,o.x,o.y),false)
    assert.equal(terrainBlock(loaded.zone,o.x,o.y),'')
    assert.equal(occupiedBase(loaded.zone,o.x,o.y),true)
  }
  assert.equal(moveStack(loaded,'wood',false,1),false)
  const bank=loaded.zone.objects.find(o=>o.kind==='bank')
  loaded.move(bank.x,bank.y+21)
  loaded.use()
  assert.equal(loaded.s.inside,'room-bank')
  assert.ok(loaded.zone.objects.some(o=>o.service==='bank'))
  assert.equal(moveStack(loaded,'wood',false,1),true)
  assert.equal(moveStack(loaded,'wood',true,1),true)
  loaded.leaveRoom()
  assert.equal(moveStack(loaded,'wood',false,1),false)
})

test('villagers keep their names, work shifts and jobs when buildings are added and the save is reloaded',()=>{
  const g=site(),s=g.s,d=realm(s).d
  build(g,'house')
  order(g,'workers')
  order(g,'workers')
  const before=s.bag.coin
  assert.ok(directive(g,'workers'))
  assert.equal(s.bag.coin,before)
  const first=employee(s,0)
  build(g,'well')
  assert.deepEqual(employee(s,0),first)
  order(g,'workers')
  order(g,'workers')
  assign(g,0,'grower')
  assign(g,1,'logger')
  assign(g,2,'herbalist')
  const names=g.zone.objects.filter(o=>o.employee!==undefined).map(o=>o.citizen.name)
  assert.equal(new Set(names).size,4)
  const old=d.morale
  s.minutes+=500
  workTick(s,29)
  assert.equal(d.storage.wood,0)
  workTick(s,1)
  assert.equal(d.storage.wood,1)
  assert.equal(d.storage.ore,1)
  assert.equal(d.storage.flower,1)
  assert.equal(d.pantry,0)
  assert.ok(d.morale>old)
  assign(g,3,'sentry')
  assert.equal(g.domain().defense,3)
  const next=reload(g)
  assert.deepEqual(realm(next.s).d.jobs,d.jobs)
  for(const o of next.zone.objects.filter(o=>o.employee!==undefined)){
    assert.equal(o.citizen.name,names[o.employee])
    assert.equal(o.duty,jobs[d.jobs[o.employee]])
  }
  const wood=next.s.bag.wood
  order(next,'ledger')
  order(next,'ledger')
  assert.equal(next.s.bag.wood,wood+1)
})

test('starving miners strike, cooks restore happiness, and repeated reassignment never creates XP or items',()=>{
  const g=site(),s=g.s,d=realm(s).d
  build(g,'house')
  order(g,'workers')
  d.morale=32
  workTick(s,90)
  assert.equal(d.storage.ore,0)
  assert.equal(d.morale,23)
  const xp=s.professions.diplomacy
  for(let i=0;i<5;i++){assign(g,0,'logger');assign(g,0,'grower')}
  assert.equal(d.storage.wood,0)
  assert.equal(d.pantry,0)
  order(g,'feed')
  assert.equal(s.bag.shroom,38)
  assert.equal(s.professions.diplomacy,xp)
  for(let i=0;i<4;i++)workTick(s,90)
  assert.equal(d.pantry,8)
  assert.equal(d.morale,31)
  assign(g,0,'miner')
  workTick(s,90)
  assert.equal(d.storage.ore,1)
})

test('hiring and feeding are local, malformed assignments are rejected and existing miners migrate',()=>{
  const g=site()
  build(g,'house')
  order(g,'workers')
  for(const value of [null,{}, {slot:1,job:'miner'}, {slot:0,job:'__proto__'}, {slot:-1,job:'grower'}])assert.ok(directive(g,'assign',value))
  g.jump(0,0)
  assert.ok(directive(g,'workers'))
  assert.ok(directive(g,'feed'))
  assert.ok(directive(g,'assign',{slot:0,job:'grower'}))
  const d=realm(g.s).d
  d.pantry=999
  delete d.jobs
  const next=realm(reload(g).s).d
  assert.equal(next.pantry,60)
  assert.deepEqual(next.jobs,['miner'])
})

test('worker deliveries use the planet’s own ore and timber',()=>{
  const g=site(1)
  build(g,'house')
  order(g,'workers')
  order(g,'workers')
  assign(g,1,'logger')
  workTick(g.s,90)
  order(g,'ledger')
  for(const k of ['ore','tree']){
    const local=rawId(g.s,k)
    assert.equal(g.s.bag[local],1)
  }
})
