import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet,returnToOrbit} from '../public/frontier.js'
import {region,zoneKey,legacyRegion} from '../public/world.js'
import {location,publicStone,travelBlock,exploredPlaces,teleport,unlit} from '../public/waypoints.js'
import {routeCities} from '../public/passage.js'

const reload=g=>new Game(structuredClone(g.s))
const obsolete={r:0,i:3,j:6,x:33,y:-11,name:'Old shrine'}
const tile=p=>zoneKey(p.r,p.i,p.j)
const directory=g=>routeCities(g.s).map(z=>[location(g.s,z),publicStone(g.s,z)])
const visit=g=>{
  g.s.waystones[tile(obsolete)]={...obsolete}
  g.s.waypoints.push({...obsolete,name:'Mine later'})
}

test('a retired shrine is a visit and private pin only, at every character level',()=>{
  assert.equal(legacyRegion(413,0,3,6).type,'waystone')
  assert.equal(region(413,0,3,6).type,'campsite')
  for(const level of [1,43,99]){
    const g=new Game({...newGame(413),level})
    visit(g)
    assert.equal(travelBlock(g,obsolete),unlit)
    assert.equal(teleport(g,obsolete),false)
    const h=reload(g),s=h.s
    assert.equal(s.waystones[tile(obsolete)],undefined)
    assert.equal(s.level,level)
    assert.equal(s.seen[tile(obsolete)],true)
    assert.equal(s.waypoints[0].name,'Mine later')
    assert.equal(travelBlock(h,s.waypoints[0]),unlit)
    assert.ok(exploredPlaces(s).some(p=>p.i===3&&p.j===6&&p.type==='campsite'&&p.name!==obsolete.name))
    assert.equal(s.teleportReadyAt,0)
    assert.match(s.realms[0].news[0].line,/waystone has closed/)
    const copy=reload(h).s
    assert.deepEqual(copy.waypoints,s.waypoints)
    assert.deepEqual(copy.realms[0].news,s.realms[0].news)
  }
})
test('a returning level 43 character sees the same settlements as a new arrival and lands at the actual shrine',()=>{
  const fresh=new Game(newGame(413)),old=new Game({...newGame(413),level:43})
  const [i,j]=fresh.goals.city,p={r:0,i,j}
  const real=publicStone(fresh.s,p)
  const shrine=fresh.at(i,j).objects.find(o=>o.waystone)
  assert.equal(real.x,shrine.x)
  assert.equal(real.y,shrine.y+14)
  old.s.realms[0].sites[0].name='Retired City'
  old.s.waystones[tile(p)]={...p,name:'Retired City',x:27,y:65}
  old.s.waypoints.push({...p,x:20,y:44,name:'My workshop'})
  old.s.bag.coin=4371
  const h=reload(old)
  assert.deepEqual(directory(h),directory(fresh))
  assert.deepEqual(h.s.waystones[tile(p)],real)
  assert.equal(h.s.waypoints[0].name,'My workshop')
  assert.equal(h.s.bag.coin,4371)
  assert.equal(h.s.level,43)
  assert.ok(teleport(h,h.s.waypoints[0]))
  assert.deepEqual([h.s.x,h.s.y],[real.x,real.y])
  assert.equal(fresh.s.waystones[tile(p)],undefined)
})
test('all 20 planet directories match generated stones, with no survey teleport into a different palette',()=>{
  let g=new Game({...newGame(413),level:43,journey:{step:campaign.length}})
  g.s.gear.warp=1
  for(const progress of g.s.progress)progress.boss=true
  const bodies=new Expedition(g).bodies.filter(o=>o.kind==='planet')
  g.s.space.kit.mask=true
  assert.equal(bodies.length,16)
  for(let r=0;r<4;r++){
    g.jump(0,0,0,-42,'',r)
    check(g)
  }
  g.jump(0,0,0,-42,'',0)
  for(const body of bodies){
    g.s.inOrbit=true
    assert.ok(enterPlanet(g.s,body))
    g.s.planetName='Stale name'
    g=reload(g)
    assert.equal(g.s.planetName,body.name)
    const other={r:(g.s.r+1)%4,i:0,j:0}
    g.s.seen[tile(other)]=true
    assert.equal(publicStone(g.s,other),null)
    assert.equal(teleport(g,other),false)
    check(g)
    assert.ok(returnToOrbit(g.s))
    g=reload(g)
  }
  function check(game){
    for(const z of routeCities(game.s)){
      const anchor=publicStone(game.s,z)
      const live=game.at(z.i,z.j).objects.find(o=>o.waystone)
      if(z.type==='harbor')assert.deepEqual([anchor.x,anchor.y],[0,-42])
      else if(!live)assert.equal(anchor,null)
      else assert.deepEqual([anchor.x,anchor.y],[live.x,live.y+14])
    }
  }
})

test('old harvest records cannot remove a shrine or shop that replaced the node',()=>{
  const g=new Game(newGame(413))
  g.jump(...g.goals.city)
  const stone=g.zone.objects.find(o=>o.waystone)
  const door=g.zone.objects.find(o=>o.doorway)
  for(const o of [stone,door])g.s.changes[o.id]={returnAt:1e6}
  const h=reload(g)
  for(const o of [stone,door]){
    assert.equal(h.s.changes[o.id],undefined)
    assert.ok(h.zone.objects.some(next=>next.id===o.id&&!next.gone))
  }
  h.move(stone.x,stone.y+14)
  h.use(h.zone.objects.find(o=>o.id===stone.id))
  assert.deepEqual(h.s.waystones[tile(h.s)],publicStone(h.s,h.s))
})
test('leaving a legacy bank returns through its current public door, or outside if the building is gone',()=>{
  const g=new Game(newGame(413))
  g.jump(...g.goals.city)
  const door=g.zone.objects.find(o=>o.kind==='bank'&&o.doorway)
  g.move(door.x,door.y+21)
  g.use(door)
  assert.equal(g.s.inside,'room-bank')
  g.s.threshold.x+=100
  const h=reload(g)
  assert.equal(h.s.threshold.x,door.x)
  assert.equal(h.s.inside,'room-bank')
  Object.assign(g.s,{i:3,j:6})
  const closed=reload(g)
  assert.equal(closed.s.inside,'')
  assert.equal(closed.s.threshold,undefined)
  assert.equal(closed.zone.type,'campsite')
})
