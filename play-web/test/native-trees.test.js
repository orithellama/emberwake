import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {nativeCrops} from '../public/nursery.js'
import {harvestCatalogue} from '../public/harvests.js'
import {campaign} from '../public/kingdoms.js'
import {Expedition} from '../public/space.js'
import {enterPlanet} from '../public/frontier.js'
import {skillThreshold} from '../public/progression.js'
import {stats} from '../public/gear.js'
import {stacks} from '../public/pack.js'
import {refreshHunt} from '../public/respawn.js'

function expert(game){
  const {s}=game
  s.level=25
  s.skill.ore=s.skill.wood=skillThreshold(90)
  s.gear.kit_forest=s.gear.kit_badlands=1
  s.armory.owned=[230,270].map(id=>({id,count:1}))
  s.armory.equipped={pick:230,axe:270}
  assert.ok(stats(s).wood>0&&stats(s).ore>0)
  // If harvesting accidentally runs the refining rolls, the next one
  // is guaranteed to award a rare component.
  s.drops.resinDry=15
  s.drops.starheartDry=23
  return game
}

// Move to a generated node by its physical features, without using the
// game's yield function to determine what the node should produce.
function approach(game,kind,match){
  return game.zone.objects.find(o=>{
    if(o.kind!==kind||o.gone||o.story||!match(o))return false
    Object.assign(game.s,{x:o.x,y:o.y+11})
    return game.nearby===o&&game.ground!=='water'
  })
}

function harvest(game,o,id){
  const {s}=game,kind=o.kind,verb={tree:'Chop',ore:'Mine',log:'Take'}[kind]
  const name=game.itemName(id)
  assert.equal(game.action,verb+' '+name+' ×1'+(o.hardness?' · '+o.cuts+'/'+o.hardness+' hits':''))
  const bag={...s.bag},log={...s.harvestLog},workshop={...s.workshop},drops={...s.drops}
  const floor=structuredClone(s.pack.floor),gear=structuredClone(s.armory)
  const pickups=()=>game.zone.objects.filter(o=>o.kind==='pickup').map(o=>[o.item,o.count])
  const ground=pickups()
  const start=s.xp
  const target=o.guildOre?workshop:bag
  target[id]++
  log[id]=(log[id]||0)+1
  if(kind!=='log'&&!o.guildOre)drops.harvest++
  const swings=(o.hardness||1)-(o.cuts||0)
  for(let i=0;i<swings;i++){
    game.cd=0
    game.use()
    if(kind!=='log')assert.equal(game.cd,.39)
    if(i<swings-1){
      const cuts=o.cuts
      game.use()
      assert.equal(o.cuts,cuts)
      assert.equal((o.guildOre?s.workshop:s.bag)[id],target[id]-1)
    }
  }
  if(kind==='tree')assert.equal(o.kind,'stump')
  else assert.ok(o.gone)
  // Local standing and mint payouts are separate from physical drops.
  assert.deepEqual(s.bag,bag,name)
  assert.deepEqual(s.harvestLog,log,name)
  assert.deepEqual(s.workshop,workshop)
  assert.deepEqual(s.drops,drops)
  assert.deepEqual(s.armory,gear)
  assert.deepEqual(s.pack.floor,floor)
  assert.deepEqual(pickups(),ground)
  assert.equal(stacks(s).filter(item=>item.id===id).length,1)
  if(kind!=='log')assert.ok(s.xp-start>8,'tools and training should boost XP')
}

test('Bloomreach orchard and all eight climate tree species pay one matching stack, including loose logs',()=>{
  const g=expert(new Game(newGame(413)))
  for(const [i,j,biome,id,v] of [
    [0,0,'meadow','wood',0],[0,0,'meadow','riverbirch',1],
    [0,0,'meadow','honeyoak',2],[0,0,'meadow','copperbeech',3],
    [-4,-1,'elfwood','gloamwood'],[-4,-1,'forest','ironbark'],
    [0,-4,'tundra','frostsap'],[0,-4,'highlands','ridgefir'],
    [4,4,'rainforest','rainvine'],[-2,1,'wetlands','marshwillow'],
    [1,3,'desert','duneacacia'],[7,-5,'coast','tidepalm']
  ]){
    g.jump(i,j)
    const tree=approach(g,'tree',o=>o.habitat===biome&&(v===undefined||v===o.v))
    assert.ok(tree,biome+' · '+id)
    harvest(g,tree,id)
    if(biome==='elfwood'){
      assert.equal(g.itemName(id),'Gloamwood')
      harvest(g,approach(g,'log',o=>o.habitat===biome),id)
    }
  }
  assert.equal(g.s.bag.wood,1)
  assert.equal(g.s.bag.gloamwood,2)
  const restored=new Game(JSON.parse(JSON.stringify(g.s)))
  assert.deepEqual(restored.s.harvestLog,g.s.harvestLog)
  assert.deepEqual(restored.s.bag,g.s.bag)
})

