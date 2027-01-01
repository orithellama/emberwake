import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {generate,layout,areaName,resources,monsters} from '../public/world.js'
import {landscape,terrainBlock} from '../public/art/continents.js'
import {footprint} from '../public/art/footprints.js'
import {occupiedBase} from '../public/obstacles.js'

const scene=(seed,r,i,j)=>generate(seed,r,i,j,'',true,landscape)
const active=z=>z.objects.filter(o=>!o.gone)
const harvest=z=>active(z).filter(o=>resources.includes(o.kind))
const count=(z,kind)=>active(z).filter(o=>o.kind===kind).length

test('desert ruins leave open sand, forests favor timber and quarries favor ore',()=>{
  const ruins=scene(6,0,1,11)
  assert.equal(areaName(ruins),'Silver Ruins')
  assert.equal(ruins.biome,'desert')
  assert.ok(harvest(ruins).length<=12)
  assert.equal(count(ruins,'log'),0)
  assert.ok(count(ruins,'cactus')>0&&count(ruins,'cactus')<=6)
  const cacti=active(ruins).filter(o=>o.kind==='cactus')
  for(const a of cacti)for(const b of cacti)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=80)
  const forest=scene(413,0,-2,1)
  assert.ok(count(forest,'tree')>count(forest,'log'))
  assert.ok(harvest(forest).length>harvest(ruins).length)
  let total=0,quarries=0
  for(let i=-5;i<5;i++)for(let j=2;j<8;j++){
    const z=scene(413,0,i,j)
    if(z.type==='quarry'){
      quarries++
      assert.ok(count(z,'ore')>count(ruins,'ore'))
    }
    for(const o of active(z))if(monsters.includes(o.kind)||footprint(o)){
      assert.equal(terrainBlock(z,o.x,o.y),'',o.id+' '+o.kind)
    }
    total+=harvest(z).length
  }
  assert.ok(quarries>0)
  assert.ok(total/60<26)
})

test('each landing retains supplies for a fire, bow, tonic and warp drive',()=>{
  for(const seed of [0,2,21,413,1214,0xffffffff])for(let r=0;r<4;r++){
    const z=scene(seed,r,0,0)
    assert.ok(count(z,'tree')>=3&&count(z,'ore')>=2)
    assert.ok(count(z,'shroom')>=2&&count(z,'flower')>=1)
    assert.ok(harvest(z).length<=24)
  }
})

test('a partly cut tree from a denser save can still be finished exactly once',()=>{
  const game=new Game(newGame(413)),z=game.at(-2,1)
  const old=z.objects.find(o=>o.kind==='tree'&&o.gone)
  assert.ok(old)
  game.s.skill.wood=skillThreshold(woodLevel('ironbark'))
  game.s.chops[old.id]=2
  const loaded=new Game(structuredClone(game.s))
  loaded.jump(z.i,z.j)
  const tree=loaded.zone.objects.find(o=>o.id===old.id)
  assert.equal(tree.cuts,2)
  assert.ok(!tree.gone)
  for(let n=2;n<tree.hardness;n++){
    loaded.cd=0
    loaded.gather(tree)
  }
  assert.equal(tree.specialty,'ironbark')
  assert.equal(loaded.s.bag.ironbark,1)
  assert.equal(loaded.s.bag.wood,0)
  assert.equal(loaded.s.chops[tree.id],undefined)
  const saved=new Game(structuredClone(loaded.s))
  const depleted=saved.zone.objects.find(o=>o.id===old.id)
  assert.ok(depleted.gone||depleted.kind==='stump')
  if(depleted.gone)assert.equal(saved.s.changes[old.id],undefined)
  saved.gather(depleted)
  assert.equal(saved.s.bag.ironbark,1)
  assert.equal(saved.s.bag.wood,0)
})

test('planters, garden beds, fences and crate stacks stand separately on dry land',()=>{
  for(const seed of [2,413,1214])for(let r=0;r<4;r++){
    const {village:[x,y],city}=layout(seed,r,true)
    for(const [i,j] of [[0,0],[0,-1],city,[x-1,y],[x+1,y]]){
      const z=scene(seed,r,i,j)
      const props=active(z).filter(footprint)
      if(z.type==='harbor')assert.equal(count(z,'crates'),2)
      if(z.type==='fields')assert.ok(count(z,'garden')>=10)
      if(z.type==='fields'||z.type==='orchards')assert.ok(count(z,'fence')>=5)
      for(const [k,o] of props.entries()){
        const [w,h]=footprint(o)
        assert.equal(terrainBlock(z,o.x,o.y),'')
        for(const p of props.slice(k+1)){
          const [u,v]=footprint(p)
          assert.ok(Math.abs(o.x-p.x)>=w+u||o.y-h>=p.y||p.y-v>=o.y,o.id+' overlaps '+p.id)
        }
      }
    }
  }
})

test('residents and enemies start clear of inns, fires and bushes',()=>{
  const cases=[[413,0,0,-1],[106,0,-13,4],[1214,0,15,-8],
               [413,3,14,3],[668,2,12,-19],[1214,2,18,-8]]
  for(const args of cases){
    const z=scene(...args)
    const actors=active(z).filter(o=>o.kind==='villager'||monsters.includes(o.kind))
    assert.ok(actors.length>0)
    for(const o of actors){
      assert.equal(occupiedBase(z,o.x,o.y),false,o.id)
      assert.equal(terrainBlock(z,o.x,o.y),'',o.id)
      if(o.resident)assert.deepEqual([o.homeX,o.homeY],[o.x,o.y])
    }
  }
})
