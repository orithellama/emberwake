import {engineStep} from '../public/kingdoms.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {zoneKey,layout} from '../public/world.js'
import {occupiedBase} from '../public/obstacles.js'
import {savePoint,editPoint,exploredPlaces,teleport,secondsLeft,travelBlock} from '../public/waypoints.js'

const play=()=>new Game(newGame(413))
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const home={r:0,i:0,j:0}

test('exact saved points are separate from the temporary pin and editable after reload',()=>{
  const g=play(),s=g.s
  s.pin={r:0,i:3,j:2}
  Object.assign(s,{x:7.625,y:-45.5})
  assert.ok(savePoint(g,'  Apple   grove  '))
  assert.ok(savePoint(g,'Market',{...home,x:0,y:-60}))
  assert.ok(!savePoint(g,'   '))
  assert.ok(!savePoint(g,'Uncharted',s.pin))
  assert.equal(s.waypoints.length,2)
  const copy=reload(g),[market,grove]=copy.s.waypoints
  assert.deepEqual(grove,{...home,x:7.625,y:-45.5,name:'Apple grove'})
  assert.ok(editPoint(copy,grove,'Orchard'))
  assert.ok(editPoint(copy,market,null))
  assert.ok(!editPoint(copy,market,null))
  const h=reload(copy)
  assert.deepEqual(h.s.pin,s.pin)
  assert.deepEqual(h.s.waypoints,[{...grove,name:'Orchard'}])
  assert.equal(h.travel(h.s.waypoints[0]),false)
  assert.equal(h.s.teleportReadyAt,0)
  h.jump(...h.goals.village)
  assert.ok(h.travel(h.s.waypoints[0]))
  assert.deepEqual([h.s.r,h.s.i,h.s.j,h.s.x,h.s.y],[0,0,0,7.625,-45.5])
})

test('only a lit city waystone enables travel and Recall shares a 24 real minute cooldown',()=>{
  const g=play(),s=g.s,[i,j]=g.goals.city,city={r:0,i,j}
  assert.equal(g.travel(city),false)
  assert.equal(s.teleportReadyAt,0)
  assert.ok(!exploredPlaces(s).some(p=>p.type==='city'))
  g.jump(i,j)
  g.jump(0,0,0,-42)
  assert.ok(!s.waystones[zoneKey(0,i,j)])
  assert.ok(exploredPlaces(s).some(p=>p.type==='city'))
  assert.ok(savePoint(g,'Palace',{...city,x:111,y:111}))
  assert.match(travelBlock(g,city),/lit waystone/)
  assert.equal(g.travel(city),false)
  assert.equal(g.travel(s.waypoints[0]),false)
  assert.equal(s.teleportReadyAt,0)
  g.jump(i,j)
  const stone=g.zone.objects.find(o=>o.waystone)
  g.move(stone.x,stone.y+10)
  g.use(stone)
  g.jump(0,0,0,-42)
  const now=Date.now(),end=now+24*60*1000
  assert.ok(teleport(g,s.waypoints[0],now))
  assert.deepEqual([s.x,s.y],[stone.x,stone.y+14])
  assert.equal(g.zone.type,'city')
  assert.equal(s.teleportReadyAt,end)
  const h=reload(g)
  h.s.minutes+=24*60
  assert.equal(h.travel(h.s.waystones[zoneKey(0,0,0)]),false)
  assert.equal(secondsLeft(h.s,now),1440)
  assert.equal(secondsLeft(h.s,end-1),1)
  assert.equal(teleport(h,home,end-1),false)
  assert.ok(teleport(h,home,end))
  assert.equal(h.zone.type,'harbor')
  assert.equal(h.s.teleportReadyAt,end+24*60*1000)
})

test('each teleport revalidates realm access, combat, coordinates and the landing surface',()=>{
  const g=play(),s=g.s,[i,j]=layout(s.seed,1,true).city
  const target={r:1,i,j}
  s.seen[zoneKey(1,i,j)]=true
  s.waystones[zoneKey(1,i,j)]={...target,x:0,y:-14,name:'Furnace Row'}
  assert.equal(g.travel(target),false)
  s.progress[0].boss=true
  s.gear.warp=true
  assert.equal(g.travel(target),false)
  s.journey.step=engineStep
  assert.ok(exploredPlaces(s).some(p=>p.r===1&&p.type==='city'))
  g.cd=.1
  assert.match(travelBlock(g,target),/combat/)
  assert.equal(g.travel(target),false)
  g.cd=0
  g.jump(0,0,0,25,'cabin')
  assert.equal(g.travel(target),false)
  assert.equal(savePoint(g,'Bunk'),false)
  g.jump(0,0,0,-42)
  assert.equal(g.travel({...target,x:Infinity,y:0}),false)
  assert.equal(s.teleportReadyAt,0)
  assert.ok(g.travel(target))
  assert.equal(g.zone.r,1)
  assert.equal(g.zone.type,'city')
  assert.equal(s.seen[zoneKey(1,i,j)],true)
  assert.ok(!occupiedBase(g.zone,s.x,s.y,5))
  assert.notEqual(g.ground,'water')
})

test('an obstructed destination falls back to open ground and a malformed save cannot add unvisited places',()=>{
  const g=play(),ship=g.zone.objects.find(o=>o.kind==='ship')
  const p={...home,x:ship.x,y:ship.y,name:'Ship'}
  g.s.waypoints=[p,null,{...p,x:999},{...p,j:200},{...p,name:8}]
  const h=reload(g)
  assert.deepEqual(h.s.waypoints,[p])
  assert.ok(occupiedBase(h.zone,p.x,p.y,5))
  assert.ok(h.travel(h.s.waypoints[0]))
  assert.ok(!occupiedBase(h.zone,h.s.x,h.s.y,5))
  assert.notEqual(h.ground,'water')
  assert.deepEqual(h.s.waypoints,[p])
})

test('a parked ship permits Recall only to its verified hatch without a stone',()=>{
  const g=play(),s=g.s
  const [i,j]=g.goals.cave
  g.jump(i,j)
  s.parking={r:0,i,j,x:116,y:58}
  g.jump(0,0,0,-42)
  assert.equal(g.travel({...s.parking,y:81}),false)
  assert.equal(g.travel({r:0,i,j}),false)
  assert.ok(g.travel({...s.parking,y:82}))
  assert.deepEqual([s.i,s.j],[i,j])
  assert.ok(s.teleportReadyAt>Date.now())
})
