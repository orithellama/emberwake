import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {buildEstate,estateReady} from '../public/homestead.js'
import {placeCamp} from '../public/build.js'
import {skillThreshold} from '../public/progression.js'
import {openSite} from './estate-fixtures.js'
import {directive,realm,workTick} from '../public/realms.js'
import {alliedSettlement,campLock,nextCharter,ratify,settlementStage,surveyWorks} from '../public/charters.js'

function pilot(){
  const s=newGame(413)
  const g=new Game(s)
  Object.assign(s.bag,{wood:200,ore:200,coin:410000,flower:20})
  Object.assign(s.workshop,{parts:30,rations:50,planks:40})
  openSite(g,210)
  return g
}
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const plot=(g,kind,x,y)=>{
  Object.assign(g.s,{x,y})
  assert.equal(buildEstate(g,kind),'',kind)
}

test('campaign gates run on placement and payment as well as previews',()=>{
  const g=pilot(),s=g.s,before={...s.bag}
  assert.equal(campLock(s,'fire'),'')
  for(const kind of ['camp','tent','snare','chest','rack','bench'])
    assert.match(placeCamp(g,kind,170,-120),/Survival/)
  assert.match(buildEstate(g,'house'),/Construction/)
  assert.match(estateReady(g,'house'),/Construction/)
  assert.match(ratify(g),/Construction/)
  assert.deepEqual(s.bag,before)
  g.train('fishing',skillThreshold(5))
  assert.equal(campLock(s,'tent'),'')
  assert.match(campLock(s,'chest'),/Construction/)
  g.train('construction',skillThreshold(10))
  assert.equal(campLock(s,'chest'),'')
  assert.match(buildEstate(g,'house'),/Construction/)
  s.professions.construction=skillThreshold(15)
  assert.match(buildEstate(g,'house'),/deed/)
  g.jump(0,0)
  assert.match(ratify(g),/wilderness/)
  openSite(g,210)
  assert.equal(ratify(g),'')
  assert.ok(ratify(g))
  assert.equal(s.bag.coin,before.coin-500)
  const again=reload(g)
  plot(again,'house',-190,-120)
  assert.equal(settlementStage(again.s),'Homestead')
  assert.match(estateReady(again,'market'),/Hamlet/)
  assert.equal(realm(again.s).d.charter,1)
})

test('field repairs consume local materials, survive saving and require active play to repeat',()=>{
  const g=pilot(),s=g.s,p=realm(s).sites[1]
  const before={...s.bag}
  assert.match(directive(g,'repairs',1),/Travel/)
  assert.deepEqual(s.bag,before)
  g.jump(p.i,p.j)
  const job=surveyWorks(s,1)
  assert.equal(directive(g,'repairs',1),'')
  assert.equal(s.bag.wood,before.wood-job.cost.wood)
  assert.equal(s.bag.coin,before.coin+job.reward)
  assert.equal(s.professions.construction,52)
  assert.equal(realm(s).rep,3)
  s.minutes+=1440
  const again=reload(g)
  assert.match(directive(again,'repairs',1),/Next job/)
  workTick(again.s,720)
  assert.equal(directive(again,'repairs',1),'')
})

test('a campaign kingdom needs a productive village, routes, government, army and royal recognition',()=>{
  const g=pilot(),s=g.s,d=realm(s).d
  const order=(cmd,arg)=>assert.equal(directive(g,cmd,arg),'',cmd)
  const sign=name=>{
    assert.equal(ratify(g),'',name)
    assert.equal(settlementStage(s),name)
  }
  s.professions.construction=skillThreshold(90)
  assert.equal(ratify(g),'')
  plot(g,'house',-190,-120)
  plot(g,'well',110,-120)
  plot(g,'garden',210,-120)
  assert.match(ratify(g),/Standing/)
  s.journey.rep.thorns=55
  sign('Hamlet')
  plot(g,'market',-190,-30)
  plot(g,'bakery',110,-30)
  assert.match(nextCharter(s).issue,/Villagers/)
  for(let i=0;i<10;i++)order('workers')
  for(let slot=0;slot<2;slot++)order('assign',{slot,job:'grower'})
  sign('Village')
  order('depot')
  order('route',0)
  order('route',1)
  order('stock')
  order('stock')
  assert.match(ratify(g),/Deliveries/)
  for(let i=0;i<3;i++)workTick(s,90)
  assert.equal(d.exports,6)
  sign('Town')
  order('wall')
  order('barracks')
  for(let i=0;i<5;i++)order('guard')
  assert.match(ratify(g),/Government/)
  const defense=g.domain().defense
  order('govern','marshal')
  assert.ok(directive(g,'govern','guild'))
  assert.equal(g.domain().defense,defense+12)
  sign('City')
  order('keep')
  for(let i=0;i<8;i++)order('army')
  assert.ok(directive(g,'war'))
  assert.match(ratify(g),/Recognition/)
  order('treaty')
  assert.match(directive(g,'recognition'),/Visit/)
  g.jump(...g.goals.city)
  order('recognition')
  assert.match(ratify(g),/Return home/)
  openSite(g,-190)
  sign('Kingdom')
  assert.ok(alliedSettlement(reload(g).s,0))
  order('route',0)
  order('route',1)
  assert.equal(alliedSettlement(s),false)
  assert.equal(settlementStage(s),'Kingdom')
})

test('reloading a settlement preserves its charter without granting new rights for extra plots',()=>{
  const g=pilot()
  g.train('construction',skillThreshold(35))
  assert.equal(ratify(g),'')
  plot(g,'house',-190,-120)
  plot(g,'well',110,-120)
  plot(g,'garden',210,-120)
  const home=reload(g)
  assert.equal(settlementStage(home.s),'Homestead')
  assert.match(estateReady(home,'market'),/Hamlet/)
  home.s.journey.rep.thorns=15
  assert.equal(ratify(home),'')
  plot(home,'market',-190,-30)
  plot(home,'bakery',110,-30)
  assert.match(directive(home,'depot'),/requirements/)
  for(let i=0;i<10;i++)assert.equal(directive(home,'workers'),'')
  assert.equal(ratify(home),'')
  const again=reload(home)
  assert.equal(settlementStage(again.s),'Village')
  assert.equal(again.domain().tier,2)
  assert.equal(directive(again,'depot'),'')
  plot(again,'forge',-90,-30)
  assert.equal(settlementStage(again.s),'Village')
  assert.equal(nextCharter(again.s).name,'Town')
})
