import test from 'node:test'
import assert from 'node:assert/strict'
import { Game,newGame } from '../public/game.js'
import { goods,price,trade,realm,nearestSite,directive,incident,workTick,caravan,siteAction } from '../public/realms.js'
import { buildEstate } from '../public/homestead.js'
import { ratify } from '../public/charters.js'
import {openSite} from './estate-fixtures.js'
import { skillThreshold } from '../public/progression.js'
import { practice,points,trades } from '../public/professions.js'
import { findRare,rares } from '../public/scarcity.js'
import { talk } from '../public/town.js'

function setup(seed=413){
  const g=new Game(newGame(seed))
  Object.assign(g.s.bag,{coin:2000,wood:300,ore:300,flower:90,crystal:90,shroom:30})
  return g
}
const load=g=>new Game(JSON.parse(JSON.stringify(g.s)))

test('33 workshop recipes unlock through field XP and never award character or skill XP',()=>{
  const g=setup()
  g.s.skill.ore=192
  assert.equal(g.rank('mining'),3)
  assert.equal(trades.length,33)
  for(const key in g.s.workshop)g.s.workshop[key]=1
  for(const {id,cost,gain} of trades){
    const trained=g.rank(id)>1
    if(!trained)assert.match(practice(g,id,true),/level 2/)
    assert.match(practice(g,id,false),/field/)
    if(!trained)g.train(id,48)
    const xp=points(g.s,id),levelXP=g.s.xp
    for(const k of Object.keys(cost))if(k in g.s.workshop)g.s.workshop[k]+=cost[k]
    const before={...g.s.bag,...g.s.workshop}
    assert.equal(practice(g,id,true),'',id)
    assert.equal(points(g.s,id),xp)
    assert.equal(g.s.xp,levelXP)
    const after={...g.s.bag,...g.s.workshop}
    for(const [k,n] of Object.entries(gain))assert.equal(after[k]-before[k],n,id)
    g.train(id,9_999_999)
    assert.equal(g.rank(id),99)
    assert.equal(points(g.s,id),9_999_999)
  }
  g.s.bag.ore=0
  const snapshot=structuredClone(g.s)
  assert.match(practice(g,'mining',true),/Gather/)
  assert.deepEqual(g.s,snapshot)
  assert.equal(load(g).rank('stealth'),99)
})

test('rare component guarantees survive saving on the final dry attempt',()=>{
  for(const [key,source] of [['resin','tree'],['starheart','ore'],['pearl','night']]){
    const g=setup()
    g.s.drops[key+'Dry']=rares[key].limit-1
    const next=load(g)
    assert.ok(findRare(next,source))
    assert.equal(next.s.drops[key],1)
    assert.equal(next.s.drops[key+'Dry'],0)
  }
})

test('each finite market reprices with demand and a buy followed by a sale cannot mint money',()=>{
  const g=setup(),s=g.s,p=nearestSite(s)
  assert.ok(s.realms.flatMap(a=>a.sites).reduce((sum,v)=>sum+v.pop,0)>3500)
  for(const id in goods){
    p.stock[id]=1
    const high=price(s,id).buy
    p.stock[id]=72
    assert.ok(price(s,id).buy<high)
    for(const war of [true,false])for(const rep of [-100,100])for(let n=1;n<=96;n++){
      realm(s).war=war;realm(s).rep=rep;p.stock[id]=n
      const coins=s.bag.coin=500
      assert.equal(trade(g,id,true),'')
      assert.equal(trade(g,id,false),'')
      assert.ok(s.bag.coin<=coins)
      assert.equal(p.stock[id],n)
    }
    p.stock[id]=0
    assert.equal(trade(g,id,true),'Sold out.')
  }
  const pos=caravan(s)
  s.minutes+=8
  assert.notDeepEqual(caravan(s),pos)
  s.minutes+=180;g.advanceWorld()
  assert.equal(load(g).s.realms[0].beat,Math.floor(s.minutes/180))
})

test('events rotate, resolve once and preserve critical villages when the Reaver razes an outpost',()=>{
  let panel
  const g=setup(),s=g.s,a=realm(s)
  g.emit=(id,data)=>{if(id==='dialog')panel=data}
  const ev=incident(s)
  g.jump(ev.i,ev.j)
  const target=g.zone.objects.find(o=>o.story)
  assert.equal(target.prompt,ev.name)
  const ore=s.bag.ore
  siteAction(g,target)
  const finish=panel.buttons[0][1]
  finish();finish()
  assert.equal(s.bag.ore,ore+5)
  assert.equal(incident(load(g).s).done,true)
  const events=new Set([ev.name])
  for(let n=1;n<=6;n++){
    s.minutes=n*720
    g.advanceWorld()
    const active=incident(s)
    events.add(active.name)
    const z=g.at(active.i,active.j)
    assert.ok(z.objects.some(o=>o.story&&o.prompt===active.name))
    assert.equal(z.objects.filter(o=>o.incident&&o.hp>0).length,active.count)
  }
  assert.equal(events.size,7)
  const town=incident(s).threat,index=a.sites.indexOf(town)
  s.minutes+=720;g.advanceWorld()
  assert.equal(town.health,0)
  assert.ok(a.sites.slice(0,3).every(v=>v.health>0))
  assert.ok(g.at(town.i,town.j).objects.some(o=>o.relief))
  g.jump(0,0,0,-42)
  assert.equal(directive(g,'relief',index),'')
  assert.ok(town.health>0)
  assert.ok(!g.at(town.i,town.j).objects.some(o=>o.relief))
})

