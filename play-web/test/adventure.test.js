import test from 'node:test'
import assert from 'node:assert/strict'
import { Game,newGame } from '../public/game.js'
import {advanceShots} from '../public/combat.js'
import { adventurePages,guard,sneak,supply,spend,pace,target,tickAdventure,storm,incoming,outgoing,rest } from '../public/adventure.js'
import { bloodMoon,nightState,updateNight,generatorPoint } from '../public/night.js'
import { steer } from '../public/enemies.js'
import { windUp } from '../public/bosses.js'
import { W } from '../public/world.js'
import { ingredientPlan } from '../public/harvests.js'

function wild(){
  const g=new Game(newGame(10))
  g.jump(-4,-4);g.zone.objects=[];g.hurt=0
  g.s.minutes=720
  return g
}
test('legacy saves get supplies and malformed equipment cannot inject stats or portable shelter',()=>{
  const g=wild(),a=g.s.adventure
  assert.equal(a.water,3)
  assert.equal(a.stamina,100)
  assert.equal(a.temperature,50)
  Object.assign(a,{outfit:'cloak',light:'lantern',kit:{dynamo:true},edge:600,mana:-4,element:'constructor',
    generator:{r:0,i:5,j:3,x:1e6,y:0,inside:''},condition:{sword:Infinity}})
  const b=new Game(g.s).s.adventure
  assert.deepEqual([b.outfit,b.light,b.edge,b.mana,b.element,b.generator,b.condition.sword],['none','none',20,0,'cycle',null,100])
})
test('survival shows missing local ingredients and charges exact available stacks for food, kit and maintenance',()=>{
  const g=wild(),{s}=g,a=s.adventure
  g.jump(0,0,0,0,'',1)
  Object.assign(s.bag,{shroom:0,raw1shroom:2,raw1flower:1,raw1ore:2,raw3tree:1})
  assert.deepEqual(ingredientPlan(s,{wood:2,ore:3,flower:1}),{raw1tree:1,raw3tree:1,raw1ore:3,raw1flower:1})
  const before=structuredClone(s.bag)
  assert.equal(supply(g,'cloak'),false)
  assert.deepEqual(s.bag,before)
  a.hunger=50
  assert.ok(supply(g,'snack'))
  assert.ok(supply(g,'rations'))
  assert.ok(supply(g,'torch'))
  assert.ok(supply(g,'hone'))
  a.condition.sword=30
  assert.ok(supply(g,'repair:sword'))
  assert.equal(a.condition.sword,100)
  for(const key of ['wood','shroom','flower','ore','raw1shroom','raw1flower','raw1ore','raw3tree'])assert.equal(s.bag[key],0)
})

