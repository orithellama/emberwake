import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { riverDepth, bridgeHeight, landscape } from '../public/art/continents.js'
import { walkable } from '../public/art/terrain.js'
import { distance, region, zoneKey, H } from '../public/world.js'
import { pointTo, follow, hasPath, overlayTarget } from '../public/path.js'
import { buildIssue } from '../public/build.js'
import { createCompanion, ride, tickCompanions } from '../public/companions.js'

function wetlands() {
  const g = new Game(newGame(413))
  g.jump(4,0,140,-151)
  return g
}

function travel(g) {
  let climbed = false
  for (let n=0; n<600 && hasPath(g); n++) {
    const [dx,dy] = follow(g,1/30)
    g.move(g.s.x+dx*3,g.s.y)
    g.move(g.s.x,g.s.y+dy*3)
    g.time += 1/30
    if (bridgeHeight(g.zone,g.s.x,g.s.y)>2) climbed = true
    assert.notEqual(riverDepth(g.zone,g.s.x,g.s.y),2)
  }
  assert.equal(hasPath(g),false)
  return climbed
}

test('wading stops at deep currents and a tap takes the raised bridge around them', () => {
  const g = wetlands(), z = g.zone, goal = {x:140,y:140}
  const farBank = g.at(4,-1)
  assert.equal(riverDepth(farBank,goal.x,goal.y),0)
  assert.equal(riverDepth(z,140,-190),1)
  assert.equal(walkable(140,-190,z.seed,'',z),true)
  assert.equal(riverDepth(z,140,-214),2)
  assert.equal(walkable(140,-214,z.seed,'',z),false)
  g.move(140,-190)
  assert.equal(g.ground,'water')
  g.move(140,-198)
  assert.equal(g.s.y,-190)
  g.move(goal.x,goal.y-H)
  assert.equal(g.s.y,-190)
  assert.equal(g.zone,z)
  assert.equal(riverDepth(z,120,-200),2)
  assert.match(buildIssue(g,'fire',120,-200),/land/)
  assert.match(g.blocked({id:'fire',cost:{}}),/land/)
  pointTo(g,goal,null,farBank)
  assert.ok(travel(g))
  assert.equal(g.zone,farBank)
  assert.ok(distance(g.s,goal)<4)
})

test('the west spur gives formerly isolated campaign entrances a walkable approach from the next region', () => {
  for (const [seed,kind] of [[106,'cave'],[668,'dungeon']]) {
    const g = new Game(newGame(seed))
    const [i,j] = g.goals[kind]
    g.jump(i-1,j,278,-22)
    assert.deepEqual([g.s.x,g.s.y],[278,-22])
    const zone = g.at(i,j)
    const gate = zone.objects.find(o => o.kind===kind)
    pointTo(g,gate,gate,zone)
    travel(g)
    assert.equal(g.s.inside,kind)
  }
})

test('dispatch markers spawn on land when their original clearing is submerged', () => {
  for (const seed of [1,2,10]) {
    const g = new Game(newGame(seed)), z = g.at(1,0)
    assert.equal(riverDepth(z,43,74),2)
    const marker = z.objects.find(o => o.story)
    assert.equal(riverDepth(z,marker.x,marker.y),0)
    assert.notEqual(landscape(z,marker.x,marker.y),'wood')
  }
})

test('a deep cast sets a reachable pole and tapping the float returns to collect it', () => {
  const g = wetlands()
  const target = {x:140,y:-214}
  assert.equal(riverDepth(g.zone,target.x,target.y),2)
  pointTo(g,target)
  travel(g)
  const line = g.s.fishing.lines[0]
  assert.deepEqual([line.tx,line.ty],[target.x,target.y])
  assert.notEqual(riverDepth(g.zone,line.x,line.y),2)
  g.jump(4,0,140,-100)
  line.remaining = 0
  pointTo(g,...overlayTarget(g,target))
  travel(g)
  assert.equal(g.s.fishing.lines.length,0)
  assert.equal(g.s.fishing.casts,1)
})

