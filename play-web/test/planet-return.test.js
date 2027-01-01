import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {atlasCommand,validAtlasCommand,applyAtlasCommand} from '../public/atlas-input.js'
import {setRevival,revivalOptions} from '../public/waypoints.js'
import {setReturn} from '../public/homestead.js'
import {validate} from '../public/voyage.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet,returnToOrbit} from '../public/frontier.js'
import {terrainBlock} from '../public/art/continents.js'
import {occupiedBase} from '../public/obstacles.js'
import {isThreat,distance} from '../public/world.js'

function pilot(){
  const g=new Game({...newGame(413),journey:{step:campaign.length},level:10})
  g.s.gear.warp=1
  g.s.progress[0].boss=true
  g.s.bag.coin=1000
  return g
}
function visit(g,n){
  const s=g.s
  if(Number.isInteger(s.frontier))assert.ok(returnToOrbit(s))
  s.inOrbit=true
  const orbit=new Expedition(new Game(s))
  orbit.p.kit.mask=true
  assert.ok(enterPlanet(s,orbit.bodies.find(o=>o.id==='planet'+n)))
  return new Game(s)
}
function fall(g){
  g.s.hp=1;g.hurt=0
  g.takeHit(200)
  assert.ok(g.fallen)
  g.tick(.8)
  assert.equal(g.s.hp,g.max)
  assert.equal(g.s.inside,'')
  assert.ok(!terrainBlock(g.zone,g.s.x,g.s.y))
  assert.ok(!occupiedBase(g.zone,g.s.x,g.s.y,5))
  assert.ok(!g.zone.objects.some(o=>isThreat(o)&&distance(g.s,o)<40))
  validate(g.s)
}

test('one explicit outdoor respawn survives rest and rejects unknown ground and exact coordinates',()=>{
  let g=pilot()
  const p={r:0,i:1,j:-1},a=atlasCommand('respawn',p)
  assert.ok(validAtlasCommand(a))
  assert.ok(!validAtlasCommand(atlasCommand('respawn',{...p,x:0,y:1})))
  assert.ok(!validAtlasCommand(atlasCommand('respawn',p,'Forge')))
  assert.equal(applyAtlasCommand(g,a),false)
  g.jump(p.i,p.j)
  g.jump(0,0)
  assert.ok(applyAtlasCommand(g,a))
  assert.ok(!setRevival(g,{...p,i:200000}))
  assert.ok(!setRevival(g,p,14))
  g.use({kind:'fire',x:0,y:0})
  g=new Game(structuredClone(g.s))
  fall(g)
  assert.deepEqual([g.s.i,g.s.j],[p.i,p.j])
  assert.equal(g.s.teleportReadyAt,0)
  assert.ok(setRevival(g,{r:0,i:0,j:0}))
  fall(g)
  assert.deepEqual([g.s.i,g.s.j],[0,0])
  assert.ok(setReturn(g,'ship'))
  assert.ok(!g.s.revival)
})

test('recover between parked and active planets without merging world records or moving the grave',()=>{
  let g=pilot()
  const home={i:1,j:0,r:0}
  g.jump(1,0)
  assert.ok(setRevival(g,home))
  g=visit(g,0)
  const reef={i:-1,j:1,r:g.s.r}
  g.jump(-1,1)
  g.s.changes.probe=21
  g=new Game(structuredClone(g.s))
  fall(g)
  assert.equal(g.s.frontier,undefined)
  assert.equal(g.s.i,1)
  assert.equal(g.s.seed,413)
  assert.equal(g.s.keepsakes.purse.world,4)
  assert.equal(g.s.surfaces[0].changes.probe,21)
  assert.ok(revivalOptions(g.s).some(p=>p.surface===0&&p.i===-1&&p.j===1))
  assert.ok(setRevival(g,reef,0))
  g=visit(g,1)
  g.s.changes.probe=89
  fall(g)
  assert.deepEqual([g.s.frontier,g.s.i,g.s.j,g.s.changes.probe],[0,-1,1,21])
  assert.equal(g.s.surfaces[1].changes.probe,89)
  assert.ok(!g.s.surfaces[0])
  assert.ok(returnToOrbit(g.s))
  delete g.s.inOrbit
  g=new Game(g.s)
  fall(g)
  assert.equal(g.s.frontier,0)
  assert.equal(g.s.changes.probe,21)
  assert.equal(g.s.campaign.seed,413)
})