test('all story and survey worlds keep distinct timber IDs and native ore, even on shared terrain palettes',()=>{
  const pilot=new Game({...newGame(413),journey:{step:campaign.length}})
  pilot.s.gear.warp=1
  pilot.s.progress[0].boss=true
  pilot.s.inOrbit=true
  const orbit=new Expedition(pilot)
  orbit.p.kit.mask=true
  const ids=new Set(),names=new Set()
  for(let i=0;i<20;i++){
    let game
    if(i<4)game=new Game({...newGame(413),r:i})
    else{
      const s=structuredClone(orbit.s)
      assert.ok(enterPlanet(s,orbit.bodies.find(o=>o.id==='planet'+(i-4))))
      game=new Game(s)
    }
    expert(game)
    const ore=approach(game,'ore',o=>!o.specialty&&!o.guildOre)
    assert.ok(ore,'native vein on world '+i)
    if([7,8,12].includes(i))assert.ok(ore.native)
    harvest(game,ore,i?'raw'+i+'ore':'ore')
    if(!i)continue
    const expected=i===2?['raw2tree','cloudfir']:['raw'+i+'tree','raw'+i+'tree1','raw'+i+'tree2']
    const plants=nativeCrops(game.s)
    const pending=new Set(expected)
    // These five cells include each silhouette in seed 413. Stop as soon
    // as the three variants have appeared to keep the test lightweight.
    for(const [x,y] of [[0,0],[1,0],[0,1],[-1,-1],[-4,-1]]){
      if(!pending.size)break
      if(x||y)game.jump(x,y)
      for(const id of pending){
        const v=[0,2,3][expected.indexOf(id)]
        const tree=approach(game,'tree',o=>i===2?(o.habitat==='tundra')===(id==='cloudfir'):o.v===v)
        if(!tree)continue
        const crop=plants.get(id)
        assert.equal(crop.index,i)
        assert.equal(crop.node,'tree')
        assert.equal(crop.name,game.itemName(id))
        if(i!==2)assert.equal(crop.v,tree.v)
        assert.ok(!ids.has(id)&&!names.has(crop.name),id)
        ids.add(id);names.add(crop.name)
        harvest(game,tree,id)
        pending.delete(id)
      }
    }
    assert.deepEqual([...pending],[],'missing generated variants on world '+i)
  }
  assert.equal(ids.size,56)
  assert.equal(new Set(harvestCatalogue.map(m=>m.id)).size,harvestCatalogue.length)
})

test('guild and regional seams award exactly one of the named mineral in the correct ledger',()=>{
  const game=expert(new Game(newGame(413)))
  for(const [i,j,id] of [[-1,0,'copperOre'],[0,1,'ironOre'],[0,-4,'skyflint']]){
    game.jump(i,j)
    const o=approach(game,'ore',o=>o.guildOre?o.guildOre+'Ore'===id:o.specialty===id)
    assert.ok(o,id)
    harvest(game,o,id)
  }
  assert.equal(game.s.bag.ore,0)
})

test('an interrupted cut, cooldown, saved stump and regenerated purple tree keep the same species',()=>{
  let g=expert(new Game(newGame(413)))
  g.jump(-4,-1)
  let tree=approach(g,'tree',o=>o.habitat==='elfwood')
  const {id,x,y}=tree
  g.use()
  g.tick(.38)
  g.use(tree)
  assert.equal(tree.cuts,1)
  g.tick(.011)
  g.use(tree)
  assert.equal(tree.cuts,2)
  g=new Game(JSON.parse(JSON.stringify(g.s)))
  tree=approach(g,'tree',o=>o.id===id)
  assert.equal(tree.cuts,2)
  harvest(g,tree,'gloamwood')
  g=new Game(JSON.parse(JSON.stringify(g.s)))
  assert.equal(g.zone.objects.find(o=>o.id===id).kind,'stump')
  g.s.x=x+40
  refreshHunt(g,299)
  assert.equal(g.zone.objects.find(o=>o.id===id).kind,'stump')
  refreshHunt(g,1)
  tree=approach(g,'tree',o=>o.id===id)
  assert.deepEqual([tree.x,tree.y,tree.cuts],[x,y,0])
  harvest(g,tree,'gloamwood')
  assert.equal(g.s.harvestLog.gloamwood,2)
  assert.equal(g.s.bag.wood,0)
})
