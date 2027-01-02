import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {settlementDirectory} from '../public/settlement-directory.js'
import {atlasCommand,applyAtlasCommand} from '../public/atlas-input.js'
import {location,savePoint} from '../public/waypoints.js'
import {areaAt,areaName,zoneKey} from '../public/world.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet} from '../public/frontier.js'

const build=(seed=413)=>new Game(newGame(seed))
const core=rows=>rows.filter(p=>p.group==='public').map(({r,i,j,name,kind})=>[r,i,j,name,kind])
function light(game){
  const stone=game.zone.objects.find(o=>o.waystone)
  assert.ok(stone)
  game.move(stone.x,stone.y+8)
  game.use(stone)
}

test('the harbor directory is stable across characters, with extra nearby towns on distant ground',()=>{
  // Clear Pepperview lies on dry land just beyond the harbor's 64-cell
  // directory radius on this planet.
  const a=build(2183),b=build(2183)
  const before=structuredClone(a.s)
  const list=settlementDirectory(a.s)
  assert.deepEqual(a.s,before)
  assert.ok(list.some(p=>p.name==='Petalport'&&p.status==='Unlit waystone'))
  assert.ok(list.some(p=>p.name==='Qasra'&&p.status==='Routes only'))
  b.jump(...b.goals.city)
  light(b)
  savePoint(b,'Private note')
  b.jump(11,64)
  const far=settlementDirectory(b.s)
  assert.deepEqual(core(far),core(list))
  assert.ok(far.some(p=>p.group==='nearby'&&p.i===11&&p.j===64))
  assert.equal(far.length,new Set(far.map(p=>zoneKey(p.r,p.i,p.j))).size)
  assert.ok(far.find(p=>p.name==='Petalport').lit)
  assert.ok(!list.find(p=>p.name==='Petalport').lit)
  assert.ok(far.every(p=>p.name!=='Private note'))
  for(const p of list){
    const z=a.at(p.i,p.j)
    assert.equal(p.name,areaName(z))
    assert.equal(p.status==='Routes only',!z.objects.some(o=>o.waystone))
  }
})

test('city pins use server labels without granting a discovery, unlocking a teleport or crossing a realm gate',()=>{
  const g=build(),{s}=g
  const city=settlementDirectory(s).find(p=>p.type==='city')
  const command=atlasCommand('pin',{...city,name:'forged'})
  const before=structuredClone(s)
  assert.ok(applyAtlasCommand(g,command))
  assert.equal(s.pin.title,city.name)
  assert.deepEqual(s.seen,before.seen)
  assert.equal(s.xp,before.xp)
  assert.deepEqual(s.waystones,before.waystones)
  assert.equal(applyAtlasCommand(g,atlasCommand('travel',city)),false)
  assert.equal(applyAtlasCommand(g,atlasCommand('save',city,'Bypass')),false)
  assert.equal(applyAtlasCommand(g,atlasCommand('pin',{...city,r:1})),false)
  g.jump(0,0,0,-42,'',1)
  g.jump(...g.goals.city)
  light(g)
  const other=location(s,s)
  g.jump(0,0,0,-42,'',0)
  assert.ok(settlementDirectory(s).every(p=>p.r===0))
  assert.equal(applyAtlasCommand(g,atlasCommand('travel',other)),false)
  s.journey.step=campaign.length;s.progress[0].boss=s.gear.warp=true
  const found=settlementDirectory(s).find(p=>p.name===other.name)
  assert.ok(found.lit)
  assert.equal(found.route,null)
  assert.ok(applyAtlasCommand(g,atlasCommand('travel',found)))
  assert.equal(s.r,1)
})

test('lit trail stones appear in Teleports without becoming cities',()=>{
  const g=build(),{s}=g
  const i=13,j=-11
  assert.equal(areaAt(s.seed,s.r,i,j,true),'waystone')
  g.jump(i,j)
  light(g)
  const at=p=>p.i===i&&p.j===j
  const list=settlementDirectory(s,undefined,true)
  assert.ok(list.find(at).lit)
  assert.equal(list.find(at).route,null)
  assert.equal(settlementDirectory(s).some(at),false)
})

test('survey planets resolve public stops on their own surface and keep home visits separate',()=>{
  for(const index of [0,5,15]){
    const g=build(),{s}=g
    g.jump(...g.goals.city)
    light(g)
    s.journey.step=campaign.length
    s.gear.warp=s.progress[0].boss=true
    s.inOrbit=true
    const run=new Expedition(g),planet=run.bodies.find(o=>o.id==='planet'+index)
    assert.ok(enterPlanet(s,planet))
    const remote=new Game(s)
    const rows=settlementDirectory(s)
    assert.equal(rows.find(p=>p.type==='harbor').name,planet.name)
    assert.ok(rows.every(p=>p.r===s.r&&p.route.frontier===index))
    assert.ok(!rows.find(p=>p.type==='city').lit)
    for(const p of rows)assert.equal(p.name,areaName(remote.at(p.i,p.j)))
  }
})
