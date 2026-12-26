import test from 'node:test'
import assert from 'node:assert/strict'
import { Expedition, outerSystem, cabinStyle, spacePages, spaceColonies } from '../public/space.js'
import { Game, newGame } from '../public/game.js'

function voyage(seed=413){
  return new Expedition(new Game(newGame(seed)))
}
function reload(run){
  return new Expedition(new Game(JSON.parse(JSON.stringify(run.s))))
}
function hold(run,t,input={}){
  for(let n=0;n<Math.round(30*t);n++)run.tick(1/30,input)
}
function fly(run,id){
  assert.ok(run.plot(id))
  for(let n=0;run.course&&n<1800;n++)run.tick(1/30)
  assert.ok(!run.course)
  if(id!=='pirate')assert.equal(run.nearby.id,id)
}
function walk(run,id){
  const o=typeof id==='string'?run.spots.find(o=>o.id===id):id
  for(let i=0;i<200;i++){
    const x=o.x-run.p.u,y=o.y-run.p.v
    if(Math.hypot(x,y)<4)return
    run.tick(1/30,{x,y})
  }
  assert.fail('Unreachable '+JSON.stringify(o))
}

test('charted system, manual override, engine wear, rescue and the original return position',()=>{
  assert.deepEqual(outerSystem(412),outerSystem(412))
  assert.notDeepEqual(outerSystem(412),outerSystem(413))
  const run=voyage()
  const origin=[run.s.i,run.s.j,run.s.x,run.s.y]
  run.plot('planet0')
  hold(run,.4,{x:1,boost:true})
  assert.equal(run.course,null)
  assert.ok(run.p.x>120&&run.p.fuel<100&&run.p.engine<100)
  const before=run.s.bag.coin
  run.p.fuel=0;run.p.cargo=true
  assert.ok(run.buy('tow','ship'))
  assert.equal(run.nearby.id,'port')
  assert.equal(run.p.cargo,false)
  assert.deepEqual([run.s.i,run.s.j,run.s.x,run.s.y],origin)
  assert.equal(run.s.bag.coin,before-12)
  assert.equal(run.p.fuel,0)
  assert.ok(!run.buy('tow','ship'))
  assert.ok(run.buy('burn','ship'))
  assert.equal(run.p.fuel,35)
})

test('reserve power and repeated emergency tows cannot generate free fuel, ore or piloting XP',()=>{
  const run=voyage()
  run.s.bag.coin=0
  run.p.x=191
  assert.ok(!run.buy('tow','ship'))
  run.p.fuel=0
  let lessons=0
  run.game.train=()=>{lessons++}
  assert.ok(run.buy('tow','ship'))
  hold(run,3,{fire:true})
  assert.equal(run.p.glass,0)
  assert.equal(run.s.bag.ore,0)
  hold(run,15,{x:1,boost:true})
  assert.ok(run.p.x>322)
  assert.equal(lessons,0)
  assert.ok(run.buy('tow','ship'))
  assert.equal(run.s.bag.coin,0)
  assert.equal(run.p.fuel,0)
})

test('drilling requires sustained fire, a depleted glass seam stays empty through reload and sleeping',()=>{
  let run=voyage()
  hold(run,.7,{fire:true})
  assert.equal(run.s.bag.ore,0)
  hold(run,1,{fire:true})
  assert.equal(run.p.glass,1)
  assert.equal(run.s.bag.ore,1)
  run.s.minutes+=14400
  run=reload(run)
  assert.equal(run.plot('rock0'),false)
  hold(run,2,{fire:true})
  assert.equal(run.p.glass,1)
  assert.equal(run.s.bag.ore,1)
})

test('orbital construction, spaceport service, crew payroll and owned furnishings',()=>{
  let run=voyage()
  fly(run,'yard0')
  const before=JSON.stringify(run.s)
  assert.equal(run.buy('build0'),false)
  assert.equal(JSON.stringify(run.s),before)
  Object.assign(run.s.bag,{coin:230,ore:28,crystal:7});run.p.glass=4
  assert.ok(run.buy('build0'))
  assert.ok(!run.buy('build0'))
  assert.ok(run.buy('build1'))
  const funds=run.s.bag.coin
  assert.ok(run.buy('fuel')&&run.buy('service'))
  assert.equal(run.p.engine,100)
  assert.equal(run.s.bag.coin,funds)
  const style=cabinStyle(run.s)
  assert.ok(run.buy('decor0','decor'))
  assert.notEqual(cabinStyle(run.s),style)
  const balance=run.s.bag.coin
  run=reload(run)
  run.buy('decor0','decor');run.buy('decor0','decor')
  assert.equal(run.s.bag.coin,balance)
  assert.ok(run.buy('hire1','crew'))
  assert.ok(!run.buy('hire1','crew'))
  const wage=run.wages
  hold(run,181)
  assert.equal(run.s.bag.coin,balance-wage*2)
  run.s.bag.coin=0
  hold(run,181)
  assert.equal(run.p.crew,0)
})

