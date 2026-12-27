import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {Expedition} from '../public/space.js'
import {biomes,enterPlanet,returnToOrbit,planetSeed,scanSites} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {areaName} from '../public/world.js'
import {gravityAt} from '../public/orbit.js'
import {findCargo,localCargo} from '../public/cargo.js'
import {tradeCargo,quoteCargo,cargoRoute} from '../public/imports.js'

function pilot(seed=413){
  const game=new Game(newGame(seed))
  game.s.gear.warp=1
  game.s.progress[0].boss=true
  game.s.inOrbit=true
  return new Expedition(game)
}
const planet=(run,index)=>run.bodies.find(o=>o.id==='planet'+index)
const reload=s=>new Game(JSON.parse(JSON.stringify(s)))

test('the same checks protect chart selection and touchdown',()=>{
  const run=pilot(),s=run.s
  const story=run.bodies.filter(o=>o.kind==='realm').sort((a,b)=>a.index-b.index)
  assert.deepEqual(story.map(o=>run.access(o).open),[true,true,false,false])
  assert.match(run.access(story[2]).reason,/Defeat/)
  for(const i of [7,10]){
    assert.equal(run.access(planet(run,i)).gear,'mask')
    assert.equal(enterPlanet(s,planet(run,i)),false)
    assert.equal(s.campaign,undefined)
  }
  s.bag.coin=32;s.bag.ore=3
  assert.equal(run.buy('fit-mask','kit'),true)
  assert.equal(s.bag.coin+s.bag.ore,0)
  assert.ok([7,10].every(i=>run.access(planet(run,i)).open))
  s.gear.warp=0
  assert.equal(enterPlanet(s,planet(run,7)),false)
  s.gear.warp=1;s.shipIndex=999
  assert.equal(enterPlanet(s,planet(run,7)),false)
})

test('each survey world streams its own districts, wilds and resources across a saved round trip',()=>{
  let run=pilot(),s=run.s
  s.space.kit.mask=true
  s.pin={i:1,j:2,r:0,title:'Home'}
  const seeds=new Set(),goods=new Set()
  for(const [i,spec] of surveys.entries()){
    const body=planet(run,i)
    assert.ok(enterPlanet(s,body))
    assert.equal(enterPlanet(s,body),false)
    const game=new Game(s)
    assert.equal(s.seed,planetSeed(413,i))
    seeds.add(s.seed)
    assert.equal(gravityAt(s),spec.gravity)
    assert.equal(areaName(game.at(...game.goals.city)),biomes[i].town)
    assert.equal(areaName(game.at(...game.goals.village)),biomes[i].village)
    assert.ok(game.zone.objects.some(o=>o.kind==='market'&&!o.gone))
    assert.equal(game.at(127,-103).frontier,i)
    assert.ok(game.at(127,-103).continent)
    const item=localCargo(s)
    assert.equal(item.origin,spec.type)
    assert.ok(Array.from({length:100},(_,id)=>findCargo(s,{kind:item.node,id})).includes(item))
    goods.add(item.id)
    assert.ok(!s.pin&&!game.p.letter)
    assert.ok(new Expedition(game).buy('survey'))
    assert.equal(scanSites(game).filter(o=>o.done).length,1)
    game.p.letter=true
    s.pin={i:1,j:2,r:s.r,title:body.name}
    s.changes.native=i+1
    s.camps.remote={x:i,y:14}
    s=reload(s).s
    assert.ok(returnToOrbit(s))
    run=new Expedition(new Game(s))
    assert.equal(s.seed,413)
    assert.equal(s.pin.title,'Home')
    assert.ok(!s.camps.remote&&!s.changes.native&&!run.game.p.letter)
  }
  assert.equal(seeds.size,15)
  assert.equal(goods.size,15)
  for(let i=14;i>=0;i--){
    const body=planet(run,i)
    assert.ok(enterPlanet(s,body))
    const game=reload(s)
    s=game.s
    assert.equal(s.pin.title,body.name)
    assert.equal(s.changes.native,i+1)
    assert.equal(s.camps.remote.x,i)
    assert.equal(game.p.letter,true)
    assert.equal(scanSites(game)[0].done,true)
    assert.ok(returnToOrbit(s))
    run=new Expedition(new Game(s))
  }
})

test('cargo, crowns and daily trade limits survive travel through two different surfaces',()=>{
  const run=pilot(),s=run.s
  assert.ok(enterPlanet(s,planet(run,5)))
  const forest=new Game(s)
  assert.equal(tradeCargo(forest,'chimebark',true,4),'')
  assert.ok(returnToOrbit(s))
  assert.equal(cargoRoute(s,planet(run,14)).carried,4)
  assert.ok(enterPlanet(s,planet(run,14)))
  const reef=new Game(s)
  assert.equal(quoteCargo(s,'chimebark',false).premium,true)
  assert.equal(tradeCargo(reef,'chimebark',false,4),'')
  assert.equal(cargoRoute(s,planet(run,14)).demand,1)
  assert.equal(s.bag.coin,24-4*5+4*9)
  assert.ok(returnToOrbit(s))
  assert.ok(enterPlanet(s,planet(run,5)))
  assert.equal(quoteCargo(new Game(s).s,'chimebark',true).stock,0)
})

test('harvesting awards the native export and the used node stays depleted',()=>{
  const run=pilot(),s=run.s
  for(const i of [3,5]){
    assert.ok(enterPlanet(s,planet(run,i)))
    const game=new Game(s),item=localCargo(s)
    let source
    for(let j=0;j<24&&!source;j++){
      game.jump(0,j,0,0)
      source=game.zone.objects.find(o=>!o.gone&&!o.story&&findCargo(s,o)===item)
    }
    assert.ok(source)
    for(let n=0;n<source.hardness;n++){
      game.cd=0
      game.gather(source)
    }
    assert.equal(s.bag[item.id],1)
    const tile=[s.i,s.j]
    assert.ok(returnToOrbit(s))
    assert.ok(enterPlanet(s,planet(run,i)))
    const node=new Game(s).at(...tile).objects.find(o=>o.id===source.id)
    assert.ok(node.gone||node.kind==='stump')
    assert.ok(returnToOrbit(s))
  }
})

test('colony construction requires all three field readings and a return to the pad',()=>{
  const run=pilot(),s=run.s
  assert.ok(enterPlanet(s,planet(run,6)))
  const game=new Game(s)
  Object.assign(s.bag,{ore:20,coin:100,crystal:10})
  s.space.glass=2
  for(const site of scanSites(game)){
    game.jump(site.i,site.j,0,0)
    const journal=new Expedition(game)
    assert.equal(journal.buy('settle0'),false)
    assert.equal(journal.buy('survey'),true)
    assert.equal(journal.buy('survey'),false)
  }
  game.jump(0,0,0,0)
  assert.ok(new Expedition(game).buy('settle0'))
  assert.ok(returnToOrbit(s))
  assert.equal(new Expedition(reload(s)).p.planets[6].level,1)
})
