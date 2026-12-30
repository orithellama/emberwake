import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {buildEstate} from '../public/homestead.js'
import {realm,directive,workTick,refreshSite} from '../public/realms.js'
import {openSite,resettle} from './estate-fixtures.js'
import {roadShipment} from '../public/caravan.js'
import {warFront,siegeTick,homeWatch} from '../public/provinces.js'
import {roam} from '../public/town.js'
import {alliedSettlement} from '../public/charters.js'

function base(){
  const g=new Game(newGame(413)),s=g.s
  Object.assign(s.bag,{wood:500,ore:300,coin:3000,potion:10,flower:90,shroom:40})
  Object.assign(s.workshop,{planks:45,parts:50,rations:60})
  openSite(g,-190)
  resettle(g,'Kingdom')
  for(const [kind,x] of [['house',-190],['well',110]]){
    s.x=x
    assert.equal(buildEstate(g,kind),'',kind)
  }
  return g
}
const buy=(g,action,index)=>assert.equal(directive(g,action,index),'',action)
const reload=g=>new Game(structuredClone(g.s))
const raid=g=>g.zone.objects.filter(o=>o.raid&&!o.gone)
const payroll=(g,n)=>{for(let i=0;i<n;i++)workTick(g.s,90)}
function roads(g){
  const a=realm(g.s)
  a.rep=60
  buy(g,'depot')
  buy(g,'route',3)
  buy(g,'road',3)
  assert.ok(g.zone.estateSize.endsWith('|road'))
  buy(g,'wall')
  buy(g,'keep')
  buy(g,'army')
  buy(g,'army')
  return a.sites[3]
}

test('families need surplus food, room and a well and stay after a reload',()=>{
  const g=base(),d=realm(g.s).d
  for(const slot of [0,1]){
    buy(g,'workers')
    buy(g,'assign',{slot,job:'grower'})
  }
  payroll(g,12)
  assert.equal(d.civic.arrivals,2)
  assert.equal(d.civic.births,1)
  assert.equal(d.civic.settlers,3)
  assert.ok(d.treasury>0)
  const h=reload(g)
  assert.ok(h.zone.objects.some(o=>o.civic&&!o.patrol&&o.duty))
  buy(h,'welcome')
  payroll(h,5)
  assert.equal(realm(h.s).d.civic.settlers,3)
})

test('shortages cause fever, pausing production until the clinic or medicine helps',()=>{
  const g=base(),d=realm(g.s).d
  buy(g,'workers')
  payroll(g,3)
  assert.equal(d.civic.fever,6)
  const ore=d.storage.ore
  payroll(g,1)
  assert.equal(d.storage.ore,ore)
  buy(g,'treat')
  assert.equal(g.s.bag.potion,8)
  assert.ok(directive(g,'treat'))
  assert.equal(g.s.bag.potion,8)
  payroll(g,3)
  buy(g,'infirmary')
  d.storage.flower=2
  payroll(g,1)
  assert.equal(d.storage.flower,0)
  assert.equal(d.civic.fever,0)
})

test('road agreements, posted guards, allied provinces and tribute',()=>{
  const g=base(),p=roads(g),a=realm(g.s),d=a.d
  buy(g,'agreement',3)
  buy(g,'barracks')
  buy(g,'guard')
  assert.equal(homeWatch(a),1)
  buy(g,'patrol',3)
  assert.equal(homeWatch(a),0)
  assert.ok(roadShipment(g.s,g.s.estates[0],p,.5).route.nodes.length>2)
  buy(g,'stock')
  assert.ok(directive(g,'claim',3))
  g.jump(p.i,p.j)
  assert.ok(g.zone.objects.some(o=>o.civic&&o.patrol))
  buy(g,'claim',3)
  assert.equal(p.v.rule,'crown')
  assert.equal(d.army,0)
  payroll(g,1)
  assert.ok(d.exports&&d.treasury>5)
  const h=reload(g)
  assert.equal(realm(h.s).sites[3].v.rule,'crown')
  buy(h,'patrol',3)
  assert.equal(homeWatch(realm(h.s)),1)
})

test('an occupied border district can be liberated in person, even across saves',()=>{
  const g=base(),p=roads(g),a=realm(g.s)
  a.war=true
  warFront(a,a.beat,0,false,()=>{})
  assert.equal(p.v.rule,'rival')
  g.jump(p.i,p.j)
  buy(g,'claim',3)
  assert.equal(raid(g).length,3)
  g.defeat(raid(g)[0])
  const h=reload(g)
  assert.equal(raid(h).length,2)
  for(const o of raid(h))h.defeat(o)
  assert.equal(realm(h.s).sites[3].v.rule,'crown')
})

test('home guards fight attackers, raid progress saves, victory ends the siege',()=>{
  const g=base(),a=realm(g.s)
  buy(g,'barracks')
  buy(g,'guard')
  a.war=true
  siegeTick(g.s,0,a,a.beat,3,0,()=>{})
  refreshSite(g,g.zone)
  assert.equal(raid(g).length,3)
  const guard=g.zone.objects.find(o=>o.patrol),enemy=raid(g)[0],hp=enemy.hp
  guard.x=enemy.x+10
  guard.y=enemy.y
  g.time+=1
  roam(g,guard,.03)
  assert.ok(enemy.hp<hp)
  g.defeat(enemy)
  const h=reload(g)
  assert.equal(raid(h).length,2)
  for(const o of raid(h))h.defeat(o)
  assert.equal(realm(h.s).d.civic.siege.mode,'')
  assert.equal(realm(h.s).d.civic.victories,1)
  assert.equal(raid(reload(h)).length,0)
})

test('siege losses settle once and a truce can save an undefended town',()=>{
  const g=base(),a=realm(g.s),d=a.d
  d.treasury=200
  a.war=true
  const tick=t=>siegeTick(g.s,0,a,a.beat+t,3,0,()=>{})
  tick(0);tick(4)
  assert.ok(d.losses>0)
  const coins=200-d.losses
  tick(5)
  assert.equal(d.treasury,coins)
  assert.equal(d.civic.siege.mode,'')
  tick(17)
  assert.equal(d.civic.siege.mode,'defend')
  g.jump(0,0)
  buy(g,'treaty')
  assert.equal(d.civic.siege.mode,'')
  assert.equal(d.treasury,coins)
})

test('occupied land cuts commerce and stops a route counting toward an alliance',()=>{
  const g=base(),p=roads(g),a=realm(g.s)
  buy(g,'stock')
  buy(g,'agreement',3)
  assert.ok(alliedSettlement(g.s))
  warFront(a,a.beat,0,false,()=>{})
  assert.equal(p.v.agreement,false)
  assert.equal(alliedSettlement(g.s),false)
  payroll(g,1)
  assert.equal(a.d.stock,5)
  warFront(a,a.beat,0,true,()=>{})
  assert.ok(alliedSettlement(g.s))
  payroll(g,1)
  assert.equal(a.d.stock,4)
})
