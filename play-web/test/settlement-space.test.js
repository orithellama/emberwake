import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {W,H,areaAt,monsters,zoneKey} from '../public/world.js'
import {foundingIssue,townRadius} from '../public/settlement-space.js'
import {ratify} from '../public/charters.js'
import {buildEstate,estateReady,estateSiteIssue,moveEstate,nearestWilderness,removeEstate,estateAnchor,townPlans,migrateEstates} from '../public/homestead.js'
import {lairs,lairState} from '../public/lairs.js'
import {planetSeed} from '../public/frontier.js'
import {directive,workTick} from '../public/realms.js'
import {terrainBlock,landscape} from '../public/art/continents.js'
import {teleport,travelBlock,unlit} from '../public/waypoints.js'
import {placeCamp} from '../public/build.js'
import {skillThreshold} from '../public/progression.js'
import {openSite,resettle,trainCamper} from './estate-fixtures.js'

function buildReady(r=0){
  const g=new Game({...newGame(413),r})
  Object.assign(g.s.bag,{wood:100,ore:30,flower:20,coin:1000})
  g.s.professions.construction=skillThreshold(35)
  return g
}

test('deeds and all placement paths refuse protected land without payment while camps remain usable',()=>{
  const g=buildReady(),s=g.s
  g.jump(-1,0,210,-120)
  const before={...s.bag}
  assert.match(ratify(g),/Rosegate.*4,500 px/)
  assert.deepEqual(s.bag,before)
  assert.ok(!s.realms[0].d.charter)
  openSite(g)
  assert.equal(ratify(g),'')
  assert.equal(s.bag.coin,500)
  g.jump(-1,0,210,-120)
  const bill={...s.bag}
  assert.match(estateReady(g,'house'),/4,500 px/)
  for(const options of [{},{auto:true},{x:-190,y:-152}])assert.match(buildEstate(g,'house',options),/4,500 px/)
  assert.deepEqual(s.bag,bill)
  assert.equal(s.estates[0],undefined)
  trainCamper(g)
  assert.equal(placeCamp(g,'tent',154,-152),'')
})

test('the house center may sit exactly 4,500 px away but cannot move inside the radius',()=>{
  const g=buildReady(),s=g.s
  openSite(g,210)
  resettle(g,'Homestead')
  g.zone.objects=[]
  // Move the simulated capital onto a precise test axis. The measured
  // terrain and the house use the real 560 × 440 coordinate scale.
  const city=s.realms[0].sites[0]
  Object.assign(city,{i:s.i,j:s.j-10})
  assert.equal(foundingIssue(s,0,100),'')
  assert.match(foundingIssue(s,0,99),/4,499 px/)
  Object.assign(city,{i:s.i-8,j:s.j})
  assert.equal(estateReady(g,'house'),'')
  assert.match(estateSiteIssue(g,'house',19,0),/4,499 px/)
  assert.match(buildEstate(g,'house',{x:19,y:0}),/4,499 px/)
  assert.equal(buildEstate(g,'house',{x:20,y:0}),'')
  assert.match(moveEstate(g,'house',19,0),/4,499 px/)
  assert.equal(s.estates[0].plots[0].x,20)
  assert.equal(moveEstate(g,'house',21,0),'')
})

test('an old deed moves with its house and can only expand on open land',()=>{
  const {s}=buildReady()
  Object.assign(s,{i:-1,j:0,x:110,y:-120})
  s.estates={0:{i:-1,j:0,name:'Old Manor',plots:[{kind:'house',x:-220,y:-152,last:480}]}}
  s.bag.coin=5000
  s.realms[0].d.charter=1
  s.journey.rep.thorns=20
  const g=new Game(structuredClone(s))
  assert.match(foundingIssue(s),/4,500 px/)
  assert.equal(foundingIssue(g.s,-220,-152),'')
  assert.equal(g.zone.estateName,'Old Manor')
  assert.equal(buildEstate(g,'well',{auto:true}),'')
  assert.equal(ratify(g),'')
  assert.equal(removeEstate(g,'well'),'')
  assert.equal(removeEstate(g,'house'),'')
  g.jump(-1,0,110,-120)
  assert.match(buildEstate(g,'house',{auto:true}),/4,500 px/)
})

