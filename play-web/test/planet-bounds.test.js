import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,Game} from '../public/game.js'
import {planetBounds,insidePlanet,coastDistance} from '../public/planet-bounds.js'
import {W,H,areaName,region} from '../public/world.js'
import {skillThreshold} from '../public/progression.js'
import {planetSeed} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {landscape,terrainBlock,waterKind} from '../public/art/continents.js'
import {touchdown,pad} from '../public/airfield.js'
import {afloat,Dive} from '../public/ocean.js'
import {landing,revivalSurface} from '../public/waypoints.js'
import {lairs} from '../public/lairs.js'
import {cityInfo} from '../public/city-hall.js'
import {departures,takePassage} from '../public/passage.js'
import {foundingIssue} from '../public/settlement-space.js'

function worlds(){
  return [0,1,2,3].map(r=>({seed:413,r})).concat(surveys.map(({palette:r},frontier)=>({seed:planetSeed(413,frontier),r,frontier})))
}

test('each planet has a finite square chart and 12 reachable islands with four distinct ports',()=>{
  const sizes=new Set()
  for(const {seed,r,frontier} of worlds()){
    const game=new Game({...newGame(seed),r,frontier})
    const chart=planetBounds(seed,r,frontier)
    sizes.add(chart.size)
    assert.equal(chart.size,(chart.maxI-chart.minI)*W)
    assert.equal(chart.size,(chart.maxJ-chart.minJ)*H)
    assert.equal(!!chart.gullwake,r===0&&frontier===undefined)
    assert.equal(new Set(chart.islands.map(p=>p.name)).size,12)
    assert.equal(new Set(chart.islands.map(p=>p.folk).filter(Boolean)).size,4)
    for(const p of chart.islands){
      const z=game.at(p.i,p.j)
      assert.equal(areaName(z),p.name)
      assert.equal(terrainBlock(z,0,0),'')
      assert.notEqual(landscape(z,0,0),'water')
      if(!p.folk)continue
      const c=cityInfo(game.s,z)
      assert.ok(c?.shop&&c.army&&c.faith&&c.law)
      assert.ok(z.objects.some(o=>o.kind==='bank'&&o.doorway&&o.folk===p.folk))
      assert.ok(z.objects.some(o=>o.sentry&&o.citizen?.folk===p.folk))
      assert.ok(foundingIssue({...game.s,i:p.i,j:p.j},0,0).includes(p.name))
      assert.ok(landing(game,{r,i:p.i,j:p.j,x:0,y:36}))
    }
    for(const p of lairs(seed,r,frontier)){
      assert.ok(coastDistance(chart,p.i*W,p.j*H)>400)
      assert.ok(game.at(p.i,p.j).objects.some(o=>o.native?.lair))
    }
  }
  assert.ok(sizes.size>1)
})

test('the ocean rim blocks all four directions, and the skiff can sail back',()=>{
  const g=new Game(newGame(413)),s=g.s
  const {maxI,maxJ}=planetBounds(s.seed,s.r)
  for(const [i,j,dx,dy] of [[maxI,0,1,0],[-maxI,0,-1,0],[0,maxJ,0,1],[0,-maxJ,0,-1]]){
    g.jump(i,j,-dx,-dy)
    assert.ok(afloat(g))
    assert.equal(waterKind(g.zone,s.x,s.y),'sea')
    g.move(dx*3,dy*3)
    assert.equal(g.barrier,'edge')
    assert.equal(s.x,-dx)
    assert.equal(s.y,-dy)
    g.move(-dx*6,-dy*6)
    assert.equal(s.x,-dx*6)
    assert.equal(s.y,-dy*6)
  }
  assert.equal(g.jump(maxI+1,0),false)
  assert.equal(g.jump(0,maxJ+1),false)
  assert.equal(touchdown(g,1e9,-1e9),false)
})

test('Gullwake stays on the chart and refuses mainland jumps, ship berths, revivals and teleports',()=>{
  const g=new Game(newGame(413)),s=g.s
  const {i,j,x,y}=planetBounds(413,0).gullwake
  const p={i,j,r:0,x:0,y:0}
  assert.equal(g.at(i,j).type,'gullwake')
  assert.equal(insidePlanet(413,0,undefined,x,y),false)
  assert.equal(g.jump(i,j),false)
  assert.equal(touchdown(g,x,y),false)
  assert.equal(landing(g,p),undefined)
  s.parking=p
  assert.equal(pad(s).j,0)
  s.seen[g.at(i,j).key]=true
  assert.equal(revivalSurface(s,{...p,surface:-1}),undefined)
  g.jump(i,j-2,0,H/2-1)
  g.move(0,H/2+2)
  assert.equal(g.barrier,'gullwake')
  assert.equal(s.j,j-2)
})

test('an island ticket charges the host fare once, enters a real town and survives a reload',()=>{
  const g=new Game(newGame(413)),s=g.s
  const p=planetBounds(s.seed,s.r).islands.find(p=>p.folk==='elf')
  const z=region(s.seed,s.r,p.i,p.j)
  s.bag.coin=10000
  assert.equal(takePassage(g,z,'sailing'),false)
  assert.equal(s.bag.coin,10000)
  s.professions.sailing=skillThreshold(12)
  const [fare]=departures(g,z)
  assert.equal(fare.issue,'')
  assert.ok(takePassage(g,z,'sailing'))
  assert.equal(s.bag.coin,10000-fare.price)
  assert.equal(g.zone.folk,'elf')
  const copy=new Game(structuredClone(s))
  assert.equal(areaName(copy.zone),p.name)
  assert.equal(takePassage(copy,z,'sailing'),false)
  assert.ok(takePassage(copy,region(s.seed,s.r,0,0),'sailing'))
  assert.equal(copy.zone.type,'harbor')
})

test('outlying legacy saves keep their courier and house, and dives respect the same rim',()=>{
  const saved=newGame(420)
  Object.assign(saved,{i:-12000,j:9012,x:3,y:2,level:18})
  saved.estates={0:{i:saved.i,j:saved.j,name:'Icebox',plots:[{kind:'house',x:0,y:0,last:0}]}}
  saved.waystones={'0:-12000:9012:':{i:saved.i,j:saved.j,r:0,x:0,y:22,name:'Icebox'}}
  const g=new Game(saved)
  assert.equal(g.zone.type,'harbor')
  assert.equal(g.s.level,18)
  const lot=g.s.estates[0]
  assert.equal(lot.name,'Icebox')
  assert.ok(insidePlanet(saved.seed,0,undefined,lot.i*W,lot.j*H))
  const water=new Game({...newGame(planetSeed(413,0)),r:surveys[0].palette,frontier:0})
  const dive=new Dive(water,'sub')
  dive.x=dive.half-2;dive.y=-dive.half+2
  dive.hatch()
  assert.ok(dive.x<dive.half&&dive.y>=-dive.half)
})