test('rations, refill, shelter and rest recover separate needs and obey resource costs',()=>{
  const g=wild(),a=g.s.adventure
  g.walking=true
  tickAdventure(g,85)
  assert.ok(a.hunger>0&&a.thirst>0&&a.exhaustion>0)
  assert.ok(supply(g,'drink'));assert.equal(a.water,2)
  assert.ok(supply(g,'eat'));assert.equal(a.rations,1)
  assert.equal(supply(g,'eat'),false)
  assert.equal(supply(g,'rations'),false)
  assert.equal(g.s.bag.shroom,3)
  g.s.bag.flower=1
  assert.ok(supply(g,'rations'));assert.equal(g.s.bag.flower,0)
  a.mana=a.stamina=0
  rest(g)
  assert.deepEqual([a.exhaustion,a.stamina,a.mana],[0,100,100])
  g.jump(0,0)
  assert.ok(supply(g,'fill'))
  assert.equal(a.water,3)
  tickAdventure(g,90)
  assert.equal(a.hunger,0)
})
test('pressure suits prolong lunar trips, resist shock and save oxygen on B3',()=>{
  const g=wild(),a=g.s.adventure
  g.jump(0,0,0,0,'moon')
  tickAdventure(g,100)
  const plain=a.oxygen
  assert.ok(plain<40&&a.temperature<20)
  g.s.bag.ore=3
  assert.ok(supply(g,'suit'))
  assert.ok(supply(g,'breathe'));assert.equal(a.air,0)
  tickAdventure(g,100)
  assert.ok(a.oxygen>plain&&a.temperature===50)
  assert.equal(incoming(g,10,{element:'spark'}),5.5)
  g.jump(-4,-4,0,0,'deep3');g.zone.objects=[]
  const start=a.oxygen
  tickAdventure(g,1)
  assert.ok(a.oxygen<start)
  a.oxygen=0
  g.hurt=0
  const hp=g.s.hp
  tickAdventure(g,.01);g.time+=10;tickAdventure(g,.01)
  assert.ok(g.s.hp<hp)
})
test('torch, lantern and generator illuminate night with distinct shelter and persistence rules',()=>{
  const g=wild(),a=g.s.adventure
  g.s.minutes=1320;g.s.bag.ore=8;g.s.bag.wood=4;g.s.bag.crystal=5
  g.s.x=W/2-5
  assert.ok(supply(g,'torch'))
  const dusk=nightState(g)
  assert.ok(!dusk.safe&&dusk.darkness<1)
  tickAdventure(g,181)
  assert.equal(a.light,'none')
  assert.ok(supply(g,'lantern'));assert.ok(nightState(g).darkness<dusk.darkness)
  assert.ok(supply(g,'dynamo'))
  assert.ok(nightState(g).safe)
  g.jump(-3,-4,-W/2+5,0)
  assert.equal(generatorPoint(g.s).d,10)
  const next=new Game(JSON.parse(JSON.stringify(g.s)))
  assert.equal(generatorPoint(next.s).d,10)
  assert.ok(nightState(next).safe)
  next.jump(-3,-4,0,10,'deep2')
  assert.equal(generatorPoint(next.s),null)
  const ore=next.s.bag.ore
  assert.ok(supply(next,'dynamo'))
  assert.equal(next.s.bag.ore,ore)
  assert.equal(generatorPoint(next.s).d,0)
})
test('the fourth evening sends a faster blood hunt that lasts until dawn',()=>{
  const g=wild()
  g.s.minutes=1440*3+1200
  assert.ok(bloodMoon(g.s))
  updateNight(g,8)
  for(let i=0;i<5;i++)updateNight(g,9)
  assert.equal(g.zone.objects.filter(o=>o.blood).length,5)
  g.s.minutes=1440*4+60
  assert.ok(bloodMoon(g.s))
  g.s.minutes+=240
  updateNight(g,1)
  assert.equal(g.zone.objects.length,0)
  assert.ok(!bloodMoon(g.s))
})
test('storm telegraphs are fixed to the floor, dodgeable and cancelled by nearby shelter',()=>{
  const g=wild()
  while(!storm(g)&&g.s.minutes<40000)g.s.minutes+=90
  assert.ok(storm(g))
  tickAdventure(g,.01)
  g.time=8;tickAdventure(g,.01)
  assert.ok(g.tempest)
  const hp=g.s.hp
  g.s.x+=40;g.time+=2;tickAdventure(g,.01)
  assert.equal(g.s.hp,hp)
  g.time+=14;tickAdventure(g,.01)
  g.time+=2;tickAdventure(g,.01)
  assert.ok(g.s.hp<hp)
  g.time+=14;tickAdventure(g,.01)
  g.zone.objects.push({kind:'fire',x:g.s.x,y:g.s.y})
  tickAdventure(g,.01)
  assert.equal(g.tempest,null)
})
test('directional melee, opening backstab, timed parry, ordinary block and flanking hits',()=>{
  const g=wild(),e={kind:'demon',x:28,y:0,facing:1,homeX:28,homeY:0,phase:0},rear={...e,x:-19}
  g.face=[1,0];g.walking=true
  assert.equal(target(g,[rear,e]),e)
  assert.equal(target(g,[rear]),undefined)
  sneak(g);assert.ok(pace(g)<1)
  steer(g,e,.01)
  assert.ok(!e.alert)
  assert.equal(outgoing(g,e,10,'sword'),26)
  assert.equal(g.s.adventure.stealth,false)
  assert.ok(guard(g))
  assert.equal(incoming(g,10,e),0)
  assert.ok(e.stunned)
  assert.equal(outgoing(g,e,10,'sword'),17)
  assert.equal(guard(g),false)
  g.time=2;assert.ok(guard(g))
  g.time+=.45
  assert.equal(incoming(g,10,rear),10)
  assert.equal(incoming(g,10,e),3)
})
test('actual attacks consume resources, hone blades, respect durability and chain elements',()=>{
  const g=wild(),a=g.s.adventure,e={kind:'demon',x:0,y:26,hp:500,max:500}
  g.zone.objects.push(e)
  g.s.bag.ore=2
  assert.ok(supply(g,'hone'))
  g.attack()
  assert.ok(a.condition.sword<100&&a.stamina<100&&a.edge===19)
  a.condition.sword=0;a.edge=0
  assert.equal(outgoing(g,e,20,'sword'),13)
  assert.ok(supply(g,'repair:sword'));assert.equal(a.condition.sword,100)
  assert.equal(g.s.bag.ore,0)
  g.s.style='staff';g.cd=0;g.attack()
  assert.equal(e.infusion,undefined)
  advanceShots(g,.1)
  assert.equal(e.infusion.type,'frost')
  assert.ok(e.chilledUntil>0)
  g.cd=0;g.attack()
  advanceShots(g,.1)
  assert.ok(e.stunned)
  assert.equal(a.mana,86)
  a.mana=2;g.cd=0
  const before=e.hp
  g.attack()
  assert.equal(e.hp,before)
  assert.equal(spend(g,'staff',true),false)
})
test('guardian plates break faster on a steam break and later phases escalate their attacks',()=>{
  const g=wild(),e={kind:'guardian',x:25,y:0,hp:120,max:120,boss:true}
  g.castElement='fire'
  e.hp-=outgoing(g,e,20,'staff')
  assert.ok(e.plating>0&&e.hp>100)
  g.castElement='frost'
  e.hp-=outgoing(g,e,38,'staff')
  assert.equal(e.plating,0)
  assert.equal(e.stage,2)
  windUp(g,e)
  assert.equal(e.warning.zones.length,2)
  const warn=e.warning.ttl
  e.hp-=outgoing(g,e,33,'sword')
  assert.equal(e.stage,3)
  windUp(g,e)
  assert.ok(e.warning.ttl<warn)
})
test('all survival pages provide wiki art and source guidance',()=>{
  const pages=adventurePages()
  assert.equal(new Set(pages.map(p=>p.id)).size,pages.length)
  assert.ok(pages.every(p=>p.name&&p.art[0]==='icon'&&p.description&&p.source&&p.stats))
})
test('a fire across a streaming edge shelters survival needs by day as well as by night',()=>{
  const g=wild(),a=g.s.adventure
  g.s.x=W/2-8
  g.at(-3,-4).objects.push({kind:'fire',x:10-W/2,y:0})
  g.walking=true
  a.temperature=95
  tickAdventure(g,30)
  assert.deepEqual([a.hunger,a.thirst,a.temperature],[0,0,50])
})