function oldManor(level=43){
  const {s}=buildReady()
  const tile={r:0,i:-1,j:0},key=zoneKey(0,-1,0)
  const plots=Object.keys(townPlans).map((kind,n)=>({kind,x:n%4*120-170,y:Math.floor(n/4)*128-108,last:350+n}))
  s.estates={0:{i:-1,j:0,name:'Old Manor',plots}}
  s.level=level
  s.xp=19
  s.respawn={...tile,x:-170,y:-86,inside:''}
  s.waystones[key]={...s.respawn,name:'Old Manor'}
  s.waypoints=[{...tile,x:-170,y:-86,name:'Front door'},{...tile,x:80,y:100,name:'Forest'}]
  s.pin=tile
  Object.assign(s.realms[0].d,{charter:5,government:'guild',wall:true,workers:3,jobs:['sentry','grower','miner'],pantry:10,
    guard:4,treasury:6823,routes:[1,2],exports:14})
  return s
}

test('level 43 and fresh saves relocate identically, preserving all plots, staff, income, travel and progress once',()=>{
  const s=oldManor(),oldKey=zoneKey(0,-1,0)
  const g=new Game(structuredClone(s)),a=g.s,home=estateAnchor(a,0)
  assert.ok(home)
  const {i,j}=home,key=zoneKey(0,i,j)
  assert.notEqual(key,oldKey)
  assert.deepEqual(a.estates[0],{...s.estates[0],i,j})
  assert.deepEqual(estateAnchor(new Game(oldManor(1)).s),home)
  assert.deepEqual(a.realms[0].d,s.realms[0].d)
  assert.equal(a.level,43)
  assert.equal(a.xp,19)
  assert.deepEqual(a.professions,s.professions)
  assert.deepEqual(a.bag,s.bag)
  assert.deepEqual(a.respawn,{...s.respawn,i,j})
  assert.deepEqual(a.pin,{r:0,i,j})
  assert.deepEqual(a.waystones[key],home)
  assert.equal(a.waystones[oldKey],undefined)
  assert.equal(a.seen[oldKey],true)
  assert.deepEqual(a.waypoints,[{...s.waypoints[0],i,j},s.waypoints[1]])
  assert.equal(travelBlock(g,s.respawn),unlit)
  assert.match(a.realms[0].news[0].line,/Old Manor moved from -1, 0/)
  const b=new Game(structuredClone(a)).s
  for(const field of ['estates','realms','waystones','waypoints','pin','respawn','bag'])assert.deepEqual(b[field],a[field],field)
  assert.ok(teleport(g,a.waypoints[0]))
  assert.equal(g.zone.estateName,'Old Manor')
  assert.equal(foundingIssue(a,home.x,home.y-22),'')
  assert.equal(g.zone.objects.filter(o=>o.citizen&&o.employee!=null).length,3)
  for(const p of a.estates[0].plots){
    assert.ok(g.zone.objects.some(o=>o.estate&&o.kind===p.kind&&o.x===p.x&&o.y===p.y))
    assert.equal(terrainBlock(g.zone,p.x,p.y+22),'')
    assert.notEqual(landscape(g.zone,p.x,p.y+22),'water')
  }
})

test('a saved room and its contents follow the house, leaving independent camp checkpoints untouched',()=>{
  const s=oldManor(),house=s.estates[0].plots[0],camp={r:0,i:-1,j:0,x:150,y:128,inside:''}
  Object.assign(s,{i:-1,j:0,x:0,y:50,inside:'room-house',respawn:camp})
  s.camps[zoneKey(0,-1,0)]={x:150,y:125}
  s.threshold={r:0,i:-1,j:0,x:house.x,y:house.y+21}
  s.pack.floor[zoneKey(0,-1,0,'room-house')]=[{x:30,y:40,item:'ore',count:2}]
  const g=new Game(structuredClone(s)),home=estateAnchor(g.s)
  assert.equal(g.zone.shop,'house')
  assert.deepEqual(g.s.respawn,camp)
  assert.deepEqual(g.s.camps,s.camps)
  assert.deepEqual(g.s.pack.floor[g.zone.key],s.pack.floor[zoneKey(0,-1,0,'room-house')])
  g.leaveRoom()
  assert.deepEqual([g.s.i,g.s.j,g.s.x,g.s.y],[home.i,home.j,house.x,house.y+21])
})