test('surface surveys, colony exports and fleet missions cannot pay twice',()=>{
  let run=voyage()
  fly(run,'planet0')
  assert.ok(run.buy('board'))
  walk(run,'colony')
  assert.ok(!run.buy('settle0'))
  for(const id of ['soil','sky','fossil']){
    walk(run,id)
    assert.ok(run.buy('survey'))
    assert.ok(!run.buy('survey'))
  }
  run=reload(run)
  assert.ok(run.surface)
  Object.assign(run.s.bag,{coin:300,ore:30,crystal:9})
  run.p.glass=6
  walk(run,'colony')
  assert.ok(run.buy('settle0'))
  assert.equal(spaceColonies(run.s),1)
  assert.ok(!run.buy('harvest'))
  assert.ok(run.buy('hull','fleet'))
  assert.equal(run.escort,1)
  assert.ok(run.buy('send0-0','fleet'))
  assert.equal(run.escort,0)
  assert.ok(!run.buy('collect0','fleet'))
  hold(run,181)
  run=reload(run)
  assert.ok(run.buy('harvest'))
  assert.ok(!run.buy('harvest'))
  assert.ok(run.buy('collect0','fleet'))
  assert.ok(!run.buy('collect0','fleet'))
  assert.equal(run.escort,1)
  Object.assign(run.s.bag,{coin:400,ore:55,crystal:15})
  run.p.glass=10
  assert.ok(run.buy('settle1'))
  const before=JSON.stringify(run.s)
  assert.ok(!run.buy('settle2'))
  assert.equal(JSON.stringify(run.s),before)
  run.s.drops.starheart=1
  assert.ok(run.buy('settle2'))
  assert.equal(run.s.drops.starheart,0)
  assert.ok(!run.buy('settle2'))
})

test('both derelicts require walking around bulkheads and following their recorded signals',()=>{
  for(const id of ['wreck0','wreck1']){
    let run=voyage()
    fly(run,id)
    run.buy('board')
    walk(run,'power')
    assert.ok(run.buy('power'))
    walk(run,{x:-103,y:-85});walk(run,{x:-8,y:-85});walk(run,'log')
    assert.ok(run.buy('tape'))
    run=reload(run)
    walk(run,{x:8,y:81});walk(run,{x:140,y:81});walk(run,'hold')
    const before=run.p.air
    run.buy('tone'+((run.combination[0]+1)%3))
    assert.ok(run.p.air<before)
    for(const k of run.combination)assert.ok(run.buy('tone'+k))
    assert.equal(run.s.money.darkMatter,1)
    assert.equal(run.ghost,null)
    run=reload(run)
    assert.ok(!run.buy('tone0'))
    assert.equal(run.s.money.darkMatter,1)
  }
})

test('a surface tap can reach a distant hold and route back to the hatch around both bulkheads',()=>{
  const run=voyage()
  fly(run,'wreck0')
  assert.ok(run.buy('board'))
  for(const id of ['hold','launch','power','log','hold']){
    const spot=run.spots.find(o=>o.id===id)
    const route=run.walkRoute(spot)
    for(const node of route)walk(run,node)
    assert.equal(run.nearby.id,id)
  }
})

test('pirates fight back, tracking offers a single bounty, and a blockade changes travel costs',()=>{
  const run=voyage()
  assert.ok(run.buy('bounty'))
  assert.ok(!run.buy('bounty'))
  fly(run,'pirate')
  hold(run,5,{fire:true})
  assert.equal(run.p.bounties,1)
  assert.ok(run.p.hull<12)
  fly(run,'port')
  assert.ok(!run.buy('bounty'))
  const other=voyage(),free=voyage()
  other.realm={blockade:true}
  free.realm={fleet:2,spaceport:true}
  fly(other,'beacon');fly(free,'beacon')
  assert.ok(free.p.fuel>other.p.fuel)
  assert.equal(free.escort,2)
  fly(free,'port')
  const funds=free.s.bag.coin
  assert.ok(free.buy('service'))
  assert.equal(free.s.bag.coin,funds)
})

test('customs confiscates silk on a full scan and a wide route can deliver exactly once',()=>{
  const run=voyage()
  run.s.bag.coin=60
  fly(run,'market')
  assert.ok(run.buy('load'))
  run.course=null
  for(let t=0;t<70;t++){
    const {x,y}=run.patrol
    Object.assign(run.p,{x,y});run.tick(1/30)
  }
  assert.ok(!run.p.cargo)
  fly(run,'market')
  assert.ok(run.buy('load'))
  fly(run,'planet2')
  fly(run,'beacon')
  assert.ok(run.buy('deliver'))
  assert.ok(!run.buy('deliver'))
  assert.equal(run.p.runs,1)
  assert.equal(run.s.bag.coin,64)
})

test('invalid saved locations never issue benefits and the space guide is serializable',()=>{
  const run=voyage()
  run.s.space={location:'__proto__',fuel:-1,engine:201,planets:[{level:3}],fleet:{length:-1}}
  const restored=reload(run)
  assert.equal(restored.area,undefined)
  assert.equal(restored.p.engine,100)
  assert.equal(restored.p.fuel,0)
  assert.equal(spaceColonies(restored.s),0)
  const pages=spacePages()
  assert.equal(pages.length,new Set(pages.map(p=>p.id)).size)
  assert.deepEqual(pages,JSON.parse(JSON.stringify(pages)))
})