test('farm, storage, trade, armies and spaceport progress from a real house with independent payroll',()=>{
  const g=setup(),s=g.s,d=realm(s).d
  const order=(cmd,index)=>assert.equal(directive(g,cmd,index),'',cmd)
  const plots=[['house',-190,-120],['well',110,-120],['garden',210,-120],['market',-190,-30],['bakery',110,-30],['forge',-90,-30],['inn',210,-30]]
  Object.assign(s.workshop,{parts:20,planks:18,pilot:1,seed:1,rations:24})
  g.train('construction',skillThreshold(90))
  s.bag.coin=400000
  s.journey.rep.thorns=55
  assert.equal(g.domain().tier,0)
  openSite(g)
  assert.equal(ratify(g),'')
  for(const [name,x,y] of plots){
    Object.assign(s,{x,y})
    assert.equal(buildEstate(g,name),'')
    if(name==='house'){
      assert.equal(g.domain().tier,1)
      order('farm');order('sow');order('barn');order('cattle')
      order('deposit','ore')
      assert.equal(d.storage.ore,5)
      order('withdraw','ore')
      assert.equal(d.storage.ore,0)
    }
    if(name==='garden')assert.equal(ratify(g),'')
    if(name==='bakery'){
      for(let i=0;i<10;i++)order('workers')
      for(let slot=0;slot<2;slot++)order('assign',{slot,job:'grower'})
      assert.equal(ratify(g),'')
      assert.equal(g.domain().tier,2)
      order('depot');order('route',0);order('route',1);order('stock');order('stock')
      for(let i=0;i<3;i++)workTick(s,90)
      assert.equal(ratify(g),'')
    }
    if(name==='forge'){
      assert.equal(g.domain().tier,3)
      order('wall');order('barracks');order('govern','guild')
      for(let i=0;i<5;i++)order('guard')
      assert.equal(ratify(g),'')
    }
  }
  assert.equal(g.domain().tier,4)
  order('keep')
  for(let i=0;i<8;i++)order('army')
  order('treaty')
  g.jump(...g.goals.city)
  order('recognition')
  openSite(g,-190)
  assert.equal(ratify(g),'')
  assert.equal(g.domain().tier,5)
  assert.match(directive(g,'port'),/Starheart/)
  findRare(g,'vault');order('port');order('fleet')
  assert.equal(g.domain().tier,6)
  assert.equal(s.drops.starheart,0)
  assert.equal(g.domain().defense,43)
  order('ledger');order('route',1)
  realm(s).pact=realm(s).beat
  order('war');order('aid');order('treaty')
  assert.equal(realm(s).war,false)
  assert.ok(directive(g,'war'))
  s.minutes+=360;g.advanceWorld()
  assert.equal(d.stock,4)
  assert.equal(d.treasury,0)
  workTick(s,90)
  assert.equal(d.stock,3)
  assert.ok(d.treasury>0&&d.storage.ore>0)
  order('harvest');order('shear')
  const before=s.bag.coin+d.treasury
  order('ledger');order('ledger')
  assert.equal(s.bag.coin,before)
  assert.equal(load(g).domain().tier,6)
})

test('residents remember personal gifts, betrayal, amends and paid recruitment',()=>{
  let g=setup(),panel
  const visit=()=>{
    g.emit=(id,data)=>{if(id==='dialog')panel=data}
    talk(g,g.zone.objects.find(o=>o.resident))
    press('Family & favors')
  }
  const press=label=>{
    const pick=panel.buttons.find(([name])=>name.startsWith(label))
    assert.ok(pick,label)
    pick[1]()
  }
  const next=()=>{g.s.minutes+=1440;g=load(g);visit()}
  visit();press('Give sunleaf')
  visit();assert.ok(!panel.buttons.some(([name])=>name==='Give sunleaf'))
  next();press('Give sunleaf')
  next();press('Betray family')
  assert.ok(realm(g.s).rep<0)
  next();press('Make amends')
  next();press('Give sunleaf')
  next();press('Give sunleaf')
  visit()
  const balance=g.s.bag.coin
  press('Recruit')
  g=load(g)
  assert.equal(g.s.bag.coin,balance-32)
  assert.ok(g.s.companions.roster.some(c=>c.kind==='recruit'))
})