test('a large island settlement can regroup on dry ground without losing a single job or income clock',()=>{
  const s=oldManor()
  s.frontier=0
  s.seed=planetSeed(413,0)
  const g=new Game(structuredClone(s)),t=g.s.estates[0],home=estateAnchor(g.s)
  assert.ok(home)
  assert.ok(Math.abs(t.i-s.estates[0].i)<=32&&Math.abs(t.j-s.estates[0].j)<=32)
  const clocks=town=>town.plots.map(p=>[p.kind,p.last])
  assert.deepEqual(clocks(t),clocks(s.estates[0]))
  assert.deepEqual(g.s.realms[0].d.jobs,s.realms[0].d.jobs)
  assert.deepEqual(g.s.respawn,{r:0,i:t.i,j:t.j,x:home.x,y:home.y,inside:''})
  assert.ok(teleport(g,g.s.waypoints[0]))
  for(const p of t.plots)assert.notEqual(landscape(g.zone,p.x,p.y+22),'water')
  assert.deepEqual(new Game(structuredClone(g.s)).s.estates[0],t)
})

test('a personal settlement cannot occupy a boss lair before or after a kill',()=>{
  const s=oldManor(),site=lairs(s.seed,0)[1]
  Object.assign(s.estates[0],{i:site.i,j:site.j})
  const g=new Game(s)
  assert.equal(lairState(s,site),'')
  assert.notDeepEqual([s.estates[0].i,s.estates[0].j],[site.i,site.j])
  assert.equal(s.estates[0].plots.length,11)
  g.jump(site.i,site.j)
  assert.equal(g.zone.estateName,undefined)
  assert.ok(g.zone.objects.some(o=>o.id===site.id))
  delete s.estates[0]
  for(const killed of [false,true]){
    if(killed)s.changes[site.id]=true
    assert.match(foundingIssue(s),/protected boss lair/)
    assert.match(estateReady(g,'house'),/protected boss lair/)
  }
})

test('if all lots are occupied the deed is held safely, then retries without resetting plots or staff',()=>{
  const s=oldManor(),t=structuredClone(s.estates[0]),d=structuredClone(s.realms[0].d)
  const camps=s.camps
  s.camps=new Proxy({},{get:()=>true})
  migrateEstates(s)
  assert.equal(s.estates[0].pending,true)
  assert.deepEqual(s.estates[0].plots,t.plots)
  assert.equal(estateAnchor(s),null)
  assert.equal(s.respawn,null)
  const mock={s,zone:{r:0,i:-1,j:0,type:'meadow',continent:true,objects:[]},canRest:()=>true}
  Object.assign(s,{i:-1,j:0})
  assert.match(buildEstate(mock,'well'),/relocation/)
  assert.match(moveEstate(mock,'house',0,0),/relocation/)
  assert.match(directive(mock,'farm'),/relocation/)
  workTick(s,90)
  assert.deepEqual(s.realms[0].d,d)
  s.camps=camps
  const g=new Game(structuredClone(s))
  assert.ok(estateAnchor(g.s))
  assert.deepEqual(g.s.respawn,{r:0,i:g.s.i,j:g.s.j,x:-170,y:-86,inside:''})
  assert.deepEqual(g.s.estates[0].plots,t.plots)
  assert.deepEqual(g.s.realms[0].d,d)
})

test('Pin land finds buildable wilderness beyond known towns and unregistered boroughs on every home planet',()=>{
  for(let r=0;r<4;r++){
    const g=buildReady(r),s=g.s
    const before=structuredClone(s),loaded=g.zones.size
    const p=nearestWilderness(s)
    assert.ok(p)
    assert.equal(p.r,r)
    assert.deepEqual(s,before)
    assert.equal(g.zones.size,loaded)
    g.jump(p.i,p.j)
    for(const enemy of g.zone.objects)if(monsters.includes(enemy.kind))enemy.gone=true
    assert.equal(ratify(g),'')
    assert.equal(buildEstate(g,'house',{auto:true}),'')
    const home=s.estates[r].plots[0]
    const far=(i,j)=>Math.hypot((s.i-i)*W+home.x,(s.j-j)*H+home.y)>=townRadius
    for(const place of s.realms[r].sites)assert.ok(far(place.i,place.j))
    for(let i=s.i-10;i<=s.i+10;i++)for(let j=s.j-12;j<=s.j+12;j++){
      if(areaAt(s.seed,r,i,j,true)==='borough')assert.ok(far(i,j))
    }
  }
})