test('old saves and submerged checkpoints return to nearby land without losing progress', () => {
  const g = wetlands(), s = g.s
  Object.assign(s,{x:140,y:-214,level:13})
  assert.equal(riverDepth(g.zone,s.x,s.y),2)
  s.respawn = {r:0,i:4,j:0,x:s.x,y:s.y,inside:''}
  const loaded = new Game(JSON.parse(JSON.stringify(s)))
  assert.equal(loaded.s.level,13)
  assert.equal(loaded.zone.key,g.zone.key)
  assert.notEqual(riverDepth(loaded.zone,loaded.s.x,loaded.s.y),2)
  const safe = [loaded.s.x,loaded.s.y]
  loaded.fallen = .01
  loaded.tick(.1)
  assert.deepEqual([loaded.s.x,loaded.s.y],safe)
})

test('a home saved before the river widened keeps its plot and a walkable doorstep', () => {
  const s = newGame(413)
  Object.assign(s,{i:4,j:0,x:-104,y:-50})
  const raw = region(s.seed,0,4,0)
  assert.equal(riverDepth(raw,s.x,s.y),2)
  assert.notEqual(landscape.placement(raw,s.x,s.y),'water')
  s.estates = {0:{i:4,j:0,plots:[{kind:'house',x:-104,y:-72,last:400}]}}
  const g = new Game(s)
  assert.equal(g.s.estates[0].plots[0].last,400)
  assert.equal(riverDepth(g.zone,s.x,s.y),0)
  assert.equal(g.nearby.kind,'house')
})

test('a submerged outpost moves once, preserving stash, fire age and checkpoint', () => {
  const s = newGame(413), location = {r:0,i:4,j:0}
  Object.assign(s,location,{x:140,y:-151})
  s.outposts = [
    {...location,x:-44,y:-160,type:'chest',stash:{ore:9}},
    {...location,x:-104,y:-52,type:'fire',litAt:400}
  ]
  const raw = region(s.seed,0,4,0)
  for (const o of s.outposts) assert.equal(riverDepth(raw,o.x,o.y),2)
  s.respawn = {...location,x:-104,y:-46,inside:''}
  const g = new Game(s)
  const [chest,fire] = s.outposts
  assert.equal(chest.stash.ore,9)
  assert.equal(fire.litAt,400)
  for (const o of s.outposts) assert.equal(riverDepth(g.zone,o.x,o.y),0)
  assert.deepEqual([s.respawn.x,s.respawn.y],[fire.x,fire.y+6])
  const reloaded = new Game(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(reloaded.s.outposts,s.outposts)
})

test('submerged quick-craft fires relocate both their visible model and saved checkpoint', () => {
  const s = newGame(413)
  Object.assign(s,{i:4,j:0,x:140,y:-151})
  const fire = s.camps[zoneKey(0,4,0)] = {x:-104,y:-52,litAt:424}
  assert.equal(riverDepth(region(s.seed,0,4,0),fire.x,fire.y),2)
  s.respawn = {i:4,j:0,r:0,x:-104,y:-49,inside:''}
  const g = new Game(s)
  const placed = g.zone.objects.find(o => o.placed)
  assert.equal(riverDepth(g.zone,fire.x,fire.y),0)
  assert.deepEqual([placed.x,placed.y,placed.litAt],[fire.x,fire.y,424])
  assert.deepEqual([s.respawn.x,s.respawn.y],[fire.x,fire.y+3])
})

test('a sky drake can cross the deep channel but cannot dismount there', () => {
  const g = wetlands()
  Object.assign(g.s.workshop,{essence:3,hide:1})
  assert.ok(createCompanion(g,'drake'))
  tickCompanions(g,80)
  assert.ok(ride(g))
  g.move(140,-214)
  assert.equal(g.s.y,-214)
  assert.equal(riverDepth(g.zone,g.s.x,g.s.y),2)
  assert.equal(ride(g),false)
  g.move(140,-151)
  assert.ok(ride(g))
})
